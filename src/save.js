import platform from './platform/index.js';
import { LEVELS, WORLDS, seasonLeft } from './core/levels.js';
const KEY = 'slicr.v1', RULES = 2; // RULES goes up when scores stop being comparable
const blank = () => ({ boards: {}, levels: {}, seen: {}, ach: {}, stats: { layers: 0, gems: 0, games: 0, bestCombo: 0, perfect: 0, bombs: 0, holes: 0, vines: 0, bubbles: 0, ice: 0, magma: 0, gears: 0, gifts: 0, rockets: 0, hours: 0, storms: 0, spores: 0, flicks: 0, frosts: 0, lifelines: 0, multi: 0, surges: 0, dares: 0, pieces: 0 }, skin: 0, daily: { last: '', streak: 0 }, set: { music: 0.7, sfx: 0.9, motion: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, auto: true, buzz: true }, world: 0, dev: false, rules: RULES, oldBest: {}, tier: 0 });
export const save = blank();
try { const s = JSON.parse(platform.get(KEY) || 'null'); if (s) for (const k in save) if (s[k] !== undefined) save[k] = save[k] && typeof save[k] === 'object' ? { ...save[k], ...s[k] } : s[k]; if (s && s.rules !== RULES) { for (const k in save.boards) save.oldBest[k] = Math.max(save.oldBest[k] || 0, save.boards[k]?.[0]?.score || 0); save.boards = {}; save.rules = RULES; } } catch { /* private mode: play on without saving */ }
export function persist() { try { platform.set(KEY, JSON.stringify(save)); } catch { /* ignore */ } }
export function wipe() { const b = blank(); for (const k in b) save[k] = b[k]; persist(); }
/** Adds a score to a board (top 5). Returns {rank, record}. */
export function addScore(board, score, extra = {}) {
  const l = (save.boards[board] ||= []), record = score > 0 && (!l.length || score > l[0].score), e = { score, at: Date.now(), ...extra };
  l.push(e); l.sort((a, b) => b.score - a.score); l.length = Math.min(5, l.length); persist(); return { rank: l.indexOf(e), record };
}
export const best = (b) => save.boards[b]?.[0]?.score || 0;
export const worldStars = (w) => { let n = 0; for (let i = 1; i <= 20; i++) n += save.levels[w * 20 + i]?.stars || 0; return n; };
/** Seasonal worlds are only there in season (or with dev.unlock()). */
export const worldOpen = (w) => !!WORLDS[w] && (!WORLDS[w].fest || save.dev || seasonLeft() > 0);
export const levelOpen = (id) => save.dev || (id - 1) % 20 === 0 || !!save.levels[id - 1]?.stars;

export const skinOpen = (s) => save.dev || s.ok(save);
export const SKINS = [
  { id: 0, name: 'Glass', how: 'Always yours', ok: () => true }, { id: 1, name: 'Jelly', how: 'Slice 10 layers', ok: (s) => s.stats.layers >= 10 },
  { id: 5, name: 'Neon', how: 'Reach a 5× combo', ok: (s) => s.stats.bestCombo >= 5 }, { id: 4, name: 'Amber', how: '12 stars in Mosswood', ok: () => worldStars(0) >= 12 },
  { id: 2, name: 'Liquid', how: '12 stars in Coral Deep', ok: () => worldStars(1) >= 12 }, { id: 3, name: 'Galaxy', how: '12 stars in Starfall', ok: () => worldStars(2) >= 12 },
  { id: 13, name: 'Crystal', how: 'Slice 50 layers', ok: (s) => s.stats.layers >= 50 }, { id: 15, name: 'Soap bubble', how: 'Empty a whole cube', ok: (s) => s.stats.perfect >= 1 },
  { id: 14, name: 'Molten', how: '12 stars in Emberforge', ok: () => worldStars(3) >= 12 }, { id: 16, name: 'Clockwork', how: '12 stars in Brasswork', ok: () => worldStars(4) >= 12 },
  { id: 17, name: 'Snow globe', how: '12 stars in Winterlight (seasonal)', ok: () => worldStars(5) >= 12 }, { id: 18, name: 'Firework', how: '12 stars in Midnight (seasonal)', ok: () => worldStars(6) >= 12 },
  { id: 23, name: 'Sand art', how: '12 stars in Sunscar', ok: () => worldStars(7) >= 12 }, { id: 24, name: 'Storm glass', how: '12 stars in Thunderhead', ok: () => worldStars(8) >= 12 }, { id: 25, name: 'Glowcap', how: '12 stars in Glowdeep', ok: () => worldStars(9) >= 12 },
  { id: 26, name: 'Circuit', how: '12 stars in Voltline', ok: () => worldStars(10) >= 12 }, { id: 27, name: 'Northern', how: '12 stars in Northreach', ok: () => worldStars(11) >= 12 },
];
const lv = (n) => LEVELS.filter((l) => !l.fest && save.levels[l.id]?.stars).length >= n, any = (p, n) => Object.entries(save.boards).some(([k, b]) => k.startsWith(p) && b[0]?.score >= n);
export const ACH = [
  ['first', 'First cut', 'Slice your first layer', (s) => s.stats.layers >= 1], ['ten', 'Warming up', 'Slice 10 layers', (s) => s.stats.layers >= 10], ['hundred', 'Deli counter', 'Slice 100 layers', (s) => s.stats.layers >= 100], ['five00', 'Master slicer', 'Slice 500 layers', (s) => s.stats.layers >= 500],
  ['multi', 'Double decker', 'Slice 2 layers at once', (s) => s.stats.multi >= 2], ['combo3', 'On a roll', 'Reach a 3× combo', (s) => s.stats.bestCombo >= 3], ['combo6', 'Razor hands', 'Reach a 6× combo', (s) => s.stats.bestCombo >= 6], ['combo10', 'Untouchable', 'Reach a 10× combo', (s) => s.stats.bestCombo >= 10],
  ['perfect', 'Crystal clear', 'Empty the whole cube', (s) => s.stats.perfect >= 1], ['gems25', 'Gem hunter', 'Collect 25 gems', (s) => s.stats.gems >= 25], ['gems200', 'Crown jewels', 'Collect 200 gems', (s) => s.stats.gems >= 200], ['bombs', 'Short fuse', 'Set off 15 bombs', (s) => s.stats.bombs >= 15],
  ['ice', 'Ice breaker', 'Break 30 ice blocks', (s) => s.stats.ice >= 30], ['vines', 'Gardener', 'Cut 50 vines', (s) => s.stats.vines >= 50], ['bubbles', 'Pop star', 'Pop 40 bubbles', (s) => s.stats.bubbles >= 40], ['holes', 'Star maker', 'Collapse 15 black holes', (s) => s.stats.holes >= 15],
  ['surge', 'Surge protector', 'Trigger 5 surges', (s) => s.stats.surges >= 5], ['dares', 'Daredevil', 'Win 10 dares', (s) => s.stats.dares >= 10], ['beg', 'Graduate', '25,000 in Beginner', () => any('classic-beginner', 25000)], ['med', 'Sharp mind', '50,000 in Medium', () => any('classic-medium', 50000)],
  ['exp', 'Sixth sense', '75,000 in Expert', () => any('classic-expert', 75000)], ['w1', 'Trailblazer', 'Clear 10 levels', () => lv(10)], ['w3', 'World tour', 'Clear 60 levels', () => lv(60)], ['w7', 'Halfway round', 'Clear 100 levels', () => lv(100)], ['w15', 'Far from home', 'Clear 150 levels', () => lv(150)], ['w20', 'Off the map', 'Clear all 200 levels', () => lv(200)], ['hours', 'Just in time', 'Slice 40 hourglasses', (s) => s.stats.hours >= 40], ['storms', 'Storm chaser', 'Slice 40 storm blocks', (s) => s.stats.storms >= 40], ['spores', 'Forager', 'Slice 40 spores', (s) => s.stats.spores >= 40], ['flicks', 'Electrician', 'Slice 40 flicker blocks', (s) => s.stats.flicks >= 40], ['frosts', 'Warm hands', 'Slice 40 frost hearts', (s) => s.stats.frosts >= 40], ['magma', 'Smelter', 'Slice 40 magma blocks', (s) => s.stats.magma >= 40], ['gears', 'Watchmaker', 'Slice 40 gear blocks', (s) => s.stats.gears >= 40], ['gifts', 'Unwrapper', 'Open 40 presents', (s) => s.stats.gifts >= 40], ['rockets', 'Pyrotechnician', 'Launch 40 rockets', (s) => s.stats.rockets >= 40], ['life', 'Close call', 'Use a lifeline piece', (s) => s.stats.lifelines >= 1], ['daily', 'Regular', '3-day daily streak', (s) => s.daily.streak >= 3],
].map(([id, name, how, ok]) => ({ id, name, how, ok }));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
/** The day before a 'YYYY-MM-DD' day, so a daily streak counts from the day the cube belongs to, not from when the game ended. */
export const dayBefore = (day) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d - 1, 12)); };
