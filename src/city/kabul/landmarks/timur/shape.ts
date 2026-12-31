/** Timur Shah's tomb in brick: eight fronts round a square hall, a flat roof, a drum of sixteen sides, a round one and a dome of sheet iron; round it the arcade and walls of the garden. Ornament only, no writing. Pure: runs in the worker. */
import { bow, Mesh, mix, plane, type Built, type Face, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { ARCADE, BASE, CORNER, FLOOR, GATE, GROUND, go, ground, MID, octagon, PLAIN, PLATFORM, YARD, toWorld, WALL } from './plan';
export { GROUND, MID };
export const BLOCKS = ['tomb', 'platform', 'river', 'school', 'walls'] as const;
type Block = (typeof BLOCKS)[number];
const TIP = 0.47,
  /** the panels lie so deep behind pillars and bands */ IN = 0.08,
  ROOF = 7.16;
/** A front with x from its middle, y over the floor `up`. */
const front = (A: P, B: P, up = FLOOR): Face & { half: number } => {
  const f = plane(A, B),
    half = f.len / 2;
  return Object.assign((x: number, y: number, d: number): V => f(x + half, y + up, d), { half });
};
/** A block on a front, from d0 out to d1. */
function slab(m: Mesh, F: Face, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, s: Skin, ends = true) {
  /* the coping is bricks on end */
  if (s === 'coping') m.quad([F(x0, y0, d1), F(x1, y0, d1), F(x1, y1, d1), F(x0, y1, d1)], [y0, x0, y0, x1, y1, x1, y1, x0], (s = 'rose'));
  else m.sheet((a, y, d) => F(a, y, d + d1), x0, x1, y0, y1, { skin: s, foot: y0 < 0.5 ? 0 : -9 });
  if (m.lod > 2 || (m.lod > 1 && d1 - d0 < 0.12)) return;
  const t = d1 - d0;
  m.quad([F(x0, y1, d1), F(x1, y1, d1), F(x1, y1, d0), F(x0, y1, d0)], [x0, 0, x1, 0, x1, t, x0, t], s);
  m.quad([F(x0, y0, d0), F(x1, y0, d0), F(x1, y0, d1), F(x0, y0, d1)], [x0, 0, x1, 0, x1, t, x0, t], s, 0.6);
  if (!ends) return;
  m.quad([F(x0, y0, d0), F(x0, y0, d1), F(x0, y1, d1), F(x0, y1, d0)], [0, y0, t, y0, t, y1, 0, y1], s, 0.85);
  m.quad([F(x1, y0, d1), F(x1, y0, d0), F(x1, y1, d0), F(x1, y1, d1)], [0, y0, t, y0, t, y1, 0, y1], s, 0.85);
}
/** A turned body: radius and height from the foot up. */
function lathe(m: Mesh, c: P, up: number, pts: [number, number][], s: Skin, seg: number, ao = 1) {
  const R = Math.max(...pts.map((p) => p[0]));
  let v = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [r0, y0] = pts[i],
      [r1, y1] = pts[i + 1],
      l = Math.hypot(r1 - r0, y1 - y0),
      nr = (y1 - y0) / l,
      ny = (r0 - r1) / l,
      ring = (r: number, y: number, w: number) =>
        Array.from({ length: seg + 1 }, (_, k) => {
          const g = (k / seg) * Math.PI * 2,
            [x, z] = [Math.sin(g), Math.cos(g)];
          return m.v([c[0] + x * r, up + y, c[1] + z * r], [x * nr, ny, z * nr], g * R, w, s, ao, up + y - GROUND, 9);
        }),
      a = ring(r0, y0, v),
      b = ring(r1, y1, v + l);
    v += l;
    for (let k = 0; k < seg; k++) m.i.push(a[k], a[k + 1], b[k + 1], a[k], b[k + 1], b[k]);
  }
}
/** The room behind an opening, and what its back wall shows. */
function room(m: Mesh, F: Face, h: Hole, low: number, holes: Hole[], s: Skin = 'dun') {
  if (m.lod > 2) return;
  m.sheet((a, y, d) => F(a, y, d - h.deep!), h.a - h.w - 0.02, h.a + h.w + 0.02, h.y - 0.02, h.y + h.h + low, {
    skin: s,
    holes: m.lod > 1 ? holes.filter((q) => q.back === 'glass' || q.back === 'wood') : holes,
    crest: (a) => h.y + h.h + (h.rise ?? 0) * bow((a - h.a) / (h.w + 0.03), h.tip) + 0.02,
    ao: 0.62,
    foot: -9,
  });
}
/** Wooden frame and bars before the panes of a window or door. */
function frame(m: Mesh, F: Face, x: number, y: number, w: number, h: number, rise: number, d: number, bars: number[], sill = 0) {
  if (m.lod > 1) return;
  const t = 0.06,
    b = (x0: number, x1: number, y0: number, y1: number) => slab(m, F, x0, x1, y0, y1, d, d + 0.05, 'teak');
  b(x - w, x - w + t, y, y + h);
  b(x + w - t, x + w, y, y + h);
  b(x - t, x + t, y, y + h);
  b(x - w, x + w, y + h - t / 2, y + h + t);
  if (sill) b(x - w, x + w, y, y + sill);
  for (const q of bars) b(x - w, x + w, y + q, y + q + 0.035);
  if (m.lod) return;
  for (const s of [-1, 1]) b(x + s * w * 0.5 - 0.02, x + s * w * 0.5 + 0.02, y + sill, y + h + rise * bow(0.5, TIP) - 0.03);
}
const arch = (a: number, y: number, w: number, h: number, rise: number, deep: number, back?: Skin | null, door?: boolean): Hole => ({
  a,
  y,
  w,
  h,
  rise,
  deep,
  back,
  door,
  tip: TIP,
});
const panel = (a: number, y: number, w: number, h: number): Hole => ({ a, y, w, h, deep: 0.08, back: 'rose' });
/** Parapet with sunk panels, a soldier course on top, its inner side down to the roof. */
function parapet(m: Mesh, F: Face, x0: number, x1: number, top: number, holes: Hole[], step = false) {
  const L = m.lod,
    b = 0.35;
  m.sheet(F, x0, x1, 7.6, top, { skin: 'rose', holes: L > 1 ? [] : holes, foot: -9 });
  if (L < 3) slab(m, F, x0, x1, top - 0.2, top, 0, 0.035, 'coping');
  m.sheet((a, y, d) => F(x0 + x1 - a, y, -b - d), x0, x1, ROOF - 0.1, top, { skin: 'dun', foot: -9, ao: 0.85 });
  m.quad([F(x0, top, 0), F(x1, top, 0), F(x1, top, -b), F(x0, top, -b)], [0, 0, x1 - x0, 0, x1 - x0, b, 0, b], 'coping');
  if (!step) return;
  for (const [x, s] of [
    [x0, 1],
    [x1, -1],
  ])
    m.quad(
      s > 0 ? [F(x, 8.3, -b), F(x, 8.3, 0), F(x, top, 0), F(x, top, -b)] : [F(x, 8.3, 0), F(x, 8.3, -b), F(x, top, -b), F(x, top, 0)],
      [0, 0, b, 0, b, 0.6, 0, 0.6],
      'rose',
    );
}
/** The outer bays of every front: a blind arch below, a sunk frame, a deep niche above. x: middle, w: half the bay, n: half the opening. */
const bay = (x: number, n: number): Hole[] => [arch(x, 0.02, n, 1.9, 0.75, 0.07, 'rose'), arch(x, 4, n, 2.2, 0.75, 1.25, null, true)];
function side(m: Mesh, F: Face, x: number, w: number, n: number) {
  const L = m.lod,
    up = bay(x, n)[1],
    s = Math.sign(x);
  room(m, F, { ...up, deep: 1.25 + IN }, 0, [arch(x - s * n * 0.18, 4.05, 0.52, 1.35, 0.2, 0.28, 'glass')]);
  frame(m, F, x - s * n * 0.18, 4.05, 0.52, 1.1, 0.25, -1.25 - IN - 0.26, [0.4, 0.75], 0.12);
  if (L > 2) return;
  slab(m, F, x - w, x + w, 3.78, 4, -IN, 0.05, 'rose');
  slab(m, F, x - w, x + w, 2.72, 2.88, -IN, 0, 'rose');
  if (L) return;
  /* the sunk frame with its lobed upper edge */
  const f = 0.13;
  slab(m, F, x - w, x - w + f, 2.88, 3.78, -IN, -0.02, 'rose');
  slab(m, F, x + w - f, x + w, 2.88, 3.78, -IN, -0.02, 'rose');
  const lobes = 4,
    g = (w - f) / lobes;
  m.sheet((a, y, d) => F(a, y, d - 0.02), x - w + f, x + w - f, 3.2, 3.78, {
    skin: 'rose',
    step: g / 3,
    foot: -9,
    base: (a) => {
      const t = Math.abs(a - x) / (w - f),
        q = ((t * lobes) % 1) - 0.5;
      return 3.66 - 0.3 * t ** 3 + 0.09 * (1 - 4 * q * q) - 0.08;
    },
  });
}
function bands(m: Mesh, F: Face, half: number) {
  slab(m, F, -half, half, 7.1, 7.52, -IN, 0, 'rose', false);
  slab(m, F, -half, half, 7.52, 7.68, -IN, 0.07, 'coping', false);
}
const pillars = (m: Mesh, F: Face, l: [number, number][]) =>
  m.lod < 3 && l.forEach(([a, b]) => [-1, 1].forEach((s) => slab(m, F, Math.min(s * a, s * b), Math.max(s * a, s * b), 0, 7.1, -IN, 0, 'rose')));
/** An iron fence with a shut gate across a niche: the tomb is closed. */
function grille(m: Mesh, F: Face, w: number) {
  const L = m.lod,
    d = -0.3,
    n = Math.round((2 * w) / (L < 2 ? 0.13 : 0.3)),
    rail = (y: number) => slab(m, F, -w, w, y, y + 0.05, d - 0.03, d + 0.03, 'dark', false);
  if (L > 2) return;
  for (let i = 1; i < n; i++) {
    const x = -w + (i * 2 * w) / n,
      q = 0.011,
      y = 2.32 + (L ? 0 : 0.1 * (i % 2));
    for (const s of [1, -1]) m.quad([F(x - s * q, 0.06, d + s * q), F(x + s * q, 0.06, d + s * q), F(x + s * q, y, d + s * q), F(x - s * q, y, d + s * q)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
    if (L) continue;
    for (const s of [1, -1]) m.quad([F(x + s * q, 0.06, d + s * q), F(x + s * q, 0.06, d - s * q), F(x + s * q, y, d - s * q), F(x + s * q, y, d + s * q)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
  }
  if (L > 1) return;
  for (const y of [0.1, 1.05, 2.18]) rail(y);
  for (const x of [-w + 0.04, -0.95, -0.03, 0.03, 0.95, w - 0.04]) slab(m, F, x - 0.035, x + 0.035, 0, Math.abs(x) < 0.1 ? 2.3 : 2.5, d - 0.04, d + 0.04, 'dark');
  slab(m, F, -0.14, 0.14, 0.98, 1.22, d - 0.05, d + 0.05, 'dark');
}
/** One of the four main fronts with its tall niche. */
function main(m: Mesh, F: Face & { half: number }) {
  const H = F.half,
    big = arch(0, 0, 3.3, 4.6, 2.35, 3.4, m.lod > 2 ? 'dun' : null, true),
    B: Face = (a, y, d) => F(a, y, d - IN);
  m.sheet(B, -H, H, 0, 7.52, { skin: 'rose', holes: [big, ...bay(-5.08, 0.86), ...bay(5.08, 0.86)] });
  pillars(m, F, [
    [3.4, 4.1],
    [6.05, H],
  ]);
  for (const x of [-5.08, 5.08]) side(m, F, x, 0.98, 0.86);
  bands(m, F, H);
  const door = arch(0, 0, 0.88, 2.4, 0.6, 0.85, 'glass'),
    win = arch(0, 3.65, 0.88, 1.2, 0.6, 0.12, 'glass'),
    D = -3.4 - IN;
  room(m, F, { ...big, deep: 3.4 + IN }, 0, [
    door,
    win,
    ...[-1, 1].flatMap((s) => [
      arch(s * 2.65, 0, 0.52, 1.6, 0.1, 0.35, 'tin'),
      arch(s * 2.65, 2.05, 0.57, 0.65, 0.42, 0.1, 'dun'),
      arch(s * 1.5, 1.82, 0.19, 0.3, 0.17, 0.35, 'dark'),
    ]),
  ]);
  if (m.lod < 2) {
    slab(m, F, -1, 1, 3.32, 3.55, D, D + 0.1, 'dun');
    frame(m, F, 0, 0, 0.88, 1.75, 1.1, D - 0.83, [0.85, 1.25], 0.55);
    frame(m, F, 0, 3.65, 0.88, 1.2, 0.6, D - 0.1, [0.75], 0.36);
  }
  grille(m, F, 3.3);
  parapet(m, F, -H, -4, 8.42, [panel(-5.08, 7.8, 0.95, 0.4)]);
  parapet(m, F, 4, H, 8.42, [panel(5.08, 7.8, 0.95, 0.4)]);
  parapet(m, F, -4, 4, 8.97, [panel(0, 7.82, 3.34, 0.85)], true);
}
/** One of the four narrower fronts: a wide niche on each storey. */
function narrow(m: Mesh, F: Face & { half: number }) {
  const H = F.half,
    L = m.lod,
    low = arch(0, 0, 2.1, 2.1, 1.4, 2.5, L > 2 ? 'dark' : null, true),
    up = arch(0, 4, 2.1, 1.65, 1.25, 2.9, L > 2 ? 'dark' : null, true),
    B: Face = (a, y, d) => F(a, y, d - IN);
  m.sheet(B, -H, H, 0, 7.52, { skin: 'rose', holes: [low, up, ...bay(-4.42, 0.82), ...bay(4.42, 0.82)] });
  pillars(m, F, [
    [2.35, 3.45],
    [5.35, H],
  ]);
  for (const x of [-4.42, 4.42]) side(m, F, x, 0.95, 0.82);
  if (L < 3) slab(m, F, -2.35, 2.35, 3.78, 4, -IN, 0.05, 'rose');
  bands(m, F, H);
  room(m, F, { ...low, deep: 2.5 + IN }, 0, [
    arch(-1.25, 1.1, 0.42, 0.75, 0.3, 0.2, 'dun'),
    arch(0, 1.1, 0.42, 0.75, 0.3, 0.2, 'dun'),
    arch(1.25, 0, 0.45, 1.5, 0.3, 0.5, 'dark'),
  ]);
  room(m, F, { ...up, deep: 2.9 + IN }, 0, [arch(0.7, 4, 0.55, 1.6, 0.35, 0.2, 'glass')]);
  frame(m, F, 0.7, 4, 0.55, 1.35, 0.6, -2.9 - IN - 0.18, [0.8, 1.1], 0.5);
  grille(m, F, 2.1);
  parapet(m, F, -H, H, 8.42, [panel(-4.42, 7.8, 0.92, 0.4), panel(0, 7.8, 2.8, 0.4), panel(4.42, 7.8, 0.92, 0.4)]);
}
/** A bundle of shafts on a turned foot at a corner, a lantern with a small dome on top. */
function shaft(m: Mesh, c: P) {
  const L = m.lod,
    seg = [12, 8, 6, 4][L],
    f = FLOOR;
  m.seed += 7;
  if (L < 2) {
    const foot: [number, number][] = [
      [0.26, 0],
      [0.26, 0.14],
      [0.17, 0.24],
      [0.16, 0.4],
      [0.27, 0.6],
      [0.21, 0.76],
      [0.17, 0.92],
    ];
    lathe(m, c, f, foot, 'rose', seg);
    for (const g of [0, 1, 2]) {
      const q: P = [c[0] + Math.sin(g * 2.09) * 0.11, c[1] + Math.cos(g * 2.09) * 0.11];
      lathe(m, q, f, [[0.12, 0.9], [0.12, 8.55]], 'rose', L ? 5 : 8); // prettier-ignore
    }
  } else lathe(m, c, f, [[0.22, 0], [0.22, 8.5]], 'rose', seg); // prettier-ignore
  const top: [number, number][] = [
    [0.2, 8.45],
    [0.37, 8.62],
    [0.37, 8.72],
    [0.3, 8.74],
  ];
  lathe(m, c, f, top, 'rose', seg);
  if (L < 2) {
    lathe(m, c, f, [[0.2, 8.72], [0.2, 9.15]], 'dark', seg); // prettier-ignore
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * Math.PI * 2;
      lathe(m, [c[0] + Math.sin(g) * 0.28, c[1] + Math.cos(g) * 0.28], f, [[0.055, 8.72], [0.055, 9.15]], 'rose', 4); // prettier-ignore
    }
  } else lathe(m, c, f, [[0.28, 8.7], [0.28, 9.15]], 'rose', seg, 0.6); // prettier-ignore
  const cap: [number, number][] = [
    [0.26, 9.1],
    [0.37, 9.14],
    [0.37, 9.24],
    [0.31, 9.3],
    [0.37, 9.36],
    [0.35, 9.5],
    [0.24, 9.7],
    [0.07, 9.86],
    [0.03, 9.9],
  ];
  lathe(m, c, f, L > 1 ? cap.filter((_, i) => i !== 2 && i !== 3 && i !== 5) : cap, 'rose', seg);
  if (L < 2) lathe(m, c, f, [[0.03, 9.88], [0.08, 9.96], [0.06, 10.03], [0, 10.12]], 'cream', 6); // prettier-ignore
}
/** Sheet iron on 54 rows of battens. */
const DOME: [number, number][] = [
  [8.6, 17],
  [8.5, 17.35],
  [8.27, 17.9],
  [7.72, 18.75],
  [6.95, 19.65],
  [5.95, 20.6],
  [4.85, 21.5],
  [3.6, 22.4],
  [2.3, 23.12],
  [1.1, 23.6],
  [0.45, 23.8],
];
function top(m: Mesh) {
  const L = m.lod,
    seg = [54, 36, 27, 16][L],
    f = FLOOR,
    ring = (h: number): P[] =>
      Array.from({ length: 16 }, (_, i) => {
        const g = -((i + 0.5) / 16) * Math.PI * 2,
          r = h / Math.cos(Math.PI / 16);
        return toWorld(Math.sin(g) * r, -Math.cos(g) * r);
      }),
    body = ring(9.48),
    band = ring(9.83),
    lip = ring(9.9);
  m.seed += 41;
  for (let i = 0; i < 16; i++) {
    const j = (i + 1) % 16,
      F = front(body[i], body[j]),
      G = front(band[i], band[j]),
      K = front(lip[i], lip[j]),
      H = F.half,
      open = i % 4 === 3;
    m.sheet(F, -H, H, ROOF - 0.05, 11.7, { skin: 'dun', holes: L > 1 ? [] : [arch(0, 7.45, 1.05, 2.35, 0.7, 0.09, open ? null : 'dun')] });
    if (open) {
      if (L < 2) m.sheet((a, y, d) => F(a, y, d - 0.09), -1.06, 1.06, 7.44, 10.6, { skin: 'dun', ao: 0.85, holes: [arch(0, 7.45, 0.45, 1.15, 0.5, 0.35, 'glass')] });
      frame(m, F, 0, 7.45, 0.45, 1.15, 0.5, -0.42, [0.4, 0.8]);
      if (L === 2) slab(m, F, -0.45, 0.45, 7.3, 8.9, 0, 0.02, 'dark');
    }
    if (L < 2) {
      slab(m, F, -H - 0.01, H + 0.01, 11.28, 11.38, 0, 0.05, 'dun', false);
      m.quad([F(-H - 0.07, 7.17, 0.35), F(H + 0.07, 7.17, 0.35), F(H, 7.5, 0), F(-H, 7.5, 0)], [0, 0, 1, 0, 1, 0.4, 0, 0.4], 'cream');
    }
    m.sheet(G, -G.half, G.half, 11.7, 13.12, { skin: 'dun', foot: -9, lid: 14.2 });
    m.quad([F(-H, 11.6, 0), F(H, 11.6, 0), G(G.half, 11.72, 0), G(-G.half, 11.72, 0)], [0, 0, 1, 0, 1, 0.4, 0, 0.4], 'dun', 0.6);
    slab(m, K, -K.half, K.half, 13.08, 13.3, -0.1, 0.03, 'coping', false);
  }
  m.flat(lip, f + 13.3, 'pave', 0.9);
  const R = 8.2,
    U = Math.PI * 2 * R,
    face: Face = (a, y, d) => [MID[0] + Math.sin(a / R) * (R + d), f + y, MID[1] + Math.cos(a / R) * (R + d)],
    south = (12.7 * Math.PI) / 180;
  m.sheet(face, 0, U, 13.25, 15.75, { skin: 'dun', step: U / seg, foot: -9, holes: L < 2 ? [arch(south * R, 13.7, 0.32, 0.95, 0.4, 0.5, 'dark')] : [] });
  const neck: [number, number][] = L < 2 ? [[8.2, 15.72], [8.27, 15.75], [8.27, 15.86], [8.35, 15.88], [8.35, 15.98], [8.44, 16], [8.44, 16.12], [8.5, 16.14], [8.5, 17.12]] : [[8.2, 15.72], [8.5, 16.1], [8.5, 17.1]]; // prettier-ignore
  lathe(m, MID, f, neck, 'dun', seg);
  /* smooth: every point of the shell has the slope between its neighbours */
  const D = L > 2 ? DOME.filter((_, i) => i % 2 === 0) : L > 1 ? DOME.filter((_, i) => i !== 1 && i !== 3) : DOME,
    slope = D.map((_, i) => {
      const a = D[Math.max(0, i - 1)],
        b = D[Math.min(D.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    }),
    at = (k: number, i: number, out = 0): V => {
      const g = (k / seg) * Math.PI * 2;
      return [MID[0] + Math.sin(g) * (D[i][0] + out * slope[i][0]), f + D[i][1] + out * slope[i][1], MID[1] + Math.cos(g) * (D[i][0] + out * slope[i][0])];
    },
    rows = D.map((_, i) =>
      Array.from({ length: seg + 1 }, (_, k) => {
        const g = (k / seg) * Math.PI * 2;
        return m.v(at(k, i), [Math.sin(g) * slope[i][0], slope[i][1], Math.cos(g) * slope[i][0]], k + 0.01, i * 0.9, 'zinc');
      }),
    );
  for (let i = 0; i + 1 < D.length; i++)
    for (let k = 0; k < seg; k++) {
      const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]];
      m.i.push(a, b, c, a, c, d);
    }
  if (L < 2)
    for (let k = 0; k < 54; k++)
      for (let i = 0; i + 1 < D.length; i++) {
        const u = (k * seg) / 54,
          w = (r: number) => ((0.045 / Math.max(0.6, r)) * seg) / (Math.PI * 2),
          [p, q] = [w(D[i][0]), w(D[i + 1][0])];
        m.quad([at(u - p, i, 0.055), at(u + p, i, 0.055), at(u + q, i + 1, 0.055), at(u - q, i + 1, 0.055)], [0, 0, 1, 0, 1, 1, 0, 1], 'zinc');
        if (L) continue;
        m.quad([at(u + p, i, 0.055), at(u + p, i), at(u + q, i + 1), at(u + q, i + 1, 0.055)], [0, 0, 1, 0, 1, 1, 0, 1], 'zinc', 0.5);
        m.quad([at(u - p, i), at(u - p, i, 0.055), at(u - q, i + 1, 0.055), at(u - q, i + 1)], [0, 0, 1, 0, 1, 1, 0, 1], 'zinc', 0.5);
      }
  if (L < 3) {
    lathe(m, MID, f, [[0.62, 23.72], [0.5, 23.9], [0.14, 24.12], [0.09, 24.45], [0.2, 24.5], [0.34, 24.7], [0.34, 24.82], [0.18, 25], [0.06, 25.1], [0.05, 25.35], [0, 25.5]], 'tin', L ? 7 : 14); // prettier-ignore
  }
  /* little houses over the stairs to the roof, one of them a slope */
  if (L > 2) return;
  for (const [i, g] of [45, 135, 225, 315].entries()) {
    const a = (g * Math.PI) / 180,
      o: P = [Math.sin(a), -Math.cos(a)],
      p = (s: number, d: number) => toWorld(o[0] * d + o[1] * s, o[1] * d - o[0] * s);
    if (i === 1) {
      const [A, B, E, G] = [p(-0.75, 9.3), p(0.75, 9.3), p(0.75, 12.6), p(-0.75, 12.6)],
        v = (q: P, y: number): V => [q[0], f + y, q[1]];
      m.quad([v(G, 7.35), v(E, 7.35), v(B, 9.1), v(A, 9.1)], [0, 0, 1.5, 0, 1.5, 3.7, 0, 3.7], 'coping');
      m.quad([v(A, 7.1), v(G, 7.1), v(G, 7.35), v(A, 9.1)], [0, 0, 3.3, 0, 3.3, 0.3, 0, 2], 'dun', 0.9);
      m.quad([v(E, 7.1), v(B, 7.1), v(B, 9.1), v(E, 7.35)], [0, 0, 3.3, 0, 3.3, 2, 0, 0.3], 'dun', 0.9);
      m.quad([v(G, 7.1), v(E, 7.1), v(E, 7.35), v(G, 7.35)], [0, 0, 1.5, 0, 1.5, 0.3, 0, 0.3], 'dun', 0.9);
      continue;
    }
    /* a door in a round gable, seen from the side */
    const F = front(p(1.35, 13.3), p(1.35, 11.1)),
      n = L ? 4 : 8,
      r = F.half,
      b = 2.7,
      crown = (t: number): [number, number] => [-Math.cos(t) * r, 8.1 + Math.sin(t) * 0.8];
    m.sheet(F, -r, r, ROOF - 0.05, 8.9, { skin: 'dun', step: r / 4, foot: -9, crest: (x) => 8.1 + 0.8 * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)), holes: [arch(0, ROOF, 0.45, 0.95, 0.3, 0.12, 'wood')] });
    m.sheet((x, y, d) => F(-x, y, -b - d), -r, r, ROOF - 0.05, 8.9, { skin: 'dun', step: r / 4, foot: -9, crest: (x) => 8.1 + 0.8 * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) });
    for (const s of [-1, 1])
      m.quad(s < 0 ? [F(-r, 7.1, -b), F(-r, 7.1, 0), F(-r, 8.1, 0), F(-r, 8.1, -b)] : [F(r, 7.1, 0), F(r, 7.1, -b), F(r, 8.1, -b), F(r, 8.1, 0)], [0, 0, b, 0, b, 1, 0, 1], 'dun', 0.9);
    for (let k = 0; k < n; k++) {
      const [x0, y0] = crown((k / n) * Math.PI),
        [x1, y1] = crown(((k + 1) / n) * Math.PI);
      m.quad([F(x0, y0, 0), F(x1, y1, 0), F(x1, y1, -b), F(x0, y0, -b)], [x0, 0, x1, 0, x1, b, x0, b], 'pave');
    }
  }
}
function tomb(m: Mesh) {
  const c = octagon(WALL.h, WALL.m).map(([x, z]) => toWorld(x, z));
  c.forEach((A, i) => {
    m.seed += 31;
    (i % 2 ? narrow : main)(m, front(A, c[(i + 1) % 8]));
    shaft(m, A);
  });
  m.flat(
    octagon(WALL.h - 0.2, WALL.m - 0.1).map(([x, z]) => toWorld(x, z)),
    FLOOR + ROOF,
    'pave',
    0.95,
  );
  /* shadows are cast by faces turned away from the sun: a ceiling keeps it out of the hollow house */
  if (m.lod === 2) {
    const q = c.map(([x, z]) => m.v([x, FLOOR + ROOF - 0.12, z], [0, -1, 0], x, z, 'dark'));
    for (let i = 1; i < 7; i++) m.i.push(q[0], q[i + 1], q[i]);
  }
  top(m);
}
/** Steps between two cheeks: from A up to B, w wide. */
function flight(m: Mesh, A: P, B: P, w: number, y0: number, y1: number, n: number) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]),
    u: P = [(B[0] - A[0]) / l, (B[1] - A[1]) / l],
    at = (a: number, d: number, y: number): V => {
      const q = toWorld(A[0] + u[0] * a - u[1] * d, A[1] + u[1] * a + u[0] * d);
      return [q[0], FLOOR + y, q[1]];
    },
    h = w / 2;
  if (m.lod > 1) {
    m.quad([at(0, -h, y0), at(0, h, y0), at(l, h, y1), at(l, -h, y1)], [0, 0, w, 0, w, l, 0, l], 'slab');
    return;
  }
  for (let i = 0; i < n; i++) {
    const a = (i * l) / n,
      b = ((i + 1) * l) / n,
      p = mix(y0, y1, i / n),
      q = mix(y0, y1, (i + 1) / n);
    m.quad([at(a, -h, p), at(a, h, p), at(a, h, q), at(a, -h, q)], [0, 0, w, 0, w, q - p, 0, q - p], 'rose', 0.75);
    m.quad([at(a, -h, q), at(a, h, q), at(b, h, q), at(b, -h, q)], [0, a, w, a, w, b, 0, b], 'slab');
  }
}
/** The marble foot of the walls, the platform with its steps, the way down to the crypt. */
function platform(m: Mesh) {
  const L = m.lod,
    up = (y: number) => FLOOR + y,
    { h, m: q } = BASE,
    s = 1.55,
    d = 2.2,
    low = GROUND - FLOOR - 0.5,
    world = (l: P[]) => l.map(([x, z]) => toWorld(x, z)),
    /* gaps for the steps: north, west, south, east */ rim: P[] = [
      [q, -h], [s, -h], [s, -h + d], [-s, -h + d], [-s, -h], [-q, -h],
      [-h, -q], [-h, -3.1], [-h + d, -3.1], [-h + d, 5.8], [-h, 5.8], [-h, q],
      [-q, h], [-3.7, h], [-3.7, 19.7], [-3, 19.7], [-3, 16.3], [3, 16.3], [3, 19.7], [3.7, 19.7], [3.7, h], [q, h],
      [h, q], [h, s], [h - d, s], [h - d, -s], [h, -s], [h, -q],
    ], // prettier-ignore
    P = world(rim);
  m.seed += 11;
  P.forEach((A, i) => {
    const B = P[(i + 1) % P.length],
      F = front(A, B);
    m.sheet(F, -F.half, F.half, low, PLATFORM - 0.14, { skin: 'rose', foot: GROUND - FLOOR + 0.1 });
    m.sheet((a, y, e) => F(a, y, e + 0.04), -F.half - 0.03, F.half + 0.03, PLATFORM - 0.14, PLATFORM, { skin: 'white' });
    if (L < 3) {
      const w = 0.42,
        y = PLATFORM + 0.012;
      m.quad([F(-F.half - 0.03, y, 0.04), F(F.half + 0.03, y, 0.04), F(F.half, y, -w), F(-F.half, y, -w)], [0, 0, 1, 0, 1, 1, 0, 1], 'white');
    }
  });
  m.flat(P, up(PLATFORM), 'slab');
  /* plinth */
  const w = world(octagon(WALL.h + 0.42, WALL.m + 0.17)),
    v = world(octagon(WALL.h + 0.52, WALL.m + 0.21)),
    y0 = L > 2 ? PLATFORM : low;
  w.forEach((A, i) => {
    const F = front(A, w[(i + 1) % 8]),
      G = front(v[i], v[(i + 1) % 8]);
    m.sheet(F, -F.half, F.half, y0, -0.3, { skin: 'brown', foot: PLATFORM });
    m.sheet(F, -F.half, F.half, -0.16, 0, { skin: 'white' });
    m.sheet(G, -G.half, G.half, -0.32, -0.16, { skin: 'white' });
    m.quad([G(-G.half, -0.16, 0), G(G.half, -0.16, 0), F(F.half, -0.16, 0), F(-F.half, -0.16, 0)], [0, 0, 1, 0, 1, 1, 0, 1], 'white');
    m.quad([F(-F.half, 0, 0), F(F.half, 0, 0), F(F.half - 0.2, 0, -0.55), F(-F.half + 0.2, 0, -0.55)], [0, 0, 1, 0, 1, 1, 0, 1], 'white');
  });
  m.flat(world(octagon(WALL.h, WALL.m)), up(-0.005), 'pave', 0.8);
  const g = GROUND - FLOOR;
  flight(m, [0, -h], [0, -h + d], 2 * s, g, PLATFORM, 4);
  flight(m, [h, 0], [h - d, 0], 2 * s, g, PLATFORM, 4);
  flight(m, [-h + d / 2, -1.6], [-h + d / 2, -3.1], d, g, PLATFORM, 4);
  flight(m, [-h + d / 2, 1.6], [-h + d / 2, 5.8], d, g, PLATFORM, L < 2 ? 1 : 4);
  flight(m, [1.5, 21.5], [3.7, 21.5], 3.6, g, PLATFORM, 4);
  flight(m, [-1.5, 21.5], [-3.7, 21.5], 3.6, g, PLATFORM, 4);
  /* up to the doors: four steps on the other fronts, a landing with steps on its sides in the south, over the door of the crypt */
  for (const a of [0, 1, 3]) {
    const c = [[0, -1], [1, 0], [0, 1], [-1, 0]][a]; // prettier-ignore
    flight(m, [c[0] * 17.75, c[1] * 17.75], [c[0] * 16.5, c[1] * 16.5], 2.4, PLATFORM, 0, 4);
    if (L > 2) continue;
    const o = world([[c[0] * 17.75 + c[1] * 1.2, c[1] * 17.75 - c[0] * 1.2], [c[0] * 16.5 + c[1] * 1.2, c[1] * 16.5 - c[0] * 1.2], [c[0] * 17.75 - c[1] * 1.2, c[1] * 17.75 + c[0] * 1.2], [c[0] * 16.5 - c[1] * 1.2, c[1] * 16.5 + c[0] * 1.2]]), // prettier-ignore
      V = (p: P, y: number): V => [p[0], up(y), p[1]];
    m.quad([V(o[1], PLATFORM), V(o[0], PLATFORM), V(o[0], PLATFORM + 0.16), V(o[1], 0)], [0, 0, 1.2, 0, 1.2, 0.1, 0, 0.6], 'rose', 0.9);
    m.quad([V(o[2], PLATFORM), V(o[3], PLATFORM), V(o[3], 0), V(o[2], PLATFORM + 0.16)], [0, 0, 1.2, 0, 1.2, 0.6, 0, 0.1], 'rose', 0.9);
  }
  const box = world([[3, 16.3], [-3, 16.3], [-3, 19.7], [3, 19.7]]), // prettier-ignore
    S = front(box[2], box[3]);
  m.flat(box, up(0), 'slab');
  m.sheet(S, -S.half, S.half, low, 0, { skin: 'rose', holes: [arch(0, g, 0.86, 0.8, 0.35, 0.5, 'wood')] });
  for (const [a, b] of [[1, 2], [3, 0]]) { const F = front(box[a], box[b]); m.sheet(F, -F.half, F.half, low, 0, { skin: 'rose' }); } // prettier-ignore
  flight(m, [4.1, 18], [3, 18], 3.4, PLATFORM, 0, 4);
  flight(m, [-4.1, 18], [-3, 18], 3.4, PLATFORM, 0, 4);
  /* cheeks of the ramp and the sunk way */
  if (L < 3)
    for (const [A, B] of [
      [[1.5, 19.7], [1.5, h]],
      [[-1.5, 19.7], [-1.5, h]],
    ] as [P, P][]) {
      const F = front(...(world(A[0] > 0 ? [A, B] : [B, A]) as [P, P]));
      slab(m, F, -F.half, F.half, low, g + 0.06, -0.12, 0, 'white');
    }
}
/** A piece of the arcade: a wall with one opening for each bay on its outer side, and round arches on pillars before it, on the side of the garden. */
function arcade(m: Mesh, A: P, B: P, lattice: boolean) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
    L = m.lod,
    n = Math.max(1, Math.round(len / 3.9)),
    b = len / n,
    top = 3.9,
    r = 1.45;
  for (let i = 0; i < n; i++) {
    const p = go(A, B, i * b),
      q = go(A, B, (i + 1) * b),
      g = ground(go(A, B, (i + 0.5) * b, -1)),
      out = front(q, p, g),
      H = out.half;
    m.seed += 5;
    /* outside: a sunk field between flat pillars */
    const lace = (step: number, w: number): Hole[] => {
      const o: Hole[] = [];
      for (let y = 0.95, k = 0; y < 2.75; y += step, k++)
        for (let x = -r + 0.2 + (k & 1 ? step * 0.55 : 0); x < r - 0.12; x += step * 1.1) {
          const roof = 1.75 + 1.1 * bow((Math.abs(x) + w) / r, TIP);
          if (y + w * 2.4 < roof) o.push({ a: x, y, w, h: w * 2.4, deep: 0.22, back: null });
        }
      return o;
    };
    if (lattice && L < 2) {
      const back: Face = (a, y, d) => out(a, y, d - 0.25);
      m.sheet((a, y, d) => out(a, y, d - IN), -H - 0.01, H + 0.01, -0.8, top, { skin: 'rose', holes: [{ ...arch(0, 0.75, r, 1, 1.1, 0.17, null, true) }], foot: 0 });
      m.sheet(back, -r - 0.01, r + 0.01, 0.74, 2.9, { skin: 'rose', holes: lace(L ? 0.44 : 0.29, L ? 0.12 : 0.075), ao: 0.8, foot: 0 });
      m.sheet((a, y, d) => out(-a, y, -0.47 - d), -H - 0.01, H + 0.01, -0.2, 3.04, { skin: 'rose', holes: lace(L ? 0.44 : 0.29, L ? 0.12 : 0.075), ao: 0.6, foot: 0 });
    } else {
      m.sheet((a, y, d) => out(a, y, d - IN), -H - 0.01, H + 0.01, -0.8, top, { skin: 'rose', holes: lattice ? [arch(0, 0.75, r, 1, 1.1, 0.17, 'dark')] : [], foot: 0 });
      if (L < 3) m.sheet((a, y, d) => out(-a, y, -0.47 - d), -H - 0.01, H + 0.01, -0.2, 3.04, { skin: 'rose', ao: 0.6, foot: 0, holes: L < 2 ? [arch(0, 0.4, 0.75, 1.3, 0.6, 0.12, 'rose')] : [] });
    }
    if (L < 3) {
      for (const s of [-1, 1]) slab(m, out, Math.min(s * (H - 0.33), s * H), Math.max(s * (H - 0.33), s * (H + 0.01)), -0.8, top, -IN, 0, 'rose');
      slab(m, out, -H, H, 3.2, top, -IN, 0, 'rose', false);
      slab(m, out, -H, H, 3.62, 3.72, 0, 0.05, 'coping', false);
    }
    /* the side of the garden */
    const F: Face = (a, y, d) => out(-a, y, -ARCADE - d);
    m.sheet(F, -H - 0.01, H + 0.01, -0.8, top, { skin: 'rose', holes: [{ ...arch(0, 0.1, r + 0.1, 1.75, 1.05, 0.5, L > 2 ? 'dark' : null, true) }], foot: 0 });
    if (L < 3) {
      m.sheet((a, y, d) => out(a, y, -ARCADE + 0.5 + d), -H, H, 0.1, 3.05, { skin: 'rose', holes: [arch(0, 0.1, r + 0.1, 1.75, 1.05, 0.1, null, true)], ao: 0.6, foot: 0 });
      const S = (a: number, y: number, d: number) => F(a, y, d);
      for (const s of [-1, 1]) slab(m, F, Math.min(s * (H - 0.2), s * H), Math.max(s * (H - 0.2), s * H), -0.5, top, 0, 0.07, 'rose');
      m.quad([S(-H, 0.1, 0), S(H, 0.1, 0), S(H, 0.1, -ARCADE + 0.4), S(-H, 0.1, -ARCADE + 0.4)], [0, 0, b, 0, b, 1.8, 0, 1.8], 'pave', 0.75);
      m.quad([S(H, 3.03, 0), S(-H, 3.03, 0), S(-H, 3.03, -ARCADE + 0.4), S(H, 3.03, -ARCADE + 0.4)], [0, 0, b, 0, b, 1.8, 0, 1.8], 'dun', 0.4);
      /* bricks laid aslant along the edge of the roof */ slab(m, F, -H, H, top - 0.12, top + 0.05, 0, 0.12, 'coping', false);
    }
    const y = top + (L < 3 ? 0.05 : 0);
    m.quad([out(-H, y, 0), out(H, y, 0), out(H, y, -ARCADE), out(-H, y, -ARCADE)], [0, 0, b, 0, b, ARCADE, 0, ARCADE], 'pave');
    if (i === 0 || i === n - 1)
      for (const s of i === 0 && n === 1 ? [1, -1] : [i === 0 ? 1 : -1]) {
        const c = (y: number, d: number) => out(s * H, y, d);
        m.quad(s > 0 ? [c(-0.8, 0), c(-0.8, -ARCADE), c(y, -ARCADE), c(y, 0)] : [c(-0.8, -ARCADE), c(-0.8, 0), c(y, 0), c(y, -ARCADE)], [0, 0, ARCADE, 0, ARCADE, 4.7, 0, 4.7], 'rose', 0.9);
      }
  }
}
/** A higher bay with an arch one walks through. */
function portal(m: Mesh, A: P, B: P, deep: number, top: number, w: number) {
  const g = ground(A),
    out = front(B, A, g),
    H = out.half,
    rise = w * 0.75,
    hole = arch(0, 0, w, top - 1.15 - rise, rise, deep, null, true);
  m.seed += 9;
  m.sheet(out, -H, H, -0.8, top, { skin: 'rose', holes: [hole], foot: 0 });
  m.sheet((a, y, d) => out(-a, y, -deep - d), -H, H, -0.8, top, { skin: 'rose', holes: [{ ...hole, deep: 0.01 }], foot: 0 });
  for (const s of [-1, 1]) {
    const c = (y: number, d: number) => out(s * H, y, d);
    m.quad(s > 0 ? [c(-0.8, 0), c(-0.8, -deep), c(top, -deep), c(top, 0)] : [c(-0.8, -deep), c(-0.8, 0), c(top, 0), c(top, -deep)], [0, 0, deep, 0, deep, top, 0, top], 'rose', 0.9);
  }
  m.quad([out(-H, top, 0), out(H, top, 0), out(H, top, -deep), out(-H, top, -deep)], [0, 0, H, 0, H, deep, 0, deep], 'pave');
  if (m.lod > 2) return;
  for (const F of [out, ((a, y, d) => out(-a, y, -deep - d)) as Face]) {
    for (const s of [-1, 1]) slab(m, F, Math.min(s * (H - 0.6), s * H), Math.max(s * (H - 0.6), s * H), -0.8, top - 0.7, 0, 0.08, 'rose');
    slab(m, F, -H, H, top - 0.75, top - 0.62, 0, 0.12, 'coping');
    slab(m, F, -H, H, top - 0.14, top + 0.04, 0, 0.1, 'coping');
  }
}
/** A plain brick wall with blind arches on both sides under a pale coping. */
function plain(m: Mesh, A: P, B: P, top = 3) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
    n = Math.max(1, Math.round(len / 3.9)),
    L = m.lod;
  for (let i = 0; i < n; i++) {
    const p = go(A, B, (i * len) / n),
      q = go(A, B, ((i + 1) * len) / n),
      out = front(q, p, ground(go(A, B, ((i + 0.5) * len) / n, -1))),
      H = out.half,
      back: Face = (a, y, d) => out(-a, y, -PLAIN - d),
      holes = L < 2 && H > 1.4 ? [arch(0, 0.15, Math.min(1.35, H - 0.4), 1.3, 0.8, 0.12, 'rose')] : [];
    m.seed += 5;
    m.sheet(out, -H, H, -1, top, { skin: 'rose', holes, foot: 0 });
    m.sheet(back, -H, H, -1, top, { skin: 'rose', holes, foot: 0 });
    for (const F of [out, back]) if (L < 2) slab(m, F, -H, H, top - 0.12, top + 0.03, 0, 0.07, 'coping', false);
    const y = top + (L < 2 ? 0.03 : 0),
      o = L < 2 ? 0.07 : 0;
    m.quad([out(-H, y, o), out(H, y, o), out(H, y, -PLAIN - o), out(-H, y, -PLAIN - o)], [0, 0, 2 * H, 0, 2 * H, 0.6, 0, 0.6], 'white');
  }
  for (const [e, s] of [
    [A, -1],
    [B, 1],
  ] as [P, number][]) {
    const o = e === A ? go(A, B, 0, -PLAIN) : go(B, A, 0, PLAIN),
      F = s > 0 ? front(o, e, ground(e)) : front(e, o, ground(e));
    m.sheet(F, -F.half, F.half, -1, top, { skin: 'rose', foot: 0 });
  }
}
/** Umbrellas and tables of the sellers on the river street, by rule along the wall. */
function stalls(m: Mesh, A: P, B: P) {
  if (m.lod > 2) return;
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]),
    r = (k: number) => Math.abs(Math.sin(k * 127.1 + 3.7) * 43758.5453) % 1,
    tint: Skin[] = ['red', 'white', 'orange', 'white', 'blue', 'red', 'cream'];
  for (let i = 0; i * 3.3 < len - 5; i++) {
    const s = 2.6 + i * 3.3 + r(i) * 0.7;
    if (s > len - YARD - 1 || Math.abs(s - GATE) < 4 || r(i + 50) < 0.12) continue;
    const c = go(A, B, s, 3.4 + r(i + 9) * 3),
      y = ground(c),
      a = r(i + 20) * 1.2,
      k = tint[Math.floor(r(i + 31) * 7)],
      n = m.lod ? 6 : 8,
      R = 1.25 + r(i + 40) * 0.3,
      h = 2.15 + r(i + 41) * 0.25;
    m.seed += 3;
    lathe(m, c, y, [[0.025, 0], [0.025, h + 0.45]], 'tin', 4); // prettier-ignore
    for (let j = 0; j < n; j++) {
      const p = (t: number, q: number, d: number): V => [c[0] + Math.sin(a + (t / n) * 6.2832) * q, y + d, c[1] + Math.cos(a + (t / n) * 6.2832) * q],
        s2 = k === 'white' || j % 2 ? k : tint[(i + 2) % 7];
      m.quad([p(j, R, h), p(j + 1, R, h), p(j + 1, 0.02, h + 0.45), p(j, 0.02, h + 0.45)], [0, 0, 1, 0, 0.5, 1, 0.5, 1], s2);
      m.quad([p(j + 1, R, h), p(j, R, h), p(j, 0.02, h + 0.43), p(j + 1, 0.02, h + 0.43)], [0, 0, 1, 0, 0.5, 1, 0.5, 1], s2, 0.6);
      if (m.lod < 2) {
        m.quad([p(j, R, h - 0.16), p(j + 1, R, h - 0.16), p(j + 1, R, h), p(j, R, h)], [0, 0, 1, 0, 1, 0.2, 0, 0.2], s2);
        m.quad([p(j + 1, R - 0.01, h - 0.16), p(j, R - 0.01, h - 0.16), p(j, R - 0.01, h), p(j + 1, R - 0.01, h)], [0, 0, 1, 0, 1, 0.2, 0, 0.2], s2, 0.6);
      }
    }
    /* table with folded cloth and heaps of goods */
    const T = front(go(A, B, s + 0.95, 4 + r(i + 9) * 3), go(A, B, s - 0.95, 4 + r(i + 9) * 3), y);
    slab(m, T, -0.95, 0.95, 0.62, 0.7, -0.9, 0, 'wood');
    slab(m, T, -0.93, 0.93, 0.05, 0.62, -0.88, -0.03, tint[(i + 4) % 7]);
    if (m.lod < 2)
      for (let q = 0; q < 7; q++) {
        const x = -0.8 + (q % 4) * 0.45,
          d = q < 4 ? -0.05 : -0.48;
        slab(m, T, x, x + 0.36, 0.7, 0.78 + r(i * 7 + q) * 0.2, d - 0.34, d, tint[Math.floor(r(i * 11 + q) * 7)]);
      }
  }
}
export function build(b: Block, lod: Lod): Built {
  const m = new Mesh(lod, MID),
    { west, north, school, bend, east, east2, gate, gate2, south } = CORNER;
  if (b === 'tomb') tomb(m);
  else if (b === 'platform') platform(m);
  else if (b === 'river') {
    arcade(m, west, go(west, north, GATE - 2.7), true);
    portal(m, go(west, north, GATE - 2.7), go(west, north, GATE + 2.7), ARCADE + 0.2, 5.3, 1.6);
    arcade(m, go(west, north, GATE + 2.7), north, true);
    stalls(m, west, north);
  } else if (b === 'school') arcade(m, go(north, school, ARCADE), school, false);
  else {
    plain(m, school, bend);
    plain(m, bend, east);
    plain(m, east, east2);
    plain(m, east2, gate);
    plain(m, gate, go(gate, gate2, 7.2));
    portal(m, go(gate, gate2, 7.2), go(gate, gate2, 11.4), 0.9, 4.2, 1.35);
    plain(m, go(gate, gate2, 11.4), gate2);
    plain(m, gate2, south);
    plain(m, south, go(west, south, ARCADE));
  }
  return m.data();
}
