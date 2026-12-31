/* Full-body versions of the wardrobe cats, in the same coordinate system as cats.js. */
(() => {
'use strict';
const cats=window.AuctionCats;
// Head tilt, idle pose of each arm, tempo, and the two gestures on a tap.
// Each paw rotates about its shoulder. Accessories move with the wrist.
const moves={
  'base-skin':[-5,6,5,3.17,18,7,'show'],
  sprout:    [-6, 4,  7,3.16, 23, -9,'write'],
  tides:     [ 4,10, -2,3.81,-13, 11,'navigate'],
  sonnet:    [-5, 0, 12,4.21, 16,  5,'recite'],
  nocturne:  [ 6,12,  8,4.52,-18,-11,'observe'],
  voyage:    [-4, 2,  5,2.91, 26, 14,'travel'],
  pirate:    [-6,12, -2,3.10, 31, -6,'slash'],
  mage:      [ 5, 2,  9,3.88,-11, 11,'conjure'],
  royal:     [-4,10,  7,4.30,-19,-10,'bow'],
  berry:     [ 7,-2,  4,2.62, 24,-12,'toss'],
  matcha:    [-5,15, -2,4.58,-20,  7,'sip'],
  chef:      [ 4, 8, 12,2.98, 31,  9,'flip'],
  sailor:    [-7, 2,  4,3.69, 32, 11,'wave'],
  detective: [ 6, 9, 12,4.35,-17,-11,'inspect'],
  bee:       [-5,-3,  8,2.32, 18, 15,'buzz'],
  pilot:     [ 6,13, -6,3.43,-13,-12,'fly'],
  bunny:     [-6, 1,  7,2.73,-11, 21,'hop'],
  pop:       [-7,10, -4,2.22,-16,  5,'sing'],
  frog:      [ 4, 6, -4,3.34, 14, 14,'splash'],
  snow:      [-6, 0, 12,4.55,-10,  6,'post'],
  artist:    [ 6,12,  7,3.34,-13,-12,'paint'],
  samurai:   [-4,13, 10,3.40, 30,  6,'draw'],
  angel:     [ 7,-2, 10,3.96, 18, -9,'flutter'],
  mask:      [-7, 9,  4,3.73,-16, 13,'curtsy'],
  sakura:    [ 5, 7,  1,4.49, 21, -6,'fan'],
  professor: [-4,-3, 16,3.69, 21,  7,'bubble'],
  mushroom:  [ 5,13,  0,3.11,-15, 14,'sprout'],
  aurora:    [-5, 5,  6,4.22, 27, -7,'launch'],
  cupid:     [-6, 3, -4,2.83, 11, -5,'aim'],
  bamboo:    [ 3, 7, 14,3.44, 33,  3,'sweep'],
  lion:      [-6, 8,  5,2.34,-13, 24,'dance'],
  mermaid:   [ 6,11,  2,4.16,  9,-14,'swim'],
  witch:     [-7, 3,  8,3.76,-14, -8,'hex'],
  lotus:     [ 4, 4, 10,4.91, 13,-12,'bloom'],
  clock:     [-6, 7,  0,3.02,-12, 15,'wind'],
  sphinx:    [ 3, 3,  5,4.67, 27, 11,'bless'],
  moon:      [-5, 0,  8,4.18, 22, 12,'rise'],
  phoenix:   [ 5,11,  3,3.38,-16,-13,'flare'],
  glacier:   [-3, 5, 11,4.01, 12, -9,'freeze'],
  dragon:    [ 6, 8, -5,3.03,-16, 16,'summon'],
  nova:      [-6, 0,  6,4.00, 20, 15,'orbit'],
  sun:       [ 4, 6, -1,3.29,-16,  8,'shine']
};
function pose({id,neck,head,partsURL,trim,back,twinkle,shine,star,heart,leaf,moon,flower,gem,pearl,
  at,mirror,path:p,strokes:s,circ:c,oval:o,outline:k,edgeLight:w},equipped){
  const [tilt,left,right,tempo,lift,strike,action]=moves[id];
  const g=(cls,art)=>'<g class="mc-'+cls+'">'+art+'</g>';
  const sticker=(d,color,n=4.6)=>p(d,color,'#3c2032',n*.68);
  const part=(name,x,y,r)=>{
    const suffix=['samurai','nova','nocturne','witch','sphinx','pilot','mask'].includes(id)?'-dark':'';
    return '<image class="cat-portrait mc-paw" x="'+x+'" y="'+y+'" width="'+r+'" height="'+r+'" href="'+partsURL(name+suffix)+'"/>';
  };
  const wheel=(n,shape)=>Array.from({length:n},(_,i)=>at(0,0,1,shape,i*360/n)).join('');
  const disk=(r,color)=>c(0,0,r+3,w)+c(0,0,r,color,k,4);
  const glint=(x,y,z)=>at(x,y,z,shine);
  const gold=s('M-10 0H10','@gold',5);
  const dark='#733849';
  const wand=s('M0 19V-54',w,18)+s('M0 19V-54',k,13)+s('M0 19V-54','@seam',7)+
    s('M0 9V-48','@gold',5)+s('M-3-27V-42','#ffffcd',2)+c(0,18,6,'@gold',k,2);
  const grip=at(0,-24,1,gold)+at(0,-30,1,gold);
  const rose=flower('#ff89ae','#b53961');
  const bloom=flower('#fff8cb','#db6c33');
  const frost=wheel(6,s('M0 0V-24M-7-19 0-13 7-19','#3887be',7)+s('M0 0V-24M-7-19 0-13 7-19','#dcffff',4));
  const fire=p('M-21 10Q-29-6-14-19Q-14-9-8-7Q-14-26-3-37Q-1-25 12-17Q34 2 17 17Q0 34-21 10Z','@heart','#931f33',3)+
    p('M-10 16Q-20 7-8-10L-1 0 6-16Q23 3 12 15T-10 16Z','@gold')+glint(1,5,.75);
  const orb=c(0,0,24,'@cloth',k,4)+c(0,0,20,'none','@gold',2)+o(-8,-9,6,4,w)+c(8,6,5,'#fff7');
  const sprig=at(0,0,.9,leaf,-48)+at(0,0,1,leaf,5)+at(0,0,.86,leaf,58);
  const littleWing=p('M-8 11Q-24 14-32-6Q-37-17-31-16Q-20-6-12-12Q-35-24-31-31Q-11-21 0-13L8 13Z','@pearl',k,3);
  const saturn=disk(22,'@cloth')+s('M-21-4C-55-2-34 18 2 11C48 4 44-10 21-8',k,11)+
    s('M-21-4C-55-2-34 18 2 11C48 4 44-10 21-8','@gold',6)+glint(-9,-9,.76)+c(6,-1,3,'#fff');
  const jewel=at(0,0,1.6,gem)+glint(-7,-6,.76);
  const ruby=c(0,0,27,'@gold',k,4)+wheel(8,at(0,-21,.7,pearl))+jewel;
  const berries=p('M-23-6C-22-27 22-27 24-6Q25 10 4 25Q0 29-5 24Q-23 10-23-6Z','@heart',k,3)+
    at(0,-12,.54,sprig)+[[-11,-6],[10,-7],[-7,5],[7,5],[0,14]].map(([x,y])=>o(x,y,1.8,2.8,'#fffbc0')).join('');
  const blade=(tip,edge)=>s('M0 12V-23',w,17)+s('M0 12V-23',k,12)+s('M0 12V-23','@cloth',6)+
    sticker(tip,'#e0fcff',4)+p(edge,'#78c9eb')+s('M-19-27H19',k,13)+s('M-19-27H19','@gold',8)+
    c(0,-27,6,'@heart',dark,2)+glint(-5,-67,.91);
  const dots=(d,color)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="3" stroke-dasharray="2 7"/>';
  const fan=sticker('M0 9-34-18Q-12-39 12-32Q27-30 35-18Z','@cloth',3.4)+
    s('M0 8-18-23M0 8V-27M0 8 18-23','@gold',2)+at(0,-17,.62,rose);
  const ring=disk(25,'@pearl')+wheel(4,p('M-9-24Q0-28 9-24L5-11H-5Z','@heart','#c35242',2))+c(0,0,11,'#77e9fc',k,3)+glint(-6,-13,.74);
  const leafBud=p('M0 10Q-24-19 0-33Q22-19 0 10Z','@ear','#b4355b',2.4)+s('M0 5 0-18','#fff6',3);
  const petal=at(0,11,.9,leafBud,-60)+at(0,11,.9,leafBud,60)+at(0,11,1,leafBud);
  const wandTop=(art,y=-59)=>wand+grip+at(0,y,1,g('item',art));
  const pawCoin=o(-10,-2,3.2,4,w)+o(-4.3,-8,3.2,4.4,w)+o(4.3,-8,3.2,4.4,w)+o(10,-2,3.2,4,w)+
    p('M0-2Q-4-2-8 5Q-11 13-3 11Q0 10 3 11Q11 13 8 5Q4-2 0-2Z',w);
  const coin=disk(23,'@gold')+c(0,0,17,'#f69518','#fff8ac',2)+at(0,0,1,pawCoin,-12);
  const leafPair=at(0,14,.9,leaf,-66)+at(0,14,.95,leaf,70);
  const item=(art,deg=0,y=-49)=>at(0,y,1,g('item',art),deg);
  const handProp=(art,deg=0,y=-49)=>wand+item(art,deg,y);
  const airplane=sticker('M-26-3-8-7 10-23 8-7 26-3Q32 1 24 5L8 7 1 20-7 7-23 6Z','@pearl',3)+s('M-25 0-23-11-17-4M-6-1H13','@heart',4);
  // Each left-hand stage prop matches the hat, the costume and the tap gesture.
  const props={
    'base-skin':()=>wand+item(disk(30,'@gold')+'<text x="0" y="10" fill="#401e34" font-size="29" font-weight="900" text-anchor="middle">01</text>',0,-56),
    sprout:()=>item(sticker('M-11 53V-28L0-53 11-28V53Z','@gold',3.8)+p('M-10-28 0-48 10-28Z','@cream')+
      s('M-4-43 0-52 4-43',k,4)+s('M-4-20V31','#fff2c8',4)+s('M-9 42H9','@heart',14)+s('M-11 32H11','@seam',6),-4,-31),
    tides:()=>handProp(disk(26,'@gold')+c(0,0,21,'@pearl',k,2)+wheel(8,s('M0-19V-16','#3493ac',2))+
      g('needle',p('M-6 0 0-20 6 0Z','@heart',k,1.5)+p('M-6 0 0 20 6 0Z','@cloth',k,1.5)+c(0,0,4,'@gold',k,2)),16,-51),
    sonnet:()=>handProp(sticker('M-29-15Q-11-20 0-9Q11-20 29-15V20Q12 13 0 22Q-12 13-29 20Z','@cloth',3.5)+
      p('M-25-22Q-13-25 0-14Q15-25 25-22V11Q14 8 0 15Q-15 8-25 11Z','@pearl',k,2)+
      s('M0-13V14M-19-13-6-10M-19-5-6-3M6-9 20-13M6-2 20-6','#906373',2.5)+at(11,9,.47,heart),13,-43),
    nocturne:()=>handProp(sticker('M-37-14H-5V-9H16V-5H34V5H16V9H-5V14H-37Z','@cloth',3.5)+
      s('M-34-15V15M-6-11V11M16-9V9M33-5V5','@gold',6)+o(-37,0,4,13,'#7cd8ff',k,2.5)+glint(-39,-6,.7),48,-49),
    voyage:()=>handProp(disk(25,'#4aaeeb')+p('M-19-9-6-21 5-20 1-9-12-5-6 4-14 8ZM4-4 16-12 22 1 15 15 4 19-1 4Z','@leaf')+
      s('M-22 0H22M0-24Q-16 3 0 24Q16 3 0-24','#ffffdd99',1.6)+g('airplane',at(16,-17,.5,airplane,-17)),7,-51),
    pirate:()=>blade('M-9-26Q-26-58 9-99Q-1-67 11-27Z','M1-31Q-8-52 4-82Q0-60 8-31Z')+at(-17,-27,.63,star),
    mage:()=>wandTop(disk(25,'@cloth')+at(-4,1,1,moon)+at(9,-7,.8,star)+glint(-10,-12,.52)),
    royal:()=>wandTop(ruby+at(0,-26,.67,star)),
    berry:()=>handProp(berries,5,-51),
    matcha:()=>handProp(sticker('M-23-15Q0-26 24-15Q25 10 11 16H-12Q-25 11-23-15Z','@pearl',3.8)+
      o(0,-14,23,8,'@leaf','#497a39',2.7)+s('M-16-14Q-1-20 10-13Q17-9 0-12','#edffbc',2.7)+at(-1,4,.43,rose),-4,-43),
    chef:()=>handProp(sticker('M-16 19-25-1Q-31-21-14-23Q-4-34 6-22Q26-30 26-7L19 19Q-1 29-16 19Z','#f19144',3.8)+
      p('M-12 15-20-4Q-24-18-11-17Q-2-27 6-16Q20-22 19-6L14 15Q-1 20-12 15Z','@cream')+at(0,1,.79,heart),10,-48),
    sailor:()=>handProp(ring,10),
    detective:()=>handProp(disk(26,'#88ebf6')+c(0,0,21,'#dfffff','#497bb9',3)+
      s('M-12-6Q-6-18 7-13','#fff',5)+at(5,5,.8,shine),3,-49),
    bee:()=>handProp(sticker('M-18-13Q-17-29 0-30Q19-27 19-14V11Q16 27 0 25Q-17 26-18 8Z','@gold',3.6)+s('M-18-9H18M-17 2H17M-16 12H16','#b65b26',4)+
      p('M5-17Q15-22 20-12L23 9Q20 21 13 10V-5Q2 1-5-9Z','#ffd64c','#ba6125',2)+glint(10,-10,.76),0,-53),
    pilot:()=>handProp(sticker('M-30-10 30-26 14 20-5 9-19 20-18 1Z','@pearl',3.8)+p('M-18 1 26-23-5 7-16 15Z','#7ac3ef')+s('M-16 0 27-23-4 9','#606296',2.3),-8),
    bunny:()=>handProp(sticker('M-19-11Q-20-28 0-26Q23-25 19-9L5 23Q-1 34-8 20Z','#ff913c',3.5)+at(0,-20,.65,sprig)+s('M-14-8H-4M3 3H12M-4 13H1','#d4522b',3.6)+o(-9,-16,6,3,w),5),
    pop:()=>handProp(disk(22,'@cloth')+s('M-20-3Q0-10 22-3M-22 3Q0-4 22 3','#421d52',3.5)+
      at(9,1,.77,star)+glint(-6,-9,.6),8,-45),
    frog:()=>handProp(sticker('M-36 0C-32-47 33-47 36 0Q26-8 18 0Q8-11 0 0Q-11-10-17 0Q-27-10-36 0Z','@leaf',3.8)+
      s('M-17 0Q-15-24 0-31Q13-26 18 0','#468d70',2.6)+c(0,-33,4,'@gold',dark,2)+o(-17,-18,6,3,w),4,-41),
    snow:()=>handProp(sticker('M-24-17H24V17H-24Z','@pearl',3.4)+s('M-24-17 0 2 24-17M-24 17-8-1M24 17 8-1','#995731',2.6)+at(0,1,.7,heart),-6,-42),
    artist:()=>handProp(sticker('M-12 9Q-27-14 5-34Q1-18 12-14Q24-6 10 10Z','@leaf',3.5)+
      p('M-14-8Q-8-18-1-23Q-5-13 10-8Q3 1-14-8Z','@heart')+sticker('M-12 8H12L9 23H-10Z','@gold',3),0,-60),
    samurai:()=>blade('M-11-27V-78L0-102 11-78V-27Z','M0-31V-94L9-77V-31Z')+at(0,-27,.67,gem),
    angel:()=>wandTop(littleWing+'<g transform="scale(-1 1)">'+littleWing+'</g>'+at(0,1,1.6,star)),
    mask:()=>wandTop(leafPair+at(0,-4,1.4,rose)+at(0,-5,.7,rose,28)+glint(-7,-11,.6)),
    sakura:()=>handProp(fan,-4,-42),
    professor:()=>handProp(sticker('M-9-26H9V-10Q33 6 19 19Q13 26-13 23Q-37 12-9-10Z','@pearl',3.5)+
      p('M-15 3Q-2-2 16 2Q29 19 5 19Q-26 19-15 3Z','@leaf')+s('M-10-25H10',dark,8)+c(-6,7,4,w)+c(7,-3,3,'#4adb99'),8,-50),
    mushroom:()=>handProp(sticker('M-9 20Q-12 9-9-9H9L12 19Q2 25-9 20Z','@cream',3.4)+
      sticker('M-25 0Q-18-29 0-28Q21-27 25 0Q-1 7-25 0Z','@heart',3.4)+c(-9,-9,5,w)+c(2,-20,3.8,w)+c(12,-10,4,w)+at(4,19,.51,leaf,63),9),
    aurora:()=>handProp(sticker('M-12 7Q-19-18 0-32Q19-18 12 6L22 21 6 16H-6L-21 22Z','@pearl',3.5)+c(0,-7,7,'@cloth',k,2.5)+at(0,21,.43,fire,180)+p('M-10-18Q-8-23 0-31Q7-24 10-18Z','@heart'),-12,-59),
    cupid:()=>wandTop(at(0,0,1.9,heart)+s('M-24 9 24-11M-23-1-16 7-22 16M13-15 24-11 20 0','@gold',4)),
    bamboo:()=>blade('M-10-27Q-11-72 12-100Q3-67 10-27Z','M0-31Q-2-56 7-81Q3-60 8-31Z')+at(13,-27,.72,leaf,29),
    lion:()=>handProp(disk(25,'@heart')+s('M-21-13Q3-1 23-9M-24 5Q-10 18 21 11','@gold',4)+at(0,0,.81,bloom)+at(-19,14,.7,rose),-5,-51),
    mermaid:()=>wandTop(at(0,0,1,petal)+at(0,2,3.1,pearl)+glint(-7,-5,.55)),
    witch:()=>wandTop(disk(22,'@lens')+at(0,-2,.92,moon)+at(10,-3,.68,star)+glint(-12,-6,.7)),
    lotus:()=>wandTop(leafPair+at(0,0,1.1,petal)+at(0,7,.72,bloom)),
    clock:()=>handProp(disk(25,'@gold')+c(0,0,20,'@pearl','#824227',2.5)+wheel(12,s('M0-16V-14','#ac6038',2.8))+
      g('hands',s('M0-12V0L10 2',k,3.4))+c(0,0,3,'@heart')+c(0,-29,6,'none',k,3),4,-48),
    sphinx:()=>wandTop(s('M0 18V-5M-18 1H18',k,12)+o(0,-16,13,15,'none',k,11)+
      s('M0 18V-5M-18 1H18','@gold',7)+o(0,-16,13,15,'none','@gold',6)+at(0,1,.78,gem)),
    moon:()=>wandTop(at(0,0,1.55,moon)+at(11,-6,.97,star)+glint(-7,7,.7)),
    phoenix:()=>wandTop(fire+at(0,6,.87,star)),
    glacier:()=>wandTop(frost+at(0,0,.89,gem)),
    dragon:()=>wandTop(orb+at(0,0,1.36,star)+s('M-28-4Q-23-28-10-29M14 26Q27 21 28 6','#baffe6',3)),
    nova:()=>wandTop(at(0,0,.95,saturn,-12)),
    sun:()=>wandTop(wheel(8,p('M-7-17 0-31 7-17Z','@gold','#a95d29',2))+at(0,0,.8,coin)+glint(-8,-8,.7))
  };
  const symbols={
    'base-skin':heart,
    pirate:coin,mage:moon,royal:gem,berry:berries,matcha:leaf,chef:heart,
    sailor:ring,detective:star,bee:bloom,pilot:shine,bunny:heart,pop:star,
    frog:leaf,snow:frost,artist:rose,samurai:leaf,angel:star,mask:rose,
    sakura:rose,professor:pearl,mushroom:bloom,aurora:saturn,cupid:heart,bamboo:leaf,
    lion:bloom,mermaid:pearl,witch:moon,lotus:rose,clock:gem,sphinx:star,
    moon:star,phoenix:fire,glacier:frost,dragon:star,nova:saturn,sun:coin,
    sprout:leaf,tides:star,sonnet:rose,nocturne:moon,voyage:airplane
  };
  const symbol=symbols[id];
  const symbolSize=symbol===pearl?2.8:[heart,shine,star,gem].includes(symbol)?.78:.41;
  const pawPrint=(color)=>p('M-6 6Q-11 2-5-3Q0-9 5-3Q12 4 6 7L0 6Z',color)+
    o(-8,-6,2.65,3.25,color)+o(-3,-10,2.65,3.25,color)+o(4,-10,2.65,3.25,color)+o(9,-6,2.65,3.25,color);
  const hammer=s('M0 23V-55',w,24)+s('M0 23V-55',k,17)+s('M0 23V-55','#a34e2a',10)+
    s('M-2 15V-50','#df8847',3)+c(0,20,8,'#944424',k,4)+s('M-6-36H6',k,12)+s('M-6-36H6','@gold',6)+
    at(0,-59,1,sticker('M-30-19H30C46-19 46 19 30 19H-30C-46 19-46-19-30-19Z','@cloth')+
      p('M-34 2Q-29 11-24 11H32Q34 11 37 6Q36 16 30 16H-30Z','#20053642')+
      s('M-26-17V16M26-17V16','@hem',10)+s('M-26-17V16M26-17V16','@gold',6)+
      s('M-27-12V-6M25-12V-6','#fffcc2',3)+s('M-15-13H1','#fff6',2.5)+
      at(0,3,1.22,pawPrint('@hem'))+at(-.5,2.2,1.04,pawPrint('@gold'))+glint(13,-5,.47));
  const tail=g('tail',sticker('M70 268C38 300-9 280-13 242C-16 216 12 212 20 234C22 249 36 261 60 240Z','@fur')+
    p('M-10 241Q-12 219 5 224Q12 225 16 234Q1 231-10 241Z','@cream')+
    s('M-2 258Q4 248 17 247M14 273Q20 261 30 258','@mark',7)+s('M-5 234Q-1 228 4 229','#fff9',3));
  const foot=partsURL?part('foot',-31,-31,62):sticker('M-27 0C-28-34 26-39 28-1C29 35-24 33-27 0Z','@cream')+
    p('M-24 4Q-9 27 24 4Q15 24 1 23Q-19 23-24 4Z','#af4c6122')+
    at(1,3,1.53,pawPrint('#ee817b'))+at(1,2,1.39,pawPrint('@ear'))+o(-4,0,2,1.35,'#ffefe3');
  const legs=at(75,271,1,g('foot-a',foot),-29)+at(165,271,1,g('foot-b',foot),29);
  const coat=sticker('M70 164Q88 175 120 159Q155 175 170 164L193 241L146 266L120 255L94 266L47 241Z','@cloth')+
    p('M54 230Q122 257 186 229L190 240L147 261L120 251L94 261L51 240Z','@seam')+
    s('M54 237 94 258 120 247 146 258 186 237','@gold',5)+
    s('M70 192 62 220M169 192 178 220','#ffffff66',4);
  const trimArt={
    stripe:()=>s('M60 213Q117 239 181 213M58 231Q120 255 182 231','@accent',10),
    kimono:()=>p('M65 182 130 241 145 237 97 180Z','@accent','@hem',2)+
      p('M158 181 96 242 115 247 179 181Z','@cloth','@hem',2)+s('M63 231Q120 240 178 231','@gold',11)+at(87,235,.78,rose),
    suit:()=>p('M98 210H142V243H98Z','@pearl','@hem',3)+s('M105 219H132','@seam',4)+[0,1,2].map(i=>c(107+i*13,232,4,['#0bced7','#ffc62e','#ff4a54'][i])).join(''),
    samurai:()=>mirror(p('M63 204L111 219V246L59 229Z','@seam','@gold',2.5)+s('M68 214 105 227M66 224 105 236','@cloth',4))+at(120,236,.82,gem),
    leaf:()=>mirror(at(104,203,1.27,leaf,-132)+at(115,202,1.1,leaf,-156))+at(120,233,.92,bloom),
    pharaoh:()=>mirror(s('M70 218 120 240','@gold',9)+s('M82 215 76 225M98 223 93 235','@hem',3.5))+at(120,236,.93,gem),
    royal:()=>mirror(s('M68 210Q67 239 111 244','@gold',3)+at(85,232,.7,star))+at(120,237,1.1,gem),
    gem:()=>mirror(p('M67 207 111 243 98 204Z','@seam','@gold',2.5)+at(76,233,.63,star))+at(120,237,1.2,moon),
    chef:()=>mirror(c(102,230,5,'@gold',dark,2)+s('M72 214Q79 224 89 218','@seam',2.5)),
    lace:()=>mirror([66,80,94,108].map((x,i)=>c(x,228+i*5,8,'@pearl','#dd8a8e',1.6)).join(''))+at(120,234,.76,heart),
    pearl:()=>mirror([65,78,91,104].map((x,i)=>at(x,216+i*7,1.35,pearl)).join(''))+at(120,240,.95,star),
    default:()=>p('M83 181L120 232L157 181Z','@pearl','@hem',3)+
      mirror(s('M74 197 120 233','@gold',5))+s('M120 231V248','@hem',3)+c(132,237,4.8,'@gold','@hem',2.3)
  };
  const torso=sticker('M63 203Q33 278 120 282Q207 278 177 203Z','@cream')+coat+
    (trimArt[neck]||trimArt.default)()+dots('M55 231 92 250M185 231 148 250','#fff8')+
    p('M67 187 Q120 206 174 184L180 211 Q118 239 60 214Z','#37123332');
  const sleeve=sticker('M87 180Q57 209 31 174L7 185Q16 224 69 225Z','@cloth')+
    p('M21 201Q45 217 66 213L63 223Q29 221 21 201Z','@seam')+
    s('M32 183Q27 196 14 201','@hem',12)+s('M32 183Q27 196 14 201','@gold',6)+
    s('M48 198Q42 207 38 211','#ffffff88',4)+c(29,204,3,'@gold',dark,1.3);
  const fist=partsURL?part('paw',-23,-23,46):sticker('M-11 16Q-27 6-20-10Q-13-25 4-20Q19-18 15-8Q20-3 16 3Q19 13 7 16Q-2 20-11 16Z','@cream',4.2)+
    s('M14-8Q10-10 4-7M15 2Q10-1 5 3','#dfa377',2.4)+o(-9,-12,5,3,'#fff');
  const wrist=['pirate','samurai','bamboo'].includes(id) ? -36 : -15;
  const raised=at(9,171,1,at(0,0,1,props[id](),wrist)+fist);
  const holding=at(230,171,1,at(0,0,1,equipped||hammer,17)+'<g transform="scale(-1 1)">'+fist+'</g>');
  const arms=g('left',sleeve)+g('right','<g transform="translate(240 0) scale(-1 1)">'+sleeve+'</g>');
  const sparks=[[-8,43,-19,-28],[38,18,9,-24],[211,22,15,-16],[259,61,17,-24],[269,173,15,-23],[6,197,-24,-18]];
  const burst=sparks.map(([x,y,dx,dy],i)=>at(x,y,1,
    '<g class="mc-burst" style="--dx:'+dx+'px;--dy:'+dy+'px;--wait:'+(i%3)*.08+'s">'+
    at(0,0,i%2 ? .93 : symbolSize,i%2?shine:symbol,i*15)+'</g>')).join('');
  const layer=tail+g('back',back)+torso+arms+
    '<g transform="rotate('+tilt+' 120 152)">'+g('head',head+twinkle)+'</g>'+g('collar',trim)+legs+
    g('left',raised)+g('right',holding);
  return '<g transform="translate(50 6)" class="mc-stage mc-'+action+'" style="--tempo:'+tempo+'s;--l:'+left+'deg;--r:'+right+'deg;--lift:'+lift+'deg;--strike:'+strike+'deg;--look:'+(-tilt)+'deg">'+
    g('pose',layer)+burst+'</g>';
}
cats.mascot=shop=>{
  const equipped=window.AuctionShop?.mallet?.(shop);
  const id=shop?.skin || 'base-skin';
  const ready=id==='base-skin'?!!equipped:typeof id==='string'&&Object.hasOwn(moves,id)&&
      Array.isArray(shop.owned)&&shop.owned.includes(id);
  return ready?cats.render(id,parts=>pose(parts,equipped)):'';
};
})();

