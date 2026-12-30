// Puddefjordsbroen etter foto: fire betongbuer over fjorden, søyler, seks felt, gangvei på hver side og trafikk.
import * as T from './three.module.min.js';
import { map, night } from './world.js';
import { vehicle } from './ferge.js';

const PTS = [[78.9, 1424.9], [-35.8, 1587.7], [-148.3, 1748.2], [-182.5, 1826.2]], lerp = (a, b, t) => a + (b - a) * t;
const S = []; { const c = new T.CatmullRomCurve3(PTS.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = 240, P = c.getSpacedPoints(n); for (const p of P) S.push([p.x, p.z]); }
export const LEN = S.reduce((s, p, i) => i ? s + Math.hypot(p[0] - S[i - 1][0], p[1] - S[i - 1][1]) : 0, 0); const STEP = LEN / (S.length - 1);
export const along = s => { const u = Math.min(S.length - 1.001, Math.max(0, s / STEP)), i = Math.floor(u), a = S[i], b = S[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 2)], m = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: lerp(a[0], b[0], u - i), z: lerp(a[1], b[1], u - i), tx: (q[0] - p[0]) / m, tz: (q[1] - p[1]) / m, l }; };
export const height = s => { const t = Math.min(1, Math.max(0, s / LEN)); return lerp(13, 20.6, t) + 13 * Math.sin(Math.PI * t); }; // kjørebanen
export const WALK = 12.1, EDGE = 13.4; // midt på gangveien, og ytterkant
const at = (s, o, y) => { const p = along(s); return [p.x - p.tz * o, y, p.z + p.tx * o]; };
const FOT = [212, 348], MID = 280, RIB = [-10.2, -3.9, 3.9, 10.2]; // bueføttene står ved kaikantene

function mesher() { // flater med farge og uv i meter
  const P = [], N = [], C = [], U = [], c = new T.Color(), A = new T.Vector3(), B = new T.Vector3(); const quad = (a, b, d, e, col, u = null) => { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); const lu = A.length(), lv = B.length(); A.cross(B).normalize(); c.set(col); const V = [a, b, d, a, d, e], W = u || [[0, 0], [lu, 0], [lu, lv], [0, lv]], w = [W[0], W[1], W[2], W[0], W[2], W[3]]; V.forEach((v, i) => { P.push(...v); N.push(A.x, A.y, A.z); C.push(c.r, c.g, c.b); U.push(...w[i]); }); };
  // stang mellom to snitt langs broen: [s, o0, o1, y0, y1]
  const beam = (a, b, col, ends) => { const v = q => [at(q[0], q[1], q[3]), at(q[0], q[2], q[3]), at(q[0], q[2], q[4]), at(q[0], q[1], q[4])], p = v(a), q = v(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(p[i], q[i], q[j], p[j], col); } if (ends) { quad(p[0], p[1], p[2], p[3], col); quad(q[3], q[2], q[1], q[0], col); } };
  const box = (s, o, w, d, y0, y1, col) => beam([s - w / 2, o - d / 2, o + d / 2, y0, y1], [s + w / 2, o - d / 2, o + d / 2, y0, y1], col, true);
  return { quad, beam, box, geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; } };
}
const canvas = (w, h, f, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; return t; };
const concrete = () => canvas(256, 256, (g, w, h) => { g.fillStyle = '#e4e2dd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '40,38,34' : '255,255,250'},${Math.random() * .07})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3); } g.strokeStyle = 'rgba(60,56,50,.16)'; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(w, y + .5); g.stroke(); } for (let i = 0; i < 14; i++) { const x = Math.random() * w, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(50,46,40,.16)'); q.addColorStop(1, 'rgba(50,46,40,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + Math.random() * 9, h * (.3 + Math.random() * .7)); } }, 1 / 8, 1 / 8);
const asphalt = () => canvas(1024, 512, (g, w, h) => { // u på tvers -10.9 til 10.9 m, v 12 m langs
  g.fillStyle = '#7d7c79'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 250},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); } const X = o => (o + 10.9) / 21.8 * w; for (const k of [-1, 1]) for (let j = 0; j < 3; j++) for (const d of [-.8, .8]) { g.fillStyle = 'rgba(30,30,32,.13)'; g.fillRect(X(k * (2.2 + j * 3.4) + d) - 16, 0, 32, h); }
  g.fillStyle = '#efeee8'; for (const k of [-1, 1]) { for (const o of [3.9, 7.3]) g.fillRect(X(k * o) - 3.5, 0, 7, h * .32); g.fillRect(X(k * 10.6) - 3.5, 0, 7, h); g.fillRect(X(k * .75) - 3.5, 0, 7, h); } }, 1, 1);
const fence = lat => canvas(128, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = g.fillStyle = lat ? '#6d6458' : '#1d2a2a'; g.lineWidth = lat ? 5 : 3; if (lat) for (let x = -64; x < 192; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, 0); g.moveTo(x + 32, h); g.lineTo(x, 0); g.stroke(); } else for (let x = 4; x < w; x += 8) g.fillRect(x, 0, 2.6, h); g.fillRect(0, 0, w, 6); g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 6, h); }, 1, 1);

let group = null, cars = [], imv = [], lights = null, glow = null, lampM = null; export let stopp = false; export const setStopp = v => { stopp = v; };
function ground(x, z) { let b = 1e9, h = 1.5; for (const g of near) { const d = (g[0] - x) ** 2 + (g[1] - z) ** 2; if (d < b) { b = d; h = g[2]; } } return h; } let near = [];
export function build(land) {
  group = new T.Group(); land.add(group); near = []; for (let i = 0; i < map.nTV; i++) { const x = map.txz[i * 2] / 4, z = map.txz[i * 2 + 1] / 4; if (x > -330 && x < 190 && z > 1340 && z < 1900) near.push([x, z, map.ty[i] / 20]); }
  const m = mesher(), road = mesher(), dark = mesher(), K = '#8f8a7f', K2 = '#827d72', DS = 4;
  // --- dekke
  for (let s = 0; s < LEN - .01; s += DS) { const e = Math.min(LEN, s + DS), a = height(s), b = height(e), sec = (o0, o1, lo, hi, col) => m.beam([s, o0, o1, a + lo, a + hi], [e, o0, o1, b + lo, b + hi], col);
    sec(-11, 11, -.75, -.03, K2); for (const k of [-1, 1]) { const q = (x, y) => k < 0 ? [-y, -x] : [x, y]; sec(...q(11, EDGE - .35), -.5, .17, K); sec(...q(EDGE - .35, EDGE), -.95, .42, '#9c978b'); sec(...q(10.9, 11.15), -.2, .55, K); } for (const o of RIB) sec(o - .7, o + .7, -1.7, -.7, K2); sec(-.32, .32, -.1, .16, K);
    const v = s / 12, w = e / 12; road.quad(at(s, -10.9, a), at(s, 10.9, a), at(e, 10.9, b), at(e, -10.9, b), '#ffffff', [[0, v], [1, v], [1, w], [0, w]]); }
  // --- buer, slanke i toppen og tykke ved føttene
  const crown = height(MID) - 2.7, foot = -1.6, half = (FOT[1] - FOT[0]) / 2, arc = s => { const u = (s - MID) / half; return crown - (crown - foot) * u * u; }, thick = s => 1 + 1.35 * ((s - MID) / half) ** 2, n = 40;
  for (const o of RIB) for (let i = 0; i < n; i++) { const a = lerp(FOT[0], FOT[1], i / n), b = lerp(FOT[0], FOT[1], (i + 1) / n), sl = Math.sqrt(1 + (2 * (crown - foot) * ((a + b) / 2 - MID) / half ** 2) ** 2), q = s => [s, o - 1.45, o + 1.45, arc(s) - thick(s) * sl * .6, arc(s) + thick(s) * sl * .4]; m.beam(q(a), q(b), '#857f74'); }
  const top = s => arc(s) + thick(s) * .4; for (let i = 0; i < 9; i++) { const s = lerp(FOT[0] + 8, FOT[1] - 8, i / 8); m.beam([s - .35, -9, 9, arc(s) - .8, arc(s) + .5], [s + .35, -9, 9, arc(s) - .8, arc(s) + .5], K2, true); }
  const cap = s => m.beam([s - .55, -12, 12, height(s) - 2.3, height(s) - 1.6], [s + .55, -12, 12, height(s) - 2.3, height(s) - 1.6], K2, true);
  for (let s = MID - 13 * 4; s <= MID + 13 * 4 + 1; s += 13) { const h = height(s) - 2; if (h - top(s) < 1) continue; for (const o of RIB) m.box(s, o, .9, 1.5, top(s) - .8, h, K); cap(s); }
  for (const s of FOT) { for (const k of [-1, 1]) m.box(s, k * 7.05, 3, 9.6, -5, height(s) - 1.6, K); m.box(s, 0, 7, 28, -5, 1.9, '#6f6a60'); }
  // --- viadukt på land
  for (let k = 0; k < 2; k++) for (let s = k ? FOT[1] + 14 : FOT[0] - 14; s > 6 && s < LEN - 6; s += k ? 14 : -14) { const p = along(s), g = ground(p.x, p.z), h = height(s) - 1.9; if (h - g < 1.2) continue; for (const o of RIB) { const q = at(s, o, 0); m.box(s, o, .95, .95, ground(q[0], q[2]) - 3, h, K); } cap(s); }
  for (const [s, d] of [[0, 1], [LEN, -1]]) m.box(s + d * 1.2, 0, 2.4, 27, -2, height(s) - .8, K2);
  // --- tunnelportal i sør
  { const s = LEN - 1, h = height(LEN); m.beam([s, -14, 14, h + 5.4, h + 7.4], [LEN - .02, -14, 14, h + 5.4, h + 7.4], K, true); for (const o of [-13, 0, 13]) m.box(s, o, 2, 2, h - 2, h + 6, K); dark.beam([LEN - .6, -12, 12, h, h + 5.6], [LEN - .5, -12, 12, h, h + 5.6], '#08090a', true); }
  // --- rekkverk, master og skiltportaler
  const F = [[], []], strip = (o, y0, y1, k, l) => { for (let s = 0; s < LEN - .01; s += DS) { const e = Math.min(LEN, s + DS), a = height(s), b = height(e); F[k].push([at(s, o, a + y0), at(e, o, b + y0), at(e, o, b + y1), at(s, o, a + y1), s / l, e / l]); } };
  for (const k of [-1, 1]) { strip(k * (EDGE - .17), .42, 1.75, 0, 2); for (let s = 0; s < LEN - 1; s += DS) dark.beam([s, k * (EDGE - .17) - .04, k * (EDGE - .17) + .04, height(s) + 1.72, height(s) + 1.82], [s + DS, k * (EDGE - .17) - .04, k * (EDGE - .17) + .04, height(s + DS) + 1.72, height(s + DS) + 1.82], '#1b2727'); } strip(0, .16, .95, 1, 2);
  for (let s = 0; s < LEN; s += 4) for (const k of [-1, 1]) dark.box(s, k * (EDGE - .17), .09, .09, height(s) + .4, height(s) + 1.8, '#1b2727');
  const lampP = []; for (let s = 14, i = 0; s < LEN - 8; s += 27, i++) for (const k of i % 2 ? [-1] : [1]) { const y = height(s), o = k * 11.35; dark.box(s, o, .15, .15, y, y + 9, '#5b6264'); dark.box(s, o - k * 1.1, .1, 2.3, y + 8.95, y + 9.05, '#5b6264'); dark.box(s, o - k * 2.4, .28, .8, y + 8.86, y + 9, '#3c4244'); lampP.push(at(s, o - k * 2.4, y + 8.8)); }
  for (const [s, dir] of [[96, 1], [206, -1], [378, 1], [440, -1]]) { const y = height(s); for (const o of [-11.3, 0, 11.3]) dark.box(s, o, .28, .28, y, y + 6.6, '#23292b'); dark.box(s, 0, .3, 22.8, y + 6.4, y + 6.8, '#23292b'); for (let j = 0; j < 3; j++) { dark.box(s + dir * .3, dir * -(2.3 + j * 3.3), .12, 2.6, y + 6, y + 7.6, '#e9ab18'); dark.box(s - dir * .3, dir * (2.3 + j * 3.3), .14, 1.3, y + 6, y + 7.2, '#111516'); } }
  const add = (g, mat, sh = true) => { const q = new T.Mesh(g, mat); q.castShadow = q.receiveShadow = sh; group.add(q); return q; };
  add(m.geo(), new T.MeshStandardMaterial({ vertexColors: true, map: concrete(), roughness: .92, side: T.DoubleSide })); const rm = add(road.geo(), new T.MeshStandardMaterial({ map: asphalt(), roughness: .85, side: T.DoubleSide })); rm.castShadow = false; add(dark.geo(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: T.DoubleSide }));
  F.forEach((L, k) => { const q = mesher(); for (const [a, b, c, d, u, v] of L) q.quad(a, b, c, d, '#ffffff', [[u, 0], [v, 0], [v, 1], [u, 1]]); const f = add(q.geo(), new T.MeshStandardMaterial({ map: fence(k), transparent: true, depthWrite: false, roughness: .7, side: T.DoubleSide }), false); f.renderOrder = 1; });
  // --- lys om natten
  const gt = canvas(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.2, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, 1, 1), pts = (pos, col, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const p = new T.Points(g, new T.PointsMaterial({ map: gt, size, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); p.frustumCulled = false; group.add(p); return p; };
  glow = pts(lampP.flat(), lampP.flatMap(() => [1, .78, .48]), 5);
  // --- trafikk: tre felt hver vei, høyrekjøring
  cars = []; const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .1 }), COL = ['#1c2024', '#e6e8e8', '#8d9499', '#2c3f58', '#7c1f22', '#4d5357', '#d8dcdc'], cnt = [0, 0, 0, 0, 0], LL = [4.7, 4.6, 5.6, 10.4, 12.2];
  for (const d of [-1, 1]) for (let j = 0; j < 3; j++) { let q = Math.random() * 20; while (q < LEN) { const r = Math.random(), t = r < .5 ? 0 : r < .82 ? 1 : r < .93 ? 2 : j === 2 && r > .965 ? 4 : r < .965 ? 3 : 0; cars.push({ d, j, t, i: cnt[t]++, q, v: 0, l: LL[t], o: d * (2.2 + j * 3.4), v0: 13.5 + (2 - j) * 1.6 + Math.random() * 1.5 }); q += 16 + Math.random() * 38; } }
  const col = new T.Color(); imv = LL.map((_, t) => { const x = new T.InstancedMesh(vehicle(t), mat, Math.max(1, cnt[t])); x.count = cnt[t]; x.frustumCulled = false; x.castShadow = true; group.add(x); return x; }); for (const c of cars) imv[c.t].setColorAt(c.i, col.set(c.t === 4 ? '#c4231d' : c.t === 3 ? '#e8e8e4' : COL[Math.floor(Math.random() * COL.length)]));
  lights = pts(new Array(cars.length * 6).fill(0), cars.flatMap(() => [1, .95, .8, .9, .08, .05]), 2.2); tick(0, true);
}
export function clear() { group = null; cars = []; imv = []; stopp = false; }
const D = new T.Object3D(), LINE = 74; // når politiet stenger, stopper bilene før denne linjen, og broen tømmes
export function tick(dt, first) {
  if (!group) return; const n = night.value; glow.visible = lights.visible = n > .15; glow.material.opacity = lights.material.opacity = Math.min(1, n * 1.2); const by = {}; for (const c of cars) (by[c.d * 10 + c.j * c.d] ||= []).push(c); const p = lights.geometry.attributes.position;
  for (const k in by) { const L = by[k].sort((a, b) => b.q - a.q); L.forEach((c, i) => { const f = L[i - 1], end = L.at(-1); let gap = f ? f.q - f.l / 2 - c.q - c.l / 2 : 1e3; if (stopp && c.q < LINE) gap = Math.min(gap, LINE - c.q - c.l / 2); const want = Math.min(c.v0, Math.max(0, (gap - 3) * .55)); c.v += Math.max(-7 * dt, Math.min(2.4 * dt, want - c.v)); if (first) c.v = want; c.q += c.v * dt; if (c.q > LEN - 2) { c.q = Math.min(0, end.q - end.l / 2 - c.l / 2 - 8) - Math.random() * 12; c.v = Math.min(c.v, 10); } }); }
  cars.forEach((c, i) => { const s = c.d > 0 ? c.q : LEN - c.q, on = s > 2 && s < LEN - 2, a = at(s, c.o, height(s)), b = at(s - c.d, c.o, height(s - c.d)); D.position.set(...a); D.lookAt(...b); D.scale.setScalar(on ? 1 : 0); D.updateMatrix(); imv[c.t].setMatrixAt(c.i, D.matrix); const e = c.l / 2 + .1, h = c.t > 2 ? 1 : .7, F = on ? at(s + c.d * e, c.o, height(s + c.d * e) + h) : [0, -99, 0], R = on ? at(s - c.d * e, c.o, height(s - c.d * e) + h) : [0, -99, 0]; p.setXYZ(i * 2, ...F); p.setXYZ(i * 2 + 1, ...R); });
  for (const m of imv) m.instanceMatrix.needsUpdate = true; p.needsUpdate = true;
}
export const _cars = () => cars;
