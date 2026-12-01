// Modèles 3D des personnages et des objets, faits de formes simples avec ombrage cartoon et contours.
(function (M3) {
  'use strict';

  const T = THREE;
  const A = (M3.Actors = {});
  const PI = Math.PI;
  const C = {
    purple: '#8a3fd6', purpleDark: '#5a2399', belly: '#e2a3f2', pink: '#f07ca6', ink: '#1a1020',
    red: '#d7263d', gold: '#f5b700', goldLight: '#ffe066', yellow: '#f6b40e', yellowLight: '#ffd54a',
    brown: '#8b4a1f', cream: '#fff1c4', white: '#fffaf0',
  };
  A.C = C;

  const geoCache = new Map();
  function geo(key, make) {
    if (!geoCache.has(key)) geoCache.set(key, make());
    return geoCache.get(key);
  }
  const sphere = (r) => geo('s' + r, () => new T.SphereGeometry(r, 20, 14));
  function part(g, color, x, y, z, o) {
    const m = new T.Mesh(g, M3.Gfx.toon(color, o));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function ball(parent, r, color, x, y, z, sx, sy, sz, o) {
    const m = part(sphere(r), color, x, y, z, o);
    m.scale.set(sx || 1, sy || sx || 1, sz || sx || 1);
    parent.add(m);
    return m;
  }

  // ======================================================================
  // Duc Moustache (le héros). Repère local : +z = devant.
  // ======================================================================
  A.hero = function () {
    const root = new T.Group();
    const body = new T.Group(); // tout ce qui s'écrase et s'étire
    root.add(body);
    const torso = ball(body, 0.42, C.purple, 0, 0.62, 0, 1, 1.12, 0.95);
    ball(body, 0.3, C.belly, 0, 0.6, 0.2, 1, 1.2, 0.7);
    const head = new T.Group();
    head.position.set(0, 1.22, 0.02);
    body.add(head);
    ball(head, 0.43, C.purple, 0, 0, 0, 1.08, 0.95, 1);
    ball(head, 0.2, C.belly, 0, -0.1, 0.33, 1.45, 0.82, 0.8);
    ball(head, 0.06, C.pink, 0, -0.02, 0.5, 1.2, 0.9, 1);
    // oreilles
    for (const s of [-1, 1]) {
      const ear = part(geo('ear', () => new T.ConeGeometry(0.15, 0.36, 4)), C.purple, s * 0.25, 0.38, -0.02);
      ear.rotation.set(0, PI / 4, s * -0.35);
      head.add(ear);
      const inner = part(geo('ear2', () => new T.ConeGeometry(0.08, 0.22, 4)), C.pink, s * 0.24, 0.35, 0.05);
      inner.rotation.set(0, PI / 4, s * -0.35);
      inner.userData.noOutline = true;
      head.add(inner);
    }
    // yeux mi-clos : l'air sûr de lui des dessins
    const eyes = [];
    for (const s of [-1, 1]) {
      const eye = new T.Group();
      eye.position.set(s * 0.16, 0.1, 0.34);
      head.add(eye);
      ball(eye, 0.12, '#ffffff', 0, 0, 0, 0.9, 1, 0.6);
      const pupil = ball(eye, 0.05, C.ink, s * -0.02, -0.02, 0.07, 1, 1.2, 0.6);
      pupil.userData.noOutline = true;
      const lid = part(geo('lid', () => new T.SphereGeometry(0.125, 16, 8, 0, PI * 2, 0, PI / 2)), C.purpleDark, 0, 0, 0);
      lid.scale.set(0.95, 1, 0.66);
      lid.rotation.x = 0.5;
      lid.userData.noOutline = true;
      eye.add(lid);
      const brow = part(geo('brow', () => new T.BoxGeometry(0.2, 0.045, 0.04)), C.ink, s * 0.02, 0.15, 0.03);
      brow.rotation.z = s * 0.32; // sourcils froncés vers le nez : l'air sûr de lui
      brow.userData.noOutline = true;
      eye.add(brow);
      eyes.push({ g: eye, lid });
    }
    // la moustache en guidon
    const mous = geo('mous', () => new T.TorusGeometry(0.13, 0.035, 8, 16, PI * 1.3));
    for (const s of [-1, 1]) {
      const m = part(mous, '#2a1438', s * 0.16, -0.12, 0.47);
      m.rotation.set(0, s > 0 ? 0 : PI, -0.4);
      m.scale.set(1, 0.85, 1);
      m.userData.noOutline = true;
      head.add(m);
    }
    // collier et médaillon en croissant de lune
    const collar = part(geo('collar', () => new T.TorusGeometry(0.3, 0.06, 8, 20)), C.red, 0, 0.98, 0.02);
    collar.rotation.x = PI / 2;
    body.add(collar);
    const medal = ball(body, 0.08, C.gold, 0, 0.92, 0.32, 1, 1, 0.5);
    medal.material = M3.Gfx.toon(C.goldLight);
    // bras et pattes
    const arms = [ball(body, 0.13, C.purple, -0.42, 0.72, 0.06, 1, 1.2, 1), ball(body, 0.13, C.purple, 0.42, 0.72, 0.06, 1, 1.2, 1)];
    const feet = [ball(root, 0.15, C.purple, -0.18, 0.1, 0.06, 1, 0.75, 1.35), ball(root, 0.15, C.purple, 0.18, 0.1, 0.06, 1, 0.75, 1.35)];
    // queue : une chaîne de boules qui ondule
    const tail = [];
    let prev = body;
    for (let i = 0; i < 6; i++) {
      const seg = new T.Group();
      seg.position.set(0, i === 0 ? 0.42 : 0.13, i === 0 ? -0.36 : -0.02);
      prev.add(seg);
      ball(seg, 0.085 - i * 0.006, i === 5 ? C.purpleDark : C.purple, 0, 0, 0);
      tail.push(seg);
      prev = seg;
    }
    M3.Gfx.outline(root, 1.07);

    // cape rouge : un plan déformé à chaque image
    const capeGeo = new T.PlaneGeometry(0.95, 1.0, 6, 8);
    capeGeo.translate(0, -0.5, 0);
    const cape = new T.Mesh(capeGeo, M3.Gfx.toon('#c8102e', { side: T.DoubleSide }));
    cape.position.set(0, 1.0, -0.3);
    cape.userData.base = Float32Array.from(capeGeo.attributes.position.array);
    body.add(cape);
    M3.Gfx.shadows(root, true, false);

    root.userData = { body, torso, head, eyes, arms, feet, tail, cape, blink: 2, run: 0, squash: 0 };
    return root;
  };

  // Animation du héros. st : { speed, grounded, vy, glide, pound, t, dt }
  A.animateHero = function (m, st) {
    const u = m.userData, t = st.t;
    u.run += st.dt * (st.grounded ? 2.2 + st.speed * 1.35 : 0);
    const run = st.grounded ? Math.min(1, st.speed / 6) : 0;
    const ph = u.run;
    // pattes et bras
    u.feet[0].position.z = 0.06 + Math.sin(ph) * 0.32 * run;
    u.feet[1].position.z = 0.06 - Math.sin(ph) * 0.32 * run;
    u.feet[0].position.y = 0.1 + Math.max(0, Math.cos(ph)) * 0.18 * run;
    u.feet[1].position.y = 0.1 + Math.max(0, -Math.cos(ph)) * 0.18 * run;
    const airArms = st.grounded ? 0 : st.vy > 0 ? 0.45 : st.glide ? 0.65 : 0.25;
    u.arms[0].position.set(-0.42 - airArms * 0.25, 0.72 + airArms * 0.35, 0.06 - Math.sin(ph) * 0.2 * run);
    u.arms[1].position.set(0.42 + airArms * 0.25, 0.72 + airArms * 0.35, 0.06 + Math.sin(ph) * 0.2 * run);
    // rebond de course, écrasement à l'atterrissage, étirement au saut
    u.squash = M3.damp(u.squash, 0, 10, st.dt);
    let sy = 1 + u.squash;
    if (!st.grounded) sy += M3.clamp(st.vy * 0.012, -0.12, 0.18);
    const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    u.body.scale.set(sxz, sy, sxz);
    u.body.position.y = st.grounded ? Math.abs(Math.sin(ph)) * 0.08 * run : 0;
    u.body.rotation.x = st.grounded ? run * 0.12 : st.glide ? 0.35 : 0;
    u.body.rotation.y = st.pound ? t * 25 : 0;
    u.head.rotation.z = Math.sin(t * 2) * 0.04;
    // clignement
    u.blink -= st.dt;
    if (u.blink < -0.12) u.blink = 2 + Math.random() * 3;
    for (const e of u.eyes) e.g.scale.y = u.blink < 0 ? 0.15 : 1;
    // queue
    u.tail.forEach((s, i) => {
      s.rotation.x = -0.35 - (i === 0 ? 0.6 : 0) + Math.sin(t * 4 - i * 0.7) * 0.12;
      s.rotation.z = Math.sin(t * 3 - i * 0.8) * 0.25 * (1 + run);
    });
    // cape : elle flotte selon la vitesse, se déploie pendant le vol plané
    const pos = u.cape.geometry.attributes.position, base = u.cape.userData.base;
    const lift = st.glide ? 1.1 : st.grounded ? run * 0.75 : M3.clamp(0.5 - st.vy * 0.04, 0.2, 1.1);
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1];
      const k = -by; // 0 en haut, 1 en bas
      const wave = Math.sin(t * (8 + run * 6) - k * 4 + bx * 2) * 0.08 * k * (0.4 + lift);
      const spread = st.glide ? 0.6 + k * 1.1 : 0.55 + k * 0.55; // étroite aux épaules, évasée en bas
      pos.setXYZ(i, bx * spread, by * (1 - lift * 0.35 * k), -k * k * lift * 0.9 + wave - k * 0.08);
    }
    pos.needsUpdate = true;
    u.cape.geometry.computeVertexNormals();
  };

  // ======================================================================
  // Les chiens de Brutus
  // ======================================================================
  A.dog = function (helmet) {
    const root = new T.Group();
    const body = new T.Group();
    root.add(body);
    ball(body, 0.42, C.yellow, 0, 0.55, -0.05, 1, 0.9, 1.25);
    ball(body, 0.28, C.cream, 0, 0.5, 0.3, 1, 1, 0.6);
    const head = new T.Group();
    head.position.set(0, 1.0, 0.36);
    body.add(head);
    ball(head, 0.36, C.yellow, 0, 0, 0);
    ball(head, 0.2, C.cream, 0, -0.08, 0.3, 1.2, 0.85, 1);
    ball(head, 0.08, '#3a1c0c', 0, 0, 0.5, 1.2, 0.9, 1);
    // langue qui pend
    const tongue = ball(head, 0.07, C.pink, 0.05, -0.24, 0.42, 1, 1.5, 0.6);
    tongue.userData.noOutline = true;
    const ears = [];
    for (const s of [-1, 1]) {
      const e = ball(head, 0.16, C.brown, s * 0.33, 0.05, -0.02, 0.55, 1.4, 0.8);
      e.rotation.z = s * 0.3;
      ears.push(e);
      const eye = ball(head, 0.1, '#ffffff', s * 0.14, 0.13, 0.3, 0.9, 1.1, 0.6);
      const pupil = ball(head, 0.045, C.ink, s * 0.12, 0.12, 0.37);
      pupil.userData.noOutline = true;
      const brow = part(geo('dbrow', () => new T.BoxGeometry(0.16, 0.04, 0.04)), '#5a2e12', s * 0.15, 0.27, 0.33);
      brow.rotation.z = s * 0.4;
      brow.userData.noOutline = true;
      head.add(brow);
      eye.userData.isEye = true;
    }
    // collier rouge à pics
    const collar = part(geo('dcollar', () => new T.TorusGeometry(0.27, 0.06, 8, 18)), C.red, 0, 0.82, 0.3);
    collar.rotation.x = PI / 2 - 0.3;
    body.add(collar);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const sp = part(geo('spike', () => new T.ConeGeometry(0.04, 0.12, 5)), '#e8eef4', Math.cos(a) * 0.32, 0.82 + Math.sin(a) * 0.1, 0.3 + Math.sin(a) * 0.3);
      sp.lookAt(sp.position.clone().add(new T.Vector3(Math.cos(a), 0, Math.sin(a))));
      sp.rotateX(PI / 2);
      sp.userData.noOutline = true;
      body.add(sp);
    }
    if (helmet) {
      const dome = part(geo('helm', () => new T.SphereGeometry(0.4, 18, 10, 0, PI * 2, 0, PI / 2)), '#8a93a0', 0, 0.12, 0);
      head.add(dome);
      const sp = part(geo('helmSpike', () => new T.ConeGeometry(0.12, 0.45, 8)), '#cfd6de', 0, 0.68, 0);
      head.add(sp);
    }
    const legs = [];
    for (const [x, z] of [[-0.22, 0.32], [0.22, 0.32], [-0.22, -0.4], [0.22, -0.4]]) legs.push(ball(root, 0.13, C.yellow, x, 0.12, z, 1, 0.8, 1.2));
    const tail = part(geo('dtail', () => new T.CylinderGeometry(0.05, 0.09, 0.45, 6)), C.yellow, 0, 0.8, -0.55);
    tail.rotation.x = -0.7;
    body.add(tail);
    M3.Gfx.outline(root, 1.07);
    M3.Gfx.shadows(root, true, false);
    root.userData = { body, head, legs, tail, ears, run: 0 };
    return root;
  };

  A.animateDog = function (m, speed, t, dt) {
    const u = m.userData;
    u.run += dt * (3 + speed * 2);
    const k = Math.min(1, speed / 2);
    u.legs.forEach((l, i) => { l.position.y = 0.12 + Math.max(0, Math.sin(u.run + (i % 3 ? PI : 0))) * 0.15 * k; });
    u.body.position.y = Math.abs(Math.sin(u.run)) * 0.06 * k;
    u.tail.rotation.z = Math.sin(t * 14) * 0.6;
    u.ears.forEach((e, i) => { e.rotation.x = Math.sin(u.run + i) * 0.3 * k; });
  };

  // ======================================================================
  // Objets
  // ======================================================================
  // Médaillon doré au croissant de lune (pièces à ramasser), pour un InstancedMesh
  A.coinParts = function () {
    const g = new T.CylinderGeometry(0.42, 0.42, 0.1, 28);
    g.rotateX(PI / 2);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ffd23a';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#ffe98a';
    x.beginPath(); x.arc(64, 64, 52, 0, PI * 2); x.fill();
    x.fillStyle = '#d49a00';
    x.beginPath(); x.arc(60, 64, 34, 0, PI * 2); x.fill();
    x.fillStyle = '#ffe98a';
    x.beginPath(); x.arc(76, 56, 30, 0, PI * 2); x.fill();
    x.strokeStyle = '#c98a00'; x.lineWidth = 6;
    x.beginPath(); x.arc(64, 64, 58, 0, PI * 2); x.stroke();
    const tex = new T.CanvasTexture(c);
    const side = new T.MeshStandardMaterial({ color: '#f5b700', metalness: 0.6, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.6 });
    const face = new T.MeshStandardMaterial({ map: tex, metalness: 0.5, roughness: 0.35, emissive: '#6a4800', emissiveIntensity: 0.5 });
    return { geo: g, mats: [side, face, face] };
  };

  // Sardine d'or (les 3 trésors du niveau)
  A.fish = function () {
    const g = new T.Group();
    const gold = new T.MeshStandardMaterial({ color: '#ffd23a', metalness: 0.75, roughness: 0.25, emissive: '#a06a00', emissiveIntensity: 0.55 });
    const b = new T.Mesh(sphere(0.5), gold);
    b.scale.set(1.5, 0.85, 0.45);
    g.add(b);
    const tail = new T.Mesh(geo('ftail', () => new T.ConeGeometry(0.42, 0.6, 4)), gold);
    tail.rotation.z = PI / 2;
    tail.position.x = -0.85;
    tail.scale.set(1, 1, 0.35);
    g.add(tail);
    const fin = new T.Mesh(geo('ffin', () => new T.ConeGeometry(0.22, 0.4, 3)), gold);
    fin.position.set(0, 0.45, 0);
    fin.scale.set(1, 1, 0.3);
    g.add(fin);
    for (const s of [-1, 1]) {
      const e = new T.Mesh(sphere(0.1), M3.Gfx.toon('#ffffff'));
      e.position.set(0.45, 0.1, s * 0.2);
      g.add(e);
      const p = new T.Mesh(sphere(0.05), M3.Gfx.toon(C.ink));
      p.position.set(0.5, 0.1, s * 0.25);
      g.add(p);
    }
    M3.Gfx.outline(g, 1.06);
    g.add(A.glow('#fff2a8', 3.2));
    M3.Gfx.shadows(g, true, false);
    return g;
  };

  // Halo lumineux (sprite)
  let glowTex = null;
  A.glow = function (color, size) {
    if (!glowTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d');
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.3, 'rgba(255,255,255,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 128, 128);
      glowTex = new T.CanvasTexture(c);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    s.scale.setScalar(size);
    s.userData.noOutline = true;
    return s;
  };

  // Cadeau : on le frappe par en dessous ou on l'écrase pour libérer des médaillons
  A.gift = function (color) {
    const g = new T.Group();
    const box = new T.Mesh(geo('giftBox', () => M3.Gfx.roundedBox(1.2, 1.2, 1.2, 0.12)), M3.Gfx.toon(color));
    g.add(box);
    const rib = M3.Gfx.toon(C.goldLight);
    const r1 = new T.Mesh(geo('rib1', () => new T.BoxGeometry(1.24, 1.24, 0.22)), rib);
    const r2 = new T.Mesh(geo('rib2', () => new T.BoxGeometry(0.22, 1.24, 1.24)), rib);
    r1.userData.noOutline = r2.userData.noOutline = true;
    g.add(r1, r2);
    for (const s of [-1, 1]) {
      const bow = new T.Mesh(geo('bow', () => new T.TorusGeometry(0.17, 0.06, 8, 14)), rib);
      bow.position.set(s * 0.16, 0.72, 0);
      bow.rotation.set(0, PI / 2, s * 0.5);
      g.add(bow);
    }
    M3.Gfx.outline(g, 1.05);
    M3.Gfx.shadows(g, true, true);
    return g;
  };

  // Coussin trampoline
  A.cushion = function () {
    const g = new T.Group();
    const top = new T.Mesh(geo('cush', () => M3.Gfx.cylinder(1.1, 0.55, 28, 0.25)), M3.Gfx.toon(C.red));
    top.position.y = 0.28;
    g.add(top);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      const b = new T.Mesh(sphere(0.08), M3.Gfx.toon(C.goldLight));
      b.position.set(i === 0 ? 0 : Math.cos(a) * 0.55, 0.57, i === 0 ? 0 : Math.sin(a) * 0.55);
      g.add(b);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      const tas = new T.Mesh(geo('tassel', () => new T.ConeGeometry(0.1, 0.3, 6)), M3.Gfx.toon(C.goldLight));
      tas.position.set(Math.cos(a) * 1.08, 0.1, Math.sin(a) * 1.08);
      g.add(tas);
    }
    M3.Gfx.outline(g, 1.05);
    M3.Gfx.shadows(g, true, true);
    g.userData.top = top;
    return g;
  };

  // Drapeau de point de contrôle à l'emblème du Duc
  A.checkpoint = function () {
    const g = new T.Group();
    const base = new T.Mesh(geo('cpBase', () => M3.Gfx.cylinder(0.5, 0.25, 20, 0.1)), M3.Gfx.toon('#cfd6de'));
    base.position.y = 0.12;
    const pole = new T.Mesh(geo('cpPole', () => new T.CylinderGeometry(0.07, 0.07, 3, 10)), M3.Gfx.toon(C.white));
    pole.position.y = 1.6;
    const knob = new T.Mesh(sphere(0.14), M3.Gfx.toon(C.goldLight));
    knob.position.y = 3.15;
    g.add(base, pole, knob);
    const flagGeo = new T.PlaneGeometry(1.2, 0.8, 8, 2);
    flagGeo.translate(0.6, 0, 0);
    const flag = new T.Mesh(flagGeo, M3.Gfx.toon(C.purple, { side: T.DoubleSide }));
    flag.position.set(0.07, 2.65, 0);
    flag.userData.noOutline = true;
    flag.userData.base = Float32Array.from(flagGeo.attributes.position.array);
    g.add(flag);
    M3.Gfx.outline(g, 1.06);
    M3.Gfx.shadows(g, true, false);
    g.userData.flag = flag;
    return g;
  };

  A.waveFlag = function (flag, t) {
    const pos = flag.geometry.attributes.position, base = flag.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      pos.setZ(i, Math.sin(t * 6 - x * 4) * 0.12 * x);
    }
    pos.needsUpdate = true;
  };

  // Arrivée : la Pelote d'Or sur son socle
  A.goal = function () {
    const g = new T.Group();
    const s1 = new T.Mesh(geo('gs1', () => M3.Gfx.cylinder(2.2, 0.6, 32, 0.2)), M3.Gfx.toon('#f2e6d0'));
    s1.position.y = 0.3;
    const s2 = new T.Mesh(geo('gs2', () => M3.Gfx.cylinder(1.6, 0.6, 32, 0.2)), M3.Gfx.toon(C.purple));
    s2.position.y = 0.9;
    g.add(s1, s2);
    const yarn = new T.Group();
    yarn.position.y = 2.75;
    const gold = new T.MeshStandardMaterial({ color: '#ffd23a', metalness: 0.7, roughness: 0.3, emissive: '#9a6400', emissiveIntensity: 0.6 });
    yarn.add(new T.Mesh(geo('yb', () => new T.SphereGeometry(1.3, 32, 20)), gold));
    const thread = new T.MeshStandardMaterial({ color: '#fff1a0', metalness: 0.5, roughness: 0.35, emissive: '#b88a00', emissiveIntensity: 0.5 });
    for (let i = 0; i < 6; i++) {
      const tr = new T.Mesh(geo('yt', () => new T.TorusGeometry(1.31, 0.05, 6, 48)), thread);
      tr.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      tr.userData.noOutline = true;
      yarn.add(tr);
    }
    g.add(yarn);
    M3.Gfx.outline(g, 1.04);
    yarn.add(A.glow('#fff2a8', 7));
    M3.Gfx.shadows(g, true, true);
    g.userData.yarn = yarn;
    return g;
  };

  // Barre tournante hérissée de pelotes piquantes
  A.spinner = function (len, h) {
    const g = new T.Group();
    const post = new T.Mesh(geo('spPost', () => M3.Gfx.cylinder(0.45, 1, 20, 0.12)), M3.Gfx.toon('#cfd6de'));
    post.scale.y = h;
    post.position.y = h / 2;
    g.add(post);
    const arm = new T.Group();
    arm.position.y = h;
    g.add(arm);
    const bar = new T.Mesh(geo('spBar', () => new T.CylinderGeometry(0.14, 0.14, 1, 10)), M3.Gfx.toon('#4a4f58'));
    bar.rotation.z = PI / 2;
    bar.scale.y = len * 2;
    arm.add(bar);
    const n = Math.max(2, Math.round(len / 1.4));
    for (const s of [-1, 1]) {
      for (let i = 1; i <= n; i++) {
        const b = new T.Group();
        b.position.x = (s * len * i) / n;
        b.add(new T.Mesh(sphere(0.42), M3.Gfx.toon(i % 2 ? '#ff5fa2' : '#b98cff')));
        for (let k = 0; k < 8; k++) {
          const sp = new T.Mesh(geo('ysp', () => new T.ConeGeometry(0.08, 0.3, 5)), M3.Gfx.toon('#ffffff'));
          const dir = new T.Vector3(Math.cos(k * 0.8) * Math.sin(k * 1.7 + 1), Math.cos(k * 1.7 + 1), Math.sin(k * 0.8) * Math.sin(k * 1.7 + 1)).normalize();
          sp.position.copy(dir).multiplyScalar(0.45);
          sp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
          sp.userData.noOutline = true;
          b.add(sp);
        }
        arm.add(b);
      }
    }
    M3.Gfx.outline(g, 1.06);
    M3.Gfx.shadows(g, true, false);
    g.userData.arm = arm;
    return g;
  };

  A.heart = function () {
    const s = new T.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.35);
    s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
    const g = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3 });
    g.translate(0, 0, -0.1);
    const m = new T.Mesh(g, M3.Gfx.toon('#ff4f6e'));
    const grp = new T.Group();
    grp.add(m);
    M3.Gfx.outline(grp, 1.06);
    grp.add(A.glow('#ffb0c0', 2));
    return grp;
  };
})(window.M3);
