// Feedback box: type it or say it. The page only knows the route it posts to; who receives it is a private setting on the server.
const $ = s => document.querySelector(s), MAX = 2000;
export function feedback(where) { // where() -> short text about what was on screen
  const box = $('#fb'), text = $('#fbtext'), say = $('#fbsay'), send = $('#fbsend'), note = $('#fbnote'), Speech = window.SpeechRecognition ?? window.webkitSpeechRecognition; let ear = null, sending = false;
  const tell = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); }, hush = () => { const e = ear; ear = null; say.textContent = 'Speak'; say.setAttribute('aria-pressed', 'false'); e?.stop(); };
  $('#fbopen').hidden = false; $('#fbopen').onclick = () => { tell(Speech ? 'If you speak, your browser may send the sound to its own speech service to turn it into text.' : ''); box.showModal(); text.focus(); };
  $('#fbclose').onclick = () => box.close(); box.addEventListener('close', hush); text.maxLength = MAX; say.hidden = !Speech;
  say.onclick = () => {
    if (ear) { hush(); tell('Check the words, then send.'); return; }
    const r = ear = new Speech(), before = text.value.trim(); let kept = before; r.lang = navigator.language || 'en'; r.continuous = r.interimResults = true;
    r.onresult = e => { let done = '', now = ''; for (const q of e.results) (q.isFinal ? done += q[0].transcript : now += q[0].transcript); kept = [before, (done + now).trim()].filter(Boolean).join(' ').slice(0, MAX); text.value = kept; };
    r.onerror = e => { if (ear === r) { hush(); tell({ 'not-allowed': 'The microphone is blocked. Allow it in your browser, or type instead.', 'no-speech': 'Nothing was heard. Try again, or type instead.', 'audio-capture': 'No microphone was found. Type instead.' }[e.error] ?? 'Speech did not work here. Type instead.', true); } };
    r.onend = () => { if (ear === r) { hush(); tell('Check the words, then send.'); } };
    try { r.start(); say.textContent = 'Stop'; say.setAttribute('aria-pressed', 'true'); tell('Listening. Press Stop when you are done.'); } catch { hush(); tell('Speech did not work here. Type instead.', true); }
  };
  $('#fbform').onsubmit = async e => {
    e.preventDefault(); hush(); const message = text.value.trim(); if (sending) return; if (!message) { tell('Write or say something first.', true); text.focus(); return; }
    sending = send.disabled = true; tell('Sending');
    try { const r = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, where: where(), website: $('#fbweb').value }), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw r.status; text.value = ''; tell('Sent. Thank you.'); }
    catch (x) { tell(x === 429 ? 'Too many messages just now. Yours is still here: try again in a few minutes.' : 'It did not send. Your message is still here: try again in a moment.', true); }
    sending = send.disabled = false;
  };
}
