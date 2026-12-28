// Which pushes and pulls at the holds would keep this pose still?
// Every hold can only push back within a cone of directions (its shape plus friction). With three or four
// contacts many answers balance, so we take the one that asks least of the grips, hands costing more than feet.
import { add, sub, mul, mad, dot, cross, len, norm, perp, clamp } from './vec.js';

export function edges(axis, half, n = 6) { const a = perp(Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], axis), b = cross(axis, a), r = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI; r.push(norm(add(mul(axis, Math.cos(half)), mul(add(mul(a, Math.cos(t)), mul(b, Math.sin(t))), Math.sin(half))))); } r.push(axis); return r; }

// non-negative least squares on the normal equations (Lawson-Hanson, small and dense)
export function nnls(G, c, n, warm) {
  const x = new Float64Array(n), on = new Uint8Array(n), w = new Float64Array(n);
  const solveOn = () => {
    const id = []; for (let i = 0; i < n; i++) if (on[i]) id.push(i); const k = id.length, L = new Float64Array(k * k), z = new Float64Array(k);
    for (let i = 0; i < k; i++) { for (let j = 0; j <= i; j++) { let s = G[id[i] * n + id[j]]; for (let q = 0; q < j; q++) s -= L[i * k + q] * L[j * k + q]; L[i * k + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * k + j]; } let s = c[id[i]]; for (let q = 0; q < i; q++) s -= L[i * k + q] * z[q]; z[i] = s / L[i * k + i]; }
    for (let i = k - 1; i >= 0; i--) { let s = z[i]; for (let q = i + 1; q < k; q++) s -= L[q * k + i] * z[q]; z[i] = s / L[i * k + i]; }
    return [id, z];
  };
  if (warm) { // begin from the holds and directions that mattered last time; the answer is the same, it just arrives sooner
    on.set(warm);
    for (let k = 0; k < n; k++) { const [id, z] = solveOn(); let bad = false; for (let i = 0; i < id.length; i++) if (z[i] <= 0) { on[id[i]] = 0; bad = true; } if (!bad) { id.forEach((d, i) => x[d] = z[i]); break; } }
  }
  for (let it = 0; it < 3 * n; it++) {
    let best = 1e-9, bi = -1; for (let i = 0; i < n; i++) { let s = c[i]; for (let j = 0; j < n; j++) if (x[j]) s -= G[i * n + j] * x[j]; w[i] = s; if (!on[i] && s > best) { best = s; bi = i; } }
    if (bi < 0) break; on[bi] = 1;
    for (let k = 0; k < n; k++) {
      const [id, z] = solveOn(); let a = 1; for (let i = 0; i < id.length; i++) if (z[i] <= 0) a = Math.min(a, x[id[i]] / (x[id[i]] - z[i] || 1e-12));
      if (a >= 1) { x.fill(0); id.forEach((d, i) => x[d] = z[i]); break; }
      id.forEach((d, i) => { x[d] += a * (z[i] - x[d]); if (x[d] <= 1e-10) { x[d] = 0; on[d] = 0; } });
    }
  }
  if (warm) warm.set(on);
  return x;
}

const STIFF = 3000, LEVER = 2.5; // balance is enforced by a heavy penalty; LEVER puts metres on the scale of body weights
// contacts: [{ id, p, edges, cap, cost }]. Forces are in body weights and act on the climber.
const SHEAR = 2; // extra cost for loading a hold away from its best direction
export function balance(contacts, com, warm) {
  const E = []; contacts.forEach((c, ci) => c.edges.forEach(e => { const r = sub(c.p, com), t = cross(r, e); E.push({ ci, e, o: mad(e, c.axis, -dot(e, c.axis)), a: [e[0], e[1], e[2], t[0] * LEVER, t[1] * LEVER, t[2] * LEVER] }); }));
  const n = E.length, G = new Float64Array(n * n), c = new Float64Array(n);
  for (let i = 0; i < n; i++) { c[i] = STIFF * E[i].a[1]; for (let j = 0; j <= i; j++) { let s = 0; for (let k = 0; k < 6; k++) s += E[i].a[k] * E[j].a[k]; s *= STIFF; if (E[i].ci === E[j].ci) { const q = contacts[E[i].ci]; s += q.cost / (q.cap * q.cap) * (dot(E[i].e, E[j].e) + SHEAR * dot(E[i].o, E[j].o)); } if (i === j) s += 1e-6; G[i * n + j] = G[j * n + i] = s; } }
  const x = nnls(G, c, n, warm), F = contacts.map(() => [0, 0, 0]); E.forEach((e, i) => { if (x[i]) F[e.ci] = mad(F[e.ci], e.e, x[i]); });
  let f = [0, -1, 0], t = [0, 0, 0]; contacts.forEach((q, i) => { f = add(f, F[i]); t = add(t, cross(sub(q.p, com), F[i])); });
  let effort = 0; contacts.forEach((q, i) => effort += q.cost * dot(F[i], F[i]) / (q.cap * q.cap));
  return { F, net: f, turn: t, miss: Math.hypot(len(f), len(t) * LEVER), effort };
}
