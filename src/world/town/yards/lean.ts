/** What people lean on or stack against a wall beside a lane: poles, brushwood, bricks, an old door. Nothing stands out more than 60 cm, so nothing needs a collider. */
import { L, mound, pick, tyre, type MB, type RGB, type Rnd } from '../mb';

/** Local frame: x along the wall, z away from it. wall(x, y) is how far its face stands out at that height, g the ground, top the highest point to lean on. */
export function lean(m: MB, r: Rnd, x: number, wall: (x: number, y: number) => number, g: (x: number, z: number) => number, top: number) {
  const k = r(),
    y0 = g(x, 0.3),
    h = top - y0,
    cast = m.cast;
  m.cast = 1;
  if (k < 0.3) {
    // poplar poles for the next roof
    const n = 3 + ((r() * 5) | 0),
      up = Math.min(h - 0.1, 1.5 + r() * 1.3);
    for (let i = 0; i < n; i++) {
      const a = x + i * 0.11 + (r() - 0.5) * 0.08,
        b = a + (r() - 0.3) * 0.5,
        q = up - r() * 0.3,
        z = 0.38 + r() * 0.16;
      m.mat(L.WOOD, [214, 198, 172], 0.75 + r() * 0.25).rod(a, g(a, z) - 0.03, z, b, y0 + q, wall(b, y0 + q) + 0.05, 0.045 + r() * 0.015, 6, 0.032, true);
    }
  } else if (k < 0.52) {
    // brushwood for the oven
    const w = 0.55 + r() * 0.5;
    m.mat(L.BRUSH, [206, 186, 154], 0.9);
    mound(m, x, y0 - 0.06, wall(x, y0 + 0.2) + 0.2, w, 0.34, Math.min(h * 0.7, 0.5 + r() * 0.35), 1.7, 0.9, r() * 90, 13, 5);
    for (let i = 0; i < 22; i++) {
      const a = x + (r() - 0.5) * w * 1.7,
        z = wall(x, y0) + 0.12 + r() * 0.26,
        y = g(a, z) + r() * 0.4;
      m.mat(L.WOOD, [178, 156, 128], 0.7 + r() * 0.3).rod(a, y, z, a + (r() - 0.5) * 0.7, y + 0.12 + r() * 0.35, z + (r() - 0.4) * 0.2, 0.011, 3, 0.004);
    }
  } else if (k < 0.72) {
    // sun-dried or burnt bricks, the top rows started on
    const mud = r() < 0.6,
      tint: RGB = mud ? [236, 220, 194] : [255, 238, 226],
      n = 3 + ((r() * 2.6) | 0),
      rows = 4 + ((r() * 4) | 0),
      z = wall(x, y0 + 0.2) + 0.2,
      y = Math.min(g(x, z), g(x + n * 0.27, z));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        if (j === rows - 1 && r() < 0.5) continue;
        m.mat(mud ? L.MUD : L.BRICK, tint, 0.78 + r() * 0.22)
          .push()
          .move(x + i * 0.27 + (j % 2) * 0.05, y - 0.05 + j * 0.115, z + (r() - 0.5) * 0.03)
          .ry((r() - 0.5) * 0.12)
          .box(-0.125, 0, -0.125, 0.125, 0.105, 0.125, 63);
        m.pop();
      }
  } else if (k < 0.84 && h > 1.6) {
    // a door or shutter nobody has hung yet
    const w = 0.75 + r() * 0.2,
      q = Math.min(h - 0.1, 1.85),
      z1 = wall(x + w / 2, y0 + q) + 0.05,
      z0 = z1 + 0.32;
    m.push()
      .move(x, g(x + w / 2, z0) - 0.02, z0)
      .rx(-Math.atan2(z0 - z1, q))
      .mat(
        L.PLANKS,
        pick(r, [
          [206, 186, 156],
          [120, 150, 142],
          [122, 138, 160],
          [176, 132, 104],
        ] as RGB[]),
        0.85,
      )
      .box(0, 0, -0.025, w, q, 0.025, 63);
    for (const y of [0.15, q * 0.52, q - 0.25]) m.box(0.03, y, 0.025, w - 0.03, y + 0.11, 0.05, 29);
    m.pop();
  } else if (k < 0.93) {
    const n = 1 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) tyre(m, x, y0 + 0.02 + i * 0.17, wall(x, y0 + 0.2) + 0.33, 0.29, true);
  } else {
    // field stones brought for a foundation
    for (let i = 0; i < 16; i++) {
      const a = 0.08 + r() * 0.1,
        X = x + (r() - 0.5) * 1.1,
        Z = wall(x, y0) + 0.12 + r() * 0.35;
      m.mat(L.STONE, r() < 0.5 ? [220, 204, 180] : [186, 172, 154], 0.85).heap(
        X,
        g(X, Z) - a * 0.3 + (i > 10 ? a : 0),
        Z,
        a * (1 + r() * 0.5),
        a,
        a * (1.1 + r() * 0.5),
        6,
      );
    }
  }
  m.cast = cast;
}

/** Eastern digits as strokes in a box one high. */
const DIGIT: number[][][] = [
  [[0.2, 0.45, 0.32, 0.56, 0.42, 0.44, 0.3, 0.34, 0.2, 0.45]],
  [[0.22, 1, 0.34, 0.72, 0.36, 0]],
  [
    [0.12, 1, 0.24, 0.7, 0.26, 0],
    [0.14, 0.95, 0.22, 0.72, 0.42, 0.74, 0.48, 0.98],
  ],
  [
    [0.08, 1, 0.2, 0.7, 0.22, 0],
    [0.12, 0.92, 0.18, 0.72, 0.3, 0.74, 0.34, 0.95, 0.36, 0.74, 0.5, 0.74, 0.54, 0.98],
  ],
  [
    [0.14, 1, 0.22, 0.7, 0.24, 0],
    [0.5, 0.98, 0.3, 0.9, 0.24, 0.66, 0.5, 0.58],
  ],
  [[0.32, 1, 0.08, 0.4, 0.1, 0.06, 0.32, 0.22, 0.54, 0.06, 0.56, 0.4, 0.32, 1]],
  [
    [0.5, 0.95, 0.28, 1, 0.2, 0.72, 0.5, 0.66],
    [0.5, 0.68, 0.12, 0],
  ],
  [[0.06, 1, 0.3, 0, 0.54, 1]],
  [[0.06, 0, 0.3, 1, 0.54, 0]],
  [[0.48, 0.66, 0.22, 0.62, 0.2, 0.9, 0.42, 0.98, 0.46, 0.66, 0.42, 0]],
];
/** House number of the land survey, brushed on by hand in thin red or blue paint. face(x, y) is how far the wall stands out. */
export function painted(m: MB, r: Rnd, x: number, y: number, face: (x: number, y: number) => number) {
  const n = 2 + ((r() * 2) | 0),
    h = 0.2 + r() * 0.12,
    tint: RGB = r() < 0.6 ? [150, 58, 46] : r() < 0.6 ? [62, 86, 128] : [70, 64, 58],
    cast = m.cast;
  m.cast = 0;
  m.mat(L.PLAIN, tint, 0.9 + r() * 0.2);
  for (let i = 0; i < n; i++)
    for (const s of DIGIT[(i ? r() * 10 : 1 + r() * 9) | 0])
      for (let k = 0; k + 3 < s.length; k += 2) {
        const X = x + i * h * 0.72,
          ax = X + s[k] * h,
          ay = y + s[k + 1] * h,
          bx = X + s[k + 2] * h,
          by = y + s[k + 3] * h,
          l = Math.hypot(bx - ax, by - ay) || 1,
          w = 0.014 + r() * 0.005,
          nx = (-(by - ay) / l) * w,
          ny = ((bx - ax) / l) * w,
          ex = ((bx - ax) / l) * w * 0.7,
          ey = ((by - ay) / l) * w * 0.7,
          p = (u: number, v: number) => face(u, v) + 0.014;
        const q: [number, number][] = [
          [ax - ex - nx, ay - ey - ny],
          [bx + ex - nx, by + ey - ny],
          [bx + ex + nx, by + ey + ny],
          [ax - ex + nx, ay - ey + ny],
        ];
        m.tq(q[0][0], q[0][1], p(...q[0]), q[1][0], q[1][1], p(...q[1]), q[2][0], q[2][1], p(...q[2]), q[3][0], q[3][1], p(...q[3]));
      }
  m.cast = cast;
}
