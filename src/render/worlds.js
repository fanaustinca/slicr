// The worlds: a painted shader backdrop, an island under the cube, and living things around it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NOISE } from './glsl.js';
import { LOOK } from './blocks.js';
import { P } from './fx.js';
import { emberBg, clockBg, xmasBg, newyearBg, buildEmber, buildClock, buildXmas, buildNewYear } from './worlds2.js';
import { dunesBg, stormBg, glowBg, voltBg, auroraBg, buildDunes, buildStorm, buildGlow, buildVolt, buildAurora } from './worlds3.js';

const cols = (...a) => a.map((c) => new THREE.Color(c));
export const THEMES = {
  classic: { look: LOOK.glass, colors: cols('#1d6bff', '#08b8ac', '#35c24c', '#ffb31f', '#ff7a1c', '#ec3318', '#4a46ee'), env: ['#8fc4ff', '#1b3a66', '#050b18'], accent: '#6fc3ff', key: '#fff1dc', hemi: ['#9cc8ff', '#16243a'], water: 0, bloom: 0.42 },
  forest: { look: LOOK.amber, colors: cols('#1c9e55', '#f39a12', '#83b81d', '#128f7e', '#e0651a', '#cf3414', '#2f8fd6'), env: ['#ffe9a8', '#3c6a3c', '#0d1c10'], accent: '#c8f07a', key: '#ffe2a0', hemi: ['#d8f0b0', '#1c2a16'], water: 0, bloom: 0.4 },
  ocean: { look: LOOK.liquid, colors: cols('#0c66dc', '#0899a8', '#1fa76c', '#e0562a', '#e0a02c', '#3a3fd0', '#7ab024'), env: ['#5aa6bc', '#0d4666', '#021a33'], soft: 0.45, accent: '#7df3ff', key: '#c8f6ff', hemi: ['#5fb4cc', '#0a3350'], water: 0.6, caustic: 0.02, bloom: 0.24 },
  space: { look: LOOK.galaxy, colors: cols('#1f6dff', '#10cdfb', '#26e07c', '#ffbc1f', '#ff6420', '#6b4dff', '#a9c0ee'), env: ['#7fb0cf', '#16284e', '#02030c'], accent: '#8fb2ff', key: '#dfe8ff', hemi: ['#7f9cff', '#0a0c20'], water: 0, bloom: 0.6 },
  ember: { look: LOOK.lava, colors: cols('#ff7a1c', '#ffc02a', '#d9301a', '#2f9ac0', '#8f9c2c', '#e9d9a8', '#4f66d8'), env: ['#ffb27a', '#5a2420', '#120a10'], accent: '#ffa04a', key: '#ffc08a', hemi: ['#ff9a5a', '#2a1418'], water: 0, bloom: 0.42 },
  clock: { look: LOOK.clockwork, colors: cols('#f0a020', '#0fb39c', '#d8560f', '#2f8ce8', '#7cba1e', '#c9a25a', '#c42c12'), env: ['#ffe6b0', '#2c5f60', '#08191d'], accent: '#ffd27a', soft: 0.55, key: '#ffe4b4', hemi: ['#ffe0a8', '#123238'], water: 0, bloom: 0.4 },
  xmas: { look: LOOK.snowglobe, colors: cols('#e02c1c', '#189c4c', '#f2b22a', '#2f86ee', '#0f9c94', '#ff7a24', '#8fb8e8'), env: ['#9cc0ea', '#204a80', '#07142c'], accent: '#a8dcff', soft: 0.55, key: '#cfe0ff', hemi: ['#6f9ce0', '#14244a'], water: 0, bloom: 0.36 },
  newyear: { look: LOOK.firework, colors: cols('#2468ff', '#ffc030', '#12c4d6', '#48d468', '#ff6c24', '#6858f4', '#b8c8f0'), env: ['#a8c4ff', '#22386e', '#040818'], accent: '#ffd680', soft: 0.55, key: '#ffeccc', hemi: ['#88a8ff', '#141c40'], water: 0, bloom: 0.45 },
  dunes: { look: LOOK.sandart, colors: cols('#e08a24', '#1b86b4', '#c43f18', '#2f9a5a', '#f0bc3c', '#2c58cc', '#a8622a'), env: ['#ffd9a0', '#70452a', '#24150f'], accent: '#ffcf70', soft: 0.5, key: '#ffe0ac', hemi: ['#ffd09a', '#3a1f14'], water: 0, bloom: 0.3 },
  storm: { look: LOOK.stormglass, colors: cols('#2f72f0', '#f0b628', '#1fb0c4', '#8fa4cc', '#e86e24', '#5458e0', '#3cb470'), env: ['#b0c8e4', '#2c3c5c', '#0a101e'], accent: '#a8d4ff', soft: 0.5, key: '#e4eeff', hemi: ['#8fa8cc', '#1a2236'], water: 0, bloom: 0.32 },
  glow: { look: LOOK.glowcap, colors: cols('#12b890', '#f0942a', '#2f78f0', '#6cc83c', '#e0551f', '#1898cc', '#d4cc50'), env: ['#7fe8d0', '#12403e', '#030f12'], accent: '#7dffd0', soft: 0.45, key: '#d8fff0', hemi: ['#5fc8b0', '#0a2028'], water: 0, bloom: 0.36 },
  volt: { look: LOOK.circuit, colors: cols('#16a8f4', '#ffb81c', '#26d484', '#ff641c', '#3f62ff', '#b8c8f0', '#12c8bc'), env: ['#7fb8ff', '#1a2a58', '#04060f'], accent: '#5fe0ff', soft: 0.45, key: '#dceaff', hemi: ['#6f94e0', '#0c1430'], water: 0, bloom: 0.36 },
  aurora: { look: LOOK.northern, colors: cols('#22c48a', '#2b86f0', '#e8ac34', '#16b4cc', '#6672f0', '#e8682c', '#a0ccec'), env: ['#b8f0e0', '#1c4a68', '#06121f'], accent: '#9dffd8', soft: 0.5, key: '#dcfff4', hemi: ['#8fd0d8', '#10283c'], water: 0, bloom: 0.34 },
};

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HEAD = `varying vec2 vUv; uniform float uTime,uAsp,uYaw,uPitch,uEnergy; uniform vec2 uNow; uniform vec3 uA,uB,uC,uD; ${NOISE}`;
export const bgMat = (body, pal) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: HEAD + body,
  uniforms: { uTime: { value: 0 }, uAsp: { value: 1 }, uYaw: { value: 0 }, uPitch: { value: 0 }, uEnergy: { value: 0 }, uNow: { value: new THREE.Vector2() }, uA: { value: new THREE.Color(pal[0]) }, uB: { value: new THREE.Color(pal[1]) }, uC: { value: new THREE.Color(pal[2]) }, uD: { value: new THREE.Color(pal[3]) } } });

// Classic: folds of lit silk under a low sun. The colours drift as the player levels up.
export const CLASSIC_PALS = [
  ['#040b1c', '#0b3a78', '#1f86c9', '#ffb95a'], ['#03110f', '#07504f', '#1aa592', '#ffd27a'], ['#0a0a22', '#26308c', '#4d7bf0', '#8fe6ff'],
  ['#120a04', '#6b3108', '#d97a1c', '#ffe08a'], ['#03120a', '#0b5230', '#3cab52', '#f0e27a'], ['#0b0710', '#3b1c50', '#4668d8', '#ffb066'],
].map((p) => p.map((c) => new THREE.Color(c)));
const classicBg = () => bgMat(`void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime*.05;
  vec2 sun=vec2(.38*uAsp*.5+sin(uYaw)*.10,.30); float sd=length(p-sun);
  vec3 c=mix(uB*.55,uA,smoothstep(.55,-.2,p.y))+uC*.16*smoothstep(-.1,.6,p.y);
  c+=uD*(smoothstep(.115,.108,sd)*.75+exp(-sd*4.2)*.42);
  for(int i=0;i<6;i++){ float f=float(i); float k=f/5.; float x=p.x*(1.1-.1*f)+uYaw*(.05+.05*f)+f*3.7;
    float h=.20-f*.125+(.10+.02*f)*sin(x*1.9+t*(2.+f)+f*1.7)+.055*sin(x*4.1-t*3.+f*2.3)+.06*(vn(vec2(x*1.4+t,f*9.))-.5);
    float d=h-p.y; float m=smoothstep(-.0015,.0015,d);
    float fold=.5+.5*sin(d*(26.-f*2.)+vn(vec2(x*2.2,f*5.+t*2.))*5.); 
    vec3 s=mix(uB,uC,.75-.6*k)*(.62-.40*k); s*=.50+.5*exp(-d*5.5)+.12*fold*exp(-d*3.); s+=mix(uC,uD,.55)*exp(-d*46.)*(.55-.07*f)*(.5+.5*smoothstep(1.2,.0,abs(p.x-sun.x)));
    s=mix(s,uA*.7,smoothstep(.15,.7,d)*.85); c=mix(c,s,m); }
  vec2 g=p*7.; g.x+=uYaw*1.2; for(int i=0;i<2;i++){ vec2 q=g*(1.+float(i)*.8)+vec2(0.,-uTime*.08); vec2 id=floor(q); vec2 o=h22(id+float(i)*17.)*.7+.15; float l=length(fract(q)-o); c+=uD*smoothstep(.035,.0,l)*step(.72,h21(id+3.))*(.3+.3*sin(uTime*1.5+h21(id)*40.)); }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, CLASSIC_PALS[0].map((c) => '#' + c.getHexString()));

const forestBg = () => bgMat(`float trunk(vec2 p,float s,float w){ float x=p.x*s; float id=floor(x); float f=fract(x)-.5; float o=(h11(id*7.3+s)-.5)*.55; float wd=w*(.5+h11(id*3.1+s)); float b=(vn(vec2(p.y*5.,id))-.5)*.10+ (h11(id*5.7)-.5)*.22*p.y; wd*=1.+.7*smoothstep(-.2,-.5,p.y); return smoothstep(wd,wd-.035*s*.3,abs(f-o-b))*step(.22,h11(id*11.7+s)); }
  float leaves(vec2 p,float s){ return smoothstep(.50,.56,vn(p*s)*.6+vn(p*s*2.7+4.)*.4); }
  void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float sw=sin(uTime*.4)*.004;
  vec2 sun=vec2(-.22*uAsp+sin(uYaw)*.08,.42); float sd=length((p-sun)*vec2(.8,1.));
  vec3 c=mix(uB*.9,mix(uC,uD,.30)*.60,smoothstep(-.45,.25,p.y)); c+=uD*(exp(-sd*2.2)*.75+exp(-sd*9.)*.7);
  float near=0.; c*=.80; for(int i=0;i<4;i++){ float f=float(i); vec2 q=p; q.x+=uYaw*(.05+.07*f)+f*5.3; float tr=trunk(q,7.-f*1.45,.10+.035*f);
    float ridge=-.22-f*.075+.05*vn(vec2(q.x*(6.-f),f*7.))+.02*vn(vec2(q.x*30.,f)); float gr=smoothstep(.004,-.004,p.y-ridge);
    float cn=leaves(q*vec2(1.,1.4)+sw*(f+1.),(6.5-f))*smoothstep(.10+f*.055,.42+f*.03,p.y+.12*vn(q*3.));
    float m=max(max(tr,gr),cn); vec3 far=mix(uB*.85,uC*.50,.45+.4*exp(-sd*2.)); vec3 s=mix(far,uA,.22+.25*f); s+=uB*.10*cn+uC*.10*gr*(1.-f*.2)*smoothstep(-.12,.0,p.y-ridge);
    near=mix(near,f*.33,m); c=mix(c,s,m*(.72+.09*f)); c=mix(c,mix(uC,uD,.35)*.5,(.15-.03*f)*smoothstep(.35,-.35,p.y)); }
  float a=atan(p.x-sun.x,sun.y-p.y+.25); float ry=pow(vn(vec2(a*9.+uYaw*.3,uTime*.10)),2.)*vn(vec2(a*23.,uTime*.16+4.)); c+=uD*ry*.42*(1.-.93*smoothstep(.3,.9,near))*smoothstep(1.25,.1,sd)*smoothstep(-.55,.4,p.y);
  for(int i=0;i<2;i++){ vec2 q=p*(5.+float(i)*4.); q.x+=uYaw*.8; q+=vec2(sin(uTime*.3+q.y)*.3,-uTime*.06); vec2 id=floor(q); float l=length(fract(q)-(h22(id)*.7+.15)); c+=vec3(1.,.95,.45)*(smoothstep(.05,.0,l)+exp(-l*16.)*.35)*step(.76,h21(id+9.))*(.5+.5*sin(uTime*2.+h21(id)*50.))*.8; }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, ['#06140b', '#1b5a30', '#79b548', '#ffe08a']);

const oceanBg = () => bgMat(`void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime;
  vec3 c=mix(uA,uB,smoothstep(-.55,.15,p.y)); c=mix(c,uC,smoothstep(.0,.75,p.y)*.55);
  vec2 sun=vec2(.12*uAsp+sin(uYaw)*.08,.62); float sd=length(p-sun); c+=uD*exp(-sd*3.4)*.40;
  // the surface seen from below
  float sy=p.y-.30; if(sy>0.){ vec2 q=vec2(p.x/(sy+.16),1./(sy+.10))*1.3; q.x+=uYaw*.4; float w=0.; for(int i=0;i<3;i++){ float f=float(i); w+=pow(abs(sin(q.x*(2.+f)+t*.7+sin(q.y*1.4+t*.5+f)*1.4)*sin(q.y*(1.7+f*.6)-t*.6+sin(q.x*1.2+f)*1.3)),4.)*.55; } c+=uD*w*smoothstep(.0,.18,sy)*.42; }
  float a=atan(p.x-sun.x,sun.y-p.y+.15); float ry=0.; ry+=pow(vn(vec2(a*8.+uYaw*.2,t*.18)),2.2)*1.1; ry+=pow(vn(vec2(a*21.,t*.27+7.)),2.)*.5; c+=mix(uC,uD,.4)*ry*.34*smoothstep(1.35,.1,sd);
  for(int i=0;i<4;i++){ float f=float(i); float x=p.x+uYaw*(.05+.07*f)+f*4.1; float h=-.16-f*.085+.13*vn(vec2(x*(2.6-f*.2),f*8.))+.035*vn(vec2(x*13.,f*3.));
    // coral silhouettes: fans and fingers
    float id=floor(x*(6.-f)); float fx=fract(x*(6.-f))-.5; float rnd=h11(id*3.7+f*9.); float ht=.05+.12*rnd; float sway=sin(t*.9+id)*.06*(p.y-h)/ht; float fin=0.; float u=(p.y-h)/ht; for(int j=0;j<5;j++){ float g=float(j)-2.; float L=1.-.16*abs(g)+.12*sin(id*3.+g*2.); float cx=g*(.05+.15*u+.10*u*u*sin(id+g)); float w=.055*(1.1-.55*u)+.012*sin(u*34.+g*3.+id); float tip=smoothstep(L,L-.10,u); fin=max(fin,smoothstep(w,w-.018,abs(fx-sway-cx))*tip); } fin*=step(.35,rnd)*step(h,p.y);
    float m=max(smoothstep(.003,-.003,p.y-h),fin); vec3 tint=mix(vec3(1.,.42,.18),vec3(.15,.85,.65),step(.66,rnd)); vec3 s=mix(uB*.95,uA*.55,.22+.24*f); s+=tint*fin*(.16-.02*f)*smoothstep(.0,.1,p.y-h+.03); s+=uC*exp(-max(0.,h-p.y)*30.)*.14*(1.-fin);
    c=mix(c,s,m*(.72+.08*f)); }
  for(int i=0;i<3;i++){ vec2 q=p*(4.+float(i)*3.); q.x+=uYaw*.8+sin(t*.8+q.y*2.)*.1; q.y-=t*(.22+.1*float(i)); vec2 id=floor(q); vec2 o=h22(id+float(i)*31.)*.6+.2; float l=length(fract(q)-o); float r=.04+.05*h21(id); c+=uD*(smoothstep(r,r-.015,l)*smoothstep(r*.45,r,l)*.5)*step(.8,h21(id+5.)); }
  gl_FragColor=vec4(c*(1.+uEnergy*.25),1.); }`, ['#010d1e', '#04386a', '#0b88a8', '#9df2ea']);

const spaceBg = () => bgMat(`void main(){ vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y-.5); float t=uTime; vec2 q=p; q.x+=uYaw*.16; q.y+=uPitch*.1;
  vec2 w=vec2(fbm(q*1.5+t*.010),fbm(q*1.5+5.2-t*.008)); float n=fbm(q*1.9+w*1.7+vec2(t*.006,0.)); float n2=fbm(q*3.1-w*1.3+9.);
  float band=exp(-pow((q.y-q.x*.35+.05)*1.7,2.)); float dens=smoothstep(.30,.80,n)*(.35+.9*band);
  vec3 c=uA; c+=uB*dens*.95; c+=uC*pow(dens,2.2)*1.25*smoothstep(.35,.75,n2); c+=uD*pow(smoothstep(.56,.90,n*.6+n2*.5),2.)*.50*band; c*=.50+.5*smoothstep(.62,.35,n2);
  for(int i=0;i<3;i++){ float f=float(i); vec2 g=q*(13.+f*13.)+f*7.; vec2 id=floor(g); vec2 o=h22(id)*.8+.1; vec2 dl=fract(g)-o; float l=length(dl); float h=h21(id+2.); float tw=.65+.35*sin(t*(1.+h*3.)+h*60.); float b=step(.62,h)*(.4+h); vec3 sc=mix(vec3(.65,.8,1.),vec3(1.,.85,.6),h21(id+8.)); c+=sc*b*tw*smoothstep(.095,.0,l)*1.25; if(f<.5&&h>.95) c+=sc*tw*(smoothstep(.02,.0,abs(dl.x))*smoothstep(.36,.0,abs(dl.y))+smoothstep(.02,.0,abs(dl.y))*smoothstep(.36,.0,abs(dl.x)))*.7; }
  // ringed planet
  vec2 pc=vec2(-.36*uAsp+sin(uYaw)*.07,.16); float R=.185; vec2 d=p-pc; float l=length(d); vec3 L=normalize(vec3(.65,.55,.55));
  mat2 tl=mat2(.94,.34,-.34,.94); vec2 rd=tl*d; float rr=length(vec2(rd.x,rd.y*3.6)); float rings=smoothstep(R*1.28,R*1.36,rr)*smoothstep(R*2.15,R*2.02,rr)*(.35+.65*vn(vec2(rr*95.,1.)))*(1.-.75*smoothstep(.012,.0,abs(rr-R*1.72)));
  float pl=smoothstep(R,R-.0025,l); if(pl>0.){ vec3 N=vec3(d/R,sqrt(max(0.,1.-l*l/(R*R)))); vec2 bt=tl*d/R; float b=fbm3(vec2(bt.x*1.3+t*.015,bt.y*7.)+fbm3(bt*4.+t*.02)*.9); vec3 pcx=mix(vec3(.10,.30,.62),vec3(.95,.62,.30),smoothstep(.3,.72,b)); float df=max(0.,dot(N,L)); float sh=smoothstep(.012,.05,abs(bt.y*R+.028)); vec3 s=pcx*(df*1.15*(.55+.45*sh)+.015)+vec3(.3,.6,1.)*pow(1.-N.z,3.)*(.15+df)*1.1; c=mix(c,s,pl); }
  c+=vec3(.3,.55,1.)*exp(-max(0.,l-R)*26.)*.22*(1.-pl)*smoothstep(-.5,.8,dot(normalize(d),L.xy));
  float front=step(rd.y,0.); vec3 rc=mix(vec3(.75,.62,.45),vec3(.45,.6,.85),smoothstep(R*1.3,R*2.1,rr))*.9; float vis=rings*(1.-pl*(1.-front)); float shd=1.-.8*smoothstep(R,R*.8,length(d+L.xy*R*1.2))*(1.-front); c=mix(c,rc*shd,vis*.75);
  // shooting stars
  for(int i=0;i<2;i++){ float f=float(i); float per=5.+f*3.7; float k=floor(t/per+f*.4); float ph=fract(t/per+f*.4)*per; vec2 s0=vec2((h11(k*3.1+f)-.3)*uAsp,.25+.3*h11(k*7.7+f)); vec2 dr=normalize(vec2(-1.,-.45)); vec2 pp=p-(s0+dr*ph*1.1); float al=dot(pp,-dr); float pe=length(pp+dr*al); c+=vec3(.8,.9,1.)*smoothstep(.0028,.0,pe)*smoothstep(.26,.0,al)*step(0.,al)*step(ph,1.2)*1.6; }
  gl_FragColor=vec4(c*(1.+uEnergy*.35),1.); }`, ['#01020a', '#08246c', '#0a86b4', '#ffa03c']);

// ---------------------------------------------------------------- props
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const tint = (g, fn) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export const solid = (g, hex, grad = 0.35) => { const b = new THREE.Color(hex); g.computeBoundingBox(); const { min, max } = g.boundingBox; return tint(g, (c, x, y) => { const k = (y - min.y) / (max.y - min.y || 1); c.copy(b).multiplyScalar(1 - grad + grad * 2 * k); }); };
export function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
export const n3 = (x, y, z) => Math.sin(x * 1.7 + y * 2.3) * 0.5 + Math.sin(y * 1.9 - z * 2.6 + 1) * 0.35 + Math.sin(z * 3.1 + x * 2.2 + 2) * 0.3 + Math.sin(x * 5.3 - z * 4.7) * 0.14;

/** Floating rock: a gently domed top, ragged cone below. paint(c, depth 0..1, noise, ny) colours it. */
export function island(radius, depth, paint, rough = 0.28) {
  const A = 84, T = 14, S = 20, v = [], at = (i, j) => {
    const a = (j / A) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    if (i <= T) { const q = i / T, edge = 1 + rough * 0.35 * n3(ca * 2.4, 0.2, sa * 2.4) * q, r = radius * q * edge; return [ca * r, -(Math.max(0, q - 0.78) ** 2) * 4 + (q > 0.7 ? n3(ca * r * 1.4, 1, sa * r * 1.4) * 0.05 : 0) - 0.02, sa * r]; }
    const k = (i - T) / S, prof = (1 - k) ** 0.75 * (1.03 - 0.16 * Math.sin(k * 8)), ns = 1 + rough * n3(ca * 2.4, k * 3.2 + 0.2, sa * 2.4) * (0.35 + k * 0.9), r = radius * Math.max(0.02, prof) * ns;
    return [ca * r, -0.2 - k * depth + n3(ca * 4, k * 4, sa * 4) * 0.12 * Math.sin(k * 3.1), sa * r];
  };
  const tri = (a, b, c) => v.push(...a, ...b, ...c);
  for (let i = 0; i < T + S; i++) for (let j = 0; j < A; j++) { const p = at(i, j), q = at(i, j + 1), r = at(i + 1, j), s = at(i + 1, j + 1); tri(p, q, r); tri(q, s, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals();
  return tint(g, (c, x, y, z, ny) => { paint(c, Math.max(0, -y - 0.15) / depth, n3(x * 3, y * 3, z * 3), ny); c.multiplyScalar(0.86 + 0.2 * n3(x * 5.1, y * 5, z * 4.7)); });
}
export const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...o });
/** Adds a wind/current sway to a standard material: vertices move more the higher they are. */
function swaying(mat, amp, speed, time) {
  mat.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float hh=max(0.,position.y); float ph=uT*${speed.toFixed(2)}+position.x*1.3+position.z*1.7; transformed.x+=sin(ph)*hh*hh*${amp.toFixed(3)}; transformed.z+=cos(ph*.8)*hh*hh*${(amp * 0.7).toFixed(3)};`); };
  return mat;
}
export function ringSpot(r, rmin, rmax) { const a = r() * 6.283, d = rmin + (rmax - rmin) * r(); return [Math.cos(a) * d, Math.sin(a) * d, a]; }

function buildClassic(root) {
  const slab = new THREE.Mesh(new RoundedBoxGeometry(5.1, 0.34, 5.1, 5, 0.16), new THREE.MeshStandardMaterial({ color: '#24466f', roughness: 0.34, metalness: 0.25 })); slab.position.y = -0.24; root.add(slab);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(5.2, 0.05, 5.2, 3, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fb8ff') })); trim.position.y = -0.3; root.add(trim);
  const s2 = new THREE.Mesh(new RoundedBoxGeometry(4.3, 0.3, 4.3, 5, 0.14), new THREE.MeshStandardMaterial({ color: '#17304f', roughness: 0.4, metalness: 0.25 })); s2.position.y = -0.62; root.add(s2);
  const gold = new THREE.Mesh(new RoundedBoxGeometry(4.38, 0.035, 4.38, 3, 0.015), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb84a') })); gold.position.y = -0.7; root.add(gold);
  const orbs = []; const r = rng(5);
  const cms = ['#3f8fe0', '#8fc9ff', '#e8a23c'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.1 }));
  for (let i = 0; i < 12; i++) { const s = 0.12 + r() * 0.3, m = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 3, s * 0.16), cms[i % 3]); root.add(m); orbs.push({ m, a: r() * 6.28, d: 4.3 + r() * 2.6, y: -1.4 + r() * 4, v: 0.05 + r() * 0.08, w: r() * 2 }); }
  return (t, dt, ctx) => {
    for (const o of orbs) { o.m.position.set(Math.cos(o.a + t * o.v) * o.d, o.y + Math.sin(t * 0.5 + o.w * 5) * 0.2, Math.sin(o.a + t * o.v) * o.d); o.m.rotation.set(t * 0.2 * o.w, t * 0.3, o.w); }
    trim.material.color.set(ctx.accent).multiplyScalar(0.55 + ctx.beat * 0.4);
  };
}

function buildForest(root, time) {
  const r = rng(11), parts = [], flex = [];
  const rock = island(3.9, 3.4, (c, k, n, ny) => { if (k < 0.1 + n * 0.05) c.set(n > 0.25 ? '#5f9a33' : '#467f2c'); else { c.set(n > 0.1 ? '#6a5038' : '#4a3729'); if (ny > 0.35 || n > 0.75) c.set('#4d7a34'); } });
  root.add(new THREE.Mesh(rock, std({ roughness: 0.95 })));
  // grass blades and ferns
  const blade = (h, w, b) => { const g = new THREE.PlaneGeometry(w, h, 1, 4); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; p.setX(i, p.getX(i) * (1 - k * 0.92)); p.setZ(i, k * k * b); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 420; i++) { const [x, z] = ringSpot(r, 2.75, 3.75); const g = blade(0.16 + r() * 0.3, 0.05, 0.1 + r() * 0.12); g.rotateY(r() * 6.28); g.translate(x, -0.03, z); flex.push(solid(g, ['#5da02f', '#7dbb3c', '#3f8430'][Math.floor(r() * 3)], 0.5)); }
  for (let i = 0; i < 9; i++) { const [x, z] = ringSpot(r, 3.0, 3.6); for (let j = 0; j < 8; j++) { const g = blade(0.75 + r() * 0.3, 0.13, 0.55); g.rotateY((j / 8) * 6.28 + r() * 0.3); g.translate(x, -0.05, z); flex.push(solid(g, j % 2 ? '#3d8a3a' : '#55a03c', 0.45)); } }
  // mushrooms
  const caps = [];
  for (let i = 0; i < 9; i++) {
    const [x, z] = ringSpot(r, 2.95, 3.6), s = 0.35 + r() * 0.75; const st = new THREE.CylinderGeometry(0.05 * s, 0.075 * s, 0.42 * s, 10); st.translate(x, 0.2 * s, z); parts.push(solid(st, '#e8dcc0', 0.2));
    const pts = [[0, 0.2], [0.1, 0.19], [0.2, 0.13], [0.27, 0.03], [0.25, -0.01], [0.1, 0.02], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a * s, b * s)); const cap = new THREE.LatheGeometry(pts, 20); cap.translate(x, 0.4 * s, z); caps.push(solid(cap, i % 3 ? '#e2552a' : '#f0a52c', 0.25));
    for (let j = 0; j < 6; j++) { const a = r() * 6.28, d = 0.05 + r() * 0.15; const dot = new THREE.SphereGeometry(0.022 * s + 0.008, 6, 5); dot.translate(x + Math.cos(a) * d * s, (0.4 + 0.2 - d * 0.55) * s, z + Math.sin(a) * d * s); parts.push(solid(dot, '#fff6df', 0)); }
  }
  // boulders with moss, roots hanging below, flowers
  for (let i = 0; i < 7; i++) { const [x, z] = ringSpot(r, 3.0, 3.7), s = 0.18 + r() * 0.25; const g = new THREE.IcosahedronGeometry(s, 2); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const m = 1 + n3(p.getX(k) * 6 + i, p.getY(k) * 6, p.getZ(k) * 6) * 0.16; p.setXYZ(k, p.getX(k) * m, p.getY(k) * m * 0.75, p.getZ(k) * m); } g.computeVertexNormals(); g.translate(x, s * 0.35, z); parts.push(tint(g, (c, a, b, d, ny) => c.set(ny > 0.45 ? '#5d9436' : '#77766a'))); }
  for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = 1.6 + r() * 1.6, l = 0.7 + r() * 1.3; const c = new THREE.CatmullRomCurve3([V(Math.cos(a) * d, -0.9, Math.sin(a) * d), V(Math.cos(a) * d * 1.06, -1.2 - l * 0.4, Math.sin(a) * d * 1.06), V(Math.cos(a + 0.1) * d * 0.95, -1.2 - l, Math.sin(a + 0.1) * d * 0.95)]); parts.push(solid(new THREE.TubeGeometry(c, 10, 0.03 + r() * 0.03, 5), '#5a4128', 0.2)); }
  for (let i = 0; i < 26; i++) { const [x, z] = ringSpot(r, 2.85, 3.7), h = 0.18 + r() * 0.2; const col = ['#ffd84a', '#ffffff', '#69b7ff', '#ff9a3c'][i % 4]; for (let j = 0; j < 5; j++) { const g = new THREE.SphereGeometry(0.036, 6, 4); g.scale(1.3, 0.4, 0.8); const a = (j / 5) * 6.28; g.rotateY(-a); g.translate(x + Math.cos(a) * 0.045, h, z + Math.sin(a) * 0.045); flex.push(solid(g, col, 0)); } const e = new THREE.SphereGeometry(0.024, 6, 5); e.translate(x, h + 0.015, z); flex.push(solid(e, '#e88b1c', 0)); const s = new THREE.CylinderGeometry(0.008, 0.01, h, 4); s.translate(x, h / 2, z); flex.push(solid(s, '#4b8a30', 0)); }
  root.add(new THREE.Mesh(mergeGeometries(parts), std()));
  root.add(new THREE.Mesh(mergeGeometries(caps), std({ roughness: 0.35, emissive: '#ff6a20', emissiveIntensity: 0.12 })));
  root.add(new THREE.Mesh(mergeGeometries(flex), swaying(std({ side: THREE.DoubleSide, roughness: 0.7 }), 0.35, 1.7, time)));
  // butterflies
  const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.bezierCurveTo(0.05, 0.16, 0.2, 0.18, 0.19, 0.06); wing.bezierCurveTo(0.18, 0, 0.1, -0.01, 0.12, -0.05); wing.bezierCurveTo(0.14, -0.14, 0.03, -0.13, 0, 0);
  const wg = new THREE.ShapeGeometry(wing, 8).rotateX(-Math.PI / 2); const flies = [];
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: ['#ffb42e', '#5db4ff', '#fff2c8'][i % 3], side: THREE.DoubleSide }); const a = new THREE.Mesh(wg, m), b = new THREE.Mesh(wg, m); b.scale.x = -1; g.add(a, b); root.add(g); flies.push({ g, a, b, s: r() * 50, d: 3.2 + r() * 1.2, y: 0.8 + r() * 2.4 }); }
  return (t, dt, ctx) => {
    for (const f of flies) { const a = f.s + t * 0.32; const px = f.g.position.x, pz = f.g.position.z; f.g.position.set(Math.cos(a) * (f.d + Math.sin(t * 0.9 + f.s) * 0.5), f.y + Math.sin(t * 1.7 + f.s * 2) * 0.35, Math.sin(a) * (f.d + Math.cos(t * 0.7 + f.s) * 0.5)); f.g.rotation.y = Math.atan2(f.g.position.x - px, f.g.position.z - pz) + Math.PI; const w = Math.abs(Math.sin(t * 13 + f.s)) * 1.2; f.a.rotation.z = w; f.b.rotation.z = -w; }
    if (Math.random() < dt * 2.2) ctx.fx.part({ x: (Math.random() - 0.5) * 11, y: 7, z: (Math.random() - 0.5) * 9, vx: 0.3, vy: -0.55, type: P.leaf, s: 0.2 + Math.random() * 0.14, life: 13, r: 0.55 + Math.random() * 0.45, gr: 0.42 + Math.random() * 0.2, b: 0.06, vr: 0.8, sway: 0.7, hold: 1 });
    if (Math.random() < dt * 5) { const a = Math.random() * 6.28, d = 2.8 + Math.random() * 2; ctx.fx.part({ x: Math.cos(a) * d, y: Math.random() * 3.5, z: Math.sin(a) * d, vy: 0.12, type: P.glow, s: 0.16, life: 3.5, r: 1, gr: 0.92, b: 0.3, sway: 0.5, hold: 1, a: 0.9 }); }
  };
}

function buildOcean(root, time) {
  const r = rng(23), parts = [], flex = [];
  root.add(new THREE.Mesh(island(3.9, 3.0, (c, k, n, ny) => { if (k < 0.11 + n * 0.04) c.set(n > 0.2 ? '#a88c58' : '#8c7144'); else { c.set(n > 0.2 ? '#3f6f80' : '#274b60'); if (n > 0.7) c.set('#e0783a'); if (n < -0.7) c.set('#2fa58c'); } }), std({ roughness: 0.95 })));
  const branch = (o, dir, len, rad, depth, hex) => { const e = o.clone().addScaledVector(dir, len); const c = new THREE.CatmullRomCurve3([o, o.clone().lerp(e, 0.5).add(V((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08)), e]); parts.push(solid(new THREE.TubeGeometry(c, 6, rad, 7), hex, 0.3)); const tip = new THREE.SphereGeometry(rad * 1.25, 7, 6); tip.translate(e.x, e.y, e.z); parts.push(solid(tip, depth ? hex : '#fff0d8', 0.1)); if (depth) for (let i = 0; i < 3; i++) branch(e, dir.clone().add(V((r() - 0.5) * 1.5, 0.35, (r() - 0.5) * 1.5)).normalize(), len * 0.72, rad * 0.72, depth - 1, hex); };
  const cc = ['#ff7a3c', '#ffb02e', '#e8503a', '#22c3a6', '#ff9560', '#f2d05a'];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28 + r() * 0.3, d = 3.0 + r() * 0.6; branch(V(Math.cos(a) * d, -0.05, Math.sin(a) * d), V((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4).normalize(), 0.22 + r() * 0.16, 0.055, 2, cc[i % 6]); }
  for (let i = 0; i < 6; i++) { const [x, z] = ringSpot(r, 3.0, 3.6), s = 0.2 + r() * 0.18; const g = new THREE.SphereGeometry(s, 28, 20); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + 0.07 * Math.sin(p.getX(k) * 46 + 3 * Math.sin(p.getZ(k) * 30)) * Math.sin(p.getZ(k) * 40 + p.getY(k) * 30); p.setXYZ(k, p.getX(k) * f, Math.max(-0.02, p.getY(k) * f * 0.8), p.getZ(k) * f); } g.computeVertexNormals(); g.translate(x, 0, z); parts.push(solid(g, ['#e6a44c', '#35b59a', '#d8673e'][i % 3], 0.3)); }
  for (let i = 0; i < 4; i++) { const [x, z] = ringSpot(r, 3.0, 3.5); for (let j = 0; j < 5; j++) { const a = (j / 5) * 6.28; const g = new THREE.ConeGeometry(0.06, 0.22, 7); g.rotateZ(-Math.PI / 2); g.translate(0.11, 0, 0); g.scale(1, 0.55, 1); g.rotateY(a + i); g.translate(x, 0.03, z); parts.push(solid(g, '#ff8a3a', 0.2)); } }
  // kelp and anemones
  for (let i = 0; i < 46; i++) { const [x, z] = ringSpot(r, 2.95, 3.65), h = 0.6 + r() * 1.5; const g = new THREE.PlaneGeometry(0.1, h, 1, 12); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getY(k) / h; p.setX(k, p.getX(k) * (1 - u * 0.85) + Math.sin(u * 9 + i) * 0.03); } g.computeVertexNormals(); g.rotateY(r() * 6.28); g.translate(x, -0.04, z); flex.push(solid(g, ['#2f9a5a', '#7db83a', '#1f7f6a'][i % 3], 0.5)); }
  for (let i = 0; i < 6; i++) { const [x, z] = ringSpot(r, 2.9, 3.5); for (let j = 0; j < 20; j++) { const a = r() * 6.28, d = r() * 0.15, h = 0.22 + r() * 0.14; const g = new THREE.CylinderGeometry(0.014, 0.022, h, 5, 4); g.translate(0, h / 2, 0); g.rotateZ((r() - 0.5) * 0.6); g.translate(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); flex.push(solid(g, i % 2 ? '#ffd88a' : '#7df0d8', 0.45)); } }
  root.add(new THREE.Mesh(mergeGeometries(parts), std({ roughness: 0.6 })));
  root.add(new THREE.Mesh(mergeGeometries(flex), swaying(std({ side: THREE.DoubleSide, roughness: 0.6 }), 0.16, 1.5, time)));
  // fish: one instanced body, tail wag in the shader
  const body = new THREE.SphereGeometry(0.5, 14, 10); body.scale(0.32, 0.52, 1); { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z < 0) { const k = 1 + z * 0.9; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } } body.computeVertexNormals(); }
  const tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.36, 0, 0.34, -0.82, 0, -0.34, -0.82, 0, 0.2, 0.05, 0, 0.46, -0.3, 0, 0.16, -0.34], 3)); tail.computeVertexNormals();
  const pale = new THREE.Color('#fff4dc');
  const fishG = mergeGeometries([tint(body, (c, x, y, z) => { c.set('#ffffff'); if (y < -0.12) c.copy(pale).multiplyScalar(1.3); if (Math.abs(z - 0.12) < 0.07 || Math.abs(z + 0.16) < 0.05) c.setScalar(2.2); if (z > 0.33 && Math.abs(y - 0.05) < 0.07) c.setScalar(0.02); }), tint(tail, (c) => c.setScalar(0.85))]);
  const fm = std({ side: THREE.DoubleSide, roughness: 0.4 }); fm.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x+=sin(uT*9.+position.z*5.+instanceMatrix[3][0]*2.)*.14*(.5-position.z)*(.5-position.z);'); };
  const N = 64, fish = new THREE.InstancedMesh(fishG, fm, N); fish.frustumCulled = false; root.add(fish); const schools = [{ c: '#ff8a2a', d: 4.6, y: 2.4, v: 0.34 }, { c: '#2fa8ff', d: 5.4, y: 0.4, v: -0.26 }, { c: '#ffd23c', d: 4.2, y: 4.2, v: 0.22 }, { c: '#2fe0b0', d: 6.2, y: 3.2, v: -0.3 }]; const fs = [];
  for (let i = 0; i < N; i++) { const s = schools[i % 4]; fs.push({ s, o: (r() - 0.5) * 1.0, dy: (r() - 0.5) * 0.9, dd: (r() - 0.5) * 0.9, k: 0.18 + r() * 0.14, p: r() * 9 }); fish.setColorAt(i, new THREE.Color(s.c)); }
  // jellyfish
  const jm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: time }, vertexShader: 'uniform float uT; varying vec3 vN,vV; varying float vY; void main(){ vec3 p=position; float b=sin(uT*2.2-p.y*2.4); p.xz*=1.+.16*b*smoothstep(.3,-.3,p.y); if(p.y<-.12){ p.x+=sin(uT*1.6+p.y*5.+p.z*9.)*.10*(-p.y); p.z+=cos(uT*1.3+p.y*4.+p.x*9.)*.10*(-p.y);} vY=p.y; vec4 w=modelMatrix*vec4(p,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(w.xyz-cameraPosition); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 vN,vV; varying float vY; void main(){ float f=pow(1.-abs(dot(normalize(vN),vV)),1.6); vec3 c=mix(vec3(1.,.72,.35),vec3(.35,.95,1.),smoothstep(-.6,.3,vY)); gl_FragColor=vec4(c*(.35+f*1.3),(.16+f*.6)*smoothstep(-1.15,-.5,vY)); }' });
  const dome = new THREE.SphereGeometry(0.4, 24, 12, 0, 6.3, 0, 1.75).toNonIndexed(), tent = [dome]; dome.deleteAttribute('uv'); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; const t = new THREE.CylinderGeometry(0.012, 0.004, 0.95, 4, 10).toNonIndexed(); t.deleteAttribute('uv'); t.translate(Math.cos(a) * 0.26, -0.56, Math.sin(a) * 0.26); tent.push(t); }
  const jg = mergeGeometries(tent), jellies = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(jg, jm); m.renderOrder = 1; root.add(m); jellies.push({ m, a: i * 1.7 + 0.4, d: 4.9 + r() * 1.2, y: 1 + r() * 3, s: 0.7 + r() * 0.7 }); }
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), pos = V(), sc = V();
  return (t, dt, ctx) => {
    fs.forEach((f, i) => { const s = f.s, dir = Math.sign(s.v), a = t * s.v + f.o * 0.8 + s.d + (i % 4) * 1.7, d = s.d + f.dd + Math.sin(t * 0.4 + f.p) * 0.2; pos.set(Math.cos(a) * d, s.y + f.dy + Math.sin(t * 0.6 + f.p) * 0.25, Math.sin(a) * d); eu.set(0, -a + (dir > 0 ? 0 : Math.PI), 0); q.setFromEuler(eu); sc.setScalar(f.k); fish.setMatrixAt(i, mtx.compose(pos, q, sc)); }); fish.instanceMatrix.needsUpdate = true;
    for (const j of jellies) { j.m.position.set(Math.cos(j.a + t * 0.05) * j.d, j.y + Math.sin(t * 0.35 + j.a) * 0.7, Math.sin(j.a + t * 0.05) * j.d); j.m.scale.setScalar(j.s); }
    if (Math.random() < dt * 6) { const a = Math.random() * 6.28, d = 2.8 + Math.random() * 1.6; ctx.fx.part({ x: Math.cos(a) * d, y: 0, z: Math.sin(a) * d, vy: 0.9 + Math.random() * 0.8, type: P.bubble, s: 0.07 + Math.random() * 0.16, life: 5, r: 0.6, gr: 0.95, b: 1, sway: 0.35, hold: 1, a: 0.8 }); }
  };
}

function buildSpace(root) {
  const r = rng(31);
  const hex = (rad, h) => new THREE.CylinderGeometry(rad, rad * 0.94, h, 6, 1);
  const metal = new THREE.MeshStandardMaterial({ color: '#3a4a78', roughness: 0.42, metalness: 0.3, flatShading: true }), dark = new THREE.MeshStandardMaterial({ color: '#222c50', roughness: 0.5, metalness: 0.3, flatShading: true });
  const a = new THREE.Mesh(hex(3.75, 0.3), metal); a.position.y = -0.22; const b = new THREE.Mesh(hex(3.1, 0.5), dark); b.position.y = -0.62; const c = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 0.7, 0.9, 6), metal); c.position.y = -1.3; root.add(a, b, c);
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#3f8cff') }), warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffa53a') });
  const tr = new THREE.Mesh(hex(3.79, 0.045), glowM); tr.position.y = -0.22; const tr2 = new THREE.Mesh(hex(3.14, 0.05), warm); tr2.position.y = -0.62; root.add(tr, tr2);
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.6, 24, 1, true).rotateX(Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform float uT; void main(){ float k=smoothstep(-1.3,1.3,y); gl_FragColor=vec4(vec3(.25,.6,1.5)*k*k*(.75+.25*sin(y*18.+uT*22.)),1.); }' })); jet.position.y = -3.0; root.add(jet);
  const bolts = []; for (let i = 0; i < 6; i++) { const an = (i / 6) * 6.283 + Math.PI / 6; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.6, 6), metal); p.position.set(Math.sin(an + Math.PI / 6) * 3.45, 0.12, Math.cos(an + Math.PI / 6) * 3.45); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), i % 2 ? glowM : warm); l.position.copy(p.position); l.position.y = 0.52; root.add(p, l); bolts.push(l); }
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.03, 8, 120), glowM), hoop2 = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.018, 8, 120), warm); hoop.rotation.x = hoop2.rotation.x = Math.PI / 2; hoop.position.y = hoop2.position.y = -1.1; hoop.scale.setScalar(0.72); hoop2.scale.setScalar(0.7); root.add(hoop, hoop2);
  const ag = new THREE.IcosahedronGeometry(1, 3); { const p = ag.attributes.position; for (let i = 0; i < p.count; i++) { const m = 1 + n3(p.getX(i) * 2.2, p.getY(i) * 2.2, p.getZ(i) * 2.2) * 0.26; p.setXYZ(i, p.getX(i) * m, p.getY(i) * m * 0.8, p.getZ(i) * m); } ag.computeVertexNormals(); }
  const N = 90, ast = new THREE.InstancedMesh(ag, new THREE.MeshStandardMaterial({ color: '#8a8ea6', roughness: 0.95, flatShading: true }), N); ast.frustumCulled = false; root.add(ast); const as = [];
  for (let i = 0; i < N; i++) as.push({ a: r() * 6.28, d: 5.6 + r() * r() * 3.2, y: (r() - 0.5) * 0.9, s: 0.04 + r() ** 3 * 0.26, v: 0.035 + r() * 0.03, w: r() * 2 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V();
  return (t, dt, ctx) => {
    jet.material.uniforms.uT.value = t; hoop.rotation.set(Math.PI / 2 + Math.sin(t * 0.3) * 0.1, Math.cos(t * 0.23) * 0.1, 0); hoop2.rotation.set(Math.PI / 2 - Math.sin(t * 0.26) * 0.14, Math.sin(t * 0.2) * 0.12, 0);
    as.forEach((o, i) => { const an = o.a + t * o.v; p.set(Math.cos(an) * o.d, 0.4 + o.y + Math.sin(an) * 0.8, Math.sin(an) * o.d); e.set(t * o.w * 0.5, t * 0.3, o.w); q.setFromEuler(e); s.setScalar(o.s); ast.setMatrixAt(i, m.compose(p, q, s)); }); ast.instanceMatrix.needsUpdate = true;
    const k = 1 + ctx.beat * 0.5; for (const l of bolts) l.scale.setScalar(k);
    if (Math.random() < dt * 4) ctx.fx.part({ x: (Math.random() - 0.5) * 12, y: Math.random() * 7 - 1, z: (Math.random() - 0.5) * 12, type: P.star, s: 0.16 + Math.random() * 0.22, life: 2, r: 0.7, gr: 0.85, b: 1, vr: 0.6, hold: 1, a: 0.8 });
  };
}

export class Worlds {
  constructor(stage, fx) {
    this.stage = stage; this.fx = fx; this.time = stage.shared.uTime; this.made = {}; this.id = null; this.pal = 0; this.palT = 0; this.scale = 1;
    this.builders = { classic: [classicBg, buildClassic], forest: [forestBg, (r) => buildForest(r, this.time)], ocean: [oceanBg, (r) => buildOcean(r, this.time)], space: [spaceBg, buildSpace], ember: [emberBg, (r) => buildEmber(r, this.time)], clock: [clockBg, buildClock], xmas: [xmasBg, buildXmas], newyear: [newyearBg, buildNewYear], dunes: [dunesBg, buildDunes], storm: [stormBg, buildStorm], glow: [glowBg, buildGlow], volt: [voltBg, buildVolt], aurora: [auroraBg, buildAurora] };
  }
  get(id) {
    if (!this.made[id]) { const [bg, build] = this.builders[id], root = new THREE.Group(); root.visible = false; this.stage.scene.add(root); this.made[id] = { bg: bg(), root, update: build(root), grow: 0 }; }
    return this.made[id];
  }
  set(id, instant) {
    if (this.id === id) return;
    const w = this.get(id), t = THEMES[id], sh = this.stage.shared;
    if (this.id) this.made[this.id].root.visible = false;
    this.fx.parts.length = this.fx.shards.length = 0;
    this.id = id; this.theme = t; w.root.visible = true; w.grow = instant ? 1 : 0.55;
    this.stage.setBackground(w.bg, instant);
    sh.uEnvTop.value.set(t.env[0]); sh.uEnvMid.value.set(t.env[1]); sh.uEnvLow.value.set(t.env[2]); sh.uCaustic.value = t.caustic || 0;
    this.stage.waterAmt = t.water; this.stage.bloom.strength = t.bloom;
    this.stage.key.color.set(t.key); this.stage.fill.color.set(t.hemi[0]); this.stage.fill.groundColor.set(t.hemi[1]);
  }
  setPalette(i) { this.pal = i % CLASSIC_PALS.length; }
  update(dt, beat) {
    const w = this.made[this.id]; if (!w) return;
    w.root.visible = !this.bare;
    w.grow += (1 - w.grow) * (1 - Math.exp(-dt * 6)); w.root.scale.setScalar(this.scale * w.grow * (this.id === 'classic' ? 1 : 0.93));
    if (this.id === 'classic') { const P0 = CLASSIC_PALS[this.pal], u = w.bg.uniforms, k = 1 - Math.exp(-dt * 0.8); u.uA.value.lerp(P0[0], k); u.uB.value.lerp(P0[1], k); u.uC.value.lerp(P0[2], k); u.uD.value.lerp(P0[3], k); }
    if (w.bg.uniforms.uNow) { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; w.bg.uniforms.uNow.value.set(((d.getHours() % 12) + m / 60) / 12, m / 60); }
    w.update(this.time.value, dt, { fx: this.fx, beat, accent: this.theme.accent });
    if (this.theme.water && Math.random() < dt * 1.2) this.stage.water.drop(Math.random(), Math.random(), 0.03 + Math.random() * 0.03, 0.22);
  }
}
