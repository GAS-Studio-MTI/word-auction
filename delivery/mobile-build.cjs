'use strict';
// Usage: node delivery/mobile-build.cjs STAGING_DIRECTORY
// The archive builder supplies a new private directory on each run.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const zlib = require('node:zlib');
const {createHash} = require('node:crypto');
const {transformSync} = require('esbuild');
const mobileVoices = require('./mobile-voices.cjs');
const dir=path.resolve(process.argv[2]);
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const write=(file,body)=>fs.writeFileSync(path.join(dir,file),body,{flag:'wx'});
const fingerprint=text=>createHash('sha256').update(text).digest('hex').slice(0,16);
const packed=text=>zlib.brotliCompressSync(text,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:6}}).length;
fs.mkdirSync(path.join(dir,'books'));
fs.mkdirSync(path.join(dir,'assets'));
const orig=read('dist/web/index.html');
const bank=JSON.parse(zlib.inflateRawSync(Buffer.from(orig.match(/window\.AUCTION_VOICES=AuctionPack\.json\("([^"]+)"\)/)[1],'base64')));
const audio=mobileVoices(bank);
write('lookup.js',audio.worker);
write('sample.txt',audio.sample);

const ref=vm.createContext({window:{}});
for(const file of ['books.js','campaign.js'])vm.runInContext(read(file),ref,{filename:file});
const {AuctionBooks:B,AuctionCampaign:C}=ref.window;
const groups={all:B.all,span:20,files:[],starters:[]};
const samples=[[4,4746],[2,2153],[0,450],[1,262],[3,9416]];
const tuple=({idx,word,meaning,pos,ipa,full,example,wrong,foils})=>[idx,word,meaning,pos,ipa,full,example,...wrong,...foils];
let count=0, stages=0, largest=0;
for(const {id:b,count:size,stages:n} of C.books){
  const starters=new Map(), paths=[], seen=new Set();
  const stage=s=>C.items(b,s).map(t=>{
    assert.equal(t.book,b);
    assert(!seen.has(t.idx));
    seen.add(t.idx);
    const key=t.word.trim().toLowerCase();
    assert(bank.local[bank.variants[b+':'+key]?.[0]||key],t.word+' missing audio');
    return tuple(t);
  });
  for(const row of stage(0)) starters.set(row[0],row);
  for(const [book,idx] of [...samples,[0,0],[0,1],[0,2],[0,3]])if(book===b)starters.set(idx,tuple(B.item(b,idx)));
  for(let s=1;s<n;s+=groups.span){
    const rows=[];
    for(let j=s;j<Math.min(n,s+groups.span);j++)rows.push(...stage(j));
    const json=JSON.stringify(rows);
    const name='books/b'+b+'-'+(s+1)+'-'+fingerprint(json)+'.json';
    largest=Math.max(largest,Buffer.byteLength(json));
    paths.push(name);
    write(name,json);
  }
  assert.equal(seen.size,size);
  count+=size;stages+=n;
  groups.files[b]=paths;
  groups.starters[b]=[...starters.values()];
}
assert.equal(count,bank.rows);
const books=read('delivery/mobile-books.js')+'\ninstallBooks('+JSON.stringify(groups)+');';
// Exercise the exact reader against all groups, including the short final stage
// in each book. Nothing from this Node environment is copied to the web site.
const test={window:{}};
const ingest=vm.runInNewContext(books,test);
vm.runInNewContext(read('campaign.js'),test);
const mobile=test.window.AuctionBooks;
for(const {id:b,count:size} of B.all){
  for(const idx of C.stageIndices(b,0))assert(mobile.item(b,idx));
  groups.files[b].forEach((name,i)=>ingest(b,i+1,JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'))));
  for(let i=0;i<size;i++){
    const t=mobile.item(b,i);
    assert.equal(JSON.stringify(t),JSON.stringify(B.item(b,i)));
    assert.equal(JSON.stringify(mobile.brief(b,i)),JSON.stringify(B.brief(b,i)));
    t.foils.pop();t.wrong.pop();
    assert.equal(mobile.item(b,i).foils.length,2);
    assert.equal(mobile.item(b,i).wrong.length,2);
  }
}
console.log(count,'records,',stages,'stages,',groups.files.flat().length,'groups checked. Largest',largest,'bytes');
const target=['chrome69','safari13'];
const stylesheet=orig.match(/<style>([\s\S]*?)<\/style>/)[1]+'\n'+read('delivery/mobile-wait.css');
const css=transformSync(stylesheet,{target,loader:'css',minify:true,charset:'utf8'}).code;
const loadStyle='document.getElementById("game-theme").textContent='+JSON.stringify(css);
const scripts=Array.from(read('index.html').matchAll(/<script src="([a-z]+\.js)"><\/script>/g),m=>m[1]);
assert.equal(scripts.at(-1),'game.js');
assert.equal(scripts.filter(f=>f==='books.js').length,1);
const code=[loadStyle,read('delivery/mobile-compat.js'),audio.client,
  ...scripts.map(file=>file==='books.js'?books:read(file)),'window.AuctionReady=true'].join('\n;\n');
const game=transformSync(code,{format:'iife',target:['chrome69','es2018'],minify:true,charset:'utf8'}).code;
const app='assets/game-'+fingerprint(game)+'.js';
write(app,game);
const html=orig.slice(0,orig.indexOf('<script>'))
  .replace(/<style>[\s\S]*?<\/style>/,'<meta name="auction-build" content="mobile-1-'+fingerprint(game)+'">\n<style id="game-theme"></style>')
  .replace(/<main id="root">[\s\S]*?<\/main>/,'<main id="root"></main>')
  +read('delivery/mobile-start.html').replace('@@GAME@@',app)+'\n</body></html>\n';
assert(html.includes('data-edition="mobile"') && html.includes('id="panel"') && html.includes(app));
assert(!html.includes('unpack-progress') && !game.includes('/api/activate'));
assert(Buffer.byteLength(html)<12000 && packed(game)<250000);
write('index.html',html);
console.log('Shell',Buffer.byteLength(html),'game',Buffer.byteLength(game),'bytes. Brotli q6 (before -> after)',packed(orig),packed(html)+packed(game));
