// Climbs a wall by itself: proof that it can be done, and a rough measure of how hard it is. node tools/climb.mjs <id> [v]
import { body } from '../test/helpers.mjs'; import { PROBLEMS, nextMove } from '../src/problems.js'; import { makeSetup, solve } from '../src/solve.js'; import { judge } from '../src/judge.js'; import { findBeta } from '../src/beta.js';
export async function climbIt(p, log = () => {}) {
  let st = { ...structuredClone(p.start), nudge: [0, 0, 0], move: nextMove(p, p.start.on) }; const attempt = (s, phase) => judge(solve(makeSetup(p, s, phase), body, { starts: 2, evals: 900 })), out = { moves: 0, steps: 0, loads: [], arms: [] }; if (!attempt(st, 'start').ok) return { ...out, stuck: 'start' };
  while (st.on.LH !== 'top' && st.on.RH !== 'top') {
    const first = nextMove(p, st.on), other = { ...first, limb: first.limb === 'LH' ? 'RH' : 'LH' }; let got = null, mv; for (const m of [first, other]) { got = await findBeta(p, { ...st, move: m }, attempt, 70); if (got) { mv = m; break; } }
    if (!got) { log('stuck', JSON.stringify(st.on), 'to', first.to, first.limb, attempt({ ...st, move: first }, 'reach').why); return { ...out, stuck: first.to }; }
    const j = attempt(got.state, 'reach'); out.moves++; out.steps += got.plan.length; const load = Math.max(...['LH', 'RH'].map(L => j.use[L]?.load ?? 0)); out.loads.push(load); out.arms.push(j.arm / 0.115); log(mv.limb, '->', mv.to, got.plan.map(c => `${c.k} ${c.L ?? ''} ${c.to}`).join(' + ') || 'straight', 'load', load.toFixed(2), 'arm', (j.arm / 0.115).toFixed(2));
    st = got.state; st.on[mv.limb] = mv.to; if (mv.to !== 'top') { st.move = nextMove(p, st.on); if (!attempt(st, 'start').ok) { log('cannot settle on', mv.to, attempt(st, 'start').why); return { ...out, stuck: 'settle ' + mv.to }; } }
  }
  return out;
}
if (process.argv[1].endsWith('climb.mjs')) { const p = PROBLEMS.find(q => q.id === process.argv[2]), t = Date.now(), r = await climbIt(p, process.argv[3] ? (...a) => console.log('  ', ...a) : undefined), avg = v => v.reduce((a, b) => a + b, 0) / v.length; console.log(p.id, p.grade, r.stuck ? 'STUCK at ' + r.stuck : 'TOPPED', `${r.moves} hand moves, ${r.steps} changes, load avg ${avg(r.loads).toFixed(2)} max ${Math.max(...r.loads).toFixed(2)}, arm avg ${avg(r.arms).toFixed(2)}`, ((Date.now() - t) / 1000).toFixed(0) + 's'); }
