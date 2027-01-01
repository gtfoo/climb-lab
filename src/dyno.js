// Dynos: jumping for a hold that is too far to reach. Everything is in wall terms: [right, up the wall, out from it], metres and seconds, with forces in body weights.
import { HOLDS } from './solve.js';
export const G = 9.81, BODY = { stand: 0.98, shoulder: 0.45, arm: 0.72, push: 0.65, flick: 1.3, give: 0.25 };
// stand: centre of gravity above the feet with the legs straight. shoulder: above the centre of gravity. arm: shoulder to a hooked hand. push: the most the legs and arms average beyond body weight.
// flick: finger speed that asks for all of it. give: how far the arms and shoulders give while they stop you.
// com: centre of gravity at rest. depth: how far it was pulled down first. flick: finger speed [right, up] on letting go. target: the hold.
export function leap({ com, depth, feet, flick, target, angle }) {
  const th = angle * Math.PI / 180, gv = G * Math.cos(th), gn = G * Math.sin(th), low = com[1] - Math.max(0, depth), top = Math.max(low + 0.05, feet + BODY.stand), s = top - low, speed = Math.hypot(...flick), power = Math.min(1, flick[1] > 0 ? speed / BODY.flick : 0), v0 = Math.sqrt(2 * BODY.push * G * power * s), k = speed ? v0 / speed : 0;
  const from = [com[0], top, com[2]], vel = [flick[0] * k, flick[1] * k], at = t => [from[0] + vel[0] * t, from[1] + vel[1] * t - gv * t * t / 2, from[2] + gn * t * t / 2]; // it leans over you, so gravity also takes you off the wall
  const r = { ok: false, push: s, power, v0, vel, from, at, rise: vel[1] ** 2 / (2 * gv), apex: vel[1] / gv }, cap = HOLDS[target.type ?? 'jug'].cap * (target.size ?? 1); let near = 9, best = null;
  for (let t = 0; t <= Math.max(0.05, 2.2 * r.apex); t += 0.005) {
    const p = at(t), up = target.v - p[1] - BODY.shoulder, d = Math.hypot(target.u - p[0], up, p[2]), miss = d - BODY.arm; if (miss < near) { near = miss; r.closest = t; r.past = p[0] - target.u; r.wide = Math.abs(r.past); }
    if (miss > 0 || up < 0.15) continue; const v2 = vel[0] ** 2 + (vel[1] - gv * t) ** 2 + (gn * t) ** 2, load = 1 + v2 / (2 * BODY.give * G); if (!best || load < best.load) best = { t, load, speed: Math.sqrt(v2) };
  }
  r.off = Math.atan2(vel[0], vel[1]) - Math.atan2(target.u - from[0], target.v - from[1]); // how far to one side of the hold you flew
  if (!best) return { ...r, why: power > 0 && Math.abs(r.off) > 0.52 && Math.abs(vel[0]) > 0.35 * v0 ? 'side' : r.wide > 0.35 ? 'wide' : 'short', short: near, t: r.closest };
  return { ...r, ...best, use: best.load / cap, ok: best.load <= cap, why: best.load <= cap ? 'ok' : 'fast' };
}
// The flick that lands a jump best from here: least load on the hands, and still good if you are a little off. Null when no flick gets there.
export function aim(from) {
  let best = null; for (const s of [1, 0.95, 0.9, 0.85, 0.8]) for (let a = -60; a <= 60; a += 3) { const go = (k, d) => { const t = (a + d) * Math.PI / 180; return leap({ ...from, flick: [Math.sin(t) * BODY.flick * s * k, Math.cos(t) * BODY.flick * s * k] }); }, r = go(1, 0); if (!r.ok || best && best.use <= r.use || !go(1, 4).ok || !go(1, -4).ok || !go(0.95, 0).ok) continue; const t = a * Math.PI / 180; best = { ...r, flick: [Math.sin(t) * BODY.flick * s, Math.cos(t) * BODY.flick * s] }; }
  return best;
}
// What a catch takes out of each arm, in the points a second of strength.js: the grip and the shoulder both stop you, on straight elbows.
export const caught = r => { const k = 2 * Math.min(1, r.use ?? 0) ** 2; return { L: k, R: k }; };
export function words(r, pct, p) {
  const cm = v => Math.max(1, Math.round(v * 100)) + ' cm', jump = `You pushed over ${cm(r.push)} and left the footholds at ${r.v0.toFixed(1)} metres a second, enough to rise ${cm(r.rise)}.`;
  if (r.ok) return ['Stuck the dyno', `${jump}\nYou caught it moving at ${r.speed.toFixed(1)} metres a second, which took ${pct(r.use)} of what the hold can take.\n${p.learn ?? ''}`];
  if (r.why === 'fast') return ['Too fast to hold', `${jump}\nYou were still moving at ${r.speed.toFixed(1)} metres a second when you got there, and stopping took ${pct(r.use)} of what the hold can take.\nAim higher than the hold, so you have almost stopped rising when you take it.`];
  if (r.why === 'side') return [`Jumped off to the ${r.off < 0 ? 'left' : 'right'}`, `${jump}\nMost of the push went that way, and there is no hold there.\nAim the flick at the hold you want.`];
  if (r.why === 'wide') return ['Jumped past it', `${jump}\nYou went up ${cm(r.wide)} to the ${r.past < 0 ? 'left' : 'right'} of the hold. Aim further ${r.past < 0 ? 'right' : 'left'}.`];
  return ['Came up short', `${jump}\nYour hands were ${cm(r.short)} short.\n${Math.abs(r.off) > 0.25 ? 'Aim the flick at the hold, so more of the push takes you up.' : r.power > 0.9 ? p.climb ? 'Move your feet higher first, and sink the hips as low as they go.' : 'Pull the hips further down first, so your legs push for longer.' : 'Flick faster, so your legs push harder.'}`];
}
