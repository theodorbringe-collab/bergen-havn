// Kaier, fortøyning og ruteplanlegging.
import { map, dist, grad } from './world.js';

export const QUAYS = {}, BERGEN = {
  bradbenken: ['Bradbenken', 143, 45], nykirken: ['Nykirkekaien', -171, 134], strandkaien: ['Strandkaien', 215, 357], torget: ['Fisketorget', 390, 318],
  nostet: ['Nøstet', -270, 672], hurtigruten: ['Hurtigruteterminalen', -390, 690], skolten: ['Skolten', -200, -270], sandviken: ['Sandviken', 176, -1047], gamle: ['Gamle Bergen', -347, -2006],
  akvariet: ['Akvariet', -780, -260], verftet: ['Verftet', -507, 390], laksevag: ['Laksevåg', -760, 1310], mohlen: ['Møhlenpris', 90, 1690], base: ['Fergehallen', -1088, 1200], kleppesto: ['Kleppestø', -5007, -914], florvag: ['Florvåg', -4080, -2920]
};
export const occupied = []; // {x,z,psi,L,B,id}

export const hullPts = (L, B) => { const h = L / 2, b = B / 2; return [[0, -h], [-b * .55, -h * .8], [b * .55, -h * .8], [-b, -h * .45], [b, -h * .45], [-b, 0], [b, 0], [-b, h * .5], [b, h * .5], [-b * .85, h], [b * .85, h]]; };
export const toWorld = (x, z, psi, px, pz) => { const c = Math.cos(psi), s = Math.sin(psi); return [x + c * px - s * pz, z + s * px + c * pz]; };
export function capsule(o, x, z) { // avstand fra punkt til skipsside, og normal ut
  const h = Math.max(0, o.L / 2 - o.B / 2), fx = Math.sin(o.psi), fz = -Math.cos(o.psi), t = Math.max(-h, Math.min(h, (x - o.x) * fx + (z - o.z) * fz)), dx = x - o.x - fx * t, dz = z - o.z - fz * t, l = Math.hypot(dx, dz) || 1e-3;
  return [l - o.B / 2, dx / l, dz / l];
}
let cache = {};
export function reset(q) { cache = {}; CD = null; run = 0; occupied.length = 0; for (const k in QUAYS) delete QUAYS[k]; Object.assign(QUAYS, q); }
export const fixed = {}; // faste båtplasser: { kai: {x,z,psi} }
export function berth(key, L, B, self) {
  if (fixed[key]) return { ...fixed[key], L, B };
  const id = key + L; if (cache[id]) return cache[id];
  const [, qx, qz] = QUAYS[key]; return cache[id] = moor(qx, qz, L, B, self);
}
export function moor(qx, qz, L, B, self) {
  const pts = hullPts(L, B + .8), R = 45 + L * .62, st = L > 50 ? 7 : 3; let best = null, bc = 1e9;
  for (let dx = -R; dx <= R; dx += st) for (let dz = -R; dz <= R; dz += st) {
    const x = qx + dx, z = qz + dz; if (dist(x, z) < B / 2) continue;
    for (let k = 0; k < 18; k++) {
      const psi = k * Math.PI / 18, fx = Math.sin(psi), fz = -Math.cos(psi), t = Math.max(-L / 2, Math.min(L / 2, -dx * fx - dz * fz)), dq = Math.hypot(-dx - fx * t, -dz - fz * t); if (dq * 1.1 > bc) continue;
      let ok = true; for (const p of pts) { const w = toWorld(x, z, psi, p[0], p[1]); if (dist(w[0], w[1]) < .9) { ok = false; break; } } if (!ok) continue;
      let sl = 0, sr = 0; for (let i = -2; i <= 2; i++) { let w = toWorld(x, z, psi, -B / 2, i * L * .19); sl += Math.min(60, dist(w[0], w[1])); w = toWorld(x, z, psi, B / 2, i * L * .19); sr += Math.min(60, dist(w[0], w[1])); }
      const c = dq * 1.1 + Math.min(sl, sr) / 5 * 1.6 + Math.max(0, Math.min(45, 12 + B * 2.5) - Math.max(sl, sr) / 5) * 1.2; if (c >= bc) continue;
      for (const o of occupied) { if (o.id === self && self) continue; if (Math.hypot(o.x - x, o.z - z) > (o.L + L) / 2 + 12) continue; for (let i = -4; i <= 4 && ok; i++) if (capsule(o, x + fx * i * L / 8, z + fz * i * L / 8)[0] < B / 2 + 2.5) ok = false; for (let i = -4; i <= 4 && ok; i++) if (capsule({ x, z, psi, L, B }, o.x + Math.sin(o.psi) * i * o.L / 8, o.z - Math.cos(o.psi) * i * o.L / 8)[0] < o.B / 2 + 2.5) ok = false; }
      if (ok) { bc = c; best = { x, z, psi, L, B }; }
    }
  }
  if (!best) { const [x, z] = openSpot(qx, qz, L * .6); best = { x, z, psi: 0, L, B }; }
  const ah = p => { let s = 0; for (let i = 1; i < 7; i++) s += Math.min(80, dist(best.x + Math.sin(p) * (L / 2 + i * 22), best.z - Math.cos(p) * (L / 2 + i * 22))); return s; };
  if (ah(best.psi + Math.PI) > ah(best.psi)) best.psi += Math.PI;
  return best;
}
export function openSpot(x, z, need) { for (let r = 0; r < 2500; r += 12) { const n = Math.max(1, Math.ceil(r / 10)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, X = x + r * Math.cos(a), Z = z + r * Math.sin(a); if (X > map.x0 + 60 && X < map.x1 - 60 && Z > map.z0 + 60 && Z < map.z1 - 60 && dist(X, Z) >= need) return [X, Z]; } } return [x, z]; }

// ---------- A* i 20-metersruter ----------
const S = 20; let NX, NZ, CD, gS, from, mark, run = 0;
function init() { NX = Math.floor((map.x1 - map.x0) / S); NZ = Math.floor((map.z1 - map.z0) / S); CD = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) CD[j * NX + i] = dist(map.x0 + (i + .5) * S, map.z0 + (j + .5) * S); gS = new Float32Array(NX * NZ); from = new Int32Array(NX * NZ); mark = new Int32Array(NX * NZ); }
const near = (x, z, c) => { let i = Math.floor((x - map.x0) / S), j = Math.floor((z - map.z0) / S), b = -1, bd = 1e9; for (let r = 0; r < 9 && b < 0; r++) for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const k = J * NX + I, d = p * p + q * q; if (CD[k] > c && d < bd) { bd = d; b = k; } } return b; };
export function route(x0, z0, x1, z1, clear = 9) {
  if (!CD) init(); const a = near(x0, z0, clear), g = near(x1, z1, clear); if (a < 0 || g < 0) return clear > 4 ? route(x0, z0, x1, z1, clear * .5) : [[x0, z0], [x1, z1]];
  run++; const hx = g % NX, hz = g / NX | 0, H = k => Math.hypot(k % NX - hx, (k / NX | 0) - hz), heap = [[H(a), a]]; gS[a] = 0; from[a] = -1; mark[a] = run; const closed = new Uint8Array(NX * NZ); let found = false;
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= n[0]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
  while (heap.length) { const k = pop()[1]; if (k === g) { found = true; break; } if (closed[k]) continue; closed[k] = 1; const i = k % NX, j = k / NX | 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if (!p && !q) continue; const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const n = J * NX + I; if (CD[n] <= clear || closed[n]) continue; const c = gS[k] + (p && q ? 1.414 : 1) * (1 + 28 / Math.max(6, CD[n] - clear + 4)); if (mark[n] !== run || c < gS[n]) { gS[n] = c; from[n] = k; mark[n] = run; push([c + H(n), n]); } } }
  if (!found) return clear > 4 ? route(x0, z0, x1, z1, clear * .5) : [[x0, z0], [x1, z1]];
  const raw = []; for (let k = g; k >= 0; k = from[k]) raw.push([map.x0 + (k % NX + .5) * S, map.z0 + ((k / NX | 0) + .5) * S]); raw.reverse(); raw[0] = [x0, z0]; raw.push([x1, z1]);
  const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 22); while (j > i + 1 && !clearLine(raw[i], raw[j], clear + 6)) j--; out.push(raw[j]); i = j; }
  const fine = []; for (let k = 0; k < out.length - 1; k++) { const [p, q] = [out[k], out[k + 1]], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 14)); for (let m = 0; m < n; m++) fine.push([p[0] + (q[0] - p[0]) * m / n, p[1] + (q[1] - p[1]) * m / n]); } fine.push(out.at(-1));
  for (let it = 0; it < 6; it++) for (let k = 1; k < fine.length - 1; k++) { const X = (fine[k - 1][0] + fine[k + 1][0]) / 2, Z = (fine[k - 1][1] + fine[k + 1][1]) / 2; if (dist(X, Z) > clear * .8) fine[k] = [X, Z]; }
  return fine;
}
export function clearLine(a, b, c) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 12); for (let i = 1; i < n; i++) if (dist(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < c) return false; return true; }
export const length = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
