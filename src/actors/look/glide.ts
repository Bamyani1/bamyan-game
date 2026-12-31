import * as THREE from 'three';

const a = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  one = new THREE.Quaternion();
/** How far a thing that starts and stops softly has got, at s of its way. */
export const soft = (s: number) => s * s * s * (10 + s * (6 * s - 15)),
  /** and what is left of the speed it had, times the time */ rest = (s: number) => s * (1 + s * s * (s * (8 - 3 * s) - 6));

/** Out of his own step into a way that is laid out for him, the saddle of a horse for example: hips, feet and turn begin where they are, with the speed they have, and what lies between fades. */
export class Onset {
  private t = 9;
  private off: { p: THREE.Vector3; v: THREE.Vector3; new: boolean }[] = [];
  private skew = 0;
  constructor(private dur = 0.42) {}
  start(at: readonly { p: THREE.Vector3; v: THREE.Vector3 }[], skew: number) {
    this.t = 0;
    this.skew = skew;
    this.off = at.map((o) => ({ p: o.p.clone(), v: o.v.clone(), new: true }));
  }
  stop() {
    this.t = 9;
  }
  step(dt: number) {
    this.t += dt;
  }
  /** what is left of the turn */ get turn() {
    return this.t < this.dur ? this.skew * (1 - soft(this.t / this.dur)) : 0;
  }
  /** Adds what is left to the place on the way. */
  from(i: number, p: THREE.Vector3) {
    const o = this.off[i];
    if (!o || this.t >= this.dur) return p;
    if (o.new) {
      o.p.sub(p);
      o.new = false;
    }
    const s = this.t / this.dur;
    return p.addScaledVector(o.p, 1 - soft(s)).addScaledVector(o.v, this.dur * rest(s));
  }
}

/** A hand on its way from one thing to the next, or back to its own movement. It keeps the speed it has and comes to rest at the new place, wherever that goes meanwhile. All in the space of the figure. */
export class Glide {
  /** where it is, and how it is turned */ readonly p = new THREE.Vector3();
  readonly turn = new THREE.Quaternion();
  /** 0 a hand of its own .. 1 it has hold of something */ held = 0;
  /** how far the fingers are closed */ grip = 0;
  /** it has not arrived yet */ on = false;
  private key: unknown = undefined;
  private t = 0;
  private time = 1;
  private off = new THREE.Vector3();
  private v = new THREE.Vector3();
  private tilt = new THREE.Quaternion();
  private last = new THREE.Vector3();
  private was = new THREE.Vector3();
  private speed = new THREE.Vector3();
  private from = 0;
  private fist = 0;
  /** 0 nothing is known of it yet, 1 a place, 2 also its speed */ private seen = 0;
  private fresh = false;
  /** Where the hand really is in this picture, while nothing glides; `held`, `grip`: how much of it is somebody's else. */
  saw(p: THREE.Vector3, turn: THREE.Quaternion, held: number, grip: number, dt: number) {
    this.track(p, dt);
    this.p.copy(p);
    this.turn.copy(turn);
    this.key = '';
    this.held = held;
    this.grip = held * grip;
    this.on = false;
  }
  /** On its way it goes round his shoulder, not through it: `out`, which way if it would hit it. */
  round(shoulder: THREE.Vector3, out: THREE.Vector3, r: number) {
    if (!this.on) return;
    a.subVectors(this.p, shoulder);
    const d = a.length();
    if (d >= r) return;
    const near = 1 - d / r,
      s = Math.min(1, 3 * Math.sin((Math.PI * this.t) / this.time));
    a.addScaledVector(out, r * near * near);
    this.p.addScaledVector(a.setLength(r).add(shoulder).sub(this.p), s * soft(Math.min(1, near * 2.5)));
  }
  forget() {
    this.seen = 0;
    this.key = undefined;
    this.held = this.grip = 0;
    this.on = false;
  }
  /** On its way, or it still holds something that somebody else now has to take over. */ get busy() {
    return this.on || (this.held > 0 && this.key !== '');
  }
  private track(p: THREE.Vector3, dt: number) {
    if (this.seen && dt > 0) this.speed.subVectors(p, this.was).divideScalar(dt);
    if (this.speed.lengthSq() > 25) this.speed.setLength(5);
    this.was.copy(p);
    this.seen = Math.min(2, this.seen + 1);
  }
  /** `key`: what it goes to, null its own movement; `to`, `turn`: where that is now. */
  step(key: unknown, to: THREE.Vector3, turn: THREE.Quaternion, grip: number, dt: number) {
    if (key !== this.key) {
      const far = this.seen ? this.p.distanceTo(to) : 9;
      this.key = key;
      this.from = this.held;
      this.fist = this.grip;
      this.t = 0;
      this.on = this.fresh = far < 1.3;
      this.time = Math.min(0.55, 0.2 + 0.42 * far);
      if (this.on) {
        this.v.copy(this.speed).multiplyScalar(this.seen > 1 ? 1 : 0);
        this.off.copy(this.p).addScaledVector(this.v, dt).sub(to);
        this.tilt.copy(this.turn).multiply(q.copy(turn).invert());
        if (this.tilt.w < 0) this.tilt.set(-this.tilt.x, -this.tilt.y, -this.tilt.z, -this.tilt.w);
      }
    } else if (this.on && dt > 0) {
      this.t += dt;
      /* only now is it known how fast the new place goes itself */ if (this.fresh) this.v.sub(a.subVectors(to, this.last).divideScalar(dt).clampLength(0, 3));
      this.fresh = false;
      if (this.t >= this.time) this.on = false;
    }
    this.last.copy(to);
    const s = this.on ? this.t / this.time : 1,
      k = soft(s),
      goal = key === null ? 0 : 1;
    this.held = this.from + (goal - this.from) * k;
    /* a hand opens on its way */ this.grip = (this.fist + ((goal ? grip : 0) - this.fist) * k) * (1 - 0.7 * Math.sin(Math.PI * s));
    this.p.copy(to);
    this.turn.copy(turn);
    if (this.on) {
      this.p.addScaledVector(this.off, 1 - k).addScaledVector(this.v, this.time * rest(s));
      this.turn.premultiply(q.slerpQuaternions(one, this.tilt, 1 - k));
    }
    this.track(this.p, dt);
  }
}
