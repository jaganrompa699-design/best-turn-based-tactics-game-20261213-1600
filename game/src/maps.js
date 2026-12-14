// maps.js — terrain definitions and the three battlefields of Emberfall Banner.
// Terrain is a real tactical choice here: forest and ruins give cover, hills
// extend ranged reach, roads are fast but exposed, and the river stops everyone
// except the Scout, who can swim it.

export const TILE = 64;
export const COLS = 12;
export const ROWS = 8;
export const BOARD_X = 20;
export const BOARD_Y = 96;

export const TERRAIN = {
  '.': { key: 'plain', name: 'Meadow', cost: 2, def: 0, evade: 0, desc: 'Open ground. No cover.' },
  '=': { key: 'road', name: 'Old Road', cost: 1, def: 0, evade: -5, desc: 'Fast to cross, but exposed: attackers +5% to hit you.' },
  'f': { key: 'forest', name: 'Emberwood', cost: 3, def: 2, evade: 15, desc: 'Cover: +2 DEF, attackers -15% to hit. Slow going.' },
  'h': { key: 'hill', name: 'High Hill', cost: 3, def: 1, evade: 5, desc: '+1 DEF. Ranged units here gain +1 range.' },
  'r': { key: 'ruin', name: 'Broken Ruin', cost: 2, def: 3, evade: 10, desc: 'Strong cover: +3 DEF, attackers -10% to hit.' },
  'w': { key: 'water', name: 'River', cost: 99, def: 0, evade: 0, desc: 'Impassable — except the Scout can swim (cost 4).' },
  'b': { key: 'bridge', name: 'Stone Bridge', cost: 1, def: 0, evade: -5, desc: 'The only dry crossing. Fast, exposed, a natural chokepoint.' },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.grid[y][x]];
}

// Each map: 12x8 grid, player deployment (west), enemy deployment (east),
// an objective line and a round limit. Difficulty rises across the campaign.
export const MAPS = [
  {
    name: 'Map 1 — The Emberwood Crossing',
    objective: 'Defeat every raider before round 12 ends.',
    rounds: 12,
    grid: [
      '..f....f..h.',
      '.f..==....f.',
      '...f.==.r...',
      '..h..==...f.',
      '.f...==.f...',
      '....r==..h..',
      '.f...==...f.',
      '..f..==.f...',
    ],
    players: [[1, 1], [1, 3], [0, 5], [1, 6], [2, 4]],
    enemies: [
      ['brute', 9, 2], ['bowman', 10, 1], ['skirmisher', 8, 5],
      ['hexer', 10, 5], ['brute', 9, 6], ['bowman', 11, 3],
    ],
  },
  {
    name: 'Map 2 — River of Ash',
    objective: 'Cross the river and break the raider line. 13 rounds.',
    rounds: 13,
    grid: [
      '..f..w..f.h.',
      '.h...w...f..',
      '....fw.r....',
      '..r..b===...',
      '.f...b...f..',
      '....hw..r...',
      '.f...w....h.',
      '..h..w.f....',
    ],
    players: [[1, 1], [2, 3], [1, 5], [0, 6], [2, 6]],
    enemies: [
      ['brute', 8, 3], ['bowman', 10, 1], ['hexer', 9, 5],
      ['skirmisher', 7, 6], ['acolyte', 10, 4], ['brute', 9, 2],
      ['bowman', 11, 6],
    ],
  },
  {
    name: 'Map 3 — The Captain’s Ruin',
    objective: 'Slay Captain Vargh and his guard. 14 rounds.',
    rounds: 14,
    grid: [
      '.f..h....f..',
      '...f..r..h..',
      '.h...rrr....',
      '..f..r.r..f.',
      '....frrr....',
      '.r....f...h.',
      '..f..h..f...',
      '.h....f.....',
    ],
    players: [[1, 1], [1, 3], [0, 4], [1, 6], [2, 5]],
    enemies: [
      ['captain', 9, 3], ['brute', 8, 2], ['brute', 8, 5],
      ['hexer', 10, 1], ['bowman', 11, 4], ['acolyte', 10, 6],
      ['skirmisher', 7, 6],
    ],
  },
];
