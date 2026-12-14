// Plays the Android build in a browser with a stand-in for the ad service: undo, power-ups and second chances for watching an ad.
// Ads never run out, but their price goes up.
// usage: node tests/rewards.mjs   (builds into portal/android-test first)
import { execSync } from 'node:child_process';
const dir = 'portal/android-test'; execSync('npx vite build', { env: { ...process.env, PLATFORM: 'android', DEVTOOLS: '1', OUT: dir, DIST: '' }, stdio: 'pipe' }); process.env.DIST = dir;
const { launch, openPage, serve, shot, test, assert, summary } = await import('./harness.mjs');
const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, b = await launch(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const { page, errors } = await openPage(b, url, { width: 412, height: 915 });
const until = (f, ...a) => page.waitForFunction(f, { timeout: 60000, polling: 50 }, ...a);
const click = (q) => page.evaluate((q) => document.querySelector(q).click(), q);
const title = () => page.evaluate(() => document.querySelector('.sheet h2')?.textContent || '');
/** adMode: 'ok' watched to the end, 'closed' shut early, 'none' nothing loaded. */
await page.evaluate(() => { window.adMode = 'ok'; window.ads = []; const p = SLICR.platform; p.rewardReady = () => window.adMode !== 'none'; p.reward = async (k) => { window.ads.push(k); window.quiet = SLICR.audio.quiet.size > 0; await new Promise((r) => setTimeout(r, 150)); return window.adMode === 'ok'; }; });
const mode = (m) => page.evaluate((m) => { window.adMode = m; SLICR.platform.onrewards(); }, m);
const ads = () => page.evaluate(() => window.ads.splice(0).join());
const idle = () => until(() => SLICR.view.idle && !SLICR.ad.on);
const fresh = async () => { await page.evaluate(() => { SLICR.save.stats.games ||= 1; SLICR.save.seen.tut = SLICR.save.seen.tilt = 1; SLICR.startClassic('beginner'); }); await idle(); await page.evaluate(() => { SLICR.run.dareAt = 999; }); };
const move = async () => { await page.evaluate(() => { const g = SLICR.run.g; SLICR.view.play(SLICR.botMove(g, SLICR.bestMove(g))); SLICR.refresh(); }); await idle(); };
const state = () => page.evaluate(() => { const g = SLICR.run.g; return JSON.stringify([g.score, g.moves, g.grid.map((c) => c && [c.id, c.k, c.c, c.hp]), g.tray.map((p) => p?.uid), g.powers]); });
const drawn = () => page.evaluate(() => SLICR.run.g.grid.filter(Boolean).length === SLICR.view.ents.size);
const lose = async (why) => { await page.evaluate((why) => { const g = SLICR.run.g; g.over = why; SLICR.view.play([{ t: 'lose', why }]); }, why); };

await test('the very first game has no undo button and no offers', async () => {
  await page.evaluate(() => { SLICR.save.stats.games = 0; SLICR.startClassic('beginner'); }); await idle(); assert(!(await page.$('.pw.u')), 'undo is there');
  await lose('stuck'); await until(() => document.querySelector('.sheet .total')); assert(!(await ads()), 'an ad played');
});
await test('the first undo is free and puts everything back', async () => {
  await fresh(); assert(await page.evaluate(() => document.querySelector('.pw.u').disabled), 'nothing to undo yet'); const a = await state(); await move(); assert(a !== await state()); await click('.pw.u'); await idle();
  assert(a === await state(), 'not the same game'); assert(await drawn(), 'the cube shows something else'); assert(!(await ads()), 'an ad played');
});
await test('undo tapped while a piece is still landing is not lost', async () => {
  await fresh(); const a = await state(); await page.evaluate(() => { const g = SLICR.run.g; SLICR.view.play(SLICR.botMove(g, SLICR.bestMove(g))); SLICR.refresh(); if (SLICR.view.idle) throw new Error('already landed'); const u = document.querySelector('.pw.u'); u.click(); u.click(); });
  await until(() => SLICR.run.freeUndo === 0); await wait(300); await idle(); assert(a === await state(), 'not undone'); assert(!(await title()), 'a second tap asked for an ad'); assert(await drawn());
});
await test('the next undo asks first, and only then plays an ad', async () => {
  await move(); await move(); const a = await state(); await move(); const z = await state(); assert(await page.evaluate(() => !!document.querySelector('.pw.u em.ad svg')), 'no ad sign on the button'); await shot(page, 'reward-hud.png');
  await click('.pw.u'); assert(/Undo/.test(await title()), await title()); assert(!(await ads()), 'played without asking'); await wait(500); await shot(page, 'reward-undo.png');
  await click('.offer .btn:last-child'); assert(!(await title()) && z === await state() && !(await ads()), 'saying no did something');
  await click('.pw.u'); await click('.offer .btn.gold'); await until(() => !document.querySelector('.sheet')); await idle(); assert(await ads() === 'undo'); assert(await page.evaluate(() => window.quiet), 'the game was not silent'); assert(a === await state(), 'not undone'); assert(await drawn());
});
await test('an ad closed early gives nothing and costs no chance', async () => {
  await mode('closed'); const z = await state(); await click('.pw.u'); await click('.offer .btn.gold'); await until(() => !!document.querySelector('.toast') && !SLICR.ad.on); assert(await ads() === 'undo'); assert(z === await state(), 'undone anyway'); assert(await page.evaluate(() => SLICR.run.used.undo === 1)); await click('.offer .btn:last-child'); await mode('ok');
});
const label = () => page.evaluate(() => document.querySelector('.offer .btn.gold')?.textContent || '');
await test('undos never run out: 1 ad each at first, then 2, then 3, and a new game starts at 1 again', async () => {
  await fresh(); await move(); await click('.pw.u'); await idle(); const cost = [];
  for (let i = 0; i < 12; i++) { await move(); await click('.pw.u'); let n = 0; while (await page.$('.offer')) { const z = await state(); await click('.offer .btn.gold'); await until(() => !SLICR.ad.on); n++; if (await page.$('.offer')) { assert(z === await state(), 'undone before it was paid'); assert(new RegExp(`Ad ${n + 1} of`).test(await label()), await label()); } } cost.push(n); await idle(); }
  assert(cost.join('') === '111112222233', cost.join('')); await ads(); await move(); await click('.pw.u'); assert(/Watch 3 ads/.test(await label()), await label()); await wait(400); await shot(page, 'reward-three.png'); await click('.offer .btn:last-child');
  await fresh(); await move(); await click('.pw.u'); await idle(); await move(); await click('.pw.u'); assert(/Watch an ad/.test(await label()), await label()); await click('.offer .btn:last-child');
});
await test('saying no halfway keeps the ads already watched', async () => {
  await page.evaluate(() => { SLICR.run.used.undo = 5; }); await click('.pw.u'); assert(/Watch 2 ads/.test(await label()), await label()); await click('.offer .btn.gold'); await until(() => !SLICR.ad.on); await click('.offer .btn:last-child'); await click('.pw.u'); assert(/Ad 2 of 2/.test(await label()), await label()); await ads(); await click('.offer .btn.gold'); await until(() => !document.querySelector('.offer')); await idle(); assert(await ads() === 'undo', 'paid twice');
});
await test('while the next ad loads the question stays open, and goes on by itself', async () => {
  await fresh(); await move(); await page.evaluate(() => { SLICR.run.used.continue = 2; const p = SLICR.platform; window.real = p.reward; p.reward = async (k) => { const ok = await window.real(k); window.adMode = 'none'; return ok; }; });
  await lose('stuck'); await until(() => document.querySelector('.offer')); await click('.offer .btn.gold'); await until(() => /Loading/.test(document.querySelector('.offer .btn.gold').textContent)); assert(await page.evaluate(() => document.querySelector('.offer .btn.gold').disabled && !!SLICR.run.g.over));
  await mode('ok'); assert(/Ad 2 of 2/.test(await label()), await label()); await click('.offer .btn.gold'); await until(() => !document.querySelector('.offer') && !SLICR.run.g.over); await page.evaluate(() => { SLICR.platform.reward = window.real; }); await mode('ok'); await ads();
});
await test('a used up power-up can be earned back, and an undo does not take it away', async () => {
  await fresh(); await page.evaluate(() => { SLICR.run.g.powers.hammer = 0; }); await move(); await page.evaluate(() => SLICR.refresh()); assert(await page.evaluate(() => !!document.querySelector('.pw.h em.ad svg') && !document.querySelector('.pw.h').disabled), 'not offered');
  await click('.pw.h'); assert(/Hammer/.test(await title())); await wait(500); await shot(page, 'reward-item.png'); await click('.offer .btn.gold'); await until(() => SLICR.run.g.powers.hammer === 1); assert(await ads() === 'item'); await click('.pw.u'); await idle(); assert(await page.evaluate(() => SLICR.run.g.powers.hammer === 1 && document.querySelector('.pw.h em').textContent === '1'), 'lost');
});
await test('without an ad to show nothing is offered and the buttons rest', async () => {
  await mode('none'); await page.evaluate(() => { SLICR.run.g.powers.hammer = 0; SLICR.refresh(); }); await move(); assert(await page.evaluate(() => document.querySelector('.pw.h').disabled && document.querySelector('.pw.u').disabled && !document.querySelector('.pw em.ad')));
  await lose('stuck'); await until(() => document.querySelector('.sheet .total')); await mode('ok'); assert(!(await ads()));
});
await test('losing offers a second chance, which makes room and keeps the score, again and again', async () => {
  await fresh(); for (let i = 0; i < 4; i++) await move(); const s = await page.evaluate(() => { const g = SLICR.run.g; g.grid.forEach((c, i) => { if (!c && i % 7) g.put(i % 4, Math.floor(i / 16), Math.floor(i / 4) % 4, {}); }); SLICR.view.setGame(g, { intro: false }); return g.score; });
  const boards = () => page.evaluate(() => JSON.stringify(SLICR.save.boards)); const was = await boards(); await lose('stuck'); await until(() => document.querySelector('.offer')); await wait(700); await shot(page, 'reward-continue.png'); assert(was === await boards(), 'the score was already booked'); await click('.offer .btn.gold'); await until(() => !document.querySelector('.sheet') && !SLICR.run.g.over); await idle();
  assert(await ads() === 'continue'); assert(await page.evaluate((s) => SLICR.run.g.score === s && SLICR.run.g.anyMove(), s)); assert(await drawn()); await move(); await lose('stuck'); await until(() => document.querySelector('.offer')); await click('.offer .btn.gold'); await until(() => !document.querySelector('.sheet') && !SLICR.run.g.over); await idle(); assert(await ads() === 'continue', 'not offered again'); await move(); await lose('stuck'); await until(() => document.querySelector('.offer')); assert(/Watch 2 ads/.test(await label()), await label()); await click('.offer .btn:last-child'); await until(() => document.querySelector('.sheet .total')); assert(was !== await boards(), 'the score was never booked');
});
await test('turning the second chance down shows the results', async () => { await fresh(); await move(); await lose('stuck'); await until(() => document.querySelector('.offer')); await page.keyboard.press('Escape'); await until(() => document.querySelector('.sheet .total')); assert(!(await ads())); });
await test('a level that ran out of pieces goes on with five more', async () => {
  await page.evaluate(() => { const l = SLICR.LEVELS.find((x) => x.limit > 5 && x.limit < 99); SLICR.startLevel(l.id); }); await idle(); const n = await page.evaluate(() => { const g = SLICR.run.g; g.moves = g.cfg.moves; g.tray = [null, null, null]; return g.cfg.moves; }); await wait(1800); await page.evaluate(() => document.querySelectorAll('.sheet .btn.main').forEach((x) => x.click()));
  await lose('moves'); await until(() => document.querySelector('.offer')); assert(/5 more pieces/.test(await page.evaluate(() => document.querySelector('.offer').textContent))); await click('.offer .btn.gold'); await until(() => !SLICR.run.g.over && !document.querySelector('.offer')); assert(await page.evaluate((n) => SLICR.run.g.cfg.moves === n + 5 && SLICR.run.g.tray.some(Boolean) && /5 left/.test(document.querySelector('.info').textContent), n)); await ads();
});
await test('ending a run from the pause menu makes no offer', async () => { await fresh(); await move(); await page.keyboard.press('p'); await page.evaluate(() => [...document.querySelectorAll('.sheet button')].find((x) => /End run/.test(x.textContent)).click()); await until(() => document.querySelector('.sheet .total')); assert(!(await ads())); });
await test('all buttons fit on small, tall and sideways screens', async () => {
  await fresh(); for (const [width, height] of [[320, 568], [360, 640], [412, 915], [640, 360], [915, 412], [800, 1280]]) { await page.setViewport({ width, height }); await wait(350); if (height === 360) await shot(page, 'reward-sideways.png');
    const bad = await page.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, u = R('.pw.u'), h = R('.pw.h'); return [...['.tl', '.sc', '.info', '.slot[data-i="0"]'].filter((q) => hit(u, R(q)) || hit(h, R(q))), ...(u.bottom > innerHeight || h.top < 0 ? ['outside'] : [])]; }); assert(!bad.length, `${width}x${height}: ${bad}`); }
});
await test('no errors', async () => { assert(!errors.length, errors.join('\n')); });
await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
