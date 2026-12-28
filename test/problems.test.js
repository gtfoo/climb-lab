import test from 'node:test'; import assert from 'node:assert/strict'; import { body } from './helpers.mjs'; import { PROBLEMS, nextMove } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js';
const move = (id, LF, RF, turn, flag, phase = 'reach') => { const p = PROBLEMS.find(q => q.id === id), s = solve(makeSetup(p, { on: { ...p.start.on, LF, RF }, turn, flag }, phase), body); return judge(s); };
const cases = [ // what a climber would expect
  ['barn-door', 'f2', 'f1', 'square', 'side', 'reach'], ['barn-door', null, 'f1', 'square', 'side', 'swing'], ['barn-door', null, 'f1', 'square', 'back', 'ok'], ['barn-door', null, 'f1', 'square', 'inside', 'ok'], ['barn-door', 'f1', null, 'square', 'side', 'ok'], ['barn-door', 'f1', null, 'square', 'back', 'swing'],
  ['hip-turn', 'f1', 'f2', 'square', 'side', 'grip'], ['hip-turn', 'f1', 'f2', 'right', 'side', 'ok'], ['hip-turn', null, 'f2', 'right', 'side', 'ok']];
for (const [id, l, r, t, f, want] of cases) test(`${id}: left ${l ?? 'free'}, right ${r ?? 'free'}, ${t}, ${f} -> ${want}`, () => assert.equal(move(id, l, r, t, f).why, want));
for (const p of PROBLEMS.filter(p => p.climb || ['barn-door', 'hip-turn'].includes(p.id))) test(`${p.id}: every sensible starting position can be held`, () => { for (const [l, r] of [['f1', 'f2'], ['f2', 'f1'], [null, 'f1'], ['f1', null], [null, 'f2'], ['f2', null]].filter(([l, r]) => p.id !== 'barn-door' || l || r !== 'f2')) { const j = move(p.id, l, r, 'square', 'side', 'start'); assert.ok(j.short < 0.025 && j.swing < 0.02, `${l}/${r}: ${j.why}`); } });


test('standing only on the low foothold with the wrong leg free cannot be held, and names the arm that fails', () => { const j = move('barn-door', null, 'f2', 'left', 'side', 'start'); assert.equal(j.why, 'arm'); assert.match(j.limb, /^[LR]H$/); });
test('the position each problem opens in can be held', () => { for (const p of PROBLEMS) assert.ok(move(p.id, p.start.on.LF, p.start.on.RF, p.start.turn, p.start.flag, 'start').ok, p.id); });

test('the low left foothold cannot be stood on with only the right foot', () => assert.equal(move('barn-door', null, 'f2', 'square', 'side', 'start').ok, false));

test('traverses: the leading hand goes on, the other follows, and every step gets nearer the finish', () => { for (const p of PROBLEMS.filter(p => p.way)) { const on = { ...p.start.on }; let n = 0; while (on.LH !== 'top' && on.RH !== 'top') { const m = nextMove(p, on); assert.ok(m.to !== on.LH && m.to !== on.RH, p.id); on[m.limb] = m.to; assert.ok(++n < 40, p.id); } assert.equal(on[p.way === 'right' ? 'RH' : 'LH'], 'top'); assert.equal(n, 2 * p.holds.filter(h => h.type !== 'foot').length - 5); } });
