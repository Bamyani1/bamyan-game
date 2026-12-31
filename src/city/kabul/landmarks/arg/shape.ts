/** The Arg of Kabul in stone: walls with pointed merlons, round towers on paved banks under red roofs, the gate with its clock tower and the outer gate. No flag, no guard. Pure: runs in the worker. */
import {
  every,
  inset,
  Mesh,
  mix,
  plane,
  prism,
  type Built,
  type Edge,
  type Face,
  type Hole,
  type Lod,
  type P,
  type Skin,
  type V,
} from '../../../brick/mesh';
import { rising } from '../../../../world/valley/yard';
import { at, BASTIONS, DRUM, FOOT, GARDEN, GATE, LOBE, OUTER, THICK, TOWERS, WALLS, type Axes } from './plan';
export const BLOCKS = ['north', 'west', 'south', 'east', 'gate', 'outer', 'garden'] as const;
export const MID: P = [4360, 20];
/** Metres above the ground: foot of the merlons, walk behind them. */
const EDGE = 7.6,
  WALK = 6.4;
/** Pointed merlons along a face, their feet at y(a). */
function merlons(m: Mesh, F: Face, len: number, y: (a: number) => number, s: Skin = 'stone', size = 1) {
  if (m.lod > 2) return;
  const n = Math.max(1, Math.round(len / (1.12 * size))),
    w = 0.42 * size,
    deep = 0.42 * size;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * len) / n,
      b = y(a),
      out: [number, number][] = [
        [-w, 0],
        [w, 0],
        [w, 0.86 * size],
        [0, 1.3 * size],
        [-w, 0.86 * size],
      ],
      f = (k: number, d: number) => F(a + out[k][0], b + out[k][1], -d),
      uv = out.flatMap(([p, q]) => [a + p, b + q]),
      side = (d: number, o: number[]) => {
        m.quad(
          [f(o[0], d), f(o[1], d), f(o[2], d), f(o[3], d)],
          o.flatMap((k) => uv.slice(k * 2, k * 2 + 2)),
          s,
          0.95,
        );
        m.quad(
          [f(o[3], d), f(o[2], d), f(o[4], d), f(o[4], d)],
          [o[3], o[2], o[4], o[4]].flatMap((k) => uv.slice(k * 2, k * 2 + 2)),
          s,
          0.95,
        );
      };
    side(0, [0, 1, 2, 4, 3]);
    side(deep, [1, 0, 4, 2, 3]);
    if (m.lod < 2)
      for (const [p, q] of [
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
      ])
        m.quad([f(p, 0), f(p, deep), f(q, deep), f(q, 0)], [0, 0, deep, 0, deep, 0.8, 0, 0.8], s, 0.9);
  }
}
const niche =
  (y: number, w: number, h: number, rise: number) =>
  (a: number): Hole => ({ a, y, w, h, rise, deep: 0.2, back: 'stone' });
/** A wall along any face of length len; g: ground along it. */
function rampart(m: Mesh, F: Face, len: number, g: (a: number) => number, step?: number) {
  const L = m.lod,
    I: Face = (a, y, d) => F(len - a, y, -THICK - d),
    J: Face = (a, y, d) => F(len - a, y, -0.5 - d),
    parts = Math.max(1, Math.round(len / 21.6)),
    top = L > 2 ? 0.7 : 0;
  m.seed += 37;
  /* in pieces, so that the blind arches follow the ground */
  for (let i = 0; i < parts; i++) {
    const a = (i * len) / parts,
      b = ((i + 1) * len) / parts,
      y = g((a + b) / 2),
      holes = L > 1 ? [] : every(b - a, 3.6, niche(y + 0.8, 1.4, 4.7, 1.2)).map((h) => ({ ...h, a: h.a + a }));
    m.sheet(F, a, b, y - 1.6, y + EDGE, { skin: 'stone', holes, step, base: (q) => g(q) - 1.6, crest: (q) => g(q) + EDGE + top, foot: y + 0.2 });
  }
  const strip = (d0: number, d1: number, y: number, s: Skin, ao: number) => {
    const n = step ? Math.ceil(len / step) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i * len) / n,
        b = ((i + 1) * len) / n;
      m.quad([F(a, g(a) + y, -d0), F(b, g(b) + y, -d0), F(b, g(b) + y, -d1), F(a, g(a) + y, -d1)], [a, 0, b, 0, b, d1 - d0, a, d1 - d0], s, ao);
    }
  };
  const back = (q: number) => g(len - q);
  if (L < 2) {
    /* a string course under the merlons */
    m.sheet((a, y, d) => F(a, y, d + 0.09), 0, len, 0, 1, { skin: 'slab', step, base: (q) => g(q) + EDGE - 0.32, crest: (q) => g(q) + EDGE });
    strip(-0.09, 0, EDGE, 'slab', 1);
  }
  m.sheet(J, 0, len, 0, 1, { skin: 'stone', step, base: (q) => back(q) + WALK, crest: (q) => back(q) + EDGE + top, ao: 0.85 });
  strip(0, 0.5, EDGE + top, 'slab', 1);
  strip(0.5, THICK, WALK, 'slab', 0.9);
  m.sheet(I, 0, len, 0, 1, { skin: 'stone', step, base: (q) => back(q) - 1.6, crest: (q) => back(q) + WALK, ao: 0.92 });
  merlons(m, F, len, (a) => g(a) + EDGE);
}
/** A face round a middle, from the angle g0 on, to the right as seen from outside. */
const arc =
  ([x, z]: P, r: number, g0: number): Face =>
  (a, _y, d) => [x + Math.sin(g0 + a / r) * (r + d), _y, z + Math.cos(g0 + a / r) * (r + d)];
const angle = (c: P, p: P) => Math.atan2(p[0] - c[0], p[1] - c[1]);
const turn = (g0: number, g1: number) => (((g1 - g0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
/** A ring of a cone between two circles, g0 and how far round. */
function cone(m: Mesh, c: P, r0: number, y0: number, r1: number, y1: number, s: Skin, seg: number, g0 = 0, round = Math.PI * 2, ao = 1) {
  const slope = Math.hypot(r0 - r1, y1 - y0),
    nr = (y1 - y0) / slope,
    ny = (r0 - r1) / slope,
    mean = Math.max(r0, r1),
    ring = (r: number, y: number, v: number) =>
      Array.from({ length: seg + 1 }, (_, i) => {
        const g = g0 + (round * i) / seg;
        return m.v([c[0] + Math.sin(g) * r, y, c[1] + Math.cos(g) * r], [Math.sin(g) * nr, ny, Math.cos(g) * nr], g * mean, v, s, ao);
      }),
    a = ring(r0, y0, 0),
    b = ring(r1, y1, slope);
  for (let i = 0; i < seg; i++) m.i.push(a[i], a[i + 1], b[i + 1], a[i], b[i + 1], b[i]);
}
function tower(m: Mesh, c: P, g: number, bare = false) {
  const L = m.lod,
    seg = [48, 32, 24, 12][L],
    foot = arc(c, FOOT, 0),
    drum = arc(c, DRUM, 0),
    f = Math.PI * 2 * FOOT,
    d = Math.PI * 2 * DRUM,
    top = bare ? 10.4 : 12;
  m.seed += 53;
  m.sheet(foot, 0, f, g - 1.8, g + 2.5, {
    skin: 'stone',
    step: f / seg,
    holes: L ? [] : every(f, 2.24, (a) => ({ a, y: g + 1.5, w: 0.16, h: 0.32, deep: 0.3 })),
    foot: g + 0.2,
  });
  cone(m, c, FOOT + 0.12, g + 2.5, FOOT - 0.4, g + 2.72, 'slab', seg);
  cone(m, c, FOOT - 0.4, g + 2.72, DRUM, g + 6.5, 'slab', seg);
  const slits = every(d, 1.77, (a) => ({ a, y: g + 8.1, w: 0.1, h: 0.42, deep: 0.35 })),
    windows = every(d, d / 8, (a) => ({ a, y: g + 8.7, w: 0.5, h: 0.75, rise: 0.4, deep: 0.45 }));
  m.sheet(drum, 0, d, g + 6.3, g + top, {
    skin: 'mud',
    step: d / seg,
    holes: L > 1 ? [] : [...windows, ...(L ? [] : slits.filter((h) => windows.every((w) => Math.abs(w.a - h.a) > 0.75)))],
    foot: g + 7,
  });
  if (bare) {
    cone(m, c, DRUM, g + top, DRUM - 0.5, g + top, 'slab', seg);
    m.sheet((a, y, e) => arc(c, DRUM - 0.5, 0)(d - a, y, -e), 0, d, g + 9.2, g + top, { skin: 'mud', step: d / seg, ao: 0.8 });
    m.flat(
      Array.from({ length: seg }, (_, i) => {
        const q = arc(c, DRUM - 0.48, 0)((i * d) / seg, 0, 0);
        return [q[0], q[2]] as P;
      }),
      g + 9.2,
      'earth',
      0.9,
    );
    merlons(m, drum, d, () => g + top, 'mud');
    return;
  }
  /* red sheet roof with a flared eave and a finial */
  const y = g + top - 0.1;
  cone(m, c, 9, y - 0.05, 10.7, y - 0.12, 'wood', seg, 0, Math.PI * 2, 0.5);
  cone(m, c, 10.7, y - 0.14, 10.7, y + 0.06, 'red', seg);
  cone(m, c, 10.7, y + 0.06, 8.2, y + 1.15, 'red', seg);
  cone(m, c, 8.2, y + 1.15, 0.7, y + 5.3, 'red', seg);
  const tip: [number, number][] = [
    [0.7, 5.3],
    [0.45, 5.7],
    [0.85, 6.2],
    [0.7, 6.7],
    [0.12, 7.2],
    [0.03, 8.4],
  ];
  for (let i = 0; i + 1 < tip.length && L < 3; i++) cone(m, c, tip[i][0], y + tip[i][1], tip[i + 1][0], y + tip[i + 1][1], 'red', L ? 6 : 12);
  if (L < 2)
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * d) / 24,
        q = (e: number, h: number, w: number): V => drum(a + w, y + h, e);
      m.quad([q(0, -1.1, -0.09), q(0, -1.1, 0.09), q(1.4, -0.15, 0.09), q(1.4, -0.15, -0.09)], [0, 0, 0.2, 0, 0.2, 1.7, 0, 1.7], 'wood', 0.6);
      for (const w of [-0.09, 0.09])
        m.quad(
          w < 0
            ? [q(0, -0.1, w), q(0, -1.1, w), q(1.4, -0.15, w), q(1.4, -0.1, w)]
            : [q(0, -1.1, w), q(0, -0.1, w), q(1.4, -0.1, w), q(1.4, -0.15, w)],
          [0, 0, 0, 1, 1, 1, 1, 0],
          'wood',
          0.6,
        );
    }
}
/** Outline of a box in a gate's axes. */
const box = (A: Axes, s0: number, s1: number, d0: number, d1: number): P[] => [at(A, s0, d1), at(A, s1, d1), at(A, s1, d0), at(A, s0, d0)];
const looks = (A: Axes, e: Edge, s: number, d: number) => e.nx * (A.u[0] * s + A.n[0] * d) + e.nz * (A.u[1] * s + A.n[1] * d) > 0.9;
/** Merlons on all sides of a box. */
function crown(m: Mesh, A: Axes, s0: number, s1: number, d0: number, d1: number, y: number, skin: Skin = 'stone', size = 1, skip = '') {
  const q = box(A, s0, s1, d0, d1);
  q.forEach((a, i) => {
    if (skip.includes('fnbs'[i])) return;
    const F = plane(a, q[(i + 1) % 4]);
    merlons(m, F, F.len, () => y, skin, size);
  });
}
function clock(m: Mesh, F: Face, a: number, y: number, r: number) {
  const n = [28, 16, 10, 6][m.lod],
    ring = (r0: number, d0: number, r1: number, d1: number, s: Skin) => {
      for (let i = 0; i < n; i++) {
        const p = (k: number, q: number, d: number): V => F(a + Math.sin((k / n) * 2 * Math.PI) * q, y + Math.cos((k / n) * 2 * Math.PI) * q, d);
        m.quad([p(i, r0, d0), p(i + 1, r0, d0), p(i + 1, r1, d1), p(i, r1, d1)], [0, 0, 1, 0, 1, 1, 0, 1], s, 0.9);
      }
    };
  ring(0, 0.1, r * 0.86, 0.1, 'white');
  ring(r * 0.86, 0.1, r * 0.88, 0.24, 'slab');
  ring(r * 0.88, 0.24, r * 1.08, 0.24, 'slab');
  ring(r * 1.08, 0.24, r * 1.1, 0, 'slab');
  if (m.lod > 1) return;
  const bar = (g: number, from: number, to: number, w: number) => {
    const x = Math.sin(g),
      z = Math.cos(g),
      p = (t: number, e: number): V => F(a + x * t + z * e, y + z * t - x * e, 0.13);
    m.quad([p(from, -w), p(from, w), p(to, w), p(to, -w)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
  };
  for (let i = 0; i < 12; i++) bar((i * Math.PI) / 6, r * 0.68, r * 0.8, i % 3 ? 0.02 : 0.04);
  bar(5.2, -0.1, r * 0.48, 0.045);
  bar(1.05, -0.1, r * 0.66, 0.03);
}
function gate(m: Mesh) {
  const A = GATE,
    g = 8.7,
    L = m.lod,
    B = box;
  /* the round fronts */
  for (const k of [-1, 1]) {
    const r = LOBE.r,
      /* from the recess to the wall */ i = [Math.acos(6.7 / r), Math.PI],
      [p0, p1] = k < 0 ? [Math.PI - i[1], Math.PI - i[0]] : i,
      F: Face = (a, y, d) => {
        const f = p0 + a / r,
          q = at(A, LOBE.s * k - Math.cos(f) * (r + d), LOBE.d + Math.sin(f) * (r + d));
        return [q[0], y, q[1]];
      },
      len = (p1 - p0) * r,
      step = len / [22, 14, 9, 5][L],
      top = g + 11 + (L > 2 ? 0.7 : 0);
    m.seed += 31;
    m.sheet(F, 0, len, g - 1.6, top, { skin: 'stone', step, holes: L > 1 ? [] : every(len, 2.75, niche(g + 1.3, 0.95, 6.2, 1.1)), foot: g + 0.2 });
    if (L < 2)
      for (const [y0, y1] of [
        [g + 0.5, g + 0.75],
        [g + 9.6, g + 9.9],
      ]) {
        m.sheet((a, y, d) => F(a, y, d + 0.12), 0, len, y0, y1, { skin: 'slab', step });
        for (let q = 0; q * step < len - 0.01; q++)
          m.quad(
            [F(q * step, y1, 0.12), F((q + 1) * step, y1, 0.12), F((q + 1) * step, y1, 0), F(q * step, y1, 0)],
            [0, 0, 1, 0, 1, 0.12, 0, 0.12],
            'slab',
          );
      }
    merlons(m, F, len, () => g + 11);
    const n = Math.round(len / step),
      rim = Array.from({ length: n + 1 }, (_, q) => {
        const v = F(q * step, 0, -0.4);
        return [v[0], v[2]] as P;
      });
    m.sheet((a, y, d) => F(len - a, y, -0.42 - d), 0, len, g + 10, top, { skin: 'stone', step, ao: 0.85 });
    if (L < 3)
      for (let q = 0; q < n; q++)
        m.quad(
          [F(q * step, g + 11, 0), F((q + 1) * step, g + 11, 0), F((q + 1) * step, g + 11, -0.42), F(q * step, g + 11, -0.42)],
          [0, 0, 1, 0, 1, 0.4, 0, 0.4],
          'slab',
        );
    m.flat(
      [...rim, at(A, 8.8 * k, -1), at(A, 22.6 * k, -1)].sort((a, b) => angle(at(A, 14 * k, 1), a) - angle(at(A, 14 * k, 1), b)),
      g + 10,
      'tin',
      0.95,
    );
  }
  /* the houses behind them: stone below, a painted storey above */
  const arched =
      (y: number, w = 0.55, h = 1.3) =>
      (a: number): Hole => ({ a, y, w, h, rise: 0.5, deep: 0.25, back: 'glass' }),
    rows = (e: Edge, y: number) => (L > 1 ? [] : every(e.len, 2.6, arched(y)));
  for (const k of [-1, 1]) {
    const s0 = k < 0 ? -24.2 : 9,
      s1 = k < 0 ? -9 : 22.4;
    prism(m, B(A, s0, s1, -25.5, -0.6), {
      y0: g - 1.6,
      roof: g + 10,
      skin: 'stone',
      roofSkin: 'tin',
      foot: g + 0.6,
      holes: (e) => (looks(A, e, 0, 1) || looks(A, e, -k, 0) ? [] : [...rows(e, g + 1.8), ...rows(e, g + 6)]),
    });
    prism(m, B(A, s0 + 1.2 * (k < 0 ? 0 : 1), s1 - 1.2 * (k < 0 ? 1 : 0), -25.5, -3), {
      y0: g + 9.9,
      roof: g + 13.9,
      top: g + 14.4,
      skin: 'cream',
      roofSkin: 'tin',
      holes: (e) => rows(e, g + 11),
    });
    if (L < 2)
      prism(m, inset([...B(A, s0 + 1.2 * (k < 0 ? 0 : 1), s1 - 1.2 * (k < 0 ? 1 : 0), -25.5, -3)].reverse(), -0.25), {
        y0: g + 14.1,
        roof: g + 14.45,
        skin: 'stone',
        roofSkin: 'slab',
      });
    const F = plane(k < 0 ? at(A, -9.2, 0) : at(A, 3.2, 0), k < 0 ? at(A, -3.2, 0) : at(A, 9.2, 0));
    m.sheet(F, 0, F.len, g - 1.6, g + 11, { skin: 'stone', holes: L > 1 ? [] : [niche(g + 1.3, 1, 5.6, 1.1)(k < 0 ? 3.6 : 2.4)] });
    merlons(m, F, F.len, () => g + 11);
    m.quad(
      [
        at3(A, k < 0 ? -9.2 : 3.2, 0, g + 11),
        at3(A, k < 0 ? -3.2 : 9.2, 0, g + 11),
        at3(A, k < 0 ? -3.2 : 9.2, -0.7, g + 11),
        at3(A, k < 0 ? -9.2 : 3.2, -0.7, g + 11),
      ],
      [0, 0, 6, 0, 6, 0.7, 0, 0.7],
      'slab',
    );
  }
  /* between them the way through, and a low round roof over it */
  const way = 2.7,
    crown0 = g + 7.4,
    door = (len: number, w: number, h: number, rise: number, deep: number): Hole => ({
      a: len / 2,
      y: g - 1.6,
      w,
      h: h + 1.6,
      rise,
      deep,
      back: null,
      door: true,
    });
  prism(m, B(A, -9, 9, -25.2, -0.7), {
    y0: g - 1.6,
    roof: g + 8.6,
    top: g + 9.4,
    skin: 'stone',
    roofSkin: 'tin',
    skip: (e) => looks(A, e, 1, 0) || looks(A, e, -1, 0),
    holes: (e, len) => [
      door(len, way, 4.6, 2.2, 0.8),
      ...(L < 2 && looks(A, e, 0, -1) ? [arched(g + 2, 0.7, 2.6)(3), arched(g + 2, 0.7, 2.6)(len - 3)] : []),
    ],
  });
  for (const k of [-1, 1]) {
    const F = k < 0 ? plane(at(A, -way, 0), at(A, -way, -24.6)) : plane(at(A, way, -24.6), at(A, way, 0));
    m.sheet(F, 0, F.len, g - 1.6, crown0, { skin: 'stone', ao: 0.6, holes: L > 1 ? [] : every(F.len, 4.8, niche(g + 0.9, 1.5, 3, 1.1)) });
  }
  m.quad(
    [at3(A, -way, -24.6, crown0), at3(A, way, -24.6, crown0), at3(A, way, 0, crown0), at3(A, -way, 0, crown0)],
    [0, 0, 5.4, 0, 5.4, 24, 0, 24],
    'cream',
    0.45,
  );
  {
    const c = at(A, 0, -9),
      n = [32, 20, 12, 8][L];
    m.sheet(arc(c, 5, 0), 0, 10 * Math.PI, g + 8.5, g + 10.2, { skin: 'cream', step: (10 * Math.PI) / n });
    cone(m, c, 5.4, g + 10.2, 5.4, g + 10.45, 'tin', n);
    cone(m, c, 5.4, g + 10.45, 0.01, g + 11.1, 'tin', n);
  }
  /* the same arch from inside */
  const inner = (k: number, d: number, h: number, rise: number, w: number, y: number) => {
    const F = k > 0 ? plane(at(A, -way, d), at(A, way, d)) : plane(at(A, way, d), at(A, -way, d));
    m.sheet(F, 0, F.len, g - 1.6, y, {
      skin: 'stone',
      ao: 0.55,
      holes: [{ a: way, y: g - 1.6, w, h: h + 1.6, rise, deep: 0.05, back: null, door: true }],
    });
  };
  inner(1, -24.4, 4.6, 2.2, way - 0.02, crown0);
  inner(-1, 4.3, 4, 2.4, 2.15, g + 7);
  /* the clock tower */
  const w = 3.5,
    d0 = -1.4,
    d1 = 5.2,
    top = g + 21.6;
  prism(m, B(A, -w, w, d0, d1), {
    y0: g - 1.6,
    roof: top,
    skin: 'stone',
    roofSkin: 'tin',
    foot: g + 0.4,
    holes: (e, len) =>
      looks(A, e, 0, 1)
        ? [door(len, 2.15, 4, 2.4, 0.9)]
        : looks(A, e, 0, -1)
          ? [door(len, 2.15, 4, 2.4, 0.9)]
          : L > 1
            ? []
            : [arched(g + 13.4, 0.4, 1.5)(len / 2)],
  });
  for (const k of [-1, 1]) {
    const F = k < 0 ? plane(at(A, -2.2, d1 - 0.8), at(A, -2.2, d0)) : plane(at(A, 2.2, d0), at(A, 2.2, d1 - 0.8));
    m.sheet(F, 0, F.len, g - 1.6, g + 7, { skin: 'stone', ao: 0.6 });
  }
  m.quad(
    [at3(A, -2.2, d0, g + 6.9), at3(A, 2.2, d0, g + 6.9), at3(A, 2.2, d1 - 0.8, g + 6.9), at3(A, -2.2, d1 - 0.8, g + 6.9)],
    [0, 0, 4.4, 0, 4.4, 6, 0, 6],
    'cream',
    0.45,
  );
  const front = plane(at(A, -w, d1), at(A, w, d1));
  if (L < 2) {
    /* a stone frame round the arch, a slit over it */
    m.sheet((a, y, d) => front(a, y, d + 0.14), w - 2.9, w + 2.9, g - 1, g + 8.1, {
      skin: 'slab',
      holes: [{ a: w, y: g - 1.6, w: 2.2, h: 5.6, rise: 2.45, deep: 0.14, back: null, door: true }],
    });
    for (const s of [-2.9, 2.9])
      m.quad(
        s < 0
          ? [front(w + s, g - 1, 0), front(w + s, g - 1, 0.14), front(w + s, g + 8.1, 0.14), front(w + s, g + 8.1, 0)]
          : [front(w + s, g - 1, 0.14), front(w + s, g - 1, 0), front(w + s, g + 8.1, 0), front(w + s, g + 8.1, 0.14)],
        [0, 0, 0.14, 0, 0.14, 9, 0, 9],
        'slab',
        0.9,
      );
    m.quad(
      [front(w - 2.9, g + 8.1, 0.14), front(w + 2.9, g + 8.1, 0.14), front(w + 2.9, g + 8.1, 0), front(w - 2.9, g + 8.1, 0)],
      [0, 0, 5.8, 0, 5.8, 0.14, 0, 0.14],
      'slab',
    );
  }
  for (const [a, b, sgn] of [
    [at(A, -w, d1), at(A, w, d1), 1],
    [at(A, w, d0), at(A, -w, d0), 1],
  ] as [P, P, number][])
    clock(m, plane(a, b), w * sgn, g + 18, 1.25);
  /* its pale ribbed head */
  const head = 0.28;
  prism(m, B(A, -w - head, w + head, d0 - head, d1 + head), {
    y0: top - 0.3,
    roof: top + 1.7,
    top: top + 1.9,
    skin: 'cream',
    roofSkin: 'tin',
    pt: 0.42,
  });
  if (L < 2)
    B(A, -w - head, w + head, d0 - head, d1 + head).forEach((a, i, q) => {
      const F = plane(a, q[(i + 1) % 4]),
        n = Math.round(F.len / 0.5);
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) * F.len) / n;
        m.sheet((s, y, d) => F(s, y, d + 0.1), x - 0.11, x + 0.11, top - 0.1, top + 1.6, { skin: 'white' });
        for (const e of [-0.11, 0.11])
          m.quad(
            e < 0
              ? [F(x + e, top - 0.1, 0), F(x + e, top - 0.1, 0.1), F(x + e, top + 1.6, 0.1), F(x + e, top + 1.6, 0)]
              : [F(x + e, top - 0.1, 0.1), F(x + e, top - 0.1, 0), F(x + e, top + 1.6, 0), F(x + e, top + 1.6, 0.1)],
            [0, 0, 0.1, 0, 0.1, 1, 0, 1],
            'cream',
            0.7,
          );
      }
    });
  crown(m, A, -w - head, w + head, d0 - head, d1 + head, top + 1.9, 'cream', 0.72);
}
const at3 = (A: Axes, s: number, d: number, y: number): V => {
  const q = at(A, s, d);
  return [q[0], y, q[1]];
};
/** Black iron bars with spear heads between two feet; thicker and fewer far away, so that they stay as dense. */
function grille(m: Mesh, a: V, b: V, h: number) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]),
    ux = (b[0] - a[0]) / len,
    uz = (b[2] - a[2]) / len,
    [gap, w] = [
      [0.16, 0.022],
      [0.16, 0.022],
      [0.4, 0.06],
      [0.8, 0.12],
    ][m.lod],
    /* a flat piece seen from both sides, and at close range one across it */ flat = (
      s0: number,
      y0: number,
      s1: number,
      y1: number,
      cross = false,
    ) => {
      const c = (s: number, y: number, o = 0): V => [a[0] + ux * s - uz * o, a[1] + y, a[2] + uz * s + ux * o],
        t = (s1 - s0) / 2,
        q: V[][] = [[c(s0, y0), c(s1, y0), c(s1, y1), c(s0, y1)]];
      if (cross) q.push([c(s0 + t, y0, -t), c(s0 + t, y0, t), c(s0 + t, y1, t), c(s0 + t, y1, -t)]);
      for (const [d, e, f, g] of q)
        for (const v of [
          [d, e, f, g],
          [e, d, g, f],
        ])
          m.quad(v as [V, V, V, V], [0, 0, 0, 0, 0, 0, 0, 0], 'dark');
    };
  const n = Math.max(2, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const s = (i * len) / n,
      post = i === 0 || i === n;
    flat(s - (post ? 0.04 : w), 0.05, s + (post ? 0.04 : w), h - (post ? 0 : 0.12), m.lod < 2);
    if (m.lod < 2 && !post) flat(s - 0.04, h - 0.16, s + 0.04, h);
  }
  for (const y of [0.15, 1.15, h - 0.4]) flat(0, y, len, y + 0.07);
}
/** What stands in the two gardens: kerbs, hedges, the white platform. Places from the picture of 2022; what the platform carries can't be seen there, so it is left plain. */
function garden(m: Mesh) {
  const L = m.lod,
    A = OUTER,
    slope = (x: number, z: number) => rising(GARDEN, x, z),
    y = (s: number) => slope(...at(A, s, 0)),
    /* a low box over the even ground, in pieces that climb with it */ low = (
      s0: number,
      s1: number,
      d0: number,
      d1: number,
      h: number,
      skin: Skin,
      top: Skin = skin,
    ) => {
      const n = L > 1 ? 1 : Math.max(1, Math.round((s1 - s0) / 12));
      for (let i = 0; i < n; i++) {
        const a = mix(s0, s1, i / n),
          b = mix(s0, s1, (i + 1) / n);
        prism(m, box(A, a, b, d0, d1), { y0: Math.min(y(a), y(b)) - 0.3, roof: y((a + b) / 2) + h, skin, roofSkin: top });
      }
    },
    hedge = (s0: number, s1: number, d0: number, d1: number, h = 0.75) => {
      if (L > 2) return;
      low(s0, s1, d0, d1, h - 0.12, 'hedge');
      if (!L) low(s0 + 0.12, s1 - 0.12, d0 + 0.12, d1 - 0.12, h, 'hedge');
    },
    /* clipped bushes in a row along the avenue */ bushes = (s: number, d0: number, d1: number) => {
      const n = L > 1 ? 1 : Math.round((d1 - d0) / 2.6),
        e = (d1 - d0) / n;
      for (let i = 0; i < n; i++) hedge(s - 0.55, s + 0.55, d0 + i * e, d0 + (i + 1) * e - (L > 1 ? 0 : 0.7), 0.95);
    };
  /* pavements beside the avenue, the strip between its two ways */
  low(7, 11, -70, -9, 0.14, 'slab');
  low(-12.6, -10.6, -70, -28, 0.14, 'slab');
  low(-3, 0.4, -62, -14, 0.2, 'slab', 'grass');
  hedge(-2.1, -0.5, -60.5, -52.5);
  hedge(-2.1, -0.5, -47.5, -29.5);
  hedge(-2.1, -0.5, -24.5, -15.5);
  bushes(12.4, -70, -10);
  bushes(-13.6, -70, -28);
  /* round the lawns, open where a path begins */
  for (const [a, b] of [
    [-105.5, -64],
    [-59.5, -19.5],
  ]) {
    hedge(a, b, -25.3, -24.6);
    hedge(a, b, -75.6, -74.9);
  }
  for (const [a, b] of [
    [-74, -50.6],
    [-46.2, -26],
  ])
    hedge(-105.6, -104.9, a, b);
  hedge(107.6, 108.3, -67.6, -39.5);
  hedge(107.6, 108.3, -24.5, 3.5);
  hedge(44, 108, -72.3, -71.7);
  /* the platform in two steps, four small squares round it, the end of the long path */
  low(-69.8, -53.2, -54.6, -40.8, 0.3, 'slab');
  low(-66.4, -56.6, -51.2, -44.2, 0.75, 'white');
  if (L < 3)
    for (const [s, d] of [
      [-84, -60],
      [-39.3, -57.6],
      [-83.6, -37],
      [-40.5, -34.6],
    ])
      low(s - 2, s + 2, d - 2, d + 2, 0.12, 'slab');
  low(102.6, 108.9, -38.6, -25.2, 0.12, 'slab');
}
/** Two stone wings with pillars and tall end houses, iron gates between them that stand open. */
function outer(m: Mesh) {
  const A = OUTER,
    L = m.lod,
    B = box;
  for (const k of [-1, 1]) {
    const g = k < 0 ? 8.7 : 9.5,
      S = (a: number, b: number): [number, number] => (k < 0 ? [-b, -a] : [a, b]),
      [f0, f1] = k < 0 ? [3.2, -3] : [4, -1.3],
      win =
        (y: number, w = 0.5, h = 1.5) =>
        (a: number): Hole => ({ a, y, w, h, deep: 0.3, back: 'glass' });
    /* wing: a body, and before it a roof on pillars */
    prism(m, B(A, ...S(6.5, 27.4), f1, f0 - 1.2), {
      y0: g - 1.8,
      roof: g + 8.7,
      top: g + 9.4,
      skin: 'stone',
      roofSkin: 'tin',
      skip: (e) => looks(A, e, k, 0),
      foot: g + 0.4,
      holes: (e, len) =>
        L > 1 || Math.abs(len - 20.9) > 0.1
          ? []
          : [...every(len, 3.5, win(g + 1.4, 0.65, 1.9), 2.2), ...every(len, 3.5, win(g + 5.2, 0.65, 1.5), 2.2)],
    });
    prism(m, B(A, ...S(6.5, 15), f1 - 2.6, f1 + 0.2), {
      y0: g - 1.8,
      roof: g + 8.7,
      top: g + 9.4,
      skin: 'stone',
      roofSkin: 'tin',
      holes: (e, len) => (L > 1 || len < 6 ? [] : every(len, 2.8, win(g + 4.4))),
    });
    const y = g + 7.1;
    prism(m, B(A, ...S(6.3, 27.4), f0 - 1.3, f0 + 1.9), { y0: y, roof: g + 9.4, skin: 'stone', roofSkin: 'tin' });
    if (L < 2) prism(m, B(A, ...S(6.15, 27.4), f0 - 1.3, f0 + 2.05), { y0: g + 9.1, roof: g + 9.55, skin: 'slab', roofSkin: 'slab' });
    m.quad(
      [
        at3(A, S(6.3, 27.4)[0], f0 - 1.3, y),
        at3(A, S(6.3, 27.4)[1], f0 - 1.3, y),
        at3(A, S(6.3, 27.4)[1], f0 + 1.9, y),
        at3(A, S(6.3, 27.4)[0], f0 + 1.9, y),
      ],
      [0, 0, 21, 0, 21, 3.2, 0, 3.2],
      'cream',
      0.6,
    );
    prism(m, B(A, ...S(6.3, 9), f0 - 1.3, f0 + 1.9), {
      y0: g - 1.8,
      roof: y,
      skin: 'stone',
      foot: g + 0.4,
      holes: (e) =>
        L < 3 && Math.abs(e.len - 2.7) < 0.01 && looks(A, e, 0, 1) ? [{ a: 1.35, y: g + 0.1, w: 0.75, h: 2, rise: 0.75, deep: 0.6 }] : [],
    });
    for (let i = 0; i < 5; i++) {
      const s = 11.9 + i * 3.4;
      prism(m, B(A, ...S(s, s + 0.95), f0 + 0.85, f0 + 1.75), { y0: g - 1.8, roof: y, skin: 'stone', foot: g + 0.4 });
    }
    m.quad(
      [
        at3(A, S(9, 27.4)[0], f0 + 1.9, g + 0.18),
        at3(A, S(9, 27.4)[1], f0 + 1.9, g + 0.18),
        at3(A, S(9, 27.4)[1], f0 - 1.3, g + 0.18),
        at3(A, S(9, 27.4)[0], f0 - 1.3, g + 0.18),
      ],
      [0, 0, 18, 0, 18, 3.2, 0, 3.2],
      'slab',
      0.8,
    );
    /* the end house: a long part and a taller box at the square */
    const [d0, d1, gg] = k < 0 ? [-7, 19, 9] : [-2.8, 22.5, 10.2],
      cut = d1 - 7.2;
    prism(m, B(A, ...S(27.4, 36.2), d0, cut), {
      y0: gg - 2.5,
      roof: gg + 10.4,
      top: gg + 11,
      skin: 'stone',
      roofSkin: 'tin',
      foot: gg + 0.4,
      holes: (e) =>
        L > 1 || !(looks(A, e, 1, 0) || looks(A, e, -1, 0))
          ? []
          : [...every(e.len, 3.2, win(gg + 1.6, 0.5, 1.7)), ...every(e.len, 3.2, win(gg + 6, 0.5, 1.7))],
    });
    prism(m, B(A, ...S(26.8, 36.4), cut, d1), {
      y0: gg - 2.5,
      roof: gg + 11.6,
      top: gg + 12.6,
      skin: 'stone',
      roofSkin: 'tin',
      foot: gg + 0.4,
      pt: 0.5,
      holes: (e) =>
        L < 3 && looks(A, e, -k, 0)
          ? [
              { a: e.len / 2, y: gg + 0.1, w: 0.8, h: 2.1, rise: 0.8, deep: 0.5 },
              ...(L < 2 ? [win(gg + 6.6, 0.35, 1.5)(e.len / 2 - 1.3), win(gg + 6.6, 0.35, 1.5)(e.len / 2 + 1.3)] : []),
            ]
          : [],
    });
    if (L < 2) prism(m, B(A, ...S(26.68, 36.52), cut - 0.12, d1 + 0.12), { y0: gg + 12.35, roof: gg + 12.7, skin: 'slab', roofSkin: 'tin' });
  }
  const g = 8.95;
  for (const k of [-1, 1]) {
    const q = (e: number, y: number): [V, V, V, V] =>
      box(A, 3.6 * k - e, 3.6 * k + e, 0.8 - e, 0.8 + e).map((v) => [v[0], y, v[1]] as V) as [V, V, V, V];
    prism(m, box(A, 3.6 * k - 0.85, 3.6 * k + 0.85, -0.05, 1.65), { y0: g - 1.5, roof: g + 4.3, skin: 'stone' });
    prism(m, box(A, 3.6 * k - 0.97, 3.6 * k + 0.97, -0.17, 1.77), { y0: g + 4.2, roof: g + 4.42, skin: 'slab', roofSkin: 'slab' });
    /* an iron lantern, wider at its top */
    const lamp = (e0: number, y0: number, e1: number, y1: number, s: Skin) => {
      const a = q(e0, y0),
        b = q(e1, y1);
      for (let i = 0; i < 4; i++) m.quad([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], [0, 0, 1, 0, 1, 1, 0, 1], s, 0.9);
    };
    if (L < 3) {
      lamp(0.12, g + 4.4, 0.12, g + 4.7, 'dark');
      lamp(0.34, g + 4.7, 0.56, g + 5.75, 'dark');
      lamp(0.66, g + 5.7, 0.66, g + 5.85, 'dark');
      lamp(0.66, g + 5.85, 0.1, g + 6.15, 'dark');
      lamp(0.08, g + 6.15, 0.03, g + 6.5, 'dark');
    }
    if (!L)
      for (let i = 0; i < 4; i++) {
        const a = q(0.36, g + 4.78),
          b = q(0.545, g + 5.62),
          n = [
            [A.n[0], A.n[1]],
            [A.u[0], A.u[1]],
            [-A.n[0], -A.n[1]],
            [-A.u[0], -A.u[1]],
          ][i],
          o = (v: V, w: V, t: number): V => [mix(v[0], w[0], t) + n[0] * 0.02, v[1], mix(v[2], w[2], t) + n[1] * 0.02];
        for (const [t0, t1] of [
          [0.08, 0.46],
          [0.54, 0.92],
        ])
          m.quad(
            [o(a[i], a[(i + 1) % 4], t0), o(a[i], a[(i + 1) % 4], t1), o(b[i], b[(i + 1) % 4], t1), o(b[i], b[(i + 1) % 4], t0)],
            [0, 0, 1, 0, 1, 1, 0, 1],
            'cream',
          );
      }
    /* the fence beside it, and the open leaf */
    grille(m, at3(A, 4.45 * k, 0.8, g), at3(A, 6.5 * k, 0.8, g), 3.5);
    grille(m, at3(A, 2.72 * k, 0.1, g), at3(A, 1.75 * k, -2.45, g), 3.5);
  }
}
/** Straight walls run on over the bank and end inside the drum of the tower. */
function reach(p: P, ux: number, uz: number): number {
  for (const t of TOWERS) {
    const l = (t.c[0] - p[0]) * ux + (t.c[1] - p[1]) * uz;
    if (Math.hypot(t.c[0] - p[0], t.c[1] - p[1]) < FOOT + 1 && l > 0) return Math.max(0, l - 2.5);
  }
  /* into the round fronts of the gate */ return Math.hypot(GATE.c[0] - p[0], GATE.c[1] - p[1]) < 30 ? 1.8 : 0;
}
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'slab';
  if (b === 'gate') gate(m);
  else if (b === 'outer') outer(m);
  else if (b === 'garden') garden(m);
  for (const w of WALLS) {
    if (w.id !== b) continue;
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
      ux = (w.b[0] - w.a[0]) / l,
      uz = (w.b[1] - w.a[1]) / l,
      e0 = reach(w.a, -ux, -uz),
      e1 = reach(w.b, ux, uz),
      A: P = [w.a[0] - ux * e0, w.a[1] - uz * e0],
      B: P = [w.b[0] + ux * e1, w.b[1] + uz * e1],
      F = plane(A, B);
    rampart(m, F, F.len, (a) => mix(w.g[0], w.g[1], Math.max(0, Math.min(1, (a - e0) / l))));
  }
  for (const t of BASTIONS) {
    if (t.id !== b) continue;
    const g0 = angle(t.c, t.a),
      len = turn(g0, angle(t.c, t.b)) * t.r;
    rampart(m, arc(t.c, t.r, g0), len, () => t.g, len / [18, 12, 8, 5][lod]);
  }
  for (const t of TOWERS) if (t.id === b) tower(m, t.c, t.g, t.bare);
  return m.data();
}
