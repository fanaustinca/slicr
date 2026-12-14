// What players can get for watching an ad, and how often. Every number to adjust once there is player data is in this file.
export const REWARDS = {
  undoFree: 1,      // undos per game without an ad
  undo: 3,          // and this many more per game, one ad each
  item: 3,          // power-ups per game, only offered once that power-up is used up
  continue: 1,      // second chances per game after losing
  pieces: 5,        // a second chance in a level with limited pieces adds this many
  layers: 2,        // a second chance in a full cube removes this many layers
};
