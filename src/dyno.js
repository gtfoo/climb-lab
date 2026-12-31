// A dyno, as a trial: open the page with ?dyno. Everything is in wall terms: [right, up the wall, out from it], metres and seconds, with forces in body weights.
import { HOLDS } from './solve.js';
export const G = 9.81, BODY = { stand: 0.98, shoulder: 0.45, arm: 0.72, push: 0.65, flick: 1.3, give: 0.25 };
// stand: centre of gravity above the feet with the legs straight. shoulder: above the centre of gravity. arm: shoulder to a hooked hand. push: the most the legs and arms average beyond body weight.
// flick: finger speed that asks for all of it. give: how far the arms and shoulders give while they stop you.
const jug = (id, u, v, size) => ({ id, type: 'jug', u, v, ...(size ? { size } : {}) }), foot = (id, u, v) => ({ id, type: 'foot', u, v });
export const DYNO = { id: 'dyno', dyno: true, name: 'Dyno (trial)', angle: 8, colour: '#c9851f', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.6,
  goal: 'The top hold is too far to reach. Jump for it: drag the hips down, then flick them up toward the hold and let go.',
  learn: 'A dyno comes from the legs. Sink low, push hard, and grab at the top of the jump, when you have almost stopped moving.',
  hints: ['Pull the hips further down before you flick. A longer push makes a higher jump.', 'Flick faster, and aim the flick at the hold.'],
  holds: [jug('a', -0.2, 1.6), jug('b', 0.2, 1.6), foot('f1', -0.2, 0.55), foot('f2', 0.2, 0.6), jug('top', 0.05, 2.88, 1.25)],
  start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } };
// com: centre of gravity at rest. depth: how far it was pulled down first. flick: finger speed [right, up] on letting go. target: { u, v, size }.
export function leap({ com, depth, feet, flick, target, angle }) {
  const th = angle * Math.PI / 180, gv = G * Math.cos(th), gn = G * Math.sin(th), low = com[1] - Math.max(0, depth), top = Math.max(low + 0.05, feet + BODY.stand), s = top - low, speed = Math.hypot(...flick), power = Math.min(1, flick[1] > 0 ? speed / BODY.flick : 0), v0 = Math.sqrt(2 * BODY.push * G * power * s), k = speed ? v0 / speed : 0;
  const from = [com[0], top, com[2]], vel = [flick[0] * k, flick[1] * k], at = t => [from[0] + vel[0] * t, from[1] + vel[1] * t - gv * t * t / 2, from[2] + gn * t * t / 2]; // it leans over you, so gravity also takes you off the wall
  const r = { ok: false, push: s, power, v0, vel, from, at, rise: vel[1] ** 2 / (2 * gv), apex: vel[1] / gv }, cap = HOLDS.jug.cap * (target.size ?? 1); let near = 9, best = null;
  for (let t = 0; t <= Math.max(0.05, 2.2 * r.apex); t += 0.005) {
    const p = at(t), up = target.v - p[1] - BODY.shoulder, d = Math.hypot(target.u - p[0], up, p[2]), miss = d - BODY.arm; if (miss < near) { near = miss; r.closest = t; r.wide = Math.abs(target.u - p[0]); }
    if (miss > 0 || up < 0.15) continue; const v2 = vel[0] ** 2 + (vel[1] - gv * t) ** 2 + (gn * t) ** 2, load = 1 + v2 / (2 * BODY.give * G); if (!best || load < best.load) best = { t, load, speed: Math.sqrt(v2) };
  }
  if (!best) return { ...r, why: Math.abs(vel[0]) > 0.5 * v0 ? 'side' : r.wide > 0.35 ? 'wide' : 'short', short: near, t: r.closest };
  return { ...r, ...best, use: best.load / cap, ok: best.load <= cap, why: best.load <= cap ? 'ok' : 'fast' };
}
export function words(r, pct) {
  const cm = v => Math.max(1, Math.round(v * 100)) + ' cm', jump = `You pushed over ${cm(r.push)} and left the footholds at ${r.v0.toFixed(1)} metres a second, enough to rise ${cm(r.rise)}.`;
  if (r.ok) return ['Stuck the dyno', `${jump}\nYou caught it moving at ${r.speed.toFixed(1)} metres a second, which took ${pct(r.use)} of what the hold can take.\n${DYNO.learn}`];
  if (r.why === 'fast') return ['Too fast to hold', `${jump}\nYou were still moving at ${r.speed.toFixed(1)} metres a second when you got there, and stopping took ${pct(r.use)} of what the hold can take.\nAim so you slow down at the hold.`];
  if (r.why === 'side') return [`Jumped off to the ${r.vel[0] < 0 ? 'left' : 'right'}`, `${jump}\nMost of the push went sideways, and there is no hold that way.\nAim the flick at the top hold.`];
  if (r.why === 'wide') return ['Jumped past it', `${jump}\nIt went ${cm(r.wide)} to the side. Aim the flick at the hold.`];
  return ['Came up short', `${jump}\nYour hands were ${cm(r.short)} short.\n${r.wide > 0.12 ? 'Aim the flick at the hold, so more of the push takes you up.' : r.power > 0.9 ? 'Pull the hips further down first, so your legs push for longer.' : 'Flick faster, so your legs push harder.'}`];
}
