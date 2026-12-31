/** Shah Jahan's marble mosque and the enclosures round Babur's grave. Measured off photos: mosque 12.3 by 6.4 m, cornice at 4.1 m, tops of its little towers at 6.3 m. Ornament stands where the real stone has writing. Holy ground and a grave: closed, and no fight belongs here. */
import { bow, every, lobes, plane, type Face, type Hole, type Mesh, type P } from '../../../brick/mesh';
import { band, block, floor, leaf, turned } from './kit';
import { level, MOSQUE as M, SCREEN, TOMB } from './plan';
/** A shut gate of iron bars in an arch, d behind its face: one sees in, nobody gets in. */
function grille(m: Mesh, F: Face, h: Hole, d: number) {
  if (m.lod > 1) return;
  const n = Math.round((h.w * 2) / (m.lod ? 0.34 : 0.17)),
    up = (a: number) => h.y + h.h + (h.rise ?? 0) * bow((a - h.a) / h.w) * (h.foil ? lobes((a - h.a) / h.w, h.foil) : 1),
    bar = (a0: number, a1: number, y0: number, y1: number) => {
      m.quad([F(a0, y0, -d), F(a1, y0, -d), F(a1, y1, -d), F(a0, y1, -d)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
      m.quad([F(a1, y0, -d - 0.02), F(a0, y0, -d - 0.02), F(a0, y1, -d - 0.02), F(a1, y1, -d - 0.02)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
    };
  for (let i = 1; i < n; i++) {
    const a = h.a - h.w + (i / n) * h.w * 2,
      t = i * 2 === n || i * 2 === n + 1 ? 0.028 : 0.011;
    bar(a - t, a + t, h.y, up(a));
  }
  for (const y of [0.12, 1.05, h.h]) bar(h.a - h.w, h.a + h.w, h.y + y, h.y + y + 0.045);
}
export function mosque(m: Mesh) {
  const y = 43.55,
    g = level(309, 0),
    { s0, s1, v0, v1 } = M,
    mid = (v0 + v1) / 2,
    top = y + 4.12,
    lid = y + 4.75,
    bay: [number, number] = [mid - 1.95, mid + 1.95],
    hall = (h: Hole[]): Hole[] => h.map((q) => ({ foil: 9, deep: 0.75, back: null, ...q }));
  /* plinth with its step */ block(m, s0 - 0.9, s1 + 3.4, v0 - 0.9, v1 + 1.2, g - 0.4, y - 0.18, 'marble');
  block(m, s0 - 0.25, s1 + 0.5, v0 - 0.25, v1 + 0.25, g, y, 'marble');
  const faces: [P, P, Hole[], [number, number][]][] = [
    /* east, open */ [[s1, v1], [s1, v0], hall([2.25, 6.15, 10.05].map((a, i) => ({ a, y, w: i === 1 ? 1.5 : 1.45, h: 2.1, rise: i === 1 ? 1.35 : 1.15 }))), [[0.42, 0.24], [4, 0.2], [8.3, 0.2], [11.88, 0.24]]],
    [[s0, v1], [s1, v1], hall([{ a: 3.55, y, w: 1.55, h: 2.1, rise: 1.2 }]), [[0.95, 0.55], [5.75, 0.35]]],
    [[s1, v0], [s0, v0], hall([{ a: 2.85, y, w: 1.55, h: 2.1, rise: 1.2 }]), [[0.65, 0.35], [5.45, 0.55]]],
    /* west, shut */ [[s0, v0], [s0, v1], [], [[2.1, 1.3], [6.15, 1.45], [10.2, 1.3]]],
  ];
  for (const [A, B, holes, panels] of faces) {
    const F = plane(A, B),
      L = F.len,
      long = L > 10,
      west = !holes.length,
      framed: Hole[] = m.lod
        ? []
        : panels.flatMap(([a, w]) =>
            (west ? [0.45, 1.3, 2.15, 3.0] : [0.5, 1.75, 3.0]).map((q) => ({ a, y: y + q, w, h: west ? 0.68 : 1, deep: 0.035, back: 'marble' as const })),
          );
    m.seed += 3;
    m.sheet(F, 0, L, y, top, { skin: 'marble', holes: [...holes, ...framed], foot: g });
    if (m.lod < 2) {
      /* the foot, bead by bead */ if (west) band(m, F, 0, L, y, y + 0.3, 0.06, 'marble');
      band(m, F, -0.12, L + 0.12, top, top + 0.1, 0.12, 'marble');
      band(m, F, -0.2, L + 0.2, top + 0.1, top + 0.2, 0.2, 'marble');
      /* spandrel frames and rosettes over the arches */ for (const h of holes) {
        grille(m, F, h, 0.3);
        const e = h.w + 0.28,
          f = h.y + h.h + h.rise! + 0.2;
        band(m, F, h.a - e, h.a + e, f, f + 0.09, 0.05, 'marble');
        for (const k of [-1, 1]) {
          band(m, F, h.a + k * e - 0.05, h.a + k * e + 0.05, y, f + 0.09, 0.05, 'marble');
          if (!m.lod) leaf(m, F, { a: h.a + k * h.w * 0.74, y: y + 3.02, w: 0.13, h: 0.13, rise: 0.13 }, 0.04, 'slab');
        }
      }
    }
    m.sheet(F, 0, L, top, lid, { skin: 'marble', foot: g - 9 });
    /* a band of small leaves in place of the parapet's plain face */ if (!m.lod)
      for (const h of every(L, 0.42, (a) => ({ a, y: top + 0.28, w: 0.13, h: 0.1, rise: 0.17 }))) leaf(m, F, h, 0.02, 'slab');
    band(m, F, -0.06, L + 0.06, lid, lid + 0.08, 0.06, 'marble');
    if (long) {
      /* the middle bay stands higher */ const [a, b] = A[1] > B[1] ? [v1 - bay[1], v1 - bay[0]] : [bay[0] - v0, bay[1] - v0];
      m.sheet((p, q, d) => F(p, q, d + 0.06), a, b, y + 3.7, lid + 0.62, { skin: 'marble', foot: g - 9 });
      band(m, F, a - 0.1, b + 0.1, lid + 0.02, lid + 0.14, 0.2, 'marble');
      band(m, F, a - 0.06, b + 0.06, lid + 0.62, lid + 0.7, 0.12, 'marble');
    }
    if (m.lod < 3) m.sheet(plane(B, A, 0.35), 0.3, L - 0.3, y + 3.95, lid, { skin: 'marble', ao: 0.8 });
  }
  /* inside */ if (m.lod < 2) {
    const t = 0.75;
    m.sheet(plane([s0 + 0.4, v1 - t], [s0 + 0.4, v0 + t]), 0, 10.8, y, top - 0.1, {
      skin: 'marble',
      ao: 0.7,
      holes: [2.1, 5.4, 8.7].map((a) => ({ a, y: y + 0.4, w: 0.85, h: 1.6, rise: 0.85, deep: 0.22, foil: 9, back: 'marble' as const })),
    });
    for (const [A, B, h] of [
      [[s1 - t, v0 + t], [s1 - t, v1 - t], [1.5, 5.4, 9.3]],
      [[s1 - t, v1 - t], [s0 + 0.4, v1 - t], [2.1]],
      [[s0 + 0.4, v0 + t], [s1 - t, v0 + t], [3.15]],
    ] as [P, P, number[]][]) {
      const F = plane(A, B);
      m.sheet(F, 0, F.len, y, top - 0.1, { skin: 'marble', ao: 0.65, holes: h.map((a) => ({ a, y, w: 1.45, h: 2.1, rise: 1.2, deep: 0.01, back: null })) });
    }
    m.quad([[s0 + 0.4, top - 0.1, v0 + t], [s1 - t, top - 0.1, v0 + t], [s1 - t, top - 0.1, v1 - t], [s0 + 0.4, top - 0.1, v1 - t]], [0, 0, 5, 0, 5, 11, 0, 11], 'marble', 0.55);
    if (!m.lod) for (const v of [v0 + 4.1, v1 - 4.1]) turned(m, s0 + 3, v, y, [[0.2, 0], [0.2, 0.3], [0.14, 0.4], [0.13, 2.1], [0.24, 2.4], [0.3, 3.95]], 'marble');
  }
  floor(m, s0 + 0.2, s1 - 0.2, v0 + 0.2, v1 - 0.2, lid - 0.35, 'marble');
  /* eight little towers on slim shafts */ const spots: P[] = [[s0, v0], [s0, v1], [s1, v0], [s1, v1], [s0, bay[0]], [s0, bay[1]], [s1, bay[0]], [s1, bay[1]]];
  for (const [i, [s, v]] of spots.entries()) {
    const up = i > 3 ? 0.35 : 0;
    turned(m, s, v, y, m.lod < 2
      ? [[0.2, 0], [0.2, 0.28], [0.13, 0.36], [0.13, 3.9], [0.19, 4.05], [0.19, 4.3], [0.13, 4.4], [0.13, 5.25 + up], [0.2, 5.33 + up], [0.2, 5.42 + up], [0.13, 5.47 + up], [0.21, 5.62 + up], [0.22, 5.78 + up], [0.13, 5.98 + up], [0.05, 6.06 + up], [0.03, 6.3 + up], [0, 6.32 + up]]
      : [[0.16, 0], [0.16, 5.4 + up], [0.2, 5.7 + up], [0, 6.3 + up]], 'marble');
  }
  /* step and slabs on the open side */ block(m, s1 + 3.4, s1 + 3.8, v0 - 0.9, v1 + 1.2, g - 0.3, g + 0.17, 'marble');
}
export function tomb(m: Mesh) {
  const { s0, s1, v0, v1 } = TOMB,
    y = 46,
    top = y + 3.55,
    t = 0.95,
    ring: [P, P][] = [[[s0, v0], [s0, v1]], [[s0, v1], [s1, v1]], [[s1, v1], [s1, v0]], [[s1, v0], [s0, v0]]],
    gate = (v1 - v0) / 2,
    mid = v0 + gate;
  for (const [i, [A, B]] of ring.entries()) {
    const F = plane(A, B),
      L = F.len,
      n = 9,
      pitch = L / n,
      door = (a: number) => i === 0 && Math.abs(a - gate) < pitch / 2,
      arch = (a: number, y0: number, deep: number): Hole => ({ a, y: y0 + 0.85, w: 0.5, h: 1.05, rise: 0.62, deep, foil: 5, back: 'pink' }),
      open: Hole = { a: gate, y: y + 0.05, w: 0.72, h: 1.75, rise: 0.75, deep: t, foil: 5, back: null },
      at = Array.from({ length: n }, (_, k) => (k + 0.5) * pitch);
    m.seed += 5;
    m.sheet(F, 0, L, y - 0.3, top, { skin: 'pink', holes: [...at.filter((a) => !door(a)).map((a) => arch(a, y, 0.38)), ...(i ? [] : [open])], reveal: 'pink' });
    const I = plane(B, A, t);
    m.sheet(I, t, L - t, y - 0.1, top, { skin: 'pink', ao: 0.95, holes: [...at.slice(1, -1).filter((a) => !door(a)).map((a) => arch(L - a, y, 0.38)), ...(i ? [] : [{ ...open, a: L - gate, deep: 0.01 }])] });
    if (!i) grille(m, F, open, 0.4);
    if (m.lod < 2) {
      for (let k = 0; k <= n; k++) for (const [G, a] of [[F, k * pitch], [I, L - k * pitch]] as const) if (G === F || (k && k < n)) band(m, G, Math.max(0, a - 0.17), Math.min(L, a + 0.17), y, top, 0.07, 'pink');
      band(m, F, 0, L, y, y + 0.4, 0.06, 'pink');
      band(m, F, 0, L, top - 0.42, top - 0.3, 0.1, 'pink');
    }
    /* the thin slab on top, on small brackets */ band(m, F, -0.25, L + 0.25, top, top + 0.13, 0.25, 'tin');
    if (!m.lod) for (const h of every(L, 0.6, (a) => ({ a, y: top - 0.17, w: 0.07, h: 0.17 }))) band(m, F, h.a - h.w, h.a + h.w, h.y, top, 0.17, 'pink');
    if (m.lod < 3) band(m, I, t - 0.12, L - t + 0.12, top, top + 0.13, 0.12, 'tin');
  }
  for (const [a, b, c, d] of [[s0, s0 + t, v0, v1], [s1 - t, s1, v0, v1], [s0 + t, s1 - t, v0, v0 + t], [s0 + t, s1 - t, v1 - t, v1]]) floor(m, a, b, c, d, top + 0.13, 'slab');
  floor(m, s0, SCREEN.s0 - 0.5, mid - 0.95, mid + 0.95, y + 0.06, 'marble');
  screen(m);
}
/** The marble screen round the grave: two pierced windows on either side of a higher bay, scalloped top. */
function screen(m: Mesh) {
  const { s0, s1, v0, v1 } = SCREEN,
    y = 46.32,
    top = y + 1.95,
    lid = top + 0.42;
  block(m, s0 - 1.1, s1 + 1.1, v0 - 1.1, v1 + 1.1, 45.8, 46.09, 'slab');
  block(m, s0 - 0.42, s1 + 0.42, v0 - 0.42, v1 + 0.42, 46, y, 'marble');
  const ring: [P, P][] = [[[s0, v0], [s0, v1]], [[s0, v1], [s1, v1]], [[s1, v1], [s1, v0]], [[s1, v0], [s0, v0]]];
  for (const [i, [A, B]] of ring.entries())
    for (const inner of [false, true]) {
      const F = inner ? plane(B, A, 0.28) : plane(A, B),
        L = F.len,
        c = L / 2,
        open = i === 0,
        deep = 0.07,
        side = [0.62, 1.42].flatMap((a) => [a, L - a]).map((a): Hole => ({ a, y: y + 0.28, w: 0.27, h: 0.75, rise: 0.5, deep, back: 'lattice' })),
        door: Hole = { a: c, y: y + (open ? 0.02 : 0.2), w: 0.46, h: open ? 1.25 : 1.05, rise: 0.58, deep: open ? 0.14 : deep, back: open ? null : 'lattice', door: open };
      if (inner && m.lod > 1) continue;
      m.seed += 3;
      m.sheet(F, inner ? 0.28 : 0, inner ? L - 0.28 : L, y, top, { skin: 'marble', holes: [...side, ...(open && m.lod > 1 ? [] : [door])].filter((h) => m.lod < 3), ao: inner ? 0.85 : 1, foot: 46 });
      /* the high bay */ m.sheet((a, q, d) => F(a, q, d + 0.05), c - 0.8, c + 0.8, y, lid + 0.18, { skin: 'marble', holes: m.lod < 3 ? [{ ...door, deep: (door.deep ?? 0) + 0.05 }] : [], foot: 46 });
      if (m.lod < 2) for (const k of [-0.8, 0.8]) band(m, F, c + k - (k < 0 ? 0 : 0.05), c + k + (k < 0 ? 0.05 : 0), y, lid + 0.18, 0.05, 'marble');
      for (const [a, b] of [[-0.05, c - 0.8], [c + 0.8, L + 0.05]]) {
        const [p, q] = inner ? [Math.max(a, 0.28), Math.min(b, L - 0.28)] : [a, b];
        band(m, F, p, q, top, top + 0.07, 0.07, 'marble');
        m.sheet(F, p, q, top, lid, { skin: 'marble', foot: 40 });
        if (!m.lod) for (const h of every(q - p, 0.24, (e) => ({ a: p + e, y: top + 0.14, w: 0.055, h: 0.08, rise: 0.09 }))) leaf(m, F, h, 0.004, 'slab');
      }
      if (!inner) band(m, F, c - 0.88, c + 0.88, lid + 0.18, lid + 0.27, 0.13, 'marble');
    }
  /* tops of the walls */ const w = 0.28;
  for (const [a, b, c, d] of [[s0, s0 + w, v0, v1], [s1 - w, s1, v0, v1], [s0 + w, s1 - w, v0, v0 + w], [s0 + w, s1 - w, v1 - w, v1]]) floor(m, a, b, c, d, lid, 'marble');
  const [cs, cv] = [(s0 + s1) / 2, (v0 + v1) / 2];
  for (const k of [s0, s1 - w]) block(m, k, k + w, cv - 0.8, cv + 0.8, lid, lid + 0.26, 'marble');
  for (const k of [v0, v1 - w]) block(m, cs - 0.8, cs + 0.8, k, k + w, lid, lid + 0.26, 'marble');
  /* the grave and its headstone, with leaves carved in it */ block(m, cs - 1.15, cs + 1.15, cv - 0.62, cv + 0.62, y, y + 0.2, 'marble');
  block(m, cs - 0.95, cs + 0.95, cv - 0.42, cv + 0.42, y + 0.2, y + 0.5, 'marble');
  if (m.lod > 1) return;
  const F = plane([cs - 0.42, cv + 0.9], [cs + 0.42, cv + 0.9]),
    B = plane([cs + 0.42, cv + 0.78], [cs - 0.42, cv + 0.78]);
  for (const G of [F, B]) {
    leaf(m, G, { a: 0.42, y, w: 0.42, h: 1.05, rise: 0.42 }, 0, 'marble');
    leaf(m, G, { a: 0.42, y: y + 0.35, w: 0.27, h: 0.6, rise: 0.26 }, 0.008, 'slab');
    leaf(m, G, { a: 0.42, y: y + 0.4, w: 0.23, h: 0.53, rise: 0.22 }, 0.014, 'marble');
  }
  block(m, cs - 0.42, cs + 0.42, cv + 0.78, cv + 0.9, y, y + 1.05, 'marble', 'marble', 'ns');
}
