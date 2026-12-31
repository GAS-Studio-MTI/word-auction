"""Build a local test APK or --release for the offline app. Never deploys or installs."""
import argparse
import hashlib
import os
import re
import secrets
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
SDK=Path(os.environ.get("ANDROID_SDK_ROOT",os.environ.get("ANDROID_HOME",Path.home()/"Library/Android/sdk")))
BT=Path(os.environ.get("AUCTION_BUILD_TOOLS",SDK/"build-tools/35.0.0"))
if not BT.exists(): BT=SDK/"android-15"
JAR=SDK/"platforms/android-35/android.jar"
if not JAR.exists(): JAR=SDK/"android-35/android.jar"
SRC=ROOT/"android"
WEB=ROOT/"dist/web"
APK=ROOT/"dist/word-auction-debug.apk"
KEYDIR=Path.home()/".local/share/word-auction/test-signing"
KEY=KEYDIR/"auction-test.p12"
PASS=KEYDIR/"test.pass"
RELEASE_APP="cn.wordauction.cats.offline"
RELEASE_VERSION="2.1.0"
RELEASE_APK=ROOT/"dist/word-auction.apk"
RELEASE_DIR=KEYDIR.parent/"release-signing"
RELEASE_ALIAS="word-auction-offline"

def run(*args):
    subprocess.run([str(arg) for arg in args],check=True)

def ensure_test_key():
    # Never ship the key, place it in the asset tree, or use a pre-existing app identity.
    KEYDIR.mkdir(mode=0o700,parents=True,exist_ok=True)
    if not KEY.exists():
        if not PASS.exists():
            with os.fdopen(os.open(PASS,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),"w") as out:
                out.write(secrets.token_urlsafe(36)+"\n")
        run("keytool","-genkeypair","-alias","auction-test","-keystore",KEY,"-storetype","PKCS12",
            "-storepass:file",PASS,"-keyalg","RSA","-keysize","3072","-validity","10000",
            "-dname","CN=Word Auction Offline Test","-noprompt")
        KEY.chmod(0o600)

def release_signing():
    # Keep the private identity outside source, site, staging and public downloads.
    d=RELEASE_DIR
    key=d/"word-auction-offline.p12"
    password=d/"release.pass"
    marker=d/(RELEASE_APP+".sha256")
    if d.is_symlink() or d.parent.is_symlink():
        raise RuntimeError("签名目录不能使用符号链接")
    # Release builds must use an existing identity. Forks can use the default
    # build which creates an independent local signing identity.
    if not d.is_dir():
        raise RuntimeError("未找到正式签名。个人构建请使用默认模式。")
    for f in (d,key,password,marker):
        if (f.is_symlink() or (not f.is_file() and f!=d) or f.stat().st_uid!=os.getuid()
            or f.stat().st_mode & 0o077 or (f!=d and f.stat().st_nlink!=1)):
            raise RuntimeError("专属签名缺失或权限异常，请核对签名备份。")
    cert=subprocess.check_output(["keytool","-exportcert","-keystore",key,
        "-alias",RELEASE_ALIAS,"-storepass:file",password])
    fingerprint=hashlib.sha256(cert).hexdigest()
    if marker.read_text().strip()!=fingerprint:
        raise RuntimeError("签名证书与首次构建不符。")
    if RELEASE_APK.exists():
        verify_identity(RELEASE_APK,fingerprint)
    return key,password,RELEASE_ALIAS,fingerprint

def verify_identity(apk,fingerprint):
    cert=subprocess.check_output([BT/"apksigner","verify","--print-certs",apk],text=True)
    if f"Signer #1 certificate SHA-256 digest: {fingerprint}" not in cert.splitlines():
        raise RuntimeError("安装包与专属签名不符")
    metadata=subprocess.check_output([BT/"aapt","dump","badging",apk],text=True)
    assert f"package: name='{RELEASE_APP}' " in metadata
    assert "launchable-activity: name='cn.wordauction.cats.MainActivity'" in metadata
    return metadata

def build(folder,release=False):
    page=(WEB/"index.html").read_text(encoding="utf8")
    if 'data-key="' not in page or "correctPulse" not in page or "AuctionApp.readClip" not in page:
        raise RuntimeError("请先运行 node build.cjs --web")
    page=page.replace('data-edition="mobile"','data-edition="mobile" data-platform="android"',1)
    page=page.replace("单词拍卖行 · 网页版","单词拍卖行 · 安卓版")
    page=page.replace("进度只保存在当前浏览器。","进度只保存在这台手机的应用里。")
    page=page.replace("请检查浏览器的存储权限。","请检查手机存储空间。")
    page=page.replace("浏览器存储权限或剩余空间","手机剩余存储空间")
    page=page.replace("检查浏览器存储空间","检查手机存储空间")
    page=page.replace("离线读音播放失败，请重新打开完整版","离线读音播放失败，请重新打开应用")
    page=re.sub(r'<link rel="(?:manifest|apple-touch-icon|icon)" [^>]+>', '', page)
    page=page.replace("一直停在这里？请在浏览器中启用 JavaScript，再刷新页面。","如果一直停在这里，请更新 Android 系统 WebView 后重新打开。")
    os.chdir(folder)
    shutil.copytree(SRC/"res","res")
    Path("res/drawable-nodpi").mkdir()
    shutil.copyfile(WEB/"icon-512.png","res/drawable-nodpi/cat.png")
    for d in ("compiled","dex"):Path(d).mkdir()
    run(BT/"aapt2","compile","--dir","res","-o","res.zip")
    manifest=SRC/"AndroidManifest.xml"
    if release:
        xml=manifest.read_text(encoding="utf8").replace('package="cn.wordauction.cats"',f'package="{RELEASE_APP}"')
        xml=xml.replace('android:name=".MainActivity"','android:name="cn.wordauction.cats.MainActivity"')
        xml=xml.replace('android:versionName="2.1.0-test"',f'android:versionName="{RELEASE_VERSION}"')
        manifest=Path("AndroidManifest.xml")
        manifest.write_text(xml,encoding="utf8")
    run(BT/"aapt2","link","-I",JAR,"--manifest",manifest,"-o","unsigned.apk","res.zip")
    run("javac","-encoding","UTF-8","-source","8","-target","8","-bootclasspath",str(JAR)+os.pathsep+str(BT/"core-lambda-stubs.jar"),"-classpath",JAR,
        "-d","compiled",SRC/"MainActivity.java")
    run(BT/"d8","--lib",JAR,"--min-api","26","--output","dex",*sorted(Path("compiled").rglob("*.class")))
    cast=sorted((WEB/"art/cast").glob("*.webp"))
    originals=sorted(f for f in (ROOT/"art/cast").glob("*.webp") if not f.name.startswith("."))
    if [p.name for p in originals]!=[p.name for p in cast] or any(p.read_bytes()!=q.read_bytes() for p,q in zip(originals,cast)):
        raise RuntimeError("角色图片已更新，请重新运行 node build.cjs --web")
    assets=sorted((WEB/"art").glob("*.webp"))+cast+sorted((WEB/"audio").glob("*/*.mp3"))
    with zipfile.ZipFile("unsigned.apk","a",compression=zipfile.ZIP_DEFLATED) as z:
        z.write("dex/classes.dex","classes.dex")
        z.writestr("assets/index.html",page)
        for file in assets:
            rel=file.relative_to(WEB).as_posix()
            assert re.fullmatch(r"(art/(?:[a-z-]+|cast/[a-z0-9][a-z0-9_-]*)\.webp|audio/[0-9a-f]{2}/[0-9a-f]{24}\.mp3)",rel) and not file.is_symlink()
            z.write(file,"assets/"+rel)
    run(BT/"zipalign","-f","4","unsigned.apk","aligned.apk")
    if release:
        key,password,alias,fingerprint=release_signing()
    else:
        ensure_test_key()
        key,password,alias=KEY,PASS,"auction-test"
    run(BT/"apksigner","sign","--ks",key,"--ks-key-alias",alias,"--ks-pass","file:"+str(password),
        "--out","signed.apk","aligned.apk")
    run(BT/"apksigner","verify","--verbose","signed.apk")
    run(BT/"zipalign","-c","4","signed.apk")
    run(BT/"aapt","dump","permissions","signed.apk")
    with zipfile.ZipFile("signed.apk") as z:
        assert z.read("assets/index.html")==page.encode()
        for f in assets:assert z.read("assets/"+f.relative_to(WEB).as_posix())==f.read_bytes()
    target=RELEASE_APK if release else APK
    if release:
        meta=verify_identity("signed.apk",fingerprint)
        assert "versionCode='5'" in meta
        assert f"versionName='{RELEASE_VERSION}'" in meta
        assert re.findall(r"^uses-permission: name='([^']+)'",meta,flags=re.M)==["android.permission.VIBRATE"]
        assert "application-debuggable" not in meta and "android.permission.INTERNET" not in meta
        assert "免费开源版" in page
        target.parent.mkdir(parents=True,exist_ok=True)
    Path("signed.apk").replace(target)
    print(target,round(target.stat().st_size/1e6,2),"MB",len(assets),"local assets checked")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release",action="store_true",help="Build the independent, signed offline APK only")
    args=parser.parse_args()
    old=Path.cwd()
    with tempfile.TemporaryDirectory(prefix="auction-apk-") as temp:
        try:build(temp,args.release)
        finally:os.chdir(old)

