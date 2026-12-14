// state.js — battle state and the rules of Emberfall Banner: initiative
// order, hit/damage maths with terrain cover and flanking, counter-attacks,
// class abilities, experience, and win/lose/score. Pure rules live here;
// main.js animates the events these functions return.

import { MAPS, terrainAt } from './maps.js';
import { CLASSES, PLAYER_ORDER, makeUnit, resetUnitIds } from './units.js';
import { dist, inRange } from './pathfind.js';

export function newCampaign(rng) {
  resetUnitIds();
  const heroes = PLAYER_ORDER.map(cls => makeUnit(cls, 'player', 0, 0));
  return { heroes, mapIndex: 0, totalDamage: 0, totalKills: 0, roundsUsed: 0 };
}

export function startBattle(campaign, rng) {
  const map = MAPS[campaign.mapIndex];
  const units = [];
  campaign.heroes.forEach((hero, i) => {
    const [x, y] = map.players[i];
    hero.x = x; hero.y = y; hero.px = x; hero.py = y;
    hero.alive = true; hero.cd = 0; hero.shield = 0; hero.facing = 1; hero.faceY = 0;
    if (campaign.mapIndex > 0) hero.hp = Math.min(hero.maxHp, hero.hp + Math.ceil(hero.maxHp * 0.45));
    units.push(hero);
  });
  const nameCount = {};
  for (const [cls, x, y] of map.enemies) {
    const n = nameCount[cls] = (nameCount[cls] || 0) + 1;
    const u = makeUnit(cls, 'enemy', x, y, n - 1);
    // Later maps field tougher raiders.
    u.hp = u.maxHp += campaign.mapIndex * 2 - 3;
    u.atk += campaign.mapIndex - 1;
    units.push(u);
  }
  const state = {
    campaign, map, units, rng, round: 1, turnIdx: 0, order: [],
    log: [`${map.name}`, map.objective],
    over: null, // 'win' | 'lose'
    stats: { damage: 0, kills: 0, taken: 0 },
  };
  buildOrder(state);
  return state;
}

// Initiative: speed decides, a seeded nudge breaks ties so the bar changes
// a little each round and the player must re-plan.
export function buildOrder(state) {
  for (const u of state.units) { u.acted = false; u.moved = false; }
  state.order = state.units
    .filter(u => u.alive)
    .map(u => ({ u, init: u.spd * 10 + state.rng.int(0, 9) }))
    .sort((a, b) => b.init - a.init)
    .map(e => e.u);
  state.turnIdx = 0;
}

export function activeUnit(state) {
  while (state.turnIdx < state.order.length && !state.order[state.turnIdx].alive) state.turnIdx++;
  return state.order[state.turnIdx] || null;
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function isFlanking(state, attacker, target) {
  if (attacker.cls !== 'scout' && attacker.cls !== 'skirmisher') return false;
  const behind = (attacker.x - target.x) * target.facing + (attacker.y - target.y) * target.faceY < 0;
  const allyPin = state.units.some(u =>
    u.alive && u.team === attacker.team && u.id !== attacker.id && dist(u, target) === 1);
  return behind || allyPin;
}

function coverOf(state, unit) {
  const t = terrainAt(state.map, unit.x, unit.y);
  return t || { def: 0, evade: 0, name: 'open ground', key: 'plain' };
}

// Full forecast shown before the player commits: hit, damage band, crit,
// counter-attack, and *why* — cover is named, never hidden.
export function previewAttack(state, attacker, target, opts = {}) {
  const cls = CLASSES[attacker.cls];
  const cover = coverOf(state, target);
  const flank = isFlanking(state, attacker, target);
  const mult = opts.mult ?? 1;
  let hit = 92 - cover.evade;
  if (flank) hit += 8;
  hit = Math.max(35, Math.min(100, hit));
  const base = Math.max(1, Math.round((attacker.atk - target.def - cover.def - (target.shield || 0)) * mult) + (flank ? 4 : 0));
  const crit = flank ? 30 : 10;
  const notes = [];
  if (cover.evade > 0) notes.push(`${cover.name} cover: −${cover.evade}% to hit, +${cover.def} DEF`);
  if (cover.evade < 0) notes.push(`${cover.name}: exposed, +${-cover.evade}% to hit`);
  if (target.shield) notes.push(`Shield Wall: +${target.shield} DEF`);
  if (flank) notes.push('Flank strike: +4 damage, crit 30%');
  const hill = terrainAt(state.map, attacker.x, attacker.y);
  if (hill && hill.key === 'hill' && cls.maxRange >= 2) {
    hit = Math.min(100, hit + 10);
    notes.push('High ground: +1 range, +10% to hit');
  }
  let counter = null;
  if (!opts.noCounter && target.alive && inRange(state.map, target, CLASSES[target.cls], attacker)) {
    const back = coverOf(state, attacker);
    counter = {
      hit: Math.max(30, Math.min(100, 82 - back.evade)),
      dmg: Math.max(1, Math.round((target.atk - attacker.def - back.def - (attacker.shield || 0)) * 0.6)),
    };
  }
  return { hit, dmgLo: Math.max(1, base - 2), dmgHi: base + 2, base, crit, flank, counter, notes, coverName: cover.name };
}

function gainExp(state, unit, amount, events) {
  if (unit.team !== 'player') return;
  unit.exp += amount;
  while (unit.exp >= 50) {
    unit.exp -= 50;
    unit.level++;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    if (unit.level % 2 === 0) unit.atk += 1;
    events.push({ type: 'levelup', unit });
    logLine(state, `${unit.name} reaches level ${unit.level}!`);
  }
}

function dealDamage(state, attacker, target, amount, events, label) {
  target.hp -= amount;
  target.flash = 1;
  if (attacker && attacker.team === 'player') { state.stats.damage += amount; state.campaign.totalDamage += amount; }
  if (target.team === 'player') state.stats.taken += amount;
  events.push({ type: 'damage', unit: target, amount, label });
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; target.deathT = 0;
    events.push({ type: 'death', unit: target });
    logLine(state, `${target.name} falls!`);
    if (attacker) {
      if (attacker.team === 'player') { state.stats.kills++; state.campaign.totalKills++; }
      gainExp(state, attacker, 30, events);
    }
  }
}

// Resolve one attack (and its counter). Returns animation events.
export function resolveAttack(state, attacker, target, opts = {}) {
  const events = [];
  attacker.facing = Math.sign(target.x - attacker.x) || attacker.facing;
  attacker.faceY = Math.sign(target.y - attacker.y);
  const p = previewAttack(state, attacker, target, opts);
  events.push({ type: 'strike', attacker, target, ranged: dist(attacker, target) > 1, cls: attacker.cls });
  if (state.rng.chance(p.hit)) {
    const crit = state.rng.chance(p.crit);
    let dmg = Math.max(1, p.base + state.rng.int(-2, 2));
    if (crit) dmg = Math.round(dmg * 1.5);
    logLine(state, `${attacker.name} hits ${target.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}`);
    dealDamage(state, attacker, target, dmg, events, crit ? 'CRIT ' + dmg : String(dmg));
    gainExp(state, attacker, 8, events);
  } else {
    const why = p.coverName !== 'Meadow' && p.coverName !== 'Old Road'
      ? `the ${p.coverName.toLowerCase()} turns the blow`
      : 'the blow goes wide';
    logLine(state, `${attacker.name} misses ${target.name} — ${why}.`);
    events.push({ type: 'miss', unit: target, why });
  }
  // Counter-attack if the defender survives and can reach back.
  if (target.alive && p.counter && !opts.noCounter) {
    events.push({ type: 'strike', attacker: target, target: attacker, ranged: dist(attacker, target) > 1, cls: target.cls, counter: true });
    if (state.rng.chance(p.counter.hit)) {
      const dmg = Math.max(1, p.counter.dmg + state.rng.int(-1, 1));
      logLine(state, `${target.name} counters for ${dmg}.`);
      dealDamage(state, target, attacker, dmg, events, String(dmg));
    } else {
      logLine(state, `${target.name}'s counter misses.`);
      events.push({ type: 'miss', unit: attacker, why: 'counter missed' });
    }
  }
  return events;
}

// Class abilities. target may be a unit or a tile {x,y} (Fireball/Shadowstep).
export function resolveAbility(state, unit, target) {
  const events = [];
  const cls = CLASSES[unit.cls];
  unit.cd = cls.ability.cd;
  events.push({ type: 'ability', unit, name: cls.ability.name });
  logLine(state, `${unit.name} uses ${cls.ability.name}!`);
  if (cls.ability.name === 'Shield Wall') {
    for (const u of state.units) {
      if (u.alive && u.team === unit.team && dist(u, unit) <= 1) {
        u.shield = 4;
        events.push({ type: 'shield', unit: u });
      }
    }
  } else if (cls.ability.name === 'Volley') {
    const victims = state.units.filter(u => u.alive && u.team !== unit.team && dist(u, target) <= 1);
    for (const v of victims) events.push(...resolveAttack(state, unit, v, { mult: 0.7, noCounter: true }));
  } else if (cls.ability.name === 'Fireball') {
    events.push({ type: 'blast', x: target.x, y: target.y });
    const victims = state.units.filter(u =>
      u.alive && u.id !== unit.id && Math.abs(u.x - target.x) <= 1 && Math.abs(u.y - target.y) <= 1);
    for (const v of victims) {
      const cover = coverOf(state, v);
      const dmg = Math.max(1, Math.round((unit.atk - v.def - cover.def) * 0.8) + state.rng.int(-1, 2));
      logLine(state, `Fireball sears ${v.name} for ${dmg}.`);
      dealDamage(state, unit, v, dmg, events, String(dmg));
    }
    gainExp(state, unit, 10, events);
  } else if (cls.ability.name === 'Mend') {
    const amount = Math.min(13, target.maxHp - target.hp);
    target.hp += amount;
    logLine(state, `${unit.name} mends ${target.name} for ${amount} HP.`);
    events.push({ type: 'heal', unit: target, amount });
    gainExp(state, unit, 12, events);
  } else if (cls.ability.name === 'Shadowstep') {
    events.push({ type: 'teleport', unit, fromX: unit.x, fromY: unit.y });
    unit.x = target.x; unit.y = target.y; unit.px = target.x; unit.py = target.y;
  }
  return events;
}

export function checkEnd(state) {
  const players = state.units.filter(u => u.team === 'player' && u.alive);
  const enemies = state.units.filter(u => u.team === 'enemy' && u.alive);
  if (enemies.length === 0) state.over = 'win';
  else if (players.length === 0) state.over = 'lose';
  else if (state.round > state.map.rounds) state.over = 'lose';
  return state.over;
}

export function battleScore(state) {
  const survivors = state.units.filter(u => u.team === 'player' && u.alive);
  const hpLeft = survivors.reduce((s, u) => s + u.hp, 0);
  const speedBonus = state.over === 'win' ? Math.max(0, (state.map.rounds - state.round + 1)) * 40 : 0;
  return {
    survivors: survivors.length, hpLeft, rounds: state.round,
    damage: state.stats.damage, kills: state.stats.kills,
    total: state.stats.kills * 120 + hpLeft * 4 + speedBonus + state.stats.damage,
  };
}
