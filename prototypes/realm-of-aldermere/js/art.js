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
  // voronoi cells: returns [edge distance, cell id]; the base of cracked earth, rubble and cobbles
  const cells = (x, y, n, per) => {
    const gx = x * n, gy = y * n, cx = Math.floor(gx), cy = Math.floor(gy); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const px = ((cx + i) % per + per) % per, py = ((cy + j) % per + per) % per;
      const fx = cx + i + 0.15 + hash2(px, py) * 0.7, fy = cy + j + 0.15 + hash2(py + 9, px + 3) * 0.7;
      const d = Math.hypot(gx - fx, gy - fy); if (d < d1) { d2 = d1; d1 = d; id = px * 17 + py; } else if (d < d2) d2 = d;
    }
    return [d2 - d1, id];
  };
  TEX.grass = photoTex(64, (u, v) => {
    const n = fbm(N1, u * 8, v * 8, 4), h = N2(u * 64, v * 64);
    let c = mix3([24, 78, 20], [66, 132, 38], n); if (h < 0.28) c = [16, 56, 16]; if (h > 0.84) c = [96, 158, 52]; return c;
  }, 9);
  TEX.dirt = photoTex(64, (u, v) => {
    const [e, id] = cells(u, v, 9, 9), t = hash2(id, 2), n = fbm(N1, u * 16, v * 16, 3);
    let c = mix3([98, 70, 46], [154, 120, 82], t * 0.6 + n * 0.4); if (e < 0.1) c = [54, 38, 28]; else if (e < 0.2) c = mix3(c, [70, 50, 34], 0.5); return c;
  }, 9);
  TEX.rock = photoTex(64, (u, v) => {
    const [e, id] = cells(u, v, 7, 7), t = hash2(id, 4), n = fbm(N2, u * 16, v * 16, 3);
    let c = mix3([74, 74, 78], [150, 148, 146], t * 0.55 + n * 0.45); if (e < 0.12) c = [26, 26, 30]; return c;
  }, 11);
  TEX.cave = photoTex(128, (u, v) => {
    const n = fbm(N2, u * 8, v * 8, 5), crack = Math.abs(fbm(N3, u * 8, v * 8, 3) - 0.5);
    let c = mix3([58, 50, 44], [128, 112, 96], n); if (crack < 0.025) c = [30, 26, 24]; return c;
  }, 12);
  TEX.cavefloor = photoTex(128, mottled([66, 54, 42], [124, 104, 80], 8, 5, 0.9), 12);
  TEX.stone = photoTex(64, (u, v, x, y) => {
    const row = Math.floor(y / 16), off = (row % 2) * 16, col = Math.floor(((x + off) % 64) / 32);
    const ey = y % 16, ex = (x + off) % 32; if (ey < 1 || ex < 1) return [48, 40, 34];
    const t = hash2(row, col), n = fbm(N1, u * 16, v * 16, 4), lit = ey < 3 ? 1.12 : ey > 13 ? 0.8 : 1;
    const c = mix3([118 + t * 30, 100 + t * 24, 78 + t * 18], [176, 158, 128], n); return [c[0] * lit, c[1] * lit, c[2] * lit];
  }, 10);
  TEX.brick = photoTex(64, (u, v, x, y) => {
    const row = Math.floor(y / 8), off = (row % 2) * 8, col = Math.floor(((x + off) % 64) / 16);
    if (y % 8 < 1 || (x + off) % 16 < 1) return [70, 50, 40];
    const t = hash2(row * 5, col); return mix3([124 + t * 30, 64 + t * 16, 50 + t * 12], [158, 96, 74], fbm(N1, u * 16, v * 16, 2));
  }, 9);
  // a half-timbered panel: plaster between dark posts with a cross brace below the rail
  TEX.timber = photoTex(64, (u, v, x, y) => {
    const n = fbm(N1, u * 6, v * 6, 4), wood = () => { const g = fbm(N2, u * 40, v * 6, 3); return [58 + g * 34, 28 + g * 16, 20 + g * 12]; };
    if (x < 4 || x >= 60 || y < 4 || (y >= 30 && y < 34) || y >= 60) return wood();
    if (y >= 34) { const yy = (y - 34) / 26, xx = (x - 4) / 56; if (Math.abs(xx - yy) < 0.07 || Math.abs(xx - (1 - yy)) < 0.07) return wood(); }
    const stain = smooth(0.55, 0.8, fbm(N3, u * 3, v * 9, 3)); return mix3(mix3([186, 160, 112], [226, 206, 160], n), [140, 112, 76], stain * 0.5);
  }, 8);
  TEX.plaster = photoTex(128, (u, v) => {
    const n = fbm(N1, u * 4, v * 4, 4), stain = fbm(N3, u * 2, v * 8, 3);
    return mix3(mix3([196, 178, 142], [234, 222, 190], n), [150, 132, 100], smooth(0.62, 0.8, stain) * 0.5);
  }, 8);
  TEX.wood = photoTex(128, plank([82, 62, 42], [140, 110, 78], 16), 9);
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
  TEX.cobble = photoTex(64, (u, v) => {
    const [e, id] = cells(u, v, 4, 4), t = hash2(id, 5);
    if (e < 0.07) return [54, 50, 40]; const c = mix3([104 + t * 30, 104 + t * 28, 84 + t * 22], [150, 148, 122], fbm(N1, u * 16, v * 16, 3)); const k = e < 0.16 ? 0.8 : 1; return [c[0] * k, c[1] * k, c[2] * k];
  }, 9);
  TEX.leaves = photoTex(64, (u, v) => {
    const [e, id] = cells(u, v, 9, 9), t = hash2(id, 8), n = fbm(N1, u * 16, v * 16, 3);
    let c = mix3([18, 66, 22], [58, 128, 40], t * 0.6 + n * 0.4); if (e < 0.14) c = [8, 34, 14]; else if (t > 0.8) c = [88, 156, 54]; return c;
  }, 9);
  TEX.blossom = photoTex(64, (u, v) => {
    const [e, id] = cells(u, v, 9, 9), t = hash2(id, 8); let c = mix3([150, 36, 60], [230, 110, 140], t); if (e < 0.14) c = [70, 20, 34]; else if (t > 0.8) c = [250, 180, 196]; return c;
  }, 9);
  TEX.pine = photoTex(64, (u, v) => {
    const n = fbm(N1, u * 16, v * 16, 3), h = N2(u * 64, v * 64);
    let c = mix3([14, 50, 30], [44, 96, 52], n); if (h < 0.35) c = [8, 30, 20]; return c;
  }, 10);
  TEX.bark = photoTex(64, (u, v) => mix3([58, 42, 28], [122, 96, 68], fbm(N2, u * 32, v * 4, 3)), 10);
  TEX.water = photoTex(64, (u, v) => {
    const [e] = cells(u, v, 5, 5), n = fbm(N1, u * 8, v * 8, 3);
    let c = mix3([14, 44, 150], [30, 84, 190], n); if (e < 0.1) c = [70, 190, 170]; else if (e < 0.2) c = [36, 120, 190]; return c;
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
  const door = photoCanvas(64, plank([92, 50, 26], [150, 92, 50], 8), 9), dg = door.getContext('2d');
  dg.fillStyle = '#3a2a22'; dg.fillRect(0, 0, 64, 64); dg.save(); dg.beginPath(); dg.moveTo(4, 64); dg.lineTo(4, 26); dg.quadraticCurveTo(4, 3, 32, 3); dg.quadraticCurveTo(60, 3, 60, 26); dg.lineTo(60, 64); dg.clip();
  dg.drawImage(photoCanvas(64, plank([92, 50, 26], [150, 92, 50], 8), 9), 0, 0); dg.restore();
  dg.strokeStyle = '#1c1410'; dg.lineWidth = 2; dg.beginPath(); dg.moveTo(32, 3); dg.lineTo(32, 64); dg.stroke();
  dg.fillStyle = '#26262c'; for (const y of [22, 50]) { dg.fillRect(5, y, 20, 3); dg.fillRect(39, y, 20, 3); }
  dg.fillStyle = '#9a9aa2'; for (const y of [23, 51]) for (const x of [8, 14, 20, 42, 48, 54]) dg.fillRect(x, y, 1, 1);
  dg.strokeStyle = '#c8a850'; dg.lineWidth = 2; dg.beginPath(); dg.arc(27, 38, 2.5, 0, 7); dg.stroke(); dg.beginPath(); dg.arc(37, 38, 2.5, 0, 7); dg.stroke();
  TEX.door = texFrom(door, false);
  const win = photoCanvas(64, () => [60, 36, 24], 8), wg = win.getContext('2d');
  wg.fillStyle = '#d8d2c0'; wg.fillRect(5, 5, 54, 54);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    const gr = wg.createLinearGradient(8 + i * 17, 8 + j * 13, 22 + i * 17, 20 + j * 13);
    gr.addColorStop(0, '#16263e'); gr.addColorStop(0.5, '#4a769c'); gr.addColorStop(1, '#101a2c');
    wg.fillStyle = gr; wg.fillRect(8 + i * 17, 8 + j * 13, 14, 10);
  }
  TEX.window = texFrom(win, false);
  const glass = document.createElement('canvas'); glass.width = 32; glass.height = 64; const sg = glass.getContext('2d'); // a temple's coloured window
  sg.fillStyle = '#1a1612'; sg.fillRect(0, 0, 32, 64); const gc = ['#c03828', '#2858c0', '#e0b030', '#2c9050', '#8038a0', '#e8e0c0'];
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { if (j < 2 && Math.hypot(i - 1.5, j - 2.2) > 2.4) continue; sg.fillStyle = gc[Math.floor(hash2(i * 3.1, j * 7.7) * 6)]; sg.beginPath(); sg.moveTo(2 + i * 7 + 3.5, 3 + j * 6.6); sg.lineTo(2 + i * 7 + 6.4, 3 + j * 6.6 + 3); sg.lineTo(2 + i * 7 + 3.5, 3 + j * 6.6 + 6); sg.lineTo(2 + i * 7 + 0.6, 3 + j * 6.6 + 3); sg.fill(); }
  TEX.glass = texFrom(glass, false);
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
      g.strokeStyle = `rgb(${34 + arng() * 40 | 0},${84 + arng() * 50 | 0},${22 + arng() * 22 | 0})`; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x, 32 - h * 0.6, x + lean, 32 - h); g.stroke();
      if (flower && i % 3 === 0) { g.fillStyle = '#fff'; g.fillRect(x + lean - 2, 30 - h, 4, 4); g.fillStyle = '#e8c040'; g.fillRect(x + lean - 1, 31 - h, 2, 2); }
    }
    const t = texFrom(c, false); return t;
  };
  TEX.leaves.repeat.set(3, 2); TEX.blossom.repeat.set(3, 2);
  TEX.tuft = tuft(false); TEX.flower = tuft(true);
  // photographs take the place of the painted textures wherever one was packed
  for (const [k, im] of Object.entries(IMG.tex)) { if (k === 'sky') continue; const old = TEX[k], t = texFrom(imgCanvas(im)); if (old) t.repeat.copy(old.repeat); TEX[k] = t; }
  for (const k of ['tuft', 'flower']) if (IMG.sprite[k]) TEX[k] = texFrom(imgCanvas(IMG.sprite[k]), false);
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
// townsfolk reuse the painter with a plain trade colour
const CLASS_TINT = { keeper: [120, 84, 50], smith: [60, 54, 50], sister: [226, 220, 200], sage: [70, 50, 130], master: [140, 40, 34], warden: [120, 128, 142], reaver: [128, 60, 44], ranger: [58, 104, 58], templar: [220, 210, 180], pyromancer: [170, 44, 30], stormcaller: [48, 78, 160] };
const portraitCache = new Map();
function portraitCanvas(face, cls, expr) {
  const key = face + cls + expr; if (portraitCache.has(key)) return portraitCache.get(key);
  const PW = 96, PH = 112, c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d');
  const r = makeRng(face * 131 + 7), skin = SKINS[face % SKINS.length], hair = HAIRS[(face * 5 + 2) % HAIRS.length], tint = CLASS_TINT[cls];
  const css = (c3, k = 1, a = 1) => `rgba(${clamp(c3[0] * k, 0, 255) | 0},${clamp(c3[1] * k, 0, 255) | 0},${clamp(c3[2] * k, 0, 255) | 0},${a})`;
  const out = expr === 'out', style = face % 4, heavy = face % 2 === 0, cx = 48, dy = expr === 'wince' ? 3 : 0;
  const bg = g.createRadialGradient(40, 40, 6, 48, 56, 80); bg.addColorStop(0, '#5a5040'); bg.addColorStop(1, '#14100c'); g.fillStyle = bg; g.fillRect(0, 0, PW, PH);
  g.save(); if (out) { g.translate(cx, PH); g.rotate(0.2); g.translate(-cx, -PH + 8); }
  const ell = (x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  // shoulders and collar
  const sh = g.createLinearGradient(0, 80, 96, 112); sh.addColorStop(0, css(tint, 1.15)); sh.addColorStop(1, css(tint, 0.5));
  g.fillStyle = sh; g.beginPath(); g.moveTo(0, PH); g.quadraticCurveTo(8, 82, 34, 80); g.lineTo(62, 80); g.quadraticCurveTo(88, 82, 96, PH); g.fill();
  g.fillStyle = css(tint, 0.42); g.beginPath(); g.moveTo(34, 80); g.lineTo(48, 98); g.lineTo(62, 80); g.lineTo(58, 78); g.lineTo(48, 90); g.lineTo(38, 78); g.fill();
  // hair behind the head
  const hw = heavy ? 25 : 22, hy = 46 + dy;
  if (style !== 2) { ell(cx, hy - 6, hw + 6, 31, css(hair, 0.75)); if (style === 1 || style === 3) { g.fillStyle = css(hair, 0.7); g.fillRect(cx - hw - 6, hy - 6, hw * 2 + 12, style === 1 ? 44 : 30); } }
  // neck
  const ng = g.createLinearGradient(36, 0, 62, 0); ng.addColorStop(0, css(skin, 0.86)); ng.addColorStop(1, css(skin, 0.5)); g.fillStyle = ng; g.fillRect(37, 66 + dy, 22, 20);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(cx, 72 + dy, 14, 5, 0, 0, Math.PI); g.fill();
  // ears
  ell(cx - hw, hy + 1, 4, 7, css(skin, 0.8)); ell(cx + hw, hy + 1, 4, 7, css(skin, 0.6));
  // the head: lit from the upper left, with a soft jaw
  const hg = g.createRadialGradient(38, hy - 12, 4, cx, hy, 40); hg.addColorStop(0, css(skin, 1.14)); hg.addColorStop(0.55, css(skin, 0.98)); hg.addColorStop(1, css(skin, 0.56));
  g.fillStyle = hg; g.beginPath(); g.moveTo(cx - hw, hy - 8); g.quadraticCurveTo(cx - hw, hy - 34, cx, hy - 34); g.quadraticCurveTo(cx + hw, hy - 34, cx + hw, hy - 8);
  g.quadraticCurveTo(cx + hw, hy + 14, cx + (heavy ? 15 : 11), hy + 25); g.quadraticCurveTo(cx, hy + 33, cx - (heavy ? 15 : 11), hy + 25); g.quadraticCurveTo(cx - hw, hy + 14, cx - hw, hy - 8); g.fill();
  ell(cx - 13, hy + 9, 6, 5, 'rgba(200,90,70,0.16)'); ell(cx + 13, hy + 9, 6, 5, 'rgba(120,40,30,0.18)');
  g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.moveTo(cx + hw, hy - 8); g.quadraticCurveTo(cx + hw, hy + 14, cx + 11, hy + 25); g.quadraticCurveTo(cx + 10, hy, cx + 13, hy - 22); g.fill();
  // hair on top, and beards
  if (style !== 2) { g.fillStyle = css(hair); g.beginPath(); g.moveTo(cx - hw - 2, hy - 6); g.quadraticCurveTo(cx - hw - 3, hy - 40, cx, hy - 39); g.quadraticCurveTo(cx + hw + 3, hy - 40, cx + hw + 2, hy - 6); g.quadraticCurveTo(cx + hw - 3, hy - 24, cx + 6, hy - 25); g.quadraticCurveTo(cx - 8, hy - 20, cx - hw + 2, hy - 22); g.fill();
    g.strokeStyle = css(hair, 1.5, 0.5); g.lineWidth = 1; for (let i = 0; i < 9; i++) { const x = cx - hw + 4 + i * (hw * 2 - 8) / 8; g.beginPath(); g.moveTo(x, hy - 36 + Math.abs(i - 4) * 1.6); g.quadraticCurveTo(x - 3, hy - 30, x - 2 + (i - 4), hy - 24); g.stroke(); } }
  if (style === 2 || style === 0 && heavy) { g.fillStyle = css(hair, 0.9); g.beginPath(); g.moveTo(cx - hw + 3, hy + 8); g.quadraticCurveTo(cx - 14, hy + 34, cx, hy + 36); g.quadraticCurveTo(cx + 14, hy + 34, cx + hw - 3, hy + 8); g.quadraticCurveTo(cx + 10, hy + 15, cx, hy + 13); g.quadraticCurveTo(cx - 10, hy + 15, cx - hw + 3, hy + 8); g.fill(); }
  // headgear by class
  if (cls === 'warden') { const mg = g.createLinearGradient(20, 0, 76, 0); mg.addColorStop(0, '#c8d0dc'); mg.addColorStop(0.4, '#8e96a4'); mg.addColorStop(1, '#3c444e'); g.fillStyle = mg; g.beginPath(); g.moveTo(cx - hw - 4, hy - 12); g.quadraticCurveTo(cx - hw - 4, hy - 44, cx, hy - 44); g.quadraticCurveTo(cx + hw + 4, hy - 44, cx + hw + 4, hy - 12); g.lineTo(cx + hw + 4, hy - 8); g.lineTo(cx - hw - 4, hy - 8); g.fill(); g.fillStyle = '#4c545e'; g.fillRect(cx - 2, hy - 44, 4, 46); g.fillStyle = '#e0e6ee'; g.fillRect(cx - hw - 4, hy - 12, hw * 2 + 8, 2); }
  if (cls === 'reaver') { g.fillStyle = 'rgba(130,20,14,0.85)'; g.fillRect(cx - 20, hy + 2, 12, 3); g.fillRect(cx + 8, hy + 2, 12, 3); g.fillRect(cx - 16, hy + 8, 7, 3); g.fillRect(cx + 9, hy + 8, 7, 3); g.fillStyle = css(tint, 0.9); g.fillRect(cx - hw - 2, hy - 24, hw * 2 + 4, 6); }
  if (cls === 'ranger' || cls === 'pyromancer' || cls === 'stormcaller') {
    const og = g.createLinearGradient(8, 0, 88, 0); og.addColorStop(0, css(tint, 1.2)); og.addColorStop(1, css(tint, 0.5)); g.fillStyle = og;
    g.beginPath(); g.moveTo(10, 90); g.quadraticCurveTo(4, 2, cx, 3); g.quadraticCurveTo(92, 2, 86, 90); g.lineTo(74, 84); g.quadraticCurveTo(80, 18, cx, 17); g.quadraticCurveTo(16, 18, 22, 84); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.moveTo(cx, 17); g.quadraticCurveTo(80, 18, 74, 60); g.quadraticCurveTo(70, 26, cx, 24); g.quadraticCurveTo(26, 26, 22, 60); g.quadraticCurveTo(16, 18, cx, 17); g.fill();
  }
  if (cls === 'templar') { g.fillStyle = '#e8c040'; g.fillRect(cx - hw - 2, hy - 24, hw * 2 + 4, 5); g.fillStyle = '#fff4c0'; g.fillRect(cx - hw - 2, hy - 24, hw * 2 + 4, 1.5); ell(cx, hy - 22, 4, 4, '#3c8cd8'); ell(cx - 1, hy - 23, 1.4, 1.4, '#d0ecff'); }
  // brows, eyes, nose, mouth carry the expression
  const ey = hy - 3, grim = expr === 'grim', iris = ['#3a5a80', '#4a3420', '#3a6a40', '#5a5a62'][face % 4];
  ell(cx - 11, ey, 8, 5, 'rgba(60,20,10,0.22)'); ell(cx + 11, ey, 8, 5, 'rgba(40,10,6,0.3)');
  g.strokeStyle = css(hair, 0.6); g.lineWidth = 2.6; g.lineCap = 'round'; const bl = grim || expr === 'wince' ? 2.5 : 0;
  g.beginPath(); g.moveTo(cx - 18, ey - 7 - bl * 0.3); g.quadraticCurveTo(cx - 11, ey - 10, cx - 5, ey - 7 + bl); g.moveTo(cx + 18, ey - 7 - bl * 0.3); g.quadraticCurveTo(cx + 11, ey - 10, cx + 5, ey - 7 + bl); g.stroke();
  g.strokeStyle = '#1a100c'; g.lineWidth = 1.6;
  if (out) { g.beginPath(); g.moveTo(cx - 16, ey); g.quadraticCurveTo(cx - 11, ey + 2, cx - 6, ey); g.moveTo(cx + 6, ey); g.quadraticCurveTo(cx + 11, ey + 2, cx + 16, ey); g.stroke(); }
  else if (expr === 'wince') { g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 17, ey - 2); g.lineTo(cx - 7, ey + 1); g.lineTo(cx - 16, ey + 3); g.moveTo(cx + 17, ey - 2); g.lineTo(cx + 7, ey + 1); g.lineTo(cx + 16, ey + 3); g.stroke(); }
  else for (const s of [-1, 1]) {
    const ex = cx + s * 11, open = expr === 'glad' ? 2.2 : grim ? 2.4 : 3.2;
    ell(ex, ey, 5.6, open, '#efe8dc'); ell(ex + 0.6, ey, 2.9, Math.min(open, 2.9), iris); ell(ex + 0.6, ey, 1.4, 1.4, '#0c0808'); ell(ex - 0.4, ey - 1, 0.8, 0.8, '#fff');
    g.beginPath(); g.moveTo(ex - 6, ey + 0.5); g.quadraticCurveTo(ex, ey - open - 1.6, ex + 6, ey + 0.5); g.stroke();
    g.strokeStyle = 'rgba(60,20,10,0.4)'; g.beginPath(); g.moveTo(ex - 5, ey + 1); g.quadraticCurveTo(ex, ey + open + 0.8, ex + 5, ey + 1); g.stroke(); g.strokeStyle = '#1a100c';
  }
  g.fillStyle = css(skin, 0.62, 0.7); g.beginPath(); g.moveTo(cx + 1, ey - 2); g.lineTo(cx + 5, ey + 13); g.lineTo(cx, ey + 15); g.fill();
  g.fillStyle = css(skin, 1.2, 0.55); g.fillRect(cx - 2, ey - 1, 2, 12);
  ell(cx - 3, ey + 14.5, 1.4, 1, 'rgba(40,10,6,0.6)'); ell(cx + 3.4, ey + 14.5, 1.4, 1, 'rgba(40,10,6,0.6)');
  const my = hy + 19; g.lineWidth = 2;
  if (expr === 'wince') { ell(cx, my + 1, 7, 4.5, '#3a0c08'); g.fillStyle = '#e8e0d0'; g.fillRect(cx - 5, my - 2.5, 10, 2); }
  else if (expr === 'glad') { g.fillStyle = '#7a2c22'; g.beginPath(); g.moveTo(cx - 9, my - 2); g.quadraticCurveTo(cx, my + 8, cx + 9, my - 2); g.quadraticCurveTo(cx, my + 2, cx - 9, my - 2); g.fill(); g.fillStyle = '#e8e0d0'; g.fillRect(cx - 5, my - 0.5, 10, 1.6); }
  else { g.strokeStyle = '#5a1e16'; g.beginPath(); g.moveTo(cx - 8, my + (grim ? 1 : 0)); g.quadraticCurveTo(cx, my + (grim ? -2 : out ? 2 : 0.6), cx + 8, my + (grim ? 1 : 0)); g.stroke(); ell(cx, my + 2.6, 5.5, 1.8, 'rgba(170,70,60,0.5)'); }
  g.restore();
  // grain and a shallow colour depth: the scanned look
  const img = g.getImageData(0, 0, PW, PH), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 22; let R = d[i] + n, G = d[i + 1] + n, B = d[i + 2] + n;
    if (out) { const m = (R + G + B) / 3; R = lerp(R, m, 0.8) * 0.7; G = lerp(G, m, 0.8) * 0.7; B = lerp(B, m, 0.8) * 0.78; }
    if (expr === 'wince') { R = R * 1.1 + 12; G *= 0.88; B *= 0.88; }
    d[i] = Math.round(clamp(R, 0, 255) / 12) * 12; d[i + 1] = Math.round(clamp(G, 0, 255) / 12) * 12; d[i + 2] = Math.round(clamp(B, 0, 255) / 12) * 12;
  }
  g.putImageData(img, 0, 0);
  portraitCache.set(key, c); return c;
}
function drawPortrait(x, y, w, h, face, cls, expr, oval) { // oval: clipped to an ellipse, for the frame's niches
  if (oval) { ctx.save(); ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); ctx.clip(); }
  const im = faceImage(face, cls, expr); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im || portraitCanvas(face, cls, expr), x, y, w, h);
  if (oval) ctx.restore();
}

// ---- Item icons, drawn ----------------------------------------------------------------------
const RARITY = [['Common', '#d8d0bc'], ['Fine', '#58c8ff'], ['Rare', '#ffb030']];
function drawItemIcon(x, y, s, item) {
  const pic = IMG.icon[item.id]; if (pic) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(pic, x, y, s, s); return; }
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

// ---- Packed art: photographs, cut-outs and models, unpacked once before the world is built ---------
const IMG = { tex: {}, sprite: {}, face: {}, room: {}, icon: {} }, MODELS = {};
const FACE_OF = { smith: 'orlen', master: 'varga', sage: 'ilmar', sister: 'maren', keeper: 'reeve' };
function imgCanvas(im) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return c; }
/** The photograph for a face: a hero's by number, a keeper's by trade; wincing or out cold when there is one. */
function faceImage(face, cls, expr) { const base = FACE_OF[cls] || 'f' + (face % 8); return IMG.face[base + (expr === 'wince' ? '_wince' : expr === 'out' ? '_out' : '')] || IMG.face[base]; }
/** Unpacks every picture and model in window.ART and window.ART_MODELS. Resolves when all are ready; a failed one is skipped. */
function loadArt() {
  const jobs = [], A = window.ART || {};
  for (const grp of Object.keys(IMG)) for (const [k, v] of Object.entries(A[grp] || {})) jobs.push(new Promise(res => { const im = new Image(); im.onload = () => { IMG[grp][k] = im; res(); }; im.onerror = () => res(); im.src = v.src || v; }));
  if (window.THREE_GLTFLoader) for (const [k, b64] of Object.entries(window.ART_MODELS || {})) jobs.push(new Promise(res => {
    const bin = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0)); new THREE_GLTFLoader().parse(bin.buffer, '', g => { MODELS[k] = g; res(); }, () => res());
  }));
  return Promise.all(jobs);
}
