// render.js — the whole frame: board, highlights that never hide it,
// forecast panel, turn order, log, and every overlay screen.
import { COLS, ROWS, CLASSES, LEVELS, TERRAIN } from './data.js';
import { BOARD, TILE, tileCx, tileCy, drawTerrain, drawUnit, shade } from './art.js';
import { selected, unitAt, heroes, foes, forecast, canAttack, abilityTiles, key } from './world.js';

export const W = 1280, H = 720;
const SIDE_X = 838, SIDE_W = 420;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(20,24,36,0.92)') {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,94,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, str, x, y, size = 16, color = '#eef2fa', align = 'left', bold = false, font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = (bold ? 'bold ' : '') + size + 'px ' + font;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size = 15, color = '#c8d2e8', lh = 20) {
  ctx.font = size + 'px system-ui, sans-serif';
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color); line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
  return yy + lh;
}

export function render(ctx, s) {
  s.buttons = [];
  // Backdrop: dusk gradient + distant thorn silhouettes
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#232a42'); g.addColorStop(0.55, '#1a2032'); g.addColorStop(1, '#12161f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,180,90,0.10)';
  ctx.beginPath(); ctx.arc(1180, 60, 130, 0, 6.29); ctx.fill();

  drawTopBar(ctx, s);
  ctx.save();
  if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  drawBoard(ctx, s);
  ctx.restore();
  drawSidebar(ctx, s);
  if (s.bannerT > 0 && s.mode === 'play') drawBanner(ctx, s);
  if (s.mode === 'title') drawTitle(ctx, s);
  if (s.mode === 'loot') drawLoot(ctx, s);
  if (s.mode === 'victory' || s.mode === 'defeat') drawEnd(ctx, s);
  if (s.paused && s.mode === 'play') drawPaused(ctx, s);
  if (s.showHelp) drawHelp(ctx, s);
}

function drawTopBar(ctx, s) {
  panel(ctx, 16, 12, W - 32, 56, 'rgba(18,22,34,0.94)');
  text(ctx, '⚔ THORNBANNER TACTICS', 34, 48, 24, '#ffd75e', 'left', true, 'Georgia, serif');
  const lv = LEVELS[s.levelIdx];
  text(ctx, lv.name, 430, 38, 17, '#eef2fa', 'left', true);
  text(ctx, 'Turn ' + s.turn + '  ·  ' + (s.phase === 'player' ? 'YOUR MOVE' : 'RAIDERS MOVING…') +
    '  ·  Heroes ' + heroes(s).length + '  vs  Raiders ' + foes(s).length,
    430, 59, 14, s.phase === 'player' ? '#8affa1' : '#ff9a8a');
  text(ctx, 'Seed ' + s.seed + (s.muted ? '  ·  muted (M)' : ''), W - 34, 48, 14, '#8a94ad', 'right');
}

function drawBoard(ctx, s) {
  // Frame
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = '#2c2418'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,94,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, s, x, y, s.time);

  const sel = selected(s);
  // Reachable tiles
  if (sel && s.phase === 'player' && !s.abilityMode) {
    for (const node of s.reachable.values()) {
      const px = BOARD.x + node.x * TILE, py = BOARD.y + node.y * TILE;
      ctx.fillStyle = 'rgba(80,160,255,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(140,200,255,0.75)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    // Path preview to hovered reachable tile
    if (s.hover && s.reachable.has(key(s.hover.x, s.hover.y))) {
      const path = s.reachable.get(key(s.hover.x, s.hover.y)).path;
      ctx.fillStyle = '#ffffff';
      for (const [x, y] of path.slice(1)) {
        ctx.beginPath(); ctx.arc(tileCx(x), tileCy(y), 5, 0, 6.29); ctx.fill();
      }
    }
    // Attackable foes from current position
    if (!sel.acted) {
      for (const f of foes(s)) {
        if (!canAttack(s, sel, f)) continue;
        const px = BOARD.x + f.x * TILE, py = BOARD.y + f.y * TILE;
        ctx.fillStyle = 'rgba(255,70,55,0.34)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#ff6a5e'; ctx.lineWidth = 2.4;
        ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
        text(ctx, '⚔', tileCx(f.x), py + 20, 18, '#fff', 'center', true);
      }
    }
  }
  // Ability targeting
  if (sel && s.abilityMode) {
    for (const t of abilityTiles(s, sel)) {
      const px = BOARD.x + t.x * TILE, py = BOARD.y + t.y * TILE;
      ctx.fillStyle = 'rgba(190,120,255,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#c98aff'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    if (s.hover && (sel.cls === 'archer' || sel.cls === 'mage')) {
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
      ctx.strokeRect(BOARD.x + (s.hover.x - 1) * TILE + 3, BOARD.y + (s.hover.y - 1) * TILE + 3, TILE * 3 - 6, TILE * 3 - 6);
    }
  }
  // Enemy intent: warning mark; dashed line to its target on hover
  for (const f of foes(s)) {
    const intent = s.intent.get(f.id);
    if (!intent || s.phase !== 'player') continue;
    if (intent.kind === 'attack') {
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath(); ctx.arc(tileCx(f.x) + 24, tileCy(f.y) - 26, 10, 0, 6.29); ctx.fill();
      text(ctx, '!', tileCx(f.x) + 24, tileCy(f.y) - 21, 14, '#fff', 'center', true);
      if (s.hover && s.hover.x === f.x && s.hover.y === f.y) {
        const t = s.units.find((u) => u.id === intent.targetId);
        if (t) {
          ctx.strokeStyle = 'rgba(255,90,78,0.9)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 6]);
          ctx.beginPath(); ctx.moveTo(tileCx(f.x), tileCy(f.y)); ctx.lineTo(tileCx(t.x), tileCy(t.y)); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    } else if (intent.kind === 'heal') {
      text(ctx, '✚', tileCx(f.x) + 24, tileCy(f.y) - 18, 16, '#8affa1', 'center', true);
    }
  }
  // Units sorted by row for overlap sanity
  const sorted = [...s.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, s, u, s.time);
  // Selected ring + cursor
  if (sel && !sel.dead) {
    const pulse = 1 + Math.sin(s.time * 5) * 0.08;
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(tileCx(sel.px), tileCy(sel.py) + 14, 26 * pulse, 11 * pulse, 0, 0, 6.29); ctx.stroke();
    text(ctx, '▼', tileCx(sel.px), tileCy(sel.py) - 52 + Math.sin(s.time * 5) * 3, 18, '#ffd75e', 'center', true);
  }
  if (s.hover && s.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
    ctx.strokeRect(BOARD.x + s.hover.x * TILE + 1, BOARD.y + s.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }
  // Projectiles
  for (const p of s.projectiles) {
    const t = Math.min(1, p.t / p.dur);
    const x = tileCx(p.x + (p.tx - p.x) * t);
    const y = tileCy(p.y + (p.ty - p.y) * t) - Math.sin(t * Math.PI) * 46 - 14;
    if (p.kind === 'magic') {
      ctx.fillStyle = 'rgba(255,150,60,0.9)';
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.29); ctx.fill();
    } else if (p.kind === 'volley') {
      ctx.strokeStyle = '#eef2fa'; ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 16 - 8, y - 14); ctx.lineTo(x + i * 16 + 6, y + 8); ctx.stroke();
      }
    } else {
      const ang = Math.atan2(tileCy(p.ty) - tileCy(p.y), tileCx(p.tx) - tileCx(p.x));
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(5, -4); ctx.lineTo(5, 4); ctx.fill();
      ctx.restore();
    }
  }
  // Particles + floaters
  for (const p of s.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(tileCx(p.x), tileCy(p.y) - 8, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    const yy = tileCy(f.y) - 30 - f.t * 42;
    ctx.globalAlpha = Math.min(1, (1.25 - f.t) * 2.4);
    ctx.font = 'bold ' + (f.big ? 24 : 19) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(10,12,18,0.9)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, tileCx(f.x), yy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, tileCx(f.x), yy);
  }
  ctx.globalAlpha = 1;
}

function button(ctx, s, id, x, y, w, h, label, enabled = true, accent = false) {
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = !enabled ? 'rgba(60,66,84,0.55)' : accent ? '#b83a4a' : 'rgba(52,62,88,0.95)';
  ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,215,94,0.55)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, 16, enabled ? '#ffffff' : '#8a94ad', 'center', true);
  if (enabled) s.buttons.push({ id, x, y, w, h });
}

function unitCard(ctx, s, u, x, y, w) {
  const c = CLASSES[u.cls];
  panel(ctx, x, y, w, 132, u.side === 'hero' ? 'rgba(24,34,52,0.95)' : 'rgba(52,26,26,0.95)');
  ctx.fillStyle = c.color;
  ctx.beginPath(); ctx.arc(x + 34, y + 36, 22, 0, 6.29); ctx.fill();
  text(ctx, c.glyph, x + 34, y + 44, 24, '#141824', 'center', true, 'Georgia, serif');
  text(ctx, u.name, x + 66, y + 34, 21, '#ffffff', 'left', true);
  text(ctx, c.name + ' · Lv ' + u.level + ' · ' + c.weapon, x + 66, y + 56, 14, '#aeb9d4');
  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 66, y + 64, w - 84, 13);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5ed46a' : frac > 0.25 ? '#ffb03a' : '#ff5a4e';
  ctx.fillRect(x + 66, y + 64, (w - 84) * frac, 13);
  text(ctx, u.hp + ' / ' + u.maxHp + ' HP', x + 66 + (w - 84) / 2, y + 75, 12, '#fff', 'center', true);
  const range = u.range[0] === u.range[1] ? u.range[0] : u.range[0] + '–' + u.range[1];
  text(ctx, 'ATK ' + (u.atk + u.buffAtk) + '   DEF ' + u.def + '   MOVE ' + u.move +
    '   RANGE ' + range + '   HIT ' + u.hit + '%', x + 18, y + 102, 16, '#eef2fa', 'left', true);
  const cd = u.side !== 'hero' ? '' : u.cdLeft > 0 ? ' (ready in ' + u.cdLeft + ')' : ' (ready — Q)';
  const desc = c.abilityDesc.split('.')[0] + '.';
  text(ctx, '✦ ' + c.ability + cd, x + 18, y + 122, 14.5, u.cdLeft > 0 ? '#8a94ad' : '#ffd75e', 'left', true);
  text(ctx, desc, x + 18 + ctx.measureText('✦ ' + c.ability + cd + '  ').width, y + 122, 13, '#aeb9d4');
}

function drawSidebar(ctx, s) {
  const x = SIDE_X;
  // Turn order strip
  panel(ctx, x, 82, SIDE_W, 64);
  text(ctx, 'TURN ORDER', x + 16, 106, 13, '#8a94ad', 'left', true);
  const order = [...s.units].filter((u) => !u.dead).sort((a, b) => b.spd - a.spd);
  order.forEach((u, i) => {
    const cx = x + 34 + i * 35, cy = 128;
    ctx.fillStyle = CLASSES[u.cls].color;
    ctx.globalAlpha = u.side === 'hero' && u.acted && s.phase === 'player' ? 0.35 : 1;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 6.29); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#5eb1ff' : '#ff6a5e'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, cx, cy + 5, 14, '#141824', 'center', true);
    ctx.globalAlpha = 1;
  });

  const sel = selected(s);
  const hoverUnit = s.hover ? unitAt(s, s.hover.x, s.hover.y) : null;
  const cardUnit = (hoverUnit && hoverUnit !== sel) ? hoverUnit : sel;
  let y = 158;
  if (cardUnit) { unitCard(ctx, s, cardUnit, x, y, SIDE_W); y += 144; }
  else {
    panel(ctx, x, y, SIDE_W, 92);
    text(ctx, s.phase === 'player' ? 'Select a hero (click or 1–5)' : 'Raiders are moving…', x + 18, y + 38, 19, '#fff', 'left', true);
    wrap(ctx, LEVELS[s.levelIdx].objective, x + 18, y + 64, SIDE_W - 36, 14.5, '#aeb9d4', 19);
    y += 104;
  }

  // Forecast / terrain / intent readout
  panel(ctx, x, y, SIDE_W, 108, 'rgba(16,20,32,0.94)');
  let fy = y + 28;
  const foeHover = hoverUnit && hoverUnit.side === 'foe' ? hoverUnit : null;
  if (sel && foeHover && s.phase === 'player' && !sel.acted && canAttack(s, sel, foeHover)) {
    const f = forecast(s, sel, foeHover);
    text(ctx, '⚔ FORECAST — ' + sel.name + ' → ' + foeHover.name, x + 16, fy, 16, '#ffd75e', 'left', true); fy += 26;
    text(ctx, f.hit + '% hit · ' + f.dmg + ' damage · ' + f.crit + '% crit' +
      (f.backstab ? ' · BACKSTAB!' : '') + (f.kill ? ' · LETHAL' : ''), x + 16, fy, 17, '#ffffff', 'left', true); fy += 24;
    text(ctx, f.counter
      ? 'Counter: ' + f.counter.hit + '% for ' + f.counter.dmg + ' damage back.'
      : 'No counterattack — out of their reach.', x + 16, fy, 15, f.counter ? '#ff9a8a' : '#8affa1'); fy += 22;
    text(ctx, 'Click the raider to strike.', x + 16, fy, 14, '#8a94ad');
  } else if (s.abilityMode && sel) {
    text(ctx, '✦ ' + CLASSES[sel.cls].ability, x + 16, fy, 17, '#c98aff', 'left', true); fy += 26;
    fy = wrap(ctx, CLASSES[sel.cls].abilityDesc + ' Click a violet tile. Esc cancels.', x + 16, fy, SIDE_W - 32, 15, '#eef2fa', 21);
  } else if (foeHover) {
    const intent = s.intent.get(foeHover.id);
    text(ctx, '⚠ ' + foeHover.name, x + 16, fy, 17, '#ff9a8a', 'left', true); fy += 26;
    const msg = !intent ? '' :
      intent.kind === 'attack' ? 'Intends to strike ' + (s.units.find((u) => u.id === intent.targetId)?.name || 'a hero') + ' for ~' + intent.dmg + '. Move them or kill it first.'
      : intent.kind === 'heal' ? 'Intends to mend a wounded raider. Focus it down.'
      : intent.kind === 'stunned' ? 'Stunned — it will lose its next turn.'
      : 'Too far to strike anyone next turn; it will advance.';
    fy = wrap(ctx, msg, x + 16, fy, SIDE_W - 32, 15, '#eef2fa', 21);
  } else if (s.hover) {
    const t = TERRAIN[s.terrain[s.hover.y][s.hover.x]];
    text(ctx, t.name, x + 16, fy, 17, '#8affa1', 'left', true); fy += 26;
    fy = wrap(ctx, t.desc, x + 16, fy, SIDE_W - 32, 15, '#eef2fa', 21);
    if (sel && s.reachable.has(key(s.hover.x, s.hover.y))) {
      text(ctx, 'Click to move ' + sel.name + ' here.', x + 16, fy + 2, 14, '#8a94ad');
    }
  } else {
    text(ctx, 'How a turn works', x + 16, fy, 17, '#ffd75e', 'left', true); fy += 26;
    fy = wrap(ctx, 'Blue tiles: move. Red raiders: attack. Violet: ability (Q). Forest and hills protect; red ! marks who a raider will strike.', x + 16, fy, SIDE_W - 32, 15, '#eef2fa', 21);
  }
  y += 120;

  // Action buttons
  const canAct = s.mode === 'play' && s.phase === 'player' && !s.anim && !s.paused;
  const bw = (SIDE_W - 12) / 2;
  button(ctx, s, 'ability', x, y, bw, 46,
    sel ? '✦ Ability (Q)' : '✦ Ability', canAct && !!sel && !sel.acted && sel.cdLeft === 0);
  button(ctx, s, 'wait', x + bw + 12, y, bw, 46, 'Wait (W)', canAct && !!sel && !sel.acted);
  y += 56;
  button(ctx, s, 'undo', x, y, bw, 42, '↩ Undo move (U)', canAct && !!s.undo && !!sel && !sel.acted);
  button(ctx, s, 'help', x + bw + 12, y, bw, 42, 'Help (H)', true);
  y += 52;
  const allDone = heroes(s).every((h) => h.acted);
  button(ctx, s, 'endturn', x, y, SIDE_W, 52,
    allDone ? '▶ END TURN — all heroes spent (Space)' : '▶ End turn (Space)',
    canAct, allDone);
  y += 64;

  // Battle log
  panel(ctx, x, y, SIDE_W, H - y - 16, 'rgba(14,17,28,0.92)');
  text(ctx, 'BATTLE LOG', x + 16, y + 24, 13, '#8a94ad', 'left', true);
  s.log.slice(0, 5).forEach((line, i) => {
    ctx.font = '13.5px system-ui, sans-serif';
    let str = line;
    while (ctx.measureText(str).width > SIDE_W - 32 && str.length > 4) str = str.slice(0, -2);
    text(ctx, str, x + 16, y + 48 + i * 20, 13.5, i === 0 ? '#eef2fa' : '#8a94ad');
  });
  // Tutorial ribbon on the board's bottom edge
  if (s.mode === 'play' && s.tutorial < 3 && s.turn === 1 && s.levelIdx === 0) {
    const tips = [
      '1 · Click a hero, then a blue tile to move. Wren (archer) loves the hill.',
      '2 · Red-outlined raiders can be attacked — check the forecast first!',
      '3 · Press Q for abilities. Fen backstabs foes your allies engage.',
    ];
    panel(ctx, BOARD.x, H - 44, COLS * TILE, 34, 'rgba(16,20,32,0.92)');
    text(ctx, tips[s.tutorial] || tips[0], BOARD.x + 16, H - 22, 15.5, '#ffd75e', 'left', true);
  }
}

function drawBanner(ctx, s) {
  const a = Math.min(1, s.bannerT * 1.6);
  ctx.globalAlpha = a;
  panel(ctx, W / 2 - 300, 300, 600, 84, 'rgba(14,17,28,0.88)');
  text(ctx, s.banner, W / 2, 354, 36, '#ffd75e', 'center', true, 'Georgia, serif');
  ctx.globalAlpha = 1;
}

function dim(ctx) { ctx.fillStyle = 'rgba(8,10,16,0.62)'; ctx.fillRect(0, 0, W, H); }

function drawTitle(ctx, s) {
  dim(ctx);
  panel(ctx, 290, 96, 700, 528, 'rgba(16,20,34,0.96)');
  text(ctx, 'THORNBANNER', W / 2, 196, 64, '#ffd75e', 'center', true, 'Georgia, serif');
  text(ctx, 'T A C T I C S', W / 2, 240, 30, '#eef2fa', 'center', true, 'Georgia, serif');
  wrap(ctx, 'Raiders have seized the banner shrines of the thornwood. Command five heroes — knight, archer, ember mage, cleric and rogue — across three maps. Terrain is a weapon, every raider telegraphs its intent, and no forecast ever lies.',
    360, 292, 560, 17, '#c8d2e8', 24);
  const lines = [
    'Click hero → blue tile moves · red raider attacks · Q ability',
    'Forest −20% to be hit · hills extend bows · shrine mends',
    'Tab next hero · Space end turn · H help · M mute · R restart',
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 392 + i * 28, 16, '#8affa1', 'center'));
  button(ctx, s, 'start', W / 2 - 170, 492, 340, 62, '▶  BEGIN THE CAMPAIGN', true, true);
  text(ctx, 'Seed ' + s.seed + ' — add ?seed=N to replay the same campaign', W / 2, 592, 14, '#8a94ad', 'center');
}

function drawLoot(ctx, s) {
  dim(ctx);
  panel(ctx, 190, 150, 900, 420, 'rgba(16,20,34,0.96)');
  text(ctx, 'MAP CLEARED!', W / 2, 222, 42, '#ffd75e', 'center', true, 'Georgia, serif');
  text(ctx, 'The party mends (+40% HP). Choose one relic for the road ahead:', W / 2, 262, 18, '#c8d2e8', 'center');
  s.lootChoices.forEach((r, i) => {
    const x = 240 + i * 280, y = 300;
    panel(ctx, x, y, 250, 190, 'rgba(32,40,62,0.97)');
    text(ctx, '✦', x + 125, y + 58, 40, '#ffd75e', 'center', true);
    text(ctx, r.name, x + 125, y + 98, 20, '#ffffff', 'center', true);
    wrap(ctx, r.desc, x + 22, y + 128, 206, 15.5, '#c8d2e8', 21);
    text(ctx, 'Press ' + (i + 1), x + 125, y + 172, 14, '#8a94ad', 'center');
    s.buttons.push({ id: 'relic' + i, x, y, w: 250, h: 190 });
  });
}

function drawEnd(ctx, s) {
  dim(ctx);
  panel(ctx, 330, 140, 620, 440, 'rgba(16,20,34,0.96)');
  const win = s.mode === 'victory';
  text(ctx, win ? 'THE BANNER FLIES!' : 'THE THORNS PREVAIL', W / 2, 232, 40,
    win ? '#ffd75e' : '#ff8a7a', 'center', true, 'Georgia, serif');
  wrap(ctx, win
    ? 'Brakka is broken, the shrines are lit again, and five heroes walk out of the thornwood into legend.'
    : 'The party has fallen. The raiders keep the shrines — this time. Study their intent marks and try again.',
    400, 282, 480, 17, '#c8d2e8', 24);
  const rows = [
    ['Maps cleared', s.stats.maps + ' / 3'],
    ['Raiders defeated', s.stats.kills],
    ['Damage dealt', s.stats.damage],
    ['Turns taken', s.stats.turns + s.turn],
    ['Relics claimed', s.relics.length],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 470, 386 + i * 30, 17, '#aeb9d4');
    text(ctx, '' + v, 810, 386 + i * 30, 17, '#ffffff', 'right', true);
  });
  button(ctx, s, 'restart', W / 2 - 170, 548 - 40, 340, 56, '↻  PLAY AGAIN (R)', true, true);
}

function drawPaused(ctx, s) {
  dim(ctx);
  panel(ctx, 440, 250, 400, 220, 'rgba(16,20,34,0.96)');
  text(ctx, 'PAUSED', W / 2, 330, 40, '#ffd75e', 'center', true, 'Georgia, serif');
  button(ctx, s, 'resume', W / 2 - 140, 364, 280, 52, '▶ Resume (Esc)', true, true);
}

function drawHelp(ctx, s) {
  dim(ctx);
  panel(ctx, 240, 70, 800, 580, 'rgba(16,20,34,0.97)');
  text(ctx, 'HOW TO COMMAND', W / 2, 130, 34, '#ffd75e', 'center', true, 'Georgia, serif');
  const lines = [
    ['Move', 'Click a hero, then a blue tile. Forest and hills cost 2. U undoes a move.'],
    ['Attack', 'Click a red-outlined raider. The forecast shows hit %, damage, crit and counter.'],
    ['Ability (Q)', 'Shield Slam stuns · Volley rains 3×3 · Ember Nova blasts (friendly fire!) · Mend heals · Shadowstep teleports.'],
    ['Terrain', 'Thornwood: +1 DEF, attackers −20% hit. Hill: +1 DEF, bows +1 range/+2 dmg. Shrine: +2 DEF, heals 3/turn. River and boulders block.'],
    ['Intent', 'A red ! means that raider can strike next turn — hover it to see who. A green ✚ means it will heal.'],
    ['Combos', 'Fen backstabs (+4 dmg) foes an ally stands beside. Stun Brakka before his roar. Keep Odile behind Branna.'],
    ['Keys', '1–5 select · Tab next · Arrows/WASD cursor, Enter confirm · W wait · Space end turn · Esc pause · M mute · R restart.'],
    ['Campaign', 'Three maps. Heroes level up, mend 40% between maps, and claim a relic after each. Fallen heroes return at half HP.'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, 300, 182 + i * 54, 17, '#8affa1', 'left', true);
    wrap(ctx, v, 430, 182 + i * 54, 540, 15.5, '#eef2fa', 21);
  });
  button(ctx, s, 'closehelp', W / 2 - 130, 592, 260, 46, 'Close (H)', true, true);
}
