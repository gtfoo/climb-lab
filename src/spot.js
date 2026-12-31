// Reads a wall out of a photo: straightens the picture, then finds the holds that share a colour. No page code here, so it can be tested alone.
// A picture is { w, h, data } with data as RGBA bytes. Corners go clockwise from the top left, in pixels.
import { MAX, SIZES } from './walls.js';

export function mapping(to, from) { // the flat-to-flat mapping that takes four points to four others (a homography), as 9 numbers
  const A = to.flatMap(([x, y], i) => { const [u, v] = from[i]; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; });
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-9) return null; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j < 9; j++) A[r][j] -= k * A[c][j]; } }
  return [...A.map((r, i) => r[8] / r[i]), 1];
}
export const through = (m, x, y) => { const d = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / d, (m[3] * x + m[4] * y + m[5]) / d]; };
export function goodCorners(c) { // four corners of something flat seen from the front never fold over
  const turn = c.map((p, i) => { const q = c[(i + 1) % 4], r = c[(i + 2) % 4]; return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]); }); return turn.every(t => t > 400);
}
// Width over height of the real rectangle, worked out from how its corners converge (Zhang and He 2003), taking the middle of the photo as the lens centre.
export function aspect(c, w, h) {
  const [tl, tr, br, bl] = c.map(([x, y]) => [x - w / 2, y - h / 2, 1]), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const plain = (L(tl, tr) + L(bl, br)) / (L(tl, bl) + L(tr, br)), k2 = D(X(tl, br), bl) / D(X(tr, br), bl), k3 = D(X(tl, br), tr) / D(X(bl, br), tr), n2 = tr.map((v, i) => k2 * v - tl[i]), n3 = bl.map((v, i) => k3 * v - tl[i]);
  const f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]), big = Math.max(w, h); if (!Number.isFinite(f2) || f2 < (0.45 * big) ** 2 || f2 > (4 * big) ** 2) return plain; // too square-on to tell, or not believable
  const size = n => Math.sqrt((n[0] ** 2 + n[1] ** 2) / f2 + n[2] ** 2), r = size(n2) / size(n3); return r > plain / 2.5 && r < plain * 2.5 ? r : plain;
}
export function straighten(src, corners, w, h) {
  const m = mapping([[0, 0], [w, 0], [w, h], [0, h]], corners); if (!m) return null; const out = new Uint8ClampedArray(w * h * 4), s = src.data, W = src.w, H = src.h;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const [px, py] = through(m, x + 0.5, y + 0.5), fx = Math.max(0, Math.min(W - 1.001, px - 0.5)), fy = Math.max(0, Math.min(H - 1.001, py - 0.5)), x0 = fx | 0, y0 = fy | 0, a = fx - x0, b = fy - y0, i = (y0 * W + x0) * 4, j = i + W * 4;
    for (let k = 0; k < 3; k++) out[o + k] = (s[i + k] * (1 - a) + s[i + 4 + k] * a) * (1 - b) + (s[j + k] * (1 - a) + s[j + 4 + k] * a) * b; out[o + 3] = 255;
  }
  return { w, h, data: out };
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), cube = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
export function lab(img) { // lightness and two colour axes, where equal steps look about equally different
  const n = img.w * img.h, o = new Float32Array(n * 3), d = img.data; for (let i = 0; i < n; i++) { const r = LIN[d[i * 4]], g = LIN[d[i * 4 + 1]], b = LIN[d[i * 4 + 2]], x = cube((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = cube(0.2126 * r + 0.7152 * g + 0.0722 * b), z = cube((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); o[i * 3] = 116 * y - 16; o[i * 3 + 1] = 500 * (x - y); o[i * 3 + 2] = 200 * (y - z); } return o;
}
export function colourAt(L, w, h, x, y, r) { // the middle colour of a small patch, so one speck of chalk doesn't decide
  const c = [[], [], []]; for (let j = Math.max(0, y - r | 0); j <= Math.min(h - 1, y + r); j++) for (let i = Math.max(0, x - r | 0); i <= Math.min(w - 1, x + r); i++) for (let k = 0; k < 3; k++) c[k].push(L[(j * w + i) * 3 + k]); return c.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
}
// A finger often lands just beside a small hold. This moves to the nearest place that clearly isn't wall; null if there is none within reach.
function snap(L, w, h, x, y, r, reach, wall) {
  const stands = (a, b) => { const c = colourAt(L, w, h, a, b, r); return Math.hypot((c[0] - wall[0]) * 0.8, c[1] - wall[1], c[2] - wall[2]); }, clear = 27; let best = [stands(x, y), x, y]; if (best[0] >= clear) return [x, y];
  for (let d = 2; d <= reach; d += 2) { const n = Math.max(8, Math.ceil(d * 2)); for (let i = 0; i < n; i++) { const X = x + Math.cos(i / n * 2 * Math.PI) * d, Y = y + Math.sin(i / n * 2 * Math.PI) * d; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const s = stands(X, Y); if (s > best[0]) best = [s, X, Y]; } if (best[0] >= clear) break; }
  return best[0] > 14 ? best.slice(1) : null;
}
// The colour a tap stands for. Real holds are chalky, shaded and full of bolt holes, and the grey of those spots is also the grey of the wall. So look at what surrounds the tap: a clear colour there wins over the exact spot touched.
// Returns { colour, x, y }, or null for bare wall. reach: how far off a finger may land, in pixels.
const chroma = (L, i) => Math.hypot(L[i * 3 + 1], L[i * 3 + 2]), VIVID = 16;
export function tapped(L, w, h, x, y, r, reach, ppm) { // close to the finger first, then wider: a brighter hold next door must not win over the one touched
  const most = Math.max(reach, ppm * 0.05); for (const R of [0.02, 0.035, 0.05, 0.08].map(m => m * ppm).filter(R => R < most * 0.9).concat(most)) { const t = within(L, w, h, x, y, r, R, ppm); if (t) return t; }
  const wall = here(L, w, h, x, y, ppm), at = snap(L, w, h, x, y, r, reach, wall); return at && { colour: colourAt(L, w, h, ...at, r), x: at[0], y: at[1] };
}
function here(L, w, h, x, y, ppm) { // the wall just around a place: lamps leave it bright at the top and nearly black at the bottom
  const near = [[], [], []], far = ppm * 0.35, hop = Math.max(1, far / 25 | 0); for (let j = Math.max(0, y - far | 0); j < Math.min(h, y + far); j += hop) for (let i = Math.max(0, x - far | 0); i < Math.min(w, x + far); i += hop) for (let k = 0; k < 3; k++) near[k].push(L[(j * w + i) * 3 + k]);
  return near.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
}
function within(L, w, h, x, y, r, R, ppm) {
  const px = [], wall = here(L, w, h, x, y, ppm), one = Math.max(1, R / 24 | 0);
  for (let j = Math.max(0, y - R | 0); j <= Math.min(h - 1, y + R); j += one) for (let i = Math.max(0, x - R | 0); i <= Math.min(w - 1, x + R); i += one) { const d = Math.hypot(i - x, j - y), q = (j * w + i) * 3; if (d <= R && chroma(L, q / 3) > VIVID && Math.hypot(L[q + 1] - wall[1], L[q + 2] - wall[2]) > VIVID) px.push({ d, i, j, q, a: Math.atan2(L[q + 2], L[q + 1]), c: chroma(L, q / 3) }); }
  const bins = new Float32Array(36), bin = a => Math.floor((a + Math.PI) / (2 * Math.PI) * 36) % 36; for (const p of px) bins[bin(p.a)] += p.c / (1 + (p.d / (R * 0.4)) ** 2); let top = 0, most = 0; bins.forEach((v, i) => { const s = v + bins[(i + 1) % 36] + bins[(i + 35) % 36]; if (s > most) { most = s; top = i; } });
  const same = px.filter(p => { const d = Math.abs(bin(p.a) - top); return Math.min(d, 36 - d) <= 1; }), mid = colourAt(L, w, h, x, y, r), plain = Math.hypot(mid[1], mid[2]) < VIVID || Math.hypot(mid[1] - wall[1], mid[2] - wall[2]) < VIVID, odd = Math.hypot((mid[0] - wall[0]) * 0.8, mid[1] - wall[1], mid[2] - wall[2]) > 27, round = new Set(same.map(p => Math.floor((Math.atan2(p.j - y, p.i - x) + Math.PI) / (2 * Math.PI) * 7.999))).size;
  if (same.length * one * one >= (0.018 * ppm) ** 2 && (!plain || !odd || round >= 5)) { // a black hold beside a pink one is still black: only colour on most sides makes a grey spot part of it
    const best = same.sort((a, b) => b.c - a.c).slice(0, Math.max(5, same.length * 0.6 | 0)), at = [...same].sort((a, b) => a.d - b.d)[0]; return { colour: [0, 1, 2].map(k => best.map(p => L[p.q + k]).sort((a, b) => a - b)[best.length >> 1]), x: at.i, y: at.j }; }
  return null;
}
export function calm(L, w, h, r) { // evens out the two colour axes over r pixels, keeping lightness sharp: phone photos carry specks of false colour
  const row = new Float32Array(Math.max(w, h)); for (const k of [1, 2]) for (const [n, m, step, line] of [[w, h, 1, w], [h, w, w, 1]]) for (let q = 0; q < m; q++) { let s = 0, c = 0; const at = i => (q * line + i * step) * 3 + k; for (let i = 0; i < n; i++) row[i] = L[at(i)]; for (let i = 0; i < Math.min(r, n); i++) { s += row[i]; c++; } for (let i = 0; i < n; i++) { if (i + r < n) { s += row[i + r]; c++; } if (i - r - 1 >= 0) { s -= row[i - r - 1]; c--; } L[at(i)] = s / c; } } return L;
}
function spread(mask, w, h, r, on) { // grows (on = 1) or shrinks (on = 0) the marked area by r pixels, across then down
  for (const [n, m, step, line] of [[w, h, 1, w], [h, w, w, 1]]) { const last = new Int32Array(n); for (let q = 0; q < m; q++) { let s = -1e9; for (let i = 0; i < n; i++) { if (mask[q * line + i * step] === on) s = i; last[i] = s; } s = 1e9; for (let i = n - 1; i >= 0; i--) { const at = q * line + i * step; if (mask[at] === on) s = i; if (i - last[i] <= r || s - i <= r) mask[at] = on; } } }
}
// How a patch lies, from how its pixels spread: long and broad in pixels, and lean, the angle of its long way in degrees (positive: right end lower)
function lie(a, b, c) { const m = (a + b) / 2, d = Math.hypot((a - b) / 2, c); return { long: 3.7 * Math.sqrt(m + d), broad: 3.7 * Math.sqrt(Math.max(0.3, m - d)), lean: Math.atan2(2 * c, a - b) * 90 / Math.PI }; }
// colours: the tapped colours, in lab. match: 0 strict to 1 loose. ppm: pixels in a metre. Returns the patches found, biggest first, in pixels.
export function patches(L, w, h, ppm, colours, match = 0.5) {
  const n = w * h, mask = new Uint8Array(n), limit = 7 + match * 20, turn = (9 + match * 18) * Math.PI / 180, weak = 0.8 - match * 0.45, deep = 34 + match * 26, want = colours.map(c => ({ c, a: Math.atan2(c[2], c[1]), s: Math.hypot(c[1], c[2]) })); let hits = 0;
  // A real colour is recognised by its hue: sun, shade and chalk change how light and how strong it is, far more than which colour it is. Greys, blacks and whites have no hue, so those go by lightness.
  // 1: surely this colour. 3: the right hue but pale, which only counts where it touches a sure part, as the worn or sunlit side of the same hold.
  for (let i = 0; i < n; i++) { const l = L[i * 3], a = L[i * 3 + 1], b = L[i * 3 + 2], s = Math.hypot(a, b); for (const { c, a: hue, s: strong } of want) { let hit = 0; if (strong < VIVID) hit = Math.hypot((l - c[0]) * 0.9, a - c[1], b - c[2]) < limit ? 1 : 0; else if (s > 11) { let d = Math.abs(Math.atan2(b, a) - hue); if (d > Math.PI) d = 2 * Math.PI - d; if (Math.hypot(d / turn, Math.max(0, Math.abs(l - c[0]) - 18) / deep) < 1) hit = s > Math.max(12, strong * weak * Math.min(1, 0.45 + l / 90)) ? 1 : s > Math.max(12, strong * weak * 0.45) ? 3 : 0; } if (hit === 1) { mask[i] = 1; hits++; break; } if (hit) mask[i] = 3; } }
  if (hits > n * (want.every(q => q.s < VIVID) ? 0.15 : 0.3)) return { list: [], wall: true };
  const pale = new Uint8Array(n);
  { const sure = mask.slice(), near = Math.max(2, Math.round(ppm * 0.1)); let edge = []; for (let i = 0; i < n; i++) if (sure[i] === 1) edge.push(i); for (let k = 0; k < near && edge.length; k++) { const next = []; for (const at of edge) { const x = at % w; for (const q of [x && at - 1, x < w - 1 && at + 1, at >= w && at - w, at < n - w && at + w]) if (q !== false && q > 0 && mask[q] === 3) { mask[q] = 1; next.push(q); } } edge = next; } for (let i = 0; i < n; i++) if (mask[i] === 3) { mask[i] = 0; pale[i] = 1; } }
  const r = Math.max(1, Math.round(ppm * 0.008)); spread(mask, w, h, r, 1); spread(mask, w, h, r, 0);
  const list = [], stack = new Int32Array(n), least = (0.022 * ppm) ** 2; // smaller than about 2 cm across is dirt, a bolt or tape
  for (let i = 0; i < n; i++) { if (mask[i] !== 1) continue; let top = 0, end = 0; stack[top++] = i; mask[i] = 2; // the pixels of one patch end up in stack[0..top)
    while (end < top) { const at = stack[end++], x = at % w; if (x && mask[at - 1] === 1) { mask[at - 1] = 2; stack[top++] = at - 1; } if (x < w - 1 && mask[at + 1] === 1) { mask[at + 1] = 2; stack[top++] = at + 1; } if (at >= w && mask[at - w] === 1) { mask[at - w] = 2; stack[top++] = at - w; } if (at < n - w && mask[at + w] === 1) { mask[at + w] = 2; stack[top++] = at + w; } }
    if (top < least) continue; for (const px of split(stack.slice(0, top), w, ppm)) { const p = measure(px, w); if (px.length >= least && Math.max(p.x1 - p.x0, p.y1 - p.y0) < 1.4 * ppm && !((!p.x0 || !p.y0 || p.x1 === w || p.y1 === h) && Math.min(p.x1 - p.x0, p.y1 - p.y0) < 0.07 * ppm) /* a sliver at the edge belongs to something outside the section */) { p.px = px; list.push(p); } } }
  for (const px of alone(pale, mask, L, w, h, ppm)) list.push({ ...measure(px, w), px });
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (inLine(list[i], list[j], ppm, L, w) || halves(list[i], list[j], ppm, L, w, h)) { const px = [...list[i].px, ...list[j].px]; list[i] = { ...measure(px, w), px }; list.splice(j, 1); j = i; } for (const p of list) delete p.px;
  list.sort((a, b) => b.area - a.area); const gap = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1); // chalk can cut a corner off a hold: a crumb right beside a much bigger piece is not a hold of its own
  return { list: list.filter((p, i) => !list.slice(0, i).some(q => p.area < q.area * 0.12 && gap(p, q) < 0.025 * ppm)), wall: false };
}
// A hold that is pale all over, in shade or glare, touches nothing sure. It still counts when it is solid and stands out from what is around it, which a patch of wooden wall never does.
function alone(pale, taken, L, w, h, ppm) {
  const r = Math.max(1, Math.round(ppm * 0.008)), ring = Math.max(3, Math.round(ppm * 0.03)), out = []; spread(pale, w, h, r, 1); spread(pale, w, h, r, 0);
  for (let i = 0; i < pale.length; i++) { if (pale[i] !== 1) continue; const px = [i]; pale[i] = 2; for (let k = 0; k < px.length; k++) { const at = px[k], x = at % w; for (const q of [x ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) if (pale[q] === 1) { pale[q] = 2; px.push(q); } }
    if (px.length < (0.05 * ppm) ** 2) continue; const p = measure(px, w); if (Math.max(p.x1 - p.x0, p.y1 - p.y0) > 0.6 * ppm || p.broad < 0.03 * ppm || !p.x0 || !p.y0 || p.x1 === w || p.y1 === h) continue;
    let a = 0, b = 0; for (const at of px) { a += L[at * 3 + 1]; b += L[at * 3 + 2]; } a /= px.length; b /= px.length; const own = Math.hypot(a, b), mine = new Set(px); let like = 0, all = 0, sure = 0;
    for (let y = Math.max(0, p.y0 - ring); y < Math.min(h, p.y1 + ring); y++) for (let x = Math.max(0, p.x0 - ring); x < Math.min(w, p.x1 + ring); x++) { const at = y * w + x; if (mine.has(at)) continue; all++; if (taken[at]) sure++; if (L[at * 3 + 1] * a + L[at * 3 + 2] * b > own * own * 0.6) like++; }
    if (own > 17 && like < all * 0.28 && !sure) out.push(px); }
  return out;
}
function measure(px, w) { let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; const area = px.length; for (const at of px) { const x = at % w, y = (at - x) / w; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { area, x: sx / area, y: sy / area, x0, x1: x1 + 1, y0, y1: y1 + 1, ...lie(xx / area - (sx / area) ** 2, yy / area - (sy / area) ** 2, xy / area - sx * sy / area / area) }; }
const split = (px, w, ppm) => { for (const m of [0.01, 0.016]) { const l = apart(px, w, Math.max(1, Math.round(ppm * m))); if (l.length > 1) return l; } return arm(px, w, ppm); };
// A thin hold can touch a fat one without any neck. Take away everything too thin for the body: a long strip left over, pointing well away from the body's own line, is another hold.
function arm(px, w, ppm) {
  const all = measure(px, w), W = all.x1 - all.x0 + 2, H = all.y1 - all.y0 + 2, to = at => { const x = at % w; return ((at - x) / w - all.y0 + 1) * W + x - all.x0 + 1; }; for (const m of [0.035, 0.045, 0.055]) { const k = Math.round(ppm * m), g = new Uint8Array(W * H); for (const at of px) g[to(at)] = 1; spread(g, W, H, k, 0); if (!g.includes(1)) break; spread(g, W, H, k + 1, 1);
    const body = px.filter(at => g[to(at)]), rest = new Set(px.filter(at => !g[to(at)])); while (rest.size) { const [i] = rest, st = [i], strip = []; rest.delete(i); while (st.length) { const at = st.pop(); strip.push(at); for (const q of [at - 1, at + 1, at - w, at + w]) if (rest.delete(q)) st.push(q); } if (strip.length < (0.04 * ppm) ** 2) continue; const a = measure(strip, w), b = measure(body, w), off = Math.abs(a.lean - b.lean) % 180; if (a.long > 0.15 * ppm && a.long > a.broad * 2.5 && b.long > b.broad * 1.3 && Math.min(off, 180 - off) > 40) { const s = new Set(strip); return [px.filter(at => !s.has(at)), strip]; } } } return [px];
}
// How broadly two pieces meet, as a share of the shorter one's length, counting a narrow gap that still carries their colour. Faces of one hold, split by gloss or a shadow, meet along a broad front; two holds that touch meet at a point.
function front(a, b, ppm, L, w, h) {
  const g = Math.max(2, Math.round(ppm * 0.13)); if (Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1) > g) return 0;
  let u = 0, v = 0; for (const p of [a, b]) for (const at of p.px) { u += L[at * 3 + 1]; v += L[at * 3 + 2]; } const m = Math.hypot(u, v) || 1, other = new Set(b.px), seen = new Set(a.px), met = new Set(); let edge = a.px;
  for (let k = 0; k <= g && edge.length; k++) { const next = []; for (const at of edge) { const x = at % w; for (const q of [x ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) { if (q < 0 || q >= w * h || seen.has(q)) continue; if (other.has(q)) { met.add(q); continue; } const on = (L[q * 3 + 1] * u + L[q * 3 + 2] * v) / m, turned = Math.abs(L[q * 3 + 2] * u - L[q * 3 + 1] * v) / m; if (on > 9 && turned < on * 0.36) { /* the same hue, so not the wood between two holds */ seen.add(q); next.push(q); } } } edge = next; }
  if (met.size < 3) return 0; const share = measure([...met], w).long / Math.min(a.long, b.long); return share;
}
// Two halves of one hold join up without the whole getting any broader, and their colour runs on between them. A hold leaning against another sticks out, and between two separate holds there is wall.
function halves(a, b, ppm, L, w, h) { if (Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1) > 0.13 * ppm) return false; const whole = measure([...a.px, ...b.px], w); return whole.long < 1.2 * ppm && whole.broad < 1.12 * Math.max(a.broad, b.broad) && front(a, b, ppm, L, w, h) > 0.3; }
// Is there a faint trace of the hold all the way between two pieces, stronger than the wall on either side?
function faint(a, b, ppm, L, w) {
  const mean = [0, 0]; for (const p of [a, b]) for (const at of p.px) { mean[0] += L[at * 3 + 1]; mean[1] += L[at * 3 + 2]; } const m = Math.hypot(...mean) || 1, d = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, off = Math.max(a.broad, b.broad) + 0.02 * ppm, tint = (t, o) => { const at = (Math.round(a.y + uy * t + ux * o) * w + Math.round(a.x + ux * t - uy * o)) * 3; return at >= 0 && at < L.length - 2 ? (L[at + 1] * mean[0] + L[at + 2] * mean[1]) / m : 0; };
  let seen = 0, all = 0; for (let t = a.long / 2; t <= d - b.long / 2; t++) { all++; const on = Math.max(tint(t, 0), tint(t, 0.012 * ppm), tint(t, -0.012 * ppm)); if (on > 9 && on > Math.max(tint(t, off), tint(t, -off)) + 5) seen++; } return seen >= all * 0.8;
}
const inLine = (a, b, ppm, L, w) => { const turn = (p, q) => { const d = Math.abs(p - q) % 180; return Math.min(d, 180 - d); }, way = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; return a.long > a.broad * 2 && b.long > b.broad * 2 && turn(a.lean, b.lean) < 18 && turn(way, a.lean) < 14 && turn(way, b.lean) < 14 && Math.hypot(a.x - b.x, a.y - b.y) - (a.long + b.long) / 2 < (faint(a, b, ppm, L, w) ? 0.25 : 0.08) * ppm; }; // one long hold whose middle is chalked or washed out
// Two holds that touch look like one patch with a narrow neck. Shave the patch down; if it falls into separate solid pieces, share it out between them.
function apart(px, w, shave) {
  let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (const at of px) { const x = at % w, y = (at - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const W = x1 - x0 + 3, H = y1 - y0 + 3, g = new Uint8Array(W * H), to = at => { const x = at % w; return ((at - x) / w - y0 + 1) * W + x - x0 + 1; }; for (const at of px) g[to(at)] = 1; const core = g.slice(); spread(core, W, H, shave, 0);
  const tag = new Int32Array(W * H), size = [0]; for (let i = 0; i < core.length; i++) if (core[i] && !tag[i]) { const id = size.length, st = [i]; tag[i] = id; let k = 0; while (st.length) { const at = st.pop(); k++; for (const q of [at - 1, at + 1, at - W, at + W]) if (core[q] && !tag[q]) { tag[q] = id; st.push(q); } } size.push(k); }
  const deep = core.slice(); spread(deep, W, H, Math.max(1, Math.round(shave * 0.35)), 0); const solid = new Set(); for (let i = 0; i < deep.length; i++) if (deep[i]) solid.add(tag[i]); const most = Math.max(...size), big = size.map((k, i) => solid.has(i) && k > shave * shave * 4 && k > most * 0.05); // each piece must be clearly thicker than the neck was
  if (big.filter(Boolean).length < 2) return [px]; let edge = []; for (let i = 0; i < tag.length; i++) { if (!big[tag[i]]) tag[i] = 0; else if (tag[i]) edge.push(i); }
  while (edge.length) { const next = []; for (const at of edge) for (const q of [at - 1, at + 1, at - W, at + W]) if (g[q] && !tag[q]) { tag[q] = tag[at]; next.push(q); } edge = next; } const out = {}; for (const at of px) (out[tag[to(at)]] ??= []).push(at); return Object.values(out);
}
// The colours of holds on a wall, so a route can be picked without aiming at one. Returns [{ name, colour, count }], most holds first.
const NAMES = [[-150, 'Teal'], [-100, 'Blue'], [-75, 'Blue'], [-32, 'Purple'], [12, 'Pink'], [48, 'Red'], [72, 'Orange'], [112, 'Yellow'], [165, 'Green'], [180, 'Teal']];
export function palette(L, w, h, ppm) {
  const cut = Math.max(1, Math.round(Math.max(w, h) / 520)), W = Math.floor(w / cut), H = Math.floor(h / cut), S = new Float32Array(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) S[(y * W + x) * 3 + k] = L[((y * cut + (cut >> 1)) * w + x * cut + (cut >> 1)) * 3 + k];
  const bins = new Float32Array(72), at = i => ((Math.atan2(S[i * 3 + 2], S[i * 3 + 1]) + Math.PI) / (2 * Math.PI) * 72 | 0) % 72; for (let i = 0; i < W * H; i++) { const c = chroma(S, i); if (c > 22) bins[at(i)] += c * c; } const smooth = Array.from(bins, (v, i) => v * 2 + bins[(i + 1) % 72] + bins[(i + 71) % 72] + (bins[(i + 2) % 72] + bins[(i + 70) % 72]) / 2), peaks = smooth.map((v, i) => [v, i]).filter(([v, i]) => v > 0 && [1, 2].every(d => v >= smooth[(i + d) % 72] && v > smooth[(i + 72 - d) % 72])).sort((a, b) => b[0] - a[0]).slice(0, 10), out = [];
  for (const [, b] of peaks) { const px = []; for (let i = 0; i < W * H; i++) { const c = chroma(S, i), d = Math.abs(at(i) - b); if (c > 22 && Math.min(d, 72 - d) <= 2) px.push([c, i]); } if (px.length < 12) continue; px.sort((a, b) => b[0] - a[0]); const best = px.slice(0, Math.max(12, px.length * 0.3 | 0)), colour = [0, 1, 2].map(k => best.map(q => S[q[1] * 3 + k]).sort((a, b) => a - b)[best.length >> 1]), { list, wall } = patches(S, W, H, ppm / cut, [colour], 0.45); if (wall || list.length < 2 || Math.hypot(colour[1], colour[2]) < 30) continue; // browns and skin are not a route
   
    const same = q => list.filter(p => q.list.some(r => Math.hypot(p.x - r.x, p.y - r.y) < 0.06 * ppm / cut)).length; if (out.some(q => same(q) > 0.4 * Math.min(list.length, q.list.length))) continue; const deg = Math.atan2(colour[2], colour[1]) * 180 / Math.PI; out.push({ name: NAMES.find(q => deg <= q[0])[1], colour, count: list.length, list }); }
  return out.sort((a, b) => b.count - a.count).slice(0, 6).map(({ list, ...q }) => q);
}
// The one patch at a tapped place, whatever its colour: for adding a hold the route's colour missed. null if it has no clear outline.
export function patchAt(L, w, h, ppm, t) {
  const R = Math.round(0.5 * ppm), x0 = Math.max(0, Math.round(t.x) - R), y0 = Math.max(0, Math.round(t.y) - R), W = Math.min(w, Math.round(t.x) + R) - x0, H = Math.min(h, Math.round(t.y) + R) - y0, cut = new Float32Array(W * H * 3); for (let y = 0; y < H; y++) cut.set(L.subarray(((y + y0) * w + x0) * 3, ((y + y0) * w + x0 + W) * 3), y * W * 3);
  const x = t.x - x0, y = t.y - y0, m = 0.03 * ppm, p = patches(cut, W, H, ppm, [t.colour], 0.35).list.find(p => x > p.x0 - m && x < p.x1 + m && y > p.y0 - m && y < p.y1 + m); return p ? { ...p, x: p.x + x0, x0: p.x0 + x0, x1: p.x1 + x0, y: p.y + y0, y0: p.y0 + y0, y1: p.y1 + y0 } : null;
}
// A first guess at what each patch is. From the front only its outline shows, so this is a starting point to correct by hand.
export function guess(wide, tall, up) { // up: metres above the lowest hold of the section
  const big = Math.max(wide, tall); if ((up < 0.85 && big < 0.3) || big < 0.085) return { type: 'foot', size: SIZES.normal }; const r = wide / tall, size = s => big < s * 0.8 ? SIZES.small : big > s * 1.35 ? SIZES.big : SIZES.normal;
  if (r < 0.65) return { type: 'pinch', size: size(0.18) }; if (tall < 0.06 && r > 1.4) return { type: 'crimp', size: size(0.12) }; if (big > 0.27 && r < 1.8) return { type: 'sloper', size: size(0.24) }; return { type: 'jug', size: size(0.17) };
}
// The same guess for a hold lying at an angle. A long hold is taken to be gripped along its upper side, turned with it; one standing nearly upright is a pinch, leaning.
export function guessLying(p, ppm, up) {
  { const w = (p.x1 - p.x0) / ppm, h = (p.y1 - p.y0) / ppm, big = Math.max(w, h); if (big > 0.85 && Math.min(w, h) > 0.55) return { type: 'volume', size: SIZES.big }; } // only the plainly huge: competition holds are often 70 cm across, and an outline can't tell those from a volume
  const wide = (p.x1 - p.x0) / ppm, tall = (p.y1 - p.y0) / ppm, five = a => Math.round(a / 5) * 5; if (!(p.long > p.broad * 1.35)) return guess(wide, tall, up); const steep = Math.abs(p.lean) > 60, tilt = five(steep ? p.lean - Math.sign(p.lean) * 90 : p.lean); if (Math.abs(tilt) < 15) return guess(wide, tall, up);
  const g = steep ? guess(p.broad / ppm, p.long / ppm, up) : guess(p.long / ppm, p.broad / ppm, up); return g.type === 'foot' ? g : { ...g, tilt };
}
export function toHolds(list, w, h, ppm) { // patches -> the builder's holds, with u from the middle of the picture and v from its bottom edge
  const holds = [], n = { hand: 0, foot: 0, volume: 0 }, floor = list.length ? (h - Math.max(...list.map(p => p.y))) / ppm : 0; let left = 0; // whatever is within a leg's length of the lowest hold is for feet
  for (const p of list) { const u = (p.x - w / 2) / ppm, v = (h - p.y) / ppm, g = guessLying(p, ppm, v - floor), kind = g.type === 'foot' || g.type === 'volume' ? g.type : 'hand'; if (Math.abs(u) > MAX.side || v > MAX.high || holds.some(q => Math.hypot(q.u - u, q.v - v) < 0.12) || n[kind] >= { hand: MAX.hands, foot: MAX.feet, volume: MAX.volumes }[kind]) { left++; continue; } n[kind]++; holds.push({ ...g, u, v }); }
  return { holds, left };
}
export const hex = c => { const y = (c[0] + 16) / 116, inv = t => t > 0.2069 ? t ** 3 : (t - 16 / 116) / 7.787, X = inv(y + c[1] / 500) * 0.9505, Y = inv(y), Z = inv(y - c[2] / 200) * 1.089; return '#' + [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z].map(v => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join(''); };
