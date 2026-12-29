// Volumes: big raised pyramids, wedges and boxes bolted to the wall. Their faces can be stood on and pressed, holds on them are lifted and turned with the face, and bodies can't pass through them.
// All in wall terms: [right, up, out], metres.
const FORMS = { volume: { w: 0.32, h: 0.24, d: 0.2 }, wedge: { w: 0.34, h: 0.22, d: 0.18 }, box: { w: 0.30, h: 0.20, d: 0.16 } }, GROW = { 0.8: 0.7, 1: 1, 1.25: 1.5 };
export const dims = o => { const k = GROW[o.size] ?? 1, FORM = FORMS[o.type] ?? FORMS.volume; return [FORM.w * k, FORM.h * k, FORM.d * Math.min(k, 1.25)]; }; // half width, half height, how far it stands out
const turn = (o, u, v, way = 1) => { const t = (o.tilt ?? 0) * Math.PI / 180 * way, c = Math.cos(t), s = Math.sin(t); return [u * c + v * s, v * c - u * s]; };
// A wedge is a ledge with a ramp under it, a box is flat-fronted with steep sides. Both are the space under a few flat sheets: the lowest sheet at a point is the surface there. g: how it climbs, across and up.
const STEEP = 5, LIP = 0.7, flat = o => o.type === 'wedge' || o.type === 'box';
const sheets = o => { const [W, H, D] = dims(o), s = STEEP * D, sides = [[s, -s / W, 0], [s, s / W, 0]]; return o.type === 'box' ? [[D, 0, 0], ...sides, [s, 0, -s / H], [s, 0, s / H]] : [[D / (1 + LIP), 0, D / (1 + LIP) / H], [D / (1 - LIP), 0, -D / (1 - LIP) / H], ...sides]; };
function cut(o, u, v) { const [x, y] = turn(o, u - o.u, v - o.v, -1); let d = Infinity, g; for (const [c, a, b] of sheets(o)) { const z = c + a * x + b * y; if (z < d) { d = z; g = [a, b]; } } return { d: Math.max(0, d), g }; }
// Corner points of every flat piece, for drawing: [right, up, out] from the middle.
export function pieces(o) {
  const [W, H, D] = dims(o), e = 1 - 1 / STEEP, A = [-W, -H, 0], B = [W, -H, 0], C = [W, H, 0], E = [-W, H, 0]; if (o.type === 'box') { const a = [-W * e, -H * e, D], b = [W * e, -H * e, D], c = [W * e, H * e, D], d = [-W * e, H * e, D]; return [[a, b, c, d], [A, B, b, a], [B, C, c, b], [C, E, d, c], [E, A, a, d]]; }
  if (o.type === 'wedge') { const l = [-W * e, H * LIP, D], r = [W * e, H * LIP, D]; return [[A, B, r, l], [l, r, C, E], [B, C, r], [E, A, l]]; } const t = [0, 0, D]; return [[A, B, t], [B, C, t], [C, E, t], [E, A, t]];
}
// How far out the wall is at a point, and which way it faces there.
export function surface(list, u, v) {
  let best = { d: 0, n: [0, 0, 1] }; if (list) for (const o of list) { if (flat(o)) { const c = cut(o, u, v); if (c.d > best.d) { const [p, q] = turn(o, -c.g[0], -c.g[1]), l = Math.hypot(p, q, 1); best = { d: c.d, n: [p / l, q / l, 1 / l] }; } continue; } const [W, H, D] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1), a = Math.abs(x) / W, b = Math.abs(y) / H, d = D * (1 - Math.max(a, b)); if (d <= best.d) continue; const side = a > b, [p, q] = turn(o, side ? Math.sign(x) * D / W : 0, side ? 0 : Math.sign(y) * D / H), l = Math.hypot(p, q, 1); best = { d, n: [p / l, q / l, 1 / l] }; }
  return best;
}
export const depth = (list, u, v) => { let m = 0; for (const o of list) { if (flat(o)) { m = Math.max(m, cut(o, u, v).d); continue; } const [W, H, D] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1); m = Math.max(m, D * (1 - Math.max(Math.abs(x) / W, Math.abs(y) / H))); } return m; };
export const inside = (o, u, v) => { if (flat(o)) return cut(o, u, v).d > 0; const [W, H] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1); return Math.max(Math.abs(x) / W, Math.abs(y) / H) < 1; };
// Turns a direction given for a flat wall so it fits a face pointing along n.
export function lay(n, a) { if (n[2] > 0.9999) return a; const c = [-n[1], n[0], 0], k = (c[0] * a[0] + c[1] * a[1]) / (1 + n[2]); return [a[0] * n[2] + c[1] * a[2] + c[0] * k, a[1] * n[2] - c[0] * a[2] + c[1] * k, a[2] * n[2] + c[0] * a[1] - c[1] * a[0]]; }
const WAY = ['upper', 'upper right', 'right', 'lower right', 'lower', 'lower left', 'left', 'upper left'];
// The faces worth using, as places a hand or foot can go. One that looks at the floor gives nothing to stand on or press.
export function faces(o, i) {
  const [W, H] = dims(o), e = 1 - 1 / STEEP / 2, at = o.type === 'box' ? [['t', 0, H * e], ['r', W * e, 0], ['b', 0, -H * e], ['l', -W * e, 0], ['f', 0, 0]] : o.type === 'wedge' ? [['t', 0, H * (1 + LIP) / 2], ['r', W * 0.93, H * 0.45], ['f', 0, H * (LIP - 1) / 2], ['l', -W * 0.93, H * 0.45]] : [['t', 0, H / 2], ['r', W / 2, 0], ['b', 0, -H / 2], ['l', -W / 2, 0]]; return at.map(([k, x, y]) => { const [a, b] = turn(o, x, y), n = surface([o], o.u + a, o.v + b).n; return { id: `v${i + 1}${k}`, type: 'face', u: o.u + a, v: o.v + b, up: n[1], side: k === 'f' ? 'front' : WAY[(Math.round(Math.atan2(n[0], n[1]) / (Math.PI / 4)) + 8) % 8], volume: i + 1 }; }).filter(f => f.up > -0.35 && f.v > 0.1);
}
