// Plays the real game in a browser with real pointer input and checks that what is drawn matches the rules engine.
import { launch, openPage, serve, shot, test, assert, summary } from './harness.mjs';
const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, b = await launch();
const { page, errors } = await openPage(b, url);
const until = (fn, ...a) => page.waitForFunction(fn, { timeout: 90000, polling: 50 }, ...a);
const clickText = (t) => page.evaluate((t) => { const n = [...document.querySelectorAll('button')].filter((x) => x.textContent.includes(t)).at(-1); if (!n) throw new Error('no button ' + t); n.click(); }, t);
const synced = () => until(() => { const { view, run } = SLICR; if (!view.idle || view.fx.later.length) return false; const g = run.g.grid.filter(Boolean); return g.length === view.ents.size && g.every((c) => { const e = view.ents.get(c.id); return e && e.x === c.x && e.y === c.y && e.z === c.z && e.k === c.k && e.hp === c.hp; }); });
/** Makes the bot's best move using the mouse, like a player would. */
async function mouseMove() {
  const m = await page.evaluate(() => { const g = SLICR.run.g, m = SLICR.bestMove(g); return m && { ...m, goalY: m.y }; });
  if (!m) return false;
  const slot = await page.evaluate((i) => { const r = document.querySelectorAll('.slot')[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, m.slot);
  await page.mouse.move(...slot); for (let i = 0; i < m.r; i++) { await page.mouse.down(); await page.mouse.up(); }
  await page.evaluate((y) => { SLICR.view.autoLayer = false; SLICR.view.setActive(y); }, m.y);
  await until((y) => Math.abs(SLICR.view.af - y) < 0.01, m.y); await until(() => { const s = SLICR.stage; return Math.abs(s.dist - s.fitDistance()) < 0.05; });
  const to = await page.evaluate((m) => { const { view, run, stage } = SLICR, c = run.g.tray[m.slot].cells, w = Math.max(...c.map((q) => q[0])), d = Math.max(...c.map((q) => q[2])); const p = stage.project(...view.world(m.x + w / 2, m.y, m.z + d / 2)); return [p.x, p.y]; }, m);
  const before = await page.evaluate(() => SLICR.run.g.moves);
  await page.mouse.down(); await page.mouse.move((slot[0] + to[0]) / 2, (slot[1] + to[1]) / 2, { steps: 3 }); await page.mouse.move(...to, { steps: 4 });
  const t = await page.evaluate(() => SLICR.view.drag?.target); await page.mouse.up();
  assert(t?.ok && t.x === m.x && t.y === m.y && t.z === m.z, `aimed at ${JSON.stringify(m)} but the ghost was ${JSON.stringify(t)}`);
  assert((await page.evaluate(() => SLICR.run.g.moves)) === before + 1, 'the drop did not place the piece'); return true;
}

await test('title screen loads without errors', async () => { assert(await page.$('.logo')); await shot(page, 'title.png'); assert(!errors.length, errors.join('\n')); });
await test('the title demo plays silently: no banners or popups over the logo', async () => {
  const n = await page.evaluate(() => { const { view, run } = SLICR; if (run || !view.silent) throw new Error('not on the title'); window.__pops = 0; window.__sliced = 0; const pop = view.popup; view.popup = function (...a) { if (a[4] === 'points') window.__sliced++; return pop.apply(this, a); }; new MutationObserver((m) => m.forEach((x) => { window.__pops += x.addedNodes.length; })).observe(document.querySelector('#pops'), { childList: true }); const g = view.game; let c = g.clears; for (let i = 0; i < 60 && g.clears === c && !g.over; i++) { const m = SLICR.bestMove(g); if (!m) break; for (let r = 0; r < m.r; r++) g.rotate(m.slot); view.play(g.place(m.slot, m.x, m.y, m.z).filter((s) => s.t !== 'deal' && s.t !== 'level' && s.t !== 'surge')); } return g.clears - c; });
  assert(n > 0, 'the demo never sliced a layer'); // The demo never stays idle for long, so wait for the slice itself to be shown rather than for a quiet moment.
  await until(() => window.__sliced > 0); await new Promise((r) => setTimeout(r, 1200)); assert(await page.evaluate(() => window.__pops === 0), 'demo showed floating text');
});
await test('classic: dragging with the mouse places pieces and clears layers', async () => {
  await clickText('Classic'); await page.waitForSelector('.mode'); await shot(page, 'classic-menu.png'); await page.click('.mode'); await until(() => SLICR.screen === 'play');
  let cleared = false; for (let i = 0; i < 14; i++) { if (!await mouseMove()) break; await synced(); if (await page.evaluate(() => SLICR.run.g.clears > 0)) { cleared = true; if (i > 7) break; } }
  assert(cleared, 'no layer was cleared in 14 moves'); await shot(page, 'classic-play.png');
});
await test('layer slider, wheel and keys change the layer', async () => {
  await page.evaluate(() => SLICR.view.setActive(0)); const s = await page.evaluate(() => { const r = document.querySelector('.seglay').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.click(...s); assert(await page.evaluate(() => SLICR.view.active === SLICR.run.g.h - 1), 'slider'); await page.keyboard.press('ArrowDown'); assert(await page.evaluate(() => SLICR.view.active === SLICR.run.g.h - 2), 'key');
  await page.mouse.move(640, 300); await page.mouse.wheel({ deltaY: -100 }); await until(() => SLICR.view.active === SLICR.run.g.h - 1);
});
await test('hammer, filler and swap work', async () => {
  await page.evaluate(() => { const g = SLICR.run.g; g.powers = { hammer: 2, prism: 2, swap: 2 }; const c = g.grid.find((q) => q) || g.put(0, 0, 0, {}); SLICR.view.setGame(g, { intro: false, active: c.y }); SLICR.refresh(); });
  const at = (want) => page.evaluate((want) => { const { run, view, stage } = SLICR, g = run.g; for (let z = g.n - 1; z >= 0; z--) for (let x = 0; x < g.n; x++) if (!!g.at(x, view.active, z) === want) { const p = stage.project(...view.world(x, view.active, z)); return [p.x, p.y]; } }, want);
  await until(() => { const s = SLICR.stage; return Math.abs(s.dist - s.fitDistance()) < 0.05 && Math.abs(SLICR.view.af - SLICR.view.active) < 0.01; });
  const n = () => page.evaluate(() => SLICR.run.g.grid.filter(Boolean).length); let a = await n(); await page.click('.pw.h'); await page.mouse.click(...await at(true)); await synced(); assert(await n() === a - 1, 'hammer'); a = await n();
  await page.click('.pw.p'); await page.mouse.click(...await at(false)); await synced(); assert(await n() >= a + 1 || await page.evaluate(() => SLICR.run.g.clears > 0), 'filler'); await page.click('.pw.s'); assert(await page.evaluate(() => SLICR.run.g.powers.swap === 1), 'swap');
});
await test('losing shows results, saves the score and flags a new record', async () => {
  const score = await page.evaluate(() => { const g = SLICR.run.g; g.powers = { hammer: 0, prism: 0, swap: 0 }; g.over = null; return g.score; }); await page.keyboard.press('Escape'); await clickText('End run'); await page.waitForSelector('.res .rec', { timeout: 60000 });
  assert(await page.evaluate((s) => SLICR.save.boards['classic-beginner'][0].score === s, score), 'score not saved'); await new Promise((r) => setTimeout(r, 900)); await shot(page, 'record.png');
});
for (const [name, id] of [['forest', 8], ['ocean', 21], ['space', 41]]) await test(`adventure ${name}: level ${id} plays in sync with the rules`, async () => {
  await page.evaluate((id) => { for (const k of ['tut', 'ice', 'bomb', 'vine', 'bubble', 'hole', 'gem']) SLICR.save.seen[k] = 1; SLICR.startLevel(id); }, id); await until(() => SLICR.view.idle);
  for (let i = 0; i < 7; i++) { if (await page.evaluate(() => !!SLICR.run.g.over) || !await mouseMove()) break; if (await page.evaluate(() => SLICR.run.g.over === 'win')) break; await synced(); } await shot(page, `level-${id}.png`);
});
await test('winning a level gives stars and opens the next one', async () => {
  await page.evaluate(() => { SLICR.save.levels = {}; SLICR.startLevel(1); }); await until(() => SLICR.view.idle);
  for (let i = 0; i < 40 && !(await page.evaluate(() => !!SLICR.run.g.over)); i++) await page.evaluate(() => { const g = SLICR.run.g, m = SLICR.bestMove(g); if (!m) return; for (let r = 0; r < m.r; r++) g.rotate(m.slot); const s = g.place(m.slot, m.x, m.y, m.z); SLICR.view.play(s); });
  await page.waitForSelector('.res .stars svg.on', { timeout: 90000 }); await new Promise((r) => setTimeout(r, 1500)); await shot(page, 'win.png'); assert(await page.evaluate(() => SLICR.save.levels[1].stars >= 1)); await clickText('Map'); await until(() => SLICR.screen === 'map'); assert(await page.evaluate(() => !document.querySelectorAll('.node')[1].disabled)); await shot(page, 'map.png');
});
await test('progress survives a reload', async () => { await page.reload(); await until(() => window.SLICR?.ready); assert(await page.evaluate(() => SLICR.save.levels[1].stars >= 1 && SLICR.save.boards['classic-beginner'].length === 1)); });
await test('dev commands: gallery, styles, unlock and lock work without touching progress', async () => {
  const r = await page.evaluate(async () => { const S = SLICR, before = JSON.stringify([S.save.levels, S.save.boards]); dev.gallery(); const tags = document.querySelectorAll('.devtag').length, looks = new Set([...S.view.ents.values()].map((e) => e.look)).size; dev.play('beginner'); dev.style('neon'); const skin = S.view.skin; dev.auto(2); dev.powers(7); const pw = S.run.g.powers.swap; dev.unlock(); S.map(1); const open = document.querySelectorAll('.node:disabled').length; dev.lock(); S.map(1); return { tags, looks, skin, pw, open, shut: document.querySelectorAll('.node:disabled').length, same: before === JSON.stringify([S.save.levels, S.save.boards]), help: dev.help().includes('gallery') }; });
  assert(r.tags === r.looks && r.tags >= 6, `gallery ${r.tags} tags, ${r.looks} looks`); assert(r.skin === 5 && r.pw === 7 && r.open === 0 && r.shut > 0 && r.same && r.help, JSON.stringify(r));
  await page.keyboard.press('`'); await page.waitForSelector('.devbox input'); await page.type('.devbox input', 'style jelly'); await page.keyboard.press('Enter'); assert(await page.evaluate(() => SLICR.view.skin === 1), 'typed command'); await page.keyboard.press('`'); assert(!await page.$('.devbox'), 'box closes');
});
await test('music: every song advances bar by bar', async () => {
  await page.mouse.click(5, 5); await until(() => SLICR.audio.ctx?.state === 'running' && SLICR.audio.bufs['d:kick']);
  for (const id of await page.evaluate(() => Object.keys(SLICR.SONGS))) { await page.evaluate((id) => { const A = SLICR.audio; A.songId = null; A.play(id); A.bar = 8; A.intensity = 2; }, id); await until(() => SLICR.audio.bar >= 9); }
});
await test('layout: HUD parts never overlap and stay on screen', async () => {
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [844, 390], [667, 375], [390, 844], [360, 640], [768, 1024]]) {
    await page.setViewport({ width: w, height: h }); await page.evaluate(() => { SLICR.startLevel(60); SLICR.run.coach = undefined; }); await new Promise((r) => setTimeout(r, 250));
    const bad = await page.evaluate(() => { const q = ['.slider', '.tray', '.sc', '.left .pw.s', '.tl', '.info'].map((s) => [s, document.querySelector(s).getBoundingClientRect()]), o = []; for (const [s, r] of q) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) o.push(s + ' off screen'); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const a = q[i][1], c = q[j][1]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) o.push(q[i][0] + ' x ' + q[j][0]); } const R = SLICR.stage.rect; if (R.w < 150 || R.h < 150) o.push(`board area ${R.w}x${R.h}`); return o; });
    assert(!bad.length, `${w}x${h}: ${bad.join(', ')}`);
  }
});
await test('no console errors during the whole run', async () => assert(!errors.length, errors.join('\n')));
await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
