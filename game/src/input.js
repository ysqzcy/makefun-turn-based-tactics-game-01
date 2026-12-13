// input.js — mouse and keyboard orders: select, move, attack, ability,
// wait, undo, end turn. Every order goes through world.js rules.
import { BOARD, TILE } from './art.js';
import {
  selected, unitAt, heroes, canAttack, abilityTiles, performMove,
  performAttack, performAbility, afterHeroAction, selectUnit,
  endPlayerTurn, chooseRelic, key, log,
} from './world.js';
import { playSfx } from './audio.js';

export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD.x) / TILE);
  const y = Math.floor((py - BOARD.y) / TILE);
  return x >= 0 && y >= 0 && x < 12 && y < 9 ? { x, y } : null;
}

export function clickTile(s, x, y) {
  if (s.mode !== 'play' || s.phase !== 'player' || s.anim || s.paused) return;
  const sel = selected(s);
  const target = unitAt(s, x, y);
  s.cursor = { x, y };

  if (s.abilityMode && sel) {
    if (abilityTiles(s, sel).some((t) => t.x === x && t.y === y)) {
      performAbility(s, sel, x, y, () => {
        if (sel.cls === 'rogue' && !sel.acted) { selectUnit(s, sel); s.reachable = new Map(); }
        else afterHeroAction(s);
      });
    } else {
      s.abilityMode = false;
      playSfx('click');
    }
    return;
  }
  if (sel && target && target.side === 'foe' && !sel.acted && canAttack(s, sel, target)) {
    if (s.tutorial === 1) s.tutorial = 2;
    performAttack(s, sel, target, () => afterHeroAction(s));
    return;
  }
  if (target && target.side === 'hero') {
    selectUnit(s, target);
    playSfx('select');
    return;
  }
  if (sel && !sel.moved && !sel.acted && s.reachable.has(key(x, y)) && (x !== sel.x || y !== sel.y)) {
    const node = s.reachable.get(key(x, y));
    if (s.tutorial === 0) s.tutorial = 1;
    performMove(s, sel, node, () => {
      s.reachable = new Map();
      log(s, sel.name + ' moves. ' + (heroes(s).length ? 'Attack, use an ability, or Wait (W).' : ''));
    });
    return;
  }
  if (sel && x === sel.x && y === sel.y && !sel.acted) {
    // Clicking the selected hero again = Wait.
    sel.acted = true; sel.moved = true;
    playSfx('click');
    afterHeroAction(s);
  }
}

export function pressButton(s, id, restart) {
  const sel = selected(s);
  switch (id) {
    case 'start': s.mode = 'play'; s.bannerT = 2.4; playSfx('turn'); break;
    case 'restart': restart(); break;
    case 'resume': s.paused = false; break;
    case 'help': s.showHelp = true; playSfx('click'); break;
    case 'closehelp': s.showHelp = false; playSfx('click'); break;
    case 'ability':
      if (sel && !sel.acted && sel.cdLeft === 0) { s.abilityMode = !s.abilityMode; playSfx('select'); }
      break;
    case 'wait':
      if (sel && !sel.acted) { sel.acted = true; sel.moved = true; playSfx('click'); afterHeroAction(s); }
      break;
    case 'undo':
      if (s.undo && sel && !sel.acted) {
        sel.x = s.undo.x; sel.y = s.undo.y; sel.px = sel.x; sel.py = sel.y;
        sel.moved = false; s.undo = null;
        selectUnit(s, sel);
        playSfx('click');
      }
      break;
    case 'endturn':
      playSfx('turn');
      endPlayerTurn(s);
      break;
    default:
      if (id.startsWith('relic')) {
        const r = s.lootChoices[Number(id.slice(5))];
        if (r) { chooseRelic(s, r); playSfx('victory'); }
      }
  }
}

export function pressKey(s, e, restart, toggleMute) {
  const k = e.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (k === 'h' || k === 'H') { s.showHelp = !s.showHelp; return; }
  if (s.showHelp) { if (k === 'Escape') s.showHelp = false; return; }
  if (s.mode === 'title') {
    if (k === ' ' || k === 'Enter') pressButton(s, 'start', restart);
    return;
  }
  if (s.mode === 'loot') {
    const i = ['1', '2', '3'].indexOf(k);
    if (i >= 0) pressButton(s, 'relic' + i, restart);
    return;
  }
  if (s.mode === 'victory' || s.mode === 'defeat') {
    if (k === 'r' || k === 'R' || k === 'Enter') restart();
    return;
  }
  if (k === 'Escape' || k === 'p' || k === 'P') {
    if (s.abilityMode) s.abilityMode = false;
    else s.paused = !s.paused;
    return;
  }
  if (s.paused) return;
  if (k === 'r' || k === 'R') { restart(); return; }
  if (s.phase !== 'player' || s.anim) return;

  const sel = selected(s);
  if (k >= '1' && k <= '5') {
    const h = heroes(s)[Number(k) - 1];
    if (h) { selectUnit(s, h); playSfx('select'); }
  } else if (k === 'Tab') {
    e.preventDefault();
    const ready = heroes(s).filter((h) => !h.acted);
    if (ready.length) {
      const idx = ready.findIndex((h) => sel && h.id === sel.id);
      selectUnit(s, ready[(idx + 1) % ready.length]);
      playSfx('select');
    }
  } else if (k === ' ') {
    e.preventDefault();
    pressButton(s, 'endturn', restart);
  } else if (k === 'q' || k === 'Q') pressButton(s, 'ability', restart);
  else if (k === 'w' || k === 'W') {
    // W is Wait when a hero is selected; cursor-up is ArrowUp.
    pressButton(s, 'wait', restart);
  } else if (k === 'u' || k === 'U') pressButton(s, 'undo', restart);
  else if (k.startsWith('Arrow')) {
    e.preventDefault();
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    s.cursor = {
      x: Math.max(0, Math.min(11, s.cursor.x + d[0])),
      y: Math.max(0, Math.min(8, s.cursor.y + d[1])),
    };
    s.hover = { ...s.cursor };
  } else if (k === 'Enter') {
    clickTile(s, s.cursor.x, s.cursor.y);
  }
}
