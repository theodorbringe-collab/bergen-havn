// Laster kartdata og bygger land, bygninger, trær og broer.
import * as T from './three.module.min.js';

export const map = {};           // kartgrenser, avstandsfelt, metadata
export const night = { value: 0 };

const exportMap = () => map; const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const fro = (g, x, z, c = 4) => { const a = g ? (x / g[2] + g[0]) * 55000 : x, b = g ? (g[1] - z / g[3]) * 111420 : z, h = Math.sin(Math.round(a / c) * 12.9898 + Math.round(b / c) * 78.233) * 43758.5453; seed = 1 + Math.floor((h - Math.floor(h)) * 2147483640); rnd(); rnd(); }; // tilfeldigheten følger stedet, så hus og trær er like i alle kart
const pick = a => a[Math.floor(rnd() * a.length)];

const ingen = async () => 0; export function use(m) { for (const k in map) delete map[k]; Object.assign(map, m); } // gjør et ferdig lastet kart til det gjeldende
export async function load(progress, url, map = use({}) || exportMap(), nap = ingen) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Fikk ikke hentet kartet (' + res.status + ')');
  const reader = res.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; progress(Math.min(.6, got / 1.93e6 * .6)); }
  const b64 = JSON.parse(await new Blob(chunks).text())[0];
  const raw = new Uint8Array(Math.floor(b64.length * 3 / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0)); for (let i = 0, o = 0; i < b64.length; i += 262144) { const t = atob(b64.slice(i, i + 262144)); for (let j = 0; j < t.length; j++) raw[o++] = t.charCodeAt(j); await nap(); }
  const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const u = new Uint32Array(buf, 0, 1)[0], len = new Uint32Array(buf, 4, u); let o = 4 + u * 4; const part = [];
  for (const n of len) { part.push([o, n]); o += Math.ceil(n / 4) * 4; }
  const m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, ...part[0])));
  const i16 = p => new Int16Array(buf, p[0], p[1] / 2);
  Object.assign(map, m, { x0: m.b[0], z0: m.b[1], x1: m.b[2], z1: m.b[3], sdfRaw: new Uint8Array(buf, ...part[1]),
    txz: i16(part[2]), ty: i16(part[3]), tri: new Int32Array(buf, part[4][0], part[4][1] / 4), trees: i16(part[5]), farH: i16(part[6]) });
  for (let i = 1, t = map.tri; i < t.length; i++) t[i] += t[i - 1];
  const s = map.sdfRaw, D = map.D = new Float32Array(s.length);
  const lut = Float32Array.from({ length: 256 }, (_, v) => v >= 64 ? ((v - 64) / 191) ** 2 * 400 : -(64 - v) / 64 * 40);
  for (let i = 0; i < s.length;) { const e = Math.min(s.length, i + 1e6); for (; i < e; i++) D[i] = lut[s[i]]; await nap(); }
}

// Avstand til land i meter (positiv på sjøen, negativ på land)
export const dist = (x, z) => distOn(map, x, z);
export function distOn(map, x, z) {
  const W = map.sdf[0], H = map.sdf[1];
  const fx = clamp((x - map.x0) / 5 - .5, 0, W - 1.001), fz = clamp((z - map.z0) / 5 - .5, 0, H - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * W + i, D = map.D;
  return lerp(lerp(D[k], D[k + 1], u), lerp(D[k + W], D[k + W + 1], u), v);
}
export function grad(x, z) {
  const gx = dist(x + 4, z) - dist(x - 4, z), gz = dist(x, z + 4) - dist(x, z - 4), l = Math.hypot(gx, gz) || 1;
  return [gx / l, gz / l];
}

// ---------- geometrisamler med farger og vindusrutenett ----------
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; }
  tri(a, b, c, col, wa = [-1, 0], wb = wa, wc = wa) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
    this.w.push(...wa, ...wb, ...wc);
  }
  quad(a, b, c, d, col, w) { w ? (this.tri(a, b, c, col, w[0], w[1], w[2]), this.tri(a, c, d, col, w[0], w[2], w[3])) : (this.tri(a, b, c, col), this.tri(a, c, d, col)); }
  // Vegg fra p til q (utsiden ligger til høyre når man ser fra p mot q, sett ovenfra med z mot sør)
  wall(p, q, y0, y1, col, win, s = 0) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) return;
    const nU = win && L > 2.2 ? Math.max(1, Math.round(L / 2.9)) : 0, nV = Math.max(1, Math.round((y1 - y0) / 3.1));
    const w = nU ? [[s, 0], [s, nV], [s + nU, nV], [s + nU, 0]] : null;
    this.quad([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], col, w);
  }
  geometry() {
    const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(a, k, a instanceof Uint8Array || a instanceof Int8Array));
    f('position', new Float32Array(this.p), 3); f('normal', Int8Array.from(this.n, v => v * 127), 3);
    f('color', Uint8Array.from(this.c, (v, i) => { const a = this.c, k = i - i % 3, l = (a[k] + a[k + 1] + a[k + 2]) / 3; return clamp((l + (v - l) * .8) * .86, 0, 1) * 255; }), 3); f('win', new Float32Array(this.w), 2);
    this.p = this.n = this.c = this.w = null; return g;
  }
}
const C = h => new T.Color(h);
// ---------- luftperspektiv: dis som blåner i avstand, tetter seg nede ved sjøen og lyser mot sola ----------
export const air = { uAS: { value: new T.Vector3(0, 1, 0) }, uAC: { value: new T.Color('#000') }, uAZ: { value: new T.Color('#9ab') }, uAL: { value: .3 } };
export const AIR = `uniform vec3 uAS,uAC,uAZ; uniform float uAL;
 vec3 horAz(vec3 h,vec3 d){ float z=.5+.5*dot(normalize(d.xz+1e-5),normalize(uAS.xz+1e-5)); return mix(h,mix(h,uAZ,.62)*.9,(1.-z*z)*uAL); }
 vec3 airMix(vec3 c,vec3 ray,float eye,vec3 hor,float k){ float D=length(ray),dy=ray.y/max(D,1.),H=420.; float a=dy*D/H; float hf=exp(-max(eye,0.)/H)*(abs(a)<1e-3?1.:(1.-exp(-a))/a); float t=D*k*mix(.35,1.,clamp(hf,0.,1.5)); t=t*t/(t+.35)*1.5;
  float s=max(dot(ray/max(D,1.),uAS),0.); vec3 T=exp(-t*vec3(.72,1.,1.3)); vec3 I=horAz(hor,ray)*vec3(.84,.95,1.06)+uAC*(pow(s,6.)*.35+pow(s,40.)*.3); return c*T+I*(1.-T); }`;
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vRay;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvRay=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vRay; uniform vec3 fogColor; uniform float fogDensity;\n' + AIR + '\n#endif';
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=airMix(gl_FragColor.rgb,vRay,cameraPosition.y,fogColor,fogDensity);\n#endif';
// filmatisk tone: AgX med litt mer kontrast
T.ShaderChunk.tonemapping_fragment = `#if defined( TONE_MAPPING )
 { vec3 c0=gl_FragColor.rgb; gl_FragColor.rgb=mix(AgXToneMapping(c0),NeutralToneMapping(c0*.62),.52); }  { float l=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)); gl_FragColor.rgb=max(vec3(0.),mix(vec3(l),gl_FragColor.rgb,1.06)); gl_FragColor.rgb=pow(gl_FragColor.rgb,vec3(1.2))*1.08; }
#endif`;
T.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, air); };
// terreng: satellittfarge + berg i bratte sider, gress, trekroner og ujevnt lys
function landMaterial(map, lite) {
  const m = new T.MeshLambertMaterial({ map });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, air); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp,vWn; float lh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}
      float lf(vec2 p){float a=.5,s=0.;for(int i=0;i<${lite ? 3 : 5};i++){s+=a*ln(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
      vec3 lN; float lRock;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 n0=normalize(vWn); float dst=length(vWp-cameraPosition), fine=1.-smoothstep(250.,1100.,dst), mid=1.-smoothstep(2500.,7000.,dst);
        vec2 sp=vec2(vWp.x+vWp.z*.35,vWp.z-vWp.x*.35); vec2 str=vec2(dot(sp,normalize(n0.xz+1e-4)),dot(sp,normalize(vec2(-n0.z,n0.x)+1e-4)));
        float a0=lf(vWp.xz/46.), e=3.5; vec2 gr=vec2(lf((vWp.xz+vec2(e,0.))/46.)-a0,lf((vWp.xz+vec2(0.,e))/46.)-a0)/e;
        float green=smoothstep(.01,.07,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)), steep=1.-n0.y; float pave=(1.-smoothstep(.02,.038,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))))*smoothstep(.9,.98,n0.y)*smoothstep(.1,.15,diffuseColor.g);
        lRock=smoothstep(.16,.36,steep+(a0-.5)*.28)*mix(.35,1.,green)*(1.-pave);
        float strata=lf(vec2(vWp.y/7.+a0*5.,(vWp.x+vWp.z)/70.)); vec3 rock=mix(vec3(.085,.085,.08),vec3(.27,.26,.235),strata);
        diffuseColor.rgb*=mix(.8,.62,green); diffuseColor.rgb=mix(diffuseColor.rgb,rock,lRock*.72*mid);
        float can=ln(vWp.xz/5.5)*.6+ln(vWp.xz/11.+7.)*.4; diffuseColor.rgb*=mix(1.,.45+1.05*can,green*(1.-lRock)*mix(.35,.8,mid));
        diffuseColor.rgb*=mix(1.,.72+.56*a0,.8*(1.-pave*.75)); diffuseColor.rgb*=1.+(ln(vWp.xz*1.7)*.6+ln(vWp.xz*.52)*.4-.5)*.45*fine;
        lN=normalize(n0-vec3(gr.x,0.,gr.y)*mix(9.,26.,max(lRock,green*.55))*mid*(1.-pave*.9)); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(lN,0.)).xyz);');
  };
  return m;
}
const PAL = {
  wall: ['#f4f1e8', '#f4f1e8', '#f1ece0', '#ece6d6', '#e9d9a8', '#dcc27a', '#c9cfc9', '#b9c4c6', '#a8442f', '#8f3a2a', '#c98f3c', '#7d8f7a', '#e6cdb4', '#d8ddd8'].map(C),
  tile: ['#86452f', '#8f4e39', '#743a2a', '#3e3f42', '#4a4a4c', '#2f3236', '#4d413a', '#68382b'].map(C),
  block: ['#d9d0bd', '#c9bfa9', '#e4ddcc', '#b8ae9c', '#a8765c', '#c4a586', '#d8c9a6', '#b4b8b6'].map(C),
  office: ['#c8c9c4', '#aeb4b4', '#8d9698', '#b98a68', '#ddd8ca', '#9c5c45', '#d3c7ae'].map(C),
  shed: ['#9aa3a5', '#b9bcb8', '#7f8c91', '#a1543f', '#c5bda9', '#5f7480'].map(C),
  flat: ['#55585a', '#66686a', '#4a4d50', '#74736e', '#7d4a38'].map(C),
  brygg: ['#a8321f', '#d99a2b', '#f3ead3', '#c9781f', '#8e2a1d', '#e6b04a', '#b5452a'].map(C)
};

export function gable(M, cx, cz, l, w, a, base, eave, rh, col, roof, win = true, low = -2.5) {
  const ex = Math.cos(a), ez = Math.sin(a), P = (u, v) => [cx + ex * u - ez * v, cz + ez * u + ex * v];
  const h = l / 2, k = w / 2, c = [P(-h, -k), P(h, -k), P(h, k), P(-h, k)], y = base + eave, s = Math.floor(rnd() * 900);
  for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; M.wall(p, q, base + low, base, col, false); M.wall(p, q, base, y, col, win, s + i * 20); }
  const r0 = P(-h, 0), r1 = P(h, 0), t = y + rh, v = (p, q) => [p[0], q, p[1]];
  M.tri(v(c[0], y), v(c[3], y), v(r0, t), col); M.tri(v(c[1], y), v(r1, t), v(c[2], y), col);
  const o = .45, O = (u, n) => P(u, n), yo = y - rh * o / k, A = O(-h - o, -k - o), B = O(h + o, -k - o), Cc = O(h + o, k + o), Dd = O(-h - o, k + o), R0 = O(-h - o, 0), R1 = O(h + o, 0);
  M.quad(v(A, yo), v(R0, t), v(R1, t), v(B, yo), roof); M.quad(v(Cc, yo), v(R1, t), v(R0, t), v(Dd, yo), roof);
}
export function box(M, cx, cz, l, w, a, y0, y1, col, roof = col, win = false) {
  const ex = Math.cos(a), ez = Math.sin(a), P = (u, v) => [cx + ex * u - ez * v, cz + ez * u + ex * v], h = l / 2, k = w / 2, c = [P(-h, -k), P(h, -k), P(h, k), P(-h, k)];
  for (let i = 0; i < 4; i++) M.wall(c[i], c[(i + 1) % 4], y0, y1, col, win, i * 20);
  M.quad([c[0][0], y1, c[0][1]], [c[3][0], y1, c[3][1]], [c[2][0], y1, c[2][1]], [c[1][0], y1, c[1][1]], roof);
}
function spire(M, cx, cz, r, a, y0, y1, col, n = 4) {
  for (let i = 0; i < n; i++) { const p = a + (i + .5) / n * 6.2832, q = a + (i + 1.5) / n * 6.2832; M.tri([cx + r * Math.cos(p), y0, cz + r * Math.sin(p)], [cx, y1, cz], [cx + r * Math.cos(q), y0, cz + r * Math.sin(q)], col); }
}
function prism(M, ring, y0, y1, col, roof, win, s = 0) {
  const n = ring.length; let ar = 0; for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
  if (ar < 0) ring.reverse();
  for (let i = 0; i < n; i++) M.wall(ring[i], ring[(i + 1) % n], y0, y1, col, win, s + i * 20);
  const V = ring.map(p => new T.Vector2(p[0], p[1]));
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(V, [])) {
    const A = V[a], B = V[b], D = V[c], up = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x) < 0, f = p => [p.x, y1, p.y];
    up ? M.tri(f(A), f(B), f(D), roof) : M.tri(f(A), f(D), f(B), roof);
  }
}

export function cityMaterial() {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = night; Object.assign(s.uniforms, air);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 win; varying vec2 vWin; varying vec3 vCp,vCn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin=win;vCp=position;vCn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vWin; varying vec3 vCp,vCn; uniform float uNight; float cityGlow=0.; vec3 glowCol=vec3(0.);
      float h21(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
      float cn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float up=step(.35,vCn.y), nr=1.-smoothstep(120.,700.,length(vCp-cameraPosition)); vec2 al=normalize(vec2(vCn.z,-vCn.x)+1e-5); float u=dot(vCp.xz,al); float big=cn2(vCp.xz*.11)*.6+cn2(vCp.xz*.37+5.)*.4;
        float wallv=cn2(vec2(u*.9,vCp.y*.16))*.55+cn2(vec2(u*.22,vCp.y*.5))*.45; float sl=vCn.y<.97?abs(fract(vCp.y*2.6)-.5)*2.:cn2(vCp.xz*2.2);
        diffuseColor.rgb*=mix(.74+.4*wallv,(.6+.62*big)*mix(1.,.8+.3*sl,nr),up); }
      if(vWin.x>-.5){ vec2 c=floor(vWin),f=fract(vWin); float fw=max(fwidth(vWin.x),fwidth(vWin.y)); float k=1.-smoothstep(.35,1.1,fw); float e=clamp(fw,.015,.2);
        vec2 fr=smoothstep(vec2(.22,.24)-e,vec2(.22,.24)+e,f)*(1.-smoothstep(vec2(.78,.86)-e,vec2(.78,.86)+e,f));
        vec2 gl=smoothstep(vec2(.28,.30)-e,vec2(.28,.30)+e,f)*(1.-smoothstep(vec2(.72,.80)-e,vec2(.72,.80)+e,f));
        float frame=fr.x*fr.y, glass=gl.x*gl.y; float mul=1.-(1.-smoothstep(.0,.02+e,abs(f.x-.5)))*.6*k;
        float g=mix(.24,glass*mul,k); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.8),(frame-glass)*k*.8);
        float r=h21(c+3.); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.05,.06),vec3(.16,.21,.25),r*r),g);
        cityGlow=g*mix(.42,step(.52,h21(c*1.7+9.)),k)*uNight; glowCol=mix(vec3(1.,.62,.26),vec3(1.,.83,.58),r); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glowCol*cityGlow*1.5;');
  };
  return m;
}

function foliage() { // atlas: venstre halvdel løvtre, høyre halvdel gran
  const N = 256, c = document.createElement('canvas'); c.width = N * 2; c.height = N; const g = c.getContext('2d'), R = (a, b) => a + (b - a) * rnd();
  g.strokeStyle = '#2f2a20'; g.lineCap = 'round'; const br = (x, y, a, l, w) => { if (w < 1) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); br(X, Y, a - R(.2, .6), l * .75, w * .62); br(X, Y, a + R(.2, .6), l * .75, w * .62); }; br(N / 2, N, -Math.PI / 2, 62, 11);
  const dab = (x, y, r, h, s, l) => { g.fillStyle = `hsl(${h},${s}%,${l}%)`; g.beginPath(); g.ellipse(x, y, r, r * .62, R(0, 3), 0, 7); g.fill(); };
  const lobes = []; for (let i = 0; i < 15; i++) { const a = R(0, 6.28), d = Math.sqrt(rnd()) * 72; lobes.push([N / 2 + Math.cos(a) * d * 1.05, 104 + Math.sin(a) * d * .92, R(24, 40)]); } lobes.sort((a, b) => a[1] - b[1] + R(-30, 30));
  for (const [x, y, r] of lobes) for (let i = 0; i < 230; i++) { const a = R(0, 6.28), d = Math.sqrt(rnd()) * r, dy = Math.sin(a) * d; dab(x + Math.cos(a) * d, y + dy, R(2, 4.6), R(78, 104), R(30, 46), 29 - dy / r * 11 - (y - 104) * .06 + R(-6, 7)); }
  g.strokeStyle = '#3a3024'; g.lineWidth = 7; g.beginPath(); g.moveTo(N * 1.5, N); g.lineTo(N * 1.5, 20); g.stroke();
  for (let y = 8; y < 236; y += 5) { const w = 5 + (y - 8) * .36 * R(.8, 1.12); for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const u = rnd(); dab(N * 1.5 + s * u * w, y + u * w * .28 + R(-4, 5), R(1.8, 4), R(92, 128), R(20, 34), 17 + u * 11 + R(-5, 5)); } }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const card = (u0, w, h, n, top) => { const p = [], q = [], no = [], ix = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, x = Math.cos(a) * w / 2, z = Math.sin(a) * w / 2, k = p.length / 3; p.push(-x, 0, -z, x, 0, z, x, h, z, -x, h, -z); q.push(u0, 0, u0 + .5, 0, u0 + .5, 1, u0, 1); for (const [s, v] of [[-1, .35], [1, .35], [1, 1], [-1, 1]]) { const l = Math.hypot(s * .75, v); no.push(s * x / w * 1.5 / l, v / l, s * z / w * 1.5 / l); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    if (top) { const k = p.length / 3, r = w * .42, y = h * .6; p.push(-r, y, -r, r, y, -r, r, y, r, -r, y, r); q.push(u0 + .06, .3, u0 + .44, .3, u0 + .44, .94, u0 + .06, .94); for (let i = 0; i < 4; i++) no.push(0, 1, 0); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(q, 2)); G.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); G.setIndex(ix); return G; };
  const m = new T.MeshLambertMaterial({ map, alphaTest: .35, side: T.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, air); s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  return [card(.5, 7, 11.5, 3), card(0, 8.6, 8.4, 3, true), m];
}

let lov = null; // løv og bar deles av alle kartene
export async function build(scene, groundTex, opt, progress, map = exportMap()) { const nap = opt.nap || ingen, tick_ = opt.nap ? async () => 0 : tick, dist = (x, z) => distOn(map, x, z);
  const W = map.x1 - map.x0, H = map.z1 - map.z0, group = new T.Group(); scene.add(group);
  // --- land
  const n = map.nTV, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(map.tri.length);
  for (let i = 0; i < n; i++) { const x = map.txz[i * 2] / 4, z = map.txz[i * 2 + 1] / 4; pos.set([x, map.ty[i] / 20, z], i * 3); uv.set([(x - map.x0) / W, (z - map.z0) / H], i * 2); }
  await nap(); for (let i = 0; i < idx.length; i += 3) { idx[i] = map.tri[i]; idx[i + 1] = map.tri[i + 2]; idx[i + 2] = map.tri[i + 1]; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1)); await nap(); g.computeVertexNormals(); await nap(); if (map.term) g.setDrawRange(0, Math.min(...Object.values(map.term).map(t => t.tri[0])) * 3);
  const land = new T.Mesh(g, landMaterial(groundTex, opt.lite)); land.receiveShadow = true; group.add(land);
  // --- kaifront langs kystlinjen
  const sk = [], sc = []; const c1 = C('#8d8a82'), c2 = C('#35382f');
  for (const [a, len] of map.coast) { await nap(); for (let i = 0; i < len; i++) {
    const p = a + i, q = a + (i + 1) % len, X = k => pos[k * 3], Y = k => pos[k * 3 + 1], Z = k => pos[k * 3 + 2];
    sk.push(X(p), Y(p), Z(p), X(q), Y(q), Z(q), X(q), -5, Z(q), X(p), Y(p), Z(p), X(q), -5, Z(q), X(p), -5, Z(p));
    for (const c of [c1, c1, c2, c1, c2, c2]) sc.push(c.r, c.g, c.b);
  } }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sk, 3)); sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals();
  group.add(new T.Mesh(sg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  progress(.68); await tick_();
  // --- fjell rundt
  { const [fx0, fz0, fx1, fz1, nx, nz] = map.far, p = [], uf = [], ix = [];
    const inside = (x, z) => x > map.x0 + 60 && x < map.x1 - 60 && z > map.z0 + 60 && z < map.z1 - 60;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = lerp(fx0, fx1, i / (nx - 1)), z = lerp(fz0, fz1, j / (nz - 1)), h = map.farH[j * nx + i] / 10;
      p.push(x, inside(x, z) ? -40 : h < 2.5 ? -14 : h, z); uf.push(i / (nx - 1), j / (nz - 1));
      if (i < nx - 1 && j < nz - 1) { const k = j * nx + i; ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(uf, 2)); fg.setIndex(ix); await nap(); fg.computeVertexNormals();
    group.add(new T.Mesh(fg, landMaterial(opt.far, opt.lite))); }
  // --- bygninger i ruter
  const cells = new Map(), S = 650, cell = (x, z) => { const k = Math.floor(x / S) + ',' + Math.floor(z / S); let m = cells.get(k); if (!m) cells.set(k, m = new Mesher()); return m; };
  let count = 0; const step = async () => { if (count % 40 === 0) await nap(); if (++count % 2500 === 0) { progress(.7 + count / 18000 * .2); await tick_(); } };
  const brygg = map.gab.filter(b => b[8] === 4).sort((a, b) => a[0] - b[0]); brygg.forEach((b, i) => b.col = PAL.brygg[i % PAL.brygg.length]);
  for (const b of map.gab) {
    const [cx, cz, l, w, a, base, eave, rh, kind] = b, x = cx / 10, z = cz / 10;
    if (opt.lite && l * w < 7000 && dist(x, z) < -30) { await step(); continue; }
    fro(opt.geo, x, z); const col = kind === 4 ? b.col : kind === 1 && rnd() < .5 ? pick(PAL.block) : pick(PAL.wall);
    gable(cell(x, z), x, z, l / 10, w / 10, a / 1000, base / 10, eave / 10, rh / 10, col, kind === 4 ? PAL.tile[1] : pick(PAL.tile), eave > 28); await step();
  }
  for (const f of map.flat) {
    const [kind, base, h] = f, ring = []; for (let i = 3; i < f.length; i += 2) ring.push([f[i] / 10, f[i + 1] / 10]);
    { let a = 0, b = 0; for (const q of ring) { a += q[0]; b += q[1]; } fro(opt.geo, a / ring.length, b / ring.length); }
    const M = cell(ring[0][0], ring[0][1]), col = pick([PAL.wall, PAL.block, PAL.office, PAL.shed, PAL.brygg][kind]), y = base / 10;
    prism(M, ring, y - 2.5, y + h / 10, col, pick(kind === 3 ? PAL.shed : PAL.flat), kind !== 3 && h > 40, Math.floor(rnd() * 900)); await step();
  }
  const copper = C('#5f8f7c'), slate = C('#3b3f44'), stone = C('#b7ad9b'), white = C('#f3efe4'), brick = C('#9b4a36');
  for (const [x, z, l, w, a, base, nh, th, name] of map.church) {
    const M = cell(x, z), col = /Johannes/.test(name) ? brick : /domkirke|Maria|Kors/.test(name) ? stone : white, roof = /Johannes|domkirke|Nykirken/.test(name) ? copper : slate;
    gable(M, x, z, l, Math.min(w, l * .5), a, base, nh * .62, nh * .5, col, roof, false);
    const s = Math.cos(a) > 0 ? -1 : 1, r = Math.min(4.5, w * .22), tw = v => [x + Math.cos(a) * l * .44 * s - Math.sin(a) * v, z + Math.sin(a) * l * .44 * s + Math.cos(a) * v];
    for (const v of /Maria/.test(name) ? [-w * .24, w * .24] : [0]) { const [tx, tz] = tw(v); box(M, tx, tz, r * 2, r * 2, a, base - 2, base + th * .58, col, roof); spire(M, tx, tz, r * 1.45, a, base + th * .58, base + th, roof); }
  }
  if (map.lm.rosen) { const [x, z, l, w, a, b] = map.lm.rosen, M = cell(x, z); box(M, x, z, l, w, a, b - 2, b + 18, stone, slate, true); box(M, x + 2, z + 1, 5, 5, a, b + 18, b + 23, stone, slate); spire(M, x + 2, z + 1, 3.8, a, b + 23, b + 28, copper, 8);
    const [X, Z, L, Q, A, B] = map.lm.hakon; gable(cell(X, Z), X, Z, L, Q * .75, A, B, 13, 13, stone, slate); }
  const wood = C('#8a7558'), woodT = C('#a59072');
  for (const p of map.pier) { await nap(); const r = []; for (let i = 0; i < p.length; i += 2) r.push([p[i] / 10, p[i + 1] / 10]); if (r.length > 2) prism(cell(r[0][0], r[0][1]), r, -2, 1.35, wood, woodT, false); }
  // --- broer
  if (!map.id) bridges(cell); if (opt.geo) for (const [a, b_, own, f] of BRO) { if (own === (map.id || 'bergen')) continue; const X = p => [(p[0] - opt.geo[0]) * opt.geo[2], -(p[1] - opt.geo[1]) * opt.geo[3]], p = X(a), q = X(b_); if (p[0] > map.x0 - 6500 && p[0] < map.x1 + 6500 && p[1] > map.z0 - 6500 && p[1] < map.z1 + 6500) f(group, p, q); }
  progress(.93); await tick_();
  const mat = cityMaterial(); map.cityMat = mat; map.chunks = [];
  for (const M of cells.values()) { await nap(); const q = new T.Mesh(M.geometry(), mat); q.geometry.computeBoundingSphere(); q.castShadow = q.receiveShadow = true; group.add(q); map.chunks.push(q); }
  if (!map.id) askoy(group, G(5.21866, 60.39139), G(5.21085, 60.40055), 425, 152, 73); if (map.id === 'vat') askoy(group, [-1130, -3208], [-160, -3272], 234, 88, 54);
  // --- trær
  const [con, leaf, tm] = lov ||= foliage(), tc = new Map(), M4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), P = new T.Vector3(), Sc = new T.Vector3();
  for (let i = 0; i < map.nTree; i++) { if (i % 400 === 0) await nap(); if (opt.lite && i % 5 > 1) continue; const x = map.trees[i * 4] / 4, y = map.trees[i * 4 + 1] / 20, z = map.trees[i * 4 + 2] / 4, k = map.trees[i * 4 + 3], by = !map.id || map.id === 'led' && opt.geo[1] - z / opt.geo[3] > 60.352, t = (fro(opt.geo, x, z, 1), k === 1 && rnd() < (by ? .62 : .42)) ? 0 : 1, key = t + ',' + Math.floor(x / 900) + ',' + Math.floor(z / 900); let a = tc.get(key); if (!a) tc.set(key, a = []); a.push([x, y, z, k, by]); if (k === 1 && !opt.lite) for (let j = 0; j < 3; j++) { const an = rnd() * 6.283, d = 4.5 + rnd() * 7, X = x + Math.cos(an) * d, Z = z + Math.sin(an) * d; if (dist(X, Z) < -6) a.push([X, y - .8, Z, k, by]); } }
  const col = new T.Color(); map.treeMeshes = [];
  for (const [key, a] of tc) { await nap(); const t = key[0] === '0', im = new T.InstancedMesh(t ? con : leaf, tm, a.length);
    a.forEach(([x, y, z, k, by], i) => { fro(opt.geo, x, z, 1); const s = (k === 1 ? 1.65 : .85) * (.7 + rnd() * .7); q.setFromAxisAngle(up, rnd() * 6); M4.compose(P.set(x, y - .4, z), q, Sc.set(s, s * (.85 + rnd() * .4) * (!by && t ? .84 : 1), s)); im.setMatrixAt(i, M4); im.setColorAt(i, col.set(t ? '#a9b89c' : by ? '#c3cda0' : '#8d9a72').offsetHSL(rnd() * .04 - .02, 0, rnd() * .07 - .035)); });
    im.computeBoundingSphere(); im.castShadow = true; group.add(im); map.treeMeshes.push(im); }
  // --- Fløibanen
  map.cars = map.fun.length < 2 ? [] : ['#c8321f', '#2464a8'].map(c => { const m = new T.Mesh(new T.BoxGeometry(9, 3.4, 3), new T.MeshLambertMaterial({ color: c })); group.add(m); return m; });
  progress(.97); await tick_(); return group;
}
export function dispose(g) { g.parent?.remove(g); g.traverse(o => { if (!lov?.includes(o.geometry)) o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && !lov?.includes(m)) { m.map?.dispose(); m.dispose(); } o.dispose?.(); }); }
export const tick = () => new Promise(r => setTimeout(r));

export function funicular(t) {
  const f = map.fun; if (!f || f.length < 2) return; const s = .5 - .5 * Math.cos(t * .035), n = f.length - 1;
  map.cars.forEach((m, i) => { const u = (i ? 1 - s : s) * n * .999, k = Math.floor(u), a = f[k], b = f[k + 1], v = u - k; m.position.set(lerp(a[0], b[0], v), lerp(a[1], b[1], v) + 2, lerp(a[2], b[2], v) + (i ? 3 : 0)); m.lookAt(b[0], b[1] + 2, b[2] + (i ? 3 : 0)); m.rotateY(Math.PI / 2); });
}

const con = C('#b9b6ad');
function deck(cell, pts, y, wid, th, pillar) { // pts: [x,z], y: funksjon av 0..1
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const tot = L.at(-1), N = Math.ceil(tot / 18);
  const at = s => { let i = 1; while (i < pts.length - 1 && L[i] < s) i++; const u = (s - L[i - 1]) / (L[i] - L[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]; };
  for (let i = 0; i < N; i++) { const a = at(tot * i / N), b = at(tot * (i + 1) / N), an = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, h = y((i + .5) / N), M = cell(x, z);
    box(M, x, z, l + 1.2, wid, an, h - th, h, con, C('#5a5a5c')); for (const s of [-1, 1]) box(M, x - Math.sin(an) * s * wid / 2, z + Math.cos(an) * s * wid / 2, l + 1.2, .3, an, h, h + 1.1, C('#d6d3ca'));
    if (pillar && i % pillar === (pillar >> 1)) box(M, x, z, 3, wid * .55, an, -4, h - th, con); }
}
const G = (lo, la) => [(lo - 5.318) * 55140, -(la - 60.3985) * 111420];
function bridges(cell) {
  const n = t => 4.2 + 2.2 * Math.sin(Math.PI * t);
  deck(cell, [G(5.33573, 60.37933), G(5.33529, 60.38003), G(5.33513, 60.3807), G(5.33517, 60.38132), G(5.3354, 60.382)], n, 11, .9, 2);
  deck(cell, [G(5.33514, 60.38205), G(5.3349, 60.38111), G(5.33492, 60.38044), G(5.33506, 60.38), G(5.3355, 60.37929)], n, 11, .9, 2);
  deck(cell, [G(5.33383, 60.38084), G(5.33443, 60.37986)], n, 9, .9, 2);
}
function askoy(group, a, b, H, TT, Y) { // Askøybroen: hovedspenn 850 m, tårn ca. 152 m, seilingshøyde 62 m
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), an = Math.atan2(dz, dx), M = new Mesher(), at = s => [a[0] + dx * s / L, a[1] + dz * s / L], mid = L * .5, y = s => Y - 10 * ((s - mid) / mid) ** 2;
  for (let i = 0, N = 60; i < N; i++) { const s = (i + .5) * L / N, [x, z] = at(s); box(M, x, z, L / N + .6, 15.5, an, y(s) - 3, y(s), C('#c9cbc8'), C('#55575a')); }
  const nx = -Math.sin(an), nz = Math.cos(an), lines = [], tw = [mid - H, mid + H], cable = new T.MeshLambertMaterial({ color: '#d5d8d6' });
  for (const s of tw) { const [x, z] = at(s); for (const k of [-1, 1]) box(M, x + nx * k * 8.5, z + nz * k * 8.5, 5.5, 4, an, -6, TT, C('#cfccc2')); for (const h of [Y - 10, (Y + TT) / 2 - 5, TT - 4]) box(M, x, z, 4, 17, an, h - 3, h + 2, C('#cfccc2')); }
  for (const k of [-1, 1]) {
    const cy = s => s < tw[0] ? lerp(y(0) + 1, TT - 1, s / tw[0]) : s > tw[1] ? lerp(TT - 1, y(L) + 1, (s - tw[1]) / (L - tw[1])) : Y + 3 + (TT - Y - 4) * ((s - mid) / H) ** 2, pts = [];
    for (let i = 0; i <= 90; i++) { const s = i / 90 * L, [x, z] = at(s); pts.push(new T.Vector3(x + nx * k * 7.6, cy(s), z + nz * k * 7.6)); }
    group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, .42, 5), cable));
    for (let s = tw[0] + 12; s < tw[1]; s += 14) { const [x, z] = at(s); lines.push(x + nx * k * 7.6, cy(s), z + nz * k * 7.6, x + nx * k * 7.6, y(s), z + nz * k * 7.6); }
  }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lines, 3)); group.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#b9bdbb', transparent: true, opacity: .6 })));
  const m = new T.Mesh(M.geometry(), new T.MeshLambertMaterial({ vertexColors: true })); group.add(m);
}

function karmsund(group, a, b) { // Karmsund bru: buespenn 184 m, seilingshøyde 45 m
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), an = Math.atan2(dz, dx), M = new Mesher(), mid = L * .488, at = s => [a[0] + dx * s / L, a[1] + dz * s / L], st = C('#a9b3b5'), be = C('#b9b6ad'), y = s => 48.5 - 5 * ((s - mid) / mid) ** 2, nx = -Math.sin(an), nz = Math.cos(an);
  for (let i = 0, N = 40; i < N; i++) { const s = (i + .5) * L / N, [x, z] = at(s); box(M, x, z, L / N + .5, 10.5, an, y(s) - 2.2, y(s), be, C('#55575a')); for (const k of [-1, 1]) box(M, x + nx * k * 5.2, z + nz * k * 5.2, L / N + .5, .25, an, y(s), y(s) + 1.2, st); }
  for (let s = 18; s < L - 8; s += 31) if (Math.abs(s - mid) > 95) { const [x, z] = at(s); for (const k of [-1, 1]) box(M, x + nx * k * 3.6, z + nz * k * 3.6, 1.8, 1.5, an, -4, y(s) - 2, be); box(M, x, z, 1.8, 9, an, y(s) - 4, y(s) - 2.1, be); }
  const R = 92, top = 74, low = 9, bue = (s, o) => low + o + (top - low) * (1 - ((s - mid) / R) ** 2), P = (s, k, h) => { const [x, z] = at(s); return new T.Vector3(x + nx * k * 6.4, h, z + nz * k * 6.4); }, mat = new T.MeshLambertMaterial({ color: '#a9b3b5' }), ror_ = (p, q, r) => { const l = p.distanceTo(q), m = new T.Mesh(new T.CylinderGeometry(r, r, l, 6), mat); m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()); m.castShadow = true; group.add(m); };
  for (const k of [-1, 1]) { const n = 14; let f = null; for (let i = 0; i <= n; i++) { const s = mid - R + i / n * R * 2, p = P(s, k, bue(s, 0)), q = P(s, k, bue(s, 5)); if (f) { ror_(f[0], p, .75); ror_(f[1], q, .75); ror_(f[i % 2], i % 2 ? p : q, .3); } ror_(p, q, .3); if (Math.abs(bue(s, 0) - y(s)) > 3 && i > 0 && i < n) ror_(bue(s, 0) > y(s) ? p : q, P(s, k, y(s) - 1), .22); f = [p, q]; } for (const e of [-1, 1]) { const [x, z] = at(mid + e * R); box(M, x + nx * k * 6.4, z + nz * k * 6.4, 7, 5, an, -6, low + 3, be); } }
  for (let i = 3; i < 12; i++) { const s = mid - R + i / 14 * R * 2; if (bue(s, 0) > y(s) + 6) ror_(P(s, -1, bue(s, 5)), P(s, 1, bue(s, 5)), .3); }
  group.add(new T.Mesh(M.geometry(), new T.MeshLambertMaterial({ vertexColors: true })));
}
const BRO = [[[5.21866, 60.39139], [5.21085, 60.40055], 'bergen', (g, a, b) => askoy(g, a, b, 425, 152, 73)], [[5.15949, 60.36879], [5.1771, 60.36937], 'vat', (g, a, b) => askoy(g, a, b, 234, 88, 54)], [[5.29037, 59.37509], [5.3023, 59.37642], '', karmsund]]; // broer som skal synes fra nabokartene
