window.EB = window.EB || {};
(function () {
// Emberfall Banner — static game data: terrain, unit classes, abilities,
// the three campaign maps and the between-battle banner upgrades.
// Pure data, no logic: rules.js reads these tables, render.js draws them.

const COLS = 12;
const ROWS = 9;

// Terrain keyed by the single letters used in the map strings below.
// move: movement points to enter. def: damage soaked by a defender
// standing there. avoid: hit-chance penalty for attackers shooting in.
// rangeBonus: extra attack range granted to ranged units on high ground.
const TERRAIN = {
  '.': { name: 'Plain',  move: 1, def: 0, avoid: 0,  rangeBonus: 0 },
  'F': { name: 'Forest', move: 2, def: 2, avoid: 20, rangeBonus: 0 },
  'H': { name: 'Hill',   move: 2, def: 1, avoid: 10, rangeBonus: 1 },
  'W': { name: 'River',  move: 99, def: 0, avoid: 0, rangeBonus: 0 },
  'B': { name: 'Bridge', move: 1, def: 0, avoid: 0,  rangeBonus: 0 },
  'T': { name: 'Fort',   move: 1, def: 3, avoid: 15, rangeBonus: 0, heal: 4 },
  'R': { name: 'Road',   move: 1, def: 0, avoid: 0,  rangeBonus: 0 },
};

// Unit classes. range is [min, max] Manhattan distance. speed drives the
// initiative order. ability is the class's signature move (key 1 / button).
const CLASSES = {
  knight: {
    name: 'Knight', glyph: 'K', hp: 34, atk: 11, def: 5, move: 4, speed: 5,
    range: [1, 1], hit: 90, color: '#e8b64c', dark: '#8a6420',
    ability: { name: 'Shield Bash', desc: 'Hit for 60% and stun: target skips its next turn', kind: 'stun', power: 0.6 },
    blurb: 'Armoured wall. Holds bridges and forts.',
  },
  archer: {
    name: 'Archer', glyph: 'A', hp: 22, atk: 10, def: 2, move: 5, speed: 8,
    range: [2, 3], hit: 88, color: '#7fc46a', dark: '#3f6b31',
    ability: { name: 'Long Shot', desc: '+2 range, 80% damage, cannot be countered', kind: 'longshot', power: 0.8 },
    blurb: 'Shoots over the line. Hills extend her reach.',
  },
  mage: {
    name: 'Mage', glyph: 'M', hp: 20, atk: 13, def: 1, move: 4, speed: 6,
    range: [1, 2], hit: 85, color: '#b07fe8', dark: '#5d3a8a',
    ability: { name: 'Ember Nova', desc: 'Blast a tile: full damage to it, half to neighbours', kind: 'nova', power: 1.0 },
    blurb: 'Glass cannon. Ignores half of enemy armour.',
  },
  cleric: {
    name: 'Cleric', glyph: 'C', hp: 24, atk: 7, def: 3, move: 5, speed: 7,
    range: [1, 2], hit: 90, color: '#f2e6c8', dark: '#9a8a5f',
    ability: { name: 'Mend', desc: 'Heal an ally in range 3 for 14 HP', kind: 'heal', power: 14 },
    blurb: 'Keeps the banner standing. Weak alone.',
  },
  rogue: {
    name: 'Rogue', glyph: 'R', hp: 25, atk: 10, def: 3, move: 6, speed: 10,
    range: [1, 1], hit: 92, color: '#5fc4c9', dark: '#2b6b70',
    ability: { name: 'Backstab', desc: 'Teleport behind a foe within 4 and crit for 150%', kind: 'backstab', power: 1.5 },
    blurb: 'Fastest on the field. Crits from behind.',
  },
  // Enemy-only classes.
  brute: {
    name: 'Brute', glyph: 'B', hp: 38, atk: 12, def: 4, move: 4, speed: 4,
    range: [1, 1], hit: 82, color: '#c95f4a', dark: '#74301f',
    ability: { name: 'Smash', desc: 'Heavy blow', kind: 'stun', power: 0.6 },
    blurb: 'Slow, huge, hits like a falling gate.',
  },
  raider: {
    name: 'Raider', glyph: 'r', hp: 24, atk: 10, def: 2, move: 6, speed: 9,
    range: [1, 1], hit: 88, color: '#d98a4a', dark: '#7d4a20',
    ability: { name: 'Lunge', desc: 'Quick strike', kind: 'longshot', power: 0.8 },
    blurb: 'Fast raider; hunts your back line.',
  },
  hexer: {
    name: 'Hexer', glyph: 'H', hp: 20, atk: 12, def: 1, move: 4, speed: 6,
    range: [1, 2], hit: 84, color: '#9a5fc9', dark: '#4f2b70',
    ability: { name: 'Hex Nova', desc: 'Blast a tile', kind: 'nova', power: 1.0 },
    blurb: 'Enemy ember-caster. Kill her first.',
  },
  warlord: {
    name: 'Warlord', glyph: 'W', hp: 52, atk: 14, def: 6, move: 4, speed: 7,
    range: [1, 1], hit: 90, color: '#e04a4a', dark: '#701f1f',
    ability: { name: 'Cleave', desc: 'Stunning blow', kind: 'stun', power: 0.6 },
    blurb: 'The Ash Warlord himself. End him.',
  },
};

const SQUAD = [
  { cls: 'knight', name: 'Ser Brann' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage',   name: 'Odile' },
  { cls: 'cleric', name: 'Brother Fen' },
  { cls: 'rogue',  name: 'Sable' },
];

// Three campaign maps. Grid strings are ROWS x COLS terrain letters.
// spawns: player start tiles; foes: [class, name, x, y, hpBonus, atkBonus].
const MAPS = [
  {
    name: 'Battle I — The Ford at Emberfall',
    objective: 'Defeat the raiding party holding the ford',
    grid: [
      '....FF...HH.',
      '..F....W..F.',
      '.....F.W....',
      '.HH....B..F.',
      '...F...W..T.',
      '..F....W....',
      '....FF.W..H.',
      '.F.....W....',
      '....H..W..FF',
    ],
    spawns: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4]],
    foes: [
      ['raider', 'Raider', 8, 3, 0, 0],
      ['raider', 'Raider', 9, 5, 0, 0],
      ['brute', 'Brute', 8, 4, 0, 0],
      ['hexer', 'Hexer', 10, 4, 0, 0],
      ['raider', 'Raider', 9, 2, 0, 0],
    ],
  },
  {
    name: 'Battle II — Pines of the Ash Road',
    objective: 'Break the ambush in the pinewood',
    grid: [
      'FF..F....F.F',
      'F...RRR....F',
      '..F.R...F...',
      '.F..R.FF..H.',
      '....R....F..',
      'H...R..F....',
      '..F.R....FF.',
      '.F..RRR..F..',
      'F....F...H.F',
    ],
    spawns: [[1, 8], [0, 7], [2, 8], [0, 8], [3, 7]],
    foes: [
      ['raider', 'Raider', 6, 3, 2, 0],
      ['raider', 'Raider', 8, 5, 2, 0],
      ['brute', 'Brute', 7, 4, 4, 0],
      ['hexer', 'Hexer', 9, 3, 0, 1],
      ['raider', 'Raider', 5, 5, 2, 0],
      ['brute', 'Brute', 9, 6, 4, 0],
    ],
  },
  {
    name: 'Battle III — The Warlord\'s Fort',
    objective: 'Storm the fort and defeat the Ash Warlord',
    grid: [
      '....WW....HH',
      '.F..WW..F...',
      '....BB......',
      '..F....FF.T.',
      '.H...F...TT.',
      '....F....F..',
      '..FF...H....',
      '.F....FF..F.',
      '....H.......',
    ],
    spawns: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4]],
    foes: [
      ['warlord', 'Ash Warlord', 10, 4, 0, 0],
      ['brute', 'Brute', 9, 3, 4, 1],
      ['brute', 'Brute', 9, 5, 4, 1],
      ['hexer', 'Hexer', 11, 3, 2, 1],
      ['raider', 'Raider', 8, 6, 2, 1],
      ['raider', 'Raider', 8, 2, 2, 1],
      ['hexer', 'Hexer', 11, 5, 2, 1],
    ],
  },
];

// Offered between battles; the player picks one (keys 1-3 / click).
const UPGRADES = [
  { id: 'vigor', name: 'Banner of Vigor', desc: 'Whole squad +6 max HP and heal 6' },
  { id: 'edge', name: 'Whetstones', desc: 'Whole squad +2 attack' },
  { id: 'boots', name: 'Marching Boots', desc: 'Whole squad +1 movement' },
  { id: 'aegis', name: 'Aegis Charms', desc: 'Whole squad +1 defence' },
];

window.EB.data = { COLS, ROWS, TERRAIN, CLASSES, SQUAD, MAPS, UPGRADES };
})();
