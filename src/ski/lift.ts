/** The rope that pulls skiers up: a loop over old wheels on wooden posts, driven by the back wheel of a motorbike that stands at its foot, as people here do it. Whoever takes hold of the rope is pulled along beside it. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, LoopHandle, Vehicle } from '../core/types';
import type { RAPIER } from '../core/physics';

const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  o = new THREE.Object3D(),
  UP = new THREE.Vector3(0, 1, 0);
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
/** m/s of the rope */ export const PACE = 7;
/** metres: from post to post at most, from one rag on the rope to the next, between two corners of the drawn rope */ const SPAN = 42,
  RAG = 14,
  BIT = 2.8,
  /** the rope that goes up, and the one that comes back beyond the posts: how high, and how far beside the first, + to the left of whoever goes up */ LOW = 1.02,
  HIGH = 2.05,
  BESIDE = -1.05,
  POST = -0.55,
  /** radius of the rope, of the wheels on the posts, of the one at the top */ ROPE = 0.013,
  WHEEL = 0.15,
  TOP = 0.72,
  /** how far on both sides of his hands the rope is lifted */ GIVE = 12;
interface Post {
  s: number;
  p: THREE.Vector3;
}
const tint = (g: THREE.BufferGeometry, hex: number, over?: (y: number) => number | null) => {
  const q = g.index ? g.toNonIndexed() : g,
    y = q.attributes.position,
    col = new Float32Array(y.count * 3),
    k = new THREE.Color();
  for (let i = 0; i < y.count; i++) k.set(over?.(y.getY(i)) ?? hex).toArray(col, i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(col, 3));
  q.deleteAttribute('uv');
  return q;
};
const WOOD = 0x7d6144,
  RED = 0xb2301f,
  STEEL = 0x6c6a66,
  BLACK = 0x1c1b1a;
/** A post, its two arms carry a wheel each. */
function post() {
  const parts = [
    tint(new THREE.CylinderGeometry(0.06, 0.085, 3.1, 9, 6).translate(POST, 1.05, 0), WOOD, (y) => (y > 2.15 ? RED : null)),
    tint(new THREE.BoxGeometry(0.66, 0.08, 0.07).translate(POST / 2, LOW - WHEEL, 0.07), WOOD),
    tint(new THREE.BoxGeometry(0.62, 0.08, 0.07).translate((POST + BESIDE) / 2, HIGH - WHEEL, 0.07), WOOD),
    tint(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6).rotateZ(-0.95).translate(POST / 2, LOW - WHEEL - 0.2, 0.05), WOOD),
  ];
  for (let i = 0; i < 6; i++) parts.push(tint(new THREE.DodecahedronGeometry(0.12 + 0.05 * Math.sin(i * 4.1), 0).translate(POST + 0.17 * Math.cos(i * 1.05), 0.02, 0.17 * Math.sin(i * 1.05)), 0x8f8577));
  return mergeGeometries(parts)!;
}
/** An old wheel with spokes, its axle along x, the rope in its groove. */
function wheel(r: number, spokes: number) {
  const parts = [tint(new THREE.TorusGeometry(r - 0.012, 0.016, 6, 26).rotateY(Math.PI / 2), STEEL), tint(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10).rotateZ(Math.PI / 2), BLACK)];
  for (let i = 0; i < spokes; i++) parts.push(tint(new THREE.CylinderGeometry(0.004, 0.004, r - 0.03, 4).translate(0, (r - 0.03) / 2, 0).rotateX((i / spokes) * Math.PI * 2), STEEL));
  return mergeGeometries(parts)!;
}
/** Two turns of hemp in one picture, side by side along the rope. */
function twist() {
  const e = document.createElement('canvas');
  e.width = 64;
  e.height = 32;
  const x = e.getContext('2d')!;
  x.fillStyle = '#b59a68';
  x.fillRect(0, 0, 64, 32);
  for (let i = -2; i < 6; i++) {
    x.strokeStyle = i % 2 ? '#6e5836' : '#d2bb8b';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(i * 16, 0);
    x.lineTo(i * 16 + 26, 32);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(e);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** How much of his pull the rope feels at `s`: none past the next post on either side. */
const lifts = (h: { s: number; lo: number; hi: number }, s: number) => {
  const room = Math.min(GIVE, s < h.s ? h.s - h.lo : h.hi - h.s);
  return room < 0.05 ? 0 : clamp(1 - Math.abs(s - h.s) / room) * clamp(Math.min(h.s - h.lo, h.hi - h.s) / 0.8);
};

export class Lift {
  readonly root = new THREE.Group();
  /** metres of rope from the foot to the top */ readonly len: number;
  private posts: Post[] = [];
  /** the two ropes, a point every few metres: as they hang, and as they are drawn */ private hang: THREE.Vector3[][] = [[], []];
  private at: number[] = [];
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private tex = twist();
  private rags: THREE.InstancedMesh;
  private wheels: THREE.InstancedMesh;
  private crown: THREE.Mesh;
  private axles: { p: THREE.Vector3; yaw: number; way: number }[] = [];
  private cols: RAPIER.Collider[] = [];
  private bike: (Vehicle & { vis?: { spinA: Float32Array | number[] } }) | null = null;
  private hum: LoopHandle | null = null;
  private gone = 0;
  /** how fast the rope runs */ v = 0;
  /** who holds it: metres from its foot, and how far his hands lift it */ private held = new Map<object, { s: number; d: THREE.Vector3; lo: number; hi: number }>();
  private was: [number, number][] = [];
  /** `way`: the line of the rope on the ground, from the foot to the top, x and z. */
  constructor(
    private g: Game,
    way: { x: number; z: number }[],
  ) {
    const W = g.world,
      run: number[] = [0];
    for (let i = 1; i < way.length; i++) run.push(run[i - 1] + Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z));
    const all = run[run.length - 1],
      n = Math.ceil((all - 12) / SPAN),
      spot = (s: number) => {
        let i = 1;
        while (i < run.length - 1 && run[i] < s) i++;
        const k = (s - run[i - 1]) / (run[i] - run[i - 1]);
        return V().set(way[i - 1].x + (way[i].x - way[i - 1].x) * k, 0, way[i - 1].z + (way[i].z - way[i - 1].z) * k);
      };
    // the foot, the posts, the top: straight from one to the next
    const stops = [0, 9, ...Array.from({ length: n }, (_, i) => 9 + ((i + 1) * (all - 12)) / n), all].map(spot);
    let s = 0;
    stops.forEach((p, i) => {
      p.y = W.heightAt(p.x, p.z);
      if (i) s += Math.hypot(p.x - stops[i - 1].x, p.z - stops[i - 1].z);
      this.posts.push({ s, p });
    });
    this.len = s;
    this.string();
    const m = this.at.length,
      side = 5,
      ring = side + 1,
      uv = new Float32Array(m * 2 * ring * 2),
      ix: number[] = [];
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < m; i++)
        for (let j = 0; j < ring; j++) {
          const q = (k * m + i) * ring + j;
          uv[q * 2] = (k ? -1 : 1) * this.at[i] * 9;
          uv[q * 2 + 1] = j / side;
          if (i < m - 1 && j < side) ix.push(q, q + 1, q + ring, q + 1, q + ring + 1, q + ring);
        }
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(m * 2 * ring * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(m * 2 * ring * 3), 3);
    geo.setAttribute('position', this.pos);
    geo.setAttribute('normal', this.nor);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(ix);
    this.skin(0, 0, m - 1);
    this.skin(1, 0, m - 1);
    const rope = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.95 }));
    rope.frustumCulled = false;
    rope.castShadow = true;
    // posts and wheels
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      inner = this.posts.slice(1, -1),
      stakes = new THREE.InstancedMesh(post(), solid, inner.length);
    inner.forEach(({ p }, i) => {
      const y = this.yaw(i + 1);
      o.position.copy(p);
      o.rotation.set(0, y, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      stakes.setMatrixAt(i, o.matrix);
      const at = (x: number, up: number) => V().set(p.x + Math.cos(y) * x, p.y + up, p.z - Math.sin(y) * x);
      this.axles.push({ p: at(0, LOW - WHEEL), yaw: y, way: 1 }, { p: at(BESIDE, HIGH - WHEEL), yaw: y, way: -1 });
      const q = at(POST, 1.2);
      this.cols.push(g.physics.staticBox(q.x, q.y, q.z, 0.08, 1.4, 0.08, y));
    });
    stakes.castShadow = stakes.receiveShadow = true;
    stakes.computeBoundingSphere();
    this.wheels = new THREE.InstancedMesh(wheel(WHEEL, 8), solid, this.axles.length);
    this.wheels.frustumCulled = false;
    this.wheels.castShadow = true;
    this.rags = new THREE.InstancedMesh(this.rag(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), Math.floor((2 * this.len) / RAG));
    this.rags.frustumCulled = false;
    this.crown = this.end(solid);
    this.root.name = 'ski-lift';
    this.root.add(rope, stakes, this.wheels, this.rags, this.crown);
    g.scene.add(this.root);
    g.engine.adopt(this.root);
    this.motor();
    this.update(0, false);
  }
  /** Which way the rope goes at a post. */
  private yaw(i: number) {
    const P = this.posts,
      p = P[Math.max(0, i - 1)].p,
      q = P[Math.min(P.length - 1, i + 1)].p;
    return Math.atan2(q.x - p.x, q.z - p.z);
  }
  /** How both ropes hang from post to post; where the ground comes up they lie higher. */
  private string() {
    const P = this.posts,
      W = this.g.world,
      ends = P.map(({ p }, i) => {
        const y = this.yaw(i),
          last = i === P.length - 1,
          x = i ? BESIDE : 0;
        return [V().set(p.x, p.y + (i ? LOW : 0.36), p.z), V().set(p.x + Math.cos(y) * x, p.y + (i ? (last ? 1.9 : HIGH) : 0.94), p.z - Math.sin(y) * x)];
      });
    for (let i = 1; i < P.length; i++) {
      const l = P[i].s - P[i - 1].s,
        n = Math.max(2, Math.round(l / BIT));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const u = k / n;
        this.at.push(P[i - 1].s + l * u);
        for (const r of [0, 1]) {
          const q = V().lerpVectors(ends[i - 1][r], ends[i][r], u);
          q.y = Math.max(q.y - 4 * u * (1 - u) * (l / SPAN) ** 2 * (r ? 0.45 : 0.3), W.heightAt(q.x, q.z) + (i > 1 ? 0.5 : 0.25));
          this.hang[r].push(q);
        }
      }
    }
  }
  /** A place on one of the ropes. */
  spot(s: number, r: 0 | 1, out: THREE.Vector3, /** as it hangs without him */ bare = false) {
    const A = this.at;
    let lo = 0,
      hi = A.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (A[m] <= s) lo = m;
      else hi = m;
    }
    out.lerpVectors(this.hang[r][lo], this.hang[r][hi], clamp((s - A[lo]) / (A[hi] - A[lo])));
    if (r || bare) return out;
    for (const h of this.held.values()) {
      const k = lifts(h, s);
      if (k > 0) out.addScaledVector(h.d, k);
    }
    return out;
  }
  /** Which way it goes there. */
  way(s: number) {
    this.spot(Math.max(0, s - 1.5), 1, a);
    this.spot(Math.min(this.len, s + 1.5), 1, b);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
  /** The nearest place on the rope that goes up, and how far off it is. */
  near(x: number, z: number) {
    let best = 1e9,
      s = 0;
    const H = this.hang[0];
    for (let i = 1; i < H.length; i++) {
      const p = H[i - 1],
        q = H[i],
        dx = q.x - p.x,
        dz = q.z - p.z,
        k = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)),
        d = Math.hypot(p.x + dx * k - x, p.z + dz * k - z);
      if (d < best) {
        best = d;
        s = this.at[i - 1] + (this.at[i] - this.at[i - 1]) * k;
      }
    }
    return { s, d: best };
  }
  /** His hands are here, or he has let go. */
  hold(who: object, s: number, hand: THREE.Vector3 | null) {
    if (!hand) {
      this.held.delete(who);
      return;
    }
    let h = this.held.get(who);
    if (!h) this.held.set(who, (h = { s, d: V(), lo: 0, hi: 0 }));
    h.s = s;
    h.lo = 0;
    h.hi = this.len;
    for (const p of this.posts) {
      if (p.s <= s) h.lo = p.s;
      else {
        h.hi = p.s;
        break;
      }
    }
    this.spot(s, 0, a, true);
    h.d.subVectors(hand, a).clampLength(0, 0.9);
  }
  /** Lays the skin of one rope over its points from i0 to i1. */
  private skin(r: 0 | 1, i0: number, i1: number) {
    const m = this.at.length,
      P = this.pos.array as Float32Array,
      N = this.nor.array as Float32Array;
    for (let i = i0; i <= i1; i++) {
      this.spot(this.at[Math.max(0, i - 1)], r, a);
      this.spot(this.at[Math.min(m - 1, i + 1)], r, b);
      const f = b.sub(a).normalize(),
        x = c.crossVectors(UP, f).normalize(),
        y = f.cross(x);
      this.spot(this.at[i], r, a);
      for (let j = 0; j < 6; j++) {
        const t = (j / 5) * Math.PI * 2,
          co = Math.cos(t),
          si = Math.sin(t),
          q = ((r * m + i) * 6 + j) * 3;
        for (const [e, k] of [
          ['x', 0],
          ['y', 1],
          ['z', 2],
        ] as const) {
          N[q + k] = x[e] * co + y[e] * si;
          P[q + k] = a[e] + N[q + k] * ROPE;
        }
      }
    }
  }
  /** A strip of red cloth tied round the rope, its two ends hanging down. */
  private rag() {
    const parts = [tint(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 8).rotateX(Math.PI / 2), RED)];
    for (const k of [-1, 1]) parts.push(tint(new THREE.PlaneGeometry(0.045, 0.2, 1, 3).rotateY(Math.PI / 2 + k * 0.5).rotateZ(k * 0.16).translate(k * 0.02, -0.12, k * 0.02), k > 0 ? RED : 0x95261a));
    return mergeGeometries(parts)!;
  }
  /** The wheel at the top, tilted between the two ropes on a frame of poles, held back by a stay. */
  private end(m: THREE.Material) {
    const P = this.posts,
      { p } = P[P.length - 1],
      y = this.yaw(P.length - 1),
      g = new THREE.Group(),
      pole = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.055) => {
        const f = a.set(x1 - x0, y1 - y0, z1 - z0),
          l = f.length();
        return tint(new THREE.CylinderGeometry(r, r * 1.15, l, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, f.normalize())).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), WOOD);
      },
      mid = BESIDE / 2,
      up = (LOW + 1.9) / 2,
      frame = mergeGeometries([
        pole(mid - 0.75, -0.15, 0.5, mid, 2.7, 0.18),
        pole(mid + 0.75, -0.15, 0.5, mid, 2.7, 0.18),
        pole(mid, -0.15, 1.9, mid, 2.7, 0.18),
        pole(mid, up, 0.02, mid, up, 1.15, 0.045),
      ])!,
      f = new THREE.Mesh(frame, m),
      w = new THREE.Mesh(wheel(TOP, 14), m);
    f.castShadow = w.castShadow = true;
    w.position.set(mid, up, 0);
    w.name = 'crown';
    g.add(f, w);
    g.position.copy(p);
    g.rotation.y = y;
    /* it lies in the plane of both ropes */ w.rotation.set(0, 0, Math.PI / 2 + Math.atan2(1.9 - LOW, BESIDE));
    this.cols.push(this.g.physics.staticBox(p.x + Math.cos(y) * mid + Math.sin(y) * 0.8, p.y + 1, p.z - Math.sin(y) * mid + Math.cos(y) * 0.8, 0.7, 1.2, 0.6, y));
    this.root.add(g);
    return w;
  }
  /** The motorbike, its back wheel in the loop of the rope. */
  private motor() {
    const { p } = this.posts[0],
      y = this.yaw(0) + Math.PI,
      old = this.g.vehicles.get('ski-bike');
    this.bike = (old ?? this.g.vehicles.spawn('motorbike', { x: p.x + Math.sin(y) * 0.63, z: p.z + Math.cos(y) * 0.63, yaw: y, id: 'ski-bike', locked: true, story: true, color: 0x7a1512 })) as never;
  }
  update(dt: number, on: boolean) {
    this.v += clamp((on ? PACE : 0) - this.v, -4 * dt, 2.5 * dt);
    this.gone += this.v * dt;
    const e = this.g.camera.position;
    this.tex.offset.x = -((this.gone * 9) % 1);
    // wheels
    this.axles.forEach(({ p, yaw, way }, i) => {
      if (dt && p.distanceToSquared(e) > 3600) return;
      o.position.copy(p);
      o.rotation.set((way * this.gone) / WHEEL, yaw, 0, 'YXZ');
      o.updateMatrix();
      this.wheels.setMatrixAt(i, o.matrix);
    });
    this.wheels.instanceMatrix.needsUpdate = true;
    this.crown.rotateX((this.v * dt) / TOP);
    // rags
    const n = this.rags.count,
      L = 2 * this.len,
      step = L / n;
    for (let i = 0; i < n; i++) {
      const s = (i * step + this.gone) % L,
        r = s < this.len ? 0 : 1,
        q = r ? L - s : s;
      this.spot(q, r, o.position);
      o.rotation.set(0.25 * Math.sin(this.gone * 0.9 + i * 2.4) * clamp(this.v / 3), this.way(q), 0, 'YXZ');
      o.updateMatrix();
      this.rags.setMatrixAt(i, o.matrix);
    }
    this.rags.instanceMatrix.needsUpdate = true;
    // the pieces that are lifted, and those that were a moment ago
    const now = [...this.held.values()].map((h): [number, number] => [this.index(h.s - GIVE - BIT), this.index(h.s + GIVE + BIT)]),
      all = [...now, ...this.was];
    if (all.length) {
      for (const q of [this.pos, this.nor]) {
        q.clearUpdateRanges();
        for (const [i0, i1] of all) q.addUpdateRange(i0 * 18, (i1 - i0 + 1) * 18);
        q.needsUpdate = true;
      }
      for (const [i0, i1] of all) this.skin(0, i0, i1);
    }
    this.was = now;
    // the motorbike
    const w = this.bike?.vis?.spinA;
    if (w) for (let i = 1; i < w.length; i++) w[i] = (w[i] + (this.v * dt) / 0.3) % 6.2832;
    const near = this.posts[0].p.distanceTo(e) < 140 && this.v > 0.2;
    if (near) {
      const k = this.v / PACE,
        set = { vol: 0.35 + 0.35 * k, rate: 0.8 + 0.25 * k + 0.03 * Math.sin(this.gone * 0.21), pos: this.posts[0].p };
      if (this.hum) this.hum.set(set);
      else this.hum = this.g.audio.loop('eng_single_2on', { ...set, ref: 5 });
    } else if (this.hum) {
      this.hum.stop(0.4);
      this.hum = null;
    }
  }
  private index(s: number) {
    let i = 0;
    while (i < this.at.length - 1 && this.at[i] < s) i++;
    return i;
  }
  drop() {
    this.hum?.stop(0.2);
    this.hum = null;
    for (const c of this.cols) this.g.physics.world.removeCollider(c, false);
    this.cols = [];
    this.root.removeFromParent();
    this.root.traverse((q) => {
      const m = q as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      (m as THREE.InstancedMesh).isInstancedMesh && (m as THREE.InstancedMesh).dispose();
    });
    this.tex.dispose();
  }
}
