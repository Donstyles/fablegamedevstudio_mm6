// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// Art made in code: photo-grain textures, portraits, item icons, and the sounds.
'use strict';

function makeRng(s) { // a private stream for art, so drawing never disturbs the game's rng()
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const arng = makeRng(90210);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function makeNoise(seedN, period = 64) {
  const r = makeRng(seedN), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    x = ((x % period) + period) % period; y = ((y % period) + period) % period;
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
function fbm(n, x, y, oct = 4) {
  let a = 0.5, f = 1, s = 0, t = 0;
  for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); t += a; a *= 0.5; f *= 2; }
  return s / t;
}
const N1 = makeNoise(11), N2 = makeNoise(23), N3 = makeNoise(37);
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// A texture that reads like a small digitized photograph: layered noise, hard grain, low resolution.
function photoCanvas(size, fn, grain = 9) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const col = fn(x / size, y / size, x, y), n = (arng() - 0.5) * 2 * grain, i = (y * size + x) * 4;
    d[i] = clamp(col[0] + n, 0, 255); d[i + 1] = clamp(col[1] + n, 0, 255); d[i + 2] = clamp(col[2] + n, 0, 255);
    d[i + 3] = col.length > 3 ? col[3] : 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function texFrom(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}
const photoTex = (size, fn, grain) => texFrom(photoCanvas(size, fn, grain));

const plank = (base, hi, w) => (u, v, x, y) => {
    const p = Math.floor(x / w), e = x % w;
    const g = fbm(N2, u * 4 + p * 7.3, v * 48, 3), t = hash2(p, 3);
    let c = mix3(base, hi, g * 0.8 + t * 0.2);
    if (e < 1) c = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
    return c;
  };
const TEX = {};
function buildTextures() {
  const mottled = (a, b, sc = 8, oct = 4, speck = 0) => (u, v) => {
    let c = mix3(a, b, fbm(N1, u * sc, v * sc, oct));
    if (speck) { const s = N2(u * 64, v * 64); if (s > 0.78) c = mix3(c, [c[0] * 1.3 + 14, c[1] * 1.25 + 10, c[2] * 1.1], speck); if (s < 0.2) c = mix3(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], speck); }
    return c;
  };
  TEX.grass = photoTex(128, mottled([58, 96, 34], [122, 168, 64], 8, 4, 0.8), 10);
  TEX.dirt = photoTex(128, mottled([112, 86, 56], [170, 140, 98], 8, 4, 0.7), 10);
  TEX.rock = photoTex(128, (u, v) => {
    const n = fbm(N2, u * 8, v * 8, 5), crack = Math.abs(fbm(N3, u * 4, v * 4, 3) - 0.5);
    let c = mix3([84, 80, 76], [176, 168, 154], n); if (crack < 0.02) c = [48, 44, 42]; return c;
  }, 12);
  TEX.cave = photoTex(128, (u, v) => {
    const n = fbm(N2, u * 8, v * 8, 5), crack = Math.abs(fbm(N3, u * 8, v * 8, 3) - 0.5);
    let c = mix3([58, 50, 44], [128, 112, 96], n); if (crack < 0.025) c = [30, 26, 24]; return c;
  }, 12);
  TEX.cavefloor = photoTex(128, mottled([66, 54, 42], [124, 104, 80], 8, 5, 0.9), 12);
  TEX.stone = photoTex(128, (u, v, x, y) => {
    const row = Math.floor(y / 32), off = (row % 2) * 32, col = Math.floor(((x + off) % 128) / 64);
    if (y % 32 < 2 || (x + off) % 64 < 2) return [70, 64, 58];
    const t = hash2(row, col), n = fbm(N1, u * 16, v * 16, 4);
    return mix3([128 + t * 30, 120 + t * 26, 108 + t * 22], [198, 188, 170], n);
  }, 10);
  TEX.plaster = photoTex(128, (u, v) => {
    const n = fbm(N1, u * 4, v * 4, 4), stain = fbm(N3, u * 2, v * 8, 3);
    return mix3(mix3([196, 178, 142], [234, 222, 190], n), [150, 132, 100], smooth(0.62, 0.8, stain) * 0.5);
  }, 8);
  TEX.wood = photoTex(128, plank([84, 56, 32], [150, 106, 64], 16), 9);
  TEX.darkwood = photoTex(128, plank([52, 36, 24], [96, 68, 44], 16), 9);
  const tiles = (a, b) => (u, v, x, y) => {
    const row = Math.floor(y / 16), off = (row % 2) * 8, col = Math.floor(((x + off) % 128) / 16);
    const ty = (y % 16) / 16, tx = (((x + off) % 16) / 16 - 0.5) * 2;
    const t = hash2(row * 3, col), edge = ty + tx * tx * 0.35;
    let c = mix3(a, b, t * 0.7 + fbm(N1, u * 16, v * 16, 2) * 0.3);
    const sh = edge > 0.92 ? 0.45 : 0.7 + ty * 0.4;
    return [c[0] * sh, c[1] * sh, c[2] * sh];
  };
  TEX.roof = photoTex(128, tiles([142, 48, 34], [196, 86, 56]), 9);
  TEX.slate = photoTex(128, tiles([46, 66, 104], [84, 112, 156]), 9);
  TEX.thatch = photoTex(128, (u, v) => { const g = fbm(N2, u * 48, v * 4, 3); return mix3([130, 104, 52], [206, 178, 104], g); }, 12);
  TEX.cobble = photoTex(128, (u, v, x, y) => {
    const gx = x / 16, gy = y / 16, cx = Math.floor(gx), cy = Math.floor(gy); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const px = ((cx + i) % 8 + 8) % 8, py = ((cy + j) % 8 + 8) % 8;
      const fx = cx + i + 0.2 + hash2(px, py) * 0.6, fy = cy + j + 0.2 + hash2(py + 9, px) * 0.6;
      const d = Math.hypot(gx - fx, gy - fy); if (d < d1) { d2 = d1; d1 = d; id = px * 8 + py; } else if (d < d2) d2 = d;
    }
    if (d2 - d1 < 0.09) return [62, 56, 48];
    const t = hash2(id, 5); return mix3([116 + t * 34, 108 + t * 30, 96 + t * 26], [178, 168, 150], fbm(N1, u * 16, v * 16, 3));
  }, 10);
  TEX.leaves = photoTex(64, (u, v) => {
    const n = fbm(N1, u * 16, v * 16, 3), h = N2(u * 64, v * 64);
    let c = mix3([40, 86, 30], [112, 160, 54], n); if (h < 0.3) c = [24, 52, 22]; if (h > 0.86) c = [150, 190, 80]; return c;
  }, 10);
  TEX.pine = photoTex(64, (u, v) => {
    const n = fbm(N1, u * 16, v * 16, 3), h = N2(u * 64, v * 64);
    let c = mix3([22, 58, 36], [60, 110, 62], n); if (h < 0.35) c = [14, 36, 26]; return c;
  }, 10);
  TEX.bark = photoTex(64, (u, v) => mix3([58, 42, 28], [122, 96, 68], fbm(N2, u * 32, v * 4, 3)), 10);
  TEX.water = photoTex(64, (u, v) => {
    const n = fbm(N1, u * 8, v * 16, 3); let c = mix3([34, 84, 128], [84, 150, 186], n); if (n > 0.66) c = [176, 214, 226]; return c;
  }, 5);
  TEX.iron = photoTex(64, mottled([70, 72, 78], [150, 152, 160], 8, 4, 0.6), 10);
  TEX.rust = photoTex(64, mottled([84, 54, 36], [150, 110, 80], 8, 4, 0.8), 10);
  TEX.bone = photoTex(64, mottled([168, 156, 128], [232, 224, 198], 8, 4, 0.5), 8);
  TEX.goblin = photoTex(64, mottled([62, 98, 44], [130, 160, 70], 8, 4, 0.8), 9);
  TEX.goblindark = photoTex(64, mottled([52, 74, 52], [96, 124, 78], 8, 4, 0.8), 9);
  TEX.ogre = photoTex(64, mottled([120, 104, 70], [186, 164, 116], 4, 4, 0.9), 10);
  TEX.fur = photoTex(64, (u, v) => mix3([58, 54, 52], [146, 138, 128], fbm(N2, u * 32, v * 6, 3)), 12);
  TEX.chitin = photoTex(64, mottled([28, 20, 36], [84, 54, 92], 8, 4, 0.9), 8);
  TEX.leather = photoTex(64, mottled([78, 52, 30], [136, 98, 60], 8, 4, 0.7), 9);
  TEX.skin = photoTex(64, mottled([176, 130, 100], [226, 184, 150], 4, 3, 0.4), 6);
  TEX.gore = photoTex(64, mottled([70, 6, 8], [168, 22, 20], 8, 4, 0.9), 12);
  TEX.straw = photoTex(64, (u, v) => mix3([150, 120, 50], [226, 196, 110], fbm(N2, u * 6, v * 40, 3)), 12);
  const cloth = (r, g, b) => photoTex(64, (u, v) => { const n = fbm(N1, u * 8, v * 8, 3) * 0.5 + N2(u * 64, v * 2) * 0.2 + 0.4; return [r * n, g * n, b * n]; }, 8);
  TEX.clothRed = cloth(190, 44, 36); TEX.clothBlue = cloth(52, 86, 180); TEX.clothGreen = cloth(60, 130, 60);
  TEX.clothTan = cloth(200, 170, 120); TEX.clothPurple = cloth(120, 60, 150); TEX.clothBrown = cloth(120, 84, 52);
  TEX.clothWhite = cloth(232, 226, 210); TEX.clothGold = cloth(226, 180, 60);

  // Doors, windows, signs: one face each, never tiled.
  const door = photoCanvas(64, plank([70, 46, 26], [128, 90, 54], 11), 9), dg = door.getContext('2d');
  dg.fillStyle = '#2c2c30'; dg.fillRect(0, 10, 64, 6); dg.fillRect(0, 46, 64, 6);
  dg.fillStyle = '#8a8a92'; for (let i = 0; i < 6; i++) { dg.fillRect(4 + i * 11, 12, 2, 2); dg.fillRect(4 + i * 11, 48, 2, 2); }
  dg.strokeStyle = '#c0a050'; dg.lineWidth = 2; dg.beginPath(); dg.arc(50, 32, 4, 0, 7); dg.stroke();
  TEX.door = texFrom(door, false);
  const win = photoCanvas(64, () => [64, 44, 28], 8), wg = win.getContext('2d');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) {
    const gr = wg.createLinearGradient(6 + i * 27, 6 + j * 18, 30 + i * 27, 24 + j * 18);
    gr.addColorStop(0, '#20324c'); gr.addColorStop(0.5, '#5a86a8'); gr.addColorStop(1, '#182438');
    wg.fillStyle = gr; wg.fillRect(6 + i * 27, 6 + j * 18, 25, 16);
  }
  TEX.window = texFrom(win, false);
  const blood = document.createElement('canvas'); blood.width = blood.height = 128; // 2x2 pools
  const bg = blood.getContext('2d');
  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * 64 + 32, oy = Math.floor(q / 2) * 64 + 32;
    for (let i = 0; i < 16; i++) {
      const a = arng() * 6.283, r = arng() * arng() * 22, s = 3 + arng() * (i < 5 ? 13 : 5);
      bg.fillStyle = `rgba(${96 + arng() * 60 | 0},${4 + arng() * 10 | 0},${6 + arng() * 10 | 0},${0.75 + arng() * 0.25})`;
      bg.beginPath(); bg.ellipse(ox + Math.cos(a) * r, oy + Math.sin(a) * r, s, s * (0.6 + arng() * 0.5), a, 0, 7); bg.fill();
    }
  }
  TEX.blood = texFrom(blood, false); TEX.blood.magFilter = THREE.LinearFilter;
  const glow = document.createElement('canvas'); glow.width = glow.height = 64; const gg = glow.getContext('2d');
  const rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,0.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
  TEX.glow = texFrom(glow, false); TEX.glow.magFilter = THREE.LinearFilter;
  const drop = document.createElement('canvas'); drop.width = drop.height = 16; const dc = drop.getContext('2d');
  dc.fillStyle = '#fff'; dc.beginPath(); dc.arc(8, 8, 7, 0, 7); dc.fill();
  TEX.drop = texFrom(drop, false);
  const tuft = (flower) => {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) {
      const x = 3 + arng() * 26, lean = (arng() - 0.5) * 12, h = 12 + arng() * 18;
      g.strokeStyle = `rgb(${60 + arng() * 60 | 0},${110 + arng() * 60 | 0},${30 + arng() * 30 | 0})`; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x, 32 - h * 0.6, x + lean, 32 - h); g.stroke();
      if (flower && i % 3 === 0) { g.fillStyle = '#fff'; g.fillRect(x + lean - 2, 30 - h, 4, 4); g.fillStyle = '#e8c040'; g.fillRect(x + lean - 1, 31 - h, 2, 2); }
    }
    const t = texFrom(c, false); return t;
  };
  TEX.tuft = tuft(false); TEX.flower = tuft(true);
}
function signTexture(kind, name) {
  const c = photoCanvas(64, plank([96, 66, 38], [150, 110, 66], 13), 8), g = c.getContext('2d');
  g.strokeStyle = '#2a1a0c'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 61);
  g.lineWidth = 3; g.lineCap = 'round';
  if (kind === 'temple') { // a rising sun
    g.fillStyle = '#f0c040'; g.beginPath(); g.arc(32, 34, 11, Math.PI, 0); g.fill();
    g.strokeStyle = '#f0c040'; for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6; g.beginPath(); g.moveTo(32 + Math.cos(a) * 14, 34 + Math.sin(a) * 14); g.lineTo(32 + Math.cos(a) * 21, 34 + Math.sin(a) * 21); g.stroke(); }
  } else if (kind === 'hall') { // crossed blades
    g.strokeStyle = '#d8dce4'; g.beginPath(); g.moveTo(14, 12); g.lineTo(50, 44); g.moveTo(50, 12); g.lineTo(14, 44); g.stroke();
    g.strokeStyle = '#a07030'; g.beginPath(); g.moveTo(40, 42); g.lineTo(48, 34); g.moveTo(24, 42); g.lineTo(16, 34); g.stroke();
  } else if (kind === 'guild') { // a seven-pointed star
    g.fillStyle = '#80b0ff'; g.beginPath();
    for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + i * Math.PI / 7, r = i % 2 ? 7 : 18; g.lineTo(32 + Math.cos(a) * r, 28 + Math.sin(a) * r); }
    g.fill();
  } else { // a shield and a hammer
    g.fillStyle = '#b03028'; g.beginPath(); g.moveTo(18, 10); g.lineTo(46, 10); g.lineTo(46, 28); g.lineTo(32, 46); g.lineTo(18, 28); g.fill();
    g.strokeStyle = '#e0d8c0'; g.beginPath(); g.moveTo(32, 16); g.lineTo(32, 38); g.moveTo(25, 18); g.lineTo(39, 18); g.stroke();
  }
  g.fillStyle = '#f4e8c8'; g.font = 'bold 9px Georgia, serif'; g.textAlign = 'center'; g.fillText(name, 32, 58);
  return texFrom(c, false);
}

// ---- Portraits: small, grainy, posterized, as if scanned from a photograph -----------------
const SKINS = [[224, 180, 150], [196, 146, 110], [150, 104, 74], [236, 200, 172], [112, 78, 56], [210, 164, 128]];
const HAIRS = [[52, 36, 24], [150, 96, 40], [28, 26, 30], [196, 170, 110], [120, 40, 28], [168, 168, 172]];
const CLASS_TINT = { warden: [120, 128, 142], reaver: [128, 60, 44], ranger: [58, 104, 58], templar: [220, 210, 180], pyromancer: [170, 44, 30], stormcaller: [48, 78, 160] };
const portraitCache = new Map();
function portraitCanvas(face, cls, expr) {
  const key = face + cls + expr; if (portraitCache.has(key)) return portraitCache.get(key);
  const PW = 48, PH = 56, c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d');
  const r = makeRng(face * 131 + 7), skin = SKINS[face % SKINS.length], hair = HAIRS[(face * 5 + 2) % HAIRS.length], tint = CLASS_TINT[cls];
  const css = (c3, k = 1) => `rgb(${c3[0] * k | 0},${c3[1] * k | 0},${c3[2] * k | 0})`;
  const out = expr === 'out', broad = face % 2 === 0;
  const bgr = g.createLinearGradient(0, 0, PW, PH); bgr.addColorStop(0, '#3a3024'); bgr.addColorStop(1, '#120e0a');
  g.fillStyle = bgr; g.fillRect(0, 0, PW, PH);
  g.save(); if (out) { g.translate(PW / 2, PH); g.rotate(0.22); g.translate(-PW / 2, -PH + 4); }
  const dy = expr === 'wince' ? 2 : 0;
  g.fillStyle = css(tint, 0.8); g.beginPath(); g.moveTo(2, PH); g.quadraticCurveTo(6, 40, 24, 40); g.quadraticCurveTo(42, 40, 46, PH); g.fill(); // shoulders
  g.fillStyle = css(tint, 1.1); g.fillRect(19, 40, 10, 4);
  g.fillStyle = css(skin, 0.8); g.fillRect(19, 33 + dy, 10, 9); // neck
  const hw = broad ? 13 : 11.5;
  if (face % 3 !== 1) { g.fillStyle = css(hair); g.beginPath(); g.ellipse(24, 20 + dy, hw + 2.5, 16, 0, 0, 7); g.fill(); if (face % 3 === 2) g.fillRect(9, 20 + dy, 30, 22); } // hair behind
  g.fillStyle = css(skin); g.beginPath(); g.ellipse(24, 23 + dy, hw, 15, 0, 0, 7); g.fill(); // head
  g.fillStyle = css(skin, 0.86); g.beginPath(); g.ellipse(24 + hw * 0.45, 25 + dy, hw * 0.5, 12, 0, 0, 7); g.fill(); // shade on one side
  g.fillStyle = css(skin, 0.9); g.fillRect(23, 22 + dy, 3, 7); // nose
  if (face % 3 !== 1) { g.fillStyle = css(hair); g.beginPath(); g.ellipse(24, 11 + dy, hw + 1, 6, 0, Math.PI, 0); g.fill(); g.fillRect(11, 10 + dy, 26, 4); }
  if (!broad && face % 4 === 1) { g.fillStyle = css(hair); g.fillRect(14, 30 + dy, 20, 9); g.fillStyle = css(skin, 0.7); g.fillRect(20, 31 + dy, 8, 2); } // beard
  // headgear by class
  if (cls === 'warden') { g.fillStyle = '#8e96a4'; g.beginPath(); g.ellipse(24, 14 + dy, hw + 2, 10, 0, Math.PI, 0); g.fill(); g.fillRect(9, 13 + dy, 30, 3); g.fillStyle = '#5c6470'; g.fillRect(23, 6 + dy, 2, 18); }
  if (cls === 'reaver') { g.fillStyle = '#7a1c14'; g.fillRect(12, 24 + dy, 24, 2); g.fillRect(15, 28 + dy, 4, 2); g.fillRect(29, 28 + dy, 4, 2); }
  if (cls === 'ranger' || cls === 'pyromancer' || cls === 'stormcaller') {
    g.fillStyle = css(tint, 0.9); g.beginPath(); g.moveTo(6, 44); g.quadraticCurveTo(4, 2, 24, 2); g.quadraticCurveTo(44, 2, 42, 44); g.lineTo(37, 42); g.quadraticCurveTo(40, 9, 24, 9); g.quadraticCurveTo(8, 9, 11, 42); g.fill();
  }
  if (cls === 'templar') { g.fillStyle = '#e8c040'; g.fillRect(11, 12 + dy, 26, 3); g.fillStyle = '#fff4c0'; g.fillRect(22, 10 + dy, 4, 6); }
  // eyes and mouth carry the expression
  const ey = 21 + dy; g.fillStyle = '#1a1210'; g.strokeStyle = '#1a1210'; g.lineWidth = 1.5;
  if (out) { g.beginPath(); g.moveTo(15, ey); g.lineTo(21, ey); g.moveTo(27, ey); g.lineTo(33, ey); g.stroke(); }
  else if (expr === 'wince') { g.beginPath(); g.moveTo(15, ey - 2); g.lineTo(20, ey); g.lineTo(15, ey + 2); g.moveTo(33, ey - 2); g.lineTo(28, ey); g.lineTo(33, ey + 2); g.stroke(); }
  else if (expr === 'glad') { g.beginPath(); g.arc(18, ey + 1, 3, Math.PI, 0); g.moveTo(33, ey + 1); g.arc(30, ey + 1, 3, 0, Math.PI, true); g.stroke(); }
  else {
    g.fillStyle = '#f4f0e8'; g.fillRect(15, ey - 2, 6, 4); g.fillRect(27, ey - 2, 6, 4);
    g.fillStyle = ['#3a5a80', '#4a3420', '#3a6a40'][face % 3]; g.fillRect(17, ey - 2, 3, 4); g.fillRect(29, ey - 2, 3, 4);
    g.fillStyle = css(hair, 0.7); g.fillRect(14, ey - 5 + (expr === 'grim' ? 1 : 0), 8, 2); g.fillRect(26, ey - 5 + (expr === 'grim' ? 1 : 0), 8, 2);
  }
  g.strokeStyle = '#5a2018'; g.lineWidth = 1.6; g.beginPath();
  if (expr === 'wince') { g.fillStyle = '#3a0c08'; g.ellipse(24, 33 + dy, 4, 3, 0, 0, 7); g.fill(); }
  else if (expr === 'glad') { g.arc(24, 30 + dy, 5, 0.2, Math.PI - 0.2); g.stroke(); }
  else if (out) { g.moveTo(20, 33); g.lineTo(28, 34); g.stroke(); }
  else { g.moveTo(20, 32 + dy); g.lineTo(28, 32 + dy); g.stroke(); }
  g.restore();
  // grain and posterize: the scanned look
  const img = g.getImageData(0, 0, PW, PH), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 34; let R = d[i] + n, G = d[i + 1] + n, B = d[i + 2] + n;
    if (out) { const m = (R + G + B) / 3; R = lerp(R, m, 0.8) * 0.7; G = lerp(G, m, 0.8) * 0.7; B = lerp(B, m, 0.8) * 0.75; }
    if (expr === 'wince') { R = R * 1.12 + 14; G *= 0.86; B *= 0.86; }
    d[i] = Math.round(clamp(R, 0, 255) / 20) * 20; d[i + 1] = Math.round(clamp(G, 0, 255) / 20) * 20; d[i + 2] = Math.round(clamp(B, 0, 255) / 20) * 20;
  }
  g.putImageData(img, 0, 0);
  portraitCache.set(key, c); return c;
}
function drawPortrait(x, y, w, h, face, cls, expr) {
  ctx.imageSmoothingEnabled = false; ctx.drawImage(portraitCanvas(face, cls, expr), x, y, w, h); ctx.imageSmoothingEnabled = true;
}

// ---- Item icons, drawn ----------------------------------------------------------------------
const RARITY = [['Common', '#d8d0bc'], ['Fine', '#58c8ff'], ['Rare', '#ffb030']];
function drawItemIcon(x, y, s, item) {
  const g = ctx; g.save(); g.translate(x, y); g.scale(s / 40, s / 40);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const metal = '#c8ccd6', wood = '#8a5a30', k = item.kind, t = item.type;
  if (t === 'blade') { g.strokeStyle = metal; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 6); g.lineTo(13, 26); g.stroke(); g.strokeStyle = '#d0a040'; g.lineWidth = 4; g.beginPath(); g.moveTo(8, 21); g.lineTo(18, 31); g.stroke(); g.strokeStyle = wood; g.beginPath(); g.moveTo(11, 28); g.lineTo(6, 34); g.stroke(); }
  else if (t === 'axe') { g.strokeStyle = wood; g.lineWidth = 4; g.beginPath(); g.moveTo(8, 34); g.lineTo(28, 8); g.stroke(); g.fillStyle = metal; g.beginPath(); g.moveTo(22, 14); g.quadraticCurveTo(30, 0, 38, 12); g.quadraticCurveTo(32, 14, 30, 22); g.fill(); }
  else if (t === 'bow') { g.strokeStyle = wood; g.lineWidth = 4; g.beginPath(); g.arc(10, 20, 20, -1.1, 1.1); g.stroke(); g.strokeStyle = '#e8e0d0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(19, 2.5); g.lineTo(19, 37.5); g.stroke(); }
  else if (t === 'mace') { g.strokeStyle = wood; g.lineWidth = 4; g.beginPath(); g.moveTo(8, 34); g.lineTo(24, 14); g.stroke(); g.fillStyle = metal; g.beginPath(); g.arc(27, 11, 8, 0, 7); g.fill(); g.fillStyle = '#80848e'; g.fillRect(24, 1, 5, 5); g.fillRect(33, 9, 5, 5); }
  else if (t === 'staff') { g.strokeStyle = wood; g.lineWidth = 4; g.beginPath(); g.moveTo(8, 36); g.lineTo(28, 8); g.stroke(); g.fillStyle = '#70b0ff'; g.beginPath(); g.arc(30, 6, 5, 0, 7); g.fill(); }
  else if (k === 'armor') { g.fillStyle = t === 'chain' ? '#9aa0ac' : t === 'leather' ? '#8a5a30' : '#6a4a90'; g.beginPath(); g.moveTo(8, 8); g.lineTo(16, 5); g.lineTo(24, 5); g.lineTo(32, 8); g.lineTo(36, 18); g.lineTo(30, 20); g.lineTo(30, 36); g.lineTo(10, 36); g.lineTo(10, 20); g.lineTo(4, 18); g.fill(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(18, 5, 4, 31); }
  else if (k === 'trinket') { g.strokeStyle = '#e0b040'; g.lineWidth = 4; g.beginPath(); g.arc(20, 24, 9, 0, 7); g.stroke(); g.fillStyle = item.gem || '#e04040'; g.beginPath(); g.moveTo(20, 6); g.lineTo(26, 13); g.lineTo(20, 18); g.lineTo(14, 13); g.fill(); }
  else if (k === 'potion') { g.fillStyle = '#c02830'; g.beginPath(); g.arc(20, 26, 10, 0, 7); g.fill(); g.fillStyle = '#d8d8e0'; g.fillRect(16, 8, 8, 10); g.fillStyle = wood; g.fillRect(15, 4, 10, 5); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(14, 21, 3, 6); }
  else if (k === 'quest') { g.fillStyle = '#8a6a30'; g.fillRect(12, 6, 16, 4); g.fillRect(10, 30, 20, 5); g.fillStyle = '#ffe890'; g.fillRect(13, 10, 14, 20); g.fillStyle = '#fff8d0'; g.fillRect(17, 14, 6, 12); g.strokeStyle = '#8a6a30'; g.lineWidth = 2; g.beginPath(); g.arc(20, 5, 4, Math.PI, 0); g.stroke(); }
  g.restore();
}

// ---- Sound: every effect is synthesized ------------------------------------------------------
let noiseBuffer = null;
function sNoise(dur, f0, f1, vol, type = 'lowpass', q = 1, delay = 0) {
  if (!audio || muted) return; const ac = audio.ac;
  if (!noiseBuffer) { noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = arng() * 2 - 1; }
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuffer; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(audio.out); s.start(t); s.stop(t + dur + 0.02);
}
function sTone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
  if (!audio || muted) return; const ac = audio.ac, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  step() { sTone(70, 40, 0.09, 'sine', 0.22); sNoise(0.06, 500, 150, 0.1); },
  swing() { sNoise(0.2, 2400, 300, 0.3, 'bandpass', 1.4); },
  hit() { sTone(140, 44, 0.18, 'sine', 0.8); sNoise(0.1, 1400, 200, 0.55); },
  heavy() { sTone(95, 30, 0.34, 'sine', 1); sNoise(0.22, 900, 80, 0.8); sTone(60, 28, 0.4, 'triangle', 0.5, 0.03); },
  squelch() { sNoise(0.22, 700, 120, 0.5, 'lowpass', 6); sNoise(0.16, 300, 90, 0.45, 'lowpass', 8, 0.07); },
  hurt() { sTone(180, 70, 0.22, 'sawtooth', 0.3); sNoise(0.12, 600, 120, 0.5); },
  bow() { sTone(420, 160, 0.12, 'triangle', 0.35); sNoise(0.18, 3000, 800, 0.16, 'bandpass', 2); },
  fire() { sNoise(0.45, 400, 2200, 0.4, 'bandpass', 0.8); sTone(180, 90, 0.4, 'sawtooth', 0.14); },
  boom() { sNoise(0.9, 1200, 40, 1); sTone(80, 24, 0.8, 'sine', 1); },
  zap() { sNoise(0.3, 6000, 900, 0.5, 'highpass', 1); sTone(1400, 110, 0.25, 'square', 0.22); },
  ice() { sTone(2200, 900, 0.2, 'triangle', 0.25); sNoise(0.25, 7000, 3000, 0.25, 'highpass', 1); },
  heal() { sTone(520, 780, 0.35, 'sine', 0.3); sTone(780, 1040, 0.4, 'sine', 0.22, 0.12); },
  smite() { sTone(300, 1200, 0.3, 'triangle', 0.4); sNoise(0.5, 3000, 400, 0.4, 'bandpass', 0.7, 0.2); sTone(90, 40, 0.5, 'sine', 0.7, 0.25); },
  coin() { sTone(1900, 1900, 0.07, 'square', 0.14); sTone(2500, 2500, 0.12, 'square', 0.14, 0.06); },
  growl() { sTone(130, 60, 0.4, 'sawtooth', 0.26); sNoise(0.3, 500, 150, 0.25, 'bandpass', 3); },
  roar() { sTone(90, 38, 0.9, 'sawtooth', 0.5); sNoise(0.8, 420, 90, 0.5, 'bandpass', 2); },
  die() { sTone(210, 50, 0.45, 'sawtooth', 0.3); },
  ui() { sTone(660, 520, 0.06, 'triangle', 0.2); },
  door() { sNoise(0.25, 300, 90, 0.5, 'lowpass', 4); sTone(110, 70, 0.2, 'triangle', 0.3, 0.1); },
  item() { sTone(660, 660, 0.12, 'triangle', 0.3); sTone(880, 880, 0.12, 'triangle', 0.3, 0.1); sTone(1320, 1320, 0.3, 'triangle', 0.3, 0.2); },
  level() { [392, 494, 587, 784].forEach((f, i) => sTone(f, f, 0.3, 'triangle', 0.32, i * 0.11)); },
  fall() { sTone(160, 40, 0.8, 'sine', 0.6); sNoise(0.5, 300, 60, 0.5); },
  nope() { sTone(160, 120, 0.1, 'square', 0.12); },
};
