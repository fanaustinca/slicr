// Review screenshots. usage: GPU=1 node tests/shots.mjs title classic ocean ... [--mobile] [--tag name]
import { launch, openPage, serve, shot } from './harness.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'), land = args.includes('--land'), tag = args.includes('--tag') ? args[args.indexOf('--tag') + 1] : 'a';
const want = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--tag');
const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, b = await launch();
const { page, errors } = await openPage(b, url, mobile ? { width: 390, height: 844 } : land ? { width: 844, height: 390 } : { width: 1440, height: 860 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.evaluate(() => { const S = window.SLICR; S.stage.lockQuality = true; for (const k of ['tut', 'ice', 'bomb', 'vine', 'bubble', 'hole', 'gem']) S.save.seen[k] = 1; for (let i = 1; i < 8; i++) for (const w of [0, 20, 40]) S.save.levels[w + i] = { stars: 1 + (i % 3), score: 5000, moves: 10 }; });
const play = (n) => page.evaluate((n) => { const S = window.SLICR, g = S.run.g; for (let i = 0; i < n; i++) { const m = S.bestMove(g, 2); if (!m || g.over) break; for (let r = 0; r < m.r; r++) g.rotate(m.slot); g.place(m.slot, m.x, m.y, m.z); } if (g.tray.filter(Boolean).length < 3) g.deal(); S.view.setGame(g, { active: Math.min(2, g.h - 1), intro: false }); S.refresh(); }, n);
const go = { title: async () => { await wait(2500); }, classic: async () => { await page.evaluate(() => SLICR.startClassic('beginner', true)); await wait(300); await play(8); await wait(2600); }, expert: async () => { await page.evaluate(() => SLICR.startClassic('expert', false)); await play(30); await wait(2600); } };
for (const w of want) {
  if (go[w]) await go[w]();
  else if (w.startsWith('map')) { await page.evaluate((i) => SLICR.map(i), +w[3] || 0); await wait(2200); }
  else if (/^l\d+/.test(w)) { await page.evaluate((i) => SLICR.startLevel(i), +w.slice(1)); await wait(3600); }
  else if (w === 'drag') { const s = await page.evaluate(() => { const r = document.querySelectorAll('.slot')[1].getBoundingClientRect(), q = SLICR.stage.rect; return [r.x + r.width / 2, r.y + r.height / 2, q.x + q.w / 2, q.y + q.h / 2]; }); await page.mouse.move(s[0], s[1]); await page.mouse.down(); await page.mouse.move(s[2], s[3], { steps: 12 }); await wait(500); }
  else if (w === 'drop') { await page.mouse.up(); await wait(60); }
  else if (w === 'clear') { // play until the next move slices a layer, then catch it at several moments
    await page.evaluate(() => { const { view, run } = SLICR, g = run.g; for (let k = 0; k < 300 && !g.over; k++) { const m = SLICR.bestMove(g); if (!m) break; for (let r = 0; r < m.r; r++) g.rotate(m.slot); const on = g.tray[m.slot].cells.filter((c) => c[1] === 0).length; const hit = g.layerCount(m.y) + on === g.area; if (hit) { view.setGame(g, { intro: false, active: m.y }); SLICR.refresh(); view.wake = m; return; } g.place(m.slot, m.x, m.y, m.z); } });
    await wait(900); await page.evaluate(() => { const { view, run } = SLICR, m = view.wake; view.play(run.g.place(m.slot, m.x, m.y, m.z)); });
    for (const [i, t] of [[0, 330], [1, 90], [2, 40], [3, 140]]) { await wait(t); await shot(page, `${tag}-clear${i}.png`); } continue;
  }
  else if (w.startsWith('y')) { await page.evaluate((y) => SLICR.view.setActive(y), +w[1]); await wait(900); }
  await shot(page, `${tag}-${w}.png`);
}
console.log('errors', errors, 'fps', await page.evaluate(async () => { const a = SLICR.frames; await new Promise((r) => setTimeout(r, 1000)); return SLICR.frames - a; }));
await b.close(); srv.close();
