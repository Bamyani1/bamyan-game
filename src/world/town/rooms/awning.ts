/** Roofs over the walk in front of the shops: patched sheets, sagging cloth, tarpaulins and brush on crooked poles, every one with its own height and depth. Local frame as in shop.ts. */
import { L, hex, pick, rng, type MB, type RGB } from '../mb';
import type { Unit } from '../layout';
const q = (u: Unit, k: number) => (u.s * k) % 1;
const CLOTHS = [0xc9703a, 0xb49a72, 0x4a7a5c, 0x3f6f9a, 0xcfcabd, 0xb96a72, 0xb49a72, 0x9a9a96, 0xc9703a, 0x8f3f34].map(hex),
  SHEETS: RGB[] = [
    [225, 222, 215],
    [196, 192, 186],
    [168, 118, 88],
    [150, 146, 138],
    [120, 150, 164],
  ];
/** How far the flat roof with the orange band stands out. */ export const BAND = 1.78;
/** 0 and 1 sheets, 2 cloth, 3 brush, 4 tarpaulin, 5 no roof at all, 6 flat roof with a band. Six in ten are cloth of some kind. */
export const kindOf = (u: Unit) =>
  u.biz
    ? u.awn
    : u.face ? (u.face === 1 ? 6 : 5) : u.awn < 2 ? (q(u, 77.7) < 0.5 ? u.awn : 4) : u.awn < 4 ? u.awn : q(u, 77.7) < 0.8 ? 4 : 5;
export interface Roof {
  d: number;
  y0: number;
  l: number;
  r: number;
  at: (x: number, z: number) => number;
}
/** Height of the roof: it falls from the wall to two front corners that differ. Nobody has to duck. */
export function roofline(u: Unit, oh: number): Roof {
  if (u.face === 1) return { d: BAND, y0: oh + 0.1, l: oh + 0.1, r: oh + 0.1, at: () => oh + 0.1 };
  const d0 = 1.1 + 0.85 * q(u, 31.7),
    /* over a wide city pavement it reaches further out and stays 2.4 m short of the kerb; over a narrow one it ends before the poles */ d = u.biz && u.walk ? Math.min(Math.max(d0, Math.min(u.walk - 2.4, 1.5 + 0.9 * q(u, 31.7))), Math.max(0.9, u.walk - 1.5)) : d0,
    y0 = oh + 0.08,
    low = Math.min(2.08, oh - 0.1),
    l = Math.max(low, oh - 0.55 + 0.6 * q(u, 43.3)),
    r = Math.max(low, Math.min(oh + 0.05, l + (q(u, 59.1) - 0.5) * 0.34));
  return { d, y0, l, r, at: (x, z) => y0 + (l + ((r - l) * x) / u.w - y0) * (z / d) };
}
function cloth(m: MB, u: Unit, R: Roof, lod: number) {
  const w = u.w,
    r = rng(q(u, 17.9)),
    tarp = kindOf(u) === 4,
    c = pick(r, CLOTHS),
    c2 = pick(r, CLOTHS),
    split = r() < 0.45 ? 2 + ((r() * 3) | 0) : 9,
    sag = lod ? 0 : tarp ? 0.16 + r() * 0.2 : 0.07 + r() * 0.1,
    nx = lod ? 1 : 6,
    nz = lod ? 1 : 4,
    wob = r() * 9,
    hang = !lod && Math.min(R.l, R.r) > 2.25 && r() < 0.65 ? 0.22 + r() * Math.min(0.5, Math.min(R.l, R.r) - 1.95) : 0.09;
  const P = (a: number, b: number): [number, number, number] => [
    w * a,
    R.at(w * a, R.d * b) -
      sag * Math.sin(Math.PI * b) * (0.5 + 0.5 * Math.sin(Math.PI * a)) -
      (lod ? 0 : 0.03 * Math.sin(a * 21 + wob) * b + (tarp ? 0.09 : 0) * Math.sin(Math.PI * a) * b),
    0.03 + (R.d - 0.03) * b - (lod ? 0 : 0.12 * Math.sin(Math.PI * a) * b),
  ];
  /* tied to the wall and to the pole in front, loose between; the hem hangs free */ const over = (x: number, _y: number, z: number) =>
    lod
      ? 0
      : (tarp ? 0.95 : 0.4) * Math.sin(Math.PI * Math.min(1, Math.max(0, z / R.d))) * (0.15 + 0.85 * Math.sin((Math.PI * Math.min(w, Math.max(0, x))) / w));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      m.slack = over;
      const A = P(i / nx, (j + 1) / nz),
        B = P((i + 1) / nx, (j + 1) / nz),
        C = P((i + 1) / nx, j / nz),
        D = P(i / nx, j / nz),
        t = i >= split ? c2 : c,
        dn = (p: number[]) => [p[0], p[1] - 0.01, p[2]] as const;
      m.mat(L.CLOTH, t, 0.9 + 0.08 * Math.sin(i * 2.3 + j)).tq(...A, ...B, ...C, ...D);
      m.mat(L.CLOTH, t, 0.6).tq(...dn(B), ...dn(A), ...dn(D), ...dn(C));
      if (j === nz - 1 && !lod) {
        const h0 = hang * (0.8 + 0.3 * Math.sin(i * 1.9 + wob)),
          h1 = hang * (0.8 + 0.3 * Math.sin((i + 1) * 1.9 + wob));
        m.slack = (x, y) =>
          y < R.at(x, R.d) - (tarp ? 0.03 + 0.09 * Math.sin((Math.PI * x) / w) : 0) - 0.055
            ? Math.min(0.8, 0.25 + hang * 1.4) * (0.3 + 0.7 * Math.sin((Math.PI * Math.min(w, Math.max(0, x))) / w)) /* the poles hold its corners */
            : 0;
        m.mat(L.CLOTH, t, 0.84).tq(A[0], A[1] - h0, A[2] + 0.02, B[0], B[1] - h1, B[2] + 0.02, ...B, ...A);
        m.mat(L.CLOTH, t, 0.6).tq(B[0], B[1] - h1, B[2] + 0.012, A[0], A[1] - h0, A[2] + 0.012, A[0], A[1], A[2] - 0.008, B[0], B[1], B[2] - 0.008);
      }
    }
  m.slack = null;
  if (!lod && r() < 0.3) {
    /* a second piece where the first has torn */ const a = 0.1 + r() * 0.45,
      b = a + 0.25 + r() * 0.2,
      t = pick(r, CLOTHS),
      up = (p: number[]) => [p[0], p[1] + 0.025, p[2]] as const;
    for (let j = 0; j < 3; j++) m.mat(L.CLOTH, t, 0.95).tq(...up(P(a, (j + 1) / 3.6)), ...up(P(b, (j + 1) / 3.4)), ...up(P(b, j / 3.4)), ...up(P(a, j / 3.6)));
  }
  if (lod || !tarp) return;
  for (const x of [0.06, w - 0.06]) m.mat(L.PLAIN, [190, 180, 158]).rod(x, R.at(x, R.d) - 0.02, R.d, x + (x < 1 ? 0.07 : -0.07), 0.02, 2, 0.006, 3);
}
function sheets(m: MB, u: Unit, R: Roof, lod: number) {
  const w = u.w,
    r = rng(q(u, 23.3)),
    base = u.awn === 1 ? null : pick(r, SHEETS),
    n = lod ? 1 : Math.max(2, Math.round(w / 0.86));
  for (let i = 0; i < n; i++) {
    const a = (w * i) / n - (i ? 0.03 : 0.04),
      b = (w * (i + 1)) / n + 0.04,
      c = base ?? pick(r, SHEETS),
      e = R.d + (lod ? 0.1 : 0.02 + r() * 0.36),
      h = lod ? 0 : (i & 1) * 0.014 + r() * 0.02,
      k = 0.84 + r() * 0.16,
      Y = (x: number, z: number) => R.at(x, z) + h;
    m.mat(L.CORR, c, k).tq(a, Y(a, e), e, b, Y(b, e), e, b, Y(b, 0.03), 0.03, a, Y(a, 0.03), 0.03);
    m.mat(L.CORR, c, k * 0.6).tq(b, Y(b, e) - 0.012, e, a, Y(a, e) - 0.012, e, a, Y(a, 0.03) - 0.012, 0.03, b, Y(b, 0.03) - 0.012, 0.03);
  }
  if (lod) return;
  if (r() < 0.45) {
    /* straw and brush thrown on the sheets */ const x0 = 0.3 + r() * (w - 1.6),
      x1 = x0 + 0.8 + r() * 0.5,
      z = 0.45 + r() * (R.d - 0.8);
    m.mat(r() < 0.5 ? L.STRAW : L.BRUSH, [214, 194, 156]).rod(x0, R.at(x0, z) + 0.08, z, (x0 + x1) / 2, R.at((x0 + x1) / 2, z) + 0.13, z + 0.06, 0.09, 6, 0.16);
    m.rod((x0 + x1) / 2, R.at((x0 + x1) / 2, z) + 0.13, z + 0.06, x1, R.at(x1, z) + 0.07, z, 0.16, 6, 0.08);
  }
  for (let i = 0, k = 1 + r() * 3; i < k; i++) {
    const x = 0.2 + r() * (w - 0.6),
      z = 0.3 + r() * (R.d - 0.6),
      y = R.at(x, z);
    if (r() < 0.7) m.mat(L.STONE, [200, 186, 164]).box(x, y - 0.03, z, x + 0.14 + r() * 0.1, y + 0.1, z + 0.13, 63);
    else m.mat(L.PLAIN, [44, 42, 41]).lathe(x, y - 0.03, z, [0.17, 0, 0.27, 0.02, 0.28, 0.1, 0.18, 0.12, 0.17, 0], 11);
  }
}
function brush(m: MB, u: Unit, R: Roof, lod: number) {
  const w = u.w,
    r = rng(q(u, 29.1)),
    n = lod ? 1 : 9,
    e: number[] = [],
    t: number[] = [];
  for (let i = 0; i <= n; i++) {
    e.push(R.d + (lod ? 0.1 : r() * 0.34));
    t.push(lod ? 0.12 : 0.07 + r() * 0.13);
  }
  for (let i = 0; i < n; i++) {
    const a = -0.04 + ((w + 0.08) * i) / n,
      b = -0.04 + ((w + 0.08) * (i + 1)) / n,
      ya = R.at(a, e[i]),
      yb = R.at(b, e[i + 1]),
      c: RGB = [204 + r() * 22, 184 + r() * 18, 146 + r() * 18];
    m.mat(L.STRAW, c).tq(a, ya + t[i], e[i], b, yb + t[i + 1], e[i + 1], b, R.y0 + t[i + 1] * 0.5, 0.03, a, R.y0 + t[i] * 0.5, 0.03);
    m.tq(a, ya - 0.03 - t[i] * 0.3, e[i] - 0.04, b, yb - 0.03 - t[i + 1] * 0.3, e[i + 1] - 0.04, b, yb + t[i + 1], e[i + 1], a, ya + t[i], e[i]);
    m.mat(L.STRAW, c, 0.55).tq(b, yb - 0.03, e[i + 1] - 0.04, a, ya - 0.03, e[i] - 0.04, a, R.y0 - 0.02, 0.03, b, R.y0 - 0.02, 0.03);
  }
  if (lod) return;
  for (let i = 0, k = 2 + r() * 2; i < k; i++) {
    const x = 0.25 + r() * (w - 1.7),
      z = 0.35 + r() * (R.d - 0.7),
      l = 1.1 + r() * 0.5,
      y = R.at(x, z) + 0.17,
      x1 = Math.min(w, x + l);
    /* bundles of twigs kept on the roof */ m.mat(L.BRUSH, [214, 190, 150]).rod(x, y, z, (x + x1) / 2, y + 0.03, z + 0.04, 0.07, 6, 0.13);
    m.rod((x + x1) / 2, y + 0.03, z + 0.04, x1, y - 0.02, z + 0.1, 0.13, 6, 0.09);
    for (let j = 0; j < 4; j++)
      m.mat(L.WOOD, [176, 150, 118]).rod(
        x + 0.3,
        y + 0.05,
        z + (r() - 0.5) * 0.12,
        x1 + 0.1 + r() * 0.25,
        y + 0.02 + r() * 0.2,
        z + (r() - 0.5) * 0.5,
        0.009,
        3,
      );
  }
}
const ORANGE: RGB[] = [0xd8713f, 0xcf6338, 0xdc7f4c, 0xc05c3c].map(hex),
  DROPS: RGB[] = [0xe4e0d4, 0xc3d2a6, 0xd8d2c4, 0xc4574c, 0xe4e0d4, 0xb9c6cc].map(hex);
/** Flat roof over the walk with an orange sheet along its edge, on steel posts; cloth is let down from it. */
function band(m: MB, u: Unit, oh: number, lod: number) {
  const w = u.w,
    y = oh + 0.1,
    t = u.top - u.fy + 0.1,
    c = ORANGE[(u.tint * 4) | 0],
    r = rng(q(u, 41.9)),
    n = lod ? 1 : Math.round(w / 1.1),
    z = BAND;
  m.mat(L.CORR, [196, 190, 180], 0.55).tq(0, y, 0, w, y, 0, w, y, z, 0, y, z);
  m.mat(L.CORR, [206, 200, 190]).tq(0, t - 0.2, z, w, t - 0.2, z, w, t - 0.2, 0, 0, t - 0.2, 0);
  for (let i = 0; i < n; i++)
    m.mat(L.PLAIN, c, 0.88 + r() * 0.12).box((w * i) / n, y - 0.03, z, (w * (i + 1)) / n - (lod ? 0 : 0.008), t, z + 0.03, lod ? 16 | 32 : 4 | 8 | 16 | 32);
  for (const [f, x] of [
    [u.first, 0],
    [u.last, w - 0.03],
  ] as const)
    if (f) m.mat(L.PLAIN, c, 0.93).box(x, y - 0.03, 0, x + 0.03, t, z, 63);
  if (lod > 1) return;
  m.mat(L.METAL, [120, 122, 122]);
  for (const x of u.first ? [0.05, w - 0.02] : [w - 0.02]) m.box(x - 0.03, -0.05, z - 0.08, x + 0.03, y, z - 0.02, 51);
  const s = q(u, 53.7);
  if (s > 0.66) return;
  // the cloth: from under the band down to two thin poles before the walk
  const e = z + 0.75 + r() * 0.35,
    l = 2.18 + r() * 0.12,
    C = DROPS[(r() * DROPS.length) | 0],
    N = lod ? 1 : 6,
    K = lod ? 1 : 4,
    sag = lod ? 0 : 0.12,
    stripe = r() < 0.2,
    P = (a: number, b: number): [number, number, number] => [
      w * a,
      y - 0.02 + (l - y) * b - sag * Math.sin(Math.PI * b) * (0.4 + 0.6 * Math.sin(Math.PI * a)),
      z + 0.03 + (e - z) * b,
    ];
  m.slack = lod
    ? null
    : (x, _y, zz) =>
        0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, (zz - z) / (e - z)))) * (0.2 + 0.8 * Math.sin((Math.PI * Math.min(w, Math.max(0, x))) / w));
  for (let i = 0; i < N; i++)
    for (let j = 0; j < K; j++) {
      const A = P(i / N, (j + 1) / K),
        B = P((i + 1) / N, (j + 1) / K),
        D = P((i + 1) / N, j / K),
        E = P(i / N, j / K),
        k = 0.94 + 0.06 * Math.sin(i * 2.1 + j),
        cc = stripe && i & 1 ? hex(0xb8503f) : C;
      m.mat(L.CLOTH, cc, k).tq(...A, ...B, ...D, ...E);
      m.mat(L.CLOTH, cc, k * 0.66).tq(B[0], B[1] - 0.012, B[2], A[0], A[1] - 0.012, A[2], E[0], E[1] - 0.012, E[2], D[0], D[1] - 0.012, D[2]);
    }
  m.slack = null;
  if (!lod) for (const x of [0.06, w - 0.06]) m.mat(L.WOOD, [196, 178, 150]).rod(x, -0.35, e - 0.02, x, l + 0.04, e - 0.02, 0.026, 5);
}
export function awning(m: MB, u: Unit, oh: number, lod: number) {
  const k = kindOf(u);
  if (k === 5) return;
  if (k === 6) {
    m.glow = u.open && lod < 2 ? 40 : 0;
    band(m, u, oh, lod);
    m.glow = 0;
    return;
  }
  const w = u.w,
    R = roofline(u, oh),
    r = rng(q(u, 37.9));
  m.glow = u.open ? 60 : 0;
  (k < 2 ? sheets : k === 3 ? brush : cloth)(m, u, R, lod);
  if (!lod) {
    const c: RGB = [205 + r() * 45, 200 + r() * 45, 186 + r() * 45],
      z = R.d - 0.09,
      dy = k === 3 ? 0.1 : 0.06,
      y = (x: number) => R.at(x, z) - dy;
    m.mat(L.WOOD, c);
    if (k !== 4) {
      m.rod(-0.02, y(0), z, w + 0.02, y(w), z, 0.045, 6, 0.036);
      for (let x = 0.45 + r() * 0.2; x < w; x += 0.75 + r() * 0.3)
        m.rod(x, R.y0 - 0.07, 0.03, x + (r() - 0.5) * 0.14, R.at(x, R.d) - 0.05, R.d + r() * 0.12, 0.028, 5, 0.022);
    }
    for (const [x, s] of [
      [0.09, 1],
      [w - 0.09, -1],
    ]) {
      const lean = s * r() * 0.07,
        top = R.at(x, z) + (r() < 0.35 && k !== 3 ? 0.1 + r() * 0.25 : -dy),
        mid = 0.9 + r() * 0.5,
        bow = (r() - 0.5) * 0.06;
      m.mat(L.WOOD, c, 0.88 + r() * 0.12).rod(x + lean, u.biz ? Math.min(-0.02, u.lo - u.fy) : -0.02, z, x + lean / 2 + bow, mid, z, 0.05, 6, 0.045); /* in a city the post stands on the pavement below the step */
      m.rod(x + lean / 2 + bow, mid, z, x, top, z, 0.045, 6, 0.036);
      if (r() < 0.3) m.rod(x, mid + 0.55, z, x + s * 0.4, y(x) + 0.02, z, 0.022, 5);
    }
  }
  m.glow = 0;
}
