export const PROBLEMS = [
  { id: 'barn-door', name: 'The barn door', angle: 4, colour: '#e8432e', move: { limb: 'LH', to: 'top' }, sel: 'LF', eye: 1.32,
    goal: 'Reach the top hold with your left hand. Your right hand is on a sidepull. Set your feet and hips first.',
    hints: ['Your left foot is too low to reach from. Take it off, then decide where that leg should go.', 'With only your right hand and right foot on, your weight needs to move to the right. Which way should your free leg point?', 'Cross your left leg behind or in front. Or put your left foot on hold 1 and let your right leg hang out to the side.'],
    holds: [ { id: 'a', type: 'crimp', u: -0.12, v: 1.72 }, { id: 'b', type: 'sideR', u: 0.24, v: 1.86 }, { id: 'f1', type: 'foot', u: 0.14, v: 0.62 }, { id: 'f2', type: 'foot', u: -0.50, v: 0.12 }, { id: 'top', type: 'jug', u: -0.10, v: 2.55 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f2', RF: 'f1' }, turn: 'square', flag: 'side' } },
  { id: 'hip-turn', name: 'The long reach', angle: 32, colour: '#1f7fd1', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.62,
    goal: 'Reach the top hold with your right hand. The left-hand crimp is small, so it can only hold a little over half your weight.',
    hints: ['Square to the wall, your knees push your hips away from it, and your arm pays for that.', 'Bring the hip on your reaching side in close to the wall.', 'Turn your right hip in. To take even more off your hand, take your left foot off and balance with that leg.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.92, u: -0.15, v: 2.15 }, { id: 'b', type: 'crimp', u: 0.18, v: 2.07 }, { id: 'f1', type: 'foot', u: -0.45, v: 0.95 }, { id: 'f2', type: 'foot', u: 0.30, v: 1.10 }, { id: 'top', type: 'jug', u: 0.50, v: 2.88 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
];

// Whole climbs. Hands are [type, across, up, size], feet are [across, up]; metres on the wall. Size scales how much a hold can take.
// Grades are estimates: see tools/climb.mjs for how hard each one works the model climber.
function climb(id, name, grade, angle, colour, goal, hands, feet, more = {}) {
  const holds = [...hands.map(([type, u, v, size = 1], i) => ({ id: i === hands.length - 1 ? 'top' : String.fromCharCode(97 + i), type, u, v, size })), ...feet.map(([u, v], i) => ({ id: 'f' + (i + 1), type: 'foot', u, v }))];
  return { id, name, grade, angle, colour, goal, holds, climb: true, move: { limb: 'LH', to: 'c' }, sel: 'LF', eye: 1.32, height: Math.max(...hands.map(h => h[2])), start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' }, ...more };
}
PROBLEMS.push(
  climb('ladder', 'First ladder', 'V0', 2, '#3f8f4f', 'Big holds all the way. Move your feet up before you reach.',
    [['jug', -0.18, 1.55], ['jug', 0.20, 1.62], ['jug', -0.22, 2.08], ['jug', 0.18, 2.42], ['jug', -0.20, 2.84], ['jug', 0.16, 3.22], ['jug', -0.18, 3.62], ['jug', 0.05, 4.05]],
    [[-0.20, 0.35], [0.22, 0.40], [-0.32, 0.80], [0.34, 1.05], [-0.42, 1.40], [0.42, 1.75], [-0.42, 2.10], [0.42, 2.50]]),
  climb('zigzag', 'Zigzag', 'V2', 8, '#e2b007', 'Small edges on a slight overhang. Let your feet do the work.',
    [['crimp', -0.20, 1.60], ['crimp', 0.18, 1.70], ['crimp', -0.34, 2.12, 0.95], ['crimp', 0.12, 2.50, 0.95], ['jug', -0.30, 2.92], ['crimp', 0.20, 3.25, 0.95], ['crimp', -0.16, 3.62], ['jug', 0.14, 4.05]],
    [[-0.28, 0.40], [0.26, 0.45], [-0.42, 0.92], [0.34, 1.20], [-0.50, 1.55], [0.42, 2.00], [-0.48, 2.45], [0.44, 2.62]]),
  climb('swing-gate', 'Swing gate', 'V4', 20, '#7a4aa0', 'Sidepulls on an overhang. Watch which way your weight wants to swing.',
    [['jug', -0.16, 1.62], ['crimp', 0.20, 1.72], ['sideL', -0.40, 2.12], ['crimp', 0.06, 2.46], ['sideR', 0.42, 2.72], ['crimp', -0.08, 3.05], ['crimp', 0.26, 3.42], ['jug', 0.00, 3.90]],
    [[-0.26, 0.45], [0.26, 0.50], [-0.40, 1.02], [0.36, 1.18], [-0.46, 1.62], [0.46, 1.95], [-0.36, 2.25], [0.44, 2.45]]),
  climb('roof-line', 'Steep line', 'V5', 32, '#e07a1f', 'Steep and powerful. Turn a hip in on every reach.',
    [['jug', -0.18, 1.85], ['jug', 0.18, 1.95], ['crimp', -0.26, 2.40, 0.95], ['crimp', 0.18, 2.72, 0.95], ['crimp', -0.18, 3.10, 0.95], ['jug', 0.24, 3.46], ['jug', -0.02, 3.95]],
    [[-0.28, 0.80], [0.28, 0.85], [-0.38, 1.25], [0.38, 1.50], [-0.42, 1.85], [0.42, 2.15], [-0.36, 2.55]]),
  climb('long-way', 'The long way up', '5c', 3, '#1f7fd1', 'A long, friendly climb on a rope. Take it calmly.',
    [['jug', -0.18, 1.55], ['jug', 0.20, 1.65], ['jug', -0.24, 2.10], ['crimp', 0.16, 2.50], ['jug', -0.12, 2.95], ['jug', 0.30, 3.35], ['crimp', -0.06, 3.78], ['jug', 0.36, 4.18], ['jug', 0.00, 4.62], ['jug', 0.38, 5.00], ['crimp', 0.02, 5.42], ['jug', 0.34, 5.84], ['jug', -0.06, 6.24], ['crimp', 0.26, 6.64], ['jug', -0.12, 7.06], ['jug', 0.10, 7.55]],
    [[-0.20, 0.35], [0.22, 0.42], [-0.34, 0.82], [0.34, 1.10], [-0.42, 1.52], [0.42, 1.90], [-0.34, 2.38], [0.48, 2.72], [-0.30, 3.18], [0.54, 3.62], [-0.24, 4.02], [0.58, 4.46], [-0.22, 4.84], [0.56, 5.28], [-0.24, 5.62], [0.52, 6.06]], { rope: true }),
  climb('thin-air', 'Thin air', '6b+', 9, '#d85c8a', 'Small holds for the whole length of the rope. Rest on straight arms where you can.',
    [['jug', -0.16, 1.58], ['crimp', 0.20, 1.70], ['crimp', -0.30, 2.12], ['sideR', 0.30, 2.42], ['crimp', -0.14, 2.80], ['crimp', 0.22, 3.18], ['jug', -0.22, 3.60], ['crimp', 0.16, 3.98], ['sideL', -0.36, 4.28], ['crimp', 0.08, 4.68], ['crimp', -0.24, 5.05], ['jug', 0.20, 5.46], ['crimp', -0.12, 5.86], ['crimp', 0.28, 6.24], ['crimp', -0.08, 6.64], ['crimp', 0.24, 7.02], ['jug', 0.02, 7.50]],
    [[-0.26, 0.42], [0.26, 0.48], [-0.40, 0.95], [0.38, 1.20], [-0.46, 1.62], [0.48, 1.92], [-0.40, 2.40], [0.46, 2.72], [-0.44, 3.10], [0.44, 3.50], [-0.48, 3.88], [0.40, 4.32], [-0.46, 4.66], [0.44, 5.00], [-0.38, 5.44], [0.48, 5.74], [-0.36, 6.20]], { rope: true }),
);
export const holdName = h => !h ? 'nothing' : h.id === 'top' ? 'the top' : h.type === 'foot' ? 'hold ' + h.id.slice(1) : 'hold ' + h.id.toUpperCase();
// The next hold a climber would go for: the lowest free one above both hands, with the hand that is lower.
export function nextMove(p, on, limb) { const H = id => p.holds.find(h => h.id === id), v = L => H(on[L])?.v ?? 0, hi = Math.max(v('LH'), v('RH')), to = p.holds.filter(h => h.type !== 'foot' && h.id !== on.LH && h.id !== on.RH && h.v > hi).sort((a, b) => a.v - b.v)[0]; limb ??= v('LH') <= v('RH') ? 'LH' : 'RH'; return { limb, to: to?.id ?? 'top' }; }
