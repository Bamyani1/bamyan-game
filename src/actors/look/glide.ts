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

/** One whole movement hands over to another: every joint keeps its place and its speed, and what lies between the two fades. No mixing, so a fist is never half in one blow and half in the next. */
export class Ease {
  private a: Float32Array;
  private b: Float32Array;
  private c: Float32Array;
  private off: Float32Array;
  private v: Float32Array;
  private hip = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0]);
  /** pictures seen so far */ private seen = 0;
  private t = 9;
  private dur = 0.2;
  private fresh = 0;
  /** how long the last picture lasted */ private lap = 1 / 60;
  constructor(private n: number) {
    [this.a, this.b, this.c] = [0, 0, 0].map(() => new Float32Array(n * 4));
    [this.off, this.v] = [0, 0].map(() => new Float32Array(n * 3));
  }
  /** Its last two pictures are known. */ get knows() {
    return this.seen > 1;
  }
  /** It begins with the next picture. */ get starts() {
    return this.fresh === 2;
  }
  /** From the next picture on something else moves him. */
  start(dur: number) {
    if (!this.knows) return;
    /* two at once, a guard that ends and a blow that begins: the quicker one counts */ this.dur = this.fresh === 2 ? Math.min(this.dur, dur) : dur;
    this.fresh = 2;
  }
  /** `q`: the joints, `p`: the hips and their turn, as the clips have them now; both are changed. */
  step(q: Float32Array, p: number[], dt: number) {
    if (dt <= 0) return;
    const { a, b, c, off, v, n } = this,
      [ha, hb, hc, ho, hv] = this.hip;
    if (this.fresh === 2) {
      this.t = 0;
      for (let i = 0; i < n; i++) {
        turned(a, b, i, v, 1 / this.lap, 24);
        turned(a, q, i, off, 1, 9);
        for (let k = i * 3; k < i * 3 + 3; k++) off[k] += v[k] * dt;
      }
      for (let k = 0; k < 4; k++) {
        hv[k] = Math.max(-4, Math.min(4, (ha[k] - hb[k]) / this.lap));
        ho[k] = ha[k] + hv[k] * dt - p[k];
      }
      c.set(q);
      for (let k = 0; k < 4; k++) hc[k] = p[k];
      this.fresh = 1;
    } else if (this.t < this.dur) {
      this.t += dt;
      if (this.fresh) {
        /* only now is it known how fast the new movement is itself */ for (let i = 0; i < n; i++) turned(q, c, i, v, -1 / dt, 24, true);
        for (let k = 0; k < 4; k++) hv[k] -= Math.max(-4, Math.min(4, (p[k] - hc[k]) / dt));
        this.fresh = 0;
      }
    }
    if (this.t < this.dur) {
      const s = this.t / this.dur,
        k = 1 - soft(s),
        r = this.dur * rest(s);
      for (let i = 0; i < n; i++) {
        const j = i * 3,
          x = off[j] * k + v[j] * r,
          y = off[j + 1] * k + v[j + 1] * r,
          z = off[j + 2] * k + v[j + 2] * r,
          l = Math.hypot(x, y, z);
        if (l < 1e-5) continue;
        const o = i * 4,
          m = Math.sin(l / 2) / l,
          w = Math.cos(l / 2),
          X = x * m,
          Y = y * m,
          Z = z * m,
          [e, f, g, h] = [q[o], q[o + 1], q[o + 2], q[o + 3]];
        q[o] = w * e + X * h + Y * g - Z * f;
        q[o + 1] = w * f + Y * h + Z * e - X * g;
        q[o + 2] = w * g + Z * h + X * f - Y * e;
        q[o + 3] = w * h - X * e - Y * f - Z * g;
      }
      for (let i = 0; i < 4; i++) p[i] += ho[i] * k + hv[i] * r;
    }
    this.a = b;
    this.b = a;
    b.set(q);
    for (let k = 0; k < 4; k++) {
      hb[k] = ha[k];
      ha[k] = p[k];
    }
    this.lap = dt;
    this.seen++;
  }
}
/** The turn from joint `i` of `y` to that of `x`, as an axis times its angle, times `k`, no longer than `most`; `add`: on top of what is there. */
function turned(x: Float32Array, y: Float32Array, i: number, out: Float32Array, k: number, most: number, add = false) {
  const o = i * 4,
    [a, b, c, d] = [x[o], x[o + 1], x[o + 2], x[o + 3]],
    [e, f, g, h] = [-y[o], -y[o + 1], -y[o + 2], y[o + 3]];
  let X = d * e + a * h + b * g - c * f,
    Y = d * f + b * h + c * e - a * g,
    Z = d * g + c * h + a * f - b * e;
  const w = d * h - a * e - b * f - c * g,
    s = Math.hypot(X, Y, Z),
    l = s < 1e-6 ? 0 : (2 * Math.atan2(s, Math.abs(w)) * Math.sign(w || 1)) / s,
    m = Math.min(1, most / Math.max(1e-6, s * Math.abs(l * k))) * l * k,
    j = i * 3;
  X *= m;
  Y *= m;
  Z *= m;
  out[j] = add ? out[j] + X : X;
  out[j + 1] = add ? out[j + 1] + Y : Y;
  out[j + 2] = add ? out[j + 2] + Z : Z;
}
