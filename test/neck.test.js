// An arm never wraps behind the neck: from a player's screenshot, left hand under the right one with the hips turned in.
import test from 'node:test'; import assert from 'node:assert/strict'; import { body } from './helpers.mjs'; import { PROBLEMS } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js'; import { sub, rot, qinv, lerp } from '../src/vec.js';
const p = PROBLEMS.find(q => q.id === 'odd-shapes');
for (const [LH, RH] of [['c', 'd'], ['d', 'c']]) for (const turn of ['square', 'left', 'right']) test(`${LH} ${RH} ${turn}: both arms stay clear of the back of the neck`, () => {
  const s = solve(makeSetup(p, { on: { LH, RH, LF: null, RF: 'f1' }, turn, flag: 'side', nudge: [0, 0, 0], move: { limb: 'LH', to: 'e' } }, 'start'), body), o = s.o; if (!judge(s).ok) return;
  for (const [k, side] of [['L', 1], ['R', -1]]) for (const q of [o['el' + k], lerp(o['el' + k], o['hand' + k], 0.5)]) { const [x, y, z] = rot(qinv(o.q.chest), sub(q, o.neck)); assert.ok(y > 0.24 || z > -0.03 || side * x > 0.06, `${k} ${[x, y, z].map(v => v.toFixed(2))}`); }
});
