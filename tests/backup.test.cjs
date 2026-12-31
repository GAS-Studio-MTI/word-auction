'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=file=>fs.readFileSync(require.resolve('../'+file+'.js'),'utf8');
const scripts=['books','library','engine','campaign','backup'].map(file=>new vm.Script(source(file),{filename:file+'.js'}));
function harness(mobile=false){
  const map=new Map(),writes=[];
  const storage={
    get length(){return map.size},
    getItem(k){return map.get(k)??null},
    setItem(k,v){writes.push(k);map.set(k,v)},
    removeItem(k){writes.push(k);map.delete(k)}
  };
  const window={localStorage:storage,document:{documentElement:{dataset:{edition:mobile?'mobile':''}}}};
  const module={exports:{}},ctx=vm.createContext({window,module,Blob,JSON,Date});
  scripts.forEach(s=>s.runInContext(ctx));
  const {AuctionLibrary:L,AuctionBooks:B,AuctionEngine:E,AuctionCampaign:C}=window;
  const prefix=L.storagePrefix;
  const profile={vault:35080,tickets:10,venue:0,venues:[0],book:2,room:1,sound:!mobile,softMode:!!mobile,autoRead:false,
    speed:1.5,challenge:mobile?'classic':'listen',fxVolume:mobile?60:90,voiceVolume:70,vibration:false};
  C.restore(profile);
  const put=(key,val)=>storage.setItem(prefix+key,JSON.stringify(val));
  put('.v2.profile',profile);
  return {map,writes,storage,B,E,C,L,prefix,profile,put,...module.exports};
}
const custom=['blue','red','yellow','green'].map((word,i)=>({word,meaning:['蓝','红','黄','绿'][i]}));
function sample(h){
  const {L,B,profile:p,put}=h;
  p.stars[2].push(3,2);p.roomStars[2].push([1,3,2,0],[2,0,0,0]);
  p.shop={owned:['tides','gemstone','oracle'],skin:'tides',fx:'gemstone',title:'oracle',
    wishes:['phoenix'],outfits:[null,{skin:'tides',fx:'base-fx',title:'oracle'}]};
  p.daily={target:10,days:{'2026-12-31':{count:2,right:1,attempts:2,reviews:0,goal:10,words:['sing','song']}}};
  put('.v2.profile',p);
  L.record(B.item(3,12409),false,'meaning',-200);
  L.record(B.item(4,111),true,'english',100);
  L.record({...custom[0],level:3},false,'meaning',0);
  const old=JSON.parse(h.storage.getItem(h.prefix+':library:1'));
  put(':library:1',{...old,custom});
  const g=h.E.start(h.C.items(2,2),6);
  g.course={book:2,stage:2};g.id='active-1';
  g.challenge='mix';g.learningErrors=['blue'];
  h.E.bid(g);
  put('.v2.save',g);
}
test('desktop to phone keeps stage stars, daily progress, outfits, pending quiz, custom words and all book pages',()=>{
  const a=harness(),b=harness(true);
  sample(a);
  a.map.set('word-auction-mobile.v2.profile','another edition');
  a.map.set('word-auction-open.v2.profile','another dictionary');
  a.map.set('word-auction:books:1:0:4544','end');
  a.map.set('word-auction:books:1:0:1','unaligned');
  a.map.set('unrelated','private');
  b.map.set('word-auction.v2.profile','desktop');
  b.map.set('word-auction-mobile-open.v2.profile','legacy');
  b.map.set('unrelated','untouched');
  b.L.record(b.B.item(2,256),false,'meaning');
  const text=a.pack(a.snapshot(a.storage));
  assert.doesNotMatch(text,/another edition|another dictionary|unaligned|private|:4544/);
  const {data,stats}=b.unpack(text);
  assert.equal(stats.stages,2);assert.equal(stats.wrong,2);assert.equal(stats.owned,1);
  assert.equal(stats.days,1);assert.equal(stats.custom,4);assert.equal(stats.clothes,3);
  assert.match(stats.game,/专四第 3 关/);
  const before=b.snapshot(b.storage);
  b.restore(b.storage,before,data);
  const result=b.snapshot(b.storage);
  assert.equal(result[':books:1:2:256'],undefined);
  assert.equal(b.map.get('word-auction.v2.profile'),'desktop');
  assert.equal(b.map.get('word-auction-mobile-open.v2.profile'),'legacy');
  assert.equal(b.map.get('unrelated'),'untouched');
  const profile=JSON.parse(result['.v2.profile']);
  assert.equal(profile.sound,false);assert.equal(profile.softMode,true);assert.equal(profile.challenge,'classic');assert.equal(profile.fxVolume,60);
  assert.equal(profile.shop.outfits[1].skin,'tides');
  assert.equal(profile.daily.days['2026-12-31'].count,2);
  assert.equal(profile.roomStars[2][0][1],3);
  assert.equal(JSON.parse(result['.v2.save']).phase,'quiz');
  b.restore(b.storage,result,data,false);
  assert.deepEqual({...b.snapshot(b.storage)},data);
});
test('all auction phases and recap answers survive backup and recovery',()=>{
  const h=harness(),{E,C}=h;
  const g=E.start(C.items(1,0),6,20,1,()=>false,1,6,0);
  g.course={book:1,stage:0};
  const verify=()=>{
    h.put('.v2.save',g);
    const raw=h.snapshot(h.storage);
    const data=h.unpack(h.pack(raw)).data;
    assert.equal(data['.v2.save'],raw['.v2.save']);
    E.upgrade(JSON.parse(data['.v2.save']));
  };
  verify();
  g.rival={id:2,price:300,ok:false,delay:.15};
  E.lost(g,false);verify();
  E.steal(g,true);verify();
  E.answer(g,'incorrect');verify();
  for(let i=1;i<g.items.length;i++){
    E.next(g);verify();
    E.bid(g);verify();
    while(g.phase==='quiz'){E.answer(g,g.q.key);verify()}
  }
  assert.ok(C.begin(g));verify();
  C.answer(g,'错误');verify();
  C.next(g);C.answer(g,g.rescue.q.key);verify();
  C.next(g);verify();
});
test('aid, work and pawn saves survive even on one-word practice decks',()=>{
  const h=harness(),{E,B}=h;
  const g=E.start([B.item(0,1)],4);
  const verify=()=>{
    h.put('.v2.save',g);h.unpack(h.pack(h.snapshot(h.storage)));
  };
  g.assets=[{item:g.items[0],kind:'plain',value:300,sold:false}];
  for(const kind of ['work','aid','pawn']){
    g.cash[0]=0;
    assert.ok(E.beginRescue(g,kind,0));
    while(g.rescue){verify();E.rescueAnswer(g,g.rescue.q.key);verify();E.rescueNext(g)}
  }
});
test('invalid files, foreign keys, bad pages, missing quiz items and wrong dictionaries cannot be restored',()=>{
  const h=harness();sample(h);
  const good=h.pack(h.snapshot(h.storage)),before=h.snapshot(h.storage);
  h.writes.length=0;
  assert.throws(()=>h.unpack('not json'));
  assert.throws(()=>h.unpack('{"format":"incorrect"}'));
  assert.throws(()=>h.unpack(good.replace('35080','35081')),/校验/);
  const forge=fn=>{
    const file=JSON.parse(good);
    delete file.checksum;
    fn(file,file.data);
    file.checksum=h.checksum(file);
    assert.throws(()=>h.unpack(JSON.stringify(file)));
  };
  forge(f=>f.books='unknown');
  forge((f,d)=>d[':books:1:0:1']='{}\n[]');
  forge((f,d)=>d['.v2.save']='{}');
  forge((f,d)=>d['.v2.profile']='{"vault":1,"__proto__":{"bad":1}}');
  forge((f,d)=>d['.v2.profile']='{"vault":1,"shop":{"skin":"<broken>"}}');
  forge((f,d)=>d['.v2.profile']='{"vault":1,"stars":[[0,1]]}');
  forge((f,d)=>{const g=JSON.parse(d['.v2.save']);g.q.item=null;d['.v2.save']=JSON.stringify(g)});
  forge((f,d)=>{const k=Object.keys(d).find(k=>k.startsWith(':books:'));d[k]=d[k].replace('"wrong":1','"wrong":0')});
  forge((f,d)=>d['.v2.other']='{}');
  forge((f,d)=>delete d['.v2.profile']);
  assert.deepEqual(h.snapshot(h.storage),before);assert.equal(h.writes.length,0);
});
test('preview refuses stale data and quota failures roll back changed keys in reverse order',()=>{
  const a=harness(),b=harness(true);
  sample(a);
  const data=a.snapshot(a.storage);
  const seen=b.snapshot(b.storage);
  b.L.record(b.B.item(4,140),true,'meaning');
  b.writes.length=0;
  assert.throws(()=>b.restore(b.storage,seen,data),/变化/);
  assert.equal(b.writes.length,0);
  const before=b.snapshot(b.storage);
  let calls=0;
  const fail={...b.storage,setItem(k,v){if(++calls===3)throw new Error('QuotaExceededError');b.storage.setItem(k,v)}};
  assert.throws(()=>b.restore(fail,before,data),/未改变/);
  assert.ok(calls>=3);
  assert.deepEqual(b.snapshot(b.storage),before);
});
test('a full five-book library and 1,530 completed stages fit within one local transfer',()=>{
  const h=harness(),{B,C,L,profile:p}=h;
  let n=0;
  for(const b of C.books){
    p.stars[b.id]=Array(b.stages).fill(3);
    p.roomStars[b.id]=p.stars[b.id].map(()=>[3,3,3,3]);
    for(let i=0;i<b.count;i++){
      L.record(B.item(b.id,i),true,'meaning',100);
      n++;
    }
  }
  h.put('.v2.profile',p);
  const file=h.pack(h.snapshot(h.storage)),{stats}=h.unpack(file);
  assert.equal(n,30560);assert.equal(stats.stages,1530);assert.equal(stats.owned,n);
  assert.ok(Buffer.byteLength(file)<3*1024*1024);
});
