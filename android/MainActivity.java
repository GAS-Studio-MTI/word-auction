package cn.wordauction.cats;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.*;
import android.graphics.Color;
import android.graphics.Insets;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.regex.Pattern;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.Date;

// A single bundled origin. No network, shared-storage access or remote pages.
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private static final String HOME=ORIGIN+"index.html";
    private static final Pattern AUDIO=Pattern.compile("audio/[a-f0-9]{2}/[a-f0-9]{24}\\.mp3");
    private static final Pattern IMAGE=Pattern.compile("art/(?:[a-z-]+|cast/[a-z0-9][a-z0-9_-]*)\\.webp");
    private static final int PICK=7, CREATE_SAVE=8;
    private WebView web;
    private Vibrator vibrator;
    private volatile boolean foreground;
    private ValueCallback<Uri[]> selection;
    private String pendingBackup;

    public final class Game {
        @JavascriptInterface public boolean canVibrate(){
            return vibrator!=null&&vibrator.hasVibrator();
        }
        @JavascriptInterface public void correct(){
            if(!foreground||!canVibrate())return;
            try{
                VibrationEffect pulse=VibrationEffect.createOneShot(35,VibrationEffect.DEFAULT_AMPLITUDE);
                if(Build.VERSION.SDK_INT>=33){
                    vibrator.vibrate(pulse,VibrationAttributes.createForUsage(VibrationAttributes.USAGE_TOUCH));
                }else{
                    vibrator.vibrate(pulse,new android.media.AudioAttributes.Builder()
                        .setUsage(android.media.AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).build());
                }
            }catch(RuntimeException ignored){}
        }
        // Let the player choose one destination. Never accept a path from the page.
        @JavascriptInterface public boolean exportBackup(String json){
            if(!foreground||json==null||json.length()>12*1024*1024||
                    !json.startsWith("{\"format\":\"word-auction\""))return false;
            runOnUiThread(()->createBackup(json));
            return true;
        }
        // Only the exact, packaged MP3 paths are readable. Small data URLs
        // let the original rate controls work without a local media server.
        @JavascriptInterface public String readClip(String path){
            if(path==null||!AUDIO.matcher(path).matches())return "";
            try(InputStream in=getAssets().open(path)){
                ByteArrayOutputStream bytes=new ByteArrayOutputStream(8192);
                byte[] buf=new byte[8192];
                for(int n;(n=in.read(buf))!=-1;)bytes.write(buf,0,n);
                return android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
            }catch(IOException e){return "";}
        }
    }
    private WebResourceResponse resource(WebResourceRequest request){
        String url=request.getUrl().toString();
        if(url.startsWith(ORIGIN)&&"GET".equals(request.getMethod())){
            String path=url.substring(ORIGIN.length());
            boolean page=url.equals(HOME)&&request.isForMainFrame();
            if(page||IMAGE.matcher(path).matches()){
                try{
                    WebResourceResponse r=new WebResourceResponse(page?"text/html":"image/webp",
                        page?"UTF-8":null,getAssets().open(path));
                    if(page)r.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
                        "default-src 'none'; img-src 'self' data:; media-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-src 'none'"));
                    return r;
                }catch(IOException ignored){}
            }
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
            Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        PackageInfo engine=WebView.getCurrentWebViewPackage();
        int version=0;
        try{version=Integer.parseInt(engine.versionName.split("\\.")[0]);}catch(RuntimeException ignored){}
        if(version<105){
            TextView note=new TextView(this); note.setGravity(Gravity.CENTER);note.setPadding(55,55,55,55);
            note.setText("单词拍卖行需要较新的网页组件。请更新 Android 系统 WebView 或 Chrome 后再打开。");
            note.setTextSize(17);setContentView(note);return;
        }
        vibrator=getSystemService(Vibrator.class);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(56,46,136));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        web.setBackgroundColor(Color.rgb(56,46,136));
        WebSettings s=web.getSettings();
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Game(),"AuctionApp");
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                return resource(req);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                // A completed restore reloads the packaged home page.
                return !req.isForMainFrame()||!HOME.equals(req.getUrl().toString());
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(selection!=null)selection.onReceiveValue(null);
                selection=callback;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                boolean backup=false;
                for(String t:params.getAcceptTypes())if(t!=null&&t.contains("json"))backup=true;
                pick.putExtra(Intent.EXTRA_MIME_TYPES,backup
                    ? new String[]{"application/json","text/json","text/plain","application/octet-stream"}
                    : new String[]{"text/*","application/csv","application/vnd.ms-excel"});
                try{startActivityForResult(pick,PICK);}
                catch(android.content.ActivityNotFoundException e){selection=null;callback.onReceiveValue(null);}
                return true;
            }
        });
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        web.loadUrl(HOME);
    }
    private void backupStatus(int status){
        if(web!=null)web.evaluateJavascript("window.AuctionBackup&&window.AuctionBackup.saved("+status+")",null);
    }
    private void createBackup(String json){
        if(!foreground||pendingBackup!=null){backupStatus(-1);return;}
        pendingBackup=json;
        String date=new SimpleDateFormat("yyyyMMdd-HHmmss",Locale.ROOT).format(new Date());
        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE,"单词拍卖行-"+date+".json");
        try{startActivityForResult(save,CREATE_SAVE);}
        catch(RuntimeException e){pendingBackup=null;backupStatus(-1);}
    }
    private void writeBackup(Uri uri){
        String json=pendingBackup;
        if(json==null)return;
        if(uri==null||!"content".equals(uri.getScheme())){
            pendingBackup=null;backupStatus(uri==null?0:-1);return;
        }
        new Thread(()->{
            boolean ok=false;
            try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                if(out==null)throw new IOException();
                out.write(json.getBytes(StandardCharsets.UTF_8));
                out.flush();
                ok=true;
            }catch(IOException|RuntimeException e){ok=false;}
            final int status=ok?1:-1;
            runOnUiThread(()->{pendingBackup=null;backupStatus(status);});
        },"Save game").start();
    }
    @Override protected void onActivityResult(int code,int status,Intent data){
        super.onActivityResult(code,status,data);
        Uri uri=status==RESULT_OK&&data!=null?data.getData():null;
        if(code==CREATE_SAVE){writeBackup(uri);return;}
        if(code!=PICK||selection==null)return;
        ValueCallback<Uri[]> cb=selection;
        selection=null;
        cb.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);
    }
    private void back(){
        if(web==null){finish();return;}
        web.evaluateJavascript("!!(window.AH&&window.AH.back&&window.AH.back())",value->{
            if(!"true".equals(value))moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed(){back();}
    @Override protected void onResume(){super.onResume();foreground=true;if(web!=null)web.onResume();}
    @Override protected void onPause(){foreground=false;if(web!=null)web.onPause();super.onPause();}
    @Override protected void onDestroy(){
        pendingBackup=null;
        if(selection!=null){selection.onReceiveValue(null);selection=null;}
        if(web!=null){
            ((ViewGroup)web.getParent()).removeView(web);
            web.removeJavascriptInterface("AuctionApp");web.destroy();web=null;
        }
        super.onDestroy();
    }
}
