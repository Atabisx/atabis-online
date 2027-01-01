// Savaş Sanatları: bütün beceri modüllerinin kullandığı efekt takımı.
// kur(api) fx.js'in yapı taşlarını alır ve modüllere verilen `K` nesnesini döndürür.
// Bütün yüzeyler tek gölgelendirici ailesinden gelir (biçim = MOD); saydamlık "ön çarpımlı"dır:
// aynı yüzeyde hem parlayan ateş hem de arkasını örten koyu duman olabilir, renkler beyaza patlamaz.
import * as THREE from 'three';

const V3 = THREE.Vector3;
// renk takımları: [duman/koyu, gövde, parlak, çekirdek]
export const RENK = {
  kizil: ['#160204', '#a80614', '#ff2a24', '#ffd0a8'], ates: ['#120806', '#b02404', '#ff7a14', '#ffe08a'], kor: ['#0e0504', '#7a1002', '#f04408', '#ffc060'],
  buz: ['#06202e', '#2a86b8', '#8fdcf8', '#f4ffff'], simsek: ['#04102e', '#1546d8', '#4fb0ff', '#eefaff'], yesim: ['#02180f', '#0a8a58', '#38f0a0', '#e8ffe8'],
  toprak: ['#1a120a', '#6a4a2a', '#d89a4a', '#ffe8b0'], mor: ['#0a0420', '#4a18c8', '#9a62ff', '#f0e6ff'], ruzgar: ['#141a20', '#4a6a80', '#a8d4e8', '#ffffff'], altin: ['#1a0e02', '#b0640a', '#ffb82e', '#fff4c8'],
  gok: ['#06141f', '#1b64b0', '#6cc4ff', '#f4feff'], kara: ['#040103', '#3c0614', '#c4122c', '#ff9c84'], ak: ['#0a1c38', '#4a98ea', '#bce6ff', '#ffffff'], akpul: ['#6f9ccc', '#a9cdec', '#e2f4ff', '#ffffff'],
};
const VS = `
varying vec2 vU; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vU=uv; vP=position; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;
const FS = `
uniform float uT,uA,uK,uEr,uOp,uGuc,uYon; uniform vec2 uSc; uniform vec3 r0,r1,r2,r3;
varying vec2 vU; varying vec3 vN; varying vec3 vV; varying vec3 vP;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p,float w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); vec2 a=vec2(mod(i.x,w),i.y), b=vec2(mod(i.x+1.0,w),i.y); return mix(mix(h2(a),h2(b),f.x),mix(h2(a+vec2(0,1)),h2(b+vec2(0,1)),f.x),f.y); }
float fbm(vec2 p,float w){ float s=0.0,a=0.55; for(int i=0;i<OKT;i++){ s+=a*n2(p,w); p=p*2.0+vec2(0.0,17.3); w*=2.0; a*=0.5; } return s; }
vec3 ramp(float h){ vec3 c=mix(r0,r1,smoothstep(0.02,0.36,h)); c=mix(c,r2,smoothstep(0.34,0.68,h)); return mix(c,r3,smoothstep(0.7,1.05,h)); }
void main(){
  float x=vU.x, y=vU.y, h=0.0, a=0.0, op=uOp; float W=floor(uSc.x+0.5);
  float n=fbm(vec2(x*W,y*uSc.y-uT*uYon),W);
#if MOD==0   // alev sütunu: silindir
  float n3=n2(vec2(x*W*2.0+3.0,y*uSc.y*1.7-uT*uYon*1.6),W*2.0); float d=n*1.15+n3*0.3-0.42-y*0.62*uK; float yan=abs(dot(normalize(vN),normalize(vV)));
  a=smoothstep(0.02,0.3,d)*smoothstep(0.0,0.55,yan)*smoothstep(0.0,0.12,y); h=d*1.35+0.22-y*0.25+0.2*yan;
#elif MOD==1 // hilal dalga: x yay boyunca, y iç->dış (dış kenar keskin)
  float u=abs(x-0.5)*2.0, kal=1.0-u*u; float k=smoothstep(1.0-kal,1.0,y); float s=fbm(vec2(x*9.0+uT*0.6,y*2.2-uT*uYon),64.0);
  a=k*smoothstep(1.0,0.965,y)*smoothstep(0.02,0.3,kal)*smoothstep(0.0,0.55,s*0.75+pow(k,1.6)); h=pow(k,3.0)*0.62+s*0.42*k; h+=smoothstep(0.9,0.96,y)*0.16;
#elif MOD==2 // alev duvarı / yaprağı: x en, y boy
  float u=abs(x-0.5)*2.0; float d=n*1.25-0.24-y*uK*(0.72+0.35*u*u); a=smoothstep(0.02,0.24,d)*smoothstep(1.0,0.4,u)*smoothstep(0.0,0.16,y); h=d*1.5+0.16-y*0.15;
#elif MOD==3 // yer halkası: x çevre, y yarıçap (dış kenar keskin)
  float s=fbm(vec2(x*W*1.5,y*1.1-uT*uYon*0.6),W*1.5); float k=pow(y,uK); a=smoothstep(0.08,0.55,k*(0.25+1.25*s))*smoothstep(1.0,0.86-0.12*s,y); h=k*(0.12+1.0*s*s+0.35*n);
#elif MOD==4 // silah izi: x yaş, y kökten uca
  float s=fbm(vec2(x*2.5-uT*2.0,y*7.0),64.0); float b=pow(1.0-x,1.7); a=b*smoothstep(0.0,0.6,y)*smoothstep(1.0,0.94,y)*smoothstep(0.1,0.7,s+b*0.75); h=(0.2+0.8*pow(y,2.2))*b*1.05+s*0.18;
#elif MOD==10 // ince iz: x yaş, ortası parlak
  float w=1.0-abs(y*2.0-1.0); a=pow(w,1.3)*pow(1.0-x,1.5)*(0.5+0.6*fbm(vec2(x*8.0+uT*3.0,y*3.0),64.0)); h=a*1.15;
#elif MOD==5 // enerji küresi / kuyruk
  float yan=abs(dot(normalize(vN),normalize(vV))); a=smoothstep(0.0,0.5,yan)*(0.45+0.55*n); h=pow(yan,1.6)*0.75+n*0.45;
#elif MOD==6 // çarpma parlaması: ışın ışın patlak
  vec2 q=vU*2.0-1.0; float r=length(q), an=atan(q.y,q.x)/6.2832+0.5; float is=pow(n2(vec2(an*22.0,uT*3.0),22.0),2.5); float L=mix(0.28,1.0,is); a=pow(max(0.0,1.0-r/L),1.4); h=a*1.2+smoothstep(0.28,0.0,r)*0.6;
#elif MOD==7 // yer izi: is + çatlaklarda kor
  vec2 q=vU*2.0-1.0; float r=length(q), an=atan(q.y,q.x)/6.2832+0.5; float w=n2(vec2(an*14.0,r*3.0),14.0)*0.55+n2(vec2(an*42.0,r*7.0+3.0),42.0)*0.2; float fr=abs(fract(an*7.0+w*1.1+0.13*sin(r*9.0))-0.5)*2.0; float ct=smoothstep(0.11*(1.15-r),0.0,1.0-fr)*smoothstep(1.0,0.35,r+w*0.25);
  float ck=abs(fract(r*2.6+w*0.9)-0.5)*2.0; ct=max(ct,smoothstep(0.93,1.0,ck)*smoothstep(0.75,0.3,r)*step(0.42,w+0.1)); float is=smoothstep(1.0,0.15,r+w*0.5); float kr=clamp(1.0-uEr*1.3,0.0,1.0);
  a=is*0.72+ct; h=ct*(0.35+0.75*kr)*step(0.01,kr)+is*0.03; op=mix(1.0,uOp,ct*kr); a*=smoothstep(1.0,0.75,uEr);
#elif MOD==8 // girdap / gökyüzü kapısı
  vec2 q=vU*2.0-1.0; float r=length(q), an=atan(q.y,q.x)/6.2832+0.5; float s=fbm(vec2(an*W+r*uSc.y*W*0.35-uT*uYon*0.12*W,r*5.0-uT*0.8),W); a=smoothstep(1.0,0.55,r+0.25*s)*smoothstep(0.04,0.3,r)*smoothstep(0.25,0.75,s+0.25*(1.0-r)); h=s*1.1*smoothstep(1.0,0.2,r)+smoothstep(0.35,0.1,r)*0.6;
#elif MOD==9 // ışık huzmesi: silindir, sürekli dikey akış
  float yan=abs(dot(normalize(vN),normalize(vV))); a=pow(yan,1.5)*(0.35+0.85*n)*smoothstep(0.0,0.02,y)*smoothstep(1.0,0.7,y); h=pow(yan,2.0)*0.75+n*0.42;
#endif
  float e=n2(vU*vec2(13.0,9.0)+7.0,64.0)*0.8+0.12;
#if MOD!=7
  a*=smoothstep(uEr-0.02,uEr+0.12,e+0.02+(1.0-step(0.001,uEr)));
#endif
  a=clamp(a*uA,0.0,1.0); if(a<0.004) discard;
  vec3 c=ramp(clamp(h,0.0,1.2)); gl_FragColor=vec4(c*uGuc*(0.8+0.9*h*h),1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*mix(op,1.0,smoothstep(0.45,0.1,h)*step(0.01,uOp)));
}`;
// ejder derisi, buz ve kaya: hafif, ışık gerektirmeyen yüzeyler (kenar ışığı + sahte güneş)
const KVS = `
varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vS; varying vec2 vU;
attribute float aS;
void main(){ vU=uv; vP=position; vS=aS; vec4 p=vec4(position,1.0); vec3 n=normal;
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_COLOR
  vC=color.rgb;
#else
  vC=vec3(1.0);
#endif
  vec4 mv=modelViewMatrix*p; vW=mv.xyz; vN=normalize(normalMatrix*n); gl_Position=projectionMatrix*mv; }`;
const KFS = `
uniform float uT,uA,uEr,uGuc; uniform vec3 r0,r1,r2,r3; varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vS; varying vec2 vU;
float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 V=normalize(-vW);
#if TUR==0   // buz kristali: düz yüzler, iç ışık, kenar parıltısı
  vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); float fr=pow(1.0-abs(dot(N,V)),2.2), g=n3(vP*vec3(9.0,3.0,9.0)); float sp=pow(max(0.0,dot(reflect(-V,N),normalize(vec3(0.4,0.8,0.5)))),24.0);
  float ck=smoothstep(0.06,0.0,abs(n3(vP*vec3(6.0,2.6,6.0)+2.0)-0.5)); vec3 c=mix(r1*0.28,r1*1.1,smoothstep(0.0,0.7,vP.y)*(0.5+0.8*g)); c=mix(c,r2,0.55*smoothstep(0.55,1.1,vP.y)+0.3*fr)*(0.55+0.6*max(0.0,dot(N,normalize(vec3(0.3,0.7,0.5)))))+r3*(fr*0.42+sp*1.5)+r2*ck*0.4; float a=0.9;
#elif TUR==1 // ejder derisi: köşe rengi + pul + içten yanan damar
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float fr=pow(1.0-abs(dot(N,V)),2.4), L=0.35+0.65*max(0.0,dot(N,normalize(vec3(0.3,0.85,0.4))));
  float lum=dot(vC,vec3(0.3,0.5,0.2)); float d=n3(vP*11.0+vec3(0.0,0.0,uT*2.6)); float pul=1.0;
#ifdef GOVDE
  vec2 q=vec2(vU.x*14.0,vU.y*70.0); q.x+=0.5*mod(floor(q.y),2.0); vec2 f=fract(q)-vec2(0.5,0.0); pul=smoothstep(0.62,0.1,length(f*vec2(1.0,0.75))); d=n3(vec3(vU.x*7.0,vU.y*30.0+uT*3.0,1.0)); lum=0.12+0.2*pul;
#endif
  vec3 c=mix(r0*1.5,r1,lum*2.0)*L*(0.45+0.75*pul); c+=r2*smoothstep(0.58,0.78,d)*(1.15-0.6*pul); c+=r2*fr*0.95+r3*fr*fr*0.45; c+=r3*smoothstep(0.55,0.8,lum)*0.35*L; float a=1.0;
#else        // kaya: düz yüzler, altta kor
  vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); float L=0.3+0.7*max(0.0,dot(N,normalize(vec3(0.3,0.85,0.4)))); vec3 c=(vec3(0.085,0.07,0.06)+r1*0.12)*(0.6+0.9*n3(vP*4.0))*L*1.5+r2*pow(n3(vP*2.6+4.0),5.0)*2.2*(1.0-uEr); float a=1.0;
#endif
  float e=n3(vP*4.0+3.0)*0.85+0.1-uEr; if(uEr>0.001&&e<0.0) discard; if(uEr>0.001) c+=r3*smoothstep(0.1,0.0,e)*1.6;
  gl_FragColor=vec4(c*uGuc,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb,a*uA);
}`;
// yumuşak duman: tek çizimde bütün bulutlar, her biri kameraya bakar
const DVS = `
attribute vec4 aB; attribute vec4 aC; varying vec2 vU; varying vec4 vC; varying float vT; uniform float uT;
void main(){ vU=position.xy; vC=aC; vT=aB.w; float r=aB.w*6.28+uT*0.35*(fract(aB.w*7.0)-0.5)*4.0; vec2 q=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy; vec4 mv=viewMatrix*vec4(instanceMatrix[3].xyz,1.0); mv.xy+=q*aB.x; gl_Position=projectionMatrix*mv; vec4 on=projectionMatrix*vec4(mv.xy,min(mv.z+aB.x*1.1,-0.3),1.0); gl_Position.z=on.z/on.w*gl_Position.w; }`;
const DFS = `
varying vec2 vU; varying vec4 vC; varying float vT;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ float r=length(vU); vec2 q=vU*2.2+vT*31.0; float n=n2(q)*0.6+n2(q*2.3+5.0)*0.4; float a=smoothstep(1.0,0.1,r+n*0.55-0.1); if(a*vC.a<0.004) discard; gl_FragColor=vec4(vC.rgb*(0.55+0.6*n+0.25*vU.y),1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 gl_FragColor.a=a*vC.a; }`;

export function kur(A) {
  const { emit, addFx, later, flash, shakeCam, rnd, qn, groundFn, LOW } = A;
  const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), yum = (x) => { x = c01(x); return x * x * (3 - 2 * x); }, cik = (x, p = 3) => 1 - Math.pow(1 - c01(x), p);
  const GEO = {}, paylas = (ad, f) => GEO[ad] || (GEO[ad] = Object.assign(f(), { userData: { shared: true } }));
  const col = (r) => (Array.isArray(r) ? r : RENK[r]).map((x) => new THREE.Color(x));

  // ---------- malzemeler ----------
  function yuzey(mod, renk, o = {}) {
    const [a, b, c, d] = col(renk);
    return new THREE.ShaderMaterial({ defines: { MOD: mod, OKT: LOW ? 2 : 3 }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: o.side || THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: { value: Math.random() * 9 }, uA: { value: o.a == null ? 1 : o.a }, uK: { value: o.k == null ? 1 : o.k }, uEr: { value: 0 }, uOp: { value: o.op == null ? 0.55 : o.op }, uGuc: { value: o.guc || 1.25 }, uYon: { value: o.hiz == null ? 1.6 : o.hiz }, uSc: { value: new THREE.Vector2(o.sx || 6, o.sy || 2.4) }, r0: { value: a }, r1: { value: b }, r2: { value: c }, r3: { value: d } } });
  }
  function kati(tur, renk, o = {}) {
    const [a, b, c, d] = col(renk), df = { TUR: tur }; if (o.govde) df.GOVDE = 1;
    return new THREE.ShaderMaterial({ defines: df, vertexShader: KVS, fragmentShader: KFS, vertexColors: !!o.vc, transparent: true, side: o.side || THREE.FrontSide,
      uniforms: { uT: { value: 0 }, uA: { value: 1 }, uEr: { value: 0 }, uGuc: { value: o.guc || 1.2 }, r0: { value: a }, r1: { value: b }, r2: { value: c }, r3: { value: d } } });
  }
  const mesh = (geo, mat, sira = 6) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = sira; m.frustumCulled = false; return m; };
  const yer = (x, z) => groundFn(x, z);

  // ---------- geometriler ----------
  const silindir = () => paylas('sil', () => new THREE.CylinderGeometry(1, 1, 1, LOW ? 18 : 28, 6, true).translate(0, 0.5, 0));
  const kup = () => paylas('kare', () => new THREE.PlaneGeometry(2, 2));
  const yerKare = () => paylas('yerkare', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
  const kure = () => paylas('kure', () => new THREE.SphereGeometry(1, LOW ? 16 : 26, LOW ? 10 : 16));
  const halkaGeo = (ic) => paylas('halka' + ic, () => serit(LOW ? 60 : 84, 3, (u, v) => { const a = u * 6.28319, r = ic + (1 - ic) * v; return [Math.sin(a) * r, 0, Math.cos(a) * r]; }));
  // hilal: dış yarıçap 1, merkezi arkada; +z ileri. (u boyunca açı, v içten dışa)
  const hilalGeo = (ac = 2.3, kal = 0.62) => paylas(`hilal${ac}_${kal}`, () => serit(LOW ? 24 : 40, 6, (u, v) => { const a = (u - 0.5) * ac, r = 1 - kal * (1 - v); return [Math.sin(a) * r, 0.06 * Math.sin(v * 3.1), Math.cos(a) * r - 0.55]; }));
  function serit(nu, nv, f) {   // f(u,v) -> [x,y,z]
    const p = [], uv = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const kristalGeo = () => paylas('kristal', () => { const g = new THREE.CylinderGeometry(0.115, 0.16, 0.72, 6, 1, true).translate(0, 0.36, 0), t = new THREE.ConeGeometry(0.115, 0.3, 6, 1, true).translate(0.0, 0.87, 0); return birlestir([g, t]); });
  const kayaGeo = () => paylas('kaya', () => { const g = new THREE.DodecahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 5 + p.getZ(i) * 3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } return g; });
  function birlestir(L) { const P = [], N = [], U = [], I = []; let o = 0; for (const g of L) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); I.push(...Array.from(g.index.array, (x) => x + o)); o += g.attributes.position.count; g.dispose(); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); r.setIndex(I); return r; }

  // ---------- duman havuzu ----------
  const DN = LOW ? 40 : 90; let dm = null, dn = 0; const DP = [];
  function dumanKur() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(DN * 4), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(DN * 4), 4)); g.userData.shared = true;
    dm = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: DVS, fragmentShader: DFS, transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } } }), DN); dm.count = 0; dm.frustumCulled = false; dm.renderOrder = 4; dm.visible = false;
  }
  const _m = new THREE.Matrix4(), _c = new THREE.Color();
  function duman(x, y, z, o = {}) {
    if (!dm) dumanKur(); if (dm.parent !== A.scene()) { A.scene().add(dm); }
    if (DP.length >= DN) DP.shift();
    _c.set(o.renk || '#1a1412'); DP.push({ x, y: y + yer(x, z), z, vx: o.vx || 0, vy: o.vy == null ? 0.8 : o.vy, vz: o.vz || 0, s: o.boy || 1, g: o.gen == null ? 1.6 : o.gen, a: o.a == null ? 0.5 : o.a, t: 0, d: o.sure || 1.2, r: Math.random(), c: [_c.r, _c.g, _c.b] });
    if (!dn) { dn = 1; addFx(null, 1e9, (k, dt, e) => {
      dm.material.uniforms.uT.value += dt; const B = dm.geometry.attributes.aB, C = dm.geometry.attributes.aC; let n = 0;
      for (let i = DP.length - 1; i >= 0; i--) { const p = DP[i]; p.t += dt; const u = p.t / p.d; if (u >= 1) { DP.splice(i, 1); continue; } const f = 1 - 1.6 * dt; p.vx *= f; p.vz *= f; p.vy *= 1 - 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      for (const p of DP) { const u = p.t / p.d; _m.makeTranslation(p.x, p.y, p.z); dm.setMatrixAt(n, _m); B.setXYZW(n, p.s * (1 + p.g * cik(u, 2)), 0, 0, p.r); C.setXYZW(n, ...p.c, p.a * Math.min(1, u * 9) * (1 - u) * (1 - u * 0.4)); n++; }
      dm.count = n; dm.visible = n > 0; if (n) { B.needsUpdate = C.needsUpdate = true; dm.instanceMatrix.needsUpdate = true; } else { dn = 0; e.dur = e.t; }
    }, { onEnd: () => { dn = 0; } }); }
  }
  const dumanHalka = (x, z, r, n, o = {}) => { n = qn(n); for (let i = 0; i < n; i++) { const a = (i + Math.random()) / n * 6.283, s = o.hiz || 5; duman(x + Math.sin(a) * r, o.y || 0.35, z + Math.cos(a) * r, { vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: rnd(0.3, 1.1), boy: rnd(0.5, 1.0), sure: rnd(0.8, 1.5), a: 0.42, ...o }); } };

  // ---------- uçuşan parçalar (kaya / buz kırığı): tek çizim ----------
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
  function parcalar(x, z, n, o = {}) {
    n = qn(n); const buz = o.tur === 'buz', mat = kati(buz ? 0 : 2, o.renk || (buz ? 'buz' : 'toprak'), { guc: 1.1 }), m = new THREE.InstancedMesh(buz ? kristalGeo() : kayaGeo(), mat, n), L = [], R = o.r || 0.6; m.frustumCulled = false; m.renderOrder = 3;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = rnd(0.3, 1) * (o.hiz || 6), q = R * Math.sqrt(Math.random()), b = (o.boy || 0.2) * rnd(0.45, 1.4); L.push({ x: Math.sin(a) * q, y: rnd(0.1, o.h || 0.4), z: Math.cos(a) * q, vx: Math.sin(a) * s, vy: rnd(0.4, 1) * (o.yuk || 7), vz: Math.cos(a) * s, a: Math.random() * 6, b: Math.random() * 6, wa: rnd(-9, 9), wb: rnd(-9, 9), s: b }); }
    const g = new THREE.Group(); g.position.set(x, 0, z); g.add(m); const dur = o.sure || 1.6;
    addFx(g, dur, (k, dt) => {
      const kuc = 1 - yum((k - 0.7) / 0.3);
      L.forEach((q, i) => { q.vy -= 21 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.s * 0.4) { q.y = q.s * 0.4; q.vy = Math.abs(q.vy) > 2.5 ? -q.vy * 0.35 : 0; q.vx *= 0.55; q.vz *= 0.55; q.wa *= 0.4; q.wb *= 0.4; } q.a += q.wa * dt; q.b += q.wb * dt; m.setMatrixAt(i, _m.compose(_p.set(q.x, q.y, q.z), _q.setFromEuler(_e.set(q.a, q.b, 0)), _s.setScalar(q.s * (buz ? 1.6 : 1) * Math.max(0.001, kuc)))); });
      m.instanceMatrix.needsUpdate = true;
    }, { onEnd: () => m.dispose() });
  }

  // ---------- hazır parçalar ----------
  // yerde çatlak ve is izi
  function yerIzi(x, z, r, renk, dur = 2.6, o = {}) {
    const mat = yuzey(7, renk, { op: 0.35, guc: o.guc || 1.5 }), m = mesh(yerKare(), mat, 2), g = new THREE.Group(); m.rotation.y = Math.random() * 6; g.add(m); m.position.y = 0.05; g.position.set(x, 0, z); mat.polygonOffset = true; mat.polygonOffsetFactor = -2;
    addFx(g, dur, (k, dt, e) => { const b = r * (0.35 + 0.65 * cik(e.t / 0.16)); m.scale.set(b, 1, b); mat.uniforms.uEr.value = k; });
  }
  // genişleyen yer halkası
  function halka(x, z, r, renk, dur = 0.55, o = {}) {
    const mat = yuzey(3, renk, { k: o.k || 2.6, op: o.op == null ? 0.3 : o.op, sx: 14, sy: 2, hiz: 0.8, guc: o.guc || 1.3 }), m = mesh(halkaGeo(o.ic == null ? 0.45 : o.ic), mat, 3), g = new THREE.Group(); m.position.y = o.y || 0.12; g.add(m); g.position.set(x, 0, z);
    addFx(g, dur, (k, dt, e) => { const b = r * (0.12 + 0.88 * cik(k, 2.6)); m.scale.set(b, 1, b); mat.uniforms.uT.value += dt; mat.uniforms.uA.value = (o.a || 1) * (1 - k * k); if (o.takip) g.position.set(o.takip.x, 0, o.takip.z); });
  }
  // genişleyen alçak duvar (şok dalgasının gövdesi)
  function dalgaDuvar(x, z, r, h, renk, dur = 0.6, o = {}) {
    const mat = yuzey(0, renk, { k: 1.5, sx: 18, sy: 1.3, hiz: o.hiz || 1.2, op: o.op == null ? 0.7 : o.op, guc: o.guc || 1.2 }), m = mesh(silindir(), mat, 5), g = new THREE.Group(); g.add(m); g.position.set(x, 0, z);
    addFx(g, dur, (k, dt) => { const b = r * (0.1 + 0.9 * cik(k, 2.4)); m.scale.set(b, h * Math.sin(Math.min(1, k * 2.2 + 0.25) * 1.57) * (1 - 0.6 * k), b); mat.uniforms.uT.value += dt; mat.uniforms.uA.value = 1 - Math.pow(k, 2.2); });
  }
  // alev / enerji sütunu
  function sutun(x, z, r, h, renk, dur, o = {}) {
    const g = new THREE.Group(), L = []; g.position.set(x, 0, z);
    for (const [rr, hh, kk, gg, op] of o.isik ? [[1, 1, 0, 0.8, 0.25], [0.36, 1, 0, 0.7, 0.2]] : [[1, 1, 1.0, 1, o.op == null ? 0.75 : o.op], [0.62, 0.86, 1.05, 1.35, 0.3]]) { const mat = yuzey(o.isik ? 9 : 0, renk, { k: kk, sx: 5, sy: o.isik ? 1.4 : 2.2, hiz: (o.hiz || 2.6) * (rr < 1 ? 1.3 : 1), guc: gg * (o.guc || 1.25), op, a: o.a }), m = mesh(silindir(), mat, rr < 1 ? 7 : 6); m.userData = { rr, hh }; g.add(m); L.push(m); }
    addFx(g, dur, (k, dt, e) => {
      const up = cik(e.t / (o.cik || 0.22), 2.4), son = c01((e.t - dur + (o.son || 0.45)) / (o.son || 0.45)), w = 1 + 0.12 * Math.sin(e.t * 22) + 0.35 * (1 - c01(e.t / 0.25));
      for (const m of L) { const { rr, hh } = m.userData, u = m.material.uniforms; m.scale.set(r * rr * w * (1 - 0.35 * son), Math.max(0.01, h * hh * up * (1 + 0.15 * son)), r * rr * w * (1 - 0.35 * son)); m.rotation.y += dt * (rr < 1 ? -2.2 : 1.6); u.uT.value += dt; u.uEr.value = son * 0.95; if (o.isik) u.uA.value = (o.a || 1) * (1 - son * 0.5); }
      if (o.her) o.her(e.t, dt, up);
    });
  }
  // çarpma: doğru noktada patlak + yön kıvılcımı + küçük halka
  const _w = new V3();
  function carp(t, renk, o = {}) {
    const p = t.canli || t, x = p.x, z = p.z, y = (o.y || 1.15), b = o.boy || 1, C = RENK[renk], f = o.yon, mat = yuzey(6, renk, { op: 0, guc: 1.7 }), m = mesh(kup(), mat, 9), g = new THREE.Group(); g.position.set(x, 0, z); m.position.y = y; m.rotation.z = Math.random() * 6; g.add(m);
    addFx(g, 0.26, (k, dt) => { m.quaternion.copy(A.camera().quaternion); m.scale.setScalar(b * (0.7 + 1.1 * cik(k))); mat.uniforms.uA.value = 1 - k * k; });
    const n = qn(16 * b); for (let i = 0; i < n; i++) { const a = f == null ? Math.random() * 6.283 : f + rnd(-0.75, 0.75), s = rnd(3, 11) * b; emit(x, y + rnd(-0.3, 0.3), z, { vx: Math.sin(a) * s, vy: rnd(-0.5, 5), vz: Math.cos(a) * s, color: C[1 + i % 3], size: rnd(0.08, 0.2), life: rnd(0.25, 0.6), drag: 1.6, gravity: 9 }); }
    flash(x, y, z, C[2], 40 * b, 0.25); if (o.duman !== false) duman(x, y, z, { renk: o.dumanRenk || C[0], boy: 0.6 * b, a: 0.45, sure: 0.8 });
  }
  // silah izi: gerçek silahın kabzası ve ucu örneklenir, arası düzgünleştirilir
  function silahIzi(caster, renk, t0, t1, o = {}) {
    const w = caster && caster.wMesh; if (!w || !w.parent) return; const N = 72, om = o.omur || 0.2, mat = yuzey(4, renk, { op: 0.15, guc: o.guc || 1.5 }), geo = serit(N - 1, 4, () => [0, 0, 0]), m = mesh(geo, mat, 8), S = [], g = new THREE.Group(); g.add(m); const P = geo.attributes.position, U = geo.attributes.uv, a = new V3(), b = new V3(), da = new V3(), db = new V3(); let oy = 0;
    addFx(g, t1 + om + 0.05, (k, dt, e) => {
      mat.uniforms.uT.value += dt; for (const s of S) s.t += dt; while (S.length && S[S.length - 1].t > om) S.pop();
      if (e.t >= t0 && e.t <= t1 && w.parent) {
        w.updateWorldMatrix(true, false); a.set(0, o.kok || 0.3, 0); w.localToWorld(a); b.set(0, o.uc || 1.06, 0); w.localToWorld(b); const pr = S[0];
        if (pr) {   // iki örnek arası: kabza düz, namlu yönü küresel ara değer (hızlı savuruşta da yay düzgün kalır)
          da.subVectors(pr.b, pr.a); db.subVectors(b, a); const la = da.length(), lb = db.length(); da.divideScalar(la || 1); db.divideScalar(lb || 1); const an = Math.acos(Math.max(-1, Math.min(1, da.dot(db)))), n = Math.min(9, Math.floor(Math.max(an / 0.13, pr.a.distanceTo(a) / 0.25))), sn = Math.sin(an) || 1;
          for (let i = 1; i <= n; i++) { const u = i / (n + 1), p = pr.a.clone().lerp(a, u), k0 = an < 0.01 || an > 3.1 ? 1 - u : Math.sin((1 - u) * an) / sn, k1 = an < 0.01 || an > 3.1 ? u : Math.sin(u * an) / sn, d = da.clone().multiplyScalar(k0).addScaledVector(db, k1).multiplyScalar(la + (lb - la) * u); S.unshift({ a: p, b: d.add(p), t: dt * (1 - u) }); }
        }
        S.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (o.kivilcim !== false) for (let i = 0; i < qn(2); i++) emit(b.x, b.y - yer(b.x, b.z), b.z, { vx: rnd(-1, 1), vy: rnd(-0.3, 1.4), vz: rnd(-1, 1), color: RENK[renk][2 + (i & 1)], size: rnd(0.07, 0.15), life: 0.35, drag: 2 });
      }
      const n = Math.min(N, S.length); m.visible = n > 1; oy = g.parent ? g.parent.position.y : 0; if (n < 2) return;
      for (let i = 0; i < N; i++) { const s = S[Math.min(i, n - 1)], ag = Math.min(1, s.t / om); for (let j = 0; j <= 4; j++) { const v = j / 4, ix = j * N + i; P.setXYZ(ix, s.a.x + (s.b.x - s.a.x) * v, s.a.y + (s.b.y - s.a.y) * v - oy, s.a.z + (s.b.z - s.a.z) * v); U.setXY(ix, i >= n ? 1 : ag, v); } }
      P.needsUpdate = U.needsUpdate = true;
    });
  }
  // yıldırım: kameraya bakan şerit, 45 ms'de bir yeniden kırılır; dalları vardır
  const YFS = `uniform vec3 r1,r2,r3; uniform float uA; varying vec2 vU; void main(){ float u=abs(vU.y*2.0-1.0); float c=smoothstep(0.24,0.05,u), g=pow(1.0-u,2.6); vec3 k=r1*g*0.75+r2*g*g*1.0+r3*c*1.35; gl_FragColor=vec4(k*vU.x*uA,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 gl_FragColor.a=0.0; }`;
  function yildirim(al, be, dur, renk = 'simsek', o = {}) {
    const [, r1, r2, r3] = col(renk), mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: YFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { r1: { value: r1 }, r2: { value: r2 }, r3: { value: r3 }, uA: { value: 1 } } });
    const M = 640, geo = new THREE.BufferGeometry(), P = new Float32Array(M * 3), U = new Float32Array(M * 2), I = []; for (let i = 0; i < M / 4; i++) { const a = i * 4; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I); const m = mesh(geo, mat, 9), g = new THREE.Group(); g.add(m); const a = new V3(), b = new V3(), d = new V3(), s = new V3(), kam = new V3(); let nx = 0, n = 0;
    const yol = (p, q, sap, der) => { let L = [p.clone(), q.clone()]; for (let k = 0; k < der; k++) { const R = [L[0]]; for (let i = 1; i < L.length; i++) { const o2 = L[i - 1].clone().lerp(L[i], rnd(0.4, 0.6)), l = L[i - 1].distanceTo(L[i]) * sap; o2.x += rnd(-l, l); o2.y += rnd(-l, l) * 0.8; o2.z += rnd(-l, l); R.push(o2, L[i]); } L = R; } return L; };
    const ciz = (L, w, gl) => { for (let i = 0; i < L.length - 1 && n < M / 4 - 1; i++) { d.subVectors(L[i + 1], L[i]); s.subVectors(kam, L[i]).cross(d).normalize().multiplyScalar(w * (1 - 0.35 * i / L.length)); const v = n * 4, uz = Math.min(0.5, w * 0.3 / (d.length() || 1)); [[L[i], 1, 1], [L[i], -1, 0], [L[i + 1], 1, 1], [L[i + 1], -1, 0]].forEach(([p, k, vv], j) => { const e2 = j < 2 ? -uz : uz; P[(v + j) * 3] = p.x + s.x * k + d.x * e2; P[(v + j) * 3 + 1] = p.y + s.y * k + d.y * e2; P[(v + j) * 3 + 2] = p.z + s.z * k + d.z * e2; U[(v + j) * 2] = gl; U[(v + j) * 2 + 1] = vv; }); n++; } };
    addFx(g, dur, (k, dt, e) => { mat.uniforms.uA.value = (k < 0.7 ? rnd(0.8, 1.15) : (1 - k) / 0.3) * (o.a || 1); if (e.t < nx) return; nx = e.t + 0.045; n = 0; const oy = g.parent.position.y; al(a); be(b); a.y -= oy; b.y -= oy; kam.copy(A.camera().position); kam.y -= oy; const w = o.en || 0.3, L = yol(a, b, 0.17, a.distanceTo(b) > 4 ? 5 : 4); ciz(L, w, 1); ciz(yol(a, b, 0.24, 4), w * 0.45, 0.6);
      for (let i = 0; i < (o.dal == null ? 3 : o.dal); i++) { const p = L[2 + Math.floor(Math.random() * (L.length - 4))]; ciz(yol(p, p.clone().add(_w.set(rnd(-1.3, 1.3), rnd(-1.1, 0.7), rnd(-1.3, 1.3))), 0.26, 3), w * 0.42, 0.65); } geo.setDrawRange(0, n * 6); geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; });
  }
  // ilk kullanımda takılmasın diye bütün gölgelendiriciler önceden derlenir
  let hazir = false;
  function hazirla() {
    const r = A.renderer(), sc = A.scene(), cm = A.camera(); if (hazir || !r || !sc || !cm) return; hazir = true; const g = new THREE.Group(); g.visible = true;
    for (let i = 0; i < 11; i++) g.add(mesh(kup(), yuzey(i, 'ates'))); g.add(new THREE.InstancedMesh(kristalGeo(), kati(0, 'buz'), 1), new THREE.InstancedMesh(kayaGeo(), kati(2, 'kor'), 1), mesh(kure(), kati(1, 'kizil', { govde: true, side: THREE.DoubleSide }))); if (!dm) dumanKur(); g.add(dm);
    g.position.y = -999; sc.add(g); try { (r.compileAsync ? r.compileAsync(g, cm, sc) : Promise.resolve(r.compile(g, cm, sc))).catch(() => {}).then(() => { sc.remove(g); }); } catch (e) { sc.remove(g); }
    A.fxModel('ejder_basi', () => {});
  }
  return { ...A, THREE, V3, RENK, c01, yum, cik, yuzey, kati, mesh, yer, silindir, kup, yerKare, kure, halkaGeo, hilalGeo, serit, kristalGeo, kayaGeo, duman, dumanHalka, parcalar, yerIzi, halka, dalgaDuvar, sutun, carp, silahIzi, yildirim, hazirla };
}
// ---------- poz yardımcıları: r(kemik, eksen, açı) ----------
// eksen: 'r' sağ (kol + = öne-yukarı, gövde - = öne eğil), 'f' ileri (sağ kol - = yana aç), 'u' yukarı (dönüş)
export const ara = (t, a, b) => { t = (t - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const tut = (t, a, b, c, d) => ara(t, a, b) * (1 - ara(t, c, d));   // a-b arası girer, c-d arası çıkar
export function comel(r, k) { r('upL', 'r', 0.75 * k); r('legL', 'r', -1.35 * k); r('upR', 'r', 0.5 * k); r('legR', 'r', -1.1 * k); }                       // iki diz bükülür
export function hamle(r, k) { r('upL', 'r', 0.95 * k); r('legL', 'r', -0.95 * k); r('upR', 'r', -0.55 * k); r('legR', 'r', -0.35 * k); }                    // sol ayak önde, uzun adım
