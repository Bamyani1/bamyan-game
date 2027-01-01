import * as THREE from 'three';
import type { CSM } from 'three/examples/jsm/csm/CSM.js';
import { WAYS, type Parts } from './parts';
type Sees = { intersectsFrustum(f: THREE.Frustum): boolean };
const plain = (m: THREE.Mesh, f: THREE.Frustum) => (THREE.Mesh.prototype as unknown as Sees).intersectsFrustum.call(m, f),
  GAP = 300,
  /** the eight ways a wall can look, and the first again: x and z */ EIGHTH = Float64Array.from({ length: 18 }, (_, i) => (i & 1 ? Math.sin : Math.cos)(((i >> 1) * Math.PI) / 4));
/** Index ranges of one mesh for one pass, as the multi draw call wants them: bytes and counts. */
class Ranges {
  n = 0;
  sum = 0;
  at = new Int32Array(0);
  len = new Int32Array(0);
  /** how far away each one begins, squared */ way = new Float64Array(0);
  room(n: number) {
    if (this.at.length < n) {
      this.at = new Int32Array(n);
      this.len = new Int32Array(n);
      this.way = new Float64Array(n);
    }
  }
  /** The nearest first: what stands behind it is then not worked out at all. */
  sort() {
    const by = Array.from({ length: this.n }, (_, i) => i).sort((a, b) => this.way[a] - this.way[b]),
      [at, len] = [this.at.slice(0, this.n), this.len.slice(0, this.n)];
    by.forEach((k, i) => {
      this.at[i] = at[k];
      this.len[i] = len[k];
    });
  }
}
/** What the picture and the shadow maps can see in this frame. Nothing here remembers an older view, so a fast turn never shows a gap. */
export class View {
  /** tests: draw everything, as if nothing were out of view */ all = false;
  /** tests: do not draw the nearest parts first */ anyOrder = false;
  /** the picture: 6 planes; nearest shadow map: its box, and the side from which a shadow can still fall into the near part of the picture */
  private main = new Float64Array(24);
  private near = new Float64Array(48);
  private nn = 0;
  private far = new Float64Array(24);
  private P = this.main;
  private n = 6;
  private f = new THREE.Frustum();
  private m = new THREE.Matrix4();
  private d = new THREE.Vector3();
  private maps: THREE.Frustum[];
  private shade = new Ranges();
  /** The two wide shadow maps are read only from some way off. What throws its whole shadow nearer than that, down to the lowest ground around, is left out of them.
   *  How far off, less what the eye may move until the map is drawn again; the lowest ground there. */ private hole = [0, 0, 0];
  private low = [0, 0, 0];
  private spot = new THREE.Vector3(1e9, 0, 0);
  private pass0 = 0;
  /** height of the ground, set when the world is there */ ground: ((x: number, z: number) => number) | null = null;
  private ext: { multiDrawElementsWEBGL(...a: unknown[]): void } | null;
  constructor(
    private csm: CSM,
    private cam: THREE.PerspectiveCamera,
    private r: THREE.WebGLRenderer,
  ) {
    this.maps = csm.lights.map((l) => l.shadow.getFrustum());
    this.ext = r.getContext().getExtension('WEBGL_multi_draw');
  }
  private put(a: Float64Array, i: number, x: number, y: number, z: number, w: number) {
    a[i * 4] = x;
    a[i * 4 + 1] = y;
    a[i * 4 + 2] = z;
    a[i * 4 + 3] = w;
  }
  private copy(a: Float64Array, f: THREE.Frustum) {
    for (let i = 0; i < 6; i++) {
      const p = f.planes[i],
        n = p.normal;
      this.put(a, i, n.x, n.y, n.z, p.constant);
    }
  }
  /** After the camera and the shadow cameras have their place, before anything is drawn. */
  frame() {
    this.holes();
    const c = this.cam,
      l = this.csm.lights[0],
      D = this.csm.lightDirection,
      p = c.position;
    this.copy(this.main, this.f.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)));
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
    l.shadow.updateMatrices(l);
    this.copy(this.near, this.maps[0]);
    this.nn = 6;
    // A thing outside one of these planes throws no shadow into the near part, if the light does not lead through the plane. 8 m of room: light thrown back by the ground is looked up beside a surface.
    const add = (x: number, y: number, z: number, w: number) => {
      if (x * D.x + y * D.y + z * D.z <= 0) this.put(this.near, this.nn++, x, y, z, w + 8);
    };
    for (let i = 0; i < 4; i++) {
      const q = this.main,
        o = i * 4;
      add(q[o], q[o + 1], q[o + 2], q[o + 3]);
    }
    c.getWorldDirection(this.d);
    const { x, y, z } = this.d,
      w = x * p.x + y * p.y + z * p.z;
    add(x, y, z, -w);
    add(-x, -y, -z, w + this.csm.maxFar * 0.0715 + 0.5);
  }
  private holes() {
    const c = this.csm,
      p = this.cam.position,
      G = this.ground,
      moved = p.distanceToSquared(this.spot) > 36;
    if (moved) this.spot.copy(p);
    for (let i = 1; i < this.maps.length; i++) {
      const r = c.breaks[i - 1] * c.maxFar - 8 * i;
      this.hole[i] = G && !this.all && r > 4 && c.lightDirection.y < -0.08 ? r : 0;
      if (!G || !moved) continue;
      let y = G(p.x, p.z);
      for (let k = 0; k < 24; k++) y = Math.min(y, G(p.x + Math.cos(k * 0.785) * r * (((k >> 3) + 1) / 3), p.z + Math.sin(k * 0.785) * r * (((k >> 3) + 1) / 3)));
      this.low[i] = y - 3 * i;
    }
  }
  /** Does all shadow of this box fall where the map of this pass is not read? */
  private idle(pass: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const R = this.hole[pass];
    if (!R) return false;
    const p = this.cam.position,
      D = this.csm.lightDirection,
      low = this.low[pass],
      t = Math.max(0, (y1 - low) / -D.y),
      out = (sx: number, sz: number, y: number) => Math.max(p.x - x0 - sx, x1 + sx - p.x) ** 2 + Math.max(p.z - z0 - sz, z1 + sz - p.z) ** 2 + y * y > R * R;
    return !out(0, 0, Math.max(Math.abs(y1 - p.y), Math.abs(y0 - p.y))) && !out(D.x * t, D.z * t, low - p.y);
  }
  /** The same for a thing that is drawn as a whole. */
  lost(o: THREE.Object3D, f: THREE.Frustum) {
    const pass = this.pass(f);
    if (pass < 1 || !this.hole[pass]) return false;
    const m = o as THREE.InstancedMesh,
      s = m.boundingSphere ?? m.geometry?.boundingSphere;
    if (!s) return false;
    const { x, y, z } = this.d.copy(s.center).applyMatrix4(o.matrixWorld),
      r = s.radius * o.matrixWorld.getMaxScaleOnAxis();
    return this.idle(pass, x - r, y - r, z - r, x + r, y + r, z + r);
  }
  /** -1 the picture, 0 to 2 a shadow map (0 is the nearest) */
  pass(f: THREE.Frustum) {
    return this.maps.indexOf(f);
  }
  /** The mesh is drawn only in the passes that `when` names, numbered as in pass(). For a plain shape that throws the wide shadows of a fine one. */
  only(m: THREE.Mesh, when: (pass: number) => boolean) {
    (m as unknown as Sees).intersectsFrustum = (f) => when(this.pass(f)) && (Object.getPrototypeOf(m) as Sees).intersectsFrustum.call(m, f);
  }
  /** Chooses the pass for ball() and box(). */
  look(pass: number) {
    this.pass0 = Math.max(0, pass);
    if (pass < 0) {
      this.P = this.main;
      this.n = 6;
    } else if (!pass) {
      this.P = this.near;
      this.n = this.nn;
    } else {
      this.copy(this.far, this.maps[pass]);
      this.P = this.far;
      this.n = 6;
    }
  }
  ball(x: number, y: number, z: number, r: number) {
    if (this.all) return true;
    const P = this.P;
    for (let i = 0, o = 0; i < this.n; i++, o += 4) if (P[o] * x + P[o + 1] * y + P[o + 2] * z + P[o + 3] < -r) return false;
    return !this.pass0 || !this.idle(this.pass0, x - r, y - r, z - r, x + r, y + r, z + r);
  }
  box(b: ArrayLike<number>, k: number) {
    if (this.all) return true;
    const P = this.P;
    for (let i = 0, o = 0; i < this.n; i++, o += 4) {
      const x = P[o],
        y = P[o + 1],
        z = P[o + 2];
      if (x * b[x > 0 ? k + 3 : k] + y * b[y > 0 ? k + 4 : k + 1] + z * b[z > 0 ? k + 5 : k + 2] + P[o + 3] < 0) return false;
    }
    return !this.pass0 || !this.idle(this.pass0, b[k], b[k + 1], b[k + 2], b[k + 3], b[k + 4], b[k + 5]);
  }
  /** from the eye to a box, on the map, squared */
  private way(b: ArrayLike<number>, k: number) {
    const p = this.cam.position,
      x = Math.max(b[k] - p.x, p.x - b[k + 3], 0),
      z = Math.max(b[k + 2] - p.z, p.z - b[k + 5], 0);
    return x * x + z * z;
  }
  /** Can the eye be before a wall that looks this way (parts.ts) and stands somewhere in the box? A flat roof shows from above only. */
  private faces(b: ArrayLike<number>, k: number, w: number) {
    const c = this.cam.position;
    if (w > 8) return true;
    if (w === 8) return c.y > b[k + 1] - 0.5;
    for (let q = w; q < w + 2; q++) {
      const x = EIGHTH[q * 2],
        z = EIGHTH[q * 2 + 1];
      if (x * c.x + z * c.z - Math.min(x * b[k], x * b[k + 3]) - Math.min(z * b[k + 2], z * b[k + 5]) > -0.5) return true;
    }
    return false;
  }
  private pick(R: Ranges, q: Parts, bytes: number, pass: number, use?: (key: number, group: number, pass: number) => boolean) {
    const N = q.start.length;
    R.room(N);
    let n = 0,
      sum = 0,
      end = -1;
    const gap = this.ext ? GAP : 1e9;
    /* in the picture a far house shows only the walls that look to the eye: first what no part of the mesh can show, then part by part */ const W = pass < 0 && !this.all ? q.way : undefined;
    let off = 0;
    if (W) for (let w = 0; w < WAYS; w++) if (!this.faces(q.wayBox!, w * 6, w)) off |= 1 << w;
    for (let i = 0; i < N; i++) {
      if (W && ((off >> W[i]) & 1 || !this.faces(q.box, i * 6, W[i]))) {
        if (this.ext) end = -1;
        continue;
      }
      if (use && !use(q.key[i], q.group[i], pass)) {
        if (this.ext) end = -1;
        continue;
      }
      if (!this.box(q.box, i * 6)) continue;
      const s = q.start[i],
        e = s + q.count[i],
        way = this.way(q.box, i * 6);
      if (end >= 0 && s - end <= gap) {
        R.len[n - 1] += e - end;
        sum += e - end;
        R.way[n - 1] = Math.min(R.way[n - 1], way);
      } else {
        R.way[n] = way;
        R.at[n] = s * bytes;
        R.len[n++] = e - s;
        sum += e - s;
      }
      end = e;
    }
    R.n = n;
    R.sum = sum;
    return n > 0;
  }
  private open(R: Ranges, g: THREE.BufferGeometry, bytes: number) {
    if (R.n === 1) g.setDrawRange(R.at[0] / bytes, R.len[0]);
    else g.setDrawRange(0, 0);
  }
  /** The shader and the buffers of the mesh are still set, so its ranges can go out in one call. */
  private send(R: Ranges, bytes: number) {
    if (R.n < 2) return;
    const gl = this.r.getContext();
    this.ext!.multiDrawElementsWEBGL(gl.TRIANGLES, R.len, 0, bytes === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, R.at, 0, R.n);
    this.r.info.render.triangles += R.sum / 3;
  }
  /** The mesh draws only those of its parts (geometry.userData.parts) that a pass can see. use: which parts count at all. shadow = false: its shadow pass stays as it is. sorted: the nearest parts are drawn first. */
  divide(m: THREE.Mesh, use?: (key: number, group: number, pass: number) => boolean, shadow = true, sorted?: () => boolean) {
    const R = new Ranges(),
      S = this.shade,
      by = () => (m.geometry.index!.array as Uint16Array).BYTES_PER_ELEMENT,
      whole = () => m.geometry.setDrawRange(0, m.geometry.userData.full ?? Infinity),
      always = !m.frustumCulled;
    m.frustumCulled = true;
    (m as unknown as Sees).intersectsFrustum = (f) => {
      const pass = this.pass(f);
      if (!(always && this.all) && !plain(m, f)) return false;
      if (pass >= 0 && !shadow) return true;
      this.look(pass);
      return this.pick(pass < 0 ? R : S, m.geometry.userData.parts, by(), pass, use);
    };
    m.onBeforeRender = () => {
      if (R.n > 1 && !this.anyOrder && sorted?.()) R.sort();
      this.open(R, m.geometry, by());
    };
    m.onAfterRender = () => {
      this.send(R, by());
      whole();
    };
    if (shadow) {
      m.onBeforeShadow = () => this.open(S, m.geometry, by());
      m.onAfterShadow = () => {
        this.send(S, by());
        whole();
      };
    }
  }
}
