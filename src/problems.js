import { faces } from './volumes.js';
export const PROBLEMS = [
  { id: 'barn-door', order: 8, name: 'Flag: balance with a leg', angle: 4, colour: '#e8432e', move: { limb: 'LH', to: 'top' }, sel: 'LF', eye: 1.32,
    goal: 'Reach the top hold with your left hand. When it lets go you will swing open like a door. A free leg can stop that. Where should it go?',
    learn: 'That was flagging: one foot stays on, and the free leg hangs out or crosses over to balance you. It stops the swing, which climbers call a barn door.',
    hints: ['Your left foot is too low to reach from. Take it off, then decide where that leg should go.', 'With only your right hand and right foot on, your weight needs to move to the right. Which way should your free leg point?', 'Cross your left leg behind or in front. Or put your left foot on hold 1 and let your right leg hang out to the side.'],
    holds: [ { id: 'a', type: 'crimp', u: -0.12, v: 1.72 }, { id: 'b', type: 'sideR', u: 0.24, v: 1.86 }, { id: 'f1', type: 'foot', u: 0.14, v: 0.62 }, { id: 'f2', type: 'foot', u: -0.50, v: 0.12 }, { id: 'top', type: 'jug', u: -0.10, v: 2.55 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f2', RF: 'f1' }, turn: 'square', flag: 'side' } },
  { id: 'hip-turn', order: 5, name: 'Right hip in', angle: 32, colour: '#1f7fd1', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.62,
    goal: 'Reach the top hold with your right hand. The left-hand crimp is small, so it can only hold a little over half your weight.',
    learn: 'On steep walls, turning your reaching hip in brings your weight closer to the wall and gives you a longer reach.',
    hints: ['Square to the wall, your knees push your hips away from it, and your arm pays for that.', 'Bring the hip on your reaching side in close to the wall.', 'Turn your right hip in. To take even more off your hand, take your left foot off and balance with that leg.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.92, u: -0.15, v: 2.15 }, { id: 'b', type: 'crimp', u: 0.18, v: 2.07 }, { id: 'f1', type: 'foot', u: -0.45, v: 0.95 }, { id: 'f2', type: 'foot', u: 0.30, v: 1.10 }, { id: 'top', type: 'jug', u: 0.50, v: 2.88 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
];

// Whole climbs. Hands are [type, across, up, size], feet are [across, up]; metres on the wall. Size scales how much a hold can take.
// Grades are estimates: see tools/climb.mjs for how hard each one works the model climber.
export function climb(id, name, grade, angle, colour, goal, hands, feet, more = {}) {
  const holds = [...(more.volumes ?? []).flatMap(faces), ...hands.map(([type, u, v, size = 1, tilt], i) => ({ id: i === hands.length - 1 ? 'top' : String.fromCharCode(97 + i), type, u, v, size, ...(tilt ? { tilt } : {}), ...(more.way && i === hands.length - 1 ? { end: true } : {}) })).map(h => more.jumps?.includes(h.id) ? { ...h, dyno: true } : h), ...feet.map(([u, v, size = 1, tilt], i) => ({ id: 'f' + (i + 1), type: 'foot', u, v, ...(size !== 1 ? { size } : {}), ...(tilt ? { tilt } : {}) }))];
  return { id, name, grade, angle, colour, goal, holds, climb: true, move: { limb: 'LH', to: 'c' }, sel: 'LF', eye: 1.32, height: Math.max(...hands.map(h => h[2])), start: { on: more.way === 'left' ? { LH: 'b', RH: 'a', LF: 'f2', RF: 'f1' } : { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' }, ...more };
}
PROBLEMS.push(
  climb('ladder', 'First ladder', 'V0', 2, '#3f8f4f', 'Big holds all the way. Move your feet up before you reach.',
    [['jug', -0.18, 1.55], ['jug', 0.20, 1.62], ['jug', -0.22, 2.08], ['jug', 0.18, 2.42], ['jug', -0.20, 2.84], ['jug', 0.16, 3.22], ['jug', -0.18, 3.62], ['jug', 0.05, 4.05]],
    [[-0.20, 0.35], [0.22, 0.40], [-0.32, 0.80], [0.34, 1.05], [-0.42, 1.40], [0.42, 1.75], [-0.42, 2.10], [0.42, 2.50]]),
  climb('zigzag', 'Zigzag', 'V2', 8, '#e2b007', 'Right, back left, then right again. Swing your hips over before each change of direction.',
    [['jug', -0.56, 1.60], ['crimp', -0.14, 1.70], ['crimp', -0.16, 1.96], ['crimp', 0.46, 2.27], ['jug', 0.26, 2.60], ['crimp', 0.11, 3.02], ['pocket', -0.56, 3.27], ['crimp', -0.18, 3.55], ['jug', -0.02, 3.99], ['jug', 0.43, 4.24]],
    [[-0.62, 0.40], [-0.08, 0.46], [-0.46, 0.88], [0.51, 1.22], [0.10, 1.62], [0.29, 1.97], [-0.80, 2.37], [0.11, 2.71]]),
  climb('swing-gate', 'Swing gate', 'V3', 20, '#7a4aa0', 'A steep diagonal to the left on sidepulls. Watch which way your weight wants to swing.',
    [['jug', 0.43, 1.65], ['crimp', 0.74, 1.75], ['sideL', 0.17, 2.13], ['crimp', 0.41, 2.45], ['jug', -0.08, 2.76], ['sideL', 0.07, 3.00], ['pinch', -0.40, 3.36, 1.25], ['crimp', -0.24, 3.78], ['jug', -0.57, 4.04]],
    [[0.37, 0.40], [0.80, 0.46], [0.21, 0.88], [0.71, 1.21], [-0.15, 1.59], [0.21, 1.99], [-0.46, 2.32], [0.01, 2.67]]),
  climb('roof-line', 'Steep line', 'V4', 32, '#e07a1f', 'Steep and powerful, right and then back left. Turn a hip in on every reach.',
    [['jug', -0.61, 1.90], ['jug', -0.10, 2.00], ['crimp', -0.10, 2.34], ['crimp', 0.67, 2.77], ['jug', 0.12, 3.09], ['crimp', 0.27, 3.46], ['jug', -0.15, 3.82]],
    [[-0.67, 0.40], [-0.04, 0.46], [-0.65, 0.88], [0.28, 1.21], [-0.01, 1.62], [0.69, 2.03], [-0.22, 2.37]]),
  climb('long-way', 'The long way up', '5c', 3, '#1f7fd1', 'A long, friendly wander on a rope, back and forth past three pyramids you can stand on.',
    [['jug', -0.79, 1.60], ['jug', -0.34, 1.70], ['jug', -0.42, 2.06], ['crimp', 0.23, 2.46], ['jug', 0.19, 2.75], ['pinch', 0.78, 3.12, 1.25], ['jug', 0.27, 3.53], ['jug', 0.27, 3.87], ['pocket', -0.32, 4.14], ['jug', -0.33, 4.59], ['crimp', -0.72, 4.98], ['jug', -0.12, 5.26], ['jug', -0.20, 5.58], ['sloper', 0.44, 5.92, 1.25], ['jug', 0.26, 6.41], ['jug', 0.50, 6.68], ['jug', -0.04, 7.10], ['jug', 0.03, 7.42]],
    [[-0.85, 0.40], [-0.28, 0.46], [-0.71, 0.88], [0.17, 1.21], [-0.10, 1.59], [0.84, 1.98], [0.14, 2.34], [0.53, 2.72], [-0.47, 3.11], [-0.11, 3.46], [-0.99, 3.85], [0.01, 4.23], [-0.39, 4.61], [0.56, 4.96], [0.04, 5.37], [0.68, 5.71], [-0.26, 6.10]], { rope: true, volumes: [{ type: 'volume', u: 0.75, v: 2.6, size: 1.25 }, { type: 'volume', u: -0.75, v: 4.2, size: 1.25 }, { type: 'volume', u: 0.7, v: 5.6, size: 1 }] }),
  climb('thin-air', 'Thin air', '6b+', 17, '#d85c8a', 'Small holds that switch direction twice over the whole rope. Rest on straight arms where you can.',
    [['jug', -0.85, 1.60], ['crimp', -0.43, 1.70], ['crimp', -0.56, 2.04], ['jug', -0.04, 2.35], ['pinch', -0.16, 2.74, 1.25], ['crimp', 0.36, 2.98], ['crimp', 0.30, 3.40], ['jug', 0.62, 3.74], ['crimp', 0.07, 4.09], ['crimp', 0.32, 4.36], ['pinch', -0.25, 4.76, 1.25], ['jug', -0.09, 5.01], ['crimp', -0.59, 5.43], ['crimp', -0.08, 5.78], ['jug', -0.30, 6.08], ['crimp', 0.17, 6.45], ['crimp', -0.02, 6.74], ['pinch', 0.49, 7.10, 1.25], ['jug', 0.47, 7.43]],
    [[-0.91, 0.40], [-0.37, 0.46], [-0.79, 0.88], [0.00, 1.24], [-0.40, 1.66], [0.55, 2.02], [0.16, 2.42], [0.78, 2.78], [-0.03, 3.20], [0.35, 3.62], [-0.56, 3.97], [-0.11, 4.35], [-0.63, 4.76], [0.23, 5.17], [-0.26, 5.57], [0.61, 5.95]], { rope: true }),
);
PROBLEMS.push(
  climb('stepping-up', 'Stepping up', 'V1', 6, '#2a9d9a', 'A diagonal to the right with your first small edge and your first sloper. Move your feet across before your hands: getting off the sloper near the top is the hard part.',
    [['jug', -0.67, 1.60], ['jug', -0.31, 1.70, 1.25], ['crimp', -0.46, 2.13, 1.4], ['jug', 0.04, 2.41, 1.25], ['pinch', -0.13, 2.76, 1.5], ['sloper', 0.36, 3.22, 1.1], ['jug', 0.27, 3.58, 1.4], ['jug', 0.56, 3.92]],
    [[-0.73, 0.40], [-0.25, 0.46], [-0.78, 0.88], [0.07, 1.25], [-0.33, 1.63], [0.43, 2.04], [0.07, 2.44]]),
  climb('round-edges', 'Round edges', 'V3', 14, '#c2543d', 'Slopers that wander right, past a pyramid, and back. Hang under them and stay low.',
    [['jug', -0.80, 1.60], ['sloper', -0.33, 1.70, 1.25], ['crimp', -0.44, 2.06], ['sloper', 0.14, 2.38, 1.25], ['jug', 0.00, 2.63], ['sloper', 0.65, 3.00, 1.25], ['crimp', 0.43, 3.39], ['sloper', 0.64, 3.70, 1.25], ['jug', 0.33, 4.03]],
    [[-0.86, 0.40], [-0.27, 0.46], [-0.67, 0.88], [0.23, 1.28], [-0.19, 1.69], [0.85, 2.09], [0.16, 2.49]], { volumes: [{ type: 'volume', u: -0.7, v: 2.6, size: 1 }] }),
  climb('steady-on', 'Steady on', '6a', 6, '#5b8c2a', 'Straight up, then a long slant left and back again. Use the good holds to plan the next two moves.',
    [['jug', 0.39, 1.60], ['jug', 0.72, 1.70], ['crimp', 0.42, 2.10], ['pocket', 0.72, 2.38], ['jug', 0.35, 2.72], ['pinch', 0.63, 3.05, 1.25], ['crimp', -0.09, 3.52], ['jug', -0.01, 3.86], ['sideL', -0.50, 4.12], ['jug', -0.48, 4.45], ['crimp', -1.06, 4.90], ['sloper', -0.65, 5.28, 1.25], ['jug', -0.91, 5.54], ['pocket', -0.49, 5.95], ['crimp', -0.69, 6.32], ['jug', -0.16, 6.62], ['jug', -0.25, 6.93], ['jug', 0.15, 7.32]],
    [[0.33, 0.40], [0.78, 0.46], [0.25, 0.88], [0.79, 1.27], [0.12, 1.64], [0.83, 2.01], [-0.22, 2.42], [0.29, 2.77], [-0.80, 3.18], [-0.46, 3.55], [-1.12, 3.95], [-0.46, 4.30], [-0.96, 4.67], [-0.34, 5.02], [-0.88, 5.41], [0.06, 5.77]], { rope: true, volumes: [{ type: 'volume', u: 0.6, v: 4.5, size: 1 }] }),
  climb('no-rest', 'No rest', '7a', 24, '#3b3f8f', 'Steep, long and never straight. Get your feet right before every single reach.',
    [['jug', 0.22, 1.60], ['jug', 0.53, 1.70], ['crimp', 0.01, 2.00], ['crimp', 0.14, 2.39], ['pinch', -0.37, 2.70, 1.25], ['jug', -0.32, 3.09], ['crimp', -0.47, 3.38], ['crimp', 0.09, 3.83], ['pinch', -0.13, 4.05, 1.25], ['crimp', 0.37, 4.46], ['jug', 0.17, 4.74], ['crimp', 0.60, 5.17], ['crimp', 0.19, 5.43], ['pinch', 0.42, 5.88, 1.25], ['crimp', -0.03, 6.16], ['jug', 0.19, 6.60], ['crimp', -0.24, 6.89], ['jug', -0.18, 7.23]],
    [[0.16, 0.40], [0.59, 0.46], [-0.01, 0.88], [0.29, 1.26], [-0.60, 1.63], [-0.07, 2.04], [-0.62, 2.45], [0.18, 2.84], [-0.17, 3.26], [0.58, 3.66], [0.20, 4.04], [0.71, 4.37], [-0.06, 4.71], [0.43, 5.10], [-0.29, 5.43], [0.27, 5.82]], { rope: true }),
);
// More lessons. The wrong way must fail and the right way must work, every time: test/lessons.test.js checks both.
PROBLEMS.push(
  { id: 'step-up', order: 1, name: 'Step up first', angle: 4, colour: '#2f9e6e', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.45,
    goal: 'The top hold is out of reach. Find the extra height without pulling harder.',
    learn: 'High feet give you reach. Step up before you stretch, and let your legs lift you.',
    hints: ['Your arms are already long enough. What is holding you down?', 'Your feet are both low. One foot up is not enough.', 'Put your left foot on hold 3 and your right foot on hold 4, then reach.'],
    holds: [ { id: 'a', type: 'jug', u: -0.18, v: 1.62 }, { id: 'b', type: 'jug', u: 0.20, v: 1.70 }, { id: 'f1', type: 'foot', u: -0.24, v: 0.30 }, { id: 'f2', type: 'foot', u: 0.24, v: 0.34 }, { id: 'f3', type: 'foot', u: -0.28, v: 1.00 }, { id: 'f4', type: 'foot', u: 0.30, v: 1.10 }, { id: 'top', type: 'jug', u: 0.22, v: 2.80 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
  { id: 'long-arms', order: 2, name: 'Hang on straight arms', angle: 30, colour: '#d2553f', hang: 10, tank: 2.6, height: 2.5, move: { limb: 'RH', to: 'b' }, sel: 'LF', eye: 1.3, // tank: small, so that bent arms empty it well inside the 10 seconds
    goal: 'Hang here for 10 seconds without running out of energy. Bent arms drain fast. How can you slow it down?',
    learn: 'Rest on straight arms, so your bones hold you and not your muscles.',
    hints: ['Watch how fast the two energy bars drain. What makes your arms work so hard?', 'A bent elbow works about twice as hard as a straight one, on the very same holds.', 'Choose Straight under Arms, with your hips square, then hang on.'],
    holds: [ { id: 'a', type: 'jug', u: -0.18, v: 1.80 }, { id: 'b', type: 'jug', u: 0.20, v: 1.80 }, { id: 'f1', type: 'foot', u: -0.25, v: 0.55 }, { id: 'f2', type: 'foot', u: 0.25, v: 0.60 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side', arms: 'bent' } },
  { id: 'feet-across', order: 3, name: 'Walk your feet over', angle: 6, colour: '#c77d0a', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.45,
    goal: 'The top hold is up and to the right. Your left hand is on a sidepull. Get your body under the reach first.',
    learn: 'Your hips follow your feet. Move your feet toward the hold first, and lean against the sidepull instead of hanging off it.',
    hints: ['Both feet are out to the left, so your weight is too.', 'Turning your hips will not make up the distance. Move your feet to the right.', 'Put your right foot on hold 3 and your left foot on hold 2, then reach.'],
    holds: [ { id: 'a', type: 'sideL', u: 0, v: 1.72 }, { id: 'b', type: 'jug', u: 0.32, v: 1.62 }, { id: 'f1', type: 'foot', u: -0.64, v: 0.55 }, { id: 'f2', type: 'foot', u: -0.32, v: 0.50 }, { id: 'f3', type: 'foot', u: 0.40, v: 0.65 }, { id: 'top', type: 'jug', u: 0.60, v: 2.62 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
  { id: 'good-hand', order: 4, name: 'Which hand goes?', angle: 25, colour: '#8a4fbf', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.45,
    goal: 'Either hand can reach the top hold. Your left hand is on a tiny edge and your right hand is on a big hold.',
    learn: 'The hand that stays has to hold you. Keep the good hold, and move the hand on the bad one.',
    hints: ['When one hand lets go, the other takes its share too.', 'Can that tiny edge hold you on its own?', 'Keep your right hand on the big hold and reach with your left.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.6, u: -0.20, v: 1.75 }, { id: 'b', type: 'jug', u: 0.20, v: 1.75 }, { id: 'f1', type: 'foot', u: -0.28, v: 0.65 }, { id: 'f2', type: 'foot', u: 0.28, v: 0.68 }, { id: 'top', type: 'jug', u: 0.02, v: 2.50 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
);
PROBLEMS.push(
  climb('odd-shapes', 'Odd shapes', 'V2', 12, '#a8508f', 'An undercling, pinches, a sloper and a pocket round a pyramid. Each one wants to be pulled a different way. One hard move low down, another at the very top.',
    [['jug', 0.31, 1.60], ['pinch', 0.57, 1.70, 1.25], ['under', 0.02, 2.05, 1.1], ['jug', 0.03, 2.36], ['jug', -0.61, 2.73], ['pinch', -0.29, 2.94, 1.25], ['sloper', -0.50, 3.37, 1.25], ['pocket', -0.04, 3.66], ['jug', -0.12, 3.94]],
    [[0.25, 0.40], [0.63, 0.46], [-0.03, 0.88], [0.29, 1.28], [-0.73, 1.70], [-0.08, 2.05], [-0.71, 2.41]], { volumes: [{ type: 'volume', u: 0.5, v: 2.35, size: 1 }] }),
);
// Traverses: holds and footholds are listed in the order you meet them.
PROBLEMS.push(
  climb('sidewalk', 'Sidewalk', 'V1', 3, '#2f7fb8', 'A traverse to the right on big holds. Hand, foot, foot, hand: keep your feet under you.',
    [['jug', -1.62, 1.62], ['jug', -1.24, 1.70], ['jug', -0.80, 1.64], ['jug', -0.38, 1.74], ['jug', 0.06, 1.66], ['jug', 0.48, 1.76], ['jug', 0.92, 1.70], ['jug', 1.36, 1.82]],
    [[-1.66, 0.42], [-1.22, 0.48], [-0.82, 0.40], [-0.40, 0.52], [0.02, 0.44], [0.44, 0.54], [0.88, 0.46], [1.30, 0.56]], { way: 'right' }),
  climb('window-shopping', 'Window shopping', 'V3', 5, '#c4567a', 'A traverse to the right with a different grip at every stop.',
    [['jug', -1.50, 1.64], ['crimp', -1.12, 1.74], ['sloper', -0.74, 1.70, 1.25], ['pinch', -0.34, 1.80, 1.25], ['jug', 0.06, 1.72], ['pocket', 0.44, 1.82], ['sideR', 0.82, 1.80], ['jug', 1.22, 1.88]],
    [[-1.54, 0.42], [-1.10, 0.50], [-0.72, 0.44], [-0.32, 0.56], [0.06, 0.48], [0.44, 0.58], [0.82, 0.50], [1.20, 0.60]], { way: 'right' }),
  climb('crab-walk', 'Crab walk', 'V3', 10, '#c9a21a', 'A traverse to the left on edges. Get your weight across before you let go.',
    [['jug', 1.60, 1.66], ['crimp', 1.22, 1.76], ['crimp', 0.82, 1.68], ['sideL', 0.40, 1.80], ['jug', -0.02, 1.70], ['crimp', -0.42, 1.80], ['crimp', -0.82, 1.72], ['jug', -1.26, 1.84]],
    [[1.62, 0.44], [1.20, 0.52], [0.84, 0.46], [0.44, 0.58], [0.04, 0.46], [-0.38, 0.56], [-0.80, 0.48], [-1.20, 0.60]], { way: 'left' }),
  climb('over-the-hump', 'Over the hump', 'V4', 24, '#8b3fa8', 'A steep traverse to the right, up over the hump and down to the finish.',
    [['jug', -1.58, 1.62], ['crimp', -1.20, 1.72], ['pinch', -0.80, 1.84, 1.25], ['crimp', -0.40, 1.96], ['sideR', 0.02, 2.04], ['jug', 0.42, 1.94], ['crimp', 0.82, 1.82], ['crimp', 1.20, 1.76], ['jug', 1.60, 1.86]],
    [[-1.60, 0.46], [-1.18, 0.52], [-0.80, 0.62], [-0.40, 0.74], [0.02, 0.80], [0.42, 0.72], [0.82, 0.62], [1.20, 0.54], [1.58, 0.62]], { way: 'right' }),
);
// Hips, flags and friction. Every setup here was picked because the physics tells the right choice from the wrong ones each time.
const jug = (id, u, v) => ({ id, type: 'jug', u, v }), chip = (id, u, v) => ({ id, type: 'foot', u, v }), pyramid = { type: 'volume', u: 0.42, v: 1.70, size: 1 };
PROBLEMS.push(
  { id: 'hip-left', order: 6, name: 'Left hip in', angle: 28, colour: '#1a8f8a', move: { limb: 'LH', to: 'top' }, sel: 'LF', eye: 1.4,
    goal: 'Reach the top hold with your left hand. It is up and to the left on a steep wall, and a small edge has to hold you.',
    learn: 'Turn in the hip on the side you reach with. Reaching left, bring the left hip to the wall. Reaching right, bring the right.',
    hints: ['Square to the wall, your weight hangs too far out for that small edge.', 'Which side are you reaching on? Bring that hip to the wall.', 'Choose Left in under Hips, then reach.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.84, u: 0.00, v: 1.83 }, jug('b', -0.33, 1.62), chip('f1', -0.21, 0.95), chip('f2', 0.08, 0.65), jug('top', -0.46, 2.71) ],
    start: { on: { LH: 'b', RH: 'a', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
  { id: 'stay-square', order: 7, name: 'When to stay square', angle: 22, colour: '#b5792a', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.5,
    goal: 'The top hold is above your left hand, and your right hand has to get it. Your right hip is already in. Is that right here?',
    learn: 'Turning a hip in is not always better. To reach across your body, stay square and stand up on both legs. Turned right you fall short, and turned left your arm has to hold far too much.',
    hints: ['Try the reach with each hip in, and look at how hard your arm works.', 'You are reaching across yourself, so neither side is the one to turn.', 'Choose Square under Hips, then reach.'],
    holds: [ jug('a', -0.19, 1.73), jug('b', 0.44, 1.57), chip('f1', -0.28, 0.47), chip('f2', 0.27, 0.61), jug('top', -0.24, 2.71) ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'right', flag: 'side' } },
  { id: 'leg-out', order: 9, name: 'Leg out to the side', angle: 8, colour: '#7b5bd1', move: { limb: 'LH', to: 'top' }, sel: 'RF', eye: 1.6,
    goal: 'There is one foothold, and your left foot is on it. Reach the top with your left hand. Where should your right leg go?',
    learn: 'Holding on with the opposite hand and foot is steady, so stretch the free leg out to the side. Holding on with the same side swings, so cross it.',
    hints: ['Your right hand and left foot stay on. Your weight has to stay between them.', 'Crossing your leg pushes your weight past your left foot, and you swing.', 'Choose To the side under Free leg, then reach.'],
    holds: [ jug('a', -0.19, 1.72), jug('b', 0.25, 2.00), chip('f1', -0.27, 1.11), jug('top', -0.21, 2.93) ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: null }, turn: 'square', flag: 'back' } },
  { id: 'smear', order: 10, name: 'Smear on the bare wall', angle: -12, colour: '#4d8f3a', move: { limb: 'RH', to: 'top' }, sel: 'RF', eye: 1.5,
    goal: 'This wall leans away from you. The footholds are too low to reach from, and there is only one higher up. Use the wall itself.',
    learn: 'Smearing is pressing your shoe flat on the bare wall. Rubber grips only while you push into it, so it works best with one good foothold and a wall that leans back.',
    hints: ['One high foot gives you height, but the other leg needs something to push on.', 'The ring marked 4 is bare wall. Your shoe can still grip there.', 'Put your left foot on hold 3 and your right foot on the bare wall at 4, then reach.'],
    holds: [ jug('a', -0.14, 1.91), jug('b', 0.30, 1.59), chip('f1', -0.26, 0.30), chip('f2', 0.26, 0.30), chip('f3', -0.35, 0.70), { id: 'f4', type: 'face', u: 0.08, v: 1.02, up: 0 }, jug('top', 0.43, 2.86) ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
  { id: 'hang-low', order: 11, name: 'Hang low on a sloper', angle: 2, colour: '#c2543d', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.35,
    goal: 'Your left hand is on a sloper, a round hold with no edge. Reach the top without sliding off it.',
    learn: 'A sloper holds by friction, so it needs you to pull down on it. Stay low with your weight under it. Stepping up makes you pull outward, and you peel off.',
    hints: ['High feet are not always better. What does a round hold need from you?', 'Your weight has to hang below your left hand.', 'Put your left foot on hold 1 and your right foot on hold 2, then reach.'],
    holds: [ { id: 'a', type: 'sloper', size: 1.25, u: -0.24, v: 1.85 }, jug('b', 0.17, 1.73), chip('f1', -0.36, 0.45), chip('f2', 0.14, 0.35), chip('f3', -0.32, 1.39), chip('f4', 0.21, 1.26), jug('top', 0.38, 2.49) ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f3', RF: 'f4' }, turn: 'square', flag: 'side' } },
  { id: 'palm-press', order: 12, name: 'Palm on a pyramid', angle: 7, colour: '#d08a1c', move: { limb: 'LH', to: 'top' }, sel: 'LF', eye: 1.45,
    goal: 'Your right palm is on the sloping face of a pyramid. Either hand can reach the top. Which one goes?',
    learn: 'A palm on a sloping face can push you up, but it can\'t pull you in to the wall. Keep the hand that can pull, and move the palm.',
    hints: ['Look at the loads. How much is your right palm really holding?', 'What stops you falling backwards once your left hand lets go?', 'Keep your left hand on the big hold and reach with your right.'],
    volumes: [pyramid], holds: [ jug('a', -0.21, 1.87), chip('f1', -0.14, 0.54), chip('f2', 0.29, 0.75), jug('top', 0.01, 2.52), ...faces(pyramid, 0) ],
    start: { on: { LH: 'a', RH: 'v1t', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
);
// A slab, and a wall built around pyramids.
PROBLEMS.push(
  climb('lean-back', 'Lean back', 'V1', -10, '#3a8fa3', 'The wall leans away from you. Small holds are enough when your feet carry you.',
    [['crimp', 0.25, 1.60], ['crimp', 0.49, 1.70], ['sloper', -0.11, 2.04, 1.25], ['crimp', 0.01, 2.31], ['crimp', -0.56, 2.68], ['sloper', -0.27, 2.92, 1.25], ['crimp', -0.40, 3.24], ['crimp', 0.24, 3.66], ['jug', 0.26, 3.94]],
    [[0.19, 0.40], [0.55, 0.46], [-0.18, 0.88], [0.20, 1.26], [-0.77, 1.64], [-0.07, 2.02], [-0.39, 2.38]], { volumes: [{ type: 'volume', u: 0.5, v: 2.2, size: 1 }] }),
  climb('pyramid-scheme', 'Pyramid scheme', 'V2', 10, '#b8862b', 'Three big pyramids. Stand on them, press on them, and keep one hand on something you can pull. The small edge halfway up is the hard part.',
    [['jug', -0.68, 1.60], ['jug', -0.22, 1.70], ['pinch', -0.39, 1.98, 1.25], ['jug', 0.33, 2.36], ['crimp', 0.21, 2.68, 0.8], ['sloper', 0.42, 2.94, 1.25], ['jug', -0.06, 3.25], ['crimp', 0.10, 3.62], ['jug', -0.27, 3.94]],
    [[-0.74, 0.40], [-0.16, 0.46], [-0.65, 0.88], [0.39, 1.28], [0.02, 1.69], [0.51, 2.11], [-0.41, 2.46]], { volumes: [{ type: 'volume', u: -0.55, v: 1.05, size: 1.25 }, { type: 'volume', u: 0.35, v: 2.75, size: 1.25 }, { type: 'volume', u: 0.6, v: 1.6, size: 0.8 }] }),
);
// Routes that wander, each with one or two moves clearly harder than the rest.
PROBLEMS.push(
  climb('side-door', 'Side door', 'V2', 6, '#2c8f7b', 'Drift right on good holds, then come back left. One move is far harder than the rest: find it from the ground.',
    [['jug', -0.90, 1.70], ['jug', -0.50, 1.60], ['jug', -0.13, 1.86], ['pocket', -0.53, 2.02], ['jug', 0.46, 2.20], ['pocket', -0.12, 2.59], ['sloper', 0.38, 2.95, 1.25], ['pocket', -0.57, 3.24], ['jug', -0.26, 3.45], ['pocket', -1.08, 3.62], ['jug', -0.46, 4.01]],
    [[-0.95, 0.42], [-0.45, 0.48], [-0.17, 0.55], [-0.65, 0.85], [0.59, 1.06], [-0.17, 1.36], [0.50, 1.79], [-0.69, 2.09], [-0.15, 2.17], [-1.06, 2.37], [-0.44, 2.77]]),
  climb('dogleg', 'Dogleg', 'V3', 10, '#d1731f', 'A long slant left to the corner, one hard move out of it, then back right.',
    [['jug', 0.35, 1.60], ['jug', 0.75, 1.70], ['sloper', 0.27, 2.02, 1.25], ['sideR', 0.56, 2.12], ['sideR', -0.48, 2.22], ['sloper', -0.17, 2.34, 1.25], ['sideR', -1.10, 2.67], ['crimp', -1.08, 2.96], ['sloper', -0.16, 3.19, 1.25], ['sideL', -0.44, 3.38], ['crimp', 0.31, 3.60], ['jug', -0.16, 4.02]],
    [[0.30, 0.42], [0.80, 0.48], [0.27, 0.84], [0.70, 0.96], [-0.53, 0.95], [-0.14, 1.17], [-1.13, 1.35], [-1.20, 1.79], [-0.07, 2.02], [-0.51, 2.24], [0.34, 2.38], [-0.30, 2.82]]),
  climb('switchback', 'Switchback', 'V3', 15, '#3c62b8', 'Left, up, then right again, with a hard move each way. Get your feet across first.',
    [['jug', 0.65, 1.60], ['jug', 1.05, 1.70], ['pocket', 0.20, 1.74], ['crimp', 0.46, 1.83, 0.8], ['sideL', -0.50, 1.99], ['crimp', -0.25, 2.09], ['pinch', -0.74, 2.50, 1.25], ['sideR', -0.04, 2.67], ['sideL', -0.24, 2.81, 0.8], ['jug', 0.69, 3.06], ['jug', 0.37, 3.43]],
    [[0.60, 0.42], [1.10, 0.48], [0.21, 0.56], [-0.47, 0.71], [-0.19, 0.86], [-0.77, 1.31], [0.05, 1.36], [-0.31, 1.68], [0.70, 1.84], [0.35, 2.28]]),
  climb('sidewinder', 'Sidewinder', 'V4', 22, '#b03a5b', 'Steep, and mostly sideways: right, up, then back left. Save something for the second hard move.',
    [['jug', -1.00, 1.70], ['jug', -0.60, 1.60], ['pocket', -0.13, 1.75], ['pocket', -0.45, 1.83], ['crimp', 0.58, 1.99], ['sloper', 0.30, 2.10, 1.25], ['sideL', 0.91, 2.49], ['pocket', 0.65, 2.59], ['sloper', -0.40, 2.68, 1.25], ['sideR', -0.21, 2.91], ['jug', -0.30, 3.27]],
    [[-1.05, 0.42], [-0.55, 0.48], [-0.02, 0.57], [-0.40, 0.65], [0.59, 0.78], [0.22, 0.81], [1.04, 1.21], [0.60, 1.27], [-0.43, 1.48], [-0.22, 1.71], [-0.25, 2.14]]),
  climb('cross-town', 'Cross town', 'V5', 28, '#5a4fcf', 'A steep, low line to the left that turns back at the end. Hard all the way, and hardest where it turns.',
    [['jug', 0.70, 1.60], ['jug', 1.10, 1.70], ['pocket', 0.25, 1.75], ['crimp', 0.51, 1.85, 0.8], ['sideL', -0.46, 1.99], ['pocket', -0.21, 2.06], ['pocket', -1.25, 2.14], ['sloper', -0.69, 2.40, 1.25], ['jug', -0.78, 2.64], ['jug', -0.45, 2.81]],
    [[0.65, 0.42], [1.15, 0.48], [0.26, 0.57], [-0.47, 0.74], [-0.07, 0.85], [-1.31, 0.92], [-0.55, 1.27], [-0.82, 1.44], [-0.45, 1.67]]),
  climb('sideswipe', 'Sideswipe', 'V5', 33, '#6c8f1f', 'Very steep and nearly level. Cross to the right, then turn back on small holds.',
    [['jug', -1.20, 1.70], ['jug', -0.80, 1.60], ['sloper', -0.35, 1.74, 1.25], ['crimp', -0.65, 1.82], ['crimp', -0.16, 1.91, 0.8], ['crimp', 0.76, 2.02], ['sideL', 0.47, 2.09], ['crimp', 0.98, 2.36], ['pinch', 0.25, 2.65, 1.25], ['jug', 0.55, 2.86]],
    [[-1.25, 0.42], [-0.75, 0.48], [-0.26, 0.44], [-0.79, 0.67], [-0.26, 0.74], [0.74, 0.78], [0.33, 0.90], [1.05, 1.17], [0.22, 1.51], [0.59, 1.58]]),
  climb('river-bend', 'River bend', '6b+', 13, '#1b8aa6', 'Three changes of direction and two hard moves, one low and one high. Rest before each.',
    [['jug', -1.00, 1.70], ['jug', -0.60, 1.60], ['pocket', -0.15, 1.77], ['sloper', -0.44, 1.87, 1.25], ['crimp', 0.48, 1.96], ['crimp', -0.04, 2.35], ['sloper', 0.43, 2.74, 1.25], ['sloper', -0.39, 2.98, 1.25], ['crimp', -0.82, 3.08], ['pocket', -0.57, 3.21], ['jug', -1.56, 3.33], ['crimp', -1.00, 3.69], ['sloper', -1.23, 4.13, 1.25], ['pinch', -0.37, 4.27, 1.25], ['crimp', -0.74, 4.38, 0.8], ['sideR', 0.27, 4.73], ['pinch', -0.11, 5.13, 1.25], ['crimp', 0.36, 5.49], ['sideL', -0.47, 5.75], ['sideR', -0.12, 5.99], ['pocket', -0.66, 6.34], ['jug', -0.23, 6.77]],
    [[-1.05, 0.42], [-0.55, 0.48], [-0.04, 0.59], [-0.50, 0.72], [0.52, 0.71], [-0.13, 1.14], [0.43, 1.48], [-0.45, 1.76], [-0.85, 1.82], [-0.46, 2.00], [-1.62, 2.17], [-0.87, 2.40], [-1.25, 2.99], [-0.22, 3.02], [-0.74, 3.11], [0.30, 3.50], [-0.20, 3.91], [0.39, 4.33], [-0.55, 4.62], [-0.01, 4.85], [-0.68, 5.17], [-0.25, 5.49]], { rope: true }),
  climb('wrong-way-home', 'Wrong way home', '6c', 22, '#a64d9c', 'Left, a long way right, then left again. Two hard moves, with little rest in between.',
    [['jug', 0.60, 1.60], ['jug', 1.00, 1.70], ['pocket', 0.16, 1.82], ['jug', 0.40, 1.93], ['sloper', -0.66, 2.03, 1.25], ['sideL', -0.34, 2.25], ['sideR', -0.43, 2.60], ['sloper', -0.42, 2.96, 1.25], ['sideR', -0.63, 3.09], ['pinch', -0.28, 3.19, 1.25], ['pinch', 0.67, 3.31, 1.25], ['sideL', 0.40, 3.45], ['sideR', 0.89, 3.89, 0.8], ['sloper', 0.75, 4.16, 1.25], ['sloper', 1.30, 4.47, 1.25], ['crimp', 1.32, 4.80], ['pinch', 1.04, 4.94, 1.25], ['sideL', 0.19, 5.08], ['jug', 0.40, 5.23], ['sideR', -0.13, 5.64], ['jug', 0.24, 6.02]],
    [[0.55, 0.42], [1.05, 0.48], [0.10, 0.51], [0.37, 0.80], [-0.74, 0.76], [-0.31, 0.97], [-0.39, 1.45], [-0.29, 1.84], [-0.78, 1.79], [0.78, 2.02], [0.40, 2.19], [1.02, 2.76], [0.62, 2.97], [1.27, 3.18], [1.30, 3.50], [1.09, 3.77], [0.21, 3.92], [-0.20, 4.43], [0.25, 4.79]], { rope: true }),
);
// Jumps. A hold marked dyno is too far to reach and is jumped for, with both hands: src/dyno.js works out the flight.
const far = (u, v, size) => ({ id: 'top', type: 'jug', u, v, size, dyno: true }), low = { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' };
PROBLEMS.push(
  { id: 'dyno', order: 13, dyno: true, name: 'Jump for it', angle: 8, colour: '#c9851f', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.6,
    goal: 'The top hold is too far to reach, so jump: climbers call it a dyno. Drag the hips down, then flick them up toward the hold and let go.',
    button: 'The top hold is too far to reach, so jump: climbers call it a dyno. Sink your hips with the Down / up slider, then press Jump.',
    learn: 'A dyno comes from the legs. Sink low, push hard, and grab at the top of the jump, when you have almost stopped moving.',
    hints: ['Your legs need room to push. Where do your hips have to start?', 'Sink the hips as low as they go, then flick fast.'],
    holds: [ jug('a', -0.2, 1.6), jug('b', 0.2, 1.6), chip('f1', -0.2, 0.55), chip('f2', 0.2, 0.6), far(0.05, 2.88, 1.25) ], start: low },
  { id: 'dyno-side', order: 14, dyno: true, name: 'Aim the jump', angle: 18, colour: '#8a4fbf', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.6,
    goal: 'This hold is up and to the right, and your edges are too small to reach it with one hand. Sink, then jump. Which way should you push?',
    button: 'This hold is up and to the right, and your edges are too small to reach it with one hand. Sink with the Down / up slider, then press Jump: the button aims for you.',
    learn: 'You fly where your legs push you. Straight up, you miss the hold. Too far sideways, you arrive too fast to hold on. Aim your hips at the hold.',
    hints: ['Watch where your body goes after your feet leave. Your hands can only reach an arm\'s length from there.', 'Sink first, then flick the hips along a line to the hold.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.7, u: -0.2, v: 1.6 }, { id: 'b', type: 'crimp', size: 0.9, u: 0.2, v: 1.6 }, chip('f1', -0.2, 0.55), chip('f2', 0.2, 0.6), far(0.55, 2.7, 1.2) ], start: structuredClone(low) },
);
// Boulders with a jump as the hard move: partway up, across to one side, and for the finish.
PROBLEMS.push(
  climb('spring-loaded', 'Spring loaded', 'V3', 12, '#1f8f6b', 'Two small edges, then a big gap. Walk your feet up first, then sink your hips and jump to hold E with both hands.',
    [['jug', -0.35, 1.60], ['jug', 0.05, 1.70], ['crimp', -0.20, 2.02], ['crimp', 0.30, 2.15], ['jug', 0.25, 3.45, 1.05], ['sideL', -0.20, 3.70], ['crimp', 0.20, 4.00], ['jug', -0.10, 4.30]],
    [[-0.40, 0.42], [0.10, 0.48], [-0.25, 0.85], [0.30, 0.95], [-0.05, 1.14], [0.42, 1.20], [0.00, 1.95], [0.50, 2.00], [-0.05, 2.40], [0.40, 2.55]], { jumps: ['e'] }),
  climb('mind-the-gap', 'Mind the gap', 'V4', 12, '#4a63c9', 'The jump goes up and across to the left. Get your feet high, then push toward hold E, not straight up.',
    [['jug', 0.90, 1.60], ['jug', 1.30, 1.70], ['crimp', 0.75, 2.05], ['crimp', 1.10, 2.15], ['jug', 0.45, 3.35, 1.2], ['sloper', 0.05, 3.65, 1.25], ['crimp', 0.45, 3.95], ['jug', 0.15, 4.25]],
    [[0.85, 0.42], [1.35, 0.48], [0.75, 0.85], [1.25, 0.95], [0.72, 1.12], [1.17, 1.18], [0.20, 1.85], [0.65, 1.90], [0.05, 2.30], [0.50, 2.40]], { jumps: ['e'] }),
  climb('big-finish', 'Big finish', 'V5', 22, '#cf4436', 'Steep, on small holds, and the last move is a jump for the top. Save some strength for it.',
    [['jug', -0.60, 1.60], ['jug', -0.20, 1.70], ['crimp', -0.35, 2.05], ['sideR', 0.20, 2.25], ['crimp', -0.05, 2.50], ['crimp', 0.35, 2.60], ['jug', 0.25, 3.80, 1.05]],
    [[-0.65, 0.42], [-0.15, 0.48], [-0.50, 0.85], [0.10, 0.95], [-0.20, 1.30], [0.25, 1.35], [-0.05, 1.52], [0.40, 1.55]], { jumps: ['top'] }),
);
// What the menus show, easiest first. The number in PROBLEMS never changes.
const GRADES = ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', '5c', '6a', '6b+', '6c', '7a'];
export const LESSONS = PROBLEMS.filter(p => !p.climb).sort((a, b) => a.order - b.order), CLIMBS = PROBLEMS.filter(p => p.climb).sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade));
export const forHands = h => h.type !== 'foot' && h.type !== 'face'; // the holds a route is made of; the faces of volumes are extras
export const holdName = h => !h ? 'nothing' : h.type === 'face' ? h.volume == null ? 'the bare wall' : `the ${h.side} face of volume ${h.volume}` : h.id === 'top' ? h.end ? 'the finish' : 'the top' : h.type === 'foot' ? 'hold ' + h.id.slice(1) : 'hold ' + h.id.toUpperCase();
// The moves a climber would think of next, best first. Upward: the lowest free hold above both hands, with the lower hand.
// Sideways (way: 'right' or 'left'): the holds are taken in order. The leading hand goes on, then the other hand follows to the hold behind it.
export function nextMoves(p, on) {
  if (p.way) {
    const line = p.holds.filter(forHands).map(h => h.id), at = L => line.indexOf(on[L]), lead = p.way === 'right' ? 'RH' : 'LH', trail = lead === 'RH' ? 'LH' : 'RH', far = Math.max(at(lead), at(trail)), go = L => ({ limb: L, to: line[Math.min(far + 1, line.length - 1)] });
    return at(lead) - at(trail) > 1 ? [{ limb: trail, to: line[at(lead) - 1] }, go(lead)] : [go(lead), go(trail)];
  }
  const H = id => p.holds.find(h => h.id === id), v = L => H(on[L])?.v ?? 0, hi = Math.max(v('LH'), v('RH')), to = p.holds.filter(h => forHands(h) && h.id !== on.LH && h.id !== on.RH && h.v > hi).sort((a, b) => a.v - b.v)[0]?.id ?? 'top', limb = v('LH') <= v('RH') ? 'LH' : 'RH';
  return [{ limb, to }, { limb: limb === 'LH' ? 'RH' : 'LH', to }];
}
export const nextMove = (p, on, limb) => { const m = nextMoves(p, on); return limb ? m.find(x => x.limb === limb) ?? m[0] : m[0]; };
