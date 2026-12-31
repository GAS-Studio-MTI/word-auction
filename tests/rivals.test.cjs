'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scripts = ['books.js', 'engine.js'].map(file =>
  new vm.Script(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {filename:file}));

function load(seed, highTail = false) {
  const window = {}, math = Object.create(Math);
  math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const u = seed / 4294967296;
    return highTail ? .9 + .1*u : u;
  };
  const ctx = vm.createContext({window, Math:math});
  scripts.forEach(script => script.runInContext(ctx));
  const E = window.AuctionEngine;
  const decks = window.AuctionBooks.all.map(({id})=>Array.from({length:40},(_,i)=>window.AuctionBooks.item(id,i)));
  const game = (difficulty, speed=1, deck=1, room=0) =>
    E.start(decks[deck], 4, 20, speed, undefined, difficulty, 0, room);
  return {E, game};
}

test('three distinct opponents per game keep their seats, names and pending plan on reload', () => {
  const {E,game}=load(44773);
  assert.equal(E.npcs.length,12);
  for(const field of ['id','name','skin','trait','line']){
    assert.equal(new Set(E.npcs.map(cat=>cat[field])).size,E.npcs.length);
    assert.ok(E.npcs.every(cat=>cat[field]?.trim()));
  }
  const seen=new Set(),lineups=new Set();
  for(let n=0;n<80;n++){
    const g=game(2);
    assert.equal(new Set(g.npcs).size,3);
    const lineup=[...g.npcs];
    lineups.add(lineup.join(','));
    for(const seat of [1,2,3]){
      const cat=E.npc(g,seat);
      assert.equal(cat.id,g.npcs[seat-1]);
      assert.equal(E.people(g)[seat],cat.name);
      seen.add(cat.id);
    }
    E.tick(g,130);
    const state=JSON.stringify(g);
    const saved=E.upgrade(JSON.parse(state));
    assert.equal(JSON.stringify(saved),state);
    E.lost(saved,true);E.next(saved);
    assert.deepEqual([...saved.npcs],lineup);
  }
  assert.equal(seen.size,E.npcs.length);
  assert.ok(lineups.size>50);
});

test('legacy or corrupted lineups retain original seat identities and do not redraw the current offer',()=>{
  const {E,game}=load(9123);
  for(const invalid of [undefined,[],['chef','chef','lion'],['bee','no-cat','pilot']]){
    const g=game(3);
    g.npcs=invalid;
    const plan=JSON.stringify(g.rival),deadline=g.deadline;
    const saved=E.upgrade(JSON.parse(JSON.stringify(g)));
    assert.deepEqual([...E.people(saved)],['你','橘老板','栗总','糯米酱']);
    assert.equal(JSON.stringify(saved.rival),plan);
    assert.equal(saved.deadline,deadline);
  }
});

test('first lot gives beginners room, and the high-tail stream still offers a steal', () => {
  const {E,game} = load(141421);
  assert.equal(game().difficulty, 1);
  for (const speed of [.7,1,1.5]) {
    for (const d of [0,1,2]) {
      for (let n=0; n<100; n++) {
        const g = game(d,speed);
        assert.equal(g.difficulty, d);
        if (d < 2) {
          assert.ok(g.rival.price <= 300);
          E.tick(g, g.delay + 6*g.interval);
          assert.equal(g.price, 300);
        } else {
          E.tick(g, g.delay + g.interval + 300*speed);
          assert.equal(g.price, 800);
        }
        assert.equal(g.phase, 'bid');
      }
    }
  }
  const tail = load(20261229,true);
  for (const d of [1,2]) {
    const g = tail.game(d, 1.5, 2);
    assert.ok(g.rival.id > 0 && !g.rival.ok);
    tail.E.tick(g, g.deadline);
    assert.equal(g.phase, 'offer');
  }
});

test('speed scales price steps and reaction time without re-rolling the bidder', () => {
  for (const d of [0,1,2,3]) {
    const sessions = [.7,1,1.5].map(speed => {
      const {E,game} = load(16384);
      return {E,g:game(d,speed),speed};
    });
    for (let n=0; n<20; n++) {
      const baseline = sessions[1].g, snapshot = JSON.stringify(baseline.rival);
      const deadline = baseline.deadline;
      for (const {E,g,speed} of sessions) {
        assert.equal(JSON.stringify(g.rival), snapshot);
        assert.ok(Math.abs(g.deadline - deadline*speed) < 1e-8);
        E.lost(g, true);
        E.next(g);
      }
    }
  }
});

function tally() {
  return {count:0, bids:0, correct:0, opening:0, took:0, mochi:0, mochiPresent:0};
}
function add(t, g) {
  t.count++;
  t.bids += g.rival.price;
  t.correct += Number(g.rival.ok);
  t.opening += Number(g.rival.price===900);
  t.took += g.deadline;
  if(g.npcs.includes('mochi'))t.mochiPresent++;
  if(g.npcs[g.rival.id-1]==='mochi')t.mochi++;
}
function summarize(t) {
  return {
    meanPrice:Math.round(t.bids/t.count), meanMs:Math.round(t.took/t.count),
    correctPct:+(100*t.correct/t.count).toFixed(2), openingPct:+(100*t.opening/t.count).toFixed(2),
    mochiSharePct:+(100*t.mochi/(t.mochiPresent||1)).toFixed(2)
  };
}

test('seeded 20-lot auctions: price and skill increase, rare lots attract early bids', () => {
  const summaries = [];
  for (let d=0; d<4; d++) {
    const {E,game} = load(20261227);
    const all = tally(), ordinary = tally(), rare = tally();
    for (let n=0; n<450; n++) {
      const g = game(d,1,n%5);
      while (g.phase === 'bid') {
        const {price,id} = g.rival;
        assert.ok(price>=100 && price<=900 && price%100===0 && g.cash[id]>=price);
        if (price===900) {
          assert.ok(d>=2);
          assert.ok(d===3 ? g.deadline>=260 && g.deadline<=450 : g.deadline>=380 && g.deadline<=670);
        }
        add(all,g);
        if (g.lot.value>=3000) add(rare,g);
        else if (g.lot.value<=1200 && g.index>0) add(ordinary,g);
        // The display already shows the promised price just before the rival acts.
        E.tick(g,g.deadline-.01);
        assert.equal(g.phase,'bid');
        assert.equal(g.price,price);
        E.tick(g,.02);
        assert.equal(g.price,price);
        if (g.phase==='offer') E.steal(g,false);
        assert.equal(g.phase,'feedback');
        E.next(g);
      }
      assert.equal(g.phase,'result');
    }
    const total = summarize(all), low = summarize(ordinary), high = summarize(rare);
    console.log('difficulty',d,'n',all.count,'all',total,'ordinary',low,'rare',high);
    if (d) {
      const prev = summaries[d-1];
      assert.ok(total.meanPrice > prev.meanPrice+60);
      assert.ok(total.meanMs < prev.meanMs-350);
      assert.ok(total.correctPct > prev.correctPct+5);
    }
    assert.ok(high.meanPrice>low.meanPrice+100);
    assert.ok(high.mochiSharePct>low.mochiSharePct+10);
    assert.ok(low.openingPct<10);
    if (d===3) {
      assert.ok(total.correctPct>=94 && total.correctPct<=98);
      assert.ok(high.openingPct>15 && high.openingPct<70);
    }
    summaries.push(total);
  }
});

test('wealth and legend use faster clocks even on lot one and commit affordable, reachable prices',()=>{
  for(const room of [2,3]){
    const {E,game}=load(20261227), all=tally(),low=tally(),rare=tally();
    const legend=room===3;
    for(let n=0;n<300;n++){
      const g=game(room,.7,n%5,room);
      g.course={book:n%5,stage:0};
      while(g.phase==='bid'){
        const {price,id}=g.rival;
        assert.equal(g.interval,legend?200:320);
        assert.ok(price>=600 && price<=g.cash[id]);
        assert.ok(g.deadline<=(legend?850:1500));
        if(g.index===0)assert.ok(price<=800);
        if(price===900){
          assert.ok(g.deadline>=(legend?175:290) && g.deadline<=(legend?260:410));
          assert.ok(g.deadline<g.delay+g.interval);
        }
        add(all,g);
        if(g.lot.value>=3000)add(rare,g);
        if(g.lot.value<=1200 && g.index)add(low,g);
        E.tick(g,g.deadline-.01);
        assert.equal(g.price,price);
        assert.equal(g.phase,'bid');
        if(n===0){
          const justInTime=structuredClone(g);
          assert.equal(E.bid(justInTime),true);
          assert.equal(justInTime.paid,price);
        }
        E.tick(g,.02);
        assert.equal(E.bid(g),false);
        if(g.phase==='offer')E.steal(g,false);
        assert.equal(g.phase,'feedback');
        E.next(g);
      }
    }
    const stats=summarize(all);
    assert.ok(stats.meanMs<(legend?420:940));
    assert.ok(stats.openingPct>(legend?22:8) && stats.openingPct<(legend?39:20));
    assert.ok(summarize(rare).openingPct>summarize(low).openingPct+18);
  }
});

// Hold all other inputs fixed while comparing alternative public bidding histories.
function sample(d,history,cash=[10000,10000,10000,10000],index=5,lineup=['orange','chestnut','mochi'],room=0) {
  const {E,game} = load(8888);
  const g = game(d), out=tally();
  g.room=room;
  g.cash=cash;
  g.npcs=lineup;
  g.history=history.map(paid => ({type:paid?'win':'pass',paid}));
  for (let n=0; n<1200; n++) {
    g.phase='feedback';
    g.index=index-1;
    E.next(g);
    assert.ok(g.rival.price<=g.cash[g.rival.id]);
    add(out,g);
  }
  return summarize(out);
}

test('high-stakes opening bids react to public purchases and respect cash limits',()=>{
  for(const room of [2,3]){
    const history=Array(5).fill(900);
    const previous=(prices,cash)=>sample(room,prices,cash,5,undefined,room);
    const baseline=previous([]),rush=previous(history);
    assert.ok(rush.openingPct>baseline.openingPct+15);
    assert.ok(rush.meanMs<baseline.meanMs);
    assert.equal(previous(history,[10000,0,299,0]).meanPrice,200);
    assert.equal(previous(history,[10000,99,0,99]).meanPrice,0);
  }
});

test('higher tiers react more to recent purchases, and older purchases expire', () => {
  const low=[300,300,300,300,300], high=[900,900,900,900,900];
  const increases=[0,1,2,3].map(d => sample(d,high).meanPrice - sample(d,low).meanPrice);
  console.log('Mean price increase after five 900 purchases vs five 300 purchases', increases);
  assert.equal(increases[0],0);
  assert.ok(increases[1]>10 && increases[1]<increases[2]);
  assert.ok(increases[2]>120 && increases[3]>120);
  assert.deepEqual(sample(3,[100,...high]),sample(3,[900,...high]));
  const hot=sample(3,high,undefined,4);
  assert.ok(hot.openingPct>=35 && hot.openingPct<80);
});

test('personality, rank, reserves and solvency affect plans independently', () => {
  const one = (id,budget=10000,player=10000) => sample(1,[],[player,...[1,2,3].map(i=>id===i?budget:0)]);
  const cat=one(1), fox=one(2), bear=one(3);
  assert.ok(cat.meanPrice+40<fox.meanPrice && fox.meanPrice<bear.meanPrice);
  assert.ok(fox.correctPct>cat.correctPct+4 && cat.correctPct>bear.correctPct+3);
  assert.ok(one(2,10000,20000).meanPrice>fox.meanPrice+10);
  assert.ok(one(2,1200).meanPrice<fox.meanPrice-30);
  assert.ok(one(2,250).meanPrice<=200);
  const {E,game}=load(27), g=game(3);
  E.lost(g,true); // Simulate the prior lot, then remove the remaining rival funds.
  g.cash.fill(99,1);
  E.next(g);
  assert.equal(g.rival.id,0);
  E.tick(g,g.deadline);
  assert.equal(g.feedback.type,'empty');
});

test('a cat brings its own strategy to every seat and changes tactics over the auction',()=>{
  const alone=(cat,index)=>sample(1,[],[10000,10000,0,0],index,[cat,'chestnut','mochi']);
  const early=alone('bee',1),late=alone('bee',9);
  assert.ok(early.meanPrice>late.meanPrice+70);
  const clock=alone('clock',12),finish=alone('clock',14);
  assert.ok(finish.meanPrice>clock.meanPrice+70);
  const flyer=alone('pilot',1);
  const swapped=sample(1,[],[10000,0,0,10000],1,['mochi','chestnut','pilot']);
  assert.deepEqual(swapped,flyer);
  assert.ok(alone('professor',1).correctPct>flyer.correctPct+8);
});
