// Finds the pose a climber would settle into: holds and technique fixed, everything else free.
import { add, sub, mul, mad, dot, cross, len, norm, clamp, rot, qinv, lerp } from './vec.js';
import { poseBody, wristAngles, WRIST, legAngles, LEG, bodyAngles, over, onWall, wallFrame, P, NP, LIMBS } from './body.js';
import { balance, edges } from './forces.js';
import { surface, depth, lay } from './volumes.js';

const deg = Math.PI / 180, sq2 = v => 40 * v * v;
// Pull directions are in wall terms [right, up, out]: the way the hold pushes back on the climber.
export const HOLDS = {
  jug:      { name: 'Jug',      axis: [0, 0.75, -0.65], half: 62, cap: 1.3, grip: 'jug' },
  crimp:    { name: 'Crimp',    axis: [0, 0.90, -0.42], half: 40, cap: 0.65, grip: 'crimp' },
  sideR:    { name: 'Sidepull', axis: [0.80, 0.38, -0.46], half: 42, cap: 0.80, grip: 'crimp' },  // good edge faces right: pull it left
  sideL:    { name: 'Sidepull', axis: [-0.80, 0.38, -0.46], half: 42, cap: 0.80, grip: 'crimp' },
  sloper:   { name: 'Sloper',   axis: [0, 0.72, 0.30], half: 36, cap: 0.7, grip: 'round' },
  pinch:    { name: 'Pinch',    axis: [0, 0.88, -0.32], half: 44, cap: 0.62, grip: 'pinch', across: 0.75 },      // held by squeezing, so it works a little in every direction and never very well
  pocket:   { name: 'Pocket',   axis: [0, 0.78, -0.62], half: 50, cap: 0.55, grip: 'pocket' },                  // deep, but only two fingers fit
  under:    { name: 'Undercling', axis: [0, -0.74, -0.67], half: 44, cap: 0.95, grip: 'under' },                 // pulled up and out, against your own feet
  face:     { name: 'Volume face', axis: [0, 0, 1], half: 34, cap: 0.8, grip: 'sloper' },                       // only friction: a palm pressed on it
  rail:     { name: 'Rail',     axis: [0, 0.88, -0.45], half: 44, cap: 0.85, grip: 'crimp' },                   // a long edge: each hand has its own half
  ball:     { name: 'Ball',     axis: [0, 0.85, -0.35], half: 42, cap: 0.62, grip: 'sloper' },                  // the same all round: held on whichever side is away from you
  mono:     { name: 'One-finger pocket', axis: [0, 0.78, -0.62], half: 50, cap: 0.33, grip: 'mono' },
  foot:     { name: 'Foothold', axis: [0, 0.92, 0.25], half: 50, cap: 1.6, grip: 'crimp' },
};
// Where the hold's body sits around the point the fingers hold, so hands meet its edge and not its middle: [right, up]. out: how far the knuckles stand off that point.
const SIT = { jug: { at: [0, -0.083], out: 0.055 }, crimp: { at: [0, -0.023], out: 0.045 }, sideR: { at: [-0.030, -0.017], out: 0.045 }, sideL: { at: [0.030, -0.017], out: 0.045 }, sloper: { at: [0, -0.06], out: 0.06 }, pinch: { at: [0.0, -0.03], out: 0.056 }, pocket: { at: [0, -0.02], out: 0.05 }, under: { at: [0, 0.052], out: 0.034 }, rail: { at: [0, -0.024], out: 0.045 }, ball: { at: [0, 0], out: 0.055 }, mono: { at: [0, -0.02], out: 0.05 }, foot: { at: [0, 0], out: 0.055 }, face: { at: [0, 0], out: 0.03 }, volume: { at: [0, 0], out: 0 }, wedge: { at: [0, 0], out: 0 }, box: { at: [0, 0], out: 0 } };
const FEET = { 0.8: { k: 0.68, cap: 0.55, half: 38 }, 1.25: { k: 1.55, cap: 1.6, half: 58 } }; // a chip for the edge of a toe, and a big ledge
export const bulk = h => h.type === 'foot' ? FEET[h.size]?.k ?? 1 : Math.sqrt(h.size ?? 1); // how much bigger or smaller a hold looks for its strength
const wrap = a => a - 360 * Math.round(a / 360), spin = (t, [u, v, ...n]) => { const c = Math.cos(t * deg), s = Math.sin(t * deg); return t ? [u * c + v * s, v * c - u * s, ...n] : [u, v, ...n]; };
export const tiltOf = h => { const t = h.tilt ?? 0; return h.type === 'pinch' && Math.abs(t) > 90 ? wrap(t - 180) : t; }; // degrees a hold is turned on the wall: positive turns its good edge to face right. A pinch is the same either way up
export const turned = (h, a) => spin(tiltOf(h), a);
export const facing = h => wrap(({ under: 180, sideR: 65, sideL: -65 }[h.type] ?? 0) + tiltOf(h)); // which way the good edge looks: 0 is up, 90 is right
const palmUp = h => h.type === 'under' ? Math.abs(tiltOf(h)) <= 90 : Math.abs(tiltOf(h)) > 90 && Math.abs(facing(h)) > 110; // turned far enough over, an edge is held from below
const toward = (h, on) => { const l = on.filter(q => q && q.id !== h.id), n = l.length || 1, u = l.length ? l.reduce((a, q) => a + q.u, 0) / n : h.u, v = l.length ? l.reduce((a, q) => a + q.v, 0) / n : h.v - 1; return Math.atan2(h.u - u, h.v - v) / deg; }; // the side of a ball that is away from the other holds in use
export const away = (h, u, v) => { const [x, y] = spin(-tiltOf(h), [u - h.u, v - h.v]); return Math.hypot(h.type === 'rail' ? Math.max(0, Math.abs(x) - 0.19 * bulk(h)) : x, y); }; // metres from a hold. A rail is long, so any part of it counts
export const sit = h => turned(h, SIT[h.type].at.map(v => v * bulk(h)));
const TALL = { jug: 0.124, sloper: 0.18, crimp: 0.056, sideR: 0.15, sideL: 0.15, pinch: 0.176, pocket: 0.124, under: 0.1, rail: 0.064, ball: 0.15, mono: 0.112, foot: 0.068 };
const WIDE = { jug: 0.196, sloper: 0.22, crimp: 0.124, foot: 0.104, sideR: 0.072, sideL: 0.072, pinch: 0.064, pocket: 0.12, under: 0.16, rail: 0.5, ball: 0.155, mono: 0.09, face: 0.3 }; // metres across
export const fitsTwo = h => h.type === 'rail' || WIDE[h.type] * bulk(h) >= 0.17 && (Math.abs(tiltOf(h)) <= 40 || Math.abs(tiltOf(h)) >= 140); // two hands side by side
const CHIP = { axis: [0, 0.92, -0.30], half: 36, cap: 0.4, grip: 'crimp' }; // a foothold used as a hand hold: tiny, but you can pinch some weight on it
const FOOT = { axis: [0, 0.92, 0.22], half: 50, cap: 1.6 }, FACE = { axis: [0, 0, 1], half: 42, cap: 1.6 } /* rubber on a gritty volume */, SMEAR = { axis: [0, 0, 1], half: 34, cap: 0.35 };
// Fingers follow a tilted edge round until the forearm would have to go flat; past that the hand stays there and the hold is simply worse.
const fingers = (h, a) => { if (h.type === 'under') a = [0, -1, 0]; else if (!tiltOf(h)) return a; const [u, v] = turned(h, a), t = clamp(Math.atan2(u, v), -65 * deg, 65 * deg); return [Math.sin(t), Math.cos(t), 0]; };
// A foot stands on whatever part of a tilted hold is uppermost, and that part slopes.
const ledge = h => { const t = tiltOf(h) * deg, [a, b] = sit(h), k = bulk(h) / 2; return [h.u + a, h.v + b + k * (WIDE[h.type] * Math.abs(Math.sin(t)) + TALL[h.type] * Math.abs(Math.cos(t))) * 0.8 + 0.01]; };
const slope = (h, a) => { const t = tiltOf(h); return t ? spin((t - 90 * Math.round(t / 90)) * 0.6, a) : a; };
const dir = (w, a) => norm(onWall(w, a[0], a[1], a[2])), out_ = (w, p, s) => s.d ? add(p, mul(w.N, s.d)) : p;

// A sidepull's good edge is hooked from the far side. With your body on the edge side, as when the left hand takes one that faces right, there is nothing to hook: you squeeze it like a pinch.
const squeezed = (h, L) => (h.type === 'sideR' || h.type === 'sideL') && Math.sin(facing(h) * deg) * (L === 'LH' ? 1 : -1) > 0.5;
export function makeSetup(problem, state, phase) { // phase 'start' | 'reach'
  const mv = state.move ?? problem.move, w = wallFrame(problem.angle), H = id => problem.holds.find(h => h.id === id), set = { wall: w, phase, move: mv, toes: state.toes ?? {}, flagAt: state.flagAt, contacts: [], turn: state.turn, nudge: state.nudge, home: state.home, arms: state.arms, volumes: problem.volumes?.length ? problem.volumes : null };
  const hid = L => phase === 'reach' && mv.limb === L ? mv.to : state.on[L], match = !!hid('LH') && hid('LH') === hid('RH') && fitsTwo(H(hid('LH'))) && !state.drag?.limb.endsWith('H'); // both hands on one hold: side by side, sharing what it can take
  for (const L of LIMBS) {
    const hand = L[1] === 'H', moving = phase === 'reach' && mv.limb === L, h_ = H(moving ? mv.to : state.on[L]), h = hand && h_?.type === 'ball' ? { ...h_, tilt: toward(h_, LIMBS.filter(k => k !== L).map(k => H(state.on[k]))) } : h_, drag = state.drag?.limb === L ? state.drag : null, seat = surface(set.volumes, ...(drag ? drag.at : h ? [h.u, h.v] : [9, 9])), on = a => lay(seat.n, a); // the ground this hold stands on: the wall, or the face of a volume
    if (drag || (hand && !h)) { // in the air: it has somewhere to be, but nothing to hold
      const [u, v] = drag ? drag.at : state.free?.[L] ?? [L === 'LH' ? -0.3 : 0.3, Math.max(1.5, (H(state.on[L === 'LH' ? 'RH' : 'LH'])?.v ?? 1.7) - 0.2)]; set[L] = hand ? { p: onWall(w, u, v, 0.05 + seat.d), f: w.V, grip: 'rest' } : { p: onWall(w, u, v, 0.03 + seat.d), free: 1, crossed: 0 };
    } else if (hand) {
      const T = h.type === 'foot' ? CHIP : HOLDS[h.type], ax = turned(h, T.axis), rail = h.type === 'rail', side = turned(h, [(rail ? 0.1 * bulk(h) : match ? 0.048 : 0) * (L === 'LH' ? -1 : 1) * (Math.abs(tiltOf(h)) > 90 ? -1 : 1), h.type === 'ball' ? 0.045 * bulk(h) : 0]), under = palmUp(h), over_ = wrap(facing(h) - 180); let p = add(onWall(w, h.u, h.v, seat.d), onWall(w, ...on([side[0], side[1] + (h.type === 'foot' ? 0.029 : 0), h.type === 'jug' ? 0.045 : 0.03]))), f = under ? dir(w, on(spin(over_, [0, 0.42, -0.9]))) : dir(w, on(fingers(h, [T.across ? T.across * (L === 'LH' ? -1 : 1) : T.axis[0] * 0.85, Math.max(T.axis[1], 0.35), 0.0]))); // a pinch goes between fingers and thumb, so the hand turns outward
      if (squeezed(h, L)) { const [a, b] = sit(h); p = add(onWall(w, h.u, h.v, seat.d), onWall(w, ...on([a, b + 0.03 * bulk(h), 0.03]))); f = dir(w, on([HOLDS.pinch.across * (L === 'LH' ? -1 : 1), HOLDS.pinch.axis[1], 0])); }
      set[L] = { p, f, n: under ? dir(w, on(spin(over_, [0, 0.9, 0.42]))) : dir(w, on([0, 0, -1])), /* which way the palm faces */ grip: squeezed(h, L) ? 'pinch' : ['pocket', 'mono'].includes(T.grip) ? T.grip : under ? 'under' : h.type === 'under' ? 'jug' : T.grip, out: SIT[squeezed(h, L) ? 'pinch' : under ? 'under' : h.type].out, lift: h.type === 'sloper' ? 0.076 * bulk(h) - 0.06 : 0, /* drawn further out, so the hand lies on a big round hold and not in it */ hold: h.id }; if (!moving) set.contacts.push({ id: L, p, edges: edges(dir(w, on(ax)), T.half * deg), axis: dir(w, on(ax)), half: T.half * deg, cap: T.cap * (h.size ?? 1) * (under && h.type !== 'under' ? 0.75 : 1) /* pulling up is weaker than hanging */ * (match && !rail && phase === 'start' ? 0.6 : 1), cost: 1 });
    } else if (h) {
      const face = h.type === 'face', K = face ? FACE : h.type === 'foot' ? { ...FOOT, ...FEET[h.size] } : FOOT, p = face ? add(onWall(w, h.u, h.v, seat.d), mul(dir(w, seat.n), 0.03)) : out_(w, tiltOf(h) ? onWall(w, ...ledge(h), 0.035) : onWall(w, h.u, h.v + (h.type === 'foot' ? 0.028 * bulk(h) : h.type === 'jug' ? -0.01 : h.type === 'under' ? 0.095 : h.type === 'ball' ? 0.075 * bulk(h) : 0.02), 0.035), seat), ax = face ? seat.n : on(slope(h, FOOT.axis)); set[L] = { p, hold: h.id };
      set.contacts.push({ id: L, p, edges: edges(dir(w, ax), K.half * deg), axis: dir(w, ax), half: K.half * deg, cap: K.cap, cost: 0.12 });
    } else { if (set.flag) set[L] = { p: onWall(w, 0.2, 0.3, 0.2), free: 1, crossed: 0 }; else { set[L] = { flag: state.flag }; set.flag = L; } }
  }
  if (set.flag) { const c = { id: set.flag, smear: true, edges: edges(w.N, SMEAR.half * deg), axis: w.N, half: SMEAR.half * deg, cap: SMEAR.cap, cost: 0.5 }; set.contacts.push(c); set.smear = c; }
  const t = H(mv.to), d = set.drag = state.drag; set.look = d && d.limb[1] === 'H' ? onWall(w, ...d.at, 0.02) : onWall(w, t.u, t.v, 0.02);
  return set;
}

const hinge = (x, a) => { const d = a - x; return d > 0 ? d * d : 0; }; // cost for x falling below a
function segDist(p, q, r, t) { // shortest distance between two line segments, worked out exactly (Ericson 2005, 5.1.9)
  const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = t[0] - r[0], by = t[1] - r[1], bz = t[2] - r[2], cx = p[0] - r[0], cy = p[1] - r[1], cz = p[2] - r[2];
  const a = ax * ax + ay * ay + az * az || 1e-12, e = bx * bx + by * by + bz * bz || 1e-12, f = bx * cx + by * cy + bz * cz, c = ax * cx + ay * cy + az * cz, b = ax * bx + ay * by + az * bz, D = a * e - b * b;
  let u = D > 1e-12 ? clamp((b * f - c * e) / D, 0, 1) : 0, v = (b * u + f) / e; if (v < 0) { v = 0; u = clamp(-c / a, 0, 1); } else if (v > 1) { v = 1; u = clamp((b - c) / a, 0, 1); }
  return Math.hypot(cx + ax * u - bx * v, cy + ay * u - by * v, cz + az * u - bz * v);
}

// Parts that could pass through each other: [limb to blame, what it hits, metres apart, metres needed]. Each part is a line with the thickness of the flesh round it.
// How far an arm is wrapped behind the neck: behind it and in past the shoulder at the same time, at any point below the top of the head. No shoulder goes there. Reaching up past the ear, or across in front of the face, is fine.
function wrapped(o, s) {
  const inv = qinv(o.q.chest), side = s === 'L' ? 1 : -1, el = o['el' + s], ha = o['hand' + s]; let most = 0;
  for (const p of [lerp(o['sh' + s], el, 0.6), lerp(o['sh' + s], el, 0.8), el, lerp(el, ha, 0.25), lerp(el, ha, 0.5), lerp(el, ha, 0.75), ha]) { const [x, y, z] = rot(inv, sub(p, o.neck)); if (y < 0.24) most = Math.max(most, Math.min(0.11 - side * x, 0.02 - z)); } return most;
}
export function clashes(o) {
  const chest = o.spine.at(-1), r = []; for (const s of ['L', 'R']) {
    const k = s === 'L' ? 'R' : 'L', el = o['el' + s], ha = o['hand' + s];
    r.push([s + 'H', 'body', segDist(lerp(el, ha, 0.15), ha, o.pelvis, chest), 0.165], [s + 'H', 'thigh', segDist(el, ha, o['hip' + s], o['kn' + s]), 0.11], [s + 'H', 'thigh', segDist(el, ha, o['hip' + k], o['kn' + k]), 0.11], [s + 'H', 'head', segDist(el, ha, o.head, o.crown), 0.135], [s + 'H', 'head', segDist(el, ha, o.neck, o.head), 0.115], [s + 'H', 'head', segDist(lerp(o['sh' + s], el, 0.45), el, o.neck, o.head), 0.115], [s + 'H', 'head', -wrapped(o, s), 0], [s + 'F', 'chest', segDist(lerp(o['hip' + s], o['kn' + s], 0.7), o['kn' + s], lerp(o.pelvis, chest, 0.5), chest), 0.19]);
    for (const l of ['L', 'R']) { const hp = o['hip' + l], kn = o['kn' + l], an = o['ank' + l], up = lerp(o['sh' + s], el, 0.35); r.push([s + 'H', 'lower leg', segDist(el, ha, kn, an), 0.095], [s + 'H', 'thigh', segDist(up, el, hp, kn), 0.115], [s + 'H', 'lower leg', segDist(up, el, kn, an), 0.10]); }
  } r.push(['RH', 'other arm', segDist(o.elL, o.handL, o.elR, o.handR), 0.075]);
  // the wall, and any volume on it, is as solid as you are: how far the middle of each part has to stay off it
  const { wall: w, volumes } = o.set, front = Math.abs(dot(rot(o.q.hips, [0, 0, 1]), w.N)) /* facing it, a pelvis is thicker than side-on */, off = p => dot(p, w.N) - (volumes ? depth(volumes, dot(p, w.U), dot(p, w.V)) : 0); for (const s of ['L', 'R']) r.push([s + 'F', 'wall', off(o['kn' + s]), 0.066], [s + 'F', 'wall', off(lerp(o['hip' + s], o['kn' + s], 0.8)), 0.092], [s + 'F', 'wall', off(lerp(o['hip' + s], o['kn' + s], 0.5)), 0.1], [s + 'F', 'wall', off(o['hip' + s]), 0.085 + 0.03 * front], [s + 'H', 'wall', off(o['el' + s]), 0.045]);
  return r;
}

export function assess(x, set, m) {
  const o = poseBody(x, set, m); if (set.smear) set.smear.p = o['toe' + set.flag[0]];
  const b = o.bal = balance(set.contacts, o.com, set.warm ??= new Uint8Array(set.contacts.length * 7)); o.force = {}; set.contacts.forEach((c, i) => o.force[c.id] = b.F[i]);
  // joint loads in body weights times metres, from the hold's force acting at its lever arm
  o.torque = {}; for (const s of ['L', 'R']) { const F = o.force[s + 'H'] ?? [0, 0, 0], K = o.force[s + 'F'] ?? [0, 0, 0], hp = set[s + 'H'].p, fp = o['toe' + s]; o.torque['el' + s] = cross(sub(hp, o['el' + s]), F); o.torque['sh' + s] = cross(sub(hp, o['sh' + s]), F); o.torque['kn' + s] = cross(sub(fp, o['kn' + s]), K); o.torque['hip' + s] = cross(sub(fp, o['hip' + s]), K); o.torque['ank' + s] = cross(sub(fp, o['ank' + s]), K); }
  o.legs = legAngles(o, m); return o;
}

const TOE = { out: 1.05, wall: 0, in: -0.8 }; // which way a foot points when the player chooses, away from straight at the wall
const TURN = { square: 0, right: 68 * deg, left: -68 * deg };
export function cost(x, set, m, out) {
  const o = assess(x, set, m), w = set.wall, N = p => dot(p, w.N), U = p => dot(p, w.U), V = p => dot(p, w.V); let c = 0;
  const sq0 = (i, a, k) => { const d = x[i] / a; c += k * d * d; };
  for (const L of LIMBS) c += 9000 * o.gap[L] ** 2 + 30 * o.gap[L];
  c += 14 * Math.min(o.bal.miss, 1.5) + 4 * o.bal.effort;
  for (const s of ['L', 'R']) { c += 60 * dot(o.torque['el' + s], o.torque['el' + s]) + 14 * dot(o.torque['sh' + s], o.torque['sh' + s]) + 6 * dot(o.torque['kn' + s], o.torque['kn' + s]); }
  // Nobody picks a comfier pose that falls off over one that holds: past these the cost climbs steeply. They sit just inside the limits in judge.js.
  c += 4000 * hinge(-o.bal.miss, -0.012); for (const s of ['L', 'R']) c += 8000 * hinge(-len(o.torque['el' + s]), -0.108) + 5000 * hinge(-len(o.torque['sh' + s]), -0.142);
  // stay out of the wall and out of yourself
  const face = Math.abs(dot(rot(o.q.hips, [0, 0, 1]), w.N)), thick = 0.07 + 0.05 * face; // side-on, a hip fits closer to the wall than a belly does
  const B = set.volumes ? p => N(p) - depth(set.volumes, U(p), V(p)) : N; // clear of the wall, and of whatever stands out from it
  c += 900 * (hinge(B(o.hipL), thick) + hinge(B(o.hipR), thick) + hinge(B(o.spine.at(-1)), 0.17) + hinge(B(o.crown), 0.17) + hinge(B(o.shL), 0.09) + hinge(B(o.shR), 0.09) + hinge(B(o.knL), 0.075) + hinge(B(o.knR), 0.075) + hinge(B(o.elL), 0.06) + hinge(B(o.elR), 0.06) + hinge(B(o.ankL), 0.05) + hinge(B(o.ankR), 0.05));
  c += 500 * (hinge(segDist(o.hipL, o.knL, o.knR, o.ankR), 0.12) + hinge(segDist(o.hipR, o.knR, o.knL, o.ankL), 0.12) + hinge(segDist(o.knL, o.ankL, o.knR, o.ankR), 0.10) + hinge(len(sub(o.knL, o.knR)), 0.13));
  c += 300 * (hinge(len(sub(o.crown, o.elL)), 0.17) + hinge(len(sub(o.crown, o.elR)), 0.17));
  { const ft = ['LF', 'RF'].filter(L => set[L].hold).map(L => V(set[L].p)); if (ft.length) c += 7 * hinge(V(o.pelvis) - Math.max(...ft), 0.30); } // nobody rests with their hips below their feet
  for (const [, what, d, need] of o.clash = clashes(o)) c += (what !== 'wall' ? 7000 : set.soft ? 2500 : 40000) * hinge(d, need); // flesh gives a little, a wall doesn't
  // wrists: free in the middle of their range, then rapidly impossible
  { const A = wristAngles(o, m); for (const s of ['L', 'R']) { const a = A[s]; for (const k in WRIST) { const e = Math.abs(a[k]) / WRIST[k]; c += 0.25 * e * e + 60 * hinge(-e, -0.85) + 1500 * hinge(-e, -1); } sq0(P['hd' + s], 0.4, 0.3); c += 30 * hinge(-Math.abs(x[P['hd' + s]]), -0.75); } }
  // ankles, knees and hip sockets: the same
  for (const s of ['L', 'R']) { const a = o.legs[s]; for (const k in LEG) { const [lo, hi] = LEG[k], e = Math.abs(a[k] - (lo + hi) / 2) / ((hi - lo) / 2); c += 0.12 * e * e + 40 * hinge(-e, -0.88) + 1000 * hinge(-e, -1); } sq0(P['hp' + s], 0.45, 0.3); c += 30 * hinge(-Math.abs(x[P['hp' + s]]), -0.9); }
  for (const a of o.body = bodyAngles(o)) { const e = over(a) / 10; if (a[0] === 'high' || a[0] === 'knot') { if (e > 0 && set.contacts.some(q => q.id === a[1])) c += 40 * e * e; } /* these two only stop contortions on a foot you stand on, and must not pull at ordinary positions */ else if (a[0] === 'tip') { if (e > 0) c += 40 * e * e; } else if (e > -0.5) c += (a[1] ? 3 : 8) * (e + 0.5) ** 2 + (e > 0 ? 12 * e * e : 0); } // back, shoulders and hips
  // comfort: hips and back within normal range
  const Q = qinv(o.q.hips); for (const [s, g] of [['L', 1], ['R', -1]]) { const t = rot(Q, norm(sub(o['kn' + s], o['hip' + s]))), ab = Math.atan2(t[0] * g, Math.hypot(t[1], t[2])), cross_ = set.flag === s + 'F' && set[s + 'F'].flag !== 'side'; c += 6 * hinge(t[2], -0.30) * 4 + 16 * hinge(-ab, -0.85) + 8 * hinge(ab, cross_ ? -0.75 : -0.25) + 8 * hinge(-t[1], -0.55); }
  const sq = (i, a, k, z = 0) => { const d = (x[i] - z) / a; c += k * d * d; };
  const yaw = TURN[set.turn] ?? 0; sq(P.yaw, 0.17, 0.55, yaw); sq(P.pitch, 0.4, 0.5, set.wall.V[2] * 0.6); sq(P.roll, 0.22, 0.5); sq(P.twist, 0.38, 0.45, -yaw * 0.32); sq(P.side, 0.28, 0.5); sq(P.flex, 0.30, 0.5, 0.06);
  sq(P.elL, 0.6, 0.3); sq(P.elR, 0.6, 0.3); sq(P.knL, 0.7, 0.3); sq(P.knR, 0.7, 0.3);
  for (const [s, g] of [['L', 1], ['R', -1]]) { const t = TOE[set.toes[s + 'F']]; if (t === undefined) sq(P['ft' + s], 0.38, 0.35, clamp(yaw * 0.85 + g * 0.42, -1.25, 1.25)); else sq(P['ft' + s], 0.14, 1.2, g * t); }
  if (set.arms === 'bent' && set.phase === 'start' && !set.drag?.limb.endsWith('H')) for (const s of ['L', 'R']) if (set.contacts.some(k => k.id === s + 'H')) c += sq2(o.bend[s + 'H'] - 1.75); // a player choosing to lock off: hold the elbow at about a right angle
  for (const s of ['L', 'R']) c += 1.2 * hinge(o.bend[s + 'F'], 0.25) + 3 * hinge(-o.bend[s + 'F'], -2.35) + 4 * hinge(-o.bend[s + 'H'], -2.3) + (set.phase === 'start' ? 1.1 : 0.5) * hinge(-o.bend[s + 'H'], -0.7); // rest on long arms
  if (set.flag) { // where a flagging leg goes
    const s = set.flag[0], g = s === 'L' ? -1 : 1, k = s === 'L' ? 'R' : 'L', kind = set[set.flag].flag, st = set[k + 'F'], su = U(st.p);
    if (set.flagAt) c += 90 * ((U(o['toe' + s]) - set.flagAt[0]) ** 2 + (V(o['toe' + s]) - set.flagAt[1]) ** 2);
    else if (kind === 'side') { sq(P.flU, 0.16, 0.8, g * 0.52); sq(P.flV, 0.16, 0.8, -0.62); }
    else {
      const past = -g * (U(o['toe' + s]) - su); c += 60 * hinge(past, 0.22) + 14 * hinge(-past, -0.60); sq(P.flV, 0.16, 0.6, kind === 'back' ? -0.72 : -0.62); }
    if (kind !== 'side') {
      // which side of the standing leg it passes
      const sgn = kind === 'back' ? 1 : -1; for (const t of [0.35, 0.7, 1]) { const a = lerp(o['kn' + s], o['ank' + s], t), h = V(a), sh = clamp((h - V(o['ank' + k])) / (V(o['kn' + k]) - V(o['ank' + k]) || 1), 0, 1), q = lerp(o['ank' + k], o['kn' + k], sh); if (Math.abs(U(a) - U(q)) < 0.16) c += 350 * hinge(sgn * (N(a) - N(q)), 0.10); }
      c += 120 * hinge(sgn * (N(o['kn' + s]) - N(o['kn' + k])), 0.10);
    }
  }
  if (set.nudge) { const [a, b, d] = set.nudge; if (a || b || d) { const z = set.home; c += 1500 * ((x[0] - z[0] - a) ** 2 + (x[1] - z[1] - b) ** 2 + (x[2] - z[2] - d) ** 2); } }
  if (out) out.o = o; return c;
}

function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SCALE = [0.12, 0.12, 0.08, 0.15, 0.15, 0.12, 0.15, 0.12, 0.12, 0.4, 0.4, 0.4, 0.4, 0.25, 0.25, 0.12, 0.12, 0.2, 0.2, 0.2, 0.2];
const SCATTER = [0.7, 0.5, 0.35, 0.5, 0.6, 0.3, 0.4, 0.4, 0.5, ...Array(12).fill(0.9)]; // how far apart the first guesses are
// (1+1) evolution strategy with a learned covariance (Igel et al. 2006): no gradients, and it copes with the corners in the cost
function minimise(f, x0, evals, seed, s0 = 1) {
  const r = rng(seed), n = NP, gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const A = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => i === j ? SCALE[i] : 0)), Ai = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => i === j ? 1 / SCALE[i] : 0)), pc = new Float64Array(n);
  let x = [...x0], fx = f(x), s = s0, ps = 2 / 11; const cp = 1 / 12, cc = 2 / (n + 2), cv = 2 / (n * n + 6), d = 1 + n / 2, pt = 2 / 11;
  for (let e = 0; e < evals && s > 1e-4; e++) {
    const z = Array.from({ length: n }, gauss), y = A.map(row => { let t = 0; for (let j = 0; j < n; j++) t += row[j] * z[j]; return t; }), q = x.map((v, i) => v + s * y[i]), fq = f(q), ok = fq <= fx;
    ps = (1 - cp) * ps + cp * (ok ? 1 : 0); s *= Math.exp((ps - pt / (1 - pt) * (1 - ps)) / d);
    if (ok) {
      x = q; fx = fq; let al = 1 - cv; if (ps < 0.44) for (let i = 0; i < n; i++) pc[i] = (1 - cc) * pc[i] + Math.sqrt(cc * (2 - cc)) * y[i]; else { for (let i = 0; i < n; i++) pc[i] *= 1 - cc; al += cv * cc * (2 - cc); }
      const u = Ai.map(row => { let t = 0; for (let j = 0; j < n; j++) t += row[j] * pc[j]; return t; }), uu = u.reduce((t, v) => t + v * v, 0) || 1e-12, sa = Math.sqrt(al), k = sa / uu * (Math.sqrt(1 + cv / al * uu) - 1), ki = 1 / (sa * uu) * (1 - 1 / Math.sqrt(1 + cv / al * uu)), uA = Array.from({ length: n }, (_, j) => { let t = 0; for (let i = 0; i < n; i++) t += u[i] * Ai[i][j]; return t; });
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { A[i][j] = sa * A[i][j] + k * pc[i] * u[j]; Ai[i][j] = Ai[i][j] / sa - ki * u[i] * uA[j]; }
    }
  }
  return [x, fx];
}

function firstGuess(set) {
  const w = set.wall, U = p => dot(p, w.U), V = p => dot(p, w.V), hu = (U(set.LH.p) + U(set.RH.p)) / 2, hv = Math.min(V(set.LH.p), V(set.RH.p)), f = ['LF', 'RF'].map(L => set[L].p).filter(Boolean), fu = f.length ? f.reduce((t, p) => t + U(p), 0) / f.length : hu, fv = f.length ? Math.max(...f.map(V)) : hv - 1.3;
  const x = new Array(NP).fill(0), yaw = TURN[set.turn] ?? 0; x[P.u] = (hu + fu) / 2; x[P.v] = clamp(hv - 0.75, fv + 0.35, fv + 0.85); x[P.n] = 0.34; x[P.yaw] = yaw; x[P.twist] = -yaw * 0.32; x[P.pitch] = w.V[2] * 0.6; x[P.ftL] = yaw * 0.85 + 0.42; x[P.ftR] = yaw * 0.85 - 0.42;
  if (set.flag) { const g = set.flag === 'LF' ? -1 : 1, side = set[set.flag].flag === 'side'; x[P.flU] = side ? g * 0.5 : -g * 0.45; x[P.flV] = -0.65; if (set.flagAt) { x[P.flU] = set.flagAt[0] - x[P.u]; x[P.flV] = set.flagAt[1] - x[P.v]; } }
  return x;
}
export function solve(set, m, { from, evals = 1400, starts = 3, live } = {}) {
  if (live) { const r = minimise(x => cost(x, set, m), from, evals, 5 + (live % 97), 0.22), out = {}; cost(r[0], set, m, out); return { x: r[0], cost: r[1], o: out.o, set }; }
  const f = x => cost(x, set, m); set.soft = true; // look around with a wall that gives a little, so the search can't get stuck against it, then finish against the hard one
  // Many short looks from scattered guesses, then the best one or two in earnest: a single long search too often settles in a poor pose and calls a good move impossible.
  const [n, look, keep, work, polish] = starts > 2 ? [8, 2 / 7, 2, 9 / 14, 1 / 2] : starts > 1 ? [4, 2 / 7, 1, 8 / 9, 1 / 2] : [1, 1, 0, 0, 1 / 2], g = firstGuess(set), r = rng(77), seeds = from ? [from, g] : [g], by = (a, b) => a[1] - b[1], N = k => Math.round(evals * k);
  while (seeds.length < n) seeds.push(g.map((v, i) => v + SCATTER[i] * (r() - 0.5)));
  let l = seeds.slice(0, n).map((s, i) => minimise(f, s, N(look), 11 + i * 7, i || from ? from && !i ? 0.35 : 0.6 : 1)).sort(by); if (keep) l = l.slice(0, keep).map((b, i) => minimise(f, b[0], N(work), 41 + i, 0.3)).sort(by);
  set.soft = false; const last = l.map(b => minimise(f, b[0], N(polish), 97, 0.25)).sort(by)[0], out = {}; out.cost = cost(last[0], set, m, out); return { x: last[0], cost: out.cost, o: out.o, set };
}

// How hard each hold is being used: 1 is the point where it is expected to fail.
export function usage(sol) {
  const r = {}; sol.set.contacts.forEach((c, i) => { const F = sol.o.bal.F[i], l = len(F), a = l > 0.02 ? Math.acos(clamp(dot(F, c.axis) / l, -1, 1)) / c.half : 0; r[c.id] = { force: l, load: l / c.cap, angle: a, use: Math.max(l / c.cap, l > 0.05 ? 0.95 * a ** 3 : 0), smear: !!c.smear }; }); return r;
}
