import * as THREE from 'three';
import { fix, note, type Fault } from './keeper';
import type { KeyBone, Rig } from './rig';
/** The last look at a finished pose, in every picture: joints as far as joints go, nothing of him in a wall, both feet on the ground when he stands. Each thing it has to put right is written down, because it has a cause. */

/** What the one who owns the body allows it now. */
export interface Leave {
  /** how far his back may lean, radians */ lean: number;
  /** his middle keeps clear of walls: then the rest of him has to as well */ walls: boolean;
  /** and his arms: not when they hold on to something */ arms: boolean;
  /** he stands on both feet */ stands: boolean;
  /** how far it is from a to the first solid thing before b, metres; -1: nothing there */ clear(a: THREE.Vector3, b: THREE.Vector3): number;
  state: string;
}
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  mid = V(),
  UP = V().set(0, 1, 0),
  q = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  inv = new THREE.Quaternion(),
  clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x)),
  DEG = Math.PI / 180;
/** Radians: head against chest, chest against pelvis, hand against forearm. */
const NECK = 78 * DEG,
  TWIST = 58 * DEG,
  WRIST = 85 * DEG,
  /** how thick he is there, metres */ THICK: [KeyBone, number][] = [
    ['Spine2', 0.12],
    ['L_Calf', 0.05],
    ['R_Calf', 0.05],
  ],
  HEAD = 0.12;
export class Limits {
  /** the chest is raised this far, away from the wall `at` in the world */ private tilt = 0;
  private at = V();
  /** the whole body moves over this far in the world */ private over = V();
  /** and down to the ground */ private down = 0;
  private hands = [V(), V()];
  private told = new Map<string, number>();
  private good: Float32Array;
  private ball = 0;
  constructor(
    private r: Rig,
    private ask: () => Leave,
  ) {
    this.good = new Float32Array(r.mp.length + r.mq.length);
    /* how much lower than the ankle the ball of the foot is when the sole lies flat */ const B = r.def.bones,
      at = (i: number, o: THREE.Vector3): THREE.Vector3 => {
        o.set(0, 0, 0);
        for (let j = i; j >= 0; j = B[j].parent) o.applyQuaternion(B[j].quat).add(B[j].pos);
        return o.applyQuaternion(r.upright);
      };
    if (r.key.L_Toe0 >= 0) this.ball = (at(r.key.L_Foot, a).y - at(r.key.L_Toe0, b).y) * r.bs;
  }
  private say(what: Fault, by: string, much: number, state: string, dt: number) {
    const k = what + by,
      t = this.told.get(k) ?? 0;
    if (much > 0 && !t) note(what, by, state, much);
    if (much > 0) this.told.set(k, 0.5);
    else if (t > dt) this.told.set(k, t - dt);
    else this.told.delete(k);
  }
  check(dt: number) {
    if (dt <= 0) return;
    const { r } = this,
      A = this.ask();
    this.whole(A);
    this.joints(A, dt);
    this.walls(A, dt);
    this.feet(A, dt);
  }
  /** A number that is none would make him vanish: then the last good picture stays. */
  private whole(A: Leave) {
    const { mp, mq } = this.r,
      n = mp.length;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += mp[i];
    for (let i = 0; i < mq.length; i++) sum += mq[i];
    if (Number.isFinite(sum)) {
      this.good.set(mp);
      this.good.set(mq, n);
      return;
    }
    this.say('joint', 'nan', 1, A.state, 0);
    mp.set(this.good.subarray(0, n));
    mq.set(this.good.subarray(n));
  }
  private joints(A: Leave, dt: number) {
    const { r } = this,
      K = r.key,
      B = r.def.bones,
      Q = (k: KeyBone, o: THREE.Quaternion) => o.fromArray(r.mq, K[k] * 4);
    if (K.Neck < 0 || K.Spine1 < 0) return;
    /* the back */ let most = 0;
    for (let n = 0; n < 2; n++) {
      r.local('Neck', a).sub(r.local('Pelvis', b));
      const flat = Math.hypot(a.x, a.z),
        far = Math.atan2(flat, a.y) - A.lean;
      if (far <= 0 || flat < 1e-4) break;
      most = Math.max(most, far);
      if (!fix.on) break;
      c.set(-a.z / flat, 0, a.x / flat);
      r.turn('Spine1', q.setFromAxisAngle(c, far * 1.35));
    }
    this.say('joint', 'back', most > 0.05 ? most : 0, A.state, dt);
    /* the chest over the pelvis */ Q('Pelvis', q).invert().multiply(Q('Spine2', q1));
    {
      let l = K.Spine2;
      q2.identity();
      while (l >= 0 && l !== K.Pelvis) {
        q2.premultiply(B[l].quat);
        l = B[l].parent;
      }
      /* what turns about the long axis of the body */ q.fromArray(r.mq, K.Pelvis * 4)
        .multiply(q2)
        .invert()
        .premultiply(q1.fromArray(r.mq, K.Spine2 * 4));
      const w = 2 * Math.atan2(q.y, q.w),
        t = Math.atan2(Math.sin(w), Math.cos(w)),
        far = Math.abs(t) - TWIST;
      this.say('joint', 'twist', far > 0.05 ? far : 0, A.state, dt);
      if (far > 0 && fix.on) r.turn('Spine1', q.setFromAxisAngle(UP, -Math.sign(t) * far));
    }
    this.nod(A, dt);
    this.wrist(0, A, dt);
    this.wrist(1, A, dt);
  }
  /** The head against the chest; the neck takes half of what is too much. */
  private nod(A: Leave, dt: number) {
    const { r } = this,
      B = r.def.bones,
      f = r.key.Spine2,
      i = r.key.Head;
    q2.identity();
    for (let l = i; l >= 0 && l !== f; l = B[l].parent) q2.premultiply(B[l].quat);
    /* where it would be without any bend */ q.fromArray(r.mq, f * 4).multiply(q2);
    q1.fromArray(r.mq, i * 4);
    const an = q.angleTo(q1),
      far = an - NECK;
    this.say('joint', 'Head', far > 0.05 ? far : 0, A.state, dt);
    if (far <= 0 || !fix.on) return;
    inv
      .copy(q1)
      .slerp(q, far / an)
      .multiply(q1.invert());
    const half = q.identity().slerp(inv, 0.5).clone();
    r.turn('Neck', half);
    r.turn('Head', half);
  }
  /** The hand against the forearm: how it is bent, not how it is rolled, that lies in the forearm. */
  private wrist(i: number, A: Leave, dt: number) {
    const { r } = this,
      s = i ? 'R' : 'L',
      h = r.key[`${s}_Hand`],
      f = r.key[`${s}_Forearm`];
    if (h < 0 || f < 0) return;
    a.fromArray(r.mp, h * 3)
      .sub(b.fromArray(r.mp, f * 3))
      .normalize();
    r.palm(i, b)
      .sub(c.fromArray(r.mp, h * 3))
      .normalize();
    const an = a.angleTo(b),
      far = an - WRIST;
    this.say('joint', `${s}_Hand`, far > 0.05 ? far : 0, A.state, dt);
    if (far <= 0 || !fix.on) return;
    r.turn(`${s}_Hand`, q.setFromAxisAngle(c.crossVectors(b, a).normalize(), far));
  }
  /** World, from model space. */
  private out(k: KeyBone, o: THREE.Vector3) {
    return this.r.bone(k, o);
  }
  private move(v: THREE.Vector3) {
    const { mp, root } = this.r;
    d.copy(v).applyQuaternion(inv.copy(root.quaternion).invert()).divideScalar(root.scale.y);
    for (let i = 0; i < mp.length; i += 3) {
      mp[i] += d.x;
      mp[i + 1] += d.y;
      mp[i + 2] += d.z;
    }
  }
  /** Metres of `p` beyond the first wall, seen from the middle of his body at the same height; below 0: room that is left. `b` is then the way there. */
  private deep(A: Leave, p: THREE.Vector3, thick: number) {
    const P = this.r.root.position;
    mid.set(P.x, p.y, P.z);
    b.copy(p).sub(mid);
    const l = b.length();
    if (l < 0.03) return -0.3;
    b.divideScalar(l);
    const room = 0.12,
      at = A.clear(mid, c.copy(mid).addScaledVector(b, l + thick + room));
    return at < 0.01 ? -room : l + thick - at;
  }
  private walls(A: Leave, dt: number) {
    const { r, over, at } = this,
      up = 1 - Math.exp(-30 * dt),
      back = 1 - Math.exp(-7 * dt);
    if (!A.walls) {
      this.tilt -= this.tilt * back;
      over.multiplyScalar(1 - back);
    }
    if (this.tilt < 0.002) this.tilt = 0;
    if (over.lengthSq() < 1e-6) over.set(0, 0, 0);
    /* the head: he straightens up */ const straighten = () => {
      c.copy(at).applyQuaternion(inv.copy(r.root.quaternion).invert());
      r.turn('Spine1', q.setFromAxisAngle(d.set(-c.z, 0, c.x).normalize(), this.tilt));
    };
    if (this.tilt) straighten();
    if (over.lengthSq() > 0) this.move(over);
    if (!A.walls) return;
    this.out('Head', a);
    a.y += 0.07;
    const in_ = this.deep(A, a, HEAD);
    if (in_ > 0 && !this.tilt) at.copy(b).setY(0).normalize();
    this.say('wall', 'head', in_ > 0.08 && !this.tilt ? in_ : 0, A.state, dt);
    if (fix.on) {
      const to = clamp(this.tilt + in_ / 0.5, 0, 1.3);
      this.tilt += (to - this.tilt) * (to > this.tilt ? up : back);
    }
    /* chest and knees: all of him moves over */ let worst = -0.3;
    d.set(0, 0, 0);
    for (const [k, thick] of THICK) {
      this.out(k, a);
      const x = this.deep(A, a, thick);
      if (x > worst) {
        worst = x;
        d.copy(b).setY(0);
      }
      this.say('wall', k, x > 0.08 && over.lengthSq() < 1e-4 ? x : 0, A.state, dt);
    }
    if (fix.on) {
      const l = over.length();
      if (worst > 0) {
        c.copy(over).addScaledVector(d, -worst);
        if (c.length() > 0.3) c.setLength(0.3);
        over.lerp(c, up);
      } else if (l > 0) over.multiplyScalar(1 - Math.min(1, -worst / l) * back);
    }
    for (let i = 0; i < 2; i++) this.arm(A, i, dt, up, back);
  }
  /** An arm that ends in a wall is drawn back to its face. */
  private arm(A: Leave, i: number, dt: number, up: number, back: number) {
    const { r } = this,
      s = i ? 'R' : 'L',
      o = this.hands[i],
      h = r.key[`${s}_Hand`];
    if (h < 0) return;
    this.out('Spine2', mid);
    /* a hand that is led somewhere belongs there */ const free = A.arms && r.palms[i].w < 0.05 && r.handW[i] < 0.05;
    const reach = (p: THREE.Vector3, thick: number) => {
      b.copy(p).sub(mid);
      const l = b.length() || 1;
      b.divideScalar(l);
      const t = free ? A.clear(mid, c.copy(mid).addScaledVector(b, l + thick)) : -1;
      return t < 0.01 ? 0 : l + thick - t;
    };
    const root = r.root,
      hand = r.palm(i, V());
    root.localToWorld(hand);
    let x = reach(hand, 0.05);
    d.copy(b).multiplyScalar(-x);
    const elbow = reach(this.out(`${s}_Forearm`, a), 0.05);
    if (elbow > x) {
      x = elbow;
      d.copy(b).multiplyScalar(-x * 1.4);
    }
    this.say('wall', `${s}_Hand`, x > 0.15 && o.lengthSq() < 1e-4 ? x : 0, A.state, dt);
    if (!fix.on) return;
    o.lerp(d, x > 0 ? up : back);
    if (o.lengthSq() < 1e-6) return void o.set(0, 0, 0);
    a.fromArray(r.mp, h * 3).add(c.copy(o).applyQuaternion(inv.copy(root.quaternion).invert()).divideScalar(root.scale.y));
    r.settled(r.key[`${s}_UpperArm`]);
    r.solve(r.key[`${s}_UpperArm`], r.key[`${s}_Forearm`], h, a);
    r.refk(h, -1);
  }
  /** Standing: no foot in the air and none in the ground. */
  private feet(A: Leave, dt: number) {
    const { r } = this,
      S = r.root.scale.y,
      sole = r.lib.ankle * r.bs,
      gap = (s: 'L' | 'R', i: number) => (Math.min(r.local(`${s}_Foot`, a).y, r.local(`${s}_Toe0`, b).y + this.ball) - sole) * S - r.footY[i],
      on = A.stands && r.ikOn > 0.95;
    if (this.down) this.move(c.set(0, -this.down, 0));
    const L = gap('L', 0),
      R = gap('R', 1),
      off = on ? Math.min(L, R) : 0;
    this.say('feet', 'air', off > 0.06 && !this.down ? off : 0, A.state, dt);
    this.say('feet', 'ground', on && Math.min(L, R) < -0.06 ? -Math.min(L, R) : 0, A.state, dt);
    if (!fix.on) return;
    const to = on ? clamp(this.down + (off > 0.03 || this.down ? off : 0), 0, 0.35) : 0;
    this.down += (to - this.down) * (1 - Math.exp(-12 * dt));
    if (this.down < 0.002) this.down = 0;
  }
}
