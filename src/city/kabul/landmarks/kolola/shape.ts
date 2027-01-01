/** The fort of Kolola Pushta in smooth mud: one wall round the hilltop, seven towers, the rough bank and the low wall under it, four huts. Pure: runs in the worker. */
import { Mesh, mix, plane, type Built, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { boulder, hash, skin, wave } from '../hissar/shape';
import { BANK, GATE, HOLD, HUTS, LOOK, MID, RING, TOWERS, topAt, type Tower } from './plan';
export { MID };
export const BLOCKS = ['fort', 'slope'] as const;
/** The wall is so thick at the top, leans so much, and its faces go so far into the ground. */
const THICK = 1.5,
  LEAN = 0.07,
  DEEP = 3,
  COURT = 43;
/** Mud laid by hand: metres in or out at a point. */
const swell = (x: number, y: number, z: number, lod: Lod) =>
  lod > 1 ? 0 : (wave((x + z * 0.7) * 0.16 + y * 0.21, 11) + wave((z - x * 0.6) * 0.41 + y * 0.3, 12) + 0.6 * wave(x * 0.9 - z * 0.7 + y * 1.3, 13) - 1.3) * 0.13;
/** Metres the rain has taken off the top. */
const gone = (s: number, lod: Lod) => (lod > 2 ? 0.2 : 0.45 * wave(s / 9, 21) + (lod > 1 ? 0 : 0.22 * wave(s / 1.7, 22) + 0.1 * wave(s / 0.6, 23)));
/** How high the dark wet foot reaches. */
const damp = (s: number) => 0.7 + 1.1 * wave(s / 5, 31);
/** A way through corners that turn softly; side: to the right of it is outside. */
function way<T extends number[]>(p: T[], closed: boolean) {
  const n = p.length,
    m = closed ? n : n - 1,
    len = Array.from({ length: m }, (_, i) => Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1])),
    from = len.reduce((o, v) => [...o, o[o.length - 1] + v], [0]),
    nor = p.map((_, i): P => {
      const a = closed ? p[(i + n - 1) % n] : p[Math.max(0, i - 1)],
        b = closed ? p[(i + 1) % n] : p[Math.min(n - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    }),
    part = (s: number) => {
      let i = 0;
      while (i < m - 1 && s > from[i + 1]) i++;
      return [i, (i + 1) % n, Math.max(0, Math.min(1, (s - from[i]) / len[i]))];
    };
  return {
    all: from[m],
    of: (s: number, k: number) => {
      const [i, j, t] = part(s);
      return mix(p[i][k], p[j][k], t);
    },
    at: (s: number, d: number, y: number): V => {
      const [i, j, t] = part(s);
      return [mix(p[i][0], p[j][0], t) + mix(nor[i][0], nor[j][0], t) * d, y, mix(p[i][1], p[j][1], t) + mix(nor[i][1], nor[j][1], t) * d];
    },
    /** stops every so many metres, and at each corner */ stops: (step: number) =>
      [
        ...len.flatMap((l, i) => {
          const c = Math.max(1, Math.round(l / step));
          return Array.from({ length: c }, (_, q) => from[i] + (l * q) / c);
        }),
        from[m],
      ],
  };
}
/** A small dark hole on a face. */
function hole(m: Mesh, at: (a: number, y: number) => V, a: number, y: number, w: number, h: number) {
  m.quad([at(a - w, y), at(a + w, y), at(a + w, y + h), at(a - w, y + h)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
}
function wall(m: Mesh) {
  const L = m.lod,
    w = way(RING, true),
    S = w.stops([0.7, 1.6, 5, 30][L]),
    n = S.length - 1,
    /* the seam must close */ loop = (s: number) => (s >= w.all - 1e-6 ? 0 : s),
    g = (s: number) => w.of(s, 2),
    crest = (s: number) => topAt(w.at(s, 0, 0)[0]) - gone(loop(s), L),
    face = (s: number, y: number, e = 0): V => {
      const d = LEAN * (crest(s) - y) + e,
        q = w.at(s, d, y);
      return w.at(s, d + swell(q[0], y, q[2], L), y);
    },
    foot = (s: number) => g(s) + damp(loop(s)),
    weather = (i: number, q: V): P => [q[1] - g(S[i]), crest(S[i]) - q[1]],
    rows = [6, 3, 1, 1][L];
  m.seed = 5;
  if (L < 3) skin(m, n, 2, (i, j) => face(S[i], j ? mix(g(S[i]), foot(S[i]), j - 1) : g(S[i]) - DEEP), (i, _, q) => [S[i], q[1]], 'earth', 0.8, weather);
  skin(m, n, rows, (i, j) => face(S[i], mix(L > 2 ? g(S[i]) - DEEP : foot(S[i]), crest(S[i]) - 0.2, j / rows)), (i, _, q) => [S[i], q[1]], 'mud', 1, weather);
  /* a rounded top */
  const T: P[] = L > 1 ? [[0.02, 0.2], [-THICK, 0.2]] : [[0.02, 0.2], [-0.25, 0.02], [-THICK / 2, 0], [0.25 - THICK, 0.05], [-THICK, 0.25]];
  skin(m, n, T.length - 1, (i, j) => (j ? w.at(S[i], T[j][0], crest(S[i]) - T[j][1]) : face(S[i], crest(S[i]) - 0.2)), (i, j) => [S[i], -T[j][0]], 'mud', 1);
  skin(
    m,
    n,
    1,
    (i, j) => w.at(S[n - i], -THICK - (j ? 0 : 0.35), j ? crest(S[n - i]) - T[T.length - 1][1] : COURT - DEEP),
    (i, _, q) => [-S[n - i], q[1]],
    'mud',
    0.9,
  );
  if (L) return;
  for (let s = 1.5, i = 0; s < w.all - 1; s += 1.1 + 2.8 * hash(i * 3.1 + 7), i++) {
    const low = hash(i + 50) < 0.7;
    hole(m, (a, y) => face(a, y, 0.04), s, low ? g(s) + 0.5 + 1.3 * hash(i + 90) : mix(g(s) + 2, crest(s) - 1.2, hash(i + 130)), 0.07, 0.13);
  }
}
function drum(m: Mesh, t: Tower, seed: number) {
  const L = m.lod,
    { c, r } = t,
    round = Math.PI * 2 * r,
    n = Math.max([30, 18, 12, 8][L], 0),
    ang = (i: number) => (i / n) * Math.PI * 2,
    at = (a: number, d: number, y: number): V => [c[0] + Math.sin(a) * (r + d), y, c[1] + Math.cos(a) * (r + d)],
    crest = (i: number) => {
      const a = ang(i % n),
        off = t.broken === undefined ? 9 : Math.abs(Math.atan2(Math.sin(a - t.broken), Math.cos(a - t.broken)));
      return t.top - gone(seed * 31 + (i % n) * (round / n), L) - 1.9 * Math.max(0, 1 - off / 0.7) * (0.8 + 0.3 * hash(seed + (i % n)));
    },
    out = (a: number, y: number, e = 0): V => {
      const d = LEAN * (t.top - y),
        q = at(a, d, y);
      return at(a, d + e + swell(q[0], y, q[2], L), y);
    },
    foot = (i: number) => t.g + damp(seed * 40 + (i % n) * 0.7),
    rows = [7, 3, 1, 1][L],
    weather = (_: number, q: V): P => [q[1] - t.g, t.top - q[1]],
    uv = (i: number, _: number, q: V): P => [ang(i) * r, q[1]],
    floor = t.top - 2.1;
  m.seed = 40 + seed;
  if (L < 3) skin(m, n, 1, (i, j) => out(ang(i), j ? foot(i) : t.g - DEEP), uv, 'earth', 0.8, weather);
  skin(m, n, rows, (i, j) => out(ang(i), mix(L > 2 ? t.g - DEEP : foot(i), crest(i), j / rows)), uv, 'mud', 1, weather);
  if (L > 2) {
    m.flat(Array.from({ length: n }, (_, i) => [at(ang(i), 0, 0)[0], at(ang(i), 0, 0)[2]] as P), t.top - 0.4, 'mud');
    return;
  }
  skin(m, n, 1, (i, j) => (j ? at(ang(i), -0.7, crest(i)) : out(ang(i), crest(i))), (i, j) => [ang(i) * r, j * 0.7], 'mud', 1);
  skin(m, n, 1, (i, j) => at(-ang(i), -0.7, j ? crest(n - i) : floor), uv, 'mud', 0.75);
  m.flat(Array.from({ length: n }, (_, i) => [at(ang(i), -0.6, 0)[0], at(ang(i), -0.6, 0)[2]] as P), floor, 'earth', 0.7);
  if (L > 1) return;
  for (const row of [0, 1, 2])
    for (let a = (row % 2) * 0.16; a < Math.PI * 2; a += 0.32) {
      const y = t.top - 2.5 - row * 0.85;
      if (y < crest(Math.round((a / (Math.PI * 2)) * n)) - 0.5) hole(m, (u, v) => out(u / r, v, 0.04), a * r, y, 0.06, 0.26);
    }
}
/** The gate: a block of mud before the wall with a shut door of planks. */
function gate(m: Mesh) {
  const [A, B] = GATE,
    F = plane(A, B, 1.1),
    y0 = 39.6,
    sill = 40.65,
    top = topAt(2760) + 0.35,
    mid = F.len / 2,
    opt = { skin: 'mud' as Skin, foot: sill, lid: top };
  m.seed = 77;
  m.sheet(F, 0, F.len, y0, top, { ...opt, holes: [{ a: mid, y: sill - 0.35, w: 1.55, h: 3.7, deep: 0.45, back: 'wood', door: true, shade: 0.75 }] });
  for (const a of [0, F.len]) {
    const q = [F(a, y0, a ? 0 : -2), F(a, y0, a ? -2 : 0), F(a, top, a ? -2 : 0), F(a, top, a ? 0 : -2)] as [V, V, V, V];
    m.quad(q, [0, y0, 2, y0, 2, top, 0, top], 'mud', 0.95, [0, 9, 0, 9, 9, 0, 9, 0]);
  }
  m.quad([F(0, top, 0), F(F.len, top, 0), F(F.len, top, -2), F(0, top, -2)], [0, 0, F.len, 0, F.len, 2, 0, 2], 'mud');
  if (m.lod > 1) return;
  /* the gap between its two leaves, three iron bands, the beam over it */
  const on = (a: number, y: number, d = -0.42) => F(a, y, d),
    bar = (a0: number, a1: number, b0: number, b1: number, s: Skin, d?: number) => m.quad([on(a0, b0, d), on(a1, b0, d), on(a1, b1, d), on(a0, b1, d)], [a0, b0, a1, b0, a1, b1, a0, b1], s, 0.8);
  bar(mid - 0.02, mid + 0.02, sill, sill + 3.3, 'dark');
  for (const h of [0.5, 1.6, 2.7]) bar(mid - 1.5, mid + 1.5, sill + h, sill + h + 0.09, 'dark', -0.41);
  bar(mid - 1.9, mid + 1.9, sill + 3.35, sill + 3.62, 'wood', 0.03);
}
function hut(m: Mesh, h: (typeof HUTS)[number], seed: number) {
  const C = Math.cos(h.yaw),
    S = Math.sin(h.yaw),
    p = ([[-h.w, h.d], [h.w, h.d], [h.w, -h.d], [-h.w, -h.d]] as P[]).map(([u, v]): P => [h.at[0] + u * C + v * S, h.at[1] - u * S + v * C]),
    s: Skin = h.pale ? 'limed' : 'mud',
    top = h.y + h.h;
  m.seed = 90 + seed;
  p.forEach((a, i) => {
    const f = plane(a, p[(i + 1) % 4], 0, { by: 0.12, y0: h.y, y1: top }),
      holes = i
        ? []
        : [
            { a: f.len * 0.34, y: h.y - 0.1, w: 0.48, h: 2, deep: 0.22, back: 'wood' as Skin, door: true, shade: 0.7 },
            { a: f.len * 0.72, y: h.y + 1, w: 0.42, h: 0.75, deep: 0.25, back: 'dark' as Skin },
          ];
    m.sheet(f, 0, f.len, h.y - 2.5, top + 0.18, { skin: s, holes, foot: h.y, lid: top + 0.18, step: m.lod > 1 ? undefined : 2 });
  });
  m.flat(p, top, 'earth', 0.95);
}
/** The bank under the ring road and the wall under the bench. */
function held(m: Mesh) {
  const L = m.lod,
    step = [0.9, 2, 5, 14][L],
    taper = (s: number, all: number) => Math.min(1, Math.min(s, all - s) / 11);
  const b = way(BANK, false),
    B = b.stops(step),
    /* metres out from the middle of the road, metres below it */ cut: P[] = [[2.7, -0.03], [3.5, 0.02], [4.6, 1], [5.5, 2.4], [6.3, 4.2], [6.9, 6]],
    rows = L > 2 ? [0, 2, 5] : L > 1 ? [0, 1, 3, 5] : [0, 1, 2, 3, 4, 5];
  m.seed = 120;
  skin(
    m,
    B.length - 1,
    rows.length - 1,
    (i, j) => {
      const [d, y] = cut[rows[rows.length - 1 - j]],
        s = B[i],
        t = taper(s, b.all),
        rough = L > 1 || y < 0.5 ? 0 : (wave(s / 3.1, 61) + wave(s / 1.1 + y * 2, 62) - 1) * 0.55;
      return b.at(s, d + rough - (1 - t) * 1.2, b.of(s, 2) - y * mix(0.9, 1, t));
    },
    (i, _, q) => [B[i], q[1] * 1.2],
    'earth',
    0.95,
    (i, q) => [q[1] - b.of(B[i], 2) + 4, 9],
  );
  const w = way(HOLD, false),
    W = w.stops(step),
    out = (s: number, d: number, y: number) => w.at(s, d, y),
    /* the wall stands beyond the lower road, seen from there it is on the far side */ base = -5.1,
    tall = (s: number) => 0.5 + 3.4 * taper(s, w.all) - (L > 1 ? 0 : 0.35 * wave(s / 4, 71));
  m.seed = 130;
  const face = (i: number, k: number): V => {
    const s = W[i],
      y = mix(w.of(s, 2) - 1.5, w.of(s, 2) + tall(s), k),
      q = out(s, base, y);
    return out(s, base - 0.16 * (y - w.of(s, 2)) + swell(q[0], y, q[2], L), y);
  };
  const H = [3, 2, 1, 1][L];
  skin(m, W.length - 1, H, (i, j) => face(i, j / H), (i, _, q) => [W[i], q[1]], 'mud', 0.95, (i, q) => [q[1] - w.of(W[i], 2), w.of(W[i], 2) + tall(W[i]) - q[1]]);
  skin(m, W.length - 1, 1, (i, j) => (j ? out(W[i], base - 4.2, w.of(W[i], 2) + tall(W[i]) - 0.1) : face(i, 1)), (i, j) => [W[i], j * 3.5], 'earth', 0.95);
  if (L > 2) return;
  /* stones that stick out of it, and those that lie at its foot */
  for (let i = 0; i < 150; i++) {
    const s = mix(6, b.all - 6, hash(i * 1.7 + 3)),
      fell = i % 3 === 0,
      k = hash(i + 200),
      size = 0.25 + 0.75 * hash(i + 300) ** 2,
      q = b.at(s, fell ? 6.8 + 3.5 * k * k : mix(4.3, 6.1, k), 0);
    if (L < 2 || size > 0.6) boulder(m, q[0], q[2], b.of(s, 2) - (fell ? 4 : mix(0.9, 3.8, k)), size, i + 400);
  }
}
/** The look-out: a low wall of field stones in a half circle, and a flat stone to sit on. */
function lookout(m: Mesh) {
  const { c, r, y } = LOOK,
    n = [26, 14, 9, 6][m.lod],
    /* open to the east, where one comes from */ a = (i: number) => mix(Math.PI * 1.02, Math.PI * 2.05, i / n),
    at = (i: number, d: number, h: number): V => [c[0] + Math.sin(a(i)) * (r + d), y + h, c[1] + Math.cos(a(i)) * (r + d)],
    top = (i: number) => 0.55 + (m.lod > 1 ? 0 : 0.14 * wave(i * 0.7, 81)),
    uv = (i: number, _: number, q: V): P => [a(i) * r, q[1]];
  m.seed = 140;
  skin(m, n, 1, (i, j) => at(i, j ? 0 : 0.35, j ? top(i) : -2.2), uv, 'rubble', 1);
  skin(m, n, 1, (i, j) => at(i, j ? -0.5 : 0, top(i)), (i, j) => [a(i) * r, j * 0.5], 'rubble', 1);
  skin(m, n, 1, (i, j) => at(n - i, -0.5, j ? top(n - i) : -0.5), uv, 'rubble', 0.85);
  for (const e of [0, n]) {
    const q = [at(e, 0.05, -1), at(e, -0.5, -1), at(e, -0.5, top(e)), at(e, 0, top(e))] as [V, V, V, V];
    m.quad(e ? q : [q[1], q[0], q[3], q[2]], [0, 0, 0.5, 0, 0.5, 1, 0, 1], 'rubble');
  }
}
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  if (b === 'fort') {
    wall(m);
    TOWERS.forEach((t, i) => drum(m, t, i + 1));
    gate(m);
  } else {
    held(m);
    HUTS.forEach((h, i) => hut(m, h, i));
    lookout(m);
  }
  return m.data();
}
