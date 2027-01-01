/** What stands on the ground of the park: fence and gates, beds with low walls, houses, kiosks, awnings, hoops with flower pots, benches, lamps, paving, and the hall of the bumper cars. */
import { Mesh, Wall, type Look } from '../khishti/mesh';
import { ART } from '../zarnegar/art';
import { bench } from '../zarnegar/park';
import { Kit, type Ink, type Lamp, type V } from './kit';
import { AWNINGS, BEDS, BENCHES, EDGE, GATES, ground, HALL, HOOPS, HOUSES, KIOSKS, LAMPS, LAWN, level, POND, SLABS, type House, type P } from './plan';
import { fence as rail } from './rides';
const WHITE: Ink = { c: 0xe8e7e0, rough: 0.5 },
  GREEN: Ink = { c: 0x58a838, rough: 0.5 },
  STEEL: Ink = { c: 0x85898c, rough: 0.5 },
  BULB: Ink = { c: 0xfff0d0, rough: 0.3, glow: 1 },
  CAP: Look = { tint: 0x7fae62 },
  LIME: Look = { tint: 0xf4f2e8 },
  RED: Look = { tint: 0xb4584c };
/** A stretch s to e of the park along o: the parts are built apart, so that what is behind the eye is not drawn. */
export type Part = readonly [number, number];
export const PARTS: Part[] = [[-10, 120], [120, 207], [207, 320]];
const within = ([a, b]: Part, s: number) => s >= a && s < b;
const middle = (p: P[]) => p.reduce((m, q) => m + q[0], 0) / p.length;
/** A low wall along a line, its foot in the ground: white, with a green top. */
function low(m: Mesh, a: P, b: P, h: number, t: number, deep = 0.5, cap: Look = CAP) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.ceil(l / 12)),
    [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  for (let i = 0; i < n; i++) {
    const at = (t: number): P => [a[0] + u * l * t, a[1] + v * l * t],
      [p, q] = [at(i / n), at((i + 1) / n)],
      y = Math.max(ground(...p), ground(...q));
    for (const [c, d] of [[p, q], [q, p]]) {
      const w = new Wall(m, c[0], c[1], d[0], d[1]);
      w.rect(-t / 2, w.len + t / 2, y - deep, y + h, t / 2, ART.WHITE, LIME);
      if (m.lod < 2) w.rect(-t / 2 - 0.04, w.len + t / 2 + 0.04, y + h, y + h + 0.08, t / 2 + 0.05, ART.STONE, cap);
    }
    const w = new Wall(m, p[0], p[1], q[0], q[1]),
      e = t / 2 + 0.05,
      H = y + h + (m.lod < 2 ? 0.08 : 0);
    m.lie([w.at(-e, H, e), w.at(w.len + e, H, e), w.at(w.len + e, H, -e), w.at(-e, H, -e)], ART.STONE, cap);
  }
}
/** The fence round the park: a low wall, white posts, green bars; open at the gates. */
export const STRETCHES = EDGE.map((a, i): [P, P, number] => [a, EDGE[(i + 1) % EDGE.length], i]).flatMap(([a, b, side]) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    at = (t: number): P => [a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l],
    out: { a: P; b: P; side: number }[] = [];
  let from = 0;
  for (const [, t, w] of [...GATES.filter((g) => g[0] === side), [side, l + 1, 2]]) {
    const to = Math.min(l, t - w / 2),
      n = Math.max(1, Math.round((to - from) / 3));
    if (to > from) for (let i = 0; i < n; i++) out.push({ a: at(from + ((to - from) * i) / n), b: at(from + ((to - from) * (i + 1)) / n), side });
    from = t + w / 2;
  }
  return out;
});
export const HIGH = 2.1;
function border(k: Kit, m: Mesh, part: Part) {
  for (const { a, b, side } of STRETCHES) {
    if (!within(part, (a[0] + b[0]) / 2)) continue;
    const south = side >= 6 && side < 9;
    low(m, a, b, 0.45, 0.22, south ? 2.2 : 1);
    const y = (s: number, o: number) => ground(s, o) + 0.5,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    k.box(a[0], y(...a) + 0.7, a[1], 0.06, 0.92, 0.06, WHITE, yaw);
    if (k.lod === 2) {
      k.sheet([[a[0], y(...a) + 1.5, a[1]], [b[0], y(...b) + 1.5, b[1]], [b[0], y(...b) + 1.6, b[1]], [a[0], y(...a) + 1.6, a[1]]], GREEN);
      continue;
    }
    for (const e of [0.12, 1.1, 1.55]) k.tube([a[0], y(...a) + e, a[1]], [b[0], y(...b) + e, b[1]], 0.022, GREEN, 4);
    const n = k.lod ? 5 : 20;
    for (let i = 1; i < n; i++) {
      const t = i / n,
        [s, o] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      k.box(s, y(s, o) + 0.83, o, 0.01, 0.72, 0.01, WHITE, yaw);
    }
    /* a lattice of green slats between the two upper rails */ if (!k.lod)
      for (let i = 0; i < 10; i++)
        for (const d of [0, 1]) {
          const q = (t: number, e: number): V => [a[0] + (b[0] - a[0]) * t, ground(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) + 0.5 + e, a[1] + (b[1] - a[1]) * t];
          k.tube(q((i + d) / 10, 1.1), q((i + 1 - d) / 10, 1.55), 0.008, GREEN, 3);
        }
    void l;
  }
}
/** the gates in the park's axes: middle, half width, the way in */ export const PORTALS = GATES.map(([side, t, w]) => {
  const [a, b] = [EDGE[side], EDGE[(side + 1) % EDGE.length]],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return { at: [a[0] + u[0] * t, a[1] + u[1] * t] as P, half: w / 2, u, in: [-u[1], u[0]] as P };
});
function gates(k: Kit, part: Part) {
  for (const { at, half, u } of PORTALS) {
    if (!within(part, at[0])) continue;
    const y = ground(...at),
      big = half > 2.8 ? 5.2 : 4.3,
      q = (t: number, h: number, d = 0): V => [at[0] + u[0] * t - u[1] * d, y + h, at[1] + u[1] * t + u[0] * d];
    for (const e of [-1, 1]) {
      const c = q(e * (half + 0.3), 0);
      k.turned(c[0], c[2], [0.42, y - 0.6, 0.42, y + 0.5, 0.3, y + 0.6, 0.27, y + big - 0.3, 0.4, y + big - 0.1, 0.4, y + big], [16, 10, 6][k.lod], (b) => (b === 1 || b > 2 ? GREEN : WHITE));
      k.turned(c[0], c[2], [0.28, y + big, 0.36, y + big + 0.25, 0.28, y + big + 0.5, 0, y + big + 0.68], [14, 8, 5][k.lod], BULB);
    }
    /* a bow over the way with a row of round lights */
    const n = [18, 10, 5][k.lod],
      bow = (i: number, more: number) => {
        const g = (i / n) * Math.PI;
        return [-Math.cos(g) * (half + 0.3), big - 0.35 + Math.sin(g) * (0.9 + more)] as const;
      };
    for (let i = 0; i < n; i++)
      for (const d of [-0.12, 0.12]) {
        const [a, b, c, e] = [bow(i, 0), bow(i + 1, 0), bow(i + 1, 0.75), bow(i, 0.75)];
        const l: V[] = [q(a[0], a[1], d), q(b[0], b[1], d), q(c[0], c[1], d), q(e[0], e[1], d)];
        k.face(d > 0 ? l : l.reverse(), WHITE);
      }
    for (let i = 0; i < n; i++)
      for (const r of [0, 0.75]) {
        const [a, b] = [bow(i, r), bow(i + 1, r)];
        k.sheet([q(a[0], a[1], 0.14), q(b[0], b[1], 0.14), q(b[0], b[1], -0.14), q(a[0], a[1], -0.14)], GREEN);
      }
  }
}
const bush = (m: Mesh, s: number, o: number, y: number, h: number, art: number, a0: number, tint = 0xffffff) => {
  const r = h * 0.55;
  m.turned(s, o, [r * 0.7, y - 0.1, r, y + h * 0.3, r * 0.95, y + h * 0.6, r * 0.55, y + h * 0.9, 0, y + h], [9, 6, 4][m.lod], art, { a0, tint });
};
function beds(k: Kit, m: Mesh, part: Part) {
  const ring = (p: P[]) => p.map((a, i) => [a, p[(i + 1) % p.length]] as const);
  BEDS.forEach((b, n) => {
    if (!within(part, middle(b))) return;
    for (const [a, c] of ring(b)) {
      low(m, a, c, 0.62, 0.24);
      if (m.lod === 2) continue;
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]),
        u: P = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
      for (let t = 0.9, i = 0; t < l - 0.6; i++, t += 1.1 + 0.8 * Math.abs(Math.sin(i * 7.1 + n))) {
        const q = Math.abs(Math.sin(i * 3.7 + n * 1.9)),
          s = a[0] + u[0] * t - u[1] * (0.55 + q * 0.25),
          o = a[1] + u[1] * t + u[0] * (0.55 + q * 0.25);
        if (q > 0.28) bush(m, s, o, ground(s, o) + 0.25, 0.6 + q * 0.5, q > 0.62 ? ART.BLOOM : ART.LEAF, i);
      }
    }
  });
  if (within(part, LAWN.s)) {
    const { s, o, r } = LAWN,
      y = level(s - r, s + r, o - r, o + r),
      n = [40, 24, 12][m.lod];
    m.turned(s, o, [r + 0.25, y - 0.9, r + 0.25, y + 0.3], n, ART.WHITE, LIME);
    m.turned(s, o, [r + 0.3, y + 0.3, r + 0.3, y + 0.38, r - 0.02, y + 0.38, r - 0.02, y + 0.2], n, ART.STONE, CAP);
    k.turned(s, o, [r, y + 0.24, r * 0.8, y + 0.27, r * 0.55, y + 0.29, r * 0.3, y + 0.31, 0, y + 0.32], n, (b, i) => ({ c: [0x6d8c3e, 0x66863a, 0x749244][(b * 7 + i * 5 + ((i * i) % 7)) % 3], rough: 0.95 }));
    if (m.lod < 2) for (let i = 0; i < 16; i++) bush(m, s + Math.sin(i * 0.3927) * (r - 0.6), o + Math.cos(i * 0.3927) * (r - 0.6), y + 0.3, 0.42, i % 2 ? ART.BLOOM : ART.LEAF, i);
  }
  if (within(part, POND.s)) {
    const { s, o, r } = POND,
      y = ground(s, o),
      n = [32, 18, 10][m.lod];
    m.turned(s, o, [r, y - 0.4, r, y + 0.5, r - 0.3, y + 0.5, r - 0.3, y + 0.1], n, ART.WHITE, LIME);
    m.turned(s, o, [r - 0.28, y + 0.34, 0, y + 0.35], n, ART.WATER);
    m.turned(s, o, [0.3, y + 0.2, 0.18, y + 0.9, 0.8, y + 1.15, 0.85, y + 1.22, 0.14, y + 1.15, 0.1, y + 1.5, 0.35, y + 1.66, 0, y + 1.7], [16, 10, 6][m.lod], ART.WHITE, LIME);
  }
}
const ROOF = { red: 0xc0584a, grey: 0xa9a8a2, white: 0xe6e6e0, green: 0x6cae48 };
/** the floor of a house */ export const floorOf = (h: House) => level(h.s[0], h.s[1], h.o[0], h.o[1]) + 0.15;
function house(m: Mesh, h: House) {
  const { s, o } = h,
    y = floorOf(h),
    top = y + h.h,
    deep = y - 1.6,
    sides: [string, P, P][] = [
      ['s', [s[0], o[1]], [s[1], o[1]]],
      ['e', [s[1], o[1]], [s[1], o[0]]],
      ['n', [s[1], o[0]], [s[0], o[0]]],
      ['w', [s[0], o[0]], [s[0], o[1]]],
    ],
    look: Look = { tint: h.roof === 'red' ? 0xf0e6cc : h.roof === 'white' ? 0xf4f3ee : 0xdcdad0 };
  for (const [side, a, b] of sides) {
    const w = new Wall(m, a[0], a[1], b[0], b[1]),
      L = w.len,
      n = Math.max(1, Math.floor(L / 3.1)),
      gap = L / n,
      door = side === h.door ? n >> 1 : -1,
      hole = (i: number) => {
        const c = gap * (i + 0.5),
          big = h.h > 3.6;
        return i === door ? { c, w: 0.8, y, spring: y + 2.2, top: y + 2.21, deep: 0.16, back: ART.PANES, look: { tint: 0xb89878 } } : { c, w: big ? 1 : 0.75, y: y + 0.95, spring: y + 2.2, top: y + 2.21, deep: 0.16, back: ART.PANES };
      };
    w.rect(0, L, deep, y, 0, ART.SLABS, { tint: 0xc8c4b8 });
    w.field(0, L, y, top, Array.from({ length: n }, (_, i) => hole(i)), ART.WHITE, look);
    if (m.lod < 2) {
      w.slab(-0.03, L + 0.03, y, y + 0.5, 0, 0.03, ART.WHITE, { tint: 0x9cc48a });
      w.slab(-0.06, L + 0.06, top - 0.16, top, 0, 0.07, ART.STONE, { tint: 0xd8d4c8 });
    }
  }
  const tint = ROOF[h.roof];
  if (h.roof === 'red') {
    /* a hipped roof of sheet metal */
    const e = 0.55,
      [a, b, c, d] = [s[0] - e, s[1] + e, o[0] - e, o[1] + e],
      half = (d - c) / 2,
      long = b - a > d - c,
      r = Math.min(half, (b - a) / 2) * 0.92,
      up = top + Math.min(half, (b - a) / 2) * 0.3,
      [p, q]: [V, V] = long ? [[a + r, up, (c + d) / 2], [b - r, up, (c + d) / 2]] : [[(a + b) / 2, up, c + r], [(a + b) / 2, up, d - r]],
      C: V[] = [[a, top, c], [b, top, c], [b, top, d], [a, top, d]];
    const put = (l: V[], turn: boolean) => m.lie(l, ART.TIN, { tint, turn });
    if (long) {
      put([C[3], C[2], q, p], false);
      put([C[1], C[0], p, q], false);
      put([C[2], C[1], q], true);
      put([C[0], C[3], p], true);
    } else {
      put([C[3], C[2], q], false);
      put([C[1], C[0], p], false);
      put([C[2], C[1], p, q], true);
      put([C[0], C[3], q, p], true);
    }
    m.lie([C[0], C[1], C[2], C[3]], ART.STONE, { tint: 0xa09888, ao: 0.5 });
  } else {
    m.lie([[s[0], top, o[1]], [s[1], top, o[1]], [s[1], top, o[0]], [s[0], top, o[0]]], ART.SLABS, { tint });
    if (m.lod < 2) for (const [, a, b] of sides) low2(m, a, b, top, 0.35, tint);
  }
}
/** A parapet on a roof. */
function low2(m: Mesh, a: P, b: P, y: number, h: number, tint: number) {
  for (const [p, q, d] of [[a, b, 0], [b, a, 0.18]] as [P, P, number][]) new Wall(m, p[0], p[1], q[0], q[1]).rect(0, Math.hypot(b[0] - a[0], b[1] - a[1]), y, y + h, -d, ART.WHITE, { tint });
  const w = new Wall(m, a[0], a[1], b[0], b[1]);
  m.lie([w.at(0, y + h, 0), w.at(w.len, y + h, 0), w.at(w.len, y + h, -0.18), w.at(0, y + h, -0.18)], ART.STONE, { tint });
}
function kiosk(k: Kit, [s, o, w, yaw, roof]: (typeof KIOSKS)[number], i: number) {
  const y = level(s - w, s + w, o - w, o + w),
    tint = ROOF[roof],
    stripe: Ink[] = [{ c: [0xc8402c, 0x2c68b0, 0x3c9a48, 0xe08a20][i % 4], rough: 0.6 }, { c: 0xf0ece0, rough: 0.6 }];
  k.at(s, y, o, yaw, () => {
    k.box(0, -0.35, 0, w + 0.1, 0.45, w + 0.1, { c: 0xb0aca0, rough: 0.9 });
    /* walls with an open hatch to the front, a counter, shelves with goods behind */
    k.box(0, 0.62, w - 0.04, w, 0.52, 0.04, WHITE);
    for (const e of [-1, 1]) {
      k.box(e * (w - 0.04), 1.2, 0, 0.04, 1.1, w, WHITE);
      k.box(e * (w - 0.1), 1.2, w - 0.04, 0.1, 1.1, 0.05, { c: tint, rough: 0.5 });
    }
    k.box(0, 1.2, -w + 0.04, w, 1.1, 0.04, WHITE, 0);
    k.box(0, 1.16, w + 0.05, w, 0.03, 0.2, { c: 0xcfcabc, rough: 0.4 });
    k.box(0, 2.2, 0, w - 0.06, 0.02, w - 0.06, { c: 0xfff0d8, rough: 0.5, glow: 0.9 });
    k.turned(0, 0, [w * 1.72, 2.28, w * 1.74, 2.4, 0.12, 2.4 + w * 0.62, 0, 2.5 + w * 0.64], 4, { c: tint, rough: 0.5 }, Math.PI / 4);
    k.face([[-w * 1.2, 2.29, -w * 1.2], [w * 1.2, 2.29, -w * 1.2], [w * 1.2, 2.29, w * 1.2], [-w * 1.2, 2.29, w * 1.2]], { c: 0xd8d4c6, rough: 0.7, glow: 0.3 });
    if (k.lod === 2) return;
    const n = 8;
    for (let j = 0; j < n; j++) {
      const x0 = -w + (2 * w * j) / n,
        x1 = -w + (2 * w * (j + 1)) / n;
      k.sheet([[x0, 1.98, w + 0.75], [x1, 1.98, w + 0.75], [x1, 2.28, w], [x0, 2.28, w]], stripe[j % 2]);
    }
    if (k.lod) return;
    for (const h of [0.75, 1.15, 1.55]) {
      k.box(0, h, -w + 0.28, w - 0.1, 0.015, 0.18, { c: 0xa89878, rough: 0.8 });
      for (let j = 0; j < w * 9; j++) {
        const q = Math.abs(Math.sin(j * 12.9 + h * 78 + i * 3.1) * 437) % 1;
        k.box(-w + 0.2 + j * 0.2, h + 0.06 + q * 0.07, -w + 0.3, 0.07, 0.05 + q * 0.07, 0.08, { c: [0xd04030, 0xe8c030, 0x3070c0, 0xf0f0e8, 0x40a050, 0xe07828][(q * 6) | 0], rough: 0.4, glow: 0.15 });
      }
    }
  });
}
/** Awnings on posts over plastic tables and chairs. */
function awning(k: Kit, [s0, s1, o0, o1, c]: (typeof AWNINGS)[number]) {
  const y = level(s0, s1, o0, o1),
    cloth: Ink = { c: c === 'red' ? 0xd8482c : 0xf0f1ee, rough: 0.8 },
    h = c === 'red' ? 2.75 : 3.2,
    mid = (o0 + o1) / 2,
    seat: Ink = { c: c === 'red' ? 0xc03428 : 0x3a72b0, rough: 0.5 },
    n = Math.max(1, Math.round((s1 - s0) / 5));
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    for (const o of [o0, o1]) k.tube([s, y - 0.5, o], [s, y + h, o], 0.045, WHITE);
    if (k.lod < 2) k.tube([s, y + h, o0], [s, y + h + 0.85, mid], 0.03, WHITE, 4), k.tube([s, y + h, o1], [s, y + h + 0.85, mid], 0.03, WHITE, 4);
  }
  k.sheet([[s0 - 0.3, y + h, o1 + 0.3], [s1 + 0.3, y + h, o1 + 0.3], [s1 + 0.3, y + h + 0.9, mid], [s0 - 0.3, y + h + 0.9, mid]], cloth);
  k.sheet([[s1 + 0.3, y + h, o0 - 0.3], [s0 - 0.3, y + h, o0 - 0.3], [s0 - 0.3, y + h + 0.9, mid], [s1 + 0.3, y + h + 0.9, mid]], cloth);
  for (const s of [s0 - 0.3, s1 + 0.3]) k.sheet([[s, y + h, o0 - 0.3], [s, y + h, o1 + 0.3], [s, y + h + 0.9, mid]], cloth);
  for (const o of [o0 - 0.3, o1 + 0.3]) k.sheet([[s0 - 0.3, y + h - 0.3, o], [s1 + 0.3, y + h - 0.3, o], [s1 + 0.3, y + h, o], [s0 - 0.3, y + h, o]], { c: c === 'red' ? 0xf0e0c0 : 0x3a72b0, rough: 0.8 });
  if (k.lod === 2) return;
  k.box((s0 + s1) / 2, y + h + 0.6, mid, (s1 - s0) / 2 - 0.5, 0.02, 0.06, BULB);
  for (const [s, o] of tablesOf([s0, s1, o0, o1])) {
    const g = ground(s, o);
    k.box(s, g + 0.72, o, 0.4, 0.02, 0.4, { c: 0xece9df, rough: 0.5 });
    k.tube([s, g, o], [s, g + 0.7, o], 0.04, STEEL);
    for (const [a, b] of [[0.72, 0], [-0.72, 0], [0, 0.72], [0, -0.72]]) {
      k.box(s + a, g + 0.42, o + b, 0.2, 0.02, 0.2, seat);
      k.box(s + a * 1.27, g + 0.68, o + b * 1.27, b ? 0.2 : 0.02, 0.24, a ? 0.2 : 0.02, seat);
      if (!k.lod) for (const [e, f] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) k.box(s + a + e * 0.17, g + 0.2, o + b + f * 0.17, 0.015, 0.21, 0.015, seat);
    }
  }
}
export const tablesOf = ([s0, s1, o0, o1]: number[]) => {
  const l: P[] = [];
  for (let s = s0 + 1.5; s < s1 - 1; s += 2.55) for (let o = o0 + 1.5; o < o1 - 1; o += 2.5) l.push([s, o]);
  return l;
};
const POTS = [0xc83a30, 0xd88aa8, 0xe8e4d8, 0x68a848, 0xd86a30, 0xb04878];
function hoop(k: Kit, m: Mesh, [s, o, r]: (typeof HOOPS)[number], j: number) {
  const y = ground(s, o),
    n = [16, 10, 6][k.lod],
    at = (g: number, more = 0): V => [s - Math.cos(g) * (r + more), y + 1.3 + Math.sin(g) * (2.3 + more), o];
  for (const e of [-1, 1]) k.tube([s + e * r, y - 0.3, o], [s + e * r, y + 1.3, o], 0.05, WHITE);
  for (let i = 0; i < n; i++) k.tube(at((i / n) * Math.PI), at(((i + 1) / n) * Math.PI), 0.05, WHITE);
  if (k.lod === 2) return;
  for (let i = 0; i < 11; i++) {
    const [a, b, c] = at(((i + 0.5) / 11) * Math.PI, 0.08);
    k.turned(a, c, [0.08, b - 0.3, 0.13, b - 0.06, 0.13, b - 0.02], k.lod ? 6 : 10, { c: POTS[j % 6], rough: 0.5 });
    bush(m, a, c, b - 0.05, 0.3, i % 2 ? ART.BLOOM : ART.LEAF, i + j);
  }
}
/** A white post with a round head, as tall as two men. */
function lamp(k: Kit, s: number, o: number) {
  const y = ground(s, o);
  k.turned(s, o, [0.13, y - 0.2, 0.13, y + 0.4, 0.06, y + 0.55, 0.045, y + 3.5, 0.13, y + 3.6], [10, 6, 4][k.lod], (b) => (b < 2 ? GREEN : WHITE));
  k.turned(s, o, [0.13, y + 3.6, 0.22, y + 3.69, 0.27, y + 3.84, 0.265, y + 3.95, 0.19, y + 4.09, 0.09, y + 4.16, 0, y + 4.18], [18, 12, 5][k.lod], BULB);
}
/** Red and cream stones, as on the photo of 2017, laid over the slabs of the map's paving. */
function paving(m: Mesh, part: Part) {
  if (m.lod === 2) return;
  const c = m.lod ? 2.4 : 1.2,
    inside = (p: P[], s: number, o: number) => p.every(([a, b], i) => (p[(i + 1) % p.length][0] - a) * (o - b) - (p[(i + 1) % p.length][1] - b) * (s - a) > -0.02),
    flip = SLABS.map((p) => (p[1][0] - p[0][0]) * (p[2][1] - p[1][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[1][0]) < 0),
    done = new Set<number>();
  SLABS.forEach((raw, n) => {
    const p = flip[n] ? [...raw].reverse() : raw,
      S = p.map((q) => q[0]),
      O = p.map((q) => q[1]);
    for (let i = Math.floor(Math.min(...S) / c); i * c < Math.max(...S); i++)
      for (let j = Math.floor(Math.min(...O) / c); j * c < Math.max(...O); j++) {
        const [s, o] = [i * c, j * c],
          key = i * 4096 + j;
        if (!within(part, s) || done.has(key) || ![[s, o], [s + c, o], [s + c, o + c], [s, o + c]].every(([a, b]) => inside(p, a, b))) continue;
        done.add(key);
        const q = (a: number, b: number): V => [a, ground(a, b) + 0.055, b],
          red = m.lod ? 0xddb9a6 : (i + j) & 1 ? 0xd29a88 : 0xeee0c6;
        m.lie([q(s, o + c), q(s + c, o + c), q(s + c, o), q(s, o)], ART.PAVERS, { tint: red });
      }
  });
}
/* ---- the hall of the bumper cars ---- */
export const FLOOR = level(HALL.s0, HALL.s1, HALL.o0, HALL.o1) + 0.28;
/** the floor the cars drive on */ export const ARENA = { s0: HALL.s0 + HALL.edge + 0.3, s1: HALL.s1 - HALL.edge, o0: HALL.o0 + HALL.edge, o1: HALL.o1 - HALL.edge };
function hall(k: Kit) {
  const { s0, s1, o0, o1, high } = HALL,
    y = FLOOR,
    [ms, mo] = [(s0 + s1) / 2, (o0 + o1) / 2],
    [hs, ho] = [(s1 - s0) / 2, (o1 - o0) / 2],
    MINT: Ink = { c: 0xa8cf98, rough: 0.5 },
    RUBBER: Ink = { c: 0x1d1e20, rough: 0.85 },
    A = ARENA;
  k.box(ms, y - 0.75, mo, hs, 0.74, ho, { c: 0xb0aca0, rough: 0.9 }, 0, { c: 0xa8aaa0, rough: 0.8 });
  k.face([[A.s0, y + 0.012, A.o1], [A.s1, y + 0.012, A.o1], [A.s1, y + 0.012, A.o0], [A.s0, y + 0.012, A.o0]], { c: 0x2b2e31, rough: 0.32 });
  /* the kerb with its rubber band */
  for (const [a, b, c, d] of [[A.s0 - 0.25, A.s1 + 0.25, A.o0 - 0.25, A.o0], [A.s0 - 0.25, A.s1 + 0.25, A.o1, A.o1 + 0.25], [A.s0 - 0.25, A.s0, A.o0, A.o1], [A.s1, A.s1 + 0.25, A.o0, A.o1]]) {
    k.box((a + b) / 2, y + 0.14, (c + d) / 2, (b - a) / 2, 0.14, (d - c) / 2, MINT);
    k.box((a + b) / 2, y + 0.2, (c + d) / 2, (b - a) / 2 + 0.03, 0.055, (d - c) / 2 + 0.03, RUBBER);
  }
  /* roof, its beams, the ceiling of brown wire that feeds the cars */
  k.box(ms, y + high + 0.62, mo, hs + 0.5, 0.1, ho + 0.5, { c: 0xa9a8a0, rough: 0.9 });
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const s = s0 + 0.1 + ((s1 - s0 - 0.2) * i) / n;
    for (const o of [o0 + 0.1, o1 - 0.1]) k.box(s, y + (high + 0.5) / 2, o, 0.08, (high + 0.5) / 2, 0.08, WHITE);
    k.box(s, y + high + 0.3, mo, 0.05, 0.2, ho, WHITE);
  }
  for (const s of [s0 + 0.1, s1 - 0.1]) for (let i = 1; i < 3; i++) k.box(s, y + (high + 0.5) / 2, o0 + ((o1 - o0) * i) / 3, 0.08, (high + 0.5) / 2, 0.08, WHITE);
  k.face([[A.s0, y + high, A.o0], [A.s1, y + high, A.o0], [A.s1, y + high, A.o1], [A.s0, y + high, A.o1]], { c: 0x5c4c3a, rough: 0.9, glow: 0.05 });
  if (k.lod === 2) return;
  if (!k.lod) {
    for (let s = A.s0; s < A.s1; s += 0.6) k.box(s, y + high - 0.012, (A.o0 + A.o1) / 2, 0.012, 0.008, (A.o1 - A.o0) / 2, { c: 0x8a7458, rough: 0.7 });
    for (let o = A.o0; o < A.o1; o += 0.6) k.box((A.s0 + A.s1) / 2, y + high - 0.012, o, (A.s1 - A.s0) / 2, 0.008, 0.012, { c: 0x8a7458, rough: 0.7 });
  }
  for (const s of [s0 + 3.4, ms, s1 - 3.4]) for (const o of [o0 + 1.2, mo, o1 - 1.2]) k.box(s, y + high - 0.07, o, 0.7, 0.03, 0.07, { c: 0xf4f8ff, rough: 0.4, glow: 1 });
  /* back wall and river side: pale boards; bars to the walk and the garden */
  k.sheet([[s1 - 0.04, y, o1], [s1 - 0.04, y, o0], [s1 - 0.04, y + high + 0.5, o0], [s1 - 0.04, y + high + 0.5, o1]], { c: 0xd9e2c4, rough: 0.7, glow: 0.05 });
  const bars = (p: P[]) => rail(k, p, y, 2.1, 0.14);
  bars([[s0 + 0.1, o0 + 3.4], [s0 + 0.1, o1 - 0.1], [s1 - 0.2, o1 - 0.1]]);
  bars([[s0 + 0.1, o0 + 1.4], [s0 + 0.1, o0 + 0.1], [s1 - 0.2, o0 + 0.1]]);
  /* two steps and the desk of who sells the rides, outside before the opening */
  k.box(s0 - 0.35, y - 0.5, o0 + 2.4, 0.35, 0.36, 1.1, { c: 0xb0aca0, rough: 0.9 });
  k.at(...DESK.at3(), Math.PI / -2, () => {
    k.box(0, 0.5, 0, 0.7, 0.55, 0.28, GREEN);
    k.box(0, 1.08, 0, 0.78, 0.03, 0.34, WHITE);
  });
}
/** the desk beside the hall's opening */ export const DESK = { s: HALL.s0 - 1.1, o: HALL.o0 + 4.6, at3: (): V => [HALL.s0 - 1.1, ground(HALL.s0 - 1.1, HALL.o0 + 4.6), HALL.o0 + 4.6] };
export function yard(k: Kit, m: Mesh, part: Part) {
  border(k, m, part);
  gates(k, part);
  beds(k, m, part);
  for (const h of HOUSES) if (within(part, (h.s[0] + h.s[1]) / 2)) house(m, h);
  KIOSKS.forEach((q, i) => within(part, q[0]) && kiosk(k, q, i));
  for (const a of AWNINGS) if (within(part, a[0])) awning(k, a);
  HOOPS.forEach((h, j) => within(part, h[0]) && hoop(k, m, h, j));
  if (k.lod < 2) {
    for (const [s, o, a] of BENCHES) if (within(part, s)) bench(m, m.lod, s, ground(s, o), o, a);
    for (const [s, o] of LAMPS) if (within(part, s)) lamp(k, s, o);
  }
  paving(m, part);
  if (within(part, HALL.s0)) hall(k);
}
/** To bump into, for what is not a tube. */
export function solidYard(k: Kit) {
  const wall = (a: P, b: P, h: number, deep = 0.3) => k.sheet([[a[0], ground(...a) - deep, a[1]], [b[0], ground(...b) - deep, b[1]], [b[0], ground(...b) + h, b[1]], [a[0], ground(...a) + h, a[1]]], WHITE),
    block = (s0: number, s1: number, o0: number, o1: number, y0: number, y1: number, yaw = 0) => k.box((s0 + s1) / 2, (y0 + y1) / 2, (o0 + o1) / 2, (s1 - s0) / 2, (y1 - y0) / 2, (o1 - o0) / 2, WHITE, yaw);
  for (const { a, b } of STRETCHES) wall(a, b, HIGH);
  for (const b of BEDS)
    b.forEach((a, i) => {
      const c = b[(i + 1) % b.length],
        y = ground((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
      block(Math.min(a[0], c[0]) - 0.12, Math.max(a[0], c[0]) + 0.12, Math.min(a[1], c[1]) - 0.12, Math.max(a[1], c[1]) + 0.12, y - 0.6, y + 0.7);
    });
  for (const h of HOUSES) block(h.s[0], h.s[1], h.o[0], h.o[1], floorOf(h) - 1.6, floorOf(h) + h.h);
  for (const [s, o, w, yaw] of KIOSKS) block(s - w, s + w, o - w, o + w, ground(s, o) - 0.5, ground(s, o) + 2.4, yaw);
  for (const [s, o, a] of BENCHES) block(s - 0.85, s + 0.85, o - 0.24, o + 0.24, ground(s, o) - 0.1, ground(s, o) + 0.45, a);
  for (const a of AWNINGS) for (const [s, o] of tablesOf(a as unknown as number[])) block(s - 0.5, s + 0.5, o - 0.5, o + 0.5, ground(s, o), ground(s, o) + 0.74);
  for (const c of [{ ...LAWN, h: 0.38 }, { ...POND, h: 0.5 }]) k.turned(c.s, c.o, [c.r + 0.25, ground(c.s, c.o) - 0.8, c.r + 0.25, ground(c.s, c.o) + c.h, 0, ground(c.s, c.o) + c.h], 20, WHITE);
  for (const { at, half, u } of PORTALS) for (const e of [-1, 1]) block(at[0] + u[0] * e * (half + 0.3) - 0.3, at[0] + u[0] * e * (half + 0.3) + 0.3, at[1] + u[1] * e * (half + 0.3) - 0.3, at[1] + u[1] * e * (half + 0.3) + 0.3, ground(...at) - 0.5, ground(...at) + 4);
  for (const [s, o] of LAMPS) block(s - 0.12, s + 0.12, o - 0.12, o + 0.12, ground(s, o) - 0.2, ground(s, o) + 3);
  /* the hall: floor, steps, rails, back wall, desk */
  const { s0, s1, o0, o1, high } = HALL,
    y = FLOOR;
  block(s0, s1, o0, o1, y - 1.5, y);
  block(s0 - 0.7, s0, o0 + 1.3, o0 + 3.5, y - 1, y - 0.14);
  const up = (a: P, b: P) => k.sheet([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 2.2, b[1]], [a[0], y + 2.2, a[1]]], WHITE);
  up([s0 + 0.1, o0 + 3.4], [s0 + 0.1, o1 - 0.1]);
  up([s0 + 0.1, o0 + 1.4], [s0 + 0.1, o0 + 0.1]);
  up([s0 + 0.1, o1 - 0.1], [s1, o1 - 0.1]);
  up([s0 + 0.1, o0 + 0.1], [s1, o0 + 0.1]);
  up([s1 - 0.1, o0], [s1 - 0.1, o1]);
  block(s0 - 0.5, s1 + 0.5, o0 - 0.5, o1 + 0.5, y + high, y + high + 0.7);
  for (const [a, b, c, d] of [[ARENA.s0 - 0.25, ARENA.s1 + 0.25, ARENA.o0 - 0.25, ARENA.o0], [ARENA.s0 - 0.25, ARENA.s1 + 0.25, ARENA.o1, ARENA.o1 + 0.25], [ARENA.s0 - 0.25, ARENA.s0, ARENA.o0, ARENA.o1]]) block(a, b, c, d, y, y + 0.28);
  const g = DESK.at3();
  block(g[0] - 0.3, g[0] + 0.3, g[2] - 0.75, g[2] + 0.75, g[1] - 0.1, g[1] + 1.1);
}
/** Where light falls at night. */
export function yardLamps() {
  const l: Lamp[] = [];
  for (const [s, o] of LAMPS) l.push({ at: [s, ground(s, o) + 3.88, o], c: 0xfff0d8, size: 0.95 });
  for (const { at, half, u } of PORTALS) {
    const y = ground(...at),
      big = half > 2.8 ? 5.2 : 4.3;
    for (const e of [-1, 1]) l.push({ at: [at[0] + u[0] * e * (half + 0.3), y + big + 0.3, at[1] + u[1] * e * (half + 0.3)], c: 0xfff0d8, size: 1 });
    for (let i = 1; i < 16; i++) {
      const g = (i / 16) * Math.PI;
      l.push({ at: [at[0] - Math.cos(g) * u[0] * (half + 0.3), y + big - 0.3 + Math.sin(g) * 1.68, at[1] - Math.cos(g) * u[1] * (half + 0.3)], c: [0xff5040, 0xffd050, 0x50d070, 0x60a0ff][i % 4], size: 0.34, run: [2, i / 8] });
    }
  }
  for (const [s, o, r] of HOOPS) for (let i = 0; i < 12; i++) l.push({ at: [s - Math.cos(((i + 0.5) / 12) * Math.PI) * r, ground(s, o) + 1.36 + Math.sin(((i + 0.5) / 12) * Math.PI) * 2.3, o + 0.06], c: [0xffd890, 0xff90a8][i % 2], size: 0.22 });
  for (const [s, o, w] of KIOSKS) for (let i = -2; i < 3; i++) l.push({ at: [s + i * w * 0.5, ground(s, o) + 2.35, o + w * 1.24], c: 0xffe0a8, size: 0.2 });
  return l;
}
