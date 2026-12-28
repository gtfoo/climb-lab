// Each lesson must fail the wrong way for the right reason, and work the way it teaches, from a fresh start and from a drag.
import test from 'node:test'; import assert from 'node:assert/strict'; import { body } from './helpers.mjs'; import { PROBLEMS, LESSONS } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge, LIMIT, lasts, left } from '../src/judge.js';
const cases = [
  ['step-up', 'f1', 'f2', 'RH', 'reach'], ['step-up', 'f3', 'f2', 'RH', 'reach'], ['step-up', 'f1', 'f4', 'RH', 'reach'], ['step-up', 'f3', 'f4', 'RH', 'ok'],
  ['feet-across', 'f1', 'f2', 'RH', 'reach'], ['feet-across', 'f2', 'f3', 'RH', 'ok'], ['feet-across', null, 'f3', 'RH', 'ok'],
  ['good-hand', 'f1', 'f2', 'RH', 'grip'], ['good-hand', 'f1', 'f2', 'LH', 'ok']];
for (const [id, LF, RF, limb, want] of cases) test(`${id}: ${limb} with feet ${LF ?? 'free'}/${RF ?? 'free'} -> ${want}`, () => {
  const p = PROBLEMS.find(q => q.id === id), st = { on: { ...p.start.on, LF, RF }, turn: 'square', flag: 'side', nudge: [0, 0, 0], move: { limb, to: 'top' } }, s = solve(makeSetup(p, st, 'reach'), body);
  assert.ok(judge(solve(makeSetup(p, st, 'start'), body)).ok, 'can be held before the move'); assert.equal(judge(s).why, want);
  for (let k = 1; k < 3; k++) assert.equal(judge(solve(makeSetup(p, st, 'reach'), body, { from: s.x.map((q, i) => q + 0.15 * Math.sin(k * 5 + i * 3)), starts: 4 })).why, want); });
test('every lesson says what it teaches', () => { for (const p of LESSONS) { assert.ok(p.learn && p.goal && p.hints.length); } });
test('long-arms: bent arms burn out before the reach, straight arms last and still have enough for it', () => {
  const p = PROBLEMS.find(q => q.id === 'long-arms'), st = (arms, turn = 'square') => ({ ...structuredClone(p.start), arms, turn, nudge: [0, 0, 0], move: p.move }), rest = (a, t) => { const v = judge(solve(makeSetup(p, st(a, t), 'start'), body)); assert.ok(v.ok, `${a}: ${v.why}`); return v.arm / LIMIT.elbow; }, bent = rest('bent'), straight = rest('straight');
  assert.ok(lasts(bent) < p.hang - 5, `bent lasts ${lasts(bent)}`); assert.ok(lasts(straight) > p.hang * 1.6, `straight lasts ${lasts(straight)}`); assert.ok(bent > straight * 1.6, `${bent} ${straight}`);
  const s = solve(makeSetup(p, st('straight'), 'reach'), body), all = [s, ...[1, 2].map(k => solve(makeSetup(p, st('straight'), 'reach'), body, { from: s.x.map((q, i) => q + 0.15 * Math.sin(k * 5 + i * 3)), starts: 4 }))].map(judge); for (const v of all) { assert.ok(v.ok, v.why); assert.ok(v.arm / LIMIT.elbow < left(straight, p.hang) - 0.04, `${v.arm / LIMIT.elbow} of ${left(straight, p.hang)}`); }
});
test('a harder pull lasts less long, and strength runs down to what the pull needs', () => { for (let f = 0.16; f < 0.95; f += 0.05) { assert.ok(lasts(f) > lasts(f + 0.05), String(f)); assert.ok(lasts(f) > 0); assert.ok(Math.abs(left(f, lasts(f)) - f) < 1e-9); } assert.equal(left(0.1, 1e6), 1); assert.equal(left(0.5, 0), 1); });
