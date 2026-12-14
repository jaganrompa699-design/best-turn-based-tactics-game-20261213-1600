// units.js — the five banner classes and their raider counterparts.
// Each class has a distinct silhouette, colour, range band and a cooldown
// ability designed to combine: the Knight holds a chokepoint, the Archer
// volleys what he pins, the Mage burns clusters, the Cleric keeps the line
// alive, and the Scout slips behind for flank strikes.

export const CLASSES = {
  knight: {
    name: 'Knight', icon: 'K', hp: 40, atk: 12, def: 5, move: 8, spd: 5,
    minRange: 1, maxRange: 1, color: '#e8b64c', cloak: '#8a5a1e', skin: '#f0c8a0',
    weapon: 'sword', blurb: 'Armoured anchor. Holds ground others cannot.',
    ability: { name: 'Shield Wall', cd: 3, desc: 'Self + adjacent allies gain +4 DEF until next round.' },
  },
  archer: {
    name: 'Archer', icon: 'A', hp: 26, atk: 11, def: 2, move: 8, spd: 7,
    minRange: 2, maxRange: 3, color: '#7ec850', cloak: '#3d6b2a', skin: '#e8b088',
    weapon: 'bow', blurb: 'Longbow. Deadly at 2–3 tiles, helpless up close.',
    ability: { name: 'Volley', cd: 3, desc: 'Rain arrows: target and adjacent enemies take 70% damage.' },
  },
  mage: {
    name: 'Mage', icon: 'M', hp: 24, atk: 14, def: 1, move: 6, spd: 6,
    minRange: 1, maxRange: 2, color: '#b07fe8', cloak: '#5b3a8a', skin: '#f0d0b8',
    weapon: 'staff', blurb: 'Ember mage. Fragile, but fire answers clusters.',
    ability: { name: 'Fireball', cd: 3, desc: 'Blast a 3×3 area for 80% damage. Friendly fire is real.' },
  },
  cleric: {
    name: 'Cleric', icon: 'C', hp: 28, atk: 8, def: 3, move: 8, spd: 6,
    minRange: 1, maxRange: 2, color: '#f2e6c8', cloak: '#a8894a', skin: '#e8b088',
    weapon: 'mace', blurb: 'Field healer. A kept-alive Knight wins maps.',
    ability: { name: 'Mend', cd: 2, desc: 'Heal an ally within 2 tiles for 13 HP.' },
  },
  scout: {
    name: 'Scout', icon: 'S', hp: 28, atk: 11, def: 2, move: 10, spd: 9,
    minRange: 1, maxRange: 1, color: '#4cc8c0', cloak: '#1e5a56', skin: '#c88858',
    weapon: 'daggers', blurb: 'Fastest feet, can swim rivers. Flanks hit +4, crit +20%.',
    ability: { name: 'Shadowstep', cd: 3, desc: 'Teleport up to 3 tiles, ignoring terrain and bodies.' },
  },
  // --- raider counterparts: same bones, darker colours, meaner names ---
  brute: {
    name: 'Brute', icon: 'B', hp: 34, atk: 11, def: 4, move: 8, spd: 5,
    minRange: 1, maxRange: 1, color: '#c84a3a', cloak: '#5a2420', skin: '#d89878',
    weapon: 'axe', blurb: 'Raider heavy. Slow, hits like a falling gate.',
    ability: { name: 'Shield Wall', cd: 3, desc: 'Self + adjacent allies gain +4 DEF until next round.' },
  },
  bowman: {
    name: 'Bowman', icon: 'A', hp: 22, atk: 10, def: 2, move: 8, spd: 7,
    minRange: 2, maxRange: 3, color: '#d88a3a', cloak: '#6b4420', skin: '#d89878',
    weapon: 'bow', blurb: 'Raider bowman. Keeps his distance, takes cover.',
    ability: { name: 'Volley', cd: 3, desc: 'Rain arrows: target and adjacent enemies take 70% damage.' },
  },
  hexer: {
    name: 'Hexer', icon: 'H', hp: 20, atk: 13, def: 1, move: 6, spd: 6,
    minRange: 1, maxRange: 2, color: '#8a4ac8', cloak: '#3a2058', skin: '#c8a888',
    weapon: 'staff', blurb: 'Ash hexer. Burns whoever stands together.',
    ability: { name: 'Fireball', cd: 3, desc: 'Blast a 3×3 area for 80% damage.' },
  },
  acolyte: {
    name: 'Acolyte', icon: 'C', hp: 24, atk: 7, def: 3, move: 8, spd: 6,
    minRange: 1, maxRange: 2, color: '#c8b088', cloak: '#5a4a30', skin: '#d89878',
    weapon: 'mace', blurb: 'Raider acolyte. Keeps the brutes standing.',
    ability: { name: 'Mend', cd: 2, desc: 'Heal an ally within 2 tiles for 13 HP.' },
  },
  skirmisher: {
    name: 'Skirmisher', icon: 'S', hp: 24, atk: 10, def: 2, move: 10, spd: 9,
    minRange: 1, maxRange: 1, color: '#a83a5a', cloak: '#4a1e2e', skin: '#b87850',
    weapon: 'daggers', blurb: 'Quick and cruel. Hunts your wounded.',
    ability: { name: 'Shadowstep', cd: 3, desc: 'Teleport up to 3 tiles.' },
  },
  captain: {
    name: 'Captain Vargh', icon: 'V', hp: 46, atk: 13, def: 6, move: 8, spd: 7,
    minRange: 1, maxRange: 1, color: '#e83a3a', cloak: '#2a2a34', skin: '#d89878',
    weapon: 'greatsword', blurb: 'The raider captain. Bring the whole banner.',
    ability: { name: 'Shield Wall', cd: 3, desc: 'Self + adjacent allies gain +4 DEF until next round.' },
  },
};

export const PLAYER_ORDER = ['knight', 'archer', 'mage', 'cleric', 'scout'];
export const PLAYER_NAMES = {
  knight: 'Ser Brann', archer: 'Wren', mage: 'Sable', cleric: 'Mother Ilya', scout: 'Pip',
};
const ENEMY_NAMES = {
  brute: ['Ghor', 'Mudd', 'Karg'], bowman: ['Fen', 'Rook'], hexer: ['Vex'],
  acolyte: ['Sister Ash'], skirmisher: ['Nix'], captain: ['Vargh'],
};

let nextId = 1;
export function makeUnit(cls, team, x, y, nameIndex = 0) {
  const c = CLASSES[cls];
  const name = team === 'player'
    ? PLAYER_NAMES[cls]
    : (ENEMY_NAMES[cls][nameIndex % ENEMY_NAMES[cls].length] || c.name);
  return {
    id: nextId++, cls, team, name, x, y,
    px: x, py: y, // pixel-space position in tile units, for slide animation
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move, spd: c.spd,
    level: 1, exp: 0, cd: 0, shield: 0, facing: team === 'player' ? 1 : -1,
    faceY: 0, acted: false, moved: false, alive: true, deathT: 0, flash: 0,
    bobSeed: (nextId * 37) % 100 / 100,
  };
}
export function resetUnitIds() { nextId = 1; }
