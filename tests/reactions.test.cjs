'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const window={};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../cats.js'),'utf8'),{window});
const {catalog,render}=window.AuctionCats;
const normalize=svg=>svg.replaceAll(/meow\d+/g,'cat');

test('each wardrobe and rival face reacts independently without modifying its neutral portrait',()=>{
  const used=new Set();
  for(const id of [...catalog.map(row=>row[0]),'orange','chestnut','mochi']){
    const neutral=render(id);
    const faces=new Set();
    for(const mood of ['cheer','oops']){
      const svg=render(id,mood);
      assert.match(svg,new RegExp('data-reaction="'+mood+'"'));
      assert.match(svg,/class="seat-flair"/);
      assert.doesNotMatch(svg,/undefined|NaN|@[a-z]+/);
      const names=new Set();
      for(const [,name] of svg.matchAll(/\sid="([^"]+)"/g)){
        assert.ok(!used.has(name));
        names.add(name);used.add(name);
      }
      for(const [,ref] of svg.matchAll(/url\(#([^)]+)\)/g))assert.ok(names.has(ref));
      // Compare the face itself after removing the decorative heart, star or drop.
      faces.add(normalize(svg.split('<g class="seat-flair">')[0].split('</defs>')[1]));
    }
    assert.equal(faces.size,2,id);
    assert.doesNotMatch(neutral,/data-reaction|seat-flair/);
    assert.equal(normalize(render(id)),normalize(neutral));
  }
});

test('seat reactions do not replace the lobby mascot composition callback',()=>{
  const mascot=render('bunny',({head})=>'<g class="pose">'+head+'</g>');
  assert.match(mascot,/data-mascot="bunny"/);
  assert.match(mascot,/class="pose"/);
  assert.match(mascot,/mc-eye/);
  assert.doesNotMatch(mascot,/data-reaction|seat-flair/);
});

test('all 45 cats have three distinct local portraits, with matching standalone image keys',()=>{
  const ids=[...catalog.map(row=>row[0]),'orange','chestnut','mochi'];
  assert.equal(new Set(ids).size,45);
  const images=new Set();
  for(const id of ids){
    for(const mood of ['','cheer','oops']){
      const file='art/cast/'+id+(mood?'-'+mood:'')+'.webp';
      const data=fs.readFileSync(path.resolve(__dirname,'..',file));
      assert.equal(data.toString('ascii',8,12),'WEBP',file);
      const uri='data:image/webp;base64,'+data.toString('base64');
      assert.ok(!images.has(uri),file);
      images.add(uri);
      assert.ok(render(id,mood).includes('href="'+file+'"'),file);
      window.AuctionArt={[file]:uri};
      try {assert.ok(render(id,mood).includes('href="'+uri+'"'),file)}
      finally {delete window.AuctionArt}
    }
  }
  assert.equal(images.size,135);
  assert.match(render('../test'),/data-cat="base-skin"/);
  assert.match(window.AuctionCats.study(),/art\/cast\/host-study\.webp/);
});
