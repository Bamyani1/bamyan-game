import { shines } from '../../actors/hide';
import * as THREE from 'three';
import type { Game, V3 } from '../../core/types';
/** Everything that is drawn as light in Sangar: the rings of sound on the ground, the beams of the searchlights, shots and sparks. One mesh and one material for all of it, filled again each frame. */
const MOST = 9000,
  UP = 0.07;
export type Tone = [number, number, number];
export const TONES = {
  mine: [0.62, 0.5, 0.3] as Tone,
  safe: [0.12, 0.62, 0.3] as Tone,
  heard: [0.95, 0.12, 0.05] as Tone,
  noise: [0.1, 0.42, 0.36] as Tone,
  beam: [1, 0.95, 0.82] as Tone,
  found: [1.1, 0.34, 0.16] as Tone,
  fire: [2.6, 1.5, 0.6] as Tone,
  spark: [1.1, 0.85, 0.5] as Tone,
  lamp: [1, 0.8, 0.46] as Tone,
};
/** The shine round a lamp: how far from its middle, and how bright. The eye sees an edge in the dark long before the numbers do, so it ends very faintly. */
const HALO = [
  [0.1, 0.6],
  [0.22, 0.27],
  [0.38, 0.1],
  [0.56, 0.035],
  [0.78, 0.008],
  [1, 0],
];
/** Rays in a field of light, less one. */
export const FAN = 14;
export class Glow {
  mesh: THREE.Mesh;
  private p = new Float32Array(MOST * 3);
  private c = new Float32Array(MOST * 3);
  private n = 0;
  private i = 0;
  private ix = new Uint16Array(MOST * 3);
  private pa: THREE.BufferAttribute;
  private ca: THREE.BufferAttribute;
  private xa: THREE.BufferAttribute;
  constructor(private g: Game) {
    const q = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.p, 3);
    this.ca = new THREE.BufferAttribute(this.c, 3);
    this.xa = new THREE.BufferAttribute(this.ix, 1);
    for (const a of [this.pa, this.ca, this.xa]) a.setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('position', this.pa);
    q.setAttribute('color', this.ca);
    q.setIndex(this.xa);
    q.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(q, glowMat());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.name = 'sangar-glow';
    this.mesh.matrixAutoUpdate = false;
  }
  /** Where the player looks from. */
  get eye() {
    return this.g.camera.position;
  }
  begin() {
    this.n = this.i = 0;
  }
  end() {
    const q = this.mesh.geometry;
    q.setDrawRange(0, this.i);
    this.mesh.visible = this.i > 0;
    if (!this.i) return;
    for (const [a, k] of [
      [this.pa, this.n * 3],
      [this.ca, this.n * 3],
      [this.xa, this.i],
    ] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, k);
      a.needsUpdate = true;
    }
  }
  private v(x: number, y: number, z: number, t: Tone, k: number) {
    const o = this.n * 3;
    this.p[o] = x;
    this.p[o + 1] = y;
    this.p[o + 2] = z;
    this.c[o] = t[0] * k;
    this.c[o + 1] = t[1] * k;
    this.c[o + 2] = t[2] * k;
    return this.n++;
  }
  private tri(a: number, b: number, c: number) {
    this.ix[this.i++] = a;
    this.ix[this.i++] = b;
    this.ix[this.i++] = c;
  }
  private full(v: number, t: number) {
    return this.n + v > MOST || this.i + t * 3 > this.ix.length;
  }
  /** A ring that lies on the ground, soft on the inner side. `y`: the height he stands at, for roofs and platforms. `soft`: without an edge on the outer side too. */
  ring(x: number, z: number, r: number, wide: number, t: Tone, k: number, y?: number, soft = false) {
    const N = Math.max(40, Math.min(72, Math.round(r * 7))),
      W = this.g.world,
      cut = soft
        ? [
            [-1, 0],
            [-0.55, 0.16],
            [-0.2, 0.6],
            [0, 1],
            [0.12, 0.5],
            [0.32, 0],
          ]
        : [
            [-1, 0],
            [-0.18, 1],
            [0, 0.25],
          ],
      M = cut.length;
    if (r < 0.05 || k <= 0.004 || this.full((N + 1) * M, N * (M - 1) * 2)) return;
    const o = this.n,
      h = y === undefined ? null : y;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a);
      for (const [e, b] of cut) {
        const q = Math.max(0, r + wide * e),
          X = x + s * q,
          Z = z + c * q;
        this.v(X, (h !== null && h > W.heightAt(X, Z) + 0.5 ? h : W.heightAt(X, Z)) + UP, Z, t, k * b);
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M - 1; j++) {
        const a = o + i * M + j;
        this.tri(a, a + 1, a + M);
        this.tri(a + 1, a + M + 1, a + M);
      }
  }
  /** How far his steps are heard: a narrow shine when he creeps, wider and fainter the louder he is. */
  steps(p: V3, r: number, t: Tone) {
    const at = (a: number, b: number) => Math.max(0, Math.min(1, (r - a) / (b - a))),
      fast = at(2.7, 3.2),
      walk = at(3.2, 6),
      run = at(6, 21);
    this.ring(p.x, p.z, r, 0.5 + 0.7 * fast + 0.8 * walk + 2 * run, t, 0.1 - 0.02 * fast - 0.01 * walk - 0.01 * run, p.y, true);
  }
  /** What lies in front of a lamp: a pool of light, soft all round. Without `lamp` a plain field, brightest along its edges. `stop`: how far each ray of the fan gets, from one side to the other. */
  field(x: number, z: number, yaw: number, half: number, r: number, t: Tone, k: number, lamp = false, stop?: ArrayLike<number>) {
    const A = FAN,
      R = 9,
      W = this.g.world;
    if (k <= 0.004 || this.full((A + 1) * (R + 1), A * R * 2)) return;
    const o = this.n;
    for (let i = 0; i <= A; i++) {
      const u = (i / A) * 2 - 1,
        a = yaw + u * half,
        s = Math.sin(a),
        c = Math.cos(a),
        e = lamp ? (1 - u * u) ** 1.5 : Math.abs(u) > 0.99 ? 1.7 : 0.55;
      for (let j = 0; j <= R; j++) {
        const v = j / R,
          q = Math.min(1.2 + v * (r - 1.2), stop ? stop[i] : r),
          X = x + s * q,
          Z = z + c * q;
        this.v(X, W.heightAt(X, Z) + UP, Z, t, k * e * (lamp ? Math.min(1, v * 4) * (1 - v) ** 1.3 : j === R ? 0.15 : 1 - v * 0.45));
      }
    }
    for (let i = 0; i < A; i++)
      for (let j = 0; j < R; j++) {
        const a = o + i * (R + 1) + j,
          b = a + R + 1;
        this.tri(a, b, a + 1);
        this.tri(a + 1, b, b + 1);
      }
  }
  /** Dust in a beam: from its lamp, `wide` to each side, along `yaw`, sinking by `dip`, seen from any side. */
  cone(p: V3, yaw: number, dip: number, len: number, half: number, t: Tone, k: number, wide = 0.16) {
    const S = 6;
    shines(p, yaw, half, len);
    if (k <= 0.004 || this.full((S + 1) * 3, S * 4)) return;
    const c = this.g.camera.position,
      x = Math.sin(yaw) * Math.cos(dip),
      y = -Math.sin(dip),
      z = Math.cos(yaw) * Math.cos(dip);
    this.a.set(p.x - c.x, p.y - c.y, p.z - c.z);
    this.right.set(x, y, z).cross(this.a).normalize();
    const r = this.right,
      o = this.n;
    for (let i = 0; i <= S; i++) {
      const u = i / S,
        q = u * len,
        w = wide + q * Math.tan(half) * 0.8,
        f = k * (1 - u) ** 1.4,
        X = p.x + x * q,
        Y = p.y + y * q,
        Z = p.z + z * q;
      this.v(X + r.x * w, Y + r.y * w, Z + r.z * w, t, 0);
      this.v(X, Y, Z, t, f);
      this.v(X - r.x * w, Y - r.y * w, Z - r.z * w, t, 0);
    }
    for (let i = 0; i < S; i++)
      for (let j = 0; j < 2; j++) {
        const a = o + i * 3 + j;
        this.tri(a, a + 1, a + 3);
        this.tri(a + 1, a + 4, a + 3);
      }
  }
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private a = new THREE.Vector3();
  /** A flash that faces the eye, with points when `spikes`. */
  flash(p: V3, r: number, t: Tone, k: number, spikes = 0, turn = 0) {
    const N = spikes ? spikes * 2 : 14;
    if (k <= 0.004 || this.full(N + 1, N)) return;
    const e = this.g.camera.matrixWorld.elements;
    this.right.set(e[0], e[1], e[2]);
    this.up.set(e[4], e[5], e[6]);
    const o = this.v(p.x, p.y, p.z, t, k);
    for (let i = 0; i < N; i++) {
      const a = turn + (i / N) * Math.PI * 2,
        q = spikes && i % 2 ? r * 0.3 : r,
        c = Math.cos(a) * q,
        s = Math.sin(a) * q;
      this.v(p.x + this.right.x * c + this.up.x * s, p.y + this.right.y * c + this.up.y * s, p.z + this.right.z * c + this.up.z * s, t, 0);
    }
    for (let i = 0; i < N; i++) this.tri(o, o + 1 + i, o + 1 + ((i + 1) % N));
  }
  /** A lamp that faces the eye: a bright middle that dies away without an edge. */
  lamp(p: V3, r: number, t: Tone, k: number) {
    const N = 20,
      M = HALO.length;
    if (k <= 0.004 || this.full(N * M + 1, N * (M * 2 - 1))) return;
    const e = this.g.camera.matrixWorld.elements,
      o = this.v(p.x, p.y, p.z, t, k);
    for (const [u, b] of HALO)
      for (let i = 0; i < N; i++) {
        const c = Math.cos((i / N) * Math.PI * 2) * r * u,
          s = Math.sin((i / N) * Math.PI * 2) * r * u;
        this.v(p.x + e[0] * c + e[4] * s, p.y + e[1] * c + e[5] * s, p.z + e[2] * c + e[6] * s, t, k * b);
      }
    for (let i = 0; i < N; i++) {
      const n = (i + 1) % N;
      this.tri(o, o + 1 + i, o + 1 + n);
      for (let j = 0; j < M - 1; j++) {
        const q = o + 1 + j * N;
        this.tri(q + i, q + N + i, q + n);
        this.tri(q + n, q + N + i, q + N + n);
      }
    }
  }
  /** The light of a lamp on a wall: a soft round spot that lies flat on it. `n`: where the wall faces. */
  spot(p: V3, n: V3, r: number, t: Tone, k: number) {
    const N = 18;
    if (k <= 0.004 || this.full(N * 2 + 1, N * 3)) return;
    this.right.set(n.z, 0, -n.x);
    if (this.right.lengthSq() < 0.01) this.right.set(1, 0, 0);
    this.right.normalize();
    this.up.copy(n).cross(this.right);
    const o = this.v(p.x, p.y, p.z, t, k),
      a = this.right,
      b = this.up;
    for (const [q, f] of [
      [r * 0.5, 0.55],
      [r, 0],
    ])
      for (let i = 0; i < N; i++) {
        const c = Math.cos((i / N) * Math.PI * 2) * q,
          s = Math.sin((i / N) * Math.PI * 2) * q;
        this.v(p.x + a.x * c + b.x * s, p.y + b.y * s, p.z + a.z * c + b.z * s, t, k * f);
      }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        u = o + 1 + i,
        w = o + 1 + j;
      this.tri(o, u, w);
      this.tri(u, u + N, w);
      this.tri(w, u + N, w + N);
    }
  }
  /** A thin line of light from a to b, seen from the side. */
  streak(a: V3, b: V3, wide: number, t: Tone, k: number) {
    if (k <= 0.004 || this.full(6, 4)) return;
    const c = this.g.camera.position;
    this.right.subVectors(b, a);
    this.a.subVectors(a, c);
    this.right.cross(this.a).normalize().multiplyScalar(wide);
    const o = this.n,
      r = this.right;
    for (const [q, f] of [
      [a, 0.15],
      [b, 1],
    ] as const) {
      this.v(q.x + r.x, q.y + r.y, q.z + r.z, t, 0);
      this.v(q.x, q.y, q.z, t, k * f);
      this.v(q.x - r.x, q.y - r.y, q.z - r.z, t, 0);
    }
    for (let j = 0; j < 2; j++) {
      this.tri(o + j, o + j + 1, o + j + 3);
      this.tri(o + j + 1, o + j + 4, o + j + 3);
    }
  }
  /** A bullet in the dark: a short thread of light on its way from a to b, `u` 0 .. 1. Close to the eye it stays thin. */
  bullet(a: V3, b: V3, u: number) {
    if (this.full(9, 8)) return;
    const c = this.g.camera.position,
      o = this.n;
    this.right.subVectors(b, a).cross(this.a.subVectors(a, c)).normalize();
    for (const [v, f] of [
      [u - 0.3, 0],
      [u - 0.05, 0.5],
      [u, 0],
    ]) {
      const p = this.up.lerpVectors(a, b, Math.max(0, Math.min(1, v))),
        w = 0.0035 * Math.max(1, Math.min(5, p.distanceTo(c))),
        r = this.right;
      this.v(p.x + r.x * w, p.y + r.y * w, p.z + r.z * w, TONES.fire, 0);
      this.v(p.x, p.y, p.z, TONES.fire, f);
      this.v(p.x - r.x * w, p.y - r.y * w, p.z - r.z * w, TONES.fire, 0);
    }
    for (const j of [0, 1, 3, 4]) {
      this.tri(o + j, o + j + 1, o + j + 3);
      this.tri(o + j + 1, o + j + 4, o + j + 3);
    }
  }
}
let mat: THREE.MeshBasicMaterial | undefined;
const glowMat = () =>
  (mat ??= new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  }));
/** One of each, to be prepared while the game loads. */
export const glowSample = () => {
  const q = new THREE.PlaneGeometry(0.1, 0.1);
  q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  q.deleteAttribute('normal');
  q.deleteAttribute('uv');
  return new THREE.Mesh(q, glowMat());
};
