// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// The rooms behind the town's doors: each a small lit scene with its keeper, shown in the view while you deal there.
'use strict';

const ROOMS = {};
const KEEPERS = { // who stands behind each counter: name, portrait face, portrait trade colour
  shop: { name: 'Orlen the Armsmonger', face: 2, tint: 'smith', title: 'The Armsmonger' },
  hall: { name: 'Mistress Varga', face: 5, tint: 'master', title: 'The Training Hall' },
  guild: { name: 'Sage Ilmar', face: 7, tint: 'sage', title: 'The Guild of the Art' },
  temple: { name: 'Sister Maren', face: 3, tint: 'sister', title: 'The Temple of the Dawn' },
};
function buildRoom(type) {
  const scene = new THREE.Scene(), G = newG(), lights = [], X = 7, Z = -11, HT = type === 'temple' ? 6.5 : 4.2;
  scene.background = new THREE.Color(0x060403);
  const cam = new THREE.PerspectiveCamera(40, 1.6, 0.1, 60); cam.position.set(-1, 1.65, -0.8);
  const style = { shop: ['wood', 'dirt', 'darkwood'], hall: ['brick', 'straw', 'wood'], guild: ['stone', 'wood', 'darkwood'], temple: ['stone', 'cobble', 'stone'] }[type], wall = G[style[0]];
  G[style[1]].quad([-X, 0, 2], [X, 0, 2], [X, 0, Z], [-X, 0, Z], 5, 5);
  G[style[2]].quad([-X, HT, Z], [X, HT, Z], [X, HT, 2], [-X, HT, 2], 4, 4);
  wall.quad([-X, 0, Z], [X, 0, Z], [X, HT, Z], [-X, HT, Z], 5, HT / 3); wall.quad([-X, 0, 2], [-X, 0, Z], [-X, HT, Z], [-X, HT, 2], 5, HT / 3); wall.quad([X, 0, Z], [X, 0, 2], [X, HT, 2], [X, HT, Z], 5, HT / 3);
  for (let z = -1; z > Z; z -= 2.6) G.darkwood.box(0, HT - 0.18, z, X * 2, 0.34, 0.34);
  for (const x of [-X + 0.2, X - 0.2]) for (let z = -1; z > Z; z -= 5) G.darkwood.box(x, HT / 2, z, 0.36, HT, 0.36);
  const glow = (x, y, z, color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, y, z); s.scale.set(size, size, 1); scene.add(s); return s; };
  const light = (x, y, z, color, power, range) => { const l = new THREE.PointLight(color, power, range, 1.5); l.position.set(x, y, z); l.userData.base = power; scene.add(l); lights.push(l); return l; };
  const candle = (x, y, z) => { G.bone.prism(x, y, z, 0.04, 0.22, 5); glow(x, y + 0.32, z, 0xffc060, 0.5); };
  const counter = (x, z, w) => { G.darkwood.box(x, 0.5, z, w, 1, 0.9); G.wood.box(x, 1.04, z, w + 0.2, 0.1, 1.1); };
  const shelf = (x, z, w, rows, stock) => { // against the back wall
    G.darkwood.box(x - w / 2, 1.5, z, 0.12, 3, 0.5); G.darkwood.box(x + w / 2, 1.5, z, 0.12, 3, 0.5);
    for (let r = 0; r < rows; r++) { const y = 0.6 + r * 0.72; G.wood.box(x, y, z, w, 0.08, 0.5); stock(x, y + 0.04, z, w, r); }
  };
  const jars = (x, y, z, w, r) => { for (let i = 0; i < w / 0.42 - 1; i++) { const px = x - w / 2 + 0.35 + i * 0.42, k = hash2(i * 3.3, r * 5.1 + x); if (k < 0.3) barrelSmall(px, y, z); else G[k < 0.6 ? 'bone' : k < 0.8 ? 'clothBlue' : 'clothGreen'].prism(px, y, z, 0.1 + k * 0.05, 0.22 + k * 0.2, 6, 0.06); } };
  const barrelSmall = (x, y, z) => { G.wood.prism(x, y, z, 0.15, 0.36, 7); G.iron.prism(x, y + 0.1, z, 0.16, 0.04, 7); };
  const books = (x, y, z, w, r) => { let px = x - w / 2 + 0.12; while (px < x + w / 2 - 0.14) { const k = hash2(px * 9.1, r * 3.7 + x), bw = 0.07 + k * 0.07; G[['clothRed', 'clothBlue', 'clothGreen', 'leather', 'clothPurple', 'clothGold'][Math.floor(k * 6)]].box(px + bw / 2, y + 0.24 + k * 0.06, z, bw, 0.48 + k * 0.12, 0.34); px += bw + 0.012; } };
  const disc = (x, y, z, r, mat, faceX) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 14), mat); m.position.set(x, y, z); if (faceX) m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2; scene.add(m); };
  let keeper;
  if (type === 'shop') {
    // the forge: a stone hearth under an iron hood, the anvil before it
    G.rock.box(-2.2, 0.55, Z + 1.3, 3, 1.1, 2.2, false, 0.4); G.rock.box(-3.5, 1.9, Z + 1.3, 0.4, 1.6, 2.2, false, 0.4); G.rock.box(-0.9, 1.9, Z + 1.3, 0.4, 1.6, 2.2, false, 0.4); G.rock.box(-2.2, 1.9, Z + 0.4, 2.2, 1.6, 0.4, false, 0.4);
    G.iron.prism(-2.2, 2.7, Z + 1.3, 2.2, 1.1, 4, 0.6, Math.PI / 4); G.iron.box(-2.2, 3.9, Z + 1.3, 0.8, 0.9, 0.8);
    for (let i = 0; i < 5; i++) G.darkwood.box(-2.9 + i * 0.35, 1.2, Z + 1.5 + (i % 2) * 0.2, 0.16, 0.16, 0.9);
    for (let i = 0; i < 7; i++) glow(-2.2 + (hash2(i, 1) - 0.5) * 1.3, 1.4 + hash2(i, 2) * 0.6, Z + 1.6, i % 2 ? 0xff7a20 : 0xffc040, 0.9 + hash2(i, 3) * 0.7).userData.fl = i;
    light(-2.2, 1.7, Z + 2.6, 0xff9a50, 30, 16);
    G.darkwood.prism(-1.2, 0, -5.2, 0.34, 0.6, 7); G.iron.box(-1.2, 0.75, -5.2, 0.9, 0.3, 0.4); G.iron.box(-1.75, 0.8, -5.2, 0.4, 0.14, 0.24); // anvil
    G.wood.box(-5.4, 0.9, -6.5, 2, 0.12, 1); for (const sx of [-0.8, 0.8]) G.darkwood.box(-5.4 + sx, 0.45, -6.5, 0.14, 0.9, 0.8);
    for (let i = 0; i < 5; i++) { G.wood.box(-6.2 + i * 0.4, 1.02 + 0.02, -6.5, 0.05, 0.05, 0.6); G.iron.box(-6.2 + i * 0.4, 1.06, -6.2, 0.14, 0.1, 0.14); }
    for (let i = 0; i < 6; i++) { const x = 2.2 + i * 0.6, y = 2.2; G.wood.box(4, 3, Z + 0.1, 4.4, 0.12, 0.1); if (i % 3 === 2) { G.wood.box(x, y, Z + 0.14, 0.06, 1.5, 0.06); G.iron.box(x + 0.12, y + 0.56, Z + 0.14, 0.36, 0.32, 0.04); } else { G.iron.box(x, y - 0.1, Z + 0.14, 0.09, 1.3, 0.03); G.clothGold.box(x, y + 0.5, Z + 0.14, 0.34, 0.06, 0.05); G.leather.box(x, y + 0.72, Z + 0.14, 0.07, 0.34, 0.05); } }
    disc(5.6, 2.2, Z + 0.1, 0.62, MAT.darkwood); disc(5.6, 2.2, Z + 0.14, 0.2, MAT.iron); counter(3.6, -5, 4.6); barrel(G, 6, -3); barrel(G, 5.9, -1.8); crate(G, -5.6, -2, 1);
    light(3, 3.2, -2.5, 0xffb060, 16, 14);
    keeper = { skin: MM.skin, cloth: MM.leather, sleeve: MM.skin, legs: MM.clothBrown, boot: MM.leather, beard: MM.clothBrown, x: 3.6, z: -5.9 };
  } else if (type === 'hall') {
    for (const [x, z] of [[-3.5, -7], [-1.2, -8.6], [4.6, -8.4]]) { G.darkwood.prism(x, 0, z, 0.1, 1.9, 6); G.straw.prism(x, 0.9, z, 0.3, 0.8, 7, 0.34); G.straw.prism(x, 1.72, z, 0.18, 0.3, 6, 0.14); G.darkwood.box(x, 1.5, z, 1.3, 0.1, 0.1); G.clothRed.prism(x, 1.25, z + 0.3, 0.14, 0.03, 8); }
    for (let i = 0; i < 4; i++) { G.clothRed.box(-5 + i * 3.4, 2.7, Z + 0.06, 1, 2.2, 0.04); G.clothGold.box(-5 + i * 3.4, 3, Z + 0.1, 0.5, 0.5, 0.03); }
    G.darkwood.box(X - 0.3, 1.2, -5, 0.2, 0.1, 3.4); G.darkwood.box(X - 0.3, 0.3, -5, 0.3, 0.1, 3.4);
    for (let i = 0; i < 7; i++) { const z = -6.5 + i * 0.5; if (i % 2) G.iron.box(X - 0.34, 1.2, z, 0.04, 1.9, 0.09); else { G.wood.box(X - 0.34, 1.1, z, 0.06, 2.1, 0.06); G.iron.prism(X - 0.34, 2.15, z, 0.07, 0.3, 4, 0); } }
    disc(-X + 0.1, 2, -4.5, 0.8, MAT.straw, true); disc(-X + 0.14, 2, -4.5, 0.5, MAT.clothRed, true); disc(-X + 0.18, 2, -4.5, 0.22, MAT.clothWhite, true);
    counter(2.4, -4.6, 3); crate(G, 5.6, -2, 1); barrel(G, -5.8, -1.5);
    light(0, 3.4, -4, 0xffd9a0, 30, 18); light(-4, 2.5, -8, 0xffb060, 12, 10);
    keeper = { skin: MM.skin, cloth: MM.clothRed, sleeve: MM.clothRed, legs: MM.leather, boot: MM.leather, hair: MM.iron, x: 2.4, z: -5.5 };
  } else if (type === 'guild') {
    shelf(-4, Z + 0.4, 4, 4, books); shelf(1, Z + 0.4, 4, 4, books); shelf(5.3, Z + 0.4, 2.6, 4, jars);
    G.clothPurple.quad([-3.4, 0.03, -1.2], [3.4, 0.03, -1.2], [3.4, 0.03, -7.2], [-3.4, 0.03, -7.2], 1, 1); G.clothGold.prism(0, 0.04, -4.2, 1.5, 0.02, 7, 1.5);
    G.darkwood.prism(-3, 0, -5.6, 0.24, 1, 6); G.darkwood.prism(-3, 1, -5.6, 0.5, 0.1, 8);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), new THREE.MeshBasicMaterial({ color: 0x9cc8ff })); orb.position.set(-3, 1.5, -5.6); scene.add(orb); glow(-3, 1.5, -5.6, 0x60a0ff, 2.4).userData.fl = 3; light(-3, 1.7, -5.3, 0x6fa8ff, 26, 14);
    counter(3, -5, 3.6); G.clothRed.box(2.4, 1.14, -5, 0.5, 0.1, 0.36); G.clothBlue.box(2.5, 1.22, -4.96, 0.44, 0.08, 0.32); G.bone.box(3.6, 1.1, -4.9, 0.6, 0.02, 0.4);
    candle(4.3, 1.09, -4.8); candle(1.6, 1.09, -5.1); candle(-5.6, 0.94, -3); G.darkwood.prism(-5.6, 0, -3, 0.2, 0.94, 6); light(3.4, 1.9, -4.2, 0xffb060, 14, 10);
    keeper = { skin: MM.skin, cloth: MM.clothPurple, sleeve: MM.clothPurple, skirt: MM.clothPurple, legs: MM.clothPurple, boot: MM.leather, beard: MM.clothWhite, hat: MM.clothPurple, x: 3, z: -5.9 };
  } else {
    for (const x of [-4.4, 4.4]) for (const z of [-2.5, -6.5]) { G.stone.prism(x, 0, z, 0.42, HT, 8, 0.36); G.stone.box(x, 0.2, z, 1.1, 0.4, 1.1); G.stone.box(x, HT - 0.2, z, 1.1, 0.4, 1.1); }
    G.clothRed.quad([-1.2, 0.03, 2], [1.2, 0.03, 2], [1.2, 0.03, -8], [-1.2, 0.03, -8], 1, 4);
    G.stone.box(0, 0.25, -9, 5, 0.5, 2.6); G.stone.box(0, 1, -9.2, 2.8, 1, 1.1); G.clothWhite.box(0, 1.52, -9.2, 3, 0.06, 1.2); G.clothGold.box(0, 1.2, -8.63, 0.8, 0.9, 0.03);
    disc(0, 3.6, Z + 0.1, 0.9, MAT.clothGold); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; G.clothGold.box(Math.cos(a) * 1.35, 3.6 + Math.sin(a) * 1.35, Z + 0.12, 0.12, 0.5, 0.04); }
    for (const x of [-4.6, -2.4, 2.4, 4.6]) G.glass.box(x, 3.4, Z + 0.06, 1.1, 3, 0.06, true);
    for (const x of [-1.1, -0.6, 0.6, 1.1]) candle(x, 1.55, -9.2); for (const x of [-2.9, 2.9]) { G.iron.prism(x, 0.5, -8.4, 0.06, 1.3, 5); candle(x, 1.8, -8.4); }
    for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { G.wood.box(sx * 3, 0.5, -3 - i * 1.8, 2.4, 0.1, 0.5); G.darkwood.box(sx * 3, 0.25, -3 - i * 1.8, 2.2, 0.5, 0.1); }
    light(0, 2.6, -7.6, 0xffcf80, 34, 16); light(0, 5, -3, 0xbcd0ff, 16, 16);
    keeper = { skin: MM.skin, cloth: MM.clothWhite, sleeve: MM.clothWhite, skirt: MM.clothWhite, legs: MM.clothWhite, boot: MM.leather, hair: MM.clothBrown, x: 1.9, z: -7.6 };
  }
  for (const k in G) if (G[k].p.length) scene.add(new THREE.Mesh(G[k].build(), MAT[k]));
  const f = humanoid(keeper), h = f.parts.head; face(h, MM.void, 0.22, 0.06, 0.15); cone(h, 0.025, 0.07, keeper.skin, 0, 0.17, 0.18, 1.6, 0, 0, 4);
  if (keeper.hair) ball(h, 0.175, 0.15, 0.18, keeper.hair, 0, 0.27, -0.03); if (keeper.beard) ball(h, 0.13, 0.14, 0.09, keeper.beard, 0, 0.06, 0.1);
  if (keeper.hat) { cone(h, 0.2, 0.5, keeper.hat, 0, 0.6, -0.04, -0.2); cyl(h, 0.3, 0.32, 0.03, keeper.hat, 0, 0.34, 0); }
  if (keeper.skirt) cyl(f.torso, 0.24, 0.42, 0.82, keeper.skirt, 0, -0.38, 0, 0, 0, 0, 8); else cyl(f.torso, 0.27, 0.31, 0.5, keeper.cloth, 0, -0.1, 0.03, 0, 0, 0, 8).scale.z = 0.6;
  cam.lookAt(keeper.x * 0.55, 1.4, keeper.z); f.g.position.set(keeper.x, 0, keeper.z); f.g.rotation.y = -0.25; f.parts.armL.rotation.x = -0.5; f.parts.armR.rotation.x = -0.35; scene.add(f.g);
  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x30241c, type === "temple" ? 0.6 : 0.62));
  return { scene, cam, lights, fig: f };
}
function renderRoom(type, time) {
  const r = ROOMS[type] || (ROOMS[type] = buildRoom(type));
  r.lights.forEach((l, i) => { l.intensity = l.userData.base * (0.86 + Math.sin(time * 9 + i * 2.3) * 0.08 + Math.sin(time * 23 + i) * 0.06); });
  r.scene.traverse(o => { if (o.isSprite && o.userData.fl !== undefined) o.material.opacity = 0.6 + Math.sin(time * 12 + o.userData.fl * 1.7) * 0.3; });
  r.fig.parts.head.rotation.y = Math.sin(time * 0.5) * 0.25; r.fig.torso.rotation.y = Math.sin(time * 0.35) * 0.08;
  r.cam.position.x = -1.6 + Math.sin(time * 0.25) * 0.12;
  present(r.scene, r.cam, time, {});
}
