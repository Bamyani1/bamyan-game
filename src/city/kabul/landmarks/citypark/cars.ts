/** The bumper cars: how one looks, and how they drive and bump. Pure: no scene, no game. Speed, grip and bounce are set by feel, slow and soft as the real ones (a fast walk to a run). */
import { Kit, type Ink, type Lamp, type V } from './kit';
import { ARENA, FLOOR } from './yard';
export const CAR = { long: 1.9, wide: 1.2, seat: 0.47, n: 8 };
export const CAR_PAINT = [0xd42a22, 0x2458b0, 0xe8b81c, 0x2f9a48, 0xe0641c, 0x7a3a9c, 0x1d9aa8, 0xd84a88];
const RUBBER: Ink = { c: 0x17181a, rough: 0.8 },
  CHROME: Ink = { c: 0xc4c8cc, rough: 0.18 },
  PAD: Ink = { c: 0x2c2a2c, rough: 0.6 },
  LAMP: Ink = { c: 0xfff2cc, rough: 0.2, glow: 0.9 },
  GOLD: Ink = { c: 0xf0e2b0, rough: 0.3, glow: 0.12 };
/** One car, its nose along +z, y 0 on the floor. Pure white takes its colour. */
export function car(k: Kit) {
  const n = [32, 18, 10][k.lod],
    C: Ink = { c: 0xffffff, rough: 0.22 },
    L = CAR.long / 2,
    W = CAR.wide / 2,
    oval = (w: number, l: number, z: number, y: (c: number) => number, e = 0.62) =>
      Array.from({ length: n + 1 }, (_, i): V => {
        const a = (i / n) * 2 * Math.PI,
          s = Math.sin(a),
          c = Math.cos(a);
        return [Math.sign(s) * Math.abs(s) ** e * w, y(c), z + Math.sign(c) * Math.abs(c) ** e * l];
      }),
    flat = (y: number) => () => y,
    /* the rim: low at the sides, a hood before him, a high back */ rim = (c: number) => 0.56 + 0.1 * Math.max(0, c) + 0.26 * Math.max(0, -c) ** 2.5,
    up = (t: number) => (c: number) => 0.3 + (rim(c) - 0.3) * t;
  k.skin([oval(W - 0.07, L - 0.07, 0, flat(0.05)), oval(W - 0.07, L - 0.07, 0, flat(0.13)), oval(W - 0.01, L - 0.01, 0, flat(0.145)), oval(W, L, 0, flat(0.21)), oval(W - 0.01, L - 0.01, 0, flat(0.275)), oval(W - 0.07, L - 0.07, 0, flat(0.29))], () => RUBBER, true);
  k.skin([oval(W - 0.07, L - 0.07, 0, flat(0.29)), oval(W - 0.06, L - 0.06, 0, up(0.35)), oval(W - 0.09, L - 0.1, 0, up(0.75)), oval(W - 0.15, L - 0.2, -0.01, up(0.97)), oval(W - 0.21, L - 0.33, -0.13, up(1)), oval(0.35, 0.56, -0.22, (c) => rim(c) + 0.015)], (j, i) => (j === 1 && i % 4 === 1 && k.lod < 2 ? GOLD : C), true);
  k.skin([oval(0.35, 0.56, -0.22, (c) => rim(c) + 0.015), oval(0.32, 0.53, -0.22, (c) => rim(c) - 0.03), oval(0.31, 0.52, -0.22, flat(0.06))], (j) => (j ? PAD : CHROME), true);
  if (k.lod === 2) return k.box(0, 0.4, -0.5, 0.3, 0.1, 0.2, PAD);
  k.face(oval(0.31, 0.52, -0.22, flat(0.065)).slice(0, -1), PAD);
  k.box(0, CAR.seat - 0.14, -0.53, 0.3, 0.12, 0.2, PAD);
  k.box(0, 0.64, -0.71, 0.29, 0.2, 0.05, PAD);
  /* wheel on its column */
  k.tube([0, 0.35, 0.28], [0, 0.72, 0.08], 0.025, CHROME);
  const c: V = [0, 0.74, 0.07],
    R = 0.155,
    seg = k.lod ? 10 : 18,
    at = (i: number): V => {
      const a = (i / seg) * 2 * Math.PI;
      return [c[0] + Math.sin(a) * R, c[1] + Math.cos(a) * R * 0.48, c[2] + Math.cos(a) * R * 0.88];
    };
  for (let i = 0; i < seg; i++) k.tube(at(i), at(i + 1), 0.014, RUBBER, 5);
  for (let i = 0; i < 3; i++) k.tube(c, at((i * seg) / 3), 0.01, CHROME, 4);
  for (const e of [-1, 1]) {
    k.tube([e * 0.27, 0.44, 0.78], [e * 0.27, 0.43, 0.9], 0.07, CHROME, undefined, 0.075);
    k.tube([e * 0.27, 0.43, 0.895], [e * 0.27, 0.43, 0.905], 0.062, LAMP, undefined, 0.062, true);
  }
  /* the pole that takes the current from the ceiling, with its spring and brush */
  k.tube([0, 0.5, -0.82], [0, 3.16, -0.86], 0.02, CHROME, k.lod ? 4 : 8);
  k.tube([0, 3.14, -0.86], [0, 3.26, -0.78], 0.012, CHROME, 4);
  k.box(0, 3.27, -0.76, 0.05, 0.012, 0.09, CHROME);
}
export interface Car {
  s: number;
  o: number;
  /** heading in the park's axes, 0 along +o */ a: number;
  vs: number;
  vo: number;
  w: number;
  gas: number;
  steer: number;
  /** somebody sits in it and drives */ on: boolean;
  /** he sits in it himself */ mine: boolean;
  /** how hard the last bump was, metres a second, fading */ jolt: number;
  /** and from where, in the park's axes */ js: number;
  jo: number;
  goal: [number, number];
  prey: number;
  t: number;
  stuck: number;
  back: number;
}
/** where his car waits for him, next to the opening, and its heading */ export const START = { s: ARENA.s0 + 1.5, o: ARENA.o0 + 2.4, a: Math.PI / 2 };
const TOP = 3,
  PULL = 2.9,
  SPIN = 1.75,
  /** each car is two discs */ R = 0.6,
  OFF = 0.34;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export class Cars {
  list: Car[] = Array.from({ length: CAR.n }, (_, i) => {
    /* parked in a row along the back */ const c = (i + 0.5) / CAR.n,
      s = i ? ARENA.s0 + 3 + c * (ARENA.s1 - ARENA.s0 - 4.4) : START.s,
      o = i ? ARENA.o1 - 1.4 : START.o;
    return { s, o, a: i ? Math.PI : START.a, vs: 0, vo: 0, w: 0, gas: 0, steer: 0, on: false, mine: false, jolt: 0, js: 0, jo: 0, goal: [s, o], prey: -1, t: 0, stuck: 0, back: 0 };
  });
  /** the current is on */ live = true;
  /** called for each bump: how hard, where */ bump: ((v: number, s: number, o: number, mine: boolean) => void) | null = null;
  /** bumps of his own this ride */ count = 0;
  private left = 0;
  constructor(private rnd: () => number = Math.random) {}
  step(dt: number) {
    this.left = Math.min(0.1, this.left + dt);
    for (const c of this.list) if (c.on && !c.mine && this.live) this.steer(c, dt);
    const h = 1 / 120;
    while (this.left >= h) {
      this.left -= h;
      for (const c of this.list) this.move(c, h);
      for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) this.meet(this.list[i], this.list[j]);
      for (const c of this.list) this.wall(c);
    }
  }
  /** what one who is out for fun does: across the floor, or at somebody; stuck, he backs out */
  private steer(c: Car, dt: number) {
    c.t -= dt;
    if (c.back > 0) {
      c.back -= dt;
      c.gas = -0.8;
      return;
    }
    const v = Math.hypot(c.vs, c.vo);
    c.stuck = v < 0.3 ? c.stuck + dt : Math.max(0, c.stuck - 2 * dt);
    if (c.stuck > 0.9) {
      c.stuck = 0;
      c.back = 0.7 + this.rnd() * 0.7;
      c.steer = this.rnd() < 0.5 ? -1 : 1;
      c.t = 0;
      return;
    }
    const near = Math.hypot(c.goal[0] - c.s, c.goal[1] - c.o) < 1.4;
    if (c.t <= 0 || (near && c.prey < 0)) {
      c.t = 2.5 + this.rnd() * 3.5;
      c.prey = this.rnd() < 0.4 ? Math.floor(this.rnd() * this.list.length) : -1;
      if (c.prey >= 0 && (this.list[c.prey] === c || !this.list[c.prey].on)) c.prey = -1;
      c.goal = [ARENA.s0 + 1.6 + this.rnd() * (ARENA.s1 - ARENA.s0 - 3.2), ARENA.o0 + 1.6 + this.rnd() * (ARENA.o1 - ARENA.o0 - 3.2)];
    }
    if (c.prey >= 0) c.goal = [this.list[c.prey].s, this.list[c.prey].o];
    const d = wrap(Math.atan2(c.goal[0] - c.s, c.goal[1] - c.o) - c.a);
    c.steer += (Math.max(-1, Math.min(1, d * 1.5)) - c.steer) * Math.min(1, dt * 6);
    c.gas = Math.abs(d) > 1.5 ? 0.55 : 0.9;
  }
  private move(c: Car, h: number) {
    const s = Math.sin(c.a),
      k = Math.cos(c.a),
      on = this.live && c.on;
    let f = c.vs * s + c.vo * k,
      l = c.vs * k - c.vo * s;
    const want = on ? c.gas * (c.gas < 0 ? TOP * 0.55 : TOP) : 0;
    f += Math.max(-PULL * h, Math.min(PULL * h, want - f)) * (on ? 1 : 0.7);
    l *= 1 - 5 * h;
    const turn = on ? c.steer * SPIN * Math.min(1, Math.abs(f) / 1.1) * (f < 0 ? -1 : 1) : 0;
    c.w += (turn - c.w) * Math.min(1, 7 * h);
    c.a = wrap(c.a + c.w * h);
    c.vs = f * s + l * k;
    c.vo = f * k - l * s;
    c.s += c.vs * h;
    c.o += c.vo * h;
    c.jolt *= 1 - 5 * h;
  }
  private hit(c: Car, v: number, ns: number, no: number) {
    if (v < 0.25) return;
    if (c.mine && v > 0.5 && c.jolt < 0.15) this.count++;
    c.jolt = Math.max(c.jolt, v);
    c.js = ns;
    c.jo = no;
  }
  private meet(a: Car, b: Car) {
    if (Math.hypot(a.s - b.s, a.o - b.o) > 2 * (R + OFF)) return;
    let deep = 0,
      ns = 0,
      no = 0,
      ea = 0,
      eb = 0;
    for (const e of [-OFF, OFF])
      for (const f of [-OFF, OFF]) {
        const ds = b.s + Math.sin(b.a) * f - a.s - Math.sin(a.a) * e,
          d0 = b.o + Math.cos(b.a) * f - a.o - Math.cos(a.a) * e,
          d = Math.hypot(ds, d0) || 1e-4,
          q = 2 * R - d;
        if (q > deep) (deep = q), (ns = ds / d), (no = d0 / d), (ea = e), (eb = f);
      }
    if (!deep) return;
    /* an empty car at its place gives way less */ const wa = a.on ? 0.5 : 0.15,
      wb = b.on ? 0.5 : 0.15,
      sum = wa + wb;
    a.s -= (ns * deep * wa) / sum;
    a.o -= (no * deep * wa) / sum;
    b.s += (ns * deep * wb) / sum;
    b.o += (no * deep * wb) / sum;
    const v = (a.vs - b.vs) * ns + (a.vo - b.vo) * no;
    if (v <= 0) return;
    const J = 1.55 * v;
    a.vs -= (ns * J * wa) / sum;
    a.vo -= (no * J * wa) / sum;
    b.vs += (ns * J * wb) / sum;
    b.vo += (no * J * wb) / sum;
    a.w -= J * 0.9 * ea * (Math.cos(a.a) * ns - Math.sin(a.a) * no) * 2;
    b.w += J * 0.9 * eb * (Math.cos(b.a) * ns - Math.sin(b.a) * no) * 2;
    if (v > 0.35) this.bump?.(v, (a.s + b.s) / 2, (a.o + b.o) / 2, a.mine || b.mine);
    this.hit(a, v, -ns, -no);
    this.hit(b, v, ns, no);
  }
  private wall(c: Car) {
    for (const e of [-OFF, OFF]) {
      const s = c.s + Math.sin(c.a) * e,
        o = c.o + Math.cos(c.a) * e;
      for (const [d, ns, no] of [[ARENA.s0 + R - s, 1, 0], [s - ARENA.s1 + R, -1, 0], [ARENA.o0 + R - o, 0, 1], [o - ARENA.o1 + R, 0, -1]]) {
        if (d <= 0) continue;
        c.s += ns * d;
        c.o += no * d;
        const v = -(c.vs * ns + c.vo * no);
        if (v <= 0) continue;
        c.vs += ns * v * 1.4;
        c.vo += no * v * 1.4;
        c.w += v * 0.7 * e * (Math.cos(c.a) * ns - Math.sin(c.a) * no) * 2;
        if (v > 0.5) this.bump?.(v * 0.8, s, o, c.mine);
        this.hit(c, v * 0.8, ns, no);
      }
    }
  }
}
export const FLOOR_Y = FLOOR + 0.012;
/** the headlights, in the car's axes */ export const headlights: Lamp[] = [-1, 1].map((e) => ({ at: [e * 0.27, 0.43, 0.93], c: 0xfff0c8, size: 0.3 }));
