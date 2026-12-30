// Ratt, stikke, gasshendel og spillkontroll via nettleserens Gamepad API. Hver funksjon læres ved at spilleren beveger den, og lagres per enhet.
const KEY = 'bh.pad', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const AXES = [['ror', 'Ror', 'Sving helt til høyre'], ['gass', 'Gass', 'Gi full gass fremover'], ['rev', 'Revers', 'Trå inn bremsen eller hold reversknappen'], ['side', 'Sidepropell', 'Skyv eller vri helt til høyre']];
export const TWO = [['a1y', 'Akter, kraft', 'Skyv konsoll 1 helt fram'], ['a1x', 'Akter, retning', 'Skyv eller vri konsoll 1 helt til høyre'], ['a2y', 'Forut, kraft', 'Skyv konsoll 2 helt fram'], ['a2x', 'Forut, retning', 'Skyv eller vri konsoll 2 helt til høyre']];
export const opt = { cons: 1, stil: 'rundt', bytt: false, kal: 0 }; try { Object.assign(opt, JSON.parse(localStorage.getItem('bh.kons')) || {}); } catch { /* standardvalg */ }
export const setOpt = o => { Object.assign(opt, o); try { localStorage.setItem('bh.kons', JSON.stringify(opt)); } catch { /* valgfritt */ } };
export const BTNS = [['horn', 'Horn'], ['kam', 'Bytt kamera'], ['port', 'Lem på egen side'], ['lemA', 'Lem A opp og ned'], ['lemB', 'Lem B opp og ned'], ['rett', 'Azimuter rett fram'], ['stopp', 'Stopp motoren'], ['lys', 'Lyskaster'], ['tros', 'Fortøy og kast loss'], ['radio', 'Radio: snakk, trykk igjen for å sende'], ['kall', 'Kall opp redningssentralen'], ['bla', 'Blålys'], ['sir', 'Sirene'], ['spol', 'Spol (hold)'], ['pause', 'Pause']];
let map = {}; try { map = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { map = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* lagring er valgfri */ } };
export const blocked = () => { try { navigator.getGamepads(); return !!(document.featurePolicy && document.featurePolicy.allowsFeature && !document.featurePolicy.allowsFeature('gamepad')); } catch { return true; } };
export const pads = () => { try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected).map((p, i, a) => { const n = a.slice(0, i).filter(q => q.id === p.id).length; return n ? { id: p.id + ' #' + (n + 1), axes: p.axes, buttons: p.buttons, mapping: p.mapping } : p; }); } catch { return []; } };
export const nameOf = p => p.id.replace(/ #\d+$/, '').replace(/\s*\((?:STANDARD GAMEPAD )?.*?Vendor.*?\)/i, '').trim() || 'Ukjent kontroller';
const raw = (p, b) => b.t === 'a' ? p.axes[b.i] ?? 0 : p.buttons[b.i]?.value ?? 0;
// vanlige spillkontroller har fast oppsett og virker uten innlæring
function std(p, n, all) { const two = all < 2 ? { a1y: { t: 'a', i: 1, lo: 1, mid: 0, hi: -1 }, a1x: { t: 'a', i: 0, lo: -1, mid: 0, hi: 1 }, a2y: { t: 'a', i: 3, lo: 1, mid: 0, hi: -1 }, a2x: { t: 'a', i: 2, lo: -1, mid: 0, hi: 1 } } : n < 2 ? { ['a' + (n + 1) + 'y']: { t: 'a', i: 1, lo: 1, mid: 0, hi: -1 }, ['a' + (n + 1) + 'x']: { t: 'a', i: 0, lo: -1, mid: 0, hi: 1 } } : {}; return { ...two, port: { t: 'b', i: 2 }, ror: { t: 'a', i: 0, lo: -1, mid: 0, hi: 1 }, gass: { t: 'b', i: 7, lo: 0, hi: 1 }, rev: { t: 'b', i: 6, lo: 0, hi: 1 }, side: { t: 'a', i: 2, lo: -1, mid: 0, hi: 1 }, horn: { t: 'b', i: 0 }, kam: { t: 'b', i: 3 }, stopp: { t: 'b', i: 1 }, spol: { t: 'b', i: 5 }, pause: { t: 'b', i: 9 } }; }
const joy = p => p.axes.length > 2 && p.buttons.length > 3 ? { horn: { t: 'b', i: 0 }, kam: { t: 'b', i: 1 }, port: { t: 'b', i: 2 }, stopp: { t: 'b', i: 3 }, rett: { t: 'b', i: 4 }, lemA: { t: 'b', i: 5 }, lemB: { t: 'b', i: 6 }, lys: { t: 'b', i: 7 }, tros: { t: 'b', i: 8 }, radio: { t: 'b', i: 9 }, bla: { t: 'b', i: 10 }, sir: { t: 'b', i: 11 }, kall: { t: 'b', i: 12 } } : {};
export function bindings() { const out = {}, all = pads(); for (const [n, p] of all.entries()) { const m = { ...(p.mapping === 'standard' ? std(p, n, all.length) : joy(p)), ...(map[p.id] || {}) }; for (const k in m) if (m[k] && (!out[k] || map[p.id]?.[k])) out[k] = { p, b: m[k] }; } return out; }
export const needsSetup = () => { if (!pads().length) return false; const B = bindings(); return opt.cons === 2 ? !B.a1y || !B.a2y || (opt.kal !== 2 && !pads().every(p => p.mapping === 'standard')) : !B.ror; };
export function clear() { for (const p of pads()) delete map[p.id]; save(); }

const dead = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const centred = ({ p, b }) => { const v = raw(p, b); if (b.t === 'b') return v; const s = Math.sign(b.hi - b.mid) || 1, d = (v - b.mid) * s, w = Math.abs((d > 0 ? b.hi : b.lo) - b.mid) || 1; return clamp(d / w * 1.03, -1, 1); };
const soft = (v, e) => Math.sign(v) * Math.abs(v) ** e; // mykere nær midten, fullt utslag i enden
const span = ({ p, b }) => clamp((raw(p, b) - b.lo) / ((b.hi - b.lo) || 1), 0, 1);
const was = {}; let lastG = null, lastR = 0, lastS = 0, pressed = {};
// gir { rud, lever, side, warp, press } der null betyr «ikke rørt», så tastaturet virker ved siden av
export const ang = [0, 0]; export const straight = () => { ang[0] = ang[1] = 0; }; // vinkel per konsoll, blir stående når stikken slippes
const hatt = p => { if (!p) return 0; if (p.mapping === 'standard') return (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0); const v = p.axes[9]; return v === undefined || Math.abs(v) > 1.05 || Math.abs(v) < .05 ? 0 : v > -.8 && v < 0 ? 1 : v > .3 ? -1 : 0; }; // hatten til venstre eller høyre
export function read(dt = 1 / 60, az = true) {
  const B = bindings(), o = { rud: null, lever: null, side: null, warp: false, press: [], any: false, two: null }; const buttons = () => { const P = pads(), J = P.map(p => ({ ...(p.mapping === 'standard' ? {} : joy(p)), ...(map[p.id] || {}) })); const c1 = B.a1y?.p.id, c2 = B.a2y?.p.id, two = opt.cons === 2 && az && c1 && c2 && c1 !== c2; for (const [k] of BTNS) { if (k === 'port' && two) { // konsollen på side A styrer lem A, konsollen på side B styrer lem B
    P.forEach((p, i) => { const on = !!J[i].port && raw(p, J[i].port) > .5, w = 'port' + p.id; if (on && !was[w]) o.press.push((p.id === c1) !== !!opt.bytt ? 'lemA' : 'lemB'); was[w] = on; }); continue; }
    const on = !!B[k] && raw(B[k].p, B[k].b) > .5 || P.some((p, i) => J[i][k] && raw(p, J[i][k]) > .5); if (k === 'spol') o.warp = on; else if (on && !was[k]) o.press.push(k); was[k] = on; } };
  if (opt.cons === 2 && (B.a1y || B.a2y)) { o.any = true; const one = n => { const y = B['a' + n + 'y'], x = B['a' + n + 'x']; if (opt.stil === 'rundt' && az) { const p = y ? soft(dead(centred(y), .09), 1.2) : 0, w = x ? soft(dead(centred(x), .1), 1.5) : 0, j = n - 1; ang[j] += w * 1.7 * dt; if (!w) for (const s of [0, Math.PI, -Math.PI]) if (Math.abs(ang[j] - s) < .07) ang[j] += (s - ang[j]) * Math.min(1, dt * 5); ang[j] = Math.atan2(Math.sin(ang[j]), Math.cos(ang[j])); return [p * Math.cos(ang[j]), p * Math.sin(ang[j]), ang[j]]; } if (opt.stil === 'vri' || opt.stil === 'rundt') { const p = y ? soft(dead(centred(y), .09), 1.2) : 0, a = x ? soft(dead(centred(x), .09), 1.35) * Math.PI / 2 : 0; return [p * Math.cos(a), p * Math.sin(a), a]; } let f = y ? soft(dead(centred(y), .09), 1.2) : 0, s = x ? soft(dead(centred(x), .09), 1.35) : 0; const k = 1 / Math.max(1, Math.hypot(f, s)); return [f * k, s * k]; }; const p = [one(1), one(2)]; o.two = opt.bytt ? [p[1], p[0]] : p; { const h = [hatt((B.a1y || B.a1x)?.p), hatt((B.a2y || B.a2x)?.p)]; o.hat = opt.bytt ? h.reverse() : h; } buttons(); if (o.press.includes('rett')) straight(); return o; }
  if (!B.ror && !B.gass) { lastG = null; return o; } o.any = true;
  if (B.ror) { const v = dead(centred(B.ror), .03); if (v || lastR) o.rud = v; lastR = v; }
  if (B.side) { const v = dead(centred(B.side), .22); if (v || lastS) o.side = v; lastS = v; }
  if (B.gass) { let v; const g = B.gass, held = g.b.t === 'a' && !B.rev; // hendel uten egen revers: nederste tredel er revers
    if (g.b.c) { v = soft(dead(centred(g), .09), 1.2); if (v < 0) v *= .5; } else if (held) { v = span(g) * 1.5 - .5; v = Math.abs(v) < .06 ? 0 : v; } else v = dead(span(g), .03) - (B.rev ? dead(span(B.rev), .03) * .5 : 0);
    if (lastG === null) lastG = v; else if (Math.abs(v - lastG) > .012) { lastG = v; o.lever = clamp(v, -.5, 1); } }
  buttons(); return o;
}
// innlæring: finner aksen eller knappen som beveger seg mest fra hvilestillingen
export function learn(k, axis) {
  const rest = pads().map(p => ({ id: p.id, a: [...p.axes], b: p.buttons.map(b => b.value), lo: [...p.axes], hi: [...p.axes] })); let best = null, still = 0;
  return () => { let cur = null;
    pads().forEach((p, n) => { const r = rest[n]; if (!r || r.id !== p.id) return; if (axis) p.axes.forEach((v, i) => { r.lo[i] = Math.min(r.lo[i], v); r.hi[i] = Math.max(r.hi[i], v); const d = v - r.a[i]; if (Math.abs(d) > .5 && Math.abs(d) > (cur?.d || 0) && !(r.a[i] === 0 && Math.abs(v) === 1 && best === null && still < 0)) cur = { p, i, t: 'a', d: Math.abs(d), v, r: r.a[i] }; }); p.buttons.forEach((b, i) => { if (b.value - r.b[i] > .6 && !cur) cur = { p, i, t: 'b', d: .55, v: 1, r: 0 }; }); });
    if (cur && best && cur.p.id === best.p.id && cur.t === best.t && cur.i === best.i) { if (cur.d > best.d + .01) { best = cur; still = 0; } else still++; } else if (cur) { best = cur; still = 0; } else if (best) still = 99;
    if (!best || still < (best.t === 'a' ? 28 : 2)) return null;
    const m = map[best.p.id] ||= {}, up = Math.sign(best.v - best.r) || 1; m[k] = best.t === 'b' ? { t: 'b', i: best.i, lo: 0, hi: 1 } : k === 'ror' || k === 'side' || k[0] === 'a' ? { t: 'a', i: best.i, lo: Math.abs(best.r) > .6 ? best.r : -up, mid: Math.abs(best.r) < .3 ? best.r : 0, hi: best.v } : { t: 'a', i: best.i, lo: k === 'rev' || Math.abs(best.r) > .6 ? best.r : -up, hi: best.v };
    save(); return true; };
}
export const level = k => { const x = bindings()[k]; return x ? k === 'ror' || k === 'side' || k[0] === 'a' ? (centred(x) + 1) / 2 : 'lo' in x.b ? span(x) : raw(x.p, x.b) : null; };

// kalibrering i få bevegelser. Kalles én gang per bilde og sier hva spilleren skal gjøre nå.
export function wizard(cons) {
  const ax = (p, i) => { const v = p.axes[i] ?? 0; return Math.abs(v) > 1.05 ? null : v; }, base = id => id.replace(/ #\d+$/, ''), side = n => cons === 2 ? (n === 1 ? ' på konsoll A' : ' på konsoll B') : '';
  const down = () => pads().filter(p => p.buttons.some(b => b.value > .5)).map(p => p.id); let who = null, held = down(), wrong = 0, idB = null;
  let st = cons === 2 ? 'velg' : 'hvile', rest = 0, t = 0, n = 1, ref = null, prev = null, thr = null, dir = null, best = null; const got = [];
  const snap = () => pads().map(p => ({ id: p.id, a: p.axes.map((v, i) => ax(p, i)) })), go = s => { st = s; t = 0; best = null; prev = null; ref = snap(); };
  const moved = skip => { let m = null; pads().forEach(p => { const r = ref.find(q => q.id === p.id); if (!r || (thr && st === 'sving' && p.id !== thr.id) || got.some(g => g.id === p.id) || (who && p.id !== who)) return; p.axes.forEach((_, i) => { const v = ax(p, i); if (v === null || r.a[i] == null || (skip && skip.i === i && skip.id === p.id)) return; const d = Math.abs(v - r.a[i]); if (d > .45 && d > (m?.d || 0)) m = { id: p.id, i, v, r: r.a[i], d }; }); }); return m; };
  const hold = (m, k) => { if (m && best && best.id === m.id && best.i === m.i && Math.abs(best.v - m.v) < .04) t++; else t = 0; best = m; return t >= k; };
  const finish = () => {
    for (const p of pads()) { const m = map[p.id]; if (m) for (const k of ['ror', 'gass', 'rev', 'side', 'a1y', 'a1x', 'a2y', 'a2x']) delete m[k]; }
    got.forEach((g, j) => { const m = map[g.id] ||= {}, mid = (g.lo + g.hi) / 2, y = { t: 'a', i: g.ti, lo: g.lo, mid, hi: g.hi, c: 1 }, x = { t: 'a', i: g.di, lo: 2 * g.mid - g.dv, mid: g.mid, hi: g.dv }; if (cons === 2) { m['a' + (j + 1) + 'y'] = y; m['a' + (j + 1) + 'x'] = x; } else { m.ror = x; m.gass = g.pedal ? { t: 'a', i: g.ti, lo: g.lo, hi: g.hi } : y; } });
    save(); setOpt({ cons, kal: 2, stil: 'rundt', bytt: false }); st = 'ferdig'; };
  const total = cons === 2 ? 7 : 5, at = { velg: 0, hvile: 1, fram: 2, bak: 3, sving: 4, slipp: 5, velgB: 6, ferdig: 7 }, bok = () => cons === 1 ? '' : st === 'ferdig' ? '' : st === 'velgB' || n === 2 ? 'B' : 'A';
  const press = () => { const d = down(), k = d.find(i => !held.includes(i)); held = d; return k; };
  const copyB = id => { const P = pads(), o = P.find(q => q.id === id); if (base(id) !== base(got[0].id)) return false; const v = ax(o, got[0].di); got.push({ ...got[0], id, mid: v !== null && Math.abs(v - got[0].mid) < .25 ? v : got[0].mid }); finish(); return true; };
  return { tick() {
    const P = pads(); let tip = '', sub = '';
    if (cons === 2 && P.length < 2 && st !== 'ferdig') { st = 'velg'; who = null; got.length = 0; n = 1; held = down(); return { step: 0, total, tip: 'Trykk en knapp på begge konsollene', sub: `Spillet ser ${P.length} av 2`, done: false }; }
    if (!P.length) return { step: 0, total, tip: 'Trykk en knapp på konsollen', sub: '', done: false };
    if (st === 'velg') { tip = 'Trykk en knapp på konsollen som skal være A'; sub = 'Du bestemmer selv hvilken. Ta gjerne den til venstre'; const k = press(); if (k) { who = k; go('hvile'); } }
    else if (st === 'velgB') { tip = wrong > 0 ? 'Det var konsoll A' : 'Trykk en knapp på konsoll B'; sub = wrong > 0 ? 'Trykk en knapp på den andre konsollen' : 'Konsoll A er ferdig. Slipp begge stikkene'; wrong--; const k = press(); if (k && k === got[0].id) wrong = 120; else if (k) { who = k; if (!copyB(k)) { n = 2; thr = dir = null; go('hvile'); } } }
    else if (st === 'hvile') { const s = snap(), same = prev && prev.length === s.length && s.every((q, i) => q.a.every((v, j) => v === null || Math.abs(v - (prev[i].a[j] ?? v)) < .02)); t = same ? t + 1 : 0; prev = s; tip = 'Sett gassen' + side(n) + ' i midten og slipp stikken'; sub = 'Ikke rør noe et øyeblikk'; if (t > 70 || ++rest > 260) { rest = 0; go('fram'); } }
    else if (st === 'fram') { tip = 'Skyv gassen' + side(n) + ' helt FRAM'; sub = 'Hold den der'; const m = moved(); if (hold(m, 25)) { thr = m; go('bak'); } }
    else if (st === 'bak') { tip = 'Dra gassen' + side(n) + ' helt BAK'; sub = 'Hold den der'; const p = P.find(q => q.id === thr.id), v = p ? ax(p, thr.i) : null; if (v !== null && Math.abs(v - thr.v) > Math.max(.8, Math.abs(thr.v - thr.r) * .9)) { t = prev !== null && Math.abs(prev - v) < .03 ? t + 1 : 0; prev = v; if (t > 25) { thr.lo = v; thr.pedal = cons === 1 && Math.abs(thr.r) > .8; go('sving'); } } }
    else if (st === 'sving') { tip = 'Vri stikken' + side(n) + ' helt til HØYRE'; sub = 'Du kan også legge stikken til høyre. Hold den der'; const m = moved(thr); if (hold(m, 25)) { dir = m; go('slipp'); } }
    else if (st === 'slipp') { tip = 'Slipp stikken'; sub = 'Og sett gassen tilbake i midten'; const p = P.find(q => q.id === dir.id), v = p ? ax(p, dir.i) : null; if (v !== null && Math.abs(v - dir.v) > .45) { t = prev !== null && Math.abs(prev - v) < .02 ? t + 1 : 0; prev = v; if (t > 25) {
      got.push({ id: thr.id, ti: thr.i, hi: thr.v, lo: thr.lo, pedal: thr.pedal, di: dir.i, dv: dir.v, mid: v }); if (cons === 1) finish(); else if (got.length === 2) finish(); else { st = 'velgB'; held = down(); } } } }
    return { ab: bok(), step: cons === 2 ? at[st] : st === 'ferdig' ? 5 : at[st] - 1, total, tip: st === 'ferdig' ? 'Ferdig kalibrert' : tip, sub, done: st === 'ferdig' };
  } };
}
