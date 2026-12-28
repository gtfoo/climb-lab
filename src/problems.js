export const PROBLEMS = [
  { id: 'barn-door', order: 5, name: 'Flag to stop a swing', angle: 4, colour: '#e8432e', move: { limb: 'LH', to: 'top' }, sel: 'LF', eye: 1.32,
    goal: 'Reach the top hold with your left hand. Your right hand is on a sidepull. Set your feet and hips first.',
    learn: 'This swing is called a barn door. Flagging, which means hanging a free leg out as a counterweight, stops it.',
    hints: ['Your left foot is too low to reach from. Take it off, then decide where that leg should go.', 'With only your right hand and right foot on, your weight needs to move to the right. Which way should your free leg point?', 'Cross your left leg behind or in front. Or put your left foot on hold 1 and let your right leg hang out to the side.'],
    holds: [ { id: 'a', type: 'crimp', u: -0.12, v: 1.72 }, { id: 'b', type: 'sideR', u: 0.24, v: 1.86 }, { id: 'f1', type: 'foot', u: 0.14, v: 0.62 }, { id: 'f2', type: 'foot', u: -0.50, v: 0.12 }, { id: 'top', type: 'jug', u: -0.10, v: 2.55 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f2', RF: 'f1' }, turn: 'square', flag: 'side' } },
  { id: 'hip-turn', order: 6, name: 'Turn a hip in', angle: 32, colour: '#1f7fd1', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.62,
    goal: 'Reach the top hold with your right hand. The left-hand crimp is small, so it can only hold a little over half your weight.',
    learn: 'On steep walls, turning your reaching hip in brings your weight closer to the wall and gives you a longer reach.',
    hints: ['Square to the wall, your knees push your hips away from it, and your arm pays for that.', 'Bring the hip on your reaching side in close to the wall.', 'Turn your right hip in. To take even more off your hand, take your left foot off and balance with that leg.'],
    holds: [ { id: 'a', type: 'crimp', size: 0.92, u: -0.15, v: 2.15 }, { id: 'b', type: 'crimp', u: 0.18, v: 2.07 }, { id: 'f1', type: 'foot', u: -0.45, v: 0.95 }, { id: 'f2', type: 'foot', u: 0.30, v: 1.10 }, { id: 'top', type: 'jug', u: 0.50, v: 2.88 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
];

// Whole climbs. Hands are [type, across, up, size], feet are [across, up]; metres on the wall. Size scales how much a hold can take.
// Grades are estimates: see tools/climb.mjs for how hard each one works the model climber.
export function climb(id, name, grade, angle, colour, goal, hands, feet, more = {}) {
  const holds = [...hands.map(([type, u, v, size = 1, tilt], i) => ({ id: i === hands.length - 1 ? 'top' : String.fromCharCode(97 + i), type, u, v, size, ...(tilt ? { tilt } : {}), ...(more.way && i === hands.length - 1 ? { end: true } : {}) })), ...feet.map(([u, v], i) => ({ id: 'f' + (i + 1), type: 'foot', u, v }))];
  return { id, name, grade, angle, colour, goal, holds, climb: true, move: { limb: 'LH', to: 'c' }, sel: 'LF', eye: 1.32, height: Math.max(...hands.map(h => h[2])), start: { on: more.way === 'left' ? { LH: 'b', RH: 'a', LF: 'f2', RF: 'f1' } : { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' }, ...more };
}
PROBLEMS.push(
  climb('ladder', 'First ladder', 'V0', 2, '#3f8f4f', 'Big holds all the way. Move your feet up before you reach.',
    [['jug', -0.18, 1.55], ['jug', 0.20, 1.62], ['jug', -0.22, 2.08], ['jug', 0.18, 2.42], ['jug', -0.20, 2.84], ['jug', 0.16, 3.22], ['jug', -0.18, 3.62], ['jug', 0.05, 4.05]],
    [[-0.20, 0.35], [0.22, 0.40], [-0.32, 0.80], [0.34, 1.05], [-0.42, 1.40], [0.42, 1.75], [-0.42, 2.10], [0.42, 2.50]]),
  climb('zigzag', 'Zigzag', 'V2', 8, '#e2b007', 'Small edges on a slight overhang. Let your feet do the work.',
    [['crimp', -0.20, 1.60], ['crimp', 0.18, 1.70], ['crimp', -0.34, 2.12, 0.95], ['crimp', 0.12, 2.50, 0.95], ['jug', -0.30, 2.92], ['crimp', 0.20, 3.25, 0.95], ['crimp', -0.16, 3.62], ['jug', 0.14, 4.05]],
    [[-0.28, 0.40], [0.26, 0.45], [-0.42, 0.92], [0.34, 1.20], [-0.50, 1.55], [0.42, 2.00], [-0.48, 2.45], [0.44, 2.62]]),
  climb('swing-gate', 'Swing gate', 'V4', 20, '#7a4aa0', 'Sidepulls on an overhang. Watch which way your weight wants to swing.',
    [['jug', -0.16, 1.62], ['crimp', 0.20, 1.72], ['sideL', -0.40, 2.12], ['crimp', 0.06, 2.46], ['sideR', 0.34, 2.72], ['crimp', -0.08, 3.05], ['crimp', 0.26, 3.42], ['jug', 0.00, 3.90]],
    [[-0.26, 0.45], [0.26, 0.50], [-0.40, 1.02], [0.36, 1.18], [-0.46, 1.62], [0.46, 1.95], [-0.36, 2.25], [0.44, 2.45]]),
  climb('roof-line', 'Steep line', 'V5', 32, '#e07a1f', 'Steep and powerful. Turn a hip in on every reach.',
    [['jug', -0.18, 1.85], ['jug', 0.18, 1.95], ['crimp', -0.26, 2.40, 0.95], ['crimp', 0.18, 2.72, 0.95], ['crimp', -0.18, 3.10, 0.95], ['jug', 0.24, 3.46], ['jug', -0.02, 3.95]],
    [[-0.28, 0.80], [0.28, 0.85], [-0.38, 1.25], [0.38, 1.50], [-0.42, 1.85], [0.42, 2.15], [-0.36, 2.55]]),
  climb('long-way', 'The long way up', '5c', 3, '#1f7fd1', 'A long, friendly climb on a rope. Take it calmly.',
    [['jug', -0.18, 1.55], ['jug', 0.20, 1.65], ['jug', -0.24, 2.10], ['crimp', 0.16, 2.50], ['jug', -0.12, 2.95], ['jug', 0.30, 3.35], ['crimp', -0.06, 3.78], ['jug', 0.36, 4.18], ['jug', 0.00, 4.62], ['jug', 0.38, 5.00], ['crimp', 0.02, 5.42], ['jug', 0.34, 5.84], ['jug', -0.06, 6.24], ['crimp', 0.26, 6.64], ['jug', -0.12, 7.06], ['jug', 0.10, 7.55]],
    [[-0.20, 0.35], [0.22, 0.42], [-0.34, 0.82], [0.34, 1.10], [-0.42, 1.52], [0.42, 1.90], [-0.34, 2.38], [0.48, 2.72], [-0.30, 3.18], [0.54, 3.62], [-0.24, 4.02], [0.58, 4.46], [-0.22, 4.84], [0.56, 5.28], [-0.24, 5.62], [0.52, 6.06]], { rope: true }),
  climb('thin-air', 'Thin air', '6b+', 17, '#d85c8a', 'Small holds for the whole length of the rope. Rest on straight arms where you can.',
    [['jug', -0.16, 1.58], ['crimp', 0.20, 1.70, 0.92], ['crimp', -0.30, 2.12, 0.92], ['sideR', 0.30, 2.42, 0.92], ['crimp', -0.14, 2.80, 0.92], ['crimp', 0.22, 3.18, 0.92], ['jug', -0.22, 3.60], ['crimp', 0.16, 3.98, 0.92], ['sideL', -0.36, 4.28, 0.92], ['crimp', 0.08, 4.68, 0.92], ['crimp', -0.24, 5.05, 0.92], ['jug', 0.20, 5.46], ['crimp', -0.12, 5.86, 0.92], ['crimp', 0.28, 6.24, 0.92], ['crimp', -0.08, 6.64, 0.92], ['crimp', 0.24, 7.02, 0.92], ['jug', 0.02, 7.50]],
    [[-0.26, 0.42], [0.26, 0.48], [-0.40, 0.95], [0.38, 1.20], [-0.46, 1.62], [0.48, 1.92], [-0.40, 2.40], [0.46, 2.72], [-0.44, 3.10], [0.44, 3.50], [-0.48, 3.88], [0.40, 4.32], [-0.46, 4.66], [0.44, 5.00], [-0.38, 5.44], [0.48, 5.74], [-0.36, 6.20]], { rope: true }),
);
PROBLEMS.push(
  climb('stepping-up', 'Stepping up', 'V1', 6, '#2a9d9a', 'Your first small edges, with big holds between them.',
    [['jug', -0.20, 1.55], ['jug', 0.18, 1.66], ['crimp', -0.26, 2.12], ['jug', 0.22, 2.48], ['crimp', -0.14, 2.90], ['jug', 0.24, 3.28], ['jug', -0.20, 3.68], ['jug', 0.06, 4.08]],
    [[-0.24, 0.38], [0.24, 0.44], [-0.38, 0.90], [0.36, 1.15], [-0.44, 1.52], [0.44, 1.92], [-0.42, 2.30], [0.44, 2.62]]),
  climb('round-edges', 'Round edges', 'V3', 14, '#c2543d', 'Slopers hold only when you hang under them. Stay low, then move.',
    [['jug', -0.18, 1.60], ['sloper', 0.20, 1.72, 1.25], ['crimp', -0.32, 2.08], ['sloper', 0.14, 2.52, 1.25], ['crimp', -0.22, 2.92], ['sideR', 0.36, 3.20], ['sloper', -0.10, 3.62, 1.25], ['jug', 0.18, 4.02]],
    [[-0.28, 0.42], [0.26, 0.48], [-0.42, 0.98], [0.38, 1.22], [-0.46, 1.62], [0.46, 2.00], [-0.42, 2.40], [0.44, 2.66]]),
  climb('steady-on', 'Steady on', '6a', 6, '#5b8c2a', 'Good holds with a few small ones. Use the good ones to plan the next two moves.',
    [['jug', -0.12, 1.58], ['jug', 0.21, 1.70], ['crimp', -0.13, 2.08], ['jug', 0.20, 2.49], ['crimp', -0.21, 2.88], ['jug', 0.18, 3.27], ['sideL', -0.26, 3.64], ['jug', 0.20, 4.01], ['crimp', -0.29, 4.41], ['crimp', 0.14, 4.79], ['jug', -0.27, 5.16], ['crimp', 0.23, 5.56], ['jug', -0.17, 5.95], ['crimp', 0.28, 6.33], ['jug', -0.16, 6.69], ['jug', 0.26, 7.08]],
    [[-0.33, 0.40], [0.45, 0.46], [-0.26, 0.85], [0.47, 1.25], [-0.46, 1.63], [0.41, 1.99], [-0.47, 2.40], [0.28, 2.77], [-0.47, 3.18], [0.48, 3.59], [-0.34, 3.99], [0.39, 4.37], [-0.47, 4.73], [0.32, 5.14], [-0.24, 5.55]], { rope: true }),
  climb('no-rest', 'No rest', '7a', 24, '#3b3f8f', 'Steep, small and long. Get your feet right before every single reach.',
    [['jug', -0.12, 1.58], ['crimp', 0.30, 1.70], ['crimp', -0.16, 2.08], ['crimp', 0.23, 2.48], ['sideL', -0.27, 2.86], ['crimp', 0.23, 3.27], ['jug', -0.25, 3.67], ['crimp', 0.17, 4.08], ['crimp', -0.26, 4.46], ['sideR', 0.13, 4.86], ['crimp', -0.21, 5.26], ['jug', 0.28, 5.68], ['crimp', -0.22, 6.04], ['crimp', 0.26, 6.46], ['crimp', -0.24, 6.86], ['jug', 0.30, 7.27]],
    [[-0.32, 0.40], [0.44, 0.46], [-0.28, 0.84], [0.34, 1.22], [-0.46, 1.60], [0.42, 1.99], [-0.25, 2.40], [0.37, 2.78], [-0.34, 3.17], [0.46, 3.54], [-0.33, 3.90], [0.40, 4.28], [-0.36, 4.70], [0.34, 5.07], [-0.33, 5.45], [0.32, 5.83]], { rope: true }),
);
// More lessons. The wrong way must fail and the right way must work, every time: test/lessons.test.js checks both.
PROBLEMS.push(
  { id: 'step-up', order: 1, name: 'Step up first', angle: 4, colour: '#2f9e6e', move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.45,
    goal: 'The top hold is out of reach. Find the extra height without pulling harder.',
    learn: 'High feet give you reach. Step up before you stretch, and let your legs lift you.',
    hints: ['Your arms are already long enough. What is holding you down?', 'Your feet are both low. One foot up is not enough.', 'Put your left foot on hold 3 and your right foot on hold 4, then reach.'],
    holds: [ { id: 'a', type: 'jug', u: -0.18, v: 1.62 }, { id: 'b', type: 'jug', u: 0.20, v: 1.70 }, { id: 'f1', type: 'foot', u: -0.24, v: 0.30 }, { id: 'f2', type: 'foot', u: 0.24, v: 0.34 }, { id: 'f3', type: 'foot', u: -0.28, v: 1.00 }, { id: 'f4', type: 'foot', u: 0.30, v: 1.10 }, { id: 'top', type: 'jug', u: 0.22, v: 2.80 } ],
    start: { on: { LH: 'a', RH: 'b', LF: 'f1', RF: 'f2' }, turn: 'square', flag: 'side' } },
  { id: 'long-arms', order: 2, name: 'Hang on straight arms', angle: 30, colour: '#d2553f', hang: 50, move: { limb: 'RH', to: 'top' }, sel: 'LF', eye: 1.5,
    goal: 'You need 50 seconds here to work out the move before you reach for the top. Make your arms last.',
    learn: 'Rest on straight arms, so your bones hold you and not your muscles. Then stand up with your legs to reach.',
    hints: ['Look at the time under Arms. It shows how long your elbows can hold this position.', 'A bent elbow works about twice as hard as a straight one, on the very same holds.', 'Choose Straight under Arms, with your hips square, then reach.'],
    holds: [ { id: 'a', type: 'jug', u: -0.18, v: 1.80 }, { id: 'b', type: 'jug', u: 0.20, v: 1.80 }, { id: 'f1', type: 'foot', u: -0.25, v: 0.55 }, { id: 'f2', type: 'foot', u: 0.25, v: 0.60 }, { id: 'top', type: 'jug', u: 0.10, v: 2.65 } ],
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
  climb('odd-shapes', 'Odd shapes', 'V2', 12, '#a8508f', 'Pinches, pockets and an undercling. Each one wants to be pulled a different way.',
    [['jug', -0.18, 1.58], ['pinch', 0.20, 1.68, 1.25], ['under', -0.22, 2.02], ['pocket', 0.26, 2.34], ['pinch', -0.20, 2.76, 1.25], ['jug', 0.20, 3.18], ['pocket', -0.20, 3.56], ['jug', 0.06, 3.98]],
    [[-0.26, 0.40], [0.26, 0.46], [-0.38, 0.92], [0.36, 1.18], [-0.44, 1.55], [0.44, 1.95], [-0.42, 2.32], [0.44, 2.58]]),
);
// Traverses: holds and footholds are listed in the order you meet them.
PROBLEMS.push(
  climb('sidewalk', 'Sidewalk', 'V1', 3, '#2f7fb8', 'A traverse to the right on big holds. Hand, foot, foot, hand: keep your feet under you.',
    [['jug', -1.62, 1.62], ['jug', -1.24, 1.70], ['jug', -0.80, 1.64], ['jug', -0.38, 1.74], ['jug', 0.06, 1.66], ['jug', 0.48, 1.76], ['jug', 0.92, 1.70], ['jug', 1.36, 1.82]],
    [[-1.66, 0.42], [-1.22, 0.48], [-0.82, 0.40], [-0.40, 0.52], [0.02, 0.44], [0.44, 0.54], [0.88, 0.46], [1.30, 0.56]], { way: 'right' }),
  climb('window-shopping', 'Window shopping', 'V2', 5, '#c4567a', 'A traverse to the right with a different grip at every stop.',
    [['jug', -1.50, 1.64], ['crimp', -1.12, 1.74], ['sloper', -0.74, 1.70, 1.25], ['pinch', -0.34, 1.80, 1.25], ['jug', 0.06, 1.72], ['pocket', 0.44, 1.82], ['sideR', 0.82, 1.80], ['jug', 1.22, 1.88]],
    [[-1.54, 0.42], [-1.10, 0.50], [-0.72, 0.44], [-0.32, 0.56], [0.06, 0.48], [0.44, 0.58], [0.82, 0.50], [1.20, 0.60]], { way: 'right' }),
  climb('crab-walk', 'Crab walk', 'V3', 10, '#c9a21a', 'A traverse to the left on edges. Get your weight across before you let go.',
    [['jug', 1.60, 1.66], ['crimp', 1.22, 1.76], ['crimp', 0.82, 1.68], ['sideL', 0.40, 1.80], ['jug', -0.02, 1.70], ['crimp', -0.42, 1.80], ['crimp', -0.82, 1.72], ['jug', -1.26, 1.84]],
    [[1.62, 0.44], [1.20, 0.52], [0.84, 0.46], [0.44, 0.58], [0.04, 0.46], [-0.38, 0.56], [-0.80, 0.48], [-1.20, 0.60]], { way: 'left' }),
  climb('over-the-hump', 'Over the hump', 'V4', 24, '#8b3fa8', 'A steep traverse to the right, up over the hump and down to the finish.',
    [['jug', -1.58, 1.62], ['crimp', -1.20, 1.72], ['pinch', -0.80, 1.84, 1.25], ['crimp', -0.40, 1.96], ['sideR', 0.02, 2.04], ['jug', 0.42, 1.94], ['crimp', 0.82, 1.82], ['crimp', 1.20, 1.76], ['jug', 1.60, 1.86]],
    [[-1.60, 0.46], [-1.18, 0.52], [-0.80, 0.62], [-0.40, 0.74], [0.02, 0.80], [0.42, 0.72], [0.82, 0.62], [1.20, 0.54], [1.58, 0.62]], { way: 'right' }),
);
// What the menus show, easiest first. The number in PROBLEMS never changes.
const GRADES = ['V0', 'V1', 'V2', 'V3', 'V4', 'V5', '5c', '6a', '6b+', '7a'];
export const LESSONS = PROBLEMS.filter(p => !p.climb).sort((a, b) => a.order - b.order), CLIMBS = PROBLEMS.filter(p => p.climb).sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade));
export const forHands = h => h.type !== 'foot' && h.type !== 'face'; // the holds a route is made of; the faces of volumes are extras
export const holdName = h => !h ? 'nothing' : h.type === 'face' ? `the ${h.side} face of volume ${h.volume}` : h.id === 'top' ? h.end ? 'the finish' : 'the top' : h.type === 'foot' ? 'hold ' + h.id.slice(1) : 'hold ' + h.id.toUpperCase();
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
