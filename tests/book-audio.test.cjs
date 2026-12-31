'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {readPack}=require('../voices/pack.cjs');
const {openPack,prepare}=require('../voices/books.cjs');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('the production lookup resolves every row of all five books, including alternate stresses',()=>{
  const pack=openPack(),local=readPack('local');
  const bank={local,gpt:{}};
  prepare(bank,pack);
  const env={window:{AUCTION_VOICES:bank},setTimeout:()=>1,clearTimeout:()=>{}};
  // All book keys must resolve to the actual base64 bytes for that key. Cache
  // one block at a time, as in the browser; no speech API is installed here.
  const blocks=[];
  for(const [key,data] of pack.clips){
    const [i,start,end]=local[key];
    const block=blocks[i]||=[];
    assert.equal(block.at(-1)?.end||0,start);
    assert.equal(end-start,Math.ceil(data.length/3)*4);
    block.push({data,end});
  }
  let current=-1, textContent, sourceURI;
  env.document={getElementById(id){
    const i=Number(id.replace('voice-',''));
    if(i!==current){
      current=i;
      textContent=blocks[i].map(({data})=>data.toString('base64')).join('');
    }
    return {textContent};
  }};
  env.Audio=class {constructor(src){sourceURI=src}play(){}pause(){}};
  for(const file of ['books.js','sound.js'])vm.runInNewContext(source(file),env);
  const {AuctionSound:S,AuctionBooks:B}=env.window;
  const heads=new Set(),lookups=new Map();
  let rows=0;
  for(const b of B.all){
    for(let i=0;i<b.count;i++){
      const item=B.item(b.id,i), word=item.word.trim().toLowerCase();
      const key=pack.variants[b.id+':'+word]?.[0]||word;
      assert.ok(Object.hasOwn(local,key),word+' @ '+b.name);
      assert.equal(S.hasClip(item.word,b.id),true,word+' @ '+b.name);
      if(!lookups.has(key))lookups.set(key,{word:item.word,book:b.id});
      heads.add(word); rows++;
    }
  }
  assert.equal(rows,30560);
  assert.equal(heads.size,13784);
  assert.equal(lookups.size,heads.size+50);
  assert.equal(S.packs().rows,rows);
  assert.equal(S.packs().local,13834);
  for(const key of pack.clips.keys())assert.ok(lookups.has(key),'unreachable audio: '+key);
  for(const key of Object.keys(local)){
    assert.ok(lookups.has(key),'not part of an exam book: '+key);
    const {word,book}=lookups.get(key);
    sourceURI=null;
    S.speak(word,null,'local',1,book);
    const expected=pack.clips.has(key)?pack.clips.get(key).toString('base64'):local[key];
    assert.equal(sourceURI,'data:audio/mpeg;base64,'+expected,word);
  }
  for(const [word,l,r] of [['lead',0,3],['desert',0,4],['abuse',1,2],['August',0,3],['record',0,3]]){
    S.speak(word,null,'auto',1,l);
    const left=sourceURI;
    S.speak(word,null,'auto',1,r);
    assert.notEqual(sourceURI,left,word);
    assert.notEqual(S.phonetic({word,book:l}),S.phonetic({word,book:r}));
  }
});

test('missing custom entries, damaged clips and legacy voice settings never use speech synthesis',()=>{
  let systemCalls=0, failure, heard;
  const window={
    AUCTION_VOICES:{local:{word:[1,0,8],share:'local'},gpt:{share:'other'}},
    speechSynthesis:{getVoices:()=>[{lang:'en-US',localService:true}],speak:()=>systemCalls++,cancel(){}},
    SpeechSynthesisUtterance:class {}
  };
  const Audio=class {constructor(src){heard=src}play(){}pause(){}};
  vm.runInNewContext(source('sound.js'),{window,Audio,document:{getElementById:()=>null},setTimeout:()=>1,clearTimeout:()=>{}});
  const S=window.AuctionSound;
  S.speak('word',reason=>failure=reason,'auto',1,0);
  assert.equal(failure,'offline');
  assert.equal(systemCalls,0);
  assert.equal(S.speak('custom unlisted word'),false);
  assert.equal(S.hasClip('custom unlisted word'),false);
  assert.equal(S.hasClip('constructor'),false);
  assert.equal(S.hasClip(' ShArE '),true);
  for(const mode of ['system','auto','local']){
    heard=null;
    assert.ok(S.speak(' ShArE ',null,mode));
    assert.equal(heard,'data:audio/mpeg;base64,local');
  }
  assert.equal(systemCalls,0);
});
