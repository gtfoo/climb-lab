// Works out what each lesson and climb costs the model climber, for the page to show next to yours. node tools/par.mjs writes src/par.js; run it after changing any built-in wall or the physics.
import { writeFileSync } from 'node:fs'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { body } from '../test/helpers.mjs'; import { PROBLEMS } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js'; import { climbIt } from './climb.mjs'; import { changed, cost, mark } from '../src/strength.js';
// the way each lesson teaches: [left foot, right foot, hips, free leg, hand]
export const WAY = { 'step-up': ['f3', 'f4', 'square', 'side', 'RH'], 'long-arms': ['f1', 'f2', 'square', 'side', 'RH'], 'feet-across': ['f2', 'f3', 'square', 'side', 'RH'], 'good-hand': ['f1', 'f2', 'square', 'side', 'LH'], 'hip-turn': ['f1', 'f2', 'right', 'side', 'RH'], 'hip-left': ['f1', 'f2', 'left', 'side', 'LH'], 'stay-square': ['f1', 'f2', 'square', 'side', 'RH'], 'barn-door': [null, 'f1', 'square', 'back', 'LH'], 'leg-out': ['f1', null, 'square', 'side', 'LH'], smear: ['f3', 'f4', 'square', 'side', 'RH'], 'hang-low': ['f1', 'f2', 'square', 'side', 'RH'], 'palm-press': ['f1', 'f2', 'square', 'side', 'RH'] };
export function lessonCost(p) {
  const [LF, RF, turn, flag, limb] = WAY[p.id], st = { ...structuredClone(p.start), on: { ...p.start.on, LF, RF }, turn, flag, nudge: [0, 0, 0], move: { limb, to: p.move.to }, ...(p.hang ? { arms: 'straight' } : {}) };
  const [a, b] = ['start', 'reach'].map(ph => judge(solve(makeSetup(p, st, ph), body))); if (!a.ok || !b.ok) throw Error(`${p.id}: ${a.why} ${b.why}`); return cost(a.strain, b.strain, changed(p.start, st), p.hang);
}
const me = fileURLToPath(import.meta.url), one = process.argv[2];
if (process.argv[1] === me && one) { const p = PROBLEMS.find(q => q.id === one), r = p.climb ? await climbIt(p) : { used: lessonCost(p) }; if (r.stuck) throw Error(`${one} stuck at ${r.stuck}`); console.log(JSON.stringify([one, [+r.used.toFixed(1), mark(p), ...(r.tank ? [r.tank] : [])]])); }
else if (process.argv[1] === me) {
  const todo = PROBLEMS.map(p => p.id), got = {}; await Promise.all(Array.from({ length: 8 }, async () => { for (let id; (id = todo.shift());) await new Promise((ok, no) => execFile(process.execPath, [me, id], (e, out) => { if (e) return no(e); const [k, v] = JSON.parse(out); got[k] = v; ok(); })); }));
  writeFileSync(new URL('../src/par.js', import.meta.url), `// Written by tools/par.mjs: strength the model climber used, which version of the wall that was on, and for climbs how much energy each arm gets in limited mode.\nexport const PAR = {\n${PROBLEMS.map(p => `  '${p.id}': ${JSON.stringify(got[p.id])},`).join('\n')}\n};\n`);
}
