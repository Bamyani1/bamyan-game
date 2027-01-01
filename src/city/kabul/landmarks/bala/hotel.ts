/** The Intercontinental on its end of the hill, in the city's own metres: plan.ts. */
import { lathe, slab } from '../../../brick/bits';
import { every, inset, Mesh, plane, prism, type Built, type Face, type Lod, type P, type V } from '../../../brick/mesh';
import { table } from './palace';
import { DECK, DECK_Y, FOUNTAIN, H, HOTEL_POOL, HUT, KIOSK, LOW, WING } from './plan';
export const MID: P = [-577, -1475];
export const GROUND = 74;
const BAYS = 12,
  DEEP = 1.5,
  /** how high the slab before each balcony is, and how far its top leans out */ SLAB = 1.75,
  LEAN = 0.28;
/** One half of a long front: twelve rooms side by side on four storeys, the glazed gallery over them, thin fins from bottom to top. */
/** in: metres that what is set back runs on into the bend, at its start and its end */
function rooms(m: Mesh, F: Face & { len: number }, west: boolean, into = [0, 0]) {
  const L = F.len,
    g = L / BAYS,
    far = m.lod > 2,
    back = m.lod > 1 ? 0.5 : DEEP;
  m.seed += 41;
  for (let k = 0; k < 5; k++) {
    const t = H.rail + k * H.storey,
      up = k < 4 ? t + H.storey - SLAB : H.band,
      foot = far ? t : t - 1.05,
      gallery = k === 4;
    /* windows: one room for each bay */ const n = far ? 1 : BAYS;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * L) / n - (i ? 0 : into[0]), ((i + 1) * L) / n + (i < n - 1 ? 0 : into[1])],
        u = i + k * 24;
      m.quad([F(a, foot, -back), F(b, foot, -back), F(b, up, -back), F(a, up, -back)], [u, k, u + BAYS / n, k, u + BAYS / n, k + 0.99, u, k + 0.99], 'pane', gallery ? 0.9 : 0.75);
    }
    /* floor and ceiling of the balconies */ if (!far) {
      m.quad([F(0, up, -back), F(L, up, -back), F(L, up, 0), F(0, up, 0)], [0, 0, L, 0, L, back, 0, back], 'panel', 0.6);
      if (m.lod < 2) m.quad([F(0, foot, 0), F(L, foot, 0), F(L, foot, -back), F(0, foot, -back)], [0, 0, L, 0, L, back, 0, back], 'panel', 0.6);
    }
    for (let i = 0; i < (far ? 1 : BAYS); i++) {
      const s = far ? L : g,
        j = far ? 0 : 0.1,
        [a, b] = [i * s + j, (i + 1) * s - j],
        y = t - SLAB;
      m.quad([F(a, y, 0), F(b, y, 0), F(b, t, LEAN), F(a, t, LEAN)], [a, y, b, y, b, t, a, t], 'panel');
      if (far) continue;
      m.quad([F(a, t, LEAN), F(b, t, LEAN), F(b, t, LEAN - 0.14), F(a, t, LEAN - 0.14)], [a, 0, b, 0, b, 0.14, a, 0.14], 'panel');
      if (m.lod > 1) continue;
      m.quad([F(b, y, -0.14), F(a, y, -0.14), F(a, t, LEAN - 0.14), F(b, t, LEAN - 0.14)], [b, y, a, y, a, t, b, t], 'panel', 0.7);
      for (const e of [a, b]) {
        const q: [V, V, V, V] = [F(e, y, -0.14), F(e, y, 0), F(e, t, LEAN), F(e, t, LEAN - 0.14)];
        m.quad(e === b ? ([q[1], q[0], q[3], q[2]] as [V, V, V, V]) : q, [0, 0, 0.1, 0, 0.1, 1, 0, 1], 'panel', 0.8);
      }
    }
  }
  if (far) return;
  const top = H.rail + 4 * H.storey;
  for (let i = 0; i <= BAYS; i++) {
    const a = Math.min(L - 0.09, Math.max(0.09, i * g)),
      y0 = H.first;
    m.quad([F(a - 0.08, y0, 0.06), F(a + 0.08, y0, 0.06), F(a + 0.08, top, 0.06), F(a - 0.08, top, 0.06)], [0, y0, 0.1, y0, 0.1, top, 0, top], 'panel');
    if (m.lod > 1) continue;
    for (const s of [-1, 1]) {
      const e = a + s * 0.08,
        q: [V, V, V, V] = [F(e, y0, -back), F(e, y0, 0.06), F(e, top, 0.06), F(e, top, -back)];
      m.quad(s > 0 ? ([q[1], q[0], q[3], q[2]] as [V, V, V, V]) : q, [0, y0, back, y0, back, top, 0, top], 'panel', 0.75);
    }
    /* posts of the gallery */ slab(m, F, a - 0.1, a + 0.1, top, H.band, -0.9, -0.65, 'panel');
  }
  /* the ground storey: a wall set back behind pale blue posts; in the west the glazed hall */ const d = -2.4;
  m.quad([F(0, H.first, d), F(L, H.first, d), F(L, H.first, 0), F(0, H.first, 0)], [0, 0, L, 0, L, 2.4, 0, 2.4], 'panel', 0.6);
  m.sheet((a, y, e) => F(a, y, d + e), -into[0], L + into[1], 66, H.first, {
    skin: 'cement',
    foot: west ? H.lobby : 74,
    holes: west ? every(L, g, (a) => ({ a, y: H.lobby + 0.05, w: 1.9, h: 2.45, deep: 0.12, back: 'pane', shade: 1 })) : every(L, g, (a) => ({ a, y: 78, w: 1.5, h: 1.3, deep: 0.15, back: 'pane', shade: 0.9 })),
  });
  for (let i = 0; i <= BAYS; i++) {
    const a = Math.min(L - 0.3, Math.max(0.3, i * g));
    slab(m, F, a - 0.22, a + 0.22, 67, H.first, -0.75, -0.3, 'azure');
    if (m.lod < 2) m.quad([F(a + 0.22, 67, -0.75), F(a - 0.22, 67, -0.75), F(a - 0.22, H.first, -0.75), F(a + 0.22, H.first, -0.75)], [0, 0, 0.44, 0, 0.44, 9, 0, 9], 'azure', 0.6);
  }
}
function wing(m: Mesh) {
  const [nw, w, sw, se, e, ne] = WING,
    far = m.lod > 2;
  rooms(m, plane(nw, w), true);
  rooms(m, plane(w, sw), true);
  rooms(m, plane(se, e), false, [0, 0.6]);
  rooms(m, plane(e, ne), false, [0.6, 0]);
  /* ends: ribbed walls with one small balcony on each storey */ for (const [A, B] of [[sw, se], [ne, nw]] as [P, P][]) {
    const F = plane(A, B),
      L = F.len,
      c = L * 0.5;
    m.sheet(F, 0, L, 66, H.rail + 4 * H.storey, { skin: 'panel', foot: 75, holes: [0, 1, 2, 3].map((k) => ({ a: c, y: H.rail + k * H.storey - 1, w: 0.95, h: 2.35, deep: 1, back: 'pane', shade: 0.9 })) });
    m.sheet((a, y, d) => F(a, y, d - 1.4), 1, L - 1, H.rail + 4 * H.storey - 0.3, H.band, { skin: 'pane', foot: 99 });
    if (m.lod < 2) for (let k = 0; k < 4; k++) {
      const t = H.rail + k * H.storey;
      m.quad([F(c - 0.95, t - 1.2, 0), F(c + 0.95, t - 1.2, 0), F(c + 0.95, t, 0.4), F(c - 0.95, t, 0.4)], [0, 0, 1.9, 0, 1.9, 1.2, 0, 1.2], 'panel');
      for (const s of [-0.95, 0.95]) m.quad(s < 0 ? [F(c + s, t, 0.4), F(c + s, t, 0), F(c + s, t - 1.2, 0), F(c + s, t - 1.2, 0)] : [F(c + s, t - 1.2, 0), F(c + s, t, 0), F(c + s, t, 0.4), F(c + s, t, 0.4)], [0, 0, 0, 1, 1, 1, 1, 0], 'panel', 0.8);
    }
  }
  if (!far) m.flat(WING, H.rail + 4 * H.storey - 1.05, 'panel', 0.6);
  /* the broad roof with its deep edge */ const R = inset(WING, -1.25);
  prism(m, R, { y0: H.band, roof: H.roof - 0.25, top: H.roof, skin: 'panel', roofSkin: 'cement', foot: 84, pt: 0.3 });
  m.flat(R, H.band, 'panel', 0.6, 0, true);
  /* rooms on the roof */ const box = (x0: number, x1: number, z0: number, z1: number, top: number, skin: 'mint' | 'lime', holes = false) =>
    prism(m, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], { y0: H.roof - 0.3, roof: top, skin, roofSkin: 'cement', foot: 84, holes: (q, l) => (holes && q.nx > 0.9 ? [[0.14, 0.7, 0.5], [0.4, 0.6, 0.9], [0.55, 1.2, 0.9], [0.9, 0.7, 0.9]].map(([t, w, h]) => ({ a: t * l, y: 101.4, w, h, deep: 0.12, back: 'pane' as const, shade: 0.9 })) : []) });
  box(-586, -573, -1512.9, -1491.4, 103.5, 'mint', true);
  box(-582, -576, -1498.6, -1493, 106.5, 'lime');
  box(-580.5, -577.5, -1505.6, -1502.6, 106.3, 'lime');
  box(-581, -575, -1453, -1447.6, 101.5, 'lime');
}
/** The low houses in the west, and the roof along the hall where the cars stop. */
function low(m: Mesh) {
  for (const [p, top] of LOW)
    prism(m, p, { y0: 65, roof: top - 0.45, top, skin: 'lime', roofSkin: 'cement', foot: 74, holes: (_, L) => every(L, 3.6, (a) => ({ a, y: 78.2, w: 1.1, h: 1.5, deep: 0.2, back: 'pane', shade: 0.9 })) });
  const hall = LOW[1][0],
    [x, z] = [(hall[0][0] + hall[1][0]) / 2, -1498];
  /* stepped skylights across the big hall */ for (let i = -2; i <= 2; i++) prism(m, [[x - 8, z + i * 6 - 1.5], [x - 8, z + i * 6 + 1.5], [x + 8, z + i * 6 + 1.5], [x + 8, z + i * 6 - 1.5]], { y0: 82.8, roof: 84.3, skin: 'lime', roofSkin: 'cement', foot: 74 });
  const [nw, w, sw] = WING;
  for (const [A, B] of [[nw, w], [w, sw]] as [P, P][]) {
    const F = plane(A, B),
      L = F.len,
      a0 = A === nw ? 30 : 0;
    slab(m, F, a0, L, H.first - 0.15, H.first + 0.5, 0.35, 6, 'panel');
    slab(m, F, a0, L, 66, H.lobby, -2.4, 6, 'tile');
    for (let a = a0 + 2.5; a < L; a += 9.1) slab(m, F, a - 0.25, a + 0.25, H.lobby, H.first - 0.1, 4.6, 5.1, 'lime');
  }
  const f: P = FOUNTAIN;
  lathe(m, f, 73.8, [[4, 0], [4, 3.3], [3.65, 3.3], [3.65, 2.85], [0.6, 2.85], [0.45, 4.2], [1.3, 4.5], [1.2, 4.55], [0, 4.5]], 'block', [32, 20, 12, 8][m.lod]);
}
/** The terrace with the pool. */
function deck(m: Mesh) {
  const y = DECK_Y,
    p = HOTEL_POOL,
    n = DECK.length,
    c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
  /* paving as a ring of slabs round the pool: every corner of the terrace looks at the nearest side of it */ const way = (q: number[]) => Math.atan2(q[1] - c[1], q[0] - c[0]),
    all = [...DECK.map((q) => ({ q, out: true })), ...p.map((q) => ({ q, out: false }))].sort((a, b) => way(a.q) - way(b.q)),
    hit = (l: P[], g: number): P => {
      const d: P = [Math.cos(g), Math.sin(g)];
      let best = 1e9;
      l.forEach((a, i) => {
        const b = l[(i + 1) % l.length],
          e = [b[0] - a[0], b[1] - a[1]],
          D = d[0] * e[1] - d[1] * e[0];
        if (Math.abs(D) < 1e-9) return;
        const t = ((a[0] - c[0]) * e[1] - (a[1] - c[1]) * e[0]) / D,
          s = ((a[0] - c[0]) * d[1] - (a[1] - c[1]) * d[0]) / D;
        if (t > 0 && s > -1e-6 && s < 1 + 1e-6) best = Math.min(best, t);
      });
      return [c[0] + d[0] * best, c[1] + d[1] * best];
    };
  all.forEach((a, i) => {
    const g = way(a.q),
      h = way(all[(i + 1) % all.length].q);
    if (Math.abs(g - h) < 1e-4) return;
    const q: P[] = [hit(p, g), hit(DECK, g), hit(DECK, h), hit(p, h)];
    m.flat(q, y, 'tile');
  });
  m.flat(p, y - 0.95, 'mint', 0.7);
  /* the pool's sides, seen from inside */ let S = 0;
  p.forEach((a, i) => (S += a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1]));
  const r = S > 0 ? p : [...p].reverse();
  r.forEach((a, i) => m.sheet(plane(a, r[(i + 1) % r.length]), 0, plane(a, r[(i + 1) % r.length]).len, y - 1, y + 0.02, { skin: 'mint', ao: 0.85 }));
  /* walls that hold the terrace, with a low parapet; open towards the hotel */ let T = 0;
  DECK.forEach((a, i) => (T += a[0] * DECK[(i + 1) % n][1] - DECK[(i + 1) % n][0] * a[1]));
  const o = T > 0 ? [...DECK].reverse() : DECK;
  o.forEach((a, i) => {
    const b = o[(i + 1) % n],
      F = plane(a, b),
      L = F.len,
      open = [a, b].every((q) => q[0] < -542);
    m.seed += 7;
    m.sheet(F, 0, L, 60, y, { skin: 'rubble', foot: 68 });
    if (open) return;
    m.sheet(F, 0, L, y, y + 0.9, { skin: 'lime', foot: y });
    m.sheet((q, h, d) => F(L - q, h, d - 0.28), 0, L, y, y + 0.9, { skin: 'lime', foot: y });
    slab(m, F, -0.04, L + 0.04, y + 0.9, y + 1, -0.33, 0.05, 'lime');
  });
  for (const [x, z] of [[-528, -1428], [-521, -1425.5], [-514, -1427], [-505, -1422], [-502, -1414], [-506, -1404], [-524, -1400.5]] as P[]) table(m, [x, z], y);
  /* eight-sided kiosk with a pointed roof, and the hut beside it */ const k = (rad: number, h: number, up: number): V[] =>
      Array.from({ length: 8 }, (_, i) => [KIOSK[0] + Math.sin((i / 8) * 6.2832) * rad, h + up, KIOSK[1] + Math.cos((i / 8) * 6.2832) * rad]),
    e = k(4.9, y, 2.7),
    s = k(1.1, y, 4.1),
    t: V = [KIOSK[0], y + 6.6, KIOSK[1]];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    m.quad([e[i], e[j], s[j], s[i]], [0, 0, 3.75, 0, 2.3, 4, 1.45, 4], 'orange');
    m.quad([s[i], s[j], t, t], [0, 0, 0.8, 0, 0.4, 2, 0.4, 2], 'orange');
  }
  m.flat(e.map((q): P => [q[0], q[2]]), y + 2.68, 'teak', 0.6, 0, true);
  for (const q of k(4.1, y, 0)) lathe(m, [q[0], q[2]], y, [[0.11, 0], [0.11, 2.75]], 'lime', m.lod > 1 ? 4 : 8);
  lathe(m, KIOSK, y, [[2.1, 0], [2.1, 1], [2.3, 1], [2.3, 1.1], [0, 1.1]], 'teak', 8);
  prism(m, HUT, { y0: 69, roof: 75.4, skin: 'lime', roofSkin: 'orange', foot: y, holes: (_, L) => every(L, 3.5, (a) => ({ a, y: y + 1.6, w: 0.9, h: 1.1, deep: 0.15, back: 'pane', shade: 0.9 })) });
  prism(m, grow(HUT, 0.6), { y0: 75.4, roof: 75.7, skin: 'orange', roofSkin: 'orange' });
  if (m.lod < 3) m.flat(grow(HUT, 0.6), 75.4, 'teak', 0.5, 0, true);
}
function grow(l: P[], d: number): P[] {
  let S = 0;
  l.forEach((a, i) => (S += a[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * a[1]));
  return inset(S > 0 ? [...l].reverse() : l, -d);
}
const PARTS = { wing, low, deck };
export const BLOCKS = Object.keys(PARTS) as (keyof typeof PARTS)[];
export function build(b: keyof typeof PARTS, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  PARTS[b](m);
  return m.data();
}
