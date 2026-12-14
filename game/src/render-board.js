// render-board.js — painting the battlefield of Emberfall Banner.
// Every tile is drawn procedurally: meadow grass, emberwood trees, hill
// contours, a flowing river, broken ruins and a cobbled road, each with
// seeded per-tile variation so the board looks hand-placed, not stamped.
// Move/attack overlays are translucent washes with bright rims, so the
// terrain underneath always stays readable.

import { TILE, COLS, ROWS, BOARD_X, BOARD_Y, terrainAt } from './maps.js';
import { decorRng } from './rng.js';

export const tilePx = (x) => BOARD_X + x * TILE;
export const tilePy = (y) => BOARD_Y + y * TILE;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function paintMeadow(ctx, x, y, rng, tone) {
  const g = ctx.createLinearGradient(x, y, x, y + TILE);
  g.addColorStop(0, tone ? '#5d7d3a' : '#648544');
  g.addColorStop(1, tone ? '#4e6c31' : '#557539');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = 'rgba(140,180,90,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const gx = x + 6 + rng.next() * (TILE - 12);
    const gy = y + 10 + rng.next() * (TILE - 14);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + rng.range(-3, 3), gy - 6, gx + rng.range(-5, 5), gy - 9);
    ctx.stroke();
  }
  if (rng.next() < 0.3) { // a scatter of tiny wildflowers
    ctx.fillStyle = rng.pick(['#e8d878', '#e8a8c8', '#f2f2e8']);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + 8 + rng.next() * 48, y + 8 + rng.next() * 48, 1.8, 0, 7);
      ctx.fill();
    }
  }
}

function paintTree(ctx, cx, cy, s, rng) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(cx + 3, cy + 12 * s, 13 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(cx - 2.4 * s, cy + 2 * s, 4.8 * s, 12 * s);
  const layers = [['#2e5a2a', 17, 0], ['#3a6e34', 13.5, -9], ['#47823e', 9.5, -17]];
  for (const [color, r, dy] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - r * s, cy + dy * s + 8 * s);
    ctx.lineTo(cx + rng.range(-2, 2) * s, cy + dy * s - r * 1.15 * s);
    ctx.lineTo(cx + r * s, cy + dy * s + 8 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,190,90,0.75)'; // ember flecks in the canopy
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx + rng.range(-9, 9) * s, cy + rng.range(-18, 2) * s, 1.5, 0, 7);
    ctx.fill();
  }
}

function paintHill(ctx, x, y, rng) {
  paintMeadow(ctx, x, y, rng, true);
  const cx = x + TILE / 2, cy = y + TILE / 2 + 6;
  const shades = ['#7a8a4a', '#8a9a54', '#9aa860'];
  shades.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy - i * 6, 27 - i * 7, 15 - i * 3.4, 0, Math.PI, 0);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(90,80,50,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(cx, cy - 12, 13, 7, 0, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#8d8578';
  ctx.beginPath(); ctx.ellipse(cx + 16, cy + 8, 6, 4, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#a39a8a';
  ctx.beginPath(); ctx.ellipse(cx - 18, cy + 10, 5, 3.4, -0.3, 0, 7); ctx.fill();
}

function paintWater(ctx, x, y, rng, time, map, tx, ty) {
  const g = ctx.createLinearGradient(x, y, x + TILE, y + TILE);
  g.addColorStop(0, '#2a6a9a'); g.addColorStop(1, '#1e5280');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = 'rgba(180,225,255,0.55)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const wy = y + 14 + i * 18 + Math.sin(time * 1.6 + tx + i * 2) * 2.5;
    const wx = x + 8 + ((rng.next() * 20 + time * 14) % 26);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 8, wy - 4, wx + 16, wy);
    ctx.stroke();
  }
  // sandy banks where water meets land
  ctx.fillStyle = 'rgba(216,196,150,0.8)';
  const bank = (dx, dy, w, h) => {
    const t = terrainAt(map, tx + dx, ty + dy);
    if (t && t.key !== 'water' && t.key !== 'bridge') ctx.fillRect(x + (dx < 0 ? 0 : dx > 0 ? TILE - 5 : 0), y + (dy < 0 ? 0 : dy > 0 ? TILE - 5 : 0), w, h);
  };
  bank(-1, 0, 5, TILE); bank(1, 0, 5, TILE); bank(0, -1, TILE, 5); bank(0, 1, TILE, 5);
}

function paintRuin(ctx, x, y, rng) {
  paintMeadow(ctx, x, y, rng, true);
  ctx.fillStyle = '#9a958c';
  ctx.fillRect(x + 6, y + TILE - 16, TILE - 12, 9); // broken slab floor
  ctx.fillStyle = '#b0aa9e';
  ctx.fillRect(x + 6, y + TILE - 16, TILE - 12, 3);
  const pillar = (px, h) => {
    ctx.fillStyle = '#a8a296';
    ctx.fillRect(px, y + TILE - 14 - h, 9, h);
    ctx.fillStyle = '#c0bab0';
    ctx.fillRect(px - 1.5, y + TILE - 17 - h, 12, 4);
    ctx.strokeStyle = 'rgba(70,66,60,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 3, y + TILE - 14 - h); ctx.lineTo(px + 5, y + TILE - 20); ctx.stroke();
  };
  pillar(x + 10, 30 + rng.next() * 10);
  pillar(x + TILE - 20, 16 + rng.next() * 12);
  ctx.fillStyle = '#8d887e'; // fallen block
  ctx.save();
  ctx.translate(x + 32, y + TILE - 12); ctx.rotate(0.25);
  ctx.fillRect(-8, -4, 16, 8);
  ctx.restore();
  ctx.fillStyle = 'rgba(90,140,70,0.7)'; // moss
  ctx.beginPath(); ctx.ellipse(x + 14, y + 16, 7, 4, 0.3, 0, 7); ctx.fill();
}

function paintRoad(ctx, x, y, rng, bridge) {
  if (bridge) {
    ctx.fillStyle = '#2a6a9a'; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#8d8578'; ctx.fillRect(x, y + 8, TILE, TILE - 16);
    ctx.fillStyle = '#a39a8a'; ctx.fillRect(x, y + 8, TILE, 5); ctx.fillRect(x, y + TILE - 13, TILE, 5);
  } else {
    paintMeadow(ctx, x, y, rng, true);
    ctx.fillStyle = '#b09a72';
    ctx.fillRect(x, y + 7, TILE, TILE - 14);
    ctx.fillStyle = '#c2ab80';
    ctx.fillRect(x, y + 7, TILE, 4); ctx.fillRect(x, y + TILE - 11, TILE, 4);
  }
  ctx.fillStyle = 'rgba(90,78,58,0.55)'; // cobbles / planks
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(x + 8 + rng.next() * 48, y + 14 + rng.next() * 36, rng.range(3.5, 6), rng.range(2.4, 4), rng.next(), 0, 7);
    ctx.fill();
  }
}

export function drawBoard(ctx, state, time) {
  const { map } = state;
  // frame + drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, BOARD_X - 8, BOARD_Y - 6, COLS * TILE + 16, ROWS * TILE + 18, 12); ctx.fill();
  ctx.fillStyle = '#2c2418';
  rr(ctx, BOARD_X - 8, BOARD_Y - 10, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = '#c8a45a'; ctx.lineWidth = 2;
  rr(ctx, BOARD_X - 8, BOARD_Y - 10, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();

  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const x = tilePx(tx), y = tilePy(ty);
      const t = terrainAt(map, tx, ty);
      const rng = decorRng(tx, ty, state.campaign.mapIndex * 17 + 3);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, TILE, TILE); ctx.clip();
      if (t.key === 'plain') paintMeadow(ctx, x, y, rng, (tx + ty) % 2 === 0);
      else if (t.key === 'forest') {
        paintMeadow(ctx, x, y, rng, true);
        paintTree(ctx, x + 18, y + 34, 0.92, rng);
        paintTree(ctx, x + 45, y + 26, 1.08, rng);
        paintTree(ctx, x + 33, y + 48, 0.8, rng);
      } else if (t.key === 'hill') paintHill(ctx, x, y, rng);
      else if (t.key === 'water') paintWater(ctx, x, y, rng, time, map, tx, ty);
      else if (t.key === 'ruin') paintRuin(ctx, x, y, rng);
      else if (t.key === 'road') paintRoad(ctx, x, y, rng, false);
      else if (t.key === 'bridge') paintRoad(ctx, x, y, rng, true);
      ctx.restore();
      ctx.strokeStyle = 'rgba(20,30,16,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
  }
}

// Translucent reach washes: blue for movement, red for striking, gold for
// ability targets. Rims stay bright so the board reads through them.
export function drawOverlays(ctx, view, time) {
  const pulse = 0.1 + Math.sin(time * 3.2) * 0.035; // washes stay sheer: terrain reads through
  const wash = (tiles, fill, rim) => {
    for (const t of tiles) {
      const x = tilePx(t.x), y = tilePy(t.y);
      ctx.fillStyle = fill;
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
    }
  };
  if (view.moveTiles) wash(view.moveTiles, `rgba(70,150,255,${pulse + 0.04})`, 'rgba(150,205,255,0.9)');
  if (view.strikeTiles) wash(view.strikeTiles, `rgba(255,70,55,${pulse})`, 'rgba(255,140,120,0.8)');
  if (view.abilityTiles) wash(view.abilityTiles, `rgba(255,196,64,${pulse + 0.08})`, 'rgba(255,220,140,0.9)');
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,190,0.95)';
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = tilePx(p.x) + TILE / 2, cy = tilePy(p.y) + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = view.path[view.path.length - 1];
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath(); ctx.arc(tilePx(end.x) + TILE / 2, tilePy(end.y) + TILE / 2, 5, 0, 7); ctx.fill();
  }
  if (view.hover) {
    const x = tilePx(view.hover.x), y = tilePy(view.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    rr(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 6); ctx.stroke();
  }
  if (view.targetMark) {
    const x = tilePx(view.targetMark.x) + TILE / 2, y = tilePy(view.targetMark.y) + TILE / 2;
    ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y, 24 + Math.sin(time * 5) * 2, 0, 7); ctx.stroke();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * 20, y + dy * 20);
      ctx.lineTo(x + dx * 30, y + dy * 30);
      ctx.stroke();
    }
  }
}
