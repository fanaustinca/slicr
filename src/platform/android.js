// The Android app: the same game inside Capacitor. No ad ever interrupts it, players can only choose to watch one. Progress stays on the phone in localStorage.
import { App } from '@capacitor/app';
import { start, isReady, loadAll } from './admob.js';
import web from './web.js';
const P = {
  ...web, name: 'android', rewards: true, rewardReady: isReady,
  async init() {
    App.addListener('backButton', () => P.onback?.());
    App.addListener('pause', () => P.onaway?.(true)); App.addListener('resume', () => { P.onaway?.(false); loadAll(); }); // the page itself is not always told
    start(P);
  },
  leave() { App.minimizeApp(); },
};
export default P;
