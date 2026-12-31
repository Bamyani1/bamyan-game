/** The mosque of Shah-do Shamshira as it stands since its repair of 2021. u runs along it from the prayer wall to the porch, v across towards the river, y up from its floor.
 *  Heights come from the camera places of three photos of 2010 to 2013, worked out together on the ground plan (errors about 0.5 m); the looks from one of 2023. */
import { DOME, FLAGS, GLASS, LATTICE, Mesh, METAL, PLAIN, PLASTER, STONE, TRIM, type Face, type Hole, type Paint, type V } from './mesh';
/** half its length and width without the porch */
export const L = 9.25,
  D = 8.75;
/** the porch: from, to, half its width */ export const PORCH = { u0: 15.6, u1: 20, v: 3.75, floor: 1.95 };
/** the landing before its door and the stair down from it to the street side (a guess: no photo shows it whole) */ export const STAIR = {
  u0: 20.2,
  u1: 21.6,
  v: 3.95,
  n: 15,
  high: 0.18,
  deep: 0.3,
};
/** middle of the dome along u */ export const DOMED = -0.76;
/** the paved ground by the river */ export const YARD = { u0: -10.6, u1: 22.4, v0: -5.2, v1: 10.6, foot: -4.6 };
/** two steps up to it from the square, each so high and so deep */ export const STEPS = { u0: 14.4, u1: 19.4, n: 2, high: 0.17, deep: 0.34 };
const OCHRE = 0xc4ad80,
  DEEP = 0xb3996b,
  WHITE = 0xd0c8b7,
  BLUE = 0x4b7489,
  CAP = 0x47809c,
  IRON = 0x2c3136,
  WOOD = 0x6b4630;
const wall: Paint = { c: OCHRE, k: PLASTER },
  deep: Paint = { c: DEEP, k: PLASTER },
  trim: Paint = { c: WHITE, k: TRIM },
  net: Paint = { c: OCHRE, k: LATTICE },
  roof: Paint = { c: BLUE, k: METAL },
  glass: Paint = { c: 0x1d2529, k: GLASS },
  iron: Paint = { c: IRON, k: PLAIN };
/** Storeys: columns, capitals, ledges. */
const LOW = { sill: 0.8, straight: 2.1, rise: 0.79, foot: 0.12, cap: 4 },
  HIGH = { sill: 7.35, straight: 2.05, rise: 0.79, foot: 7.2, cap: 10.75 },
  TOP = 12.9,
  RISE = 2.3,
  /** the wall lies this far behind the corner towers */ BACK = 0.42;
interface Side {
  F: Face;
  len: number;
  /** what stands at the left and the right corner */ ends: ['tower' | 'turret', 'tower' | 'turret'];
  cols: number[];
  wins: number[];
  /** the middle windows are walled up */ blind?: boolean;
  /** middle of the round gable, half its width */ bow: [number, number];
}
const TOWER = 2.86,
  TURRET = 1.36,
  flip = (l: number[], len: number) => l.map((a) => len - a).reverse(),
  COLS = [2.37, 6.53, 10.69, 14.85],
  WINS = [4.45, 8.61, 12.77];
export const south: Face = (a, y, d) => [-L + a, y, D + d],
  north: Face = (a, y, d) => [L - a, y, -D - d],
  west: Face = (a, y, d) => [-L - d, y, -D + a],
  east: Face = (a, y, d) => [L + d, y, D - a];
const SIDES: Side[] = [
  { F: south, len: 2 * L, ends: ['turret', 'tower'], cols: COLS, wins: WINS, bow: [8.61, 6.25] },
  { F: north, len: 2 * L, ends: ['tower', 'turret'], cols: flip(COLS, 2 * L), wins: flip(WINS, 2 * L), bow: [2 * L - 8.61, 6.25] },
  { F: west, len: 2 * D, ends: ['turret', 'turret'], cols: [2.27, 6.6, 10.9, 15.23], wins: [4.43, 8.75, 13.07], blind: true, bow: [D, 6.4] },
  { F: east, len: 2 * D, ends: ['tower', 'tower'], cols: [3.3, 6.75, 10.75, 14.2], wins: [5.02, 12.48], bow: [D, 5.85] },
];
const arc = (x: number, half: number, rise = RISE) => {
  const r = (half * half + rise * rise) / (2 * rise);
  return Math.abs(x) >= half ? 0 : Math.sqrt(r * r - x * x) - r + rise;
};
const shift =
  (F: Face, by: number, up = 0): Face =>
  (a, y, d) =>
    F(a, y + up, d + by);
/** Outline of a cornice that begins at height y and is h high: steps, a round and a lid. */
const cornice = (y: number, h: number, out: number): [number, number][] => [
  [0, y],
  [out * 0.3, y],
  [out * 0.34, y + h * 0.3],
  [out * 0.55, y + h * 0.36],
  [out * 0.8, y + h * 0.62],
  [out, y + h * 0.68],
  [out, y + h * 0.92],
  [out * 0.94, y + h],
  [0, y + h],
];
const ledge = (y: number, h: number, out: number): [number, number][] => [
  [0, y],
  [out, y + h * 0.35],
  [out, y + h * 0.8],
  [0, y + h],
];

/** A fluted column before a wall, with leaves at its head. Its foot stands at y0, the lid of its head at y1. */
function column(m: Mesh, F: Face, a: number, d: number, y0: number, y1: number, r: number, whole = false) {
  const at = (x: number, z: number, y: number): V => F(a + x, y, d + z),
    n = m.lod ? 6 : 28,
    head = 2.35 * r,
    neck = y1 - head;
  if (m.lod > 1) return m.slab(F, a - r, a + r, y0, y1, d - (whole ? r : 0.1), d + r, trim);
  m.slab(F, a - r * 1.4, a + r * 1.4, y0, y0 + 0.16, d - r, d + r * 1.4, trim);
  m.turn(
    at,
    m.lod
      ? [
          [r * 1.2, y0 + 0.16],
          [r, y0 + 0.36],
        ]
      : [
          [r * 1.32, y0 + 0.16],
          [r * 1.36, y0 + 0.22],
          [r * 1.3, y0 + 0.28],
          [r * 1.1, y0 + 0.31],
          [r * 1.18, y0 + 0.36],
          [r * 1.02, y0 + 0.42],
        ],
    m.lod ? 8 : 16,
    trim,
    !whole,
  );
  const y = y0 + (m.lod ? 0.36 : 0.42);
  if (m.lod)
    m.turn(
      at,
      [
        [r, y],
        [r * 0.88, neck],
      ],
      n,
      trim,
      !whole,
    );
  else {
    /* flutes: every second step lies deeper */ const steps = whole ? 40 : 22,
      span = whole ? Math.PI * 2 : Math.PI * 1.1,
      g0 = whole ? 0 : -Math.PI * 0.05;
    for (let s = 0; s < steps; s++) {
      const e = (j: number, q: number, h: number): V => {
        const g = g0 + (span * j) / steps,
          R = q * (j % 2 ? 0.9 : 1);
        return at(R * Math.cos(g), R * Math.sin(g), h);
      };
      m.quad([e(s + 1, r, y), e(s, r, y), e(s, r * 0.88, neck), e(s + 1, r * 0.88, neck)], trim);
    }
  }
  /* the head */ m.turn(
    at,
    m.lod
      ? [
          [r * 0.95, neck],
          [r * 1.3, y1 - 0.12],
        ]
      : [
          [r * 0.9, neck - 0.04],
          [r * 1.05, neck],
          [r * 1.05, neck + 0.05],
          [r * 0.86, neck + 0.08],
          [r * 0.92, neck + head * 0.5],
          [r * 1.25, y1 - 0.1],
        ],
    m.lod ? 6 : 14,
    { ...trim, ao: 0.75 },
    !whole,
  );
  if (!m.lod) {
    for (const [row, lift, tall, out] of [
      [0, 0.06, 0.42, 1.28],
      [1, 0.3, 0.46, 1.42],
    ] as const) {
      const k = whole ? 8 : 5;
      for (let j = 0; j < k; j++) {
        const g = whole ? ((j + row / 2) / k) * Math.PI * 2 : ((j + 0.5 * row) / (k - 1)) * Math.PI,
          c = Math.cos(g),
          s = Math.sin(g),
          w = r * 0.32,
          e = (q: number, side: number, h: number): V => at(q * c - side * s, q * s + side * c, neck + head * h);
        if (!whole && g > Math.PI + 0.01) continue;
        const [h0, h1, h2] = [lift, lift + tall * 0.72, lift + tall];
        m.quad([e(r * 0.98, w, h0), e(r * 0.98, -w, h0), e(r * out, -w * 0.9, h1), e(r * out, w * 0.9, h1)], trim);
        m.quad([e(r * out, w * 0.9, h1), e(r * out, -w * 0.9, h1), e(r * (out + 0.16), -w * 0.35, h2 - 0.04), e(r * (out + 0.16), w * 0.35, h2 - 0.04)], trim);
        m.quad(
          [
            e(r * (out + 0.16), w * 0.35, h2 - 0.04),
            e(r * (out + 0.16), -w * 0.35, h2 - 0.04),
            e(r * (out - 0.12), -w * 0.6, h1 - 0.1),
            e(r * (out - 0.12), w * 0.6, h1 - 0.1),
          ],
          { ...trim, ao: 0.5 },
        );
      }
    }
    for (const s of [-1, 1])
      m.turn(
        (x, z, h) => at(s * r * 1.22 + x, r * 0.95 + h, y1 - 0.2 + z),
        [
          [0, 0.2],
          [0.09, 0.19],
          [0.1, 0.08],
          [0.06, 0],
        ].reverse() as [number, number][],
        8,
        trim,
      );
  }
  m.slab(F, a - r * 1.5, a + r * 1.5, y1 - 0.11, y1, d - r, d + r * 1.5, trim);
}
const LEAF: Paint = { c: 0x644a37, k: PLAIN };
/** A round-headed window with its white frame of cut stones, a key stone and a sunken panel round it. */
function window(m: Mesh, F: Face, h: Hole, o: { blind?: boolean; panel?: [number, number, number]; door?: boolean; ring?: number }) {
  const near = !m.lod,
    ring = o.ring ?? 0.31,
    spring = h.y + h.h;
  if (!o.blind) m.hole(F, h, 0.32, trim, o.door ? LEAF : glass);
  if (m.lod > 1) return;
  /* cut stones */ const line: [number, number][] = [
    [h.w, 0],
    [h.w, 0.07],
    [h.w + 0.06, 0.1],
    [h.w + ring, 0.1],
    [h.w + ring, 0],
  ];
  if (near) {
    const n = 11,
      gap = 0.012;
    for (let j = 0; j < n; j++) m.bow(F, h.a, spring, line, (j / n) * Math.PI + gap, ((j + 1) / n) * Math.PI - gap, 2, trim, h.rise / h.w);
    m.bow(
      F,
      h.a,
      spring,
      [
        [h.w, 0.03],
        [h.w + ring, 0.03],
      ],
      0,
      Math.PI,
      12,
      { ...trim, ao: 0.4 },
      h.rise / h.w,
    );
    const rows = Math.max(2, Math.round(h.h / 0.36)),
      e = h.h / rows;
    for (const s of [-1, 1]) {
      const [p, q] = s < 0 ? [h.a - h.w - ring, h.a - h.w] : [h.a + h.w, h.a + h.w + ring];
      for (let j = 0; j < rows; j++) m.slab(F, p, q, h.y + j * e + 0.012, h.y + (j + 1) * e - 0.012, 0, 0.1, trim);
      m.quad([F(p, h.y, 0.03), F(q, h.y, 0.03), F(q, spring, 0.03), F(p, spring, 0.03)], { ...trim, ao: 0.4 });
    }
  } else {
    m.bow(
      F,
      h.a,
      spring,
      [
        [h.w, 0],
        [h.w, 0.1],
        [h.w + ring, 0.1],
      ],
      0,
      Math.PI,
      8,
      trim,
      h.rise / h.w,
    );
    m.slab(F, h.a - h.w - ring, h.a - h.w, h.y, spring, 0, 0.1, trim);
    m.slab(F, h.a + h.w, h.a + h.w + ring, h.y, spring, 0, 0.1, trim);
  }
  /* key stone and sill */ const top = spring + h.rise;
  m.quad([F(h.a - 0.13, top - 0.05, 0.17), F(h.a + 0.13, top - 0.05, 0.17), F(h.a + 0.2, top + ring + 0.1, 0.22), F(h.a - 0.2, top + ring + 0.1, 0.22)], trim);
  m.quad([F(h.a - 0.13, top - 0.05, 0), F(h.a - 0.13, top - 0.05, 0.17), F(h.a - 0.2, top + ring + 0.1, 0.22), F(h.a - 0.2, top + ring + 0.1, 0)], trim);
  m.quad([F(h.a + 0.13, top - 0.05, 0.17), F(h.a + 0.13, top - 0.05, 0), F(h.a + 0.2, top + ring + 0.1, 0), F(h.a + 0.2, top + ring + 0.1, 0.22)], trim);
  m.slab(F, h.a - 0.27, h.a + 0.27, top + ring + 0.1, top + ring + 0.2, 0, 0.27, trim);
  if (!o.door) m.run(F, h.a - h.w - ring - 0.08, h.a + h.w + ring + 0.08, ledge(h.y - 0.16, 0.16, 0.16), trim);
  /* the frame round it */ if (o.panel) {
    const [w, y0, y1] = o.panel,
      t = near ? 0.07 : 0.09,
      b = { ...deep, ao: 0.9 };
    m.slab(F, h.a - w, h.a - w + t, y0, y1, 0, 0.06, b);
    m.slab(F, h.a + w - t, h.a + w, y0, y1, 0, 0.06, b);
    m.slab(F, h.a - w, h.a + w, y1 - t, y1, 0, 0.06, b);
    if (near)
      for (const s of [-1, 1]) {
        const x0 = h.a + s * (w - 0.16),
          x1 = h.a + s * 0.34,
          y = y1 - 0.18;
        m.bar(F(x0, y, 0.01), F(x1, y, 0.01), 0.03, trim);
        m.bar(F(x0, y, 0.01), F(x0, spring + 0.12, 0.01), 0.03, trim);
        for (let j = 0; j < 4; j++) {
          const g = (j: number) => 0.28 + (j / 4) * 0.86,
            R = h.w + ring + 0.07,
            p = (g: number): V => F(h.a + s * R * Math.cos(g), spring + R * Math.sin(g), 0.01);
          m.bar(p(g(j)), p(g(j + 1)), 0.03, trim);
        }
      }
  }
  if (o.blind) return;
  /* two leaves of brown wood with three panels each, the arch over them of boards */ if (o.door) {
    const B = (a0: number, a1: number, y0: number, y1: number, z: number, c = 0x74573f) => m.slab(F, h.a + a0, h.a + a1, y0, y1, -0.33, z, { c, k: PLAIN });
    for (const s of [-1, 1]) {
      const x = (a: number, b: number) => (s > 0 ? ([a, b] as const) : ([-b, -a] as const));
      B(...x(0.012, 0.1), h.y, spring, -0.25);
      B(...x(h.w - 0.1, h.w), h.y, spring, -0.25);
      for (const [y, t] of [
        [0, 0.2],
        [0.36, 0.1],
        [0.7, 0.1],
      ])
        B(...x(0.1, h.w - 0.1), h.y + h.h * y, h.y + h.h * y + t, -0.25);
      if (near)
        for (const [y0, y1] of [
          [0.12, 0.33],
          [0.43, 0.67],
          [0.77, 0.93],
        ])
          B(...x(0.17, h.w - 0.17), h.y + h.h * y0, h.y + h.h * y1, -0.28, 0x7f6148);
      if (near) for (const a of [0.2, 0.42]) B(...x(a, a + 0.02), spring + 0.09, spring + h.rise * Math.sqrt(1 - (a / h.w) ** 2) - 0.02, -0.295, 0x4a3222);
      B(...x(0.13, 0.16), h.y + h.h * 0.44, h.y + h.h * 0.52, -0.2, 0xa08b5a);
    }
    B(-h.w, h.w, spring - 0.05, spring + 0.09, -0.23);
    return;
  }
  /* the white wood in it */ const z0 = -0.3,
    z1 = -0.22,
    t = near ? 0.05 : 0.06,
    B = (a0: number, a1: number, y0: number, y1: number) => m.slab(F, a0, a1, y0, y1, z0, z1, trim);
  B(h.a - h.w, h.a + h.w, spring - t, spring + t);
  B(h.a - t, h.a + t, h.y, spring);
  B(h.a - h.w, h.a - h.w + 1.6 * t, h.y, spring);
  B(h.a + h.w - 1.6 * t, h.a + h.w, h.y, spring);
  B(h.a - h.w, h.a + h.w, h.y, h.y + 1.8 * t);
  if (!near) return;
  B(h.a - h.w, h.a + h.w, h.y + h.h * 0.3, h.y + h.h * 0.3 + t);
  for (const g of [0.3, 0.5, 0.7]) m.bar(F(h.a, spring, z1), F(h.a + h.w * Math.cos(g * Math.PI), spring + h.rise * Math.sin(g * Math.PI), z1), 0.03, trim);
  m.bow(
    F,
    h.a,
    spring,
    [
      [h.w - 0.09, z1],
      [h.w, z1],
    ],
    0,
    Math.PI,
    12,
    trim,
    h.rise / h.w,
  );
}
/** One side of the main building between its corners. */
function side(m: Mesh, s: Side) {
  const F = shift(s.F, -BACK),
    a0 = s.ends[0] === 'tower' ? TOWER - 0.05 : TURRET - 0.05,
    a1 = s.len - (s.ends[1] === 'tower' ? TOWER : TURRET) + 0.05,
    [bc, bh] = s.bow,
    front = s.F === east,
    crest = (a: number) => TOP + arc(a - bc, bh),
    bends = Array.from({ length: [25, 13, 5][m.lod] }, (_, j, n = [24, 12, 4][m.lod]) => bc - bh + (2 * bh * j) / n),
    open: Hole[] = [];
  const holes = s.wins.flatMap((a, j) => {
    const blind = s.blind && j === 1;
    return [LOW, HIGH].map((q) => ({ h: { a, y: q.sill, w: 0.79, h: q.straight, rise: q.rise }, blind, q }));
  });
  for (const h of holes) if (!h.blind) open.push(h.h);
  m.wall(F, a0, a1, -1.2, crest, open, wall, bends);
  for (const { h, blind, q } of holes) window(m, F, h, { blind, panel: [1.26, q === LOW ? 0.33 : 7.22, q === LOW ? 4.3 : 11.2] });
  /* the foot of dressed stone */ m.run(
    F,
    a0,
    a1,
    [
      [0.16, -1.2],
      [0.16, 0.24],
      [0.06, 0.33],
      [0, 0.33],
    ],
    { c: 0x8f897d, k: STONE },
  );
  /* ledges right round, stepping out over the columns */ const rows: [[number, number][], number][] = [
    [cornice(4.76, 0.5, 0.26), 0.3],
    [ledge(6.33, 0.25, 0.14), 0.24],
    [ledge(7.0, 0.2, 0.12), 0.24],
    [cornice(11.66, 0.52, 0.28), 0.3],
    [cornice(12.6, 0.32, 0.24), 0.2],
  ];
  for (const [l, by] of rows) {
    m.run(F, a0, a1, l, trim);
    if (m.lod < 2) for (const a of s.cols) m.run(shift(F, by), a - 0.52, a + 0.52, l, trim, -by);
  }
  if (!m.lod)
    for (const y of [4.98, 11.88])
      for (let a = a0 + 0.2; a < a1 - 0.2; a += 0.34) if (s.cols.every((c) => Math.abs(c - a) > 0.62)) m.slab(F, a, a + 0.15, y - 0.12, y, 0.05, 0.17, trim);
  for (const a of s.cols) {
    if (front && a > 6 && a < 11.5) {
      column(m, F, a, 0.08, HIGH.foot, 11.66, 0.32);
      continue;
    }
    column(m, F, a, 0.08, LOW.foot, 4.76, 0.32);
    column(m, F, a, 0.08, HIGH.foot, 11.66, 0.32);
    if (m.lod > 1) continue;
    m.slab(F, a - 0.42, a + 0.42, 5.26, 6.36, 0, 0.34, wall);
    if (!m.lod)
      for (const [p, q, y0, y1] of [
        [-0.3, -0.24, 5.42, 6.22],
        [0.24, 0.3, 5.42, 6.22],
        [-0.3, 0.3, 5.42, 5.48],
        [-0.3, 0.3, 6.16, 6.22],
      ])
        m.slab(F, a + p, a + q, y0, y1, 0.34, 0.37, trim);
    m.slab(F, a - 0.4, a + 0.4, 12.16, 12.62, 0, 0.3, wall);
  }
  /* a blue rain pipe beside each corner */ if (m.lod < 2)
    for (const a of [a0 + 0.2, a1 - 0.2]) m.bar(F(a, 0.3, 0.12), F(a, 12.9, 0.12), 0.06, { c: 0x4f7486, k: PLAIN });
  gable(m, F, s, crest);
}
/** The round gable: white bands along its edge, two pillars, a rosette and two nets of relief. */
function gable(m: Mesh, F: Face, s: Side, crest: (a: number) => number) {
  const [bc, bh] = s.bow,
    r = (bh * bh + RISE * RISE) / (2 * RISE),
    cy = TOP + RISE - r,
    half = Math.asin(bh / r),
    seg = [28, 12, 4][m.lod],
    band = (x: number) => r + x,
    pill = s.F === east ? 2 : 2.08;
  m.bow(
    F,
    bc,
    cy,
    [
      [band(-0.42), 0],
      [band(-0.4), 0.07],
      [band(-0.26), 0.09],
      [band(-0.24), 0.16],
      [band(-0.08), 0.2],
      [band(-0.04), 0.28],
      [band(0.05), 0.3],
      [band(0.05), -0.1],
    ],
    Math.PI / 2 - half,
    Math.PI / 2 + half,
    seg,
    trim,
  );
  if (m.lod > 1) return;
  if (!m.lod) {
    const n = Math.round((2 * half * r) / 0.3);
    for (let j = 1; j < n; j++) {
      const g = Math.PI / 2 - half + (2 * half * j) / n;
      m.bow(
        F,
        bc,
        cy,
        [
          [r - 0.22, 0.09],
          [r - 0.22, 0.22],
          [r - 0.08, 0.24],
        ],
        g - 0.07 / r,
        g + 0.07 / r,
        1,
        trim,
      );
    }
  }
  for (const k of [-1, 1]) {
    const a = bc + k * pill,
      top = crest(a) - 0.42;
    m.slab(F, a - 0.29, a + 0.29, 12.92, top, 0, 0.13, trim);
    m.slab(F, a - 0.35, a + 0.35, top - 0.5, top - 0.38, 0, 0.2, trim);
    if (!m.lod) for (const x of [-0.15, 0, 0.15]) m.slab(F, a + x - 0.035, a + x + 0.035, 13.1, top - 0.62, 0.13, 0.17, trim);
    /* the nets, in a frame */ const x0 = a + k * 0.55,
      far = Math.min(bh - 0.95, s.F === east ? 4.9 : 9),
      x1 = bc + k * far,
      n = m.lod ? 4 : 10,
      at = (j: number) => x0 + ((x1 - x0) * j) / n,
      y = 13.14;
    for (let j = 0; j < n; j++) {
      const [p, q] = k > 0 ? [at(j), at(j + 1)] : [at(j + 1), at(j)],
        Y = (e: number) => Math.max(y, crest(e) - 0.66);
      m.quad([F(p, y, 0.035), F(q, y, 0.035), F(q, Y(q), 0.035), F(p, Y(p), 0.035)], net);
      if (!m.lod) m.bar(F(p, Y(p), 0.03), F(q, Y(q), 0.03), 0.045, trim);
    }
    if (!m.lod) {
      m.bar(F(x0, y, 0.03), F(x1, y, 0.03), 0.045, trim);
      m.bar(F(x0, y, 0.03), F(x0, crest(x0) - 0.66, 0.03), 0.045, trim);
    }
  }
  /* the rosette */ const y = 14.1,
    disc = (x: number, z: number, h: number): V => F(bc + x, y - z, h);
  m.turn(
    disc,
    m.lod
      ? [
          [0.62, 0],
          [0.55, 0.1],
          [0, 0.1],
        ]
      : [
          [0.4, 0],
          [0.4, 0.07],
          [0.34, 0.1],
          [0.3, 0.05],
          [0.18, 0.05],
          [0.13, 0.13],
          [0, 0.15],
        ],
    m.lod ? 10 : 24,
    trim,
  );
  if (!m.lod)
    for (let j = 0; j < 14; j++) {
      const g = (j / 14) * Math.PI * 2;
      m.turn(
        (x, z, h) => F(bc + 0.54 * Math.cos(g) + x, y + 0.54 * Math.sin(g) - z, h),
        [
          [0.13, 0],
          [0.09, 0.07],
          [0, 0.09],
        ],
        7,
        trim,
      );
    }
}
/** A square tower at a front corner with its round minaret; s says on which side of the axis. */
function tower(m: Mesh, s: number) {
  const u = L - TOWER / 2,
    v = s * (D - TOWER / 2),
    h = TOWER / 2,
    faces: [Face, boolean][] = [
      [(a, y, d) => [L + d, y, v + h - a], true],
      [s > 0 ? (a, y, d) => [u - h + a, y, D + d] : (a, y, d) => [u + h - a, y, -D - d], true],
      [(a, y, d) => [u - h - d, y, v - h + a], false],
      [s > 0 ? (a, y, d) => [u + h - a, y, v - h - d] : (a, y, d) => [u - h + a, y, v + h + d], false],
    ];
  for (const [F, out] of faces) {
    /* the inner sides show above the roof, and as a narrow strip beside the wall that lies further back */ if (!out) {
      m.quad([F(0, -1.2, 0), F(TOWER, -1.2, 0), F(TOWER, TOP, 0), F(0, TOP, 0)], wall);
      m.run(F, -0.2, TOWER + 0.2, cornice(12.6, 0.34, 0.22), trim);
      continue;
    }
    const top: Hole = { a: h, y: 9.1, w: 0.44, h: 1.15, rise: 0.44 },
      low: Hole = { a: h, y: 1.95, w: 0.5, h: 1.1, rise: 0.5 };
    /* walled up on the river side of the front */ const shut = s > 0 && F === faces[0][0];
    m.wall(F, 0, TOWER, -1.2, () => TOP, shut ? [] : [low, top], wall);
    window(m, F, low, { ring: 0.2, blind: shut });
    window(m, F, top, { ring: 0.2, blind: shut });
    m.run(
      F,
      -0.16,
      TOWER + 0.16,
      [
        [0.16, -1.2],
        [0.16, 0.24],
        [0.06, 0.33],
        [0, 0.33],
      ],
      { c: 0x8f897d, k: STONE },
    );
    for (const l of [cornice(4.76, 0.5, 0.26), ledge(6.33, 0.25, 0.14), ledge(7.0, 0.2, 0.12), cornice(11.66, 0.52, 0.28), cornice(12.6, 0.34, 0.26)])
      m.run(F, -l[2][0] * 0.4, TOWER + l[2][0] * 0.4, l, trim);
    /* white corner strips and a tall niche, as painted in 2021 */ for (const [y0, y1] of [
      [0.33, 4.76],
      [7.2, 11.66],
    ]) {
      for (const [p, q] of [
        [0, 0.52],
        [TOWER - 0.52, TOWER],
      ])
        m.slab(F, p, q, y0, y1, 0, 0.09, trim);
      if (m.lod < 2)
        for (const [p, q] of [
          [-0.03, 0.56],
          [TOWER - 0.56, TOWER + 0.03],
        ])
          m.slab(F, p, q, y1 - 0.62, y1 - 0.48, 0, 0.15, trim);
    }
    if (m.lod < 2) {
      for (const k of [-1, 1]) m.slab(F, h + k * 0.72 - 0.06, h + k * 0.72 + 0.06, 7.3, 10.25, 0, 0.07, trim);
      m.bow(
        F,
        h,
        10.25,
        [
          [0.66, 0],
          [0.66, 0.07],
          [0.78, 0.07],
          [0.78, 0],
        ],
        0,
        Math.PI,
        m.lod ? 6 : 14,
        trim,
      );
    }
  }
  m.quad(
    [
      [u - h, TOP, v + h],
      [u + h, TOP, v + h],
      [u + h, TOP, v - h],
      [u - h, TOP, v - h],
    ],
    trim,
  );
  minaret(m, u, v);
}
function minaret(m: Mesh, u: number, v: number) {
  const at = (x: number, z: number, y: number): V => [u + x, y, v + z],
    n = [32, 14, 6][m.lod],
    t = (l: [number, number][], o: Paint, hard = false, k = n) => m.turn(at, l, k, o, false, hard);
  t(
    [
      [1.36, TOP],
      [1.36, 13.05],
      [1.28, 13.12],
      [1.3, 13.24],
      [1.22, 13.3],
    ],
    trim,
    true,
  );
  t(
    [
      [1.21, 13.3],
      [1.13, 16.9],
    ],
    wall,
  );
  t(
    m.lod
      ? [
          [1.13, 16.9],
          [1.42, 17.55],
        ]
      : [
          [1.13, 16.9],
          [1.2, 16.95],
          [1.2, 17.03],
          [1.16, 17.06],
          [1.18, 17.2],
          [1.28, 17.24],
          [1.3, 17.36],
          [1.42, 17.44],
          [1.44, 17.55],
        ],
    trim,
    true,
  );
  /* the balcony */ t(
    [
      [1.44, 17.55],
      [1.52, 17.55],
      [1.52, 17.68],
      [1.02, 17.7],
    ],
    { c: BLUE, k: PLAIN },
    true,
  );
  t(
    [
      [1.02, 17.7],
      [0.98, 20.3],
    ],
    wall,
  );
  t(
    m.lod
      ? [
          [0.98, 20.3],
          [1.2, 20.55],
          [1.04, 20.6],
        ]
      : [
          [0.98, 20.3],
          [1.05, 20.33],
          [1.07, 20.42],
          [1.2, 20.5],
          [1.22, 20.58],
          [1.04, 20.62],
        ],
    trim,
    true,
  );
  t(
    [
      [1.02, 20.6],
      [1.02, 21.1],
    ],
    trim,
  );
  const cap: Paint = { c: CAP, k: PLAIN };
  t(
    m.lod > 1
      ? [
          [1.1, 21.1],
          [0.95, 21.8],
          [0, 22.5],
        ]
      : [
          [1.02, 21.08],
          [1.13, 21.12],
          [1.16, 21.35],
          [1.1, 21.65],
          [0.92, 21.95],
          [0.62, 22.2],
          [0.3, 22.36],
          [0.13, 22.5],
          [0.08, 22.66],
        ],
    cap,
  );
  t(
    m.lod > 1
      ? [
          [0.12, 22.5],
          [0, 23.3],
        ]
      : [
          [0.08, 22.62],
          [0.17, 22.74],
          [0.17, 22.84],
          [0.06, 22.92],
          [0.11, 23.02],
          [0.03, 23.12],
          [0, 23.4],
        ],
    { c: 0x3b6f86, k: PLAIN },
    false,
    m.lod ? 5 : 10,
  );
  /* railing */ const R = 1.47,
    p = (g: number, r: number, y: number): V => at(r * Math.cos(g), r * Math.sin(g), y),
    blue: Paint = { c: 0x37647a, k: PLAIN };
  if (m.lod > 1)
    return t(
      [
        [1.5, 17.68],
        [1.5, 18.6],
      ],
      { ...blue, ao: 0.8 },
    );
  t(
    [
      [R, 18.52],
      [R + 0.05, 18.52],
      [R + 0.05, 18.6],
      [R - 0.05, 18.6],
    ],
    blue,
    true,
  );
  const bars = m.lod ? 16 : 34;
  for (let j = 0; j < bars; j++) m.bar(p((j / bars) * 2 * Math.PI, R, 17.66), p((j / bars) * 2 * Math.PI, R, 18.54), j % 4 || m.lod ? 0.022 : 0.045, blue);
  /* bands */ for (const y of [14.5, 15.4, 16.3])
    t(
      [
        [1.21 - ((y - 13.3) / 3.6) * 0.08, y - 0.035],
        [1.25 - ((y - 13.3) / 3.6) * 0.08, y - 0.03],
        [1.25 - ((y - 13.3) / 3.6) * 0.08, y + 0.03],
        [1.2 - ((y - 13.3) / 3.6) * 0.08, y + 0.035],
      ],
      trim,
      true,
    );
  for (const y of [18.85, 19.85])
    t(
      [
        [0.98, y - 0.04],
        [1.05, y - 0.03],
        [1.05, y + 0.03],
        [0.98, y + 0.04],
      ],
      trim,
      true,
    );
  if (m.lod) return;
  /* loudspeakers on the rail */ for (const g of [0.5, 2.2]) {
    const s = v > 0 ? g : -g;
    m.turn(
      (x, z, y) => [u + (1.5 + y) * Math.cos(s) - x * Math.sin(s), 18.3 + z, v + (1.5 + y) * Math.sin(s) + x * Math.cos(s)],
      [
        [0.05, 0],
        [0.07, 0.25],
        [0.24, 0.55],
        [0.05, 0.35],
      ],
      10,
      { c: 0x565c5e, k: PLAIN },
      false,
      true,
    );
  }
  /* relief: upright ribs and round flowers below; square frames with a flower above the balcony */ const K = 8,
    tall = (g: number, y0: number, y1: number, r0: number, r1: number, w: number) => {
      const e = (q: number, r: number, y: number): V => p(g + q / r, r, y);
      m.quad([e(w, r0 + 0.045, y0), e(-w, r0 + 0.045, y0), e(-w, r1 + 0.045, y1), e(w, r1 + 0.045, y1)], trim);
      m.quad([e(w, r0 - 0.02, y0), e(w, r0 + 0.045, y0), e(w, r1 + 0.045, y1), e(w, r1 - 0.02, y1)], trim);
      m.quad([e(-w, r0 + 0.045, y0), e(-w, r0 - 0.02, y0), e(-w, r1 - 0.02, y1), e(-w, r1 + 0.045, y1)], trim);
    },
    flower = (g: number, r: number, y: number, q: number) =>
      m.turn(
        (x, z, h) => p(g + x / r, r + h, y - z),
        [
          [q, 0],
          [q, 0.05],
          [q * 0.7, 0.06],
          [q * 0.6, 0.02],
          [q * 0.35, 0.03],
          [0, 0.08],
        ],
        12,
        trim,
      );
  for (let j = 0; j < K; j++) {
    const g = ((j + 0.5) / K) * Math.PI * 2;
    for (const e of [-0.2, 0.2]) tall(g + e, 13.35, 16.86, 1.21, 1.13, 0.028);
    for (const y of [14.05, 14.95, 15.85]) flower(g, 1.21 - ((y - 13.3) / 3.6) * 0.08, y, 0.14);
    for (const e of [-0.24, 0.24]) tall(g + e, 18.85, 19.85, 1.01, 0.99, 0.03);
    flower(g, 1, 19.35, 0.15);
  }
}
/** A slim square pillar at a back corner. */
function turret(m: Mesh, s: number) {
  const u = -L + TURRET / 2,
    v = s * (D - TURRET / 2),
    h = TURRET / 2,
    F: Face[] = [
      (a, y, d) => [u - h + a, y, v + h + d],
      (a, y, d) => [u + h + d, y, v + h - a],
      (a, y, d) => [u + h - a, y, v - h - d],
      (a, y, d) => [u - h - d, y, v - h + a],
    ];
  for (const f of F) {
    m.quad([f(0, -1.2, 0), f(TURRET, -1.2, 0), f(TURRET, 15.9, 0), f(0, 15.9, 0)], wall);
    m.run(
      f,
      -0.1,
      TURRET + 0.1,
      [
        [0.12, -1.2],
        [0.12, 0.24],
        [0, 0.33],
      ],
      { c: 0x8f897d, k: STONE },
    );
    for (const l of [
      cornice(4.76, 0.5, 0.2),
      ledge(6.33, 0.25, 0.12),
      cornice(11.66, 0.52, 0.22),
      ledge(12.75, 0.2, 0.14),
      ledge(15.1, 0.18, 0.12),
      cornice(15.7, 0.26, 0.2),
    ])
      m.run(f, -l[2][0] * 0.4, TURRET + l[2][0] * 0.4, l, trim);
    if (m.lod < 2)
      for (const [y0, y1] of [
        [0.5, 4.5],
        [6.75, 11.4],
        [13.1, 14.9],
      ]) {
        for (const [p, q] of [
          [0.34, 0.42],
          [TURRET - 0.42, TURRET - 0.34],
        ])
          m.slab(f, p, q, y0, y1 - 0.3, 0, 0.05, trim);
        m.bow(
          f,
          h,
          y1 - 0.3,
          [
            [0.26, 0],
            [0.26, 0.05],
            [0.34, 0.05],
            [0.34, 0],
          ],
          0,
          Math.PI,
          m.lod ? 4 : 10,
          trim,
        );
        if (!m.lod)
          m.quad([f(0.42, y0, 0.012), f(TURRET - 0.42, y0, 0.012), f(TURRET - 0.42, y1 - 0.3, 0.012), f(0.42, y1 - 0.3, 0.012)], { ...deep, ao: 0.85 });
      }
  }
  const at = (x: number, z: number, y: number): V => [u + x, y, v + z],
    e = h + 0.2,
    blue: Paint = { c: CAP, k: PLAIN };
  m.quad(
    [
      [u - e, 15.96, v + e],
      [u + e, 15.96, v + e],
      [u + e, 15.96, v - e],
      [u - e, 15.96, v - e],
    ],
    trim,
  );
  /* its blue hat, a square one that swings up */ m.turn(
    (x, z, y) => at((x - z) * 0.7071, (x + z) * 0.7071, y),
    [
      [1.05, 15.96],
      [0.62, 16.12],
      [0.34, 16.36],
      [0.42, 16.5],
      [0.3, 16.6],
      [0.08, 16.7],
    ],
    4,
    blue,
    false,
    true,
  );
  m.turn(
    at,
    [
      [0.06, 16.66],
      [0.15, 16.8],
      [0.13, 16.92],
      [0.05, 17],
      [0.02, 17.1],
      [0, 17.35],
    ],
    m.lod ? 5 : 10,
    blue,
  );
}
/** Two crossing round roofs of blue sheet, one for each pair of gables, and the flat dome over them. */
function roofs(m: Mesh) {
  const n = [36, 16, 6][m.lod],
    u0 = -L + 0.3,
    u1 = L - 0.3,
    w = D - 0.3,
    mid = -L + 8.61,
    /* they climb from the gables to the edge of the dome */ lift = (
      u: number,
      v: number,
      t = Math.min(1, Math.max(0, (8.7 - Math.hypot(u - DOMED, v)) / 2.6)),
    ) => 0.95 * t * t * (3 - 2 * t),
    H = (u: number, v: number) => TOP - 0.05 + Math.max(arc(u - mid, 6.42, RISE + 0.1), arc(v, 6.55, RISE + 0.1), 0) + lift(u, v);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n; k++) {
      const [a, b, c, d] = [u0 + ((u1 - u0) * i) / n, u0 + ((u1 - u0) * (i + 1)) / n, -w + (2 * w * k) / n, -w + (2 * w * (k + 1)) / n],
        q: V[] = [
          [a, H(a, d), d],
          [b, H(b, d), d],
          [b, H(b, c), c],
          [a, H(a, c), c],
        ];
      /* cut along the valley, else it gets teeth */ if (Math.abs(q[0][1] - q[2][1]) < Math.abs(q[1][1] - q[3][1])) {
        m.quad([q[0], q[1], q[2]], roof);
        m.quad([q[0], q[2], q[3]], roof);
      } else {
        m.quad([q[0], q[1], q[3]], roof);
        m.quad([q[1], q[2], q[3]], roof);
      }
    }
  const at = (x: number, z: number, y: number): V => [DOMED + x, y, z],
    seg = [48, 24, 10][m.lod],
    t = (l: [number, number][], o: Paint, k = seg, hard = false) => m.turn(at, l, k, o, false, hard);
  /* dark gaps between short white posts under its wide edge */ t(
    [
      [5.85, 13.6],
      [5.85, 16.8],
    ],
    { c: 0x34383a, k: PLAIN, ao: 0.6 },
  );
  if (m.lod < 2)
    for (let j = 0; j < 16; j++) {
      const g = ((j + 0.5) / 16) * Math.PI * 2,
        f: Face = (a, y, d) => at((5.85 + d) * Math.cos(g) - a * Math.sin(g), (5.85 + d) * Math.sin(g) + a * Math.cos(g), y);
      /* a runs to the left there */ m.slab((a, y, d) => f(-a, y, d), -0.13, 0.13, 14, 16.75, 0, 0.1, trim);
    }
  t(
    [
      [5.85, 16.72],
      [6.42, 16.52],
      [6.47, 16.72],
    ],
    { c: 0x2c4350, k: PLAIN, ao: 0.6 },
    seg,
    true,
  );
  t(
    m.lod > 1
      ? [
          [6.47, 16.7],
          [4, 18.2],
          [0.9, 19.2],
        ]
      : [
          [6.47, 16.72],
          [5.9, 17.1],
          [5.1, 17.6],
          [4.2, 18.07],
          [3.2, 18.51],
          [2.1, 18.89],
          [0.9, 19.2],
        ],
    { c: BLUE, k: DOME },
  );
  /* the lantern: a wide drum, a narrow one, a roof that swings up to a point */ const few = m.lod ? 8 : 20;
  t(
    [
      [0.94, 19.05],
      [0.94, 19.72],
      [1.16, 19.76],
      [1.16, 19.84],
      [0.64, 19.9],
    ],
    { c: BLUE, k: PLAIN, ao: 0.85 },
    few,
    true,
  );
  t(
    [
      [0.64, 19.86],
      [0.64, 20.6],
    ],
    { c: 0x32424a, k: PLAIN, ao: 0.7 },
    few,
  );
  if (!m.lod)
    for (const [r, y0, y1] of [
      [0.96, 19.15, 19.72],
      [0.66, 19.88, 20.58],
    ])
      for (let j = 0; j < 12; j++) {
        const g = (j * Math.PI) / 6;
        m.bar(at(r * Math.cos(g), r * Math.sin(g), y0), at(r * Math.cos(g), r * Math.sin(g), y1), 0.045, trim);
      }
  t(
    m.lod > 1
      ? [
          [0.9, 20.58],
          [0.2, 21.4],
          [0, 22.8],
        ]
      : [
          [0.64, 20.56],
          [0.9, 20.58],
          [0.88, 20.66],
          [0.62, 20.8],
          [0.4, 21],
          [0.24, 21.26],
          [0.14, 21.52],
          [0.08, 21.62],
          [0.2, 21.76],
          [0.2, 21.88],
          [0.06, 22],
          [0.12, 22.14],
          [0.04, 22.28],
          [0.02, 22.8],
        ],
    { c: BLUE, k: PLAIN },
    m.lod ? 8 : 16,
  );
}
/** The stair house: a steep roof that comes down from the upper floor to the porch. */
function link(m: Mesh) {
  const u0 = L - BACK,
    u1 = PORCH.u0 + 0.1,
    w = 2.15,
    /* its eaves and ridge at both ends */ eave = (u: number) => 11.4 + ((u - u0) / (u1 - u0)) * (8.2 - 11.4),
    up = 1.6;
  for (const s of [1, -1]) {
    const F: Face = s > 0 ? (a, y, d) => [u0 + a, y, w + d] : (a, y, d) => [u1 - a, y, -w - d],
      len = u1 - u0,
      e = (a: number) => eave(s > 0 ? u0 + a : u1 - a),
      pos = (u: number) => (s > 0 ? u - u0 : u1 - u),
      wins: Hole[] = [
        [u0 + 1.7, 6.4],
        [u0 + 2.55, 6.4],
        [u0 + 4.6, 5],
        [u0 + 5.45, 5],
      ].map(([u, y]) => ({ a: pos(u), y, w: 0.3, h: 1.05, rise: 0.3 }));
    m.wall(F, 0, len, -1.2, e, wins, wall);
    for (const h of wins) window(m, F, h, { ring: 0.16 });
    m.run(
      F,
      0,
      len,
      [
        [0.14, -1.2],
        [0.14, 0.24],
        [0, 0.33],
      ],
      { c: 0x8f897d, k: STONE },
    );
    /* white band under the eaves, and one that climbs with the stair */ for (const [from, by, thick] of [
      [0, -0.3, 0.26],
      [0, -4.3, 0.16],
    ]) {
      const [p, q] = [F(from, e(from) + by, 0), F(len, e(len) + by, 0)];
      if (Math.min(p[1], q[1]) < 0.4 && m.lod > 1) continue;
      m.quad([F(from, e(from) + by, 0.1), F(len, e(len) + by, 0.1), F(len, e(len) + by + thick, 0.1), F(from, e(from) + by + thick, 0.1)], trim);
      m.quad([F(from, e(from) + by, 0), F(len, e(len) + by, 0), F(len, e(len) + by, 0.1), F(from, e(from) + by, 0.1)], { ...trim, ao: 0.6 });
      m.quad([F(from, e(from) + by + thick, 0.1), F(len, e(len) + by + thick, 0.1), F(len, e(len) + by + thick, 0), F(from, e(from) + by + thick, 0)], trim);
    }
    /* the roof */ const v = s * (w + 0.35),
      a: V = [u0 - 0.05, eave(u0) - 0.1, v],
      b: V = [u1 + 0.25, eave(u1 + 0.25) - 0.1, v],
      c: V = [u1 + 0.25, eave(u1 + 0.25) + up, 0],
      d: V = [u0 - 0.05, eave(u0) + up, 0];
    m.quad(s > 0 ? [a, b, c, d] : [b, a, d, c], { c: 0x5c7580, k: METAL });
    const low = (p: V): V => [p[0], p[1] - 0.12, p[2]];
    m.quad(s > 0 ? [low(a), low(b), b, a] : [low(b), low(a), a, b], { c: BLUE, k: PLAIN });
    m.quad((s > 0 ? [low(b), low(a), low(d), low(c)] : [low(a), low(b), low(c), low(d)]) as V[], { c: 0x4a4038, k: PLAIN, ao: 0.4 });
  }
}
/** The porch with its columns, a row of small openings and a gable of boards. */
function porch(m: Mesh) {
  const { u0, u1, v, floor } = PORCH,
    len = u1 - u0,
    cap = 6.05,
    top = 6.8,
    eave = 7.75,
    ridge = 9.3,
    sides: [Face, number, number][] = [
      [(a, y, d) => [u1 + d, y, v - a], 2 * v, 0],
      [(a, y, d) => [u0 + a, y, v + d], len, 1],
      [(a, y, d) => [u1 - a, y, -v - d], len, 2],
      [(a, y, d) => [u0 - d, y, -v + a], 2 * v, 3],
    ];
  for (const [F, w, k] of sides) {
    const f = shift(F, -0.55),
      door: Hole | null = k === 3 ? null : { a: w / 2, y: k ? floor + 0.3 : floor, w: 0.74, h: k ? 1.95 : 2.45, rise: 0.74 };
    m.wall(f, 0.5, w - 0.5, floor, () => eave, door ? [door] : [], wall);
    m.slab(F, -0.12, w + 0.12, -4, floor - 0.12, -1, 0.1, { c: 0x8f897d, k: STONE });
    m.slab(F, -0.2, w + 0.2, floor - 0.12, floor, -1.2, 0.18, trim);
    if (k === 3) continue;
    window(m, f, door!, { door: !k, ring: 0.3 });
    /* the beam over the columns, with its cornice */ m.slab(F, 0, w, cap - 0.02, top - 0.3, -0.6, 0, wall);
    m.run(F, -0.05, w + 0.05, cornice(top - 0.32, 0.32, 0.28), trim, -0.5);
    m.run(F, 0, w, ledge(cap, 0.14, 0.07), trim, -0.5);
    /* a row of narrow round-headed openings under the roof */ const slits: Hole[] = (
      k ? [-1.5, -1, -0.5, 0, 0.5, 1, 1.5] : [-3.2, -2.25, -1.75, -1.25, -0.75, -0.25, 0.25, 0.75, 1.25, 1.75, 2.25, 3.2]
    ).map((x) => ({
      a: w / 2 + x,
      y: top + 0.2,
      w: 0.1,
      h: 0.42,
      rise: 0.1,
    }));
    m.wall(F, 0, w, top - 0.02, () => eave, m.lod < 2 ? slits : [], wall);
    if (m.lod < 2) for (const h of slits) m.hole(F, h, 0.22, wall, { c: 0x2b2622, k: PLAIN, ao: 0.5 });
    m.slab(F, 0, w, eave - 0.16, eave, 0, 0.06, wall);
    const cols = k ? (k === 1 ? [0.45, len - 0.34] : [0.34, len - 0.45]) : [0.34, 1.16, 1.98, 2 * v - 1.98, 2 * v - 1.16, 2 * v - 0.34];
    for (const a of cols) column(m, F, a, -0.34, floor, cap, 0.27, true);
    if (m.lod < 2 && !k) for (const a of cols) m.slab(f, a - 0.2, a + 0.2, floor, cap - 0.02, 0, 0.08, trim);
  }
  m.quad(
    [
      [u0, floor, v],
      [u1, floor, v],
      [u1, floor, -v],
      [u0, floor, -v],
    ],
    { c: 0xa79f90, k: FLAGS },
  );
  m.quad(
    [
      [u0, cap - 0.01, -v],
      [u1, cap - 0.01, -v],
      [u1, cap - 0.01, v],
      [u0, cap - 0.01, v],
    ],
    { ...trim, ao: 0.55 },
  );
  /* roof */ const o = 0.55,
    A = u0 - 0.3,
    B = u1 + 0.75,
    slope = (ridge - eave) / v,
    y = eave - o * slope;
  for (const s of [1, -1]) {
    const a: V = [A, y, s * (v + o)],
      b: V = [B, y, s * (v + o)],
      c: V = [B, ridge, 0],
      d: V = [A, ridge, 0],
      low = (p: V): V => [p[0], p[1] - 0.14, p[2]];
    m.quad(s > 0 ? [a, b, c, d] : [b, a, d, c], { c: 0x5c7580, k: METAL });
    m.quad(s > 0 ? [low(a), low(b), b, a] : [low(b), low(a), a, b], { c: BLUE, k: PLAIN });
    m.quad((s > 0 ? [low(b), low(a), low(d), low(c)] : [low(a), low(b), low(c), low(d)]) as V[], { c: 0x54402f, k: PLAIN, ao: 0.45 });
    m.quad(s > 0 ? [low(b), low(c), c, b] : [low(c), low(b), b, c], { c: BLUE, k: PLAIN });
  }
  /* boards in the gable */ const n = [26, 10, 1][m.lod],
    G = (t: number) => ridge - 0.1 - Math.abs(t) * slope;
  for (let j = 0; j < n; j++) {
    const [p, q] = [v - (2 * v * j) / n, v - (2 * v * (j + 1)) / n],
      x = u1 + (j % 2 ? 0.05 : 0.02);
    if (n > 1)
      m.quad(
        [
          [x, eave - 0.05, p],
          [x, eave - 0.05, q],
          [x, G(q), q],
          [x, G(p), p],
        ],
        { c: j % 3 ? WOOD : 0x5d3b28, k: PLAIN },
      );
  }
  if (n === 1)
    m.quad(
      [
        [u1, eave - 0.05, v],
        [u1, eave - 0.05, -v],
        [u1, ridge, 0],
      ],
      { c: WOOD, k: PLAIN },
    );
  /* the landing before the door, and its stair */ const { u0: p, u1: q, v: w, n: many, high, deep: far } = STAIR,
    stone: Paint = { c: 0x9d968a, k: STONE },
    end: Face = (a, y, d) => [q - a, y, -w - d];
  m.slab((a, y, d) => [u1 + d, y, w - a], 0, 2 * w, -1, floor, 0, q - u1, stone);
  for (let j = 1; j <= many; j++) m.slab(end, 0, q - p, -1.6, floor - j * high, (j - 1) * far, j * far, stone);
  /* its iron rail towards the river */ const rail: V[] = [
    [u1 + 0.3, floor, w - 0.12],
    [q - 0.12, floor, w - 0.12],
    [q - 0.12, floor, -w],
    [q - 0.12, floor - many * high, -w - many * far],
  ];
  if (m.lod < 2)
    for (const [e, f] of [
      [rail[0], rail[1]],
      [rail[1], rail[2]],
      [rail[2], rail[3]],
      [
        [p + 0.12, floor, -w],
        [p + 0.12, floor - many * high, -w - many * far],
      ],
    ] as [V, V][]) {
      const parts = Math.max(2, Math.round(Math.hypot(f[0] - e[0], f[2] - e[2]) / (m.lod ? 1.2 : 0.16))),
        on = (t: number, up: number): V => [e[0] + (f[0] - e[0]) * t, e[1] + (f[1] - e[1]) * t + up, e[2] + (f[2] - e[2]) * t];
      for (const up of [0.12, 1]) m.bar(on(0, up), on(1, up), 0.025, iron);
      for (let i = 0; i <= parts; i++) m.bar(on(i / parts, 0), on(i / parts, 1), i % 8 ? 0.012 : 0.03, iron);
    }
}
/** The paved yard on its wall of stone over the river, with an iron fence. */
function yard(m: Mesh) {
  const { u0, u1, v0, v1, foot } = YARD,
    stone: Paint = { c: 0x8b8070, k: STONE },
    W: [Face, number][] = [
      [(a, y, d) => [u0 + a, y, v1 + d], u1 - u0],
      [(a, y, d) => [u1 + d, y, v1 - a], v1 - v0],
      [(a, y, d) => [u1 - a, y, v0 - d], u1 - L + 0.3],
      [(a, y, d) => [u0 - d, y, v1 - (v1 - D + 0.5) + a], v1 - D + 0.5],
    ];
  const flags = (a: number, b: number, c: number, d: number) =>
    m.quad(
      [
        [a, 0, d],
        [b, 0, d],
        [b, 0, c],
        [a, 0, c],
      ],
      { c: 0xa69d8d, k: FLAGS },
    );
  flags(u0, u1, D - 0.5, v1);
  flags(L - 0.5, u1, v0, D - 0.5);
  for (const [F, w] of W) m.quad([F(0, foot, 0), F(w, foot, 0), F(w, 0, 0), F(0, 0, 0)], stone);
  /* up from the square */ for (let j = 1; j <= STEPS.n; j++)
    m.slab(W[2][0], u1 - STEPS.u1, u1 - STEPS.u0, -1.1, -j * STEPS.high, -0.1, j * STEPS.deep, { c: 0x9d968a, k: STONE });
  /* kerb and fence all round, with a shut gate over the steps from the square and one at the foot of the stair */ const [a0, a1] = [
      u1 - STEPS.u1,
      u1 - STEPS.u0,
    ],
    T = STAIR;
  fence(m, W[0][0], 0, W[0][1]);
  fence(m, W[1][0], 0, W[1][1]);
  fence(m, W[2][0], 0, u1 - T.u1);
  fence(m, W[2][0], u1 - T.u0, a0);
  gate(m, W[2][0], a0, a1, 0);
  fence(m, W[2][0], a1, u1 - L);
  fence(m, W[3][0], 0, W[3][1]);
  gate(m, (a, y, d) => [T.u1 - a, y, -T.v - T.n * T.deep - d], 0.06, T.u1 - T.u0 - 0.06, PORCH.floor - T.n * T.high);
}
/** Iron fence on a stone kerb along a wall, from a0 to a1. */
function fence(m: Mesh, F: Face, a0: number, a1: number) {
  const w = a1 - a0;
  if (w < 0.2) return;
  m.slab(F, a0, a1, 0, 0.32, -0.36, 0.04, { c: 0xa49a8a, k: STONE });
  m.slab(F, a0, a1, 0, 0.32, 0.04, -0.36, { c: 0xa49a8a, k: STONE });
  if (m.lod > 1) return;
  const posts = Math.max(1, Math.round(w / 2.5)),
    at = (j: number) => Math.min(a1 - 0.06, Math.max(a0 + 0.06, a0 + (j * w) / posts));
  for (let j = 0; j <= posts; j++) {
    const a = at(j);
    post(m, F, a, 0.3, 1.95);
    if (j === posts) continue;
    const b = at(j + 1),
      n = Math.round((b - a) * 6.4);
    for (const y of [0.5, 1.6]) m.bar(F(a, y, -0.16), F(b, y, -0.16), 0.026, iron);
    if (!m.lod) for (let q = 1; q < n; q++) m.bar(F(a + ((b - a) * q) / n, 0.42, -0.16), F(a + ((b - a) * q) / n, 1.8, -0.16), 0.013, iron);
  }
}
function post(m: Mesh, F: Face, a: number, y0: number, y1: number) {
  m.bar(F(a, y0, -0.16), F(a, y1, -0.16), 0.055, iron);
  if (!m.lod)
    m.turn(
      (x, z, y) => F(a + x, y1 + y, -0.16 + z),
      [
        [0.05, -0.05],
        [0.12, 0.03],
        [0.15, 0.25],
        [0.05, 0.37],
        [0, 0.45],
      ],
      6,
      iron,
    );
}
/** Two leaves of iron, always shut: a sheet below, close bars above. */
function gate(m: Mesh, F: Face, a0: number, a1: number, y: number) {
  const mid = (a0 + a1) / 2;
  for (const [a, b] of [
    [a0 + 0.06, mid - 0.02],
    [mid + 0.02, a1 - 0.06],
  ]) {
    m.slab(F, a, b, y + 0.06, y + 0.75, -0.18, -0.14, iron);
    m.quad([F(b, y + 0.06, -0.18), F(a, y + 0.06, -0.18), F(a, y + 0.75, -0.18), F(b, y + 0.75, -0.18)], iron);
    if (m.lod > 1) continue;
    for (const h of [0.8, 1.35, 1.95]) m.bar(F(a, y + h, -0.16), F(b, y + h, -0.16), 0.024, iron);
    const n = Math.max(2, Math.round((b - a) / (m.lod ? 0.4 : 0.13)));
    for (let q = 0; q <= n; q++) m.bar(F(a + ((b - a) * q) / n, y + 0.06, -0.16), F(a + ((b - a) * q) / n, y + 2.05, -0.16), q % n ? 0.013 : 0.026, iron);
  }
  if (m.lod < 2) for (const a of [a0, a1]) post(m, F, a, y - 0.1, y + 2.1);
}
export function build(lod: 0 | 1 | 2) {
  const m = new Mesh(lod);
  for (const s of SIDES) side(m, s);
  for (const s of [1, -1]) {
    tower(m, s);
    turret(m, s);
  }
  roofs(m);
  link(m);
  porch(m);
  yard(m);
  return m.data();
}
