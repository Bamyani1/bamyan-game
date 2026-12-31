/** Round the mosque: grey paving down to the street, poles with wires, sellers of seed with their umbrellas, a kiosk. Places in plan.ts; which seller stands where is made up, that they stand there is not. */
import { FLAGS, Mesh, PLAIN, STONE, type Face, type Paint, type V } from './mesh';
import { bank, EAST, END, KIOSK, north, POLES, south, street, TABLES, WEST } from './plan';
import { YARD } from './shape';
import { RISE } from '../../../../world/valley/walk';
const plain = (c: number, ao = 1): Paint => ({ c, k: PLAIN, ao });
type Ground = (u: number, v: number) => number;
/** The paving, and the low parapet of stone along the river. Also what stops his feet. */
export function paving(lod: 0 | 1, ground: Ground, m = new Mesh(lod)) {
  const flags = { c: 0x85837d, k: FLAGS },
    patch = (u0: number, u1: number, from: (u: number) => number, to: (u: number) => number, n: number) => {
      const step = (u1 - u0) / Math.ceil((u1 - u0) / (lod ? 2 : 1)),
        p = (u: number, t: number): V => {
          const v = from(u) + (to(u) - from(u)) * t;
          return [u, ground(u, v) + RISE, v];
        };
      for (let u = u0; u < u1 - 1e-6; u += step)
        for (let j = 0; j < n; j++) m.quad([p(u, (j + 1) / n), p(u + step, (j + 1) / n), p(u + step, j / n), p(u, j / n)], flags);
    },
    to = (v: number) => () => v;
  patch(END, WEST, north, south, lod ? 13 : 26);
  patch(WEST, 9.4, street, to(-8.7), lod ? 5 : 11);
  patch(9.4, YARD.u1, street, to(YARD.v0), lod ? 4 : 8);
  patch(YARD.u1, EAST, street, bank, lod ? 5 : 10);
  patch(WEST, -9.2, to(-8.7), to(11), lod ? 8 : 18);
  const step = lod ? 3 : 1.5,
    stone = { c: 0x918c81, k: STONE },
    pipe = plain(0x59605f);
  for (let u = YARD.u1; u < EAST - 1; u += step) {
    const at = (x: number): V => [x, ground(x, bank(x)) + RISE, bank(x)],
      [a, b] = [at(u), at(Math.min(u + step, EAST))],
      F =
        (s: 1 | -1): Face =>
        (t, y, d) => {
          const [p, q] = s > 0 ? [a, b] : [b, a];
          return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + y, p[2] + (q[2] - p[2]) * t + s * d];
        };
    m.slab(F(1), 0, 1, -1.2, 0.5, 0, 0.35, stone);
    m.slab(F(-1), 0, 1, -0.2, 0.5, -0.35, 0, stone);
    const over = (p: V, y: number): V => [p[0], p[1] + y, p[2] + 0.17];
    if (!lod) m.bar(over(a, 0.5), over(a, 0.98), 0.025, pipe);
    m.bar(over(a, 0.96), over(b, 0.96), 0.03, pipe);
  }
  return m;
}
/** ground: height over the mosque's floor at u, v. */
export function square(lod: 0 | 1, ground: Ground) {
  const m = paving(lod, ground),
    up = RISE;
  /* poles and wires */ const tops = POLES.map(([u, v]): V => {
    const y = ground(u, v),
      at = (x: number, z: number, h: number): V => [u + x, y + h, v + z];
    m.turn(
      at,
      [
        [0.13, -0.3],
        [0.1, 4],
        [0.07, 9.2],
        [0, 9.22],
      ],
      lod ? 6 : 10,
      plain(0x5b605f),
    );
    for (const h of [8.3, 8.9]) m.bar(at(-0.7, 0.3, h), at(0.7, -0.3, h), 0.035, plain(0x4a4e4d));
    if (!lod)
      for (const x of [-0.65, 0, 0.65])
        m.turn(
          (a, b, h) => at(x + a, -0.43 * x + b, 8.9 + h),
          [
            [0.03, 0],
            [0.05, 0.05],
            [0.05, 0.12],
            [0, 0.16],
          ],
          6,
          plain(0xb9b2a4),
        );
    return [u, y + 9, v];
  });
  const wire = (p: V, q: V, sag: number) => {
    const n = lod ? 6 : 14,
      at = (t: number): V => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
    for (let j = 0; j < n; j++) m.bar(at(j / n), at((j + 1) / n), 0.014, plain(0x141414));
  };
  const by = (p: V, x: number, y: number): V => [p[0] + x, p[1] + y, p[2] - 0.43 * x];
  for (let j = 0; j + 1 < tops.length; j++)
    for (const [x, y, s] of [
      [-0.65, 0, 0.7],
      [0, 0, 0.9],
      [0.65, 0, 0.75],
      [0.3, -0.65, 1.1],
    ])
      wire(by(tops[j], x, y), by(tops[j + 1], x, y), s);
  wire(by(tops[2], 0, -0.6), [9.1, 12.3, -8.9], 0.35);
  wire([6.6, 13.2, 7.3], [6.6, 13.2, -7.3], 1.1);
  if (lod) return m;
  /* sellers */ TABLES.forEach(([u, v, turn, shade], no) => {
    const y = ground(u, v) + up,
      c = Math.cos(turn),
      s = Math.sin(turn),
      at = (x: number, h: number, z: number): V => [u + x * c + z * s, y + h, v - x * s + z * c],
      box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Paint) => m.slab((a, h, d) => at(a, h, d), x0, x1, y0, y1, z0, z1, o);
    box(-0.9, 0.9, 0.7, 0.75, -0.4, 0.4, plain(0x7a6a55));
    m.quad([at(0.9, 0.7, -0.4), at(-0.9, 0.7, -0.4), at(-0.9, 0.75, -0.4), at(0.9, 0.75, -0.4)], plain(0x7a6a55));
    for (const x of [-0.8, 0.8]) for (const z of [-0.32, 0.32]) m.bar(at(x, 0, z), at(x, 0.72, z), 0.022, plain(0x5d2f26));
    /* basins and dishes of seed */ for (const [x, z, r, dish] of [
      [-0.55, 0, 0.27, 0xb8b9b4],
      [0.02, 0.06, 0.24, 0x7fa9bd],
      [0.55, -0.05, 0.26, 0xc7c4ba],
    ]) {
      m.turn(
        (a, b, h) => at(x + a, 0.75 + h, z + b),
        [
          [r * 0.7, 0],
          [r, 0.13],
          [r - 0.02, 0.13],
          [r - 0.04, 0.1],
        ],
        12,
        plain(dish),
        false,
        true,
      );
      m.turn(
        (a, b, h) => at(x + a, 0.75 + h, z + b),
        [
          [r - 0.03, 0.1],
          [r * 0.5, 0.17],
          [0, 0.2],
        ],
        12,
        plain(no === 1 ? 0xb58d4a : 0xc6a765),
      );
    }
    m.turn(
      (a, b, h) => at(-1.3 + a, h, 0.1 + b),
      [
        [0.2, 0],
        [0.27, 0.34],
        [0.24, 0.34],
        [0.05, 0.27],
      ],
      12,
      plain(0x86b4c9),
      false,
      true,
    );
    /* a sack */ m.turn(
      (a, b, h) => at(1.25 + a, h, -0.1 + b * 0.75),
      [
        [0.25, 0],
        [0.32, 0.18],
        [0.31, 0.42],
        [0.2, 0.56],
        [0, 0.6],
      ],
      10,
      plain(0xb9ad8f),
    );
    if (!shade) return;
    const top = 2.5,
      n = 8,
      rim = (j: number): V => at(-0.5 + 1.25 * Math.cos((j / n) * 2 * Math.PI), top - 0.42, -0.35 + 1.25 * Math.sin((j / n) * 2 * Math.PI)),
      peak = at(-0.5, top, -0.35),
      cloth = no > 3 ? [0xc4602a] : no ? [0xc9682c, 0xd9cdb2] : [0xb13a34, 0xd8b13c, 0x3d7c56, 0x35649a];
    m.bar(at(-0.5, 0, -0.35), peak, 0.025, plain(0xa9a9a4));
    for (let j = 0; j < n; j++) {
      m.quad([rim(j + 1), rim(j), peak], plain(cloth[j % cloth.length]));
      m.quad([rim(j), rim(j + 1), peak], plain(cloth[j % cloth.length], 0.6));
    }
  });
  /* the kiosk, a box of light blue sheet with its flap up */ {
    const { u, v } = KIOSK,
      y = ground(u, v) + up,
      F: Face[] = [
        (a, h, d) => [u - 0.9 + a, y + h, v + 0.65 + d],
        (a, h, d) => [u + 0.9 - a, y + h, v - 0.65 - d],
        (a, h, d) => [u + 0.9 + d, y + h, v + 0.65 - a],
        (a, h, d) => [u - 0.9 - d, y + h, v - 0.65 + a],
      ],
      blue = plain(0x7ba6b8);
    F.forEach((f, j) => m.slab(f, 0, j < 2 ? 1.8 : 1.3, -0.2, 2.1, -0.1, 0, blue));
    m.slab(F[1], 0.2, 1.6, 1, 1.75, 0, 0.02, plain(0x22282a, 0.6));
    m.slab(F[1], 0.15, 1.65, 0.93, 0.98, 0, 0.3, plain(0x6c93a4));
    m.quad([F[1](0.15, 1.8, 0.02), F[1](1.65, 1.8, 0.02), F[1](1.65, 2, 0.75), F[1](0.15, 2, 0.75)], plain(0x5d8292, 0.7));
    m.quad([F[1](0.15, 2.02, 0.75), F[1](1.65, 2.02, 0.75), F[1](1.65, 1.82, 0.02), F[1](0.15, 1.82, 0.02)], blue);
    m.quad(
      [
        [u - 1, y + 2.12, v + 0.75],
        [u + 1, y + 2.12, v + 0.75],
        [u + 1, y + 2.18, v - 0.75],
        [u - 1, y + 2.18, v - 0.75],
      ],
      plain(0x8d9698),
    );
  }
  return m;
}
