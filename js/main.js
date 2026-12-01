// Démarrage, boucle, écrans et HUD.
(function (M3) {
  'use strict';

  const T = THREE;
  const $ = (id) => document.getElementById(id);
  const I = M3.Input, A = M3.Audio;
  const SAVE_KEY = 'moustache3d-save-v1';
  const debug = /[?&]debug/.test(location.search);

  let save = { best: null };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) { /* illisible */ }
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* privé */ } };

  // ---------- Rendu ----------
  const canvas = $('game');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, I.isTouch ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  M3.Gfx.init(renderer);

  let game = null, mode = 'title';
  const hooks = { message: showMsg, win: onWin };

  function newGame() {
    if (game) dispose(game.scene);
    game = new M3.Game(renderer, hooks);
    resize();
  }
  function dispose(scene) {
    scene.traverse((o) => {
      if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    });
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    if (game) game.resize(w, h);
  }
  window.addEventListener('resize', resize);

  // ---------- HUD ----------
  const HEART = '<svg class="heart" viewBox="0 0 32 30"><path d="M16 28 C3 19 1 12 3 7 C6 1 13 2 16 8 C19 2 26 1 29 7 C31 12 29 19 16 28Z" fill="#ff4f6e" stroke="#1a1020" stroke-width="3" stroke-linejoin="round"/><ellipse cx="10" cy="9" rx="3" ry="2" fill="#fff" opacity="0.7"/></svg>';
  let shown = {};
  function hud() {
    const g = game, h = g.hero;
    if (shown.hp !== h.hp) {
      shown.hp = h.hp;
      $('hud-hearts').innerHTML = [0, 1, 2].map((i) => HEART.replace('class="heart"', 'class="heart' + (i < h.hp ? '' : ' off') + '"')).join('');
    }
    if (shown.coins !== g.coinsGot) { shown.coins = g.coinsGot; $('hud-coins').textContent = g.coinsGot; }
    const fk = g.fishGot.join();
    if (shown.fish !== fk) {
      shown.fish = fk;
      $('hud-fish').innerHTML = g.fishGot.map((f) => '<span class="fish' + (f ? ' on' : '') + '">🐟</span>').join('');
    }
    $('hud-time').textContent = M3.fmtTime(g.time);
    $('hud-intro').style.opacity = g.state === 'intro' || (g.state === 'play' && g.stateT < 0.8) ? 1 : 0;
    $('hud-help').style.opacity = g.time < 14 ? 1 : 0;
  }
  let msgTimer = null;
  function showMsg(text) {
    const m = $('hud-msg');
    m.textContent = text;
    m.classList.remove('show');
    void m.offsetWidth;
    m.classList.add('show');
    clearTimeout(msgTimer);
  }

  async function controlsText() {
    const k = await I.keyNames();
    const move = k.KeyW + k.KeyA + k.KeyS + k.KeyD;
    $('controls').innerHTML =
      '<span><b>' + move + '</b> ou <b>flèches</b> courir</span>' +
      '<span><b>Espace</b> sauter · <b>maintenir</b> pour planer avec la cape</span>' +
      '<span><b>Maj</b> ou <b>C</b> en l\'air : attaque plongeante</span>' +
      '<span><b>' + k.KeyQ + '</b> / <b>' + k.KeyE + '</b> tourner la caméra</span>' +
      '<span><b>P</b> pause · <b>M</b> son</span>' +
      '<span>Manette compatible</span>';
    $('hud-help').innerHTML = I.isTouch
      ? '<b>Glisse</b> pour courir · <b>SAUTER</b> (maintenir pour planer) · <b>PLONGER</b> en l\'air'
      : '<b>' + move + '</b> courir · <b>Espace</b> sauter, maintenir pour planer · <b>Maj</b> plonger · <b>' + k.KeyQ + '/' + k.KeyE + '</b> caméra';
  }

  function showBest() {
    const b = save.best;
    $('best').textContent = b ? 'Record : ' + M3.fmtTime(b.time) + ' · ' + b.coins + ' médaillons · ' + b.fish + '/3 sardines d\'or' : '';
  }

  // ---------- Écrans ----------
  const screens = ['screen-title', 'screen-pause', 'screen-end'];
  function show(id) {
    screens.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    const playing = id === null;
    $('hud').classList.toggle('hidden', !(playing || id === 'screen-pause'));
    $('touch').classList.toggle('hidden', !(playing && I.isTouch));
  }

  function toTitle() {
    newGame();
    game.state = 'title';
    mode = 'title';
    showBest();
    show('screen-title');
    A.music(false);
  }

  function play(fresh) {
    if (!fresh && game.state !== 'title') newGame();
    game.state = 'intro';
    game.stateT = 0;
    const s = game.data.start;
    game.camera.position.set(s.x + 10, s.y + 26, s.z + 34);
    shown = {};
    mode = 'play';
    show(null);
    A.init();
    A.music(true);
  }

  function pause() {
    if (mode !== 'play') return;
    mode = 'pause';
    show('screen-pause');
  }

  function onWin(r) {
    mode = 'end';
    // étoiles : terminer, trouver les 3 sardines, ramasser 90 % des médaillons
    const stars = 1 + (r.fish === 3 ? 1 : 0) + (r.coins >= r.coinTotal * 0.9 ? 1 : 0);
    $('end-rank').innerHTML = '★'.repeat(stars) + '<span style="opacity:.3">' + '★'.repeat(3 - stars) + '</span>';
    const row = (k, v) => '<span>' + k + '</span><span class="v">' + v + '</span>';
    $('end-stats').innerHTML = row('Temps', M3.fmtTime(r.time)) + row('Médaillons', r.coins + ' / ' + r.coinTotal) +
      row('Sardines d\'or', r.fish + ' / 3') + row('Chiens éliminés', r.defeated) + row('Chutes', r.deaths);
    const b = save.best;
    const better = !b || r.fish > b.fish || (r.fish === b.fish && (r.coins > b.coins || (r.coins === b.coins && r.time < b.time)));
    if (better) { save.best = { time: r.time, coins: r.coins, fish: r.fish }; writeSave(); }
    $('end-record').textContent = better && b ? 'Nouveau record !' : '';
    show('screen-end');
  }

  function updateMute() {
    document.querySelectorAll('.mute-label').forEach((e) => { e.textContent = A.muted ? 'OFF' : 'ON'; });
    document.querySelectorAll('.icon-btn[data-act="mute"]').forEach((e) => { e.textContent = A.muted ? '🔇' : '🔊'; });
  }

  function act(a) {
    A.init();
    A.play('click');
    if (a === 'play') play();
    else if (a === 'resume') { mode = 'play'; show(null); }
    else if (a === 'restart') { newGame(); play(true); }
    else if (a === 'title') toTitle();
    else if (a === 'mute') { A.toggleMute(); updateMute(); }
  }
  document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  $('btn-pause').addEventListener('click', () => { A.play('click'); pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- Boucle ----------
  const NONE = { mx: 0, my: 0, jump: false, jumpHit: false, pound: false, poundHit: false, camL: false, camR: false, cam: 0 };
  let last = performance.now(), fpsT = 0, fpsN = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const inp = I.read();
    if (I.hit('KeyM')) { A.toggleMute(); updateMute(); }
    if (mode === 'play') {
      if (inp.pause) pause();
      else game.update(dt, inp);
      hud();
    } else if (mode === 'pause') {
      if (inp.pause) act('resume');
    } else if (mode === 'title') {
      if (I.hit('Enter') || inp.jumpHit) act('play');
      game.update(dt, NONE);
    } else if (mode === 'end') {
      game.update(dt, NONE);
      if (I.hit('Enter')) act('restart');
    }
    game.render();
    if (debug) {
      fpsN++; fpsT += dt;
      if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' i/s · ' + renderer.info.render.calls + ' appels · ' + renderer.info.render.triangles + ' triangles'; fpsN = 0; fpsT = 0; }
    }
    I.endFrame();
    requestAnimationFrame(frame);
  }

  const fontReady = document.fonts && document.fonts.load ? document.fonts.load('40px "Luckiest Guy"').catch(() => {}) : Promise.resolve();
  fontReady.then(() => {
    I.bindTouch();
    controlsText();
    updateMute();
    toTitle();
    if (debug) $('fps').classList.remove('hidden');
    $('loading').classList.add('hidden');
    window.addEventListener('pointerdown', () => A.init(), { once: true });
    requestAnimationFrame(frame);
  });

  // accès pour les tests automatiques
  M3.debug = { get game() { return game; }, play, get mode() { return mode; } };
})(window.M3);
