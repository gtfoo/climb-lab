import '@fontsource/barlow/latin-400.css'; import '@fontsource/barlow/latin-500.css'; import '@fontsource/barlow/latin-600.css'; import '@fontsource/barlow-condensed/latin-600.css'; import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Finish } from './finish.js';
import { buildGym, holdMesh, volumeMesh } from './gym.js';
import { surface, lay } from './volumes.js';
import { loadBody, loadClimber, loadMuscles } from './figure.js';
import { Overlay, useColour } from './overlay.js';
import { PROBLEMS, LESSONS, CLIMBS, holdName, nextMove, forHands } from './problems.js';
import { findBeta, findJump, landings, bothOnTop } from './beta.js';
import { lessonPlan, nextStep, flagSpot, FIRST as HINT, MORE } from './guide.js';
import { LIMBS, P, poseBody, fit, onWall, wallFrame, bodyAngles, over as pastLimit } from './body.js';
import { makeSetup, assess, usage, sit, bulk, away, tiltOf, HOLDS, fitsTwo, clashes } from './solve.js';
import { changed, cost, flow, mark, points } from './strength.js';
import { PAR } from './par.js';
import { phone, steps } from './install.js';
import { leap, aim as aimJump, caught, words } from './dyno.js';
import { judge, NAME, LIMIT } from './judge.js';
import { feedback } from './feedback.js';
import { builder } from './build.js';
import { photoScreen } from './photo.js';
import { shelf, starter, missing, toProblem, toLink, fromLink } from './walls.js';
import { effort, LABEL } from './effort.js';
import { len, add, sub, mul, lerp, dot, norm, rot } from './vec.js';

const $ = s => document.querySelector(s), pct = v => Math.round(v * 100) + '%';
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene(), over = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40), gym = buildGym(renderer, scene), overlay = new Overlay(over);
const controls = new OrbitControls(camera, renderer.domElement); Object.assign(controls, { enableDamping: true, dampingFactor: 0.12, enablePan: false, minDistance: 1.8, maxDistance: 7, minPolarAngle: 0.5, maxPolarAngle: 2.45, minAzimuthAngle: -1.75, maxAzimuthAngle: 1.75, touches: { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE } }); // on a touch screen one finger only ever moves the climber; two turn and zoom the view
const fingers = matchMedia('(pointer: coarse)').matches;
const finish = new Finish(renderer);

let phys, muscles, showing = 'man'; const figures = {}; // phys: the body the physics works on. figures: what is drawn, whichever was chosen: man, woman or muscle
let problem, state, holdsG, rings = {}, handRings = {}, labels = [], sel = 'RF', busy = false, dirty = true, kept = null, last = null, cur = null, seq = 0;
let anchor = null, mode = 'both', panelH = 0, headH = 0; const show = { forces: true, cog: true }, v3 = new THREE.Vector3();

// ---------- solver in the background ----------
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), waiting = new Map(); let jobId = 0;
worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
const ask = (st, phase, opt, home, p = problem) => new Promise(r => { const id = ++jobId; waiting.set(id, r); worker.postMessage({ id, problem: p, state: st, phase, opt, home }); });

// ---------- drawing ----------
const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
function draw(x, set, quiet) {
  const o = assess(x, set, phys), use = usage({ o, set }); cur = { x, set, o, use };
  const f = figures[showing]; f.pose(fit(x, set, phys, f === figures.man ? null : f.m, o)); if (f === muscles) paint(effort(o));
  overlay.update(o, use, quiet ? { forces: false, cog: show.cog } : show); if (!quiet) panel(o, use); string(o); dirty = true; return o;
}
// a set of holds part-way between two positions, with each moving hand or foot swung clear of the wall
function between(a, b, t) {
  const s = { ...b.set, contacts: b.set.contacts };
  for (const L of LIMBS) {
    const hand = L[1] === 'H', pa = hand ? a.set[L].p : a.o['toe' + L[0]], pb = hand ? b.set[L].p : b.o['toe' + L[0]], d = Math.hypot(...sub(pa, pb)), p = add(lerp(pa, pb, t), mul(b.set.wall.N, Math.sin(Math.PI * t) * Math.min(0.16, d * 0.3)));
    if (hand) { const moving = d > 0.02; const wallward = mul(b.set.wall.N, -1); s[L] = { ...(t > 0.5 ? b : a).set[L], p, f: norm(lerp(a.set[L].f, b.set[L].f, t)), n: norm(lerp(a.set[L].n ?? wallward, b.set[L].n ?? wallward, t)), close: moving ? Math.abs(2 * t - 1) ** 2 : 1 }; }
    else { const A = a.set[L], B = b.set[L], n = f => [f.free ?? (f.flag ? 1 : 0), f.crossed ?? (f.flag && f.flag !== 'side' ? 1 : 0)], [fa, ca] = n(A), [fb, cb] = n(B); s[L] = { ...B, p, free: fa + (fb - fa) * t, crossed: ca + (cb - ca) * t }; }
  }
  return s;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const run = (ms, f, my) => new Promise(r => { if (calm) ms = Math.min(ms, 60); const t0 = performance.now(), step = n => { if (my !== undefined && my !== seq) return r(false); const t = Math.min(1, (n - t0) / ms); f(t); t < 1 ? requestAnimationFrame(step) : r(true); }; requestAnimationFrame(step); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function glide(to, ms, my, upTo = 1) { const a = cur; return run(ms, t => { const k = ease(t) * upTo; if (k >= 1) draw(to.x, to.set); else draw(a.x.map((v, i) => v + (to.x[i] - v) * k), between(a, to, k)); }, my); }
const solved = (x, set) => ({ x, set, o: assess(x, set, phys) });

const holdOf = id => problem.holds.find(h => h.id === id); let run_ = null; // this climb so far: moves made, falls, hardest pull
let drag = null, start = null, good = null, failed = null, off = false; // off: the climber is on the mat because the chosen position cannot be held
async function settle(ms = 520, quick) {
  const my = ++seq, st = structuredClone(state), set = makeSetup(problem, st, 'start'); if (quick) set.home = start.home;
  const r = await ask(st, 'start', quick ? { from: start.x, starts: 1, evals: 700 } : {}, set.home); if (my !== seq) return;
  const s = solved(r.x, set); s.home = quick ? start.home : r.x.slice(0, 3); s.v = judge(s); start = s;
  if (s.v.ok) { good = st; energy.burn = s.v.strains; } else if (!quick && cur) return comeOff(s, my);
  if (!cur) draw(r.x, set); else await glide(s, ms, my);
}
// the position itself is impossible: try to get into it, come off, and stay on the mat until something changes
async function comeOff(s, my, here) { off = true; run_.falls++; setBusy(true); if (!here) await glide(s, 620, my, s.v.why === 'swing' ? 0.9 : 0.8); await fall(s.v, my); failed = { sol: s, v: s.v, phase: 'start' }; setBusy(false); tell(s.v, 'start'); }

// ---------- making the move ----------
async function go(from) {
  if (busy || off || problem.hang) return; if (!Array.isArray(from) && state.move.to === jumpTo()?.id) return spring(); energy.clock = true; from = Array.isArray(from) ? from : undefined; setBusy(true); $('#result').hidden = true; const st = structuredClone(state), set = makeSetup(problem, st, 'reach'), r = await ask(st, 'reach', from ? { from, starts: 4 } : {}, start?.home);
  if (start.home) set.home = start.home; const to = solved(r.x, set), mv = st.move, my = ++seq; let v = judge({ ...to, set });
  const spent = cost(start.v?.strain ?? 0, v.strain, changed(run_.base, st)); if (problem.climb) run_.used += spent; else run_.used = spent; if (v.ok && spent > run_.most) Object.assign(run_, { most: spent, on: mv.to }); energy.burn = v.strains;
  last = v; failed = v.ok ? null : { sol: to, v, phase: 'reach' };
  if (v.ok) {
    await glide(to, from ? 260 : 1100, my); await wait(250); run_.base = structuredClone(state); if (run_.let !== mv.to) run_.moves++; run_.let = null; for (const L of ['LH', 'RH']) if ((v.use[L]?.load ?? 0) > run_.load) Object.assign(run_, { load: v.use[L].load, limb: L, going: mv.to });
    if (mv.to !== 'top') { attach(mv.limb, mv.to); state.nudge = [0, 0, 0]; zero(); state.move = nextMove(problem, state.on); sync(); setBusy(false); await settle(520); if (!off) toast(jumpTo() ? `Got ${holdName(holdOf(mv.to))}. The next one is a jump` : `Got ${holdName(holdOf(mv.to))}. Strength used: ${points(run_.used)}`); return; } // keep climbing
    if (problem.climb) await matchTop(st, my);
  }
  else if (v.why === 'reach' && !from) { await glide(to, 1100, my); await wait(450); await glide(start, 700, my); }
  else { await glide(to, from ? 260 : 950, my, v.why === 'swing' ? 0.82 : 0.7); await fall(v, my); }
  if (!v.ok) run_.falls++; tell(v, 'reach'); setBusy(false); if (grounded) { off = true; setBusy(false); return; } if (!v.ok && (v.why !== 'reach' || from)) await settle(700);
}
// A climb ends with both hands on the last hold, when it has room for them. The reach has already counted, so this never costs you the climb.
async function matchTop(st, my) {
  if (!fitsTwo(holdOf('top'))) return; energy.clock = false; for (const s of bothOnTop(problem, st)) { const r = await ask(s, 'start'); if (my !== seq) return; const set = makeSetup(problem, s, 'start'), to = solved(r.x, set); if (!judge(to).ok) continue; set.phase = 'reach'; /* the climb is over: nothing can be dragged from here */ await glide(to, 800, my); return wait(350); }
}
// put the climber back where it went wrong and hold them there, so the forces can be read
async function why() { if (busy || !failed) return; setBusy(true); const my = ++seq; await glide(failed.sol, 700, my); setBusy(false); $('#result p').textContent = explain(failed.v, failed.phase); $('#why').hidden = true; $('#hint').hidden = false; }
async function fall(v, my) {
  const a = cur, w = a.set.wall, o = a.o, dir = v.out === 'left' ? 1 : -1, x0 = [...a.x], pts = {}, W = p => [dot(p, w.U), dot(p, w.V), dot(p, w.N)];
  for (const L of LIMBS) pts[L] = L[1] === 'H' ? a.set[L].p : o['toe' + L[0]];
  const swingMs = v.why === 'swing' ? 620 : 0, held = a.set.contacts.filter(c => !c.smear).map(c => c.id), rest = { LH: [-0.30, 0.42, -0.28], RH: [0.30, 0.42, -0.28], LF: [-0.17, -0.74, -0.12], RF: [0.17, -0.74, -0.12] };
  const at = (x, k, free, keep) => { const pel = onWall(w, x[0], x[1], x[2]), s = { ...a.set, contacts: a.set.contacts }; for (const L of LIMBS) { const c = Math.cos(x[3]), n = Math.sin(x[3]), r = rest[L], g = add(pel, [r[0] * c + r[2] * n, r[1], -r[0] * n + r[2] * c]), kk = keep.includes(L) ? 0 : k; let p = lerp(pts[L], g, kk); if (p[1] < 0.02) p = [p[0], 0.02, p[2]]; s[L] = L[1] === 'H' ? { ...a.set[L], p, f: norm(lerp(a.set[L].f, [0, 1, -0.4], kk)), grip: kk > 0.3 ? 'rest' : a.set[L].grip } : { ...a.set[L], p, free: 0, crossed: 0 }; } return s; };
  let x = x0; if (swingMs) await run(swingMs, t => { const k = t * t; x = [...x0]; x[P.yaw] += dir * 1.15 * k; x[P.u] += -dir * 0.02 * k; x[P.n] += 0.22 * k; x[P.twist] *= 1 - k; draw(x, at(x, k, true, held), t > 0.5); }, my);
  for (const L of LIMBS) pts[L] = L[1] === 'H' ? cur.set[L].p : cur.o['toe' + L[0]];
  if (anchor) { // the rope comes tight after a short drop and you swing out and hang
    const x1 = [...x], p0 = onWall(w, x1[0], x1[1], x1[2]), T = 0.36; await run(1500, t => { const s = t * 1.5, f = Math.min(s, T), g = Math.max(0, s - T), k = Math.min(1, s / 0.5), y = 4.9 * f * f + 0.16 * (1 - Math.exp(-g * 5) * Math.cos(g * 11)), p = [p0[0] + (anchor[0] - p0[0]) * 0.3 * k, Math.max(0.62, p0[1] - y), p0[2] + 0.42 * k + 0.06 * Math.sin(g * 5) * Math.exp(-g * 1.5)]; x = [...x1]; [x[0], x[1], x[2]] = W(p); for (const i of [P.roll, P.side, P.twist]) x[i] = x1[i] * (1 - k); x[P.pitch] = x1[P.pitch] * (1 - k) - 0.22 * k; x[P.yaw] = x1[P.yaw] * (1 - k); x[P.flex] = x1[P.flex] + 0.3 * k; draw(x, at(x, k, true, []), true); }, my); await wait(200); return;
  }
  const x1 = [...x], p0 = onWall(w, x1[0], x1[1], x1[2]), land = 0.62, T = Math.sqrt(2 * Math.max(0.05, p0[1] - land) / 9.8);
  await run(T * 1000 + 420, t => { const s = t * (T + 0.42), f = Math.min(s, T), k = Math.min(1, s / (T * 0.8)), late = Math.max(0, s - T) / 0.42, p = [p0[0] + (v.drift ?? 0) * f, p0[1] - 4.9 * f * f - 0.12 * Math.sin(Math.min(1, late * 1.4) * Math.PI) , p0[2] + 0.75 * f + 0.05]; x = [...x1]; [x[0], x[1], x[2]] = W(p); for (const i of [P.pitch, P.roll, P.side, P.twist]) x[i] = x1[i] * (1 - k); x[P.yaw] = x1[P.yaw] * (1 - 0.6 * k); x[P.flex] = x1[P.flex] + 0.35 * late; draw(x, at(x, k, true, []), true); }, my); await wait(200);
}

// ---------- strength used, and climbing on limited energy ----------
const energy = { on: false, clock: false, L: 1, R: 1, tank: 1, time: 0, burn: null, at: 0 }, SOFT = ['reach', 'leg', 'body', 'clash']; let grounded = false; // SOFT: you can't get into the position, which isn't a fall
const limited = () => !build.on && !!(problem?.hang || energy.on && problem?.climb);
const par = p => p.mine ? { used: p.par, tank: p.tank } : PAR[p.id]?.[1] === mark(p) ? { used: PAR[p.id][0], tank: PAR[p.id][2] } : {};
function refuel() { grounded = false; energy.tank = problem.hang ? problem.tank : par(problem).tank ?? 3 * problem.holds.filter(h => forHands(h)).length; Object.assign(energy, { clock: false, L: energy.tank, R: energy.tank, time: 0, burn: null }); bars(); }
function bars() {
  $('#energy').hidden = !problem.climb && !problem.hang; $('#limit').hidden = !!problem.hang; for (const id of ['#hangsay', '#hangon']) $(id).hidden = !problem.hang; if (problem.hang) hangsay(); $('#tank').hidden = !limited(); document.documentElement.classList.toggle('limited', limited() && !problem.hang); document.querySelectorAll('#limit button').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.v === energy.on));
  if (limited()) for (const b of document.querySelectorAll('#tank .bar')) { const f = Math.max(0, energy[b.dataset.a] / energy.tank), up = energy.clock && energy.burn && flow(energy.burn[b.dataset.a], energy.tank) > 0 && f < 1; b.firstChild.style.width = f * 100 + '%'; b.className = 'bar' + (up ? ' up' : f < 0.25 ? ' low' : ''); b.title = pct(f); if (problem.hang) b.previousElementSibling.textContent = `${b.dataset.a === 'L' ? 'Left' : 'Right'} arm ${pct(f)}`; else b.previousElementSibling.textContent = `${b.dataset.a === 'L' ? 'Left' : 'Right'} arm`; }
}
function hangsay() { const d = energy.burn ? Math.max(0, ...['L', 'R'].map(k => -flow(energy.burn[k], energy.tank))) / energy.tank : 0, t = Math.min(problem.hang, Math.floor(energy.time)); $('#hangon').hidden = energy.clock || off; $('#hangsay').textContent = (energy.clock || energy.time ? `${t} of ${problem.hang} seconds. ` : '') + (energy.burn ? `${state.arms === 'bent' ? 'Bent' : 'Straight'} arms: \u2212${pct(d)} a second` : ''); }
$('#hangon').onclick = () => { if (busy || off) return; energy.clock = true; bars(); };
// The clock starts with your first touch, so you can read the route from the ground. It stops while the computer works out a pose, and while a result is on screen.
setInterval(() => {
  const now = performance.now(), dt = Math.min(0.25, (now - energy.at) / 1000); energy.at = now; if (!limited() || !energy.clock || !energy.burn || off || document.hidden || !$('#result').hidden || waiting.size && !drag || document.querySelector('dialog[open]')) return;
  energy.time += dt; for (const k of ['L', 'R']) energy[k] = Math.min(energy.tank, energy[k] + flow(energy.burn[k], energy.tank) * dt); bars();
  if (problem.hang && energy.time >= problem.hang && Math.min(energy.L, energy.R) > 0 && !busy && !drag && start?.v?.ok) { energy.clock = false; failed = null; last = { ...start.v }; return tell(last, 'start'); }
  if (Math.min(energy.L, energy.R) <= 0 && !busy && start?.v) { if (problem.hang) last = { ok: false, why: 'pumped' }; const limb = energy.L <= energy.R ? 'LH' : 'RH', my = ++seq; if (drag) { dots[drag.k].classList.remove('on'); drag = null; showRings(null); $('#live').hidden = true; } comeOff({ x: cur.x, set: cur.set, o: cur.o, v: { ...start.v, ok: false, why: 'pumped', limb } }, my, true); }
}, 100);
$('#limit').onclick = e => { const v = e.target.dataset.v; if (v === undefined || busy) return; energy.on = !!v; keep_.set('energy', v); open(problem.mine ? problem : PROBLEMS.indexOf(problem)); };
$('#shake').onclick = e => { const L = e.target.dataset.v; if (!L || busy) return; const other = L === 'LH' ? 'RH' : 'LH';
  change(() => { if (!state.on[L]) { if (run_.let) attach(L, run_.let); run_.let = null; state.move = nextMove(problem, state.on); return; }
    if (!state.on[other] && run_.let) attach(other, run_.let); const h = holdOf(state.on[other]); run_.let = state.on[L]; state.on[L] = null; (state.free ??= {})[L] = [h.u + (L === 'LH' ? -0.38 : 0.38), h.v - 0.75]; state.move = nextMove(problem, state.on, L); }); };
const best = (p, now) => { let all = {}; try { all = JSON.parse(keep_.get('used')) ?? {}; } catch { /* nothing kept */ } const k = p.id + ' ' + mark(p), was = all[k]; if (now !== undefined && !(was <= now)) { for (const q in all) if (q.startsWith(p.id + ' ')) delete all[q]; all[k] = +now.toFixed(2); keep_.set('used', JSON.stringify(all)); } return was; };
function score(ok) {
  const box = $('#score'); box.hidden = !ok; if (!ok) return; const was = best(problem, run_.used), m = par(problem).used, cell = (t, n) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t; b.textContent = n; d.append(a, b); return d; };
  box.replaceChildren(cell('Strength used', points(run_.used)), cell(was === undefined || run_.used < was ? 'Best before' : 'Your best', was === undefined ? 'None' : points(was)), ...(m ? [cell('Model climber', points(m))] : []));
}

// ---------- jumping for a hold that is too far to reach ----------
const jumpTo = () => { const h = problem && !build.on && holdOf(problem.climb ? nextMove(problem, state.on).to : problem.move.to); return h?.dyno ? h : null; }; // the next hold, when it has to be jumped for
const ready = () => state.on.LH && state.on.RH && state.on.LF && state.on.RF; // a jump needs both hands to pull and both feet to push
const along = o => { const w = start.set.wall; return [w.U, w.V, w.N].map(a => dot(o.com, a)); };
function spring() { // the button: jumps from however low the slider has put you, aimed for you
  if (!ready()) return toast('Put both hands and both feet on to jump'); const to = jumpTo(), com = along(start.o), a = aimJump({ com, depth: 0, feet: (holdOf(state.on.LF).v + holdOf(state.on.RF).v) / 2, target: to, angle: problem.angle }), t = Math.atan2(to.u - com[0], to.v - com[1]) * 0.6; energy.clock = true; return jump(com[1], a?.flick ?? [1.4 * Math.sin(t), 1.4 * Math.cos(t)]);
}
async function land(to) { // where your feet go after the catch
  const st = { ...structuredClone(state), nudge: [0, 0, 0], flagAt: null }; for (const s of landings(problem, st, to)) { s.move = nextMove(problem, s.on); const r = await ask(s, 'start'); if (judge(solved(r.x, makeSetup(problem, s, 'start'))).ok) return s; } return null;
}
async function jump(low, flick) {
  const my = ++seq, w = cur.set.wall, W = p => [dot(p, w.U), dot(p, w.V), dot(p, w.N)], a = cur, to = jumpTo(), feet = state.on, end_ = to.id === 'top', com = W(start.o.com), r = leap({ com, depth: Math.max(0, com[1] - low), feet: (holdOf(feet.LF).v + holdOf(feet.RF).v) / 2, flick, target: to, angle: problem.angle }); setBusy(true); $('#result').hidden = true; const landing = r.ok && !end_ ? land(to.id) : null, pull = caught(r), spent = cost(start.v?.strain ?? 0, r.ok ? pull.L + pull.R : 0, changed(run_.base, state)); if (problem.climb) run_.used += spent;
  const x0 = [...a.x], c0 = W(a.o.com), off0 = [0, 1, 2].map(i => x0[i] - c0[i]), off1 = [0, -0.1, 0.02], hands0 = { LH: a.set.LH, RH: a.set.RH }, toes0 = { LF: a.o.toeL, RF: a.o.toeR }, top = makeSetup(problem, { ...structuredClone(state), on: { ...feet, LH: to.id, RH: to.id }, nudge: [0, 0, 0] }, 'start') /* both hands side by side on the hold */, hang = { LF: [-0.13, -0.8, 0.02], RF: [0.15, -0.72, -0.06] };
  // A hand can only go as far as the arm is long. One that will miss reaches the way you are flying, not back to the hold.
  const fly = r.vel[1] > 0.2 ? Math.atan2(r.vel[0], r.vel[1]) : Math.sign(r.vel[0]) * 1.2, goal = (L, c) => { const h = top[L].p; if (r.ok || r.why === 'fast') return h; const g = W(h), sh = [c[0] + (L === 'LH' ? -0.17 : 0.17), c[1] + 0.45, c[2]], d = sub(g, sh), k = Math.min(1, r.wide / 0.5), u = norm(add(mul(norm(d), 1 - k), mul([Math.sin(fly * 0.7), Math.cos(fly * 0.7), -0.25], k))), n = Math.min(len(d), 0.66); return onWall(w, sh[0] + u[0] * n, sh[1] + u[1] * n, Math.max(0.06, sh[2] + u[2] * n)); };
  const pose = (c, k, reach, loose) => { // c: where the centre of gravity is. k: how far the body has opened up. reach, loose: how far the hands are on the way to the hold, and the feet off theirs
    const x = x0.map((v, i) => i < 3 ? c[i] + off0[i] * (1 - k) + off1[i] * k : [P.pitch, P.roll, P.twist, P.side, P.flex, P.yaw].includes(i) ? v * (1 - 0.8 * k) : v), pel = onWall(w, x[0], x[1], x[2]), s = { ...a.set }; for (const L of ['LH', 'RH']) { const p = lerp(hands0[L].p, goal(L, c), reach), held = reach >= 0.9 && r.ok; s[L] = { ...(reach > 0.5 ? top : hands0)[L], p: add(p, mul(w.N, 0.1 * Math.sin(Math.PI * reach))), f: norm(lerp(hands0[L].f, top[L].f, reach)), grip: held || reach < 0.05 ? 'jug' : 'rest' }; }
    for (const L of ['LF', 'RF']) s[L] = { ...a.set[L], p: lerp(toes0[L], add(pel, hang[L]), loose), free: 0, crossed: 0 }; draw(x, s, true); };
  const T = r.ok || r.why === 'fast' ? r.t : Math.max(r.t, r.apex, 0.25), mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k); await run(230, t => pose(mix(c0, r.from, t * t), t, 0, 0), my); await run(T * 1700, t => pose(r.at(T * t), 1, Math.min(1, t * 1.15), Math.min(1, t * 1.6)), my); // shown a little slower than life, or there is nothing to see
  let [h, p] = words(r, pct, problem); const v = { ok: r.ok, why: 'reach', use: {} }; if (r.ok) { energy.burn = pull; run_.moves++; run_.let = null; if (spent > run_.most) Object.assign(run_, { most: spent, on: to.id }); if (r.use > run_.load) Object.assign(run_, { load: r.use, limb: 'both', going: to.id }); const c1 = r.at(T), out = W(top.LH.p)[2], end = [(W(top.LH.p)[0] + W(top.RH.p)[0]) / 2, to.v - BODYHANG, out + BODYHANG * Math.tan(problem.angle * Math.PI / 180)] /* straight down from the hold, which on an overhang is out from the wall */; const c2 = cur; pose(end, 1, 1, 1); const off = sub(end, W(cur.o.com)); end[0] += off[0]; end[2] += off[2]; draw(c2.x, c2.set, true); /* the pose carries its weight a little off centre: hang it so the weight itself is under the hold */ await run(1500, t => { const g = t * 1.5, k = 1 - Math.exp(-g * 5), z = mix(c1, end, k); z[2] += 0.2 * Math.sin(g * 5) * Math.exp(-g * 1.8); z[0] += 0.5 * (r.at(T)[0] - r.at(T - 0.02)[0]) / 0.02 * Math.sin(g * 5) / 5 * Math.exp(-g * 1.8); pose(z, 1, 1, 1); }, my); draw(cur.x, { ...cur.set, phase: 'reach', warm: undefined, contacts: top.contacts.filter(c => c.id[1] === 'H'), ...Object.fromEntries(['LF', 'RF'].map(L => [L, { ...cur.set[L], hold: undefined }])) }); /* the whole weight is on the hands now */ } else { failed = { sol: start, v, phase: 'reach' }; run_.falls++; await fall({ ...v, drift: r.vel[0] }, my); }
  if (r.ok && !end_) { const s = await landing; if (my !== seq) return; if (s) { state = s; run_.base = structuredClone(s); zero(); sync(); setBusy(false); await settle(900); if (!off) toast(`Caught ${holdName(to)}. Strength used: ${points(run_.used)}`); return; } } // feet back on, and keep climbing
  last = v; lab.jump = r; if (r.ok && problem.climb) { tell(v, 'reach'); setBusy(false); return; }
  tried(r.ok); if (r.ok) markDone(); grounded = limited() && !r.ok; if (grounded) p += '\nWith limited energy, a fall means starting again.'; const box = $('#result'), on = r.ok && !problem.climb; box.querySelector('h2').textContent = h; box.querySelector('p').textContent = p; box.classList.toggle('win', r.ok); $('#score').hidden = $('#why').hidden = true; $('#onward').hidden = !on; $('#onward').textContent = LESSONS.at(-1) === problem ? 'Try a climb' : 'Next lesson'; $('#hint').hidden = r.ok || grounded || !problem.climb || clue.tries < HINT; $('#restart').hidden = r.ok || grounded; $('#again').hidden = false; $('#again').className = on ? 'quiet' : 'go'; $('#again').textContent = grounded ? 'Start over' : r.ok ? 'Jump again' : 'Try again'; box.hidden = false; setBusy(false); if (grounded) { off = true; setBusy(false); return; } if (!r.ok) { state.nudge = [0, 0, 0]; zero(); await settle(700); }
}
const BODYHANG = 1.12; // hanging from both hands: how far the centre of gravity sits below the hold

// ---------- words ----------
const jumpSay = () => `${drags() ? 'Drag the hips down, then flick them' : 'Sink your hips with the Down / up slider, then press Jump'}${drags() ? ` toward ${holdName(jumpTo())} and let go` : ''}.`;
const zero = () => { for (const i of ['nu', 'nv', 'nn']) $('#' + i).value = 0; };
let toastId = 0; async function toast(t) { const id = ++toastId, e = $('#live'); e.textContent = t; e.classList.remove('bad'); e.hidden = false; await wait(1300); if (id === toastId && !drag) e.hidden = true; }
const footName = L => { const id = state.on[L]; return id ? 'on ' + holdName(holdOf(id)) : 'free'; };
const HEAD = { pumped: 'Out of energy', body: 'Too far for a body', shoulder: 'Shoulder gave out', swing: 'Barn door', reach: 'Out of reach', peel: 'Hand peeled off', grip: 'Hand came off', arm: 'Arm gave out', leg: "Leg can't bend that way", clash: 'Your body is in the way', hands: 'No hands on', feet: 'Feet cut loose' };
function explain(v, phase) {
  const mv = state.move.limb, stay = mv === 'LH' ? 'RH' : 'LH', both = state.on.LF && state.on.RF, foot = state.on.LF ? 'LF' : 'RF', cm = Math.max(1, Math.round(v.short * 100)), before = phase === 'start', n = NAME[v.limb];
  if (v.why === 'pumped' && problem.hang) return `Look at the red arrows: that is what your arms had to hold, with the elbows bent. Straighten them and the same pull runs through your bones.`;
  if (v.why === 'pumped') return `Each arm has its own energy. It runs down the whole time you hang on, much faster on bent arms and small holds.\nMove sooner, put more weight on your feet, and shake out one arm at a time where your feet hold you well. A green bar means that arm is recovering.`;
  if (v.why === 'hands') return 'Neither hand was on a hold, so there was nothing to stop you tipping back.\nKeep one hand on while the other moves.';
  if (v.why === 'feet') return 'Neither foot was on a hold, so your hands had to take all of you.\nKeep one foot on while the other moves.';
  if (v.why === 'body') { const side = v.limb?.[0] === 'L' ? 'left' : 'right', a = Math.round(v.angle); return ({ tip: `Your body would tip ${a}° over sideways, nearly upside down.\nMove a foot lower first, or use the other hand.`, twist: `You would have to twist your back ${a}°. Most people can turn about 45°.\nMove your feet or hips round toward the hold instead.`, side: `You would have to bend sideways by ${a}°. Most people can manage about 32°.\nMove your feet under the reach.`, arch: `Your back would have to bend ${a}°, further than most backs go.\nMove your hips.`, behind: `Your ${side} arm would be ${a}° behind your chest. A shoulder stops at about 45°.\nTurn your chest toward that hold.`, across: `Your ${side} arm would be ${a}° across your body, further than a shoulder goes.\nTurn your hips, or use the other hand.`, fold: `Your ${side} knee would be too high against your chest.\nUse a lower foothold.`, open: `Your ${side} leg would have to open ${a}° at the hip. Most people can manage about 55°.\nUse a closer foothold.`, back: `Your ${side} leg would be ${a}° behind you, further than a hip goes.\nUse a different foothold.`, high: `Your ${side} foot would be ${a} cm above your hip. You can't stand up on a foot that high.\nUse a lower foothold, or move your hands and hips up first.`, knot: `Your ${side} hip would have to fold and twist all the way at the same time, and a hip can't do both.\nUse a lower foothold, or turn your hips the other way.` })[v.part]; }
  if (v.why === 'shoulder') return `Your ${n.replace('hand', 'shoulder')} had to hold more than an ordinary shoulder can.\nBring your hips closer to that hold, or get more weight onto your feet.`;
  if (v.why === 'clash' && v.into === 'wall') return `Your ${n.replace('hand', 'elbow').replace('foot', 'knee')} would have to go into the wall to get there.\nLet your hips out a little, or turn a hip in to make room.`;
  if (v.why === 'clash') return `Your ${n.replace('hand', 'arm').replace('foot', 'knee')} would have to go through your ${v.into === 'other arm' ? 'other arm' : v.into} to get there.\nMove your hips away from that side, or use the other ${v.limb[1] === 'H' ? 'hand' : 'foot'}.`;
  if (v.why === 'leg') return (v.joint === 'ankle' && v.angle > 90 ? `Your ${n.replace('foot', 'knee')} would have to hang below its foot, and a leg can't push from there.` : { ankle: `Your ${n.replace('foot', 'ankle')} would have to bend ${Math.abs(Math.round(v.angle))}° to stand on that hold.`, tilt: `Your ${n} would have to roll over sideways to stay on that hold.`, twist: `Your ${n} would have to twist against the knee to stay on that hold.`, hip: `Your ${n.replace('foot', 'thigh')} would have to roll further round than a hip allows.` }[v.joint]) + (state.toes?.[v.limb] ? '\nLet that foot turn by itself again, or turn your hips.' : '\nUse a lower foothold, or turn your hips.');
  if (v.why === 'swing') return before ? 'Your weight hung to one side of the holds you were on, and nothing on the other side could stop you turning.\nGet your weight across, or put your other foot on.' : `Only your ${NAME[stay]} and ${NAME[foot]} were on, and together they work like a door hinge. Your weight hung to one side of it, so you swung open.\nGet your weight across the hinge.`;
  if (v.why === 'reach') return before ? `With everything else where you put it, your ${n} was ${cm} cm short of its hold.\nMove a foot closer, or undo the last shift.` : v.limb === mv ? `Your ${NAME[mv]} was ${cm} cm short.${state.move.to === jumpTo()?.id ? ' This one has to be jumped for.\n' + jumpSay() : ''}` : `Your ${n} was holding you back. With it still on, you were ${cm} cm short.`;
  if (v.why === 'peel') return `Your ${n} was pulled away from the wall, in a direction that hold can't take.\nBring your hips closer to the wall so you pull along it, not out from it.`;
  if (v.why === 'grip') { const c = makeSetup(problem, state, phase).contacts.find(c => c.id === v.limb); return `Your ${n} had to hold ${pct(v.use[v.limb].force)} of your weight. That hold gives out at about ${pct(c.cap)}.\nGet more of your weight onto your feet.`; }
  const low = !both && holdOf(state.on[foot]), high = problem.holds.filter(h => h.type === 'foot' && (!low || h.v < low.v + 0.9)).sort((a, b) => b.v - a.v)[0], over = v.arm / LIMIT.elbow;
  return `Your ${n.replace('hand', 'arm')} had to hold you while it was bent, with ${over < 1.1 ? 'slightly more' : `about ${over.toFixed(1)} times`} ${over < 1.1 ? 'load than' : 'the load'} this climber's elbow can take.\n${both ? 'Straighten that arm, or bring your hips closer to the wall.' : low && high && low.v < high.v - 0.2 ? `Your only foothold is low and off to the side. Use hold ${high.id.slice(1)}, or put your other foot on.` : 'Put your other foot on, or turn your hips.'}`;
}
const unbend = v => problem.hang && v?.why === 'pumped' && state.arms === 'bent'; // the way out of that fall is one press away
function tell(v, phase) {
  const box = $('#result'), mv = state.move.limb, stay = mv === 'LH' ? 'RH' : 'LH', free = state.on.LF ? 'RF' : 'LF', both = state.on.LF && state.on.RF, u = v.use[stay]; let h, p;
  if (v.ok) {
    if (problem.climb) { h = problem.way ? 'Finished it' : 'Topped out'; p = `${run_.moves} hand move${run_.moves === 1 ? '' : 's'}, ${run_.falls ? run_.falls + (run_.falls === 1 ? ' fall' : ' falls') : 'no falls'}.\nYour hardest pull was ${run_.limb === 'both' ? `catching ${holdName(holdOf(run_.going))} with both hands` : `the ${NAME[run_.limb]} while going for ${holdName(holdOf(run_.going))}`}: ${pct(run_.load)} of what that hold can take.\nGoing for ${holdName(holdOf(run_.on))} cost the most strength: ${points(run_.most)}. Lower totals are better.`; } else {
    if (problem.hang) { h = 'You held on'; p = `After ${problem.hang} seconds your left arm still has ${pct(energy.L / energy.tank)} of its energy, and your right arm ${pct(energy.R / energy.tank)}.\n${problem.learn}`; } else {
    h = 'Stuck it'; p = `At full stretch your ${NAME[stay]} held ${pct(u.force)} of your weight and your feet took ${pct(v.feet)}. ` + (both ? 'Both feet stayed on, so nothing could swing.' : state.flag === 'side' ? 'Your free leg balanced you from the side.' : `Crossing your ${NAME[free].replace('foot', 'leg')} moved your weight across the hinge, so nothing swung.`);
    const was = problem.tried; if (was) { const d = Math.round((u.force - was) * 100); p += d ? `\nThat is ${Math.abs(d)} points ${d < 0 ? 'less' : 'more'} on your ${NAME[stay]} than last time.` : ''; } problem.tried = u.force; p += `\n${problem.learn}`; } }
    markDone();
  } else { h = HEAD[v.why]; p = phase === 'start' ? "You can't hold that position, so you came off before the move." : v.why === 'reach' ? `You couldn't get to ${holdName(holdOf(state.move.to))} from there.` : `You came off going for ${holdName(holdOf(state.move.to))}.`; }
  if (v.why === 'pumped') p = `Your ${v.limb === 'LH' ? 'left' : 'right'} arm had nothing left after ${Math.round(energy.time)} seconds on the wall and ${run_.moves} hand moves.`; if (v.why === 'pumped' && problem.hang) p = `Your ${v.limb === 'LH' ? 'left' : 'right'} arm ran out after ${Math.floor(energy.time)} of ${problem.hang} seconds.\n` + (state.arms === 'bent' ? 'On bent arms your muscles hold you. Straighten them, and your bones do it instead.' : 'Keep both hands and both feet on, with your hips square, so your arms share the work.'); grounded = limited() && !problem.hang && !v.ok && !SOFT.includes(v.why); if (grounded) p += '\nWith limited energy, a fall means starting again.';
  tried(v.ok); if (!v.ok && clue.level && !problem.climb && !grounded) p += '\nTry again, and a hint on the wall will show you ' + (clue.level > 1 ? 'where to go.' : 'what to change.');
  score(v.ok && !problem.hang); box.querySelector('h2').textContent = h; box.querySelector('p').textContent = p; box.classList.toggle('win', v.ok); $('#why').hidden = v.ok; $('#onward').hidden = !v.ok || problem.climb && energy.on; $('#onward').textContent = problem.climb ? 'Try limited energy' : LESSONS.at(-1) === problem ? 'Try a climb' : 'Next lesson'; $('#hint').hidden = v.ok || grounded || !!lesson || !problem.climb || clue.tries < HINT; $('#restart').hidden = v.ok || grounded; $('#again').className = $('#onward').hidden ? 'go' : 'quiet'; $('#again').textContent = grounded ? 'Start over' : unbend(v) ? 'Straighten my arms' : v.ok ? problem.climb ? 'Climb it again' : 'Try another way' : 'Try again'; box.hidden = false;
}
function panel(o, use) {
  const rows = $('#rows'); if (!rows.children.length) rows.innerHTML = LIMBS.map(L => `<div class="row" data-l="${L}"><span>${NAME[L][0].toUpperCase() + NAME[L].slice(1)}</span><span class="bar"><i></i><u hidden></u></span><b></b><em hidden></em></div>`).join('');
  document.documentElement.classList.toggle('comparing', !!kept); if (tip === 1 && kept && !drag && !busy && (Math.hypot(...sub(o.com, kept.o.com)) > 0.01 || JSON.stringify([state.on, state.turn]) !== kept.st)) { tip = 2; guide(); }
  for (const L of LIMBS) { const r = rows.querySelector(`[data-l=${L}]`), u = use[L], f = u?.force ?? 0; r.classList.toggle('off', f < 0.005); r.querySelector('i').style.cssText = `width:${Math.min(100, f * 100)}%;background:#${useColour(u?.use ?? 0).getHexString()}`; r.querySelector('b').textContent = f < 0.005 && !o.set[L].hold ? 'free' : pct(f); const d0 = kept ? Math.round((f - (kept.use[L]?.force ?? 0)) * 100) : 0, e = r.querySelector('em'); e.hidden = !kept; e.textContent = d0 ? (d0 > 0 ? '+' : '\u2212') + Math.abs(d0) : 'same'; const k = r.querySelector('u'); k.hidden = !kept; if (kept) k.style.left = Math.min(100, (kept.use[L]?.force ?? 0) * 100) + '%'; }
  $('#loadh').textContent = drag ? 'Load right now' : o.set.phase === 'reach' ? 'Load at full stretch' : 'Load before the move';
  const hands = u => (u.LH?.force ?? 0) + (u.RH?.force ?? 0), H = hands(use); let s = `Hands ${pct(H)} of body weight.`; if (kept) { const d = Math.round((H - hands(kept.use)) * 100); s = d ? `Hands ${pct(H)}: ${Math.abs(d)} points ${d < 0 ? 'less' : 'more'} than the position you kept.` : `Hands ${pct(H)}, the same as the position you kept.`; } $('#sum').textContent = s;
}
// Idle muscles are one flat grey, so any colour at all means work. The list, the key and the figure share this scale.
const IDLE = 0.12, REST = new THREE.Color('#858c96'), RAMP = [[IDLE, '#f7c948'], [0.4, '#f58518'], [0.7, '#dd1f12'], [1, '#b00016']].map(([t, c]) => [t, new THREE.Color(c)]), ink = new THREE.Color();
function heat(v) { if (v < IDLE) return ink.copy(REST); let i = 1; while (i < RAMP.length - 1 && v > RAMP[i][0]) i++; const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i]; return ink.copy(c0).lerp(c1, Math.min(1, (v - t0) / (t1 - t0))); }
const work = (a, n, side) => (side && a[n + '_' + side]) ?? a[n] ?? 0; // trunk muscles are estimated once but drawn as a left and a right piece
// Working muscles that lie under others: while the ones on top idle, they turn to glass so the work shows.
const COVER = { 'erector-spinae': ['latissimus-dorsi', 'lower-trapezius', 'middle-trapezius', 'rhomboids'], brachialis: ['biceps-brachii'], 'quadratus-lumborum': ['latissimus-dorsi'], 'deep-hip-rotators': ['gluteus-maximus'], 'gluteus-medius': ['gluteus-maximus'], soleus: ['gastrocnemius-medial', 'gastrocnemius-lateral'], 'vastus-intermedius': ['rectus-femoris'], supraspinatus: ['upper-trapezius'] };
function paint(a) {
  const glass = (n, side) => Object.entries(COVER).some(([deep, tops]) => tops.includes(n) && work(a, deep, side) >= 0.35);
  for (const [n, list] of Object.entries(muscles.parts)) for (const p of list) { const v = work(a, n, p.side), on = v >= IDLE; p.mat.color.copy(heat(v)); p.mat.roughness = on ? 0.5 : 0.8; const g = !on && glass(n, p.side); if (p.mat.transparent !== g) { p.mat.transparent = g; p.mat.depthWrite = !g; p.mat.opacity = g ? 0.22 : 1; p.mat.needsUpdate = true; } p.mat.emissive.copy(p.mat.color).multiplyScalar(on ? 0.28 : 0); }
  const top = Object.entries(a).filter(([k, v]) => v >= IDLE && LABEL[k.replace(/_[LR]$/, '')]).sort((x, y) => y[1] - x[1]).slice(0, 6); $('#mlist').innerHTML = top.map(([k, v]) => `<li><span>${k.endsWith('_L') ? 'Left ' : k.endsWith('_R') ? 'Right ' : ''}${LABEL[k.replace(/_[LR]$/, '')].replace(/^./, c => /_[LR]$/.test(k) ? c.toLowerCase() : c)}</span><span class="bar"><i style="width:${v * 100}%;background:#${heat(v).getHexString()}"></i></span></li>`).join('') || '<li><span>Nothing working hard</span></li>';
}

// ---------- controls ----------
function setBusy(b) { busy = b; dirty = true; $('#go').disabled = b || off; for (const i of ['nu', 'nv', 'nn']) $('#' + i).disabled = off; $('#panel').inert = b; }
function sync() {
  $('#shake').hidden = !limited() || !!problem.hang; $('#reach').parentElement.hidden = !!problem.hang; if (problem.hang) hangsay(); document.querySelectorAll('#shake button').forEach(b => { const out = !state.on[b.dataset.v]; b.setAttribute('aria-pressed', out); b.textContent = out ? `Put ${b.dataset.v === 'LH' ? 'left' : 'right'} back` : `Shake out ${b.dataset.v === 'LH' ? 'left' : 'right'}`; });
  const f = $('#feet'), both = state.on.LF && state.on.RF; f.innerHTML = ['LF', 'RF'].map(L => `<button class="foot" data-f="${L}" aria-pressed="${sel === L}">${L === 'LF' ? 'Left' : 'Right'} foot: ${footName(L).replace(/^on /, '<span>on </span>')}</button>`).join('') + (both ? `<button class="quiet" id="off">Take <span>${sel === 'LF' ? 'left' : 'right'} foot </span>off<span> the wall</span></button>` : '');
  for (const [id, k] of [['turn', 'turn'], ['flag', 'flag'], ['arms', 'arms']]) document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state[k])); $('#flagset').disabled = both; $('#armset').hidden = !problem.hang; $('#toeset').hidden = !!problem.hang;
  $('#toeset legend').textContent = sel === 'LF' ? 'Left toes' : 'Right toes'; document.querySelectorAll('#toe button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === (state.toes?.[sel] ?? 'auto')));
  document.querySelectorAll('#hand button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state.move.limb));
  const leaps = !!jumpTo(); $('#go').textContent = leaps && state.move.to === jumpTo().id ? 'Jump' : 'Make the move'; document.documentElement.classList.toggle('leaping', leaps); if (leaps) $('#shift').open = true;
  const hi = Math.max(...['LH', 'RH'].map(L => holdOf(state.on[L])?.v ?? 0)), list = problem.holds.filter(h => (forHands(h) || h.id === state.move.to) && h.id !== state.on[state.move.limb] && (h.id !== state.on[state.move.limb === 'LH' ? 'RH' : 'LH'] || fitsTwo(h)) && (state.move.own && h.id === state.move.to /* dragged there, however far */ || (problem.way ? Math.min(...['LH', 'RH'].map(L => Math.abs(h.u - (holdOf(state.on[L])?.u ?? 9)))) < 1 : h.dyno && h === jumpTo() || Math.abs(h.v - hi) < 1.25))).sort((a, b) => problem.way ? a.u - b.u : a.v - b.v); if (!problem.hang && !list.some(h => h.id === state.move.to)) state.move = nextMove(problem, state.on, state.move.limb);
  $('#to').innerHTML = list.map(h => `<option value="${h.id}">${holdName(h).replace(/^./, c => c.toUpperCase())}${h.type === 'foot' ? '' : ', ' + HOLDS[h.type].name.toLowerCase() + (tiltOf(h) ? (Math.abs(tiltOf(h)) === 180 ? ' upside down' : ` turned ${tiltOf(h) > 0 ? 'right' : 'left'}`) : '')}${h.id === state.on[state.move.limb === 'LH' ? 'RH' : 'LH'] ? ', match' : ''}</option>`).join(''); $('#to').value = state.move.to;
  document.documentElement.classList.toggle('onway', !!problem.climb && run_?.moves > 0); guide();
  if (innerWidth <= 900 && ($('#panel').offsetHeight !== panelH || $('header').offsetHeight !== headH)) size();
  for (const [id, r] of Object.entries(rings)) { r.visible = true; r.material.color.set(state.on[sel] === id ? '#ffffff' : '#17191c'); } dirty = true;
}
function change(f) { if (busy || build.on) return; if (grounded) return open(problem); if (problem.hang && !$('#result').hidden) refuel(); energy.clock = true; off = false; setBusy(false); f(); state.nudge = [0, 0, 0]; for (const i of ['nu', 'nv', 'nn']) $('#' + i).value = 0; $('#result').hidden = true; sync(); settle(); }
function attach(L, id, st = state) { const other = (L[0] === 'L' ? 'R' : 'L') + L[1]; if (L[1] === 'F' && st.on[other] === id) { st.on[other] = null; st.flagAt = null; st.flag = 'side'; } st.on[L] = id; delete st.free?.[L]; }
$('#arms').onclick = e => e.target.dataset.v && change(() => state.arms = e.target.dataset.v);
const TOES = ['auto', 'in', 'wall', 'out'], TOE_SAY = { auto: 'turns by itself', in: 'toes in', wall: 'toes at the wall', out: 'toes out' };
function toe(L, v) { change(() => { state.toes = { ...state.toes, [L]: v === 'auto' ? undefined : v }; }); toast(`${NAME[L].replace(/^./, c => c.toUpperCase())}: ${TOE_SAY[v]}`); }
$('#toe').onclick = e => e.target.dataset.v && toe(sel, e.target.dataset.v);
function aim(m) { if (busy || off) return; state.move = { ...state.move, own: false, ...m }; $('#result').hidden = true; sync(); if (cur.set.phase === 'reach') settle(500); }
$('#hand').onclick = e => e.target.dataset.v && aim(problem.way ? nextMove(problem, state.on, e.target.dataset.v) : { limb: e.target.dataset.v }); $('#to').onchange = e => aim({ to: e.target.value });
// Putting a foot where the other one stands: the other foot hangs free, or the two trade places, or the free leg crosses. swaps lists them in that order.
const SWAPS = ['free', 'trade', 'back', 'inside'], taken = (L, id, st = state) => L[1] === 'F' && st.on[L === 'LF' ? 'RF' : 'LF'] === id;
function swap(L, id, how, st) { const old = st.on[L], other = L === 'LF' ? 'RF' : 'LF'; attach(L, id, st); if (how === 'trade' && old) st.on[other] = old; else if (how === 'back' || how === 'inside') st.flag = how; return st; }
async function bestSwap(L, id, base, from, first = 0) { for (const how of SWAPS.slice(first)) { if (how === 'trade' && !base.on[L]) continue; const st = swap(L, id, how, structuredClone(base)), r = await ask(st, 'start', from ? { from, starts: 2 } : {}); if (judge(solved(r.x, makeSetup(problem, st, 'start'))).ok) return how; } return 'free'; }
async function place(L, id) { if (busy || !taken(L, id)) return change(() => attach(L, id)); const how = await bestSwap(L, id, state, cur.x); if (!busy) change(() => swap(L, id, how, state)); }
$('#feet').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'off') change(() => { state.on[sel] = null; state.flagAt = null; }); else { sel = b.dataset.f; sync(); } };
$('#turn').onclick = e => e.target.dataset.v && change(() => state.turn = e.target.dataset.v); $('#flag').onclick = e => e.target.dataset.v && change(() => { state.flag = e.target.dataset.v; state.flagAt = null; });
let nudging = false, again = false; async function nudge() { if (busy) return; if (nudging) { again = true; return; } nudging = true; do { again = false; state.nudge = [+$('#nu').value / 100, +$('#nv').value / 100, +$('#nn').value / 100]; await settle(110, true); } while (again); nudging = false; } for (const i of ['nu', 'nv', 'nn']) $('#' + i).oninput = nudge;
for (const i of ['nu', 'nv', 'nn']) $('#' + i).onchange = async () => { while (nudging) await wait(20); if (!busy && !off && !start.v.ok) comeOff(start, ++seq); }; // let go of the slider somewhere impossible and you fall
$('#go').onclick = () => go(); $('#why').onclick = why; $('#again').onclick = async () => { if (busy) return; if (grounded) return open(problem); if (problem.hang && last?.ok) return startOver(); if (unbend(last)) return change(() => { state.arms = 'straight'; for (const [L, id] of Object.entries(problem.start.on)) if (L[1] === 'H') attach(L, state.on[L] ?? id); state.move = { ...problem.move }; }); if (off) { change(() => Object.assign(state, structuredClone(good))); return; } $('#result').hidden = true; if (problem.climb && last?.ok && !failed) return open(problem); if (cur.set.phase === 'reach') await settle(700); };
const startOver = async () => { while (busy) await wait(50); if (lesson) startLesson(); else open(problem.mine ? problem : PROBLEMS.indexOf(problem)); }; $('#restart').onclick = $('#over').onclick = startOver;
$('#faceon').onclick = () => { const t = controls.target, a = camera.position.clone().sub(t), s = new THREE.Spherical().setFromVector3(a), th = s.theta, ph = s.phi; run(300, k => { s.theta = th * (1 - ease(k)); s.phi = ph + (1.52 - ph) * ease(k); camera.position.copy(controls.target).add(a.setFromSpherical(s)); dirty = true; }); };
const SAY = c => c.k === 'turn' ? c.to === 'square' ? 'square your hips to the wall' : `turn your ${c.to} hip in to the wall` : c.k === 'off' ? `take your ${NAME[c.L]} off and ${{ side: 'let that leg hang out to the side', back: 'cross that leg behind', inside: 'cross that leg in front' }[c.to]}` : c.k === 'flag' ? { side: 'let your free leg hang out to the side', back: 'cross your free leg behind', inside: 'cross your free leg in front' }[c.to] : `put your ${NAME[c.k]} on ${holdName(holdOf(c.to))}`;
async function beta() { // tries nearby changes on the model climber until one works
  const b = $('#hint'), p = $('#result p'), st = structuredClone(off ? good : state), my = seq; const next = nextMove(problem, st.on); if (last?.why === 'reach' && st.move.own && st.move.to !== next.to) st.move = next; /* they reached for something too far: help with the next hold instead */ b.disabled = true; b.textContent = 'Working it out'; setBusy(true);
  if (jumpTo()) { const g = await findJump(problem, { ...st, move: nextMove(problem, st.on) }, async (s, phase) => { const r = await ask(s, phase, { starts: 2, evals: 900 }); return judge(solved(r.x, makeSetup(problem, s, phase))); }, 14); setBusy(false); b.disabled = false; b.textContent = 'Give me a hint'; if (my !== seq) return; clue.plan = [...(g?.plan ?? []).map(({ k, to, L }) => ({ k, to, L })), { k: 'hips', to: jumpTo().id }]; clue.level = 2; clue.off = false; return $('#again').click(); }
  const attempt = async (s, phase) => { const r = await ask(s, phase, { starts: 2, evals: 900 }), set = makeSetup(problem, s, phase); return judge(solved(r.x, set)); }, got = await findBeta(problem, st, attempt, 45); setBusy(false); b.disabled = false; b.textContent = 'Give me a hint'; if (my !== seq) return; if (got && !grounded) { clue.plan = [...got.plan.map(({ k, to, L }) => ({ k, to, L })), { k: st.move.limb, to: st.move.to }]; clue.level = 2; clue.off = false; return $('#again').click(); } // shown on the wall, one step at a time
  const to = holdName(holdOf(st.move.to)); b.hidden = true; const t = got && got.plan.map(SAY).join(', then '); p.textContent = !got ? `I couldn't find a way to ${to} from here with one or two changes. Try the other hand, or move your feet higher.` : !got.plan.length ? `${to[0].toUpperCase() + to.slice(1)} goes from your last position as it was.` : `Before you reach, ${t}.`;
}
$('#hint').onclick = () => { if (busy) return; if (problem.climb) return beta(); clue.level = Math.min(2, clue.level + 1); clue.off = false; if (unbend(last)) { $('#result').hidden = true; guide(); } else $('#again').click(); };
// ---------- hints on the wall ----------
// Nothing shows until you have failed a few times. Then the thing to change lights up, and after a few more tries so does the place to put it.
let tip = 0; const TIP = ['', 'This position is saved in light blue: its balance point and its arrows. Now move a foot or your hips.', 'Light blue is before. The small numbers show how much each hand and foot changed. Press Clear to stop.']; // the first time Compare is used: 1 once pressed, 2 once something has moved
const clue = { tries: 0, level: 0, plan: null, at: '', off: false }; let mark_ = null; // mark_: the spot on the wall to light up
const handsOn = () => problem.id + [state.on.LH, state.on.RH];
function forget() { Object.assign(clue, { tries: 0, level: 0, plan: null, at: '', off: false }); }
function tried(ok) { if (lesson) return; if (ok) return forget(); const at = problem.climb ? handsOn() : problem.id; if (clue.at !== at) { forget(); clue.at = at; } clue.tries++; if (!problem.climb && problem.hints) { const l = clue.tries >= MORE ? 2 : clue.tries >= HINT ? 1 : 0; if (l > clue.level) { clue.level = l; clue.off = false; } } }
const Foot = L => `your ${NAME[L]}`;
function order(c) { // one step in words, for the controls in use
  const d = drags(), to = c.to && holdOf(c.to), name = to && holdName(to);
  if (c.k === 'arms') return 'Press Straight under Arms.'; if (c.k === 'turn') return `Press ${{ square: 'Square', left: 'Left in', right: 'Right in' }[c.to]} under Hips.`;
  if (c.k === 'off' || c.k === 'flag') { const L = c.L ?? (state.on.LF ? 'RF' : 'LF'), where = c.to === 'side' ? 'out to' : 'across to'; return d ? `Drag ${Foot(L)} ${where} the yellow ring and let it hang.` : (state.on[L] ? `Take ${Foot(L)} off, then press ` : 'Press ') + `${{ side: 'To the side', back: 'Behind', inside: 'In front' }[c.to]} under Free leg.`; }
  if (c.k === 'hips') return jumpSay();
  if (c.k[1] === 'F') return d ? `Drag ${Foot(c.k)} to ${name}.` : `Press ${NAME[c.k].replace(/^./, a => a.toUpperCase())}, then tap ${name} on the wall.`;
  if (state.on[c.k] === null) return `Put your ${NAME[c.k]} back on ${name}.`; return d ? `Now reach: drag your ${NAME[c.k]} to ${name}.` : `Now reach: choose ${NAME[c.k].replace(/^./, a => a.toUpperCase())}, then press Make the move.`;
}
// Holds are only named on the wall. Where to go next is for you to find: it shows as a last resort, once a hint has got that far, and in the tutorial.
function name_() {
  if (build.on) return; // the builder names its own
  const tell_ = !build.on && !problem.hang && (lesson || clue.level > 1 && !clue.off), plan = tell_ && !lesson ? (problem.climb ? clue.plan : lessonPlan(problem, state)) ?? [] : [], hi = Math.max(...['LH', 'RH'].map(L => holdOf(state.on[L])?.v ?? 0));
  const to = plan.findLast(c => c.k[1] === 'H')?.to ?? state.move.to; // what the hint is about, wherever you were aiming
  for (const l of labels) { const foot = plan.find(c => (c.k === 'LF' || c.k === 'RF') && c.to === l.id && state.on[c.k] !== l.id), t = tell_ && !l.foot && l.id === to; if (!l.foot) l.s.hidden = !t && (l.id === state.on.LH || l.id === state.on.RH || !problem.way && holdOf(l.id).v < hi); l.s.textContent = t ? holdOf(l.id).dyno ? 'Jump here' : 'Reach here' : foot ? `${foot.k === 'LF' ? 'Left' : 'Right'} foot here` : l.tag; l.s.className = t || foot ? 'tgt' : l.id === 'top' ? 'end' : ''; }
}
function guide() {
  if (clue.plan && clue.at !== handsOn() && problem.climb) forget(); // moved on: that hint is used up
  const on = clue.level && !clue.off && !lesson && !build.on && !off && $('#result').hidden, plan = on && (problem.climb ? clue.plan : lessonPlan(problem, state)), c = plan ? nextStep(plan, state) : null, two = clue.level > 1, had = !$('#clue').hidden; const text0 = $('#clue p').textContent, tell_ = tip && !lesson && !build.on && $('#result').hidden; mark_ = null; $('#clue').hidden = !c && !tell_; $('#noclue').textContent = tell_ ? 'Got it' : 'Hide hint'; document.documentElement.classList.toggle('clued', !!c || !!tell_);
  for (const e of document.querySelectorAll('#panel .lit')) e.classList.remove('lit'); if (!lesson) for (const k of HANDLES) dots[k].classList.remove('show');
  if (c) {
    const L = c.k === 'off' ? c.L : c.k === 'flag' ? state.on.LF ? 'RF' : 'LF' : c.k, w = wallFrame(problem.angle), t = holdOf(c.to), stand = L[1] === 'F' && holdOf(state.on[L === 'LF' ? 'RF' : 'LF']), last_ = plan.at(-1) === c, reaching = L[1] === 'H';
    $('#clue p').textContent = two || last_ && !problem.climb && plan.length > 1 ? order(c) : problem.hints[Math.min(1, problem.hints.length - 1)];
    if (c.k === 'hips') dots.hips.classList.add('show'); if (L.length === 2) { dots[L].classList.add('show'); if (two) { if (t) mark_ = onWall(w, t.u, t.v, 0.05); else if (stand) mark_ = onWall(w, ...flagSpot(L, c.to, stand), 0.05); } }
    const box = c.k === 'arms' ? '#arms' : c.k === 'turn' ? '#turn' : (c.k === 'off' || c.k === 'flag') && !drags() ? '#flag' : reaching && !drags() ? '#hand' : null, e = box && $(two ? `${box} [data-v=${c.k === 'LH' || c.k === 'RH' ? c.k : c.to}]` : box);
    if (e) { e.classList.add('lit'); if (away_.bot) { away_.bot = false; panels(); } }
  }
  if (tell_) $('#clue p').textContent = TIP[tip];
  name_(); dirty = true; if (had !== (!!c || !!tell_) || $('#clue p').textContent !== text0) size();
}
$('#noclue').onclick = () => { if (tip) { tip = 0; keep_.set('compared', '1'); } else clue.off = true; guide(); };
new MutationObserver(() => guide()).observe($('#result'), { attributes: true, attributeFilter: ['hidden'] });
$('#keep').onclick = () => { if (!cur) return; kept = kept ? null : { o: structuredClone(cur.o), use: cur.use, st: JSON.stringify([state.on, state.turn]) }; overlay.keep(kept?.o); $('#keep').textContent = kept ? 'Clear' : 'Compare'; tip = kept && !keep_.get('compared') ? 1 : 0; panel(cur.o, cur.use); guide(); size(); dirty = true; };
$('#tf').onchange = e => { show.forces = e.target.checked; keep_.set('arrows', show.forces ? '' : '0'); draw(cur.x, cur.set); }; $('#tc').onchange = e => { show.cog = e.target.checked; draw(cur.x, cur.set); };
let wanted = showing; const jobs = {}; // one load each, however often the button is pressed; the last button pressed wins
const visible = () => { for (const [k, f] of Object.entries(figures)) f.object.visible = k === showing && !build.on; };
const figure = k => jobs[k] ??= (k === 'muscle' ? loadMuscles(phys) : loadClimber(k, k === 'man' ? undefined : phys)).then(f => { f.object.visible = false; scene.add(f.object); figures[k] = f; if (k === 'muscle') muscles = f; }, e => { delete jobs[k]; throw e; });
async function wear(v) { wanted = v; const b = $(`#skinseg [data-fig=${v}]`), name = { man: 'Male', woman: 'Female', muscle: 'Muscles' }[v]; if (!figures[v]) { b.textContent = 'Loading'; try { await figure(v); } catch (err) { console.error(err); b.textContent = 'Failed'; setTimeout(() => b.textContent = name, 3000); return; } b.textContent = name; } if (wanted !== v || showing === v) return;
  showing = v; if (v !== 'muscle') keep_.set('figure', v); document.querySelectorAll('#skinseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.fig === v)); visible(); $('#muscles').hidden = v !== 'muscle'; if (cur) draw(cur.x, cur.set); }
$('#skinseg').onclick = e => { if (e.target.dataset.fig) wear(e.target.dataset.fig); };
const ray = new THREE.Raycaster(), down = {}; renderer.domElement.addEventListener('pointerdown', e => Object.assign(down, { x: e.clientX, y: e.clientY })); renderer.domElement.addEventListener('pointerup', e => { if (busy || build.on || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); if (mode === 'drag') return; const hit = ray.intersectObjects(holdsG.children.filter(o => o.userData.pick))[0]; if (!hit) return; const id = hit.object.userData.pick; if (!forHands(holdOf(id))) place(sel, id); else if (id !== state.on[state.move.limb]) { const no = refuse(state.move.limb, holdOf(id)); if (no) toast(no); else aim({ to: id }); } });
// ---------- dragging a hand, a foot or the hips ----------
// The grabbed part follows the pointer at once; the rest of the body is re-solved in the background and eased in.
const HANDLES = ['LH', 'RH', 'LF', 'RF', 'hips'], SNAP = 0.13, plane = new THREE.Plane(), hitP = new THREE.Vector3(), dots = {};
for (const k of HANDLES) { const d = dots[k] = document.createElement('i'); d.className = 'grab ' + (k === 'hips' ? 'hips' : ''); $('#handles').append(d); }
const aimDot = document.createElement('i'); aimDot.className = 'aim-at'; aimDot.hidden = true; $('#handles').append(aimDot);
const handleAt = k => k === 'hips' ? cur.o.com : k[1] === 'H' ? cur.set[k].p : cur.o['toe' + k[0]];
const toScreen = p => { v3.set(...p).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
function grabbed(e, early) { if (build.on || mode === 'buttons' || !cur || busy || off || !early && cur.set.phase === 'reach') return null; const R = e.pointerType === 'mouse' ? 30 : 60; let best = null; for (const k of HANDLES) { const [x, y] = toScreen(handleAt(k)), d = Math.hypot(x - e.clientX, y - e.clientY) + (k === 'hips' ? 6 : 0); if (d < R && (!best || d < best.d)) best = { k, d, off: [x - e.clientX, y - e.clientY] }; } return best; }
function under(e) { ray.setFromCamera(new THREE.Vector2((e.clientX + drag.off[0]) / innerWidth * 2 - 1, 1 - (e.clientY + drag.off[1]) / innerHeight * 2), camera); return ray.ray.intersectPlane(plane, hitP) ? hitP.toArray() : null; }
let told = 0; const el = renderer.domElement, stop = e => { e.stopImmediatePropagation(); e.preventDefault(); };
el.addEventListener('pointerdown', e => {
  if (drag) { if (e.pointerType !== 'touch' || drag.moved > 0.06) return stop(e); const d = drag; drag = null; dots[d.k].classList.remove('on'); showRings(null); $('#live').hidden = true; seq++; state = d.from; sync(); settle(260); controls._onPointerDown(d.ev); return; } /* a second finger straight after the first: they meant to turn the view */ if (e.button) return; const g = grabbed(e); if (!g) { if (problem.climb && $('#result').hidden && grabbed(e, true)) stop(e); return; } /* still settling after a catch: a grab that comes too soon does nothing, rather than turning the view */ energy.clock = true; stop(e); el.setPointerCapture(e.pointerId); seq++; $('#result').hidden = true;
  const w = cur.set.wall, k = g.k, n = k === 'hips' ? new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).negate() : new THREE.Vector3(...w.N), at = handleAt(k); plane.setFromNormalAndCoplanarPoint(n, new THREE.Vector3(...at));
  drag = { k, id: e.pointerId, ev: e, off: g.off, from: structuredClone(state), x: [...cur.x], x0: [...cur.x], p0: at, uv: [dot(at, w.U), dot(at, w.V)], home: start.home ?? cur.x.slice(0, 3), nudge: [...state.nudge], moved: 0, sunk0: sunk(cur.o), strain0: strain(cur), hold: null, n: 0, want: null, v: null }; if (k[1] === 'F') { sel = k; sync(); }
  showRings(k); dots[k].classList.add('on'); el.style.cursor = 'grabbing'; dirty = true;
}, { capture: true });
el.addEventListener('pointermove', e => {
  if (!drag) { if (e.pointerType === 'touch' && e.isPrimary && !build.on && told < 3 && controls._pointers.length === 1 && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 40) { told++; toast('Use two fingers to turn the view'); } if (e.pointerType === 'mouse' && !e.buttons) el.style.cursor = grabbed(e) ? 'grab' : ''; return; } stop(e); if (e.pointerId !== drag.id) return; const p = under(e); if (!p) return; const w = cur.set.wall, d = sub(p, drag.p0); drag.moved = Math.max(drag.moved, Math.hypot(...d));
  if (drag.k === 'hips') { const q = [dot(d, w.U), dot(d, w.V), dot(d, w.N)], l = [0.45, 0.45, 0.35]; if (jumpTo()) { const now = performance.now(); drag.low = Math.min(drag.low ?? 9, dot(cur.o.com, w.V)); (drag.trail ??= []).push([now, q[0], q[1]]); drag.trail = drag.trail.filter(a => now - a[0] < 130); } state.nudge = drag.nudge.map((v, i) => Math.max(-l[i], Math.min(l[i], v + q[i]))); }
  else { let uv = [dot(p, w.U), dot(p, w.V)], best = null; uv = [Math.max(-3.8, Math.min(3.8, uv[0])), Math.max(0.05, Math.min(problem.height + 0.4, uv[1]))]; for (const h of problem.holds) { const dd = away(h, ...uv); if (dd < SNAP && (!best || dd < best.dd)) best = { h, dd }; } drag.no = best && refuse(drag.k, best.h); if (drag.no) best = null; drag.hold = best?.h.id ?? null; drag.uv = best ? [best.h.u, best.h.v + 0.02] : uv; }
  drag.want = 1; drag.rest = 0; pump();
}, { capture: true });
const refuse = (k, h) => k[1] === 'F' ? (h.id === state.on.LH || h.id === state.on.RH) && 'Your hand is on that hold' : h.id === state.on.LF || h.id === state.on.RF ? 'Your foot is on that hold' : h.id === state.on[k === 'LH' ? 'RH' : 'LH'] && !fitsTwo(h) && 'Too small for two hands';
const liveState = () => { const s = structuredClone(state); if (drag.k[1] === 'F' && drag.hold) { if (taken(drag.k, drag.hold)) swap(drag.k, drag.hold, SWAPS[drag.swap ?? 0], s); else { drag.swap = 0; attach(drag.k, drag.hold, s); } } else if (drag.k !== 'hips') s.drag = { limb: drag.k, at: drag.uv }; return s; };
const strain = s => Math.max(...bodyAngles(s.o).filter(a => !a[1] || s.set.contacts.some(c => c.id === a[1]) || a[1] === s.set.drag?.limb).map(pastLimit)); // degrees past what a body does
const SINK = 0.025, sunk = o => Math.max(...clashes(o).map(([, what, d, need]) => need - d + (what === 'wall' ? 0.01 : 0))), walled = o => clashes(o).some(([, what, d, need]) => what === 'wall' && need - d > 0.015); // metres one part may press into another before a drag stops
async function pump() { // one solve at a time, always for the newest pointer position
  const d = drag; if (!d || d.solving) return; d.solving = true;
  while (drag === d && d.want) { d.want = 0; const st = liveState(), r = await ask(st, 'start', { from: d.x, evals: 260, live: ++d.n }, d.home); if (drag !== d) return; const set = makeSetup(problem, st, 'start'); set.home = d.home; const s = solved(r.x, set); d.block = sunk(s.o) > Math.max(SINK, d.sunk0) ? walled(s.o) ? 'The wall is in the way' : 'Your body is in the way' : strain(s) > Math.max(LIMIT.body, d.strain0) ? 'Your body can\'t go that far' : ''; if (!d.block) { d.x = r.x; d.v = judge(s); if (d.k === 'hips') d.clean = st.nudge; } d.v ??= judge(s); d.settle = 5; status(d.v, d); d.rest = d.want ? 0 : (d.rest ?? 0) + 1; if (!d.want && !d.v.ok && d.rest >= 2 && d.k[1] === 'F' && d.hold && taken(d.k, d.hold) && (d.swap ?? 0) < SWAPS.length - 1) { d.swap = (d.swap ?? 0) + 1; d.rest = 0; d.want = 1; } // that way can't be held: try the next
    if (!d.want && d.rest < (d.v.ok && !d.block ? 3 : 14)) d.want = 1; }
  d.solving = false;
}
function follow() { // every frame while dragging
  const st = liveState(), set = makeSetup(problem, st, 'start'); set.home = drag.home; const k = calm ? 1 : 0.38, x = cur.x.map((v, i) => v + (drag.x[i] - v) * k); if (drag.k === 'hips') for (let i = 0; i < 3; i++) x[i] = cur.x[i] + (drag.x[i] - cur.x[i]) * 0.6; const s = solved(x, set); if (sunk(s.o) > Math.max(SINK, drag.sunk0) || strain(s) > Math.max(LIMIT.body, drag.strain0)) return; draw(x, set); // the body is in the way: stay at the last clean position
}
function status(v, d) { const t = $('#live'), no = d.no || (v?.why === 'reach' ? '' : d.block), bad = !v.ok || !!no; if (no) { t.hidden = false; t.classList.add('bad'); t.textContent = no; return; } t.hidden = false; t.classList.toggle('bad', bad); t.textContent = !bad ? (d.k === 'hips' ? 'Holding' : d.hold ? 'Let go to grab this hold' : d.k[1] === 'H' ? 'Balanced on the other holds' : 'Balanced: let go to press here') : { swing: 'Swinging open', reach: 'Out of reach', peel: NAME[v.limb] + ' peeling off', grip: NAME[v.limb] + ' overloaded', body: 'Too far for a body', shoulder: 'Shoulder giving out', clash: 'Your body is in the way', leg: NAME[v.limb]?.replace('foot', 'leg') + " can't bend that way", arm: (v.limb ? NAME[v.limb].replace('hand', 'arm') : 'Arm') + ' giving out', hands: 'No hands on', feet: 'No feet on' }[v.why].replace(/^./, c => c.toUpperCase()); }
function showRings(k) { for (const [id, r] of Object.entries(handRings)) r.visible = k?.length === 2 && id !== state.on[k] && (k[1] === 'H' || (id !== state.on.LH && id !== state.on.RH)); dirty = true; }
async function release(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return; stop(e); const d = drag, k = d.k; drag = null; dots[k].classList.remove('on'); showRings(null); $('#live').hidden = true; el.style.cursor = ''; const my = ++seq;
  if (!cancelled && d.moved < 0.02 && k[1] === 'F' && !d.from.on[k] && d.from.flag !== 'side') { state = d.from; state.flag = state.flag === 'back' ? 'inside' : 'back'; sync(); toast(state.flag === 'back' ? 'Leg crossed behind' : 'Leg crossed in front'); return settle(420); }
  if (!cancelled && d.moved < 0.02 && k[1] === 'F' && d.from.on[k] && mode !== 'both') { state = d.from; sel = k; return toe(k, TOES[(TOES.indexOf(state.toes?.[k] ?? 'auto') + 1) % 4]); } // in drag mode, tapping a standing foot turns it
  if (!cancelled && k === 'hips' && jumpTo() && d.trail?.length > 1) { const a = d.trail[0], b = d.trail.at(-1), dt = Math.max(0.03, (performance.now() - a[0]) / 1000), f = [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt]; if (f[1] > 0.45 || f[1] > 0.1 && Math.hypot(...f) > 0.9) { state.nudge = [0, 0, 0]; if (!ready()) { zero(); sync(); toast('Put both hands and both feet on to jump'); return settle(420); } return jump(d.low, f); } } // pulled down and flicked up or away to a side: jump
  if (!cancelled && d.block && !d.no && k[1] === 'F' && d.hold && d.hold !== d.from.on[k] && !taken(k, d.hold)) { // the rough pose under your finger looked blocked, worst on a slow phone: work it out properly before saying no
    const st = structuredClone(d.from); attach(k, d.hold, st); st.nudge = [0, 0, 0]; setBusy(true); const r = await ask(st, 'start'); setBusy(false); if (my !== seq) return; if (judge(solved(r.x, makeSetup(problem, st, 'start'))).ok) d.block = ''; }
  if (!cancelled && d.block && k === 'hips') state.nudge = d.clean ?? d.from.nudge; // hips stay where they last fitted
  else if (!cancelled && d.block && d.moved >= 0.02 && !(k[1] === 'H' && d.hold)) d.no ||= d.block; // a hand let go on a hold is always tried in full, so you are told why it fails
  if (!cancelled && d.no) { state = d.from; sync(); toast(d.no); return settle(420); } // refused: back to where it was, never a hand that only looks as if it is on
  if (cancelled || d.moved < 0.02) { state = d.from; sync(); return settle(260); } // a tap, or the system took the touch away: nothing changes
  if (k === 'hips') { for (const [i, id] of ['nu', 'nv', 'nn'].entries()) $('#' + id).value = state.nudge[i] * 100; }
  else if (d.hold && d.hold === d.from.on[k]) { sync(); return settle(260); }
  else if (problem.hang && k[1] === 'H' && d.hold) { attach(k, d.hold); state.nudge = [0, 0, 0]; zero(); sync(); return settle(420); }
  else if (k[1] === 'H' && d.hold) { state.nudge = [0, 0, 0]; zero(); state.move = { limb: k, to: d.hold, own: true }; sync(); return go(cur.x); } // the same move as the button, made by hand
  else {
    if (k[1] === 'F' && !d.hold && d.v) { const st = { ...structuredClone(d.from), drag: { limb: k, at: d.uv } }, set = makeSetup(problem, st, 'start'), r = await ask(st, 'start', { from: cur.x, starts: 1 }, d.home); if (my !== seq) return; const s = solved(r.x, set); s.v = judge(s); if (!s.v.ok) { state.on[k] = null; state.flagAt = d.uv; sync(); start = s; return comeOff(s, my, true); } }
    if (d.hold && taken(k, d.hold)) { const how = await bestSwap(k, d.hold, state, cur.x, d.swap ?? 0); if (my !== seq) return; swap(k, d.hold, how, state); }
    else if (d.hold) attach(k, d.hold);
    else if (k[1] === 'H') { run_.let = d.from.on[k] ?? run_.let; state.on[k] = null; const w = cur.set.wall, short = cur.o.gap[k], to = short > 0.01 ? add(cur.o['hand' + k[0]], mul(w.V, 0.1)) : null; (state.free ??= {})[k] = to ? [dot(to, w.U), dot(to, w.V)] : d.uv; }
    else { const other = k === 'LF' ? 'RF' : 'LF', st = state.on[other] && problem.holds.find(h => h.id === state.on[other]); state.on[k] = null; const crossed = st && (k === 'LF' ? d.uv[0] > st.u : d.uv[0] < st.u); state.flag = crossed ? (state.flag === 'inside' ? 'inside' : 'back') : 'side'; state.flagAt = d.uv; }
    state.nudge = [0, 0, 0]; for (const i of ['nu', 'nv', 'nn']) $('#' + i).value = 0;
  }
  sync();
  if ((!state.on.LF && !state.on.RF) || (!state.on.LH && !state.on.RH)) { const s = { x: cur.x, set: cur.set, o: cur.o }; s.v = judge({ ...s, set: { ...cur.set, contacts: cur.set.contacts.filter(c => state.on[c.id]) } }); start = s; return comeOff(s, my, true); }
  await settle(260, k === 'hips');
  if (k === 'hips' && seq === my + 1 && !start.v.ok) comeOff(start, ++seq, true);
}
el.addEventListener('pointerup', e => release(e), { capture: true }); el.addEventListener('pointercancel', e => release(e, true), { capture: true });

const steep = p => p.angle > 28 ? 'steep overhang' : p.angle > 14 ? 'overhang' : p.angle > 5 ? 'slight overhang' : p.angle < -3 ? 'slab, leaning away from you' : 'near vertical';
// Lessons and climbs are separate lists. A tick marks the ones you have done.
const doneList = () => (keep_.get('done') ?? '').split(' ').filter(Boolean), markDone = () => { if (!problem.climb) won = true; const d = doneList(); if (!d.includes(problem.id)) { keep_.set('done', [...d, problem.id].join(' ')); menu(); } };
function menu() {
  const kind = build.on || problem.mine ? 'mine' : problem.climb ? 'climb' : 'lesson', id = build.on ? build.wall.id : problem.id; $('#mine').hidden = kind !== 'mine' || build.on; for (const b of $('#kind').children) b.setAttribute('aria-pressed', b.dataset.kind === kind);
  if (kind === 'mine') { $('#pick').replaceChildren(...walls.all.map(w => new Option((w.grade ? w.grade + '  ' : '') + w.name + (doneList().includes(w.id) ? '  ✓' : ''), w.id)), new Option('+ New wall', 'new')); $('#pick').value = id; return; } // names are typed by people, so never as HTML
  const d = doneList(), opt = (p, n) => `<option value="${PROBLEMS.indexOf(p)}">${p.climb ? p.grade + '  ' : n + 1 + '. '}${p.name}${d.includes(p.id) ? '  ✓' : ''}</option>`, group = (n, l) => `<optgroup label="${n}">${l.map(opt).join('')}</optgroup>`;
  $('#pick').innerHTML = problem.climb ? group('Boulders, going up', CLIMBS.filter(p => !p.rope && !p.way)) + group('Boulders, going sideways', CLIMBS.filter(p => p.way)) + group('On a rope', CLIMBS.filter(p => p.rope)) : LESSONS.map(opt).join(''); $('#pick').value = PROBLEMS.indexOf(problem);
}
// the button shows only where the server can receive it: the deploy sets VITE_FEEDBACK when the repository variable FEEDBACK is 1
if (import.meta.env.DEV || import.meta.env.VITE_FEEDBACK) feedback(() => `${problem?.climb ? problem.grade + ' ' : ''}${problem?.name}, ${mode}, ${innerWidth}x${innerHeight}`);
const lastOpen = {}; $('#kind').onclick = e => { const k = e.target.dataset.kind; if (!k || busy || k === (build.on || problem.mine ? 'mine' : problem.climb ? 'climb' : 'lesson')) return; if (lesson) endLesson(); if (k === 'mine') { const w = walls.get(lastOpen.mine) ?? walls.all.at(-1); return w ? editWall(w) : newWall(); } const d = doneList(), l = k === 'climb' ? CLIMBS : LESSONS; open(lastOpen[k] ?? PROBLEMS.indexOf(l.find(p => !d.includes(p.id)) ?? l[0])); };
$('#onward').onclick = () => { if (busy) return; if (problem.climb) return $('#limit [data-v="1"]').click(); const n = LESSONS[LESSONS.indexOf(problem) + 1] ?? CLIMBS[0]; open(PROBLEMS.indexOf(n)); };
$('#pick').onchange = e => { const v = e.target.value; if (!busy && v === 'new') return newWall(); if (!busy && walls.get(v)) return build.on ? editWall(walls.get(v)) : open(playable(walls.get(v))); if (busy && problem.mine) return menu(); if (busy) e.target.value = PROBLEMS.indexOf(problem); else open(+v); };
// ---------- your own walls ----------
const keep_ = { get(k) { try { return localStorage.getItem('climb-lab.' + k); } catch { return null; } }, drop(k) { try { localStorage.removeItem('climb-lab.' + k); } catch { /* nothing kept */ } }, set(k, v) { try { localStorage.setItem('climb-lab.' + k, v); } catch { /* private browsing: just not remembered */ } } };
show.forces = $('#tf').checked = keep_.get('arrows') !== '0'; // the arrows stay off for people who switched them off
function layHolds(p, seed) { // puts a wall's holds, rings and labels up
  controls.maxDistance = Math.max(7, (p.height + 0.9) * 1.62); gym.tilt(p.angle); gym.rise(p.height + (build.on ? 1.3 : 0.45)); if (holdsG) { holdsG.removeFromParent(); holdsG.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } holdsG = new THREE.Group(); gym.wall.add(holdsG); rings = {}; handRings = {}; $('#labels').innerHTML = ''; labels = [];
  p.holds.forEach((h, k) => { const face = h.type === 'face', m = face ? new THREE.Object3D() : holdMesh(h.type, p.colour, k + 3 + seed * 9, bulk(h)), foot = h.type === 'foot' || face, at = surface(p.volumes, h.u, h.v), [su, sv, sn] = lay(at.n, [...sit(h), 0]), hu = h.u + su, hv = h.v + sv, hn = at.d + sn, lean = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...at.n)); m.position.set(hu, hv, hn); m.quaternion.copy(lean).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -tiltOf(h) * Math.PI / 180)); holdsG.add(m); const tag = foot ? h.id.slice(1) : h.id === 'top' ? h.end ? 'Finish' : h.dyno && !p.dyno ? 'Top, jump' : 'Top' : h.id.toUpperCase() + (h.dyno ? ', jump' : '');
    const r = new THREE.Mesh(foot ? new THREE.RingGeometry(0.082, 0.092, 48) : new THREE.RingGeometry(0.115, 0.125, 48), new THREE.MeshBasicMaterial({ color: foot ? '#17191c' : '#ffffff' })); r.position.set(hu, hv, hn).addScaledVector(new THREE.Vector3(...at.n), 0.004); r.quaternion.copy(lean); r.visible = foot; holdsG.add(r); (foot ? rings : handRings)[h.id] = r;
    const pick = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(hu, hv, hn + 0.03); if (h.type === 'rail') for (const o of [r, pick]) { o.quaternion.copy(m.quaternion); o.scale.x = 2.1; } pick.userData.pick = h.id; holdsG.add(pick);
    if (face && h.volume != null) return; const s = document.createElement('span'); s.textContent = tag; $('#labels').append(s); labels.push({ s, id: h.id, tag, foot, p: new THREE.Vector3(hu + (foot ? 0.11 : 0.12), hv - 0.02, hn + 0.05) }); });
  for (const o of p.volumes ?? []) { const m = volumeMesh(o); m.position.set(o.u, o.v, 0); holdsG.add(m); }
  document.documentElement.style.setProperty('--c', p.colour); dirty = true;
}
let away0 = null; function building(on) { controls.enablePan = on; controls.minDistance = on ? 1.1 : 1.8; controls.touches.TWO = on ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE; /* two fingers move along a wall being built, rather than turning it */ if (on) { away0 ??= { ...away_ }; away_.top = away_.bot = false; panels(); } else if (away0) { Object.assign(away_, away0); away0 = null; panels(); } /* the builder starts with its tools out, then the panels go back to how you had them */ document.documentElement.classList.toggle('building', on); $('#build').hidden = !on; if (!on) $('#layer').hidden = true; for (const q of ['#panel', '#loads', '#handles']) $(q).hidden = on; for (const [k, f] of Object.entries(figures)) f.object.visible = !on && k === showing; overlay.g.visible = !on; if (on) { rope.visible = knot.visible = false; $('#result').hidden = $('#live').hidden = true; } }
const playable = w => toProblem(w);
// The straightened photo a wall was made from, shown behind its holds in the builder. Kept small in this browser; it isn't part of a shared link.
let back = null; const photos = new Map();
function backdrop(id, on) { if (back) { back.removeFromParent(); back.geometry.dispose(); back.material.map.dispose(); back.material.dispose(); back = null; dirty = true; } const p = id && (photos.get(id) ?? walls.photo(id)); if (!p) return false; if (on) { const t = new THREE.TextureLoader().load(p.src, () => dirty = true); t.colorSpace = THREE.SRGBColorSpace; back = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); back.position.set(0, p.h / 2 + (Number.isFinite(p.lift) ? p.lift : 0), 0.002); gym.wall.add(back); } return true; }
const photo = photoScreen(r => { if (busy) return; const n = walls.all.length + 1, w = { ...starter(n), name: `Photo wall ${n}`, colour: r.colour, holds: r.holds.map(h => ({ ...h, u: Math.round(h.u * 100) / 100, v: Math.round(h.v * 100) / 100 })) }; photos.set(w.id, r.photo); walls.save(w); const kept = walls.setPhoto(w.id, r.photo), m = missing(w);
  editWall(w, `${m ? m + ' ' : ''}The hold types are guesses from their outlines. Tap a hold to change it, drag it to move it, and set the steepness${innerWidth <= 900 ? ' in Wall settings' : ''}.${r.left ? ` ${r.left} patches were left out.` : ''}${kept ? '' : ' The photo is too big to keep here, so it will be gone after a reload.'}`); });
$('#snap').onclick = () => busy || photo.pick();
function editWall(w, words) { if (busy) return; if (lesson) endLesson(); seq++; drag = null; off = false; cur = null; build.close(); lastOpen.mine = w.id; building(true); build.open(w, words); size(); build.on && lookAt(0); menu(); }
function newWall() { const w = starter(walls.all.length + 1); walls.save(w); editWall(w); }
async function share(w) { const url = location.origin + location.pathname + '#wall=' + toLink(w); try { await navigator.clipboard.writeText(url); return 'Link copied. Anyone who opens it gets their own copy of this wall.'; } catch { $('#ldtext').value = url; $('#ld').showModal(); $('#ldtext').select(); return 'Copy the link from the box.'; } }
$('#ldclose').onclick = () => $('#ld').close(); $('#edit').onclick = () => { const w = walls.get(problem.id); if (w) editWall(w); }; $('#share').onclick = () => { const w = walls.get(problem.id); if (w) share(w).then(t => toast(t.split('.')[0])); };
let eye = 0, eyeX = 0; function lookAt(d) { // builder view: face on, wide enough for the wall, or stepped up and down it
  const h = problem.height, small = innerWidth <= 900, tan = Math.tan(camera.fov * Math.PI / 360), top = h + 0.95, panelTop = small ? $('#build').getBoundingClientRect().top : innerHeight, free = small ? Math.max(0.25, (panelTop - $('header').getBoundingClientRect().bottom) / innerHeight) : 1, wide = small ? 1 : Math.max(0.4, 1 - 340 / innerWidth);
  if (d) { eye = controls.target.y / Math.cos(problem.angle * Math.PI / 180); eyeX = controls.target.x; } /* step on from wherever two fingers left the view */
  if (problem.way) { eye = Math.min(top, 3.6) / 2; eyeX = d ? Math.max(-3, Math.min(3, eyeX + d * 0.8)) : small ? holdOf('a')?.u * 0.6 || 0 : 0; } else if (!d) eyeX = 0;
  if (problem.way) { /* set above */ } else if (!d) eye = Math.min(top, 3.6) / 2; else eye = Math.max(0.9, Math.min(top - 0.4, eye + d * 0.9)); const dist = Math.max(2.6, Math.min(controls.maxDistance, Math.max(Math.min(top, 3.6) / 2 / (tan * free), Math.max(1.55, ...(problem.way ? [] : problem.holds.map(h => Math.abs(h.u) + 0.2))) / (tan * camera.aspect * wide)))), a = problem.angle * Math.PI / 180, z = eye * Math.sin(a), y = eye * Math.cos(a);
  const off_ = d ? camera.position.clone().sub(controls.target) : new THREE.Vector3(0, 0, dist); controls.target.set(eyeX, y, z); camera.position.copy(controls.target).add(off_); gym.light(y, eyeX); controls.update(); dirty = true;
}
const keepIn = () => { const t = controls.target, dx = Math.max(-3.2, Math.min(3.2, t.x)) - t.x, dy = Math.max(0.3, Math.min(problem.height + 0.9, t.y)) - t.y; if (dx || dy) { t.x += dx; t.y += dy; camera.position.x += dx; camera.position.y += dy; } }; // two fingers can move along the wall being built, not off it
const walls = shelf(keep_), wallHit = new THREE.Vector3(), wallPlane = new THREE.Plane();
const build = builder({ canvas: el, shelf: walls, share, look: lookAt, explain: v => explainStart(v),
  show(p, chosen) { problem = p; layHolds(p, 7); if (back) holdsG.traverse(o => { if (o.material?.visible && o.isMesh && o.geometry.type !== 'RingGeometry') o.material.visible = false; }); /* over the photo, a ring marks each hold and the photo shows what it is */ for (const [id, r] of Object.entries({ ...rings, ...handRings })) { r.visible = id === chosen || !!back; r.material.color.set(back && id === chosen ? '#ffd23f' : '#ffffff'); } for (const l of labels) { l.s.className = l.id === chosen ? 'tgt' : ''; l.s.textContent = l.id === 'top' ? l.tag : ['LH', 'RH'].some(k => p.start.on[k] === l.id) ? 'Start' : l.foot ? '' : l.tag; l.s.hidden = !l.s.textContent; } menu(); },
  words: c => SAY(c), resize: () => size(), backdrop, photo: () => busy || photo.pick(),
  slide(i, h) { const [a, b] = sit(h); for (const o of holdsG.children.slice(i * 3, i * 3 + 3)) o.position.set(h.u + a, h.v + b, o.position.z); labels[i].p.set(h.u + a + (labels[i].foot ? 0.11 : 0.12), h.v + b - 0.02, 0.05); dirty = true; }, // while dragging: move one hold without rebuilding the wall
  tilt(a) { gym.tilt(a); dirty = true; }, pass: ev => controls._onPointerDown(ev),
  screen(u, v, d) { v3.set(u, v, d).applyMatrix4(gym.wall.matrixWorld).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; },
  free() { const small = innerWidth <= 900, low = $('#build').getClientRects()[0], left = $('header').getBoundingClientRect(); return small ? [left.bottom, low?.top ?? innerHeight, 0] : [0, innerHeight, low?.right ?? 0]; }, // top, bottom and left of the part of the screen no panel covers
  at(e) { gym.wall.updateMatrixWorld(); wallPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).transformDirection(gym.wall.matrixWorld), new THREE.Vector3().setFromMatrixPosition(gym.wall.matrixWorld)); camera.updateMatrixWorld(); ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); if (!ray.ray.intersectPlane(wallPlane, wallHit)) return null; const q = gym.wall.worldToLocal(wallHit); return [q.x, q.y]; },
  attempt: p => async (s, phase) => { const r = await ask(s, phase, { starts: 2, evals: 900 }, undefined, p); const q = solved(r.x, makeSetup(p, s, phase)), v = judge(q); v.away = dot(q.o.com, q.set.wall.N); return v; },
  play(w) { open(playable(w)); }, gone() { const w = walls.all.at(-1); building(false); w ? open(playable(w)) : open(PROBLEMS.indexOf(CLIMBS[0])); } });
new ResizeObserver(() => { if (build.on) document.documentElement.style.setProperty('--ph', $('#build').offsetHeight + 'px'); }).observe($('#build')); // the Hide button sits on top of the panel, whatever height it is
const explainStart = v => v.why === 'reach' ? `The ${NAME[v.limb]} is ${Math.max(1, Math.round(v.short * 100))} cm short, so bring the start holds closer together.` : 'Move the start footholds, or use better hand holds.';
function fromHash() { const m = /^#wall=([\w-]+)$/.exec(location.hash); if (!m) return null; history.replaceState(null, '', location.pathname + location.search); const got = fromLink(m[1]); if (!got) { toast('That wall link is broken'); return null; } const w = walls.same(got) ?? got; walls.save(w); return w; }
addEventListener('hashchange', () => { if (busy) return; const w = fromHash(); if (w) { if (lesson) endLesson(); open(playable(w)); } });
function open(i) {
  if (build.on) build.close(); building(false); backdrop(null); const was = problem; problem = typeof i === 'number' ? PROBLEMS[i] : i; if (away_.top && problem !== was && !problem.climb) { away_.top = false; panels(); } /* a new lesson: its goal has to be seen */ if (problem !== was && (problem.hang || was?.hang)) away_.bot = problem.hang ? false : tucked(); /* its Straight and Bent buttons are the lesson */ document.documentElement.classList.toggle('dyno', !!problem.dyno); problem.height ??= Math.max(...problem.holds.map(h => h.v)); state = { ...structuredClone(problem.start), nudge: [0, 0, 0], move: problem.climb ? nextMove(problem, problem.start.on) : { ...problem.move } }; sel = problem.sel; kept = null; tip = 0; last = null; run_ = { moves: 0, falls: 0, load: 0, limb: 'LH', going: 'top', used: 0, most: 0, on: 'top', let: null, base: structuredClone(problem.start) }; refuel(); overlay.keep(null); $('#keep').textContent = 'Compare'; $('#result').hidden = true; document.documentElement.style.setProperty('--c', problem.colour);
  if (problem.mine) lastOpen.mine = problem.id; else lastOpen[problem.climb ? 'climb' : 'lesson'] = i; menu(); $('#title').textContent = problem.name; $('#meta').textContent = (problem.climb ? `${problem.grade ? `About ${problem.grade}, ` : ''}${problem.way ? `${(Math.max(...problem.holds.map(h => h.u)) - Math.min(...problem.holds.map(h => h.u))).toFixed(1)} m across` : `${problem.height.toFixed(1)} m`}, ` : '') + `${Math.abs(problem.angle)}° ${steep(problem)}`; goal(); zero();
  layHolds(problem, typeof i === 'number' ? i : 7);
  anchor = problem.rope ? onWall(wallFrame(problem.angle), holdOf('top').u, problem.height + 0.38, 0.16) : null; rope.visible = knot.visible = !!anchor;
  cur = null; off = false; failed = null; drag = null; setBusy(false); sync(); panels(); if (problem !== was) setTimeout(offer, 400); return settle().then(() => track(1));
}

// ---------- drag, buttons or both ----------
const LOOK = fingers ? 'Two fingers turn the view.' : 'Drag the wall to look around.';
const goal = () => $('#goal').textContent = mode === 'buttons' && problem.button || problem.goal;
function setMode(m) { mode = m; $('#tip').textContent = m === 'drag' ? 'Drag a hand, a foot or the hips. Tap a foot to turn its toes. ' + LOOK : 'Drag a hand, a foot or the hips. ' + LOOK; document.documentElement.dataset.mode = m; $('#mode').value = m; if (problem) { goal(); sync(); size(); } if (lesson) coach(); }
const autoMode = () => keep_.get('mode') ?? (innerWidth <= 900 ? 'drag' : 'both');
$('#mode').onchange = e => { keep_.set('mode', e.target.value); setMode(e.target.value); if (!build.on) { away_.bot = tucked(); panels(); } };

// ---------- tutorial: play the first wall, one action at a time ----------
// ---------- put it on the home screen: offered once, on a phone, when moving on from the first lesson passed ----------
let won = false, installer = null; const asApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; }); addEventListener('appinstalled', () => { installer = null; keep_.set('offered', '1'); $('#app').close(); });
const installed = async () => { try { return (await navigator.getInstalledRelatedApps?.() ?? []).length > 0; } catch { return false; } }; // Android Chrome knows, even after someone clears their history. iPhones don't say
async function offer() {
  if (!won || lesson || build.on || lab.shot || keep_.get('offered')) return; const ph = phone({ ua: navigator.userAgent, touch: navigator.maxTouchPoints, app: asApp() }); if (!ph) return;
  keep_.set('offered', '1'); if (!installer && await installed() || lesson || build.on || document.querySelector('dialog[open]')) return; $('#appsteps').innerHTML = installer ? '' : steps(ph).map(s => `<li>${s}</li>`).join(''); $('#appsteps').hidden = !!installer; $('#appgo').hidden = !installer; $('#appno').textContent = installer ? 'Not now' : 'Close'; $('#app').showModal();
}
$('#appgo').onclick = async () => { const i = installer; installer = null; $('#app').close(); await i?.prompt(); }; $('#appno').onclick = () => $('#app').close();
const FIRST = PROBLEMS.indexOf(LESSONS[0]); let lesson = null; const drags = () => mode !== 'buttons';
const STEPS = [
  { say: () => fingers ? 'Put two fingers on the wall and drag, to look around the climber.' : 'Drag the wall to look around the climber.', begin: l => l.from = camera.position.toArray(), done: l => Math.hypot(...sub(camera.position.toArray(), l.from)) > 0.35 },
  { say: () => 'Each arrow shows which way a hold pushes or pulls you. Longer means it carries more, and red is close to its limit. The black and white ball is your balance point.', next: true },
  { show: 'hips', say: () => drags() ? 'Drag the dashed ring a little to shift your weight, and watch the loads change.' : 'Press Left in or Right in to turn your hips, and watch the loads change.', done: () => state.nudge.some(v => Math.abs(v) > 0.02) || state.turn !== 'square' },
  { show: 'RH', begin: () => { if (state.turn !== 'square') change(() => state.turn = 'square'); }, say: () => drags() ? 'Now try the climb. Drag your right hand up to the hold marked Reach here, and let go. You will come up short, and that is the lesson.' : 'Now try the climb: press Make the move. You will come up short, and that is the lesson.', done: () => last && (last.ok || $('#result').hidden === false) },
  { show: 'LF', begin: () => { $('#result').hidden = true; }, /* on a phone the card would cover the feet */ say: () => drags() ? 'Too far. Your feet are low, so step up. Drag your left foot to hold 3.' : 'Too far. Your feet are low, so step up. Press Left foot, then tap hold 3 on the wall.', done: () => last?.ok || state.on.LF === 'f3' },
  { show: 'RF', say: () => drags() ? 'Good. Now drag your right foot to hold 4.' : 'Good. Now press Right foot, then tap hold 4.', done: () => last?.ok || state.on.RF === 'f4' },
  { show: 'RH', say: () => drags() ? 'You are much higher now. Drag your right hand to the top hold again.' : 'You are much higher now. Press Make the move again.', done: () => last?.ok },
  { say: () => 'You did it. High feet give you reach. Next, try more short lessons like this one, or go straight to the climbs.', next: true, end: true },
];
// Hide the panels to give the wall the whole screen. The tutorial needs them, so it brings them back while it runs
const away_ = { top: false, bot: false };
function panels() {
  for (const [k, name] of [['top', 'menu'], ['bot', innerWidth <= 900 ? 'controls' : 'loads']]) { const off = away_[k] && !lesson, b = $('#hide' + k); document.documentElement.classList.toggle('no' + k, off); b.textContent = off ? 'Show ' + name : 'Hide'; b.setAttribute('aria-label', (off ? 'Show ' : 'Hide ') + name); b.setAttribute('aria-expanded', !off); }
  beckon(); size();
}
const beckon = () => $('#hidebot').classList.toggle('beckon', !!away_.bot && !lesson && !build.on && !problem?.climb && !!problem && ['long-arms', 'hip-turn', 'hip-left', 'stay-square'].includes(problem.id)); // these lessons are solved with a button in the panel, so point to where it is
const tucked = () => innerWidth <= 900 && mode === 'drag' && keep_.get('bot') !== '1'; // on phones the bottom panel starts hidden, unless the buttons in it are how you play or you opened it last time
const numbers = on => { document.documentElement.classList.toggle('fewer', !on); $('#nums').setAttribute('aria-pressed', on); };
$('#nums').onclick = () => { const on = $('#nums').getAttribute('aria-pressed') !== 'true'; keep_.set('nums', on ? '1' : ''); numbers(on); size(); };
for (const k of ['top', 'bot']) $('#hide' + k).onclick = () => { away_[k] = !away_[k]; if (k === 'bot' && innerWidth <= 900 && !build.on) keep_.set('bot', away_.bot ? '' : '1'); panels(); };
function coach() {
  const s = lesson && STEPS[lesson.i]; $('#coach').hidden = !s; document.documentElement.classList.toggle('coaching', !!s); for (const k of HANDLES) dots[k].classList.toggle('show', !!s && s.show === k); panels(); if (!s) return;
  const fell = !$('#result').hidden && failed; const t = fell ? $('#why').hidden ? 'Read what went wrong, then press ' + $('#again').textContent + ' and have another go.' : 'You came off. That is how you learn here: press Why? to see what went wrong.' : s.say();
  if ($('#coach p').textContent !== t) { $('#coach p').textContent = t; size(); } $('#next').hidden = !s.next; $('#next').textContent = s.end ? 'More lessons' : 'Next'; $('#skip').hidden = !!s.end; $('#toclimbs').hidden = !s.end;
}
function teach(i) { if (i >= STEPS.length) return endLesson(); lesson.i = i; STEPS[i].begin?.(lesson); coach(); }
function endLesson() { lesson = null; keep_.set('taught', '1'); coach(); }
async function startLesson() { if (busy) return; lesson = null; last = null; await open(FIRST); lesson = { i: 0 }; teach(0); }
setInterval(() => { if (!lesson) return; if (problem !== LESSONS[0]) return endLesson(); if (!drag && !busy && !off && STEPS[lesson.i].done?.(lesson)) teach(lesson.i + 1); else coach(); }, 200);
$('#help').onclick = startLesson; $('#next').onclick = () => { if (!lesson || busy) return; const end = STEPS[lesson.i].end; teach(lesson.i + 1); if (end) open(PROBLEMS.indexOf(LESSONS[1])); }; $('#toclimbs').onclick = () => { if (busy) return; endLesson(); open(PROBLEMS.indexOf(CLIMBS[0])); }; $('#skip').onclick = endLesson;

// ---------- the camera climbs with you ----------
function track(k) { // slides the view with the climber, keeping whatever angle the player has turned it to
  if (!cur || drag || build.on) return; const w = problem.angle * Math.PI / 180, c = cur.o.com, t = controls.target, feet = Math.min(cur.o.toeL[1], cur.o.toeR[1]), top = off ? c[1] + 0.9 : Math.max(cur.set.LH.p[1], cur.set.RH.p[1], cur.set.look[1]), far = problem.climb ? Math.min(1, Math.max(0, (camera.position.distanceTo(t) - 5.5) / (controls.maxDistance - 5.5))) : 0, y0 = problem.climb ? Math.max(1.2, (feet + top) / 2 + 0.04) : problem.eye, y = y0 + (problem.height / 2 + 0.1 - y0) * far * far * (3 - 2 * far), /* zoomed out: the whole route, not the climber */ x = problem.way ? c[0] * (1 - far * far * (3 - 2 * far)) : problem.climb ? c[0] * 0.6 : 0, z = 0.3 + y * Math.sin(w) * 0.7, d = [x - t.x, y - t.y, z - t.z].map(v => v * k); if (Math.hypot(...d) < 0.0015) return;
  t.x += d[0]; t.y += d[1]; t.z += d[2]; camera.position.x += d[0]; camera.position.y += d[1]; camera.position.z += d[2]; gym.light(t.y, problem.way ? t.x : 0); dirty = true;
}
// ---------- rope ----------
const ropeMat = new THREE.MeshStandardMaterial({ color: '#2f6fb3', roughness: 0.8 }), rope = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 8), ropeMat), knot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), ropeMat); rope.castShadow = true; scene.add(rope, knot);
function string(o) { if (!anchor) return; const h = o.pelvis, f = rot(o.q.hips, [0, 0.06, 0.13]), a = add(h, f), d = sub(anchor, a), l = Math.hypot(...d); knot.position.set(...a); rope.position.set(...lerp(a, anchor, 0.5)); rope.scale.y = l; rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...mul(d, 1 / l))); }

function size() { const vv = visualViewport, cut = vv && vv.scale < 1.01 ? innerHeight - vv.height - vv.offsetTop : 0; document.documentElement.style.setProperty('--cut', (cut > 0 && cut < 80 ? Math.ceil(cut) : 0) + 'px'); // a strip the browser covers without saying so; more than 80 px is a keyboard
  const w = innerWidth, h = innerHeight, small = w <= 900, pr = Math.min(devicePixelRatio, quality); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); finish.size(w, h, pr); camera.aspect = w / h; 
  if (small) { // fit the wall between the header and the load strip, so no handle ends up under a panel
    panelH = $(build.on ? '#build' : '#panel').offsetHeight; headH = $('header').offsetHeight; document.documentElement.style.setProperty('--ph', panelH + (build.on ? 0 : parseFloat(getComputedStyle($('#panel')).bottom) || 0) + 'px'); document.documentElement.style.setProperty('--lh', $('#loads').offsetHeight + 'px'); const top = $('header').getBoundingClientRect().bottom, free = Math.max(160, ($('#hidebot').getAttribute('aria-expanded') === 'true' ? $(build.on ? '#build' : $('#loads').offsetHeight ? '#loads' : '#panel') : $('#hidebot')).getBoundingClientRect().top - top), k = Math.max((problem?.climb ? 0.74 : 0.6) * h / free, 0.8 * h / w * 0.46);
    camera.fov = Math.min(85, 2 * Math.atan(Math.tan(25 * Math.PI / 180) * k) * 180 / Math.PI); camera.setViewOffset(w, h, 0, h / 2 - 0.03 * h / k - (top + free / 2), w, h);
  } else { camera.fov = 36; camera.setViewOffset(w, h, -22, 0, w, h); }
  camera.updateProjectionMatrix(); dirty = true; }
let quality = 2, slow = 0, frames = 0, prev = 0; addEventListener('resize', size); visualViewport?.addEventListener('resize', size); controls.addEventListener('change', () => dirty = true);
function frame(now) {
  requestAnimationFrame(frame); if (lab.shot) { if (drag) follow(); return; } controls.update(); if (build.on) keepIn(); if (drag) follow(); track(0.07); if (!dirty) { prev = 0; return; } dirty = false;
  if (prev && !lab.shot) { frames++; if (now - prev > 34) slow++; if (frames === 45) { if (slow > 24) { if (quality > 1) { quality = 1; size(); } else finish.mat.uniforms.on.value = 0; } frames = slow = 0; } } prev = now; // step the quality down on a slow machine
  frame0();
}
const FLOOR = 0.28;
function frame0() {
  // tilted below the mat, the camera slides in along it and looks up. Only the drawn view moves, so the zoom comes back when you tilt up again
  const at = camera.position.clone(), t = controls.target; if (at.y < FLOOR) camera.position.sub(t).multiplyScalar((t.y - FLOOR) / (t.y - at.y)).add(t);
  finish.render(scene, over, camera); camera.position.copy(at);
  const can = cur && !build.on && !busy && !off && cur.set.phase !== 'reach'; for (const k of HANDLES) { const d = dots[k]; d.hidden = !can; if (can) { const [x, y] = toScreen(handleAt(k)); d.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(var(--s,1))`; } }
  aimDot.hidden = !mark_ || !can; if (mark_ && can) { const [x, y] = toScreen(mark_); aimDot.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
  $('#faceon').disabled = Math.abs(controls.getAzimuthalAngle()) < 0.05; const away = camera.position.distanceTo(t); $('#handles').style.setProperty('--s', Math.max(0.5, Math.min(1, 6 / away))); $('#labels').classList.toggle('far', away > 8.5); // zoomed out: only the labels that matter
  for (const l of labels) { v3.copy(l.p).applyMatrix4(gym.wall.matrixWorld).project(camera); l.s.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) translateY(-50%)`; }
  build.place();
}
export const lab = window.lab = { PROBLEMS, walls, build, photo, wall: gym.wall, get problem() { return problem; }, scene, frame0, sunk: () => sunk(cur.o), get muscles() { return muscles; }, effort: () => effort(cur.o), get muscles() { return muscles; }, get climber() { return figures[showing]; }, poseBody, get cur() { return cur; }, offs: () => { const o = fit(cur.x, cur.set, phys, showing === 'man' ? null : figures[showing].m, cur.o); return Object.fromEntries(LIMBS.map(L => [L, Math.round((o.gap[L] ?? 0) * 1000)])); }, get state() { return state; }, get busy() { return busy; }, get last() { return last; }, camera, controls, look(az, el, d) { const t = controls.target; camera.position.set(t.x + d * Math.sin(az) * Math.cos(el), t.y + d * Math.sin(el), t.z + d * Math.cos(az) * Math.cos(el)); controls.update(); dirty = true; }, still() { if (drag) follow(); track(1); controls.update(); camera.updateMatrixWorld(); frame0(); }, get drag() { return drag && { k: drag.k, hold: drag.hold, uv: drag.uv, n: drag.n, v: drag.v?.why }; }, follow() { if (drag) follow(); }, spot: k => toScreen(handleAt(k)), hold(id) { const h = problem.holds.find(h => h.id === id); return toScreen(onWall(cur.set.wall, h.u, h.v + 0.02, 0.05)); }, shot: new URLSearchParams(location.search).has('shot') };
if (lab.shot) { quality = 1; gym.sun.shadow.mapSize.set(1024, 1024); finish.rt.samples = 0; $('#load').remove(); }
controls.target.set(0, 1.32, 0.35); camera.position.set(fingers ? 0.5 : 1.45, 1.9, 4.7); controls.update(); size(); // nearly face on for fingers, so a limb lands where it looks as if it will
try { phys = await loadBody(); worker.postMessage({ m: phys }); if (keep_.get('figure') === 'woman') await wear('woman'); if (!figures[showing]) { await figure('man'); visible(); } /* also when hers can't be loaded */ setMode(autoMode()); away_.bot = tucked(); numbers(keep_.get('nums') === '1'); energy.on = !!keep_.get('energy'); const sent = fromHash(); await open(new URLSearchParams(location.search).has('dyno') ? PROBLEMS.findIndex(p => p.id === 'dyno') : sent ? playable(sent) : Math.max(0, PROBLEMS.indexOf(LESSONS.find(p => !doneList().includes(p.id)) ?? LESSONS[0]))); /* the first lesson you haven't done */ if (!sent && !problem.dyno && !lab.shot && !keep_.get('taught')) startLesson(); $('#load')?.classList.add('gone'); size(); requestAnimationFrame(frame); document.documentElement.dataset.ready = '1'; }
catch (e) { console.error(e); $('#load p').textContent = 'The climber did not load. Reload the page to try again.'; }
