'use strict';
const fs=require('node:fs');
const {deflateRawSync}=require('node:zlib');
const {readPack,vocab}=require('./pack.cjs');
const {openPack}=require('./books.cjs');

function recordings(){
  const {clips,variants,rows}=openPack();
  const loose=readPack('local');
  if(Object.keys(loose).length!==vocab.size)throw Error('基础语音包不完整');
  for(const [key,b64] of Object.entries(loose)){
    if(clips.has(key))throw Error('重复录音 '+key);
    clips.set(key,Buffer.from(b64,'base64'));
  }
  return {clips,variants,rows};
}
const deflate=bytes=>deflateRawSync(bytes,{level:9});
function jsonExpression(json){
  return 'AuctionPack.json("'+deflate(Buffer.from(json)).toString('base64')+'")';
}
function compactBooks(src){
  const begin=src.indexOf('const payload='),end=src.indexOf(';\nconst cache=',begin);
  if(begin<0||end<0)throw Error('找不到词书数据');
  const start=begin+'const payload='.length;
  const rows=JSON.parse(src.slice(start,end));
  return src.slice(0,start)+jsonExpression(JSON.stringify(rows))+src.slice(end);
}

// Two printable ASCII characters per 13 bits in a raw-text script element.
// Excluding '<' and '&' keeps these blocks inert even across tag boundaries.
const alphabet=Buffer.from(Array.from({length:93},(_,i)=>i+33).filter(c=>c!==60&&c!==38));
function encode(bytes){
  const out=Buffer.allocUnsafe(2*Math.ceil(bytes.length*8/13));
  let bits=0,value=0,pos=0;
  function pair(){
    const n=value&8191;
    out[pos++]=alphabet[n%91];out[pos++]=alphabet[Math.floor(n/91)];
    value>>>=13;bits-=13;
  }
  for(const byte of bytes){
    value|=byte<<bits;bits+=8;
    if(bits>=13)pair();
  }
  if(bits)pair();
  return out;
}

function writeOffline(fd,pack){
  const items=Array.from(pack.clips).sort((a,b)=>a[1].length-b[1].length);
  // Group repetitive MP3 prefixes within the deflate dictionary. The player
  // joins each pair of slices exactly, retaining encoder delay and padding.
  const group=64,prefix=208,local=Object.create(null),sizes=[];
  for(let i=0;i<items.length;i+=group){
    const block=sizes.length,part=items.slice(i,i+group);
    const first=[],rest=[];
    let start=prefix*part.length;
    for(const [key,clip] of part){
      if(clip.length<prefix)throw Error('过短录音 '+key);
      const end=start+clip.length-prefix;
      local[key]=[block,first.length*prefix,start,end];
      first.push(clip.subarray(0,prefix));rest.push(clip.subarray(prefix));
      start=end;
    }
    const bytes=deflate(Buffer.concat([...first,...rest]));
    sizes.push(bytes.length);
    fs.writeFileSync(fd,'<script type="application/octet-stream" id="voice-'+block+'">');
    fs.writeFileSync(fd,encode(bytes));
    fs.writeFileSync(fd,'</script>\n');
    if(block%12===0||i+group>=items.length){
      const pct=Math.round(100*Math.min(i+group,items.length)/items.length);
      fs.writeFileSync(fd,'<script>document.getElementById("unpack-progress").value='+pct+'</script>\n');
    }
  }
  return {local,rows:pack.rows,variants:pack.variants,prefix,sizes};
}
module.exports={recordings,jsonExpression,compactBooks,encode,writeOffline};
