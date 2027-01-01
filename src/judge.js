// Turns a solved reach into a verdict a climber would recognise.
import { dot, len, sub, cross, norm } from './vec.js';
import { usage, clashes } from './solve.js';
import { LEG, bodyAngles, over } from './body.js';
import { strains } from './strength.js';
export const NAME = { LH: 'left hand', RH: 'right hand', LF: 'left foot', RF: 'right foot' };
export const LIMIT = { gap: 0.025, miss: 0.02, elbow: 0.115, shoulder: 0.15, body: 8, leg: 10, clash: 0.035, wall: 0.015 };
// Turn left over about the line through the one hand and one foot still on. No grip can stop that turn, so it is a true barn door.
function hingeTurn(o, set) { const on = set.contacts.filter(c => !c.smear); if (on.length !== 2) return 0; const a = norm(sub(on[0].p, on[1].p)); return dot(a, o.bal.turn) + dot(a, cross(sub(o.com, on[1].p), o.bal.net)); }
export function judge(sol) {
  const { o, set } = sol, u = usage(sol), mover = set.move.limb, r = { ok: false, use: u };
  r.gaps = Object.fromEntries(Object.entries(o.gap).map(([k, v]) => [k, v])); r.short = Math.max(...Object.values(o.gap));
  r.swing = o.bal.miss; r.turn = dot(o.bal.turn, set.wall.V); r.out = r.turn > 0 ? 'left' : 'right';
  r.arm = Math.max(len(o.torque.elL), len(o.torque.elR)); r.hands = (u.LH?.force ?? 0) + (u.RH?.force ?? 0); r.feet = (u.LF?.force ?? 0) + (u.RF?.force ?? 0);
  const worst = Object.entries(u).sort((a, b) => b[1].load - a[1].load)[0];
  const bent = set.contacts.filter(c => c.id[1] === 'F' && !c.smear).flatMap(c => Object.entries(LEG).map(([k, [lo, hi]]) => { const a = o.legs[c.id[0]][k]; return [c.id, k, a, Math.max(lo - a, a - hi)]; })).filter(b => b[3] > LIMIT.leg).sort((a, b) => b[3] - a[3])[0]; // a standing leg bent further than it goes
  const far = bodyAngles(o).filter(a => !a[1] || set.contacts.some(c => c.id === a[1]) || (a[1] === set.drag?.limb || a[1] === mover && set.phase === 'reach') && a[0] !== 'high' && a[0] !== 'knot').map(a => [...a, over(a)]).filter(a => a[3] > LIMIT.body).sort((a, b) => b[3] - a[3])[0]; // back, shoulder or hip past what an ordinary body does
  const hit = clashes(o).map(([L, what, d, need]) => [L, what, need - d]).filter(c => c[2] > (c[1] === 'wall' ? LIMIT.wall : LIMIT.clash)).sort((a, b) => b[2] - a[2])[0]; // overlap deeper than soft flesh gives
  const on = set.contacts.filter(c => !c.smear).map(c => c.id[1]);
  if (!on.includes('H')) r.why = 'hands'; else if (!on.includes('F')) r.why = 'feet';
  else if (r.short > LIMIT.gap) { r.why = 'reach'; r.limb = Object.entries(o.gap).sort((a, b) => b[1] - a[1])[0][0]; }
  else if (bent) { r.why = 'leg'; r.limb = bent[0]; r.joint = bent[1]; r.angle = bent[2]; }
  else if (far) { r.why = 'body'; r.part = far[0]; r.limb = far[1]; r.angle = Math.abs(far[2]); }
  else if (hit) { r.why = 'clash'; r.limb = hit[0]; r.into = hit[1]; }
  else if (r.swing > LIMIT.miss) { r.why = Math.abs(hingeTurn(o, set)) > 0.008 ? 'swing' : 'peel'; r.limb = set.phase === 'reach' ? (mover === 'LH' ? 'RH' : 'LH') : (u.LH?.use ?? 0) > (u.RH?.use ?? 0) ? 'LH' : 'RH'; }
  else if (worst[1].load > 1) { r.why = 'grip'; r.limb = worst[0]; }
  else if (r.arm > LIMIT.elbow) { r.why = 'arm'; r.limb = len(o.torque.elL) > len(o.torque.elR) ? 'LH' : 'RH'; }
  else if (Math.max(len(o.torque.shL), len(o.torque.shR)) > LIMIT.shoulder) { r.why = 'shoulder'; r.limb = len(o.torque.shL) > len(o.torque.shR) ? 'LH' : 'RH'; }
  else { r.ok = true; r.why = 'ok'; }
  r.com = [set.wall.U, set.wall.V, set.wall.N].map(a => dot(o.com, a)); r.home = sol.x.slice(0, 3); r.mover = mover; r.strains = strains(o, u); r.strain = r.strains.L + r.strains.R; return r;
}
