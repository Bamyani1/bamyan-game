/** Gulbahar Center: plan.ts. Three cream towers with pink balconies on a stone-clad mall with brown portals, a yellow mosque before it. */
import { lathe, slab } from '../../../brick/bits';
import { prism, type Face, type Hole, type Mesh, type P } from '../../../brick/mesh';
import { fence, letters, slope } from '../kit';
import { flats, type Col, type Zone } from './flats';
import { GUL } from './plan';
import { boards, glazed, hut, railing, shops, tanks, wall, type Wall, type Board } from './parts';
const { G, H, ST } = GUL,
  N = 11;
const c = (k: Col['k'], a: number, b: number, from?: number, to?: number): Col => ({ k, a, b, from, to });
const mirror = (l: Zone[], L: number): Zone[] => l.map((z) => ({ ...z, a: L - z.b, b: L - z.a, c: z.c.map((q) => ({ ...q, a: L - q.b, b: L - q.a })) })).reverse();
/** On a tower: metres along its front from the left, metres back. Mirrored, left and right change places. */
type Leg = { at: (u: number, v: number) => P; flip: boolean; w: number; l: number };
const leg = (A: P, B: P, l: number, flip = false): Leg => {
  const w = Math.hypot(B[0] - A[0], B[1] - A[1]),
    [x, z] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w];
  return { w, l, flip, at: (u, v) => ((u = flip ? w - u : u), [A[0] + x * u + z * v, A[1] + z * u - x * v]) };
};
function face(m: Mesh, t: Leg, p: P, q: P, zones: (L: number) => Zone[], y = H.podium) {
  const [a, b] = [t.at(...p), t.at(...q)],
    F = t.flip ? wall(b, a) : wall(a, b),
    z = zones(F.len);
  flats(m, F, y, ST, G, t.flip ? mirror(z, F.len) : z);
  return F;
}
const row = (L: number, n: number, gap = 4.2): Zone[] => [{ a: 0, b: L, s: 'ivory', n, c: Array.from({ length: Math.floor((L - 1) / gap) }, (_, i) => c(i % 3 === 1 ? 'big' : 'win', 1.2 + i * gap, 1.2 + i * gap + (i % 3 === 1 ? 2.2 : 1.5))) }];
/** Pink zones with balconies between cream ones with windows. */
const long = (L: number): Zone[] => [
  { a: 0, b: 4.5, s: 'ivory', n: N, d: 0.35, c: [c('big', 0.9, 3.6)] },
  { a: 4.5, b: 15, s: 'pink', n: N + 1, rail: 'pink', c: [c('big', 5.2, 6.9), c('loggia', 8, 12.4), c('win', 13.2, 14.4)] },
  { a: 15, b: 27, s: 'ivory', n: N - 1, c: [...[16.6, 20.2, 23.8].map((a) => c('win', a, a + 1.5, 0, N - 3)), c('loggia', 16, 21, N - 3), c('loggia', 21.4, 26.4, N - 3)] },
  { a: 27, b: 33.4, s: 'pink', n: N + 1, rail: 'pink', c: [c('loggia', 27.6, 30), c('big', 30.9, 32.8)] },
  { a: 33.4, b: L, s: 'ivory', n: N + 1, c: [c('big', 34.6, 37.2), c('loggia', 38.6, 41), ...(L > 45 ? [c('big', 42.4, 44.8)] : []), ...(L > 54 ? [c('win', 46.8, 48.3), c('win', 50, 51.5), c('big', 52.6, 54.2)] : [])] },
];
const inner = (L: number): Zone[] => [
  { a: 0, b: 8.6, s: 'ivory', n: N, c: [c('big', 1.3, 3.7), c('loggia', 5.3, 7.6)] },
  { a: 8.6, b: 14, s: 'pink', n: N, d: 0.3, rail: 'pink', c: [c('big', 9.4, 11), c('bal', 11.9, 13.2)] },
  { a: 14, b: L, s: 'ivory', n: N + 1, c: Array.from({ length: Math.floor((L - 15) / 5.2) }, (_, i) => c('big', 15.4 + i * 5.2, 17.6 + i * 5.2)) },
];
/** The pink wall over the infilled storeys of the long fronts. */
function panel(m: Mesh, F: Wall, a: number, b: number, k: number, n: number, wins: number, d = 0.02) {
  const y = H.podium + k * ST;
  if (m.lod < 3) slab(m, F, a, b, y + 0.1, y + n * ST - 0.1, 0, d + 0.25, 'pink');
  else m.quad([F(a, y, 0.1), F(b, y, 0.1), F(b, y + n * ST, 0.1), F(a, y + n * ST, 0.1)], [a, y, b, y, b, y + n * ST, a, y + n * ST], 'pink');
  for (let i = 0; i < wins * n; i++) {
    const x = a + ((i % wins) + 0.5) * ((b - a) / wins),
      e = y + Math.floor(i / wins) * ST + 1;
    m.quad([F(x - 0.7, e, d + 0.27), F(x + 0.7, e, d + 0.27), F(x + 0.7, e + 1.4, d + 0.27), F(x - 0.7, e + 1.4, d + 0.27)], [i * 7.01, 0, i * 7.01 + 0.98, 0, i * 7.01 + 0.98, 1, i * 7.01, 1], 'home');
  }
}
/** Storeys on the roof: set back, with a flat metal roof that hangs over. */
function crown(m: Mesh, t: Leg, u0: number, u1: number, v0: number, v1: number, y: number, h: number, pink = false) {
  const q: P[] = [t.at(u0, v0), t.at(u1, v0), t.at(u1, v1), t.at(u0, v1)];
  prism(m, q, { y0: y - 0.2, roof: y + h, skin: pink ? 'pink' : 'ivory', roofSkin: 'zinc' });
  const o: P[] = [t.at(u0 - 0.7, v0 - 0.7), t.at(u1 + 0.7, v0 - 0.7), t.at(u1 + 0.7, v1 + 0.7), t.at(u0 - 0.7, v1 + 0.7)];
  prism(m, o, { y0: y + h, roof: y + h + 0.35, skin: pink ? 'pink' : 'ivory', roofSkin: 'zinc' });
  if (m.lod > 2) return;
  for (let i = 0; i < 4; i++) {
    const F = t.flip ? wall(q[(i + 1) % 4], q[i]) : wall(q[i], q[(i + 1) % 4]),
      n = Math.max(1, Math.floor(F.len / 4));
    for (let k = 0; k < n; k++) m.quad([F((k + 0.2) * (F.len / n), y + 0.9, 0.04), F((k + 0.8) * (F.len / n), y + 0.9, 0.04), F((k + 0.8) * (F.len / n), y + 2.3, 0.04), F((k + 0.2) * (F.len / n), y + 2.3, 0.04)], [k * 5.01, 0, k * 5.01 + 0.98, 0, k * 5.01 + 0.98, 1, k * 5.01, 1], 'home');
  }
}
const edge = (m: Mesh, t: Leg, l: P[]) => l.slice(1).forEach((q, i) => {
  const F = t.flip ? wall(t.at(...q), t.at(...l[i])) : wall(t.at(...l[i]), t.at(...q));
  railing(m, F, 0, F.len, H.terrace + 0.5, -0.1, 0.8, 'slate', 0.2);
});
function outer(m: Mesh, t: Leg) {
  const { w, l } = t,
    [f, g, h]: P[] = [[8.5, 0], [12.2, 5.1], [w, 11]],
    top = H.terrace;
  /* front, two faces across the corner, the long side, the court side, the back */
  const F = face(m, t, [0, 0], f, (L) => [
    { a: 0, b: 1.9, s: 'ivory', n: N, c: [c('win', 0.5, 1.4)] },
    { a: 1.9, b: 7.1, s: 'pink', n: N, d: 0.5, rail: 'pink', c: [c('loggia', 2.5, 6.6, 0, N - 1)] },
    { a: 7.1, b: L, s: 'ivory', n: N, c: [] },
  ]);
  if (m.lod < 3) m.quad([F(t.flip ? F.len - 6.6 : 2.5, top - 2.2, 0.56), F(t.flip ? F.len - 2.5 : 6.6, top - 2.2, 0.56), F(t.flip ? F.len - 2.5 : 6.6, top - 0.1, 0.56), F(t.flip ? F.len - 6.6 : 2.5, top - 0.1, 0.56)], [0, 0, 4, 0, 4, 2, 0, 2], 'pink');
  face(m, t, f, g, (L) => [{ a: 0, b: L, s: 'ivory', n: N, c: [c('win', 2.2, 3.8)] }]);
  face(m, t, g, h, (L) => [
    { a: 0, b: 3.6, s: 'ivory', n: N, rail: 'pink', c: [c('bal', 1.2, 2.8, 0, N - 1)] },
    { a: 3.6, b: L, s: 'ivory', n: N, c: [c('win', 4.4, 5.3), c('win', 6.5, 7.4)] },
  ]);
  const S = face(m, t, h, [w, l], long),
    inn = face(m, t, [0, l], [0, 0], (L) => mirror(inner(L), L));
  face(m, t, [w, l], [0, l], (L) => row(L, N + 1));
  panel(m, S, t.flip ? S.len - 27 : 15, t.flip ? S.len - 15 : 27, N - 1, 2, 3);
  const back = inn.len - 14,
    V = 15.5;
  prism(m, [t.at(0, 0), ...[f, g, h].map((q) => t.at(...q)), t.at(w, V), t.at(0, V)], { y0: top - 0.05, roof: top, top: top + 0.5, skin: 'ivory', roofSkin: 'cement' });
  prism(m, [t.at(0, l - back), t.at(w, l - back), t.at(w, l), t.at(0, l)], { y0: top - 0.05, roof: top + ST, top: top + ST + 0.6, skin: 'ivory', roofSkin: 'cement' });
  edge(m, t, [[0, 0], f, g, h, [w, V]]);
  crown(m, t, 3, w - 3, 14, 23, top + ST, 3, true);
  crown(m, t, 4, w - 4, 36, 46, top + ST, 2.8);
  hut(m, wall(t.at(t.flip ? w : 0, 6), t.at(t.flip ? 0 : w, 6)), 3, 11, -7, -1.5, top, 3, 'ivory', 'zinc');
  tanks(m, top + ST, [t.at(4, 27), t.at(6.2, 27), t.at(4, 51)]);
}
function middle(m: Mesh, t: Leg) {
  const { w, l } = t,
    top = H.terrace,
    V = 14,
    F = face(m, t, [0, 0], [w, 0], (L) => [
      {
        a: 0, b: L, s: 'ivory', n: N,
        c: [c('win', 0.6, 1.5), c('loggia', 2.6, 8, 5), c('loggia', 8.5, 13.6, 5), c('win', 14.7, 15.6, 5), c('loggia', 16.8, 21.8, 5), c('win', L - 1.5, L - 0.6), c('loggia', 2.6, 8, 3, 4), c('loggia', 8.5, 13.6, 3, 4), c('big', 2.4, 4.4, 0, 3), c('big', 18.2, 21.4, 0, 5), ...[6.6, 9.8, 13].map((a) => c('win', a, a + 1.5, 0, 3))],
      },
    ]);
  panel(m, F, 4.8, 16.4, 4, 1, 3);
  face(m, t, [w, 0], [w, l], inner);
  face(m, t, [0, l], [0, 0], (L) => mirror(inner(L), L));
  face(m, t, [w, l], [0, l], (L) => row(L, N + 1));
  prism(m, [t.at(0, 0), t.at(w, 0), t.at(w, V), t.at(0, V)], { y0: top - 0.05, roof: top, top: top + 0.5, skin: 'ivory', roofSkin: 'cement' });
  prism(m, [t.at(0, V), t.at(w, V), t.at(w, l), t.at(0, l)], { y0: top - 0.05, roof: top + ST, top: top + ST + 0.6, skin: 'ivory', roofSkin: 'cement' });
  edge(m, t, [[0, V], [0, 0], [w, 0], [w, V]]);
  crown(m, t, 4, w - 4, 17, 27, top + ST, 3);
  crown(m, t, 5, w - 5, 38, 47, top + ST, 3);
  /* the pavilion on the terrace */
  const P0 = t.at(14.5, 3),
    P1 = t.at(20.5, 3);
  hut(m, wall(P0, P1), 0, 6, -5.5, 0, top, 2.5, 'tealpane', 'zinc');
  const K = wall(P0, P1),
    y = top + 2.6,
    peak = K(3, y + 1.7, -2.75);
  for (const [a, b] of [[K(-0.6, y, 0.6), K(6.6, y, 0.6)], [K(6.6, y, 0.6), K(6.6, y, -6.1)], [K(6.6, y, -6.1), K(-0.6, y, -6.1)], [K(-0.6, y, -6.1), K(-0.6, y, 0.6)]]) m.quad([a, b, peak, peak], [0, 0, 6, 0, 3, 3, 3, 3], 'zinc');
}
/** Stone panels, three rows of wide windows between pilasters and bands, a balustrade. */
function stone(m: Mesh, F: Wall, o: { free?: [number, number]; plain?: boolean } = {}) {
  m.seed += 7;
  const L = F.len,
    g0 = G + 5.4,
    st = (H.podium - 0.4 - g0) / 3,
    n = Math.max(1, Math.round((L - 0.8) / 4.3)),
    gap = (L - 0.8) / n,
    clear = (a: number) => o.free && a > o.free[0] - 1 && a < o.free[1] + 1,
    holes: Hole[] = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) if (!clear(0.4 + (i + 0.5) * gap)) holes.push({ a: 0.4 + (i + 0.5) * gap, w: gap / 2 - 0.55, y: g0 + k * st + 0.9, h: st - 1.5, deep: 0.2, back: 'office', shade: 1 });
  if (o.plain) m.sheet(F, 0, L, G - 2, g0, { skin: 'panel', foot: G });
  else shops(m, F, G, 5, 'panel', 'sand', 'tealpane', gap);
  m.sheet(F, 0, L, g0 - 0.5, H.podium, { skin: 'panel', foot: G, holes: m.lod > 2 ? [] : holes });
  if (m.lod > 2) for (let k = 0; k < 3; k++) m.quad([F(0.5, g0 + k * st + 0.9, 0.05), F(L - 0.5, g0 + k * st + 0.9, 0.05), F(L - 0.5, g0 + (k + 1) * st - 0.6, 0.05), F(0.5, g0 + (k + 1) * st - 0.6, 0.05)], [0.01, 0, n - 0.01, 0, n - 0.01, 1, 0.01, 1], 'office');
  for (let k = 1; k < 4; k++) slab(m, F, 0, L, g0 + k * st - 0.25, g0 + k * st + 0.15, 0, k > 2 ? 0.55 : 0.28, 'panel', false);
  if (m.lod < 2) for (let i = 0; i <= n; i++) if (!clear(0.4 + i * gap)) slab(m, F, 0.4 + i * gap - 0.25, 0.4 + i * gap + 0.25, g0, H.podium - 0.6, 0, 0.16, 'sand');
  const y = H.podium;
  if (m.lod > 2) return;
  slab(m, F, 0, L, y + 0.85, y + 1.05, 0.05, 0.4, 'panel', false);
  if (m.lod < 1) for (let a = 0.2; a < L; a += 0.42) slab(m, F, a - 0.08, a + 0.08, y, y + 0.85, 0.14, 0.3, 'panel', true);
  else m.quad([F(0, y, 0.22), F(L, y, 0.22), F(L, y + 0.85, 0.22), F(0, y + 0.85, 0.22)], [0, 0, L, 0, L, 1, 0, 1], 'panel', 0.8);
}
/** A tall brown portal: pillars, a lintel with the name, stone lattice over the door. */
function portal(m: Mesh, F: Face, a: number, w: number, name = '') {
  const y1 = H.podium + 1.7,
    [l, r] = [a - w / 2, a + w / 2];
  for (const x of [l, r - 1.5]) {
    slab(m, F, x, x + 1.5, G - 1.5, y1, 0, 1.5, 'teak');
    slab(m, F, x - 0.15, x + 1.65, y1 - 3.9, y1 - 3.5, 0, 1.75, 'teak');
  }
  slab(m, F, l, r, y1 - 3.5, y1 - 0.5, 0, 1.3, 'teak');
  slab(m, F, l - 0.3, r + 0.3, y1 - 0.5, y1, 0, 1.9, 'teak');
  if (m.lod < 3) slab(m, F, l + 0.25, r - 0.25, y1 - 2.9, y1 - 1.3, 1.3, 1.62, 'ivory');
  m.quad([F(l + 1.5, G + 4.6, 0.5), F(r - 1.5, G + 4.6, 0.5), F(r - 1.5, y1 - 3.5, 0.5), F(l + 1.5, y1 - 3.5, 0.5)], [0, 0, w - 3, 0, w - 3, y1 - G - 8.1, 0, y1 - G - 8.1], 'sand');
  if (m.lod < 2)
    for (let y = G + 5; y < y1 - 3.9; y += 0.62)
      for (let x = l + 1.8; x < r - 1.9; x += 0.62) m.quad([F(x, y + 0.2, 0.52), F(x + 0.2, y, 0.52), F(x + 0.4, y + 0.2, 0.52), F(x + 0.2, y + 0.4, 0.52)], [0, 0, 0, 0, 0, 0, 0, 0], 'dark');
  m.quad([F(l + 1.5, G - 0.5, 0.35), F(r - 1.5, G - 0.5, 0.35), F(r - 1.5, G + 4.2, 0.35), F(l + 1.5, G + 4.2, 0.35)], [0, 0, 3, 0, 3, 1, 0, 1], 'office');
  slab(m, F, l + 1.5, r - 1.5, G + 4.2, G + 4.6, 0, 0.9, 'teak', false);
  if (name) letters(m, F, name, a - (name.length * 0.86 * 0.6 - 0.1) / 2, y1 - 2.4, 0.6, { d: 1.68, skin: 'bronze', stroke: 0.2 });
}
function mosque(m: Mesh) {
  const q = GUL.mosque,
    y = G + 7.2;
  for (let i = 0; i < 4; i++) {
    const F = wall(q[i], q[(i + 1) % 4]),
      n = Math.round(F.len / 3),
      hole = (k: number): Hole => ({ a: ((k + 0.5) * F.len) / n, y: G + 2.6, w: 0.62, h: 1.5, rise: 0.9, deep: 0.3, back: 'office' });
    m.sheet(F, 0, F.len, G - 2, y, { skin: 'ochre', foot: G, holes: m.lod > 2 ? [] : Array.from({ length: n }, (_, k) => hole(k)) });
    slab(m, F, 0, F.len, y - 0.9, y - 0.6, 0, 0.14, 'ochre', false);
    if (m.lod < 2) for (let k = 0; k <= n; k++) slab(m, F, Math.min(F.len - 0.4, (k * F.len) / n), Math.min(F.len, (k * F.len) / n + 0.4), G - 1, y + 0.7, 0, 0.18, 'ochre');
  }
  prism(m, q, { y0: y - 0.05, roof: y, top: y + 0.6, skin: 'ochre', roofSkin: 'zinc' });
  /* the corner tower with its gilded dome */
  const K = wall(q[0], q[1]),
    t = K.len,
    [a, b] = [t - 3.3, t + 0.3];
  hut(m, K, a, b, -3.3, 0.3, G - 2, 12.6, 'ochre', 'ochre');
  for (const [x, d] of [[a + 0.2, 0.1], [b - 0.2, 0.1], [a + 0.2, -3.1], [b - 0.2, -3.1]]) hut(m, K, x - 0.2, x + 0.2, d - 0.2, d + 0.2, y + 3.2, 2.2, 'ochre');
  slab(m, K, a - 0.35, b + 0.35, y + 5.4, y + 5.65, -3.65, 0.65, 'teal');
  const p = K((a + b) / 2, 0, -1.5);
  lathe(m, [p[0], p[2]], y + 5.65, [[1.5, 0], [1.72, 0.7], [1.6, 1.4], [1.05, 2.1], [0.3, 2.6], [0.06, 2.9], [0.05, 3.5], [0, 3.5]], 'gold', [16, 12, 8, 6][m.lod]);
}
/** From the map: they have a branch in it; on which side is a guess. */
const FIRMS: Board[] = [['BANK-E-MILLIE AFGHAN', 'azure', 'white'], ['AFGHAN WIRELESS', 'blue', 'white'], ['ETISALAT', 'lime', 'white'], ['ATOMA', 'blue', 'white'], ['SALAAM', 'azure', 'white']];
export function gulbahar(m: Mesh) {
  const [W, M, E] = GUL.legs;
  outer(m, leg(W[0], W[1], 54, true));
  middle(m, leg(M[0], M[1], 56.8));
  outer(m, leg(E[0], E[1], 57.3));
  for (const [a, b] of GUL.links) {
    const F = wall(a, b);
    flats(m, F, H.podium, ST, G, row(F.len, N));
    hut(m, F, -0.5, F.len + 0.5, -4.5, -0.1, H.podium, N * ST, 'ivory');
  }
  const p = GUL.podium;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      F = wall(a, b),
      w = F.len;
    /* 3: the south front in its middle, 5: across the corner, 7: the east side twice */
    const at = i === 3 ? [w * 0.5] : i === 5 ? [w / 2] : i === 7 ? [w * 0.3, w * 0.84] : [];
    stone(m, F, { plain: i > 7 || i === 0, free: at.length ? [at[0] - 4.4, at[0] + 4.4] : undefined });
    if (i === 3) boards(m, F, w * 0.58, w - 1, G + 4.3, FIRMS.slice(0, 3));
    if (i === 7) boards(m, F, w * 0.4, w * 0.73, G + 4.3, FIRMS.slice(3));
    for (const k of at) portal(m, F, k, i === 5 ? Math.min(8.4, w) : 9, i === 7 ? '' : 'GULBAHAR CENTER');
  });
  prism(m, p, { y0: H.podium - 0.05, roof: H.podium, skin: 'panel', roofSkin: 'cement' });
  mosque(m);
  /* the long low roof over stalls beside it, the wall towards the street */
  const S = wall(GUL.stalls[0], GUL.stalls[1]);
  hut(m, S, 0, S.len, -8, 0, G - 1.5, 5, 'panel', 'tin');
  shops(m, S, G - 0.6, 3.6, 'panel', 'sand', 'tealpane', 3.4);
  slope(m, S(-0.6, G + 3.4, 1.2), S(S.len + 0.6, G + 3.4, 1.2), S(S.len + 0.6, G + 5.2, -8.4), S(-0.6, G + 5.2, -8.4), 'sand');
  for (const l of GUL.fence) for (let i = 1; i < l.length; i++) fence(m, [l[i - 1][0], l[i - 1][2], l[i - 1][1]], [l[i][0], l[i][2], l[i][1]], { base: 1.1, h: 1.1, wall: 'panel', skin: 'slate' });
}
