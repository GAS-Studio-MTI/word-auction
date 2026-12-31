'use strict';
// node auction/delivery/test-mobile-start.cjs <Pages ZIP>
// Serve the real release files from memory in isolated contexts. No account,
// DNS, running server, local user profile or live site is needed.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright-core');
const {unzipSync} = require('../vendor/fflate-0.8.3.js');

const zip = path.resolve(process.argv[2] || path.join(__dirname,
  '../dist/pages.zip'));
const files = unzipSync(fs.readFileSync(zip), {filter: f => !f.name.startsWith('recordings/')});
const origin = 'https://auction-local.test';
const ua = 'Mozilla/5.0 (Linux; Android 10; Android Mobile Build/QKQ1; wv) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Version/4.0 Chrome/78.0.3904.108 Mobile Safari/537.36 MicroMessenger/8.0.42';
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'application/javascript',
  '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml'
};
const storage = 'word-auction-mobile.v2.';
const reference = vm.createContext({window:{}});
for (const file of ['books.js','campaign.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), reference);
}
// Verify the identity and distractors of every word dealt, even after retrying.
function normalize(items) {
  return Array.from(items, ({book,idx,word,meaning,wrong,foils}) =>
    [book,idx,word,meaning,Array.from(wrong),Array.from(foils)]).sort((a,b) => a[0]-b[0] || a[1]-b[1]);
}

async function scenario(browser, mode) {
  const retry = mode === 'retry', noJS = mode === 'disabled', legacy = mode === 'legacy';
  const stage = retry ? 20 : 0;
  const context = await browser.newContext({
    isMobile:true, hasTouch:true, serviceWorkers:'block', javaScriptEnabled:!noJS,
    userAgent: legacy ? ua : undefined, viewport:{width:360,height:720}
  });
  const page = await context.newPage(), errors = [], books = [], blocked = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  let offline = mode !== 'history', hold;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url()), file = url.pathname.slice(1) || 'index.html';
    if (url.origin !== origin || !Object.hasOwn(files, file)) {
      errors.push('Unexpected request: ' + url.href);
      return route.abort();
    }
    if (file.startsWith('books/')) {
      if (hold) {
        await hold.promise;
        return route.fulfill({body:Buffer.from(files[file]),contentType:'application/json'});
      }
      if (offline) {
        blocked.push(file);
        return route.abort('failed');
      }
      books.push(file);
    }
    return route.fulfill({body:Buffer.from(files[file]),
      contentType:mime[path.extname(file)] || 'application/octet-stream'});
  });
  try {
    if (legacy) {
      await page.addInitScript(() => {
        const proto = window.HTMLDialogElement && HTMLDialogElement.prototype;
        const gaps = [[Array.prototype, 'findLastIndex'], [Array.prototype,'at'], [Object,'hasOwn'],
          [window,'globalThis'], [window,'queueMicrotask'], [Element.prototype,'replaceChildren'],
          [Blob.prototype,'arrayBuffer'], [proto,'showModal'], [proto,'close'], [proto,'open'],
          [window,'HTMLDialogElement']];
        window.gapsSimulated = gaps.every(([obj,key]) => !obj || (delete obj[key] && !(key in obj)));
      });
    }
    if (retry) {
      await page.addInitScript(({storage,stage}) => {
        const profile = {stars:[Array(stage).fill(1),[],[],[],[]], vault:3200, sound:false};
        if (!localStorage.getItem(storage+'profile')) localStorage.setItem(storage+'profile', JSON.stringify(profile));
      }, {storage,stage});
    }
    await page.goto(origin+'/');
    const button = (act,value) => page.locator('[data-act="'+act+'"]' +
      (value == null ? '' : '[data-value="'+value+'"]') + ':visible').first();
    const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), storage+key);
    if (noJS) {
      assert.match(await page.locator('body').innerText(), /JavaScript/i);
      assert.equal(await button('books').count(), 0);
      assert.deepEqual([...books,...blocked,...errors], []);
      return;
    }
    await button('books').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));
    if (legacy) {
      assert.ok(await page.evaluate(() => window.gapsSimulated && navigator.userAgent.includes('MicroMessenger') &&
        typeof HTMLDialogElement === 'undefined' && typeof document.querySelector('#panel').showModal === 'function'));
    }
    assert.equal(await read('save'), null);
    if (mode === 'history') {
      // Seed library records exactly as the prior release persisted them: ID-only
      // rows without the text or answer choices. Reopen before using the cards.
      const entries = Array.from({length:5},(_,b) => reference.window.AuctionCampaign.items(b,24)[0]);
      await page.evaluate(rows => {
        for(const item of rows) {
          AuctionLibrary.record(item,true,'meaning');
          AuctionLibrary.record(item,false,'english');
        }
      }, entries);
      await page.reload();
      await button('collection').waitFor();
      assert.deepEqual(books, []);
      await button('collection').tap();
      const words = page.locator('#panel[open] .lib-card b[lang="en"]');
      await words.first().waitFor();
      const checkCards = async () => assert.deepEqual((await words.allTextContents()).sort(),
        entries.map(row=>row.word).sort());
      await checkCards();
      assert.equal(books.length,5);
      assert.deepEqual(books.map(f=>f.split('-')[0]).sort(), entries.map(row=>'books/b'+row.book));
      await page.locator('[data-lib=swap]').tap();
      await page.locator('[data-lib=practice]').waitFor();
      await checkCards();
      await page.locator('[data-lib=practice]').tap();
      await button('bid').waitFor();
      const game = await read('save');
      assert.equal(game.deck,4);
      assert.deepEqual(normalize(game.items),normalize(entries));
      assert.equal(books.length,5, 'Already loaded groups should be reused');
      assert.deepEqual(errors, []);
      console.log('Restored 5 books of collection/mistake records and started a mixed review.');
      return;
    }
    await button('books').tap();
    await button('book',0).waitFor();
    assert.equal(await page.locator('#panel [data-act="book"]').count(), 5);
    assert.match(await button('book',0).innerText(), /四级/);
    assert.deepEqual([...books,...blocked], [], 'Lobby and shelf should not fetch any book');
    await button('book',0).tap();
    await button('level',stage).tap();
    if (retry) {
      const retryButton = page.locator('button:visible').filter({hasText:/重试/}).first();
      await retryButton.waitFor();
      assert.ok(blocked.length > 0);
      assert.equal(new Set(blocked).size, 1, 'Only the stage selection should request a group');
      assert.equal((await read('profile')).vault, 3200);
      assert.equal(await read('save'), null);
      offline = false;
      await retryButton.tap();
    }
    await button('launch').tap();
    await button('bid').waitFor();
    assert.equal(await page.locator('#panel[open]').count(), 0);
    const game = await read('save');
    assert.deepEqual(game.course, {book:0,stage});
    assert.deepEqual(normalize(game.items), normalize(reference.window.AuctionCampaign.items(0,stage)));
    for (const file of [...books,...blocked]) assert.match(file, /^books\/b0-[\w.-]+\.json$/);
    if (retry) {
      assert.equal(books.length, 1, 'Retry should fetch a single CET-4 group');
      assert.ok(blocked.includes(books[0]), 'Retry should fetch the failed group');
      const profile = await read('profile');
      assert.equal(profile.vault,3200);
      assert.deepEqual(profile.stars[0],Array(stage).fill(1));
      // A suspended game already contains its text. Cancel a delayed download
      // from the stage map and reopen the suspended game with the network down.
      for (const action of ['bid','pause','exit']) await button(action).tap();
      const checkpoint = await read('save');
      await page.reload();
      await button('resume').waitFor();
      offline = true;
      await button('books').tap();
      await button('book',0).tap();
      hold = Promise.withResolvers();
      try {
        await Promise.all([
          page.waitForRequest(req=>new URL(req.url()).pathname === '/'+books[0]),
          button('level',stage).tap()
        ]);
        await page.locator('.book-wait button').first().waitFor();
        await Promise.all([
          page.waitForEvent('requestfailed', req=>new URL(req.url()).pathname === '/'+books[0]),
          page.locator('.book-wait button').first().tap()
        ]);
        await page.locator('.book-wait').waitFor({state:'detached'});
      } finally {
        hold.resolve();
        hold = null;
      }
      await button('close').tap();
      await button('resume').tap();
      await page.locator('button[data-answer]').first().waitFor();
      const restored = await read('save');
      for (const key of ['id','course','cash','q','npcs','items']) {
        assert.deepEqual(restored[key],checkpoint[key], 'Restore '+key);
      }
      assert.equal(await page.locator('#panel[open], .book-wait').count(),0);
      assert.equal(books.length,1);
    }
    assert.deepEqual(errors, []);
    console.log(mode, 'CET-4 stage', stage+1, 'OK; recovered:',books,'interrupted:',blocked);
  } catch (error) {
    console.error(mode, {errors,blocked,books,text:(await page.locator('body').innerText()).slice(-400)});
    throw error;
  } finally {
    await context.close();
  }
}

async function run() {
  assert.ok(files['index.html']);
  for (const type of [chromium,webkit]) {
    const browser = await type.launch({executablePath:type===chromium?process.env.AUCTION_BROWSER:process.env.AUCTION_WEBKIT_BROWSER});
    try {
      console.log(type.name());
      for (const mode of ['disabled','legacy','retry','history']) await scenario(browser,mode);
      console.log(type.name(), 'no-JS guidance, missing API fallbacks, first game and retry passed.');
    } finally {
      await browser.close();
    }
  }
}
run().catch(err => {console.error(err); process.exitCode=1;});
