'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'..','books.js'),'utf8');
const window={};
vm.runInNewContext(code,{window});
const B=window.AuctionBooks;
const normalize=s=>s.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
const pair=(word,meaning)=>normalize(word)+'|'+normalize(meaning);

test('offline script is safe to inline and exposes all five source sheets in order',()=>{
  assert.doesNotMatch(code,/<\/script|<!--|[\u2028\u2029]/i);
  assert.deepEqual(JSON.parse(JSON.stringify(B.all)),[
    {id:0,name:'四级',count:4544},{id:1,name:'六级',count:3991},{id:2,name:'专四',count:4340},
    {id:3,name:'专八',count:12410},{id:4,name:'雅思',count:5275}
  ]);
  for(const [b,i] of [[0,-1],[-1,0],[5,0],[0,4544],[4,5275],[0,1.5],['1',0],[0,'1'],[NaN,0],[0,Infinity]]){
    assert.equal(B.item(b,i),null);
    assert.equal(B.brief(b,i),null);
  }
  const first=B.item(1,0);
  first.foils[0]='edited';first.word='changed';first.wrong.push('新增');
  const fresh=B.item(1,0);
  assert.equal(fresh.word,'abandon');
  assert.equal(fresh.wrong.length,2);
  assert.ok(!fresh.foils.includes('edited'));
});

test('all 30,560 entries have three distinct choices in both directions, drawn from the same book',()=>{
  let noIpa=0,examples=0,count=0;
  for(const {id:b,count:n} of B.all){
    const entries=new Set();
    for(let i=0;i<n;i++){
      const {word,meaning}=B.brief(b,i);
      entries.add(pair(word,meaning));
    }
    assert.equal(entries.size,n);
    for(let i=0;i<n;i++){
      const c=B.item(b,i),short=B.brief(b,i);
      count++;
      assert.equal(c.book,b);
      assert.equal(c.idx,i);
      assert.equal(c.level,b+4);
      for(const k of ['word','meaning','pos','full']){
        assert.equal(c[k],short[k]);
        assert.ok(c[k].trim());
      }
      assert.match(c.meaning,/[一-鿿]/);
      assert.ok(c.meaning.length<=12&&c.full.length<=96);
      assert.doesNotMatch(c.meaning,/[<>*#_]|[a-z]{2}/);
      assert.equal(c.note,'');
      if(!c.ipa)noIpa++;
      else assert.doesNotMatch(c.ipa,/[<>一-鿿]/);
      if(c.example){
        examples++;
        assert.doesNotMatch(c.example,/[<>_一-鿿]/);
        assert.ok(c.example.length<=88);
      }
      for(const opts of [[c.word,...c.foils],[c.meaning,...c.wrong]]){
        assert.equal(opts.length,3);
        assert.equal(new Set(opts.map(normalize)).size,3,c.word);
      }
      for(let j=0;j<2;j++){
        assert.ok(entries.has(pair(c.foils[j],c.wrong[j])));
        assert.ok(!c.full.includes(c.wrong[j]),c.word);
      }
      assert.equal(JSON.stringify(JSON.parse(JSON.stringify(c))),JSON.stringify(c));
    }
  }
  assert.equal(count,30560);
  assert.equal(noIpa,69);
  assert.equal(examples,20885);
});

test('source anomalies are corrected at their original row indices',()=>{
  for(const [b,serial,word,meaning] of [[2,1484,'fiance','未婚夫'],[3,4235,'fiance','未婚夫'],
    [4,443,'be at odds with','与…不和'],[0,3730,'reservoir','水库，蓄水池'],
    [4,2190,'groan','呻吟声'],[2,2755,'Persian','波斯的'],[4,3997,'relinquish','放弃']]){
    const item=B.item(b,serial-1);
    assert.equal(item.word,word);
    assert.equal(item.meaning,meaning);
  }
  for(const [b,serial] of [[0,3730],[4,2190]]){
    const a=B.item(b,serial-1),z=B.item(b,serial);
    assert.equal(a.word,z.word);
    assert.notEqual(a.meaning,z.meaning);
  }
  const report=fs.readFileSync(path.join(__dirname,'..','books','审核报告.md'),'utf8');
  assert.match(report,/30560/);
  assert.match(report,/ecliptic/);
  assert.match(report,/reservior/);
});
