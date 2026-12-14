// pathfind.js — movement reachability and attack-range geometry.
// Movement is a Dijkstra flood over terrain costs (roads cheap, forest dear,
// river blocked except for the Scout). Occupied tiles block passage for
// everyone except the Scout's Shadowstep, which is handled in state.js.

import { COLS, ROWS, terrainAt } from './maps.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function unitAt(units, x, y) {
  return units.find(u => u.alive && u.x === x && u.y === y) || null;
}

export function moveCost(map, unit, x, y) {
  const t = terrainAt(map, x, y);
  if (!t) return 99;
  if (t.key === 'water') return unit.cls === 'scout' || unit.cls === 'skirmisher' ? 4 : 99;
  return t.cost;
}

// Returns Map key -> {x, y, cost, prev} for every tile the unit can end on,
// plus the cheapest path to any of them via prev links.
export function reachable(map, units, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null, endable: true };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const step = moveCost(map, unit, nx, ny);
      if (step >= 99) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.team !== unit.team) continue; // enemies block the way
      // Allies can be passed through, but nobody may end a move sharing a tile.
      const endable = !occupant || occupant.id === unit.id;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x: nx, y: ny, cost, prev: cur, endable };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  return best;
}

export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Effective attack range band, including the hill bonus for ranged units.
export function rangeBand(map, unit, cls, atX = unit.x, atY = unit.y) {
  let max = cls.maxRange;
  const t = terrainAt(map, atX, atY);
  if (t && t.key === 'hill' && cls.maxRange >= 2) max += 1;
  return { min: cls.minRange, max };
}

export function inRange(map, unit, cls, target, atX = unit.x, atY = unit.y) {
  const d = Math.abs(atX - target.x) + Math.abs(atY - target.y);
  const band = rangeBand(map, unit, cls, atX, atY);
  return d >= band.min && d <= band.max;
}

// All tiles a unit could strike from a given tile (for the red overlay).
export function strikeTiles(map, unit, cls, atX = unit.x, atY = unit.y) {
  const band = rangeBand(map, unit, cls, atX, atY);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(atX - x) + Math.abs(atY - y);
    if (d >= band.min && d <= band.max) tiles.push({ x, y });
  }
  return tiles;
}
