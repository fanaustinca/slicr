// Renders the sounds away from the main thread, so loading never costs a frame.
import { renderJob } from './dsp.js';
onmessage = (e) => { for (const k of e.data) { const b = renderJob(k); postMessage([k, b], [b.buffer]); } postMessage(null); };
