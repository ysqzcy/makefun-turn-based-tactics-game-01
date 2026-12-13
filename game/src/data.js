// data.js — every number that defines the game: terrain, unit classes,
// the three maps of the campaign, and the relics offered between them.

export const COLS = 12, ROWS = 9;

// Terrain: move cost to enter, defence bonus, hit penalty for attackers
// shooting into it, and whether ranged units gain from standing on it.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0,  desc: 'Open ground. No bonus.' },
  'F': { name: 'Thornwood', cost: 2, def: 1, avoid: 20, desc: 'Cost 2 to enter. +1 DEF, attackers -20% hit.' },
  'H': { name: 'High ground', cost: 2, def: 1, avoid: 10, desc: 'Cost 2. +1 DEF, ranged +1 range and +2 damage.' },
  'W': { name: 'River', cost: 99, def: 0, avoid: 0, desc: 'Deep water. Impassable — use the ford.' },
  'R': { name: 'Boulders', cost: 99, def: 0, avoid: 0, desc: 'Solid rock. Impassable, blocks nobody\u2019s arrows.' },
  'B': { name: 'Banner shrine', cost: 1, def: 2, avoid: 10, desc: 'Hold it: +2 DEF and heal 3 HP each turn.' },
  'P': { name: 'Old road', cost: 1, def: 0, avoid: 0, desc: 'A worn road through the hills.' },
};

// Unit classes. range is [min, max] in Manhattan tiles; ability is the
// one special each hero (or foe) carries, with its cooldown in turns.
export const CLASSES = {
  knight: { name: 'Knight', glyph: 'K', hp: 34, atk: 9,  def: 4, move: 4, range: [1, 1], hit: 90, spd: 5,
            weapon: 'Oathblade', ability: 'Shield Slam', abilityDesc: 'Slam an adjacent foe: 6 damage and stun 1 turn.', cd: 3, color: '#e8b64c' },
  archer: { name: 'Archer', glyph: 'A', hp: 24, atk: 8,  def: 1, move: 5, range: [2, 4], hit: 88, spd: 8,
            weapon: 'Yew longbow', ability: 'Pinning Volley', abilityDesc: 'Rain arrows on a 3x3 area at range 2-4 for 5 damage.', cd: 3, color: '#7fc46a' },
  mage:   { name: 'Ember Mage', glyph: 'M', hp: 20, atk: 11, def: 0, move: 4, range: [1, 3], hit: 85, spd: 6,
            weapon: 'Cinder staff', ability: 'Ember Nova', abilityDesc: 'Blast a 3x3 area at range 1-3 for 9 damage. Friendly fire!', cd: 4, color: '#e06a4e' },
  cleric: { name: 'Cleric', glyph: 'C', hp: 24, atk: 6,  def: 2, move: 4, range: [1, 2], hit: 90, spd: 7,
            weapon: 'Dawn mace', ability: 'Mend', abilityDesc: 'Heal an ally within 3 tiles for 12 HP.', cd: 2, color: '#f2e3b3' },
  rogue:  { name: 'Rogue', glyph: 'R', hp: 24, atk: 8,  def: 2, move: 6, range: [1, 1], hit: 95, spd: 10,
            weapon: 'Twin thorns', ability: 'Shadowstep', abilityDesc: 'Teleport up to 4 tiles, then you may still attack.', cd: 3, color: '#9a7fd4' },
  brute:  { name: 'Raider Brute', glyph: 'B', hp: 30, atk: 9, def: 2, move: 4, range: [1, 1], hit: 82, spd: 4,
            weapon: 'Notched axe', ability: 'Reckless Swing', abilityDesc: 'Heavy swing, sometimes.', cd: 3, color: '#c4553b' },
  skirm:  { name: 'Goblin Skirmisher', glyph: 'G', hp: 16, atk: 6, def: 1, move: 6, range: [1, 1], hit: 88, spd: 9,
            weapon: 'Rusty shiv', ability: 'Dart Away', abilityDesc: 'Stabs, then slips back.', cd: 2, color: '#8fae4e' },
  slinger:{ name: 'Raider Slinger', glyph: 'S', hp: 18, atk: 6, def: 0, move: 5, range: [2, 4], hit: 84, spd: 7,
            weapon: 'Lead sling', ability: 'Heavy Stone', abilityDesc: 'A heavier stone.', cd: 3, color: '#b08a5a' },
  shaman: { name: 'Thorn Shaman', glyph: 'T', hp: 20, atk: 8, def: 1, move: 4, range: [1, 3], hit: 86, spd: 6,
            weapon: 'Thorn hex', ability: 'Mend', abilityDesc: 'Mends wounded raiders.', cd: 2, color: '#4e9a8a' },
  chief:  { name: 'Warchief Brakka', glyph: 'W', hp: 48, atk: 11, def: 4, move: 4, range: [1, 2], hit: 88, spd: 6,
            weapon: 'Banner-breaker', ability: 'War Roar', abilityDesc: 'Roars: nearby raiders hit harder.', cd: 4, color: '#d43a3a' },
};

export const HEROES = [
  { cls: 'knight', name: 'Ser Branna' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage',   name: 'Casimir' },
  { cls: 'cleric', name: 'Sister Odile' },
  { cls: 'rogue',  name: 'Fen' },
];

// Three maps. Terrain rows top-to-bottom; spawns are [x, y].
export const LEVELS = [
  {
    name: 'I. Ambush at Miller\u2019s Ford',
    objective: 'Defeat every raider. The thornwood hides you; the hill feeds Wren\u2019s bow.',
    terrain: [
      '....FF....H.',
      '.FF.....FF..',
      '....RR......',
      '..F....PP.F.',
      '.....PP...H.',
      '.H...PP..FF.',
      '....RR......',
      '..FF....F...',
      '....H....FF.',
    ],
    heroes: [[1, 2], [0, 4], [1, 6], [0, 6], [2, 4]],
    foes: [['brute', 9, 4], ['skirm', 8, 2], ['skirm', 8, 6], ['slinger', 10, 3], ['shaman', 10, 5]],
  },
  {
    name: 'II. The River Crossing',
    objective: 'Cross the ford and break the raiders. Hold the banner shrine to mend.',
    terrain: [
      '...FF.WW..H.',
      '.H....WW.F..',
      '......WW....',
      '..F...PP..F.',
      '....B.PP....',
      '.FF...PP..H.',
      '......WW....',
      '..H...WW.FF.',
      '....F.WW....',
    ],
    heroes: [[1, 3], [0, 5], [1, 6], [0, 3], [2, 4]],
    foes: [['brute', 9, 4], ['brute', 8, 6], ['skirm', 8, 2], ['slinger', 10, 2], ['slinger', 10, 6], ['shaman', 11, 4]],
  },
  {
    name: 'III. Brakka at the Thornbanner',
    objective: 'Warchief Brakka holds the shrine. Bring him down — watch his roar.',
    terrain: [
      '.FF...HH..FF',
      '....F....F..',
      '..R..FF...R.',
      '....F..B....',
      '.H....FF..H.',
      '....F.......',
      '..R..FF...R.',
      '....F....F..',
      '.FF...HH..FF',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [1, 6], [2, 4]],
    foes: [['chief', 9, 3], ['brute', 8, 5], ['skirm', 7, 2], ['skirm', 7, 6], ['slinger', 10, 6], ['shaman', 10, 2]],
  },
];

// Relics: pick one after each map. Applied to the whole party at once.
export const RELICS = [
  { id: 'boots',  name: 'Wayfarer Boots', desc: '+1 movement for every hero.', apply: (s) => { s.bonus.move += 1; } },
  { id: 'hearts', name: 'Oath Hearts', desc: '+6 max HP and heal 6, every hero.', apply: (s) => { s.bonus.hp += 6; } },
  { id: 'edges',  name: 'Whetstone Charm', desc: '+1 attack for every hero.', apply: (s) => { s.bonus.atk += 1; } },
  { id: 'aegis',  name: 'Thorn Aegis', desc: '+1 defence for every hero.', apply: (s) => { s.bonus.def += 1; } },
  { id: 'focus',  name: 'Hawkseye Lens', desc: '+8% hit chance for every hero.', apply: (s) => { s.bonus.hit += 8; } },
  { id: 'swift',  name: 'Second Wind', desc: 'Abilities cool down 1 turn faster (min 1).', apply: (s) => { s.bonus.cd += 1; } },
];
