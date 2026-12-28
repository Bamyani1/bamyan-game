import * as THREE from 'three';
import { later } from '../../core/later';
import type { Game } from '../../core/types';
import { SHADE } from '../../core/shade';
import type { Clip } from './clips';
import { COATS, INST, material, model, type Beastly, type Coat, type Model } from './model';
/** One animal in the crowd. Whoever owns it sets place, turn and clip; the crowd draws it. */
export class Beast {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  scale = 1;
  look = 0;
  lookTo = 0;
  clip: Clip = 'idle';
  prev: Clip = 'idle';
  t = Math.random() * 9;
  pt = 0;
  mix = 0;
  fade = 0.3;
  rate = 1;
  seed = Math.random();
  show = true;
  dist = 1e9;
  rank = 0;
  seen = false;
  constructor(
    public kind: Beastly,
    public coat: Coat,
  ) {}
  play(c: Clip, fade = 0.3) {
    if (c === this.clip) return;
    this.prev = this.clip;
    this.pt = this.t;
    this.mix = 1;
    this.fade = fade;
    this.clip = c;
    const gait = (k: Clip) => k === 'walk' || k === 'trot' || k === 'run';
    if (!gait(c) || !gait(this.prev))
      this.t = gait(c) ? Math.random() : c === 'shake' || c === 'scratch' || c === 'kick' || c === 'roll' ? 0 : Math.random() * 6;
  }
}
const CAP = 128,
  NEAR = 7,
  FUR = 4.6,
  LOW = 16,
  SHADOW = 34,
  FINE = 3,
  HAIRY = 1;
type Set1 = { mesh: THREE.InstancedMesh; a: Float32Array[]; n: number };
class Herdset {
  list: Beast[] = [];
  near: Set1;
  far: Set1;
  low: Set1;
  fur: Set1 | null;
  shade: Set1;
  constructor(
    public m: Model,
    scene: THREE.Object3D,
  ) {
    const mk = (g: THREE.BufferGeometry, part: 'near' | 'far' | 'fur' | 'shade', cap: number): Set1 => {
      const q = new THREE.BufferGeometry();
      q.index = g.index;
      for (const k in g.attributes) q.setAttribute(k, g.attributes[k]);
      const a = INST.map((n) => {
        const f = new Float32Array(cap * 4),
          b = new THREE.InstancedBufferAttribute(f, 4);
        b.setUsage(THREE.DynamicDrawUsage);
        q.setAttribute(n, b);
        return f;
      });
      const mesh = new THREE.InstancedMesh(q, part === 'shade' ? SHADE : material(m, part, true), cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = `beasts_${m.kind}_${part}`;
      mesh.castShadow = part === 'shade';
      mesh.receiveShadow = part !== 'shade';
      if (part === 'shade') mesh.customDepthMaterial = material(m, 'depth', true);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, a, n: 0 };
    };
    this.near = mk(m.near, 'near', 8);
    this.far = mk(m.far, 'far', 48);
    this.low = mk(m.low, 'far', CAP);
    this.fur = m.fur ? mk(m.fur, 'fur', 4) : null;
    this.shade = mk(m.shade, 'shade', CAP);
  }
}
const _m = new THREE.Matrix4(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _f = new THREE.Frustum(),
  _b = new THREE.Sphere();
const WILD: Beastly[] = ['ibex', 'pika', 'fox'];
/** Draws all animals of a kind in a few calls: close ones with hair, others from a small mesh. Joints are read from a texture. */
export class Crowd {
  sets = new Map<Beastly, Herdset>();
  private wait = new Map<Beastly, Beast[]>();
  group = new THREE.Group();
  private top: (Beast | null)[] = new Array(18).fill(null);
  constructor(private g: Game) {
    this.group.name = 'animals';
    this.group.matrixAutoUpdate = false;
    g.scene.add(this.group);
  }
  add(kind: Beastly, coat?: Coat) {
    const c = COATS[kind],
      b = new Beast(kind, coat ?? c[Math.floor(Math.random() * c.length)]),
      s = this.sets.get(kind);
    if (s) {
      s.list.push(b);
      return b;
    }
    const w = this.wait.get(kind);
    if (w) {
      w.push(b);
      return b;
    }
    this.wait.set(kind, [b]);
    void this.bring(kind);
    return b;
  }
  private bring(kind: Beastly) {
    return model(this.g, kind).then((m) => {
      if (!m || this.sets.has(kind)) return;
      const h = new Herdset(m, this.group);
      h.list.push(...(this.wait.get(kind) ?? []));
      this.wait.delete(kind);
      this.sets.set(kind, h);
      this.g.engine.adopt(this.group);
    });
  }
  /** Loads every kind now, not when the first one is met; those of the hills after the title. */
  all() {
    for (const k of WILD) void later(() => this.bring(k));
    return Promise.all((Object.keys(COATS) as Beastly[]).filter((k) => !WILD.includes(k)).map((k) => this.bring(k)));
  }
  drop(b: Beast) {
    const s = this.sets.get(b.kind)?.list ?? this.wait.get(b.kind);
    const i = s?.indexOf(b) ?? -1;
    if (i >= 0) s!.splice(i, 1);
  }
  info(k: Beastly) {
    return this.sets.get(k)?.m ?? null;
  }
  private put(s: Set1, b: Beast, ra: number, rb: number) {
    if (s.n * 4 >= s.a[0].length) return;
    const i = s.n++,
      o = i * 4,
      c = b.coat,
      [A, B, C, D] = s.a;
    _m.toArray(s.mesh.instanceMatrix.array, i * 16);
    A[o] = ra;
    A[o + 1] = rb;
    A[o + 2] = b.mix;
    A[o + 3] = b.look;
    const v = 0.86 + b.seed * 0.3;
    B[o] = c.base[0] * v;
    B[o + 1] = c.base[1] * v;
    B[o + 2] = c.base[2] * v;
    B[o + 3] = b.seed;
    C[o] = c.light[0];
    C[o + 1] = c.light[1];
    C[o + 2] = c.light[2];
    C[o + 3] = c.grow <= -1 ? -1 : c.grow + (b.seed - 0.5) * 0.2;
    D[o] = c.dark[0];
    D[o + 1] = c.dark[1];
    D[o + 2] = c.dark[2];
    D[o + 3] = c.dirt;
  }
  /** After everybody has moved: writes who is drawn, and how. */
  draw(dt: number) {
    const cam = this.g.camera,
      P = cam.position,
      T = this.top;
    T.fill(null);
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const zoom = Math.tan((cam.fov * Math.PI) / 360) / 0.577;
    // The nearest few of all kinds get the fine mesh; everyone else the light ones.
    for (const h of this.sets.values())
      for (const b of h.list) {
        if (!b.show) continue;
        const d = Math.hypot(b.x - P.x, b.y - P.y, b.z - P.z) * zoom;
        if (d > 40) continue;
        b.dist = d;
        _b.center.set(b.x, b.y + h.m.height * 0.5 * b.scale, b.z);
        _b.radius = h.m.radius * b.scale * 1.15;
        if (!_f.intersectsSphere(_b)) continue;
        b.rank = d / (h.m.radius * b.scale);
        let i = T.length;
        while (i > 0 && (!T[i - 1] || T[i - 1]!.rank > b.rank)) {
          i--;
          if (i + 1 < T.length) T[i + 1] = T[i];
        }
        if (i < T.length) T[i] = b;
      }
    for (const h of this.sets.values()) {
      const all = [h.near, h.far, h.low, h.shade, h.fur];
      for (const s of all) if (s) s.n = 0;
      const cl = h.m.clips;
      for (const b of h.list) {
        const c = cl[b.clip];
        b.t += (dt * b.rate) / c.dur;
        b.t -= Math.floor(b.t);
        if (b.mix > 0) {
          b.mix = Math.max(0, b.mix - dt / b.fade);
        }
        b.look += (b.lookTo - b.look) * (1 - Math.exp(-5 * dt));
        const d = Math.hypot(b.x - P.x, b.y - P.y, b.z - P.z) * zoom;
        b.dist = d;
        if (!b.show || d > 700) {
          b.seen = false;
          continue;
        }
        const r = h.m.radius * b.scale,
          up = h.m.height * 0.5 * b.scale;
        _b.center.set(b.x, b.y + up, b.z);
        _b.radius = r * 1.15;
        b.seen = _f.intersectsSphere(_b);
        if (!b.seen && d > SHADOW) continue;
        const pc = cl[b.prev],
          ra = c.row + Math.round(b.t * c.n),
          rb = pc.row + Math.round((b.pt - Math.floor(b.pt)) * pc.n);
        _q.setFromEuler(_e.set(-b.pitch, b.yaw, b.roll));
        _m.compose(_p.set(b.x, b.y, b.z), _q, _s.setScalar(b.scale));
        if (d < SHADOW) this.put(h.shade, b, ra, rb);
        if (!b.seen) continue;
        const k = T.indexOf(b);
        if (k >= 0 && k < FINE && d < NEAR * (r / 0.75)) {
          this.put(h.near, b, ra, rb);
          if (h.fur && k < HAIRY && d < FUR * (r / 0.75)) this.put(h.fur, b, ra, rb);
        } else this.put(k >= 0 && d < LOW * (r / 0.75) ? h.far : h.low, b, ra, rb);
      }
      for (const s of all)
        if (s) {
          s.mesh.visible = s.n > 0;
          s.mesh.count = s.n;
          if (!s.n) continue;
          const up = (a: THREE.InstancedBufferAttribute, k: number) => {
            a.clearUpdateRanges();
            a.addUpdateRange(0, s.n * k);
            a.needsUpdate = true;
          };
          up(s.mesh.instanceMatrix as THREE.InstancedBufferAttribute, 16);
          for (const n of INST) up(s.mesh.geometry.attributes[n] as THREE.InstancedBufferAttribute, 4);
        }
    }
  }
}
let one: Crowd | null = null;
/** The crowd of this game; made on first use. */
export const crowd = (g: Game) => (one ??= new Crowd(g));
/** Beasts that go with the player in free play and are no part of the crowd: drivers stop for them, and sheep give way. */
export const tame = new Set<{ position: THREE.Vector3 }>();
/** Every beast that can be seen; none before the first one is met. */
export function* beasts(): Generator<Beast> {
  if (!one) return;
  for (const s of one.sets.values()) for (const b of s.list) if (b.show) yield b;
}
/** Beasts are smoothed between two clips: `b.t` runs 0..1, `rate` follows the ground speed. */
export function pace(b: Beast, m: Model | null, v: number, still: Clip) {
  if (!m) return;
  const s = v / b.scale,
    w = m.clips.walk.speed,
    t = m.clips.trot.speed,
    r = m.clips.run.speed;
  const c: Clip = s < 0.06 ? still : s < (w + t) * 0.42 || (b.clip === 'walk' && s < (w + t) * 0.5) ? 'walk' : s < (t + r) * 0.47 ? 'trot' : 'run';
  b.play(c, c === still || b.clip === 'lie' || b.clip === 'sleep' ? 0.45 : 0.22);
  b.rate = c === still ? 1 : Math.max(0.35, s / m.clips[c].speed);
}
