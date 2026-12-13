// Frame cost per scene. Software rendering (no GPU=1) stands in for a very weak machine: its time follows shader work.
// Usage: npm run build && node tools/bench.mjs [width = 907] [height = 510]   (907x510 is CrazyGames' smallest common frame)
import { launch, openPage, serve } from '../tests/harness.mjs';
const [W = 907, H = 510] = process.argv.slice(2).map(Number), srv = await serve(), b = await launch();
const t0 = Date.now(), { page } = await openPage(b, `http://127.0.0.1:${srv.address().port}/?dev`, { width: W, height: H }); console.log('ready after', Date.now() - t0, 'ms');
const r = await page.evaluate(async () => {
  const S = window.SLICR, { stage, view } = S, gl = stage.renderer.getContext(), px = new Uint8Array(4), out = {}, raf = window.requestAnimationFrame; stage.lockQuality = true; for (const k of ['tut', 'tilt', 'ice', 'bomb', 'vine', 'bubble', 'hole', 'gem', 'magma', 'gear', 'gift', 'rocket', 'hour', 'storm', 'spore', 'flick', 'frost']) S.save.seen[k] = 1;
  const time = async (n = 6) => { let gpu = 0, js = 0; for (let i = 0; i < n + 2; i++) { const a = performance.now(); stage.updateCamera(0.016); S.worlds.update(0.016, 0); view.update(0.016); S.fx.update(0.016); const c = performance.now(); stage.render(0.016); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 1) { js += c - a; gpu += performance.now() - c; } } return [js / n, gpu / n]; };
  window.requestAnimationFrame = () => 0;
  const scenes = { title: () => S.title(), expert: () => { S.startClassic('expert'); const g = S.run.g; for (let i = 0; i < 24; i++) S.botMove(g, S.bestMove(g)); view.setGame(g, { intro: false, active: 2 }); }, forest: () => S.startLevel(19), ocean: () => S.startLevel(39), space: () => S.startLevel(59), ember: () => S.startLevel(79), clock: () => S.startLevel(99), xmas: () => S.startLevel(119), newyear: () => S.startLevel(139), dunes: () => S.startLevel(159), storm: () => S.startLevel(179), glow: () => S.startLevel(199), volt: () => S.startLevel(219), aurora: () => S.startLevel(239) };
  for (const [k, f] of Object.entries(scenes)) {
    f(); for (let i = 0; i < 90; i++) { stage.updateCamera(0.05); S.worlds.update(0.05, 0); view.update(0.05); S.fx.update(0.05); } stage.bgMix = 1;
    const all = await time(), off = async (fn, back) => { fn(); const v = (await time(4))[1]; back(); return +(all[1] - v).toFixed(1); };
    out[k] = { js: +all[0].toFixed(1), frame: +all[1].toFixed(1), bloom: await off(() => { stage.bloom.enabled = false; }, () => { stage.bloom.enabled = true; }), backdrop: await off(() => { stage._m = stage.bgMats[1]; stage.bgMats[1] = null; }, () => { stage.bgMats[1] = stage._m; }), blocks: await off(() => S.blocks.groups.forEach((g) => { g.mesh.visible = false; }), () => S.blocks.groups.forEach((g) => { g.mesh.visible = true; })) };
  }
  return out;
});
console.table(r); await b.close(); srv.close();
