// Particles, glass shards, shock rings and the slicing blade. One CPU pool each, drawn in a single call.
import * as THREE from 'three';
import { ENV, NOISE } from './glsl.js';
import { Inst, PREMUL } from './inst.js';

export const P = { glow: 0, spark: 1, bubble: 2, leaf: 3, star: 4, drop: 5, smoke: 6 };
const R = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

export class Fx {
  constructor(scene, shared) {
    this.parts = []; this.shards = []; this.rings = []; this.blades = []; this.later = [];
    this.scale = { value: 600 };
    const quad = new THREE.PlaneGeometry(1, 1);
    this.pi = new Inst(scene, quad, new THREE.ShaderMaterial({
      ...PREMUL, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iVel; varying vec2 vU; varying vec4 vC; varying float vT,vR;
        void main(){ vU=uv*2.-1.; vC=iCol; vT=iVel.w; vec4 m=viewMatrix*vec4(iPos.xyz,1.); vec2 q=position.xy*iPos.w;
          if(abs(vT-1.)<.5||abs(vT-5.)<.5){ vec3 v=(viewMatrix*vec4(iVel.xyz,0.)).xyz; float l=length(v.xy); vec2 d=l>.01?v.xy/l:vec2(0.,1.); float st=1.+min(l*.5,vT<1.5?7.:2.); q=vec2(position.x*iPos.w*.55,position.y*iPos.w*st); q=mat2(d.y,-d.x,d.x,d.y)*q; }
          else { float c=cos(iVel.x),s=sin(iVel.x); q=mat2(c,s,-s,c)*q; if(abs(vT-3.)<.5) q.x*=.25+.75*abs(cos(iVel.y)); }
          m.xy+=q; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vT; void main(){ float r=length(vU); int t=int(vT+.5); vec3 c=vC.rgb; float a=vC.a; float add=0.,cov=0.;
        if(t==0){ add=exp(-r*r*5.)*smoothstep(1.,.7,r)*1.2; }
        else if(t==1){ float k=smoothstep(1.,.0,abs(vU.x))*smoothstep(1.,.2,abs(vU.y)); add=k*k*2.; }
        else if(t==2){ float rim=smoothstep(.98,.86,r)*smoothstep(.55,.95,r); float hl=smoothstep(.22,.05,length(vU-vec2(-.35,.4))); add=rim*.8+hl*.9; cov=smoothstep(.98,.9,r)*.05; }
        else if(t==3){ float w=.42*(1.-vU.y*vU.y)*(1.-.35*vU.y); float l=smoothstep(w,w-.08,abs(vU.x)); cov=l; c*=.65+.5*smoothstep(.0,.06,abs(vU.x)); }
        else if(t==4){ float k=max(0.,1.-abs(vU.x)*9.*(.2+abs(vU.y)))*smoothstep(1.,.0,abs(vU.y))+max(0.,1.-abs(vU.y)*9.*(.2+abs(vU.x)))*smoothstep(1.,.0,abs(vU.x)); add=k+exp(-r*r*22.); }
        else if(t==5){ float l=smoothstep(1.,.5,r); add=l*.35+smoothstep(.45,.1,length(vU-vec2(-.2,.35)))*.8; cov=l*.35; }
        else { add=0.; cov=exp(-r*r*3.5)*smoothstep(1.,.6,r)*.30; }
        gl_FragColor=vec4(c*(add+cov)*a,cov*a); }`,
    }), 3600, { iPos: 4, iCol: 4, iVel: 4 }, 9);

    const tet = new THREE.TetrahedronGeometry(0.5, 0); // already non-indexed tet.scale(1, 0.55, 0.8); tet.computeVertexNormals();
    this.si = new Inst(scene, tet, new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iRot; varying vec3 vN,vV; varying vec4 vC;
        vec3 qr(vec3 v,vec4 q){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
        void main(){ vec4 q=normalize(iRot); vec3 w=qr(position*iPos.w,q)+iPos.xyz; vN=qr(normal,q); vV=w-cameraPosition; vC=iCol; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec3 vN,vV; varying vec4 vC; ${ENV} void main(){ vec3 n=normalize(vN),v=normalize(vV); if(dot(n,v)>0.) n=-n; float f=pow(1.+dot(n,v),2.); vec3 c=vC.rgb*(.55+.5*f)+env(reflect(v,n))*(.25+f*.5); gl_FragColor=vec4(c*vC.a,vC.a*.7); }`,
    }), 1500, { iPos: 4, iCol: 4, iRot: 4 }, 8);

    const flat = quad.clone().rotateX(-Math.PI / 2);
    this.ri = new Inst(scene, flat, new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: shared,
      vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iFx; varying vec2 vU; varying vec4 vC,vF; void main(){ vU=uv*2.-1.; vC=iCol; vF=iFx; gl_Position=projectionMatrix*viewMatrix*vec4(position*iPos.w+iPos.xyz,1.); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC,vF; ${NOISE} uniform float uTime; void main(){ float k=0.; 
        if(vF.x<.5){ float r=length(vU); float w=mix(.22,.02,vF.y); float d=(.9-r)/w; k=d>0.?exp(-d*d*.6):exp(-d*d*9.); k*=1.-vF.y; }
        else { // blade: a hot line racing across the layer, dragging a sheet of light behind it
          vec2 u=vU; float c=cos(vF.z),s=sin(vF.z); u=mat2(c,s,-s,c)*u; float e=mix(-1.25,1.25,vF.y); float d=e-u.x; float box=smoothstep(1.,.93,max(abs(vU.x),abs(vU.y)));
          k=(exp(-abs(d)*55.)*2.6+(d>0.?exp(-d*3.2)*.55*(.7+.6*vn(vec2(u.y*26.,uTime*9.))):0.))*box*smoothstep(1.,.85,vF.y); }
        gl_FragColor=vec4(vC.rgb*k*vC.a,0.); }`,
    }), 40, { iPos: 4, iCol: 4, iFx: 4 }, 10);
  }

  part(o) { if (this.parts.length < 3500) this.parts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s: 0.2, life: 1, t: 0, type: 0, r: 1, gr: 1, b: 1, a: 1, rot: R(6.28), vr: 0, grow: 0, sway: 0, ...o }); }
  after(sec, fn) { this.later.push({ t: sec, fn }); }
  ring(x, y, z, size, col, dur = 0.6, a = 1) { this.rings.push({ x, y, z, size, col, dur, t: 0, a }); }
  blade(y, size, col, dur = 0.3, ang = 0) { this.blades.push({ y, size, col, dur, t: 0, ang }); }

  burst(x, y, z, col, { n = 14, speed = 4, size = 0.14, type = P.spark, life = 0.7, g = 6, up = 1.5, a = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const th = R(6.283), ph = Math.acos(R(-1, 1)), v = speed * R(0.35, 1);
      this.part({ x, y, z, vx: Math.sin(ph) * Math.cos(th) * v, vy: Math.cos(ph) * v + up, vz: Math.sin(ph) * Math.sin(th) * v, g, drag: 1.6, s: size * R(0.6, 1.4), life: life * R(0.6, 1.3), type, r: col.r, gr: col.g, b: col.b, a, vr: R(-5, 5) });
    }
  }
  shatter(x, y, z, col, { n = 7, speed = 4, out = null, g = 13 } = {}) {
    for (let i = 0; i < n && this.shards.length < 1480; i++) {
      const v = speed * R(0.3, 1), th = R(6.283);
      const s = { x: x + R(-0.35, 0.35), y: y + R(-0.35, 0.35), z: z + R(-0.35, 0.35), vx: Math.cos(th) * v, vy: R(0.5, 1.2) * speed * 0.9, vz: Math.sin(th) * v, g, s: R(0.12, 0.36), life: R(0.7, 1.5), t: 0, r: col.r, gr: col.g, b: col.b, q: [R(-1, 1), R(-1, 1), R(-1, 1), R(-1, 1)], w: [R(-7, 7), R(-7, 7), R(-7, 7)] };
      if (out) { s.vx += out[0] * speed * 0.7; s.vz += out[1] * speed * 0.7; }
      this.shards.push(s);
    }
  }

  update(dt) {
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.fn(); } }
    this.pi.begin();
    let w = 0;
    for (const p of this.parts) {
      p.t += dt; const k = p.t / p.life; if (k >= 1) continue;
      p.vy -= p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d;
      p.x += p.vx * dt + (p.sway ? Math.sin(p.t * 2.2 + p.rot) * p.sway * dt : 0); p.y += p.vy * dt; p.z += p.vz * dt + (p.sway ? Math.cos(p.t * 1.8 + p.rot) * p.sway * dt : 0); p.rot += p.vr * dt;
      if (p.to) { const e = Math.min(1, dt * (2 + k * 14)); p.x += (p.to.x - p.x) * e; p.y += (p.to.y - p.y) * e; p.z += (p.to.z - p.z) * e; }
      const fade = Math.min(1, k * 10) * (p.hold ? Math.min(1, (1 - k) * 6) : (1 - k)), str = p.type === P.spark || p.type === P.drop;
      this.pi.push({ iPos: [p.x, p.y, p.z, p.s * (1 + p.grow * k)], iCol: [p.r, p.gr, p.b, p.a * fade], iVel: str ? [p.vx, p.vy, p.vz, p.type] : [p.rot, p.t * 3 + p.s * 40, 0, p.type] });
      this.parts[w++] = p;
    }
    this.parts.length = w; this.pi.end();

    this.si.begin(); w = 0;
    for (const s of this.shards) {
      s.t += dt; const k = s.t / s.life; if (k >= 1) continue;
      s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const q = s.q, [a, b, c] = s.w, h = dt * 0.5;
      const nx = q[0] + h * (a * q[3] + b * q[2] - c * q[1]), ny = q[1] + h * (b * q[3] + c * q[0] - a * q[2]), nz = q[2] + h * (c * q[3] + a * q[1] - b * q[0]), nw = q[3] - h * (a * q[0] + b * q[1] + c * q[2]);
      const l = Math.hypot(nx, ny, nz, nw) || 1; s.q = [nx / l, ny / l, nz / l, nw / l];
      this.si.push({ iPos: [s.x, s.y, s.z, s.s * (1 - k * k)], iCol: [s.r, s.gr, s.b, 1 - k * k], iRot: s.q });
      this.shards[w++] = s;
    }
    this.shards.length = w; this.si.end();

    this.ri.begin();
    this.rings = this.rings.filter((r) => { r.t += dt; const k = r.t / r.dur; if (k >= 1) return false; const e = 1 - (1 - k) ** 3; this.ri.push({ iPos: [r.x, r.y, r.z, r.size * 2 * (0.1 + e * 0.9)], iCol: [r.col.r, r.col.g, r.col.b, r.a], iFx: [0, k, 0, 0] }); return true; });
    this.blades = this.blades.filter((r) => { r.t += dt; const k = r.t / r.dur; if (k >= 1) return false; this.ri.push({ iPos: [0, r.y, 0, r.size], iCol: [r.col.r, r.col.g, r.col.b, 1], iFx: [1, k, r.ang, 0] }); return true; });
    this.ri.end();
  }
}
