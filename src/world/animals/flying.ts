import * as THREE from 'three';
import type { Game } from '../../core/types';
import { PARTS } from './birds';
/** One list of birds, drawn as three: those in the picture close by, those in the picture far off (light body), and those near enough to throw a shadow. */
export class Flying {
  /** 36 numbers for each bird: see row() in birds.ts */ data: Float32Array;
  n = 0;
  private near: THREE.InstancedMesh;
  private far: THREE.InstancedMesh;
  private cast: THREE.InstancedMesh;
  constructor(g: Game, full: THREE.BufferGeometry, light: THREE.BufferGeometry, mat: THREE.Material, max: number) {
    this.data = new Float32Array(max * 36);
    const V = g.engine.view,
      cam = g.engine.camera,
      D = this.data;
    const make = (geo: THREE.BufferGeometry, name: string) => {
      for (const [n, s] of PARTS) geo.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(geo, mat, max);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.visible = false;
      m.count = 0;
      m.name = name;
      g.scene.add(m);
      return m;
    };
    this.near = make(full, 'smallbirds');
    this.far = make(light, 'smallfar');
    this.cast = make(light.clone(), 'smallcast');
    this.cast.castShadow = true;
    // a bird is smaller than a point of the widest shadow map
    (this.cast as unknown as { intersectsFrustum(f: THREE.Frustum): boolean }).intersectsFrustum = (f) => {
      const p = V.pass(f);
      return p === 0 || p === 1;
    };
    this.cast.frustumCulled = true;
    const put = (m: THREE.InstancedMesh, o: number) => {
      const i = m.count++,
        A = m.instanceMatrix.array;
      for (let e = 0; e < 16; e++) A[i * 16 + e] = D[o + e];
      o += 16;
      for (const [n, s] of PARTS) {
        const a = m.geometry.attributes[n].array;
        for (let e = 0; e < s; e++) a[i * s + e] = D[o++];
      }
    };
    const all = [this.near, this.far, this.cast];
    g.engine.before.push(() => {
      for (const m of all) m.count = 0;
      V.look(-1);
      const c = cam.position,
        k = 31 * cam.projectionMatrix.elements[5];
      for (let i = 0, o = 0; i < this.n; i++, o += 36) {
        const x = D[o + 12],
          y = D[o + 13],
          z = D[o + 14],
          s = Math.hypot(D[o], D[o + 1], D[o + 2]),
          d = Math.hypot(x - c.x, y - c.y, z - c.z);
        if (d < 110) put(this.cast, o);
        if (V.ball(x, y, z, s * 3)) put(d > k && !V.all ? this.far : this.near, o);
      }
      for (const m of all) {
        const n = m.count;
        m.visible = n > 0;
        if (n) {
          m.instanceMatrix.needsUpdate = true;
          for (const [q] of PARTS) m.geometry.attributes[q].needsUpdate = true;
        }
      }
    });
  }
}
