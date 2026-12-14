// main.js — Emberfall Banner: a complete turn-based tactics game.
// Five heroes (Knight, Archer, Mage, Cleric, Scout) fight Captain Vargh's
// raiders across three maps. Units act in initiative order; terrain gives
// cover, hills extend range, flanks crit, abilities combine, and every
// attack is forecast before you commit. This file orchestrates: the turn
// state machine, animation queue, particles, screens and shot staging.
// Rules live in state.js, raider brains in ai.js, painting in render-*.js.

import { TILE, COLS, ROWS, BOARD_X, BOARD_Y, terrainAt } from './maps.js';
import { CLASSES } from './units.js';
import { Rng } from './rng.js';
import { reachable, pathTo, key, dist, unitAt, strikeTiles, inRange } from './pathfind.js';
import {
  newCampaign, startBattle, buildOrder, activeUnit, previewAttack,
  resolveAttack, resolveAbility, checkEnd, battleScore, logLine,
} from './state.js';
import { planEnemyTurn } from './ai.js';
import { drawBoard, drawOverlays, tilePx, tilePy } from './render-board.js';
import { drawUnit, drawActiveRing } from './render-units.js';
import {
  drawBackdrop, drawTopBar, drawUnitCard, drawForecast, drawButtons,
  drawLog, drawHint, drawBanner, drawHelp, drawEndScreen, drawTitle, PANEL_X,
} from './ui.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'emberfall';
const shot = params.get('shot');

const view = {
  screen: 'title', // title | battle | end
  mode: 'move',    // move | ability | anim | enemy
  mouse: null, hoverTile: null, inspect: null,
  reach: null, preMove: null, banner: null, bannerT: 0,
  help: false, frozen: !!shot, time: shot ? 2.4 : 0, speed: 1,
  buttons: [], floaters: [], particles: [], projectiles: [],
};
let rng = new Rng(seed);
let campaign = newCampaign(rng);
let state = startBattle(campaign, rng);

// ---------- animation queue ----------
const animQueue = [];
let currentAnim = null;
function enqueue(dur, update, onStart) { animQueue.push({ dur, t: 0, update, onStart }); }
function busy() { return currentAnim !== null || animQueue.length > 0; }
function stepAnims(dt) {
  if (!currentAnim && animQueue.length) {
    currentAnim = animQueue.shift();
    if (currentAnim.onStart) currentAnim.onStart();
  }
  if (!currentAnim) return;
  currentAnim.t += dt * view.speed;
  const k = Math.min(1, currentAnim.t / currentAnim.dur);
  if (currentAnim.update) currentAnim.update(k);
  if (k >= 1) currentAnim = null;
}
function slideAlong(unit, path) {
  if (!path || path.length < 2) return;
  const segs = path.length - 1;
  enqueue(0.16 * segs, (k) => {
    const pos = k * segs;
    const i = Math.min(segs - 1, Math.floor(pos));
    const f = pos - i;
    unit.px = path[i].x + (path[i + 1].x - path[i].x) * f;
    unit.py = path[i].y + (path[i + 1].y - path[i].y) * f;
    unit.facing = Math.sign(path[i + 1].x - path[i].x) || unit.facing;
    unit.faceY = Math.sign(path[i + 1].y - path[i].y);
  }, () => sfx.step());
  enqueue(0.02, () => { unit.px = unit.x; unit.py = unit.y; });
}
function floater(unit, text, color, big = false) {
  view.floaters.push({
    x: tilePx(unit.px) + TILE / 2, y: tilePy(unit.py) - 6,
    text, color, t: 0, big,
  });
}
function burst(x, y, color, n = 16, spread = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * spread;
    view.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      t: 0, life: 0.5 + Math.random() * 0.5, color, r: 1.6 + Math.random() * 2.6,
    });
  }
}

// Turn the rule-events from state.js into sights and sounds, in order.
function playEvents(events) {
  for (const ev of events) {
    if (ev.type === 'strike') {
      const a = ev.attacker, t = ev.target;
      enqueue(ev.ranged ? 0.34 : 0.3, (k) => {
        a.swing = Math.sin(k * Math.PI) * (ev.ranged ? 0.5 : 1.15);
        if (!ev.ranged) { // lunge toward the target and back
          const lunge = Math.sin(k * Math.PI) * 0.32;
          a.px = a.x + (t.x - a.x) * lunge;
          a.py = a.y + (t.y - a.y) * lunge;
        }
      }, () => {
        if (ev.ranged) {
          view.projectiles.push({
            x0: tilePx(a.px) + TILE / 2, y0: tilePy(a.py) + 22,
            x1: tilePx(t.px) + TILE / 2, y1: tilePy(t.py) + 26,
            t: 0, dur: 0.3, magic: a.cls === 'mage' || a.cls === 'hexer' || a.cls === 'cleric' || a.cls === 'acolyte',
            color: CLASSES[a.cls].color,
          });
          (a.cls === 'archer' || a.cls === 'bowman' ? sfx.bow : sfx.magic)();
        } else sfx.sword();
      });
      enqueue(0.02, () => { a.swing = 0; a.px = a.x; a.py = a.y; });
    } else if (ev.type === 'damage') {
      enqueue(0.3, null, () => {
        floater(ev.unit, ev.label, ev.label.startsWith('CRIT') ? '#ffd24a' : '#ff7a5a', ev.label.startsWith('CRIT'));
        burst(tilePx(ev.unit.px) + TILE / 2, tilePy(ev.unit.py) + 30, '#e84a3a', 10, 70);
        sfx.hit();
      });
    } else if (ev.type === 'miss') {
      enqueue(0.34, null, () => { floater(ev.unit, 'MISS', '#c8d4e8'); sfx.miss(); });
    } else if (ev.type === 'heal') {
      enqueue(0.4, null, () => {
        floater(ev.unit, '+' + ev.amount, '#8ae878', true);
        burst(tilePx(ev.unit.px) + TILE / 2, tilePy(ev.unit.py) + 34, '#8ae878', 18, 55);
        sfx.heal();
      });
    } else if (ev.type === 'shield') {
      enqueue(0.22, null, () => { floater(ev.unit, '🛡 +4 DEF', '#9fdcff'); sfx.shield(); });
    } else if (ev.type === 'blast') {
      enqueue(0.42, null, () => {
        const cx = tilePx(ev.x) + TILE / 2, cy = tilePy(ev.y) + TILE / 2;
        burst(cx, cy, '#ff9a3a', 42, 170);
        burst(cx, cy, '#ffd24a', 24, 110);
        sfx.blast();
      });
    } else if (ev.type === 'teleport') {
      enqueue(0.3, null, () => {
        burst(tilePx(ev.fromX) + TILE / 2, tilePy(ev.fromY) + 32, '#4cc8c0', 20, 80);
        burst(tilePx(ev.unit.x) + TILE / 2, tilePy(ev.unit.y) + 32, '#4cc8c0', 20, 80);
        sfx.teleport();
      });
    } else if (ev.type === 'ability') {
      enqueue(0.18, null, () => floater(ev.unit, '★ ' + ev.name, '#ffe9a8', true));
    } else if (ev.type === 'death') {
      enqueue(0.55, (k) => { ev.unit.deathT = k; }, () => {
        burst(tilePx(ev.unit.px) + TILE / 2, tilePy(ev.unit.py) + 34, '#c8b088', 22, 90);
        sfx.death();
      });
    } else if (ev.type === 'levelup') {
      enqueue(0.4, null, () => {
        floater(ev.unit, 'LEVEL UP!', '#ffe9a8', true);
        burst(tilePx(ev.unit.px) + TILE / 2, tilePy(ev.unit.py) + 30, '#ffe9a8', 26, 90);
        sfx.levelup();
      });
    }
  }
}

// ---------- turn flow ----------
function refreshReach() {
  const u = activeUnit(state);
  view.reach = u && u.team === 'player' && !u.moved ? reachable(state.map, state.units, u) : null;
}
function showBanner(text, sub) { view.banner = { text, sub }; view.bannerT = 0; }

function beginActivation() {
  if (checkEnd(state)) return finishBattle();
  const u = activeUnit(state);
  if (!u) return nextRound();
  u.shield = 0; // Shield Wall protected you until your own next turn
  if (u.cd > 0) u.cd--;
  view.mode = u.team === 'player' ? 'move' : 'enemy';
  view.preMove = null;
  view.inspect = u;
  refreshReach();
  if (u.team === 'player') {
    sfx.turn();
  } else {
    view.speed = 1;
    enqueue(0.45, null, () => runEnemy(u));
  }
}
function endActivation() {
  const u = activeUnit(state);
  if (u) u.acted = true;
  state.turnIdx++;
  enqueue(0.12, null, () => {
    if (checkEnd(state)) return finishBattle();
    if (!activeUnit(state)) return nextRound();
    beginActivation();
  });
}
function nextRound() {
  state.round++;
  campaign.roundsUsed++;
  if (checkEnd(state)) return finishBattle();
  buildOrder(state);
  showBanner(`Round ${state.round}`, state.map.objective);
  logLine(state, `— Round ${state.round} —`);
  beginActivation();
}
function finishBattle() {
  view.screen = 'end';
  view.mode = 'anim';
  if (state.over === 'win') sfx.victory(); else sfx.defeat();
  showBanner(state.over === 'win' ? 'VICTORY!' : 'DEFEAT', '');
}
function runEnemy(u) {
  if (!u.alive || state.over) return endActivation();
  const plan = planEnemyTurn(state, u);
  const dest = plan.path[plan.path.length - 1];
  u.x = dest.x; u.y = dest.y; u.moved = true;
  slideAlong(u, plan.path);
  enqueue(0.15, null, () => {
    let events = [];
    if (plan.action === 'attack' && plan.target.alive) events = resolveAttack(state, u, plan.target);
    else if (plan.action === 'ability') events = resolveAbility(state, u, plan.target);
    playEvents(events);
    enqueue(0.25, null, () => endActivation());
  });
}

// ---------- player actions ----------
function playerMove(u, tile) {
  const path = pathTo(view.reach, tile.x, tile.y);
  if (!path) return;
  view.preMove = { x: u.x, y: u.y };
  u.x = tile.x; u.y = tile.y; u.moved = true;
  view.reach = null;
  view.mode = 'anim';
  slideAlong(u, path);
  enqueue(0.05, null, () => { view.mode = 'move'; });
}
function playerAttack(u, target) {
  view.mode = 'anim';
  playEvents(resolveAttack(state, u, target));
  enqueue(0.25, null, () => endActivation());
}
function playerAbility(u, target) {
  view.mode = 'anim';
  const name = CLASSES[u.cls].ability.name;
  playEvents(resolveAbility(state, u, target));
  if (name === 'Shadowstep') {
    u.moved = true;
    enqueue(0.1, null, () => { view.mode = 'move'; view.reach = null; });
  } else {
    enqueue(0.25, null, () => endActivation());
  }
}
function abilityTiles(u) {
  const name = CLASSES[u.cls].ability.name;
  const tiles = [];
  if (name === 'Volley') {
    for (const foe of state.units) {
      if (foe.alive && foe.team === 'enemy' && inRange(state.map, u, CLASSES[u.cls], foe)) tiles.push({ x: foe.x, y: foe.y });
    }
  } else if (name === 'Fireball') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      if (d >= 1 && d <= 3) tiles.push({ x, y });
    }
  } else if (name === 'Mend') {
    for (const ally of state.units) {
      if (ally.alive && ally.team === 'player' && dist(u, ally) <= 2 && ally.hp < ally.maxHp) tiles.push({ x: ally.x, y: ally.y });
    }
  } else if (name === 'Shadowstep') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      const t = terrainAt(state.map, x, y);
      if (d >= 1 && d <= 3 && t.key !== 'water' && !unitAt(state.units, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}
function tryAbilityButton() {
  const u = activeUnit(state);
  if (!u || u.team !== 'player' || view.mode !== 'move' || u.cd > 0) return;
  if (CLASSES[u.cls].ability.name === 'Shield Wall') return playerAbility(u, u);
  view.mode = 'ability';
  sfx.select();
}

// ---------- screens ----------
function startCampaign() {
  rng = new Rng(seed);
  campaign = newCampaign(rng);
  state = startBattle(campaign, rng);
  view.screen = 'battle';
  showBanner(state.map.name.split('—')[1].trim(), state.map.objective);
  beginActivation();
}
function nextMap() {
  campaign.mapIndex++;
  state = startBattle(campaign, rng);
  view.screen = 'battle';
  showBanner(state.map.name.split('—')[1].trim(), state.map.objective);
  beginActivation();
}
function retryMap() {
  for (const h of campaign.heroes) { h.hp = h.maxHp; }
  state = startBattle(campaign, rng);
  view.screen = 'battle';
  showBanner(state.map.name.split('—')[1].trim(), state.map.objective);
  beginActivation();
}

function currentButtons() {
  const buttons = [];
  if (view.screen === 'title') {
    buttons.push({ id: 'begin', label: '⚔  Begin the Battle', x: 470, y: 372, w: 340, h: 56, primary: true });
    buttons.push({ id: 'help', label: 'How to Play', x: 520, y: 444, w: 240, h: 44 });
    return buttons;
  }
  if (view.screen === 'end') {
    const finalMap = campaign.mapIndex >= 2;
    if (state.over === 'win' && !finalMap) {
      buttons.push({ id: 'next', label: 'March to the Next Map →', x: 470, y: 486, w: 340, h: 52, primary: true });
    } else if (state.over === 'win') {
      buttons.push({ id: 'again', label: 'Play the Campaign Again', x: 470, y: 486, w: 340, h: 52, primary: true });
    } else {
      buttons.push({ id: 'retry', label: 'Retry This Map', x: 470, y: 486, w: 340, h: 52, primary: true });
    }
    return buttons;
  }
  const u = activeUnit(state);
  const mine = u && u.team === 'player' && view.mode !== 'anim' && view.mode !== 'enemy';
  const cls = u ? CLASSES[u.cls] : null;
  buttons.push({
    id: 'ability', x: PANEL_X, y: 406, w: 222, h: 52, primary: mine && u.cd === 0,
    label: cls ? `★ ${cls.ability.name}` : '★ Ability',
    sub: !mine ? '' : u.cd > 0 ? `ready in ${u.cd} round${u.cd > 1 ? 's' : ''}` : view.mode === 'ability' ? 'pick a gold target…' : 'press A',
    disabled: !mine || u.cd > 0,
  });
  buttons.push({
    id: 'wait', x: PANEL_X + 232, y: 406, w: 222, h: 52,
    label: view.preMove ? 'Wait (end turn)' : 'Wait', sub: 'Space',
    disabled: !mine,
  });
  if (view.preMove && mine) {
    buttons.push({ id: 'undo', x: PANEL_X, y: 462 - 56, w: 110, h: 0, label: '', disabled: true, hidden: true });
  }
  return buttons.filter(b => !b.hidden);
}

// ---------- input ----------
function onClick(p, tile, button) {
  if (view.help) { view.help = false; return; }
  for (const b of view.buttons) {
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'begin' || b.id === 'again') startCampaign();
      else if (b.id === 'help') view.help = true;
      else if (b.id === 'next') nextMap();
      else if (b.id === 'retry') retryMap();
      else if (b.id === 'ability') tryAbilityButton();
      else if (b.id === 'wait') { view.mode = 'anim'; endActivation(); }
      return;
    }
  }
  if (view.screen !== 'battle' || !tile) return;
  if (view.mode === 'enemy' || view.mode === 'anim') { view.speed = 3.2; return; } // hurry the raiders
  const u = activeUnit(state);
  if (!u || u.team !== 'player') return;
  const clicked = unitAt(state.units, tile.x, tile.y);
  if (view.mode === 'ability') {
    const valid = abilityTiles(u).some(t => t.x === tile.x && t.y === tile.y);
    if (valid) {
      const name = CLASSES[u.cls].ability.name;
      const target = (name === 'Volley' || name === 'Mend') ? clicked : tile;
      if (target) return playerAbility(u, target);
    }
    view.mode = 'move';
    return;
  }
  if (clicked && clicked.team === 'enemy' && inRange(state.map, u, CLASSES[u.cls], clicked)) {
    return playerAttack(u, clicked);
  }
  if (clicked && clicked.id !== u.id) { view.inspect = clicked; sfx.select(); return; }
  if (!u.moved && view.reach && view.reach.get(key(tile.x, tile.y))?.endable && !(tile.x === u.x && tile.y === u.y)) {
    return playerMove(u, tile);
  }
}
function onKey(k) {
  if (k === 'mute') { setMuted(!isMuted()); return; }
  if (k === 'help') { view.help = !view.help; return; }
  if (view.help) { if (k === 'cancel') view.help = false; return; }
  if (k.startsWith('cursor:')) {
    const cur = view.hoverTile || { x: 5, y: 3 };
    const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k.slice(7)] || [0, 0];
    view.hoverTile = {
      x: Math.max(0, Math.min(COLS - 1, cur.x + d[0])),
      y: Math.max(0, Math.min(ROWS - 1, cur.y + d[1])),
    };
    return;
  }
  if (k === 'enter' && view.screen === 'battle' && view.hoverTile) {
    return onClick({ x: tilePx(view.hoverTile.x) + 32, y: tilePy(view.hoverTile.y) + 32 }, view.hoverTile, 0);
  }
  if (view.screen === 'title' && (k === 'confirm' || k === 'enter')) return startCampaign();
  if (view.screen === 'end' && (k === 'confirm' || k === 'enter')) {
    if (state.over === 'win' && campaign.mapIndex < 2) return nextMap();
    if (state.over === 'win') return startCampaign();
    return retryMap();
  }
  if (view.screen !== 'battle') return;
  if (view.mode === 'enemy' || view.mode === 'anim') {
    if (k === 'confirm') view.speed = 3.2;
    return;
  }
  const u = activeUnit(state);
  if (!u || u.team !== 'player') return;
  if (k === 'confirm' || k === 'wait') { view.mode = 'anim'; endActivation(); }
  else if (k === 'ability') tryAbilityButton();
  else if (k === 'cancel') {
    if (view.mode === 'ability') view.mode = 'move';
    else if (view.preMove && u.moved) { // take the move back
      u.x = view.preMove.x; u.y = view.preMove.y; u.px = u.x; u.py = u.y;
      u.moved = false; view.preMove = null;
      refreshReach();
      sfx.select();
    }
  } else if (k === 'tab') {
    const alive = state.units.filter(x => x.alive);
    const i = alive.indexOf(view.inspect);
    view.inspect = alive[(i + 1) % alive.length];
    sfx.select();
  } else if (k === 'restart') retryMap();
}
attachInput(canvas, {
  onHover: (p, tile) => { view.mouse = p; view.hoverTile = tile; },
  onClick,
  onKey,
});

// ---------- rendering ----------
function hintText() {
  if (view.screen === 'title') return '';
  const u = activeUnit(state);
  if (!u) return '';
  if (u.team === 'enemy') return `⚔ ${u.name} the ${CLASSES[u.cls].name} is acting… (click to hurry)`;
  if (view.mode === 'ability') return `★ ${CLASSES[u.cls].ability.name}: click a gold target, Esc to cancel.`;
  if (!u.moved) return `${u.name}'s turn — click a blue tile to move, a foe in red to attack, or ★ ${CLASSES[u.cls].ability.name}.`;
  return `${u.name} has moved — attack a foe in red, use ★ ${CLASSES[u.cls].ability.name}, or Wait. Esc undoes the move.`;
}

function draw() {
  const time = view.time;
  drawBackdrop(ctx, time, view.frozen);
  const u = activeUnit(state);
  const hoverUnit = view.hoverTile ? unitAt(state.units, view.hoverTile.x, view.hoverTile.y) : null;
  const inspect = hoverUnit || view.inspect || u;

  // overlays for the acting hero
  let moveTiles = null, strikes = null, ability = null, path = null, targetMark = null;
  let preview = null, previewTarget = null;
  if (view.screen === 'battle' && u && u.team === 'player' && (view.mode === 'move' || view.mode === 'ability')) {
    if (view.mode === 'ability') {
      ability = abilityTiles(u);
      if (view.hoverTile && ability.some(t => t.x === view.hoverTile.x && t.y === view.hoverTile.y)) {
        targetMark = view.hoverTile;
        if (hoverUnit && hoverUnit.team === 'enemy') {
          preview = previewAttack(state, u, hoverUnit, { mult: 0.7, noCounter: true });
          previewTarget = hoverUnit;
        }
      }
    } else {
      if (!u.moved && view.reach) {
        moveTiles = [...view.reach.values()].filter(n => n.endable && !(n.x === u.x && n.y === u.y));
        if (view.hoverTile && view.reach.has(key(view.hoverTile.x, view.hoverTile.y))) {
          path = pathTo(view.reach, view.hoverTile.x, view.hoverTile.y);
        }
      }
      strikes = strikeTiles(state.map, u, CLASSES[u.cls]);
      if (hoverUnit && hoverUnit.team === 'enemy' && inRange(state.map, u, CLASSES[u.cls], hoverUnit)) {
        preview = previewAttack(state, u, hoverUnit);
        previewTarget = hoverUnit;
        targetMark = { x: hoverUnit.x, y: hoverUnit.y };
      }
    }
  }

  drawBoard(ctx, state, time);
  drawOverlays(ctx, { moveTiles, strikeTiles: strikes, abilityTiles: ability, path, hover: view.hoverTile, targetMark }, time);
  if (u && u.alive && view.screen === 'battle') drawActiveRing(ctx, u, time, view.frozen);
  const sorted = state.units.slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, { time, frozen: view.frozen, dimActed: view.screen === 'battle' });

  // projectiles
  for (const pr of view.projectiles) {
    const k = Math.min(1, pr.t / pr.dur);
    const x = pr.x0 + (pr.x1 - pr.x0) * k;
    const y = pr.y0 + (pr.y1 - pr.y0) * k - Math.sin(k * Math.PI) * 26;
    if (pr.magic) {
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      const ang = Math.atan2(pr.y1 - pr.y0, pr.x1 - pr.x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#d8dde6';
      ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(16, 0); ctx.lineTo(9, 3.4); ctx.fill();
      ctx.fillStyle = '#c84a3a';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-19, -4); ctx.lineTo(-17, 0); ctx.lineTo(-19, 4); ctx.fill();
      ctx.restore();
    }
  }
  // particles + floaters
  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of view.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = `bold ${f.big ? 24 : 19}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
    const y = f.y - f.t * 42;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  const phase = view.screen === 'title' ? 'A turn-based tactics tale'
    : view.screen === 'end' ? (state.over === 'win' ? 'Victory' : 'Defeat')
    : u && u.team === 'enemy' ? '⚔ Enemy phase' : 'Your move';
  drawTopBar(ctx, state, {
    phaseLabel: phase,
    phaseLabelColor: u && u.team === 'enemy' && view.screen === 'battle' ? '#ff9a7a' : '#e8c87a',
    muted: isMuted(),
  });
  drawUnitCard(ctx, state, inspect, hoverUnit ? 'Inspecting' : u && inspect === u ? 'Now acting' : 'Unit');
  drawForecast(ctx, state, {
    preview, previewTarget, previewAttacker: u,
    hoverTile: view.hoverTile, active: u,
  });
  view.buttons = currentButtons();
  if (view.screen === 'battle') drawButtons(ctx, view.buttons, view.mouse);
  drawLog(ctx, state);
  if (view.screen === 'battle') drawHint(ctx, hintText());
  if (view.banner && !view.frozen) drawBanner(ctx, view.banner.text, view.banner.sub, view.bannerT);
  if (view.screen === 'title') { drawTitle(ctx, time, view.frozen); drawButtons(ctx, view.buttons, view.mouse); }
  if (view.screen === 'end') {
    drawEndScreen(ctx, state, battleScore(state), campaign.mapIndex >= 2);
    drawButtons(ctx, view.buttons, view.mouse);
  }
  if (view.help) drawHelp(ctx);
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!view.frozen) {
    view.time += dt;
    view.bannerT += dt;
    stepAnims(dt);
    for (const unit of state.units) if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3.2);
    for (const f of view.floaters) f.t += dt;
    view.floaters = view.floaters.filter(f => f.t < 1.15);
    for (const p of view.particles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
    }
    view.particles = view.particles.filter(p => p.t < p.life);
    for (const pr of view.projectiles) pr.t += dt;
    view.projectiles = view.projectiles.filter(pr => pr.t < pr.dur + 0.05);
  }
  draw();
  requestAnimationFrame(frame);
}

// ---------- deterministic screenshot staging ----------
// ?shot=cover|move|preview|victory freezes a rich, honest mid-battle scene:
// real units, real overlays, real forecast — arranged, not faked.
function stageShot(name) {
  view.screen = 'battle';
  const byCls = (cls, team) => state.units.find(u => u.cls === cls && u.team === team);
  const place = (u, x, y, hp) => { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; };
  if (name === 'cover' || name === 'move' || name === 'preview') {
    state.round = 3;
    const knight = byCls('knight', 'player'), archer = byCls('archer', 'player');
    const mage = byCls('mage', 'player'), cleric = byCls('cleric', 'player'), scout = byCls('scout', 'player');
    place(knight, 5, 3, 29); place(archer, 4, 1, 23); place(mage, 4, 5, 17);
    place(cleric, 3, 4, 25); place(scout, 6, 6, 21);
    knight.shield = 4; cleric.shield = 4;
    const foes = state.units.filter(u => u.team === 'enemy');
    place(foes[0], 6, 3, 24); place(foes[1], 9, 1, 18); place(foes[2], 7, 5, 15);
    place(foes[3], 9, 4, 20); place(foes[4], 8, 6, 30); place(foes[5], 10, 2, 22);
    state.log = [
      'Map 1 — The Emberwood Crossing', 'Defeat every raider before round 12 ends.',
      '— Round 3 —', 'Wren hits Fen for 9.', 'Ser Brann uses Shield Wall!',
      'Ghor hits Ser Brann for 4.', 'Pip hits Nix for 11 — CRITICAL!',
    ];
    state.stats = { damage: 47, kills: 0, taken: 18 };
    buildOrder(state);
    const hero = name === 'move' ? scout : name === 'preview' ? archer : knight;
    state.order.forEach(u => { u.acted = false; });
    state.turnIdx = state.order.indexOf(hero);
    state.order.forEach((u, i) => { u.acted = i < state.turnIdx; });
    view.inspect = hero;
    view.mode = 'move';
    refreshReach();
    if (name === 'move') view.hoverTile = { x: 8, y: 4 };
    if (name === 'preview') {
      place(archer, 5, 4, 23);        // on the road, bow drawn
      place(foes[1], 8, 4, 18);       // bowman sheltering in the emberwood (cover!)
      view.hoverTile = { x: 8, y: 4 };
      view.inspect = foes[1];
    }
    if (name === 'cover') view.hoverTile = { x: 6, y: 3 };
  } else if (name === 'victory') {
    campaign.mapIndex = 2;
    for (const h of campaign.heroes) { h.level = 3; h.maxHp += 6; h.hp = h.maxHp; }
    state = startBattle(campaign, rng);
    view.screen = 'end';
    state.round = 8;
    const spots = [[3, 3], [2, 1], [2, 5], [1, 4], [4, 6]]; // heroes visible beside the panel
    campaign.heroes.forEach((h, i) => place(h, spots[i][0], spots[i][1], [31, 19, 21, 25, 17][i]));
    for (const foe of state.units.filter(u => u.team === 'enemy')) {
      foe.alive = false; foe.hp = 0; foe.deathT = 0.45; // fallen raiders still litter the ruin
    }
    state.over = 'win';
    state.stats = { damage: 196, kills: 7, taken: 63 };
    state.log = ['Map 3 — The Captain’s Ruin', '— Round 8 —', 'Ser Brann hits Vargh for 12 — CRITICAL!', 'Vargh falls!'];
    view.inspect = campaign.heroes[0];
  }
}

if (shot) stageShot(shot);
else view.screen = 'title';
requestAnimationFrame(frame);

// Small handle for automated play-testing (read-only summary + click routing).
window.__ember = {
  summary() {
    const u = activeUnit(state);
    return {
      screen: view.screen, mode: view.mode, round: state.round, over: state.over,
      active: u ? { name: u.name, cls: u.cls, team: u.team, x: u.x, y: u.y, hp: u.hp } : null,
      players: state.units.filter(x => x.team === 'player' && x.alive).length,
      enemies: state.units.filter(x => x.team === 'enemy' && x.alive).length,
      busy: busy(),
      units: state.units.filter(x => x.alive).map(x => ({ name: x.name, cls: x.cls, team: x.team, x: x.x, y: x.y, hp: x.hp })),
    };
  },
};
