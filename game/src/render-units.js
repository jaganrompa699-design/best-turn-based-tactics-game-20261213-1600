// render-units.js — drawing the little soldiers of Emberfall Banner.
// Each class reads at a glance by silhouette: the Knight's tower shield, the
// Archer's tall bow, the Mage's pointed hat and orb staff, the Cleric's
// white-gold robe and sun mace, the Scout's hood and twin daggers. Raiders
// wear the same shapes in ash and rust; Captain Vargh looms larger, caped
// and crowned. Team rings, HP bars and class badges sit under/over each.

import { TILE } from './maps.js';
import { CLASSES } from './units.js';
import { tilePx, tilePy } from './render-board.js';

function shadow(ctx, cx, cy, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy, w, w * 0.34, 0, 0, 7); ctx.fill();
}

function body(ctx, cx, cy, s, cls, team) {
  // cloak / robe: a tapered bell shape, wider for armoured classes
  const wide = cls.weapon === 'sword' || cls.weapon === 'axe' || cls.weapon === 'greatsword';
  const w = (wide ? 15 : 12.5) * s;
  const g = ctx.createLinearGradient(cx, cy - 26 * s, cx, cy + 14 * s);
  g.addColorStop(0, cls.color);
  g.addColorStop(1, cls.cloak);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + 14 * s);
  ctx.quadraticCurveTo(cx - w * 0.92, cy - 12 * s, cx - 6 * s, cy - 20 * s);
  ctx.lineTo(cx + 6 * s, cy - 20 * s);
  ctx.quadraticCurveTo(cx + w * 0.92, cy - 12 * s, cx + w, cy + 14 * s);
  ctx.quadraticCurveTo(cx, cy + 18 * s, cx - w, cy + 14 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  // belt + chest emblem
  ctx.fillStyle = 'rgba(40,26,14,0.85)';
  ctx.fillRect(cx - w * 0.78, cy + 1 * s, w * 1.56, 3.4 * s);
  ctx.fillStyle = team === 'player' ? '#ffe9a8' : '#ff9a7a';
  ctx.beginPath(); ctx.arc(cx, cy - 9 * s, 3.2 * s, 0, 7); ctx.fill();
}

function head(ctx, cx, cy, s, cls, unit) {
  const hy = cy - 27 * s;
  ctx.fillStyle = cls.skin;
  ctx.beginPath(); ctx.arc(cx, hy, 7.4 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.stroke();
  const f = unit.facing || 1;
  ctx.fillStyle = '#2a2018'; // eyes, looking the way the unit faces
  ctx.beginPath(); ctx.arc(cx + f * 2.6 * s - 2 * s, hy - 0.5 * s, 1.05 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + f * 2.6 * s + 2.4 * s, hy - 0.5 * s, 1.05 * s, 0, 7); ctx.fill();
  if (unit.cls === 'knight' || unit.cls === 'brute' || unit.cls === 'captain') {
    // helm with crest; the captain's is a spiked crown-helm
    ctx.fillStyle = unit.team === 'player' ? '#c8ccd4' : '#4a4a54';
    ctx.beginPath(); ctx.arc(cx, hy - 1 * s, 8.2 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 8.2 * s, hy - 2.4 * s, 16.4 * s, 2.6 * s);
    ctx.fillStyle = cls.color;
    if (unit.cls === 'captain') {
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 4.4 * s - 2 * s, hy - 7 * s);
        ctx.lineTo(cx + i * 4.4 * s, hy - (13 - Math.abs(i) * 2) * s);
        ctx.lineTo(cx + i * 4.4 * s + 2 * s, hy - 7 * s);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, hy - 10.5 * s, 3.4 * s, 5.5 * s, 0, 0, 7);
      ctx.fill();
    }
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = cls.cloak; // tall pointed hat, slightly bent
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, hy - 4 * s);
    ctx.quadraticCurveTo(cx - 2 * s, hy - 26 * s, cx + 7 * s, hy - 30 * s);
    ctx.quadraticCurveTo(cx + 4 * s, hy - 16 * s, cx + 10 * s, hy - 4 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = cls.color;
    ctx.fillRect(cx - 10 * s, hy - 6 * s, 20 * s, 3 * s);
  } else if (unit.cls === 'scout' || unit.cls === 'skirmisher') {
    ctx.fillStyle = cls.cloak; // deep hood
    ctx.beginPath(); ctx.arc(cx, hy - 1.5 * s, 9.4 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 9.4 * s, hy - 1.5 * s);
    ctx.quadraticCurveTo(cx, hy + 7 * s, cx + 9.4 * s, hy - 1.5 * s);
    ctx.quadraticCurveTo(cx, hy + 2 * s, cx - 9.4 * s, hy - 1.5 * s);
    ctx.fill();
  } else if (unit.cls === 'cleric' || unit.cls === 'acolyte') {
    ctx.fillStyle = cls.color; // circlet with a sun disc
    ctx.fillRect(cx - 7.6 * s, hy - 6.4 * s, 15.2 * s, 3 * s);
    ctx.beginPath(); ctx.arc(cx, hy - 9.5 * s, 3.6 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 1.4 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 4.4 * s, hy - 9.5 * s + Math.sin(a) * 4.4 * s);
      ctx.lineTo(cx + Math.cos(a) * 6.4 * s, hy - 9.5 * s + Math.sin(a) * 6.4 * s);
      ctx.stroke();
    }
  } else { // archer / bowman: hair + headband
    ctx.fillStyle = unit.team === 'player' ? '#6b4a26' : '#2e2620';
    ctx.beginPath(); ctx.arc(cx, hy - 2 * s, 7.8 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = cls.color;
    ctx.fillRect(cx - 7.8 * s, hy - 4.6 * s, 15.6 * s, 2.8 * s);
  }
}

function weapon(ctx, cx, cy, s, cls, unit, swing) {
  const f = unit.facing || 1;
  const hx = cx + f * 11 * s, hy = cy - 8 * s;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(f * swing);
  ctx.scale(f, 1);
  if (cls.weapon === 'sword' || cls.weapon === 'greatsword') {
    const len = cls.weapon === 'greatsword' ? 30 : 23;
    ctx.fillStyle = '#d8dde6';
    ctx.beginPath();
    ctx.moveTo(0, -2.2 * s); ctx.lineTo(len * s, -1.2 * s); ctx.lineTo((len + 5) * s, 0);
    ctx.lineTo(len * s, 1.2 * s); ctx.lineTo(0, 2.2 * s);
    ctx.fill();
    ctx.fillStyle = '#8a6a34'; ctx.fillRect(-1.6 * s, -5 * s, 3.2 * s, 10 * s);
    ctx.fillStyle = '#5a4020'; ctx.fillRect(-6 * s, -1.8 * s, 5 * s, 3.6 * s);
  } else if (cls.weapon === 'axe') {
    ctx.fillStyle = '#6b4a26'; ctx.fillRect(-1.6 * s, -14 * s, 3.2 * s, 26 * s);
    ctx.fillStyle = '#b8bcc4';
    ctx.beginPath();
    ctx.moveTo(0, -15 * s);
    ctx.quadraticCurveTo(13 * s, -12 * s, 12 * s, -1 * s);
    ctx.quadraticCurveTo(6 * s, -5 * s, 0, -4 * s);
    ctx.fill();
  } else if (cls.weapon === 'bow') {
    ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.arc(0, 0, 16 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.1 * s;
    const ex = Math.cos(1.25) * 16 * s, ey = Math.sin(1.25) * 16 * s;
    ctx.beginPath(); ctx.moveTo(ex, -ey); ctx.lineTo(ex - swing * 14 * s, 0); ctx.lineTo(ex, ey); ctx.stroke();
    if (swing > 0.15) { // nocked arrow while drawing
      ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 1.8 * s;
      ctx.beginPath(); ctx.moveTo(ex - swing * 14 * s, 0); ctx.lineTo(17 * s, 0); ctx.stroke();
    }
  } else if (cls.weapon === 'staff') {
    ctx.fillStyle = '#5a4028'; ctx.fillRect(-1.6 * s, -26 * s, 3.2 * s, 40 * s);
    const glow = 0.6 + Math.sin(performance.now() / 280 + unit.bobSeed * 9) * 0.4;
    ctx.fillStyle = cls.color;
    ctx.shadowColor = cls.color; ctx.shadowBlur = 12 * glow;
    ctx.beginPath(); ctx.arc(0, -29 * s, 5 * s, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-1.6 * s, -30.6 * s, 1.7 * s, 0, 7); ctx.fill();
  } else if (cls.weapon === 'mace') {
    ctx.fillStyle = '#6b4a26'; ctx.fillRect(-1.6 * s, -4 * s, 3.2 * s, 16 * s);
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.arc(0, -9 * s, 5.4 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c8a43a'; ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5 * s, -9 * s + Math.sin(a) * 5 * s);
      ctx.lineTo(Math.cos(a) * 8 * s, -9 * s + Math.sin(a) * 8 * s);
      ctx.stroke();
    }
  } else if (cls.weapon === 'daggers') {
    ctx.fillStyle = '#d8dde6';
    for (const dy of [-6, 5]) {
      ctx.beginPath();
      ctx.moveTo(0, dy * s - 1.6 * s); ctx.lineTo(14 * s, dy * s); ctx.lineTo(0, dy * s + 1.6 * s);
      ctx.fill();
      ctx.fillStyle = '#3a2c1c'; ctx.fillRect(-4.4 * s, dy * s - 1.6 * s, 4.4 * s, 3.2 * s);
      ctx.fillStyle = '#d8dde6';
    }
  }
  ctx.restore();

  // tower shield on the off-hand for knight / brute / captain
  if (unit.cls === 'knight' || unit.cls === 'brute' || unit.cls === 'captain') {
    const sx = cx - f * 13 * s, sy = cy - 4 * s;
    ctx.fillStyle = unit.team === 'player' ? '#b8c0cc' : '#55555f';
    ctx.beginPath();
    ctx.moveTo(sx - 7 * s, sy - 14 * s);
    ctx.lineTo(sx + 7 * s, sy - 14 * s);
    ctx.lineTo(sx + 7 * s, sy + 6 * s);
    ctx.quadraticCurveTo(sx, sy + 15 * s, sx - 7 * s, sy + 6 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 2 * s; ctx.stroke();
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(sx, sy - 3 * s, 3.4 * s, 0, 7); ctx.fill();
  }
}

export function drawUnit(ctx, unit, view) {
  const cls = CLASSES[unit.cls];
  const cx = tilePx(unit.px) + TILE / 2;
  const bob = view.frozen ? 0 : Math.sin(view.time * 2.2 + unit.bobSeed * 12) * 1.6;
  const cy = tilePy(unit.py) + TILE / 2 + 8 + bob;
  const s = unit.cls === 'captain' ? 1.3 : 1.08;
  const alpha = unit.alive ? 1 : Math.max(0, 1 - unit.deathT * 1.6);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha * (unit.acted && view.dimActed ? 0.62 : 1);
  if (!unit.alive) { ctx.translate(cx, cy + 10); ctx.rotate(0.5); ctx.translate(-cx, -cy - 10); }

  shadow(ctx, cx, tilePy(unit.py) + TILE - 9, 17 * s);
  // team ring under the feet
  ctx.strokeStyle = unit.team === 'player' ? 'rgba(90,190,255,0.95)' : 'rgba(255,90,70,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(cx, tilePy(unit.py) + TILE - 9, 19 * s, 7 * s, 0, 0, 7); ctx.stroke();

  if (unit.cls === 'captain') { // tattered cape behind the bulk
    ctx.fillStyle = '#3a1420';
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, cy - 20 * s);
    ctx.quadraticCurveTo(cx - 24 * s, cy + 8 * s, cx - 16 * s, cy + 17 * s);
    ctx.lineTo(cx + 16 * s, cy + 17 * s);
    ctx.quadraticCurveTo(cx + 24 * s, cy + 8 * s, cx + 13 * s, cy - 20 * s);
    ctx.fill();
  }
  body(ctx, cx, cy, s, cls, unit.team);
  weapon(ctx, cx, cy, s, cls, unit, unit.swing || 0);
  head(ctx, cx, cy, s, cls, unit);

  if (unit.flash > 0) { // hit flash
    ctx.globalAlpha = alpha * unit.flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy - 8 * s, 17 * s, 26 * s, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = alpha;
  }
  if (unit.shield > 0) { // Shield Wall bubble
    ctx.strokeStyle = 'rgba(140,220,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.ellipse(cx, cy - 9 * s, 22 * s, 30 * s, 0, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  if (!unit.alive) return;
  // HP bar + class badge
  const bw = 40, bx = cx - bw / 2, by = tilePy(unit.py) + 3;
  ctx.fillStyle = 'rgba(10,10,14,0.72)';
  ctx.beginPath(); ctx.roundRect(bx - 1, by - 1, bw + 2, 8, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5ec850' : frac > 0.25 ? '#e8b64c' : '#e84a3a';
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(bx, by, bw * frac, 6, 3); ctx.fill(); }
  ctx.fillStyle = cls.color;
  ctx.beginPath(); ctx.arc(bx - 8, by + 3, 7.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#1c1408';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(cls.icon, bx - 8, by + 3.5);
  if (unit.level > 1 && unit.team === 'player') {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 9px Georgia, serif';
    ctx.fillText('Lv' + unit.level, cx + bw / 2 + 11, by + 3.5);
  }
}

export function drawActiveRing(ctx, unit, time, frozen) {
  const cx = tilePx(unit.px) + TILE / 2;
  const cy = tilePy(unit.py) + TILE - 9;
  const r = 23 + (frozen ? 0 : Math.sin(time * 4) * 2.4);
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.38, 0, 0, 7); ctx.stroke();
  // bouncing chevron above the head
  const hy = tilePy(unit.py) - 8 + (frozen ? 0 : Math.sin(time * 4) * 3);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(cx - 8, hy); ctx.lineTo(cx + 8, hy); ctx.lineTo(cx, hy + 10);
  ctx.closePath(); ctx.fill();
}
