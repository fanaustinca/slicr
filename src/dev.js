// Developer commands: only with ?dev in the address. Type them in the browser console as dev.name(), or press ` (backtick) for the on-screen box.
// Nothing here touches saved progress: a game you cheat in is not scored, and lock() turns unlock() off again.
import { $, el } from './ui.js';
import { save, persist, SKINS } from './save.js';

export function makeDev(S) {
  const list = [], dev = {}, skinOf = (v) => (typeof v === 'number' || /^\d+$/.test(v) ? SKINS[+v] : SKINS.find((s) => s.name.toLowerCase().startsWith(String(v).toLowerCase())));
  const add = (name, args, text, fn) => { list.push([name, args, text]); dev[name] = (...a) => { const r = fn(...a); if (r) console.log(r); return r; }; };
  const inRun = (f) => (...a) => (S.run && S.screen === 'play' && !S.run.g.over ? (S.run.dev = true, f(S.run.g, ...a)) : 'Start a game first.');
  let labels = null, tour = 0;
  const endGallery = () => { labels?.forEach((l) => l.n.remove()); labels = null; };

  add('help', '', 'List every command', () => list.map(([n, a, t]) => `dev.${n}(${a})`.padEnd(26) + t).join('\n'));
  add('styles', '', 'List the block styles', () => SKINS.map((s, i) => `${i}  ${s.name}`).join('\n'));
  add('gallery', '', 'Show every block style side by side, one row each', () => {
    endGallery(); const n = Math.max(6, Math.ceil(SKINS.length / 2)), two = SKINS.length > n, g = S.startClassic('expert', false, { n, h: n, pool: 'easy' }); g.grid.fill(null); S.run.dev = true;
    const looks = new Map(); SKINS.forEach((s, i) => { const z = i % n, right = i >= n, x0 = two ? (right ? n / 2 : 0) : 0, w = two ? Math.floor(n / 2) : n; for (let k = 0; k < w - (two ? 0 : 1); k++) looks.set(g.put(Math.ceil(x0) + k, 0, z, { c: k * 2 + i }).id, s.id); });
    S.view.setGame(g, { intro: true, active: 0 }); for (const [id, l] of looks) S.view.ents.get(id).look = l; S.refresh();
    labels = SKINS.map((s, i) => { const node = el(`<div class="devtag"></div>`); node.textContent = s.name; document.body.append(node); return { n: node, g, z: i % n, x: two && i >= n ? n - 0.2 : -0.8, side: two && i >= n ? 0 : -100 }; });
    return 'Drag empty space to look around. Start any other game to leave.';
  });
  add('blocks', '', 'Show every special block side by side', () => {
    endGallery(); const kinds = [['ice', 'Ice', 2], ['ice', 'Cracked ice', 1], ['bomb', 'Bomb'], ['bubble', 'Bubble'], ['star', 'Star'], ['block', 'Gem'], ['vine', 'Vine'], ['hole', 'Black hole', 3], ['magma', 'Magma'], ['gear', 'Gear'], ['gift', 'Present'], ['rocket', 'Rocket'], ['hour', 'Hourglass'], ['storm', 'Storm'], ['spore', 'Spore'], ['flick', 'Flicker'], ['frost', 'Frost heart']], g = S.startClassic('expert', false, { pool: 'easy' }); g.grid.fill(null); S.run.dev = true;
    kinds.forEach(([k, , hp = 1], i) => { for (let j = 0; j < 2; j++) g.put(Math.floor(i / 6) * 2 + j, 0, i % 6, { k, hp, gem: i === 5, c: i + j * 3 }); }); S.view.setGame(g, { intro: true, active: 0 }); S.refresh();
    labels = kinds.map(([, t], i) => { const node = el('<div class="devtag"></div>'); node.textContent = t; document.body.append(node); return { n: node, g, z: i % 6 + (i > 5 && i < 12 ? 0.35 : 0), x: i > 11 ? 5.8 : i > 5 ? 2.5 : -0.8, side: i > 11 ? 0 : i > 5 ? -50 : -100 }; });
  });
  add('style', "'neon'", 'Use a block style now, even if it is locked', (v) => { const s = skinOf(v); if (!s) return `Try one of: ${SKINS.map((x) => x.name).join(', ')}`; S.view.skin = s.id; return `${s.name} on. It shows in Classic, Gem rush and Daily.`; });
  add('tour', 'seconds = 3', 'Cycle through every style while you play (again to stop)', (sec = 3) => { if (tour) { clearInterval(tour); tour = 0; return 'Stopped.'; } let i = 0; const go = () => { const s = SKINS[i++ % SKINS.length]; S.view.skin = s.id; S.hint(s.name); }; if (S.screen !== 'play') S.startClassic('medium'); go(); tour = setInterval(go, Math.max(0.5, +sec) * 1000); return 'Running. Use dev.tour() again to stop.'; });
  add('unlock', '', 'Open every style and level (progress is untouched)', () => { save.dev = true; persist(); S.title(); return 'Everything is open. dev.lock() puts it back.'; });
  add('lock', '', 'Undo unlock()', () => { save.dev = false; if (!SKINS.find((s) => s.id === save.skin)?.ok(save)) save.skin = 0; persist(); S.applySettings(); S.title(); return 'Back to your real progress.'; });
  add('level', 'n', 'Play adventure level n, 1 to 200 (x1 to x40 are seasonal)', (n) => { const x = /^x(\d+)$/.exec(n), l = x ? S.LEVELS.filter((q) => q.fest)[x[1] - 1] : S.LEVELS.find((q) => !q.fest && q.num === +n); if (!l) return 'Levels go from 1 to 200. x1 to x20 are Winterlight, x21 to x40 are Midnight.'; S.startLevel(l.id); });
  add('map', 'world', 'Open a world map, counting from 1', (w = 1) => { if (!S.WORLDS[w - 1]) return `Worlds go from 1 to ${S.WORLDS.length}.`; S.map(w - 1); });
  add('play', "'expert', gems", 'Start Classic: beginner, medium or expert', (k = 'beginner', gem = false) => { if (!S.CLASSIC[k]) return 'Use beginner, medium or expert.'; S.startClassic(k, !!gem); });
  add('powers', 'n = 9', 'Set all three power-ups to n', inRun((g, n = 9) => { for (const k in g.powers) g.powers[k] = +n; S.refresh(); }));
  add('surge', '', 'Fill the Surge bar (starts on your next piece)', inRun((g) => { g.charge = 100; S.refresh(); }));
  add('auto', 'moves = 1', 'Let the bot place pieces', inRun((g, n = 1) => { for (let i = 0; i < n && !g.over; i++) { const m = S.bestMove(g); if (!m) return 'No move left.'; S.view.play(S.botMove(g, m)); } S.refresh(); }));
  add('almost', '', 'Fill the active layer except one square', inRun((g) => { const y = S.view.active, free = [...g.layer(y)].filter(([, , c]) => !c); free.slice(1).forEach(([x, z], i) => g.put(x, y, z, { c: i % 7 })); S.view.setGame(g, { intro: false, active: y }); S.refresh(); }));

  // --- on-screen box
  let box = null; const past = []; let at = 0;
  const run = (line) => {
    const m = /^\s*(?:dev\.)?(\w+)\s*\(?([^)]*)\)?\s*;?\s*$/.exec(line); if (!m || !Object.hasOwn(dev, m[1])) return 'Unknown command. Type help.';
    const a = m[2].split(m[2].includes(',') ? ',' : /\s+/).map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean).map((s) => (/^-?[\d.]+$/.test(s) ? +s : s === 'true' ? true : s === 'false' ? false : s));
    return dev[m[1]](...a) || 'Done.';
  };
  const toggle = () => {
    if (box) { box.remove(); box = null; return; }
    box = el('<form class="devbox"><pre></pre><div class="devrow"></div><input aria-label="Developer command" placeholder="Type a command, for example: style neon" autocomplete="off" spellcheck="false"></form>');
    const out = $('pre', box), inp = $('input', box), say = (t) => { out.textContent = t; }; say('Type help for the full list. Press ` to close.');
    for (const c of ['help', 'gallery', 'blocks', 'tour', 'unlock', 'lock']) { const b = el(`<button type="button">${c}</button>`); b.onclick = () => say(run(c)); $('.devrow', box).append(b); }
    box.onsubmit = (e) => { e.preventDefault(); if (!inp.value.trim()) return; past.push(inp.value); at = past.length; say(run(inp.value)); inp.value = ''; };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === '`' || e.key === 'Escape') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowUp' && at > 0) { inp.value = past[--at]; e.preventDefault(); } else if (e.key === 'ArrowDown') { inp.value = past[++at] || ''; at = Math.min(at, past.length); } };
    box.onpointerdown = (e) => e.stopPropagation(); document.body.append(box); inp.focus();
  };
  addEventListener('keydown', (e) => { if (e.key === '`' && !box) { e.preventDefault(); toggle(); } else if (e.key === '`') toggle(); });
  /** Keeps the gallery name tags glued to their rows. */
  const tick = () => { if (!labels) return; if (S.run?.g !== labels[0].g || S.screen !== 'play') { endGallery(); return; } for (const l of labels) { const p = S.stage.project(...S.view.world(l.x, 0, l.z)); l.n.style.transform = `translate(${p.x}px,${p.y}px) translate(${l.side}%,-50%)`; } };
  return { dev, tick };
}
