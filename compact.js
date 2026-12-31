// Decode only the requested recording's block, synchronously, so play()
// still runs in the original tap handler on mobile browsers.
window.AuctionPack=(()=>{
  'use strict';
  const table=new Int16Array(128).fill(-1);
  for(let i=33,k=0;i<=125;i++)if(i!==60&&i!==38)table[i]=k++;
  function decode(text,size){
    if(!text||text.length!==2*Math.ceil(size*8/13))throw Error('录音块长度错误');
    const data=new Uint8Array(size);
    let bits=0,value=0,pos=0;
    for(let i=0;i<text.length;i+=2){
      const lo=table[text.charCodeAt(i)],hi=table[text.charCodeAt(i+1)];
      const n=lo+hi*91;
      if(!(lo>=0&&hi>=0&&n<8192))throw Error('录音块编码错误');
      value|=n<<bits;bits+=13;
      while(bits>=8&&pos<size){
        data[pos++]=value&255;
        value>>>=8;bits-=8;
      }
    }
    return data;
  }
  function json(base64){
    const raw=atob(base64),bytes=new Uint8Array(raw.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(fflate.inflateSync(bytes)));
  }
  function reader(bank,blocks){
    let last=-1,bytes;
    return ([block,head,start,end])=>{
      if(last!==block){
        const text=blocks.getElementById('voice-'+block)?.textContent;
        bytes=fflate.inflateSync(decode(text,bank.sizes[block]));
        last=block;
      }
      if(end>bytes.length||head+bank.prefix>start||start>end)throw Error('录音切片错误');
      let raw=String.fromCharCode(...bytes.subarray(head,head+bank.prefix));
      for(let i=start;i<end;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,Math.min(i+8192,end)));
      return btoa(raw);
    };
  }
  return {json,reader};
})();
