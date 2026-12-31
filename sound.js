// Original non-musical foley, generated entirely on the device.
(() => {
  'use strict';

  let audio, mix, duck, noise, meow, resuming = false, enabled = true, speaking = false;
  let pending = null, sample = null, variation = 0;
  const active = new Set(), last = new Map();
  let volume = 0.82, voiceLevel = 1;
  function levels(fx,voice){
    volume = 0.82 * (fx/100);
    voiceLevel = voice/100;
    if(mix&&enabled){mix.gain.cancelScheduledValues(audio.currentTime);mix.gain.value=volume}
  }
  const voiceFloor = 0.13;

  function unlock() {
    if (!enabled) return false;
    try {
      if (!audio || audio.state === 'closed') {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return false;
        const ctx = new Context();
        const bus = ctx.createGain(), speechBus = ctx.createGain();
        bus.gain.value = volume;
        speechBus.gain.value = speaking ? voiceFloor : 1;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -11;
        limiter.knee.value = 7;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.08;
        bus.connect(limiter);
        limiter.connect(speechBus);
        speechBus.connect(ctx.destination);

        // A private random stream leaves the auction's bids and shuffle untouched.
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.32), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let seed = 353;
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
        audio = ctx;
        mix = bus;
        duck = speechBus;
        noise = buffer;
        meow = null;
        sample = null;
        resuming = false;
        active.clear();
        last.clear();
      }
      if (audio.state !== 'running' && !resuming) {
        resuming = true;
        const ctx = audio;
        const done = () => { if (audio === ctx) resuming = false; };
        Promise.resolve(ctx.resume()).then(done, done);
      }
      return true;
    } catch {
      resuming = false;
      return false;
    }
  }

  // The pronunciation player has its own volume. Duck even already scheduled
  // coin tails until the selected recording has ended.
  function speechMix(on) {
    speaking = on;
    if (!audio || audio.state === 'closed') return;
    const level = on ? voiceFloor : 1;
    try {
      const gain = duck.gain, t = audio.currentTime;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(level, t, on ? 0.004 : 0.045);
    } catch { duck.gain.value = level; }
  }

  function enable(on) {
    if (enabled === !!on) return;
    enabled = !!on;
    if (enabled) unlock();
    if (!audio) return;
    const now = audio.currentTime;
    try {
      mix.gain.cancelScheduledValues(now);
      mix.gain.setValueAtTime(mix.gain.value, now);
      mix.gain.linearRampToValueAtTime(enabled ? volume : 0, now + 0.005);
    } catch { mix.gain.value = enabled ? volume : 0; }
    if (!enabled) {
      pending = null;
      sample = null;
      last.clear();
      for (const src of active) {
        try { src.stop(now + 0.006); } catch {}
      }
      active.clear();
    }
  }

  // A continuous nasal chirrup. The harmonics open from a hum to a bright
  // vowel, then close again as the pitch slides down into a fluttering tail.
  function catVoice() {
    if (meow) return meow;
    const rate = audio.sampleRate;
    meow = audio.createBuffer(1, Math.ceil(rate * 0.49), rate);
    const data = meow.getChannelData(0), tau = Math.PI * 2;
    const smooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const open = smooth((t - 0.045) / 0.082) * smooth((0.45 - t) / 0.26);
      const tail = smooth((t - 0.21) / 0.18);
      const f = 386 + 298*smooth(t/0.145) - 344*smooth((t-0.18)/0.285)
        + 13*Math.sin(tau*8*t) + 9*tail*Math.sin(tau*24*t);
      phase += tau * f/rate;
      const env = smooth(t/0.037) * smooth((0.49-t)/0.205) *
        (0.48 + 0.46*open + 0.055*Math.sin(tau*21*t));
      const tone = Math.sin(phase)*(0.52-0.20*open)
        + Math.sin(2*phase+0.2)*(0.11+0.20*open)
        + Math.sin(3*phase-0.6)*(0.05+0.15*open)
        + Math.sin(4*phase+0.55)*0.115*open + Math.sin(5*phase)*0.044*open;
      data[i] = env * tone;
    }
    return meow;
  }

  // Multiple game signals can describe one gesture. Give one complete effect
  // precedence in that turn (bid + gavel, win + combo, tap + unlock, etc.).
  const priorities = {
    tap:1, tick:2, hint:3, warning:3, pass:4, bid:5, start:5, rival:5, gavel:6,
    error:7, timeout:8, meow:8, win:8, combo:9, finish:10, unlock:11, clear:12
  };
  const cooldown = {tap:0.055, tick:0.09, hint:0.24, warning:0.31, meow:0.42,
    combo:0.10, error:0.12, timeout:0.35, gavel:0.11, unlock:0.32, clear:0.65, finish:0.48};
  function play(name, level = 1) {
    if (!enabled || !audio || !Object.hasOwn(priorities, name)) return;
    if (audio.state !== 'running' && !resuming && !unlock()) return;
    const now = audio.currentTime;
    const preview = name === 'gavel' && typeof level === 'string';
    if (!preview && now - last.get(name) < (cooldown[name] || 0.07)) return;
    if (pending && priorities[pending.name] > priorities[name]) return;
    const item = pending = {name, level};
    queueMicrotask(() => {
      if (pending !== item || !enabled) return;
      pending = null;
      if (audio.state === 'closed') return;
      try {
        // A quick switch replaces the last sample, including delayed accents.
        // Fade for 4 ms to avoid a click, leaving other game sounds untouched.
        if (preview && sample) {
          const now = audio.currentTime;
          sample.bus.gain.setValueAtTime(1, now);
          sample.bus.gain.linearRampToValueAtTime(0, now + 0.004);
          for (const src of sample.sources) {
            src.stop(now + 0.004);
            active.delete(src);
          }
        }
        if (active.size >= 52) return;
        if (!preview) last.set(name, audio.currentTime);
        render(name, level, preview);
      } catch { /* Audio failures cannot interrupt the auction. */ }
    });
  }

  function render(name, level, preview) {
    const t = audio.currentTime + 0.004;
    const intensity = Number.isFinite(level) ? Math.min(10, Math.max(1, level)) : 1;
    const pitch = 1 + (intensity - 1) * 0.022;
    const group = preview && {bus:audio.createGain(), sources:new Set()};
    if (group) {
      sample = group;
      group.bus.connect(mix);
    }

    function schedule(src, env, start, length, filter) {
      if (filter) { src.connect(filter); filter.connect(env); }
      else src.connect(env);
      env.connect(group ? group.bus : mix);
      if (group) group.sources.add(src);
      src.onended = () => {
        active.delete(src);
        if (group && group.sources.delete(src) && !group.sources.size) {
          group.bus.disconnect();
          if (sample === group) sample = null;
        }
        src.disconnect();
        filter?.disconnect();
        env.disconnect();
      };
      src.start(start);
      src.stop(start + length + 0.004);
      active.add(src);
    }

    function hit(delay, length, hz, end, gain, type = 'sine', attack = 0.002) {
      const start = t + delay, env = audio.createGain();
      const grain = type === 'noise';
      const src = grain ? audio.createBufferSource() : audio.createOscillator();
      let filter;
      if (grain) {
        src.buffer = noise;
        filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.85;
      } else src.type = type;
      const freq = (filter || src).frequency;
      freq.setValueAtTime(hz, start);
      freq.exponentialRampToValueAtTime(end, start + length * 0.58);
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(gain, start + attack);
      env.gain.exponentialRampToValueAtTime(0.00003, start + length);
      schedule(src, env, start, length, filter);
    }
    function purr(delay, speed, volume) {
      const src = audio.createBufferSource(), env = audio.createGain();
      src.buffer = catVoice();
      src.playbackRate.value = speed;
      env.gain.value = volume;
      schedule(src, env, t + delay, src.buffer.duration/speed);
    }
    function coin(at, hz, weight) {
      // Inharmonic, short-lived partials distinguish metal from a UI beep.
      hit(at, 0.29, hz, hz*0.993, 0.106*weight);
      hit(at, 0.18, hz*1.69, hz*1.67, 0.045*weight);
      hit(at, 0.095, hz*2.73, hz*2.7, 0.021*weight);
      hit(at, 0.036, 3560, 1500, 0.17*weight, 'noise');
    }
    function wood(at, weight) {
      hit(at, 0.26, 179, 119, 0.227*weight);
      hit(at, 0.178, 401, 338, 0.148*weight, 'triangle');
      hit(at, 0.104, 711, 683, 0.079*weight);
      hit(at, 0.077, 1284, 1192, 0.042*weight);
      hit(at, 0.064, 2780, 807, 0.31*weight, 'noise', 0.001);
    }
    function snap(at, hz, weight) {
      hit(at, 0.079, hz, hz*0.67, 0.097*weight, 'triangle');
      hit(at, 0.041, 2560, 1280, 0.124*weight, 'noise');
    }

    // The shop supplies a preview ID. In play, use the owned gavel even if
    // animations are off. A short handle tap precedes the visible impact.
    function strike(id) {
      const at = 0.083;
      function body(hz, hardness, decay) {
        snap(0, hz * 2.4, 0.57);
        hit(0.003, 0.131, 530, 1350 + hardness * 920, 0.098, 'noise', 0.045);
        hit(at, decay, hz, hz * 0.62, 0.224);
        hit(at, decay * 0.68, hz * 2.3, hz * 1.86, 0.13, 'triangle');
        hit(at, 0.078, 880 + hardness * 2960, 490 + hardness * 990,
          0.13 + hardness * 0.2, 'noise', 0.001);
      }
      function air(delay, hz, end, length, gain, attack = 0.014) {
        hit(at + delay, length, hz, end, gain, 'noise', attack);
      }
      function ring(delay, hz, length, gain) {
        hit(at + delay, length, hz, hz * 0.997, gain);
        hit(at + delay, length * 0.58, hz * 2.38, hz * 2.35, gain * 0.41);
      }
      function pop(delay, hz, gain) {
        hit(at + delay, 0.078, hz, hz * 2.7, gain, 'sine', 0.007);
      }
      switch (id) {
        case 'frost': // brittle ice crack, then the smaller chips
          body(252, 0.97, 0.166);
          ring(0, 1613, 0.34, 0.107);
          ring(0.038, 2361, 0.161, 0.057);
          ring(0.123, 1881, 0.169, 0.05);
          break;
        case 'bloom': // felt mallet and a soft rustle of petals
          body(212, 0.24, 0.219);
          hit(at, 0.28, 694, 645, 0.115);
          air(0.019, 1720, 3560, 0.21, 0.139, 0.065);
          air(0.132, 3060, 1480, 0.189, 0.094, 0.037);
          break;
        case 'bolt': // crack, arc, distant low rumble
          body(155, 1, 0.285);
          hit(at, 0.116, 1632, 89, 0.112, 'triangle');
          air(0.025, 3400, 211, 0.15, 0.304, 0.001);
          hit(at + 0.071, 0.37, 113, 56, 0.163, 'triangle');
          break;
        case 'paws': // a soft pad compressing and springing back
          body(247, 0.04, 0.157);
          pop(0.019, 367, 0.113);
          hit(at + 0.073, 0.158, 271, 122, 0.156, 'sine', 0.008);
          air(0.053, 1350, 470, 0.149, 0.171, 0.011);
          pop(0.155, 216, 0.074);
          break;
        case 'soda':
          body(276, 0.45, 0.124);
          air(0, 3230, 5090, 0.302, 0.216);
          pop(0.003, 415, 0.167);
          pop(0.052, 729, 0.108);
          pop(0.149, 528, 0.126);
          pop(0.195, 965, 0.076);
          break;
        case 'clover': // four leaf flicks on a bamboo block
          body(305, 0.38, 0.18);
          [0, 0.036, 0.081, 0.145].forEach((d,i) => {
            snap(at + d, [935, 1236, 867, 1164][i], 1.12 - i * 0.13);
          });
          break;
        case 'melody': // a sprung, bouncing tine
          body(241, 0.5, 0.195);
          hit(at, 0.165, 531, 1279, 0.128, 'triangle');
          hit(at + 0.116, 0.143, 1279, 616, 0.104, 'triangle');
          snap(at + 0.213, 1166, 0.52);
          break;
        case 'honeycomb':
          body(269, 0.87, 0.153);
          [0, 0.013, 0.047, 0.067, 0.092, 0.149].forEach((d,i) => {
            air(d, 3840 - i * 335, 820, 0.033, 0.239 - i * 0.018, 0.001);
          });
          hit(at + 0.106, 0.127, 395, 137, 0.117, 'triangle');
          break;
        case 'blaze':
          body(161, 0.67, 0.251);
          air(0, 712, 208, 0.313, 0.409, 0.057);
          [0.031, 0.138, 0.157, 0.224].forEach(d => snap(at + d, 1328, 0.56));
          break;
        case 'origami':
          body(335, 0.95, 0.116);
          air(0.012, 4510, 1195, 0.138, 0.221, 0.003);
          air(0.049, 1204, 3860, 0.258, 0.245, 0.073);
          hit(at + 0.075, 0.207, 1418, 496, 0.063, 'sine', 0.062);
          break;
        case 'shell': // porcelain resonance under a breaking wave
          body(202, 0.72, 0.206);
          ring(0, 926, 0.326, 0.114);
          air(0.018, 715, 3250, 0.313, 0.224, 0.117);
          air(0.157, 3336, 877, 0.285, 0.157, 0.023);
          break;
        case 'valentine':
          body(169, 0.08, 0.182);
          hit(at + 0.136, 0.229, 132, 86, 0.209);
          hit(at + 0.136, 0.154, 298, 183, 0.112, 'triangle');
          air(0.131, 635, 263, 0.114, 0.17);
          break;
        case 'lamp': // fabric lantern, hollow frame and a hanging brass bell
          body(178, 0.32, 0.216);
          wood(at + 0.059, 0.32);
          ring(0.071, 655, 0.419, 0.113);
          hit(at + 0.073, 0.354, 668, 669, 0.054);
          break;
        case 'quill': // nib on paper, two scratch strokes
          body(353, 0.77, 0.14);
          air(0.023, 1960, 5428, 0.134, 0.254, 0.039);
          air(0.107, 4173, 1240, 0.116, 0.241, 0.01);
          snap(at + 0.204, 839, 0.81);
          break;
        case 'gears':
          body(189, 0.88, 0.163);
          [0, 0.081, 0.139, 0.178, 0.201].forEach((d,i) => {
            snap(at + d, i % 2 ? 1371 : 818, 1.06 - i * 0.063);
          });
          ring(0.214, 1168, 0.141, 0.069);
          break;
        case 'gemstone':
          body(286, 0.94, 0.172);
          ring(0, 1278, 0.423, 0.104);
          ring(0.007, 2153, 0.258, 0.067);
          ring(0.096, 2752, 0.192, 0.041);
          ring(0.172, 2247, 0.141, 0.036);
          break;
        case 'morpho':
          body(226, 0.19, 0.152);
          [0, 0.085, 0.178].forEach((d,i) => {
            air(d, 953, 2748, 0.137, 0.202 - i * 0.035, 0.033);
            hit(at + d, 0.135, 600, 347, 0.103 - i * 0.019, 'sine', 0.018);
          });
          break;
        case 'crescent': // sliding silver blade, beating partials
          body(179, 0.54, 0.212);
          air(0, 3848, 1438, 0.211, 0.147);
          hit(at, 0.427, 1071, 843, 0.094);
          hit(at + 0.003, 0.421, 1085, 846, 0.074);
          break;
        case 'bullion':
          body(143, 0.77, 0.281);
          coin(at + 0.014, 762, 0.99);
          coin(at + 0.121, 1341, 0.66);
          coin(at + 0.184, 1198, 0.56);
          break;
        case 'wave':
          body(193, 0.38, 0.183);
          hit(at, 0.17, 491, 109, 0.12, 'triangle');
          air(0.041, 453, 2705, 0.254, 0.279, 0.07);
          pop(0.152, 642, 0.08);
          pop(0.19, 427, 0.105);
          break;
        case 'firebird':
          body(139, 0.92, 0.309);
          air(0, 412, 4621, 0.287, 0.253, 0.095);
          hit(at + 0.032, 0.201, 704, 2246, 0.099, 'triangle', 0.041);
          hit(at + 0.154, 0.218, 2073, 732, 0.068);
          break;
        case 'lotuspond':
          body(214, 0.14, 0.234);
          pop(0, 307, 0.139);
          ring(0.046, 828, 0.404, 0.094);
          pop(0.165, 463, 0.098);
          pop(0.248, 482, 0.063);
          break;
        case 'saturn':
          body(128, 0.59, 0.332);
          hit(at, 0.379, 848, 122, 0.119, 'triangle');
          hit(at + 0.091, 0.33, 126, 1166, 0.092, 'sine', 0.067);
          air(0.124, 1420, 301, 0.292, 0.208, 0.041);
          break;
        case 'corona': // broad, inharmonic bronze disc
          body(151, 0.96, 0.246);
          ring(0.008, 451, 0.521, 0.112);
          ring(0.011, 1134, 0.359, 0.092);
          ring(0.017, 1793, 0.266, 0.059);
          air(0.052, 828, 4211, 0.272, 0.154, 0.093);
          break;
        default:
          snap(0, 475, 0.72);
          wood(at, 0.91);
          wood(at + 0.075, 0.24);
          coin(at + 0.102, 1097, 0.77);
      }
    }

    switch (name) {
      case 'tap':
        snap(0, 716, 0.82);
        break;
      case 'tick':
        snap(0, 974, 0.62);
        hit(0.017, 0.039, 372, 257, 0.035);
        break;
      case 'hint':
        // A paddle slicing upward, followed by the squeak of its hinge.
        hit(0, 0.125, 397, 2190, 0.145, 'noise', 0.029);
        hit(0.022, 0.155, 489, 998, 0.095, 'triangle', 0.015);
        snap(0.088, 1308, 0.72);
        break;
      case 'warning':
        snap(0, 828, 0.95);
        snap(0.061, 1089, 0.55);
        break;
      case 'bid':
        snap(0, 397, 0.9);
        hit(0.008, 0.148, 355, 809, 0.16, 'triangle', 0.015);
        coin(0.066, 1154, 0.7);
        break;
      case 'gavel':
        strike(typeof level === 'string' ? level : window.AuctionShop?.gavelId?.());
        break;
      case 'rival':
        hit(0, 0.19, 1670, 418, 0.18, 'noise', 0.028);
        hit(0.017, 0.227, 629, 243, 0.105, 'triangle', 0.017);
        wood(0.115, 0.43);
        break;
      case 'win':
      case 'combo': {
        const extra = name === 'combo';
        hit(0, 0.133, 251, 672, 0.127, 'triangle', 0.009);
        coin(0.022, 889, 0.98);
        coin(0.091, 1138*pitch, 1.06);
        if (extra) {
          const count = intensity >= 8 ? 4 : intensity >= 5 ? 3 : 2;
          hit(0.08, 0.246, 425, 2340, 0.168, 'noise', 0.054);
          for (let i = 0; i < count; i++)
            coin(0.15 + [0,0.053,0.086,0.138][i], [1271,1013,1377,1163][i]*pitch, 0.84-i*0.07);
        }
        break;
      }
      case 'error':
        hit(0, 0.256, 391, 148, 0.164, 'triangle', 0.009);
        hit(0.084, 0.179, 215, 121, 0.127);
        hit(0.096, 0.082, 980, 406, 0.101, 'noise');
        break;
      case 'timeout':
        snap(0, 967, 0.83);
        snap(0.049, 728, 0.91);
        hit(0.093, 0.233, 1810, 248, 0.18, 'noise', 0.024);
        hit(0.108, 0.309, 450, 105, 0.142, 'triangle', 0.021);
        break;
      case 'pass':
        hit(0, 0.178, 2260, 513, 0.155, 'noise', 0.03);
        snap(0.082, 359, 0.49);
        break;
      case 'start':
        hit(0, 0.177, 244, 643, 0.134, 'triangle', 0.022);
        hit(0, 0.169, 429, 2400, 0.15, 'noise', 0.04);
        coin(0.102, 1071, 0.92);
        break;
      case 'unlock':
        snap(0, 373, 1.15);
        snap(0.054, 623, 0.92);
        wood(0.10, 0.38);
        hit(0.109, 0.23, 466, 2623, 0.168, 'noise', 0.047);
        coin(0.164, 989, 0.83);
        coin(0.237, 1243, 0.94);
        break;
      case 'finish':
        wood(0, 0.88);
        hit(0.088, 0.283, 454, 2080, 0.162, 'noise', 0.07);
        [956,1241,1081,1390].forEach((hz, i) => coin([0.125,0.192,0.261,0.362][i], hz, 0.86));
        break;
      case 'clear':
        wood(0, 0.72);
        hit(0.04, 0.268, 360, 2409, 0.188, 'noise', 0.088);
        coin(0.098, 1223, 0.83);
        coin(0.165, 972, 0.73);
        purr(0.205, 1.09, 0.215);
        coin(0.565, 1379, 0.79);
        coin(0.623, 1193, 0.70);
        break;
      case 'meow':
        purr(0, [1,0.926,1.073][variation++ % 3], 0.255);
        break;
    }
  }

  // The website uses only same-origin recordings. Offline builds embed them.
  const bank = window.AUCTION_VOICES || {local:{}};
  // Keep the large audio blocks out of live page snapshots. Moving the nodes
  // preserves their text without copying or decoding the whole pack at startup.
  const voiceBlocks=globalThis.document?.createDocumentFragment?.();
  if(voiceBlocks){
    for(const block of document.querySelectorAll('script[type="application/octet-stream"][id^="voice-"]')){
      voiceBlocks.appendChild(block);
    }
  }
  const counts = {local:Object.keys(bank.local).length,rows:bank.rows||0};
  const readPacked=bank.sizes?window.AuctionPack.reader(bank,voiceBlocks||document):null;
  function packs(){
    return {...counts};
  }
  function phonetic(item){
    return bank.variants?.[item.book+':'+item.word.trim().toLowerCase()]?.[1]||item.ipa;
  }
  function mp3(clip){
    if(readPacked)return readPacked(clip);
    if(typeof clip==='string')return clip;
    const [block,start,end]=clip;
    const data=(voiceBlocks||document).getElementById('voice-'+block)?.textContent;
    if(!data||data.length<end)throw Error('Missing voice block '+block);
    return data.slice(start,end);
  }
  function clipFor(word,book){
    if(typeof word!=='string')return;
    const head=word.trim().toLowerCase();
    const key=bank.variants?.[book+':'+head]?.[0]||head;
    return Object.hasOwn(bank.local,key)?bank.local[key]:undefined;
  }
  const hasClip=(word,book)=>!!clipFor(word,book);
  let cancelSpeech;
  // Keep the original argument order for older callers.
  function speak(word,onError,_mode,rate=1,book,onStart){
    const clip=clipFor(word,book);
    if(!clip)return false;
    cancelSpeech?.();
    let player, timer, done=false;
    function clear(){
      if(done)return;
      done=true;
      clearTimeout(timer);
      if(player){
        player.onended=player.onerror=player.onplaying=null;
        player.pause();
      }
      cancelSpeech=null;
      speechMix(false);
    }
    function fail(){
      if(done)return;
      clear();
      onError?.(bank.web?'web':'offline');
    }
    try{
      const localApp=bank.web&&document.documentElement.dataset.platform==='android';
      const source=localApp?window.AuctionApp.readClip(clip):bank.web?null:mp3(clip);
      if(localApp&&!source)throw Error('Missing packaged recording');
      player=new Audio(source?'data:audio/mpeg;base64,'+source:clip);
      try{player.volume=voiceLevel}catch{/* Some devices use hardware volume only. */}
      player.onplaying=()=>{if(!done)onStart?.()};
      player.defaultPlaybackRate=rate;
      player.playbackRate=rate;
      player.preservesPitch=true;
      player.onended=clear;
      player.onerror=fail;
      cancelSpeech=clear;
      speechMix(true);
      timer=setTimeout(fail,6000);
      player.play()?.catch(fail);
    }catch{fail()}
    return true;
  }

  window.AuctionSound = { unlock, enable, play, speak, hasClip, packs, phonetic, levels, stop:()=>cancelSpeech?.() };
})();
