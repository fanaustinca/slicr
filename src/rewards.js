// What players can get for watching ads, and what it costs. Every number to adjust once there is player data is in this file.
// Rewards never run out, but the price goes up within one game: 1 ad each at first, then 2, then 3. A new game starts at 1 again.
export const REWARDS = {
  undoFree: 1,                // undos per game without an ad
  steps: {                    // [uses at 1 ad, uses at 2 ads]; every use after that costs 3
    undo: [5, 5],
    item: [5, 5],             // power-ups, only offered once that power-up is used up
    continue: [2, 2],         // second chances after losing
  },
  pieces: 5,                  // a second chance in a level with limited pieces adds this many
  layers: 2,                  // a second chance in a full cube removes this many layers
};
/** How many ads the next one costs after this many were already used in the game. */
export const price = (kind, used) => { let n = 1; for (const s of REWARDS.steps[kind]) { if (used < s) return n; used -= s; n++; } return n; };
