// What "Check it" is thinking, in words: each try as it happens, what each move cost, and how the result was reached. All numbers come from the attempts themselves.
import { NAME, LIMIT } from './judge.js';
import { holdName } from './problems.js';
import { SCALE } from './walls.js';
export const WHY = { reach: 'out of reach', swing: 'swung off balance', peel: 'pulled off a hold in a direction it can\'t take', grip: 'asked more of a hold than it can take', arm: 'too much for a bent arm', shoulder: 'too much for a shoulder', leg: "a leg can't bend that way", body: 'too far for a back, hip or shoulder to turn', clash: 'the body was in the way', hands: 'no hand on', feet: 'no foot on' };
const pct = v => Math.round(v * 100) + '%', cap = s => s.replace(/^./, c => c.toUpperCase()), list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const tally = c => Object.entries(c).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n} ${WHY[w] ?? w}`).join(', ');
export function moveWords(m, plan, v, tries, say, p) { // one finished move
  const to = holdName(p.holds.find(h => h.id === m.to)), stay = m.limb === 'LH' ? 'RH' : 'LH', u = v.use[stay], n = tries.total;
  return [`${cap(NAME[m.limb])} to ${to}. ${plan.length ? `It worked on try ${n}, after this change: ${plan.map(say).join(', then ')}.` : 'It worked first time, with no change of feet or hips.'}`,
    u ? `At full stretch the ${NAME[stay]} held ${pct(u.force)} of body weight, which is ${pct(u.load)} of what that hold can take in that direction. The feet took ${pct(v.feet)}.` : '',
    `The busier elbow was at ${pct(v.arm / LIMIT.elbow)} of its limit.${v.away ? ` The centre of gravity was ${Math.round(v.away * 100)} cm out from the wall.` : ''}`, n > 1 && Object.keys(tries.why).length ? `Of those ${n} tries, these failed: ${tally(tries.why)}.${n - 1 > Object.values(tries.why).reduce((a, b) => a + b, 0) ? ' The rest only checked that a new position could be held.' : ''}` : ''].filter(Boolean);
}
export function endWords(r, p, grade) {
  if (r.stopped) return ['Stopped before the end.']; const scale = SCALE[p.rope ? 'rope' : 'boulder'];
  if (!r.stuck) { const a = r.loads.reduce((x, y) => x + y, 0) / r.loads.length, i = scale.findIndex(g => g[0] === grade), lo = i ? scale[i - 1][1] : 0, hi = scale[i][1]; return [`On each move, the busier hand used this much of what its hold can take: ${r.loads.map(pct).join(', ')}.`, `The average is ${pct(a)}. On the built-in climbs, ${hi > 1 ? `anything above ${pct(lo)}` : `${pct(lo)} to ${pct(hi)}`} is around ${grade}. That is the whole grade: it leaves out tiredness, length and how hard the moves are to work out.`]; }
  if (r.stuck === 'start') return [`Balance has to work before anything moves: the pushes and pulls on the holds must cancel body weight and stop any turning. Here the start failed because it was ${WHY[r.why.why] ?? r.why.why}.`];
  const t = r.tries; return [`${many(t?.total ?? 0, 'position')} tried for the last move${t && Object.keys(t.why).length ? `: ${tally(t.why)}` : ''}.`, r.settle ? 'It could touch the hold, but not stay there with both hands on.' : t?.near ? `The closest try was ${Math.max(1, Math.round(t.near * 100))} cm short.` : '', 'It only makes slow moves with up to two changes before each reach, so a jump or a cleverer sequence could still work.'].filter(Boolean);
}
export function reporter(box, p, say) { // writes into the page as the check runs
  const el = (t, text, c) => { const e = document.createElement(t); if (text) e.textContent = text; if (c) e.className = c; return e; }, now = el('div', '', 'now'), done = el('ol'), end = el('div'); box.replaceChildren(el('p', 'For each reach, the checker looks for a body position where every hold can push back hard enough to cancel body weight, without passing a limit of the body or a hold. The further your centre of gravity is from the wall, the harder your hands must pull.'), now, done, end);
  return {
    trying(m, plan, v, phase, tries) { now.replaceChildren(el('b', `Now: ${NAME[m.limb]} to ${holdName(p.holds.find(h => h.id === m.to))}`), el('p', `Try ${tries.total}: ${plan.length ? plan.map(say).join(', then ') : 'just reach'}. ${v.ok ? phase === 'start' ? 'That can be held, so now the reach.' : 'It goes.' : cap(WHY[v.why] ?? v.why) + (v.why === 'reach' ? ` by ${Math.max(1, Math.round(v.short * 100))} cm` : '') + '.'}`)); },
    moved(m, plan, v, tries) { const li = el('li'); moveWords(m, plan, v, tries, say, p).forEach((t, i) => li.append(el(i ? 'p' : 'b', t))); done.append(li); },
    finish(r, grade) { now.remove(); end.append(el('b', r.stopped ? 'Stopped' : r.stuck ? 'Why it got stuck' : 'How the grade was worked out'), ...endWords(r, p, grade).map(t => el('p', t))); },
  };
}
