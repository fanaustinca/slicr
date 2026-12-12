// Thin wrapper for shader-driven instancing: name the attributes, push rows every frame.
import * as THREE from 'three';
export class Inst {
  constructor(scene, base, mat, max, sizes, order = 0) {
    const g = new THREE.InstancedBufferGeometry();
    if (base.index) g.setIndex(base.index);
    for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
    this.sizes = sizes; this.arr = {}; this.max = max; this.n = 0;
    for (const [k, s] of Object.entries(sizes)) { this.arr[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.arr[k]); }
    this.g = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(row) { if (this.n >= this.max) return; for (const k in row) this.arr[k].array.set(row[k], this.n * this.sizes[k]); this.n++; }
  end() { for (const k in this.arr) { const a = this.arr[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * this.sizes[k]); a.needsUpdate = true; } this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; }
}
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, premultipliedAlpha: true };
