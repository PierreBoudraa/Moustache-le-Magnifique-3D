// Le niveau : un constructeur crée à la fois les collisions (monde physique) et les visuels
// (fusionnés en quelques maillages), puis la description du parcours.
(function (M3) {
  'use strict';

  const T = THREE;
  const G = M3.Gfx;
  const { hash, clamp, lerp } = M3;

  const col = new T.Color(), c2 = new T.Color();
  const mix = (a, b, t) => col.set(a).lerp(c2.set(b), clamp(t, 0, 1));
  // petit bruit continu pour varier les verts
  function noise2(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
    const h = (i, j) => hash(i * 157.3 + j * 311.7);
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    return lerp(lerp(h(xi, zi), h(xi + 1, zi), sx), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), sx), sz);
  }

  const TILE_COLS = { orange: '#ff9f43', blue: '#5ab4ff', pink: '#ff7eb6', purple: '#a77bff', yellow: '#ffd23a', mint: '#4fd1a5' };

  class Builder {
    constructor(world) {
      this.world = world;
      this.b = { ground: new G.Batch(), tile: new G.Batch(), decor: new G.Batch() };
      this.data = {
        coins: [], gifts: [], cushions: [], movers: [], fallers: [], spinners: [], wheels: [], dogs: [],
        fish: [], hearts: [], checkpoints: [], goal: null, start: null, far: [],
      };
    }

    // ---------------- Terrain ----------------
    // Île (pavé) : de (x0, z0) à (x1, z1), dessus à la hauteur top
    island(x0, z0, x1, z1, top, o) {
      o = o || {};
      const h = o.h || 6, style = o.style || 'grass';
      const minX = Math.min(x0, x1), maxX = Math.max(x0, x1), minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
      const w = maxX - minX, d = maxZ - minZ, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
      this.world.box(minX, top - h, minZ, maxX, top, maxZ, { surface: style });
      if (o.visual === false) return this;
      if (style === 'grass') {
        const body = G.roundedBox(w, h - 0.3, d, Math.min(0.45, w / 4, d / 4));
        body.translate(cx, top - 0.3 - (h - 0.3) / 2, cz);
        this.dirt(body, top - h, top);
        const cap = G.roundedBox(w + 0.26, 0.55, d + 0.26, 0.24);
        cap.translate(cx, top - 0.275, cz);
        this.grass(cap);
      } else {
        const g = G.roundedBox(w, h, d, Math.min(o.bevel || 0.2, w / 4, d / 4));
        g.translate(cx, top - h / 2, cz);
        this.tileColor(g, style === 'stone' ? '#e2c48f' : TILE_COLS[o.color] || o.color || '#ff9f43', top - h, top, style === 'stone');
      }
      return this;
    }

    // Île ronde
    round(x, z, r, top, o) {
      o = o || {};
      const h = o.h || 6, style = o.style || 'grass';
      this.world.cyl(x, z, r, top - h, top, { surface: style });
      if (style === 'grass') {
        const body = G.cylinder(r, h - 0.3, 48, 0.45);
        body.translate(x, top - 0.3 - (h - 0.3) / 2, z);
        this.dirt(body, top - h, top);
        const cap = G.cylinder(r + 0.16, 0.55, 48, 0.24);
        cap.translate(x, top - 0.275, z);
        this.grass(cap);
      } else {
        const g = G.cylinder(r, h, 40, 0.22);
        g.translate(x, top - h / 2, z);
        this.tileColor(g, style === 'stone' ? '#e2c48f' : TILE_COLS[o.color] || o.color, top - h, top, style === 'stone');
      }
      return this;
    }

    dirt(g, bottom, top) {
      G.paint(g, (c, x, y, z, nx, ny) => {
        const k = Math.pow(clamp((y - bottom) / (top - bottom), 0, 1), 0.6);
        c.copy(mix('#6e4126', '#d39a62', k));
        if (Math.sin(y * 2.4 + noise2(x * 0.3, z * 0.3) * 2) > 0.75) c.multiplyScalar(0.9);
        if (ny < -0.5) c.set('#5c3620');
      });
      G.worldUV(g, 0.35);
      this.b.ground.add(g);
    }

    grass(g) {
      G.paint(g, (c, x, y, z, nx, ny) => {
        if (ny > 0.55) {
          const n = noise2(x * 0.35, z * 0.35);
          c.copy(mix('#5fbf3f', '#8ee261', n));
          c.lerp(c2.set('#b4f07c'), noise2(x * 1.3 + 9, z * 1.3) * 0.18);
        } else if (ny > -0.3) c.set('#4ea534');
        else c.set('#3f8a2b');
      });
      G.worldUV(g, 0.5);
      this.b.ground.add(g);
    }

    tileColor(g, base, bottom, top, stone) {
      const b = new T.Color(base);
      G.paint(g, (c, x, y, z, nx, ny) => {
        const k = clamp((y - bottom) / (top - bottom), 0, 1);
        c.copy(b);
        if (ny > 0.6) c.lerp(c2.set('#ffffff'), stone ? 0.15 : 0.22);
        else c.multiplyScalar(0.72 + 0.22 * k);
      });
      G.worldUV(g, 0.5);
      (stone ? this.b.ground : this.b.tile).add(g);
    }

    // ---------------- Décor ----------------
    piece(geo, m, painter, batch) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.applyMatrix4(m);
      G.paint(g, painter);
      (batch || this.b.decor).add(g);
    }

    tree(x, z, y, s) {
      s = s || 1;
      const m = new T.Matrix4();
      const trunkH = 2.4 * s;
      this.piece(new T.CylinderGeometry(0.2 * s, 0.32 * s, trunkH, 9), m.makeTranslation(x, y + trunkH / 2, z), (c, px, py) => c.copy(mix('#6b4226', '#9a6a3f', (py - y) / trunkH)));
      const blobs = [[0, 2.95, 0, 1.35], [0.85, 2.45, 0.3, 0.95], [-0.75, 2.55, -0.35, 1.0], [0.1, 3.75, -0.1, 0.85]];
      const greens = [['#2f8a2e', '#7fd65a'], ['#3a9a3b', '#a6e46a'], ['#2e7f4a', '#6fd08a']][Math.floor(hash(x * 3 + z) * 3)];
      for (const [bx, by, bz, r] of blobs) {
        const sp = new T.SphereGeometry(r * s, 16, 12);
        m.makeScale(1, 0.92, 1).setPosition(x + bx * s, y + by * s, z + bz * s);
        this.piece(sp, m, (c, px, py, pz, nx, ny) => c.copy(mix(greens[0], greens[1], 0.45 + ny * 0.55)));
      }
      this.world.cyl(x, z, 0.38 * s, y, y + trunkH, { surface: 'tree' });
      return this;
    }

    bush(x, z, y, s) {
      s = s || 1;
      const m = new T.Matrix4();
      for (const [bx, bz, r] of [[0, 0, 0.7], [0.6, 0.2, 0.5], [-0.55, 0.1, 0.55]]) {
        m.makeScale(1, 0.8, 1).setPosition(x + bx * s, y + r * 0.45 * s, z + bz * s);
        this.piece(new T.SphereGeometry(r * s, 12, 9), m, (c, px, py, pz, nx, ny) => c.copy(mix('#2f7f2e', '#6cc850', 0.4 + ny * 0.6)));
      }
      return this;
    }

    flowers(x, z, y, n) {
      const m = new T.Matrix4();
      const cols = ['#ff6fa8', '#ffd23a', '#ffffff', '#b98cff', '#ff8a3a'];
      for (let i = 0; i < (n || 5); i++) {
        const fx = x + (hash(x + i * 7.1) - 0.5) * 1.6, fz = z + (hash(z + i * 3.3) - 0.5) * 1.6;
        const hgt = 0.35 + hash(i + x) * 0.25;
        this.piece(new T.CylinderGeometry(0.03, 0.03, hgt, 4), m.makeTranslation(fx, y + hgt / 2, fz), (c) => c.set('#3f8a2b'));
        const colr = cols[Math.floor(hash(fx * 9 + fz) * cols.length)];
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          this.piece(new T.SphereGeometry(0.09, 6, 4), m.makeTranslation(fx + Math.cos(a) * 0.1, y + hgt, fz + Math.sin(a) * 0.1), (c) => c.set(colr));
        }
        this.piece(new T.SphereGeometry(0.06, 6, 4), m.makeTranslation(fx, y + hgt + 0.02, fz), (c) => c.set('#ffe066'));
      }
      return this;
    }

    tufts(x, z, y) {
      const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      for (let i = 0; i < 4; i++) {
        e.set((hash(x + i) - 0.5) * 0.6, 0, (hash(z + i * 2) - 0.5) * 0.6);
        m.compose(new T.Vector3(x + (hash(i * 3 + x) - 0.5) * 0.5, y + 0.22, z + (hash(i * 5 + z) - 0.5) * 0.5), q.setFromEuler(e), new T.Vector3(1, 1, 1));
        this.piece(new T.ConeGeometry(0.07, 0.45, 4), m, (c, px, py) => c.copy(mix('#3f9a30', '#9be46a', (py - y) / 0.45)));
      }
      return this;
    }

    rock(x, z, y, s) {
      s = s || 1;
      const m = new T.Matrix4().makeScale(1.2 * s, 0.75 * s, s).setPosition(x, y + 0.25 * s, z);
      this.piece(new T.DodecahedronGeometry(0.55, 0), m, (c, px, py, pz, nx, ny) => c.copy(mix('#8d939b', '#d5d9de', 0.5 + ny * 0.5)));
      this.world.cyl(x, z, 0.55 * s, y, y + 0.6 * s, { surface: 'stone' });
      return this;
    }

    // Palissade blanche entre deux points (bloque le passage, évite des chutes bêtes)
    fence(x0, z0, x1, z1, y) {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.2));
      const m = new T.Matrix4();
      for (let i = 0; i <= n; i++) {
        const px = lerp(x0, x1, i / n), pz = lerp(z0, z1, i / n);
        this.piece(new T.BoxGeometry(0.16, 1.0, 0.16), m.makeTranslation(px, y + 0.5, pz), (c, a, py) => c.copy(mix('#d9d2c4', '#ffffff', py - y)));
        this.piece(new T.ConeGeometry(0.12, 0.2, 4), m.makeTranslation(px, y + 1.1, pz), (c) => c.set('#ffffff'));
      }
      const ang = Math.atan2(x1 - x0, z1 - z0);
      for (const ry of [0.45, 0.8]) {
        m.makeRotationY(ang).setPosition((x0 + x1) / 2, y + ry, (z0 + z1) / 2);
        this.piece(new T.BoxGeometry(0.08, 0.12, len), m, (c) => c.set('#f4efe6'));
      }
      const t = 0.15;
      this.world.box(Math.min(x0, x1) - t, y, Math.min(z0, z1) - t, Math.max(x0, x1) + t, y + 1.1, Math.max(z0, z1) + t, { surface: 'fence' });
      return this;
    }

    // Îles lointaines du décor (sans collision)
    farIsland(x, y, z, s) {
      this.data.far.push({ x, y, z, s });
      return this;
    }

    // ---------------- Objets ----------------
    coin(x, y, z) { this.data.coins.push({ x, y, z }); return this; }
    coinLine(x0, y0, z0, x1, y1, z1, n) {
      for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0; this.coin(lerp(x0, x1, k), lerp(y0, y1, k), lerp(z0, z1, k)); }
      return this;
    }
    coinArc(x0, z0, x1, z1, y, h, n) {
      for (let i = 0; i < n; i++) { const k = i / (n - 1); this.coin(lerp(x0, x1, k), y + Math.sin(k * Math.PI) * h, lerp(z0, z1, k)); }
      return this;
    }
    coinRing(x, y, z, r, n) {
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.coin(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }
      return this;
    }
    gift(x, y, z, color) { this.data.gifts.push({ x, y, z, color: color || '#d7263d' }); return this; }
    cushion(x, y, z) { this.data.cushions.push({ x, y, z }); return this; }
    mover(x, y, z, w, d, axis, amp, period, phase) { this.data.movers.push({ x, y, z, w, d, axis, amp, period, phase: phase || 0 }); return this; }
    faller(x, y, z, w, d) { this.data.fallers.push({ x, y, z, w: w || 2.4, d: d || 2.4 }); return this; }
    spinner(x, y, z, len, speed, barH) { this.data.spinners.push({ x, y, z, len, speed, barH: barH || 0.65 }); return this; }
    wheel(z, y, x0, x1, period, phase) { this.data.wheels.push({ z, y, x0, x1, period, phase: phase || 0 }); return this; }
    dog(x0, z0, x1, z1, y, helmet) { this.data.dogs.push({ x0, z0, x1, z1, y, helmet: !!helmet }); return this; }
    fish(x, y, z) { this.data.fish.push({ x, y, z }); return this; }
    heart(x, y, z) { this.data.hearts.push({ x, y, z }); return this; }
    checkpoint(x, y, z) { this.data.checkpoints.push({ x, y, z }); return this; }
    goal(x, y, z) { this.data.goal = { x, y, z }; return this; }
    start(x, y, z) { this.data.start = { x, y, z }; return this; }

    // Fusionne les lots en maillages
    meshes(mats) {
      return [this.b.ground.build(mats.ground), this.b.tile.build(mats.tile), this.b.decor.build(mats.decor)];
    }
  }

  // ======================================================================
  // Le parcours : « Les Jardins Suspendus » (on avance vers -z)
  // ======================================================================
  function layout(B) {
    // --- 1. La prairie de départ ---
    B.start(0, 0, 9);
    B.island(-9, 14, 9, -22, 0, { h: 7 });
    B.fence(-8.6, 13.4, 8.6, 13.4, 0).fence(-8.6, 13.4, -8.6, 2, 0).fence(8.6, 13.4, 8.6, 2, 0);
    B.tree(-6.5, 10, 0, 1.1).tree(6.8, 6, 0).tree(-7, -10, 0, 0.9).tree(6.5, -15.5, 0, 1.15);
    B.bush(-4, 12, 0).bush(4.5, 11.8, 0, 0.8).bush(7.5, -5, 0).bush(-7.6, -18, 0, 1.2);
    B.flowers(-3, 6, 0).flowers(4, 1, 0, 6).flowers(-6, -3, 0).flowers(2.5, -11, 0).flowers(-4.5, -19, 0);
    for (let i = 0; i < 16; i++) B.tufts(-8 + hash(i) * 16, 12 - hash(i + 30) * 32, 0);
    B.rock(-7.2, 1.5, 0, 1.1).rock(7.6, -10, 0, 0.8);
    B.coinLine(0, 0.9, 5, 0, 0.9, -1, 5);
    B.gift(0, 3.1, -5.5, '#d7263d');
    B.dog(-4.5, -13, 4.5, -13, 0);
    B.island(3, -16.5, 5.5, -19, 1.2, { style: 'tile', color: 'orange', h: 1.2 });
    B.island(5.8, -18.5, 8.3, -21, 2.4, { style: 'tile', color: 'blue', h: 2.4 });
    B.coinArc(7, -19.7, 7, -19.7, 3.6, 0, 1).coinLine(-5, 0.9, -16, -5, 0.9, -20, 3);
    B.coinArc(0, -21, 0, -27, 1.2, 2.4, 5);

    // --- 2. Plateforme mobile et coussin ---
    B.island(-4, -26, 4, -34, 0.5, { h: 5 });
    B.bush(-3, -27, 0.5, 0.8).flowers(2.5, -28, 0.5, 4).tufts(-2, -32, 0.5);
    B.coinLine(0, 1.4, -28, 0, 1.4, -32, 3);
    B.mover(0, 0.5, -40, 3, 3, 'z', 3, 4.2);
    B.coinLine(0, 1.5, -37, 0, 1.5, -43, 4);
    B.island(-5, -46, 6, -56, 1, { h: 6 });
    B.tree(-4, -54.5, 1, 0.9).bush(4.8, -55, 1).flowers(-3.6, -47.5, 1).tufts(0, -54, 1).tufts(2, -47, 1);
    B.checkpoint(-3, 1, -48.5);
    B.cushion(3.4, 1, -51);
    B.island(6.5, -48, 10.5, -54, 8, { style: 'tile', color: 'purple', h: 2 });
    B.fish(8.5, 9.4, -51);
    B.coinLine(7.5, 8.9, -49, 7.5, 8.9, -53, 3);
    B.coinLine(3.4, 3.5, -51, 3.4, 6.5, -51, 3);
    B.dog(-3, -53, 1.5, -53, 1);
    B.heart(-1, 2, -47.5);

    // --- 3. Le rond-point des pelotes ---
    B.island(-1.5, -59, 1.5, -62, 1.5, { style: 'tile', color: 'pink', h: 1.5 });
    B.island(-1.5, -65, 1.5, -68, 2, { style: 'tile', color: 'yellow', h: 1.5 });
    B.coin(0, 2.6, -60.5).coin(0, 3.1, -66.5);
    B.round(0, -79, 10, 2, { h: 7 });
    B.spinner(0, 2, -79, 8.2, 1.25);
    B.coinRing(0, 3, -79, 5.2, 12);
    B.tree(-7, -85, 2, 0.8).tree(7.2, -73, 2, 0.85).bush(6.5, -86, 2).bush(-7, -72, 2, 0.8);
    B.flowers(-5.5, -78, 2, 4).flowers(5.5, -82, 2, 4);

    // --- 4. Les dalles qui tombent, puis l'île des chiens ---
    B.faller(0, 2, -91.5).faller(2, 2.5, -95).faller(0, 3, -98.5).faller(-2, 3.5, -102).faller(0, 4, -105.5).faller(1, 4, -109);
    B.coinLine(0, 3, -91.5, 1, 5, -109, 6);
    B.round(-11, -101, 2.3, 1, { h: 4 });
    B.fish(-11, 2.4, -101);
    B.island(-8.5, -104.8, -5, -108, 2, { style: 'tile', color: 'mint', h: 1.5 });
    B.island(-7, -113, 7, -128, 3, { h: 7 });
    B.checkpoint(5, 3, -115);
    B.dog(-4, -118, 4, -118, 3).dog(-4, -124, 4, -124, 3, true);
    B.gift(-3, 6.2, -121, '#2f6fdb').gift(0, 6.2, -121, '#d7263d').gift(3, 6.2, -121, '#2f6fdb');
    B.tree(-5.6, -126.5, 3, 0.9).tree(5.8, -126, 3, 0.8).bush(-6, -114, 3, 0.8).flowers(1, -115, 3).tufts(-3, -127, 3).tufts(3, -114, 3);
    B.rock(-6, -120, 3, 0.9);

    // --- 5. Le pont des roues, l'ascension et l'arrivée ---
    B.island(-1.5, -128, 1.5, -150, 3, { style: 'stone', h: 1.2 });
    B.wheel(-135.5, 3, -9, 9, 3.4, 0).wheel(-142.5, 3, -9, 9, 3.4, 1.7);
    B.coinLine(0, 4, -131, 0, 4, -149, 7);
    B.cushion(0, 3, -146.5);
    B.island(5, -145, 8, -148, 11, { style: 'stone', h: 6 });
    B.fish(6.5, 12.3, -146.5);
    B.island(-6, -150, 6, -160, 4, { h: 6 });
    B.heart(4, 5, -152);
    B.tree(-4.8, -158.5, 4, 0.75).bush(4.5, -159, 4, 0.7).flowers(-3, -152, 4, 4);
    B.island(4, -161, 6.5, -163.5, 6, { style: 'tile', color: 'orange', h: 1.5 });
    B.island(4, -164, 6.5, -166.5, 8, { style: 'tile', color: 'pink', h: 1.5 });
    B.mover(-1, 5, -163.5, 3, 3, 'y', 2.7, 4.6);
    B.coinLine(-1, 6, -163.5, -1, 10, -163.5, 3);
    B.island(-5, -167, 5, -176, 10, { h: 6 });
    B.checkpoint(-3, 10, -169);
    B.dog(-3, -173, 3, -173, 10);
    B.tree(4, -174.5, 10, 0.8).flowers(2.5, -168.5, 10, 4).tufts(-4, -175, 10);
    B.faller(0, 10, -179.2).faller(0, 10.5, -182.8);
    B.coinArc(0, -177, 0, -186, 11, 2, 6);
    B.round(0, -194, 8.5, 11, { h: 9 });
    B.goal(0, 11, -196);
    B.coinRing(0, 12, -196, 4.2, 10);
    B.tree(-6, -199, 11, 1).tree(6, -199.5, 11, 0.95).tree(-6.5, -189, 11, 0.7).bush(6.2, -189, 11).flowers(-3.5, -190, 11, 6).flowers(3.5, -191, 11, 6);

    // îles lointaines pour la profondeur
    B.farIsland(-55, -6, -40, 2.2).farIsland(60, 2, -95, 2.6).farIsland(-70, 8, -150, 3).farIsland(48, -4, -190, 2).farIsland(-40, 14, -230, 2.5).farIsland(30, 20, 30, 2.4);
  }

  M3.Level = {
    name: 'Les Jardins Suspendus',
    build(world, mats) {
      const B = new Builder(world);
      layout(B);
      // îles lointaines : de vraies îles d'herbe, mais sans collision
      const farWorld = new M3.World(16);
      const F = new Builder(farWorld);
      for (const f of B.data.far) {
        const s = f.s;
        F.round(f.x, f.z, 6 * s, f.y, { h: 7 * s });
        F.tree(f.x - 2 * s, f.z + s, f.y, s * 1.2).tree(f.x + 2.5 * s, f.z - 1.5 * s, f.y, s);
        F.bush(f.x + s, f.z + 3 * s, f.y, s);
      }
      return { data: B.data, meshes: B.meshes(mats).concat(F.meshes(mats)) };
    },
  };
})(window.M3);
