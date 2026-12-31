// The gym: panelled wall, holds, mats and light. Everything is generated, there are no image files.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detail } from './figure.js';
import { pieces } from './volumes.js';

const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9E3779B9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
// The pixels are copied out of the canvas: phones may empty a canvas they aren't showing, and the wall then turns black. If it is already empty, plain paint is better than none.
function tex(c, srgb = true, plain = '#808080') {
  const { width: w, height: h } = c, g = c.getContext('2d'); let d = g.getImageData(0, 0, w, h); const lost = () => { let on = 0; for (let i = 0; i < 64; i++) { const k = (i * 7919 + 101) % (w * h) * 4; if (d.data[k + 3] > 200 && d.data[k] + d.data[k + 1] + d.data[k + 2] > 90) on++; } return on < 32; };
  if (lost()) { const v = new THREE.Color().setStyle(plain, THREE.LinearSRGBColorSpace), q = [v.r, v.g, v.b].map(x => Math.round(x * 255)); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = 255; } }
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer), w, h); t.flipY = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

// one 1.2 m panel: textured paint, bolt holes every 20 cm, scuffs and old chalk
function panel(seed, tone) {
  const r = rnd(seed), N = 1024;
  const col = canvas(N, N, g => {
    g.fillStyle = tone; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 26000; i++) { const a = r(); g.fillStyle = `rgba(${a > 0.5 ? '255,255,255' : '40,38,34'},${0.025 + r() * 0.035})`; g.fillRect(r() * N, r() * N, 1 + r() * 2.5, 1 + r() * 2.5); }
    for (let i = 0; i < 22; i++) { const x = r() * N, y = r() * N, R = 30 + r() * 110, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(250,248,243,${0.10 + r() * 0.16})`); q.addColorStop(1, 'rgba(250,248,243,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(30,28,28,${0.05 + r() * 0.13})`; g.lineWidth = 2 + r() * 7; g.lineCap = 'round'; const x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 60, y + 20 + r() * 40, x + (r() - 0.5) * 50, y + 30 + r() * 90); g.stroke(); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = (i + 0.5) * N / 6, y = (j + 0.5) * N / 6; g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x + 1, y + 1.5, 7.5, 0, 7); g.fill(); g.fillStyle = '#1b1a19'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(25,24,22,.75)'; g.lineWidth = 3; g.strokeRect(0, 0, N, N);
    for (const [x, y] of [[40, 40], [N - 40, 40], [40, N - 40], [N - 40, N - 40]]) { g.fillStyle = '#8b8a86'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  });
  const bump = canvas(512, 512, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 52000; i++) { const v = 90 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 512, r() * 512, 1.6, 1.6); } });
  return new THREE.MeshStandardMaterial({ map: tex(col, true, tone), bumpMap: tex(bump, false), bumpScale: 0.9, roughness: 0.88 });
}

const HSHAPE = { jug: [0.098, 0.062, 0.085], crimp: [0.062, 0.028, 0.034], sideR: [0.036, 0.075, 0.046], sideL: [0.036, 0.075, 0.046], sloper: [0.11, 0.09, 0.08], pinch: [0.032, 0.088, 0.058], pocket: [0.082, 0.062, 0.05], under: [0.088, 0.05, 0.062], foot: [0.052, 0.034, 0.046], rail: [0.25, 0.032, 0.044], ball: [0.076, 0.076, 0.09], mono: [0.058, 0.056, 0.046] };
export function holdMesh(type, colour, seed = 1, size = 1) {
  const r = rnd(seed * 977 + 13), s = HSHAPE[type], g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position, ph = [r() * 9, r() * 9, r() * 9, r() * 9], v = new THREE.Vector3(), dark = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const sq = type === 'ball' ? 1 : 1 / Math.pow(Math.abs(v.x) ** 2.7 + Math.abs(v.y) ** 2.7 + Math.abs(v.z) ** 2.7, 1 / 2.7); v.multiplyScalar(sq);
    const wob = type === 'ball' ? 1 : 1 + 0.07 * Math.sin(v.x * 3 + ph[0]) + 0.05 * Math.sin(v.y * 4 + ph[1]) + 0.035 * Math.sin(v.x * 7 + v.z * 5 + ph[2]); let x = v.x * s[0] * wob, y = v.y * s[1] * wob, z = Math.max(v.z, -0.05) * s[2] * wob;
    const taper = 1 - 0.28 * Math.max(0, v.z); x *= taper; if (type !== 'jug') y *= taper;
    if (type === 'jug' && v.y > 0) { const k = Math.exp(-((v.z - 0.38) ** 2) / 0.07) * Math.max(0, 1 - v.x * v.x); y -= k * s[1] * 1.05 * v.y; } // the bucket behind the lip
    if (type === 'under' && v.y < 0) { const k = Math.exp(-((v.z - 0.3) ** 2) / 0.09) * Math.max(0, 1 - v.x * v.x); y -= k * s[1] * 0.72 * v.y; } // hollow underneath, for the fingers
    if (type === 'pinch') x *= 1 - 0.3 * (1 - v.y * v.y) * Math.max(0, 1 - v.z); // waisted
    if (type === 'pocket' || type === 'mono') { const k = Math.exp(-(((x / (type === 'mono' ? 0.0145 : 0.027)) ** 2 + ((y - 0.006) / 0.017) ** 2) ** 2)) * (v.z > 0 ? 1 : 0); z -= k * s[2] * 0.92; dark[i] = k; } // the hole
    if (type === 'sideR' && v.x > 0) x -= Math.exp(-((v.z - 0.3) ** 2) / 0.08) * s[0] * 0.55 * Math.max(0, 1 - v.y * v.y);
    if (type === 'sideL' && v.x < 0) x += Math.exp(-((v.z - 0.3) ** 2) / 0.08) * s[0] * 0.55 * Math.max(0, 1 - v.y * v.y);
    p.setXYZ(i, x, y, Math.max(z, 0));
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: p.count * 3 }, (_, i) => 1 - 0.85 * dark[i / 3 | 0]), 3));
  const m = detail(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.72, vertexColors: true }), 'n3(vRest*900.)*.7+n3(vRest*350.)*.8', 0.0006, 'float ch=smoothstep(.0,.03,vRest.y)*.55*n3(vRest*70.)+.12*n3(vRest*30.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.92,.89),clamp(ch,0.,.5));');
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true;
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 6), new THREE.MeshStandardMaterial({ color: '#2a2a2c', metalness: 0.8, roughness: 0.4 })); bolt.rotation.x = Math.PI / 2; bolt.position.z = s[2] * 0.93; if (type === 'pocket') bolt.position.set(0.052, -0.022, s[2] * 0.72); if (type === 'mono') bolt.position.set(0.034, -0.024, s[2] * 0.74); if (type !== 'foot') o.add(bolt); o.scale.setScalar(size); return o;
}

export function volumeMesh(o) { // plywood, painted with grip
  const tilt = o.tilt ?? 0, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pieces(o).flatMap(p => p.slice(2).flatMap((c, i) => [...p[0], ...p[i + 1], ...c])), 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, detail(new THREE.MeshStandardMaterial({ color: '#77736c', roughness: 0.95 }), 'n3(vRest*700.)*.8+n3(vRest*250.)*.5', 0.0006, 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.84,.8),.18*n3(vRest*9.));')); m.castShadow = m.receiveShadow = true; m.rotation.z = -tilt * Math.PI / 180; return m;
}
export function buildGym(renderer, scene) {
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.34; scene.background = new THREE.Color('#b9b6ae'); scene.fog = new THREE.Fog('#b9b6ae', 17, 42);
  const sun = new THREE.DirectionalLight('#fff0d8', 3.3); sun.position.set(-2.6, 5.6, 5.2); sun.target.position.set(0, 1.3, 0.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.8, right: 2.8, top: 3, bottom: -2.6, near: 1, far: 13 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.7); fill.position.set(4, 3, 4); scene.add(fill, new THREE.HemisphereLight('#ffffff', '#5d6570', 0.4));
  const wall = new THREE.Group(); scene.add(wall); // local x = right, y = up the wall, z = out of it
  const mats = [panel(3, '#cfcac0'), panel(8, '#cbc6bc'), panel(21, '#d2cdc4')]; const pg = new THREE.PlaneGeometry(1.2, 1.2), rows = [];
  for (let i = -3; i < 4; i++) for (let j = 0; j < 8; j++) { const e = new THREE.Mesh(pg, mats[(i * 5 + j * 3 + 21) % 3]); e.position.set(i * 1.2, j * 1.2 + 0.6 - 0.15, 0); e.receiveShadow = true; e.userData.v = j * 1.2 - 0.15; rows.push(e); wall.add(e); }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 0.18), new THREE.MeshStandardMaterial({ color: '#8d7350', roughness: 0.8 })); trim.position.set(0, 4.72, 0); trim.castShadow = true; wall.add(trim);
  // mats
  const vinyl = (c, s) => detail(new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 }), 'n3(vRest*160.)*.6+n3(vRest*vec3(3.,1.,3.))*14.', 0.0009, `float sm=n3(vRest*vec3(2.,1.,2.)+${s}.); diffuseColor.rgb=mix(diffuseColor.rgb*.88,vec3(.8,.8,.78),sm*.05);`);
  for (let i = -3; i < 4; i++) for (let j = 0; j < 3; j++) { const e = new THREE.Mesh(new THREE.BoxGeometry(1.485, 0.3, 1.985), vinyl((i + j) & 1 ? '#1f3d55' : '#24465f', i + j * 3)); e.position.set(i * 1.5, -0.155, j * 2 + 0.4); e.receiveShadow = true; scene.add(e); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#6f6b64', roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.3; floor.receiveShadow = true; scene.add(floor);
  // the room behind the camera and to the sides
  const plaster = new THREE.MeshStandardMaterial({ color: '#c9c5bb', roughness: 0.95 }); for (const x of [-5.6, 5.6]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), plaster); e.position.set(x, 6.7, 4.5); e.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; e.receiveShadow = true; scene.add(e); }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), plaster); back.position.set(0, 6.7, 11); back.rotation.y = Math.PI; scene.add(back);
  return { wall, sun, light(y, x = 0) { sun.position.set(x - 2.6, 4.3 + y, 5.2); sun.target.position.set(x, y, 0.2); }, rise(h) { const n = Math.max(4, Math.ceil((h + 0.15) / 1.2)), top = n * 1.2 - 0.15; for (const e of rows) e.visible = e.userData.v < top - 0.1; trim.position.y = top + 0.07; }, tilt(deg) { wall.rotation.x = deg * Math.PI / 180; } };
}
