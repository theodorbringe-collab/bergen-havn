// Flere spillere på samme lenke. Hver spiller sender hvor båten er, og de andre tegner den.
// Posisjonen sendes i lengde og bredde, så båter i ulike kart havner riktig. Alt som kommer inn, er uprøvd og sjekkes her.
import * as T from './three.module.min.js';
import { canvas } from './shipkit.js';
import { rom } from './nett.js';

let room = null, scene, lag, lov, geo, nT = 0, navn = '', antall = 0, hn = 0, onTall = () => 0, onHorn = () => 0; const B = new Map(); // peer -> båt
export const boats = () => [...B.values()].filter(b => b.vis);
export const tall = () => antall, klar = () => !!room;
const tekst = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} .,'!?-]/gu, '').trim().slice(0, 18) : '', num = (v, a) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= a;
export const rens = tekst; export function sett(n) { navn = tekst(n); }
const skilt = (n, L) => { const c = canvas(512, 96, g => { g.font = '700 52px Barlow,Arial,sans-serif'; const w = Math.min(500, g.measureText(n).width + 44); g.fillStyle = 'rgba(12,38,43,.86)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 80, 12); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 256, 50, 470); }), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true, fog: false })); s.scale.set(.2, .0375, 1); s.position.y = 8 + L * .22; s.renderOrder = 9; return s; };
const fjern = b => { scene.remove(b.mesh); b.sk?.material.map.dispose(); b.sk?.material.dispose(); };
const les = p => { const s = p.presence?.s; return s && typeof s === 'object' && typeof s.b === 'string' && Object.hasOwn(lov, s.b) && num(s.lo, 180) && num(s.la, 90) && num(s.p, 1e3) && num(s.u, 40) ? s : null; };
function hor(peers) {
  const her = new Set(); let n = 0; for (const p of peers) { if (p.kind !== 'viewer') continue; n++; if (p.sameTab) continue; const s = les(p); if (!s || her.size >= 16) continue; her.add(p.peer); let b = B.get(p.peer); const nv = tekst(p.presence.n) || 'Skipper';
    if (!b || b.id !== s.b || b.navn !== nv) { if (b) fjern(b); const d = lov[s.b]; b = { id: s.b, navn: nv, label: nv, L: d.L, B: d.B, mesh: lag(s.b), ny: true, x: 0, z: 0, psi: 0, sp: 0, y: 0, vis: false }; b.mesh.rotation.order = 'YXZ'; b.sk = skilt(nv, d.L); b.mesh.add(b.sk); b.mesh.visible = false; scene.add(b.mesh); B.set(p.peer, b); }
    const h = num(s.h, 1e4) ? s.h : 0; if (b.h !== undefined && h !== b.h && b.vis) onHorn(b); b.h = h; b.s = s; b.t = 0; }
  for (const [k, b] of B) if (!her.has(k)) { fjern(b); B.delete(k); } antall = n; onTall(n);
}
export function init(o) { scene = o.scene; lag = o.lag; lov = o.lov; geo = o.geo; onTall = o.tall; onHorn = o.horn; koble(); }
async function koble() {
  let r; try { r = window.claude?.use ? await window.claude.use('room') : document.querySelector('meta[name=nett]') ? await rom() : null; } catch { return; } if (!r) return; room = r;
  const slutt = () => { room = null; antall = 0; for (const b of B.values()) fjern(b); B.clear(); onTall(0); };
  r.onPeers(c => hor(c.peers), slutt);
}
export function horn() { hn = (hn + 1) % 1e4; nT = 0; } // hornet går som en teller i egen tilstand, så alle inviterte kan tute
export function bytt() { for (const b of B.values()) b.ny = true; } // nytt kart: hopp rett til riktig plass
export function tick(dt, me, spiller, foam, wake) {
  if (!room) return; nT -= dt; if (nT < 0) { nT = .12; const g = geo(); let s = null; if (spiller && g) s = { b: me.id, lo: +(g[0] + me.x / g[2]).toFixed(6), la: +(g[1] - me.z / g[3]).toFixed(6), p: +me.psi.toFixed(3), u: +(me.u || 0).toFixed(2), v: +(me.v || 0).toFixed(2), r: +(me.r || 0).toFixed(4), h: hn }; room.presence({ n: navn || 'Skipper', s }).catch(() => 0); }
  const g = geo(); for (const b of B.values()) { const s = b.s; b.t += dt; if (!g || !s) { b.mesh.visible = b.vis = false; continue; }
    // død regning mellom meldingene, og myk innhenting
    const t = Math.min(b.t, 2), v = num(s.v, 20) ? s.v : 0, r = num(s.r, 1) ? s.r : 0, p = s.p + r * t, fx = Math.sin(p), fz = -Math.cos(p), X = (s.lo - g[0]) * g[2] + (fx * s.u - fz * v) * t, Z = -(s.la - g[1]) * g[3] + (fz * s.u + fx * v) * t; b.vis = Math.hypot(X - me.x, Z - me.z) < 14000; b.mesh.visible = b.vis; if (!b.vis) { b.ny = true; continue; }
    const k = b.ny || Math.hypot(X - b.x, Z - b.z) > 150 ? 1 : 1 - Math.exp(-dt * 4); b.ny = false; b.x += (X - b.x) * k; b.z += (Z - b.z) * k; b.psi += Math.atan2(Math.sin(p - b.psi), Math.cos(p - b.psi)) * k; b.sp = b.u = s.u; b.y += (foam(b.x, b.z) - b.y) * Math.min(1, dt * 2); b.mesh.position.set(b.x, b.y - (b.L > 50 ? .3 : .13), b.z); b.mesh.rotation.set(0, -b.psi, 0); if (Math.abs(s.u) > .6 && Math.hypot(b.x - me.x, b.z - me.z) < 900) wake(b, s.u, .5, dt); }
}
