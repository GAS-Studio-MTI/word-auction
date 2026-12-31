// Only the direct-play site swaps the offline vocabulary for this adapter.
// Every shard uses the exact stage order and original (book, idx) record keys.
function installBooks(manifest) {
  'use strict';
  const {all, span, files, starters}=manifest;
  const data = all.map(() => new Map()), locations = [];
  for (const [b, rows] of starters.entries()) {
    for (const row of rows) data[b].set(row[0], row);
  }
  function brief(b,i) {
    const row = data[b]?.get(i);
    if (!row) return null;
    const [,word,meaning,pos,,full] = row;
    return {word,meaning,pos,full};
  }
  function item(b,i) {
    const row = data[b]?.get(i);
    if (!row) return null;
    const [,word,meaning,pos,ipa,full,example,w1,w2,f1,f2] = row;
    return {book:b,idx:i,level:4+b,word,meaning,pos,ipa,full,wrong:[w1,w2],foils:[f1,f2],example,note:''};
  }
  function groupOf(b,i) {
    if (!locations[b]) {
      const C=window.AuctionCampaign, groups=locations[b]=new Uint16Array(all[b].count);
      for (let stage=1;stage<C.books[b].stages;stage++) {
        const group=Math.floor((stage-1)/span)+1;
        for (const idx of C.stageIndices(b,stage)) groups[idx]=group;
      }
    }
    return locations[b][i];
  }
  function importGroup(b,g,rows) {
    const C=window.AuctionCampaign;
    const start=1+(g-1)*span, end=Math.min(start+span,C.books[b].stages);
    const expected=C.offset(b,end)-C.offset(b,start);
    if (!Array.isArray(rows) || rows.length!==expected) throw Error('关卡数量不匹配');
    const staged=new Map();
    for (const row of rows) {
      if (!Array.isArray(row) || row.length!==11 || !Number.isInteger(row[0]) ||
          groupOf(b,row[0])!==g || staged.has(row[0]) || !row[1] || !row[2] ||
          row.slice(1).some(value=>typeof value!=='string')) throw Error('词书数据不完整');
      staged.set(row[0], row);
    }
    for (const [i,row] of staged) data[b].set(i,row);
  }
  // Use native XHR timeouts even on old WebViews without AbortController.
  function request(task, [b,g,url]) {
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      task.requests.add(xhr);
      const finish=error=>{
        task.requests.delete(xhr);
        if (error) reject(error);
        else resolve();
      };
      xhr.open('GET',url);
      xhr.timeout=15000;
      xhr.onload=()=>{
        try {
          if (xhr.status!==200 || task.stopped) throw Error('词书下载中断');
          importGroup(b,g,JSON.parse(xhr.responseText));
        } catch (error) { return finish(error); }
        finish();
      };
      xhr.onerror=xhr.ontimeout=xhr.onabort=()=>finish(Error('连接中断'));
      xhr.send();
    });
  }
  let current;
  function waitFor(items,ready) {
    if(current) return true;
    const groups=new Map();
    for(const {book:b,idx:i} of items) {
      if(!Number.isInteger(b)||!Number.isInteger(i)||!all[b]||i<0||i>=all[b].count||data[b].has(i))continue;
      const g=groupOf(b,i), path=files[b][g-1];
      groups.set(path,[b,g,path]);
    }
    if (!groups.size) return false;
    const panel=document.getElementById('panel'), inside=panel.open;
    const host=inside?panel:document.body, previous=document.activeElement;
    const overlay=document.createElement('div');
    overlay.className='book-wait';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label','载入词书');
    overlay.innerHTML='<div class="book-prompt"><strong role="status"></strong><p></p>'+
      '<button type="button">返回</button><button type="button" class="book-retry" hidden>重试</button></div>';
    host.appendChild(overlay);
    const status=overlay.querySelector('strong'), hint=overlay.querySelector('p');
    const [back,retry]=overlay.querySelectorAll('button');
    const task=current={requests:new Set(),stopped:false};
    const abort=()=>{ for (const req of Array.from(task.requests)) req.abort(); };
    function close() {
      if (task.stopped) return;
      task.stopped=true;
      current=null;
      abort();
      overlay.remove();
      document.removeEventListener('keydown',keys,true);
      panel.removeEventListener('cancel',keys,true);
      panel.removeEventListener('close',close);
      if (previous?.isConnected) previous.focus({preventScroll:true});
    }
    function keys(event) {
      if(event.type==='cancel'||event.key==='Escape') {
        event.preventDefault();event.stopImmediatePropagation();close();
      } else if (event.key==='Tab') {
        event.preventDefault();
        (retry.hidden||document.activeElement===retry ? back : retry).focus();
      }
    }
    back.onclick=close;
    document.addEventListener('keydown',keys,true);
    if(inside) {
      panel.addEventListener('cancel',keys,true);
      panel.addEventListener('close',close);
    }
    const total=groups.size;
    function render() {
      status.textContent=total===1?'正在打开这组单词…':'正在整理词书 · '+(total-groups.size)+' / '+total;
    }
    async function load() {
      retry.hidden=true;
      back.focus({preventScroll:true});
      render();
      hint.textContent='可以随时返回，进度会保留。';
      const queue=Array.from(groups.values());
      let failed=false;
      async function next() {
        while (queue.length && !task.stopped && !failed) {
          const row=queue.shift();
          await request(task,row);
          groups.delete(row[2]);
          if(!task.stopped&&!failed)render();
        }
      }
      try {
        await Promise.all(Array.from({length:Math.min(3,queue.length)},next));
      } catch (_) {
        failed=true;
        abort();
        if (task.stopped) return;
        status.textContent='这组单词没加载完';
        hint.textContent='检查网络后再试，已加载的部分会保留。';
        retry.hidden=false;
        retry.focus({preventScroll:true});
        return;
      }
      if (task.stopped) return;
      close();
      ready();
    }
    retry.onclick=load;
    load();
    return true;
  }
  window.AuctionBooks={all,brief,item,waitFor};
  return importGroup;
}
