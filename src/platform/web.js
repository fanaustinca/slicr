// Plain website: no ads, progress in localStorage. The other files in this folder have the same shape.
export default {
  name: 'web',
  ads: false,          // has ad breaks at all
  breakAfter: 0,       // seconds of play after which an endless game offers a pause with an ad, 0 = never
  gap: 0,              // seconds without an ad before the next break between games may show one, 0 = the site decides every time
  firstInput: false,   // true: play is only reported once the player has touched something
  resumeBreak: false,  // leaving the pause menu counts as an ad break
  muted: false,        // the site asks for silence
  onmute: null,
  async init() {},
  get: (k) => localStorage.getItem(k),
  set: (k, v) => localStorage.setItem(k, v),
  loaded() {}, play() {}, stop() {}, happy() {},
  progress() {},       // (0 to 100) how much of the adventure is done
  async adBreak() {},  // (onStart) => resolves when the game may go on
};
