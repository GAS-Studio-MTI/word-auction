'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const scripts=['books','engine','campaign'].map(name=>new vm.Script(
  fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),{filename:name+'.js'}));
function load(seed){
  const window={},math=Object.create(Math);
  math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  const context=vm.createContext({window,Math:math});
  for(const script of scripts)script.runInContext(context);
  return {C:window.AuctionCampaign,E:window.AuctionEngine};
}
const {C,E}=load(2712);
const copy=value=>JSON.parse(JSON.stringify(value));
function profile(stars){
  const p={stars};
  C.restore(p);
  return p;
}
function game(book=0,stage=0){
  const pool=C.items(book,stage);
  const g=E.start(pool,book+4,pool.length);
  g.course={book,stage};
  return g;
}
function auction(g,action){
  if(action==='skip')E.lost(g,true);
  else{
    assert.equal(E.bid(g),true);
    if(action==='miss')E.answer(g,g.q.opts.find(opt=>opt!==g.q.key));
    else while(E.answer(g,g.q.key)==='stage'){}
  }
  assert.equal(g.phase,'feedback');
  assert.equal(g.history.at(-1).word,g.items[g.index].word);
  assert.equal(g.history.at(-1).meaning,g.items[g.index].meaning);
  if(g.index<g.items.length-1)E.next(g);
}
function score(p,book,stage,changes={}){
  const {count}=C.goals(book,stage);
  const {first=count,wins=count,checked=count,room}=changes;
  return C.settle(p,{course:{book,stage,checked,first},wins,room});
}

test('all 1,530 stages partition 30,560 source indices exactly once, independently of auction RNG',()=>{
  const another=load(62478).C;
  assert.deepEqual(Array.from(C.books,b=>b.stages),[228,200,217,621,264]);
  let stages=0,total=0,short=0;
  for(const {id:b,count,stages:n} of C.books){
    const seen=new Set();
    assert.equal(C.offset(b,0),0);
    assert.equal(C.offset(b,n),count);
    for(let s=0;s<n;s++){
      stages++;
      const cards=C.items(b,s),other=another.items(b,s);
      assert.equal(cards.length,C.offset(b,s+1)-C.offset(b,s));
      assert.equal(C.goals(b,s).count,cards.length);
      assert.ok(cards.length===19||cards.length===20);
      if(cards.length===19)short++;
      for(const [j,item] of cards.entries()){
        assert.equal(item.book,b);
        assert.equal(item.idx,other[j].idx);
        assert.equal(item.word,other[j].word);
        assert.ok(item.idx>=0&&item.idx<count);
        assert.equal(seen.has(item.idx),false);
        seen.add(item.idx);
        total++;
      }
    }
    assert.equal(seen.size,count);
  }
  assert.deepEqual([stages,total,short],[1530,30560,40]);
});

test('a new profile opens the first stage of each book only and locked or invalid stages cannot award stars',()=>{
  const p=profile();
  const saved=copy(p);
  for(const {id:b,stages:n} of C.books){
    assert.equal(C.accessible(p,b,0),true);
    assert.equal(C.accessible(p,b,1),false);
    assert.equal(score(p,b,1),undefined);
    assert.equal(score(p,b,n-1),undefined);
    for(const [book,s] of [[b,n],[b,-1],[b,1.5],[b,'0'],[-1,0],[5,0],['1',0]]){
      assert.equal(C.accessible(p,book,s),false);
      assert.equal(C.items(book,s).length,0);
      assert.equal(C.settle(p,{course:{book,stage:s},wins:20}),undefined);
    }
  }
  assert.equal(C.settle(p,{wins:20}),undefined);
  assert.deepEqual(copy(p),saved);
});

test('restore only accepts continuous valid star runs and clamps progression to each book length',()=>{
  const p=profile([[2,1,0,3],[1,3,4,1],['1',1],null,new Array(999).fill(2)]);
  assert.deepEqual(copy(p.stars.slice(0,4)),[[2,1],[1,3],[],[]]);
  assert.equal(p.stars[4].length,264);
  assert.equal(C.accessible(p,0,2),true);
  assert.equal(C.accessible(p,0,3),false);
  assert.equal(C.accessible(p,4,264),false);
  assert.deepEqual(copy(profile(copy(p.stars))),copy(p));
});

test('every book can be cleared in order, every fifth stage is harder, final stages are crowns',()=>{
  const p=profile();
  for(const {id:b,stages:n} of C.books){
    for(let s=0;s<n;s++){
      const goal=C.goals(b,s),difficulty=s===n-1||s%10===9?2:s%5===4?1:0;
      assert.equal(goal.pct,70+5*difficulty);
      assert.equal(goal.need,Math.ceil(goal.count*goal.pct/100));
      assert.equal(goal.wins,3+difficulty);
      assert.equal(goal.title,['普通关','挑战关','皇冠关'][difficulty]);
      assert.equal(C.accessible(p,b,s),true);
      assert.equal(C.accessible(p,b,s+1),false);
      const r=score(p,b,s);
      assert.deepEqual([r.pass,r.rating,r.unlock,r.complete],[true,3,true,s===n-1]);
      assert.equal(C.accessible(p,b,s+1),s+1<n);
      assert.equal(p.stars[b].length,s+1);
      assert.equal(score(p,b,s).unlock,false);
      assert.equal(p.stars[b].length,s+1);
    }
    assert.deepEqual(copy(p.stars[b]),Array(n).fill(3));
    assert.equal(score(p,b,0).complete,true);
  }
  assert.deepEqual(copy(profile(copy(p.stars))),copy(p));
});

test('coverage, first answers and auction wins each gate progress, replays upgrade but never downgrade stars',()=>{
  for(const {id:b,stages:n} of C.books){
    for(const s of [0,4,9,n-1]){
      const {count,need,wins}=C.goals(b,s);
      const stars=[];
      stars[b]=Array(s).fill(1);
      const p=profile(stars);
      for(const changes of [{checked:count-1},{first:need-1},{wins:wins-1}]){
        const r=score(p,b,s,changes);
        assert.deepEqual([r.rating,r.pass,r.unlock],[0,false,false]);
        assert.equal(p.stars[b].length,s);
      }
      assert.equal(score(p,b,s,{wins,first:need}).rating,1);
      assert.equal(p.stars[b][s],1);
      assert.equal(score(p,b,s,{wins,first:Math.ceil(.9*count)}).rating,2);
      assert.equal(score(p,b,s,{wins:wins+1,first:count}).rating,2);
      assert.equal(p.stars[b][s],2);
      const upgrade=score(p,b,s,{wins:wins+2,first:count});
      assert.equal(upgrade.rating,3);
      assert.equal(upgrade.unlock,false);
      assert.equal(score(p,b,s,{wins,first:need}).rating,1);
      assert.equal(score(p,b,s,{checked:0}).rating,0);
      assert.equal(p.stars[b][s],3);
    }
  }
});

test('one stage can earn four independent medals, one unlock, and a single rainbow award',()=>{
  const p=profile(),b=0,s=0;
  const run=(room,stars)=>score(p,b,s,{room,wins:[2,3,4,5][stars],first:stars===1?15:20});
  assert.equal(run(3,0).pass,false);
  assert.deepEqual(copy(p.roomStars[b]),[]);
  assert.equal(run(0,3).unlock,true);
  assert.equal(run(1,3).unlock,false);
  assert.equal(run(3,1).roomBest,1);
  assert.equal(run(2,2).roomBest,2);
  assert.deepEqual(copy(C.record(p,b,s)),{scores:[3,3,2,1],room:1,best:3,perfect:false});
  const q=copy(p);C.restore(q);
  assert.deepEqual(q.roomStars[b][s].join(), '3,3,2,1');
  assert.equal(run(1,2).roomBest,3);
  assert.equal(run(3,0).roomBest,1);
  assert.equal(run(2,3).previous,2);
  assert.equal(C.record(p,b,s).room,2);
  assert.equal(run(3,3).newPerfect,true);
  assert.equal(run(3,3).newPerfect,false);
  assert.equal(run(0,1).newPerfect,false);
  assert.deepEqual(copy(C.record(p,b,s)),{scores:[3,3,3,3],room:3,best:3,perfect:true});
  assert.deepEqual(copy(p.stars[b]),[3]);
  assert.equal(score(p,1,0,{room:0}).unlock,true);
  assert.equal(score(p,0,1,{room:2}).unlock,true);
  assert.deepEqual(copy(p.roomStars[1][0]),[3,0,0,0]);
  assert.deepEqual(copy(p.roomStars[0][1]),[0,0,3,0]);
  assert.equal(C.record(p,b,s).perfect,true);
});

test('legacy stars do not infer a room, and malformed room data cannot unlock levels or upgrade scores',()=>{
  const p={room:3,stars:[[3,2,1]],roomStars:[[null,[3,2,'1',-1,3],[1,false,null,1.2],[3,3,3,3]],[[1]]]};
  C.restore(p);
  assert.deepEqual(copy(p.roomStars),[[[0,0,0,0],[0,2,0,0],[1,0,0,0]],[],[],[],[]]);
  assert.equal(C.record(p,0,0).room,-1);
  assert.equal(C.accessible(p,0,4),false);
  score(p,0,0,{room:3,wins:4});
  assert.equal(C.record(p,0,0).room,-1);
  score(p,0,0,{room:0});
  assert.equal(C.record(p,0,0).room,0);
  const q=copy(p);
  C.restore(p);
  assert.deepEqual(copy(p),q);
});

test('campaign lots never replace a scheduled word, and an all-win run requires no recap',()=>{
  const g=game(3,0);
  assert.equal(C.begin(g),false);
  for(let i=0;i<g.items.length;i++){
    assert.equal(g.index,i);
    assert.equal(g.lot.item.idx,g.items[i].idx);
    assert.ok(!['pair','revenge'].includes(g.lot.kind));
    auction(g,'win');
  }
  assert.equal(g.lot.kind,'finale');
  assert.equal(g.history.length,g.items.length);
  assert.equal(C.begin(g),false);
  assert.equal(C.begin(g),false);
  assert.equal(g.rescue,null);
  assert.equal(g.course.checked,g.items.length);
  assert.equal(g.course.first,g.items.length);
  assert.equal(C.settle(profile(),g).rating,3);
});

test('recap queues failed and skipped lots, spaces repeats, survives reload and never credits a repeat as a first answer',()=>{
  let g=game();
  const n=g.items.length;
  for(let i=0;i<n;i++)auction(g,i===0?'miss':i<=6?'skip':'win');
  assert.equal(g.retries.length,0);
  assert.equal(g.misses,1);
  assert.equal(g.wins,n-7);
  const history=copy(g.history),cash=copy(g.cash);
  assert.equal(C.begin(g),true);
  assert.equal(C.begin(g),false);
  assert.equal(C.next(g),false);
  assert.equal(g.rescue.type,'recap');
  assert.equal(g.rescue.limit,0);
  assert.equal(g.rescue.queue.length,7);
  assert.equal(g.rescue.queue.find(q=>q.i===0).first,false);
  assert.equal(g.course.first,n-7);
  assert.equal(C.settle(profile(),g).pass,false);
  const target=g.rescue.queue[0].i;
  const calls=[],record=(...args)=>calls.push(args);
  let attempts=0,wrong=0;
  assert.equal(C.recapReward,50);
  while(g.rescue){
    assert.ok(++attempts<=9);
    const r=g.rescue,{i}=r.queue[0];
    assert.equal(g.items[i].idx,r.q.item.idx);
    assert.equal(r.q.opts.length,3);
    const fail=i===target&&wrong<2;
    const picked=fail?r.q.opts.find(value=>value!==r.q.key):r.q.key;
    const before=g.course.checked;
    const balance=g.cash[0];
    assert.equal(E.rescueAnswer(g,picked,record),undefined);
    const result=C.answer(g,picked,record);
    assert.equal(result.ok,!fail);
    assert.equal(result.amount,fail?0:C.recapReward);
    assert.equal(g.cash[0],balance+result.amount);
    assert.equal(calls.at(-1)[3],result.amount);
    assert.equal(g.course.checked,before+Number(!fail));
    if(fail){
      wrong++;
      assert.equal(r.queue[Math.min(3,r.queue.length-1)].i,target);
      assert.equal(r.queue[Math.min(3,r.queue.length-1)].first,false);
    }
    assert.equal(result.done,!r.queue.length);
    const saved=copy(g.rescue);
    g=E.upgrade(copy(g));
    assert.deepEqual(copy(g.rescue),saved);
    assert.equal(C.answer(g,picked,record),undefined);
    assert.equal(E.rescueNext(g),false);
    assert.equal(g.cash[0],balance+result.amount);
    assert.equal(calls.length,attempts);
    assert.equal(C.next(g),true);
    assert.equal(C.next(g),false);
  }
  assert.equal(wrong,2);
  assert.equal(attempts,9);
  assert.equal(g.course.checked,n);
  assert.equal(g.course.first,n-(target===0?1:2));
  assert.equal(g.wins,n-7);
  assert.ok(calls.every(call=>call[2]==='meaning'&&call[3]===(call[1]?C.recapReward:0)));
  assert.deepEqual(copy(g.history),history);
  assert.equal(g.income,7*C.recapReward);
  assert.equal(g.extras.length,7);
  assert.equal(new Set(g.extras.map(row=>row.index)).size,7);
  for(const row of g.extras){
    assert.equal(row.type,'recap');
    assert.equal(row.amount,C.recapReward);
    assert.equal(row.word,g.items[row.index].word);
    assert.ok(row.index<=6);
  }
  cash[0]+=g.income;
  assert.deepEqual(copy(g.cash),cash);
  assert.equal(C.begin(g),false);
  assert.equal(C.settle(profile(),g).pass,true);
  assert.deepEqual(copy(g.cash),cash);
});

test('a correct review of a single missed word never earns first credit or extra auction wins',()=>{
  const g=game(2,0);
  for(let i=0;i<g.items.length;i++)auction(g,i===g.items.length-1?'miss':'win');
  const wins=g.wins;
  const balance=g.cash[0];
  assert.equal(C.begin(g),true);
  for(const ok of [false,false,true]){
    const r=g.rescue;
    assert.equal(r.queue.length,1);
    assert.equal(r.queue[0].first,false);
    const result=C.answer(g,ok?r.q.key:'wrong',()=>{});
    assert.equal(result.amount,ok?C.recapReward:0);
    assert.equal(g.cash[0],balance+result.amount);
    assert.equal(C.answer(g,r.q.key),undefined);
    C.next(g);
    assert.equal(g.course.first,wins);
    assert.equal(g.wins,wins);
  }
  assert.equal(g.rescue,null);
  assert.equal(g.course.checked,g.items.length);
  assert.equal(C.settle(profile(),g).rating,2);
});

test('old recap feedback is not paid again when a game is restored',()=>{
  const g=game();
  for(let i=0;i<g.items.length;i++)auction(g,i===0?'skip':'win');
  assert.equal(C.begin(g),true);
  const balance=g.cash[0];
  C.answer(g,g.rescue.q.key);
  delete g.rescue.result.amount;
  g.cash[0]=balance;
  g.extras=[];
  g.income=0;
  const saved=E.upgrade(copy(g));
  assert.equal(saved.rescue.result.amount,0);
  assert.equal(C.answer(saved,saved.rescue.q.key),undefined);
  assert.equal(C.next(saved),true);
  assert.equal(C.begin(saved),false);
  assert.equal(saved.cash[0],balance);
  assert.equal(saved.income,0);
  assert.equal(saved.extras.length,0);
});

test('pawning and work never count as campaign answers, and a perfect recap alone cannot compensate for no auction wins',()=>{
  const g=game();
  {
    auction(g,'win');
    assert.equal(E.beginRescue(g,'pawn',0),true);
    E.rescueAnswer(g,g.rescue.q.key);
    E.rescueNext(g);
    g.cash[0]=500;
    assert.equal(E.beginRescue(g,'work'),true);
    E.rescueAnswer(g,g.rescue.q.key);
    E.rescueNext(g);
    assert.equal(g.wins,1);
    assert.equal(g.history.length,1);
  }
  for(let i=1;i<g.items.length;i++)auction(g,'skip');
  assert.equal(C.begin(g),true);
  assert.equal(g.course.checked,1);
  while(g.rescue){
    C.answer(g,g.rescue.q.key,()=>{});
    C.next(g);
  }
  assert.equal(g.course.checked,g.items.length);
  assert.equal(g.course.first,g.items.length);
  assert.equal(C.settle(profile(),g).pass,false);
});

test('room limits cannot be relaxed by changing preferences, while stricter preferences remain effective',()=>{
  const easy={difficulty:0,limit:0,speed:1.5};
  const hard={difficulty:3,limit:3,speed:.7};
  const defaults=[easy,{difficulty:1,limit:10,speed:1},{difficulty:2,limit:6,speed:.7},hard];
  for(let room=0;room<4;room++){
    assert.deepEqual(copy(C.rules(easy,room)),defaults[room]);
    assert.deepEqual(copy(C.rules(hard,room)),hard);
    for(const difficulty of [0,1,2,3])for(const speed of [.7,1,1.5])for(const limit of [0,3,6,10]){
      const p={difficulty,speed,limit},r=C.rules(p,room),base=defaults[room];
      assert.equal(r.difficulty,Math.max(difficulty,base.difficulty));
      assert.equal(r.speed,Math.min(speed,base.speed));
      assert.equal(r.limit,room?Math.min(limit||Infinity,base.limit):limit);
      assert.deepEqual(p,{difficulty,speed,limit});
    }
  }
});

test('casual and untimed free play share a daily ceiling, while campaigns and harder games do not',()=>{
  const p=profile(),date=new Date(2026,11,27);
  const g={room:0,difficulty:0,limit:6};
  C.noteRules(g);
  assert.equal(C.credit(p,g,19000,date),19000);
  const later={room:0,difficulty:2,limit:3};
  C.noteRules(later);
  assert.equal(C.credit(p,later,30000,date),30000);
  C.noteRules(later,{difficulty:1,limit:0});
  C.noteRules(later,{difficulty:3,limit:3});
  assert.equal(C.credit(p,later,2000,date),1000);
  assert.equal(C.credit(p,g,3000,date),0);
  assert.equal(C.credit(p,{...g,course:{}},30000,date),30000);
  assert.equal(C.credit(p,g,3500,new Date(2026,11,28)),3500);
});
