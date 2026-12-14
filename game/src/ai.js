// ai.js — raider decision-making for Emberfall Banner.
// The AI scores every tile it can reach against every target it can strike
// from there: expected damage and kills pull it in, cover and distance from
// danger push back, ranged units keep their band, healers mend, and Captain
// Vargh simply comes for you. It uses the same preview maths the player sees.

import { terrainAt } from './maps.js';
import { CLASSES } from './units.js';
import { reachable, pathTo, dist, inRange } from './pathfind.js';
import { previewAttack } from './state.js';

function coverScore(state, x, y) {
  const t = terrainAt(state.map, x, y);
  return t ? t.def * 3 + t.evade * 0.25 : 0;
}

// How much pain could land on a unit standing at (x,y) next round?
function exposure(state, unit, x, y) {
  let threat = 0;
  for (const foe of state.units) {
    if (!foe.alive || foe.team === unit.team) continue;
    const reach = foe.move / 2 + CLASSES[foe.cls].maxRange;
    if (Math.abs(foe.x - x) + Math.abs(foe.y - y) <= reach) threat += foe.atk;
  }
  return threat * (unit.hp / unit.maxHp < 0.4 ? 0.55 : 0.3);
}

// Returns a plan: { path, action: 'attack'|'ability'|'wait', target }
export function planEnemyTurn(state, unit) {
  const cls = CLASSES[unit.cls];
  const reach = reachable(state.map, state.units, unit);
  const foes = state.units.filter(u => u.alive && u.team !== unit.team);
  const allies = state.units.filter(u => u.alive && u.team === unit.team);
  const aggressive = unit.cls === 'captain' ? 1.6 : 1;

  // Healers mend first when a friend is badly hurt and in reach.
  if (cls.ability.name === 'Mend' && unit.cd === 0) {
    const hurt = allies.filter(u => u.hp < u.maxHp * 0.55).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      for (const node of reach.values()) {
        if (Math.abs(node.x - hurt.x) + Math.abs(node.y - hurt.y) <= 2) {
          return { path: pathTo(reach, node.x, node.y), action: 'ability', target: hurt };
        }
      }
    }
  }
  // Fireball when two or more foes stand together.
  if (cls.ability.name === 'Fireball' && unit.cd === 0) {
    for (const foe of foes) {
      const clustered = foes.filter(f => Math.abs(f.x - foe.x) <= 1 && Math.abs(f.y - foe.y) <= 1).length;
      if (clustered >= 2) {
        for (const node of reach.values()) {
          const d = Math.abs(node.x - foe.x) + Math.abs(node.y - foe.y);
          if (d >= 1 && d <= 3) return { path: pathTo(reach, node.x, node.y), action: 'ability', target: { x: foe.x, y: foe.y } };
        }
      }
    }
  }

  let best = null;
  for (const node of reach.values()) {
    if (!node.endable) continue;
    const home = { x: unit.x, y: unit.y };
    unit.x = node.x; unit.y = node.y; // preview from the candidate tile
    for (const foe of foes) {
      if (!inRange(state.map, unit, cls, foe)) continue;
      const p = previewAttack(state, unit, foe);
      let score = (p.base * p.hit) / 100 * aggressive;
      if (p.base >= foe.hp) score += 26;                       // secure the kill
      score += (1 - foe.hp / foe.maxHp) * 9;                   // finish the wounded
      if (foe.cls === 'cleric' || foe.cls === 'mage') score += 5; // hunt soft targets
      if (p.counter) score -= (p.counter.dmg * p.counter.hit) / 100 * 0.8;
      score += coverScore(state, node.x, node.y);
      score -= exposure(state, unit, node.x, node.y);
      if (cls.minRange >= 2) score += Math.min(6, dist(node, foe) * 1.5); // keep the band
      score -= node.cost * 0.15;
      score += state.rng.next() * 0.6; // seeded tie-break variety
      if (!best || score > best.score) best = { score, node, target: foe };
    }
    unit.x = home.x; unit.y = home.y;
  }
  if (best) {
    return { path: pathTo(reach, best.node.x, best.node.y), action: 'attack', target: best.target };
  }

  // Nobody in reach: advance toward the nearest foe, ending in cover if possible.
  let bestMove = null;
  for (const node of reach.values()) {
    if (!node.endable) continue;
    const nearest = Math.min(...foes.map(f => Math.abs(node.x - f.x) + Math.abs(node.y - f.y)));
    const score = -nearest * 4 + coverScore(state, node.x, node.y) - exposure(state, unit, node.x, node.y) * 0.5;
    if (!bestMove || score > bestMove.score) bestMove = { score, node };
  }
  // A brute standing next to friends may shield-wall instead of shuffling.
  if (cls.ability.name === 'Shield Wall' && unit.cd === 0 &&
      allies.some(u => u.id !== unit.id && dist(u, unit) <= 1) &&
      foes.some(f => dist(f, unit) <= 3)) {
    return { path: [{ x: unit.x, y: unit.y }], action: 'ability', target: unit };
  }
  return { path: pathTo(reach, bestMove.node.x, bestMove.node.y), action: 'wait', target: null };
}
