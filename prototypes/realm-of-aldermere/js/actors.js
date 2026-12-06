// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// Monsters and townsfolk as low-poly figures, how they fight, and what is left of them: particles, blood, pieces.
'use strict';

const vrng = makeRng(31337); // for things only seen: sparks, spatter, tumbling pieces
const MM = {};               // figure materials
const geoCache = {};
function boxGeo(w, h, d) { const k = w + '|' + h + '|' + d; return geoCache[k] || (geoCache[k] = new THREE.BoxGeometry(w, h, d)); }
function mk(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m;
}
// rounded low-poly pieces: tapered limbs, ellipsoids and cones, each cached by its numbers
function cyl(parent, rTop, rBot, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 7) {
  const k = 'c' + rTop + '|' + rBot + '|' + h + '|' + seg, m = new THREE.Mesh(geoCache[k] || (geoCache[k] = new THREE.CylinderGeometry(rTop, rBot, h, seg)), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m;
}
function ball(parent, rx, ry, rz, mat, x = 0, y = 0, z = 0, det = 1) {
  const k = 's' + det, m = new THREE.Mesh(geoCache[k] || (geoCache[k] = new THREE.IcosahedronGeometry(1, det)), mat);
  m.position.set(x, y, z); m.scale.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m;
}
const cone = (parent, r, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 6) => cyl(parent, 0.001, r, h, mat, x, y, z, rx, ry, rz, seg);
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// ---- Particles ------------------------------------------------------------------------------
class PSys {
  constructor(cap, size, tex, additive) {
    this.cap = cap; this.n = 0; this.next = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grav = new Float32Array(cap); this.base = new Float32Array(cap * 3);
    for (let i = 0; i < cap; i++) this.pos[i * 3 + 1] = -9999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, alphaTest: additive ? 0 : 0.5, fog: !additive });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.additive = additive; R.scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, r, g, b, grav = 0) {
    const i = this.next; this.next = (this.next + 1) % this.cap;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.base.set([r, g, b], i * 3); this.life[i] = this.max[i] = life; this.grav[i] = grav;
  }
  update(dt, onLand) {
    const p = this.pos, v = this.vel;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const j = i * 3;
      if (this.life[i] <= 0) { p[j + 1] = -9999; continue; }
      v[j + 1] -= this.grav[i] * dt; const nx = p[j] + v[j] * dt, ny = p[j + 1] + v[j + 1] * dt, nz = p[j + 2] + v[j + 2] * dt;
      if (onLand && onLand(p[j], p[j + 1], p[j + 2], nx, ny, nz)) { this.life[i] = 0; p[j + 1] = -9999; continue; }
      p[j] = nx; p[j + 1] = ny; p[j + 2] = nz;
      const f = this.additive ? this.life[i] / this.max[i] : 1;
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); for (let i = 0; i < this.cap; i++) this.pos[i * 3 + 1] = -9999; this.points.geometry.attributes.position.needsUpdate = true; }
}
const PS = {};

// ---- Blood on the ground and the walls ---------------------------------------------------------
const DECALS = { cap: 400, next: 0, count: 0 };
function initDecals() {
  const g = new THREE.BufferGeometry(), n = DECALS.cap * 6;
  DECALS.pos = new Float32Array(n * 3); DECALS.uv = new Float32Array(n * 2); DECALS.nor = new Float32Array(n * 3);
  g.setAttribute('position', new THREE.BufferAttribute(DECALS.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(DECALS.uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(DECALS.nor, 3));
  DECALS.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: TEX.blood, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
  DECALS.mesh.frustumCulled = false; DECALS.mesh.receiveShadow = true; R.scene.add(DECALS.mesh);
}
function addDecal(x, y, z, nx, ny, nz, size) { // a pool on the plane with normal n
  const cap = Math.min(DECALS.cap, Math.round(tune.decal_limit)), i = DECALS.next % cap; DECALS.next++;
  let tx, ty, tz, bx, by, bz; const a = vrng() * 6.283, c = Math.cos(a) * size, s = Math.sin(a) * size;
  if (Math.abs(ny) > 0.5) { tx = c; ty = 0; tz = s; bx = -s; by = 0; bz = c; } else if (Math.abs(nx) > 0.5) { tx = 0; ty = c; tz = s; bx = 0; by = -s; bz = c; } else { tx = c; ty = s; tz = 0; bx = -s; by = c; bz = 0; }
  const lift = 0.03 + (i % 40) * 0.0008; x += nx * lift; y += ny * lift; z += nz * lift;
  const q = Math.floor(vrng() * 4), u0 = (q % 2) * 0.5, v0 = Math.floor(q / 2) * 0.5;
  const P = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  P.forEach((p, k) => {
    const o = (i * 6 + k);
    DECALS.pos.set([x + tx * p[0] + bx * p[1], y + ty * p[0] + by * p[1], z + tz * p[0] + bz * p[1]], o * 3);
    DECALS.uv.set([u0 + (p[0] + 1) * 0.25, v0 + (p[1] + 1) * 0.25], o * 2); DECALS.nor.set([nx, ny, nz], o * 3);
  });
  const ga = DECALS.mesh.geometry.attributes; ga.position.needsUpdate = ga.uv.needsUpdate = ga.normal.needsUpdate = true;
}
function clearDecals() { DECALS.pos.fill(0); DECALS.next = 0; DECALS.mesh.geometry.attributes.position.needsUpdate = true; }
function bloodLands(area) { // a drop of blood meeting the world leaves a mark
  return (ox, oy, oz, nx, ny, nz) => {
    if (area === 'mine') {
      if (ny < 0) { if (vrng() < 0.3) addDecal(nx, 0, nz, 0, 1, 0, 0.2 + vrng() * 0.45); return true; }
      if (mineSolid(nx, nz)) {
        if (vrng() < 0.5) { const hitX = mineSolid(nx, oz), wx = hitX ? (nx > ox ? Math.floor((nx - MINE_X) / CELL) * CELL + MINE_X : Math.ceil((nx - MINE_X) / CELL) * CELL + MINE_X) : nx, wz = hitX ? nz : (nz > oz ? Math.floor((nz - MINE_Z) / CELL) * CELL + MINE_Z : Math.ceil((nz - MINE_Z) / CELL) * CELL + MINE_Z); addDecal(wx, ny, wz, hitX ? (nx > ox ? -1 : 1) : 0, 0, hitX ? 0 : (nz > oz ? -1 : 1), 0.25 + vrng() * 0.5); }
        return true;
      }
      return false;
    }
    const gy = groundH(area, nx, nz); if (ny < gy) { if (vrng() < 0.3 && gy > WATER_Y) addDecal(nx, gy, nz, 0, 1, 0, 0.2 + vrng() * 0.45); return true; }
    return false;
  };
}
function bloodBurst(x, y, z, dx, dz, amount, bone) {
  const n = Math.round(amount * tune.blood_amount);
  for (let i = 0; i < n; i++) {
    const sp = 1.5 + vrng() * 5.5, a = vrng() * 6.283, up = 1 + vrng() * 5;
    if (bone) PS.blood.spawn(x, y, z, dx * sp * 0.6 + Math.cos(a) * 2, up, dz * sp * 0.6 + Math.sin(a) * 2, 1.6, 0.85, 0.82, 0.7, 20);
    else PS.blood.spawn(x, y, z, dx * sp + Math.cos(a) * 2.2, up, dz * sp + Math.sin(a) * 2.2, 2.4, 0.3 + vrng() * 0.18, 0.0, 0.01, 20);
  }
}
function sparkBurst(x, y, z, r, g, b, n, speed, life = 0.6, grav = 9) {
  for (let i = 0; i < n; i++) { const a = vrng() * 6.283, e = (vrng() - 0.3) * 2, s = speed * (0.3 + vrng() * 0.7); PS.spark.spawn(x, y, z, Math.cos(a) * s, e * s, Math.sin(a) * s, life * (0.5 + vrng() * 0.5), r, g, b, grav); }
}
function explosion(x, y, z, radius, r, g, b) {
  for (let i = 0; i < 46; i++) { const a = vrng() * 6.283, e = vrng() * 3.14 - 1.2, s = radius * (1 + vrng() * 2.2); PS.glow.spawn(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1, Math.sin(a) * Math.cos(e) * s, 0.35 + vrng() * 0.45, r, g, b, -2); }
  sparkBurst(x, y, z, r, g * 0.8, b * 0.5, 70, radius * 4, 1.1, 12);
  fxLight(x, y + 0.5, z, new THREE.Color(r, g, b), radius * 16, 0.5);
}

// ---- Pieces that come off and stay --------------------------------------------------------------
function addGib(obj, area, vx, vy, vz, bleed) {
  R.dyn[area].attach(obj);
  state.gibs.push({ obj, area, vx, vy, vz, ax: (vrng() - 0.5) * 14, az: (vrng() - 0.5) * 14, rest: false, bleed: bleed ? 1.4 : 0, dry: !bleed });
  while (state.gibs.length > tune.gib_limit) { const old = state.gibs.shift(); old.obj.parent && old.obj.parent.remove(old.obj); }
}
const CHUNK_GEO = new THREE.IcosahedronGeometry(0.18, 0); // a ragged lump
function goreChunks(area, x, y, z, n, bone) {
  for (let i = 0; i < n; i++) {
    const s = 0.08 + vrng() * 0.16, m = new THREE.Mesh(CHUNK_GEO, bone ? MM.bone : MM.gore); m.scale.set(s / 0.3 * (1 + vrng()), s / 0.3, s / 0.3); m.rotation.set(vrng() * 6, vrng() * 6, 0); m.castShadow = true;
    m.position.set(x, y, z); R.dyn[area].add(m); const a = vrng() * 6.283, sp = 2 + vrng() * 7;
    addGib(m, area, Math.cos(a) * sp, 3 + vrng() * 7, Math.sin(a) * sp, !bone);
  }
}
function updateGibs(dt) {
  for (const g of state.gibs) {
    if (g.rest) continue;
    const p = g.obj.position; g.vy -= 24 * dt;
    let nx = p.x + g.vx * dt, nz = p.z + g.vz * dt; const ny = p.y + g.vy * dt;
    if (g.area === 'mine' && mineSolid(nx, nz)) { if (mineSolid(nx, p.z)) { g.vx *= -0.4; nx = p.x; } if (mineSolid(p.x, nz)) { g.vz *= -0.4; nz = p.z; } }
    const gy = groundH(g.area, nx, nz) + 0.12;
    p.set(nx, ny, nz); g.obj.rotation.x += g.ax * dt; g.obj.rotation.z += g.az * dt;
    if (g.bleed > 0) { g.bleed -= dt; if (vrng() < 0.5) PS.blood.spawn(p.x, p.y, p.z, g.vx * 0.3, 1, g.vz * 0.3, 1.6, 0.5, 0.01, 0.02, 20); }
    if (ny < gy) {
      p.y = gy;
      if (Math.abs(g.vy) < 2.2) { g.rest = true; g.obj.rotation.x = Math.round(g.obj.rotation.x / 1.5708) * 1.5708; g.obj.rotation.z = Math.round(g.obj.rotation.z / 1.5708) * 1.5708; if (g.bleed >= 0 && !g.dry) addDecal(p.x, gy - 0.12, p.z, 0, 1, 0, 0.35 + vrng() * 0.4); }
      else { g.vy *= -0.35; g.vx *= 0.6; g.vz *= 0.6; g.ax *= 0.6; g.az *= 0.6; }
    }
  }
}

// ---- Figures ------------------------------------------------------------------------------------
function humanoid(o) { // faces +z; limbs hang from pivots so they can swing and come off
  const g = new THREE.Group(), body = pivot(g, 0, 0, 0), b = o.bulk || 1, skin = o.skin, cloth = o.cloth || o.skin, legs = o.legs || skin, boot = o.boot || cloth;
  const leg = sx => { const p = pivot(body, sx * 0.15 * b, 0.85, 0); cyl(p, 0.125 * b, 0.1 * b, 0.44, legs, 0, -0.2, 0); ball(p, 0.1 * b, 0.1 * b, 0.11 * b, legs, 0, -0.42, 0.01); cyl(p, 0.095 * b, 0.07 * b, 0.4, legs, 0, -0.62, 0); mk(p, 0.17 * b, 0.1, 0.32 * b, boot, 0, -0.8, 0.07); ball(p, 0.09 * b, 0.07, 0.1 * b, boot, 0, -0.78, 0.2); return p; };
  const legL = leg(-1), legR = leg(1);
  const torso = pivot(body, 0, 0.85, 0);
  const chest = cyl(torso, 0.3 * b, 0.21 * b, 0.5, cloth, 0, 0.4, 0, 0, 0, 0, 8); chest.scale.z = 0.62;
  const belly = ball(torso, 0.24 * b, 0.2, 0.17 * b, o.belt || cloth, 0, 0.1, 0); ball(torso, 0.23 * b, 0.13, 0.15 * b, legs, 0, -0.02, 0);
  const arm = sx => { const p = pivot(torso, sx * 0.37 * b, 0.6, 0); ball(p, 0.11 * b, 0.11 * b, 0.11 * b, o.sleeve || cloth, 0, 0, 0); cyl(p, 0.085 * b, 0.07 * b, 0.34, o.sleeve || skin, 0, -0.18, 0); cyl(p, 0.07 * b, 0.055 * b, 0.32, skin, 0, -0.5, 0.02); ball(p, 0.07 * b, 0.08 * b, 0.06 * b, skin, 0, -0.69, 0.03); return p; };
  const armL = arm(-1), armR = arm(1);
  const head = pivot(torso, 0, 0.68, 0); cyl(head, 0.07 * b, 0.08 * b, 0.1, skin, 0, 0, 0); ball(head, 0.16, 0.19, 0.17, skin, 0, 0.2, 0.01); ball(head, 0.1, 0.07, 0.07, skin, 0, 0.08, 0.1); // skull and jaw
  g.scale.setScalar(o.s || 1);
  return { g, body, torso, chest, belly, parts: { head, armL, armR, legL, legR }, type: 'biped' };
}
const eyeMat = c => new THREE.MeshBasicMaterial({ color: c });
function face(h, eye, y = 0.23, w = 0.07, zf = 0.15) { for (const s of [-1, 1]) ball(h, 0.03, 0.022, 0.015, eye, s * w, y, zf, 0); }
function goblinBase(skin, cloth, s) {
  const f = humanoid({ skin, cloth, legs: skin, boot: MM.leather, s, bulk: 1.05 }), h = f.parts.head;
  h.children[1].scale.set(0.2, 0.18, 0.2); // a broad, flat skull
  for (const sx of [-1, 1]) cone(h, 0.07, 0.42, skin, sx * 0.32, 0.26, -0.02, 0, 0, sx * -1.25, 4); // long ears
  cone(h, 0.045, 0.2, skin, 0, 0.16, 0.24, 1.75); face(h, MM.eye, 0.24, 0.09, 0.17); ball(h, 0.13, 0.05, 0.1, skin, 0, 0.3, 0.1); // hooked nose, heavy brow
  for (const sx of [-1, 1]) cone(h, 0.018, 0.07, MM.bone, sx * 0.05, 0.1, 0.17, Math.PI, 0, 0, 4); // lower teeth
  cyl(f.torso, 0.25, 0.3, 0.26, MM.leather, 0, -0.06, 0, 0, 0, 0, 7).scale.z = 0.7; // a hide kilt
  f.torso.rotation.x = 0.28; f.lean = 0.28; return f;
}
// ---- Model figures: rigged glTF creatures with clips for idle, move, attack, hit and death -------------
const CLIP_SETS = { wolf: ['idle', 'move', 'attack', 'die'], reeve: ['idle', 'move', 'talk'], man: ['idle', 'move', 'talk'], woman: ['idle', 'move', 'talk'] };
const CLIP_DEFAULT = ['idle', 'move', 'attack', 'hit', 'die'];
const BONE_OF = { // the joints a blow can take off, by rig
  biped: { head: /^Head$/, armL: /^LeftArm$/, armR: /^RightArm$/, legL: /^LeftUpLeg$/, legR: /^RightUpLeg$/ },
  wolf: { head: /^head$/, armL: /^frontLwr\.?L$/, armR: /^frontLwr\.?R$/, legL: /^rearLwr\.?L$/, legR: /^rearLwr\.?R$/ },
};
/** Measures a loaded model once: its standing size, and the moment its attack clip lands. */
function prepModel(key) {
  const src = MODELS[key]; if (!src) return null; if (src.prep) return src; src.prep = true;
  const names = CLIP_SETS[key] || CLIP_DEFAULT, mixer = new THREE.AnimationMixer(src.scene), idle = src.animations[0];
  if (idle) { mixer.clipAction(idle).play(); mixer.setTime(0.02); }
  src.scene.updateMatrixWorld(true); const bb = new THREE.Box3();
  src.scene.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); bb.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } else if (o.isMesh) bb.expandByObject(o); });
  src.size = bb.getSize(new THREE.Vector3()); src.minY = bb.min.y; src.cx = (bb.min.x + bb.max.x) / 2; src.cz = (bb.min.z + bb.max.z) / 2; src.strike = 0;
  const ai = names.indexOf('attack'), clip = src.animations[ai]; let hand = null; src.scene.traverse(o => { if (o.isBone && /^(RightHand|head)$/.test(o.name)) hand = hand || o; });
  if (clip && hand) { // the blow lands where the hand moves fastest
    mixer.stopAllAction(); mixer.clipAction(clip).play(); const v = new THREE.Vector3(), prev = new THREE.Vector3(); let best = 0;
    for (let i = 0; i <= 80; i++) { const t = clip.duration * i / 80; mixer.setTime(t); src.scene.updateMatrixWorld(true); hand.getWorldPosition(v); if (i) { const sp = v.distanceTo(prev); if (sp > best) { best = sp; src.strike = t; } } prev.copy(v); }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(src.scene); src.scene.updateMatrixWorld(true);
  src.mats = new Map(); src.rig = key === 'wolf' ? 'wolf' : src.animations.length ? 'biped' : null;
  return src;
}
/** A figure made from a packed model, scaled to stand `height` tall, or null when that model is not packed. */
function modelFig(key, height) {
  const src = prepModel(key); if (!src) return null;
  const inner = THREE_SkeletonUtils.clone(src.scene), g = new THREE.Group(), body = new THREE.Group(), k = src.rig ? height / src.size.y : height * 2.4 / Math.max(src.size.x, src.size.z); // a low sprawling thing is sized by its span
  inner.scale.multiplyScalar(k); inner.position.set(-src.cx * k, -src.minY * k, -src.cz * k); body.add(inner); g.add(body);
  let mat = null;
  inner.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; let m = src.mats.get(o.material.uuid); if (!m) { m = new THREE.MeshLambertMaterial({ map: o.material.map }); src.mats.set(o.material.uuid, m); } o.material = m; mat = m; });
  const f = { g, body, torso: body, parts: {}, type: 'model', model: true, biped: src.rig === 'biped', mat, strike: src.strike, cur: null, actions: {}, key };
  if (src.animations.length) {
    f.mixer = new THREE.AnimationMixer(inner); const names = CLIP_SETS[key] || CLIP_DEFAULT;
    names.forEach((n, i) => { const c = src.animations[i]; if (!c) return; const a = f.mixer.clipAction(c); if (n === 'attack' || n === 'hit' || n === 'die') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } f.actions[n] = a; });
    const map = BONE_OF[src.rig]; inner.traverse(o => { if (o.isBone) for (const n in map) if (map[n].test(o.name) && !f.parts[n]) f.parts[n] = o; });
    setClip(f, 'idle'); f.mixer.update(Math.abs(g.id * 0.37) % 3);
  }
  return f;
}
function setClip(f, name, fade = 0.15, at = 0) {
  if (f.cur === name || !f.actions[name]) return; const a = f.actions[name], old = f.actions[f.cur];
  a.reset(); a.time = at; a.play(); if (old) a.crossFadeFrom(old, fade, false); f.cur = name;
}
/** Moves a model figure: picks the clip its monster's state calls for and steps the mixer. */
function animateModel(m, dt) {
  const f = m.fig; f.g.position.set(m.x, m.y, m.z);
  if (!f.mixer) { // a figure with no skeleton is moved whole: it bobs as it scuttles, rears to strike, rolls over dead
    const e = m.dead ? m.deadT * m.deadT : 0;
    f.body.position.y = Math.abs(Math.sin(m.phase * 1.4)) * 0.07 * m.moving - (m.mode === 'crouch' ? 0.12 : 0) + e * m.h * 0.5; f.body.rotation.z = Math.sin(m.phase * 1.4) * 0.06 * m.moving + e * Math.PI;
    f.body.rotation.x = m.atk >= 0 ? -0.45 * Math.sin(Math.min(1, m.atk * 1.4) * Math.PI) : m.mode === 'leap' ? -0.3 : -m.flinch * 0.25; return;
  }
  if (m.dead) setClip(f, 'die', 0.08);
  else if (m.atk >= 0) setClip(f, 'attack', 0.12, Math.max(0, f.strike - m.k.wind));
  else if (m.stun > 0 && f.actions.hit) setClip(f, 'hit', 0.06);
  else if (m.moving > 0.15 || m.mode === 'leap') { setClip(f, 'move'); f.actions.move.timeScale = m.k.stride || 1; }
  else setClip(f, 'idle', 0.25);
  f.mixer.update(dt);
}

const BUILD = {
  goblin() { const f = goblinBase(MM.goblin, MM.leather, 0.78), a = f.parts.armR; cyl(a, 0.11, 0.04, 0.8, MM.wood, 0, -0.72, 0.36, 1.3); for (let i = 0; i < 3; i++) cone(a, 0.03, 0.1, MM.iron, 0.09 * Math.cos(i * 2.1), -0.6 + 0.09 * Math.sin(i * 2.1), 0.66, 0, 0, i * 2.1 - 1.57, 4); cyl(f.torso, 0.03, 0.03, 0.75, MM.leather, 0, 0.42, 0.02, 0, 0, 0.7).scale.z = 5.5; return f; },
  archer() {
    const f = goblinBase(MM.goblindark, MM.clothGreen, 0.76), h = f.parts.head;
    ball(h, 0.22, 0.2, 0.22, MM.clothGreen, 0, 0.27, -0.05); cone(h, 0.16, 0.36, MM.clothGreen, 0, 0.5, -0.12, -0.6); cyl(h, 0.2, 0.26, 0.16, MM.clothGreen, 0, 0.06, -0.03); // a peaked hood and cowl
    const a = f.parts.armL, bow = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 4, 9, 2.2), MM.wood); bow.position.set(0, -0.68, 0.0); bow.rotation.set(0, Math.PI / 2, -1.1); bow.castShadow = true; a.add(bow); cyl(a, 0.006, 0.006, 1.1, MM.bone, 0, -0.68, 0.28, 0, 0, 0, 3);
    cyl(f.torso, 0.07, 0.06, 0.5, MM.leather, 0.14, 0.42, -0.22, 0, 0, 0.3); for (const dx of [0.17, 0.21, 0.25]) cyl(f.torso, 0.012, 0.012, 0.26, MM.bone, dx, 0.74, -0.22, 0, 0, 0.3, 3);
    return f;
  },
  chief() {
    const f = goblinBase(MM.goblin, MM.iron, 1.22), h = f.parts.head;
    ball(h, 0.22, 0.14, 0.22, MM.iron, 0, 0.33, 0); cyl(h, 0.225, 0.225, 0.05, MM.rust, 0, 0.27, 0); for (const sx of [-1, 1]) cone(h, 0.05, 0.4, MM.bone, sx * 0.2, 0.52, 0, 0, 0, sx * -0.5); // horned helm
    for (const sx of [-1, 1]) { ball(f.torso, 0.2, 0.13, 0.2, MM.iron, sx * 0.4, 0.66, 0); cone(f.torso, 0.05, 0.16, MM.rust, sx * 0.44, 0.82, 0); } ball(f.torso, 0.3, 0.2, 0.22, MM.clothRed, 0, -0.02, 0);
    const sh = cyl(f.parts.armL, 0.42, 0.42, 0.06, MM.darkwood, -0.14, -0.42, 0.12, 0, 0, Math.PI / 2, 9); cyl(f.parts.armL, 0.44, 0.44, 0.04, MM.iron, -0.13, -0.42, 0.12, 0, 0, Math.PI / 2, 9); ball(f.parts.armL, 0.07, 0.1, 0.1, MM.iron, -0.19, -0.42, 0.12);
    const a = f.parts.armR; cyl(a, 0.035, 0.04, 1, MM.wood, 0, -0.8, 0.36, 1.3); mk(a, 0.04, 0.5, 0.34, MM.iron, 0, -0.66, 0.92, 1.3); mk(a, 0.05, 0.2, 0.14, MM.rust, 0, -0.72, 0.72, 1.3);
    return f;
  },
  skeleton() {
    const f = humanoid({ skin: MM.bone, cloth: MM.bone, s: 1.02, bulk: 0.55 }), h = f.parts.head, t = f.torso;
    f.chest.visible = false; f.belly.visible = false; cyl(t, 0.03, 0.035, 0.66, MM.bone, 0, 0.3, -0.05); ball(t, 0.16, 0.08, 0.1, MM.bone, 0, 0, 0); // spine and hips
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.17 - i * 0.012, 0.018, 4, 8), MM.bone); r.position.set(0, 0.56 - i * 0.1, 0.02); r.rotation.x = Math.PI / 2; r.scale.y = 0.62; r.castShadow = true; t.add(r); }
    cyl(t, 0.02, 0.02, 0.56, MM.bone, 0, 0.6, 0, 0, 0, Math.PI / 2, 4);
    face(h, MM.void, 0.22, 0.065, 0.14); h.children[2].scale.set(0.09, 0.05, 0.07); ball(h, 0.025, 0.035, 0.01, MM.void, 0, 0.15, 0.17, 0); mk(h, 0.14, 0.03, 0.02, MM.void, 0, 0.07, 0.15);
    cyl(h, 0.24, 0.26, 0.04, MM.leather, 0, 0.33, 0.03); ball(h, 0.17, 0.11, 0.17, MM.leather, 0, 0.35, 0); // a miner's cap
    const a = f.parts.armR; cyl(a, 0.025, 0.03, 1, MM.wood, 0, -0.7, 0.4, 1.4); for (const sz of [-1, 1]) cone(a, 0.04, 0.34, MM.rust, 0, -0.6 + sz * 0.03, 0.86 + sz * 0.16, 1.4 + sz * 1.57, 0, 0, 4);
    return f;
  },
  ogre() {
    const f = humanoid({ skin: MM.ogre, cloth: MM.ogre, legs: MM.ogre, boot: MM.fur, s: 2.15, bulk: 1.5 }), h = f.parts.head, t = f.torso;
    ball(t, 0.5, 0.42, 0.44, MM.ogre, 0, 0.2, 0.1); ball(t, 0.56, 0.24, 0.36, MM.ogre, 0, 0.62, -0.03); cyl(t, 0.42, 0.52, 0.4, MM.fur, 0, -0.08, 0.02, 0, 0, 0, 8); // gut, shoulders, a fur kilt
    cyl(t, 0.04, 0.04, 1.1, MM.leather, 0, 0.42, 0.06, 0, 0, 0.8).scale.z = 9;
    h.children[1].scale.set(0.17, 0.17, 0.18); ball(h, 0.16, 0.09, 0.13, MM.ogre, 0, 0.07, 0.1); ball(h, 0.15, 0.05, 0.1, MM.ogre, 0, 0.27, 0.1);
    for (const sx of [-1, 1]) { cone(h, 0.03, 0.14, MM.bone, sx * 0.09, 0.14, 0.2); ball(h, 0.05, 0.07, 0.03, MM.ogre, sx * 0.17, 0.2, 0); } face(h, MM.eye, 0.22, 0.07, 0.17);
    const a = f.parts.armR; cyl(a, 0.2, 0.07, 1.7, MM.darkwood, 0, -0.98, 0.62, 1.2, 0, 0, 6); for (let i = 0; i < 4; i++) cone(a, 0.05, 0.16, MM.iron, 0.19 * Math.cos(i * 1.57), -0.78 + 0.1 * Math.sin(i * 1.57), 1.2, 0, 0, i * 1.57 - 1.57, 4);
    f.torso.rotation.x = 0.16; f.lean = 0.16; return f;
  },
  wolf() {
    const g = new THREE.Group(), body = pivot(g, 0, 0.85, 0), fur = MM.fur;
    ball(body, 0.27, 0.3, 0.42, fur, 0, 0.04, 0.34); ball(body, 0.22, 0.24, 0.42, fur, 0, 0, -0.3); cyl(body, 0.2, 0.24, 0.5, fur, 0, 0.02, 0.02, Math.PI / 2); ball(body, 0.2, 0.16, 0.3, fur, 0, 0.26, 0.3); // chest, haunch, ruff
    const head = pivot(body, 0, 0.18, 0.72); ball(head, 0.17, 0.16, 0.2, fur, 0, 0.04, 0.12); cyl(head, 0.05, 0.1, 0.3, fur, 0, -0.02, 0.4, Math.PI / 2); ball(head, 0.04, 0.03, 0.03, MM.void, 0, 0.0, 0.56, 0);
    for (const sx of [-1, 1]) { cone(head, 0.06, 0.18, fur, sx * 0.11, 0.24, 0.04, 0, 0, sx * -0.2, 4); ball(head, 0.025, 0.02, 0.015, MM.eye, sx * 0.09, 0.09, 0.28, 0); cone(head, 0.015, 0.07, MM.bone, sx * 0.05, -0.1, 0.46, Math.PI, 0, 0, 4); }
    const tail = pivot(body, 0, 0.1, -0.68); cyl(tail, 0.03, 0.08, 0.6, fur, 0, -0.14, -0.24, 1.0);
    const leg = (x, z) => { const p = pivot(body, x, -0.16, z); cyl(p, 0.09, 0.055, 0.4, fur, 0, -0.18, 0); cyl(p, 0.05, 0.04, 0.36, fur, 0, -0.5, 0.02); ball(p, 0.06, 0.04, 0.08, fur, 0, -0.67, 0.04); return p; };
    return { g, body, torso: body, parts: { head, legL: leg(-0.2, 0.48), legR: leg(0.2, 0.48), armL: leg(-0.2, -0.5), armR: leg(0.2, -0.5), tail }, type: 'beast' };
  },
  spider() {
    const g = new THREE.Group(), body = pivot(g, 0, 0.55, 0), c = MM.chitin;
    ball(body, 0.36, 0.24, 0.38, c, 0, 0, 0.1); ball(body, 0.56, 0.42, 0.64, c, 0, 0.16, -0.8); ball(body, 0.2, 0.1, 0.26, MM.gore, 0, 0.5, -0.8); for (let i = 0; i < 5; i++) cone(body, 0.03, 0.14, c, (i - 2) * 0.16, 0.5 - Math.abs(i - 2) * 0.06, -1.2, -1.2, 0, 0, 4);
    const head = pivot(body, 0, 0, 0.45); ball(head, 0.2, 0.15, 0.17, c, 0, 0, 0.1); for (let i = 0; i < 6; i++) ball(head, 0.03, 0.03, 0.02, MM.eyeRed, -0.125 + i * 0.05, 0.05 + (i % 2) * 0.06, 0.24, 0);
    for (const sx of [-1, 1]) cone(head, 0.035, 0.24, MM.bone, sx * 0.09, -0.16, 0.24, Math.PI - 0.3);
    const parts = { head };
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, k = i % 4, p = pivot(body, side * 0.3, 0.1, 0.3 - k * 0.22); p.rotation.y = side * (0.6 - k * 0.4);
      cyl(p, 0.03, 0.045, 0.86, c, side * 0.36, 0.24, 0, 0, 0, side * -0.95, 5); cyl(p, 0.012, 0.03, 0.92, c, side * 0.78, 0.04, 0, 0, 0, side * 0.12, 5); ball(p, 0.045, 0.045, 0.045, c, side * 0.72, 0.5, 0, 0);
      parts['leg' + i] = p;
    }
    return { g, body, torso: body, parts, type: 'spider' };
  },
};
const KINDS = {
  goblin: { name: 'Goblin', hp: 16, dmg: [3, 6], speed: 4.3, reach: 1.9, cd: 1.5, wind: 0.45, xp: 12, gold: [6, 14], r: 0.55, h: 1.4, weight: 1, ai: 'melee' },
  archer: { name: 'Goblin Archer', hp: 12, dmg: [3, 6], speed: 3.9, range: 22, keep: 11, cd: 2.5, wind: 0.6, xp: 14, gold: [6, 14], r: 0.55, h: 1.4, weight: 1, ai: 'ranged' },
  wolf: { name: 'Dire Wolf', hp: 20, dmg: [4, 8], speed: 6.6, reach: 2.2, cd: 1.6, wind: 0.3, xp: 20, gold: [0, 0], r: 0.75, h: 1.1, weight: 1.2, ai: 'pounce', leap: 9 },
  spider: { name: 'Cave Spider', hp: 18, dmg: [3, 6], speed: 5, reach: 2.1, cd: 2, wind: 0.35, xp: 18, gold: [2, 8], r: 0.85, h: 0.8, weight: 0.9, ai: 'pounce', leap: 8, hop: 6, poison: true },
  skeleton: { name: 'Risen Miner', hp: 34, dmg: [6, 10], speed: 2.9, reach: 2.1, cd: 1.9, wind: 0.6, xp: 30, gold: [10, 20], r: 0.5, h: 1.85, weight: 1.4, ai: 'melee', arrowResist: 0.5, bone: true, stride: 1.5 },
  chief: { name: 'Goblin Chief', hp: 80, dmg: [11, 17], speed: 3.4, reach: 2.5, cd: 2.3, wind: 0.9, xp: 80, gold: [60, 90], r: 0.8, h: 2.1, weight: 2.6, ai: 'melee', loud: true },
  ogre: { name: 'Ogre', hp: 300, dmg: [28, 42], speed: 4.4, reach: 3.6, cd: 2.4, wind: 0.8, xp: 400, gold: [150, 250], r: 1.4, h: 3.9, weight: 6, ai: 'melee', loud: true, stride: 1.6 },
};

function initActors() {
  for (const k of ['goblin', 'goblindark', 'ogre', 'fur', 'chitin', 'bone', 'leather', 'iron', 'rust', 'wood', 'darkwood', 'gore', 'skin', 'clothRed', 'clothBlue', 'clothGreen', 'clothTan', 'clothPurple', 'clothBrown', 'clothWhite', 'clothGold'])
    MM[k] = new THREE.MeshLambertMaterial({ map: TEX[k] });
  MM.eye = eyeMat(0xffe040); MM.ice = eyeMat(0xb0e4ff); MM.eyeRed = eyeMat(0xff2020); MM.void = eyeMat(0x0a0808);
  PS.spark = new PSys(1400, 0.3, TEX.glow, true); PS.glow = new PSys(700, 1.5, TEX.glow, true); PS.blood = new PSys(1600, 0.11, TEX.drop, false);
  initDecals();
  // the people of the town
  const folk = (x, z, yaw, o, act, label) => {
    let f = modelFig(o.model, o.tall || 1.75);
    if (!f) { // no model packed: the built figure stands in
      f = humanoid(o); const h = f.parts.head; face(h, MM.void, 0.22, 0.06, 0.15); cone(h, 0.025, 0.07, o.skin, 0, 0.17, 0.18, 1.6, 0, 0, 4);
      if (o.hat) { cyl(h, 0.27, 0.29, 0.03, o.hat, 0, 0.33, 0); ball(h, 0.17, 0.12, 0.17, o.hat, 0, 0.36, 0); }
      if (o.hair) ball(h, 0.175, 0.15, 0.18, o.hair, 0, 0.27, -0.03);
      if (o.skirt) cyl(f.torso, 0.24, 0.42, 0.82, o.skirt, 0, -0.38, 0, 0, 0, 0, 8);
    } else if (o.talk) setClip(f, 'talk');
    f.g.position.set(x, 0, z); f.g.rotation.y = yaw; R.valley.add(f.g); addCircle(x, z, 0.5);
    NPCS.push(f); SPOTS.push({ area: 'valley', x, z, r: 3, label, act });
    return f;
  };
  folk(2.6, 44, Math.PI, { model: 'reeve', tall: 1.72, skin: MM.skin, cloth: MM.clothBlue, sleeve: MM.clothBlue, legs: MM.clothBrown, boot: MM.leather, hat: MM.clothBlue }, 'reeve', 'Speak with Reeve Halvard');
  folk(-9.5, 61.5, 1.4, { model: 'man', tall: 1.78, skin: MM.skin, cloth: MM.clothTan, sleeve: MM.clothTan, legs: MM.clothBrown, boot: MM.leather, hair: MM.clothBrown }, 'folk:0', 'Speak with the well-keeper');
  folk(9, 60, Math.PI, { model: 'woman', tall: 1.65, talk: true, skin: MM.skin, cloth: MM.clothRed, sleeve: MM.clothWhite, skirt: MM.clothGreen, legs: MM.clothTan, boot: MM.leather, hair: MM.clothGold }, 'folk:1', 'Speak with the stallholder');
  folk(-14, 76.5, -0.6, { model: 'woman', tall: 1.6, skin: MM.skin, cloth: MM.clothWhite, sleeve: MM.clothWhite, skirt: MM.clothWhite, legs: MM.clothWhite, boot: MM.leather, hair: MM.clothBrown }, 'folk:2', 'Speak with the acolyte');
  folk(4, 31.8, 0, { model: 'man', tall: 1.84, talk: true, skin: MM.skin, cloth: MM.iron, sleeve: MM.iron, legs: MM.leather, boot: MM.leather, hat: MM.iron }, 'folk:3', 'Speak with the gate guard');
}
const NPCS = [];

function spawnMonster(kind, area, x, z, pack, opts = {}) {
  const k = KINDS[kind], fig = modelFig(kind, k.h) || BUILD[kind](), scale = opts.scale || 1;
  if (scale !== 1) fig.g.scale.multiplyScalar(scale);
  const hp = Math.round(k.hp * tune.monster_hp_scale * (opts.hp || 1) * (kind === 'ogre' ? tune.ogre_power : 1));
  const m = { kind, k, name: opts.name || k.name, area, x, z, y: groundH(area, x, z), yaw: rng() * 6.28, hp, maxHp: hp, pack, fig, r: k.r * scale, h: k.h * scale,
    awake: false, dead: false, atk: -1, struck: false, cool: 0.5 + rng(), stun: 0, flinch: 0, kbx: 0, kbz: 0, phase: rng() * 6, moving: 0, mode: 'chase', modeT: 0, vy: 0, air: 0, dmgMul: opts.dmg || 1, homeX: x, homeZ: z, boss: !!opts.boss, bleed: [], idle: rng() * 6 };
  fig.g.position.set(x, m.y, z); R.dyn[area].add(fig.g); state.monsters.push(m); return m;
}
function wakePack(m) { for (const o of state.monsters) if (o.pack === m.pack && !o.awake && !o.dead) { o.awake = true; o.cool = 0.3 + rng() * 1.2; } if (m.k.loud) SFX.roar(); else SFX.growl(); }

function sever(m, name, dx, dz, force) {
  const part = m.fig.parts[name]; if (!part || part.userData.gone) return false;
  part.userData.gone = true; const wp = new THREE.Vector3(); part.getWorldPosition(wp);
  if (m.fig.model) { // the joint closes to a stump and the limb flies off as a piece of the same hide
    const head = name === 'head', len = m.h * (head ? 0.2 : 0.34), geo = head ? new THREE.SphereGeometry(len * 0.62, 7, 5) : new THREE.CylinderGeometry(len * 0.2, len * 0.14, len, 6);
    const limb = new THREE.Mesh(geo, m.fig.mat); limb.castShadow = true; limb.position.copy(wp); R.dyn[m.area].add(limb);
    const cap = new THREE.Mesh(boxGeo(0.3, 0.3, 0.3), m.k.bone ? MM.bone : MM.gore); cap.scale.setScalar(len * 0.9); cap.position.y = head ? -len * 0.5 : len * 0.5; limb.add(cap);
    if (!m.k.bone) m.bleed.push({ part: part.parent, lx: part.position.x, ly: part.position.y, lz: part.position.z, t: 2.5 });
    part.scale.setScalar(0.0001);
    addGib(limb, m.area, dx * force + (vrng() - 0.5) * 4, 3 + vrng() * 5, dz * force + (vrng() - 0.5) * 4, !m.k.bone); bloodBurst(wp.x, wp.y, wp.z, dx, dz, 26, m.k.bone); return true;
  }
  const stump = part.parent; mk(stump, 0.16, 0.1, 0.16, m.k.bone ? MM.bone : MM.gore, part.position.x, part.position.y, part.position.z);
  addGib(part, m.area, dx * force + (vrng() - 0.5) * 4, 3 + vrng() * 5, dz * force + (vrng() - 0.5) * 4, !m.k.bone);
  bloodBurst(wp.x, wp.y, wp.z, dx, dz, 26, m.k.bone);
  if (!m.k.bone) m.bleed.push({ part: stump, lx: part.position.x, ly: part.position.y, lz: part.position.z, t: 2.5 });
  return true;
}
function hurtMonster(m, dmg, info) { // info: { dx, dz, kind: 'melee'|'arrow'|'spell', heavy, hero, explosive, crit }
  if (m.dead) return;
  if (info.kind === 'arrow' && m.k.arrowResist) dmg *= m.k.arrowResist;
  dmg = Math.max(1, Math.round(dmg)); m.hp -= dmg;
  if (!m.awake) wakePack(m);
  const cy = m.y + m.h * 0.6, w = m.k.weight;
  bloodBurst(m.x, cy, m.z, info.dx, info.dz, Math.min(40, 6 + dmg * 1.2), m.k.bone);
  const kb = tune.knockback * (info.heavy ? 1.5 : 1) * Math.min(2, 0.5 + dmg / 12) / w;
  m.kbx += info.dx * kb; m.kbz += info.dz * kb; m.flinch = 1; m.stun = Math.max(m.stun, (info.heavy ? 0.45 : 0.22) / Math.sqrt(w));
  if (m.atk >= 0 && !m.struck && w < 2) { m.atk = -1; m.cool = 0.5; } // a solid blow breaks a small monster's swing
  events.push({ t: 'hit', kind: m.kind, dmg });
  if (m.hp <= 0) { killMonster(m, dmg, info); return; }
  if (dmg >= m.maxHp * 0.35 && (m.fig.type === 'biped' || m.fig.biped) && rng() < tune.sever_chance * 0.5) { // maimed, and fighting on
    const arm = rng() < 0.5 ? 'armL' : 'armR'; if (sever(m, arm, info.dx, info.dz, 5) && arm === 'armR') m.dmgMul *= 0.6; SFX.squelch();
  }
}
function killMonster(m, dmg, info) {
  m.dead = true; m.deadT = 0; m.atk = -1; const k = m.k, cy = m.y + m.h * 0.55;
  const burst = info.explosive || (info.kind === 'spell' && dmg >= m.maxHp * tune.burst_overkill) || (-m.hp > m.maxHp * 0.8);
  const names = Object.keys(m.fig.parts).filter(n => !m.fig.parts[n].userData.gone && n !== 'tail');
  if (burst) {
    for (const n of names) sever(m, n, info.dx, info.dz, 3 + vrng() * 7);
    goreChunks(m.area, m.x, cy, m.z, 5 + Math.round(k.weight * 2), k.bone); bloodBurst(m.x, cy, m.z, info.dx, info.dz, 90, k.bone);
    if (!k.bone) for (let i = 0; i < 4; i++) addDecal(m.x + (vrng() - 0.5) * 2.4 * m.r, groundH(m.area, m.x, m.z), m.z + (vrng() - 0.5) * 2.4 * m.r, 0, 1, 0, 0.8 + vrng() * 0.9);
    m.fig.g.parent.remove(m.fig.g); m.gone = true; SFX.squelch(); SFX.heavy();
  } else {
    if (rng() < tune.sever_chance) { const pick = info.crit && m.fig.parts.head && !m.fig.parts.head.userData.gone ? 'head' : names[Math.floor(rng() * names.length)]; sever(m, pick, info.dx, info.dz, 6); if (rng() < 0.4) sever(m, names[Math.floor(rng() * names.length)], info.dx, info.dz, 5); SFX.squelch(); }
    bloodBurst(m.x, cy, m.z, info.dx, info.dz, 40, k.bone);
    m.fallDir = Math.atan2(info.dx, info.dz); SFX.die();
  }
  onMonsterKilled(m, info); // party.js: experience, gold, loot, the portraits' gladness
}

function updateMonsters(dt) {
  for (const n of NPCS) if (n.mixer) n.mixer.update(dt);
  const P = state.pos, area = state.area, list = state.monsters;
  for (const m of list) {
    if (m.gone || m.area !== area) continue;
    const f = m.fig, k = m.k;
    for (const b of m.bleed) if (b.t > 0) { b.t -= dt; if (vrng() < 0.6) { const v = new THREE.Vector3(b.lx, b.ly, b.lz); b.part.localToWorld(v); PS.blood.spawn(v.x, v.y, v.z, (vrng() - 0.5) * 2, 1.5 + vrng() * 2.5, (vrng() - 0.5) * 2, 2, 0.5, 0.01, 0.02, 20); } }
    if (m.dead) { // the body goes down and stays
      if (f.model) { if (!m.gone && (m.deadT < 1 || (m.dieT = (m.dieT || 0) + dt) < 5)) { if (m.deadT === 0) f.g.rotation.y = m.fallDir + Math.PI; animateModel(m, dt); } }
      if (m.deadT < 1) {
        m.deadT = Math.min(1, m.deadT + dt * 2.4); const e = m.deadT * m.deadT;
        if (f.model) { /* its own clip carries it down */ }
        else if (f.type === 'biped') { f.g.rotation.set(0, m.fallDir, 0); f.body.rotation.x = -e * 1.5; f.body.position.y = e * 0.12; }
        else { f.body.rotation.z = e * 1.5; f.body.position.y = lerp(f.type === 'spider' ? 0.55 : 0.85, 0.3, e); }
        if (m.deadT >= 1 && !k.bone) addDecal(m.x, groundH(m.area, m.x, m.z), m.z, 0, 1, 0, 0.9 + m.r);
      }
      continue;
    }
    let dx = P.x - m.x, dz = P.z - m.z; const d = Math.hypot(dx, dz) || 0.001; dx /= d; dz /= d;
    m.flinch = Math.max(0, m.flinch - dt * 4); m.cool -= dt; m.stun -= dt;
    if (!m.awake) {
      if (d < tune.aggro_range * (k.ai === 'ranged' ? 1.1 : 1) && (area !== 'mine' || (d < 22 && mineSight(m.x, m.z, P.x, P.z)))) wakePack(m);
      m.idle += dt; m.moving = 0; f.g.rotation.y = m.yaw + Math.sin(m.idle * 0.4) * 0.5;
      animate(m, dt); continue;
    }
    // shoved by blows
    let mx = m.kbx * dt, mz = m.kbz * dt; const damp = Math.exp(-7 * dt); m.kbx *= damp; m.kbz *= damp;
    let speed = 0, sx = 0, sz = 0; const edge = d - m.r, sp = k.speed * tune.monster_speed_scale;
    if (m.stun <= 0) {
      const want = Math.atan2(dx, dz); let dy = want - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += clamp(dy, -6 * dt, 6 * dt);
      if (m.atk >= 0) { // winding up, then the blow
        const total = k.wind + 0.3; m.atk += dt / total;
        if (!m.struck && m.atk >= k.wind / total) {
          m.struck = true;
          if (k.ai === 'ranged') { shootAtParty(m); }
          else if (edge < k.reach + 1 && Math.abs(dy) < 1.2) monsterStrikes(m);
        }
        if (m.atk >= 1) { m.atk = -1; m.cool = k.cd * (0.8 + rng() * 0.4); }
      } else if (k.ai === 'ranged') {
        const sees = area !== 'mine' || mineSight(m.x, m.z, P.x, P.z);
        if (edge > k.range || !sees) { sx = dx; sz = dz; speed = sp; }
        else if (edge < k.keep - 3) { sx = -dx; sz = -dz; speed = sp * 0.9; }
        else { sx = -dz * (m.pack % 2 ? 1 : -1); sz = dx * (m.pack % 2 ? 1 : -1); speed = sp * 0.25; }
        if (m.cool <= 0 && sees && edge < k.range) { m.atk = 0; m.struck = false; }
      } else if (k.ai === 'pounce') {
        m.modeT -= dt;
        if (m.mode === 'chase') {
          if (edge < k.leap && edge > 2.5 && m.cool <= 0) { m.mode = 'crouch'; m.modeT = 0.35; }
          else if (edge <= k.reach * 0.8) { if (m.cool <= 0) { m.atk = 0; m.struck = false; } }
          else { sx = dx; sz = dz; speed = sp; }
        } else if (m.mode === 'crouch') { if (m.modeT <= 0) { m.mode = 'leap'; m.modeT = 0.7; m.lx = dx; m.lz = dz; m.vy = k.hop || 3.5; m.air = 0.01; SFX.growl(); } }
        else if (m.mode === 'leap') {
          sx = m.lx; sz = m.lz; speed = sp * 2.3;
          if (edge < 1.3) { monsterStrikes(m); m.mode = 'back'; m.modeT = 0.9 + rng() * 0.6; m.cool = k.cd; }
          else if (m.modeT <= 0) { m.mode = 'chase'; m.cool = k.cd * 0.6; }
        } else { sx = -dx * 0.6 - dz * 0.8; sz = -dz * 0.6 + dx * 0.8; speed = sp * 0.8; if (m.modeT <= 0) m.mode = 'chase'; }
      } else { // melee
        if (edge <= k.reach * 0.85) { if (m.cool <= 0) { m.atk = 0; m.struck = false; if (k.loud) SFX.roar(); } }
        else { sx = dx; sz = dz; speed = sp; }
      }
    }
    if (speed > 0) { // keep a little room between bodies
      for (const o of list) { if (o === m || o.dead || o.area !== area || !o.awake) continue; const ox = m.x - o.x, oz = m.z - o.z, od = Math.hypot(ox, oz), min = m.r + o.r + 0.2; if (od < min && od > 0.01) { sx += ox / od * (min - od) * 1.5; sz += oz / od * (min - od) * 1.5; } }
      const sl = Math.hypot(sx, sz) || 1; mx += sx / sl * speed * dt; mz += sz / sl * speed * dt;
    }
    if (edge < 0.9 && speed > 0 && m.mode !== 'leap') { mx -= dx * (0.9 - edge) * 0.5; mz -= dz * (0.9 - edge) * 0.5; }
    moveCircle(area, m, m.x + mx, m.z + mz, Math.min(m.r, 0.9));
    const gy = groundH(area, m.x, m.z);
    if (m.air > 0) { m.vy -= 20 * dt; m.air += m.vy * dt; if (m.air <= 0) { m.air = 0; m.vy = 0; } }
    m.y = gy + m.air; m.moving = lerp(m.moving, speed > 0.3 ? Math.min(1, speed / 4) : 0, Math.min(1, dt * 10)); m.phase += dt * (4 + speed * 1.7);
    f.g.rotation.y = m.yaw; animate(m, dt);
  }
}
function animate(m, dt = STEP) {
  if (m.fig.model) { animateModel(m, dt); return; }
  const f = m.fig, p = f.parts, s = Math.sin(m.phase), mv = m.moving, fl = m.flinch;
  f.g.position.set(m.x, m.y, m.z);
  if (f.type === 'biped') {
    p.legL.rotation.x = s * 0.75 * mv; p.legR.rotation.x = -s * 0.75 * mv; p.armL.rotation.x = -s * 0.5 * mv - 0.1;
    f.body.rotation.x = -fl * 0.45; f.body.position.y = Math.abs(Math.cos(m.phase)) * 0.05 * mv; f.torso.rotation.x = (f.lean || 0) + (m.atk >= 0 ? -0.2 : 0);
    const total = m.k.wind + 0.3, w = m.k.wind / total;
    if (m.atk >= 0) { p.armR.rotation.x = m.atk < w ? -lerp(0.2, 3, m.atk / w) : -lerp(3, 0.5, Math.min(1, (m.atk - w) / (1 - w) * 2.5)); f.torso.rotation.y = m.atk < w ? -0.5 * m.atk / w : 0.4; if (m.kind === 'archer') { p.armL.rotation.x = -1.5; p.armR.rotation.x = -1.3; } }
    else { p.armR.rotation.x = s * 0.5 * mv - 0.2; f.torso.rotation.y = 0; }
    p.head.rotation.x = fl * 0.4; p.head.rotation.y = m.awake ? 0 : Math.sin(m.idle * 0.7) * 0.5;
  } else if (f.type === 'beast') {
    const run = m.mode === 'leap' ? 2 : 1;
    p.legL.rotation.x = s * 0.8 * mv * run; p.legR.rotation.x = -s * 0.8 * mv * run; p.armL.rotation.x = -s * 0.8 * mv * run; p.armR.rotation.x = s * 0.8 * mv * run;
    f.body.rotation.x = m.mode === 'crouch' ? 0.25 : m.mode === 'leap' ? -0.3 : -fl * 0.3; f.body.position.y = 0.85 - (m.mode === 'crouch' ? 0.22 : 0);
    p.head.rotation.x = m.atk >= 0 ? -0.5 + Math.sin(m.atk * 9) * 0.5 : 0; p.tail.rotation.y = Math.sin(m.phase * 0.7) * 0.4;
  } else {
    for (let i = 0; i < 8; i++) { const lp = p['leg' + i]; if (lp.userData.gone) continue; const side = i < 4 ? -1 : 1, k = i % 4; lp.rotation.y = side * (0.6 - k * 0.4) + Math.sin(m.phase * 1.4 + i * 1.7) * 0.35 * mv; lp.rotation.z = side * Math.max(0, Math.sin(m.phase * 1.4 + i * 1.7)) * 0.3 * mv; }
    f.body.position.y = 0.55 - (m.mode === 'crouch' ? 0.25 : 0) + fl * 0.1; f.body.rotation.x = m.atk >= 0 ? -0.4 : m.mode === 'leap' ? -0.3 : 0;
  }
}

// ---- Arrows, bolts and shards in flight ---------------------------------------------------------
function spawnProjectile(o) {
  let mesh;
  if (o.kind === 'arrow' || o.kind === 'earrow') { mesh = new THREE.Group(); mk(mesh, 0.04, 0.04, 1, MM.wood); mk(mesh, 0.1, 0.1, 0.14, MM.iron, 0, 0, 0.5); mk(mesh, 0.14, 0.02, 0.2, MM.clothWhite, 0, 0, -0.45); }
  else if (o.kind === 'shard') { mesh = mk(new THREE.Group(), 0.1, 0.1, 0.8, MM.ice).parent; }
  else { mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: o.color || 0xff9030, blending: THREE.AdditiveBlending, depthWrite: false })); mesh.scale.setScalar(o.size || 1.2); }
  mesh.position.set(o.x, o.y, o.z); R.dyn[o.area].add(mesh);
  if (mesh.isGroup) mesh.lookAt(o.x + o.vx, o.y + o.vy, o.z + o.vz);
  state.projectiles.push(Object.assign({ mesh, life: 3, grav: 0, radius: 0.3 }, o));
}
function shootAtParty(m) {
  const P = state.pos, sy = m.y + m.h * 0.8, ty = groundH(m.area, P.x, P.z) + 1.3, dx = P.x - m.x, dz = P.z - m.z, d = Math.hypot(dx, dz), sp = 26, t = d / sp;
  const spread = 0.05; SFX.bow();
  spawnProjectile({ kind: 'earrow', area: m.area, x: m.x + dx / d * 0.6, y: sy, z: m.z + dz / d * 0.6, vx: dx / t + (rng() - 0.5) * sp * spread, vy: (ty - sy) / t + 0.5 * 9 * t, vz: dz / t + (rng() - 0.5) * sp * spread, grav: 9, dmg: m, friendly: false });
}
function updateProjectiles(dt) {
  const P = state.pos;
  for (const p of state.projectiles) {
    if (p.dead) continue;
    p.life -= dt; p.vy -= p.grav * dt; const steps = 3;
    for (let s = 0; s < steps && !p.dead; s++) {
      p.x += p.vx * dt / steps; p.y += p.vy * dt / steps; p.z += p.vz * dt / steps;
      if (p.friendly) {
        for (const m of state.monsters) { if (m.dead || m.area !== p.area) continue; if (Math.hypot(m.x - p.x, m.z - p.z) < m.r + p.radius && p.y > m.y - 0.2 && p.y < m.y + m.h + 0.3) { p.dead = true; projectileHits(p, m); break; } }
      } else if (Math.hypot(P.x - p.x, P.z - p.z) < 0.75 && p.y < state.eyeY + 0.5 && p.y > state.eyeY - 1.9) { p.dead = true; monsterStrikes(p.dmg, true); }
      if (!p.dead && (p.life <= 0 || pointBlocked(p.area, p.x, p.y, p.z))) { p.dead = true; projectileHits(p, null); }
    }
    p.mesh.position.set(p.x, p.y, p.z);
    if (p.trail) { const c = p.trail; for (let i = 0; i < 2; i++) PS.spark.spawn(p.x + (vrng() - 0.5) * 0.3, p.y + (vrng() - 0.5) * 0.3, p.z + (vrng() - 0.5) * 0.3, (vrng() - 0.5) * 1.5, vrng() * 1.5, (vrng() - 0.5) * 1.5, 0.5, c[0], c[1], c[2], -1); if (p.light) { p.light.position.set(p.x, p.y, p.z); p.light.userData.t = 0.25; p.light.userData.max = 0.25; } }
    if (p.dead) {
      if (p.kind === 'arrow' || p.kind === 'earrow') { if (!p.stuck) p.mesh.parent.remove(p.mesh); }
      else p.mesh.parent.remove(p.mesh);
    }
  }
  state.projectiles = state.projectiles.filter(p => !p.dead);
}

// ---- Fires, loot, and everything that only moves to be seen ---------------------------------------
function updateEffects(dt, time) {
  const P = state.pos;
  for (const f of FLAMES) {
    if (f.area !== state.area || Math.hypot(f.x - P.x, f.z - P.z) > 60) continue;
    for (let i = 0; i < 2; i++) PS.glow.spawn(f.x + (vrng() - 0.5) * f.size * 0.7, f.y, f.z + (vrng() - 0.5) * f.size * 0.7, (vrng() - 0.5) * 0.4, 1.2 + vrng() * 1.6 * f.size, (vrng() - 0.5) * 0.4, 0.35 + vrng() * 0.3, 1, 0.42 + vrng() * 0.2, 0.08, 0);
    if (vrng() < 0.3) PS.spark.spawn(f.x, f.y + 0.3, f.z, (vrng() - 0.5) * 1.5, 2 + vrng() * 3, (vrng() - 0.5) * 1.5, 1.2, 1, 0.6, 0.2, -1);
  }
  for (const l of R.fxLights) l.userData.t -= dt;
  PS.spark.update(dt); PS.glow.update(dt); PS.blood.update(dt, bloodLands(state.area));
  updateGibs(dt);
  for (const l of state.loot) { l.mesh.rotation.y += dt * 1.5; l.mesh.children[0].position.y = 0.35 + Math.sin(time * 3 + l.x) * 0.08; }
  for (const c of CHESTS) { const open = state.opened[c.id]; c.lid.rotation.x = lerp(c.lid.rotation.x, open ? -1.9 : 0, Math.min(1, dt * 6)); }
  NPCS.forEach((f, i) => { f.torso.rotation.y = Math.sin(time * 0.6 + i * 2) * 0.12; f.parts.head.rotation.y = Math.sin(time * 0.4 + i) * 0.3; f.parts.armL.rotation.x = Math.sin(time * 0.8 + i) * 0.06; });
}
function dropLoot(area, x, z, item) {
  const g = new THREE.Group(), col = new THREE.Color(RARITY[item.rarity || 0][1]);
  const sack = mk(g, 0.5, 0.45, 0.5, MM.leather, 0, 0.35, 0, 0, 0.6, 0); mk(sack, 0.2, 0.16, 0.2, MM.clothTan, 0, 0.3, 0);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 7, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = 3.6; g.add(beam);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: col, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.y = 0.5; s.scale.setScalar(1.6); g.add(s);
  g.position.set(x, groundH(area, x, z), z); R.dyn[area].add(g); state.loot.push({ area, x, z, item, mesh: g });
}
function clearActors() {
  for (const k of ['valley', 'mine']) { const g = R.dyn[k]; while (g.children.length) g.remove(g.children[0]); }
  PS.spark.clear(); PS.glow.clear(); PS.blood.clear(); clearDecals();
}

// ---- The figures scene: every monster kind side by side, for the outline check -------------------
let FIG = null;
function drawFigures(time) {
  if (!FIG) {
    FIG = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(30, W / H, 0.1, 100), list: [] };
    FIG.scene.background = new THREE.Color(0x8fb4d8); FIG.scene.add(new THREE.HemisphereLight(0xffffff, 0x556644, 1.6)); const d = new THREE.DirectionalLight(0xfff0d0, 2.2); d.position.set(4, 8, 6); FIG.scene.add(d);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), lam('grass')); ground.rotation.x = -Math.PI / 2; ground.geometry.attributes.uv.array.forEach((v, i, a) => a[i] = v * 8); FIG.scene.add(ground);
    const xs = [-9.4, -7.2, -4.8, -2.4, 0.2, 3, 7]; let i = 0;
    for (const kind of ['goblin', 'archer', 'wolf', 'spider', 'skeleton', 'chief', 'ogre']) { const f = modelFig(kind, KINDS[kind].h) || BUILD[kind](); f.g.position.set(xs[i], 0, 0); f.g.rotation.y = 0.5; FIG.scene.add(f.g); FIG.list.push({ kind, x: xs[i], h: KINDS[kind].h }); i++; }
    FIG.cam.position.set(-0.6, 3.2, 24); FIG.cam.lookAt(-0.6, 1.9, 0);
  }
  setView(0, 0, W, H); present(FIG.scene, FIG.cam, time, {});
  return FIG.list.map(f => { const v = new THREE.Vector3(f.x, 0, 0).project(FIG.cam); return { name: KINDS[f.kind].name, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; });
}
