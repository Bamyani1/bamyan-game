/** Parked zarangs and motorbikes: the full model close by, a clustered low-poly copy further away and in shadows. */
import * as THREE from 'three';
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
const MAX = 48,
  FULL = 2,
  NEAR = 16,
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  up = new THREE.Vector3(0, 1, 0);
type Px = { d: Uint8ClampedArray; n: number } | null;
/** Small readable copy of a texture. */
function pixels(t: THREE.Texture | null): Px {
  if (!t?.image) return null;
  try {
    const n = 128,
      c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(t.image as CanvasImageSource, 0, 0, n, n);
    return { d: x.getImageData(0, 0, n, n).data, n };
  } catch {
    return null;
  }
}
/** Merges all parts and snaps vertices to a grid, keeping one coloured vertex per cell. */
function cluster(parts: { m: THREE.Mesh; mat: THREE.Matrix4 }[], cell: number) {
  const ids = new Map<string, number>(),
    pos: number[] = [],
    col: number[] = [],
    cnt: number[] = [],
    ix: number[] = [],
    seen = new Set<string>(),
    v = new THREE.Vector3(),
    c = new THREE.Color();
  for (const { m, mat } of parts) {
    const g = m.geometry,
      P = g.attributes.position,
      U = g.attributes.uv,
      I = g.index,
      mt = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial,
      px = pixels(mt.map),
      map = new Int32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mat);
      const k = `${Math.round(v.x / cell)},${Math.round(v.y / cell)},${Math.round(v.z / cell)}`;
      let id = ids.get(k);
      if (id === undefined) {
        ids.set(k, (id = cnt.length));
        pos.push(0, 0, 0);
        col.push(0, 0, 0);
        cnt.push(0);
      }
      map[i] = id;
      c.setRGB(1, 1, 1);
      if (px && U) {
        const f = (q: number) => Math.min(px.n - 1, Math.floor((q - Math.floor(q)) * px.n)),
          o = (f(mt.map!.flipY ? 1 - U.getY(i) : U.getY(i)) * px.n + f(U.getX(i))) * 4;
        c.setRGB(px.d[o] / 255, px.d[o + 1] / 255, px.d[o + 2] / 255, THREE.SRGBColorSpace);
      }
      c.multiply(mt.color);
      pos[id * 3] += v.x;
      pos[id * 3 + 1] += v.y;
      pos[id * 3 + 2] += v.z;
      col[id * 3] += c.r;
      col[id * 3 + 1] += c.g;
      col[id * 3 + 2] += c.b;
      cnt[id]++;
    }
    const n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) {
      const a = map[I ? I.getX(i) : i],
        b = map[I ? I.getX(i + 1) : i + 1],
        d = map[I ? I.getX(i + 2) : i + 2];
      if (a === b || b === d || a === d) continue;
      const k = [a, b, d].sort((p, q) => p - q).join();
      if (seen.has(k)) continue;
      seen.add(k);
      ix.push(a, b, d);
    }
  }
  for (let i = 0; i < cnt.length; i++)
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] /= cnt[i];
      col[i * 3 + k] /= cnt[i];
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export class Parked {
  private full: THREE.InstancedMesh[] = [];
  private base: THREE.Matrix4[] = [];
  private low!: THREE.InstancedMesh;
  private far = 0;
  private all = 0;
  spots: Spot[] = [];
  tris = 0;
  constructor(scene: THREE.Object3D, root: THREE.Object3D, cell: number, adopt: (m: THREE.Material) => void) {
    scene.updateMatrixWorld(true);
    const parts: { m: THREE.Mesh; mat: THREE.Matrix4 }[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !/col|hull/i.test(m.name)) parts.push({ m, mat: m.matrixWorld.clone() });
    });
    let lo = 1e9;
    const v = new THREE.Vector3();
    for (const p of parts) {
      const P = p.m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) lo = Math.min(lo, v.fromBufferAttribute(P, i).applyMatrix4(p.mat).y);
    }
    // stand on the ground whatever the model origin is
    const down = new THREE.Matrix4().makeTranslation(0, -lo, 0);
    for (const p of parts) {
      p.mat.premultiply(down);
      const im = new THREE.InstancedMesh(p.m.geometry, p.m.material, FULL);
      im.count = 0;
      im.receiveShadow = true;
      im.frustumCulled = false;
      root.add(im);
      this.full.push(im);
      this.base.push(p.mat);
    }
    const g = cluster(parts, cell),
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide });
    adopt(mat);
    this.tris = g.index!.count / 3;
    const l = (this.low = new THREE.InstancedMesh(g, mat, MAX));
    l.count = 0;
    l.castShadow = l.receiveShadow = true;
    l.frustumCulled = false;
    l.onBeforeShadow = () => {
      l.count = this.all;
    };
    l.onAfterShadow = () => {
      l.count = this.far;
    };
    root.add(l);
  }
  update(x: number, z: number) {
    const s = this.spots
      .map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) }))
      .filter((q) => q.d < 130)
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX);
    const near = s.filter((q) => q.d < NEAR).slice(0, FULL),
      rest = s.slice(near.length),
      order = [...rest, ...near];
    order.forEach(({ p }, i) => {
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromAxisAngle(up, p.yaw), one);
      this.low.setMatrixAt(i, _m);
    });
    this.far = rest.length;
    this.all = order.length;
    this.low.count = this.far;
    this.low.instanceMatrix.needsUpdate = true;
    this.full.forEach((im, k) => {
      near.forEach(({ p }, i) => {
        _m.compose(_p.set(p.x, p.y, p.z), _q.setFromAxisAngle(up, p.yaw), one).multiply(this.base[k]);
        im.setMatrixAt(i, _m);
      });
      im.count = near.length;
      im.instanceMatrix.needsUpdate = true;
    });
  }
}
