'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function init(){
  const w={AuctionSound:{hasClip:()=>true}};
  for(const f of ['journal','books','engine','campaign'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'),{window:w});
  return {J:w.AuctionJournal,E:w.AuctionEngine,B:w.AuctionBooks,C:w.AuctionCampaign,w};
}
test('daily goals count spellings, not taps or books, and a retry can never award another stamp',()=>{
  const {J}=init(),p={},date=new Date(2026,11,31,23,59);
  J.restore(p,date);J.setGoal(p,5,date);
  for(const word of ['Share','uS','  share ','US','One','two'])assert.equal(J.log(p,{word},false,false,date),false);
  assert.equal(J.log(p,{word:'five'},true,true,date),true);
  assert.equal(J.log(p,{word:'five'},true,true,date),false);
  const t=J.recent(p,1,date)[0];
  assert.equal(t.count,5);assert.equal(t.attempts,8);assert.equal(t.right,2);assert.equal(t.reviews,2);
  const next=new Date(2027,0,1);
  J.log(p,{word:'one'},true,false,next);J.setGoal(p,20,next);
  const rows=J.recent(p,28,next);assert.equal(rows.length,28);assert.equal(rows[26].id,'2026-12-31');
  assert.equal(rows[26].hit,true);assert.equal(rows[27].goal,20);assert.equal(rows[27].count,1);
  assert.equal('words' in rows[26],false);
  assert.equal(J.log(p,{word:"Don't"},true,false,next),false);
  assert.equal(J.log(p,{word:'don’t'},true,false,next),false);
  assert.equal(J.recent(p,1,next)[0].count,2);
});
test('rolling history stores only 90 days and only today holds spellings',()=>{
  const {J}=init(),p={daily:{target:33,days:{abc:17}}};
  for(let i=0;i<165;i++)J.log(p,{word:'cat'},true,false,new Date(2026,1,i));
  assert.equal(Object.keys(p.daily.days).length,90);
  assert.equal(Object.values(p.daily.days).filter(d=>d.words).length,1);
  assert.equal(p.daily.target,10);
});
test('gaps preserve original boundaries and never disclose the answer in a second occurrence',()=>{
  const {J,B}=init();
  for(const example of ['A caterpillar was there.','Cat loves another cat.','', 'A cat.'])assert.equal(J.gap({word:'cat',example}),undefined);
  assert.equal(J.gap({word:'cat',example:'A Cat was asleep.'}).join('…'),'A … was asleep.');
  let total=0;
  for(const {id,count} of B.all)for(let i=0;i<count;i++){
    const item=B.item(id,i),gap=J.gap(item);
    if(!gap)continue;
    total++;
    assert.equal(gap.join(item.word).toLowerCase(),item.example.trim().toLowerCase());
  }
  assert.ok(total>8000);console.log('Verified eligible context cards',total);
});
test('tap-only context and audio prompts preserve item identity, answers, restart and special lot rules',()=>{
  const {E,J,C,w}=init();
  for(const fmt of ['listen','context','mix','classic']){
    const items=C.items(3,0),g=E.start(items,6,items.length,1,()=>false,1,10);
    g.course={book:3,stage:0};g.challenge=fmt;
    assert.equal(E.restart(g).challenge,fmt);
    while(true){
      const tag=J.prompt(g);
      if(['box','finale','pair','fake'].includes(g.lot.kind))assert.equal(tag,'');
      assert.equal(E.bid(g),true);
      if(tag)assert.equal(g.q.mode,tag==='listen'?'meaning':'english');
      const raw=JSON.stringify(g),resumed=E.upgrade(JSON.parse(raw));
      assert.equal(JSON.stringify(resumed.q),JSON.stringify(g.q));assert.equal(J.prompt(resumed),tag);
      while(g.phase==='quiz'){
        assert.equal(g.q.opts.filter(x=>x===g.q.key).length,1);
        E.answer(g,g.q.key);
      }
      if(g.index===items.length-1)break;
      E.next(g);
    }
    assert.equal(g.wins,g.items.length);
    assert.equal(C.begin(g),false);assert.equal(g.course.first,items.length);
  }
  w.AuctionSound.hasClip=()=>false;
  const g=E.start(C.items(0,0),6);g.course={book:0,stage:0};g.challenge='listen';
  assert.equal(J.prompt(g),'');assert.equal(E.bid(g),true);assert.equal(g.q.mode,'meaning');
});
