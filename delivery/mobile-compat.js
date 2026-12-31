// Load before the game. Some mobile browsers parse the script but lack the
// methods used to calculate the first level, choose a skin and play a clip.
(function () {
  'use strict';
  function supply(target, key, value) {
    if (typeof target[key] === 'undefined') {
      Object.defineProperty(target, key, {value, configurable: true, writable: true});
    }
  }
  supply(window, 'globalThis', window);
  supply(Object, 'hasOwn', function (value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  });
  supply(Array.prototype, 'findLastIndex', function (test, context) {
    if (typeof test !== 'function') throw new TypeError('Expected a predicate');
    for (let i = this.length - 1; i >= 0; i--) {
      if (test.call(context, this[i], i, this)) return i;
    }
    return -1;
  });
  supply(Array.prototype, 'at', function (index) {
    const n = Math.trunc(+index) || 0;
    const i = n < 0 ? this.length + n : n;
    return i >= 0 && i < this.length ? this[i] : undefined;
  });
  supply(window, 'queueMicrotask', function (task) {
    Promise.resolve().then(task).catch(error => setTimeout(() => { throw error; }, 0));
  });
  supply(Element.prototype, 'replaceChildren', function (...nodes) {
    this.textContent = '';
    if (nodes.length) this.append(...nodes);
  });
  supply(Blob.prototype, 'arrayBuffer', function () {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  });

  const supports = value => window.CSS && CSS.supports(value);
  const rules = [];
  const theme = document.getElementById('game-theme');
  if (theme && !supports('(height:1svh)')) {
    theme.textContent = theme.textContent.replace(/(\d)svh\b/g, '$1vh');
  }
  // The default cat uses a background. Equipped skins supply their own SVG.
  // Hide the background only when that SVG is actually present.
  if (!supports('selector(:has(*))')) {
    rules.push('.hero .cast:not(:empty){background:none;overflow:visible}');
  }
  if (!supports('(width:1cqw)')) {
    rules.push('.marquee .hero{width:100%;max-width:46vh;max-width:min(46vh,560px)}');
  }
  if (!supports('(aspect-ratio:1)')) {
    rules.push('.sprite:before,.hero:before,.hero h1:before,.hero .cast:before{content:"";display:block;padding-top:100%}',
      '.hero:before{padding-top:84.75%}.hero h1:before{padding-top:27.29%}',
      '.hero .cast{display:block}.hero .cast:before{padding-top:92.38%}',
      '.hero .sign,.hero .cast .mascot,.shop-dressed>.shop-cat{position:absolute;left:0;top:0}',
      '.auctioneer{height:16vh}.auctioneer .cast{height:100%}.ambience{display:none}');
  }
  if (!supports('(inset:0)')) {
    rules.push('#venue,#lights,#fx{top:0;left:0;bottom:0;right:0}',
      '.seat:before,.dock-item:before{top:26%;left:0;right:0;bottom:0}');
  }
  if (!supports('(width:clamp(1px,2vw,3px))')) {
    rules.push(':root{--top:60px}.lobby{padding:10px 14px 24px;row-gap:18px}',
      '#panel{width:93%;max-width:560px;max-height:88vh}',
      '.route-card{max-width:440px;padding:18px 12px 24px;border-radius:20px}',
      '.route-card .book-go{font-size:20px;margin-bottom:15px}.route-card .book-go small{font-size:11px}',
      '.route-card .book-go .sprite{width:52px}.route-card .gold.big{font-size:22px;border-radius:18px}',
      '.dock{gap:8px}.dock-item .sprite{width:42px}.dock-item{font-size:12px}',
      '.lot,.result-shell,.seats{width:100%;max-width:560px}.shop-display{height:95px}',
      '.auctioneer{width:160px}.word-title h2{font-size:26px}.seat .sprite{width:44px}');
  }

  // Use the game's single #panel on browsers without native modal dialogs.
  const panel = document.getElementById('panel');
  if (panel && (typeof panel.showModal !== 'function' || typeof panel.close !== 'function')) {
    rules.push('#panel:not([open]){display:none}',
      '#panel[open]{position:fixed;z-index:32;top:50%;left:50%;bottom:auto;right:auto;margin:0;transform:translate(-50%,-50%);width:93%;max-width:560px;max-height:88vh}',
      'html.panel-open,html.panel-open body{overflow:hidden}',
      'html.panel-open body:before{content:"";position:fixed;top:0;left:0;right:0;bottom:0;z-index:31;background:#210e35a6}');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('tabindex', '-1');
    if (!('open' in panel)) {
      Object.defineProperty(panel, 'open', {get() { return this.hasAttribute('open'); }});
    }
    let previous;
    panel.showModal = function () {
      previous = document.activeElement;
      this.setAttribute('open', '');
      document.documentElement.classList.add('panel-open');
      this.focus();
    };
    panel.close = function () {
      this.removeAttribute('open');
      document.documentElement.classList.remove('panel-open');
      if (previous && previous.isConnected) previous.focus({preventScroll: true});
    };
    document.addEventListener('keydown', event => {
      if (!panel.open || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (panel.dispatchEvent(new Event('cancel', {cancelable: true}))) panel.close();
    });
  }
  if (rules.length) {
    const style = document.createElement('style');
    style.textContent = rules.join('\n');
    document.head.appendChild(style);
  }
})();
