'use strict';
// Run after node build.cjs --web. Isolated browser profiles, no player data or external services.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require('playwright-core');
const output=process.env.AUCTION_CAPTURES;
async function journey(type){
  const name=type.name(),executablePath=type===chromium?process.env.AUCTION_BROWSER:process.env.AUCTION_WEBKIT_BROWSER;
  const browser=await type.launch({executablePath});
  const errors=[];
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    await p.addInitScript(()=>{
      window.sounded=0;
      const Audio0=window.Audio;
      window.Audio=class extends Audio0{
        constructor(src){super(src);this.addEventListener('playing',()=>window.sounded++)}
      };
    });
    const click=async selector=>p.locator(selector).first().tap();
    const tap=act=>click('[data-act="'+act+'"]:visible');
    const read=k=>p.evaluate(k=>JSON.parse(localStorage.getItem(AuctionLibrary.storagePrefix+'.v2.'+k)),k);
    const shoot=async id=>{
      if(!output)return;
      await p.waitForTimeout(280);
      await p.screenshot({path:path.join(output,name+'-'+id+'.png')});
    };
    await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/web/index.html')).href);
    await p.waitForSelector('[data-act=books]');assert.equal(await read('save'),null);
    assert.equal((await read('profile')).vault,0);
    await shoot('home');
    await tap('journal');assert.equal(await p.locator('.ink-grid span').count(),7);
    await click('[data-act=setGoal][data-value="5"]');
    assert.equal((await read('profile')).daily.target,5);
    await click('[data-act=day][data-value="19"]');await tap('close');
    await tap('options');await shoot('settings');await tap('about');await shoot('about');
    await click('#panel [data-act=options]');
    await click('[data-act=difficulty][data-value="0"]');await click('[data-act=limit][data-value="0"]');
    await click('[data-act=toggle][data-key=auto]');await tap('close');
    await tap('books');await shoot('books');await tap('book');await shoot('map');
    await tap('level');await click('[data-mode=mix]');await shoot('room');
    await click('.peek summary');await tap('mask');assert.equal(await p.locator('.peek small:visible').count(),0);
    await tap('launch');await shoot('bid');await tap('bid');
    await p.waitForFunction(()=>sounded>0);
    await shoot('hearing');
    await tap('pause');await tap('exit');
    const save=await read('save');
    await tap('sprint');await shoot('sprint');
    await click('[data-lib=pick]');await tap('close');
    assert.deepEqual(await read('save'),save);await p.reload();await tap('resume');
    assert.equal(await p.locator('.question .ear').count(),1);
    const choose=async correct=>{
      const g=await read('save'),q=(g.rescue||g).q;
      const values=await p.locator('[data-answer]').evaluateAll(a=>a.map(b=>b.dataset.answer));
      const i=values.findIndex(v=>(v===q.key)===correct);
      assert.ok(i>=0);
      await p.locator('[data-answer]').nth(i).tap();
    };
    await choose(false);await shoot('wrong');
    const afterError=await read('save');
    assert.equal(afterError.learningErrors[0],save.q.item.word);
    assert.equal(await p.evaluate(()=>AuctionLibrary.get(JSON.parse(localStorage.getItem(AuctionLibrary.storagePrefix+'.v2.save')).q.item).wrong),true);
    let skips=0,context=false;
    for(let step=0;step<120;step++){
      const g=await read('save');
      if(!g)break;
      if(g.rescue){
        assert.equal(g.rescue.type,'recap');
        if(g.rescue.result)await tap('rescue-next');else await choose(true);
      }else if(g.phase==='bid'){
        if(g.index===3){skips++;await tap('pass')}
        else await tap('bid');
      }else if(g.phase==='quiz'){
        if(!context&&await p.locator('.sentence-card').count()){context=true;await shoot('sentence')}
        await choose(true);
      }else if(g.phase==='offer')await tap('steal');
      else if(g.phase==='feedback'){
        if(g.combo===3)await shoot('combo');
        await tap('next');
      }
    }
    assert.equal(skips,1);
    assert.equal(await read('save'),null);const result=await read('profile');
    assert.equal(result.stars[0][0],2);assert.equal(result.games,1);assert.ok(result.vault>0);
    await shoot('result');
    await tap('tape');assert.equal(await p.locator('.tape-grid button').count(),20);
    await click('.tape-grid [data-value="5"]');await shoot('tape');
    assert.equal(await p.locator('.replay-slip .word-title h2').innerText(),save.items[5].word);
    await click('#panel [data-act=roundReview]');await shoot('round');
    const target=save.q.item;
    const answers=await p.locator('[data-lib=pick] span').allTextContents();
    const correct=answers.findIndex(x=>x===target.word||x===target.meaning);
    assert.ok(correct>=0);await p.locator('[data-lib=pick]').nth(correct).tap();
    await click('[data-lib=next]');await click('[data-lib=back]');
    assert.equal(await p.evaluate(t=>AuctionLibrary.get(t).wrong,target),false);
    assert.equal((await read('profile')).vault,result.vault);
    await tap('home');await shoot('progress');
    await tap('journal');await shoot('journal');await tap('close');
    await tap('collection');await shoot('collection');await tap('close');
    await tap('mistakes');await shoot('mistakes');await tap('close');
    await tap('wardrobe');await shoot('shop');await tap('close');
    await tap('career');await shoot('career');await tap('close');
    await tap('options');await tap('backup');await shoot('backup');
    assert.equal(await p.locator('.backup-metrics').count(),1);await tap('close');
    await tap('continueCourse');await click('[data-mode=listen]');
    await p.evaluate(()=>{window.Audio=class{constructor(){throw Error('simulate offline failure')}}});
    await tap('launch');await tap('bid');
    assert.equal(await p.locator('.question .word-title').count(),1);await choose(true);
    await tap('pause');await tap('restart');await tap('confirmRestart');
    assert.equal((await read('save')).challenge,'listen');await tap('pause');await tap('exit');
    assert.deepEqual(errors,[]);
    console.log(name,'complete 20-word stage, audio, wrong + skipped, recap, 2 stars, round review, restart, fallback OK, context seen:',context);
  }finally{await browser.close()}
}
(async()=>{await journey(chromium);await journey(webkit)})().catch(e=>{console.error(e);process.exitCode=1});
