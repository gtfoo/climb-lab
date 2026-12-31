// Draws a solved pose on a rigged figure. Two figures share this: the clothed climber and the muscle model.
import * as THREE from 'three';
// ?url gives each file a name that changes with its contents, so an old copy is never reused after an update
import climberJson from '../models/climber.json'; import climberBin from '../models/climber.bin?url'; import womanJson from '../models/woman.json'; import womanBin from '../models/woman.bin?url'; import musclesGlb from '../models/muscles.glb?url';
import { SKIN, MUSCLE, joints } from './rigs.js';
import { measure } from './body.js';
import { unpack } from './pack.js';
import { sub, mul, cross, rot, qmul, qinv, qaxis, norm, add } from './vec.js';

const D = Math.PI / 180;
// finger bend at each knuckle, then the thumb: tucked in toward the fingers, bent
const GRIP = { jug: [64, 68, 34, 34, 30], crimp: [20, 76, 6, 46, 24], sloper: [16, 22, 14, 18, 12], round: [26, 34, 24, 6, 26], rest: [18, 28, 16, 14, 14], pinch: [34, 58, 30, 66, 30], pocket: [14, 58, 30, 40, 40], under: [38, 62, 30, 20, 20], mono: [14, 58, 30, 40, 40] }, TUCKED = [72, 86, 48]; // a pocket takes the middle two fingers; the others fold away

export class Figure {
  constructor(object, roles, nodes, m, scale = 1, base = { q: [0, 0, 0, 1], p: [0, 0, 0], s: 1 }) { this.base = base; this.object = object; this.roles = roles; this.m = m; this.scale = scale; this.nodes = nodes; // [{bone, parent, pos, quat}] parents first
    this.at = new Map(nodes.map((n, i) => [n.name, i])); this.root = this.at.get(roles.hips); this.want = new Array(nodes.length);
    this.limbs = ['L', 'R'].flatMap(s => { const r = roles.side[s], of = a => nodes.filter(n => n.parent >= 0 && a.includes(nodes[n.parent].name)).map(n => ({ bone: n.bone, at: n.bone.position.clone() })); return [[s + 'H', of([...r.upper, ...r.fore])], [s + 'F', of([...r.thigh, ...r.shin])]]; }); }
  pose(o) {
    const W = this.want, R = this.roles, m = this.m, set = (n, q) => { const i = this.at.get(n); if (i !== undefined) W[i] = q; }; W.fill(null); for (const [L, l] of this.limbs) for (const { bone, at } of l) bone.position.copy(at).multiplyScalar(o.grow?.[L] ?? 1);
    set(R.hips, o.q.hips); R.spine.forEach((n, i) => set(n, o.q.spine[i])); R.neck.forEach(n => set(n, o.q.neck)); set(R.head, o.q.head);
    for (const s of ['L', 'R']) {
      const r = R.side[s], g = m[s], two = (a, q) => a.length > 1 ? a.forEach((n, i) => set(n, q[i])) : set(a[0], q[q.length - 1]);
      set(r.clav, o.q['clav' + s]); two(r.upper, o.q['upper' + s]); if (r.fore.length > 1) two(r.fore, o.q['fore' + s]); else set(r.fore[0], o.q['fore' + s][0]);
      const qh = o.q['hand' + s]; set(r.hand, qh); two(r.thigh, o.q['thigh' + s]); r.shin.forEach(n => set(n, o.q['shin' + s])); set(r.foot, o.q['foot' + s]);
      const ax = cross(g.finger, g.palmN), H = o.set[s + 'H'], a = GRIP[H.grip] ?? GRIP.rest, b = GRIP.rest, c = H.close ?? 1;
      r.fingers.forEach((f, k) => { let t = 0; const g_ = H.grip === 'pocket' && (k === 0 || k === 3) || H.grip === 'mono' && k !== 1 ? TUCKED : a; f.forEach((n, i) => { t += (b[i] + (g_[i] - b[i]) * c) * (1 + (k - 1) * 0.05); set(n, qmul(qh, qaxis(ax, t * D))); }); });
      const tuck = norm(cross(sub(m.j['index' + s], m.j['pinky' + s]), g.finger)), mix = i => (b[i] + (a[i] - b[i]) * c) * D; let t = 0; r.thumb.forEach((n, i) => { t += mix(4) * [0.4, 0.8, 1][i]; set(n, qmul(qh, qmul(qaxis(tuck, mix(3) * [0.7, 1, 1][i]), qaxis(ax, t)))); });
    }
    const world = this.world ??= []; // rotation added to each bone's rest pose
    this.nodes.forEach((n, i) => {
      const q = W[i] ?? (n.parent < 0 ? [0, 0, 0, 1] : world[n.parent]); world[i] = q;
      const pw = n.parent < 0 ? this.base.q : qmul(world[n.parent], this.nodes[n.parent].quat);
      n.bone.quaternion.set(...qmul(qinv(pw), qmul(q, n.quat)));
      if (i === this.root) { const p = mul(add(o.pelvis, rot(q, sub(mul(n.pos, this.scale), m.hips))), 1 / this.scale); n.bone.position.set(...mul(rot(qinv(pw), sub(p, this.base.p)), 1 / this.base.s)); }
    });
  }
}

// ---------- surface detail: noise in rest-pose space, so it sticks to the body as it moves ----------
const NOISE = `varying vec3 vRest; float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpN(vec3 pos,vec3 n,float h,float k){vec3 a=dFdx(pos),b=dFdy(pos),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-k*g);}`;
export function detail(mat, height, k, tint = '') { // height, tint: GLSL using vRest (metres)
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = NOISE + '\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float hgt = ${height}; normal = bumpN(-vViewPosition, normal, hgt, ${k.toFixed(6)}); }`).replace('#include <color_fragment>', `#include <color_fragment>\n${tint}`);
  }; mat.customProgramCacheKey = () => height + k + tint; return mat;
}

const reading = j => { const at = n => j.bones.find(b => b.name === n).head; return measure(joints(SKIN, at, { L: j.markers.toeL, R: j.markers.toeR })); };
export const loadBody = () => reading(climberJson); // the body the physics works on, whichever climber is drawn
// the built page sends the figures zipped
async function get(u) {
  const r = await fetch(u); if (!r.ok) throw Error(`${u}: ${r.status}`); const b = new Uint8Array(await r.arrayBuffer()); if (b[0] !== 31 || b[1] !== 139) return b;
  if (typeof DecompressionStream === 'undefined') return (await import('three/addons/libs/fflate.module.js')).gunzipSync(b); // browsers from before 2023
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export async function loadClimber(who = 'man', like) { // like: draw this one at the size of these measurements
  const woman = who === 'woman', j = woman ? womanJson : climberJson, parts = unpack(await get(woman ? womanBin : climberBin), j.meshes);
  const bones = j.bones.map(b => { const x = new THREE.Bone(); x.name = b.name; return x; });
  const nodes = j.bones.map((b, i) => { const p = b.parent; bones[i].position.fromArray(p < 0 ? b.head : sub(b.head, j.bones[p].head)); if (p >= 0) bones[p].add(bones[i]); return { name: b.name, bone: bones[i], parent: p, pos: b.head, quat: [0, 0, 0, 1] }; });
  const g = new THREE.Group(); g.add(bones[0]); g.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones);
  const geo = d => { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(d)) if (k === 'index') q.setIndex(new THREE.BufferAttribute(a, 1)); else q.setAttribute(k, new THREE.BufferAttribute(a, k.startsWith('skin') ? 4 : 3)); return q; };
  const mats = {
    skin: detail(new THREE.MeshPhysicalMaterial({ color: '#c28a66', roughness: 0.52, sheen: 0.35, sheenColor: new THREE.Color('#ff9a78'), sheenRoughness: 0.5, specularIntensity: 0.55 }), 'n3(vRest*900.)*.5+n3(vRest*420.)*.6+n3(vRest*60.)*.8', 0.00035,
      'float bl=n3(vRest*38.)*.5+n3(vRest*110.)*.3; diffuseColor.rgb*=mix(vec3(.93,.88,.86),vec3(1.05,1.02,1.),bl); float pal=smoothstep(.62,.74,abs(vRest.x)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.72,.64),pal*(.25+.35*n3(vRest*160.)));'),
    tee: detail(new THREE.MeshStandardMaterial({ color: woman ? '#6a2f57' : '#1f5a60', roughness: 0.92, side: THREE.DoubleSide }), '(sin(vRest.x*2600.)*sin(vRest.y*2600.))*.12+n3(vec3(vRest.x*13.,vRest.y*7.,vRest.z*13.)+n3(vRest*9.)*1.6)*9.+n3(vRest*vec3(34.,15.,34.))*2.6', 0.0011, 'diffuseColor.rgb*=.86+.2*n3(vRest*22.);'),
    shorts: detail(new THREE.MeshStandardMaterial({ color: '#25272d', roughness: 0.86, side: THREE.DoubleSide }), 'n3(vec3(vRest.x*16.,vRest.y*9.,vRest.z*16.)+n3(vRest*11.)*1.8)*9.+n3(vRest*vec3(40.,20.,40.))*2.5', 0.0011, 'diffuseColor.rgb*=.85+.25*n3(vRest*30.);'),
    shoe: detail(new THREE.MeshStandardMaterial({ color: '#d9a21b', roughness: 0.62, vertexColors: true }), 'n3(vRest*300.)*.4', 0.0004),
    eyes: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08 }), scalp: null,
    bun: detail(new THREE.MeshStandardMaterial({ color: '#0f0a08', roughness: 0.55, envMapIntensity: 0.5 }), 'n3(vec3(vRest.x*260.,vRest.y*260.,vRest.z*60.)+n3(vRest*40.)*5.)*2.', 0.0012, 'diffuseColor.rgb*=.7+.7*n3(vec3(vRest.x*420.,vRest.y*420.,vRest.z*70.)+n3(vRest*40.)*6.);'),
  };
  const meshes = {}; for (const [k, d] of Object.entries(parts)) {
    const q = geo(d); if (k === 'scalp') { // short hair: thin shells, each cut away to strands
      for (let i = 0; i < 14; i++) { const t = i / 13, mt = detail(new THREE.MeshStandardMaterial({ color: new THREE.Color('#070504').lerp(new THREE.Color('#1a120e'), t), roughness: 0.6, envMapIntensity: 0.5, side: THREE.DoubleSide }), 'n3(vRest*500.)', 0.0004, i ? `vec3 hp=vRest*vec3(620.,150.,620.)+n3(vRest*45.)*7.; if(n3(hp)<.22+uT*.52+.5*(1.-vEdge) || vEdge<uT*.8) discard;` : 'if(vEdge<.12+.5*n3(vRest*420.)) discard;'); const base = mt.onBeforeCompile; mt.onBeforeCompile = s => { base(s); s.uniforms.uT = { value: t }; s.fragmentShader = 'uniform float uT; varying float vEdge;\n' + s.fragmentShader; s.vertexShader = 'uniform float uT; attribute vec3 color; varying float vEdge;\n' + s.vertexShader.replace('vRest = position;', `vRest = position; vEdge = color.r; transformed += normal*(.001+uT*.017) + vec3(0.,-.004*uT*uT,0.);`); }; mt.customProgramCacheKey = () => 'hair' + !!i; const e = new THREE.SkinnedMesh(q, mt); e.bind(sk, new THREE.Matrix4()); e.frustumCulled = false; e.castShadow = i === 6; g.add(e); }
      continue;
    }
    const e = meshes[k] = new THREE.SkinnedMesh(q, mats[k]); e.bind(sk, new THREE.Matrix4()); e.frustumCulled = false; e.castShadow = e.receiveShadow = true; g.add(e);
  }
  // chalk bag on the back of the waist
  const root = bones[0], rp = j.bones[0].head, bag = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: '#b8452f', roughness: 0.9 }), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.115, 24, 1, true), cloth), rim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.007, 10, 28), new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.9 })), chalk = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 1 }));
  tube.material.side = THREE.DoubleSide; rim.rotation.x = Math.PI / 2; rim.position.y = 0.057; chalk.rotation.x = -Math.PI / 2; chalk.position.y = 0.035; const base = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), cloth); base.rotation.x = Math.PI / 2; base.position.y = -0.057; bag.add(tube, rim, chalk, base); bag.traverse(e => { e.castShadow = e.receiveShadow = true; });
  bag.position.set(0, 1.0 - rp[1], -0.175 - rp[2]); bag.rotation.x = -0.12; root.add(bag);
  const m0 = reading(j); if (!like) return new Figure(g, SKIN, nodes, m0);
  const k = span(like) / span(m0), big = n => mul(j.bones.find(b => b.name === n).head, k); g.scale.setScalar(k); return new Figure(g, SKIN, nodes, measure(joints(SKIN, big, { L: mul(j.markers.toeL, k), R: mul(j.markers.toeR, k) })), k);
}

const span = m => m.spine.reduce((t, v) => t + v[1], 0) + m.L.th + m.L.sk + m.L.ua + m.L.fa;
export async function loadMuscles(like) { // like: the climber's measurements, so both figures are the same size
  const [{ GLTFLoader }, { MeshoptDecoder }, file] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'), get(musclesGlb)]), l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); const g = (await l.parseAsync(file.buffer, '')).scene; g.updateMatrixWorld(true);
  const roles = JSON.parse(JSON.stringify(MUSCLE), (k, v) => typeof v === 'string' ? THREE.PropertyBinding.sanitizeNodeName(v) : v);
  const nodes = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), hips = g.getObjectByName(roles.hips), base = { q: [0, 0, 0, 1], p: [0, 0, 0], s: 1 };
  if (hips.parent) { hips.parent.matrixWorld.decompose(v, q, s); Object.assign(base, { p: v.toArray(), q: q.toArray(), s: s.x }); }
  const walk = (b, parent) => { if (!b.isBone) return; b.matrixWorld.decompose(v, q, s); const i = nodes.push({ name: b.name, bone: b, parent, pos: v.toArray(), quat: q.toArray() }) - 1; b.children.forEach(c => walk(c, i)); }; walk(hips, -1);
  const at = k => n => mul(nodes.find(b => b.name === n).pos, k), ball = (k, r) => { // the rig's own toe-tip bone floats well past the toes, so measure on from the ball of the foot
    const a = at(k)(r.foot), t = at(k)(r.toe), d = norm([t[0] - a[0], 0, t[2] - a[2]]); return [a[0] + d[0] * 0.185, t[1] - 0.012, a[2] + d[2] * 0.185]; }, toe = k => ({ L: ball(k, roles.side.L), R: ball(k, roles.side.R) });
  const k = span(like) / span(measure(joints(roles, at(1), toe(1)))); g.scale.setScalar(k);
  const f = new Figure(g, roles, nodes, measure(joints(roles, at(k), toe(k))), k, base), parts = {};
  g.traverse(e => { if (!e.isMesh) return; e.frustumCulled = false; e.castShadow = e.receiveShadow = true;
    const [, name, side] = e.name.match(/^(.*?)(?:_([LR]))?\d*$/); const kind = name.startsWith('bone') ? 'bone' : /^(lig|tendon)/.test(name) ? 'tendon' : name.startsWith('nerve') ? 'nerve' : 'muscle';
    if (kind === 'nerve') { e.visible = false; return; }
    e.material = new THREE.MeshStandardMaterial(kind === 'bone' ? { color: '#d9cfb8', roughness: 0.6 } : kind === 'tendon' ? { color: '#cdbfa6', roughness: 0.45 } : { color: '#7d4a44', roughness: 0.5 });
    if (kind === 'muscle') (parts[name] ??= []).push({ side, mat: e.material }); });
  f.parts = parts; return f;
}
