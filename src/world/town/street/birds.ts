/** The goods of Ka Faroshi, Kabul's bird market: domed cages of cane, wire cages with trays, crates and tall runs of mesh with pigeons, and the cloths that hang across the lane. Shapes and colours after the photos of 2022 (docs/ARCHITECTURE.md, Cities). Only birds, nobody makes them fight. */
import { hex, L, pick, type MB, type RGB, type Rnd } from '../mb';
import type { Misc, Unit } from '../layout';
import { openSack, sack } from '../house';
const set = (...a: number[]) => a.map(hex),
  CANE = set(0xc99a52, 0xb58444, 0xd6b070, 0x9a6a38),
  WIRE = set(0xe6e8e8, 0x4f8fd0, 0xc83a34, 0xd8d8d2, 0xb8bcbc),
  TRAY = set(0xd8485a, 0x4aa84e, 0x3f8fd0, 0xe6c030, 0xe07aa8),
  SONG = set(0xe8c832, 0x6ab04a, 0xe9e4d2, 0x58a0c8, 0x8a6a44, 0xd98a34),
  DOVE = set(0xe9e6de, 0x8d929a, 0x6d5548, 0x3a3c42, 0xb89a80),
  CLOTHS = set(0xd8562a, 0x3f7f5e, 0xe2dcca, 0xc9a86a, 0x4f86a8);
/** s 1 is a pigeon, 0.4 a canary. */
function bird(m: MB, x: number, y: number, z: number, s: number, c: RGB, r: Rnd) {
  m.push().move(x, y, z).ry(r() * 6.3);
  m.mat(L.PLAIN, c).lathe(0, 0.03 * s, 0, [0.02 * s, 0, 0.055 * s, 0.05 * s, 0.05 * s, 0.1 * s, 0.022 * s, 0.15 * s, 0.03 * s, 0.18 * s, 0, 0.215 * s], 5, 1, 1.25);
  m.tq(-0.03 * s, 0.05 * s, -0.2 * s, 0.03 * s, 0.05 * s, -0.2 * s, 0.03 * s, 0.11 * s, -0.03 * s, -0.03 * s, 0.11 * s, -0.03 * s);
  m.pop();
}
/** A round cage of cane with a dome, R wide and h high; it hangs when `rope` metres of string are over it. */
export function domed(m: MB, x: number, y: number, z: number, R: number, h: number, r: Rnd, rope = 0) {
  const c = pick(r, CANE),
    n = 9,
    P = [
      [1, 0],
      [1.04, 0.5],
      [0.82, 0.8],
      [0.38, 0.97],
    ];
  m.mat(L.PLAIN, c).lathe(x, y, z, [0, 0, R, 0.005, R * 1.03, 0.035, R * 0.97, 0.036, 0, 0.02], 9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2,
      [s, k] = [Math.sin(a), Math.cos(a)],
      [u, v] = [k * 0.007, -s * 0.007];
    for (let j = 0; j < 3; j++) {
      const [p, q] = [P[j], P[j + 1]],
        A = [x + s * R * p[0], y + h * p[1], z + k * R * p[0]],
        B = [x + s * R * q[0], y + h * q[1], z + k * R * q[0]];
      m.tq(A[0] - u, A[1], A[2] - v, A[0] + u, A[1], A[2] + v, B[0] + u, B[1], B[2] + v, B[0] - u, B[1], B[2] - v);
      m.tq(A[0] + u, A[1], A[2] + v, A[0] - u, A[1], A[2] - v, B[0] - u, B[1], B[2] - v, B[0] + u, B[1], B[2] + v);
    }
  }
  for (const [k, t] of [
    [1.03, 0.25],
    [1.05, 0.5],
    [0.83, 0.79],
  ])
    m.lathe(x, y + h * t, z, [R * k, 0, R * k, 0.014], 9);
  m.lathe(x, y + h * 0.96, z, [R * 0.4, 0, R * 0.3, 0.03, 0, 0.035], 6);
  if (rope) m.mat(L.PLAIN, [170, 160, 140]).rod(x, y + h, z, x, y + h + rope, z, 0.004, 3);
  for (let i = 0; i < 1 + r() * 2; i++) bird(m, x + (r() - 0.5) * R, y + 0.03 + r() * h * 0.4, z + (r() - 0.5) * R, R > 0.22 ? 0.9 : 0.42, pick(r, R > 0.22 ? DOVE : SONG), r);
}
/** A wire cage on a coloured tray. */
function wired(m: MB, x0: number, x1: number, y: number, z0: number, z1: number, h: number, r: Rnd) {
  const c = pick(r, WIRE);
  m.mat(L.PLAIN, pick(r, TRAY)).box(x0, y, z0, x1, y + 0.06, z1, 55);
  m.mat(L.METAL, c);
  for (let x = x0; x <= x1 + 0.001; x += (x1 - x0) / 9) m.bar(x, y + 0.06, y + h, z1, 0.005, Math.round(x * 20) & 1);
  for (const z of [(z0 + z1) / 2, z0]) for (const x of [x0, x1]) m.bar(x, y + 0.06, y + h, z, 0.006, 1);
  m.box(x0, y + h - 0.008, z0, x1, y + h, z1, 4 | 16);
  m.box(x0, y + h * 0.5, z1 - 0.004, x1, y + h * 0.5 + 0.006, z1 + 0.004, 16);
  m.mat(L.WOOD, [180, 150, 110]).rod(x0, y + h * 0.42, (z0 + z1) / 2, x1, y + h * 0.42, (z0 + z1) / 2, 0.006, 4);
  for (let i = 0; i < 2 + r() * 2; i++) bird(m, x0 + 0.06 + r() * (x1 - x0 - 0.12), y + h * 0.42, (z0 + z1) / 2, 0.42, pick(r, SONG), r);
}
/** A tall run of mesh with perches, full of pigeons. */
function run(m: MB, x0: number, x1: number, z0: number, z1: number, h: number, r: Rnd) {
  const c = pick(r, set(0x6a5a4a, 0x8fa8a8, 0xa84a34));
  m.mat(L.PLAIN, [96, 88, 78], 0.7).face(x0, 0, x1, h, z0 + 0.01);
  m.mat(L.WOOD, c);
  for (const x of [x0, x1 - 0.045]) for (const z of [z0, z1 - 0.045]) m.box(x, 0, z, x + 0.045, h, z + 0.045, 51);
  for (const y of [0.05, h * 0.5, h - 0.05]) m.box(x0, y, z1 - 0.045, x1, y + 0.045, z1, 4 | 8 | 16);
  m.box(x0, h, z0, x1, h + 0.03, z1, 63);
  m.mat(L.METAL, [150, 152, 148]);
  for (let x = x0 + 0.07; x < x1 - 0.04; x += 0.075) m.bar(x, 0.05, h, z1 - 0.01, 0.004, Math.round(x * 13) % 3);
  for (let y = 0.14; y < h; y += 0.11) m.face(x0, y, x1, y + 0.004, z1 - 0.008);
  const zm = (z0 + z1) / 2;
  for (const y of [0.08, h * 0.36, h * 0.55, h * 0.78]) {
    if (y > 0.1) m.mat(L.WOOD, [170, 140, 100]).rod(x0, y, zm, x1, y, zm, 0.014, 4);
    for (let x = x0 + 0.16; x < x1 - 0.1; x += 0.2 + r() * 0.3) bird(m, x, y, zm + (y < 0.1 ? (r() - 0.5) * 0.3 : 0), 1, pick(r, DOVE), r);
  }
}
/** Everything before one shop; `wide` if its step is deep. */
export function birdShop(m: MB, u: Unit, oh: number, r: Rnd, reach: number, y: (x: number) => number) {
  const w = u.w,
    k = u.biz!.look ?? 0,
    left = k % 2 > 0,
    d = Math.min(0.85, u.biz!.step - 0.1),
    was = m.cast;
  /* cages by the dozen: in the shadow pass they cost as much as the houses */ m.cast = 0;
  /* to one side a wall of cages, to the other a run of pigeons or sacks of seed; between them the way in */ const a = left ? 0.15 : w - 1.35,
    b = left ? w - 1.25 : 0.15;
  if (k % 3 !== 1) run(m, a, a + 1.2, d - 0.6, d, 1.75, r);
  else
    for (let y0 = 0, i = 0; i < 4; i++) {
      const h = 0.36 + r() * 0.08;
      for (let x = a; x < a + 1; x += 0.6) wired(m, x, x + 0.56, y0, d - 0.42, d - 0.02, h, r);
      y0 += h + 0.015;
    }
  if ((k >> 1) % 2) {
    openSack(m, b + 0.28, 0, d - 0.3, r, L.NUTS, [226, 190, 120], 0.45);
    openSack(m, b + 0.82, 0, d - 0.26, r, L.NUTS, [160, 130, 90], 0.45);
    sack(m, b + 0.5, 0, d - 0.72, r);
  } else for (let i = 0; i < 5; i++) domed(m, b + 0.25 + (i % 2) * 0.52, ((i / 2) | 0) * 0.5, d - 0.3 + (i % 2) * 0.05, 0.24, 0.48, r);
  /* and under the awning and the board they hang in two rows */ for (const z of reach > 1.3 ? [0.45, reach - 0.2] : [0.4])
    for (let x = 0.3; x < w - 0.2; x += 0.44 + r() * 0.16) {
      const h = 0.36 + r() * 0.1,
        t = (z < 0.5 ? oh : y(x)) - 0.06 - r() * 0.12;
      if (t - h > 1.85) domed(m, x, t - h, z, 0.15 + r() * 0.04, h, r, 0.12);
      else if (r() < 0.5) domed(m, x, t - 0.34, z, 0.14, 0.32, r, 0.1);
    }
  m.cast = was;
}
/** A cloth from wall to wall over the lane, with cages on its strings. o.a: half the way between the walls. */
export function across(m: MB, o: Misc, lod: number) {
  const r = (() => {
      let s = o.s * 9973;
      return () => ((s = (s * 16807 + 0.37) % 2147.483) / 2147.483) % 1;
    })(),
    W = o.b!,
    D = 1.5 + r() * 0.5,
    y = 3.7 + r() * 0.5,
    c = pick(r, CLOTHS),
    n = lod ? 1 : 5,
    tilt = (r() - 0.5) * 0.5,
    at = (i: number, j: number) => {
      const a = i / n,
        b = j / n;
      return [-W + 2 * W * a, y + tilt * (a - 0.5) - (lod ? 0.2 : 0.55 * Math.sin(Math.PI * a) * (0.6 + 0.4 * Math.sin(Math.PI * b))), -D + 2 * D * b] as const;
    };
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.cast = 2;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const A = at(i, j + 1),
        B = at(i + 1, j + 1),
        C = at(i + 1, j),
        E = at(i, j),
        dn = (p: readonly number[]) => [p[0], p[1] - 0.012, p[2]] as const;
      m.mat(L.CLOTH, c).tq(...A, ...B, ...C, ...E);
      m.mat(L.CLOTH, c, 0.72).tq(...dn(B), ...dn(A), ...dn(E), ...dn(C));
    }
  if (lod) return;
  m.cast = 0;
  for (const z of [-D, D]) {
    m.mat(L.PLAIN, [190, 180, 156]).rod(-W, y - tilt / 2, z, W, y + tilt / 2, z, 0.006, 3);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) domed(m, s * (W - 0.55 - i * 0.55), 2.5 + r() * 0.3, z, 0.17, 0.42, r, 0.55);
  }
}
