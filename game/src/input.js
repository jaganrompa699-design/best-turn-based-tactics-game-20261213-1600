// input.js — mouse and keyboard for Emberfall Banner.
// Translates raw events into board tiles and named commands; main.js decides
// what they mean in the current phase. Canvas coordinates are scaled so the
// game works at any window size.

import { TILE, COLS, ROWS, BOARD_X, BOARD_Y } from './maps.js';

export function attachInput(canvas, handlers) {
  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  const toTile = (p) => {
    const x = Math.floor((p.x - BOARD_X) / TILE);
    const y = Math.floor((p.y - BOARD_Y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    handlers.onHover(p, toTile(p));
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    handlers.onClick(p, toTile(p), event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const k = event.key;
    if (k === 'Tab') { event.preventDefault(); handlers.onKey('tab'); }
    else if (k === ' ') { event.preventDefault(); handlers.onKey('confirm'); }
    else if (k === 'Enter') { event.preventDefault(); handlers.onKey('enter'); }
    else if (k.startsWith('Arrow')) { event.preventDefault(); handlers.onKey('cursor:' + k.slice(5).toLowerCase()); }
    else if (k === 'Escape') handlers.onKey('cancel');
    else if (k === 'h' || k === 'H') handlers.onKey('help');
    else if (k === 'm' || k === 'M') handlers.onKey('mute');
    else if (k === 'a' || k === 'A') handlers.onKey('ability');
    else if (k === 'w' || k === 'W') handlers.onKey('wait');
    else if (k === 'r' || k === 'R') handlers.onKey('restart');
  });
}
