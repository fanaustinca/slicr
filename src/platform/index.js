// The site's SDK is ready (or has given up) before anything else runs, because saved progress may live in it.
import platform from '#platform';
await platform.init();
export default platform;
