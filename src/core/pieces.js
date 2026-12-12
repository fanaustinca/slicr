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
const norm = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0])), mz = Math.min(...cells.map((c) => c[2]));
  return cells.map(([x, y, z]) => [x - mx, y, z - mz]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
};
const key = (cells) => cells.map((c) => c.join()).join(';');

export const SHAPES = {};
for (const [id, def] of Object.entries(DEFS)) {
  const rots = [];
  let c = norm(parse(def));
  for (let i = 0; i < 4; i++) {
    rots.push(c);
    c = norm(c.map(([x, y, z]) => [-z, y, x]));
  }
  const uniq = [];
  const seen = new Set();
  rots.forEach((r, i) => { if (!seen.has(key(r))) { seen.add(key(r)); uniq.push(i); } });
  SHAPES[id] = { id, rots, uniq, size: rots[0].length, flat: rots[0].every((p) => p[1] === 0) };
}

/** Rotates one set of cells a quarter turn while keeping the cell order (so per-cell extras such as gems stay put). */
export function rotateCells(cells) {
  const r = cells.map(([x, y, z]) => [-z, y, x]);
  const mx = Math.min(...r.map((c) => c[0])), mz = Math.min(...r.map((c) => c[2]));
  return r.map(([x, y, z]) => [x - mx, y, z - mz]);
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
