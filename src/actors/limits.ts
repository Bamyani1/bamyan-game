import * as THREE from 'three';
import { fix, note, type Fault } from './keeper';
import { HINGE, type KeyBone, type Rig } from './rig';
import { RISE, SPARE, follow, type Room } from './room';
/** The last look at a finished pose, in every picture: joints as far as joints go, nothing of him in a wall, both feet on the ground when he stands. Each thing it has to put right is written down, because it has a cause. */

/** What the one who owns the body allows it now. */
export interface Leave {
  /** how far his back may lean, radians */ lean: number;
  /** the walls round him; none while something else carries him */ room: Room | null;
  /** his hands are his own: they hold on to nothing */ arms: boolean;
  /** he stands on both feet */ stands: boolean;
  /** which parts keep out of a wall and how far all of him moves over for it */ how: 'up' | 'low' | 'bends' | 'holds' | 'falls' | 'climbs' | 'led';
  /** metres that what he carries on his back stands out behind his chest */ back: number;
  state: string;
}
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  d = V(),
  mid = V(),
  tip = V(),
  palm = V(),
  UP = V().set(0, 1, 0),
  q = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  inv = new THREE.Quaternion(),
  clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x)),
  DEG = Math.PI / 180;
/** Radians: head against chest, chest against pelvis, hand against forearm. */
const NECK = 66 * DEG,
  TWIST = 58 * DEG,
  BACK = 57 * DEG,
  WRIST = 78 * DEG,
  /** elbow and knee are shut this far at most: from there the flesh is in the way */ ELBOW = 148 * DEG,
  KNEE = 155 * DEG,
  /** and so far the elbow may open to the side of the upper arm */ CROOK = 65 * DEG,
  /** how thick he is there, metres */ TRUNK: [KeyBone, number][] = [
    ['Spine2', 0.13],
    ['Pelvis', 0.13],
    ['L_UpperArm', 0.07],
    ['R_UpperArm', 0.07],
  ],
  BODY: [KeyBone, number][] = [...TRUNK, ['L_Calf', 0.06], ['R_Calf', 0.06]],
  WHOLE: [KeyBone, number][] = [['Head', 0.12], ...BODY],
  HANDS: [KeyBone, number][] = [
    ['L_Hand', 0.07],
    ['R_Hand', 0.07],
  ],
  HOW: Record<Leave['how'], { parts: [KeyBone, number][]; most: number }> = {
    up: { parts: BODY, most: 0.3 },
    low: { parts: TRUNK, most: 0.3 },
    bends: { parts: WHOLE, most: 0.35 },
    holds: { parts: [...BODY, ...HANDS], most: 0.45 },
    falls: { parts: [...WHOLE, ['L_Forearm', 0.05], ['R_Forearm', 0.05], ['L_Foot', 0.05], ['R_Foot', 0.05], ...HANDS], most: 1.4 },
    climbs: { parts: WHOLE, most: 0.24 },
    led: { parts: WHOLE, most: 0.2 },
  },
  HEAD = 0.12,
  FOOT: ['Foot' | 'Toe0', number][] = [
    ['Toe0', 0.05],
    ['Foot', 0.05],
  ],
  /** a limb that is somewhere else at once is led there in this time, seconds */ LEAD = 0.18,
  LIMBS: KeyBone[][] = [
    ['Spine1', 'Neck', 'Head'],
    ['L_UpperArm', 'L_Forearm', 'L_Hand'],
    ['R_UpperArm', 'R_Forearm', 'R_Hand'],
    ['L_Thigh', 'L_Calf', 'L_Foot'],
    ['R_Thigh', 'R_Calf', 'R_Foot'],
  ];
/** A limb of the pose before the limits: where it was one picture ago, and how far what is shown is still from what is asked. */
class Limb {
  private was: THREE.Vector3[] = [];
  private shown: THREE.Quaternion[] = [];
  private off: THREE.Quaternion[] = [];
  private t = 0;
  constructor(
    private r: Rig,
    readonly name: KeyBone,
    private ids: number[],
  ) {
    for (let i = 0; i < ids.length; i++) (this.was.push(V()), this.shown.push(new THREE.Quaternion()), this.off.push(new THREE.Quaternion()));
  }
  /** how much of a jump is still to be led over, 1..0 */ get late() {
    const k = this.t / LEAD;
    return fix.on ? k * k * (3 - 2 * k) : 0;
  }
  /** Metres it jumped, 0: it did not. */
  step(dt: number, fresh: boolean) {
    const { r, ids, was, shown, off } = this,
      B = r.def.bones,
      hip = r.key.Pelvis * 3,
      S = r.root.scale.y;
    let far = 0;
    for (let n = 0; n < ids.length; n++) {
      a.fromArray(r.mp, ids[n] * 3).sub(b.fromArray(r.mp, hip));
      far = Math.max(far, a.distanceTo(was[n]) * S);
      was[n].copy(a);
    }
    const jump = !fresh && far > 0.14 + (r.fighting ? /* a fist */ 14 : 5) * dt;
    if (jump) this.t = LEAD;
    else this.t = Math.max(0, this.t - dt);
    const w = this.late;
    if (w) r.settled(ids[0]);
    for (let n = 0; n < ids.length; n++) {
      const i = ids[n];
      q.fromArray(r.mq, B[i].parent * 4)
        .invert()
        .multiply(q1.fromArray(r.mq, i * 4));
      if (n && w) q.fromArray(r.lq, i * 4);
      if (jump) off[n].copy(shown[n]).multiply(inv.copy(q).invert());
      if (w) {
        q.premultiply(q2.identity().slerp(off[n], w)).normalize();
        q.toArray(r.lq, i * 4);
        q1.fromArray(r.mq, B[i].parent * 4)
          .multiply(q)
          .toArray(r.mq, i * 4);
        r.refk(i, -1);
      }
      shown[n].copy(q);
    }
    return jump ? far : 0;
  }
}
export class Limits {
  /** how far his chest may bend over his hips now */ private fold = 0;
  /** the chest is raised this far, away from the wall `at` in the world */ private tilt = 0;
  private at = V();
  /** the whole body moves over this far in the world */ private over = V();
  /** and this fast, metres a second */ private pull = V();
  /** and did when he began to go down: his feet stay there */ private stood = V();
  /** and down to the ground */ private down = 0;
  /** so far a hand, an elbow and a foot are kept out of a wall */ private hands = [V(), V()];
  private elbows = [V(), V()];
  private feets = [V(), V()];
  private kept = new Float32Array(22);
  private led = [V(), V()];
  /** the same for his feet in a climb, and how firmly they stand on the wall */ private trod = [V(), V()];
  private firm = [0, 0];
  private told = new Map<string, number>();
  private good: Float32Array;
  private ball = 0;
  private limbs: Limb[];
  private straight: THREE.Vector3[];
  /** the way the spine goes up from the hips */ private long = V();
  private fresh = true;
  /** the hips, and how far what is shown is still from where they are asked to be */ private hip = {
    p: V(),
    q: new THREE.Quaternion(),
    dp: V(),
    dq: new THREE.Quaternion(),
    t: 0,
  };
  constructor(
    private r: Rig,
    private ask: () => Leave,
  ) {
    this.good = new Float32Array(r.mp.length + r.mq.length);
    this.limbs = LIMBS.map((l) => l.map((k) => r.key[k]).filter((i) => i >= 0)).flatMap((l, i) => (l.length ? [new Limb(r, LIMBS[i][2], l)] : []));
    for (let i = r.key.Spine2; i >= 0 && i !== r.key.Pelvis; i = r.def.bones[i].parent) this.long.copy(r.def.bones[i].pos).normalize();
    /* the forearm goes on this way through a hand that is not bent */ this.straight = (['L_Hand', 'R_Hand'] as const).map((k) => {
      const h = r.def.bones[r.key[k]];
      return h ? h.pos.clone().normalize().applyQuaternion(q.copy(h.quat).invert()) : V();
    });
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
    this.hips(A, dt);
    for (const l of this.limbs) this.say('jump', l.name, l.step(dt, this.fresh), A.state, dt);
    this.fresh = false;
    this.joints(A, dt);
    this.walls(A, dt);
    /* last, because a wall moves the arms */ for (const i of [0, 1]) {
      const s = i ? 'R' : 'L';
      this.hinge(`${s}_UpperArm`, `${s}_Forearm`, `${s}_Hand`, ELBOW, A, dt);
      this.crook(`${s}_UpperArm`, `${s}_Forearm`, `${s}_Hand`, A, dt);
      this.wrist(i, A, dt);
    }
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
  /** His root moved ahead by `z` and his body stays: no jump. */
  leaves(z: number) {
    this.hip.p.z -= z;
  }
  /** The hips are led over a jump, and all of him with them. */
  private hips(A: Leave, dt: number) {
    const { mp, mq, key, root } = this.r,
      H = this.hip,
      i = key.Pelvis;
    if (i < 0) return;
    a.fromArray(mp, i * 3);
    q.fromArray(mq, i * 4);
    if (this.r.placed) H.p.copy(a);
    const far = a.distanceTo(H.p) * root.scale.y,
      jump = !this.fresh && (far > 0.07 + 3 * dt || q.angleTo(H.q) > 0.35 + 8 * dt);
    this.say('jump', 'Pelvis', jump ? Math.max(far, 0.01) : 0, A.state, dt);
    const k = H.t / LEAD,
      w = k * k * (3 - 2 * k);
    if (jump) {
      /* from what was shown one picture ago */ H.dp.multiplyScalar(w).add(H.p).sub(a);
      H.dq.copy(q1.identity().slerp(H.dq, w).multiply(H.q).multiply(q2.copy(q).invert()));
      H.t = LEAD;
    } else H.t = Math.max(0, H.t - dt);
    H.p.copy(a);
    H.q.copy(q);
    if (!H.t || !fix.on) return;
    const x = H.t / LEAD,
      u = x * x * (3 - 2 * x);
    q.identity().slerp(H.dq, u);
    for (let j = 0; j < mp.length; j += 3) b.fromArray(mp, j).sub(a).applyQuaternion(q).add(a).addScaledVector(H.dp, u).toArray(mp, j);
    for (let j = 0; j < mq.length; j += 4) q1.fromArray(mq, j).premultiply(q).toArray(mq, j);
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
      /* the chest bent over the hips, whichever way he lies or stands */ a.copy(this.long).applyQuaternion(q.fromArray(r.mq, K.Pelvis * 4));
      b.copy(this.long).applyQuaternion(q.fromArray(r.mq, K.Spine2 * 4).multiply(q2.invert()));
      const most = A.lean > 1.2 ? 1.6 : BACK;
      /* from sitting to getting up his back doesn't jump to what is allowed there */ this.fold = most > this.fold ? most : this.fold + (most - this.fold) * (1 - Math.exp(-5 * dt));
      const over = a.angleTo(b) - this.fold;
      this.say('joint', 'chest', over > 0.05 ? over : 0, A.state, dt);
      if (over > 0 && fix.on) r.turn('Spine1', q.setFromAxisAngle(c.crossVectors(b, a).normalize(), over));
    }
    this.nod(A, dt);
    for (const s of ['L', 'R'] as const) this.hinge(`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`, KNEE, A, dt);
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
  /** Elbow or knee, shut too far: it opens. */
  private hinge(top: KeyBone, mid: KeyBone, end: KeyBone, most: number, A: Leave, dt: number) {
    const { r } = this;
    if (r.key[top] < 0 || r.key[end] < 0) return;
    r.local(mid, c);
    a.subVectors(c, r.local(top, a)).normalize();
    b.subVectors(r.local(end, b), c).normalize();
    const far = a.angleTo(b) - most;
    this.say('joint', mid, far > 0.05 ? far : 0, A.state, dt);
    if (far > 0 && fix.on) r.turn(mid, q.setFromAxisAngle(c.crossVectors(b, a).normalize(), far));
  }
  /** An elbow opens to the front of the upper arm: the arm rolls in the shoulder until it does. */
  private crook(top: KeyBone, mid: KeyBone, end: KeyBone, A: Leave, dt: number) {
    const { r } = this;
    if (r.key[top] < 0 || r.key[end] < 0) return;
    r.local(mid, c);
    a.subVectors(c, r.local(top, a)).normalize();
    b.subVectors(r.local(end, b), c).normalize();
    b.crossVectors(a, b);
    const bent = b.length();
    d.copy(HINGE).applyQuaternion(q.fromArray(r.mq, r.key[top] * 4));
    d.addScaledVector(a, -d.dot(a)).normalize();
    const by = bent > 0.2 ? Math.atan2(c.crossVectors(d, b).dot(a), d.dot(b)) : 0,
      far = (Math.abs(by) - CROOK) * clamp((bent - 0.2) / 0.2, 0, 1);
    this.say('joint', `${mid} roll`, far > 0.05 ? far : 0, A.state, dt);
    if (far <= 0 || !fix.on) return;
    r.turn(top, q.setFromAxisAngle(a, Math.sign(by) * far));
    r.turn(mid, q.setFromAxisAngle(a, -Math.sign(by) * far));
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
    b.copy(this.straight[i]).applyQuaternion(q.fromArray(r.mq, h * 4));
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
  private walls(A: Leave, dt: number) {
    const { r, over, at } = this,
      R = A.room,
      P = r.root.position,
      up = 1 - Math.exp(-30 * dt),
      back = 1 - Math.exp(-7 * dt),
      { parts, most } = HOW[A.how],
      on = !!R?.near && fix.on;
    if (!R) this.tilt -= this.tilt * back;
    if (this.tilt < 0.002) this.tilt = 0;
    const seen = !!R?.near;
    for (let i = 0; i < 2; i++) {
      this.led[i].fromArray(r.mp, r.key[i ? 'R_Hand' : 'L_Hand'] * 3);
      this.trod[i].fromArray(r.mp, r.key[i ? 'R_Foot' : 'L_Foot'] * 3);
      this.firm[i] = A.how === 'climbs' && fix.on ? clamp((r.footW[i] - 0.9) / 0.05, 0, 1) : 0;
    }
    /* the head: he straightens up */ if (this.tilt) {
      c.copy(at).applyQuaternion(inv.copy(r.root.quaternion).invert());
      r.turn('Spine1', q.setFromAxisAngle(d.set(-c.z, 0, c.x).normalize(), this.tilt));
    }
    if (R && (A.how === 'up' || A.how === 'low')) {
      this.out('Head', a).y += 0.07;
      const x = R.deep(a, HEAD, b.copy(at).negate());
      this.say('wall', 'head', x > 0.08 && !this.tilt ? x : 0, A.state, dt);
      if (fix.on) {
        /* only what leads away from this wall helps here: in a corner he would else bend down to the ground */ c.copy(at).multiplyScalar(-this.tilt);
        const was = Math.max(0, c.dot(b)),
          to = clamp(was + x / 0.5, 0, 1.3);
        c.addScaledVector(b, -was)
          .multiplyScalar(Math.exp(-2.5 * dt))
          .addScaledVector(b, was + (to - was) * (to > was ? up : back));
        this.tilt = c.length();
        if (this.tilt > 0) at.copy(c).divideScalar(-this.tilt);
      }
    } else if (this.tilt) this.tilt -= this.tilt * back;
    /* the rest of him moves over, all of it together */ d.set(0, 0, 0);
    for (let n = 0; seen && n < 3; n++) {
      let any = false;
      const check = (k: string, thick: number) => {
        /* one who lies looks over what is low: the ground may rise behind him */ if (A.how === 'falls') a.y = Math.max(a.y, P.y + 0.45);
        const x = R!.deep(a.add(d), thick, b);
        if (!n) this.say('wall', k, x > 0.08 && over.lengthSq() < 1e-4 ? x : 0, A.state, dt);
        if (x < 0.003) return;
        d.addScaledVector(b, x);
        any = true;
      };
      for (const [k, thick] of parts) {
        this.out(k, a);
        if (k === 'Head') a.y += 0.07;
        check(k, thick);
      }
      if (A.back) {
        for (const h of [0.05, -0.3]) {
          this.out('Spine2', a).add(c.set(0, h, -A.back).applyQuaternion(r.root.quaternion));
          check('back', 0.03);
        }
      }
      if (!any) break;
    }
    if (!fix.on) d.set(0, 0, 0);
    if (d.length() > most) d.setLength(most);
    if (A.how === 'low') d.lerp(this.stood, 1 - r.hunker);
    if (A.how === 'up' || A.how === 'low') this.sway(d, dt);
    else {
      follow(over, d, dt, A.how === 'falls' ? 5 : 3);
      this.pull.set(0, 0, 0);
    }
    if (A.how !== 'low') this.stood.copy(over);
    const moved = this.tilt > 0 || over.lengthSq() > 0;
    if (over.lengthSq() > 0) this.move(over);
    if (A.how === 'low' && a.copy(over).sub(this.stood).lengthSq() > 1e-6) {
      const by = this.way(a, c);
      for (const [t, k, f] of [LIMBS[3], LIMBS[4]].map((l) => l.map((n) => r.key[n]))) {
        r.settled(t);
        r.solve(t, k, f, b.fromArray(r.mp, f * 3).sub(by));
        r.refk(f, -1);
      }
    }
    /* a hand that holds on to something stays there */ for (let i = 0; moved && i < 2; i++)
      if (r.palms[i].w > 0.05 || A.how === 'climbs') this.reach(i, A.how === 'climbs' ? 1 : r.palms[i].w);
    /* and a foot on the wall he climbs */ for (let i = 0; moved && i < 2; i++) if (this.firm[i]) this.stand(i);
    for (let i = 0; i < 2; i++) {
      this.leg(on ? R : null, i, dt);
      this.arm(on ? R : null, A, i, dt);
    }
  }
  /** All of him moves over to `to`, without a jerk: a whole body doesn't start and stop at once, as a hand may. */
  private sway(to: THREE.Vector3, dt: number) {
    const { over, pull } = this,
      y = (2 * Math.LN2) / (to.lengthSq() > over.lengthSq() ? 0.07 : 0.16),
      k = Math.exp(-y * dt);
    a.subVectors(over, to);
    c.copy(pull).addScaledVector(a, y);
    over.copy(to).addScaledVector(a, k).addScaledVector(c, k * dt);
    pull.addScaledVector(c, -y * dt).multiplyScalar(k);
    if (to.lengthSq() === 0 && over.lengthSq() < 1e-7 && pull.lengthSq() < 1e-5) (over.set(0, 0, 0), pull.set(0, 0, 0));
  }
  private reach(i: number, w: number) {
    const { r } = this,
      s = i ? 'R' : 'L',
      h = r.key[`${s}_Hand`];
    r.settled(r.key[`${s}_UpperArm`]);
    r.solve(r.key[`${s}_UpperArm`], r.key[`${s}_Forearm`], h, a.fromArray(r.mp, h * 3).lerp(this.led[i], w));
    r.refk(h, -1);
  }
  /** Back to where it was led, or as near as it was on its way there. */
  private stand(i: number) {
    const { r } = this,
      s = i ? 'R' : 'L',
      f = r.key[`${s}_Foot`],
      t = r.key[`${s}_Thigh`];
    if (f < 0) return;
    b.copy(this.trod[i]).lerp(r.footT[i], 1 - (this.limbs.find((l) => l.name === `${s}_Foot`)?.late ?? 0));
    r.settled(t);
    r.solve(t, r.key[`${s}_Calf`], f, a.fromArray(r.mp, f * 3).lerp(b, this.firm[i]), true);
    r.refk(f, -1);
  }
  /** Into model space, a way and not a place. */
  private way(v: THREE.Vector3, o: THREE.Vector3) {
    return o.copy(v).applyQuaternion(inv.copy(this.r.root.quaternion).invert()).divideScalar(this.r.root.scale.y);
  }
  /** A foot that steps into a wall is drawn back to its face. */
  private leg(R: Room | null, i: number, dt: number) {
    const { r } = this,
      s = i ? 'R' : 'L',
      o = this.feets[i],
      h = r.key[`${s}_Foot`];
    if (h < 0) return;
    d.set(0, 0, 0);
    if (R)
      for (const [k, thick] of FOOT) {
        const x = R.deep(this.out(`${s}_${k}`, a).add(d), thick, b);
        if (x > 0.003) d.addScaledVector(b, x);
      }
    if (d.length() > 0.45) d.setLength(0.45);
    follow(o, d.multiplyScalar(1 - this.firm[i]), dt, 6);
    if (o.lengthSq() < 1e-6) return;
    const t = r.key[`${s}_Thigh`];
    r.settled(t);
    r.solve(t, r.key[`${s}_Calf`], h, this.way(o, a).add(b.fromArray(r.mp, h * 3)));
    r.refk(h, -1);
  }
  /** A hand that ends in a wall is drawn back to its face, and an elbow swings out of it. */
  private arm(R: Room | null, A: Leave, i: number, dt: number) {
    const { r, kept } = this,
      { mp, mq, lq } = r,
      s = i ? 'R' : 'L',
      o = this.hands[i],
      e = this.elbows[i],
      h = r.key[`${s}_Hand`],
      u = r.key[`${s}_UpperArm`],
      f = r.key[`${s}_Forearm`];
    if (h < 0) return;
    /* a hand that is led somewhere belongs there */ const free = A.arms && r.palms[i].w < 0.05 && r.handW[i] < 0.05;
    let ready = false;
    const to = mid.set(0, 0, 0),
      el = tip.set(0, 0, 0);
    /** The arm as it came, but the hand so far over and the elbow swung that way. */ const put = (hand: THREE.Vector3, elbow: THREE.Vector3) => {
      if (!ready) {
        r.settled(u);
        for (let j = 0; j < 4; j++) {
          kept[j] = mq[u * 4 + j];
          kept[4 + j] = mq[f * 4 + j];
          kept[8 + j] = lq[f * 4 + j];
        }
        for (let j = 0; j < 3; j++) {
          kept[12 + j] = mp[f * 3 + j];
          kept[15 + j] = mp[h * 3 + j];
        }
        ready = true;
      } else {
        for (let j = 0; j < 4; j++) {
          mq[u * 4 + j] = kept[j];
          mq[f * 4 + j] = kept[4 + j];
          lq[f * 4 + j] = kept[8 + j];
        }
        for (let j = 0; j < 3; j++) {
          mp[f * 3 + j] = kept[12 + j];
          mp[h * 3 + j] = kept[15 + j];
        }
      }
      this.way(elbow, c)
        .add(b.fromArray(kept, 12))
        .sub(b.fromArray(mp, u * 3));
      r.solve(u, f, h, this.way(hand, a).add(b.fromArray(kept, 15)), false, 0, c);
    };
    if (R) {
      if (free) {
        r.root.localToWorld(r.palm(i, palm));
        let x = R.deep(a.copy(palm), 0.05, b);
        this.say('wall', `${s}_Hand`, x > 0.15 && o.lengthSq() < 1e-4 ? x : 0, A.state, dt);
        if (x > 0.003) to.addScaledVector(b, x);
        /* the fingers */ this.out(`${s}_Hand`, a);
        a.lerpVectors(a, palm, 2.1).add(to);
        x = R.deep(a, 0.015, b);
        if (x > 0.003) to.addScaledVector(b, x);
        if (to.length() > 0.5) to.setLength(0.5);
        if (to.lengthSq() > 0) put(to, el);
      }
      for (let n = 0; n < 3; n++) {
        const x = R.deep(this.out(`${s}_Forearm`, a), 0.055, b);
        if (x < 0.005) break;
        el.addScaledVector(b, x * 1.6);
        /* an arm that hangs down straight has no elbow to swing */ if (free && n) to.addScaledVector(b, x);
        put(to, el);
      }
    }
    follow(o, to, dt, 20);
    follow(e, el, dt, 6);
    if (o.lengthSq() < 1e-6) o.set(0, 0, 0);
    if (e.lengthSq() < 1e-6) e.set(0, 0, 0);
    if (o.distanceToSquared(to) > 1e-7 || e.distanceToSquared(el) > 1e-7 || (!ready && o.lengthSq() + e.lengthSq() > 0)) put(o, e);
    if (ready) {
      r.refk(h, -1);
    }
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
