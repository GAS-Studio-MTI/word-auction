// Five custom lettered signs plus the original caramel theatre wordmark.
// The same artwork is used on the stage, venue cards and purchase previews.
window.AuctionSigns=(()=>{
  'use strict';
  const glyphs=[
    'M28 5l11 10 M92 5 81 15 M12 30H108V85H12Z M13 58H107 M60 32V128 M2 108H118',
    'M8 9 23 20 M2 48H18V115L38 98 M43 12H113V117Q113 124 98 124 M43 39H87 M48 64H85V105H48Z',
    'M2 38H38 M20 6V114Q20 122 9 122 M2 85 38 70 M86 5 73 27 M53 29H115V118H53Z M54 73H113',
    'M16 16H104 M59 4V36 M5 39H116L101 58 M26 59 36 65 M10 72 20 79 M75 62Q71 109 22 125 M5 91H115 M71 103 110 124',
    'M37 6Q23 26 6 33 M39 41Q25 63 2 73 M24 60V125 M61 14H109 M55 51H120 M96 52V112Q96 123 77 121'
  ];
  // Ink, outer rim, shade, light and dark faces, two-tone accent.
  const paint=[
    [],
    ['#471239','#ffefb8','#af2545','#fffdf1','#ffb06e','#fff28b','#ff5a42'],
    ['#083839','#fff3a7','#156652','#eaffce','#3be1a0','#fffac3','#e8a431'],
    ['#443773','#fffbf6','#6873c4','#fff7ff','#ff98ce','#f1fffe','#6fd5fe'],
    ['#261456','#6dfffa','#6335bf','#efffff','#35e8ff','#fff2fc','#f879ff'],
    ['#431132','#fff3b3','#9c3a14','#fffece','#f3a630','#fff9a1','#ff9f0f']
  ];
  const lifts=[[],[3,0,-4,0,3],[4,2,-2,2,4],[3,-4,2,-3,2],[1,1,1,1,1],[6,0,-4,0,6]];
  function render(index,slot='hero'){
    if(!paint[index]?.length)return '<span aria-hidden="true" class="sign sign-0"></span>';
    const prefix='wa-'+slot+'-'+index;
    const [ink,rim,shade,top,bottom,light,accent]=paint[index];
    const metal='#ffcc55',pearl='#fff8d9';
    const ref=id=>'url(#'+prefix+id+')';
    const gradient=(id,a,b)=>`<linearGradient id="${prefix+id}" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".18" stop-color="${a}"/><stop offset=".6" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const gem=(x,y,size,color)=>`<g transform="translate(${x},${y}) scale(${size})" stroke="${ink}" stroke-width="4">
       <path d="M0-35 26 0 0 35-26 0Z" fill="${metal}"/><path d="M0-26 17 0 0 26-17 0Z" stroke="${pearl}" stroke-width="2" fill="${color}"/>
       <path d="M0-24 15 0H0L-14 0Z" stroke="none" fill="#fff" opacity=".43"/><path d="M0 24V0H15Z" fill="${ink}" stroke="none" opacity=".5"/></g>`;
    const spark=(x,y,s,fill=pearl)=>`<path transform="translate(${x} ${y}) scale(${s})" stroke="none" fill="${fill}" d="M0-19Q3-1 15 0Q2 3 0 19Q-2 2-15 0Q-3-1 0-19Z"/>`;
    const both=html=>html+'<g transform="translate(880 0) scale(-1 1)">'+html+'</g>';
    let back='',sides='',front='';
    if(index===1){
      back=`<path d="M24 67Q90 86 143 24H737Q790 86 856 67L824 94H55Z" fill="#6b2050"/>
        <path d="M29 64Q90 86 143 24H737Q790 86 851 64" stroke="${metal}" stroke-width="7" fill="none"/>
        <rect x="66" y="78" width="748" height="127" rx="45" fill="#981c41" stroke="${metal}"/>`;
      sides=`<path d="M54 70V212" stroke="${metal}" stroke-width="9"/>
        <rect x="34" y="82" width="41" height="97" rx="8" fill="${metal}"/>
        <rect x="15" y="92" width="80" height="75" rx="33" fill="${ref('b')}"/>
        <path d="M46 94Q24 129 46 164M64 94Q84 129 64 164" fill="none" stroke="#b32937" stroke-width="4"/>
        <path d="M46 192 43 218M62 192 66 218" stroke="#ff652e" stroke-width="6"/>${spark(55,128,.93)}`;
      front=both(spark(95,43,.7,metal)+spark(166,204,.63));
    }else if(index===2){
      back=`<path d="M32 119 107 33H773L848 119 769 202H111Z" fill="#074339" stroke="${metal}" stroke-width="12"/>
        <path d="M95 124 156 18H724L785 124 731 195 440 217 149 195Z" fill="#137d5e"/>`;
      sides=`<path d="M102 206Q17 184 22 93Q55 103 86 164Q46 115 70 32Q100 51 106 108" fill="${ref('a')}" stroke="${ink}"/>
        ${gem(65,125,1.55,'#00be89')}${spark(61,115,.95)}`;
      front=gem(440,202,.84,'#00aa80')+both(spark(137,21,.72)+spark(302,195,.6));
    }else if(index===3){
      back=`<path d="M74 136Q48 99 110 92H771Q839 112 794 156Q852 202 718 192Q684 227 618 195Q585 229 521 196Q448 238 370 198Q255 224 216 192Q131 231 74 185Z" fill="#ffeaf8" stroke="#fffeff" stroke-width="10"/>`;
      sides=`<path d="M114 173C20 174 2 54 24 57Q79 92 105 94L126 140Q94 119 59 109Q28 97 33 122Q38 140 97 159Q26 138 63 175Q81 191 115 185" fill="${ref('a')}" stroke="#635396"/>
        <path d="M124 192Q89 210 81 186Q46 201 43 174Q2 172 23 147Q39 131 55 150Q72 133 93 152Z" fill="#fffafb" stroke="#635396"/>`;
      front=both(spark(69,53,.85,metal)+spark(94,31,.4)+spark(227,194,.69,metal));
    }else if(index===4){
      back=`<path d="M45 135 106 50 279 50 310 29H566L596 50H783L835 135 781 192H102Z" fill="#35247e" stroke="#74f8ff"/>
        <ellipse cx="440" cy="117" rx="424" ry="65" transform="rotate(-10 440 117)" stroke="#b2fbff" stroke-width="6" fill="none"/>
        <path d="M225 202H348L363 214H520L535 202H655" stroke="#ff98f3" stroke-width="8" fill="none"/>`;
      sides=`<g transform="translate(59 120) rotate(-32)">
        <circle r="39" fill="${ref('b')}" stroke="#c4feff"/><path d="M-35-13Q-86-5-49 7T49 7Q82-5 35-13" stroke="#75fcff" stroke-width="8" fill="none"/>
        <circle cy="-18" cx="-12" r="8" fill="white" stroke="none"/></g>${spark(32,181,1)}${spark(60,46,.7,'#fe9dee')}`;
      front=both(spark(210,37,.76)+spark(323,199,.47));
    }else{
      back=`<path d="M27 64 111 82 121 54H756L769 82 853 64 831 118 855 177 790 166 768 203H112L90 166 25 177 49 118Z" fill="#b01746" stroke="${metal}" stroke-width="10"/>
        <path d="M113 33 227 48 440 18 653 48 767 33 799 144 752 187 440 219 128 187 81 144Z" fill="#821432" stroke="${rim}"/>`;
      sides=`<path d="M93 202Q26 160 61 63M68 167Q13 154 13 122Q50 128 68 167ZM57 135Q19 111 34 87Q58 91 57 135ZM55 100Q38 71 64 48Q85 74 55 100Z" fill="${ref('b')}" stroke="${metal}" stroke-width="4"/>${gem(86,131,.95,'#ec2357')}`;
      front=`<path d="M402 52 391 13 421 31 440 5 459 31 489 13 478 52Z" fill="${metal}" stroke="${ink}" stroke-width="6"/>
        ${gem(440,33,.45,'#ff315f')}${gem(440,205,.76,'#e51046')}${both(spark(220,38,.64)+spark(310,200,.65))}`;
    }
    const pathGroup=(y,width,color)=>`<g transform="translate(0 ${y})" stroke-width="${width}" fill="none">${glyphs.map((d,i)=>{
      const rotation=index===4?0:(index===3?[-7,4,-3,4,-6]:[-4,-2,0,2,4])[i];
      return `<path transform="translate(${91+i*145} ${47+lifts[index][i]}) rotate(${rotation} 60 63)" stroke="${color||(i<2?ref('a'):ref('b'))}" d="${d}"/>`;
    }).join('')}</g>`;
    return `<span aria-hidden="true" class="sign sign-${index}"><svg viewBox="0 0 880 240">
     <defs>${gradient('a',top,bottom)}${gradient('b',light,accent)}</defs>
     <g stroke="${ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
     ${back}${both(sides)}
     ${pathGroup(6,47,rim)}${pathGroup(6,39,ink)}${pathGroup(-1,36,ink)}
     ${pathGroup(6,19,shade)}${pathGroup(0,20)}${front}
     </g></svg></span>`;
  }
  return {render};
})();
