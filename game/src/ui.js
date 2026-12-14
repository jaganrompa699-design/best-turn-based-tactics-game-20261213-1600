// ui.js — all chrome around the board in Emberfall Banner: the initiative
// bar, the unit card, the damage forecast, action buttons, the battle log,
// phase banners, help, and the victory/defeat screens. Drawing only —
// main.js owns the state and input.js routes the clicks these buttons get.

import { CLASSES } from './units.js';
import { terrainAt } from './maps.js';

export const PANEL_X = 806;
export const PANEL_W = 454;

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(24,19,13,0.92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(200,164,90,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
  if (title) {
    ctx.fillStyle = '#e8c87a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(title.toUpperCase(), x + 14, y + 21);
    ctx.strokeStyle = 'rgba(200,164,90,0.3)';
    ctx.beginPath(); ctx.moveTo(x + 14, y + 27); ctx.lineTo(x + w - 14, y + 27); ctx.stroke();
  }
}

export function drawBackdrop(ctx, time, frozen) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#241a10');
  g.addColorStop(0.55, '#1a140d');
  g.addColorStop(1, '#120d08');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % 1280;
    const speed = 9 + (i % 5) * 4;
    const y = frozen ? (seed * 3.1) % 720 : 720 - ((seed + time * speed) % 760);
    const sway = frozen ? 0 : Math.sin(time * 0.9 + i) * 9;
    ctx.fillStyle = `rgba(255,${150 + (i % 4) * 24},70,${0.24 + (i % 3) * 0.14})`;
    ctx.beginPath(); ctx.arc(x + sway, y, 1.3 + (i % 3) * 0.7, 0, 7); ctx.fill();
  }
}

export function drawTopBar(ctx, state, view) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2d894';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('EMBERFALL BANNER', 20, 34);
  ctx.fillStyle = '#c8b088';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(state.map.name, 322, 34);
  // round + objective, right of the title block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f2d894';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(`Round ${Math.min(state.round, state.map.rounds)} / ${state.map.rounds}`, 788, 30);
  ctx.fillStyle = '#a89878';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText(state.map.objective, 788, 50);
  ctx.textAlign = 'left';

  // initiative bar: who acts, in order, active unit enlarged and lit
  const y = 58, chip = 40, gap = 5;
  ctx.fillStyle = '#a89878';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('TURN', 20, y + 12);
  ctx.fillText('ORDER', 20, y + 25);
  state.order.forEach((u, i) => {
    const x = 64 + i * (chip + gap);
    if (x + chip > 792) return;
    const cls = CLASSES[u.cls];
    const isActive = i === state.turnIdx && u.alive;
    ctx.globalAlpha = !u.alive ? 0.25 : u.acted ? 0.45 : 1;
    ctx.fillStyle = isActive ? '#4a3a1a' : 'rgba(36,28,18,0.95)';
    ctx.beginPath(); ctx.roundRect(x, y - (isActive ? 4 : 0), chip, 30 + (isActive ? 8 : 0), 7); ctx.fill();
    ctx.strokeStyle = isActive ? '#ffe9a8' : u.team === 'player' ? 'rgba(90,190,255,0.7)' : 'rgba(255,90,70,0.7)';
    ctx.lineWidth = isActive ? 2.6 : 1.6;
    ctx.beginPath(); ctx.roundRect(x, y - (isActive ? 4 : 0), chip, 30 + (isActive ? 8 : 0), 7); ctx.stroke();
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(x + 13, y + 13, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1408';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(cls.icon, x + 13, y + 17);
    ctx.fillStyle = '#e8dcc0';
    ctx.font = 'bold 10.5px Georgia, serif';
    ctx.fillText(`${u.hp}`, x + 29, y + 17);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  });
  // phase label + mute state at panel top
  ctx.fillStyle = view.phaseLabelColor || '#e8c87a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(view.phaseLabel || '', PANEL_X + 4, 34);
  ctx.fillStyle = '#a89878';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText(view.muted ? 'Sound off (M)' : 'Sound on (M)   ·   Help (H)', PANEL_X + 4, 54);
}

function statLine(ctx, x, y, label, value) {
  ctx.fillStyle = '#a89878';
  ctx.font = '12px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#f0e4c8';
  ctx.font = 'bold 13.5px Georgia, serif';
  ctx.fillText(value, x + 62, y);
}

export function drawUnitCard(ctx, state, unit, heading) {
  const x = PANEL_X, y = 66, w = PANEL_W, h = 172;
  panel(ctx, x, y, w, h, heading);
  if (!unit) {
    ctx.fillStyle = '#a89878'; ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('Hover a unit to inspect it.', x + 14, y + 58);
    return;
  }
  const cls = CLASSES[unit.cls];
  ctx.fillStyle = cls.color;
  ctx.beginPath(); ctx.arc(x + 36, y + 62, 21, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? '#5abeff' : '#ff5a46'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#1c1408';
  ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(cls.icon, x + 36, y + 70);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6ead0';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(unit.name, x + 68, y + 56);
  ctx.fillStyle = '#c8b088';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`${cls.name}${unit.team === 'player' ? ' · Level ' + unit.level : ' · Raider'}`, x + 68, y + 76);
  // HP bar
  const bw = w - 28, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 90, bw, 15, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#5ec850' : frac > 0.25 ? '#e8b64c' : '#e84a3a';
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(x + 14, y + 90, bw * frac, 15, 5); ctx.fill(); }
  ctx.fillStyle = '#fff8e8';
  ctx.font = 'bold 11.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, x + w / 2, y + 102);
  ctx.textAlign = 'left';
  const range = cls.minRange === cls.maxRange ? `${cls.maxRange}` : `${cls.minRange}–${cls.maxRange}`;
  statLine(ctx, x + 14, y + 128, 'ATK', `${unit.atk}`);
  statLine(ctx, x + 128, y + 128, 'DEF', `${unit.def}${unit.shield ? ' +' + unit.shield : ''}`);
  statLine(ctx, x + 242, y + 128, 'MOVE', `${unit.move / 2}`);
  statLine(ctx, x + 348, y + 128, 'RANGE', range);
  ctx.fillStyle = '#b8a888';
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillText(cls.blurb, x + 14, y + 150);
  const label = `★ ${cls.ability.name}${unit.cd ? ` (ready in ${unit.cd})` : ' — ready'}: `;
  ctx.fillStyle = unit.cd === 0 ? '#ffe9a8' : '#8a7a5c';
  ctx.font = 'bold 12.5px Georgia, serif';
  const labelW = ctx.measureText(label).width; // measure in the bold font it is drawn in
  ctx.fillText(label, x + 14, y + 167);
  ctx.fillStyle = '#b8a888';
  ctx.font = '12px Georgia, serif';
  ctx.fillText(cls.ability.desc, x + 16 + labelW, y + 167);
}

export function drawForecast(ctx, state, view) {
  const x = PANEL_X, y = 246, w = PANEL_W, h = 150;
  if (view.preview && view.previewTarget) {
    const p = view.preview, t = view.previewTarget;
    panel(ctx, x, y, w, h, `Forecast — ${view.previewAttacker.name} → ${t.name}`);
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillStyle = p.hit >= 80 ? '#8ae878' : p.hit >= 60 ? '#e8c85a' : '#ff9a6a';
    ctx.fillText(`${p.hit}%`, x + 16, y + 66);
    ctx.font = '12px Georgia, serif'; ctx.fillStyle = '#a89878';
    ctx.fillText('to hit', x + 18, y + 84);
    ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = '#f6ead0';
    ctx.fillText(`${p.dmgLo}–${p.dmgHi}`, x + 128, y + 66);
    ctx.font = '12px Georgia, serif'; ctx.fillStyle = '#a89878';
    ctx.fillText(`damage · crit ${p.crit}%`, x + 130, y + 84);
    ctx.font = 'bold 17px Georgia, serif';
    if (p.base >= t.hp) { ctx.fillStyle = '#ff7a5a'; ctx.fillText('☠ LETHAL', x + 300, y + 62); }
    else { ctx.fillStyle = '#c8b088'; ctx.fillText(`foe HP ${t.hp}`, x + 300, y + 62); }
    let ly = y + 108;
    ctx.font = '12.5px Georgia, serif';
    for (const note of p.notes.slice(0, 2)) {
      ctx.fillStyle = '#9fd8a8';
      ctx.fillText('• ' + note, x + 16, ly);
      ly += 17;
    }
    if (p.counter) {
      ctx.fillStyle = '#ffab8a';
      ctx.fillText(`⚔ Counter: ${p.counter.hit}% to hit for ~${p.counter.dmg}`, x + 16, ly);
    } else if (p.notes.length < 2) {
      ctx.fillStyle = '#8a9a78';
      ctx.fillText('No counter-attack — out of their reach.', x + 16, ly);
    }
    return;
  }
  // otherwise: terrain card for the hovered / active tile
  const tile = view.hoverTile || (view.active ? { x: view.active.x, y: view.active.y } : null);
  panel(ctx, x, y, w, h, 'Ground');
  if (!tile) return;
  const t = terrainAt(state.map, tile.x, tile.y);
  ctx.fillStyle = '#f6ead0';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(t.name, x + 16, y + 58);
  ctx.fillStyle = '#c8b088';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(t.desc, x + 16, y + 82);
  ctx.fillStyle = '#a89878';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Blue = move · Red = strike range · Gold = ability. Click a foe in', x + 16, y + 112);
  ctx.fillText('range to attack; hover first to see the forecast. Tab cycles units.', x + 16, y + 130);
}

export function drawButtons(ctx, buttons, mouse) {
  for (const b of buttons) {
    const hover = mouse && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
    ctx.globalAlpha = b.disabled ? 0.42 : 1;
    ctx.fillStyle = b.primary ? (hover ? '#8a6524' : '#6e501c') : (hover ? '#3d3020' : '#2c2316');
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.primary ? '#ffe9a8' : 'rgba(200,164,90,0.6)';
    ctx.lineWidth = b.primary ? 2.2 : 1.5;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.stroke();
    ctx.fillStyle = '#f6ead0';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    if (b.sub) {
      ctx.fillStyle = '#c8b088';
      ctx.font = '11px Georgia, serif';
      ctx.fillText(b.sub, b.x + b.w / 2, b.y + b.h / 2 + 17);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

export function drawLog(ctx, state) {
  const x = PANEL_X, y = 470, w = PANEL_W, h = 150;
  panel(ctx, x, y, w, h, 'Battle log');
  ctx.font = '12.5px Georgia, serif';
  const lines = state.log.slice(-7);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f0e4c8' : '#a89878';
    ctx.fillText(line.length > 62 ? line.slice(0, 61) + '…' : line, x + 14, y + 50 + i * 15.5);
  });
}

export function drawHint(ctx, text) {
  ctx.fillStyle = 'rgba(24,19,13,0.92)';
  ctx.beginPath(); ctx.roundRect(12, 618, 784, 92, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(200,164,90,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(12, 618, 784, 92, 10); ctx.stroke();
  ctx.fillStyle = '#f0e4c8';
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.fillText(text, 28, 650);
  ctx.fillStyle = '#a89878';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Click blue tile to move · click foe in red to attack · ★ ability · Space = wait · Esc = cancel · H = help · M = mute', 28, 676);
  ctx.fillText('Forest & ruins give cover · hills extend ranged reach · roads are fast but exposed · only the Scout swims.', 28, 695);
}

export function drawBanner(ctx, text, sub, t) {
  const a = Math.min(1, t * 3) * (t > 1.15 ? Math.max(0, 1 - (t - 1.15) * 2.4) : 1);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(14,10,6,0.78)';
  ctx.fillRect(0, 300, 1280, 118);
  ctx.strokeStyle = '#c8a45a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 300); ctx.lineTo(1280, 300); ctx.moveTo(0, 418); ctx.lineTo(1280, 418); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d894';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(text, 640, 362);
  if (sub) {
    ctx.fillStyle = '#c8b088';
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText(sub, 640, 394);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,8,5,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 92, 700, 536, 'How to play — Emberfall Banner');
  const lines = [
    ['Goal', 'Win all 3 maps. Defeat every raider before the round limit.'],
    ['Turn order', 'Units act one at a time by speed (bar at top). Gold ring = acting now.'],
    ['Move', 'Click a blue tile. Roads are cheap, forest/hills dear, rivers block'],
    ['', 'everyone but the Scout, who swims. Bodies block passage.'],
    ['Attack', 'After moving (or instead), click a foe in red strike range. Hover'],
    ['', 'first: the forecast shows hit %, damage, crit and counter-attack.'],
    ['Terrain', 'Forest +2 DEF / −15% to be hit · Ruin +3 DEF / −10% · Hill +1 DEF'],
    ['', 'and +1 range for ranged units · Road/bridge fast but exposed.'],
    ['Flanking', 'The Scout deals +4 and crits 30% from behind or with an ally pinning.'],
    ['Abilities', '★ button, then a gold target. Shield Wall, Volley, Fireball (friendly'],
    ['', 'fire!), Mend, Shadowstep. Each has a cooldown in rounds.'],
    ['Keys', 'Space/Enter wait or confirm · Esc cancel · Tab inspect next unit'],
    ['', 'H help · M mute · Click/Space speeds the enemy phase.'],
    ['Campaign', 'Heroes keep levels between maps and recover 45% HP. Kills grant EXP.'],
  ];
  let y = 150;
  for (const [k, v] of lines) {
    ctx.fillStyle = '#e8c87a'; ctx.font = 'bold 14.5px Georgia, serif';
    ctx.fillText(k, 322, y);
    ctx.fillStyle = '#e8dcc0'; ctx.font = '14.5px Georgia, serif';
    ctx.fillText(v, 440, y);
    y += 27;
  }
  ctx.fillStyle = '#a89878'; ctx.font = 'italic 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Click or press H / Esc to close', 640, 600);
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, state, score, finalMap) {
  ctx.fillStyle = 'rgba(10,8,5,0.48)'; // the field you won on stays visible
  ctx.fillRect(0, 0, 1280, 720);
  const win = state.over === 'win';
  panel(ctx, 340, 128, 600, 448, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#f2d894' : '#ff9a7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(win ? (finalMap ? 'THE BANNER STANDS!' : 'VICTORY!') : 'THE BANNER FALLS', 640, 210);
  ctx.fillStyle = '#c8b088';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(win
    ? (finalMap ? 'Captain Vargh is beaten and the Emberwood is free.' : `${state.map.name.split('—')[1].trim()} is yours. The banner marches on.`)
    : 'The raiders hold the field… this time.', 640, 242);
  const rows = [
    ['Rounds taken', `${score.rounds} / ${state.map.rounds}`],
    ['Heroes standing', `${score.survivors} of 5  (${score.hpLeft} HP left)`],
    ['Raiders defeated', `${score.kills}`],
    ['Damage dealt', `${score.damage}`],
    ['Battle score', `${score.total}`],
  ];
  let y = 292;
  for (const [k, v] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a89878'; ctx.font = '15px Georgia, serif';
    ctx.fillText(k, 440, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f6ead0'; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(v, 840, y);
    ctx.strokeStyle = 'rgba(200,164,90,0.25)';
    ctx.beginPath(); ctx.moveTo(440, y + 9); ctx.lineTo(840, y + 9); ctx.stroke();
    y += 38;
  }
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, time, frozen) {
  ctx.fillStyle = 'rgba(10,8,5,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d894';
  ctx.font = 'bold 74px Georgia, serif';
  ctx.shadowColor = 'rgba(255,150,50,0.55)'; ctx.shadowBlur = 26;
  ctx.fillText('EMBERFALL BANNER', 640, 218);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Five heroes. Three battlefields. One banner that must not fall.', 640, 256);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = '#c8b088';
  ctx.fillText('Turn-based tactics: initiative order, terrain cover, flanking, abilities that combine.', 640, 292);
  ctx.fillText('Knight · Archer · Mage · Cleric · Scout  —  against the raiders of Captain Vargh.', 640, 318);
  ctx.textAlign = 'left';
}
