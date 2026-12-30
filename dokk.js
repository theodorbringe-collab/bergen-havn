// Fjord Line-kaiene på Dokken og i Risavika: bilrampe, gangvei på høyt nivå, biler og passasjerer.
// Alt er tegnet i skipets kairamme: x peker mot kaien, z peker akterover, origo er midt i skipet.
import * as T from './three.module.min.js';
import { Ship, canvas, tex } from './shipkit.js';
import * as N from './nav.js';
import { vehicle } from './ferge.js';
import { all } from './kai.js';

export const PLASS = { bergen: { x: -567.5, z: 695.4, psi: .7784, k: 1, navn: 'Dokken' }, ris: { x: 780, z: 473, psi: 0, k: -1, navn: 'Risavika' } };
const Y = 2.15, GY = 11.15, GZ = -27, HX = 19.2, RL = 6.9, TIP = 91.7, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, sm = q => q * q * (3 - 2 * q), rnd = i => { const s = Math.sin(i * 91.7 + 4.1) * 43758.5; return s - Math.floor(s); };
const LEN = [4.7, 4.6, 5.6, 10.4, 12.2], KULOR = ['#1c2024', '#e6e8e8', '#8d9499', '#2c3f58', '#7c1f22', '#4d5357', '#d8dcdc', '#31463c', '#b0b6b8', '#5b6a78', '#14181d', '#8a2a1d'], LANG = ['#e9ecec', '#dfe3e2', '#2c5a86', '#b8bdbd', '#a3302a'];
export const S = { ramp: 0, gang: 0, rampW: 0, gangW: 0, job: null, inn: 0, biler: 0, folk: 0, folkN: 0 };
let cur = null, bro = null, imv = [], crowd = [], cars = [], people = [], WALK = null;
export const berth = () => cur && { x: cur.x, z: cur.z, psi: cur.psi, L: 170, B: 27.5 };
export const world = (x, z) => N.toWorld(cur.x, cur.z, cur.psi, cur.k * x, z);
// skipets sted i kairammen: hvor langt det er igjen mot kaien og mot rampen, og vinkelen
export const rel = m => { const dx = cur.x - m.x, dz = cur.z - m.z, c = Math.cos(cur.psi), s = Math.sin(cur.psi), a = m.psi - cur.psi; return { side: cur.k * (dx * c + dz * s), akter: -dx * s + dz * c, ang: Math.atan2(Math.sin(a), Math.cos(a)) }; };
export const ved = m => { if (!cur) return false; const r = rel(m); return Math.abs(r.side) < 3 && Math.abs(r.akter) < 3 && Math.abs(r.ang) < .08; };

// ---------- veiene bilene følger ----------
const curve = P => { const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.ceil(c.getLength() / 1.5), q = c.getSpacedPoints(n).map(p => [p.x, p.z]); let s = 0; q.forEach((p, i) => { if (i) s += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]); p[2] = s; }); return q; };
const along = (P, s) => { let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; P[m][2] < s ? a = m : b = m; } const p = P[a], q = P[b], u = cl((s - p[2]) / (q[2] - p[2] || 1), -30, 1); return [lerp(p[0], q[0], u), lerp(p[1], q[1], u), Math.atan2(q[0] - p[0], -(q[1] - p[1]))]; };
const FILER = [20.6, 24, 27.4, 30.8], KO0 = -18, KO1 = 64;
const INN = FILER.map(x => curve([[x, KO0], [x, KO1], [x, 76], [lerp(x, 23, .6), 90], [18.5, 103], [11, 107.6], [4.8, 104.5], [2.4, 96], [2.2, 88], [2.2, 78]])), UT = curve([[-2.2, 78], [-2.2, 90], [-1, 99], [4, 107], [14, 111.5], [25, 109], [33, 100], [35.4, 84], [35.4, 60], [35.4, 20], [35.4, -40], [35.4, -88]]), STOPP = 52;
const ny = (i, o) => { const r = rnd(i + S.inn * 7), t = r < .44 ? 0 : r < .76 ? 1 : r < .88 ? 2 : r < .975 ? 3 : 4, K = t > 1 ? LANG : KULOR; return { t, len: LEN[t], c: new T.Color(K[Math.floor(rnd(i * 3 + 1) * K.length)]), v: 0, ...o }; };
export function ko(n) { // kø i de fire filene
  cars = []; const per = Math.ceil(n / 4); let i = 0; for (let f = 0; f < 4; f++) { const P = INN[f], tot = P.at(-1)[2]; let z = KO1; for (let j = 0; j < per && i < n; j++) { const c = ny(i++, { P }); if (z - c.len < KO0) break; c.r = tot - (z - c.len / 2 - KO0); z -= c.len + 1.3 + rnd(i) * .8; cars.push(c); } }
}
export function reset(open, wid) { Object.assign(S, { ramp: open ? 1 : 0, gang: open ? 1 : 0, rampW: open ? 1 : 0, gangW: open ? 1 : 0, job: null, inn: S.inn + 1, biler: 0, folk: 0, folkN: 0, apnet: false }); people = []; if (cur) ko(wid === 'ris' ? 14 : 34); }
export function load(n, pax) { ko(n); S.job = 'inn'; S.biler = S.folk = 0; S.bilerN = cars.length; S.pax = pax; lag(44, false); }
export function unload(n, pax) { S.job = 'ut'; S.biler = S.folk = 0; S.bilerN = n; S.pax = pax; cars = []; let r = UT.at(-1)[2]; for (let i = 0; i < n; i++) { const c = ny(i + 40, { P: UT }); r += c.len / 2; c.r = r; r += c.len / 2 + 2.6; cars.push(c); } lag(44, true); }
const lag = (n, ut) => { S.folkN = n; people = []; for (let i = 0; i < n; i++) people.push({ d: -i * (1.15 + rnd(i) * .5) - rnd(i + 9) * .4, x: (rnd(i + 70) - .5) * 1.1, ut, v: 1.25 + rnd(i + 30) * .12 }); };
export const ferdig = () => S.biler >= S.bilerN && S.folk >= S.folkN;
export const andel = () => [S.bilerN ? S.biler / S.bilerN : 0, S.folkN ? S.folk / S.folkN : 0];
const paRampen = () => S.job && cars.some(c => S.job === 'inn' ? c.r < 34 : c.P === UT && c.r > c.P.at(-1)[2] - 24 && c.r < c.P.at(-1)[2] + 2), paBroen = () => S.job && WALK && people.some(p => p.d > WALK.at(-1)[2] - 9 && !p.ut && p.d < WALK.at(-1)[2] || p.ut && p.d > 0 && p.d < 9);
export const opptatt = w => w === 'ramp' ? paRampen() : paBroen();
export function tick(dt) {
  if (!cur) return; for (const [k, t] of [['ramp', 11], ['gang', 8]]) S[k] += cl(S[k + 'W'] - S[k], -dt / t, dt / t); if (S.rampW && S.gangW) S.apnet = true;
  if (!S.job) return; let prev = -1e9, pl = 0, pv = 9; const apen = S.ramp > .97 && S.rampW;
  for (const c of cars) { // hver bil holder avstand til den foran, og køen venter ved stopplinjen til lemmen er nede
    let m = prev + (pl + c.len) / 2 + 2.4; if (!apen) { const st = S.job === 'inn' ? STOPP + c.len / 2 : c.P.at(-1)[2] + c.len / 2; if (c.r >= st - .5) { m = Math.max(m, st); pv = 0; } } const room = c.r - m, want = room <= .05 ? 0 : Math.min(S.job === 'ut' && c.r < 150 ? 9 : 6, Math.max(Math.sqrt(3.2 * room), Math.min(pv, room * 3) + room * .5)); c.v += cl(want - c.v, -dt * 4, dt * 1.7); if (c.r > -5) c.r -= Math.min(c.v * dt, Math.max(0, room)); prev = c.r; pl = c.len; pv = c.v; }
  while (cars.length && cars[0].r <= 0) { cars.shift(); S.biler++; }
  const L = WALK.at(-1)[2], gang = S.gang > .97 && S.gangW; for (const p of people) { if (p.d >= L) continue; const st = p.ut ? 0 : L - 9; if (!gang && (p.d <= st || p.ut && p.d < .5)) { const i = people.indexOf(p), kø = p.ut ? -i * 1.3 : st - i * .8; if (p.d < kø) p.d = Math.min(kø, p.d + p.v * dt); p.g = p.d < kø; continue; } p.g = true; p.d += p.v * dt; if (p.d >= L) S.folk++; }
}

// ---------- tegning ----------
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S1 = new T.Vector3(1, 1, 1);
const hoyde = (x, z, dk) => z > TIP || Math.abs(x) > 9 ? Y + .02 : z < 84.8 ? dk : lerp(Y + .08, dk, (TIP - z) / (TIP - 84.8));
export function draw(ship, t) {
  const h = ship?.getObjectByName('hekk'); if (h) h.rotation.x = 1.735 * sm(S.ramp); if (!cur) return; bro.rotation.z = -cur.k * 1.2 * (1 - sm(S.gang)); const dk = 3.35 + (ship?.position.y ?? 0);
  for (const m of imv) m.count = 0; for (const c of cars) { const tot = c.P.at(-1)[2], s = tot - c.r; if (S.job === 'ut' && s < -c.len * .2 || c.P !== UT && c.r < 2) continue; const m = imv[c.t], i = m.count; if (i >= m.instanceMatrix.count) continue; const p = along(c.P, s), f = c.len * .34, y = d => hoyde(p[0] + Math.sin(p[2]) * d, p[1] - Math.cos(p[2]) * d, dk), a = y(f), b = y(-f), w = world(p[0], p[1]);
    Q.setFromEuler(E.set(Math.atan2(a - b, f * 2), -(cur.psi + cur.k * p[2]), 0, 'YXZ')); M.compose(V.set(w[0], (a + b) / 2, w[1]), Q, S1); m.setMatrixAt(i, M); m.setColorAt(i, c.c); m.count++; } for (const m of imv) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  let c = 0; const L = WALK.at(-1)[2]; people.forEach((o, i) => { if (o.d < 0 || o.d >= L) return; const p = along(WALK, o.ut ? L - o.d : o.d), a = p[2] + (o.ut ? Math.PI : 0), w = world(p[0] + Math.cos(p[2]) * o.x, p[1] + Math.sin(p[2]) * o.x), yaw = -(cur.psi + cur.k * a), g = o.g !== false, sw = g ? Math.sin(t * 7 + i * 2) * .5 : 0, y = GY + .02 + (g ? Math.abs(Math.cos(t * 7 + i * 2)) * .03 : 0);
    Q.setFromEuler(E.set(0, yaw, 0, 'YXZ')); M.compose(V.set(w[0], y, w[1]), Q, S1); crowd[0].setMatrixAt(c, M); crowd[1].setMatrixAt(c, M); for (const e of [0, 1]) { const q = (e ? 1 : -1) * .1; Q.setFromEuler(E.set(e ? sw : -sw, yaw, 0, 'YXZ')); M.compose(V.set(w[0] + Math.cos(yaw) * q, y + .84, w[1] - Math.sin(yaw) * q), Q, S1); crowd[2 + e].setMatrixAt(c, M); } c++; });
  for (const m of crowd) { m.count = c; m.instanceMatrix.needsUpdate = true; }
}

// ---------- bygging ----------
export function clear() { cur = bro = null; cars = []; people = []; imv = []; crowd = []; }
export function build(land, wid) {
  clear(); if (!PLASS[wid]) return; cur = PLASS[wid]; const k = cur.k, X = x => k * x, G = new T.Group(); G.position.set(cur.x, 0, cur.z); G.rotation.y = -cur.psi; land.add(G);
  // kaidekke med asfalt, filer og varsellinjer
  const RING = [[14.9, -92], [14.9, 90], [-14.5, 90], [-14.5, 123], [39, 123], [39, -92]], x0 = -40, z0 = -93, W = 80, H = 217, px = 13, map = tex(canvas(W * px, H * px, g => { g.scale(px, px); g.translate(-x0, -z0); g.fillStyle = '#4b4d4f'; g.fillRect(x0, z0, W, H); for (let i = 0; i < 26000; i++) { const v = rnd(i) < .5 ? 38 : 116; g.fillStyle = `rgba(${v},${v},${v},.2)`; g.fillRect(x0 + rnd(i + .3) * W, z0 + rnd(i + .7) * H, .16, .16); } for (let i = 0; i < 380; i++) { const v = 45 + rnd(i) * 50; g.fillStyle = `rgba(${v},${v},${v},.13)`; g.beginPath(); g.ellipse(x0 + rnd(i + .2) * W, z0 + rnd(i + .6) * H, .5 + rnd(i + .1) * 4, .4 + rnd(i + .9) * 2, rnd(i) * 3, 0, 7); g.fill(); }
    const line = (p, w, c, d) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(d || []); g.beginPath(); p.forEach((a, i) => i ? g.lineTo(X(a[0]), a[1]) : g.moveTo(X(a[0]), a[1])); g.stroke(); g.setLineDash([]); }, wt = 'rgba(236,236,228,.85)', gul = '#dcae2b';
    for (const P of [...INN, UT]) for (const d of [-.8, .8]) line(P.map(p => { const a = along(P, p[2])[2]; return [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d]; }), .5, 'rgba(22,22,24,.24)');
    for (let i = 0; i <= 4; i++) line([[18.9 + i * 3.4, -22], [18.9 + i * 3.4, 68]], .15, wt, i && i < 4 ? [3, 3] : null); line([[18.9, 68], [32.5, 68]], .45, wt); line([[33.6, -90], [33.6, 80]], .15, wt); line([[37.4, -90], [37.4, 84]], .15, wt); line([[15.7, -90], [15.7, 88]], .3, gul); line([[17, -90], [17, 88]], .15, gul, [1.5, 1]); line([[-8.8, 90.6], [-8.8, 100]], .22, gul); line([[8.8, 90.6], [8.8, 100]], .22, gul); for (let i = -8; i < 9; i += 1.6) line([[i, 92.2], [i + .8, 94]], .4, gul);
    g.fillStyle = wt; g.textAlign = 'center'; g.textBaseline = 'middle'; FILER.forEach((x, i) => { for (const z of [-14, 24, 60]) { g.save(); g.translate(X(x), z); g.rotate(Math.PI); g.scale(1, 1.9); g.font = '700 1.7px Arial'; g.fillText(i + 1, 0, 0); g.restore(); } for (const z of [6, 42]) { g.save(); g.translate(X(x), z); g.fillRect(-.09, -2, .18, 3); g.beginPath(); g.moveTo(0, 2.6); g.lineTo(.55, .9); g.lineTo(-.55, .9); g.fill(); g.restore(); } }); })); map.anisotropy = 12;
  map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(1 / W, 1 / H); map.offset.set(-x0 / W, 1 + z0 / H); const sh = new T.Shape(RING.map(p => new T.Vector2(X(p[0]), -p[1]))), slab = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 6, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, Y - 6, 0), [new T.MeshStandardMaterial({ map, roughness: .92 }), new T.MeshStandardMaterial({ color: '#77787a', roughness: .95 })]); slab.receiveShadow = slab.castShadow = true; G.add(slab);
  const s = new Ship(), b = (x, y, z, w, h, d, c, m, o) => s.box(X(x), y, z, w, h, d, c, m, o), st = '#d8dddd', bl = '#1f3a4a';
  // kaikant: betongbjelke, fendere, pullerter og stiger
  b(15.05, Y, -1, .5, .28, 180, '#c9c7bf', 'matte'); for (let z = -84; z < 88; z += 14) { b(14.75, -.4, z, .5, 2.5, 2.2, '#17191b', 'matte'); b(14.45, -.1, z, .14, 2, 1.8, '#25292c', 'matte'); s.bollard(X(16.3), Y, z + 6, 2.6, '#c99a24'); } for (const x of [-11, 11]) { b(x, -.4, 89.8, 2.2, 2.6, .5, '#17191b', 'matte'); s.bollard(X(x * 1.15), Y, 95, 2.4, '#c99a24'); }
  for (const x of [-9.6, 9.6]) { b(x, Y, 95, .25, 1.15, 9, '#e6b52c', 'matte'); for (const z of [92, 97]) { s.tube([X(x), Y, z], [X(x), Y + 4.2, z], .1, '#59646a', 'metal'); b(x, Y + 3.2, z, .4, 1, .35, '#14181a', 'matte'); b(x, Y + 3.8, z - .19, .22, .22, .04, '#33d36a', 'lamp'); } }
  // innsjekk over filene, med tak og fire luker
  for (let i = 0; i < 5; i++) { const x = 18.9 + i * 3.4; b(x, Y, -10, .32, 5, .32, st); if (i < 4) { b(x + .1, Y, -7.6, .9, 2.5, 2.4, '#f0f2f0'); b(x + .56, Y + 1, -7.6, .05, 1.1, 1.8, '#0b1115', 'glass'); } } b(25.7, Y + 5, -9, 16, .5, 7.4, '#e9ecea'); b(25.7, Y + 5.05, -9, 16.2, .28, 7.6, '#b01221'); b(25.7, Y + 4.95, -9, 14, .06, .5, '#fff3d6', 'lamp'); s.sign(13, .95, X(25.7), Y + 6.2, -5.2, 0, (g, w, h) => { g.fillStyle = '#b01221'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 .66px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('INNSJEKK  STAVANGER  HIRTSHALS', w / 2, h / 2, w * .95); }, { px: 60 }); b(25.7, Y + 5.7, -5.35, 13.2, 1.05, .2, '#7d0c18');
  // gangveien: tårn ved kaikanten, lukket gang med glassvegger til terminalen, og en bro som svinges ned til skipet
  const glass = new T.MeshStandardMaterial({ color: '#bcd6dc', roughness: .08, metalness: .1, transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false }), ruter = []; const P = wid === 'bergen' ? [[49, 14], [41, GZ + 4], [36, GZ], [HX, GZ]] : [[52, GZ], [36, GZ], [HX, GZ]];
  for (let i = 0; i < P.length - 1; i++) { const [p, q] = [P[i], P[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2, a = Math.atan2(X(q[0]) - X(p[0]), q[1] - p[1]), o = { ry: a }, side = d => [cx + (q[1] - p[1]) / l * d, cz - (q[0] - p[0]) / l * d]; b(cx, GY - .5, cz, 3, .5, l + .4, '#aeb6b6', 'paint', o); b(cx, GY + 2.75, cz, 3.3, .35, l + .7, bl, 'paint', o); b(cx, GY + 2.7, cz, .3, .05, l - .6, '#fff0d0', 'lamp', o);
    for (const d of [-1.42, 1.42]) { const c = side(d); b(c[0], GY, c[1], .1, .45, l, '#e5e9e8', 'paint', o); b(c[0], GY + 1.05, c[1], .08, .08, l, '#8f999c', 'metal', o); const n = Math.ceil(l / 2.6); for (let j = 0; j <= n; j++) { const t = j / n; b(lerp(p[0], q[0], t) + c[0] - cx, GY, lerp(p[1], q[1], t) + c[1] - cz, .12, 2.75, .12, '#e5e9e8', 'paint', o); } const r = new T.Mesh(new T.PlaneGeometry(l, 2.3), glass); r.rotation.y = a + Math.PI / 2; r.position.set(X(c[0]), GY + 1.6, c[1]); G.add(r); ruter.push(r); }
    if (i < P.length - 2 || wid === 'ris') { const n = wid === 'ris' && !i ? 1 : 0; for (const t of n ? [.15, .9] : [.12]) { const x = lerp(p[0], q[0], t), z = lerp(p[1], q[1], t); for (const e of [-1, 1]) s.tube([X(x) + (q[1] - p[1]) / l * e * k, 0, z - (q[0] - p[0]) / l * e], [X(x) + (q[1] - p[1]) / l * e * k, GY - .4, z - (q[0] - p[0]) / l * e], .22, st, 'paint', 10); } } }
  for (const [x, z] of [[18.2, -29.4], [18.2, -24.6], [22.8, -29.4], [22.8, -24.6]]) s.tube([X(x), Y - .1, z], [X(x), GY + 3.6, z], .24, st, 'paint', 10); for (const z of [-29.4, -24.6]) for (const y of [2.2, 6.4]) { s.tube([X(18.2), y, z], [X(22.8), y + 4.2, z], .1, st); s.tube([X(22.8), y, z], [X(18.2), y + 4.2, z], .1, st); } for (const x of [18.2, 22.8]) for (const y of [2.2, 6.4]) s.tube([X(x), y, -29.4], [X(x), y + 4.2, -24.6], .1, st); b(20.5, GY + 3.1, GZ, 5.4, .35, 5.6, bl); b(20.5, GY - .5, GZ, 5, .45, 5.2, '#aeb6b6');
  s.sign(5, 1.1, X(17.75), GY + 4.2, GZ, k * -Math.PI / 2, (g, w, h) => { g.fillStyle = '#b01221'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 .72px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FJORD LINE', w / 2, h / 2, w * .9); }); b(18.2, GY + 3.5, GZ, .8, 1.4, 5.2, '#7d0c18');
  if (wid === 'bergen') { b(50.5, 1.4, 17, 7, GY + 2.4, 7, '#e8ebe9'); b(50.5, GY + 3.8, 17, 7.3, .3, 7.3, bl); b(50.5, 1.4, 13.45, 3, 3, .1, '#0b1115', 'glass'); }
  for (const [x, z] of [[17.8, -70], [17.8, 14], [17.8, 60], [38, -50], [38, 40], [30, 118], [-12, 118]]) { s.tube([X(x), Y, z], [X(x), Y + 12, z], .13, '#7b868a', 'metal', 8, .08); const d = x > 25 ? -1 : 1; b(x + d * .7, Y + 11.9, z, 1.6, .14, .5, '#fff3d8', 'lamp'); } s.rail([[X(38.6), Y, -90], [X(38.6), Y, 122], [X(-14), Y, 122], [X(-14), Y, 96]], 1.15, { r: .035, sp: 3, n: 3 });
  G.add(s.mesh(.4, true)); // broen
  const g = new Ship(), BL = HX - 13.9; g.box(X(-BL / 2), -.28, 0, BL, .26, 2.3, '#9aa3a4', 'metal'); g.box(X(-BL / 2 - .1), 2.55, 0, BL + .5, .16, 2.7, bl); for (const z of [-1.1, 1.1]) { g.box(X(-BL / 2), 0, z, BL, .5, .1, '#e5e9e8'); g.box(X(-BL / 2), 1.05, z, BL, .07, .07, '#8f999c', 'metal'); for (let i = 0; i < 4; i++) g.box(X(-.2 - i * (BL - .4) / 3), 0, z, .12, 2.55, .12, '#e5e9e8'); } g.box(X(-BL - .05), -.1, 0, .3, 2.75, 2.9, '#23282c', 'matte', { }); bro = new T.Group(); bro.add(g.mesh(.4, true)); bro.position.set(X(HX), GY, GZ); G.add(bro);
  { const h = bro.children[0]; for (const m of h.children) m.castShadow = true; } WALK = curve([[P[0][0], P[0][1]], ...P.slice(1), [12.6, GZ]]);
  const mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, metalness: .05, clearcoat: .7, clearcoatRoughness: .15 }); imv = LEN.map((l, i) => { const m = new T.InstancedMesh(vehicle(i), mat, 60); m.count = 0; m.setColorAt(0, new T.Color('#fff')); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; land.add(m); return m; });
  crowd = all.map(o => { const m = new T.InstancedMesh(o.geometry.clone(), o.material.clone(), 50); m.count = 0; m.castShadow = true; m.frustumCulled = false; if (o.instanceColor) { const c = new T.Color(); for (let i = 0; i < 50; i++) { o.getColorAt(i % 40, c); m.setColorAt(i, c); } } land.add(m); return m; }); reset(true, wid);
}
