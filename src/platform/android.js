// The Android app: the same game inside Capacitor. No ads; progress stays on the phone in localStorage.
import { App } from '@capacitor/app';
import web from './web.js';
const P = {
  ...web, name: 'android',
  async init() { App.addListener('backButton', () => P.onback?.()); },
  leave() { App.minimizeApp(); },
};
export default P;
