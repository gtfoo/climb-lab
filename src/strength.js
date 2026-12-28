// Strength used: how hard each grip, elbow and shoulder works, and for how long. Legs are free: standing on them is the point.
// 1 point is one grip or one joint at its full strength for one second. Work counts squared, because a pull twice as hard can be held for only about a quarter as long.
import { len } from './vec.js';
export const FULL = { elbow: 0.115, shoulder: 0.15 }; // the most a joint can do, as in LIMIT in judge.js
export const TIME = { hold: 2, change: 2, reach: 2 }; // seconds: settling before a move, each foot or hip change, the reach itself. Fixed, so time spent thinking or trying things out costs nothing
const sq = f => Math.min(1, f) ** 2;
export const strains = (o, use) => Object.fromEntries(['L', 'R'].map(k => [k, sq(use[k + 'H']?.load ?? 0) + sq(len(o.torque['el' + k]) / FULL.elbow) + sq(len(o.torque['sh' + k]) / FULL.shoulder)])); // points a second, for each arm
export const changed = (a, b) => ['LF', 'RF'].filter(L => (a.on[L] ?? null) !== (b.on[L] ?? null)).length + (a.turn !== b.turn ? 1 : 0) + (!(b.on.LF && b.on.RF) && a.on.LF === b.on.LF && a.on.RF === b.on.RF && a.flag !== b.flag ? 1 : 0); // taking a foot off already includes choosing where it goes
export const cost = (before, reach, changes = 0, hang = 0) => before * (TIME.hold + TIME.change * changes + hang) + reach * TIME.reach;
// Limited energy: each arm has a tank that drains in real time by its own strain, and slowly refills while that arm does next to nothing.
export const EASY = 0.15, REFILL = 0.025, PACE = { hold: 5, change: 3, reach: 1.4 }; // strain an arm can recover under, share of the tank it gets back a second when idle, and a steady climber's seconds a move
export const flow = (strain, tank) => strain > EASY ? EASY - strain : REFILL * tank * (1 - strain / EASY); // points a second into the tank
export const paced = (hold, reach, changes) => { const f = (s, t) => Math.max(0, s - EASY) * t; return ['L', 'R'].map(k => f(hold[k], PACE.hold + PACE.change * changes) + f(reach[k], PACE.reach)); };
export const tankFor = burnt => +Math.max(20, 1.5 * Math.max(...burnt)).toFixed(1); // what the model climber's way takes at that pace, and half as much again
export const points = n => n < 20 ? n.toFixed(1) : String(Math.round(n));
export const mark = p => { let h = 7; for (const c of JSON.stringify([p.angle, p.start.on, p.holds.map(q => [q.id, q.type, q.u, q.v, q.size, q.tilt])])) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); }; // a changed wall starts a new best
