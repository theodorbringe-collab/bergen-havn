// VHF-radio: mikrofon til tekst, svar fra Claude, og stemme tilbake. Alt har en reserve, så oppdraget kan alltid kjøres.
import * as A from './sound.js';
const $ = id => document.getElementById(id), cut = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const wait = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r({ code: 'timeout' }), ms))]);

let ttsLang = 'no', sample = null, dict = null, tts = null, asked = false, aiOff = 0, micNo = false;
let state = 'av'; // av, lytter, tenker, snakker
let S = null; // oppdraget: { ask(text, ok) , onReply(o) }
let free = true, trust = false; try { free = localStorage.getItem('bergenhavn.fri') !== '0'; } catch { /* valgfritt */ } // håndfri: mikrofonen åpner etter at sentralen har snakket
let fin = '', part = '', hold = 0, latch = false, quiet = 0, held = false, tail = 0, TR = null, listening = false, turn = 0, sr = null;
export const log = [];

const SR = window.SpeechRecognition || window.webkitSpeechRecognition, syn = window.speechSynthesis;
export function connect() { // kjøres én gang; svarene kommer når visningen har dem
  if (asked || !window.claude?.use) return; asked = true; const use = n => Promise.resolve(window.claude.use(n)).catch(() => null);
  use('sample').then(v => { sample = v; draw(); });
  use('tts').then(async v => { tts = v; draw(); if (!$('st').hidden) stDraw(); const l = await v?.languages?.().catch(() => null); if (Array.isArray(l)) ttsLang = ['no', 'nb'].find(q => l.includes(q)) || ''; });
  use('dictation').then(d => { dict = d; if (d) { d.onPartial(e => { part = cut(e.text, 400); heard(); }); d.onFinal(e => { fin = (fin + String(e.text ?? '')).trimStart().slice(0, 900); part = ''; heard(); }); d.onState(e => { if (e.state === 'listening') opened(); else { const w = listening; listening = false; if (w && state === 'lytter' && e.reason === 'unavailable' && WAY[way]) { next(); retry(); } else if (w && state === 'lytter' && e.reason !== 'stopped') send(); } }); } draw(); });
}
const mic = () => !micNo && (dict || SR) ? true : false;
const heard = () => { quiet = performance.now(); (TR ? $('trh') : $('rl')).textContent = (fin + ' ' + part).trim(); };
const opened = () => { if (listening) return; listening = true; quiet = performance.now(); if (state === 'lytter') { A.ready(); if (latch !== 'auto' && held) latch = false; } draw(); }; // først nå blir ordene fanget opp

// ---------- stemme ----------
// Claude leser kanskje alle navnene sine likt på norsk, så Windows- og nettleserstemmer i ulikt toneleie blandes inn
let stille = false, valg = {}; try { stille = localStorage.getItem('bergenhavn.stille') === '1'; valg = JSON.parse(localStorage.getItem('bergenhavn.stemmer')) || {}; } catch { /* valgfritt */ }
const nbs = () => { const v = (syn?.getVoices?.() || []).filter(q => /^(nb|no|nn)/i.test(q.lang)), k = q => /natural|online/i.test(q.name) ? 0 : 1; return v.sort((a, b) => k(a) - k(b)); };
const TONE = [['', 1], [', dyp', .55], [', lys', 1.45], [', mørk', .78], [', ung', 1.22], [', svært dyp', .3]], CV = ['buttery', 'glassy', 'rounded', 'airy'];
const voices = () => [...(tts ? CV.map((v, i) => ({ id: 'c:' + v, n: 'Claude ' + (i + 1), c: v })) : []), ...nbs().flatMap(v => TONE.map(([n, p]) => ({ id: 'b:' + v.name + '|' + p, n: v.name.replace(/^Microsoft /, '').replace(/ Online.*| - Norw.*| \(.*$/g, '') + n, v, p })))];
function voice(fra) { const O = voices(), w = O.find(o => o.id === valg[fra]); if (w || !O.length) return w || null; const n = nbs(), i = Object.keys(WHO).indexOf(fra); if (!n.length || i === 0 && tts) return O.find(o => o.c === WHO[fra][2]) || O[0]; /* alle får hver sin: først ulike stemmer, så ulikt toneleie, så resten av Claude */ const R = [...TONE.flatMap(([, p]) => n.map(v => O.find(o => o.v === v && o.p === p))), ...O.filter(o => o.c && o.c !== WHO.sentral[2])]; return R[(tts ? i - 1 : i) % R.length]; }
const curMode = () => stille || !voices().length ? 'av' : 'på';

function hush() { show(0); try { tts?.stop(); } catch { /* ikke i gang */ } syn?.cancel(); A.hiss(false); A.duck(false); }
// hver etat har sin farge og stemme
const WHO = { sentral: ['hrs', 'Sentralen', 'buttery', 1, 1], politi: ['pol', 'Politi', 'glassy', 1.18, .78], brann: ['bra', 'Brann', 'rounded', .9, .62], ambulanse: ['amb', 'Ambulanse', 'airy', 1.05, 1.25],
  kjolen: ['kjo', 'Kjølen', 'glassy', .92], sjobrand: ['sjo', 'Sjøbrand', 'rounded', 1.14], springer: ['spr', 'Springer', 'airy', 1.24], helikopter: ['hel', 'Helikopteret', 'buttery', 1.2], luftambulanse: ['luf', 'Legehelikopteret', 'airy', .88] };
const KALL = { sentral: 'redningssentralen', politi: 'politiet på land', brann: 'brannvesenet på land', ambulanse: 'ambulansen', kjolen: 'politibåten Kjølen', sjobrand: 'den store brannbåten Sjøbrand', springer: 'den lille brannbåten Springer', helikopter: 'redningshelikopteret fra Sola', luftambulanse: 'legehelikopteret, som kaller seg luftambulanse tre tre' };
export const hvem = L => ['sentral', ...L].map(k => `"${k}" er ${KALL[k]}`).join(', '), fra = L => ['sentral', ...L].map(k => `"${k}"`).join(' eller ');
export const navn = who => who === 'jeg' ? 'RC Bjørgvin' : Object.values(WHO).find(w => w[0] === who)?.[1] || '';
let pend = []; const show = n => { while (pend.length > n) { const l = pend.shift(); line(WHO[l.fra][0], l.tekst); } }; // skriver linjene etter hvert som de blir sagt
const local = (l, o = voice(l.fra)) => new Promise(r => { const v = o?.v || nbs()[0]; if (!v) { r(); return; } const u = new SpeechSynthesisUtterance(l.tekst); u.voice = v; u.lang = v.lang; u.rate = 1.08 * (.55 + .45 * WHO[l.fra][3]); u.pitch = o?.p || 1; u.onend = u.onerror = r; syn.speak(u); setTimeout(r, 30000); });
const cLine = l => ({ text: l.tekst, voice: voice(l.fra)?.c || WHO[l.fra][2], rate: WHO[l.fra][3], gapBeforeMs: 420, ...(ttsLang ? { language: ttsLang } : {}) });
const one = async l => { if (!voice(l.fra)?.c || !tts) return local(l); const id = turn; try { await tts.speak([cLine(l)]); } catch (e) { if (e?.code === 'not_granted') tts = null; else if (id === turn && !['stopped', 'busy'].includes(e?.code)) await local(l); } };
const zz = ms => new Promise(r => setTimeout(r, ms));
export async function play(L) { // én eller flere linjer etter hverandre på samme kanal
  const id = ++turn, n = L.length, m = A.muted ? 'av' : curMode(); pend = [...L]; show(n - 1); state = 'snakker'; draw(); A.squelch(); if (m !== 'av') { A.hiss(true); A.duck(true); }
  const each = async f => { while (id === turn) { const l = L[n - 1 - pend.length]; await f(l); if (id !== turn || !pend.length) return; A.squelch(); await zz(260); if (id === turn) show(pend.length - 1); } };
  if (m === 'av') await each(l => zz(900 + l.tekst.length * 38));
  else if (tts && L.every(l => voice(l.fra)?.c)) { let off; try { off = tts.onLine?.(e => { if (id === turn && e.line) { A.squelch(); show(n - 1 - e.line); } }); if (!off) show(0); await tts.speak(L.map(cLine)); } catch (e) { if (e?.code === 'not_granted') tts = null; else if (id === turn && !['stopped', 'busy'].includes(e?.code)) await each(one); } off?.(); }
  else await each(one);
  if (id !== turn) return; show(0); A.hiss(false); A.squelch(); A.duck(false); if (state === 'snakker') state = 'av'; draw(); again();
}
const clean = L => { const o = (Array.isArray(L) ? L : []).filter(l => l && WHO[l.fra] && typeof l.tekst === 'string' && l.tekst.trim()).slice(0, 6).map(l => ({ fra: l.fra, tekst: cut(l.tekst, 320) })); return o.length ? o : null; };
export async function gen(prompt) { // samtale mellom etatene, null når AI ikke svarer
  if (!sample || performance.now() < aiOff) return null; const c = new AbortController(); try { return clean((await wait(sample.json(prompt, { signal: c.signal }), 15000))?.linjer); } catch (e) { c.abort(); if (e?.code === 'rate_limited') aiOff = performance.now() + 60000; return null; }
}
const FOT = $('rfo').textContent; export const footer = t => { $('rfo').textContent = t || FOT; };
export const channel = t => { $('rch').textContent = t; };
function again() { if (S && free && trust && state === 'av' && S.wants() && mic() && !document.hidden) down(true); }

// ---------- panelet ----------
const line = (who, text) => { log.push({ who, text }); if (log.length > 40) log.shift(); const p = document.createElement('p'), b = document.createElement('b'); p.className = who; b.textContent = who === 'jeg' ? 'Du' : navn(who); p.append(b, text); $('rlog').append(p); while ($('rlog').children.length > 24) $('rlog').firstChild.remove(); $('rlog').scrollTop = 1e6; };
function draw() {
  if (TR) trDraw(); if (!S) return; const b = $('rp'); b.dataset.s = state; b.disabled = state === 'tenker' || !mic(); b.textContent = !mic() ? 'Mikrofon er ikke tilgjengelig her' : state === 'lytter' ? tail ? 'Sender' : (!listening ? 'Vent på pipet' : latch ? 'Snakk nå. Sendes når du er ferdig' : 'Snakk nå. Slipp P for å sende') : state === 'tenker' ? 'Venter på svar' : 'Hold P og snakk';
  $('rv').textContent = curMode() === 'av' ? 'Stemmer: av' : 'Stemmer'; if (!$('st').hidden) stDraw(); $('rf').setAttribute('aria-pressed', free); $('rk').disabled = state === 'tenker'; $('ri').placeholder = mic() ? 'Eller skriv her og trykk Enter' : 'Skriv meldingen og trykk Enter';
}
export const hint = t => { if ($('rh').textContent !== t) $('rh').textContent = t; };
export const info = t => line('info', t);
export function call(t) { play([{ fra: 'sentral', tekst: t }]); } // sentralen kaller opp av seg selv
export const idle = () => state === 'av';
export function open(s) { connect(); S = s; turn++; hush(); state = 'av'; log.length = 0; $('rlog').textContent = ''; $('ri').value = ''; $('radio').hidden = false; document.body.classList.add('radio'); draw(); }
export function close() { if (!S) return; S = null; turn++; if (state === 'lytter') stopMic(); state = 'av'; hush(); A.duck(false); $('radio').hidden = true; document.body.classList.remove('radio'); }

// ---------- sende ----------
// norsk først: Claudes diktering på «no» og «nb», så nettleserens egen på nb-NO, og til slutt språket brukeren har valgt i Claude
const WAY = ['no', 'nb', 'sr', '']; let way = 0, used = '';
const next = () => { do way++; while (WAY[way] === 'sr' && !SR); if (WAY[way] === '' && S) info('Fikk ikke låst mikrofonen til norsk. Sentralen tolker det den hører så godt den kan.'); };
function startMic() { // må kalles rett fra tastetrykket
  if (!dict || WAY[way] === 'sr') { used = 'sr'; return srStart().catch(e => { if (!dict || e?.code === 'stopped') throw e; next(); return startMic(); }); }
  used = 'dict'; const l = WAY[way]; return dict.start(l ? { language: l } : undefined).catch(e => { if (l && (e?.code === 'unavailable' || e?.code === 'invalid_argument')) { next(); return startMic(); } throw e; });
}
const srStart = () => new Promise((ok, no) => { let bad = null; sr = new SR(); sr.lang = 'nb-NO'; sr.continuous = sr.interimResults = true; sr.onstart = () => { opened(); ok(); }; sr.onresult = e => { fin = part = ''; for (const r of e.results) { if (r.isFinal) fin += ' ' + r[0].transcript; else part += r[0].transcript; } fin = cut(fin, 900); heard(); }; sr.onerror = e => { bad = e.error; no({ code: /not-allowed|audio-capture|service/.test(bad) ? 'not_granted' : bad }); }; sr.onend = () => { const w = listening; listening = false; sr = null; no({ code: 'stopped' }); if (bad && !/no-speech|aborted/.test(bad) && dict && WAY[way] === 'sr') { next(); if (state === 'lytter' && w) retry(); return; } if (w && state === 'lytter') send(); }; sr.start(); });
const retry = () => { turn++; state = 'av'; A.duck(false); (S?.say('Mikrofonen byttet språkvalg. Trykk P en gang til'), TR && ($('trh').textContent = 'Trykk P en gang til')); draw(); };
async function stopMic() { if (used === 'dict') { try { await wait(dict.stop(), 4000); } catch { /* bruk det vi har */ } } else if (sr) { const s = sr; await wait(new Promise(r => { s.addEventListener('end', r); s.stop(); }), 3000).catch(() => 0); } listening = false; }
export function down(auto) {
  if (!S && !TR) return; held = !auto; if (tail) { clearTimeout(tail); tail = 0; hold = performance.now(); draw(); return; } if (state === 'lytter') { send(); return; } if (state === 'tenker') return; if (!mic()) { if (TR) { trDraw(); return; } S.say('Skriv meldingen i radiofeltet til venstre'); $('ri').focus(); return; }
  const id = ++turn; hush(); A.duck(true); A.squelch(); state = 'lytter'; fin = part = ''; latch = auto ? 'auto' : false; hold = quiet = performance.now(); $('rl').textContent = ''; let p; try { p = Promise.resolve(startMic()); } catch (e) { p = Promise.reject(e); }
  p.then(() => { trust = true; }).catch(e => { if (id !== turn) return; state = 'av'; listening = false; A.duck(false); if (e?.code === 'not_granted') { micNo = true; S?.say('Mikrofonen er ikke tillatt. Skriv meldingen i radiofeltet'); } else if (auto) S?.say('Hold P og snakk'); else if (e?.code === 'no_gesture') S?.say('Trykk P en gang til'); else S?.say('Mikrofonen startet ikke. Trykk P på tastaturet og prøv igjen'); draw(); }); draw();
}
export function up() { // litt etterslep, så siste ord ikke klippes
  held = false; if (state !== 'lytter' || latch) return; if (!listening || performance.now() - hold < 350) { latch = true; draw(); return; } const id = turn; tail = setTimeout(() => { tail = 0; if (id === turn) send(); }, 650); draw();
}
export function tick() { if (latch && listening && state === 'lytter' && performance.now() - quiet > (fin || part ? 3500 : 12000)) send(); }
export function cancel() { clearTimeout(tail); tail = 0; if (state !== 'lytter') return; turn++; state = 'av'; A.duck(false); stopMic(); draw(); }
async function send() { clearTimeout(tail); tail = 0; if (state !== 'lytter') return; state = 'tenker'; draw(); const id = turn; await stopMic(); if (id !== turn || !S && !TR) return; const t = cut(fin + ' ' + part, 900); $('rl').textContent = ''; if (TR) { state = 'av'; A.duck(false); trGot(t); return; } if (t.length < 2) { state = 'av'; A.duck(false); A.squelch(); if (!latch) S.say('Radioen fanget ikke opp noe. Hold P og snakk tydelig'); draw(); return; } A.squelch(); A.duck(false); talk(t); }

export async function talk(t) { // en ferdig melding fra spilleren
  t = cut(t, 900); if (!S || !t) return; const id = ++turn, s = S; hush(); state = 'tenker'; line('jeg', t); draw(); let o = null;
  if (sample && performance.now() > aiOff) { const c = new AbortController(); try { const r = await wait(sample.json(s.prompt(t, log.slice(0, -1).filter(q => q.who !== 'info').slice(-10)), { signal: c.signal }), 25000); const L = clean(r?.linjer); if (L) { o = { linjer: L, ok: r.ok === true }; const h = cut(r.tolket, 300); if (h && id === turn && log.at(-1)?.who === 'jeg') { log.at(-1).text = h; $('rlog').lastElementChild.lastChild.data = h; } } } catch (e) { c.abort(); if (e?.code === 'not_granted') sample = null; else aiOff = performance.now() + (e?.code === 'rate_limited' ? 60000 : 0); } }
  if (id !== turn || S !== s) return; const ai = !!o; if (!o) { o = s.script(t); await new Promise(r => setTimeout(r, 700)); if (id !== turn || S !== s) return; } if (ai !== s.ai) { s.ai = ai; if (!ai) info('Radioen svarer nå med faste svar, uten AI.'); }
  state = 'av'; s.reply(o); play(o.linjer);
}

export function hail() { // fast oppkall med ett trykk
  if (!S || state === 'tenker') return; if (state === 'lytter') cancel(); if (!trust && free && mic()) Promise.resolve(startMic()).then(() => { trust = true; return state === 'lytter' ? 0 : stopMic(); }).catch(e => { if (e?.code === 'not_granted') { micNo = true; draw(); } }); /* tillatelsen må hentes i selve tastetrykket */ const t = S.hail(), svar = S.answer(); if (svar === null) { talk(t); return; }
  turn++; hush(); const id = turn; line('jeg', t); A.squelch(); state = 'tenker'; draw(); setTimeout(() => { if (id !== turn || !S) return; call(svar); }, 900);
}
$('rk').onclick = () => { A.start(); hail(); $('c').focus(); }; $('rf').onclick = () => { free = !free; try { localStorage.setItem('bergenhavn.fri', free ? '1' : '0'); } catch { /* valgfritt */ } draw(); $('c').focus(); };
// knapper og tekstfelt
$('rp').addEventListener('pointerdown', e => { e.preventDefault(); A.start(); down(); }); $('rp').addEventListener('pointerup', up);
// stemmevalg
const PRØVE = { sentral: 'RC Bjørgvin, dette er redningssentralen. Kom.', politi: 'Politiet er framme og holder kaien fri.', brann: 'Brann er på plass med to redningsdykkere.', ambulanse: 'Ambulansen står klar med båre på kaien.', kjolen: 'Kjølen er på vei. Vi stenger Vågen for trafikk.', sjobrand: 'Sjøbrand er i posisjon. Vi har vann på brannen.', springer: 'Springer er framme på stedet.', helikopter: 'Redningshelikopteret er over stedet og klar til å heise.', luftambulanse: 'Luftambulanse tre tre lander ved kaien.' }; let stBack = null;
const stSave = () => { try { localStorage.setItem('bergenhavn.stille', stille ? '1' : '0'); localStorage.setItem('bergenhavn.stemmer', JSON.stringify(valg)); } catch { /* valgfritt */ } };
function stDraw() { const O = voices(); $('sth').textContent = O.length ? nbs().length ? 'Velg en stemme til hver etat. Trykk Hør for å prøve.' : 'Fant ingen norsk Windows-stemme, så alle bruker Claude. Legg til norsk tale i Windows for flere stemmer.' : 'Fant ingen stemmer her. Replikkene vises som tekst.'; $('sta').textContent = stille ? 'Slå på stemmene' : 'Slå av stemmene';
  if ($('stl').dataset.n === String(O.length)) return; $('stl').dataset.n = O.length; $('stl').textContent = ''; for (const f in WHO) { const s = document.createElement('select'), b = document.createElement('button'), t = document.createElement('label'); t.textContent = WHO[f][1]; t.htmlFor = s.id = 'st-' + f; for (const o of O) s.add(new Option(o.n, o.id)); s.value = voice(f)?.id || ''; s.onchange = () => { valg[f] = s.value; stSave(); try_(f); }; b.textContent = 'Hør'; b.onclick = () => try_(f); $('stl').append(t, s, b); } }
const try_ = f => { hush(); const id = ++turn; A.start(); A.hiss(true); one({ fra: f, tekst: PRØVE[f] }).then(() => { if (id === turn) A.hiss(false); }); };
export const choosing = () => !!stBack;
export function pickVoices(back) { connect(); cancel(); hush(); if (state !== 'av') { turn++; state = 'av'; } stBack = back; $('st').hidden = false; stDraw(); draw(); $('stq').focus(); }
export function endPick() { if (!stBack) return; const b = stBack; stBack = null; hush(); turn++; $('st').hidden = true; b(); draw(); }
$('stq').onclick = endPick; $('sta').onclick = () => { stille = !stille; hush(); stSave(); stDraw(); draw(); };
$('ri').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = $('ri').value; if (state === 'tenker' || !t.trim()) return; $('ri').value = ''; $('c').focus(); talk(t); } else if (e.key === 'Escape') $('c').focus(); });
$('ri').addEventListener('keyup', e => e.stopPropagation());
syn?.addEventListener?.('voiceschanged', () => { draw(); if (!$('st').hidden) stDraw(); });
// ---------- stemmetrening ----------
// spilleren leser faste setninger, og Claude får se hva talegjenkjenningen pleier å gjøre med dem
const SAY = ['Redningssentralen, dette er RC Bjørgvin, kom', 'Mottatt, vi rykker ut', 'Vi er framme om tre minutter', 'Hvor er møteplassen?', 'Kan dere gjenta posisjonen?', 'Vi ser personen i vannet', 'Vi har én person om bord, våken, men kald', 'Politi, kan dere holde kaien fri?', 'Brann, vi trenger hjelp med trossene', 'Personen er levert til ambulansen'], KEY = 'bergenhavn.tale';
let pairs = []; try { pairs = (JSON.parse(localStorage.getItem(KEY)) || []).filter(q => typeof q?.sa === 'string' && typeof q?.hort === 'string').slice(0, 20); } catch { /* valgfritt */ }
const norm = t => t.toLowerCase().replace(/[^a-zæøåéèô0-9 ]/g, ' ').replace(/\b(én|en|ett|1)\b/g, 'en').replace(/\s+/g, ' ').trim();
export const lessons = () => pairs.filter(q => norm(q.sa) !== norm(q.hort)).map(q => `- sa: ${JSON.stringify(q.sa)}, maskinen skrev: ${JSON.stringify(q.hort)}`).join('\n');
export const training = () => !!TR;
export function train(back) { connect(); cancel(); hush(); if (state === 'snakker' || state === 'tenker') { turn++; state = 'av'; } TR = { i: 0, P: [], back }; $('trh').textContent = ''; $('tr').hidden = false; draw(); $('trp').focus(); }
export function endTrain() { if (!TR) return; cancel(); const b = TR.back; TR = null; $('tr').hidden = true; b?.(); draw(); }
function trDraw() {
  const n = SAY.length, slutt = TR.i >= n, b = $('trp'); $('trs').textContent = slutt ? 'Ferdig' : SAY[TR.i]; $('trn').textContent = slutt ? '' : `Setning ${TR.i + 1} av ${n}`; $('trb').style.width = TR.i / n * 100 + '%'; b.hidden = slutt; $('trx').hidden = slutt || !TR.P[TR.i - 1]; b.disabled = !mic() || state === 'tenker'; b.dataset.s = state;
  b.textContent = !mic() ? 'Mikrofon er ikke tilgjengelig her' : state === 'lytter' ? tail ? 'Lagrer' : !listening ? 'Vent på pipet' : latch ? 'Les setningen nå' : 'Les nå. Slipp P når du er ferdig' : state === 'tenker' ? 'Lagrer' : 'Hold P og les setningen';
  if (slutt) { const ok = TR.P.filter((q, i) => norm(q.hort) === norm(SAY[i])).length; $('trh').textContent = `Den hørte ${ok} av ${n} helt riktig. ${ok < n ? 'Sentralen kjenner nå feilene den gjør med stemmen din.' : 'Da trenger den ingen hjelp.'}`; }
}
function trGot(t) { if (t.length < 2) { $('trh').textContent = 'Hørte ingenting. Vent på pipet, og les så setningen'; draw(); return; } TR.P[TR.i] = { sa: SAY[TR.i], hort: t.slice(0, 200) }; TR.i++; $('trh').textContent = 'Hørte: ' + t; if (TR.i >= SAY.length) { pairs = TR.P; try { localStorage.setItem(KEY, JSON.stringify(pairs)); } catch { /* valgfritt */ } } draw(); }
$('trp').addEventListener('pointerdown', e => { e.preventDefault(); A.start(); down(); }); $('trp').addEventListener('pointerup', up); $('trx').onclick = () => { TR.i--; TR.P.length = TR.i; $('trh').textContent = ''; draw(); }; $('trq').onclick = endTrain;
setInterval(() => { if (TR) tick(); }, 250);

export const status = () => state;
