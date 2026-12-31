'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {recordings,jsonExpression,compactBooks,writeOffline}=require('./voices/compact.cjs');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8');
const assets=['stickers','places','places-tall','theatre','portrait','royal','host','title','cheer','oops'];
// Keep portrait data out of the website's initial JS download. A standalone
// HTML needs the same paths, resolved to embedded image URLs without a server.
const cast='art/cast';
const portraits=[];
if(fs.existsSync(cast)){
  if(fs.realpathSync(cast)!==path.resolve(cast))throw Error('角色图片目录不能是符号链接');
  for(const entry of fs.readdirSync(cast,{withFileTypes:true})){
    if(entry.name.startsWith('.')||!entry.name.endsWith('.webp'))continue;
    if(!entry.isFile()||!/^[a-z0-9][a-z0-9_-]*\.webp$/.test(entry.name))
      throw Error('角色图片命名不符合要求：'+entry.name);
    portraits.push(cast+'/'+entry.name);
  }
  portraits.sort();
}
fs.mkdirSync('dist',{recursive:true});
const base=path.resolve('dist','单词拍卖行');
const report=file=>console.log(file,(fs.statSync(file).size/1e6).toFixed(2)+' MB');
const script=js=>'<script>\n'+js+'\n</script>\n';

function template({mobile,web}){
  let html=read('index.html');
  if(mobile||web)html=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-edition="mobile">')
    .replace('单词拍卖行 · 免费开源版',web?'单词拍卖行 · 网页版 · 免费开源':'单词拍卖行 · 手机版 · 免费开源');
  if(web)html=html.replace('<link rel="icon" href="data:,">',[
    '<link rel="manifest" href="./app.webmanifest">',
    '<link rel="apple-touch-icon" sizes="180x180" href="./icon-180.png">',
    '<link rel="icon" type="image/png" sizes="192x192" href="./icon-192.png">'
  ].join('\n')).replace('正在打开词书和录音…','正在打开词书…').replace('载入离线读音','载入词书')
    .replace(/<small>一直停在这里？.*?<\/small>/,'<small>一直停在这里？请在浏览器中启用 JavaScript，再刷新页面。</small>');
  let css=[...html.matchAll(/<link rel="stylesheet" href="([a-z]+\.css)">/g)].map(m=>read(m[1])).join('\n');
  if(!web)for(const id of assets){
    const file='art/'+id+'.webp';
    css=css.replaceAll(file,'data:image/webp;base64,'+fs.readFileSync(file).toString('base64'));
  }
  const codec='/* fflate 0.8.3\n'+read('vendor/fflate-LICENSE.txt')+'*/\n'+read('vendor/fflate-0.8.3.js')+'\n'+read('compact.js');
  html=html.replace(/<link rel="stylesheet" href="[a-z]+\.css">\s*/g,'')
    .replace('</head>',()=>'<style>'+css+'</style>\n</head>')
    .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>script(file==='books.js'?compactBooks(read(file)):read(file)));
  const parts=html.split('<!-- audio-pack -->');
  if(parts.length!==2)throw Error('模板中缺少唯一的语音占位符');
  parts[0]+=script(codec);
  if(!web&&portraits.length){
    const art=Object.fromEntries(portraits.map(file=>[file,
      'data:image/webp;base64,'+fs.readFileSync(file).toString('base64')]));
    parts[0]+=script('window.AuctionArt='+JSON.stringify(art)+';');
  }
  return parts;
}

function writePage(file,opts,makeBank){
  const [start,end]=template(opts);
  const tmp=file+'.'+process.pid+'.tmp';
  try{
    const fd=fs.openSync(tmp,'wx');
    try{
      fs.writeFileSync(fd,start);
      const bank=makeBank(fd);
      fs.writeFileSync(fd,script('window.AUCTION_VOICES='+jsonExpression(JSON.stringify(bank)))+end);
    }finally{fs.closeSync(fd)}
    fs.renameSync(tmp,file);
  }finally{fs.rmSync(tmp,{force:true})}
  report(file);
}

function zip(cwd,name,entries){
  const tmp=name+'.'+process.pid+'.zip';
  try{
    execFileSync('zip',['-q','-X','-r',tmp,...entries],{cwd});
    fs.renameSync(tmp,name);
  }finally{fs.rmSync(tmp,{force:true})}
  report(name);
}

function offline(pack,mobile){
  const file=base+(mobile?'·手机版':'')+'.html';
  writePage(file,{mobile},fd=>writeOffline(fd,pack));
  if(mobile){
    const tmp=fs.mkdtempSync('dist/phone-');
    try{
      fs.linkSync(file,path.join(tmp,'index.html'));
      zip(tmp,base+'·手机离线包.zip',['index.html']);
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
  }
}

function website(pack){
  const tmp=fs.mkdtempSync('dist/site-');
  const extra=['app.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
  try{
    for(const file of extra)fs.copyFileSync('web/'+file,tmp+'/'+file);
    fs.mkdirSync(tmp+'/art');
    for(const id of assets)fs.copyFileSync('art/'+id+'.webp',tmp+'/art/'+id+'.webp');
    if(portraits.length)fs.mkdirSync(tmp+'/'+cast);
    for(const file of portraits)fs.copyFileSync(file,tmp+'/'+file);
    const local=Object.create(null);
    // Content-based names let hosts cache each clip without serving an old
    // pronunciation if a later build changes the ordering of the vocabulary.
    for(const [key,clip] of pack.clips){
      const hash=createHash('sha256').update(clip).digest('hex').slice(0,24);
      const folder='audio/'+hash.slice(0,2);
      fs.mkdirSync(tmp+'/'+folder,{recursive:true});
      const file=folder+'/'+hash+'.mp3';
      if(fs.existsSync(tmp+'/'+file)){
        if(!fs.readFileSync(tmp+'/'+file).equals(clip))throw Error('录音路径冲突');
      }else fs.writeFileSync(tmp+'/'+file,clip);
      local[key]=file;
    }
    writePage(tmp+'/index.html',{web:true},()=>({web:true,local,rows:pack.rows,variants:pack.variants}));
    fs.chmodSync(tmp,0o755);
    if(process.argv.includes('--static')){
      execFileSync('python3',['source.py'],{stdio:'inherit'});
      fs.copyFileSync('dist/source.zip',tmp+'/source.zip');
      zip(tmp,base+'·网站包.zip',['index.html',...extra,'art','audio','source.zip']);
    }
    // Only replace a previously generated website.
    if(fs.existsSync('dist/web')){
      if(!fs.existsSync('dist/web/index.html')||!read('dist/web/index.html').includes('单词拍卖行 · 网页版'))throw Error('请先移走 dist/web 下的其他内容');
      fs.rmSync('dist/web',{recursive:true});
    }
    fs.renameSync(tmp,'dist/web');
    console.log(path.resolve('dist/web/index.html'));
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}

async function main(){
  const terms=['NOTICE.md','vendor/fflate-LICENSE.txt','LICENSE'];
  const contents=terms.map(file=>read(file)).join('\n\n');
  fs.writeFileSync('license.js','// Generated by build.cjs\nwindow.AuctionLegal='+JSON.stringify(contents).replaceAll('<','\\u003c')+';\n');
  const pack=recordings();
  console.log('词书覆盖',pack.rows,'条，原始录音',pack.clips.size,'段');
  const all=process.argv.includes('--release'),mobile=process.argv.includes('--mobile'),web=process.argv.includes('--web');
  if(mobile||web||all)fs.mkdirSync('dist',{recursive:true});
  if(web||all)website(pack);
  if(mobile||all)offline(pack,true);
  if((!mobile&&!web)||all)offline(pack,false);
}
main().catch(err=>{console.error(err);process.exitCode=1});
