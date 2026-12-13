// Turns game state and its step list into motion: springs, the exploded layer view, drag ghost, clears and all the juice.
import * as THREE from 'three';
import { LOOK } from './blocks.js';
import { P } from './fx.js';
import { THEMES } from './worlds.js';
import { SHAPES } from '../core/pieces.js';
import { isFilled } from '../core/game.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SPECIAL = { magma: 1, gear: 1, gift: 1, rocket: 1, hour: 1, storm: 1, spore: 1, flick: 1, frost: 1 }, TIP = [['x', 1], ['z', 3], ['x', 3], ['z', 1]], ROLL = [['z', 3], ['x', 3], ['z', 1], ['x', 1]];
const WHITE = new THREE.Color(1, 1, 1), GOLD = new THREE.Color('#ffb52a'), ICE = new THREE.Color('#bfe9ff'), FIRE = new THREE.Color('#ff7a1e'), LEAF = new THREE.Color('#8fd048'), BRASS = new THREE.Color('#f0b04a'), SNOW = new THREE.Color('#dff1ff'), SAND = new THREE.Color('#f0a840'), VOLT = new THREE.Color('#8fd0ff'), CAP = new THREE.Color('#ff9a3c'), MINT = new THREE.Color('#6dffc4'), LAMP = new THREE.Color('#3fd0ff'), FROST = new THREE.Color('#7fd0ff');
const KCOL = { ice: ICE, star: GOLD, bubble: ICE, bomb: FIRE, magma: FIRE, gear: BRASS, rocket: GOLD, hour: SAND, storm: VOLT, spore: CAP, flick: LAMP, frost: FROST };
const PARTY = ['#4db8ff', '#ffc23a', '#49e08c', '#ffffff', '#ff8a3a', '#6f8cff'].map((c) => new THREE.Color(c));
const GEMC = ['#5fe3ff', '#ffc93a', '#6dff9a', '#ff9a4a'].map((c) => new THREE.Color(c));

export class BoardView {
  constructor(stage, blocks, extras, fx, worlds, audio, hud) {
    Object.assign(this, { stage, blocks, extras, fx, worlds, audio, hud });
    this.ents = new Map(); this.queue = []; this.game = null; this.af = 0; this.active = 0; this.gap = 1.25; this.gapT = 1.25; this.whole = 0; this.wholeT = 0;
    this.drag = null; this.slots = []; this.trayFx = [{}, {}, {}]; this.surge = 0; this.show = 1; this.showT = 1; this.skin = null; this.motion = 1; this.silent = false; this.tool = null; this.toolCell = null; this.t = 0; this.dead = 0; this.speed = 1;
    this.color = new THREE.Color(); this.last = { x: 0, z: 0 };
  }
  get theme() { return this.worlds.theme; }
  look(k, hp) { return k === 'ice' ? (hp > 1 ? LOOK.ice : LOOK.cracked) : k === 'bomb' ? LOOK.bomb : k === 'star' ? LOOK.star : k === 'bubble' ? LOOK.bubble : SPECIAL[k] ? LOOK[k] : this.worlds.id === 'classic' && this.skin != null ? this.skin : this.theme.look; }
  col(c) { return this.theme.colors[c % 7]; }

  setGame(g, { intro = true, active = 0 } = {}) {
    this.game = g; this.queue.length = 0; this.ents.clear(); this.drag = null; this.tool = null; this.dead = 0; this.busy = 0;
    this.active = active; this.af = active; this.c = (g.n - 1) / 2;
    for (const c of g.grid) if (c) { const e = this.add(c); if (intro) { e.s = 0; e.delay = 0.15 + c.y * 0.12 + Math.random() * 0.25; } }
    this.trayFx = [0, 1, 2].map((i) => ({ in: intro ? -0.35 - i * 0.12 : 1 }));
    this.worlds.scale = g.n / 4; this.fits = null; this.updateBox();
  }
  /** The camera frames the part of the cube in use, so a low stack is shown large and a tall one still fits. */
  updateBox() {
    const g = this.game; if (!g) return; let top = 0; for (const c of g.grid) if (c) top = Math.max(top, c.y);
    const vis = this.wholeT ? g.h : Math.min(g.h, Math.max(3, top + 2)); this.stage.box = { n: g.n, h: vis + (vis > 1 ? this.gapT * 0.8 : 0), pad: 0.06 };
  }
  add(c) {
    const e = { id: c.id, k: c.k, c: c.c, gem: c.gem, hp: c.hp, x: c.x, y: c.y, z: c.z, px: c.x, py: c.y, pz: c.z, ox: 0, oy: 0, oz: 0, s: 1, sq: 0, sv: 0, flash: 0, glow: 0, seed: (c.id * 0.6180339) % 1, t: c.t, t0: c.t0, off: !!c.off, lv: c.off ? 0 : 1, delay: 0, vy: 0, falling: 0 };
    this.ents.set(c.id, e); return e;
  }
  // ---------------------------------------------------------- coordinates
  elev(y) { return y + this.gap * ss(0, 1, y - this.af) * (1 - this.whole); }
  world(x, y, z) { return [x - this.c, this.elev(y) + 0.5, z - this.c]; }
  layerAlpha(d) { const above = this.drag ? 0.07 : 0.15; const a = d > 0 ? 1 + (above - 1) * ss(0, 0.9, d) : 1 + (0.62 - 1) * ss(0, 1, -d); return a + (1 - a) * this.whole; }
  setActive(v, quiet) { const g = this.game; if (!g) return; v = clamp(v, 0, g.h - 1); if (v === this.active) return; this.active = v; if (!quiet) this.audio.sfx('layer', { gain: 0.32, rate: 0.8 + v * 0.09 }); this.hud.layerChanged?.(v); this.drag && this.updateTarget(true); }

  // ---------------------------------------------------------- dragging
  startDrag(slot, px, py, touch) {
    const p = this.game?.tray[slot]; if (!p || this.game.over) return false;
    this.drag = { slot, p, px, py, lift: touch ? 78 : 0, k: 0, target: null, pos: null };
    this.fits = Array.from({ length: this.game.h }, (_, y) => this.game.fitsLayer(p, y));
    // never leave the player staring at a layer this piece cannot enter
    if (this.autoLayer !== false && !this.fits[this.active]) { let b = -1, bs = -1; this.fits.forEach((f, y) => { const c = this.game.layerCount(y); if (f && c > bs) { bs = c; b = y; } }); if (b >= 0) this.setActive(b); }
    this.audio.sfx('pick', { gain: 0.4 }); this.updateTarget(true); return true;
  }
  moveDrag(px, py) { if (this.drag) { this.drag.px = px; this.drag.py = py; this.updateTarget(); } }
  /** how: 'spin' on the spot, 'tip' towards the player, 'roll' to the right. Tip and roll follow the camera. */
  turnPiece(slot, how = 'spin') {
    const f = this.trayFx[slot]; if (!this.game.tray[slot]) return;
    if (how === 'spin') { this.game.rotate(slot); f.spin = (f.spin || 0) + Math.PI / 2; } else { const q = (((Math.round((this.stage.yaw - 0.3) / (Math.PI / 2))) % 4) + 4) % 4, [ax, n] = (how === 'tip' ? TIP : ROLL)[q]; this.game.rotate(slot, ax, n); f.tilt = { ax, a: (f.tilt?.ax === ax ? f.tilt.a : 0) + (n === 1 ? 1 : -1) * Math.PI / 2 }; }
    this.audio.sfx('turn', { gain: 0.33, rate: how === 'spin' ? 1 : 0.82 });
  }
  rotateDrag(how) { const d = this.drag; if (!d) return; this.turnPiece(d.slot, how); this.updateTarget(true); }
  hitLayer(px, py, up = 0.5) { const r = this.stage.ray(px, py), Y = this.elev(this.active) + up, t = (Y - r.origin.y) / r.direction.y; return t > 0 ? { x: r.origin.x + r.direction.x * t, z: r.origin.z + r.direction.z * t } : null; }
  cellAt(px, py) { const h = this.hitLayer(px, py); if (!h) return null; const x = Math.round(h.x + this.c), z = Math.round(h.z + this.c), g = this.game; return g.inside(x, this.active, z) ? { x, y: this.active, z } : null; }
  updateTarget(force) {
    const d = this.drag, g = this.game; if (!d) return; const cells = d.p.cells, h = this.hitLayer(d.px, d.py - d.lift); if (!h) return; d.pos = h;
    const w = Math.max(...cells.map((c) => c[0])), dp = Math.max(...cells.map((c) => c[2])), ph = Math.max(...cells.map((c) => c[1]));
    const y = Math.min(this.active, g.h - 1 - ph), fx = h.x + this.c - w / 2, fz = h.z + this.c - dp / 2, bx = Math.round(fx), bz = Math.round(fz);
    let best = null, bd = 1.35;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (g.canPlace(cells, bx + dx, y, bz + dz)) { const q = Math.hypot(bx + dx - fx, bz + dz - fz); if (q < bd) { bd = q; best = { x: bx + dx, y, z: bz + dz, ok: true }; } }
    if (!best && fx > -w - 1 && fz > -dp - 1 && fx < g.n && fz < g.n) best = { x: bx, y, z: bz, ok: false };
    const o = d.target, same = o && best && o.x === best.x && o.y === best.y && o.z === best.z && o.ok === best.ok;
    d.target = best;
    if (same && !force) return;
    d.full = null; d.lines = new Set();
    if (best?.ok) {
      if (!force) this.audio.sfx('hover', { gain: 0.14, rate: 1 });
      const mine = new Set(cells.map(([a, b, c]) => g.i(best.x + a, best.y + b, best.z + c))), ok = (i) => mine.has(i) || isFilled(g.grid[i]); d.full = new Set();
      for (const ly of new Set(cells.map((c) => c[1] + best.y))) { let all = true; for (const [x, z] of g.layer(ly)) if (!ok(g.i(x, ly, z))) { all = false; break; } if (all) d.full.add(ly); }
      if (d.full.size) { if (!o?.ok || !d.hadFull) this.audio.note('chime', this.audio.scale(5, 12), { gain: 0.4, send: 0.4 }); d.hadFull = true; } else d.hadFull = false;
      for (const [a, b, c] of cells) { const x = best.x + a, ly = best.y + b, z = best.z + c; for (const ax of [0, 1]) { const run = []; let all = true; for (let t = 0; t < g.n && all; t++) { const X = ax ? x : t, Z = ax ? t : z; if (!g.mask[Z * g.n + X]) continue; const i = g.i(X, ly, Z); if (!ok(i)) all = false; run.push(i); } if (all && run.length > 2) run.forEach((i) => d.lines.add(i)); } }
    }
  }
  /** Returns the steps when something was placed. */
  drop() {
    const d = this.drag; if (!d) return null; this.drag = null; this.fits = null;
    const T = d.target;
    if (T?.ok) {
      const from = this.pieceCells(d.slot, d).map((c) => [c.x, c.y, c.z]); const steps = this.game.place(d.slot, T.x, T.y, T.z);
      if (steps) { steps[0].from = from; this.play(steps); return steps; }
    }
    this.trayFx[d.slot] = { in: 1, back: 1, spin: 0, ext: this.trayFx[d.slot].ext };
    if (T) { this.audio.sfx('deny', { gain: 0.28 }); this.stage.shake = Math.max(this.stage.shake, 0.18 * this.motion); } else this.audio.sfx('pick', { gain: 0.25, rate: 0.7 });
    return null;
  }

  // ---------------------------------------------------------- step playback
  play(steps) { for (const s of steps) this.queue.push(s); }
  get idle() { return !this.queue.length && this.busy <= 0; }
  snd(fn) { if (!this.silent) fn(this.audio); }
  popup(txt, x, y, z, cls, d) { if (this.silent) return; const p = this.stage.project(...this.world(x, y, z)); this.hud.popup(txt, p.x, p.y, cls, d); }
  boomCol(c) { return KCOL[c.k] || this.col(c.c); }

  run(s) {
    const { fx, stage, audio } = this, M = this.motion, g = this.game, W = this.worlds.id;
    switch (s.t) {
      case 'place': {
        let cx = 0, cz = 0;
        s.cells.forEach((c, i) => {
          const e = this.add(c), [wx, wy, wz] = this.world(c.x, c.y, c.z);
          if (s.from) { e.ox = s.from[i][0] - wx; e.oy = s.from[i][1] - wy; e.oz = s.from[i][2] - wz; } else { e.oy = 2.6; e.s = 0.7; }
          e.land = { fill: g.layerCount(c.y) / g.area }; e.glow = 0.9; cx += c.x; cz += c.z;
        });
        cx /= s.cells.length; cz /= s.cells.length; this.last = { x: cx, z: cz };
        const y = s.cells[0].y; let full = 0; for (const [x, z] of g.layer(y)) if (g.at(x, y, z)) full++;
        fx.after(s.from ? 0.07 : 0.2, () => {
          this.snd((a) => a.place(Math.min(1, full / g.area), (cx - this.c) / g.n * 0.8, s.cells.length));
          if (!this.silent) { this.hud.buzz?.(12); const left = Math.min(...[...new Set(s.cells.map((c) => c.y))].map((ly) => { const k = [...g.layer(ly)].filter(([, , c]) => !isFilled(c)).length; return k || 99; })); if (left <= 2 && !this.queue.some((q) => q.t === 'clear') && !g.over) this.audio.almost(left); }
          stage.kick = Math.max(stage.kick, 0.12 + s.cells.length * 0.03); stage.shake = Math.max(stage.shake, (0.07 + s.cells.length * 0.018) * M);
          for (const c of s.cells) { const [wx, wy, wz] = this.world(c.x, c.y, c.z), col = this.boomCol(c); fx.burst(wx, wy - 0.45, wz, col, { n: 4, speed: 2.6, size: 0.09, g: 5, up: 1.4, life: 0.45 }); if (W === 'ocean') fx.burst(wx, wy, wz, ICE, { n: 2, speed: 1, type: P.bubble, size: 0.14, g: -2, life: 0.9 }); }
          const [wx, wy, wz] = this.world(cx, y, cz); fx.ring(wx, wy - 0.47, wz, 1.2 + s.cells.length * 0.22, this.col(s.cells[0].c), 0.42, 0.75);
          if (W === 'ocean') { const p = stage.project(wx, wy, wz); stage.water.drop(p.x / stage.w, 1 - p.y / stage.h, 0.045, 0.5); }
          for (const e of this.ents.values()) { const d = Math.hypot(e.x - cx, e.z - cz) + Math.abs(e.y - y) * 1.5; if (d < 3.5) e.sv -= 3.2 * Math.exp(-d * 0.9); }
        });
        this.hud.scored?.(s.pts); this.hud.refresh?.();
        return s.from ? 0.1 : 0.24;
      }
      case 'lines': {
        s.lines.forEach((l, li) => l.forEach(([x, y, z], i) => { const c = g.at(x, y, z); fx.after(i * 0.022 + li * 0.05, () => { const e = c && this.ents.get(c.id); if (e) { e.flash = Math.max(e.flash, 0.55); e.sv += 2; } const [wx, wy, wz] = this.world(x, y, z); fx.part({ x: wx, y: wy + 0.5, z: wz, vy: 1.2, type: P.star, s: 0.42, life: 0.55, r: 1, gr: 0.85, b: 0.45, vr: 3 }); }); }));
        s.vines.forEach((v) => this.cutVine(v)); this.snd((a) => a.lines(s.lines.length));
        const m = s.lines[0][Math.floor(s.lines[0].length / 2)]; this.popup(s.lines.length > 1 ? `${s.lines.length} lines +${s.pts}` : `Line +${s.pts}`, ...m, 'small'); this.hud.refresh?.();
        return 0.1;
      }
      case 'clear': return this.runClear(s);
      case 'drop': {
        for (const m of s.moves) { const e = this.ents.get(m.id); if (e) { e.x = m.x; e.z = m.z; e.y = m.y; e.falling = 1; e.vy = 0; } }
        fx.after(0.24, () => { this.snd((a) => a.sfx('thud', { gain: 0.75, rate: 1 - 0.06 * s.n })); stage.shake = Math.max(stage.shake, 0.24 * M); stage.kick = Math.max(stage.kick, 0.3); });
        return 0.3;
      }
      case 'float': {
        for (const m of s.moves) { const e = this.ents.get(m.id); if (!e) continue; e.y = m.y; e.floaty = 1; const [wx, wy, wz] = this.world(e.px, e.py, e.pz); fx.burst(wx, wy, wz, ICE, { n: 6, speed: 1.2, type: P.bubble, size: 0.16, g: -3, life: 1 }); }
        this.snd((a) => a.sfx('float', { gain: 0.55 })); return 0.42;
      }
      case 'sink': {
        for (const m of s.moves) { const e = this.ents.get(m.id); if (!e) continue; e.y = m.y; e.falling = 1; e.vy = 0; e.glow = 1; const [wx, wy, wz] = this.world(m.x, m.y + 1, m.z); fx.burst(wx, wy - 0.4, wz, FIRE, { n: 9, speed: 1.8, size: 0.14, g: -1.5, life: 0.7 }); fx.part({ x: wx, y: wy, z: wz, vy: 0.8, type: P.smoke, s: 0.9, life: 0.9, r: 0.22, gr: 0.17, b: 0.15, grow: 1.3, drag: 2 }); }
        this.snd((a) => a.sfx('sizzle', { gain: 0.5 })); this.hud.refresh?.(); return 0.32;
      }
      case 'turn': {
        for (const m of s.moves) { const e = this.ents.get(m.id); if (!e) continue; e.x = m.x; e.z = m.z; e.turn = 1; }
        const Y = this.elev(s.y) + 0.06; fx.ring(0, Y, 0, g.n * 1.1, BRASS, 0.6, 0.8); this.snd((a) => a.sfx('ratchet', { gain: 0.6, rate: 0.9 + s.y * 0.06 })); this.hud.refresh?.(); return 0.5;
      }
      case 'bolt': { // lightning leaves the sliced storm block and lands on every gap it fills
        const [x0, y0, z0] = this.world(s.from.x, s.y, s.from.z), top = y0 + 3.4;
        s.cells.forEach((c, i) => { const e = this.add(c), [wx, wy, wz] = this.world(c.x, c.y, c.z); e.s = 0; e.delay = 0.1 + i * 0.07; e.flash = 1; fx.after(0.1 + i * 0.07, () => {
          let px = x0, py = top, pz = z0; const N = 9; for (let k = 1; k <= N; k++) { const u = k / N, j = k === N ? 0 : 0.38, x = x0 + (wx - x0) * u + (Math.random() - 0.5) * j, y = top + (wy - top) * u, z = z0 + (wz - z0) * u + (Math.random() - 0.5) * j; for (let q = 0; q < 5; q++) { const v = q / 5; fx.part({ x: px + (x - px) * v, y: py + (y - py) * v, z: pz + (z - pz) * v, type: P.glow, s: 0.22 - 0.1 * u, life: 0.28 + Math.random() * 0.14, r: 0.75, gr: 0.9, b: 1 }); } px = x; py = y; pz = z; }
          fx.burst(wx, wy, wz, VOLT, { n: 12, speed: 4.5, type: P.spark, size: 0.1, g: 5, life: 0.5 }); fx.ring(wx, wy - 0.4, wz, 1.5, VOLT, 0.35, 0.6); this.snd((a) => a.sfx('zapfill', { gain: 0.42, rate: 0.94 + i * 0.11 })); }); });
        stage.shake = Math.max(stage.shake, 0.22 * M); const c = s.cells[0]; this.popup(`Lightning +${s.cells.length}`, c.x, c.y, c.z, 'small'); this.hud.refresh?.(); return 0.42;
      }
      case 'crumble': { for (const c of s.cells) { this.ents.delete(c.id); const [wx, wy, wz] = this.world(c.x, c.y, c.z); fx.burst(wx, wy, wz, SAND, { n: 26, speed: 2.2, size: 0.13, g: 9, life: 1 }); for (let i = 0; i < 4; i++) fx.part({ x: wx, y: wy - 0.2, z: wz, vx: (Math.random() - 0.5), vy: 0.4, vz: (Math.random() - 0.5), type: P.smoke, s: 0.9, life: 0.9, r: 0.5, gr: 0.36, b: 0.2, grow: 1.2, drag: 2, a: 0.6 }); } this.snd((a) => a.sfx('crumble', { gain: 0.55 })); const c = s.cells[0]; this.popup('Time ran out', c.x, c.y, c.z, 'small'); this.hud.refresh?.(); return 0.2; }
      case 'sprout': { for (const c of s.cells) { const e = this.add(c), [wx, wy, wz] = this.world(c.x, c.y, c.z), [ax, , az] = this.world(...c.from); e.s = 0; e.grow = 1; e.ox = (ax - wx) * 0.6; e.oz = (az - wz) * 0.6; e.glow = 0.8; fx.burst(wx, wy - 0.2, wz, MINT, { n: 10, speed: 1.5, size: 0.13, g: -0.6, life: 1.1 }); } this.snd((a) => a.sfx('sprout', { gain: 0.5, rate: 0.95 + Math.random() * 0.1 })); this.hud.refresh?.(); return 0.22; }
      case 'freeze': { for (const c of s.cells) { const e = this.ents.get(c.id); if (!e) continue; e.k = 'ice'; e.hp = 2; e.flash = 0.8; e.sv += 4; const [wx, wy, wz] = this.world(c.x, c.y, c.z), [ax, ay, az] = this.world(...c.from); for (let i = 0; i < 9; i++) fx.part({ x: ax, y: ay + 0.3, z: az, vx: (wx - ax) * 2.6 + (Math.random() - 0.5), vy: 1 + Math.random(), vz: (wz - az) * 2.6 + (Math.random() - 0.5), type: P.star, s: 0.22, g: 3, life: 0.6, r: 0.7, gr: 0.92, b: 1, vr: 2 }); } this.snd((a) => a.sfx('freeze', { gain: 0.5 })); this.hud.refresh?.(); return 0.26; }
      case 'flick': { for (const id of s.ids) { const e = this.ents.get(id); if (!e) continue; e.off = !s.on; e.sv += s.on ? 3 : -2; if (s.on) { e.glow = 0.5; const [wx, wy, wz] = this.world(e.x, e.y, e.z); fx.ring(wx, wy - 0.4, wz, 1.3, LAMP, 0.35, 0.5); } } this.snd((a) => a.sfx(s.on ? 'lampon' : 'lampoff', { gain: 0.42 })); this.hud.refresh?.(); return 0.18; }
      case 'swallow': {
        const e = this.ents.get(s.block.id), h = this.ents.get(s.hole.id); if (h) { h.hp = s.hole.hp; h.pulse = 1; }
        if (e) { e.suck = { x: s.hole.x, y: s.hole.y, z: s.hole.z, t: 0 }; const [wx, wy, wz] = this.world(s.hole.x, s.hole.y, s.hole.z), c = this.col(e.c); for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; fx.part({ x: wx + Math.cos(a) * 1.1, y: wy + Math.random() * 0.6, z: wz + Math.sin(a) * 1.1, type: P.glow, s: 0.2, life: 0.5, r: c.r, gr: c.g, b: c.b, to: { x: wx, y: wy, z: wz }, hold: 1 }); } const p = stage.project(wx, wy, wz); stage.shocks.push({ x: p.x / stage.w, y: 1 - p.y / stage.h, r: 0.05, a: -0.8, speed: 0.25 }); }
        this.snd((a) => a.sfx('suck', { gain: 0.7 })); this.popup(s.hole.hp > 0 ? `Gulp! ${s.hole.hp} to go` : 'Full!', s.hole.x, s.hole.y, s.hole.z, 'small hole'); this.hud.refresh?.(); return 0.5;
      }
      case 'collapse': {
        const h = this.ents.get(s.hole.id); if (h) { h.k = 'star'; h.hp = 1; h.s = 0.1; h.flash = 1; }
        const [wx, wy, wz] = this.world(s.hole.x, s.hole.y, s.hole.z); fx.ring(wx, wy, wz, 4, GOLD, 0.7); fx.burst(wx, wy, wz, GOLD, { n: 46, speed: 8, size: 0.2, g: 2 }); stage.addShock(wx, wy, wz, 1.3); stage.shake = Math.max(stage.shake, 0.55 * M); stage.ca = 1;
        this.snd((a) => { a.sfx('nova', { gain: 0.9, send: 0.4 }); a.gem(1); a.duckBy(0.4); }); this.popup(`Star born +${s.pts}`, s.hole.x, s.hole.y, s.hole.z, 'gold'); this.hud.refresh?.(); return 0.35;
      }
      case 'spread': { for (const v of s.vines) { const e = this.add(v); e.s = 0; e.grow = 1; const [wx, wy, wz] = this.world(v.x, v.y, v.z); fx.burst(wx, wy - 0.3, wz, LEAF, { n: 7, speed: 1.6, type: P.leaf, size: 0.16, g: 3, life: 0.9 }); } this.snd((a) => a.sfx('vine', { gain: 0.6 })); const v = s.vines[0]; this.popup('Vines spread', v.x, v.y, v.z, 'small leaf'); return 0.12; }
      case 'holeOpen': { const e = this.add(s.hole); e.s = 0; this.snd((a) => a.sfx('suck', { gain: 0.5, rate: 0.7 })); const [wx, wy, wz] = this.world(s.hole.x, s.hole.y, s.hole.z); stage.addShock(wx, wy, wz, 0.7, 0.8); this.popup('Black hole!', s.hole.x, s.hole.y, s.hole.z, 'small hole'); return 0.3; }
      case 'drip': { for (const c of s.cells) { const e = this.add(c); e.oy = 5; e.drip = 1; fx.after(0.22, () => { const [wx, wy, wz] = this.world(c.x, c.y, c.z); fx.burst(wx, wy - 0.4, wz, this.boomCol(c), { n: 8, speed: 2.4, size: 0.1 }); this.snd((a) => a.sfx('drip', { gain: 0.5 })); }); } const c = s.cells[0]; if (c) this.popup('Drip!', c.x, c.y, c.z, 'small'); return 0.3; }
      case 'smash': {
        const c = s.cell, [wx, wy, wz] = this.world(c.x, c.y, c.z); this.ents.delete(c.id); if (c.k === 'vine') this.cutVine(c); else { fx.shatter(wx, wy, wz, this.boomCol(c), { n: 18, speed: 5 }); fx.burst(wx, wy, wz, this.boomCol(c), { n: 24, speed: 6 }); }
        fx.ring(wx, wy, wz, 2.4, WHITE, 0.45); stage.addShock(wx, wy, wz, 0.9); stage.shake = Math.max(stage.shake, 0.5 * M); this.snd((a) => { a.sfx('blast', { gain: 0.6, rate: 1.3 }); a.sfx('shatter', { gain: 0.5 }); }); if (s.gem) { this.gemFly(c, 0); } this.popup(`+${s.pts}`, c.x, c.y, c.z, s.gem ? 'gold' : 'small'); this.hud.refresh?.(); return 0.3;
      }
      case 'deal': this.trayFx = [0, 1, 2].map((i) => ({ in: -i * 0.09 })); this.snd((a) => { for (let i = 0; i < 3; i++) a.sfx('pick', { gain: 0.26, rate: 0.85 + i * 0.16, at: a.ctx ? a.ctx.currentTime + i * 0.07 : 0 }); }); this.hud.refresh?.(); return 0.02;
      default: return this.hud.step?.(s) || 0;
    }
  }
  cutVine(v) { const e = this.ents.get(v.id); this.ents.delete(v.id); const [wx, wy, wz] = this.world(v.x, v.y, v.z); this.fx.burst(wx, wy - 0.2, wz, LEAF, { n: 16, speed: 3.2, type: P.leaf, size: 0.2, g: 5, life: 1.1 }); this.fx.burst(wx, wy, wz, LEAF, { n: 8, speed: 3, size: 0.1 }); this.snd((a) => a.sfx('snip', { gain: 0.5 })); return e; }
  gemFly(c, i) {
    const [wx, wy, wz] = this.world(c.x, c.y, c.z), t = this.hud.gemTarget?.(), col = GEMC[c.id % 4]; this.fx.burst(wx, wy, wz, col, { n: 22, speed: 5, type: P.star, size: 0.34, g: 2, life: 0.8 });
    if (t && !this.silent) { const to = this.stage.atScreen(t.x, t.y, this.stage.dist * 0.62).p.clone(); for (let k = 0; k < 9; k++) this.fx.part({ x: wx, y: wy, z: wz, vx: (Math.random() - 0.5) * 5, vy: 3 + Math.random() * 3, vz: (Math.random() - 0.5) * 5, type: k ? P.glow : P.star, s: k ? 0.2 : 0.6, life: 0.75 + k * 0.03, r: col.r, gr: col.g, b: col.b, to, hold: 1 }); }
    this.snd((a) => a.gem(i));
  }
  runClear(s) {
    const { fx, stage } = this, M = this.motion * (this.silent ? 0.25 : 1), g = this.game, W = this.worlds.id, pre = 0.27, big = Math.min(3, s.full.length + s.bombs.length * 0.5 + (s.combo - 1) * 0.25);
    const mainY = s.full[0], acc = new THREE.Color(this.theme.accent).multiplyScalar(this.theme.soft || 1), ang = Math.random() < 0.5 ? 0 : Math.PI / 2, dir = Math.random() < 0.5 ? 0 : Math.PI;
    // 1. the blade: a line of light crosses the layer and every block it passes lights up
    this.snd((a) => a.sfx('riser', { gain: 0.5 })); this.clearing = 1;
    for (const y of s.full) fx.blade(this.elev(y) + 0.52, g.n + 1.4, acc, pre + 0.06, ang + dir);
    for (const r of s.removed.concat(s.cracked)) { const e = this.ents.get(r.id); if (!e) continue; const u = (ang ? -(r.z - this.c) : r.x - this.c) * (dir ? -1 : 1); const k = clamp(u / g.n + 0.5, 0, 1); e.charge = { t: -k * pre * 0.8 - (s.full.includes(r.y) ? 0 : 0.1) }; }
    // 2. the slice
    fx.after(pre, () => {
      this.clearing = 0;
      for (const r of s.removed) {
        this.ents.delete(r.id); const [wx, wy, wz] = this.world(r.x, r.y, r.z), c = this.boomCol(r), o = [(r.x - this.c) / g.n, (r.z - this.c) / g.n], many = s.removed.length > 40;
        if (r.k === 'bubble') fx.burst(wx, wy, wz, ICE, { n: 14, speed: 3, type: P.bubble, size: 0.2, g: -2, life: 1 }); else fx.shatter(wx, wy, wz, c, { n: many ? 5 : 8, speed: 3.6 + big, out: o });
        fx.burst(wx, wy, wz, c, { n: many ? 4 : 7, speed: 5 + big * 1.5, size: 0.14, g: 5 }); fx.part({ x: wx, y: wy, z: wz, type: P.glow, s: 1.5, life: 0.32, r: c.r, gr: c.g, b: c.b, a: 0.3 });
        if (W === 'forest' && Math.random() < 0.5) fx.burst(wx, wy, wz, LEAF, { n: 2, speed: 3, type: P.leaf, size: 0.22, g: 2.4, life: 1.6 });
        if (W === 'ocean') fx.burst(wx, wy, wz, ICE, { n: 3, speed: 5, type: Math.random() < 0.5 ? P.drop : P.bubble, size: 0.16, g: 7, life: 0.9 });
        if (W === 'ember') fx.burst(wx, wy, wz, FIRE, { n: 3, speed: 3.4, type: Math.random() < 0.5 ? P.spark : P.glow, size: 0.15, g: -1, life: 1.1 });
        if (W === 'clock' && Math.random() < 0.6) fx.burst(wx, wy, wz, BRASS, { n: 3, speed: 5, type: P.spark, size: 0.12, g: 9, life: 0.8 });
        if (W === 'xmas') fx.burst(wx, wy, wz, SNOW, { n: 4, speed: 3, size: 0.17, g: 2, life: 1.3 });
        if (W === 'newyear') fx.burst(wx, wy, wz, PARTY[(r.x + r.z) % 6], { n: 4, speed: 6, type: P.star, size: 0.26, g: 4, life: 1 });
        if (W === 'dunes') fx.burst(wx, wy, wz, SAND, { n: 4, speed: 2.6, size: 0.12, g: 8, life: 0.9 });
        if (W === 'storm') fx.burst(wx, wy, wz, VOLT, { n: 3, speed: 5.5, type: P.spark, size: 0.1, g: 3, life: 0.7 });
        if (W === 'glow') fx.burst(wx, wy, wz, Math.random() < 0.3 ? CAP : MINT, { n: 3, speed: 1.8, size: 0.15, g: -0.8, life: 1.6 });
        if (W === 'volt') fx.burst(wx, wy, wz, LAMP, { n: 3, speed: 6, type: P.spark, size: 0.1, g: 0, life: 0.6 });
        if (W === 'aurora') fx.burst(wx, wy, wz, Math.random() < 0.5 ? MINT : SNOW, { n: 3, speed: 2.4, type: P.star, size: 0.24, g: 0.6, life: 1.3 });
        if (W === 'space' && Math.random() < 0.6) fx.burst(wx, wy, wz, WHITE, { n: 2, speed: 4, type: P.star, size: 0.34, g: 0, life: 1 });
      }
      s.removed.filter((r) => r.gem).forEach((r, i) => fx.after(i * 0.06, () => this.gemFly(r, i)));
      for (const r of s.cracked) { const e = this.ents.get(r.id); if (e) { e.hp = r.hp; e.flash = 0.9; e.sv += 6; } const [wx, wy, wz] = this.world(r.x, r.y, r.z); fx.shatter(wx, wy + 0.3, wz, ICE, { n: 5, speed: 2.6 }); }
      if (s.cracked.length) this.snd((a) => a.sfx('crack', { gain: 0.75 }));
      s.vines.forEach((v) => this.cutVine(v));
      for (const y of s.layers) { const Y = this.elev(y) + 0.5; const soft = this.theme.soft || 1; fx.ring(0, Y, 0, g.n * 1.5, acc, 0.6, soft < 1 ? soft * 0.7 : 1); fx.ring(0, Y, 0, g.n * 0.95, WHITE, 0.4, 0.8 * soft * (soft < 1 ? 0.7 : 1)); }
      for (const b of s.bombs) { const [wx, wy, wz] = this.world(b.x, b.y, b.z); fx.burst(wx, wy, wz, FIRE, { n: 50, speed: 10, size: 0.26, g: 4, life: 0.9 }); for (let i = 0; i < 12; i++) fx.part({ x: wx, y: wy, z: wz, vx: (Math.random() - 0.5) * 5, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 5, type: P.smoke, s: 1.3, life: 1.1, r: 0.2, gr: 0.14, b: 0.12, grow: 1.4, drag: 2 }); fx.ring(wx, wy, wz, 4.5, FIRE, 0.6); this.snd((a) => a.sfx('blast', { gain: 0.9 })); }
      s.rockets.forEach((b, i) => fx.after(i * 0.07, () => { // whoosh up the column, then a firework overhead
        const [wx, wy, wz] = this.world(b.x, b.y, b.z), top = this.elev(g.h - 1) + 2.2 + Math.random() * 1.2, col = PARTY[(b.id + i) % PARTY.length]; for (let k = 0; k < 26; k++) { const u = k / 26; fx.after(u * 0.2, () => { fx.part({ x: wx, y: wy + (top - wy) * u, z: wz, vx: (Math.random() - 0.5) * 0.8, vy: -1.5, vz: (Math.random() - 0.5) * 0.8, type: P.glow, s: 0.42, life: 0.55, r: 1, gr: 0.72, b: 0.28 }); }); }
        this.snd((a) => a.sfx('launch', { gain: 0.55, rate: 0.95 + i * 0.06 })); fx.after(0.24, () => { fx.burst(wx, top, wz, col, { n: 70, speed: 7.5, size: 0.2, g: 3.2, life: 1.2 }); fx.burst(wx, top, wz, WHITE, { n: 18, speed: 4, type: P.star, size: 0.4, g: 2, life: 1 }); fx.ring(wx, top, wz, 2.6, col, 0.5, 0.6); this.snd((a) => a.sfx('firework', { gain: 0.6, send: 0.35, rate: 0.9 + Math.random() * 0.25 })); });
      }));
      s.gifts.forEach((b, i) => fx.after(0.05 + i * 0.12, () => { const [wx, wy, wz] = this.world(b.x, b.y, b.z); for (const q of PARTY) fx.burst(wx, wy, wz, q, { n: 7, speed: 5.5, size: 0.16, g: 6, up: 2.5, life: 1 }); fx.burst(wx, wy, wz, GOLD, { n: 10, speed: 3.5, type: P.star, size: 0.4, g: 2, life: 1 }); this.snd((a) => { a.sfx('unwrap', { gain: 0.6 }); a.gem(i); }); this.popup({ points: '+750', surge: 'Surge boost!', hammer: 'Hammer!', prism: 'Filler!', swap: 'Swap!' }[b.got], b.x, b.y + i * 0.6, b.z, 'gold', 1.4); if (!this.silent) this.hud.gift?.(b.got); }));
      const Y = this.elev(mainY) + 0.5; stage.addShock(0, Y, 0, 0.9 + big * 0.35); stage.shake = Math.max(stage.shake, (0.5 + big * 0.16) * M); stage.kick = 1; stage.ca = Math.max(stage.ca, (0.5 + big * 0.3) * M); stage.flashTo(this.theme.accent, (0.05 + big * 0.035) * (M ? 1 : 0.4) * (this.theme.soft || 1)); stage.energy = 1;
      if (W === 'ocean') for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28, p = stage.project(Math.cos(a) * g.n * 0.6, Y, Math.sin(a) * g.n * 0.6); stage.water.drop(p.x / stage.w, 1 - p.y / stage.h, 0.07, 0.5); }
      this.snd((a) => { a.clear(g.n, s.full.length); a.combo(s.combo); }); if (!this.silent) this.hud.buzz?.(s.full.length > 1 || s.combo > 2 ? [25, 30, 45] : 35);
      this.hold = 0.055; // hit-stop
      this.popup(`+${s.pts.toLocaleString('en')}`, this.c, mainY, this.c, 'points'); if (!this.silent) this.hud.cleared?.(s); this.hud.refresh?.();
    });
    return pre + 0.2;
  }
  /** Celebration: everything left in the cube bursts, one block after another. */
  finale(done) {
    const es = [...this.ents.values()].sort((a, b) => b.y - a.y || a.x + a.z - b.x - b.z), stepT = Math.min(0.045, 1.2 / Math.max(1, es.length)); this.wholeT = 1;
    es.forEach((e, i) => this.fx.after(0.35 + i * stepT, () => { if (!this.ents.delete(e.id)) return; const [x, y, z] = this.world(e.px, e.py, e.pz), c = this.boomCol(e); this.fx.shatter(x, y, z, c, { n: 5, speed: 5 }); this.fx.burst(x, y, z, c, { n: 8, speed: 7, size: 0.16 }); if (i % 2 === 0) this.snd((a) => { a.note('chime', a.scale(Math.floor(i / 2) % 15, 0), { gain: 0.5, send: 0.3 }); a.sfx('snapGlass', { gain: 0.2, rate: 1 + (i % 10) * 0.05 }); }); this.stage.shake = Math.max(this.stage.shake, 0.2 * this.motion); }));
    const T = 0.45 + es.length * stepT; this.fx.after(T, () => { for (let i = 0; i < 5; i++) this.fx.after(i * 0.13, () => { const a = Math.random() * 6.28, c = this.col(i), x = Math.cos(a) * 2, z = Math.sin(a) * 2, y = 2 + Math.random() * 3; this.fx.burst(x, y, z, c, { n: 60, speed: 8, size: 0.2, g: 5, life: 1.2 }); this.fx.ring(x, y, z, 3, c, 0.6); this.stage.addShock(x, y, z, 0.6); }); this.snd((a) => { a.clear(5, 2); a.fanfare(); }); this.stage.kick = 1; }); this.fx.after(T + 0.9, done);
  }

  // ---------------------------------------------------------- per frame
  pieceCells(slot, d) {
    const p = this.game?.tray[slot] || d?.p, sl = this.slots[slot], f = this.trayFx[slot]; if (!p || (!sl && !d)) return [];
    const cells = p.cells, w = Math.max(...cells.map((c) => c[0])), h = Math.max(...cells.map((c) => c[1])), dp = Math.max(...cells.map((c) => c[2]));
    let bx = 0, by = 0, bz = 0, s = 1;
    const depth = this.stage.dist * 0.5;
    if (sl) { const { p: q, upp } = this.stage.atScreen(sl.x, sl.y, depth, (this._q ||= new THREE.Vector3())); bx = q.x; by = q.y; bz = q.z; const ext = Math.max(2.5, Math.hypot(w + 1, dp + 1) * 0.94, (Math.hypot(w + 1, dp + 1) * 0.65 + (h + 1) * 0.65) * 1.02); if (f) f.ext = (f.ext ?? ext) + (ext - (f.ext ?? ext)) * 0.2; s = (sl.size * upp) / (f?.ext ?? ext); }
    if (d && d.pos) { const k = d.k, e = k * k * (3 - 2 * k); const tx = d.pos.x, ty = this.elev(this.active) + 0.5 + h / 2 + 1.05, tz = d.pos.z; bx += (tx - bx) * e; by += (ty - by) * e; bz += (tz - bz) * e; s += (0.96 - s) * e; }
    const a = f?.spin || 0, ca = Math.cos(a), sa = Math.sin(a), T = f?.tilt, ct = T ? Math.cos(T.a) : 1, st = T ? Math.sin(T.a) : 0, tilt = T ? (T.ax === 'x' ? 10 : 20) + T.a : 0;
    return cells.map(([x, y, z], i) => { let ux = (x - w / 2) * s, uy = (y - h / 2) * s, uz = (z - dp / 2) * s; if (T) { if (T.ax === 'x') [uy, uz] = [ct * uy + st * uz, -st * uy + ct * uz]; else [ux, uy] = [ct * ux + st * uy, -st * ux + ct * uy]; } return { x: bx + ca * ux + sa * uz, y: by + uy, z: bz - sa * ux + ca * uz, s, tilt, lit: h ? 0.62 + 0.38 * (y / h) : 1, yaw: a, e: p.extras[i], c: p.color, seed: ((p.uid * 7 + i) * 0.618) % 1 }; });
  }

  update(dt0) {
    const g = this.game, { blocks, extras, fx } = this; if (this.hold > 0) { this.hold -= dt0; dt0 *= 0.12; }
    const dt = dt0 * this.speed; this.t += dt; blocks.begin(); extras.begin();
    this.showV = (this.showV ?? 1) + (this.showT - (this.showV ?? 1)) * (1 - Math.exp(-dt * 7));
    if (!this.drag && !this.clearing && this.idle) this.updateBox();
    this.gap += (this.gapT - this.gap) * (1 - Math.exp(-dt * 6)); this.whole += (this.wholeT - this.whole) * (1 - Math.exp(-dt * 6));
    this.stage.shared.uSurge.value += ((g?.surge > 0 && !g.over && !this.silent ? 1 : 0) - this.stage.shared.uSurge.value) * (1 - Math.exp(-dt * 3)); this.stage.energy *= Math.exp(-dt * 2.2);
    if (!g) { blocks.end(this.stage.camera); extras.end(); return; }
    this.busy -= dt;
    while (this.busy <= 0 && this.queue.length) this.busy = this.run(this.queue.shift());
    const goal = this.scrub ?? this.active; this.af += (goal - this.af) * (1 - Math.exp(-dt * 13));
    const show = this.showV, d = this.drag, fullPreview = d?.full, dead = this.dead += ((g.over && g.over !== 'win' ? 1 : 0) - this.dead) * (1 - Math.exp(-dt * 2)), beat = this.silent ? 0 : this.audio.beat() * 0.06;

    for (const e of this.ents.values()) {
      if (e.delay > 0) { e.delay -= dt; continue; }
      e.s += (1 - e.s) * (1 - Math.exp(-dt * (e.grow ? 3.2 : 10)));
      const k = 1 - Math.exp(-dt * 30); e.ox -= e.ox * k; e.oz -= e.oz * k; if (e.drip) { e.oy = Math.max(0, e.oy - dt * 24); } else e.oy -= e.oy * k;
      if (e.land && Math.abs(e.oy) < 0.12) { e.sv -= 7; e.land = null; }
      if (e.falling) { e.vy -= 34 * dt; e.py += e.vy * dt; if (e.py <= e.y) { e.py = e.y; if (e.vy < -3) { e.sv += e.vy * 0.75; } e.vy = -e.vy * 0.16; if (e.vy < 0.8) { e.falling = 0; e.vy = 0; } } } else if (e.floaty) { e.py += (e.y - e.py) * (1 - Math.exp(-dt * 6)); if (Math.abs(e.py - e.y) < 0.02) { e.floaty = 0; e.sv += 4; } } else e.py = e.y;
      e.px = e.x; e.pz = e.z;
      e.sv += (-e.sq * 420 - e.sv * 15) * dt; e.sq = clamp(e.sq + e.sv * dt, -0.34, 0.34); e.flash *= Math.exp(-dt * 6); e.glow *= Math.exp(-dt * 4.5); if (e.pulse) e.pulse *= Math.exp(-dt * 4);
      if (e.charge) { e.charge.t += dt; if (e.charge.t > 0) { e.flash = Math.min(1, e.charge.t * 12); e.sq = Math.sin(this.t * 90 + e.seed * 9) * 0.025; } }
      let [wx, wy, wz] = this.world(e.px, e.py, e.pz); wx += e.ox; wy += e.oy; wz += e.oz;
      let sc = e.s, al = this.layerAlpha(e.py - this.af) * show;
      if (e.suck) { const q = e.suck; q.t += dt * 2.3; if (q.t >= 1) { this.ents.delete(e.id); continue; } const [hx, hy, hz] = this.world(q.x, q.y, q.z), u = q.t * q.t, an = u * 5, dx = wx - hx, dz = wz - hz; wx = hx + (dx * Math.cos(an) - dz * Math.sin(an)) * (1 - u); wz = hz + (dx * Math.sin(an) + dz * Math.cos(an)) * (1 - u); wy = hy + (wy - hy) * (1 - u); sc *= 1 - u; }
      let yaw = 0; if (e.turn) { e.turn = Math.max(0, e.turn - dt * 2.1); const u = e.turn, r = (u * u * (3 - 2 * u)) * Math.PI / 2, cr = Math.cos(r), sr = Math.sin(r), k2 = 1 + 0.05 * Math.sin(u * Math.PI); [wx, wz] = [(cr * wx + sr * wz) * k2, (-sr * wx + cr * wz) * k2]; yaw = r; }
      if (e.k === 'magma' && al > 0.12 && !dead && Math.random() < dt * 2.2) fx.part({ x: wx + (Math.random() - 0.5) * 0.6, y: wy + 0.5, z: wz + (Math.random() - 0.5) * 0.6, vy: 0.9, type: P.glow, s: 0.15, life: 0.8, r: 1, gr: 0.5, b: 0.1 });
      const dd = e.py - this.af, dim = 1 - 0.42 * ss(0, 1, -dd) * (1 - this.whole), grp = dd < -0.5 && this.whole < 0.5 ? 0 : 1;
      if (e.k === 'vine') { if (al > 0.05) { const u = ss(0, 0.9, dd) * (1 - this.whole); extras.vines.push({ iPos: [wx, wy, wz, sc * (1 - u * 0.5)], iFx: [e.seed, dim * (1 - u * 0.55), 1, 0] }); }; continue; }
      if (e.k === 'hole') { extras.holes.push({ iPos: [wx, wy, wz, 1.7 * sc * (1 + (e.pulse || 0) * 0.25)], iFx: [e.hp, Math.max(0.25 * show, al) * (dd < -0.5 ? 0.6 : 1), 0, 0] }); continue; }
      const c = this.col(e.c), hot = fullPreview?.has(Math.round(e.py)) ? 0.35 + 0.25 * Math.sin(this.t * 12 - (e.px + e.pz)) : 0, line = d?.lines?.has(g.i(Math.round(e.px), e.y, Math.round(e.pz))) ? 0.35 : 0, grey = dead * 0.75;
      const S = 0.94 * sc, sy = S * (1 + e.sq), sx = S * (1 - e.sq * 0.5), lum = dim * (1 - dead * 0.35);
      const up = ss(0, 0.9, dd) * (1 - this.whole) * 0.6, acc = this.ac || c;
      const isTool = this.toolCell && this.toolCell.id === e.id;
      let seed = e.seed; if (e.k === 'hour' || e.k === 'flick') { const now = e.k === 'hour' ? (g.at(e.x, e.y, e.z)?.t ?? e.t) / e.t0 : e.off ? 0 : 1; e.lv += (now - e.lv) * (1 - Math.exp(-dt * 9)); seed = clamp(e.lv, 0, 1); }
      blocks.push({ x: wx, y: wy - (S - sy) * 0.5, z: wz, yaw, sx, sy, sz: sx, seed, r: ((c.r * (1 - up) + acc.r * up) * (1 - grey) + 0.12 * grey) * lum, g: ((c.g * (1 - up) + acc.g * up) * (1 - grey) + 0.15 * grey) * lum, b: ((c.b * (1 - up) + acc.b * up) * (1 - grey) + 0.2 * grey) * lum, a: al, look: e.look ?? this.look(e.k, e.hp), glow: e.glow + hot + line + (e.gem ? 0.22 : 0) + beat + (isTool ? 0.7 : 0), flash: e.flash * (this.theme.soft ? 0.4 : 1) + hot * 0.18 }, grp);
      if (e.gem && al > 0.12) { const q = GEMC[e.id % 4]; extras.gems.push({ iPos: [wx, wy + 0.02, wz, e.seed * 6], iCol: [q.r * dim, q.g * dim, q.b * dim, sc * (al > 0.5 ? 1 : 0.75)] }); if (Math.random() < dt * 0.45 && !dead) fx.part({ x: wx + (Math.random() - 0.5) * 0.7, y: wy + 0.5, z: wz + (Math.random() - 0.5) * 0.7, vy: 0.4, type: P.star, s: 0.34, life: 0.8, r: q.r, gr: q.g, b: q.b, vr: 2 }); }
      if (e.k === 'bomb' && al > 0.12) { extras.cores.push({ iPos: [wx, wy, wz, sc * (al > 0.5 ? 1 : 0.7)] }); if (Math.random() < dt * 5 && al > 0.5) fx.part({ x: wx, y: wy + 0.45, z: wz, vx: (Math.random() - 0.5), vy: 1.6, vz: (Math.random() - 0.5), type: P.spark, s: 0.08, g: 4, life: 0.4, r: 1, gr: 0.5, b: 0.15 }); }
    }

    // landing preview
    if (d) {
      d.k = Math.min(1, d.k + dt * 7);
      if (d.target) for (const [cx, cy, cz] of d.p.cells) { const x = d.target.x + cx, y = d.target.y + cy, z = d.target.z + cz; if (!g.inside(x, y, z)) continue; const [wx, wy, wz] = this.world(x, y, z), c = this.col(d.p.color); blocks.push({ x: wx, y: wy, z: wz, sx: 0.93, sy: 0.93, sz: 0.93, seed: 0.5, r: c.r, g: c.g, b: c.b, a: 0.95, look: d.target.ok ? LOOK.ghost : LOOK.bad, glow: 0, flash: 0 }, 1); }
    }
    // tray
    for (let i = 0; i < 3; i++) {
      const f = this.trayFx[i]; f.in = Math.min(1, f.in + dt * 3.2); if (f.spin) { f.spin *= Math.exp(-dt * 16); if (Math.abs(f.spin) < 0.002) f.spin = 0; } if (f.tilt) { f.tilt.a *= Math.exp(-dt * 14); if (Math.abs(f.tilt.a) < 0.002) f.tilt = null; }
      if (!g.tray[i] || !this.slots[i] || this.silent) continue; const dr = d?.slot === i, inK = clamp(f.in, 0, 1), pop = 1 + 1.9 * (inK - 1) ** 3 + 0.9 * (inK - 1) ** 2, hv = f.hover = (f.hover || 0) + ((this.hoverSlot === i ? 1 : 0) - (f.hover || 0)) * (1 - Math.exp(-dt * 14));
      const usable = dr || g.over ? true : (f.fit ??= g.fitsAnywhere(g.tray[i]));
      for (const c of this.pieceCells(i, dr ? d : null)) {
        const col = this.col(c.c), s = c.s * 0.94 * (dr ? 1 : pop * (1 + hv * 0.08)), m = (usable ? 1 : 0.35) * c.lit, al = (dr ? 0.97 : 1) * show;
        if (s <= 0.004) continue; const bob = dr ? 0 : Math.sin(this.t * 1.8 + i * 1.3) * 0.02 * c.s;
        blocks.push({ x: c.x, y: c.y + bob, z: c.z, yaw: c.yaw, tilt: c.tilt, sx: s, sy: s, sz: s, seed: c.e.k === 'hour' ? 1 : c.e.k === 'flick' ? (g.dark ? 0 : 1) : c.seed, r: col.r * m, g: col.g * m, b: col.b * m, a: usable ? al : 0.5 * al, look: this.look(c.e.k, c.e.k === 'ice' ? 2 : 1), glow: hv * 0.2 + (g.tray[i].lifeline ? 0.3 + 0.25 * Math.sin(this.t * 5) : 0) + (dr ? 0.08 : 0) + (c.e.gem ? 0.22 : 0) + beat, flash: 0 }, 1);
        if (g.tray[i].lifeline && Math.random() < dt * 5) fx.part({ x: c.x + (Math.random() - 0.5) * s, y: c.y + (Math.random() - 0.5) * s, z: c.z + (Math.random() - 0.5) * s, vy: 0.3, type: P.star, s: 0.5 * s, life: 0.7, r: 1, gr: 0.82, b: 0.35, vr: 2 });
        if (c.e.gem) { const q = GEMC[i]; extras.gems.push({ iPos: [c.x, c.y + bob, c.z, c.seed * 6], iCol: [q.r, q.g, q.b, s] }); }
        if (c.e.k === 'bomb') extras.cores.push({ iPos: [c.x, c.y + bob, c.z, s] });
      }
    }
    // layer floor, frames and highlights
    const ac = this.ac = this.color.set(this.theme.accent), tgt = new Set(); if (d?.target?.ok) for (const [a, b, c] of d.p.cells) if (d.target.y + b === this.active) tgt.add((d.target.z + c) * g.n + d.target.x + a);
    if (this.tool && this.toolCell) tgt.add(this.toolCell.z * g.n + this.toolCell.x);
    const left = g.area - g.layerCount(this.active), hotLayer = left > 0 && left <= Math.max(2, Math.round(g.area / 9)) && !g.over, vis = show * (1 - this.whole);
    for (let i = 0; i < g.mask.length; i++) {
      if (!g.mask[i]) continue; const x = i % g.n, z = Math.floor(i / g.n), y = this.af, [wx, , wz] = this.world(x, 0, z);
      if (vis > 0.02) extras.tiles.push({ iPos: [wx, this.elev(y) + 0.025, wz, 1], iCol: [ac.r, ac.g, ac.b, vis], iFx: [0.62, hotLayer && !g.at(x, this.active, z) ? 1 : fullPreview?.size ? 0.6 : 0, tgt.has(i) ? 1 : 0, 0] });
      if (this.af > 0.3 || this.whole > 0.1) extras.tiles.push({ iPos: [wx, 0.012, wz, 1], iCol: [ac.r, ac.g, ac.b, 0.28 * show * Math.max(this.whole, ss(0.3, 1, this.af))], iFx: [0.5, 0, 0, 0] });
    }
    for (let y = 0; y < g.h; y++) { const a = Math.max(0, 1 - Math.abs(y - this.af) * 1.2); extras.frames.push({ iPos: [0, this.elev(y) + 0.02, 0, g.n + 1.08], iCol: [ac.r, ac.g, ac.b, (0.13 + a * 0.85 * (1 - this.whole)) * show] }); }
    extras.frames.push({ iPos: [0, this.elev(g.h - 1) + 1, 0, g.n + 1.08], iCol: [ac.r, ac.g, ac.b, 0.14 * show] });
    blocks.end(this.stage.camera); extras.end();
  }
  refreshFits() { for (const f of this.trayFx) f.fit = undefined; }
}
