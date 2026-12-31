'use strict';
// MP3s form one binary stream across 14 ordered files. Only small, non-executable blocks of
// base64 go into the page. The browser decodes one clip when the user taps.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {isMP3,vocab}=require('./pack.cjs');
const senses=require('./senses.json');

function catalog(){
  const env={window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../books.js'),'utf8'),env);
  const {all,item}=env.window.AuctionBooks;
  const keys=new Set(), variants=Object.create(null);
  let rows=0;
  for(const b of all){
    for(let i=0;i<b.count;i++){
      const word=item(b.id,i).word.trim().toLowerCase();
      keys.add(word);
      rows++;
      if(!Object.hasOwn(senses,word))continue;
      const matches=senses[word].filter(([books])=>books.includes(String(b.id)));
      if(matches.length!==1)throw Error('异读词没有唯一读音 '+b.name+' '+word);
      const id=senses[word].indexOf(matches[0]);
      const key=id?word+'~'+id:word;
      variants[b.id+':'+word]=[key,matches[0][1]];
      keys.add(key);
    }
  }
  for(const [word,entries] of Object.entries(senses)){
    for(const [books] of entries){
      for(const b of books)if(!variants[b+':'+word])throw Error('词书中找不到指定的异读词 '+b+' '+word);
    }
  }
  for(const key of vocab.keys())keys.delete(key);
  return {keys,variants,rows};
}

function openPack(filename){
  const bytes=filename ? fs.readFileSync(filename) : Buffer.concat(
    Array.from({length:14},(_,i)=>fs.readFileSync(
      path.join(__dirname,'books-'+String(i).padStart(2,'0')+'.bin'))));

  const newline=bytes.indexOf(10);
  if(newline<1)throw Error('词书语音目录缺失');
  const header=JSON.parse(bytes.toString('utf8',0,newline));
  const {keys,variants,rows}=catalog();
  const clips=new Map();
  let pos=newline+1;
  for(const [key,size] of header){
    if(!keys.delete(key)||!Number.isSafeInteger(size)||size<1||pos+size>bytes.length)
      throw Error('词书录音索引异常 '+key);
    const data=bytes.subarray(pos,pos+size);
    if(!isMP3(data))throw Error('无效录音 '+key);
    clips.set(key,data);
    pos+=size;
  }
  if(keys.size)throw Error('缺少 '+keys.size+' 段词书录音，首个为 '+keys.values().next().value);
  if(pos!==bytes.length)throw Error('语音包长度异常');
  return {clips,variants,rows};
}

function prepare(audio,pack=openPack()){
  audio.variants=pack.variants;
  audio.rows=pack.rows;
  let block=0,start=0;
  for(const [key,clip] of pack.clips){
    const length=4*Math.ceil(clip.length/3);
    if(start+length>1024*1024){block++;start=0}
    audio.local[key]=[block,start,start+length];
    start+=length;
  }
  // Stream the blocks directly to the output file to avoid building a
  // 100+ MB Unicode string and copying it on each HTML replacement.
  return function write(fd,onProgress){
    let current=-1, parts=[];
    function flush(){
      if(parts.length){
        fs.writeFileSync(fd,'<script type="application/octet-stream" id="voice-'+current+'">'+parts.join('')+'</script>\n');
        if(current%8===0||current===block)onProgress?.(Math.round(100*(current+1)/(block+1)));
      }
      parts=[];
    }
    for(const [key,clip] of pack.clips){
      const [block]=audio.local[key];
      if(current!==block){flush();current=block}
      parts.push(clip.toString('base64'));
    }
    flush();
  };
}
module.exports={catalog,openPack,prepare};
