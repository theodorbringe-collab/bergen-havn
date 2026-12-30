// Fergehallen på Laksevåg (Damsgårdsveien 221): basen til Bjørgvin, med kai, flytebrygge, småbåter og verftskranen ved siden av.
import * as T from './three.module.min.js';
import { map, dist } from './world.js';
import * as N from './nav.js';
import { Ship } from './shipkit.js';
import { vehicle } from './ferge.js';

const ROT = [-1109, 1216], PSI = Math.atan2(35, 24.4), LEN = 42, BR = 2.4, TOP = .62; // flytebryggen: innerste punkt, retning ut fra land, mål
const out = (x, z) => N.toWorld(ROT[0], ROT[1], PSI, x, z); // z negativ er utover, x positiv er mot sørøst
export const BERTH = (() => { const [x, z] = out(-4.12, -24); return { x, z, psi: PSI }; })();
const HUS = [-1121, 1233.4], VRI = -Math.atan2(16, 21), hall = (x, z) => { const c = Math.cos(VRI), s = Math.sin(VRI); return [HUS[0] + x * c + z * s, HUS[1] - x * s + z * c]; }; // -z er mot sjøen, +z mot gaten
const near = (x, z, a, b, r) => Math.hypot(x - a, z - b) < r;

// Kjøres før byen bygges: tar bort husene og bryggen som lages på nytt, og regner ut sjøkanten uten flytebryggen.
const denne = () => map; export function prep(map = denne()) {
  const mid = f => { let x = 0, z = 0, n = 0; for (let i = 3; i < f.length; i += 2, n++) { x += f[i] / 10; z += f[i + 1] / 10; } return [x / n, z / n]; }, gone = (x, z) => near(x, z, -1121, 1233.4, 5) || near(x, z, -1135, 1225, 6);
  map.gab = map.gab.filter(b => !gone(b[0] / 10, b[1] / 10)); map.flat = map.flat.filter(f => !gone(...mid(f))); for (const f of map.flat) if (near(...mid(f), -1090, 1246, 9)) f[0] = 3;
  map.pier = map.pier.filter(p => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i] / 10; z += p[i + 1] / 10; } return !near(x / p.length * 2, z / p.length * 2, -1092, 1204, 6); });
  const E = []; for (const [a, n] of map.coast) for (let i = 0; i < n; i++) { const p = a + i, q = a + (i + 1) % n; E.push([map.txz[p * 2] / 4, map.txz[p * 2 + 1] / 4, map.txz[q * 2] / 4, map.txz[q * 2 + 1] / 4]); }
  const W = map.sdf[0]; for (let j = Math.floor((1174 - map.z0) / 5); j <= (1246 - map.z0) / 5; j++) for (let i = Math.floor((-1136 - map.x0) / 5); i <= (-1044 - map.x0) / 5; i++) {
    const x = map.x0 + (i + .5) * 5, z = map.z0 + (j + .5) * 5; let d = 1e9, land = false; for (const [a, b, c, e] of E) { const u = c - a, v = e - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(a + u * t - x, b + v * t - z)); if (b > z !== e > z && x < a + (z - b) / v * u) land = !land; }
    map.D[j * W + i] = land ? -Math.min(40, d) : d; map.sdfRaw[j * W + i] = Math.round(land ? 64 - Math.min(40, d) / 40 * 64 : Math.min(255, 64 + Math.sqrt(d / 400) * 191));
  }
}

const cream = '#e2d8bd', white = '#f2f1ec', gray = '#565c60', red = '#b8202a', dark = '#1b2226';
function quad(s, p, col, m = 'matte') { const a = new T.Vector3(...p[0]), n = new T.Vector3(...p[1]).sub(a).cross(new T.Vector3(...p[2]).sub(a)).normalize(); s.poly(m, p, [n.x, n.y, n.z], col); }
// vindu i en vegg; k = 1 mot gaten, -1 mot sjøen. n er antall ruter
function win(s, x, y, w, h, z, k, n = 3, o = {}) { const f = o.f || gray; s.box(x, y - .06, z + k * .05, w + .16, h + .14, .12, f); s.box(x, y, z + k * .09, w, h, .08, o.c || '#223038', 'glass'); for (let i = 1; i < n; i++) s.box(x - w / 2 + w * i / n, y, z + k * .12, .06, h, .08, f); if (o.v) s.box(x, y + h * .72, z + k * .12, w, .05, .08, f); s.box(x, y - .16, z + k * .13, w + .34, .09, .3, '#d5d2c8', 'matte'); }

function building() {
  const s = new Ship(), W = (x0, x1, y0, y1, z0, z1, c = white) => s.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, 'matte'), cap = (x0, x1, y, z0, z1) => W(x0 - .12, x1 + .12, y, y + .14, z0 - .12, z1 + .12, '#3b4044');
  W(-9.8, 10, -2.5, .25, -5.02, 5.02, '#a7a49b'); W(-3.6, 10, .2, 7.35, -5, 5); cap(-3.6, 10, 7.35, -5, 5); W(-7.3, -3.6, .2, 9.7, -4.4, 5.35); cap(-7.3, -3.6, 9.7, -4.4, 5.35); W(-9.8, -7.3, .2, 4.1, -5, 5); W(-9.8, -7.3, 4.1, 6.5, -5, 2.4); cap(-9.8, -7.3, 6.5, -5, 2.4); W(-9.8, -7.3, 4.05, 4.25, 4.8, 5.1, '#8a5a34');
  // --- mot gaten
  const z = 5, t = 5.35; for (const [x, w] of [[-1.85, 2.1], [3.7, 2.4], [8.05, 2.6]]) win(s, x, 4.6, w, 1.15, z, 1, x < 0 ? 4 : 3, { c: '#46535a' }); win(s, -5.45, 4.6, 1.85, 1.15, t, 1, 3, { c: '#46535a' }); win(s, -8.5, 4.75, 1.5, .85, 2.4, 1, 3);
  win(s, .75, 3.75, .75, 2.15, z, 1, 1); W(.05, 1.45, 3.55, 3.68, 5, 5.55, '#dedbd1'); s.rail([[.1, 3.68, 5.1], [.1, 3.68, 5.5], [1.4, 3.68, 5.5], [1.4, 3.68, 5.1]], .95, { n: 6, r: .016, col: '#22282b', sp: .4 });
  W(-3.6, 10, 3.3, 3.42, 5, 5.12, '#dad7cd'); win(s, -1.9, .75, 2.1, 1.95, z, 1, 2, { c: '#2c383d', v: 1 }); W(.1, 1.4, 0, 3.05, 5, 5.12, red); W(.36, 1.14, .1, 2.3, 5.08, 5.15, '#3a1115'); W(.36, 1.14, 2.42, 2.9, 5.08, 5.15, '#7d1820'); W(-.02, 1.52, -.15, .08, 5, 5.6, '#8d8a82'); s.box(-.45, 1.25, 5.1, .28, .4, .16, red);
  win(s, 4, .55, 3.1, 2.2, z, 1, 3, { c: '#2c383d' }); s.box(3.3, .85, 5.2, 1.4, 1.7, .03, '#d9dfe0'); W(2.3, 5.7, 2.85, 3.2, 5, 5.35, '#8b8f8f'); W(6.1, 9.9, 2.85, 3.2, 5, 5.35, '#8b8f8f'); W(6.25, 9.8, .35, 2.85, 5, 5.1, '#e9ebea'); for (let y = .5; y < 2.8; y += .22) W(6.25, 9.8, y, y + .025, 5.09, 5.12, '#c3c7c6'); W(7.35, 7.5, .2, 2.85, 5.05, 5.16, white);
  W(-6.9, -4.1, .1, 2.75, t, t + .05, '#20282c'); W(-6.95, -4.05, 2.75, 2.9, t, t + .16, '#d5d2c8'); W(-9.6, -7.5, .4, 2.4, 5, 5.06, '#2a353a'); quad(s, [[-9.7, 2.6, 5.95], [-7.4, 2.6, 5.95], [-7.4, 3.25, 5.02], [-9.7, 3.25, 5.02]], '#1d2022'); s.text('FRISØR', 1.5, .26, -8.55, 1.5, 5.09, 0, '#eef0ee');
  const klokke = zz => (zz > 0 ? 1 : -1) * .02; for (const [zz, ry] of [[t, 0], [-4.4, Math.PI]]) { const e = zz > 0 ? 1 : -1; s.text('FERGEHALLEN', 3.1, .5, -5.45, 8.75, zz + klokke(zz), ry, '#2b3033', { fw: 700 }); s.sign(1.05, 1.05, -5.45, 7.75, zz + e * .03, ry, g => { g.translate(.525, .525); const c = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; c(.52, '#454b4e'); c(.45, '#f4f3ee'); c(.36, red); c(.27, '#f4f3ee'); g.strokeStyle = '#23292c'; g.lineWidth = .035; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.beginPath(); g.moveTo(0, -.44); g.lineTo(0, -.38); g.stroke(); g.restore(); } g.lineWidth = .045; g.beginPath(); g.moveTo(.2, -.1); g.lineTo(0, 0); g.lineTo(-.08, -.32); g.stroke(); }); s.text('Alvøen og Laksevåg', 2.5, .3, -5.45, 6.95, zz + klokke(zz), ry, '#2b3033', { fw: 600 }); s.text('Hjelpekorps', 1.8, .3, -5.45, 6.62, zz + klokke(zz), ry, '#2b3033', { fw: 600 }); }
  // --- mot sjøen
  const b = -5; for (const [x, w, n] of [[8.4, 2.1, 3], [5.6, .65, 1], [3.6, .65, 1], [1, 2, 3], [-1.9, 1.9, 3]]) win(s, x, 4.5, w, 1.25, b, -1, n); W(-3.6, 10, 3.35, 3.5, -5.1, -5, '#cfd0cc'); for (const x of [4.35, 3.25, 1.2, .3]) win(s, x, .95, .42, 1.9, b, -1, 1); win(s, 8.2, 1.35, 2.2, 1.5, b, -1, 3); W(5.15, 6.45, .1, 2.75, -5.08, -5, '#7f929c'); W(5.78, 5.82, .1, 2.75, -5.1, -5, '#5f727b'); win(s, -8.5, 4.7, 1.4, 1, b, -1, 2);
  W(-3.15, -.75, .05, 2.75, -5.1, -5, red); for (const x of [-2.55, -1.95, -1.35]) W(x - .02, x + .02, .05, 2.75, -5.13, -5, '#8c161f'); s.ring(-2.5, 1.95, -5.16, .36, .06, '#eeeae2', 'paint'); W(-3.4, -.5, 2.8, 2.95, -5.55, -5, '#c9cac6'); s.box(-1.95, 2.98, -5.3, .7, .12, .24, '#fff1cf', 'lamp'); s.box(5.8, 2.95, -5.15, .5, .12, .22, '#fff1cf', 'lamp'); for (const x of [2.35, 9.85]) s.tube([x, .1, -5.08], [x, 7.3, -5.08], .05, '#a9adab', 'metal');
  s.whip(-5.2, 9.8, 1, 4.5).whip(-3.9, 7.5, 3, 3); s.box(6, 7.4, 0, 1.4, .8, 1.1, '#aeb3b3'); s.box(1.5, 7.4, -1.5, .7, 1.1, .7, '#a35a45');
  // --- det høye nabohuset: lys mur, svart valmtak med kvister
  const X0 = -21.8, X1 = -9.9, Z0 = -12, Z1 = 14.6, H = 9.6, R = 15, i = 4.6; W(X0, X1, -2.5, H, Z0, Z1, cream); W(X0 - .3, X1 + .3, H - .2, H + .1, Z0 - .3, Z1 + .3, '#d8d3c4');
  { const a = X0 - .4, c = X1 + .4, d = Z0 - .4, e = Z1 + .4, y = H + .1, mx = (a + c) / 2, P = [mx, R, d + i], Q = [mx, R, e - i], rf = '#24272a'; quad(s, [[a, y, e], [c, y, e], Q], rf); quad(s, [[c, y, d], [a, y, d], P], rf); quad(s, [[c, y, e], [c, y, d], P, Q], rf); quad(s, [[a, y, d], [a, y, e], Q, P], rf); }
  const side = (x, y, zz, w, h, k) => { s.box(x + k * .05, y - .06, zz, .12, h + .14, w + .16, '#46505a'); s.box(x + k * .09, y, zz, .08, h, w, '#26343d', 'glass'); s.box(x + k * .12, y, zz, .08, h, .06, '#46505a'); s.box(x + k * .12, y + h * .66, zz, .08, .06, w, '#46505a'); };
  for (const y of [.9, 4, 7]) { for (const x of [-19.6, -15.85, -12.1]) { win(s, x, y, 1.7, 1.7, Z0, -1, 2, { v: 1 }); win(s, x, y, 1.5, 1.7, Z1, 1, 2, { v: 1 }); } for (let q = Z0 + 2.4; q < Z1 - 1; q += 3.65) { side(X0, y, q, 1.6, 1.7, -1); if (q < -6 || q > 6.5 || y > 6.9) side(X1, y, q, 1.6, 1.7, 1); } }
  for (const q of [-5, 1.3, 7.6]) for (const k of [-1, 1]) { const x = (X0 + X1) / 2 + k * 4.1; s.box(x, H + .7, q, 2.2, 1.9, 1.7, '#f3f1ea', 'matte'); quad(s, k > 0 ? [[x + 1.3, H + 2.55, q + 1.1], [x + 1.3, H + 2.55, q - 1.1], [x - 1.5, H + 3.2, q - 1.1], [x - 1.5, H + 3.2, q + 1.1]] : [[x - 1.3, H + 2.55, q - 1.1], [x - 1.3, H + 2.55, q + 1.1], [x + 1.5, H + 3.2, q + 1.1], [x + 1.5, H + 3.2, q - 1.1]], '#24272a'); side(x + k * 1.1, H + 1.05, q, .95, 1.2, k); }
  // --- utstyr på kaien
  s.box(3.6, .05, -5.9, 1.3, .9, .9, '#2c3f58', 'matte').box(2, .05, -5.9, 1.1, .8, .8, '#30383c', 'matte'); s.buoy(-.1, .7, -5.5, 0); s.person(-1.2, 0, -7.6, red, .6, { leg: dark }); s.person(-.4, 0, -8.1, red, 3.4, { leg: red }); s.person(2.6, 0, 7.2, red, 2, { leg: dark }); return s;
}

function pontoon() { // bryggeaksen er z, utover er -z
  const s = new Ship(), wood = '#9b8d78'; s.box(0, TOP - .5, -LEN / 2, BR - .2, .36, LEN, '#5c6263', 'matte'); for (let z = 0; z > -LEN + .1; z -= .3) s.box(0, TOP - .1, z - .15, BR, .1, .27, z % .9 > -.35 ? wood : '#8b7e6b', 'wood'); for (const x of [-1, 1]) s.box(x * (BR / 2 - .08), TOP, -LEN / 2, .14, .1, LEN, '#7d6f5b', 'wood');
  for (const z of [-3, -14, -25, -36, -41.5]) s.tube([BR / 2 + .16, -3, z], [BR / 2 + .16, 2.5, z], .13, '#6d6253', 'matte', 9); for (const z of [-12, -22, -32]) { s.box(.85, TOP, z, .24, 1.05, .2, '#e8ebea'); s.box(.85, TOP + 1.05, z, .26, .1, .22, '#fff1cf', 'lamp'); }
  for (const z of [-8, -15.5, -17.5, -21, -27.5, -30.5, -34, -39]) { s.box(-.95, TOP + .02, z, .1, .08, .42, '#aeb4b4', 'metal'); } for (const z of [-19, -22.5, -26, -29]) { s.ball(-BR / 2 - .2, .62, z, .25, '#f3f3ee', 'paint', [.8, 1.15, .9]); s.tube([-BR / 2 - .15, .85, z], [-BR / 2 + .1, TOP + .06, z], .012, '#2c62b8', 'matte', 4); } s.coil(.5, TOP, -19, .26, '#2c62b8'); s.coil(.4, TOP, -28.5, .24); s.buoy(.72, TOP + .75, -22.3, 0);
  // landgang fra kaien
  const a = [0, 1.62, 6.4], b = [0, TOP + .08, -2.6]; for (let i = 0; i < 18; i++) { const t = (i + .5) / 18; s.box(0, a[1] + (b[1] - a[1]) * t - .06, a[2] + (b[2] - a[2]) * t, 1.3, .06, .47, '#9fb0b4', 'grip', { rx: -.11 }); } for (const x of [-.68, .68]) { s.tube([x, a[1] - .06, a[2]], [x, b[1] - .06, b[2]], .06, '#b9c1c2', 'metal'); s.rail([[x, a[1], a[2]], [x, b[1], b[2]]], 1.05, { n: 3, r: .022, col: '#c5cccd', sp: 1.4 }); }
  for (const z of FING) { s.box(BR / 2 + 3.4, TOP - .3, z, 6.8, .22, .7, '#5c6263', 'matte').box(BR / 2 + 3.4, TOP - .08, z, 6.8, .08, .8, wood, 'wood'); s.tube([BR / 2 + 6.6, -3, z + .5], [BR / 2 + 6.6, 1.9, z + .5], .11, '#6d6253', 'matte', 8); } return s;
}
const FING = [-10.2, -17.4, -24.6, -31.8, -39];

function boat(L, B, o) { // enkel småbåt etter mål og farge
  const s = new Ship(), fb = o.fb || .75, y = fb - .18, H = s.hull({ L, B, d: o.d || .4, fb, sheer: o.sheer ?? .35, stern: .86, ts: .2, bow: .5, pw: 2.1, flare: 1.4, full: 2.2, bul: .22, deck: o.deck || '#d9d6cb', inner: '#eceae2', capCol: o.cap || '#dfe3e2', capMat: 'paint', cap: .04, rough: .3, paint(g, q) { g.fillStyle = o.hull; g.fillRect(0, 0, q.TW, q.th); g.fillStyle = o.anti || '#1d2f45'; g.fillRect(0, q.Y(.06), q.TW, q.th); if (o.line) { g.fillStyle = o.line; g.fillRect(0, q.Y(fb * .72), q.TW, q.py * .09); } if (o.name) q.text(o.name, L * .2, fb + .35, .26, '#f4f1e8', '700'); } });
  if (o.sail) { s.house(s.plan(-L * .2, L * .16, B * .55, 1.2), y, y + .62, { col: '#f4f3ee', lip: .02 }); s.tube([0, y, -L * .08], [0, L * 1.35, -L * .08], .075, '#d9dcda', 'metal', 8, .05); s.tube([0, 1.9, -L * .06], [0, 1.95, L * .34], .06, '#d9dcda', 'metal'); s.tube([0, 2.08, -L * .04], [0, 2.1, L * .33], .14, '#28538f', 'matte', 8); for (const [x, z] of [[0, -L / 2], [0, L / 2], [B * .46, 0], [-B * .46, 0]]) s.tube([x, fb, z], [0, L * 1.33, -L * .08], .012, '#c9cdcb', 'metal', 3); }
  else if (o.fish) { s.house(s.plan(L * .02, L * .27, B * .62, .7), y, y + 2.5, { col: white, lip: .1, roof: '#eceae2' }); const w = s.house(s.plan(L * .05, L * .22, B * .56, .6), y + 2.5, y + 4.4, { col: white, lip: .15 }); s.band(w, y + 3.2, y + 4.1, { mull: .8, g: .05 }); s.tube([0, y + 4.4, L * .12], [0, y + 11, L * .12], .1, '#eceae2', 'paint', 8, .05); s.tube([-1.1, y + 8.6, L * .12], [1.1, y + 8.6, L * .12], .04, '#eceae2'); s.tube([0, y, -L * .24], [0, y + 6.5, -L * .24], .09, '#eceae2'); for (const x of [-1, 1]) s.tube([x * B * .42, fb, L * .12], [0, y + 9.5, L * .12], .02, '#c9cdcb', 'metal', 3); s.tube([0, fb + 1, -L * .47], [0, y + 9.5, L * .12], .02, '#c9cdcb', 'metal', 3); s.radar(0, y + 4.6, L * .08, 1.2); s.box(0, y, -L * .12, B * .4, .7, 1.6, '#8d9698', 'matte'); s.edgeRail(H, -L * .47, -L * .05, .75, { n: 3, r: .025 }); }
  else { const c = s.house(s.plan(-L * .22, L * (o.cab || .08), B * .72, .7), y, y + (o.h || 1.25), { col: '#f3f2ed', rf: .45, lip: .05 }); s.band(c, y + (o.h || 1.25) * .52, y + (o.h || 1.25) * .93, { mull: .7, g: .04 }); if (o.tarp) s.box(0, y + .35, L * .24, B * .78, .55, L * .4, o.tarp, 'matte'); else s.box(0, y, L * .2, B * .6, .42, .5, '#e3e0d6').box(0, y, L * .36, B * .6, .42, .5, '#e3e0d6'); s.box(0, fb - .45, L / 2 + .18, .42, 1.15, .4, '#16191b'); }
  return s.mesh(.3);
}

function kran() { // den store gule verftskranen
  const s = new Ship(), g = '#c98f2b', r = '#7a4a24', dk = '#8d6420'; for (const x of [-4.4, 4.4]) for (const z of [-4.4, 4.4]) { s.box(x, 0, z, 1.5, .9, 2.4, '#3a3f41', 'matte'); s.tube([x, .9, z], [x * .42, 23, z * .42], .55, g, 'paint', 8, .4); }
  for (const y of [7, 14.5]) { const k = 4.4 - 2.55 * y / 23; for (const e of [-k, k]) s.box(0, y, e, k * 2, .8, .6, g).box(e, y, 0, .6, .8, k * 2, g); } for (const e of [-1, 1]) { s.tube([-3.6 * e, 7.4, 3.6], [2.9 * e, 14.5, 2.9], .16, dk); s.tube([-3.6 * e, 7.4, -3.6], [2.9 * e, 14.5, -2.9], .16, dk); }
  s.box(0, 22.6, 0, 5.4, .9, 5.4, g); s.lathe(0, 23.5, 0, [[2.2, 0], [2.2, 1.1], [1.7, 1.2], [1.7, 1.6], [0, 1.6]], '#4a4f50', 'paint', 18); s.box(0, 25.1, 2.2, 4.6, 3.6, 7.2, g).box(0, 28.7, 2.2, 4.9, .25, 7.5, dk); s.box(2.2, 25.4, -2.6, 1.6, 2.2, 2, dark, 'glass'); s.box(0, 25.3, 7.1, 4.2, 2.6, 2.6, '#54595a', 'matte');
  const truss = (a, b, w0, w1, n, c) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A).normalize(), S = new T.Vector3(1, 0, 0), U = S.clone().cross(d), P = (t, i) => { const w = (w0 + (w1 - w0) * t) / 2; return A.clone().lerp(B, t).addScaledVector(S, i & 1 ? w : -w).addScaledVector(U, i & 2 ? w : -w).toArray(); }; for (let i = 0; i < n; i++) for (const q of [0, 1, 2, 3]) { s.tube(P(i / n, q), P((i + 1) / n, q), .13, c, 'paint', 5); const o = [1, 3, 0, 2][q]; s.tube(P(i / n, q), P((i + 1) / n, o), .07, c, 'paint', 4); } };
  truss([0, 28.9, 1], [0, 43, 2.4], 3, .9, 5, g); truss([0, 26, -2.4], [0, 57, -22], 2.4, 1, 13, r); for (const x of [-.5, .5]) { s.tube([x, 43, 2.4], [x, 57, -22], .05, '#2a2f31', 'metal', 4); s.tube([x, 43, 2.4], [x * 3, 28.9, 6], .06, '#2a2f31', 'metal', 4); } s.tube([0, 57, -22.4], [0, 17, -22.4], .05, '#2a2f31', 'metal', 4); s.box(0, 15.6, -22.4, .8, 1.5, .6, '#d9a420'); s.light(0, 57.7, -22, '#ff2a1a', .22); return s.mesh(.5);
}

const solid = (x, z, psi, L, B, label) => N.occupied.push({ x, z, psi, L, B, id: 'base', solid: true, label });
export function build(land) {
  const add = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; land.add(m); return m; };
  { const h = add(building().mesh(.25, true), HUS[0], 1.62, HUS[1], VRI); h.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); } add(pontoon().mesh(.4), ROT[0], 0, ROT[1], -PSI); { const [x, z] = out(0, -LEN / 2); solid(x, z, PSI, LEN, BR, 'flytebryggen'); }
  // småbåtene ligger mellom utriggerne, med baugen inn
  const K = [[6.4, 2.4, { hull: '#f3f3ef', tarp: '#2467b0' }], [7, 2.6, { hull: '#f1efe6', h: 1.9, cab: .16, line: '#7a5a34' }], [5.6, 2.2, { hull: '#eef0f0', line: '#23415f' }], [6.6, 2.4, { hull: '#f4f4f1', tarp: '#27465f', line: '#23282b' }], [9.2, 3, { hull: '#f5f5f2', sail: 1, fb: .95, line: '#28538f', d: .5 }]];
  K.forEach(([L, B, o], i) => { const z = FING[i] + (i === 4 ? -2.6 : -3.4), [x, zz] = out(BR / 2 + .7 + L / 2, z), psi = PSI - Math.PI / 2; add(boat(L, B, o), x, 0, zz, -psi); solid(x, zz, psi, L, B, 'en småbåt'); });
  { const psi = Math.atan2(29, -35), n = [.77, -.64], x = -1078 + n[0] * 3.6, z = 1237.5 + n[1] * 3.6; add(boat(17, 5, { hull: '#c21f26', fish: 1, fb: 1.7, sheer: 1.5, d: 1.2, anti: '#5c1a18', deck: '#7d8a88', name: 'LAKSEVÅG' }), x, 0, z, -psi); solid(x, z, psi, 17, 5, 'fiskebåten'); }
  // biler på kaien: hjelpekorpsets bil med røde striper, og noen parkerte
  const paint = c => new T.MeshStandardMaterial({ color: c, vertexColors: true, roughness: .35, metalness: .1 }), car = (t, c, x, z, ry) => { const m = new T.Mesh(vehicle(t), paint(c)); m.castShadow = true; return add(m, x, 1.6, z, ry); };
  { const [x, z] = hall(7.6, -8.2), m = car(1, '#f4f5f4', x, z, VRI + Math.PI / 2), st = new T.MeshStandardMaterial({ color: red, roughness: .5 }); for (const [y, h] of [[.72, .2], [1.0, .07]]) { const q = new T.Mesh(new T.BoxGeometry(1.94, h, 4), st); q.position.y = y; m.add(q); } } { const [x, z] = hall(12.4, -3), [a, b] = hall(12.6, 2.6); car(2, '#eef0ef', x, z, VRI); car(0, '#2c3f58', a, b, VRI); }
  [[-1113.5, 1197, '#8d9499'], [-1116.6, 1199.7, '#1c2024'], [-1119.7, 1202.4, '#d8dcdc']].forEach(([x, z, c], i) => car(i % 2, c, x, z, Math.atan2(-.66, -.75)));
  add(kran(), -1068, 1.5, 1077, 1.05 + Math.PI);
  return dist;
}
// trossene går til flytebryggen når båten ligger på plassen sin
export function tie(me, b) { if (b.L > 20 || map.id || Math.hypot(me.x - BERTH.x, me.z - BERTH.z) > 5 || Math.abs(Math.sin(me.psi - PSI)) > .35) return null; const f = Math.cos(me.psi - PSI) > 0, k = f ? 1 : -1, off = -BR / 2 - .42 - b.B / 2, [x, z] = out(off, -24); return { x, z, psi: f ? PSI : PSI + Math.PI, y: TOP, t: 0, P: [[-.42, -.55], [-.12, -.3], [.12, .3], [.42, .52]].map(([c, q]) => ({ c: [k * (b.B / 2 - .15), c * b.L], q: N.toWorld(x, z, f ? PSI : PSI + Math.PI, k * (b.B / 2 + .68), q * b.L), f: q < 0 })) }; }
