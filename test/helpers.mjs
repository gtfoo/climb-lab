import fs from 'node:fs'; import { SKIN, joints } from '../src/rigs.js'; import { measure } from '../src/body.js';
const c = JSON.parse(fs.readFileSync(new URL('../public/models/climber.json', import.meta.url))), at = n => c.bones.find(b => b.name === n).head;
export const body = measure(joints(SKIN, at, { L: c.markers.toeL, R: c.markers.toeR }));
