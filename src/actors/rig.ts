import * as THREE from 'three';
import { SHADE } from '../core/shade';
import { Jolt } from './jolt';
import { HEM, LONG } from './winter';
import { drape, unskirted, WAIST, waist, worn, type Limb } from './skirt';
import { plain, shape } from './laid';
import { forge } from '../core/forge';
import { frames, plainBones } from './frames';
import { Braid, isBraid } from './braid';
import { Hang, hipsOf } from './hang';
import { throng, type Far } from './throng';
import type { Steps } from './steps';
import { Lead } from './lead';
import { Vital, type Mien } from './alive';
import { jumper } from './knit';
import type { Lease } from './keeper';
import type { Limits } from './limits';
import { live, mould } from './face';
import { fringes, pass } from './jan';
import { type Dye, type Part, hemOf } from './look/shade';
export * from './look/shade';
import { sameSkin, joinShade, solid, crowds, crowdGeo, cutOf, bodyOf, woolen } from './look/build';
export * from './look/build';
import { aj } from '../ajian/aj';
import { type Clip, type Cloth, type MeshDef, type CharDef, FPS, HIPS, SETTLE, type Library } from './look/library';
import { LIFTED, LOADS, PICKS } from './look/loads';
import { reaching } from './look/reach';
import { Ease, Glide } from './look/glide';
export * from './look/library';

const _v = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _s = new THREE.Vector3();

const LEAPS = new Set(['jump_start', 'fall']);
/** between lying or sitting and standing his longer legs lift him only as far as they are straight */ const LIFTS = new Set(['getup_front', ...SETTLE, ...LOADS, ...PICKS]);
/** here the hips lie on a seat or on the ground, however long the legs are */ const SEATED = /^(sit_|ride|drive)/;
interface Over {
  c: Clip;
  t: number;
  w: number;
  out: boolean;
  fin: number;
  fout: number;
  loop: boolean;
  rate: number;
  upper: boolean;
  hold: boolean;
  /** s it takes over in, whole, with the speed every joint has; 0: it is mixed in */ soft: number;
  /** it is there or gone at once, and `Ease` hands over */ now: boolean;
  end: number;
  /** the whole of it so far ahead of him, metres */ z: number;
  done: (() => void) | null;
}
/** What moves a body that falls by its own weight; false once he stands again. */
export interface Limp {
  step(dt: number): boolean;
  end(): void;
}
export interface PlayOpts {
  /** For somebody who fights (`fights`): s in which it takes over, whole and with the speed every joint has, instead of being mixed in; the same at its end. */ soft?: number;
  loop?: boolean;
  speed?: number;
  upper?: boolean;
  fade?: number;
  fadeOut?: number;
  from?: number;
  to?: number;
  hold?: boolean;
  /** his body this far ahead of where he is, metres: he stands before the seat he sits on */ z?: number;
}
const SHOULDERS = ['L_Clavicle', 'R_Clavicle', 'L_UpperArm', 'R_UpperArm'] as const,
  DEEP = 1;
const K = [
  'Pelvis',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'L_Clavicle',
  'R_Clavicle',
  'L_UpperArm',
  'L_Forearm',
  'L_Hand',
  'R_UpperArm',
  'R_Forearm',
  'R_Hand',
  'L_Thigh',
  'L_Calf',
  'L_Foot',
  'L_Toe0',
  'R_Thigh',
  'R_Calf',
  'R_Foot',
  'R_Toe0',
] as const;
export type KeyBone = (typeof K)[number];
const qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qc = new THREE.Quaternion(),
  va = new THREE.Vector3(),
  vb = new THREE.Vector3(),
  vc = new THREE.Vector3(),
  vd = new THREE.Vector3(),
  ve = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);
const sA = new THREE.Vector3(),
  sB = new THREE.Vector3(),
  sC = new THREE.Vector3(),
  sD = new THREE.Vector3(),
  sP = new THREE.Vector3(),
  sN = new THREE.Vector3(),
  sM = new THREE.Vector3(),
  sT = [new THREE.Vector3(), new THREE.Vector3()];
/** Back swing until 0.35, through the ball at about 0.55, then home. */
const swing = (t: number, back: number, front: number) =>
  t < 0.35 ? back * smooth(t / 0.35) : t < 0.65 ? back + (front - back) * smooth((t - 0.35) / 0.3) : front * (1 - smooth((t - 0.65) / 0.35));
const smooth = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

/** Where a palm should be: point, finger direction and palm normal in model space. `miss` is how far off it ended. */
export interface Palm {
  p: THREE.Vector3;
  f: THREE.Vector3;
  n: THREE.Vector3;
  w: number;
  dir: number;
  grip: number;
  /** the first finger by itself: beside the trigger */ index?: number;
  miss: number;
  /** how far a target is cut back while the body still turns to it */ held: number;
  /** where the elbow points, when it must not find its own way */ elbow?: THREE.Vector3;
  /** 0..1 chest, shoulder and elbow go with the hand: look/reach.ts */ body?: number;
  /** What it holds, null: nothing. Set, the hand finds its own soft way from one to the next and `w` is not asked: look/glide.ts */ on?: string | null;
  /** how the hand itself is turned, instead of `f` and `n`, and how much fingers and elbow go along if not `w` */ turn?: THREE.Quaternion;
  hold?: number;
}
const REST = [new THREE.Vector3(0.62, -0.25, -0.74), new THREE.Vector3(-0.62, -0.25, -0.74), new THREE.Vector3(0.4, -0.75, -0.5)];
/** where his wrists lie, metres from the raised knee: to his left, up, ahead */ const LAP = [
  ['L', -0.02, 0.085, 0.09],
  ['R', -0.13, 0.06, 0.01],
] as const;
/** The elbow is a hinge about this axis of the upper arm. */
export const HINGE = new THREE.Vector3(0, 0, -1);
const /** how much of the turn of a hand lies in the forearm; how far a hand turns outwards, radians */ WRING = 0.5,
  /** and how much the upper arm rolls: all of it would pull the sleeve out of the armhole */ ROLL = 0.4,
  TURN = 1.9;
const palm = (): Palm => ({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0, -1, 0), w: 0, dir: 0, grip: 0, miss: 0, held: 0 });
interface HandFrame {
  h: number;
  inv: THREE.Quaternion;
  palm: THREE.Vector3;
  /** the turns `to` are for this grip */ grip: number;
  index: number;
  joints: { j: number; k: number; t: number; bind: THREE.Quaternion; to: THREE.Quaternion }[];
}
/** Radians each joint of a finger is bent more than in the bind pose: with an open hand, and so much more in a fist. The middle joint bends most, the last one least. */
const BENT = [
    [0.08, 1.08],
    [0.1, 1.4],
    [0.05, 0.8],
  ],
  MORE = [0, 0.95, 1, 1, 0.9];
/** The thumb round a handle and on a fist, radians: it comes round before the palm, back at its root, about its own length, then its two joints. Worked out from the bones: it touches what the fingers hold, or the fingers. */
export const THUMB = [
  [1.06, -0.34, -0.07, 0.15, 0.42],
  [0.9, -0.3, -0.2, 0.35, 0.6],
];
/** Joint t of finger k (0: the thumb), closed so far, 0..1. All of them are hinges about their own z, x runs along the finger. s: 1 left, -1 right. */
export function finger(q: THREE.Quaternion, k: number, t: number, grip: number, s: number) {
  if (k) return q.multiply(qb.setFromAxisAngle(Z, (BENT[t][0] + BENT[t][1] * grip) * MORE[k]));
  /* it is there before the fingers are */ const u = smooth(grip / 0.4),
    v = smooth((grip - 0.55) / 0.3),
    at = (i: number) => u * (THUMB[0][i] + (THUMB[1][i] - THUMB[0][i]) * v);
  if (t) return q.multiply(qb.setFromAxisAngle(Z, 0.06 + at(t + 2)));
  return q
    .premultiply(qb.setFromAxisAngle(X, s * at(0)))
    .multiply(qb.setFromAxisAngle(Z, at(1)))
    .multiply(qb.setFromAxisAngle(X, s * at(2)));
}
const SPINE = ['Spine1', 'Spine2'] as const,
  UPRIGHT = 0.13,
  GIRDLE = ['L_Clavicle', 'R_Clavicle'] as const;
const kQ = new THREE.Quaternion(),
  tQ = new THREE.Quaternion(),
  tR = new THREE.Quaternion(),
  tM = new THREE.Matrix4(),
  tN = new THREE.Vector3(),
  tC = new THREE.Vector3();
/** Cloth that is laid out a little in each frame. */
interface Work<T> {
  g?: T;
  ready?: boolean;
  work: Generator<void, T>;
}
/** Each part of a body with the shirt over the crossed legs, by the part that hangs free, and the bodies that throw the shadow then. */
interface Folded {
  by: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
  shade: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  /** where the left and the right hand lie on it, and how they are turned, both seen from the pelvis, and `c`: where the clip has them, seen from the chest */
  hands: { p: THREE.Vector3; q: THREE.Quaternion; c: THREE.Vector3 }[];
}
const turnIn = (m: THREE.Matrix4) => {
  const q = new THREE.Quaternion();
  m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return q.toArray();
};
/** An animated person. Bones are kept in model space outside the scene graph, so moving the root is free and posing can run at a lower rate. */
export class Rig {
  full: THREE.SkinnedMesh[] = [];
  low: THREE.SkinnedMesh[] = [];
  key = {} as Record<KeyBone, number>;
  /** model-space positions and rotations after the last pose */ mp: Float32Array;
  mq: Float32Array;
  readonly lq: Float32Array;
  private pose: Float32Array;
  /** where he is in his guard, s */ guardT = 0;
  private hipP = [0, 0, 0, 0];
  /** what a handover adds to the turn of his recorded steps */ private turns = 0;
  private ease: Ease | null = null;
  /** The feet of somebody who fights: fight/feet.ts. */ footing: { on: boolean; step(r: Rig, dt: number): boolean; over(r: Rig, dt: number): void; saw(r: Rig): void } | null = null;
  /** He fights: one movement hands over to the next without a halt or a jump (`soft` in PlayOpts). */
  fights(on: boolean) {
    this.ease = on ? (this.ease ?? new Ease(this.lib.names.length)) : null;
  }
  get fighting() {
    return !!this.ease;
  }
  /** Another movement begins here in the clips, whoever changed it. */
  softly(dur: number) {
    this.ease?.start(dur);
  }
  /** The ball of this foot stands there, m in the world: his own steps go on from it. */
  stands(i: number, x: number, z: number) {
    Object.assign(this.lock[i], { on: true, was: true, lost: false, px: x, pz: z });
  }
  private px = 0;
  private py = 0;
  private pz = 0;
  private li: Int16Array;
  private hip: number;
  /** how long his legs are against those of the clips; everything over the hips has the size of the clips */ readonly tall: number;
  private bones: THREE.Bone[];
  private sk: THREE.Skeleton[] = [];
  private dirty: boolean[] = [];
  private kids: Int16Array[] = [];
  private skip: Uint8Array;
  private bp = new THREE.Vector3();
  private bq = new THREE.Quaternion();
  /** how the skeleton is turned to stand upright */ get upright() {
    return this.bq;
  }
  bs = 1;
  private mods: (THREE.Quaternion | undefined)[] = [];
  private over: Over[] = [];
  // locomotion inputs
  speed = 0;
  /** 0..1 what he carries is in front of his chest, as the man of the recordings has it, and not over his forearms */ laden = 0;
  crouch = 0;
  carry = 0;
  scared = 0;
  back = false;
  idle = 'idle';
  phase = Math.random();
  private idleT = Math.random() * 5;
  lod = -1;
  /** radians: roll into turns, forward lean, walking direction relative to the facing */ roll = 0;
  pitch = 0;
  legYaw = 0;
  lookYaw = 0;
  lookPitch = 0;
  aimPitch = 0;
  /** the chest leans to his right, radians */ tilt = 0;
  /** the seat he sits on throws him to that side: his eyes stay level */ thrown = 0;
  /** what he sits on leans, and he holds his head against it, radians */ rights = 0;
  /** feet: ground height under each foot relative to the root, and its normal in model space */
  ikOn = 0;
  /** what `footY` and `footIn` say is where the feet are now, planned ahead on stairs: nothing is eased */ planned = false;
  footY = [0, 0];
  /** where a foot that has no ground goes instead, metres in the world from its place in the clip; `footOff`: how far it is by now */ footIn = [0, 1].map(() => ({ x: 0, z: 0 }));
  footOff = [0, 1].map(() => ({ x: 0, z: 0 }));
  footN = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)];
  private fy = [0, 0];
  private drop = 0;
  /** the ground under each foot: how it rises to the side (x) and ahead (z), and what sticks out of it there (y) */ private hill = [
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  /** model-space hand targets, weight 0..1 */ handT = [new THREE.Vector3(), new THREE.Vector3()];
  handW = [0, 0];
  /** m the wrist is led away from where the pose has it: fight/boxer.ts */ handO = [new THREE.Vector3(), new THREE.Vector3()];
  /** model-space ankle targets with the sole level, for pedals and footrests */ footT = [new THREE.Vector3(), new THREE.Vector3()];
  footW = [0, 0];
  /** the sole pitched on the ankle, radians: up at the toes to stand against a wall, below 0 to push off them */ footTilt = [0, 0];
  /** the knee turned out to its side, radians */ kneeOut = [0, 0];
  /** the foot keeps the turn it has in the clip, 1, or lies flat, 0 */ footK = 0;
  /** the feet stand on the ground where `footT` says: the steps go on from there. 1: a foot is still on its way, 2: he stands on both */ plants = 0;
  /** palms on things (activities), and a bend of the back in radians */ palms: [Palm, Palm] = [palm(), palm()];
  bend = 0;
  /** what of it was asked for with `bow` */ private bowed = 0;
  /** Bends his back at least this far, for this picture; from then on it straightens by itself. */
  bow(v: number) {
    if (v > this.bend) this.bend = this.bowed = v;
  }
  get bows() {
    return this.bowed > 0 && this.bend === this.bowed;
  }
  /** gives back what nobody steers any more: keeper.ts */ lease: Lease | null = null;
  /** the last look at a finished pose: limits.ts */ limits: Limits | null = null;
  /** working stance 0..1: left foot forward under the chest, hips back and low */ step = 0;
  /** leg swing for a kick, 0..1 through the motion, per leg */ kick = [0, 0];
  private hf: (HandFrame | null)[] = [null, null];
  /** skirt and scarf, on bones after the last one of the body */ private cloth: Hang | null;
  private braid: Braid | null;
  private body: number;
  /** Takes over the finished pose, before face and skirt: a body that falls (combat/fall.ts). */ limp: ((dt: number) => void) | null = null;
  /** breath, cold, a start and what the face shows: actors/alive.ts */ vital = new Vital();
  private fine = false;
  /** mouth shapes of the words he speaks, handed in anew each frame */ words: Mien | null = null;
  onStep: ((left: boolean) => void) | null = null;
  freeze = 0;
  private halts = false;
  /** blows taken and given */ jolt = new Jolt();
  /** ready to fight, 0..1: one foot forward, knees soft */ fight = 0;
  /** the hips this far down while the feet stay, metres */ squat = 0;
  /** an action of the whole body runs (jump, landing, climb, door, picking up, sitting down, getting in, a blow), 0..1: whatever is added on top of the pose fades out with it */ busy = 0;
  /** the body goes down by so many metres while the feet stay on their targets */ sink = 0;
  /** down on the right knee, 0..1; the hands stay free */ kneel = 0;
  /** down over his own feet, which stay where they are, 0..1 */ hunker = 0;
  /** free metres before his knees then: his hips stay further back at a wall */ ahead = 1;
  /** where the balls of his feet stay meanwhile, in the world: place, direction, a step from there, 0..1 */ private spots:
    { x: number; z: number; a: number; fx: number; fz: number; fa: number; t: number; /* how askew and how far off he may stand */ skew: number; off: number }[] | null = null;
  /** and his arms rest on the knee that is up, 0..1 */ propped = 0;
  /** how this person walks: the clip, how far beyond its own speed it may go before he runs, how much the arms swing 0..1, a bent back in radians */ walk =
    'walk';
  pace = 1;
  swing = 1;
  stoop = 0;
  /** 0..1: stands and swings the arms like this near the camera too */ manner = 0;
  /** where the hands are while there is nothing to do: one on the strap of the bag, or both behind the back */ atEase: '' | 'strap' | 'back' = '';
  private easeW = 0;
  private eased: Palm[] | null = null;
  /** direction of the root in the world, so that the feet can keep their place on the ground; null: they don't */ heading: number | null = null;
  /** in the air or in a move of the whole body: the feet go with the clip */ loose = false;
  /** something else moves his body, into a car: with recorded steps he just stands */ still = false;
  private was: number | null = null;
  private wasX = 0;
  private wasZ = 0;
  private spin = 0;
  /** for each foot, all in the world: how far from its place in the clip (x, z, turn a), held to a spot (px, pz, pa), and a step from (sx, sz, sa), t 0..1 */ private held =
    [0, 1].map(() => ({ x: 0, z: 0, a: 0, on: false, t: 1, px: 0, pz: 0, pa: 0, wx: 0, wz: 0, sx: 0, sz: 0, sa: 0 }));
  constructor(
    public def: CharDef,
    public lib: Library,
    public root: THREE.Group = new THREE.Group(),
  ) {
    const n = def.bones.length,
      first = def.bones.findIndex((b) => b.name.startsWith('cloth_') || isBraid(b.name));
    this.cloth = Hang.of(def);
    this.braid = Braid.of(def);
    this.body = first < 0 ? n : first;
    this.mp = new Float32Array(n * 3);
    this.mq = new Float32Array(n * 4);
    this.lq = new Float32Array(n * 4);
    this.li = Int16Array.from(def.bones, (b) => lib.idx.get(b.name) ?? -1);
    this.pose = new Float32Array(lib.names.length * 4);
    def.bones.forEach((b, i) => b.quat.toArray(this.lq, i * 4));
    this.hip = Math.max(
      0,
      def.bones.findIndex((b) => b.name === lib.names[lib.hip]),
    );
    this.bones = def.bones.map(() => new THREE.Bone());
    /* only to count them: matrices() works them out */ def.flat ??= {
      parent: Int16Array.from(def.bones, (b) => b.parent),
      pos: Float32Array.from(def.bones.flatMap((b) => b.pos.toArray())),
    };
    for (const k of K) this.key[k] = def.bones.findIndex((b) => b.name === 'Bip01_' + k || b.name === k);
    const s = new THREE.Vector3();
    def.base.decompose(this.bp, this.bq, s);
    this.bs = s.y || 1;
    this.tall = def.tall ?? 1;
    for (let i = 0; i < this.body; i++) {
      const r: number[] = [];
      for (let j = i + 1; j < this.body; j++) {
        let p = def.bones[j].parent;
        while (p > i) p = def.bones[p].parent;
        if (p === i) r.push(j);
      }
      this.kids.push(Int16Array.from(r));
    }
    this.skip = Uint8Array.from(lib.names, (x) => (/Finger|Eye|Jaw|Lip|lip|Tongue|Mouth|Masseter|Caninus|Cheek|Nose|Toe/.test(x) ? 1 : 0));
    // one skeleton for all parts with the same joints, else every garment would send the same bones to the graphics chip again
    const parts = [...def.meshes, ...def.low],
      made = new Map<MeshDef, THREE.Skeleton>(),
      skeleton = (m: MeshDef) => {
        const d = (m.skin ??= parts.find((o) => o === m || sameSkin(o, m))!);
        let sk = made.get(d);
        if (sk) return sk;
        made.set(
          d,
          (sk = new THREE.Skeleton(
            d.joints.map((j) => this.bones[j]),
            d.inv,
          )),
        );
        const i = this.sk.length,
          one = sk;
        this.sk.push(sk);
        this.dirty.push(true);
        frames.join(
          () => this.root,
          sk,
          () => {
            if (!this.dirty[i]) return false;
            this.dirty[i] = false;
            this.matrices(d, one.boneMatrices!);
            return true;
          },
        );
        return sk;
      };
    const mk = (d: MeshDef[], out: THREE.SkinnedMesh[]) => {
      for (const m of d) {
        const me = new THREE.SkinnedMesh(m.geo, m.mat as THREE.Material);
        frames.bind(me, skeleton(m));
        me.matrixAutoUpdate = false;
        me.castShadow = me.receiveShadow = true;
        me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
        me.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -0.6, -1.2), new THREE.Vector3(1.2, 2.2, 1.2));
        out.push(me);
        this.root.add(me);
      }
    };
    mk(def.meshes, this.full);
    mk(def.low, this.low);
    def.shade ??= [joinShade(def.meshes), joinShade(def.low)];
    def.shade.forEach((g, i) => {
      const L = i ? this.low : this.full;
      if (!g) return;
      const me = new THREE.SkinnedMesh(g, SHADE);
      me.name = 'shade';
      frames.bind(me, L[0].skeleton);
      me.matrixAutoUpdate = false;
      me.castShadow = true;
      me.boundingSphere = L[0].boundingSphere;
      me.boundingBox = L[0].boundingBox;
      me.raycast = () => {};
      this.shade[i] = me;
      this.root.add(me);
    });
    if (def.girth) this.girth = def.girth.slice();
    this.soften();
    this.setLod(0);
  }
  private shade: (THREE.SkinnedMesh | null)[] = [null, null];
  /** the body with fewer corners */ get light(): readonly THREE.SkinnedMesh[] {
    return this.low;
  }
  /** Hair made of cards is cut out by its picture, so it casts its own shadow. */
  private hair(m: THREE.SkinnedMesh) {
    return [m.material].flat().some((t) => t.alphaTest > 0) && (m.geometry.index?.count ?? 0) > 25000;
  }
  /** Shadow on or off. */
  cast(on: boolean) {
    const [a, b] = this.shade,
      full = !!this.full[0]?.visible,
      light = !this.near && !!b;
    /* a few steps away the light body throws the shadow */ [this.full, this.low].forEach((L, i) => {
      const s = this.shade[i];
      for (const m of L) m.castShadow = on && (!s || (this.hair(m) && this.near));
    });
    if (a) a.visible = on && full && !light;
    const far = this.crowd;
    if (b) b.visible = !far && on && (full ? light : !!this.low[0]?.visible);
    if (far) far.cast = on && (!full || light);
  }
  /** 0 full, 1 reduced, 2 hidden. */
  setLod(l: number, shadow = true) {
    if (l === this.lod) {
      return;
    }
    const low = l === 1 && this.low.length > 0;
    this.late = l === 0 && this.lod === 1 ? 4 : 0;
    this.lod = l;
    for (const m of this.full) m.visible = l < 2 && !low;
    this.reduced(low || this.late > 0);
    this.cast(shadow);
    this.root.visible = l < 2;
  }
  /** Seconds that the reduced body may stand in for the full one, which the graphics chip has not got yet: else only what he carries would be seen. */
  private late = 0;
  /** The graphics chip has all of the full body that is seen. */
  get shown() {
    return this.full.every((m) => !m.visible || !m.layers.isEnabled(0) || frames.drawn(m));
  }
  /** Some body of his is in the picture, the full one or the one that stands in. */
  get bodied() {
    if (this.shown) return true;
    const t = this.crowd && throng();
    return this.late > 0 && (t ? frames.drawn(t) : this.low.every((m) => frames.drawn(m)));
  }
  private arrive(dt: number) {
    this.late = this.shown ? 0 : this.late - dt;
    if (this.late <= 0) this.reduced(false);
  }
  private reduced(on: boolean) {
    for (const m of this.low) m.visible = on && !this.crowd;
    if (this.crowd) this.crowd.on = on;
  }
  private crowd: Far | null = null;
  /** From now on drawn with everybody else when far away. Call it when the clothes are on; `id` names file and colours. */
  asCrowd(id: string) {
    const L = this.low;
    if (!L.length || this.crowd) return;
    let g: THREE.BufferGeometry | null | undefined;
    if (this.wool) id += ':' + this.wool.colour;
    g = crowds.get(id);
    if (g === undefined)
      crowds.set(
        id,
        (g = crowdGeo(
          this.def.low.map((d, i) => ({ ...d, geo: this.clothOf(i, 1).geo })),
          L.map((m) => [m.material].flat()[0]),
          this.wool,
        )),
      );
    if (!g) return;
    const d = this.def.low[0].skin!;
    this.crowd = throng()?.join(id, g, this.root, (out, at) => this.matrices(d, out, at)) ?? null;
    if (!this.crowd) return;
    const l = this.lod;
    this.lod = -1;
    this.setLod(l);
  }
  /** Drawn on his own again when far away: for clothes that nobody else wears. */
  apart() {
    if (!this.crowd) return;
    this.crowd.leave();
    this.crowd = null;
    const l = this.lod;
    this.lod = -1;
    this.setLod(l);
  }
  private near = true;
  /** Every triangle for a person close by, the thinner body a few steps away. */
  setNear(on: boolean) {
    if (on === this.near) return;
    this.near = on;
    this.def.meshes.forEach((_, i) => {
      const m = this.full[i],
        d = this.clothOf(i),
        was = on ? d.mid : d.geo;
      if (d.mid && was && (m.geometry === was || m.geometry === this.folded?.by.get(was) || (this.lap && i === this.lapBody))) m.geometry = on ? d.geo : d.mid;
    });
    for (const w of this.worn) w.m.geometry = on ? w.geo : (w.mid ?? w.geo);
    this.bareLap();
    this.overLegs();
  }
  /** the jacket and the body under it, which has lost what nobody can see */ private worn: {
    m: THREE.SkinnedMesh;
    geo: THREE.BufferGeometry;
    mid?: THREE.BufferGeometry;
  }[] = [];
  private wool: { colour: number; hem: number } | null = null;
  private coat: THREE.SkinnedMesh[] = [];
  private bare: THREE.SkinnedMesh[] = [];
  /** Puts a thick jacket on over the shirt, or a long coat over a dress, or takes it off (null). Before asCrowd() it also shows far away. The jacket has to be there already: see coats(). */
  warm(colour: number | null, long = false) {
    this.wool = colour === null ? null : { colour, hem: long ? LONG : HEM };
    for (const m of this.coat) frames.strip(m);
    this.coat.length = 0;
    for (const { m } of this.worn) {
      const i = this.full.indexOf(m),
        d = i < 0 ? null : this.clothOf(i);
      if (d) m.geometry = this.near ? d.geo : (d.mid ?? d.geo);
    }
    this.worn.length = 0;
    for (const m of this.bare) m.layers.set(0);
    this.bare.length = 0;
    if (colour === null) return this.overLegs();
    [this.full, this.low].forEach((L, far) => {
      const [i, own] = bodyOf(this.def, !!far),
        d = own?.coats?.[cutOf(long)];
      if (!d) return;
      const v = woolen(colour, !!far, this.def.face?.mid);
      const m = new THREE.SkinnedMesh(d.geo, v);
      m.name = 'jacket';
      frames.bind(m, L[i].skeleton);
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      /* the body under it throws the shadow */ m.boundingSphere = L[i].boundingSphere;
      m.boundingBox = L[i].boundingBox;
      L[i].add(m);
      this.coat.push(m);
      if (!far) {
        this.worn.push({ m, geo: d.geo, mid: d.mid });
        if (d.under) this.worn.push({ m: L[i], ...d.under });
        for (const w of this.worn) w.m.geometry = this.near ? w.geo : (w.mid ?? w.geo);
        this.bareLap();
      }
    });
    for (const m of this.full)
      if (/_vest/.test([m.material].flat()[0].name)) {
        m.layers.disableAll();
        this.bare.push(m);
      }
  }
  private lap: THREE.SkinnedMesh | null = null;
  private lapBody = -1;
  /** The body without its standing skirt, while the lap is covered by its own cloth. */
  private bareLap() {
    const m = this.full[this.lapBody];
    if (!this.lap || !m) return;
    m.geometry = unskirted(m.geometry);
    for (const w of this.worn) if (w.m !== m) w.m.geometry = unskirted(w.m.geometry, WAIST - 0.12); /* the skirt of her coat came through too */
  }
  /** Lays the skirt over crossed legs (1) or the knees of somebody on her heels (2), or takes it away (0). After setMaterial(): it wears the cloth of the body. False while the cloth is not ready. */
  cover(on: 0 | 1 | 2): boolean {
    if (!on) {
      const m = this.full[this.lapBody];
      if (this.lap) {
        frames.strip(this.lap);
        this.lap = null;
        const d = this.clothOf(this.lapBody),
          w = this.worn.find((q) => q.m === m) ?? { geo: d.geo, mid: d.mid };
        m.geometry = this.near ? w.geo : (w.mid ?? w.geo);
        for (const q of this.worn) q.m.geometry = this.near ? q.geo : (q.mid ?? q.geo);
      }
      return true;
    }
    if (this.lap) return true;
    const i = (this.lapBody = this.trunk),
      m = this.full[i],
      d = this.def;
    if (!m) return true;
    const g = d.laps?.[on];
    if (!g) return false;
    const me = (this.lap = new THREE.SkinnedMesh(g, m.material));
    me.name = 'lap';
    frames.bind(me, m.skeleton);
    me.matrixAutoUpdate = false;
    me.boundingSphere = m.boundingSphere;
    me.boundingBox = m.boundingBox;
    me.receiveShadow = true;
    me.castShadow = false;
    m.add(me);
    this.bareLap();
    return true;
  }
  private static sewn = 0;
  /** by body: other heads on it change nothing */ private static laps = new Map<string, Work<THREE.BufferGeometry>>();
  private static shirts = new WeakMap<CharDef, { g: Folded | null; ready: boolean }>();
  /** The place of the body among the parts. */
  private get trunk() {
    return this.def.meshes.findIndex((q) => /_body$/.test(([q.mat].flat()[0] as THREE.Material).name));
  }
  /** Works on cloth, a little in each frame. */
  private static stitch<T>(q: Work<T>): Work<T> {
    const now = performance.now();
    if (now - Rig.sewn >= 10) {
      Rig.sewn = now;
      while (!q.ready && performance.now() - now < 4) {
        const r = q.work.next();
        if (!r.done) continue;
        q.g = r.value;
        q.ready = true;
      }
    }
    return q;
  }
  /** Works on the cloth of this body; true when it is ready. */
  sewLap(on: 1 | 2): boolean {
    const d = this.def,
      i = this.trunk;
    if (d.laps?.[on] || i < 0) return true;
    const k = ([d.meshes[i].mat].flat()[0] as THREE.Material).name + d.height.toFixed(2) + ':' + on;
    let q = Rig.laps.get(k);
    if (!q) Rig.laps.set(k, (q = { work: Rig.sew(d, this.lib, i, on) }));
    const g = Rig.stitch(q).g;
    if (g) (d.laps ??= [])[on] = g;
    return !!g;
  }
  private folded: Folded | null = null;
  /** True while his shirt lies over his legs. */ laid = false;
  /** Has the long shirt of a man who sits cross-legged laid out, one man in each frame; true when it is ready, or when he has none. */
  sewShirt(): boolean {
    const was = Rig.shirts.get(this.def),
      now = performance.now();
    if (was || now - Rig.sewn < 10) return !!was?.ready;
    Rig.sewn = now;
    const q = { g: null as Folded | null, ready: false };
    Rig.shirts.set(this.def, q);
    void Rig.fold(this.def, this.lib, this.trunk).then((g) => Object.assign(q, { g, ready: true }));
    return false;
  }
  /** Lays that shirt over his legs, or lets it hang free again. */
  spread(on: boolean) {
    const was = this.folded;
    this.laid = on;
    this.folded = (on && Rig.shirts.get(this.def)?.g) || null;
    if (was)
      this.full.forEach((m, i) => {
        const d = this.clothOf(i);
        if ([d.geo, d.mid].some((g) => g && was.by.get(g) === m.geometry)) m.geometry = this.near ? d.geo : (d.mid ?? d.geo);
      });
    this.overLegs();
    this.shade.forEach((s, i) => {
      const g = (this.folded ?? this.def).shade?.[i];
      if (s && g) s.geometry = g;
    });
  }
  /** how much his hands lie on that shirt, eased, and where */ private lapW = 0;
  private lapAt: Folded['hands'] | null = null;
  /** A bone as the chest sees it, metres of a body of size 1. */
  private fromChest(b: number, out: THREE.Vector3) {
    const c = this.key.Spine2;
    return out
      .fromArray(this.mp, b * 3)
      .sub(sA.fromArray(this.mp, c * 3))
      .applyQuaternion(qb.fromArray(this.mq, c * 4).invert())
      .divideScalar(this.bs);
  }
  /** His back bends and turns over his legs, but the hands that rest there stay on the cloth and do not sink into the knees. */
  private handsOn(dt: number) {
    this.lapAt = this.folded?.hands ?? this.lapAt;
    this.lapW = Math.max(0, Math.min(1, this.lapW + (this.folded ? 2 : -4) * dt));
    if (!this.lapAt || !this.lapW) return;
    const { mp, mq, key } = this;
    this.lapAt.forEach(({ p, q, c }, i) => {
      const s = i ? 'R' : 'L',
        h = key[`${s}_Hand`],
        hip = kQ.fromArray(mq, key.Pelvis * 4),
        to = sT[1]
          .copy(p)
          .multiplyScalar(this.bs)
          .applyQuaternion(hip)
          .add(sT[0].fromArray(mp, key.Pelvis * 3)),
        /* a hand that shows something is not at rest */ w = smooth(this.lapW) * (1 - smooth((this.fromChest(h, sT[0]).distanceTo(c) - 0.05) / 0.15));
      if (w < 0.01) return;
      qa.fromArray(mq, h * 4)
        .slerp(hip.multiply(q), w)
        .toArray(mq, h * 4);
      this.solve(key[`${s}_UpperArm`], key[`${s}_Forearm`], h, sT[0].fromArray(mp, h * 3).lerp(to, w));
      this.refk(h, -1);
    });
  }
  /** 0 to 1 for somebody who sits in thick trousers: hands that rest on his thighs lie on the cloth, not in it. */ laps = 0;
  private onThighs() {
    const { mp, key, bs } = this;
    for (const s of ['L', 'R'] as const) {
      const h = key[`${s}_Hand`],
        way = sB.fromArray(mp, key[`${s}_Calf`] * 3).sub(sA.fromArray(mp, key[`${s}_Thigh`] * 3)),
        out = sC.fromArray(mp, h * 3).sub(sA),
        t = Math.max(0, Math.min(1, out.dot(way) / way.lengthSq())),
        far = out.addScaledVector(way, -t).length(),
        need = 0.131 * bs;
      if (far < 0.02 || far >= need) continue;
      const to = sT[0].fromArray(mp, h * 3).addScaledVector(out, ((need - far) / far) * this.laps);
      this.solve(key[`${s}_UpperArm`], key[`${s}_Forearm`], h, to);
      this.refk(h, -1);
    }
  }
  private overLegs() {
    if (this.folded) for (const m of this.full) m.geometry = this.folded.by.get(m.geometry) ?? m.geometry;
  }
  private static pelvis = (def: CharDef, m: MeshDef) =>
    Math.max(
      0,
      m.joints.findIndex((b) => def.bones[b].name === 'Bip01_Pelvis' || def.bones[b].name === 'Pelvis'),
    );
  /** A body that sits, to be measured: its bones, and the matrices of the part `body`. */
  private static sitter(def: CharDef, lib: Library, body: number, clip: string) {
    const r = new Rig(def, lib);
    r.phase = r.idleT = r.bk = r.ft = 0; /* the same each time: from far he does not breathe either */
    r.lod = 1;
    void r.play(clip, { loop: true, fade: 0 });
    for (let i = 0; i < 8; i++) r.update(1 / 10);
    const me = r.full[body];
    me.skeleton.update();
    me.bindMatrix.identity(); /* it is measured here, not drawn */
    return {
      r,
      me,
      j: Rig.pelvis(def, def.meshes[body]),
      at: (k: KeyBone) => r.bone(k, new THREE.Vector3()),
    };
  }
  /** The shirt of this body, laid over its own crossed legs, and the shadow of it. Once for each body, beside the game. */
  private static async fold(def: CharDef, lib: Library, body: number): Promise<Folded | null> {
    const up = hipsOf(def),
      worn = (m?: MeshDef) => !!m?.geo.attributes.aBd && !/_(head|hat|cap|hair|beard|opacity|cowl)/.test(([m.mat].flat()[0] as THREE.Material).name);
    if (!up || !worn(def.meshes[body])) return null;
    const { r, at } = Rig.sitter(def, lib, body, 'sit_ground'),
      bones = (['L', 'R'] as const).flatMap((s) => {
        const b = at(`${s}_Calf`),
          c = at(`${s}_Foot`);
        return [
          { a: at(`${s}_Thigh`), b },
          { a: b, b: c },
          { a: c, b: at(`${s}_Toe0`) },
        ];
      }),
      all = [def.meshes, def.low].flatMap((L, low) => L.map((d, i) => ({ d, ...solid(d), low: !!low, worn: worn(d), m: (low ? r.low : r.full)[i] }))),
      me = all[body],
      used = all.filter((q, i) => !i || q.worn || !q.cut);
    bones.push({ a: at('L_Thigh'), b: at('R_Thigh') });
    const parts = used.map(({ d, geo, mid, m, ...q }) => {
      m.skeleton.update();
      return {
        ...q,
        form: plain(geo),
        mid: mid && plain(mid, []).index,
        M4: plainBones(m.skeleton),
        hip: Rig.pelvis(def, d),
        over: /_vest/.test(([d.mat].flat()[0] as THREE.Material).name) ? 0.01 : 0,
      };
    });
    const hip = new THREE.Quaternion().fromArray(r.mq, r.key.Pelvis * 4).invert(),
      hands = (['L_Hand', 'R_Hand'] as const).map((k) => ({
        p: at(k),
        q: new THREE.Quaternion().fromArray(r.mq, r.key[k] * 4).premultiply(hip),
        c: r.fromChest(r.key[k], new THREE.Vector3()),
      })),
      o = at('Pelvis'),
      s = r.bs;
    r.dispose();
    const { laid, shade, hands: lift } = await forge('shirt', { parts, body: used.indexOf(me), bones, up });
    hands.forEach(({ p }, i) => p.add(lift[i]).sub(o).applyQuaternion(hip).divideScalar(s));
    const by: Folded['by'] = new Map();
    laid.forEach((q, i) => {
      const { geo, mid } = used[i],
        g = q && shape(q, geo.attributes);
      if (g) for (const f of [geo, mid]) if (f) by.set(f, g);
    });
    const [near, low] = by.size ? shade.map((q) => q && shape(q)) : (def.shade ?? [null, null]);
    return { by, shade: [near, low], hands };
  }
  /** The skirt of this body, dropped over its own legs. Once for each body. */
  private static *sew(def: CharDef, lib: Library, body: number, on: 1 | 2): Generator<void, THREE.BufferGeometry> {
    const { r, me, j, at } = Rig.sitter(def, lib, body, on === 2 ? 'squat' : 'sit_ground'),
      g = def.meshes[body].geo.attributes;
    const ring = waist(g.aBd as THREE.BufferAttribute, (i, v) => {
        v.fromBufferAttribute(g.position as THREE.BufferAttribute, i);
        me.applyBoneTransform(i, v);
      }),
      L: Limb[] = [];
    for (const s of ['L', 'R'] as const) {
      const a = at(`${s}_Thigh`),
        b = at(`${s}_Calf`),
        c = at(`${s}_Foot`);
      L.push({ a, b, r: 0.125 }, { a: b, b: c, r: 0.11 }, { a: c, b: at(`${s}_Toe0`), r: 0.08 });
    }
    const hip = new THREE.Matrix4().fromArray(plainBones(me.skeleton), j * 16).invert();
    r.dispose();
    return worn(yield* drape(ring, L, on === 2), g, j, hip);
  }
  setMaterial(f: (m: THREE.Material) => THREE.Material) {
    for (const m of [...this.full, ...this.low]) m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material);
    this.wear();
    this.overLegs();
    this.soften();
  }
  private fringe: THREE.SkinnedMesh | null = null;
  /** The thin ends of the new hero's hair, over the hair itself. */
  private soften() {
    const m = this.full.find((q) => fringes.has(q.material as THREE.Material));
    if (!m) return;
    if (!this.fringe) {
      const f = (this.fringe = new THREE.SkinnedMesh(m.geometry, m.material));
      frames.bind(f, m.skeleton);
      f.matrixAutoUpdate = false;
      f.receiveShadow = true;
      f.boundingSphere = m.boundingSphere;
      f.boundingBox = m.boundingBox;
      f.layers = m.layers;
      f.raycast = () => {};
      f.onBeforeRender = () => {
        (f.material as THREE.Material).colorWrite = (m.material as THREE.Material).colorWrite;
        pass(f.geometry, true);
      };
      f.onAfterRender = () => pass(f.geometry, false);
      m.add(f);
    }
    this.fringe.material = fringes.get(m.material as THREE.Material)!;
  }
  /** Bodies in a jumper that is cloth of its own, by their place in `full` and `low`. */ private knits: [Cloth[], Cloth[]] = [[], []];
  private clothOf(i: number, far = 0): Cloth {
    return this.knits[far][i] ?? (far ? this.def.low : this.def.meshes)[i];
  }
  /** Puts the jumper on, or takes it off, as the colours of the body say. */
  private wear() {
    [this.full, this.low].forEach((L, far) =>
      L.forEach((m, i) => {
        const u = [m.material].flat()[0].userData as { part?: Part; dye?: Dye },
          on = u.part?.kind === 'body' && u.dye?.knit !== undefined && !u.dye.lap;
        if (!on && !this.knits[far][i]) return;
        const d = (far ? this.def.low : this.def.meshes)[i],
          h = hemOf(u.part!);
        if (on) this.knits[far][i] = { geo: jumper(d.geo, h), mid: d.mid && jumper(d.mid, h) };
        else delete this.knits[far][i];
        if (!far && ((this.lap && i === this.lapBody) || this.worn.some((w) => w.m === m))) return;
        const b = this.clothOf(i, far);
        m.geometry = far || this.near ? b.geo : (b.mid ?? b.geo);
      }),
    );
  }
  dispose() {
    this.crowd?.leave();
    for (const s of this.sk) s.dispose();
    this.root.removeFromParent();
  }

  /** How he sits, the end of a clip's name: hands on the knees, _b in the lap, _c one knee up, _d arms over both knees, _w in the lap over a skirt. */ sits:
    '' | '_b' | '_c' | '_d' | '_w' = '';
  play(name: string, o: PlayOpts = {}): Promise<void> {
    const other = /^sit_/.test(name) && this.lib.clips.get(name + this.sits),
      c = other || (o.upper && aj.upper?.(name, this.lib)) || this.lib.get(name),
      loop = o.loop ?? c.loop,
      upper = !!o.upper;
    for (const x of this.over)
      if (x.upper === upper) {
        x.done?.();
        x.done = null;
      }
    const soft = o.soft ?? 0,
      /* a guard that gave way in this same picture: a slow fade on top would be taken for speed */ now = this.hands(soft) || !!this.ease?.starts;
    return new Promise((res) => {
      this.over.push({
        c,
        t: o.from ?? 0,
        w: 0,
        out: false,
        soft,
        now,
        fin: o.fade ?? 0.16,
        fout: o.fadeOut ?? 0.22,
        loop,
        rate: o.speed ?? 1,
        upper,
        hold: !!o.hold,
        end: Math.min(o.to ?? c.dur, c.dur),
        z: o.z ?? 0,
        done: loop ? null : res,
      });
      if (loop) res();
    });
  }
  /** True: his body goes over to another movement by itself. */
  private hands(dur: number) {
    if (!dur || !this.ease?.knows) return false;
    this.ease.start(dur);
    return true;
  }
  stop(upper?: boolean, fade?: number) {
    for (const x of this.over)
      if (upper === undefined || x.upper === upper) {
        if (!x.out) x.now = this.hands(x.soft && (fade ?? x.soft));
        x.out = true;
        if (fade) x.fout = fade;
        x.done?.();
        x.done = null;
      }
  }
  /** He has been moved by `z` under the clips that play: they stay where they are. */
  leaves(z: number) {
    for (const x of this.over) x.z -= z;
    this.limits?.leaves(z * this.bs);
  }
  /** Speed of the whole-body clip that plays now, from here on. */
  tempo(name: string, rate: number) {
    for (let i = this.over.length - 1; i >= 0; i--) {
      const x = this.over[i];
      if (!x.upper && x.c.name === name) {
        x.rate = rate;
        return;
      }
    }
  }
  /** Leads a clip that has no speed of its own to this moment. */
  seek(name: string, t: number) {
    for (const x of this.over) if (x.c.name === name && !x.out) x.t = t;
  }
  playing(name?: string) {
    return this.over.some((x) => !x.out && (!name || x.c.name === name));
  }
  /** Names of the clips that go on until somebody ends them. */ lasting() {
    return this.over.filter((x) => !x.out && (x.hold || x.loop)).map((x) => x.c.name);
  }
  /** A clip has the whole body. */ get whole() {
    return this.over.some((x) => !x.upper && !x.out);
  }
  /** Ends this clip alone. */
  let(name: string, fade: number) {
    for (const x of this.over)
      if (x.c.name === name && !x.out) {
        x.now = this.hands(x.soft && fade);
        x.out = true;
        x.fout = fade;
        x.done?.();
        x.done = null;
      }
  }
  /** Seconds into the newest clip on a layer. */
  time(upper = false) {
    for (let i = this.over.length - 1; i >= 0; i--) if (this.over[i].upper === upper && !this.over[i].out) return this.over[i].t;
    return -1;
  }

  private sample(c: Clip, t: number, w: number, mask: Float32Array | null, coarse: boolean, ahead = 0) {
    if (w <= 0.001) return;
    const B = this.lib.names.length,
      P = this.pose,
      q = c.q;
    let f = t * FPS;
    const last = c.n - 1;
    if (c.loop) f = ((f % last) + last) % last;
    else f = Math.min(last, Math.max(0, f));
    const i0 = Math.min(last, f | 0),
      i1 = Math.min(last, i0 + 1),
      a = f - i0,
      a1 = 1 - a;
    for (let b = 0; b < B; b++) {
      const wb = mask ? w * mask[b] : w;
      if (wb <= 0.001 || (coarse && this.skip[b])) continue;
      const o = (i0 * B + b) * 4,
        e = (i1 * B + b) * 4;
      const s = q[o] * q[e] + q[o + 1] * q[e + 1] + q[o + 2] * q[e + 2] + q[o + 3] * q[e + 3] < 0 ? -a : a;
      let x = q[o] * a1 + q[e] * s,
        y = q[o + 1] * a1 + q[e + 1] * s,
        z = q[o + 2] * a1 + q[e + 2] * s,
        u = q[o + 3] * a1 + q[e + 3] * s;
      const k = b * 4;
      if (wb < 0.999) {
        const v = 1 - wb,
          g = P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] * u < 0 ? -wb : wb;
        x = P[k] * v + x * g;
        y = P[k + 1] * v + y * g;
        z = P[k + 2] * v + z * g;
        u = P[k + 3] * v + u * g;
      }
      const l = 1 / Math.sqrt(x * x + y * y + z * z + u * u || 1);
      P[k] = x * l;
      P[k + 1] = y * l;
      P[k + 2] = z * l;
      P[k + 3] = u * l;
    }
    if (!mask) {
      const p = c.p,
        o = i0 * 3,
        e = i1 * 3;
      const seat = SEATED.test(c.name),
        k = seat ? 1 : this.tall,
        y = p[o + 1] * a1 + p[e + 1] * a,
        /* how much of the longer legs lifts his hips: nothing on a seat, all when he stands */ up = seat
          ? 0
          : LIFTS.has(c.name)
            ? smooth((y + 0.36) / 0.36)
            : 1 + y / HIPS;
      this.px += ((p[o] * a1 + p[e] * a) * k - this.px) * w;
      this.py += (y + (up - 1) * (this.tall - 1) * HIPS - this.py) * w;
      this.pz += ((p[o + 2] * a1 + p[e + 2] * a) * k + ahead - this.pz) * w;
    }
  }
  /** Speaking 0..1, and where the eyes look beyond the head, in radians. */ talk = 0;
  /** chewing 0..1 */ chew = 0;
  /** eyes shut */ asleep = false;
  eyeYaw = 0;
  eyePitch = 0;
  /** a calm smile, 0..1 */ smile = 0;
  /** small offsets of the face bones that make this face different, and widths of the body */ shape: Float32Array | null = null;
  girth: Float32Array | null = null;
  off: Float32Array | null = null;
  bk = 1 + Math.random() * 4;
  bt = 9;
  ft = Math.random() * 99;
  gz = [0, 0, 0, 0, 1];
  open = 0;
  eyed = 0;
  /** Shuts the eyes once, now. */ blink() {
    if (this.bt > 0.3) this.bt = 0;
  }
  /** What is left of the last pose may push a knee through: it stops when the leg is straight. */
  private straight() {
    for (const i of [this.key.L_Calf, this.key.R_Calf]) {
      const n = i < 0 ? undefined : this.lib.idx.get(this.def.bones[i].name);
      if (n === undefined) continue;
      const d = qb
          .copy(this.def.bones[i].quat)
          .invert()
          .multiply(qa.fromArray(this.pose, n * 4)),
        over = 2 * Math.atan2(d.w < 0 ? -d.z : d.z, Math.abs(d.w)) - 0.05;
      if (over > 0) qa.multiply(qb.set(0, 0, -Math.sin(over / 2), Math.cos(over / 2))).toArray(this.pose, n * 4);
    }
  }
  /** how much further up he looks than recorded: the men in most studios watch the ground before them */ private chin = 0.12;
  /** From a clip over to the recorded steps, or back. */
  private blend(T: Steps, w: number) {
    const P = this.pose,
      K = (this.kept ??= new Float32Array(P.length)),
      to = (this.stepBone ??= Int16Array.from(T.s.bones, (n) => this.lib.idx.get(n) ?? -1));
    K.set(P);
    T.write(P, to);
    this.straight();
    this.px += (T.hx * this.tall - this.px) * w;
    this.py += (T.hy * this.tall - this.py) * w;
    this.pz += (T.hz * this.tall - this.pz) * w;
    for (const j of to) {
      if (j < 0) continue;
      const k = j * 4,
        f = K[k] * P[k] + K[k + 1] * P[k + 1] + K[k + 2] * P[k + 2] + K[k + 3] * P[k + 3] < 0 ? w - 1 : 1 - w;
      let l = 0;
      for (let c = k; c < k + 4; c++) {
        P[c] = P[c] * w + K[c] * f;
        l += P[c] * P[c];
      }
      l = 1 / Math.sqrt(l || 1);
      for (let c = k; c < k + 4; c++) P[c] *= l;
    }
  }
  /** Bare pose of one clip, used for measuring. */
  /** Looks at other poses, and leaves him in his own. */
  tries<T>(look: () => T, /** without the turn and the lean he has at this moment */ bare = false): T {
    const { roll, pitch, bend, legYaw, aside, own, calm, turns } = this;
    if (bare) this.roll = this.pitch = this.bend = this.legYaw = this.aside = this.own = this.calm = this.turns = 0;
    const all = [this.pose, this.mp, this.mq, this.lq],
      was = all.map((x) => x.slice()),
      seen = look();
    all.forEach((x, i) => x.set(was[i]));
    if (bare) Object.assign(this, { roll, pitch, bend, legYaw, aside, own, calm, turns });
    return seen;
  }
  poseAt(c: Clip, t: number) {
    this.sample(c, t, 1, null, false);
    this.fk();
  }

  /** Advances clocks and rebuilds the pose. `coarse` skips fingers, toes and face. */
  update(dt: number, coarse = false) {
    const real = dt;
    if (this.late > 0) this.arrive(dt);
    this.lease?.look(dt);
    this.jolt.step(dt);
    /* the picture in which it lands is still done, or the fist would stand short of the face */ if (this.freeze <= 0) this.halts = false;
    else if (!this.halts) this.halts = true;
    else {
      this.freeze -= dt;
      dt *= 0.04;
    }
    const L = this.lib;
    this.idleT += dt;
    this.breathe(dt, !coarse && this.lod < 1);
    const size = this.bs * this.root.scale.y * this.tall,
      v = Math.max(0, this.speed) / size;
    /* short legs take more steps */ const cw = this.crouch;
    // gait: blend the two clips around the current speed, and advance the cycle by distance so that feet stay planted
    const walk = this.scared > 0.5 ? L.get('scared_run') : L.get(this.walk),
      run = this.scared > 0.5 ? walk : L.get('run'),
      spr = this.scared > 0.5 ? walk : L.get('sprint'),
      cr = L.get('crouch_walk');
    if (this.heading === null || !this.steps) this.stepW = this.stepping ? 1 : 0;
    else {
      if (this.stepW <= 0 && this.stepping) {
        const k = size,
          p = this.root.position;
        this.steps.reset(p.x / k, p.z / k, this.heading);
        this.lastX = p.x;
        this.lastZ = p.z;
        this.vx = this.vz = 0;
      }
      this.stepW = Math.min(1, Math.max(0, this.stepW + (this.stepping ? 3 : -3) * dt));
    }
    const sw = this.stepW,
      T = this.heading === null || sw <= 0 ? null : this.steps;
    if (!T) this.own = 0;
    const st = (c: Clip) => (c.speed * c.dur) / c.cycles;
    const mv = smooth(v / (walk.speed * 0.5));
    let lo = walk,
      hi = walk,
      h = 0;
    const top = walk.speed * this.pace,
      brisk = L.get('walk');
    if (top < 1.3 && v > top && brisk !== walk && this.scared <= 0.5) {
      /* a slow walker in a hurry walks briskly before he runs */ lo = walk;
      hi = brisk;
      h = smooth((v - top) / 0.4);
      if (v > brisk.speed * 1.25) {
        lo = brisk;
        hi = run;
        h = smooth((v - brisk.speed * 1.25) / (run.speed - brisk.speed * 1.25));
      }
    } else if (v > top && run !== walk) {
      if (v < run.speed) {
        hi = run;
        h = smooth((v - top) / (run.speed - top));
      } else {
        lo = run;
        hi = spr;
        h = Math.min(1, (v - run.speed) / Math.max(0.1, spr.speed - run.speed));
      }
    }
    const stride = (st(lo) * (1 - h) + st(hi) * h) * (1 - cw) + st(cr) * cw;
    const len = Math.max(0.25, stride * Math.max(0.45, mv));
    const leap = this.over.some((x) => !x.out && LEAPS.has(x.c.name)),
      p1 = (v * dt) / len;
    this.phase += this.back
      ? (leap ? -0.35 : -1) * p1
      : leap
        ? Math.min(p1 * 1.2, (Math.ceil(this.phase * 2 - 0.1) / 2 - this.phase) * dt * 8)
        : p1; /* in the air he takes one long step: the legs open and stay open until he lands on the front foot */
    if (this.phase > 5040) this.phase -= 5040;
    if (this.phase < 0) this.phase += 5040;
    const at = (c: Clip) => ((this.phase + c.phase) / c.cycles) * c.dur;
    if (T) {
      this.chin += ((this.real ? 0 : 0.12) - this.chin) * (1 - Math.exp(-5 * dt));
      T.glide += ((leap ? 1 : 0) - T.glide) * (1 - Math.exp(-18 * dt));
      this.follow(T, dt);
      let o = 1 - cw;
      for (const x of this.over) if (!x.upper) o *= 1 - smooth(x.w);
      this.own = o * sw;
    }
    if (T && sw >= 1 && cw < 0.999) {
      this.sample(L.get('idle'), this.idleT, 1, null, coarse);
      T.write(this.pose, (this.stepBone ??= Int16Array.from(T.s.bones, (n) => L.idx.get(n) ?? -1)));
      this.straight();
      const own = this.real ? 0 : this.manner * (1 - smooth(this.bears.w));
      if (own > 0) {
        /* own arms and shoulders over the recorded steps */ this.sample(L.get(this.idle), this.idleT, own * (1 - mv), L.upper, coarse);
        this.sample(L.get(this.idle), this.idleT, own * (1 - this.swing) * mv, L.arms, coarse);
      }
      this.px = T.hx * this.tall;
      this.py = T.hy * this.tall;
      this.pz = T.hz * this.tall;
    } else if (cw < 0.999) {
      this.sample(L.get(this.idle), this.idleT, 1, null, coarse);
      if (mv > 0) {
        this.sample(lo, at(lo), mv, null, coarse);
        if (h > 0) this.sample(hi, at(hi), h * mv, null, coarse);
        if (this.swing < 1) this.sample(L.get(this.idle), this.idleT, (1 - this.swing) * mv * (1 - h), L.arms, coarse);
      }
      if (T) this.blend(T, smooth(sw));
    }
    if (cw > 0.001) {
      const ci = L.get('crouch_idle'),
        m = smooth(v / (cr.speed * 0.5));
      this.sample(ci, this.idleT, cw, null, coarse);
      this.sample(cr, at(cr), cw * m, null, coarse);
    }
    if (this.fight > 0.001) {
      const w = this.fight * (1 - mv) * (1 - cw) * 0.94;
      const own = L.clips.get('b_ready');
      if (own) {
        this.guardT = (this.guardT + dt) % own.dur;
        this.sample(own, this.guardT, w / 0.94, null, coarse);
      } else {
        this.sample(L.get('punch_l'), 0, w, null, coarse);
        this.py += (Math.sin(this.idleT * 5.3) * 0.007 - 0.012) * w;
      }
    }
    if (this.carry > 0.001) {
      const own = this.laden > 0.001 && L.clips.has('lift') && L.get('lift'),
        c = this.carry * (own ? 1 - this.laden : 1);
      this.sample(L.get('carry_idle'), this.idleT, c, L.upper, coarse);
      this.sample(L.get('carry_walk'), at(L.get('carry_walk')), c * mv, L.upper, coarse);
      if (own) this.sample(own, LIFTED, this.carry * this.laden, L.laden, coarse);
    }
    // overrides, oldest first; a newer one at full weight retires those below
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < this.over.length; i++) {
        const x = this.over[i];
        if (x.upper !== (pass === 1)) continue;
        x.t += dt * x.rate;
        if (!x.loop && x.t >= x.end - (x.hold ? 0 : x.fout) && !x.out) {
          if (x.t >= x.end) x.t = x.end;
          if (!x.hold) {
            x.out = true;
            x.now = this.hands(x.soft && Math.max(0.2, x.soft));
            /* a short clip may end before it had full weight: what it took the place of ends with it, or he would sit in it for good */ for (
              let j = 0;
              j < i;
              j++
            ) {
              const y = this.over[j];
              if (y.upper !== x.upper || y.out) continue;
              y.out = true;
              y.fout = x.fout;
            }
          }
          if (x.done && (x.t >= x.end || !x.hold)) {
            const d = x.done;
            x.done = null;
            d();
          }
        }
        if (x.hold && x.t > x.end) x.t = x.end;
        if (x.now) x.w = x.out ? 0 : 1;
        else x.w = x.out ? x.w - dt / Math.max(0.01, x.fout) : Math.min(1, x.w + dt / Math.max(0.01, x.fin));
        if (x.w <= 0 && x.out) {
          this.over.splice(i--, 1);
          continue;
        }
        this.sample(x.c, x.loop && !x.c.loop ? x.t % x.c.dur : x.t, smooth(x.w), x.upper ? L.upper : null, coarse, x.z);
        if (LEAPS.has(x.c.name)) {
          /* these clips fling out both arms and tuck in both legs: here the arms stay near the body, until a fall gets long, and a jump out of a run keeps the stride: his own recorded step, played slowly, or the run clip */ const w =
            smooth(x.w) * (x.c.name === 'fall' ? 1 - smooth((x.t - 0.35) / 0.6) : 1);
          this.sample(L.get(this.idle), this.idleT, 0.62 * w, L.arms, coarse);
          if (mv > 0) {
            if (T && sw >= 1) this.blend(T, 0.7 * mv * w);
            else this.sample(run, at(run), 0.7 * mv * w, null, coarse);
          }
        }
        if (x.w >= 1 && !x.out)
          for (let j = i - 1; j >= 0; j--)
            if (this.over[j].upper === x.upper) {
              this.over[j].done?.();
              this.over.splice(j, 1);
              i--;
            }
      }
    let whole = 1;
    if (this.steady > 0) for (const x of this.over) whole *= 1 - smooth(x.w);
    this.lapse = dt;
    this.calm += (this.steady * whole - this.calm) * (1 - Math.exp(-9 * dt));
    if (this.calm < 0.003 && this.steady <= 0) {
      this.calm = 0;
      this.fresh = true;
    }
    if (this.ease) {
      /* also how far his steps are from the place where the game has him: a clip knows nothing of that */ let o = 0;
      if (T) {
        o = (1 - cw) * sw;
        for (const x of this.over) if (!x.upper) o *= 1 - smooth(x.w);
        this.own = o;
      }
      const p = this.hipP,
        k = o * this.tall,
        x = T ? T.ox * k : 0,
        z = T ? T.oz * k : 0,
        a = T ? T.turn * o : 0;
      p[0] = this.px + x;
      p[1] = this.py;
      p[2] = this.pz + z;
      p[3] = a;
      this.ease.step(this.pose, p, dt);
      this.px = p[0] - x;
      this.py = p[1];
      this.pz = p[2] - z;
      this.turns = p[3] - a;
    } else this.turns = 0;
    this.moved();
    this.fk();
    if (T && this.own > 0.01 && !this.real) this.headUp(this.own * smooth((v - 0.8) / 1.6));
    if (this.tall > 1 && this.over.some((x) => LIFTS.has(x.c.name))) this.toes();
    if (Math.abs(this.shiftX) + Math.abs(this.shiftY) > 5e-4 && !T?.fours) this.shift(this.shiftX * this.bs, this.shiftY * this.bs, 0);
    /* before the steps get his feet back: a picture later both of them jumped for a moment as he stood up */ if (this.hunker <= 0.001) this.spots = null;
    if (this.footing?.step(this, dt)) this.was = null;
    else if (T && sw > 0.5) this.tread(T, dt);
    else if (this.heading !== null) this.plant(dt, v);
    else this.was = null;
    this.footing?.over(this, dt);
    const fours = !!T?.fours && sw > 0.5;
    if (!fours && (this.stance > 0 || this.set > 0.001)) this.stand(dt, v);
    if (this.onStep) this.footfall(dt, fours || leap || this.loose || !!this.limp || this.over.some((x) => !x.upper && x.w > 0.6));
    if (!fours && (this.ikOn > 0.01 || this.squat > 0.002)) this.feet(dt);
    if (this.step > 0.01) this.brace();
    if (this.hunker > 0.001) this.sinks(dt);
    if (this.kneel > 0.001) this.genuflect(dt);
    else if (!this.spots) this.under[0] = this.under[1] = 0;
    if (this.sink > 0.001) for (let i = 1; i < this.mp.length; i += 3) this.mp[i] -= this.sink * this.bs;
    this.sunken.lerp(this.below, 1 - Math.exp(-16 * dt));
    this.below.set(0, 0, 0);
    if (this.sunken.lengthSq() > 1e-6) this.shift(this.sunken.x, this.sunken.y, this.sunken.z);
    if (fours || this.four > 0) this.paws(dt, fours);
    if (this.pins === 1) {
      const p = this.key.Pelvis * 3;
      this.own3.fromArray(this.mp, p);
      va.copy(this.pinAt).sub(this.own3);
      if (p >= 0) for (let i = 0; i < this.mp.length; i++) this.mp[i] += i % 3 ? (i % 3 > 1 ? va.z : va.y) : va.x;
    }
    this.pins = this.pins === 1 ? 2 : 0;
    for (let i = 0; i < 2; i++) if (this.footW[i] > 0.01) this.rest(i);
    if (this.steps && this.plants < 2) this.steps.stance = null;
    this.plants = 0;
    if (this.folded || this.lapW) this.handsOn(dt);
    if (this.laps > 0.01) this.onThighs();
    if (this.handW[0] > 0.01) this.limb('L', this.handT[0], this.handW[0]);
    if (this.handW[1] > 0.01) this.limb('R', this.handT[1], this.handW[1]);
    for (let i = 0; i < 2; i++) if (this.handO[i].lengthSq() > 1e-6) this.led(i ? 'R' : 'L', this.handO[i]);
    if (T && !coarse && this.own > 0.01) this.loosely(v);
    if (this.atEase) this.rests(dt, v);
    this.bearing(dt, T);
    const his = this.palms.map((_, i) => this.glides(i, real));
    for (let i = 0; i < 2; i++)
      if (this.palms[i].body && this.palms[i].w > 0.01) this.along(i);
      else for (const o of this.goes[i]) o.set(0, 0, 0);
    for (let i = 0; i < 2; i++) if (this.palms[i].w > 0.01) this.touch(i);
    for (let i = 0; i < 2; i++) this.glided(i, his[i], real);
    this.limp?.(dt);
    this.limits?.check(real);
    if (!coarse && this.lod < 1) live(this, dt);
    mould(this);
    for (const c of [this.cloth, this.braid])
      if (this.lod < 1) c?.step(dt, this.mp, this.mq, this.root, this.heading);
      else c?.rest();
    this.footing?.saw(this);
    this.write();
    const own = this.bows;
    if (own) this.bend = this.bend < 0.002 ? 0 : this.bend * Math.exp(-9 * real);
    this.lease?.close();
    this.bowed = own ? this.bend : 0;
  }
  /** his weight over one leg or the other, and lower: metres to his left and up, over feet that stay */ shiftX = 0;
  shiftY = 0;
  /** the same for whoever looks out of his own eyes, told anew for each picture: his neck stays below them, however he bends */ readonly below = new THREE.Vector3();
  /** and how much of it there is now */ readonly sunken = new THREE.Vector3();
  private shift(x: number, y: number, z: number) {
    const k = this.key,
      mp = this.mp;
    if (k.L_Foot < 0 || k.L_Thigh < 0) return;
    for (let i = 0; i < 2; i++) sT[i].fromArray(mp, (i ? k.R_Foot : k.L_Foot) * 3);
    for (let i = 1; i < mp.length; i += 3) {
      mp[i - 1] += x;
      mp[i] += y;
      mp[i + 1] += z;
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L',
        f = k[`${s}_Foot`];
      this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], f, sT[i]);
      this.refk(f, -1);
    }
  }
  /** from ear to ear, seen from the head bone */ private ears: THREE.Vector3 | null = null;
  /** The body of a runner rocks and leans into a bend, his head stays level: neck and head take the tilt to the side back. */
  private headUp(w: number) {
    const h = this.key.Head,
      bones = this.def.bones;
    if (h < 0 || w < 0.01) return;
    if (!this.ears) {
      const q = new THREE.Quaternion();
      for (let i = h; i >= 0; i = bones[i].parent) q.premultiply(bones[i].quat);
      this.ears = new THREE.Vector3(1, 0, 0).applyQuaternion(q.premultiply(this.upright).invert());
    }
    const e = vd.copy(this.ears).applyQuaternion(qa.fromArray(this.mq, h * 4)),
      a = -Math.asin(Math.max(-1, Math.min(1, e.y))) * 0.85 * w,
      ax = ve.crossVectors(e, UP).normalize();
    this.turn('Neck', tR.setFromAxisAngle(ax, a * 0.5));
    this.turn('Head', tR);
  }
  /** each foot: how low it gets when it stands, its height in the last picture, in the air, seconds since it was last heard */ private soles = [0, 1].map(() => ({ base: 0, y: 0, up: false, ago: 9 }));
  /** Heard at most once in the time a foot needs to be lifted and set down again. */
  private treads(i: number) {
    const o = this.soles[i];
    if (o.ago < 0.2) return;
    o.ago = 0;
    o.up = false;
    this.onStep?.(i === 0);
  }
  /** A step is heard when the foot that was in the air comes down, whatever moves him: read from the pose itself, when it stops falling close to the ground. */
  private footfall(dt: number, none: boolean) {
    const k = this.key,
      s = this.bs * this.tall;
    if (k.L_Foot < 0 || k.L_Toe0 < 0 || dt <= 0) return;
    for (let i = 0; i < 2; i++) {
      const o = this.soles[i],
        y = Math.min(this.mp[(i ? k.R_Foot : k.L_Foot) * 3 + 1] / s - 0.095, this.mp[(i ? k.R_Toe0 : k.L_Toe0) * 3 + 1] / s),
        falls = (o.y - y) / dt;
      o.y = y;
      o.ago += dt;
      o.base = none ? y : Math.min(y, o.base + 0.04 * dt);
      if (none) o.up = false;
      else if (y > o.base + 0.045) o.up = true;
      if (o.up && (y < o.base + 0.008 || (y < o.base + 0.02 && falls < 0.35))) this.treads(i);
    }
  }
  private give = (k: KeyBone, q: THREE.Quaternion) => {
    const i = this.key[k];
    if (i >= 0) (this.mods[i] ??= new THREE.Quaternion()).premultiply(q);
  };
  private mod(k: KeyBone, q: THREE.Quaternion) {
    const i = this.key[k];
    if (i < 0) return;
    (this.mods[i] ??= new THREE.Quaternion()).copy(q);
  }
  private lay = (k: KeyBone, q: THREE.Quaternion) => this.mod(k, q);
  /** Near enough to see him breathe: the chest gets deeper, and the shoulders are let go again when he is far. */
  private breathe(dt: number, on: boolean) {
    if (on) this.vital.step(dt, this.speed);
    else if (this.fine) for (const k of SHOULDERS) this.mod(k, qa.identity());
    const g = this.girth,
      b = this.def.girth;
    if (g && b && (on || this.fine)) {
      const i = this.key.Spine2 * 3 + DEEP,
        j = this.key.Spine1 * 3 + DEEP,
        w = on ? this.vital.swell : 1;
      g[i] = b[i] * w;
      g[j] = b[j] * (1 + (w - 1) * 0.6);
    }
    this.fine = on;
  }
  /** How far the back leans forward with the chest turned like this, radians. */
  private leans(chest: THREE.Quaternion) {
    const d = va.fromArray(this.def.flat!.pos, this.key.Neck * 3).applyQuaternion(chest);
    return Math.atan2(d.z, d.y);
  }
  /** The swing of the chest about its average is taken back above the waist (the thighs hang on Spine), that of the collar bones where they are; the head keeps its own way. */
  private settle(root: THREE.Quaternion) {
    const { li, pose, mean } = this,
      is = tQ.setFromAxisAngle(UP, -this.aside).multiply(root); /* the turn of the legs is taken back in the spine already */
    for (const j of [this.hip, this.key.Spine, this.key.Spine1, this.key.Spine2]) if (li[j] >= 0) is.multiply(qa.fromArray(pose, li[j] * 4));
    const f = this.fresh ? 1 : 1 - Math.exp(-this.lapse / 0.7);
    mean.slerp(is, f);
    GIRDLE.forEach((k, i) => {
      const j = li[this.key[k]] * 4;
      if (j < 0) return;
      qa.fromArray(pose, j);
      this.girdle[i].slerp(qa, f);
      qa.slerp(this.girdle[i], this.calm).toArray(pose, j);
    });
    this.fresh = false;
    const low = Math.min(1, this.crouch + this.squat * 8) /* bent knees need a bent back */,
      upright = Math.max(-0.4, Math.min(0.3, UPRIGHT - this.leans(mean))) * this.calm * (1 - low),
      back = is.invert().premultiply(mean).premultiply(qa.setFromAxisAngle(X, upright));
    if (back.w < 0) back.set(-back.x, -back.y, -back.z, -back.w);
    const far = 2 * Math.acos(Math.min(1, back.w)),
      w = this.calm * Math.min(1, 0.6 / Math.max(far, 1e-4)); /* never more than he can turn in the waist */
    qa.identity().slerp(back, w / 2);
    for (const k of SPINE) this.give(k, qa);
    qa.identity().slerp(back.invert(), w / 2);
    this.give('Neck', qa);
    this.give('Head', qa);
  }
  private fk() {
    const { mp, mq, lq, li, pose } = this;
    const yaw = (w: number) => qa.setFromAxisAngle(UP, this.lookYaw * w);
    const side = va.set(Math.cos(this.lookYaw), 0, -Math.sin(this.lookYaw)),
      up = this.lookPitch + this.chin * this.stepW;
    /* bending low he folds in the hips, as recorded: the pelvis takes over what the small of his back can't */ const low = this.bend * 0.45,
      hips = low * smooth((this.bend - 0.25) / 0.45);
    this.mod('Pelvis', qa.setFromAxisAngle(X, hips));
    this.mod('Spine', qa.setFromAxisAngle(X, low - hips));
    this.mod(
      'Spine1',
      qa
        .setFromAxisAngle(UP, -(this.legYaw + this.aside) * 0.55 + this.lookYaw * 0.1 + this.twist * 0.5)
        .premultiply(qb.setFromAxisAngle(X, this.bend * 0.35 + this.stoop * 0.6)),
    );
    this.mod(
      'Spine2',
      qa
        .setFromAxisAngle(UP, -(this.legYaw + this.aside) * 0.45 + this.lookYaw * 0.12 + this.twist * 0.5)
        .premultiply(qb.setFromAxisAngle(X, this.aimPitch + this.bend * 0.2 + this.stoop * 0.4)),
    );
    this.mod('Neck', yaw(0.33).premultiply(qb.setFromAxisAngle(side, -up * 0.35 - this.stoop * 0.5)));
    this.mod('Head', yaw(0.45).premultiply(qb.setFromAxisAngle(side, -up * 0.65)));
    for (let i = 0; i < 2; i++) {
      const t = this.kick[i],
        s = i ? 'R' : 'L',
        on = t > 0 && t < 1;
      /* the thighs hang on Spine: they stay where they are when he bends, or his feet leave the ground behind him */ this.mod(
        `${s}_Thigh` as KeyBone,
        qa.setFromAxisAngle(X, (on ? swing(t, 0.55, -0.95) : 0) - this.bend * 0.45),
      );
      this.mod(`${s}_Calf` as KeyBone, on ? qa.setFromAxisAngle(X, swing(t, 0.75, 0.1)) : qa.identity());
    }
    if (Math.abs(this.tilt) + Math.abs(this.thrown) + Math.abs(this.rights) > 1e-4) {
      for (const [k, w, t, l] of [
        ['Spine', 0.45, 0.45, 0.1],
        ['Spine1', 0.35, 0.35, 0.05],
        ['Spine2', 0.2, 0.2, 0.05],
        ['Neck', -0.25, -0.4, 0.35],
        ['Head', -0.25, -0.45, 0.45],
      ] as const)
        this.give(k, qb.setFromAxisAngle(Z, this.tilt * w + this.thrown * t + this.rights * l));
    }
    this.jolt.bend(this.give);
    if (this.fine) this.vital.bend(this.give, this.lay);
    /* in a bend the chest rights itself a little and the head keeps level */ if (Math.abs(this.roll) > 0.01)
      for (const [k, w] of [
        ['Spine1', 0.15],
        ['Spine2', 0.15],
        ['Neck', 0.25],
        ['Head', 0.25],
      ] as const)
        this.give(k, qb.setFromAxisAngle(Z, -this.roll * w));
    // whole body: walking direction, then lean about the feet
    qc.setFromAxisAngle(Z, this.roll)
      .multiply(qb.setFromAxisAngle(X, this.pitch * (1 - this.step)))
      .multiply(qa.setFromAxisAngle(UP, this.legYaw + this.aside));
    const T = this.steps,
      own = this.own;
    if (T && (own > 0 || this.turns)) qc.multiply(qa.setFromAxisAngle(UP, T.turn * own + this.turns));
    const bp = vb.copy(this.bp).applyQuaternion(qc),
      bq = qc.multiply(this.bq),
      s = this.bs;
    if (T) {
      bp.x += T.ox * s * own * this.tall;
      bp.z += T.oz * s * own * this.tall;
    }
    if (this.calm > 0) this.settle(bq);
    // place and turn of every bone from its parent, in plain numbers: this runs for 80 bones of everybody in sight
    const { parent, pos } = this.def.flat!,
      hip = this.hip,
      mods = this.mods,
      nape = this.nape,
      neck = this.key.Neck,
      head = this.key.Head,
      n = this.body;
    for (let i = 0, o = 0, h = 0; i < n; i++, o += 4, h += 3) {
      const l = li[i] * 4;
      if (l >= 0) {
        lq[o] = pose[l];
        lq[o + 1] = pose[l + 1];
        lq[o + 2] = pose[l + 2];
        lq[o + 3] = pose[l + 3];
      }
      const p = parent[i],
        k = p * 4,
        r = p * 3,
        top = p < 0,
        /* the shoulders hang on the neck bone: where it is only bent to look somewhere they stay behind */ free = p === neck && i !== head && mods[neck],
        ax = top ? bq.x : free ? nape.x : mq[k],
        ay = top ? bq.y : free ? nape.y : mq[k + 1],
        az = top ? bq.z : free ? nape.z : mq[k + 2],
        aw = top ? bq.w : free ? nape.w : mq[k + 3];
      let x = pos[h],
        y = pos[h + 1],
        z = pos[h + 2];
      if (i === hip) {
        x += this.px;
        y += this.py;
        z += this.pz;
      }
      x *= s;
      y *= s;
      z *= s;
      const tx = 2 * (ay * z - az * y),
        ty = 2 * (az * x - ax * z),
        tz = 2 * (ax * y - ay * x);
      mp[h] = (top ? bp.x : mp[r]) + x + aw * tx + ay * tz - az * ty;
      mp[h + 1] = (top ? bp.y : mp[r + 1]) + y + aw * ty + az * tx - ax * tz;
      mp[h + 2] = (top ? bp.z : mp[r + 2]) + z + aw * tz + ax * ty - ay * tx;
      const bx = lq[o],
        by = lq[o + 1],
        bz = lq[o + 2],
        bw = lq[o + 3],
        m = mods[i];
      let u = ax * bw + aw * bx + ay * bz - az * by,
        v = ay * bw + aw * by + az * bx - ax * bz,
        w = az * bw + aw * bz + ax * by - ay * bx,
        e = aw * bw - ax * bx - ay * by - az * bz;
      if (m) {
        if (i === neck) nape.set(u, v, w, e).normalize();
        const a = m.x,
          b = m.y,
          c = m.z,
          d = m.w,
          u0 = u,
          v0 = v,
          w0 = w;
        u = a * e + d * u0 + b * w0 - c * v0;
        v = b * e + d * v0 + c * u0 - a * w0;
        w = c * e + d * w0 + a * v0 - b * u0;
        e = d * e - a * u0 - b * v0 - c * w0;
      }
      const f = 1 / Math.sqrt(u * u + v * v + w * w + e * e || 1);
      mq[o] = u * f;
      mq[o + 1] = v * f;
      mq[o + 2] = w * f;
      mq[o + 3] = e * f;
    }
  }
  /** Bones below i, without those below `end`. */
  private chain(i: number, end: number) {
    const k = i * 256 + end,
      c = (this.def.chains ??= new Map<number, Int16Array>());
    let l = c.get(k);
    if (!l) {
      const cut = new Set(this.kids[end]);
      c.set(k, (l = this.kids[i].filter((j) => !cut.has(j))));
    }
    return l;
  }
  /** Re-runs the chain below a bone; `keep` holds its own rotation. With `end` it stops there: the fingers and toes come last, once, when the hand or the foot has its place. */
  refk(i: number, keep: number, end = -1) {
    const { mp, mq, lq, bs: s } = this,
      { parent, pos } = this.def.flat!;
    for (const j of end < 0 ? this.kids[i] : this.chain(i, end)) {
      const p = parent[j],
        k = p * 4,
        r = p * 3,
        h = j * 3,
        ax = mq[k],
        ay = mq[k + 1],
        az = mq[k + 2],
        aw = mq[k + 3],
        x = pos[h] * s,
        y = pos[h + 1] * s,
        z = pos[h + 2] * s,
        tx = 2 * (ay * z - az * y),
        ty = 2 * (az * x - ax * z),
        tz = 2 * (ax * y - ay * x);
      mp[h] = mp[r] + x + aw * tx + ay * tz - az * ty;
      mp[h + 1] = mp[r + 1] + y + aw * ty + az * tx - ax * tz;
      mp[h + 2] = mp[r + 2] + z + aw * tz + ax * ty - ay * tx;
      if (j === keep) continue;
      const o = j * 4,
        bx = lq[o],
        by = lq[o + 1],
        bz = lq[o + 2],
        bw = lq[o + 3];
      mq[o] = ax * bw + aw * bx + ay * bz - az * by;
      mq[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
      mq[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
      mq[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
    }
  }
  /** The turn of each bone against its parent, read back from the finished pose. */
  settled(i: number) {
    const { mq, lq } = this;
    for (const j of [i, ...this.kids[i]]) {
      const p = this.def.bones[j].parent;
      if (p >= 0)
        qb.fromArray(mq, p * 4)
          .invert()
          .multiply(qa.fromArray(mq, j * 4))
          .toArray(lq, j * 4);
    }
  }
  /** the neck before he looks anywhere */ private nape = new THREE.Quaternion();
  /** Turns a bone of the finished pose with all that hangs on it, in model space; the neck takes only the head along, not the shoulders. */
  turn(k: KeyBone, by: THREE.Quaternion) {
    const i = this.key[k];
    if (i < 0) return;
    this.settled(i);
    qa.fromArray(this.mq, i * 4)
      .premultiply(by)
      .normalize()
      .toArray(this.mq, i * 4);
    if (k === 'Neck') {
      const { mp, mq, lq, bs } = this,
        h = this.key.Head;
      if (h < 0) return;
      qa.fromArray(mq, i * 4);
      va.fromArray(this.def.flat!.pos, h * 3)
        .multiplyScalar(bs)
        .applyQuaternion(qa);
      for (let j = 0; j < 3; j++) mp[h * 3 + j] = mp[i * 3 + j] + va.getComponent(j);
      qa.multiply(qb.fromArray(lq, h * 4)).toArray(mq, h * 4);
      this.refk(h, -1);
    } else this.refk(i, -1);
  }
  /** Two-bone reach: root a, middle b, end c go to target t. The end keeps its own rotation; what hangs on it (fingers, toes) is left to the caller: refk(c, -1). */
  /** where the elbows point when the hands hold handlebars, 0 = as in the clip */ elbows = 0;
  /** the shoulders follow the handlebars, radians */ twist = 0;
  /** 0..1: the chest no longer turns and rocks with his steps, as when both hands carry something heavy; set by `Held` */ steady = 0;
  /** the same, eased, and where the chest points on average */ private calm = 0;
  private mean = new THREE.Quaternion();
  private girdle = [new THREE.Quaternion(), new THREE.Quaternion()];
  private fresh = true;
  private lapse = 0;
  solve(a: number, b: number, c: number, t: THREE.Vector3, knee = false, side = 0, out: THREE.Vector3 | null = null) {
    const { mp, mq, lq } = this;
    const A = sA.fromArray(mp, a * 3),
      Bm = sB.fromArray(mp, b * 3),
      C = sC.fromArray(mp, c * 3);
    const l1 = A.distanceTo(Bm),
      l2 = Bm.distanceTo(C);
    const d = sD.copy(t).sub(A);
    const dl = Math.min(d.length(), (l1 + l2) * 0.998);
    if (dl < 0.05) return;
    d.normalize();
    const ca = Math.min(1, Math.max(-1, (l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl)));
    const pole = sP.copy(Bm).sub(A);
    if (knee && out) pole.copy(out);
    else if (knee) pole.set(0, d.z, -d.y); /* forward under him, up when the leg goes ahead: never a flip */
    else if (a === this.key.L_Thigh || a === this.key.R_Thigh) {
      /* the knee bends the way it does in the clip, seen from the old line to the foot: measured from the new one it could bend backwards */ ve.copy(C)
        .sub(A)
        .normalize();
      pole.addScaledVector(ve, -pole.dot(ve));
      pole.z += 0.03 * this.bs;
    } else if (out) pole.copy(out);
    else if (side) pole.normalize().lerp(ve.set(side * 0.75, -0.8, -0.35), this.elbows);
    pole.addScaledVector(d, -pole.dot(d));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(d, -d.z);
    pole.normalize();
    const nb = sN
        .copy(A)
        .addScaledVector(d, l1 * ca)
        .addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca)),
      nc = sM.copy(A).addScaledVector(d, dl);
    qc.setFromUnitVectors(vd.copy(Bm).sub(A).normalize(), ve.copy(nb).sub(A).normalize());
    const e = C.sub(Bm).applyQuaternion(qc).normalize();
    const pa = this.def.bones[a].parent;
    qa.fromArray(mq, a * 4)
      .premultiply(qc)
      .normalize()
      .toArray(mq, a * 4);
    if (pa >= 0)
      qb.fromArray(mq, pa * 4)
        .invert()
        .multiply(qa)
        .toArray(lq, a * 4);
    this.refk(a, c, c);
    qc.setFromUnitVectors(e, ve.copy(nc).sub(nb).normalize());
    qa.fromArray(mq, b * 4)
      .premultiply(qc)
      .normalize()
      .toArray(mq, b * 4);
    /* a second reach in the same frame starts from here */ qb.fromArray(mq, this.def.bones[b].parent * 4)
      .invert()
      .multiply(qa)
      .toArray(lq, b * 4);
    this.refk(b, c, c);
  }
  /** Feet stay where they were set down. While he walks, a foot on the ground is held to its spot until the step lifts it. When he stands or turns, a foot too far from its place under the body is lifted and set down there, one after the other. */
  private plant(dt: number, v: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      h = this.heading!,
      H = this.held,
      mp = this.mp;
    if (F[0] < 0 || k.L_Thigh < 0 || dt <= 0) return;
    const P = this.root.position,
      S = this.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      turn = this.was === null ? 0 : wrap(h - this.was);
    this.spin += (turn / dt - this.spin) * (1 - Math.exp(-12 * dt));
    const fresh = this.was === null || Math.hypot(P.x - this.wasX, P.z - this.wasZ) > 0.6;
    this.was = h;
    this.wasX = P.x;
    this.wasZ = P.z;
    const loose = this.loose || this.over.some((x) => !x.upper && !x.out && !/^(talk|listen|idle)/.test(x.c.name)),
      go = v > 0.35,
      base = this.lib.ankle * this.bs;
    let sink = 0,
      any = false;
    for (let i = 0; i < 2; i++) {
      const f = F[i] * 3,
        x = mp[f],
        z = mp[f + 2],
        wx = P.x + (x * c + z * s) * S,
        wz = P.z + (z * c - x * s) * S,
        o = H[i];
      if (fresh) {
        o.x = o.z = o.a = 0;
        o.on = false;
        o.t = 1;
      }
      if (o.on && o.t >= 1) {
        o.x = o.px - wx;
        o.z = o.pz - wz;
        o.a = wrap(o.pa - h);
      }
      if (loose || (go && mp[f + 1] > base + 0.03 * this.bs)) {
        const e = Math.exp(-(loose ? 14 : 10) * dt);
        o.x *= e;
        o.z *= e;
        o.a *= e;
        o.on = false;
        o.t = 1;
      } else {
        const d = Math.hypot(o.x, o.z),
          lim = go ? Math.max(0.05, 0.34 - 0.1 * v) : 0.42;
        if (d > lim) {
          o.x *= lim / d;
          o.z *= lim / d;
        }
        o.a = Math.max(-0.9, Math.min(0.9, o.a));
      }
      o.wx = wx;
      o.wz = wz;
    }
    if (!go && !loose && H[0].t >= 1 && H[1].t >= 1) {
      const need = H.map((o) => Math.hypot(o.x, o.z) + Math.abs(o.a) * 0.2),
        i = need[0] > need[1] ? 0 : 1,
        o = H[i],
        far = Math.hypot(o.x, o.z),
        a = Math.abs(o.a);
      if (far > 0.05 || a > 0.38 || (a > 0.1 && Math.abs(this.spin) < 0.25)) {
        o.t = 0;
        o.sx = o.x;
        o.sz = o.z;
        o.sa = o.a;
      }
    }
    for (const o of H) {
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt / (0.24 + 0.2 * Math.hypot(o.sx, o.sz)));
        const e = 1 - smooth(o.t);
        o.x = o.sx * e;
        o.z = o.sz * e;
        o.a = o.sa + (Math.max(-0.3, Math.min(0.3, this.spin * 0.12)) - o.sa) * (1 - e);
        if (o.t >= 1 && (Math.abs(this.spin) > 0.6 || Math.hypot(o.sx, o.sz) > 0.12)) this.treads(o === H[0] ? 0 : 1);
      }
      if (!loose && o.t >= 1) {
        if (!go || mp[F[o === H[0] ? 0 : 1] * 3 + 1] <= base + 0.03 * this.bs) {
          o.on = true;
          o.px = o.wx + o.x;
          o.pz = o.wz + o.z;
          o.pa = h + o.a;
        }
      }
      const d = Math.hypot(o.x, o.z);
      sink = Math.max(sink, d * d * 0.6);
      if (d > 0.002 || Math.abs(o.a) > 0.004 || o.t < 1) any = true;
    }
    if (!any) return;
    for (let i = 0; i < 2; i++) sT[i].fromArray(mp, F[i] * 3);
    if (sink > 0.001) for (let i = 1; i < mp.length; i += 3) mp[i] -= sink / S;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        t = sT[i],
        n = i ? 'R' : 'L';
      t.x += (o.x * c - o.z * s) / S;
      t.z += (o.x * s + o.z * c) / S;
      if (o.t < 1) t.y += Math.sin(Math.PI * o.t) * (0.045 + 0.08 * Math.hypot(o.sx, o.sz)) * this.bs;
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], t);
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(tR.setFromAxisAngle(UP, o.a))
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** Walks with recorded steps instead of the few walking clips. */ steps: Steps | null = null;
  private stepBone: Int16Array | null = null;
  /** off: back to the clips, for people who only stand there; it takes a third of a second either way */ stepping = true;
  private stepW = 1;
  private kept: Float32Array | null = null;
  /** how much of the pose is theirs: less while a clip moves the whole body */ private own = 0;
  /** where the way leads: place (x, z) and direction in the world at each of Steps.times; without it he goes on as he does now */ foresee:
    ((ahead: Float32Array) => void) | null = null;
  /** the legs turned towards the way under a chest that stays, radians */ private aside = 0;
  private lastX = 0;
  private lastZ = 0;
  private vx = 0;
  private vz = 0;
  /** how much longer his steps are than the recorded ones, eased */ private warp = 0;
  /** seconds he has stood on both feet */ private standT = 0;
  private lock = [0, 1].map(() => ({
    on: false,
    lost: false,
    far: 1,
    px: 0,
    pz: 0,
    x: 0,
    z: 0,
    was: false,
    /* where the ball of his foot was, how high it is when he stands on it, and how much it is lifted */ wx: 0,
    wz: 0,
    low: 0,
    up: 0,
  }));
  /** A real man's recording leads him: nothing is laid over it. */
  private get real() {
    return this.steps instanceof Lead && this.steps.shows;
  }
  private follow(T: Steps, dt: number) {
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    const P = this.root.position,
      h = this.heading ?? this.root.rotation.y,
      S = this.bs * this.root.scale.y * this.tall,
      k = 1 - Math.exp(-20 * dt);
    if (this.still) {
      const f = Math.exp(-8 * dt),
        c = Math.cos(h),
        s = Math.sin(h),
        x = P.x / S,
        z = P.z / S;
      T.x = x + (T.ox * c + T.oz * s) * f;
      T.z = z + (T.oz * c - T.ox * s) * f;
      T.yaw = h + T.turn * f;
      for (let i = 0; i < T.ahead.length; i += 3) {
        T.ahead[i] = x;
        T.ahead[i + 1] = z;
        T.ahead[i + 2] = h;
      }
      this.vx = this.vz = 0;
      this.lastX = P.x;
      this.lastZ = P.z;
      T.update(dt, x, z, h, 0);
      return;
    }
    if (dt > 0) {
      const x = (P.x - this.lastX) / dt,
        z = (P.z - this.lastZ) / dt;
      if (Math.hypot(x, z) < 20) {
        this.vx += (x - this.vx) * k;
        this.vz += (z - this.vz) * k;
      }
    }
    this.lastX = P.x;
    this.lastZ = P.z;
    if (this.real) {
      this.aside *= Math.exp(-11 * dt);
      T.exact = false;
      T.update(dt, P.x / S, P.z / S, h, Math.hypot(this.vx, this.vz) / S);
      return;
    }
    if (this.foresee) this.foresee(T.ahead);
    else T.drift(P.x, P.z, h, this.vx, this.vz, this.spin);
    const A = T.ahead;
    for (let i = 0; i < A.length; i += 3) {
      A[i] /= S;
      A[i + 1] /= S;
    }
    /* nobody runs sideways: when he goes quicker than side steps carry him, the legs turn towards the way and the chest stays */
    const v = Math.hypot(this.vx, this.vz) / S,
      way = v > 0.5 ? wrap(Math.atan2(this.vx, this.vz) - h) : 0,
      off = Math.abs(way) < 1.9 ? way : wrap(way + Math.PI),
      to = Math.max(-1.3, Math.min(1.3, off)) * smooth((v - 2.8) / 0.7) * (this.crouch > 0.5 ? 0 : 1);
    this.aside += (Math.abs(way) < 0.35 ? -this.aside : to - this.aside) * (1 - Math.exp(-11 * dt));
    if (Math.abs(this.aside) < 0.01) this.aside = 0;
    for (let i = 2; i < A.length; i += 3) A[i] += this.aside;
    T.exact = this.still || this.over.some((x) => !x.upper && !x.out);
    T.update(dt, P.x / S, P.z / S, h + this.aside, v);
    if (this.aside) {
      const c = Math.cos(this.aside),
        s = Math.sin(this.aside),
        x = T.ox;
      T.ox = x * c + T.oz * s;
      T.oz = T.oz * c - x * s;
    }
  }
  /** A foot that stands stays where it came down; the ball of the foot is what holds it, so the heel can lift. */
  private tread(T: Steps, dt: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      h = this.heading!,
      mp = this.mp;
    if (F[0] < 0 || O[0] < 0 || k.L_Thigh < 0 || dt <= 0) return;
    const P = this.root.position,
      S = this.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      busy = this.loose || this.still || this.kneel > 0.05 || this.crouch > 0.5 || this.over.some((x) => !x.upper && !x.out);
    if (this.spots) return;
    // longer or shorter steps than recorded: both feet move along his way, seen from the hips, and the hips come down a little so that the legs reach
    this.warp += ((busy ? 0 : T.stride - 1) - this.warp) * (1 - Math.exp(-14 * dt));
    const st = this.warp;
    if (Math.abs(st) > 0.004) {
      const ct = Math.cos(T.turn + this.aside),
        sn = Math.sin(T.turn + this.aside),
        dx = T.dx * ct + T.dz * sn,
        dz = T.dz * ct - T.dx * sn,
        hp = this.hip * 3,
        hx = mp[hp],
        hz = mp[hp + 2],
        down = Math.max(0, st) * 0.14 * this.bs;
      for (let i = 0; i < 2; i++) {
        const f = F[i] * 3,
          far = ((mp[f] - hx) * dx + (mp[f + 2] - hz) * dz) * st;
        sT[i].set(mp[f] + dx * far, mp[f + 1], mp[f + 2] + dz * far);
      }
      if (down > 0) for (let i = 1; i < mp.length; i += 3) mp[i] -= down;
      for (let i = 0; i < 2; i++) {
        const n = i ? 'R' : 'L';
        this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i]);
        this.refk(F[i], -1);
      }
    }
    for (let i = 0; i < 2; i++) {
      const o = this.lock[i],
        t = O[i] * 3,
        x = mp[t],
        z = mp[t + 2],
        wx = P.x + (x * c + z * s) * S,
        wz = P.z + (z * c - x * s) * S,
        on = T.down[i] && !busy;
      if (on && !o.was) o.lost = false;
      o.was = on;
      /* the recording has changed and it stands there, but his own foot is still on its way down */ if (on && !o.on && !o.lost && (!this.real || mp[t + 1] * S < 0.07)) {
        o.on = true;
        o.px = wx + o.x;
        o.pz = wz + o.z;
      }
      if (!on) o.on = false;
      if (o.on) {
        o.x = o.px - wx;
        o.z = o.pz - wz;
        const d = Math.hypot(o.x, o.z),
          /* one foot steps after the other: while the first is on its way the second waits, as far as his leg reaches */ other = this.lock[1 - i];
        if (d > (T.leads || this.real ? 0.3 : other.lost && this.speed < 1.5 && Math.hypot(other.x, other.z) > 0.05 ? 0.42 : 0.2)) {
          o.on = false;
          o.lost = true;
          o.far = d;
          if (d > 0.6) o.x = o.z = 0;
        }
      } else {
        const e = Math.exp(-(busy ? 20 : this.real && this.speed < 0.3 ? 8 : 13) * dt);
        o.x *= e;
        o.z *= e;
        if (o.lost && this.speed < 2.5 && Math.hypot(o.x, o.z) < 0.02) o.lost = false; /* the quick step is made: he stands on it again */
      }
    }
    // he has come to a stand with his feet too close or across: one after the other they step to where he stands well
    const [l, r] = this.lock;
    this.standT = l.on && r.on && this.speed < 0.15 ? this.standT + dt : 0;
    if (this.standT > 0.18) {
      const o = Math.hypot(l.x, l.z) > Math.hypot(r.x, r.z) ? l : r,
        d = Math.hypot(o.x, o.z);
      if (d > 0.12 && (!this.real || d > 0.25 || this.badly(O))) {
        o.on = false;
        o.lost = true;
        o.far = d;
      }
    }
    const slow = busy || this.real ? 0 : 1 - smooth((this.speed - 3) / 0.8),
      ball = this.real ? this.ball * this.bs : 0;
    for (let i = 0; i < 2; i++) {
      const o = this.lock[i],
        d = Math.hypot(o.x, o.z),
        y = O[i] * 3,
        wx = P.x + (mp[y] * c + mp[y + 2] * s) * S + o.x,
        wz = P.z + (mp[y + 2] * c - mp[y] * s) * S + o.z,
        way = Math.hypot(wx - o.wx, wz - o.wz) / dt;
      o.wx = wx;
      o.wz = wz;
      if (o.on) o.low += (mp[y + 1] - o.low) * (1 - Math.exp(-10 * dt));
      /* what moves over the ground is off the ground: in the short steps of a tap the recordings let it drag */ const want =
        this.real && T.down[i] && !busy
          ? Math.max(-0.07, Math.min(0.09, ball - mp[y + 1])) /* the weight goes from one recording to another: what is left of the old one must not press him into the ground */
          : o.on || way > 20
            ? 0
            : /* he stands, and a foot goes back to where the recording has it: a step, not a slide */ this.real && !busy && this.speed < 0.6
              ? smooth((d - 0.03) / 0.05) * Math.max(0, 0.06 - mp[y + 1] + o.low)
              : slow * smooth((way - 0.3) / 1.2) * Math.max(0, 0.075 / S - mp[y + 1] + o.low);
      o.up += (want - o.up) * (1 - Math.exp(-(want > o.up ? 30 : 16) * dt));
      if (this.real && T.down[i] && !busy) o.up = Math.max(o.up, ball - 0.006 - mp[y + 1]);
      if (d < 0.001 && Math.abs(o.up) < 0.002) continue;
      const n = i ? 'R' : 'L',
        t = sT[i].fromArray(mp, F[i] * 3);
      t.y += o.up;
      if (o.lost && T.down[i] && !busy)
        t.y += Math.max(0, (1.2 * d * Math.max(0, 1 - d / o.far)) / S - o.up); /* a foot that has to come along is lifted, not dragged */
      t.x += (o.x * c - o.z * s) / S;
      t.z += (o.x * s + o.z * c) / S;
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], t);
      this.refk(F[i], -1);
    }
  }
  /** how high the ball of the foot is over a flat sole */ get ball() {
    if (this.balls !== null) return this.balls;
    qb.identity();
    for (let b = this.key.L_Foot; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
    return (this.balls = this.lib.ankle + va.fromArray(this.def.flat!.pos, this.key.L_Toe0 * 3).applyQuaternion(qb).y);
  }
  private balls: number | null = null;
  /** He stands with his feet across, too close or too far apart. */
  private badly(O: number[]) {
    const mp = this.mp,
      [l, r] = this.lock,
      S = this.root.scale.y || 1,
      a = this.heading! + (this.steps?.turn ?? 0),
      dx = (mp[O[0] * 3] - mp[O[1] * 3]) * S,
      dz = (mp[O[0] * 3 + 2] - mp[O[1] * 3 + 2]) * S,
      c = Math.cos(this.heading!),
      s = Math.sin(this.heading!),
      x = dx * c + dz * s + l.x - r.x,
      z = dz * c - dx * s + l.z - r.z,
      across = x * Math.cos(a) - z * Math.sin(a),
      along = x * Math.sin(a) + z * Math.cos(a);
    return across < 0.12 || across > 0.5 || Math.abs(along) > 0.4;
  }
  /** On the move his hips come down only by what his leg is too short for the lower ground, so he does not run uphill in a crouch. */
  private lacks(i: number) {
    const s = i ? 'R' : 'L',
      A = sA.fromArray(this.mp, this.key[`${s}_Thigh`] * 3),
      B = sB.fromArray(this.mp, this.key[`${s}_Calf`] * 3),
      C = sC.fromArray(this.mp, this.key[`${s}_Foot`] * 3),
      l = (A.distanceTo(B) + B.distanceTo(C)) * 0.985,
      down = Math.sqrt(Math.max(0, l * l - (A.x - C.x) ** 2 - (A.z - C.z) ** 2)),
      over = A.y - C.y - down;
    return (Math.max(0, over - this.fy[i]) - Math.max(0, over)) * (1 - smooth((C.y - 0.12) / 0.25));
  }
  /** how far each heel is up because the leg is too short for the step, m */ private tip = [0, 0];
  /** The heel goes up by `up` and the ball of the foot stays: moves the ankle `t` there and says by what angle the foot turns. */
  private rise(f: number, o: number, up: number, t: THREE.Vector3) {
    va.fromArray(this.mp, o * 3).sub(vb.fromArray(this.mp, f * 3));
    const h = Math.hypot(va.x, va.z),
      l = va.length();
    if (h < 0.02) return 0;
    const was = Math.asin(-va.y / l),
      a = Math.max(0, Math.asin(Math.min(0.9, up / l - va.y / l)) - was),
      on = (h - l * Math.cos(was + a)) / h;
    t.x += va.x * on;
    t.z += va.z * on;
    t.y += l * Math.sin(was + a) + va.y;
    this.axis.set(va.z / h, 0, -va.x / h);
    return a;
  }
  private axis = new THREE.Vector3();
  /** The foot turns by it, its toes stay flat. */
  private ontoes(f: number, o: number, a: number) {
    const q = this.mq;
    qa.fromArray(q, f * 4).premultiply(qc.setFromAxisAngle(this.axis, a)).toArray(q, f * 4);
    this.refk(f, -1);
    qa.fromArray(q, o * 4).premultiply(qc.invert()).toArray(q, o * 4);
  }
  /** how far each foot is pressed down, m: where he stands still, a recording holds one foot or both up to 4 cm over the ground. Both: the body comes down; one: its leg stretches */ private press = [0, 0];
  private feet(dt: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot];
    if (F[0] < 0 || k.L_Thigh < 0) return;
    const e = 1 - Math.exp(-14 * dt),
      w = this.ikOn;
    const W = Math.min(1, w * 1.55),
      still = this.real && !this.planned ? w * (1 - smooth(this.speed / 0.3)) : 0;
    let steep = 0,
      off = 0;
    for (let i = 0; i < 2; i++) {
      const o = this.footOff[i],
        q = this.footIn[i];
      const sure = this.planned ? 1 : e;
      o.x += (q.x - o.x) * sure;
      o.z += (q.z - o.z) * sure;
      off += Math.abs(o.x) + Math.abs(o.z);
      /* the hillside is followed at once, wherever the foot is in its step: eased, it hung 10 cm behind the ground on every way uphill. Only what sticks out of it, a stair, is eased */
      const n = this.footN[i],
        g = this.hill[i],
        at = F[i] * 3;
      g.x += (-n.x / n.y - g.x) * e;
      g.z += (-n.z / n.y - g.z) * e;
      steep = Math.max(steep, Math.hypot(g.x, g.z));
      const slope = g.x * this.mp[at] + g.z * this.mp[at + 2],
        to = (Math.max(-0.45, Math.min(0.45, this.footY[i])) - slope) * w;
      g.y += (to - g.y) * (this.planned ? 1 : to > g.y ? 1 - Math.exp(-22 * dt) : e); /* up onto a stair quicker than down from it */
      this.fy[i] = slope * W + g.y;
      const up = still > 0 && this.lock[i].on ? Math.min(this.mp[at + 1] - this.lib.ankle * this.bs, this.mp[k[i ? 'R_Toe0' : 'L_Toe0'] * 3 + 1] - this.ball) : 0;
      this.press[i] += (Math.max(0, Math.min(0.06, up)) * still - this.press[i]) * e;
    }
    const both = Math.min(this.press[0], this.press[1]);
    let want = Math.max(-0.4, Math.min(0, this.fy[0], this.fy[1]));
    const go = this.planned ? 1 : smooth((this.speed - 0.6) / 1.2) * smooth(steep / 0.2);
    for (let i = 0; i < 2; i++) this.tip[i] += ((this.planned ? Math.min(0.1, this.lacks(i)) : 0) - this.tip[i]) * (1 - Math.exp(-25 * dt));
    if (want < -0.02 && go > 0) want += (-Math.max(this.lacks(0) - this.tip[0], this.lacks(1) - this.tip[1], 0) - want) * go;
    this.drop += (want - this.drop) * e;
    if (Math.abs(this.fy[0]) + Math.abs(this.fy[1]) + Math.abs(this.drop) + this.squat + off + this.press[0] + this.press[1] < 0.004) return;
    const mp = this.mp;
    const T = sT;
    T[0].fromArray(mp, F[0] * 3);
    T[1].fromArray(mp, F[1] * 3);
    for (let i = 1; i < mp.length; i += 3) mp[i] += this.drop - this.squat - both;
    for (let i = 0; i < 2; i++) {
      const t = T[i],
        low = 1 - smooth((t.y - 0.12) / 0.25);
      t.y += this.fy[i] - this.press[i];
      /* on a slope the whole sole lies on it, so the ankle stands higher above the ground */ const lies = this.real ? 1 : 0.85;
      if (this.real) t.y += 0.098 * this.bs * Math.min(0.3, 1 / Math.max(0.5, this.footN[i].y) - 1) * low * W;
      if (off > 0.004) {
        const o = this.footOff[i],
          S = this.root.scale.y || 1,
          c = (Math.cos(this.root.rotation.y) * w) / S,
          n = (Math.sin(this.root.rotation.y) * w) / S;
        t.x += o.x * c - o.z * n;
        t.z += o.x * n + o.z * c;
        t.y += Math.min(0.05, 0.4 * Math.hypot(this.footIn[i].x - o.x, this.footIn[i].z - o.z));
      }
      const s = i ? 'R' : 'L',
        a = this.tip[i] > 0.002 ? this.rise(F[i], k[`${s}_Toe0`], this.tip[i], t) : 0;
      this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], F[i], t);
      if (a) this.ontoes(F[i], k[`${s}_Toe0`], a);
      if (a) continue;
      qc.setFromUnitVectors(
        UP,
        vd
          .copy(UP)
          .lerp(this.footN[i], lies * low * W)
          .normalize(),
      );
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(qc)
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** he stands behind a gun: the left foot ahead, the right one back and turned out, the knees soft. 1 while he aims, about half with the gun low */ stance = 0;
  private wide = 0;
  private set = 0;
  private stoodAt = new THREE.Vector3();
  /** how much the feet are held */ private firm = 0;
  private stood = [0, 1].map(() => ({ x: 0, z: 0, a: 0, fx: 0, fz: 0, fa: 0, t: 1 }));
  /** Put somewhere else: his feet must not stay behind. */
  private moved() {
    const P = this.root.position;
    if (Math.hypot(P.x - this.stoodAt.x, P.z - this.stoodAt.z) > 0.6) this.set = this.firm = 0;
    this.stoodAt.copy(P);
  }
  /** Both feet are held in the world and go to their places in steps, one after the other, also when he turns; none of them slides there. */
  private stand(dt: number, v: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      mp = this.mp,
      h = this.heading;
    if (F[0] < 0 || O[0] < 0 || k.L_Thigh < 0) return;
    const gun = this.stance > 0,
      on =
        gun &&
        h !== null &&
        v < 0.15 &&
        !this.loose &&
        !this.still &&
        this.crouch < 0.3 &&
        this.squat < 0.09 &&
        this.kneel < 0.05 &&
        !this.over.some((x) => !x.upper && !x.out);
    if (!on && this.set <= 0.001) {
      this.set = 0;
      return;
    }
    const s = this.bs,
      S = this.root.scale.y || 1,
      P = this.root.position,
      y = h ?? this.root.rotation.y,
      c = Math.cos(y),
      n = Math.sin(y),
      hip = this.hip * 3,
      toe = (i: number) => Math.atan2(mp[O[i] * 3] - mp[F[i] * 3], mp[O[i] * 3 + 2] - mp[F[i] * 3 + 2]),
      H = this.stood,
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      held = this.firm;
    this.set = on ? Math.min(1, this.set + dt / 0.4) : this.set * Math.exp(-11 * dt);
    this.firm = on ? 1 : held * Math.exp(-11 * dt);
    if (gun) this.wide = this.stance;
    const g = this.wide;
    let far = -1,
      worst = 0;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        x = (mp[hip] + (i ? -0.125 : 0.1 - 0.015 * g) * s) * S,
        z = (mp[hip + 2] + (i ? -0.17 : 0.2) * g * s) * S;
      if (on && held < 1) {
        /* from where the feet are in the picture */ const fx = mp[F[i] * 3] * S,
          fz = mp[F[i] * 3 + 2] * S,
          a = y + toe(i);
        o.x = P.x + fx * c + fz * n + (o.x - P.x - fx * c - fz * n) * held;
        o.z = P.z + fz * c - fx * n + (o.z - P.z - fz * c + fx * n) * held;
        o.a = a + wrap(o.a - a) * held;
        o.t = 1;
      }
      va.set(P.x + x * c + z * n, y + (i ? -0.25 - 0.37 * g : 0.1), P.z + z * c - x * n);
      const d = Math.hypot(va.x - o.x, va.z - o.z),
        a = Math.abs(wrap(va.y - o.a)),
        off = Math.max(d / 0.07, a / 0.4);
      if (o.t < 1) {
        far = -2;
        o.t = Math.min(1, o.t + dt / 0.24);
        const e = smooth(o.t);
        o.x = o.fx + (va.x - o.fx) * e;
        o.z = o.fz + (va.z - o.fz) * e;
        o.a = o.fa + wrap(va.y - o.fa) * e;
        if (o.t >= 1) this.treads(i);
      } else if (on && far > -2 && off > Math.max(1, worst)) {
        far = i;
        worst = off;
      }
    }
    if (far >= 0) {
      const o = H[far];
      o.fx = o.x;
      o.fz = o.z;
      o.fa = o.a;
      o.t = 0;
    }
    const w = this.firm;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        x = (o.x - P.x) / S,
        z = (o.z - P.z) / S;
      sT[i].fromArray(mp, F[i] * 3).lerp(va.set(x * c - z * n, this.lib.ankle * s + Math.sin(Math.PI * o.t) * 0.05 * s, x * n + z * c), w);
    }
    const down = 0.035 * g * smooth(this.set) * s;
    for (let i = 1; i < mp.length; i += 3) mp[i] -= down;
    for (let i = 0; i < 2; i++) {
      const m = i ? 'R' : 'L',
        a = wrap(H[i].a - y - toe(i)) * w;
      this.solve(k[`${m}_Thigh`], k[`${m}_Calf`], F[i], sT[i].clone());
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(tR.setFromAxisAngle(UP, a))
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  private brace() {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      w = this.step,
      s = this.bs,
      mp = this.mp;
    if (F[0] < 0 || k.L_Thigh < 0) return;
    const y = Math.min(mp[F[0] * 3 + 1], mp[F[1] * 3 + 1]),
      hip = this.hip * 3,
      hx = mp[hip],
      hz = mp[hip + 2];
    for (let i = 0; i < 2; i++) sT[i].fromArray(mp, F[i] * 3).lerp(ve.set(hx + (i ? -0.14 : 0.13) * s, y + (i ? 0.02 : 0) * s, hz + (i ? -0.2 : 0.36) * s), w);
    for (let i = 1; i < mp.length; i += 3) mp[i] -= 0.12 * s * w;
    for (let i = 0; i < 2; i++) {
      const n = i ? 'R' : 'L';
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i].clone(), true);
      // Sole flat on the ground: the foot turns back to how it stands in the bind pose.
      qb.identity();
      for (let b = F[i]; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
      qa.fromArray(this.mq, F[i] * 4)
        .slerp(qb, w)
        .normalize()
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** how high the ground is under his feet while he kneels */ private under = [0, 0];
  /** 0..1: he is on hands and knees */ four = 0;
  private raised = 0;
  /** Longer legs would push the tips of his boots into the ground: the knees bend a little more. */
  private toes() {
    const k = this.key;
    for (const s of ['L', 'R'] as const) {
      const f = k[`${s}_Foot`],
        low = 0.004 - this.mp[k[`${s}_Toe0`] * 3 + 1];
      if (low <= 0) continue;
      this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], f, sT[0].fromArray(this.mp, f * 3).setY(this.mp[f * 3 + 1] + low));
      this.refk(f, -1);
    }
  }
  /** On hands and knees: the recording lies a little deep on this body. Knees and toes rest on the ground, and the hands stay on it. */
  private paws(dt: number, on: boolean) {
    const k = this.key,
      s = this.bs,
      mp = this.mp;
    if (k.L_Calf < 0 || k.L_Hand < 0) return;
    this.four = on ? Math.min(1, this.four + dt * 5) : Math.max(0, this.four - dt * 4);
    const w = smooth(this.four),
      need = Math.max(0, 0.06 * s - Math.min(mp[k.L_Calf * 3 + 1], mp[k.R_Calf * 3 + 1]), 0.02 * s - Math.min(mp[k.L_Toe0 * 3 + 1], mp[k.R_Toe0 * 3 + 1]));
    this.raised += (need - this.raised) * (1 - Math.exp(-(need > this.raised ? 40 : 6) * dt));
    for (let i = 1; i < mp.length; i += 3) mp[i] += this.raised * w;
    for (let i = 0; i < 2; i++) {
      const n = i ? 'R' : 'L',
        h = k[`${n}_Hand`],
        low = 0.075 * s - mp[h * 3 + 1];
      if (low > 0) {
        this.solve(k[`${n}_UpperArm`], k[`${n}_Forearm`], h, sT[0].fromArray(mp, h * 3).setY(mp[h * 3 + 1] + low * w));
        this.refk(h, -1);
      }
      /* an elbow that would go under turns up and out */ const E = k[`${n}_Forearm`],
        deep = 0.06 * s - mp[E * 3 + 1];
      if (deep > 0) {
        const U = k[`${n}_UpperArm`];
        va.fromArray(mp, h * 3)
          .sub(vb.fromArray(mp, U * 3))
          .normalize();
        vc.fromArray(mp, E * 3).sub(vb);
        vc.addScaledVector(va, -vc.dot(va));
        vc.y += deep * 5 * w;
        this.solve(U, E, h, sT[0].fromArray(mp, h * 3), false, 0, sT[1].copy(vc));
        this.refk(h, -1);
      }
      /* fingers flat, not down into it */ this.palm(i, va).sub(vb.fromArray(mp, h * 3));
      const flat = Math.hypot(va.x, va.z),
        dip = Math.atan2(-va.y, flat) - Math.atan2(Math.max(0, mp[h * 3 + 1] - 0.03 * s), flat);
      if (dip > 0 && flat > 1e-4) this.turn(`${n}_Hand`, qc.setFromAxisAngle(vc.set(va.z, 0, -va.x).divideScalar(flat), -dip * w));
    }
  }
  /** He goes down where he stands: the balls of both feet keep their spots, the right heel comes up and the hips sink between them. Only when he is turned far round, or pushed, one foot after the other steps to a new spot. */
  private sinks(dt: number) {
    const k = this.key,
      { mp, mq, bs: s } = this,
      hip = this.hip * 3,
      P = this.root.position,
      S = this.root.scale.y || 1,
      h = this.heading ?? this.root.rotation.y,
      c = Math.cos(h),
      n = Math.sin(h),
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      G = this.under,
      w = smooth(this.hunker),
      flat = smooth(this.hunker * 3),
      near = Math.max(0, Math.min(0.14, 0.46 - this.ahead)),
      /* he walks off: the steps have his feet again */ held = 1 - (1 - w) * smooth(this.speed / 0.5);
    if (k.L_Foot < 0 || k.L_Toe0 < 0 || k.L_Thigh < 0) return;
    this.spots ??= [k.L_Foot, k.R_Foot].map((f, i) => {
      const t = (i ? k.R_Toe0 : k.L_Toe0) * 3,
        x = P.x + (mp[t] * c + mp[t + 2] * n) * S,
        z = P.z + (mp[t + 2] * c - mp[t] * n) * S,
        a = h + Math.atan2(mp[t] - mp[f * 3], mp[t + 2] - mp[f * 3 + 2]);
      return { x, z, a, fx: x, fz: z, fa: a, t: 1, skew: 0, off: 0 };
    });
    const H = this.spots,
      rests = H.every((o) => o.t >= 1);
    let mx = 0,
      mz = 0;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        side = i ? -1 : 1,
        x = side * 0.13 * s * S,
        z = 0.1 * s * S,
        X = P.x + x * c + z * n,
        Z = P.z + z * c - x * n,
        a = h + side * 0.2;
      const skew = Math.abs(wrap(o.a - a)),
        off = Math.hypot(o.x - X, o.z - Z);
      /* however he stood when he went down, that is right */ if (!o.skew) ((o.skew = Math.max(0.75, skew + 0.35)), (o.off = Math.max(0.42, off + 0.12)));
      if (rests && H[1 - i].t >= 1 && (skew > o.skew || off > o.off)) {
        Object.assign(o, { fx: o.x, fz: o.z, fa: o.a, t: 0, skew: 0.75, off: 0.42 });
        this.treads(i);
      }
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt / 0.26);
        const e = smooth(o.t);
        o.x = o.fx + (X - o.fx) * e;
        o.z = o.fz + (Z - o.fz) * e;
        o.a = o.fa + wrap(a - o.fa) * e;
      }
      G[i] += (Math.max(-0.25, Math.min(0.25, this.footY[i])) - G[i]) * (1 - Math.exp(-12 * dt));
      const F = i ? k.R_Foot : k.L_Foot,
        T = i ? k.R_Toe0 : k.L_Toe0,
        dx = (o.x - P.x) / S,
        dz = (o.z - P.z) / S,
        up = (i ? 0.85 : 0.2) * w,
        /* sole flat, turned to where it looked, then the heel up */ own = qa.fromArray(mq, F * 4),
        toe = va.fromArray(this.def.flat!.pos, T * 3).multiplyScalar(s);
      qb.identity();
      for (let b = F; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
      vb.copy(toe).applyQuaternion(qb);
      const low = this.lib.ankle * s + vb.y,
        by = wrap(o.a - h);
      qb.premultiply(qc.setFromAxisAngle(UP, by - Math.atan2(vb.x, vb.z)));
      vc.set(Math.cos(by), 0, -Math.sin(by));
      own.slerp(qb.premultiply(qc.setFromAxisAngle(vc, up)), flat);
      const t = T * 3;
      vb.set(dx * c - dz * n, low + G[i] + 0.06 * s * Math.sin(Math.PI * o.t), dx * n + dz * c);
      vb.set(mp[t] + (vb.x - mp[t]) * held, mp[t + 1] + (vb.y - mp[t + 1]) * flat, mp[t + 2] + (vb.z - mp[t + 2]) * held);
      mx += vb.x / 2;
      mz += vb.z / 2;
      sT[i].copy(vb).sub(toe.applyQuaternion(own));
      this.sole[i].copy(own);
      /* standing up he goes on standing on these spots */ Object.assign(this.lock[i], {
        on: true,
        was: true,
        lost: false,
        px: P.x + (vb.x * c + vb.z * n) * S,
        pz: P.z + (vb.z * c - vb.x * n) * S,
        x: ((vb.x - mp[t]) * c + (vb.z - mp[t + 2]) * n) * S,
        z: ((vb.z - mp[t + 2]) * c - (vb.x - mp[t]) * n) * S,
      });
    }
    const dx = (mx - mp[hip]) * w,
      dy = Math.min(0, 0.43 * s + (G[0] + G[1]) / 2 - mp[hip + 1]) * w,
      dz = (mz - 0.13 * s - near - mp[hip + 2]) * w;
    for (let i = 0; i < mp.length; i += 3) {
      mp[i] += dx;
      mp[i + 1] += dy;
      mp[i + 2] += dz;
    }
    if (k.Neck >= 0 && !this.steps?.armed) {
      /* his back more upright than when he creeps, and he goes on looking where he looked */ const N = k.Neck * 3,
        bent = Math.atan2(mp[N + 2] - mp[hip + 2], mp[N + 1] - mp[hip + 1]),
        by = Math.max(0, bent - 0.38) * w;
      this.turn('Spine', tR.setFromAxisAngle(X, -by));
      this.turn('Neck', tR.setFromAxisAngle(X, by * 0.7 - 0.1 * w));
    }
    for (let i = 0; i < 2; i++) {
      const m = i ? 'R' : 'L',
        F = k[`${m}_Foot`],
        T = k[`${m}_Toe0`],
        by = wrap(H[i].a - h) + (i ? -0.2 : 0.2);
      this.solve(k[`${m}_Thigh`], k[`${m}_Calf`], F, sT[i], true, 0, tN.set(Math.sin(by), 0.15, Math.cos(by)));
      this.sole[i].toArray(mq, F * 4);
      this.refk(F, -1);
      qa.fromArray(mq, T * 4)
        .premultiply(qb.setFromAxisAngle(vc.set(Math.cos(by), 0, -Math.sin(by)), -(i ? 0.85 : 0.2) * w))
        .toArray(mq, T * 4);
      this.refk(T, -1);
      if (this.propped < 0.01) continue;
      const K = k[`${m}_Calf`] * 3,
        W = this.propped * smooth((w - 0.5) * 2);
      /* his forearms lie on his knees, the hands hang before them */ this.limb(m, va.set(mp[K] + (i ? 0.05 : -0.05) * s, mp[K + 1] - 0.05 * s, mp[K + 2] + (0.12 - 1.4 * near) * s), W);
      this.wring(i, k[`${m}_Hand`], W);
      this.refk(k[`${m}_Hand`], -1);
    }
  }
  private sole = [new THREE.Quaternion(), new THREE.Quaternion()];
  /** The left foot goes ahead, the right one back onto its toes, and the hips come down between them. */
  private genuflect(dt: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      w = Math.min(1, this.kneel),
      s = this.bs,
      mp = this.mp,
      hip = this.hip * 3,
      G = this.under;
    if (F[0] < 0 || k.L_Thigh < 0) return;
    /* on a slope one foot is higher than the other */ for (let i = 0; i < 2; i++)
      G[i] += (Math.max(-0.25, Math.min(0.25, this.footY[i])) - G[i]) * (1 - Math.exp(-12 * dt));
    const y = this.lib.ankle * s,
      hx = mp[hip],
      hz = mp[hip + 2],
      a = smooth(w / 0.55),
      b = smooth((w - 0.22) / 0.6);
    sT[0].fromArray(mp, F[0] * 3).lerp(va.set(hx + 0.13 * s, y + G[0], hz + 0.37 * s), a).y += 0.07 * Math.sin(Math.PI * a) * s;
    sT[1].fromArray(mp, F[1] * 3).lerp(va.set(hx - 0.1 * s, y + 0.05 * s + G[1], hz - 0.37 * s), b).y += 0.05 * Math.sin(Math.PI * b) * s;
    /* so far down that the right knee just rests on the ground */ const T = k.R_Thigh * 3,
      K = k.R_Calf * 3,
      long = (p: number, q: number) => Math.hypot(mp[p] - mp[q], mp[p + 1] - mp[q + 1], mp[p + 2] - mp[q + 2]),
      l1 = long(T, K),
      l2 = long(K, F[1] * 3),
      knee = 0.055 * s,
      ahead = hz - 0.37 * s + Math.sqrt(Math.max(0, l2 * l2 - (y + 0.05 * s + G[1] - knee) ** 2)) - mp[T + 2],
      down = Math.max(0, mp[T + 1] - knee - Math.sqrt(Math.max(0, l1 * l1 - ahead * ahead))) * smooth((w - 0.08) / 0.92);
    for (let i = 1; i < mp.length; i += 3) mp[i] -= down;
    for (let i = 0; i < 2; i++) {
      const n = i ? 'R' : 'L';
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i].clone(), true);
      this.level(F[i], i ? b : a);
      if (!i || b < 0.01) continue;
      const tip = (f: number, x: number) => {
        qa.fromArray(this.mq, f * 4)
          .premultiply(qb.setFromAxisAngle(X, x * b))
          .toArray(this.mq, f * 4);
        this.refk(f, -1);
      };
      tip(F[1], 1.05);
      if (O[1] >= 0) tip(O[1], -1.05);
    }
    if (this.propped < 0.01) return;
    const up = k.L_Calf * 3;
    LAP.forEach(([n, x, h, z], i) => {
      this.limb(n, va.set(mp[up] + x * s, mp[up + 1] + h * s, mp[up + 2] + z * s), this.propped * b);
      this.wring(i, k[`${n}_Hand`], this.propped * b);
      this.refk(k[`${n}_Hand`], -1);
    });
  }
  /** A foot on a pedal, a peg or the ground beside the bike. */
  private rest(i: number) {
    const k = this.key,
      s = i ? 'R' : 'L',
      f = k[`${s}_Foot`],
      w = this.footW[i];
    if (f < 0 || k.L_Thigh < 0) return;
    const own = kQ.fromArray(this.mq, f * 4);
    const to = sT[0].fromArray(this.mp, f * 3).lerp(this.footT[i], w),
      open = this.kneeOut[i] * w;
    let pole: THREE.Vector3 | null = null;
    if (open) {
      const d = tN.copy(to).sub(va.fromArray(this.mp, k[`${s}_Thigh`] * 3)).normalize(),
        c = Math.cos(open);
      pole = tN.set((i ? -1 : 1) * Math.sin(open), d.z * c, -d.y * c);
    }
    const t = k[`${s}_Toe0`] * 3,
      x0 = this.mp[t],
      z0 = this.mp[t + 2];
    this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], f, to, true, 0, pole);
    this.level(f, w);
    if (this.plants && t >= 0) {
      const o = this.lock[i],
        P = this.root.position,
        S = this.root.scale.y || 1,
        h = this.heading ?? this.root.rotation.y,
        c = Math.cos(h),
        n = Math.sin(h),
        x = this.mp[t],
        z = this.mp[t + 2];
      o.on = o.was = true;
      o.lost = false;
      o.px = P.x + (x * c + z * n) * S;
      o.pz = P.z + (z * c - x * n) * S;
      o.x += ((x - x0) * c + (z - z0) * n) * S;
      o.z += ((z - z0) * c - (x - x0) * n) * S;
      const T = this.steps;
      if (T && this.plants > 1) {
        const g = this.bs * this.tall,
          dx = this.mp[f * 3] / g - T.ox,
          dz = this.mp[f * 3 + 2] / g - T.oz,
          ct = Math.cos(T.turn),
          st = Math.sin(T.turn);
        (T.stance ??= [0, 0, 0, 0]).splice(i * 2, 2, dx * ct - dz * st, dz * ct + dx * st);
      }
    }
    if (this.footTilt[i]) {
      qa.fromArray(this.mq, f * 4)
        .premultiply(qb.setFromAxisAngle(X, -this.footTilt[i] * w))
        .toArray(this.mq, f * 4);
      this.refk(f, -1);
    }
    if (this.footK <= 0) return;
    qa.fromArray(this.mq, f * 4)
      .slerp(own, this.footK)
      .toArray(this.mq, f * 4);
    this.refk(f, -1);
  }
  /** Sole flat: the foot turns back to how it stands in the bind pose. */
  private level(f: number, w: number) {
    qb.identity();
    for (let b = f; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
    qa.fromArray(this.mq, f * 4)
      .slerp(qb, w)
      .normalize()
      .toArray(this.mq, f * 4);
    this.refk(f, -1);
  }
  private limb(s: 'L' | 'R', t: THREE.Vector3, w: number) {
    const k = this.key,
      h = k[`${s}_Hand`];
    if (h < 0) return;
    this.solve(k[`${s}_UpperArm`], k[`${s}_Forearm`], h, sT[0].fromArray(this.mp, h * 3).lerp(t, w));
    this.refk(h, -1);
  }
  /** The wrist a little aside from where the pose has it. The elbow keeps its side of the line from the shoulder to the wrist, wherever that line turns. */
  private led(s: 'L' | 'R', by: THREE.Vector3) {
    const k = this.key,
      mp = this.mp,
      [u, f, h] = [k[`${s}_UpperArm`], k[`${s}_Forearm`], k[`${s}_Hand`]];
    if (h < 0) return;
    const A = sA.fromArray(mp, u * 3),
      to = va.fromArray(mp, h * 3),
      line = vb.copy(to).sub(A).normalize(),
      out = tC.fromArray(mp, f * 3).sub(A);
    out.addScaledVector(line, -out.dot(line));
    to.add(by);
    if (out.lengthSq() > 1e-6) out.applyQuaternion(qb.setFromUnitVectors(line, vc.copy(to).sub(A).normalize()));
    this.solve(u, f, h, to, false, 0, out.lengthSq() > 1e-6 ? out : null);
    this.refk(h, -1);
  }
  /** Finger direction, palm normal and finger joints of a hand, from the bind pose. */
  private frameOf(i: number): HandFrame | null {
    if (this.hf[i]) return this.hf[i];
    const s = i ? 'R' : 'L',
      bn = this.def.bones,
      at = (n: string) => bn.findIndex((b) => b.name === `Bip01_${s}_${n}` || b.name === `${s}_${n}`);
    const h = this.key[`${s}_Hand`],
      f1 = at('Finger1'),
      f2 = at('Finger2'),
      f4 = at('Finger4');
    if (h < 0 || f1 < 0 || f2 < 0 || f4 < 0) return null;
    const f = bn[f2].pos.clone().normalize(),
      a = bn[f1].pos.clone().sub(bn[f4].pos);
    a.addScaledVector(f, -a.dot(f)).normalize();
    const n = i ? a.clone().cross(f) : f.clone().cross(a);
    const inv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n))).invert();
    const joints: HandFrame['joints'] = [];
    for (const k of [0, 1, 2, 3, 4])
      for (const [t, name] of ['', '1', '2'].entries()) {
        const j = at('Finger' + k + name);
        if (j >= 0) joints.push({ j, k, t, bind: bn[j].quat.clone(), to: new THREE.Quaternion() });
      }
    return (this.hf[i] = { h, inv, palm: bn[f2].pos.clone().multiplyScalar(0.9).addScaledVector(n, 0.025), grip: NaN, index: NaN, joints });
  }
  /** How far the collar bone follows a reach; without it the sleeve is pulled out of the waistcoat. */ shrug = 1;
  private clav = [-2, -2];
  private collar(i: number, t: THREE.Vector3, w: number) {
    if (this.clav[i] === -2) this.clav[i] = this.def.bones.findIndex((b) => b.name.endsWith(i ? 'R_Clavicle' : 'L_Clavicle'));
    const c = this.clav[i],
      a = this.key[i ? 'R_UpperArm' : 'L_UpperArm'];
    if (c < 0 || a < 0 || !this.shrug) return;
    const { mp, mq } = this;
    const C = sA.fromArray(mp, c * 3),
      u = sB
        .fromArray(mp, a * 3)
        .sub(C)
        .normalize(),
      d = sC.copy(t).sub(C).normalize(),
      an = u.angleTo(d);
    if (an < 0.35) return;
    qc.setFromUnitVectors(u, d);
    qb.identity().slerp(qc, (Math.min(0.5, (an - 0.35) * 0.45) / an) * w * this.shrug);
    qa.fromArray(mq, c * 4)
      .premultiply(qb)
      .normalize()
      .toArray(mq, c * 4);
    this.refk(c, -1, this.hf[i]!.h);
  }
  /** Empty hands of somebody who walks: fingers a little bent, half a fist in a run. The recorded steps have none. */
  private loosely(v: number) {
    let w = this.own * (1 - this.carry);
    for (const x of this.over) if (x.upper) w *= 1 - smooth(x.w);
    if (w < 0.01) return;
    const c = 0.2 + 0.55 * smooth((v - 1.7) / 1.7);
    for (let i = 0; i < 2; i++) {
      const F = this.frameOf(i);
      if (!F || this.palms[i].w > 0.999) continue;
      /* no two fingers alike, no two hands alike, and never quite still */ const side = i ? 1.1 : 0.92,
        t = this.ft;
      for (const { j, k, t: n, bind } of F.joints) {
        const breath = 1 + 0.14 * Math.sin(t * 0.43 + i * 2.1 + k * 1.3 - 1.3);
        if (k) qa.copy(bind).multiply(qb.setFromAxisAngle(Z, c * side * (k > 1 ? 0.55 + 0.17 * k : 0.6) * (n === 1 ? 1.25 : 0.9) * breath));
        else finger(qa.copy(bind), 0, n, 0.55 * c * breath, i ? -1 : 1);
        qb.fromArray(this.lq, j * 4)
          .slerp(qa, w)
          .toArray(this.lq, j * 4);
      }
      this.refk(F.h, -1);
    }
  }
  /** How his own arms carry a rifle in the steps he takes, before the hands are laid on it: how far they do (0..1), the right palm and how it is turned (x fingers, y palm), and the way to each elbow. */
  readonly bears = { w: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), elbow: [new THREE.Vector3(), new THREE.Vector3()] };
  private bearing(dt: number, T: Steps | null) {
    const B = this.bears,
      F = this.frameOf(1),
      on = T?.armed && F ? this.own : 0;
    B.w += Math.max(-dt / 0.2, Math.min(dt / 0.35, on - B.w));
    if (B.w <= 0 || !F) return;
    B.q.fromArray(this.mq, F.h * 4);
    B.p.copy(F.palm).multiplyScalar(this.bs).applyQuaternion(B.q).add(tN.fromArray(this.mp, F.h * 3));
    B.q.multiply(tR.copy(F.inv).invert());
    for (let i = 0; i < 2; i++) {
      const a = this.key[i ? 'R_UpperArm' : 'L_UpperArm'] * 3,
        f = this.key[i ? 'R_Forearm' : 'L_Forearm'] * 3;
      B.elbow[i]
        .fromArray(this.mp, f)
        .sub(tN.fromArray(this.mp, a))
        .normalize();
    }
  }
  private ways = [new Glide(), new Glide()];
  /** That hand has got where it was going. */
  there(i: number) {
    return !this.ways[i].on;
  }
  private way = [palm(), palm()];
  /** A hand that finds its own way: until glided() its place on that way stands for its target. The target is given back. */
  private glides(i: number, dt: number) {
    const o = this.palms[i],
      G = this.ways[i],
      F = o.on !== undefined || G.busy ? this.frameOf(i) : null;
    if (!F) return null;
    /* whoever sets no `on` takes the hand over from where it is */ const on = o.on !== undefined ? o.on : o.w > 0.5 ? '' : null;
    if (on === null) G.step(null, this.palm(i, tC), tQ.fromArray(this.mq, F.h * 4), 0, dt);
    else {
      tN.copy(o.n).addScaledVector(o.f, -o.n.dot(o.f)).normalize();
      tQ.setFromRotationMatrix(tM.makeBasis(o.f, tN, tC.copy(o.f).cross(tN))).multiply(F.inv);
      G.step(on, o.p, tQ, o.grip, dt);
    }
    G.round(this.local(i ? 'R_UpperArm' : 'L_UpperArm', sC), sB.set(i ? -0.5 : 0.5, -0.2, 0.84), 0.34 * this.bs);
    const P = this.way[i];
    P.p.copy(G.p);
    P.turn = G.turn;
    P.f.copy(o.f);
    P.grip = G.grip;
    P.hold = G.held;
    P.body = o.body;
    P.elbow = o.elbow;
    P.w = P.dir = on !== null || G.on ? 1 : 0;
    this.palms[i] = P;
    return o;
  }
  private glided(i: number, o: Palm | null, dt: number) {
    if (o) {
      o.miss = this.palms[i].miss;
      this.palms[i] = o;
    } else if (this.steps) {
      const F = this.frameOf(i);
      if (F) this.ways[i].saw(this.palm(i, tC), tQ.fromArray(this.mq, F.h * 4), this.palms[i].w, this.palms[i].grip, dt);
    } else this.ways[i].forget();
  }
  /** Puts a palm on its target, turns it and curls the fingers. */
  private want = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private has = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private goes = [0, 1].map(() => [new THREE.Vector3(), new THREE.Vector3()]);
  /** His chest and shoulder go along with a hand on its way: by what belongs to the new place more than to where the hand is in the pose. */
  private along(i: number) {
    const F = this.frameOf(i),
      o = this.palms[i],
      { mp, key } = this;
    if (!F || key.Pelvis < 0) return;
    const w = (o.hold ?? o.w) * o.body!,
      size = this.bs * this.tall,
      s = i ? -1 : 1,
      hip = key.Pelvis * 3;
    sA.fromArray(mp, F.h * 3);
    sB.copy(o.p).addScaledVector(o.f, -0.08 * size);
    const has = reaching(sA.sub(tN.fromArray(mp, hip)).divideScalar(size), s, this.has),
      want = reaching(sB.sub(tN).divideScalar(size), s, this.want);
    /* a body has weight: it follows the hand a little later */ const soon = 1 - Math.exp(-16 * this.lapse),
      goes = this.goes[i];
    for (const k of [0, 1]) want[k].copy(goes[k].lerp(want[k].sub(has[k]), soon)).multiplyScalar(w);
    const by = want[0].length();
    if (by > 1e-4) {
      tR.setFromAxisAngle(tN.copy(want[0]).divideScalar(by), by / 2);
      this.turn('Spine1', tR);
      this.turn('Spine2', tR);
      /* his eyes stay on what he looks at */ this.turn('Neck', tR.invert());
    }
    if (this.clav[i] === -2) this.clav[i] = this.def.bones.findIndex((b) => b.name.endsWith(i ? 'R_Clavicle' : 'L_Clavicle'));
    const c = this.clav[i];
    const up = want[1].length();
    if (c >= 0 && up > 1e-4) {
      qa.fromArray(this.mq, c * 4)
        .premultiply(tR.setFromAxisAngle(want[1].divideScalar(up), up))
        .normalize()
        .toArray(this.mq, c * 4);
      this.refk(c, -1, F.h);
    }
    o.elbow ??= want[2];
  }
  private touch(i: number) {
    const F = this.frameOf(i),
      o = this.palms[i];
    if (!F) return;
    const held = o.hold ?? o.w;
    this.collar(i, o.p, held * (1 - (o.body ?? 0)));
    const { mq, mp, lq } = this,
      s = i ? 'R' : 'L',
      q = tQ.fromArray(mq, F.h * 4);
    if (o.dir > 0.01) {
      if (o.turn) tR.copy(o.turn);
      else {
        tN.copy(o.n).addScaledVector(o.f, -o.n.dot(o.f)).normalize();
        tR.setFromRotationMatrix(tM.makeBasis(o.f, tN, tC.copy(o.f).cross(tN))).multiply(F.inv);
      }
      q.slerp(tR, o.dir * o.w).toArray(mq, F.h * 4);
    }
    const first = o.index ?? o.grip;
    if (F.grip !== o.grip || F.index !== first) {
      F.grip = o.grip;
      F.index = first;
      for (const { k, t, bind, to } of F.joints) finger(to.copy(bind), k, t, k === 1 ? first : o.grip, i ? -1 : 1);
    }
    for (const k of F.joints)
      if (held > 0.999) k.to.toArray(lq, k.j * 4);
      else
        qb.fromArray(lq, k.j * 4)
          .slerp(k.to, held)
          .toArray(lq, k.j * 4);
    // A hand close to the belly: the elbow goes out to the side, not into the ribs.
    const ua = this.key[`${s}_UpperArm`],
      near = Math.max(0, Math.min(1, (0.5 - tC.fromArray(mp, ua * 3).distanceTo(o.p)) / 0.2)) * held;
    if (near > 0.01 && !o.elbow) {
      qc.setFromAxisAngle(Z, (i ? -0.85 : 0.85) * near);
      qa.fromArray(mq, ua * 4)
        .premultiply(qc)
        .normalize()
        .toArray(mq, ua * 4);
      this.refk(ua, F.h, F.h);
    }
    tC.copy(F.palm).multiplyScalar(this.bs).applyQuaternion(q);
    tN.copy(o.p).sub(tC);
    this.solve(
      this.key[`${s}_UpperArm`],
      this.key[`${s}_Forearm`],
      F.h,
      sT[0].fromArray(mp, F.h * 3).lerp(tN, o.w),
      false,
      i ? -1 : 1,
      o.elbow && held > 0.02
        ? tC
            .copy(sB.fromArray(mp, this.key[`${s}_Forearm`] * 3))
            .sub(sA.fromArray(mp, ua * 3))
            .normalize()
            .lerp(o.elbow, held)
        : null,
    );
    this.wring(i, F.h, held);
    this.refk(F.h, -1);
    o.miss = tC
      .copy(F.palm)
      .multiplyScalar(this.bs)
      .applyQuaternion(tR.fromArray(mq, F.h * 4))
      .add(tN.fromArray(mp, F.h * 3))
      .distanceTo(o.p); /* the elbow has used tC */
  }
  /** The hand has its turn; here the arm above it gets its share. The upper arm rolls until its hinge fits the bend of the elbow, the forearm takes most of the
   *  turn of the hand, the wrist the rest: without this the whole turn sat in the wrist and wrung the sleeve like a cloth, and it changed with the step below it. */
  private wring(i: number, h: number, w: number) {
    const { mp, mq, lq } = this,
      B = this.def.bones,
      a = this.key[i ? 'R_UpperArm' : 'L_UpperArm'],
      f = this.key[i ? 'R_Forearm' : 'L_Forearm'],
      U = sA
        .fromArray(mp, f * 3)
        .sub(sB.fromArray(mp, a * 3))
        .normalize(),
      V = sB
        .fromArray(mp, h * 3)
        .sub(sC.fromArray(mp, f * 3))
        .normalize(),
      H = sC.copy(U).cross(V),
      bent = H.length(),
      A = qa.fromArray(mq, a * 4);
    if (bent > 0.15) {
      const now = sD.copy(HINGE).applyQuaternion(A);
      now.addScaledVector(U, -now.dot(U)).normalize();
      H.divideScalar(bent);
      const r = Math.atan2(sP.copy(now).cross(H).dot(U), now.dot(H));
      A.premultiply(qb.setFromAxisAngle(U, Math.max(-1.2, Math.min(1.2, r)) * smooth((bent - 0.15) / 0.55) * ROLL * w)).normalize();
      A.toArray(mq, a * 4);
      qb.fromArray(mq, B[a].parent * 4)
        .invert()
        .multiply(A)
        .toArray(lq, a * 4);
    }
    const F = qb.copy(A).multiply(B[f].quat);
    F.premultiply(qc.setFromUnitVectors(sD.copy(B[h].pos).normalize().applyQuaternion(F), V));
    const d = qc
        .copy(F)
        .multiply(B[h].quat)
        .invert()
        .premultiply(tR.fromArray(mq, h * 4)),
      side = i ? 1 : -1;
    let t = 2 * Math.atan2(d.x * V.x + d.y * V.y + d.z * V.z, d.w) * side;
    t -= 2 * Math.PI * Math.floor((t + TURN) / (2 * Math.PI));
    F.premultiply(d.setFromAxisAngle(V, t * side * WRING)).normalize();
    d.fromArray(mq, f * 4)
      .slerp(F, w)
      .toArray(mq, f * 4);
    F.copy(A)
      .invert()
      .multiply(d)
      .toArray(lq, f * 4);
    d.invert()
      .multiply(tR)
      .toArray(lq, h * 4);
  }
  /** Hands at rest, given up at once for anything else that needs them. */
  private rests(dt: number, v: number) {
    const busy =
      v > 0.12 ||
      this.over.length > 0 ||
      this.crouch > 0.05 ||
      this.fight > 0.01 ||
      this.carry > 0.01 ||
      this.step > 0.01 ||
      this.kneel > 0.01 ||
      this.scared > 0.2 ||
      this.handW[0] + this.handW[1] + this.palms[0].w + this.palms[1].w > 0.01;
    this.easeW = Math.max(-0.6, Math.min(1, this.easeW + (busy ? -4 : 1.5) * dt));
    if (busy && this.easeW < 0) this.easeW = -0.6;
    if (this.easeW <= 0) return;
    const w = smooth(this.easeW),
      E = (this.eased ??= [palm(), palm()]),
      back = this.atEase === 'back';
    this.local('Pelvis', sT[1]);
    for (let i = 0; i < (back ? 2 : 1); i++) {
      const o = E[i],
        x = i ? -1 : 1,
        c = sT[1];
      o.dir = 1;
      o.w = w;
      if (back) {
        o.p.set(c.x + x * 0.025, c.y + 0.02 + i * 0.03, c.z - 0.2 - i * 0.03);
        o.f.set(-x * 0.86, -0.5, 0).normalize();
        o.n.set(0, 0, i ? 1 : -1);
        o.grip = 0.35;
        o.elbow = REST[i];
      } else {
        o.p.set(c.x + 0.125, c.y + 0.07, c.z + 0.125);
        o.f.set(-0.72, -0.38, 0.3).normalize();
        o.n.set(-0.25, -0.1, -0.96).normalize();
        o.grip = 0.6;
        o.elbow = REST[2];
      }
      const keep = this.palms[i];
      this.palms[i] = o;
      this.touch(i);
      this.palms[i] = keep;
    }
  }
  /** Model-space centre of a palm. */
  palm(i: number, out: THREE.Vector3) {
    const F = this.frameOf(i);
    if (!F) return this.local(i ? 'R_Hand' : 'L_Hand', out);
    return out
      .copy(F.palm)
      .multiplyScalar(this.bs)
      .applyQuaternion(tR.fromArray(this.mq, F.h * 4))
      .add(tN.fromArray(this.mp, F.h * 3));
  }
  private write() {
    this.dirty.fill(true);
    if (this.crowd) this.crowd.stale = true;
  }
  /** The matrices of one skeleton, only when a part of it is drawn: turn, width and place of each bone times the way back from the bind pose. */
  private matrices(d: MeshDef, O: Float32Array, o = 0) {
    const { mp, mq, girth: g, bs } = this,
      J = d.joints,
      I = (d.flat ??= Float32Array.from(d.inv.flatMap((m) => m.elements.filter((_, i) => i % 4 < 3)))),
      Q = (d.spun ??= Float32Array.from(d.inv.flatMap(turnIn)));
    for (let j = 0, i = 0; j < J.length; j++, i += 12, o += 16) {
      const b = J[j] * 3,
        q = J[j] * 4,
        x = mq[q],
        y = mq[q + 1],
        z = mq[q + 2],
        w = mq[q + 3],
        sx = g ? g[b] * bs : bs,
        sy = g ? g[b + 1] * bs : bs,
        sz = g ? g[b + 2] * bs : bs;
      const a = (1 - 2 * (y * y + z * z)) * sx,
        e = 2 * (x * y + z * w) * sx,
        c = 2 * (x * z - y * w) * sx,
        l = 2 * (x * y - z * w) * sy,
        m = (1 - 2 * (x * x + z * z)) * sy,
        n = 2 * (y * z + x * w) * sy,
        r = 2 * (x * z + y * w) * sz,
        s = 2 * (y * z - x * w) * sz,
        t = (1 - 2 * (x * x + y * y)) * sz;
      for (let k = 0; k < 4; k++) {
        const u = I[i + k * 3],
          v = I[i + k * 3 + 1],
          f = I[i + k * 3 + 2],
          p = o + k * 4;
        O[p] = a * u + l * v + r * f;
        O[p + 1] = e * u + m * v + s * f;
        O[p + 2] = c * u + n * v + t * f;
      }
      O[o + 12] += mp[b];
      O[o + 13] += mp[b + 1];
      O[o + 14] += mp[b + 2];
      O[o + 15] = 1;
      /* the turn of this bone since the bind pose, in the free fourth numbers: see TURN in frames.ts */
      const u = j * 4,
        h = Q[u],
        k = Q[u + 1],
        f = Q[u + 2],
        v = Q[u + 3],
        p = w * v - x * h - y * k - z * f < 0 ? -1 : 1;
      O[o + 3] = p * (w * h + x * v + y * f - z * k);
      O[o + 7] = p * (w * k - x * f + y * v + z * h);
      O[o + 11] = p * (w * f + x * k - y * h + z * v);
    }
  }
  /** World position of a bone. */
  bone(k: KeyBone, out: THREE.Vector3) {
    const i = this.key[k];
    if (i < 0) return this.root.localToWorld(out.set(0, 1.4, 0));
    return out
      .fromArray(this.mp, i * 3)
      .applyQuaternion(this.root.quaternion)
      .multiplyScalar(this.root.scale.y)
      .add(this.root.position);
  }
  /** Model-space bone position. */
  local(k: KeyBone, out: THREE.Vector3) {
    const i = this.key[k];
    return i < 0 ? out.set(0, 1, 0) : out.fromArray(this.mp, i * 3);
  }
  private pins = 0;
  private pinAt = new THREE.Vector3();
  private own3 = new THREE.Vector3();
  /** For whoever sets his body down by the hips, in a car or a saddle: where the pose has them. In the next picture they are exactly there, however fast the pose moves them meanwhile. */
  hips(out: THREE.Vector3) {
    if (!this.pins) this.local('Pelvis', this.own3);
    this.pins = 1;
    return out.copy(this.pinAt.copy(this.own3));
  }
  /** They are where somebody put them: that is no jump, though his root goes another way. */ get placed() {
    return this.pins > 0;
  }
  /** The same place in the world. */
  hipsAt(out: THREE.Vector3) {
    if (this.pins === 1) out.copy(this.pinAt);
    else this.local('Pelvis', out);
    return out.multiply(this.root.scale).applyQuaternion(this.root.quaternion).add(this.root.position);
  }
  /** Puts an object that is a child of the root between the hands. */
  hold(o: THREE.Object3D, dy = 0, dz = 0) {
    this.local('L_Hand', va);
    this.local('R_Hand', vb);
    o.position.copy(va).add(vb).multiplyScalar(0.5);
    o.position.y += dy;
    o.position.z += dz;
  }
  /** A long handle (its own y axis, working end down) through both fists, or level in the right hand while walking. */
  shaft(o: THREE.Object3D, both: boolean) {
    this.palm(1, vb);
    if (both) this.palm(0, va).sub(vb).negate().normalize();
    else va.set(0, 0.12, -1).normalize();
    vc.set(0, 1, 0).addScaledVector(va, -va.y).normalize();
    o.quaternion.setFromRotationMatrix(tM.makeBasis(vd.copy(va).cross(vc), va, vc));
    o.position.copy(vb).addScaledVector(va, both ? -0.5 : 0);
  }
  /** Attaches to one hand (model-space rotation follows the bone). */
  inHand(o: THREE.Object3D, k: KeyBone, off: THREE.Matrix4) {
    const i = this.key[k];
    if (i < 0) return;
    _s.setScalar(1);
    o.matrixAutoUpdate = false;
    o.matrix.compose(_v.fromArray(this.mp, i * 3), _q.fromArray(this.mq, i * 4), _s).multiply(off);
    o.matrixWorldNeedsUpdate = true;
  }
}
