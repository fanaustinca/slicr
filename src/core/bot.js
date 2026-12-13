// Greedy player. Plays the menu demo, proves levels can be won, and sets their move targets.
import { orientations } from './pieces.js';
import { isFilled } from './game.js';
const GOAL_OF = { magma: 'magma', gear: 'gears', gift: 'gifts', rocket: 'rockets', hour: 'hours', storm: 'storms', spore: 'spores', flick: 'flicks', frost: 'frosts' };
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function rate(g, cells, x, y, z) {
  const put = cells.map(([cx, cy, cz]) => [x + cx, y + cy, z + cz]);
  const mine = new Set(put.map((p) => g.i(...p)));
  const goals = g.cfg.goals || {};
  let s = 0;
  for (const ly of new Set(put.map((p) => p[1]))) {
    let have = 0, lone = 0, pairs = 0, blocked = 0, gems = 0, ice = 0, bomb = 0, want = 0;
    const open = (ax, az) => g.inside(ax, ly, az) && !g.grid[g.i(ax, ly, az)] && !mine.has(g.i(ax, ly, az));
    for (const [ax, az, c] of g.layer(ly)) {
      if (isFilled(c) || mine.has(g.i(ax, ly, az))) { have++; if (c?.gem) gems++; if (c?.k === 'ice') ice++; if (c?.k === 'bomb') bomb++; if (c && goals[GOAL_OF[c.k]]) want++; continue; }
      if (c) { blocked++; continue; }
      let nb = 0; for (const [dx, dz] of DIR4) if (open(ax + dx, az + dz)) nb++;
      if (!nb) lone++; else if (nb === 1) pairs++;
    }
    const f = have / g.area;
    if (have === g.area) s += 60 + bomb * 10;
    s += f * f * 16 - lone * 4.5 - pairs * 0.6 - blocked * 5;
    if (goals.gems) s += gems * 6 * f;
    if (goals.bombs) s += bomb * 8 * f;
    if (goals.ice) s += ice * 5 * f;
    s += want * 6 * f;
  }
  for (const [ax, ay, az] of put) for (const [dx, dz] of DIR4) {
    const nb = g.at(ax + dx, ay, az + dz);
    if (nb?.k === 'hole') s += goals.holes || nb.hp === 1 ? 7 : 1.5;
    else if (nb?.k === 'vine') s += 1.2;
    else if (nb !== null && !mine.has(g.i(ax + dx, ay, az + dz))) s += 0.35;
  }
  return s + cells.length * 0.4;
}

export function bestMove(g, jitter = 0) {
  let best = null;
  g.tray.forEach((p, slot) => {
    if (!p) return;
    for (const { cells, ops } of orientations(p.cells)) {
      for (let y = 0; y < g.h; y++) for (let z = 0; z < g.n; z++) for (let x = 0; x < g.n; x++) {
        if (!g.canPlace(cells, x, y, z)) continue;
        const s = rate(g, cells, x, y, z) + Math.random() * jitter;
        if (!best || s > best.s) best = { s, slot, ops, x, y, z };
      }
    }
  });
  return best;
}

export const botMove = (g, m) => { for (const ax of m.ops) g.rotate(m.slot, ax); return g.place(m.slot, m.x, m.y, m.z); };
export function botTurn(g) {
  const m = bestMove(g);
  if (m) return botMove(g, m);
  if (g.powers.swap) return g.usePower('swap');
  if (g.powers.hammer) { const c = g.grid.filter(Boolean).sort((a, b) => (isFilled(a) ? 1 : 0) - (isFilled(b) ? 1 : 0))[0]; if (c) return g.usePower('hammer', c.x, c.y, c.z); }
  g.concede(); return null;
}
export function playOut(g, max = 600) { while (!g.over && g.moves < max) botTurn(g); return g; }
