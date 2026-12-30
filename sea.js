// Himmel, sjø, skumspor og regn.
import * as T from './three.module.min.js';
import { map, dist, night, air, AIR } from './world.js';

export const env = { time: 0, sea: .3, wind: 5, windDir: 2.4, cloud: .45, rain: 0, fog: 6e-5 };
const V3 = (a, b, c) => new T.Vector3(a, b, c), C = h => new T.Color(h);
const waves = []; // retning, k, omega, amplitude, fase
export const U = {
  uT: { value: 0 }, uSun: { value: V3(0, 1, 0) }, uSunCol: { value: C('#fff') }, uZen: { value: C('#3b78b0') }, uHor: { value: C('#c9d8dd') }, uCloud: { value: .4 }, uCloudCol: { value: C('#fff') },
  uFog: { value: 6e-5 }, uDeep: { value: C('#0d3a40') }, uSea: { value: .3 }, uW: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uP: { value: new Float32Array(6) },
  uSdf: { value: null }, uB: { value: new T.Vector4() }, uFoam: { value: null }, uFo: { value: new T.Vector2() }, uCen: { value: new T.Vector2() }, uNight: night, uShore: { value: C('#4d5444') }, uRain: { value: 0 }, uRef: { value: null }, uRM: { value: new T.Matrix4() }, uRefOn: { value: 0 }, uWk: { value: new T.Vector4(0, 0, 0, -1) }, uWs: { value: new T.Vector4(0, 12, 0, 0) }, uLp: { value: new T.Vector4() }, uBl: { value: new T.Vector4() }, uLd: { value: new T.Vector4(0, 0, -1, 1) }, ...air
};

export function setWind(dir) { // retning vinden blåser mot
  env.windDir = dir; const len = [58, 37, 23, 14, 8.5, 5.3], off = [0, .5, -.45, .9, -.85, .2], amp = [.42, .3, .2, .12, .06, .035];
  waves.length = 0;
  len.forEach((L, i) => { const a = dir + off[i], k = 2 * Math.PI / L; waves.push([Math.cos(a) * k, Math.sin(a) * k, Math.sqrt(9.81 * k), amp[i], i * 1.7]); U.uW.value[i].set(waves[i][0], waves[i][1], waves[i][2], amp[i]); U.uP.value[i] = waves[i][4]; });
}
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const open = (x, z) => .12 + .88 * ss(10, 340, dist(x, z));
export function waveH(x, z) { let h = 0; for (const w of waves) h += w[3] * Math.sin(w[0] * x + w[1] * z - w[2] * env.time + w[4]); return h * env.sea * 2.2 * open(x, z); }

const SKY = `${AIR} uniform vec3 uSun,uSunCol,uZen,uHor,uCloudCol; uniform float uCloud,uT,uNight;
 vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec3 c=mix(horAz(uHor,d),uZen,1.-exp(-h*3.2)); float s=max(dot(d,uSun),0.); c+=uSunCol*(pow(s,8.)*.12+pow(s,90.)*.22)*(1.-uCloud*.75); return c; }`;
const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;

// hekkbølger: spredte kamtopper på begge sider og tverrbølger bak, bøyd etter svingen
const WAKE = `uniform vec4 uWk,uWs;
 vec2 wk(vec2 p){ vec2 r=p-uWk.xy; float hl=1.; { vec2 b=vec2(dot(r,vec2(-uWk.w,uWk.z)),dot(r,uWk.zw)); float hd=length(max(abs(b)-vec2(uWs.y*.1,uWs.y*.42),0.)); hl=smoothstep(uWs.y*.05,uWs.y*.3,hd); } float a=uWs.y*.46-dot(r,uWk.zw); if(uWs.w<.01||a<0.||a>uWs.y*9.+160.) return vec2(0.); float s=dot(r,vec2(-uWk.w,uWk.z))-.5*uWs.z*a*a*smoothstep(0.,uWs.y,a), q=abs(s);
  float k0=6.2832/clamp(.5*uWs.x*uWs.x,4.+uWs.y*.12,40.), kk=k0*1.45, w=1.2+uWs.y*.04+a*.075, c=q-a*.31-uWs.y*.05; float en=exp(-c*c/(w*w))*smoothstep(0.,uWs.y*.25,a)*exp(-a/(uWs.y*3.5+70.));
  float ph=kk*(q*.6-a*.8), d=sin(ph), t=sin(k0*a)*smoothstep(a*.33+2.,a*.1,q)*exp(-a/(uWs.y*2.5+45.))*smoothstep(uWs.y*.9,uWs.y*1.5,a)*.4;
  return vec2(hl*uWs.w*(en*(d+.25*d*d)+t),en*en*smoothstep(.8,1.,d)*exp(-a/(uWs.y*1.2+20.))); }`;

export function makeSky(scene) {
  const m = new T.Mesh(new T.SphereGeometry(14000, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD; ${SKY} ${NOISE}
    void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=dot(d,uSun);
      c+=uSunCol*smoothstep(.99965,.9999,s)*8.*(1.-uCloud);
      if(d.y>0.){ vec2 q=d.xz/(d.y+.12)*1.5+uT*.004; float n=fbm(q)+.25*fbm(q*3.1+4.)-.12; float th=1.-uCloud*1.02; float k=smoothstep(th-.16,th+.24,n)*smoothstep(.0,.1,d.y);
        vec2 sq=uSun.xz/(uSun.y+.35)*.16; float n2=fbm(q+sq)+.25*fbm(q*3.1+sq*3.+4.)-.12; float dens=smoothstep(th-.1,th+.55,n), sh=exp(-max(n2-th+.12,0.)*3.6), edge=1.-smoothstep(.15,.75,k);
        vec3 cc=uCloudCol*mix(.3,.62,sh)*mix(1.,.62,dens)+uSunCol*(1.-uNight)*(sh*.42+edge*(.12+pow(max(s,0.),5.)*.75))*(1.-uCloud*.62); cc=mix(horAz(uHor,d),cc,smoothstep(.0,.22,d.y)*.8+.2); c=mix(c,cc,k*.94);
        vec2 st=floor(d.xz/(d.y+.3)*230.); c+=step(.9965,hash(st))*smoothstep(.8,1.,uNight)*(1.-k)*.7*smoothstep(.05,.3,d.y); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return m;
}

// ---------- skumtekstur som gjentar seg hver 512 m rundt båten ----------
export class Foam {
  constructor(r, size) {
    this.r = r; this.S = 512; this.o = U.uFo.value; this.rt = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType, format: T.RGBAFormat, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false });
    this.cam = new T.OrthographicCamera(0, 1, 1, 0, -1, 1); this.sc = new T.Scene(); this.max = 700;
    this.fade = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { a: { value: .01 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float a;void main(){gl_FragColor=vec4(0.,0.,0.,a);}' }));
    this.fade.frustumCulled = false; this.fade.renderOrder = 0;
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.data = new Float32Array(this.max * 4); this.at = new T.InstancedBufferAttribute(this.data, 4); this.at.setUsage(T.DynamicDrawUsage); g.setAttribute('s', this.at);
    this.st = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 s;varying vec2 q;varying float a;void main(){q=position.xy;a=s.w;gl_Position=vec4((s.xy+position.xy*s.z)*2.-1.,0.,1.);}', fragmentShader: 'varying vec2 q;varying float a;void main(){float d=max(0.,1.-dot(q,q));gl_FragColor=vec4(vec3(a*d),1.);}' }));
    this.st.frustumCulled = false; this.st.renderOrder = 1; this.sc.add(this.fade, this.st); this.n = 0; U.uFoam.value = this.rt.texture;
    r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(null);
  }
  stamp(x, z, rad, a) {
    const c = U.uCen.value; if (Math.abs(x - c.x) > 250 || Math.abs(z - c.y) > 250) return;
    let u = (x - this.o.x) / this.S, v = (z - this.o.y) / this.S; u -= Math.floor(u); v -= Math.floor(v); const s = rad / this.S;
    for (const du of u < s ? [0, 1] : u > 1 - s ? [0, -1] : [0]) for (const dv of v < s ? [0, 1] : v > 1 - s ? [0, -1] : [0]) if (this.n < this.max) this.data.set([u + du, v + dv, s, a], this.n++ * 4);
  }
  flush(dt) {
    this.fade.material.uniforms.a.value = 1 - Math.exp(-dt / 6.5); this.st.geometry.instanceCount = this.n; this.at.needsUpdate = true; this.st.visible = this.n > 0;
    const ac = this.r.autoClear; this.r.autoClear = false; this.r.setRenderTarget(this.rt); this.r.render(this.sc, this.cam); this.r.setRenderTarget(null); this.r.autoClear = ac; this.n = 0;
  }
}

export function dybde(map) { const W = map.sdf[0], H = map.sdf[1], tx = new T.DataTexture(map.sdfRaw, W, H, T.RedFormat); tx.unpackAlignment = 1; tx.minFilter = tx.magFilter = T.LinearFilter; tx.needsUpdate = true; return tx; }
export function setMap(tx = dybde(map)) { // nytt dybdekart når spilleren bytter område
  U.uSdf.value?.dispose?.(); U.uSdf.value = tx; U.uB.value.set(map.x0, map.z0, map.sdf[0] * 5, map.sdf[1] * 5);
}
export function flytt(dx, dz, foam, spray) { // hele verden flyttes når kartet byttes: bølger, skum og sprut følger med
  waves.forEach((w, i) => { w[4] -= w[0] * dx + w[1] * dz; w[4] %= Math.PI * 2; U.uP.value[i] = w[4]; }); foam.o.set((foam.o.x + dx) % 512, (foam.o.y + dz) % 512); U.uCen.value.x += dx; U.uCen.value.y += dz; U.uWk.value.x += dx; U.uWk.value.y += dz; for (let i = 0; i < spray.n; i++) { spray.p[i * 3] += dx; spray.p[i * 3 + 2] += dz; }
}
export function makeSea(scene, lite) {
  setMap();
  const R = lite ? 90 : 150, A = lite ? 96 : 160, p = [0, 0, 0], ix = [];
  for (let i = 1; i <= R; i++) { const r = i / R, q = 1.1 * i + 13000 * r ** 5.2; for (let j = 0; j < A; j++) { const a = (j + (i % 2) * .5) / A * 6.28319; p.push(q * Math.cos(a), 0, q * Math.sin(a)); } }
  for (let j = 0; j < A; j++) ix.push(0, 1 + (j + 1) % A, 1 + j);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < A; j++) { const a = 1 + i * A + j, b = 1 + i * A + (j + 1) % A, c = a + A, d = b + A; ix.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
    vertexShader: `uniform vec4 uW[6]; uniform float uP[6]; uniform float uT,uSea; uniform sampler2D uSdf; uniform vec4 uB; varying vec3 vP; varying float vO; ${WAKE}
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vec2 u=(w.xz-uB.xy)/uB.zw; float v=(texture2D(uSdf,u).r*255.-64.)/191.; float d=v>0.?v*v*400.:0.; float o=.12+.88*smoothstep(10.,340.,d); vO=o;
      float far=1.-smoothstep(500.,2500.,length(position.xz)); float h=0.; for(int i=0;i<6;i++) h+=uW[i].w*sin(dot(uW[i].xy,w.xz)-uW[i].z*uT+uP[i]); w.y+=h*uSea*2.2*o*far+wk(w.xz).x; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP; varying float vO; uniform vec4 uW[6]; uniform float uP[6]; uniform float uSea,uFog,uRain; uniform vec3 uDeep,uShore; uniform sampler2D uSdf,uFoam; uniform vec4 uB; uniform vec2 uCen,uFo; uniform sampler2D uRef; uniform vec4 uLp,uLd,uBl; uniform mat4 uRM; uniform float uRefOn; ${SKY} ${NOISE} ${WAKE}
    float sd(vec2 p){ float v=texture2D(uSdf,(p-uB.xy)/uB.zw).r*255.; return v>=64.?pow((v-64.)/191.,2.)*400.:-(64.-v)/64.*40.; }
    void main(){ vec3 V=cameraPosition-vP; float D=length(V); V/=D; vec2 g=vec2(0.); float st=uSea*2.2*vO;
      for(int i=0;i<6;i++) g+=uW[i].xy*uW[i].w*cos(dot(uW[i].xy,vP.xz)-uW[i].z*uT+uP[i])*st*(1.-smoothstep(300.,1600.,D*(1.+float(i)*.6)));
      vec2 q=vP.xz; float r=1.-smoothstep(40.,900.,D); float e=.35; vec2 a=q*.42+uT*vec2(.35,.22), b=q*1.13-uT*vec2(.28,.41);
      float gu=smoothstep(.28,.72,vn(q*.0065+uT*.012)*.65+vn(q*.021-uT*.02)*.35), ru=(.35+1.15*gu); float n0=vn(a)+.5*vn(b); vec2 nn=vec2(vn(a+vec2(e,0))+.5*vn(b+vec2(e,0))-n0,vn(a+vec2(0,e))+.5*vn(b+vec2(0,e))-n0)/e; { float rn=1.-smoothstep(25.,260.,D); vec2 c2=q*2.7+uT*vec2(-.6,.75), c3=q*vec2(5.1,5.9)-uT*vec2(.9,.5); float z0=vn(c2)+.5*vn(c3); nn+=vec2(vn(c2+vec2(.3,0))+.5*vn(c3+vec2(.3,0))-z0,vn(c2+vec2(0,.3))+.5*vn(c3+vec2(0,.3))-z0)/.3*.75*rn; } g+=nn*(.065+.16*uSea)*r*(.5+vO)*ru; vec2 wv=wk(q); if(uWs.w>.01) g+=vec2(wk(q+vec2(.4,0.)).x-wv.x,wk(q+vec2(0.,.4)).x-wv.x)/.4;
      vec2 b2=q*.045+uT*.03; float m0=vn(b2); g+=vec2(vn(b2+vec2(.3,0))-m0,vn(b2+vec2(0,.3))-m0)*.09*(.4+uSea);
      if(uRain>0.){ vec2 rq=q*1.6; vec2 ri=floor(rq); float t=fract(uT*1.7+hash(ri)); vec2 rd=fract(rq)-.5; float rl=length(rd); g+=rd*sin((rl-t*.6)*38.)*smoothstep(.12,0.,abs(rl-t*.55))*(1.-t)*uRain*1.6*(1.-smoothstep(15.,70.,D)); }
      float foam=0.; vec2 fc=abs(q-uCen); float fe=1.-smoothstep(200.,250.,max(fc.x,fc.y));
      if(fe>0.){ vec2 fu=(q-uFo)/512.; float f0=texture2D(uFoam,fu).r, fx=texture2D(uFoam,fu+vec2(.0014,0)).r, fz=texture2D(uFoam,fu+vec2(0,.0014)).r; g+=vec2(min(fx,1.5)-min(f0,1.5),min(fz,1.5)-min(f0,1.5))*.55*fe; foam=f0*fe; }
      vec3 N=normalize(vec3(-g.x,1.,-g.y)); float d=sd(q); float nv=max(dot(N,V),0.); float F=.02+.98*pow(1.-nv,5.); F=min(F,.72);
      vec3 Rr=reflect(-V,N); Rr.y=abs(Rr.y)+.01+(.03+.16*uSea)*ru*smoothstep(80.,1500.,D); vec3 sky=skyBase(normalize(Rr)); sky=mix(sky,uCloudCol*.85,uCloud*.55*smoothstep(.02,.3,Rr.y));
      float occ=0.; vec2 rx=normalize(Rr.xz+1e-4); float sl=Rr.y/max(length(Rr.xz),.02); float ts[5]; ts[0]=18.; ts[1]=45.; ts[2]=95.; ts[3]=190.; ts[4]=380.;
      for(int i=0;i<5;i++){ float s=sd(q+rx*ts[i]); occ=max(occ,smoothstep(4.,-6.,s)*smoothstep(1.35,.55,sl*ts[i]/(13.+ts[i]*.06))); }
      vec3 shore=uShore*(.75+.5*vn(q*.08+rx*9.)); shore+=vec3(1.,.6,.25)*uNight*.5*step(.62,vn(vec2(dot(q,vec2(-rx.y,rx.x))*.16,3.)))*smoothstep(.2,.8,vn(q*.7+uT));
      sky=mix(sky,shore,occ*.85);
      if(uRefOn>.5){ vec4 rc=uRM*vec4(vP.x,0.,vP.z,1.); vec2 ru=rc.xy/rc.w; float am=1./(1.+D*.006); ru+=vec2(N.x*.5,-abs(N.z)*.0-length(g)*.22)*.32*am; vec3 rr=texture2D(uRef,clamp(ru,.002,.998)).rgb*.5; rr+=texture2D(uRef,clamp(ru+vec2(0.,.006+.02*uSea),.002,.998)).rgb*.25+texture2D(uRef,clamp(ru-vec2(0.,.006+.02*uSea),.002,.998)).rgb*.25; sky=mix(min(rr,vec3(1.5)),sky,.12+.35*smoothstep(.3,1.,uSea)); }
      float sss=max(0.,dot(normalize(vec2(g)+1e-5),-normalize(uSun.xz+1e-5)))*min(length(g)*2.4,1.)*(1.-uCloud*.6)*(1.-uNight); vec3 body=uDeep*(.8+.35*nv+.9*sss)+vec3(.006,.018,.015)*smoothstep(10.,0.,d)*(1.-uNight*.9); vec3 c=mix(body,sky,F);
      vec3 Hh=normalize(V+uSun); c+=uSunCol*(pow(max(dot(N,Hh),0.),420.)*7.+pow(max(dot(N,Hh),0.),60.)*.25)*(1.-uCloud*.85)*(1.-occ);
      float cn=vn(q*.9+uT*.3)*.6+vn(q*2.7-uT*.2)*.4; vec2 fq=q+vec2(vn(q*.7+uT*.1),vn(q*.7+9.-uT*.1))*.45; float r1=1.-abs(2.*vn(fq*1.1)-1.), r2=1.-abs(2.*vn(fq*2.9+3.)-1.), r3=vn(fq*8.); float fn=clamp(r1*r1*.5+r2*r2*.32+r3*.3-.06,0.,1.); float hs=0.; { vec2 r=q-uWk.xy, b=vec2(abs(dot(r,vec2(-uWk.w,uWk.z))),dot(r,uWk.zw)); float hb=uWs.y*(uWs.y>100.?.081:uWs.y>50.?.075:.16), t=clamp(b.y/(uWs.y*.5),-1.,1.); hb*=t>.1?1.-pow((t-.1)/.9,2.2):1.; float hd=length(vec2(max(b.x-hb,0.),max(abs(b.y)-uWs.y*.49,0.))); float sc=clamp(uWs.y*.03,.35,2.2); hs=exp(-hd/(sc*2.2)); foam+=exp(-hd/(sc*.55))*(.55+.2*min(uWs.x,9.)); } foam+=wv.y*.9; float k=smoothstep(.1,1.7,foam*(.25+1.5*fn))*(.3+.7*smoothstep(.2,.8,fn)); 
      k=max(k,smoothstep(2.6,.2,d+cn*2.)*.4*step(-3.,d)); float cap=smoothstep(.42,.8,uSea)*smoothstep(.80,.93,vn(q*.06+uT*.12)*.55+vn(q*.33-uT*.25)*.55)*vO; k=max(k,cap*cn*1.3*(1.-smoothstep(900.,2500.,D)));
      vec3 lit=(uHor*.55+uSunCol*.35*(1.-uCloud*.6))*.95; c*=1.-.5*hs; { float ae=smoothstep(.05,1.3,foam); c=mix(c,(uHor*.3+uSunCol*.3*(1.-uCloud*.6))*vec3(.28,.62,.58),ae*.5*(1.-uNight*.8)); } c=mix(c,lit,clamp(k,0.,.82));
      if(uBl.w>0.){ vec3 l=vP-uBl.xyz; float e=length(l); l/=e; vec3 n=normalize(vec3(-g.x,1.,-g.y)); c+=vec3(.12,.34,1.)*uBl.w/(1.+e*e*.003)*(.12+1.5*pow(max(dot(n,normalize(V-l)),0.),30.)+.5*max(dot(n,-l),0.)); }
      if(uLp.w>0.){ vec3 l=vP-uLp.xyz; float e=length(l); l/=e; float s=smoothstep(uLd.w,mix(uLd.w,1.,.6),dot(l,uLd.xyz))/(1.+e*.012); vec3 n=normalize(vec3(-g.x,1.,-g.y)); c+=vec3(1.,.94,.8)*s*(.16+1.6*pow(max(dot(n,normalize(V-l)),0.),24.)+.9*max(dot(n,-l),0.)); }
      c=airMix(c,vP-cameraPosition,cameraPosition.y,uHor,uFog); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; scene.add(m); return m;
}

export function makeRain(scene) {
  const n = 2600, p = new Float32Array(n * 6), r = [];
  for (let i = 0; i < n; i++) { const x = Math.random() * 60, y = Math.random() * 30, z = Math.random() * 60; p.set([x, y, z, x, y, z], i * 6); r.push(0, 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.Float32BufferAttribute(r, 1));
  const u = { uT: U.uT, uC: { value: V3() }, uWd: { value: new T.Vector2() }, uCol: U.uHor }, m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'attribute float e;uniform float uT;uniform vec3 uC;uniform vec2 uWd;varying float a;void main(){vec3 p=position;p.y-=uT*22.;p.xz+=uWd*uT;p=mod(p-uC,vec3(60.,30.,60.))-vec3(30.,15.,30.)+uC;p-=e*vec3(uWd.x,-22.,uWd.y)*.035;a=e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float a;uniform vec3 uCol;void main(){gl_FragColor=vec4(uCol*1.1,.32*(1.-a*.7));}' }));
  m.frustumCulled = false; m.visible = false; scene.add(m); m.u = u; return m;
}

// ---------- speiling i vannflaten ----------
export class Reflection {
  constructor() { this.rt = new T.WebGLRenderTarget(16, 16, { type: T.HalfFloatType, samples: 0 }); this.cam = new T.PerspectiveCamera(); U.uRef.value = this.rt.texture; }
  size(w, h) { this.rt.setSize(Math.max(16, Math.round(w)), Math.max(16, Math.round(h))); }
  render(r, scene, cam) {
    cam.updateMatrixWorld(); const v = this.cam, p = new T.Vector3().setFromMatrixPosition(cam.matrixWorld), d = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); if (p.y < .05) return;
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z).multiplyScalar(1); v.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.far = cam.far;
    U.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new T.Plane(new T.Vector3(0, 1, 0), .15).applyMatrix4(v.matrixWorldInverse), c = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, q = new T.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(null);
  }
}
// ---------- sjøsprut ----------
export class Spray {
  constructor(scene) { const n = this.n = 420; this.i = 0; this.p = new Float32Array(n * 3).fill(-999); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.s = new Float32Array(n * 2); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('s', new T.BufferAttribute(this.s, 2)); const m = this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uHor: U.uHor, uSunCol: U.uSunCol, uPx: { value: 700 } }, vertexShader: 'attribute vec2 s;varying float a;uniform float uPx;void main(){vec4 q=modelViewMatrix*vec4(position,1.);a=s.y;gl_PointSize=s.x*uPx/max(1.,-q.z);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;uniform vec3 uHor,uSunCol;void main(){vec2 q=gl_PointCoord*2.-1.;float d=max(0.,1.-dot(q,q));gl_FragColor=vec4(uHor*.7+uSunCol*.3,a*d*d);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; scene.add(m); }
  add(x, y, z, vx, vy, vz, k) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.l[i] = 1; this.s[i * 2] = (.25 + Math.random() * .5) * k; }
  update(dt) { this.m.material.uniforms.uPx.value = innerHeight; for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { this.s[i * 2 + 1] = 0; continue; } this.l[i] -= dt * .95; for (let j = 0; j < 3; j++) this.p[i * 3 + j] += this.v[i * 3 + j] * dt; this.v[i * 3 + 1] -= 7.5 * dt; this.s[i * 2] += dt * .7; this.s[i * 2 + 1] = Math.max(0, this.l[i]) * .3 * (this.p[i * 3 + 1] > -.3 ? 1 : 0); } this.g.attributes.position.needsUpdate = this.g.attributes.s.needsUpdate = true; }
}
