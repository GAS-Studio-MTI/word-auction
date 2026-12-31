/* 成就馆 · 六个会场的珐琅勋章，每组以一位猫咪收尾。 */
(() => {
'use strict';
let count=0;
const ink='#582843',cream='#fff6d7',gold='@gold',ruby='@ruby',jade='@jade',blue='@sky',pink='@pink',ice='@ice';
const path=(d,fill,stroke=ink,w=3.5)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const line=(d,s=ink,w=3)=>path(d,'none',s,w);
const oval=(x,y,rx,ry,f,s=ink,w=3)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const dot=(x,y,r,c,s='none',w=3)=>oval(x,y,r,r,c,s,w);
const group=(t,p)=>'<g transform="'+t+'">'+p+'</g>';
const at=(x,y,k,p,r=0)=>group('translate('+x+' '+y+') rotate('+r+') scale('+k+')',p);
const pair=p=>p+group('scale(-1 1)',p);
const repeat=(n,p,offset=0)=>Array.from({length:n},(_,i)=>group('rotate('+(360*i/n+offset)+')',p)).join('');
const gleam=path('M0-10Q1-2 8 0Q1 1 0 10Q-1 1-8 0Q-1-2 0-10','#fff','none');
const star=path('M0-23L8-9 24-6 13 6 15 22 0 15-15 22-13 6-24-6-8-9Z',gold)+line('M-11-2L-5-4-2-11','#fff',3);
const heart=path('M0 19C-42-6-15-30 0-14 15-30 42-6 0 19Z',ruby)+dot(-12,-9,4,cream);
const paw=pair(oval(-20,-4,6,8,pink)+oval(-8,-17,6,9,pink))+
  path('M-19 14Q-18 10-12 6Q-7-4 0-4T12 6Q20 11 19 18Q17 26 7 23Q0 20-7 23Q-20 27-19 14Z',pink)+dot(-5,6,3,'white');
const smirk=pair(oval(11,1,3.9,5,ink,'none')+dot(10,-1,1.6,'white')+oval(19,7,4,2.6,'#ff8a87','none'))+
  line('M-6 8Q-4 12 0 8Q4 12 6 8',ink,2.6)+dot(0,6.5,1.7,ink);
const cat=(color,spots='')=>path('M-25-3Q-30-36-20-28L-8-19Q0-21 8-19L20-28Q30-36 25-3C41 31-41 31-25-3Z',color)+
  pair(path('M-22-22L-21-9-13-15Z','#ff8487','none'))+spots+smirk;
const stripes=pair(path('M-11-16Q-9-9-5-10L-6-17Z','#ee783d','none'))+line('M0-17V-10','#ee783d',4);
const crown=path('M-24-12L-10-4 0-19 10-4 24-12 19 12H-19Z',gold)+
  pair(dot(24,-13,4,cream,ink,2.8))+dot(0,-20,5,ruby,ink)+path('M0-8L6 0 0 7-6 0Z',ruby,ink,2.2)+
  path('M-19 9H19Q25 13 19 17H-19Q-25 13-19 9Z',gold);
const flower=repeat(5,path('M0 3C-13-1-18-24-5-25L0-21 5-25C18-24 13-1 0 3Z',pink,ink,2.6)+dot(-6,-15,2.5,'white'))+dot(0,0,7,gold,ink);
const balloon=path('M-11 13L-8 26H8L11 13Z',gold)+path('M-8 14C-36-1-23-28 0-28S36-1 8 14Z',ruby)+
  path('M-4 13Q-17-12 0-26Q17-12 4 13Z',cream,'#be4955',2)+line('M-15-9Q-14-14-10-17','white',4);
const cloud=path('M-14 16C-34 15-32-11-16-9C-12-27 13-27 17-7C32-9 34 15 16 16Z',ice);
const gem=path('M-29-7L-16-22H16L29-7 0 25Z',jade)+
  path('M-11-7L0 24 11-7 0-20Z','#a9ffde','none')+path('M0 24L11-7H27Z','#108a91','none')+
  line('M-28-7H28M-16-20L-10-7 0-20 10-7 16-20M-10-7L0 23 10-7','#176374',2.3)+at(-17,-8,1,gleam);
const jewel=(c=gold)=>path('M0-10L7 0 0 10-7 0Z',c,ink,2.5)+dot(-1,-2,2,'white');
const bell=dot(0,-20,7,gold,ink,4)+dot(0,3,23,gold,ink,4)+line('M-13-6Q-11-10-6-11','white',4)+
  path('M-22-2H22Q29 2 22 6H-22Q-29 2-22-2Z',gold,ink,3)+dot(0,14,5,ink)+line('M0 15V24',ink,4);
const wing=path('M-22-4Q-40-4-57-20Q-59-7-50-1Q-56 7-43 11Q-46 19-31 20L-17 10Z',ice)+
  line('M-50-1L-40 3M-43 11L-35 12','#77639f',2.6);
const petal=path('M0 13Q-20-6 0-28Q20-6 0 13Z',cream);
const faceplate=path('M-22-17Q0-29 22-17Q33-14 28 8Q21 24 0 24T-28 8Q-33-14-22-17Z',blue);
const icons=[
  at(0,0,1,bell,12),
  at(0,0,1,paw,-12),
  at(0,0,.91,path('M14-4L27-14Q31 0 27 14L14 4Q-10 31-29 0Q-10-31 14-4Z',blue)+line('M-5-12Q2 0-5 12')+
    dot(-16,-2,4,ink)+dot(-17,-3,1.4,'white')+line('M5-4V3M10-3V2','#296699',2.4),-25),
  at(0,-2,1,pair(path('M0 1L14 23 19 16 27 15 11-2Z',ruby)+path('M-2 0C-40-39-37 32-2 5Z',pink)+
    line('M-6 2L-17-2','#bb3361',3)+dot(-21,-8,3,'white'))+at(0,2,.49,heart),-9),
  at(0,-1,.93,cat('@honey',stripes))+at(0,19,.30,bell),
  // 暮色夜市
  line('M0-26V27','#853240',4)+path('M-10-15V-23H10V-15M-9 12V21H9V12',gold)+
    oval(0,-2,19,18,ruby,ink,3.6)+line('M-16-11H16M-16 7H16','#ffb679',2.5)+at(0,-2,.38,star)+line('M-3 25L-4 29M3 25L4 29','#e53d5b',3),
  at(0,0,1,path('M0 21L-29-5Q0-41 29-5Z',ruby)+path('M-19-14L0 20 19-14 8-19 0 20-8-19Z',pink,'none')+
    line('M-5 25L29-5M5 25L-29-5',ink,4)+dot(0,20,4,gold,ink,2)+at(0,-8,.46,flower),-13),
  at(0,-3,1,line('M0 12V33',ink,6)+line('M0 12V32','#ffd28a',3)+[jade,cream,pink].map((c,i)=>
    at(0,17-i*17,.6,oval(0,0,25,18,c,ink,5)+at(0,-3,.85,smirk)+dot(-14,-10,3,'white'))).join(''),30),
  at(0,0,1.08,flower,13),
  at(-3,-1,.87,cat(cream,path('M-14-15Q-5-5 0-17Q-7-18-14-15','#ffa340','none')))+
    path('M-18 13Q0 18 16 13L12 21H-12Z',ruby)+at(-2,19,.31,bell)+oval(21,8,8,13,cream,ink)+at(21,5,.21,paw),
  // 翡翠大厅
  at(0,0,.92,gem),
  dot(0,0,21,jade,ink,4)+dot(0,0,9,'@field',ink,3)+line('M-14-6Q-12-12-7-13','white',4)+
    line('M0-29V-15',ink,7)+line('M0-29V-15','#ffe27d',3)+at(11,17,.85,jewel()),
  pair(at(-10,7,.86,petal,-55))+at(0,0,1,petal)+pair(at(-8,11,.77,petal,-75))+
    at(0,12,.96,jewel(jade))+line('M-18 24H18','#ffe081',3),
  at(0,1,1,path('M-25-1Q-29-21-15-21H15Q29-21 25-1Z',gold)+path('M-25-2H25L22 20H-22Z',ruby)+
    pair(path('M-23 0H-16V19H-23Z',gold,ink,2)+line('M-15-17V-5',ink,3))+
    path('M-26-6H26V3H-26Z',gold)+at(0,3,1.12,jewel(jade))),
  pair(at(-15,18,.56,petal,-60))+at(0,-1,.9,cat('@mint',at(0,-11,.63,jewel(jade))))+at(0,18,.8,jewel()),
  // 云端城堡
  cloud+at(0,-1,.84,smirk)+at(12,-17,.44,star),
  balloon,
  at(0,-1,1,path('M-1 19C-26 2-13-27 0-29Q18-20 14-7L8 0 14-2Q12 11-1 19Z',ice)+
    line('M-1 26V-16M-1 7L8 0M-1 0L-9-7','#635898',3),35)+at(12,15,.4,star),
  path('M-24-4H24V19H-24Z',ice)+pair(path('M-26-4L-18-19-10-4Z',ruby))+
    path('M-11 18V-12H11V18Z',cream)+path('M-14-10L0-27 14-10Z',ruby)+
    pair(line('M18 2V6',ink,4))+path('M-5 19V10Q0 1 5 10V19Z',blue),
  at(0,0,.9,cat('@honey')+pair(oval(11,-7,10,8,blue,ink,3)+line('M7-8L10-11','white',2.8))+
    line('M-2-8H2')+path('M-18 14Q0 20 18 14L14 23H-14Z',ruby)),
  // 星际会场
  at(-1,0,1,path('M7-25C-9-17-7 14 23 9C6 41-43 17-22-14Q-13-26 7-25Z',gold)+at(13,-10,.49,star),-12),
  at(0,0,1,dot(0,0,21,'@violet',ink,4)+line('M-14-7Q-11-13-4-14','white',4)+
    path('M-20-5C-64 7 64 7 20-5L21-11C87 13-87 13-21-11Z',gold,ink,2.7),-27),
  at(0,-1,1,path('M-8 10L0 31 8 10Z',gold)+pair(path('M-7-3Q-24 1-20 18L-8 11Z',ruby))+
    path('M-11 13Q-19-12 0-29Q19-12 11 13Z',ice)+path('M-10-16Q-6-24 0-29Q6-24 10-16Z',ruby,ink,2.3)+dot(0,-3,7,blue,ink),31),
  at(0,0,1,oval(0,7,22,13,'@violet')+dot(0,-5,20,blue,ink,4)+at(0,-4,.55,cat(cream))+
    oval(0,7,30,8,ice)+pair(dot(-15,7,3.1,ruby,ink,1.8))+dot(0,7,3.4,gold,ink,2),-16),
  dot(0,-1,27,ice,ink,3.6)+pair(oval(25,1,5,10,gold))+at(0,-2,.78,faceplate)+at(0,1,.6,cat('@honey',stripes))+
    line('M-14-11L-10-14','white',3)+path('M-15 16H15V23H-15Z',ice)+dot(0,20,3.7,ruby,ink,2),
  // 皇家剧院
  at(0,0,1,path('M-4-4H4V10H12V18H4V25H-4Z',gold)+dot(0,-12,14,gold,ink,4)+at(0,-11,.38,heart),40),
  at(0,-1,1,path('M-5-5L-3 29H3L5-5Z',gold)+pair(path('M-3 7Q-23 0-20-20L0-10Z',gold))+
    at(0,-12,1.57,jewel(ruby))+line('M-7 9H7',ink,4),31),
  pair(path('M-15 5Q-30 2-27-14H-16V-9H-22Q-22-1-15-1Z',gold,ink,2.8))+
    path('M-19-19H19Q19 3 5 9V15L15 20V23H-15V20L-5 15V9Q-19 3-19-19Z',gold)+line('M-20-19H20',ink,4)+at(0,-6,.39,paw),
  at(0,2,1,crown,-9)+at(-13,1,.62,gleam),
  at(0,5,.86,cat(cream,stripes))+at(0,-14,.7,crown)+at(0,21,.31,heart)
];
// Light, middle, and shadow stops for the six meeting halls.
const fields=[
  ['#fffef1','#ffefbd','#ffbf71'],['#fff3cd','#ffab99','#ce4c7b'],
  ['#dcfff6','#43ceb3','#0b6d79'],['#ecfaff','#74d3fc','#7661c3'],
  ['#956bec','#5542a8','#29134f'],['#dd477c','#9c2352','#571944']
];
const colors={
  gold:['#fff7a5','#ffcb42','#ff8a11'],ruby:['#ff9582','#fc5062','#b00d4d'],jade:['#96ffe5','#26dcb4','#068588'],
  pink:['#ffe7e0','#ff9da3','#fa5182'],honey:['#ffb140','#ffe09a','#fff5dc'],mint:['#91fbe4','#cdfaed','#f7fff3'],
  sky:['#a2f9ff','#4bd7fc','#526ad9'],violet:['#ffdcff','#c592fc','#5b49c2'],ice:['#ffffff','#f0fffe','#99ccff']
};
function frame(hall,step){
  const ribbon=[pink,ruby,jade,blue,'@violet',ruby][hall];
  const edge=[gold,gold,gold,ice,ice,gold][hall];
  const band=pair(path('M-13 20L-30 48-16 46-11 55 4 27Z',ribbon)+line('M-12 34L-18 43',cream,2.8));
  const ears=pair(path('M-39-10Q-46-56-33-49L-7-32Z',edge)+path('M-35-23L-36-40-22-32Z',ribbon,'none'));
  const trim=[
    ears,
    repeat(8,oval(0,-33,16,13,ruby,ink,3.5)),
    repeat(8,at(0,-39,1.16,jewel(jade))),
    pair(wing)+ears,
    repeat(6,path('M-17-28L0-54 17-28Z','@violet'),-12)+pair(at(-43,-18,.58,star)),
    pair(wing)+at(0,-36,.83,crown)+pair(at(-39,-25,.59,star))
  ][hall];
  const seal=dot(0,0,40,edge,ink,4)+dot(0,0,33,'@field',ink,2.7)+line('M-29-21Q-21-33-8-35','#ffffdb',2.7);
  const jewels=step<2?'':pair(at(-36,0,.7,jewel(ribbon)));
  return band+trim+seal+jewels+(step===4?at(0,36,.57,star):'');
}
function render(level){
  const lv=Number.isInteger(level)&&level>=1&&level<=30?level:1;
  const hall=Math.floor((lv-1)/5),step=(lv-1)%5;
  const key='rankBadge'+(++count)+'-';
  const drawing=frame(hall,step)+icons[lv-1]+at(-31,-25,.83,gleam)+at(31,22,.61,gleam);
  const defs=Object.entries({...colors,field:fields[hall]}).filter(([name])=>drawing.includes('@'+name)).map(([name,stops])=>
    '<linearGradient id="'+key+name+'" x1=".34" y1="0" x2=".52" y2="1">'+
    stops.map((stop,i)=>'<stop offset="'+i/2+'" stop-color="'+stop+'"/>').join('')+'</linearGradient>').join('');
  return '<svg class="level-badge" data-level="'+lv+'" aria-hidden="true" viewBox="-60 -60 120 120" stroke-linejoin="round" stroke-linecap="round"><defs>'+
    defs+'</defs>'+drawing.replace(/@(\w+)/g,(_,name)=>'url(#'+key+name+')')+'</svg>';
}
window.AuctionBadges={render};
})();
