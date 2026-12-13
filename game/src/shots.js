// shots.js — staged screenshot scenes (?shot=battle|ability|loot|title).
// Each is the real game state, posed mid-campaign and rendered live.
import { startLevel, selectUnit, computeIntent, heroes, foes } from './world.js';
import { RELICS } from './data.js';

function place(u, x, y, hp) {
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp != null) u.hp = hp;
}
function stageBattle(s) {
  startLevel(s, 0);
  s.mode = 'play'; s.turn = 3; s.tutorial = 3; s.bannerT = 0;
  const [knight, archer, mage, cleric, rogue] = heroes(s);
  const [brute, skirm1, skirm2, slinger, shaman] = foes(s);
  place(knight, 7, 4, 24); place(archer, 6, 6, 20); place(mage, 5, 4, 15);
  place(cleric, 5, 6, 22); place(rogue, 7, 6, 18);
  place(brute, 8, 4, 19); place(skirm1, 8, 2, 16); place(skirm2, 8, 6, 9);
  place(slinger, 10, 3, 18); place(shaman, 10, 5, 20);
  s.log = [
    'Wren hits Raider Slinger for 7.',
    'Fen backstabs Goblin Skirmisher for 11!',
    'Raider Brute intends to strike Ser Branna.',
    '— Your turn 3 —',
  ];
  selectUnit(s, knight);
  s.hover = { x: 8, y: 4 };
  s.floaters = [
    { x: 8, y: 6, text: 'CRIT -11', color: '#ffb03a', t: 0.25, big: true },
    { x: 5, y: 4, text: '-3', color: '#ffffff', t: 0.55, big: false },
  ];
  s.projectiles = [{ x: 6, y: 6, tx: 10, ty: 3, t: 0.16, dur: 0.4, kind: 'arrow', then: null }];
  computeIntent(s);
  return knight;
}

export function stageShot(s, name) {
  if (name === 'battle') {
    stageBattle(s);
  } else if (name === 'ability') {
    stageBattle(s);
    const mage = heroes(s)[2];
    selectUnit(s, mage);
    s.abilityMode = true;
    s.hover = { x: 9, y: 4 };
    s.log = ['Casimir channels Ember Nova…', 'Three raiders in the blast. Mind the friendly fire!'];
    s.floaters = [{ x: 9, y: 4, text: 'EMBER NOVA', color: '#ffb03a', t: 0.3, big: true }];
  } else if (name === 'loot') {
    stageBattle(s);
    s.mode = 'loot';
    s.lootChoices = [RELICS[0], RELICS[2], RELICS[5]];
    s.floaters = [];
    s.projectiles = [];
  } else if (name === 'title') {
    stageBattle(s);
    s.mode = 'title'; s.turn = 1;
    s.floaters = [];
    s.projectiles = [];
  }
}
