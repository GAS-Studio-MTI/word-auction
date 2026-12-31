'use strict';

// Render the real sound.js graph without playing audio into the user's speakers.
// Run with node --test tests/fx.test.cjs (set AUCTION_WEBKIT=1 for WebKit).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const source = fs.readFileSync(path.join(__dirname, '..', 'sound.js'), 'utf8');
const shell = path.join(require('node:os').homedir(),
  'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const webkit = process.env.AUCTION_WEBKIT === '1';
const executablePath = process.env.AUCTION_BROWSER ||
  (!webkit && fs.existsSync(shell) ? shell : undefined);
const names = ['tap','tick','hint','warning','bid','gavel','rival','win','combo',
  'error','timeout','pass','start','unlock','finish','clear','meow'];

test('offline audio: auction effects, gestures, mute and pronunciation', async t => {
  let playwright;
  try { playwright = require('playwright-core'); }
  catch { return t.skip('Set NODE_PATH to the local Playwright installation to render the audio graph'); }
  const type = webkit ? playwright.webkit : playwright.chromium;
  const browser = await type.launch({headless:true, executablePath});
  try {
    const page = await browser.newPage({offline:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.evaluate(() => {
      // Replace only the output context. Synthesis, compression and mix automation
      // run on the browser's native Web Audio implementation at its real sample rate.
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      window.AudioContext = class {
        constructor() {
          const ctx = new Offline(1, window.sampleRate, window.sampleRate);
          Object.defineProperty(ctx, 'state', {value:'running'});
          window.offline = ctx;
          return ctx;
        }
      };
      window.AUCTION_VOICES = {local:{share:'short-local-clip'}, gpt:{}};
      window.Audio = class {
        constructor(src) { this.src = src; window.player = this; }
        play() { this.played = true; return Promise.resolve(); }
        pause() { this.played = false; }
      };
    });
    const render = async (signals, mode = '', sampleRate = 48000, preview) => {
      await page.addScriptTag({content:source});
      return page.evaluate(async ({signals, mode, sampleRate, preview}) => {
        window.sampleRate = sampleRate;
        window.player = null;
        const S = window.AuctionSound;
        if (!S.unlock()) throw Error('Web Audio context creation failed');
        const ctx = window.offline;
        if (mode === 'muted') S.enable(false);
        if (mode === 'muted' || mode === 'speech') S.speak('share', null, 'local', 0.8);
        if (mode === 'finished') {
          S.speak('share');
          window.player.onended();
        }
        for (const signal of signals) S.play(signal, 8);
        if (preview) document.querySelector('[data-shop="preview"][data-id="'+preview+'"]').click();
        if (mode === 'cancel') S.enable(false);
        await Promise.resolve();
        if (mode === 'stop') S.enable(false);
        const buffer = await ctx.startRendering();
        const data = buffer.getChannelData(0);
        let peak = 0, square = 0, end = 0, first = -1;
        for (let i = 0; i < data.length; i++) {
          const amp = Math.abs(data[i]);
          if (!Number.isFinite(amp)) throw Error('Non-finite sample at ' + i);
          if (amp > 0.0004) {
            if (first < 0) first = i;
            end = i;
          }
          peak = Math.max(peak, amp);
          square += amp*amp;
        }
        const played = !!window.player?.played;
        const local = window.player?.src.startsWith('data:audio/mpeg');
        const rate = window.player?.playbackRate;
        window.player?.onended?.();
        // A short, peak-normalized fingerprint distinguishes timbre and timing
        // from gain-only variations. Include the handle, impact and tail.
        const trace = [];
        for (let i=0; i<data.length && peak; i+=79) trace.push(Math.round(1000*data[i]/peak));
        return {peak, power:square/data.length, start:first/sampleRate, end:end/sampleRate,
          played, local, rate, trace};
      }, {signals, mode, sampleRate, preview});
    };
    const results = {};
    for (const name of names) {
      const result = results[name] = await render([name]);
      assert.ok(result.peak > 0.012 && result.peak < 0.74, name + ' peak ' + result.peak);
      assert.ok(result.start >= 0 && result.start < 0.075, name + ' onset ' + result.start);
      assert.ok(result.end > 0.019 && result.end < 0.97, name + ' tail ' + result.end);
    }
    assert.equal(new Set(names.map(name => results[name].power.toPrecision(5))).size, names.length);
    for (const pair of [['bid','gavel'], ['win','combo'], ['tap','unlock'], ['finish','clear'],
      ['warning','timeout'], ['meow','meow']]) {
      const result = await render(pair);
      const expected = results[pair[1]];
      assert.ok(Math.abs(result.power / expected.power - 1) < 0.002, pair.join(' + '));
    }
    const voice = await render(['clear'], 'speech');
    assert.ok(voice.played && voice.local && voice.rate === 0.8);
    assert.ok(voice.power < 0.04 * results.clear.power);
    const restored = await render(['clear'], 'finished');
    assert.ok(restored.power > 0.85 * results.clear.power);
    const muted = await render(['clear'], 'muted');
    assert.ok(muted.played && muted.local && muted.rate === 0.8);
    assert.equal(muted.peak, 0);
    assert.equal((await render(['gavel'], 'cancel')).peak, 0);
    assert.equal((await render(['invalid'])).peak, 0);
    assert.ok((await render(['finish'], 'stop')).end < 0.04);
    const alt = await render(['meow'], '', 44100);
    assert.ok(Math.abs(alt.end-results.meow.end) < 0.014);
    // Render actual purchased equipment with all animation disabled. Previews
    // must match its waveform even if an unrelated gavel is currently equipped.
    for (const file of ['cats.js', 'shop.js']) {
      await page.addScriptTag({path:path.join(__dirname,'..',file)});
    }
    await page.evaluate(()=>{
      window.profile = {motion:true, vault:0};
      const content = document.body.appendChild(document.createElement('div'));
      window.AuctionShop.init({
        profile:window.profile, coin:'$', n:String, icon:()=>'', toast:()=>{},
        btn:(_,label,cls,attrs)=>'<button class="'+cls+'" '+attrs+'>'+label+'</button>',
        modal:(_,html)=>{content.innerHTML=html;return content;}
      });
      window.AuctionShop.open();
      content.querySelector('[data-shop="tab"][data-id="fx"]').click();
    });
    const equip = (id, owned=true) => page.evaluate(({id,owned})=>{
      window.profile.motion = id==='base-fx';
      window.profile.shop = {fx:id, owned:owned?[id]:[]};
    }, {id,owned});
    const strikes = [results.gavel];
    const next = page.locator('[data-shop="page"][data-id="next"]');
    for (;;) {
      const ids = await page.locator('[data-shop="buy"]').evaluateAll(rows=>rows.map(r=>r.dataset.id));
      assert.ok(ids.length);
      for (const id of ids) {
        await equip('base-fx');
        const preview = await render([], '', 48000, id);
        await equip(id);
        const strike = await render(['bid','gavel']);
        strikes.push(strike);
        assert.ok(strike.peak > 0.07 && strike.peak < 0.74, id+' peak '+strike.peak);
        assert.ok(strike.start >= 0 && strike.start < 0.04, id+' onset '+strike.start);
        assert.ok(strike.end > 0.14 && strike.end < 0.7, id+' tail '+strike.end);
        assert.equal(preview.trace.length, strike.trace.length);
        assert.ok(preview.trace.every((v,i)=>Math.abs(v-strike.trace[i])<=1), id+' preview mismatch');
      }
      if (await next.isDisabled()) break;
      assert.ok(strikes.length<25);
      await equip('base-fx');
      await next.evaluate(el=>el.click());
    }
    assert.equal(new Set(strikes.map(s=>s.trace.join())).size, 25);
    const powers = strikes.map(s=>s.power);
    const spread = 10*Math.log10(Math.max(...powers)/Math.min(...powers));
    assert.ok(spread < 7, 'gavel power range '+spread+' dB');
    assert.ok((await render(['gavel'], 'speech')).power < 0.04*strikes.at(-1).power);
    assert.equal((await render(['gavel'], 'muted')).peak, 0);
    await equip('paws',false);
    assert.ok(Math.abs((await render(['gavel'])).power/results.gavel.power-1)<0.002);
    console.log(type.name(), strikes.length, 'distinct gavels, power range',spread.toFixed(1),'dB');
    assert.deepEqual(errors, []);
    const peaks = names.map(name => results[name].peak);
    console.log(type.name(), names.length, 'distinct effects, peak range',
      Math.min(...peaks).toFixed(3), 'to', Math.max(...peaks).toFixed(3),
      'speech ducking', (10*Math.log10(voice.power/results.clear.power)).toFixed(1), 'dB');
  } finally { await browser.close(); }
});
