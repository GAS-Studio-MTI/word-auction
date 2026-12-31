'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const window={};
const math=Object.create(Math);
let seed=9537;
math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const context=vm.createContext({window,Math:math});
for(const file of ['books.js','engine.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
}
const E=window.AuctionEngine;
const deck=Array.from({length:40},(_,i)=>window.AuctionBooks.item(1,i));
const game=(size=20)=>E.start(deck,4,size);
function practice(items){
  const g=E.start(items,4);
  g.items=items;
  g.lot.item=items[0];
  return g;
}
const copy=value=>JSON.parse(JSON.stringify(value));
const restore=g=>E.upgrade(copy(g));
const wrong=q=>q.opts.find(option=>option!==q.key);
function buy(g){
  assert.equal(E.bid(g),true);
  while(E.answer(g,g.q.key)==='stage'){}
  assert.equal(g.feedback.type,'win');
}
function miss(g){
  assert.equal(E.bid(g),true);
  assert.equal(E.answer(g,wrong(g.q)),'miss');
}
function side(g,ok=true){
  const q=g.rescue.q;
  const result=E.rescueAnswer(g,ok?q.key:wrong(q));
  assert.equal(result.ok,ok);
  assert.equal(E.rescueNext(g),true);
  return result;
}
function audit(g){
  assert.equal(g.extras.reduce((sum,row)=>sum+row.amount,0),g.income);
  assert.equal(g.history.reduce((sum,row)=>sum+row.amount,10000)+g.income,g.cash[0]);
}

test('aid, work and pawning can start only during bidding or nonfinal feedback',()=>{
  const g=game(2);
  assert.equal(E.beginRescue(g,'unknown'),false);
  assert.equal(E.beginRescue(g,'pawn',0),false);
  assert.equal(E.beginRescue(g,'aid'),false);
  assert.equal(E.beginRescue(g,'work'),false);
  buy(g);
  assert.equal(E.beginRescue(g,'pawn',-1),false);
  assert.equal(E.beginRescue(g,'pawn','0'),false);
  assert.equal(E.beginRescue(g,'pawn',0),true);
  E.next(g);
  assert.equal(g.phase,'feedback');
  assert.equal(g.index,0);
  side(g,false);
  E.next(g);
  assert.equal(E.bid(g),true);
  assert.equal(E.beginRescue(g,'pawn',0),false);
  E.answer(g,g.q.key);
  g.cash[0]=0;
  for(const phase of ['feedback','result']){
    assert.equal(g.phase,phase);
    for(const type of ['pawn','work','aid'])assert.equal(E.beginRescue(g,type,0),false);
    E.next(g);
  }
  const offer=game();
  offer.rival.ok=false;
  E.lost(offer,false);
  offer.cash[0]=0;
  assert.equal(E.beginRescue(offer,'aid'),false);
});

test('all six aid scores pay once, keep auction clocks frozen and survive a reload per question',()=>{
  for(const [score,prize] of [300,300,500,800,1200,2000].entries()){
    let g=game();
    miss(g);
    const failed=g.history[0].word;
    E.next(g);
    E.tick(g,123);
    g.cash[0]=99;
    const {price,elapsed,deadline}=g,rival=copy(g.rival);
    assert.equal(E.beginRescue(g,'aid'),true);
    assert.equal(g.aids,1);
    assert.equal(g.rescue.q.item.word,failed);
    assert.equal(g.rescue.total,5);
    assert.equal(g.rescue.limit,3);
    assert.equal(new Set(g.rescue.items.map(item=>item.word)).size,5);
    assert.equal(E.rescueNext(g),false);
    assert.equal(E.beginRescue(g,'work'),false);
    E.tick(g,1e6);
    E.lost(g,false);
    assert.equal(E.bid(g),false);
    const log=[];
    for(let i=0;i<5;i++){
      const r=g.rescue;
      assert.equal(r.step,i);
      assert.equal(r.remaining,3000);
      assert.equal(r.result,null);
      assert.equal(r.q.opts.length,3);
      assert.ok(r.q.opts.includes(r.q.key));
      r.remaining=i<score?711:0;
      g=restore(g);
      assert.deepEqual(g.rescue,copy(r));
      const value=i<score?r.q.key:i%2?null:r.q.key;
      const result=E.rescueAnswer(g,value,(...args)=>log.push(args));
      assert.equal(result.ok,i<score);
      assert.equal(result.timeout,i>=score);
      assert.equal(result.done,i===4);
      assert.equal(result.amount,i===4?prize:0);
      g=restore(g);
      const snapshot=JSON.stringify(g);
      E.rescueAnswer(g,r.q.key,(...args)=>log.push(args));
      assert.equal(JSON.stringify(g),snapshot);
      assert.equal(E.rescueNext(g),true);
    }
    assert.equal(log.length,5);
    assert.equal(log.filter(args=>args[1]).length,score);
    assert.equal(g.rescue,null);
    assert.equal(E.rescueNext(g),false);
    assert.equal(g.phase,'bid');
    assert.deepEqual([g.price,g.elapsed,g.deadline],[price,elapsed,deadline]);
    assert.deepEqual(copy(g.rival),rival);
    assert.equal(g.history.length,1);
    assert.equal(g.cash[0],99+prize);
    assert.equal(g.income,prize);
    assert.deepEqual(copy(g.extras),[{type:'aid',amount:prize,index:1}]);
  }
});

test('aid is restricted to two rounds below 100, even with just one word',()=>{
  const g=game(1);
  g.cash[0]=100;
  assert.equal(E.beginRescue(g,'aid'),false);
  for(let i=0;i<2;i++){
    g.cash[0]=0;
    assert.equal(E.beginRescue(g,'aid'),true);
    for(let j=0;j<5;j++){
      assert.equal(g.rescue.q.item.word,g.items[0].word);
      assert.equal(E.rescueAnswer(g,null).timeout,true);
      E.rescueNext(g);
    }
    assert.equal(g.cash[0],300);
  }
  g.cash[0]=0;
  assert.equal(E.beginRescue(g,'aid'),false);
  assert.equal(E.beginRescue(g,'work'),true);
  assert.equal(side(g).amount,100);
});

test('work and repeat aid prioritize remaining mistakes and rotate away from resolved ones',()=>{
  const g=game();
  miss(g);E.next(g);miss(g);
  const [first,last]=g.history.map(row=>row.word);
  g.cash[0]=600;
  for(const word of [last,first]){
    assert.equal(E.beginRescue(g,'work'),true);
    assert.equal(g.rescue.limit,0);
    assert.equal(g.rescue.q.item.word,word);
    side(g);
  }
  assert.equal(g.cash[0],800);
  assert.equal(E.beginRescue(g,'work'),true);
  const sideMiss=g.rescue.q.item.word;
  assert.ok(![first,last].includes(sideMiss));
  assert.equal(side(g,false).amount,0);
  assert.equal(g.cash[0],800);
  assert.equal(E.beginRescue(g,'work'),true);
  assert.equal(g.rescue.q.item.word,sideMiss);
  side(g);
  assert.equal(g.cash[0],900);
  assert.equal(E.beginRescue(g,'work'),false);
  assert.equal(g.extras.length,3);
  assert.equal(g.combo,0);
  assert.equal(g.attempts,2);

  const h=game();
  miss(h);E.next(h);miss(h);
  h.cash[0]=0;
  E.beginRescue(h,'aid');
  const old=h.rescue.items.map(item=>item.word);
  assert.equal(old[0],h.history[1].word);
  assert.equal(old[1],h.history[0].word);
  for(let i=0;i<5;i++)side(h,i!==1);
  h.cash[0]=0;
  const saved=restore(h);
  E.beginRescue(saved,'aid');
  assert.equal(saved.rescue.q.item.word,old[1]);
  assert.ok(saved.rescue.items.slice(1).every(item=>!old.includes(item.word)));
});

test('work and aid restore the right book for identical word and gloss, including after reload',()=>{
  const B=window.AuctionBooks;
  const find=b=>Array.from({length:B.all[b].count},(_,i)=>i).find(i=>B.brief(b,i).word==='abuse');
  const verb=B.item(1,find(1)),noun=B.item(2,find(2));
  assert.equal(verb.word,'abuse');
  assert.equal(verb.word,noun.word);
  assert.equal(verb.meaning,noun.meaning);
  assert.notEqual(verb.pos,noun.pos);
  let g=practice([verb,noun,B.item(0,0),B.item(0,1),B.item(0,2)]);
  miss(g);E.next(g);miss(g);
  g.cash[0]=0;
  const aid=restore(g);
  assert.equal(E.beginRescue(aid,'aid'),true);
  assert.deepEqual(copy(aid.rescue.items.slice(0,2)),copy([noun,verb]));
  const logged=[];
  for(const expected of [noun,verb]){
    g=restore(g);
    assert.equal(E.beginRescue(g,'work'),true);
    assert.deepEqual(g.rescue.q.item,copy(expected));
    E.rescueAnswer(g,g.rescue.q.key,item=>logged.push([item.book,item.idx]));
    E.rescueNext(g);
  }
  assert.deepEqual(logged,[[2,noun.idx],[1,verb.idx]]);
  assert.equal(g.reviews.length,2);
  assert.ok(g.reviews.every(row=>row.ok));
});

test('book zero and local cards remain separate, and legacy text-only reviews can be resolved',()=>{
  const first=window.AuctionBooks.item(0,0);
  const local={...first,level:3};
  delete local.book;delete local.idx;
  const g=practice([first,local,window.AuctionBooks.item(0,1)]);
  miss(g);E.next(g);miss(g);
  g.cash[0]=100;
  delete g.reviews;
  const rebuilt=restore(g);
  for(const expected of [local,first]){
    assert.equal(E.beginRescue(rebuilt,'work'),true);
    assert.deepEqual(rebuilt.rescue.q.item,copy(expected));
    side(rebuilt);
  }
  const legacy=copy(g);
  legacy.reviews=[{word:first.word,meaning:first.meaning,ok:false}];
  const saved=restore(legacy);
  assert.equal(E.beginRescue(saved,'work'),true);
  assert.deepEqual(saved.rescue.q.item,copy(first));
  side(saved);
  assert.equal(saved.reviews.length,1);
  assert.equal(saved.reviews[0].ok,true);
});

test('one asset per paid win, correct liquidation prices and no double sale across reloads',()=>{
  let g=game();
  for(let i=0;i<11;i++){buy(g);E.next(g)}
  assert.equal(g.assets.length,11);
  assert.equal(g.assets[8].kind,'pair');
  assert.equal(g.assets[10].kind,'golden');
  for(const [index,value] of [[0,300],[4,900],[10,1200]]){
    const before=g.cash[0],word=g.assets[index].item.word;
    assert.equal(g.assets[index].value,value);
    assert.equal(E.beginRescue(g,'pawn',index),true);
    assert.equal(g.rescue.q.item.word,word);
    assert.equal(side(g,false).amount,0);
    assert.equal(g.assets[index].sold,false);
    assert.equal(g.cash[0],before);
    assert.equal(E.beginRescue(g,'pawn',index),true);
    assert.equal(E.bid(g),false);
    assert.equal(E.rescueAnswer(g,g.rescue.q.key).amount,value);
    g=restore(g);
    E.rescueAnswer(g,g.rescue.q.key);
    E.rescueNext(g);
    assert.equal(g.assets[index].sold,true);
    assert.equal(g.cash[0],before+value);
    assert.equal(E.beginRescue(g,'pawn',index),false);
    assert.deepEqual(copy(g.extras.at(-1)),{type:'pawn',amount:value,index:g.index,word});
    audit(g);
  }
  assert.equal(g.combo,11);
  assert.equal(g.income,2400);
  assert.equal(g.history.length,11);
});

test('rally requires a settled balance below 1000 and last place, never a temporary debit',()=>{
  for(const [before,rival,active] of [[1900,2000,false],[1899,2000,true],[1899,950,false]]){
    let g=game();
    g.cash[0]=before;
    g.cash[1]=rival;
    assert.equal(E.bid(g),true);
    g=restore(g);
    assert.equal(g.rally,false);
    assert.equal(E.gain(g,g.paid).rally,0);
    E.answer(g,wrong(g.q));
    assert.equal(g.rally,active);
  }
  const g=game();
  g.cash[0]=1500;
  assert.equal(E.bid(g),true);
  const saved=restore(g);
  E.answer(saved,saved.q.key);
  assert.equal(saved.cash[0],1600);
  assert.equal(saved.feedback.rally,0);
});

test('rally preview and actual net gain agree, including combo, revenge, third-win and exit',()=>{
  const g=game();
  g.cash[0]=1800;
  miss(g);
  assert.equal(g.rally,true);
  for(const [i,base,perk,refund,rally,streak] of [[1,300,0,0,150,0],[2,300,30,900,150,0],[3,300,75,0,150,500]]){
    E.next(g);
    const initial=g.cash[0],preview=E.gain(g,g.price);
    const amount=base+perk+refund+rally+streak;
    assert.deepEqual(copy(preview),{base,perk,refund,rally,streak,amount});
    buy(g);
    assert.equal(g.cash[0],initial+amount);
    for(const key of Object.keys(preview)){
      assert.equal(g.feedback[key],preview[key]);
      assert.equal(g.history.at(-1)[key],preview[key]);
    }
    assert.equal(g.rallyStreak,i%3);
    assert.equal(g.rally,i<3);
  }
  assert.equal(g.cash[0],3755);
  assert.equal(g.revenges,1);
  E.next(g);
  assert.equal(E.gain(g,g.price).rally,0);
});

test('rally adds half the free steal, counts wins not stages, resets on a miss and exits at 3000',()=>{
  const g=game();
  g.cash[0]=1800;
  miss(g);E.next(g);
  g.rival.ok=false;
  E.lost(g,false);
  const preview=E.gain(g,g.price,true);
  assert.equal(preview.base,600);
  assert.equal(preview.rally,300);
  E.steal(g,true);
  E.answer(g,g.q.key);
  assert.equal(g.feedback.amount,900);
  assert.equal(g.rallyStreak,1);
  assert.equal(g.assets.length,0);
  E.next(g);
  miss(g);
  assert.equal(g.rallyStreak,0);
  E.next(g);
  buy(g);
  assert.equal(g.rally,true);
  g.cash[0]=2700;
  E.beginRescue(g,'pawn',0);
  side(g);
  assert.equal(g.cash[0],3000);
  assert.equal(g.rally,false);
  assert.equal(g.rallyStreak,0);
});

test('insurance cancels a loss once, still records errors and never schedules a second refund',()=>{
  for(const timeout of [true,false]){
    let g=game();
    g.limit=3;
    E.bid(g);g.insured=true;
    g=restore(g);
    const recorded=[];
    const record=(...args)=>recorded.push(args);
    if(timeout)E.tick(g,3000,record);
    else E.answer(g,wrong(g.q),record);
    E.tick(g,9999,record);
    E.answer(g,g.q.key,record);
    assert.equal(g.feedback.timeout,timeout);
    assert.equal(g.feedback.insurance,900);
    assert.equal(g.history[0].insurance,900);
    assert.equal(g.feedback.amount,0);
    assert.equal(g.cash[0],10000);
    assert.equal(g.misses,1);
    assert.equal(g.retries.length,0);
    assert.equal(g.assets.length,0);
    assert.equal(recorded.length,1);
    assert.equal(recorded[0][1],false);
    assert.equal(recorded[0][3],0);
    E.next(g);
    assert.equal(g.insured,false);
    miss(g);
    assert.equal(g.feedback.insurance,0);
    assert.equal(g.retries.length,1);
    audit(g);
  }
});

test('legacy restoration reconstructs purchased assets, twin choices and missed cards without minting coins',()=>{
  const g=game();
  for(let i=0;i<11;i++){buy(g);E.next(g)}
  g.rival.ok=false;E.lost(g,false);E.steal(g,true);E.answer(g,g.q.key);E.next(g);
  miss(g);
  const old=copy(g);
  for(const name of ['aids','assets','income','extras','reviews','rally','rallyStreak','insured','rescue'])delete old[name];
  E.upgrade(old);
  assert.equal(old.assets.length,g.assets.length);
  assert.equal(old.assets.length,11);
  assert.equal(old.assets[8].item.word,g.history[8].word);
  assert.equal(old.assets[8].item.wrong.length,2);
  assert.equal(old.assets[10].value,1200);
  assert.equal(old.cash[0],g.cash[0]);
  assert.equal(old.income,0);
  assert.equal(old.aids,0);
  assert.equal(old.rescue,null);
  assert.equal(old.insured,false);
  audit(old);
  old.cash[0]=0;
  E.beginRescue(old,'aid');
  assert.equal(old.rescue.q.item.word,g.history.at(-1).word);
});
