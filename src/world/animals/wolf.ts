import * as THREE from 'three';
import type { Game } from '../../core/types';
import { even } from '../../actors/even';
import { frames } from '../../actors/frames';
import { SHADE } from '../../core/shade';
import { get } from '../../core/get';
/** Body of the wolf: one skin, thin strips of hair over it, and movements worked out anew in every picture, so that each paw stays where it was put down, on any ground and at any pace. Built by tools/props/wolf.py. */
type V = THREE.Vector3;
type Q = THREE.Quaternion;
const TAU = Math.PI * 2,
  { sin, cos, abs, min, max, exp, hypot, atan2, PI } = Math,
  clamp = (v: number, a: number, b: number) => min(b, max(a, v)),
  sm = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  turn = (a: number) => atan2(sin(a), cos(a)),
  near = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - exp(-k * dt)),
  wrap = (p: number) => p - Math.floor(p);
export type Rest = 'stand' | 'sit' | 'lie' | 'sleep';
/** Things he does once, in seconds. */
export const ACTS = {
  howl: 5.2,
  shake: 1.3,
  sniff: 2.6,
  growl: 2.4,
  bark: 0.5,
  bite: 0.55,
  tug: 2.6,
  yelp: 0.6,
  stretch: 2.8,
  yawn: 1.9,
  hit: 1.1,
  eat: 3.2,
} as const;
export type Act = keyof typeof ACTS;
/** Part of `eat` at which his teeth close on the bread. */
export const TAKES = 0.4;
/** From the joint of the head to between the front teeth, metres. */
const TEETH = new THREE.Vector3(0, -0.078, 0.187);
/** Head up for food held high: how far it tips, for a height over the ground under him. */
const tips = (h: number) => 0.12 - 0.72 * sm(0.72, 1, h);
/** So far ahead of his middle his food should be, held this high, for the neck to reach it with ease. */
export const eats = (h: number) => {
  const a = tips(h),
    up = h - 0.72 - (TEETH.y * cos(a) - TEETH.z * sin(a));
  return 0.27 + TEETH.y * sin(a) + TEETH.z * cos(a) + Math.sqrt(max(0.01, 0.32 ** 2 - up * up));
};

interface File {
  bones: [string, number, [number, number, number]][];
  geo: Record<'skin' | 'fur' | 'fur_far' | 'shade', THREE.BufferGeometry>;
  skin: THREE.MeshStandardMaterial;
  fur: THREE.MeshStandardMaterial;
}
let file: Promise<File | null> | null = null;
/** Read once; asked for while the game loads. */
export const wolfFile = (g: Game) =>
  (file ??= read(g).catch((e) => {
    console.warn('missing wolf', e);
    return null;
  }));
async function read(g: Game): Promise<File> {
  const r = await get(`${g.assets.base}animals/wolf.bin`);
  if (!r.ok) throw new Error(String(r.status));
  const buf = await r.arrayBuffer(),
    n = new DataView(buf).getUint32(0, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as {
      bones: File['bones'];
      parts: Record<string, Record<string, [number, number, string]>>;
      hair: Record<string, [number, number]>;
    },
    TYPE = { float32: Float32Array, int16: Int16Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array } as unknown as Record<
      string,
      typeof Float32Array
    >,
    SIZE: Record<string, [number, boolean]> = {
      position: [3, false],
      normal: [4, true],
      uv: [2, false],
      skinIndex: [4, false],
      skinWeight: [4, true],
      color: [4, true],
    };
  const geo = {} as File['geo'];
  for (const [k, p] of Object.entries(h.parts)) {
    const q = new THREE.BufferGeometry();
    for (const [a, [o, c, t]] of Object.entries(p)) {
      const d = new TYPE[t](buf, 4 + n + o, c);
      if (a === 'index') q.setIndex(new THREE.BufferAttribute(d, 1));
      else q.setAttribute(a, new THREE.BufferAttribute(d, SIZE[a][0], SIZE[a][1]));
    }
    q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.6);
    geo[k as 'skin'] = even(q);
  }
  geo.fur = strips(buf, 4 + n, h.hair.fur);
  geo.fur_far = strips(buf, 4 + n, h.hair.fur_far);
  const [a, nm, ro, f] = await Promise.all([
    g.assets.texture('animals/wolf_a.webp', true, false, false),
    g.assets.texture('animals/wolf_n.webp', false, false, false),
    g.assets.texture('animals/wolf_r.webp', false, false, false),
    g.assets.texture('animals/wolf_f.webp', true, false, true),
  ]);
  const skin = new THREE.MeshStandardMaterial({ map: a, normalMap: nm, roughnessMap: ro, roughness: 1, metalness: 0 }),
    fur = new THREE.MeshStandardMaterial({ map: f, vertexColors: true, alphaTest: 0.16, transparent: true, depthWrite: true, roughness: 0.86, metalness: 0 });
  skin.name = 'wolf_skin';
  fur.name = 'wolf_fur';
  return { bones: h.bones, geo, skin, fur };
}

/** Hair is kept as one record for each strip: six corners, then what all six share. */
function strips(buf: ArrayBuffer, at: number, [o, n]: [number, number]) {
  const S = 60,
    d = new DataView(buf, at + o, n * S),
    P = new Float32Array(n * 18),
    N = new Int16Array(n * 24),
    U = new Float32Array(n * 12),
    J = new Uint8Array(n * 24),
    W = new Uint8Array(n * 24),
    C = new Uint8Array(n * 24),
    I = n * 6 > 65535 ? new Uint32Array(n * 24) : new Uint16Array(n * 24),
    T = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5];
  for (let i = 0; i < n; i++) {
    const a = i * S;
    for (let k = 0; k < 18; k++) P[i * 18 + k] = d.getInt16(a + k * 2, true) / 16000;
    for (let c = 0; c < 6; c++) {
      const v = (i * 6 + c) * 4,
        r = c >> 1;
      for (let k = 0; k < 4; k++) {
        J[v + k] = d.getUint8(a + 40 + k);
        W[v + k] = d.getUint8(a + 44 + k);
        C[v + k] = k < 3 ? d.getUint8(a + 48 + r * 3 + k) : 255;
        N[v + k] = k < 3 ? d.getInt8(a + 36 + k) * 258 : 0;
      }
      U[(i * 6 + c) * 2] = (d.getUint8(a + 39) + 0.03 + 0.94 * (c & 1)) / 8;
      U[(i * 6 + c) * 2 + 1] = 0.01 + 0.49 * r;
    }
    for (let k = 0; k < 24; k++) I[i * 24 + k] = i * 6 + T[k];
  }
  const g = new THREE.BufferGeometry(),
    set = (k: string, a: ArrayLike<number> & ArrayBufferView, s: number, u = false) =>
      g.setAttribute(k, new THREE.BufferAttribute(a as unknown as Float32Array, s, u));
  set('position', P, 3);
  set('normal', N, 4, true);
  set('uv', U, 2);
  set('skinIndex', J, 4);
  set('skinWeight', W, 4, true);
  set('color', C, 4, true);
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.6);
  return even(g);
}

/** A line on the skin from the nape to the withers, a little to the left of the middle, where a hand lies: corners of the skin, and how thick the coat stands there. */
const NAPE = [0.5, 0.45, 0.4, 0.35, 0.3, 0.25],
  THICK = [0.012, 0.014, 0.018, 0.022, 0.024, 0.022],
  lines = new WeakMap<THREE.BufferGeometry, number[]>();
function nape(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position');
  let l = lines.get(g);
  if (!l) {
    l = NAPE.map((z) => {
      let best = 0,
        top = -1e9;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i) - 4 * hypot(P.getX(i) - 0.025, P.getZ(i) - z);
        if (y > top) {
          top = y;
          best = i;
        }
      }
      return best;
    });
    lines.set(g, l);
  }
  return l;
}

/** One way of holding himself; angles in radians, + tips forward or to his left, lengths in metres. */
const CH = [
  'y',
  'z',
  'pitch',
  'roll',
  'yaw',
  'loin',
  'back',
  'chest',
  'bend',
  'neck1',
  'neck2',
  'head',
  'tilt',
  'look',
  'jaw',
  'pant',
  'snarl',
  'earB',
  'earO',
  'lid',
  'tail',
  'curl',
  'wag',
] as const;
type Ch = (typeof CH)[number];
type Pose = Record<Ch, number>;
const pose = (o: Partial<Pose> = {}): Pose => {
  const p = {} as Pose;
  for (const k of CH) p[k] = o[k] ?? 0;
  return p;
};
/** z and height of a paw beside its place when he stands, how far the bone above it leans, turn of the paw, and how far out to the side. */
type Set4 = [number, number, number, number, number];
const STILL: Record<Rest, { p: Pose; f: Set4; h: Set4 }> = {
  stand: { p: pose({ neck1: 0.27, neck2: -0.18, head: 0.1, tail: -0.95, curl: 0.05 }), f: [0, 0, 0, 0, 0], h: [0, 0, 0, 0, 0] },
  sit: {
    p: pose({ y: -0.425, z: -0.02, pitch: -0.86, loin: 0.06, back: 0.1, chest: 0.12, neck1: 0.42, neck2: 0.24, head: 0.02, tail: -0.16, curl: 0.02 }),
    f: [-0.045, 0, 0.03, 0, 0],
    h: [0.3, 0, -1.33, 0, 0.035],
  },
  lie: {
    p: pose({ y: -0.435, z: -0.03, pitch: 0.02, neck1: 0.12, neck2: 0.08, head: -0.1, tail: -0.86, curl: 0.13 }),
    f: [0.33, 0, -1.25, -0.05, 0.0],
    h: [0.21, 0, -1.33, 0, 0.06],
  },
  sleep: {
    p: pose({ y: -0.445, z: -0.03, pitch: 0.03, chest: 0.05, neck1: 0.8, neck2: 0.32, head: -0.66, tail: -0.86, curl: 0.13, lid: 1, earB: 0.2 }),
    f: [0.33, 0, -1.25, -0.05, 0.02],
    h: [0.21, 0, -1.33, 0, 0.07],
  },
};
/** Paces: when each paw comes down (left fore, right fore, left hind, right hind), the part of a stride it stays down, strides a second, lift, how near the middle line. */
const GAIT = {
  walk: { at: [0.25, 0.75, 0, 0.5], duty: 0.63, lift: 0.075, line: 0.72 },
  trot: { at: [0.5, 0, 0, 0.5], duty: 0.42, lift: 0.1, line: 0.5 },
  run: { at: [0.58, 0.46, 0, 0.1], duty: 0.27, lift: 0.15, line: 0.45 },
};
export const PACE = { walk: 1.25, trot: 3, run: 6.4, sprint: 9.5 };
const beat = (v: number, wt: number, wr: number) => mix(mix(0.72 + 0.42 * v, 1.35 + 0.24 * v, wt), 1.75 + 0.115 * v, wr);

const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  _e = new THREE.Euler(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _r = new THREE.Matrix4(),
  _s = new THREE.Vector3(1, 1, 1);
interface Leg {
  fore: boolean;
  left: number;
  /** first joint */ i: number;
  at: V;
  /** where the paw stands in the world */ plant: V;
  /** where it left the ground */ from: V;
  up: boolean;
  u: number;
  lean: number;
  paw: number;
  held: boolean;
  l: number[];
  up0: V;
}

export class Wolf {
  root = new THREE.Group();
  position = this.root.position;
  yaw = 0;
  /** pace over the ground now, metres a second */ speed = 0;
  /** turning now, radians a second */ spin = 0;
  /** 1 full size */ scale = 1;
  rest: Rest = 'stand';
  /** 0 at ease .. 1 on his guard: head up or low, ears forward, tail stiff */ alert = 0;
  /** creeping */ low = 0;
  /** favours his left fore leg */ limp = 0;
  /** 0..1 out of breath */ breath = 0;
  /** ears back, tail down */ meek = 0;
  /** tail wags */ glad = 0;
  /** what he looks at in the world, or null */ eye: V | null = null;
  /** what he takes with his teeth while he eats, in the world */ food: V | null = null;
  /** 0..1 a hand lies on his neck, and it gives way */ press = 0;
  /** height of the ground at a place */ ground: (x: number, z: number, y: number) => number = () => 0;
  /** in the air: 0 as he leaves the ground .. 1 as he lands; null on his feet */ air: number | null = null;
  /** paws that touched the ground in this step */ steps: { x: number; y: number; z: number; fore: boolean }[] = [];
  meshes: THREE.SkinnedMesh[] = [];
  ready = false;
  private bones: File['bones'] = [];
  private id = new Map<string, number>();
  private bind: V[] = [];
  /** the same joint on the other side */ private other: number[] = [];
  private p: V[] = [];
  private q: Q[] = [];
  private sk!: THREE.Skeleton;
  private legs: Leg[] = [];
  private dirty = true;
  private phase = 0;
  private off = GAIT.walk.at.slice();
  private wt = 0;
  private wr = 0;
  private mixF: Record<Rest, number> = { stand: 1, sit: 0, lie: 0, sleep: 0 };
  private mixH = { ...this.mixF };
  private lookY = 0;
  private lookP = 0;
  private vY = 0;
  private vP = 0;
  private tip = 0;
  private lean = 0;
  private bank = 0;
  private act: Act | null = null;
  private actT = 0;
  private time = Math.random() * 50;
  private blink = 2;
  private twitch = [1, 2];
  private tw = [0, 0];
  private tail = [0, 0, 0, 0, 0];
  private tailV = [0, 0, 0, 0, 0];
  private seat = 0;
  private rise = 0;
  private push = 0;
  private last = 0;
  private o = pose();
  private legL = 0.6;
  private idle = 0;
  constructor(private f: File) {
    this.root.name = 'wolf';
    this.root.matrixAutoUpdate = false;
    this.bones = f.bones;
    f.bones.forEach(([n, , b], i) => {
      this.id.set(n, i);
      this.bind.push(new THREE.Vector3(...b));
      this.p.push(new THREE.Vector3(...b));
      this.q.push(new THREE.Quaternion());
    });
    this.other = f.bones.map(([n], i) => this.id.get(n.replace(/^([FH])L_/, '$1R_').replace(/_L$/, '_R')) ?? i);
    for (const [fore, s] of [
      [true, 'L'],
      [true, 'R'],
      [false, 'L'],
      [false, 'R'],
    ] as const) {
      const i = this.id.get(fore ? `F${s}_scap` : `H${s}_thigh`)!,
        B = this.bind,
        k = fore ? i + 1 : i,
        l = [0, 1, 2].map((j) => B[k + j].distanceTo(B[k + j + 1]));
      this.legs.push({
        fore,
        left: s === 'L' ? 1 : -1,
        i,
        at: B[i + (fore ? 4 : 3)].clone(),
        plant: new THREE.Vector3(),
        from: new THREE.Vector3(),
        up: false,
        u: 0,
        lean: 0,
        paw: 0,
        held: true,
        l,
        up0: B[k + 2].clone().sub(B[k + 3]),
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
    const hang = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
      const o = new THREE.SkinnedMesh(g, m);
      o.name = name;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.7);
      o.receiveShadow = true;
      o.castShadow = false;
      frames.bind(o, this.sk);
      this.root.add(o);
      this.meshes.push(o);
      return o;
    };
    hang(f.geo.skin, f.skin, 'wolf_skin');
    hang(f.geo.fur, f.fur, 'wolf_fur');
    hang(f.geo.fur_far, f.fur, 'wolf_fur_far').visible = false;
    const sh = hang(f.geo.shade, SHADE, 'wolf_shade');
    sh.castShadow = true;
    sh.receiveShadow = false;
    this.ready = true;
    this.put(0, 0, 0);
  }
  /** Puts him somewhere at once, standing or resting as he is. */
  put(x: number, z: number, yaw = this.yaw, y?: number) {
    this.yaw = yaw;
    this.speed = this.spin = 0;
    this.air = null;
    this.position.set(x, y ?? this.ground(x, z, 1e9), z);
    this.tip = this.lean = 0;
    for (const l of this.legs) this.home(l, l.plant);
    for (const l of this.legs) {
      l.up = false;
      l.held = true;
      l.lean = l.paw = 0;
      l.from.copy(l.plant);
    }
    for (const k in this.mixF) this.mixF[k as Rest] = this.mixH[k as Rest] = k === this.rest ? 1 : 0;
    this.step(0);
  }
  /** Starts something he does once; a second one waits for nobody. */
  do(a: Act | null) {
    this.act = a;
    this.actT = 0;
  }
  get doing() {
    return this.act;
  }
  /** 0..1 through it */ get part() {
    return this.act ? this.actT / ACTS[this.act] : 0;
  }
  /** Nearest first: full hair, thin hair, none. With the camera inside him only his shadow is left. */
  detail(d: number, cam?: V) {
    this.meshes[0].visible = !cam || d > 1.5 || !this.holds(cam);
    this.meshes[1].visible = d < 11 && this.meshes[0].visible;
    this.meshes[2].visible = d >= 11 && d < 60;
    this.meshes[3].castShadow = d < 45;
    this.root.visible = d < 260;
  }
  /** Is this within a hand of his hair? */
  private holds(c: V) {
    const p = this.position,
      s = sin(this.yaw),
      k = cos(this.yaw),
      x = c.x - p.x,
      z = c.z - p.z,
      l = clamp(x * s + z * k, -0.5 * this.scale, 0.75 * this.scale);
    return hypot(x - s * l, c.y - p.y - 0.6 * this.scale, z - k * l) < 0.5 * this.scale;
  }
  /** he stands on all fours and can walk */ get up() {
    return this.mixF.stand > 0.6 && this.mixH.stand > 0.6;
  }
  /** Moves on his own feet: he turns only as fast as his pace allows, and leans into it. */
  go(dt: number, want: number, yaw: number) {
    const v = this.speed,
      e = turn(yaw - this.yaw),
      most = v < 0.4 ? 3 : clamp(11 / max(1, v), 1.5, 4.6),
      sharp =
        min(want, want * 0.12 + 1) * sm(0.45, 1.5, abs(e)) + want * (1 - sm(0.45, 1.5, abs(e))) /* he brakes, whips round and sets off again, no wide arc */,
      up = v < 3 ? 6 : 7.5;
    this.speed += clamp(sharp - v, -13 * dt, up * dt);
    if (want < 0.01 && this.speed < 0.05) this.speed = 0;
    this.push = near(this.push, clamp((this.speed - this.last) / max(dt, 1e-3), -9, 7), 8, dt);
    this.last = this.speed;
    this.spin = near(this.spin, clamp(e * 5, -most, most) * (want > 0.01 || abs(e) > 0.35 ? 1 : 0), 9, dt);
    this.yaw = turn(this.yaw + this.spin * dt);
    this.position.x += sin(this.yaw) * this.speed * dt;
    this.position.z += cos(this.yaw) * this.speed * dt;
  }
  /** Where a paw belongs under the body. */
  private home(l: Leg, out: V, ahead = 0, line = 1) {
    const y = this.yaw + this.spin * ahead * 0.6,
      s = sin(y),
      c = cos(y),
      x = l.at.x * line * this.scale,
      z = l.at.z * this.scale,
      d = this.speed * ahead,
      yy = this.yaw + this.spin * ahead * 0.5;
    out.set(this.position.x + x * c + z * s + sin(yy) * d, 0, this.position.z - x * s + z * c + cos(yy) * d);
    out.y = this.ground(out.x, out.z, this.position.y + 0.6);
    return out;
  }
  private feet(dt: number) {
    const v = this.speed,
      on = v > 0.06 || abs(this.spin) > 0.12,
      wt = (this.wt = near(this.wt, sm(1.75, 2.25, v), 9, dt)),
      wr = (this.wr = near(this.wr, sm(4.3, 5.2, v), 7, dt)),
      aim = v > 4.7 ? GAIT.run : v > 2 ? GAIT.trot : GAIT.walk,
      duty = mix(mix(GAIT.walk.duty, GAIT.trot.duty - 0.03 * sm(2, 5, v), wt), GAIT.run.duty - 0.05 * sm(6, 10, v), wr),
      hz = max(1.25, beat(v, wt, wr)),
      line = v < 0.3 ? 1 : mix(mix(GAIT.walk.line, GAIT.trot.line, wt), GAIT.run.line, wr),
      lift = mix(mix(GAIT.walk.lift, GAIT.trot.lift, wt), GAIT.run.lift, wr) * (0.55 + 0.45 * sm(0, 1, v)) * (1 - 0.3 * this.low);
    let away = false;
    for (const l of this.legs) {
      this.home(l, _a, 0, line);
      if (hypot(_a.x - l.plant.x, _a.z - l.plant.z) > 0.05 || l.up) away = true;
    }
    if (on || away) this.phase = wrap(this.phase + hz * dt);
    this.steps.length = 0;
    const T = 1 / hz;
    this.legs.forEach((l, i) => {
      let d = aim.at[i] - this.off[i];
      d -= Math.round(d);
      this.off[i] = wrap(this.off[i] + d * (1 - exp(-5 * dt)));
      const q = wrap(this.phase - this.off[i]);
      let du = duty;
      if (this.limp && l.fore && l.left > 0) du = mix(duty, 0.22, this.limp);
      if (q < du) {
        if (l.up) {
          l.up = false;
          l.held = false;
          l.plant.copy(l.from);
          this.steps.push({ x: l.plant.x, y: l.plant.y, z: l.plant.z, fore: l.fore });
        }
        const k = q / du;
        l.lean = near(l.lean, (l.fore ? 0.55 : 0.5) * sm(0.62, 1, k) * sm(0.2, 1.2, v), 25, dt);
        l.paw = near(l.paw, 0, 25, dt);
        l.u = 0;
      } else {
        const u = (q - du) / (1 - du);
        if (!l.up) {
          this.home(l, _a, 0, line);
          if (!on && hypot(_a.x - l.plant.x, _a.z - l.plant.z) < 0.03) {
            l.held = true;
            return;
          }
          if (u > 0.5) return;
          /* too late for this one */ l.up = true;
          l.from.copy(l.plant);
        }
        /* l.plant keeps the place it left; l.from runs ahead to where it will land */ const left = (1 - u) * (1 - du) * T;
        this.home(l, l.from, left + du * T * 0.5 * (l.fore ? 1 : 0.92), line);
        l.u = u;
        const f = sin(PI * u);
        l.lean = near(
          l.lean,
          l.fore ? mix(1.15, 1.5, wr) * sin(PI * min(1, u * 1.15)) * (0.45 + 0.55 * sm(0.4, 2, v)) - 0.25 * sm(0.75, 1, u) : 0.55 * f - 0.18 * sm(0.7, 1, u),
          30,
          dt,
        );
        l.paw = near(l.paw, (l.fore ? 1.0 : 0.8) * sin(PI * min(1, u * 1.3)) - 0.25 * sm(0.7, 1, u), 30, dt);
      }
    });
    this.lift = lift;
  }
  private lift = 0.08;
  /** The paw now, in the world. */
  private paw(l: Leg, out: V) {
    if (!l.up) return out.copy(l.plant);
    const u = l.u,
      e = u * u * (3 - 2 * u),
      k = mix(e, u, 0.25);
    out.lerpVectors(l.plant, l.from, k);
    out.y += this.lift * (l.fore ? 1 : 0.85) * sin(PI * Math.pow(u, 0.8)) * this.scale;
    return out;
  }
  /** Everything that moves by itself; call once in each step, after he has been moved. */
  step(dt: number) {
    this.time += dt;
    const t = this.time,
      v = this.speed,
      o = this.o;
    if (this.air === null) this.feet(dt);
    // from one rest to another: fore and hind parts change one after the other, as a dog lies down
    for (const k in this.mixF) {
      const on = k === this.rest ? 1 : 0,
        was = this.mixF[k as Rest],
        fast = this.rest === 'stand' ? 2.7 : 1.7,
        down = this.rest === 'lie' || this.rest === 'sleep',
        a = down ? 1.35 : 1,
        b = down ? 0.8 : 1.15;
      this.mixF[k as Rest] = clamp(was + Math.sign(on - was) * fast * a * dt, 0, 1);
      const h = this.mixH[k as Rest];
      this.mixH[k as Rest] = clamp(h + Math.sign(on - h) * fast * b * dt, 0, 1);
    }
    const F = this.part4(this.mixF),
      H = this.part4(this.mixH),
      whole = (k: Ch) => F.reduce((a, [r, w]) => a + STILL[r].p[k] * w, 0),
      hind = (k: Ch) => H.reduce((a, [r, w]) => a + STILL[r].p[k] * w, 0);
    for (const k of CH) o[k] = k === 'tail' || k === 'curl' || k === 'z' ? hind(k) : whole(k);
    const st = F.find(([r]) => r === 'stand')?.[1] ?? 0,
      stH = H.find(([r]) => r === 'stand')?.[1] ?? 0;
    this.seat = 1 - stH;
    // hips and chest have a height each; the trunk tips between them
    {
      const dy = hind('y'),
        chestZ = 0.42;
      const front = F.reduce((a, [r, w]) => a + (STILL[r].p.y - sin(STILL[r].p.pitch) * chestZ) * w, 0);
      o.y = dy;
      o.pitch = Math.asin(clamp((dy - front) / chestZ, -0.95, 0.95));
    }
    const wk = (1 - this.wt) * (1 - this.wr) * sm(0, 0.7, v),
      tr = this.wt * (1 - this.wr),
      ru = this.wr,
      P = this.phase,
      S = (k: number, a = 0) => sin((P * k + a) * TAU);
    // walk: head on a level with the back, nodding a little; hips and shoulders turn against each other
    o.y += wk * (0.009 * S(2, 0.1) - 0.012) + tr * (0.017 * S(2, 0.42) - 0.02) + ru * (0.03 * S(1, 0.62) - 0.035) - 0.17 * this.low * st;
    o.yaw += wk * 0.05 * S(1, 0.2) + tr * 0.02 * S(1);
    o.roll += wk * 0.035 * S(1, 0.02) + tr * 0.015 * S(1);
    o.bend += -wk * 0.06 * S(1, 0.2) - tr * 0.025 * S(1);
    const down = max(wk * 0.8, tr * 0.72, ru);
    o.neck1 += down * mix(0.42, 0.52, ru) + wk * 0.035 * S(2, 0.3);
    o.neck2 += down * 0.12 + wk * 0.02 * S(2, 0.35);
    o.head += -down * mix(0.38, 0.42, ru) - wk * 0.03 * S(2, 0.32) + tr * 0.015 * S(2);
    // gallop: the back opens and closes like a spring
    if (ru > 0.01) {
      const g = S(1, 0.66),
        k = ru * (0.75 + 0.25 * sm(5, 9, v));
      o.pitch += k * 0.1 * S(1, 0.9);
      o.loin += k * (0.17 * g + 0.05);
      o.back += k * (0.13 * g + 0.03);
      o.chest += k * -0.05 * g;
      o.neck1 += -k * (0.1 * S(1, 0.9) + 0.16 * g);
      o.head += k * 0.08 * g;
      o.earB += k * 0.7;
    }
    o.earB += tr * 0.25;
    o.tail += (down * 0.38 + ru * 0.25) * st + 0.55 * this.alert * stH * (1 - this.meek) - 0.35 * this.meek * stH;
    o.curl += ru * 0.05 + 0.03 * tr * S(2) - 0.22 * this.meek * stH;
    o.earB += 0.9 * this.meek - 0.25 * this.alert;
    o.neck1 -= this.alert * (1 - down) * (1 - this.low) * 0.16 * st;
    o.neck1 += this.low * 0.55 * st;
    o.head -= this.low * 0.42 * st;
    o.head += this.alert * 0.06;
    // breath: calm at rest, fast with an open mouth after running
    this.breath = clamp(this.breath + dt * (v > 5 ? 0.05 : v > 2.5 ? 0.008 : -0.03), 0, 1);
    const bh = 0.32 + 2.6 * sm(0.15, 0.6, this.breath);
    this.rise = wrap(this.rise + bh * dt);
    const br = sin(this.rise * TAU);
    o.y += 0.0025 * br;
    o.back += 0.006 * br * (1 + this.breath);
    o.pant = sm(0.3, 0.55, this.breath) * (1 - this.alert * 0.8);
    o.jaw += o.pant * (0.36 + 0.05 * br);
    // standing still he shifts his weight; ears flick; eyes blink
    this.idle = near(this.idle, v < 0.05 && this.rest === 'stand' ? 1 : 0, 2, dt);
    const sway = sin(t * 0.43) * 0.6 + sin(t * 0.21 + 1) * 0.4;
    o.roll += this.idle * 0.014 * sway;
    o.y -= this.idle * 0.006 * abs(sway);
    this.sideways = this.idle * 0.014 * sway;
    this.blink -= dt;
    if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 4.5;
    if (this.blink < 0) o.lid = max(o.lid, sin((-this.blink / 0.16) * PI));
    for (const i of [0, 1]) {
      if ((this.twitch[i] -= dt) < 0) this.twitch[i] = 1.5 + Math.random() * 6;
      this.tw[i] = this.twitch[i] < 0.22 ? sin((this.twitch[i] / 0.22) * TAU) * 0.35 : 0;
    }
    if (this.act) {
      this.actT += dt;
      if (this.actT >= ACTS[this.act]) this.act = null;
      else this.perform(o, this.act, this.actT, st);
    }
    o.neck1 += 0.08 * this.press;
    o.head -= 0.05 * this.press;
    if (this.air !== null) this.fly(o, this.air);
    this.gaze(dt, o);
    this.settle(dt, o);
    this.wagging(dt, o);
    this.toFood(o);
    this.build(o, F, H);
    this.root.matrix.compose(this.position, _q.setFromAxisAngle(Y, this.yaw), _s.setScalar(this.scale));
    this.root.updateMatrixWorld(true);
    this.dirty = true;
  }
  private sideways = 0;
  private part4(m: Record<Rest, number>) {
    let s = 0;
    const l: [Rest, number][] = [];
    for (const k in m) {
      const w = sm(0, 1, m[k as Rest]);
      if (w > 0) {
        l.push([k as Rest, w]);
        s += w;
      }
    }
    for (const q of l) q[1] /= s;
    return l;
  }
  private perform(o: Pose, a: Act, t: number, st: number) {
    const T = ACTS[a],
      w = sm(0, 0.35, t) * (1 - sm(T - 0.4, T, t)),
      S = (hz: number) => sin(t * hz * TAU);
    this.free = 1;
    if (a === 'howl') {
      const k = sm(0, 0.8, t) * (1 - sm(T - 0.9, T, t));
      o.neck1 -= k * 0.5;
      o.neck2 -= k * 0.45;
      o.head -= k * (0.35 + 0.03 * S(0.6));
      o.jaw += 0.3 * sm(0.7, 1.1, t) * (1 - sm(T - 1.1, T - 0.6, t));
      o.earB += k * 0.8;
      o.lid = max(o.lid, k * 0.75);
      o.chest -= 0.06 * k;
      this.free = 1 - k;
    } else if (a === 'shake') {
      const e = sm(0, 0.18, t) * (1 - sm(T - 0.35, T, t));
      o.roll += e * 0.13 * S(5.5);
      o.tilt += e * 0.5 * sin((t * 5.5 - 0.12) * TAU);
      o.bend += e * 0.08 * S(5.5);
      o.wag += e * 0.6 * sin((t * 5.5 + 0.2) * TAU);
      o.earO += e * 0.6 * S(5.5);
      o.neck1 += e * 0.3;
      o.lid = max(o.lid, e);
      this.free = 1 - e;
    } else if (a === 'sniff') {
      o.neck1 += w * 1.12 * (st || 0.4);
      o.neck2 += w * 0.5 * (st || 0.4);
      o.head += w * (-0.5 + 0.06 * S(1.3)) * (st || 0.4);
      o.chest += w * 0.22 * st;
      o.pitch += w * 0.14 * st;
      o.y -= 0.035 * w * st;
      o.look += w * 0.35 * S(0.55);
      o.y -= 0.01 * w;
      this.free = 1 - w;
    } else if (a === 'growl') {
      o.neck1 += w * 0.42 * st;
      o.head -= w * 0.3 * st;
      o.snarl += w;
      o.jaw += w * (0.1 + 0.015 * S(17));
      o.earB += w * 0.75;
      o.tail += w * 0.35;
    } else if (a === 'bark') {
      const k = sin((t / T) * PI);
      o.jaw += 0.5 * sm(0.3, 0.9, k);
      o.neck1 -= 0.14 * k;
      o.head -= 0.12 * k;
      o.y += 0.012 * k;
    } else if (a === 'bite') {
      const k = sm(0, 0.16, t) * (1 - sm(0.3, T, t));
      o.neck1 += 0.35 * k;
      o.head -= 0.25 * k;
      o.z += 0.08 * k * st;
      o.jaw += 0.75 * sm(0, 0.12, t) * (1 - sm(0.2, 0.27, t));
      o.snarl += k;
      o.earB += k * 0.9;
    } else if (a === 'tug') {
      const k = w;
      o.y -= 0.07 * k;
      o.pitch += 0.1 * k;
      o.neck1 += (0.95 + 0.06 * S(3)) * k;
      o.neck2 += 0.35 * k;
      o.head -= 0.35 * k;
      o.look += 0.42 * k * S(2.6);
      o.tilt += 0.2 * k * S(2.6);
      o.jaw += 0.14 * k;
      o.snarl += k;
      o.earB += 0.9 * k;
      o.tail += 0.3 * k;
      o.z -= 0.05 * k * abs(S(1.3));
      this.free = 1 - k;
    } else if (a === 'yelp') {
      const k = sin((t / T) * PI);
      o.y -= 0.05 * k;
      o.neck1 += 0.3 * k;
      o.tilt += 0.35 * k;
      o.jaw += 0.4 * k;
      o.earB += k;
      o.lid = max(o.lid, k);
    } else if (a === 'stretch') {
      o.pitch += 0.34 * w * st;
      o.loin -= 0.12 * w;
      o.back -= 0.12 * w;
      o.neck1 -= 0.55 * w;
      o.head -= 0.1 * w;
      o.tail += 0.5 * w;
      o.jaw += 0.55 * sm(0.9, 1.5, t) * (1 - sm(1.9, 2.4, t));
      o.lid = max(o.lid, sm(0.9, 1.5, t) * (1 - sm(1.9, 2.4, t)));
      this.bow = w * st;
    } else if (a === 'yawn') {
      o.jaw += 0.8 * w;
      o.head -= 0.35 * w;
      o.lid = max(o.lid, w);
      o.earB += 0.6 * w;
    } else if (a === 'hit') {
      /* the shoulder gives way, he goes down on it and is up again */ const k = sm(0, 0.16, t) * (1 - sm(0.45, T, t));
      o.y -= 0.13 * k;
      o.pitch += 0.3 * k;
      o.roll += 0.34 * k;
      o.bend += 0.22 * k;
      o.neck1 += 0.5 * k;
      o.tilt += 0.5 * k;
      o.jaw += 0.55 * sm(0, 0.12, t) * (1 - sm(0.3, 0.7, t));
      o.earB += k;
      o.lid = max(o.lid, k);
      this.free = 1 - k;
    } else if (a === 'eat') {
      const take = TAKES * T,
        chew = sm(take + 0.25, take + 0.45, t) * (1 - sm(T - 0.55, T - 0.35, t));
      this.stretch = sm(0.05, 0.55, t) * (1 - sm(take + 0.12, take + 0.6, t));
      this.short = 0.055 * (1 - sm(0.75, take - 0.12, t)) + 0.012 * S(2.6) * (1 - sm(0.5, 0.8, t));
      o.jaw += 0.42 * sm(0.75, take - 0.12, t) * (1 - sm(take - 0.08, take, t)) + 0.2 * chew * abs(S(1.1));
      o.snarl += 0.5 * sm(0.8, take, t) * (1 - sm(take, take + 0.2, t));
      o.tilt += 0.1 * chew * S(1.1);
      o.earB += 0.35 * this.stretch;
      o.lid = max(o.lid, 0.45 * chew);
      this.free = 1 - max(this.stretch, 0.8 * chew);
    }
  }
  /** 0..1 how far he reaches for his food, and how many metres he stays short of it */ private stretch = 0;
  private short = 0;
  private teeth(out: V) {
    const i = this.id.get('head')!;
    return out.copy(TEETH).applyQuaternion(this.q[i]).add(this.p[i]);
  }
  /** Between his front teeth, in the world. */
  mouth(out: V) {
    return this.teeth(out).multiplyScalar(this.scale).applyAxisAngle(Y, this.yaw).add(this.position);
  }
  /** Neck, and a little of the whole body, bring his teeth to the food; the head stays nearly level. */
  private toFood(o: Pose) {
    const w = this.stretch,
      f = this.food;
    this.stretch = 0;
    if (!f || w <= 0) return;
    this.trunk(o);
    const from = this.teeth(new THREE.Vector3()),
      to = f.clone().sub(this.position).applyAxisAngle(Y, -this.yaw).divideScalar(this.scale);
    to.z -= this.short;
    to.lerpVectors(from, to, w);
    const level = mix(o.pitch + o.neck1 + o.neck2 + o.head, tips(f.y - this.position.y), w),
      K = ['neck1', 'neck2', 'look', 'z', 'pitch'] as const,
      EASY = [1, 0.8, 1, 0.03, 0.12],
      at = new THREE.Vector3(),
      miss = new THREE.Vector3(),
      J = K.map(() => new THREE.Vector3()),
      put = () => {
        o.head = level - o.pitch - o.neck1 - o.neck2;
        this.trunk(o);
        return this.teeth(at);
      };
    for (let n = 0; n < 7; n++) {
      miss.copy(to).sub(put());
      if (miss.lengthSq() < 4e-6) break;
      const was = at.clone();
      K.forEach((k, i) => {
        o[k] += 0.01;
        J[i].copy(put()).sub(was).divideScalar(0.01);
        o[k] -= 0.01;
      });
      _m.identity();
      const e = _m.elements;
      for (let a = 0; a < 3; a++)
        for (let b = 0; b < 3; b++) e[b * 4 + a] = J.reduce((q, j, i) => q + EASY[i] * j.getComponent(a) * j.getComponent(b), a === b ? 1e-3 : 0);
      miss.applyMatrix4(_m.invert());
      K.forEach((k, i) => (o[k] += clamp(EASY[i] * J[i].dot(miss), -0.5, 0.5)));
      o.neck1 = clamp(o.neck1, -1.05, 1.35);
      o.neck2 = clamp(o.neck2, -0.75, 0.9);
      o.z = clamp(o.z, -0.12, 0.14);
      o.pitch = clamp(o.pitch, -0.3, 0.2);
    }
    put();
  }
  /** how far the head is free to look about */ private free = 1;
  private bow = 0;
  /** The leap: gathered, stretched out with the paws ahead, then reaching for the ground. */
  private fly(o: Pose, u: number) {
    const k = sin(PI * u);
    o.pitch += mix(-0.42, 0.1, sm(0.1, 0.95, u));
    o.loin += -0.14 * k + 0.12 * sm(0.75, 1, u);
    o.back += -0.1 * k;
    o.neck1 += 0.3;
    o.head -= 0.25;
    o.earB += 0.8;
    o.jaw += 0.5 * sm(0.35, 0.7, u);
    o.snarl += sm(0.3, 0.7, u);
    o.tail += 0.5;
  }
  private gaze(dt: number, o: Pose) {
    let y = 0,
      p = 0;
    if (this.eye) {
      const dx = this.eye.x - this.position.x,
        dz = this.eye.z - this.position.z,
        a = turn(atan2(dx, dz) - this.yaw);
      if (abs(a) < 2.5) {
        y = clamp(a, -1.45, 1.45);
        const head = this.p[this.id.get('head')!].y * this.scale + this.position.y;
        p = clamp(atan2(head - this.eye.y, max(0.5, hypot(dx, dz) - 0.4)), -0.7, 0.75);
      }
    }
    y *= this.free;
    p *= this.free;
    if (this.act !== 'tug') this.free = 1;
    // quick, but the head has weight: a spring just short of swinging over
    const K = 70,
      D = 14;
    if (dt > 0) {
      const n = max(1, Math.ceil(dt / 0.012)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        this.vY += (K * (y - this.lookY) - D * this.vY) * h;
        this.lookY += this.vY * h;
        this.vP += (K * (p - this.lookP) - D * this.vP) * h;
        this.lookP += this.vP * h;
      }
    } else {
      this.lookY = y;
      this.lookP = p;
      this.vY = this.vP = 0;
    }
    o.look += this.lookY;
    o.head += this.lookP * 0.6;
    o.neck2 += this.lookP * 0.3;
    if (abs(this.lookY) > 0.9) o.tilt += 0.06 * Math.sign(this.lookY);
  }
  /** Height, slope and leaning of the body from the ground under his paws. */
  private settle(dt: number, o: Pose) {
    if (this.air === null) {
      const s = sin(this.yaw) * 0.32 * this.scale,
        c = cos(this.yaw) * 0.32 * this.scale,
        { x, y, z } = this.position,
        a = this.ground(x + s, z + c, y + 0.6),
        b = this.ground(x - s, z - c, y + 0.6),
        h = (a + b) / 2,
        sl = atan2(b - a, 0.64 * this.scale);
      this.position.y = dt ? near(y, h, abs(h - y) > 0.5 ? 40 : 13, dt) : h;
      this.tip = dt ? near(this.tip, sl, 8, dt) : sl;
    }
    this.bank = near(this.bank, clamp(-this.spin * this.speed * 0.045, -0.3, 0.3), 7, dt);
    o.roll += this.bank;
    o.bend += clamp(this.spin * 0.12, -0.3, 0.3);
    o.look += clamp(this.spin * 0.16, -0.4, 0.4) * this.free;
    o.pitch += this.tip * (1 - 0.4 * this.seat) - this.push * 0.012;
    /* the hips stand behind the middle */ o.y += Math.tan(this.tip) * 0.18 - 0.06 * abs(this.tip);
    o.yaw -= clamp(this.spin * 0.05, -0.12, 0.12);
  }
  /** The tail follows the hips late, joint after joint. */
  private wagging(dt: number, o: Pose) {
    const w = this.glad * (0.42 + 0.2 * this.seat) * sin(this.time * TAU * 2.4) + o.wag + 0.05 * sin(this.time * 0.9);
    let pull = -this.spin * 0.14 + w;
    if (dt > 0) {
      const n = max(1, Math.ceil(dt / 0.012)),
        h = dt / n;
      for (let q = 0; q < n; q++) {
        let lead = pull;
        for (let i = 0; i < 5; i++) {
          this.tailV[i] += ((lead - this.tail[i]) * 130 - this.tailV[i] * 13) * h;
          this.tail[i] += this.tailV[i] * h;
          lead = this.tail[i];
        }
      }
    }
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
  private trunk(o: Pose) {
    _d.set(this.sideways, o.y, o.z);
    const b = o.bend / 3,
      L = o.look;
    this.set('hips', null, o.pitch, o.yaw, o.roll, _d);
    this.set('spine1', 'hips', o.loin * 0.5, b, 0);
    this.set('spine2', 'spine1', o.loin * 0.5 + o.back * 0.5, b, -o.roll * 0.15);
    this.set('chest', 'spine2', o.back * 0.5 + o.chest, b - o.yaw, -o.roll * 0.25);
    this.set('neck1', 'chest', o.neck1, L * 0.24, -o.roll * 0.3);
    this.set('neck2', 'neck1', o.neck2, L * 0.3, 0);
    this.set('head', 'neck2', o.head, L * 0.46, o.tilt);
  }
  /** Joints from a pose, in his own space: trunk, neck and head, tail, then each leg reaches for its paw. */
  private build(o: Pose, F: [Rest, number][], H: [Rest, number][]) {
    this.trunk(o);
    this.set('jaw', 'head', -0.55 + o.jaw, 0, 0);
    this.set('tongue1', 'jaw', 0.1 - 0.05 * o.pant, 0, 0);
    this.set('tongue2', 'tongue1', 0.12 + 0.35 * o.pant, 0, 0);
    this.set('muzzle', 'head', -0.05 * o.snarl, 0, 0);
    for (const [s, k, i] of [
      ['L', 1, 0],
      ['R', -1, 1],
    ] as const) {
      this.set(`ear_${s}`, 'head', -0.35 * o.earB, k * (0.75 * o.earB) + this.tw[i], -k * (0.3 * o.earB) + this.tw[i] * 0.5 + o.earO * 0.6);
      this.set(`lid_${s}`, 'head', 0.62 * o.lid + 0.16 * o.snarl, 0, 0);
    }
    for (let i = 0; i < 5; i++)
      this.set(
        `tail${i + 1}`,
        i ? `tail${i}` : 'hips',
        i ? o.curl : o.tail - o.pitch * 0.6 * this.seat,
        i ? this.tail[i] - this.tail[i - 1] * 0.4 : this.tail[0],
        0,
      );
    const inv = _q2.setFromAxisAngle(Y, -this.yaw).clone();
    this.legs.forEach((l) => {
      const M = l.fore ? F : H,
        w = M.find(([r]) => r === 'stand')?.[1] ?? 0;
      let lean = l.lean,
        paw = l.paw;
      const T = _w;
      if (this.air !== null) {
        const u = this.air,
          r = sm(0.05, 0.5, u) * (1 - 0.35 * sm(0.75, 1, u));
        T.copy(l.at);
        T.y += l.fore ? 0.16 * r * (1 - sm(0.6, 1, u)) + 0.02 : 0.1 * sin(PI * u) + 0.05 * u;
        T.z += l.fore ? 0.3 * r : mix(-0.38, 0.16, sm(0.25, 1, u));
        lean = l.fore ? 1.1 * (1 - sm(0.1, 0.55, u)) - 0.1 : mix(0.75, 0, sm(0.3, 0.9, u));
        paw = l.fore ? 0.4 * (1 - u) : 0.7 * (1 - u);
      } else {
        this.paw(l, T).sub(this.position).applyQuaternion(inv).divideScalar(this.scale);
        T.y += l.at.y;
        if (w < 1) {
          const c = _c.set(0, 0, 0);
          let ln = 0,
            pw = 0,
            s = 0;
          for (const [r, k] of M) {
            if (r === 'stand') continue;
            const q = STILL[r][l.fore ? 'f' : 'h'];
            c.x += (l.at.x + l.left * q[4]) * k;
            c.y += (l.at.y + q[1]) * k;
            c.z += (l.at.z + q[0]) * k;
            ln += q[2] * k;
            pw += q[3] * k;
            s += k;
          }
          c.divideScalar(s);
          if (this.rest !== 'stand' && w < 0.35) {
            l.up = false;
            this.home(l, l.plant);
          }
          const arc = sin(PI * w) * 0.05;
          T.lerp(c, 1 - w);
          T.y += arc;
          lean = lean * w + ln;
          paw = paw * w + pw;
        }
        if (this.limp > 0 && l.fore && l.left > 0) {
          const k = this.limp * (0.55 + 0.45 * sin(PI * l.u));
          T.y += 0.07 * k;
          lean += 0.5 * k;
          paw += 0.4 * k;
        }
      }
      if (this.bow > 0 && l.fore) T.z += 0.14 * this.bow;
      this.reach(l, T, lean, paw);
    });
    this.bow = 0;
  }
  private reach(l: Leg, T: V, lean: number, paw: number) {
    const B = this.bind,
      P = this.p,
      Q = this.q,
      i = l.i,
      k = l.fore ? i + 1 : i,
      body = this.q[this.id.get(l.fore ? 'chest' : 'hips')!],
      host = this.id.get(l.fore ? 'chest' : 'hips')!;
    if (l.fore) {
      P[i].copy(B[i]).sub(B[host]).applyQuaternion(body).add(P[host]);
      const fwd = T.z - P[i].z - (B[k + 3].z - B[i].z),
        a = clamp(-fwd * 0.75, -0.38, 0.38) - (lean > 0.9 && this.seat > 0.5 ? 0.25 : 0);
      Q[i].setFromAxisAngle(X, a).premultiply(body);
      P[k].copy(B[k]).sub(B[i]).applyQuaternion(Q[i]).add(P[i]);
    } else P[k].copy(B[k]).sub(B[host]).applyQuaternion(body).add(P[host]);
    // the bone above the paw leans; a hind leg that is pressed together sinks at the hock by itself
    const D0 = B[k].distanceTo(B[k + 3]),
      D = P[k].distanceTo(T);
    if (!l.fore) lean -= clamp((D0 - D) * 2.1, -0.15, 0.7) * (1 - this.seat);
    else lean += clamp((D0 - D) * 0.6, 0, 0.35) * (1 - this.seat);
    const up = _a.copy(l.up0).applyAxisAngle(X, lean),
      knee = _b.copy(T).add(up),
      far = l.l[0] + l.l[1],
      d = knee.distanceTo(P[k]);
    if (d > far * 0.998) {
      const s = _c
        .copy(P[k])
        .sub(knee)
        .multiplyScalar(1 - (far * 0.998) / d);
      knee.add(s);
      T.add(s);
    }
    const dn = _c.copy(knee).sub(P[k]),
      L = max(dn.length(), abs(l.l[0] - l.l[1]) * 1.02 + 1e-4);
    dn.normalize();
    const ca = clamp((l.l[0] ** 2 + L * L - l.l[1] ** 2) / (2 * l.l[0] * L), -1, 1),
      sa = Math.sqrt(1 - ca * ca),
      pole = _d.set(l.left * 0.12, 0, l.fore ? -1 : 1);
    pole.addScaledVector(dn, -pole.dot(dn)).normalize();
    P[k + 1]
      .copy(P[k])
      .addScaledVector(dn, l.l[0] * ca)
      .addScaledVector(pole, l.l[0] * sa);
    if (l.fore && P[k + 1].y < 0.035) P[k + 1].y = 0.035;
    P[k + 2].copy(knee);
    P[k + 3].copy(T);
    for (let j = 0; j < 3; j++) {
      const r = _a
          .copy(B[k + j + 1])
          .sub(B[k + j])
          .normalize()
          .applyQuaternion(body),
        to = _b
          .copy(P[k + j + 1])
          .sub(P[k + j])
          .normalize();
      Q[k + j].setFromUnitVectors(r, to).multiply(body);
    }
    Q[k + 3].setFromAxisAngle(X, paw + (this.air === null && !l.up ? this.tip : 0));
  }
  private write() {
    const M = this.sk.boneMatrices!;
    for (let i = 0; i < this.p.length; i++) {
      _m.compose(this.p[i], this.q[i], _a.set(1, 1, 1));
      _r.makeTranslation(-this.bind[i].x, -this.bind[i].y, -this.bind[i].z);
      _m.multiply(_r).toArray(M, i * 16);
    }
  }
  /** Where a palm lies on his coat, 0 at the nape .. 1 at the withers, on his left (1) or right (-1): hair ends stand up between the fingers. `n`: the way out of his skin. */
  coat(u: number, side: number, out: V, n: V) {
    const g = this.f.geo.skin,
      l = nape(g),
      k = clamp(u, 0, 1) * (l.length - 1),
      i = min(l.length - 2, Math.floor(k)),
      P = g.getAttribute('position'),
      N = g.getAttribute('normal'),
      J = g.getAttribute('skinIndex'),
      W = g.getAttribute('skinWeight');
    out.set(0, 0, 0);
    n.set(0, 0, 0);
    for (const [q, w] of [
      [i, 1 - k + i],
      [i + 1, k - i],
    ]) {
      const v = l[q];
      for (let c = 0; c < 4; c++) {
        const e = w * W.getComponent(v, c),
          j = side < 0 ? this.other[J.getComponent(v, c)] : J.getComponent(v, c);
        if (!e) continue;
        /* he is the same on both sides, but his neck may be turned: the corner of the left is laid over to the right before it is moved */ _a.set(
          P.getX(v) * side,
          P.getY(v),
          P.getZ(v),
        )
          .sub(this.bind[j])
          .applyQuaternion(this.q[j])
          .add(this.p[j]);
        _b.set(N.getX(v) * side, N.getY(v), N.getZ(v)).applyQuaternion(this.q[j]);
        out.addScaledVector(_a.addScaledVector(_b, THICK[q]), e);
        n.addScaledVector(_b, e);
      }
    }
    n.normalize().applyAxisAngle(Y, this.yaw);
    return out.multiplyScalar(this.scale).applyAxisAngle(Y, this.yaw).add(this.position);
  }
  /** Place of a joint in the world, for hands that stroke him, for sounds and for what he holds. */
  joint(n: string, out: V) {
    return out.copy(this.p[this.id.get(n)!]).multiplyScalar(this.scale).applyAxisAngle(Y, this.yaw).add(this.position);
  }
  remove() {
    this.root.removeFromParent();
    this.sk.dispose();
  }
}
