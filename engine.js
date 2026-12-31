/* 单词拍卖行 · 所有金额为虚拟金币。整局状态可序列化，时钟和界面由外层管理。 */
(function (root) {
'use strict';
const pick=a=>a[Math.floor(Math.random()*a.length)];
function shuffle(a){
  a=a.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
const types={
  plain:['普通拍品',1000,'选出正确的中文释义'],
  english:['翻译拍品',1200,'看中文，选英文'],
  box:['神秘盲盒',1800,'打开盲盒，看中文选英文'],
  diamond:['钻石拍品',3000,'看中文，选英文'],
  fake:['真假鉴定',1600,'选出正确的英文单词'],
  pair:['双生拍品',2000,'连续辨清两个词的含义'],
  revenge:['返场拍品',1200,'答对可追回上次用掉的金币'],
  golden:['黄金拍品',3200,'十连击奖励，答对有额外加成'],
  finale:['压轴拍品',4000,'连续选对三次，拿下压轴拍品']
};
// Seat numbers stay stable for cash and history. Only the three cat IDs are saved.
// join and interest govern participation, bid and premium set the target in hundreds.
// A favourite occasion adds one price step and a stronger chance to participate.
const npcs=[
  {id:'orange',name:'橘老板',trait:'专挑低价',line:'这个价，我要了！',
    join:.88,interest:-.20,bid:-.55,premium:1.25,adapt:.40,spread:3.2,lag:.07,skill:0},
  {id:'chestnut',name:'栗总',trait:'跟随出价',line:'你的出价我记住了。',
    join:.62,interest:.20,bid:.15,premium:2.05,adapt:1,spread:2.5,lag:0,skill:.07},
  {id:'mochi',name:'糯米酱',trait:'追逐珍品',line:'这件我要收藏！',
    join:.35,interest:.50,bid:.30,premium:2.75,adapt:.65,spread:4.3,lag:0,skill:-.055},
  {id:'pirate',name:'阿宝',trait:'盲盒猎手',line:'这次有宝藏！',
    join:.50,interest:.19,bid:-.25,premium:2.20,adapt:.55,spread:4,lag:.02,skill:-.04,
    favorite:g=>g.lot.kind==='box'},
  {id:'detective',name:'胡桃',trait:'擅长鉴伪',line:'我看出端倪了。',
    join:.53,interest:.18,bid:-.25,premium:1.9,adapt:.90,spread:2,lag:.08,skill:.08,
    favorite:g=>g.lot.kind==='fake'},
  {id:'chef',name:'可颂',trait:'偏爱普通品',line:'这件刚刚好。',
    join:.60,interest:-.10,bid:-.65,premium:1.60,adapt:.60,spread:2.3,lag:.05,skill:.04,
    favorite:g=>g.lot.kind==='plain'},
  {id:'bee',name:'小蜜',trait:'开场抢拍',line:'我先来啦！',
    join:.57,interest:.16,bid:-.15,premium:1.7,adapt:.60,spread:3.5,lag:-.04,skill:-.03,
    favorite:g=>g.index<Math.ceil(g.items.length/3)},
  {id:'pilot',name:'飞仔',trait:'出手迅速',line:'手慢就归我咯！',
    join:.65,interest:.05,bid:.35,premium:1.85,adapt:.40,spread:3.1,lag:-.12,skill:-.055},
  {id:'artist',name:'斑斑',trait:'爱收钻石',line:'好漂亮，归我啦！',
    join:.46,interest:.24,bid:-.10,premium:2.25,adapt:.45,spread:3.8,lag:.03,skill:.01,
    favorite:g=>g.lot.kind==='diamond'},
  {id:'professor',name:'墨墨',trait:'精通翻译',line:'这个词我熟。',
    join:.51,interest:.22,bid:-.35,premium:1.85,adapt:.95,spread:1.8,lag:.08,skill:.085,
    favorite:g=>g.lot.kind==='english'},
  {id:'clock',name:'钟叔',trait:'后程发力',line:'时机到了。',
    join:.47,interest:.18,bid:-.35,premium:2.05,adapt:.85,spread:2.6,lag:.02,skill:.035,
    favorite:g=>g.index>=Math.floor(g.items.length*2/3)},
  {id:'lion',name:'醒狮',trait:'落后猛追',line:'我可要反超了！',
    join:.56,interest:.17,bid:-.15,premium:2.15,adapt:.60,spread:3.3,lag:-.05,skill:-.035,
    favorite:(_,rank)=>rank>=2}
].map(cat=>({...cat,skin:cat.id}));
const cats=new Map(npcs.map(cat=>[cat.id,cat]));
const oldLineup=['orange','chestnut','mochi'];
const seats=[1,2,3];
const npc=(g,i)=>cats.get(g?.npcs?.[i-1])||cats.get(oldLineup[i-1]);
const people=g=>['你',...seats.map(i=>npc(g,i).name)];
const bonus=n=>n>=8?1:n>=5?.5:n>=3?.25:n>=2?.1:0;
const normalize=t=>String(t).trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
const canMakeDecoys=item=>/^[a-zA-Z][a-zA-Z' -]{2,25}$/.test(item.word);
// Revisit a word from this round. Never swap out the scheduled word or inject
// an unrelated pair from another deck. Prefer a matching initial when possible.
function mateFor(g,item){
  const word=normalize(item.word);
  const choices=g.items.slice(0,g.index).filter(other=>
    normalize(other.word)!==word&&other.meaning!==item.meaning&&hasBook(other)===hasBook(item));
  const similar=choices.filter(other=>normalize(other.word)[0]===word[0]);
  return pick(similar.length?similar:choices)||null;
}
function decoys(word){
  const indexes=Array.from(word,(_,i)=>i).filter(i=>/[a-z]/i.test(word[i]));
  const candidates=new Map(), key=normalize(word);
  const propose=value=>{
    const k=normalize(value);
    if(k!==key&&!['quite','quiet','invitee'].includes(k))candidates.set(k,value);
  };
  for(const i of shuffle(indexes)){
    const pre=word.slice(0,i),post=word.slice(i+1);
    if(/[a-z]/i.test(word[i+1]||'')&&word[i]!==word[i+1])propose(pre+word[i+1]+word[i]+post.slice(1));
    propose(pre+word[i]+word[i]+post);
  }
  if(candidates.size<2)for(const vowel of 'aeiou')propose(word[0]+vowel+word.slice(1));
  return [...candidates.values()].slice(0,2);
}
function englishOptions(item){
  const options=[item.word];
  function add(word){
    if(word && options.length<3 && !options.some(x=>normalize(x)===normalize(word)))options.push(word);
  }
  for(const word of item.foils||[])add(word);
  // Early saved twin cards had no English alternatives.
  if(options.length<3){
    const book=root.AuctionBooks;
    for(let i=0;book&&i<4&&options.length<3;i++)add(book.brief(item.book??0,i)?.word);
    if(options.length<3)for(const word of decoys(item.word))add(word);
  }
  return options;
}
function issue(g,mode,item,extra){
  const key=['meaning','pair'].includes(mode)?item.meaning:item.word;
  const opts=mode==='english'?englishOptions(item)
    :mode==='fake'?[key,...decoys(key)]
    :mode==='pair'?[key,extra.meaning]
    :[key,...item.wrong];
  g.q={mode,item,opts:shuffle(opts),key};
  g.remaining=(g.limit||0)*1000;
}
function stagesFor({item,kind,previous}){
  if(kind==='pair')return ['pair','pair'];
  if(kind==='finale')return ['meaning','english',canMakeDecoys(item)?'fake':'meaning'];
  if(kind==='fake')return [canMakeDecoys(item)?'fake':'english'];
  if(kind==='revenge')return [previous==='meaning'?'english':'meaning'];
  return [kind==='plain'?'meaning':'english'];
}
function prepare(g){
  const prompt=root.AuctionJournal?.prompt(g);
  g.stages=prompt==='listen'?['meaning']:prompt==='context'?['english']:stagesFor(g.lot);
  g.step=0;
  issue(g,g.stages[0],g.lot.item,g.lot.mate);
}
function asset(item,kind){
  const value=kind==='golden'?1200:kind==='diamond'?900:300;
  return {item,kind,value,sold:false};
}
// Different books can share both spelling and gloss but need different audio and progress.
const hasBook=item=>Number.isInteger(item.book)&&Number.isInteger(item.idx);
const reviewKey=item=>hasBook(item)?'b:'+item.book+':'+item.idx:'w:'+normalize(item.word);
function cardRef(item){
  const {word,meaning,book,idx}=item;
  // null marks a free/custom card. Older saves omitted the source altogether.
  return hasBook(item)?{word,meaning,book,idx}:{word,meaning,book:null};
}
function historyCard(g,row){
  const {word,meaning,book,idx}=row;
  if(hasBook(row))return g.items.find(item=>item.book===book&&item.idx===idx)||root.AuctionBooks?.item(book,idx);
  const matches=item=>item&&(book!==null||!hasBook(item))&&item.word===word&&item.meaning===meaning;
  const known=g.items.find(matches)||[g.lot.item,g.lot.mate,g.q?.item].find(matches)||
    g.retries.find(row=>matches(row.item))?.item||g.assets?.find(row=>matches(row.item))?.item;
  if(known)return known;
  if(word&&meaning)return {word,meaning,pos:'',example:'',note:'',level:g.deck};
}
// Keep the most recent answer per entry in chronological order, including side questions.
function rememberAnswer(g,item,ok){
  const key=reviewKey(item);
  g.reviews=g.reviews.filter(row=>reviewKey(row)!==key);
  g.reviews.push({...cardRef(item),ok});
}
function updateRally(g){
  // A bid is prepaid. Restoring a quiz must never unlock a bonus for that temporary debit.
  const settled=g.cash[0]+(g.phase==='quiz'?g.paid:0);
  if(settled>=3000)g.rally=false;
  else if(settled<1000&&g.cash.slice(1).every(cash=>cash>=settled))g.rally=true;
  if(!g.rally)g.rallyStreak=0;
}
function gain(g,price,steal=false){
  const base=steal?Math.round(g.lot.value/2):g.lot.value-price;
  const perk=Math.round(base*bonus(g.combo+1)),refund=g.lot.debt||0;
  const rally=g.rally?Math.round(base*.5):0,streak=g.rally&&g.rallyStreak===2?500:0;
  return {base,perk,refund,rally,streak,amount:base+perk+refund+rally+streak};
}
// Migrate an in-flight lot without bidding again or resetting a completed stage.
function upgrade(g){
  const oldMode=mode=>mode==='context'||mode==='spell';
  // Old games used fixed seats. Do not redraw opponents or the pending bid on reload.
  if(!Array.isArray(g.npcs)||g.npcs.length!==3||new Set(g.npcs).size!==3||!g.npcs.every(id=>cats.has(id)))
    g.npcs=oldLineup.slice();
  if(![0,1,2,3].includes(g.difficulty))g.difficulty=1;
  if(![0,3,6,10].includes(g.limit))g.limit=6;
  const left=Number.isFinite(g.remaining)?g.remaining:g.limit*1000;
  delete g.draft;
  if(g.lot.kind==='context')g.lot.kind='english';
  for(const row of g.history)if(row.kind==='context')row.kind='english';
  for(const row of [g.lot,...g.retries])if(oldMode(row.previous))row.previous='english';
  if(!g.q)g.stages=[];
  else if(g.stages.some(oldMode)||oldMode(g.q.mode)){
    g.stages=stagesFor(g.lot);
    if(g.q.mode!==g.stages[g.step])issue(g,g.stages[g.step],g.q.item,g.lot.mate);
  }
  g.remaining=g.phase==='quiz'?Math.min(g.limit*1000,Math.max(0,left)):0;
  g.aids??=0;g.rescue??=null;g.insured??=false;
  // A displayed answer in an older save was already settled before rewards existed.
  if(g.rescue?.type==='recap'&&g.rescue.result)g.rescue.result.amount??=0;
  g.extras??=[];g.income??=g.extras.reduce((sum,entry)=>sum+entry.amount,0);
  g.rally??=false;g.rallyStreak??=0;
  if(!Array.isArray(g.reviews)){
    g.reviews=[];
    for(const row of g.history)if(row.type==='win'||row.type==='miss')rememberAnswer(g,historyCard(g,row)||row,row.type==='win');
  }else{
    for(const row of g.reviews)if(row.book===undefined)Object.assign(row,cardRef(historyCard(g,row)||row));
  }
  if(!Array.isArray(g.assets)){
    g.assets=[];
    for(const row of g.history)if(row.type==='win'&&!row.steal&&row.paid>0){
      const item=historyCard(g,row);
      if(item)g.assets.push(asset(item,row.kind));
    }
  }
  updateRally(g);
  return g;
}
// These rooms have fixed clocks. All times here are in milliseconds, including
// the reaction window at 900, before the first price change (delay + interval).
const roomPace={
  2:{name:'极速',interval:320,delay:120,warning:220,boost:1.1,rush:.07,premium:.26,counter:.20,opening:290,jitter:120},
  3:{name:'闪电',interval:200,delay:80,warning:140,boost:1.2,rush:.18,premium:.45,counter:.27,opening:175,jitter:85}
};
function rivals(g){
  // Commit before bidding starts. Only public, settled purchases inform the forecast.
  const d=g.difficulty??1, pace=roomPace[g.room], heat=Math.min(1,(g.lot.value-1000)/2000);
  const paid=g.history.slice(-5).filter(row=>row.paid>0&&!row.steal);
  const forecast=paid.length?
    (paid.reduce((sum,row)=>sum+row.paid,0)+paid.at(-1).paid)/(100*(paid.length+1)):0;
  const fastBuyer=d===3&&forecast>=8 ? .24+Math.min(1,forecast-8)*.19 : 0;
  const rushChance=pace
    ? pace.rush+pace.premium*heat+pace.counter*Math.max(0,(forecast-7)/2)
    : (d===2 ? .22 : .44)*heat+fastBuyer;
  const opening=d>=2 && Math.random()<Math.min(.83,rushChance) && g.index>0;
  const ceiling=opening ? 9 : pace ? 8 : g.index===0 ? [3,3,7,8][d] : d===0 ? 6 : 8;
  const minimum=pace ? (opening ? 9 : 6) : 1;
  const offers=[];
  for(const id of seats){
    const cash=g.cash[id];
    if(cash<100)continue;
    const rank=g.cash.filter(value=>value>cash).length;
    const pressure=rank*.22, reserve=Math.max(0,1-cash/2500);
    const cat=npc(g,id),favorite=cat.favorite?.(g,rank)?1:0;
    const join=cat.join+cat.interest*heat+favorite*.3+(d-1)*.055+pressure*.12-reserve*.35;
    const target=[2.15,3.45,4.65,5.95][d]+cat.bid+heat*cat.premium+pressure+favorite+(pace?.boost??0);
    const adapt=forecast?[0,.13,.45,.78][d]*cat.adapt:0;
    const adjustment=adapt*Math.max(-1,forecast+.9-target);
    const variation=(Math.random()-.5)*cat.spread;
    const units=Math.round(target+adjustment+variation-reserve*2);
    const price=100*Math.min(ceiling,Math.floor(cash/100),Math.max(minimum,units));
    // Delay is a fraction of one price step. At 900 the clock starts on reveal.
    const delay=price===900?
      (pace ? (pace.opening+Math.random()*pace.jitter)/pace.interval :
        (d===3?260+Math.random()*190:380+Math.random()*290)/680):
      [.52,.36,.25,.19][d]+cat.lag+Math.random()*.33;
    offers.push({id,price,delay,ready:Math.random()<join});
  }
  const eager=offers.filter(r=>r.ready);
  const rival=(eager.length?eager:offers).sort((a,b)=>b.price-a.price||a.delay-b.delay)[0];
  if(!rival)return {id:0,price:0,ok:false,delay:1};
  const {id,price,delay}=rival;
  const skill=npc(g,id).skill;
  const deck=[.04,.01,0,-.04,-.025][g.lot.item.book]??0;
  const penalty=g.lot.kind==='finale' ? .12 : g.lot.kind==='pair' ? .055 : 0;
  const accuracy=[.55,.72,.865,.965][d]+(skill+deck-penalty)*[1,1,.65,.18][d];
  return {id,price,delay,ok:Math.random()<Math.min(.98,accuracy)};
}
function next(g){
  if(g.rescue||!['idle','feedback'].includes(g.phase))return;
  g.insured=false;
  g.index++;
  if(g.index>=g.items.length){g.phase='result';return}
  const n=g.index+1,last=n===g.items.length;
  let item=g.items[g.index],kind='plain',mate=null,previous='',debt=0;
  const owed=g.course?-1:g.retries.findIndex(r=>r.at<=g.index);
  if(last&&n>=4)kind='finale';
  else if(g.gold){kind='golden';g.gold=false}
  else if(owed!==-1){
    const retry=g.retries.splice(owed,1)[0];
    item=retry.item;debt=retry.debt;previous=retry.previous;kind='revenge';
  }else if(n===3||n===14)kind='box';
  else if(n===5||n===12||n===23||n===27)kind='diamond';
  else if(n===7||n===16||n===22)kind='fake';
  else if(n===9||n===18||n===26)kind='pair';
  else if(n%2===0)kind='english';
  if(kind==='pair'&&g.course)kind='english';
  if(kind==='pair'){
    mate=mateFor(g,item);
    if(!mate)kind='plain';
  }
  if(kind==='fake'&&!canMakeDecoys(item))kind='english';
  g.lot={item,kind,mate,debt,previous,value:types[kind][1]};
  g.rival=rivals(g);g.step=0;g.elapsed=0;g.price=900;g.paid=0;g.phase='bid';
  g.steal=false;g.q=null;g.feedback=null;g.stages=[];
  const pace=roomPace[g.room];
  g.delay=pace ? pace.delay+(g.index===0?pace.interval/4:0) : (g.index===0&&g.difficulty<3?1600:520)*g.speed;
  g.interval=pace?.interval??680*g.speed;
  const drops=9-g.rival.price/100;
  g.deadline=(drops===0?0:g.delay)+g.interval*(drops+(g.rival.id?g.rival.delay:0));
}
function start(items,deck,size=20,speed=1,due=()=>false,difficulty=1,limit=0,room=0){
  if(!items.length)throw new Error('没有可用词条');
  const repeat=shuffle(items.filter(due)).slice(0,Math.ceil(size*.4));
  const others=shuffle(items.filter(i=>!repeat.includes(i)));
  const selected=shuffle([...repeat,...others.slice(0,Math.max(0,size-repeat.length))]);
  return fresh(selected,deck,speed,difficulty,limit,shuffle([...cats.keys()]).slice(0,3),room);
}
// Start over from this exact deal, even if practice sources or due dates have changed.
function restart(old,{speed,difficulty,limit}=old){
  const g=fresh(old.items.slice(),old.deck,speed,difficulty,limit,old.npcs.slice(),old.room);
  for(const field of ['fee','practice','filter','easy','challenge']){
    if(Object.hasOwn(old,field))g[field]=old[field];
  }
  if(old.course)g.course={book:old.course.book,stage:old.course.stage};
  return g;
}
function fresh(items,deck,speed,difficulty,limit,npcs,room=0){
  const g={deck,room,difficulty:[0,1,2,3].includes(difficulty)?difficulty:1,
    limit:[0,3,6,10].includes(limit)?limit:0,remaining:0,
    items,
    speed,phase:'idle',index:-1,cash:[10000,10000,10000,10000],combo:0,best:0,wins:0,misses:0,steals:0,cheap:0,revenges:0,attempts:0,
    npcs,retries:[],gold:false,history:[],newWords:0,
    aids:0,assets:[],income:0,extras:[],reviews:[],rescue:null,rally:false,rallyStreak:0,insured:false};
  next(g);return g;
}
function bid(g){
  if(g.rescue||g.phase!=='bid'||g.cash[0]<g.price)return false;
  g.paid=g.price;g.cash[0]-=g.paid;g.phase='quiz';prepare(g);return true;
}
function lost(g,pass){
  if(g.rescue||g.phase!=='bid')return;
  const {id,price,ok}=g.rival;
  if(id)g.cash[id]+=ok?g.lot.value-price:-price;
  g.price=price;g.pass=pass;
  if(id&&!ok&&!pass){g.phase='offer';return}
  feedback(g,{type:pass?'pass':id?'rival':'empty',amount:0,id,ok,price});
}
function tick(g,delta,record){
  if(g.rescue)return;
  if(g.phase==='quiz'&&g.limit){
    g.remaining=Math.max(0,g.remaining-Math.max(0,delta));
    if(!g.remaining)return answer(g,null,record);
    return;
  }
  if(g.phase!=='bid')return;
  g.elapsed+=delta;
  g.price=Math.max(100,900-Math.floor(Math.max(0,g.elapsed-g.delay)/g.interval)*100);
  if(g.elapsed>=g.deadline)lost(g,false);
}
function steal(g,take){
  if(g.phase!=='offer')return;
  if(!take){feedback(g,{type:'pass',amount:0,id:g.rival.id,ok:false,price:g.price});return}
  g.phase='quiz';g.steal=true;prepare(g);
}
function feedback(g,details){
  g.remaining=0;
  details.insurance??=0;
  g.phase='feedback';g.elapsed=0;g.feedback=details;g.hold=details.type==='miss';
  const actual=details.type==='miss'?g.q.item:g.lot.item;
  g.history.push({...details,...cardRef(actual),kind:g.lot.kind,paid:g.paid});
  updateRally(g);
}
function answer(g,value,record=()=>{},nextLimit=g.limit){
  if(g.phase!=='quiz')return;
  const timeout=!!g.limit&&g.remaining<=0;
  const q=g.q,ok=!timeout&&normalize(value)===normalize(q.key);
  rememberAnswer(g,q.item,ok);
  const last=g.step===g.stages.length-1;
  if(ok&&!last){
    record(q.item,true,q.mode,0);
    g.step++;
    g.limit=nextLimit;
    const second=g.lot.kind==='pair';
    issue(g,g.stages[g.step],second?g.lot.mate:g.lot.item,second?g.lot.item:null);
    return 'stage';
  }
  g.attempts++;
  if(ok){
    const reward=gain(g,g.paid,g.steal);
    g.combo++;g.wins++;g.best=Math.max(g.best,g.combo);
    if(g.rally)g.rallyStreak=(g.rallyStreak+1)%3;
    if(g.combo%10===0){g.gold=true}
    g.cash[0]+=reward.amount+g.paid;
    if(g.steal)g.steals++;
    else{
      g.assets.push(asset(g.lot.item,g.lot.kind));
      if(g.paid<=300)g.cheap++;
    }
    if(reward.refund)g.revenges++;
    record(q.item,true,q.mode,reward.amount);
    feedback(g,{type:'win',...reward,steal:g.steal});
    return 'win';
  }
  g.combo=0;g.rallyStreak=0;g.misses++;
  const insurance=g.insured?g.paid:0,amount=insurance-g.paid;
  g.cash[0]+=insurance;
  record(q.item,false,q.mode,amount);
  if(!g.course&&!insurance&&g.index+2<g.items.length-1)g.retries.push({item:q.item,previous:q.mode,at:g.index+2,debt:g.paid});
  feedback(g,{type:'miss',timeout,amount,insurance,steal:g.steal,chosen:timeout?'':value,wrongWord:q.item.word});
  return 'miss';
}
// Side questions have their own timer and feedback. The current lot stays exactly as it was.
const aidRewards=[300,300,500,800,1200,2000];
function rescueCards(g,total){
  const cards=[],seen=new Set();
  function add(item){
    if(cards.length===total||!item||seen.has(reviewKey(item)))return;
    cards.push(item);
    seen.add(reviewKey(item));
  }
  // Retry unresolved mistakes first. Fill from unseen cards, then the earliest correct answers.
  for(let i=g.reviews.length-1;i>=0&&cards.length<total;i--)
    if(!g.reviews[i].ok)add(historyCard(g,g.reviews[i]));
  if(cards.length<total){
    const reviewed=new Set(g.reviews.map(reviewKey));
    for(const item of shuffle(g.items)){
      if(!reviewed.has(reviewKey(item))&&(g.phase!=='bid'||reviewKey(item)!==reviewKey(g.lot.item)))add(item);
      if(cards.length===total)break;
    }
    for(const row of g.reviews){
      if(cards.length===total)break;
      if(row.ok)add(historyCard(g,row));
    }
    add(g.lot.item);
  }
  return Array.from({length:total},(_,i)=>cards[i%cards.length]);
}
function rescueQuestion(r){
  const item=r.items[r.step];
  const mode=item.wrong?.length===2?'meaning':'english';
  issue(r,mode,item);
  r.result=null;
}
function beginRescue(g,type,index){
  if(g.rescue||!(g.phase==='bid'||(g.phase==='feedback'&&g.index+1<g.items.length)))return false;
  if(type==='aid'){
    if(g.cash[0]>=100||g.aids>=2)return false;
    g.aids++;
  }else if(type==='pawn'){
    if(!Number.isInteger(index)||!g.assets[index]||g.assets[index].sold)return false;
  }else if(type==='work'){
    if(g.cash[0]>=900)return false;
  }else return false;
  const total=type==='aid'?5:1;
  const items=type==='pawn'?[g.assets[index].item]:rescueCards(g,total);
  g.rescue={type,index:type==='pawn'?index:-1,items,limit:type==='aid'?3:0,step:0,total,correct:0};
  rescueQuestion(g.rescue);
  return true;
}
function rescueAnswer(g,value,record=()=>{}){
  const r=g.rescue;
  if(!r||r.type==='recap'||r.result)return;
  const {q,type}=r,timeout=value===null||(r.limit>0&&r.remaining<=0);
  const ok=!timeout&&normalize(value)===normalize(q.key);
  rememberAnswer(g,q.item,ok);
  if(ok)r.correct++;
  const done=r.step+1===r.total;
  let amount=0;
  if(done&&type==='aid')amount=aidRewards[r.correct];
  if(ok&&type==='work')amount=100;
  if(ok&&type==='pawn'){
    const a=g.assets[r.index];
    a.sold=true;amount=a.value;
  }
  if(amount){
    g.cash[0]+=amount;g.income+=amount;
    const entry={type,amount,index:g.index};
    if(type!=='aid')entry.word=q.item.word;
    g.extras.push(entry);
    updateRally(g);
  }
  r.remaining=0;
  r.result={ok,timeout,chosen:timeout?'':value,amount,done};
  // A five-question payout belongs to the round, not the final word.
  record(q.item,ok,q.mode,type==='aid'?0:amount);
  return r.result;
}
function rescueNext(g){
  const r=g.rescue;
  if(!r?.result||r.type==='recap')return false;
  if(r.result.done)g.rescue=null;
  else{r.step++;rescueQuestion(r)}
  return true;
}
function ranking(g){return [0,1,2,3].sort((a,b)=>g.cash[b]-g.cash[a])}
root.AuctionEngine={types,roomPace,people,npc,npcs,bonus,normalize,start,restart,next,tick,bid,lost,steal,answer,ranking,stagesFor,upgrade,pick,shuffle,
  gain,beginRescue,rescueAnswer,rescueNext};
})(typeof window!=='undefined'?window:globalThis);
