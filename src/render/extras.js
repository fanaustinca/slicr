// Things that live inside or between the blocks: gems, bomb cores, vines, black holes, layer tiles and frames.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, ENV } from './glsl.js';
import { Inst, PREMUL } from './inst.js';

function gemGeometry() {
  // brilliant cut: table, crown, girdle, pavilion
  const N = 8, rings = [[0.16, 0.2], [0.3, 0.07], [0.3, 0.03], [0, -0.28]], pos = [];
  const pt = (k, i) => { const [r, y] = rings[k], a = ((i + (k % 2) * 0.5) / N) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const tri = (a, b, c) => pos.push(...a, ...c, ...b);
  for (let i = 0; i < N; i++) {
    tri([0, 0.2, 0], pt(0, i), pt(0, i + 1));
    tri(pt(0, i), pt(1, i), pt(0, i + 1)); tri(pt(0, i + 1), pt(1, i), pt(1, i + 1));
    tri(pt(1, i), pt(2, i), pt(1, i + 1)); tri(pt(1, i + 1), pt(2, i), pt(2, i + 1));
    tri(pt(2, i), [0, -0.28, 0], pt(2, i + 1));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  // make sure facets face outward
  const n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < n.count; i++) if (n.getX(i) * p.getX(i) + n.getY(i) * p.getY(i) + n.getZ(i) * p.getZ(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

function vineGeometry() {
  // a small thicket: arching stems with leaves and thorns, deterministic so every vine square matches
  const parts = [], rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const paint = (g, c, flex) => {
    g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new Float32Array(n * 3), k = new THREE.Color(c), fl = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = 0.75 + 0.5 * (g.attributes.position.getY(i) + 0.4); col[i * 3] = k.r * v; col[i * 3 + 1] = k.g * v; col[i * 3 + 2] = k.b * v; fl[i] = flex; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); parts.push(g);
  };
  const leaf = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.085, 0.07, 0, 0.21); s.quadraticCurveTo(-0.085, 0.07, 0, 0); const g = new THREE.ShapeGeometry(s, 5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.6 + p.getY(i) * p.getY(i) * 1.4); g.computeVertexNormals(); return g; };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.6, b = a + 1.7 + rnd() * 1.4, r = 0.4, h = 0.16 + rnd() * 0.5;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * r, -0.46, Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * 0.3, -0.46 + h, Math.sin(a) * 0.3), new THREE.Vector3(Math.cos(b) * 0.2, -0.4 + h, Math.sin(b) * 0.2), new THREE.Vector3(Math.cos(b) * r, -0.46, Math.sin(b) * r)]);
    paint(new THREE.TubeGeometry(curve, 16, 0.034 + rnd() * 0.018, 6), i % 2 ? '#3f7a2c' : '#2c5f2a', 0);
    for (let j = 0; j < 5; j++) {
      const t = 0.14 + j * 0.18, p = curve.getPoint(t), g = leaf(); const s = 0.9 + rnd() * 0.6;
      g.scale(s, s, s); g.rotateX(-0.5 - rnd() * 0.9); g.rotateY(rnd() * 6.28); g.translate(p.x, p.y + 0.02, p.z);
      paint(g, ['#6fbf3a', '#4fa32f', '#8ed04a'][Math.floor(rnd() * 3)], 1);
    }
  }
  return mergeGeometries(parts);
}

export class Extras {
  constructor(scene, shared) {
    this.gems = new Inst(scene, gemGeometry(), new THREE.ShaderMaterial({
      uniforms: shared, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; varying vec3 vN,vV; varying vec4 vC; varying vec3 vP; uniform float uTime;
        void main(){ float a=uTime*1.1+iPos.w; float c=cos(a),s=sin(a); vec3 p=position*iCol.w*1.18,n=normal; p.xz=mat2(c,s,-s,c)*p.xz; n.xz=mat2(c,s,-s,c)*n.xz; float t=.28; p.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*p.xy; n.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*n.xy;
        vec3 w=p+iPos.xyz; vN=n; vV=w-cameraPosition; vC=iCol; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uTime; varying vec3 vN,vV,vP; varying vec4 vC; ${NOISE}${ENV}
        void main(){ vec3 n=normalize(vN),v=normalize(vV); if(dot(n,v)>0.) n=-n; vec3 r=reflect(v,n);
        vec3 a=env(refract(v,n,.46)),b=env(refract(v,n,.42)),c=env(refract(v,n,.38)); vec3 disp=vec3(a.r,b.g,c.b);
        float fr=pow(1.+dot(n,v),3.); float tw=pow(max(0.,sin(dot(n,vec3(7.,11.,5.))+uTime*2.6)),18.);
        float fc=.5+.5*dot(n,normalize(vec3(.5,.75,.42))); float ck=h31(floor(n*6.+9.)); vec3 col=vC.rgb*vC.rgb*(.10+1.25*fc*fc+.55*ck)+vC.rgb*disp*.28+env(r)*(.12+fr)*.5+tw*vec3(1.6,1.5,1.2); gl_FragColor=vec4(col,1.); }`,
    }), 260, { iPos: 4, iCol: 4 }, 1);

    this.cores = new Inst(scene, new THREE.IcosahedronGeometry(0.3, 4), new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `attribute vec4 iPos; varying vec3 vP,vN,vV; uniform float uTime; void main(){ float s=iPos.w*(1.+.07*sin(uTime*5.+iPos.x*2.+iPos.z)); vec3 w=position*s+iPos.xyz; vP=position*4.; vN=normalize(position); vV=w-cameraPosition; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 vP,vN,vV; uniform float uTime; ${NOISE} void main(){ float n=vn3(vP*3.2+vec3(0.,uTime*.6,0.))*.65+vn3(vP*7.)*.35; float cr=smoothstep(.10,.0,abs(n-.5)); float pul=.6+.4*sin(uTime*5.); float f=pow(1.+dot(normalize(vN),normalize(vV)),2.);
        vec3 c=mix(vec3(.07,.05,.05),vec3(2.4,.62,.08)*(.6+.8*pul),cr)+vec3(1.6,.35,.05)*f*pul; gl_FragColor=vec4(c,1.); }`,
    }), 80, { iPos: 4 }, 1);

    this.vines = new Inst(scene, vineGeometry(), new THREE.ShaderMaterial({
      uniforms: shared, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iPos; attribute vec4 iFx; attribute vec3 color; varying vec3 vN,vC,vV; varying float vA; uniform float uTime;
        void main(){ float g=iPos.w; float a=iFx.x*6.28; float c=cos(a),s=sin(a); vec3 p=position,n=normal; float gy=clamp(g*1.4,0.,1.),gr=g*g*(3.-2.*g); p.xz*=gr; p.y=(p.y+.47)*gy-.47; p.x+=sin(uTime*1.6+p.y*4.+iFx.x*9.)*.03*(p.y+.5); p.xz=mat2(c,s,-s,c)*p.xz; n.xz=mat2(c,s,-s,c)*n.xz;
        vec3 w=p+iPos.xyz; vN=n; vC=color*iFx.y; vV=w-cameraPosition; vA=iFx.z; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 vN,vC,vV; varying float vA; ${NOISE}${ENV} void main(){ if(vA<h21(gl_FragCoord.xy)) discard; vec3 n=normalize(vN); if(dot(n,vV)>0.) n=-n; float d=.35+.75*max(0.,dot(n,normalize(vec3(.3,1.,.35)))); float rim=pow(1.+dot(n,normalize(vV)),3.); gl_FragColor=vec4(vC*d*1.35+rim*vec3(.35,.5,.15)*.6,1.); }`,
    }), 90, { iPos: 4, iFx: 4 }, 1);

    const quad = new THREE.PlaneGeometry(1, 1);
    this.holes = new Inst(scene, quad, new THREE.ShaderMaterial({
      ...PREMUL, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iFx; varying vec2 vU; varying vec4 vF; void main(){ vU=uv*2.-1.; vF=iFx; vec4 m=viewMatrix*vec4(iPos.xyz,1.); m.xy+=position.xy*iPos.w; m.z+=.35; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vF; uniform float uTime; ${NOISE}
        void main(){ float a=vF.y; float r=length(vU); float R=.33;
          vec2 d=vec2(vU.x,vU.y*2.5); d=mat2(.95,.31,-.31,.95)*d; float dr=length(d); float an=atan(d.y,d.x);
          float sw=vn(vec2(an*2.5+uTime*2.4+6./(dr+.2),dr*9.-uTime*1.2))*.7+vn(vec2(an*5.-uTime*1.5,dr*22.))*.3;
          float disk=smoothstep(.98,.60,dr)*smoothstep(.34,.48,dr); float dop=.65+.6*d.x/(dr+.01);
          vec3 hot=mix(vec3(.15,.45,1.5),vec3(1.9,1.1,.45),smoothstep(.9,.42,dr));
          vec3 c=hot*disk*(.35+1.2*sw)*dop; float al=disk*.75;
          float hole=smoothstep(R+.015,R-.015,r); float inFront=step(vU.y,0.)*smoothstep(.62,.80,dr)*disk;
          c=mix(c,vec3(0.),hole*(1.-inFront)); al=max(al*.8,hole);
          float ph=smoothstep(.035,.0,abs(r-R-.025)); c+=vec3(1.3,.95,.55)*ph; 
          float arc=smoothstep(.05,.0,abs(r-R-.09))*smoothstep(-.2,.5,vU.y); c+=hot*arc*.8*sw*1.6;
          float halo=exp(-max(0.,r-R)*6.5)*.20; c+=vec3(.2,.4,1.)*halo*(1.-hole);
          // hunger: one orbiting spark per bite still needed
          for(int i=0;i<4;i++){ if(float(i)>=vF.x) break; float t=uTime*1.4+float(i)*6.2832/max(1.,vF.x); vec2 q=vec2(cos(t),sin(t))*.80; float l=length(vU-q); c+=vec3(1.6,1.3,.5)*(smoothstep(.075,.045,l)+.3*exp(-l*14.)); al=max(al,smoothstep(.075,.045,l)); }
          float m=smoothstep(1.,.9,r); gl_FragColor=vec4(c*a*m,al*a*m); }`,
    }), 24, { iPos: 4, iFx: 4 }, 7);

    const flat = quad.clone().rotateX(-Math.PI / 2);
    this.tiles = new Inst(scene, flat, new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iFx; varying vec2 vU; varying vec4 vC,vF; varying vec3 vW; void main(){ vU=uv*2.-1.; vC=iCol; vF=iFx; vec3 w=position*iPos.w+iPos.xyz; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC,vF; varying vec3 vW; uniform float uTime;
        void main(){ vec2 q=abs(vU)-.76; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.15; float aa=fwidth(d)*1.2;
          float in_=smoothstep(aa,-aa,d); float ln=smoothstep(.045+aa,.02,abs(d+.03)); float gl=exp(-abs(d)*9.)*step(d,.0);
          float hot=vF.y*(.55+.45*sin(uTime*5.-length(vW.xz)*1.5)); vec3 col=mix(vC.rgb,vec3(1.,.74,.22),vF.y);
          vec3 c=vec3(.012,.022,.045)*in_*vF.x + col*(ln*(.55+vF.z*1.4+hot*.9)+gl*(.16+vF.z*.5+hot*.35)+in_*(vF.z*.22+hot*.10));
          float al=in_*vF.x+ln*.4; gl_FragColor=vec4(c*vC.a,min(1.,al)*vC.a); }`,
    }), 400, { iPos: 4, iCol: 4, iFx: 4 }, 4);

    this.frames = new Inst(scene, flat, new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; varying vec2 vU; varying vec4 vC; varying float vS; void main(){ vS=iPos.w; vU=(uv-.5)*iPos.w; vC=iCol; gl_Position=projectionMatrix*viewMatrix*vec4(position*iPos.w+iPos.xyz,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vS; void main(){ vec2 q=abs(vU)-(vS*.5-.62); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.22; float aa=fwidth(d); float w=.022; float ln=smoothstep(w+aa,w-aa,abs(d)); float gl=exp(-abs(d)*8.)*.28; float k=ln+gl; gl_FragColor=vec4(vC.rgb*k*vC.a,ln*.5*vC.a); }`,
    }), 10, { iPos: 4, iCol: 4 }, 5);
    this.all = [this.gems, this.cores, this.vines, this.holes, this.tiles, this.frames];
  }
  begin() { for (const i of this.all) i.begin(); }
  end() { for (const i of this.all) i.end(); }
}
