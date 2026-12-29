// Builds the clothed climber from MakeHuman's CC0 base mesh.
//   node tools/build-climber.mjs         ->  models/climber.json + climber.bin (also what the physics is measured from)
//   node tools/build-climber.mjs woman   ->  models/woman.json + woman.bin (drawn to the same measurements, see figure.js)
// Everything is in metres, Y up, facing +Z, rest pose. Bones have identity rest rotation.
import fs from 'node:fs';
const A = new URL('../assets-src/makehuman/', import.meta.url), OUT = new URL('../models/', import.meta.url);
const WOMAN = process.argv[2] === 'woman', NAME = WOMAN ? 'woman' : 'climber';
const read = f => fs.readFileSync(new URL(f, A), 'utf8');

// ---------- base mesh ----------
const V = [], groups = {}; let g = null;
for (const l of read('base.obj').split('\n')) {
  const t = l.trim().split(/\s+/);
  if (t[0] === 'v') V.push(t.slice(1, 4).map(Number));
  else if (t[0] === 'g') g = groups[t[1]] ??= [];
  else if (t[0] === 'f') g.push(t.slice(1).map(s => parseInt(s) - 1));
}
const morph = (f, w) => { for (const l of read(f).split('\n')) { if (!l || l[0] === '#') continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); V[i][0] += x * w; V[i][1] += y * w; V[i][2] += z * w; } };
const SEX = WOMAN ? 'female' : 'male';
morph(`asian-${SEX}-young.target`, 1);
morph(`universal-${SEX}-young-maxmuscle-averageweight.target`, 0.55);
morph(`${SEX}-young-maxmuscle-averageweight-idealproportions.target`, 0.6);
const bodyIdx = [...new Set(groups.body.flat())];
let lo = Infinity, hi = -Infinity; for (const i of bodyIdx) { lo = Math.min(lo, V[i][1]); hi = Math.max(hi, V[i][1]); }
const HEIGHT = 1.75, S = HEIGHT / (hi - lo);
for (const v of V) { v[0] *= S; v[1] = (v[1] - lo) * S; v[2] *= S; }

// ---------- skeleton ----------
const rig = JSON.parse(read('default.mhskel')), weights = JSON.parse(read('default_weights.mhw')).weights;
const joint = n => { const a = rig.joints[n], c = [0, 0, 0]; for (const i of a) for (let k = 0; k < 3; k++) c[k] += V[i][k] / a.length; return c; };
const HEADISH = /^(jaw|levator|oculi|orbicularis|oris|risorius|special|temporalis|tongue|eye)/;
const target = b => HEADISH.test(b) ? 'head' : b.startsWith('breast') ? 'spine02' : b.startsWith('toe') ? 'foot.' + b.at(-1) : b;
const bones = [], bi = {};
const add = n => { if (n in bi) return; const p = rig.bones[n].parent; if (p) add(p); bi[n] = bones.length; bones.push({ name: n, parent: p ? bi[p] : -1, head: joint(rig.bones[n].head), tail: joint(rig.bones[n].tail) }); };
for (const n in rig.bones) if (target(n) === n) add(n);
const W = V.map(() => new Map());
for (const b in weights) { const t = bi[target(b)]; for (const [v, w] of weights[b]) W[v].set(t, (W[v].get(t) || 0) + w); }
const J = n => bones[bi[n]].head;

// ---------- helpers ----------
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const along = (p, a, b) => { const d = sub(b, a); return dot(sub(p, a), d) / dot(d, d); };
const tri = f => f.length === 4 ? [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] : [f];
const mixW = (a, b, t) => { const m = new Map(); for (const [k, w] of a) m.set(k, w * (1 - t)); for (const [k, w] of b) m.set(k, (m.get(k) || 0) + w * t); return m; };
const wOf = (v, re) => { let s = 0; for (const [k, w] of W[v]) if (re.test(bones[k].name)) s += w; return s; };
// a mesh is {p:[[x,y,z]], w:[Map], f:[[a,b,c]], c?:[[r,g,b]]}
function extract(tris, keep) { // keep(p, v) > 0, triangles cut exactly along the zero line, so hems are clean
  const m = { p: [], w: [], f: [] }, at = new Map(), cut = new Map(), val = new Map();
  const k = v => { if (!val.has(v)) val.set(v, keep(V[v], v)); return val.get(v); };
  const vert = v => { if (!at.has(v)) { at.set(v, m.p.length); m.p.push([...V[v]]); m.w.push(W[v]); } return at.get(v); };
  const edge = (a, b) => { if (a > b) [a, b] = [b, a]; const id = a + ':' + b; if (!cut.has(id)) { const t = k(a) / (k(a) - k(b)); cut.set(id, m.p.length); m.p.push(mix(V[a], V[b], t)); m.w.push(mixW(W[a], W[b], t)); } return cut.get(id); };
  for (const t of tris) {
    const poly = [];
    for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (k(a) > 0) poly.push(vert(a)); if ((k(a) > 0) !== (k(b) > 0)) poly.push(edge(a, b)); }
    for (let i = 2; i < poly.length; i++) m.f.push([poly[0], poly[i - 1], poly[i]]);
  }
  return m;
}
function normals(m) { const n = m.p.map(() => [0, 0, 0]); for (const [a, b, c] of m.f) { const u = sub(m.p[b], m.p[a]), v = sub(m.p[c], m.p[a]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i][k] += x[k]; } return n.map(v => { const l = len(v) || 1; return v.map(x => x / l); }); }
function smooth(m, it, k = 0.5) {
  const nb = m.p.map(() => new Set()), cnt = new Map();
  for (const f of m.f) for (let i = 0; i < 3; i++) { const a = f[i], b = f[(i + 1) % 3]; nb[a].add(b); nb[b].add(a); const id = Math.min(a, b) + ':' + Math.max(a, b); cnt.set(id, (cnt.get(id) || 0) + 1); }
  const bd = new Map(); for (const [id, c] of cnt) if (c === 1) { const [a, b] = id.split(':').map(Number); (bd.get(a) ?? bd.set(a, []).get(a)).push(b); (bd.get(b) ?? bd.set(b, []).get(b)).push(a); }
  for (let n = 0; n < it; n++) m.p = m.p.map((p, i) => { const q = bd.get(i) ?? [...nb[i]]; if (!q.length) return p; const c = [0, 0, 0]; for (const j of q) for (let a = 0; a < 3; a++) c[a] += m.p[j][a] / q.length; return mix(p, c, k); });
}
const inflate = (m, f) => { const n = normals(m); m.p = m.p.map((p, i) => { const d = f(p, i, n[i]); return p.map((x, k) => x + n[i][k] * d); }); };

const T = name => groups[name].flatMap(tri);
const hipY = (J('upperleg01.L')[1] + J('upperleg01.R')[1]) / 2, neck = J('neck01'), wristless = /upperarm|lowerarm|wrist|finger|metacarpal/;
const armT = (p) => { const s = p[0] > 0 ? 'L' : 'R'; return along(p, J('upperarm01.' + s), J('lowerarm01.' + s)); };
const legT = (p) => { const s = p[0] > 0 ? 'L' : 'R'; return along(p, J('upperleg01.' + s), J('lowerleg01.' + s)); };
const isArm = v => wOf(v, wristless);
const TEE_HEM = hipY + 0.015, WAIST = hipY + 0.115;
const collar = p => { const r = Math.hypot(p[0], p[2] - neck[2]); return (neck[1] + 0.012 - (p[2] > neck[2] ? (p[2] - neck[2]) * 0.55 : 0)) - p[1] + Math.max(0, r - 0.075) * 0.9; };
const sleeve = (p, v) => isArm(v) > 0.02 || Math.abs(p[0]) > Math.abs(J('upperarm01.L')[0]) ? (0.56 - armT(p)) * 0.28 : 1;
const teeF = (p, v) => Math.min(p[1] - TEE_HEM, collar(p), sleeve(p, v), wOf(v, /^(neck0[23]|head)/) > 0.5 ? -1 : 1);
const shortsF = (p, v) => Math.min(WAIST - p[1], isArm(v) > 0.02 ? -1 : 1, (0.80 - legT(p)) * 0.42);

const tee = extract(T('helper-tights'), teeF);
smooth(tee, 3); inflate(tee, p => 0.008 + 0.010 * Math.min(1, Math.max(0, (neck[1] - 0.05 - p[1]) / 0.3))); smooth(tee, 2);
const shorts = extract(T('helper-tights'), shortsF);
smooth(shorts, 3); inflate(shorts, p => 0.006 + 0.009 * Math.min(1, Math.max(0, (WAIST - p[1]) / 0.2))); smooth(shorts, 2);

// ---------- shoes: loft the convex outline of the foot so the toes merge into a climbing shoe ----------
const shoe = { p: [], w: [], f: [], c: [] };
const ankleY = J('foot.L')[1];
for (const s of ['L', 'R']) {
  const pts = bodyIdx.filter(v => wOf(v, new RegExp('^foot\\.' + s)) > 0.5 && V[v][1] < ankleY + 0.01).map(v => V[v]);
  const toe = joint(rig.bones['toe2-3.' + s].tail), ank = J('foot.' + s), ax = [toe[0] - ank[0], 0, toe[2] - ank[2]], L = len(ax), d = ax.map(x => x / L), sd = [d[2], 0, -d[0]];
  let t0 = Infinity, t1 = -Infinity; for (const p of pts) { const t = dot(sub(p, ank), d); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  const N = 30, M = 28, base = shoe.p.length;
  for (let i = 0; i <= N; i++) {
    const u = i / N, t = t0 + (t1 - t0) * (0.5 - 0.5 * Math.cos(Math.PI * u)), win = 0.012 + 0.006 * Math.sin(Math.PI * u);
    const near = pts.filter(p => Math.abs(dot(sub(p, ank), d) - t) < win).map(p => [dot(sub(p, ank), sd), p[1]]);
    let cx = 0, y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity; for (const [x, y] of near) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
    const end = Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 14 + 0.02));
    for (let j = 0; j < M; j++) {
      const a = j / M * 2 * Math.PI, e = [Math.cos(a), Math.sin(a)]; let q = [0, 0], best = -Infinity;
      let X = 0, Y = 0, sw = 0; for (const [x, y] of near) { const h = (x - cx) * e[0] + (y - cy) * e[1]; if (h > best) best = h; }
      for (const [x, y] of near) { const h = (x - cx) * e[0] + (y - cy) * e[1], w = Math.exp((h - best) * 500); X += x * w; Y += y * w; sw += w; }
      q = [cx + (X / sw - cx) * end + e[0] * 0.003, cy + (Y / sw - cy) * end + e[1] * 0.003];
      shoe.p.push([ank[0] + d[0] * t + sd[0] * q[0], q[1], ank[2] + d[2] * t + sd[2] * q[0]]);
      shoe.w.push(new Map([[bi['foot.' + s], 1]]));
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = base + i * M + j, b = base + i * M + (j + 1) % M, c = a + M, e = b + M; shoe.f.push([a, b, c], [b, e, c]); }
  for (const i of [0, N]) { const c = shoe.p.length, m = [0, 0, 0]; for (let j = 0; j < M; j++) for (let k = 0; k < 3; k++) m[k] += shoe.p[base + i * M + j][k] / M; shoe.p.push(m); shoe.w.push(new Map([[bi['foot.' + s], 1]])); for (let j = 0; j < M; j++) { const a = base + i * M + j, b = base + i * M + (j + 1) % M; shoe.f.push(i ? [a, b, c] : [b, a, c]); } }
}
smooth(shoe, 3, 0.4);
{ // orient outward
  const n = normals(shoe), c = J('foot.L'); let s = 0; shoe.p.forEach((p, i) => { const q = [p[0] > 0 ? c[0] : -c[0], 0.04, c[2] + 0.06]; s += dot(sub(p, q), n[i]); }); if (s < 0) shoe.f = shoe.f.map(([a, b, c]) => [a, c, b]);
}
const soleY = Math.min(...shoe.p.map(p => p[1])); shoe.c = shoe.p.map(p => p[1] < soleY + 0.022 ? [0.03, 0.03, 0.035] : [1, 1, 1]);

// ---------- skin (parts under cloth removed) and scalp ----------
const covered = v => Math.max(teeF(V[v], v) - 0.018, shortsF(V[v], v) - 0.10, Math.min(teeF(V[v], v), shortsF(V[v], v)) + 0.012, wOf(v, /^foot/) > 0.6 ? ankleY - 0.022 - V[v][1] : -1);
const skin = extract(T('body').filter(t => !t.every(v => covered(v) > 0)), () => 1);
const headV = bodyIdx.filter(v => wOf(v, /^head/) > 0.7); let hx = 0, htop = -Infinity, hzf = -Infinity, hzb = Infinity;
for (const v of headV) { hx = Math.max(hx, Math.abs(V[v][0])); htop = Math.max(htop, V[v][1]); hzb = Math.min(hzb, V[v][2]); hzf = Math.max(hzf, V[v][2]); }
const eyeY = joint(rig.bones['eye.L'].head)[1], hzm = (hzf + hzb) / 2;
const scalpF = (p, v) => { if (wOf(v, /^(head|neck03)/) < 0.5) return -1; const z = (p[2] - hzm) / ((hzf - hzb) / 2); const line = z > 0 ? eyeY + 0.030 + 0.030 * Math.min(1, z * 1.6) : eyeY + 0.035 + z * 0.115; return Math.min(p[1] - line, Math.abs(p[0]) > hx * 0.86 && p[1] < eyeY + 0.035 ? -1 : 1); };
const scalp = extract(T('body'), scalpF); { const bd = new Map(); for (const f of scalp.f) for (let i = 0; i < 3; i++) { const a = Math.min(f[i], f[(i + 1) % 3]), b = Math.max(f[i], f[(i + 1) % 3]), k = a + ':' + b; bd.set(k, (bd.get(k) || 0) + 1); } const e = [...bd].filter(x => x[1] === 1).map(x => scalp.p[+x[0].split(':')[0]]); scalp.c = scalp.p.map(p => { const d = Math.min(1, Math.min(...e.map(q => len(sub(p, q)))) / 0.032); return [d, d, d]; }); }
// her hair is tied up: a bun behind the crown, fixed to the head
const bun = { p: [], w: [], f: [] }; if (WOMAN) { const c = [0, htop - 0.062, hzb - 0.012], R = [0.046, 0.043, 0.038], N = 20, M = 28; for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const a = Math.PI * i / N, b = 2 * Math.PI * j / M, r = 1 + 0.05 * Math.sin(3 * b + 7 * a) * Math.sin(a); bun.p.push([c[0] + R[0] * r * Math.sin(a) * Math.cos(b), c[1] + R[1] * r * Math.sin(a) * Math.sin(b), c[2] - R[2] * r * Math.cos(a)]); bun.w.push(new Map([[bi.head, 1]])); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, d = a + M, e = b + M; bun.f.push([a, b, d], [b, e, d]); } const n = normals(bun), m = N / 2 * M; if (n[m][0] * (bun.p[m][0] - c[0]) < 0) bun.f = bun.f.map(([a, b, d]) => [a, d, b]); }
const eyes = extract([...T('helper-l-eye'), ...T('helper-r-eye')], () => 1);
eyes.c = eyes.p.map(p => { const s = p[0] > 0 ? 'L' : 'R', c = joint(rig.bones['eye.' + s].head), d = sub(p, c), a = Math.hypot(d[0], d[1]) / len(d); return d[2] > 0 && a < 0.2 ? [0.01, 0.01, 0.01] : d[2] > 0 && a < 0.5 ? [0.12, 0.06, 0.03] : [0.85, 0.83, 0.8]; });

// ---------- write ----------
const chunks = [], meshes = {}; let off = 0;
const push = arr => { const b = Buffer.from(arr.buffer); const o = off; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return [o, arr.length]; };
for (const [name, m] of Object.entries({ skin, tee, shorts, shoe, scalp, eyes, ...(WOMAN ? { bun } : {}) })) {
  const si = new Uint16Array(m.p.length * 4), sw = new Float32Array(m.p.length * 4);
  m.w.forEach((w, i) => { const a = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = a.reduce((t, x) => t + x[1], 0) || 1; a.forEach(([b, x], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = x / s; }); });
  meshes[name] = { position: push(new Float32Array(m.p.flat())), normal: push(new Float32Array(normals(m).flat())), skinIndex: push(si), skinWeight: push(sw), index: push(new Uint32Array(m.f.flat())), ...(m.c ? { color: push(new Float32Array(m.c.flat())) } : {}) };
  const un = m.w.filter(w => !w.size).length; console.log(name.padEnd(7), m.p.length, 'verts', m.f.length, 'tris', un ? 'UNWEIGHTED ' + un : '');
  if (!m.f.length || un) throw new Error('bad mesh ' + name);
}
fs.writeFileSync(new URL(NAME + '.bin', OUT), Buffer.concat(chunks));
fs.writeFileSync(new URL(NAME + '.json', OUT), JSON.stringify({ source: 'MakeHuman base mesh, CC0 1.0', height: HEIGHT, markers: { toeL: joint(rig.bones['toe2-3.L'].tail), toeR: joint(rig.bones['toe2-3.R'].tail) }, bones, meshes }));
console.log('bones', bones.length, 'bytes', off, 'shoulder', J('upperarm01.L'), 'hip', J('upperleg01.L'), 'ankle', ankleY);
