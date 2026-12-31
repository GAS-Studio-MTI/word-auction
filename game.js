(() => {
'use strict';
const E = window.AuctionEngine, L = window.AuctionLibrary, S = window.AuctionSound, FX = window.AuctionFX;
const Shop = window.AuctionShop, C = window.AuctionCampaign;
const android=document.documentElement.dataset.platform==='android'?window.AuctionApp:null;
const webAudio=!!window.AUCTION_VOICES?.web&&!android;
function supportsVibration(){
  try{return android?android.canVibrate():navigator.maxTouchPoints>0&&typeof navigator.vibrate==='function'}
  catch{return false}
}
const canVibrate=supportsVibration();
let mapBook=0, mapRoom=-1, selection=null, selectedRoom=0, editingRoom=false, pendingCourse=null, pendingFilter;
const rooms = [
  {name:'普通场',mark:'♣',fee:0,mult:1},
  {name:'精英场',mark:'♦',fee:1000,mult:2},
  {name:'富豪场',mark:'♠',fee:5000,mult:3},
  {name:'传奇场',mark:'♛',fee:20000,mult:5}
];
const rescueNames = {recap:'关末补练',aid:'破产急救',work:'打工补给',pawn:'典当藏品'};
const $ = selector => document.querySelector(selector);
const root = $('#root'), panel = $('#panel'), content = $('#content'), toastBox = $('#toast');
const key = L.storagePrefix+'.v2.', decks = {3:'我的词库',4:'错词专场',5:'到期复习'};
const tiers = ['休闲','标准','高手','大师'];
const limits = [0,10,6,3];
const limitName = sec=>sec?sec+' 秒':'不限时';
const Levels=window.AuctionLevels, {thresholds,titles}=Levels;
const medal=window.AuctionBadges.render;
const venues = ['奶糖剧院','暮色夜市','翡翠大厅','云端城堡','星际会场','皇家剧院'];
const venuePrices = [0,60000,280000,980000,3600000,9990000];
const src = (d,b) => d===3 ? L.custom() : d===4 ? L.mistakes(30,b) : d===5 ? L.review(30,b) : [];
const hasPractice = (d,b) => d===4 ? L.summary(b).wrong : d===5 ? L.summary(b).due : d===3 && L.custom().length;
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = x => Number(x||0).toLocaleString('en-US');
const signed = x => (x>0?'+':'')+n(x);
const sprite = i => `<i class="sprite s${i}${i>=4?' sticker':''}" aria-hidden="true"></i>`;
const paw='<svg class="paw" viewBox="0 0 40 40" aria-hidden="true"><g fill="currentColor" stroke="none"><ellipse cx="6" cy="17" rx="4.8" ry="6.2" transform="rotate(-28 6 17)"/><ellipse cx="14" cy="9" rx="4.7" ry="6.4"/><ellipse cx="26" cy="9" rx="4.7" ry="6.4"/><ellipse cx="34" cy="17" rx="4.8" ry="6.2" transform="rotate(28 34 17)"/><path d="M20 17Q14 17 8 27Q3 38 15 36Q20 34 25 36Q37 38 32 27Q26 17 20 17Z"/></g></svg>';
const coin = '<i class="coin" aria-hidden="true">'+paw+'</i>';
const btn = (act,label,cls='flat',attr='') => `<button type="button" class="${cls}" data-act="${act}" ${attr}>${label}</button>`;
const ctl = (act,label,ico=act) => btn(act,icon(ico),'iconbtn',`title="${label}" aria-label="${label}"`);
const gold = 'gold wide';
let scene='home', g=null, clock=0, toastTimer, pendingDeck=0, pendingRoom=0, warned=false;
function read(k,fallback){
  try{return JSON.parse(localStorage.getItem(key+k))??fallback}catch{return fallback}
}
function persist(k,v){
  try{
    if(v==null) localStorage.removeItem(key+k);
    else localStorage.setItem(key+k,JSON.stringify(v));
    return true;
  }catch{
    if(!warned) toast('本机存储不可用，本次进度仅在此页保留。');
    warned=true;return false;
  }
}
const profile = Object.assign({size:20,speed:1,difficulty:1,limit:10,voice:'local',rate:1,sound:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,auto:true,softMode:false,autoRead:false,vault:0,room:0,tickets:0,best:0,combo:0,games:0,venue:0},read('profile',{}));
profile.vibration=profile.vibration!==false;
const J=window.AuctionJournal;
const challenges={classic:'经典',listen:'听音',context:'例句',mix:'混合'};
const descriptions={classic:'看词选义、看义选词，穿插盲盒与拼写鉴定。',listen:'听录音选中文。抢拍前可先试听，拍下自动播放。',context:'读例句，点出空白处的英文单词。没有合适例句时用经典题。',mix:'穿插听音、例句和经典题，盲盒与压轴照常出现。'};
J.restore(profile);
if(!Object.hasOwn(challenges,profile.challenge))profile.challenge='classic';
for(const k of ['fxVolume','voiceVolume'])if(!Number.isInteger(profile[k])||profile[k]<0||profile[k]>100)profile[k]=100;
function mixLevels(){S.levels(profile.fxVolume,profile.voiceVolume)}
mixLevels();
const today=()=>J.recent(profile,1)[0];
const focusBook=()=>pinnedBook()?.id??saved?.course?.book??bookmark()?.book??profile.book??0;
function studyRibbon(total=L.summary()){
  const d=today(),done=d.hit;
  const ring='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="17" pathLength="100" stroke-dasharray="'+Math.min(100,d.count/d.goal*100)+' 100"/></svg>';
  const flash='<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M16 2 5 16h7l-1 10 12-15h-8z"/></svg>';
  return '<div class="study-ribbon">'+
    btn('journal','<i>'+ring+paw+'</i><span>'+(done?'今日达标':'今日学词')+' <b>'+d.count+'/'+d.goal+'</b></span>','plan-link'+(done?' reached':''),'aria-label="学习手账，今天已学 '+d.count+' 词，目标 '+d.goal+' 词"')+
    (total.due?btn('todayReview',icon('restart')+'复习 '+n(total.due)+' 词','flash-link due'):btn('sprint',flash+'5 词快练','flash-link'))+'</div>';
}
function learned(item,ok,isReview){
  const complete=J.log(profile,item,ok,isReview);
  storePrefs();
  if(scene==='home')refreshCounts();
  if(complete)toast('今日 '+profile.daily.target+' 词达标，盖上一枚爪印！');
}
function journal(index=27){
  const rows=J.recent(profile),t=rows[27],pick=rows[index]||t;
  const week=rows.slice(-7),days=week.filter(d=>d.count).length,hits=rows.filter(d=>d.hit).length;
  const amount=week.reduce((s,d)=>s+d.count,0),total=L.summary();
  const date=pick===t?'今天':pick.month+' 月 '+pick.day+' 日';
  const row=arr=>arr.map(([v,label])=>'<div><b>'+v+'</b><small>'+label+'</small></div>').join('');
  const meters=[
    ['初次见面',total.owned,5,4,'收集','词'],['手感正好',profile.combo,5,7,'连击','次'],
    ['三颗星星',profile.stars.reduce((sum,book)=>sum+book.filter(v=>v===3).length,0),1,8,'三星','关'],
    ['猫咪同学',Math.max(...profile.stars.map(s=>s.length)),3,9,'同书过','关'],
    ['满满一页',total.owned,100,5,'收集','词'],['闪亮藏品',total.legendary,1,6,'传说','词']
  ];
  modal('学习手账',`<div class="notebook">
    <div class="diary-cover">${player(0,t.hit?'cheer':'')}<div><small>今天 · ${t.month} 月 ${t.day} 日</small><strong>${t.hit?'完成目标！':'已学 '+t.count+' 词'}</strong>
    <div class="paper-track"><i style="width:${Math.min(100,100*t.count/t.goal)}%"></i></div></div><b>${t.count} / ${t.goal}</b></div>
    <div class="diary-target"><b>每日目标</b>${J.goals.map(v=>btn('setGoal',v+' 词','',`aria-pressed="${profile.daily.target===v}" data-value="${v}"`)).join('')}</div>
    <div class="diary-run">${btn('sprint','5 词快练','flat')}${total.due?btn('todayReview','今日复习 · '+n(total.due),'gold'):btn('collection','我的藏品 · '+n(total.owned),'flat')}</div>
    <div class="diary-heading"><b>近 28 天 · 达标 ${hits} 天</b><small>近 7 天练了 ${days} 天 · ${amount} 词次</small></div>
    <div class="ink-grid">${rows.slice(0,7).map(d=>'<span>'+'日一二三四五六'[d.dow]+'</span>').join('')}
    ${rows.map((d,i)=>btn('day',(d.hit?paw:'')+'<b>'+d.day+'</b>',(d.hit?'stamp':d.count?'dab':''),`aria-label="${d.month} 月 ${d.day} 日，${d.count} 词" aria-pressed="${i===index}" data-value="${i}"`)).join('')}</div>
    <div class="day-summary" aria-live="polite"><strong>${date}</strong>${row([[pick.count,'单词'],[pick.attempts?Math.round(pick.right*100/pick.attempts)+'%':'—','答题正确率'],[pick.reviews,'复习作答']])}</div>
    <p class="diary-note">同一天同一拼写只算一词。爪印代表达标，数字可点开查看。手账从本版第一次作答起记录。</p>
    <div class="diary-heading"><b>猫爪纪念贴</b><small>${meters.filter(m=>m[1]>=m[2]).length} / ${meters.length} 张</small></div>
    <div class="diary-medals">${meters.map(([label,v,goal,sticker,verb,unit])=>`<div class="${v>=goal?'obtained':''}">${sprite(sticker)}<b>${label}</b><small>${verb} ${Math.min(v,goal)}/${goal} ${unit}</small></div>`).join('')}</div></div>`);
}
function dailyAction(i){
  const y=content.scrollTop;
  journal(i);content.scrollTop=y;
  content.querySelector('.ink-grid [aria-pressed=true]')?.focus({preventScroll:true});
}
function partnerLink(book){
  const info=Shop.companion?.(book);
  if(!info)return '';
  const state=info.owned?'去搭配':info.ready?'免费领养':'过第 3 关领养';
  return btn('partner',Shop.cat(1,info.id)+'<span><small>词书伙伴</small>'+esc(info.name)+'</span><b>'+state+'</b>'+icon('right'),'partner-link'+(info.ready?' ready':''),'data-value="'+book+'"');
}
function challengeBar(){
  return `<div class="challenge-choices" role="group" aria-label="闯关题型">${Object.entries(challenges).map(([key,v])=>btn('challenge',v,'',`aria-pressed="${key===profile.challenge}" data-mode="${key}"`)).join('')}</div><p class="mode-intro">${descriptions[profile.challenge]}</p>`;
}
function startButtons(isSame,current,replay,fee){
  return `<div class="send-off">${btn(isSame?'restart':'launch',(isSame?'重新开始':current?'另开一局':replay?'再练一次':'开始本关')+' · '+(fee?n(fee)+' 金币':rooms[selectedRoom].name),current?'flat wide':gold)}</div>`;
}
function roundErrors(){
  const words=new Set([...(g.learningErrors||[]),...g.history.filter(h=>h.type==='miss').map(h=>h.word)]);
  return g.items.filter(x=>words.has(x.word));
}
function roundRecap(){
  const wrong=roundErrors(),items=wrong.length?wrong:g.items;
  return btn('roundReview',sprite(wrong.length?5:4)+`<span><b>${wrong.length?'再练本局 '+wrong.length+' 个错词':'回看本局单词'}</b><small lang="en">${items.slice(0,3).map(x=>esc(x.word)).join(' · ')}${items.length>3?' …':''}</small></span>`+icon('right'),'round-recap');
}
// The replay is read-only. Never reveal an unsold word or reroll a question.
function tape(index){
  const rows=g.history,r=rows[index];
  if(!r||!Number.isInteger(index))return;
  const item=g.items.find(t=>r.book!=null?t.book===r.book&&t.idx===r.idx:t.word===r.word)||r;
  const state=x=>x.type==='win'?'拿下':x.type==='miss'?x.timeout?'超时':'答错':x.type==='pass'?'跳过':x.type==='rival'?'对手抢先':'流拍';
  const missed=roundErrors().some(x=>x.word===item.word);
  const remark=r.type==='win'?r.steal?'截胡成功':'拍下后答对':r.type==='miss'?r.timeout?'答题超时':'首答选错':r.id?E.people(g)[r.id]+' 拍下':'无人举牌';
  const line=item.example?'<p lang="en">'+esc(item.example)+'</p>':'';
  const prior=missed&&L.get(item).wrong;
  modal('本局足迹',`<section class="replay">
    <div class="replay-key"><b>${gameLabel(g)}</b><span>已揭晓 ${rows.length} 件</span></div>
    <div class="tape-grid">${rows.map((x,i)=>btn('tape',i+1,'replay-'+x.type,`aria-pressed="${i===index}" aria-label="第 ${i+1} 件，${state(x)}" data-value="${i}"`)).join('')}</div>
    <div class="tape-legend"><span>拿下 ${g.wins}</span><span>失误 ${g.misses}</span><span>未出手 ${rows.length-g.wins-g.misses}</span></div>
    <div class="replay-slip" aria-live="polite">
      <div class="replay-key"><span>第 ${index+1} 件 · ${remark}</span><b>${coin} ${signed(r.amount)}</b></div>
      ${wordTitle(item)}<strong>${esc(item.meaning)}</strong>${extraGloss(item)}${line}
      ${missed?'<div class="tape-miss">'+(prior?'已记入错词本':'这次练过的错词')+'</div>':''}
    </div>
    <div class="diary-run">${btn('tape',icon('left')+'上一词','flat',`data-value="${index-1}" ${index?'':'disabled'}`)}
      ${btn('tape','下一词'+icon('right'),'flat',`data-value="${index+1}" ${index+1>=rows.length?'disabled':''}`)}</div>
    ${scene==='result'?roundRecap():btn('pause','返回暂停菜单','gold wide')}
    </section>`);
}
function scouting(){
  return '<div class="opponents">'+[1,2,3].map(i=>{
    const past=g.history.filter(row=>row.id===i&&row.price);
    const tip=past.length?'已拍 '+past.length+' 件 · 均价 '+Math.round(past.reduce((a,r)=>a+r.price,0)/past.length):'还未拍下';
    return '<span>'+player(i)+'<b>'+E.npc(g,i).name+'</b>'+E.npc(g,i).trait+'<small>'+tip+'</small></span>';
  }).join('')+'</div>';
}
function contextCard(item){
  const [start,end]=J.gap(item);
  return '<div class="sentence-card" lang="en">'+esc(start)+'<span aria-label="空白处">____</span>'+esc(end)+'</div>';
}
const hearingCard=(preview=false)=>`<button type="button" data-act="ear" class="ear" aria-label="${preview?'试听单词':'重听单词'}">${icon('sound')}<i></i><i></i><i></i><i></i><i></i><i></i><b>${preview?'试听单词':'再听一次'}</b></button>`;
// Freeze the quiz clock only while the first recording is starting. Replays
// never reset it. Keep a visible prompt if a browser refuses to play audio.
let hearing=null,hearingTimer,readTimer;
function clearSpeech(){
  clearTimeout(readTimer);clearTimeout(hearingTimer);hearing=null;S.stop();
}
function hear(initial=false){
  if(scene!=='play'||panel.open||!$('.ear'))return;
  const node=$('.ear'),item=g.lot.item,quiz=g.phase==='quiz';
  function ready(){
    if(hearing===node){hearing=null;clearTimeout(hearingTimer);clock=performance.now();wake()}
  }
  function fallback(){
    if(!node.isConnected)return;
    ready();S.stop();
    node.outerHTML=wordTitle(item);
    if(quiz)$('.ticket .hint').textContent='本题改看单词，选中文释义';
    else toast('未能播放，已显示单词');
  }
  if(!profile.voiceVolume)return fallback();
  if(initial&&quiz){hearing=node;hearingTimer=setTimeout(fallback,2200)}
  if(!S.speak(item.word,fallback,'local',profile.rate,item.book,ready))fallback();
}
function playReading(phase){
  if(panel.open||document.hidden)return;
  if(phase==='quiz'&&$('.ear')){hear(true);return}
  if(!profile.autoRead||phase!=='feedback'||!profile.voiceVolume)return;
  const item=g.rescue?.q.item||g.q?.item||g.lot.item,card=$('.feedback');
  if(!S.hasClip(item.word,item.book))return;
  readTimer=setTimeout(()=>{
    if(!panel.open&&!document.hidden&&card?.isConnected)S.speak(item.word,undefined,'local',profile.rate,item.book);
  },320);
}
function volumes(){
  return '<div class="mix-controls">'+[['fxVolume','游戏音效'],['voiceVolume','单词读音']].map(([k,title])=>`<label>${title}<input type="range" min="0" max="100" step="5" value="${profile[k]}" data-volume="${k}" aria-label="${title}音量"><output>${profile[k]}%</output></label>`).join('')+'</div>';
}

// Only newly judged answers produce a pulse. Repainting a saved win or
// crediting a guaranteed payout at the end of a rescue must stay silent.
function correctPulse(){
  if(!profile.vibration||!canVibrate||document.hidden)return;
  try{
    if(android)android.correct();
    else navigator.vibrate(35);
  }catch{/* System vibration policy must never interrupt grading. */}
}
if(!Number.isSafeInteger(profile.vault)||profile.vault<0)profile.vault=0;
if(!Number.isSafeInteger(profile.tickets)||profile.tickets<0)profile.tickets=0;
if(!Number.isSafeInteger(profile.earned)||profile.earned<profile.vault)profile.earned=profile.vault;
if(!Number.isInteger(profile.room)||!rooms[profile.room])profile.room=0;
if(![0,1,2,3].includes(profile.difficulty))profile.difficulty=2;
if(!limits.includes(profile.limit))profile.limit=6;
if(![.8,1,1.15].includes(profile.rate))profile.rate=1;
const migrateVoice=profile.voice!=='local';
profile.voice='local';
C.restore(profile);
if(![.7,1,1.5].includes(profile.speed))profile.speed=1;
const rules=(room=scene==='play'?g.room:profile.room)=>C.rules(profile,room);
const paceText=i=>(E.roomPace[i].interval/1000).toFixed(2)+' 秒/档';
const roomText=i=>i?tiers[i]+(i<3?'起':'')+' · '+(i===3?'':'≤')+limits[i]+' 秒 · '+(E.roomPace[i]?paceText(i):'标准或快速'):'难度和时间自选';
const matchText=i=>tiers[rules(i).difficulty]+' · '+limitName(rules(i).limit);
const label=(d,c,b)=>c?C.books[c.book].name+' · 第 '+(c.stage+1)+' 关':(b==='custom'?'自定义':C.books[b]?.name||'')+(decks[d]||'旧版存档');
const gameLabel=game=>label(game.deck,game.course,game.filter);
const practice=(d,c)=>c?c.stage<profile.stars[c.book].length:d>=3;
const storePrefs = ()=>persist('profile',profile);
const level = ()=>Levels.current(profile.earned);
// Existing players retain every backdrop earned under the old level rules.
const ownsVenue=i=>profile.venues.includes(i);
if(!Array.isArray(profile.venues)){
  profile.venues=venues.map((_,i)=>i).filter(i=>i<level()||profile.venue===i);
  storePrefs();
}else if(migrateVoice)storePrefs();
if(!venues[profile.venue]||!ownsVenue(profile.venue))profile.venue=0;
let saved = read('save',null);
if(!saved?.lot || (saved.id&&saved.id===profile.settled) || !saved.items?.[saved.index] || !['bid','quiz','offer','feedback'].includes(saved.phase)) saved=null;
else {
  if(saved.limit===undefined)saved.limit=profile.limit;
  E.upgrade(saved);
  if(!Number.isInteger(saved.room)||!rooms[saved.room])saved.room=0;
  saved.id ||= uniqueGameId();
  const floor=C.rules(saved,saved.room);
  C.noteRules(saved);
  saved.difficulty=floor.difficulty;
  if(floor.limit!==saved.limit){
    if(saved.phase==='quiz')saved.remaining=saved.limit?Math.min(saved.remaining,floor.limit*1000):floor.limit*1000;
    saved.limit=floor.limit;
  }
  if(saved.course&&!C.accessible(profile,saved.course.book,saved.course.stage))saved=null;
}
function uniqueGameId(){
  return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}
// Write the game before charging anything. If the wallet cannot be written,
// restore the prior save so the player can still resume it.
function commitCharge(game,changes){
  const before=read('save',null);
  if(!persist('save',game))return false;
  if(!persist('profile',{...profile,...changes})){
    persist('save',before);
    return false;
  }
  Object.assign(profile,changes);
  return true;
}
function checkpoint(){
  if(window.AuctionBackup?.reloading||scene!=='play') return;
  saved=g;
  persist('save',g);
}
function toast(t){
  (panel.open?panel:document.body).appendChild(toastBox);
  toastBox.textContent=t; toastBox.classList.add('visible'); clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toastBox.classList.remove('visible'),2400);
}
function speak(word,book){
  clearTimeout(readTimer);
  if(!profile.voiceVolume)return toast('单词读音音量为零，可在设置里调高');
  const fail=()=>toast(webAudio?'录音没加载成功，检查网络后再试试':'离线读音播放失败，请重新打开完整版');
  if(!S.speak(word,fail,profile.voice,profile.rate,book))toast('词库暂未收录这个词的读音');
}
function modal(title,html){
  if(!panel.open)checkpoint();
  clearSpeech();
  $('#panelHeading').textContent=title;
  content.innerHTML=html;
  if(!panel.open) panel.showModal();
  content.scrollTop=0;
  return content;
}
function close(){
  editingRoom=false;
  clearSpeech();
  if(panel.open)panel.close();
  if(scene==='play'&&g?.phase==='quiz'&&$('.ear'))hear(false);
  wake();
  clock=performance.now();
}
function stage(){
  document.body.className='venue-'+profile.venue+' '+scene+(scene==='play'&&g?.rally?' rally':'');
  document.documentElement.classList.toggle('still',!profile.motion);
  document.documentElement.classList.toggle('focus-play',!!profile.softMode);
  AuctionAtmosphere.mount($('#venue'),profile.venue);
}
function soundButton(){return ctl('sound',profile.sound?'关闭音效':'开启音效',profile.sound?'sound':'mute')}
const player = (i,reaction)=>i?Shop.cat(i,E.npc(g,i).skin,reaction):Shop.wear(sprite(0),reaction);
function profileLabel(){
  const lv=level(), title=titles[lv-1];
  const plate=Shop.nameplate(`<span class="shop-plate">${medal(lv)}${title}</span>`);
  return btn('career',`${player(0)}<span><b>${plate}</b><small>Lv.${lv} · ${venues[profile.venue]}</small></span>`,'profile');
}
function streakBadge(){
  const bonus=Math.round(100*E.bonus(g.combo));
  const label=g.combo+' 连击'+(bonus?'，加成 '+bonus+'%':'');
  return `<div class="streak ${g.combo?'lit':''}${g.combo>=10?' gilded':''}" data-bonus="${bonus}" role="img" aria-label="${label}" title="${label}">
    ${streakPaw}<b>${g.combo}</b><span>连击</span></div>`;
}
function header(play=false){
  const left = play
    ? `<div class="turn"><b><span class="prefix">第 </span>${g.index+1} <small>/ ${g.items.length}<span class="unit"> 件</span></small></b><div class="meter"><i style="width:${100*(g.index+1)/g.items.length}%"></i></div></div>
       ${streakBadge()}`
    : profileLabel();
  return `<header class="topbar">${left}
    ${play?`<div class="wallet" title="本局可用金币">${coin}<strong>${n(g.cash[0])}</strong></div>`:
      btn('shop',`${coin}<strong>${n(profile.vault)}</strong><span>金库</span>`,'wallet vault'+(profile.vault>=1e6?' large':''),'title="打开金库商店"')}
    ${soundButton()}${ctl('help','玩法指南')}${play?ctl('pause','暂停'):ctl('options','游戏设置','gear')}</header>`;
}
// A lobby selection changes the shortcut, never the saved auction.
const pinnedBook=()=>Number.isInteger(profile.homeBook)?C.books[profile.homeBook]:null;
function bookmark(){
  const pinned=pinnedBook();
  if(pinned){
    const book=pinned.id,done=profile.stars[book].length,complete=done===pinned.stages;
    const target=Math.min(done,pinned.stages-1);
    return {book,done,target,stage:Math.max(0,done-1),room:profile.room,complete,pass:true};
  }
  const last=profile.lastCourse;
  const valid=last&&typeof last.pass==='boolean'&&C.accessible(profile,last.book,last.stage);
  const book=valid?last.book:profile.book;
  if(!Number.isInteger(book)||!C.books[book])return null;
  const done=profile.stars[book].length;
  if(!valid&&!done&&!profile.games)return null;
  const stage=valid?last.stage:Math.max(0,done-1),pass=valid?last.pass:done>0;
  const room=valid&&Number.isInteger(last.room)&&rooms[last.room]?last.room:profile.room;
  const complete=done===C.books[book].stages;
  const target=pass&&!complete?done:stage;
  return {book,stage,pass,room,target,complete,done};
}
function continueCourse(replay){
  if(saved&&!pinnedBook())return resume();
  const link=bookmark();
  if(!link)return shelf();
  const {book,room,done}=link,stage=replay?link.stage:link.target;
  mapBook=book;mapRoom=-1;
  return levelCard(book,stage,stage<done||rooms[room].fee<=profile.vault?room:0);
}
function home(){
  clearSpeech();
  g=null; scene='home'; stage();
  const pinned=pinnedBook(),live=saved&&!pinned,link=!live&&bookmark(),book=link&&C.books[link.book];
  const total=L.summary();
  const headline=live?gameLabel(saved):link?book.name+' · 第 '+(link.target+1)+' 关':'词书闯关';
  const caption=live?rooms[saved.room].name+' · '+(saved.rescue?rescueNames[saved.rescue.type]:(saved.index+1)+' / '+saved.items.length+' 件'):
    link?(!link.pass?'上次未通过 · ':link.complete?'全书通关 · ':'')+'已通过 '+link.done+' / '+book.stages+' 关':'四级 · 六级 · 专四 · 专八 · 雅思';
  const primary=live?'继续竞拍':!link?'开始竞拍':link.complete?'再练本关':pinned?'第 '+(link.target+1)+' 关':!link.pass?'重试本关':'继续闯关';
  const replay=!saved&&link&&link.target!==link.stage;
  root.innerHTML=header()+`<section class="lobby">
    <div class="marquee"><div class="hero"><div class="glints" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      ${btn('meow',window.AuctionCats.mascot(profile.shop),'cast','aria-label="摸摸猫咪拍卖师"')}<h1 aria-label="单词拍卖行">${AuctionSigns.render(profile.venue)}</h1></div></div>
    <div class="launch route-card">
      ${btn('switchBook',sprite(9)+`<span>${headline}<small>${caption}</small></span>`,'book-go',`title="切换词书" aria-haspopup="dialog" aria-label="切换词书，${headline}，${caption}"`)}
      <div class="launch-actions">
        ${btn(live?'resume':link?'continueCourse':'books',Shop.gavel(hammer)+'<span>'+primary+'</span>'+icon('right'),'gold big')}
        ${saved||link?`<div class="lobby-links">
          ${saved&&pinned?btn('resume',icon('play')+'继续'+(C.books[saved.course?.book]?.name||'上局'),'new-game'):''}
          ${replay?btn('replayCourse',icon('restart')+'重玩第 '+(link.stage+1)+' 关','new-game'):''}
          ${pinned?btn('homeMap',icon('book')+'关卡地图','new-game','data-value="'+pinned.id+'"'):btn('books',icon('book')+(saved?'另开一局':'选择词书'),'new-game')}
        </div>`:''}
      </div>
      ${studyRibbon(total)}
    </div>
    <nav class="dock" aria-label="大厅">
    ${[['collection','藏品馆',total.due],['mistakes','错词本',total.wrong],['import','我的词库',0],['wardrobe','猫猫衣橱',0],['career','成就馆',0]].map(([a,t,c],i)=>btn(a,sprite(i+4)+`<span>${t}</span>`+(c?`<b>${c}</b>`:''),'dock-item')).join('')}
    </nav></section>`;
  window.scrollTo(0,0);
}
function steps(at){
  return '<div class="route-steps">'+['选词书','选关卡','选拍卖场'].map((label,i)=>
    `<span ${i+1===at?'aria-current="step"':''}><i>${at>i+1?'✓':i+1}</i>${label}</span>`).join(icon('right'))+'</div>';
}
function shopCommit(){
  if(!storePrefs())return false;
  if(scene==='home')home();
  else if(scene==='result'){
    $('.topbar').outerHTML=header();
    $('.rank-row.me .sprite').outerHTML=player(0);
  }
}
function roomOptions(replay,record,paidRoom){
  return `<div class="room-info"><b>选择拍卖场</b>${replay?'<small class="score-count">已满星 '+record.scores.filter(k=>k===3).length+' / 4 场</small>':''}<span>${coin} ${n(profile.vault)}</span></div>
    <div class="room-list">${rooms.map(({name,mark,fee,mult},i)=>{
      const admitted=i===paidRoom,lack=replay||admitted?0:fee-profile.vault,k=record.scores[i];
      const badge=replay?k?starMarks(k):'未挑战':'×'+mult;
      const requirement=admitted?'已入场 · 重开免费':replay?'免费重练':fee?n(fee)+' 金币':'免费入场';
      const pace=['难度和时间自选','标准起 · ≤10 秒','高手起 · ≤6 秒','大师 · 3 秒'][i];
      const detail=name+'，'+requirement+'，'+roomText(i)+(lack>0?'，还差 '+n(lack)+' 金币':'')+(replay?'，已得 '+k+' 星':'，奖励 '+mult+' 倍');
      return btn('stageRoom',`<span class="tier-heading"><i aria-hidden="true">${mark}</i><b>${name}</b><strong>${badge}</strong></span>
        <small>${pace}</small><small>${requirement}${lack>0?'　差 '+n(lack):''}</small>`,
        'choice tier-'+i,`aria-label="${detail}" data-value="${i}" data-stars="${k}" aria-pressed="${i===selectedRoom}" ${lack>0?'disabled':''}`);
    }).join('')}</div>`;
}
function about(){
  const label=android?'安卓离线版':webAudio?'网页版':'离线版';
  const source=webAudio && /^https?:$/.test(location.protocol)
    ? '<a class="open-download" href="./source.zip" download="word-auction-source.zip">下载本版完整源码 · ZIP</a>'
    : '<p>同一分享文件夹里有《完整源码》压缩包，包含游戏代码、词书、图像、录音和构建方法。</p>';
  const copyright=window.AuctionLegal||'许可全文见源码中的 LICENSE 和 NOTICE.md。';
  modal('关于单词拍卖行',`<div class="about-game">
    <div class="open-hero"><i aria-hidden="true">${window.AuctionCats.study()}</i><div><b>单词拍卖行</b><small>免费开源版 · ${label} 2.1.0</small></div></div>
    <h3>和猫猫一起背单词</h3>
    <p>五本词书共 30,560 条，所有玩法免费。英语读音由 AI 合成。每局先领 10,000 枚虚拟金币，答对赚到的金币能换小猫的新衣服。金币不能充值或提现。</p>
    <h3>进度保存在本机</h3>
    <p>${android?'卸载或清除应用数据可能丢失进度。':'尽量用同一浏览器打开，清除网站数据可能丢失进度。'}设备、浏览器和安装包之间不自动同步。</p>
    <p>从 1.0 版原地更新后，可以继续之前的关卡、错词复习和未完成的对局。</p>
    <h3>源码与许可</h3>
    <p>© 2026 单词拍卖行贡献者。游戏代码按 GNU GPL 第 3 版授权，可按许可修改和再分发，不提供担保。</p>
    ${source}
    <details><summary>查看许可全文与第三方声明</summary><pre tabindex="0">${esc(copyright)}</pre></details>
    ${btn('options','返回设置',gold)}
  </div>`);
}
function options(keepScroll=false){
  const y=keepScroll?content.scrollTop:0;
  const current=scene==='play'?g.room:editingRoom?selectedRoom:0, effective={...profile,...rules(current)};
  const pace=E.roomPace[current];
  const group=(act,values,format)=>`<div class="chips">${values.map(v=>{
    const locked=(act==='speed'&&pace)||(['difficulty','limit','speed'].includes(act)&&C.rules({...profile,[act]:v},current)[act]!==v);
    return btn(act,format(v),'choice',`data-value="${v}" aria-pressed="${effective[act]===v}" ${locked?'disabled':''}`);
  }).join('')}</div>`;
  const voices=S.packs();
  const desc=voices.rows?`五本词书共 ${n(voices.rows)} 条，${webAudio?'点喇叭时联网加载录音':'全部支持离线听读'}。读音由 AI 合成。`
    :'请打开「单词拍卖行.html」使用完整离线语音包。';
  modal('游戏设置',`<div class="settings">
    ${current?`<div class="rule-note">${rooms[current].name} · ${roomText(current)}<br>灰色选项在本场锁定，回到普通场可自由调整。</div>`:''}
    <button class="open-info" data-act="about" type="button">
      <i aria-hidden="true">${paw}</i><span><b>免费开源版</b><small>不设充值 · 查看源码与许可</small></span>${icon('right')}</button>
    ${scene==='home'?btn('backup',sprite(6)+'<span><b>存档与换机</b><small>保存一份备份 · 从文件恢复</small></span>'+icon('right'),'archive-row'):''}
    <h3>人机难度</h3>
    ${group('difficulty',[0,1,2,3],v=>tiers[v])}
    <h3>每题限时</h3>
    ${group('limit',limits,limitName)}
    <h3>降价速度</h3>
    ${group('speed',[1.5,1,.7],v=>({'1.5':'从容','1':'标准','0.7':pace?.name||'快速'})[v])}
    ${pace?`<p>本场锁定${pace.name}，每档降 100。除首件外，猫咪可能直接出价 900。你常抢高价，它们也会跟着抢。</p>`:''}
    <h3 class="speech-row">${webAudio?'单词朗读':'离线朗读'} ${btn('listenSample',icon('sound')+' 试听 share','sample',S.hasClip('share')?'':'disabled')}</h3>
    <p>${desc}</p>
    ${volumes()}
    <div class="voice-speed"><b>语速</b>${group('rate',[.8,1,1.15],v=>v+'×')}</div>
    ${voices.rows?voiceExamples():''}
    <details class="voice-help"><summary>怎么听单词发音？</summary><p>在本关预习、竞拍、答题和藏品详情里，点单词旁的喇叭就能反复听。想听慢一点，选 0.8×。关闭游戏音效后仍能听读。自定义单词也能匹配词库录音，未收录的词会显示「暂无录音」。</p></details>
    <h3>练习局拍品数</h3>${group('size',[5,10,20,30],v=>v+' 件')}<p>仅用于我的词库、错词与到期复习，词数不足时按实际数量开拍。</p>
    ${[['autoRead','答后朗读','显示答案时，自动读一遍单词。'],['softMode','专注模式','简化对局背景与观众席，保留竞拍提醒。'],['auto','答对后自动继续','停留 3 秒，答错后等你复习。'],['motion','动态特效','金币、连击与落槌动画'],['sound','游戏音效','关闭后仍可单独听发音。'],
      ['vibration','答对震动',canVibrate?'每答对一题，轻震一下。':android?'当前设备暂不支持震动。':'当前浏览器暂不支持震动。',!canVibrate]].map(([k,title,hint,disabled])=>
      btn('toggle',`<span><b>${title}</b><small>${hint}</small></span><i></i>`,'toggle',`aria-pressed="${!disabled&&profile[k]}" data-key="${k}" ${disabled?'disabled':''}`)).join('')}
    ${btn('help','拍卖指南 '+icon('right'),'flat wide mobile-guide')}${editingRoom?btn('backToRoom','返回选场',gold):btn('close','完成',gold)}</div>`);
  content.scrollTop=y;
}
function career(){
  const s=L.summary(), {lv,remaining,percent}=Levels.progress(profile.earned);
  const goal=remaining?`距 Lv.${lv+1} 还差 ${n(remaining)} 金币`:'已满级 · 30 枚徽章全部收齐';
  modal('成就馆',`<div class="career-card badge-set-${Math.floor((lv-1)/5)}">
    ${medal(lv)}
    <div><h2>Lv.${lv} ${titles[lv-1]}</h2>
      <span>累计入库 ${coin} ${n(profile.earned)}</span>
    </div>
    ${btn('badges','徽章册'+icon('right'),'album-link','aria-label="查看全部等级徽章"')}
    <div class="career-track" role="progressbar" aria-label="藏家等级进度" aria-valuenow="${percent}" aria-valuetext="${goal}"><i style="width:${percent}%"></i></div>
    <div class="career-goal"><b>${goal}</b><small>${lv} / ${thresholds.length}</small></div>
    </div>
    <div class="stats">${[[profile.games,'完成场次'],[profile.best,'单局最佳奖励'],[profile.combo,'最高连击'],[s.legendary,'传说藏品']].map(([v,t])=>`<div><b>${n(v)}</b><small>${t}</small></div>`).join('')}</div>
    ${btn('journal',paw+' 学习手账 · 今日 '+today().count+' 词'+icon('right'),'flat wide')}
    ${Shop.equipment()}
    <h3>会场背景 · ${profile.venues.length} / ${venues.length}</h3><div class="venues">${venues.map((v,i)=>{
      const status=profile.venue===i?'使用中':ownsVenue(i)?'已拥有':'预览';
      const price=i?coin+' '+n(venuePrices[i]):'初始';
      return btn('venue',`<i class="venue-${i}">${AuctionSigns.render(i,'v'+i)}</i><b>${v}</b><small>${status} · ${price}</small>`,'choice',`data-value="${i}" aria-pressed="${profile.venue===i}"`);
    }).join('')}</div>`);
}
function badgeInfo(v){
  const group=Math.floor((v-1)/5), need=thresholds[v-1], unlocked=v<=level();
  const status=v===level()?'当前等级':unlocked?'已点亮':'还差 '+n(need-profile.earned)+' 金币';
  return `<div class="badge-feature badge-set-${group}" aria-live="polite">
    ${medal(v)}<div><small>${venues[group]}</small><h2>Lv.${v} ${titles[v-1]}</h2>
      <p>点亮门槛 ${coin} ${n(need)}</p><b>${status}</b></div></div>`;
}
function badgeAlbum(){
  const lv=level();
  const badges=titles.map((name,i)=>{
    const v=i+1, status=v===lv?'当前等级':v<lv?'已点亮':'未点亮';
    return btn('badge',medal(v)+`<span>Lv.${v}</span>`,'album-cell badge-set-'+Math.floor(i/5)+(v>lv?' waiting':''),
      `data-value="${v}" aria-label="Lv.${v} ${name}，${status}" aria-pressed="${v===lv}" ${v===lv?'aria-current="true"':''}`);
  }).join('');
  modal('藏家徽章册',`<div class="badge-album">
    <div class="album-nav">${btn('career',icon('left')+'成就馆','album-link')}<b>已点亮 ${lv} / ${thresholds.length}</b></div>
    ${badgeInfo(lv)}
    <div class="album-cells" role="group" aria-label="等级徽章">${badges}</div>
  </div>`);
  content.querySelector('[aria-current=true]').scrollIntoView({block:'nearest'});
}
function previewBadge(button,v){
  if(!Number.isInteger(v)||!titles[v-1]||!button.closest('.album-cells'))return;
  const cells=button.parentElement;
  cells.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
  button.setAttribute('aria-pressed','true');
  content.querySelector('.badge-feature').outerHTML=badgeInfo(v);
}
function venue(i,buy=false){
  if(!venues[i])return;
  const price=ownsVenue(i)?0:venuePrices[i],left=profile.vault-price;
  if(price&&(!buy||left<0)){
    return modal(venues[i],`<div class="venues venue-preview"><i class="venue-${i}">${AuctionAtmosphere.art(i)}${AuctionSigns.render(i,'preview')}</i></div>
      <div class="payment"><p>会场与专属标题 <b>${coin} ${n(price)}</b></p><p>金库余额 <b>${n(profile.vault)}</b></p>
      <p>${left<0?'还差':'兑换后剩余'} <b>${n(Math.abs(left))}</b></p></div>
      ${left<0?'<p class="subtle">首通新关卡可以赚取金币。</p>':btn('buyVenue','兑换并使用',gold,'data-value="'+i+'"')}
      ${btn('career','返回成就馆','flat wide')}`);
  }
  const changes={venue:i,vault:left,venues:price?[...profile.venues,i]:profile.venues};
  if(!persist('profile',{...profile,...changes}))return toast('保存失败，没有扣款');
  Object.assign(profile,changes);close();
  if(scene==='home')home();
  else{stage();$('.topbar').outerHTML=header()}
  toast('已启用'+venues[i]);
}
function help(){
  const rule=(art,title,body)=>`<details><summary>${art}<strong>${title}</strong>${icon('right')}</summary>
    <div class="guide-notes">${body}</div></details>`;
  // The lobby or the live lot may already contain the classic hammer's gradients.
  const gavel=Shop.gavel(hammer.replace(/oak|brass/g,id=>'guide-'+id));
  const guide=modal('拍卖指南',`<div class="guide">
    <section class="guide-demo" aria-label="抢拍示例">
      <div class="guide-welcome">
        <div class="guide-host">${player(0)}</div>
        <div><strong>跟我拍一件吧！</strong>
          <div>选词书 ${icon('right')} 选关卡 ${icon('right')} 选拍卖场</div></div>
        ${paw}
      </div>
      <ol>
        <li><b>看拍品</b><div class="guide-lot"><strong lang="en">apple</strong><span>估值 ${coin} 1,000</span></div></li>
        <li><b>等降价</b><div class="guide-bid">900 ${icon('right')} <button type="button">${gavel} 抢拍 400</button> ${icon('right')} 100</div>
          <small>越晚抢越便宜，也越容易被对手抢走。</small></li>
        <li><b>点答案</b><div class="guide-picks" role="group" aria-label="apple 的意思是">
          ${['樱桃','苹果','草莓'].map(t=>`<button type="button" aria-pressed="false">${t}</button>`).join('')}
        </div></li>
      </ol>
      <div class="guide-example" role="status"><span>示例不计分</span>答对 <b>+600</b>　答错 <em>−400</em></div>
    </section>
    <div class="guide-rules">
    ${rule(sprite(9),'听音、例句和快练怎么玩？',`
      <p>选好关卡，在场次上方切换题型。经典题看词或看释义，听音题听英语选中文，例句题点出空缺的英文，混合题三种轮换。全程点选。</p>
      <p>特殊拍品保留原题型。首次听音会等录音开始再计时，重听不停表。录音不可用时改成文字。</p>
      <p>大厅点今日学词可以设目标。5 词快练不占用竞拍进度。过任一词书第 3 关，就能去地图领养它的专属猫咪。</p>`)}
    ${rule(sprite(8),'怎么过关，拿到三星？',`
      <p>五本词书分别解锁，每关 19 或 20 词。抢拍或截胡后答对，才算拿下一件。压轴要连对三题。</p>
      <table aria-label="通关最低要求"><thead><tr><th>关卡</th><th>至少拿下</th><th>首答正确率</th></tr></thead>
        <tbody><tr><th>普通关</th><td>3 件</td><td>70%</td></tr><tr><th>挑战关</th><td>4 件</td><td>75%</td></tr><tr><th>皇冠关</th><td>5 件</td><td>80%</td></tr></tbody>
      </table>
      <p>每章第 5 关是挑战关，第 10 关和全书最后一关是皇冠关。</p>
      <p><b>关末补练</b>　答错、跳过或没抢到的词，都要补练到答对。每词答对一次奖 ${C.recapReward} 金币，答错不扣，重试答对也能领。</p>
      ${btn('demo-recap','试玩关末补练'+icon('right'),'flat demo-link')}
      <p>没出手的词，以第一次补练计首答。订正不能改首答成绩，补练也不增加拿下件数。</p>
      <ul class="guide-stars"><li><b>★</b>达到表中要求，完成补练</li><li><b>★★</b>通关且首答正确率达到 90%</li><li><b>★★★</b>首答全对，至少多拿下 2 件</li></ul>
      <p><b>彩虹星章</b>　四场各记最高星，全拿三星就点亮。地图默认显示最佳成绩，同星优先显示更难的场。点场名可单看该场，重玩可为「往期」成绩补上场次。</p>`)}
    ${rule(sprite(5),'答错的词去哪儿找？',`
      <p><b>错词本</b>　闯关答错或超时就会收录，补练改对仍保留。到错词专场或今日复习答对，才移出待重练。</p>
      <p><b>历史错词</b>　按词书筛选或搜索，可以单独加回一个词，也可以把筛选出的词一起加回。</p>
      <p><b>藏品馆</b>　「今日复习」每组最多 5 词，随时能练，不影响拍到一半的存档。也可以点「用拍卖模式复习」开一局。</p>
      <p><b>明天复习</b>　可以提前练，日期照旧。点「试玩 5 词」能试一遍明天的流程，不计成绩。</p>`)}
    ${rule(Shop.cat(1,'pirate'),'怎么抢拍、截胡和攒连击？',`
      <p><b>抢拍</b>　每局从 ${E.npcs.length} 位猫咪里随机挑 3 位对手。暂停可以查看它们偏爱盲盒还是钻石。高手和大师有时开拍就举牌！</p>
      <p>价格从 900 降到 100，每次降 100。看准价格点「抢拍」，先付买价。看英文选中文，或看中文选英文。答对得差价奖励，答错损失买价。</p>
      <p><b>限时</b>　每题单独计时，可在设置里调整。听发音不停表。答错或超时会断连击并记入错词本。</p>
      <p><b>免费截胡</b>　对手先拍下却答错，你可以免费答题，答对得一半估值。主动跳过就没机会截胡了。</p>
      <p><b>连击</b>　连对 2、3、5、8 件分别额外加成  10%、25%、50%、100%。每满 10 连击，下一件若非压轴，就升级为黄金拍品。</p>
      <p><b>特殊拍品</b>　盲盒拍下才揭晓，真假鉴定要选对拼写。独立练习还可能遇到双生拍品和返场拍品。双生要连辨两个词，返场答对可追回上次买价。</p>`)}
    ${rule(sprite(4),'选哪一场？金币怎么算？',`
      <p>全程免费，金币靠答题赚，不能充值或提现。每人每局领 10,000 枚启动金。普通场免费，可自由调整难度、限时和降价速度。</p>
      <table aria-label="入场费与奖励倍率"><thead><tr><th>拍卖场</th><th>入场费</th><th>奖励倍率</th></tr></thead><tbody>
        ${rooms.map(({name,mark,fee,mult},i)=>`<tr class="tier-${i}"><th>${mark} ${name}</th><td>${fee?n(fee):'免费'}</td><td>×${mult}</td></tr>`).join('')}
      </tbody></table>
      <p>金币场限制最低难度、最长答题时间和最低降价速度。富豪场 ${paceText(2)}，传奇场 ${paceText(3)}。</p>
      <p><b>首通才入库</b>　余额超过 10,000 的部分乘场次倍率，存入金库。亏损只扣已确认的入场费。重玩关卡、自定义词库、错词和复习局都免费，奖励不入库。</p>
      <p><b>金库商店</b>　点大厅右上角的金库，用金币兑换装扮、称号、落槌或保价券。点「落槌」里的锤子能试听专属音效。</p>`)}
    ${rule(sprite(6),'金币不够了怎么办？',`
      <p><b>打工</b>　余额低于 900 就能打工。每答对一词赚 100，答错不扣。</p>
      <p><b>破产急救</b>　不足 100 时，下一件前自动急救。每局最多两次，每次 5 题，每题 3 秒。保底 300，最高 2,000。</p>
      <p><b>典当</b>　本局用金币拍下的藏品，再答对一次可换回金币。钻石 900、黄金 1,200，其余 300。每件一次，学习记录保留。</p>
      <p><b>逆袭</b>　余额低于 1,000 且垫底时，答对额外加成 基本收益的 50%，每连对 3 件再奖 500。攒到 3,000 后退出逆袭。</p>
      <p><b>保价券</b>　出价前勾选，抢到才用一张。答错或超时退回买价，仍记错词并中断连击。</p>`)}
    ${rule(sprite(9),'怎么续玩、重开和用快捷键？',`
      <p><b>继续竞拍</b>　暂停后点「保存并回大厅」，下次可接着拍。过关后能继续闯关或重玩上一关。进度存在本机。换设备时，可在大厅设置里导出存档。</p>
      <p><b>重新开始</b>　从第一件再拍，保留原词序和对手，不重复收入场费。用过的保价券不退，藏品和错词记录保留。</p>
      <p><kbd>空格</kbd> 或 <kbd>回车</kbd> 抢拍、截胡或继续<br><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 或 A / B / C 选答案<br><kbd>R</kbd> 听读　<kbd>S</kbd> 跳过拍品　<kbd>Esc</kbd> 暂停</p>`)}
    </div>
    ${btn('close','知道了',gold)}
  </div>`);
  // A self-contained illustration. It never bids or records a real answer.
  const choices=[...guide.querySelectorAll('.guide-picks button')];
  guide.querySelector('.guide-bid button').onclick=()=>{
    S.play('gavel');
    for(const b of choices)b.setAttribute('aria-pressed','false');
    guide.querySelector('.guide-host').innerHTML=player(0);
    guide.querySelector('.guide-example').innerHTML='<span>示例不计分</span>拍到啦！选出 apple 的意思';
  };
  choices.forEach((choice,i)=>choice.onclick=()=>{
    const ok=i===1;
    if(ok)correctPulse();
    S.play(ok?'win':'error');
    for(const b of choices)b.setAttribute('aria-pressed',String(b===choice));
    guide.querySelector('.guide-host').innerHTML=player(0,ok?'cheer':'oops');
    guide.querySelector('.guide-example').innerHTML='<span>示例不计分</span>'+(ok?
      '1,000 − 400 = <b>+600</b>':'apple 是苹果，答错 <em>−400</em>');
  });
}
const codes=['CET 4','CET 6','TEM 4','TEM 8','IELTS'];
const bookIcon=id=>`<i class="volume vol-${id}">${paw}<b>${codes[id]}</b></i>`;
function shelf(switching=false){
  const selected=pinnedBook()?.id??(saved?saved.course?.book:bookmark()?.book);
  modal(switching?'切换词书':'选择词书',`${switching?'':steps(1)}<div class="shelf-head"><strong>${switching?'选择首页词书':'选一本词书，开始闯关'}</strong><span>已学完 ${C.books.filter(a=>profile.stars[a.id].length===a.stages).length} / 5 本</span></div>
    <div class="shelf">${C.books.map(({id,name,stages,count})=>{
      const done=profile.stars[id].length,here=saved?.course?.book===id;
      const progress=switching?'已通过 '+done+' / '+stages+' 关':n(count)+' 词 · '+stages+' 关';
      return btn(switching?'pinBook':'book',`${bookIcon(id)}<span><strong>${name}</strong><small>${progress}</small>
        <span class="learnbar"><i style="width:${100*done/stages}%"></i></span></span>
        <b>${here?'进行中':done===stages?'已学完':done||switching?'第 '+(done+1)+' 关':'去闯关'}</b>${icon(switching&&selected===id?'check':'right')}`,'shelf-book vol-'+id,'data-value="'+id+'"'+(switching?' aria-pressed="'+(selected===id)+'"':''));
    }).join('')}</div>${switching?saved?'<p class="subtle">切换词书后，仍可继续上局。</p>':'':'<p class="subtle">每关 19～20 词，五本书独立存档。练习选词仅供参考。</p>'}`);
}
const starMarks=k=>'<span class="marks" aria-label="'+k+' 星">'+[1,2,3].map(j=>j<=k?'★':'☆').join('')+'</span>';
function scoreTabs(){
  return `<div class="score-tabs" role="group" aria-label="查看各场星级">${[-1,0,1,2,3].map(i=>{
    const r=rooms[i],text=r?`<i aria-hidden="true">${r.mark}</i>${r.name.slice(0,-1)}`:'最佳';
    return btn('mapRoom',text,'tier-'+(r?i:'all'),`aria-label="${r?.name||'本关最佳'}星级" aria-pressed="${mapRoom===i}" data-value="${i}"`);
  }).join('')}</div>`;
}
function map(b,p,filter=mapRoom){
  if(!C.books[b])return;
  mapBook=b;
  mapRoom=rooms[filter]?filter:-1;
  const {name,stages,count}=C.books[b],stars=profile.stars[b],done=stars.length,complete=done===stages;
  const target=Math.min(done,stages-1),page=p??Math.floor(target/10),pages=Math.ceil(stages/10);
  if(page<0||page>=pages)return;
  const first=page*10,last=Math.min(first+10,stages),read=C.offset(b,done);
  const filtered=mapRoom!==-1,chosen=rooms[mapRoom];
  const scores=filtered?profile.roomStars[b].map(row=>row[mapRoom]):stars;
  const total=stars.reduce((a,k)=>a+k,0);
  const row=s=>{
    const open=s<=done,active=s===done,crown=s%10===9||s===stages-1;
    const rec=C.record(profile,b,s),r=filtered?mapRoom:rec.room,k=scores[s]||0;
    const rainbow=!filtered&&rec.perfect;
    const tag=rainbow?'四场满星':!k?'待挑战':rooms[r]?.name||'往期';
    const stat=active?'当前关':!open?'未解锁':!k?chosen.name+' 暂无记录':tag+' '+k+' 星';
    const medal=!k?'pending':rainbow?'rainbow':r<0?'legacy':r;
    const earned=`<span class="ribbon">${rainbow?'四场':k&&rooms[r]?rooms[r].name.slice(0,-1):tag}</span>`;
    const body=s<done?starMarks(k)+earned:active?paw:lockSvg;
    return btn('level',`<b>${s+1}</b>${body}`,'step '+(active?'current':open?'passed tier-'+medal:'locked')+(crown?' crown':''),
      `data-value="${s}" aria-label="第 ${s+1} 关 · ${stat}" ${s<done?'data-best-room="'+(rec.room<0?'legacy':rec.room)+'" data-stars="'+k+'"':''} ${open?'':'disabled'}`);
  };
  const legacy=!filtered&&stars.slice(first,last).some((_,j)=>C.record(profile,b,first+j).room<0);
  const summary=filtered?`${chosen.name} · 全书 ★ ${n(scores.reduce((a,k)=>a+k,0))}　 本章满星 ${scores.slice(first,last).filter(k=>k===3).length} / ${last-first}`:
    legacy?'「往期」保留旧版星级，原拍卖场未记录。':done?'同星优先展示高难场。四场满星可点亮彩虹星章。':'通过前一关解锁下一关。点场名查看各场星级。';
  const review=L.summary(b);
  modal(name+' · 选择关卡',`${steps(2)}<div class="journey vol-${b}">
    <div class="book-summary">${bookIcon(b)}<div><strong>${complete?'全书已学完！':'已通关 '+done+' / '+stages}</strong><small>${n(read)} / ${n(count)} 词　★ ${n(total)}</small>
    <div class="learnbar"><i style="width:${100*done/stages}%"></i></div></div>${btn('books','换词书','map-link')}</div>
    <div class="chapter">${btn('page',icon('left'),'map-link',`aria-label="上一章" data-value="${page-1}" ${!page?'disabled':''}`)}
      <label><select data-map aria-label="跳到章节">${Array.from({length:pages},(_,i)=>`<option value="${i}" ${i===page?'selected':''}>第 ${i+1} 章　${i*10+1} – ${Math.min(stages,i*10+10)} 关</option>`).join('')}</select></label>
      ${btn('page',icon('right'),'map-link',`aria-label="下一章" data-value="${page+1}" ${page+1===pages?'disabled':''}`)}</div>
    ${scoreTabs()}
    <div class="trail">${Array.from({length:last-first},(_,i)=>row(first+i)).join('')}</div>
    <p class="score-note">${summary}</p>
    ${saved?.course?.book===b?btn('resume','继续第 '+(saved.course.stage+1)+' 关 '+icon('right'),gold):complete?'<div class="complete">'+paw+' 全书通关 · 任选一关挑战三星</div>':btn('level','挑战第 '+(target+1)+' 关 '+icon('right'),gold,'data-value="'+target+'"')}
    ${partnerLink(b)}
    <div class="book-review">${review.wrong?btn('bookErrors','本书错词 · '+n(review.wrong),'flat'):''}${review.due?btn('bookDue','到期复习 · '+n(review.due),'flat'):''}</div>
  </div>`);
}
const lockSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>';
function levelCard(b,s,room){
  if(!C.accessible(profile,b,s))return toast('先通过上一关');
  if(window.AuctionBooks.waitFor?.(C.stageIndices(b,s).map(idx=>({book:b,idx})),()=>levelCard(b,s,room)))return;
  selection={book:b,stage:s};
  editingRoom=false;
  const {name,stages}=C.books[b],goal=C.goals(b,s);
  const replay=s<profile.stars[b].length,rec=C.record(profile,b,s);
  const best=rec.perfect?'四场满星':rec.room<0?'往期最佳':rooms[rec.room].name+'最佳';
  const current=saved?.course?.book===b&&saved.course.stage===s;
  const admitted=current?saved.room:null;
  const preferred=mapRoom>=0?mapRoom:admitted??(replay?0:profile.room);
  selectedRoom=room??(replay||preferred===admitted||rooms[preferred].fee<=profile.vault?preferred:0);
  const sameGame=current&&selectedRoom===saved.room;
  const fee=replay||sameGame?0:rooms[selectedRoom].fee;
  modal(name+' · 第 '+(s+1)+' 关',`${steps(3)}<div class="journey vol-${b}">
    <div class="level-heading">${bookIcon(b)}<div><strong>${goal.title} · ${goal.count} 词</strong>
    <small>${replay?'<span class="top-score tier-'+(rec.perfect?'rainbow':rec.room<0?'legacy':rec.room)+'">'+best+' '+starMarks(rec.best)+'</span>':s===stages-1?'通过这一关就学完整本书啦':'达标解锁第 '+(s+2)+' 关'}</small></div>${btn('map','关卡地图','map-link')}</div>
    <div class="stage-target">${paw} 拿下 ${goal.wins} 件 · 首答正确 ${goal.need}/${goal.count} · 完成补练</div>
    ${current?btn('resume','继续上次进度',gold):''}
    ${challengeBar()}
    ${roomOptions(replay,rec,admitted)}
    ${btn('roomSettings',icon('gear')+' 本场设置 · '+matchText(selectedRoom)+(E.roomPace[selectedRoom]?' · '+paceText(selectedRoom):'')+' '+icon('right'),'map-link tune')}
    
    <p class="subtle">${replay?'每场单独记星。四场满星可点亮彩虹星章。重玩免费，奖励不入库。':'每局有 10,000 启动金，首次通关才将奖励入库。金币场开局前需确认，未通关不退入场费。'}</p>
    <details class="peek"><summary>本关单词预习 · ${goal.count} 词</summary>
      ${btn('mask','遮住释义，自测一下','quick','aria-pressed="false"')}
      ${C.items(b,s).map(item=>`<div><span><b lang="en">${esc(item.word)}</b> ${ipaLabel(item)}<small>${esc(item.full)}</small></span>${listen(item)}</div>`).join('')}</details>
    <p class="subtle">没出手的词以首次补练为准。答对每词 +${C.recapReward}，答错不扣钱，重试不增加首答分。</p>
    ${startButtons(sameGame,current,replay,fee)}</div>`);
}
function saveMenu(){
  modal('已有未完成的拍卖',`<p>${rooms[saved.room].name} · ${gameLabel(saved)} · 第 ${saved.index+1} / ${saved.items.length} 件</p>
    <p class="subtle">新一局开始后才会替换这份进度。原来的藏品和错词会保留，已付入场费不退。</p>${btn('resume','继续这场',gold)}${btn('discard','另开'+rooms[pendingRoom].name+' · '+label(pendingDeck,pendingCourse,pendingFilter),'flat wide')}`);
}
function start(d,room=profile.room,replace=false,confirmed=false,course=null,filter){
  if(course&&!C.accessible(profile,course.book,course.stage))return toast('先通过上一关');
  if(!course&&L.waitForPractice(d,filter,()=>start(d,room,replace,confirmed,course,filter)))return;
  const isPractice=practice(d,course);
  if(!course)room=0;
  const items=course?C.items(course.book,course.stage):src(d,filter);
  if(!items.length){
    if(d===3)return L.open('import');
    return toast('暂时没有待练词条');
  }
  pendingDeck=d;pendingRoom=room;pendingCourse=course;pendingFilter=filter;
  if(saved&&!replace)return saveMenu();
  const {name,mult}=rooms[room],fee=isPractice?0:rooms[room].fee;
  if(fee>profile.vault){
    return modal('金库金币不足',`<p>${name}入场需 ${n(fee)}，还差 ${n(fee-profile.vault)}。</p><p class="subtle">普通场随时免费，开局同样有 10,000 启动金。${saved?'开始后会替换原进度。':''}</p>
      ${btn('free','免费开普通场',gold)}${btn('close','暂不开局','flat wide')}`);
  }
  if(fee&&!confirmed){
    return modal('确认进入'+name,`<div class="payment">
      <p>本局启动金 <b>10,000</b></p><p>奖励入库倍率 <b>×${mult}</b></p>
      <p>${course?label(d,course):'对手及限时'} <b>${matchText(room)}</b></p>
      <p>本次入场费 <b>−${n(fee)}</b></p><p>金库余额 <b>${n(profile.vault)} → ${n(profile.vault-fee)}</b></p></div>
      <p class="subtle">${course?'本关首次通关才入库。':''}只收虚拟金币，续局免费。放弃本局不退入场费。${saved?'确认后将替换原进度。':''}</p>
      ${btn('pay',coin+' 用 '+n(fee)+' 金币开局',gold)}${btn('close','取消','flat wide')}`);
  }
  const {difficulty,limit,speed}=rules(room);
  const game=E.start(items,d,course?items.length:Math.min(profile.size,items.length),speed,L.due,difficulty,limit,room);
  game.id=uniqueGameId();game.practice=isPractice;
  game.challenge=course?profile.challenge:'classic';
  game.fee=fee;
  const prefs={homeBook:null};
  if(!isPractice)prefs.room=room;
  if(filter!=null)game.filter=filter;
  if(course){game.course={book:course.book,stage:course.stage};prefs.book=course.book}
  C.noteRules(game);
  if(fee){
    if(!commitCharge(game,{...prefs,vault:profile.vault-fee}))return toast('无法保存新局，未扣入场费。');
  }else{
    Object.assign(profile,prefs);storePrefs();
  }
  close();g=game;
  scene='play';renderPlay();S.play('start');
}
function resume(){
  if(!saved)return;
  if(pinnedBook()){profile.homeBook=null;storePrefs()}
  close();g=saved;scene='play';adjustSpeed();
  if(!g.rescue&&g.phase==='bid'&&g.cash[0]<100&&g.aids<2)E.beginRescue(g,'aid');
  renderPlay();
}
function pause(){
  const test=g.rescue||(g.phase==='quiz'?g:null);
  const timing=test?.limit&&!test.result?'本题剩余 '+(Math.ceil(test.remaining/100)/10).toFixed(1)+' 秒':limitName(test?test.limit:rules().limit);
  modal('拍卖暂停',`<p>${rooms[g.room].name} · ${gameLabel(g)} · 第 ${g.index+1} / ${g.items.length} 件</p><p>${g.rescue?rescueNames[g.rescue.type]:tiers[g.difficulty]+'对手'} · ${timing}</p><p>局内金币 ${coin} ${n(g.cash[0])}　最高连击 ${g.best}</p>
    ${scouting()}
    ${g.course?`<p class="subtle">${goalText()}</p>`:''}
    <div class="pause-choices">${btn('close',icon('play')+(test?'继续答题':'继续竞拍'),'gold')}${btn('restart',icon('restart')+'重新开始')}</div>
    ${toolsMarkup(false)}${g.history.length?btn('tape','回看已揭晓的 '+g.history.length+' 词','flat wide'):''}${btn('options','游戏设置','flat wide')}${btn('help','拍卖指南','flat wide')}${btn('exit','保存并回大厅','flat wide')}`);
}

function askRestart(){
  const old=scene==='play'?g:saved;
  if(!old||!panel.open)return;
  modal('重新开始本局？',`<p>${gameLabel(old)} · ${rooms[old.room].name}</p>
    <div class="restart-summary"><strong>${coin} 10,000</strong><span>从第 1 件重新竞拍 · 保留原词序和对手</span></div>
    <p>本局的收支、连击和答题进度将清零。藏品馆和错词本的学习记录会保留。</p>
    <p class="subtle">${old.fee?'已付的入场费无需再付。':''}已使用的保价券不返还。</p>
    <div class="pause-choices">${btn('cancelRestart','取消')}${btn('confirmRestart','确认重开','gold')}</div>`);
  content.querySelector('[data-act="cancelRestart"]').focus({preventScroll:true});
}
function restart(){
  const old=scene==='play'?g:saved;
  if(!old||!panel.open||old.id===profile.settled)return;
  const game=E.restart(old,rules(old.room));
  if(scene!=='play'&&game.course)game.challenge=profile.challenge;
  game.id=uniqueGameId();
  C.noteRules(game);
  // Replace the live checkpoint only after a successful write. The original
  // admission is still part of the final ledger, no new wallet debit.
  if(!persist('save',game))return toast('无法保存，已保留原对局。');
  if(pinnedBook()){profile.homeBook=null;storePrefs()}
  close();g=game;scene='play';
  FX.enable(false);FX.enable(profile.motion);
  renderPlay();S.play('start');
}

const ipaLabel = item => {
  const ipa=S.phonetic(item);
  return ipa?'/'+esc(ipa)+'/':'';
};
function voiceExamples(){
  return '<details class="voice-help"><summary>听一听同形异读词</summary><div class="voice-examples">'+
    [['lead',0,'铅'],['lead',3,'领导'],['desert',4,'沙漠'],['desert',0,'抛弃']].map(([word,book,meaning])=>
      btn('speak',`<b>${icon('sound')} ${word} · ${meaning}</b><small>${C.books[book].name} ${ipaLabel({word,book})}</small>`,
        'choice',`data-word="${word}" data-voice-book="${book}"`)
    ).join('')+'</div></details>';
}
const listen = item => S.hasClip(item.word,item.book)
  ? btn('speak',icon('sound'),'speak',`data-word="${esc(item.word)}" ${Number.isInteger(item.book)?`data-voice-book="${item.book}"`:''} aria-label="听发音"`)
  : btn('speak','暂无录音','quick','disabled title="词库暂未收录这个词的读音"');
function wordTitle(item){
  const word=item.word;
  return `<div class="word-title ${word.length>15?'long':word.length>9?'medium':''}">
    <h2 lang="en">${esc(word)}</h2>${item.pos?`<small>${esc(item.pos)}</small>`:''}${listen(item)}</div>`;
}
function definition(item,withAudio=false){
  return `<div class="definition">${item.pos?`<small>${esc(item.pos)}</small>`:''}<strong>${esc(item.meaning)}</strong>${withAudio?listen(item):''}</div>`;
}
function preview(){
  const format=J.prompt(g);
  if(format==='listen')return hearingCard(true);
  if(format==='context')return contextCard(g.lot.item);
  const {kind,item,mate}=g.lot;
  if(kind==='box')return '<div class="definition"><strong>拍下揭晓</strong></div>';
  if(kind==='pair')return `<div class="twins">${esc(item.word)} <small>×</small> ${esc(mate.word)}</div>`;
  return E.stagesFor(g.lot)[0]==='meaning'?wordTitle(item):definition(item);
}
function badge(right){
  return `<div class="lot-kind"><b>${E.types[g.lot.kind][0]}</b><span>${right}</span></div>`;
}
function profit(){return E.gain(g,g.price).amount}
function toolsMarkup(tickets=true){
  if(g.rescue||!(g.phase==='bid'||(g.phase==='feedback'&&g.index<g.items.length-1)))return '';
  const count=g.assets.filter(a=>!a.sold).length,canWork=g.cash[0]<900&&(g.cash[0]>=100||g.phase==='bid');
  const canInsure=tickets&&g.phase==='bid'&&profile.tickets>0;
  if(!canWork&&!count&&!canInsure)return '';
  return `<div class="lot-tools">
    ${canWork?btn('work','打工 +100','quick work'):''}
    ${count?btn('assets','典当 · '+count,'quick'):''}
    ${canInsure?btn('ticket',(g.useTicket?'✓ 已保价':'保价券')+' ×'+profile.tickets,'quick cover',`aria-pressed="${!!g.useTicket}" title="抢到才用券，答错或超时退回买价"`):''}</div>`;
}
function assets(){
  if(g.rescue)return;
  modal('典当藏品',`<p class="subtle">选一件本局拍下的藏品，答对取回部分金币。每件限一次，答错可重试，藏品馆记录保留。</p>
    <div class="deck-list">${g.assets.map((a,i)=>a.sold?'':btn('pawn',`<b>${esc(a.item.word)}</b><span>${coin} +${n(a.value)} ${icon('right')}</span>`,'choice pawn-row','data-value="'+i+'"')).join('')}</div>`);
}
function reliefHint(){
  if(g.index===g.items.length-1||g.cash[0]>=100)return '';
  return `<div class="low-info">${g.aids<2?'余额不足 100 · 急救 '+(g.aids+1)+'/2　5 题，每题 3 秒，保底 300':'急救次数已用完 · 打工答对一词赚 100'}</div>`;
}
function bidMarkup(){
  const {kind,value,debt}=g.lot;
  const mode=J.prompt(g);
  const hint=mode==='listen'?'听音辨义 · 拍下后选中文':mode==='context'?'例句选词 · 点出空缺的英文':debt?'答对可额外追回 '+n(debt)+' 金币':E.types[kind][2];
  return `<section class="bid-card">
    ${badge('估值 '+coin+' <b>'+n(value)+'</b>')}
    <div class="ticket">${preview()}<p class="hint">${hint}</p></div>
    <div class="price-row">
      <div><small>当前价格</small><strong>${coin} <b id="livePrice">${g.price}</b></strong></div>
      <div class="gain"><small>答对奖励${g.combo?` · 加成 ${Math.round(E.bonus(g.combo+1)*100)}%`:''}</small><strong id="gain">+${n(profit())}</strong></div>
    </div>
    <div class="pricebar" aria-hidden="true"><i id="priceFill"></i></div>
    <div class="bid-actions">${btn('pass','跳过','flat skip')}${btn('bid',Shop.gavel(hammer)+`<span>抢拍 <b data-live-bid>${n(g.price)}</b></span>`,'gold bid')}</div>
    <div class="rival" id="hint"></div>${toolsMarkup()}
  </section>`;
}
function biddingSoon(){
  const warning=E.roomPace[g.room]?.warning??[1100,820,460,250][g.difficulty]*g.speed;
  return g.rival.id&&g.deadline-g.elapsed<=warning;
}
function updateBid(tick=false){
  const {price,rival,cash}=g, can=cash[0]>=price;
  const current=$('#livePrice');
  current.textContent=n(price);
  $('#gain').textContent='+'+n(profit());
  $('[data-live-bid]').textContent=n(price);
  $('#priceFill').style.width=price/9+'%';
  $('.bid').disabled=!can;
  const near=biddingSoon();
  const message=near?E.npc(g,rival.id).line:'';
  const firstHint=E.roomPace[g.room]?.interval===g.interval?paceText(g.room)+'，看准就抢！':'价格会自动下降，别让对手抢先！';
  $('#hint').textContent=!can?(cash[0]<100?'可打工补充金币，也可等对手答错免费截胡':'可先打工攒到 900，或等价格下降')
    :near?E.people(g)[rival.id]+'准备举牌，快抢！':g.index===0?firstHint:price<=300?'降到低价了，抓紧举牌！':'等一等更划算，小心对手抢先';
  $('#hint').classList.toggle('urgent',!!near);
  $('.bid-card').classList.toggle('last-call',!!near);
  if(near){
    const rivalEl=$('#seat'+rival.id);
    rivalEl.classList.add('ready');
    rivalEl.querySelector('.bubble').textContent=message;
  }
  if(tick){
    S.play(near?'hint':'tick');
    if(profile.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      current.animate?.([{transform:'scale(1.18) translateY(-3px)'},{transform:'scale(1)'}],{duration:Math.min(220,g.interval*.65)});
    }
  }
}
function quizTimer(){
  if(!(g.rescue||g).limit)return '';
  return `<div class="quiz-timer" role="timer" aria-label="本题倒计时">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l3 1M9 1.5h6M12 2v2"/></svg>
    <div class="time-track"><i></i></div><b id="quizTime"></b>
  </div>`;
}
function drawTimer(){
  const test=g.rescue||g;
  if(!test.limit)return;
  const timer=$('.quiz-timer'), label=$('#quizTime');
  const left=Math.ceil(test.remaining/100)/10;
  const value=left.toFixed(1)+' 秒';
  if(label.textContent!==value)label.textContent=value;
  timer.querySelector('i').style.transform='scaleX('+(test.remaining/(1000*test.limit))+')';
  timer.classList.toggle('critical',left<=2);
}
function goalText(){
  const {book,stage,first}=g.course,goal=C.goals(book,stage);
  const won=g.wins>=goal.wins?'拿下 '+g.wins+' 件 ✓':'拿下 '+g.wins+'/'+goal.wins+' 件';
  const score=first==null?'首答 '+g.wins+'/'+goal.need+' 词':first>=goal.need?'首答 '+first+' 词 ✓':'首答 '+first+'/'+goal.need+' 词';
  return gameLabel(g)+' · '+won+' · '+score;
}
function extraGloss(item){
  if(item.book==null)return '';
  const more=(item.full||'').split(' / ').filter(s=>s!==item.pos+' '+item.meaning&&s!==item.meaning).join(' / ');
  const ipa=ipaLabel(item);
  return (ipa?`<p class="ipa">${ipa}</p>`:'')+(more?`<p class="gloss">${esc(more)}</p>`:'');
}
function qMarkup(game=g,demo=false){
  const rescue=game.rescue;
  const {mode,item,opts}=(rescue||game).q;
  const format=demo?'':J.prompt(game);
  const prompt=format==='listen'?'听发音，选中文释义':format==='context'?'选出空缺的英文单词':{meaning:'选出中文释义',pair:'选出这个词的中文释义',english:'选出对应的英文',fake:'选出正确的英文单词'}[mode];
  const detail=format==='listen'?hearingCard():format==='context'?contextCard(item):['english','fake'].includes(mode)?definition(item,true):wordTitle(item);
  const answers=`<div class="answers">${opts.map((x,i)=>`<button class="answer" data-answer="${esc(x)}"><b>${String.fromCharCode(65+i)}</b><span>${esc(x)}</span></button>`).join('')}</div>`;
  if(rescue?.type==='recap'){
    const note=demo?'':`<p class="side-note">${rescue.queue[0].first?'计入首答':'不限时重试'} · 答对 +${C.recapReward}，答错不扣</p>`;
    return `<section class="question"><div class="lot-kind"><b>关末补练</b><span>已答对 ${game.course.checked} / ${game.items.length} 词</span></div>
      <div class="ticket">${detail}<p class="hint">${prompt}</p></div>${answers}${note}</section>`;
  }
  if(rescue){
    const {type,step,total,correct,index}=rescue;
    const goal=type==='aid'?`第 ${step+1} / ${total} 题 · 已对 ${correct} 题`:type==='work'?'答对 +100':'答对 +'+n(g.assets[index].value);
    return `<section class="question"><div class="lot-kind"><b>${rescueNames[type]}</b><span>${goal}</span></div>
      <div class="ticket">${detail}<p class="hint">${prompt}</p></div>
      ${quizTimer()}${answers}<p class="side-note">${type==='aid'?'每题 3 秒 · 保底 300，五题全对 2,000':type==='work'?'不限时 · 拍卖已暂停，可攒到 900 再回场':'不限时 · 答错可以重试，保留学习记录'}</p></section>`;
  }
  const phase=g.stages.length>1?`${g.step?'✓ ':''}第 ${g.step+1} / ${g.stages.length} 关 · `:'';
  return `<section class="question">
    ${badge(phase+(g.steal?'免费截胡':(g.insured?'已保价 ':'已付 ')+coin+' '+n(g.paid)))}
    <div class="ticket">${detail}<p class="hint">${prompt}</p></div>
    ${quizTimer()}${answers}
  </section>`;
}
function offerMarkup(){
  const {id,price}=g.rival;
  return `<section class="offer-card">
    ${badge('估值 '+coin+' '+n(g.lot.value))}
    <div class="ticket">${preview()}</div>
    <h2>截胡机会！</h2><p>${E.people(g)[id]} 花了 ${n(price)}，却没通过鉴定。</p>
    <p>免费答题，答对可得 <strong>${n(E.gain(g,0,true).amount)}</strong> 金币。</p>
    ${btn('steal','免费截胡',gold)}${btn('offer-pass','放弃机会','text-btn')}</section>`;
}
// The missed option and its actual translation share a row. Invented
// spellings and early saves without paired options only show the selection.
function correction(q,f,other){
  const {item,mode}=q;
  const ipa=ipaLabel(item);
  let pair=L.contrast(item,f.chosen,mode);
  if(mode==='pair'&&other?.meaning===f.chosen)pair=other;
  const choice=pair?`<b lang="en">${esc(pair.word)}</b> · ${esc(pair.meaning)}`:
    mode==='fake'?`<s lang="en">${esc(f.chosen)}</s>`:esc(f.chosen);
  const example=item.example?esc(item.example).replace('___',()=>'<b>'+esc(item.word)+'</b>'):esc(item.note);
  const more=item.full&&item.full!==item.pos+' '+item.meaning&&item.full!==item.meaning;
  return `<div class="ticket correction">
    <span class="ink-stamp">${paw}错词本</span>
    <svg class="stamp-paw" viewBox="0 0 76 100" aria-hidden="true">
      <path d="M19 -5V41C2 46 0 68 12 75C11 87 25 96 36 89C47 97 60 89 61 79C79 71 73 48 57 43V-5" fill="#fff9ec" stroke="#754031" stroke-width="3.2"/>
      <path d="M21 -4V26Q28 35 38 29Q48 36 55 24V-4" fill="#ffb961" stroke="none"/>
      <path d="M20 3L36 9L20 14M56 9L40 15L56 20" fill="#da7440" stroke="none"/>
      <g fill="#ff9a97" stroke="#d96c6b" stroke-width="1.6"><path d="M26 61Q15 50 26 45Q32 40 41 43Q55 43 52 56Q47 59 43 64Q36 73 30 64Z"/>
        <ellipse cx="17" cy="65" rx="5.3" ry="7" transform="rotate(-30 17 65)"/><ellipse cx="29" cy="78" rx="6" ry="7"/><ellipse cx="46" cy="78" rx="6" ry="7"/><ellipse cx="59" cy="65" rx="5.3" ry="7" transform="rotate(30 59 65)"/></g>
    </svg>
    ${wordTitle(item)}
    ${ipa?`<p class="ipa">${ipa}</p>`:''}
    <strong class="correct-meaning">${icon('check')}<span>${esc(item.meaning)}</span></strong>
    ${example?`<p class="example">${example}</p>`:''}
    ${f.chosen?`<p class="picked"><span>你选的</span><span>${choice}</span></p>`:''}
    ${more?`<details class="senses"><summary>展开释义</summary><p>${esc(item.full)}</p></details>`:''}
    </div>`;
}
function feedbackMarkup(){
  const f=g.feedback, win=f.type==='win', miss=f.type==='miss', end=g.index===g.items.length-1;
  const item=miss?g.q.item:g.lot.item;
  const advance=`<div class="advance">${win&&profile.auto&&!g.hold&&!end?btn('hold','暂停 <b id="countdown">3</b>s','flat'):''}${btn('next',(end?(g.course&&g.wins<g.items.length?'关末补练':'查看结算'):g.cash[0]<100?(g.aids<2?'开始急救':'去打工'):'下一件')+icon('right'),'gold')}</div>`;
  if(miss){
    const title=f.timeout?'时间到':g.steal?'截胡失败':'选错了';
    const cost=f.insurance?'保价退回 '+n(f.insurance):f.amount?coin+' '+signed(f.amount):'不扣金币';
    const other=g.step?g.lot.item:g.lot.mate;
    const retry=g.retries.some(r=>r.item.word===item.word);
    return `<section class="feedback miss" aria-live="polite">
      <div class="lot-kind"><b>${title}</b><span class="amount">${cost}</span></div>
      ${correction(g.q,f,other)}
      ${retry?'<p class="side-note">返场拍品还有机会追回买价</p>':''}
      ${reliefHint()}${advance}${toolsMarkup()}
    </section>`;
  }
  let title='', subtitle='';
  if(win){
    title=f.refund?'返场成功！':f.steal?'截胡成功！':g.lot.kind==='finale'?'三关全过！':g.paid<=300?'低价捡漏！':'鉴定成功！';
    if(g.combo>1)title+=' '+g.combo+' 连击';
    subtitle=(f.steal?'截胡':'差价')+' +'+n(f.base)+bonuses(f);
    if(g.gold && g.index+1<g.items.length-1)subtitle+='　解锁黄金拍品！';
  }else{
    title={rival:E.people(g)[f.id]+' 抢先拍走了',pass:'已跳过这件拍品',empty:'本件流拍'}[f.type];
    subtitle=f.id?E.people(g)[f.id]+(f.type==='rival'?' 用时 '+(g.deadline/1000).toFixed(2)+' 秒，':' ')+'以 '+n(f.price)+' 拍下，'+(f.ok?'鉴定成功':'鉴定失败')+' · 你的金币不变':'你的金币不变';
  }
  const threshold=[2,3,5,8,10,20,30].find(n=>n>g.combo);
  const path=win&&!end&&threshold&&threshold-g.combo<g.items.length-g.index-(threshold%10?0:2)?
    '<div class="combo-path"><span>'+Array.from({length:threshold<=10?threshold:10},(_,j)=>'<i class="'+(j<g.combo%10?'hit':'')+'"></i>').join('')+'</span>再连对 '+(threshold-g.combo)+' 件 · '+(threshold%10?'加成 '+Math.round(100*E.bonus(threshold))+'%':'黄金拍品')+'</div>':'';
  const notes = item.example?esc(item.example).replace('___',()=>'<b>'+esc(item.word)+'</b>'):esc(item.note);
  const mate=g.lot.kind==='pair'&&win&&!item.note?`<p>${esc(g.lot.mate.word)} · ${esc(g.lot.mate.meaning)}</p>`:'';
  return `<section class="feedback ${f.type}" aria-live="polite">
    <h2>${title}</h2>
    ${win?`<div class="amount">${f.amount?coin+' '+signed(f.amount):'未扣金币'}</div>`:''}
    <p class="subtle">${subtitle}</p>${path}
    <div class="ticket">${wordTitle(item)}<strong>${esc(item.meaning)}</strong>${mate}${extraGloss(item)}
      ${notes?`<p class="example">${notes}</p>`:''}</div>
    ${reliefHint()}${advance}${toolsMarkup()}
  </section>`;
}
function seats(reaction){
  return `<div class="seats">${E.people(g).map((name,i)=>{
    const active=g.rival.id===i;
    let face=reaction;
    if(!g.rescue&&i&&!face){
      if(active&&g.phase==='offer')face='oops';
      if(g.phase==='feedback'&&g.feedback.id===i)face=g.feedback.ok?'cheer':'oops';
    }
    let text='';
    if(g.rescue)text='';
    else if(i===0 && g.phase==='feedback' && g.feedback.type==='win')text=g.combo>1?g.combo+' 连击！':'拿下！';
    else if(i!==0&&active){
      if(g.phase==='offer')text='居然答错了！';
      if(g.phase==='feedback')text=({win:'好厉害呀！',rival:'这件归我啦！'})[g.feedback.type]||'';
    }
    return `<div id="seat${i}" title="${i?E.npc(g,i).trait:'你'}" class="seat ${i===0?'you':''} ${text?'react':''}"><div class="bubble">${text}</div>
      ${player(i,face)}<div><b>${name}</b><strong>${coin} ${n(g.cash[i])}</strong></div></div>`;
  }).join('')}</div>`;
}
function bonuses(f){
  return [[f.perk,'连击'],[f.refund,'追回'],[f.rally,'逆袭'],[f.streak,'三连奖'],[f.insurance,'保价退回']]
    .filter(([v])=>v).map(([v,t])=>' · '+t+' +'+n(v)).join('');
}
function recapFeedback({rescue:r,course:c,items},demo=false){
    const {q,result,total}=r,{ok,amount,done}=result,item=q.item;
    const gap=ok?-1:r.queue.findIndex(row=>items[row.i].idx===item.idx&&items[row.i].book===item.book);
    const reask=gap>0?`隔 ${gap} 题再考这个词`:gap===0?'下一题还是这个词':'';
    const next=done?demo?'再玩一次':'查看结算':gap===0?'再试一次':'下一题';
    const card=ok?`<div class="amount">${amount?coin+' +'+n(amount):'已完成'}</div>
      <div class="ticket">${wordTitle(item)}<strong>${esc(item.meaning)}</strong>${extraGloss(item)}
      ${!demo&&L.get(item).wrong?'<p class="hint">已订正，仍保留在错词本</p>':''}${item.example?`<p class="example">${esc(item.example)}</p>`:''}</div>`:
      `${correction(q,result)}<div class="recap-reminder"><b>${icon('restart')} ${reask}</b><span class="amount">${coin} 不扣金币</span></div>`;
    return `<section class="feedback side-feedback ${ok?'win':'miss'}" aria-live="polite">
      <div class="lot-kind"><b>${done?'补练完成':'关末补练'}</b><span>已答对 ${c.checked} / ${total} 词</span></div>
      ${card}<div class="advance">${btn(demo?'demo-next':'rescue-next',next+icon('right'),'gold')}</div></section>`;
}
// The five sample lots use the same queue and feedback as a real recap.
// Neither the checkpoint nor the learning log is passed to this practice.
function recapDemo(){
  const items=L.samples();
  const sample={items,course:{checked:0,first:0},cash:[0],income:0,extras:[]};
  C.startRecap(sample,items.map((_,i)=>({i,first:false})));
  function draw(){
    const result=sample.rescue.result;
    const mood=result?(result.ok?'cheer':'oops'):'';
    const root=modal('补练试玩',`<div class="recap-demo">
      <div class="demo-host">${player(0,mood)}<span>试玩 5 词，不改存档</span></div>
      ${result?recapFeedback(sample,true):qMarkup(sample,true)}
    </div>`);
    for(const answer of root.querySelectorAll('[data-answer]'))answer.onclick=()=>{
      const outcome=C.answer(sample,answer.dataset.answer);
      if(!outcome)return;
      if(outcome.ok)correctPulse();
      S.play(outcome.ok?'win':'error');
      draw();
    };
    const next=root.querySelector('[data-act=demo-next]');
    if(next)next.onclick=()=>{
      if(result.done)return recapDemo();
      C.next(sample);draw();
    };
  }
  draw();
}
function rescueFeedback(){
  const {type,q,result,step,total,correct}=g.rescue,{amount,ok,timeout,done}=result;
  if(type==='recap')return recapFeedback(g);
  const summary=type==='aid'?`${done?'急救完成':'急救 '+(step+1)+' / '+total} · 答对 ${correct} 题`:
    type==='work'?'打工补给':ok?'典当成功':'藏品已保留';
  const canWork=done&&g.cash[0]<900;
  const back=g.rescue.advance?'下一件':g.phase==='bid'?'回到竞拍':'返回拍卖';
  return `<section class="feedback side-feedback ${ok?'win':'miss'}" aria-live="polite">
    <div class="lot-kind"><b>${summary}</b><span>余额 ${coin} ${n(g.cash[0])}</span></div>
    ${ok?'<h2>答对了！</h2>':timeout?'<h2>时间到</h2>':''}
    ${amount?`<div class="amount">${coin} +${n(amount)}</div>`:''}
    ${ok?`<div class="ticket">${wordTitle(q.item)}<strong>${esc(q.item.meaning)}</strong></div>`:correction(q,result)}
    ${type==='aid'&&!done?'<p class="side-note">答对 2 / 3 / 4 / 5 题可得 500 / 800 / 1,200 / 2,000</p>':''}
    <div class="advance">${canWork?btn('more-work',type==='work'?'继续打工':'去打工','flat'):''}
      ${btn('rescue-next',(done?(g.cash[0]<100?'等截胡':back):'下一题')+icon('right'),'gold')}</div>
  </section>`;
}
function beginRecovery(type,index,move=false){
  if(scene!=='play'||g.rescue)return;
  if(!panel.open&&g.phase==='bid'&&!tryBidAction())return;
  if(!E.beginRescue(g,type,index))return;
  g.rescue.advance=move;
  if(g.phase==='feedback')g.hold=true;
  close();renderPlay();
}
function answerRecovery(value){
  const result=g.rescue.type==='recap'?C.answer(g,value,record):E.rescueAnswer(g,value,record);
  if(!result)return;
  renderPlay();
  if(result.amount){
    S.play('win',1);FX.burst('win',1);tally(result.amount);
  }else if(result.ok){S.play('bid');FX.burst('combo',1)}
  else S.play(result.timeout?'timeout':'error');
}
function continueRecovery(work=false){
  if(!g.rescue?.result)return;
  if(g.rescue.type==='recap'){
    if(C.next(g))return g.rescue?renderPlay():finish();
    return;
  }
  const move=g.rescue.advance;
  if(!E.rescueNext(g))return;
  if(!g.rescue){
    if(work&&g.cash[0]<900&&E.beginRescue(g,'work'))g.rescue.advance=move;
    else if(move)return advanceLot();
  }
  renderPlay();
}
function renderPlay(intermediate=false){
  clearSpeech();
  stage();
  const phase=g.rescue?(g.rescue.result?'feedback':'quiz'):g.phase;
  const reaction=intermediate?'cheer':phase!=='feedback'?'':g.rescue?(g.rescue.result.ok?'cheer':'oops'):
    ({win:'cheer',miss:'oops'}[g.feedback.type]||'');
  const body=g.rescue?(g.rescue.result?rescueFeedback():qMarkup()):{bid:bidMarkup,quiz:qMarkup,feedback:feedbackMarkup,offer:offerMarkup}[phase]();
  const flame=g.rally&&!g.rescue?`<div class="rally-badge">${icon('flame')} 逆袭中 · 加成 50% <span>${g.rallyStreak}/3　连对奖 500</span></div>`:'';
  root.innerHTML=header(true)+`<section class="auction phase-${phase}">
    <div class="auctioneer" aria-hidden="true"><div class="cast ${reaction}"></div></div>
    <div class="lot ${g.rescue?'relief-card':'kind-'+g.lot.kind}">${g.course?`<div class="route-label">${paw} ${goalText()}</div>`:g.practice?'<div class="route-label">免费练习 · 金币不入库</div>':''}${flame}${body}</div>${seats(reaction)}</section>`;
  window.scrollTo(0,0);
  if(phase==='bid')updateBid();
  if(phase==='quiz')drawTimer();
  clock=performance.now();
  checkpoint();
  playReading(phase);
  wake();
}
function record(item,ok,mode,amount){
  if(!ok){
    const errors=g.learningErrors||(g.learningErrors=[]);
    if(!errors.includes(item.word)&&errors.length<30)errors.push(item.word);
  }
  if(ok)correctPulse();
  if(ok&&!L.rank(item))g.newWords++;
  const review=!g.course&&!g.rescue&&(g.deck===4||g.deck===5)
    &&(g.lot.kind!=='finale'||g.step===g.stages.length-1);
  L.record(item,ok,mode,amount,{review});
}
function answer(value){
  if(panel.open||document.hidden)return;
  if(g.rescue){
    advance(performance.now());
    return answerRecovery(value);
  }
  if(g.phase!=='quiz')return;
  advance(performance.now());
  if(g.phase!=='quiz')return;
  const outcome=E.answer(g,value,record,rules().limit);
  if(outcome==='stage')C.noteRules(g);
  showAnswer(outcome);
}
function showAnswer(r){
  renderPlay(r==='stage');
  if(r==='stage'){
    S.play('bid'); FX.burst('combo',1);
    // A two-part lot opens the next question immediately. End the cheer
    // without redrawing that question or resetting its timer.
    const seatsRow=$('.seats'),host=$('.auctioneer .cast');
    setTimeout(()=>{
      if(!seatsRow.isConnected)return;
      host.classList.remove('cheer');
      seatsRow.outerHTML=seats('');
    },900);
    return;
  }
  if(r==='win'){
    $('.streak').classList.add('scored');
    S.play('win',g.combo); FX.burst('win',g.combo);
    tally();
    if(g.combo>=2){S.play('combo',g.combo);FX.burst('combo',g.combo)}
  }else{S.play(g.feedback?.timeout?'timeout':'error');if(g.feedback.insurance)tally(g.feedback.insurance)}
}
function tally(income=g.paid+g.feedback.amount){
  if(!profile.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const wallet=$('.wallet'), label=wallet.querySelector('strong');
  const end=g.cash[0], start=performance.now();
  function frame(now){
    if(!label.isConnected||!profile.motion){label.textContent=n(end);return}
    const p=Math.max(0,Math.min(1,(now-start-200)/680));
    label.textContent=n(end-Math.round(income*(1-p)**2));
    if(p<1)requestAnimationFrame(frame);
    else wallet.classList.add('paid');
  }
  frame(start);
}
function next(){
  if(scene!=='play'||g.rescue||g.phase!=='feedback')return;
  if(g.index===g.items.length-1){
    if(C.begin(g)){renderPlay();S.play('start');return}
    return finish();
  }
  if(g.cash[0]<100)return beginRecovery(g.aids<2?'aid':'work',undefined,true);
  advanceLot();
}
function advanceLot(){
  g.useTicket=false;
  Object.assign(g,rules());
  C.noteRules(g);
  E.next(g); renderPlay();
  S.play(['diamond','golden','finale','revenge'].includes(g.lot.kind)?'start':'tick');
}

function courseResult(status){
  if(!status)return '';
  const {goal,pass,complete,rating,previous,roomBest,newPerfect}=status,c=g.course;
  const room=rooms[g.room];
  const progress=newPerfect?'四场满星 · 彩虹星章到手！':rating>previous?
    (previous?'刷新纪录 · '+previous+' 星 → '+rating+' 星':'首次点亮 '+rating+' 星'):
    roomBest?'本场最佳 '+roomBest+' 星':'尚未点亮';
  const title=pass?(complete&&status.unlock?'恭喜，'+C.books[c.book].name+'全书已学完！':gameLabel(g)+' 通关！'):gameLabel(g)+' · 尚未通关';
  const advice=!pass?[g.wins<goal.wins?'还要多拿下 '+(goal.wins-g.wins)+' 件':'',c.first<goal.need?'首答还差 '+(goal.need-c.first)+' 词':''].filter(Boolean).join('，'):rating===3?'满星过关！':rating===2?'首答全对并拿下 '+(goal.wins+2)+' 件可得三星':'首答正确率达到 90% 可得两星';
  return `<div class="course-end tier-${g.room}"><h2>${title}</h2>
    <div class="score-award ${newPerfect?'tier-rainbow ':''}${rating>previous?'earned':''}"><b>${room.mark} ${room.name}</b>${pass?starMarks(rating):''}<span>${progress}</span></div>
    <p>拿下 ${g.wins} 件 · 首答正确 ${c.first} / ${goal.count} · 已练完 ${c.checked} 词</p>
    <small>${advice}${recapGold()?' · 补练奖励 +'+n(recapGold()):''}</small></div>`;
}
const recapGold=()=>g.extras.reduce((sum,r)=>sum+(r.type==='recap'?r.amount:0),0);
function finish(){
  if(scene!=='play'||g.rescue||profile.settled===g.id)return;
  if(g.course&&g.course.checked!==g.items.length)return;
  const status=C.settle(profile,g);
  if(status)profile.lastCourse={book:g.course.book,stage:g.course.stage,room:g.room,pass:status.pass};
  clearSpeech();scene='result';
  const gain=g.cash[0]-10000, oldLv=level(), rank=E.ranking(g);
  const {name,mult}=rooms[g.room],fee=g.fee??rooms[g.room].fee,eligible=!g.practice&&(!g.course||status?.unlock);
  const potential=eligible?Math.max(0,gain)*mult:0;
  const credit=C.credit(profile,g,potential);
  g.capped=potential>credit;
  g.credit=credit;
  profile.vault+=credit;profile.earned+=credit;
  profile.settled=g.id;
  profile.best=Math.max(profile.best,gain);
  profile.combo=Math.max(profile.combo,g.best);
  profile.games++;
  saved=null;
  if(storePrefs())persist('save',null);
  stage();
  const rankRows=rank.map(i=>`<div class="rank-row ${i===0?'me':''}"><b>${1+g.cash.filter(v=>v>g.cash[i]).length}</b>${player(i)}<span>${E.people(g)[i]}</span><strong>${coin} ${n(g.cash[i])}</strong></div>`).join('');
  const wrong=L.summary().wrong;
  const stat=[[g.wins+'/'+g.attempts,'答对 / 出手'],[g.best,'最高连击'],[g.newWords,'新增藏品'],status?[Math.round(g.course.first*100/status.goal.count)+'%','首答正确率']:[g.revenges,'返场成功']];
  const ranked=1+g.cash.filter(c=>c>g.cash[0]).length;
  const same=rank.some(i=>i!==0&&g.cash[i]===g.cash[0]);
  root.innerHTML=header()+`<section class="result-shell">
    ${courseResult(status)}
    <div class="result-top">${sprite(8)}<div><h1>${same?'并列第 '+ranked+' 名':ranked===1?'本场冠军！':'本场第 '+ranked+' 名'}</h1>
    <div class="profit">本局金币变化 <b>${signed(gain)}</b> ${coin}</div></div></div>
    <div class="settlement"><strong>${eligible?name+' ×'+mult:g.practice?'练习不入库':'未通关'} · 入库 ${signed(credit)}</strong><span>入场费 ${n(fee)} · 金库净变动 ${signed(credit-fee)}</span></div>
    ${level()>oldLv?btn('badges',medal(level())+`升到 Lv.${level()} · ${titles[level()-1]}`+icon('right'),'reward badge-earned'):''}
    <div class="stats">${stat.map(([v,t])=>`<div><b>${v}</b><small>${t}</small></div>`).join('')}</div>
    ${roundRecap()}
    ${status&&Shop.companion?.(g.course.book)?.ready?partnerLink(g.course.book):''}
    <div class="ranks">${rankRows}</div>
    <div class="result-nav">${btn('tape','本局足迹','text-btn','data-value="0"')}${btn('ledger','对局明细','text-btn')}${btn('collection','藏品馆','text-btn')}${btn('mistakes','错词本 · '+wrong,'text-btn')}</div>
    <p class="free-reminder">${g.easy?'休闲或不限时 · '+(g.capped?'今日已达 20,000 上限':'今天还可入库 '+n(C.easyBudget(profile).left)):g.course?'首次通关奖励入库 · 重玩可收集四场星章':'普通场一直免费 · 每局重发 10,000 启动金'}</p>
    <div class="advance">${btn('home','回大厅')}${status?btn('map','地图'):''}${status?btn('continue',!status.pass?'重试本关':status.complete?'换本词书':'下一关','gold'):btn('again',!hasPractice(g.deck,g.filter)?'换词再开':'再开一局','gold')}</div>
  </section>`;
  window.scrollTo(0,0);
  if(!status||status.pass)FX.burst('finish',1.5);
  S.play(status?(status.pass?'clear':'hint'):'finish');
}
function ledger(){
  const {name,mult}=rooms[g.room],fee=g.fee??rooms[g.room].fee,profit=g.cash[0]-10000,credit=g.credit;
  const rows=g.history.map((r,i)=>
    `<div class="entry"><span>${i+1}</span><div><b>${esc(r.word)}</b> · ${esc(r.meaning)}<small>${E.types[r.kind][0]} · ${r.timeout?'超时 · ':''}${r.steal?'截胡':r.paid?'买价 '+n(r.paid):r.type==='pass'?'跳过':r.type==='empty'?'流拍':'对手拍得'}${bonuses(r)}</small></div><strong>${signed(r.amount)}</strong></div>`).join('');
  const extras=g.extras.map(e=>`<div class="entry"><div><b>${rescueNames[e.type]}</b> ${esc(e.word)}<small>第 ${e.index+1} 件</small></div><strong>+${n(e.amount)}</strong></div>`).join('');
  modal('对局明细',`<div class="payment"><p>竞拍变化 <b>${signed(profit-g.income)}</b></p><p>急救、打工与典当 <b>+${n(g.income-recapGold())}</b></p>${recapGold()?'<p>关末补练 <b>+'+n(recapGold())+'</b></p>':''}
    <p>局内合计 <b>${signed(profit)}</b></p><p>${g.practice?'练习不入库':g.course&&!g.credit&&profit>0?'未通关不入库':name+'奖励 ×'+mult} <b>入库 ${signed(credit)}</b></p><p>入场费 ${n(fee)} <b>净变动 ${signed(credit-fee)}</b></p></div>
    ${g.capped?'<p class="subtle">休闲或不限时每天最多入库 20,000，本局超出额度的部分不入库。</p>':''}
    ${extras?'<h3>补充收入</h3>'+extras:''}<h3>竞拍记录</h3><p class="subtle">捡漏 ${g.cheap} 次 · 截胡 ${g.steals} 次 · 返场 ${g.revenges} 次</p>${rows}`);
}
function adjustSpeed(){
  // A saved bid keeps its committed price and remaining time until the next lot.
  if(E.roomPace[g.room])return;
  const speed=rules().speed;
  if(g.speed===speed)return;
  const ratio=speed/g.speed;
  if(g.phase==='bid'){g.elapsed*=ratio;g.deadline*=ratio;g.delay*=ratio;g.interval*=ratio}
  g.speed=speed;
}
function applyPref(){
  storePrefs(); S.enable(profile.sound); FX.enable(profile.motion); stage();
  $('#root [data-act="sound"]').outerHTML=soundButton();
  if(scene==='play'){
    adjustSpeed();
    if(g.phase==='feedback')renderPlay();
    checkpoint();
  }
}
function action(a,b){
  const v=Number(b?.dataset.value);
  switch(a){
    case 'journal':return journal();
    case 'tape':clearSpeech();return tape(Number.isInteger(v)?v:g.history.length-1);
    case 'setGoal':J.setGoal(profile,v);storePrefs();if(scene==='home')refreshCounts();return dailyAction(27);
    case 'day':return dailyAction(v);
    case 'sprint':return L.open('sprint',focusBook());
    case 'todayReview':return L.open('review');
    case 'roundReview':{
      const errors=roundErrors();
      return L.roundReview(errors.length?errors:g.items,()=>{close();refreshCounts()});
    }
    case 'partner':return Shop.open('partners',v);
    case 'backup':return window.AuctionBackup.open(scene==='play');
    case 'ear':return hear();
    case 'mask':{
      const hidden=b.closest('.peek').classList.toggle('mask-words');
      b.setAttribute('aria-pressed',String(hidden));
      b.textContent=hidden?'显示全部释义':'遮住释义，自测一下';
      return;
    }
    case 'challenge':{
      if(!Object.hasOwn(challenges,b.dataset.mode))return;
      profile.challenge=b.dataset.mode;storePrefs();
      for(const node of content.querySelectorAll('[data-mode]'))node.setAttribute('aria-pressed',String(b===node));
      content.querySelector('.mode-intro').textContent=descriptions[profile.challenge];
      return;
    }
    case 'meow':
      S.play('meow');
      clearTimeout(b.smileTimer);
      b.classList.add('cheer');
      b.smileTimer=setTimeout(()=>b.classList.remove('cheer'),1050);
      if(profile.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)b.animate?.([{rotate:'0deg'},{rotate:'-7deg'},{rotate:'5deg'},{rotate:'0deg'}],{duration:450});
      return;
    case 'books':return shelf();
    case 'switchBook':return shelf(true);
    case 'pinBook':
      if(!C.books[v])return;
      profile.homeBook=saved?.course?.book===v?null:v;
      storePrefs();close();home();
      $('.book-go').focus({preventScroll:true});
      return;
    case 'continueCourse':case 'replayCourse':return continueCourse(a==='replayCourse');
    case 'homeMap':case 'book':return map(v,undefined,-1);
    case 'mapRoom':{
      const y=content.scrollTop;
      map(mapBook,Number($('select[data-map]').value),v);
      content.scrollTop=y;
      $('.score-tabs [aria-pressed="true"]').focus({preventScroll:true});
      return;
    }
    case 'page':return map(mapBook,v);
    case 'map':{
      const c=scene==='result'&&!panel.open?g.course:selection;
      return map(c.book,Math.floor(c.stage/10),panel.open?mapRoom:-1);
    }
    case 'level':return levelCard(mapBook,v);
    case 'bookErrors':return start(4,0,false,false,null,mapBook);
    case 'bookDue':return start(5,0,false,false,null,mapBook);
    case 'stageRoom':{
      const {book,stage}=selection;
      const admitted=saved?.course?.book===book&&saved.course.stage===stage&&saved.room===v;
      if(!rooms[v]||(!admitted&&!practice(6,selection)&&profile.vault<rooms[v].fee))return;
      const y=content.scrollTop;
      levelCard(book,stage,v);
      content.scrollTop=y;
      return;
    }
    case 'roomSettings':editingRoom=true;return options();
    case 'backToRoom':return levelCard(selection.book,selection.stage,selectedRoom);
    case 'launch':return start(6,selectedRoom,false,false,selection);
    case 'continue':{
      mapRoom=-1;
      const {book,stage}=g.course,len=profile.stars[book].length;
      const goal=C.goals(book,stage);
      if(g.wins<goal.wins||g.course.first<goal.need)return levelCard(book,stage,g.practice||profile.vault>=rooms[g.room].fee?g.room:0);
      return len===C.books[book].stages?shelf():levelCard(book,len);
    }
    case 'sound': profile.sound=!profile.sound;applyPref();S.play('tap');return;
    case 'toggle': profile[b.dataset.key]=!profile[b.dataset.key];applyPref();return options(true);
    case 'listenSample':return speak('share');
    case 'size':case 'speed':case 'difficulty':case 'limit':case 'rate':
      if(['difficulty','speed','limit'].includes(a)&&C.rules({...profile,[a]:v},scene==='play'?g.room:editingRoom?selectedRoom:0)[a]!==v)return;
      profile[a]=v;
      applyPref();
      if(scene==='home')home();
      return options(true);
    case 'help': editingRoom=false;return help();
    case 'demo-recap':return recapDemo();
    case 'about':return about();
    case 'options': return options();
    case 'career': return career();
    case 'badges': return badgeAlbum();
    case 'badge': return previewBadge(b,v);
    case 'wardrobe':case 'shop':return Shop.open(b.dataset.section);
    case 'ledger':return ledger();
    case 'venue':return venue(v);
    case 'buyVenue':return venue(v,true);
    case 'collection':case 'mistakes':case 'import':return L.open(a);
    case 'close':return close();
    case 'resume':return resume();
    case 'discard':return start(pendingDeck,pendingRoom,true,false,pendingCourse,pendingFilter);
    case 'pay':return start(pendingDeck,pendingRoom,true,true,pendingCourse,pendingFilter);
    case 'free':return start(pendingDeck,0,true,false,pendingCourse,pendingFilter);
    case 'pause':return pause();
    case 'restart':return askRestart();
    case 'cancelRestart':return scene==='play'?pause():levelCard(selection.book,selection.stage,selectedRoom);
    case 'confirmRestart':return restart();
    case 'exit':checkpoint();close();return home();
    case 'home':return home();
    case 'again':return hasPractice(g.deck,g.filter)?start(g.deck,0,false,false,null,g.filter):shelf();
    case 'assets':
      if(!panel.open&&g.phase==='bid'&&!tryBidAction())return;
      return assets();
    case 'pawn':return beginRecovery('pawn',v);
    case 'work':return beginRecovery('work');
    case 'more-work':return continueRecovery(true);
    case 'rescue-next':return continueRecovery();
    case 'ticket':
      if(!tryBidAction()||!profile.tickets)return;
      g.useTicket=!g.useTicket;
      b.textContent=(g.useTicket?'✓ 已保价':'保价券')+' ×'+profile.tickets;
      b.setAttribute('aria-pressed',g.useTicket);
      checkpoint();return;
    case 'speak':
      if(!panel.open&&scene==='play'&&g.phase==='feedback'&&$('#countdown')){g.hold=true;renderPlay()}
      return speak(b.dataset.word,b.hasAttribute('data-voice-book')?Number(b.dataset.voiceBook):undefined);
    case 'bid':{
      if(!tryBidAction())return;
      // A failed ticket save must never turn a protected bid into an unprotected one.
      const bid=g.useTicket&&profile.tickets>0?{...g,cash:g.cash.slice(),insured:true,useTicket:false}:g;
      bid.limit=rules().limit;
      if(E.bid(bid)){
        C.noteRules(bid);
        if(bid.insured&&!commitCharge(bid,{tickets:profile.tickets-1})){
          return modal('无法保存保价券',`<p>本次没有出价，也没扣券。可检查浏览器存储空间，或取消勾选保价券再抢拍。</p>${btn('close','返回拍卖',gold)}`);
        }
        g=bid;
        renderPlay();S.play('bid');S.play('gavel');FX.burst('gavel');
        if(profile.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const strike=document.createElement('div');
          strike.className='strike';strike.innerHTML=hammer;Shop.strike(strike);
          $('.lot').appendChild(strike);
          setTimeout(()=>strike.remove(),460);
        }
      }
      else if(g.cash[0]<g.price)toast('余额不足，等价格下降或免费截胡');
      return;
    }
    case 'pass':if(!tryBidAction())return;E.lost(g,true);S.play('pass');return renderPlay();
    case 'steal':case 'offer-pass':
      g.limit=rules().limit;E.steal(g,a==='steal');if(a==='steal')C.noteRules(g);S.play(a==='steal'?'bid':'pass');return renderPlay();
    case 'hold':g.hold=true;return renderPlay();
    case 'next':return next();
  }
}
function tryBidAction(){
  if(scene!=='play'||g.rescue||g.phase!=='bid'||panel.open||document.hidden)return false;
  advance(performance.now());
  return g.phase==='bid';
}
function advance(now){
  const dt=Math.max(0,now-clock);
  clock=now;
  if(scene!=='play'||panel.open||document.hidden||hearing)return;
  if(g.rescue){
    const test=g.rescue;
    if(!test.limit||test.result)return;
    const before=Math.ceil(test.remaining/1000);
    test.remaining=Math.max(0,test.remaining-dt);
    if(!test.remaining)return answerRecovery(null);
    drawTimer();
    if(before!==Math.ceil(test.remaining/1000)){S.play('warning');checkpoint()}
  }else if(g.phase==='bid'){
    const before=g.price, wasNear=biddingSoon();
    E.tick(g,dt);
    if(g.phase!=='bid'){renderPlay();S.play(g.phase==='offer'?'hint':'rival')}
    else if(before!==g.price||wasNear!==biddingSoon()){updateBid(true);checkpoint()}
  }else if(g.phase==='quiz'&&g.limit){
    const before=Math.ceil(g.remaining/1000);
    const result=E.tick(g,dt,record);
    if(result)return showAnswer(result);
    const seconds=Math.ceil(g.remaining/1000);
    drawTimer();
    if(seconds!==before){
      if(seconds<=2)S.play('warning');
      checkpoint();
    }
  }else if(g.phase==='feedback'&&profile.auto&&!g.hold&&g.feedback.type==='win'&&g.index<g.items.length-1){
    g.elapsed+=dt;
    const counter=$('#countdown');
    if(g.elapsed>=3000)next();
    else if(counter){const seconds=''+Math.ceil((3000-g.elapsed)/1000); if(counter.textContent!==seconds)counter.textContent=seconds}
  }
}
// One scheduled frame at most, none during menus, untimed questions or static feedback.
let frameId=0;
function wake(){
  if(frameId||scene!=='play'||panel.open||document.hidden||hearing)return;
  const r=g.rescue;
  const active=r?r.limit&&!r.result:g.phase==='bid'||g.phase==='quiz'&&g.limit||
    g.phase==='feedback'&&profile.auto&&!g.hold&&g.feedback.type==='win'&&g.index+1<g.items.length;
  if(active)frameId=requestAnimationFrame(loop);
}
function loop(now){
  frameId=0;advance(Math.max(clock,now));wake();
}
document.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.volume;
  if(!['fxVolume','voiceVolume'].includes(k))return;
  profile[k]=Number(el.value);el.nextElementSibling.textContent=el.value+'%';
  mixLevels();storePrefs();
});
document.addEventListener('pointerdown',()=>S.unlock(),{once:true,capture:true});
document.addEventListener('keydown',()=>S.unlock(),{once:true,capture:true});
document.addEventListener('change',e=>{
  if(e.target.matches('select[data-map]'))map(mapBook,+e.target.value);
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  if(b.dataset.act){
    if(!['bid','next','sound','speak','ear','pass','resume','steal'].includes(b.dataset.act))S.play('tap');
    action(b.dataset.act,b);
  }else if(b.hasAttribute('data-answer')&&scene==='play'&&!panel.open)answer(b.dataset.answer);
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.repeat||e.metaKey||e.ctrlKey||e.altKey||panel.open||scene!=='play')return;
  if(e.key==='Escape'){e.preventDefault();return pause()}
  if(e.target.matches('input,textarea,select,summary'))return;
  if((e.key===' '||e.key==='Enter')&&!e.target.matches('button')){
    e.preventDefault();
    if(g.rescue)return continueRecovery();
    if(g.phase==='bid')return action('bid');
    if(g.phase==='feedback')return next();
    if(g.phase==='offer')return action('steal');
  }
  if((g.rescue||g.phase==='quiz')&&/^[123abc]$/i.test(e.key)){
    e.preventDefault();
    document.querySelectorAll('[data-answer]')['123abc'.indexOf(e.key.toLowerCase())%3]?.click();
  }
  if(e.key.toLowerCase()==='r')root.querySelector('.ear,.speak')?.click();
  if(e.key.toLowerCase()==='s'&&!g.rescue&&g.phase==='bid')action('pass');
});
panel.addEventListener('cancel',e=>{e.preventDefault();close()});
// Refresh the calendar at local midnight, including after a suspended tab wakes.
let calendarDay=new Date().toDateString(),calendarTimer;
function syncCalendar(){
  if(window.AuctionBackup?.reloading)return;
  clearTimeout(calendarTimer);
  const now=new Date(),day=now.toDateString();
  if(day!==calendarDay){
    calendarDay=day;
    J.restore(profile,now);storePrefs();
    if(panel.open&&content.querySelector('.notebook'))journal();
    refreshCounts();
    if(panel.open)panel.querySelector('.lib-wrap')?.dispatchEvent(new Event('datechange'));
  }
  const midnight=new Date(now);
  midnight.setHours(24,0,0,100);
  calendarTimer=setTimeout(syncCalendar,Math.max(1000,midnight-now));
}
syncCalendar();
document.addEventListener('visibilitychange',()=>{
  clock=performance.now();
  if(!document.hidden){syncCalendar();wake()}else clearSpeech();
  if(document.hidden&&scene==='play'&&!panel.open)pause();
});
window.addEventListener('pagehide',checkpoint);
function refreshCounts(){
  const {due,wrong}=L.summary();
  if(scene==='result')$('.result-nav [data-act=mistakes]').textContent='错词本 · '+wrong;
  if(scene!=='home')return;
  if($('.study-ribbon'))$('.study-ribbon').outerHTML=studyRibbon({due});
  for(const [act,value] of [['collection',due],['mistakes',wrong]]){
    const dock=$('.dock [data-act="'+act+'"]');
    dock.querySelector('b')?.remove();
    if(value)dock.insertAdjacentHTML('beforeend','<b>'+value+'</b>');
  }
}
window.AH={modal,close,speak,learned,listen,toast,paw,correctPulse,cat:reaction=>player(0,reaction),refreshCounts,refresh(){home();},practice(v,b){start(({mistakes:4,custom:3,review:5})[v],0,false,false,null,b)}};
if(android)window.AH.back=()=>{
  if(panel.open){close();return true}
  if(scene==='play'){pause();return true}
  if(scene==='result'){home();return true}
  return false;
};
$('.round').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg>';
Shop.init({profile,modal,btn,icon,coin,n,toast,commit:shopCommit});
home();S.enable(profile.sound);FX.enable(profile.motion);
switch(new URLSearchParams(location.search).get('view')){
  case 'review-demo': L.open('demo');break;
  case 'recap-demo': recapDemo();break;
  case 'badges': badgeAlbum();break;
  case 'career': career();break;
  case 'gavels': Shop.open('fx');break;
}
})();



