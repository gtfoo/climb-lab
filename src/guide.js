// What to change next, for hints. A step is { k, to }: a foot or hand and its hold, 'arms', 'turn', 'flag', or 'off' with the leg in L.
export const WAY = { 'step-up': ['f3', 'f4', 'square', 'side', 'RH'], 'long-arms': ['f1', 'f2', 'square', 'side', 'RH'], 'feet-across': ['f2', 'f3', 'square', 'side', 'RH'], 'good-hand': ['f1', 'f2', 'square', 'side', 'LH'], 'hip-turn': ['f1', 'f2', 'right', 'side', 'RH'], 'hip-left': ['f1', 'f2', 'left', 'side', 'LH'], 'stay-square': ['f1', 'f2', 'square', 'side', 'RH'], 'barn-door': [null, 'f1', 'square', 'back', 'LH'], 'leg-out': ['f1', null, 'square', 'side', 'LH'], smear: ['f3', 'f4', 'square', 'side', 'RH'], 'hang-low': ['f1', 'f2', 'square', 'side', 'RH'], 'palm-press': ['f1', 'f2', 'square', 'side', 'RH'] }; // left foot, right foot, hips, free leg, hand that reaches
export const FIRST = 3, MORE = 5; // failed tries before a hint shows what to change, and before it shows where to
const crossed = f => f === 'back' || f === 'inside', sameFlag = (a, b) => a === b || crossed(a) && crossed(b);
export function done(c, st) {
  if (c.k === 'LF' || c.k === 'RF' || c.k === 'LH' || c.k === 'RH') return st.on[c.k] === c.to;
  if (c.k === 'off') return !st.on[c.L] && sameFlag(st.flag, c.to); if (c.k === 'flag') return sameFlag(st.flag, c.to);
  return st[c.k === 'arms' ? 'arms' : 'turn'] === c.to;
}
export function lessonPlan(p, st) { // everything still to do in a lesson, in an order that works: a foot never goes to a hold the other foot is still on
  if (p.dyno) return [{ k: 'hips', to: p.move.to }];
  const [LF, RF, turn, flag, hand] = WAY[p.id], r = [], feet = [['LF', LF], ['RF', RF]]; if (st.on.RF === LF) feet.reverse();
  for (const [k, to] of feet) r.push(to ? { k, to } : { k: 'off', L: k, to: flag });
  for (const k of ['LH', 'RH']) r.unshift({ k, to: p.start.on[k] }); // both hands back on first
  if (p.hang) r.push({ k: 'arms', to: 'straight' }); r.push({ k: 'turn', to: turn });
  return [...r.filter(c => !done(c, st)), ...(p.hang ? [] : [{ k: hand, to: p.move.to }])]; // nothing to reach for when the lesson is to hang there
}
export const nextStep = (plan, st) => plan.find(c => !done(c, st)) ?? null;
// Where on the wall a hint tells you to hang the free leg L, from the hold the other foot stands on: well out, or just past that foot. Low enough that the leg balances you and doesn't push you off.
export const flagSpot = (L, to, stand) => { const out = L === 'LF' ? -1 : 1; return to === 'side' ? [stand.u + out * 0.6, stand.v - 0.45] : [stand.u - out * 0.28, stand.v - 0.25]; };
