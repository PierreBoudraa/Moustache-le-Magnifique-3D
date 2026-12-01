// Graphismes : textures peintes en canvas, blocs arrondis, fusion des géométries fixes,
// matériaux cartoon et contours, ciel, eau et nuages.
(function (M3) {
  'use strict';

  const T = THREE;
  const G = (M3.Gfx = {});
  const TEX = {};

  // ---------- Textures ----------
  function canvasTex(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }

  G.init = function (renderer) {
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    // détail discret qui casse les aplats (multiplié par la couleur des sommets)
    TEX.detail = canvasTex(256, (g, s) => {
      g.fillStyle = '#f2f2f2';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const v = 215 + Math.floor(Math.random() * 40);
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        const r = 1 + Math.random() * 3;
        g.beginPath();
        g.arc(Math.random() * s, Math.random() * s, r, 0, Math.PI * 2);
        g.fill();
      }
      // petits brins clairs
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 260; i++) {
        const x = Math.random() * s, y = Math.random() * s;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.random() * 3 - 1.5, y - 3 - Math.random() * 4);
        g.stroke();
      }
    });
    // damier doux des blocs de couleur
    TEX.tile = canvasTex(128, (g, s) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#e4e4e4';
      g.fillRect(0, 0, s / 2, s / 2);
      g.fillRect(s / 2, s / 2, s / 2, s / 2);
      g.strokeStyle = 'rgba(0,0,0,0.08)';
      g.lineWidth = 3;
      g.strokeRect(0, 0, s, s);
    });
    // planches de bois
    TEX.wood = canvasTex(128, (g, s) => {
      g.fillStyle = '#f0f0f0';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#e2e2e2' : '#f6f6f6';
        g.fillRect(0, (i * s) / 4, s, s / 4);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, (i * s) / 4, s, 3);
      }
      g.fillStyle = 'rgba(0,0,0,0.1)';
      for (let i = 0; i < 40; i++) g.fillRect(Math.random() * s, Math.random() * s, 10 + Math.random() * 30, 1.5);
    });
    for (const k in TEX) TEX[k].anisotropy = maxAniso;
    // dégradé à 3 tons des matériaux cartoon
    const grad = new Uint8Array([105, 105, 105, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
    TEX.toon = new T.DataTexture(grad, 3, 1, T.RGBAFormat);
    TEX.toon.minFilter = TEX.toon.magFilter = T.NearestFilter;
    TEX.toon.needsUpdate = true;
    G.TEX = TEX;
    G.OUTLINE = new T.MeshBasicMaterial({ color: '#1a1020', side: T.BackSide });
  };

  // ---------- Matériaux ----------
  const toonCache = new Map();
  G.toon = function (color, o) {
    o = o || {};
    const key = color + (o.e ? 'e' : '') + (o.side || '');
    if (toonCache.has(key)) return toonCache.get(key);
    // la lumière du ciel s'ajoute à celle du soleil : on assombrit la couleur de base
    // pour que les personnages gardent leurs vraies teintes au lieu de virer au pastel
    const m = o.e
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshToonMaterial({ color: new T.Color(color).multiplyScalar(0.6), gradientMap: TEX.toon, side: o.side || T.FrontSide });
    toonCache.set(key, m);
    return m;
  };

  // Contour cartoon : copie noire, un peu plus grosse, vue de l'intérieur
  G.outline = function (obj, k) {
    const list = [];
    obj.traverse((o) => { if (o.isMesh && !o.userData.noOutline && !o.userData.isOutline) list.push(o); });
    for (const m of list) {
      const o = new T.Mesh(m.geometry, G.OUTLINE);
      o.scale.setScalar(k || 1.08);
      o.userData.isOutline = true;
      o.castShadow = false;
      m.add(o);
    }
    return obj;
  };

  G.shadows = function (obj, cast, recv) {
    obj.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = !!cast; o.receiveShadow = !!recv; } });
    return obj;
  };

  // ---------- Géométries ----------
  // Pavé aux arêtes arrondies, centré à l'origine (w = x, h = y, d = z)
  G.roundedBox = function (w, h, d, bevel, corner) {
    const b = Math.min(bevel, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
    const sw = w - 2 * b, sd = d - 2 * b;
    const rc = Math.max(0.001, Math.min(corner === undefined ? b : corner, sw / 2 - 0.001, sd / 2 - 0.001));
    const s = new T.Shape();
    const x0 = -sw / 2, y0 = -sd / 2;
    s.moveTo(x0 + rc, y0);
    s.lineTo(x0 + sw - rc, y0);
    s.quadraticCurveTo(x0 + sw, y0, x0 + sw, y0 + rc);
    s.lineTo(x0 + sw, y0 + sd - rc);
    s.quadraticCurveTo(x0 + sw, y0 + sd, x0 + sw - rc, y0 + sd);
    s.lineTo(x0 + rc, y0 + sd);
    s.quadraticCurveTo(x0, y0 + sd, x0, y0 + sd - rc);
    s.lineTo(x0, y0 + rc);
    s.quadraticCurveTo(x0, y0, x0 + rc, y0);
    const depth = Math.max(0.001, h - 2 * b);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -depth / 2, 0);
    g.computeVertexNormals();
    return g.index ? g.toNonIndexed() : g;
  };

  G.cylinder = function (r, h, seg, bevel) {
    if (!bevel) return new T.CylinderGeometry(r, r, h, seg || 24).toNonIndexed();
    // cylindre au bord adouci : profil tourné
    const b = Math.min(bevel, r / 2, h / 2), pts = [];
    pts.push(new T.Vector2(0, -h / 2));
    for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push(new T.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b)); }
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); pts.push(new T.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b)); }
    pts.push(new T.Vector2(0, h / 2));
    const g = new T.LatheGeometry(pts, seg || 32);
    g.computeVertexNormals();
    return g.index ? g.toNonIndexed() : g;
  };

  // Couleur par sommet : fn(x, y, z, nx, ny, nz) -> T.Color (coordonnées dans le monde)
  G.paint = function (geo, fn) {
    const p = geo.attributes.position, n = geo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    const c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      fn(c, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    return geo;
  };

  // Coordonnées de texture prises dans le monde, selon l'orientation de chaque face
  G.worldUV = function (geo, scale) {
    const p = geo.attributes.position, n = geo.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
      else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
      else { u = p.getX(i); v = p.getY(i); }
      uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
    }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return geo;
  };

  // Lot de géométries fusionnées en un seul maillage (un appel de dessin par matériau)
  class Batch {
    constructor() { this.parts = []; }
    add(geo) { this.parts.push(geo); return geo; }
    build(material) {
      let n = 0;
      for (const g of this.parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      for (const g of this.parts) {
        const c = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3);
        nor.set(g.attributes.normal.array, o * 3);
        if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
        else col.fill(1, o * 3, (o + c) * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
        o += c;
        g.dispose();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      this.parts = [];
      const mesh = new T.Mesh(geo, material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      return mesh;
    }
  }
  G.Batch = Batch;

  G.levelMaterials = function () {
    return {
      ground: new T.MeshStandardMaterial({ vertexColors: true, map: TEX.detail, roughness: 0.92, metalness: 0 }),
      tile: new T.MeshStandardMaterial({ vertexColors: true, map: TEX.tile, roughness: 0.75, metalness: 0 }),
      wood: new T.MeshStandardMaterial({ vertexColors: true, map: TEX.wood, roughness: 0.85, metalness: 0 }),
      decor: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }),
    };
  };

  // ---------- Ciel, eau, nuages ----------
  G.sky = function () {
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color('#2f8fe6') }, mid: { value: new T.Color('#8fd3ff') }, low: { value: new T.Color('#eaf8ff') }, sun: { value: new T.Vector3(0.45, 0.55, 0.7).normalize() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sun; varying vec3 vDir;',
        'void main(){',
        '  float h = vDir.y;',
        '  vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.6, h)) : mix(mid, low, smoothstep(0.0, -0.25, h));',
        '  c = mix(c, low, smoothstep(0.12, 0.0, abs(h)) * 0.6);',
        '  float s = max(dot(normalize(vDir), sun), 0.0);',
        '  c += vec3(1.0, 0.95, 0.75) * (pow(s, 600.0) * 1.2 + pow(s, 12.0) * 0.18);',
        '  gl_FragColor = vec4(c, 1.0);',
        '}',
      ].join('\n'),
    });
    const m = new T.Mesh(new T.SphereGeometry(900, 32, 16), mat);
    m.renderOrder = -10;
    return m;
  };

  G.water = function () {
    const mat = new T.ShaderMaterial({
      transparent: false, fog: true,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { time: { value: 0 }, deep: { value: new T.Color('#2a86d6') }, light: { value: new T.Color('#7fd6ff') } }]),
      vertexShader: [
        '#include <fog_pars_vertex>',
        'varying vec2 vW;',
        'void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;',
        '#include <fog_vertex>',
        '}',
      ].join('\n'),
      fragmentShader: [
        'uniform float time; uniform vec3 deep; uniform vec3 light; varying vec2 vW;',
        '#include <fog_pars_fragment>',
        'void main(){',
        '  vec2 p = vW * 0.08;',
        '  float w = sin(p.x * 3.1 + time * 0.9) * sin(p.y * 2.7 - time * 0.7) + sin((p.x + p.y) * 5.3 + time * 1.4) * 0.5;',
        '  float lines = smoothstep(0.82, 1.0, abs(sin(w * 2.2 + time * 0.3)));',
        '  vec3 c = mix(deep, light, 0.42 + 0.12 * w);',
        '  c = mix(c, vec3(1.0), lines * 0.16);',
        '  gl_FragColor = vec4(c, 1.0);',
        '#include <fog_fragment>',
        '}',
      ].join('\n'),
      fog: true,
    });
    const m = new T.Mesh(new T.PlaneGeometry(2000, 2000, 1, 1).rotateX(-Math.PI / 2), mat);
    m.userData.mat = mat;
    return m;
  };

  // Nuages en boules, posés tout autour du niveau
  G.clouds = function (center) {
    const g = new T.Group();
    const mat = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#bcd7ee', emissiveIntensity: 0.55 });
    const sph = new T.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 26; i++) {
      const c = new T.Group();
      const n = 4 + Math.floor(M3.hash(i) * 4);
      for (let k = 0; k < n; k++) {
        const m = new T.Mesh(sph, mat);
        const s = 5 + M3.hash(i * 7 + k) * 6;
        m.scale.set(s * 1.3, s * 0.85, s);
        m.position.set((k - n / 2) * 6 + M3.hash(k + i) * 3, M3.hash(k * 3 + i) * 3, M3.hash(k * 5 + i) * 4);
        c.add(m);
      }
      const a = (i / 26) * Math.PI * 2, d = 170 + M3.hash(i + 40) * 120;
      c.position.set(center.x + Math.cos(a) * d, 15 + M3.hash(i + 11) * 45, center.z + Math.sin(a) * d);
      c.rotation.y = -a;
      g.add(c);
    }
    return g;
  };
})(window.M3);
