/* 金库商店。金币、收藏和装备统一交由游戏存档，商店不直接写入存储。 */
(() => {
'use strict';
const cats = window.AuctionCats;
const sections = {skin:'猫咪', fx:'落槌', title:'称号', item:'道具', outfits:'搭配'};
// Four designs per rarity. Each gavel and its matching badge are independent
// purchases. Existing save keys and prices are stable, including the first three.
// Gavel, name, cost, strike description, title ID, title, cost, motion, enamel.
const pairs = [
  ['frost','冰晶绽放',1500,'雪晶向四周迸开','hunter','捡漏高手',800,'shard','#8cfaff','#218bf7','#283e97'],
  ['bloom','樱花飞舞',2600,'粉樱随风飘落','oracle','词海先知',2000,'drift','#ffb6da','#e93478','#982655'],
  ['bolt','雷霆一击',4500,'紫电沿槌面分叉','magnate','金牌买家',3800,'spark','#e39aff','#892cda','#331b68'],
  ['paws','肉垫出击',8500,'小爪印弹跳散开','purr','猫语专家',5200,'bounce','#ffdbc2','#ff826c','#9f354a'],

  ['soda','海盐汽水',16000,'汽泡摇晃着升起','skipper','乘风船长',10000,'rise','#93fff5','#12bac8','#126193'],
  ['clover','四叶幸运',32000,'四叶草旋转飞出','forager','好运常伴',22000,'orbit','#cdff9c','#37cc87','#176452'],
  ['melody','跳跳音符',52000,'音符踩着节拍跳','soloist','节奏达人',36000,'bounce','#f0c2ff','#b466ee','#562b9c'],
  ['honeycomb','蜂蜜脆糖',80000,'蜜糖碎片飞溅','beekeeper','甜蜜赢家',52000,'shard','#fff49c','#ffa600','#963f14'],

  ['blaze','篝火晚会',120000,'火星向上升腾','kindler','连击火种',82000,'rise','#ffd26a','#ff5635','#961534'],
  ['origami','纸飞机队',200000,'纸飞机拖出长尾','aviator','空中王牌',130000,'trail','#f3fff5','#53a3eb','#204c92'],
  ['shell','潮声珍珠',320000,'贝壳跃过浪花','diver','深海寻珍',220000,'ripple','#a7ffe2','#27bdad','#18516b'],
  ['valentine','心跳一拍',500000,'爱心轻盈弹起','darling','心动藏家',350000,'bounce','#ffc4d6','#ff395d','#951445'],

  ['lamp','万家灯火',720000,'一盏盏灯笼升空','keeper','长明灯使',500000,'rise','#ffce81','#ed352c','#851535'],
  ['quill','翎羽来信',1050000,'羽毛缓缓飘散','scribe','译界妙笔',750000,'drift','#bdffce','#15956f','#0d4752'],
  ['gears','时针逆转',1650000,'齿轮沿表盘回旋','watchmaker','时间领主',1100000,'orbit','#ffeb95','#c18645','#713240'],
  ['gemstone','碎钻星光',2400000,'切面钻石迸裂','lapidary','鉴宝大师',1750000,'shard','#b1eeff','#566bff','#442687'],

  ['morpho','蓝蝶入梦',3600000,'蓝蝶向两侧翩飞','dreamer','造梦行家',2500000,'drift','#93f7ff','#464cdb','#511d82'],
  ['crescent','月下流光',5400000,'月牙划出弧光','lunarian','月夜行者',3700000,'trail','#ffe9bb','#7a5bda','#321c6a'],
  ['bullion','金满乾坤',8000000,'金元宝接连弹出','treasurer','金库大亨',5300000,'bounce','#fff493','#ffb52b','#b0401f'],
  ['wave','锦鲤潮生',12000000,'锦鲤跃出水纹','koi','锦鲤本鲤',8000000,'ripple','#fff5d5','#ea6041','#9e2645'],

  ['firebird','凤舞九天',18000000,'凤凰拖着焰尾飞出','reborn','浴火重生',12000000,'trail','#ffe982','#f03248','#71114a'],
  ['lotuspond','莲开碧水',28000000,'莲花沿涟漪绽开','serene','莲华仙君',18000000,'ripple','#ffe4ea','#23c5a9','#176178'],
  ['saturn','星河引力',46000000,'行星绕光环公转','stargazer','星河领航',30000000,'orbit','#9fe8ff','#a152f1','#321c72'],
  ['corona','日曜加冕',80000000,'金色电弧照亮日轮','sovereign','拍卖之王',50000000,'spark','#ffffbb','#ed9717','#7f2137']
];
const starter = {id:'base-fx', tier:-1, motion:'classic', light:'#ffda7c', mid:'#ae3c1c', ink:'#792e14'};
const themes = new Map([['base-fx',starter],['base-title',starter]]);
const catalog = {
  skin:cats.catalog,
  fx:[], title:[],
  item:[['ticket','保价券',500,'每张保护 1 件拍品']]
};
for(const [i,[id,name,cost,note,key,label,price,motion,light,mid,ink]] of pairs.entries()){
  const tier=Math.floor(i/4), theme={id,tier,motion,light,mid,ink};
  themes.set(id,theme);
  themes.set(key,theme);
  catalog.fx.push([id,name,cost,note,tier]);
  catalog.title.push([key,label,price,'搭配「'+name+'」落槌',tier]);
}
catalog.fx.push(['base-fx','经典落槌',0,'初始木槌',-1]);
catalog.title.push(['base-title','等级称号',0,'跟随成就等级变化',-1]);
const pageSize=4;
let api, tab, pending, scroll, svgId=0, filter='all', page=0;
const amount = v => Number.isSafeInteger(v) && v>=0 ? v : 0;
const balance = () => amount(api.profile.vault);
const tickets = () => amount(api.profile.tickets);
const owned = () => Array.isArray(api.profile.shop?.owned) ? api.profile.shop.owned : [];
const active = key => {
  const id=api.profile.shop?.[key];
  return owned().includes(id) && catalog[key].find(row=>row[0]===id) || catalog[key].at(-1);
};
const gearKeys=['skin','fx','title'];
const choiceIds=new Set(gearKeys.flatMap(key=>catalog[key].filter(row=>row[4]!==-1).map(row=>row[0])));
const wishes=()=>Array.isArray(api.profile.shop?.wishes)?
  [...new Set(api.profile.shop.wishes.filter(id=>choiceIds.has(id)))]:[];
const partners=cats.catalog.filter(row=>row[4]===-2);
const bookNames=['四级','六级','专四','专八','雅思'];
function companion(book){
  if(!Number.isInteger(book)||!partners[book])return null;
  const [id,name]=partners[book],goal=3,stars=api?.profile.stars?.[book];
  let done=0;
  if(Array.isArray(stars))while(done<goal&&[1,2,3].includes(stars[done]))done++;
  const have=!!api&&owned().includes(id);
  return {id,name,book,bookName:bookNames[book],goal,done,ready:!have&&done===goal,owned:have};
}
const partner=id=>companion(partners.findIndex(row=>row[0]===id));
const currentOutfit=()=>({skin:active('skin')[0],fx:active('fx')[0],title:active('title')[0]});
const sameLook=(a,b)=>a&&b&&gearKeys.every(key=>a[key]===b[key]);
function savedOutfits(){
  const slots=api.profile.shop?.outfits;
  return Array.from({length:3},(_,index)=>{
    const set=Array.isArray(slots)&&slots[index];
    if(!set||!gearKeys.every(key=>set[key]==='base-'+key||
       owned().includes(set[key])&&catalog[key].some(([id])=>id===set[key])))return null;
    return {skin:set.skin,fx:set.fx,title:set.title};
  });
}
// All edits replace the shop object, including its arrays. Preserve old profiles
// with missing fields when a storage quota prevents an atomic update.
function commit(changes){
  const profile=api.profile,before={...profile};
  Object.assign(profile,changes);
  if(api.commit()!==false)return true;
  for(const key of Object.keys(changes)){
    if(Object.hasOwn(before,key))profile[key]=before[key];
    else delete profile[key];
  }
  api.toast('无法保存，已取消本次操作。');
  return false;
}
const saveShop=patch=>commit({shop:{...api.profile.shop,...patch}});
const init = options => { api=options };
const title = fallback => active('title')[2] ? active('title')[1] : fallback;
const tabIcons = {
  skin:'<path d="m8 3-6 4 3 6 2-1v9h10v-9l2 1 3-6-6-4q-4 7-8 0Z"/>',
  fx:'<path d="m6 9 8-6 5 7-8 6zM4 9l6 8m5-15 6 8m-7 4 5 7M2 20h9"/>',
  title:'<path d="m3 6 4 5 5-8 5 8 4-5-2 11H5ZM6 21h12"/>',
  outfits:'<path d="M9 6a3 3 0 1 1 4 3q-1 0-1 2L3 17q-2 2 1 2h16q3 0 1-2l-9-6"/>',
  item:'<path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zm12 0v3m0 3v2m0 3v3"/>'
};

// Unique paint IDs keep the four card previews and the player's avatar independent.
function paint(viewBox,cls,body,palettes={}){
  const key='shop'+(++svgId);
  const colors={gold:['#fffcc6','#ffdb52','#ffc325','#e37613','#fff288'],...palettes};
  const defs=Object.entries(colors).map(([name,stops])=>
    '<linearGradient id="'+key+name+'" x1=".12" y1="0" x2=".35" y2="1">'+
    stops.map((color,i)=>'<stop offset="'+(i/(stops.length-1))+'" stop-color="'+color+'"/>').join('')+
    '</linearGradient>').join('');
  return '<svg class="shop-art '+cls+'" aria-hidden="true" viewBox="'+viewBox+'"><defs>'+defs+
    '</defs>'+body.replace(/@(\w+)/g,(_,name)=>'url(#'+key+name+')')+'</svg>';
}
const sparkle = '<path fill="#fffbd9" d="M0-14 3-3 11 0 3 3 0 14-3 3-11 0-3-3Z"/>';
function dress(html,id,reaction){
  return html.replace('class="','class="shop-dressed shop-skin-'+id+' ').replace('</i>',cats.render(id,reaction)+'</i>');
}
const wear = (html,reaction) => dress(html,active('skin')[0],reaction);
const rivals=[null,'orange','chestnut','mochi'];
const appearances=new Set([...rivals.slice(1),...cats.catalog.map(row=>row[0])]);
function cat(i,skin,reaction){
  const id=i&&appearances.has(skin)?skin:rivals[i];
  return id?dress('<i class="sprite s'+i+'" aria-hidden="true"></i>',id,reaction):wear('<i class="sprite s0" aria-hidden="true"></i>',reaction);
}

// Motifs are drawn around (0,0) on a 70-unit square. The same artwork appears
// on the head, the fragments, and the paired enamel medal.
const path=(d,fill,stroke="none",width=3)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const line=(d,color,width=3)=>path(d,"none",color,width);
const circle=(x,y,r,fill,stroke="none",w=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const rotate=(n,body)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${i*360/n})">${body}</g>`).join('');
const mirror=body=>body+'<g transform="scale(-1 1)">'+body+'</g>';
const cream='#fff8d6', pink='#ff96b2', gold='#ffcf35', aqua='#99ffff';
const leaf=path("M0 0Q-20-21 0-32Q20-21 0 0Z",pink,cream,2);
const motifs={
  frost:rotate(6,line("M0 0V-32M-9-23 0-14 9-23","#deffff",5)),
  bloom:rotate(5,path("M0 0Q-22-21-5-30L0-26 5-30Q22-21 0 0Z","#ffb8d7","#fff1e9",2))+circle(0,0,7,gold),
  bolt:path("M1-33-25 6H-5L-16 34 25-11H6L19-33Z","#fff178",cream,4),
  paws:mirror(circle(-10,-19,8,cream)+circle(-25,-5,7,cream))+path("M0-6C-13-7-31 24-13 25Q0 20 13 25C31 24 13-7 0-6",cream),
  soda:circle(-7,7,21,'#52dcff',cream,4)+circle(16,-17,10,aqua,cream)+line("M-20 6Q-18-4-9-5","white",5),
  clover:rotate(4,path("M0 0C-28-21-9-39 0-24C9-39 28-21 0 0","#ccff86",cream,2)),
  melody:path("M-20-18 21-28V-12L-20-2Z",cream)+line("M-17-15V15M18-23V7",cream,6)+circle(-24,17,10,cream)+circle(11,9,10,cream),
  honeycomb:rotate(3,`<g transform="translate(0 -16)">${path('M-15 0-8-13H8L15 0 8 13H-8Z',gold,cream)}${line('M-8 0-4-7H3','white')}</g>`),
  blaze:path("M-9 29Q-35 13-20-13Q-17 0-12 0Q0-12-6-32C22-19 13-8 20-3Q24-9 23-14Q43 19 9 29Z","#ff9b1c",cream)+path("M-7 28Q-18 16 1-5Q20 17 7 28Z","#fff981"),
  origami:path("M-32-4 31-27 11 28-4 11-19 19-17 5Z","white",aqua)+path("M-17 5 28-24-4 11-19 19Z","#8bcaff"),
  shell:path("M-12 24Q-37 1-27-11Q-25-16-17-16Q0-36 17-16Q25-16 27-11Q37 1 12 24Z","#ffd4d9",cream)+mirror(line("M-6 13-17-14M-1 13-4-18","#e686ac",3))+circle(0,14,11,"white","#ffc48d"),
  valentine:path("M0 29C-51-5-24-41 0-18C24-41 51-5 0 29Z","#ff88a6",cream,4)+line("M-20-7Q-19-15-12-15","white",5),
  lamp:line("M0-30V31M-12-24H12M-12 19H12",gold,6)+circle(0,-2,22,"#ff6243",cream)+mirror(line("M-4-22Q-19-4-4 18",gold,4)),
  quill:path("M-18 18Q-24-22 25-30L22-14 9-6 19-7Q11 16-18 18",cream)+line("M-27 30 11-14","#eec567",5),
  gears:rotate(8,path("M-6-31H6L8-17H-8Z",cream))+circle(0,0,21,cream)+circle(0,0,12,"#835031")+line("M0-7V0L6 2",gold,4),
  gemstone:path("M-31-8-18-23H18L31-8 0 28Z",aqua,cream,4)+path("M-13-8H13L0 25Z","#7391ff")+line("M-29-8H29M-13-8 0-23 13-8","white",4),
  morpho:mirror(path("M-2-5Q-31-41-31-17Q-31 2-17 3Q-33 19-19 24Q-4 29-2 3",aqua,cream)+path("M-7-3-24-15-17-3Z","#837cff")+circle(-15,13,5,pink))+line("M0-12V19",gold,5),
  crescent:path("M8-29A30 30 0 1 0 28 16Q-10 13 8-29Z",gold,cream)+`<g transform="translate(17 -10)">${sparkle}</g>`,
  bullion:path("M-32-11Q0 3 32-11L20 18Q0 28-20 18Z",gold,cream)+circle(0,-6,13,"#fff391",cream)+line("M-17 7Q0 16 17 7","#e08311",4),
  wave:path("M-30 0Q-12-28 13-7L30-17 26 0 30 17 13 7Q-12 28-30 0Z",cream)+path("M-17-11Q-6-20 7-11Q17-6 6 2Q-4 6-17-11","#ff684f")+circle(-20,0,3.6,"#792040"),
  firebird:mirror(path("M-2 16-17 6-9 6Q-29 0-31-29Q-23-18-14-18L-20-30Q-5-24-2-3Z",gold,cream,2))+path("M-5 2Q-1-19 12-7C-4-7 17 18-6 33Q1 13-5 2",cream),
  lotuspond:[-72,-36,0,36,72].map(a=>`<g transform="translate(0 13) rotate(${a})">${leaf}</g>`).join('')+circle(0,12,7,gold),
  saturn:circle(0,0,21,"#af9aff",cream)+path("M-21-2C-63 32 55 4 24-12C39-5-30 20-21-2",gold,cream,2)+circle(-6,-9,4,"white"),
  corona:rotate(12,path("M-5-19 0-34 5-19Z",cream))+circle(0,0,17,gold,"white",4)+line("M-9 0Q-9-8 0-9","white",4),
  'base-fx':path("M0-30 9-10 31-9 15 6 20 28 0 17-20 28-15 6-31-9-9-10Z","#ffe55b")
};
const enamel=({light,mid,ink})=>['#fffdf7',light,mid,ink,mid];
const caps=[
  'M14 9H20Q24 9 24 14V49Q24 54 20 54H14Q9 54 9 49V14Q9 9 14 9Z',
  'M13 9Q25 2 24 19L22 31 24 44Q25 61 13 54Q-3 31 13 9Z',
  'M15 6 25 13 22 30 25 50 15 57 5 46V17Z',
  'M20 4 26 14 21 30 26 50 20 59 6 51 11 39 4 31 11 24 6 12Z',
  'M11 6Q22 7 26 21L22 33Q29 46 8 59Q14 44 3 36L11 28 4 18 14 20Z',
  'M7 4 23 12 27 24 19 31 27 39 23 51 7 59 10 44 2 31 10 19Z'
];
function gavel(id,hand=false){
  const theme=themes.get(id), {ink,light,tier}=theme;
  const cap=path(caps[Math.max(tier,0)],"@gold",ink)+line("M15 15V25",cream,3)+
    (tier>0?path("M15 21 21 31 15 42 9 31Z","@body",ink,2):'');
  const crest=tier>2?circle(50,31,21,"@gold",ink)+circle(50,31,17,"@body",light,1):'';
  const crown=tier===5?path("M31 15 29 3 42 9 50-4 58 9 71 3 69 15","@gold",ink):'';
  const art=paint('-3 -4 106 108','hammer shop-fx-'+id,`<g transform="${hand?'translate(-50 -76)':'rotate(-38 50 49)'}" stroke="${ink}" stroke-width="3">
    <rect x="42" y="31" width="16" height="65" rx="7" fill="@body"/>
    ${line('M44 62 56 57M44 71 56 66M44 80 56 75',cream,2)}
    <rect x="39" y="82" width="22" height="12" rx="5" fill="@gold"/>
    ${crown}<rect x="14" y="13" width="72" height="37" rx="7" fill="@body"/>
    ${cap}<g transform="translate(100 0) scale(-1 1)">${cap}</g>${crest}
    <g transform="translate(50 31) scale(.48)" stroke="none">${motifs[id]}</g>
    ${line('M28 18H33M67 18H71',cream)}
  </g>`,{body:enamel(theme)});
  return hand?art.replace(/^<svg [^>]+>/,'<g class="mc-gavel shop-fx-'+id+'">').replace('</svg>','</g>'):art;
}
function mallet(shop){
  const id=shop?.fx;
  return Array.isArray(shop?.owned)&&shop.owned.includes(id)&&catalog.fx.some(r=>r[0]===id&&r[2])?gavel(id,true):'';
}
const reduced=()=>api.profile.motion===false || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const equippedGavel=fallback=>active('fx')[2]?gavel(active('fx')[0]):fallback;
function impact(){
  if(!api||reduced())return null;
  const [id,,cost]=active('fx');
  return cost?themes.get(id):null;
}
function burst(id,preview=false){
  const {light,mid,ink,motion}=themes.get(id);
  const rays=Array.from({length:9},(_,i)=>{
    const side=i%2?1:-1, spread=motion==='bounce'?(i-4)*22:side*(22+8*i);
    const angle=motion==='rise'?spread*.53:motion==='ripple'?side*(90+(i-4)*6):i*40-10;
    // On the shelf the impact is near the bottom left. Fan out into the
    // available space above the head, keeping the auction's full-size effects.
    const ray=preview&&motion!=='orbit'?[-109,-68,-42,-14,8,36,68,94,117][i]:angle;
    const reach=preview?[34,46,70,60,80,62,72,88,54][i]:i%2?82:56;
    const dx=preview?[-43,-37,-19,-7,12,38,47,63,84][i]:spread;
    return `<i style="--ray:${ray}deg;--dx:${dx}px;--reach:${reach}px;--size:${[12,22,15][i%3]}px">
      <svg viewBox="-40 -40 80 80" class="shop-art">${i%3===0?'<g transform="scale(2)">'+sparkle+'</g>':motifs[id]}</svg></i>`;
  }).join('');
  const ring=motion==='spark'?'<path d="m-100-10 40-12-20 24 64-18M98-9 53-19 70 6 15-11" stroke-width="6"/>':
    '<ellipse rx="86" ry="27" stroke-width="4"/><ellipse rx="70" ry="21" stroke-width="2"/>';
  return `<span class="shop-burst" data-flight="${motion}" aria-hidden="true" style="--shine:${light};--glint:${mid};--rim:${ink}"><svg viewBox="-105 -35 210 70">${ring}</svg>${rays}</span>`;
}
function strike(element){
  const current=impact();
  if(!current)return;
  element.classList.add('shop-hit','shop-fx-'+current.id);
  element.style.setProperty('--shine',current.light);
  element.innerHTML=gavel(current.id)+burst(current.id);
}
// Use the existing icon. The sound's main impact is 83 ms after the handle tap.
let sampleSwing;
function previewGavel(content,id,reset=false){
  sampleSwing?.cancel();
  sampleSwing=null;
  content.querySelector('.shop-gavel .shop-burst')?.remove();
  if(api.profile.sound!==false)window.AuctionSound?.play('gavel',id);
  if(reduced())return;
  const target=reset?'.shop-reset':'[data-shop="preview"][data-id="'+id+'"]';
  const hammer=content.querySelector(target+' .hammer');
  if(!hammer?.animate)return;
  sampleSwing=hammer.animate([
    {transform:'rotate(0deg)'},
    {transform:'rotate(7deg)',offset:.09,easing:'ease-in'},
    {transform:'rotate(-30deg)',offset:.23,easing:'ease-out'},
    {transform:'rotate(4deg)',offset:.62,easing:'ease-in-out'},
    {transform:'rotate(0deg)'}
  ],360);
  sampleSwing.onfinish=event=>{if(event.target===sampleSwing)sampleSwing=null};
  hammer.insertAdjacentHTML('afterend',burst(id,true));
  const particles=hammer.nextElementSibling;
  const clear=event=>{if(event.target===particles)particles.remove()};
  particles.addEventListener('animationend',clear);
  particles.addEventListener('animationcancel',clear);
}
const medalFrames=[
  circle(0,0,33,'@gold','#ac6a18'),
  path('M0-33Q17-23 31-23V-2Q30 21 0 35Q-30 21-31-2V-23Q-17-23 0-33Z','@gold','#a85824'),
  path('M-34-14-14-34H14L34-14V14L14 34H-14L-34 14Z','@gold','#a85824'),
  path('M0-35 11-27 26-26 27-11 36 0 27 11 26 26 11 27 0 35-11 27-26 26-27 11-36 0-27-11-26-26-11-27Z','@gold','#a85824'),
  mirror(path('M0 28Q-42 26-44-25L-25-15-32-30 0-22','@gold','#a85824'))+circle(0,0,30,'@gold','#a85824'),
  rotate(10,path('M-10-26 0-38 10-26 0-14Z','@gold','#ac6a18',2))+circle(0,0,30,'@gold','#a85824')
];
const legacyBadges={
  hunter:line('M8 8 19 21',cream,7)+circle(-5,-3,16,'#53e9fa',cream,5)+'<g transform="translate(-6 -5) scale(.7)">'+sparkle+'</g>',
  oracle:motifs.crescent,
  magnate:path("M-21-10-8-2 0-19 9-2 21-10 16 16H-15Z","@gold",cream,2)+circle(0,3,4,"#da195a")
};
function badge(id){
  const theme=themes.get(id), frame=medalFrames[Math.max(0,theme.tier)];
  const logo=legacyBadges[id]||`<g transform="scale(.64)">${motifs[theme.id]}</g>`;
  return paint('-2 -3 94 96','shop-badge shop-title-'+id,`<path d="M23 45 8 81 25 76 33 88 45 60 57 88 65 76 82 81 67 45Z" fill="@ribbon" stroke="${theme.ink}" stroke-width="3"/>
    <g transform="translate(45 37)">${frame}${circle(0,0,24,'@ribbon',cream,2)}${logo}</g>`,{ribbon:enamel(theme)});
}
function plate(id,name){
  return `<span class="shop-plate" style="--plate:${themes.get(id).light}">${badge(id)}${name}</span>`;
}
function nameplate(fallback){
  const [id,name,cost]=active('title');
  return cost?plate(id,name):fallback;
}
function equipment(){
  const gear=(key,label,draw)=>{
    const [id,name]=active(key);
    return api.btn('shop',`<small>${label} ${api.icon('right')}</small>${draw(id)}<b>${name}</b>`,'shop-gear-link',
      `data-section="${key}" aria-label="更换${label}，当前${name}"`);
  };
  return `<div class="shop-gear" role="group" aria-label="当前装备">
    ${gear('skin','猫咪装扮',cats.render)}${gear('fx','落槌',gavel)}${gear('title','称号',badge)}
  </div>`;
}
function ticket(){
  return paint('0 0 100 90','shop-ticket',`<g transform="rotate(-14 50 45)">
    <path d="M7 17H93V34Q75 45 93 56V73H7V56Q25 45 7 34Z" fill="@gold" stroke="#9d4c13" stroke-width="4"/>
    <path d="M19 24H83V32Q69 45 83 58V66H19V58Q33 45 19 32Z" stroke="#b65f1e" stroke-width="2" stroke-dasharray="4 4"/>
    <path d="M50 13Q62 24 73 24V43Q71 63 50 73Q29 63 27 43V24Q38 24 50 13Z" stroke="#fff2ab" stroke-width="4" fill="@shield"/>
    <path d="m39 42 8 8 15-18" stroke="#faffda" stroke-width="6"/>
    </g><g transform="translate(86 15)">${sparkle}</g>`,{shield:['#90ffe0','#18c9a7','#04798c']});
}
function button(action,id,label,cls,attr=''){
  return api.btn('',label,cls,`data-shop="${action}" data-id="${id}" ${attr}`);
}
function art(id){
  if(tab==='skin')return dress('<i class="sprite s0" aria-hidden="true"></i>',id);
  if(tab==='title')return badge(id);
  if(tab==='item')return ticket();
  return `<span class="shop-gavel shop-fx-${id}">${gavel(id)}</span>`;
}
function preview(id,label){
  const area='<span class="shop-display" aria-hidden="true">'+art(id)+'</span>';
  if(tab==='skin'||tab==='title')return button('inspect',id,area,'shop-inspect',`aria-label="放大查看${label}"`);
  if(tab!=='fx')return area;
  return button('preview',id,area+'<span>'+api.icon('sound')+' 试听</span>','shop-play',`aria-label="试听${label}"`);
}
const value = x=>api.coin+' '+api.n(x);
const rules = '抢拍前点选，没抢到不扣券。抢到后消耗 1 张，答错或超时退回买价。每件限用 1 张，每局可用多张。';
const heartIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C9 18 2 14 2 8.5 2 3 8 1 12 6 16 1 22 3 22 8.5 22 14 15 18 12 21Z"/></svg>';
function wish(id,name,detail=false){
  const saved=wishes().includes(id),label=saved?'已收藏':'收藏';
  return button('wish',id,heartIcon+(detail?label:''),'shop-wish',
    `aria-pressed="${saved}" aria-label="${saved?'取消收藏':'收藏'}${name}"`);
}
function card([id,name,cost,note,tier]){
  const item=tab==='item', equipped=!item&&active(tab)[0]===id, have=!item&&owned().includes(id);
  const pal=partner(id);
  const hint = equipped?'已装备':have?'换上':pal?pal.ready?'可领养':`${pal.done} / ${pal.goal} 关`:value(cost)+(item?' / 张':'');
  const action = button(have?'equip':pal?'inspect':'buy',id,hint,'shop-buy '+(equipped?'shop-on':have?'flat':pal?'shop-goal':'shop-cost'),
    `aria-label="${equipped?'已装备':have?'换上':pal?'查看':'兑换'}${name}${have||pal?'':'，'+cost+' 金币'}" ${equipped?'disabled':''}`);
  const caption=item?'持有 '+api.n(tickets())+' 张':note;
  const rarity=!item?`<small class="shop-rarity">${pal?.bookName||cats.levels[tier]}</small>`:'';
  const label=rarity+'<b>'+name+'</b>'+(rarity?'':'<small>'+caption+'</small>');
  const title=tab==='fx'?button('inspect',id,label+api.icon('right'),'shop-label',`aria-label="查看${name}详情"`):
    '<div class="shop-label">'+label+'</div>';
  return `<article class="shop-card ${equipped?'shop-active':''}" data-tier="${tier??''}">${preview(id,name)}
    ${item?'':wish(id,name)}${title}${action}</article>`;
}
function rowsForTab(){
  if(filter==='partners')return partners;
  const liked=wishes();
  return catalog[tab].filter(([id,,cost,,tier])=>{
    if(tier===-1)return false;
    if(filter==='wishes')return liked.includes(id);
    if(filter==='owned')return owned().includes(id);
    if(filter==='available')return cost>0&&cost<=balance()&&!owned().includes(id);
    return (filter==='all'||filter===String(tier))&&(cost>0||owned().includes(id));
  });
}
function tools(count){
  const total=Math.max(1,Math.ceil(count/pageSize));
  const [base,label]=catalog[tab].at(-1), selected=active(tab)[0]===base;
  const image=tab==='skin'?cats.render(base):art(base);
  const type=tab==='skin'?'装扮':sections[tab];
  const options=[['all','全部'+type],['owned','已拥有'],['wishes','已收藏'],['available','可兑换'],...cats.levels.map((name,i)=>[String(i),name])];
  const filters=options.map(([key,name])=>`<option value="${key}" ${filter===key?'selected':''}>${name}</option>`).join('');
  return `<div class="shop-tools">
    <select aria-label="筛选${type}" class="shop-filter">${filters}</select>
    ${button('equip',base,image+'初始','shop-reset',`aria-label="${selected?'已装备':'换回'}初始${type}${label}" ${selected?'disabled':''}`)}
    <div class="shop-pages">
      ${button('page','prev',api.icon('right'),'shop-prev','aria-label="上一页" '+(!page?'disabled':''))}
      <span aria-live="polite">${page+1} / ${total}</span>
      ${button('page','next',api.icon('right'),'shop-next','aria-label="下一页" '+(page+1>=total?'disabled':''))}
    </div>
  </div>`;
}
function partnerLink(){
  const pals=partners.map((_,i)=>companion(i));
  const count=pals.filter(p=>p.ready).length,have=pals.filter(p=>p.owned).length;
  const note=count?`${count} 只可领养`:have===pals.length?'已集齐':'每本过 3 关领一只';
  return button('partners','all',`<span class="shop-stack">${pals.slice(0,3).map(p=>cats.render(p.id)).join('')}</span>
    词书伙伴 <small>${have} / ${pals.length}</small><b>${note}</b>${api.icon('right')}`,'shop-partner-link'+(count?' ready':''));
}
function partnerList(){
  const selected=active('skin')[0];
  const tiles=partners.map(([id,name],book)=>{
    const pal=companion(book);
    const label=selected===id?'已装备':pal.owned?'换上':pal.ready?'可领养':pal.done+' / '+pal.goal+' 关';
    const dots=[1,2,3].map(n=>'<i class="'+(n<=pal.done?'filled':'')+'"></i>').join('');
    return button('inspect',id,`${cats.render(id)}<span><small>${pal.bookName}</small><b>${name}</b></span>
      <span class="shop-progress"><span aria-hidden="true">${dots}</span>${label}</span>${api.icon('right')}`,
      'shop-pal-row'+(pal.ready?' ready':'')+(selected===id?' wearing':''),`data-book="${book}"`);
  }).join('');
  return `<div class="shop-pal-list"><div>${button('tab','skin','返回猫咪','shop-back')}<b>词书伙伴</b>
    <span>${partners.filter(r=>owned().includes(r[0])).length} / 5</span></div>
    <p>每本词书通关前 3 关，就能免费领养一只。</p>${tiles}</div>`;
}
function lookArt(look){
  return `<span class="shop-look-art">${cats.render(look.skin)}${button('preview',look.fx,'<span class="shop-gavel">'+gavel(look.fx)+'</span>','shop-mini-play','aria-label="试听搭配落槌"')}${badge(look.title)}</span>`;
}
function lookDescription(look){
  return gearKeys.map(key=>catalog[key].find(row=>row[0]===look[key])[1]).join(' · ');
}
function outfitList(){
  const now=currentOutfit();
  const current=gearKeys.map(key=>{
    const [id,name]=active(key);
    const pic=key==='skin'?cats.render(id):key==='fx'?gavel(id):badge(id);
    return button('change',key,`${pic}<b>${name}</b>`, 'shop-change', `aria-label="更换${sections[key]}，当前${name}"`);
  }).join('');
  const sets=savedOutfits().map((look,i)=>{
    const index=String(i),same=sameLook(now,look),writing=pending==='replace'+index;
    const name='搭配 '+(i+1);
    if(!look)return button('store',index,`<span>＋</span>${name} · 保存当前装扮`,'shop-slot empty');
    const apply=button('apply',index,same?'已穿戴':'整套换上','shop-use',`aria-label="整套换上${name}" ${same?'disabled':''}`);
    const update=button('store',index,'替换','shop-alter',`aria-label="替换${name}"`);
    const ask=button('keep',index,'取消','shop-alter')+button('replace',index,'确认替换','shop-use');
    return `<div class="shop-slot ${same?'wearing':''}"><div>${lookArt(look)}
      <span><b>${name}</b><small>${lookDescription(look)}</small></span></div>
      <div>${writing?'<b>保存当前装扮？</b>'+ask:(same?'':update)+apply}</div></div>`;
  }).join('');
  return `<div class="shop-looks"><div class="shop-current">${current}</div>
    <p>点上方图标换装，再把喜欢的搭配存下来。</p>${sets}</div>`;
}
function shelves(){
  const item=tab==='item',rows=item?catalog[tab]:rowsForTab();
  page=Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1));
  const visible=rows.slice(page*pageSize,(page+1)*pageSize);
  const empty=filter==='wishes'?'点卡片上的爱心，就能在这里找到它。':filter==='available'?'暂无可兑换的'+sections[tab]+'，去闯关收集金币吧。':'还没有收集'+sections[tab]+'。';
  const grid=visible.length?`<div class="shop-grid shop-grid-${tab}" ${item?'':'data-swipe role="group" aria-label="左右滑动翻页"'}>${visible.map(card).join('')}</div>`:
    `<div class="shop-empty">${cats.render('base-skin')}${empty}${button('tab',tab,'浏览全部'+sections[tab],'flat')}</div>`;
  const count=catalog[tab].filter(([id,,,,tier])=>tier!==-1&&owned().includes(id)).length;
  const notes={skin:'点猫咪试穿',title:'点徽章试戴',fx:api.profile.sound===false?'音效已关闭':'点槌试听'};
  const hint=visible.length?`<span>${rows.length>pageSize?'左右滑动翻页 · ':''}${notes[tab]}</span>`:'';
  const status=item?rules:`${hint}已收集 ${count} / ${catalog[tab].length-1} · 已装备${active(tab)[1]}`;
  return `${tab==='skin'?partnerLink():''}${item?'':tools(rows.length)}
    ${grid}
    <p class="shop-note">${status}</p>
    ${tab==='fx'?button('preview','base-fx',art('base-fx')+' 试听初始木槌','shop-sample'):''}
    <p class="shop-foot">闯关赚金币，换装扮。金币不能充值或提现。</p>`;
}
function list(focus,replace=null){
  pending=replace===null?null:'replace'+replace;
  const nav=Object.entries(sections).map(([key,name])=>button('tab',key,
    '<svg viewBox="0 0 24 24" aria-hidden="true">'+tabIcons[key]+'</svg>'+name,'shop-tab',
    'aria-pressed="'+(tab===key)+'"')).join('');
  const body=tab==='outfits'?outfitList():filter==='partners'?partnerList():shelves();
  const content=api.modal('金库商店',`<div class="shop-view">
    <div class="shop-wallet"><span>可用金币 <b>${value(balance())}</b></span><span>${ticket()} 保价券 <b>${api.n(tickets())}</b></span></div>
    <nav class="shop-nav" aria-label="商品分类">${nav}</nav>${body}
  </div>`);
  bind(content);
  if(focus)content.scrollTop=scroll;
  const target=focus==='filter'?content.querySelector('.shop-filter'):focus&&(
    content.querySelector('button[data-id="'+focus+'"]:enabled:not([data-shop="preview"],[data-shop="inspect"],[data-shop="wish"])') ||
    content.querySelector('button[data-id="'+focus+'"][data-shop="inspect"]') ||
    content.querySelector('button[data-id="'+focus+'"][data-shop="preview"]'));
  (target||content.querySelector('.shop-tab[aria-pressed="true"]')).focus({preventScroll:true});
  return content;
}
function fitting(row){
  const [id,name,,,tier]=row,rows=rowsForTab(),at=rows.indexOf(row);
  const pal=partner(id);
  let image=tab==='fx'?preview(id,name):'<span class="shop-display" aria-hidden="true">'+art(id)+'</span>';
  if(tab==='skin'){
    const look={...currentOutfit(),skin:id,owned:[...owned(),id]};
    const body=cats.mascot?.(look);
    if(body)image=button('pet',id,body+'<small>摸摸我</small>','shop-pet',`aria-label="摸摸${name}"`);
  }
  const caption=tab==='title'?'<b class="shop-trial">'+wear('<i class="sprite s0" aria-hidden="true"></i>')+plate(id,name)+'</b>':'<b>'+name+'</b>';
  const parts=[pal?.bookName||cats.levels[tier],...row[3].split(' · ')];
  const description=parts.map((part,i)=>'<span>'+part+(i+1<parts.length?' ·':'')+'</span>').join(' ');
  const arrow=(key,label,disabled)=>button('turn',key,api.icon('right'),'shop-turn shop-'+key,
    `aria-label="${label}一款" ${disabled?'disabled':''}`);
  return `<div class="shop-fitting" data-swipe>
    ${arrow('prev','上',at<=0)}
    <div class="shop-focus" aria-live="polite" aria-atomic="true">
      ${image}${caption}
      <small class="shop-detail">${description}</small>
      ${rows.length>1?`<span class="shop-position">左右滑动 · ${at+1} / ${rows.length}</span>`:''}
    </div>
    ${arrow('next','下',at+1>=rows.length)}
  </div>`;
}
function confirm(row){
  const [id,name,cost]=row, item=tab==='item', left=balance()-cost,pal=partner(id);
  const have=!item&&owned().includes(id), equipped=have&&active(tab)[0]===id;
  pending=have||pal?null:id;
  const title=item?(left<0?'金币不足':'确认兑换'):({skin:pal?'词书伙伴':'猫咪试衣间',fx:'落槌试听',title:'称号试戴'})[tab];
  const details=have?`<div class="shop-ownership"><b>${equipped?'正在使用':'已拥有'}</b>随时可以免费换装</div>`:
    pal?`<div class="shop-ownership"><b>${pal.bookName} · 已过 ${pal.done} / ${pal.goal} 关</b>${pal.ready?'可以免费领养了！':'再过 '+(pal.goal-pal.done)+' 关，接我回家吧。'}</div>`:
    !item&&left<0?`<div class="shop-price"><b>${value(cost)}</b><span>金库有 ${api.n(balance())} 枚，还差 ${api.n(-left)} 枚</span></div>`:
    `<p class="shop-note">${item?rules:'永久拥有，兑换后立即装备。'}</p>
    <div class="shop-bill"><div>金库余额 <b>${value(balance())}</b></div>
    <div>本次使用 <b>${value(cost)}</b></div>
    <div>${left<0?'还差':'兑换后余额'} <b>${value(Math.abs(left))}</b></div></div>`;
  const action=have?button('equip',id,equipped?'已装备':'换上','gold',equipped?'disabled':''):
    pal?(pal.ready?button('claim',id,'领养并换上','gold'):''):left<0?'':button('confirm',id,'确认兑换','gold');
  const content=api.modal(title,`<div class="shop-view shop-pay">
    ${item?'<span class="shop-display" aria-hidden="true">'+art(id)+'</span><b>'+name+' × 1</b>':fitting(row)}
    ${details}
    <div class="shop-pay-actions">${button('cancel',id,'返回','flat')}${item?'':wish(id,name,true)}${action}</div></div>`);
  bind(content,row);
  content.querySelector('[data-shop="cancel"]').focus({preventScroll:true});
}
// The shop re-renders on release, before some touch browsers dispatch a
// compatibility click. Ignore that click even if it lands on the new view.
let dragged=false, wheelUntil=0;
function browse(content,detail){
  const view=content.querySelector('.shop-view');
  const surface=content.querySelector('[data-swipe]');
  const track=detail?content.querySelector('.shop-focus'):surface;
  const rows=rowsForTab();
  const index=detail?rows.indexOf(detail):page;
  const total=detail?rows.length:Math.ceil(rows.length/pageSize);
  const canMove=dir=>index+dir>=0&&index+dir<total;
  function move(dir){
    if(!canMove(dir)||!content.contains(view))return;
    if(detail){
      page=Math.floor((index+dir)/pageSize);
      confirm(rows[index+dir]);
    }else{
      page+=dir;
      scroll=content.scrollTop;
      list(dir>0?'next':'prev');
    }
    const selector=detail?'.shop-turn':'.shop-pages button';
    const target=content.querySelector(selector+(dir>0?'.shop-next':'.shop-prev')+':enabled')||
      content.querySelector(selector+':enabled');
    target?.focus({preventScroll:true});
    if(!reduced()){
      const fresh=content.querySelector(detail?'.shop-focus':'.shop-grid');
      fresh.animate?.([{transform:'translateX('+dir*38+'px)',opacity:.55},{transform:'none',opacity:1}],
        {duration:185,easing:'ease-out'});
    }
  }
  view.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing||event.target.closest('select'))return;
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();
    move(event.key==='ArrowLeft'?-1:1);
  });
  // A trackpad emits a train of wheel events including momentum, which
  // continues after replacing the grid. Commit once until the gesture rests.
  let distance=0,lastWheel=0;
  view.addEventListener('wheel',event=>{
    if(!surface||!detail&&!surface.contains(event.target)||event.ctrlKey||
        Math.abs(event.deltaX)<=1.5*Math.abs(event.deltaY))return;
    event.preventDefault();
    const now=performance.now(), quiet=170;
    if(now<wheelUntil){wheelUntil=now+quiet;return}
    if(now-lastWheel>quiet||distance*event.deltaX<0)distance=0;
    lastWheel=now;
    distance+=event.deltaX*(event.deltaMode===0?1:event.deltaMode===1?16:surface.clientWidth);
    if(Math.abs(distance)<44)return;
    wheelUntil=now+quiet;
    move(Math.sign(distance));
    distance=0;
  },{passive:false});
  let start;
  view.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    dragged=false;
    if(!surface||!detail&&!surface.contains(event.target))return;
    start={id:event.pointerId,x:event.clientX,y:event.clientY};
    // Capture on the original target to keep ordinary taps on the same button.
    if(event.pointerType==='mouse')event.target.setPointerCapture(start.id);
  });
  function update(event){
    if(!start||event.pointerId!==start.id)return;
    const x=event.clientX-start.x,y=event.clientY-start.y;
    if(!dragged){
      if(Math.max(Math.abs(x),Math.abs(y))<9)return;
      dragged=true;
      start.horizontal=Math.abs(x)>Math.abs(y)*1.35;
    }
    if(!start.horizontal)return;
    start.delta=x;
    if(!reduced()){
      const resistance=canMove(-Math.sign(x)) ? .48 : .13;
      track.style.transform='translateX('+Math.max(-64,Math.min(64,x*resistance))+'px)';
    }
  }
  function finish(event){
    if(!start||event.pointerId!==start.id)return;
    if(event.type==='pointerup')update(event);
    const x=start.delta||0;
    start=null;
    if(!x){track.style.transform='';return}
    const dir=-Math.sign(x);
    const transform=track.style.transform;
    track.style.transform='';
    if(event.type==='pointerup'&&canMove(dir)&&Math.abs(x)>=Math.min(52,surface.clientWidth*.14)){
      move(dir);
    }else if(transform&&!reduced()){
      track.animate?.([{transform},{transform:'none'}],{duration:150,easing:'ease-out'});
    }
  }
  view.addEventListener('pointermove',update);
  view.addEventListener('pointerup',finish);
  view.addEventListener('pointercancel',finish);
  view.addEventListener('lostpointercapture',finish);
  return move;
}
function handleOutfit(content,action,id){
  if(action==='change'&&gearKeys.includes(id))return open(id);
  if(action==='preview'&&catalog.fx.some(r=>r[0]===id))return previewGavel(content,id);
  if(!/^[012]$/.test(id))return;
  scroll=content.scrollTop;
  const outfits=savedOutfits(),look=outfits[id];
  if(action==='keep')return list(id);
  if(action==='apply'){
    if(!look||sameLook(look,currentOutfit()))return;
    const changed=look.fx!==active('fx')[0];
    if(!saveShop(look))return;
    const fresh=list(id);
    if(changed)previewGavel(fresh,look.fx);
    else if(api.profile.sound!==false)window.AuctionSound?.play('meow');
    return api.toast('已换上搭配 '+(+id+1));
  }
  if(action==='store'&&look)return list(id,id);
  if(action!=='store'&&(action!=='replace'||pending!=='replace'+id))return;
  outfits[id]=currentOutfit();
  if(!saveShop({outfits}))return;
  list(id);
  api.toast('已保存搭配 '+(+id+1));
}
function bind(content,detail){
  const move=tab!=='item'&&tab!=='outfits'&&(detail||filter!=='partners')&&browse(content,detail);
  content.querySelector('.shop-filter')?.addEventListener('change',event=>{
    filter=event.target.value;page=0;scroll=0;list('filter');
  });
  content.querySelector('.shop-view').addEventListener('click',event=>{
    if(move&&dragged&&event.detail){
      dragged=false;
      event.preventDefault();
      return;
    }
    const b=event.target.closest('[data-shop]');
    if(!b||b.disabled||!content.contains(b))return;
    const {shop:action,id}=b.dataset;
    if(action==='tab'){
      if(!Object.hasOwn(sections,id))return;
      tab=id;scroll=0;filter='all';page=0;return list(id);
    }
    if(action==='partners')return open('partners');
    if(tab==='outfits')return handleOutfit(content,action,id);
    if(action==='page'||action==='turn')return move&&move(id==='next'?1:-1);
    const row=catalog[tab].find(r=>r[0]===id);
    if(!row)return;
    if(action==='preview'&&tab==='fx'){
      previewGavel(content,id);
      if(api.profile.sound===false)return api.toast('音效已关闭，可在大厅右上角开启');
      return;
    }
    if(action==='pet'&&tab==='skin'){
      if(api.profile.sound!==false)window.AuctionSound?.play('meow');
      if(!reduced()){
        clearTimeout(b.cheerTimer);
        b.classList.remove('cheer');
        void b.offsetWidth;
        b.classList.add('cheer');
        b.cheerTimer=setTimeout(()=>b.classList.remove('cheer'),1060);
      }else api.toast(row[1]+'蹭了蹭你');
      return;
    }
    if(action==='cancel')return list(id);
    if(action==='buy'||action==='inspect'){
      scroll=content.scrollTop;
      return confirm(row);
    }
    if(action==='wish'&&choiceIds.has(id)){
      const liked=wishes(),remove=liked.includes(id);
      if(!saveShop({wishes:remove?liked.filter(v=>v!==id):[...liked,id]}))return;
      if(!detail)scroll=content.scrollTop;
      if(detail&&!(remove&&filter==='wishes'))confirm(row);
      else list(id);
      content.querySelector('[data-shop="wish"][data-id="'+id+'"]')?.focus({preventScroll:true});
      return;
    }
    if(!['confirm','equip','claim'].includes(action))return;
    const [,name,cost]=row,item=tab==='item',buying=action==='confirm',claim=action==='claim';
    if(buying){
      if(pending!==id||!cost||(!item&&owned().includes(id)))return;
      if(balance()<cost)return confirm(row);
      pending=null;
    }else if(claim){
      if(detail!==row||!partner(id)?.ready)return;
    }else{
      if(item||(row[4]!==-1&&!owned().includes(id)))return;
      if(!detail)scroll=content.scrollTop;
    }
    const changes=buying?{vault:balance()-cost}:{};
    if(item)changes.tickets=tickets()+1;
    else changes.shop={...api.profile.shop,owned:buying||claim?[...owned(),id]:owned(),[tab]:id};
    if(!commit(changes))return list(id);
    if(filter==='available'){
      filter='all';
      page=Math.floor(rowsForTab().indexOf(row)/pageSize);
    }
    const shop=list(id);
    if(tab==='fx')previewGavel(shop,id,id==='base-fx');
    else if(api.profile.sound!==false)window.AuctionSound?.play(buying||claim?'unlock':'meow');
    api.toast(item?'保价券 +1，现有 '+api.n(tickets())+' 张':claim?'「'+name+'」跟你回家啦':'已装备「'+name+'」');
  });
}
function open(section,book){
  const fromGear=gearKeys.includes(section);
  tab=fromGear||section==='outfits'?section:'skin';
  scroll=0;filter='all';page=0;
  if(section==='partners'){
    filter='partners';
    return companion(book)?confirm(partners[book]):list();
  }
  if(!fromGear)return list();
  const equipped=active(tab),custom=equipped[4]!==-1;
  if(custom)page=Math.floor(rowsForTab().indexOf(equipped)/pageSize);
  const content=list();
  const target=content.querySelector('.shop-active button:enabled')||content.querySelector('.shop-tab[aria-pressed="true"]');
  target.focus({preventScroll:true});
  content.querySelector(custom?'.shop-active':'.shop-reset')?.scrollIntoView?.({block:'nearest'});
}
window.AuctionShop={init,open,companion,wear,cat,title,nameplate,equipment,mallet,gavel:equippedGavel,gavelId:()=>api?active('fx')[0]:'base-fx',impact,strike};
})();
