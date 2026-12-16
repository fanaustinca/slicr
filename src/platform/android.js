// The Android app: the same game inside Capacitor. No ad ever interrupts it, players can only choose to watch one. Progress stays on the phone in localStorage.
import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { start, isReady, loadAll, adState } from './admob.js';
const Buzz = registerPlugin('Buzz'); // android/app/.../BuzzPlugin.java
import web from './web.js';
const P = {
  ...web, name: 'android', rewards: true, rewardReady: isReady, adState,
  /** Same patterns as navigator.vibrate, played with the phone's own click effects; or a wave (src/buzz.js) that follows a sound. */
  buzz(p) { if (p.amp) { Buzz.play({ kind: 'wave', ms: p.ms, amp: p.amp }).catch(() => {}); return; } const kind = typeof p === 'number' ? (p < 20 ? 'click' : 'heavy') : p.length === 3 ? 'double' : 'pattern'; Buzz.play({ kind, ms: Array.isArray(p) ? p : [p] }).catch(() => {}); },
  async init() {
    App.addListener('backButton', () => P.onback?.());
    App.addListener('pause', () => P.onaway?.(true)); App.addListener('resume', () => { P.onaway?.(false); loadAll(); }); // the page itself is not always told
    start(P);
  },
  leave() { App.minimizeApp(); },
};
export default P;
