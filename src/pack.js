// Packs a climber's mesh for the trip to the page: whole numbers instead of floats, each written as the change from the one before, low and high bytes apart so they squeeze well. tools/build-climber.mjs writes it, figure.js reads it.
// What it costs: positions round to 0.03 mm, normals to 0.1 degree, skin weights to 1/255.
const STEP = 16000, NORM = 1000;
const KIND = { position: [3, STEP], normal: [3, NORM], skinIndex: [4, 1], skinWeight: [4, 255], color: [3, 255], index: [1, 1] }, FLAT = { skinIndex: 1, skinWeight: 1 }; // FLAT: no gain from writing changes
export function pack(meshes) { // { name: { attribute: numbers } } -> { bytes, meshes: { name: { attribute: how many } } }
  const out = [], sizes = {}; for (const [name, m] of Object.entries(meshes)) { sizes[name] = {}; for (const [k, a] of Object.entries(m)) {
    const [n, s] = KIND[k], c = a.length / n, q = Array.from(a, v => Math.round(v * s)); sizes[name][k] = a.length;
    if (k === 'skinWeight') for (let i = 0; i < a.length; i += 4) q[i] += 255 - q[i] - q[i + 1] - q[i + 2] - q[i + 3]; // each point's weights still add up to one
    const lo = new Uint8Array(a.length), hi = new Uint8Array(a.length); for (let d = 0; d < n; d++) for (let i = 0, was = 0; i < c; i++) { const v = q[i * n + d], e = FLAT[k] ? v : v - was, z = e < 0 ? -2 * e - 1 : 2 * e; was = v; if (z > 65535) throw Error(`${name} ${k}: too big a step`); lo[d * c + i] = z & 255; hi[d * c + i] = z >> 8; } out.push(lo, hi);
  } }
  const bytes = new Uint8Array(out.reduce((t, b) => t + b.length, 0)); let o = 0; for (const b of out) { bytes.set(b, o); o += b.length; } return { bytes, meshes: sizes };
}
export function unpack(bytes, sizes) {
  const r = {}; let o = 0; for (const [name, m] of Object.entries(sizes)) { r[name] = {}; for (const [k, len] of Object.entries(m)) {
    const [n, s] = KIND[k], c = len / n, a = r[name][k] = new (k === 'index' ? Uint32Array : k === 'skinIndex' ? Uint16Array : Float32Array)(len); for (let d = 0; d < n; d++) for (let i = 0, was = 0; i < c; i++) { const z = bytes[o + d * c + i] | bytes[o + len + d * c + i] << 8, e = z & 1 ? -(z + 1) / 2 : z / 2; was = FLAT[k] ? e : was + e; a[i * n + d] = was / s; } o += 2 * len;
  } } if (o !== bytes.length) throw Error('the climber file does not fit its description'); return r;
}
