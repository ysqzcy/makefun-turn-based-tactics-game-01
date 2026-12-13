// art.js — everything drawn in code: the thornwood board, terrain that
// reads at a glance, and ten unit silhouettes distinct by shape alone.
import { CLASSES } from './data.js';

export const TILE = 66;
export const BOARD = { x: 22, y: 82 };
export const tileCx = (x) => BOARD.x + x * TILE + TILE / 2;
export const tileCy = (y) => BOARD.y + y * TILE + TILE / 2;

// Deterministic per-tile hash so grass and stones never shimmer.
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function drawTerrain(ctx, s, x, y, time) {
  const px = BOARD.x + x * TILE, py = BOARD.y + y * TILE;
  const kind = s.terrain[y][x];
  const checker = (x + y) % 2 === 0;
  // Base meadow
  ctx.fillStyle = checker ? '#4a6b3a' : '#436334';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(255,240,190,0.05)';
  if (hash(x, y, 1) > 0.6) ctx.fillRect(px, py, TILE, TILE / 2);
  // Grass tufts
  ctx.strokeStyle = 'rgba(140,190,100,0.55)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const gx = px + 8 + hash(x, y, i + 2) * (TILE - 16);
    const gy = py + 12 + hash(x, y, i + 9) * (TILE - 18);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
    ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
  }
  if (kind === 'P') {
    ctx.fillStyle = '#8a7a5c'; ctx.fillRect(px, py + 14, TILE, TILE - 28);
    ctx.fillStyle = '#9a8a6c';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 8 + hash(x, y, i + 20) * 50, py + 20 + hash(x, y, i + 30) * 26, 6, 4, 0, 0, 6.29);
      ctx.fill();
    }
  } else if (kind === 'W') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#2e6b8a'); g.addColorStop(1, '#1f4d6b');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,230,255,0.65)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time * 2 + x + i * 2) * 2;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 6) {
        const yy = wy + Math.sin(wx / 9 + time * 3 + i) * 2;
        wx === 0 ? ctx.moveTo(px + wx, yy) : ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  } else if (kind === 'F') {
    drawPine(ctx, px + 20, py + 44, 1.0);
    drawPine(ctx, px + 46, py + 48, 0.85);
    drawPine(ctx, px + 33, py + 34, 0.7);
  } else if (kind === 'H') {
    ctx.fillStyle = '#7a7a52';
    ctx.beginPath(); ctx.ellipse(px + 33, py + 46, 30, 17, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8f8f60';
    ctx.beginPath(); ctx.ellipse(px + 33, py + 40, 23, 13, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a8a878';
    ctx.beginPath(); ctx.ellipse(px + 33, py + 35, 15, 8, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,230,0.8)';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('▲', px + 33, py + 20);
  } else if (kind === 'R') {
    for (const [ox, oy, r] of [[22, 42, 17], [44, 46, 14], [33, 30, 12]]) {
      ctx.fillStyle = '#6b6f78';
      ctx.beginPath(); ctx.ellipse(px + ox, py + oy, r, r * 0.8, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#8a8f99';
      ctx.beginPath(); ctx.ellipse(px + ox - 3, py + oy - 4, r * 0.6, r * 0.42, -0.4, 0, 6.29); ctx.fill();
    }
  } else if (kind === 'B') {
    ctx.fillStyle = '#c9b98a';
    ctx.beginPath(); ctx.ellipse(px + 33, py + 50, 26, 10, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(px + 33, py + 52); ctx.lineTo(px + 33, py + 8); ctx.stroke();
    const wave = Math.sin(time * 3) * 3;
    ctx.fillStyle = '#b83a4a';
    ctx.beginPath();
    ctx.moveTo(px + 33, py + 9);
    ctx.quadraticCurveTo(px + 48, py + 12 + wave, px + 58, py + 17 + wave);
    ctx.quadraticCurveTo(px + 47, py + 22 + wave, px + 33, py + 27);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(px + 42, py + 18 + wave * 0.6, 4, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(16,24,14,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawPine(ctx, cx, baseY, scale) {
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(cx - 2.5 * scale, baseY - 8 * scale, 5 * scale, 9 * scale);
  const layers = [[17, 0], [13, 13], [9, 25]];
  layers.forEach(([w, lift], i) => {
    ctx.fillStyle = ['#24492e', '#2c5a38', '#357047'][i];
    ctx.beginPath();
    ctx.moveTo(cx - w * scale, baseY - lift * scale);
    ctx.lineTo(cx + w * scale, baseY - lift * scale);
    ctx.lineTo(cx, baseY - (lift + 20) * scale);
    ctx.closePath(); ctx.fill();
  });
}

// One unit figure. Heroes face right, raiders face left; class colour,
// weapon and headgear carry the silhouette. `dim` = already acted.
export function drawUnit(ctx, s, u, time) {
  const c = CLASSES[u.cls];
  const bob = Math.sin(time * 3 + u.bobSeed) * 1.6;
  let cx = tileCx(u.px), cy = tileCy(u.py) + 14 + bob;
  if (u.lunge > 0) {
    const t = Math.sin((0.24 - u.lunge) / 0.24 * Math.PI) * 14;
    cx += u.lungeDx * t; cy += u.lungeDy * t;
  }
  const dir = u.side === 'hero' ? 1 : -1;
  const big = u.cls === 'chief' ? 1.28 : u.cls === 'brute' ? 1.14 : u.cls === 'skirm' ? 0.86 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir * big, big);
  if (u.acted && u.side === 'hero' && s.phase === 'player') ctx.globalAlpha = 0.55;
  // Shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 12, 17, 6, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#5eb1ff' : '#ff6a5e';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 12, 17, 6, 0, 0, 6.29); ctx.stroke();
  const flash = u.flash > 0;
  const body = flash ? '#ffffff' : c.color;
  const dark = flash ? '#ffffff' : shade(c.color, -45);
  // Cloak / robe skirt
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-11, 12); ctx.quadraticCurveTo(-13, -8, -6, -16);
  ctx.lineTo(7, -16); ctx.quadraticCurveTo(13, -6, 11, 12);
  ctx.quadraticCurveTo(0, 7, -11, 12); ctx.fill();
  // Torso
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-8, 10); ctx.quadraticCurveTo(-9, -12, 0, -18);
  ctx.quadraticCurveTo(9, -12, 8, 10); ctx.quadraticCurveTo(0, 5, -8, 10); ctx.fill();
  // Belt
  ctx.fillStyle = 'rgba(40,26,16,0.85)'; ctx.fillRect(-8, 2, 16, 4);
  ctx.fillStyle = '#ffd75e'; ctx.fillRect(-2, 2, 4, 4);
  // Head
  ctx.fillStyle = flash ? '#fff' : (u.side === 'foe' ? '#9ab86a' : '#f0c8a0');
  ctx.beginPath(); ctx.arc(1, -25, 8, 0, 6.29); ctx.fill();
  // Eye
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.arc(5, -26, 1.5, 0, 6.29); ctx.fill();
  drawHeadgear(ctx, u, body, dark, flash);
  drawWeapon(ctx, u, body, dark, time);
  ctx.restore();

  // HP bar + badges (unflipped)
  const bx = tileCx(u.px) - 21, by = tileCy(u.py) + 30;
  ctx.fillStyle = 'rgba(10,12,18,0.75)';
  ctx.fillRect(bx - 1, by - 1, 44, 8);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5ed46a' : frac > 0.25 ? '#ffb03a' : '#ff5a4e';
  ctx.fillRect(bx, by, 42 * frac, 6);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(u.hp + '', tileCx(u.px), by + 6);
  if (u.stunned > 0) {
    ctx.fillStyle = '#ffd75e'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('✦ ✦', tileCx(u.px), tileCy(u.py) - 34 + Math.sin(time * 6) * 2);
  }
  if (u.buffAtk > 0) {
    ctx.fillStyle = '#ff8a7a'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('▲ATK', tileCx(u.px), tileCy(u.py) - 34);
  }
}

function drawHeadgear(ctx, u, body, dark, flash) {
  ctx.fillStyle = dark;
  switch (u.cls) {
    case 'knight': // helm + plume
      ctx.beginPath(); ctx.arc(1, -27, 9, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8, -27, 18, 5);
      ctx.fillStyle = flash ? '#fff' : '#b83a4a';
      ctx.beginPath(); ctx.ellipse(-3, -38, 10, 4, -0.5, 0, 6.29); ctx.fill();
      break;
    case 'archer': // hood
      ctx.beginPath(); ctx.arc(0, -26, 10, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -26); ctx.lineTo(-14, -12); ctx.lineTo(-4, -16); ctx.fill();
      break;
    case 'mage': // pointed hat
      ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(12, -30); ctx.lineTo(3, -52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#ffd75e';
      ctx.beginPath(); ctx.arc(3, -52, 3, 0, 6.29); ctx.fill();
      break;
    case 'cleric': // circlet + halo glow
      ctx.strokeStyle = flash ? '#fff' : '#ffd75e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(1, -38, 9, 3.2, 0, 0, 6.29); ctx.stroke();
      break;
    case 'rogue': // deep hood + mask
      ctx.beginPath(); ctx.arc(0, -26, 10.5, Math.PI * 0.85, Math.PI * 2.1); ctx.fill();
      ctx.fillStyle = 'rgba(24,20,36,0.9)'; ctx.fillRect(-3, -24, 12, 6);
      break;
    case 'brute': case 'chief': // horned helm
      ctx.beginPath(); ctx.arc(1, -27, 9.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#e8dcc0'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-7, -31); ctx.quadraticCurveTo(-16, -36, -15, -44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -31); ctx.quadraticCurveTo(17, -36, 16, -44); ctx.stroke();
      if (u.cls === 'chief') {
        ctx.fillStyle = flash ? '#fff' : '#ffd75e';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 6 - 2, -35); ctx.lineTo(i * 6 + 2, -35); ctx.lineTo(i * 6, -43); ctx.fill(); }
      }
      break;
    case 'skirm': // long ears
      ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-19, -38); ctx.lineTo(-7, -22); ctx.fill();
      ctx.beginPath(); ctx.moveTo(7, -31); ctx.lineTo(17, -41); ctx.lineTo(9, -23); ctx.fill();
      break;
    case 'slinger':
      ctx.beginPath(); ctx.arc(1, -28, 9, Math.PI, 0); ctx.fill();
      break;
    case 'shaman': // antler mask
      ctx.strokeStyle = flash ? '#fff' : '#e8dcc0'; ctx.lineWidth = 2.6;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 5, -32); ctx.lineTo(d * 12, -46);
        ctx.moveTo(d * 9, -40); ctx.lineTo(d * 16, -42); ctx.stroke();
      }
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(1, -26, 8.6, Math.PI, 0); ctx.fill();
      break;
  }
}

function drawWeapon(ctx, u, body, dark, time) {
  ctx.lineCap = 'round';
  switch (u.cls) {
    case 'knight': { // shield + sword
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(10, -16); ctx.lineTo(21, -13); ctx.lineTo(20, 4);
      ctx.quadraticCurveTo(15, 11, 10, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(15.5, -5, 3, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-19, -24); ctx.stroke();
      break;
    }
    case 'archer': { // longbow
      ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(13, -12, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.8)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(13 + Math.cos(-1.25) * 17, -12 + Math.sin(-1.25) * 17);
      ctx.lineTo(13 + Math.cos(1.25) * 17, -12 + Math.sin(1.25) * 17); ctx.stroke();
      break;
    }
    case 'mage': case 'shaman': { // staff with glowing orb
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(16, -34); ctx.stroke();
      const glow = 0.65 + Math.sin(time * 4) * 0.35;
      ctx.fillStyle = u.cls === 'mage' ? `rgba(255,140,60,${glow})` : `rgba(90,230,190,${glow})`;
      ctx.beginPath(); ctx.arc(16, -38, 6, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, -38, 2.4, 0, 6.29); ctx.fill();
      break;
    }
    case 'cleric': { // mace
      ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(19, -20); ctx.stroke();
      ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(20, -23, 6, 0, 6.29); ctx.fill();
      break;
    }
    case 'rogue': case 'skirm': { // twin daggers / shiv
      ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(20, -14); ctx.stroke();
      if (u.cls === 'rogue') { ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-19, -11); ctx.stroke(); }
      break;
    }
    case 'brute': case 'chief': { // great axe
      ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(20, -30); ctx.stroke();
      ctx.fillStyle = '#c8cfda';
      ctx.beginPath(); ctx.moveTo(20, -32); ctx.quadraticCurveTo(34, -26, 31, -12);
      ctx.quadraticCurveTo(24, -18, 19, -16); ctx.closePath(); ctx.fill();
      break;
    }
    case 'slinger': { // sling pouch
      ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(11, -10); ctx.quadraticCurveTo(24, -22, 26, -34); ctx.stroke();
      ctx.fillStyle = '#9aa0aa'; ctx.beginPath(); ctx.arc(26, -35, 4, 0, 6.29); ctx.fill();
      break;
    }
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
