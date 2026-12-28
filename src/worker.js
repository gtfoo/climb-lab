import { makeSetup, solve } from './solve.js';
let m; onmessage = ({ data: d }) => { if (d.m) { m = d.m; return; } const set = makeSetup(d.problem, d.state, d.phase); if (d.home) set.home = d.home; const r = solve(set, d.measure ?? m, d.opt ?? {}); postMessage({ id: d.id, x: r.x, cost: r.cost }); };
