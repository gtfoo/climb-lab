// Which muscles does this position ask for? Worked out from the turning load at each joint, not measured.
// Each number is a share of a rough maximum for that joint, in body weights times metres.
import { add, sub, mul, mad, dot, cross, len, norm, clamp, rot, qinv } from './vec.js';
const MAX = { elbow: 0.13, shoulder: 0.17, hip: 0.32, knee: 0.30, ankle: 0.16, trunk: 0.30, grip: 0.75 };
export const LABEL = { 'forearm-flexors': 'Forearm grip', 'biceps-brachii': 'Biceps', brachialis: 'Brachialis', 'latissimus-dorsi': 'Lats', 'posterior-deltoid': 'Rear shoulder', 'middle-deltoid': 'Side shoulder', 'anterior-deltoid': 'Front shoulder', 'pectoralis-major': 'Chest', rhomboids: 'Mid back', 'gluteus-maximus': 'Glutes', 'gluteus-medius': 'Outer hip', 'adductor-magnus': 'Inner thigh', 'biceps-femoris': 'Hamstrings', 'vastus-lateralis': 'Quads', 'gastrocnemius-medial': 'Calf', 'rectus-abdominis': 'Abs', 'external-obliques': 'Obliques', 'erector-spinae': 'Lower back', iliopsoas: 'Hip flexors', 'triceps-lateral-head': 'Triceps' };
export function effort(o) {
  const a = {}, put = (s, v, names) => { for (const n of names) { const k = n + (s ? '_' + s : ''); a[k] = Math.max(a[k] ?? 0, clamp(v, 0, 1)); } }, C = qinv(o.q.chest), Q = qinv(o.q.hips);
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, F = o.force[s + 'H'], K = o.force[s + 'F'];
    if (F && len(F) > 0.005) {
      const ud = norm(sub(o['el' + s], o['sh' + s])), fd = norm(sub(o['hand' + s], o['el' + s])), h = norm(cross(ud, fd)), need = -dot(o.torque['el' + s], h) / MAX.elbow, g = len(F) / Math.min(MAX.grip, o.set.contacts.find(c => c.id === s + 'H')?.cap ?? MAX.grip);
      put(s, g, ['forearm-flexors']); put(s, g * 0.35, ['forearm-extensors']); put(s, need, ['biceps-brachii', 'brachialis', 'brachioradialis']); put(s, -need, ['triceps-lateral-head', 'triceps-long-head', 'triceps-medial-head']);
      const v = rot(C, cross(mul(o.torque['sh' + s], -1), ud)), k = 1 / MAX.shoulder, down = -v[1] * k, fw = v[2] * k, out = v[0] * sg * k;
      put(s, down, ['latissimus-dorsi', 'teres-major']); put(s, down * 0.6, ['lower-trapezius', 'triceps-long-head']); put(s, -down, ['middle-deltoid', 'supraspinatus', 'upper-trapezius']); put(s, fw, ['pectoralis-major', 'anterior-deltoid', 'coracobrachialis']); put(s, -fw, ['posterior-deltoid', 'infraspinatus', 'teres-minor', 'rhomboids', 'middle-trapezius']); put(s, -out, ['latissimus-dorsi', 'teres-major', 'pectoralis-major']); put(s, out, ['middle-deltoid', 'serratus-anterior']);
    }
    if (K && len(K) > 0.005) {
      const td = norm(sub(o['kn' + s], o['hip' + s])), sd = norm(sub(o['ank' + s], o['kn' + s])), h = norm(cross(td, sd)), ext = dot(o.torque['kn' + s], h) / MAX.knee;
      put(s, ext, ['vastus-lateralis', 'vastus-medialis', 'vastus-intermedius', 'rectus-femoris']); put(s, -ext, ['biceps-femoris', 'semitendinosus', 'semimembranosus']);
      const v = rot(Q, cross(mul(o.torque['hip' + s], -1), td)), k = 1 / MAX.hip, back = -(v[2] * -td[1] > 0 ? v[2] : v[2]) * k, out = v[0] * sg * k;
      put(s, back, ['gluteus-maximus']); put(s, back * 0.7, ['biceps-femoris', 'semitendinosus', 'semimembranosus', 'adductor-magnus']); put(s, -back, ['iliopsoas', 'rectus-femoris']); put(s, out, ['gluteus-medius', 'gluteus-minimus', 'tensor-fasciae-latae', 'deep-hip-rotators']); put(s, -out, ['adductor-magnus', 'adductor-longus', 'adductor-brevis', 'gracilis', 'pectineus']);
      const pf = len(o.torque['ank' + s]) / MAX.ankle; put(s, pf, ['gastrocnemius-lateral', 'gastrocnemius-medial', 'soleus']); put(s, pf * 0.5, ['tibialis-posterior', 'fibularis']);
    }
  }
  // what the trunk must hold across the waist
  const w = o.spine[0]; let M = [0, 0, 0]; for (const s of ['L', 'R']) if (o.force[s + 'H']) M = add(M, cross(sub(o.set[s + 'H'].p, w), o.force[s + 'H'])); for (const [k, p, n] of o.segs) if (!n || /^(ua|fa|ha)/.test(n)) if (k !== 0.1117) M = add(M, cross(sub(p, w), [0, -k, 0]));
  const t = rot(C, mul(M, -1 / MAX.trunk)); put('', t[0], ['rectus-abdominis']); put('', t[0] * 0.8, ['transversus-abdominis']); put('', -t[0], ['erector-spinae']); const tw = Math.hypot(t[1], t[2]); put('', tw, ['external-obliques', 'internal-obliques']); put('', Math.abs(t[2]) * 0.8, ['quadratus-lumborum']);
  return a;
}
