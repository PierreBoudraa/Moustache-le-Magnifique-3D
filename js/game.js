// Une partie : physique à pas fixe, contrôle du héros, ennemis, objets, caméra, effets.
(function (M3) {
  'use strict';

  const T = THREE;
  const { clamp, damp, rand, hash, angleLerp } = M3;
  const A = M3.Actors, G = M3.Gfx;
  const PI = Math.PI;
  const FIXED = 1 / 120;

  // Réglages du héros (unités du monde, secondes)
  const MOVE = {
    speed: 8.6, accelG: 13, accelA: 4.5, jump: 13.6, gUp: 30, gCut: 85, gDown: 46, maxFall: 32,
    glideFall: 2.6, glideMax: 1.15, coyote: 0.1, buffer: 0.14, pound: 30, poundHang: 0.2,
    bounce: 19, bounceHi: 24.5, stomp: 11, stompHi: 15.5, fallY: -9,
  };

  // ---------- Particules : un seul InstancedMesh ----------
  class Particles {
    constructor(scene, n) {
      this.n = n;
      this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#ffffff' }), n);
      this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.p = [];
      for (let i = 0; i < n; i++) this.p.push({ life: 0 });
      this.i = 0;
      this.m = new T.Matrix4();
      this.c = new T.Color();
      for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.c.set('#fff')); }
      scene.add(this.mesh);
    }
    emit(x, y, z, count, o) {
      o = o || {};
      for (let k = 0; k < count; k++) {
        const q = this.p[this.i];
        this.i = (this.i + 1) % this.n;
        const a = rand(0, PI * 2), s = rand(o.min === undefined ? 1 : o.min, o.speed || 4);
        q.x = x; q.y = y; q.z = z;
        q.vx = Math.cos(a) * s; q.vz = Math.sin(a) * s; q.vy = rand(o.upMin || 0, o.up === undefined ? 3 : o.up);
        q.life = q.max = rand(0.5, 1) * (o.life || 0.7);
        q.size = rand(0.6, 1) * (o.size || 0.12);
        q.grav = o.grav === undefined ? 12 : o.grav;
        const cols = o.color || ['#ffffff'];
        this.mesh.setColorAt(this.i === 0 ? this.n - 1 : this.i - 1, this.c.set(Array.isArray(cols) ? cols[Math.floor(Math.random() * cols.length)] : cols));
      }
      this.mesh.instanceColor.needsUpdate = true;
    }
    update(dt) {
      for (let i = 0; i < this.n; i++) {
        const q = this.p[i];
        if (q.life <= 0) { if (q.was) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); q.was = false; } continue; }
        q.was = true;
        q.life -= dt;
        q.vy -= q.grav * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const s = q.size * clamp(q.life / q.max * 1.5, 0, 1);
        this.mesh.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(q.x, q.y, q.z));
      }
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Roue de hamster de Turbo (danger qui roule sur le pont)
  function wheelModel() {
    const g = new T.Group();
    const roll = new T.Group();
    g.add(roll);
    roll.add(new T.Mesh(new T.TorusGeometry(1, 0.13, 10, 40), G.toon('#2f6fdb')));
    const rim2 = new T.Mesh(new T.TorusGeometry(1, 0.13, 10, 40), G.toon('#2f6fdb'));
    rim2.position.z = 0.55;
    const rim1 = rim2.clone();
    rim1.position.z = -0.55;
    roll.add(rim1, rim2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      const bar = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.1, 6), G.toon('#cfd6de'));
      bar.rotation.x = PI / 2;
      bar.position.set(Math.cos(a), Math.sin(a), 0);
      roll.add(bar);
    }
    for (let i = 0; i < 3; i++) {
      const sp = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2, 6), G.toon('#cfd6de'));
      sp.rotation.z = (i / 3) * PI;
      sp.position.z = -0.55;
      roll.add(sp);
    }
    // Turbo le hamster, qui court dedans sans jamais rouler avec la roue
    const ham = new T.Group();
    ham.position.y = -0.45;
    const b = new T.Mesh(new T.SphereGeometry(0.42, 16, 12), G.toon('#3f7fe0'));
    b.scale.set(1.1, 0.95, 1);
    const belly = new T.Mesh(new T.SphereGeometry(0.28, 12, 10), G.toon('#fff1c4'));
    belly.position.set(0.2, -0.05, 0);
    const head = new T.Mesh(new T.SphereGeometry(0.28, 14, 10), G.toon('#3f7fe0'));
    head.position.set(0.38, 0.22, 0);
    const band = new T.Mesh(new T.TorusGeometry(0.24, 0.05, 6, 16), G.toon('#ffffff'));
    band.position.set(0.38, 0.34, 0);
    band.rotation.y = PI / 2;
    ham.add(b, belly, head, band);
    for (const s of [-1, 1]) {
      const ear = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), G.toon('#f9a8c0'));
      ear.position.set(0.32, 0.46, s * 0.15);
      ham.add(ear);
    }
    g.add(ham);
    G.outline(g, 1.05);
    G.shadows(g, true, false);
    g.userData.roll = roll;
    g.userData.ham = ham;
    return g;
  }

  // Ombre ronde sous le héros (indispensable pour viser ses sauts en 3D)
  function blobShadow() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(0.7, 'rgba(0,0,0,0.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    const m = new T.Mesh(new T.PlaneGeometry(1.3, 1.3).rotateX(-PI / 2),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.renderOrder = 2;
    return m;
  }

  class Game {
    constructor(renderer, hooks) {
      this.renderer = renderer;
      this.hooks = hooks || {};
      const scene = (this.scene = new T.Scene());
      scene.fog = new T.Fog('#cdeaff', 75, 280);
      this.camera = new T.PerspectiveCamera(42, 1, 0.1, 1500);
      this.sky = G.sky();
      scene.add(this.sky);
      this.water = G.water();
      this.water.position.y = -16;
      scene.add(this.water);

      // lumières
      this.hemi = new T.HemisphereLight('#e6f4ff', '#7aa05a', 0.78);
      this.sun = new T.DirectionalLight('#fff1d6', 1.05);
      this.sun.castShadow = true;
      const sh = this.sun.shadow;
      sh.mapSize.set(2048, 2048);
      sh.camera.left = sh.camera.bottom = -24;
      sh.camera.right = sh.camera.top = 24;
      sh.camera.near = 1;
      sh.camera.far = 140;
      sh.bias = -0.0004;
      sh.normalBias = 0.04;
      scene.add(this.hemi, this.sun, this.sun.target);
      scene.add(new T.AmbientLight('#ffffff', 0.12));

      // niveau
      this.world = new M3.World(4);
      this.mats = G.levelMaterials();
      const lvl = M3.Level.build(this.world, this.mats);
      this.data = lvl.data;
      for (const m of lvl.meshes) { m.updateMatrix(); scene.add(m); }
      this.clouds = G.clouds(new T.Vector3(0, 0, -95));
      scene.add(this.clouds);

      this.parts = new Particles(scene, 420);
      this.blob = blobShadow();
      scene.add(this.blob);
      this.buildEntities();

      // héros
      this.heroModel = A.hero();
      scene.add(this.heroModel);
      const s = this.data.start;
      this.hero = { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, r: 0.42, h: 1.45, step: 0.4, snap: 0.3, grounded: true, ground: null,
        face: PI, coyote: 0, buffer: 0, glideT: 0, gliding: false, pound: 0, inv: 0, hp: 3, dead: false, deadT: 0 };
      this.cp = { x: s.x, y: s.y, z: s.z };

      this.t = 0;
      this.time = 0;
      this.acc = 0;
      this.state = 'intro';
      this.stateT = 0;
      this.coinsGot = 0;
      this.fishGot = [false, false, false];
      this.deaths = 0;
      this.defeated = 0;
      this.shake = 0;
      this.poundReq = false;

      // caméra
      this.camYaw = 0;
      this.camYawT = 0;
      this.focus = new T.Vector3(s.x, s.y, s.z);
      this.look = new T.Vector3(s.x, s.y + 1.4, s.z - 2);
      this.ahead = new T.Vector3();
      this.camera.position.set(s.x + 10, s.y + 26, s.z + 34);
      this.tmpV = new T.Vector3();
    }

    // ------------------------------------------------------------------
    buildEntities() {
      const d = this.data, scene = this.scene, W = this.world;
      // médaillons (instanciés)
      const cp = A.coinParts();
      this.coinCap = d.coins.length + d.gifts.length * 5 + d.dogs.length + 4;
      this.coinMesh = new T.InstancedMesh(cp.geo, cp.mats, this.coinCap);
      this.coinMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.coinMesh.castShadow = true;
      this.coinMesh.frustumCulled = false;
      scene.add(this.coinMesh);
      this.coins = d.coins.map((c, i) => ({ x: c.x, y: c.y, z: c.z, alive: true, i, dyn: false }));
      this.coinTotal = d.coins.length + d.gifts.length * 5;

      this.gifts = d.gifts.map((g) => {
        const mesh = A.gift(g.color);
        mesh.position.set(g.x, g.y + 0.6, g.z);
        scene.add(mesh);
        const rec = { x: g.x, y: g.y, z: g.z, mesh, alive: true, bump: 0 };
        rec.c = W.box(g.x - 0.6, g.y, g.z - 0.6, g.x + 0.6, g.y + 1.2, g.z + 0.6, { gift: rec });
        return rec;
      });

      this.cushions = d.cushions.map((c) => {
        const mesh = A.cushion();
        mesh.position.set(c.x, c.y, c.z);
        scene.add(mesh);
        const rec = { x: c.x, y: c.y, z: c.z, mesh, squash: 0 };
        W.cyl(c.x, c.z, 1.1, c.y, c.y + 0.55, { cushion: rec });
        return rec;
      });

      const platGeo = (w, dd) => {
        const g = G.roundedBox(w, 0.6, dd, 0.16);
        G.paint(g, (col, x, y, z, nx, ny) => col.set(ny > 0.6 ? '#f2b56b' : '#b8763d'));
        return G.worldUV(g, 0.5);
      };
      this.movers = d.movers.map((m) => {
        const geo = G.roundedBox(m.w, 0.6, m.d, 0.16);
        G.paint(geo, (col, x, y, z, nx, ny) => col.set(ny > 0.6 ? '#8fe8ff' : '#3fa0d8'));
        G.worldUV(geo, 0.5);
        const mesh = new T.Mesh(geo, this.mats.tile);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        const c = W.dynamic(m.w / 2, 0.3, m.d / 2);
        const rec = Object.assign({}, m, { mesh, c });
        this.placeMover(rec, 0);
        this.placeMover(rec, 0);
        return rec;
      });

      this.fallers = d.fallers.map((f) => {
        const mesh = new T.Mesh(platGeo(f.w, f.d), this.mats.wood);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        const c = W.dynamic(f.w / 2, 0.3, f.d / 2);
        W.placeDynamic(c, f.x, f.y - 0.3, f.z);
        W.placeDynamic(c, f.x, f.y - 0.3, f.z);
        return Object.assign({}, f, { mesh, c, state: 'idle', t: 0, oy: 0, vy: 0, shx: 0, appear: 1 });
      });

      this.spinners = d.spinners.map((s) => {
        const mesh = A.spinner(s.len, s.barH);
        mesh.position.set(s.x, s.y, s.z);
        scene.add(mesh);
        W.cyl(s.x, s.z, 0.45, s.y, s.y + s.barH + 0.2, { surface: 'post' });
        return Object.assign({}, s, { mesh, angle: 0 });
      });

      this.wheels = d.wheels.map((w) => {
        const mesh = wheelModel();
        scene.add(mesh);
        return Object.assign({}, w, { mesh, x: w.x0, vx: 0 });
      });

      this.dogs = d.dogs.map((g) => {
        const mesh = A.dog(g.helmet);
        scene.add(mesh);
        return { x: g.x0, y: g.y, z: g.z0, vx: 0, vy: 0, vz: 0, r: 0.5, h: 1.25, step: 0.4, snap: 0.3, grounded: true, ground: null,
          a: { x: g.x0, z: g.z0 }, b: { x: g.x1, z: g.z1 }, dir: 1, state: 'patrol', alert: 0, alive: true, helmet: g.helmet,
          mesh, face: 0, squashT: 0, home: { x: g.x0, y: g.y, z: g.z0 } };
      });

      this.fish = d.fish.map((f, i) => {
        const mesh = A.fish();
        mesh.position.set(f.x, f.y, f.z);
        scene.add(mesh);
        return { x: f.x, y: f.y, z: f.z, mesh, taken: false, i };
      });

      this.hearts = d.hearts.map((h) => {
        const mesh = A.heart();
        mesh.position.set(h.x, h.y, h.z);
        scene.add(mesh);
        return { x: h.x, y: h.y, z: h.z, mesh, taken: false };
      });

      this.checkpoints = d.checkpoints.map((c) => {
        const mesh = A.checkpoint();
        mesh.position.set(c.x, c.y, c.z);
        scene.add(mesh);
        W.cyl(c.x, c.z, 0.12, c.y, c.y + 3.2, { surface: 'post' });
        return { x: c.x, y: c.y, z: c.z, mesh, active: false };
      });

      const g = d.goal;
      this.goal = { x: g.x, y: g.y, z: g.z, mesh: A.goal() };
      this.goal.mesh.position.set(g.x, g.y, g.z);
      scene.add(this.goal.mesh);
      W.cyl(g.x, g.z, 2.2, g.y, g.y + 0.6, { surface: 'stone' });
      W.cyl(g.x, g.z, 1.6, g.y, g.y + 1.2, { surface: 'stone' });
    }

    placeMover(m, t) {
      const k = m.amp * Math.sin((t / m.period) * PI * 2 + m.phase);
      const x = m.x + (m.axis === 'x' ? k : 0), y = m.y - 0.3 + (m.axis === 'y' ? k : 0), z = m.z + (m.axis === 'z' ? k : 0);
      this.world.placeDynamic(m.c, x, y, z);
    }

    // ------------------------------------------------------------------
    update(dt, inp) {
      this.lastInp = inp;
      this.stateT += dt;
      if (this.state === 'intro' && this.stateT > 1.6) { this.state = 'play'; this.stateT = 0; }
      if (this.state === 'play' && !this.hero.dead) this.time += dt;
      if (inp.jumpHit && this.state === 'play') this.hero.buffer = MOVE.buffer;
      if (inp.poundHit) this.poundReq = true;
      // caméra : quarts de tour à la touche, rotation libre au stick droit
      if (inp.camL) { this.camYawT += PI / 4; M3.Audio.play('camera'); }
      if (inp.camR) { this.camYawT -= PI / 4; M3.Audio.play('camera'); }
      if (inp.cam) this.camYawT -= inp.cam * dt * 2.4;

      this.acc = Math.min(this.acc + dt, 0.1);
      while (this.acc >= FIXED) {
        this.step(FIXED, inp);
        this.acc -= FIXED;
      }
      this.poundReq = false;
      this.frame(dt);
    }

    step(dt, inp) {
      this.t += dt;
      const t = this.t;
      for (const m of this.movers) this.placeMover(m, t);
      for (const f of this.fallers) this.stepFaller(f, dt);
      for (const s of this.spinners) s.angle += s.speed * dt;
      for (const w of this.wheels) {
        const mid = (w.x0 + w.x1) / 2, half = (w.x1 - w.x0) / 2;
        const nx = mid + half * Math.sin((t / w.period) * PI * 2 + w.phase);
        w.vx = (nx - w.x) / dt;
        w.x = nx;
      }
      this.stepHero(dt, this.state === 'play' ? inp : null);
      for (const d of this.dogs) this.stepDog(d, dt);
      this.hazards(dt);
    }

    stepHero(dt, inp) {
      const h = this.hero;
      h.inv = Math.max(0, h.inv - dt);
      if (h.dead) {
        h.deadT += dt;
        if (h.ko) { h.vy -= 30 * dt; h.y += h.vy * dt; }
        if (h.deadT > 1.3) this.respawn();
        return;
      }
      if (this.state === 'win') { h.vx = h.vz = 0; }
      const I = inp || { mx: 0, my: 0, jump: false };
      // direction voulue, relative à la caméra
      const yaw = this.camYaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      let wx = rx * I.mx - fx * I.my, wz = rz * I.mx - fz * I.my;
      if (h.pound) wx = wz = 0;
      const len = Math.hypot(wx, wz);
      const acc = h.grounded ? MOVE.accelG : MOVE.accelA;
      const k = Math.min(1, acc * dt);
      h.vx += (wx * MOVE.speed - h.vx) * k;
      h.vz += (wz * MOVE.speed - h.vz) * k;
      if (len > 0.15) h.face = angleLerp(h.face, Math.atan2(wx, wz), Math.min(1, dt * 14));

      // saut : temps de grâce au bord, saut mémorisé juste avant d'atterrir
      if (h.grounded) { h.coyote = MOVE.coyote; h.glideT = 0; } else h.coyote -= dt;
      h.buffer -= dt;
      if (h.buffer > 0 && h.coyote > 0 && !h.pound) {
        h.vy = MOVE.jump + Math.hypot(h.vx, h.vz) * 0.08;
        h.grounded = false; h.ground = null; h.coyote = 0; h.buffer = 0;
        this.heroModel.userData.squash = 0.22;
        this.parts.emit(h.x, h.y + 0.1, h.z, 6, { color: '#f4ecd8', speed: 2.5, up: 1.5, size: 0.14, life: 0.4 });
        M3.Audio.play('jump');
      }
      // attaque plongeante
      if (this.poundReq && !h.grounded && !h.pound && this.state === 'play') {
        h.pound = MOVE.poundHang;
        h.vx = h.vz = 0;
        M3.Audio.play('whoosh');
      }
      h.gliding = false;
      if (!h.grounded) {
        if (h.pound > 0) {
          h.pound -= dt;
          h.vy = 0;
          if (h.pound <= 0) { h.pound = -1; h.vy = -MOVE.pound; }
        } else if (h.pound === -1) {
          h.vy = -MOVE.pound;
        } else {
          const g = h.vy > 0 ? (I.jump ? MOVE.gUp : MOVE.gCut) : MOVE.gDown;
          h.vy -= g * dt;
          // vol plané avec la cape : on maintient le saut en descendant
          if (h.vy < 0 && I.jump && h.glideT < MOVE.glideMax) {
            h.glideT += dt;
            h.gliding = true;
            if (h.vy < -MOVE.glideFall) h.vy = damp(h.vy, -MOVE.glideFall, 14, dt);
          }
          h.vy = Math.max(h.vy, -MOVE.maxFall);
        }
      }

      const ev = M3.moveBody(this.world, h, dt);
      if (ev.landed) this.onLand(h, ev, I);
      if (ev.bonk) this.onBonk(ev.bonk);
      if (h.grounded && h.ground && h.ground.fall && h.ground.fall.state === 'idle') { h.ground.fall.state = 'shake'; h.ground.fall.t = 0.45; }
      if (h.y < MOVE.fallY) this.die(false);
    }

    onLand(h, ev, I) {
      const g = h.ground;
      if (g && g.cushion) {
        h.vy = I.jump ? MOVE.bounceHi : MOVE.bounce;
        h.grounded = false; h.ground = null; h.pound = 0; h.glideT = 0;
        g.cushion.squash = 1;
        this.heroModel.userData.squash = 0.3;
        this.parts.emit(h.x, h.y, h.z, 10, { color: ['#ff5f7e', '#ffe066'], speed: 4, up: 4, size: 0.12 });
        M3.Audio.play('bounce');
        return;
      }
      if (h.pound === -1) {
        h.pound = 0;
        this.shake = 0.35;
        this.parts.emit(h.x, h.y + 0.1, h.z, 22, { color: ['#ffffff', '#f4ecd8', '#ffe066'], speed: 7, up: 2, size: 0.18, life: 0.5 });
        M3.Audio.play('pound');
        this.heroModel.userData.squash = -0.35;
        if (g && g.gift) this.breakGift(g.gift);
        for (const d of this.dogs) {
          if (d.alive && Math.hypot(d.x - h.x, d.z - h.z) < 2.4 && Math.abs(d.y - h.y) < 1.2) this.killDog(d);
        }
        h.vy = 6;
        h.grounded = false;
        return;
      }
      this.heroModel.userData.squash = -clamp(ev.impact * 0.018, 0.05, 0.3);
      if (ev.impact > 9) {
        this.parts.emit(h.x, h.y + 0.05, h.z, 8, { color: '#f4ecd8', speed: 3, up: 1, size: 0.15, life: 0.45 });
        M3.Audio.play('land');
      }
    }

    onBonk(c) {
      if (c.gift) this.breakGift(c.gift);
      else M3.Audio.play('bonk');
    }

    breakGift(gf) {
      if (!gf.alive) return;
      gf.alive = false;
      this.world.remove(gf.c);
      gf.mesh.visible = false;
      this.parts.emit(gf.x, gf.y + 0.6, gf.z, 26, { color: [gf.mesh.children[0].material.color.getStyle(), '#ffe066', '#ffffff'], speed: 6, up: 6, size: 0.18 });
      for (let i = 0; i < 5; i++) this.spawnCoin(gf.x, gf.y + 0.8, gf.z, (i / 5) * PI * 2);
      M3.Audio.play('crate');
    }

    // médaillon qui jaillit (d'un cadeau, d'un chien)
    spawnCoin(x, y, z, a) {
      if (this.coins.length >= this.coinCap) return;
      this.coins.push({ x, y, z, alive: true, i: this.coins.length, dyn: true, vx: Math.cos(a) * 2.6, vz: Math.sin(a) * 2.6, vy: rand(8, 10.5), delay: 0.3, rest: false });
    }

    die(ko) {
      const h = this.hero;
      if (h.dead || this.state !== 'play') return;
      h.dead = true;
      h.ko = ko;
      h.deadT = 0;
      h.vy = ko ? 11 : 0;
      this.deaths++;
      M3.Audio.play('fall');
      if (this.hooks.message) this.hooks.message(ko ? 'Aïe aïe aïe…' : 'Plouf !');
    }

    respawn() {
      const h = this.hero, c = this.cp;
      Object.assign(h, { x: c.x, y: c.y + 0.05, z: c.z + 1.2, vx: 0, vy: 0, vz: 0, dead: false, ko: false, hp: 3, inv: 1.5, pound: 0, grounded: false, ground: null, face: PI + this.camYaw });
      this.focus.set(h.x, h.y, h.z);
      // les dalles qui tombent reviennent toutes
      for (const f of this.fallers) { f.state = 'idle'; f.oy = 0; f.vy = 0; f.c.solid = true; f.mesh.visible = true; }
    }

    hurt(fx, fz) {
      const h = this.hero;
      if (h.inv > 0 || h.dead || this.state !== 'play') return;
      h.hp--;
      h.inv = 1.6;
      let dx = h.x - fx, dz = h.z - fz;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      h.vx = dx * 9; h.vz = dz * 9; h.vy = 9;
      h.grounded = false; h.ground = null; h.pound = 0;
      this.shake = 0.3;
      this.parts.emit(h.x, h.y + 0.8, h.z, 12, { color: ['#ffffff', '#ffe066'], speed: 5, up: 4, size: 0.14 });
      M3.Audio.play('hurt');
      if (h.hp <= 0) this.die(true);
    }

    stepFaller(f, dt) {
      if (f.state === 'shake') {
        f.t -= dt;
        f.shx = Math.sin(this.t * 70) * 0.06;
        if (f.t <= 0) { f.state = 'fall'; f.vy = 0; f.shx = 0; }
      } else if (f.state === 'fall') {
        f.vy -= 26 * dt;
        f.oy += f.vy * dt;
        if (f.oy < -28) { f.state = 'gone'; f.t = 3; f.c.solid = false; f.mesh.visible = false; }
      } else if (f.state === 'gone') {
        f.t -= dt;
        // on attend que le joueur ne soit plus à l'emplacement pour la faire revenir
        const h = this.hero;
        const inside = Math.abs(h.x - f.x) < f.w / 2 + 0.5 && Math.abs(h.z - f.z) < f.d / 2 + 0.5 && Math.abs(h.y - f.y) < 1.6;
        if (f.t <= 0 && !inside) { f.state = 'idle'; f.oy = 0; f.vy = 0; f.c.solid = true; f.mesh.visible = true; f.appear = 0; }
      }
      f.c.fall = f;
      this.world.placeDynamic(f.c, f.x + f.shx, f.y - 0.3 + f.oy, f.z);
    }

    stepDog(d, dt) {
      if (!d.alive) { d.squashT += dt; return; }
      const h = this.hero;
      const dx = h.x - d.x, dz = h.z - d.z, dist = Math.hypot(dx, dz);
      const sees = !h.dead && this.state === 'play' && dist < 7 && Math.abs(h.y - d.y) < 2.2;
      if (sees && d.state !== 'chase') { d.state = 'chase'; d.alert = 0.45; M3.Audio.play('woof'); d.mesh.userData.alert = 1; }
      if (d.state === 'chase' && (dist > 10 || h.dead)) d.state = 'patrol';
      let tx = 0, tz = 0, sp = 0;
      if (d.state === 'chase') {
        if (d.alert > 0) { d.alert -= dt; d.face = angleLerp(d.face, Math.atan2(dx, dz), Math.min(1, dt * 10)); }
        else if (dist > 0.3) { tx = dx / dist; tz = dz / dist; sp = 4.4; }
      } else {
        const p = d.dir > 0 ? d.b : d.a;
        const px = p.x - d.x, pz = p.z - d.z, pd = Math.hypot(px, pz);
        if (pd < 0.3) d.dir = -d.dir;
        else { tx = px / pd; tz = pz / pd; sp = 2.1; }
      }
      // il ne se jette pas dans le vide
      if (sp > 0) {
        const g = this.world.groundAt(d.x + tx * 0.9, d.z + tz * 0.9, d.y + 0.5, 0.05);
        if (g.y < d.y - 0.8) { sp = 0; if (d.state === 'patrol') d.dir = -d.dir; }
      }
      d.vx = damp(d.vx, tx * sp, 10, dt);
      d.vz = damp(d.vz, tz * sp, 10, dt);
      d.vy = d.grounded ? -1 : Math.max(d.vy - 40 * dt, -30);
      M3.moveBody(this.world, d, dt);
      if (sp > 0.1) d.face = angleLerp(d.face, Math.atan2(d.vx, d.vz), Math.min(1, dt * 10));
      if (d.y < -12) d.alive = false;
    }

    killDog(d) {
      if (!d.alive) return;
      d.alive = false;
      d.squashT = 0;
      this.defeated++;
      this.parts.emit(d.x, d.y + 0.6, d.z, 18, { color: ['#ffffff', '#f6b40e', '#ffe066'], speed: 5, up: 5, size: 0.16 });
      this.spawnCoin(d.x, d.y + 1, d.z, rand(0, PI * 2));
      M3.Audio.play('stomp');
    }

    // Contacts avec les ennemis et les dangers
    hazards() {
      const h = this.hero;
      if (h.dead || this.state !== 'play') return;
      for (const d of this.dogs) {
        if (!d.alive) continue;
        const dx = h.x - d.x, dz = h.z - d.z, rr = h.r + d.r * 0.9;
        if (dx * dx + dz * dz > rr * rr) continue;
        const top = d.y + d.h;
        if (h.y > top + 0.1 || h.y + h.h < d.y + 0.1) continue;
        if (h.vy < -0.5 && h.y > top - 0.65) {
          if (d.helmet && h.pound !== -1) {
            this.hurt(d.x, d.z);
            h.vy = 10;
          } else {
            this.killDog(d);
            h.vy = this.lastInp && this.lastInp.jump ? MOVE.stompHi : MOVE.stomp;
            h.pound = 0; h.glideT = 0; h.grounded = false; h.ground = null;
            this.heroModel.userData.squash = 0.25;
          }
        } else this.hurt(d.x, d.z);
      }
      for (const s of this.spinners) {
        const by = s.y + s.barH;
        if (h.y > by + 0.5 || h.y + h.h < by - 0.45) continue;
        const cx = Math.cos(s.angle), cz = -Math.sin(s.angle);
        const t = clamp((h.x - s.x) * cx + (h.z - s.z) * cz, -s.len - 0.4, s.len + 0.4);
        const px = s.x + cx * t, pz = s.z + cz * t;
        if (Math.hypot(h.x - px, h.z - pz) < h.r + 0.5 && Math.abs(t) > 0.5) this.hurt(px, pz);
      }
      for (const w of this.wheels) {
        if (Math.abs(h.z - w.z) > 0.75 + h.r || Math.abs(h.x - w.x) > 1.05 + h.r * 0.5) continue;
        if (h.y > w.y + 2.1 || h.y + h.h < w.y) continue;
        if (h.vy < 0 && h.y > w.y + 1.5) {
          h.vy = 13; h.grounded = false; h.ground = null; h.pound = 0;
          M3.Audio.play('bounce');
        } else this.hurt(w.x, h.z + (h.z > w.z ? -1 : 1) * 0.5);
      }
    }

    win() {
      if (this.state !== 'play') return;
      this.state = 'win';
      this.stateT = 0;
      const h = this.hero;
      h.vx = h.vz = 0;
      M3.Audio.play('win');
      for (let i = 0; i < 6; i++) setTimeout(() => this.parts.emit(this.goal.x, this.goal.y + 3, this.goal.z, 40, { color: ['#ffe066', '#ff5f7e', '#7ec8ff', '#b98cff', '#ffffff'], speed: 9, up: 12, upMin: 4, size: 0.2, life: 1.6, grav: 14 }), i * 200);
      setTimeout(() => { if (this.hooks.win) this.hooks.win(this.result()); }, 3800);
    }

    result() {
      return { time: this.time, coins: this.coinsGot, coinTotal: this.coinTotal, fish: this.fishGot.filter(Boolean).length, deaths: this.deaths, defeated: this.defeated };
    }

    // ------------------------------------------------------------------
    // Ce qui se fait une fois par image : objets ramassés, animations, caméra
    frame(dt) {
      const h = this.hero, t = this.t;
      const hx = h.x, hy = h.y + 0.75, hz = h.z;
      const alive = !h.dead && this.state !== 'intro';

      // médaillons
      const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s1 = new T.Vector3(1, 1, 1), s0 = new T.Vector3(0, 0, 0), p = new T.Vector3();
      e.set(0, t * 3, 0);
      q.setFromEuler(e);
      for (const c of this.coins) {
        if (c.dyn && c.alive && !c.rest) {
          c.delay -= dt;
          c.vy -= 25 * dt;
          c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
          const g = this.world.groundAt(c.x, c.z, c.y + 0.6, 0);
          if (c.vy < 0 && c.y < g.y + 0.6) { c.y = g.y + 0.6; c.rest = true; }
          if (c.y < -20) c.alive = false;
        }
        if (c.alive && alive && (!c.dyn || c.delay <= 0)) {
          const dx = c.x - hx, dy = c.y - hy, dz = c.z - hz;
          if (dx * dx + dy * dy * 0.6 + dz * dz < 1.05) {
            c.alive = false;
            this.coinsGot++;
            this.parts.emit(c.x, c.y, c.z, 6, { color: ['#ffe066', '#ffffff'], speed: 2.5, up: 3, size: 0.1, grav: 4, life: 0.5 });
            M3.Audio.play('coin');
          }
        }
        if (c.alive) m.compose(p.set(c.x, c.y + Math.sin(t * 3 + c.x) * 0.08, c.z), q, s1);
        else m.compose(p.set(0, -100, 0), q, s0);
        this.coinMesh.setMatrixAt(c.i, m);
      }
      for (let i = this.coins.length; i < this.coinCap; i++) this.coinMesh.setMatrixAt(i, m.compose(p.set(0, -100, 0), q, s0));
      this.coinMesh.instanceMatrix.needsUpdate = true;
      this.coinMesh.visible = this.state !== 'title'; // un médaillon passerait devant la caméra de l'écran titre

      // sardines d'or, cœurs, drapeaux, arrivée
      for (const f of this.fish) {
        if (f.taken) continue;
        f.mesh.rotation.y = t * 1.6;
        f.mesh.position.y = f.y + Math.sin(t * 2) * 0.2;
        if (alive && Math.hypot(f.x - hx, f.y - hy, f.z - hz) < 1.5) {
          f.taken = true;
          f.mesh.visible = false;
          this.fishGot[f.i] = true;
          this.parts.emit(f.x, f.y, f.z, 40, { color: ['#ffe066', '#ffffff', '#ffd23a'], speed: 7, up: 7, size: 0.18, life: 1 });
          M3.Audio.play('fish');
          if (this.hooks.message) this.hooks.message('Sardine d\'or ! ' + this.fishGot.filter(Boolean).length + ' / 3');
        }
      }
      for (const ht of this.hearts) {
        if (ht.taken) continue;
        ht.mesh.rotation.y = t * 2;
        ht.mesh.position.y = ht.y + Math.sin(t * 3) * 0.15;
        if (alive && Math.hypot(ht.x - hx, ht.y - hy, ht.z - hz) < 1.3) {
          ht.taken = true;
          ht.mesh.visible = false;
          h.hp = Math.min(3, h.hp + 1);
          this.parts.emit(ht.x, ht.y, ht.z, 16, { color: ['#ff5f7e', '#ffffff'], speed: 4, up: 4, size: 0.14 });
          M3.Audio.play('heart');
        }
      }
      for (const c of this.checkpoints) {
        A.waveFlag(c.mesh.userData.flag, t + c.x);
        if (!c.active && alive && Math.abs(c.x - h.x) < 1.6 && Math.abs(c.z - h.z) < 1.6 && Math.abs(c.y - h.y) < 2.5) {
          c.active = true;
          c.mesh.userData.flag.material = G.toon('#ffd23a', { side: T.DoubleSide });
          this.cp = { x: c.x, y: c.y, z: c.z };
          h.hp = Math.max(h.hp, 3);
          this.parts.emit(c.x, c.y + 2.6, c.z, 24, { color: ['#ffe066', '#ffffff', '#b98cff'], speed: 4, up: 5, size: 0.14 });
          M3.Audio.play('checkpoint');
          if (this.hooks.message) this.hooks.message('Point de contrôle !');
        }
      }
      const gy = this.goal.mesh.userData.yarn;
      gy.rotation.y = t * 0.8;
      gy.position.y = 2.75 + Math.sin(t * 2) * 0.15;
      if (alive && this.state === 'play' && Math.hypot(this.goal.x - hx, this.goal.y + 2.75 - hy, this.goal.z - hz) < 2.3) this.win();

      // objets animés
      for (const g of this.gifts) {
        if (!g.alive) continue;
        g.mesh.rotation.y = Math.sin(t * 1.5 + g.x) * 0.12;
      }
      for (const c of this.cushions) {
        c.squash = Math.max(0, c.squash - dt * 3);
        const s = 1 - Math.sin(c.squash * PI * 2) * 0.25 * c.squash;
        c.mesh.scale.set(2 - s, s, 2 - s);
      }
      for (const mv of this.movers) mv.mesh.position.set(mv.c.cx, mv.c.cy, mv.c.cz);
      for (const f of this.fallers) {
        f.appear = Math.min(1, f.appear + dt * 3);
        f.mesh.position.set(f.c.cx, f.c.cy, f.c.cz);
        f.mesh.scale.setScalar(0.3 + 0.7 * f.appear);
      }
      for (const s of this.spinners) s.mesh.userData.arm.rotation.y = s.angle;
      for (const w of this.wheels) {
        w.mesh.position.set(w.x, w.y + 1.08, w.z);
        w.mesh.userData.roll.rotation.z = -w.x / 1.05;
        w.mesh.userData.ham.rotation.y = w.vx >= 0 ? 0 : PI;
        w.mesh.userData.ham.position.y = -0.45 + Math.abs(Math.sin(t * 16)) * 0.08;
      }
      for (const d of this.dogs) {
        const mm = d.mesh;
        if (!d.alive) {
          const k = Math.min(1, d.squashT * 6);
          mm.scale.set(1 + k * 0.5, Math.max(0.05, 1 - k), 1 + k * 0.5);
          if (d.squashT > 0.5) mm.visible = false;
        } else {
          mm.position.set(d.x, d.y, d.z);
          mm.rotation.y = d.face;
          A.animateDog(mm, Math.hypot(d.vx, d.vz), t, dt);
          mm.userData.body.position.y += d.alert > 0 ? Math.abs(Math.sin(t * 20)) * 0.15 : 0;
        }
      }

      // héros
      const hm = this.heroModel;
      hm.position.set(h.x, h.y, h.z);
      hm.rotation.y = h.face;
      hm.visible = !(h.inv > 0 && !h.dead && Math.floor(t * 14) % 2) && !(h.dead && !h.ko && h.deadT > 0.6);
      if (h.dead && h.ko) hm.rotation.z = h.deadT * 10;
      else hm.rotation.z = 0;
      A.animateHero(hm, { speed: Math.hypot(h.vx, h.vz), grounded: h.grounded, vy: h.vy, glide: h.gliding, pound: h.pound > 0, t, dt });
      if (h.grounded && Math.hypot(h.vx, h.vz) > 5 && Math.random() < dt * 12) {
        this.parts.emit(h.x, h.y + 0.05, h.z, 1, { color: '#f4ecd8', speed: 1, up: 1, size: 0.12, life: 0.4, grav: 2 });
      }
      if (h.gliding && Math.random() < dt * 20) this.parts.emit(h.x, h.y + 0.9, h.z, 1, { color: '#ffffff', speed: 0.5, up: 0.5, size: 0.06, life: 0.5, grav: -1 });

      // ombre ronde
      const gr = this.world.groundAt(h.x, h.z, h.y + 0.1, 0);
      if (gr.c && !h.dead) {
        const hgt = h.y - gr.y;
        this.blob.visible = true;
        this.blob.position.set(h.x, gr.y + 0.03, h.z);
        const s = clamp(1 - hgt * 0.05, 0.45, 1);
        this.blob.scale.set(s, 1, s);
        this.blob.material.opacity = 0.25 + s * 0.5;
      } else this.blob.visible = false;

      this.parts.update(dt);
      this.water.userData.mat.uniforms.time.value = t;
      this.clouds.rotation.y = t * 0.004;
      this.updateCamera(dt);
    }

    updateCamera(dt) {
      const h = this.hero, cam = this.camera;
      this.camYaw = angleLerp(this.camYaw, this.camYawT, 1 - Math.exp(-8 * dt));
      if (this.state === 'title') {
        // écran titre : la caméra tourne lentement autour de Moustache
        // de face, un peu en contre-plongée, qui oscille doucement
        const a = Math.PI + Math.sin(this.stateT * 0.25) * 0.55;
        cam.position.set(h.x + Math.sin(a) * 5.6, h.y + 1.7, h.z + Math.cos(a) * 5.6);
        this.look.set(h.x, h.y + 0.75, h.z);
        cam.lookAt(this.look);
        this.syncSun(h.x, h.y, h.z);
        return;
      }
      if (this.state === 'win') {
        // tour d'honneur autour de la Pelote d'Or
        const g = this.goal, a = this.camYaw + this.stateT * 0.5;
        cam.position.lerp(this.tmpV.set(g.x + Math.sin(a) * 11, g.y + 5.5, g.z + Math.cos(a) * 11), 1 - Math.exp(-3 * dt));
        this.look.lerp(this.tmpV.set((g.x + h.x) / 2, g.y + 2, (g.z + h.z) / 2), 1 - Math.exp(-4 * dt));
        cam.lookAt(this.look);
        this.syncSun(g.x, g.y, g.z);
        return;
      }
      if (!h.dead) {
        // regarde un peu devant le héros
        this.ahead.x = damp(this.ahead.x, h.vx * 0.32, 3, dt);
        this.ahead.z = damp(this.ahead.z, h.vz * 0.32, 3, dt);
        this.focus.x = h.x;
        this.focus.z = h.z;
        // en hauteur, la caméra ne suit qu'à l'atterrissage (ou si on tombe / monte beaucoup)
        if (h.grounded || h.y < this.focus.y - 0.5) this.focus.y = damp(this.focus.y, h.y, h.grounded ? 4 : 7, dt);
        else if (h.y > this.focus.y + 4) this.focus.y = damp(this.focus.y, h.y - 4, 5, dt);
      }
      const dist = 14, height = 9.4;
      const tx = this.focus.x + this.ahead.x, tz = this.focus.z + this.ahead.z, ty = this.focus.y;
      const k = 1 - Math.exp(-(this.state === 'intro' ? 2.2 : 7) * dt);
      const ky = 1 - Math.exp(-(this.state === 'intro' ? 2.2 : 4) * dt);
      // si un décor se met entre le héros et la caméra, elle se rapproche (puis repart en douceur)
      const ex = tx + Math.sin(this.camYaw) * dist, ey = ty + height, ez = tz + Math.cos(this.camYaw) * dist;
      const hit = this.state === 'intro' ? 1 : this.world.raycast(h.x, h.y + 1.2, h.z, ex, ey, ez);
      this.camPull = hit < 1 ? Math.min(this.camPull === undefined ? 1 : this.camPull, Math.max(0.2, hit - 0.06)) : damp(this.camPull === undefined ? 1 : this.camPull, 1, 1.5, dt);
      const cp = this.camPull;
      cam.position.x += (h.x + (ex - h.x) * cp - cam.position.x) * k;
      cam.position.z += (h.z + (ez - h.z) * cp - cam.position.z) * k;
      cam.position.y += (h.y + 1.2 + (ey - h.y - 1.2) * cp - cam.position.y) * ky;
      this.look.x += (tx - this.look.x) * k;
      this.look.z += (tz - this.look.z) * k;
      this.look.y += (ty + 1.4 - this.look.y) * ky;
      cam.lookAt(this.look);
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt);
        cam.position.x += rand(-1, 1) * this.shake * 0.6;
        cam.position.y += rand(-1, 1) * this.shake * 0.6;
      }
      this.syncSun(tx, ty, tz);
    }

    // Le soleil suit le joueur ; on cale sa position sur les texels de l'ombre pour éviter le scintillement
    syncSun(x, y, z) {
      const texel = 48 / 2048;
      x = Math.round(x / texel) * texel;
      z = Math.round(z / texel) * texel;
      this.sun.position.set(x + 24, y + 42, z + 18);
      this.sun.target.position.set(x, y, z);
      this.sky.position.copy(this.camera.position);
    }

    render() {
      this.renderer.render(this.scene, this.camera);
    }

    resize(w, h) {
      this.camera.aspect = w / h;
      this.camera.fov = w / h < 1 ? 58 : 42;
      this.camera.updateProjectionMatrix();
    }
  }

  M3.Game = Game;
  M3.MOVE = MOVE;
})(window.M3);
