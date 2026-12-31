/** Draws a flyover (world/decks.ts) in pieces of two stations, with its columns. The shape is measured; the look of rails, blocks and lamps is from street video, the columns are a guess (tools/geo/cities/kabul_decks.json). */
import { L, noise3, rng, type MB, type RGB } from '../mb';
import type { Misc, Town } from '../layout';
import { BEAM, BLOCKS, COLUMN, KERB, PIER, ROW, beamOut, blocks, lampAt, lampPosts, point, side, type Deck } from '../../decks';
const TAR: RGB = [104, 102, 99],
  FACE: RGB = [206, 202, 194],
  CAP: RGB = [228, 224, 214],
  PIPE: RGB = [198, 200, 198],
  YELLOW: RGB = [226, 178, 44],
  BLACK: RGB = [44, 43, 42],
  GREEN: RGB = [74, 84, 58],
  /* the new flyover on the photos of November 2026 */ FRESH: RGB = [74, 74, 76],
  GREY: RGB = [186, 182, 174];
/** Tubes above the pavement: middle height, half thickness. */
const TUBES = [
  [1.02, 0.055],
  [0.66, 0.04],
  [0.32, 0.04],
];
type At = (s: number, u: number, up: number) => [number, number, number];
/** The far form is a slab, its sides and what one sees from below. */
export function deck(m: MB, o: Misc, T: Town, lod: number) {
  const D = T.decks!,
    d = D.list[o.a!],
    S = D.s[o.a!],
    X = T.m.tile!.x,
    Z = T.m.tile!.z,
    last = d.p.length / ROW - 1,
    i0 = o.b!,
    i1 = o.c!,
    over = i0 >= d.open[0] && i0 < d.open[1],
    { half: H, middle: M } = d,
    W = M + d.tar,
    plain = !!d.look,
    [tar, face] = plain ? [FRESH, GREY] : [TAR, FACE];
  m.world().weather();
  const at: At = (s, u, up) => {
    const i = Math.min(last - 1, Math.floor(s)),
      t = s - i,
      a = point(d, i, u, up),
      b = point(d, i + 1, u, up);
    return [a[0] + (b[0] - a[0]) * t - X, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - Z];
  };
  /** Faces between two stations along a line through points [u, up] at each end; what one sees lies to the left of the line. */
  const strip = (s0: number, s1: number, A: number[][], B = A) => {
    const i = Math.min(last - 1, Math.floor(s0)),
      far = S[i] + (S[i + 1] - S[i]) * (s0 - i);
    for (let q = 0; q + 1 < A.length; q++)
      m.tq(...at(s0, A[q][0], A[q][1]), ...at(s0, A[q + 1][0], A[q + 1][1]), ...at(s1, B[q + 1][0], B[q + 1][1]), ...at(s1, B[q][0], B[q][1]), A[q][0], far);
  };
  const low = (i: number) => (over ? -d.slab : d.p[i * ROW + 4] - 0.6 - d.p[i * ROW + 2]),
    k = (i: number) => KERB * D.ease(d, i);
  for (let i = i0; i < i1; i += lod > 1 ? i1 - i0 : 1) {
    const j = lod > 1 ? i1 : i + 1,
      [a, b, la, lb] = [k(i), k(j), low(i), low(j)];
    m.mat(L.CONCRETE, face);
    if (!plain) m.weather(over ? -1e9 : d.p[i * ROW + 4], 1e9);
    /* where another deck runs into it there is no side */ const [gl, gr] = [-1, 1].map((e) => D.gap(d, e, i));
    if (!gl) strip(i, j, [[-H, la], [-H, lod ? a : -0.55]], [[-H, lb], [-H, lod ? b : -0.55]]);
    if (!gr) strip(i, j, [[H, lod ? a : -0.55], [H, la]], [[H, lod ? b : -0.55], [H, lb]]);
    m.weather();
    if (over) strip(i, j, [[H, -d.slab], [-H, -d.slab]]);
    if (lod > 1) {
      m.mat(L.CONCRETE, tar);
      strip(i, j, [[-H, a], [H, a]], [[-H, b], [H, b]]);
      if (plain && D.railed(d, i) && D.railed(d, j)) parapet(m, d, strip, i, j, gl, gr, true);
      continue;
    }
    if (!lod) {
      m.mat(L.CONCRETE, plain ? face : CAP);
      if (!gl) strip(i, j, [[-H, -0.55], [-H, a]], [[-H, -0.55], [-H, b]]);
      if (!gr) strip(i, j, [[H, a], [H, -0.55]], [[H, b], [H, -0.55]]);
    }
    m.mat(L.CONCRETE, tar);
    for (const e of [-W, M]) strip(i, j, [[e, -0.03], [e + d.tar, -0.03]]);
    if (gl) strip(i, j, [[-H, -0.03], [-W, -0.03]]);
    if (gr) strip(i, j, [[W, -0.03], [H, -0.03]]);
    m.mat(over || plain ? L.TOP : L.PAVE, over || plain ? [186, 182, 174] : [176, 168, 158], 0.86);
    if (!gl) strip(i, j, [[-H, a], [-W, a]], [[-H, b], [-W, b]]);
    if (!gr) strip(i, j, [[W, a], [H, a]], [[W, b], [H, b]]);
    if (M) {
      m.mat(L.TOP, over || plain ? [186, 182, 174] : [142, 130, 110], 0.8);
      strip(i, j, [[-M + 0.2, a], [M - 0.2, a]], [[-M + 0.2, b], [M - 0.2, b]]);
    }
    m.mat(L.CONCRETE, plain ? face : CAP, 0.94);
    if (!gl) strip(i, j, [[-W, a], [-W, -0.05]], [[-W, b], [-W, -0.05]]);
    if (!gr) strip(i, j, [[W, -0.05], [W, a]], [[W, -0.05], [W, b]]);
    if (M) {
      strip(i, j, [[-M, -0.05], [-M, a], [-M + 0.2, a]], [[-M, -0.05], [-M, b], [-M + 0.2, b]]);
      strip(i, j, [[M - 0.2, a], [M, a], [M, -0.05]], [[M - 0.2, b], [M, b], [M, -0.05]]);
    }
    if (D.railed(d, i) && D.railed(d, j)) plain ? parapet(m, d, strip, i, j, gl, gr) : rail(m, d, at, strip, i, over, lod);
    if (!plain && (i < d.open[0] - BLOCKS || i >= d.open[1] + BLOCKS) && D.ease(d, i) === 1 && D.ease(d, j) === 1) bushes(m, at, i, S[i], lod);
  }
  m.mat(L.CONCRETE, face, 0.8);
  const wall = (i: number, f: number) => {
    const y = d.p[i * ROW + 4] - 0.6 - d.p[i * ROW + 2];
    m.tq(...at(i, -H * f, y), ...at(i, H * f, y), ...at(i, H * f, -d.slab), ...at(i, -H * f, -d.slab));
  };
  /* the ends of the ramps, seen from below */ if (over && i0 === d.open[0]) wall(i0, -1);
  if (over && i1 === d.open[1]) wall(i1, 1);
  if (lod > 1) return;
  m.mat(L.CONCRETE, [214, 210, 202], 0.9);
  for (const [x, y, z, hx, hy, hz, yaw] of blocks(d, i0, i1)) {
    m.yawFrame(x - X, y, z - Z, yaw);
    m.box(-hx, -hy, -hz, hx, hy, hz, 55);
  }
  for (const i of lampPosts(d)) if (i >= i0 && i < i1) lamp(m, d, i, X, Z, lod);
  m.world();
}
type Strip = (a: number, b: number, l: number[][], r?: number[][]) => void;
/** A low wall of concrete along both edges. */
function parapet(m: MB, d: Deck, strip: Strip, i: number, j: number, gl: boolean, gr: boolean, far = false) {
  const [a, b, up] = [d.half - 0.28, d.half, KERB + d.rail];
  m.mat(L.CONCRETE, GREY, 1.06);
  for (const [skip, e0, e1] of [
    [gl, -b, -a],
    [gr, a, b],
  ] as const)
    if (!skip) strip(i, j, far ? [[(e0 + e1) / 2, 0], [(e0 + e1) / 2, up], [(e0 + e1) / 2, 0]] : [[e0, 0], [e0, up], [e1, up], [e1, 0]]);
}
function rail(m: MB, d: Deck, at: At, strip: Strip, i: number, over: boolean, lod: number) {
  const H = d.half - 0.22,
    near = !lod;
  for (const h of [0, 0.5]) {
    if (over) m.mat(L.PLAIN, h ? BLACK : YELLOW, 0.92);
    else m.mat(L.METAL, PIPE);
    for (const e of [-H, H]) {
      for (const [y, r] of near ? TUBES : TUBES.slice(0, 2)) {
        const u = y + KERB;
        strip(i + h, i + h + 0.5, near ? [[e - r, u - r], [e - r, u + r], [e + r, u + r], [e + r, u - r], [e - r, u - r]] : [[e - r, u - r], [e, u + r], [e + r, u - r]]);
      }
      if (!near) continue;
      const p = at(i + h, e, KERB);
      m.rod(p[0], p[1] - 0.05, p[2], p[0], p[1] + d.rail, p[2], 0.045, 4);
    }
  }
}
/** Trimmed evergreens in the middle of the ramps. */
function bushes(m: MB, at: At, i: number, far: number, lod: number) {
  const r = rng((far * 0.0137) % 1);
  for (const h of [0.12, 0.37, 0.62, 0.87]) {
    const [x, y, z] = at(i + h, (r() - 0.5) * 0.9, KERB),
      s = 0.55 + r() * 0.5;
    if (r() < 0.12) continue;
    m.mat(L.TOP, GREEN, 0.5 + 0.3 * r() + 0.15 * noise3(x, 0, z));
    m.lathe(x, y - 0.05, z, [0.4 * s, 0, 0.6 * s, 0.32 * s, 0.46 * s, 0.72 * s, 0.02, 0.92 * s], lod ? 4 : 6, 1, 0.75 + r() * 0.4);
  }
}
function lamp(m: MB, d: Deck, i: number, X: number, Z: number, lod: number) {
  const [x, y, z] = point(d, i, 0, KERB),
    [ax, az] = side(d, i),
    s = lod ? 4 : 7;
  /* local x points to the right of the deck */ m.yawFrame(x - X, y, z - Z, Math.atan2(-az, ax));
  m.mat(L.CONCRETE).box(-0.24, -0.1, -0.24, 0.24, 0.35, 0.24, 55);
  m.mat(L.METAL, [150, 154, 158]).lathe(0, 0.3, 0, [0.09, 0, 0.05, lampAt.h - 0.8], s);
  for (const e of [-1, 1]) {
    m.mat(L.METAL, [150, 154, 158]).rod(0, lampAt.h - 0.55, 0, e * lampAt.arm, lampAt.h, 0, 0.032, lod ? 3 : 5);
    const a = e * (lampAt.arm - 0.1);
    m.mat(L.METAL, [120, 124, 130]).box(a - 0.34, lampAt.h - 0.02, -0.13, a + 0.34, lampAt.h + 0.06, 0.13);
    m.mat(L.EMIT, [240, 244, 255]).glow = 205;
    m.box(a - 0.26, lampAt.h - 0.03, -0.1, a + 0.26, lampAt.h - 0.021, 0.1, 8);
    m.glow = 0;
  }
}
/** One row of columns and the beam on them. */
export function pier(m: MB, o: Misc, T: Town, lod: number) {
  const D = T.decks!,
    d = D.list[o.a!],
    r = d.rows[o.b!],
    X = T.m.tile!.x,
    Z = T.m.tile!.z,
    n = r.length - 2,
    l = Math.hypot(r[n] - r[0], r[n + 1] - r[1]),
    ax = (r[n] - r[0]) / l,
    az = (r[n + 1] - r[1]) / l,
    out = beamOut(d),
    top = (x: number, z: number) => (D.at(x, z, 4)?.y ?? o.y) - d.slab;
  m.world();
  m.mat(L.CONCRETE, d.look ? GREY : FACE, 0.92);
  for (let q = 0; q < r.length; q += 2) {
    const x = r[q] - X,
      z = r[q + 1] - Z,
      y = T.height(x, z) - 0.6;
    if (!d.look) m.weather(y + 0.6, 1e9);
    if (d.look) {
      m.yawFrame(x, y, z, Math.atan2(-az, ax));
      m.box(-PIER[0], 0, -PIER[1], PIER[0], top(r[q], r[q + 1]) - BEAM - y + 0.1, PIER[1]);
      m.world();
    } else m.lathe(x, y, z, [COLUMN, 0, COLUMN, top(r[q], r[q + 1]) - BEAM - y + 0.1], lod ? (lod > 1 ? 5 : 8) : 14);
  }
  m.weather();
  const c = (e: number, w: number): [number, number] => [r[e ? n : 0] + ax * (e ? out : -out) - az * w, r[(e ? n : 0) + 1] + az * (e ? out : -out) + ax * w],
    p = (e: number, w: number, h: number): [number, number, number] => {
      const [x, z] = c(e, w);
      return [x - X, top(x, z) - h, z - Z];
    },
    w = 0.8;
  m.tq(...p(0, w, BEAM), ...p(1, w, BEAM), ...p(1, w, -0.02), ...p(0, w, -0.02));
  m.tq(...p(1, -w, BEAM), ...p(0, -w, BEAM), ...p(0, -w, -0.02), ...p(1, -w, -0.02));
  m.tq(...p(0, -w, BEAM), ...p(1, -w, BEAM), ...p(1, w, BEAM), ...p(0, w, BEAM));
  m.tq(...p(0, -w, BEAM), ...p(0, w, BEAM), ...p(0, w, -0.02), ...p(0, -w, -0.02));
  m.tq(...p(1, w, BEAM), ...p(1, -w, BEAM), ...p(1, -w, -0.02), ...p(1, w, -0.02));
}
/** Puts the pieces of all decks into a tile's town; those of its neighbours go where cellAt throws them. */
export function layDecks(T: Town) {
  const { x: X, z: Z } = T.m.tile!,
    O = T.out;
  T.decks!.list.forEach((d, n) => {
    if (d.k === 'foot') {
      const e = d.p.length - ROW;
      T.add('foot', (d.p[0] + d.p[e]) / 2 - X, (d.p[1] + d.p[e + 1]) / 2 - Z, 0, 0.5, d.p[2], n);
      return;
    }
    const last = d.p.length / ROW - 1,
      ends = [0, ...d.open, last];
    for (let e = 0; e < 3; e++)
      for (let i = ends[e]; i < ends[e + 1]; i += 2) {
        const j = Math.min(ends[e + 1], i + 2),
          [x, y, z] = point(d, i, 0);
        T.add('deck', x - X, z - Z, 0, 0.5, y, n, i, j);
      }
    d.rows.forEach((r, q) => T.add('pier', (r[0] + r[r.length - 2]) / 2 - X, (r[1] + r[r.length - 1]) / 2 - Z, 0, 0.5, d.p[2], n, q));
    for (const i of lampPosts(d))
      for (const e of [-1, 1]) {
        const [x, y, z] = point(d, i, e * lampAt.arm, KERB + lampAt.h - 0.1);
        if (!T.mine(x - X, z - Z)) continue;
        O.street.push(x - X, y, z - Z);
        O.night.push(x - X, y, z - Z, 0.95);
      }
  });
}
