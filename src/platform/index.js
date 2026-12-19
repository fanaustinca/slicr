// The site's SDK is ready (or has given up) before anything else runs, because saved progress may live in it.
import platform from '#platform';
await platform.init();
export default platform;
// The website plays offline once opened, and can be added to the home screen as an app (pwa/). Not on the portals or in the Android app.
if (platform.name === 'web' && !import.meta.env.DEV && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
