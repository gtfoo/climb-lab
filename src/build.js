// The wall builder: tap to add a hold, drag to move it, tap one to change it. The page around it is handed in as `host`.
import { TYPES, SIZES, MAX, isFoot, isVolume, full, hands, toProblem, missing, gradeOf, tidy } from './walls.js';
import { sit, away, facing } from './solve.js';
import { inside, dims, surface } from './volumes.js';
import { climbWall } from './beta.js';
import { reporter } from './physics.js';
import { holdName, nextMove } from './problems.js';
const $ = s => document.querySelector(s);
const ABOUT = {
  jug: ['Jug', 'The best hold. Hang on it from almost any direction.'], crimp: ['Edge', 'Fingertips only. Strong straight down, weak if you lean out.'], sloper: ['Sloper', 'Round and smooth. Holds only while you stay low, right under it.'],
  pinch: ['Pinch', 'Squeezed between fingers and thumb. Works a little in every direction.'], pocket: ['Pocket', 'Deep, but only two fingers fit, so it tires fast.'], under: ['Undercling', 'Held from below, palm up. Pull out on it and push back with your feet.'],
  sideL: ['Side, left', 'A sidepull with its good edge on the left. Lean right and pull across.'], sideR: ['Side, right', 'A sidepull with its good edge on the right. Lean left and pull across.'], foot: ['Foothold', 'For feet. A small one only takes part of your weight. A hand can only just use it.'], volume: ['Pyramid', 'A big raised block. Stand on it, press on it, or put holds on it.'],
  rail: ['Rail', 'A long edge with room for both hands. Match on it, or stay on it as you move across.'], ball: ['Ball', 'Held on whichever side is away from you, so where your body is decides which way it pulls.'], mono: ['One finger', 'A pocket for a single finger. Very hard to hang on.'],
  wedge: ['Wedge', 'A ramp with a ledge on top. Turn it over and the ramp faces up.'], box: ['Box', 'A flat front with steep sides. Its top edge is a good ledge.'],
};
export function builder(host) {
  let wall = null, p = null, type = 'crimp', size = 'normal', tilt = 0, sel = null, undo = [], move = null, view = null, check = 0, sure = 0; // sel: the hold being changed, one of wall.holds
  const say = (t, bad) => { $('#bsay').textContent = t; $('#bsay').classList.toggle('bad', !!bad); }, stop = e => { e.stopImmediatePropagation(); e.preventDefault(); }, snapshot = () => JSON.stringify(wall);
  const idOf = h => p.holds[p.src.indexOf(h)]?.id, nameOf = h => isVolume(h) ? `volume ${wall.holds.filter(isVolume).indexOf(h) + 1}` : holdName(p.holds[p.src.indexOf(h)]), hint = () => sel ? `${nameOf(sel).replace(/^./, c => c.toUpperCase())} selected. Drag it to move it${turns(sel.type) ? ', or drag ↻ to turn it' : ''}.` : isVolume({ type }) ? 'Tap the wall to add a volume. Tap a volume to change it, or drag it to move it.' : 'Tap the wall to add a hold. Tap a hold to change it, or drag it to move it.' + (matchMedia('(pointer: coarse)').matches ? ' Pinch to zoom.' : '');
  $('#types').innerHTML = TYPES.map(t => `<button data-t="${t}">${ABOUT[t][0]}</button>`).join('');
  const leans = t => !t ? 'level' : Math.abs(t) === 180 ? 'upside down' : `${Math.abs(t)}° to the ${t > 0 ? 'right' : 'left'}`, steepness = a => a < 0 ? `${-a}° slab` : `${a}°`, turns = t => t !== 'ball';
  const PULL = ['down', 'down and left', 'left', 'up and left', 'up', 'up and right', 'right', 'down and right'], turnedTo = h => isVolume(h) || isFoot(h) ? `Rotated: ${leans(h.tilt ?? 0)}.` : `Rotated: pull it ${PULL[(Math.round(facing(h) / 45) + 8) % 8]}.`;
  function draw() { p = toProblem(wall); host.show(p, sel && idOf(sel)); }
  const more = on => { if ($('#build').classList.toggle('more', on) !== ($('#bmore').getAttribute('aria-expanded') === 'true')) { $('#bmore').setAttribute('aria-expanded', on); $('#bmore').textContent = on ? 'Back to holds' : 'Wall settings'; host.resize(); } }; // phones: the name, steepness, direction and links wait behind a button, so the wall gets the room
  $('#bmore').onclick = () => { const on = !$('#build').classList.contains('more'); if (on && sel) { sel = null; draw(); sync(); say(hint()); } more(on); };
  function sync() {
    const t = sel?.type ?? type, z = sel ? Object.keys(SIZES).find(k => SIZES[k] === sel.size) : size; document.querySelectorAll('#types button').forEach(b => { const on = b.dataset.t === t; if (on && b.getAttribute('aria-pressed') !== 'true') { const l = $('#types'), r = b.getBoundingClientRect(), q = l.getBoundingClientRect(); if (r.left < q.left || r.right > q.right) l.scrollLeft += r.left - q.left - (q.width - r.width) / 2; } b.setAttribute('aria-pressed', on); }); // on phones the row swipes: keep the chosen one in sight document.querySelectorAll('#sizes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === z)); 
    const lean = sel ? sel.tilt ?? 0 : tilt; $('#btilt').value = lean; $('#btiltsay').textContent = turns(t) ? leans(lean) : 'the same all round'; $('#btilt').disabled = !turns(t); $('#tiltline').classList.toggle('dim', !turns(t)); $('#build').classList.toggle('picked', !!sel); if (sel) more(false); $('#about').textContent = ABOUT[t][1]; const way = wall.way ?? 'up'; document.querySelectorAll('#way button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === way)); $('#up').style.order = wall.way ? 2 : 1; $('#down').style.order = wall.way ? 1 : 2; $('#sizes').style.order = 0; $('#up').textContent = wall.way ? '▶' : '▲'; $('#down').textContent = wall.way ? '◀' : '▼'; $('#up').setAttribute('aria-label', wall.way ? 'Look right' : 'Look higher'); $('#down').setAttribute('aria-label', wall.way ? 'Look left' : 'Look lower'); $('#bangle').value = wall.angle; $('#bdeg').textContent = steepness(wall.angle); if (document.activeElement !== $('#bname')) $('#bname').value = wall.name; $('#undo').disabled = !undo.length; $('#remove').disabled = !sel; $('#bcheck').textContent = check ? 'Stop checking' : 'Check it'; sure = 0; $('#bdelete').textContent = 'Delete wall';
  }
  function changed(before, words) { if (before === snapshot()) return; $('#phys').hidden = true; undo.push(before); if (undo.length > 100) undo.shift(); delete wall.grade; delete wall.par; delete wall.tank; stopCheck(); const kept = host.shelf.save(wall); draw(); sync(); say(kept ? words ?? (missing(wall) || hint()) : "This browser isn't saving walls. Copy the link to keep this one.", !kept); }
  const stopCheck = () => { if (check) { check = 0; sync(); } };

  // ---------- on the wall ----------
  const near = ([u, v], r, not) => { let best = null; for (const h of wall.holds) { if (h === not || isVolume(h)) continue; const [a, b] = sit(h), d = away(h, u - a, v - b); if (d < r && (!best || d < best.d)) best = { h, d }; } return best?.h; };
  const cm = v => Math.round(v * 100) / 100, fits = (h, u, v) => ({ u: cm(Math.max(-MAX.side, Math.min(MAX.side, u))), v: cm(Math.max(MAX.low, Math.min(MAX.high, v))) });
  const grabSize = ([u, v]) => { const [x] = host.screen(u - 0.5, v, 0), [z] = host.screen(u + 0.5, v, 0); return Math.max(0.14, Math.min(0.32, 24 / Math.abs(z - x))); }; // a fingertip, however small the wall is on the screen
  const block = ([u, v]) => wall.holds.findLast(h => isVolume(h) && inside(h, u, v)); // the volume under a point
  const crowded = (h, at) => { if (isVolume(h)) return wall.holds.some(o => o !== h && isVolume(o) && Math.hypot(o.u - at.u, o.v - at.v) < 0.3); const [a, b] = sit(h); const r = isFoot(h) ? 0.09 : 0.11; return near([at.u + a, at.v + b], r, h) || h.type === 'rail' && wall.holds.some(o => { if (o === h || isVolume(o)) return false; const [x, y] = sit(o); return away({ ...h, ...at }, o.u + x - a, o.v + y - b) < r; }); };
  const el = host.canvas; let tap = null; const fingers = new Set();
  el.addEventListener('pointerdown', e => {
    if (!wall) return; fingers.add(e.pointerId); if (fingers.size > 1) { tap = null; if (move) { const m = move; move = null; if (m.on) { Object.assign(m.h, m.from); for (const r of m.riders) Object.assign(r.o, { u: r.u, v: r.v }); draw(); sync(); say(hint()); } host.pass(m.ev); } return; } /* a second finger means a pinch, even when the first came down on a hold */ if (e.button) return; const at = host.at(e), h = at && (near(at, e.pointerType === 'mouse' ? 0.1 : grabSize(at)) ?? block(at)); tap = { x: e.clientX, y: e.clientY, h, at };
    if (h) { stop(e); el.setPointerCapture(e.pointerId); move = { id: e.pointerId, ev: e, h, du: h.u - at[0], dv: h.v - at[1], from: { u: h.u, v: h.v }, riders: isVolume(h) ? wall.holds.filter(o => !isVolume(o) && inside(h, o.u, o.v)).map(o => ({ o, u: o.u, v: o.v })) : [], before: snapshot(), on: false }; }
  }, { capture: true });
  el.addEventListener('pointermove', e => {
    if (!wall || !move) return; stop(e); if (e.pointerId !== move.id) return; if (!move.on && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6) return; const at = host.at(e); if (!at) return;
    if (!move.on) { move.on = true; stopCheck(); sel = move.h; draw(); } Object.assign(move.h, fits(move.h, at[0] + move.du, at[1] + move.dv)); for (const r of move.riders) Object.assign(r.o, fits(r.o, r.u + move.h.u - move.from.u, r.v + move.h.v - move.from.v)); /* what is bolted to a volume goes with it */ move.bad = !!crowded(move.h, move.h); if (p.volumes) draw(); else host.slide(p.src.indexOf(move.h), move.h); say(move.bad ? 'Too close to another hold' : `${Math.round(move.h.v * 100)} cm up`, move.bad);
  }, { capture: true });
  function put(at) {
    const h = { type, u: 0, v: 0, size: SIZES[size], ...(turns(type) && tilt ? { tilt } : {}) }, [a, b] = sit(h); Object.assign(h, fits(h, at[0] - a, at[1] - b)); const most = full(wall, type); if (most) return say(`That is the most ${most} a wall can have.`, true); if (crowded(h, h)) return say('Too close to another hold', true);
    const before = snapshot(); wall.holds.push(h); changed(before);
  }
  const lift = e => {
    if (!wall) return; fingers.delete(e.pointerId); if (move) { stop(e); if (e.pointerId !== move.id) return; const m = move; move = null;
      if (m.on) { if (m.bad || e.type === 'pointercancel') { Object.assign(m.h, m.from); for (const r of m.riders) Object.assign(r.o, { u: r.u, v: r.v }); draw(); sync(); say(m.bad ? 'Too close to another hold, so it went back.' : hint(), m.bad); } else changed(m.before); }
      else if (e.type !== 'pointercancel' && isVolume(m.h) && !isVolume({ type }) && sel !== m.h) { const at = tap.at; tap = null; if (sel) { sel = null; draw(); sync(); return say(hint()); } return put(at); } // a tap on a volume puts a hold on it, unless a volume is the chosen type
      else if (e.type !== 'pointercancel') { sel = sel === m.h ? null : m.h; draw(); sync(); say(hint()); } tap = null; return; }
    if (e.type === 'pointercancel' || !tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 6) { tap = null; return; } const at = tap.at; tap = null;
    if (sel) { sel = null; draw(); sync(); return say(hint()); } if (!at || Math.abs(at[0]) > MAX.side + 0.1 || at[1] < 0.02 || at[1] > MAX.high + 0.1) return;
    put(at);
  };
  el.addEventListener('pointerup', lift, { capture: true }); el.addEventListener('pointercancel', lift, { capture: true });

  // ---------- the panel ----------
  const edit = f => { const before = snapshot(); f(); changed(before); };
  $('#types').onclick = e => { const t = e.target.dataset.t; if (!t) return; if (!sel) { type = t; sync(); return say(hint()); } if (t === sel.type) return; { const w = { holds: wall.holds.filter(h => h !== sel) }, most = full(w, t); if (most) return say(`That is the most ${most} a wall can have.`, true); } edit(() => { sel.type = t; if (t === 'foot') sel.size = 1; if (t === 'foot' || !turns(t)) delete sel.tilt; }); };
  $('#sizes').onclick = e => { const z = e.target.dataset.z; if (!z) return; if (sel) edit(() => sel.size = SIZES[z]); else { size = z; sync(); } };
  const setTilt = (v, was) => { const [a, b] = sit(was); if (v) sel.tilt = v; else delete sel.tilt; const [c, d] = sit(sel); Object.assign(sel, fits(sel, was.u + a - c, was.v + b - d)); }; // turns in place: the middle of the hold stays where it is
  let lean = null; $('#btilt').oninput = e => { const v = +e.target.value; $('#btiltsay').textContent = leans(v); if (!sel) { tilt = v; return; } if (!lean) { lean = { before: snapshot(), was: { ...sel } }; stopCheck(); } setTilt(v, lean.was); draw(); }; $('#btilt').onchange = () => { const b = lean; lean = null; if (b) changed(b.before, sel && turnedTo(sel)); };
  // ---------- the handle that turns the chosen hold ----------
  const knob = $('#spin'), rod = $('#spinrod'); let turning = null, flip = 0;
  function place() { // every frame: beside the hold, on the side that is up for it, or on the other side when that would be under the menu
    const on = !!wall && !!sel && turns(sel.type) && !move?.on && !document.documentElement.classList.contains('reading'); knob.hidden = rod.hidden = !on; if (!on) return;
    const [a, b] = sit(sel), u = sel.u + a, v = sel.v + b, d = isVolume(sel) ? dims(sel)[2] : surface(p.volumes, u, v).d + 0.03, [x, y] = host.screen(u, v, d), m = Math.hypot(host.screen(u + 0.1, v, d)[0] - x, host.screen(u, v + 0.1, d)[1] - y) * 7.07, R = Math.max(58, (isVolume(sel) ? Math.max(...dims(sel).slice(0, 2)) * 1.1 : 0.1) * m + 30), at = f => { const t = ((sel.tilt ?? 0) + f) * Math.PI / 180; return [x + R * Math.sin(t), y - R * Math.cos(t)]; };
    if (!turning) { const [top, low, left] = host.free(), out = f => { const [q, w] = at(f); return Math.max(0, top + 24 - w, w + 24 - low, left + 24 - q, q + 24 - innerWidth); }; flip = [0, 180, 90, -90].sort((f, g) => out(f) - out(g))[0]; }
    const [kx, ky] = at(flip); knob.style.transform = `translate(${kx}px,${ky}px) translate(-50%,-50%)`; rod.style.transform = `translate(${x}px,${y}px) rotate(${(sel.tilt ?? 0) + flip - 90}deg)`; rod.style.width = R - 20 + 'px'; place.at = [x, y];
  }
  knob.addEventListener('pointerdown', e => { if (!sel || turning) return; e.preventDefault(); knob.setPointerCapture(e.pointerId); stopCheck(); turning = { id: e.pointerId, before: snapshot(), was: { ...sel }, at: place.at, h: sel }; });
  knob.addEventListener('pointermove', e => { if (!turning || e.pointerId !== turning.id || sel !== turning.h) return; const raw = Math.atan2(e.clientX - turning.at[0], turning.at[1] - e.clientY) * 180 / Math.PI - flip, q = Math.round(raw / 90) * 90, t = Math.abs(raw - q) < 6 ? q : Math.round(raw / 5) * 5; let v = t - 360 * Math.round(t / 360); if (v === -180) v = 180; if (v === (sel.tilt ?? 0)) return; setTilt(v, turning.was); $('#btilt').value = v; $('#btiltsay').textContent = leans(v); draw(); say(turnedTo(sel)); });
  const letGo = e => { if (!turning || e.pointerId !== turning.id) return; const t = turning; turning = null; if (sel !== t.h) return; if (e.type === 'pointercancel') { setTilt(t.was.tilt ?? 0, t.was); draw(); sync(); say(hint()); } else changed(t.before, turnedTo(sel)); }; knob.addEventListener('pointerup', letGo); knob.addEventListener('pointercancel', letGo);
  $('#way').onclick = e => { const w = e.target.dataset.w; if (!w || w === (wall.way ?? 'up')) return; edit(() => { if (w === 'up') delete wall.way; else wall.way = w; }); host.look(0); if (!missing(wall)) say(w === 'up' ? 'Starts on the two lowest hand holds and finishes on the highest.' : `Starts on the two hand holds furthest ${w === 'right' ? 'left' : 'right'} and finishes on the one furthest ${w}.`); };
  let slide = null; $('#bangle').oninput = e => { slide ??= snapshot(); wall.angle = +e.target.value; $('#bdeg').textContent = steepness(wall.angle); host.tilt(wall.angle); }; $('#bangle').onchange = () => { const b = slide; slide = null; if (b) changed(b); };
  $('#bname').onchange = e => { const before = snapshot(); wall.name = tidy({ ...wall, name: e.target.value }).name; e.target.value = wall.name; if (before !== snapshot()) { undo.push(before); host.shelf.save(wall); draw(); sync(); } };
  $('#bname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  const removeSel = () => { if (sel) edit(() => { wall.holds = wall.holds.filter(h => h !== sel); sel = null; }); }; $('#remove').onclick = removeSel;
  const back = () => { if (!undo.length || turning) return; stopCheck(); wall = JSON.parse(undo.pop()); sel = null; host.shelf.save(wall); draw(); sync(); say(missing(wall) || 'Undone.'); }; $('#undo').onclick = back;
  addEventListener('keydown', e => { if (!wall || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); back(); } else if (e.key === 'Escape' && sel) { sel = null; draw(); sync(); say(hint()); } });
  $('#phys').ontoggle = () => { document.documentElement.classList.toggle('reading', $('#phys').open); $('#phys summary').textContent = $('#phys').open ? 'Hide the physics' : 'Show the physics'; host.resize(); };
  const layer = on => { const has = host.backdrop(wall.id, on); $('#layer').hidden = !has; for (const b of $('#layer').children) b.setAttribute('aria-pressed', (b.dataset.l === 'photo') === on); draw(); }; // one or the other: laid over each other, neither can be made out
  $('#layer').onclick = e => { if (wall && e.target.dataset.l) layer(e.target.dataset.l === 'photo'); }; $('#bphoto').onclick = () => host.photo();
  $('#up').onclick = () => host.look(1); $('#down').onclick = () => host.look(-1);
  $('#bdelete').onclick = () => { if (!sure) { sure = 1; $('#bdelete').textContent = 'Press again to delete'; return; } const id = wall.id; close(); host.shelf.remove(id); host.gone(); };
  $('#blink').onclick = () => { const m = missing(wall); if (m) return say(m, true); host.share(wall).then(t => say(t)); };
  $('#bgo').onclick = async () => { const m = missing(wall); if (m) return say(m, true); stopCheck(); const q = p, v = await host.attempt(q)({ ...structuredClone(q.start), nudge: [0, 0, 0], move: nextMove(q, q.start.on) }, 'start'); if (!wall || q !== p) return; if (!v.ok) return say(`You can't hold the start position. ${host.explain(v)}`, true); const w = wall; close(); host.play(w); };
  $('#bcheck').onclick = async () => {
    if (check) { stopCheck(); return say(hint()); } const m = missing(wall); if (m) return say(m, true); const my = check = Date.now(), q = p, w = wall, talk = reporter($('#physlog'), q, host.words), mine = f => (...a) => check === my && f(...a); $('#phys').hidden = false; host.resize(); sync(); say('Trying the start position');
    const total = w.way ? 2 * hands(w).length - 5 : hands(w).length - 2, r = await climbWall(q, host.attempt(q), { onStep: n => { if (check === my) say(n ? `Climbing: ${n} of about ${total} hand moves done` : 'Climbing'); return check === my; }, onTry: mine(talk.trying), onMove: mine(talk.moved) }); if (check !== my || r.stopped) return; check = 0; sync(); talk.finish(r, r.stuck ? '' : gradeOf(r.loads, q.rope));
    if (!r.stuck) { w.grade = gradeOf(r.loads, q.rope); w.par = +r.used.toFixed(1); w.tank = r.tank; host.shelf.save(w); return say(`It can be climbed: ${r.moves} hand moves. Around ${w.grade}, a rough guess from how hard the holds had to work.`); }
    if (r.stuck === 'start') return say(`The start position can't be held. ${host.explain(r.why)}`, true); const h = q.holds.find(h => h.id === r.stuck); sel = q.src[q.holds.indexOf(h)]; draw(); sync(); say(r.settle ? `The model climber reached ${holdName(h)} but couldn't stay on it. Try a better hold there, or a foothold nearer.` : `The model climber got stuck reaching for ${holdName(h)}. Move it closer, or add a foothold about ${Math.max(0.3, h.v - (w.way ? 1.25 : 1.7)).toFixed(1)} m up. You may still find a way.`, true);
  };
  function close() { turning = null; wall = sel = move = tap = null; check = 0; fingers.clear(); }
  return { get on() { return !!wall; }, get wall() { return wall; }, open(w, words) { wall = structuredClone(w); undo = []; sel = null; turning = null; more(false); move = tap = null; check = 0; size = 'normal'; tilt = 0; lean = null; $('#phys').hidden = true; $('#phys').open = false; layer(false); sync(); say(words ?? (missing(wall) || hint())); host.look(0); }, close, place };
}
