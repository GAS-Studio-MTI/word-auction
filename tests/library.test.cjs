const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../library.js'), 'utf8');
const counts = [4544,3991,4340,12410,5275], names=['四级','六级','专四','专八','雅思'];
function books() {
  return {all:counts.map((count,id)=>({id,name:names[id],count})),
    item(book,idx){if(!Number.isInteger(book)||!Number.isInteger(idx)||!counts[book]||idx<0||idx>=counts[book])return null;
      return {book,idx,level:book+4,word:'w'+book+'-'+idx,meaning:'义'+book+'-'+idx,pos:'n.',ipa:'wi',full:'n. 义'+book+'-'+idx,wrong:['错'],foils:['foil'],example:'',note:''};},
    brief(book,idx){const x=this.item(book,idx);return x&&{word:x.word,meaning:x.meaning,pos:x.pos,full:x.full};}};
}
function harness(seed={},mobile=false,Clock=Date) {
  const map=new Map(Object.entries(seed)); let bytes=0,maxWrite=0,writes=0,cap=5*1024*1024;
  const localStorage={get length(){return map.size;},key(i){return [...map.keys()][i]??null;},getItem(k){return map.get(String(k))??null;},
    setItem(k,v){k=String(k);v=String(v);const before=map.get(k);const next=bytes-(before?(k.length+before.length)*2:0)+(k.length+v.length)*2;if(next>cap)throw Error('quota');map.set(k,v);bytes=next;writes++;maxWrite=Math.max(maxWrite,(k.length+v.length)*2);},
    removeItem(k){k=String(k);const before=map.get(k);if(before){bytes-=(k.length+before.length)*2;map.delete(k);}},clear(){map.clear();bytes=0;}};
  const window={document:{documentElement:{dataset:{edition:mobile?'mobile':''}}},localStorage,AuctionBooks:books(),AH:{toast(){},modal(){throw Error('modal not expected')}}};
  const context=vm.createContext({window,localStorage,console,Date:Clock,JSON,Number,String,Math,Object,Array,Map,Set,Error});
  vm.runInContext(source,context,{filename:'library.js'}); return {lib:window.AuctionLibrary,map,window,stats:()=>({bytes,writes,maxWrite})};
}
test('library stores five books sparsely under 5MB and reloads by book/index',()=>{
  const h=harness(); for(let b=0;b<counts.length;b++)for(let i=0;i<counts[b];i++)h.lib.record(books().item(b,i),true,'meaning',1);
  const s=h.stats(); assert.ok(s.bytes<5*1024*1024,'storage '+s.bytes); assert.ok(s.maxWrite<20*1024,'single page write '+s.maxWrite);
  assert.equal(h.lib.summary().owned,30560); assert.equal(h.lib.summary(3).owned,counts[3]);
  const h2=harness(Object.fromEntries(h.map)); assert.equal(h2.lib.summary().owned,30560);
  assert.equal(h2.lib.review(3,3).length,0);
  assert.equal(h2.lib.mistakes(3,3).length,0);
  assert.equal(h2.lib.rank(books().item(0,0)),1); assert.equal(h2.lib.rank(books().item(4,5274)),1);
});
test('same lexical form in different books and legacy custom records remain independent',()=>{
  const h=harness(),a=books().item(0,9),b=books().item(1,9); a.word=b.word='same';a.meaning=b.meaning='同义';
  h.lib.record(a,true,'meaning',9);h.lib.record(b,false,'meaning',-2);
  assert.equal(h.lib.summary().owned,1);assert.equal(h.lib.summary().wrong,1);assert.equal(h.lib.rank(a),1);assert.equal(h.lib.rank(b),0);
  const custom={word:'same',meaning:'同义',pos:'n.',level:3,example:'',foils:[],wrong:[],note:''};h.lib.record(custom,true,'english',4);
  assert.equal(h.lib.summary().owned,2);assert.equal(h.lib.rank(custom),1);
});
test('all five books retain corrected mistakes until deliberate review, including after reload',()=>{
  const h=harness(),items=counts.map((n,id)=>books().item(id,n-1));
  for(const t of items){
    h.lib.record(t,false,'english',-100);
    h.lib.record(t,false,'meaning');
    h.lib.record(t,true,'meaning',50);
    h.lib.record(t,true,'english',70);
    assert.equal(h.lib.get(t).losses,2);
    assert.equal(h.lib.summary(t.book).wrong,1);
    assert.equal(h.lib.summary(t.book).due,1);
  }
  const h2=harness(Object.fromEntries(h.map));
  assert.equal(h2.lib.mistakes().length,5);
  for(const t of items){
    assert.equal(h2.lib.review(1,t.book)[0].idx,t.idx);
    const r=h2.lib.record(t,true,'meaning',0,{review:true});
    assert.equal(r.wrong,false);
    assert.equal(r.losses,2);
    assert.equal(r.profit,20);
    assert.equal(r.next,r.lastWin+1);
  }
  const h3=harness(Object.fromEntries(h2.map));
  assert.equal(h3.lib.summary().wrong,0);
  assert.equal(h3.lib.summary().due,0);
  h3.lib.record(items[3],false,'meaning');
  assert.equal(h3.lib.mistakes().length,1);
  assert.equal(h3.lib.get(items[3]).losses,3);
});
test('legacy key records restore',()=>{
  const item={word:'legacy',meaning:'旧词',pos:'n.',level:2,example:'',foils:[],wrong:[],note:''},key='word-auction:library:1';
  const h=harness({[key]:JSON.stringify({custom:[],log:[{item,wins:2,modes:['meaning','english'],days:1,updated:10}]})});
  assert.equal(h.lib.rank(item),2);
});
test('retired starter-deck records stay archived and never enter the new review or mistake pools',()=>{
  const key='word-auction:library:1';
  const log=[0,1,2,3].map(level=>({item:{word:'old'+level,meaning:'旧义'+level,level},wins:1,losses:1,wrong:true,next:1}));
  const {lib}=harness({[key]:JSON.stringify({log})});
  assert.equal(lib.summary().owned,4);
  assert.equal(lib.summary().wrong,1);
  assert.equal(lib.summary().due,1);
  assert.deepEqual([...lib.review(5)].map(row=>row.level),[3]);
  assert.deepEqual([...lib.mistakes(5)].map(row=>row.level),[3]);
});
for (const mobile of [false,true]) {
  const prefix=mobile?'word-auction-mobile':'word-auction', other=prefix+'-open';
  const key=prefix+'.v2.profile', alt=other+'.v2.profile', libKey=prefix+':library:1';
  test(prefix+' retains the original profile, unfinished game, room stars and mistakes when both versions exist',()=>{
    const profile={vault:1300,stars:[[3]],roomStars:[[[2,3,0,0]]],shop:{owned:['bolt']}};
    const old={[key]:JSON.stringify(profile),[prefix+'.v2.save']:'original game',
      [alt]:JSON.stringify({vault:9500,stars:[[1,2]]}),[other+'.v2.save']:'alternate game'};
    const original=harness(old,mobile);
    original.lib.record(books().item(3,12),false,'english',-120);
    original.lib.record(books().item(4,33),true,'meaning',200);
    assert.ok(original.map.has(prefix+':books:1:3:0'));
    const state=Object.fromEntries(original.map);
    const {lib,map}=harness(state,mobile);
    assert.equal(lib.storagePrefix,prefix);
    assert.deepEqual(Object.fromEntries(map),state);
    assert.deepEqual(JSON.parse(map.get(key)),profile);
    assert.equal(lib.mistakes()[0].word,'w3-12');
    assert.equal(lib.summary(4).owned,1);
    assert.equal(map.get(prefix+'.v2.save'),'original game');
  });
  test(prefix+' copies portable settings and custom cards from 1.1.0 once without importing incompatible IDs',()=>{
    const custom=['north','south','east','west'].map((word,i)=>({word,meaning:['北','南','东','西'][i]}));
    const data={[alt]:JSON.stringify({vault:1200,stars:[[3]],roomStars:[[[3,0,0,0]]],shop:{owned:['bolt']},lastCourse:{book:3,stage:24}}),
      [other+':library:1']:JSON.stringify({custom,log:[{item:{word:'old',meaning:'旧词'},wins:2}]}),
      [other+'.v2.save']:'another game',[other+':books:1:0:0']:'old page'};
    const {map,lib}=harness(data,mobile);
    for (const [k,v] of Object.entries(data))assert.equal(map.get(k),v);
    assert.equal(lib.summary().owned,0);
    assert.equal(lib.custom().length,4);
    assert.equal(map.has(prefix+'.v2.save'),false);
    assert.equal(map.has(prefix+':books:1:0:0'),false);
    assert.deepEqual(JSON.parse(map.get(libKey)),{custom});
    assert.deepEqual(JSON.parse(map.get(key)),{vault:1200,shop:{owned:['bolt']}});
    map.set(key,JSON.stringify({vault:42}));
    assert.deepEqual(JSON.parse(harness(Object.fromEntries(map),mobile).map.get(key)),{vault:42});
  });
}
test('fresh launch never seeds a save or imports records from a different edition',()=>{
  const {map,lib}=harness({'word-auction-open.v2.profile':'{"vault":550}'},true);
  assert.equal(map.size,1);
  assert.equal(lib.summary().owned,0);
  assert.equal(lib.summary().wrong,0);
});

function calendarClock() {
  let offset=0;
  return class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [Clock.now()])); }
    static now() {return new Date(2026,11,31+offset,13).getTime();}
    static advance(days) {offset+=days;}
  };
}

test('the seven-day calendar counts overdue, custom and book cards once across a year boundary',()=>{
  const Clock=calendarClock(),h=harness({},false,Clock),t=books().item(1,500);
  const c={level:3,word:'river',meaning:'河流'};
  h.lib.record(t,true,'meaning');
  h.lib.record(books().item(2,56),false,'meaning');
  h.lib.record(c,true,'english');
  assert.deepEqual([...h.lib.week()],[1,2,0,0,0,0,0]);
  assert.deepEqual([...h.lib.week(1)],[0,1,0,0,0,0,0]);
  assert.deepEqual([...h.lib.week('custom')],[0,1,0,0,0,0,0]);
  Clock.advance(1);
  const h2=harness(Object.fromEntries(h.map),false,Clock);
  const {lib}=h2;
  assert.deepEqual([...lib.week()],[3,0,0,0,0,0,0]);
  lib.record(t,true,'english',0,{review:true});
  assert.deepEqual([...lib.week()],[2,0,1,0,0,0,0]);
  Clock.advance(2);
  lib.record(t,true,'english',0,{review:true});
  assert.deepEqual([...lib.week()],[2,0,0,0,1,0,0]);
  Clock.advance(4);
  lib.record(t,true,'meaning',0,{review:true});
  assert.deepEqual([...lib.week()],[2,0,0,0,0,0,0]);
  assert.equal(lib.get(t).rank,5);
  Clock.advance(1);
  assert.deepEqual([...lib.week()],[2,0,0,0,0,0,1]);
  lib.record(t,false,'meaning',0,{review:true});
  assert.deepEqual([...lib.week()],[3,0,0,0,0,0,0]);
  assert.equal(lib.get(t).stage,0);
});

test('real answers update the daily log once and a custom correction needs an explicit review',()=>{
  const {lib,map,window}=harness(), calls=[];
  window.AH.learned=(t,ok,review)=>calls.push([t.word,ok,review]);
  const item={level:3,word:'shore',meaning:'海岸'};
  lib.record(null,true,'meaning');
  lib.record(item,false,'meaning');
  lib.record(item,true,'english');
  assert.equal(lib.summary('custom').wrong,1);
  assert.equal(lib.get(item).wrong,true);
  lib.record(item,true,'english',0,{review:true});
  const h=harness(Object.fromEntries(map));
  assert.equal(h.lib.summary('custom').wrong,0);
  assert.equal(h.lib.summary('custom').tomorrow,1);
  assert.equal(h.lib.get(item).losses,1);
  assert.deepEqual(calls,[['shore',false,false],['shore',true,false],['shore',true,true]]);
});

test('sprints prefer unresolved mistakes, then scheduled and weaker words, never choose archived starters',()=>{
  const Clock=calendarClock(),{window,lib}=harness({},false,Clock);
  const item=i=>books().item(0,i);
  window.AuctionCampaign={stageIndices:(b,s)=>{assert.equal(s,0);return [0,1,2,3,4,5,6,7,8,9]}};
  lib.record(item(77),true,'english');
  lib.record(item(55),true,'meaning');
  lib.record(item(55),true,'english');
  lib.record(item(43),false,'meaning');
  lib.record(item(43),false,'english');
  lib.record(item(9),false,'meaning');
  lib.record(books().item(2,21),false,'meaning');
  lib.record({word:'old',meaning:'旧词',level:1},true,'meaning');
  Clock.advance(1);
  lib.record(item(78),true,'meaning');
  assert.deepEqual([...lib.sprintItems(0)].map(t=>t.idx),[43,9,77,55,78]);
  const first=lib.sprintItems(1);
  assert.deepEqual([...first].map(t=>t.idx),[0,1,2,3,4]);
  const more=lib.sprintItems(1,first);
  assert.deepEqual([...more].map(t=>t.idx),[5,6,7,8,9]);
  assert.equal(lib.sprintItems(1,[...first,...more]).length,0);
  assert.equal(lib.sprintItems('custom').length,0);
  assert.equal(lib.sprintItems().some(t=>t.level===1),false);
  assert.deepEqual([...lib.review(3,0)].map(t=>t.idx),[43,9,77]);
  assert.deepEqual([...lib.mistakes(2,0)].map(t=>t.idx),[43,9]);
});

test('the Pages adapter fetches only the chosen IDs for a quick drill and deduplicates round reviews',()=>{
  const {window,lib}=harness();
  const loaded=[];
  window.AuctionBooks.waitFor=refs=>{
    loaded.push(Array.from(refs,t=>[t.book,t.idx]));
    return true;
  };
  window.AuctionCampaign={stageIndices:()=>[0,1,2,3,4,5]};
  for(let i=10;i<22;i++)lib.record(books().item(1,i),false,'english');
  const a=books().item(1,10),b=books().item(2,10),c=books().item(1,26);
  assert.equal(lib.week()[0],12);
  assert.deepEqual(loaded,[]);
  lib.open('sprint',3);
  lib.open('review',1);
  lib.roundReview([c,b,a,b,{book:1,idx:10},null]);
  assert.deepEqual(loaded[0],[[3,0],[3,1],[3,2],[3,3],[3,4]]);
  assert.deepEqual(loaded[1],[[1,10],[1,11],[1,12],[1,13],[1,14]]);
  assert.deepEqual(loaded[2],[[1,10],[1,26],[2,10]]);
  assert.equal(lib.summary().wrong,12);
});
