// The adventure levels, 20 per world: 100 in the five main worlds, plus two seasonal worlds that are numbered and counted apart. Boards are generated from a fixed seed per level, so every attempt starts from the same cube.
import { COLORS } from './game.js';
import { makeRng } from './rng.js';
import TUNE from './tune.json' with { type: 'json' };

export const WORLDS = [
  { id: 'forest', name: 'Mosswood', sub: 'Vines creep over empty squares. Finish a row beside them, or clear a nearby layer, to cut them back.' },
  { id: 'ocean', name: 'Coral Deep', sub: 'Bubble blocks float to the highest free spot whenever a layer below them clears.' },
  { id: 'space', name: 'Starfall', sub: 'Black holes swallow one block placed beside them. Feed them enough and they collapse into stars.' },
  { id: 'ember', name: 'Emberforge', sub: 'Magma melts down through empty squares, one layer every 2 pieces. Let gravity finish the lower layers for you.' },
  { id: 'clock', name: 'Brasswork', sub: 'Every layer holding a gear block makes a quarter turn every 3 pieces. Plan where the gaps will be.' },
  { id: 'xmas', name: 'Winterlight', sub: 'A Christmas village full of presents. Slice a gift to open it: points, power-ups or Surge inside.', fest: 'Christmas' },
  { id: 'newyear', name: 'Midnight', sub: 'New Year on the rooftops. Slice a rocket and it launches, blasting its whole column clear.', fest: 'New Year' },
];

// Seasonal worlds open every year from 1 December to 15 January.
const SEASON_END = 15;
/** Days left in the season including today, or 0 when it is closed. */
export function seasonLeft(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 ? 31 - day + 1 + SEASON_END : m === 0 && day <= SEASON_END ? SEASON_END - day + 1 : 0;
}

// n size, h height, s footprint, f prefilled share per layer (bottom first), g goals, lim = limited moves,
// ice/bomb/gem/vine/bub/hole = how many are on the board at the start, extra = more game settings
const L = (name, n, h, g, o = {}) => ({ name, n, h, g, s: 'square', f: [], ...o });
const F = [
  L('First Squish', 3, 3, { layers: 2 }, { f: [0.45] }),
  L('Little Sprout', 4, 3, { layers: 2 }, { f: [0.6, 0.3] }),
  L('Creepers', 4, 3, { layers: 2, vines: 2 }, { f: [0.6, 0.4], vine: 2 }),
  L('Buried Amber', 4, 4, { gems: 3 }, { f: [0.6, 0.5], gem: 3 }),
  L('Clover Patch', 4, 4, { layers: 3 }, { s: 'round', f: [0.5, 0.5], vine: 1, lim: 1 }),
  L('First Frost', 4, 4, { ice: 3 }, { f: [0.6, 0.4], ice: 3 }),
  L('Hollow Log', 5, 3, { layers: 3 }, { s: 'ring', f: [0.5, 0.4, 0.2], vine: 1 }),
  L('Bramble Gate', 4, 4, { vines: 8 }, { f: [0.5, 0.4], vine: 4 }),
  L('Dewdrops', 5, 4, { gems: 5 }, { s: 'plus', f: [0.6, 0.5, 0.3], gem: 5, lim: 1 }),
  L('The Old Stump', 5, 4, { layers: 4, vines: 5 }, { s: 'round', f: [0.6, 0.6, 0.4], vine: 3, boss: 1 }),
  L('Acorn Bombs', 4, 4, { bombs: 2 }, { f: [0.7, 0.6, 0.5], bomb: 2 }),
  L('Winter Roots', 4, 4, { ice: 6 }, { f: [0.6, 0.6], ice: 6, vine: 1 }),
  L('Leaf Fall', 5, 4, { score: 9000 }, { f: [0.5, 0.4], extra: { gemRate: 0.1, bombRate: 0.1 } }),
  L('Fern Maze', 5, 4, { gems: 4, vines: 6 }, { s: 'hourglass', f: [0.6, 0.5, 0.3], gem: 4, vine: 3 }),
  L('Mushroom Ring', 5, 4, { layers: 5 }, { s: 'ring', f: [0.6, 0.6, 0.5], bomb: 1, vine: 2, lim: 1 }),
  L('Sap and Stone', 5, 4, { ice: 6, gems: 3 }, { s: 'round', f: [0.6, 0.6, 0.4], ice: 6, gem: 3 }),
  L('Chain Reaction', 4, 5, { combo: 4 }, { f: [0.8, 0.75, 0.7, 0.6], bomb: 1 }),
  L('Thornwall', 5, 4, { vines: 16 }, { f: [0.5, 0.5, 0.4], vine: 6, extra: { vineGrow: 2, vineCap: 18 } }),
  L('Golden Hour', 5, 5, { gems: 9 }, { s: 'diamond', f: [0.6, 0.6, 0.5, 0.4], gem: 9, vine: 2, lim: 1 }),
  L('Heart of the Wood', 5, 5, { layers: 7, gems: 6, vines: 8 }, { f: [0.7, 0.65, 0.6, 0.4], gem: 6, vine: 4, bomb: 2, boss: 1, extra: { bombRate: 0.1 } }),
];
const O = [
  L('Shallows', 4, 4, { bubbles: 3 }, { f: [0.65, 0.5], bub: 3 }),
  L('Tide Pool', 4, 4, { layers: 3 }, { s: 'round', f: [0.6, 0.5], bub: 3 }),
  L('Pearl Divers', 5, 4, { gems: 4 }, { s: 'plus', f: [0.6, 0.5], gem: 4, bub: 2 }),
  L('Drift Ice', 4, 4, { ice: 5 }, { f: [0.6, 0.6], ice: 5, bub: 2, lim: 1 }),
  L('Bubble Bath', 5, 4, { bubbles: 9 }, { s: 'round', f: [0.6, 0.5, 0.4], bub: 7, extra: { bubbleRate: 0.25 } }),
  L('Depth Charge', 5, 5, { bombs: 3 }, { f: [0.7, 0.6, 0.6, 0.5], bomb: 3, bub: 2 }),
  L('Atoll', 5, 4, { layers: 5 }, { s: 'ring', f: [0.6, 0.6, 0.4], bub: 4 }),
  L('Sunken Treasure', 5, 5, { gems: 7 }, { f: [0.65, 0.6, 0.4], gem: 7, bub: 3, lim: 1 }),
  L('Riptide', 4, 5, { combo: 5 }, { f: [0.8, 0.8, 0.7, 0.6], bub: 3 }),
  L('The Kraken Wakes', 5, 5, { bubbles: 8, layers: 6 }, { s: 'round', f: [0.7, 0.6, 0.5], bub: 6, bomb: 1, boss: 1, extra: { bubbleRate: 0.3 } }),
  L('Frozen Current', 5, 4, { ice: 8 }, { s: 'round', f: [0.7, 0.7, 0.5], ice: 8, bub: 2 }),
  L('Coral Crown', 5, 4, { layers: 4, gems: 4 }, { s: 'hourglass', f: [0.6, 0.6, 0.4], gem: 4, bub: 3, lim: 1 }),
  L('Jet Stream', 5, 5, { score: 16000 }, { f: [0.6, 0.5, 0.4], bub: 3, extra: { gemRate: 0.1, bubbleRate: 0.2 } }),
  L('Two Lagoons', 6, 4, { layers: 4 }, { s: 'ell', f: [0.6, 0.5, 0.4], bub: 5 }),
  L('Minefield', 5, 5, { bombs: 5, bubbles: 5 }, { s: 'round', f: [0.7, 0.65, 0.6, 0.5], bomb: 4, bub: 4, extra: { bombRate: 0.25, bubbleRate: 0.2 } }),
  L('Abyssal Ice', 5, 5, { ice: 10, gems: 3 }, { f: [0.7, 0.6, 0.5], ice: 10, gem: 3, bub: 2 }),
  L('Whirlpool', 6, 4, { layers: 5 }, { s: 'ring', f: [0.7, 0.6, 0.5], bub: 5, lim: 1 }),
  L('Pearl Rush', 5, 5, { gems: 12 }, { s: 'round', f: [0.7, 0.7, 0.6, 0.5], gem: 12, bub: 3 }),
  L('Pressure Drop', 5, 6, { combo: 5 }, { s: 'plus', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, bub: 3 }),
  L('Leviathan', 6, 5, { layers: 7, bubbles: 12, gems: 6 }, { s: 'round', f: [0.7, 0.65, 0.6, 0.4], bub: 8, gem: 6, bomb: 2, boss: 1, extra: { bubbleRate: 0.3, bombRate: 0.1 } }),
];
const S = [
  L('Lift Off', 4, 4, { holes: 1 }, { f: [0.5, 0.4], hole: 1 }),
  L('Orbit', 5, 4, { layers: 3 }, { s: 'ring', f: [0.6, 0.5], hole: 1 }),
  L('Stardust', 5, 4, { gems: 5 }, { s: 'diamond', f: [0.6, 0.5, 0.4], gem: 5, hole: 1 }),
  L('Comet Ice', 4, 5, { ice: 6 }, { f: [0.6, 0.6, 0.4], ice: 6, hole: 1 }),
  L('Event Horizon', 5, 4, { holes: 2 }, { f: [0.5, 0.5, 0.4], hole: 2, lim: 1 }),
  L('Supernova', 5, 5, { bombs: 3, layers: 4 }, { f: [0.7, 0.65, 0.5], bomb: 3, hole: 1 }),
  L('Satellite', 5, 4, { layers: 5 }, { s: 'plus', f: [0.6, 0.6, 0.5], hole: 2 }),
  L('Meteor Shower', 5, 5, { score: 20000 }, { f: [0.6, 0.5, 0.4], hole: 1, extra: { gemRate: 0.1, bombRate: 0.15 } }),
  L('Binary Star', 6, 4, { holes: 2, gems: 4 }, { s: 'ell', f: [0.6, 0.5, 0.4], hole: 2, gem: 4 }),
  L('The Devourer', 5, 5, { holes: 3, layers: 5 }, { s: 'round', f: [0.6, 0.6, 0.4], hole: 3, boss: 1, extra: { holeEvery: 6, holeCap: 3 } }),
  L('Zero Gravity', 5, 5, { layers: 4 }, { pool: 'deep', f: [0.6, 0.5, 0.4], hole: 1 }),
  L('Asteroid Belt', 6, 4, { layers: 5 }, { s: 'ring', f: [0.7, 0.6, 0.5], hole: 2, ice: 4, lim: 1 }),
  L('Cryo Bay', 5, 5, { ice: 8 }, { s: 'round', f: [0.7, 0.7, 0.6], ice: 8, hole: 1 }),
  L('Chain of Suns', 5, 6, { combo: 6 }, { s: 'ring', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, hole: 1 }),
  L('Dark Matter', 5, 5, { holes: 4 }, { f: [0.5, 0.5, 0.5, 0.3], hole: 3, lim: 1, extra: { holeEvery: 5, holeCap: 4 } }),
  L('Crystal Moon', 5, 5, { gems: 9 }, { s: 'hourglass', f: [0.7, 0.7, 0.6, 0.5], gem: 9, hole: 1 }),
  L('Wormhole', 6, 5, { layers: 6, bombs: 3 }, { pool: 'deep', s: 'round', f: [0.7, 0.6, 0.5], bomb: 4, hole: 2, extra: { bombRate: 0.15 } }),
  L('Quasar', 5, 6, { score: 45000 }, { pool: 'deep', f: [0.7, 0.6, 0.6, 0.5], gem: 6, bomb: 2, hole: 1, extra: { gemRate: 0.12 } }),
  L('Edge of Everything', 6, 5, { gems: 6, ice: 4 }, { s: 'steps', f: [0.7, 0.65, 0.6, 0.4], gem: 6, ice: 4, hole: 2, lim: 1 }),
  L('The Great Attractor', 6, 6, { layers: 8, holes: 6, gems: 8 }, { pool: 'deep', f: [0.75, 0.7, 0.65, 0.6, 0.4], hole: 4, gem: 8, bomb: 3, ice: 4, boss: 1, extra: { holeEvery: 7, holeCap: 4, bombRate: 0.12, gemRate: 0.05 } }),
];
// Emberforge: magma sinks
const E = [
  L('First Spark', 4, 4, { magma: 2 }, { f: [0.5, 0.5], mag: 2 }),
  L('Slow Burn', 4, 4, { layers: 3 }, { f: [0.5, 0.5, 0.3], mag: 3 }),
  L('Cinder Path', 5, 4, { magma: 4 }, { s: 'round', f: [0.5, 0.4, 0.4], mag: 4 }),
  L('Buried Embers', 5, 4, { gems: 5 }, { f: [0.6, 0.5, 0.3], gem: 5, mag: 3 }),
  L('Melting Point', 4, 5, { ice: 5, magma: 3 }, { f: [0.6, 0.6, 0.4], ice: 5, mag: 3 }),
  L('Crater Rim', 5, 4, { layers: 4 }, { s: 'ring', f: [0.6, 0.5, 0.4], mag: 4, lim: 1 }),
  L('Powder Keg', 5, 5, { bombs: 3 }, { f: [0.7, 0.6, 0.5], bomb: 3, mag: 3 }),
  L('Lava Tube', 5, 5, { magma: 8 }, { s: 'plus', f: [0.6, 0.5, 0.5, 0.3], mag: 6, extra: { magmaRate: 0.25 } }),
  L('Anvil Strike', 4, 5, { combo: 5 }, { f: [0.8, 0.8, 0.7, 0.6], mag: 3 }),
  L('The Furnace', 5, 5, { layers: 6, magma: 6 }, { f: [0.7, 0.6, 0.5, 0.3], mag: 6, bomb: 1, boss: 1, extra: { magmaRate: 0.2 } }),
  L('Ash Garden', 5, 4, { layers: 5 }, { s: 'hourglass', f: [0.6, 0.6, 0.4], mag: 4 }),
  L('Fire Opals', 5, 5, { gems: 8 }, { s: 'diamond', f: [0.7, 0.6, 0.5, 0.3], gem: 8, mag: 3, lim: 1 }),
  L('Basalt Steps', 6, 4, { layers: 4 }, { s: 'steps', f: [0.6, 0.5, 0.4], mag: 5 }),
  L('Frost and Flame', 5, 5, { ice: 9, magma: 5 }, { s: 'round', f: [0.7, 0.7, 0.5], ice: 9, mag: 5, extra: { magmaRate: 0.15 } }),
  L('Meltdown', 5, 5, { score: 25000 }, { f: [0.6, 0.5, 0.4], mag: 4, extra: { gemRate: 0.1, magmaRate: 0.2, bombRate: 0.1 } }),
  L('Dragon Scales', 6, 4, { magma: 12 }, { s: 'round', f: [0.6, 0.5, 0.4], mag: 9, lim: 1, extra: { magmaRate: 0.3 } }),
  L('Flashover', 5, 6, { combo: 6 }, { s: 'ring', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, mag: 3 }),
  L('Obsidian Vault', 5, 5, { gems: 8, ice: 6 }, { f: [0.7, 0.7, 0.6, 0.4], gem: 8, ice: 6, mag: 4 }),
  L('Chain Eruption', 6, 5, { bombs: 5, layers: 6 }, { pool: 'deep', s: 'round', f: [0.7, 0.65, 0.5], bomb: 5, mag: 5, extra: { bombRate: 0.2 } }),
  L('Heart of the Mountain', 6, 6, { magma: 14, layers: 8, gems: 6 }, { pool: 'deep', f: [0.75, 0.7, 0.6, 0.5, 0.3], mag: 10, gem: 6, bomb: 2, boss: 1, extra: { magmaRate: 0.25, bombRate: 0.1 } }),
];
// Brasswork: layers with a gear turn (footprints here look the same after a quarter turn)
const B = [
  L('Wind Up', 4, 4, { gears: 2 }, { f: [0.6, 0.5], gear: 2 }),
  L('Tick', 4, 4, { layers: 3 }, { f: [0.6, 0.5, 0.3], gear: 2 }),
  L('Tock', 5, 4, { layers: 3, gears: 2 }, { s: 'round', f: [0.6, 0.5], gear: 2 }),
  L('Small Change', 4, 5, { gems: 5 }, { f: [0.6, 0.6, 0.4], gem: 5, gear: 2 }),
  L('Merry-go-round', 5, 4, { layers: 4 }, { s: 'ring', f: [0.6, 0.6, 0.4], gear: 3, lim: 1 }),
  L('Spring Loaded', 5, 5, { combo: 4 }, { s: 'plus', f: [0.8, 0.75, 0.7, 0.6], gear: 2 }),
  L('Rust and Frost', 5, 4, { ice: 7 }, { f: [0.7, 0.6, 0.4], ice: 7, gear: 2 }),
  L('Pocket Watch', 5, 5, { gears: 5 }, { s: 'round', f: [0.6, 0.6, 0.5], gear: 4, extra: { gearRate: 0.2 } }),
  L('Steam Valve', 5, 5, { bombs: 3, gears: 3 }, { f: [0.7, 0.6, 0.6], bomb: 3, gear: 3 }),
  L('The Grand Carillon', 6, 5, { layers: 6, gears: 6 }, { s: 'round', f: [0.7, 0.6, 0.5, 0.3], gear: 5, bomb: 1, boss: 1, extra: { gearRate: 0.2 } }),
  L('Counterweight', 5, 5, { layers: 5 }, { s: 'diamond', f: [0.6, 0.6, 0.5, 0.3], gear: 3 }),
  L('Jewel Movement', 5, 5, { gems: 9 }, { s: 'round', f: [0.7, 0.6, 0.5, 0.4], gem: 9, gear: 3, lim: 1 }),
  L('Escapement', 6, 4, { layers: 5 }, { s: 'ring', f: [0.7, 0.6, 0.5], gear: 4 }),
  L('Overdrive', 5, 5, { score: 28000 }, { f: [0.6, 0.6, 0.5], gear: 3, extra: { gemRate: 0.12, gearRate: 0.15, gearEvery: 2 } }),
  L('Frozen Gears', 5, 5, { ice: 8, gears: 4 }, { s: 'round', f: [0.7, 0.7, 0.5], ice: 8, gear: 4, extra: { gearRate: 0.15 } }),
  L('Double Time', 5, 5, { gears: 8 }, { f: [0.6, 0.6, 0.5, 0.4], gear: 5, lim: 1, extra: { gearRate: 0.3, gearEvery: 2 } }),
  L('Powder Clock', 6, 5, { bombs: 5 }, { s: 'plus', f: [0.7, 0.65, 0.6, 0.5], bomb: 5, gear: 3, extra: { bombRate: 0.2 } }),
  L('Perpetual Motion', 5, 6, { combo: 6 }, { s: 'ring', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, gear: 3 }),
  L('Orrery', 6, 5, { gems: 8, layers: 6 }, { pool: 'deep', s: 'round', f: [0.7, 0.65, 0.6, 0.4], gem: 8, gear: 4, lim: 1 }),
  L('The Master Clock', 6, 6, { gears: 10, layers: 8, gems: 6 }, { pool: 'deep', f: [0.75, 0.7, 0.6, 0.5, 0.4], gear: 7, gem: 6, bomb: 3, boss: 1, extra: { gearRate: 0.25, bombRate: 0.12 } }),
];
// Winterlight: presents
const X = [
  L('First Snow', 4, 4, { gifts: 2 }, { f: [0.6, 0.4], gift: 2 }),
  L('Stocking Up', 4, 4, { gifts: 4 }, { f: [0.6, 0.5], gift: 4 }),
  L('Frozen Pond', 5, 4, { ice: 5 }, { s: 'round', f: [0.6, 0.5], ice: 5, gift: 1 }),
  L('Wreath', 5, 4, { layers: 4 }, { s: 'ring', f: [0.6, 0.6, 0.4], gift: 3 }),
  L('Tinsel', 4, 5, { gems: 5, gifts: 2 }, { f: [0.6, 0.6, 0.4], gem: 5, gift: 2 }),
  L('Sleigh Run', 5, 4, { layers: 5 }, { f: [0.6, 0.5, 0.4], gift: 3, lim: 1 }),
  L('Cracker Pull', 5, 5, { bombs: 3, gifts: 3 }, { f: [0.7, 0.6, 0.5], bomb: 3, gift: 3 }),
  L('Snowflake', 5, 5, { ice: 8 }, { s: 'plus', f: [0.7, 0.6, 0.5, 0.4], ice: 8, gift: 2 }),
  L('Carol Service', 4, 5, { combo: 5 }, { f: [0.8, 0.8, 0.7, 0.6], gift: 3 }),
  L('The Big Tree', 6, 5, { gifts: 8, layers: 5 }, { s: 'diamond', f: [0.7, 0.6, 0.5, 0.3], gift: 7, gem: 3, boss: 1, extra: { giftRate: 0.25 } }),
  L('Icicles', 5, 5, { ice: 9, layers: 4 }, { s: 'hourglass', f: [0.7, 0.6, 0.5], ice: 9, gift: 2 }),
  L('Midnight Delivery', 5, 5, { gifts: 9 }, { f: [0.6, 0.6, 0.5], gift: 7, lim: 1, extra: { giftRate: 0.3 } }),
  L('Candlelight', 5, 5, { gems: 9 }, { s: 'round', f: [0.7, 0.6, 0.5, 0.4], gem: 9, gift: 2 }),
  L('Advent', 6, 4, { layers: 5 }, { s: 'ell', f: [0.6, 0.6, 0.4], gift: 4 }),
  L('Snowball Fight', 5, 5, { bombs: 5 }, { f: [0.7, 0.65, 0.6], bomb: 5, ice: 3, gift: 2, extra: { bombRate: 0.2 } }),
  L('Workshop Rush', 5, 5, { score: 30000 }, { f: [0.6, 0.6, 0.5], gift: 4, extra: { gemRate: 0.12, giftRate: 0.2, bombRate: 0.08 } }),
  L('Black Ice', 6, 5, { ice: 12 }, { s: 'round', f: [0.7, 0.7, 0.6], ice: 12, gift: 3, lim: 1 }),
  L('Bells Ringing', 5, 6, { combo: 6 }, { s: 'ring', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, gift: 3 }),
  L('Christmas Eve', 6, 5, { gifts: 10, gems: 6 }, { s: 'plus', f: [0.7, 0.65, 0.6, 0.4], gift: 8, gem: 6, extra: { giftRate: 0.25 } }),
  L('Christmas Day', 6, 6, { gifts: 14, layers: 8, ice: 6 }, { pool: 'deep', f: [0.75, 0.7, 0.6, 0.5, 0.3], gift: 10, ice: 6, gem: 4, bomb: 2, boss: 1, extra: { giftRate: 0.3, bombRate: 0.1 } }),
];
// Midnight: rockets clear their column, and half the levels race the countdown
const N = [
  L('Light the Fuse', 4, 4, { rockets: 1 }, { f: [0.6, 0.4], rock: 1 }),
  L('Sparklers', 4, 4, { rockets: 3 }, { f: [0.6, 0.5], rock: 3 }),
  L('Dress Rehearsal', 5, 4, { layers: 4 }, { s: 'round', f: [0.6, 0.5, 0.4], rock: 2, lim: 1 }),
  L('City Lights', 5, 4, { gems: 5 }, { f: [0.6, 0.5, 0.4], gem: 5, rock: 2 }),
  L('Catherine Wheel', 5, 5, { rockets: 4 }, { s: 'ring', f: [0.6, 0.6, 0.5], rock: 4 }),
  L('Ice Bucket', 5, 4, { ice: 7 }, { s: 'round', f: [0.7, 0.6, 0.4], ice: 7, rock: 2, lim: 1 }),
  L('Finale Test', 5, 5, { bombs: 3, rockets: 3 }, { f: [0.7, 0.6, 0.6], bomb: 3, rock: 3 }),
  L('Rooftops', 5, 6, { layers: 6 }, { s: 'hourglass', f: [0.7, 0.6, 0.6, 0.5], rock: 3, lim: 1 }),
  L('Countdown', 4, 5, { combo: 5 }, { f: [0.8, 0.8, 0.7, 0.6], rock: 3 }),
  L('Eleven Fifty-Nine', 6, 5, { rockets: 8, layers: 5 }, { s: 'round', f: [0.7, 0.6, 0.5, 0.4], rock: 6, lim: 1, boss: 1, extra: { rocketRate: 0.25 } }),
  L('First Light', 5, 5, { layers: 5 }, { s: 'diamond', f: [0.6, 0.6, 0.5, 0.3], rock: 3 }),
  L('Golden Rain', 5, 5, { gems: 10 }, { f: [0.7, 0.6, 0.5, 0.4], gem: 10, rock: 3, lim: 1 }),
  L('Crossette', 6, 5, { rockets: 7 }, { s: 'plus', f: [0.7, 0.6, 0.5, 0.4], rock: 6, extra: { rocketRate: 0.2 } }),
  L('Fresh Start', 5, 5, { score: 32000 }, { f: [0.6, 0.6, 0.5], rock: 4, extra: { gemRate: 0.12, rocketRate: 0.2 } }),
  L('Cold Snap', 5, 5, { ice: 10, rockets: 4 }, { f: [0.7, 0.7, 0.6], ice: 10, rock: 4, extra: { rocketRate: 0.15 } }),
  L('Barrage', 5, 6, { rockets: 10 }, { s: 'round', f: [0.7, 0.6, 0.6, 0.5], rock: 7, lim: 1, extra: { rocketRate: 0.3 } }),
  L('Encore', 5, 6, { combo: 7 }, { s: 'ring', f: [0.85, 0.8, 0.75, 0.7, 0.6], bomb: 2, rock: 3 }),
  L('Resolutions', 6, 5, { layers: 6, gems: 6 }, { pool: 'deep', s: 'steps', f: [0.7, 0.65, 0.5, 0.4], gem: 6, rock: 4, lim: 1 }),
  L('Grand Finale', 6, 5, { bombs: 5, rockets: 6 }, { pool: 'deep', f: [0.7, 0.65, 0.6, 0.5], bomb: 5, rock: 6, extra: { bombRate: 0.18, rocketRate: 0.18 } }),
  L('Happy New Year', 6, 6, { rockets: 12, layers: 8, gems: 8 }, { pool: 'deep', f: [0.75, 0.7, 0.65, 0.6, 0.4], rock: 9, gem: 8, bomb: 3, boss: 1, extra: { rocketRate: 0.28, bombRate: 0.1 } }),
];

export const LEVELS = [...F, ...O, ...S, ...E, ...B, ...X, ...N].map((l, i) => {
  const world = Math.floor(i / 20);
  const t = TUNE[i] || {};
  return { ...l, id: i + 1, world, idx: i % 20, fest: !!WORLDS[world].fest, num: WORLDS[world].fest ? (i % 20) + 1 : i + 1, limit: l.lim ? t.limit ?? 99 : 0, star3: t.star3 ?? 30, star2: t.star2 ?? 50 };
});

function presetFor(l) {
  return (g) => {
    const r = makeRng(9000 + l.id * 77);
    const cells = [];
    l.f.forEach((share, y) => {
      if (y >= g.h) return;
      // grow soft clumps of one colour instead of confetti noise
      const spots = r.shuffle([...g.layer(y)].map(([x, z]) => [x, z]));
      let want = Math.min(g.area - 2, Math.round(share * g.area));
      const centres = spots.slice(0, 3).map((p) => ({ p, c: r.int(COLORS) }));
      const d = (p) => Math.min(...centres.map((q) => Math.abs(q.p[0] - p[0]) + Math.abs(q.p[1] - p[1]))) + r() * 1.6;
      const order = spots.map((p) => ({ p, d: d(p) })).sort((a, b) => a.d - b.d);
      for (const { p } of order) {
        if (want-- <= 0) break;
        const near = centres.reduce((a, b) => (Math.abs(b.p[0] - p[0]) + Math.abs(b.p[1] - p[1]) < Math.abs(a.p[0] - p[0]) + Math.abs(a.p[1] - p[1]) ? b : a));
        cells.push(g.put(p[0], y, p[1], { c: near.c }));
      }
      // no lonely one-square gaps on the starting board
      const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [x, z] of spots) {
        if (g.at(x, y, z) !== null) continue;
        const nb = D.map(([a, b]) => g.at(x + a, y, z + b)).filter((v) => v !== undefined);
        if (!nb.length || nb.some((v) => v === null)) continue;
        if (g.area - g.layerCount(y) > 3) cells.push(g.put(x, y, z, { c: nb[0].c }));
        else { const v = r.pick(nb); g.remove(v); cells.splice(cells.indexOf(v), 1); }
      }
    });
    const bag = r.shuffle(cells);
    const take = (k, n = 0, hp = 1) => { for (let i = 0; i < n && bag.length; i++) { const c = bag.pop(); c.k = k; c.hp = hp; } };
    take('ice', l.ice, 2); take('bomb', l.bomb); take('bubble', l.bub); take('magma', l.mag); take('gear', l.gear); take('gift', l.gift); take('rocket', l.rock);
    for (let i = 0; i < (l.gem || 0) && bag.length; i++) bag.pop().gem = true;
    const free = (max) => { const o = []; for (let y = 0; y < Math.min(g.h, max); y++) for (const [x, z, c] of g.layer(y)) if (!c) o.push([x, y, z]); return o; };
    const spot = (k, n = 0, hp = 1) => {
      for (let i = 0; i < n; i++) {
        // keep hazards apart so no layer starts hopeless
        const all = free(Math.max(1, l.f.length)).filter(([x, y, z]) => !g.grid.some((c) => c?.k === 'hole' && c.y === y && Math.abs(c.x - x) + Math.abs(c.z - z) < 3));
        if (!all.length) return;
        const [x, y, z] = r.pick(all); g.put(x, y, z, { k, hp });
      }
    };
    spot('hole', l.hole, l.boss || (l.world === 2 && l.idx > 9) ? 3 : 2);
    spot('vine', l.vine);
  };
}

export function levelConfig(id) {
  const l = LEVELS[id - 1];
  return {
    n: l.n, h: l.h, shape: l.s, goals: l.g, moves: l.limit, mode: 'adventure', id,
    pool: l.pool || (l.n <= 4 || l.s === 'ring' || l.s === 'plus' || l.s === 'diamond' ? 'easy' : 'mid'),
    help: 0.8, vineEvery: l.vine ? 3 : 0, vineCap: Math.round(l.n * l.n * 0.5), holeHp: 2, magmaEvery: l.mag ? 2 : 0, gearEvery: l.gear ? 3 : 0,
    powers: { hammer: 1, prism: 1, swap: 1 },
    ...l.extra, preset: presetFor(l),
  };
}
export const starsFor = (l, moves) => (moves <= l.star3 ? 3 : moves <= l.star2 ? 2 : 1);
