// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// What is drawn over the world: the carved frame and its portraits, the pack, the town's rooms, and each screen.
'use strict';

const mouse = { x: -1, y: -1 }, regions = [], clickQ = [];
const UI = { tip: null, pat: {}, map: null };
const GOLD = '#f4d860', INK = '#f2eee2', DIM = '#b4b0a4', GOOD = '#90e080', BAD = '#ff8a70', DARK = '#2a2620';
const VR = { x: 16, y: 16, w: 924, h: 552 }, CX = 956, CW = 308; // the view, and the column to its right
function toLogical(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
const locked = () => document.pointerLockElement === canvas;
function releasePointer() { if (document.pointerLockElement) document.exitPointerLock(); }
function tryLock() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* no pointer lock here: the arrow keys still turn */ } }
canvas.addEventListener('mousemove', e => {
  if (locked()) { if (scene === 'play' && !state.panel) { state.yaw -= e.movementX * tune.mouse_sens; state.pitch = clamp(state.pitch - e.movementY * tune.mouse_sens, -1.25, 1.25); } return; }
  const p = toLogical(e); mouse.x = p.x; mouse.y = p.y;
});
canvas.addEventListener('pointerdown', e => {
  if (locked()) { if (e.button === 0) { hit.add('Mouse0'); down.add('Mouse0'); } return; }
  const p = toLogical(e); mouse.x = p.x; mouse.y = p.y;
  for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) { clickQ.push(r.fn); return; } }
  if (scene === 'play' && !state.panel && !state.cursor && p.x > VR.x && p.x < VR.x + VR.w && p.y > VR.y && p.y < VR.y + VR.h) tryLock();
});
addEventListener('pointerup', () => down.delete('Mouse0'));
function processClicks() { while (clickQ.length) clickQ.shift()(); }
function openPanel(p) { p.page = 0; p.tab = p.tab || 0; p.relock = locked(); state.panel = p; state.hover = null; releasePointer(); down.delete('Mouse0'); }
function closePanel() { const p = state.panel; state.panel = null; SFX.ui(); if (p.then) p.then(); if (p.relock && scene === 'play') tryLock(); }

// ---- Drawing helpers ---------------------------------------------------------------------------------
function T(s, x, y, size, c = INK, align = 'left', bold = false, italic = false) { text(s, x, y, size, c, align, FONT, (italic ? 'italic ' : '') + (bold ? 'bold' : '')); }
const TI = (s, x, y, size, c = INK, align = 'left', bold = false) => T(s, x, y, size, c, align, bold, true);
function wrap(s, x, y, maxW, lh, size, c = INK, bold = false, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold' : ''} ${size}px ${FONT}`; const words = s.split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { T(line, x, y, size, c, 'left', bold, italic); y += lh; line = w; } else line = t; }
  if (line) { T(line, x, y, size, c, 'left', bold, italic); y += lh; } return y;
}
function initPatterns() {
  const mkp = (fn, grain, size = 128) => ctx.createPattern(photoCanvas(size, fn, grain), 'repeat');
  const vein = (u, v, f, n) => Math.abs(fbm(n, u * f + fbm(N3, u * 4, v * 4, 3) * 3, v * f, 4) - 0.5);
  UI.pat.marble = mkp((u, v) => { const n = fbm(N1, u * 6, v * 6, 4), e = vein(u, v, 5, N2); let c = mix3([150, 148, 144], [206, 204, 198], n); if (e < 0.03) c = mix3([104, 102, 104], c, e / 0.03); return c; }, 6);
  UI.pat.slate = mkp((u, v) => { const n = fbm(N1, u * 7, v * 7, 5), e = vein(u, v, 6, N3); let c = mix3([58, 60, 60], [104, 106, 104], n); if (e < 0.025) c = mix3([36, 38, 40], c, e / 0.025); return c; }, 7);
  UI.pat.wood = mkp((u, v) => { const g = fbm(N2, u * 3 + fbm(N1, u * 2, v * 6, 2) * 2, v * 40, 3); return [70 + g * 56, 36 + g * 30, 18 + g * 16]; }, 6);
  UI.pat.planks = mkp((u, v, x, y) => { const row = Math.floor(y / 32), g = fbm(N2, u * 40, v * 3 + row * 3.7 + fbm(N1, u * 5, v * 5, 2) * 1.2, 3); let c = [84 + g * 62, 42 + g * 34, 20 + g * 18]; if (y % 32 < 2) c = [30, 16, 8]; return c; }, 6);
  UI.pat.leather = mkp((u, v, x, y) => { const g = fbm(N1, u * 16, v * 16, 4); if (x % 64 < 1 || y % 64 < 1) return [40, 22, 10]; return [64 + g * 40, 38 + g * 24, 14 + g * 14]; }, 8);
  UI.pat.parch = mkp((u, v) => { const g = fbm(N1, u * 5, v * 5, 4); return [198 + g * 34, 190 + g * 32, 164 + g * 30]; }, 4);
  UI.pat.green = mkp((u, v) => { const e = vein(u, v, 5, N2), n = fbm(N1, u * 8, v * 8, 4); let c = mix3([14, 50, 40], [30, 86, 66], n); if (e < 0.03) c = [120, 160, 140]; return c; }, 5);
}
function slab(x, y, w, h, pat = 'marble', bevel = 2) {
  ctx.fillStyle = UI.pat[pat]; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,250,0.4)'; ctx.fillRect(x, y, w, bevel); ctx.fillRect(x, y, bevel, h);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y + h - bevel, w, bevel); ctx.fillRect(x + w - bevel, y, bevel, h);
}
function inset(x, y, w, h, pat = 'slate') { // sunk into the frame
  ctx.fillStyle = UI.pat[pat] || pat; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillStyle = 'rgba(255,255,250,0.35)'; ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x + w - 2, y, 2, h);
}
const over = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
function bronze(x, y, w, h, hot, off) { // a cast plaque, lit from above
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, off ? '#6a6456' : hot ? '#fff0a8' : '#e8cc78'); g.addColorStop(0.5, off ? '#4e4a40' : '#a8842c'); g.addColorStop(1, off ? '#34322c' : '#5a4210');
  ctx.fillStyle = '#1c1408'; ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(h / 2, 12)); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, Math.min(h / 2 - 2, 10)); ctx.fill();
}
function btn(x, y, w, h, label, fn, o = {}) {
  const hot = !o.disabled && over(x, y, w, h);
  bronze(x, y, w, h, hot || o.on, o.disabled);
  T(label, x + w / 2, y + h / 2 + 1, o.size || 14, o.disabled ? '#a09a88' : '#20160a', 'center', true);
  if (!o.disabled) regions.push({ x, y, w, h, fn });
}
function link(label, x, y, size, fn, o = {}) { // a line of a keeper's menu
  ctx.font = `italic  ${size}px ${FONT}`; const w = ctx.measureText(label).width, hot = !o.disabled && over(x - w / 2 - 8, y - size * 0.7, w + 16, size * 1.4);
  TI(label, x, y, size, o.disabled ? '#8a8474' : hot || o.on ? GOLD : INK, 'center'); if (!o.disabled) regions.push({ x: x - w / 2 - 8, y: y - size * 0.7, w: w + 16, h: size * 1.4, fn });
}
function vbar(x, y, w, h, f, c) { inset(x, y, w, h, '#14120e'); f = clamp(f, 0, 1); const fh = (h - 4) * f; ctx.fillStyle = c; ctx.fillRect(x + 2, y + h - 2 - fh, w - 4, fh); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 3, y + h - 2 - fh, 2, fh); }
function bar(x, y, w, h, f, c) { ctx.fillStyle = '#14120e'; ctx.fillRect(x, y, w, h); ctx.fillStyle = c; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(f, 0, 1)), h - 2); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(f, 0, 1)), 2); }
function ovalFrame(cx, cy, rx, ry, on) { // a bronze rim round a portrait niche
  const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry); g.addColorStop(0, on ? '#fff4b0' : '#d8d4c8'); g.addColorStop(0.5, on ? '#c89c30' : '#7c7a74'); g.addColorStop(1, on ? '#6a4c10' : '#3a3834');
  ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(cx, cy, rx + 2, ry + 2, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, rx - 0.5, ry - 0.5, 0, 0, 7); ctx.stroke();
}

// ---- The carved frame: marble round the view, a column of instruments, the company along the foot ----
function drawSurround() {
  ctx.fillStyle = UI.pat.marble; ctx.fillRect(0, 0, W, VR.y); ctx.fillRect(0, VR.y + VR.h, W, H - VR.y - VR.h); ctx.fillRect(0, VR.y, VR.x, VR.h); ctx.fillRect(VR.x + VR.w, VR.y, W - VR.x - VR.w, VR.h);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(VR.x - 3, VR.y - 3, VR.w + 6, 3); ctx.fillRect(VR.x - 3, VR.y, 3, VR.h + 3); ctx.fillStyle = 'rgba(255,255,250,0.5)'; ctx.fillRect(VR.x, VR.y + VR.h, VR.w + 3, 3); ctx.fillRect(VR.x + VR.w, VR.y - 3, 3, VR.h + 3);
  for (const px of [3, VR.x + VR.w + 4, W - 13]) { // pilasters with gilt bands
    const g = ctx.createLinearGradient(px, 0, px + 10, 0); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.4)'); ctx.fillStyle = g; ctx.fillRect(px, 0, 10, H);
    for (const py of [60, 300, 540]) { ctx.fillStyle = '#e8cc78'; ctx.fillRect(px - 1, py, 12, 8); ctx.fillStyle = '#6a4c10'; ctx.fillRect(px - 1, py + 6, 12, 2); }
  }
}
function drawWorld() {
  const S = state, sh = S.shake, t = S.t, bob = Math.sin(S.stride / tune.stride_length * Math.PI * 2) * tune.head_bob * S.bobT;
  setView(VR.x, VR.y, VR.w, VR.h);
  const P = S.panel;
  if (P && KEEPERS[P.type]) { if (!P.tab && !IMG.room[P.type]) renderRoom(P.type, t + screenT); return; }
  renderWorld({ x: S.pos.x, y: S.eyeY + bob - Math.abs(S.kickP) * 0.3, z: S.pos.z, yaw: S.yaw + S.kickY + Math.sin(t * 71) * sh, pitch: S.pitch + S.kickP + Math.sin(t * 53) * sh, roll: S.roll + Math.sin(t * 61) * sh * 0.6 }, t, { flash: S.flash, flashAmt: S.flashAmt, dark: S.dark }, STEP);
}
function buildMap() {
  const c = document.createElement('canvas'); c.width = c.height = 360; const g = c.getContext('2d'), img = g.createImageData(360, 360), d = img.data;
  for (let y = 0; y < 360; y++) for (let x = 0; x < 360; x++) {
    const wx = x - 180, wz = y - 180, h = terrainH(wx, wz); let col = mix3([30, 96, 28], [80, 150, 50], clamp(h / 10 + 0.3, 0, 1));
    if (fbm(NT2, wx * 0.022 + 3, wz * 0.022 + 9, 3) > 0.6) col = [128, 78, 44];
    if (h < WATER_Y) col = [24, 60, 170]; else if (distRoad(wx, wz) < 2.6) col = [150, 96, 56];
    if (Math.abs(wx) < 38 && Math.abs(wz - 62) < 32) col = [136, 132, 108];
    const i = (y * 360 + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); g.fillStyle = '#a84030'; for (const b of COL.boxes) g.fillRect(b.x0 + 180, b.z0 + 180, Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0));
  UI.map = c;
}
function archPath(x, y, w, h) { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + h * 0.42); ctx.quadraticCurveTo(x, y, x + w / 2, y); ctx.quadraticCurveTo(x + w, y, x + w, y + h * 0.42); ctx.lineTo(x + w, y + h); ctx.closePath(); }
function drawMinimap(x, y, w, h) {
  const S = state, cx = x + w / 2, cy = y + h * 0.56; if (!UI.map) buildMap();
  ctx.save(); archPath(x, y, w, h); ctx.clip(); ctx.fillStyle = '#0c0a08'; ctx.fillRect(x, y, w, h);
  const k = S.area === 'mine' ? 3 : 1.6; // pixels per metre
  if (S.area === 'valley') { ctx.imageSmoothingEnabled = false; ctx.drawImage(UI.map, S.pos.x + 180 - w / 2 / k, S.pos.z + 180 - h * 0.56 / k, w / k, h / k, x, y, w, h); ctx.imageSmoothingEnabled = true; }
  else for (const key in S.seen) { const [i, j] = key.split(',').map(Number), ch = mineCell(i, j); if (ch === '#' || ch === ' ') continue; const p = cellPos(i, j); ctx.fillStyle = ch === 'E' ? '#b0d0ff' : '#8a7458'; ctx.fillRect(cx + (p.x - 2 - S.pos.x) * k, cy + (p.z - 2 - S.pos.z) * k, CELL * k + 0.5, CELL * k + 0.5); }
  const dot = (px, pz, c, s) => { ctx.fillStyle = c; ctx.fillRect(cx + (px - S.pos.x) * k - s / 2, cy + (pz - S.pos.z) * k - s / 2, s, s); };
  for (const m of S.monsters) if (!m.dead && m.awake && m.area === S.area) dot(m.x, m.z, '#ff3020', m.r > 1 ? 7 : 5);
  for (const l of S.loot) if (l.area === S.area) dot(l.x, l.z, '#ffe060', 5);
  ctx.translate(cx, cy); ctx.rotate(-S.yaw); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#3a3834'; ctx.lineWidth = 6; archPath(x, y, w, h); ctx.stroke(); ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = 2; archPath(x - 2, y - 2, w + 4, h + 4); ctx.stroke();
  const names = ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'], a = ((S.yaw % 6.2832) + 6.2832) % 6.2832, nm = names[Math.round(a / (Math.PI / 4)) % 8];
  bronze(cx - 26, y - 8, 52, 22, false); T(nm, cx, y + 4, 14, '#20160a', 'center', true);
}
function drawColumnFoot() { // the purse, always in sight
  const S = state, y = 544; inset(CX + 8, y, CW - 16, 50, '#1c1a16');
  ctx.fillStyle = '#c89c30'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(CX + 34, y + 38 - i * 6, 13, 5, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#5a4210'; ctx.lineWidth = 1; ctx.stroke(); }
  T(String(S.gold), CX + 56, y + 26, 20, GOLD, 'left', true);
  drawItemIcon(CX + 164, y + 9, 32, ITEMS.potion); T(`${S.potions}`, CX + 204, y + 26, 20, '#ff9a88', 'left', true); TI('(H)', CX + 234, y + 27, 13, DIM);
}
function drawColumn() { // the right-hand column while roaming
  const S = state; drawMinimap(CX + 24, 28, CW - 48, 196);
  inset(CX + 8, 240, CW - 16, 58);
  if (S.target && !S.target.dead) { const m = S.target; TI(m.name, CX + CW / 2, 258, 16, INK, 'center', true); bar(CX + 34, 274, CW - 68, 12, m.hp / m.maxHp, '#c02820'); }
  else TI(S.quest === 2 ? 'Take the Lantern to the Reeve' : S.quest === 1 ? 'Retake the old mine' : S.quest >= 3 ? 'The mine is won' : 'Speak with the Reeve', CX + CW / 2, 269, 15, GOLD, 'center');
  inset(CX + 8, 308, CW - 16, 226); // the chronicle
  let lines = []; ctx.font = `italic  13px ${FONT}`;
  for (const l of S.log.slice(-12)) { let line = ''; for (const w of l.s.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > CW - 40 && line) { lines.push({ s: line, c: l.c }); line = w; } else line = t; } lines.push({ s: line, c: l.c }); }
  lines = lines.slice(-12); lines.forEach((l, i) => TI(l.s, CX + 20, 324 + i * 17.5, 13, l.c));
  drawColumnFoot();
  btn(CX + 10, 612, 142, 40, 'Pack (I)', () => openPanel({ type: 'party' })); btn(CX + 156, 612, 142, 40, 'Pause (P)', () => { scene = 'pause'; });
  btn(CX + 10, 658, 142, 40, 'Draught (H)', drinkPotion, { disabled: !S.potions }); btn(CX + 156, 658, 142, 40, muted ? 'Sound off (M)' : 'Sound on (M)', () => setMuted(!muted), { size: 13 });
}
function drawParty() { // the company along the foot of the frame
  const S = state, y0 = 606;
  S.party.forEach((h, i) => {
    const x = 16 + i * 231, up = alive(h), ly = -h.lunge * 6, cx = x + 50, cy = y0 + 50 + ly, sel = i === S.sel && !!S.panel;
    ctx.fillStyle = '#14120e'; ctx.beginPath(); ctx.ellipse(cx, cy, 40, 47, 0, 0, 7); ctx.fill();
    drawPortrait(cx - 40, cy - 47, 80, 94, h.face, h.cls, up ? h.expr : 'out', true);
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, 40, 47, 0, 0, 7); ctx.clip();
    if (h.hurt > 0) { ctx.fillStyle = `rgba(200,0,0,${h.hurt * 0.55})`; ctx.fillRect(cx - 40, cy - 47, 80, 94); } if (h.heal > 0) { ctx.fillStyle = `rgba(120,255,140,${h.heal * 0.4})`; ctx.fillRect(cx - 40, cy - 47, 80, 94); }
    if (h.poison > 0 && up) { ctx.fillStyle = 'rgba(90,200,40,0.25)'; ctx.fillRect(cx - 40, cy - 47, 80, 94); } ctx.restore();
    ovalFrame(cx, cy, 40, 47, sel);
    // the ready gem: lit when this hero can act
    const ready = up && h.recover <= 0, gx = x + 96, gy = y0 + 8; ctx.fillStyle = '#14120e'; ctx.beginPath(); ctx.arc(gx, gy, 8, 0, 7); ctx.fill();
    if (up && !ready) { ctx.strokeStyle = '#e8cc78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, 6, -Math.PI / 2, -Math.PI / 2 + (1 - h.recover / h.recoverMax) * 6.283); ctx.stroke(); }
    ctx.fillStyle = ready ? '#40e060' : up ? '#3a3020' : '#701010'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fill(); if (ready) { ctx.fillStyle = 'rgba(200,255,210,0.9)'; ctx.fillRect(gx - 2, gy - 3, 2, 2); }
    const hf = h.hp / maxHp(h), ms = maxSp(h); vbar(x + 108, y0 + 4, 12, 90, hf, hf > 0.5 ? '#30b040' : hf > 0.25 ? '#d0b020' : '#d03020'); vbar(x + 123, y0 + 4, 12, 90, ms ? h.sp / ms : 0, '#2858d8');
    const tx = x + 144; T(`${i + 1}`, tx, y0 + 12, 15, '#6a4c10', 'left', true); T(h.name, tx + 14, y0 + 12, 14, up ? DARK : '#7a7468', 'left', true);
    T(`${Math.ceil(h.hp)} / ${maxHp(h)}`, tx, y0 + 33, 13, '#7a1c10', 'left', true); if (ms) T(`${Math.floor(h.sp)} / ${ms}`, tx, y0 + 51, 13, '#1c3c9a', 'left', true);
    TI(canTrain(h) ? 'Ready to train' : 'Level ' + h.level, tx, y0 + 70, 12, canTrain(h) ? '#8a5a00' : '#4a4640', 'left', canTrain(h));
    const act = h.ready && h.spells.includes(h.ready) ? SPELLS[h.ready].name : h.weapon ? h.weapon.name : 'Fists';
    ctx.font = `italic  12px ${FONT}`; let an = act; while (ctx.measureText(an).width > 80 && an.length > 4) an = an.slice(0, -1); TI(an, tx, y0 + 87, 12, h.ready ? '#1c3c9a' : '#4a4640');
    regions.push({ x, y: y0, w: 226, h: 98, fn: () => { S.sel = i; if (!S.panel) openPanel({ type: 'party' }); SFX.ui(); } });
  });
}
function statusLine(s, c = INK) { inset(VR.x, 578, VR.w, 24, '#3c3c3a'); if (s) TI(s, VR.x + VR.w / 2, 591, 15, c, 'center'); }
function drawHUD() {
  const S = state, vcx = VR.x + VR.w / 2, vcy = VR.y + VR.h / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(VR.x, VR.y, VR.w, VR.h); ctx.clip();
  if (S.panel && KEEPERS[S.panel.type] && !S.panel.tab && IMG.room[S.panel.type]) { ctx.imageSmoothingEnabled = true; ctx.drawImage(IMG.room[S.panel.type], VR.x, VR.y, VR.w, VR.h); } // the room behind the door, as a picture
  if (!S.panel) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(vcx - 1, vcy - 8, 2, 5); ctx.fillRect(vcx - 1, vcy + 3, 2, 5); ctx.fillRect(vcx - 8, vcy - 1, 5, 2); ctx.fillRect(vcx + 3, vcy - 1, 5, 2); }
  for (const s of S.slashes) {
    const p = s.t / 0.22, a0 = s.side < 0 ? Math.PI * 1.08 : Math.PI * 1.92, a1 = a0 + s.side * (0.2 + p * 1.5);
    ctx.strokeStyle = `rgba(255,250,235,${(1 - p) * 0.85})`; ctx.lineWidth = (s.heavy ? 30 : 18) * (1 - p * 0.6); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(vcx + s.side * 120, VR.y + VR.h * 1.1, 360, Math.min(a0, a1) - p * 0.5 * s.side, Math.max(a0, a1) - p * 0.5 * s.side); ctx.stroke();
  }
  if (CHEAP && S.dark > 0) { ctx.fillStyle = `rgba(0,0,0,${S.dark})`; ctx.fillRect(VR.x, VR.y, VR.w, VR.h); }
  ctx.restore();
  drawSurround(); drawParty();
  const P = S.panel;
  statusLine(P ? P.status || '' : S.prompt ? 'E:  ' + S.prompt.label : S.cursor ? 'Cursor free. Tab returns to the fight.' : !locked() && S.t < 40 && S.t > 1 ? 'Click the view to look with the mouse' : '', S.prompt && !P ? GOLD : INK);
  if (!P) drawColumn();
}

// ---- Panels: the pack, the town's rooms, speech ----------------------------------------------------------
function itemLines(it, h) {
  const L = [{ s: it.name, c: RARITY[it.rarity || 0][1], b: true }, { s: RARITY[it.rarity || 0][0] + (it.kind === 'weapon' ? ' ' + SKILLS[it.type] : it.kind === 'armor' ? (it.type === 'cloth' ? ' Cloth' : ' ' + SKILLS[it.type] + ' armour') : it.kind === 'trinket' ? ' trinket' : ''), c: DIM }];
  const cmp = (label, a, b, unit = '', lowGood = false) => { const d = a - b; let s = `${label} ${unit === 's' ? a.toFixed(2) + ' s' : a}`, c = INK; if (Math.abs(d) > 0.005 && h) { const better = lowGood ? d < 0 : d > 0; s += `  (${Math.abs(d).toFixed(unit === 's' ? 2 : 1)} ${better ? 'better' : 'worse'})`; c = better ? GOOD : BAD; } L.push({ s, c }); };
  if (it.kind === 'weapon') { const o = h && h.weapon, avg = w => w ? (w.dmg[0] + w.dmg[1]) / 2 : 2; L.push({ s: `Damage ${it.dmg[0]} to ${it.dmg[1]}`, c: INK }); cmp('Average', avg(it), avg(o)); cmp('Recovery', it.rec, o ? o.rec : 1.2, 's', true); if (it.sp) L.push({ s: `+${it.sp} spell points`, c: '#a8c8ff' }); }
  if (it.kind === 'armor') cmp('Armour', it.armor, h && h.armor ? h.armor.armor : 0);
  if (it.kind === 'trinket') { if (it.hp) L.push({ s: `+${it.hp} health`, c: GOOD }); if (it.sp) L.push({ s: `+${it.sp} spell points`, c: '#a8c8ff' }); if (it.mig) L.push({ s: `+${it.mig} Might`, c: GOOD }); }
  if (it.kind === 'potion') L.push({ s: `Restores ${tune.potion_heal} health and cures poison`, c: INK });
  if (it.kind === 'quest') L.push({ s: 'It burns without oil.', c: INK });
  if (h && it.kind !== 'potion' && it.kind !== 'quest' && !canUse(h, it)) L.push({ s: `${h.name} lacks the skill`, c: BAD });
  if (it.price) L.push({ s: `Worth ${it.price} gold`, c: DIM });
  return L;
}
function drawTip() {
  const t = UI.tip; if (!t) return; ctx.font = `bold 14px ${FONT}`; let w = 0; for (const l of t.lines) w = Math.max(w, ctx.measureText(l.s).width); w += 32;
  const h = t.lines.length * 19 + 20, x = clamp(mouse.x + 16, 4, W - w - 4), y = clamp(mouse.y + 12, 4, H - h - 4);
  ctx.fillStyle = '#d8c888'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip(); ctx.fillStyle = UI.pat.slate; ctx.fillRect(x, y, w, h); ctx.restore();
  t.lines.forEach((l, i) => T(l.s, x + 16, y + 20 + i * 19, 14, l.c, 'left', !!l.b, !l.b));
}
function slot(x, y, s, item, fn, hero, bare) {
  if (!bare) inset(x, y, s, s, '#1a120a'); if (!item) return;
  if (!bare) { ctx.strokeStyle = RARITY[item.rarity || 0][1]; ctx.globalAlpha = item.rarity ? 0.9 : 0.25; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4); ctx.globalAlpha = 1; }
  if (bare) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x + s / 2 + 4, y + s - 4, s * 0.4, 5, 0, 0, 7); ctx.fill(); ctx.restore(); }
  drawItemIcon(x + 4, y + 4, s - 8, item);
  if (over(x, y, s, s)) { UI.tip = { lines: itemLines(item, hero) }; ctx.fillStyle = 'rgba(255,220,140,0.15)'; ctx.fillRect(x, y, s, s); }
  if (fn) regions.push({ x, y, w: s, h: s, fn });
}
function packGrid(x, y, fn, hero, s = 74) { for (let k = 0; k < 24; k++) { const it = state.pack[k]; slot(x + (k % 8) * (s + 4), y + Math.floor(k / 8) * (s + 4), s, it, it ? () => fn(k) : null, hero); } }
function skillRows(x, yy, h, i, hall, cols) {
  TI(`Skills for ${h.name}`, x, yy, 20, GOLD); TI(`Skill points: ${h.skillPts}`, x + cols * 420 - 30, yy, 18, h.skillPts ? GOLD : INK, 'right'); yy += 40;
  Object.keys(h.skills).forEach((s, n) => {
    const cx = x + (n % cols) * 430, cy = yy + Math.floor(n / cols) * 34;
    TI(`${SKILLS[s]}`, cx, cy, 17, INK); TI(`${h.skills[s]}${h.expert[s] ? '  Expert' : ''}`, cx + 160, cy, 17, h.expert[s] ? GOLD : INK, 'left', true);
    if (h.skillPts >= h.skills[s] + 1) btn(cx + 262, cy - 13, 110, 26, `Raise (${h.skills[s] + 1})`, () => raiseSkill(i, s), { size: 13 });
    else if (hall && !h.expert[s] && h.skills[s] >= 3) btn(cx + 262, cy - 13, 110, 26, 'Expert 150', () => trainExpert(i, s), { size: 13 });
  });
  return yy + Math.ceil(Object.keys(h.skills).length / cols) * 34;
}
function page(pat) { ctx.fillStyle = UI.pat[pat]; ctx.fillRect(VR.x, VR.y, VR.w, VR.h); } // a page laid over the view
function box(x, y, w, h) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w, h); ctx.strokeStyle = 'rgba(255,255,250,0.35)'; ctx.strokeRect(x + 2, y + 2, w, h); }
function columnPanel(pat, title) { ctx.fillStyle = UI.pat[pat]; ctx.fillRect(CX + 4, VR.y, CW - 8, 520); box(CX + 4, VR.y, CW - 10, 518); TI(title, CX + CW / 2, 40, 21, INK, 'center', true); drawColumnFoot(); }
function keeperPortrait(k, y) { ctx.fillStyle = '#14120e'; ctx.fillRect(CX + CW / 2 - 52, y, 104, 122); const save = CLASS_TINT[k.tint]; drawPortrait(CX + CW / 2 - 48, y + 5, 96, 112, k.face, k.tint, 'calm'); box(CX + CW / 2 - 53, y - 1, 104, 122); TI(k.name, CX + CW / 2, y + 142, 17, '#8cc4ff', 'center'); return save; }
function drawPanel() {
  const P = state.panel, S = state; UI.tip = null; if (!P) return; const hero = S.party[S.sel], vx = VR.x, vy = VR.y, vw = VR.w, vh = VR.h; P.status = '';
  if (P.type === 'dialog') {
    columnPanel('wood', P.title); const k = Object.values(KEEPERS).find(q => P.title.includes(q.name)); let y = 80; if (P.face) { keeperPortrait(P.face, 62); y = 236; }
    wrap(P.lines[P.page], CX + 24, y, CW - 48, 24, 16, INK, false, true);
    TI(`${P.page + 1} of ${P.lines.length}`, CX + CW / 2, 516, 13, DIM, 'center');
    btn(CX + 30, 632, CW - 60, 44, P.page < P.lines.length - 1 ? 'Go on (Enter)' : 'Farewell (Enter)', () => nextPage());
    return;
  }
  if (KEEPERS[P.type]) {
    const k = KEEPERS[P.type], mx = CX + CW / 2; columnPanel('wood', k.title); keeperPortrait(k, 62);
    if (P.type === 'shop') { link('Buy', mx, 260, 26, () => { P.tab = 1; SFX.ui(); }, { on: P.tab === 1 }); link('Sell', mx, 310, 26, () => { P.tab = 2; SFX.ui(); }, { on: P.tab === 2 }); wrap('"Good steel, fairly priced. Look as long as you like."', CX + 30, 380, CW - 60, 22, 15, DIM, false, true); }
    if (P.type === 'hall') { link('Train for a new level', mx, 260, 22, () => { P.tab = 1; SFX.ui(); }, { on: P.tab === 1 }); link('Learn of skills', mx, 310, 22, () => { P.tab = 2; SFX.ui(); }, { on: P.tab === 2 }); wrap('"You have seen blood. Now learn from it."', CX + 30, 380, CW - 60, 22, 15, DIM, false, true); }
    if (P.type === 'guild') { link('Study the spells', mx, 260, 24, () => { P.tab = 1; SFX.ui(); }, { on: P.tab === 1 }); wrap('"The Art answers those who have studied it."', CX + 30, 330, CW - 60, 22, 15, DIM, false, true); }
    if (P.type === 'temple') { link(`Be restored for ${tune.temple_cost} gold`, mx, 260, 21, templeHeal, { disabled: S.gold < tune.temple_cost }); wrap('"The Dawn turns no one away. Lay down your hurts here." The sisters close wounds, drive out poison, wake the fallen and restore spell points. Should the whole company fall in the wild, they will carry you here, and keep a share of your gold.', CX + 26, 310, CW - 52, 21, 14, DIM, false, true); }
    btn(CX + 30, 632, CW - 60, 44, P.tab ? 'Back (Esc)' : 'Leave (Esc)', () => { if (P.tab) { P.tab = 0; SFX.ui(); } else closePanel(); });
    if (P.type === 'shop' && P.tab === 1) {
      page('planks'); P.status = `Select the item for ${hero.name} to buy`;
      SHOP_STOCK.forEach((id, n) => { const it = ITEMS[id], bx = vx + 36 + (n % 6) * 148, by = vy + 26 + Math.floor(n / 6) * 172, can = S.gold >= it.price; slot(bx + 18, by, 96, it, can ? () => buyItem(id) : null, hero, true); TI(it.name, bx + 66, by + 112, 14, canUse(hero, it) || it.kind === 'potion' ? INK : '#c0a890', 'center'); T(`${it.price} gold`, bx + 66, by + 132, 14, can ? GOLD : BAD, 'center', true); });
    } else if (P.type === 'shop' && P.tab === 2) {
      page('leather'); P.status = 'Select the item to sell. The Armsmonger pays two fifths of worth.'; TI('Your pack', vx + 40, vy + 40, 22, GOLD); packGrid(vx + 150, vy + 80, kk => sellItem(kk), hero);
    } else if (P.type === 'hall' && P.tab === 1) {
      page('slate'); TI('The Training Hall', vx + 40, vy + 44, 24, GOLD); TI(`Gold: ${S.gold}`, vx + vw - 40, vy + 44, 18, INK, 'right');
      S.party.forEach((h, i) => { const by = vy + 110 + i * 84; box(vx + 36, by - 30, vw - 76, 64); TI(`${h.name}`, vx + 56, by - 4, 20, GOLD); TI(`${CLASSES[h.cls].name}, level ${h.level}`, vx + 56, by + 20, 15, INK); TI(`${h.xp} of ${xpNeed(h.level)} experience`, vx + 300, by + 4, 16, INK); const cost = tune.train_cost * (h.level + 1); btn(vx + vw - 330, by - 16, 270, 36, canTrain(h) ? `Train to level ${h.level + 1}:  ${cost} gold` : 'Not yet ready', () => trainLevel(i), { disabled: !canTrain(h) || S.gold < cost }); });
      wrap('Each level gives four skill points and more health.', vx + 40, vy + 470, vw - 80, 22, 16, DIM, false, true);
    } else if (P.type === 'hall' && P.tab === 2) {
      page('slate'); skillRows(vx + 44, vy + 44, hero, S.sel, true, 2); P.status = 'Choose a hero below to see their skills';
      wrap('Raising a skill costs its next rank in points. A skill of rank three may be taken to Expert here for 150 gold: its benefit grows by a fifth or more.', vx + 44, vy + 440, vw - 88, 22, 16, DIM, false, true);
    } else if (P.type === 'guild' && P.tab === 1) {
      page('green'); ctx.fillStyle = UI.pat.parch; ctx.fillRect(vx + 30, vy + 18, vw - 60, vh - 36); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(vx + vw / 2 - 3, vy + 18, 6, vh - 36); box(vx + 30, vy + 18, vw - 62, vh - 38);
      P.status = `Spells for ${hero.name}. Choose another hero below.`;
      SPELL_IDS.forEach((id, n) => {
        const sp = SPELLS[id], bx = vx + 60 + (n % 2) * 440, by = vy + 46 + Math.floor(n / 2) * 168, knows = hero.spells.includes(id), gift = sk(hero, sp.school) > 0, col = { fire: '#e05010', storm: '#2060d0', light: '#c89000' }[sp.school];
        const g = ctx.createRadialGradient(bx + 36, by + 36, 2, bx + 36, by + 36, 36); g.addColorStop(0, '#fff8e0'); g.addColorStop(0.4, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = 'rgba(120,100,70,0.25)'; ctx.beginPath(); ctx.ellipse(bx + 36, by + 36, 40, 34, 0, 0, 7); ctx.fill(); ctx.fillStyle = g; ctx.fillRect(bx, by, 72, 72);
        T(sp.name, bx + 88, by + 16, 20, '#2a2018', 'left', true); TI(`${SKILLS[sp.school]}, ${sp.cost} spell points`, bx + 88, by + 40, 14, col);
        wrap(sp.text, bx + 88, by + 64, 300, 18, 13, '#3a3026', false, true);
        if (knows) T('Known', bx + 36, by + 92, 15, '#1c6a20', 'center', true); else if (!gift) TI(`Needs ${SKILLS[sp.school]}`, bx + 36, by + 92, 12, '#7a5a40', 'center'); else btn(bx + 88, by + 118, 190, 30, `Learn:  ${sp.price} gold`, () => buySpell(S.sel, id), { disabled: S.gold < sp.price, size: 13 });
      });
    }
    drawTip(); return;
  }
  // the company's own pages: pack, numbers, skills; the chosen hero stands in the column
  ctx.fillStyle = '#14120e'; ctx.fillRect(CX + 4, VR.y, CW - 8, 520); ctx.fillStyle = UI.pat.slate; ctx.globalAlpha = 0.5; ctx.fillRect(CX + 4, VR.y, CW - 8, 520); ctx.globalAlpha = 1; box(CX + 4, VR.y, CW - 10, 518); drawColumnFoot();
  TI(hero.name, CX + CW / 2, 40, 22, GOLD, 'center', true); TI(`${CLASSES[hero.cls].name}, level ${hero.level}`, CX + CW / 2, 64, 15, INK, 'center');
  ctx.fillStyle = '#0c0a08'; ctx.beginPath(); ctx.ellipse(CX + CW / 2, 172, 76, 90, 0, 0, 7); ctx.fill(); drawPortrait(CX + CW / 2 - 76, 82, 152, 180, hero.face, hero.cls, alive(hero) ? hero.expr : 'out', true); ovalFrame(CX + CW / 2, 172, 76, 90, true);
  ['weapon', 'armor', 'trinket'].forEach((kk, n) => { const sx = CX + 22 + n * 92; slot(sx, 282, 72, hero[kk], null, null); TI(['Weapon', 'Armour', 'Trinket'][n], sx + 36, 366, 13, DIM, 'center'); });
  let sy = 392; TI(hero.spells.length ? `Readied (cast with ${S.sel + 1})` : 'Knows no spells', CX + CW / 2, sy, 14, INK, 'center'); sy += 14;
  for (const id of hero.spells) { btn(CX + 40, sy, CW - 80, 26, `${SPELLS[id].name}  (${SPELLS[id].cost})`, () => { hero.ready = id; SFX.ui(); }, { on: hero.ready === id, size: 13 }); sy += 29; }
  if (hero.spells.length) btn(CX + 40, sy, CW - 80, 26, 'Weapon instead', () => { hero.ready = null; SFX.ui(); }, { on: !hero.ready, size: 13 });
  btn(CX + 30, 632, CW - 60, 44, 'Close (Esc)', closePanel);
  page(P.tab === 0 ? 'leather' : 'slate');
  if (P.tab === 0) {
    packGrid(vx + 150, vy + 40, kk => equip(kk), hero); P.status = `Click a thing and ${hero.name} takes it up`;
    TI(`Healing draughts: ${S.potions}`, vx + 150, vy + 310, 17, INK); btn(vx + 150, vy + 328, 200, 34, 'Drink one (H)', drinkPotion, { disabled: !S.potions });
  } else if (P.tab === 1) {
    TI(`${hero.name} the ${CLASSES[hero.cls].name}`, vx + 44, vy + 44, 22, GOLD); TI(`Skill points: ${hero.skillPts}`, vx + vw - 44, vy + 44, 18, INK, 'right');
    box(vx + 36, vy + 76, 410, 220); STATS.forEach(([s, n], kk) => { TI(n, vx + 56, vy + 104 + kk * 32, 19, INK); TI(String(statOf(hero, s)), vx + 420, vy + 104 + kk * 32, 19, INK, 'right'); });
    box(vx + 36, vy + 312, 410, 116); TI('Health', vx + 56, vy + 340, 19, INK); TI(`${Math.ceil(hero.hp)} / ${maxHp(hero)}`, vx + 420, vy + 340, 19, '#ff9a88', 'right'); TI('Spell points', vx + 56, vy + 372, 19, INK); TI(maxSp(hero) ? `${Math.floor(hero.sp)} / ${maxSp(hero)}` : 'None', vx + 420, vy + 372, 19, '#a8c8ff', 'right'); TI('Armour', vx + 56, vy + 404, 19, INK); TI(armorOf(hero).toFixed(1), vx + 420, vy + 404, 19, INK, 'right');
    box(vx + 470, vy + 76, 410, 92); TI('Level', vx + 490, vy + 104, 19, INK); TI(String(hero.level), vx + 856, vy + 104, 19, INK, 'right'); TI('Experience', vx + 490, vy + 138, 19, INK); TI(`${hero.xp} / ${xpNeed(hero.level)}`, vx + 856, vy + 138, 19, canTrain(hero) ? GOLD : INK, 'right');
    box(vx + 470, vy + 184, 410, 112); const w = hero.weapon; TI('Weapon', vx + 490, vy + 212, 19, INK); TI(w ? w.name : 'Fists', vx + 856, vy + 212, 19, INK, 'right'); TI('Damage', vx + 490, vy + 244, 19, INK); TI(w ? `${w.dmg[0]} - ${w.dmg[1]}` : '1 - 3', vx + 856, vy + 244, 19, INK, 'right'); TI('Recovery', vx + 490, vy + 276, 19, INK); TI(`${recoveryOf(hero).toFixed(2)} s`, vx + 856, vy + 276, 19, INK, 'right');
    box(vx + 470, vy + 312, 410, 116); TI('Condition', vx + 490, vy + 340, 19, INK); TI(!alive(hero) ? 'Fallen' : hero.poison > 0 ? 'Poisoned' : 'Good', vx + 856, vy + 340, 19, !alive(hero) ? BAD : hero.poison > 0 ? '#a0e040' : GOOD, 'right'); TI('Quick spell', vx + 490, vy + 372, 19, INK); TI(hero.ready ? SPELLS[hero.ready].name : 'None', vx + 856, vy + 372, 19, INK, 'right');
    if (canTrain(hero)) P.status = `${hero.name} has earned a new level: visit the Training Hall`;
  } else { skillRows(vx + 44, vy + 44, hero, S.sel, false, 2); if (hero.skillPts) P.status = 'Raising a skill costs its next rank in points'; }
  ['Pack', 'Numbers', 'Skills'].forEach((n, kk) => btn(vx + 150 + kk * 212, vy + vh - 62, 196, 40, n, () => { P.tab = kk; SFX.ui(); }, { on: P.tab === kk }));
  drawTip();
}
function nextPage() { const P = state.panel; SFX.ui(); if (P.page < P.lines.length - 1) P.page++; else closePanel(); }
function updatePanel() {
  const P = state.panel; screenT += STEP;
  if (P.type === 'dialog') { if (pressed('Enter') || pressed('Space') || pressed('KeyE')) nextPage(); else if (pressed('Escape')) closePanel(); }
  else {
    if (pressed('Escape') && KEEPERS[P.type] && P.tab) { P.tab = 0; SFX.ui(); }
    else if (pressed('Escape') || pressed('KeyI') || pressed('KeyC') || pressed('KeyE')) { closePanel(); return; }
    for (let i = 0; i < 4; i++) if (pressed('Digit' + (i + 1))) state.sel = i;
    if (pressed('KeyH')) drinkPotion();
  }
  if (state.panel) processClicks(); else clickQ.length = 0;
}

// ---- The screens ------------------------------------------------------------------------------------------
function backdrop(t, dim) { // the valley seen from above the town, slowly turning
  const a = t * 0.05; setView(0, 0, W, H); renderWorld({ x: Math.sin(a) * 70, y: 34, z: 50 + Math.cos(a) * 70, yaw: a, pitch: -0.3 }, t, {}, STEP);
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = `rgba(8,6,4,${dim})`; ctx.fillRect(0, 0, W, H);
}
function plaque(x, y, w, h, pat = 'slate') { slab(x - 6, y - 6, w + 12, h + 12, 'marble', 3); inset(x, y, w, h, pat); }
let screenT = 0;
scenes.title = {
  update(dt) { screenT += dt; updateEffects(dt, screenT); if (pressed('Enter') || pressed('Space')) { scene = 'create'; SFX.ui(); } clickQ.length = 0; },
  draw() {
    regions.length = 0; if (!UI.pat.marble) initPatterns();
    if (IMG.room.title) { ctx.imageSmoothingEnabled = true; ctx.drawImage(IMG.room.title, 0, 0, W, H); } else backdrop(screenT, 0.2);
    plaque(W / 2 - 430, 60, 860, 150); T(TITLE, W / 2 + 3, 123, 76, 'rgba(0,0,0,0.8)', 'center', true); T(TITLE, W / 2, 120, 76, GOLD, 'center', true);
    TI('Four heroes. One valley. No turns.', W / 2, 180, 22, INK, 'center');
    plaque(W / 2 - 330, 262, 660, 236);
    CONTROLS.forEach((c, i) => TI(c, W / 2, 298 + i * 40, 19, INK, 'center'));
    bronze(W / 2 - 240, 546, 480, 56, true); T('Enter: assemble your company', W / 2, 575, 24, '#20160a', 'center', true);
    regions.push({ x: 0, y: 0, w: W, h: H, fn() { } });
  },
};
canvas.addEventListener('pointerdown', () => { if (scene === 'title') { scene = 'create'; } });

scenes.create = {
  update() {
    processClicks();
    if (pressed('Enter')) { beginPlay(); SFX.level(); }
    if (pressed('Escape')) scene = 'title';
  },
  draw() {
    regions.length = 0; UI.tip = null; if (!UI.pat.marble) initPatterns();
    ctx.fillStyle = UI.pat.marble; ctx.fillRect(0, 0, W, H);
    T('Assemble Your Company', W / 2, 30, 30, DARK, 'center', true);
    TI('The first two stand in front and take most blows. Each has ten points to spend.', W / 2, 60, 15, DARK, 'center');
    state.create.forEach((c, i) => {
      const x = 14 + i * 316, y = 78, k = CLASSES[c.cls], w = 304; inset(x, y, w, 560, 'slate');
      TI(i < 2 ? 'Front' : 'Rear', x + w - 12, y + 16, 13, DIM, 'right');
      ctx.fillStyle = '#14120e'; ctx.beginPath(); ctx.ellipse(x + 58, y + 68, 46, 54, 0, 0, 7); ctx.fill(); drawPortrait(x + 12, y + 14, 92, 108, c.face, c.cls, 'calm', true); ovalFrame(x + 58, y + 68, 46, 54, true);
      btn(x + 10, y + 130, 46, 24, 'Face', () => { c.face = (c.face + 7) % 8; SFX.ui(); }, { size: 12 }); btn(x + 60, y + 130, 46, 24, 'Next', () => { c.face = (c.face + 1) % 8; SFX.ui(); }, { size: 12 });
      TI(c.name, x + 118, y + 38, 22, GOLD, 'left', true); btn(x + 118, y + 54, 96, 24, 'New name', () => { c.name = NAMES[(NAMES.indexOf(c.name) + 1) % NAMES.length]; while (state.create.some(o => o !== c && o.name === c.name)) c.name = NAMES[(NAMES.indexOf(c.name) + 1) % NAMES.length]; SFX.ui(); }, { size: 12 });
      const setCls = d => { c.cls = CLASS_IDS[(CLASS_IDS.indexOf(c.cls) + d + 6) % 6]; c.picks = CLASSES[c.cls].opts.slice(0, 2); SFX.ui(); };
      btn(x + 118, y + 90, 30, 28, '<', () => setCls(-1)); TI(k.name, x + 205, y + 105, 18, INK, 'center', true); btn(x + 262, y + 90, 30, 28, '>', () => setCls(1));
      wrap(k.blurb, x + 12, y + 174, w - 24, 17, 13, DIM, false, true);
      const h = makeHero(c); TI(`Health ${maxHp(h)}`, x + 12, y + 218, 14, '#ff9a88', 'left', true); TI(maxSp(h) ? `Spell points ${maxSp(h)}` : 'No spell points', x + 130, y + 218, 14, '#a8c8ff', 'left', true);
      STATS.forEach(([s, n, tip], r) => {
        const yy = y + 246 + r * 27; TI(n, x + 12, yy, 16, INK); TI(String(k.base[s] + c.bonus[s]), x + 150, yy, 17, c.bonus[s] ? GOLD : INK, 'right', true);
        btn(x + 166, yy - 12, 28, 23, '-', () => { c.bonus[s]--; c.pool++; SFX.ui(); }, { disabled: c.bonus[s] <= 0 }); btn(x + 198, yy - 12, 28, 23, '+', () => { c.bonus[s]++; c.pool--; SFX.ui(); }, { disabled: c.pool <= 0 || c.bonus[s] >= 6 });
        if (over(x + 8, yy - 13, 150, 26)) UI.tip = { lines: [{ s: n, c: GOLD, b: true }, { s: tip, c: INK }] };
      });
      TI(`${c.pool} left`, x + 262, y + 246, 14, c.pool ? GOLD : DIM, 'center', true);
      TI('Skills', x + 12, y + 416, 16, INK, 'left', true); TI(k.fixed.map(s => SKILLS[s]).join(', '), x + 70, y + 416, 14, GOLD);
      TI(`Choose two more (${c.picks.length} of 2)`, x + 12, y + 438, 13, DIM);
      k.opts.forEach((s, n) => { const on = c.picks.includes(s); btn(x + 12 + (n % 2) * 142, y + 450 + Math.floor(n / 2) * 30, 136, 26, SKILLS[s], () => { if (on) c.picks = c.picks.filter(p => p !== s); else { if (c.picks.length >= 2) c.picks.shift(); c.picks.push(s); } SFX.ui(); }, { on, size: 13 }); });
      TI(`Carries: ${ITEMS[k.gear[0]].name}, ${ITEMS[k.gear[1]].name}`, x + 12, y + 524, 13, DIM); TI(k.spells.length ? `Knows: ${SPELLS[k.spells[0]].name}` : 'Knows no spells', x + 12, y + 543, 13, k.spells.length ? '#a8c8ff' : DIM);
    });
    btn(W / 2 - 170, 652, 340, 50, 'Begin the Journey (Enter)', () => { beginPlay(); SFX.level(); }, { size: 20, on: true });
    btn(24, 660, 230, 36, 'Restore the ready company', () => { state.create = defaultCreate(); SFX.ui(); }, { size: 13 });
    drawTip();
  },
};

scenes.play = {
  update(dt) { updatePlay(dt); },
  draw() { regions.length = 0; if (!UI.pat.marble) initPatterns(); drawWorld(); ctx.clearRect(0, 0, W, H); drawHUD(); drawPanel(); },
};
scenes.pause = {
  update() { clickQ.length = 0; if (pressed('KeyP') || pressed('Escape') || pressed('Enter')) scene = 'play'; if (pressed('KeyN')) { reset(); scene = 'create'; } },
  draw() {
    scenes.play.draw(); regions.length = 0; page('slate');
    plaque(VR.x + 60, VR.y + 30, VR.w - 120, 90); T('Paused', VR.x + VR.w / 2, VR.y + 78, 50, GOLD, 'center', true);
    CONTROLS.forEach((c, i) => TI(c, VR.x + VR.w / 2, VR.y + 180 + i * 40, 19, INK, 'center'));
    TI('P or Enter: return to the valley', VR.x + VR.w / 2, VR.y + 430, 22, GOLD, 'center', true); TI('N: dismiss this company and begin anew', VR.x + VR.w / 2, VR.y + 476, 17, INK, 'center');
  },
};
scenes.results = {
  update() { clickQ.length = 0; if (pressed('Enter')) scene = 'play'; if (pressed('KeyN')) { reset(); scene = 'create'; } },
  draw() {
    scenes.play.draw(); regions.length = 0; page('slate'); const S = state, mx = VR.x + VR.w / 2;
    plaque(VR.x + 60, VR.y + 30, VR.w - 120, 90); T(S.gained || 'The mine is Aldermere\'s again', mx, VR.y + 76, 36, GOLD, 'center', true);
    TI("Edra's Lantern hangs once more above the mine road.", mx, VR.y + 160, 19, INK, 'center');
    const mins = Math.floor(S.t / 60), lines = [`Foes slain: ${S.kills}`, `Times carried home by the sisters: ${S.wipes}`, `Time in the valley: ${mins} minute${mins === 1 ? '' : 's'}`, `Gold in the purse: ${S.gold}`, `Company: ${S.party.map(h => `${h.name} (${h.level})`).join(', ')}`];
    lines.forEach((l, i) => TI(l, mx, VR.y + 214 + i * 36, 19, INK, 'center'));
    TI('Enter: walk on in the valley. The ogres still hold the far bank.', mx, VR.y + 440, 19, GOLD, 'center', true); TI('N: begin anew with another company', mx, VR.y + 482, 16, INK, 'center');
  },
};
scenes.figures = {
  update(dt) { screenT += dt; },
  draw() {
    regions.length = 0; if (!UI.pat.marble) initPatterns(); const labels = drawFigures(screenT); ctx.clearRect(0, 0, W, H);
    T('The foes of the valley', W / 2, 36, 26, '#fff', 'center', true);
    for (const l of labels) { ctx.font = `bold 15px ${FONT}`; const w = ctx.measureText(l.name).width + 14; ctx.fillStyle = 'rgba(12,9,6,0.9)'; ctx.fillRect(l.x - w / 2, l.y + 6, w, 24); T(l.name, l.x, l.y + 19, 15, INK, 'center', true); }
    slab(0, H - 170, W, 170, 'marble', 4); T('The company you may raise', W / 2, H - 150, 18, DARK, 'center', true);
    CLASS_IDS.forEach((c, i) => { const x = 130 + i * 180; ctx.fillStyle = '#14120e'; ctx.beginPath(); ctx.ellipse(x + 38, H - 88, 38, 45, 0, 0, 7); ctx.fill(); drawPortrait(x, H - 133, 76, 90, i * 3 + 1, c, 'calm', true); ovalFrame(x + 38, H - 88, 38, 45, false); T(CLASSES[c].name, x + 38, H - 24, 15, DARK, 'center', true); });
  },
};
