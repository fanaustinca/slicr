// Plays every level with the bot (one worker per core) and writes star targets and move limits to src/core/tune.json.
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Game } from '../src/core/game.js';
import { playOut } from '../src/core/bot.js';
import { LEVELS, levelConfig } from '../src/core/levels.js';

const runs = +process.argv[2] || 20;
function tune(l) {
  const mv = [], why = {}; let score = 0;
  for (let s = 0; s < runs; s++) {
    const g = playOut(new Game({ ...levelConfig(l.id), moves: 0 }, 100 + s), 220);
    if (g.over === 'win') { mv.push(g.moves); score += g.score; } else why[g.over || 'slow'] = (why[g.over || 'slow'] || 0) + 1;
  }
  mv.sort((a, b) => a - b);
  const q = (p) => mv[Math.min(mv.length - 1, Math.floor(p * mv.length))] ?? 99;
  const star3 = Math.ceil(q(0.45) * 1.08) + 1, star2 = Math.max(star3 + 3, Math.ceil(q(0.8) * 1.3));
  const limit = Math.max(star2 + 2, Math.ceil(q(0.8) * 1.45));
  const wins = mv.length;
  return { id: l.id, out: l.lim ? { star3, star2, limit } : { star3, star2 }, log: `${String(l.id).padStart(2)} ${l.name.padEnd(20)} win ${wins}/${runs}  moves ${mv[0]}-${q(0.5)}-${mv.at(-1)}  3*${star3} 2*${star2}${l.lim ? ' limit ' + limit : ''}  score ~${Math.round(score / (wins || 1))} ${wins < runs ? JSON.stringify(why) : ''}${wins < runs * 0.7 ? '  <<<' : ''}` };
}
if (!isMainThread) { parentPort.on('message', (id) => parentPort.postMessage(tune(LEVELS[id - 1]))); } else {
  const todo = LEVELS.map((l) => l.id).reverse(), res = [];
  await Promise.all(Array.from({ length: Math.max(2, os.availableParallelism() - 4) }, () => new Promise((done) => {
    const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData });
    const next = () => { const id = todo.shift(); if (id) w.postMessage(id); else { w.terminate(); done(); } };
    w.on('message', (m) => { res[m.id - 1] = m; next(); }); w.on('error', (e) => { throw e; });
    next();
  })));
  for (const r of res) console.log(r.log);
  fs.writeFileSync(new URL('../src/core/tune.json', import.meta.url), '[\n' + res.map((r) => '  ' + JSON.stringify(r.out)).join(',\n') + '\n]\n');
}
