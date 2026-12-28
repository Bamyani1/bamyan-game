import * as THREE from 'three';
import type { Game } from '../../core/types';
import { even } from '../../actors/even';
import { frames } from '../../actors/frames';
import { SHADE } from '../../core/shade';
import { get } from '../../core/get';
/** Body of a riding horse, built by tools/props/horse.py. Every hoof stays where it was put down; how leg and fetlock fold in the air was measured on moving horses (docs/credits/v3_animals.json). */
type V = THREE.Vector3;
type Q = THREE.Quaternion;
const { sin, cos, abs, min, max, exp, hypot, atan2, PI, sqrt } = Math,
  TAU = PI * 2;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v)),
  mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const turn = (a: number) => atan2(sin(a), cos(a)),
  near = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - exp(-k * dt)),
  wrap = (p: number) => p - Math.floor(p);

export type Coat = 'bay' | 'grey' | 'dark';
export const COATS: Coat[] = ['bay', 'grey', 'dark'];
const HAIR: Record<Coat, number> = { bay: 0x15100d, grey: 0xb9b2a8, dark: 0x120e0c };
type PartName = 'skin' | 'hair' | 'tack' | 'skin_far' | 'hair_far' | 'tack_far' | 'shade';
interface File {
  bones: [string, number, [number, number, number]][];
  bit: V;
  stirrup: V;
  seat: V;
  geo: Record<PartName, THREE.BufferGeometry>;
  skin: Record<Coat, THREE.MeshStandardMaterial>;
  hair: Record<Coat, THREE.MeshStandardMaterial>;
  tack: THREE.MeshStandardMaterial;
  rein: THREE.MeshStandardMaterial;
}
let file: Promise<File | null> | null = null;
/** Read once; asked for while the game loads. */
export const horseFile = (g: Game) =>
  (file ??= read(g).catch((e) => {
    console.warn('missing horse', e);
    return null;
  }));
async function read(g: Game): Promise<File> {
  const r = await get(`${g.assets.base}animals/horse_ride.bin`);
  if (!r.ok) throw new Error(String(r.status));
  const buf = await r.arrayBuffer(),
    n = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as {
    bones: File['bones'];
    parts: Record<string, Record<string, [number, number, string]>>;
    bit: number[];
    stirrup: Record<string, number[]>;
    seat: number[];
  };
  const TYPE = { float32: Float32Array, int16: Int16Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array } as unknown as Record<
    string,
    typeof Float32Array
  >;
  const SIZE: Record<string, [number, boolean]> = {
      position: [3, false],
      normal: [4, true],
      uv: [2, false],
      skinIndex: [4, false],
      skinWeight: [4, true],
      color: [4, true],
    },
    geo = {} as File['geo'];
  for (const [k, p] of Object.entries(h.parts)) {
    const q = new THREE.BufferGeometry();
    for (const [a, [o, c, t]] of Object.entries(p)) {
      const d = new TYPE[t](buf, 4 + n + o, c);
      if (a === 'index') q.setIndex(new THREE.BufferAttribute(d, 1));
      else q.setAttribute(a, new THREE.BufferAttribute(d, SIZE[a][0], SIZE[a][1]));
    }
    q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    geo[k as PartName] = even(q);
  }
  const tx = (f: string, rgb = false) => g.assets.texture(`animals/horse_${f}.webp`, rgb, false, false);
  const [bay, grey, dark, nm, ro, hh, t, tn, tr] = await Promise.all([
    tx('bay', true),
    tx('grey', true),
    tx('dark', true),
    tx('n'),
    tx('r'),
    tx('h', true),
    tx('t', true),
    tx('tn'),
    tx('tr'),
  ]);
  const map = { bay, grey, dark },
    tone = { bay: 0xd2e4e6, grey: 0xffffff, dark: 0xffffff },
    skin = {} as File['skin'],
    hair = {} as File['hair'];
  for (const c of COATS) {
    skin[c] = new THREE.MeshStandardMaterial({ map: map[c], color: tone[c], normalMap: nm, roughnessMap: ro, roughness: 1, metalness: 0 });
    skin[c].name = `horse_skin_${c}`;
    hair[c] = new THREE.MeshStandardMaterial({
      map: hh,
      color: HAIR[c],
      vertexColors: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0,
    });
    hair[c].alphaToCoverage = true;
    hair[c].name = `horse_hair_${c}`;
  }
  const tack = new THREE.MeshStandardMaterial({ map: t, normalMap: tn, roughnessMap: tr, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  tack.name = 'horse_tack';
  const rein = new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.7, side: THREE.DoubleSide });
  rein.name = 'horse_rein';
  return {
    bones: h.bones,
    bit: new THREE.Vector3(...h.bit),
    stirrup: new THREE.Vector3(...h.stirrup.stir_L),
    seat: new THREE.Vector3(...h.seat),
    geo,
    skin,
    hair,
    tack,
    rein,
  };
}

/** Angles from the lower to the upper joint, + when the lower end trails: pastern and cannon on the ground (6) and in the air (11), and the way of the hoof in the air: height, and how far from where it left to where it lands, seen from the body. */
interface Swing {
  sp: number[];
  sc: number[];
  y: number[];
  z: number[];
  p: number[];
  c: number[];
}
const WALK_F: Swing = {
  sp: [-0.57, -0.88, -0.78, -0.73, -0.68, 0.32],
  sc: [-0.52, -0.43, -0.19, 0.11, 0.47, 0.87],
  y: [0.0, 0.059, 0.085, 0.104, 0.113, 0.107, 0.088, 0.059, 0.037, 0.03, 0.0],
  z: [0, 0.066, 0.148, 0.243, 0.352, 0.47, 0.593, 0.719, 0.849, 0.96, 1],
  p: [0.32, 0.62, 0.78, 0.89, 0.94, 0.89, 0.77, 0.59, 0.27, -0.32, -0.57],
  c: [0.87, 0.94, 0.94, 0.89, 0.79, 0.64, 0.45, 0.23, -0.02, -0.28, -0.52],
};
const WALK_H: Swing = {
  sp: [-0.01, -0.91, -0.86, -0.9, -0.8, 0.03],
  sc: [-0.9, -0.74, -0.41, -0.04, 0.04, -0.27],
  y: [0.0, 0.043, 0.056, 0.069, 0.077, 0.083, 0.077, 0.067, 0.052, 0.03, 0.0],
  z: [0, 0.068, 0.141, 0.226, 0.321, 0.421, 0.532, 0.645, 0.759, 0.878, 1],
  p: [0.03, 0.2, 0.35, 0.43, 0.48, 0.5, 0.43, 0.35, 0.23, 0.11, -0.01],
  c: [-0.27, -0.36, -0.46, -0.57, -0.68, -0.78, -0.85, -0.91, -0.93, -0.93, -0.9],
};
const TROT_F: Swing = {
  sp: [-0.67, -0.82, -1.14, -1.02, -0.8, 0.32],
  sc: [-0.62, -0.58, -0.34, -0.21, -0.1, 0.45],
  y: [0.0, 0.149, 0.236, 0.286, 0.284, 0.226, 0.147, 0.083, 0.057, 0.045, 0.0],
  z: [0, -0.125, -0.068, 0.105, 0.352, 0.55, 0.709, 0.832, 0.955, 1.066, 1],
  p: [0.32, 1.31, 1.55, 1.52, 1.41, 1.24, 0.87, 0.19, -0.37, -0.7, -0.67],
  c: [0.45, 0.68, 0.9, 0.92, 0.65, 0.31, 0, -0.24, -0.55, -0.67, -0.62],
};
const TROT_H: Swing = {
  sp: [-0.32, -1.01, -0.93, -0.8, -0.51, 0.26],
  sc: [-0.68, -0.59, -0.42, -0.08, 0.21, 0.38],
  y: [0, 0.139, 0.21, 0.252, 0.254, 0.22, 0.163, 0.11, 0.084, 0.06, 0.0],
  z: [0, -0.106, -0.078, -0.012, 0.093, 0.261, 0.477, 0.694, 0.868, 0.971, 1],
  p: [0.26, 1.18, 1.29, 1.28, 1.17, 0.93, 0.44, 0.03, -0.21, -0.37, -0.32],
  c: [0.38, 0.3, 0.22, 0.14, 0.01, -0.28, -0.65, -0.87, -0.9, -0.83, -0.68],
};
const RUN_F: Swing = {
  sp: [-0.63, -0.67, -0.71, -0.52, -0.09, 0.33],
  sc: [-0.41, -0.21, -0.01, 0.17, 0.34, 0.51],
  y: [0.0, 0.23, 0.396, 0.485, 0.438, 0.35, 0.26, 0.274, 0.278, 0.15, 0.0],
  z: [0, -0.266, -0.371, -0.243, 0.082, 0.499, 0.96, 1.271, 1.532, 1.524, 1],
  p: [0.33, 1.26, 1.83, 2.22, 1.88, 1.38, 1.01, 0.59, -0.11, -0.64, -0.63],
  c: [0.51, 0.98, 1.29, 1.38, 1.04, 0.54, 0.03, -0.28, -0.64, -0.82, -0.41],
};
const RUN_H: Swing = {
  sp: [-0.66, -0.7, -0.69, -0.59, -0.35, -0.05],
  sc: [-0.44, -0.38, -0.29, -0.15, -0.09, -0.06],
  y: [0.0, 0.167, 0.314, 0.379, 0.381, 0.366, 0.346, 0.322, 0.292, 0.18, 0.0],
  z: [0, -0.259, -0.263, -0.168, 0.068, 0.381, 0.665, 0.873, 1.009, 1.063, 1],
  p: [-0.05, 0.6, 0.92, 0.88, 0.75, 0.63, 0.4, -0.03, -0.51, -0.7, -0.66],
  c: [-0.06, -0.01, -0.04, 0.01, -0.2, -0.66, -1.06, -1.15, -0.99, -0.73, -0.44],
};
/** Paces: when each hoof comes down (left fore, right fore, left hind, right hind; canter and gallop on the left lead), the part of a stride it stays down, how near the middle line. */
const GAIT = [
  { at: [0.25, 0.75, 0, 0.5], duty: 0.62, line: 0.88, F: WALK_F, H: WALK_H },
  { at: [0.5, 0, 0, 0.5], duty: 0.4, line: 0.74, F: TROT_F, H: TROT_H },
  { at: [0.62, 0.33, 0.33, 0], duty: 0.28, line: 0.68, F: RUN_F, H: RUN_H },
  { at: [0.47, 0.33, 0.13, 0], duty: 0.215, line: 0.6, F: RUN_F, H: RUN_H },
] as const;
export const PACE = { walk: 1.7, trot: 3.8, canter: 6.6, gallop: 12 } as const;
export const GAITS = ['walk', 'trot', 'canter', 'gallop'] as const;
/** strides a second */
const beat = (g: number, v: number) => (g === 0 ? 0.42 + 0.33 * v : g === 1 ? 0.95 + 0.13 * v : g === 2 ? 1.2 + 0.075 * v : 1.35 + 0.068 * v);
const at = (a: readonly number[], u: number) => {
  const k = clamp(u, 0, 1) * (a.length - 1),
    i = min(a.length - 2, Math.floor(k));
  return mix(a[i], a[i + 1], k - i);
};

const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  ONE = new THREE.Vector3(1, 1, 1),
  _e = new THREE.Euler(),
  _q = new THREE.Quaternion(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _k = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _r = new THREE.Matrix4();
interface Leg {
  fore: boolean;
  left: number;
  /** joint of shoulder or hip */ i: number;
  host: number;
  /** the hoof when he stands */ at: V;
  toe: V;
  plant: V;
  /** where it left the ground and where it lands, seen from the body */ from: V;
  to: V;
  now: V;
  up: boolean;
  held: boolean;
  u: number;
  k: number;
  past: number;
  cannon: number;
  hoof: number;
  free: number;
  len: number[];
  rest: [number, number];
}
export interface Hoof {
  x: number;
  y: number;
  z: number;
  fore: boolean;
  left: boolean;
}

export class Horse {
  root = new THREE.Group();
  position = this.root.position;
  yaw = 0;
  /** metres a second over the ground, below 0 backwards */ speed = 0;
  /** turning now, radians a second */ spin = 0;
  /** 0 at ease .. 1 head high, ears forward */ alert = 0;
  /** 0..1 head down in the grass */ graze = 0;
  /** ears back, tail in */ fear = 0;
  /** 0..1 out of breath */ breath = 0;
  /** somebody sits on him */ rider = 0;
  /** reins pulled in */ rein = 0;
  /** what he looks at in the world */ eye: V | null = null;
  ground: (x: number, z: number, y: number) => number = () => 0;
  /** in a jump: 0 as he leaves the ground .. 1 as he lands */ air: number | null = null;
  /** gathers before a jump, 0..1 */ crouch = 0;
  /** hooves that came down in this step */ steps: Hoof[] = [];
  /** 0 walk, 1 trot, 2 canter, 3 gallop */ gait = 0;
  meshes: THREE.Mesh[] = [];
  hands: [V, V] | null = null;
  coat: Coat;
  private id = new Map<string, number>();
  private bind: V[] = [];
  private p: V[] = [];
  private q: Q[] = [];
  private sk: THREE.Skeleton;
  private legs: Leg[] = [];
  private dirty = true;
  private phase = 0;
  private off: number[] = GAIT[0].at.slice();
  private w = [1, 0, 0, 0];
  private lead = 1;
  private time = Math.random() * 50;
  private tip = 0;
  private bank = 0;
  private push = 0;
  private last = 0;
  private rise = 0;
  private idle = 1;
  private lift = 0;
  private chew = 0;
  private lookY = 0;
  private lookP = 0;
  private vY = 0;
  private vP = 0;
  private g0 = 0;
  private a0 = 0;
  private twitch = [1, 2];
  private tw = [0, 0];
  private weight = 0;
  private swish = 3;
  /** hair and stirrups hang on springs: angle and pace, forward and sideways */ private hang = new Map<string, [number, number, number, number]>();
  private old = new THREE.Vector3();
  private oldV = new THREE.Vector3();
  private acc = new THREE.Vector3();
  private reins: THREE.Mesh;
  constructor(
    private f: File,
    coat: Coat = 'bay',
  ) {
    this.coat = coat;
    this.root.name = 'horse';
    this.root.matrixAutoUpdate = false;
    f.bones.forEach(([n, , b], i) => {
      this.id.set(n, i);
      this.bind.push(new THREE.Vector3(...b));
      this.p.push(new THREE.Vector3(...b));
      this.q.push(new THREE.Quaternion());
    });
    for (const [fore, s] of [
      [true, 'L'],
      [true, 'R'],
      [false, 'L'],
      [false, 'R'],
    ] as const) {
      const i = this.id.get(fore ? `F${s}_upper` : `H${s}_thigh`)!,
        B = this.bind,
        len = [0, 1, 2, 3].map((j) => B[i + j].distanceTo(B[i + j + 1])),
        hoof = B[i + 4],
        ang = (j: number) => atan2(B[i + j].z - B[i + j + 1].z, B[i + j].y - B[i + j + 1].y);
      this.legs.push({
        fore,
        left: s === 'L' ? 1 : -1,
        i,
        host: this.id.get(fore ? 'chest' : 'hips')!,
        at: hoof.clone(),
        toe: new THREE.Vector3(0, -hoof.y, 0.055),
        plant: new THREE.Vector3(),
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        now: new THREE.Vector3(),
        up: false,
        held: true,
        u: 0,
        k: 0.5,
        past: ang(3),
        cannon: ang(2),
        hoof: 0,
        free: 0,
        len,
        rest: [ang(3), ang(2)],
      });
    }
    const b = f.bones.map(() => new THREE.Bone());
    this.sk = new THREE.Skeleton(
      b,
      b.map(() => new THREE.Matrix4()),
    );
    frames.join(
      () => this.root,
      this.sk,
      () => {
        if (!this.dirty) return false;
        this.dirty = false;
        this.write();
        return true;
      },
    );
    const put = (n: PartName, m: THREE.Material) => {
      const o = new THREE.SkinnedMesh(f.geo[n], m);
      o.name = `horse_${n}`;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.3);
      o.receiveShadow = true;
      o.castShadow = false;
      frames.bind(o, this.sk);
      this.root.add(o);
      this.meshes.push(o);
      return o;
    };
    put('skin', f.skin[coat]);
    put('hair', f.hair[coat]);
    put('tack', f.tack);
    put('skin_far', f.skin[coat]);
    put('hair_far', f.hair[coat]);
    put('tack_far', f.tack);
    const sh = put('shade', SHADE);
    sh.castShadow = true;
    sh.receiveShadow = false;
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * REIN * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(2 * REIN * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const ix: number[] = [];
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < REIN - 1; i++)
        for (let c = 0; c < 4; c++) {
          const o = (s * REIN + i) * 4,
            d = (c + 1) & 3;
          ix.push(o + c, o + d, o + 4 + c, o + d, o + 4 + d, o + 4 + c);
        }
    q.setIndex(ix);
    this.reins = new THREE.Mesh(q, f.rein);
    this.reins.name = 'horse_reins';
    this.reins.frustumCulled = false;
    this.reins.receiveShadow = true;
    this.reins.castShadow = true;
    this.root.add(this.reins);
    this.meshes.push(this.reins);
    this.detail(5);
    this.put(0, 0, 0);
  }
  /** Puts him somewhere at once, standing. */
  put(x: number, z: number, yaw = this.yaw, y?: number) {
    this.yaw = yaw;
    this.speed = this.spin = this.push = this.last = this.bank = this.lift = this.crouch = 0;
    this.air = null;
    this.gait = 0;
    this.w = [1, 0, 0, 0];
    this.position.set(x, y ?? this.ground(x, z, 1e9), z);
    this.old.copy(this.position);
    this.oldV.set(0, 0, 0);
    this.acc.set(0, 0, 0);
    for (const l of this.legs) {
      this.home(l, l.plant);
      l.up = false;
      l.held = true;
      l.free = l.hoof = 0;
      [l.past, l.cannon] = l.rest;
    }
    this.hang.clear();
    this.level(0);
    this.step(0);
  }
  detail(d: number, may?: (o: THREE.Object3D) => boolean) {
    let near = d < (this.meshes[0].visible ? 15 : 14);
    /* the other shape only once it can be drawn: he must never be gone in between */ if (
      may &&
      near !== this.meshes[0].visible &&
      this.meshes[0].visible !== this.meshes[3].visible
    ) {
      let ok = true;
      for (const m of near ? this.meshes.slice(0, 3) : this.meshes.slice(3, 6)) ok = may(m) && ok;
      if (!ok) near = !near;
    }
    for (const [i, on] of [near, near, near, !near, !near, !near && d < 90].entries()) this.meshes[i].visible = on;
    this.meshes[6].castShadow = d < 70;
    this.meshes[7].visible = d < 25;
    this.root.visible = d < 420;
  }

  /** On his own feet: he gathers way slowly, stops in his own length only at a walk, and the faster he goes the wider he turns. `most` is the hardest braking. */
  go(dt: number, want: number, yaw: number, most = 5.5) {
    const v = this.speed,
      e = turn(yaw - this.yaw),
      quick = v < 2 ? 2.4 : v < 7 ? 3.4 : 2.2;
    if (this.air === null) {
      this.speed += clamp(want - v, -most * dt, quick * dt);
      if (abs(want) < 0.01 && abs(this.speed) < 0.06) this.speed = 0;
    }
    const a = abs(this.speed),
      top = a < 0.5 ? 1.15 : min(1.5, 6.2 / max(1, a)),
      k = this.air === null ? clamp(e * 2.6, -top, top) * (a > 0.05 || abs(e) > 0.2 ? 1 : 0) : 0;
    this.spin = near(this.spin, k, 4.5, dt);
    this.yaw = turn(this.yaw + this.spin * dt);
    this.position.x += sin(this.yaw) * this.speed * dt;
    this.position.z += cos(this.yaw) * this.speed * dt;
  }
  /** Where a hoof belongs under the body. */
  private home(l: Leg, out: V, ahead = 0, line = 1) {
    const y = this.yaw + this.spin * ahead,
      s = sin(y),
      c = cos(y),
      x = l.at.x * line,
      z = l.at.z,
      d = this.speed * ahead,
      yy = this.yaw + this.spin * ahead * 0.5;
    out.set(this.position.x + x * c + z * s + sin(yy) * d, 0, this.position.z - x * s + z * c + cos(yy) * d);
    out.y = this.ground(out.x, out.z, this.position.y + 0.8);
    return out;
  }
  private local(p: V, out: V) {
    const s = sin(this.yaw),
      c = cos(this.yaw),
      x = p.x - this.position.x,
      z = p.z - this.position.z;
    return out.set(x * c - z * s, p.y - this.position.y, x * s + z * c);
  }
  private feet(dt: number) {
    const v = this.speed,
      a = abs(v),
      on = a > 0.05 || abs(this.spin) > 0.12,
      G = this.gait;
    // he keeps a pace a little longer than he needs to before he changes it
    const up = [2.35, 4.9, 8.6][G] ?? 99,
      down = [0, 2.0, 4.3, 7.9][G];
    if (a > up) this.gait = G + 1;
    else if (a < down) this.gait = G - 1;
    if (this.gait > 1 && G < 2) this.lead = this.spin < -0.05 ? -1 : this.spin > 0.05 ? 1 : this.lead;
    else if (G > 1 && abs(this.spin) > 0.35 && Math.sign(this.spin) !== this.lead && a > 5) this.lead = Math.sign(this.spin);
    let s = 0;
    for (let i = 0; i < 4; i++) s += this.w[i] = near(this.w[i], i === this.gait ? 1 : 0, 6, dt);
    for (let i = 0; i < 4; i++) this.w[i] /= s;
    const w = this.w,
      sum = (f: (g: (typeof GAIT)[number], i: number) => number) => w[0] * f(GAIT[0], 0) + w[1] * f(GAIT[1], 1) + w[2] * f(GAIT[2], 2) + w[3] * f(GAIT[3], 3);
    const duty = sum((g) => g.duty) - 0.03 * sm(9, 13, a),
      hz = sum((_, i) => beat(i, a)) + abs(this.spin) * 0.95 * (1 - sm(0.4, 2, a)),
      T = 1 / hz,
      line = mix(
        1,
        sum((g) => g.line),
        sm(0.2, 1.2, a),
      ),
      go = sm(0.15, 1.1, a);
    let away = false;
    for (const l of this.legs) {
      this.home(l, _a, 0, line);
      if (l.up || hypot(_a.x - l.plant.x, _a.z - l.plant.z) > 0.07) away = true;
    }
    if (on || away) this.phase = wrap(this.phase + hz * dt);
    this.legs.forEach((l, i) => {
      const want = GAIT[this.gait].at[this.gait > 1 && this.lead < 0 ? i ^ 1 : i];
      let d = want - this.off[i];
      d -= Math.round(d);
      this.off[i] = wrap(this.off[i] + d * (1 - exp(-6 * dt)));
      const q = wrap(this.phase - this.off[i]),
        of = (k: 'sp' | 'sc' | 'y' | 'z' | 'p' | 'c', u: number) => sum((g) => at((l.fore ? g.F : g.H)[k], u));
      if (q < duty) {
        if (l.up) {
          l.up = false;
          l.held = false;
          this.world(l.now, l.plant);
          l.plant.y = this.ground(l.plant.x, l.plant.z, this.position.y + 0.8);
          this.steps.push({ x: l.plant.x, y: l.plant.y, z: l.plant.z, fore: l.fore, left: l.left > 0 });
        }
        const k = (l.k = q / duty),
          e = l.held ? 0 : go;
        l.past = near(l.past, mix(l.rest[0], of('sp', k), e), 40, dt);
        l.cannon = near(l.cannon, mix(l.rest[1], of('sc', k), e), 40, dt);
        l.free = near(l.free, 0.9 * e * sm(0.78, 1, k), 30, dt);
        l.hoof = near(l.hoof, e * max(0, of('sp', k) - l.rest[0]) * sm(0.7, 1, k) * 0.9, 40, dt);
        this.local(l.plant, l.now);
        l.u = 0;
      } else {
        const u = (q - duty) / (1 - duty);
        if (!l.up) {
          this.home(l, _a, 0, line);
          if (!on && hypot(_a.x - l.plant.x, _a.z - l.plant.z) < 0.05) {
            l.held = true;
            this.local(l.plant, l.now);
            l.past = near(l.past, l.rest[0], 8, dt);
            l.cannon = near(l.cannon, l.rest[1], 8, dt);
            l.free = near(l.free, 0, 8, dt);
            l.hoof = near(l.hoof, 0, 8, dt);
            return;
          }
          if (u > 0.45) {
            this.local(l.plant, l.now);
            return;
          }
          l.up = true;
          l.u = u;
          this.local(l.plant, l.from);
        }
        // seen from the body the hoof goes from where it left to where it will land; the tables give the way between
        l.u = u;
        const half = duty * T * 0.5,
          ahead = half * (l.fore ? 1 : 1.05);
        l.to.set(l.at.x * line, 0, l.at.z + v * ahead);
        {
          const y = this.spin * ahead,
            c = cos(y),
            sn = sin(y),
            x = l.to.x,
            z = l.at.z;
          l.to.set(x * c + z * sn + sin(y * 0.5) * v * ahead, 0, -x * sn + z * c + cos(y * 0.5) * v * ahead);
        }
        const far = l.to.z - l.from.z,
          zz = mix(u * u * (3 - 2 * u), of('z', u), go),
          past = zz < 0 ? zz * min(abs(far), 0.75) : zz > 1 ? (zz - 1) * min(abs(far), 0.75) : 0,
          on1 = clamp(zz, 0, 1);
        l.now.set(mix(l.from.x, l.to.x, sm(0, 1, u)), 0, mix(l.from.z, l.to.z, on1) + past * Math.sign(far || 1));
        this.world(l.now, _w);
        const gy = this.ground(_w.x, _w.z, this.position.y + 0.8) - this.position.y;
        l.now.y = mix(mix(l.from.y, gy, sm(0, 0.7, u)), gy, u) + mix(0.06 * sin(PI * u), of('y', u), go) + 0.05 * sin(PI * u) * abs(sin(this.tip));
        l.past = near(l.past, mix(l.rest[0] + 0.5 * sin(PI * u), of('p', u), go), 45, dt);
        l.cannon = near(l.cannon, mix(l.rest[1] + (l.fore ? 0.35 : -0.3) * sin(PI * u), of('c', u), go), 45, dt);
        l.free = near(l.free, 1 - 0.8 * sm(0.86, 1, u), 30, dt);
        l.hoof = near(l.hoof, (l.past - l.rest[0]) * 0.95 * (1 - sm(0.8, 1, u)), 40, dt);
      }
    });
  }
  private world(p: V, out: V) {
    const s = sin(this.yaw),
      c = cos(this.yaw);
    return out.set(this.position.x + p.x * c + p.z * s, this.position.y + p.y, this.position.z - p.x * s + p.z * c);
  }

  /** Height and slope of the ground under fore and hind feet. */
  private level(dt: number) {
    const s = sin(this.yaw) * 0.58,
      c = cos(this.yaw) * 0.58,
      { x, y, z } = this.position,
      a = this.ground(x + s, z + c, y + 0.8),
      b = this.ground(x - s, z - c, y + 0.8),
      h = (a + b) / 2,
      t = clamp(atan2(b - a, 1.16), -0.7, 0.7);
    if (this.air === null) this.position.y = dt ? near(y, h, abs(h - y) > 0.6 ? 40 : 14, dt) : h;
    this.tip = dt ? near(this.tip, this.air === null ? t : 0, 7, dt) : t;
  }
  /** Everything that moves by itself; once in each step, after he has been moved. */
  step(dt: number) {
    this.time += dt;
    this.steps.length = 0;
    const t = this.time,
      v = this.speed,
      a = abs(v);
    this.level(dt);
    if (this.air === null) this.feet(dt);
    if (dt > 0) {
      _a.copy(this.position).sub(this.old).divideScalar(dt);
      if (_a.lengthSq() > 900) _a.copy(this.oldV);
      _b.copy(_a).sub(this.oldV).divideScalar(dt);
      if (_b.lengthSq() > 3600) _b.setLength(60);
      this.acc.lerp(_b, 1 - exp(-14 * dt));
      this.oldV.copy(_a);
      this.old.copy(this.position);
      this.push = near(this.push, clamp((v - this.last) / dt, -7, 5), 6, dt);
      this.last = v;
    }
    const o = { y: 0, pitch: 0, roll: 0, yaw: 0, loin: 0, back: 0, chest: 0, bend: 0, neck1: 0, neck2: 0, neck3: 0, head: 0, look: 0, tail: 0 },
      w = this.w,
      P = this.phase,
      C = (k: number, at: number) => cos((P * k - at * k) * TAU),
      go = sm(0.1, 1.2, a),
      wk = w[0] * go,
      tr = w[1],
      ca = w[2],
      ga = w[3],
      ru = ca + ga;
    // hips and withers go up and down each in its own time
    const hip = 0.021 * wk * C(2, 0.31) - 0.03 * tr * C(2, 0.2) - (0.05 * ca + 0.06 * ga) * C(1, 0.2),
      wi = 0.022 * wk * C(2, 0.56) - 0.03 * tr * C(2, 0.2) + (0.075 * ca + 0.055 * ga) * C(1, 0.02);
    o.y = (hip + wi) / 2 - 0.012 * wk - 0.03 * tr - 0.03 * ca - 0.055 * ga - 0.16 * this.crouch;
    o.pitch = (hip - wi) / 0.95;
    o.yaw = 0.035 * wk * C(1, 0.1);
    o.roll = 0.028 * wk * C(1, 0.31) + 0.012 * tr * C(1, 0.2);
    o.bend = -0.05 * wk * C(1, 0.1);
    const spring = (0.09 * ca + 0.14 * ga) * C(1, 0.97);
    o.loin = spring;
    o.back = spring * 0.55;
    o.chest = -spring * 0.3;
    o.pitch -= spring * 0.55;
    // the head balances: it nods at a walk, is still at a trot, and reaches out as the fore legs land in a gallop
    o.neck1 = 0.14 * wk + 0.02 * tr + 0.1 * ca + 0.34 * ga + 0.035 * wk * C(2, 0.42) - 0.07 * ca * C(1, 0.97) - 0.06 * ga * C(1, 0.97);
    o.neck2 = 0.06 * wk + 0.05 * ca + 0.16 * ga + 0.02 * wk * C(2, 0.44) - 0.04 * ru * C(1, 0.97);
    o.neck3 = 0.03 * wk + 0.06 * ga;
    o.head = -0.14 * wk - 0.02 * tr - 0.12 * ca - 0.42 * ga - 0.03 * wk * C(2, 0.44) + 0.08 * ru * C(1, 0.97) + 0.22 * this.rein + 0.05 * this.rider;
    o.neck1 -= 0.1 * this.rein + 0.05 * this.rider * (1 - ga);
    // breath, slow at rest
    this.breath = clamp(this.breath + dt * (a > 9 ? 0.035 : a > 5.5 ? 0.014 : a > 2.5 ? -0.004 : -0.03), 0, 1);
    const bh = ru > 0.5 ? 0 : 0.22 + 1.5 * sm(0.1, 0.8, this.breath);
    this.rise = wrap(this.rise + bh * dt);
    const br = ru > 0.5 ? -C(1, 0.97) : sin(this.rise * TAU);
    this.belly = 1 + (0.012 + 0.02 * this.breath) * br;
    o.neck1 += 0.006 * br * (1 + 2 * this.breath);
    // at rest he takes the weight off one hind leg and shifts it over now and then
    this.idle = near(this.idle, a < 0.05 && abs(this.spin) < 0.1 ? 1 : 0, 2, dt);
    const side = sin(t * 0.13) + 0.6 * sin(t * 0.071 + 2);
    this.weight = near(this.weight, side > 0.35 ? 1 : side < -0.35 ? -1 : 0, 1.2, dt);
    const slack = this.idle * (1 - this.rider) * (1 - this.alert) * (1 - this.fear);
    o.roll += 0.03 * this.weight * slack;
    o.y -= 0.008 * slack;
    this.g0 = near(this.g0, this.graze * (1 - sm(1.3, 2, a)), 1.7, dt);
    this.a0 = near(this.a0, max(this.alert, this.fear * 0.8), 4, dt);
    const gr = this.g0;
    this.chew += dt * (gr > 0.6 ? 1 : 0);
    o.neck1 += 1.2 * gr;
    o.neck2 += 0.4 * gr;
    o.neck3 += 0.12 * gr;
    o.head += (-0.5 + 0.045 * sin(this.chew * 6.5) * sm(0.7, 1, gr)) * gr;
    o.chest += 0.16 * gr;
    o.pitch += 0.09 * gr;
    o.y -= 0.045 * gr;
    o.look += 0.18 * gr * sin(t * 0.4);
    const lie = slack * (1 - gr);
    o.neck1 += 0.2 * lie;
    o.head -= 0.1 * lie;
    o.neck1 -= 0.12 * this.a0 * (1 - gr) * (1 - ga);
    o.neck2 -= 0.15 * this.a0 * (1 - gr);
    o.head += 0.13 * this.a0;
    if (this.air !== null) this.fly(o, this.air);
    else this.lift = near(this.lift, 0, 10, dt);
    this.gaze(dt, o);
    this.bank = near(this.bank, clamp(-this.spin * v * 0.055, -0.24, 0.24), 4, dt);
    o.roll += this.bank;
    const arc = clamp(this.spin * 0.26, -0.3, 0.3);
    o.bend += arc * 0.45;
    o.look += arc * 0.9;
    o.pitch += this.tip * 0.85 - this.push * 0.012;
    o.y += -0.05 * abs(this.tip) - 0.006 * max(0, -this.push);
    o.neck1 += this.tip * -0.35 - 0.02 * this.push * (v > 0 ? 1 : 0);
    for (const i of [0, 1]) {
      if ((this.twitch[i] -= dt) < 0) this.twitch[i] = 1.2 + Math.random() * 6;
      this.tw[i] = this.twitch[i] < 0.3 ? sin((this.twitch[i] / 0.3) * PI) * 0.55 : 0;
    }
    this.build(o, dt);
    this.root.matrix.compose(this.position, _q.setFromAxisAngle(Y, this.yaw), ONE);
    this.root.updateMatrixWorld(true);
    this.dirty = true;
    this.leather();
  }
  private belly = 1;
  /** A jump: the forehand comes up, the back rounds over the wall, the hind legs are drawn up after it. */
  private fly(o: Record<string, number>, u: number) {
    o.pitch += mix(-0.33, 0.27, sm(0.12, 0.92, u));
    const k = sin(PI * u);
    o.loin += 0.16 * k - 0.1 * sm(0.8, 1, u);
    o.back += 0.1 * k;
    o.neck1 += mix(-0.1, 0.42, sm(0, 0.5, u)) - 0.42 * sm(0.72, 1, u);
    o.neck2 += 0.1 * k;
    o.head += -0.12 * k;
    this.lift = 1;
  }
  private gaze(dt: number, o: Record<string, number>) {
    let y = 0,
      p = 0;
    if (this.eye) {
      const dx = this.eye.x - this.position.x,
        dz = this.eye.z - this.position.z,
        a = turn(atan2(dx, dz) - this.yaw);
      if (abs(a) < 2.6) {
        y = clamp(a, -1.25, 1.25);
        p = clamp(atan2(this.position.y + 1.7 - this.eye.y, max(0.8, hypot(dx, dz) - 1)), -0.35, 0.5);
      }
    }
    const f = (1 - this.g0) * (1 - 0.65 * this.w[3]);
    y *= f;
    p *= f;
    if (dt > 0) {
      const n = max(1, Math.ceil(dt / 0.012)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        this.vY += (26 * (y - this.lookY) - 9 * this.vY) * h;
        this.lookY += this.vY * h;
        this.vP += (26 * (p - this.lookP) - 9 * this.vP) * h;
        this.lookP += this.vP * h;
      }
    }
    o.look += this.lookY;
    o.neck1 += this.lookP * 0.4;
    o.head += this.lookP * 0.4;
  }
  private set(n: string, parent: string | null, x: number, y: number, z: number, shift?: V) {
    const i = this.id.get(n)!,
      q = this.q[i].setFromEuler(_e.set(x, y, z, 'YXZ'));
    if (parent === null) {
      this.p[i].copy(this.bind[i]).add(shift!);
      return;
    }
    const k = this.id.get(parent)!;
    q.premultiply(this.q[k]);
    this.p[i].copy(this.bind[i]).sub(this.bind[k]).applyQuaternion(this.q[k]).add(this.p[k]);
  }
  /** One link of hair or a stirrup: it hangs down, and the way he goes drags it behind. */
  private loose(n: string, parent: string, dt: number, stiff: number, damp: number, fx: number, fz: number, topX: number, topZ: number) {
    let s = this.hang.get(n);
    if (!s) this.hang.set(n, (s = [fx, 0, fz, 0]));
    if (dt > 0) {
      const k = max(1, Math.ceil(dt / 0.01)),
        h = dt / k;
      for (let i = 0; i < k; i++) {
        s[1] += (stiff * (fx - s[0]) - damp * s[1]) * h;
        s[0] = clamp(s[0] + s[1] * h, -topX, topX);
        s[3] += (stiff * (fz - s[2]) - damp * s[3]) * h;
        s[2] = clamp(s[2] + s[3] * h, -topZ, topZ);
      }
    }
    this.set(n, parent, s[0], 0, s[2]);
  }
  private build(
    o: {
      y: number;
      pitch: number;
      roll: number;
      yaw: number;
      loin: number;
      back: number;
      chest: number;
      bend: number;
      neck1: number;
      neck2: number;
      neck3: number;
      head: number;
      look: number;
      tail: number;
    },
    dt: number,
  ) {
    const b = o.bend / 3,
      L = o.look,
      S = this.set.bind(this),
      v = this.speed,
      t = this.time;
    _d.set(this.idle * 0.012 * this.weight * (1 - this.rider), 0, 0);
    const H = this.bind[this.id.get('hips')!];
    /* he tips about the middle of the trunk */ _d.y = o.y - sin(o.pitch) * H.z;
    _d.z = H.z * (cos(o.pitch) - 1);
    S('hips', null, o.pitch, o.yaw, o.roll, _d);
    S('spine1', 'hips', o.loin * 0.5, b, -o.roll * 0.1);
    S('spine2', 'spine1', o.loin * 0.5 + o.back * 0.5, b, -o.roll * 0.1);
    S('chest', 'spine2', o.back * 0.5 + o.chest, b - o.yaw, -o.roll * 0.15);
    S('neck1', 'chest', o.neck1, L * 0.26, -o.roll * 0.25);
    S('neck2', 'neck1', o.neck2, L * 0.27, 0);
    S('neck3', 'neck2', o.neck3, L * 0.22, 0);
    S('head', 'neck3', o.head, L * 0.25, -L * 0.1);
    const back = clamp(this.fear * 0.9 + 0.55 * this.w[3] + 0.2 * this.w[2] - 0.35 * this.a0 * (1 - this.fear), -0.3, 1);
    for (const [s, k, i] of [
      ['L', 1, 0],
      ['R', -1, 1],
    ] as const)
      S(`ear_${s}`, 'head', -0.85 * back + 0.12 * this.a0, k * (0.5 * back + this.tw[i] * 1.3 + 0.12 * this.g0), -k * 0.12 * back);
    // hair: air drag, the pull of each stride, a swish against flies
    const c = cos(this.yaw),
      s = sin(this.yaw),
      ax = this.acc.x * c - this.acc.z * s,
      az = this.acc.x * s + this.acc.z * c,
      ay = this.acc.y;
    if ((this.swish -= dt) < -1.1) this.swish = 4 + Math.random() * 9;
    const sw = this.swish < 0 && abs(v) < 2 ? sin((-this.swish / 1.1) * TAU) * sin((-this.swish / 1.1) * PI) : 0;
    const blow = clamp(abs(v) * 0.075, 0, 0.95),
      carry = 0.1 * this.w[0] * sm(0.5, 1.5, abs(v)) + 0.3 * this.w[1] + 0.42 * this.w[2] + 0.5 * this.w[3] - 0.25 * this.fear,
      jog = clamp(ay * 0.012, -0.3, 0.3),
      wob = 0.05 * sin(t * 0.8) + 0.03 * sin(t * 1.9);
    this.loose('tail1', 'hips', dt, 60, 9, carry - o.pitch * 0.5 - 0.35 * jog, -this.spin * 0.12 + 0.35 * sw, 1.1, 0.7);
    this.loose('tail2', 'tail1', dt, 45, 7, blow * 0.35 - jog - o.pitch * 0.3, 0.45 * sw - this.spin * 0.1 + wob, 0.8, 0.8);
    this.loose('tail3', 'tail2', dt, 34, 5, blow * 0.25 - jog - 0.3 * carry, 0.5 * sw - this.spin * 0.1 + wob, 0.8, 0.8);
    this.loose('tail4', 'tail3', dt, 28, 4.2, blow * 0.12 - jog - 0.3 * carry, 0.5 * sw + wob, 0.8, 0.8);
    this.loose('tail5', 'tail4', dt, 24, 3.6, -jog, 0.4 * sw + wob, 0.8, 0.8);
    const lift = clamp(-ay * 0.02, -0.12, 0.5) + clamp(abs(v) * 0.028, 0, 0.34);
    for (const [i, n] of ['neck1', 'neck2', 'neck3'].entries())
      this.loose(`mane${i + 1}`, n, dt, 55, 6, clamp(-az * 0.01, -0.2, 0.2), lift + clamp(ax * 0.02, -0.25, 0.25) + 0.02 * sin(t * 1.3 + i), 0.4, 0.8);
    this.loose(
      'lock',
      'head',
      dt,
      60,
      6,
      clamp(-v * 0.05 + ay * 0.015, -0.7, 0.3) - (o.neck1 + o.neck2 + o.head) * 0.35 * this.g0,
      clamp(ax * 0.03, -0.3, 0.3),
      1.2,
      0.6,
    );
    for (const k of ['stir_L', 'stir_R'])
      this.loose(
        k,
        'spine2',
        dt,
        50,
        3.2,
        clamp(az * 0.05, -0.5, 0.5) - o.pitch - o.loin,
        clamp(-ax * 0.03, -0.25, 0.25) * (k === 'stir_L' ? 1 : 1) - o.roll * 0.6,
        0.8,
        0.35,
      );
    this.legs.forEach((l) => this.leg(l));
  }
  /** From the hoof upwards: pastern and cannon as measured, then forearm and shoulder, or shin and thigh, close the gap to the trunk. */
  private leg(l: Leg) {
    const B = this.bind,
      P = this.p,
      Q = this.q,
      i = l.i,
      body = this.q[l.host],
      T = _w.copy(l.now);
    T.y += l.at.y;
    let past = l.past,
      cannon = l.cannon,
      hoof = l.hoof,
      free = l.free;
    if (this.air !== null) {
      const u = this.air,
        y0 = this.p[l.host].y - B[l.host].y;
      if (l.fore) {
        const f = sm(0, 0.3, u) * (1 - sm(0.55, 0.95, u)),
          r = sm(0.55, 0.98, u);
        T.set(l.at.x * 0.9, l.at.y + y0 + 0.55 * f + 0.1, l.at.z + mix(0.05, 0.28, f) + 0.32 * r);
        past = l.rest[0] + 2.1 * f - 0.15 * r;
        cannon = 1.45 * f - 0.38 * r;
        hoof = past - l.rest[0];
        free = max(f, 0.1);
      } else {
        const push = 1 - sm(0, 0.35, u),
          f = sm(0.3, 0.68, u) * (1 - 0.85 * sm(0.82, 1, u));
        T.set(l.at.x * 0.9, l.at.y + y0 * 0.7 + 0.42 * f + 0.02 * u, l.at.z - 0.5 * push - 0.18 * f + 0.2 * sm(0.75, 1, u));
        past = l.rest[0] + 0.9 * push + 1.1 * f;
        cannon = mix(0.55 * push, 0.35, f) - 0.25 * sm(0.8, 1, u);
        hoof = past - l.rest[0];
        free = 1;
      }
      l.now.copy(T).sub(_a.set(0, l.at.y, 0));
    } else if (!l.fore) {
      const rest = max(0, -l.left * this.weight) * this.idle * (1 - this.rider) * (1 - this.alert);
      if (l.held && rest > 0.01) {
        hoof += 0.5 * rest;
        past += 0.45 * rest;
        cannon -= 0.05 * rest;
        T.y += 0.012 * rest;
        T.z += 0.05 * rest;
      }
    }
    // the hoof rolls over its toe
    const tip = max(0, hoof),
      slope = this.air === null && !l.up ? this.tip : 0;
    if (tip > 0.001 && !l.up) {
      _a.copy(l.toe);
      T.add(_a);
      T.sub(_a.applyAxisAngle(X, tip));
    }
    // shoulder blade swings with the leg; the hip is fixed
    if (l.fore) {
      const k = i - 1,
        reach = T.z - this.p[l.host].z - (l.at.z - B[l.host].z),
        up = clamp(-reach * 0.3, -0.24, 0.2);
      P[k].copy(B[k]).sub(B[l.host]).applyQuaternion(body).add(P[l.host]);
      P[k].z += clamp(reach * 0.16, -0.07, 0.07);
      Q[k].setFromAxisAngle(X, up).premultiply(body);
      P[i].copy(B[i]).sub(B[k]).applyQuaternion(Q[k]).add(P[k]);
    } else P[i].copy(B[i]).sub(B[l.host]).applyQuaternion(body).add(P[l.host]);
    const S = P[i],
      [l0, l1, l2, l3] = l.len,
      side = (S.x - T.x) / max(0.4, S.y - T.y),
      ray = (a: number, len: number, out: V) =>
        out
          .set(side * abs(cos(a)), cos(a), sin(a))
          .normalize()
          .multiplyScalar(len),
      fet = _f,
      knee = _k;
    const solve = (pa: number, ca: number) => {
      fet.copy(T).add(ray(pa, l3, _a));
      if (l.fore) {
        // weight on it: forearm and cannon are one straight bone
        const from = _b.copy(fet),
          dn = _c.copy(from).sub(S),
          D = min(dn.length(), l0 + l1 + l2 - 1e-3);
        dn.normalize();
        const ca0 = clamp((l0 * l0 + D * D - (l1 + l2) ** 2) / (2 * l0 * D), -1, 1),
          pole = _d.set(0, 0, -1);
        pole.addScaledVector(dn, -pole.dot(dn)).normalize();
        const E = _s
          .copy(S)
          .addScaledVector(dn, l0 * ca0)
          .addScaledVector(pole, l0 * sqrt(1 - ca0 * ca0));
        knee.copy(E).sub(fet).setLength(l2);
        if (free > 0.001) {
          ray(ca, l2, _a);
          knee.lerp(_a, free).setLength(l2);
        }
        knee.add(fet);
      } else knee.copy(fet).add(ray(ca, l2, _a));
      return knee.distanceTo(S);
    };
    let d = solve(past, cannon);
    const far = (l0 + l1) * 0.995;
    for (let n = 0; n < 4 && d > far; n++) {
      /* too far away: the fetlock and hock open towards the trunk */ const to = atan2(S.z - T.z, S.y - T.y);
      past = mix(past, to, 0.35);
      cannon = mix(cannon, to, 0.45);
      d = solve(past, cannon);
    }
    if (d > far) {
      _a.copy(S)
        .sub(knee)
        .multiplyScalar(1 - far / d);
      knee.add(_a);
      fet.add(_a);
      T.add(_a);
      if (!l.up && l.k > 0.06 && l.k < 0.94) this.slip = max(this.slip, _a.length());
    }
    const dn = _c.copy(knee).sub(S),
      D = max(dn.length(), abs(l0 - l1) * 1.03);
    dn.normalize();
    const ca = clamp((l0 * l0 + D * D - l1 * l1) / (2 * l0 * D), -1, 1),
      pole = _d.set(l.fore ? 0 : l.left * 0.18, 0, l.fore ? -1 : 1);
    pole.addScaledVector(dn, -pole.dot(dn)).normalize();
    P[i + 1]
      .copy(S)
      .addScaledVector(dn, l0 * ca)
      .addScaledVector(pole, l0 * sqrt(1 - ca * ca));
    P[i + 2].copy(knee);
    P[i + 3].copy(fet);
    P[i + 4].copy(T);
    for (let j = 0; j < 4; j++) {
      const r = _a
          .copy(B[i + j + 1])
          .sub(B[i + j])
          .normalize()
          .applyQuaternion(body),
        to = _b
          .copy(P[i + j + 1])
          .sub(P[i + j])
          .normalize();
      Q[i + j].setFromUnitVectors(r, to).multiply(body);
    }
    Q[i + 4].setFromAxisAngle(X, hoof + slope);
  }
  /** farthest a hoof was pulled off its place, for the checks */ slip = 0;
  private write() {
    const M = this.sk.boneMatrices!,
      belly = this.id.get('spine1')!;
    for (let i = 0; i < this.p.length; i++) {
      _m.compose(this.p[i], this.q[i], i === belly ? _s.set(this.belly, 1 + (this.belly - 1) * 0.6, 1) : ONE);
      _r.makeTranslation(-this.bind[i].x, -this.bind[i].y, -this.bind[i].z);
      _m.multiply(_r).toArray(M, i * 16);
    }
  }

  /** A point given beside him as he stands (left, up, ahead), now, in the world; it moves with the joint. */
  at(joint: string, p: V, out: V) {
    const i = this.id.get(joint)!;
    return this.world(_a.copy(p).sub(this.bind[i]).applyQuaternion(this.q[i]).add(this.p[i]), out);
  }
  /** Turning of a joint in the world. */
  turned(joint: string, out: Q) {
    return out.setFromAxisAngle(Y, this.yaw).multiply(this.q[this.id.get(joint)!]);
  }
  joint(n: string, out: V) {
    return this.world(this.p[this.id.get(n)!], out);
  }
  /** Where he is in his stride, 0..1. */ get beat() {
    return this.phase;
  }
  /** The tread of a stirrup in the world. */
  stirrup(i: number, out: V) {
    return this.at(i ? 'stir_R' : 'stir_L', _b.copy(this.f.stirrup).setX(this.f.stirrup.x * (i ? -1 : 1)), out);
  }
  /** Holds a stirrup under a foot. */
  foot(i: number, back: number, out: number) {
    const s = this.hang.get(i ? 'stir_R' : 'stir_L');
    if (s) {
      s[0] = back;
      s[2] = out;
      s[1] = s[3] = 0;
    }
  }
  /** Reins from the bit to the hands, or laid over the front of the saddle. */
  private leather() {
    if (!this.reins.visible) return;
    const pos = this.reins.geometry.attributes.position as THREE.BufferAttribute,
      nor = this.reins.geometry.attributes.normal as THREE.BufferAttribute,
      P = pos.array as Float32Array,
      N = nor.array as Float32Array;
    for (let k = 0; k < 2; k++) {
      const x = k ? -1 : 1,
        a = this.at('head', _c.copy(this.f.bit).setX(this.f.bit.x * x), _r1),
        m = this.at('neck1', _c.set(0.172 * x, 1.42, 0.7), _r2),
        e = this.hands ? _r3.copy(this.hands[k]) : this.at('spine2', _c.set(0.012 * x, 1.6, 0.345), _r3);
      this.local(a, a);
      this.local(m, m);
      this.local(e, e);
      // a taut line from bit to hand, pushed out where the neck is in the way and sagging a little
      const sag = this.hands ? 0.05 * (1 - this.rein) : 0.1;
      for (let i = 0; i < REIN; i++) {
        const u = i / (REIN - 1),
          p = _d.copy(a).lerp(e, u),
          t = clamp((a.z - m.z) / max(0.2, a.z - e.z), 0.2, 0.8),
          bell = u < t ? sm(0, t, u) : 1 - sm(t, 1, u),
          wide = max(0, m.x * x - mix(a.x, e.x, t) * x);
        p.x += x * wide * bell;
        p.y -= sag * sin(PI * u);
        const o = (k * REIN + i) * 12;
        for (let q = 0; q < 4; q++) {
          const nx = q === 0 ? 1 : q === 2 ? -1 : 0,
            ny = q === 1 ? 1 : q === 3 ? -1 : 0;
          P[o + q * 3] = p.x + nx * 0.003;
          P[o + q * 3 + 1] = p.y + ny * 0.009;
          P[o + q * 3 + 2] = p.z;
          N[o + q * 3] = nx;
          N[o + q * 3 + 1] = ny;
          N[o + q * 3 + 2] = 0;
        }
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  remove() {
    this.root.removeFromParent();
    this.sk.dispose();
    this.reins.geometry.dispose();
  }
}
const REIN = 14,
  _r1 = new THREE.Vector3(),
  _r2 = new THREE.Vector3(),
  _r3 = new THREE.Vector3();
