// Each lesson must fail the wrong way for the right reason, and work the way it teaches, from a fresh start and from a drag.
import test from 'node:test'; import assert from 'node:assert/strict'; import { body } from './helpers.mjs'; import { PROBLEMS, LESSONS } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js';
const cases = [
  ['step-up', 'f1', 'f2', 'RH', 'reach'], ['step-up', 'f3', 'f2', 'RH', 'reach'], ['step-up', 'f1', 'f4', 'RH', 'reach'], ['step-up', 'f3', 'f4', 'RH', 'ok'],
  ['feet-across', 'f1', 'f2', 'RH', 'reach'], ['feet-across', 'f2', 'f3', 'RH', 'ok'], ['feet-across', null, 'f3', 'RH', 'ok'],
  ['good-hand', 'f1', 'f2', 'RH', 'grip'], ['good-hand', 'f1', 'f2', 'LH', 'ok']];
for (const [id, LF, RF, limb, want] of cases) test(`${id}: ${limb} with feet ${LF ?? 'free'}/${RF ?? 'free'} -> ${want}`, () => {
  const p = PROBLEMS.find(q => q.id === id), st = { on: { ...p.start.on, LF, RF }, turn: 'square', flag: 'side', nudge: [0, 0, 0], move: { limb, to: 'top' } }, s = solve(makeSetup(p, st, 'reach'), body);
  assert.ok(judge(solve(makeSetup(p, st, 'start'), body)).ok, 'can be held before the move'); assert.equal(judge(s).why, want);
  for (let k = 1; k < 3; k++) assert.equal(judge(solve(makeSetup(p, st, 'reach'), body, { from: s.x.map((q, i) => q + 0.15 * Math.sin(k * 5 + i * 3)), starts: 4 })).why, want); });
test('every lesson says what it teaches', () => { for (const p of LESSONS) { assert.ok(p.learn && p.goal && p.hints.length); } });
