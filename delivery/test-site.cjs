'use strict';
// Run the actual delivery ZIP locally. Needs Node 22+, Playwright Core and
// browser engines, unzip, openssl and Wrangler 4 on PATH or via WRANGLER_BIN.
// Neither real user data nor an existing Cloudflare profile is needed.
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {execFileSync,spawn}=require('node:child_process');
const {once}=require('node:events'), {setTimeout:delay}=require('node:timers/promises');
const {createServer}=require('node:net');
const {chromium,webkit,request}=require('playwright-core');

const zipFile=path.resolve(process.argv[2]||path.join(__dirname,'../dist/pages.zip'));
const wrangler=process.env.WRANGLER_BIN||'wrangler';
const engines=[chromium,webkit];
async function port(){
  const service=createServer().listen(0,'127.0.0.1');
  await once(service,'listening');
  const n=service.address().port;
  service.close();
  await once(service,'close');
  return n;
}

const expected={ok:true,edition:'open',version:'2.1.0',game:true,audio:true};
async function health(base,server){
  const client=await request.newContext({ignoreHTTPSErrors:true,baseURL:base});
  try{
    for(let n=0;n<120&&server.exitCode===null;n++){
      const result=await client.get('/api/health',{timeout:2500,headers:{Origin:'null'}}).catch(()=>null);
      if(!result){await delay(250);continue}
      assert.equal(result.headers()['access-control-allow-origin'],'*');
      assert.equal(result.headers()['x-auction-build'],'mobile-1');
      assert.match(result.headers()['access-control-expose-headers'], /x-auction-build/i);
      assert.equal(result.headers()['access-control-allow-credentials'],undefined);
      assert.equal(result.headers()['set-cookie'],undefined);
      assert.deepEqual(await result.json(),expected);
      assert.equal(result.status(),200);
      assert.equal((await client.post('/api/health')).status(),405);
      const index=await client.get('/');
      assert.equal(index.status(),200);
      assert.match(index.headers()['x-robots-tag'],/noindex/);
      assert.equal(index.headers()['set-cookie'],undefined);
      assert.match(await index.text(),/name="robots" content="noindex/);
      assert.equal((await client.get('/api/activate')).status(),404);
      const source=await client.get('/source.zip',{timeout:60000});
      assert.equal(source.status(),200);
      assert.match(source.headers()['content-type'],/application\/zip/);
      const archive=fs.readFileSync(path.join(path.dirname(zipFile),'source.zip'));
      assert.ok(archive.equals(await source.body()),'source.zip should be byte-for-byte identical');
      console.log('Full source ZIP downloaded and verified');
      console.log('Wrangler Pages over local HTTPS: health check, noindex, no activation API, no cookies OK');
      return;
    }
    throw Error('Local Pages did not start');
  }finally{await client.dispose()}
}
async function checkFailures(folder){
  const worker=(await import('data:text/javascript;base64,'+fs.readFileSync(path.join(folder,'_worker.js')).toString('base64'))).default;
  for(const missing of ['none','root','script','book'])for(const audio of [true,false]){
    const game=missing==='none';
    const env={ASSETS:{fetch:async r=>{
      const url=new URL(r.url);
      assert.equal(url.search,'');
      const probe=url.pathname==='/'?['root','text/html']:url.pathname.startsWith('/assets/')?['script','text/javascript']:url.pathname.startsWith('/books/')?['book','application/json']:null;
      if(probe)return new Response(null,{status:probe[0]===missing?404:200,headers:{'Content-Type':probe[1]}});
      if(!audio)throw new Error('No audio');
      return new Response(fs.readFileSync(path.join(folder,url.pathname)));
    }}};
    const response=await worker.fetch(new Request('https://local.test/api/health?a=b'),env);
    assert.equal(response.status,game&&audio?200:503);
    assert.deepEqual(await response.json(),{...expected,game,audio,ok:game&&audio});
  }
  console.log('Eight server-side asset availability states OK');
}
async function exercise(type,base){
  const executablePath=type===chromium?process.env.AUCTION_BROWSER:process.env.AUCTION_WEBKIT_BROWSER;
  const browser=await type.launch({executablePath});
  const errors=[],audio=[];
  try{
    const page=await browser.newPage({baseURL:base,ignoreHTTPSErrors:true,hasTouch:true,isMobile:true,
      viewport:type===webkit?{width:390,height:844}:{width:360,height:740},serviceWorkers:'block'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',res=>{
      if(res.status()>=400)errors.push(res.status()+' '+new URL(res.url()).pathname);
      if(res.url().startsWith(base+'/audio/'))audio.push(res.status());
    });
    await page.context().route(url=>!['data:','blob:','about:'].includes(url.protocol)&&url.origin!==base,
      route=>{errors.push('Unexpected external request');return route.abort()});
    await page.addInitScript(()=>{
      window.finished=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        this.addEventListener('ended',()=>finished.push(this.src),{once:true});
        return play.apply(this,args);
      };
    });
    const button=a=>page.locator('[data-act="'+a+'"]:visible').first();
    const tap=a=>button(a).tap();
    const read=k=>page.evaluate(k=>JSON.parse(localStorage.getItem('word-auction-mobile.v2.'+k)),k);

    const root=await page.goto('/');
    assert.equal(root.status(),200);
    assert.equal(new URL(page.url()).pathname,'/');
    assert.equal(await page.locator('#code,#activate').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow, noarchive');
    assert.deepEqual(await page.context().cookies(),[]);
    await button('books').waitFor();
    assert.equal(await read('save'),null);
    assert.equal((await read('profile')).vault,0);
    assert.equal(await page.evaluate(()=>AuctionSound.packs().rows),30560);
    assert.equal(await page.evaluate(()=>AuctionSound.packs().local),13834);
    assert.equal(audio.length,0);
    await tap('options');
    await tap('about');
    assert.equal(await page.locator('.open-download').getAttribute('href'),'./source.zip');
    assert.match(await page.locator('.about-game pre').textContent(),/GNU GENERAL PUBLIC LICENSE/);
    assert.ok((await page.locator('.about-game').innerText()).includes(expected.version));
    const study=page.locator('.about-game img.study-host');
    await study.evaluate(img=>img.decode());
    assert.ok(await study.evaluate(img=>img.naturalWidth>0));
    assert.match(await page.locator('.about-game pre').textContent(),/20,885/);
    await page.locator('#panel [data-act=options]').tap();
    await tap('listenSample');
    await page.waitForFunction(()=>finished.length===1);
    await page.locator('details:has(.voice-examples) summary').tap();
    const lead=page.locator('.voice-examples [data-word=lead]');
    for(const i of [0,1]){
      await lead.nth(i).tap();
      await page.waitForFunction(n=>finished.length===n,i+2);
    }
    const clips=await page.evaluate(()=>finished);
    assert.equal(new Set(clips).size,3);
    assert.ok(clips.every(url=>url.startsWith(base+'/audio/')));
    assert.ok(audio.includes(206)&&audio.every(n=>[200,206].includes(n)));
    await tap('close');
    for(const action of ['books','book','level','launch','bid'])await tap(action);
    const answers=page.locator('button[data-answer]:visible');
    await answers.first().waitFor();
    const {q}=await read('save');
    const values=await answers.evaluateAll(nodes=>nodes.map(n=>n.dataset.answer));
    assert.ok(values.includes(q.key));
    await answers.nth(values.indexOf(q.key)).tap();
    for(const action of ['next','bid','pause','exit'])await tap(action);
    await button('resume').waitFor();
    const saved=await read('save');
    assert.equal(saved.wins,1);
    assert.equal(saved.phase,'quiz');
    const home=await page.goto('/');

    assert.equal(home.status(),200);
    await tap('resume');
    await answers.first().waitFor();
    const restored=await read('save');
    for(const k of ['id','course','index','wins','cash','q','npcs','history'])assert.deepEqual(restored[k],saved[k],k);
    assert.deepEqual(errors,[]);
    console.log(type.name(),'OK: direct play, zero starting balance, three distinct clips with Range, first win, saved game on reopening');
  }finally{await browser.close()}
}
async function run(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'auction-pages-local-'));
  const env={PATH:process.env.PATH,HOME:temp,TMPDIR:temp,CI:'1',LANG:'en_US.UTF-8',
    WRANGLER_SEND_METRICS:'false',WRANGLER_CHECK_FOR_UPDATES:'false'};
  const opts={cwd:temp,env};
  const write=(name,data)=>fs.writeFileSync(path.join(temp,name),data,{mode:0o600});
  let server,logs='';
  const stop=()=>{
    // Kill only the ephemeral process group that this script started.
    if(server?.pid&&server.exitCode===null&&!server.signalCode){
      try{process.kill(-server.pid,'SIGTERM')}catch{}
    }
  };
  async function serve(folder,test){
    const localPort=await port();
    const base='https://127.0.0.1:'+localPort;
    server=spawn(wrangler,['pages','dev',folder,'--ip','127.0.0.1','--port',String(localPort),'--local-protocol','https',
      '--https-key-path','localhost.key','--https-cert-path','localhost.crt','--persist-to','state','--log-level','warn'],
      {...opts,detached:true,stdio:['ignore','pipe','pipe']});
    for(const stream of [server.stdout,server.stderr])stream.on('data',d=>{logs=(logs+d).slice(-2500)});
    try{
      await health(base,server);
      if(test)await test(base);
    }finally{
      stop();
      if(server&&server.exitCode===null&&!server.signalCode)await Promise.race([once(server,'exit'),delay(3000)]);
    }
  }
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
  try{

    const paths=execFileSync('unzip',['-Z1',zipFile],opts).toString().trim().split('\n');
    assert.ok(paths.length<=1000&&paths.includes('_worker.js')&&paths.includes('_routes.json'));
    assert.ok(!paths.includes('game.bin')&&!paths.includes('gate.bin'));
    for(const filename of paths)assert.match(filename,/^(?:_headers|(?:[\w-]+\/)?[\w-]+\.[a-z]+|art\/cast\/[a-z0-9][a-z0-9_-]*\.webp)$/);
    assert.ok(paths.includes('art/cast/base-skin.webp')&&paths.includes('art/cast/host-study.webp'));
    execFileSync('unzip',['-q',zipFile,'-d','site'],opts);
    const folder=path.join(temp,'site');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder,'_routes.json'))),{version:1,include:['/audio/*','/api/health','/source.zip'],exclude:[]});
    await checkFailures(folder);
    write('wrangler.json',JSON.stringify({name:'auction-local',pages_build_output_dir:'site',compatibility_date:'2025-11-01'}));
    write('test.cnf','[req]\ndistinguished_name=dn\nx509_extensions=test\nprompt=no\n[dn]\nCN=localhost\n[test]\nsubjectAltName=DNS:localhost,IP:127.0.0.1\n');
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout','localhost.key','-out','localhost.crt',
      '-nodes','-days','1','-config','test.cnf'],{...opts,stdio:'ignore'});
    await serve('site',async base=>{
      for(const type of engines)await exercise(type,base);
    });
  }catch(error){
    if(logs)console.error(logs);
    throw error;
  }finally{
    stop();
    process.off('SIGINT',stop);process.off('SIGTERM',stop);
    fs.rmSync(temp,{recursive:true,force:true,maxRetries:3});
  }
}
run().catch(err=>{console.error(err);process.exitCode=1});
