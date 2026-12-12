// Hand-written tunes. Notes are NAME/length in sixteenths, one string per bar, "-" is a rest.
export const SONGS = {
  menu: { title: 'Glass Morning', bpm: 94, root: 'D4', band: { lead: 'epiano', arp: 'kalimba', bass: 'round', pad: 'pad', kit: 'soft' },
    A: { ch: 'D Bm G A D Bm G A', mel: ['F#5/6 A5/2 E5/8', 'D5/6 E5/2 F#5/8', 'B4/4 D5/4 G5/4 F#5/4', 'E5/12 -/4', 'F#5/6 A5/2 B5/8', 'A5/4 F#5/4 D5/8', 'B5/4 A5/4 G5/4 D5/4', 'E5/12 -/4'] },
    B: { ch: 'G A F#m Bm G A D D', mel: ['B5/6 A5/2 G5/4 D5/4', 'C#6/6 B5/2 A5/4 E5/4', 'A5/4 F#5/4 C#5/4 F#5/4', 'B5/12 -/4', 'D6/6 B5/2 G5/4 B5/4', 'C#6/4 A5/4 E5/4 G5/4', 'F#5/6 E5/2 D5/8', '-/16'] } },
  classic: { title: 'Clean Cut', bpm: 116, root: 'A4', band: { lead: 'pluck', arp: 'epiano', bass: 'punch', pad: 'pad', kit: 'house' },
    A: { ch: 'Am F C G Am F G G', mel: ['E5/3 E5/3 A5/2 G5/4 E5/4', 'C5/3 C5/3 F5/2 E5/4 C5/4', 'E5/3 E5/3 G5/2 E5/2 D5/2 C5/4', 'D5/6 B4/2 D5/8', 'E5/3 E5/3 A5/2 G5/4 E5/4', 'C5/3 C5/3 F5/2 A5/4 G5/4', 'B5/3 A5/3 G5/2 D5/2 E5/2 G5/4', 'A5/2 G5/2 D5/4 -/8'] },
    B: { ch: 'F G Em Am F G C C', mel: ['A5/4 C6/4 A5/2 G5/2 F5/4', 'G5/4 B5/4 G5/2 F5/2 D5/4', 'E5/4 G5/4 B5/4 G5/4', 'A5/6 B5/2 C6/8', 'C6/3 A5/3 F5/2 C6/4 A5/4', 'B5/3 G5/3 D5/2 B5/4 G5/4', 'E5/2 G5/2 C6/4 B5/2 G5/2 E5/4', 'G5/4 C5/12'] } },
  classic2: { title: 'Razor Disco', bpm: 120, root: 'G4', band: { lead: 'epiano', arp: 'pluck', bass: 'punch', pad: 'pad', kit: 'disco' },
    A: { ch: 'Gm Eb Bb F Gm Eb F F', mel: ['D5/2 -/1 D5/1 G5/2 D5/2 F5/2 G5/2 Bb5/4', 'G5/2 -/1 G5/1 Bb5/2 G5/2 Eb5/4 G5/4', 'F5/2 -/1 F5/1 Bb5/2 F5/2 D5/2 F5/2 D5/4', 'C5/2 D5/2 F5/4 A5/8', 'D5/2 -/1 D5/1 G5/2 D5/2 F5/2 G5/2 Bb5/4', 'G5/2 -/1 G5/1 Bb5/2 G5/2 Eb5/4 C6/4', 'A5/2 Bb5/2 C6/4 A5/4 F5/4', 'G5/4 F5/4 C5/8'] },
    B: { ch: 'Eb F Gm Bb Eb F Gm Gm', mel: ['Bb5/4 G5/4 Eb5/4 G5/4', 'C6/4 A5/4 F5/4 A5/4', 'D6/6 C6/2 Bb5/4 G5/4', 'F5/8 Bb5/8', 'Bb5/4 C6/2 Bb5/2 G5/4 Eb5/4', 'A5/4 C6/2 A5/2 F5/4 C6/4', 'Bb5/4 A5/4 G5/4 D5/4', 'G5/12 -/4'] } },
  forest: { title: 'Moss Dance', bpm: 116, root: 'G4', band: { lead: 'kalimba', arp: 'marimba', bass: 'round', pad: 'flute', kit: 'hand' },
    A: { ch: 'G C G D G C D G', mel: ['G5/2 A5/2 B5/4 D5/4 G5/4', 'E5/2 G5/2 C6/4 B5/4 G5/4', 'B5/2 A5/2 G5/4 D5/4 B4/4', 'A4/2 B4/2 D5/4 A5/8', 'G5/2 A5/2 B5/4 D6/4 B5/4', 'C6/2 B5/2 A5/4 G5/4 E5/4', 'D5/2 E5/2 F#5/4 A5/4 F#5/4', 'G5/8 -/8'] },
    B: { ch: 'Em C G D Em C D G', mel: ['B5/6 G5/2 E5/4 G5/4', 'C6/6 B5/2 G5/4 E5/4', 'D5/4 G5/4 B5/4 D6/4', 'A5/12 -/4', 'B5/6 G5/2 E5/4 B5/4', 'C6/6 D6/2 E6/4 C6/4', 'D6/4 C6/2 B5/2 A5/4 F#5/4', 'G5/12 -/4'] } },
  ocean: { title: 'Tidewater', bpm: 104, root: 'F4', band: { lead: 'steel', arp: 'epiano', bass: 'round', pad: 'pad', kit: 'tropic' },
    A: { ch: 'F Dm Bb C F Dm Bb C', mel: ['A5/3 C6/3 A5/2 G5/2 F5/2 C5/4', 'D5/3 F5/3 A5/2 F5/8', 'Bb5/3 A5/3 G5/2 F5/2 G5/2 D5/4', 'E5/3 G5/3 C6/2 G5/8', 'A5/3 C6/3 A5/2 G5/2 F5/2 C5/4', 'D5/3 F5/3 A5/2 D6/8', 'Bb5/3 A5/3 G5/2 D5/2 F5/2 Bb5/4', 'G5/3 A5/3 E5/2 C5/8'] },
    B: { ch: 'Bb C Am Dm Bb C F F', mel: ['D6/6 Bb5/2 F5/4 D5/4', 'C6/6 G5/2 E5/4 G5/4', 'C6/4 A5/4 E5/4 A5/4', 'D6/3 C6/3 A5/2 F5/8', 'D6/6 Bb5/2 F5/4 Bb5/4', 'C6/3 Bb5/3 G5/2 E5/4 C5/4', 'F5/3 A5/3 C6/2 A5/4 F5/4', 'F5/8 -/8'] } },
  space: { title: 'Event Horizon', bpm: 122, root: 'E4', band: { lead: 'lead', arp: 'pluck', bass: 'drive', pad: 'pad', kit: 'synth' },
    A: { ch: 'Em C G D Em C Am B', mel: ['E5/6 G5/2 B5/8', 'C6/4 B5/4 G5/4 E5/4', 'D5/6 G5/2 B5/8', 'A5/4 G5/4 F#5/8', 'E5/6 G5/2 B5/8', 'C6/4 B5/4 G5/4 C6/4', 'A5/4 C6/4 E6/4 D6/4', 'D#6/8 B5/8'] },
    B: { ch: 'C D Em G C D B Em', mel: ['E6/6 D6/2 C6/4 G5/4', 'D6/6 C6/2 A5/4 F#5/4', 'B5/6 G5/2 E5/4 B5/4', 'D6/8 B5/8', 'E6/6 D6/2 C6/4 G5/4', 'D6/6 E6/2 F#6/4 D6/4', 'D#6/4 F#6/4 B5/4 A5/4', 'G5/6 F#5/2 E5/8'] } },
  ember: { title: 'Hammer and Coal', bpm: 112, root: 'D4', band: { lead: 'pluck', arp: 'marimba', bass: 'drive', pad: 'pad', kit: 'forge' },
    A: { ch: 'Dm Dm Bb C Dm F Gm A', mel: ['D5/3 D5/1 F5/2 D5/2 A5/4 G5/4', 'F5/3 E5/1 D5/4 -/2 C5/2 D5/4', 'D5/3 D5/1 F5/2 Bb5/2 A5/4 F5/4', 'G5/3 F5/1 E5/4 C5/8', 'D5/3 D5/1 F5/2 A5/2 D6/4 C6/4', 'A5/3 G5/1 F5/4 A5/8', 'Bb5/3 A5/1 G5/2 Bb5/2 D6/4 Bb5/4', 'A5/6 C#6/2 E6/4 A5/4'] },
    B: { ch: 'F C Dm Bb F C A Dm', mel: ['C6/6 A5/2 F5/4 A5/4', 'G5/6 E5/2 C5/4 G5/4', 'A5/3 A5/1 D6/4 A5/4 F5/4', 'D5/4 F5/4 Bb5/8', 'C6/6 A5/2 F5/4 C6/4', 'E6/4 D6/4 C6/4 G5/4', 'A5/4 C#6/4 E6/4 C#6/4', 'D6/8 -/8'] } },
  clock: { title: 'Wind Me Up', bpm: 108, root: 'C4', band: { lead: 'marimba', arp: 'kalimba', bass: 'round', pad: 'flute', kit: 'clock' },
    A: { ch: 'C Am F G C Em F G', mel: ['G5/2 E5/2 G5/2 C6/2 B5/2 A5/2 G5/4', 'A5/2 E5/2 A5/2 C6/2 B5/2 A5/2 E5/4', 'F5/2 A5/2 C6/2 A5/2 F5/2 A5/2 C6/4', 'B5/2 A5/2 G5/2 F5/2 D5/4 G5/4', 'G5/2 E5/2 G5/2 C6/2 E6/4 D6/4', 'B5/2 G5/2 E5/2 G5/2 B5/4 G5/4', 'A5/2 C6/2 A5/2 F5/2 D5/2 F5/2 A5/4', 'G5/4 B5/4 D6/4 -/4'] },
    B: { ch: 'F G Em Am Dm G C C', mel: ['C6/4 A5/2 C6/2 F6/4 C6/4', 'B5/4 G5/2 B5/2 D6/4 B5/4', 'G5/2 B5/2 E6/4 B5/4 G5/4', 'A5/2 C6/2 E6/4 C6/8', 'D6/4 A5/2 D6/2 F6/4 D6/4', 'B5/2 D6/2 G5/4 B5/4 D6/4', 'C6/4 G5/4 E5/4 G5/4', 'C6/8 -/8'] } },
  // Two old tunes in the public domain, in fresh arrangements
  xmas: { title: 'Jingle Bells (Glass Mix)', bpm: 118, root: 'G4', band: { lead: 'chime', arp: 'epiano', bass: 'round', pad: 'pad', kit: 'sleigh' },
    A: { ch: 'G G G G C G A D', mel: ['B5/4 B5/4 B5/8', 'B5/4 B5/4 B5/8', 'B5/4 D6/4 G5/6 A5/2', 'B5/12 -/4', 'C6/4 C6/4 C6/6 C6/2', 'C6/4 B5/4 B5/4 B5/4', 'B5/4 A5/4 A5/4 B5/4', 'A5/8 D6/8'] },
    B: { ch: 'G G G C Am D D G', mel: ['D5/4 B5/4 A5/4 G5/4', 'D5/12 D5/2 D5/2', 'D5/4 B5/4 A5/4 G5/4', 'E5/12 -/4', 'E5/4 C6/4 B5/4 A5/4', 'F#5/12 -/4', 'D6/4 D6/4 C6/4 A5/4', 'B5/12 -/4'] } },
  newyear: { title: 'Auld Lang Syne (Rooftop Mix)', bpm: 120, root: 'F4', band: { lead: 'epiano', arp: 'pluck', bass: 'punch', pad: 'pad', kit: 'party' },
    A: { ch: 'F C F Bb F C Bb F', mel: ['F5/6 F5/2 F5/4 A5/4', 'G5/6 F5/2 G5/4 A5/4', 'F5/6 F5/2 A5/4 C6/4', 'D6/12 D6/4', 'C6/6 A5/2 A5/4 F5/4', 'G5/6 F5/2 G5/4 A5/4', 'F5/6 D5/2 D5/4 C5/4', 'F5/12 -/4'] },
    B: { ch: 'F C F Bb F C Bb F', mel: ['C6/6 A5/2 A5/4 F5/4', 'G5/6 F5/2 G5/4 D6/4', 'C6/6 A5/2 A5/4 C6/4', 'D6/12 D6/4', 'C6/6 A5/2 A5/4 F5/4', 'G5/6 F5/2 G5/4 A5/4', 'F5/6 D5/2 D5/4 C5/4', 'F5/12 -/4'] } },
};
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(n) { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; }
export function chord(c) { const m = /^([A-G])([#b]?)(m?)$/.exec(c); const r = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12; return { root: r, notes: [r, r + (m[3] ? 3 : 4), r + 7], minor: !!m[3] }; }
export const parseBar = (b) => { let t = 0; return b.split(' ').map((x) => { const [n, l] = x.split('/'); const o = { t, len: +l, m: n === '-' ? null : midi(n) }; t += +l; return o; }); };

// 16-step drum grids: digits are velocity 1-9
export const KITS = {
  forge: { kick: '9.....7.9..7....', anvil: '....7.......7.5.', conga: '..6..6....6..6.6', shaker: '4...4...4...4...' },
  clock: { kick: '8.......8.......', rim: '7...5...7...5...', tick: '8.4.6.4.8.4.6.4.', shaker: '..3...3...3...3.' },
  sleigh: { kick: '8...8...8...8...', snare: '....4.......4..3', bell: '8.4.6.4.8.4.6.4.', shaker: '..3...3...3...3.' },
  party: { kick: '9...9...9...9...', clap: '....8.......8...', hat: '5.3.5.3.5.3.5.3.', open: '..6...6...6...6.' },
  soft: { kick: '8.....4.8.......', rim: '....5.......5...', shaker: '3.2.3.2.3.2.3.2.', hat: '................' },
  house: { kick: '9...9...9...9...', clap: '....7.......7...', hat: '..6...6...6...6.', shaker: '3.2.3.2.3.2.3.24' },
  disco: { kick: '9...9...9...9...', snare: '....7.......7..3', open: '..5...5...5...5.', hat: '5.3.5.3.5.3.5.3.' },
  hand: { kick: '8.....6.8.......', conga: '..5..5..6..5.56.', clap: '....5.......5...', shaker: '5.3.5.3.5.3.5.3.' },
  tropic: { kick: '8...8...8...8...', snare: '...6..6....6..6.', conga: '..4..4..5....44.', shaker: '4.3.4.3.4.3.4.3.' },
  synth: { kick: '9...9...9...9...', snare: '....9.......9...', hat: '5.5.5.5.5.5.5.55', open: '..4...4...4...4.' },
};
