// Which bones play which part, for the two figures.
const sides = f => ({ L: f('L'), R: f('R') });
export const SKIN = {
  hips: 'root', spine: ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], neck: ['neck01', 'neck02', 'neck03'], head: 'head',
  side: sides(s => ({ clav: 'clavicle.' + s, upper: ['upperarm01.' + s, 'upperarm02.' + s], fore: ['lowerarm01.' + s, 'lowerarm02.' + s], hand: 'wrist.' + s, thigh: ['upperleg01.' + s, 'upperleg02.' + s], shin: ['lowerleg01.' + s, 'lowerleg02.' + s], foot: 'foot.' + s, thumb: [1, 2, 3].map(k => `finger1-${k}.${s}`), fingers: [2, 3, 4, 5].map(f => [1, 2, 3].map(k => `finger${f}-${k}.${s}`)) })),
};
const mx = n => 'mixamorig:' + n;
export const MUSCLE = {
  hips: mx('Hips'), spine: ['Spine', 'Spine1', 'Spine2'].map(mx), neck: [mx('Neck')], head: mx('Head'),
  side: sides(s => { const b = n => mx((s === 'L' ? 'Left' : 'Right') + n); return { clav: b('Shoulder'), upper: [b('Arm')], fore: [b('ForeArm')], hand: b('Hand'), thigh: [b('UpLeg')], shin: [b('Leg')], foot: b('Foot'), toe: b('ToeBase'), thumb: [1, 2, 3].map(k => b('HandThumb' + k)), fingers: ['Index', 'Middle', 'Ring', 'Pinky'].map(f => [1, 2, 3].map(k => b(`Hand${f}${k}`))) }; }),
};
// rest joint positions, by name, for body.js measure()
export function joints(roles, at, toe) {
  const j = { thighL: at(roles.side.L.thigh[0]), thighR: at(roles.side.R.thigh[0]), spine: roles.spine.map(at), neck: at(roles.neck[0]), head: at(roles.head) };
  for (const s of ['L', 'R']) { const r = roles.side[s]; Object.assign(j, { ['clav' + s]: at(r.clav), ['upper' + s]: at(r.upper[0]), ['fore' + s]: at(r.fore[0]), ['hand' + s]: at(r.hand), ['shin' + s]: at(r.shin[0]), ['foot' + s]: at(r.foot), ['toe' + s]: toe[s], ['index' + s]: at(r.fingers[0][0]), ['mid' + s]: at(r.fingers[1][0]), ['pinky' + s]: at(r.fingers[3][0]) }); }
  return j;
}
