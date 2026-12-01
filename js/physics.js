// Collisions : monde de boîtes (AABB) et de cylindres verticaux, rangés dans une grille spatiale.
// Le joueur et les ennemis sont des cylindres verticaux. On résout d'abord le déplacement
// horizontal (on pousse hors des murs), puis le vertical (atterrissage, plafond), avec montée
// des petites marches, accroche au sol et transport par les plateformes mobiles.
(function (M3) {
  'use strict';

  const { clamp } = M3;
  let nextId = 1;

  class World {
    constructor(cell) {
      this.cell = cell || 4;
      this.grid = new Map();
      this.statics = [];
      this.dynamics = [];
      this.stamp = 0;
      this.tmp = [];
    }

    key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }

    insert(c) {
      const s = this.cell;
      for (let ix = Math.floor(c.minX / s); ix <= Math.floor(c.maxX / s); ix++) {
        for (let iz = Math.floor(c.minZ / s); iz <= Math.floor(c.maxZ / s); iz++) {
          const k = this.key(ix, iz);
          let list = this.grid.get(k);
          if (!list) this.grid.set(k, (list = []));
          list.push(c);
        }
      }
    }

    // Boîte fixe : coordonnées min / max
    box(x0, y0, z0, x1, y1, z1, props) {
      const c = Object.assign({ id: nextId++, shape: 'box', minX: Math.min(x0, x1), minY: Math.min(y0, y1), minZ: Math.min(z0, z1),
        maxX: Math.max(x0, x1), maxY: Math.max(y0, y1), maxZ: Math.max(z0, z1), solid: true, mark: 0 }, props || {});
      this.statics.push(c);
      this.insert(c);
      return c;
    }

    // Cylindre vertical fixe (plateformes rondes, troncs, piliers)
    cyl(x, z, r, y0, y1, props) {
      const c = Object.assign({ id: nextId++, shape: 'cyl', x, z, r, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r,
        minY: y0, maxY: y1, solid: true, mark: 0 }, props || {});
      this.statics.push(c);
      this.insert(c);
      return c;
    }

    // Boîte mobile : on la déplace avec moveDynamic, son déplacement (dx, dy, dz) entraîne ce qui est posé dessus
    dynamic(hx, hy, hz, props) {
      const c = Object.assign({ id: nextId++, shape: 'box', dynamic: true, hx, hy, hz, cx: 0, cy: 0, cz: 0, dx: 0, dy: 0, dz: 0,
        minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0, solid: true, mark: 0 }, props || {});
      this.dynamics.push(c);
      return c;
    }

    placeDynamic(c, x, y, z) {
      c.dx = x - c.cx; c.dy = y - c.cy; c.dz = z - c.cz;
      c.cx = x; c.cy = y; c.cz = z;
      c.minX = x - c.hx; c.maxX = x + c.hx;
      c.minY = y - c.hy; c.maxY = y + c.hy;
      c.minZ = z - c.hz; c.maxZ = z + c.hz;
    }

    remove(c) { c.solid = false; }

    // Colliders proches d'une zone XZ (fixes via la grille, mobiles en entier : ils sont peu nombreux)
    query(x0, z0, x1, z1) {
      const out = this.tmp;
      out.length = 0;
      const s = this.cell, st = ++this.stamp;
      for (let ix = Math.floor(x0 / s); ix <= Math.floor(x1 / s); ix++) {
        for (let iz = Math.floor(z0 / s); iz <= Math.floor(z1 / s); iz++) {
          const list = this.grid.get(this.key(ix, iz));
          if (!list) continue;
          for (const c of list) if (c.mark !== st && c.solid) { c.mark = st; out.push(c); }
        }
      }
      for (const c of this.dynamics) {
        if (c.solid && c.maxX >= x0 && c.minX <= x1 && c.maxZ >= z0 && c.minZ <= z1) out.push(c);
      }
      return out;
    }

    // Premier obstacle fixe sur un segment (fraction 0..1, ou 1 si rien) : sert à la caméra
    raycast(ax, ay, az, bx, by, bz) {
      const list = this.query(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      let best = 1;
      for (const c of list) {
        if (c.dynamic || c.ghost || c.noCam) continue;
        // test des plans (les cylindres sont traités comme leur boîte englobante)
        let t0 = 0, t1 = best;
        const slab = (o, d, mn, mx) => {
          if (Math.abs(d) < 1e-9) return o >= mn && o <= mx;
          let a = (mn - o) / d, b = (mx - o) / d;
          if (a > b) { const s = a; a = b; b = s; }
          if (a > t0) t0 = a;
          if (b < t1) t1 = b;
          return t0 <= t1;
        };
        if (slab(ax, dx, c.minX, c.maxX) && slab(ay, dy, c.minY, c.maxY) && slab(az, dz, c.minZ, c.maxZ) && t0 < best) best = t0;
      }
      return best;
    }

    // Plus haut sol sous un point (ombre portée, bord des plateformes pour les ennemis)
    groundAt(x, z, yFrom, r) {
      r = r || 0;
      let best = -Infinity, hit = null;
      for (const c of this.query(x - r, z - r, x + r, z + r)) {
        if (c.maxY > yFrom + 0.05 || !overlapXZ(c, x, z, r)) continue;
        if (c.maxY > best) { best = c.maxY; hit = c; }
      }
      return { y: best, c: hit };
    }
  }

  // Le cercle (x, z, r) touche-t-il le collider en vue de dessus ?
  function overlapXZ(c, x, z, r) {
    if (c.shape === 'cyl') {
      const dx = x - c.x, dz = z - c.z, rr = r + c.r;
      return dx * dx + dz * dz < rr * rr;
    }
    const nx = clamp(x, c.minX, c.maxX), nz = clamp(z, c.minZ, c.maxZ);
    const dx = x - nx, dz = z - nz;
    return dx * dx + dz * dz < r * r || (r === 0 && x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ);
  }

  // Vecteur pour sortir le cercle du collider (null s'il n'y a pas contact)
  function pushOutXZ(c, x, z, r, out) {
    if (c.shape === 'cyl') {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), rr = r + c.r;
      if (d >= rr) return false;
      const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
      out.x = nx * (rr - d); out.z = nz * (rr - d); out.nx = nx; out.nz = nz;
      return true;
    }
    const cx = clamp(x, c.minX, c.maxX), cz = clamp(z, c.minZ, c.maxZ);
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    if (d2 > 1e-10) {
      const d = Math.sqrt(d2);
      out.nx = dx / d; out.nz = dz / d;
      out.x = out.nx * (r - d); out.z = out.nz * (r - d);
      return true;
    }
    // centre à l'intérieur de la boîte : on sort par le côté le plus proche
    const l = x - c.minX, rt = c.maxX - x, f = z - c.minZ, bk = c.maxZ - z, m = Math.min(l, rt, f, bk);
    out.x = out.z = out.nx = out.nz = 0;
    if (m === l) { out.x = -(l + r); out.nx = -1; }
    else if (m === rt) { out.x = rt + r; out.nx = 1; }
    else if (m === f) { out.z = -(f + r); out.nz = -1; }
    else { out.z = bk + r; out.nz = 1; }
    return true;
  }

  const P = { x: 0, z: 0, nx: 0, nz: 0 };

  // Déplace un corps cylindrique (pieds en b.y) pendant dt. Renvoie ce qui s'est passé.
  function moveBody(world, b, dt) {
    const ev = b.ev || (b.ev = {});
    ev.landed = false; ev.bonk = null; ev.wall = false; ev.impact = 0;
    const wasGrounded = b.grounded;

    // 1. emporté par la plateforme sur laquelle on se tient
    if (b.grounded && b.ground && b.ground.dynamic && b.ground.solid) {
      b.x += b.ground.dx; b.y += b.ground.dy; b.z += b.ground.dz;
    }

    // 2. horizontal
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    const m = b.r + 0.6;
    let list = world.query(b.x - m, b.z - m, b.x + m, b.z + m);
    for (let pass = 0; pass < 2; pass++) {
      for (const c of list) {
        // ce qu'on peut enjamber est laissé à la passe verticale
        if (c.maxY <= b.y + b.step || c.minY >= b.y + b.h || c.ghost) continue;
        if (!pushOutXZ(c, b.x, b.z, b.r, P)) continue;
        b.x += P.x; b.z += P.z;
        const vn = b.vx * P.nx + b.vz * P.nz;
        if (vn < 0) { b.vx -= vn * P.nx; b.vz -= vn * P.nz; }
        ev.wall = true;
      }
    }

    // 3. vertical
    const prevY = b.y;
    b.y += b.vy * dt;
    list = world.query(b.x - b.r, b.z - b.r, b.x + b.r, b.z + b.r);
    const rIn = b.r * 0.9; // un peu moins large : on ne s'accroche pas aux arêtes
    if (b.vy <= 0) {
      const up = wasGrounded ? b.step : 0.02;
      const down = wasGrounded ? b.snap : 0;
      let best = -Infinity, hit = null;
      for (const c of list) {
        if (c.ghost) continue;
        const top = c.maxY;
        if (top > prevY + up || top < b.y - down || !overlapXZ(c, b.x, b.z, rIn)) continue;
        if (top > best) { best = top; hit = c; }
      }
      if (hit) {
        ev.impact = -b.vy;
        b.y = best;
        b.vy = 0;
        b.grounded = true;
        b.ground = hit;
        if (!wasGrounded) ev.landed = true;
      } else {
        b.grounded = false;
        b.ground = null;
      }
    } else {
      b.grounded = false;
      b.ground = null;
      for (const c of list) {
        if (c.ghost) continue;
        const bottom = c.minY;
        if (bottom < prevY + b.h - 0.02 || bottom > b.y + b.h || !overlapXZ(c, b.x, b.z, rIn)) continue;
        b.y = bottom - b.h;
        b.vy = 0;
        ev.bonk = c;
        break;
      }
    }
    return ev;
  }

  M3.World = World;
  M3.moveBody = moveBody;
  M3.overlapXZ = overlapXZ;

  // Distance entre un point et un segment en vue de dessus (barres tournantes)
  M3.distSegXZ = function (px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
    const t = clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1);
    return Math.hypot(px - ax - vx * t, pz - az - vz * t);
  };
})(window.M3);
