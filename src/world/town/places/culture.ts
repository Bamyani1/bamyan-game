/** Bamyan Cultural Centre, after the published plans and photos (M2R Arquitectos): pale long brick, dug into the edge of the plateau, pointed arches that look to the cliff.
 *  Frame: x along the front, z outward from the edge on the plateau (z = 0) down to the valley side (z = -S). */
import { L, noise3, rng, type MB, type RGB } from '../mb';
import type { Misc, Site as S0, Town } from './types';
import { THINGS, gnd, keep, pointed, type Fr } from './kit';
import type { Put } from './civ';
export const S = 67.4;
/** Coursed pale brick. */
const WALL = L.BRICKMUD,
  B: RGB = [255, 252, 244],
  B2: RGB = [240, 234, 224],
  INN: RGB = [255, 252, 246],
  HT = 7.8;
/** width of the paved strip on the plateau side */ const APR = 2.8,
  /** its height over the landing, so the ground stays under it */ UP = 0.12;
/** plan distance from the valley side to local z */ const v = (a: number) => a - S,
  E2 = Math.PI / 2;
/** The hall was a nearly finished building site until 2022, so tools and material stand in it. */
const GAL: Put[] = [
  ['scaff', 2.4, v(6), E2],
  ['brickpile', 10.6, v(4), E2],
  ['brickpile', 10.6, v(7), E2],
  ['cement', 10.5, v(10.5), E2],
  ['timber2', 1.7, v(13), E2],
  ['bags', 10.8, v(17.4), 0],
  ['scaff', 14, v(21), 0],
  ['brickpile', 20, v(26.2), 0],
  ['brickpile', 22.2, v(26.2), 0],
  ['cement', 11, v(26), 0],
  ['timber2', 26, v(20.7), 0],
  ['benchout', 3, v(26.2), Math.PI],
  ['cement', 2.2, v(21.4), E2],
];
/** Height of the way up to the plateau. */
const riseOf = (T: Town, s: { f: S0['f']; y: number }) => Math.max(0, Math.min(7.4, T.height(...pos(s.f, 45, 1.6)) - s.y + 0.03));
const pos = (f: { x: number; z: number; ax: number; az: number }, x: number, z: number): [number, number] => [
  f.x + f.ax * x - f.az * z,
  f.z + f.az * x + f.ax * z,
];
const steps = (H: number) => Math.max(0, Math.ceil(H / 0.165));
export function solidCulture(T: Town, s: S0): number {
  const f = s.f;
  let y = -1e9;
  for (let i = 0; i <= 12; i++)
    for (let k = 0; k <= 12; k++) {
      const x = 1 + (i * (S - 2)) / 12,
        a = 1 + (k * 32) / 12;
      if (x > 48 && a < 19.5) continue;
      y = Math.max(y, T.height(...pos(f, x, v(a))));
    }
  y += 0.12;
  const H = riseOf(T, { f, y }),
    b = (x0: number, a0: number, x1: number, a1: number, y0: number, y1: number) => T.fbox(f, x0, y + y0, v(a0), x1, y + y1, v(a1)),
    floor = (x0: number, a0: number, x1: number, a1: number, h: number) => {
      const [cx, cz] = pos(f, (x0 + x1) / 2, v((a0 + a1) / 2));
      T.floor(cx, cz, f.ax, f.az, (x1 - x0) / 2, (a1 - a0) / 2, y + h);
    },
    base = -11;
  b(0, 0, 48, 33, base, 0);
  b(48, 19, S, 27.2, base, 0);
  floor(0.4, 0.4, 48, 33, 0);
  floor(48, 19, S, 27.2, 0);
  // cultural building with its hall and gallery
  b(12.3, 0, 33, 19.6, 0, HT);
  b(0, 0, 0.8, 33, 0, HT);
  b(0.8, 0, 12.3, 0.8, 0, HT);
  b(0.8, 19, 4.6, 19.8, 0, HT);
  b(8, 19, 12.4, 19.8, 0, HT);
  b(4.6, 19, 8, 19.8, 3, HT);
  b(0, 27, 33, 33, 0, HT);
  b(0.8, 0.8, 12.3, 19, 5.4, HT);
  b(0.8, 19.8, 32.2, 27, 7, HT);
  b(32.2, 19.6, 33, 20.7, 0, HT);
  b(32.2, 26.1, 33, 27, 0, HT);
  // study wing, offices, roof of the store between them
  b(48, 27.2, S, S, base, HT);
  b(0, 53, 41.7, S, base, HT);
  b(0, 33, 25.7, 53, base, HT - 1.2);
  // steps up to the plateau, landing between the two wings
  const n = steps(H),
    run = n ? Math.min(0.5, 17.4 / n) : 0,
    a0 = 33;
  b(25.7, 33, 48, S, base, 0);
  if (!n) floor(25.7, 33, 48, S, 0);
  else {
    for (let i = 0; i < n; i++) {
      const h = (H * (i + 1)) / n,
        p = a0 + i * run,
        e = i === n - 1 ? S : p + run;
      b(25.7, p, 48, i === n - 1 ? S : S, h - H / n, h);
      floor(25.7, p, 48, e, h);
    }
  }
  // paved strip along the whole edge: it closes the gap between the dug pit and the plateau; low walls at its ends
  T.fbox(f, 0, y + base, -0.1, S, y + H + UP, APR);
  {
    const [cx, cz] = pos(f, S / 2, APR / 2);
    T.floor(cx, cz, f.ax, f.az, S / 2, APR / 2, y + H + UP);
  }
  for (const x of [0, S - 0.4]) T.fbox(f, x, y + H, 0, x + 0.4, y + H + 1.1, APR + 0.3);
  // low walls round the terrace
  b(33, 0, 48, 0.5, 0, 1);
  b(47.5, 0.5, 48, 19, 0, 1);
  b(48, 19, S, 19.5, 0, 1);
  b(S - 0.5, 19, S, 27.2, 0, Math.max(1, T.height(...pos(f, S + 1.5, v(23))) - y + 0.9));
  for (const [k, x, z, t = 0] of GAL) {
    const q = THINGS[k].s;
    if (!q) continue;
    const [cx, cz] = pos(f, x, z);
    T.box(cx, y + q[1] / 2, cz, q[0], q[1] / 2, q[2], Math.atan2(-f.az, f.ax) + t);
  }
  for (const [x, a] of [
    [6, 6],
    [6, 14],
    [6, 23.4],
    [14, 23.4],
    [22, 23.4],
    [29, 23.4],
  ]) {
    const [cx, cz] = pos(f, x, v(a));
    T.out.lamps.push(cx, y + 3, cz);
    T.out.rooms.push(cx, y + 3, cz);
  }
  for (const [x, a] of [
    [36, 23.4],
    [57, 25.6],
    [44, 40],
  ]) {
    const [cx, cz] = pos(f, x, v(a));
    T.out.lamps.push(cx, y + 3 + (a > 30 ? H : 0), cz);
  }
  T.anchor('culture_hall', ...pos(f, 20, v(23.4)), 0, y);
  return y;
}
/** Wall in the plane z = 0 with pointed arches cut out: [left, right, height]. */
function archWall(m: MB, l: number, y0: number, y1: number, A: [number, number, number][], dp: number, k = 1, n = 9) {
  m.mat(WALL, B, k);
  let x = 0;
  for (const [a, b, h] of A) {
    m.tq(x, y0, 0, a, y0, 0, a, y1, 0, x, y1, 0, x, y0);
    const P = pointed(a, b, h, n);
    if (y0 < 0) m.tq(a, y0, 0, b, y0, 0, b, 0, 0, a, 0, 0, a, y0);
    for (let i = 0; i < P.length - 1; i++) {
      const [p, q] = P[i],
        [r, s] = P[i + 1];
      m.tq(p, q, 0, r, s, 0, r, y1, 0, p, y1, 0, p, q);
    }
    if (dp) {
      m.mat(WALL, B2, k * 0.92);
      for (let i = 0; i < P.length - 1; i++) {
        const [p, q] = P[i],
          [r, s] = P[i + 1];
        m.tq(p, q, -dp, r, s, -dp, r, s, 0, p, q, 0);
      }
      m.mat(WALL, B, k);
    }
    x = b;
  }
  m.tq(x, y0, 0, l, y0, 0, l, y1, 0, x, y1, 0, x, y0);
}
/** Steel glazing in an arch; glass is only drawn where nobody can go in. */
function glaze(m: MB, a: number, b: number, h: number, z: number, glass: boolean, lod: number) {
  const P = pointed(a, b, h, 9),
    C: RGB = [44, 48, 50];
  if (glass) {
    m.mat(L.WINALU, [90, 104, 110]);
    for (let i = 0; i < P.length - 1; i++) {
      const [p, q] = P[i],
        [r, s] = P[i + 1];
      if (Math.abs(p - r) > 1e-3) m.quad(p, 0, z, r, 0, z, r, s, z, p, q, z, p / 3, 0.02, r / 3, Math.max(q, s) / 6);
    }
  }
  if (lod) return;
  m.mat(L.PLAIN, C);
  const top = (x: number) => {
    for (let i = 0; i < P.length - 1; i++)
      if (x >= P[i][0] && x <= P[i + 1][0]) {
        const t = (x - P[i][0]) / (P[i + 1][0] - P[i][0] || 1);
        return P[i][1] + (P[i + 1][1] - P[i][1]) * t;
      }
    return 0;
  };
  const w = b - a,
    c = (a + b) / 2;
  for (const q of [0.3, 0.5, 0.7]) {
    const x = a + w * q;
    m.box(x - 0.035, q === 0.5 ? 2.6 : 0, z, x + 0.035, top(x), z + 0.09);
  }
  for (const y of [2.6, 4.1]) {
    let l = 0,
      r = 0;
    for (let i = 0; i < P.length - 1; i++) {
      if (P[i][1] <= y && P[i + 1][1] > y) l = P[i][0] + ((P[i + 1][0] - P[i][0]) * (y - P[i][1])) / (P[i + 1][1] - P[i][1]);
      if (P[i][1] > y && P[i + 1][1] <= y) r = P[i][0] + ((P[i + 1][0] - P[i][0]) * (y - P[i][1])) / (P[i + 1][1] - P[i][1]);
    }
    if (r > l) m.box(l, y - 0.035, z, r, y + 0.035, z + 0.09);
  }
  for (let i = 0; i < P.length - 1; i++) m.rod(P[i][0], P[i][1], z + 0.04, P[i + 1][0], P[i + 1][1], z + 0.04, 0.05, 4);
  void c;
}
/** Long low window with dark frames. */
const low = (m: MB, x0: number, x1: number, y0: number, y1: number) => {
  m.mat(L.PLAIN, [40, 44, 46]).box(x0, y0, -0.02, x1, y1, 0.02, 16);
  const n = Math.max(1, Math.round((x1 - x0) / 1.5));
  for (let i = 0; i < n; i++)
    m.mat(L.WINALU, [96, 108, 112]).face(
      x0 + ((x1 - x0) * i) / n + 0.05,
      y0 + 0.05,
      x0 + ((x1 - x0) * (i + 1)) / n - 0.05,
      y1 - 0.05,
      0.03,
      0.05,
      0.02,
      0.45,
      0.6,
    );
};
/** Brick screen: rows of small square holes. */
const screen = (m: MB, x0: number, x1: number, y0: number, n: number) => {
  m.mat(L.PLAIN, [62, 56, 50]);
  for (let y = 0; y < n; y++) for (let x = x0; x < x1; x += 0.36) m.face(x, y0 + y * 0.32, x + 0.19, y0 + y * 0.32 + 0.19, 0.012);
};
/** Inner side of the hall's vault: walls up to 2.7 m, then two curved halves that leave a slot of light. */
function vault(m: MB, x0: number, x1: number, a0: number, a1: number, lod: number) {
  const c = (a0 + a1) / 2,
    h = (a1 - a0) / 2,
    n = lod ? 3 : 8,
    N = lod ? 1 : 6,
    slot = 0.42;
  const P: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 1.5708;
    P.push([slot + (h - slot) * Math.cos(t) ** 0.8, 2.7 + 4.3 * Math.sin(t) ** 0.95]);
  }
  for (const s of [-1, 1])
    for (let j = 0; j < N; j++) {
      const p = x0 + ((x1 - x0) * j) / N,
        q = x0 + ((x1 - x0) * (j + 1)) / N;
      for (let i = 0; i < n; i++) {
        const [o0, y0] = P[i],
          [o1, y1] = P[i + 1],
          z0 = v(c + s * o0),
          z1 = v(c + s * o1);
        m.mat(WALL, INN, 0.8 + (i / n) * 0.16);
        s < 0 ? m.tq(p, y0, z0, q, y0, z0, q, y1, z1, p, y1, z1, p, i) : m.tq(q, y0, z0, p, y0, z0, p, y1, z1, q, y1, z1, p, i);
      }
    }
  for (const s of [-1, 1]) {
    const z = v(c + s * slot);
    m.mat(L.PLASTER, [236, 230, 218]);
    s < 0 ? m.tq(x0, 7, z, x1, 7, z, x1, HT + 0.3, z, x0, HT + 0.3, z) : m.tq(x1, 7, z, x0, 7, z, x0, HT + 0.3, z, x1, HT + 0.3, z);
  }
  return P;
}
export function drawCulture(m: MB, o: Misc, T: Town, lod: number) {
  const part = o.c ?? 0,
    f = keep(m) as Fr,
    back = (x0: number, a: number) => {
      m.f = [...f] as Fr;
      m.move(x0, 0, v(a)).ry(Math.PI);
    },
    front = (x0: number, a: number) => {
      m.f = [...f] as Fr;
      m.move(x0, 0, v(a));
    },
    right = (x: number, a: number) => {
      m.f = [...f] as Fr;
      m.move(x, 0, v(a)).ry(Math.PI / 2);
    },
    left = (x: number, a: number) => {
      m.f = [...f] as Fr;
      m.move(x, 0, v(a)).ry(-Math.PI / 2);
    },
    home = () => {
      m.f = [...f] as Fr;
    };
  const H = riseOf(T, { f: { x: f[0], z: f[2], ax: f[3], az: f[5], w: S }, y: o.y }),
    base = -9;
  m.seed = 90;
  const top = (x0: number, a0: number, x1: number, a1: number, y = HT) => {
    home();
    m.mat(L.ROOF, [238, 226, 206]).tq(x0, y, v(a1), x1, y, v(a1), x1, y, v(a0), x0, y, v(a0));
    m.mat(WALL, B);
    for (const [p, q, r, s] of [
      [x0, a0, x1, a0 + 0.4],
      [x0, a1 - 0.4, x1, a1],
      [x0, a0, x0 + 0.4, a1],
      [x1 - 0.4, a0, x1, a1],
    ])
      m.box(p, y - 0.02, v(q), r, y + 0.3, v(s));
  };
  const wall = (l: number, y1 = HT + 0.3, y0 = base) => {
    m.mat(WALL, B).tq(0, y0, 0, l, y0, 0, l, y1, 0, 0, y1, 0, 0, y0);
  };
  if (part === 0) {
    // cultural building
    back(33, 0);
    archWall(
      m,
      33,
      base,
      HT + 0.3,
      [
        [21.6, 26.4, 5],
        [27.1, 31.8, 5],
      ],
      0.8,
    );
    if (lod < 2) {
      glaze(m, 21.6, 26.4, 5, -0.5, lod > 0, lod);
      glaze(m, 27.1, 31.8, 5, -0.5, lod > 0, lod);
      low(m, 1.2, 7.4, 1, 2.7);
    }
    right(33, 33);
    archWall(m, 33, base, HT + 0.3, [[6.9, 12.3, 5.6]], 0.8);
    if (lod < 2) {
      glaze(m, 6.9, 12.3, 5.6, -0.5, lod > 0, lod);
      low(m, 21, 29, 0.6, 2.5);
    }
    left(0, 0);
    wall(33);
    front(0, 33);
    m.move(25.7, 0, 0);
    wall(7.3);
    home();
    {
      const t = (x0: number, a0: number, x1: number, a1: number) =>
        m.mat(L.ROOF, [238, 226, 206]).tq(x0, HT, v(a1), x1, HT, v(a1), x1, HT, v(a0), x0, HT, v(a0));
      t(0, 0, 33, 22.98);
      t(0, 23.82, 33, 33);
      t(0, 22.98, 0.8, 23.82);
      t(31.6, 22.98, 33, 23.82);
      m.mat(WALL, B);
      for (const [p, q, r, s] of [
        [0, 0, 33, 0.4],
        [0, 32.6, 33, 33],
        [0, 0, 0.4, 33],
        [32.6, 0, 33, 33],
        [0.8, 22.6, 31.6, 22.98],
        [0.8, 23.82, 31.6, 24.2],
      ])
        m.box(p, HT - 0.02, v(q), r, HT + 0.3, v(s));
    }
    if (lod < 1) {
      // hall and gallery
      home();
      m.cast = 2;
      m.glow = 150;
      vault(m, 0.8, 32.2, 19.9, 26.9, lod);
      const fl = (x0: number, a0: number, x1: number, a1: number) =>
        m.mat(L.CONCRETE, [255, 244, 224], 0.95).tq(x0, 0.012, v(a1), x1, 0.012, v(a1), x1, 0.012, v(a0), x0, 0.012, v(a0));
      fl(0.8, 19, 33, 27);
      fl(0.8, 0, 12.3, 19);
      const w = (l: number, h: number, op: [number, number, number] | null, k: number) => {
        m.mat(WALL, INN, k);
        if (!op) {
          m.tq(0, 0, 0, l, 0, 0, l, h, 0, 0, h, 0);
          return;
        }
        m.tq(0, 0, 0, op[0], 0, 0, op[0], h, 0, 0, h, 0);
        m.tq(op[1], 0, 0, l, 0, 0, l, h, 0, op[1], h, 0, op[1]);
        m.tq(op[0], op[2], 0, op[1], op[2], 0, op[1], h, 0, op[0], h, 0, op[0], op[2]);
      };
      front(0.8, 19.9);
      w(31.4, 2.72, [3.8, 7.2, 3], 0.8);
      m.mat(WALL, INN, 0.8).tq(3.8, 2.72, 0, 7.2, 2.72, 0, 7.2, 3, 0, 3.8, 3, 0);
      back(32.2, 26.9);
      w(31.4, 2.72, null, 0.84);
      right(0.8, 26.9);
      {
        const P: [number, number][] = [
          [0, 0],
          [0, 2.7],
        ];
        m.mat(WALL, INN, 0.86);
        for (let i = 0; i <= 8; i++) {
          const t = (i / 8) * 1.5708;
          P.push([3.5 - (0.42 + 3.08 * Math.cos(t) ** 0.8), 2.7 + 4.3 * Math.sin(t) ** 0.95]);
        }
        for (let i = 1; i < P.length - 1; i++) {
          const [p, q] = P[i],
            [r, s] = P[i + 1];
          m.tq(p, 0, 0, r, 0, 0, r, s, 0, p, q, 0, p);
          m.tq(7 - r, 0, 0, 7 - p, 0, 0, 7 - p, q, 0, 7 - r, s, 0, 7 - r);
        }
        m.tq(3.08, 0, 0, 3.92, 0, 0, 3.92, 7, 0, 3.08, 7, 0, 3.08);
      }
      left(32.2, 19.9);
      archWall(m, 7, 0, 7, [[0.8, 6.2, 5.6]], 0, 0.8);
      // gallery: two arches to the niches
      front(0.8, 0.8);
      archWall(
        m,
        11.5,
        0,
        5.4,
        [
          [0.4, 5.1, 5],
          [5.8, 10.6, 5],
        ],
        0,
        0.72,
      );
      right(0.8, 19);
      w(18.2, 5.4, null, 0.84);
      left(11.8, 0.8);
      w(18.2, 5.4, null, 0.8);
      back(12.3, 19);
      w(11.5, 5.4, [4.3, 7.7, 3], 0.86);
      home();
      m.mat(L.PLASTER, [240, 236, 226], 0.8).tq(0.8, 5.4, v(0.8), 12.3, 5.4, v(0.8), 12.3, 5.4, v(19), 0.8, 5.4, v(19));
      m.mat(WALL, B2, 0.8);
      for (const [p, q, y0, y1] of [
        [4.58, 4.62, 0, 3],
        [7.98, 8.02, 0, 3],
        [4.6, 8, 2.98, 3.02],
      ])
        m.box(p, y0, v(19), q, y1, v(19.9));
      m.cast = 0;
      for (const [k, x, z, t = 0, a = 0] of GAL) {
        m.push().move(x, 0, z).ry(t);
        m.glow = 130;
        m.cast = 0;
        THINGS[k].draw(m, rng((x * 0.317 + a * 0.2 + z * -0.013) % 1), 0, a, T, o);
        m.pop();
      }
      m.glow = 210;
      m.mat(L.PLAIN, [246, 240, 226]);
      for (const x of [3, 6.3, 9.6]) for (const a of [5, 11, 16]) m.box(x - 0.5, 5.32, v(a) - 0.05, x + 0.5, 5.36, v(a) + 0.05);
      m.glow = 0;
      m.cast = 2;
    }
  } else if (part === 1) {
    // study wing
    back(S, 27.2);
    archWall(m, S - 48, base, HT + 0.3, [[7.6, 13.4, 5.8]], 1.5);
    if (lod < 2) {
      glaze(m, 7.6, 13.4, 5.8, -1.45, true, lod);
      low(m, 1.6, 6.2, 0.1, 1.9);
    }
    left(48, 27.2);
    wall(S - 27.2);
    right(S, S);
    wall(S - 27.2);
    front(48, S);
    wall(S - 48);
    if (lod < 2) {
      low(m, 3, 8, 2, 3.4);
      low(m, 11, 16, 2, 3.4);
    }
    top(48, 27.2, S, S);
    if (!lod) {
      left(48, 27.2);
      for (let i = 0; i < 7; i++) {
        const x = 6.5 + i * 2.6;
        screen(m, x, x + 2.5, Math.max(0.6, ((x - 5.8) / 17.4) * H + 0.9), 5);
      }
    }
  } else if (part === 2) {
    // offices, roof garden, steps
    back(41.7, 53);
    wall(41.7);
    if (lod < 2) low(m, 2, 13, H + 0.7, Math.min(HT - 0.9, H + 2.6));
    right(41.7, S);
    wall(S - 53);
    left(0, 33);
    wall(S - 33);
    front(0, S);
    wall(41.7);
    if (lod < 2) low(m, 24, 34, HT - 2, HT - 0.7);
    top(0, 53, 41.7, S);
    right(25.7, 53);
    wall(20, HT - 0.7);
    top(0, 33, 25.7, 53, HT - 1.2);
    home();
    const n = steps(H),
      run = n ? Math.min(0.5, 17.4 / n) : 0;
    if (lod || !n) {
      m.mat(L.CONCRETE, [255, 244, 224]);
      const e = 33 + n * run;
      m.tq(25.7, H, v(e), 48, H, v(e), 48, 0, v(33), 25.7, 0, v(33));
      m.tq(25.7, H, 0, 48, H, 0, 48, H, v(e), 25.7, H, v(e));
    } else
      for (let i = 0; i < n; i++) {
        const h = (H * (i + 1)) / n,
          p = 33 + i * run,
          e = i === n - 1 ? S : p + run;
        m.mat(L.CONCRETE, [255, 244, 224]).tq(25.7, h, v(e), 48, h, v(e), 48, h, v(p), 25.7, h, v(p), i);
        m.mat(L.CONCRETE, [220, 208, 190]).tq(48, h - H / n, v(p), 25.7, h - H / n, v(p), 25.7, h, v(p), 48, h, v(p));
      }
    {
      const N = lod ? 6 : 24;
      for (let i = 0; i < N; i++) {
        const p = (S * i) / N,
          q = (S * (i + 1)) / N;
        m.mat(L.CONCRETE, [240, 230, 212], 0.94 + (i % 3) * 0.03).tq(p, H + UP, APR, q, H + UP, APR, q, H + UP, 0, p, H + UP, 0, i);
      }
      m.mat(L.CONCRETE, [220, 208, 190]).box(0, H - 1.4, APR - 0.3, S, H + UP - 0.004, APR, 1 | 2 | 16);
      m.tq(S, H - 0.1, -0.005, 0, H - 0.1, -0.005, 0, H + UP, -0.005, S, H + UP, -0.005);
      m.mat(WALL, B);
      for (const x of [0, S - 0.4]) m.box(x, base, -0.02, x + 0.4, H + 1.1, APR + 0.3);
    }
  } else {
    // terrace with its low walls
    home();
    const N = lod ? 2 : 6;
    m.mat(L.CONCRETE, [255, 244, 224]);
    for (let i = 0; i < N; i++) {
      const a = 0.5 + (32.5 * i) / N,
        e = 0.5 + (32.5 * (i + 1)) / N;
      m.tq(33, 0, v(e), 48, 0, v(e), 48, 0, v(a), 33, 0, v(a), i);
    }
    m.tq(48, 0, v(27.2), S, 0, v(27.2), S, 0, v(19), 48, 0, v(19));
    m.mat(WALL, B);
    const lw = (x0: number, a0: number, x1: number, a1: number, h = 1) => m.box(x0, base, v(a0), x1, h, v(a1));
    lw(33, 0, 48, 0.5);
    lw(47.5, 0.5, 48, 19);
    lw(48, 19, S, 19.5);
    lw(S - 0.5, 19, S, 27.2, Math.max(1, gnd(f, T, S + 1.5, v(23)) + 0.9));
    if (!lod) {
      m.mat(WALL, [240, 232, 218]);
      m.box(40, 0, v(27.4), 47.4, 0.45, v(28.2));
      m.mat(L.PLAIN, [92, 86, 78]);
      m.box(33.4, 0.002, v(12), 47.4, 0.014, v(12.12), 4);
      for (let i = 0; i < 9; i++) m.mat(L.EMIT, [255, 220, 170]).box(34 + i * 1.5, 0.35, v(0.5), 34.5 + i * 1.5, 0.42, v(0.515), 16);
      void noise3;
    }
  }
  home();
}
