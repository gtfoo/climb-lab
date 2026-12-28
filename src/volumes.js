// Volumes: big raised pyramids bolted to the wall. Their faces can be stood on and pressed, holds on them are lifted and turned with the face, and bodies can't pass through them.
// All in wall terms: [right, up, out], metres.
const FORM = { w: 0.32, h: 0.24, d: 0.2 }, GROW = { 0.8: 0.7, 1: 1, 1.25: 1.5 };
export const dims = o => { const k = GROW[o.size] ?? 1; return [FORM.w * k, FORM.h * k, FORM.d * Math.min(k, 1.25)]; }; // half width, half height, how far it stands out
const turn = (o, u, v, way = 1) => { const t = (o.tilt ?? 0) * Math.PI / 180 * way, c = Math.cos(t), s = Math.sin(t); return [u * c + v * s, v * c - u * s]; };
// How far out the wall is at a point, and which way it faces there.
export function surface(list, u, v) {
  let best = { d: 0, n: [0, 0, 1] }; if (list) for (const o of list) { const [W, H, D] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1), a = Math.abs(x) / W, b = Math.abs(y) / H, d = D * (1 - Math.max(a, b)); if (d <= best.d) continue; const side = a > b, [p, q] = turn(o, side ? Math.sign(x) * D / W : 0, side ? 0 : Math.sign(y) * D / H), l = Math.hypot(p, q, 1); best = { d, n: [p / l, q / l, 1 / l] }; }
  return best;
}
export const depth = (list, u, v) => { let m = 0; for (const o of list) { const [W, H, D] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1); m = Math.max(m, D * (1 - Math.max(Math.abs(x) / W, Math.abs(y) / H))); } return m; };
export const inside = (o, u, v) => { const [W, H] = dims(o), [x, y] = turn(o, u - o.u, v - o.v, -1); return Math.max(Math.abs(x) / W, Math.abs(y) / H) < 1; };
// Turns a direction given for a flat wall so it fits a face pointing along n.
export function lay(n, a) { if (n[2] > 0.9999) return a; const c = [-n[1], n[0], 0], k = (c[0] * a[0] + c[1] * a[1]) / (1 + n[2]); return [a[0] * n[2] + c[1] * a[2] + c[0] * k, a[1] * n[2] - c[0] * a[2] + c[1] * k, a[2] * n[2] + c[0] * a[1] - c[1] * a[0]]; }
const WAY = ['upper', 'upper right', 'right', 'lower right', 'lower', 'lower left', 'left', 'upper left'];
// The faces worth using, as places a hand or foot can go. One that looks at the floor gives nothing to stand on or press.
export function faces(o, i) {
  const [W, H] = dims(o); return [['t', 0, H / 2], ['r', W / 2, 0], ['b', 0, -H / 2], ['l', -W / 2, 0]].map(([k, x, y]) => { const [a, b] = turn(o, x, y), n = surface([o], o.u + a, o.v + b).n; return { id: `v${i + 1}${k}`, type: 'face', u: o.u + a, v: o.v + b, up: n[1], side: WAY[(Math.round(Math.atan2(n[0], n[1]) / (Math.PI / 4)) + 8) % 8], volume: i + 1 }; }).filter(f => f.up > -0.35 && f.v > 0.1);
}
