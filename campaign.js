/* 词书闯关。词条的分关顺序固定，关内拍卖顺序每局重排。 */
(function(root){
'use strict';
const B=root.AuctionBooks, E=root.AuctionEngine;
const books=B.all.map(({id,name,count})=>({id,name,count,stages:Math.ceil(count/20)}));
const order=[];
function indices(book){
  if(order[book])return order[book];
  const ids=Array.from({length:books[book].count},(_,i)=>i);
  let seed=0x5432ed1f+book;
  for(let i=ids.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor((i+1)*seed/4294967296);
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  return order[book]=ids;
}
const offset=(b,s)=>Math.ceil(books[b].count*s/books[b].stages);
const valid=(b,s)=>Number.isInteger(b)&&!!books[b]&&Number.isInteger(s)&&s>=0&&s<books[b].stages;
function stageIndices(b,s){
  if(!valid(b,s))return [];
  return indices(b).slice(offset(b,s),offset(b,s+1));
}
const items=(b,s)=>stageIndices(b,s).map(i=>B.item(b,i));
const emptyScores=()=>[0,0,0,0];
function restore(profile){
  const prev=profile.stars,perRoom=profile.roomStars;
  profile.stars=books.map(({id,stages})=>{
    const arr=prev?.[id],out=[];
    if(Array.isArray(arr))for(const v of arr.slice(0,stages)){
      if(![1,2,3].includes(v))break;
      out.push(v);
    }
    return out;
  });
  // Only the original uninterrupted run unlocks stages. Old saves never
  // recorded which room earned a star, so keep those scores unassigned.
  profile.roomStars=profile.stars.map((stages,b)=>stages.map((best,s)=>{
    const row=perRoom?.[b]?.[s];
    if(!Array.isArray(row))return emptyScores();
    return emptyScores().map((_,i)=>Number.isInteger(row[i])&&row[i]>0&&row[i]<=best?row[i]:0);
  }));
}
function record(profile,b,s){
  const scores=profile.roomStars[b][s]||emptyScores(),best=profile.stars[b][s]||0;
  // The harder room wins a tie. Never attribute a legacy best to a lower score.
  return {scores,best,room:best?scores.lastIndexOf(best):-1,perfect:scores.every(k=>k===3)};
}
function accessible(profile,b,s){
  return valid(b,s)&&s<=profile.stars[b].length;
}
function goals(b,s){
  const count=offset(b,s+1)-offset(b,s);
  const difficulty=s+1===books[b].stages||s%10===9?2:s%5===4?1:0;
  const pct=70+5*difficulty;
  return {count,pct,wins:3+difficulty,need:Math.ceil(count*pct/100),title:['普通关','挑战关','皇冠关'][difficulty]};
}
// The first auction result counts once per word. For unattempted lots, the
// first recap choice counts instead. Side jobs never count toward coverage.
function begin(g){
  if(!g.course||g.rescue||g.index+1!==g.items.length||g.phase!=='feedback'||g.history.length!==g.items.length)return false;
  const c=g.course;
  if(c.checked!=null)return false;
  c.checked=c.first=g.wins;
  const queue=g.history.flatMap((r,i)=>r.type==='win'?[]:[{i,first:r.type!=='miss'}]);
  if(!queue.length)return false;
  startRecap(g,E.shuffle(queue));
  return true;
}
function startRecap(g,queue){
  g.rescue={type:'recap',queue,limit:0,total:g.items.length,remaining:0};
  question(g);
}
function question(g){
  const r=g.rescue;
  const item=g.items[r.queue[0].i];
  r.result=null;
  r.q={item,mode:'meaning',opts:E.shuffle([item.meaning,...item.wrong]),key:item.meaning};
}
const recapReward=50;
function answer(g,value,record=()=>{}){
  const r=g.rescue;
  if(r?.type!=='recap'||r.result||!r.queue.length)return;
  const {i,first}=r.queue.shift(),ok=r.q.key===value;
  const amount=ok?recapReward:0;
  if(ok){
    // A correct answer retires this lot from the queue, including after a retry.
    g.course.checked++;
    if(first)g.course.first++;
    g.cash[0]+=amount;
    g.income+=amount;
    g.extras.push({type:'recap',index:i,word:r.q.item.word,amount});
  }else r.queue.splice(Math.min(3,r.queue.length),0,{i,first:false});
  r.result={ok,chosen:value,done:!r.queue.length,amount};
  record(r.q.item,ok,r.q.mode,amount);
  return r.result;
}
function next(g){
  const r=g.rescue;
  if(r?.type!=='recap'||!r.result)return false;
  if(r.result.done)g.rescue=null;
  else question(g);
  return true;
}
function settle(profile,g){
  const c=g.course;
  if(!c||!accessible(profile,c.book,c.stage))return;
  const {book:b,stage:s,checked,first}=c,goal=goals(b,s);
  const stars=profile.stars[b],won=g.wins;
  const pass=checked===goal.count&&first>=goal.need&&won>=goal.wins;
  const rating=!pass?0:won>=goal.wins+2&&first===goal.count?3:first>=goal.count*.9?2:1;
  const unlock=pass&&stars.length===s;
  const before=record(profile,b,s),room=g.room;
  const previous=before.scores[room]||0;
  if(pass){
    stars[s]=Math.max(before.best,rating);
    const scores=before.scores.slice();
    if(Number.isInteger(room)&&room>=0&&room<scores.length){
      scores[room]=Math.max(previous,rating);
    }
    profile.roomStars[b][s]=scores;
  }
  const after=record(profile,b,s);
  return {pass,rating,unlock,goal,complete:stars.length===books[b].stages,
    previous,roomBest:after.scores[room]||0,newPerfect:!before.perfect&&after.perfect};
}
// Resolve the actual rules at the point of use, including after pausing or loading.
function rules(pref,room){
  const cap=[0,10,6,3][room];
  return {difficulty:Math.max(room,pref.difficulty),
    limit:cap?Math.min(cap,pref.limit||cap):pref.limit,
    speed:E.roomPace[room] ? .7 : Math.min(room?1:1.5,pref.speed)};
}
const dailyLimit=20000;
function easyBudget(profile,date=new Date()){
  const day=[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
  const spent=profile.easyDay?.day===day?profile.easyDay.used:0;
  const used=Number.isSafeInteger(spent)&&spent>0?Math.min(spent,dailyLimit):0;
  return {day,used,left:dailyLimit-used};
}
const relaxed=p=>p.difficulty===0||!p.limit;
// Any use of casual opponents or a disabled clock in a free auction counts.
// Moving settings back up just before settlement cannot reset this flag.
function noteRules(g,settings=g){
  if(!g.room&&!g.course&&!g.practice&&relaxed(settings))g.easy=true;
}
function credit(profile,g,potential,date){
  if(!g.easy||g.course||g.practice||g.room)return potential;
  const {day,used,left}=easyBudget(profile,date);
  const amount=Math.min(left,potential);
  profile.easyDay={day,used:used+amount};
  return amount;
}
root.AuctionCampaign={books,offset,items,stageIndices,restore,record,accessible,goals,begin,startRecap,answer,next,settle,rules,recapReward,
  dailyLimit,easyBudget,relaxed,noteRules,credit};
})(typeof window!=='undefined'?window:globalThis);
