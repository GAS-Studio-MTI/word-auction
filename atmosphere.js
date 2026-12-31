(() => {
'use strict';
// The objects are anchored to both crops of the original paintings. The
// preview always uses landscape coordinates, even when opened on a phone.
const svg=(view,paths)=>`<svg viewBox="0 0 ${view}" focusable="false">${paths}</svg>`;
const star=svg('48 50',`
 <path fill="#ffae43" stroke="#944154" stroke-width="2" d="M24 2 31 16 46 19 35 31 37 47 24 40 10 47 12 31 2 19 17 16Z"/>
 <path fill="#ffe588" d="M24 3 31 17 44 20 33 29 35 42 24 35 12 42 15 29 4 20 18 17Z"/>
 <path stroke="#fffad8" stroke-width="3" d="m23 10-4 10-9 1"/>
 <path stroke="#904250" stroke-width="2.8" d="M19 25v2m10-2v2"/>`);
const jade=svg('60 118',`
 <g stroke="#ffd784" stroke-width="2"><path d="M30 0 57 40 30 80 3 40Z"/><path d="M30 11 49 40 30 69 11 40Z" fill="#087567"/>
 <path d="m30 20 12 20-12 20-12-20Z" fill="#2ed6ae"/><path d="M30 80v16l6 9-6 10-6-10 6-9" fill="#f7c96d"/></g>
 <path fill="#c3ffe7" d="m30 21-4 19h-7ZM30 58l4-18h7Z"/>
 <path d="m30 31 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="#fff9cc"/>
 <path stroke="#eab65e" d="M4 25v30m52-30v30"/>`);
const cat= `<path d="M16 29 17 15Q17 12 26 20Q33 18 39 20Q49 12 49 16L50 29Q56 45 33 45Q10 45 16 29Z" stroke="#923f51" stroke-width="2" fill="#fff1cb"/>
 <path d="m19 18 6 5-6 1Zm28 0-6 5 6 1Z" fill="#ff9c95"/>
 <path stroke="#683552" stroke-width="2.6" d="M25 29v2m16-2v2M31 34q2 3 4 0"/>
 <path stroke="#f88f83" stroke-width="3" d="M20 34h3m20 0h3"/>`;
const balloon=svg('66 105',`
 <path stroke="#744577" stroke-width="2" d="m20 54 6 31m20-31-6 31"/>
 <path fill="#ff967d" stroke="#af537d" stroke-width="2" d="M2 33a31 31 0 0 1 62 0Q64 50 44 65H22Q2 50 2 33Z"/>
 <path fill="#ffe598" d="M33 3Q2 24 24 64h18Q64 24 33 3"/>
 <path fill="#fff6d8" d="M33 3Q19 26 29 64h8Q47 26 33 3"/>
 <path d="M9 24Q12 15 20 11" stroke="#fff7ec" stroke-width="4"/>
 <path stroke="#b85473" stroke-width="2" fill="#ef7f93" d="M21 61H45L43 68H23Z"/>
 <g transform="translate(10.5 61) scale(.68)">${cat}</g>
 <path stroke="#9d526c" stroke-width="2" fill="#e79b52" d="M20 87H46L42 102H24Z"/>
 <path d="M20 89H46" stroke="#ffdd91" stroke-width="4"/>`);
const saucer=svg('68 66',`
 <circle cx="33" cy="29" r="25" fill="#63eefa66" stroke="#bafaff" stroke-width="2"/>${cat}
 <path d="M14 43Q33 78 54 43Z" fill="#9c73f8" stroke="#4c327c" stroke-width="2"/>
 <ellipse cx="34" cy="43" rx="32" ry="9" fill="#9581f7" stroke="#51407b" stroke-width="2"/>
 <path d="M4 41Q33 31 64 41" stroke="#b7ffff" stroke-width="3"/>
 <path d="M13 44h2m18 2h2m18-2h2" stroke="#ffe691" stroke-width="5"/>
 <path d="M17 16Q21 10 27 10" stroke="#fff" stroke-width="4"/>`);
const cloud=svg('150 48',`<path fill="#ffe2ec" d="M3 39Q8 23 31 26C34 9 57 12 60 17C70-9 107 0 109 22Q131 16 135 34Q149 33 149 40Q64 47 3 39"/><path fill="#fffaf1" d="M36 25Q44 12 61 21Q76-13 103 15Q75 0 64 26Q51 19 36 25"/>`);
const petal=svg('32 34',`<path d="M3 31Q-3 9 15 2L16 10 22 4Q35 22 3 31" fill="#ffdfdf"/><path fill="#ff94a6" d="M3 31Q17 28 22 4Q35 22 3 31"/>`);
const rose=svg('35 35',`<path fill="#ff6d81" d="M2 28Q-1 12 15 3Q24-2 32 11Q24 12 25 20Q24 36 2 28"/><path fill="#ffaf9e" d="M2 28Q2 3 28 7Q12 8 2 28"/>`);

function art(id){
 let content='',idx=0;
 const add=(name,x,y,width,shape='',px=x,py=y)=>{
   content+=`<span class="amb-${name}" style="--x:${x}%;--y:${y}%;--w:${width};--px:${px}%;--py:${py}%;--delay:${-1730*++idx}ms">${shape}</span>`;
 };
 const glints=coords=>coords.forEach(([x,y,w,px,py])=>add('glint',x,y,w,'',px,py));
 const petals=(shape,coords)=>coords.forEach(([x,y,w])=>add('petal',x,y,w,shape));
 switch(id){
  case 0:
   add('beam',28,5,25,'',37,3); add('beam right',72,5,25,'',63,3);
   add('drop',17.5,19,3.6,star,22,12); add('drop',82,23,4.1,star,84,15);
   add('drop',75,14,2.5,star,61,10);
   glints([[12,32,2.4],[19,16,1.1],[72,18,1.4],[85,29,1.5],[53,47,1.2],[69,67,2.4],[72,64,1],[15,75,1.5]]);
   break;
  case 1:
   [[13,9,9.5,7],[25,12,27,5],[37,8,47,3],[55,8,68,5],[66,9,88,7],[8,50,7,41],[93,51,93,41]].forEach(([x,y,px,py])=>add('lamp',x,y,21,'',px,py));
   add('lamp amb-wide',78,11,21); add('lamp amb-wide',90,6,21);
   petals(petal,[[8,19,1.6],[14,62,1.2],[26,42,1.9],[38,72,1],[46,32,1.4],[57,11,1.9],[64,56,1],[72,32,1.5],[86,76,1.8],[94,30,1.3],[90,49,1.3]]);
   break;
  case 2:
   add('lamp',7,32,23,'',8,38); add('lamp',93,32,23,'',92,38);
   add('drop',16,26,4.6,jade,17,20); add('drop',84,26,4.6,jade,83,20);
   add('drop',21,18,2.5,jade,26,13); add('drop',79,18,2.5,jade,74,13);
   glints([[16,26,1.1],[84,26,1.1],[12,41,1.9],[20,57,1],[88,41,1.9],[81,72,1.4],[50,8,2.1],[57,67,1.1]]);
   break;
  case 3:
   add('cloud',23,29,22,cloud,29,24); add('cloud right',72,36,18,cloud,74,37);
   add('balloon',74,18,5.3,balloon,20,14);
   glints([[5,18,2.7,6,12],[95,18,2.7,95,12],[19,24,1],[12,56,1.9],[81,26,1.3],[68,20,1.5],[84,63,1.6],[86,60,.9]]);
   break;
  case 4:
   add('halo',77,24,37,'',74,17);
   add('meteor',48,16,13,'',46,11); add('meteor',81,53,9); add('meteor',22,48,8);
   add('saucer',71,69,6.4,saucer,78,52);
   glints([[15,38,1.8],[24,13,1],[29,11,1.8],[55,32,2.2],[52,35,.9],[61,17,1.4],[85,41,1.4],[66,65,1.9],[18,70,1.1]]);
   break;
  case 5:
   add('beam',18.5,9,25); add('beam right',81.5,9,25);
   [18.5,28,72,81.5].forEach(x=>add('lamp',x,9,15));
   petals(rose,[[12,64,2],[20,22,1.1],[33,52,1.5],[42,12,1.4],[51,74,1.6],[68,20,1.2],[73,54,2],[88,16,1.8],[90,42,1.1]]);
   glints([[50,5,2.4],[26,19,1.2],[9,44,2],[90,45,1.5],[65,62,1.4],[81,71,2.2]]);
   break;
 }
 return `<span class="ambience amb-room-${id}" aria-hidden="true">${content}</span>`;
}
function mount(node,id){
 if(node.dataset.sceneArt===String(id))return;
 node.innerHTML=art(id);
 node.dataset.sceneArt=id;
}
window.AuctionAtmosphere={art,mount};
})();
