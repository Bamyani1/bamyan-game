import * as THREE from 'three';
import { G, RAPIER, SOLID, groups, type Physics } from '../core/physics';
/** The walls round one body, and how deep a point of it lies in them. Looked at from his middle, because that never gets into a wall. */
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  n = V(),
  from = V(),
  axis = V(),
  hub = V(),
  move = V(),
  q = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  turn = new THREE.Quaternion(),
  UP = V().set(0, 1, 0),
  STILL = { x: 0, y: 0, z: 0, w: 1 },
  FACES = groups(0xffff, G.FACE),
  WHAT = groups(0xffff, SOLID | G.VEHICLE | G.PROP | G.FACE),
  /** with a long gun he reaches so far, metres */ WIDE = 1.05;
/** What is lower than this he steps on: no wall for a foot. */ export const RISE = 0.36;
/** Stuck between a post and something else he goes to the side more than ahead. */ const WEDGE = 5;
/** Free room is told up to this far, metres. */ export const SPARE = 0.12;

/** `o` goes to `to`: out of a wall as fast as a limb can go, metres a second, and back without haste. */
export function follow(o: THREE.Vector3, to: THREE.Vector3, dt: number, fast: number) {
  c.subVectors(to, o);
  const l = c.length();
  if (l < 5e-4) return o.copy(to);
  const out = to.lengthSq() > o.lengthSq() || c.dot(to) > 0;
  return o.addScaledVector(c, out ? Math.min(1, (fast * dt) / l) : 1 - Math.exp(-9 * dt));
}

export class Room {
  /** something stands so near that he could touch it */ near = false;
  /** how far his chest leans out beside a wall; his hips go half of it */ lean = V();
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  private round = new RAPIER.Capsule(0.2, WIDE);
  private body = new RAPIER.Capsule(0.58, 0.28);
  constructor(
    private physics: () => Physics,
    /** where he stands */ private stands: () => THREE.Vector3,
    private own: () => RAPIER.RigidBody,
  ) {}
  private get ph() {
    return this.physics();
  }
  get at() {
    return this.stands();
  }
  /** Once in every picture, before the others ask. */
  feel(on = true) {
    const { x, y, z } = this.at;
    this.near =
      on && !!this.ph.world.intersectionWithShape({ x, y: y + 1.55, z }, { x: 0, y: 0, z: 0, w: 1 }, this.round, undefined, WHAT, undefined, this.own());
  }
  private cast(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) {
    const { origin: o, dir: d } = this.ray;
    o.x = x;
    o.y = y;
    o.z = z;
    d.x = dx;
    d.y = dy;
    d.z = dz;
    return this.ph.world.castRayAndGetNormal(this.ray, far, true, undefined, WHAT, undefined, this.own());
  }
  /** The way out, level, when he, standing at `p`, half so high without the round ends and so thick, is in the wall as it is drawn: he was set down there, or that wall has only just come. Null where there is room. In a wall he could not move at all. */
  free(p: THREE.Vector3, half: number, r: number, out: THREE.Vector3) {
    if (!this.near) return null;
    const body = this.body;
    body.halfHeight = half;
    body.radius = r + 0.004;
    out.set(0, 0, 0);
    for (let i = 0; i < 4; i++) {
      let deep = 0.002;
      c.copy(p).add(out).y += half + r + 0.006;
      this.ph.world.intersectionsWithShape(
        c,
        STILL,
        body,
        (o) => {
          const t = o.contactShape(body, c, STILL, 0);
          if (!t || -t.distance <= deep) return true;
          const flat = Math.hypot(t.normal1.x, t.normal1.z);
          if (flat < 0.5) return true;
          deep = -t.distance;
          n.set(t.normal1.x / flat, 0, t.normal1.z / flat).multiplyScalar(Math.min(0.3, deep / flat + 0.004));
          return true;
        },
        undefined,
        FACES,
      );
      if (deep <= 0.002) break;
      out.add(n);
    }
    return out.lengthSq() > 1e-6 ? out : null;
  }
  /** A post or a ladder right in his way, (x, z) of length 1, with room on both sides of it, so that a wall whose end he walks up to still stops him: the side on which he gets past, 1 right, -1 left, and how much, 0..1. */
  past(p: THREE.Vector3, x: number, z: number, last: number, stuck: boolean) {
    if (!this.near) return 0;
    /* on his way round it already */ const on = Math.abs(last) > 1;
    let to = 0.8;
    const ray = (s: number, far: number) => {
      let l = far;
      for (const h of [0.45, 1.1]) {
        const t = this.cast(p.x - z * s, p.y + h, p.z + x * s, x, 0, z, l);
        if (t && Math.abs(t.normal.y) < 0.6) l = t.timeOfImpact;
      }
      return l;
    };
    /* a thin post, and before it a gap too narrow for him: with room behind the post he goes round that one */ const wedge = () => {
      const free = (u: number) => ray(u, to + 0.35) >= to + 0.35,
        STEP = 0.035;
      for (const s of on ? [Math.sign(last)] : [1, -1]) {
        let u = 0,
          thin = 0,
          gap = 0;
        if (free(0)) while (u < 0.42 && free(u * s)) u += STEP;
        else while (u > -0.25 && !free((u - STEP) * s)) u -= STEP;
        if (u >= 0.42 || u <= -0.25) continue;
        while (thin < 0.17 && !free((u + thin) * s)) thin += STEP;
        if (thin >= 0.17 || ![0.05, 0.17, 0.29, 0.41, 0.53].every((v) => free((u + thin + v) * s))) continue;
        while (!on && gap < 0.6 && free((u - STEP - gap) * s)) gap += 0.05;
        if (gap < 0.6) return s * WEDGE;
      }
      return 0;
    };
    for (const s of [0, 0.2, -0.2]) to = Math.min(to, ray(s, 0.8));
    if (to >= 0.8) {
      if (!stuck) return 0;
      const beside = (s: number) => Math.min(...[0.24, 0.275, 0.31].map((u) => ray(u * s, 0.8)));
      to = on ? beside(Math.sign(last)) : Math.max(beside(1), beside(-1));
      return to < 0.4 ? wedge() : 0;
    }
    /* how many steps of 19 cm to that side until he has room, as wide as he is */ const steps = (s: number) => {
      let free = 0;
      for (let i = -1; i < 5; i++) {
        free = ray(i * 0.19 * s, to + 0.35) >= to + 0.35 ? free + 1 : 0;
        if (free === 3) return i - 1;
      }
      return 9;
    };
    const r = steps(1),
      l = steps(-1),
      side = r + l > 6 ? 0 : r === l ? Math.sign(last) || 1 : r < l + (last < 0 ? 0 : 0.5) - (last > 0 ? 0 : 0.5) ? 1 : -1;
    return side ? side * Math.min(1, (0.8 - to) / 0.35) : stuck ? wedge() : 0;
  }
  /** Metres that `p`, so thick, lies in the first wall on the way to it; `out` is then the way out, level. Below 0: so much room is left, at most SPARE. */
  deep(p: THREE.Vector3, thick: number, out: THREE.Vector3) {
    const w = 0.55 + 0.45 * Math.max(0, Math.min(1, (p.y - this.at.y - 0.9) / 0.4)),
      o = from.copy(this.at);
    o.x += this.lean.x * w;
    o.z += this.lean.z * w;
    const dx = p.x - o.x,
      dz = p.z - o.z,
      l = Math.hypot(dx, dz);
    if (!this.near || l < 0.03) return -SPARE;
    const h = this.cast(o.x, p.y, o.z, dx / l, 0, dz / l, l + (thick + SPARE) * 2);
    if (!h || h.timeOfImpact < 0.01 || Math.abs(h.normal.y) > 0.6) return -SPARE;
    const flat = Math.hypot(h.normal.x, h.normal.z);
    out.set(h.normal.x / flat, 0, h.normal.z / flat);
    const to = h.timeOfImpact,
      into = thick + (l - to) * -((out.x * dx + out.z * dz) / l);
    if (into <= 0) return Math.max(-SPARE, into);
    if (p.y < o.y + RISE) {
      const s = (to + 0.02) / l,
        top = this.cast(o.x + dx * s, o.y + RISE, o.z + dz * s, 0, -1, 0, RISE);
      if (top && top.timeOfImpact > 0.001) return 0;
    }
    /* a hand on top of it */ const over = this.cast(p.x, p.y + 0.35, p.z, 0, -1, 0, 0.35 + thick);
    return over && over.timeOfImpact > 0.3 ? 0 : into;
  }
}

/** A long thing in both hands: turned aside about the hand that holds it, until no end of it is in a wall. */
export class Aside {
  private by = new THREE.Quaternion();
  private off = V();
  private low = 1;
  constructor(private room: Room) {}
  /** `p`, `r` place it in the space of `root`; `butt` and `tip` are its ends in its own; `k`: how much of it is wanted. */
  keep(root: THREE.Object3D, p: THREE.Vector3, r: THREE.Quaternion, butt: THREE.Vector3, tip: THREE.Vector3, k: number, dt: number) {
    const { by, off } = this;
    turn.identity();
    move.set(0, 0, 0);
    if (this.room.near && k > 0.01) {
      q.copy(root.quaternion).multiply(r);
      hub.copy(p).applyQuaternion(root.quaternion).add(root.position);
      /* the way it once went it keeps, or it would swing through the wall */ if (Math.abs(by.w) > 0.999)
        this.low = b.subVectors(tip, butt).applyQuaternion(q).normalize().y < -0.12 ? -1 : 1;
      for (let i = 0; i < 6; i++) {
        /* the grip itself first: all of it comes back to him */ const grip = this.room.deep(b.copy(hub).add(move), 0.05, n);
        if (grip > 0.004) move.addScaledVector(n, grip);
        if (move.length() > 0.3) move.setLength(0.3);
        let worst = 0.004,
          lever = 0;
        for (const s of [1, 0.72, 0.45, 0]) {
          a.lerpVectors(butt, tip, s).applyQuaternion(q).applyQuaternion(turn);
          const x = this.room.deep(b.copy(a).add(hub).add(move), 0.03, n);
          if (x <= worst || a.length() < 0.16) continue;
          worst = x;
          lever = a.length();
          c.copy(a);
          axis.copy(n);
        }
        if (!lever) break;
        const is = c.dot(axis) / lever,
          to = Math.min(0.97, is + worst / lever);
        /* straight at a wall it has to know whether up or down */ n.copy(axis)
          .addScaledVector(UP, 0.4 * this.low * Math.max(0, -is))
          .normalize();
        n.crossVectors(c, n).normalize();
        turn.premultiply(q1.setFromAxisAngle(n, Math.min(1.2, (Math.asin(to) - Math.asin(Math.max(-1, is))) * 1.05)));
      }
      if (k < 1) (turn.slerp(q1.identity(), 1 - k), move.multiplyScalar(k));
    }
    const far = by.angleTo(turn),
      out = turn.angleTo(q1.identity()) > by.angleTo(q1) - 1e-3;
    const fast = Math.min(1, (30 * dt) / Math.max(far, 1e-3));
    if (far < 1e-3) by.copy(turn);
    else if (out) by.slerp(turn, fast);
    else {
      by.slerp(turn, 1 - Math.exp(-7 * dt));
      /* no resting in a wall on the way back */ a.copy(tip).applyQuaternion(q).applyQuaternion(by).add(hub).add(off);
      if (this.room.deep(a, 0.03, n) > 0.03) by.slerp(turn, fast);
    }
    follow(off, move, dt, 3);
    if (Math.abs(by.w) > 0.999999 && off.lengthSq() < 1e-8) return;
    q.copy(root.quaternion).invert();
    /* the turn, said in the space of the body */ q1.copy(q).multiply(by).multiply(root.quaternion);
    r.premultiply(q1);
    p.add(c.copy(off).applyQuaternion(q));
  }
}
