// Move holds around and list which techniques work, to place holds where technique decides the outcome.
import fs from 'node:fs'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { SKIN, joints } from '../src/rigs.js'; import { measure, P } from '../src/body.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js'; import { PROBLEMS } from '../src/problems.js';
const c = JSON.parse(fs.readFileSync(new URL('../public/models/climber.json', import.meta.url))), at = n => c.bones.find(b => b.name === n).head, m = measure(joints(SKIN, at, { L: c.markers.toeL, R: c.markers.toeR }));
if (isMainThread) {
  const which = process.argv[2], jobs = [], rows = [];
  const tech = which === 'barn-door' ? [['f2', 'f1', 'square', '-'], [null, 'f1', 'square', 'side'], [null, 'f1', 'square', 'back'], [null, 'f1', 'square', 'inside'], [null, 'f1', 'right', 'back'], [null, 'f1', 'left', 'inside'], ['f1', null, 'square', 'side'], ['f1', null, 'left', 'side'], ['f1', null, 'square', 'back']]
    : [['f1', 'f2', 'square', '-'], ['f1', 'f2', 'right', '-'], ['f1', 'f2', 'left', '-'], [null, 'f2', 'square', 'side'], [null, 'f2', 'right', 'side'], ['f2', null, 'right', 'back'], ['f2', null, 'square', 'inside'], [null, 'f1', 'right', 'side']];
  const variants = JSON.parse(process.argv[3]); // [{angle?, holdId:[u,v]}]
  for (const v of variants) for (const t of tech) jobs.push({ which, v, t });
  const out = []; let next = 0; await Promise.all(Array.from({ length: 6 }, () => new Promise(res => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); const go = () => { if (next >= jobs.length) { w.terminate(); return res(); } const i = next++; w.once('message', r => { out[i] = r; go(); }); w.postMessage(jobs[i]); }; go(); })));
  console.log('columns:', tech.map(t => `${t[0] ?? '--'}/${t[1] ?? '--'}/${t[2]}/${t[3]}`).join(' | '));
  variants.forEach((v, i) => console.log(JSON.stringify(v), '\n   ', out.slice(i * tech.length, (i + 1) * tech.length).join(' | ')));
} else parentPort.on('message', ({ which, v, t }) => { const p = structuredClone(PROBLEMS.find(q => q.id === which)); for (const [k, a] of Object.entries(v)) if (k === 'angle') p.angle = a; else Object.assign(p.holds.find(h => h.id === k), { u: a[0], v: a[1] }); const st = { on: { ...p.start.on, LF: t[0], RF: t[1] }, turn: t[2], flag: t[3] }; const r = solve(makeSetup(p, st, 'reach'), m), j = judge(r); parentPort.postMessage(`${j.ok ? 'OK' : j.why} g${(j.short * 100).toFixed(0)} s${j.swing.toFixed(2)} a${(j.arm*100).toFixed(1)} h${j.hands.toFixed(2)} n${r.x[P.n].toFixed(2)} c${r.cost.toFixed(1)}`); });
