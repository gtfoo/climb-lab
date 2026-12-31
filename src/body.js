// The climber as a jointed body. poseBody() turns a small list of numbers plus the holds into
// joint positions and bone rotations; the solver and both figures (skin and muscle) all use it,
// so what is drawn is what was calculated.
import { add, sub, mul, mad, dot, cross, len, norm, lerp, clamp, perp, qmul, qinv, qaxis, rot, slerp, frameTo, swing } from './vec.js';

export const LIMBS = ['LH', 'RH', 'LF', 'RF'];
// index of each pose number
export const P = { u: 0, v: 1, n: 2, yaw: 3, pitch: 4, roll: 5, twist: 6, side: 7, flex: 8, elL: 9, elR: 10, knL: 11, knR: 12, ftL: 13, ftR: 14, flU: 15, flV: 16, hdL: 17, hdR: 18, hpL: 19, hpR: 20 };
export const NP = 21;

export function wallFrame(deg) { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { U: [1, 0, 0], V: [0, c, s], N: [0, -s, c] }; }
export const onWall = (w, u, v, n = 0) => add(add(mul(w.U, u), mul(w.V, v)), mul(w.N, n));

// Lengths and offsets read from a rig's rest pose (facing +Z, left side at +X).
export function measure(j) {
  const m = { hips: lerp(j.thighL, j.thighR, 0.5), j };
  m.spine = j.spine.map((p, i) => sub(p, i ? j.spine[i - 1] : m.hips));
  const top = j.spine.at(-1); m.neck = sub(j.neck, top); m.head = sub(j.head, j.neck); m.top = 0.12;
  for (const s of ['L', 'R']) {
    const g = m[s] = {}; g.hip = sub(j['thigh' + s], m.hips); g.clav = sub(j['clav' + s], top); g.sh = sub(j['upper' + s], j['clav' + s]);
    g.ua = len(sub(j['fore' + s], j['upper' + s])); g.fa = len(sub(j['hand' + s], j['fore' + s]));
    g.th = len(sub(j['shin' + s], j['thigh' + s])); g.sk = len(sub(j['foot' + s], j['shin' + s]));
    const f = sub(j['toe' + s], j['foot' + s]); g.footH = -f[1]; g.footL = Math.hypot(f[0], f[2]); g.footDir = norm([f[0], 0, f[2]]);
    g.palm = len(sub(j['mid' + s], j['hand' + s]));
    const F = norm(sub(j['mid' + s], j['hand' + s])), k = sub(j['index' + s], j['pinky' + s]);
    g.finger = F; g.palmN = perp(mul(cross(F, k), s === 'L' ? 1 : -1), F);
    g.uaDir = norm(sub(j['fore' + s], j['upper' + s])); g.faDir = norm(sub(j['hand' + s], j['fore' + s]));
    g.thDir = norm(sub(j['shin' + s], j['thigh' + s])); g.skDir = norm(sub(j['foot' + s], j['shin' + s]));
    g.elHinge = perp(cross(g.uaDir, [0, 0, 1]), g.uaDir); g.knHinge = perp(cross(g.thDir, [0, 0, -1]), g.thDir);
  }
  return m;
}

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], FACE = qaxis(Y, Math.PI);
// two-bone limb: returns the middle joint, and how far the end is out of range
function limb(a, b, l1, l2, pole, sw, lock = 0.998) {
  let d = sub(b, a), D = len(d); const max = (l1 + l2) * lock, gap = Math.max(0, D - max), ax = norm(d); if (gap) D = max; const min = Math.abs(l1 - l2) + 0.06, squash = Math.max(0, min - D); if (squash) D = min;
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)), e1 = perp(pole, ax), e2 = cross(ax, e1);
  const m = add(mad(a, ax, x), mul(add(mul(e1, Math.cos(sw)), mul(e2, Math.sin(sw))), r));
  return { m, e: mad(a, ax, D), gap, squash, bend: Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1)) };
}

// set: { wall, LH:{p, f, grip}, RH, LF:{p}|{flag:'side'|'inside'|'back'}, RF }. p is a world point; f is the finger direction; n is where the palm faces (the wall, unless given).
export function poseBody(x, set, m) {
  const w = set.wall, o = { set, q: {}, gap: {}, bend: {} };
  const pel = o.pelvis = onWall(w, x[P.u], x[P.v], x[P.n]);
  // pitch leans the whole body with the wall, then yaw > 0 turns the right hip to the wall
  const Q = o.q.hips = qmul(qaxis(X, x[P.pitch]), qmul(qaxis(Y, x[P.yaw]), qmul(qaxis(Z, x[P.roll]), FACE)));
  const bend = qmul(qaxis(Y, x[P.twist]), qmul(qaxis(Z, x[P.side]), qaxis(X, x[P.flex]))), C = o.q.chest = qmul(Q, bend); o.trunk = [x[P.twist], x[P.side], x[P.flex]];
  o.q.spine = []; let p = pel; const n = m.spine.length; o.spine = [];
  for (let i = 0; i < n; i++) { p = add(p, rot(i ? o.q.spine[i - 1] : Q, m.spine[i])); o.spine.push(p); o.q.spine.push(slerp(Q, C, (i + 1) / n)); }
  const top = p; o.neck = add(top, rot(C, m.neck)); o.head = add(o.neck, rot(C, m.head));
  const up = rot(C, Y), fwd = rot(C, Z), pf = rot(Q, Z), pu = rot(Q, Y);
  for (const s of ['L', 'R']) {
    const g = m[s], sg = s === 'L' ? 1 : -1, out = rot(C, [sg, 0, 0]), H = set[s + 'H'];
    // arm: the grip point fixes the hand, the hand fixes the wrist
    const n = H.n ?? mul(w.N, -1), f = rot(qaxis(mul(n, -1), x[P['hd' + s]] ?? 0), norm(H.f)), wrist = o['wrist' + s] = add(mad(H.p, f, -(g.palm + 0.028)), mul(n, -(H.out ?? 0.030)));
    const cl = add(top, rot(C, g.clav)), sh0 = add(cl, rot(C, g.sh)), rise = clamp(dot(norm(sub(wrist, sh0)), up), 0, 1), push = clamp(dot(norm(sub(wrist, sh0)), fwd), 0, 1);
    const qc = o.q['clav' + s] = qmul(qaxis(rot(C, Z), sg * 0.42 * rise), qmul(qaxis(up, -sg * 0.22 * push), C)), sh = o['sh' + s] = add(cl, rot(qc, g.sh));
    const A = limb(sh, wrist, g.ua, g.fa, add(add(mul(up, -0.75), mul(out, 0.6)), mul(fwd, -0.35)), sg * x[P['el' + s]]);
    o['el' + s] = A.m; o['hand' + s] = A.e; o.gap[s + 'H'] = A.gap + A.squash; o.bend[s + 'H'] = A.bend;
    const ud = norm(sub(A.m, sh)), fd = norm(sub(A.e, A.m)), h = A.bend > 0.02 ? cross(ud, fd) : cross(ud, perp(up, ud));
    const qu = frameTo(g.uaDir, g.elHinge, ud, h), base = qmul(swing(rot(qc, g.uaDir), ud), qc);
    o.q['upper' + s] = [slerp(base, qu, 0.5), qu];
    const qf = qmul(swing(rot(qu, g.faDir), fd), qu), qh = o.q['hand' + s] = frameTo(g.finger, g.palmN, f, n), qh0 = qmul(swing(rot(qh, g.faDir), fd), qh);
    o.q['fore' + s] = [slerp(qf, qh0, 0.25), slerp(qf, qh0, 0.75)]; o['f' + s] = f;
    // leg: the toe fixes the foot, the foot fixes the ankle
    const F = set[s + 'F'], hip = o['hip' + s] = add(pel, rot(Q, g.hip)), other = s === 'L' ? 'R' : 'L';
    const tp = o['toe' + s] = F.p ?? onWall(w, x[P.u] + x[P.flU], x[P.v] + x[P.flV], 0.012);
    const free = F.free ?? (F.flag ? 1 : 0), crossed = F.crossed ?? (F.flag && F.flag !== 'side' ? 1 : 0);
    const t = x[P['ft' + s]], fn = norm(add(add(mul(w.N, -Math.cos(t)), mul(w.U, -Math.sin(t))), mul(w.V, 0.10 + 0.25 * free + (x[P['hp' + s]] ?? 0))));
    const fu = perp(w.V, fn), ank = add(mad(tp, fn, -g.footL * 0.94), mul(fu, g.footH - 0.012));
    const kp = add(add(mul(pf, 0.85), mul(rot(Q, [sg, 0, 0]), 0.55 - 0.45 * crossed)), mul(pu, 0.15));
    const B = limb(hip, ank, g.th, g.sk, kp, sg * x[P['kn' + s]]);
    o['kn' + s] = B.m; o['ank' + s] = B.e; o.gap[s + 'F'] = B.gap + B.squash; o.bend[s + 'F'] = B.bend;
    const td = norm(sub(B.m, hip)), sd = norm(sub(B.e, B.m)), kh = B.bend > 0.02 ? cross(td, sd) : cross(td, mul(kp, -1));
    const qt = frameTo(g.thDir, g.knHinge, td, kh); o.q['thigh' + s] = [slerp(qmul(swing(rot(Q, g.thDir), td), Q), qt, 0.5), qt];
    o.q['shin' + s] = qmul(swing(rot(qt, g.skDir), sd), qt); o.q['foot' + s] = frameTo(g.footDir, Y, fn, fu); o['fd' + s] = fn; o.other = other;
  }
  // the climber looks toward the hold being reached for
  const look = norm(sub(set.look ?? mad(o.head, w.N, -1), o.head)), local = rot(qinv(C), look), ya = clamp(Math.atan2(local[0], local[2]), -1.0, 1.0), pi = clamp(Math.asin(clamp(local[1], -1, 1)), -0.6, 0.75);
  o.q.head = qmul(C, qmul(qaxis(Y, ya * 0.85), qaxis(X, -pi * 0.85))); o.q.neck = slerp(C, o.q.head, 0.4); o.crown = add(o.head, rot(o.q.head, [0, 0.09, 0.03]));
  com(o); return o;
}

// Segment weights as a share of body weight, and where each one balances (de Leva 1996, adult men).
export const SEG = [];
function com(o) {
  const s = [[0.0694, o.crown], [0.1596, lerp(o.spine.at(-1), o.neck, 0.1)], [0.1633, o.spine[Math.floor(o.spine.length / 2)]], [0.1117, lerp(o.pelvis, o.spine[0], 0.5)]];
  for (const k of ['L', 'R']) s.push([0.0271, lerp(o['sh' + k], o['el' + k], 0.577), 'ua' + k], [0.0162, lerp(o['el' + k], o['hand' + k], 0.457), 'fa' + k], [0.0061, o['hand' + k], 'ha' + k], [0.1416, lerp(o['hip' + k], o['kn' + k], 0.41), 'th' + k], [0.0433, lerp(o['kn' + k], o['ank' + k], 0.446), 'sk' + k], [0.0137, lerp(o['ank' + k], o['toe' + k], 0.45), 'ft' + k]);
  let c = [0, 0, 0], t = 0; for (const [w, p] of s) { c = mad(c, p, w); t += w; }
  o.com = mul(c, 1 / t); o.segs = s; o.segTotal = t;
}

export const WRIST = { side: 30, flex: 65, twist: 85 }; // what an ordinary wrist and forearm can do, degrees either way
// How far each wrist is bent, in degrees: side to side, palm-ward or back, and the forearm's roll away from its rest pose.
export function wristAngles(o, m) {
  const r = {}, D = 180 / Math.PI; for (const s of ['L', 'R']) {
    const g = m[s], fd = norm(sub(o['hand' + s], o['el' + s])), qh = o.q['hand' + s], f = rot(qh, g.finger), n = rot(qh, g.palmN), side = cross(f, n);
    const qf = qmul(swing(rot(o.q['upper' + s][1], g.faDir), fd), o.q['upper' + s][1]), h0 = qmul(swing(rot(qh, g.faDir), fd), qh), d = qmul(h0, qinv(qf)), tw = 2 * Math.atan2(dot([d[0], d[1], d[2]], fd), d[3]);
    r[s] = { side: Math.atan2(dot(fd, side), dot(fd, f)) * D, flex: Math.asin(clamp(dot(fd, n), -1, 1)) * D, twist: (((tw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * D };
  } return r;
}

// The same for back, shoulders and hips, in degrees: an ordinary active adult, not a gymnast.
export const BODY = { twist: [-45, 45], side: [-32, 32], arch: [-25, 60], behind: [-91, 45], across: [-91, 52], fold: [-1, 130], open: [-45, 55], back: [-91, 28], high: [-999, -3], knot: [-999, 155], tip: [-999, 55] };
// [part, limb or null, angle]. behind: upper arm back past the line of the chest. across: over to the other side. fold: knee up toward the chest. open: thigh out sideways. back: thigh behind the hips. high: centimetres a foot is above its own hip, which nobody ordinary can stand up from. knot: how far the hip is folded and rolled at once, 100 being all of either; each limit holds alone, but a hip can't reach both together. tip: how far the whole trunk leans from pointing up the wall. No single joint notices a body turning upside down, and good positions stay under 55.
export function bodyAngles(o) {
  const D = 180 / Math.PI, as = v => Math.asin(clamp(v, -1, 1)) * D, r = [['twist', null, o.trunk[0] * D], ['side', null, o.trunk[1] * D], ['arch', null, o.trunk[2] * D], ['tip', null, Math.acos(clamp(dot(norm(sub(o.neck, o.pelvis)), o.set.wall.V), -1, 1)) * D]], qc = qinv(o.q.chest), qp = qinv(o.q.hips);
  for (const [s, g] of [['L', 1], ['R', -1]]) { const a = rot(qc, norm(sub(o['el' + s], o['sh' + s]))), t = rot(qp, norm(sub(o['kn' + s], o['hip' + s]))); r.push(['behind', s + 'H', as(-a[2])], ['across', s + 'H', as(-a[0] * g)], ['fold', s + 'F', Math.acos(clamp(-t[1], -1, 1)) * D], ['open', s + 'F', as(t[0] * g)], ['back', s + 'F', as(-t[2])]);
    const fold = r.at(-3)[2]; r.push(['high', s + 'F', 100 * (o['toe' + s][1] - o['hip' + s][1])]); if (o.legs) r.push(['knot', s + 'F', 100 * ((Math.max(0, fold - 90) / 40) ** 2 + (o.legs[s].hip / 65) ** 2)]); }
  return r;
}
export const over = ([k, , a]) => Math.max(BODY[k][0] - a, a - BODY[k][1]); // degrees past the limit, negative inside it
export const LEG = { ankle: [-55, 32], tilt: [-32, 32], twist: [-50, 50], hip: [-65, 65] }; // degrees: heel up to shin forward, sole rolled sideways, foot turned against the knee, thigh rolled in its socket
// How far each ankle, knee and hip is turned. ankle passes 90 when the shin hangs below the foot, which no ankle can do.
export function legAngles(o, m) {
  const r = {}, D = 180 / Math.PI, wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; for (const s of ['L', 'R']) {
    const g = m[s], sg = s === 'L' ? 1 : -1, qf = o.q['foot' + s], fn = rot(qf, g.footDir), fu = rot(qf, Y), fs = cross(fu, fn), sk = norm(sub(o['kn' + s], o['ank' + s]));
    const flat = perp(fn, sk), rest = perp(rot(o.q['shin' + s], g.footDir), sk), td = norm(sub(o['kn' + s], o['hip' + s])), q0 = qmul(swing(rot(o.q.hips, g.thDir), td), o.q.hips), h0 = perp(rot(q0, g.knHinge), td), h1 = perp(rot(o.q['thigh' + s][1], g.knHinge), td);
    r[s] = { ankle: Math.atan2(dot(sk, fn), dot(sk, fu)) * D, tilt: Math.asin(clamp(dot(sk, fs), -1, 1)) * D * sg, twist: wrap(Math.atan2(dot(cross(rest, flat), sk), dot(rest, flat))) * D * sg, hip: wrap(Math.atan2(dot(cross(h0, h1), td), dot(h0, h1))) * D * sg };
  } return r;
}

// For drawing only. A limb that is still short of a hold the physics says it has is drawn that much longer, so no hand or foot stops in mid-air. A reach that really is too short still looks short. real: the pose the physics worked out.
function stretch(x, set, m, o, real) {
  const grow = {}; for (const L of LIMBS) { const [a, b] = L[1] === 'H' ? ['ua', 'fa'] : ['th', 'sk'], extra = o.gap[L] - Math.max(0, real.gap[L] - 0.025); if (extra > 0.0005 && o.bend[L] < 0.5) grow[L] = 1 + extra / ((m[L[0]][a] + m[L[0]][b]) * 0.998); }
  if (!Object.keys(grow).length) return o; const g = { ...m, L: { ...m.L }, R: { ...m.R } }; for (const [L, k] of Object.entries(grow)) for (const n of L[1] === 'H' ? ['ua', 'fa'] : ['th', 'sk']) g[L[0]][n] *= k;
  const r = poseBody(x, set, g); r.grow = grow; return r;
}
// The other figures have slightly different limb lengths: ease their hips over until every hand and foot still arrives.
export function fit(x, set, phys, other, real) { const m = other ?? phys, up = ['LH', 'RH'].filter(L => set[L].lift); if (up.length) set = { ...set, ...Object.fromEntries(up.map(L => [L, { ...set[L], out: (set[L].out ?? 0.03) + set[L].lift }])) }; let q = [...x], o = other || up.length ? poseBody(q, set, m) : real; if (other) for (let i = 0; i < 12; i++) { let mv = [0, 0, 0], any = 0; for (const [L, a, b] of [['LH', 'shL', 'wristL'], ['RH', 'shR', 'wristR'], ['LF', 'hipL', 'toeL'], ['RF', 'hipR', 'toeR']]) if (o.gap[L] > 0.002) { mv = add(mv, mul(norm(sub(o[b], o[a])), o.gap[L] * 0.7)); any = 1; } if (!any) break; const w = set.wall; q[0] += dot(mv, w.U); q[1] += dot(mv, w.V); q[2] += dot(mv, w.N); o = poseBody(q, set, m); } return stretch(q, set, m, o, real); }
