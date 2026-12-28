// Every wall must be climbable by the model climber, from the ground to the top hold.
import test from 'node:test'; import assert from 'node:assert/strict'; import { PROBLEMS } from '../src/problems.js'; import { climbIt } from '../tools/climb.mjs';
export const climbTest = id => test(`${id} can be climbed to the top`, async () => { const r = await climbIt(PROBLEMS.find(p => p.id === id)); assert.equal(r.stuck, undefined); assert.ok(Math.max(...r.loads) <= 1); });
