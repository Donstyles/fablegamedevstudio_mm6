// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is roaming and fighting as a four-hero party fun in real time alone, with no turn-based mode to fall back on?
// Date: 2026-12-06
// The party: classes, gear, spells, real-time combat, the town's services and the quest.
'use strict';

const STATS = [['mig', 'Might', 'Harder blows in melee'], ['int', 'Intellect', 'Spell points and the force of fire and storm'], ['spi', 'Spirit', 'Spell points and the strength of light'], ['end', 'Endurance', 'More health'], ['acc', 'Accuracy', 'Blows and arrows land more often'], ['spd', 'Speed', 'Shorter recovery between actions']];
const SKILLS = { blade: 'Blade', axe: 'Axe', bow: 'Bow', mace: 'Mace', staff: 'Staff', leather: 'Leather', chain: 'Chain', shield: 'Shield', fire: 'Fire Magic', storm: 'Storm Magic', light: 'Light Magic', vigor: 'Vigor', focus: 'Focus' };
const CLASSES = {
  warden: { name: 'Warden', hp: 38, hpL: 8, sp: 0, spL: 0, fixed: ['blade', 'chain'], opts: ['shield', 'bow', 'vigor', 'mace'], gear: ['shortsword', 'hauberk'], spells: [], base: { mig: 13, int: 8, spi: 9, end: 13, acc: 11, spd: 10 }, blurb: 'Sworn shield of the realm. Stands in front and holds.' },
  reaver: { name: 'Reaver', hp: 36, hpL: 8, sp: 0, spL: 0, fixed: ['axe', 'leather'], opts: ['vigor', 'bow', 'blade', 'chain'], gear: ['handaxe', 'jerkin'], spells: [], base: { mig: 15, int: 7, spi: 8, end: 12, acc: 11, spd: 11 }, blurb: 'A northern axe-bearer. Slow to swing, and what is struck stays struck.' },
  ranger: { name: 'Ranger', hp: 28, hpL: 6, sp: 6, spL: 2, stat: 'int', fixed: ['bow', 'leather'], opts: ['blade', 'vigor', 'storm', 'focus'], gear: ['shortbow', 'jerkin'], spells: [], base: { mig: 10, int: 10, spi: 9, end: 10, acc: 14, spd: 13 }, blurb: 'A warden of the wild roads. Kills at a distance.' },
  templar: { name: 'Templar', hp: 30, hpL: 6, sp: 12, spL: 3, stat: 'spi', fixed: ['mace', 'light'], opts: ['chain', 'shield', 'leather', 'focus'], gear: ['mace', 'robe'], spells: ['mend'], base: { mig: 11, int: 9, spi: 14, end: 11, acc: 10, spd: 9 }, blurb: 'A servant of the Dawn. Mends the living and burns the risen dead.' },
  pyromancer: { name: 'Pyromancer', hp: 22, hpL: 4, sp: 16, spL: 4, stat: 'int', fixed: ['fire', 'staff'], opts: ['focus', 'storm', 'leather', 'vigor'], gear: ['staff', 'robe'], spells: ['firebolt'], base: { mig: 8, int: 15, spi: 10, end: 9, acc: 10, spd: 11 }, blurb: 'A student of flame. Frail, and terrible.' },
  stormcaller: { name: 'Stormcaller', hp: 22, hpL: 4, sp: 16, spL: 4, stat: 'int', fixed: ['storm', 'staff'], opts: ['focus', 'fire', 'leather', 'light'], gear: ['staff', 'robe'], spells: ['shards'], base: { mig: 8, int: 14, spi: 11, end: 9, acc: 11, spd: 11 }, blurb: 'A reader of sky and frost. Strikes many at once.' },
};
const CLASS_IDS = Object.keys(CLASSES);
const NAMES = ['Brannoch', 'Ysolde', 'Tamsin', 'Corvane', 'Hesper', 'Alder', 'Merewen', 'Dunstan', 'Sable', 'Orrin', 'Linnet', 'Garrick'];
const ITEMS = {
  shortsword: { name: 'Shortsword', kind: 'weapon', type: 'blade', dmg: [4, 9], rec: 1.1, price: 60 },
  longsword: { name: 'Longsword', kind: 'weapon', type: 'blade', dmg: [6, 12], rec: 1.15, price: 220, rarity: 1 },
  sunsteel: { name: 'Sunsteel Blade', kind: 'weapon', type: 'blade', dmg: [9, 16], rec: 1.05, price: 900, rarity: 2 },
  handaxe: { name: 'Hand Axe', kind: 'weapon', type: 'axe', dmg: [6, 12], rec: 1.5, price: 80 },
  greataxe: { name: 'Great Axe', kind: 'weapon', type: 'axe', dmg: [9, 18], rec: 1.65, price: 260, rarity: 1 },
  ogrecleaver: { name: 'Ogre Cleaver', kind: 'weapon', type: 'axe', dmg: [14, 24], rec: 1.7, price: 1000, rarity: 2 },
  shortbow: { name: 'Shortbow', kind: 'weapon', type: 'bow', dmg: [3, 8], rec: 1.3, price: 70 },
  longbow: { name: 'Longbow', kind: 'weapon', type: 'bow', dmg: [5, 12], rec: 1.35, price: 240, rarity: 1 },
  mace: { name: 'Mace', kind: 'weapon', type: 'mace', dmg: [4, 8], rec: 1.2, price: 60 },
  flanged: { name: 'Flanged Mace', kind: 'weapon', type: 'mace', dmg: [6, 12], rec: 1.2, price: 210, rarity: 1 },
  staff: { name: 'Oak Staff', kind: 'weapon', type: 'staff', dmg: [2, 6], rec: 1.2, price: 40 },
  ashstaff: { name: 'Ashwood Staff', kind: 'weapon', type: 'staff', dmg: [3, 7], rec: 1.15, sp: 8, price: 200, rarity: 1 },
  robe: { name: 'Wool Robe', kind: 'armor', type: 'cloth', armor: 1, price: 30 },
  jerkin: { name: 'Leather Jerkin', kind: 'armor', type: 'leather', armor: 2, price: 60 },
  studded: { name: 'Studded Leather', kind: 'armor', type: 'leather', armor: 4, price: 200, rarity: 1 },
  hauberk: { name: 'Chain Hauberk', kind: 'armor', type: 'chain', armor: 4, price: 150 },
  plated: { name: 'Plated Chain', kind: 'armor', type: 'chain', armor: 7, price: 380, rarity: 1 },
  ringvigor: { name: 'Ring of Vigor', kind: 'trinket', hp: 12, price: 200, rarity: 1, gem: '#e04040' },
  charmfocus: { name: 'Charm of Focus', kind: 'trinket', sp: 10, price: 200, rarity: 1, gem: '#4080ff' },
  talisman: { name: 'Ogre-tooth Talisman', kind: 'trinket', mig: 4, hp: 10, price: 800, rarity: 2, gem: '#f0e8d0' },
  potion: { name: 'Healing Draught', kind: 'potion', price: 25 },
  lantern: { name: "Edra's Lantern", kind: 'quest', rarity: 2, price: 0 },
};
for (const id in ITEMS) ITEMS[id].id = id; // an item knows its own key, for its picture
for (const id in ITEMS) ITEMS[id].id = id;
const SHOP_STOCK = ['potion', 'shortsword', 'longsword', 'handaxe', 'greataxe', 'shortbow', 'longbow', 'mace', 'flanged', 'staff', 'ashstaff', 'jerkin', 'studded', 'hauberk', 'plated', 'ringvigor', 'charmfocus'];
const SPELLS = {
  firebolt: { name: 'Firebolt', school: 'fire', cost: 4, dmg: [10, 16], price: 120, text: 'A bolt of flame that bursts on the first thing it meets.' },
  inferno: { name: 'Inferno', school: 'fire', cost: 12, dmg: [18, 28], price: 300, text: 'A great fire that consumes all within six paces of where it lands.' },
  shards: { name: 'Ice Shards', school: 'storm', cost: 5, dmg: [4, 8], price: 120, text: 'Five shards of ice in a spreading fan.' },
  lance: { name: 'Lightning Lance', school: 'storm', cost: 9, dmg: [16, 26], price: 260, text: 'A line of lightning that passes through every foe before you.' },
  mend: { name: 'Mend', school: 'light', cost: 5, heal: [14, 20], price: 120, text: 'Restores the most gravely hurt of the party, and wakes the fallen.' },
  smite: { name: 'Radiant Smite', school: 'light', cost: 8, dmg: [14, 22], price: 260, text: 'A pillar of dawnlight. The risen dead suffer it doubly.' },
};
const SPELL_IDS = Object.keys(SPELLS);
const roll = r => r[0] + Math.floor(rng() * (r[1] - r[0] + 1));

// ---- A hero's numbers --------------------------------------------------------------------------
const statOf = (h, s) => h.stats[s] + ((h.trinket && h.trinket[s]) || 0);
const sk = (h, s) => h.skills[s] || 0;
const ex = (h, s) => h.expert[s] ? 1 : 0;
function maxHp(h) { const c = CLASSES[h.cls]; return Math.round(c.hp + (h.level - 1) * c.hpL + (statOf(h, 'end') - 10) * 2 + sk(h, 'vigor') * 4 * (1 + ex(h, 'vigor')) + ((h.trinket && h.trinket.hp) || 0)); }
function maxSp(h) { const c = CLASSES[h.cls]; if (!c.sp && !h.spells.length) return 0; return Math.round(c.sp + (h.level - 1) * c.spL + (statOf(h, c.stat || 'int') - 10) * 1.5 + sk(h, 'focus') * 3 * (1 + ex(h, 'focus')) + ((h.trinket && h.trinket.sp) || 0) + ((h.weapon && h.weapon.sp) || 0)); }
function armorOf(h) { let a = h.armor ? h.armor.armor : 0; if (h.armor && sk(h, h.armor.type)) a += (sk(h, h.armor.type) - 1) * 0.5 * (1 + ex(h, h.armor.type)); if (sk(h, 'shield')) a += (1 + sk(h, 'shield')) * (1 + ex(h, 'shield')); return a; }
const xpNeed = level => 60 * level * (level + 1) / 2;
const canTrain = h => h.xp >= xpNeed(h.level);
const alive = h => h.hp > 0;
function canUse(h, item) { if (item.kind === 'weapon') return sk(h, item.type) > 0; if (item.kind === 'armor') return item.type === 'cloth' || sk(h, item.type) > 0; return item.kind === 'trinket'; }
function recoveryOf(h) { const w = h.weapon; return (w ? w.rec : 1.2) * tune.recovery_scale * clamp(1 - (statOf(h, 'spd') - 10) * 0.02 - (w ? sk(h, w.type) - 1 : 0) * 0.03, 0.45, 1.3); }
function weaponDamage(h) { const w = h.weapon || { dmg: [1, 3], type: 'fist' }; let d = roll(w.dmg) + Math.max(0, sk(h, w.type) - 1); d += (statOf(h, w.type === 'bow' ? 'acc' : 'mig') - 10) * 0.4; return Math.max(1, d * (1 + 0.2 * ex(h, w.type)) * tune.hero_damage_scale); }
function spellPower(h, sp) { const st = sp.school === 'light' ? 'spi' : 'int'; return ((sp.dmg ? roll(sp.dmg) : roll(sp.heal)) + (statOf(h, st) - 10) * 0.6 + sk(h, sp.school) * 1.5) * (1 + 0.25 * ex(h, sp.school)) * (sp.dmg ? tune.spell_damage_scale : 1); }

function say(s, c = '#e8dcc0') { state.log.push({ s, c, t: state.t }); if (state.log.length > 40) state.log.shift(); }
function setExpr(h, e, t) { if (!alive(h)) return; h.expr = e; h.exprT = t; }

// ---- A new game ----------------------------------------------------------------------------------
function defaultCreate() {
  const mkc = (name, cls, face, picks) => ({ name, cls, face, bonus: { mig: 0, int: 0, spi: 0, end: 0, acc: 0, spd: 0 }, pool: 10, picks });
  return [mkc('Brannoch', 'warden', 0, ['shield', 'vigor']), mkc('Ysolde', 'reaver', 3, ['vigor', 'bow']), mkc('Tamsin', 'templar', 5, ['chain', 'focus']), mkc('Corvane', 'pyromancer', 7, ['focus', 'storm'])];
}
function newGame() {
  state = {
    t: 0, score: 0, gained: '', area: 'valley', pos: { x: 0, z: 56 }, vel: { x: 0, z: 0 }, yaw: 0, pitch: 0, eyeY: EYE, stride: 0, bobT: 0, shake: 0, kickP: 0, kickY: 0, roll: 0,
    hitstop: 0, flash: [1, 0, 0], flashAmt: 0, dark: 0, fade: null, party: [], gold: tune.start_gold, potions: 2, pack: [], nextHero: 0, sel: 0,
    monsters: [], projectiles: [], gibs: [], loot: [], flashes: [], slashes: [], opened: {}, quest: 0, log: [], panel: null, cursor: false, prompt: null, target: null,
    kills: 0, wipes: 0, seen: {}, won: false, create: defaultCreate(), hover: null, readyTold: {},
  };
  if (PS.spark) clearActors();
  setArea('valley');
  let pack = 0; const P = (kind, area, x, z, o) => spawnMonster(kind, area, x, z, pack, o);
  pack = 1; for (const [dx, dz] of [[0, 0], [3, 2], [-3, 1.5], [1, -3.5]]) P('goblin', 'valley', 4 + dx, -42 + dz);
  pack = 2; for (const [dx, dz] of [[0, 0], [5, 3], [-4, 4]]) P('wolf', 'valley', WOLF_WOOD.x + dx, WOLF_WOOD.z + dz);
  pack = 3; for (const [dx, dz] of [[2, 2], [-3, -1], [3, -3]]) P('goblin', 'valley', GOBLIN_CAMP.x + dx, GOBLIN_CAMP.z + dz); P('archer', 'valley', GOBLIN_CAMP.x - 6, GOBLIN_CAMP.z - 5); P('archer', 'valley', GOBLIN_CAMP.x + 7, GOBLIN_CAMP.z - 4);
  pack = 4; for (const [dx, dz] of [[4, 3], [-5, 4], [2, -5]]) P('ogre', 'valley', OGRE_CAMP.x + dx, OGRE_CAMP.z + dz);
  pack = 5; P('goblin', 'valley', -40, -18); P('goblin', 'valley', -43, -14); P('archer', 'valley', -46, -20);
  pack = 6; for (const [dx, dz] of [[0, 0], [4, 2]]) P('wolf', 'valley', 60 + dx, -40 + dz);
  const letters = { g: 'goblin', a: 'archer', s: 'spider', k: 'skeleton', h: 'chief', B: 'chief' };
  for (let j = 0; j < MINE.length; j++) for (let i = 0; i < MINE[j].length; i++) {
    const c = MINE[j][i]; if (!letters[c]) continue; const p = cellPos(i, j);
    pack = j < 7 ? (i < 5 ? 10 : i < 13 ? 11 : 12) : 14;
    P(letters[c], 'mine', p.x, p.z, c === 'B' ? { boss: true, scale: 1.25, hp: 1.7, dmg: 1.2, name: 'Grukk the Mine-Taker' } : {});
  }
}
function makeHero(c) {
  const k = CLASSES[c.cls], h = { name: c.name, cls: c.cls, face: c.face, stats: {}, skills: {}, expert: {}, level: 1, xp: 0, spells: k.spells.slice(), ready: k.spells[0] || null, recover: 0, recoverMax: 1, expr: 'calm', exprT: 0, poison: 0, skillPts: 0, weapon: ITEMS[k.gear[0]], armor: ITEMS[k.gear[1]], trinket: null, lunge: 0 };
  for (const [s] of STATS) h.stats[s] = k.base[s] + c.bonus[s];
  for (const s of k.fixed.concat(c.picks)) h.skills[s] = 1;
  h.hp = maxHp(h); h.sp = maxSp(h); return h;
}
function beginPlay() {
  state.party = state.create.map(makeHero); state.t = 0; scene = 'play';
  state.pos = { x: 0, z: 56 }; state.yaw = 0; state.eyeY = EYE; state.log = [];
  say('Aldermere, at midday. The north gate stands open.', '#fff0b0'); say('Reeve Halvard waits by the gate. Speak with him (E).');
}

// ---- Aim -----------------------------------------------------------------------------------------
function aimDir() { const cp = Math.cos(state.pitch); return { x: -Math.sin(state.yaw) * cp, y: Math.sin(state.pitch), z: -Math.cos(state.yaw) * cp }; }
function pickTarget() {
  const P = state.pos, ey = state.eyeY, d = aimDir(); let best = null, bestD = 1e9, near = null, nearD = 1e9;
  for (const m of state.monsters) {
    if (m.dead || m.area !== state.area) continue;
    const vx = m.x - P.x, vy = m.y + m.h * 0.55 - ey, vz = m.z - P.z, dist = Math.hypot(vx, vy, vz); if (dist > 60) continue;
    if (state.area === 'mine' && !mineSight(P.x, P.z, m.x, m.z)) continue;
    const ang = Math.acos(clamp((vx * d.x + vy * d.y + vz * d.z) / dist, -1, 1));
    if (ang < Math.atan((m.r + 0.45) / dist) + 0.06 && dist < bestD) { best = m; bestD = dist; }
    const hd = Math.hypot(vx, vz), hang = Math.acos(clamp((vx * -Math.sin(state.yaw) + vz * -Math.cos(state.yaw)) / (hd || 1), -1, 1));
    if (hd - m.r < tune.melee_reach + 0.5 && hang < 1 && hd < nearD) { near = m; nearD = hd; }
  }
  return best || near;
}
const edgeDist = m => Math.hypot(m.x - state.pos.x, m.z - state.pos.z) - m.r;
function muzzle(i) { const s = (i - 1.5) * 0.3; return { x: state.pos.x + Math.cos(state.yaw) * s, y: state.eyeY - 0.25, z: state.pos.z - Math.sin(state.yaw) * s }; }
function dirTo(m) { let dx = m.x - state.pos.x, dz = m.z - state.pos.z; const d = Math.hypot(dx, dz) || 1; return { dx: dx / d, dz: dz / d }; }

// ---- The party strikes -----------------------------------------------------------------------------
function heroStrike(h, i, tgt) {
  const w = h.weapon, ranged = w && w.type === 'bow';
  if (!alive(h) || h.recover > 0) return false;
  if (tgt && !ranged && edgeDist(tgt) > tune.melee_reach) return false;
  h.recover = h.recoverMax = recoveryOf(h); h.lunge = 1;
  if (ranged) {
    const a = aimDir(), o = muzzle(i), sp = 52; let ax = a.x, ay = a.y, az = a.z;
    if (tgt) { const tx = tgt.x - o.x, ty = tgt.y + tgt.h * 0.6 - o.y, tz = tgt.z - o.z, d = Math.hypot(tx, ty, tz); ax = tx / d; ay = ty / d + d * 0.0016; az = tz / d; }
    const miss = rng() > clamp(0.8 + (statOf(h, 'acc') - 10) * 0.02 + sk(h, 'bow') * 0.03, 0.4, 0.97) ? 0.09 : 0.008;
    spawnProjectile({ kind: 'arrow', area: state.area, x: o.x, y: o.y, z: o.z, vx: (ax + (rng() - 0.5) * miss) * sp, vy: (ay + (rng() - 0.5) * miss) * sp, vz: (az + (rng() - 0.5) * miss) * sp, grav: 4, friendly: true, hero: h, radius: 0.35 });
    SFX.bow(); state.kickP += 0.012; return true;
  }
  const heavy = w && w.type === 'axe'; SFX.swing();
  state.slashes.push({ t: 0, side: i < 2 ? -1 : 1, heavy, hero: i });
  state.kickY += (i < 2 ? 1 : -1) * 0.02; state.kickP -= 0.02;
  if (!tgt) { h.recover *= 0.6; h.recoverMax = h.recover; return true; }
  const chance = clamp(0.78 + (statOf(h, 'acc') - 10) * 0.02 + (w ? sk(h, w.type) : 0) * 0.03, 0.35, 0.97);
  if (rng() > chance) { say(`${h.name} swings wide of the ${tgt.name}.`, '#a8a090'); return true; }
  const crit = rng() < 0.08 + (statOf(h, 'acc') - 10) * 0.01, dmg = weaponDamage(h) * (crit ? 1.9 : 1), d = dirTo(tgt);
  if (heavy || crit) SFX.heavy(); else SFX.hit();
  state.shake += tune.shake_hit * (heavy || crit ? 1.7 : 1); state.hitstop = tune.hit_stop * (heavy || crit ? 1.5 : 1);
  if (crit) say(`${h.name} lands a grievous blow!`, '#ffd060');
  hurtMonster(tgt, dmg, { dx: d.dx, dz: d.dz, kind: 'melee', heavy: heavy || crit, crit, hero: h });
  return true;
}
function partyAttack() { // the next ready hero who can reach
  const tgt = state.target, far = tgt && edgeDist(tgt) > tune.melee_reach;
  for (let n = 0; n < 4; n++) {
    const i = (state.nextHero + n) % 4, h = state.party[i];
    if (!alive(h) || h.recover > 0) continue;
    if (far && !(h.weapon && h.weapon.type === 'bow')) continue;
    if (heroStrike(h, i, tgt)) { state.nextHero = (i + 1) % 4; return; }
  }
}
function heroAct(i) {
  const h = state.party[i]; if (!h || !alive(h)) return;
  if (h.ready && h.spells.includes(h.ready)) { castSpell(h, i); return; }
  if (h.recover <= 0 && !heroStrike(h, i, state.target)) SFX.nope();
}
function castSpell(h, i) {
  const id = h.ready, sp = SPELLS[id]; if (h.recover > 0) return;
  if (h.sp < sp.cost) { say(`${h.name} has not the strength for ${sp.name}.`, '#a8a090'); SFX.nope(); h.recover = h.recoverMax = 0.3; return; }
  const a = aimDir(), o = muzzle(i), tgt = state.target, area = state.area;
  let ax = a.x, ay = a.y, az = a.z;
  if (tgt && id !== 'lance') { const tx = tgt.x - o.x, ty = tgt.y + tgt.h * 0.55 - o.y, tz = tgt.z - o.z, d = Math.hypot(tx, ty, tz); ax = tx / d; ay = ty / d; az = tz / d; }
  if (id === 'smite' && !tgt) { say('No foe stands before you.', '#a8a090'); SFX.nope(); return; }
  h.sp -= sp.cost; h.recover = h.recoverMax = 1.5 * recoveryOf(h) / (h.weapon ? h.weapon.rec : 1.2); h.lunge = 1; state.kickP += 0.015;
  if (id === 'firebolt' || id === 'inferno') {
    const big = id === 'inferno', v = big ? 26 : 36;
    spawnProjectile({ kind: id, area, x: o.x, y: o.y, z: o.z, vx: ax * v, vy: ay * v + (big ? 2 : 0), vz: az * v, grav: big ? 5 : 0, friendly: true, hero: h, color: 0xff8020, size: big ? 2.6 : 1.5, trail: [1, 0.5, 0.1], radius: big ? 0.6 : 0.4, light: fxLight(o.x, o.y, o.z, 0xff8030, big ? 26 : 16, 0.25) });
    SFX.fire(); sparkBurst(o.x + ax, o.y + ay, o.z + az, 1, 0.6, 0.2, 14, 4);
  } else if (id === 'shards') {
    for (let k = -2; k <= 2; k++) { const c = Math.cos(k * 0.07), s = Math.sin(k * 0.07), vx = ax * c - az * s, vz = az * c + ax * s; spawnProjectile({ kind: 'shard', area, x: o.x, y: o.y, z: o.z, vx: vx * 44, vy: ay * 44, vz: vz * 44, friendly: true, hero: h, trail: [0.5, 0.8, 1], radius: 0.3 }); }
    SFX.ice(); fxLight(o.x + ax * 2, o.y, o.z + az * 2, 0x80c8ff, 14, 0.3);
  } else if (id === 'lance') {
    let len = 46; for (let t = 1; t < 46; t += 0.5) if (pointBlocked(area, o.x + ax * t, o.y + ay * t, o.z + az * t)) { len = t; break; }
    const pts = []; for (let k = 0; k <= 14; k++) { const t = len * k / 14, j = k && k < 14 ? 0.5 : 0; pts.push(new THREE.Vector3(o.x + ax * t + (vrng() - 0.5) * j, o.y + ay * t + (vrng() - 0.5) * j, o.z + az * t + (vrng() - 0.5) * j)); if (k % 2) sparkBurst(pts[k].x, pts[k].y, pts[k].z, 0.6, 0.8, 1, 5, 3, 0.4); }
    for (let n = 0; n < 3; n++) { const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => p.clone().add(new THREE.Vector3((vrng() - 0.5) * 0.25 * n, (vrng() - 0.5) * 0.25 * n, (vrng() - 0.5) * 0.25 * n)))), new THREE.LineBasicMaterial({ color: n ? 0x80b0ff : 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); R.dyn[area].add(line); state.flashes.push({ obj: line, t: 0.16 }); }
    fxLight(o.x + ax * Math.min(len, 8), o.y, o.z + az * Math.min(len, 8), 0x90b8ff, 60, 0.3); SFX.zap(); state.shake += 0.04;
    for (const m of state.monsters) {
      if (m.dead || m.area !== area) continue; const vx = m.x - o.x, vy = m.y + m.h * 0.5 - o.y, vz = m.z - o.z, t = vx * ax + vy * ay + vz * az;
      if (t < 0 || t > len) continue; if (Math.hypot(vx - ax * t, vy - ay * t, vz - az * t) > m.r + 0.9) continue;
      const d = dirTo(m); sparkBurst(m.x, m.y + m.h * 0.6, m.z, 0.6, 0.8, 1, 20, 6); hurtMonster(m, spellPower(h, sp), { dx: d.dx, dz: d.dz, kind: 'spell', heavy: true, hero: h });
    }
  } else if (id === 'mend') {
    let t = null; for (const o2 of state.party) if (!t || o2.hp / maxHp(o2) < t.hp / maxHp(t)) t = o2;
    const was = t.hp, amt = Math.round(spellPower(h, sp)); t.hp = Math.min(maxHp(t), t.hp + amt); t.heal = 1;
    say(was <= 0 ? `${h.name} calls ${t.name} back from the dark.` : `${h.name} mends ${t.name}'s wounds.`, '#b0ffb0'); SFX.heal(); setExpr(t, 'glad', 1);
  } else if (id === 'smite') {
    const m = tgt, d = dirTo(m), pil = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.9, m.r * 0.9, 14, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    pil.position.set(m.x, m.y + 7, m.z); R.dyn[area].add(pil); state.flashes.push({ obj: pil, t: 0.45, shrink: true });
    sparkBurst(m.x, m.y + m.h * 0.5, m.z, 1, 0.9, 0.5, 50, 7, 0.9, 2); fxLight(m.x, m.y + 2, m.z, 0xfff0a0, 70, 0.5); SFX.smite(); state.shake += 0.04;
    hurtMonster(m, spellPower(h, sp) * (m.k.bone ? 2 : 1), { dx: d.dx, dz: d.dz, kind: 'spell', heavy: true, hero: h });
  }
}
function projectileHits(p, m) {
  const h = p.hero, sp = Math.hypot(p.vx, p.vz) || 1, dx = p.vx / sp, dz = p.vz / sp;
  if (p.kind === 'arrow') { if (m) { SFX.hit(); state.shake += tune.shake_hit * 0.5; hurtMonster(m, weaponDamage(h), { dx, dz, kind: 'arrow', hero: h, crit: rng() < 0.1 }); } return; }
  if (p.kind === 'earrow') return;
  if (p.kind === 'shard') { sparkBurst(p.x, p.y, p.z, 0.6, 0.85, 1, 12, 5, 0.5); if (m) { SFX.hit(); hurtMonster(m, spellPower(h, SPELLS.shards), { dx, dz, kind: 'spell', hero: h }); } return; }
  const big = p.kind === 'inferno', spell = SPELLS[p.kind], rad = big ? 6 : 1.9;
  explosion(p.x, p.y, p.z, big ? 5 : 1.6, 1, 0.5, 0.12); if (big) { SFX.boom(); state.shake += 0.16 * clamp(1 - Math.hypot(p.x - state.pos.x, p.z - state.pos.z) / 30, 0.2, 1); } else { SFX.heavy(); state.shake += 0.03; }
  for (const o of state.monsters) {
    if (o.dead || o.area !== p.area) continue; const d = Math.hypot(o.x - p.x, o.z - p.z) - o.r; if (o !== m && d > rad) continue;
    const f = o === m ? 1 : big ? clamp(1 - d / rad * 0.6, 0.4, 1) : 0.5; let ox = o.x - p.x, oz = o.z - p.z; const od = Math.hypot(ox, oz);
    if (od > 0.3) { ox /= od; oz /= od; } else { ox = dx; oz = dz; }
    hurtMonster(o, spellPower(h, spell) * f, { dx: ox, dz: oz, kind: 'spell', heavy: true, hero: h, explosive: big });
  }
}

// ---- The party is struck -----------------------------------------------------------------------------
function monsterStrikes(m, arrow) {
  const ups = state.party.filter(alive); if (!ups.length) return;
  let tot = 0; const wts = state.party.map((h, i) => alive(h) ? (i < 2 ? tune.front_row_weight : 1) : 0); wts.forEach(w => tot += w);
  let r = rng() * tot, idx = 0; for (let i = 0; i < 4; i++) { r -= wts[i]; if (r < 0) { idx = i; break; } }
  const h = state.party[idx], k = m.k;
  if (rng() < clamp(0.04 + (statOf(h, 'spd') - 10) * 0.012, 0, 0.3)) { say(`${h.name} turns the ${m.name}'s ${arrow ? 'arrow' : 'blow'} aside.`, '#a8a090'); SFX.swing(); return; }
  let dmg = roll(k.dmg) * tune.monster_damage_scale * m.dmgMul * (m.kind === 'ogre' ? tune.ogre_power : 1);
  dmg = Math.max(1, Math.round(dmg - armorOf(h) * 0.5));
  h.hp = Math.max(0, h.hp - dmg); h.expr = 'wince'; h.exprT = 0.7; h.hurt = 1;
  const big = dmg >= maxHp(h) * 0.3; SFX.hurt(); if (big) SFX.heavy();
  state.shake += tune.shake_hurt * (big ? 1.8 : 1); state.flash = [0.45, 0, 0]; state.flashAmt = Math.max(state.flashAmt, big ? 0.3 : 0.14);
  const d = dirTo(m); state.vel.x -= d.dx * (big ? 5 : 2); state.vel.z -= d.dz * (big ? 5 : 2); state.kickP += 0.05;
  say(`${m.name} ${arrow ? 'shoots' : k.poison ? 'bites' : 'strikes'} ${h.name} for ${dmg}.`, '#ff9080');
  if (k.poison && alive(h)) { h.poison = 6; say(`${h.name} is poisoned.`, '#b0e060'); }
  if (!alive(h)) { say(`${h.name} falls.`, '#ff5040'); SFX.fall(); h.recover = 0; }
  events.push({ t: 'hurt', hero: idx, dmg });
}
function onMonsterKilled(m, info) {
  state.kills++; const k = m.k, xp = Math.round(k.xp * tune.xp_scale * (m.boss ? 2 : 1)), gold = Math.round(roll(k.gold) * tune.gold_scale * (m.boss ? 2 : 1));
  for (const h of state.party) if (alive(h)) { h.xp += xp; if (canTrain(h) && !state.readyTold[h.name + h.level]) { state.readyTold[h.name + h.level] = 1; say(`${h.name} is ready to train at the Hall.`, '#ffe070'); } }
  state.gold += gold; state.score = state.kills;
  if (gold) { SFX.coin(); for (let i = 0; i < Math.min(16, 4 + gold / 4); i++) PS.spark.spawn(m.x, m.y + m.h * 0.5, m.z, (vrng() - 0.5) * 6, 3 + vrng() * 5, (vrng() - 0.5) * 6, 0.9, 1, 0.85, 0.2, 14); }
  say(`${m.name} is slain. +${xp} experience${gold ? `, +${gold} gold` : ''}.`, '#fff0b0');
  if (info.hero) setExpr(info.hero, 'glad', 1.2);
  const drop = m.kind === 'ogre' ? ['ogrecleaver', 'plated', 'talisman'][state.kills % 3] : m.boss ? null : m.kind === 'chief' ? ['longsword', 'greataxe', 'studded'][state.kills % 3] : rng() < 0.14 ? ['potion', 'potion', 'longbow', 'flanged', 'ringvigor', 'charmfocus', 'ashstaff'][Math.floor(rng() * 7)] : null;
  if (drop) dropLoot(m.area, m.x, m.z, ITEMS[drop]);
  if (m.boss) say('Grukk is dead. The mine is quiet.', '#ffe070');
  events.push({ t: 'kill', kind: m.kind });
}
function giveItem(item) {
  if (item.kind === 'potion') { state.potions++; say('You take a Healing Draught.', '#fff0b0'); return true; }
  if (state.pack.length >= 24) { say('The pack is full.', '#a8a090'); return false; }
  state.pack.push(item); say(`You take the ${item.name}.`, RARITY[item.rarity || 0][1]); return true;
}
function drinkPotion() {
  if (state.potions <= 0) { say('No draughts remain.', '#a8a090'); SFX.nope(); return; }
  let t = null; for (const h of state.party) if (alive(h) && h.hp < maxHp(h) && (!t || h.hp / maxHp(h) < t.hp / maxHp(t))) t = h;
  if (!t) { say('No one living is hurt.', '#a8a090'); return; }
  state.potions--; t.hp = Math.min(maxHp(t), t.hp + tune.potion_heal); t.heal = 1; t.poison = 0; SFX.heal(); say(`${t.name} drinks a Healing Draught.`, '#b0ffb0');
}

// ---- Town services (the panels in ui.js call these) ---------------------------------------------------
function spend(n) { if (state.gold < n) { say('You have not the gold.', '#a8a090'); SFX.nope(); return false; } state.gold -= n; SFX.coin(); return true; }
function buyItem(id) { const it = ITEMS[id]; if (it.kind !== 'potion' && state.pack.length >= 24) { say('The pack is full.', '#a8a090'); return; } if (spend(it.price)) giveItem(it); }
function sellItem(idx) { const it = state.pack[idx]; if (!it || it.kind === 'quest') return; state.pack.splice(idx, 1); state.gold += Math.floor(it.price * 0.4); SFX.coin(); say(`Sold the ${it.name}.`); }
function equip(idx) {
  const h = state.party[state.sel], it = state.pack[idx]; if (!it) return;
  if (it.kind === 'quest') { say("Edra's Lantern. It burns without oil. Reeve Halvard will want it.", '#ffe070'); return; }
  if (!canUse(h, it)) { say(`${h.name} lacks the skill for the ${it.name}.`, '#a8a090'); SFX.nope(); return; }
  const slot = it.kind, old = h[slot]; h[slot] = it; state.pack.splice(idx, 1); if (old) state.pack.push(old);
  h.hp = Math.min(h.hp, maxHp(h)); h.sp = Math.min(h.sp, maxSp(h)); SFX.ui(); say(`${h.name} takes up the ${it.name}.`);
}
function trainLevel(i) {
  const h = state.party[i]; if (!canTrain(h)) return; if (!spend(tune.train_cost * (h.level + 1))) return;
  h.level++; h.skillPts += 4; h.hp = maxHp(h); h.sp = maxSp(h); SFX.level(); setExpr(h, 'glad', 2); say(`${h.name} reaches level ${h.level}. Four skill points are theirs to spend.`, '#ffe070');
}
function raiseSkill(i, s) { const h = state.party[i], cost = sk(h, s) + 1; if (h.skillPts < cost) { SFX.nope(); return; } h.skillPts -= cost; h.skills[s]++; SFX.ui(); say(`${h.name}'s ${SKILLS[s]} rises to ${h.skills[s]}.`); }
function trainExpert(i, s) { const h = state.party[i]; if (h.expert[s] || sk(h, s) < 3) return; if (!spend(150)) return; h.expert[s] = true; SFX.level(); say(`${h.name} is now an Expert of ${SKILLS[s]}.`, '#ffe070'); }
function buySpell(i, id) { const h = state.party[i], sp = SPELLS[id]; if (h.spells.includes(id) || !sk(h, sp.school)) return; if (!spend(sp.price)) return; h.spells.push(id); if (!h.ready) h.ready = id; h.sp = Math.min(maxSp(h), h.sp + 0); say(`${h.name} learns ${sp.name}.`, '#b0c8ff'); }
function templeHeal() { if (!spend(tune.temple_cost)) return; for (const h of state.party) { h.hp = maxHp(h); h.sp = maxSp(h); h.poison = 0; h.heal = 1; } SFX.heal(); say('The Dawn restores you. Go with its light.', '#b0ffb0'); }

const FOLK = [
  ['The Well-Keeper', ['The water is clean yet. It comes down from the hills above the mine, so I watch it every morning.', 'If the goblins foul the spring, Aldermere has a week. No more.']],
  ['The Stallholder', ['Trade is thin. No ore has come down the road in a month, and the smiths have stopped buying.', 'The Armsmonger across the square still has good steel, if you have the gold for it.']],
  ['The Acolyte', ['The Temple will heal your wounds for a small offering. Should you all fall, the brothers will find you and bring you home.', 'They will keep a share of your gold for the trouble. The Dawn asks it, and it is fair.']],
  ['The Gate Guard', ['Goblins on the north road, in plain daylight. Keep your blades loose.', 'Do not cross the bridge to the west. The ogres there have killed better-armed folk than you.']],
];
function doAct(act) {
  if (act === 'temple' || act === 'hall' || act === 'guild' || act === 'shop') { openPanel({ type: act, tab: 0 }); SFX.door(); return; }
  const talk = (title, lines, then) => openPanel({ type: 'dialog', title, lines, then });
  if (act === 'home') { say('The door is shut. Honest folk are at their work.', '#a8a090'); SFX.nope(); }
  else if (act === 'notice') talk('Notices of the Town', ['BY ORDER OF THE REEVE: the old mine is closed to all but those sworn to retake it.', 'WANTED: wolf pelts. The pack in the north wood has grown bold.', 'The Training Hall will instruct any who have earned it. The Guild of the Art sells its spells to those with the gift.']);
  else if (act === 'signpost') talk('The Signpost', ['NORTH-EAST: the Old Mine.', 'WEST: the River Bridge. Beyond it, no law.', 'SOUTH: Aldermere.']);
  else if (act === 'warning') talk('A Board Nailed to a Post', ['TURN BACK.', 'Ogres hold the far bank. Three men of the watch crossed here in spring. None returned.', 'The way is open. The choice is yours.']);
  else if (act.startsWith('folk:')) { const f = FOLK[+act.slice(5)]; talk(f[0], f[1]); }
  else if (act === 'reeve') {
    if (state.quest === 0) talk('Reeve Halvard', ['You are the ones the council sent for. Good. I will be plain with you.', 'A goblin chief named Grukk has taken the old mine. He holds Edra\'s Lantern, which has lit our miners\' way for two hundred years.', 'Take the north road, then the north-east fork. Kill Grukk. Bring the Lantern home, and Aldermere will pay you five hundred gold.', 'Train at the Hall when you have earned it. You will not win through on courage alone.'], () => { state.quest = 1; say('Quest: retake the old mine and bring back Edra\'s Lantern.', '#ffe070'); });
    else if (state.pack.some(i => i.id === 'lantern')) talk('Reeve Halvard', ['That light. I had not thought to see it again.', 'You have done what the watch could not. The mine is Aldermere\'s once more, and the town will not forget who gave it back.', `Here is the gold that was promised: ${tune.mine_reward} pieces. Spend it well.`], () => { state.pack = state.pack.filter(i => i.id !== 'lantern'); state.gold += tune.mine_reward; state.quest = 3; state.won = true; SFX.level(); state.gained = 'The mine is Aldermere\'s again'; scene = 'results'; });
    else if (state.quest === 3) talk('Reeve Halvard', ['The miners go back down tomorrow. The valley is yours to walk, friends.']);
    else talk('Reeve Halvard', ['The mine lies north-east, where the road ends at the crag. Grukk will be at the bottom of it.', 'Do not come back without the Lantern.']);
  }
  else if (act === 'mineIn') startFade(() => { setArea('mine'); state.area = 'mine'; const p = cellPos(1, 1); state.pos = { x: p.x + 1, z: p.z + 1 }; state.yaw = -Math.PI / 2; state.pitch = 0; state.vel = { x: 0, z: 0 }; say('The old mine. The air is cold and smells of smoke.', '#fff0b0'); SFX.door(); });
  else if (act === 'mineOut') startFade(() => { setArea('valley'); state.area = 'valley'; state.pos = { x: MINE_DOOR.x, z: MINE_DOOR.z + 3 }; state.yaw = Math.PI; state.pitch = 0; state.vel = { x: 0, z: 0 }; say('Daylight.', '#fff0b0'); });
  else if (act.startsWith('chest:')) {
    const id = act.slice(6); if (state.opened[id]) { say('The chest is empty.', '#a8a090'); return; }
    state.opened[id] = true; SFX.item();
    const gold = { camp: 60, mine2: 120, ogre: 400, lantern: 200 }[id]; state.gold += gold; say(`The chest holds ${gold} gold.`, '#fff0b0');
    if (id === 'camp') giveItem(ITEMS.potion); if (id === 'mine2') { giveItem(ITEMS.studded); giveItem(ITEMS.potion); }
    if (id === 'ogre') { giveItem(ITEMS.talisman); giveItem(ITEMS.ogrecleaver); }
    if (id === 'lantern') { giveItem(ITEMS.sunsteel); giveItem(ITEMS.lantern); state.quest = Math.max(state.quest, 2); say('Edra\'s Lantern. Carry it home to Reeve Halvard.', '#ffe070'); for (const h of state.party) setExpr(h, 'glad', 2); }
  }
}
function startFade(then) { state.fade = { t: 0, then, done: false }; }
function partyWipe() {
  const lost = Math.floor(state.gold * tune.wipe_gold_loss); state.gold -= lost; state.wipes++;
  for (const h of state.party) { h.hp = maxHp(h); h.sp = maxSp(h); h.poison = 0; h.recover = 0; h.expr = 'calm'; }
  for (const m of state.monsters) if (!m.dead) { m.awake = false; m.atk = -1; m.mode = 'chase'; m.x = m.homeX; m.z = m.homeZ; m.y = groundH(m.area, m.x, m.z); m.kbx = m.kbz = 0; m.fig.g.position.set(m.x, m.y, m.z); }
  for (const p of state.projectiles) p.mesh.parent && p.mesh.parent.remove(p.mesh); state.projectiles = [];
  setArea('valley'); state.area = 'valley'; state.pos = { x: -22, z: 70 }; state.yaw = 0; state.pitch = 0; state.vel = { x: 0, z: 0 };
  say('You wake in the Temple of the Dawn. The brothers carried you home.', '#fff0b0'); say(lost ? `They kept ${lost} gold for the temple.` : 'They asked nothing, for you had nothing.', '#ff9080');
  events.push({ t: 'wipe' });
}

// ---- One step of play ---------------------------------------------------------------------------------
function updatePlay(dt) {
  const S = state; S.t += dt;
  if (S.fade) { S.fade.t += dt; if (S.fade.t >= 0.45 && !S.fade.done) { S.fade.done = true; S.fade.then(); } S.dark = S.fade.t < 0.45 ? S.fade.t / 0.45 : Math.max(0, 1 - (S.fade.t - 0.45) / 0.5); if (S.fade.t >= 0.95) { S.fade = null; S.dark = 0; } }
  S.shake = Math.max(0, S.shake - dt * 0.45 - S.shake * dt * 5); S.flashAmt = Math.max(0, S.flashAmt - dt * 0.8); S.kickP *= Math.exp(-9 * dt); S.kickY *= Math.exp(-9 * dt);
  for (const s of S.slashes) s.t += dt; S.slashes = S.slashes.filter(s => s.t < 0.22);
  for (const f of S.flashes) { f.t -= dt; if (f.shrink) { f.obj.scale.x = f.obj.scale.z = Math.max(0.01, f.t / 0.45); } if (f.t <= 0) f.obj.parent.remove(f.obj); } S.flashes = S.flashes.filter(f => f.t > 0);
  for (const h of S.party) { h.lunge = Math.max(0, h.lunge - dt * 5); h.hurt = Math.max(0, (h.hurt || 0) - dt * 2.5); h.heal = Math.max(0, (h.heal || 0) - dt * 1.5); if (h.exprT > 0) { h.exprT -= dt; if (h.exprT <= 0) h.expr = 'calm'; } }
  if (S.panel) { updatePanel(dt); return; }
  if (S.fade) return;
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; releasePointer(); return; }
  if (pressed('KeyI') || pressed('KeyC')) { openPanel({ type: 'party' }); return; }
  if (pressed('Tab')) { S.cursor = !S.cursor; if (S.cursor) releasePointer(); }
  processClicks();

  // the party walks: weight in the start and the stop, a stride you can hear
  if (down.has('ArrowLeft')) S.yaw += tune.turn_speed * dt; if (down.has('ArrowRight')) S.yaw -= tune.turn_speed * dt;
  if (down.has('PageUp')) S.pitch = Math.min(1.2, S.pitch + dt); if (down.has('PageDown')) S.pitch = Math.max(-1.2, S.pitch - dt);
  const fwd = (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0) - (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0), strafe = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0);
  const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw), rx = Math.cos(S.yaw), rz = -Math.sin(S.yaw);
  let wx = fx * fwd + rx * strafe, wz = fz * fwd + rz * strafe; const wl = Math.hypot(wx, wz);
  const ups = S.party.filter(alive).length, wade = S.area === 'valley' && !onBridge(S.pos.x, S.pos.z) && terrainH(S.pos.x, S.pos.z) < WATER_Y + 0.3 ? 0.55 : 1;
  const top = tune.walk_speed * (fwd < 0 ? 0.6 : 1) * (ups ? 0.7 + ups * 0.075 : 0) * wade;
  if (wl > 0) { wx /= wl; wz /= wl; S.vel.x += wx * tune.walk_accel * dt; S.vel.z += wz * tune.walk_accel * dt; const v = Math.hypot(S.vel.x, S.vel.z); if (v > top) { S.vel.x *= top / v; S.vel.z *= top / v; } }
  else { const f = Math.exp(-tune.walk_friction * dt); S.vel.x *= f; S.vel.z *= f; }
  const ox = S.pos.x, oz = S.pos.z; moveCircle(S.area, S.pos, S.pos.x + S.vel.x * dt, S.pos.z + S.vel.z * dt, 0.6);
  for (const m of S.monsters) { if (m.dead || m.area !== S.area) continue; const dx = S.pos.x - m.x, dz = S.pos.z - m.z, d = Math.hypot(dx, dz), min = m.r + 0.55; if (d < min && d > 0.01) { const nx = m.x + dx / d * min, nz = m.z + dz / d * min; moveCircle(S.area, S.pos, nx, nz, 0.6); } }
  const moved = Math.hypot(S.pos.x - ox, S.pos.z - oz), sp = moved / dt;
  S.stride += moved; if (S.stride > tune.stride_length) { S.stride -= tune.stride_length; SFX.step(); S.kickP += 0.006; }
  S.bobT = lerp(S.bobT, clamp(sp / tune.walk_speed, 0, 1), Math.min(1, dt * 8));
  S.roll = lerp(S.roll, -strafe * 0.012 * S.bobT, Math.min(1, dt * 6));
  const gy = groundH(S.area, S.pos.x, S.pos.z) + EYE - (wade < 1 ? 0.3 : 0); S.eyeY = lerp(S.eyeY, gy, Math.min(1, dt * 12)); if (Math.abs(S.eyeY - gy) > 3) S.eyeY = gy;
  if (S.area === 'mine') { const ci = Math.floor((S.pos.x - MINE_X) / CELL), cj = Math.floor((S.pos.z - MINE_Z) / CELL); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const c = cellPos(ci + i, cj + j); if (mineSight(S.pos.x, S.pos.z, c.x, c.z)) S.seen[(ci + i) + ',' + (cj + j)] = 1; } }

  // what is before the party
  S.target = pickTarget(); S.prompt = null;
  let bestD = 1e9; for (const s of SPOTS) { if (s.area !== S.area) continue; const d = Math.hypot(s.x - S.pos.x, s.z - S.pos.z); if (d < s.r && d < bestD) { const a = Math.acos(clamp(((s.x - S.pos.x) * fx + (s.z - S.pos.z) * fz) / (d || 1), -1, 1)); if (d < 1 || a < 1.1) { bestD = d; S.prompt = s; } } }
  if (S.prompt && S.prompt.act.startsWith('chest:') && S.opened[S.prompt.act.slice(6)]) S.prompt = null;
  if (S.prompt && pressed('KeyE')) { doAct(S.prompt.act); return; }
  for (const l of S.loot) if (l.area === S.area && Math.hypot(l.x - S.pos.x, l.z - S.pos.z) < 1.9 && giveItem(l.item)) { l.taken = true; l.mesh.parent.remove(l.mesh); SFX.item(); }
  S.loot = S.loot.filter(l => !l.taken);

  // the party acts
  if (ups) {
    if (down.has('Space') || down.has('Mouse0') || pressed('Space') || pressed('Mouse0') || pressed('KeyF')) partyAttack();
    for (let i = 0; i < 4; i++) if (pressed('Digit' + (i + 1))) heroAct(i);
    if (pressed('KeyH')) drinkPotion();
  }
  for (const h of S.party) {
    if (h.recover > 0) h.recover -= dt;
    if (alive(h)) { h.sp = Math.min(maxSp(h), h.sp + tune.sp_regen * dt); if (h.poison > 0) { h.poison -= dt; h.pt = (h.pt || 0) + dt; if (h.pt >= 1) { h.pt = 0; h.hp = Math.max(0, h.hp - 1); h.hurt = 0.5; if (!alive(h)) { say(`${h.name} falls to the poison.`, '#ff5040'); SFX.fall(); } } } if (h.hp < maxHp(h) * 0.3 && h.exprT <= 0) h.expr = 'grim'; else if (h.exprT <= 0) h.expr = 'calm'; }
  }
  if (S.hitstop > 0) S.hitstop -= dt; else { updateMonsters(dt); updateProjectiles(dt); }
  updateEffects(dt, S.t);
  if (!S.party.some(alive) && !S.fade) { say('The party has fallen.', '#ff5040'); startFade(partyWipe); }
}
