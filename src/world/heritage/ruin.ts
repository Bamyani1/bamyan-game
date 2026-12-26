/** The large pieces of Shahr-e Gholghola as solids (negative = inside): the restored terrace with its row of domes, the wall and stump on the summit, the shoulder towers, a box-shaped ruin, and the broken rock that covers the hill. Runs in the worker. */
import { Buf, clamp, fb, lerp, n3, smax, smin, smooth } from './lib';
import { grad, nets, type Sdf } from './sdf';
type HF = (x: number, z: number) => number;
export interface Piece {
  x: number;
  z: number;
  /** direction of +x */ yaw: number;
  hx: number;
  hz: number;
  y0: number;
  top: number;
  f: (g: (x: number, z: number) => number) => Sdf;
}
const box2 = (x: number, z: number, hx: number, hz: number) => {
  const a = Math.abs(x) - hx,
    b = Math.abs(z) - hz;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
};
/** Wall in plan from a to b, th thick; melts to a round coping. */
const wall = (x: number, y: number, z: number, ax: number, az: number, bx: number, bz: number, th: number, h: number, seed: number) => {
  const dx = bx - ax,
    dz = bz - az,
    L2 = dx * dx + dz * dz,
    t = clamp(((x - ax) * dx + (z - az) * dz) / L2),
    d = Math.hypot(ax + dx * t - x, az + dz * t - z),
    top = h + fb(t * Math.sqrt(L2) * 0.28 + seed * 5, seed, 0, 2) * h * 0.5;
  return smax(d - th / 2 - clamp((h - y) * 0.035, 0, 0.2), y - top, 0.35);
};
/** Arched opening through a wall: middle, half width, height, direction of the way through. */
const door = (x: number, y: number, z: number, cx: number, cz: number, w: number, h: number, alongX: boolean, y0: number) => {
  const o = alongX ? z - cz : x - cx,
    a = alongX ? x - cx : z - cz,
    v = y - y0;
  return Math.max(v < h - w ? Math.abs(o) - w : Math.hypot(o, v - h + w) - w, -v, Math.abs(a) - 1.1);
};
/** Terrace complex: x along the slope, z uphill, floors rise with the ground. Two decks: domes and rooms in front, roofless rooms behind. */
export const terrace =
  (y1: number, y2: number): Piece['f'] =>
  (g) =>
  (x, y, z) => {
    let d = Math.min(smax(box2(x, z + 4, 21, 4), y - y1, 0.2), smax(box2(x + 1, z - 4, 18, 4.2), y - y2, 0.2));
    // front deck, right: five domes in a rectangular surround, hollow inside
    if (x > -4) {
      const q = smax(box2(x - 8.6, z + 4.2, 11.8, 2.9), y - y1 - 2.15 - fb(x * 0.2, 3, z * 0.2, 2) * 0.3, 0.3),
        rim = Math.max(
          box2(x - 8.6, z + 4.2, 11.8, 2.9),
          -box2(x - 8.6, z + 4.2, 11.15, 2.25),
          y - y1 - 1.75 - n3(x * 0.5, 4, z * 0.4) * 1.5 - (n3(Math.floor(x / 0.8), 6, Math.floor(z / 0.8)) - 0.5) * 0.5,
        );
      let s = Math.min(q, rim),
        c = 9;
      const i = clamp(Math.round((x + 0.6) / 4.6), 0, 4),
        cx = i * 4.6 - 0.6;
      s = Math.min(s, Math.hypot(x - cx, (y - y1 - 1.55) * 1.12, z + 4.2) - 2.2);
      c = Math.max(smin(Math.max(box2(x - cx, z + 4.2, 1.75, 1.75), y - y1 - 1.7), Math.hypot(x - cx, (y - y1 - 1.45) * 1.12, z + 4.2) - 1.78, 0.2), y1 - y);
      s = Math.max(s, -c, -door(x, y, z, cx, -6.8, i % 2 ? 0.52 : 0.6, 2, false, y1));
      if (i < 4) s = Math.max(s, -door(x, y, z, cx + 2.3, -4.2, 0.55, 1.9, true, y1));
      if (i > 0) s = Math.max(s, -door(x, y, z, cx - 2.3, -4.2, 0.55, 1.9, true, y1));
      d = Math.min(d, s);
    }
    // front deck, left: roofless rooms
    if (x < -2) {
      let s = 9;
      for (const [ax, az, bx, bz, h, k] of [
        [-20.4, -7.4, -4, -7.4, 1.5, 1],
        [-20.4, -7.4, -20.4, -0.4, 2.3, 2],
        [-15.2, -7.4, -15.2, -0.4, 2.5, 3],
        [-9.8, -7.4, -9.8, -0.4, 2, 4],
        [-4, -7.4, -4, -0.4, 2.4, 5],
      ])
        s = Math.min(s, wall(x, y - y1, z, ax, az, bx, bz, 0.8, h, k));
      for (const [cx, cz, a] of [
        [-15.2, -2.6, 1],
        [-9.8, -5, 1],
        [-4, -2, 1],
        [-17.8, -7.4, 0],
        [-7, -7.4, 0],
      ])
        s = Math.max(s, -door(x, y, z, cx, cz, 0.62, 2.1, !!a, y1));
      d = Math.min(d, s);
    }
    // upper deck: walls of rooms, one tall arch
    if (z > -2.2) {
      let s = 9;
      for (const [ax, az, bx, bz, h, k] of [
        [-18.4, 0.3, 16.4, 0.3, 1.1, 6],
        [-18.4, 0.3, -18.4, 8, 2.2, 7],
        [-12.6, 0.3, -12.6, 8, 1.7, 8],
        [-6.4, 0.3, -6.4, 8, 2.8, 9],
        [-0.6, 0.3, -0.6, 8, 3.1, 10],
        [5.2, 0.3, 5.2, 8, 3, 11],
        [11, 0.3, 11, 8, 2.3, 12],
        [16.4, 0.3, 16.4, 8, 1.8, 13],
        [-6.4, 4.6, 5.2, 4.6, 2.9, 14],
        [-18.4, 8, 16.4, 8, 2.6, 15],
      ])
        s = Math.min(s, wall(x, y - y2, z, ax, az, bx, bz, 0.75, h, k));
      for (const [cx, cz, a, w, h] of [
        [-12.6, 3, 1, 0.65, 2.1],
        [-6.4, 2.4, 1, 0.65, 2.1],
        [-0.6, 2.4, 1, 0.8, 2.5],
        [5.2, 2.4, 1, 0.65, 2.1],
        [11, 5, 1, 0.65, 2.1],
        [2.3, 4.6, 0, 0.8, 2.4],
        [-3.4, 4.6, 0, 0.65, 2.1],
        [-15.5, 8, 0, 0.7, 3],
        [8, 8, 0, 0.7, 3],
        [-15.4, 0.3, 0, 0.7, 2],
        [8, 0.3, 0, 0.7, 2],
        [2.3, 0.3, 0, 0.7, 2],
      ])
        s = Math.max(s, -door(x, y, z, cx, cz, w, h, !!a, y2));
      d = Math.min(d, s);
    }
    // ramps: ground to the front deck at both ends, front deck to the upper one
    const ramp = (cx: number, cz: number, len: number, w: number, a: number, b: number, s: number, X: boolean) => {
      const u = X ? (x - cx) * s : (z - cz) * s,
        o = X ? z - cz : x - cx;
      return Math.max(Math.abs(o) - w, u < 0 ? -u : u - len, (y - (a + (b - a) * clamp(u / len))) * 0.92);
    };
    d = Math.min(
      d,
      ramp(-28.4, -3.8, 7.5, 1.3, Math.min(y1, g(-28.4, -3.8)), y1, 1, true),
      ramp(28.4, -3.8, 7.5, 1.3, Math.min(y1, g(28.4, -3.8)), y1, -1, true),
    );
    if (y2 > y1 + 0.2) d = Math.min(d, ramp(-6.9, -4.9, 5.2, 0.9, y1, y2, 1, false));
    d = Math.max(d, -Math.max(Math.abs(x + 6.9) - 0.75, Math.abs(z - 0.3) - 0.8, y2 - y + 0.02));
    return d + fb(x * 0.9, y * 0.9, z * 0.9, 3) * 0.14;
  };
/** The slim tapering tower beside the crown, on a knob of rock: the sign of the hill from every side. */
export const mast: Piece['f'] = (g) => (x, y, z) => {
  const b = g(0, 0),
    v = y - b - 3.6,
    a = Math.atan2(z, x),
    q = Math.hypot(x, z),
    sq = Math.max(Math.abs(x), Math.abs(z)) * 0.55 + q * 0.5,
    r = lerp(1.5, 0.82, clamp((v - 1) / 9));
  let d = Math.max(sq - r - fb(x * 0.7 + 4, v * 0.4, z * 0.7, 3) * 0.9, v - 10.4 - (n3(Math.floor(x / 0.6), 3, Math.floor(z / 0.6)) - 0.7) * 2.4);
  if (Math.abs(v - 4.1) < 0.14 || Math.abs(v - 7.2) < 0.16) d -= 0.07;
  const slit = Math.max(Math.abs(x) - 0.22, Math.abs(v - 5.6) - 0.6, -z - 0.2);
  d = Math.max(d, -Math.max(slit, 0.3 - z));
  return (
    smin(d, smax(q - 2.9 - clamp(-v * 0.35, 0, 1.2) - fb(x * 0.5, v * 0.6, z * 0.5 + 7, 3) * 2.4, v - 1.5 - fb(x * 0.7, 2, z * 0.7, 2) * 2.4, 0.2), 0.15) +
    fb(x * 1.4, y * 1.4, z * 1.4, 3) * 0.14
  );
};
/** Rectangular wall of the summit, 19 x 4 m, with openings and buttresses. */
export const summit: Piece['f'] = () => (x, y, z) => {
  let s = 9;
  for (const [ax, az, bx, bz, h, k] of [
    [-9.5, -2, 9.5, -2, 2.9, 21],
    [-9.5, 2, 9.5, 2, 2, 22],
    [-9.5, -2, -9.5, 2, 2.6, 23],
    [9.5, -2, 9.5, 2, 2.4, 24],
    [1.5, -2, 1.5, 2, 2, 25],
  ])
    s = Math.min(s, wall(x, y, z, ax, az, bx, bz, 0.85, h, k));
  for (const cx of [-9.5, -3.2, 3, 9.5]) s = smin(s, smax(Math.hypot(x - cx, z + 2.2) - 0.95, y - 2.5, 0.4), 0.2);
  for (const cx of [-6.3, 0, 6.2]) s = Math.max(s, -door(x, y, z, cx, -2, 0.4, 1.7, false, 0.6));
  s = Math.max(s, -door(x, y, z, 5, 2, 0.8, 2.6, false, -1), -door(x, y, z, -5, 2, 0.8, 2.6, false, -1));
  s = smax(s, y - 0.9 - n3(x * 0.42 + 3, 2, z * 0.3) * 2.7 - (n3(Math.floor(x / 0.7), 5, Math.floor(z / 0.7)) - 0.5) * 0.7, 0.12);
  /* broken down to different heights */ return s + fb(x * 0.9, y * 0.9, z * 0.9, 3) * 0.2;
};
/** Round hollow tower, broken open on one side. */
export const tower =
  (r: number, h: number, open: number, sd: number): Piece['f'] =>
  (g) =>
  (x, y, z) => {
    const q = Math.hypot(x, z),
      a = Math.atan2(z, x),
      c = smooth(0.1, 0.9, Math.cos(a - open)),
      gr = g(0, 0),
      top = gr + h * (1 - c * 0.75) + fb(Math.cos(a) * 1.6 + sd * 7, Math.sin(a) * 1.6, 1, 3) * h * 0.35;
    let d = smax(Math.max(q - r - clamp((h - y + gr) * 0.07, 0, 0.7), r - 0.95 - q), y - top, 0.35);
    const n = Math.max(5, Math.round(r * 2.2)),
      s = 6.2831853 / n,
      t = a - Math.round(a / s) * s,
      v = y - gr - h * 0.42;
    const niche = Math.max(v < 1.3 ? Math.abs(t * r) - 0.42 : Math.hypot(t * r, v - 1.3) - 0.42, -v, r - 0.42 - q);
    d = Math.max(d, -niche);
    if (Math.abs(y - gr - h * 0.36) < 0.14) d -= 0.08;
    return d + fb(x * 0.8 + sd * 9, y * 0.8, z * 0.8, 3) * 0.3;
  };
/** Low box-shaped ruin 13 x 4 m. */
export const boxRuin: Piece['f'] = (g) => (x, y, z) => {
  const b = g(0, -2);
  let s = 9;
  for (const [ax, az, bx, bz, h, k] of [
    [-6.5, -2, 6.5, -2, 3.2, 31],
    [-6.5, 2, 6.5, 2, 3.4, 32],
    [-6.5, -2, -6.5, 2, 3.4, 33],
    [6.5, -2, 6.5, 2, 2.6, 34],
    [0, -2, 0, 2, 2.5, 35],
  ])
    s = Math.min(s, wall(x, y - b, z, ax, az, bx, bz, 0.9, h, k));
  s = Math.max(s, -door(x, y, z, 3.2, -2, 0.6, 2, false, b + 0.1), -door(x, y, z, -3.2, -2, 0.6, 2, false, b + 0.1));
  return s + fb(x * 0.9, y * 0.9, z * 0.9, 3) * 0.2;
};
/** Shops of the old bazaar: mud walls without a roof, open pointed arches towards the lane, blind ones at the back, tops broken at different heights. */
export const arcade =
  (hx: number, hz: number, sd: number): Piece['f'] =>
  (g) => {
    const n = Math.max(1, Math.round((hx * 2) / 4)),
      w = (hx * 2) / n,
      fall = (i: number) => 0.45 + 0.75 * n3(i * 1.7 + sd * 3.1, sd, 2.5);
    const arch = (o: number, v: number, r: number, up: number) => (v < up ? Math.abs(o) - r : Math.hypot(Math.abs(o) + r * 0.7, v - up) - r * 1.7);
    return (x, y, z) => {
      const b = g(clamp(x, -hx, hx), clamp(z, -hz, hz)),
        v = y - b,
        i = clamp(Math.floor((x + hx) / w), 0, n - 1),
        o = x + hx - (i + 0.5) * w;
      let s = 9;
      const top = (k: number, u: number) => 3.5 * fall(k) + (n3(Math.floor(u / 0.42) + 0.5, sd + k, 1.5) - 0.5) * 0.7 + fb(u * 0.5, sd, k, 2) * 1.2,
        th = 0.36 + clamp((2.6 - v) * 0.05, 0, 0.16);
      const front = Math.max(Math.abs(z - hz + 0.4) - th, Math.abs(x) - hx, v - top(i, x), -arch(o, v, w * 0.31, 1.25));
      s = Math.min(s, front);
      const back = Math.max(
        Math.abs(z + hz - 0.4) - th,
        Math.abs(x) - hx,
        v - top(i + 20, x) * 1.1,
        -Math.max(arch(o, v - 0.5, w * 0.24, 0.8), -(z + hz - 0.4) + 0.05),
      );
      s = Math.min(s, back);
      for (const k of [i, i + 1]) {
        const c = -hx + k * w,
          q = clamp(c, -hx + 0.4, hx - 0.4);
        s = Math.min(s, Math.max(Math.abs(x - q) - th, Math.abs(z) - hz, v - top(k + 40, z) * (0.75 + 0.3 * smooth(-hz, hz, -z))));
      }
      s = Math.min(
        s,
        Math.max(
          Math.abs(x) - hx - 0.7,
          Math.abs(z) - hz - 0.7,
          v -
            0.05 +
            0.5 * smooth(-0.1, 0.7, Math.max(Math.abs(x) - hx, Math.abs(z) - hz)) /* runs out into the ground */ -
            0.75 *
              smooth(0.45, 0.8, n3(x * 0.55 + sd, 2, z * 0.55)) *
              smooth(1.4, 0.2, Math.min(Math.abs(Math.abs(z) - hz + 0.4), Math.abs(o) > w / 2 - 1 ? 0.6 : 9)),
        ),
      );
      return s + fb(x * 1.3, y * 1.3, z * 1.3, 3) * 0.13;
    };
  };
export interface RuinJob {
  x0: number;
  z0: number;
  n: number;
  m: number;
  h: Float32Array;
  at: { x: number; z: number; yaw: number; hx: number; hz: number }[];
}
/** The old bazaar at two levels of detail. */
export function bazaar(o: RuinJob, step: number) {
  const H = (x: number, z: number) => {
    const a = clamp((x - o.x0) / 2, 0, o.n - 1.001),
      b = clamp((z - o.z0) / 2, 0, o.m - 1.001),
      i = a | 0,
      k = b | 0,
      u = a - i,
      v = b - k,
      q = k * o.n + i;
    return (o.h[q] * (1 - u) + o.h[q + 1] * u) * (1 - v) + (o.h[q + o.n] * (1 - u) + o.h[q + o.n + 1] * u) * v;
  };
  return o.at.map((r, i) => {
    const b = new Buf();
    piece({ ...r, hx: r.hx + 1, hz: r.hz + 1, y0: H(r.x, r.z), top: 6.5, f: arcade(r.hx, r.hz, i + 1) }, H, step, b);
    return b.data();
  });
}
export function piece(p: Piece, H: HF, h: number, b: Buf) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw),
    W = (x: number, z: number): [number, number] => [p.x + c * x - s * z, p.z + s * x + c * z],
    g = (x: number, z: number) => {
      const [X, Z] = W(x, z);
      return H(X, Z) - p.y0;
    },
    f = p.f(g);
  let lo = 1e9;
  for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) lo = Math.min(lo, g((i / 4) * p.hx, (k / 4) * p.hz));
  lo = Math.max(lo, -9) - 0.6;
  const N = nets(
      f,
      h,
      [-p.hx, lo, -p.hz].map((v) => Math.floor(v / h)),
      [p.hx, p.top, p.hz].map((v) => Math.floor(v / h)),
    ),
    P = N.pos,
    map = new Int32Array(P.length / 3).fill(-1),
    G = new Float32Array(P.length / 3);
  for (let i = 0; i < G.length; i++) G[i] = P[i * 3 + 1] - g(P[i * 3], P[i * 3 + 2]);
  const vert = (i: number) => {
    if (map[i] >= 0) return map[i];
    const x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      n = grad(f, x, y, z, h * 0.4),
      [X, Z] = W(x, z);
    let ao = 0;
    for (const t of [0.4, 1, 2.2]) ao += clamp(f(x + n[0] * t, y + n[1] * t, z + n[2] * t) / t);
    let up = 0;
    for (const t of [1, 2.2]) up += clamp(f(x + n[0] * 0.4, y + 0.3 + t, z + n[2] * 0.4) / t + 0.15);
    return (map[i] = b.v(
      X,
      p.y0 + y,
      Z,
      c * n[0] - s * n[2],
      n[1],
      s * n[0] + c * n[2],
      c * x + s * z + x,
      G[i],
      1,
      0.12 + 0.88 * (ao / 3) * (0.35 + 0.325 * up),
      0,
      0.5,
    ));
  };
  for (let i = 0; i < N.idx.length; i += 3) {
    const [q, r, t] = [N.idx[i], N.idx[i + 1], N.idx[i + 2]];
    if (G[q] < -0.5 && G[r] < -0.5 && G[t] < -0.5) continue;
    b.tri(vert(q), vert(r), vert(t));
  }
}
const face = (P: number[], F: number[], f: number): [number, number, number] => {
  const p = F[f],
    q = F[f + 1],
    w = F[f + 2],
    ux = P[q] - P[p],
    uy = P[q + 1] - P[p + 1],
    uz = P[q + 2] - P[p + 2],
    vx = P[w] - P[p],
    vy = P[w + 1] - P[p + 1],
    vz = P[w + 2] - P[p + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};
/** Broken rock over the hill: tilted blocks out of the ground, thick on the south and round the crown, none near the path. keep(x,z) 0..1. */
export function crust(H: HF, cx: number, cz: number, keep: HF, step: number, sect: (x: number, z: number) => number, B: Buf[], fine?: Buf[], way?: HF): HF {
  const R = 178,
    n = Math.ceil((2 * R) / step),
    at = (x: number, z: number) => {
      const r = Math.hypot(x - cx, z - cz);
      if (r > R) return -1;
      const a = Math.atan2(z - cz, x - cx);
      const m = clamp(
        0.86 - Math.max(0, r - 105) / 190 + 0.14 * Math.cos(a - 1.1) + 0.2 * smooth(0.7, 1, Math.cos(a + 2.5)) + fb(x * 0.035, 7, z * 0.035, 3) * 1.5,
      );
      let best = 0;
      for (const [c, k, hgt] of [
        [17, 4, 2.7],
        [8, 1, 1.9],
        [4.2, 2, 1.2],
      ]) {
        const wx = x + fb(x * 0.2, k, z * 0.2, 2) * 2,
          wz = z + fb(x * 0.2, k + 5, z * 0.2, 2) * 2,
          i = Math.floor(wx / c),
          j = Math.floor(wz / c);
        let d1 = 9,
          d2 = 9,
          id = 0,
          ex = 0,
          ez = 0;
        for (let q = -1; q <= 1; q++)
          for (let w = -1; w <= 1; w++) {
            const u = i + q,
              v = j + w,
              px = u + 0.15 + 0.7 * n3(u * 1.7 + 0.5, v * 1.7 + 0.5, k * 3.3),
              pz = v + 0.15 + 0.7 * n3(u * 1.7 + 0.5, v * 1.7 + 0.5, k * 3.3 + 9),
              dx = wx / c - px,
              dz = wz / c - pz,
              d = Math.max(Math.abs(dx), Math.abs(dz)) * 0.6 + Math.hypot(dx, dz) * 0.4;
            if (d < d1) {
              d2 = d1;
              d1 = d;
              id = n3(u * 2.3 + 0.5, v * 2.3 + 0.5, k * 7.7);
              ex = dx;
              ez = dz;
            } else if (d < d2) d2 = d;
          }
        const on = clamp((m * 1.25 - id) * 6);
        best = Math.max(best, on * smooth(0.01, 0.07, d2 - d1) * hgt * Math.max(0.12, 0.42 + id * 0.6 + ex * 0.6 - ez * 0.45));
      }
      const k = keep(x, z),
        scree = 0.1 + Math.max(0, fb(x * 0.45, 3, z * 0.45, 3)) * 0.7;
      /* the beds of the rock weather back one by one, so a crag climbs in ledges */ const bed = 1.55,
        t = (Math.min(best, 0.3 + k * k * 6.4) + fb(x * 0.11, 4, z * 0.11, 2) * 1.6 + fb(x * 0.6, 9, z * 0.6, 2) * 0.5) / bed,
        ledge = (Math.floor(t) + smooth(0.5, 0.95, t - Math.floor(t))) * bed;
      return (
        lerp(-0.35, Math.max(best > 0.5 ? ledge : 0, scree), smooth(0, 0.62, k)) - Math.max(0, r - R + 30) * 0.32
      ); /* sinks into the slope before the edge of the net */
    };
  const V = new Float32Array((n + 1) * (n + 1));
  // split faces with normals half way to flat, so that it reads as broken stone
  const J = (q: number): [number, number] => {
      const i = q % (n + 1),
        j = Math.floor(q / (n + 1));
      return [cx - R + (i + (n3(i + 0.5, j + 0.5, 3.5) - 0.5) * 0.75) * step, cz - R + (j + (n3(i + 0.5, j + 0.5, 8.5) - 0.5) * 0.75) * step];
    },
    P = new Float32Array(V.length * 3),
    N = new Float32Array(V.length * 3);
  for (let q = 0; q < V.length; q++) {
    const [x, z] = J(q);
    V[q] = at(x, z);
    P.set([x, H(x, z) + V[q], z], q * 3);
  }
  const faces: number[] = [],
    nor: number[] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        o = [a, a + n + 1, a + n + 2, a + 1];
      if (o.every((q) => V[q] < -0.1)) continue;
      for (const f of Math.abs(V[o[0]] - V[o[2]]) < Math.abs(V[o[1]] - V[o[3]])
        ? [
            [0, 1, 2],
            [0, 2, 3],
          ]
        : [
            [0, 1, 3],
            [1, 2, 3],
          ]) {
        const [p, q, w] = f.map((k) => o[k] * 3),
          ux = P[q] - P[p],
          uy = P[q + 1] - P[p + 1],
          uz = P[q + 2] - P[p + 2],
          vx = P[w] - P[p],
          vy = P[w + 1] - P[p + 1],
          vz = P[w + 2] - P[p + 2],
          x = uy * vz - uz * vy,
          y = uz * vx - ux * vz,
          z = ux * vy - uy * vx,
          l = Math.hypot(x, y, z) || 1;
        faces.push(p, q, w);
        nor.push(x / l, y / l, z / l);
        for (const k of [p, q, w]) {
          N[k] += x;
          N[k + 1] += y;
          N[k + 2] += z;
        }
      }
    }
  const emit = (P: ArrayLike<number>, N: ArrayLike<number>, h: ArrayLike<number>, faces: number[], nor: number[], flat: number, B: Buf[]) => {
    for (let f = 0; f < faces.length; f += 3) {
      const s = sect((P[faces[f]] + P[faces[f + 1]]) / 2, (P[faces[f] + 2] + P[faces[f + 1] + 2]) / 2),
        b = B[s],
        v: number[] = [];
      for (let k = 0; k < 3; k++) {
        const q = faces[f + k],
          l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1;
        let x = N[q] / l + nor[f] * flat,
          y = N[q + 1] / l + nor[f + 1] * flat,
          z = N[q + 2] / l + nor[f + 2] * flat;
        const m = Math.hypot(x, y, z) || 1;
        x /= m;
        y /= m;
        z /= m;
        const e = h[q / 3];
        v.push(b.v(P[q], P[q + 1], P[q + 2], x, y, z, 9000 + (P[q] % 50), e + 2, 1, 0.42 + 0.58 * smooth(0.05, 1.3, e), 0, 0.3));
      }
      b.tri(v[0], v[1], v[2]);
    }
  };
  emit(P, N, V, faces, nor, 0.9, B);
  if (!fine || !way) return at;
  // Where people walk past, every stone is cut finer and its corners are washed round. An edge is cut by where its middle lies, so both its faces agree and no gap opens.
  let F = faces;
  const p = Array.from(P),
    h = Array.from(V);
  let m = Array.from(N);
  for (const [reach, rough] of [
    [32, 0.22],
    [17, 0.1],
  ]) {
    const cut = new Map<number, number>(),
      G: number[] = [],
      K = p.length;
    const mid = (a: number, b: number) => {
      const lo = Math.min(a, b),
        hi = Math.max(a, b),
        key = lo * K + hi,
        was = cut.get(key);
      if (was !== undefined) return was;
      let x = (p[lo] + p[hi]) / 2,
        y = (p[lo + 1] + p[hi + 1]) / 2,
        z = (p[lo + 2] + p[hi + 2]) / 2;
      let q = -1;
      if (way(x, z) < reach) {
        let dx = 0,
          dy = 0,
          dz = 0;
        for (const e of [lo, hi]) {
          const l = Math.hypot(m[e], m[e + 1], m[e + 2]) || 1,
            u = m[e] / l,
            v = m[e + 1] / l,
            w = m[e + 2] / l,
            t = (x - p[e]) * u + (y - p[e + 1]) * v + (z - p[e + 2]) * w;
          dx -= u * t * 0.45;
          dy -= v * t * 0.45;
          dz -= w * t * 0.45;
        }
        const e = h[lo / 3] * 0.5 + h[hi / 3] * 0.5,
          r = fb(x * 1.3, y * 1.9, z * 1.3, 2) * rough * 2 * smooth(0, 0.8, e);
        x += dx + r * 0.6;
        y += dy + r;
        z += dz - r * 0.6;
        q = p.length;
        p.push(x, y, z);
        h.push(e + dy + r);
        m.push(m[lo] + m[hi], m[lo + 1] + m[hi + 1], m[lo + 2] + m[hi + 2]);
      }
      cut.set(key, q);
      return q;
    };
    for (let f = 0; f < F.length; f += 3) {
      const c = [F[f], F[f + 1], F[f + 2]],
        e = [mid(c[0], c[1]), mid(c[1], c[2]), mid(c[2], c[0])],
        n = e.filter((q) => q >= 0).length;
      if (!n) G.push(...c);
      else if (n === 3) G.push(c[0], e[0], e[2], e[0], c[1], e[1], e[2], e[1], c[2], e[0], e[1], e[2]);
      else {
        const k = n === 1 ? e.findIndex((q) => q >= 0) : (e.findIndex((q) => q < 0) + 1) % 3,
          [a, b, d] = [c[k], c[(k + 1) % 3], c[(k + 2) % 3]],
          x = e[k];
        if (n === 1) G.push(a, x, d, x, b, d);
        else {
          const y = e[(k + 1) % 3];
          G.push(x, b, y, a, x, y, a, y, d);
        }
      }
    }
    F = G;
    m = new Array(p.length).fill(0);
    for (let f = 0; f < F.length; f += 3) {
      const o = face(p, F, f);
      for (const k of [F[f], F[f + 1], F[f + 2]]) {
        m[k] += o[0];
        m[k + 1] += o[1];
        m[k + 2] += o[2];
      }
    }
  }
  const flat: number[] = [];
  for (let f = 0; f < F.length; f += 3) {
    const [x, y, z] = face(p, F, f),
      l = Math.hypot(x, y, z) || 1;
    flat.push(x / l, y / l, z / l);
  }
  emit(p, m, h, F, flat, 0.4, fine);
  return at;
}
