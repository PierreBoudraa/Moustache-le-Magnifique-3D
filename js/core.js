// Noyau : espace de noms, outils, commandes (clavier, manette, tactile) et sons.
window.M3 = window.M3 || {};

(function (M3) {
  'use strict';

  M3.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  M3.lerp = (a, b, t) => a + (b - a) * t;
  M3.damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt); // rapprochement indépendant du nombre d'images/s
  M3.rand = (a, b) => a + Math.random() * (b - a);
  M3.angleLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  M3.hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  M3.fmtTime = (t) => {
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
  };

  // ======================================================================
  // Commandes
  // ======================================================================
  const down = new Set(), hits = new Set();
  const K = {
    fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    jump: ['Space', 'KeyK'], pound: ['ShiftLeft', 'ShiftRight', 'KeyC', 'KeyJ'],
    camL: ['KeyQ'], camR: ['KeyE'], pause: ['Escape', 'KeyP'],
  };
  const all = new Set([].concat(...Object.values(K)));
  window.addEventListener('keydown', (e) => {
    if (all.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) hits.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  const any = (l) => l.some((k) => down.has(k));
  const anyHit = (l) => l.some((k) => hits.has(k));

  const touch = { id: null, ox: 0, oy: 0, x: 0, y: 0, jump: false, jumpHit: false, pound: false, poundHit: false, camL: false, camR: false };
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  function bindTouch() {
    const zone = document.getElementById('t-zone');
    const stick = document.getElementById('t-stick');
    const knob = document.getElementById('t-knob');
    if (!zone) return;
    const place = () => {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy, d = Math.hypot(dx, dy), k = d > 60 ? 60 / d : 1;
      stick.style.left = touch.ox + 'px';
      stick.style.top = touch.oy + 'px';
      knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
    };
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      touch.id = t.identifier;
      touch.ox = touch.x = t.clientX;
      touch.oy = touch.y = t.clientY;
      stick.classList.add('on');
      place();
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.x = t.clientX; touch.y = t.clientY; place(); }
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; stick.classList.remove('on'); } };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
    document.querySelectorAll('[data-btn]').forEach((b) => {
      const k = b.dataset.btn;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); touch[k] = true; touch[k + 'Hit'] = true; b.classList.add('on'); }, { passive: false });
      const up = (e) => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); };
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('touchcancel', up, { passive: false });
    });
  }

  let padPrev = {};
  function readPad() {
    const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find((g) => g && g.connected) : null;
    if (!gp) return null;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const dz = (v) => (Math.abs(v) > 0.18 ? v : 0);
    const now = { jump: b(0), pound: b(1) || b(2) || b(6) || b(7), camL: b(4), camR: b(5), pause: b(9) };
    const st = {
      mx: dz(gp.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0),
      my: dz(gp.axes[1]) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0),
      cam: dz(gp.axes[2] || 0),
    };
    for (const k in now) { st[k] = now[k]; st[k + 'Hit'] = now[k] && !padPrev[k]; }
    padPrev = now;
    return st;
  }

  M3.Input = {
    isTouch,
    bindTouch,
    read() {
      let mx = (any(K.right) ? 1 : 0) - (any(K.left) ? 1 : 0);
      let my = (any(K.back) ? 1 : 0) - (any(K.fwd) ? 1 : 0);
      const r = {
        jump: any(K.jump), jumpHit: anyHit(K.jump), pound: any(K.pound), poundHit: anyHit(K.pound),
        camL: anyHit(K.camL), camR: anyHit(K.camR), pause: anyHit(K.pause), cam: 0,
      };
      if (touch.id !== null) {
        const dx = touch.x - touch.ox, dy = touch.y - touch.oy, d = Math.hypot(dx, dy);
        if (d > 6) { const k = Math.min(1, d / 60) / d; mx = dx * k; my = dy * k; }
      }
      r.jump = r.jump || touch.jump;
      r.jumpHit = r.jumpHit || touch.jumpHit;
      r.pound = r.pound || touch.pound;
      r.poundHit = r.poundHit || touch.poundHit;
      r.camL = r.camL || touch.camLHit;
      r.camR = r.camR || touch.camRHit;
      touch.jumpHit = touch.poundHit = touch.camLHit = touch.camRHit = false;
      const p = readPad();
      if (p) {
        if (Math.hypot(p.mx, p.my) > Math.hypot(mx, my)) { mx = p.mx; my = p.my; }
        r.jump = r.jump || p.jump;
        r.jumpHit = r.jumpHit || p.jumpHit;
        r.pound = r.pound || p.pound;
        r.poundHit = r.poundHit || p.poundHit;
        r.camL = r.camL || p.camLHit;
        r.camR = r.camR || p.camRHit;
        r.pause = r.pause || p.pauseHit;
        r.cam = p.cam;
      }
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      r.mx = mx;
      r.my = my;
      return r;
    },
    hit(code) { return hits.has(code); },
    endFrame() { hits.clear(); },
    // noms des touches selon la disposition du clavier (AZERTY ou QWERTY)
    async keyNames() {
      const fr = /^fr/i.test(navigator.language || '');
      const names = fr ? { KeyW: 'Z', KeyA: 'Q', KeyS: 'S', KeyD: 'D', KeyQ: 'A', KeyE: 'E' } : { KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyQ: 'Q', KeyE: 'E' };
      try {
        if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
          const map = await navigator.keyboard.getLayoutMap();
          for (const k of Object.keys(names)) if (map.get(k)) names[k] = map.get(k).toUpperCase();
        }
      } catch (e) { /* API indisponible : on garde la supposition */ }
      return names;
    },
  };

  // ======================================================================
  // Sons et musique (Web Audio)
  // ======================================================================
  let ctx = null, master = null, sfx = null, mus = null, noiseBuf = null, muted = false;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    sfx = ctx.createGain();
    sfx.gain.value = 0.6;
    sfx.connect(master);
    mus = ctx.createGain();
    mus.gain.value = 0.2;
    mus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(type, f0, f1, dur, vol, delay, dest) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, freq, q, delay) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }
  let coinStep = 0, coinT = 0;
  const SFX = {
    jump() { tone('square', 330, 660, 0.13, 0.1); },
    jump2() { tone('square', 440, 990, 0.16, 0.1); },
    land() { noise(0.06, 0.18, 400, 0.8); },
    coin() {
      // les médaillons ramassés à la suite montent dans les aigus
      const now = ctx.currentTime;
      coinStep = now - coinT < 0.6 ? Math.min(coinStep + 1, 7) : 0;
      coinT = now;
      const f = 988 * Math.pow(2, coinStep / 12);
      tone('square', f, 0, 0.07, 0.08);
      tone('square', f * 1.335, 0, 0.18, 0.08, 0.06);
    },
    stomp() { tone('square', 220, 90, 0.12, 0.2); noise(0.1, 0.25, 900, 1); },
    bounce() { tone('sine', 200, 700, 0.25, 0.3); },
    pound() { noise(0.25, 0.45, 250, 0.6); tone('sine', 140, 50, 0.3, 0.35); },
    whoosh() { noise(0.18, 0.2, 1800, 0.7); },
    hurt() { tone('sawtooth', 500, 120, 0.35, 0.18); },
    crate() { noise(0.2, 0.35, 700, 0.8); tone('triangle', 500, 900, 0.1, 0.12); },
    bonk() { tone('square', 160, 120, 0.08, 0.15); },
    fall() { tone('triangle', 800, 100, 0.9, 0.2); },
    checkpoint() { [0, 0.1, 0.2].forEach((d, i) => tone('square', [659, 784, 1046][i], 0, 0.18, 0.1, d)); },
    fish() { [0, 0.09, 0.18, 0.27, 0.45].forEach((d, i) => tone('triangle', [784, 988, 1175, 1568, 2093][i], 0, 0.3, 0.18, d)); },
    heart() { tone('sine', 523, 1046, 0.3, 0.22); },
    woof() { tone('sawtooth', 320, 120, 0.15, 0.25); noise(0.08, 0.2, 600, 1); },
    win() { [0, 0.15, 0.3, 0.45, 0.6, 0.9].forEach((d, i) => tone('square', [523, 659, 784, 1046, 784, 1046][i], 0, 0.3, 0.13, d)); },
    camera() { tone('triangle', 600, 800, 0.05, 0.06); },
    click() { tone('triangle', 700, 900, 0.05, 0.12); },
  };

  // musique : boucle guillerette générée pas à pas
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  let song = false, step = 0, next = 0, timer = null;
  function tick() {
    if (!ctx || !song) return;
    const bpm = 128, e8 = 60 / bpm / 2;
    const prog = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]];
    const lead = [12, 16, 19, 16, 21, 19, 16, 14, 12, 14, 16, 19, 17, 16, 14, 11];
    while (next < ctx.currentTime + 0.2) {
      const bar = Math.floor(step / 8) % 4, i = step % 8, ch = prog[bar];
      if (i % 2 === 0) tone('triangle', hz(48 + ch[0] + (i % 4 ? 7 : 0)), 0, e8 * 1.7, 0.45, next - ctx.currentTime, mus);
      if (i === 2 || i === 6) ch.forEach((n) => tone('square', hz(60 + n), 0, e8 * 0.6, 0.05, next - ctx.currentTime, mus));
      if (step % 32 < 28) tone('square', hz(60 + lead[(step + bar * 4) % 16] + (bar === 2 ? 2 : 0)), 0, e8 * 0.85, 0.09, next - ctx.currentTime, mus);
      if (i % 4 === 0) tone('sine', 150, 45, 0.14, 0.5, next - ctx.currentTime, mus);
      next += e8;
      step++;
    }
  }

  M3.Audio = {
    init,
    play(n) { if (ctx && !muted && SFX[n]) SFX[n](); },
    music(on) {
      if (!ctx) return;
      if (on && !song) { song = true; step = 0; next = ctx.currentTime + 0.1; if (!timer) timer = setInterval(tick, 50); }
      if (!on) song = false;
    },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
      return muted;
    },
  };
})(window.M3);
