/* Word Auction · local collection, review queue and custom decks */
(() => {
  'use strict';
  // Keep the two editions independent even in browsers that share file storage.
  const storagePrefix = window.document?.documentElement?.dataset.edition === 'mobile'
    ? 'word-auction-mobile' : 'word-auction';
  const KEY = storagePrefix + ':library:1';
  // The restored decks share 1.0's stable IDs. Version 1.1.0 used different
  // books under "-open"; its progress must never be resolved against these IDs.
  function importPreferences() {
    const storage = window.localStorage;
    const profileKey = storagePrefix + '.v2.profile';
    if (!storage || storage.getItem(profileKey) !== null || storage.getItem(storagePrefix + '.v2.save') !== null) return;
    const alternate = storagePrefix + '-open';
    const previous = JSON.parse(storage.getItem(alternate + '.v2.profile') || 'null');
    if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return;
    const retained = {};
    for (const k of ['size','speed','difficulty','limit','voice','rate','sound','motion','auto',
      'vault','room','tickets','best','combo','games','venue','venues','earned','shop','vibration']) {
      if (Object.prototype.hasOwnProperty.call(previous,k)) retained[k] = previous[k];
    }
    storage.setItem(profileKey, JSON.stringify(retained));
    if (storage.getItem(KEY) !== null) return;
    const source = JSON.parse(storage.getItem(alternate + ':library:1') || 'null');
    if (Array.isArray(source?.custom)) storage.setItem(KEY, JSON.stringify({custom:source.custom}));
  }
  try { importPreferences(); } catch (_) { /* Storage may be disabled, full, or damaged. */ }
  const ranks = ['未收藏', '普通', '优秀', '稀有', '史诗', '传说'];
  const nextGoals = ['答对一次，收下这件藏品', '用两种题型答对', '换一天再答对', '累计三天答对', '累计四天答对，并完成两次到期复习', '已达最高等级'];
  // Keep legacy successes distinct so existing cards retain their ranks.
  const modes = {meaning:'选中文',english:'选英文',fake:'辨真伪',pair:'辨易混词',context:'旧版语境',spell:'旧版拼写'};
  // These six bit positions are part of the on-disk format.
  const modeKeys = Object.keys(modes);
  const gaps = [1, 2, 4, 7, 21];
  const history = new Map();
  const BOOK_KEY = storagePrefix + ':books:1:', PAGE = 64;
  const bookPages = new Map(), unsaved = new Set();
  const books = () => window.AuctionBooks?.all || [];
  const deckName = level => level === 3 ? '自定义' : books()[level-4]?.name || '历史藏品';
  let deck = [], storageWarning = '';
  const ah = () => window.AH;
  const str = value => String(value ?? '').normalize('NFKC').trim().replace(/[ \u3000]+/g,' ');
  const escape = s => String(s ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const lower = s => str(s).replace(/’/g,"'").toLowerCase();
  const id = item => lower(item.word) + '\t' + lower(item.meaning);
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const num = n => Number.isFinite(n) ? n : 0;
  function today() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }
  function fresh() {
    return { wins:0, losses:0, profit:0, wrong:false, modes:[], days:0, reviews:0, next:0, lastWin:0, updated:0, stage:0 };
  }
  function grade(r) {
    if (!r.wins) return 0;
    if (r.modes.length < 2) return 1;
    if (r.days < 2) return 2;
    if (r.days < 3 && !r.modes.includes('spell')) return 3;
    return r.days >= 4 && r.reviews >= 2 ? 5 : 4;
  }
  function validEntry(item) {
    return item && typeof item.word === 'string' && !!item.word.trim() &&
      typeof item.meaning === 'string' && !!item.meaning.trim();
  }
  function restore() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.custom)) {
        const items = data.custom.filter(validEntry).slice(0,500);
        if (items.length >= 4) {
          const parsed = parseRows(items.map(x => x.word + '\t' + x.meaning).join('\n'));
          if (parsed.entries.length >= 4) deck = makeDeck(parsed.entries);
        }
      }
      if (Array.isArray(data.log)) {
        for (const row of data.log) {
          if (!validEntry(row?.item)) continue;
          const r = fresh();
          for (const field of ['wins','losses','days','reviews','next','lastWin','updated','stage']) r[field] = count(row[field]);
          if (!(r.wins + r.losses)) continue;
          r.stage = Math.min(gaps.length - 1, r.stage);
          r.profit = num(row.profit);
          r.modes = modeKeys.filter(k => Array.isArray(row.modes) && row.modes.includes(k));
          r.wrong = row.wrong === true;
          r.item = row.item;
          history.set(id(row.item),r);
        }
      }
    } catch (_) {
      storageWarning = '未能读取本机存档。本次学习可继续，请检查浏览器的存储权限。';
    }
  }
  function persist(key, value) {
    try {
      window.localStorage.setItem(key, value);
      unsaved.delete(key);
      if (!unsaved.size) storageWarning = '';
    } catch (_) {
      const first = !storageWarning;
      unsaved.add(key);
      storageWarning = '本机未能保存，当前改动只在本页有效。请检查浏览器存储权限或剩余空间。';
      if (first) ah()?.toast?.(storageWarning);
    }
  }
  function save() {
    const data = {custom:deck.map(({word,meaning}) => ({word,meaning})), log:Array.from(history.values())};
    persist(KEY, JSON.stringify(data));
  }

  // A book page contains a small count header followed by sparse numeric rows.
  // Keeping the header in the same storage write prevents stale totals on failure.
  // No wording, examples or answer choices are duplicated in localStorage.
  function isBook(t) {
    return Number.isInteger(t?.book) && Number.isInteger(t.idx) && t.idx >= 0 &&
      t.idx < books()[t.book]?.count;
  }
  const bookKey = (book,start) => BOOK_KEY + book + ':' + start;
  function pages(book) {
    if (bookPages.has(book)) return bookPages.get(book);
    const pages = new Map();
    bookPages.set(book,pages);
    try {
      const storage = window.localStorage;
      if (storage.length === 0) return pages;
      for (let start = 0; start < books()[book].count; start += PAGE) {
        const key = bookKey(book,start), raw = storage.getItem(key);
        if (!raw) continue;
        try {
          const separator = raw.indexOf('\n');
          if (separator < 0) throw Error('Missing header');
          const stats = JSON.parse(raw.slice(0,separator));
          const {owned,wrong,legendary,schedule} = stats;
          if (![owned,wrong,legendary].every(n => n === count(n) && n <= PAGE) ||
              !schedule || typeof schedule !== 'object' ||
              Object.values(schedule).some(n => n !== count(n) || n > PAGE)) throw Error('Bad counts');
          pages.set(start,{key,book,start,stats,packed:raw.slice(separator+1)});
        } catch (_) {
          storageWarning = '部分学习记录无法读取，其余进度仍可使用。';
        }
      }
    } catch (_) {
      storageWarning = '未能读取本机存档。本次学习可继续，请检查浏览器的存储权限。';
    }
    return pages;
  }
  function readRows(page) {
    if (page.rows) return page.rows;
    const rows = page.rows = new Map();
    const {book,start} = page;
    try {
      for (const values of JSON.parse(page.packed)) {
        if (!Array.isArray(values) || values.length !== 10) continue;
        const [slot,wins,losses,profit,flags,days,reviews,next,lastWin,updated] = values;
        if (!values.every(Number.isFinite) || !Number.isInteger(slot) || slot < 0 || slot >= PAGE ||
            ![wins,losses,flags,days,reviews,next,lastWin,updated].every(n => count(n) === n) ||
            !wins && !losses || flags >= gaps.length * 128) continue;
        const idx = start + slot, item = {book,idx,level:book+4};
        if (!isBook(item)) continue;
        const modes = modeKeys.filter((_,i) => flags & (1<<i));
        rows.set(idx,{item,wins,losses,profit,modes,wrong:!!(flags & 64),stage:flags>>7,days,reviews,next,lastWin,updated});
      }
    } catch (_) {
      storageWarning = '部分学习记录无法读取，其余进度仍可使用。';
    }
    delete page.packed;
    return rows;
  }
  function savePage(page) {
    const stats = page.stats = {owned:0,wrong:0,legendary:0,schedule:{}};
    const rows = [];
    for (const [idx,r] of page.rows) {
      const mask = r.modes.reduce((bits,mode) => bits | (1<<modeKeys.indexOf(mode)),0);
      const flags = mask | (r.wrong ? 64 : 0) | (r.stage<<7);
      rows.push([idx-page.start,r.wins,r.losses,r.profit,flags,r.days,r.reviews,r.next,r.lastWin,r.updated]);
      if (r.wins) stats.owned++;
      if (grade(r) === 5) stats.legendary++;
      if (r.wrong) stats.wrong++;
      else stats.schedule[r.next] = (stats.schedule[r.next] || 0) + 1;
    }
    persist(page.key,JSON.stringify(stats)+'\n'+JSON.stringify(rows));
  }
  function pageFor({book,idx}, create = false) {
    const start = idx - idx % PAGE, map = pages(book);
    if (create && !map.has(start)) map.set(start,{key:bookKey(book,start),book,start,rows:new Map()});
    return map.get(start);
  }
  function lookup(item) {
    if (!isBook(item)) return item && history.get(id(item));
    const page = pageFor(item);
    return page && readRows(page).get(item.idx);
  }
  function resolve(r, brief = false) {
    const {item} = r;
    if (!isBook(item)) return item;
    const B = window.AuctionBooks;
    return brief && B.brief ? B.brief(item.book,item.idx) : B.item(item.book,item.idx);
  }
  function record(item, success, mode, profit = 0, {review=false} = {}) {
    if (!validEntry(item)) return;
    const r = lookup(item) || fresh();
    const day = today();
    if (success) {
      const scheduled = !r.wrong && r.wins && r.next && day >= r.next;
      if (scheduled) {
        r.reviews++;
        r.stage = Math.min(gaps.length - 1, r.stage + 1);
      }
      if (day > r.lastWin || r.lastWin === 0) r.days++;
      // A forced end-of-stage correction is still a win, but cannot retire
      // a mistake. Only a separate review can start its next interval.
      const keep = r.wrong && (isBook(item) || item.level===3) && !review;
      if (!keep && (!r.wins || r.wrong || scheduled)) r.next = day + gaps[r.stage];
      r.lastWin = day;
      r.wins++;
      r.wrong = keep;
      if (Object.prototype.hasOwnProperty.call(modes, mode) && !r.modes.includes(mode)) r.modes.push(mode);
    } else {
      r.losses++;
      r.wrong = true;
      r.next = day;
      r.stage = 0;
    }
    r.profit += num(profit);
    r.updated = Date.now();
    if (isBook(item)) {
      const page = pageFor(item,true);
      r.item = {book:item.book,idx:item.idx,level:4+item.book};
      page.rows.set(item.idx,r);
      savePage(page);
    } else {
      // Replacing a custom deck must not break old reviews.
      const {word,meaning,pos,level,example,foils,wrong,note} = item;
      r.item = {word,meaning,pos,level,example,foils,wrong,note};
      history.set(id(item),r);
      save();
    }
    ah()?.learned?.(item, !!success, !!review);
    return get(item);
  }
  function get(item) {
    const {item:_, ...r} = lookup(item) || fresh();
    return {...r, modes:r.modes.slice(), rank:grade(r)};
  }
  const rank = item => grade(lookup(item) || fresh());
  const isDue = (r, day) => !!r && (r.wrong || !!(r.next && r.next <= day));
  const due = item => isDue(lookup(item), today());
  const custom = () => deck.slice();
  function scheduledCount(stats,day) {
    let due = stats.wrong;
    for (const date in stats.schedule) if (+date <= day) due += stats.schedule[date];
    return due;
  }
  function* selectedPages(book) {
    for (const {id} of books()) if (book == null || id === book) yield* pages(id).values();
  }
  function records(view,book,date) {
    const day = today(), all = [];
    const matches = view === 'future' ? r => !r.wrong && r.next===date :
      view === 'history' ? r => r.losses > 0 || r.wrong : view === 'mistakes' ? r => r.wrong :
      view === 'review' ? r => isDue(r,day) : r => r.wins;
    if (book == null || book==='custom') for (const r of history.values())
      if ((r.item.level===3 || (book==null && view==='owned')) && matches(r)) all.push(r);
    for (const page of selectedPages(book)) {
      const {stats} = page;
      // Even a page with no pending mistakes can contain past losses.
      if (view==='mistakes' && !stats.wrong || view==='review' && !scheduledCount(stats,day) ||
          view==='owned' && !stats.owned || view==='future' && !stats.schedule[date]) continue;
      for (const r of readRows(page).values()) if (matches(r)) all.push(r);
    }
    return all;
  }
  function requeue(rows) {
    const changed = new Set();
    let customChanged = false;
    for (const r of rows) {
      if (r.wrong || !r.losses) continue;
      r.wrong = true;
      if (isBook(r.item)) changed.add(pageFor(r.item));
      else customChanged = true;
    }
    for (const page of changed) savePage(page);
    if (customChanged) save();
    ah()?.refreshCounts?.();
  }
  // A high miss rate takes priority. On ties, serve the oldest pending card
  // first, so a recent failed attempt cannot displace the rest of the queue.
  const accuracy = r => Math.round(100*r.wins/(r.wins+r.losses))+'%';
  const misses = (a,b) => b.losses / (b.wins+b.losses) - a.losses / (a.wins+a.losses) ||
    b.losses-a.losses || a.updated-b.updated;
  const priority = (a,b) => Number(b.wrong)-Number(a.wrong) ||
    (a.wrong ? misses(a,b) : a.next-b.next || misses(a,b));
  function queueRows(view,limit,book) {
    const list = records(view,book).sort(priority);
    return list.slice(0,limit == null ? list.length : count(limit));
  }
  const queue = (view,limit,book) => queueRows(view,limit,book).map(r => resolve(r));
  // Saved book rows store IDs only. Fetch text before a drill, never on the home screen.
  function waitForPractice(deck,book,ready) {
    if ((deck!==4 && deck!==5) || !window.AuctionBooks?.waitFor) return false;
    return window.AuctionBooks.waitFor(queueRows(deck===4?'mistakes':'review',30,book).map(r=>r.item),ready);
  }
  const mistakes = (limit,book) => queue('mistakes',limit,book);
  const review = (limit,book) => queue('review',limit,book);
  function summary(book) {
    let owned = 0, wrong = 0, legendary = 0, due = 0, tomorrow = 0;
    const day = today();
    if (book == null || book==='custom') for (const r of history.values()) {
      if (book==='custom'&&r.item.level!==3)continue;
      if (r.wins) owned++;
      if (grade(r) === 5) legendary++;
      if (r.item.level!==3)continue;
      if (r.wrong) wrong++;
      if (isDue(r,day)) due++;
      else if (r.next===day+1) tomorrow++;
    }
    for (const {stats} of selectedPages(book)) {
      owned += stats.owned;
      wrong += stats.wrong;
      legendary += stats.legendary;
      due += scheduledCount(stats,day);
      tomorrow += stats.schedule[day+1] || 0;
    }
    return {owned,wrong,legendary,due,tomorrow};
  }
  // The calendar can be drawn from sparse page headers. No vocabulary file
  // needs to load until a date is opened.
  function week(book) {
    const day=today(), plan=[summary(book).due,0,0,0,0,0,0];
    if (book==null || book==='custom') for (const r of history.values()) {
      const delta=r.next-day;
      if (r.item.level===3 && !r.wrong && delta>0 && delta<7) plan[delta]++;
    }
    for (const {stats} of selectedPages(book))
      for (let i=1;i<7;i++) plan[i]+=stats.schedule[day+i]||0;
    return plan;
  }
  const activeItem=t=>isBook(t) || (t?.level===3 && validEntry(t));
  const identity=t=>isBook(t) ? t.book+':'+t.idx : 'c:'+id(t);
  function uniqueItems(items,skip=[],limit=Infinity) {
    const keys=new Set(skip.map(identity)), out=[];
    for (const t of items) {
      if (!activeItem(t)) continue;
      const key=identity(t);
      if (keys.has(key)) continue;
      keys.add(key);
      out.push(t);
      if (out.length>=limit) break;
    }
    return out;
  }
  function sprintItems(book,skip=[]) {
    const pending=queueRows('review',null,book).map(r=>r.item);
    const chosen=uniqueItems(pending,skip,5);
    if (chosen.length===5) return chosen;
    const seen=records('owned',book).filter(r=>!r.wrong && activeItem(r.item))
      .sort((a,b)=>grade(a)-grade(b) || misses(a,b)).map(r=>r.item);
    const starters=[];
    if (book==='custom') starters.push(...deck);
    else {
      // Use the preloaded first stages only. A quick drill cannot unlock
      // levels or fetch words from later chapters on a fresh install.
      const source=book==null ? books() : books().filter(b=>b.id===book);
      const groups=source.map(({id})=>(window.AuctionCampaign?.stageIndices(id,0)||[])
        .map(idx=>({book:id,idx})));
      for (let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)
        for (const group of groups) if (group[i]) starters.push(group[i]);
    }
    return uniqueItems([...chosen,...seen,...starters],skip,5);
  }

  // Parse a two-column CSV or TSV record, including quoted fields and doubled quotes.
  function columns(line) {
    const delimiter = line.includes('\t') ? '\t' : /[，,]/.test(line) ? line.match(/[，,]/)[0] : '';
    if (!delimiter || (!line.startsWith('"') && /[\u3400-\u9fff]/.test(line.split(delimiter)[0]))) {
      const pair = line.match(/^(.+?)\s+((?:(?:adj|adv|n|v|prep|conj|pron|vt|vi)\.\s*)?[\u3400-\u9fff].*)$/i);
      return pair ? [pair[1],pair[2]] : [];
    }
    const fields = [];
    let part = '', quoted = false;
    for (let j=0; j<line.length; j++) {
      const ch = line[j];
      if (ch === '"' && (quoted || !part.trim())) {
        if (quoted && line[j+1] === '"') { part += '"'; j++; }
        else quoted = !quoted;
      } else if (ch === delimiter && !quoted) {
        fields.push(part.trim());
        part = '';
      } else part += ch;
    }
    if (quoted) return [];
    fields.push(part.trim());
    if (fields.length < 2) return [];
    return [fields[0],fields.slice(1).join('，')];
  }
  function parseRows(text) {
    const entries = [], issues = [], seenWords = new Map(), seenGlosses = new Map();
    let first = true;
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const pair = columns(line);
      const word = str(pair[0]).replace(/’/g,"'");
      const meaning = String(pair[1] ?? '').trim().replace(/ +/g,' ');
      const header = first && /^(word|english|英文|英语|单词|词条)$/i.test(word) &&
        /^(meaning|chinese|definition|translation|中文|释义|含义|中文释义|翻译)$/i.test(meaning);
      first = false;
      if (header) continue;
      const key = lower(word);
      const glosses = str(meaning).replace(/\([^()]*\)/g,'').split(/[;,、/|]/)
        .map(s => s.replace(/^(?:(?:adj|adv|n|v|prep|conj|pron|vt|vi)\.\s*)+/i,'').replace(/[^\u3400-\u9fffA-Za-z0-9]/g,'').toLowerCase()).filter(Boolean);
      const overlap = glosses.find(g => seenGlosses.has(g));
      let error = '';
      if (!pair.length || !word || !meaning) error = '缺少英文、释义或分隔符';
      else if (word.length > 40 || meaning.length > 64) error = '英文超过 40 或释义超过 64 个字符';
      else if (!/^[A-Za-z][A-Za-z0-9 .'-]*$/.test(word) || !/[\u3400-\u9fff]/.test(meaning)) error = '请按英文、中文释义的顺序填写';
      else if (/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(meaning) || !glosses.length) error = '释义包含无效字符';
      else if (seenWords.has(key)) error = '与第 ' + seenWords.get(key) + ' 行英文重复';
      else if (overlap) error = '与第 ' + seenGlosses.get(overlap) + ' 行释义重复';
      if (error) { issues.push('第 ' + (i+1) + ' 行 · ' + error); continue; }
      seenWords.set(key,i+1);
      glosses.forEach(g => seenGlosses.set(g,i+1));
      entries.push({word,meaning});
    }
    return {entries, issues};
  }
  function makeDeck(entries) {
    return entries.map(({word, meaning}, i) => {
      const n = entries.length;
      const others = [entries[(i+1)%n],entries[(i + Math.ceil(n/2))%n]];
      return { word, meaning, pos:'', level:3, example:'', note:'',
        wrong:others.map(t => t.meaning), foils:others.map(t => t.word) };
    });
  }
  restore();

  function dialog(title, body) {
    const root = ah().modal(title, '<div class="lib-wrap"><div class="lib-flow">' +
      (storageWarning ? '<p role="status" class="lib-warn">' + escape(storageWarning) + '</p>' : '') + body + '</div></div>');
    return root.querySelector('.lib-wrap');
  }
  const btn = (name, label, variant='') => '<button type="button" class="lib-btn ' + variant + '" data-lib="' + name + '">' + label + '</button>';
  const tag = r => '<span class="lib-tag">' + ranks[grade(r)] + '</span>';
  function reviewText(r) {
    if(!isBook(r.item)&&r.item.level!==3)return '已存档';
    if (r.wrong) return '错词待练';
    const wait = r.next - today();
    return wait <= 0 ? '今日复习' : wait === 1 ? '明天复习' : wait + ' 天后复习';
  }
  // A hint only appears when we can hide every standalone occurrence.
  function sentence(t,hidden=false) {
    if (!t.example) return '';
    const term=t.word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const expression=new RegExp('(^|[^A-Za-z])('+term+'|___)(?=$|[^A-Za-z])','gi');
    const value=String(t.example);
    let out='', offset=0, match;
    while ((match=expression.exec(value))) {
      out+=escape(value.slice(offset,match.index)+match[1]);
      out+=hidden?'<span class="study-gap">____</span>':'<mark>'+escape(match[2]==='___'?t.word:match[2])+'</mark>';
      offset=match.index+match[0].length;
    }
    return hidden && !offset?'':out+escape(value.slice(offset));
  }
  const example=t=>t.example?'<p lang="en" class="study-example">'+sentence(t)+'</p>':'';
  // Built-in and imported decks keep each distractor's English and Chinese together.
  function contrast(item,chosen,mode){
    if(!chosen||!['english','meaning'].includes(mode))return null;
    const {wrong,foils}=item;
    if(!Array.isArray(wrong)||!Array.isArray(foils))return null;
    const i=(mode==='english'?foils:wrong).indexOf(chosen);
    return i>=0&&foils[i]&&wrong[i]?{word:foils[i],meaning:wrong[i]}:null;
  }
  const backToCollection=()=>collection(false);
  const lessonCat=face=>'<span aria-hidden="true" class="study-cat">'+ah().cat(face)+'</span>';
  const dateLabel=day=>{
    const d=new Date(day*86400000);
    return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日';
  };
  const canListen=t=>!!window.AuctionSound?.hasClip?.(t.word,t.book);
  const voiceButton=t=>canListen(t)?ah().listen(t):'';
  // One real word from each book, starting with the IELTS entry “tar”.
  const samples=()=>[[4,4746],[2,2153],[0,450],[1,262],[3,9416]].map(([book,idx])=>window.AuctionBooks.item(book,idx));
  function trial(back=backToCollection){
    const items=samples();
    const root=dialog('复习试玩',`<div class="lib-qa">
      <div class="lib-cue"><small>明天复习 · ${dateLabel(today()+1)}</small><div><b>5 个词等你来</b></div>${lessonCat()}</div>
      <p class="lib-note">到了明天，这些词会自动移到「今日复习」。</p>
      <div class="lib-list">${items.map(t=>`<div><b lang="en">${escape(t.word)}</b><span>${escape(deckName(t.level))}</span>${voiceButton(t)}</div>`).join('')}</div>
      ${btn('simulate','快进到明天，开始复习','lib-primary')}
      <p class="lib-note">试玩不改存档，也不会花金币。</p>
      ${btn('back','返回藏品馆')}
    </div>`);
    root.querySelector('[data-lib=back]').onclick=back;
    root.querySelector('[data-lib=simulate]').onclick=()=>drill(items,back,'demo');
  }
  function loadCards(refs,ready) {
    const done=()=>ready(refs.map(item=>resolve({item})).filter(validEntry));
    if(!window.AuctionBooks?.waitFor?.(refs,done)) done();
  }
  function futureList(book,back,date,first=0){
    const rows=records('future',book,date);
    if(first>=rows.length || date<=today())return back();
    const end=Math.min(rows.length,first+5);
    loadCards(rows.slice(first,end).map(r=>r.item),items=>{
      if(date<=today())return back();
      const root=dialog(date===today()+1?'明天复习':'复习预告',`<div class="lib-qa">
        <div class="lib-split"><b>${ah().paw}${dateLabel(date)} · ${rows.length} 词</b>${btn('back','返回藏品馆')}</div>
        <p class="lib-note">到期后会自动出现在「今日复习」。提前练习不改进度。</p>
        ${btn('early','提前练习 · '+items.length+' 词','lib-primary')}
        <div class="lib-list">${items.map(t=>`<div><b lang="en">${escape(t.word)}</b><span>${escape(t.meaning)}</span>${voiceButton(t)}</div>`).join('')}</div>
        ${rows.length>5?`<div class="lib-split">${btn('prev','上一组')}<span>${first+1} – ${end}</span>${btn('next','下一组')}</div>`:''}
      </div>`);
      root.querySelector('[data-lib=back]').onclick=back;
      root.addEventListener('datechange',back);
      root.querySelector('[data-lib=early]').onclick=()=>drill(items,()=>futureList(book,back,date,first));
      for(const [act,pos] of [['prev',first-5],['next',end]]){
        const b=root.querySelector('[data-lib='+act+']');
        if(!b)continue;
        b.disabled=pos<0||pos>=rows.length;
        b.onclick=()=>futureList(book,back,date,pos);
      }
    });
  }
  function dueDrill(book,back,kind='due') {
    const refs=queueRows(kind==='wrong'?'mistakes':'review',5,book).map(r=>r.item);
    if(!refs.length)return back();
    loadCards(refs,items=>drill(items,back,kind,book));
  }
  function sprint(book,back,skip=[]) {
    const refs=sprintItems(book,skip);
    if(!refs.length)return back();
    loadCards(refs,items=>drill(items,back,'sprint',book,skip));
  }
  function roundReview(items,back=backToCollection) {
    const refs=uniqueItems(items).sort((a,b)=>Number(!!lookup(b)?.wrong)-Number(!!lookup(a)?.wrong));
    if(!refs.length)return back();
    loadCards(refs,rows=>drill(rows,back,'round'));
  }
  // Early previews and the demo are read-only, all other drills save per tap.
  // Practice never replaces the auction checkpoint or spends coins.
  function drill(items,back,kind='early',book,skip=[]){
    if(!items.length)return back();
    const demo=kind==='demo',live=!demo&&kind!=='early';
    const title={demo:'今日复习 · 试玩',early:'提前练习',due:'今日复习',wrong:'错词快练',
      round:'本局回顾',sprint:'闪练',single:'单词复习'}[kind];
    const results=[];
    const note=demo?'试玩不写入存档':live?'每答一词就保存，不影响拍卖进度':'提前练习不改变复习计划';
    function finish(){
      const errors=items.filter((_,i)=>!results[i].ok);
      const corrected=results.filter(r=>r.fixed).length;
      const solved=items.length-errors.length;
      const continued=skip.concat(items);
      const remaining=kind==='due'?summary(book).due:kind==='wrong'?summary(book).wrong:0;
      const nextGroup=kind==='sprint'&&!errors.length?sprintItems(book,continued):[];
      const again=errors.length?'再练错词 · '+errors.length:remaining?'下一组 · '+Math.min(5,remaining):
        nextGroup.length?'换一组':!live?'再来一轮':'';
      const status=corrected?'已订正 '+corrected+' 个错词':errors.length?
        (live?'答错的词已收进错词本':'再看一遍没记牢的词'):'全对啦！';
      const root=dialog(title,`<div class="lib-qa">
        <div class="study-finish">
          <div><small>${escape(status)}</small><strong>答对 ${solved} / ${items.length} 词</strong>
          <div class="lib-progress" aria-hidden="true">${results.map(res=>'<i class="'+(res.ok?'yes':'no')+'"></i>').join('')}</div></div>
          ${lessonCat(errors.length===items.length?'oops':'cheer')}
        </div>
        <div class="lib-actions">${btn('back',kind==='round'?'返回结算':kind==='sprint'?'完成':'返回')}${again?btn('again',again,'lib-primary'):''}</div>
        <div class="lib-list study-result">${items.map((t,i)=>`<div>
          <b class="${results[i].ok?'yes':'no'}" aria-label="${results[i].ok?'答对':'答错'}">${results[i].ok?'✓':'×'}</b>
          <span><b lang="en">${escape(t.word)}</b><small>${escape(t.meaning)}</small></span>
          ${voiceButton(t)}</div>`).join('')}</div>
        <p class="lib-note">${demo?'正式复习时，首次到期答对的词会在 2 天后再出现，答错的词会进入错词本。':note}</p>
      </div>`);
      root.querySelector('[data-lib=back]').onclick=back;
      if(again)root.querySelector('[data-lib=again]').onclick=()=>{
        if(errors.length)return drill(errors,back,kind,book,continued);
        if(remaining)return dueDrill(book,back,kind);
        if(nextGroup.length)return loadCards(nextGroup,rows=>drill(rows,back,kind,book,continued));
        drill(items,back,kind,book);
      };
    }
    function question(){
      const i=results.length,t=items[i];
      if(!t)return finish();
      const previous=lookup(t);
      const alternatives=Array.isArray(t.wrong)?t.wrong.filter(value=>value&&value!==t.meaning):[];
      // Prefer the direction the learner has yet to master.
      const hasChinese=previous?.modes.includes('meaning')||false;
      const hasEnglish=previous?.modes.includes('english')||false;
      const english=alternatives.length<2 || (live && hasChinese!==hasEnglish ? hasChinese : i%2===1);
      const prompt=english?t.meaning:t.word,key=english?t.word:t.meaning;
      const pool=new Set([key,...(english?(Array.isArray(t.foils)?t.foils.filter(Boolean):[]):alternatives)]);
      // Some early custom cards stored no distractors.
      for(let j=0;pool.size<3&&j<4;j++){
        const alt=window.AuctionBooks.brief(0,j);
        if(alt)pool.add(english?alt.word:alt.meaning);
      }
      const choices=window.AuctionEngine.shuffle([...pool].slice(0,3));
      const clue=sentence(t,true);
      const label=!live?'':previous?.wrong?'错词':previous&&isDue(previous,today())?'到期':previous?'巩固':'新词';
      const root=dialog(title,`<div class="lib-qa study-question">
        <div class="lib-split"><b>${ah().paw} ${escape(deckName(t.level))} · ${i+1} / ${items.length}</b>${btn('back','返回')}</div>
        <div class="lib-progress" aria-hidden="true">${items.map((_,j)=>'<i class="'+(j===i?'here':j>i?'':results[j].ok?'yes':'no')+'"></i>').join('')}</div>
        <div class="lib-cue"><small>${label?'<em>'+label+'</em>':''}${english?'选出英文单词':'选出中文释义'}</small>
          <div><b lang="${english?'zh':'en'}">${escape(prompt)}</b>${english?'':voiceButton(t)}</div>${lessonCat()}</div>
        <div class="lib-answers">${choices.map((v,j)=>btn('pick','<i>'+'ABC'[j]+'</i><span lang="'+(english?'en':'zh')+'">'+escape(v)+'</span>')).join('')}</div>
        ${clue?`<details class="study-hint"><summary>看例句提示</summary><p lang="en">${clue}</p></details>`:''}
        <div class="lib-note" role="status">${note}</div>
        ${btn('next',i+1===items.length?'查看成绩':'下一词','lib-primary')}
      </div>`);
      root.querySelector('[data-lib=back]').onclick=back;
      const next=root.querySelector('[data-lib=next]');
      next.hidden=true;
      next.onclick=question;
      const buttons=[...root.querySelectorAll('[data-lib=pick]')];
      buttons.forEach((button,j)=>button.onclick=()=>{
        if(results.length!==i)return;
        const ok=choices[j]===key;
        results.push({ok,fixed:live&&ok&&previous?.wrong});
        if(ok)ah().correctPulse?.();
        let schedule='';
        if(live){
          const result=record(t,ok,english?'english':'meaning',0,{review:!!previous});
          schedule=storageWarning||(!ok?'已加入错词本':('下次复习 · '+dateLabel(result.next)));
          ah().refreshCounts();
        }
        buttons.forEach((b,k)=>{
          b.disabled=true;
          if(choices[k]===key||j===k){
            b.classList.add(choices[k]===key?'yes':'no');
            b.querySelector('i').textContent=choices[k]===key?'✓':'×';
          }
        });
        root.querySelector('.lib-progress .here').className=ok?'yes':'no';
        root.querySelector('.lib-cue .study-cat').outerHTML=lessonCat(ok?'cheer':'oops');
        root.querySelector('.study-hint')?.remove();
        const other=!ok&&contrast(t,choices[j],english?'english':'meaning');
        const feedback=root.querySelector('.lib-note');
        feedback.classList.add('study-feedback');
        feedback.innerHTML=`<div><b lang="en">${escape(t.word)}</b><span>${escape(t.meaning)}</span>${voiceButton(t)}</div>
          ${other?`<div class="study-other"><b lang="en">${escape(other.word)}</b><span>${escape(other.meaning)}</span><small>你选的</small></div>`:''}
          ${example(t)}${schedule?'<small>'+escape(schedule)+'</small>':''}`;
        window.AuctionSound.play(ok?'win':'error');
        next.hidden=false;
        next.focus({preventScroll:true});
        next.scrollIntoView({block:'nearest'});
      });
    }
    question();
  }
  function mastery(g) {
    return '<div class="study-rank" aria-label="收藏等级 '+g+' / 5">'+ranks.slice(1).map((name,i)=>
      '<span class="lib-r'+(i+1)+(i<g?' earned':'')+'">'+ah().paw+name+'</span>').join('')+'</div>';
  }
  function details(r, back) {
    const t=resolve(r), live=activeItem(t);
    const ipa=window.AuctionSound?.phonetic?.(t) || t.ipa;
    const name=escape(deckName(t.level));
    const senses=(t.full||t.meaning).split(' / ').map(s=>'<p>'+escape(s)+'</p>').join('');
    const g=grade(r);
    const solved=r.modes.map(k=>modes[k]).join('、')||'暂无';
    const root=dialog('词条详情',`
      <div class="lib-split">${btn('back','← 返回列表')}<span class="lib-sub">${name} · ${reviewText(r)}</span></div>
      <div class="lib-feature lib-r${g}">
        <div class="lib-split"><div class="lib-row">${tag(r)}<span class="lib-sub">${t.full?'':escape(t.pos)}</span></div>${btn('speak','听发音')}</div>
        <h3 lang="en">${escape(t.word)}</h3>
        ${ipa?'<span lang="en" class="lib-ipa">/'+escape(ipa)+'/</span>':''}
        <div class="lib-meaning">${senses}</div>
        ${example(t)}
        ${t.note?'<p class="lib-sub">'+escape(t.note)+'</p>':''}
      </div>
      ${live?`<div class="lib-actions">${isDue(r,today())?btn('single',r.wrong?'现在订正':'复习这个词','lib-primary'):
        btn('early','提前练一次','lib-primary')}${r.wrong?btn('practice','错词专场'):r.losses?btn('restore','加入待重练'):''}</div>`:''}
      <div class="lib-stats lib-rule">
        <div><b>${r.wins}</b><span class="lib-sub">答对</span></div>
        <div><b>${r.losses}</b><span class="lib-sub">答错</span></div>
        <div><b>${accuracy(r)}</b><span class="lib-sub">正确率</span></div>
      </div>
      ${mastery(g)}
      <div class="lib-spread">
        ${live?'<b class="lib-strong">'+(g<5?'升至'+ranks[g+1]+' · ':'')+nextGoals[g]+'</b>':''}
        <p class="lib-sub">已答对题型 · ${escape(solved)}</p>
        <p class="lib-sub">累计 ${r.days} 天答对，完成 ${r.reviews} 次到期复习。</p>
      </div>`);
    const action=name=>root.querySelector('[data-lib="'+name+'"]');
    action('back').onclick=back;
    root.addEventListener('datechange',()=>details(r,back));
    if(action('early'))action('early').onclick=()=>drill([t],()=>details(r,back));
    if(action('single'))action('single').onclick=()=>drill([t],back,'single');
    const voice=action('speak');
    if(canListen(t))voice.onclick=()=>ah().speak(t.word,t.book);
    else{
      voice.disabled=true;
      voice.textContent='暂无录音';
      voice.title='词库暂未收录这个词的读音';
    }
    if(action('practice')) action('practice').onclick=()=>ah().practice('mistakes',isBook(t)?t.book:'custom');
    if(action('restore')) action('restore').onclick=()=>{ requeue([r]); details(r,back); };
  }
  function calendar(book) {
    const day=today(), plan=week(book), due=plan[0];
    const days=plan.map((n,i)=>{
      const date=new Date((day+i)*86400000);
      const label=i===0?'今天':i===1?'明天':'周'+'日一二三四五六'[date.getUTCDay()];
      const title=dateLabel(day+i)+' · '+n+' 词';
      return `<button type="button" data-day="${i}" ${i===1?'data-lib="tomorrow"':''} aria-label="${label} · ${title}" title="${title}" ${n?'':'disabled'}>
        <span>${label}</span><b>${n>999?'999+':n||'–'}</b></button>`;
    }).join('');
    return `<section class="lib-plan" aria-label="七日复习日历">
        <div class="lib-split"><b>${ah().paw} 复习日历</b><span class="lib-sub">未来 7 天</span></div>
        <div class="study-week">${days}</div>
        <div class="study-start">${due?btn('today','今日复习 · '+Math.min(5,due)+' 词','lib-primary')+btn('review','拍卖复习'):
          btn('sprint','闪练一组','lib-primary')+btn('demo','试玩 5 词')}</div>
        <p class="lib-sub">${due?'今天还有 '+due+' 词，错词优先。':'今天没有待复习的词。'}${plan.slice(1).some(Boolean)?'点日期可提前练。':''}</p>
      </section>`;
  }
  function collection(wrongOnly,initial={}) {
    const state={q:'',filter:'',book:undefined,limit:12,order:'',...initial};
    const {book}=state, total=summary(book), day=today();
    const past=!!(wrongOnly&&state.past);
    const historyRows=wrongOnly?records('history',book):[];
    const amount=past?historyRows.length:wrongOnly?total.wrong:total.owned;
    const title=wrongOnly?'错词本':'藏品馆';
    const options=['全部等级','待复习',...ranks.slice(1)];
    const source=book==null?'':String(book);
    const sourceNames=[['','全部词书'],...books().map(b=>[String(b.id),b.name]),['custom','自定义']];
    const root=dialog(title,`
      <div class="lib-split study-top">
        <select class="lib-input" data-source aria-label="按词书筛选">
          ${sourceNames.map(([value,name])=>'<option value="'+value+'" '+(value===source?'selected':'')+'>'+escape(name)+'</option>').join('')}
        </select>
        ${btn('swap',wrongOnly?'查看藏品':'错词本 · '+total.wrong)}
      </div>
      ${wrongOnly?`<div class="lib-tabs" role="group" aria-label="错词范围">
        <button type="button" data-lib="pending" aria-pressed="${!past}">待重练 · ${total.wrong}</button>
        <button type="button" data-lib="history" aria-pressed="${past}">历史错词 · ${historyRows.length}</button></div>
        ${!amount?'':past?`<p class="lib-sub">这里保留订正过的词。按词书或关键词筛选后，能把它们放回待重练。</p>${btn('restore','加入待重练','lib-primary')}`:
          `<div class="study-mistakes">
            <div><strong>错词快练</strong><p class="lib-sub">优先练常错的词，答对就移出待重练。关末补练不会移除错词。</p></div>${lessonCat('oops')}
            <div class="study-start">${btn('quick','快练 '+Math.min(5,total.wrong)+' 词','lib-primary')}${btn('practice','错词拍卖')}</div>
          </div>`}`:
      calendar(book)+`<details class="lib-rule study-guide">
        <summary>${amount} 件藏品 · ${total.legendary} 件传说</summary>
        <div class="lib-spread lib-sub">${nextGoals.slice(0,5).map((goal,i)=>'<div><b class="lib-strong">'+ranks[i+1]+'</b> · '+goal+'</div>').join('')}
        <div>条件逐级累计。首次答对后从明天开始复习，按时答对后，间隔延长至 2、4、7、21 天。答错后立即进入错词本。</div></div>
      </details>`}
      ${amount?`
        <div class="lib-bar">
          <input type="search" class="lib-input" placeholder="搜索单词或释义" aria-label="搜索单词或释义" autocomplete="off">
          <select class="lib-input" data-order aria-label="排列顺序">
            <option value="">${wrongOnly?'易错优先':'待复习优先'}</option>
            <option value="recent">最近学习</option>
            ${wrongOnly?'':'<option value="weak">易错优先</option>'}
            <option value="losses">答错次数</option>
          </select>
          ${wrongOnly?'':'<select class="lib-input" data-filter aria-label="按等级筛选">'+options.map((name,i)=>'<option value="'+(i||'')+'">'+name+'</option>').join('')+'</select>'}
        </div>
        <span class="lib-sub" data-found aria-live="polite" hidden></span>
        <div class="lib-cards"></div>${btn('more','查看更多')}`:`
        <div class="lib-empty">${window.AuctionCats?.study?.()||lessonCat('cheer')}<b class="lib-strong">${past?'还没有答错记录':wrongOnly?'没有待重练的单词':'等待第一件藏品'}</b>
        <p class="lib-sub">${historyRows.length?'点「历史错词」可找回之前答错过的词。':wrongOnly?'答错的词会自动收在这里。':'答对一次，单词就会成为你的藏品。'}</p>
        ${book==='custom'&&!deck.length?btn('import','导入词库'):wrongOnly?btn('sprint','闪练一组','lib-primary'):''}</div>`}
      `);
    const act=name=>root.querySelector('[data-lib="'+name+'"]');
    const on=(name,run)=>{const el=act(name);if(el)el.onclick=run;};
    const back=()=>collection(wrongOnly,state);
    root.addEventListener('datechange',back);
    const sourceMenu=root.querySelector('[data-source]');
    sourceMenu.onchange=()=>{
      const value=sourceMenu.value;
      collection(wrongOnly,{...state,book:value===''?undefined:value==='custom'?'custom':Number(value),limit:12});
    };
    for(const tab of ['pending','history']) on(tab,()=>collection(true,{...state,past:tab==='history',limit:12}));
    on('swap',()=>collection(!wrongOnly,{book}));
    on('demo',()=>trial(back));
    on('sprint',()=>sprint(book,back));
    on('import',()=>imports());
    on('quick',()=>dueDrill(book,back,'wrong'));
    on('today',()=>dueDrill(book,back));
    on('practice',()=>ah().practice('mistakes',book));
    on('review',()=>ah().practice('review',book));
    for(const b of root.querySelectorAll('[data-day]')){
      const i=Number(b.dataset.day);
      b.onclick=()=>i?futureList(book,back,day+i):dueDrill(book,back);
    }
    if(book==='custom'&&!deck.length&&!total.owned&&!total.due&&act('sprint')){
      act('sprint').textContent='导入词库';
      on('sprint',()=>imports());
      act('import')?.remove();
    }
    if(!amount)return root;
    const q=root.querySelector('input'), filter=root.querySelector('[data-filter]');
    const order=root.querySelector('[data-order]'), found=root.querySelector('[data-found]');
    const grid=root.querySelector('.lib-cards'), more=act('more');
    q.value=state.q;
    if(filter)filter.value=state.filter;
    order.value=state.order;
    const list=past?historyRows:wrongOnly?historyRows.filter(r=>r.wrong):records('owned',book);
    const index=new Map();
    function searchText(r) {
      if(!index.has(r)) {
        const t=resolve(r,true);
        index.set(r,lower(t.word+'\t'+t.meaning+'\t'+(t.full||'')));
      }
      return index.get(r);
    }
    const defaultOrder=wrongOnly?misses:(a,b)=>Number(isDue(b,day))-Number(isDue(a,day)) || b.updated-a.updated;
    function sort(){
      state.order=order.value;
      list.sort(({weak:misses,recent:(a,b)=>b.updated-a.updated,losses:(a,b)=>b.losses-a.losses||misses(a,b)})[state.order]||defaultOrder);
    }
    function draw(reset,focusIndex){
      if(!root.isConnected)return;
      if(reset)state.limit=12;
      state.q=q.value;
      state.filter=filter?.value||'';
      const term=lower(state.q), f=Number(state.filter);
      let visible=f?list.filter(r=>f===1?activeItem(r.item)&&isDue(r,day):grade(r)===f-1):list;
      // Opening the collection loads only its first page. Full-text search
      // needs all matching rows, but only for the active book and rank.
      const wanted=term?visible:visible.slice(0,state.limit);
      if(window.AuctionBooks?.waitFor?.(wanted.map(r=>r.item),()=>draw(false,focusIndex))){
        // A cancelled network request must not leave a stale batch action
        // targeting the previous filter. Keep a retry in the current panel.
        if(past)act('restore').hidden=true;
        found.hidden=true;
        grid.innerHTML=btn('retry','重新载入词条');
        act('retry').onclick=()=>draw(false,focusIndex);
        more.hidden=true;
        return;
      }
      if(term)visible=visible.filter(r=>searchText(r).includes(term));
      found.hidden=!(term || f);
      found.textContent='找到 '+visible.length+' 个词条';
      if(past){
        const restore=act('restore');
        const ready=visible.filter(r=>!r.wrong);
        restore.hidden=!ready.length;
        restore.textContent='加入待重练 · '+ready.length+' 词';
        restore.onclick=()=>{
          requeue(ready);
          collection(true,{...state,past:false,limit:12});
        };
      }
      grid.innerHTML=visible.slice(0,state.limit).map((r,i)=>{
        const t=resolve(r,true);
        return `
        <button type="button" data-index="${i}" class="lib-card lib-r${grade(r)}">
          <span class="lib-split">${tag(r)}<span class="lib-sub">${past&&r.wrong?'待重练 · ':''}${wrongOnly?'答错 '+r.losses+' 次':reviewText(r)}</span></span>
          <b lang="en">${escape(t.word)}</b>
          <span class="lib-sub">${escape(t.meaning)}</span>
          <span class="lib-origin">${escape(deckName(r.item.level))} · 正确率 ${accuracy(r)}</span>
        </button>`;
      }).join('')||'<div class="lib-empty lib-sub">没有匹配的词条，试试换个关键词或筛选条件。</div>';
      grid.querySelectorAll('button').forEach((el,i)=>{
        el.onclick=()=>{
          const offset=root.parentElement.scrollTop;
          details(visible[i],()=>{
            const restored=back();
            restored.parentElement.scrollTop=offset;
            restored.querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true});
          });
        };
      });
      more.hidden=state.limit>=visible.length;
      more.textContent='查看更多 · 剩余 '+Math.max(0,visible.length-state.limit)+' 个';
      if(focusIndex!=null)grid.querySelector('[data-index="'+focusIndex+'"]')?.focus();
    }
    q.oninput=()=>draw(true);
    if(filter)filter.onchange=()=>draw(true);
    order.onchange=()=>{sort();draw(true);};
    more.onclick=()=>{const first=state.limit;state.limit+=12;draw(false,first);};
    sort();
    draw(false);
    return root;
  }

  function imports(message = '') {
    const prior = deck.length;
    const root = dialog('自定义词库', `
      ${message ? '<p role="status" class="lib-strong">'+escape(message)+'</p>' : ''}
      ${prior ? `<div class="lib-rule lib-flow">
        <div class="lib-split"><b>当前词库 · ${prior} 词</b>${btn('play','开始拍卖','lib-primary')}</div>
        <div class="lib-actions">${btn('edit','载入原词表')}${btn('clear','清空词库','lib-danger')}</div>
      </div>` : ''}
      <div class="lib-spread">
        <b>粘贴词表或选择文件</b>
        <p class="lib-sub">每行一词，英文和中文释义用逗号或制表符隔开。支持短语，共 4–500 条。英文最长 40 个字符，释义最长 64 个字符。</p>
        <textarea aria-label="英文和中文词表" class="lib-input" rows="5" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="spring,春天&#10;look up,查阅&#10;harbor,港口&#10;glance,瞥一眼"></textarea>
        <div class="lib-row">${btn('file','选择文件')}<span class="lib-sub">UTF-8 · TXT / CSV / TSV</span></div>
        <input class="lib-file" type="file" tabindex="-1" aria-label="导入词表文件" accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values">
        <p class="lib-sub">同一英文或相同释义只保留首条，避免出现多个正确答案。词表仅保存在本机。</p>
      </div>
      <div class="lib-warn" role="alert" data-status hidden></div>
      <div class="lib-spread" data-preview hidden></div>
      <div class="lib-confirm" data-confirm hidden></div>
      <div class="lib-actions" data-actions>${btn('save',prior?'替换当前词库':'保存词库','lib-primary')}</div>`);
    const action = name => root.querySelector('[data-lib="'+name+'"]');
    const input = root.querySelector('textarea'), file = root.querySelector('input[type=file]');
    const status = root.querySelector('[data-status]'), preview = root.querySelector('[data-preview]');
    const confirm = root.querySelector('[data-confirm]'), accept = action('save');
    const actions = root.querySelector('[data-actions]');
    let candidate = [], errors = [], seq = 0;
    function cancelConfirm() {
      confirm.hidden = true;
      confirm.replaceChildren();
      actions.hidden = false;
    }
    function ask(text,label,run) {
      actions.hidden = true;
      confirm.hidden = false;
      confirm.innerHTML = '<p>' + escape(text) + '</p><div class="lib-actions">' +
        btn('cancel','取消') + btn('agree',label,'lib-primary') + '</div>';
      action('cancel').onclick = () => {cancelConfirm(); input.focus();};
      action('agree').onclick = run;
      action('cancel').focus();
    }
    function setStatus(text) {
      status.hidden = !text;
      status.textContent = text;
    }
    function update() {
      seq++;
      cancelConfirm();
      setStatus('');
      if (prior) action('edit').disabled = !!input.value.trim();
      accept.disabled = true;
      preview.hidden = true;
      preview.replaceChildren();
      candidate = [];
      errors = [];
      if (!input.value.trim()) return;
      if (input.value.length > 200000) return setStatus('词表过长。请分成 500 条以内的词表后再试。');
      const parsed = parseRows(input.value);
      candidate = parsed.entries;
      errors = parsed.issues;
      preview.hidden = false;
      const valid = candidate.length >= 4 && candidate.length <= 500;
      const row = t => '<div class="lib-table"><b lang="en">'+escape(t.word)+'</b><span>'+escape(t.meaning)+'</span></div>';
      preview.innerHTML = '<b>预览 · ' + candidate.length + ' 条有效' + (errors.length ? ' · 跳过 '+errors.length+' 行' : '') + '</b>' +
        (errors.length ? '<details class="lib-warn" open><summary>查看跳过原因</summary>'+errors.slice(0,6).map(e=>'<p>'+escape(e)+'</p>').join('') +
        (errors.length > 6 ? '<p>仅显示前 6 条，请更正后重新预览。</p>' : '') + '</details>' : '') +
        candidate.slice(0,3).map(row).join('') + (candidate.length > 3 ? '<details><summary>展开其余 '+(candidate.length-3)+' 条</summary>' + candidate.slice(3,500).map(row).join('') + '</details>' : '');
      if (!valid) setStatus(candidate.length < 4 ? '至少需要 4 条有效词条，请补充或更正。' : '最多支持 500 条有效词条，请拆分后重试。');
      accept.disabled = !valid;
    }
    input.oninput = update;
    action('file').onclick = () => file.click();
    file.onchange = async () => {
      const selected = file.files[0];
      file.value = '';
      if (!selected) return;
      cancelConfirm();
      const token = ++seq;
      const fail = msg => { setStatus(msg); accept.disabled = true; };
      if (!/\.(txt|csv|tsv)$/i.test(selected.name)) return fail('请选择 TXT、CSV 或 TSV 文件。');
      if (selected.size > 1024*1024) return fail('文件大于 1 MB，请拆分后再导入。');
      accept.disabled = true;
      try {
        const buffer = await selected.arrayBuffer();
        if (token !== seq || !root.isConnected) return;
        const text = new TextDecoder('utf-8',{fatal:true}).decode(buffer);
        if (!text.trim()) return fail('文件为空，请重新选择。');
        input.value = text;
        update();
      } catch (_) {
        if (token === seq) fail('读取失败，请另存为 UTF-8 格式后重试。');
      }
    };
    if (prior) {
      action('play').onclick = () => ah().practice('custom');
      action('edit').onclick = () => {
        input.value = deck.map(t => t.word + '\t' + t.meaning).join('\n');
        update();
        input.focus();
      };
      action('clear').onclick = () => ask('确定清空当前 ' + prior + ' 条自定义词条？藏品和错词记录会保留。','确认清空',() => {
        seq++;
        deck = [];
        save();
        ah().refresh();
        imports('已清空当前自定义词库。');
      });
    }
    accept.onclick = () => {
      if (accept.disabled || candidate.length < 4 || candidate.length > 500) return;
      const commit = () => {
        seq++;
        deck = makeDeck(candidate);
        save();
        ah().refresh();
        imports('已载入 ' + deck.length + ' 条词条，可以开拍了。');
      };
      if (prior || errors.length) {
        const warning = (errors.length ? '将跳过 ' + errors.length + ' 行。' : '') +
          (prior ? '用 ' + candidate.length+' 条新词替换当前 ' + prior+' 条词？藏品和错词记录会保留。' : '只保存有效的 ' + candidate.length + ' 条词？');
        ask(warning,prior?'确认替换':'确认保存',commit);
      } else commit();
    };
    update();
  }
  function open(view,book) {
    if(book!=='custom'&&(!Number.isInteger(book)||!books()[book]))book=undefined;
    if(view==='import')imports();
    else if(view==='demo')trial();
    else if(view==='review')dueDrill(book,()=>collection(false,{book}));
    else if(view==='sprint')sprint(book,()=>ah().close());
    else collection(view==='mistakes',{book});
  }
  window.AuctionLibrary = {storagePrefix, open, roundReview, week, sprintItems, record, get, due, custom, summary, rank, mistakes, review, waitForPractice, contrast, samples};
})();
