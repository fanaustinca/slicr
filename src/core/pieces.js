// Every shape is a list of [x, y, z] cells. Flat shapes have y = 0 everywhere.
// Written as rows of a plan ('11/01'); multi-layer shapes separate layers with '|', bottom first.
const DEFS = {
  dot: '1', duo: '11', tri: '111', bend: '11/10',
  quad: '1111', square: '11/11', ell: '111/100', jay: '111/001', tee: '111/010', ess: '011/110', zed: '110/011',
  five: '11111', bigL: '111/100/100', you: '101/111', pee: '11/11/10', plus: '010/111/010', stairs: '100/110/011', brick: '111/111',
  slab: '111/111/111',
  // multi-layer pieces
  post: '1|1', tower: '1|1|1', hook: '11|10', step: '110/000|011/000', corner: '11/10|10/00', arch: '101|111', wedge: '11/11|10/00', cube: '11/11|11/11',
};

function parse(def) {
  const cells = [];
  def.split('|').forEach((layer, y) => layer.split('/').forEach((row, z) => [...row].forEach((c, x) => { if (c === '1') cells.push([x, y, z]); })));
  return cells;
}
const order = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
const key = (cells) => cells.map((c) => c.join()).sort().join(';');
// Quarter turns. y spins the piece on the spot, x tips it towards you, z rolls it sideways.
const TURN = { y: ([x, y, z]) => [-z, y, x], x: ([x, y, z]) => [x, -z, y], z: ([x, y, z]) => [-y, x, z] };

/** Turns a set of cells n quarter turns around an axis. The cell order is kept, so per-cell extras such as gems stay put. */
export function rotateCells(cells, axis = 'y', n = 1) {
  let r = cells;
  for (let i = 0; i < n; i++) r = r.map(TURN[axis]);
  const m = [0, 1, 2].map((k) => Math.min(...r.map((c) => c[k])));
  return r.map((c) => [c[0] - m[0], c[1] - m[1], c[2] - m[2]]);
}

/** Every distinct way a piece can stand, nearest first: [{ cells, ops }], where ops are the turns that get there ('yyx'). */
const known = new Map();
export function orientations(cells) {
  const id = cells.map((c) => c.join()).join(';');
  if (known.has(id)) return known.get(id);
  const seen = new Set([key(cells)]), out = [{ cells, ops: '' }];
  for (let i = 0; i < out.length; i++) for (const ax of 'yxz') {
    const c = rotateCells(out[i].cells, ax), k = key(c);
    if (!seen.has(k)) { seen.add(k); out.push({ cells: c, ops: out[i].ops + ax }); }
  }
  if (known.size > 4000) known.clear();
  known.set(id, out); return out;
}

export const SHAPES = {};
function define(id, cells) {
  const rots = orientations(rotateCells(cells.slice().sort(order), 'y', 0)).map((o) => o.cells);
  return (SHAPES[id] = { id, rots, size: cells.length, flat: cells.every((p) => p[1] === 0) });
}
for (const [id, def] of Object.entries(DEFS)) define(id, parse(def));
/** Registers a made-to-measure shape (used for lifeline pieces) and returns its id. */
export function customShape(cells) {
  const c = rotateCells(cells, 'y', 0), id = 'cut:' + key(c);
  if (!SHAPES[id]) define(id, c);
  return id;
}

export const POOLS = {
  easy: { dot: 3, duo: 5, tri: 5, bend: 7, square: 6, ell: 5, jay: 5, tee: 5, ess: 3, zed: 3, quad: 4 },
  mid: { dot: 2, duo: 3, tri: 5, bend: 6, square: 6, ell: 6, jay: 6, tee: 6, ess: 4, zed: 4, quad: 4, five: 2, bigL: 3, you: 2, pee: 4, plus: 1.5, stairs: 1.5, brick: 3 },
  hard: { dot: 1.5, duo: 2, tri: 4, bend: 5, square: 6, ell: 6, jay: 6, tee: 6, ess: 4, zed: 4, quad: 5, five: 4, bigL: 5, you: 3, pee: 5, plus: 2, stairs: 2, brick: 6, slab: 2 },
  tough4: { dot: 1, duo: 2, tri: 4, bend: 5, square: 6, ell: 7, jay: 7, tee: 6, ess: 5, zed: 5, quad: 6, pee: 2.5, bigL: 1.5, you: 1 },
  abyss: { dot: 1, tri: 3, bend: 4, square: 5, ell: 5, jay: 5, tee: 5, ess: 4, zed: 4, quad: 5, five: 4, bigL: 4, you: 2, pee: 5, plus: 2, stairs: 2, brick: 6, slab: 3, tower: 2, hook: 4, step: 4, corner: 4, arch: 3, wedge: 4, cube: 4 },
  deep: { dot: 2, duo: 3, tri: 4, bend: 5, square: 5, ell: 5, jay: 5, tee: 5, ess: 3, zed: 3, quad: 5, five: 3, bigL: 3, pee: 4, brick: 5, slab: 2, post: 3, tower: 1.5, hook: 4, step: 2.5, corner: 3, arch: 2, wedge: 2.5, cube: 2 },
};
export function weighted(rng, pool) {
  const e = Object.entries(pool);
  let t = e.reduce((s, x) => s + x[1], 0) * rng();
  for (const [k, w] of e) { t -= w; if (t <= 0) return k; }
  return e[0][0];
}
