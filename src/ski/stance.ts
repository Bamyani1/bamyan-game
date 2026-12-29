/** How he stands on his skis: knees, back, arms and poles follow what the snow does to him. No recording of a skier is free to use, so the pose is worked out from the ride: his body leans against its own weight, his legs give way and his hands lead.
 *  The snow plough, the crouch and the swing of the poles are after Versant by red-reddington (MIT, see docs/credits). */
import * as THREE from 'three';
import type { Palm, Rig } from '../actors/rig';
import { G, wrap, type Glide } from './glide';
import { HIGH, POLE, type Gear } from './gear';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  a = V(),
  b = V(),
  c = V(),
  q = new THREE.Quaternion(),
  m = new THREE.Matrix4(),
  e = new THREE.Euler(),
  DOWN = V(0, -1, 0),
  HANG = V(0, -1, -0.22);
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x),
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  /** 0 to 1 and back between three moments */ bump = (x: number, t0: number, t1: number, t2: number) => smooth((x - t0) / (t1 - t0)) * (1 - smooth((x - t1) / (t2 - t1)));
/** One hand and the pole in it: the left one, the right one is its mirror. */
interface Arm {
  /** the fist, from the point between his feet */ p: THREE.Vector3;
  /** along the pole to its tip */ d: THREE.Vector3;
}
const arm = (x: number, y: number, z: number, dx: number, dy: number, dz: number): Arm => ({ p: V(x, y, z), d: V(dx, dy, dz).normalize() });
/** heights here are over his hips */ const REST = arm(0.33, 0.1, 0.3, 0.05, -0.99, 0.1),
  RIDE = arm(0.37, 0.12, 0.43, 0.13, -0.66, -0.74),
  WEDGE = arm(0.36, 0.1, 0.42, 0.2, -0.6, -0.78),
  FORE = arm(0.3, 0.32, 0.58, 0.04, -0.97, -0.22),
  LAST = arm(0.32, -0.12, -0.3, 0.1, -0.36, -0.93),
  STAB = arm(0.36, 0.2, 0.6, 0.12, -0.96, 0.26),
  /** at the rope: it runs on his right, his left hand comes across to it */ ROPE = [arm(-0.3, 0.03, 0.24, 0.2, -0.75, -0.62), arm(0.37, 0.07, 0.52, 0, -0.75, -0.65)],
  FLY = arm(0.46, 0.24, 0.36, 0.3, -0.55, -0.78);

export class Stance {
  /** the body on its way down after a landing, metres and metres a second */ private give = 0;
  private giveV = 0;
  private along = 0;
  private pitch = 0;
  private roll = 0;
  private sink = 0.1;
  private bend = 0.3;
  private half = 0.13;
  private stab = [9, 9];
  private was = 0;
  private hands = [arm(0.33, 1.1, 0.3, 0, -1, 0), arm(-0.33, 1.1, 0.3, 0, -1, 0)];
  /** where the bones of his toes and their foot are in the list of places */ private toe: [number, number][] = [];
  /** the same poles after his body has turned and leaned */ private stick = [V(0, -1, 0), V(0, -1, 0)];
  private speed = 0;
  private fly = 0;
  private lift = [0, 0];
  private step = [0, 0];
  private toes = 0;
  /** 0..1 both hands on the rope of the lift */ private rope = 0;
  private skiAt = [new THREE.Matrix4(), new THREE.Matrix4()];
  private poleAt = [new THREE.Matrix4(), new THREE.Matrix4()];
  private offs: THREE.Matrix4[] | null = null;
  /** seconds since a turn began with a pole in the snow: for its sound */ poled = 9;
  /** how far his feet are ahead of his hips */ get ahead() {
    return 0.05 + 0.34 * this.sink;
  }
  start() {
    this.give = this.giveV = this.along = this.pitch = this.roll = this.speed = this.fly = this.toes = this.rope = 0;
    this.sink = 0.1;
    this.bend = 0.3;
    this.stab = [9, 9];
    this.offs = null;
  }
  /** His own shoes are bigger than the shells of the boots: inside them his feet are slim, and his toes are not there. */
  shod(r: Rig, on: boolean) {
    this.toe.length = 0;
    const B = r.def.bones,
      own = r.def.girth;
    r.girth ??= new Float32Array(B.length * 3).fill(1);
    for (const k of ['L_Foot', 'R_Foot'] as const)
      for (let i = r.key[k], top = i; i < B.length; i++) {
        let j = i;
        while (j > top) j = B[j].parent;
        if (j === top && on && i > top) this.toe.push([i * 3, top * 3]);
        if (j === top) for (let q = i * 3; q < i * 3 + 3; q++) r.girth[q] = (own ? own[q] : 1) * (!on ? 1 : i === top ? 0.58 : 0.02);
      }
  }
  /** Leaves the rig as it was. */
  end(r: Rig) {
    for (let i = 0; i < 2; i++) {
      r.footW[i] = r.palms[i].w = r.palms[i].dir = r.kneeOut[i] = 0;
      r.palms[i].elbow = undefined;
    }
    r.sink = r.bend = r.twist = r.elbows = r.tilt = 0;
  }
  /** Before the bones are placed. */
  pose(r: Rig, g: Glide, dt: number, roped = false) {
    this.offs = null;
    const k = (n: number) => 1 - Math.exp(-n * dt),
      v = g.speed,
      air = g.air > 0,
      go = smooth((v - 1.2) / 4);
    if (dt > 0) this.along += (clamp((v - this.speed) / dt, -9, 6) - this.along) * k(5);
    this.speed = v;
    this.fly += ((air ? 1 : 0) - this.fly) * k(air ? 7 : 12);
    this.rope += ((roped ? 1 : 0) - this.rope) * k(7);
    // a landing goes into his knees and comes back out of them
    if (g.hit > 0.6) this.giveV += Math.min(3.2, g.hit * 0.36);
    for (let left = dt; left > 1e-5; ) {
      const h = Math.min(left, 1 / 120);
      left -= h;
      this.giveV += (-95 * this.give - 15 * this.giveV) * h;
      this.give = clamp(this.give + this.giveV * h, -0.05, 0.36);
    }
    // his weight and what pulls at him: the body stands along the sum of both
    const n = g.n,
      h = g.heading,
      f = a.set(Math.sin(h), 0, Math.cos(h)),
      ahead = f.x * n.x + f.z * n.z,
      left = f.z * n.x - f.x * n.z,
      slope = Math.atan2(ahead, n.y),
      side = Math.atan2(left, n.y),
      turns = Math.cos(wrap(g.way - h)),
      pull = Math.tan(g.lean) * turns,
      back = Math.sin(wrap(g.way - h)) * this.along,
      to = air ? 0 : clamp(Math.atan2(this.along * turns, G) - slope, -0.42, 0.24),
      ro = air ? g.lean * 0.5 : clamp(Math.atan(pull + back / G) - side, -1, 1);
    this.pitch += (to - this.pitch) * k(9);
    this.roll += (ro - this.roll) * k(14);
    const R = this.roll,
      climb = g.push === 'climb' ? 1 : 0,
      pole = g.push === 'poles' && g.beat > 0 ? g.beat : 0,
      dip = pole ? bump(pole, 0.12, 0.5, 0.95) : 0,
      edge = Math.abs(R),
      flex = 0.045 + 0.1 * go + 0.22 * g.tuck + 0.07 * g.plough + 0.05 * edge + 0.1 * dip + 0.05 * climb + 0.13 * bump(g.air, 0.02, 0.35, 2.6) + 0.1 * clamp(g.load - 1, -0.6, 1) * go;
    this.sink += (flex - this.sink) * k(9);
    this.bend += (0.16 + 0.24 * go + 0.72 * g.tuck - 0.1 * g.plough + 0.55 * dip + 0.16 * climb + 0.12 * this.fly + 0.12 * edge - this.bend) * k(8);
    const sink = clamp(this.sink + this.give, 0, 0.5);
    r.roll = -R;
    r.pitch = this.pitch;
    r.sink = sink;
    r.bend = Math.min(1.25, this.bend + this.give * 1.1);
    /* legs lean more than the chest, which looks down the hill */ r.tilt = 0.34 * R;
    r.twist = clamp(wrap(g.way - h) * 0.75 - g.rate * 0.16 - 0.3 * this.rope, -0.95, 0.95);
    r.lookPitch = Math.min(0.75, r.lookPitch + r.bend * 0.62);
    r.lookYaw = clamp(r.lookYaw + clamp(wrap(g.way - h), -0.6, 0.6) * 0.6 + g.rate * 0.12, -1.1, 1.1);
    r.elbows = 0.75;
    // feet
    const wide = 0.115 + 0.05 * go - 0.02 * g.tuck + 0.13 * g.plough + 0.05 * climb;
    this.half += (wide - this.half) * k(8);
    this.toes += (climb * 0.44 - g.plough * 0.3 - this.toes) * k(8);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        inner = R * s > 0 ? 1 : -1;
      let z = this.ahead + 0.09 * clamp(edge * 1.6) * inner + 0.06 * Math.abs(g.across) * (g.across * s > 0 ? 1 : -1),
        y = 0;
      if (climb) {
        const u = (g.beat + (i ? 0.5 : 0)) % 1,
          w = u < 0.56 ? 0 : smooth((u - 0.56) / 0.44);
        z += u < 0.56 ? 0.28 - u : -0.28 + 0.56 * w;
        y = u < 0.56 ? 0 : 0.085 * Math.sin(Math.PI * w);
      }
      this.step[i] += (z - this.step[i]) * k(climb ? 22 : 9);
      this.lift[i] += (y - this.lift[i]) * k(22);
      const tip = clamp(R * (1 + 0.12 * inner) - s * g.plough * 0.2 - s * climb * 0.18, -1, 1),
        T = r.footT[i].set(s * this.half + Math.sin(tip) * HIGH, Math.cos(tip) * HIGH + this.lift[i], this.step[i]);
      r.footW[i] = 1;
      r.footTilt[i] = 0;
      r.kneeOut[i] = clamp(0.1 + 0.16 * inner * clamp(edge * 2) - 0.32 * g.plough + 0.2 * climb, -0.4, 0.5);
      q.setFromEuler(e.set(0, s * this.toes, -tip, 'YXZ'));
      this.skiAt[i].compose(T, q, a.set(1, 1, 1));
      this.arm(r, i, s, g, dt, { go, pole, climb, sink, k });
    }
    if (Math.abs(g.rate) > 0.22 && Math.sign(g.rate) !== this.was && !g.tuck) {
      this.was = Math.sign(g.rate);
      if (v > 3.5 && v < 19 && !air && this.half < 0.2) this.stab[g.rate > 0 ? 0 : 1] = this.poled = 0;
    }
    this.poled += dt;
  }
  private arm(r: Rig, i: number, s: number, g: Glide, dt: number, o: { go: number; pole: number; climb: number; sink: number; k: (n: number) => number }) {
    const H = this.hands[i],
      hip = 0.95 - o.sink,
      bow = r.bend,
      P = b.copy(REST.p).lerp(RIDE.p, o.go),
      D = c.copy(REST.d).lerp(RIDE.d, o.go);
    P.lerp(WEDGE.p, g.plough * 0.8);
    D.lerp(WEDGE.d, g.plough * 0.8);
    P.y += hip;
    if (g.tuck > 0.01) {
      const up = 0.44 * Math.cos(bow * 0.85),
        out = 0.44 * Math.sin(bow * 0.85);
      P.lerp(a.set(0.085, hip + up + 0.02, out + 0.37), g.tuck);
      D.lerp(a.set(0.1, -0.13, -0.98), g.tuck);
    }
    P.lerp(a.copy(FLY.p).setY(FLY.p.y + hip + 0.04 * Math.sin(g.air * 9 + i * 2)), this.fly);
    D.lerp(FLY.d, this.fly);
    let quick = 11;
    if (o.pole) {
      /* both poles in front of him into the snow, pushed back past his hips, and round again */ const u = o.pole,
        w = u < 0.14 ? 0 : u < 0.56 ? smooth((u - 0.14) / 0.42) : 1 - smooth((u - 0.56) / 0.44);
      P.copy(FORE.p).lerp(LAST.p, w);
      P.y += hip - 0.05 * Math.sin(Math.PI * w);
      D.copy(FORE.d).lerp(LAST.d, w);
      quick = 24;
    } else if (o.climb) {
      const u = (g.beat + (i ? 0 : 0.5)) % 1,
        w = u < 0.56 ? u / 0.56 : 1 - smooth((u - 0.56) / 0.44);
      P.copy(FORE.p).lerp(LAST.p, 0.08 + 0.42 * w);
      P.y += hip;
      P.x += 0.08;
      D.copy(FORE.d).lerp(LAST.d, 0.1 + 0.4 * w);
      quick = 18;
    }
    const t = (this.stab[i] += dt);
    if (t < 0.62) {
      const w = bump(t, 0, 0.16, 0.6);
      P.lerp(a.copy(STAB.p).setY(STAB.p.y + hip - 0.1 * smooth((t - 0.16) / 0.3)).setZ(STAB.p.z - 0.25 * smooth((t - 0.16) / 0.4)), w);
      D.lerp(a.copy(STAB.d).setZ(STAB.d.z - 1.1 * smooth((t - 0.16) / 0.36)), w);
      quick = 26;
    }
    if (this.rope > 0.01) {
      P.lerp(a.copy(ROPE[i].p).setY(ROPE[i].p.y + hip), this.rope);
      D.lerp(ROPE[i].d, this.rope);
    }
    P.x *= s;
    D.x *= s;
    H.p.lerp(P, o.k(quick));
    H.d.lerp(D, o.k(quick)).normalize();
    // hands and poles go with his chest: round with it, and over to the side he leans to; the poles hang a little
    const L: Palm = r.palms[i],
      d = this.stick[i].copy(H.d).applyEuler(e.set(r.pitch, r.twist * 0.7, r.roll * 0.55, 'ZXY')),
      n = L.n.set(-s, 0, 0).applyEuler(e);
    // the fist closes round the grip: the pole runs across the palm
    n.addScaledVector(d, -n.dot(d)).normalize();
    L.f.copy(d).negate();
    if (i) L.f.crossVectors(n, L.f);
    else L.f.cross(n);
    L.f.normalize();
    L.p.copy(H.p).applyEuler(e.set(r.pitch, r.twist * 0.7, r.roll * 0.93, 'ZXY'));
    L.w = L.dir = L.grip = 1;
    L.elbow = undefined;
  }
  /** After the bones are placed: skis on his feet, poles in his fists. `lies`: he has fallen and they go where feet and hands go. */
  wear(r: Rig, o: Gear, lies: boolean) {
    if (lies && !this.offs) {
      const at = (k: 'L_Foot' | 'R_Foot' | 'L_Hand' | 'R_Hand', w: THREE.Matrix4) => this.bone(r, k, new THREE.Matrix4()).invert().multiply(w);
      this.offs = [at('L_Foot', this.skiAt[0]), at('R_Foot', this.skiAt[1]), at('L_Hand', this.poleAt[0]), at('R_Hand', this.poleAt[1])];
    }
    for (const [t, f] of this.toe) for (let q = 0; q < 3; q++) r.mp[t + q] = r.mp[f + q];
    for (let i = 0; i < 2; i++) {
      const S = o.skis[i],
        P = o.poles[i];
      S.matrixAutoUpdate = P.matrixAutoUpdate = false;
      if (lies) {
        this.bone(r, i ? 'R_Foot' : 'L_Foot', S.matrix).multiply(this.offs![i]);
        this.bone(r, i ? 'R_Hand' : 'L_Hand', P.matrix).multiply(this.offs![i + 2]);
      } else {
        S.matrix.copy(this.skiAt[i]);
        r.palm(i, a);
        a.addScaledVector(r.palms[i].n, 0.012);
        /* at the rope the poles hang from his wrists */ q.setFromUnitVectors(DOWN, c.copy(this.stick[i]).lerp(HANG, 0.9 * this.rope).normalize());
        P.matrix.copy(this.poleAt[i].compose(a, q, b.set(1, 1, 1)));
      }
      S.matrixWorldNeedsUpdate = P.matrixWorldNeedsUpdate = true;
    }
  }
  private bone(r: Rig, k: 'L_Foot' | 'R_Foot' | 'L_Hand' | 'R_Hand', out: THREE.Matrix4) {
    const j = r.key[k] * 3;
    return out.compose(a.fromArray(r.mp, j), q.fromArray(r.mq, (j / 3) * 4), b.set(1, 1, 1));
  }
  /** Where a ski touches the snow, in the world: `z` along it. */
  touch(root: THREE.Object3D, i: number, z: number, out: THREE.Vector3) {
    return out.set(0, -HIGH, z).applyMatrix4(m.multiplyMatrices(root.matrixWorld, this.skiAt[i]));
  }
  /** The tip of a pole, in the world. */
  tip(root: THREE.Object3D, i: number, out: THREE.Vector3) {
    return out.set(0, -POLE, 0).applyMatrix4(m.multiplyMatrices(root.matrixWorld, this.poleAt[i]));
  }
}
