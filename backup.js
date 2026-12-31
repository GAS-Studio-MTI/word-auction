/* 单词拍卖行 · 本地备份。只迁移已知存档字段，文件中不保留设备的存储前缀。 */
(() => {
'use strict';
const PROFILE='.v2.profile', GAME='.v2.save', LIB=':library:1', PAGE=':books:1:';
const LIMIT=12*1024*1024, VERSION=1;
const prefKeys=['size','speed','difficulty','limit','rate','voice','sound','motion','vibration','auto',
  'autoRead','softMode','fxVolume','voiceVolume','challenge'];
const prefix=()=>window.AuctionLibrary.storagePrefix;
const books=()=>window.AuctionCampaign.books;
const phases=['bid','quiz','offer','feedback'];
const formats=['classic','mix','listen','context'];
const modes=['meaning','english','fake','pair','context','spell'];
const isObject=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const int=(n,high=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=high;
const list=(a,max)=>Array.isArray(a)&&a.length<=max;
const id=s=>typeof s==='string'&&/^[a-z0-9_-]{1,80}$/i.test(s);
const str=(s,n)=>typeof s==='string'&&s.trim()!==''&&s.length<=n;
const when=(o,k,fn)=>!(k in o)||fn(o[k]);
const validBook=b=>int(b,books().length-1);
const validStage=c=>isObject(c)&&validBook(c.book)&&int(c.stage,books()[c.book].stages-1);
const validRoom=i=>int(i,3);
const check=(ok,message)=>{if(!ok)throw new Error(message||'文件里的记录不完整，请重新导出备份。')};
const day=/^\d{4}-\d{1,2}-\d{1,2}$/;
function parse(text){
  try{return JSON.parse(text)}
  catch{throw Error('文件读不出来。请选游戏导出的 JSON 备份。')}
}
// These strings can be displayed later in many screens. Disallow markup,
// formatting controls, prototype keys and excessively nested input throughout.
function safe(value,depth=0){
  check(depth<=12);
  if(typeof value==='string')check(value.length<=2048&&!/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(value));
  else if(typeof value==='number')check(Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER);
  else if(Array.isArray(value)){
    check(value.length<=50000);
    for(const v of value)safe(v,depth+1);
  }else if(isObject(value)){
    const keys=Object.keys(value);
    check(keys.length<=256);
    for(const key of keys){
      check(/^[a-zA-Z0-9_-]{1,50}$/.test(key)&&!Object.prototype.hasOwnProperty.call(Object.prototype,key));
      safe(value[key],depth+1);
    }
  }
}
function validateProfile(p){
  check(isObject(p)&&int(p.vault));
  for(const key of ['earned','tickets','games','best','combo'])check(when(p,key,v=>int(v)));
  for(const key of ['book','homeBook'])check(when(p,key,b=>b===null||validBook(b)));
  check(!p.lastCourse||validStage(p.lastCourse)&&validRoom(p.lastCourse.room));
  check(!p.settled||id(p.settled));
  check(when(p,'room',validRoom)&&when(p,'venue',v=>int(v,5)));
  check(when(p,'venues',a=>list(a,6)&&a.every(v=>int(v,5))));
  check(when(p,'size',n=>[5,10,20,30].includes(n))&&when(p,'difficulty',validRoom));
  check(when(p,'speed',n=>[.7,1,1.5].includes(n))&&when(p,'limit',n=>[0,3,6,10].includes(n)));
  check(when(p,'rate',n=>[.8,1,1.15].includes(n))&&when(p,'challenge',c=>formats.includes(c)));
  for(const key of ['sound','motion','vibration','auto','autoRead','softMode'])check(when(p,key,v=>typeof v==='boolean'));
  for(const key of ['fxVolume','voiceVolume'])check(when(p,key,v=>int(v,100)));
  if(p.easyDay)check(day.test(p.easyDay.day)&&int(p.easyDay.used));
  if(p.stars){
    check(list(p.stars,books().length));
    p.stars.forEach((scores,b)=>check(list(scores,books()[b].stages)&&scores.every(n=>int(n,3)&&n>0)));
  }
  if(p.roomStars){
    check(list(p.roomStars,books().length));
    p.roomStars.forEach((stages,b)=>check(list(stages,p.stars?.[b]?.length||0)&&
      stages.every((r,s)=>list(r,4)&&r.length===4&&r.every(n=>int(n,p.stars[b][s])))));
  }
  if(p.shop){
    const outfit=o=>isObject(o)&&['skin','fx','title'].every(k=>when(o,k,id));
    check(outfit(p.shop));
    for(const k of ['owned','wishes'])check(when(p.shop,k,a=>list(a,256)&&a.every(id)));
    check(when(p.shop,'outfits',a=>list(a,3)&&a.every(o=>o===null||outfit(o))));
  }
  if(p.daily){
    const {target,days}=p.daily;
    check([5,10,20,30].includes(target)&&isObject(days));
    for(const [d,row] of Object.entries(days)){
      check(day.test(d)&&isObject(row));
      for(const k of ['count','right','attempts','reviews','goal'])check(when(row,k,v=>int(v)));
      check(when(row,'words',a=>list(a,20000)&&a.every(w=>str(w,160))));
    }
  }
}
function card(t,play=false){
  check(isObject(t)&&str(t.word,160)&&str(t.meaning,512));
  if(t.book!=null)check(validBook(t.book)&&int(t.idx,books()[t.book].count-1));
  if(t.level!=null)check(int(t.level,8));
  for(const k of ['pos','ipa','full','example','note'])check(when(t,k,v=>typeof v==='string'));
  for(const k of ['foils','wrong'])check(when(t,k,a=>list(a,8)&&a.every(s=>str(s,512))));
  if(play)check(t.wrong?.length===2);
}
function question(q){
  check(isObject(q)&&modes.includes(q.mode)&&list(q.opts,6)&&q.opts.length>=2&&q.opts.includes(q.key));
  check(q.opts.every(s=>str(s,512)));
  card(q.item,true);
}
function validateGame(g,p){
  check(isObject(g)&&phases.includes(g.phase)&&validRoom(g.room)&&int(g.deck,6));
  check(list(g.items,30)&&int(g.index,g.items.length-1));
  g.items.forEach(t=>card(t,true));
  check(!g.id||id(g.id));
  check(list(g.cash,4)&&g.cash.length===4&&g.cash.every(n=>int(n)));
  const lotType=k=>k==='context'||Object.prototype.hasOwnProperty.call(window.AuctionEngine.types,k);
  check(isObject(g.lot)&&lotType(g.lot.kind)&&int(g.lot.value));
  card(g.lot.item,true);
  if(g.lot.kind==='pair'||g.lot.mate)card(g.lot.mate,true);
  check(isObject(g.rival)&&validRoom(g.rival.id)&&int(g.rival.price,900));
  check(list(g.stages,3)&&g.stages.every(k=>modes.includes(k)));
  check(list(g.history,30)&&g.history.length===g.index+Number(g.phase==='feedback'));
  for(const t of g.history){card(t);check(lotType(t.kind)&&int(t.paid,900)&&Number.isSafeInteger(t.amount))}
  check(list(g.retries,30));
  for(const r of g.retries){check(isObject(r)&&int(r.at)&&int(r.debt));card(r.item,true)}
  for(const k of ['assets','extras','reviews'])check(when(g,k,a=>list(a,1000)&&a.every(isObject)));
  for(const a of g.assets||[]){card(a.item,true);check(int(a.value))}
  for(const t of g.reviews||[])card(t);
  for(const r of g.extras||[])check(int(r.amount)&&['aid','work','pawn','recap'].includes(r.type));
  check(when(g,'challenge',c=>formats.includes(c)));
  check(when(g,'learningErrors',a=>list(a,30)&&a.every(t=>str(t,160))));
  check(when(g,'filter',b=>b==null||b==='custom'||validBook(b)));
  for(const key of ['price','paid','combo','best','wins','misses','step','attempts'])check(int(g[key]));
  for(const key of ['fee','aids','income','rallyStreak','newWords','cheap','steals','revenges'])check(when(g,key,n=>int(n)));
  for(const key of ['elapsed','delay','interval','deadline','remaining'])check(when(g,key,n=>Number.isFinite(n)&&n>=0));
  check(g.interval>0&&[.7,1,1.5].includes(g.speed));
  if(g.course){
    check(validStage(g.course)&&g.course.stage<=(p.stars?.[g.course.book]?.length||0));
    for(const k of ['checked','first'])check(when(g.course,k,v=>int(v,g.items.length)));
  }
  if(g.phase==='feedback'){
    const f=g.feedback;
    check(isObject(f)&&['win','pass','empty','miss','rival'].includes(f.type)&&Number.isSafeInteger(f.amount));
    if(f.type==='win'||f.type==='miss')check(g.q);
  }
  if(g.phase==='quiz'||g.q){question(g.q);check(int(g.step,g.stages.length-1))}
  if(g.rescue){
    const r=g.rescue;
    check(['aid','work','pawn','recap'].includes(r.type)&&int(r.total,30));
    question(r.q);
    if(r.result)check(isObject(r.result)&&typeof r.result.done==='boolean'&&typeof r.result.ok==='boolean');
    if(r.type==='recap'){
      check(g.course&&list(r.queue,30)&&r.queue.every(row=>isObject(row)&&int(row.i,g.items.length-1)));
      check(r.queue.length||r.result?.done);
    }else{
      check(list(r.items,5)&&r.total===r.items.length&&int(r.step,r.total-1)&&int(r.correct,r.total));
      r.items.forEach(t=>card(t,true));
      if(r.type==='pawn')check(int(r.index,g.assets?.length-1));
    }
  }
}
function validateLibrary(data,stats){
  check(isObject(data)&&(Array.isArray(data.custom)||Array.isArray(data.log)));
  const {custom=[],log=[]}=data;
  check(list(custom,500)&&(!custom.length||custom.length>=4)&&list(log,50000));
  for(const t of custom){
    card(t);
    check(t.word.length<=40&&t.meaning.length<=64&&/^[A-Za-z][A-Za-z0-9 .'-]*$/.test(t.word)&&/[\u3400-\u9fff]/.test(t.meaning));
  }
  stats.custom=custom.length;
  for(const r of log){
    check(isObject(r));
    card(r.item);
    for(const k of ['wins','losses','days','reviews','next','lastWin','updated'])check(when(r,k,n=>int(n)));
    check(when(r,'stage',n=>int(n,4))&&when(r,'modes',a=>list(a,6)&&a.every(m=>modes.includes(m))));
    check(when(r,'profit',Number.isFinite)&&when(r,'wrong',w=>typeof w==='boolean'));
    if(r.wins)stats.owned++;
    if(r.wrong&&r.item.level===3)stats.wrong++;
  }
}
function pageStats(key,text,stats){
  const [header,body,...rest]=text.split('\n');
  check(!rest.length&&body);
  const h=parse(header),rows=parse(body);
  check(isObject(h)&&list(rows,64)&&isObject(h.schedule)&&int(h.legendary,64));
  const [,b,start]=/^:books:1:(\d+):(\d+)$/.exec(key);
  const slots=new Set(),schedule={};
  let owned=0,wrong=0;
  for(const row of rows){
    check(list(row,10)&&row.length===10&&row.every((n,i)=>i===3?Number.isFinite(n):int(n)));
    const [slot,wins,losses,,flags,,,next]=row;
    check(slot<64&&!slots.has(slot)&&slot+Number(start)<books()[b].count&&flags<640&&(wins||losses));
    slots.add(slot);
    if(wins)owned++;
    if(flags&64)wrong++;
    else schedule[next]=(schedule[next]||0)+1;
  }
  check(owned===h.owned&&wrong===h.wrong&&h.legendary<=owned&&
    Object.keys(schedule).length===Object.keys(h.schedule).length&&Object.keys(schedule).every(k=>schedule[k]===h.schedule[k]));
  stats.owned+=owned;
  stats.wrong+=wrong;
}
function keys(){
  const names=new Set([PROFILE,GAME,LIB]);
  for(const {id,count} of books())for(let i=0;i<count;i+=64)names.add(PAGE+id+':'+i);
  return names;
}
function snapshot(storage){
  const data={};
  for(const key of keys()){
    const text=storage.getItem(prefix()+key);
    if(text!==null)data[key]=text;
  }
  return data;
}
function inspect(data){
  const allowed=keys(),stats={stages:0,owned:0,wrong:0,custom:0,clothes:0,days:0,vault:0,game:'无'};
  check(isObject(data)&&typeof data[PROFILE]==='string');
  const p=parse(data[PROFILE]);
  safe(p);validateProfile(p);
  stats.stages=p.stars?.reduce((n,a)=>n+a.length,0)||0;
  stats.vault=p.vault;
  stats.clothes=p.shop?.owned?.length||0;
  stats.days=Object.values(p.daily?.days||{}).filter(d=>d.count>0).length;
  for(const [key,text] of Object.entries(data)){
    check(allowed.has(key)&&typeof text==='string');
    if(key===GAME){
      const g=parse(text);
      safe(g);validateGame(g,p);
      if(!g.id||g.id!==p.settled)stats.game=(g.course?books()[g.course.book].name+'第 '+(g.course.stage+1)+' 关':'练习局')+' · '+(g.index+1)+'/'+g.items.length;
    }else if(key===LIB){
      const lib=parse(text);
      safe(lib);validateLibrary(lib,stats);
    }else if(key!==PROFILE)pageStats(key,text,stats);
  }
  return stats;
}
// A checksum catches truncated or damaged downloads. It is not authentication.
// The backup version pins the book order. Also check the five deck sizes.
function checksum(value){
  const text=JSON.stringify(value);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}
const edition=()=>books().map(b=>b.count).join('-');
function pack(data){
  inspect(data);
  const file={format:'word-auction',version:VERSION,books:edition(),savedAt:Date.now(),data};
  const text=JSON.stringify({...file,checksum:checksum(file)});
  check(new Blob([text]).size<=LIMIT,'备份超过了 12 MB，暂时无法导出。');
  return text;
}
function unpack(text){
  check(typeof text==='string'&&text.length<=LIMIT,'请选择不超过 12 MB 的 JSON 存档。');
  const file=parse(text.replace(/^\uFEFF/,''));
  check(isObject(file)&&file.format==='word-auction','请选择《单词拍卖行》导出的 JSON 存档。');
  check(file.version===VERSION&&file.books===edition(),'这份备份的版本或词书不同，请使用对应版本的游戏。');
  const {checksum:stamp,...body}=file;
  check(int(file.savedAt,8640000000000000)&&stamp===checksum(body),'备份校验失败，请从原设备重新导出。');
  return {savedAt:file.savedAt,data:file.data,stats:inspect(file.data)};
}
const cost=(key,value)=>value===undefined?0:key.length+value.length;
function restore(storage,before,source,keepPrefs=true){
  inspect(source);
  const data={...source};
  if(keepPrefs&&before[PROFILE]){
    const p=parse(data[PROFILE]),local=parse(before[PROFILE]);
    for(const key of prefKeys)if(Object.prototype.hasOwnProperty.call(local,key))p[key]=local[key];
    safe(p);validateProfile(p);
    data[PROFILE]=JSON.stringify(p);
  }
  check(JSON.stringify(snapshot(storage))===JSON.stringify(before),'本机进度刚刚有变化，请重新选择文件并核对。');
  // Release space before adding new pages. Restore in reverse order on a
  // failed write, even when this device has less space than the old one.
  const delta=k=>cost(prefix()+k,data[k])-cost(prefix()+k,before[k]);
  const changed=[...keys()].filter(k=>before[k]!==data[k]).sort((a,b)=>delta(a)-delta(b));
  const write=(k,value)=>value===undefined?storage.removeItem(prefix()+k):storage.setItem(prefix()+k,value);
  const written=[];
  try{
    for(const k of changed){
      write(k,data[k]);
      written.push(k);
      if(storage.getItem(prefix()+k)!==(data[k]??null))throw Error();
    }
  }catch{
    let rollback=true;
    for(const k of written.reverse())try{
      write(k,before[k]);
      if(storage.getItem(prefix()+k)!==(before[k]??null))rollback=false;
    }catch{rollback=false}
    if(!rollback)throw Error('恢复中断，部分记录未能写回。请保留原备份，检查存储权限和空间。');
    throw Error('无法写入，本机进度未改变。请检查存储权限和剩余空间。');
  }
}
const sceneIcon=`<svg class="backup-envelope" aria-hidden="true" viewBox="0 0 88 78" fill="none" stroke="#723847" stroke-width="2.5" stroke-linejoin="round">
  <path fill="#ffae83" d="M10 32 39 11q5-4 10 0l29 21v32q0 6-6 6H16q-6 0-6-6z"/>
  <path fill="#fff9ea" d="M21 46V12q0-5 5-5h36q5 0 5 5v34L44 60z"/>
  <g fill="#fa8984" stroke="none" transform="translate(44,29) rotate(-12)">
    <ellipse cx="-10" rx="3" ry="4"/><ellipse cx="-4" cy="-6" rx="3" ry="4"/>
    <ellipse cx="4" cy="-6" rx="3" ry="4"/><ellipse cx="10" rx="3" ry="4"/>
    <path d="M-8 7Q0-7 8 7Q12 14 5 13Q0 11-5 13Q-12 14-8 7"/>
  </g>
  <path fill="#ffda73" d="m10 32 34 21 34-21v32q0 6-6 6H16q-6 0-6-6z"/>
  <path fill="#ffeb98" d="m12 68 28-20q4-3 8 0l28 20q-2 2-6 2H17q-4 0-5-2z"/>
  <path fill="#ff8b89" d="M44 62q-15-10-5-14 4-1 5 3 2-4 5-3 10 4-5 14z"/>
  <path fill="#ffe481" stroke-width="1.7" d="m77 7 2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5zM9 13l2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>
</svg>`;
const format=n=>n.toLocaleString('zh-CN');
function dateTime(n){
  const d=new Date(n),two=i=>String(i).padStart(2,'0');
  return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+':'+two(d.getMinutes());
}
const labels={stages:'已通关',owned:'藏品',wrong:'错词',custom:'自定义词',clothes:'已获装扮',vault:'金库金币',days:'手账天数',game:'未完对局'};
function compare(local,file){
  const value=(o,k)=>!o?'—':format(o[k]).replace(' · ','<br>');
  return `<table class="backup-compare"><thead><tr><th scope="col">学习记录</th><th scope="col">本机</th><th scope="col">备份</th></tr></thead>
    <tbody>${Object.entries(labels).map(([k,label])=>`<tr><th scope="row">${label}</th><td>${value(local,k)}</td><td>${value(file,k)}</td></tr>`).join('')}</tbody></table>`;
}
function button(key,label,style='flat'){
  return `<button type="button" class="${style}" data-backup="${key}">${label}</button>`;
}
let exporting=false;
function saved(status){
  exporting=false;
  const note=status>0?'备份已保存。':status===0?'已取消导出。':'保存失败，请选择其他位置。';
  const view=document.querySelector('#panel[open] .backup-view');
  if(!view)return window.AH.toast(note);
  const btn=view.querySelector('[data-backup=export]');
  if(btn)btn.disabled=false;
  const statusLine=view.querySelector('[role=status]');
  statusLine.classList.toggle('backup-warning',status<0);
  statusLine.textContent=note;
  statusLine.scrollIntoView?.({block:'nearest'});
}
function download(data,view){
  if(exporting)return;
  const text=pack(data),notice=view.querySelector('[role=status]');
  notice.classList.remove('backup-warning');
  if(document.documentElement.dataset.platform==='android'){
    check(window.AuctionApp?.exportBackup?.(text),'未能打开文件管理器，请稍后重试。');
    exporting=true;
    view.querySelector('[data-backup=export]').disabled=true;
    notice.textContent='请选择保存位置。';
    return;
  }
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  a.href=url;
  a.download='单词拍卖行-'+dateTime(Date.now()).replace(/[-:]/g,'').replace(' ','-')+'.json';
  document.body.appendChild(a);
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  notice.textContent='已请求下载。请在下载列表确认文件已保存。';
  notice.scrollIntoView?.({block:'nearest'});
}
function show(title,body){
  const panel=window.AH.modal(title,`<div class="backup-view">${body}<p class="backup-note" role="status" aria-live="polite"></p></div>`);
  const view=panel.querySelector('.backup-view');
  const btn=view.querySelector('[data-backup=export]');
  if(btn&&exporting)btn.disabled=true;
  return view;
}
function report(view,error){
  const note=view.querySelector('[role=status]');
  note.classList.add('backup-warning');
  note.textContent=error?.name==='Error'?error.message:'无法读取或保存。请检查文件和本机存储权限。';
  note.scrollIntoView?.({block:'nearest'});
}
function preview(before,current,file){
  const view=show('核对存档',`<div class="backup-date">备份时间　${dateTime(file.savedAt)}</div>
    ${compare(current,file.stats)}
    <p class="backup-warning">恢复会替换本机进度和自定义词库，无法合并。建议先导出本机存档。</p>
    ${current?'<label class="backup-keep"><input type="checkbox" checked>保留本机声音、动效和答题设置</label>':''}
    <div class="backup-actions">${button('cancel','取消')}${button('restore','确认替换','backup-confirm')}</div>
    ${current?button('export','先导出本机存档','backup-link'):''}`);
  view.querySelector('[data-backup=cancel]').onclick=()=>open();
  if(current)view.querySelector('[data-backup=export]').onclick=()=>{
    try{download(snapshot(window.localStorage),view)}catch(e){report(view,e)}
  };
  view.querySelector('[data-backup=restore]').onclick=()=>{
    if(exporting)return report(view,Error('请先完成当前导出。'));
    try{
      restore(window.localStorage,before,file.data,!!view.querySelector('input')?.checked);
      window.AuctionBackup.reloading=true;
      show('进度已恢复','<p>正在返回大厅…</p>');
      window.location.reload();
    }catch(e){report(view,e)}
  };
  view.querySelector('[data-backup=cancel]').focus({preventScroll:true});
}
function open(inPlay=false){
  if(inPlay)return window.AH.toast('回到大厅后再管理存档。');
  let before,current;
  try{before=snapshot(window.localStorage);current=inspect(before)}catch{}
  const metric=(k,label)=>`<span><b>${format(current[k])}</b>${label}</span>`;
  const view=show('存档与换机',`<section class="backup-card">
    <div class="backup-banner">${sceneIcon}<div><strong>带上小猫一起走</strong><p>关卡、衣橱、错词和未完对局<br>都能装进同一份备份。</p></div></div>
    ${current?`<div class="backup-metrics">${metric('stages','已通关')}${metric('owned','藏品')}${metric('wrong','错词')}</div>`:
      '<p class="backup-warning">未能完整读取本机存档，请检查存储权限或选择以前导出的备份。</p>'}
    </section>
    <div class="backup-actions">${button('export','导出存档','gold')}${button('import','导入存档')}</div>
    <input type="file" accept=".json,application/json" aria-label="选择存档文件" hidden>
    <ol class="backup-steps">
      <li>旧设备导出 JSON，传到新设备。</li>
      <li>新设备导入文件，核对后确认。</li>
    </ol>
    <p class="backup-hint">存档仅保存在本机，换设备后不会自动同步。备份含自定义词库，请妥善保管。</p>
    <button type="button" class="backup-link" data-act="options">返回设置</button>`);
  const input=view.querySelector('input'),pick=view.querySelector('[data-backup=import]');
  view.querySelector('[data-backup=export]').onclick=()=>{
    try{download(snapshot(window.localStorage),view)}catch(e){report(view,e)}
  };
  pick.onclick=()=>{input.value='';input.click()};
  input.onchange=()=>{
    const file=input.files?.[0];
    if(!file)return;
    if(file.size>LIMIT)return report(view,Error('请选择不超过 12 MB 的 JSON 存档。'));
    const reader=new FileReader();
    reader.onload=()=>{
      if(!view.isConnected||!view.closest('dialog')?.open)return;
      try{
        const parsed=unpack(reader.result);
        check(before,'无法读取本机存档，请检查存储权限。');
        preview(before,current,parsed);
      }catch(e){report(view,e)}
    };
    reader.onerror=()=>report(view,Error('文件读取失败，请重新选择备份。'));
    reader.onloadend=()=>{pick.disabled=false};
    pick.disabled=true;
    try{reader.readAsText(file)}catch(e){pick.disabled=false;report(view,e)}
  };
}
window.AuctionBackup={open,saved,reloading:false};
if(typeof module!=='undefined'&&module.exports)module.exports={snapshot,inspect,pack,unpack,restore,checksum};
})();
