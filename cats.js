/* 单词拍卖行 · 动漫角色与分层动作。矢量绘制保留为网络加载失败时的备用形象。 */
(() => {
'use strict';
const levels=['日常','精致','稀有','史诗','传说','神话'];
// ID / 名字 / 价格 / 细节 / 毛色 / 衣装 / 眼睛 / 表情 / 花纹 / 衣领 / 耳型
const skins=[
  ['pirate','寻宝船长',1200,'三角船帽 · 独眼罩 · 金耳环','ginger','navy','jade','grin','tabby','tie','tip'],
  ['mage','月光法师',3200,'弯月尖帽 · 星星斗篷 · 魔法石','lilac','grape','sky','wink','point','gem','tall'],
  ['royal','红宝石王子',5500,'镶钻王冠 · 金边天鹅绒披肩','snow','red','tea','proud','blaze','royal','fluff'],
  ['berry','草莓牛奶',7200,'草莓发箍 · 奶油蕾丝 · 爱心眼','peach','berry','berry','heart','freckle','lace','fold'],
  ['matcha','抹茶团子',9000,'三色团子 · 抹茶围巾 · 竹叶','cream','moss','tea','sleep','spots','scarf','tiny'],
  ['chef','面包师傅',12000,'烘焙帽 · 爱心徽章 · 金纽扣','toast','wheat','sky','laugh','tux','chef','round'],

  ['sailor','汽水水手',18000,'小锚帽 · 海军领 · 水手结','blue','ocean','sky','grin','blaze','sail','tall'],
  ['detective','胡桃侦探',26000,'格纹猎鹿帽 · 圆眼镜 · 风衣','cocoa','cocoa','honey','proud','point','coat','tiny'],
  ['bee','蜜糖小蜂',38000,'绒球触角 · 条纹毛衣 · 小翅膀','cream','sun','honey','wink','tabby','stripe','fluff'],
  ['pilot','云朵飞行员',48000,'皮帽护目镜 · 红色条纹围巾','coal','red','jade','grin','tux','scarf','round'],
  ['bunny','奶糖兔兔',63000,'垂耳绒帽 · 胡萝卜胸针','snow','candy','berry','smile','freckle','lace','fold'],
  ['pop','桃汽摇滚',80000,'星星耳机 · 墨镜 · 水晶扣','peach','orchid','aqua','wink','spots','coat','tip'],

  ['frog','雨天小蛙',110000,'青蛙雨帽 · 金色宝石 · 黄色雨衣','mint','sun','moss','laugh','freckle','coat','fold'],
  ['snow','雪人邮差',150000,'绒球毛帽 · 雪人别针 · 羊毛围巾','blue','lake','sky','sleep','point','scarf','tiny'],
  ['artist','落日画家',210000,'贝雷帽 · 画笔 · 彩色颜料','calico','coral','jade','wink','calico','tie','tall'],
  ['samurai','竹影武士',280000,'金角兜 · 编绳结 · 黑甲','coal','navy','honey','proud','tabby','samurai','tip'],
  ['angel','绵云天使',390000,'云朵光环 · 羽翼 · 珍珠项链','snow','lake','aqua','smile','blaze','pearl','fluff'],
  ['mask','玫瑰舞会',520000,'羽饰面具 · 金边礼服 · 蔷薇','lilac','berry','honey','grin','point','royal','round'],

  ['sakura','樱吹雪',680000,'樱花步摇 · 流苏 · 和风交领','snow','berry','berry','sleep','freckle','kimono','tall'],
  ['professor','魔药教授',850000,'学士帽 · 金丝眼镜 · 翡翠领结','cocoa','moss','sky','smile','blaze','tie','fluff'],
  ['mushroom','蘑菇森林',1100000,'红伞菇帽 · 叶形斗篷 · 花朵胸针','toast','moss','jade','grin','tux','leaf','round'],
  ['aurora','极光宇航员',1500000,'太空面罩 · 氧气阀 · 指示灯','blue','ocean','aqua','wink','spots','suit','tiny'],
  ['cupid','心动丘比特',2000000,'爱心天线 · 羽翅 · 金箭胸针','peach','candy','berry','heart','blaze','pearl','fold'],
  ['bamboo','墨竹剑客',2600000,'斗笠 · 玉坠 · 青竹交领','mint','jade','tea','proud','point','kimono','tip'],

  ['lion','醒狮纳福',3500000,'绣球狮头 · 金边红衣 · 宝石结','ginger','red','honey','laugh','tabby','samurai','tiny'],
  ['mermaid','珊瑚人鱼',4800000,'珊瑚冠 · 贝壳 · 海蓝珍珠','mint','jade','aqua','smile','scale','pearl','fluff'],
  ['witch','夜幕女巫',6200000,'蝙蝠帽 · 黑曜石项链 · 夜翼','coal','grape','violet','wink','tux','gem','tall'],
  ['lotus','莲池仙子',8100000,'层叠莲冠 · 水滴玉坠 · 莲叶裙','snow','mint','jade','sleep','freckle','leaf','tip'],
  ['clock','时光旅人',10500000,'时钟礼帽 · 单片镜 · 金链','cocoa','cocoa','honey','proud','spots','coat','round'],
  ['sphinx','沙海祭司',14000000,'青金石头巾 · 眼线 · 黄金项圈','coal','ocean','aqua','proud','blaze','pharaoh','tall'],

  ['moon','望月玉兔',18000000,'弯月星环 · 玉兔耳 · 桂花流苏','lilac','grape','violet','smile','blaze','kimono','fluff'],
  ['phoenix','丹霞凤凰',24000000,'火焰光环 · 凤羽金冠 · 红色霞帔','ginger','red','berry','wink','scale','royal','tip'],
  ['glacier','永冬女王',32000000,'冰雪星环 · 水晶王冠 · 雪色毛领','snow','lake','sky','proud','point','royal','tall'],
  ['dragon','碧海龙君',46000000,'金角星环 · 龙珠 · 翡翠鳞甲','mint','jade','honey','grin','scale','samurai','fluff'],
  ['nova','星河梦境',68000000,'银河星环 · 星云礼帽 · 异色双瞳','space','orchid','odd','smile','galaxy','gem','round'],
  ['sun','日冕之神',100000000,'金色日轮 · 太阳神冠 · 黄金项圈','cream','sun','odd','proud','tabby','pharaoh','tip']
];
// The order follows AuctionBooks.all. These cats come from stage progress only.
const companions=[
  ['sprout','豆芽同桌',0,'小芽课本 · 糖果铅笔 · 青苹果领结','calico','mint','jade','grin','calico','tie','round'],
  ['tides','潮汐向导',0,'浪花软帽 · 指南针 · 海星别针','blue','jade','sky','wink','scale','sail','tip'],
  ['sonnet','羽笺诗人',0,'长羽软呢帽 · 诗集 · 蕾丝花领','peach','grape','violet','smile','freckle','lace','fluff'],
  ['nocturne','星图学者',0,'星轨发冠 · 单筒望远镜 · 金线斗篷','space','navy','odd','proud','galaxy','gem','tall'],
  ['voyage','环游信使',0,'飞行帽 · 迷你地球仪 · 珊瑚红围巾','cream','coral','aqua','laugh','point','scarf','tiny']
];
const starter=['base-skin','铃铛小橘',0,'蜜糖虎斑 · 丝绒蝴蝶结 · 小金铃','ginger','grape','tea','grin','tabby','bell','round'];
const rivals=[
  ['orange','橘老板',0,'','ginger','moss','moss','laugh','blaze','scarf','tiny'],
  ['chestnut','栗总',0,'','toast','grape','honey','proud','point','tie','tip'],
  ['mochi','糯米酱',0,'','snow','berry','sky','smile','tux','lace','fold']
];
const rows=new Map([...skins,...companions,starter,...rivals].map(row=>[row[0],row]));
const catalog=skins.map((row,i)=>[...row.slice(0,4),Math.floor(i/6)]);
catalog.push(...companions.map(row=>[...row.slice(0,4),-2]));
catalog.push([...starter.slice(0,4),-1]);
// Fur: top light, base, edge, ink, marking
const fur={
  ginger:['#ffe8aa','#ffb05c','#ee753c','#753523','#da652f'],
  toast:['#ffdea4','#df8a50','#ab4a32','#60292b','#7e382b'],
  snow:['#fffefa','#fffaf4','#f2cdd6','#865462','#9594ae'],
  lilac:['#fff5ff','#d5bcfa','#9f78ce','#59366e','#8264b4'],
  peach:['#fff2dd','#ffc8be','#ff939e','#8c3d52','#ff7789'],
  cream:['#fffff4','#ffeaba','#f5bd7d','#7a3f29','#de9456'],
  blue:['#edf6ff','#b1c6f4','#758ec7','#453765','#5366a1'],
  cocoa:['#e7bfa0','#b47059','#7a4541','#4a2530','#603440'],
  coal:['#908197','#54485f','#2d253f','#29182c','#31243f'],
  calico:['#fffff8','#fff6dd','#fed4be','#854f49','#ffa34e'],
  mint:['#f1ffed','#a4f1de','#62caca','#365764','#359f9d'],
  space:['#ab94f7','#7152ae','#33215e','#2c164b','#372067']
};
// Fabric: highlight, ground, seam, ink, contrast
const fabric={
  red:['#ff9285','#ed3655','#a91139','#6a1f30','#ffe8be'],
  berry:['#ffadd1','#f75591','#ca2f6b','#892541','#fff7ec'],
  navy:['#777199','#3d3964','#231f41','#2d1b31','#ff544b'],
  grape:['#c4a3ff','#8350cd','#502596','#442056','#ffdc73'],
  ocean:['#79d6ff','#4183ea','#2b49b8','#2d356e','#fff7e3'],
  moss:['#d9ef99','#80be69','#398464','#3e5941','#fff8b7'],
  coral:['#ffa799','#ff7664','#cd3e46','#932d3d','#fff8dd'],
  jade:['#71ffe6','#0abab4','#047686','#16475a','#ffdd74'],
  wheat:['#fffaf3','#ffedce','#e8b88a','#78413a','#e66547'],
  sun:['#fff5a0','#ffcd3b','#df8818','#833a21','#804334'],
  cocoa:['#f3bb74','#b67a49','#764433','#572c2d','#a92939'],
  candy:['#fff0fb','#ffa8d4','#dd649a','#95365e','#f9fff8'],
  orchid:['#efacff','#c747e1','#6623ab','#462454','#5dfbff'],
  lake:['#eefeff','#91e3ff','#6298e2','#4861ae','#fffdf8'],
  mint:['#f0ffce','#87dbba','#4da4ac','#3f6578','#ff94b2']
};
const outline='#2b103c', edgeLight='#fffaf0';
const eyes={jade:'#47d5ab',sky:'#61c2f5',tea:'#b56838',berry:'#f47b9d',honey:'#ffae24',moss:'#bada53',aqua:'#2bebe4',violet:'#c493ff'};
let serial=0;
const at=(x,y,size,shape,deg=0)=>`<g transform="translate(${x} ${y}) rotate(${deg}) scale(${size})">${shape}</g>`;
const mirror=shape=>shape+'<g transform="translate(240 0) scale(-1 1)">'+shape+'</g>';
const path=(d,fill='none',stroke='none',width=3)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const circ=(x,y,r,fill,stroke='none',w=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const oval=(x,y,rx,ry,fill,stroke='none',w=2)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const strokes=(d,color,width)=>path(d,'none',color,width);
const shine=path('M0-12 3-3 11 0 3 3 0 12-3 3-11 0-3-3Z','#ffffe1');
const star=path('M0-13 4-5 13-4 7 3 8 12 0 8-8 12-7 3-13-4-4-5Z','@gold','#b36020',1.6)+strokes('M-6-2-2-3 0-8','#ffffd4',2);
const heart=path('M0-5C-12-21-24-3 0 13C24-3 12-21 0-5Z','@heart','#af355b',1.4)+oval(-5,-5,3,2,'#fff3ed');
const leaf=path('M0 0Q-18-23-5-37Q13-21 0 0Z','@leaf','#376153',1.9)+strokes('M0-2-4-27','#cef794',2);
const gem=path('M0-14 10-1 0 14-10-1Z','@cloth','#ffdc6b',2.5)+path('M0-10 6-1 0 1-6-1Z','#fff9')+path('M0 2 6-1 0 10Z','#5c134b88');
const pearl=circ(0,0,4,'@pearl','#bc8981',.9)+circ(-1.5,-1.5,1.6,'white');
const moon=path('M7-18A19 19 0 1 0 17 11Q-14 11 7-18Z','@gold','#b6663e',1.6);
const flower=(fill='#ffa4c8',stroke='#a73263')=>Array.from({length:5},(_,i)=>at(0,0,1,path('M0 0Q-12-11-5-18L0-15 5-18Q12-11 0 0Z',fill,stroke,1.2),72*i)).join('')+circ(0,0,5,'@gold','#c46d42',1.3)+circ(-1,-1,2,'#fff9e3');
const bell=circ(0,1,12,'@gold','#8e4520',2)+strokes('M-10-1Q0-5 10-1M0 4V12','#884128',2)+circ(0,4,2.7,'#7b3a20')+oval(-5,-5,4,2,'#fffdd6');
const ribbon=path('M0 0C-29-25-33-2-27 11Q-20 15 0 4Q29 23 29 5Q32-21 0 0Z','@cloth','@hem',2)+strokes('M-18-5-7 0-18 5M18-5 7 0 18 5','@seam',2.5)+circ(0,0,7,'@cloth','@hem',2)+oval(-2,-3,3,1.4,'#fff8');
const glasses=(shades=false)=>mirror(circ(81,130,23,shades?'@lens':'#c8f5ff25','@hem',5)+circ(81,130,23,'none','@gold',2.3)+strokes('M66 126Q68 117 78 115','#fffbd8',3)+strokes('M57 126 40 113','@hem',4))+strokes('M104 127Q120 120 136 127','@gold',4);
const wings=mirror(path('M57 212Q4 202 4 144Q41 171 55 168Q19 158 17 140Q51 149 69 179Z','@pearl','#ad8ba2',3)+path('M53 211Q20 215 11 178Q44 195 67 186','@pearl','#ad8ba2',3));
const goldDots=(n,r)=>Array.from({length:n},(_,i)=>at(120,119,1,circ(0,-r,2.3,'#fffbc4'),i*360/n)).join('');
function coat(kind,trimOnly=false){
  const jacket='M52 211Q55 172 92 167H148Q185 172 188 211Q121 241 52 211Z';
  const body=strokes(jacket,edgeLight,13)+path(jacket,'@cloth',outline,5);
  const collar=mirror(path('M120 201 76 178 88 210 120 199Z','@accent','@hem',2));
  const piping=mirror(strokes('M64 206 69 195','#ffffff69',4));
  const jewel=at(120,204,1,gem);
  const trims={
    bell:at(120,199,1.1,ribbon)+at(120,212,.73,bell),
    tie:collar+at(120,202,1.14,ribbon),
    gem:mirror(path('M62 196 107 221 121 195Z','@seam','@gold',2))+jewel,
    royal:path('M58 186Q66 174 91 183L120 203 149 183Q174 174 182 186Q197 201 163 207L121 214 76 207Q43 204 58 186Z','@pearl','#bb906e',2.3)+mirror(circ(85,197,2.6,'#5f3947')+circ(66,197,2.4,'#5f3947'))+jewel,
    lace:mirror([65,79,93,107].map((x,i)=>circ(x,190+i*4,9,'#fffefd','#bd8c89',1.7)).join(''))+at(120,208,.91,ribbon),
    scarf:path('M67 182Q31 187 56 202H91L73 223 96 229 119 206Q190 217 189 189Q167 175 67 182Z','@cloth','@hem',3)+strokes('M104 194 88 217M139 195 134 205','@accent',6),
    chef:collar+mirror(circ(105,211,4,'@gold','#b45927'))+at(120,196,.61,heart),
    sail:mirror(path('M60 185 119 219 119 186Z','#fffbed','@seam',3)+strokes('M70 190 114 213','@cloth',3))+at(120,202,.7,ribbon),
    coat:mirror(path('M73 186 91 202 81 206 111 221 116 191Z','@accent','@hem',2))+at(120,204,.75,gem),
    stripe:path('M52 200Q120 219 186 200L187 211Q120 230 52 211Z','@accent')+at(120,202,.72,flower('#fffde8','#c69031')),
    samurai:mirror(path('M43 208 52 183 100 191 108 218Z','@cloth','@gold',2)+strokes('M54 196 99 205M54 203 89 210','@seam',3))+at(120,202,.82,ribbon)+at(120,202,.6,gem),
    pearl:Array.from({length:13},(_,i)=>at(60+i*10,185+23*Math.sin(i*Math.PI/12),1.34,pearl)).join('')+at(120,210,.72,gem),
    kimono:path('M72 187 118 223 139 218 89 182Z','@accent','@hem',1.7)+path('M153 179 98 223 122 225 172 186Z','@cloth','@hem',2)+strokes('M104 222 157 181','@gold',3)+at(153,207,.68,flower()),
    leaf:mirror([0,1,2].map(i=>at(89+i*11,182+i*3,1.15,leaf,-120-i*21)).join(''))+at(120,208,.72,flower('#fff4dc','#985326')),
    suit:mirror(path('M91 215 69 205 76 184 103 198Z','@pearl','@hem',2))+strokes('M101 207H139','@hem',10)+[0,1,2].map(i=>circ(108+12*i,207,3,['#58f5ff','#ffde52','#ff5a61'][i])).join(''),
    pharaoh:path('M53 188Q120 232 187 188L184 204Q120 242 56 204Z','@gold','@hem',2)+mirror(strokes('M74 199 70 208M90 206 86 214M104 209 102 218','@seam',5))+jewel
  };
  return trimOnly?trims[kind]:body+piping+trims[kind];
}
function ears(kind,pattern,moving){
  const paths={
    round:['M30 106Q17 9 45 22Q74 29 96 64Z','M40 87Q30 26 49 37Q67 44 79 65Z'],
    tall:['M29 104Q26 13 35 9Q53 5 93 63Z','M40 94Q35 18 43 25Q66 42 77 67Z'],
    fold:['M25 112Q13 71 42 40Q71 27 94 64Z','M38 91Q28 65 50 52L77 64Z'],
    tip:['M31 106Q34 69 20 18Q61 28 97 63Z','M45 86Q43 55 32 33Q61 48 79 65Z'],
    tiny:['M32 105Q20 30 49 35Q76 40 94 71Z','M43 92Q36 44 57 55L75 70Z'],
    fluff:['M20 110 26 86 15 90 25 74 16 29Q23 17 38 26Q71 42 90 68Z','M34 85Q39 57 29 38Q53 44 77 70Z']
  };
  const [outside,inside]=paths[kind];
  const ear=strokes(outside,edgeLight,13)+path(outside,['tux','point'].includes(pattern)?'@mark':'@fur',outline,5.5)+
    path(inside,'@ear','#ed8662',2.8);
  return mirror(moving?'<g class="mc-ear">'+ear+'</g>':ear);
}
function markings(kind){
  const stripe=mirror(path('M27 107 56 117 32 120M32 135 57 139 30 148','@mark'));
  const tabby=mirror(path('M80 47C85 84 110 102 99 46Z','@mark'))+path('M109 44C109 101 131 107 131 44Z','@mark')+stripe;
  const mask=path('M10 144Q41 48 111 69Q105 142 44 150Z','@mark');
  const stars=mirror(at(56,97,.5,shine)+at(91,79,.55,shine)+at(100,93,.3,shine)+at(49,146,.55,shine));
  const shapes={
    tabby,
    point:mirror(oval(79,119,38,35,'@mark'))+path('M76 127Q120 96 164 127Q126 178 76 127Z','@mark'),
    spots:mirror(oval(96,69,11,19,'@mark')+circ(70,78,7,'@mark')+circ(46,105,8,'@mark')+circ(64,97,5,'@mark'))+stripe,
    blaze:tabby+path('M62 165Q112 143 120 63Q127 143 178 165Z','#fff9e8'),
    tux:path('M15 64Q119 17 225 64V162Q193 139 155 127L122 81 94 114Q80 160 15 154Z','@mark')+path('M60 179Q120 62 180 179L177 198H69Z','#fffbeb'),
    freckle:mirror(circ(54,94,7,'@mark')+circ(71,85,4,'@mark')+circ(59,77,3,'@mark'))+path('M102 59Q111 86 119 67Q128 87 140 60Z','@mark'),
    calico:mask+oval(174,85,40,49,'#544452')+circ(165,154,18,'#ffb852'),
    scale:mirror([0,1,2].map(i=>at(65+i*19,86-8*i,1,path('M-14-15Q-11 10 0 11Q14 8 13-15','@mark','@gold',2))).join(''))+stripe,
    galaxy:stars+at(120,81,.77,moon)
  };
  return shapes[kind];
}
function eye(side,kind,hue,dark,moving){
  const closed=kind==='sleep'||kind==='laugh'||kind==='wink'&&side>0;
  const iris=hue==='odd'?(side<0?'#ffbc46':'#77eeff'):eyes[hue];
  let body;
  if(closed){
    const line=kind==='sleep'?'M-16-2Q0 14 16-2':'M-16 5Q1-9 16 3';
    const wink='M-17 6Q-4-11 13-9Q23-7 17-1Q-4-4-15 8Z';
    body=dark?strokes(line,'#fff1d9',10.5)+(kind==='wink'?strokes(wink,'#fff1d9',3.6):''):'';
    body+=strokes(line,outline,6.5);
    if(kind==='wink')body+=path(wink,outline);
    if(kind!=='sleep')body+=strokes('M-12-22Q-6-29 3-26',dark?'#ffead3':'@ink',4);
  }else{
    const gleam=kind==='heart'?at(-2,-3,.85,heart):
      circ(-6.7,-8,6.8,'#fffefc')+circ(8,-.4,3.6,'#fffefc')+circ(-11,6.3,2.3,'#fffefa');
    body=(dark?oval(0,0,23.6,24.6,'#fff0da'):'')+oval(0,0,20,21.4,'@pupil',outline,4.6)+
      path('M-14 8C-6 14 5 14 14 6C15 19-8 23-14 8Z',iris)+
      strokes('M-7 14Q-2 17 4 14','#ffebae9c',2.4)+gleam;
    const lash=path('M-23-7Q-11-34 12-18Q-5-24-19-4Q-23 0-23-7Z',outline);
    body+=side<0?lash:'<g transform="scale(-1 1)">'+lash+'</g>';
    if(kind==='proud')body+=strokes(side<0?'M-15-29Q-8-30 2-25':'M15-29Q8-30-2-25',dark?'#fff0d9':'@ink',3.8);
  }
  if(moving){
    const arc='M-16 4Q0-13 16 4';
    const happy=(dark?strokes(arc,'#fff1d9',10.5):'')+strokes(arc,outline,6.5);
    body='<g class="mc-eye'+(closed?'':' mc-open')+'">'+body+'</g><g class="mc-smile">'+happy+'</g>';
  }
  return at(120+side*39,125,1,body);
}
const facePath='M120 49C167 49 200 70 209 112C226 161 185 193 120 194C55 193 14 161 31 112C40 70 73 49 120 49Z';
// A separate face, rather than an overlay on top of the wardrobe expression.
// Bold eye shapes and a pale rim keep both reactions legible on dark coats.
function reactionFace(mood){
  if(mood==='cheer'){
    const arc='M63 131Q81 104 99 131';
    return mirror(strokes(arc,edgeLight,13)+strokes(arc,outline,8.5)+
      oval(61,151,17,10,'#ff8085')+strokes('M55 153 57 148M64 153 66 148','#ffede5',3.5))+
      path('M99 147Q110 151 120 143Q130 151 141 147C138 184 102 184 99 147Z','#90274a',outline,5)+
      path('M106 161Q120 154 134 161C128 176 112 176 106 161Z','#ff8186')+
      path('M104 150 109 157 114 150Z',edgeLight);
  }
  const brow='M66 102Q80 102 91 94';
  const watery=strokes(brow,edgeLight,8)+strokes(brow,outline,4.5)+
    oval(81,128,20,22,edgeLight)+oval(81,128,17.5,19.5,'@pupil',outline,2.8)+
    circ(74,121,6.6,'white')+circ(88,128,3.6,'white')+
    path('M66 136Q81 130 96 136Q81 155 66 136Z','#91e8ff','#3e6ca3',2.5)+
    circ(73,137,2.7,'white');
  return mirror(watery)+oval(120,160,12.3,12.7,'#892545',outline,5)+oval(120,166,7,4,'#ff94a3');
}
function reactionMarks(mood){
  const drop=path('M0-26C-3-14-19 0-15 13C-10 30 13 26 15 12Q18 1 0-26Z','#70d9fd','#365786',4)+
    strokes('M-8 11Q-9 6-5 1','#fff',5);
  const shape=mood==='cheer'
    ? at(23,83,1.48,heart,-17)+at(219,74,1.6,star,16)
    : at(207,88,1,drop,12)+strokes('M22 80 33 99M38 74 44 91','#665096',7);
  return '<g class="seat-flair">'+shape+'</g>';
}
// A broad, pale muzzle keeps the eyes crisp even in the smallest score rows.
function face(id,hue,expression,mark,ear,moving,mood){
  const hair=rows.get(id)[4], dark=['coal','space'].includes(hair);
  const tux=mark==='tux', point=mark==='point';
  const base=tux&&['coal','toast'].includes(hair)?'@mark':'@fur';
  const open=['grin','laugh','wink','heart'].includes(expression);
  const lips=open
    ? path('M108 147Q120 142 132 147Q131 171 120 171Q109 171 108 147Z','#b1354c',outline,4)+
      path('M112 160Q119 154 128 159C126 171 115 173 112 160Z','#ff8079')
    : '';
  const stripe=dark||point||tux||mark==='calico';
  const bib=stripe
    ? path('M52 178Q90 139 120 139Q150 139 188 178L177 202H66Z','@cream')
    : path('M18 121Q30 125 72 90Q82 111 120 95Q153 110 168 90Q211 126 222 121L212 207H27Z','@cream');
  const furTuft=ear==='fluff'?mirror(strokes('M41 114 15 128 21 136 13 151 48 165',edgeLight,10)+path('M41 114 15 128 21 136 13 151 48 165','@fur',outline,4.5)):'';
  const jaw=mirror(strokes('M30 101C18 126 14 166 54 183',edgeLight,12));
  const faceInk=mirror(strokes('M45 82C37 92 33 101 31 112C14 161 55 193 120 194',outline,5.6));
  const cheeks=mirror(oval(59,154,15.5,11.4,'#ff9687')+strokes('M54 155 55 152M62 155 63 152','#fffdf5',3.5));
  const whisker=ear==='fluff'?'M42 142 14 139M41 154 10 161':'M41 140 19 134M40 151 17 152M43 161 28 167';
  const crown='M85 54Q120 44 155 54';
  const features=mood?reactionFace(mood):
    eye(-1,expression,hue,dark||hair==='toast',moving)+eye(1,expression,hue,dark||hair==='toast'||hair==='calico',moving)+
    lips+mirror(strokes('M120 142Q111 154 102 145',outline,4.4));
  return jaw+strokes(crown,edgeLight,13)+ears(ear,mark,moving)+furTuft+path(facePath,base)+
    '<g clip-path="@clip">'+markings(mark)+bib+
    path('M22 135Q51 181 120 183Q189 181 218 135L216 200H24Z','#ab59751a')+'</g>'+
    faceInk+strokes(crown,outline,5.4)+
    (ear==='fold'?mirror(path('M33 68Q45 28 87 59C68 70 36 101 33 68Z','@fur',outline,4.3)+strokes('M44 61Q55 50 64 53','#fff9e7',3)):'')+
    cheeks+features+
    path('M114 137Q120 134 126 137Q127 140 120 144Q113 140 114 137Z',outline,outline,1.7)+
    oval(119,137.5,2.5,1,'#803b57')+
    mirror((dark||ear==='fluff'?'':strokes('M30 137 19 134M28 151 17 152M33 165 28 167',edgeLight,9))+strokes(whisker,dark?'#fff3cd':outline,4.3))+
    (id==='mochi'?at(166,67,.97,ribbon,25):id==='orange'?at(117,57,.74,leaf,30):'');
}
const petal=(color,stroke)=>path('M0 0Q-23-17 0-47Q22-15 0 0Z',color,stroke,2.4)+strokes('M0-5V-32','#fff8',2.8);
const fan=(n,gap,shape)=>Array.from({length:n},(_,i)=>at(0,0,1,shape,(i-(n-1)/2)*gap)).join('');
const brim=path('M57 78Q58 49 113 44T182 78Q113 56 57 78Z','@cloth','@hem',3);
const cap=path('M54 73Q62 18 120 19Q177 20 186 72Q120 54 54 73Z','@cloth','@hem',3);
const hatBand=strokes('M67 62Q120 43 173 62','@accent',8);
const dangling=strokes('M0 0V35','@gold',2)+at(0,11,.88,pearl)+at(0,34,.67,gem);
const anchor=strokes('M0-6V12M-10 4Q0 21 10 4M-7-1H7','#454881',3)+circ(0,-10,4,'none','#454881',3);
const tiara=path('M67 62 57 22 91 44 120 10 149 44 183 22 173 62Q120 48 67 62Z','@gold','#9f592d',3)+
  mirror(circ(57,22,6,'@gold','#a85a27')+circ(87,48,5,'#65fff2','#fff9d6'))+circ(120,11,6,'@pearl','#a85a27')+
  path('M67 56Q120 40 173 56L174 70Q120 56 66 70Z','@gold','#a85a27',2.6)+at(120,48,1.51,gem);
const bunnyEars=mirror(path('M89 65C38-27 95-6 107 59Z','@pearl','@hem',3)+path('M89 57Q62 5 84 16Q95 27 100 57Z','@ear'));
const topHat=path('M74 65 66 17Q119 5 174 17L166 65Z','@cloth','@hem',3)+oval(120,17,54,9,'@cloth','@hem',3)+hatBand+oval(120,65,74,11,'@seam','@hem',3);
const wizard=path('M62 66Q99-20 172 30L135 39 180 69Z','@cloth','@hem',3)+hatBand+oval(120,67,82,15,'@cloth','@hem',3)+at(105,36,.4,shine)+at(171,31,.81,star);
const handkerchief=strokes('M41 94Q92 43 199 89','@hem',20)+strokes('M41 94Q92 43 199 89','@cloth',15);
const pearlChain=Array.from({length:11},(_,i)=>at(45+i*15,60+20*Math.sin(Math.PI*i/10),1,pearl)).join('');
const rose=flower('#ff699e','#b32f5f');
const flames=fan(5,26,petal('@heart','#bc5330'));
const lens=path('M-28-3Q-20-14 17-13Q31-11 22 8Q1 29-24 13Z','@lens','@hem',3)+strokes('M-18-2-8-7M-8 6 7-3','#fff9e7bb',3);
const antenna=mirror(strokes('M96 61Q102 12 62 19','@hem',5)+circ(62,19,12,'@cloth','@hem',3)+circ(59,16,4,'#fff7b5'));
const horn=path('M0 0Q-25-20-18-35Q-14-28-6-28Q-21-55-5-61Q-9-45-1-42L10-56Q16-38 7-31L18-41Q32-32 0 0Z','@gold','#926331',2.5);
const notebook=mirror(path('M120 48Q90 31 52 34L59 71Q91 62 120 77Z','@cloth','@hem',3)+
  path('M120 44Q95 28 60 28L67 62Q93 57 120 70Z','@pearl','@hem',2.4)+strokes('M72 39Q95 38 106 46M77 49 99 52','#c69473',2.8))+
  path('M140 60V81L149 74 155 80V58Z','@heart','#942e59',2)+strokes('M120 67V27','#327f75',5)+
  at(120,37,1.06,leaf,-55)+at(120,30,.89,leaf,50);
const gull=path('M-38-4-7-9 27-31 19-7 37-3Q47 2 38 6L14 8-5 27-8 8-31 9Z','@pearl','@hem',2.4)+
  strokes('M-34-2-26-16-21-16-16-6M22-5 24 5','@heart',5)+strokes('M-10-1H10','#69a3e7',4);
const quill=path('M0 0Q-13-52 24-74L26-52 20-43 27-45Q25-17 0 0Z','@pearl','@hem',2.4)+
  strokes('M-5 6Q10-17 17-54M5-18 15-26','#e19e44',3);
const hats={
  sprout:notebook+at(66,66,.64,flower('#fff8dc','#ab6e32')),
  tides:cap+path('M49 75Q75 50 92 56C133 63 130 15 162 22Q187 20 190 41Q169 27 163 53Q150 77 111 70T49 75Z','@pearl','@hem',3)+
    strokes('M83 62C135 78 145 23 163 35','#5bcdec',5)+at(81,50,1.41,star,-18)+circ(65,29,6,'@pearl','@hem')+circ(84,18,4,'@pearl','@hem')+at(163,68,.7,dangling),
  sonnet:at(115,45,1,oval(0,0,70,27,'@cloth','@hem',3)+strokes('M-50 15Q3 28 55 14','@gold',4),5)+
    at(157,72,1,quill,9)+at(159,68,.98,rose)+at(144,70,.7,flower('#fff5e0','#ab5744'))+at(178,65,.96,dangling),
  nocturne:mirror(strokes('M46 75Q68 35 120 70M48 64Q69 96 120 51','@gold',3.6)+at(65,60,.67,star)+at(47,73,.92,dangling))+
    at(120,43,1,circ(0,0,33,'@cloth','#ffbf53',3)+oval(0,0,58,12,'none','@gold',4)+at(-8,0,1.1,moon,31)+at(14,-7,.75,star)+circ(51,7,7,'@heart','#ffd88b',2),-17),
  voyage:cap+hatBand+path('M52 72Q55 46 120 53T188 74Q122 63 52 72Z','@cloth','@hem',3)+
    at(125,42,1.17,gull,-6)+at(70,58,.8,star)+strokes('M70 38H84M55 45H75','@pearl',3)
    +mirror(oval(32,115,13,24,'@cloth','@hem',3)+circ(31,114,8,'@gold','@hem',2)),
  pirate:handkerchief+path('M62 91Q27 61 41 30Q71 58 94 22Q122-10 148 25Q170 51 199 27Q215 65 180 91Q123 57 62 91Z','@cloth','@hem',4)+
    strokes('M61 76Q44 59 45 43Q75 65 97 30Q118 0 147 34Q171 61 196 41Q197 64 178 76','@gold',4)+
    at(118,46,1,strokes('M-18-1 17 16M-18 16 19-1','#fff9dd',5)+path('M-6 12Q-25-9-3-13Q19-16 12 6L6 12Z','#fff9e5')+circ(-5,-1,3,'@hem')+circ(6,-1,3,'@hem'))+
    strokes('M39 97 88 125 181 69','@hem',6)+path('M56 118Q78 102 108 115C111 155 56 158 56 118Z','@cloth','@hem',4)+strokes('M66 118Q81 113 94 116','#fff6',3)+circ(35,169,10,'none','@gold',5),
  mage:wizard+at(123,60,1.04,moon)+at(141,52,.53,star)+at(62,76,.9,dangling),
  royal:tiara+at(157,27,.87,shine),
  berry:handkerchief+mirror(at(74,65,.77,leaf,-24)+at(62,69,.79,flower('#fffbdf','#be655b')))+
    path('M93 42Q97 22 121 26Q158 19 151 49Q122 105 93 42Z','@heart','#b03652',3)+at(122,34,.8,fan(3,50,leaf))+
    mirror(circ(107,42,2,'#fff499')+circ(112,54,2,'#ffe398'))+circ(120,65,2,'#ffe398'),
  matcha:at(115,55,1,strokes('M-70 0H80','#905223',5)+['#93d68c','#fff3d7','#ffa2ad'].map((c,i)=>circ((i-1)*31,0,17,c,'#a06855',2.5)+oval((i-1)*31-5,-6,5,3,'#fffc')).join(''),-13)+at(163,55,.82,fan(2,50,leaf),65),
  chef:path('M74 56C26 48 50 2 94 19Q119-12 150 18C193 3 204 54 168 57L164 74H77Z','#fff9eb','#a6644d',3)+strokes('M77 56H166M91 35 96 55M147 34 143 55','#edae84',3)+at(119,60,.65,heart),
  sailor:cap+brim+path('M54 74 48 54Q120 26 192 54L184 74Q120 53 54 74Z','#fffbeb','@hem',3)+at(120,51,1,anchor),
  detective:cap+mirror(path('M43 88 68 39 79 71Z','@cloth','@hem',3))+strokes('M84 28 92 62M110 23 112 52M134 22 132 57M158 29 150 65M73 42Q121 25 165 42','@hem',2)+brim+at(119,19,.7,ribbon)+glasses(),
  bee:antenna+at(122,61,.83,flower('#fffddc','#a25d2e')),
  pilot:cap+mirror(path('M44 72 26 126 49 112 74 59Z','#985032','#643331',3))+strokes('M48 83Q120 48 192 83','#50323e',12)+mirror(at(84,63,1.04,lens,-9))+strokes('M110 61H130','@gold',6),
  bunny:bunnyEars+brim+at(165,62,.72,ribbon,-15)+at(120,205,.8,path('M-7 0Q0-10 8 0L0 18Z','#ff9c2c','#bb5036',2)+at(0,0,.35,leaf,25)),
  pop:strokes('M26 126C14 12 229 12 214 126','@hem',17)+strokes('M26 126C14 12 229 12 214 126','@cloth',10)+mirror(oval(26,130,18,37,'@cloth','@hem',3)+at(24,130,1,star)),
  frog:brim+path('M43 72Q52 31 120 31T197 72Q120 58 43 72Z','@leaf','#3e6942',3)+mirror(circ(80,38,23,'@leaf','#3e6942',3)+circ(80,37,14,'white')+circ(82,37,9,'#4d342a')+circ(85,34,3,'white'))+strokes('M112 49Q120 56 128 49','#47312a',3),
  snow:cap+mirror(strokes('M90 28 91 61M104 24 105 57','@seam',2))+brim+at(117,17,.87,flower('#fffdf4','#9b93a3'))+at(101,65,.85,circ(0,7,10,'@pearl')+circ(0,-6,9,'white')+circ(-4,-7,1.8,'#552e43')+circ(4,-7,1.8,'#552e43')+strokes('M0-5H6','#ff8b22',2)),
  artist:at(118,45,1,oval(0,0,67,25,'@cloth','@hem',3)+strokes('M-9-24Q-13-34-4-35','@hem',5)+strokes('M-46 20 40 20','@seam',9),-12)+at(181,52,1,strokes('M0-8V42','#ac672e',5)+path('M0-27Q22 0 0 3Q-18-9 0-27Z','@leaf','#4b5446',2),30)+circ(61,161,5,'#0fb7de')+circ(75,159,4,'#ff6181')+circ(64,154,4,'#ffad45'),
  samurai:cap+brim+mirror(path('M41 18Q47 78 118 78L113 59Q64 62 41 18Z','@gold','#af5f2a',2))+at(120,57,1.2,gem)+mirror(path('M56 70 29 93 62 84Z','@cloth','@gold',2)),
  angel:oval(120,29,59,13,'none','#cb7b20',11)+oval(120,29,59,13,'none','@gold',8)+at(174,26,1.4,shine)+mirror(at(59,79,.8,flower('#fff7ce','#d69e76'))),
  mask:'<g fill-rule="evenodd">'+mirror(path('M117 121Q84 92 33 88Q42 168 82 153Q118 151 117 121ZM103 125Q81 91 60 122C62 158 104 150 103 125Z','@cloth','@gold',3))+'</g>'+at(120,119,.55,gem)+at(50,77,1.05,fan(3,23,petal('@cloth','@hem')),-29)+at(60,83,.84,rose),
  sakura:at(174,61,1,fan(3,35,leaf),20)+at(197,62,.88,dangling)+at(182,74,.91,dangling)+at(144,64,.75,flower())+at(164,43,.8,rose)+at(178,64,1.13,flower())+at(49,86,.6,flower()),
  professor:path('M77 37H164V65Q120 54 77 65Z','@cloth','@hem',3)+path('M33 33 120 9 207 33 120 56Z','@seam','@hem',3)+strokes('M120 33 189 42V80','@gold',4)+at(189,77,.73,dangling)+glasses(),
  mushroom:oval(120,64,84,19,'#ffe2c9','#9b3f31',3)+path('M35 63C53-14 186-10 205 63Q119 49 35 63Z','@heart','#ac3032',3)+mirror(oval(71,42,12,8,'#fff2ea')+circ(91,23,6,'#fff2ea'))+oval(121,31,14,12,'#fff2ea')+at(176,50,.60,leaf,40),
  aurora:circ(120,117,104,'#b3faff17','@hem',12)+circ(120,117,104,'none','@pearl',7)+mirror(oval(17,126,12,27,'@cloth','@hem',3)+circ(17,126,6,'#a5ffff','#1761bf'))+strokes('M45 65Q65 34 97 32','#fff8e4da',10)+at(171,40,1.18,shine),
  cupid:antenna+mirror(at(61,20,1.28,heart)+at(65,68,.72,flower()))+at(122,201,.97,strokes('M-31 0 32 0M-30-8-20 0-30 8M23-7 33 0 23 7','@gold',4)+heart,-22),
  bamboo:path('M16 80 119 15 224 80Q124 62 16 80Z','@gold','#7c4a24',3)+mirror(strokes('M103 32 56 70M110 36 89 66M71 53Q105 42 119 44','#b67b33',2.1))+at(178,60,.86,fan(3,33,leaf),26)+at(201,79,.96,dangling),
  lion:cap+mirror(circ(67,46,30,'@pearl','#bd6953')+circ(67,46,24,'@cloth','#ad243f',3)+circ(67,46,17,'@gold')+circ(67,46,12,'#321d2b')+circ(62,42,5,'white')+at(42,78,.82,flower('#ffe5ae','#a76244')))+at(120,30,1.21,flower('#ffce49','#d6511b'))+oval(120,63,23,14,'@cloth','@hem',2.4)+mirror(circ(111,65,4,'#7b1a25'))+strokes('M83 69Q91 92 120 69Q147 92 157 69','#fff7d9',9),
  mermaid:mirror(at(65,65,1,fan(4,22,petal('@heart','#c24c71')),-19))+pearlChain+at(120,74,.88,fan(5,23,petal('@pearl','#b57787')))+at(120,74,1.72,pearl)+at(36,69,.75,dangling),
  witch:wizard+at(120,57,1,path('M0-5 13-17 11 0Q42-22 52-16L42 4 22 5 0 18-22 5-42 4-52-16Q-42-22-11 0L-13-17Z','#34153d','#ffbc85',2)+at(0,2,.72,gem)),
  lotus:at(120,71,1.2,fan(5,31,petal('@leaf','#398874')))+at(120,73,1.28,fan(5,24,petal('@ear','#c9598a')))+at(120,75,.67,flower('#fffdd6','#f79752'))+mirror(at(54,70,1,dangling)),
  clock:topHat+at(127,47,1,circ(0,0,24,'@gold','#83491a',3)+circ(0,0,18,'#fff5df')+strokes('M0-13V0L10-4','#794125',4)+circ(0,0,2.5,'#d27a36'))+at(178,43,.74,fan(3,22,petal('@gold','#935222')),24)+circ(160,126,25,'#fff8e937','@gold',4)+strokes('M186 128Q208 172 172 199','@gold',3),
  sphinx:mirror(path('M66 61 35 72 13 183 47 196 62 68Z','@cloth','@hem',3)+strokes('M48 85 31 90M44 109 27 111M39 132 24 133M39 153 20 155M42 177 20 173','@gold',10)+path('M66 133 42 112 63 119Z','#1a1630'))+handkerchief+at(120,51,1.22,gem)+circ(120,35,14,'@gold','#b86824',2),
  moon:bunnyEars+pearlChain+at(112,52,1.35,moon)+at(139,52,.88,star)+mirror(at(59,66,.83,flower('#ffefad','#ce8b38'))+at(49,75,1,dangling)),
  phoenix:at(120,70,1.23,flames)+mirror(at(63,62,.77,fan(3,27,petal('@gold','#df7023')),-25))+pearlChain+at(120,64,1.16,star)+at(120,65,.59,gem),
  glacier:at(120,68,1.21,fan(7,20,petal('@cloth','@hem')))+pearlChain+at(120,67,1.44,gem)+mirror(at(79,56,.89,shine)+at(53,74,.83,dangling)),
  dragon:mirror(at(68,75,1,horn,-26)+at(46,165,.96,leaf,-83)+at(40,149,.83,leaf,-52))+brim+at(120,54,1.1,fan(3,42,petal('@leaf','#2e7a78')))+circ(120,58,15,'@gold','#876220',3)+at(118,52,.71,shine),
  nova:topHat+at(118,41,.88,moon)+at(136,40,.7,star)+mirror(at(50,48,.7,shine)+at(58,69,1.08,dangling)),
  sun:at(120,63,1.14,fan(7,20,petal('@gold','#aa5316')))+tiara+at(120,46,1.5,star)+mirror(at(48,71,1,dangling)+at(42,56,.98,shine)),
  'base-skin':at(165,63,.78,ribbon,19)
};
function back(id,tier){
  let item='';
  if(['angel','cupid','bee'].includes(id))item=wings;
  if(id==='witch')item=mirror(path('M54 168 6 126Q8 169 39 202L48 195 69 218Z','@cloth','@hem',3));
  if(tier===5){
    const shape={
      sun:petal('@gold','#e9982a'),moon:moon,phoenix:flames,
      glacier:petal('@pearl','#6096d6'),dragon:horn,nova:star
    }[id];
    item+=circ(120,119,108,'none','@seam',5)+circ(120,119,108,'none','@gold',3)+
      '<g class="cat-orbit">'+goldDots(32,114)+Array.from({length:10},(_,i)=>at(120,119,1,at(0,-91,(id==='moon'||id==='nova') ? .9 : .52,shape),i*36)).join('')+'</g>';
  }
  return item;
}
function artURL(name){
  const file='art/cast/'+name+'.webp';
  return window.AuctionArt?.[file] || file;
}
function portrait(id,mood,moving){
  const position=moving?'x="6" y="-4" width="228" height="224"':'x="1" y="1" width="238" height="238"';
  const picture=(suffix,cl)=>'<image class="cat-portrait '+cl+'" href="'+artURL(id+suffix)+'" '+
    position+' preserveAspectRatio="xMidYMax meet" />';
  return moving ? picture('','mc-eye')+picture('-cheer','mc-smile') : picture(mood?'-'+mood:'','');
}
// A failed network request switches only that costume to its original vector layers.
const unavailable=new Set(), composers=new Map();
if(typeof document!=='undefined')document.addEventListener('error',event=>{
  const pic=event.target;
  if(!pic?.classList?.contains('cat-portrait'))return;
  const svg=pic.ownerSVGElement;
  if(!svg?.isConnected)return;
  const id=svg.dataset.cat;
  if(!rows.has(id))return;
  unavailable.add(id);
  const pose=svg.dataset.mascot?composers.get(id):svg.dataset.reaction;
  svg.outerHTML=render(id,pose);
},true);
function render(id,compose){
  if(!rows.has(id))id=starter[0];
  const [, , , ,hair,style,hue,expression,mark,neck,ear]=rows.get(id)||starter;
  const tier=catalog.find(row=>row[0]===id)?.[4]??-1;
  const [light,base,edge,ink,stripe]=fur[hair], [hi,mid,lo,hem,accent]=fabric[style];
  const prefix='meow'+(++serial);
  const colors={ink,mark:stripe,hem,accent,seam:lo};
  const apply=html=>html.replace(/@(\w+)/g,(_,key)=>colors[key]||'url(#'+prefix+key+')');
  const defs=[];
  const gradient=(key,stops,radial)=>{
    const tag=radial?'radialGradient':'linearGradient';
    defs.push(`<${tag} id="${prefix+key}" ${radial?'cx=".44" cy=".24" r=".82"':'x1=".3" x2=".6" y1="0" y2="1"'}>`+
      stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${c.slice(0,7)}" ${c.length===9?'stop-opacity="0"':''}/>`).join('')+
      `</${tag}>`);
  };
  const lines={
    cloth:[hi,mid,mid,lo,hem],gold:['#fff8d4','#ffd478','#fff2a7','#f6ad37','#cf6919'],
    ear:['#ff9987','#ffb199','#ffc3a7'],heart:['#ff9a99','#ff4572','#cf2456'],
    leaf:['#ccfa98','#7ed692','#309971'],lens:['#512b62','#804e9e','#251735']
  };
  const radial={
    fur:[light,base,base,base,edge],pearl:['#ffffff','#fff9e8','#d9bdcc'],
    cream:['#fffbec','#fff9e7','#fff2dc'],pupil:['#2b103c','#350e33','#60223a']
  };
  const twinkle=tier>=4?'<g class="cat-shimmer">'+mirror(at(26,107,.8,shine)+at(46,183,.95,shine)+at(76,35,.7,shine))+'</g>':'';
  // The lobby reuses the exact fur, eyes, hat and collar of the wardrobe card.
  const moving=typeof compose==='function';
  const mood=compose==='cheer'||compose==='oops'?compose:'';
  const illustrated=!unavailable.has(id);
  if(moving)composers.set(id,compose);
  const shades=!illustrated&&(id==='chestnut'||id==='pop')?glasses(true)+(id==='pop'?at(146,120,.82,shine):''):'';
  const head=illustrated?portrait(id,mood,moving):face(id,hue,expression,mark,ear,moving,mood)+(hats[id]||'')+
    (mood&&shades?at(0,-56,1,shades):shades);
  const behind=illustrated&&tier!==5?'':back(id,tier);
  const art=moving?compose({id,tier,neck,head,partsURL:illustrated?artURL:null,trim:illustrated?'':coat(neck,true),back:behind,twinkle,
    shine,star,heart,moon,leaf,gem,bell,flower,pearl,ribbon,at,mirror,path,strokes,circ,oval,outline,edgeLight}) :
    behind+(illustrated?'':coat(neck))+head+twinkle+(mood?reactionMarks(mood):'');
  for(const [key,stops] of Object.entries(lines))if(art.includes('@'+key))gradient(key,stops,false);
  for(const [key,stops] of Object.entries(radial))if(art.includes('@'+key))gradient(key,stops,true);
  const box=moving?'class="mascot mascot-'+id+'" data-mascot="'+id+'" viewBox="0 0 340 314"':'class="shop-cat" viewBox="0 0 240 240"';
  return '<svg '+box+' data-cat="'+id+'"'+(mood?' data-reaction="'+mood+'"':'')+' aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs.join('')+
    '<clipPath id="'+prefix+'clip"><path d="'+facePath+'"/></clipPath></defs>'+apply(art)+'</svg>';
}
window.AuctionCats={catalog,levels,render,study:()=>'<img class="study-host" alt="" src="'+artURL('host-study')+'">'};
})();
