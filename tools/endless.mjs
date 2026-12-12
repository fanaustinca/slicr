// How long do endless games last? Plays them with two bots: "quick" looks one piece ahead, "planner" works out the
// whole tray and wins a free power-up from a dare every so often, like a careful player.
// Usage: node tools/endless.mjs [games = 12] [mode = all] [cap = 500] [settings to try, as JSON]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Game, CLASSIC } from '../src/core/game.js';
import { botTurn, botMove } from '../src/core/bot.js';
import { orientations } from '../src/core/pieces.js';
import { makeRng } from '../src/core/rng.js';

const DARE_EVERY = 14;
const copy = (g) => Object.assign(Object.create(Game.prototype), g, { grid: g.grid.map((c) => c && { ...c }), tray: g.tray.map((p) => p && { ...p }), stats: { ...g.stats }, powers: { ...g.powers }, rng: makeRng(7), deal() {}, rescue: () => false, hazards() {}, checkStuck() {} });
/** Best k placements. Same idea as rate() in bot.js, on flat arrays because this runs millions of times. */
function top(g, k) {
  const { n, h } = g, A = n * n, occ = new Uint8Array(A * h), out = []; for (let i = 0; i < A * h; i++) occ[i] = g.grid[i] ? 1 : g.mask[i % A] ? 0 : 1;
  const score = (cells, x, y, z) => {
    let s = cells.length * 0.4, lo = 9, hi = 0; for (const c of cells) { occ[((y + c[1]) * n + z + c[2]) * n + x + c[0]] = 1; lo = Math.min(lo, c[1]); hi = Math.max(hi, c[1]); }
    for (let ly = y + lo; ly <= y + hi; ly++) {
      let have = 0, bad = 0; for (let az = 0, i = ly * A; az < n; az++) for (let ax = 0; ax < n; ax++, i++) { if (occ[i]) { have++; continue; } const nb = (ax && !occ[i - 1]) + (ax < n - 1 && !occ[i + 1]) + (az && !occ[i - n]) + (az < n - 1 && !occ[i + n]); if (!nb) bad += 4.5; else if (nb === 1) bad += 0.6; }
      const f = have / A; s += f * f * 16 - bad + (have === A ? 60 : 0);
    }
    for (const c of cells) occ[((y + c[1]) * n + z + c[2]) * n + x + c[0]] = 0;
    return s;
  };
  g.tray.forEach((p, slot) => { if (p) for (const { cells, ops } of orientations(p.cells)) { const X = Math.max(...cells.map((c) => c[0])), Y = Math.max(...cells.map((c) => c[1])), Z = Math.max(...cells.map((c) => c[2]));
    for (let y = 0; y < h - Y; y++) for (let z = 0; z < n - Z; z++) next: for (let x = 0; x < n - X; x++) { for (const c of cells) if (occ[((y + c[1]) * n + z + c[2]) * n + x + c[0]]) continue next; const s = score(cells, x, y, z); if (out.length < k || s > out.at(-1).s) { out.push({ s, slot, ops, x, y, z }); out.sort((p1, p2) => p2.s - p1.s); if (out.length > k) out.pop(); } } } });
  return out;
}
const value = (g) => { let s = -g.grid.filter(Boolean).length * 1.2 + g.clears * 22; for (let y = 0; y < g.h; y++) for (const [x, z, c] of g.layer(y)) if (!c && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g.at(x + a, y, z + b) === null)) s -= 3; return s; };
function plan(g, beam = [5, 3, 2]) {
  let best = null;
  const go = (s, d, first) => {
    const left = s.tray.filter(Boolean).length, ms = left && !s.over ? top(s, beam[d] ?? 1) : [];
    if (!ms.length) { const v = value(s) - left * 60; if (!best || v > best.v) best = { v, first }; return; }
    for (const m of ms) { const n = copy(s); botMove(n, m); go(n, d + 1, first || m); }
  };
  go(g, 0, null); return best?.first;
}
function turn(g) {
  const m = plan(g);
  if (m) { if (!botMove(g, m)) throw new Error("illegal move planned"); if (g.moves % DARE_EVERY === 0) g.powers[['hammer', 'prism', 'swap'][(g.moves / DARE_EVERY) % 3]]++; return; }
  if (g.powers.prism) { const ys = [...Array(g.h).keys()].sort((a, b) => g.layerCount(b) - g.layerCount(a)); for (const y of ys) { const f = [...g.layer(y)].find(([, , c]) => !c); if (f) { g.usePower('prism', f[0], y, f[1]); return; } } }
  botTurn(g);
}
const [N = 12, only = 'all', cap = 500] = [+process.argv[2] || 12, process.argv[3] || 'all', +process.argv[4] || 500], over = JSON.parse(process.argv[5] || '{}');
if (!isMainThread) {
  const { k, seed, bot } = workerData, g = new Game({ ...CLASSIC[k], ...over }, seed), f = bot === 'quick' ? botTurn : turn;
  while (!g.over && g.moves < cap) f(g);
  parentPort.postMessage({ m: g.moves, l: g.level, c: g.clears, p: g.score, live: !g.over });
} else {
  const jobs = []; for (const k in CLASSIC) if (only === 'all' || k === only) for (const bot of ['quick', 'planner']) for (let s = 1; s <= N; s++) jobs.push({ k, bot, seed: s * 31 });
  const res = {}; let at = 0;
  const work = async () => { while (at < jobs.length) { const j = jobs[at++]; (res[`${j.k} ${j.bot}`] ||= []).push(await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: j, argv: process.argv.slice(2) }).on('message', ok).on('error', no))); } };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, work));
  for (const [name, r] of Object.entries(res)) { r.sort((a, b) => a.m - b.m); const mid = r[r.length >> 1], live = r.filter((q) => q.live).length; console.log(name.padEnd(18), `pieces ${r[0].m} / ${mid.m} / ${r.at(-1).m}`.padEnd(26), `level ${mid.l}, layers ${mid.c}, score ${mid.p}`, live ? `(${live} of ${r.length} still alive at ${cap})` : ''); }
}
