const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Give each test a fresh browser-like global and a reproducible shuffle.
const scripts = ['books.js', 'engine.js'].map(name => new vm.Script(
  fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), { filename: name }
));
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function load(seed = 101) {
  const window = {};
  const math = Object.create(Math);
  math.random = rng(seed);
  const ctx = vm.createContext({ window, Math: math });
  for (const script of scripts) script.runInContext(ctx);
  const E = window.AuctionEngine;
  const B = window.AuctionBooks;
  // These exercises expect a spelling stage, so sample spellable entries.
  const deck = book => Array.from({length:48},(_,i)=>B.item(book,i+50))
    .filter(w=>/^[a-zA-Z][a-zA-Z' -]{2,25}$/.test(w.word));
  const game = (count = 20, book = 0, speed = 1) => E.start(deck(book), 4, count, speed);
  return { E, deck, game };
}
function buy(E, g) {
  assert.equal(E.bid(g), true);
  assert.equal(g.phase, 'quiz');
}
function skip(E, g) {
  E.lost(g, true);
  assert.equal(g.phase, 'feedback');
  E.next(g);
}
function complete(E, g, record) {
  for (let i = 0; i < 3; i++) {
    const status = E.answer(g, g.q.key, record);
    if (status === 'win') return;
    assert.equal(status, 'stage');
  }
  assert.fail('Too many stages in a single lot');
}
function checkQuestion(q) {
  const count = { meaning: 3, english: 3, fake: 3, pair: 2 }[q.mode];
  assert.ok(count, 'Expected a choice-only question, got ' + q.mode);
  assert.equal(q.opts.length, count, q.mode);
  assert.ok(q.opts.every(opt => typeof opt === 'string' && opt.trim()));
  assert.equal(new Set(q.opts.map(x => x.trim().toLowerCase())).size, count, q.item.word);
  assert.ok(q.opts.includes(q.key));
  assert.equal(q.key, ['meaning', 'pair'].includes(q.mode) ? q.item.meaning : q.item.word);
}
const wrongChoice = q => q.opts.find(x => x !== q.key);

test('questions from each of the five books keep unique keys and unambiguous choices', () => {
  const { deck, E } = load();
  for (const book of [0,1,2,3,4]) {
    const words=deck(book);
    assert.ok(words.length>=30);
    assert.equal(new Set(words.map(w => w.idx)).size, words.length);
    for(const w of words){
      assert.equal(w.book,book);
      for (const field of ['word','meaning','pos']) assert.ok(w[field].trim());
      for (const options of [[w.word, ...w.foils], [w.meaning, ...w.wrong]]) {
        assert.equal(options.length, 3);
        assert.equal(new Set(options.map(E.normalize)).size, 3, w.word);
      }
    }
  }
  assert.equal(E.normalize('  It’s    FINE '), "it's fine");
  assert.throws(() => E.start([], 0));
});

test('start samples without replacement, includes due items and respects a short deck', () => {
  const { E, deck } = load();
  const all = deck(1), due = all.slice(0, 4);
  const g = E.start(all, 1, 10, 1, w => due.includes(w));
  assert.equal(g.items.length, 10);
  assert.equal(new Set(g.items.map(w => w.word)).size, 10);
  assert.ok(due.every(w => g.items.includes(w)));
  assert.equal(E.start(all.slice(0, 2), 1, 20).items.length, 2);
});

test('clock ticks reduce price, one bid debits once, correct answer settles net profit once', () => {
  const { E, game } = load();
  const g = game();
  assert.equal(g.phase, 'bid');
  assert.deepEqual([...g.cash], [10000, 10000, 10000, 10000]);
  E.next(g);
  assert.equal(g.index, 0);
  E.tick(g, g.delay + g.interval - 1);
  assert.equal(g.price, 900);
  E.tick(g, 1);
  assert.equal(g.price, 800);
  buy(E, g);
  E.tick(g, g.deadline + 1);
  assert.equal(E.bid(g), false);
  E.lost(g, false);
  E.steal(g, true);
  assert.equal(g.phase, 'quiz');
  assert.equal(g.cash[0], 9200);
  assert.equal(g.paid, 800);
  assert.equal(E.answer(g, g.q.key), 'win');
  assert.equal(g.feedback.amount, 200);
  assert.equal(g.cash[0], 10200);
  assert.equal(g.history.length, 1);
  assert.equal(g.attempts, 1);
  const snapshot = JSON.stringify(g);
  E.answer(g, g.q.key);
  E.tick(g, 9999);
  E.lost(g, true);
  E.steal(g, true);
  assert.equal(JSON.stringify(g), snapshot);
});

test('low-price win counts as a bargain and insufficient cash blocks an early bid', () => {
  const { E, game } = load();
  const g = game();
  g.cash[0] = 300;
  assert.equal(E.bid(g), false);
  assert.equal(g.cash[0], 300);
  E.tick(g, g.delay + 6 * g.interval);
  assert.equal(g.phase, 'bid');
  assert.equal(g.price, 300);
  buy(E, g);
  assert.equal(g.cash[0], 0);
  complete(E, g);
  assert.equal(g.cheap, 1);
  assert.equal(g.cash[0], 1000);
});

test('perfect collection covers every scheduled lot and combo bonus including golden and finale', () => {
  const { E, game } = load();
  const g = game();
  const milestones = { 1: 'plain', 2: 'english', 3: 'box', 5: 'diamond', 7: 'fake',
    9: 'pair', 11: 'golden', 20: 'finale' };
  let cash = 10000;
  const kinds = new Set();
  for (let n = 1; n <= 20; n++) {
    if (n in milestones) assert.equal(g.lot.kind, milestones[n]);
    kinds.add(g.lot.kind);
    buy(E, g);
    const expected = g.lot.kind === 'pair' ? ['pair', 'pair']
      : g.lot.kind === 'finale' ? ['meaning', 'english', 'fake']
      : [{ plain: 'meaning', box: 'english', fake: 'fake', english: 'english',
          diamond: 'english', golden: 'english' }[g.lot.kind]];
    assert.deepEqual([...g.stages], expected);
    const log = [];
    for (const [stage, mode] of expected.entries()) {
      checkQuestion(g.q);
      assert.equal(g.q.mode, mode);
      assert.equal(g.step, stage);
      const final = stage === expected.length - 1;
      const status = E.answer(g, g.q.key, (word, ok, type, amount) => log.push({ word, ok, type, amount }));
      assert.equal(status, final ? 'win' : 'stage');
      assert.equal(log[stage].type, mode);
      assert.equal(log[stage].ok, true);
      if (!final) {
        assert.equal(g.phase, 'quiz');
        assert.equal(log[stage].amount, 0);
        assert.equal(g.cash[0], cash - g.paid);
        assert.equal(g.combo, n - 1);
      }
    }
    if (g.lot.kind === 'pair') {
      assert.equal(log[0].word.word, g.lot.item.word);
      assert.equal(log[1].word.word, g.lot.mate.word);
      assert.notEqual(log[0].word.word, log[1].word.word);
    }
    const base = g.lot.value - 900;
    const bonus = Math.round(base * (n >= 8 ? 1 : n >= 5 ? 0.5 : n >= 3 ? 0.25 : n >= 2 ? 0.1 : 0));
    cash += base + bonus;
    assert.equal(g.cash[0], cash);
    assert.equal(g.feedback.perk, bonus);
    assert.equal(g.feedback.base, base);
    assert.equal(log.at(-1).amount, base + bonus);
    assert.equal(g.wins, n);
    assert.equal(g.combo, n);
    assert.equal(g.best, n);
    E.next(g);
  }
  assert.equal(kinds.size, 8);
  assert.equal(g.phase, 'result');
  assert.equal(g.history.length, 20);
  assert.equal(E.ranking(g)[0], 0);
  E.next(g);
  assert.equal(g.phase, 'result');
});

test('mistake resets combo, changes the next review mode and refunds the exact previous cost', () => {
  const { E, game } = load();
  const g = game();
  buy(E, g);
  complete(E, g);
  E.next(g);
  E.tick(g, g.delay + g.interval);
  const initial = g.cash[0];
  buy(E, g);
  const cost = g.paid, missed = g.q.item.word;
  assert.equal(g.q.mode, 'english');
  const wrong = wrongChoice(g.q);
  assert.equal(E.answer(g, wrong), 'miss');
  assert.equal(g.cash[0], initial - cost);
  assert.equal(g.combo, 0);
  assert.equal(g.best, 1);
  assert.equal(g.feedback.chosen, wrong);
  assert.equal(g.feedback.amount, -cost);
  assert.equal(g.misses, 1);
  assert.equal(g.hold, true);
  E.next(g);
  assert.notEqual(g.lot.item.word, missed);
  skip(E, g);
  assert.equal(g.lot.kind, 'revenge');
  assert.equal(g.lot.item.word, missed);
  buy(E, g);
  assert.equal(g.q.mode, 'meaning');
  complete(E, g);
  assert.equal(g.feedback.refund, cost);
  assert.equal(g.cash[0], initial + g.lot.value - g.paid);
  assert.equal(g.revenges, 1);
  assert.equal(g.retries.length, 0);
});

test('pairs revisit the selected book, even when an old deck number was saved', () => {
  const {E,deck}=load();
  for (const book of [0,1,2,3,4]){
    const g=E.start(deck(book),book%3,30);
    let pairs=0;
    while(g.phase==='bid'){
      assert.equal(g.lot.item,g.items[g.index]);
      if(g.lot.kind==='pair'){
        pairs++;
        const {item,mate}=g.lot;
        assert.equal(item.book,book);
        assert.equal(mate.book,book);
        assert.ok(g.items.slice(0,g.index).includes(mate));
        assert.notEqual(item.word,mate.word);
        assert.notEqual(item.meaning,mate.meaning);
      }
      skip(E,g);
    }
    assert.equal(pairs,3);
  }
});

test('a wrong second twin records and repeats that twin, not the first', () => {
  const { E, game } = load();
  const g = game(15, 2);
  for (let i = 0; i < 8; i++) skip(E, g);
  assert.equal(g.lot.kind, 'pair');
  buy(E, g);
  const mate = g.lot.mate;
  assert.equal(E.answer(g, g.q.key), 'stage');
  const events = [];
  assert.equal(E.answer(g, g.lot.item.meaning, (...args) => events.push(args)), 'miss');
  assert.equal(events[0][0].word, mate.word);
  assert.equal(events[0][1], false);
  assert.equal(events[0][3], -g.paid);
  assert.equal(g.feedback.wrongWord, mate.word);
  E.next(g);
  skip(E, g);
  assert.equal(g.lot.item.word, mate.word);
  assert.equal(g.lot.kind, 'revenge');
  buy(E, g);
  assert.equal(g.q.mode, 'meaning');
  checkQuestion(g.q);
  complete(E, g);
  assert.equal(g.revenges, 1);
});

test('rival success settles once, a voluntary pass suppresses a steal, no eligible rival is safe', () => {
  const { E, game } = load();
  const g = game();
  const id = g.rival.id, price = g.rival.price;
  g.rival.ok = true;
  E.tick(g, g.deadline - 0.01);
  assert.equal(g.phase, 'bid');
  E.tick(g, 1);
  assert.equal(g.phase, 'feedback');
  assert.equal(g.feedback.type, 'rival');
  assert.equal(g.cash[id], 10000 + g.lot.value - price);
  assert.equal(g.cash[0], 10000);
  E.next(g);
  g.rival.ok = false;
  const other = g.rival.id, before = g.cash[other];
  E.lost(g, true);
  assert.equal(g.feedback.type, 'pass');
  assert.equal(g.cash[other], before - g.rival.price);
  assert.equal(g.attempts, 0);
  g.cash.fill(0, 1);
  E.next(g);
  assert.equal(g.rival.id, 0);
  E.tick(g, g.deadline);
  assert.equal(g.feedback.type, 'empty');
  assert.equal(g.phase, 'feedback');
});

test('rival mistakes offer a free steal, with an explicit accept or decline and no double payout', () => {
  for (const action of ['decline', 'win', 'miss']) {
    const { E, game } = load();
    const g = game();
    const { id, price } = g.rival;
    g.rival.ok = false;
    E.tick(g, g.deadline + 1);
    assert.equal(g.phase, 'offer');
    assert.equal(g.cash[id], 10000 - price);
    assert.equal(E.bid(g), false);
    E.steal(g, action !== 'decline');
    E.steal(g, true);
    if (action !== 'decline') {
      assert.equal(g.phase, 'quiz');
      assert.equal(g.paid, 0);
      assert.equal(g.cash[0], 10000);
      assert.equal(E.answer(g, action === 'win' ? g.q.key : wrongChoice(g.q)), action);
    }
    assert.equal(g.phase, 'feedback');
    assert.equal(g.history.length, 1);
    assert.equal(g.steals, action === 'win' ? 1 : 0);
    assert.equal(g.cash[0], action === 'win' ? 10500 : 10000);
    assert.equal(g.cheap, 0);
  }
});

test('a failed final stage costs only the bid, never pays for partial progress', () => {
  const { E, game } = load();
  const g = game(4);
  for (let i = 0; i < 3; i++) skip(E, g);
  buy(E, g);
  assert.equal(g.lot.kind, 'finale');
  assert.equal(E.answer(g, g.q.key), 'stage');
  assert.equal(E.answer(g, g.q.key), 'stage');
  assert.equal(g.q.mode, 'fake');
  assert.equal(E.answer(g, wrongChoice(g.q)), 'miss');
  assert.equal(g.attempts, 1);
  assert.equal(g.wins, 0);
  assert.equal(g.cash[0], 10000 - g.paid);
  E.next(g);
  assert.equal(g.phase, 'result');
});

test('revenge switches meanings to English and all other choices to meanings', () => {
  for (const [index, previous] of [[0,'meaning'], [1,'english'], [6,'fake'], [8,'pair']]) {
    const { E, game } = load();
    const g = game();
    for (let i = 0; i < index; i++) skip(E, g);
    buy(E, g);
    assert.equal(g.q.mode, previous);
    assert.equal(E.answer(g, wrongChoice(g.q)), 'miss');
    E.next(g);
    skip(E, g);
    assert.equal(g.lot.kind, 'revenge');
    buy(E, g);
    assert.equal(g.q.mode, previous === 'meaning' ? 'english' : 'meaning');
    checkQuestion(g.q);
  }
});

test('a lone old review entry or twin without English foils still has three choices', () => {
  const { E, game } = load();
  const source = game();
  for (let i = 0; i < 8; i++) skip(E, source);
  const legacy = { word:'quiet',meaning:'安静的',level:1,wrong:['颇为','很快'] };
  for (const item of [legacy, source.lot.item, { ...source.lot.mate, foils: [] }]) {
    const g = E.start([item], 4, 1);
    g.lot.kind = 'english';
    buy(E, g);
    assert.equal(g.q.mode, 'english');
    checkQuestion(g.q);
    assert.equal(E.answer(g, g.q.key), 'win');
  }
});

function oldQuiz(E, game, index, step, stages) {
  const g = game(5);
  for (let i = 0; i < index; i++) skip(E, g);
  E.tick(g, g.delay + g.interval);
  buy(E, g);
  for (let i = 0; i < step; i++) assert.equal(E.answer(g, g.q.key), 'stage');
  if (g.lot.kind === 'english') g.lot.kind = 'context';
  for (const entry of g.history) if (entry.kind === 'english') entry.kind = 'context';
  g.stages = stages;
  const mode = stages[step], item = g.lot.item;
  if (mode === 'spell') {
    g.q = { mode, item, key:item.word, opts:[] };
    g.draft = item.word.slice(0,2);
  } else if (mode === 'context') {
    g.q = { mode, item, key:item.word, opts:[...item.foils, item.word] };
  }
  return JSON.parse(JSON.stringify(g));
}

test('upgrade converts an old live auction and queued retries without restarting the clock', () => {
  const { E, game } = load();
  const g = game();
  skip(E, g);
  E.tick(g, g.delay + g.interval);
  const { price, elapsed, deadline } = g;
  g.lot.kind = 'context';
  g.retries = ['context', 'spell'].map((previous, i) => ({
    previous, at: g.index + 2 + i, item: g.items[i], debt: 400
  }));
  assert.equal(E.upgrade(g), g);
  assert.equal(g.lot.kind, 'english');
  assert.equal(g.phase, 'bid');
  assert.equal(g.price, price);
  assert.equal(g.elapsed, elapsed);
  assert.equal(g.deadline, deadline);
  assert.ok(g.retries.every(row => row.previous === 'english' && row.debt === 400));
  buy(E, g);
  assert.equal(g.q.mode, 'english');
  checkQuestion(g.q);
});

test('upgrade converts old context and spelling saves in place, retaining the debit and stage', () => {
  const finale = ['meaning','context','spell'];
  const choices = ['meaning','english','fake'];
  const cases = [
    [1, 0, ['context'], 'english', ['english']],
    [2, 0, ['spell'], 'box', ['english']],
    ...[0,1,2].map(step => [4, step, finale, 'finale', choices])
  ];
  for (const [index, step, oldStages, kind, expected] of cases) {
    const { E, game } = load();
    const g = oldQuiz(E, game, index, step, [...oldStages]);
    const cash = [...g.cash], paid = g.paid, word = g.q.item.word;
    assert.equal(paid, 800);
    assert.equal(E.upgrade(g), g);
    assert.equal(g.lot.kind, kind);
    if (index > 1) assert.equal(g.history[1].kind, 'english');
    assert.equal(g.history.length, index);
    assert.equal(g.index, index);
    assert.equal(g.phase, 'quiz');
    assert.equal(g.step, step);
    assert.deepEqual([...g.stages], expected);
    assert.equal(g.q.item.word, word);
    assert.equal(g.q.mode, expected[step]);
    assert.equal('draft' in g, false);
    checkQuestion(g.q);
    assert.equal(g.paid, paid);
    assert.deepEqual([...g.cash], cash);
    const log = [];
    complete(E, g, (item, ok, mode) => log.push(mode));
    assert.deepEqual(log, expected.slice(step));
    assert.equal(g.cash[0], cash[0] + g.lot.value);
    assert.equal(g.history.length, index + 1);
  }
});

test('upgrade preserves the order of choices in current saves, including later stages', () => {
  const { E, game } = load();
  const g = game();
  while (g.phase !== 'result') {
    buy(E, g);
    do {
      const saved = JSON.parse(JSON.stringify(g));
      const original = JSON.stringify(saved.q);
      assert.equal(E.upgrade(saved), saved);
      assert.equal(JSON.stringify(saved.q), original);
      assert.equal(saved.step, g.step);
      assert.deepEqual([...saved.stages], [...g.stages]);
      assert.deepEqual([...saved.cash], [...g.cash]);
    } while (E.answer(g, g.q.key) === 'stage');
    E.next(g);
  }
});

test('180 seeded sessions survive serialization, finish and reconcile profit with the ledger', () => {
  for (let seed = 1; seed <= 180; seed++) {
    const { E, game } = load(seed);
    const roll = rng(seed * 7919);
    const size = 1 + (seed - 1) % 30;
    const label = 'seed ' + seed;
    let g = game(size, (seed + Math.floor(seed / 30)) % 5, [0.65, 1, 1.35][seed % 3]);
    let steps = 0;
    while (g.phase !== 'result') {
      assert.ok(++steps <= 8 * size, label + ' stalled at ' + g.phase);
      if (roll() < 0.25) g = E.upgrade(JSON.parse(JSON.stringify(g)));
      switch (g.phase) {
        case 'bid':
          if (roll() < 0.13) E.lost(g, true);
          else {
            E.tick(g, roll() * g.deadline * 1.25);
            if (g.phase === 'bid' && !E.bid(g)) E.tick(g, g.deadline + 1);
          }
          break;
        case 'offer': E.steal(g, roll() < 0.7); break;
        case 'quiz':
          checkQuestion(g.q);
          E.answer(g, roll() < 0.68 ? g.q.key : wrongChoice(g.q));
          break;
        case 'feedback':
          assert.equal(g.history.length, g.index + 1, label);
          assert.equal(g.attempts, g.wins + g.misses, label);
          assert.equal(g.cash[0], 10000 + g.history.reduce((a, h) => a + h.amount, 0), label);
          E.next(g);
          break;
        default: assert.fail(label + ': unexpected phase ' + g.phase);
      }
      assert.ok(g.cash.every(x => Number.isInteger(x) && x >= 0), label);
    }
    assert.equal(g.history.length, size, label);
    const ranks = [...E.ranking(g)];
    assert.deepEqual(ranks.slice().sort(), [0, 1, 2, 3], label);
    for (let i = 1; i < 4; i++) assert.ok(g.cash[ranks[i - 1]] >= g.cash[ranks[i]], label);
  }
});

test('custom spellings have three unique case-insensitive choices', () => {
  const {E} = load();
  for(const word of ['aaa','A-a','aAa','invite','quiet','put up with']){
    const items=Array.from({length:8},()=>({word,meaning:'测试',wrong:['甲','乙']}));
    const state=E.start(items,3,8);
    for(let i=0;i<6;i++)skip(E,state);
    buy(E,state);
    assert.equal(state.q.mode,'fake');
    assert.equal(new Set(state.q.opts.map(E.normalize)).size,3);
    assert.equal(state.q.opts.filter(x=>E.normalize(x)===E.normalize(word)).length,1);
  }
});


test('a timed free steal never debits, even when it expires after reloading', () => {
  const {E, game}=load();
  const g=game();
  g.rival.ok=false;
  g.limit=3;
  E.tick(g,g.deadline);
  E.steal(g,true);
  assert.equal(g.remaining,3000);
  E.tick(g,1975);
  const save=E.upgrade(JSON.parse(JSON.stringify(g)));
  assert.equal(save.remaining,1025);
  const calls=[];
  E.tick(save,1025,(...args)=>calls.push(args));
  E.answer(save,save.q.key);
  E.tick(save,3000);
  assert.equal(calls.length,1);
  assert.equal(calls[0][1],false);
  assert.equal(save.cash[0],10000);
  assert.equal(save.feedback.timeout,true);
  assert.equal(save.misses,1);
  assert.equal(save.history.length,1);
  assert.equal(save.retries[0].debt,0);
});

test('each stage earns a fresh timer, a timeout records the correct word and cost once', () => {
  for(const index of [8,19]){
    const {E,game}=load();
    const g=game();
    for(let i=0;i<index;i++)skip(E,g);
    g.limit=6;
    buy(E,g);
    while(g.step<g.stages.length-1){
      E.tick(g,g.remaining-10);
      E.answer(g,g.q.key,undefined,3);
      assert.equal(g.remaining,3000);
    }
    const word=g.q.item.word;
    E.tick(g,4000);
    assert.equal(g.feedback.timeout,true);
    assert.equal(g.history.at(-1).word,word);
    assert.equal(g.feedback.amount,-900);
    assert.equal(g.cash[0],9100);
    assert.equal(g.combo,0);
    if(index===8){
      assert.equal(word,g.lot.mate.word);
      E.next(g);
      skip(E,g);
      assert.equal(g.lot.kind,'revenge');
      assert.equal(g.lot.item.word,word);
      buy(E,g);
      assert.equal(g.remaining,3000);
      complete(E,g);
      assert.equal(g.feedback.refund,900);
    }
  }
});

test('old saves start with a timer, unlimited and timed saves retain their settings', () => {
  const {E,game}=load();
  const g=game();
  buy(E,g);
  E.tick(g,30000);
  assert.equal(g.phase,'quiz');
  delete g.limit;
  delete g.difficulty;
  delete g.remaining;
  E.upgrade(g);
  assert.equal(g.remaining,6000);
  E.tick(g,1001);
  assert.equal(E.upgrade(g).remaining,4999);
});
