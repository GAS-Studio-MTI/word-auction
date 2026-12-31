// Short-lived canvas effects. All distances below are in CSS pixels.
(() => {
  'use strict';
  const canvas = document.getElementById('fx');
  const ctx = canvas?.getContext('2d');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const palette = ['#ffbf28', '#fff19a', '#ff6583', '#be8bff', '#64f5ed'];
  const random = (a, b) => a + (b - a) * Math.random();
  const clamp = x => Math.max(0, Math.min(1, x));
  const out = x => 1 - (1 - x) ** 3;
  let width, height, scale, frame = 0, enabled = true;
  let shots = [];

  function clear() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    shots = [];
    if (ctx) ctx.clearRect(0, 0, width || canvas.width, height || canvas.height);
  }
  function size() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (width * height)));
    scale = Math.max(0.6, Math.min(1.15, width / 610, height / 660));
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function dot(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  function star(x, y, r, points, inner, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 2 * points; i++) {
      const a = i * Math.PI / points, s = i % 2 ? r * inner : r;
      ctx.lineTo(x + Math.sin(a) * s, y - Math.cos(a) * s);
    }
    ctx.closePath();
    ctx.fill();
  }
  function shine(x, y, r) {
    star(x, y, r, 4, 0.26, '#ffca40');
    star(x, y, r * 0.74, 4, 0.24, '#fffdea');
  }
  function ring(x, y, r, color, weight, alpha) {
    ctx.globalAlpha = clamp(alpha);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function pawStamp(y, color) {
    ctx.save();
    ctx.translate(0, y);
    ctx.rotate(-0.21);
    ctx.scale(0.016, 0.016);
    ctx.translate(-20, -20);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(6, 17, 4.8, 6.2, -0.49, 0, tau);
    ctx.moveTo(18.7, 9);
    ctx.ellipse(14, 9, 4.7, 6.4, 0, 0, tau);
    ctx.moveTo(30.7, 9);
    ctx.ellipse(26, 9, 4.7, 6.4, 0, 0, tau);
    ctx.moveTo(38.2, 19.25);
    ctx.ellipse(34, 17, 4.8, 6.2, 0.49, 0, tau);
    ctx.moveTo(20, 17);
    ctx.quadraticCurveTo(14, 17, 8, 27);
    ctx.quadraticCurveTo(3, 38, 15, 36);
    ctx.quadraticCurveTo(20, 34, 25, 36);
    ctx.quadraticCurveTo(37, 38, 32, 27);
    ctx.quadraticCurveTo(26, 17, 20, 17);
    ctx.fill();
    ctx.restore();
  }
  function coin(x, y, r, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.35 * Math.sin(angle));
    ctx.scale(r * (0.27 + 0.73 * Math.abs(Math.cos(angle))), r);
    dot(0, 0.1, 1.05, '#9e490b');
    dot(0, 0, 1, '#ffb21a');
    dot(0, -0.07, 0.95, '#ffed86');
    dot(0, 0, 0.79, '#d4760e');
    dot(0, 0.055, 0.73, '#ffb524');
    pawStamp(0.09, '#b9560d');
    pawStamp(-0.01, '#fff9da');
    ctx.beginPath();
    ctx.strokeStyle = '#fffde9';
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.105;
    ctx.arc(0, 0, 0.9, 3.55, 4.5);
    ctx.stroke();
    ctx.restore();
  }

  // The DOM gavel reaches the lot at 110 ms. Launch the larger canvas trails
  // from the same point, leaving the middle of the word clear as they fade.
  function themedStrike(theme, x, y, s, add) {
    const {motion, light, mid, ink, tier} = theme;
    const colors = [light, mid, '#fff8ca'];
    const reach = s * (126 + tier * 10), hit = 104;
    const {cos, sin, PI} = Math;
    function wave(delay, radius, color, ratio) {
      add(hit + delay, 285, u => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ratio);
        ring(0, 0, (0.08 + out(u)) * radius, color, 6 - 5*u, .88*(1-u));
        ctx.restore();
      });
    }
    wave(0, reach, mid, .26);
    if(motion==='ripple'||tier>=3) wave(53, reach*.82, light, .35);
    if(motion==='ripple') wave(108, reach*.62, mid, .43);
    if(motion==='spark'){
      for(const side of [-1,1]){
        const points=Array.from({length:12},(_,i)=>[x+side*reach*i/10, y+random(-19,19)*s]);
        add(hit, 246, u=>{
          ctx.save();
          ctx.globalAlpha=(1-u)**2;
          ctx.lineJoin='round';
          ctx.beginPath();
          ctx.moveTo(x,y);
          for(let j=0;j<Math.ceil(out(u)*points.length);j++)ctx.lineTo(...points[j]);
          ctx.lineWidth=6*s;
          ctx.strokeStyle=ink;
          ctx.stroke();
          ctx.lineWidth=3*s;
          ctx.strokeStyle=light;
          ctx.stroke();
          ctx.restore();
        });
      }
    }
    const count=12+tier*2;
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, angle=tau*i/count;
      const distance=reach*random(.5,1.1), r=s*random(3,7);
      const color=colors[i%colors.length];
      const dx=side*distance, rise=random(40,90)*s;
      add(hit+random(0,37),random(270,368),u=>{
        const p=out(u), a=angle+u*PI, fade=clamp(3*(1-u));
        let xx=dx*p, yy=-rise*4*u*(1-u);
        switch(motion){
          case 'orbit': xx=cos(a)*distance*p; yy=sin(a)*distance*p*.43; break;
          case 'drift': xx+=sin(a*3)*s*10; yy=yy*.62+u*24*s; break;
          case 'rise': xx=xx*.64+s*9*sin(a*2); yy=-rise*u*1.3; break;
          case 'bounce': yy=-rise*Math.abs(sin(1.7*PI*u))*(1-u); break;
          case 'ripple': yy=distance*.16*sin(angle+u*4); break;
          default: yy=distance*.42*sin(angle)*p;
        }
        ctx.save();
        ctx.translate(x+xx,y+yy);
        ctx.globalAlpha=fade*.92;
        if(motion==='trail'){
          ctx.strokeStyle=color;
          ctx.lineWidth=2*s;
          ctx.beginPath();
          ctx.moveTo(0,0);
          ctx.lineTo(-xx*.36,-yy*.36);
          ctx.stroke();
        }
        if(motion==='rise'||motion==='ripple'){
          ring(0,0,r*p,color,1.6*s,fade*.8);
        }else{
          ctx.rotate(a*1.25);
          if(motion==='shard')ctx.scale(.7,1.8);
          star(0,0,r*fade,motion==='drift'?5:4,motion==='drift'?.68:.38,color);
          dot(0,0,r*.23*fade,'#fffefa');
        }
        ctx.restore();
      });
    }
  }

  // One time origin for every particle in a shot, with staggered arrivals.
  function effect(type, intensity) {
    const { sin, cos, PI } = Math;
    const targetBox = document.querySelector('.feedback .amount, .question .lot-kind')?.getBoundingClientRect();
    const x = targetBox ? targetBox.left + targetBox.width / 2 : width / 2;
    const y = targetBox ? targetBox.top + targetBox.height / 2 : height * 0.57, s = scale;
    const boost = Math.max(0, Math.min(9, intensity - 1));
    const layers = [];
    let duration = 0;
    function add(delay, length, draw) {
      duration = Math.max(duration, delay + length);
      layers.push(ms => {
        const u = (ms - delay) / length;
        if (u >= 0 && u < 1) draw(u);
      });
    }
    function flashes(cx, cy, count, range, delay) {
      for (let i = 0; i < count; i++) {
        const a = tau * (i + Math.random()) / count, reach = random(0.4, 1) * range * s;
        const r = random(6, 15) * s;
        add(delay + random(0, 140), random(170, 330), u => {
          const d = reach * (0.4 + out(u) * 0.6);
          shine(cx + cos(a) * d, cy + sin(a) * d, r * sin(PI * u));
        });
      }
    }

    if (type === 'win' || type === 'finish') {
      const finish = type === 'finish';
      const count = finish ? 72 + boost * 2 : 10;
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1, r = random(3.7, 7.2) * s;
        const dx = side * (finish ? width * random(0.15, 0.82) : s * random(80, 270));
        const dy = finish ? height * random(1.65, 2.85) : s * random(250, 520);
        const spin = random(7, 19), color = palette[i % palette.length];
        const origin = finish ? (side > 0 ? 0 : width) : x;
        add(random(0, finish ? 180 : 45), random(0.73, 1) * (finish ? 1280 : 690), u => {
          ctx.save();
          ctx.globalAlpha = clamp((1 - u) * 4);
          ctx.translate(origin + dx * u * (1.6 - 0.6 * u) + r * 2 * sin(u * spin),
            (finish ? 0.72 * height : y) - dy * u * (1 - 1.17 * u));
          ctx.rotate(spin * u * side);
          ctx.scale(0.18 + 0.82 * Math.abs(cos(spin * 1.5 * u)), 1);
          if (i % 5 === 0) {
            ctx.strokeStyle = color;
            ctx.lineWidth = r * 0.7;
            ctx.beginPath();
            ctx.moveTo(0, -3 * r);
            ctx.bezierCurveTo(-3 * r, -r, 3 * r, r, 0, 3 * r);
            ctx.stroke();
          } else {
            ctx.fillStyle = color;
            ctx.fillRect(-r * 0.52, -r, r * 1.04, 2 * r);
          }
          ctx.restore();
        });
      }
      if (finish) {
        flashes(x, 0.4 * height, 14, 190, 60);
      } else {
        const target = (document.querySelector('.wallet .coin') || document.querySelector('.wallet'))?.getBoundingClientRect();
        const tx = target?.width ? target.left + target.width * 0.5 : width - 48;
        const ty = target?.height ? target.top + target.height * 0.5 : 36;
        const count = 8 + boost;
        add(0, 280, u => ring(x, y, s * (18 + out(u) * 120), '#fff19e', 4 - 3 * u, (1 - u) ** 2));
        flashes(x, y, 13, 172, 0);
        for (let i = 0; i < count; i++) {
          const endX = x + (i % 2 ? 1 : -1) * random(0.13, 0.39) * Math.min(width, 715);
          const endY = y + random(0, 77) * s, rise = random(78, 196) * s;
          const radius = random(10, 16) * s, twist = random(5, 10);
          const delay = i * 10, flight = random(265, 355), pull = random(278, 410);
          add(delay, flight, u => {
            const cx = x + (endX - x) * (2 * u - u * u);
            const cy = y + (endY - y) * u - 4 * u * (1 - u) * rise;
            coin(cx, cy, radius * (0.42 + 0.58 * out(u)), twist * u);
          });
          add(delay + flight, pull, u => {
            const p = u * u;
            const cx = endX + (tx - endX) * p;
            const cy = endY + (ty - endY) * p - 29 * s * Math.max(0, sin(4 * PI * u)) * (1 - u);
            ctx.globalAlpha = 0.45 * u;
            ctx.lineWidth = 4 * s;
            ctx.strokeStyle = '#fff7a1';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx - (tx - endX) * u * 0.095, cy - (ty - endY) * u * 0.095);
            ctx.stroke();
            ctx.globalAlpha = 1;
            coin(cx, cy, radius * (1 - 0.69 * p), twist + u * 5);
          });
          add(delay + flight + pull, 145, u => {
            shine(tx, ty, (1 - u) * s * 19);
            ring(tx, ty, s * (8 + out(u) * 24), '#fff3ab', 1.5, 0.7 * (1 - u));
          });
        }
      }
    }

    const theme = type === 'gavel' && window.AuctionShop?.impact?.();
    if (theme) {
      themedStrike(theme, x, y, s, add);
    } else if (type === 'gavel' || type === 'error') {
      const error = type === 'error';
      const cy = y;
      if (error) {
        for (let i = 0; i < 7; i++) {
          const a = (i + Math.random() * 0.56) * tau / 7;
          const length = s * random(82, 164);
          const path = Array.from({length: 7}, (_, j) => {
            const d = (j + 1) * length / 7, bend = random(-11, 11) * s;
            return [x + cos(a) * d + sin(a) * bend, cy + sin(a) * d - cos(a) * bend];
          });
          add(0, 380, u => {
            ctx.lineWidth = 1 + s * (1 - u);
            ctx.strokeStyle = '#ff987e';
            ctx.globalAlpha = 0.82 * (1 - u) ** 2;
            ctx.beginPath();
            for (const point of path.slice(0, Math.ceil(u * 36) + 1)) ctx.lineTo(...point);
            ctx.stroke();
            ctx.globalAlpha = 1;
          });
        }
      } else {
        add(0, 245, u => {
          ctx.save();
          ctx.translate(x, cy);
          ctx.scale(1, 0.31);
          ring(0, 0, (16 + out(u) * 140) * s, '#ffd57a', 5 - u * 4, 0.84 * (1 - u));
          ctx.restore();
        });
      }
      for (let i = 0; i < (error ? 14 : 29); i++) {
        const dx = (i % 2 ? 1 : -1) * random(35, 185) * s;
        const dy = random(16, error ? 140 : 58) * s, r = random(1.3, error ? 4 : 8) * s;
        add(random(0, 48), random(225, 448), u => {
          const cx = x + dx * out(u), py = cy - dy * 3 * u * (1 - u * 1.21);
          if (error) star(cx, py, r * (1 - u), 4, 0.35, i % 2 ? '#ffae52' : '#ff6250');
          else {
            ctx.globalAlpha = 0.5 * (1 - u) ** 2;
            dot(cx, py, r * (1 + u * 1.5), '#ffdc90');
            ctx.globalAlpha = 1;
          }
        });
      }
    }
    if (type === 'combo') {
      const count = 13 + boost;
      for (let i = 0; i < count; i++) {
        const a = (i + Math.random()) * tau / count;
        const length = random(75, 155 + 7 * boost) * s;
        const r = random(6, 13) * s;
        add(random(0, 75), random(296, 485), u => {
          const d = 38 * s + out(u) * length;
          ctx.save();
          ctx.translate(x + cos(a) * d, y + sin(a) * d - u * u * s * 48);
          ctx.rotate(a + PI / 2);
          ctx.scale(r * (1 - u), r * (1 - u));
          ctx.globalAlpha = clamp((1 - u) * 3);
          ctx.fillStyle = '#ff8c17';
          ctx.beginPath();
          ctx.moveTo(0, -3.6);
          ctx.bezierCurveTo(-1.35, -1.6, -1.37, 0.87, 0, 1);
          ctx.bezierCurveTo(1.23, 1, 1.5, -0.9, 0.88, -2.11);
          ctx.lineTo(0.51, -1.11);
          ctx.closePath();
          ctx.fill();
          dot(0, 0.05, 0.77, '#ffdf51');
          star(0, 0.08, 0.86, 4, 0.45, '#fffbd3');
          ctx.restore();
        });
      }
      flashes(x, y, 10, 200, 65);
    }
    if (layers.length) return { start: performance.now(), duration, layers };
  }

  function paint(time) {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    shots = shots.filter(shot => {
      const elapsed = time - shot.start;
      if (elapsed >= shot.duration) return false;
      for (const draw of shot.layers) draw(elapsed);
      return true;
    });
    if (shots.length) frame = requestAnimationFrame(paint);
  }
  function burst(type, intensity = 1) {
    if (!ctx || !enabled || reduce?.matches || document.hidden) return;
    size();
    const shot = effect(type, Number.isFinite(intensity) ? Math.round(intensity) : 1);
    if (!shot) return;
    shots = shots.slice(-3);
    shots.push(shot);
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function enable(on) {
    enabled = !!on;
    if (!enabled) clear();
  }
  window.addEventListener('resize', () => { if (frame) clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  reduce?.addEventListener?.('change', () => { if (reduce.matches) clear(); });
  window.AuctionFX = { enable, burst };
})();
