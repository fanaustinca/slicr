// Vibration that follows the sound. CLEAR is how loud the layer-clear sound is every 20 ms (boom + slice + break, measured from src/dsp.js),
// so the buzz rises and falls with it. Only its first 0.3 s are used and faded out: the buzz should be felt with the boom, not outlast it.
const CLEAR = [0.99, 0.99, 1, 0.94, 0.96, 0.92, 0.9, 0.92, 0.92, 0.81, 0.9, 0.76, 0.86, 0.71, 0.81];
/** n layers at once: the boom plays slower and deeper (src/audio.js clear()), so the buzz stretches with it, and gets a bit stronger. */
export function clearBuzz(n = 1, combo = 0) {
  const rate = 1.06 - 0.06 * Math.min(4, n), step = Math.round(20 / rate), top = Math.min(255, 200 + 15 * (n - 1) + 6 * Math.min(5, combo));
  const amp = CLEAR.map((e, i) => Math.max(1, Math.round(top * e * e /* deeper dips, easier to feel */ * (1 - 0.8 * i / (CLEAR.length - 1)))));
  return { ms: amp.map(() => step), amp, web: n > 1 || combo > 2 ? [25, 30, 45] : 35 /* browsers can only switch it on and off */ };
}
