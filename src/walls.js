// Walls people build themselves: kept in this browser, or passed on as a link. A link can come from anyone, so everything read from one is checked.
import { climb } from './problems.js';
import { faces } from './volumes.js';
export const TYPES = ['jug', 'crimp', 'sloper', 'pinch', 'pocket', 'under', 'sideL', 'sideR', 'foot', 'volume', 'rail', 'ball', 'mono', 'wedge', 'box']; // the order is part of every shared link: only ever add to the end
export const SIZES = { small: 0.8, normal: 1, big: 1.25 }, MAX = { hands: 25, feet: 30, volumes: 8, side: 3.4, low: 0.12, high: 7.6, tilt: 180, slab: -20, angle: 40, name: 40 };
const COLOURS = ['#e8432e', '#1f7fd1', '#3f8f4f', '#e2b007', '#7a4aa0', '#e07a1f', '#2a9d9a', '#d85c8a'], cm = v => Math.round(v * 100) / 100, within = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const isFoot = h => h.type === 'foot', isVolume = h => ['volume', 'wedge', 'box'].includes(h.type), hands = w => w.holds.filter(h => !isFoot(h) && !isVolume(h)), feet = w => w.holds.filter(isFoot), volumes = w => w.holds.filter(isVolume);
export const full = (w, type) => isFoot({ type }) ? feet(w).length >= MAX.feet && 'footholds' : isVolume({ type }) ? volumes(w).length >= MAX.volumes && 'volumes' : hands(w).length >= MAX.hands && 'hand holds'; // what there is no more room for, if so
const newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const starter = n => ({ id: newId(), name: `My wall ${n}`, angle: 8, holds: [['jug', -0.18, 1.55], ['jug', 0.2, 1.65], ['jug', 0, 2.3], ['foot', -0.24, 0.4], ['foot', 0.24, 0.45], ['foot', -0.36, 0.95], ['foot', 0.34, 1.15]].map(([type, u, v]) => ({ type, u, v, size: 1 })) });

export function tidy(d) { // anything -> a wall that is safe to use, or null
  if (!d || typeof d !== 'object' || !Array.isArray(d.holds)) return null; const n = { h: 0, f: 0, v: 0 }, holds = [];
  for (const h of d.holds.slice(0, 200)) { if (!h || !TYPES.includes(h.type) || ![h.u, h.v].every(Number.isFinite)) continue; const foot = isFoot(h), tilt = h.type !== 'ball' /* the same all round */ && Number.isFinite(h.tilt) ? Math.round(within(h.tilt, -MAX.tilt, MAX.tilt)) : 0; if (foot ? n.f++ >= MAX.feet : isVolume(h) ? n.v++ >= MAX.volumes : n.h++ >= MAX.hands) continue; holds.push({ type: h.type, u: cm(within(h.u, -MAX.side, MAX.side)), v: cm(within(h.v, MAX.low, MAX.high)), size: Object.values(SIZES).includes(h.size) ? h.size : 1, ...(tilt ? { tilt } : {}) }); }
  const w = { id: /^w[a-z0-9]{4,20}$/.test(d.id) ? d.id : newId(), name: String(d.name ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, MAX.name) || 'My wall', angle: Number.isFinite(d.angle) ? Math.round(within(d.angle, MAX.slab, MAX.angle)) : 8, holds };
  if (/^#[0-9a-f]{6}$/.test(d.colour)) w.colour = d.colour;
  if (d.way === 'right' || d.way === 'left') w.way = d.way; // which way it travels; none means up
  if (/^(V\d|5c|6a|6b\+|7a)$/.test(d.grade)) w.grade = d.grade; if (d.par > 0 && d.par < 1e5) w.par = +d.par; if (d.tank > 0 && d.tank < 1e4) w.tank = +d.tank; return w;
}
// The start and finish follow from the holds, so nobody has to mark them. Upward: the two lowest hand holds, then the highest. Sideways: the first two, then the last.
// Feet start on the two lowest footholds; sideways, on the two lowest ones under the start.
export function toProblem(w) {
  const up = (a, b) => a.v - b.v || a.u - b.u, pair = l => { const [a, b, ...r] = l; return a && b && b.u < a.u ? [b, a, ...r] : l; }, along = (a, b) => (a.u - b.u) * (w.way === 'left' ? -1 : 1) || a.v - b.v, H = w.way ? hands(w).sort(along) : pair(hands(w).sort(up)), mid = ((H[0]?.u ?? 0) + (H[1]?.u ?? 0)) / 2,
    under = l => { const s = l.filter(h => Math.abs(h.u - mid) < 0.75).sort(up).slice(0, 2).sort(along); return s.length < 2 ? l : [...s, ...l.filter(h => !s.includes(h))]; }, F = w.way ? under(feet(w).sort(along)) : pair(feet(w).sort(up)), row = h => [h.type, h.u, h.v, h.size, h.tilt];
  const p = climb(w.id, w.name, w.grade ?? '', w.angle, w.colour ?? COLOURS[[...w.id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLOURS.length], '', H.map(row), F.map(h => [h.u, h.v, h.size, h.tilt]), { mine: true, ...(w.par ? { par: w.par } : {}), ...(w.tank ? { tank: w.tank } : {}), ...(w.way ? { way: w.way } : {}), height: Math.max(1.8, ...H.map(h => h.v)) });
  p.rope = !w.way && p.height > 4.6; p.goal = p.rope ? 'Your own wall, on a rope.' : 'Your own wall.'; p.src = [...H, ...F]; const vols = volumes(w); if (vols.length) { p.volumes = vols.map(({ type, u, v, size, tilt }) => ({ ...(type !== 'volume' ? { type } : {}), u, v, size, tilt })); vols.forEach((o, i) => { for (const f of faces(o, i)) { p.holds.push(f); p.src.push(o); } });
    if (F.length < 2) { const spots = [...p.holds.filter(h => h.type === 'foot'), ...p.holds.filter(h => h.type === 'face' && h.up > 0.3).sort(up)].slice(0, 2).sort((a, b) => a.u - b.u); if (spots.length === 2) Object.assign(p.start.on, { LF: spots[0].id, RF: spots[1].id }); } } return p; // src[i] is the wall's own record of p.holds[i]
}
export function missing(w) { const h = hands(w).length, f = feet(w).length + volumes(w).length; return h < 3 ? `Add ${3 - h} more hand hold${h === 2 ? '' : 's'}: two to start on and one to finish on.` : f < 2 ? `Add ${2 - f} more foothold${f ? '' : 's'} to stand on at the start.` : ''; }
// How hard the hand holds worked the model climber, read against the built-in climbs.
export const SCALE = { rope: [['5c', 0.28], ['6a', 0.45], ['6b+', 0.61], ['7a', 9]], boulder: [['V0', 0.235], ['V1', 0.36], ['V2', 0.465], ['V3', 0.54], ['V4', 0.62], ['V5', 9]] };
export function gradeOf(loads, rope) { const a = loads.reduce((x, y) => x + y, 0) / loads.length; return SCALE[rope ? 'rope' : 'boulder'].find(g => a < g[1])[0]; }

// links: [version, name, angle, way and colour ('up' or 'left#c83228'), [type, across in cm, up in cm, size, tilt in degrees if any], ...]
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''), un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));
export const toLink = w => b64(JSON.stringify([1, w.name, w.angle, (w.way ?? 'up') + (w.colour ?? ''), ...w.holds.map(h => [TYPES.indexOf(h.type), Math.round(h.u * 100), Math.round(h.v * 100), Object.values(SIZES).indexOf(h.size), ...(h.tilt ? [h.tilt] : [])])]));
export function fromLink(s) { try { if (s.length > 6000) return null; const [v, name, angle, way, ...l] = JSON.parse(un64(s)); if (v !== 1) return null; const w = tidy({ name, angle, way: String(way).split('#')[0], colour: '#' + String(way).split('#')[1], holds: l.map(h => ({ type: TYPES[h[0]], u: h[1] / 100, v: h[2] / 100, size: Object.values(SIZES)[h[3]], tilt: h[4] })) }); return w && !missing(w) ? w : null; } catch { return null; } }

export function shelf(keep) { // the walls saved in this browser
  let list; try { list = JSON.parse(keep.get('walls') ?? '[]').map(tidy).filter(Boolean).slice(0, 100); } catch { list = []; }
  const write = () => { const s = JSON.stringify(list); keep.set('walls', s); return keep.get('walls') === s; };
  return { get all() { return list; }, get: id => list.find(w => w.id === id), save(w) { const i = list.findIndex(x => x.id === w.id); if (i < 0) list.push(w); else list[i] = w; return write(); }, photo(id) { try { const p = JSON.parse(keep.get('photo.' + id)); return p && /^data:image\/jpeg;base64,/.test(p.src) && p.w > 0 && p.h > 0 ? p : null; } catch { return null; } }, setPhoto(id, p) { const s = JSON.stringify(p); keep.set('photo.' + id, s); return keep.get('photo.' + id) === s; }, remove(id) { keep.drop?.('photo.' + id); list = list.filter(w => w.id !== id); return write(); }, same: w => list.find(x => toLink(x) === toLink(w)) };
}
