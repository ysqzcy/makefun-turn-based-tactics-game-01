// world.js — the campaign state and every rule: movement costs, combat
// forecasts, abilities, enemy AI with telegraphed intent, XP and loot.
import { COLS, ROWS, TERRAIN, CLASSES, HEROES, LEVELS, RELICS } from './data.js';
import { makeRng, clamp, dist } from './random.js';

let nextId = 1;
export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function newCampaign(seed) {
  const s = {
    seed, rng: makeRng(seed), mode: 'title', paused: false, muted: false,
    levelIdx: 0, turn: 1, phase: 'player', units: [], terrain: [],
    selectedId: null, hover: null, cursor: { x: 1, y: 4 },
    reachable: new Map(), abilityMode: false, undo: null,
    log: [], floaters: [], particles: [], projectiles: [],
    anim: null, enemyQueue: [], timer: 0, banner: '', bannerT: 0,
    bonus: { move: 0, hp: 0, atk: 0, def: 0, hit: 0, cd: 0 },
    relics: [], lootChoices: [], heroLevels: {}, heroHp: {},
    stats: { kills: 0, damage: 0, turns: 0, maps: 0 },
    tutorial: 0, time: 0, shake: 0, showHelp: false, intent: new Map(),
    message: '',
  };
  startLevel(s, 0, true);
  return s;
}

function makeUnit(s, side, cls, name, x, y) {
  const c = CLASSES[cls];
  const lvl = side === 'hero' ? (s.heroLevels[name] || 1) : 1 + s.levelIdx;
  const u = {
    id: nextId++, side, cls, name, x, y, px: x, py: y,
    maxHp: c.hp + (side === 'hero' ? s.bonus.hp + (lvl - 1) * 3 : s.levelIdx * 3),
    atk: c.atk + (side === 'hero' ? s.bonus.atk + Math.floor((lvl - 1) / 1) : s.levelIdx),
    def: c.def + (side === 'hero' ? s.bonus.def : 0),
    move: c.move + (side === 'hero' ? s.bonus.move : 0),
    range: [...c.range], hit: c.hit + (side === 'hero' ? s.bonus.hit : 0),
    spd: c.spd, level: lvl, xp: 0, cdLeft: 0, moved: false, acted: false,
    stunned: 0, buffAtk: 0, buffT: 0, flash: 0, lunge: 0, lungeDx: 0, lungeDy: 0,
    bobSeed: s.rng.range(0, 6.28), dead: false,
  };
  u.hp = side === 'hero' && s.heroHp[name] != null
    ? clamp(s.heroHp[name], 1, u.maxHp) : u.maxHp;
  return u;
}

export function startLevel(s, idx, fresh = false) {
  const lv = LEVELS[idx];
  s.levelIdx = idx; s.turn = 1; s.phase = 'player'; s.selectedId = null;
  s.abilityMode = false; s.reachable = new Map(); s.anim = null;
  s.enemyQueue = []; s.floaters = []; s.projectiles = []; s.particles = [];
  s.terrain = lv.terrain.map((row) => row.split(''));
  s.units = [];
  HEROES.forEach((h, i) => {
    const [x, y] = lv.heroes[i];
    s.units.push(makeUnit(s, 'hero', h.cls, h.name, x, y));
  });
  for (const [cls, x, y] of lv.foes) {
    s.units.push(makeUnit(s, 'foe', cls, CLASSES[cls].name, x, y));
  }
  if (fresh) { s.log = []; }
  log(s, lv.name + ' — ' + lv.objective);
  s.banner = lv.name; s.bannerT = 2.4;
  computeIntent(s);
}

export function log(s, text) {
  s.log.unshift(text);
  if (s.log.length > 30) s.log.pop();
}
export const tileAt = (s, x, y) => TERRAIN[s.terrain[y][x]];
export const unitAt = (s, x, y) => s.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const byId = (s, id) => s.units.find((u) => u.id === id) || null;
export const heroes = (s) => s.units.filter((u) => u.side === 'hero' && !u.dead);
export const foes = (s) => s.units.filter((u) => u.side === 'foe' && !u.dead);
export const selected = (s) => byId(s, s.selectedId);

// Dijkstra over terrain costs; occupied tiles block passage for foes,
// allies may be passed through but not stopped on.
export function reachableTiles(s, unit) {
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = tileAt(s, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x, y, cost, path: [...cur.path, [x, y]] };
        best.set(k, node); queue.push(node);
      }
    }
  }
  for (const [k, node] of best) {
    const occ = unitAt(s, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function rangeTiles(s, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = effectiveRange(s, unit, fromX, fromY);
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = dist(fromX, fromY, x, y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}
export function effectiveRange(s, unit, x = unit.x, y = unit.y) {
  let [lo, hi] = unit.range;
  if (hi > 1 && s.terrain[y][x] === 'H') hi += 1; // high ground feeds bows
  return [lo, hi];
}
export function canAttack(s, atk, def, fromX = atk.x, fromY = atk.y) {
  const [lo, hi] = effectiveRange(s, atk, fromX, fromY);
  const d = dist(fromX, fromY, def.x, def.y);
  return d >= lo && d <= hi;
}

// The forecast panel's numbers — also what the AI scores with, so the
// enemy never knows anything the player cannot see.
export function forecast(s, atk, def, fromX = atk.x, fromY = atk.y) {
  const terr = tileAt(s, def.x, def.y);
  const hillBonus = atk.range[1] > 1 && s.terrain[fromY][fromX] === 'H' ? 2 : 0;
  const backstab = atk.cls === 'rogue' && def.side === 'foe' &&
    heroes(s).some((h) => h.id !== atk.id && dist(h.x, h.y, def.x, def.y) === 1);
  const hit = clamp(atk.hit - terr.avoid + (backstab ? 10 : 0), 5, 100);
  const dmg = Math.max(1, atk.atk + atk.buffAtk + hillBonus + (backstab ? 4 : 0) - def.def - terr.def);
  const crit = atk.cls === 'rogue' ? 25 : 10;
  let counter = null;
  if (canAttack(s, def, atk, def.x, def.y)) {
    const t2 = tileAt(s, fromX, fromY);
    counter = {
      hit: clamp(def.hit - t2.avoid, 5, 100),
      dmg: Math.max(1, def.atk + def.buffAtk - atk.def - t2.def),
    };
  }
  return { hit, dmg, crit, counter, backstab, kill: dmg >= def.hp };
}

export function selectUnit(s, unit) {
  s.selectedId = unit ? unit.id : null;
  s.abilityMode = false; s.undo = null;
  s.reachable = unit && !unit.moved && !unit.acted ? reachableTiles(s, unit) : new Map();
  if (unit) s.cursor = { x: unit.x, y: unit.y };
}

function addFloater(s, x, y, text, color, big = false) {
  s.floaters.push({ x, y, text, color, t: 0, big });
}
function burst(s, x, y, color, n = 14, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = s.rng.range(0, 6.28), v = s.rng.range(0.4, speed);
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, t: 0, life: s.rng.range(0.35, 0.8), color, size: s.rng.range(2, 5) });
  }
}

function gainXp(s, unit, amount) {
  if (unit.side !== 'hero' || unit.dead) return;
  unit.xp += amount;
  if (unit.xp >= 30) {
    unit.xp -= 30; unit.level += 1;
    s.heroLevels[unit.name] = unit.level;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6); unit.atk += 1;
    addFloater(s, unit.x, unit.y - 0.6, 'LEVEL UP!', '#ffd75e', true);
    burst(s, unit.x, unit.y, '#ffd75e', 22, 2.6);
    log(s, unit.name + ' reaches level ' + unit.level + ' (+1 ATK, +3 HP).');
  }
}

function hurt(s, target, dmg, source) {
  target.hp -= dmg; target.flash = 0.25;
  burst(s, target.x, target.y, target.side === 'hero' ? '#ff8a7a' : '#ffd75e', 10);
  if (source && source.side === 'hero') s.stats.damage += dmg;
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0; target.dead = true;
    burst(s, target.x, target.y, '#ffffff', 26, 3);
    addFloater(s, target.x, target.y - 0.5, 'DOWN', '#ff5a4e', true);
    log(s, target.name + ' is down!');
    if (target.side === 'foe') { s.stats.kills += 1; if (source) gainXp(s, source, 18); }
    if (s.selectedId === target.id) selectUnit(s, null);
  }
}

function strike(s, atk, def, isCounter = false) {
  const f = forecast(s, atk, def);
  const roll = s.rng.int(1, 100);
  if (roll > f.hit) {
    addFloater(s, def.x, def.y - 0.5, 'MISS', '#c8d2e8');
    log(s, atk.name + ' misses ' + def.name + ' (' + f.hit + '% hit, rolled ' + roll + ').');
    return;
  }
  const crit = s.rng.chance(f.crit / 100);
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  addFloater(s, def.x, def.y - 0.5, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffb03a' : '#ffffff', crit);
  log(s, atk.name + (isCounter ? ' counters ' : ' hits ') + def.name + ' for ' + dmg + (crit ? ' (critical!)' : '') + '.');
  hurt(s, def, dmg, atk);
  if (!isCounter) gainXp(s, atk, 8);
  s.shake = Math.max(s.shake, crit ? 5 : 2);
}

// Attack with animation: melee lunges, ranged looses a projectile, then
// the strike (and any counter) resolves. done() runs when it settles.
export function performAttack(s, atk, def, done) {
  atk.acted = true;
  const ranged = dist(atk.x, atk.y, def.x, def.y) > 1;
  const resolve = () => {
    strike(s, atk, def);
    if (!def.dead && !atk.dead && canAttack(s, def, atk)) {
      s.anim = { kind: 'pause', t: 0, dur: 0.32, then: () => {
        def.lunge = 0.22; def.lungeDx = Math.sign(atk.x - def.x); def.lungeDy = Math.sign(atk.y - def.y);
        strike(s, def, atk, true);
        s.anim = { kind: 'pause', t: 0, dur: 0.3, then: done };
      } };
    } else {
      s.anim = { kind: 'pause', t: 0, dur: 0.34, then: done };
    }
  };
  if (ranged) {
    s.projectiles.push({ x: atk.x, y: atk.y, tx: def.x, ty: def.y, t: 0, dur: 0.34,
      kind: atk.cls === 'mage' || atk.cls === 'shaman' ? 'magic' : 'arrow', then: resolve });
    s.anim = { kind: 'waitProjectile', t: 0, dur: 9 };
  } else {
    atk.lunge = 0.24; atk.lungeDx = Math.sign(def.x - atk.x); atk.lungeDy = Math.sign(def.y - atk.y);
    s.anim = { kind: 'pause', t: 0, dur: 0.2, then: resolve };
  }
  s.sfx = atk.cls === 'mage' || atk.cls === 'shaman' ? 'magic' : ranged ? 'bow' : 'sword';
}

export function performMove(s, unit, node, done) {
  unit.moved = true;
  s.undo = { unitId: unit.id, x: unit.x, y: unit.y };
  const path = node.path;
  s.anim = { kind: 'move', unit, path, seg: 0, t: 0, dur: 0.13, then: () => {
    unit.x = node.x; unit.y = node.y; unit.px = node.x; unit.py = node.y;
    if (done) done();
  } };
  s.sfx = 'move';
}

// Ability targeting tiles for the selected hero.
export function abilityTiles(s, unit) {
  const out = [];
  const push = (x, y) => { if (inBounds(x, y)) out.push({ x, y }); };
  if (unit.cls === 'knight') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const t = unitAt(s, unit.x + dx, unit.y + dy);
      if (t && t.side === 'foe') push(unit.x + dx, unit.y + dy);
    }
  } else if (unit.cls === 'archer' || unit.cls === 'mage') {
    const [lo, hi] = unit.cls === 'archer' ? [2, 4] : [1, 3];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = dist(unit.x, unit.y, x, y);
      if (d >= lo && d <= hi) push(x, y);
    }
  } else if (unit.cls === 'cleric') {
    for (const h of heroes(s)) if (dist(unit.x, unit.y, h.x, h.y) <= 3) push(h.x, h.y);
  } else if (unit.cls === 'rogue') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (dist(unit.x, unit.y, x, y) <= 4 && tileAt(s, x, y).cost < 99 && !unitAt(s, x, y)) push(x, y);
    }
  }
  return out;
}

export function performAbility(s, unit, x, y, done) {
  const cd = Math.max(1, CLASSES[unit.cls].cd - (unit.side === 'hero' ? s.bonus.cd : 0));
  unit.cdLeft = cd; s.abilityMode = false;
  if (unit.cls === 'rogue') {
    burst(s, unit.x, unit.y, '#9a7fd4', 18);
    unit.x = x; unit.y = y; unit.px = x; unit.py = y; unit.moved = true;
    burst(s, x, y, '#c9b3ff', 18);
    addFloater(s, x, y - 0.5, 'SHADOWSTEP', '#c9b3ff');
    log(s, unit.name + ' shadowsteps across the field.');
    s.sfx = 'magic';
    s.anim = { kind: 'pause', t: 0, dur: 0.3, then: done };
    return;
  }
  unit.acted = true;
  if (unit.cls === 'knight') {
    const t = unitAt(s, x, y);
    unit.lunge = 0.24; unit.lungeDx = Math.sign(x - unit.x); unit.lungeDy = Math.sign(y - unit.y);
    s.sfx = 'slam'; s.shake = 6;
    s.anim = { kind: 'pause', t: 0, dur: 0.2, then: () => {
      if (t) {
        addFloater(s, x, y - 0.5, '-6 STUNNED', '#ffd75e', true);
        t.stunned = 1; hurt(s, t, 6, unit); gainXp(s, unit, 10);
        log(s, unit.name + ' shield-slams ' + t.name + ': 6 damage and stunned.');
      }
      s.anim = { kind: 'pause', t: 0, dur: 0.35, then: done };
    } };
  } else if (unit.cls === 'cleric') {
    const t = unitAt(s, x, y);
    s.sfx = 'heal';
    if (t) {
      const healed = Math.min(12, t.maxHp - t.hp);
      t.hp += healed;
      addFloater(s, x, y - 0.5, '+' + healed + ' HP', '#8affa1', true);
      burst(s, x, y, '#8affa1', 18, 1.6);
      log(s, unit.name + ' mends ' + t.name + ' for ' + healed + ' HP.');
      gainXp(s, unit, 10);
    }
    s.anim = { kind: 'pause', t: 0, dur: 0.4, then: done };
  } else { // archer volley / mage nova: 3x3 blast
    const dmg = unit.cls === 'mage' ? 9 : 5;
    s.sfx = unit.cls === 'mage' ? 'magic' : 'bow';
    s.projectiles.push({ x: unit.x, y: unit.y, tx: x, ty: y, t: 0, dur: 0.4,
      kind: unit.cls === 'mage' ? 'magic' : 'volley', then: () => {
        s.shake = unit.cls === 'mage' ? 7 : 3;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          burst(s, x + dx, y + dy, unit.cls === 'mage' ? '#ff9a3a' : '#d8e6ff', 7, 1.8);
          const t = unitAt(s, x + dx, y + dy);
          if (!t || t.id === unit.id) continue;
          if (unit.cls === 'archer' && t.side === 'hero') continue;
          addFloater(s, t.x, t.y - 0.5, '-' + dmg, '#ffb03a', true);
          hurt(s, t, dmg, unit);
        }
        log(s, unit.name + ' unleashes ' + CLASSES[unit.cls].ability + '!');
        gainXp(s, unit, 10);
        s.anim = { kind: 'pause', t: 0, dur: 0.45, then: done };
      } });
    s.anim = { kind: 'waitProjectile', t: 0, dur: 9 };
  }
}

export function checkEnd(s) {
  if (s.mode !== 'play') return true;
  if (foes(s).length === 0) {
    s.stats.maps += 1;
    for (const h of heroes(s)) {
      s.heroHp[h.name] = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.4));
      s.heroLevels[h.name] = h.level;
    }
    for (const h of s.units.filter((u) => u.side === 'hero' && u.dead)) {
      s.heroHp[h.name] = Math.round(CLASSES[h.cls].hp * 0.5);
      log(s, h.name + ' is carried from the field and will fight again.');
    }
    if (s.levelIdx >= LEVELS.length - 1) {
      s.mode = 'victory'; s.sfx = 'victory';
      log(s, 'Brakka falls. The Thornbanner flies again!');
    } else {
      const pool = RELICS.filter((r) => !s.relics.includes(r.id));
      s.lootChoices = [];
      while (s.lootChoices.length < 3 && pool.length) {
        s.lootChoices.push(pool.splice(Math.floor(s.rng.next() * pool.length), 1)[0]);
      }
      s.mode = 'loot'; s.sfx = 'victory';
    }
    return true;
  }
  if (heroes(s).length === 0) {
    s.mode = 'defeat'; s.sfx = 'defeat';
    log(s, 'The party has fallen beneath the thorns.');
    return true;
  }
  return false;
}

export function chooseRelic(s, relic) {
  relic.apply(s);
  s.relics.push(relic.id);
  log(s, 'Relic claimed: ' + relic.name + ' — ' + relic.desc);
  s.mode = 'play';
  startLevel(s, s.levelIdx + 1);
}

// What each foe intends next turn, shown to the player as a warning mark
// and a dashed line: who it can reach and hurt, if anyone.
export function computeIntent(s) {
  s.intent = new Map();
  for (const foe of foes(s)) {
    if (foe.stunned > 0) { s.intent.set(foe.id, { kind: 'stunned' }); continue; }
    if (foe.cls === 'shaman') {
      const hurtAlly = foes(s).filter((f) => f.hp < f.maxHp * 0.6)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurtAlly && foe.cdLeft === 0) { s.intent.set(foe.id, { kind: 'heal', targetId: hurtAlly.id }); continue; }
    }
    const reach = reachableTiles(s, foe);
    let best = null;
    for (const node of reach.values()) {
      for (const h of heroes(s)) {
        if (!canAttack(s, foe, h, node.x, node.y)) continue;
        const f = forecast(s, foe, h, node.x, node.y);
        const score = f.dmg * f.hit / 100 + (f.kill ? 30 : 0);
        if (!best || score > best.score) best = { kind: 'attack', targetId: h.id, score, dmg: f.dmg };
      }
    }
    s.intent.set(foe.id, best || { kind: 'advance' });
  }
}

function enemyAct(s, foe, done) {
  if (foe.dead || checkEnd(s)) { done(); return; }
  if (foe.stunned > 0) {
    foe.stunned -= 1;
    addFloater(s, foe.x, foe.y - 0.5, 'STUNNED', '#ffd75e');
    log(s, foe.name + ' is stunned and loses its turn.');
    s.anim = { kind: 'pause', t: 0, dur: 0.45, then: done };
    return;
  }
  // Shaman mends; Brakka roars.
  if (foe.cls === 'shaman' && foe.cdLeft === 0) {
    const ally = foes(s).filter((f) => f.id !== foe.id && f.hp < f.maxHp * 0.65 && dist(foe.x, foe.y, f.x, f.y) <= 4)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (ally) {
      foe.cdLeft = CLASSES.shaman.cd; foe.acted = true; s.sfx = 'heal';
      const healed = Math.min(10, ally.maxHp - ally.hp);
      ally.hp += healed;
      addFloater(s, ally.x, ally.y - 0.5, '+' + healed + ' HP', '#8affa1', true);
      burst(s, ally.x, ally.y, '#8affa1', 14, 1.5);
      log(s, foe.name + ' mends ' + ally.name + ' for ' + healed + ' HP.');
      s.anim = { kind: 'pause', t: 0, dur: 0.5, then: done };
      return;
    }
  }
  if (foe.cls === 'chief' && foe.cdLeft === 0 && foes(s).length > 1) {
    foe.cdLeft = CLASSES.chief.cd; s.sfx = 'roar'; s.shake = 5;
    for (const f of foes(s)) if (dist(foe.x, foe.y, f.x, f.y) <= 3) { f.buffAtk = 2; f.buffT = 2; }
    addFloater(s, foe.x, foe.y - 0.7, 'WAR ROAR! +2 ATK', '#ff8a7a', true);
    log(s, 'Brakka roars — nearby raiders hit harder!');
    // Roar is free; he still moves and attacks below after a beat.
    s.anim = { kind: 'pause', t: 0, dur: 0.55, then: () => enemyMoveAttack(s, foe, done) };
    return;
  }
  enemyMoveAttack(s, foe, done);
}

function enemyMoveAttack(s, foe, done) {
  const reach = reachableTiles(s, foe);
  let best = null;
  for (const node of reach.values()) {
    const terr = tileAt(s, node.x, node.y);
    for (const h of heroes(s)) {
      if (!canAttack(s, foe, h, node.x, node.y)) continue;
      const f = forecast(s, foe, h, node.x, node.y);
      let score = f.dmg * f.hit / 100 + (f.kill ? 40 : 0) + terr.def * 2 + terr.avoid / 10;
      if (h.cls === 'cleric' || h.cls === 'mage') score += 4; // hunt the soft targets
      if (f.counter) score -= f.counter.dmg * f.counter.hit / 200;
      score += s.rng.range(0, 1.5);
      if (!best || score > best.score) best = { node, target: h, score };
    }
  }
  if (best) {
    const go = () => performAttack(s, foe, best.target, done);
    if (best.node.x === foe.x && best.node.y === foe.y) go();
    else performMove(s, foe, best.node, go);
    return;
  }
  // Nobody in reach: advance on the nearest hero, preferring cover.
  let bestNode = null, bestScore = -1e9;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes(s).map((h) => dist(node.x, node.y, h.x, h.y)));
    const terr = tileAt(s, node.x, node.y);
    const score = -nearest * 10 + terr.def * 2 + terr.avoid / 10 + s.rng.range(0, 1);
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  if (bestNode && (bestNode.x !== foe.x || bestNode.y !== foe.y)) {
    performMove(s, foe, bestNode, () => {
      s.anim = { kind: 'pause', t: 0, dur: 0.25, then: done };
    });
  } else {
    s.anim = { kind: 'pause', t: 0, dur: 0.3, then: done };
  }
}

export function endPlayerTurn(s) {
  if (s.phase !== 'player' || s.anim) return;
  selectUnit(s, null);
  s.phase = 'enemy';
  s.banner = 'Raiders\u2019 turn'; s.bannerT = 1.1;
  s.enemyQueue = foes(s).sort((a, b) => b.spd - a.spd).map((f) => f.id);
  s.timer = 0.55;
  log(s, '— Raiders\u2019 turn ' + s.turn + ' —');
}

function beginPlayerTurn(s) {
  s.turn += 1; s.stats.turns += 1; s.phase = 'player';
  s.banner = 'Your turn — ' + s.turn; s.bannerT = 1.1;
  for (const u of s.units) {
    u.moved = false; u.acted = false;
    if (u.cdLeft > 0) u.cdLeft -= 1;
    if (u.buffT > 0 && --u.buffT === 0) u.buffAtk = 0;
    if (!u.dead && s.terrain[u.y][u.x] === 'B' && u.hp < u.maxHp) {
      const healed = Math.min(3, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(s, u.x, u.y - 0.5, '+' + healed + ' shrine', '#8affa1');
    }
  }
  computeIntent(s);
  const first = heroes(s).find((h) => !h.acted);
  if (first) selectUnit(s, first);
  if (s.tutorial < 3) s.tutorial += 1;
}

// Advance animations, projectiles, floaters and the enemy phase.
export function update(s, dt) {
  s.time += dt;
  if (s.bannerT > 0) s.bannerT -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 18);
  for (const u of s.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
  }
  s.floaters = s.floaters.filter((f) => (f.t += dt) < 1.25);
  s.particles = s.particles.filter((p) => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.5 * dt;
    return p.t < p.life;
  });
  for (const p of [...s.projectiles]) {
    p.t += dt;
    if (p.t >= p.dur) {
      s.projectiles.splice(s.projectiles.indexOf(p), 1);
      if (s.anim && s.anim.kind === 'waitProjectile') s.anim = null;
      if (p.then) p.then();
    }
  }
  if (s.anim) {
    const a = s.anim;
    a.t += dt;
    if (a.kind === 'move') {
      const from = a.path[a.seg], to = a.path[a.seg + 1];
      if (!to) { s.anim = null; if (a.then) a.then(); }
      else {
        const t = Math.min(1, a.t / a.dur);
        a.unit.px = from[0] + (to[0] - from[0]) * t;
        a.unit.py = from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.12;
        if (t >= 1) { a.seg += 1; a.t = 0; a.unit.px = to[0]; a.unit.py = to[1]; }
      }
    } else if (a.kind === 'pause' && a.t >= a.dur) {
      s.anim = null;
      if (a.then) a.then();
    }
    return;
  }
  if (s.mode === 'play' && s.phase === 'enemy') {
    s.timer -= dt;
    if (s.timer <= 0) {
      const id = s.enemyQueue.shift();
      if (id == null) {
        if (!checkEnd(s)) beginPlayerTurn(s);
      } else {
        const foe = byId(s, id);
        if (foe && !foe.dead) enemyAct(s, foe, () => { s.timer = 0.22; if (!checkEnd(s)) computeIntent(s); });
        else s.timer = 0.05;
      }
    }
  }
}

// After a hero finishes acting: auto-advance to the next ready hero,
// or offer End Turn when everyone is spent.
export function afterHeroAction(s) {
  if (checkEnd(s)) return;
  computeIntent(s);
  const next = heroes(s).find((h) => !h.acted);
  if (next) selectUnit(s, next);
  else selectUnit(s, null);
}
