'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

// Use the real public action handlers. Only the modal host and drawing surface
// are stand-ins so the collection checks can run offline under plain Node.
function fixture(overrides={}) {
  const profile={vault:1000000000, earned:1000000000, motion:true, ...overrides};
  const media={matches:false}, frames=new Map(), ink=[], sound=[], samples=[], messages=[];
  const onScreen={};
  let nextFrame=0, saves=0;
  const ctx=new Proxy({}, {
    get:(_,key)=>(...args)=>{
      for(const value of args)assert.ok(Number.isFinite(value),key+' received '+value);
      ink.push([key,...args]);
    },
    set:(_,key,value)=>{ink.push([key,value]);return true;}
  });
  const canvas={width:300,height:150,clientWidth:390,clientHeight:844,getContext:()=>ctx};
  const window={
    matchMedia:()=>media, addEventListener(){},
    AuctionSound:{play:(id,sample)=>{sound.push(id); if(id==='gavel')samples.push(sample);}}
  };
  const document={getElementById:()=>canvas,addEventListener(){},querySelector:()=>null};
  const env=vm.createContext({
    window, document, performance:{now:()=>0},
    requestAnimationFrame:callback=>{frames.set(++nextFrame,callback);return nextFrame;},
    cancelAnimationFrame:id=>frames.delete(id)
  });
  for(const name of ['effects','cats','mascot','shop']){
    const file=path.resolve(__dirname,'..',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
  }
  const shop=window.AuctionShop;
  const ui={
    profile, shop, fx:window.AuctionFX, media, window, ink, sound, samples, messages,
    get pendingFrames(){return frames.size;},
    get saves(){return saves;},
    frame(ms){
      for(const [id,callback] of [...frames]){frames.delete(id);callback(ms);}
    },
    click(action,id){
      const visible='data-shop="'+action+'" data-id="'+id+'"';
      assert.ok(ui.html.includes(visible),visible+' missing from '+ui.heading);
      const target={dataset:{shop:action,id},closest(){return this;}};
      onScreen.click({target});
    },
    filter(value){onScreen.change({target:{value}});},
    offers(){return [...ui.html.matchAll(/data-shop="buy" data-id="([^"]+)" aria-label="兑换([^，]+)，(\d+) 金币"/g)]
      .map(([,id,name,cost])=>({id,name,cost:Number(cost)}));}
  };
  const node={focus(){},addEventListener(event,cb){onScreen[event]=cb;}};
  shop.init({
    profile,coin:'$',n:String,icon:()=>'<svg></svg>',
    modal(heading,html){
      ui.heading=heading;
      ui.html=html;
      assert.doesNotMatch(html,/shop-demo|shop-anvil/);
      return {
        scrollTop:0,contains:()=>true,
        querySelector(selector){
          if(selector==='.shop-gavel .shop-burst')return ui.particles;
          if(!selector.endsWith(' .hammer'))return node;
          const id=selector==='.shop-reset .hammer'?'base-fx':selector.match(/data-id="([\w-]+)"/)[1];
          const action=selector.startsWith('.shop-reset')?'equip':'preview';
          const button=html.split('data-shop="'+action+'" data-id="'+id+'"')[1]?.split('</button>')[0];
          assert.ok(button?.includes('hammer shop-fx-'+id),'Expected hammer inside '+selector);
          return {
            animate(frames){
              assert.equal(frames[0].transform,frames.at(-1).transform);
              ui.preview=id;
              ui.demos=(ui.demos||0)+1;
              return {cancel(){}};
            },
            insertAdjacentHTML(where,markup){
              assert.equal(where,'afterend');
              assert.ok(!ui.particles,'One burst per preview');
              assert.match(markup,/class="shop-burst"/);
              assert.doesNotMatch(markup,/undefined|NaN|shop-demo|shop-anvil/);
              ui.particles=this.nextElementSibling={
                markup,addEventListener(){},remove(){ui.particles=null;}
              };
            }
          };
        }
      };
    },
    btn:(_,label,cls,attrs)=>'<button class="'+cls+'" '+attrs+'>'+label+'</button>',
    toast:msg=>messages.push(msg),
    commit:()=>{saves++;return !ui.fail;}
  });
  shop.open();
  return ui;
}
function strike(shop){
  const classes=new Set(), style={};
  const element={
    classList:{add:(...names)=>names.forEach(n=>classes.add(n))},
    style:{setProperty:(key,value)=>{style[key]=value;}},
    innerHTML:'default'
  };
  shop.strike(element);
  return {classes,style,html:element.innerHTML};
}
function checkSVG(html){
  assert.doesNotMatch(html,/undefined|NaN|@[a-z]+/);
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(ids.length>0);
  const known=new Set(ids);
  assert.equal(ids.length,known.size,'Unique gradients even inside a full loadout');
  for(const [,ref] of html.matchAll(/url\(#([^)]+)\)/g))assert.ok(known.has(ref),'Missing '+ref);
}

test('all gavel and badge tiers are browsable, previewable and independently equipable',()=>{
  const u=fixture(), ids=new Set(u.window.AuctionCats.catalog.map(row=>row[0]));
  const designs=new Set(), trajectories=new Set();
  for(const category of ['fx','title']){
    u.click('tab',category);
    const all=[];
    for(let tier=0;tier<6;tier++){
      const offers=u.offers();
      assert.equal(offers.length,4);
      assert.equal((u.html.match(new RegExp('data-tier="'+tier+'"','g'))||[]).length,4);
      checkSVG(u.html);
      all.push(...offers);
      if(tier<5)u.click('page','next');
    }
    assert.equal(new Set(all.map(x=>x.name)).size,24);
    assert.ok(all.every(({cost},i)=>cost>0&&(!i||all[i-1].cost<cost)));
    u.filter('owned');
    assert.match(u.html,/shop-empty/);
    for(let i=0;i<all.length;i++){
      const {id,cost,name}=all[i], vault=u.profile.vault;
      assert.ok(!ids.has(id),'Duplicate inventory ID '+id);
      ids.add(id);
      u.filter(String(Math.floor(i/4)));
      assert.equal(u.offers()[0].id,id);
      if(category==='fx'){
        u.click('preview',id);
        assert.equal(u.preview,id);
        assert.equal(u.sound.at(-1),'gavel');
        assert.equal(u.samples.at(-1),id);
      }else{
        u.click('inspect',id);
        assert.match(u.html,/shop-trial/);
        assert.ok(u.html.includes('shop-title-'+id));
        u.click('cancel',id);
      }
      assert.equal(vault,u.profile.vault,'A preview does not buy or equip');
      u.click('buy',id);
      u.click('confirm',id);
      assert.equal(u.profile.vault,vault-cost);
      assert.equal(u.profile.shop[category],id);
      assert.ok(u.shop.equipment().includes(name));
      checkSVG(u.shop.equipment());
      if(category==='fx'){
        assert.deepEqual(u.sound.slice(-2),['gavel','gavel']);
        assert.deepEqual(u.samples.slice(-2),[id,id]);
        assert.equal(u.preview,id);
        const theme=u.shop.impact(), hit=strike(u.shop);
        assert.ok(u.particles.markup.includes('data-flight="'+theme.motion+'"'));
        assert.ok(u.particles.markup.includes('--glint:'+theme.mid));
        assert.ok(hit.classes.has('shop-fx-'+id));
        assert.ok(hit.html.includes('data-flight="'+theme.motion+'"'));
        assert.ok(u.shop.gavel('default').includes('shop-fx-'+id));
        checkSVG(hit.html);
        trajectories.add(theme.motion);
        designs.add([theme.light,theme.mid,theme.motion].join('/'));
        u.ink.length=0;
        u.fx.burst('gavel');
        u.frame(191);
        assert.ok(u.ink.some(([key,value])=>key==='strokeStyle'&&value===theme.mid),id+' impact tint');
        u.frame(700);
        assert.equal(u.pendingFrames,0);
      }else{
        assert.ok(u.shop.nameplate('default').includes('shop-title-'+id));
        assert.equal(u.shop.title('default'),name);
        assert.equal(u.shop.impact().id,'corona','Equipping a badge preserves the gavel');
      }
      u.click('equip','base-'+category);
      assert.equal(u.profile.shop[category],'base-'+category);
      if(category==='fx')assert.equal(u.preview,'base-fx');
      u.click('equip',id);
      if(category==='fx'){
        assert.equal(u.preview,id);
        assert.equal(u.demos,(i+1)*4);
        assert.equal(u.sound.length,u.demos);
        assert.deepEqual(u.sound.slice(-2),['gavel','gavel']);
        assert.deepEqual(u.samples.slice(-2),['base-fx',id]);
      }
      assert.equal(u.profile.vault,vault-cost,'Re-equipping is free');
    }
    u.filter('owned');
    assert.match(u.html,/已收集 24 \/ 24/);
    assert.deepEqual(u.offers(),[]);
  }
  assert.equal(designs.size,24);
  assert.equal(trajectories.size,8);
  assert.equal(u.profile.shop.owned.length,48);
  assert.equal(u.profile.earned,1000000000);
});

test('existing prices, older profiles, malformed IDs, and NPC outfit overrides',()=>{
  const old=fixture({shop:{owned:['frost','hunter','pirate'],fx:'frost',title:'hunter',skin:'pirate'}});
  assert.equal(old.shop.title('level'),'捡漏高手');
  assert.equal(old.shop.impact().id,'frost');
  assert.match(old.shop.cat(0),/shop-skin-pirate/);
  assert.match(old.shop.cat(1),/shop-skin-orange/);
  assert.match(old.shop.cat(2,'mochi'),/shop-skin-mochi/);
  assert.match(old.shop.cat(3,'professor'),/shop-skin-professor/);
  assert.match(old.shop.cat(3,'bogus"onclick='),/shop-skin-mochi/);
  assert.doesNotMatch(old.shop.cat(3,'bogus"onclick='),/onclick/);
  const u=fixture({shop:{owned:['hunter'],fx:'hunter',title:'sovereign'}});
  assert.equal(u.shop.impact(),null);
  assert.equal(u.shop.nameplate('level'),'level');
  assert.equal(u.shop.gavel('wood'),'wood');
  assert.equal(strike(u.shop).html,'default');
  const fresh=fixture();
  fresh.click('tab','fx');
  assert.deepEqual(fresh.offers().slice(0,3).map(row=>row.cost),[1500,2600,4500]);
  fresh.click('tab','title');
  assert.deepEqual(fresh.offers().slice(0,3).map(row=>row.cost),[800,2000,3800]);
});

test('failed payments roll back; exact balances work and insufficient funds are blocked',()=>{
  const u=fixture({vault:80000000});
  u.click('tab','fx'); u.filter('5'); u.click('buy','corona');
  u.fail=true;
  u.click('confirm','corona');
  assert.equal(u.profile.vault,80000000);
  assert.ok(!Object.hasOwn(u.profile,'shop'));
  assert.equal(u.shop.impact(),null);
  assert.match(u.messages.at(-1),/无法保存/);
  assert.deepEqual(u.sound,[]);
  assert.equal(u.preview,undefined);
  u.fail=false;
  u.click('buy','corona'); u.click('confirm','corona');
  assert.equal(u.profile.vault,0);
  u.click('tab','title'); u.filter('5'); u.click('buy','sovereign');
  assert.doesNotMatch(u.html,/data-shop="confirm"/);
  assert.equal(u.shop.impact().id,'corona');
  assert.equal(u.saves,2);
});

test('reduced motion keeps static equipped artwork; disabled canvas clears pending frames',()=>{
  for(const os of [false,true]){
    const u=fixture({motion:os,shop:{owned:['saturn'],fx:'saturn'}});
    u.media.matches=os;
    u.click('tab','fx'); u.filter('5');
    assert.doesNotMatch(u.html,/shop-burst/);
    u.click('preview','corona');
    u.click('preview','base-fx');
    assert.deepEqual(u.samples,['corona','base-fx']);
    assert.equal(u.particles,undefined);
    assert.equal(u.preview,undefined);
    assert.equal(u.shop.gavelId(),'saturn');
    assert.match(u.shop.gavel('fallback'),/shop-fx-saturn/);
    assert.equal(u.shop.impact(),null);
    assert.equal(strike(u.shop).html,'default');
    u.click('equip','base-fx');
    u.click('equip','saturn');
    assert.equal(u.preview,undefined);
    assert.deepEqual(u.samples,['corona','base-fx','base-fx','saturn']);
    u.fx.enable(os);
    u.fx.burst('gavel');
    assert.equal(u.pendingFrames,0);
  }
  const u=fixture({shop:{owned:['paws'],fx:'paws'}});
  u.fx.burst('gavel');
  assert.equal(u.pendingFrames,1);
  u.fx.enable(false);
  assert.equal(u.pendingFrames,0);
});

test('muted gavel previews, purchases and switches are silent while the strike stays visible',()=>{
  const u=fixture({sound:false});
  u.click('tab','fx');
  u.click('buy','bolt');
  u.click('preview','bolt');
  assert.match(u.messages.at(-1),/音效已关闭/);
  u.click('confirm','bolt');
  u.click('equip','base-fx');
  u.click('equip','bolt');
  assert.equal(u.demos,4);
  assert.equal(u.preview,'bolt');
  assert.match(u.particles.markup,/data-flight="spark"/);
  assert.deepEqual(u.sound,[]);
});

test('a partner belongs to one book, can be tried at any stage, and adoption is free and permanent',()=>{
  const u=fixture({vault:0,stars:[[2,3],[1,3,2],[],[1,0,2],[3,1,2,3]]});
  assert.equal(u.shop.companion(5),null);
  assert.equal(u.shop.companion('1'),null);
  assert.equal(u.shop.companion(3).ready,false);
  assert.equal(u.shop.companion(0).done,2);
  assert.equal(u.shop.companion(4).ready,true);
  u.click('partners','all');
  const ids=new Set();
  for(let b=0;b<5;b++){
    const {id,ready,bookName}=u.shop.companion(b);
    ids.add(id);
    u.click('inspect',id);
    checkSVG(u.html);
    assert.ok(u.html.includes('data-mascot="'+id+'"'));
    assert.ok(u.html.includes(bookName));
    assert.equal(u.html.includes('data-shop="claim"'),ready);
    assert.doesNotMatch(u.html,/data-shop="(equip|buy|confirm)"/);
    assert.equal(u.profile.shop,undefined);
    u.click('cancel',id);
  }
  assert.equal(ids.size,5);
  u.shop.open('partners',1);
  u.fail=true;
  u.click('claim','tides');
  assert.equal(u.profile.shop,undefined);
  assert.equal(u.shop.companion(1).ready,true);
  u.fail=false;
  u.click('inspect','tides');
  u.click('claim','tides');
  assert.equal(u.shop.companion(1).ready,false);
  assert.equal(u.shop.companion(1).owned,true);
  assert.equal(u.profile.vault,0);
  assert.equal(u.profile.shop.skin,'tides');
  assert.deepEqual([...u.profile.shop.owned],['tides']);
  u.click('inspect','tides');
  assert.doesNotMatch(u.html,/data-shop="claim"/);
  u.click('cancel','tides');
  u.click('tab','skin');
  u.filter('owned');
  assert.match(u.html,/已收集 1 \/ 41/);
  u.click('equip','base-skin');
  u.click('equip','tides');
  assert.equal(u.profile.shop.skin,'tides');
  assert.equal(u.profile.vault,0);
});

test('wishlist and affordability filters preserve funds, hide unowned gear from equipped looks, and support rollback',()=>{
  const old={owned:['frost'],fx:'frost'};
  const u=fixture({vault:1200,shop:old});
  u.filter('available');
  assert.deepEqual(u.offers().map(r=>r.id),['pirate']);
  u.click('inspect','pirate');
  checkSVG(u.html);
  assert.match(u.html,/mc-gavel shop-fx-frost/);
  assert.equal(u.profile.shop.skin,undefined);
  u.fail=true;u.click('wish','pirate');
  assert.equal(u.profile.shop,old);
  u.fail=false;u.click('wish','pirate');
  assert.deepEqual([...u.profile.shop.wishes],['pirate']);
  assert.equal(u.profile.vault,1200);
  assert.equal(u.profile.shop.skin,undefined);
  u.click('cancel','pirate');
  u.filter('wishes');
  assert.deepEqual(u.offers().map(r=>r.id),['pirate']);
  u.click('wish','pirate');
  assert.match(u.html,/shop-empty/);
  u.filter('available');
  u.click('buy','pirate');u.click('confirm','pirate');
  assert.equal(u.profile.vault,0);
  u.filter('available');
  assert.match(u.html,/shop-empty/);
  u.click('tab','fx');
  u.filter('available');
  assert.match(u.html,/shop-empty/);
  const bad=fixture({shop:{owned:[],skin:'mage',fx:'bolt',wishes:['<bad>','pirate','pirate']}});
  bad.filter('wishes');
  bad.click('inspect','pirate');
  assert.doesNotMatch(bad.html,/mc-gavel|<bad>/);
});

test('all 41 alternate lobby cats render distinct gestures, with no duplicate references in a page',()=>{
  const u=fixture();
  const bodies=[],gestures=new Set();
  const {catalog,mascot}=u.window.AuctionCats;
  assert.equal(mascot({skin:'sprout',owned:[]}),"");
  for(const [id] of catalog.slice(0,-1)){
    const body=mascot({skin:id,owned:[id,'corona'],fx:'corona'});
    assert.ok(body.includes('data-mascot="'+id+'"'));
    assert.match(body,/mc-gavel shop-fx-corona/);
    bodies.push(body);
    gestures.add(body.match(/mc-stage mc-([a-z-]+)/)[1]);
  }
  assert.equal(gestures.size,41);
  checkSVG(bodies.join(''));
});

test('starter uses its full painting unless an owned custom gavel is equipped',()=>{
  const {mascot}=fixture().window.AuctionCats;
  assert.equal(mascot({skin:'base-skin',owned:[],fx:'corona'}),'');
  assert.equal(mascot({skin:'base-skin',owned:['corona'],fx:'base-fx'}),'');
  const body=mascot({skin:'base-skin',owned:['corona'],fx:'corona'});
  assert.match(body,/data-mascot="base-skin"/);
  assert.match(body,/mc-gavel shop-fx-corona/);
  assert.match(body,/art\/cast\/base-skin-cheer\.webp/);
  for(const part of ['paw','foot'])assert.ok(body.includes('art/cast/'+part+'.webp'));
  checkSVG(body);
});

test('three saved looks are ownership checked, replacement is explicit, and applying a look does not spend coins',()=>{
  const u=fixture({vault:10000});
  u.shop.open('outfits');u.click('store',0);
  const saved=()=>JSON.parse(JSON.stringify(u.profile.shop.outfits));
  const initial={skin:'base-skin',fx:'base-fx',title:'base-title'};
  assert.deepEqual(saved(),[initial,null,null]);
  u.click('change','skin');u.click('buy','pirate');u.click('confirm','pirate');
  u.click('tab','fx');u.click('buy','frost');u.click('confirm','frost');
  u.click('tab','title');u.click('buy','hunter');u.click('confirm','hunter');
  const look={skin:'pirate',fx:'frost',title:'hunter'};
  const vault=u.profile.vault;
  u.click('tab','outfits');u.click('store',1);checkSVG(u.html);
  assert.deepEqual(saved(),[initial,look,null]);
  u.click('store',0);
  assert.deepEqual(saved()[0],initial);
  u.click('keep',0);
  u.fail=true;u.click('apply',0);
  assert.equal(u.profile.shop.skin,'pirate');
  u.fail=false;u.click('apply',0);
  assert.equal(u.profile.shop.skin,'base-skin');
  assert.equal(u.profile.shop.fx,'base-fx');
  assert.equal(u.profile.shop.title,'base-title');
  assert.equal(u.sound.at(-1),'gavel');
  assert.equal(u.samples.at(-1),'base-fx');
  u.click('apply',1);
  assert.equal(u.sound.at(-1),'gavel');
  assert.equal(u.samples.at(-1),'frost');
  assert.equal(u.profile.shop.skin,'pirate');
  assert.equal(u.profile.shop.title,'hunter');
  u.click('store',0);u.click('replace',0);
  assert.deepEqual(saved(),[look,look,null]);
  assert.equal(u.profile.vault,vault);
  const bad=fixture({shop:{owned:['pirate','frost'],outfits:[look,{...look,skin:'<img onerror="bad">'},initial]}});
  bad.shop.open('outfits');
  assert.doesNotMatch(bad.html,/data-shop="apply" data-id="[01]"|onerror/);
  assert.match(bad.html,/data-shop="apply" data-id="2"/);
});
