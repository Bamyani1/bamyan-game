import * as THREE from 'three';
import type { KeyBone, Rig } from '../actors/rig';
import type { Model } from './models';

/** Bones that carry clothes, backpack and sling; arms do not pull at them. */
const BONES: KeyBone[] = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'L_Clavicle', 'R_Clavicle'],
  N = 44,
  WIDE = 0.031,
  /** clear of the cloth, m */ OFF = 0.007,
  /** a gun on the backpack bends with it, see tools/characters/jan/pack.py */ PACKED = [0, 0.3, 0.34, 0.36, 0, 0, 0],
  BARE = [0, 0, 0.45, 0.55, 0, 0, 0],
  COLOUR: Partial<Record<string, number>> = { enfield: 0x7a6742, double: 0x5a3b24 };
const V = () => new THREE.Vector3(),
  _a = V(),
  _b = V(),
  _c = V(),
  _d = V(),
  _e = V(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  soft = (x: number) => x * x * (3 - 2 * x),
  UP = new THREE.Vector3(0, 1, 0);

/** A knot of the band in the resting pose: its two edges, and how much each bone moves it. */
interface Knot {
  l: THREE.Vector3;
  r: THREE.Vector3;
  w: number[];
}
let web: THREE.DataTexture | null = null;
/** Woven webbing: ribs across, a darker edge with its seam. */
function weave() {
  if (web) return web;
  const w = 32,
    h = 16,
    d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, w - 1 - x),
        rib = 0.5 + 0.5 * Math.sin(((y + (x % 8 < 4 ? x % 8 : 8 - (x % 8))) / 4) * Math.PI * 2),
        v = (0.72 + 0.28 * rib) * (edge < 1 ? 0.6 : edge === 3 ? 0.75 : 1),
        i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = Math.round(255 * v);
      d[i + 3] = 255;
    }
  web = new THREE.DataTexture(d, w, h);
  web.colorSpace = THREE.SRGBColorSpace;
  web.wrapS = web.wrapT = THREE.RepeatWrapping;
  web.magFilter = THREE.LinearFilter;
  web.minFilter = THREE.LinearMipmapLinearFilter;
  web.generateMipmaps = true;
  web.anisotropy = 4;
  web.needsUpdate = true;
  return web;
}

/** The band round his body in the resting pose. `rest`: the gun there, `a` and `b` its two rings, `off0` metres clear of the cloth, `w0` how the gun hangs on his bones. */
function round(r: Rig, rest: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, off0: number, pack: boolean, w0: number[]): Knot[] {
    /* the band stays in the plane of the barrel: what he wears, cut by it, and a string pulled tight round the front of that */
    const { bones } = r.def,
      own = !!r.def.tall,
      A = a.clone().applyMatrix4(rest),
      B = b.clone().applyMatrix4(rest),
      along = V().set(A.x - B.x, A.y - B.y, 0).normalize(),
      side = V().set(along.y, -along.x, 0),
      off = side.dot(A),
      cut: { u: number; v: number; w: number[] }[] = [];
    r.def.meshes.forEach((d, n) => {
      const geo = r.full[n]?.geometry ?? d.geo,
        G = geo.attributes,
        bd = G.aBd,
        I = geo.index;
      if (!bd || !I) return;
      const bone = d.joints.map((j) => BONES.findIndex((k) => r.key[k] === j)),
        arm = d.joints.map((j) => (own ? /Arm|Forearm|Hand|Finger/ : /Arm|Forearm|Hand|Finger|Head/).test(bones[j].name)),
        ok = new Int8Array(bd.count);
      const wears = (i: number) => {
        if (ok[i]) return ok[i] > 0;
        const k = bd.getW(i) + 0.02,
          kind = Math.floor(k),
          what = Math.floor((k - kind) * 20);
        let n = 0;
        for (let c = 0; c < 4; c++) if (arm[G.skinIndex.getComponent(i, c)]) n += G.skinWeight.getComponent(i, c);
        const yes = (own ? kind < 4 && (what === 1 || what === 3 || what === 4 || (what === 5 && pack)) : kind === 0) && n < 0.5;
        ok[i] = yes ? 1 : -1;
        return yes;
      };
      for (let t = 0; t < I.count; t += 3) {
        for (let e = 0; e < 3; e++) {
          const i = I.getX(t + e),
            j = I.getX(t + ((e + 1) % 3));
          if (i > j || !wears(i) || !wears(j)) continue;
          _a.fromBufferAttribute(bd as THREE.BufferAttribute, i);
          _b.fromBufferAttribute(bd as THREE.BufferAttribute, j);
          /* under its middle and under both its edges */
          for (const edge of [-WIDE / 2, 0, WIDE / 2]) {
            const p = side.dot(_a) - off - edge,
              q = side.dot(_b) - off - edge;
            if (p * q > 0 || p === q) continue;
            _c.lerpVectors(_a, _b, p / (p - q));
            const w = BONES.map(() => 0),
              n = Math.abs(p) < Math.abs(q) ? i : j;
            for (let c = 0; c < 4; c++) {
              const b = bone[G.skinIndex.getComponent(n, c)];
              if (b >= 0) w[b] += G.skinWeight.getComponent(n, c);
            }
            const s = w.reduce((a, b) => a + b, 0);
            cut.push({ u: along.dot(_c), v: _c.z, w: s > 0.05 ? w.map((a) => a / s) : w0 });
          }
        }
      }
    });
    const from = { u: along.dot(A), v: A.z, w: w0 },
      to = { u: along.dot(B), v: B.z, w: w0 },
      all = [...cut.filter((p) => p.v > Math.min(from.v, to.v)), to],
      line = [from];
    for (let c = from, n = 0; n < 80 && c !== to; n++) {
      let best = all[0] === c ? all[1] : all[0];
      for (const p of all) if ((best.u - c.u) * (p.v - c.v) - (best.v - c.v) * (p.u - c.u) < 0) best = p;
      if (n && best.u < 0.5 * (from.u + to.u) && best.v < to.v + 0.03) best = to;
      line.push((c = best));
    }
    /* the same steps all the way */
    const far = [0];
    for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i].u - line[i - 1].u, line[i].v - line[i - 1].v));
    const P = Array.from({ length: N }, (_, n) => {
      const s = (far[far.length - 1] * n) / (N - 1);
      let i = 1;
      while (i < line.length - 1 && far[i] < s) i++;
      const k = (s - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1]),
        a = line[i - 1],
        b = line[i];
      return { u: a.u + (b.u - a.u) * k, v: a.v + (b.v - a.v) * k, w: a.w.map((q, j) => q + (b.w[j] - q) * k) };
    });
    for (let t = 0; t < 3; t++)
      for (let i = 1; i < N - 1; i++) {
        P[i].u += ((P[i - 1].u + P[i + 1].u) / 2 - P[i].u) * 0.5;
        P[i].v += ((P[i - 1].v + P[i + 1].v) / 2 - P[i].v) * 0.5;
        P[i].w = P[i].w.map((q, j) => q * 0.5 + (P[i - 1].w[j] + P[i + 1].w[j]) * 0.25);
      }
    /* evened out it would cut the corners: where one still sticks through, the band goes out over it */
    for (let t = 0; t < 4; t++)
      for (let i = 1; i < N; i++) {
        const a = P[i - 1],
          b = P[i],
          l = Math.hypot(b.u - a.u, b.v - a.v) || 1,
          u = (b.v - a.v) / l,
          v = (a.u - b.u) / l;
        let d = 0;
        for (const c of line) {
          const s = ((c.v - a.v) * u - (c.u - a.u) * v) / l;
          if (s > -0.2 && s < 1.2) d = Math.max(d, (c.u - a.u) * u + (c.v - a.v) * v);
        }
        if (d > 0.05) continue;
        for (const p of [i > 1 && a, i < N - 1 && b])
          if (p) {
            p.u += u * d;
            p.v += v * d;
          }
      }
    return P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(N - 1, i + 1)],
        l = Math.hypot(b.u - a.u, b.v - a.v) || 1,
        k = i && i < N - 1 ? off0 : 0,
        c = V()
          .copy(along)
          .multiplyScalar(p.u + ((b.v - a.v) / l) * k)
          .addScaledVector(side, off + (side.dot(B) - off) * (i / (N - 1)))
          .setZ(p.v - ((b.u - a.u) / l) * k);
      return { l: c.clone().addScaledVector(side, -WIDE / 2), r: c.addScaledVector(side, WIDE / 2), w: p.w };
    });
}
/** The resting pose of all his bones. */
function resting(r: Rig) {
  const at = r.def.bones.map(() => new THREE.Matrix4());
  r.def.bones.forEach((b, i) => {
    at[i].compose(b.pos, b.quat, _a.set(1, 1, 1));
    if (b.parent >= 0) at[i].premultiply(at[b.parent]);
  });
  return at;
}
const RING = { a: V().set(0, 0.008, 0.47), b: V().set(0, -0.055, -0.24) },
  shapes = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The sling of anybody else with a rifle on his back, a child of that rifle: stiff, and one shape for all who wear the same. `off`: how the rifle hangs from Spine2. */
export function strap(r: Rig, m: THREE.Mesh, off: THREE.Matrix4) {
  const coat = r.full[0]?.geometry;
  if (!coat) return;
  let g = shapes.get(coat);
  if (!g) {
    const rest = resting(r)[r.key.Spine2].multiply(off),
      back = rest.clone().invert(),
      p: number[] = [],
      uv: number[] = [],
      ix: number[] = [];
    round(r, rest, RING.a, RING.b, 0.012, false, BARE).forEach((k, i) => {
      p.push(...k.l.applyMatrix4(back).toArray(), ...k.r.applyMatrix4(back).toArray());
      uv.push(0, i * 0.6, 1, i * 0.6);
      if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    });
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    shapes.set(coat, g);
  }
  m.geometry = g;
}

/** A long gun on his back, muzzle up behind his left shoulder, and its sling: over that shoulder, across his chest and under his right arm. In his hands the sling hangs from the gun. */
export class Sling {
  readonly band: THREE.Mesh;
  private rest = new THREE.Matrix4();
  private knots: Knot[] = [];
  private inv: THREE.Matrix4[] = [];
  private now = BONES.map(() => new THREE.Matrix4());
  private for: unknown = null;
  private pack = -1;
  private w = BARE;
  private tmp = new THREE.Object3D();
  private sway = V();
  private was = V();
  private mid = V();
  constructor(
    private m: Model,
    id: string,
  ) {
    const g = new THREE.BufferGeometry(),
      uv = new Float32Array(N * 4),
      ix: number[] = [];
    for (let i = 0; i < N; i++) {
      uv.set([0, i * 0.6, 1, i * 0.6], i * 4);
      if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.band = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: COLOUR[id] ?? 0x5b573f, map: weave(), roughness: 0.94, side: THREE.DoubleSide }));
    this.band.name = 'sling';
    this.band.frustumCulled = false;
    this.band.castShadow = this.band.receiveShadow = true;
    this.band.visible = false;
  }
  get fits() {
    return !!this.m.at('sling_a') && !!this.m.at('sling_b');
  }
  /** Laid out once for each man and each backpack. `pack`: metres that it stands out behind his back, 0 without. */
  private lay(r: Rig, pack: number) {
    if (this.for === r.def && this.pack === pack) return;
    this.for = r.def;
    this.pack = pack;
    this.w = pack ? PACKED : BARE;
    const at = resting(r);
    this.inv = BONES.map((k) => at[r.key[k]].clone().invert());
    /* the gun: flat on his back or his backpack, its left side towards him, the top of the barrel a little nearer */
    const muzzle = this.m.at('muzzle')?.z ?? 0.6,
      hip = _b.setFromMatrixPosition(at[r.key.Pelvis]).y,
      chest = _c.setFromMatrixPosition(at[r.key.Spine2]).clone(),
      lean = 0.52,
      tilt = pack ? 0.14 : 0.03,
      z = V().set(Math.sin(lean) * Math.cos(tilt), Math.cos(lean) * Math.cos(tilt), Math.sin(tilt)),
      x = V().set(0, 0, 1).addScaledVector(z, -z.z).normalize(),
      y = V().crossVectors(z, x),
      o = V().set(-0.17, hip + Math.min(0.225, 0.73 - muzzle * z.y), pack ? -0.425 : chest.z - 0.155);
    this.rest.makeBasis(x, y, z).setPosition(o);
    this.knots = round(r, this.rest, this.m.at('sling_a')!, this.m.at('sling_b')!, OFF, !!pack, this.w);
  }
  private bones(r: Rig) {
    for (let i = 0; i < BONES.length; i++) {
      r.inHand(this.tmp, BONES[i], this.inv[i]);
      this.now[i].copy(this.tmp.matrix);
    }
  }
  private moved(w: number[], p: THREE.Vector3, out: THREE.Vector3) {
    out.set(0, 0, 0);
    for (let i = 0; i < w.length; i++) if (w[i] > 0.001) out.addScaledVector(_e.copy(p).applyMatrix4(this.now[i]), w[i]);
    return out;
  }
  /** Puts the gun where it hangs, in the space of his body. */
  hang(r: Rig, o: THREE.Object3D, pack: number) {
    this.lay(r, pack);
    this.bones(r);
    const e = _m.elements.fill(0);
    this.w.forEach((w, i) => {
      if (w) this.now[i].elements.forEach((x, j) => (e[j] += x * w));
    });
    _m.multiply(this.rest).decompose(_a, _q, _b);
    o.matrixAutoUpdate = false;
    o.matrix.compose(_a, _q.normalize(), _b.set(1, 1, 1));
    o.matrixWorldNeedsUpdate = true;
  }
  /** Draws the band after the gun has its place. `on`: 1 round his chest .. 0 loose under the gun in his hands. */
  draw(r: Rig, o: THREE.Object3D, on: number, pack: number, dt = 0) {
    const { band } = this,
      p = band.geometry.attributes.position as THREE.BufferAttribute,
      n = band.geometry.attributes.normal as THREE.BufferAttribute;
    if (on > 0) {
      this.lay(r, pack);
      this.bones(r);
    }
    if (o.matrixAutoUpdate) o.updateMatrix();
    const A = this.m.at('sling_a')!.clone().applyMatrix4(o.matrix),
      B = this.m.at('sling_b')!.clone().applyMatrix4(o.matrix),
      k = soft(Math.max(0, Math.min(1, on))),
      way = V().subVectors(B, A),
      flat = V().crossVectors(way, UP),
      sag = 0.1 + 0.1 * Math.min(1, flat.length() / 0.45);
    if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0);
    flat.setLength(WIDE / 2);
    /* it swings after the gun */
    if (dt > 0) {
      _a.addVectors(A, B).multiplyScalar(0.5);
      _b.subVectors(_a, this.was).clampLength(0, 0.04);
      this.was.copy(_a);
      this.sway.multiplyScalar(Math.exp(-dt * 7)).sub(_b.multiplyScalar(0.7)).clampLength(0, 0.07);
    }
    r.local('Spine', this.mid);
    /* what the bones say about its two ends, against where the gun is */
    const dA = V(),
      dB = V();
    if (k > 0) {
      const K = this.knots;
      dA.copy(A).sub(this.moved(K[0].w, _c.addVectors(K[0].l, K[0].r).multiplyScalar(0.5), _d));
      dB.copy(B).sub(this.moved(K[N - 1].w, _c.addVectors(K[N - 1].l, K[N - 1].r).multiplyScalar(0.5), _d));
    }
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1),
        low = 4 * s * (1 - s);
      for (const e of [0, 1]) {
        _c.copy(A).addScaledVector(way, s).addScaledVector(flat, e ? 1 : -1).addScaledVector(this.sway, low);
        _c.y -= sag * low;
        /* it lies on his belly, not in it */
        const x = (_c.x - this.mid.x) / 0.2;
        if (k < 1 && Math.abs(x) < 1 && _c.y > this.mid.y - 0.3 && _c.z > this.mid.z - 0.05) _c.z = Math.max(_c.z, this.mid.z + 0.165 * Math.sqrt(1 - x * x));
        if (k > 0) {
          const q = this.knots[i];
          this.moved(q.w, e ? q.r : q.l, _d)
            .addScaledVector(dA, (1 - s) ** 6)
            .addScaledVector(dB, s ** 6);
          _c.lerp(_d, k);
        }
        p.setXYZ(2 * i + e, _c.x, _c.y, _c.z);
      }
    }
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(N - 1, i + 1);
      _a.fromBufferAttribute(p, 2 * b).sub(_b.fromBufferAttribute(p, 2 * a));
      _b.fromBufferAttribute(p, 2 * i + 1).sub(_c.fromBufferAttribute(p, 2 * i));
      /* out from his body */ _a.cross(_b).normalize().negate();
      n.setXYZ(2 * i, _a.x, _a.y, _a.z);
      n.setXYZ(2 * i + 1, _a.x, _a.y, _a.z);
    }
    p.needsUpdate = n.needsUpdate = true;
    band.visible = true;
  }
}
