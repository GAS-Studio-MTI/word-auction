// Levels are one-based. Spending coins never changes lifetime earnings.
(() => {
'use strict';
const thresholds = [
  0, 2500, 8000, 16000, 32000,
  60000, 95000, 145000, 210000, 300000,
  400000, 550000, 730000, 950000, 1200000,
  1500000, 1900000, 2400000, 3000000, 3700000,
  4600000, 5700000, 7000000, 8500000, 10400000,
  12800000, 15700000, 19200000, 23500000, 30000000
];
const titles = [
  '见习藏家','资深藏家','鉴赏达人','拍卖名家','收藏大师',
  '传奇藏家','折扇名家','团子掌柜','樱花铺主','夜市大亨',
  '翡翠藏家','鉴玉名家','青莲雅士','秘宝行家','碧玉阁主',
  '云端旅人','热气球手','飞羽信使','天空城主','王牌飞行员',
  '月牙船长','行星藏家','火箭领航员','飞碟舰长','星际探险家',
  '金库总管','王室鉴宝师','金杯得主','桂冠藏家','猫猫大王'
];
function current(earned){
  return Math.max(1,thresholds.findLastIndex(t=>t<=earned)+1);
}
function progress(earned){
  const lv=current(earned), base=thresholds[lv-1], next=thresholds[lv];
  const remaining=next==null?0:next-earned;
  const percent=next==null?100:Math.floor(1000*(earned-base)/(next-base))/10;
  return {lv,remaining,percent};
}
window.AuctionLevels={thresholds,titles,current,progress};
})();
