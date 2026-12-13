// Plays the CrazyGames and Poki builds against stand-in SDKs that record every call, and checks them against the sites' rules.
// usage: node tests/portal.mjs crazygames|poki   (builds into portal/ first)
import { execSync } from 'node:child_process';
const site = process.argv[2], dir = `portal/${site}-test`;
execSync('npx vite build', { env: { ...process.env, PLATFORM: site, DEVTOOLS: '1', OUT: dir, DIST: '' }, stdio: 'pipe' }); execSync('npx vite build', { env: { ...process.env, PLATFORM: site, OUT: `portal/${site}`, DEVTOOLS: '' }, stdio: 'pipe' });
process.env.DIST = `${dir}`;
const { launch, openPage, serve, test, assert, summary, root } = await import('./harness.mjs'); const fs = await import('node:fs'), path = await import('node:path');
const MOCK = {
  crazygames: `window.calls=[];window.adMode='ok';const log=(n)=>(...a)=>{calls.push(n)};const store=JSON.parse(sessionStorage.cg||'{}');window.CrazyGames={SDK:{environment:'uninitialized',async init(){this.environment='crazygames'},
    game:{settings:{muteAudio:false},addSettingsChangeListener(f){window.cgSet=f},loadingStart:log('loadingStart'),loadingStop:log('loadingStop'),gameplayStart:log('start'),gameplayStop:log('stop'),happytime:log('happy')},
    data:{getItem:(k)=>store[k]??null,setItem:(k,v)=>{store[k]=v;sessionStorage.cg=JSON.stringify(store)}},
    ad:{requestAd(t,c){calls.push('ad:'+t);if(adMode!=='ok'){setTimeout(()=>c.adError({code:adMode,message:''}),20);return;}setTimeout(()=>{c.adStarted();calls.push('quiet:'+(SLICR.audio.master?.gain.value===0||SLICR.audio.quiet.size>0));setTimeout(()=>{calls.push('adEnd');c.adFinished()},300)},30)}}}};`,
  poki: `window.calls=[];const log=(n)=>()=>{calls.push(n)};window.PokiSDK={init:async()=>{},gameLoadingFinished:log('loadingStop'),gameplayStart:log('start'),gameplayStop:log('stop'),commercialBreak(f){calls.push('ad:break');return new Promise(r=>setTimeout(()=>{f();calls.push('quiet:'+(SLICR.audio.quiet.size>0));setTimeout(()=>{calls.push('adEnd');r()},300)},30))}};`,
}[site];
const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`, b = await launch(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(sdk = MOCK) {
  const ctx = await b.createBrowserContext(), outside = [];
  const { page, errors } = await openPage({ newPage: async () => { const p = await ctx.newPage(); await p.setRequestInterception(true); p.on('request', (r) => { if (r.url().startsWith(url) || r.url().startsWith('data:') || r.url().startsWith('blob:')) return r.continue(); outside.push(r.url()); return sdk ? r.respond({ contentType: 'text/javascript', body: sdk }) : r.abort(); }); return p; } }, url, { width: 907, height: 510 });
  const until = (f, ...a) => page.waitForFunction(f, { timeout: 60000 }, ...a), calls = () => page.evaluate(() => window.calls.splice(0)); return { page, errors, until, calls, outside };
}
const { page, errors, until, calls, outside } = await open();

await test('a new player lands straight in level 1 and loading is reported first', async () => {
  await until(() => SLICR.screen === 'play' && window.calls.includes('start')); const c = await calls(); assert(await page.evaluate(() => SLICR.run.id === 1), 'not level 1');
  assert(c.includes('loadingStop') && c.filter((x) => x === 'start').length === 1 && !c.some((x) => x.startsWith('ad')), c.join());
});
await test('nothing but the official SDK is loaded from outside', async () => { assert(outside.length === 1 && /crazygames-sdk-v3|poki-sdk/.test(outside[0]), outside.join()); });
const win = () => page.evaluate(() => { SLICR.save.seen.tut = SLICR.save.seen.tilt = 1; SLICR.run.g.over = 'win'; SLICR.results({ win: true, stars: 3 }); });
if (site === 'crazygames') await test('no ad early in a visit, soon after another ad, or after a very short game', async () => {
  await win(); await wait(300); await page.evaluate(() => document.querySelector('.card .btn.main').click()); await until(() => SLICR.run?.id === 2); // minutes into the visit: none
  await page.evaluate(() => { SLICR.ad.last = performance.now() - 3600e3; SLICR.startLevel(1); }); await until(() => SLICR.run?.id === 1); // long enough ago, but not one piece was placed
  await page.evaluate(() => { SLICR.ad.last = performance.now() - 100e3; SLICR.ad.worth = true; SLICR.startLevel(1); }); await wait(300); // a proper game, but an ad less than two minutes ago
  const c = await calls(); assert(!c.some((x) => x.startsWith('ad')), c.join()); await page.evaluate(() => { SLICR.ad.last = performance.now() - 220e3; SLICR.ad.worth = true; });
});
await test('an ad plays between games: play stops first, sound and input are off, then play starts again', async () => {
  await page.evaluate(() => { SLICR.save.seen.tut = SLICR.save.seen.tilt = 1; SLICR.run.g.over = 'win'; SLICR.results({ win: true, stars: 3 }); }); await wait(300); await page.evaluate(() => document.querySelector('.card .btn.main').click());
  await until(() => document.querySelector('.adwait')); await page.keyboard.press('Escape'); await until(() => !document.querySelector('.adwait') && SLICR.run?.id === 2 && window.calls.at(-1) === 'start');
  const c = (await calls()).filter((x) => x !== 'happy'); assert(/^stop,ad:(midgame|break),quiet:true,adEnd,start$/.test(c.join()), c.join()); assert(await page.evaluate(() => SLICR.audio.quiet.size === 0), 'still silent');
});
await test('pausing stops play; no ad interrupts a running game', async () => {
  await page.evaluate(() => { SLICR.ad.last = performance.now() - 3600e3; }); await wait(600); assert(!(await calls()).length, 'something fired during play');
  await page.keyboard.press('p'); await until(() => document.querySelector('.sheet h2')?.textContent === 'Paused' && window.calls.at(-1) === 'stop'); await page.keyboard.press('p'); await until(() => window.calls.at(-1) === 'start');
  const ads = (await calls()).filter((x) => x.startsWith('ad:')).length; assert(ads === (site === 'poki' ? 1 : 0), `${ads} ads on resume`);
});
const levelUp = () => page.evaluate(() => { const { run, view } = SLICR, g = run.g; g.grid.fill(null); g.clears = g.level * 3; g.tray = [g.makePiece('dot'), g.makePiece('duo'), g.makePiece('duo')]; view.setGame(g, { intro: false }); SLICR.refresh(); view.play(g.place(0, 0, 0, 0)); });
if (site === 'crazygames') {
  await test('long endless games: after 7 minutes a level-up offers a breather, and the ad waits for the click', async () => {
    await page.evaluate(() => SLICR.startClassic('beginner')); await until(() => !SLICR.ad.on && SLICR.run?.kind === 'classic' && SLICR.view.idle); await calls();
    const quiet = () => page.evaluate(() => { SLICR.run.g.combo = 0; }); await quiet(); await levelUp(); await wait(1500); assert(!(await calls()).some((x) => x.startsWith('ad')), 'too early'); assert(!(await page.$('.sheet')), 'card too early');
    await page.evaluate(() => { SLICR.ad.last = performance.now() - 421e3; }); await quiet(); await levelUp(); await until(() => document.querySelector('.sheet h2')?.textContent.includes('reached')); await wait(300);
    let c = await calls(); assert(c.join() === 'stop', c.join()); await page.click('.sheet .btn.main'); await until(() => window.calls.at(-1) === 'start'); c = await calls(); assert(c.join() === 'ad:midgame,quiet:true,adEnd,start', c.join());
  });
  await test('no ad available (cooldown, unfilled): the game just goes on', async () => { await page.evaluate(() => { window.adMode = 'adCooldown'; SLICR.ad.last = -1e6; SLICR.ad.worth = true; SLICR.startLevel(3); }); await until(() => SLICR.run?.id === 3 && !SLICR.ad.on); });
  await test('the site mute switch is obeyed', async () => { const q = await page.evaluate(() => { cgSet({ muteAudio: true }); const a = SLICR.audio.quiet.size; cgSet({ muteAudio: false }); return [a, SLICR.audio.quiet.size]; }); assert(q.join() === '1,0', q.join()); });
  await test('progress is kept in the player\'s CrazyGames data', async () => { await page.evaluate(() => { SLICR.save.levels[1] = { stars: 3, score: 9, moves: 5 }; SLICR.persist(); localStorage.clear(); }); await page.reload(); await until(() => window.SLICR?.ready); assert(await page.evaluate(() => SLICR.save.levels[1]?.stars === 3 && SLICR.screen === 'title'), 'lost'); });
  await test('with ads switched off (basic launch) there are no empty breathers', async () => { await page.evaluate(() => { window.adMode = 'adsDisabled'; SLICR.ad.last = -1e6; SLICR.ad.worth = SLICR.ad.played = true; SLICR.startLevel(1); }); await until(() => SLICR.run?.id === 1); await page.evaluate(() => SLICR.startClassic('beginner')); await until(() => SLICR.run?.kind === 'classic' && SLICR.view.idle); assert(await page.evaluate(() => SLICR.platform.breakAfter === 0)); });
} else {
  await test('no ad timer of our own, as Poki asks', async () => { await page.evaluate(() => SLICR.startClassic('beginner')); await until(() => !SLICR.ad.on && SLICR.run?.kind === 'classic' && SLICR.view.idle); await calls(); await page.evaluate(() => { SLICR.ad.last = performance.now() - 3600e3; }); await levelUp(); await wait(2000); const c = await calls(); assert(!c.length, c.join()); });
}
await test('layout fits the frame sizes the sites use', async () => {
  for (const [width, height] of [[640, 360], [836, 470], [821, 462], [907, 510], [1031, 580], [1216, 684], [800, 450], [1080, 607]]) { await page.setViewport({ width, height }); await wait(200); const bad = await page.evaluate(() => { const q = ['.tl', '.sc', '.left', '.slider', '.tray'].map((s) => [s, document.querySelector(s).getBoundingClientRect()]), out = q.filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map((x) => x[0]); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const a = q[i][1], c = q[j][1]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) out.push(q[i][0] + '/' + q[j][0]); } return out; }); assert(!bad.length, `${width}x${height}: ${bad}`); }
});
await test('if the SDK is blocked the game still runs', async () => { const o = await open(null); await o.until(() => SLICR.screen === 'play'); await o.page.evaluate(() => SLICR.startLevel(2)); await o.until(() => SLICR.run?.id === 2 && !SLICR.ad.on); assert(!o.errors.some((e) => !/ERR_FAILED|Failed to load/.test(e)), o.errors.join()); });
await test('the build to upload has no developer tools, only relative paths, and is small', async () => {
  const d = path.resolve(root, '..', site), files = fs.readdirSync(d, { recursive: true }).filter((f) => fs.statSync(path.join(d, f)).isFile()), js = files.filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(d, f), 'utf8')).join(''), html = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
  assert(!/window\.SLICR|window\.dev\b|devbox/.test(js), 'dev tools inside'); assert(!/(src|href)="\//.test(html), 'absolute path'); const mb = files.reduce((n, f) => n + fs.statSync(path.join(d, f)).size, 0) / 1e6; assert(mb < 5, mb + ' MB'); console.log(`    ${files.length} files, ${mb.toFixed(2)} MB`);
});
await test('no console errors', async () => { assert(!errors.length, errors.join('\n')); });
await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
