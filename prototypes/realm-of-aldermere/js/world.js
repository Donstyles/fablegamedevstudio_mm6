// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// The valley, the town and the mine: geometry, light, collision, and the screen filter.
'use strict';

const wrng = makeRng(4242); // the world's own stream: the same valley every game
const NT = makeNoise(101, 256), NT2 = makeNoise(202, 256), NT3 = makeNoise(303, 256);
const WATER_Y = -1.4, WORLD_R = 172, EYE = 1.72;
const ROADS = [
  [[0, 34], [0, -20], [40, -60], [82, -88], [96, -97]],
  [[0, -20], [-35, -14], [-62, -10], [-88, -10], [-106, -20], [-124, -32]],
];
const riverX = z => -72 + 9 * Math.sin(z * 0.035);
const BRIDGE = { z: -10, x: riverX(-10), half: 13, w: 2.8, y: 0.55 };
const MINE_DOOR = { x: 96, z: -104 };
const OGRE_CAMP = { x: -130, z: -36 }, GOBLIN_CAMP = { x: 82, z: -78 }, WOLF_WOOD = { x: -22, z: -104 };

function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
function distRoad(x, z) {
  let d = 1e9;
  for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) d = Math.min(d, distSeg(x, z, r[i], r[i + 1]));
  return d;
}
function terrainH(x, z) {
  let h = (fbm(NT, x * 0.011 + 40, z * 0.011 + 40, 4) - 0.5) * 24 + (fbm(NT2, x * 0.06 + 10, z * 0.06 + 10, 3) - 0.5) * 2.2;
  h *= 0.18 + 0.82 * smooth(2, 20, distRoad(x, z));
  const dt = Math.hypot(Math.max(Math.abs(x) - 39, 0), Math.max(Math.abs(z - 62) - 35, 0));
  h *= smooth(0, 16, dt);
  h = Math.max(h, -0.5);
  h = lerp(-3.4, h, smooth(4, 14, Math.abs(x - riverX(z))));
  h += smooth(150, 180, Math.max(Math.abs(x), Math.abs(z))) * 28;
  return h;
}
const onBridge = (x, z) => Math.abs(z - BRIDGE.z) < BRIDGE.w && Math.abs(x - BRIDGE.x) < BRIDGE.half;

// ---- The mine: a grid of 4 m cells, far from the valley ---------------------------------------
const MINE = [
  '######################',
  '#E..T#g.....a#.s...k.#',
  '#....#...g...#T......#',
  '#.g..+..h....+...s...#',
  '#..g.#.g...a.#.s....k#',
  '#T...#...g.cT#....s..#',
  '######T......####+####',
  '     #########  #.#   ',
  '   ##############.####',
  '   #T....k....a......#',
  '   #...........B.....#',
  '   #..k.....k......C.#',
  '   #T.........a.....T#',
  '   ###################',
];
const CELL = 4, MINE_X = 1000, MINE_Z = 1000, MINE_H = 5;
const mineCell = (i, j) => (MINE[j] && MINE[j][i]) || '#';
const mineSolid = (x, z) => { const c = mineCell(Math.floor((x - MINE_X) / CELL), Math.floor((z - MINE_Z) / CELL)); return c === '#' || c === ' '; };
const cellPos = (i, j) => ({ x: MINE_X + i * CELL + 2, z: MINE_Z + j * CELL + 2 });
function mineSight(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d);
  for (let i = 1; i < n; i++) if (mineSolid(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false;
  return true;
}
function groundH(area, x, z) { return area === 'mine' ? 0 : onBridge(x, z) ? BRIDGE.y : terrainH(x, z); }

// ---- Collision ---------------------------------------------------------------------------------
const COL = { boxes: [], hash: new Map() };
function addBox(x0, x1, z0, z1) { COL.boxes.push({ x0, x1, z0, z1 }); }
function addCircle(x, z, r) {
  for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) {
    const k = i + ',' + j; if (!COL.hash.has(k)) COL.hash.set(k, []); COL.hash.get(k).push({ x, z, r });
  }
}
function walkable(x, z) { return onBridge(x, z) || terrainH(x, z) > WATER_Y - 0.55; }
function pointBlocked(area, x, y, z) { // for arrows and spells
  if (area === 'mine') return mineSolid(x, z) || y < 0 || y > MINE_H;
  if (y < groundH(area, x, z)) return true;
  for (const b of COL.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < 7) return true;
  return false;
}
function moveCircle(area, p, nx, nz, r) { // slides p toward (nx, nz), stopping at walls and water
  if (area === 'mine') {
    const free = (x, z) => !(mineSolid(x - r, z - r) || mineSolid(x + r, z - r) || mineSolid(x - r, z + r) || mineSolid(x + r, z + r));
    if (free(nx, p.z)) p.x = nx; if (free(p.x, nz)) p.z = nz; return;
  }
  nx = clamp(nx, -WORLD_R, WORLD_R); nz = clamp(nz, -WORLD_R, WORLD_R);
  if (!walkable(nx, nz)) { if (walkable(nx, p.z)) nz = p.z; else if (walkable(p.x, nz)) nx = p.x; else { nx = p.x; nz = p.z; } }
  for (let pass = 0; pass < 2; pass++) {
    for (const b of COL.boxes) {
      const cx = clamp(nx, b.x0, b.x1), cz = clamp(nz, b.z0, b.z1), dx = nx - cx, dz = nz - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = cx + dx / d * r; nz = cz + dz / d * r; }
        else { // inside: leave by the nearest face
          const l = nx - b.x0, rr = b.x1 - nx, t = nz - b.z0, bt = b.z1 - nz, m = Math.min(l, rr, t, bt);
          if (m === l) nx = b.x0 - r; else if (m === rr) nx = b.x1 + r; else if (m === t) nz = b.z0 - r; else nz = b.z1 + r;
        }
      }
    }
    const cs = COL.hash.get(Math.floor(nx / 8) + ',' + Math.floor(nz / 8));
    if (cs) for (const c of cs) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m && d > 1e-6) { nx = c.x + dx / d * m; nz = c.z + dz / d * m; } }
  }
  p.x = nx; p.z = nz;
}

// ---- A small geometry builder: quads, boxes and prisms gathered per material ------------------
class GB {
  constructor() { this.p = []; this.uv = []; }
  tri(a, b, c, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.uv.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, us = 1, vs = 1) { this.tri(a, b, c, [0, 0], [us, 0], [us, vs]); this.tri(a, c, d, [0, 0], [us, vs], [0, vs]); }
  box(cx, cy, cz, sx, sy, sz, fit = false, k = 0.25) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const u = (a, b) => fit ? [1, 1] : [Math.max(a * k, 0.05), Math.max(b * k, 0.05)];
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], ...u(sz, sy));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], ...u(sz, sy));
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], ...u(sx, sy));
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], ...u(sx, sy));
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ...u(sx, sz));
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], ...u(sx, sz));
  }
  prism(cx, y0, cz, r, h, n, rTop = r, a0 = 0, k = 0.25) { // an upright n-sided column or cone
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 6.2832 / n, b = a0 + (i + 1) * 6.2832 / n, w = 6.2832 * r / n;
      const p0 = [cx + Math.cos(a) * r, y0, cz + Math.sin(a) * r], p1 = [cx + Math.cos(b) * r, y0, cz + Math.sin(b) * r];
      const p2 = [cx + Math.cos(b) * rTop, y0 + h, cz + Math.sin(b) * rTop], p3 = [cx + Math.cos(a) * rTop, y0 + h, cz + Math.sin(a) * rTop];
      this.quad(p1, p0, p3, p2, Math.max(w * k, 0.1), Math.max(h * k, 0.1));
      if (rTop > 0.01) this.tri([cx, y0 + h, cz], p2, p3, [0.5, 0.5], [1, 0], [0, 0]);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals(); return g;
  }
}

const R = {}; // the renderer and everything it draws
const MAT = {};
const SPOTS = [];  // places to press E: { area, x, z, r, label, act }
const FLAMES = []; // fires that burn: { area, x, y, z, size }
const CHESTS = []; // { area, x, z, id, lid }
const LAMPS = [];
function lam(key, opts = {}) { return new THREE.MeshLambertMaterial(Object.assign({ map: TEX[key] }, opts)); }

function initWorld() {
  buildTextures();
  R.renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: 'high-performance' });
  R.renderer.setPixelRatio(CHEAP ? 0.5 : 1);
  R.renderer.shadowMap.enabled = !CHEAP; R.renderer.shadowMap.type = THREE.PCFShadowMap;
  R.scene = new THREE.Scene();
  R.camera = new THREE.PerspectiveCamera(tune.fov, W / H, 0.12, 600); R.camera.rotation.order = 'YXZ';
  R.scene.add(R.camera);
  R.valley = new THREE.Group(); R.mine = new THREE.Group(); R.scene.add(R.valley, R.mine);
  R.dyn = { valley: new THREE.Group(), mine: new THREE.Group() }; R.scene.add(R.dyn.valley, R.dyn.mine);
  for (const k of ['timber', 'brick', 'glass', 'stone', 'plaster', 'wood', 'darkwood', 'roof', 'slate', 'thatch', 'cobble', 'dirt', 'rock', 'cave', 'cavefloor', 'iron', 'straw', 'clothRed', 'clothBlue', 'clothTan', 'clothGreen', 'clothGold', 'clothWhite', 'clothPurple', 'bone', 'leather', 'door', 'window'])
    MAT[k] = lam(k, { side: (k === 'roof' || k === 'slate' || k === 'thatch' || k.startsWith('cloth')) ? THREE.DoubleSide : THREE.FrontSide });
  MAT.window.emissive = new THREE.Color(0x182840); MAT.glass.emissive = new THREE.Color(0x505050); MAT.glass.emissiveMap = TEX.glass;

  // light
  R.hemi = new THREE.HemisphereLight(0xd4e0f0, 0x5a6a3a, 1.3); R.scene.add(R.hemi);
  R.sun = new THREE.DirectionalLight(0xfff4e0, 2.6); R.sun.castShadow = true;
  R.sun.shadow.mapSize.set(2048, 2048); const sc = R.sun.shadow.camera; sc.left = sc.bottom = -60; sc.right = sc.top = 60; sc.near = 10; sc.far = 320;
  R.sun.shadow.bias = -0.0006; R.sun.shadow.normalBias = 0.35;
  R.scene.add(R.sun, R.sun.target);
  R.lantern = new THREE.PointLight(0xffc48a, 0, 20, 1.5); R.camera.add(R.lantern);
  R.torchLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff9440, 0, 26, 1.6); R.scene.add(l); R.torchLights.push(l); }
  R.fxLights = []; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 24, 1.6); l.userData.t = 0; R.scene.add(l); R.fxLights.push(l); }
  R.fogValley = new THREE.Fog(0x8fa8de, 60, tune.view_distance); R.fogMine = new THREE.Fog(0x080604, 3, 52);

  buildSky(); buildValley(); buildTown(); buildWilds(); buildMine(); buildPost();
  window.onGameFit = (w, h) => { R.renderer.setSize(w, h, false); R.viewW = w; R.viewH = h; };
}

function buildSky() { // a deep blue with broad cream clouds, drawn coarse so the texels show
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), img = g.createImageData(256, 128), d = img.data;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const v = y / 127, sky = mix3([22, 44, 150], [143, 168, 222], Math.pow(Math.min(v * 2, 1), 2.2));
    const f = (xx) => fbm(NT, xx / 256 * 9, y / 128 * 15 + 7, 5), k = x / 255, n = f(x) * (1 - k) + f(x - 256) * k; // blended so the seam closes
    const cl = smooth(0.5, 0.6, n) * smooth(0.5, 0.1, Math.abs(v - 0.37) * 2.3);
    const cloud = mix3([176, 170, 196], [255, 248, 222], smooth(0.52, 0.7, n));
    const col = mix3(sky, cloud, cl), i = (y * 256 + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let t;
  if (IMG.tex.sky) { // a photographed sky: mirrored twice round the dome, its foot on the horizon
    t = new THREE.CanvasTexture(imgCanvas(IMG.tex.sky)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 2); t.offset.y = -1;
  } else { t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; }
  R.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  R.sky.renderOrder = -10; R.scene.add(R.sky);
  R.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xfff6d0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  R.sunDisc.scale.set(90, 90, 1); R.scene.add(R.sunDisc);
}

function meshOf(gb, mat, group, shadow = true) {
  const m = new THREE.Mesh(gb.build(), mat); m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m;
}

function buildValley() {
  // the ground
  const seg = 150, size = 372, g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z); pos.setY(i, h);
    uv.setXY(i, x / 6, z / 6);
    const n = fbm(NT3, x * 0.03, z * 0.03, 3), wet = smooth(-0.4, -2.2, h), high = smooth(8, 22, h);
    let c = mix3([0.8, 0.9, 0.78], [1.15, 1.12, 0.9], n);
    c = mix3(c, [0.62, 0.56, 0.46], wet); c = mix3(c, [0.86, 0.84, 0.86], high);
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, lam('grass', { vertexColors: true })); ground.receiveShadow = true; R.valley.add(ground);
  // bare earth over the grass: on slopes, river banks, around the town and the roads, and in worn patches
  const dg = g.clone(), dc = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i), sl = Math.hypot(terrainH(x + 1.5, z) - terrainH(x - 1.5, z), terrainH(x, z + 1.5) - terrainH(x, z - 1.5)) / 3;
    const dt = Math.hypot(Math.max(Math.abs(x) - 39, 0), Math.max(Math.abs(z - 62) - 33, 0));
    let w = Math.max(smooth(0.3, 0.55, sl), smooth(0.2, -1.1, h) * 0.95, smooth(9, 3.5, distRoad(x, z)) * 0.9, smooth(13, 3, dt), smooth(0.57, 0.64, fbm(NT2, x * 0.022 + 3, z * 0.022 + 9, 3)));
    w *= smooth(0.3, 0.5, fbm(NT3, x * 0.09, z * 0.09, 2) + w * 0.5);
    const sh = 0.86 + fbm(NT3, x * 0.05 + 20, z * 0.05, 2) * 0.3; dc[i * 4] = sh; dc[i * 4 + 1] = sh; dc[i * 4 + 2] = sh; dc[i * 4 + 3] = w;
  }
  dg.setAttribute('color', new THREE.BufferAttribute(dc, 4));
  const earth = new THREE.Mesh(dg, lam('dirt', { vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); earth.receiveShadow = true; earth.renderOrder = -1; R.valley.add(earth);

  // roads draped on the ground
  const road = new GB();
  for (const r of ROADS) {
    let run = 0, prev = null;
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 2.5), px = -(b[1] - a[1]) / len * 2.3, pz = (b[0] - a[0]) / len * 2.3;
      for (let s = 0; s <= n; s++) {
        const x = lerp(a[0], b[0], s / n), z = lerp(a[1], b[1], s / n);
        const y = l => (onBridge(x, z) ? -50 : terrainH(x + px * l, z + pz * l)) + 0.09;
        const cur = { l: [x - px, y(-1), z - pz], r: [x + px, y(1), z + pz], v: run / 4 };
        if (prev) { road.tri(prev.l, cur.l, cur.r, [0, prev.v], [0, cur.v], [1, cur.v]); road.tri(prev.l, cur.r, prev.r, [0, prev.v], [1, cur.v], [1, prev.v]); }
        prev = cur; run += len / n;
      }
    }
  }
  const roadMesh = meshOf(road, lam('dirt', { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), R.valley, false);
  roadMesh.receiveShadow = true;

  // the river
  const wg = new GB(); let pv = null;
  for (let z = -186; z <= 186; z += 6) { const x = riverX(z), cur = { l: [x - 17, WATER_Y, z], r: [x + 17, WATER_Y, z], v: z / 8 }; if (pv) { wg.tri(pv.l, cur.l, cur.r, [0, pv.v], [0, cur.v], [4, cur.v]); wg.tri(pv.l, cur.r, pv.r, [0, pv.v], [4, cur.v], [4, pv.v]); } pv = cur; }
  R.water = new THREE.Mesh(wg.build(), lam('water', { transparent: true, opacity: 0.84, side: THREE.DoubleSide })); R.valley.add(R.water);

  // the bridge
  const wood = new GB(), stone = new GB(), B = BRIDGE;
  wood.box(B.x, B.y - 0.15, B.z, B.half * 2 + 2, 0.3, B.w * 2);
  for (let i = -3; i <= 3; i++) { stone.box(B.x + i * 4, B.y - 2.2, B.z - B.w, 0.7, 4.2, 0.7); stone.box(B.x + i * 4, B.y - 2.2, B.z + B.w, 0.7, 4.2, 0.7); wood.box(B.x + i * 4, B.y + 0.6, B.z - B.w, 0.25, 1.2, 0.25); wood.box(B.x + i * 4, B.y + 0.6, B.z + B.w, 0.25, 1.2, 0.25); }
  wood.box(B.x, B.y + 1.15, B.z - B.w, B.half * 2, 0.16, 0.2); wood.box(B.x, B.y + 1.15, B.z + B.w, B.half * 2, 0.16, 0.2);
  addBox(B.x - B.half, B.x + B.half, B.z - B.w - 0.5, B.z - B.w - 0.1); addBox(B.x - B.half, B.x + B.half, B.z + B.w + 0.1, B.z + B.w + 0.5);
  meshOf(wood, MAT.wood, R.valley); meshOf(stone, MAT.stone, R.valley);

  // trees, rocks, grass: many small things
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 520; i++) {
    const x = (wrng() * 2 - 1) * 168, z = (wrng() * 2 - 1) * 168, forest = fbm(NT3, x * 0.018 + 5, z * 0.018 + 5, 3);
    if (forest < 0.5 && wrng() > 0.12) continue;
    if (distRoad(x, z) < 6 || Math.abs(x - riverX(z)) < 15) continue;
    if (Math.abs(x) < 46 && Math.abs(z - 62) < 42) continue;
    if (Math.hypot(x - 96, z + 118) < 26 || Math.hypot(x - OGRE_CAMP.x, z - OGRE_CAMP.z) < 16 || Math.hypot(x - GOBLIN_CAMP.x, z - GOBLIN_CAMP.z) < 13 || Math.hypot(x - 62, z - 26) < 20 || Math.hypot(x - 46, z + 8) < 10) continue;
    trees.push({ x, z, y: terrainH(x, z), s: 0.8 + wrng() * 0.9, pine: z < -40 ? wrng() < 0.7 : wrng() < 0.15, a: wrng() * 6.28 });
    addCircle(x, z, 0.55);
  }
  // trees stand as crossed photo cut-outs, the way the engines of the day did it
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  const grove = (key, list, tall) => {
    if (!list.length) return; const im = new THREE.InstancedMesh(cutoutGeo(key), cutoutMat(key), list.length); im.customDepthMaterial = cutoutMat(key).userData.depth;
    list.forEach((t, i) => { const h = tall * t.s; E.set(0, t.a, 0); Q.setFromEuler(E); M.compose(P.set(t.x, t.y - 0.3, t.z), Q, S.set(h, h, h)); im.setMatrixAt(i, M); im.setColorAt(i, C.setScalar(0.82 + wrng() * 0.3)); });
    im.castShadow = true; R.valley.add(im);
  };
  const leafy = trees.filter(t => !t.pine);
  grove('oak', leafy.filter((t, i) => i % 2 === 0), 8); grove('oak2', leafy.filter((t, i) => i % 2 === 1), 8.6); grove('pine', trees.filter(t => t.pine), 10);

  const rockG = new THREE.IcosahedronGeometry(1, 0), rocks = new THREE.InstancedMesh(rockG, lam('rock', { flatShading: true }), 190);
  for (let i = 0; i < 190; i++) {
    let x, z, tries = 0; do { x = (wrng() * 2 - 1) * 166; z = (wrng() * 2 - 1) * 166; } while (++tries < 20 && (distRoad(x, z) < 4 || (Math.abs(x) < 42 && Math.abs(z - 62) < 38)));
    const s = 0.4 + wrng() * wrng() * 2.6; E.set(wrng() * 3, wrng() * 3, wrng() * 3); Q.setFromEuler(E);
    M.compose(P.set(x, terrainH(x, z) + s * 0.2, z), Q, S.set(s * 1.3, s * 0.8, s)); rocks.setMatrixAt(i, M); rocks.setColorAt(i, C.setScalar(0.8 + wrng() * 0.4));
    if (s > 1.1 && walkable(x, z)) addCircle(x, z, s * 0.9);
  }
  rocks.castShadow = rocks.receiveShadow = true; R.valley.add(rocks);

  const tg = new GB();
  tg.quad([-0.7, 0, 0], [0.7, 0, 0], [0.7, 1, 0], [-0.7, 1, 0]); tg.quad([0, 0, -0.7], [0, 0, 0.7], [0, 1, 0.7], [0, 1, -0.7]);
  const tuftG = tg.build(); const nn = tuftG.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
  const mk = (tex, count, flowerBias) => {
    const im = new THREE.InstancedMesh(tuftG, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }), count); let n = 0;
    for (let i = 0; i < count * 4 && n < count; i++) {
      const x = (wrng() * 2 - 1) * 150, z = (wrng() * 2 - 1) * 150, h = terrainH(x, z);
      if (h < -0.4 || distRoad(x, z) < 2.6 || (Math.abs(x) < 38 && Math.abs(z - 62) < 33) || (flowerBias && fbm(NT2, x * 0.05, z * 0.05, 2) < 0.52)) continue;
      const s = 0.6 + wrng() * 0.8; E.set(0, wrng() * 3, 0); Q.setFromEuler(E);
      M.compose(P.set(x, h - 0.05, z), Q, S.set(s, s, s)); im.setMatrixAt(n, M); im.setColorAt(n++, C.setRGB(0.8 + wrng() * 0.4, 0.9 + wrng() * 0.3, 0.7 + wrng() * 0.3));
    }
    im.count = n; im.receiveShadow = true; R.valley.add(im);
  };
  mk(TEX.tuft, CHEAP ? 1500 : 7000, false); mk(TEX.flower, CHEAP ? 300 : 1400, true);
}

function house(G, o) {
  const { x, z, w, d, h } = o, wall = G[o.wall || 'timber'], roof = G[o.roof || 'roof'], wk = o.wall ? 0.25 : 0.4;
  G.stone.box(x, 0.4, z, w + 0.3, 1.2, d + 0.3);
  wall.box(x, h / 2 + 0.5, z, w, h - 1, d, false, wk);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.darkwood.box(x + sx * w / 2, h / 2, z + sz * d / 2, 0.36, h, 0.36);
  for (const yy of [h - 0.15, h * 0.52]) { G.darkwood.box(x, yy, z - d / 2 - 0.03, w, 0.26, 0.14); G.darkwood.box(x, yy, z + d / 2 + 0.03, w, 0.26, 0.14); G.darkwood.box(x - w / 2 - 0.03, yy, z, 0.14, 0.26, d); G.darkwood.box(x + w / 2 + 0.03, yy, z, 0.14, 0.26, d); }
  const ov = 0.8, alongX = w >= d, rh = Math.min(w, d) * 0.55, hr = h + rh;
  if (alongX) {
    roof.quad([x - w / 2 - ov, h - 0.3, z - d / 2 - ov], [x + w / 2 + ov, h - 0.3, z - d / 2 - ov], [x + w / 2 + ov, hr, z], [x - w / 2 - ov, hr, z], w / 3, d / 4);
    roof.quad([x + w / 2 + ov, h - 0.3, z + d / 2 + ov], [x - w / 2 - ov, h - 0.3, z + d / 2 + ov], [x - w / 2 - ov, hr, z], [x + w / 2 + ov, hr, z], w / 3, d / 4);
    for (const s of [-1, 1]) { wall.tri([x + s * w / 2, h, z - d / 2], [x + s * w / 2, h, z + d / 2], [x + s * w / 2, hr - 0.2, z], [0, 0], [d / 4, 0], [d / 8, rh / 4]); wall.tri([x + s * w / 2, h, z + d / 2], [x + s * w / 2, h, z - d / 2], [x + s * w / 2, hr - 0.2, z], [0, 0], [d / 4, 0], [d / 8, rh / 4]); }
    G.darkwood.box(x, hr, z, w + ov * 2, 0.2, 0.2);
  } else {
    roof.quad([x - w / 2 - ov, h - 0.3, z + d / 2 + ov], [x - w / 2 - ov, h - 0.3, z - d / 2 - ov], [x, hr, z - d / 2 - ov], [x, hr, z + d / 2 + ov], d / 3, w / 4);
    roof.quad([x + w / 2 + ov, h - 0.3, z - d / 2 - ov], [x + w / 2 + ov, h - 0.3, z + d / 2 + ov], [x, hr, z + d / 2 + ov], [x, hr, z - d / 2 - ov], d / 3, w / 4);
    for (const s of [-1, 1]) { wall.tri([x - w / 2, h, z + s * d / 2], [x + w / 2, h, z + s * d / 2], [x, hr - 0.2, z + s * d / 2], [0, 0], [w / 4, 0], [w / 8, rh / 4]); wall.tri([x + w / 2, h, z + s * d / 2], [x - w / 2, h, z + s * d / 2], [x, hr - 0.2, z + s * d / 2], [0, 0], [w / 4, 0], [w / 8, rh / 4]); }
    G.darkwood.box(x, hr, z, 0.2, 0.2, d + ov * 2);
  }
  G.stone.box(x + w * 0.28, hr - 0.2, z + (alongX ? d * 0.18 : 0), 0.9, 2.4, 0.9); // chimney
  const side = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[o.door], dx = x + side[0] * (w / 2 + 0.06), dz = z + side[1] * (d / 2 + 0.06), ns = side[0] === 0;
  G.door.box(dx, 1.25, dz, ns ? 1.6 : 0.16, 2.5, ns ? 0.16 : 1.6, true);
  G.darkwood.box(dx, 2.62, dz, ns ? 2.1 : 0.3, 0.24, ns ? 0.3 : 2.1); G.stone.box(dx + side[0] * 0.5, 0.1, dz + side[1] * 0.5, ns ? 2.2 : 1.2, 0.2, ns ? 1.2 : 2.2);
  const winY = Math.min(2.2, h * 0.42);
  const win = (wx, wz, alongXface) => { G.window.box(wx, winY, wz, alongXface ? 1.2 : 0.14, 1.4, alongXface ? 0.14 : 1.2, true); G.darkwood.box(wx, winY - 0.8, wz, alongXface ? 1.5 : 0.3, 0.14, alongXface ? 0.3 : 1.5); };
  for (const f of ['n', 's', 'e', 'w']) {
    const sd = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[f], face = sd[0] === 0, len = face ? w : d;
    for (const t of (len > 9 ? [-0.3, 0.3] : f === o.door ? [-0.32, 0.32] : [0])) {
      if (f === o.door && Math.abs(t) < 0.2) continue;
      win(x + sd[0] * (w / 2 + 0.05) + (face ? t * len : 0), z + sd[1] * (d / 2 + 0.05) + (face ? 0 : t * len), face);
      if (h > 7) { const yy = winY + 3.6, wx = x + sd[0] * (w / 2 + 0.05) + (face ? t * len : 0), wz = z + sd[1] * (d / 2 + 0.05) + (face ? 0 : t * len); G.window.box(wx, yy, wz, face ? 1 : 0.14, 1.6, face ? 0.14 : 1, true); }
    }
  }
  addBox(x - w / 2 - 0.2, x + w / 2 + 0.2, z - d / 2 - 0.2, z + d / 2 + 0.2);
  if (o.sign) {
    const sm = new THREE.Mesh(new THREE.BoxGeometry(ns ? 1.7 : 0.1, 1.7, ns ? 0.1 : 1.7), new THREE.MeshLambertMaterial({ map: signTexture(o.sign, o.short) }));
    sm.position.set(dx + side[0] * 0.1, 3.75, dz + side[1] * 0.1); R.valley.add(sm);
  }
  SPOTS.push({ area: 'valley', x: dx + side[0] * 1.3, z: dz + side[1] * 1.3, r: 2.6, label: o.name ? 'Enter ' + o.name : 'Knock', act: o.act || 'home' });
}

const CUT = {};
/** Two crossed upright quads the shape of a cut-out, one unit tall, lit from above. */
function cutoutGeo(key) {
  if (CUT[key + 'g']) return CUT[key + 'g']; const sp = IMG.sprite[key], a = sp ? sp.width / sp.height / 2 : 0.4, g = new GB();
  for (const [p0, p1] of [[[-a, 0, 0], [a, 0, 0]], [[0, 0, -a], [0, 0, a]], [[a, 0, 0], [-a, 0, 0]], [[0, 0, a], [0, 0, -a]]]) g.quad(p0, p1, [p1[0], 1, p1[2]], [p0[0], 1, p0[2]]); // each face drawn from both sides, all lit as if from above
  const geo = g.build(), nn = geo.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); return CUT[key + 'g'] = geo;
}
function cutoutMat(key) {
  if (CUT[key]) return CUT[key]; const tex = IMG.sprite[key] ? texFrom(imgCanvas(IMG.sprite[key]), false) : TEX.leaves;
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }); m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  return CUT[key] = m;
}
function townTree(x, z, blossom, s) { // a full round crown, sometimes in flower
  const key = blossom ? 'blossom' : 'oak', m = new THREE.Mesh(cutoutGeo(key), cutoutMat(key)); m.customDepthMaterial = cutoutMat(key).userData.depth;
  m.castShadow = true; m.position.set(x, terrainH(x, z) - 0.15, z); m.scale.setScalar(6.4 * s); m.rotation.y = x * 1.7 + z; R.valley.add(m); addCircle(x, z, 0.5);
}
function lampPost(G, x, z, y = 0) {
  G.darkwood.box(x, y + 1.7, z, 0.18, 3.4, 0.18); G.darkwood.box(x + 0.35, y + 3.3, z, 0.8, 0.12, 0.12); G.iron.box(x + 0.7, y + 2.95, z, 0.34, 0.5, 0.34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffc060, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x + 0.7, y + 2.95, z); s.scale.set(1.5, 1.5, 1); R.valley.add(s); LAMPS.push(s);
  addCircle(x, z, 0.25);
}
function barrel(G, x, z, y = 0) { G.wood.prism(x, y, z, 0.45, 1.05, 8); G.iron.prism(x, y + 0.2, z, 0.47, 0.08, 8); G.iron.prism(x, y + 0.75, z, 0.47, 0.08, 8); }
function crate(G, x, z, s = 0.9, y = 0) { G.wood.box(x, y + s / 2, z, s, s, s, false, 1 / s); G.darkwood.box(x, y + s / 2, z, s + 0.04, 0.12, s + 0.04); }
function newG() { const G = {}; for (const k in MAT) G[k] = new GB(); return G; }
function flushG(G, group) { for (const k in G) if (G[k].p.length) meshOf(G[k], MAT[k], group); }

function buildTown() {
  const G = newG();
  G.cobble.quad([-37, 0.07, 93], [37, 0.07, 93], [37, 0.07, 31], [-37, 0.07, 31], 18, 15);
  // walls and gate
  const wall = (x0, x1, z0, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sz = z1 - z0; G.rock.box(cx, 3, cz, sx, 6, sz, false, 0.2); G.stone.box(cx, 5.8, cz, sx + 0.3, 0.5, sz + 0.3); addBox(x0, x1, z0, z1);
    const along = sx > sz, len = along ? sx : sz;
    for (let t = 0.75; t < len; t += 2.2) G.stone.box(along ? x0 + t : cx, 6.45, along ? cz : z0 + t, along ? 1.1 : sx, 0.9, along ? sz : 1.1);
  };
  wall(-39, -9.5, 29, 31); wall(9.5, 39, 29, 31); wall(-39, 39, 93, 95); wall(-39, -37, 31, 93); wall(37, 39, 31, 93);
  for (const s of [-1, 1]) {
    G.rock.box(s * 7.5, 5.5, 30, 5, 11, 5, false, 0.2); G.stone.box(s * 7.5, 10.8, 30, 5.5, 0.6, 5.5); addBox(s * 7.5 - 2.5, s * 7.5 + 2.5, 27.5, 32.5);
    G.roof.prism(s * 7.5, 11, 30, 4.2, 4.5, 4, 0, Math.PI / 4); G.window.box(s * 7.5, 7.5, 27.45, 0.9, 1.6, 0.12, true);
    G.clothRed.quad([s * 7.5 - 0.8, 9.6, 27.4], [s * 7.5 + 0.8, 9.6, 27.4], [s * 7.5 + 0.8, 5.2, 27.4], [s * 7.5 - 0.8, 5.2, 27.4]);
    for (const [cx, cz] of [[-38, 30], [38, 30], [-38, 94], [38, 94]]) if (s === 1) { G.rock.prism(cx, 0, cz, 3.2, 9, 8, 3.2, 0, 0.2); G.roof.prism(cx, 9, cz, 3.8, 4, 8, 0); addCircle(cx, cz, 3.2); }
  }
  G.stone.box(0, 8, 30, 10, 2.4, 2.4); G.darkwood.box(0, 6.4, 30, 9.6, 0.9, 0.5);
  for (let i = -4; i <= 4; i++) G.iron.box(i * 1.05, 6.2, 30.6, 0.14, 1.3, 0.14);
  // buildings
  house(G, { x: -22, z: 80, w: 18, d: 14, h: 8.5, door: 'n', wall: 'stone', roof: 'slate', sign: 'temple', short: 'TEMPLE', name: 'the Temple of the Dawn', act: 'temple' });
  G.stone.box(-33, 7.5, 86, 5, 15, 5); G.slate.prism(-33, 15, 86, 4.2, 6, 4, 0, Math.PI / 4); G.glass.box(-33, 11.5, 83.45, 1.2, 2.6, 0.12, true); G.glass.box(-27, 5, 72.9, 1.3, 3, 0.12, true); G.glass.box(-17, 5, 72.9, 1.3, 3, 0.12, true); addBox(-35.5, -30.5, 83.5, 88.5);
  house(G, { x: 22, z: 80, w: 16, d: 12, h: 6, door: 'n', wall: 'brick', sign: 'hall', short: 'TRAINING', name: 'the Training Hall', act: 'hall' });
  house(G, { x: -26, z: 48, w: 11, d: 11, h: 10.5, door: 'e', wall: 'stone', roof: 'slate', sign: 'guild', short: 'GUILD', name: 'the Guild of the Art', act: 'guild' });
  house(G, { x: 26, z: 48, w: 11, d: 10, h: 5.5, door: 'w', sign: 'shop', short: 'ARMS', name: 'the Armsmonger', act: 'shop' });
  house(G, { x: -28, z: 64, w: 9, d: 8, h: 5, door: 'e', roof: 'thatch' });
  house(G, { x: 28, z: 64, w: 9, d: 8, h: 5, door: 'w', roof: 'thatch' });
  house(G, { x: 2, z: 88.5, w: 12, d: 7, h: 5, door: 'n' });
  // the square: a well, stalls, a cart, barrels, lamps
  G.stone.prism(-7, 0, 60, 1.6, 1, 10); G.stone.prism(-7, 0.02, 60, 2.4, 0.2, 10); G.darkwood.box(-8.4, 1.9, 60, 0.2, 2.2, 0.2); G.darkwood.box(-5.6, 1.9, 60, 0.2, 2.2, 0.2); G.darkwood.box(-7, 2.9, 60, 3.2, 0.2, 0.2);
  G.roof.prism(-7, 3, 60, 2.3, 1.3, 4, 0, Math.PI / 4); G.iron.box(-7, 1.6, 60, 0.4, 0.5, 0.4); addCircle(-7, 60, 1.8);
  const stall = (x, z, cloth) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.darkwood.box(x + sx * 1.6, 1.3, z + sz * 1, 0.16, 2.6, 0.16);
    G[cloth].quad([x - 2, 2.5, z - 1.4], [x + 2, 2.5, z - 1.4], [x + 2, 3.1, z + 1.3], [x - 2, 3.1, z + 1.3], 2, 1);
    G.wood.box(x, 0.95, z, 3.2, 0.14, 1.5); G.wood.box(x, 0.45, z, 3, 0.9, 0.12);
    crate(G, x - 0.9, z, 0.5, 1.02); crate(G, x + 0.7, z + 0.2, 0.42, 1.02); G.clothGreen.box(x - 0.1, 1.12, z - 0.2, 0.5, 0.2, 0.5); G.clothTan.box(x + 1.2, 1.1, z - 0.3, 0.4, 0.16, 0.4);
    addBox(x - 1.8, x + 1.8, z - 1, z + 1);
  };
  stall(9, 58, 'clothRed'); stall(10, 66, 'clothBlue'); stall(-12, 70, 'clothTan');
  G.wood.box(14, 0.9, 40, 3.4, 0.2, 1.8); G.wood.box(14, 1.3, 39.15, 3.4, 0.7, 0.1); G.wood.box(14, 1.3, 40.85, 3.4, 0.7, 0.1); G.darkwood.box(16.6, 0.7, 40, 2, 0.12, 0.12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.darkwood.box(14 + sx * 1.2, 0.5, 40 + sz * 1, 0.9, 0.9, 0.12);
  G.straw.box(14, 1.4, 40, 2.8, 0.8, 1.4); addBox(12.3, 15.7, 39, 41);
  for (const [bx, bz] of [[19, 44], [19.9, 44.5], [-19.5, 44], [15, 75], [15.9, 75.4], [-12, 76], [30, 56], [-31, 56], [6, 84]]) { barrel(G, bx, bz); addCircle(bx, bz, 0.5); }
  for (const [bx, bz, s] of [[18.6, 52.6, 1], [19.4, 53.6, 0.7], [-14.5, 74.5, 1], [-15.4, 73.6, 0.8], [31, 71, 1.1], [-8, 86, 0.9], [12, 84, 1]]) { crate(G, bx, bz, s); addCircle(bx, bz, s * 0.6); }
  for (const [hx, hz] of [[32, 40], [33, 41.6], [-32, 72]]) { G.straw.box(hx, 0.5, hz, 1.6, 1, 1.1); addCircle(hx, hz, 0.9); }
  for (const [lx, lz] of [[-5, 36], [5, 36], [-12, 54], [12, 54], [-5, 73], [8, 73], [-18, 60], [18, 61]]) lampPost(G, lx, lz);
  for (let i = 0; i < 5; i++) { G.wood.box(-23 + i * 1.5, 0.6, 71.5, 0.12, 1.2, 0.12); if (i < 4) G.wood.box(-22.25 + i * 1.5, 0.85, 71.5, 1.5, 0.1, 0.08); }
  for (const [tx, tz, bl, ts] of [[-16, 38, 0, 1.1], [17, 36, 1, 1], [-20, 56, 1, 0.9], [20, 70, 0, 1.2], [-6, 82, 0, 1], [33, 52, 1, 0.8], [-33, 38, 0, 1.3], [12, 90, 1, 0.9]]) townTree(tx, tz, bl, ts);
  for (const [fx, fz, fw, fd] of [[-16, 38, 4.4, 4.4], [17, 36, 4.4, 4.4], [-20, 56, 4, 4], [20, 70, 4.6, 4.6], [0, 50, 5, 2]]) {
    G.rock.box(fx, 0.3, fz, fw, 0.6, fd, false, 0.4); G.dirt.box(fx, 0.36, fz, fw - 0.6, 0.6, fd - 0.6, false, 0.3);
    for (let i = 0; i < 14; i++) { const px = fx + (hash2(i, fx) - 0.5) * (fw - 1), pz = fz + (hash2(fz, i) - 0.5) * (fd - 1); G[['clothRed', 'clothGold', 'clothWhite', 'clothPurple'][i % 4]].prism(px, 0.66, pz, 0.14, 0.2, 5, 0.02); G.clothGreen.prism(px, 0.5, pz, 0.05, 0.2, 4); }
    if (fw > 4.5 || fd < 3) addBox(fx - fw / 2, fx + fw / 2, fz - fd / 2, fz + fd / 2);
  }
  G.brick.quad([-4.6, 0.09, 93], [4.6, 0.09, 93], [4.6, 0.09, 31], [-4.6, 0.09, 31], 6, 40);
  for (const [bx, bz] of [[-10, 46], [10, 46], [-3, 66], [14, 80]]) { G.wood.box(bx, 0.55, bz, 2.2, 0.12, 0.6); G.darkwood.box(bx - 0.9, 0.27, bz, 0.14, 0.54, 0.5); G.darkwood.box(bx + 0.9, 0.27, bz, 0.14, 0.54, 0.5); G.wood.box(bx, 0.95, bz + 0.28, 2.2, 0.5, 0.08); addBox(bx - 1.1, bx + 1.1, bz - 0.3, bz + 0.3); }
  // a notice board by the gate
  G.darkwood.box(-5, 1.2, 40.5, 0.16, 2.4, 0.16); G.darkwood.box(-2.6, 1.2, 40.5, 0.16, 2.4, 0.16); G.wood.box(-3.8, 1.7, 40.5, 2.4, 1.3, 0.1); G.clothWhite && 0;
  G.clothTan.box(-4.3, 1.8, 40.42, 0.6, 0.8, 0.04); G.clothTan.box(-3.3, 1.65, 40.42, 0.7, 0.6, 0.04); addBox(-5.1, -2.5, 40.3, 40.7);
  SPOTS.push({ area: 'valley', x: -3.8, z: 39.5, r: 2.2, label: 'Read the notices', act: 'notice' });
  flushG(G, R.valley);
}

function buildWilds() {
  const G = newG(), th = (x, z) => terrainH(x, z);
  // fences and a signpost on the road north
  for (let z = 24; z > -14; z -= 3) for (const s of [-1, 1]) { const x = s * 4.2, y = th(x, z); G.wood.box(x, y + 0.6, z, 0.14, 1.2, 0.14); G.wood.box(x, y + 0.9, z - 1.5, 0.08, 0.1, 3); G.wood.box(x, y + 0.5, z - 1.5, 0.08, 0.1, 3); }
  { const y = th(3.2, -21); G.darkwood.box(3.2, y + 1.4, -21, 0.2, 2.8, 0.2); G.wood.box(4.1, y + 2.4, -21, 1.8, 0.4, 0.08); G.wood.box(2.3, y + 1.9, -21, 1.8, 0.4, 0.08); addCircle(3.2, -21, 0.3); SPOTS.push({ area: 'valley', x: 3.2, z: -19.6, r: 2.4, label: 'Read the signpost', act: 'signpost' }); }
  // a farm east of the road
  house(G, { x: 62, z: 26, w: 10, d: 8, h: 4.6, door: 'w', roof: 'thatch' });
  for (let i = 0; i < 9; i++) { const x = 50 + i * 3, z = 12, y = th(x, z); G.wood.box(x, y + 0.6, z, 0.14, 1.2, 0.14); G.wood.box(x + 1.5, y + 0.8, z, 3, 0.1, 0.08); }
  for (const [x, z] of [[52, 18], [56, 16], [70, 18], [72, 30]]) { const y = th(x, z); G.straw.prism(x, y, z, 1.4, 1.6, 8, 0.9); G.straw.prism(x, y + 1.6, z, 0.9, 0.9, 8, 0); addCircle(x, z, 1.4); }
  { const x = 54, z = 26, y = th(x, z); G.darkwood.box(x, y + 1.1, z, 0.14, 2.2, 0.14); G.darkwood.box(x, y + 1.6, z, 1.6, 0.12, 0.12); G.clothBrown && 0; G.clothTan.box(x, y + 1.5, z, 0.6, 0.8, 0.3); G.straw.box(x, y + 2.15, z, 0.4, 0.4, 0.4); G.clothRed.prism(x, y + 2.35, z, 0.45, 0.4, 6, 0); }
  // standing stones on the rise
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, x = 46 + Math.cos(a) * 6, z = -8 + Math.sin(a) * 6, y = th(x, z); G.rock.box(x, y + 1.6 + (i % 3) * 0.3, z, 1.1, 3.6 + (i % 3) * 0.6, 0.8, false, 0.3); addCircle(x, z, 0.8); }
  { const y = th(46, -8); G.rock.box(46, y + 0.5, -8, 2.2, 1, 1.4, false, 0.3); addCircle(46, -8, 1.3); }
  // the mine's mouth
  const D = MINE_DOOR, y0 = th(D.x, D.z - 3);
  G.darkwood.box(D.x - 2.3, y0 + 2, D.z - 3, 0.5, 4.4, 0.5); G.darkwood.box(D.x + 2.3, y0 + 2, D.z - 3, 0.5, 4.4, 0.5); G.darkwood.box(D.x, y0 + 4.2, D.z - 3, 5.6, 0.55, 0.6);
  G.darkwood.box(D.x - 2.3, y0 + 2, D.z - 1.2, 0.4, 4.2, 0.4); G.darkwood.box(D.x + 2.3, y0 + 2, D.z - 1.2, 0.4, 4.2, 0.4); G.darkwood.box(D.x, y0 + 4.1, D.z - 1.2, 5.4, 0.4, 0.4);
  G.wood.box(D.x, y0 + 4.45, D.z - 2.1, 5.2, 0.12, 2.2);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.2), new THREE.MeshBasicMaterial({ color: 0x050403 })); dark.position.set(D.x, y0 + 2, D.z - 3.3); R.valley.add(dark);
  for (let i = 0; i < 6; i++) { G.darkwood.box(D.x, th(D.x, D.z + i * 1.4) + 0.08, D.z + i * 1.4, 2, 0.12, 0.2); }
  G.iron.box(D.x - 0.7, y0 + 0.14, D.z + 3, 0.08, 0.08, 9); G.iron.box(D.x + 0.7, y0 + 0.14, D.z + 3, 0.08, 0.08, 9);
  { const cy = th(D.x, D.z + 5); G.wood.box(D.x, cy + 0.75, D.z + 5, 1.5, 0.9, 2.1); G.rock.box(D.x, cy + 1.25, D.z + 5, 1.2, 0.4, 1.7, false, 0.5); G.iron.box(D.x, cy + 0.22, D.z + 4.2, 1.7, 0.4, 0.4); G.iron.box(D.x, cy + 0.22, D.z + 5.8, 1.7, 0.4, 0.4); addBox(D.x - 0.8, D.x + 0.8, D.z + 3.9, D.z + 6.1); }
  lampPost(G, D.x - 3.6, D.z + 1, th(D.x - 3.6, D.z + 1));
  const crag = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lam('rock', { flatShading: true }), 20), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * 6.283, rr = i < 12 ? 10 : 3 + wrng() * 5, x = D.x + Math.cos(a) * rr + (i < 12 ? 0 : wrng() * 4 - 2), z = D.z - 19 + Math.sin(a) * rr, s = 6 + wrng() * 5;
    if (i < 12 && Math.abs(x - D.x) < 5 && z > D.z - 12) { M.compose(P.set(D.x + (x < D.x ? -8 : 8), th(x, z) + 1, D.z - 9), Q.setFromEuler(E.set(wrng(), wrng(), wrng())), S.set(5, 6, 5)); crag.setMatrixAt(i, M); continue; }
    M.compose(P.set(x, th(x, z) + s * 0.35, z), Q.setFromEuler(E.set(wrng() * 3, wrng() * 3, wrng() * 3)), S.set(s, s * (0.8 + wrng() * 0.6), s)); crag.setMatrixAt(i, M);
  }
  { M.compose(P.set(D.x, y0 + 9.5, D.z - 9), Q.setFromEuler(E.set(0.3, 0.5, 0.2)), S.set(9, 6, 8)); crag.setMatrixAt(19, M); }
  crag.castShadow = crag.receiveShadow = true; R.valley.add(crag);
  addCircle(D.x, D.z - 19, 15.2); addCircle(D.x - 8, D.z - 9, 5); addCircle(D.x + 8, D.z - 9, 5);
  SPOTS.push({ area: 'valley', x: D.x, z: D.z - 1, r: 3, label: 'Go down into the old mine', act: 'mineIn' });
  // camps
  const tent = (x, z, r, hgt, cloth) => { const y = th(x, z); G[cloth].prism(x, y, z, r, hgt, 5, 0, wrng() * 3); G.darkwood.box(x, y + hgt / 2 + 0.3, z, 0.14, hgt + 0.6, 0.14); addCircle(x, z, r * 0.8); };
  const fire = (x, z, size) => { const y = th(x, z); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; G.rock.box(x + Math.cos(a) * size, y + 0.15, z + Math.sin(a) * size, 0.45 * size, 0.35, 0.45 * size, false, 1); } G.darkwood.box(x, y + 0.2, z, size * 1.4, 0.18, 0.2); G.darkwood.box(x, y + 0.25, z, 0.2, 0.18, size * 1.4); FLAMES.push({ area: 'valley', x, y: y + 0.4, z, size }); addCircle(x, z, size); };
  const stake = (x, z) => { const y = th(x, z); G.darkwood.prism(x, y, z, 0.14, 2.2, 5, 0.02); G.bone.box(x, y + 2.3, z, 0.34, 0.36, 0.34); };
  tent(GOBLIN_CAMP.x - 5, GOBLIN_CAMP.z + 3, 2.4, 2.6, 'leather'); tent(GOBLIN_CAMP.x + 5, GOBLIN_CAMP.z + 5, 2.1, 2.3, 'clothBrown' in MAT ? 'leather' : 'leather'); fire(GOBLIN_CAMP.x, GOBLIN_CAMP.z, 0.8);
  for (const [dx, dz] of [[-8, -3], [8, -2], [2, 9], [-3, -7]]) stake(GOBLIN_CAMP.x + dx, GOBLIN_CAMP.z + dz);
  tent(OGRE_CAMP.x - 8, OGRE_CAMP.z - 6, 4.6, 5.4, 'leather'); tent(OGRE_CAMP.x + 6, OGRE_CAMP.z - 9, 4.2, 5, 'leather'); fire(OGRE_CAMP.x, OGRE_CAMP.z, 1.5);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.4, x = OGRE_CAMP.x + Math.cos(a) * 15, z = OGRE_CAMP.z + Math.sin(a) * 15; if (Math.abs(a - 6.4) > 0.6) stake(x, z); }
  for (const [dx, dz] of [[3, 4], [-4, 5], [6, -2]]) { const x = OGRE_CAMP.x + dx, z = OGRE_CAMP.z + dz, y = th(x, z); G.bone.box(x, y + 0.12, z, 1.1, 0.14, 0.16); G.bone.box(x + 0.2, y + 0.14, z + 0.3, 0.16, 0.14, 0.9); G.bone.box(x - 0.3, y + 0.2, z - 0.2, 0.36, 0.34, 0.36); }
  { const y = th(-64, -6); G.darkwood.box(-64, y + 1.2, -6, 0.18, 2.4, 0.18); G.wood.box(-64, y + 2, -6, 0.08, 0.9, 1.8); addCircle(-64, -6, 0.3); SPOTS.push({ area: 'valley', x: -62.8, z: -6, r: 2.4, label: 'Read the warning', act: 'warning' }); }
  flushG(G, R.valley);
  addChest('valley', OGRE_CAMP.x - 5, OGRE_CAMP.z + 1, 'ogre', 0.6);
  addChest('valley', GOBLIN_CAMP.x - 4, GOBLIN_CAMP.z - 3, 'camp', 2.2);
}

function addChest(area, x, z, id, rot) {
  const g = new THREE.Group(), y = groundH(area, x, z), box = (w, h, d, m, px, py, pz, par) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(px, py, pz); me.castShadow = true; par.add(me); return me; };
  box(1.3, 0.6, 0.8, MAT.wood, 0, 0.3, 0, g); box(1.36, 0.1, 0.86, MAT.iron, 0, 0.55, 0, g);
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4); g.add(lid); box(1.3, 0.3, 0.8, MAT.darkwood, 0, 0.15, 0.4, lid); box(0.2, 0.26, 0.06, MAT.iron, 0, 0.05, 0.82, lid);
  g.position.set(x, y, z); g.rotation.y = rot; (area === 'mine' ? R.mine : R.valley).add(g);
  CHESTS.push({ area, x, z, id, lid }); SPOTS.push({ area, x, z, r: 2.4, label: 'Open the chest', act: 'chest:' + id });
}

function buildMine() {
  const G = newG(), H = MINE_H;
  for (let j = 0; j < MINE.length; j++) for (let i = 0; i < MINE[j].length; i++) {
    const c = mineCell(i, j); if (c === '#' || c === ' ') continue;
    const x0 = MINE_X + i * CELL, z0 = MINE_Z + j * CELL, x1 = x0 + CELL, z1 = z0 + CELL, { x, z } = cellPos(i, j);
    G.cavefloor.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]);
    G.cave.quad([x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1]);
    const solid = (a, b) => { const k = mineCell(a, b); return k === '#' || k === ' '; };
    if (solid(i, j - 1)) G.cave.quad([x0, 0, z0], [x1, 0, z0], [x1, H, z0], [x0, H, z0], 1, 1.25);
    if (solid(i, j + 1)) G.cave.quad([x1, 0, z1], [x0, 0, z1], [x0, H, z1], [x1, H, z1], 1, 1.25);
    if (solid(i - 1, j)) G.cave.quad([x0, 0, z1], [x0, 0, z0], [x0, H, z0], [x0, H, z1], 1, 1.25);
    if (solid(i + 1, j)) G.cave.quad([x1, 0, z0], [x1, 0, z1], [x1, H, z1], [x1, H, z0], 1, 1.25);
    const ew = solid(i, j - 1) && solid(i, j + 1), ns = solid(i - 1, j) && solid(i + 1, j);
    if (c === '+' || ew || ns) { // timbering in doorways and galleries
      if (ns) { G.darkwood.box(x0 + 0.3, H / 2, z, 0.5, H, 0.5); G.darkwood.box(x1 - 0.3, H / 2, z, 0.5, H, 0.5); G.darkwood.box(x, H - 0.3, z, CELL, 0.5, 0.6); }
      else { G.darkwood.box(x, H / 2, z0 + 0.3, 0.5, H, 0.5); G.darkwood.box(x, H / 2, z1 - 0.3, 0.5, H, 0.5); G.darkwood.box(x, H - 0.3, z, 0.6, 0.5, CELL); }
    }
    if (c === 'T') { G.iron.prism(x, 0.7, z, 0.5, 0.35, 6, 0.65); G.iron.box(x, 0.35, z, 0.12, 0.7, 0.12); G.iron.box(x, 0.05, z, 0.8, 0.1, 0.8); FLAMES.push({ area: 'mine', x, y: 1.15, z, size: 0.5, torch: true }); }
    if (c === 'E') { G.wood.box(x - 1.2, H / 2, z - 1.6, 0.14, H, 0.14); G.wood.box(x - 0.4, H / 2, z - 1.6, 0.14, H, 0.14); for (let r = 0; r < 8; r++) G.wood.box(x - 0.8, 0.5 + r * 0.6, z - 1.6, 0.9, 0.1, 0.1); SPOTS.push({ area: 'mine', x, z, r: 3, label: 'Climb out of the mine', act: 'mineOut' }); }
    if (c === 'C') addChest('mine', x, z, 'lantern', -Math.PI / 2);
    if (c === 'c') addChest('mine', x + 1, z + 1, 'mine2', 0);
    // rubble, stalagmites, props against the walls
    const r = hash2(i * 7.1, j * 3.3);
    if (c === '.' || c === 'g' || c === 'k' || c === 's' || c === 'a') {
      if (solid(i, j - 1) && r < 0.4) G.cave.prism(x + (r - 0.2) * 5, 0, z0 + 0.5, 0.3 + r * 0.6, 0.8 + r * 3, 5, 0);
      if (solid(i - 1, j) && r > 0.66) { crate(G, x0 + 0.6, z + 0.4, 0.8); if (r > 0.85) barrel(G, x0 + 0.6, z - 0.7); }
      if (solid(i + 1, j) && r > 0.3 && r < 0.42) { G.bone.box(x1 - 0.7, 0.07, z, 0.9, 0.1, 0.12); G.bone.box(x1 - 0.5, 0.16, z + 0.3, 0.3, 0.3, 0.3); G.bone.box(x1 - 0.9, 0.07, z - 0.3, 0.12, 0.1, 0.7); }
      if (solid(i, j + 1) && r > 0.5 && r < 0.6) { G.rock.box(x, 0.3, z1 - 0.6, 1.4, 0.6, 0.9, false, 0.6); G.rock.box(x + 0.5, 0.7, z1 - 0.6, 0.6, 0.4, 0.6, false, 0.6); }
      if (r > 0.93) G.cave.prism(x + 0.8, H - 1.6, z - 0.6, 0.02, 1.6, 5, 0.4);
    }
  }
  flushG(G, R.mine);
  const e = cellPos(1, 1), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, MINE_H, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  shaft.position.set(e.x - 0.8, MINE_H / 2, e.z - 1.2); R.mine.add(shaft);
}

// ---- The filter: the 3D view is drawn small, then bloomed, grained and dithered to few shades --
function buildPost() {
  R.rt = null;
  R.postScene = new THREE.Scene(); R.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  R.postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(960, 540) }, levels: { value: 28 }, dither: { value: 1 }, bloom: { value: 0.7 }, grain: { value: 0.04 }, vignette: { value: 0.3 }, sat: { value: 1.1 }, time: { value: 0 }, flash: { value: new THREE.Vector3(1, 0, 0) }, flashAmt: { value: 0 }, dark: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 res; uniform float levels, dither, bloom, grain, vignette, sat, time, flashAmt, dark; uniform vec3 flash; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float bayer(vec2 p){ vec2 q = floor(mod(p, 4.0)); float i = q.x + q.y * 4.0;
        float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return m[int(i)] / 16.0 - 0.47; }
      void main(){
        vec2 px = floor(vUv * res); vec2 uv = (px + 0.5) / res;
        vec3 c = texture2D(tDiffuse, uv).rgb;
        vec3 b = vec3(0.0);
        for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996, r = (float(i) + 1.0) / 14.0;
          vec3 s = texture2D(tDiffuse, uv + vec2(cos(a), sin(a) * 1.78) * r * 0.028).rgb; b += max(s - 0.62, 0.0); }
        c += b / 14.0 * bloom * 2.6;
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat);
        vec2 v = vUv - 0.5; c *= 1.0 - vignette * dot(v, v) * 2.2;
        c = mix(c, flash, flashAmt); c *= 1.0 - dark;
        c = pow(max(c, 0.0), vec3(1.0 / 2.2));
        c += (hash(px + time * 60.0) - 0.5) * grain;
        c = floor(c * levels + 0.5 + bayer(px) * dither) / levels;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  R.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), R.postMat));
}

let worldArea = null;
function setArea(area) {
  worldArea = area; const mine = area === 'mine';
  R.valley.visible = R.dyn.valley.visible = !mine; R.mine.visible = R.dyn.mine.visible = mine;
  R.sky.visible = R.sunDisc.visible = !mine; R.scene.fog = mine ? R.fogMine : R.fogValley;
  R.sun.intensity = mine ? 0 : 2.7; R.sun.castShadow = !mine;
  R.hemi.intensity = mine ? 0.3 : 1.3; R.hemi.color.set(mine ? 0x8090b0 : 0xd4e0f0); R.hemi.groundColor.set(mine ? 0x403020 : 0x5a6a3a);
  R.lantern.intensity = mine ? 5 : 0;
  R.renderer.setClearColor(mine ? 0x050403 : 0x8fa8de);
}
function fxLight(x, y, z, color, intensity, t) { // a short glow that lights the walls around an effect
  let best = R.fxLights[0]; for (const l of R.fxLights) if (l.userData.t < best.userData.t) best = l;
  best.position.set(x, y, z); best.color.set(color); best.userData.t = t; best.userData.max = t; best.userData.i = intensity; return best;
}

// The 3D picture fills VIEW, a rectangle of the 1280 x 720 screen; the carved frame is drawn around it.
const VIEW = { x: 0, y: 0, w: W, h: H };
function setView(x, y, w, h) { VIEW.x = x; VIEW.y = y; VIEW.w = w; VIEW.h = h; }
function present(scene, cam, time, fx) { // draws a scene into VIEW through the filter
  const rd = R.renderer, k = (R.viewW || W) / W, vx = VIEW.x * k, vy = (H - VIEW.y - VIEW.h) * k, vw = VIEW.w * k, vh = VIEW.h * k, asp = VIEW.w / VIEW.h;
  if (Math.abs(cam.aspect - asp) > 1e-4) { cam.aspect = asp; cam.updateProjectionMatrix(); }
  const toView = () => { rd.setRenderTarget(null); rd.setViewport(vx, vy, vw, vh); rd.setScissor(vx, vy, vw, vh); rd.setScissorTest(true); };
  if (CHEAP) { toView(); rd.render(scene, cam); return; }
  const rh = Math.round(tune.render_height * VIEW.h / H), rw = Math.round(rh * asp);
  if (!R.rt || R.rt.height !== rh || R.rt.width !== rw) {
    if (R.rt) R.rt.dispose();
    R.rt = new THREE.WebGLRenderTarget(rw, rh, { depthBuffer: true }); R.rt.texture.colorSpace = THREE.SRGBColorSpace;
    R.rt.texture.minFilter = R.rt.texture.magFilter = THREE.LinearFilter;
  }
  rd.setRenderTarget(R.rt); rd.render(scene, cam); toView();
  const u = R.postMat.uniforms; u.tDiffuse.value = R.rt.texture; u.res.value.set(rw, rh);
  u.levels.value = tune.color_levels; u.dither.value = tune.dither; u.bloom.value = tune.bloom; u.grain.value = tune.grain; u.vignette.value = tune.vignette; u.sat.value = tune.saturation;
  u.time.value = time % 10; u.flashAmt.value = fx.flashAmt || 0; if (fx.flash) u.flash.value.set(...fx.flash); u.dark.value = fx.dark || 0;
  rd.render(R.postScene, R.postCam);
}

// Draws the world from the party's eyes. view: { x, y, z, yaw, pitch, roll }; fx: { flash, flashAmt, dark }.
function renderWorld(view, time, fx, dt) {
  const cam = R.camera;
  if (cam.fov !== tune.fov) { cam.fov = tune.fov; cam.updateProjectionMatrix(); }
  cam.position.set(view.x, view.y, view.z); cam.rotation.set(view.pitch, view.yaw, view.roll || 0);
  if (worldArea !== 'mine') {
    R.sky.position.copy(cam.position); R.sun.target.position.set(view.x, 0, view.z); R.sun.position.set(view.x + 70, 110, view.z + 45);
    R.sunDisc.position.set(view.x + 70 * 3.2, 110 * 3.2 - 60, view.z + 45 * 3.2);
    R.fogValley.far = tune.view_distance; R.water.material.map.offset.y = time * 0.06; R.water.material.map.offset.x = Math.sin(time * 0.3) * 0.05;
    for (const l of R.torchLights) l.intensity = 0;
  } else { // the four nearest braziers carry the real lights
    const near = FLAMES.filter(f => f.torch).map(f => ({ f, d: (f.x - view.x) ** 2 + (f.z - view.z) ** 2 })).sort((a, b) => a.d - b.d);
    R.torchLights.forEach((l, i) => { const n = near[i]; if (!n) { l.intensity = 0; return; } l.position.set(n.f.x, 2.2, n.f.z); l.intensity = 17 + Math.sin(time * 11 + i * 2) * 2.2 + Math.sin(time * 23 + i) * 1.2; });
    R.lantern.intensity = 5 + Math.sin(time * 7) * 0.3;
  }
  for (const l of R.fxLights) { l.intensity = l.userData.t > 0 ? l.userData.i * (l.userData.t / l.userData.max) : 0; }
  for (const s of LAMPS) s.material.opacity = 0.75 + Math.sin(time * 9 + s.position.x) * 0.15;
  present(R.scene, cam, time, fx);
}
