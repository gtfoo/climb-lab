// Works out beta: the smallest change of feet, hips or free leg that makes the chosen reach possible. Used for hints and for proving climbs can be climbed.
import { nextMoves } from './problems.js';
import { changed, cost, paced, tankFor } from './strength.js';
import { aim, caught } from './dyno.js';
export function step(p, st, f) { const s = structuredClone(st); s.nudge = [0, 0, 0]; s.flagAt = null; f(s); return s; }
const foot = (p, L, id) => s => { const o = L === 'LF' ? 'RF' : 'LF'; if (s.on[o] === id) s.on[o] = null; s.on[L] = id; };
export function changes(p, st) { // single changes, most promising first
  const H = id => p.holds.find(h => h.id === id), to = H(st.move.to), low = Math.min(...['LH', 'RH'].map(L => H(st.on[L])?.v ?? 9)), want = to.v - (p.way ? 1.25 : 1.72), mid = p.way ? (['LH', 'RH'].reduce((s, L) => s + (H(st.on[L])?.u ?? to.u), 0) / 2 + to.u) / 2 : 0, r = []; // mid: the line the feet belong either side of
  for (const L of ['LF', 'RF']) { const o = L === 'LF' ? 'RF' : 'LF', side = L === 'LF' ? -1 : 1; for (const h of p.holds) { if (h.type !== 'foot' && !(p.mine && h.id !== st.on.LH && h.id !== st.on.RH && h.id !== st.move.to) /* on people's own walls any hold will do for a foot */ || h.id === st.on[L] || h.id === st.on[o] || h.v > low - 0.45 || h.v < to.v - 2.15 || h.up < 0.1 /* too steep a face to stand on */ || p.way && Math.abs(h.u - mid) > 0.9) continue; r.push({ k: L, to: h.id, f: foot(p, L, h.id), score: Math.abs(h.v - want) + (p.way ? Math.abs(h.u - mid - side * 0.22) : (h.u * side < -0.05 ? 0.3 : 0)) }); } }
  for (const t of ['square', 'left', 'right']) if (t !== st.turn) r.push({ k: 'turn', to: t, f: s => s.turn = t, score: 0.12 + (t === 'square' ? 0.2 : (t === 'left') === (st.move.limb === 'LH') ? 0 : 0.25) });
  if (st.on.LF && st.on.RF) for (const L of ['LF', 'RF']) for (const g of ['side', 'back', 'inside']) r.push({ k: 'off', L, to: g, f: s => { s.on[L] = null; s.flag = g; }, score: 0.35 + (g === 'inside' ? 0.1 : 0) });
  else for (const g of ['side', 'back', 'inside']) if (g !== st.flag) r.push({ k: 'flag', to: g, f: s => s.flag = g, score: 0.2 });
  return r.sort((a, b) => a.score - b.score);
}
// After the last reach the other hand joins in on the top hold. Positions to try for that, best first: the feet as they are, then one change.
export const bothOnTop = (p, st) => { const s = step(p, { ...st, move: { ...st.move, to: 'top' } }, s => { s.on.LH = s.on.RH = 'top'; }); return [s, ...changes(p, s).slice(0, 14).map(c => step(p, s, c.f))]; };
// try(state, phase) -> verdict (may be async). Returns the list of changes, [] if it already goes, or null.
export async function findBeta(p, st, attempt, limit = 60) {
  let n = 0; const goes = async (s, plan) => { n++; return (await attempt(s, 'reach', plan)).ok; }, held = async (s, plan) => (await attempt(s, 'start', plan)).ok;
  if (await goes(st, [])) return { plan: [], state: step(p, st, () => {}) };
  const one = changes(p, st), ok = []; for (const c of one) { if (n >= limit) return null; const s = step(p, st, c.f); if (!(await held(s, [c]))) continue; ok.push([c, s]); if (await goes(s, [c])) return { plan: [c], state: s }; }
  const two = []; for (const [c, s] of ok) for (const d of changes(p, s)) if (d.k !== c.k) two.push([c, d, s, c.score + d.score]);
  for (const [c, d, s] of two.sort((a, b) => a[3] - b[3])) { if (n >= limit) return null; const q = step(p, s, d.f); if (await goes(q, [c, d]) && await held(q, [c, d])) return { plan: [c, d], state: q }; }
  return null;
}
// A hold marked dyno is jumped for, with both hands. Finds where to stand, how low to sink and which way to spring: { plan, state, jump }, or null.
export const SINK = [0.1, 0.2, 0.3, 0.4];
export async function findJump(p, st, attempt, limit = 24) {
  const H = id => p.holds.find(h => h.id === id), to = H(st.move.to), low_ = Math.min(H(st.on.LH).v, H(st.on.RH).v), mid = (H(st.on.LH).u + H(st.on.RH).u) / 2, f = p.holds.filter(h => h.type === 'foot' && h.v < low_ - 0.6 && h.v > to.v - 2.6 && Math.abs(h.u - mid) < 0.9), base = step(p, st, s => { s.flag = 'side'; s.turn = 'square'; }), pairs = []; let n = 0, best = null;
  const ok = async s => { n++; const v = await attempt(s, 'start'); return v.ok && v; }, put = (...c) => step(p, base, s => { for (const [L, id] of c) foot(p, L, id)(s); });
  for (const a of f) for (const b of f) if (a !== b && a.u < b.u + 0.05) { const plan = [['LF', a.id], ['RF', b.id]].filter(([L, id]) => st.on[L] !== id); pairs.push([0.25 * plan.length + Math.abs(a.v + b.v - 2 * (to.v - 2.25)) + Math.abs((a.u + b.u) / 2 - mid) / 2 + Math.abs(a.v - b.v) / 2, plan]); } // feet about as high as a full push needs, under you and level
  for (const [, plan] of pairs.sort((a, b) => a[0] - b[0])) {
    if (n >= limit) break; let order = plan; const s = put(...plan), rest = await ok(s); if (!rest) continue; if (plan.length === 2 && !(st.on.RF !== plan[0][1] && await ok(put(plan[0])))) { order = [plan[1], plan[0]]; if (st.on.LF === plan[1][1] || !await ok(put(plan[1]))) continue; } // each foot has to hold on its way there too
    let low = rest.com[1]; for (const d of SINK) { const v = await attempt({ ...s, home: rest.home, nudge: [0, -d, 0] }, 'start'); if (!v.ok) break; low = Math.min(low, v.com[1]); }
    const jump = aim({ com: rest.com, depth: rest.com[1] - low, feet: (H(s.on.LF).v + H(s.on.RF).v) / 2, target: to, angle: p.angle }); if (jump && (!best || jump.use < best.jump.use)) best = { plan: order.map(([k, id]) => ({ k, to: id })), state: s, jump, rest, low }; if (best && best.jump.use < 0.9) break;
  }
  return best;
}
// Your feet cut loose as you catch it. These are the ways to get them back on with both hands on the hold, best first.
export function landings(p, st, to) {
  const t = p.holds.find(h => h.id === to), f = p.holds.filter(h => h.type === 'foot' && h.v < t.v - 0.6 && h.v > t.v - 2.1 && Math.abs(h.u - t.u) < 0.9), off = (h, k) => Math.abs(h.v - (t.v - 1.5)) + Math.abs(h.u - t.u - k * 0.2), r = [], put = (LF, RF, flag = 'side') => step(p, st, s => { s.on = { LH: to, RH: to, LF, RF }; s.turn = 'square'; s.flag = flag; s.toes = {}; s.free = {}; });
  for (const a of f) for (const b of f) if (a !== b && a.u < b.u + 0.05) r.push([off(a, -1) + off(b, 1), put(a.id, b.id)]); for (const a of f) r.push([off(a, -1) + 0.9, put(a.id, null)], [off(a, 1) + 0.9, put(null, a.id)]);
  return r.sort((a, b) => a[0] - b[0]).slice(0, 14).map(a => a[1]);
}
// Climbs a whole wall by itself, one reach at a time. onStep(moves so far, total) may return false to stop.
export async function climbWall(p, attempt_, { onStep = () => {}, onTry = () => {}, onMove = () => {}, log = () => {} } = {}) {
  const rest = new Map(), key = s => JSON.stringify([s.on.LH, s.on.RH, s.on.LF, s.on.RF, s.turn, s.flag]), attempt = async (s, phase) => { const v = await attempt_(s, phase); if (phase === 'start') rest.set(key(s), v); return v; }; // what each held position costs a second
  let tries, slips; const watch = async (s, phase, plan) => { let v = await attempt(s, phase); tries.total++;
    if (v.ok && phase === 'reach' && s.move.to !== 'top') { const on = { ...s.on, [s.move.limb]: s.move.to }, then = await attempt({ ...s, on, nudge: [0, 0, 0], move: nextMoves(p, on)[0] }, 'start'); if (!then.ok) { slips++; v = then; } } // touching a hold isn't enough: it has to be kept, or other footwork is tried
    if (!v.ok) { tries.why[v.why] = (tries.why[v.why] ?? 0) + 1; if (v.why === 'reach' && phase === 'reach') tries.near = Math.min(tries.near ?? 9, v.short); } onTry(s.move, plan, v, phase, tries); return v; };
  let st = { ...structuredClone(p.start), nudge: [0, 0, 0], move: nextMoves(p, p.start.on)[0] }; const out = { moves: 0, steps: 0, loads: [], arms: [], used: 0, burnt: [0, 0] }, first_ = await attempt(st, 'start'); if (!first_.ok) return { ...out, stuck: 'start', why: first_ };
  while (st.on.LH !== 'top' && st.on.RH !== 'top') {
    if (await onStep(out.moves, st) === false) return { ...out, stopped: true };
    const far = nextMoves(p, st.on)[0]; if (p.holds.find(h => h.id === far.to)?.dyno) {
      const g = await findJump(p, { ...st, move: far }, attempt); if (!g) { log('no jump to', far.to, 'from', JSON.stringify(st.on)); return { ...out, stuck: far.to, jump: true }; } let land = null; if (far.to !== 'top') { for (const s of landings(p, g.state, far.to)) { s.move = nextMoves(p, s.on)[0]; if ((await attempt(s, 'start')).ok) { land = s; break; } } if (!land) { log('no way to get the feet back on at', far.to); return { ...out, stuck: far.to, settle: true, jump: true }; } }
      const c = caught(g.jump), n = changed(st, g.state); out.used += cost(g.rest.strain, c.L + c.R, n); paced(g.rest.strains, c, n).forEach((b, i) => out.burnt[i] += b); out.moves++; out.steps += g.plan.length; out.loads.push(g.jump.use); out.arms.push(0); (out.jumps ??= []).push({ to: far.to, at: out.moves, from: g.state, low: g.low, flick: g.jump.flick, use: g.jump.use, land }); onMove({ ...far, jump: true }, g.plan, g.jump, { total: 0, why: {} }, structuredClone(g.state)); log('JUMP ->', far.to, g.plan.map(c => `${c.k} ${c.to}`).join(' + ') || 'straight', 'load', g.jump.use.toFixed(2), 'speed', g.jump.speed.toFixed(2), 'flick', g.jump.flick.map(v => v.toFixed(2)).join(), 'land', land ? `${land.on.LF}/${land.on.RF}` : 'finish');
      if (!land) return { ...out, tank: tankFor(out.burnt) }; st = land; continue;
    }
    const [first, other] = nextMoves(p, st.on); tries = { total: 0, why: {} }; slips = 0; let got = null, mv; for (const m of [first, other]) { got = await findBeta(p, { ...st, move: m }, watch, 70); if (got) { mv = m; break; } }
    if (!got) { log('stuck', JSON.stringify(st.on), 'to', first.to, first.limb, (await attempt({ ...st, move: first }, 'reach')).why); return { ...out, stuck: first.to, tries, ...(slips ? { settle: true } : {}) }; }
    const j = await attempt(got.state, 'reach'); if (!rest.has(key(got.state))) await attempt(got.state, 'start'); const r0 = rest.get(key(got.state)), n = changed(st, got.state); out.used += cost(r0.strain, j.strain, n); paced(r0.strains, j.strains, n).forEach((b, i) => out.burnt[i] += b); out.moves++; out.steps += got.plan.length; const load = Math.max(...['LH', 'RH'].map(L => j.use[L]?.load ?? 0)); out.loads.push(load); onMove(mv, got.plan, j, tries, structuredClone(got.state)); out.arms.push(j.arm / 0.115); log(mv.limb, '->', mv.to, got.plan.map(c => `${c.k} ${c.L ?? ''} ${c.to}`).join(' + ') || 'straight', 'load', load.toFixed(2), 'arm', (j.arm / 0.115).toFixed(2));
    st = got.state; st.on[mv.limb] = mv.to; if (mv.to !== 'top') { st.move = nextMoves(p, st.on)[0]; const s = await attempt(st, 'start'); if (!s.ok) { log('cannot settle on', mv.to, s.why); return { ...out, stuck: mv.to, settle: true, tries }; } }
  }
  return { ...out, tank: tankFor(out.burnt) };
}
