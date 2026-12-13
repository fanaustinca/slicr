// Renderer, camera rig, background pass, water simulation and the final composite.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const FS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

/** Classic two-buffer wave equation. The result bends the whole picture in the ocean world. */
class Water {
  constructor(renderer) {
    this.r = renderer;
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(256, 160, o); this.b = this.a.clone();
    this.drops = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0.05, 0)); this.queue = [];
    this.mat = new THREE.ShaderMaterial({ vertexShader: FS, depthTest: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2(1 / 256, 1 / 160) }, asp: { value: 1 }, d: { value: this.drops } },
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float asp; uniform vec4 d[8]; void main(){ vec2 c=texture2D(t,vUv).xy; float s=texture2D(t,vUv+vec2(px.x,0.)).x+texture2D(t,vUv-vec2(px.x,0.)).x+texture2D(t,vUv+vec2(0.,px.y)).x+texture2D(t,vUv-vec2(0.,px.y)).x; float h=(s*.5-c.y)*.982;
        for(int i=0;i<8;i++){ vec2 q=(vUv-d[i].xy)*vec2(asp,1.); h+=d[i].w*exp(-dot(q,q)/(d[i].z*d[i].z)); } gl_FragColor=vec4(clamp(h,-3.,3.),c.x,0.,1.); }` });
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.cam = new THREE.Camera(); this.acc = 0; this.calm = 0;
  }
  drop(x, y, r, f) { this.calm = 0; if (this.queue.length < 40) this.queue.push([x, y, r, f]); }
  step(dt, asp) {
    if ((this.calm += dt) > 7) return; // the last ripple has died away: nothing to simulate
    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      for (const d of this.drops) { const q = this.queue.shift(); if (q) d.set(...q); else d.w = 0; }
      this.mat.uniforms.t.value = this.a.texture; this.mat.uniforms.asp.value = asp;
      this.r.setRenderTarget(this.b); this.r.render(this.scene, this.cam); [this.a, this.b] = [this.b, this.a];
    }
    this.r.setRenderTarget(null);
  }
}

const FINAL = {
  uniforms: {
    tDiffuse: { value: null }, tWater: { value: null }, uWater: { value: 0 }, uCalm: { value: new THREE.Vector4(0.5, 0.5, 0.3, 0.3) }, uTime: { value: 0 }, uAsp: { value: 1 }, uCA: { value: 0 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
    uShock: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uVig: { value: 0.4 }, uDesat: { value: 0 }, uSurge: { value: 0 }, uExp: { value: 1 }, uPx: { value: new THREE.Vector2() },
  },
  vertexShader: FS,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse,tWater; uniform float uWater,uTime,uAsp,uCA,uVig,uDesat,uSurge,uExp; uniform vec4 uFlash,uCalm; uniform vec4 uShock[4]; uniform vec2 uPx;
  float lu(vec3 c){ float l=dot(c,vec3(.3,.59,.11)); return l/(1.+l); }
  // edge smoothing (FXAA): blends along an edge where brightness jumps
  vec3 smoothed(vec2 p){ vec3 m=texture2D(tDiffuse,p).rgb; if(uPx.x<=0.) return m; float nw=lu(texture2D(tDiffuse,p-uPx).rgb),ne=lu(texture2D(tDiffuse,p+vec2(uPx.x,-uPx.y)).rgb),sw=lu(texture2D(tDiffuse,p+vec2(-uPx.x,uPx.y)).rgb),se=lu(texture2D(tDiffuse,p+uPx).rgb),l=lu(m); float lo=min(l,min(min(nw,ne),min(sw,se))),hi=max(l,max(max(nw,ne),max(sw,se))); if(hi-lo<max(.025,hi*.10)) return m;
    vec2 d=vec2((sw+se)-(nw+ne),(nw+sw)-(ne+se)); d=clamp(d/(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03125,.0078)),-8.,8.)*uPx; vec3 a=.5*(texture2D(tDiffuse,p-d/6.).rgb+texture2D(tDiffuse,p+d/6.).rgb),b=a*.5+.25*(texture2D(tDiffuse,p-d*.5).rgb+texture2D(tDiffuse,p+d*.5).rgb); float lb=lu(b); return lb<lo||lb>hi?a:b; }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec2 uv=vUv; vec2 asp=vec2(uAsp,1.); float spec=0.; float ca=uCA;
    if(uWater>.001){ vec2 cq=(uv-uCalm.xy)/uCalm.zw; float wv=uWater*mix(.10,1.,smoothstep(.75,1.7,length(cq))); /* the water stays flat over the cube */ vec2 e=vec2(1./256.,1./160.); float l=texture2D(tWater,uv-vec2(e.x,0.)).x,r=texture2D(tWater,uv+vec2(e.x,0.)).x,d=texture2D(tWater,uv-vec2(0.,e.y)).x,u=texture2D(tWater,uv+vec2(0.,e.y)).x; vec2 g=vec2(r-l,u-d);
      uv+=clamp(g*.030,-.02,.02)*wv; spec=clamp(dot(g,normalize(vec2(-.5,.8))),-.12,.30)*wv;
      uv+=vec2(sin(vUv.y*9.+uTime*1.1)+.5*sin(vUv.y*21.-uTime*1.7),cos(vUv.x*8.+uTime*.9))*.0011*wv; }
    for(int i=0;i<4;i++){ vec4 s=uShock[i]; if(s.w<=0.) continue; vec2 q=(vUv-s.xy)*asp; float L=length(q); float k=(L-s.z)/.07; float f=exp(-k*k)*s.w; uv-=q/max(L,.001)/asp*f*.035; ca+=f*.006; }
    vec2 cd=(uv-.5)*ca; vec3 c=smoothed(uv); if(ca>.0004) c.rb=vec2(texture2D(tDiffuse,uv+cd).r,texture2D(tDiffuse,uv-cd).b);
    c=spec>0.?c+spec*vec3(.35,.75,.8)*.45:c*(1.+spec*2.2);
    vec2 v=(vUv-.5); float vg=dot(v,v)*2.; c*=1.-uVig*vg*1.15;
    if(uSurge>.01){ float e=smoothstep(.42,1.,vg); float a=atan(v.y,v.x)+uTime*.8; vec3 rb=mix(vec3(1.,.62,.12),vec3(.15,.7,1.),.5+.5*sin(a*2.)); c+=rb*e*uSurge*.22; }
    c=mix(c,uFlash.rgb,uFlash.a);
    c=aces(c*uExp); float g=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(g)*vec3(.72,.8,.95),uDesat);
    c=pow(c,vec3(1./2.2)); c+=(hh(vUv*917.+fract(uTime))-.5)*.011; gl_FragColor=vec4(c,1.); }`,
};

// Graphics tiers, best first: share of full resolution, edge smoothing samples, glow resolution, backdrop resolution, backdrop drawn every n-th frame.
// Multisampling is more than half of the frame on weak chips, so from the second tier on a filter in the final pass smooths edges instead.
const TIERS = [[1, 4, 0.5, 0.6, 1], [1, 0, 0.5, 0.55, 2], [0.85, 0, 0.45, 0.5, 2], [0.7, 0, 0.45, 0.5, 2], [0.55, 0, 0.4, 0.5, 3]];
const MAX_PIXELS = 3.2e6; // beyond about 2200 x 1440 nobody sees the difference, but the graphics chip does

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
    this.shared = { uTime: { value: 0 }, uSurge: { value: 0 }, uCaustic: { value: 0 }, uEnvTop: { value: new THREE.Color() }, uEnvMid: { value: new THREE.Color() }, uEnvLow: { value: new THREE.Color() } };
    this.water = new Water(r);
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.bgRT = [rt(), rt()]; this.bgMats = [null, null]; this.bgMix = 1;
    this.bgScene = new THREE.Scene(); this.bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.bgQuad.frustumCulled = false; this.bgScene.add(this.bgQuad); this.ncam = new THREE.Camera();
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 }, off: { value: new THREE.Vector2() } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,.9999,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ vec3 c=texture2D(b,vUv).rgb; if(k<1.){ float w=smoothstep(0.,.35,k*1.35-length(vUv-.5)); c=mix(texture2D(a,vUv).rgb,c,w)+vec3(.35,.6,.8)*w*(1.-w)*1.2; } gl_FragColor=vec4(c,1.); }` }));
    this.bg.frustumCulled = false; this.bg.renderOrder = -100; this.scene.add(this.bg);

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.65, 0.82); this.composer.addPass(this.bloom);
    this.final = new ShaderPass(FINAL); this.composer.addPass(this.final); this.fu = this.final.uniforms; this.final.renderToScreen = true;

    this.key = new THREE.DirectionalLight('#ffffff', 2.4); this.key.position.set(4, 9, 5); this.fill = new THREE.HemisphereLight('#9fc6ff', '#22303a', 1.3); this.scene.add(this.key, this.fill);

    this.yaw = 0.3; this.pitch = 0.86; this.vyaw = 0; this.tyaw = null; this.dist = 16; this.target = new THREE.Vector3(0, 2, 0);
    this.shake = 0; this.kick = 0; this.shocks = []; this.flash = 0; this.flashCol = new THREE.Color(); this.ca = 0; this.desat = 0; this.desatT = 0; this.waterAmt = 0; this.time = 0; this.energy = 0; this.auto = 0;
    this.tier = 0; this.maxPR = Math.min(window.devicePixelRatio || 1, 2); this.ft = 16; this.slow = 0; this.good = 0; this.tries = 0; this.tick = 0; this.ontier = null; this.rect = null; this.box = { n: 4, h: 4 };
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight, [q, samples, glow, back] = TIERS[this.tier], pr = Math.max(0.5, Math.min(this.maxPR, Math.sqrt(MAX_PIXELS / (w * h))) * q);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); }
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.bloom.setSize(w * pr * glow, h * pr * glow); this.tick = 0; this.fu.uPx.value.set(samples ? 0 : 1 / (w * pr), samples ? 0 : 1 / (h * pr));
    const bw = Math.round(w * pr * back), bh = Math.round(h * pr * back); for (const t of this.bgRT) t.setSize(bw, bh);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.fu.uAsp.value = w / h; this.onresize?.();
  }
  /** Drops resolution when frames run long, and recovers carefully. */
  adapt(ms) {
    if (this.lockQuality || ms > 250) return; // a hitch (tab switch, ad, loading) says nothing about the graphics chip
    this.ft += (ms - this.ft) * 0.06;
    if (this.ft > 21) { this.slow++; this.good = 0; } else { this.slow = Math.max(0, this.slow - 2); this.good = this.ft < 17.6 ? this.good + 1 : 0; }
    if (this.slow > 45 && this.tier < TIERS.length - 1) {
      // some devices are held at 30 fps to save power: if two steps down changed nothing, go back up and leave it
      if (this.drop && this.tier - this.drop.tier >= 2 && this.ft > this.drop.ft * 0.93) { this.setTier(this.drop.tier); this.lockQuality = true; return; }
      this.drop ||= { tier: this.tier, ft: this.ft }; this.setTier(this.tier + 1);
    } else if (this.good > 900 && this.tier > 0 && this.tries < 2) { this.tries++; this.drop = null; this.setTier(this.tier - 1); } // 15 smooth seconds: try one step up
  }
  setTier(n) { this.tier = Math.max(0, Math.min(TIERS.length - 1, n | 0)); this.slow = this.good = 0; this.ft = 16; this.resize(); this.ontier?.(this.tier); }
  setBackground(mat, instant) {
    if (this.bgMats[1] === mat) return;
    this.bgMats[0] = this.bgMats[1]; this.bgMats[1] = mat; this.bgMix = instant || !this.bgMats[0] ? 1 : 0;
  }
  addShock(x, y, z, amp = 1, speed = 1.3) { const s = this.project(x, y, z); this.shocks.push({ x: s.x / this.w, y: 1 - s.y / this.h, r: 0, a: amp, speed }); if (this.shocks.length > 4) this.shocks.shift(); if (this.waterAmt > 0.01) this.water.drop(s.x / this.w, 1 - s.y / this.h, 0.06, amp * 1.1); }
  flashTo(col, a) { this.flashCol.set(col); this.flash = Math.max(this.flash, a); }
  project(x, y, z) { const v = this._v ||= new THREE.Vector3(); v.set(x, y, z).project(this.camera); return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h }; }
  /** World position under a screen pixel at a fixed distance in front of the camera, plus world units per pixel there. */
  atScreen(px, py, depth, out = new THREE.Vector3()) {
    out.set((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const f = this.camera.getWorldDirection(new THREE.Vector3()); out.multiplyScalar(depth / out.dot(f)).add(this.camera.position);
    return { p: out, upp: (2 * depth * Math.tan((this.camera.fov * Math.PI) / 360)) / this.h };
  }
  ray(px, py) { const rc = this._rc ||= new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1), this.camera); return rc.ray; }

  /** Distance at which the board (with its lifted layers) fills the free screen rectangle. */
  fitDistance() {
    const R = this.rect || { x: 0, y: 0, w: this.w, h: this.h }, { n, h, pad = 0 } = this.box, tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const e = n * 0.55 + pad, mid = h / 2, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), ca = Math.cos(this.yaw), sa = Math.sin(this.yaw);
    let d = 1;
    for (const y of [-mid - 0.35, mid]) for (const [a, b] of [[e, e], [e, -e], [-e, e], [-e, -e]]) {
      const x = a * ca - b * sa, z = a * sa + b * ca, vy = y * cp - z * sp, vz = y * sp + z * cp; // camera-space right, up and towards-camera
      d = Math.max(d, vz + Math.abs(x) / (tan * (R.w / this.h)), vz + Math.abs(vy) / (tan * (R.h / this.h)));
    }
    return d;
  }
  updateCamera(dt) {
    if (this.tyaw !== null) { const k = 1 - Math.exp(-dt * 11); this.yaw += (this.tyaw - this.yaw) * k; if (Math.abs(this.tyaw - this.yaw) < 0.001) this.tyaw = null; } else { this.yaw += this.vyaw * dt + this.auto * dt; this.vyaw *= Math.exp(-dt * 5); }
    const want = this.fitDistance(); this.dist += (want - this.dist) * (1 - Math.exp(-dt * 5));
    this.target.y += (this.box.h / 2 - this.target.y) * (1 - Math.exp(-dt * 5));
    const c = this.camera, d = this.dist * (1 - this.kick * 0.05), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.kick *= Math.exp(-dt * 7); this.shake *= Math.exp(-dt * 6.5);
    const s = this.shake * this.shake * 0.5, t = this.time * 38;
    const ox = (Math.sin(t) + Math.sin(t * 1.7 + 1)) * s, oy = (Math.sin(t * 1.3 + 2) + Math.sin(t * 2.1)) * s;
    c.position.set(Math.sin(this.yaw) * cp * d, sp * d + this.target.y, Math.cos(this.yaw) * cp * d); c.lookAt(0, this.target.y, 0); c.translateX(ox); c.translateY(oy); c.rotateZ(Math.sin(t * 0.9) * s * 0.05);
    const R = this.rect; if (R) { this.vo ||= { x: 0, y: 0 }; const k = this.vo.init ? 1 - Math.exp(-dt * 6) : 1; this.vo.init = true; this.vo.x += (this.w / 2 - (R.x + R.w / 2) - this.vo.x) * k; this.vo.y += (this.h / 2 - (R.y + R.h / 2) - this.vo.y) * k; c.setViewOffset(this.w, this.h, this.vo.x, this.vo.y, this.w, this.h); }
    c.updateMatrixWorld(); c.updateProjectionMatrix();
  }
  render(dt) {
    const t = this.time += dt, u = this.fu; this.shared.uTime.value = t;
    for (const m of this.bgMats) if (m) { m.uniforms.uTime.value = t; m.uniforms.uAsp.value = this.w / this.h; m.uniforms.uYaw.value = this.yaw; m.uniforms.uPitch.value = this.pitch; m.uniforms.uEnergy.value = this.energy; }
    if (this.bgMix < 1) this.bgMix = Math.min(1, this.bgMix + dt / 1.1);
    // weaker tiers reuse the last backdrop for a frame or two, except while the view turns or the world changes
    const every = TIERS[this.tier][4], still = Math.abs(this.yaw - (this._by ?? 9)) < 0.004 && this._bm === this.bgMats[1] && this.bgMix >= 1, draw = this.tick++ % every === 0 || !still; if (draw) { this._by = this.yaw; this._bm = this.bgMats[1]; }
    for (const i of [0, 1]) if (draw && this.bgMats[i] && (i || this.bgMix < 1)) { this.bgQuad.material = this.bgMats[i]; this.renderer.setRenderTarget(this.bgRT[i]); this.renderer.render(this.bgScene, this.ncam); }
    this.renderer.setRenderTarget(null);
    const bu = this.bg.material.uniforms; bu.a.value = this.bgRT[0].texture; bu.b.value = this.bgRT[1].texture; bu.k.value = this.bgMix;
    if (this.waterAmt > 0.01) { this.water.step(dt, this.w / this.h); u.tWater.value = this.water.a.texture; }
    u.uWater.value = this.waterAmt; u.uTime.value = t; { const R = this.rect; if (R) u.uCalm.value.set((R.x + R.w / 2) / this.w, 1 - (R.y + R.h / 2) / this.h, Math.min(R.w, R.h * 1.15) / 2 / this.w, R.h / 2 / this.h); }
    this.shocks = this.shocks.filter((s) => (s.r += dt * s.speed) < 1.5);
    u.uShock.value.forEach((v, i) => { const s = this.shocks[i]; if (s) v.set(s.x, s.y, s.r, s.a * Math.max(0, 1 - s.r / 1.4)); else v.w = 0; });
    this.ca *= Math.exp(-dt * 5); u.uCA.value = this.ca * 0.02; this.flash *= Math.exp(-dt * 9); u.uFlash.value.set(this.flashCol.r, this.flashCol.g, this.flashCol.b, Math.min(0.6, this.flash));
    this.desat += (this.desatT - this.desat) * (1 - Math.exp(-dt * 2.5)); u.uDesat.value = this.desat; u.uSurge.value = this.shared.uSurge.value;
    this.composer.render(dt);
  }
}
