// Offline synthesis: every instrument and effect is computed once into a Float32Array. No audio files anywhere.
export const SR = 44100;
const TAU = Math.PI * 2;
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const fill = (sec, fn) => { const b = buf(sec), n = b.length; for (let i = 0; i < n; i++) b[i] = fn(i / SR, i); const f = Math.min(n, 400); for (let i = 0; i < f; i++) b[n - 1 - i] *= i / f; return b; };
const norm = (b, peak = 0.9) => { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < b.length; i++) b[i] *= peak / m; return b; };
const ex = (t, d) => Math.exp(-t / d);
const att = (t, a) => Math.min(1, t / a);
/** Sweepable state-variable filter. mode: 'lp' | 'bp' | 'hp' */
function filt(b, cut, q = 0.8, mode = 'lp') {
  let lo = 0, bp = 0; const o = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) { const f = 2 * Math.sin(Math.PI * Math.min(0.22, (typeof cut === 'function' ? cut(i / SR) : cut) / SR)); for (let k = 0; k < 2; k++) { const hp = b[i] - lo - bp / q; bp += f * hp * 0.5; lo += f * bp * 0.5; if (k) o[i] = mode === 'lp' ? lo : mode === 'bp' ? bp : hp; } }
  return o;
}
const noise = (sec, env) => fill(sec, (t) => rnd() * env(t));
const mix = (...l) => { const o = new Float32Array(Math.max(...l.map(([b, , d = 0]) => b.length + Math.round(d * SR)))); for (const [b, g, d = 0] of l) { const s = Math.round(d * SR); for (let i = 0; i < b.length; i++) o[i + s] += b[i] * g; } return o; };
const sat = (b, k) => { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k); return b; };

export const INSTR = {
  oud: (f) => fill(1.2, (t) => { let s = 0; const H = Math.min(12, Math.floor(8000 / f)), b = 1 + 0.006 * ex(t, 0.03); for (let h = 1; h <= H; h++) s += Math.sin(Math.PI * h * 0.22) * (Math.sin(TAU * f * h * b * t) + 0.6 * Math.sin(TAU * f * h * 0.9965 * t + h)) / h * ex(t, 0.42 / (1 + h * 0.5)); return (s + 0.25 * rnd() * ex(t, 0.004)) * att(t, 0.0015); }),
  kalimba: (f) => fill(1.6, (t) => att(t, 0.002) * (Math.sin(TAU * f * t) * ex(t, 0.45) + 0.28 * Math.sin(TAU * f * 2.01 * t) * ex(t, 0.2) + 0.22 * Math.sin(TAU * f * 5.43 * t) * ex(t, 0.05) + 0.12 * rnd() * ex(t, 0.006))),
  marimba: (f) => fill(0.9, (t) => att(t, 0.002) * (Math.sin(TAU * f * t) * ex(t, 0.22) + 0.3 * Math.sin(TAU * f * 3.93 * t) * ex(t, 0.06) + 0.1 * Math.sin(TAU * f * 9.2 * t) * ex(t, 0.02))),
  epiano: (f) => fill(1.7, (t) => att(t, 0.003) * ex(t, 0.6) * (Math.sin(TAU * f * t + 1.1 * ex(t, 0.35) * Math.sin(TAU * f * t)) + 0.2 * ex(t, 0.08) * Math.sin(TAU * f * 14 * t * (f < 600 ? 1 : 0.5)) + 0.3 * Math.sin(TAU * f * 1.004 * t))),
  steel: (f) => fill(1.3, (t) => att(t, 0.004) * (Math.sin(TAU * f * t) * ex(t, 0.38) + 0.55 * Math.sin(TAU * f * 2.003 * t + 0.3) * ex(t, 0.28) * (1 + 0.25 * Math.sin(TAU * 6 * t)) + 0.24 * Math.sin(TAU * f * 3.01 * t) * ex(t, 0.14) + 0.12 * Math.sin(TAU * f * 4.17 * t) * ex(t, 0.07))),
  pluck: (f) => fill(0.9, (t) => { let s = 0; const H = Math.min(14, Math.floor(9000 / f)); for (let h = 1; h <= H; h++) s += (Math.sin(TAU * f * h * t) + 0.7 * Math.sin(TAU * f * h * 1.005 * t + h)) / h * ex(t, 0.5 / (1 + h * 0.75)); return s * att(t, 0.002); }),
  lead: (f) => fill(1.5, (t) => { let s = 0; const vib = 0.0035 * Math.sin(TAU * 5.2 * t) * att(t, 0.3) / 5.2 * 5; const H = Math.min(12, Math.floor(8000 / f)); for (let h = 1; h <= H; h++) { const a = 1 / h * Math.exp(-h * 0.13); s += a * (Math.sin(TAU * f * h * (t + vib * 0.06)) + Math.sin(TAU * f * h * 1.006 * t + h * 2) + 0.6 * Math.sin(TAU * f * h * 0.995 * t + h)); } return s * att(t, 0.008) * (0.35 + 0.65 * ex(t, 0.3)) * (t > 1.1 ? (1.5 - t) / 0.4 : 1); }),
  flute: (f) => filt(fill(2.6, (t) => { const v = Math.sin(TAU * 4.8 * t) * 0.02 * att(t, 0.6); return att(t, 0.14) * (t > 1.9 ? (2.6 - t) / 0.7 : 1) * (Math.sin(TAU * f * t + v * 4) + 0.22 * Math.sin(TAU * f * 2 * t) + 0.06 * Math.sin(TAU * f * 3 * t) + 0.035 * rnd()); }), 5200),
  pad: (f) => filt(fill(3.4, (t) => { let s = 0; for (const [d, p] of [[1, 0], [1.004, 1], [0.996, 2], [2.002, 3]]) for (let h = 1; h < 6; h++) s += Math.sin(TAU * f * d * h * t + p * h) / (h * h) * (d > 2 ? 0.35 : 1); return s * att(t, 0.5) * (t > 2.3 ? Math.max(0, (3.4 - t) / 1.1) : 1); }), 2400),
  punch: (f) => filt(fill(0.5, (t) => { let s = 0; for (let h = 1; h < 12; h++) s += Math.sin(TAU * f * h * t) / h; return (s * 0.7 + Math.sin(TAU * f * t)) * att(t, 0.003) * ex(t, 0.2); }), (t) => 240 + 1500 * ex(t, 0.07), 1.3),
  round: (f) => fill(0.8, (t) => att(t, 0.006) * ex(t, 0.3) * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2 * t) * ex(t, 0.12) + 0.12 * Math.sin(TAU * f * 3 * t) * ex(t, 0.06))),
  drive: (f) => filt(fill(0.4, (t) => { let s = 0; for (let h = 1; h < 16; h++) s += (Math.sin(TAU * f * h * t) + Math.sin(TAU * f * 1.007 * h * t)) / h; return s * att(t, 0.003) * ex(t, 0.16); }), (t) => 300 + 2200 * ex(t, 0.05), 1.6),
  chime: (f) => fill(2.0, (t) => att(t, 0.002) * (Math.sin(TAU * f * t + 0.9 * ex(t, 0.2) * Math.sin(TAU * f * 3.5 * t)) * ex(t, 0.5) + 0.4 * Math.sin(TAU * f * 2 * t) * ex(t, 0.35) + 0.18 * Math.sin(TAU * f * 5.04 * t) * ex(t, 0.12))),
};

const metal = (sec, parts, d) => fill(sec, (t) => parts.reduce((s, [f, a, k = 1]) => s + a * Math.sin(TAU * f * t) * ex(t, d * k), 0) * att(t, 0.0012));
export const DRUMS = {
  anvil: () => norm(mix([metal(0.5, [[1240, 1], [2710, 0.7, 0.8], [4380, 0.5, 0.5], [6150, 0.3, 0.3]], 0.1), 1], [filt(noise(0.03, (t) => ex(t, 0.004)), 4500, 1, 'bp'), 0.7])),
  tick: () => norm(mix([metal(0.05, [[2300, 1], [3650, 0.6]], 0.006), 1], [filt(noise(0.02, (t) => ex(t, 0.002)), 6500, 1, 'bp'), 0.8])),
  bell: () => norm(mix([metal(0.22, [[4150, 1], [5480, 0.9], [6790, 0.7], [8120, 0.5]], 0.045), 1], [filt(noise(0.12, (t) => att(t, 0.004) * ex(t, 0.03)), 7600, 1.2, 'bp'), 0.6])),
  crash: () => norm(mix([filt(noise(1.5, (t) => ex(t, 0.38)), 5200, 0.7, 'hp'), 1], [metal(1.2, [[3170, 1], [4210, 0.8], [5630, 0.6], [7420, 0.5]], 0.3), 0.16])),
  frame: () => norm(mix([fill(0.4, (t) => Math.sin(TAU * (92 * t + 1.1 * (1 - ex(t, 0.02)))) * ex(t, 0.13)), 1], [filt(noise(0.06, (t) => ex(t, 0.008)), 1500, 1, 'bp'), 0.5])),
  kick: () => norm(sat(fill(0.34, (t) => { const ph = 48 * t + (120 * (1 - Math.exp(-t / 0.028))) * 0.028; return Math.sin(TAU * ph) * ex(t, 0.13) * 1.5 + rnd() * 0.25 * ex(t, 0.003); }), 1.3)),
  snare: () => norm(mix([filt(noise(0.24, (t) => ex(t, 0.07)), 2600, 0.7, 'bp'), 1.4], [fill(0.16, (t) => Math.sin(TAU * (190 * t + 2 * (1 - ex(t, 0.02)))) * ex(t, 0.05)), 0.7])),
  clap: () => norm(filt(fill(0.26, (t) => rnd() * (ex(t % 0.011, 0.004) * (t < 0.033 ? 1 : 0) + (t >= 0.033 ? ex(t - 0.033, 0.06) : 0))), 1700, 1.1, 'bp')),
  hat: () => norm(filt(noise(0.07, (t) => ex(t, 0.014)), 8200, 0.9, 'hp')),
  open: () => norm(filt(noise(0.3, (t) => ex(t, 0.075)), 7600, 0.9, 'hp')),
  shaker: () => norm(filt(noise(0.1, (t) => att(t, 0.02) * ex(t, 0.026)), 6200, 1, 'bp')),
  rim: () => norm(fill(0.06, (t) => (Math.sin(TAU * 1720 * t) + 0.6 * Math.sin(TAU * 1130 * t)) * ex(t, 0.011))),
  conga: () => norm(fill(0.24, (t) => Math.sin(TAU * (215 * t + 1.1 * (1 - ex(t, 0.02)))) * ex(t, 0.07) + rnd() * 0.15 * ex(t, 0.006))),
};

const pings = (sec, n, lo, hi, spread, dec) => { const o = buf(sec); for (let k = 0; k < n; k++) { const f = lo * (hi / lo) ** Math.abs(rnd()), s = Math.floor(Math.abs(rnd()) ** 1.6 * spread * SR), a = 0.3 + Math.abs(rnd()) * 0.7, d = dec * (0.4 + Math.abs(rnd())); for (let i = s; i < o.length; i++) { const t = (i - s) / SR; if (t > d * 6) break; o[i] += a * Math.sin(TAU * f * t) * ex(t, d) * att(t, 0.0008); } } return o; };
const blip = (f0, f1, dur, d, curve = 1) => fill(dur, (t, i) => { const k = t / dur; return Math.sin(TAU * (f0 * t + (f1 - f0) * t * k ** curve / (curve + 1))) * att(t, 0.003) * ex(t, d); });

export const SFX = {
  // Sunscar, Thunderhead, Glowdeep, Voltline, Northreach: a placing sound and a slicing sound each
  snapSand: () => norm(mix([fill(0.18, (t) => Math.sin(TAU * (138 * t + 1.1 * (1 - ex(t, 0.014)))) * ex(t, 0.045)), 1.1], [filt(noise(0.13, (t) => att(t, 0.004) * ex(t, 0.03) * (0.5 + 0.5 * Math.abs(rnd()))), 3000, 0.9, 'bp'), 1])),
  sandfall: () => norm(mix([filt(noise(1.4, (t) => att(t, 0.01) * ex(t, 0.34) * (0.45 + 0.55 * Math.abs(rnd()))), (t) => 1200 + 4600 * ex(t, 0.3), 0.8, 'bp'), 1.2], [pings(1.1, 26, 420, 1700, 0.3, 0.03), 0.6], [fill(0.7, (t) => Math.sin(TAU * (52 * t + 3 * (1 - ex(t, 0.04)))) * ex(t, 0.18)), 1])),
  crumble: () => norm(mix([filt(noise(0.8, (t) => att(t, 0.01) * ex(t, 0.2) * (Math.abs(rnd()) > 0.5 ? 1 : 0.2)), (t) => 3600 - 2600 * t, 1, 'bp'), 1.2], [pings(0.6, 14, 300, 1100, 0.25, 0.025), 0.6])),
  snapStorm: () => norm(mix([fill(0.2, (t) => Math.sin(TAU * (120 * t + 1.5 * (1 - ex(t, 0.012)))) * ex(t, 0.05)), 1.1], [filt(fill(0.1, (t) => (((t * 930) % 1) * 2 - 1) * ex(t, 0.014)), 3400, 1.2, 'bp'), 0.5], [filt(noise(0.04, (t) => ex(t, 0.006)), 5200, 1, 'bp'), 0.7])),
  thunder: () => norm(sat(mix([filt(noise(2.0, (t) => ex(t, 0.5) * (0.55 + 0.45 * Math.sin(t * 31 + 2 * Math.sin(t * 13)))), (t) => 160 + 2600 * ex(t, 0.09), 0.8), 1.7], [filt(noise(0.16, (t) => ex(t, 0.02)), 4200, 0.8, 'hp'), 0.55], [fill(1.2, (t) => Math.sin(TAU * (40 * t + 4 * (1 - ex(t, 0.06)))) * ex(t, 0.32)), 1.1]), 1.5)),
  zapfill: () => norm(mix([filt(fill(0.24, (t) => { const f = 2400 * ex(t, 0.05) + 190; return (((t * f) % 1) * 2 - 1) * ex(t, 0.055); }), (t) => 6500 * ex(t, 0.08) + 500, 1.4), 0.9], [pings(0.3, 9, 2600, 7200, 0.07, 0.03), 0.4], [fill(0.16, (t) => Math.sin(TAU * 130 * t) * ex(t, 0.04)), 0.7])),
  snapCap: () => norm(mix([blip(210, 130, 0.16, 0.05, 0.7), 1], [blip(620, 980, 0.08, 0.025, 1.4), 0.35, 0.02], [filt(noise(0.06, (t) => ex(t, 0.012)), 900, 1, 'bp'), 0.8])),
  sporeburst: () => norm(mix([filt(noise(1.0, (t) => att(t, 0.03) * ex(t, 0.22)), (t) => 700 + 2600 * ex(t, 0.2), 0.9, 'bp'), 1], [pings(1.5, 34, 900, 3600, 0.75, 0.09), 0.55], [fill(0.5, (t) => Math.sin(TAU * (70 * t + 2.5 * (1 - ex(t, 0.05)))) * ex(t, 0.14)), 1])),
  sprout: () => norm(mix([blip(190, 520, 0.26, 0.1, 1.5), 1], [blip(760, 1280, 0.12, 0.04, 1.2), 0.4, 0.12], [filt(noise(0.18, (t) => Math.sin(Math.PI * Math.min(1, t / 0.18))), (t) => 600 + 3000 * t, 1.4, 'bp'), 0.4])),
  snapVolt: () => norm(mix([fill(0.16, (t) => Math.sin(TAU * (165 * t + 1.2 * (1 - ex(t, 0.01)))) * ex(t, 0.04)), 1], [filt(fill(0.09, (t) => Math.sign(Math.sin(TAU * 1240 * t)) * ex(t, 0.013)), 3200), 0.28], [filt(noise(0.03, (t) => ex(t, 0.004)), 4600, 1, 'bp'), 0.7])),
  powercut: () => norm(mix([filt(fill(1.0, (t) => { const f = 70 + 1100 * ex(t, 0.2); return (((t * f) % 1) + ((t * f * 1.008) % 1) - 1) * ex(t, 0.26); }), (t) => 4200 * ex(t, 0.22) + 260, 1.5), 0.9], [pings(0.9, 34, 1900, 7400, 0.4, 0.04), 0.35], [filt(noise(0.4, (t) => ex(t, 0.07)), 2600, 0.8, 'bp'), 0.6])),
  lampon: () => norm(mix([fill(0.05, (t) => Math.sin(TAU * 1500 * t) * ex(t, 0.007)), 0.7], [fill(0.34, (t) => (Math.sin(TAU * 494 * t) + 0.5 * Math.sin(TAU * 741 * t)) * att(t, 0.02) * ex(t, 0.1)), 0.8, 0.03])),
  lampoff: () => norm(mix([fill(0.05, (t) => Math.sin(TAU * 1050 * t) * ex(t, 0.007)), 0.7], [fill(0.24, (t) => Math.sin(TAU * (330 * t - 190 * t * t)) * att(t, 0.01) * ex(t, 0.07)), 0.8, 0.02])),
  snapFrost: () => norm(mix([fill(0.18, (t) => Math.sin(TAU * (172 * t + 1.1 * (1 - ex(t, 0.01)))) * ex(t, 0.04)), 1], [pings(0.28, 8, 3000, 7600, 0.03, 0.03), 0.4], [filt(noise(0.08, (t) => (Math.abs(rnd()) > 0.6 ? 1 : 0.2) * ex(t, 0.018)), 3600, 1, 'bp'), 0.8])),
  glacier: () => norm(mix([filt(noise(1.2, (t) => (Math.abs(rnd()) > 0.86 ? 1 : 0.12) * ex(t, 0.22)), 2200, 0.8, 'bp'), 1.3], [pings(1.5, 52, 1600, 8200, 0.5, 0.07), 0.5], [fill(0.9, (t) => Math.sin(TAU * (46 * t + 3.4 * (1 - ex(t, 0.05)))) * ex(t, 0.22)), 1.1])),
  freeze: () => norm(mix([pings(0.6, 26, 2200, 8000, 0.3, 0.035), 0.7], [filt(noise(0.5, (t) => Math.sin(Math.PI * Math.min(1, t / 0.42)) ** 2 * (Math.abs(rnd()) > 0.7 ? 1 : 0.2)), (t) => 2400 + 7000 * t, 1.1, 'bp'), 1])),
  // placement bodies: one tactile "click + thock" per world
  snapGlass: () => norm(mix([fill(0.2, (t) => Math.sin(TAU * (150 * t + 1.4 * (1 - ex(t, 0.012)))) * ex(t, 0.045)), 1.1], [pings(0.2, 5, 2400, 5200, 0.006, 0.02), 0.28], [filt(noise(0.03, (t) => ex(t, 0.004)), 3800, 1, 'bp'), 0.9])),
  snapWood: () => norm(mix([fill(0.18, (t) => Math.sin(TAU * (330 * t + 0.8 * (1 - ex(t, 0.008)))) * ex(t, 0.035) + 0.5 * Math.sin(TAU * 872 * t) * ex(t, 0.016)), 1], [filt(noise(0.04, (t) => ex(t, 0.005)), 1900, 1, 'bp'), 0.9])),
  snapWater: () => norm(mix([blip(260, 920, 0.15, 0.06, 1.6), 0.9], [blip(420, 1300, 0.09, 0.035, 1.4), 0.4, 0.055], [filt(noise(0.12, (t) => att(t, 0.004) * ex(t, 0.025)), 1500, 0.9, 'bp'), 0.6], [fill(0.14, (t) => Math.sin(TAU * 110 * t) * ex(t, 0.04)), 0.6])),
  snapSynth: () => norm(mix([blip(900, 180, 0.12, 0.04, 0.4), 0.7], [fill(0.16, (t) => Math.sin(TAU * (95 * t + 1.3 * (1 - ex(t, 0.014)))) * ex(t, 0.05)), 1], [filt(noise(0.03, (t) => ex(t, 0.004)), 5200, 1, 'bp'), 0.7])),
  snapStone: () => norm(mix([fill(0.2, (t) => Math.sin(TAU * (105 * t + 1.6 * (1 - ex(t, 0.012)))) * ex(t, 0.05)), 1.2], [filt(noise(0.07, (t) => ex(t, 0.012)), 1300, 1, 'bp'), 1], [pings(0.2, 5, 700, 1900, 0.01, 0.012), 0.3])),
  quake: () => norm(mix([filt(noise(1.3, (t) => ex(t, 0.3) * (0.6 + 0.4 * Math.abs(rnd()))), (t) => 300 + 2600 * ex(t, 0.16)), 1.1], [pings(1.2, 30, 260, 1500, 0.5, 0.03), 0.6], [filt(noise(1.2, (t) => att(t, 0.05) * ex(t, 0.35)), 4800, 0.8, 'hp'), 0.22])),
  snapBrass: () => norm(mix([metal(0.3, [[880, 1], [1330, 0.6], [2490, 0.4, 0.6], [3920, 0.25, 0.4]], 0.055), 0.6], [fill(0.15, (t) => Math.sin(TAU * (140 * t + 1.2 * (1 - ex(t, 0.012)))) * ex(t, 0.045)), 1], [filt(noise(0.03, (t) => ex(t, 0.004)), 3600, 1, 'bp'), 0.8])),
  clank: () => { const b = buf(1.3); for (let k = 0; k < 13; k++) { const s = Math.floor(Math.abs(rnd()) ** 1.5 * 0.55 * SR), f = 420 * 2 ** (Math.abs(rnd()) * 2.6), p = metal(0.5, [[f, 1], [f * 1.51, 0.6], [f * 2.76, 0.5, 0.6], [f * 4.1, 0.3, 0.4]], 0.07), g = 0.3 + Math.abs(rnd()) * 0.6; for (let i = 0; i < p.length && s + i < b.length; i++) b[s + i] += p[i] * g; } return norm(mix([b, 1], [filt(noise(0.4, (t) => ex(t, 0.06)), 3000, 0.8, 'bp'), 0.8])); },
  snapSnow: () => norm(mix([filt(noise(0.16, (t) => att(t, 0.006) * ex(t, 0.035) * (0.5 + 0.5 * Math.abs(rnd()))), 2300, 0.9, 'bp'), 1.3], [fill(0.16, (t) => Math.sin(TAU * (130 * t + 0.9 * (1 - ex(t, 0.014)))) * ex(t, 0.045)), 1], [pings(0.25, 3, 2600, 4200, 0.02, 0.04), 0.2])),
  jingle: () => { const b = buf(1.5); for (let k = 0; k < 9; k++) { const s = Math.floor(k * 0.085 * SR), g = ex(k * 0.085, 0.4); for (const f of [4150, 5480, 6790]) for (let i = 0; i < SR * 0.25 && s + i < b.length; i++) { const t = i / SR; b[s + i] += g * Math.sin(TAU * f * (1 + 0.01 * k) * t) * ex(t, 0.05) * att(t, 0.001); } } return norm(mix([b, 0.4], [pings(1.4, 40, 1900, 7500, 0.4, 0.06), 0.4], [filt(noise(0.6, (t) => ex(t, 0.1)), 3200, 0.7, 'bp'), 0.7])); },
  snapPop: () => norm(mix([blip(520, 190, 0.09, 0.03, 0.5), 0.9], [filt(noise(0.05, (t) => ex(t, 0.008)), 2600, 1, 'bp'), 0.9], [fill(0.15, (t) => Math.sin(TAU * (125 * t + 1.3 * (1 - ex(t, 0.013)))) * ex(t, 0.045)), 1])),
  firework: () => { const c = buf(1.7); for (let k = 0; k < 90; k++) { const s = Math.floor((0.12 + Math.abs(rnd()) ** 0.8 * 1.2) * SR), g = 0.5 * ex(s / SR, 0.6); for (let i = 0; i < 130 && s + i < c.length; i++) c[s + i] += rnd() * g * ex(i / SR, 0.0008); } return norm(mix([fill(0.8, (t) => Math.sin(TAU * (55 * t + 3.4 * (1 - ex(t, 0.04)))) * ex(t, 0.2)), 1.2], [filt(noise(0.9, (t) => ex(t, 0.13)), (t) => 500 + 3800 * ex(t, 0.08)), 1.2], [filt(c, 4200, 0.8, 'hp'), 1.3])); },
  launch: () => norm(mix([filt(noise(0.36, (t) => att(t, 0.02) * (t > 0.26 ? (0.36 - t) / 0.1 : 1)), (t) => 1200 + 9000 * t, 2, 'bp'), 1], [blip(700, 2300, 0.32, 0.4, 1), 0.25])),
  sizzle: () => norm(mix([filt(noise(0.7, (t) => att(t, 0.015) * ex(t, 0.18) * (0.5 + 0.5 * Math.abs(rnd()))), 5200, 0.7, 'hp'), 0.8], [blip(300, 120, 0.3, 0.1, 0.7), 0.7], [filt(noise(0.4, (t) => ex(t, 0.1)), 700, 1.4, 'bp'), 0.7])),
  ratchet: () => { const b = buf(0.75); for (let k = 0; k < 8; k++) { const s = Math.floor((k * 0.058 + k * k * 0.001) * SR), p = metal(0.09, [[1500 + k * 60, 1], [2850, 0.6], [4300, 0.35]], 0.012); for (let i = 0; i < p.length && s + i < b.length; i++) b[s + i] += p[i] * (0.6 + k * 0.05); } return norm(mix([b, 1], [fill(0.2, (t) => Math.sin(TAU * 92 * t) * ex(t, 0.05)), 0.9, 0.5])); },
  unwrap: () => norm(mix([filt(noise(0.28, (t) => Math.sin(Math.PI * Math.min(1, t / 0.28)) * (Math.abs(rnd()) > 0.6 ? 1 : 0.25)), (t) => 2600 + 9000 * t, 1, 'bp'), 1], [blip(500, 1500, 0.16, 0.07, 1.3), 0.6, 0.2])),
  pick: () => norm(mix([blip(420, 760, 0.07, 0.03), 1], [filt(noise(0.03, (t) => ex(t, 0.006)), 4200, 1, 'bp'), 0.4]), 0.7),
  hover: () => norm(fill(0.035, (t) => (Math.sin(TAU * 1450 * t) + 0.5 * Math.sin(TAU * 2900 * t)) * ex(t, 0.006)), 0.6),
  turn: () => norm(mix([filt(noise(0.14, (t) => Math.sin(Math.PI * Math.min(1, t / 0.12)) ** 2), (t) => 900 + t * 22000, 1.4, 'bp'), 1], [fill(0.05, (t) => Math.sin(TAU * 1200 * t) * ex(t, 0.008)), 0.35, 0.08])),
  layer: () => norm(mix([fill(0.1, (t) => Math.sin(TAU * 520 * t) * ex(t, 0.02) + 0.4 * Math.sin(TAU * 1560 * t) * ex(t, 0.01)), 1], [filt(noise(0.02, (t) => ex(t, 0.003)), 5000, 1, 'bp'), 0.5])),
  deny: () => norm(filt(fill(0.22, (t) => Math.sign(Math.sin(TAU * (t < 0.09 ? 165 : 124) * t)) * ex(t % 0.09, 0.07) * (t < 0.2 ? 1 : 0)), 900)),
  riser: () => norm(filt(noise(0.34, (t) => (t / 0.3) ** 2.2 * (t > 0.3 ? Math.max(0, (0.34 - t) / 0.04) : 1)), (t) => 500 + 9000 * (t / 0.34) ** 2, 2.2, 'bp')),
  slice: () => norm(mix([filt(noise(0.3, (t) => att(t, 0.02) * ex(t, 0.07)), (t) => 9000 * ex(t, 0.12) + 1500, 2.4, 'bp'), 1], [fill(0.5, (t) => (Math.sin(TAU * 3120 * t) + 0.6 * Math.sin(TAU * 4710 * t) + 0.4 * Math.sin(TAU * 6240 * t)) * ex(t, 0.11) * att(t, 0.004)), 0.28])),
  boom: () => norm(sat(mix([fill(1.5, (t) => Math.sin(TAU * (34 * t + 5.2 * (1 - ex(t, 0.075)))) * ex(t, 0.42) * att(t, 0.002)), 1.5], [filt(noise(0.7, (t) => ex(t, 0.12)), (t) => 120 + 1500 * ex(t, 0.06)), 1.2], [fill(0.05, (t) => rnd() * ex(t, 0.005)), 0.5]), 1.6), 0.97),
  shatter: () => norm(mix([pings(1.2, 70, 1900, 9500, 0.38, 0.05), 0.5], [filt(noise(0.5, (t) => ex(t, 0.07)), 5200, 0.8, 'hp'), 0.7], [pings(1.2, 14, 900, 2600, 0.1, 0.07), 0.4])),
  woodcrash: () => norm(mix([pings(0.9, 34, 300, 1700, 0.28, 0.03), 0.8], [filt(noise(0.7, (t) => ex(t, 0.13)), 2600, 0.8, 'bp'), 0.8], [pings(0.9, 12, 2400, 5200, 0.3, 0.03), 0.22])),
  splash: () => { const b = mix([filt(noise(1.3, (t) => att(t, 0.01) * (ex(t, 0.16) + 0.25 * ex(t, 0.5))), (t) => 800 + 4200 * ex(t, 0.2), 0.8, 'bp'), 1.2]); for (let k = 0; k < 16; k++) { const s = 0.08 + Math.abs(rnd()) * 0.75, p = blip(350 + Math.abs(rnd()) * 900, 900 + Math.abs(rnd()) * 1500, 0.1, 0.035, 1.5), g = 0.28 * (1.1 - s); for (let i = 0, o = Math.floor(s * SR); i < p.length && o + i < b.length; i++) b[o + i] += p[i] * g; } return norm(b); },
  zap: () => norm(mix([filt(fill(0.9, (t) => { const f = 1400 * ex(t, 0.14) + 60; return (((t * f * 1.3) % 1) * 2 - 1) * ex(t, 0.24); }), (t) => 5200 * ex(t, 0.2) + 300, 1.6), 0.9], [pings(0.9, 30, 2400, 8000, 0.35, 0.05), 0.3], [noise(0.5, (t) => ex(t, 0.08)), 0.3])),
  thud: () => norm(mix([fill(0.26, (t) => Math.sin(TAU * (62 * t + 1.1 * (1 - ex(t, 0.02)))) * ex(t, 0.08)), 1], [filt(noise(0.06, (t) => ex(t, 0.01)), 700), 0.8])),
  crack: () => norm(mix([pings(0.5, 22, 1500, 6500, 0.12, 0.018), 0.7], [filt(noise(0.25, (t) => (Math.abs(rnd()) > 0.92 ? 1 : 0.15) * ex(t, 0.06)), 3000, 1, 'bp'), 1.2])),
  blast: () => norm(sat(mix([fill(1.1, (t) => Math.sin(TAU * (42 * t + 4 * (1 - ex(t, 0.05)))) * ex(t, 0.3)), 1.4], [filt(noise(1.1, (t) => ex(t, 0.2)), (t) => 200 + 3500 * ex(t, 0.1)), 1.6]), 2), 0.97),
  vine: () => norm(filt(fill(0.5, (t) => rnd() * (0.3 + Math.abs(Math.sin(TAU * 17 * t)) ** 6) * Math.sin(Math.PI * t / 0.5)), (t) => 700 + 900 * t, 2.5, 'bp')),
  snip: () => norm(mix([filt(noise(0.05, (t) => ex(t, 0.007)), 6000, 1.4, 'bp'), 1], [filt(noise(0.2, (t) => ex(t, 0.05)), 2600, 0.8, 'bp'), 0.6, 0.02])),
  float: () => norm(mix([blip(240, 720, 0.3, 0.14, 1.2), 0.7], [blip(330, 1050, 0.26, 0.1, 1.2), 0.5, 0.09], [blip(460, 1500, 0.22, 0.08, 1.2), 0.35, 0.17])),
  suck: () => norm(mix([filt(noise(0.6, (t) => (t / 0.5) ** 2 * (t > 0.5 ? Math.max(0, (0.6 - t) / 0.1) : 1)), (t) => 3000 * (1 - t / 0.62) + 120, 2.4, 'bp'), 1.2], [fill(0.62, (t) => Math.sin(TAU * (420 * t - 310 * t * t)) * (t / 0.6) * (t > 0.56 ? 0 : 1)), 0.5], [fill(0.2, (t) => Math.sin(TAU * 46 * t) * ex(t, 0.06)), 1, 0.55])),
  nova: () => norm(mix([filt(noise(1.5, (t) => att(t, 0.02) * ex(t, 0.35)), (t) => 6500 * ex(t, 0.4) + 200, 1.2, 'bp'), 0.8], [fill(1.4, (t) => Math.sin(TAU * (48 * t + 5 * (1 - ex(t, 0.09)))) * ex(t, 0.36)), 1.3], [pings(1.4, 40, 1800, 9000, 0.6, 0.07), 0.3])),
  drip: () => norm(mix([blip(700, 1500, 0.08, 0.03, 1.5), 1], [fill(0.1, (t) => Math.sin(TAU * 190 * t) * ex(t, 0.03)), 0.6, 0.02])),
  click: () => norm(mix([fill(0.06, (t) => Math.sin(TAU * 880 * t) * ex(t, 0.012)), 1], [filt(noise(0.02, (t) => ex(t, 0.003)), 4000, 1, 'bp'), 0.6]), 0.7),
  whoosh: () => norm(filt(noise(0.5, (t) => Math.sin(Math.PI * t / 0.5) ** 2), (t) => 400 + 3200 * Math.sin(Math.PI * t / 0.5), 1.1, 'bp')),
  surge: () => norm(mix([filt(fill(1.1, (t) => { const f = 110 * 2 ** (t * 2.2); return (((t * f) % 1) + ((t * f * 1.01) % 1) - 1) * att(t, 0.05) * (t > 0.9 ? (1.1 - t) / 0.2 : 1); }), (t) => 400 + 7000 * (t / 1.1) ** 2, 1.8), 0.9], [filt(noise(1.1, (t) => (t / 1.1) ** 2 * (t > 1 ? (1.1 - t) / 0.1 : 1)), 6000, 1, 'hp'), 0.35])),
};
export function impulse() { // stereo room tail
  const n = Math.floor(1.9 * SR), ch = [new Float32Array(n), new Float32Array(n)];
  for (const c of ch) { let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR; lp += (rnd() - lp) * (0.75 * ex(t, 0.6) + 0.06); c[i] = lp * ex(t, 0.42) * att(t, 0.004); } }
  return ch;
}
export { norm };

// One place that knows every sound by name: an effect, a drum ("d:kick") or an instrument note ("oud:68").
const hz = (m) => 440 * 2 ** ((m - 69) / 12), RANGE = { punch: [28, 50], round: [28, 50], drive: [28, 50], pad: [50, 76], flute: [62, 80], chime: [60, 98], epiano: [56, 92], marimba: [56, 84], oud: [60, 88] };
export function jobs() { const l = [...Object.keys(SFX), ...Object.keys(DRUMS).map((k) => 'd:' + k)]; for (const k in INSTR) { const [a, b] = RANGE[k] || [64, 92]; for (let m = a; m <= b; m += 4) l.push(`${k}:${m}`); } return l; }
export function renderJob(k) { const [a, b] = k.split(':'); return b === undefined ? SFX[k]() : a === 'd' ? DRUMS[b]() : norm(INSTR[a](hz(+b)), 0.85); }
