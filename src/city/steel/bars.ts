/** Lattice masts in metres: every angle iron, pipe and wire is one bar, 32 bytes, drawn as a strip that faces the eye (draw.ts). Dishes, plinths and poles are plain faces. Pure. */
export type V = [number, number, number];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** Paint in linear light. */
export const PAINT = {
  red: [0.5, 0.05, 0.03],
  white: [0.72, 0.72, 0.69],
  orange: [0.62, 0.27, 0.04],
  rust: [0.23, 0.075, 0.035],
  zinc: [0.33, 0.35, 0.36],
  dark: [0.045, 0.036, 0.026],
  concrete: [0.36, 0.34, 0.3],
  yellow: [0.55, 0.42, 0.1],
  green: [0.14, 0.5, 0.12],
} satisfies Record<string, V>;
export type Paint = keyof typeof PAINT;
export class Bars {
  /** a, half width, b, paint packed into one number */ d: number[] = [];
  bar(a: V, b: V, half: number, c: Paint) {
    const p = PAINT[c].map((v) => Math.round(Math.sqrt(v) * 63));
    this.d.push(...a, half, ...b, p[0] * 4096 + p[1] * 64 + p[2]);
  }
  /** A wire that hangs through by `sag` metres. */
  wire(a: V, b: V, sag: number, half = 0.008, c: Paint = 'dark', n = 6) {
    const at = (t: number): V => {
      const q = between(a, b, t);
      q[1] -= 4 * sag * t * (1 - t);
      return q;
    };
    for (let i = 0; i < n; i++) this.bar(at(i / n), at((i + 1) / n), half, c);
  }
}
/** Plain painted faces: position, normal, colour. */
export class Faces {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  i: number[] = [];
  face(l: V[], c: Paint, shade = 1, normals?: V[]) {
    const o = this.p.length / 3,
      [a, b, d] = l,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      s = Math.hypot(...n) || 1;
    l.forEach((q, k) => {
      this.p.push(...q);
      this.n.push(...(normals?.[k] ?? n.map((e) => e / s)));
      this.c.push(...PAINT[c].map((e) => e * shade));
    });
    for (let k = 2; k < l.length; k++) this.i.push(o, o + k - 1, o + k);
  }
  /** A round body along an axis: rings of [way along it, radius], from its back to its front. */
  turned(at: V, axis: V, rings: [number, number][], c: Paint, seg = 14) {
    const l = Math.hypot(...axis),
      w = axis.map((e) => e / l) as V,
      e = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      s = [e[1] * w[2] - e[2] * w[1], e[2] * w[0] - e[0] * w[2], e[0] * w[1] - e[1] * w[0]],
      k = Math.hypot(...s),
      S = s.map((q) => q / k),
      U = [w[1] * S[2] - w[2] * S[1], w[2] * S[0] - w[0] * S[2], w[0] * S[1] - w[1] * S[0]],
      dir = (g: number, a: number, r: number): V => [0, 1, 2].map((q) => w[q] * a + (S[q] * Math.cos(g) + U[q] * Math.sin(g)) * r) as V;
    for (let j = 0; j + 1 < rings.length; j++) {
      const [a0, r0] = rings[j],
        [a1, r1] = rings[j + 1],
        h = Math.hypot(a1 - a0, r1 - r0) || 1;
      for (let i = 0; i < seg; i++) {
        const g = (i / seg) * 2 * Math.PI,
          f = ((i + 1) / seg) * 2 * Math.PI,
          q = (x: number, a: number, r: number) => dir(x, a, r).map((v, n) => v + at[n]) as V,
          m = (x: number) => dir(x, (r0 - r1) / h, (a1 - a0) / h),
          pts = r1 < 1e-3 ? [q(g, a0, r0), q(f, a0, r0), q(g, a1, 0)] : r0 < 1e-3 ? [q(g, a0, 0), q(f, a1, r1), q(g, a1, r1)] : [q(g, a0, r0), q(f, a0, r0), q(f, a1, r1), q(g, a1, r1)];
        this.face(pts, c, 1, pts.length === 4 ? [m(g), m(f), m(f), m(g)] : [m(g), m(f), m(g)]);
      }
    }
  }
  box(c: V, x: number, y: number, z: number, turn: number, p: Paint) {
    const C = Math.cos(turn),
      S = Math.sin(turn),
      q = (a: number, b: number, d: number): V => [c[0] + a * x * C + d * z * S, c[1] + b * y, c[2] - a * x * S + d * z * C];
    for (const [a, b] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ])
      this.face([q(a - b, -1, b + a), q(a + b, -1, b - a), q(a + b, 1, b - a), q(a - b, 1, b + a)], p);
    this.face([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], p);
  }
}
export interface Mast {
  x: number;
  z: number;
  /** ground */ y: number;
  h: number;
  /** width at the foot and at the top */ foot: number;
  top: number;
  /** from which part of its height it goes on straight */ straight?: number;
  legs?: 3 | 4;
  turn?: number;
  /** paint in bands from the foot up */ bands: Paint[];
  /** bracing in another paint */ brace?: Paint;
  /** half width of a leg */ leg?: number;
  /** dishes: part of the height, compass way in turns, radius */ dishes?: [number, number, number][];
  /** upright panels round the top: rows, half height */ panels?: [number, number];
  /** a round cabin platform at this part of the height */ stage?: number;
  /** little aerials along the shaft */ whips?: number;
  /** ropes to the ground: metres out */ ropes?: number;
  /** light at the top: 0 steady, else seconds of a blink */ blink?: number;
}
export interface Lamp {
  at: V;
  /** red on masts, warm at doors */ red: boolean;
  blink: number;
  size: number;
}
/** One mast with all that hangs on it. */
export function mast(B: Bars, F: Faces, L: Lamp[], m: Mast) {
  const n = m.legs ?? 4,
    k = m.straight ?? 1,
    turn = (m.turn ?? 0) * 2 * Math.PI,
    leg = m.leg ?? 0.07,
    w = (t: number) => (t >= k ? m.top : mix(m.foot, m.top, t / k)),
    R = (t: number) => (w(t) / 2) * (n === 4 ? Math.SQRT2 : 1.155),
    at = (i: number, t: number, out = 0): V => {
      const g = turn + (i * 2 * Math.PI) / n;
      return [m.x + Math.sin(g) * (R(t) + out), m.y + 0.3 + t * m.h, m.z + Math.cos(g) * (R(t) + out)];
    },
    paint = (t: number) => m.bands[Math.min(m.bands.length - 1, Math.floor(t * m.bands.length))];
  /* bays as high as the shaft is wide, and one joint wherever the paint changes */
  const cut = [0];
  while (cut[cut.length - 1] < 1) {
    const t = cut[cut.length - 1],
      band = (Math.floor(t * m.bands.length + 1e-6) + 1) / m.bands.length,
      step = Math.max(m.ropes ? 0.95 : 0.8, w(t) * 0.92) / m.h;
    cut.push(t + step * 1.45 > band ? Math.min(1, band) : t + step);
  }
  const thin = leg * (m.ropes ? 0.45 : 0.42);
  for (let j = 0; j + 1 < cut.length; j++) {
    const a = cut[j],
      b = cut[j + 1],
      c = paint((a + b) / 2),
      s = m.brace ?? c;
    for (let i = 0; i < n; i++) {
      B.bar(at(i, a), at(i, b), mix(leg, leg * 0.7, a), c);
      if (m.ropes) B.bar(at(i + (j & 1), a), at(i + 1 - (j & 1), b), thin, c);
      else {
        B.bar(at(i, a), at(i + 1, b), thin, s);
        B.bar(at(i + 1, a), at(i, b), thin, s);
      }
      if (!m.ropes || j % 3 === 0) B.bar(at(i, b), at(i + 1, b), thin, s);
    }
  }
  const top = m.y + 0.3 + m.h;
  if (!m.ropes) {
    /* ladder and feeder cables inside */
    const c = (o: number, e: number, y: number): V => [m.x + Math.sin(turn + e) * o, m.y + y, m.z + Math.cos(turn + e) * o],
      r = Math.min(0.5, m.top * 0.3),
      hi = m.h * 0.97;
    for (const e of [0.6, 1.4]) B.bar(c(r, e, 0.3), c(r, e, hi), 0.02, m.bands.length > 1 ? 'white' : 'zinc');
    for (let y = 0.6; y < hi; y += 0.45) B.bar(c(r, 0.6, y), c(r, 1.4, y), 0.011, 'zinc');
    for (const e of [3.4, 3.7, 4.1]) B.bar(c(r, e, 0.3), c(r, e, hi * 0.94), 0.026, 'dark');
  }
  for (let i = 0; i < n; i++) {
    const p = at(i, 0);
    /* deep enough for the lowest leg on a slope */ const deep = 0.5 + m.foot * 0.35;
    F.box([p[0], m.y + 0.3 - deep, p[2]], 0.42, deep, 0.42, turn, 'concrete');
  }
  for (const [t, g, r] of m.dishes ?? []) {
    const e = g * 2 * Math.PI,
      d: V = [Math.sin(e), 0, Math.cos(e)],
      o = w(t) * 0.5 + 0.25,
      y = m.y + 0.3 + t * m.h,
      c: V = [m.x + d[0] * o, y, m.z + d[2] * o];
    F.turned(c, d, [[0, 0.12], [0.02, r * 0.35], [r * 0.32, r * 0.93], [r * 0.4, r], [r * 0.95, r], [r * 1.02, r * 0.8], [r * 1.08, 0]], r > 0.75 ? 'white' : 'zinc', r > 0.75 ? 16 : 10);
    for (const s of [-0.35, 0.35]) B.bar([m.x, y + s, m.z], [c[0], y + s * 0.6, c[2]], 0.035, 'zinc');
    B.bar([m.x + d[0] * (o - 0.05), y - r * 0.9, m.z + d[2] * (o - 0.05)], [m.x + d[0] * (o - 0.05), y + r * 0.9, m.z + d[2] * (o - 0.05)], 0.045, 'zinc');
  }
  let tip = top;
  if (m.panels) {
    const [rows, h] = m.panels;
    B.bar([m.x, top - 0.5, m.z], [m.x, top + rows * (h * 2 + 0.12) + 0.2, m.z], 0.09, 'zinc');
    for (let q = 0; q < rows; q++)
      for (let i = 0; i < 4; i++) {
        const g = turn + (i * Math.PI) / 2 + 0.4,
          y = top + 0.15 + h + q * (h * 2 + 0.12);
        F.box([m.x + Math.sin(g) * 0.34, y, m.z + Math.cos(g) * 0.34], 0.2, h, 0.08, g, 'white');
      }
    tip = top + rows * (h * 2 + 0.12) + 0.2;
  }
  B.bar([m.x, tip, m.z], [m.x, tip + 2.2, m.z], 0.018, 'zinc');
  if (m.stage) {
    const y = m.y + 0.3 + m.stage * m.h,
      r = w(m.stage) * 0.5 + 0.95,
      q = (i: number, e: number, u: number): V => [m.x + Math.sin((i * Math.PI) / 4) * e, y + u, m.z + Math.cos((i * Math.PI) / 4) * e];
    F.turned([m.x, y - 0.7, m.z], [0, 1, 0], [[0, w(m.stage) * 0.6], [0.62, r], [0.7, r], [0.7, 0]], 'zinc', 8);
    for (let i = 0; i < 8; i++) {
      B.bar(q(i, r, 0), q(i, r, 1.1), 0.025, 'zinc');
      for (const u of [0.55, 1.1]) B.bar(q(i, r, u), q(i + 1, r, u), 0.02, 'zinc');
      if (i & 1) B.bar(q(i, r + 0.35, 0.3), q(i, r + 0.35, 2.4), 0.022, 'white');
    }
  }
  for (let i = 0; i < (m.whips ?? 0); i++) {
    const t = 0.42 + (0.55 * (i + 0.5)) / m.whips!,
      g = turn + i * 2.4,
      o = w(t) * 0.5 + 0.7,
      s = Math.sin(g),
      c = Math.cos(g),
      y = m.y + t * m.h;
    B.bar([m.x, y, m.z], [m.x + s * o, y, m.z + c * o], 0.022, 'zinc');
    B.bar([m.x + s * o, y - 0.9, m.z + c * o], [m.x + s * o, y + 1.3, m.z + c * o], 0.028, i % 3 ? 'white' : 'zinc');
  }
  if (m.ropes)
    for (let i = 0; i < 3; i++) {
      const g = turn + (i * 2 * Math.PI) / 3,
        d = m.ropes * 1.7;
      /* on into the hill: the ground cuts them off where it lies */
      for (const t of [0.33, 0.64, 0.95]) B.bar(at(i, t), [m.x + Math.sin(g) * d, m.y - t * m.h * 0.7, m.z + Math.cos(g) * d], 0.009, 'zinc');
    }
  L.push({ at: [m.x, tip + 0.15, m.z], red: true, blink: m.blink ?? 0, size: 1 });
  if (m.h > 34) for (const i of [0, n >> 1]) L.push({ at: at(i, 0.52, 0.15), red: true, blink: 0, size: 0.7 });
}
