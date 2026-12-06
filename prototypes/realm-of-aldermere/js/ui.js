// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// What is drawn over the world: the carved frame and its portraits, the pack, the town's rooms, and each screen.
'use strict';

const mouse = { x: -1, y: -1 }, regions = [], clickQ = [];
const UI = { tip: null, pat: {}, map: null };
const GOLD = '#f0c860', INK = '#f0e6cc', DIM = '#b8aa8c', GOOD = '#90e080', BAD = '#ff8a70';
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
  if (scene === 'play' && !state.panel && !state.cursor) tryLock();
});
addEventListener('pointerup', () => down.delete('Mouse0'));
function processClicks() { while (clickQ.length) clickQ.shift()(); }
function openPanel(p) { p.page = 0; p.relock = locked(); state.panel = p; state.hover = null; releasePointer(); down.delete('Mouse0'); }
function closePanel() { const p = state.panel; state.panel = null; SFX.ui(); if (p.then) p.then(); if (p.relock && scene === 'play') tryLock(); }

// ---- Drawing helpers ---------------------------------------------------------------------------------
function T(s, x, y, size, c = INK, align = 'left', bold = false) { text(s, x, y, size, c, align, FONT, bold ? 'bold' : ''); }
function wrap(s, x, y, maxW, lh, size, c = INK, bold = false) {
  ctx.font = `${bold ? 'bold' : ''} ${size}px ${FONT}`; const words = s.split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { T(line, x, y, size, c, 'left', bold); y += lh; line = w; } else line = t; }
  if (line) { T(line, x, y, size, c, 'left', bold); y += lh; } return y;
}
function initPatterns() {
  const mkp = (fn, grain) => ctx.createPattern(photoCanvas(64, fn, grain), 'repeat');
  UI.pat.stone = mkp((u, v, x, y) => { const row = Math.floor(y / 32), off = (row % 2) * 16; if (y % 32 < 2 || (x + off) % 32 < 2) return [34, 30, 28]; const n = fbm(N1, u * 16, v * 16, 3), t = hash2(row, Math.floor((x + off) / 32)); return [70 + n * 40 + t * 14, 66 + n * 38 + t * 12, 62 + n * 34 + t * 10]; }, 8);
  UI.pat.wood = mkp((u, v) => { const g = fbm(N2, u * 3, v * 40, 3); return [38 + g * 30, 24 + g * 20, 14 + g * 12]; }, 6);
  UI.pat.leather = mkp((u, v) => { const g = fbm(N1, u * 16, v * 16, 4); return [60 + g * 36, 38 + g * 24, 22 + g * 14]; }, 8);
  UI.pat.parch = mkp((u, v) => { const g = fbm(N1, u * 8, v * 8, 4); return [40 + g * 22, 32 + g * 18, 22 + g * 12]; }, 5);
}
function slab(x, y, w, h, pat = 'stone', bevel = 3) {
  ctx.fillStyle = UI.pat[pat]; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,240,210,0.22)'; ctx.fillRect(x, y, w, bevel); ctx.fillRect(x, y, bevel, h);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y + h - bevel, w, bevel); ctx.fillRect(x + w - bevel, y, bevel, h);
}
function inset(x, y, w, h, c = '#120d08') { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillStyle = 'rgba(255,240,210,0.16)'; ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x + w - 2, y, 2, h); }
const over = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
function btn(x, y, w, h, label, fn, o = {}) {
  const hot = !o.disabled && over(x, y, w, h);
  slab(x, y, w, h, o.pat || 'wood', 2); if (hot) { ctx.fillStyle = 'rgba(255,220,140,0.2)'; ctx.fillRect(x, y, w, h); }
  if (o.on) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
  T(label, x + w / 2, y + h / 2 + 1, o.size || 14, o.disabled ? '#8a7c64' : o.on ? GOLD : INK, 'center', true);
  if (!o.disabled) regions.push({ x, y, w, h, fn });
}
function bar(x, y, w, h, f, c, back = '#1a0f0a') { ctx.fillStyle = back; ctx.fillRect(x, y, w, h); ctx.fillStyle = c; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(f, 0, 1)), h - 2); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(f, 0, 1)), 2); }

// ---- The view from the party's eyes ---------------------------------------------------------------------
function drawWorld() {
  const S = state, sh = S.shake, t = S.t, bob = Math.sin(S.stride / tune.stride_length * Math.PI * 2) * tune.head_bob * S.bobT;
  renderWorld({ x: S.pos.x, y: S.eyeY + bob - Math.abs(S.kickP) * 0.3, z: S.pos.z, yaw: S.yaw + S.kickY + Math.sin(t * 71) * sh, pitch: S.pitch + S.kickP + Math.sin(t * 53) * sh, roll: S.roll + Math.sin(t * 61) * sh * 0.6 }, t, { flash: S.flash, flashAmt: S.flashAmt, dark: S.dark }, STEP);
}
function buildMap() {
  const c = document.createElement('canvas'); c.width = c.height = 360; const g = c.getContext('2d'), img = g.createImageData(360, 360), d = img.data;
  for (let y = 0; y < 360; y++) for (let x = 0; x < 360; x++) {
    const wx = x - 180, wz = y - 180, h = terrainH(wx, wz); let col = mix3([70, 110, 48], [130, 150, 80], clamp(h / 10 + 0.3, 0, 1));
    if (h < WATER_Y) col = [50, 100, 150]; else if (distRoad(wx, wz) < 2.4) col = [170, 140, 96];
    if (Math.abs(wx) < 38 && Math.abs(wz - 62) < 32) col = [120, 112, 100];
    const i = (y * 360 + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); g.fillStyle = '#4a3020'; for (const b of COL.boxes) g.fillRect(b.x0 + 180, b.z0 + 180, Math.max(1, b.x1 - b.x0), Math.max(1, b.z1 - b.z0));
  UI.map = c;
}
function drawMinimap() {
  const S = state, cx = W - 86, cy = 86, r = 66; if (!UI.map) buildMap();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.fillStyle = '#0c0a08'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const k = S.area === 'mine' ? 3 : 1.5; // pixels per metre
  if (S.area === 'valley') { ctx.imageSmoothingEnabled = false; ctx.drawImage(UI.map, S.pos.x + 180 - r / k, S.pos.z + 180 - r / k, r * 2 / k, r * 2 / k, cx - r, cy - r, r * 2, r * 2); ctx.imageSmoothingEnabled = true; }
  else for (const key in S.seen) { const [i, j] = key.split(',').map(Number), ch = mineCell(i, j); if (ch === '#' || ch === ' ') continue; const p = cellPos(i, j); ctx.fillStyle = ch === 'E' ? '#b0d0ff' : '#8a7458'; ctx.fillRect(cx + (p.x - 2 - S.pos.x) * k, cy + (p.z - 2 - S.pos.z) * k, CELL * k + 0.5, CELL * k + 0.5); }
  const dot = (x, z, c, s) => { ctx.fillStyle = c; ctx.fillRect(cx + (x - S.pos.x) * k - s / 2, cy + (z - S.pos.z) * k - s / 2, s, s); };
  for (const m of S.monsters) if (!m.dead && m.awake && m.area === S.area) dot(m.x, m.z, '#ff3020', m.r > 1 ? 7 : 5);
  for (const l of S.loot) if (l.area === S.area) dot(l.x, l.z, '#ffe060', 5);
  ctx.translate(cx, cy); ctx.rotate(-S.yaw); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = UI.pat.stone; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,240,210,0.3)'; ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, 7); ctx.stroke();
}
function drawHUD() {
  const S = state, y0 = H - 128;
  // compass, carved along the top
  slab(W / 2 - 210, 6, 420, 30, 'stone'); inset(W / 2 - 202, 11, 404, 20);
  ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 200, 11, 400, 20); ctx.clip();
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let i = 0; i < 8; i++) { let a = i * Math.PI / 4 + S.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.5) T(names[i], W / 2 + a * 150, 22, i % 2 ? 13 : 16, i % 2 ? DIM : GOLD, 'center', true); }
  ctx.restore(); ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(W / 2 - 5, 6); ctx.lineTo(W / 2 + 5, 6); ctx.lineTo(W / 2, 13); ctx.fill();
  if (S.target && !S.target.dead) { const m = S.target; ctx.fillStyle = 'rgba(10,8,6,0.72)'; ctx.fillRect(W / 2 - 130, 42, 260, 40); T(m.name, W / 2, 55, 15, INK, 'center', true); bar(W / 2 - 110, 66, 220, 10, m.hp / m.maxHp, '#c02820'); }
  drawMinimap();
  // crosshair and blows
  if (!S.panel) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(W / 2 - 1, H / 2 - 44 - 7, 2, 5); ctx.fillRect(W / 2 - 1, H / 2 - 44 + 3, 2, 5); ctx.fillRect(W / 2 - 8, H / 2 - 44 - 1, 5, 2); ctx.fillRect(W / 2 + 3, H / 2 - 44 - 1, 5, 2); }
  for (const s of S.slashes) {
    const p = s.t / 0.22, a0 = s.side < 0 ? Math.PI * 1.08 : Math.PI * 1.92, a1 = a0 + s.side * -1 * (0.2 + p * 1.5) * -1;
    ctx.strokeStyle = `rgba(255,250,235,${(1 - p) * 0.85})`; ctx.lineWidth = (s.heavy ? 30 : 18) * (1 - p * 0.6); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(W / 2 + s.side * 120, H * 0.86, 360, Math.min(a0, a1) - p * 0.5 * s.side, Math.max(a0, a1) - p * 0.5 * s.side); ctx.stroke();
  }
  if (S.prompt && !S.panel) { const s = 'E: ' + S.prompt.label; ctx.font = `bold 17px ${FONT}`; const w = ctx.measureText(s).width + 28; ctx.fillStyle = 'rgba(10,8,6,0.78)'; ctx.fillRect(W / 2 - w / 2, y0 - 46, w, 30); T(s, W / 2, y0 - 30, 17, GOLD, 'center', true); }
  if (S.cursor && !S.panel) T('Cursor free. Tab returns to the fight.', W / 2, 100, 15, GOLD, 'center', true);
  else if (!locked() && !S.panel && S.t < 40 && S.t > 1) { ctx.fillStyle = 'rgba(10,8,6,0.6)'; ctx.fillRect(W / 2 - 190, 92, 380, 26); T('Click the view to look with the mouse', W / 2, 105, 15, INK, 'center'); }
  // the carved frame
  slab(0, y0, W, 128, 'stone', 4);
  inset(10, y0 + 10, 312, 108, '#15100a'); // the chronicle
  let lines = []; ctx.font = ` 13px ${FONT}`;
  for (const l of S.log.slice(-8)) { let line = ''; for (const w of l.s.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > 292 && line) { lines.push({ s: line, c: l.c }); line = w; } else line = t; } lines.push({ s: line, c: l.c }); }
  lines = lines.slice(-6); lines.forEach((l, i) => T(l.s, 20, y0 + 24 + i * 17, 13, l.c));
  S.party.forEach((h, i) => {
    const x = 332 + i * 158, up = alive(h), ly = -h.lunge * 7;
    slab(x, y0 + 8, 152, 112, i === S.sel ? 'leather' : 'wood', 2);
    const px = x + 6, py = y0 + 14 + ly; inset(px - 2, y0 + 12, 78, 96);
    drawPortrait(px, py, 74, 86, h.face, h.cls, up ? h.expr : 'out');
    if (h.hurt > 0) { ctx.fillStyle = `rgba(200,0,0,${h.hurt * 0.55})`; ctx.fillRect(px, py, 74, 86); } if (h.heal > 0) { ctx.fillStyle = `rgba(120,255,140,${h.heal * 0.4})`; ctx.fillRect(px, py, 74, 86); }
    if (h.poison > 0 && up) { ctx.fillStyle = 'rgba(90,200,40,0.25)'; ctx.fillRect(px, py, 74, 86); }
    ctx.fillStyle = '#15100a'; ctx.fillRect(px, y0 + 14 + 68, 20, 18); T(String(i + 1), px + 10, y0 + 14 + 78, 14, GOLD, 'center', true);
    const tx = x + 86; T(h.name, tx, y0 + 22, 13, up ? INK : '#9a8c78', 'left', true);
    bar(tx, y0 + 33, 60, 11, h.hp / maxHp(h), '#c02820'); T(`${Math.ceil(h.hp)}`, tx + 30, y0 + 39, 12, '#fff', 'center', true);
    const ms = maxSp(h); if (ms > 0) { bar(tx, y0 + 48, 60, 11, h.sp / ms, '#2858c8'); T(`${Math.floor(h.sp)}`, tx + 30, y0 + 54, 12, '#fff', 'center', true); }
    // the ready gem: lit when this hero can act
    const ready = up && h.recover <= 0, gx = tx + 8, gy = y0 + 76; ctx.fillStyle = '#15100a'; ctx.beginPath(); ctx.arc(gx, gy, 9, 0, 7); ctx.fill();
    if (up && !ready) { ctx.strokeStyle = '#c8a040'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, 7, -Math.PI / 2, -Math.PI / 2 + (1 - h.recover / h.recoverMax) * 6.283); ctx.stroke(); }
    ctx.fillStyle = ready ? '#50f070' : up ? '#3a3020' : '#401010'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fill(); if (ready) { ctx.fillStyle = 'rgba(160,255,180,0.9)'; ctx.fillRect(gx - 2, gy - 3, 2, 2); }
    T(canTrain(h) ? 'Train!' : 'Lv ' + h.level, tx + 22, gy + 1, 12, canTrain(h) ? GOLD : DIM, 'left', canTrain(h));
    const act = h.ready && h.spells.includes(h.ready) ? SPELLS[h.ready].name : h.weapon ? h.weapon.name : 'Fists';
    ctx.font = ` 12px ${FONT}`; let an = act; while (ctx.measureText(an).width > 62 && an.length > 4) an = an.slice(0, -1); T(an, tx, y0 + 100, 12, h.ready ? '#a8c8ff' : DIM);
    regions.push({ x, y: y0 + 8, w: 152, h: 112, fn: () => { S.sel = i; if (!S.panel) openPanel({ type: 'party' }); SFX.ui(); } });
  });
  // purse and pack
  const rx = 972; inset(rx, y0 + 10, 298, 108, '#15100a');
  ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.ellipse(rx + 28, y0 + 42, 15, 17, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6a4020'; ctx.fillRect(rx + 20, y0 + 20, 16, 8); ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(rx + 28, y0 + 44, 6, 0, 7); ctx.fill();
  T(`${S.gold} gold`, rx + 52, y0 + 40, 17, GOLD, 'left', true);
  drawItemIcon(rx + 12, y0 + 66, 32, ITEMS.potion); T(`${S.potions} draught${S.potions === 1 ? '' : 's'} (H)`, rx + 52, y0 + 82, 14, INK);
  btn(rx + 178, y0 + 20, 108, 38, 'Pack (I)', () => openPanel({ type: 'party' }), { pat: 'leather' });
  if (S.quest > 0 && S.quest < 3) T(S.quest === 2 ? 'Take the Lantern to the Reeve' : 'Retake the old mine', rx + 290, y0 + 104, 12, DIM, 'right');
  if (CHEAP && S.dark > 0) { ctx.fillStyle = `rgba(0,0,0,${S.dark})`; ctx.fillRect(0, 0, W, y0); }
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
  const t = UI.tip; if (!t) return; ctx.font = `bold 14px ${FONT}`; let w = 0; for (const l of t.lines) w = Math.max(w, ctx.measureText(l.s).width); w += 24;
  const h = t.lines.length * 19 + 14, x = clamp(mouse.x + 16, 4, W - w - 4), y = clamp(mouse.y + 12, 4, H - h - 4);
  ctx.fillStyle = 'rgba(12,9,6,0.96)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  t.lines.forEach((l, i) => T(l.s, x + 12, y + 17 + i * 19, 14, l.c, 'left', !!l.b));
}
function slot(x, y, s, item, fn, hero) {
  inset(x, y, s, s, '#1a120a'); if (!item) return;
  ctx.strokeStyle = RARITY[item.rarity || 0][1]; ctx.globalAlpha = item.rarity ? 0.9 : 0.25; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4); ctx.globalAlpha = 1;
  drawItemIcon(x + 4, y + 4, s - 8, item);
  if (over(x, y, s, s)) { UI.tip = { lines: itemLines(item, hero) }; ctx.fillStyle = 'rgba(255,220,140,0.15)'; ctx.fillRect(x, y, s, s); }
  if (fn) regions.push({ x, y, w: s, h: s, fn });
}
function heroTabs(x, y) {
  state.party.forEach((h, i) => {
    const bx = x + i * 82; slab(bx, y, 76, 76, i === state.sel ? 'leather' : 'wood', 2); drawPortrait(bx + 8, y + 5, 46, 54, h.face, h.cls, alive(h) ? 'calm' : 'out');
    T(h.name, bx + 38, y + 67, 12, i === state.sel ? GOLD : INK, 'center', true); T(String(i + 1), bx + 66, y + 14, 13, GOLD, 'center', true);
    if (i === state.sel) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(bx + 1, y + 1, 74, 74); }
    regions.push({ x: bx, y, w: 76, h: 76, fn: () => { state.sel = i; SFX.ui(); } });
  });
}
function packGrid(x, y, fn, hero) { for (let k = 0; k < 24; k++) { const it = state.pack[k]; slot(x + (k % 6) * 58, y + Math.floor(k / 6) * 58, 54, it, it ? () => fn(k) : null, hero); } }
function sheet(x, y, h, i, hall) { // one hero's numbers
  drawPortrait(x, y, 92, 107, h.face, h.cls, alive(h) ? h.expr : 'out'); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(x, y, 92, 107);
  T(h.name, x + 104, y + 12, 20, GOLD, 'left', true); T(`${CLASSES[h.cls].name}, level ${h.level}`, x + 104, y + 36, 15, INK);
  T(`Health ${Math.ceil(h.hp)} of ${maxHp(h)}`, x + 104, y + 58, 14, '#ff9a88'); if (maxSp(h)) T(`Spell points ${Math.floor(h.sp)} of ${maxSp(h)}`, x + 104, y + 77, 14, '#a8c8ff');
  T(`Experience ${h.xp} of ${xpNeed(h.level)}${canTrain(h) ? '  (ready to train)' : ''}`, x + 104, y + 96, 13, canTrain(h) ? GOLD : DIM);
  let yy = y + 128; STATS.forEach(([s, n], k) => { const cx = x + (k % 2) * 150; T(n, cx, yy, 14, DIM); T(String(statOf(h, s)), cx + 118, yy, 14, INK, 'right', true); if (k % 2) yy += 19; });
  T(`Armour ${armorOf(h).toFixed(1)}    Recovery ${recoveryOf(h).toFixed(2)} s`, x, yy + 6, 13, DIM); yy += 32;
  return skillRows(x, yy, h, i, hall, 1);
}
function skillRows(x, yy, h, i, hall, cols) {
  T(`${cols > 1 ? h.name + "'s skills" : 'Skills'}${h.skillPts ? `: ${h.skillPts} point${h.skillPts === 1 ? '' : 's'} to spend` : ''}`, x, yy, 15, h.skillPts ? GOLD : INK, 'left', true); yy += 24;
  Object.keys(h.skills).forEach((s, n) => {
    const cx = x + (n % cols) * 340, cy = yy + Math.floor(n / cols) * 24;
    T(`${SKILLS[s]}`, cx, cy, 14, INK); T(`${h.skills[s]}${h.expert[s] ? '  Expert' : ''}`, cx + 126, cy, 14, h.expert[s] ? GOLD : INK, 'left', true);
    if (h.skillPts >= h.skills[s] + 1) btn(cx + 214, cy - 10, 82, 20, `Raise (${h.skills[s] + 1})`, () => raiseSkill(i, s), { size: 12 });
    else if (hall && !h.expert[s] && h.skills[s] >= 3) btn(cx + 214, cy - 10, 82, 20, 'Expert 150', () => trainExpert(i, s), { size: 12 });
  });
  return yy + Math.ceil(Object.keys(h.skills).length / cols) * 24;
}
function drawPanel() {
  const P = state.panel, S = state; UI.tip = null; if (!P) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
  if (P.type === 'dialog') {
    const x = W / 2 - 330, y = 190, w = 660, h = 250; slab(x, y, w, h, 'wood', 4); inset(x + 14, y + 50, w - 28, h - 110, '#15100a');
    T(P.title, x + 24, y + 28, 22, GOLD, 'left', true); wrap(P.lines[P.page], x + 30, y + 78, w - 60, 25, 18, INK);
    T(`${P.page + 1} of ${P.lines.length}`, x + 24, y + h - 30, 13, DIM);
    btn(x + w - 200, y + h - 50, 180, 36, P.page < P.lines.length - 1 ? 'Go on (Enter)' : 'Farewell (Enter)', () => nextPage());
    return;
  }
  const x = 70, y = 26, w = W - 140, h = H - 52, hero = S.party[S.sel]; slab(x, y, w, h, P.type === 'party' ? 'leather' : 'wood', 5);
  const titles = { party: 'The Company and its Pack', shop: 'The Armsmonger', hall: 'The Training Hall', guild: 'The Guild of the Art', temple: 'The Temple of the Dawn' };
  T(titles[P.type], x + 24, y + 30, 24, GOLD, 'left', true); T(`${S.gold} gold`, x + w - 150, y + 30, 18, GOLD, 'right', true);
  btn(x + w - 130, y + 12, 112, 36, 'Leave (Esc)', closePanel);
  heroTabs(x + 24, y + 58);
  const lx = x + 24, ly = y + 150, rx = x + 380;
  if (P.type === 'party') {
    inset(lx - 8, ly - 8, 336, h - 170, 'rgba(20,14,8,0.85)'); const yy = sheet(lx, ly, hero, S.sel, false);
    inset(rx - 8, ly - 8, w - 396, h - 170, 'rgba(20,14,8,0.85)');
    T('Borne', rx, ly + 8, 16, INK, 'left', true); ['weapon', 'armor', 'trinket'].forEach((k, n) => { const sx = rx + n * 150; slot(sx, ly + 24, 54, hero[k], null, null); T(['Weapon', 'Armour', 'Trinket'][n], sx + 62, ly + 40, 13, DIM); T(hero[k] ? hero[k].name.split(' ').slice(-1)[0] : 'None', sx + 62, ly + 58, 13, INK); });
    T('In the pack: click a thing and ' + hero.name + ' takes it up', rx, ly + 104, 15, INK, 'left', true); packGrid(rx, ly + 120, k => equip(k), hero);
    T('Readied spell (cast with ' + (S.sel + 1) + ')', rx + 372, ly + 128, 15, INK, 'left', true);
    let sy = ly + 146; if (!hero.spells.length) T('None. The Guild sells spells to the gifted.', rx + 372, sy + 8, 13, DIM);
    for (const id of hero.spells) { btn(rx + 372, sy, 190, 26, `${SPELLS[id].name}  (${SPELLS[id].cost})`, () => { hero.ready = id; SFX.ui(); }, { on: hero.ready === id, size: 13 }); sy += 30; }
    if (hero.spells.length) btn(rx + 372, sy, 190, 26, 'Weapon instead', () => { hero.ready = null; SFX.ui(); }, { on: !hero.ready, size: 13 });
    T(`Healing draughts: ${S.potions}`, rx + 490, ly + 8, 15, INK); btn(rx + 490, ly + 24, 190, 30, 'Drink one (H)', drinkPotion, { disabled: !S.potions, size: 13 });
  } else if (P.type === 'shop') {
    T('"Good steel, fairly priced. Look as long as you like."', lx, ly + 2, 15, DIM);
    SHOP_STOCK.forEach((id, n) => { const it = ITEMS[id], bx = lx + (n % 2) * 262, by = ly + 22 + Math.floor(n / 2) * 50; slot(bx, by, 46, it, null, hero); T(it.name, bx + 54, by + 13, 14, canUse(hero, it) || it.kind === 'potion' ? INK : '#9a8c78', 'left', true); btn(bx + 54, by + 24, 110, 22, `Buy  ${it.price}`, () => buyItem(id), { disabled: S.gold < it.price, size: 13 }); });
    const px = x + w - 372; T('Your pack: click a thing to sell it', px, ly + 2, 15, INK, 'left', true); packGrid(px, ly + 22, k => sellItem(k), hero); T('The Armsmonger pays two fifths of worth.', px, ly + 268, 13, DIM);
  } else if (P.type === 'hall') {
    T('"You have seen blood. Now learn from it."', lx, ly + 2, 15, DIM);
    S.party.forEach((h, i) => { const by = ly + 26 + i * 44; T(`${h.name}, level ${h.level}`, lx, by + 12, 15, INK, 'left', true); T(`${h.xp} of ${xpNeed(h.level)} experience`, lx + 190, by + 12, 14, DIM); const cost = tune.train_cost * (h.level + 1); btn(lx + 400, by - 4, 230, 32, canTrain(h) ? `Train to level ${h.level + 1}:  ${cost} gold` : 'Not yet ready', () => trainLevel(i), { disabled: !canTrain(h) || S.gold < cost, size: 13 }); });
    inset(lx - 8, ly + 206, w - 32, h - 380, 'rgba(20,14,8,0.85)'); skillRows(lx + 4, ly + 228, hero, S.sel, true, 2);
    wrap('Each level gives four skill points. Raising a skill costs its next rank in points. A skill of rank three may be taken to Expert here for 150 gold: its benefit grows by a fifth or more.', lx + 700, ly + 228, w - 760, 20, 14, DIM);
  } else if (P.type === 'guild') {
    T(`"The Art answers those who have studied it." Spells for ${hero.name}:`, lx, ly + 2, 15, DIM);
    SPELL_IDS.forEach((id, n) => {
      const sp = SPELLS[id], by = ly + 24 + n * 66, knows = hero.spells.includes(id), gift = sk(hero, sp.school) > 0; inset(lx - 8, by, w - 32, 60, 'rgba(20,14,8,0.85)');
      T(sp.name, lx + 6, by + 18, 17, { fire: '#ffb070', storm: '#a8c8ff', light: '#fff0a0' }[sp.school], 'left', true); T(`${SKILLS[sp.school]}, ${sp.cost} spell points`, lx + 6, by + 42, 13, DIM);
      wrap(sp.text, lx + 250, by + 20, w - 560, 19, 14, INK);
      if (knows) T('Known', x + w - 130, by + 30, 15, GOOD, 'center', true); else if (!gift) T(`Needs ${SKILLS[sp.school]}`, x + w - 130, by + 30, 13, '#9a8c78', 'center'); else btn(x + w - 220, by + 12, 180, 34, `Learn:  ${sp.price} gold`, () => buySpell(S.sel, id), { disabled: S.gold < sp.price, size: 13 });
    });
  } else if (P.type === 'temple') {
    inset(lx - 8, ly - 8, w - 32, 250, 'rgba(20,14,8,0.85)');
    let yy = wrap('"The Dawn turns no one away. Lay down your hurts here."', lx + 10, ly + 20, w - 80, 26, 19, INK);
    yy = wrap('The brothers will close your wounds, drive out poison, wake the fallen and restore your spell points.', lx + 10, yy + 10, w - 80, 22, 15, DIM);
    yy = wrap('Should the whole company fall in the wild, they will carry you here, and keep a share of your gold for the temple.', lx + 10, yy + 4, w - 80, 22, 15, DIM);
    btn(lx + 10, yy + 16, 320, 42, `Be restored:  ${tune.temple_cost} gold`, templeHeal, { disabled: S.gold < tune.temple_cost });
    S.party.forEach((h, i) => { T(`${h.name}: ${Math.ceil(h.hp)} of ${maxHp(h)} health`, lx + 380 + (i % 2) * 300, yy + 26 + Math.floor(i / 2) * 22, 14, h.hp < maxHp(h) ? BAD : GOOD); });
  }
  drawTip();
}
function nextPage() { const P = state.panel; SFX.ui(); if (P.page < P.lines.length - 1) P.page++; else closePanel(); }
function updatePanel() {
  const P = state.panel;
  if (P.type === 'dialog') { if (pressed('Enter') || pressed('Space') || pressed('KeyE')) nextPage(); else if (pressed('Escape')) closePanel(); }
  else {
    if (pressed('Escape') || pressed('KeyI') || pressed('KeyC') || pressed('KeyE')) { closePanel(); return; }
    for (let i = 0; i < 4; i++) if (pressed('Digit' + (i + 1))) state.sel = i;
    if (pressed('KeyH')) drinkPotion();
  }
  if (state.panel) processClicks(); else clickQ.length = 0;
}

// ---- The screens ------------------------------------------------------------------------------------------
function backdrop(t, dim) { // the valley seen from above the town, slowly turning
  const a = t * 0.05; renderWorld({ x: Math.sin(a) * 70, y: 34, z: 50 + Math.cos(a) * 70, yaw: a, pitch: -0.3 }, t, {}, STEP);
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = `rgba(8,6,4,${dim})`; ctx.fillRect(0, 0, W, H);
}
let screenT = 0;
scenes.title = {
  update(dt) { screenT += dt; updateEffects(dt, screenT); if (pressed('Enter') || pressed('Space')) { scene = 'create'; SFX.ui(); } clickQ.length = 0; },
  draw() {
    regions.length = 0; if (!UI.pat.stone) initPatterns(); backdrop(screenT, 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; T(TITLE, W / 2 + 3, 153, 76, 'rgba(0,0,0,0.7)', 'center', true); T(TITLE, W / 2, 150, 76, GOLD, 'center', true);
    T('Four heroes. One valley. No turns.', W / 2, 212, 22, INK, 'center');
    slab(W / 2 - 330, 262, 660, 252, 'wood', 4); inset(W / 2 - 318, 274, 636, 228, '#15100a');
    CONTROLS.forEach((c, i) => T(c, W / 2, 302 + i * 36, 19, INK, 'center'));
    T('Enter: assemble your company', W / 2, 570, 26, GOLD, 'center', true);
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
    regions.length = 0; UI.tip = null; if (!UI.pat.stone) initPatterns();
    ctx.fillStyle = UI.pat.parch; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
    T('Assemble Your Company', W / 2, 30, 30, GOLD, 'center', true);
    T('The first two stand in front and take most blows. Each has ten points to spend.', W / 2, 60, 15, INK, 'center');
    state.create.forEach((c, i) => {
      const x = 14 + i * 316, y = 78, k = CLASSES[c.cls], w = 304; slab(x, y, w, 560, i < 2 ? 'leather' : 'wood', 3);
      T(i < 2 ? 'Front' : 'Rear', x + w - 12, y + 16, 13, DIM, 'right');
      inset(x + 10, y + 10, 96, 112); drawPortrait(x + 12, y + 12, 92, 107, c.face, c.cls, 'calm');
      btn(x + 10, y + 126, 46, 24, 'Face', () => { c.face = (c.face + 7) % 8; SFX.ui(); }, { size: 12 }); btn(x + 60, y + 126, 46, 24, 'Next', () => { c.face = (c.face + 1) % 8; SFX.ui(); }, { size: 12 });
      T(c.name, x + 118, y + 38, 20, GOLD, 'left', true); btn(x + 118, y + 54, 86, 24, 'New name', () => { c.name = NAMES[(NAMES.indexOf(c.name) + 1) % NAMES.length]; while (state.create.some(o => o !== c && o.name === c.name)) c.name = NAMES[(NAMES.indexOf(c.name) + 1) % NAMES.length]; SFX.ui(); }, { size: 12 });
      const setCls = d => { c.cls = CLASS_IDS[(CLASS_IDS.indexOf(c.cls) + d + 6) % 6]; c.picks = CLASSES[c.cls].opts.slice(0, 2); SFX.ui(); };
      btn(x + 118, y + 90, 30, 28, '<', () => setCls(-1)); T(k.name, x + 205, y + 105, 17, INK, 'center', true); btn(x + 262, y + 90, 30, 28, '>', () => setCls(1));
      wrap(k.blurb, x + 12, y + 170, w - 24, 17, 13, DIM);
      const h = makeHero(c); T(`Health ${maxHp(h)}`, x + 12, y + 216, 14, '#ff9a88', 'left', true); T(maxSp(h) ? `Spell points ${maxSp(h)}` : 'No spell points', x + 130, y + 216, 14, '#a8c8ff', 'left', true);
      STATS.forEach(([s, n, tip], r) => {
        const yy = y + 244 + r * 27; T(n, x + 12, yy, 15, INK); T(String(k.base[s] + c.bonus[s]), x + 150, yy, 16, c.bonus[s] ? GOLD : INK, 'right', true);
        btn(x + 166, yy - 12, 28, 23, '-', () => { c.bonus[s]--; c.pool++; SFX.ui(); }, { disabled: c.bonus[s] <= 0 }); btn(x + 198, yy - 12, 28, 23, '+', () => { c.bonus[s]++; c.pool--; SFX.ui(); }, { disabled: c.pool <= 0 || c.bonus[s] >= 6 });
        if (over(x + 8, yy - 13, 150, 26)) UI.tip = { lines: [{ s: n, c: GOLD, b: true }, { s: tip, c: INK }] };
      });
      T(`${c.pool} left`, x + 262, y + 244, 14, c.pool ? GOLD : DIM, 'center', true);
      T('Skills', x + 12, y + 414, 15, INK, 'left', true); T(k.fixed.map(s => SKILLS[s]).join(', '), x + 70, y + 414, 14, GOLD);
      T(`Choose two more (${c.picks.length} of 2)`, x + 12, y + 436, 13, DIM);
      k.opts.forEach((s, n) => { const on = c.picks.includes(s); btn(x + 12 + (n % 2) * 142, y + 448 + Math.floor(n / 2) * 30, 136, 26, SKILLS[s], () => { if (on) c.picks = c.picks.filter(p => p !== s); else { if (c.picks.length >= 2) c.picks.shift(); c.picks.push(s); } SFX.ui(); }, { on, size: 13 }); });
      T(`Carries: ${ITEMS[k.gear[0]].name}, ${ITEMS[k.gear[1]].name}`, x + 12, y + 524, 13, DIM); T(k.spells.length ? `Knows: ${SPELLS[k.spells[0]].name}` : 'Knows no spells', x + 12, y + 543, 13, k.spells.length ? '#a8c8ff' : DIM);
    });
    btn(W / 2 - 170, 652, 340, 50, 'Begin the Journey (Enter)', () => { beginPlay(); SFX.level(); }, { size: 20, pat: 'stone' });
    btn(24, 660, 220, 36, 'Restore the ready company', () => { state.create = defaultCreate(); SFX.ui(); }, { size: 13 });
    drawTip();
  },
};

scenes.play = {
  update(dt) { updatePlay(dt); },
  draw() { regions.length = 0; if (!UI.pat.stone) initPatterns(); drawWorld(); ctx.clearRect(0, 0, W, H); drawHUD(); drawPanel(); },
};
scenes.pause = {
  update() { clickQ.length = 0; if (pressed('KeyP') || pressed('Escape') || pressed('Enter')) scene = 'play'; if (pressed('KeyN')) { reset(); scene = 'create'; } },
  draw() {
    scenes.play.draw(); regions.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    slab(W / 2 - 340, 130, 680, 400, 'wood', 4); T('Paused', W / 2, 176, 44, GOLD, 'center', true);
    CONTROLS.forEach((c, i) => T(c, W / 2, 240 + i * 34, 18, INK, 'center'));
    T('P or Enter: return to the valley', W / 2, 440, 20, GOLD, 'center', true); T('N: dismiss this company and begin anew', W / 2, 480, 17, INK, 'center');
  },
};
scenes.results = {
  update() { clickQ.length = 0; if (pressed('Enter')) scene = 'play'; if (pressed('KeyN')) { reset(); scene = 'create'; } },
  draw() {
    scenes.play.draw(); regions.length = 0; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H); const S = state;
    slab(W / 2 - 360, 120, 720, 440, 'leather', 5); T(S.gained || 'The mine is Aldermere\'s again', W / 2, 176, 34, GOLD, 'center', true);
    T("Edra's Lantern hangs once more above the mine road.", W / 2, 224, 18, INK, 'center');
    const mins = Math.floor(S.t / 60), lines = [`Foes slain: ${S.kills}`, `Times carried home by the brothers: ${S.wipes}`, `Time in the valley: ${mins} minute${mins === 1 ? '' : 's'}`, `Gold in the purse: ${S.gold}`, `Company: ${S.party.map(h => `${h.name} (${h.level})`).join(', ')}`];
    lines.forEach((l, i) => T(l, W / 2, 276 + i * 34, 19, INK, 'center'));
    T('Enter: walk on in the valley. The ogres still hold the far bank.', W / 2, 470, 19, GOLD, 'center', true); T('N: begin anew with another company', W / 2, 510, 16, INK, 'center');
  },
};
scenes.figures = {
  update(dt) { screenT += dt; },
  draw() {
    regions.length = 0; if (!UI.pat.stone) initPatterns(); const labels = drawFigures(screenT); ctx.clearRect(0, 0, W, H);
    T('The foes of the valley', W / 2, 36, 26, '#1a1208', 'center', true);
    for (const l of labels) { ctx.font = `bold 15px ${FONT}`; const w = ctx.measureText(l.name).width + 14; ctx.fillStyle = 'rgba(12,9,6,0.9)'; ctx.fillRect(l.x - w / 2, l.y + 6, w, 24); T(l.name, l.x, l.y + 19, 15, INK, 'center', true); }
    slab(0, H - 170, W, 170, 'stone', 4); T('The company you may raise', W / 2, H - 150, 18, GOLD, 'center', true);
    CLASS_IDS.forEach((c, i) => { const x = 130 + i * 180; inset(x - 2, H - 134, 80, 94); drawPortrait(x, H - 132, 76, 89, i * 3 + 1, c, 'calm'); T(CLASSES[c].name, x + 38, H - 22, 15, INK, 'center', true); });
  },
};
