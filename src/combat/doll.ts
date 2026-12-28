/** A body of sixteen heavy pieces that falls by its own weight. Small steps, each corrected in place and turn (after Müller and others, "Detailed Rigid Body Simulation with Extended Position Based Dynamics", 2020), because the joint package of Rapier knows no limits for shoulders and hips. Rapier only tells where the ground and the walls are. */
export const N = 16;
export const HIPS = 0,
  BELLY = 1,
  CHEST = 2,
  HEAD = 3,
  ARM = [4, 7] as const,
  FORE = [5, 8] as const,
  HAND = [6, 9] as const,
  THIGH = [10, 13] as const,
  CALF = [11, 14] as const,
  FOOT = [12, 15] as const;
/** The nearest solid point: out = place, 1 when the asked point is inside, speed of what is there. `kind` 0 the open ground, 1 everything built or driven. False: nothing near. */
export type Near = (kind: 0 | 1, x: number, y: number, z: number, within: number, out: Float64Array) => boolean;

/** kg, and how thick (m), for a man of 75 kg; hands and feet are a little heavier than real ones, that keeps the chain calm */
const KG = [11, 10, 20, 5.5, 2.2, 1.6, 1, 2.2, 1.6, 1, 8.5, 3.6, 1.5, 8.5, 3.6, 1.5],
  THICK = [0.12, 0.12, 0.13, 0.1, 0.05, 0.045, 0.045, 0.05, 0.045, 0.045, 0.08, 0.06, 0.06, 0.08, 0.06, 0.06];
/** Middle of the weight along the bone, in parts of its length */ const MID = [0, 0, 0, 0, 0.45, 0.45, 0, 0.45, 0.45, 0, 0.42, 0.42, 0, 0.42, 0.42, 0];
/** Joint k holds piece k + 1. */
const ON = [HIPS, BELLY, CHEST, CHEST, 4, 5, CHEST, 7, 8, HIPS, 10, 11, HIPS, 13, 14];
/** Middle of what a joint can do (turn of the piece seen from the one before), and how far it goes from there: twist, and the two ways it swings. Measured over all recordings of the game. Left side; the right one is its mirror. */
type Reach = [number, number, number, number, /** twist */ number, number, number];
const SHOULDER: Reach = [0.4, 0.22, 0.87, 0.2, 0.9, 1.05, 1.1],
  ELBOW: Reach = [0, 0, -0.588, 0.809, 0.4, 0.22, 1.13],
  WRIST: Reach = [-0.74, -0.03, 0.02, 0.67, 0.75, 0.35, 0.75],
  HIP: Reach = [-0.372, -0.815, -0.44, 0.03, 0.75, 0.5, 0.95],
  KNEE: Reach = [0, 0, -0.575, 0.818, 0.3, 0.14, 1.19],
  ANKLE: Reach = [0.02, -0.04, 0.05, 0.998, 0.35, 0.28, 0.55];
const mirror = (r: Reach): Reach => [-r[0], -r[1], r[2], r[3], r[4], r[5], r[6]];
const REACH: Reach[] = [
  [0, 0, 0.18, 0.984, 0.26, 0.2, 0.55],
  [0, 0, 0.1, 0.995, 0.26, 0.2, 0.32],
  [0, 0, 0.11, 0.994, 1.05, 0.42, 0.62],
  SHOULDER,
  ELBOW,
  WRIST,
  mirror(SHOULDER),
  ELBOW,
  mirror(WRIST),
  HIP,
  KNEE,
  ANKLE,
  mirror(HIP),
  KNEE,
  mirror(ANKLE),
];
/** Round points that touch the world: piece, along the bone (parts of its length for limbs, metres otherwise), forward, to the side, thickness, grip */
const BALLS: [number, number, number, number, number][] = [
  [HIPS, -0.03, -0.035, 0.085, 0.1],
  [HIPS, -0.03, -0.035, -0.085, 0.1],
  [HIPS, 0.06, 0.04, 0, 0.1],
  [BELLY, -0.02, 0.015, 0.05, 0.115],
  [BELLY, -0.02, 0.015, -0.05, 0.115],
  [CHEST, 0.06, 0.01, 0.075, 0.12],
  [CHEST, 0.06, 0.01, -0.075, 0.12],
  [CHEST, 0.14, -0.01, 0.16, 0.065],
  [CHEST, 0.14, -0.01, -0.16, 0.065],
  [HEAD, 0.09, 0.0, 0, 0.105],
  [HEAD, 0.035, 0.065, 0, 0.055],
  ...[0, 1].flatMap((s): [number, number, number, number, number][] => [
    [ARM[s], 0.15, 0, 0, 0.062],
    [ARM[s], 0.6, 0, 0, 0.052],
    [ARM[s], 1, 0, 0, 0.045],
    [FORE[s], 0.5, 0, 0, 0.044],
    [FORE[s], 0.95, 0, 0, 0.034],
    [HAND[s], 0.06, 0, 0, 0.03],
    [HAND[s], 0.14, 0, 0, 0.018],
    [THIGH[s], 0.35, 0, 0, 0.085],
    [THIGH[s], 0.68, 0, 0, 0.074],
    [THIGH[s], 1, 0.005, 0, 0.06],
    [CALF[s], 0.3, -0.012, 0, 0.056],
    [CALF[s], 0.6, -0.008, 0, 0.05],
    [CALF[s], 0.88, 0, 0, 0.043],
    [FOOT[s], 0.062, -0.035, 0, 0.038],
    [FOOT[s], 0.072, 0.1, 0, 0.03],
    [FOOT[s], 0.075, 0.18, 0, 0.026],
  ]),
];
export const NB = BALLS.length;
/** Bars for pieces that must not go through each other: from, to (as above), thickness */
const BARS: [number, number, number, number, number, number, number][] = Array.from({ length: N }, (_, b) =>
  b === HIPS
    ? [0.02, 0, 0.07, 0.02, 0, -0.07, 0.105]
    : b === BELLY
      ? [0, 0.01, 0.05, 0, 0.01, -0.05, 0.115]
      : b === CHEST
        ? [0.06, 0.01, 0.07, 0.06, 0.01, -0.07, 0.12]
        : b === HEAD
          ? [0.03, 0.01, 0, 0.1, 0.01, 0, 0.098]
          : b === 6 || b === 9
            ? [0, 0, 0, 0.14, 0, 0, 0.03]
            : b === 12 || b === 15
              ? [0.05, -0.03, 0, 0.07, 0.16, 0, 0.034]
              : [b === 10 || b === 13 ? 0.25 : 0, 0, 0, 1, 0, 0, THICK[b] - (b === 10 || b === 13 ? 0.012 : 0.005)],
);
const PAIRS = [0, 1].flatMap((s) => {
  const o = 1 - s;
  return [
    [FORE[s], HIPS],
    [FORE[s], BELLY],
    [FORE[s], CHEST],
    [FORE[s], HEAD],
    [HAND[s], HIPS],
    [HAND[s], BELLY],
    [HAND[s], CHEST],
    [HAND[s], HEAD],
    [HAND[s], THIGH[0]],
    [HAND[s], THIGH[1]],
    [FORE[s], THIGH[0]],
    [FORE[s], THIGH[1]],
    [CALF[s], THIGH[o]],
    [FOOT[s], CALF[o]],
    [CALF[s], HIPS],
    ...(s
      ? []
      : [
          [THIGH[0], THIGH[1]],
          [CALF[0], CALF[1]],
          [FORE[0], FORE[1]],
          [HAND[0], FORE[1]],
          [HAND[1], FORE[0]],
          [FOOT[0], FOOT[1]],
        ]),
  ];
});
/** N·m a radian a second of a limp joint */ const DAMP = [9, 9, 1.6, 2, 1, 0.12, 2, 1, 0.12, 6, 3.2, 0.5, 6, 3.2, 0.5];
const KEEP = 3,
  G = 9.81;

export class Doll {
  /** place of the weight, turn, speed, spin */ p = new Float64Array(N * 3);
  q = new Float64Array(N * 4);
  v = new Float64Array(N * 3);
  w = new Float64Array(N * 3);
  private p0 = new Float64Array(N * 3);
  private q0 = new Float64Array(N * 4);
  private im = new Float64Array(N);
  private ii = new Float64Array(N * 3);
  /** from the start of the bone to the middle of its weight */ mid = new Float64Array(N * 3);
  readonly len = new Float64Array(N);
  private ja = new Float64Array(15 * 3);
  private jb = new Float64Array(15 * 3);
  private reach = new Float64Array(15 * 7);
  /** how much further than allowed each joint may still be, because he was like that when he fell */ private over = new Float64Array(15);
  /** muscles: where each joint wants to be (seen from the piece before), how stiff (N·m a radian), how strong at most (N·m), how much flesh and will slow it (1 = DAMP) */ want =
    new Float64Array(15 * 4);
  stiff = new Float64Array(15);
  strong = new Float64Array(15).fill(1e9);
  slow = new Float64Array(15).fill(1);
  private br = new Float64Array(NB * 3);
  readonly rad = new Float64Array(NB);
  /** planes near each ball: normal, distance, speed there, where it was found, age */ private pl = new Float64Array(NB * KEEP * 11);
  private on = new Uint8Array(NB);
  private ln = new Float64Array(NB * KEEP);
  private vn = new Float64Array(NB * KEEP);
  private bar = new Float64Array(N * 7);
  /** how well he grips the ground, per piece */ grip = new Float64Array(N).fill(0.7);
  /** touched this step, per piece: the hardest knock in m/s */ knock = new Float64Array(N);
  touch = new Uint8Array(N);
  /** slows everything, 1/s */ drag = 0;
  private pairs: number[] = [];
  private near = new Float64Array(7);
  /** others who lie or fall here */ others: Doll[] = [];
  still = false;
  lowest = 0;
  /** `at`: starts of the sixteen bones in the world, `turns`: their turns, `u`: size against a man of 1.76 m */
  constructor(
    at: ArrayLike<number>,
    turns: ArrayLike<number>,
    readonly u: number,
  ) {
    const d = (a: number, b: number) => Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]),
      L = this.len,
      u3 = u * u * u;
    for (const s of [0, 1])
      for (const [a, b] of [
        [ARM[s], FORE[s]],
        [FORE[s], HAND[s]],
        [THIGH[s], CALF[s]],
        [CALF[s], FOOT[s]],
      ])
        L[a] = d(a, b);
    for (let b = 0; b < N; b++) {
      const m = KG[b] * u3,
        r = THICK[b] * u,
        l = L[b] || 0.2 * u,
        along = 0.55 * m * r * r,
        across = m * ((l * l) / 12 + r * r * 0.35),
        soft = m < 4 ? 1.7 : 1;
      this.im[b] = 1 / m;
      this.ii[b * 3] = 1 / (along * (m < 4 ? 2.6 : 1.3));
      this.ii[b * 3 + 1] = this.ii[b * 3 + 2] = 1 / (across * soft);
      this.mid[b * 3] = L[b] ? L[b] * MID[b] : [0.03, 0, 0.07, 0.07][b] !== undefined ? [0.03, 0, 0.07, 0.07][b] * u : 0.05 * u;
    }
    for (let b = 0; b < N; b++) for (let k = 0; k < 4; k++) this.q[b * 4 + k] = turns[b * 4 + k];
    for (let b = 0; b < N; b++) {
      rot(this.q, b, this.mid[b * 3], 0, 0);
      this.p[b * 3] = at[b * 3] + X;
      this.p[b * 3 + 1] = at[b * 3 + 1] + Y;
      this.p[b * 3 + 2] = at[b * 3 + 2] + Z;
    }
    for (let j = 0; j < 15; j++) {
      const c = j + 1,
        a = ON[j];
      back(this.q, a, at[c * 3] - this.p[a * 3], at[c * 3 + 1] - this.p[a * 3 + 1], at[c * 3 + 2] - this.p[a * 3 + 2]);
      this.ja[j * 3] = X;
      this.ja[j * 3 + 1] = Y;
      this.ja[j * 3 + 2] = Z;
      this.jb[j * 3] = -this.mid[c * 3];
      const R = REACH[j],
        l = Math.hypot(R[0], R[1], R[2], R[3]);
      for (let k = 0; k < 7; k++) this.reach[j * 7 + k] = k < 4 ? R[k] / l : R[k];
      this.over[j] = 0;
      this.want.set(this.rel(j), j * 4);
      this.over[j] = Math.max(0, this.beyond(j));
    }
    BALLS.forEach(([b, x, y, z, r], i) => {
      this.on[i] = b;
      this.br[i * 3] = (L[b] ? x * L[b] : x * u) - this.mid[b * 3];
      this.br[i * 3 + 1] = y * u;
      this.br[i * 3 + 2] = z * u;
      this.rad[i] = r * u;
    });
    BARS.forEach((B, b) => {
      const k = L[b] || u;
      for (const o of [0, 3]) {
        this.bar[b * 7 + o] = B[o] * k - this.mid[b * 3];
        this.bar[b * 7 + o + 1] = B[o + 1] * u;
        this.bar[b * 7 + o + 2] = B[o + 2] * u;
      }
      this.bar[b * 7 + 6] = B[6] * u;
    });
    this.p0.set(this.p);
    this.q0.set(this.q);
  }
  /** Speeds from where everything will be `dt` later. `all`: how the whole man moves; no part of him is much faster than that, whatever his pose did just now. */
  moving(at: ArrayLike<number>, turns: ArrayLike<number>, dt: number, all: { x: number; y: number; z: number }) {
    const Q = new Float64Array(4);
    for (let b = 0; b < N; b++) {
      for (let k = 0; k < 4; k++) Q[k] = turns[b * 4 + k];
      rot(Q, 0, this.mid[b * 3], 0, 0);
      this.v[b * 3] = (at[b * 3] + X - this.p[b * 3]) / dt;
      this.v[b * 3 + 1] = (at[b * 3 + 1] + Y - this.p[b * 3 + 1]) / dt;
      this.v[b * 3 + 2] = (at[b * 3 + 2] + Z - this.p[b * 3 + 2]) / dt;
      const dx = this.v[b * 3] - all.x,
        dy = Math.min(this.v[b * 3 + 1] - all.y, b <= HEAD ? 1 : 4),
        dz = this.v[b * 3 + 2] - all.z,
        f = Math.min(1, (b <= HEAD ? 4 : 9) / (Math.hypot(dx, dy, dz) || 1));
      this.v[b * 3] = all.x + dx * f;
      this.v[b * 3 + 1] = all.y + dy * f;
      this.v[b * 3 + 2] = all.z + dz * f;
      apart(Q, 0, this.q, b);
      const l = Math.hypot(X, Y, Z),
        k = l > 18 * dt ? 18 / l : 1 / dt;
      this.w[b * 3] = X * k;
      this.w[b * 3 + 1] = Y * k;
      this.w[b * 3 + 2] = Z * k;
    }
  }
  /** A push (kg·m/s) on one piece at a place in the world. */
  push(b: number, x: number, y: number, z: number, ix: number, iy: number, iz: number) {
    const { v, w, p } = this,
      k = b * 3,
      m = this.im[b];
    v[k] += ix * m;
    v[k + 1] += iy * m;
    v[k + 2] += iz * m;
    const rx = x - p[k],
      ry = y - p[k + 1],
      rz = z - p[k + 2];
    this.byInertia(b, ry * iz - rz * iy, rz * ix - rx * iz, rx * iy - ry * ix);
    const l = Math.hypot(X, Y, Z),
      f = l > 14 ? 14 / l : 1;
    w[k] += X * f;
    w[k + 1] += Y * f;
    w[k + 2] += Z * f;
  }
  /** Every piece alike, m/s. */ shove(x: number, y: number, z: number, only?: (b: number) => number) {
    for (let b = 0; b < N; b++) {
      const k = only ? only(b) : 1;
      this.v[b * 3] += x * k;
      this.v[b * 3 + 1] += y * k;
      this.v[b * 3 + 2] += z * k;
    }
  }
  private byInertia(b: number, x: number, y: number, z: number) {
    back(this.q, b, x, y, z);
    const k = b * 3;
    rot(this.q, b, X * this.ii[k], Y * this.ii[k + 1], Z * this.ii[k + 2]);
  }
  /** Turn of joint j as it is. */
  rel(j: number): [number, number, number, number] {
    const q = this.q,
      a = ON[j] * 4,
      c = (j + 1) * 4,
      x = -q[a],
      y = -q[a + 1],
      z = -q[a + 2],
      w = q[a + 3],
      X1 = q[c],
      Y1 = q[c + 1],
      Z1 = q[c + 2],
      W1 = q[c + 3];
    return [w * X1 + x * W1 + y * Z1 - z * Y1, w * Y1 - x * Z1 + y * W1 + z * X1, w * Z1 + x * Y1 - y * X1 + z * W1, w * W1 - x * X1 - y * Y1 - z * Z1];
  }
  /** Start of bone b. */
  start(b: number, out: Float64Array | number[], o = 0) {
    rot(this.q, b, -this.mid[b * 3], 0, 0);
    out[o] = this.p[b * 3] + X;
    out[o + 1] = this.p[b * 3 + 1] + Y;
    out[o + 2] = this.p[b * 3 + 2] + Z;
  }
  ball(i: number, out: Float64Array | number[]) {
    const b = this.on[i];
    rot(this.q, b, this.br[i * 3], this.br[i * 3 + 1], this.br[i * 3 + 2]);
    out[0] = this.p[b * 3] + X;
    out[1] = this.p[b * 3 + 1] + Y;
    out[2] = this.p[b * 3 + 2] + Z;
  }
  pieceOf(i: number) {
    return this.on[i];
  }

  /** One picture: looks once where the world is, then goes there in small steps. */
  step(dt: number, near: Near, each = 1 / 480) {
    this.knock.fill(0);
    this.touch.fill(0);
    this.feel(dt, near);
    this.meets(dt);
    const n = Math.max(1, Math.round(dt / each)),
      h = dt / n;
    for (let j = 0; j < 15; j++) this.over[j] = Math.max(0, this.over[j] - dt * 2.2);
    for (let i = 0; i < n; i++) this.sub(h);
  }
  private feel(dt: number, near: Near) {
    const { pl, near: o, v, w, p } = this,
      c = [0, 0, 0];
    this.lowest = 1e9;
    for (let i = 0; i < NB; i++) {
      const b = this.on[i],
        r = this.rad[i];
      this.ball(i, c);
      this.lowest = Math.min(this.lowest, c[1] - r);
      const k = b * 3,
        rx = c[0] - p[k],
        ry = c[1] - p[k + 1],
        rz = c[2] - p[k + 2],
        sx = v[k] + w[k + 1] * rz - w[k + 2] * ry,
        sy = v[k + 1] + w[k + 2] * rx - w[k] * rz,
        sz = v[k + 2] + w[k] * ry - w[k + 1] * rx,
        far = r + 0.03 + Math.hypot(sx, sy, sz) * dt * 1.6;
      let at = i * KEEP * 11,
        free = -1;
      for (let s = 0; s < KEEP; s++, at += 11) {
        if (pl[at + 10] <= 0) {
          free = at;
          continue;
        }
        const d = pl[at] * c[0] + pl[at + 1] * c[1] + pl[at + 2] * c[2] - pl[at + 3],
          tx = c[0] - pl[at + 7] - pl[at] * d,
          ty = c[1] - pl[at + 8] - pl[at + 1] * d,
          tz = c[2] - pl[at + 9] - pl[at + 2] * d;
        if (--pl[at + 10] <= 0 || tx * tx + ty * ty + tz * tz > 0.0004 || d > far) {
          pl[at + 10] = 0;
          free = at;
        }
      }
      for (let kind = 0; kind < 2; kind++) {
        if (!near(kind as 0 | 1, c[0], c[1], c[2], far, o)) continue;
        let nx = c[0] - o[0],
          ny = c[1] - o[1],
          nz = c[2] - o[2],
          l = Math.hypot(nx, ny, nz);
        if (l < 1e-5) {
          nx = 0;
          ny = 1;
          nz = 0;
          l = 1;
        }
        const f = (o[3] ? -1 : 1) / l;
        nx *= f;
        ny *= f;
        nz *= f;
        at = i * KEEP * 11;
        let put = -1;
        for (let s = 0; s < KEEP; s++, at += 11) {
          if (pl[at + 10] <= 0) continue;
          const same = pl[at] * nx + pl[at + 1] * ny + pl[at + 2] * nz;
          if (same < -0.5 && !o[3] && Math.hypot(pl[at + 7] - o[0], pl[at + 8] - o[1], pl[at + 9] - o[2]) < r * 2) {
            /* he went through something thin: back to the side he came from */ nx = -nx;
            ny = -ny;
            nz = -nz;
            put = at;
            break;
          }
          if (same > 0.92) {
            put = at;
            break;
          }
        }
        if (put < 0) put = free >= 0 ? free : this.oldest(i);
        pl[put] = nx;
        pl[put + 1] = ny;
        pl[put + 2] = nz;
        pl[put + 3] = nx * o[0] + ny * o[1] + nz * o[2];
        pl[put + 4] = o[4];
        pl[put + 5] = o[5];
        pl[put + 6] = o[6];
        pl[put + 7] = o[0];
        pl[put + 8] = o[1];
        pl[put + 9] = o[2];
        pl[put + 10] = 12;
      }
    }
  }
  private oldest(i: number) {
    let at = i * KEEP * 11,
      b = at;
    for (let s = 1; s < KEEP; s++) {
      at += 11;
      if (this.pl[at + 10] < this.pl[b + 10]) b = at;
    }
    return b;
  }
  /** A plane that a ball must not go through, known from elsewhere: a wall between him and his hand. */
  wall(i: number, nx: number, ny: number, nz: number, x: number, y: number, z: number) {
    const at = this.oldest(i),
      pl = this.pl;
    pl[at] = nx;
    pl[at + 1] = ny;
    pl[at + 2] = nz;
    pl[at + 3] = nx * x + ny * y + nz * z;
    pl[at + 4] = pl[at + 5] = pl[at + 6] = 0;
    pl[at + 7] = x;
    pl[at + 8] = y;
    pl[at + 9] = z;
    pl[at + 10] = 20;
  }
  /** Which bars are close enough to touch in this picture. */
  private meets(dt: number) {
    const P = this.pairs;
    P.length = 0;
    for (const [a, b] of PAIRS) if (this.close(this, a, b, dt)) P.push(a, b);
  }
  private close(o: Doll, a: number, b: number, dt: number) {
    const p = this.p,
      q = o.p,
      r = 0.06 + (this.len[a] + o.len[b]) * 0.6 + this.bar[a * 7 + 6] + o.bar[b * 7 + 6] + 0.12 * this.u + dt * 3,
      x = p[a * 3] - q[b * 3],
      y = p[a * 3 + 1] - q[b * 3 + 1],
      z = p[a * 3 + 2] - q[b * 3 + 2];
    return x * x + y * y + z * z < r * r;
  }

  private sub(h: number) {
    const { p, q, v, w, p0, q0 } = this,
      air = Math.exp(-(this.drag + 0.05) * h),
      spin = Math.exp(-(this.drag + 0.4) * h);
    p0.set(p);
    q0.set(q);
    for (let b = 0; b < N; b++) {
      const k = b * 3;
      v[k] *= air;
      v[k + 1] = v[k + 1] * air - G * h;
      v[k + 2] *= air;
      w[k] *= spin;
      w[k + 1] *= spin;
      w[k + 2] *= spin;
      p[k] += v[k] * h;
      p[k + 1] += v[k + 1] * h;
      p[k + 2] += v[k + 2] * h;
      turn(q, b, w[k] * h, w[k + 1] * h, w[k + 2] * h);
    }
    this.muscles(h);
    this.limits();
    this.joints();
    const P = this.pairs;
    for (let i = 0; i < P.length; i += 2) this.rub(P[i], this, P[i + 1]);
    for (const o of this.others) for (let b = 0; b < N; b++) for (let c = 0; c < N; c++) if (this.close(o, b, c, 0)) this.rub(b, o, c, 0);
    this.land(h);
    const i = 1 / h;
    for (let b = 0; b < N; b++) {
      const k = b * 3;
      v[k] = (p[k] - p0[k]) * i;
      v[k + 1] = (p[k + 1] - p0[k + 1]) * i;
      v[k + 2] = (p[k + 2] - p0[k + 2]) * i;
      apart(q, b, q0, b);
      w[k] = X * i;
      w[k + 1] = Y * i;
      w[k + 2] = Z * i;
    }
    this.slide(h);
    this.calm(h);
  }
  /** Turns two pieces against each other by the vector (x, y, z): c along it, a against it. */
  private bend(a: number, c: number, x: number, y: number, z: number, soft: number, most = 1e9) {
    const l = Math.sqrt(x * x + y * y + z * z);
    if (l < 1e-9) return;
    x /= l;
    y /= l;
    z /= l;
    const { q, ii } = this;
    back(q, a, x, y, z);
    const ax = X * ii[a * 3],
      ay = Y * ii[a * 3 + 1],
      az = Z * ii[a * 3 + 2],
      wa = X * ax + Y * ay + Z * az;
    back(q, c, x, y, z);
    const cx = X * ii[c * 3],
      cy = Y * ii[c * 3 + 1],
      cz = Z * ii[c * 3 + 2],
      wc = X * cx + Y * cy + Z * cz;
    const d = Math.min(most, l / (wa + wc + soft));
    rot(q, c, cx * d, cy * d, cz * d);
    turn(q, c, X, Y, Z);
    rot(q, a, -ax * d, -ay * d, -az * d);
    turn(q, a, X, Y, Z);
  }
  private muscles(h: number) {
    const { q, want: W, stiff, strong } = this,
      hh = h * h;
    for (let j = 0; j < 15; j++) {
      const k = stiff[j];
      if (k <= 0) continue;
      const a = ON[j] * 4,
        c = (j + 1) * 4,
        o = j * 4;
      mul(q[a], q[a + 1], q[a + 2], q[a + 3], W[o], W[o + 1], W[o + 2], W[o + 3]);
      mul(QX, QY, QZ, QW, -q[c], -q[c + 1], -q[c + 2], q[c + 3]);
      vec();
      this.bend(ON[j], j + 1, X, Y, Z, 1 / (k * hh), strong[j] * hh);
    }
  }
  /** How far joint j is beyond its reach, radians, and in L the turn (in the world) that brings it back. */
  private beyond(j: number) {
    const { q, reach: R } = this,
      a = ON[j] * 4,
      c = (j + 1) * 4,
      o = j * 7;
    mul(q[a], q[a + 1], q[a + 2], q[a + 3], R[o], R[o + 1], R[o + 2], R[o + 3]);
    const mx = QX,
      my = QY,
      mz = QZ,
      mw = QW;
    mul(-mx, -my, -mz, mw, q[c], q[c + 1], q[c + 2], q[c + 3]);
    if (QW < 0) {
      QX = -QX;
      QY = -QY;
      QZ = -QZ;
      QW = -QW;
    }
    // first the twist about the bone, then the swing of the bone
    const l = Math.hypot(QX, QW) || 1,
      tx = QX / l,
      tw = QW / l,
      dx = QX,
      dy = QY,
      dz = QZ,
      dw = QW,
      sy = dy * tw - dz * tx,
      sz = dz * tw + dy * tx,
      sw = dw * tw + dx * tx,
      n = Math.hypot(sy, sz),
      f = n > 1e-6 ? (2 * Math.atan2(n, sw)) / n : 2,
      y = sy * f,
      z = sz * f,
      t = 2 * Math.atan2(tx, tw),
      slack = this.over[j],
      ty = R[o + 5] + slack,
      tz = R[o + 6] + slack,
      e = (y / ty) ** 2 + (z / tz) ** 2 - 1,
      T = R[o + 4] + slack;
    let most = 0;
    EX = EY = EZ = 0;
    if (e > 0) {
      /* the shortest way back to the rim of the reach, as a turn of the bone where it is now */ const gy = y / (ty * ty),
        gz = z / (tz * tz),
        g = -e / (2 * (gy * gy + gz * gz)),
        a = gy * g,
        b = gz * g,
        r = Math.hypot(y, z),
        ay = y / r,
        az = z / r,
        s = Math.sin(r) / r,
        d = (1 - s) * (ay * a + az * b);
      most = Math.hypot(a, b);
      EX = ((1 - Math.cos(r)) / r) * (ay * b - az * a);
      EY = s * a + d * ay;
      EZ = s * b + d * az;
    }
    const over = Math.abs(t) - T;
    if (over > 0) {
      const g = -Math.sign(t) * over;
      most = Math.max(most, over);
      /* the twist turns about the bone as it lies now */ const r = Math.hypot(y, z),
        s = r > 1e-6 ? Math.sin(r) / r : 1,
        cx = Math.cos(r);
      EX += cx * g;
      EY += z * s * g;
      EZ += -y * s * g;
    }
    if (most > 0) {
      spinBy(mx, my, mz, mw, EX, EY, EZ);
      EX = X;
      EY = Y;
      EZ = Z;
    }
    return most;
  }
  private limits() {
    for (let j = 0; j < 15; j++) if (this.beyond(j) > 1e-5) this.bend(ON[j], j + 1, EX, EY, EZ, 0);
  }
  private joints() {
    const { p, q, ja, jb, im, ii } = this;
    for (let j = 0; j < 15; j++) {
      const a = ON[j],
        c = j + 1,
        A = a * 3,
        C = c * 3,
        o = j * 3;
      rot(q, a, ja[o], ja[o + 1], ja[o + 2]);
      const ax = X,
        ay = Y,
        az = Z;
      rot(q, c, jb[o], jb[o + 1], jb[o + 2]);
      const cx = X,
        cy = Y,
        cz = Z;
      let x = p[A] + ax - p[C] - cx,
        y = p[A + 1] + ay - p[C + 1] - cy,
        z = p[A + 2] + az - p[C + 2] - cz;
      const l = Math.sqrt(x * x + y * y + z * z);
      if (l < 1e-9) continue;
      x /= l;
      y /= l;
      z /= l;
      back(q, a, ay * z - az * y, az * x - ax * z, ax * y - ay * x);
      const a0 = X * ii[A],
        a1 = Y * ii[A + 1],
        a2 = Z * ii[A + 2],
        wa = im[a] + X * a0 + Y * a1 + Z * a2;
      back(q, c, cy * z - cz * y, cz * x - cx * z, cx * y - cy * x);
      const c0 = X * ii[C],
        c1 = Y * ii[C + 1],
        c2 = Z * ii[C + 2],
        wc = im[c] + X * c0 + Y * c1 + Z * c2,
        d = l / (wa + wc);
      let m = d * im[a];
      p[A] -= x * m;
      p[A + 1] -= y * m;
      p[A + 2] -= z * m;
      m = d * im[c];
      p[C] += x * m;
      p[C + 1] += y * m;
      p[C + 2] += z * m;
      rot(q, a, -a0 * d, -a1 * d, -a2 * d);
      turn(q, a, X, Y, Z);
      rot(q, c, c0 * d, c1 * d, c2 * d);
      turn(q, c, X, Y, Z);
    }
  }
  /** One piece pushed at (rx, ry, rz) from its middle, by d along n. */
  private nudge(b: number, rx: number, ry: number, rz: number, x: number, y: number, z: number, d: number) {
    const m = d * this.im[b],
      k = b * 3;
    this.p[k] += x * m;
    this.p[k + 1] += y * m;
    this.p[k + 2] += z * m;
    this.byInertia(b, (ry * z - rz * y) * d, (rz * x - rx * z) * d, (rx * y - ry * x) * d);
    turn(this.q, b, X, Y, Z);
  }
  private light(b: number, rx: number, ry: number, rz: number, x: number, y: number, z: number) {
    back(this.q, b, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x);
    const k = b * 3,
      i = this.ii;
    return this.im[b] + X * X * i[k] + Y * Y * i[k + 1] + Z * Z * i[k + 2];
  }
  /** Two bars push each other away. `share` 0: the other one stays where it is. */
  private rub(a: number, o: Doll, b: number, share = 1) {
    const A = this.bar,
      B = o.bar,
      i = a * 7,
      k = b * 7;
    rot(this.q, a, A[i], A[i + 1], A[i + 2]);
    const ax = X + this.p[a * 3],
      ay = Y + this.p[a * 3 + 1],
      az = Z + this.p[a * 3 + 2];
    rot(this.q, a, A[i + 3] - A[i], A[i + 4] - A[i + 1], A[i + 5] - A[i + 2]);
    const ux = X,
      uy = Y,
      uz = Z;
    rot(o.q, b, B[k], B[k + 1], B[k + 2]);
    const bx = X + o.p[b * 3],
      by = Y + o.p[b * 3 + 1],
      bz = Z + o.p[b * 3 + 2];
    rot(o.q, b, B[k + 3] - B[k], B[k + 4] - B[k + 1], B[k + 5] - B[k + 2]);
    const wx = X,
      wy = Y,
      wz = Z;
    const rx = ax - bx,
      ry = ay - by,
      rz = az - bz,
      aa = ux * ux + uy * uy + uz * uz,
      bb = wx * wx + wy * wy + wz * wz,
      ab = ux * wx + uy * wy + uz * wz,
      ar = ux * rx + uy * ry + uz * rz,
      br = wx * rx + wy * ry + wz * rz,
      den = aa * bb - ab * ab;
    let s = den > 1e-8 ? clamp((ab * br - ar * bb) / den) : 0,
      t = (ab * s + br) / bb;
    if (t < 0) {
      t = 0;
      s = clamp(-ar / aa);
    } else if (t > 1) {
      t = 1;
      s = clamp((ab - ar) / aa);
    }
    let x = rx + ux * s - wx * t,
      y = ry + uy * s - wy * t,
      z = rz + uz * s - wz * t;
    const l = Math.sqrt(x * x + y * y + z * z),
      deep = A[i + 6] + B[k + 6] - l;
    if (deep <= 0 || l < 1e-6) return;
    x /= l;
    y /= l;
    z /= l;
    const pa = a * 3,
      pb = b * 3,
      a0 = ax + ux * s - this.p[pa],
      a1 = ay + uy * s - this.p[pa + 1],
      a2 = az + uz * s - this.p[pa + 2],
      b0 = bx + wx * t - o.p[pb],
      b1 = by + wy * t - o.p[pb + 1],
      b2 = bz + wz * t - o.p[pb + 2];
    const wa = this.light(a, a0, a1, a2, x, y, z),
      wb = share ? o.light(b, b0, b1, b2, x, y, z) : 0,
      d = Math.min(deep, 0.0035) / (wa + wb);
    this.nudge(a, a0, a1, a2, x, y, z, d);
    if (share) o.nudge(b, b0, b1, b2, x, y, z, -d);
  }
  /** Ground and walls: out of them, and what stands stays. */
  private land(h: number) {
    const { p, q, p0, q0, pl, br, ln, vn } = this;
    for (let i = 0, at = 0, s = 0; i < NB; i++)
      for (let e = 0; e < KEEP; e++, at += 11, s++) {
        ln[s] = 0;
        if (pl[at + 10] <= 0) continue;
        const b = this.on[i],
          k = b * 3,
          nx = pl[at],
          ny = pl[at + 1],
          nz = pl[at + 2];
        rot(q, b, br[i * 3], br[i * 3 + 1], br[i * 3 + 2]);
        let rx = X - nx * this.rad[i],
          ry = Y - ny * this.rad[i],
          rz = Z - nz * this.rad[i];
        pl[at + 3] += (nx * pl[at + 4] + ny * pl[at + 5] + nz * pl[at + 6]) * h;
        const deep = pl[at + 3] - (nx * (p[k] + rx) + ny * (p[k + 1] + ry) + nz * (p[k + 2] + rz));
        if (deep <= 0) continue;
        const o = this.v,
          w = this.w;
        vn[s] = nx * (o[k] + w[k + 1] * rz - w[k + 2] * ry) + ny * (o[k + 1] + w[k + 2] * rx - w[k] * rz) + nz * (o[k + 2] + w[k] * ry - w[k + 1] * rx);
        const d = Math.min(deep, 0.006 + Math.max(0, -vn[s]) * h) / this.light(b, rx, ry, rz, nx, ny, nz);
        ln[s] = d;
        this.touch[b] = 1;
        this.knock[b] = Math.max(this.knock[b], -vn[s]);
        this.nudge(b, rx, ry, rz, nx, ny, nz, d);
        // it holds the ground it stands on, unless it is pulled harder than it grips
        rot(q0, b, br[i * 3], br[i * 3 + 1], br[i * 3 + 2]);
        const fx = X,
          fy = Y,
          fz = Z;
        rot(q, b, br[i * 3], br[i * 3 + 1], br[i * 3 + 2]);
        rx = X - nx * this.rad[i];
        ry = Y - ny * this.rad[i];
        rz = Z - nz * this.rad[i];
        let x = p[k] + X - p0[k] - fx - pl[at + 4] * h,
          y = p[k + 1] + Y - p0[k + 1] - fy - pl[at + 5] * h,
          z = p[k + 2] + Z - p0[k + 2] - fz - pl[at + 6] * h;
        const n = x * nx + y * ny + z * nz;
        x -= n * nx;
        y -= n * ny;
        z -= n * nz;
        const l = Math.sqrt(x * x + y * y + z * z);
        if (l < 1e-8) continue;
        x /= l;
        y /= l;
        z /= l;
        const f = l / this.light(b, rx, ry, rz, x, y, z);
        if (f < this.grip[b] * 1.15 * d) this.nudge(b, rx, ry, rz, x, y, z, -f);
      }
  }
  /** What slides is slowed; nothing jumps off the ground again. */
  private slide(h: number) {
    const { pl, br, ln, vn, v, w, q, im } = this;
    for (let i = 0, at = 0, s = 0; i < NB; i++)
      for (let e = 0; e < KEEP; e++, at += 11, s++) {
        if (ln[s] <= 0) continue;
        const b = this.on[i],
          k = b * 3,
          nx = pl[at],
          ny = pl[at + 1],
          nz = pl[at + 2];
        rot(q, b, br[i * 3], br[i * 3 + 1], br[i * 3 + 2]);
        const rx = X - nx * this.rad[i],
          ry = Y - ny * this.rad[i],
          rz = Z - nz * this.rad[i];
        let x = v[k] + w[k + 1] * rz - w[k + 2] * ry - pl[at + 4],
          y = v[k + 1] + w[k + 2] * rx - w[k] * rz - pl[at + 5],
          z = v[k + 2] + w[k] * ry - w[k + 1] * rx - pl[at + 6];
        const n = x * nx + y * ny + z * nz;
        x -= n * nx;
        y -= n * ny;
        z -= n * nz;
        const l = Math.sqrt(x * x + y * y + z * z),
          f = l > 1e-9 ? Math.min((this.grip[b] * ln[s]) / h, l / this.light(b, rx, ry, rz, x / l, y / l, z / l)) / l : 0;
        const e0 = vn[s] < -1.2 ? -vn[s] * 0.06 : 0,
          m = (e0 - n) / this.light(b, rx, ry, rz, nx, ny, nz),
          ix = nx * m - x * f,
          iy = ny * m - y * f,
          iz = nz * m - z * f;
        v[k] += ix * im[b];
        v[k + 1] += iy * im[b];
        v[k + 2] += iz * im[b];
        this.byInertia(b, ry * iz - rz * iy, rz * ix - rx * iz, rx * iy - ry * ix);
        w[k] += X;
        w[k + 1] += Y;
        w[k + 2] += Z;
      }
  }
  /** Flesh slows each joint. */
  private calm(h: number) {
    const { w, ii } = this;
    for (let j = 0; j < 15; j++) {
      const a = ON[j] * 3,
        c = (j + 1) * 3,
        ia = 1 / ii[a + 1],
        ic = 1 / ii[c + 1],
        t = ia + ic,
        f = 1 - Math.exp(-DAMP[j] * this.slow[j] * (ii[a + 1] + ii[c + 1]) * h);
      for (let k = 0; k < 3; k++) {
        const d = (w[c + k] - w[a + k]) * f;
        w[c + k] -= (d * ia) / t;
        w[a + k] += (d * ic) / t;
      }
    }
  }
  /** The fastest point, m/s. */
  pace() {
    let m = 0;
    for (let b = 0; b < N; b++) {
      const k = b * 3;
      m = Math.max(m, Math.hypot(this.v[k], this.v[k + 1], this.v[k + 2]) + 0.12 * Math.hypot(this.w[k], this.w[k + 1], this.w[k + 2]));
    }
    return m;
  }
}

// ---- turns in plain numbers; the answers lie in X, Y, Z and QX..QW, so that nothing is made while he falls ----
let X = 0,
  Y = 0,
  Z = 0,
  QX = 0,
  QY = 0,
  QZ = 0,
  QW = 1,
  EX = 0,
  EY = 0,
  EZ = 0;
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
function rot(q: Float64Array, b: number, x: number, y: number, z: number) {
  const k = b * 4,
    a = q[k],
    c = q[k + 1],
    d = q[k + 2],
    w = q[k + 3],
    tx = 2 * (c * z - d * y),
    ty = 2 * (d * x - a * z),
    tz = 2 * (a * y - c * x);
  X = x + w * tx + c * tz - d * ty;
  Y = y + w * ty + d * tx - a * tz;
  Z = z + w * tz + a * ty - c * tx;
}
function back(q: Float64Array, b: number, x: number, y: number, z: number) {
  const k = b * 4,
    a = -q[k],
    c = -q[k + 1],
    d = -q[k + 2],
    w = q[k + 3],
    tx = 2 * (c * z - d * y),
    ty = 2 * (d * x - a * z),
    tz = 2 * (a * y - c * x);
  X = x + w * tx + c * tz - d * ty;
  Y = y + w * ty + d * tx - a * tz;
  Z = z + w * tz + a * ty - c * tx;
}
function spinBy(a: number, c: number, d: number, w: number, x: number, y: number, z: number) {
  const tx = 2 * (c * z - d * y),
    ty = 2 * (d * x - a * z),
    tz = 2 * (a * y - c * x);
  X = x + w * tx + c * tz - d * ty;
  Y = y + w * ty + d * tx - a * tz;
  Z = z + w * tz + a * ty - c * tx;
}
function mul(x: number, y: number, z: number, w: number, a: number, b: number, c: number, d: number) {
  QX = w * a + x * d + y * c - z * b;
  QY = w * b - x * c + y * d + z * a;
  QZ = w * c + x * b - y * a + z * d;
  QW = w * d - x * a - y * b - z * c;
}
/** The turn in Q as a vector, the short way round. */
function vec() {
  const s = QW < 0 ? -1 : 1,
    n = Math.sqrt(QX * QX + QY * QY + QZ * QZ),
    f = n > 1e-7 ? (2 * Math.atan2(n, QW * s) * s) / n : 2 * s;
  X = QX * f;
  Y = QY * f;
  Z = QZ * f;
}
/** From q[b] to p[a], as a vector. */
function apart(p: Float64Array, a: number, q: Float64Array, b: number) {
  a *= 4;
  b *= 4;
  mul(p[a], p[a + 1], p[a + 2], p[a + 3], -q[b], -q[b + 1], -q[b + 2], q[b + 3]);
  vec();
}
function turn(q: Float64Array, b: number, x: number, y: number, z: number) {
  const k = b * 4,
    a = q[k],
    c = q[k + 1],
    d = q[k + 2],
    w = q[k + 3];
  x *= 0.5;
  y *= 0.5;
  z *= 0.5;
  const e = a + x * w + y * d - z * c,
    f = c + y * w + z * a - x * d,
    g = d + z * w + x * c - y * a,
    h = w - x * a - y * c - z * d,
    l = 1 / Math.sqrt(e * e + f * f + g * g + h * h);
  q[k] = e * l;
  q[k + 1] = f * l;
  q[k + 2] = g * l;
  q[k + 3] = h * l;
}
