// All dates use local calendar days. No UTC midnight or 24-hour DST assumptions.
(function(root){
'use strict';
const goals=[5,10,20,30];
const pad=n=>String(n).padStart(2,'0');
const key=date=>[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
function shift(date,n){return new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12)}
const empty=goal=>({goal,count:0,right:0,attempts:0,reviews:0,words:[]});
function restore(profile,now=new Date()){
  const old=profile.daily;
  const target=goals.includes(old?.target)?old.target:10;
  const days={};
  const first=key(shift(now,-89)),today=key(now);
  for(const [date,d] of Object.entries(old?.days||{})){
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<first||date>today||!d)continue;
    if(![d.attempts,d.right,d.reviews,d.count].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=d.attempts))continue;
    days[date]={count:d.count,attempts:d.attempts,right:d.right,reviews:d.reviews,goal:goals.includes(d.goal)?d.goal:target};
    if(date===today)days[date].words=Array.isArray(d.words)?d.words.filter(w=>typeof w==='string').slice(0,20000):[];
  }
  return profile.daily={target,days};
}
const normalize=word=>word.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').slice(0,160);
function log(profile,item,ok,review,now=new Date()){
  const today=key(now);
  if(!profile.daily?.days?.[today])restore(profile,now);
  const {days,target}=profile.daily;
  const d=days[today]||(days[today]=empty(target));
  const word=normalize(item.word);
  const before=d.count;
  if(word&&!d.words.includes(word)&&d.words.length<20000){d.words.push(word);d.count++}
  d.attempts++;
  if(ok)d.right++;
  if(review)d.reviews++;
  return before<target&&d.count>=target;
}
function setGoal(profile,goal,now=new Date()){
  if(!goals.includes(goal))return;
  profile.daily.target=goal;
  const day=profile.daily.days[key(now)];
  if(day)day.goal=goal;
}
function recent(profile,count=28,now=new Date()){
  const {days,target}=profile.daily;
  return Array.from({length:count},(_,i)=>{
    const date=shift(now,i+1-count),id=key(date),d=days[id]||empty(target);
    return {...d,id,day:date.getDate(),month:date.getMonth()+1,dow:date.getDay(),hit:d.count>=d.goal};
  });
}
// The prompt is independent of the stored answer and option order. A restored
// mid-question save never gets reshuffled when a recording is unavailable.
function gap(item){
  const sentence=(item.example||'').trim(),word=item.word.trim();
  if(!sentence||sentence.length>138||!/^[a-z]+(?:[ '-][a-z]+)*$/i.test(word))return;
  const re=new RegExp('(^|[^a-zA-Z])('+word+')(?=$|[^a-zA-Z])','gi');
  const match=re.exec(sentence);
  if(!match||re.exec(sentence))return;
  const i=match.index+match[1].length;
  if(sentence.length-word.length<7)return;
  return [sentence.slice(0,i),sentence.slice(i+word.length)];
}
function prompt(g){
  if(!g.course||g.rescue||!['plain','english','diamond','golden'].includes(g.lot.kind))return '';
  const mode=g.challenge==='mix'?['listen','context','classic'][g.index%3]:g.challenge;
  if(mode==='listen'&&root.AuctionSound?.hasClip(g.lot.item.word,g.lot.item.book))return 'listen';
  return mode==='context'&&gap(g.lot.item)?'context':'';
}
root.AuctionJournal={restore,log,recent,key,setGoal,goals,gap,prompt,normalize};
})(typeof window==='undefined'?globalThis:window);
