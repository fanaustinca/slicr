// Every glass cube on screen (board, tray, dragged piece, ghosts) is one instance of this shader.
// The inside of each block is ray-cast in the fragment shader: that gives real depth, back edges and liquid fills without a transmission pass.
import * as THREE from 'three';
import { NOISE, ENV } from './glsl.js';

export const LOOK = { glass: 0, jelly: 1, liquid: 2, galaxy: 3, amber: 4, neon: 5, ice: 6, cracked: 7, bomb: 8, star: 9, bubble: 10, ghost: 11, bad: 12 };
const MAX = 520;

/** Rounded cube with evenly usable faces, so the shader can also inflate it into a sphere for bubbles. */
function roundedCube(r = 0.12) {
  const g = new THREE.BoxGeometry(1, 1, 1, 10, 10, 10), p = g.attributes.position, n = g.attributes.normal, c = 0.5 - r;
  const steps = [-0.5, -0.492, -0.465, -0.425, -0.38, 0, 0.38, 0.425, 0.465, 0.492, 0.5], at = (v) => steps[Math.round((v + 0.5) * 10)], cl = (v) => Math.max(-c, Math.min(c, v));
  for (let i = 0; i < p.count; i++) { const x = at(p.getX(i)), y = at(p.getY(i)), z = at(p.getZ(i)), ix = cl(x), iy = cl(y), iz = cl(z), l = Math.hypot(x - ix, y - iy, z - iz) || 1, a = (x - ix) / l, b = (y - iy) / l, d = (z - iz) / l; p.setXYZ(i, ix + a * r, iy + b * r, iz + d * r); n.setXYZ(i, a, b, d); }
  return g;
}

const vert = /* glsl */`
attribute vec4 aPos;    // xyz, yaw
attribute vec4 aScale;  // xyz, seed
attribute vec4 aCol;    // rgb, alpha
attribute vec4 aFx;     // look, glow, flash, gem
uniform float uTime;
centroid varying vec3 vLp, vNL, vRd, vW; varying vec4 vCol, vFx; varying float vSeed, vYaw;
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y); }
void main(){
  vec3 p=position, n=normal;
  float look=aFx.x;
  if(abs(look-10.)<.5){ vec3 s=normalize(p); float w=sin(uTime*2.2+aScale.w*40.+s.y*4.)*.018; p=mix(p,s*(.5+w),.93); n=s; }
  if(abs(look-9.)<.5){ float pul=1.+.03*sin(uTime*4.+aScale.w*20.); p*=pul; }
  vLp=p; vNL=n;
  vec3 q=p*aScale.xyz;
  q.xz=rot(q.xz,aPos.w);
  vec3 w=q+aPos.xyz;
  vW=w;
  vec3 rd=w-cameraPosition; rd.xz=rot(rd.xz,-aPos.w);
  vRd=rd/max(aScale.xyz,vec3(.001));
  vCol=aCol; vFx=aFx; vSeed=aScale.w; vYaw=aPos.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const frag = /* glsl */`
precision highp float;
uniform float uTime, uSurge, uCaustic; uniform vec3 uAccent;
centroid varying vec3 vLp, vNL, vRd, vW; varying vec4 vCol, vFx; varying float vSeed, vYaw;
${NOISE}${ENV}
vec3 hsv(float h,float s,float v){ return v*mix(vec3(1.),clamp(abs(fract(h+vec3(1.,.6667,.3333))*6.-3.)-1.,0.,1.),s); }
vec3 unyaw(vec3 d){ float c=cos(vYaw),s=sin(vYaw); d.xz=vec2(c*d.x+s*d.z,-s*d.x+c*d.z); return d; }
float edgeOf(vec3 p){ vec3 a=abs(p); float m=max(a.x,max(a.y,a.z)); float mid=a.x+a.y+a.z-m-min(a.x,min(a.y,a.z)); return mid; }
void main(){
  int look=int(vFx.x+.5); vec3 vL=clamp(vLp,vec3(-.484),vec3(.484));
  vec3 n=normalize(vNL), v=normalize(vRd), col=vCol.rgb;
float sg=uSurge*pow(.5+.5*sin(vW.x*.9-vW.z*.9+vW.y*1.2-uTime*4.5),3.);
  float ndv=clamp(-dot(n,v),0.,1.);
  float fr=pow(1.-ndv,3.);
  vec3 rd=refract(v,n,.78); if(dot(rd,rd)<.1) rd=v;
  // march to the far wall of the block
  vec3 inv=1./(rd+vec3(1e-4)*(step(vec3(0.),rd)*2.-1.));
  vec3 tt=(sign(rd)*.485-vL)*inv; float tx=max(.02,min(tt.x,min(tt.y,tt.z)));
  vec3 pe=vL+rd*tx;
  float back=smoothstep(.33,.475,edgeOf(pe));
  float front=smoothstep(.40,.475,edgeOf(vL));
  vec3 r=unyaw(reflect(v,n)), er=env(r), et=env(unyaw(rd));
  float tc=clamp(-dot(vL,rd),0.,tx); float cd=length(vL+rd*tc);     // closest approach to the centre
  float core=exp(-cd*cd*9.);
  float glow=vFx.y, a=vCol.a;
  vec3 c; float al;
  float spec=.55;
  if(look==1){            // jelly: thick, soft, with little air bubbles
    float sss=.45+.55*pow(1.-cd,2.);
    float bub=0.; for(int i=0;i<3;i++){ vec3 bp=(vec3(h11(vSeed*91.+float(i)*7.1),h11(vSeed*37.+float(i)*3.3),h11(vSeed*53.+float(i)*5.7))-.5)*.6; bp.y+=sin(uTime*.8+float(i)*2.+vSeed*20.)*.03; float t=dot(bp-vL,rd); float d=length(vL+rd*t-bp); bub+=smoothstep(.07,.055,d)*smoothstep(.03,.06,d); }
    c=col*(sss*1.05)+col*core*.35+bub*.35*col+back*col*.18; al=.86; spec=.42;
  } else if(look==2){     // liquid: a half-filled tank with a sloshing surface
    vec3 wp=vL; float sl=sin(uTime*1.7+vSeed*30.+vW.x*.8)*.05, sz=cos(uTime*1.3+vSeed*17.+vW.z*.8)*.05;
    float lv=.17+vFx.z*.12+.018*sin(vL.x*14.+uTime*3.)+.012*sin(vL.z*17.-uTime*2.6);
    float hs=lv+sl*wp.x*2.+sz*wp.z*2., he=lv+sl*pe.x*2.+sz*pe.z*2.;
    float da=wp.y-hs, db=pe.y-he;
    float wet = da<0. ? (db<0.?1.:clamp(da/(da-db),0.,1.)) : (db<0.?clamp(db/(db-da),0.,1.):0.);
    float surf = da*db<0. ? 1. : 0.;
    vec3 sp=mix(wp,pe,clamp(da/(da-db),0.,1.));
    float ring=smoothstep(.40,.47,max(abs(sp.x),abs(sp.z)));
    float line=smoothstep(.022,.0,abs(da));
    float ca=pow(abs(sin(pe.x*9.+uTime*1.1+sin(pe.z*8.+uTime)*1.4)*sin(pe.z*9.-uTime*.9+sin(pe.y*7.)*1.3)),5.);
    float bub=0.; for(int i=0;i<4;i++){ float s=float(i)*3.7+vSeed*60.; float ph=fract(uTime*(.16+.1*h11(s))+h11(s+1.)); vec3 bp=vec3((h11(s+2.)-.5)*.6,-.45+ph*(.45+lv),(h11(s+3.)-.5)*.6); float t=dot(bp-vL,rd); float d=length(vL+rd*t-bp); bub+=smoothstep(.04,.025,d)*step(0.,t)*step(t,tx); }
    c=col*(.16+.74*wet)+col*ca*.45*wet+surf*col*.34+surf*ring*col*.30+line*(col+.10)*.55+bub*(col*.6+.25)*.6+back*col*.25;
    al=.40+.48*wet+surf*.1; spec=.42;
  } else if(look==3){     // galaxy: a window into a tiny nebula
    vec3 q=vL+rd*.25; float neb=0.; float st=0.;
    for(int i=0;i<4;i++){ vec3 s=vL+rd*(.15+float(i)*.28); neb+=vn3(s*3.2+vSeed*30.+vec3(0.,uTime*.07,0.))*.25;
      vec3 g=floor(s*11.+vSeed*50.); float h=h31(g); vec3 f=fract(s*11.+vSeed*50.)-.5; st+=step(.93,h)*smoothstep(.28,.0,length(f))*(.6+.4*sin(uTime*3.+h*90.)); }
    neb=smoothstep(.32,.72,neb);
    c=mix(col*.16,col*1.05,neb)+vec3(.9,.95,1.)*st*1.1+col*core*.35+back*col*.4; al=.82; spec=.5;
  } else if(look==4){     // amber: resin with swirling grain and a pressed leaf of light
    vec3 s=vL+rd*tx*.45; float sw=vn3(s*vec3(3.,7.,3.)+vSeed*40.+vn3(s*4.)*1.6);
    float vein=smoothstep(.06,.0,abs(sw-.5));
    float mote=0.; for(int i=0;i<3;i++){ vec3 bp=(vec3(h11(vSeed*71.+float(i)*9.1),h11(vSeed*47.+float(i)*4.3),h11(vSeed*23.+float(i)*6.7))-.5)*.65; float t=dot(bp-vL,rd); mote+=smoothstep(.045,.0,length(vL+rd*t-bp)); }
    c=col*(.40+.50*sw+.38*pow(1.-cd,2.))+col*vein*.22+mote*(col+.3)*.5+back*col*.22; al=.84; spec=.5;
  } else if(look==5){     // neon: dark core, burning edges
    c=col*.10+col*(front*1.5+back*.75)+col*core*.25; al=.5+front*.4; spec=.4;
  } else if(look==6||look==7){ // ice
    vec3 s=vL+rd*tx*.4; float f=vn3(s*7.+vSeed*30.)*.6+vn3(vL*19.+vSeed*9.)*.4;
    vec3 ic=mix(vec3(.30,.62,.86),vec3(.86,.96,1.),f);
    vec3 an=abs(n); vec2 uv=an.x>an.y&&an.x>an.z?vL.yz:(an.y>an.z?vL.xz:vL.xy);
    float fro=smoothstep(.22,.5,max(abs(uv.x),abs(uv.y))+(vn(uv*15.+vSeed*9.)-.5)*.28);
    c=ic*(.26+.34*f)+fro*.24*vec3(.75,.92,1.)+col*core*.30; al=.80+fro*.16; spec=.5;
    if(look==7){ float w1=abs(fract(atan(uv.y+.06,uv.x-.04)/6.2832*5.+vn(uv*6.+vSeed*7.)*.35+vSeed)-.5); float rr=length(uv-vec2(.04,-.06));
      float ck=smoothstep(.035,.0,(.5-w1)*rr*1.3)+smoothstep(.016,.0,abs(rr-.24-.05*vn(uv*9.+3.))); c=mix(c,vec3(.05,.16,.28),clamp(ck,0.,1.)*.75); c+=fro*.05; }
  } else if(look==8){     // bomb shell: smoked glass, the live core is a separate mesh
    float pul=.5+.5*sin(uTime*5.+vSeed*9.);
    c=vec3(.035,.04,.055)+vec3(1.,.30,.06)*(core*(.35+.6*pul)+back*.30+front*(.45+.55*pul)); al=.80; spec=.30;
  } else if(look==9){     // star / prism block
    vec3 rb=hsv(fract(pe.x*.5+pe.y*.4-vW.x*.1+uTime*.15)*.17+.07,.55,1.);
    c=rb*(.55+.6*core)+vec3(1.,.82,.4)*(front*.7+back*.4); al=.86; spec=.9;
  } else if(look==10){    // bubble: thin film
    float th=fr*2.2+vn(vL.xy*4.+uTime*.35+vSeed*9.)*.9; vec3 film=.5+.5*cos(6.2832*(th+vec3(0.,.33,.62)));
    film=mix(film,vec3(.55,.9,1.),.45);
    float rim=pow(1.-ndv,2.2);
    c=col*(.20+.38*core)+film*rim*1.05+film*.10; al=.34+rim*.5; spec=1.;
  } else if(look>=11){    // landing preview
    float st=smoothstep(.35,.5,abs(fract((vL.x+vL.y+vL.z)*2.6-uTime*.9)-.5)*1.4);
    vec3 gc=look==12?vec3(1.,.16,.10):col;
    c=gc*(.25+.22*st)+gc*(front*1.25+back*.45); al=.30+front*.45; spec=.15;
  } else {                // glass
    float deep=.30+.55*(tx/1.2);
    c=col*deep+col*core*.42+et*col*.16+back*(col*.85+.06)*.6; al=.70+.14*back; spec=.62;
  }
  // light from above keeps stacked blocks readable
  c*=.80+.30*clamp(n.y*.8+.35,0.,1.);
  if(uCaustic>0.){ vec2 q=vW.xz*1.3+vW.y*.4; float ca=pow(abs(sin(q.x*2.1+uTime*.9+sin(q.y*1.7+uTime*.6)*1.5)*sin(q.y*2.3-uTime*.7+sin(q.x*1.9)*1.4)),6.); c+=ca*uCaustic*vec3(.45,.85,.9)*clamp(n.y+.25,0.,1.); }
  er=mix(er,er*(col*1.7+.12),look<6?.62:look==8?.8:.2); vec3 hi=er*(fr*.80+.045)*spec*2. + front*(col*.5+.08)*.42*spec;
  c+=col*glow*(.35+.9*core+front*.8); if(look<6) hi+=vec3(1.,.62,.16)*(front*.9+fr*.5)*sg;
  c=mix(c,vec3(1.5,1.45,1.3)+col*.8,clamp(vFx.z,0.,1.)*(look==2?.55:.85));
  al=clamp(al+fr*.3+vFx.z*.5,0.,1.);
  gl_FragColor=vec4((c*al+hi)*a,al*a);
}`;

export class Blocks {
  constructor(scene, shared) {
    const base = roundedCube();
    this.uniforms = { ...shared, uAccent: { value: new THREE.Color('#58b7ff') } };
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, premultipliedAlpha: true,
    });
    // group 0 draws before the active-layer tiles, group 1 after them
    this.groups = [2, 6].map((order) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.normal = base.attributes.normal;
      const arr = {};
      for (const k of ['aPos', 'aScale', 'aCol', 'aFx']) { arr[k] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, arr[k]); }
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
      return { g, arr, list: [], mesh };
    });
    this.cam = new THREE.Vector3();
  }
  begin() { this.groups[0].list.length = 0; this.groups[1].list.length = 0; }
  /** b: {x,y,z,yaw,sx,sy,sz,seed,r,g,b,a,look,glow,flash} */
  push(b, group = 1) { if (b.a > 0.004 && b.sx > 0.004) this.groups[group].list.push(b); }
  end(camera) {
    const f = camera.getWorldDirection(this.cam), p = camera.position;
    for (const { g, arr, list } of this.groups) {
      for (const b of list) b.d = (b.x - p.x) * f.x + (b.y - p.y) * f.y + (b.z - p.z) * f.z;
      list.sort((a, b) => b.d - a.d);
      const n = Math.min(MAX, list.length);
      for (let i = 0; i < n; i++) {
        const b = list[i], o = i * 4;
        arr.aPos.array.set([b.x, b.y, b.z, b.yaw || 0], o);
        arr.aScale.array.set([b.sx, b.sy, b.sz, b.seed || 0], o);
        arr.aCol.array.set([b.r, b.g, b.b, b.a], o);
        arr.aFx.array.set([b.look, b.glow || 0, b.flash || 0, 0], o);
      }
      for (const k in arr) { arr[k].clearUpdateRanges(); arr[k].addUpdateRange(0, n * 4); arr[k].needsUpdate = true; }
      g.instanceCount = n;
    }
  }
}
