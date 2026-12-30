// Trosser, lyskaster, dekkslys og lanterner. Brukes av alle båtene.
import * as T from './three.module.min.js';
import { U } from './sea.js';
import { dist, night } from './world.js';
import * as N from './nav.js';
import * as BA from './base.js';
import * as KA from './kai.js';

const SEG = 14, V = (x, y, z) => new T.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const on = { sok: false, dekk: false, lan: true, bla: false, sir: false }; export let tie = null;
// plass til lyskaster, sidelys, mastelys og hekklys: [y, z] og halv bredde
const POS = { redning: { s: [4.7, -2.95], w: 2.35, side: [3.82, -1.6], m: [6.6, 1.26], a: [2.45, 7.15] }, klepp: { s: [8.95, -5.4], w: 3.4, side: [8.1, -4.9], m: [11.55, 2], a: [5.7, 20.35] } };
const pos = (b, eye) => POS[b.id] || { s: [eye[0] + 1.1, eye[1] - 1.2], w: Math.min(b.B * .36, 6), side: [eye[0] + .3, eye[1] + .6], m: [eye[0] + 2.4 + b.L * .03, eye[1] + 1.5], a: [Math.min(eye[0], 1.4 + b.L * .035), b.L * .47] };

const rope = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6), new T.MeshStandardMaterial({ color: '#2f9f93', roughness: .9 }), 4 * SEG), pul = new T.InstancedMesh(new T.LatheGeometry([[.3, 0], [.16, .06], [.15, .42], [.25, .48], [.24, .58], [0, .6]].map(p => new T.Vector2(...p)), 12), new T.MeshStandardMaterial({ color: '#1c2022', roughness: .6 }), 4);
rope.count = pul.count = 0; rope.frustumCulled = pul.frustumCulled = false; rope.castShadow = pul.castShadow = true;
const spot = new T.SpotLight('#fff0d2', 0, 600, .1, .55, 1), deck = [0, 1].map(() => new T.PointLight('#ffe2b0', 0, 34, 1.3)), blue = new T.PointLight('#2f6bff', 0, 60, 1.2), root = new T.Group(), aim = V(0, 0, -1);
const cone = new T.Mesh(new T.CylinderGeometry(.12, 15, 150, 28, 1, true).translate(0, -75, 0).rotateX(Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float l;varying vec3 n,v;void main(){l=position.z/150.;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float a;varying float l;varying vec3 n,v;void main(){float e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.94,.8),a*e*e*pow(1.-l,1.6));}' })); cone.frustumCulled = false;
const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.12, 'rgba(255,255,255,.75)'); q.addColorStop(.4, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const glow = c => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: c, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); root.add(s); return s; }, G = { p: glow('#ff3a24'), s: glow('#2dff7c'), m: glow('#fff4dc'), a: glow('#fff4dc'), k: glow('#fff3d6'), d1: glow('#ffe2b0'), d2: glow('#ffe2b0'), b0: glow('#2f6bff'), b1: glow('#2f6bff'), w0: glow('#cfe0ff'), w1: glow('#cfe0ff') };
export function init(scene) { root.add(spot, spot.target, ...deck, blue, cone, rope, pul); scene.add(root); }

// ---------- fortøyning ----------
const deckY = b => b.id === 'klepp' ? 3.3 : b.L > 50 ? 5 : b.L > 25 ? 2.6 : b.L > 12 ? 1.35 : .95;
export function slip() { tie = null; rope.count = pul.count = 0; }
export function moor(me, b, quayY) { const own = BA.tie(me, b); if (own) { tie = own; return true; }
  // finner kaien på den siden som ligger nærmest, og et feste for fire trosser
  const reach = b.L > 50 ? 17 : 9; let best = null; for (const k of [-1, 1]) { const w = (x, z) => N.toWorld(me.x, me.z, me.psi, k * x, z), P = []; for (const [c, q] of [[-.42, -.5], [-.12, -.3], [.12, .3], [.42, .5]]) { let hit = null; for (const f of [1, .8, .6, .4]) { for (let x = b.B / 2 + .2; x < b.B / 2 + reach + 2 && !hit; x += .3) if (dist(...w(x, q * f * b.L)) < -.8) hit = w(x, q * f * b.L); if (hit) break; } if (hit) P.push({ c: [k * (b.B / 2 - .15), c * b.L], q: hit, f: q < 0 }); }
    if (!P.some(p => p.f) || !P.some(p => !p.f)) continue; const gap = Math.min(...[-.4, -.2, 0, .2, .4].map(z => dist(...w(b.B / 2, z * b.L)))); if (gap < reach && (!best || gap < best.gap)) best = { P, gap, k, w }; }
  if (!best) return false; const m = Math.max(0, best.gap - 1), [x, z] = m ? N.toWorld(me.x, me.z, me.psi, best.k * m, 0) : [me.x, me.z]; tie = { x, z, psi: me.psi, P: best.P, t: 0, y: quayY };
  if (b.id === 'klepp') for (const q in KA.at) { const a = KA.at[q]; if (Math.hypot(a.x - me.x, a.z - me.z) < 9) Object.assign(tie, { x: a.x, z: a.z, psi: Math.cos(me.psi - a.psi) < 0 ? wrap(a.psi + Math.PI) : a.psi }); } return true;
}
export function hold(me, dt) { // trossene strammes og haler båten inn til kaien
  if (!tie) return; tie.t += dt; if (tie.t < 2.6) return; const k = 1 - Math.exp(-dt * 2), v = cl(tie.t - 2.6) * .45, dx = (tie.x - me.x) * .6, dz = (tie.z - me.z) * .6, l = Math.max(1, Math.hypot(dx, dz) / v); me.vx += (dx / l - me.vx) * k; me.vz += (dz / l - me.vz) * k; me.r += (cl(wrap(tie.psi - me.psi) * .6, -.04, .04) - me.r) * k;
}
const A = V(), B = V(), C = V(), Q = new T.Quaternion(), M = new T.Matrix4(), UP = V(0, 1, 0), D = V();
function ropes(mesh, b) {
  if (!tie) return; let n = 0; tie.P.forEach((p, i) => { const s = cl((tie.t - i * .35) / 1.1); A.set(p.c[0], deckY(b), p.c[1]).applyMatrix4(mesh.matrixWorld); B.set(p.q[0], tie.y + .4, p.q[1]).lerp(A, 1 - s); if (s < 1) B.y += Math.sin(s * Math.PI) * 2.2; const len = A.distanceTo(B), sag = Math.max(.05, .16 - cl((tie.t - 2.6) / 4) * .11) * len; let pr = A.clone(); if (s <= 0) return;
    for (let j = 1; j <= SEG; j++) { const t = j / SEG; C.lerpVectors(A, B, t); C.y -= sag * 4 * t * (1 - t); D.subVectors(C, pr); const l = D.length() || .01; Q.setFromUnitVectors(UP, D.divideScalar(l)); M.compose(pr.clone().lerp(C, .5), Q, V(b.L > 50 ? .06 : .035, l * 1.03, b.L > 50 ? .06 : .035)); rope.setMatrixAt(n++, M); pr = C.clone(); } });
  rope.count = n; rope.instanceMatrix.needsUpdate = true; tie.P.forEach((p, i) => { M.makeTranslation(p.q[0], tie.y, p.q[1]); pul.setMatrixAt(i, M); }); pul.count = tie.P.length; pul.instanceMatrix.needsUpdate = true;
}

// ---------- lys ----------
export function update({ mesh, me, b, eye, yaw, pitch, cam, show, inne }) { // lyskasteren peker dit kameraet ser
  root.visible = show; mesh.updateMatrixWorld(); ropes(mesh, b); const p = pos(b, eye), n = night.value, put = (s, x, y, z, r, v) => { s.visible = v; if (!v) return; s.position.set(x, y, z).applyMatrix4(mesh.matrixWorld); const d = s.position.distanceTo(cam.position); s.scale.setScalar(r * (.5 + d * .012) * (.45 + n * .55)); };
  put(G.p, -p.w - .15, ...p.side, 1.5, on.lan); put(G.s, p.w + .15, ...p.side, 1.5, on.lan); put(G.m, 0, ...p.m, 1.7, on.lan); put(G.a, 0, ...p.a, 1.3, on.lan); put(G.k, 0, p.s[0], p.s[1] - .2, 3.2, on.sok && !inne);
  const bl = on.bla && b.id === 'redning', f = performance.now() % 760, hit = i => bl && [0, 130].some(o => { const q = f - i * 380 - o; return q >= 0 && q < 75; }) ? 1 : 0, h = [hit(0), hit(1)]; // to blink babord, så to styrbord
  for (const i of [0, 1]) { const x = i ? 1.7 : -1.7; put(G['b' + i], x, 4.3, -.1, 7, !!h[i] && !inne); put(G['w' + i], x, 4.3, -.1, 1.6, !!h[i] && !inne); } blue.position.set(f < 380 ? -2.3 : 2.3, 5.2, -.6).applyMatrix4(mesh.matrixWorld); const gl = bl && f % 380 < 205; blue.intensity = gl ? 50 : 0; U.uBl.value.set(blue.position.x, blue.position.y, blue.position.z, gl ? .2 + n * .4 : 0); // skjæret holder jevnt gjennom dobbeltblinket, så skjermen ikke flimrer
  A.set(0, p.s[0], p.s[1]).applyMatrix4(mesh.matrixWorld); const a = me.psi + yaw, e = -Math.atan2(p.s[0], 95 + b.L) + pitch; aim.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); spot.position.copy(A); spot.target.position.copy(A).addScaledVector(aim, 50); spot.intensity = on.sok ? 420 : 0; cone.visible = on.sok && !inne; cone.position.copy(A); cone.quaternion.setFromUnitVectors(D.set(0, 0, -1), aim); cone.material.uniforms.a.value = .05 + n * .22;
  U.uLp.value.set(A.x, A.y, A.z, on.sok ? 1 : 0); U.uLd.value.set(aim.x, aim.y, aim.z, Math.cos(.115));
  deck.forEach((l, i) => { const z = i ? b.L * .36 : -b.L * .3, y = deckY(b) + (b.L > 50 ? 7 : 4.2); l.position.set(0, y, z).applyMatrix4(mesh.matrixWorld); l.intensity = on.dekk ? 26 : 0; }); put(G.d1, 0, p.s[0] - .5, p.s[1] - .1, 1.8, on.dekk); put(G.d2, 0, p.a[0] + .6, p.a[1] - 1.6, 1.5, on.dekk);
}
