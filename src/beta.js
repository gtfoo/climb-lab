// Works out beta: the smallest change of feet, hips or free leg that makes the chosen reach possible. Used for hints and for proving climbs can be climbed.
export function step(p, st, f) { const s = structuredClone(st); s.nudge = [0, 0, 0]; s.flagAt = null; f(s); return s; }
const foot = (p, L, id) => s => { const o = L === 'LF' ? 'RF' : 'LF'; if (s.on[o] === id) s.on[o] = null; s.on[L] = id; };
export function changes(p, st) { // single changes, most promising first
  const H = id => p.holds.find(h => h.id === id), to = H(st.move.to), low = Math.min(...['LH', 'RH'].map(L => H(st.on[L])?.v ?? 9)), want = to.v - 1.72, r = [];
  for (const L of ['LF', 'RF']) { const o = L === 'LF' ? 'RF' : 'LF', side = L === 'LF' ? -1 : 1; for (const h of p.holds) { if (h.type !== 'foot' || h.id === st.on[L] || h.id === st.on[o] || h.v > low - 0.45 || h.v < to.v - 2.15) continue; r.push({ k: L, to: h.id, f: foot(p, L, h.id), score: Math.abs(h.v - want) + (h.u * side < -0.05 ? 0.3 : 0) }); } }
  for (const t of ['square', 'left', 'right']) if (t !== st.turn) r.push({ k: 'turn', to: t, f: s => s.turn = t, score: 0.12 + (t === 'square' ? 0.2 : (t === 'left') === (st.move.limb === 'LH') ? 0 : 0.25) });
  if (st.on.LF && st.on.RF) for (const L of ['LF', 'RF']) for (const g of ['side', 'back', 'inside']) r.push({ k: 'off', L, to: g, f: s => { s.on[L] = null; s.flag = g; }, score: 0.35 + (g === 'inside' ? 0.1 : 0) });
  else for (const g of ['side', 'back', 'inside']) if (g !== st.flag) r.push({ k: 'flag', to: g, f: s => s.flag = g, score: 0.2 });
  return r.sort((a, b) => a.score - b.score);
}
// try(state, phase) -> verdict (may be async). Returns the list of changes, [] if it already goes, or null.
export async function findBeta(p, st, attempt, limit = 60) {
  let n = 0; const goes = async s => { n++; return (await attempt(s, 'reach')).ok; }, held = async s => (await attempt(s, 'start')).ok;
  if (await goes(st)) return { plan: [], state: step(p, st, () => {}) };
  const one = changes(p, st), ok = []; for (const c of one) { if (n >= limit) return null; const s = step(p, st, c.f); if (!(await held(s))) continue; ok.push([c, s]); if (await goes(s)) return { plan: [c], state: s }; }
  const two = []; for (const [c, s] of ok) for (const d of changes(p, s)) if (d.k !== c.k) two.push([c, d, s, c.score + d.score]);
  for (const [c, d, s] of two.sort((a, b) => a[3] - b[3])) { if (n >= limit) return null; const q = step(p, s, d.f); if (await goes(q) && await held(q)) return { plan: [c, d], state: q }; }
  return null;
}
