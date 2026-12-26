/** What stands in the yards and lanes: fuel, washing, ovens, beds, pens. Local x runs along the wall behind, z looks into the yard. */
import { L, TILE, hex, mound, noise3, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import type { Misc, Town } from '../layout';
const CLOTHES = [0xe8e4d8, 0x8a2f34, 0x2f5f90, 0x3f7f62, 0xc99a3c, 0x7a5a90, 0xc9c0a8, 0xb85a3a, 0xdadfe2, 0x24303c, 0x5f8a94, 0xe0d8c8, 0xa04a68].map(hex);
/** Cloth hanging from a line at height y(x): columns with soft folds, seen from both sides. */
export function hang(m: MB, x0: number, x1: number, y: (x: number) => number, h: number, r: Rnd, lod: number, flare = 0) {
  const n = lod ? 1 : Math.max(2, Math.round((x1 - x0) / 0.16)),
    R = lod || h < 0.3 ? [0, 1] : h < 0.6 ? [0, 0.5, 1] : [0, 0.22, 0.5, 0.75, 1],
    N = R.length,
    was = m.slack,
    a = r() * 9,
    b = m.vn,
    k = 1 / 0.8,
    c = (x0 + x1) / 2;
  for (const s of [1, -1])
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        w = lod ? 0 : (noise3(x * 5 + a, 0, 1) - 0.5) * 0.16,
        e = Math.min(1, h / 1.2);
      for (const t of R) {
        m.slack = () => t * Math.min(1, h);
        m.v(
          x + (x - c) * flare * t,
          y(x) - h * t + (noise3(x * 3 + a, 2, 2) - 0.5) * 0.07 * t,
          s * 0.008 + w * t * e,
          0.25 * w * 6,
          0,
          s,
          (x - x0) * k,
          h * t * k,
        );
      }
    }
  m.slack = was;
  const row = (n + 1) * N;
  for (const s of [0, 1])
    for (let i = 0; i < n; i++)
      for (let j = 0; j < N - 1; j++) {
        const p = b + s * row + i * N + j,
          q = p + N;
        if (s) {
          m.t(p, q, q + 1);
          m.t(p, q + 1, p + 1);
        } else {
          m.t(p + 1, q + 1, q);
          m.t(p + 1, q, p);
        }
      }
}
function washing(m: MB, l: number, r: Rnd, lod: number, low: (x: number, z: number) => number) {
  const H = 1.95,
    y = (x: number) => H - 0.17 * (1 - ((2 * x) / l) ** 2);
  m.mat(L.WOOD, [220, 205, 185]);
  if (!lod) {
    for (const s of [-1, 1]) {
      m.rod((s * l) / 2, low((s * l) / 2, 0) - 0.3, 0, (s * l) / 2 + (r() - 0.5) * 0.15, H + 0.12, 0, 0.042, 6, 0.034, true);
      m.rod((s * l) / 2 + s * 0.7, low((s * l) / 2 + s * 0.6, 0) - 0.05, 0, (s * l) / 2, H - 0.1, 0, 0.01, 3);
    }
    m.mat(L.PLAIN, [190, 184, 172]);
    for (let i = 0; i < 8; i++) {
      const a = -l / 2 + (l * i) / 8,
        b = a + l / 8;
      m.rod(a, y(a), 0, b, y(b), 0, 0.006, 3);
    }
  }
  let x = -l / 2 + 0.25;
  while (x < l / 2 - 0.45) {
    const k = r(),
      c = pick(r, CLOTHES);
    m.mat(L.CLOTH, c, 0.85 + r() * 0.15);
    if (k < 0.3 || lod) {
      const w = 0.5 + r() * 0.75;
      if (x + w > l / 2 - 0.1) break;
      hang(m, x, x + w, y, 0.75 + r() * 0.5, r, lod);
      x += w + 0.06;
    } else if (k < 0.62) {
      /* long shirt, sleeves out */ const w = 0.42 + r() * 0.12,
        s = 0.3;
      if (x + w + 2 * s > l / 2 - 0.1) break;
      hang(m, x + s, x + s + w, y, 0.85 + r() * 0.25, r, 0, 0.35);
      hang(m, x, x + s, y, 0.2, r, 1);
      hang(m, x + s + w, x + 2 * s + w, y, 0.2, r, 1);
      x += w + 2 * s + 0.05;
    } else if (k < 0.82) {
      /* wide trousers */ const w = 0.5;
      if (x + w > l / 2 - 0.1) break;
      hang(m, x, x + w * 0.47, y, 0.85, r, 0);
      hang(m, x + w * 0.53, x + w, y, 0.85, r, 0);
      x += w + 0.08;
    } else {
      const w = 0.25 + r() * 0.25;
      if (x + w > l / 2 - 0.1) break;
      hang(m, x, x + w, y, 0.35 + r() * 0.2, r, 0);
      x += w + 0.05;
    }
  }
}
/** Fuel stack: thorn, twigs and roots. */
function brush(m: MB, l: number, h: number, r: Rnd, lod: number, s: number) {
  m.mat(L.BRUSH, [214, 196, 168], 0.85 + r() * 0.15);
  if (lod) {
    m.heap(0, -0.1, 0.55, l / 2, 0.6, h, 6);
    return;
  }
  mound(m, 0, -0.12, 0.55, l / 2, 0.62, h, 4, 0.42, s * 77, 18, 6);
  for (let i = 0; i < 46; i++) {
    const u = (r() - 0.5) * l * 0.95,
      t = 1 - ((2 * u) / l) ** 4,
      a = r() * 6.28,
      v = r(),
      y = h * (0.2 + v * 0.75) * t,
      z = 0.55 + 0.5 * Math.sqrt(1 - v * 0.9) * (r() < 0.75 ? 1 : -0.6),
      q = 0.25 + r() * 0.5;
    m.mat(L.WOOD, [190, 168, 140], 0.6 + r() * 0.45).rod(
      u,
      y,
      z,
      u + Math.cos(a) * q,
      y + (r() - 0.35) * 0.3,
      z + Math.abs(Math.sin(a)) * q * 0.4,
      0.008 + r() * 0.01,
      3,
      0.003,
    );
  }
}
/** Dung cakes: a dry wall of them, or a beehive plastered against the rain. */
function dung(m: MB, l: number, h: number, r: Rnd, lod: number) {
  const t: RGB = pick(r, [
    [255, 244, 226],
    [236, 222, 200],
    [255, 236, 206],
  ] as RGB[]);
  m.mat(L.DUNG, t);
  if (r() < 0.3) {
    const R = Math.min(0.75, l * 0.42);
    m.lathe(
      0,
      -0.15,
      0.8,
      lod ? [R, 0, R * 0.86, h * 0.75, 0, h * 1.3] : [R, 0, R * 1.02, h * 0.3, R * 0.9, h * 0.75, R * 0.6, h * 1.1, R * 0.25, h * 1.3, 0, h * 1.34],
      lod ? 6 : 16,
    );
    return;
  }
  if (lod) {
    m.box(-l / 2, -0.2, 0.12, l / 2, h, 0.55, 23);
    return;
  }
  const n = Math.max(2, Math.round(l / 0.34));
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + (l * i) / n,
      a = h * (0.82 + r() * 0.2) * (i === 0 || i === n - 1 ? 0.85 : 1),
      q = r() * 0.05;
    m.box(x, -0.2, 0.1, x + l / n + 0.01, a, 0.53 + q, 23);
    for (let k = 0; k < 2; k++) m.lathe(x + (l / n) * (0.3 + r() * 0.4), a, 0.2 + k * 0.2 + r() * 0.05, [0.13, -0.01, 0.13, 0.025, 0.09, 0.05, 0, 0.055], 8);
  }
}
/** Bread oven sunk in a clay bench, black at the mouth. */
function tandoor(m: MB, r: Rnd, lod: number) {
  m.mat(L.DAUB, [255, 244, 226]);
  if (lod) {
    m.box(-0.8, -0.3, 0.05, 0.8, 0.55, 1.1, 31);
    m.mat(L.PLAIN, [30, 24, 20]).quad(-0.28, 0.56, 0.85, 0.28, 0.56, 0.85, 0.28, 0.56, 0.3, -0.28, 0.56, 0.3);
    return;
  }
  mound(m, 0, -0.3, 0.6, 1.0, 0.66, 0.85, 7, 0.16, r() * 50, 20, 5);
  m.mat(L.MUD, [196, 178, 156]).lathe(-0.1, 0.38, 0.62, [0.42, 0, 0.38, 0.17, 0.33, 0.22, 0.27, 0.2, 0.3, 0.05, 0.34, -0.2], 16);
  m.mat(L.PLAIN, [16, 13, 11]).lathe(-0.1, 0.3, 0.62, [0.33, 0, 0, 0.001], 12);
  m.mat(L.PLAIN, [22, 17, 14]).box(-0.2, 0.02, 1.1, 0.02, 0.2, 1.235, 16);
  m.mat(L.ROOF, [110, 102, 96]);
  mound(m, -0.1, -0.06, 1.35, 0.4, 0.28, 0.1, 1.6, 0.5, r() * 50, 9, 2);
  m.mat(L.WOOD).rod(0.75, 0, 0.9, 1.02, 1.25, 0.12, 0.018, 5);
  m.mat(L.PLANKS, [190, 165, 130]).box(0.62, 0.42, 0.35, 0.95, 0.46, 0.75);
  m.mat(L.CLOTH, [205, 196, 178]).box(0.64, 0.46, 0.38, 0.92, 0.51, 0.7);
  for (let i = 0; i < 5; i++)
    m.mat(L.WOOD, [205, 185, 160]).rod(
      -1.3 + r() * 0.1,
      0.04 + (i % 2) * 0.07,
      0.4 + i * 0.12,
      -0.95,
      0.04 + (i % 2) * 0.07,
      0.45 + i * 0.11 + r() * 0.05,
      0.03,
      5,
      0.02,
    );
}
/** Beds of onions, beans, potatoes, with a few stalks of maize or sunflower. */
function beds(m: MB, l: number, d: number, r: Rnd, lod: number, low: (x: number, z: number) => number) {
  const n = Math.max(1, Math.round(d / 1.15));
  m.mat(L.LEAVES, [222, 232, 206]);
  if (lod) {
    const c = low(0, d / 2) + 0.2;
    m.tq(-l / 2, c, d - 0.1, l / 2, c, d - 0.1, l / 2, c, 0.1, -l / 2, c, 0.1);
    return;
  }
  for (let i = 0; i < n; i++) {
    const z = ((i + 0.5) * d) / n,
      w = d / n / 2 - 0.13;
    const seg = Math.max(2, Math.round(l / 0.9));
    m.mat(L.ROOF, [128, 104, 80]);
    for (let q = 0; q < seg; q++) {
      const a = -l / 2 + (l * q) / seg,
        b = a + l / seg,
        ya = low(a, z) + 0.1,
        yb = low(b, z) + 0.1;
      m.tq(a, ya, z + w, b, yb, z + w, b, yb, z - w, a, ya, z - w);
      m.tq(a, ya - 0.3, z + w + 0.1, b, yb - 0.3, z + w + 0.1, b, yb, z + w, a, ya, z + w);
      m.tq(b, yb - 0.3, z - w - 0.1, a, ya - 0.3, z - w - 0.1, a, ya, z - w, b, yb, z - w);
    }
    const kind = r(),
      c: RGB = kind < 0.3 ? [214, 236, 190] : kind < 0.6 ? [190, 214, 176] : [236, 236, 200];
    for (let x = -l / 2 + 0.2; x < l / 2 - 0.1; x += 0.27 + r() * 0.12)
      for (const e of w > 0.32 ? [-0.5, 0.5] : [0]) {
        const X = x + (r() - 0.5) * 0.1,
          Z = z + e * w + (r() - 0.5) * 0.1,
          y = low(X, Z) + 0.08;
        if (kind < 0.3) {
          m.mat(L.LEAVES, [214, 236, 190], 0.8 + r() * 0.4);
          for (let q = 0; q < 4; q++) {
            const a = r() * 6.28;
            m.rod(X, y, Z, X + Math.cos(a) * 0.09, y + 0.22 + r() * 0.12, Z + Math.sin(a) * 0.09, 0.007, 3, 0.002);
          }
        } else {
          m.mat(L.LEAVES, c, 0.8 + r() * 0.25);
          const R = 0.12 + r() * 0.09;
          m.push()
            .move(X, y - 0.02, Z)
            .ry(r() * 6);
          m.heap(0, 0, 0, R, R * 0.9, 0.13 + r() * 0.12, 6);
          m.pop();
        }
      }
  }
  if (r() < 0.5)
    for (let i = 0; i < 6; i++) {
      const x = (r() - 0.5) * l * 0.9,
        z = 0.2 + r() * 0.2,
        y = low(x, z),
        h = 1.2 + r() * 0.7;
      m.mat(L.PLAIN, [120, 140, 74]).rod(x, y, z, x + 0.05, y + h, z + 0.04, 0.014, 4, 0.008);
      m.mat(L.LEAVES, [214, 230, 180]);
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + r(),
          q = y + h * (0.2 + k * 0.13),
          X = Math.cos(a) * 0.34,
          Z = Math.sin(a) * 0.34,
          u = -Math.sin(a) * 0.05,
          v = Math.cos(a) * 0.05;
        for (const s of [1, -1])
          m.quad(
            x - u * s,
            q,
            z - v * s,
            x + u * s,
            q,
            z + v * s,
            x + X + u * s * 0.3,
            q + 0.08,
            z + Z + v * s * 0.3,
            x + X - u * s * 0.3,
            q + 0.08,
            z + Z - v * s * 0.3,
          );
      }
      if (i & 1) {
        m.push()
          .move(x + 0.05, y + h, z + 0.06)
          .rx(1.1);
        m.mat(L.PLAIN, [222, 168, 40]).lathe(0, 0, 0, [0.13, 0, 0.06, 0.02], 10);
        m.mat(L.NUTS, [150, 110, 70]).lathe(0, 0.015, 0, [0.075, 0, 0, 0.02], 8);
        m.pop();
      }
    }
}
/** Planted plot in the middle of a yard: dark watered earth in low ridges, rows of green, seen from the hills as a dark square. */
function garden(m: MB, l: number, d: number, r: Rnd, lod: number, low: (x: number, z: number) => number) {
  const nx = lod ? 1 : Math.max(2, Math.round(l / 1.4)),
    nz = lod > 1 ? 1 : Math.max(2, Math.round(d / 1.1)),
    X = (i: number) => -l / 2 + (l * i) / nx,
    Z = (j: number) => -d / 2 + (d * j) / nz;
  m.cast = 0;
  const kind: number[] = [];
  for (let j = 0; j < nz; j++) kind.push(r());
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = 0.85 + r() * 0.25;
      if (lod) m.mat(L.LEAVES, [118 * k, 120 * k, 96 * k]);
      else m.mat(L.ROOF, [118 * k, 96 * k, 74 * k]);
      const a = X(i),
        b = X(i + 1),
        c = Z(j),
        e = Z(j + 1),
        o = (c + e) / 2,
        h = lod ? 0.14 : 0.03,
        t = 0.15;
      if (lod) {
        m.tq(a, low(a, e) + h, e, b, low(b, e) + h, e, b, low(b, c) + h, c, a, low(a, c) + h, c);
        continue;
      }
      m.tq(a, low(a, e) + h, e, b, low(b, e) + h, e, b, low(b, o) + t, o, a, low(a, o) + t, o);
      m.tq(a, low(a, o) + t, o, b, low(b, o) + t, o, b, low(b, c) + h, c, a, low(a, c) + h, c);
    }
  if (lod) return;
  m.cast = 1;
  for (let j = 0; j < nz; j++) {
    const q = kind[j],
      c: RGB = q < 0.3 ? [196, 220, 168] : q < 0.6 ? [160, 190, 140] : [210, 216, 160];
    if (q > 0.9) continue;
    for (let x = -l / 2 + 0.3; x < l / 2 - 0.2; x += 0.42 + r() * 0.2) {
      if (r() < 0.12) continue;
      const z = (Z(j) + Z(j + 1)) / 2 + (r() - 0.5) * 0.16,
        R = 0.17 + r() * 0.13,
        h = 0.16 + r() * (q < 0.3 ? 0.4 : 0.18);
      m.mat(L.LEAVES, c, 0.72 + r() * 0.3);
      m.push()
        .move(x, low(x, z) + 0.08, z)
        .ry(r() * 6);
      m.heap(0, 0, 0, R, R * 0.85, h, 6);
      m.pop();
    }
  }
}
/** Greenhouse of bent pipes under a plastic sheet that has gone pale and greenish, closed with mud at both ends. */
function tunnel(m: MB, l: number, d: number, lod: number, low: (x: number, z: number) => number) {
  const n = lod > 1 ? 4 : lod ? 6 : 12,
    seg = lod ? 1 : Math.round(l / 1.2),
    H = 1.75,
    P = (i: number, k = 1): [number, number] => {
      const a = (i / n) * Math.PI;
      return [Math.cos(a) * (d / 2) * k, Math.sin(a) ** 0.8 * H * k];
    },
    k0 = Math.min(low(-l / 2, 0), low(l / 2, 0)) - 0.15;
  for (let s = 0; s < seg; s++)
    for (let i = 0; i < n; i++) {
      const a = -l / 2 + (l * s) / seg,
        b = a + l / seg,
        [z0, y0] = P(i),
        [z1, y1] = P(i + 1),
        sag = lod ? 0 : 0.03;
      m.mat(L.PLAIN, [150, 176, 170], 0.92 + noise3(s * 1.7, i * 0.6, l) * 0.16);
      m.tq(a, k0 + y0, z0, b, k0 + y0, z0, b, k0 + y1 - sag * (i % 2), z1, a, k0 + y1 - sag * (i % 2), z1);
    }
  m.mat(L.MUD);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [z0, y0] = P(i, 0.98),
        [z1, y1] = P(i + 1, 0.98),
        x = (s * l) / 2;
      s > 0 ? m.tq(x, k0 - 0.2, z0, x, k0 - 0.2, z1, x, k0 + y1, z1, x, k0 + y0, z0) : m.tq(x, k0 - 0.2, z1, x, k0 - 0.2, z0, x, k0 + y0, z0, x, k0 + y1, z1);
    }
  if (lod) return;
  m.mat(L.METAL, [176, 184, 182]);
  for (let s = 0; s <= seg; s++)
    for (let i = 0; i < n; i++) {
      const [z0, y0] = P(i, 1.008),
        [z1, y1] = P(i + 1, 1.008),
        x = -l / 2 + (l * s) / seg;
      m.rod(x, k0 + y0, z0, x, k0 + y1, z1, 0.018, 4);
    }
  m.mat(L.DOORPLANK, [176, 158, 132]).box(l / 2 + 0.01, k0, -0.45, l / 2 + 0.06, k0 + 1.35, 0.45);
  m.mat(L.MUD);
  for (const s of [-1, 1]) mound(m, 0, k0 - 0.1, (s * d) / 2, l / 2, 0.2, 0.28, 6, 0.4, l * 7 + s, 14, 2);
}
/** Vine or rose on poles over a sitting place. */
function trellis(m: MB, l: number, r: Rnd, lod: number, s: number) {
  const d = 2.3,
    h = 2.25;
  m.mat(L.WOOD, [220, 205, 180]);
  if (!lod) {
    for (const x of [-l / 2, 0, l / 2]) for (const z of [0.25, d]) m.rod(x, -0.4, z, x + (r() - 0.5) * 0.1, h, z, 0.045, 6, 0.036);
    for (const z of [0.25, d]) m.rod(-l / 2 - 0.2, h, z, l / 2 + 0.2, h + 0.04, z, 0.035, 5);
    for (let x = -l / 2; x <= l / 2; x += 0.45) m.rod(x, h + 0.05, 0.05, x + (r() - 0.5) * 0.1, h + 0.05, d + 0.25, 0.02, 4);
    m.rod(l / 2 - 0.1, -0.1, 0.2, l / 2 - 0.25, h, 0.4, 0.05, 6, 0.03);
  }
  m.mat(L.LEAVES, [214, 232, 190]);
  if (lod) {
    m.box(-l / 2, h, 0.1, l / 2, h + 0.22, d + 0.2, 31);
    return;
  }
  mound(m, 0, h + 0.04, 1.2, l / 2 + 0.15, 1.35, 0.3, 5, 0.5, s * 60, 16, 4);
  /* the leaves seen from the bed below */ m.quad(
    -l / 2,
    h + 0.08,
    0.1,
    l / 2,
    h + 0.08,
    0.1,
    l / 2,
    h + 0.08,
    d + 0.1,
    -l / 2,
    h + 0.08,
    d + 0.1,
    0,
    0,
    l / TILE[L.LEAVES],
    d / TILE[L.LEAVES],
  );
  const rose = r() < 0.35;
  /* shoots hang from the edge and carry the leaves */ let sx = 0,
    sz = 0,
    sl = 0;
  for (let i = 0; i < 132; i++) {
    if (i % 6 === 0) {
      const a = r() * 6.28;
      sx = Math.cos(a) * (l / 2 + 0.1);
      sz = 1.2 + Math.sin(a) * 1.28;
      sl = 0.15 + r() * 0.4;
      m.mat(L.WOOD, [150, 150, 96]).rod(sx, h + 0.12, sz, sx, h + 0.08 - sl, sz, 0.007, 3, 0.003);
    }
    const x = sx + (r() - 0.5) * 0.12,
      z = sz + (r() - 0.5) * 0.12,
      y = h + 0.12 - (sl * (i % 6)) / 5,
      w = 0.05 + r() * 0.035,
      U = r() * 0.9,
      V = r() * 0.9;
    m.push()
      .move(x, y, z)
      .ry(r() * 6)
      .rx(r() * 1.2 - 0.6);
    m.mat(L.LEAVES, [214, 232, 186], 0.75 + r() * 0.4);
    m.quad(0, -w * 1.3, 0, w, 0, 0, 0, w * 0.7, 0, -w, 0, 0, U, V, U + 0.06, V + 0.06);
    m.quad(0, -w * 1.3, -0.004, -w, 0, -0.004, 0, w * 0.7, -0.004, w, 0, -0.004, U, V, U + 0.06, V + 0.06);
    if (rose && i % 5 === 0) m.mat(L.PLAIN, [206, 66, 84]).lathe(0, 0, 0.03, [0, 0, 0.05, 0.03, 0.03, 0.06, 0, 0.06], 6);
    m.pop();
  }
  for (let i = 0; i < 5 && !rose; i++) {
    const x = (r() - 0.5) * l * 0.8,
      z = 0.6 + r() * 1.3;
    m.mat(L.LEAVES, [255, 255, 170]);
    /* on the layer of the leaves, so the grapes go with them */ for (let k = 0; k < 14; k++) {
      const q = k / 14,
        a = k * 2.4,
        R = 0.012 + q * 0.042;
      m.lathe(x + Math.cos(a) * R, h - 0.24 + q * 0.2, z + Math.sin(a) * R, [0, 0, 0.022, 0.01, 0.022, 0.03, 0, 0.04], 5);
    }
  }
}
/** Pen of poles and thorn for a few sheep, manger inside. */
function pen(m: MB, l: number, d: number, r: Rnd, lod: number, low: (x: number, z: number) => number) {
  const P: [number, number][] = [
    [-l / 2, 0.1],
    [-l / 2, d],
    [l / 2 - 0.95, d],
    [l / 2, d],
    [l / 2, 0.1],
  ];
  for (let k = 0; k < 4; k++) {
    if (k === 2) continue;
    const [x0, z0] = P[k],
      [x1, z1] = P[k + 1],
      w = Math.hypot(x1 - x0, z1 - z0),
      n = lod ? 1 : Math.max(1, Math.round(w / 0.8));
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n,
        xa = x0 + (x1 - x0) * a,
        za = z0 + (z1 - z0) * a,
        xb = x0 + (x1 - x0) * b,
        zb = z0 + (z1 - z0) * b,
        ya = low(xa, za),
        yb = low(xb, zb),
        ha = 0.85 + (lod ? 0 : r() * 0.2),
        hb = 0.85 + (lod ? 0 : r() * 0.2),
        tx = (-(z1 - z0) / w) * 0.09,
        tz = ((x1 - x0) / w) * 0.09;
      m.mat(L.BRUSH, [206, 188, 160]);
      m.tq(xa + tx, ya - 0.1, za + tz, xb + tx, yb - 0.1, zb + tz, xb + tx * 0.5, yb + hb, zb + tz * 0.5, xa + tx * 0.5, ya + ha, za + tz * 0.5);
      m.tq(xb - tx, yb - 0.1, zb - tz, xa - tx, ya - 0.1, za - tz, xa - tx * 0.5, ya + ha, za - tz * 0.5, xb - tx * 0.5, yb + hb, zb - tz * 0.5);
      if (lod) continue;
      m.mat(L.WOOD).rod(xa, ya - 0.3, za, xa + (r() - 0.5) * 0.08, ya + 1.1, za, 0.035, 5, 0.028);
      for (let q = 0; q < 5; q++) {
        const t = r(),
          u = xa + (xb - xa) * t,
          v = za + (zb - za) * t;
        m.rod(u, ya + 0.75, v, u + (r() - 0.5) * 0.4, ya + 1.05 + r() * 0.2, v + (r() - 0.5) * 0.3, 0.008, 3, 0.003);
      }
    }
  }
  if (lod) return;
  m.mat(L.WOOD).rod(l / 2 - 0.95, low(l / 2 - 0.95, d) - 0.3, d, l / 2 - 0.95, low(l / 2 - 0.95, d) + 1.1, d, 0.035, 5);
  const g = low(l / 2 - 0.5, d);
  for (const y of [0.3, 0.62, 0.92]) m.rod(l / 2 - 1.05, g + y, d + 0.05, l / 2 + 0.1, g + y + 0.03, d + 0.05, 0.022, 5);
  m.mat(L.STRAW, [226, 212, 176]);
  mound(m, 0, low(0, d / 2) - 0.03, d / 2, l * 0.4, d * 0.36, 0.09, 3, 0.8, r() * 60, 12, 2);
  m.mat(L.MUD).box(-l / 2 + 0.25, low(0, 0.4) - 0.2, 0.16, l / 2 - 0.6, low(0, 0.4) + 0.38, 0.6);
  m.mat(L.STRAW, [206, 212, 150]).box(-l / 2 + 0.32, low(0, 0.4) + 0.36, 0.22, l / 2 - 0.67, low(0, 0.4) + 0.44, 0.54, 31);
}
/** Lean-to of poles and brushwood against the wall. */
function lean(m: MB, l: number, r: Rnd, lod: number, low: (x: number, z: number) => number, s: number) {
  const d = 2,
    h0 = 2.15,
    h1 = 1.85;
  m.mat(L.WOOD, [220, 204, 182]);
  for (const x of lod ? [-l / 2 + 0.1, l / 2 - 0.1] : [-l / 2 + 0.1, 0, l / 2 - 0.1])
    m.rod(x, low(x, d - 0.15) - 0.3, d - 0.15, x + (r() - 0.5) * 0.1, h1, d - 0.15, 0.05, lod ? 3 : 6, 0.04);
  const top = (y: number) => {
    m.tq(-l / 2 - 0.1, h1 + y, d + 0.15, l / 2 + 0.1, h1 + y, d + 0.15, l / 2 + 0.1, h0 + y, 0, -l / 2 - 0.1, h0 + y, 0);
  };
  m.mat(L.BRUSH, [206, 188, 162]);
  m.box(-l / 2 - 0.1, h1 - 0.02, d + 0.02, l / 2 + 0.1, h1 + 0.14, d + 0.15, 19);
  m.tq(l / 2 + 0.1, h1, d + 0.1, -l / 2 - 0.1, h1, d + 0.1, -l / 2 - 0.1, h0, 0, l / 2 + 0.1, h0, 0);
  m.mat(L.ROOF, [250, 240, 226]);
  top(0.14);
  if (lod) return;
  m.mat(L.WOOD).rod(-l / 2 - 0.1, h1 - 0.03, d - 0.12, l / 2 + 0.1, h1, d - 0.12, 0.045, 6);
  for (let x = -l / 2; x < l / 2 + 0.05; x += 0.42) m.rod(x, h0 - 0.06, 0, x, h1 - 0.03, d + 0.3, 0.028, 5);
  const k = r();
  m.push().move(-l * 0.2, 0, 0.1);
  if (k < 0.5) brush(m, l * 0.5, 0.6, r, 0, s);
  else {
    m.mat(L.STRAW, [222, 212, 170]);
    mound(m, 0, -0.1, 0.6, l * 0.24, 0.6, 0.9, 3, 0.4, s * 50, 12, 4);
  }
  m.pop();
}
const plastic = (m: MB, x: number, z: number, y: number, c: RGB, R: number, h: number) =>
  m
    .mat(L.PLAIN, c)
    .lathe(
      x,
      y,
      z,
      [
        R * 0.95,
        0,
        R,
        h * 0.05,
        R,
        h * 0.32,
        R * 0.96,
        h * 0.35,
        R,
        h * 0.38,
        R,
        h * 0.66,
        R * 0.96,
        h * 0.69,
        R,
        h * 0.72,
        R * 0.97,
        h * 0.97,
        R * 0.86,
        h,
        R * 0.84,
        h * 0.94,
        0,
        h * 0.94,
      ],
      14,
    );
export function yardThing(m: MB, o: Misc, T: Town, lod: number): boolean {
  const r = rng(o.s * 0.97 + 0.017),
    sn = Math.sin(o.yaw),
    cs = Math.cos(o.yaw),
    low = (x: number, z: number) => T.height(o.x + cs * x + sn * z, o.z - sn * x + cs * z) - o.y,
    l = o.a ?? 0,
    d = o.b ?? 0;
  const go = () => {
    m.yawFrame(o.x, o.y, o.z, o.yaw);
    m.weather();
    m.seed = (o.s * 255) | 0;
    m.glow = 0;
  };
  switch (o.t) {
    case 'hay': {
      go();
      const R = 0.95 + r() * 0.45,
        h = 1.3 + r() * 0.9,
        c: RGB = r() < 0.4 ? [214, 216, 158] : [244, 232, 200],
        z = l ? 1.3 : 0;
      m.mat(L.STRAW, c);
      if (lod) {
        m.heap(0, -0.1, z, R * 1.15, R, h, 7);
        return true;
      }
      const P = mound(m, 0, -0.15, z, R * 1.2, R, h, 2.6, 0.3, o.s * 90, 18, 7);
      m.mat(L.STRAW, c, 0.92);
      mound(m, 0.3, -0.1, z + 0.3, R * 1.5, R * 1.3, 0.3, 1.2, 0.8, o.s * 40, 12, 3);
      m.cast = 1;
      for (let i = 0; i < 60; i++) {
        const a = r() * 6.28,
          p = P(a, 0.3 + r() * 0.68),
          q = 0.15 + r() * 0.28;
        m.mat(L.STRAW, c, 0.8 + r() * 0.3).rod(
          p[0],
          p[1] - 0.02,
          p[2],
          p[0] + Math.cos(a) * q,
          p[1] + (r() - 0.6) * q,
          p[2] + Math.sin(a) * q,
          0.006,
          3,
          0.002,
        );
      }
      if (r() < 0.5) {
        for (const a of [0.4, 2.3, 4.2]) {
          const p = P(a, 0.55);
          m.mat(L.PLAIN, [120, 104, 84]).rod(p[0], p[1] + 0.02, p[2], p[0] + Math.cos(a) * 0.45, p[1] - 0.8, p[2] + Math.sin(a) * 0.45, 0.012, 4);
        }
      }
      return true;
    }
    case 'dung':
      go();
      dung(m, l || 1.7, d || 0.8, r, lod);
      return true;
    case 'woodpile':
      go();
      brush(m, l || 1.9, d || 0.95, r, lod, o.s);
      return true;
    case 'laundry':
      go();
      washing(m, l || 4 + r() * 1.5, r, lod, low);
      return true;
    case 'tandoor':
      go();
      tandoor(m, r, lod);
      return true;
    case 'beds':
      go();
      beds(m, l, d, r, lod, low);
      return true;
    case 'garden':
      go();
      garden(m, l, d, r, lod, low);
      return true;
    case 'tunnel':
      go();
      tunnel(m, l, d, lod, low);
      return true;
    case 'trellis':
      go();
      trellis(m, l, r, lod, o.s);
      return true;
    case 'pen':
      go();
      pen(m, l, d, r, lod, low);
      return true;
    case 'lean':
      go();
      lean(m, l, r, lod, low, o.s);
      return true;
    case 'rugline': {
      go();
      m.mat(L.WOOD, [214, 198, 172]);
      for (const x of [-1.5, 1.5]) m.rod(x, low(x, 0.6) - 0.3, 0.6, x, 1.62, 0.6, 0.045, 6, 0.036);
      m.rod(-1.65, 1.6, 0.6, 1.65, 1.62, 0.6, 0.035, 6);
      for (const [x0, x1, k] of [
        [-1.35, -0.1, L.CARPET],
        [0.05, 1.3, L.KILIM],
      ] as [number, number, number][]) {
        m.mat(k);
        const h = 1.15 + r() * 0.25;
        for (const s of [1, -1]) {
          m.push().move((x0 + x1) / 2, 1.645, 0.6);
          if (s < 0) m.ry(Math.PI);
          const w = (x1 - x0) / 2,
            n = lod ? 1 : 4;
          for (let i = 0; i < n; i++) {
            const a = i / n,
              b = (i + 1) / n,
              za = 0.045 + Math.sin(a * 3) * 0.05,
              zb = 0.045 + Math.sin(b * 3) * 0.05;
            m.quad(-w, -h * b, zb, w, -h * b, zb, w, -h * a, za, -w, -h * a, za, 0, b * 0.5, 0.8, a * 0.5);
          }
          m.pop();
        }
      }
      if (!lod) {
        m.mat(L.WOOD).rod(1.75, 0, 0.9, 1.55, 1.1, 0.62, 0.018, 5);
        m.mat(L.ROOF, [232, 220, 200]);
        mound(m, 0, low(0, 0.8) - 0.02, 0.8, 1.6, 0.5, 0.035, 4, 0.8, r() * 40, 12, 2);
      }
      return true;
    }
    case 'drums': {
      go();
      const c = pick(r, [hex(0x2a5a94), hex(0x24506e), hex(0x3a3f44)]);
      if (lod) {
        m.mat(L.PLAIN, c).lathe(0, -0.1, 0.42, [0.29, 0, 0.29, 0.95, 0, 0.96], 6);
        return true;
      }
      plastic(m, 0, 0.42, -0.04, c, 0.29, 0.92);
      if (r() < 0.5) plastic(m, 0.66, 0.4, -0.04, pick(r, [hex(0x2a5a94), hex(0x8a4a2c)]), 0.28, 0.86);
      const n = 1 + ((r() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const x = -0.55 - (i % 2) * 0.36,
          z = 0.4 + (i >> 1) * 0.36;
        m.push()
          .move(x, 0, z)
          .ry(r() * 1.5);
        m.mat(L.PLAIN, pick(r, [hex(0xd8b23a), hex(0xd8b23a), hex(0xcfd4d2), hex(0x3a7a4a)]), 0.85 + r() * 0.15);
        m.box(-0.12, 0, -0.08, 0.12, 0.33, 0.08, 63 - 8);
        m.box(-0.1, 0.36, -0.018, 0.04, 0.4, 0.018);
        m.box(-0.1, 0.33, -0.018, -0.07, 0.37, 0.018);
        m.box(0.01, 0.33, -0.018, 0.04, 0.37, 0.018);
        m.lathe(0.085, 0.33, 0, [0.026, 0, 0.026, 0.05, 0, 0.05], 7);
        m.pop();
      }
      m.mat(L.METAL, [190, 194, 196]).lathe(0.3, 0, 0.95, [0.14, 0, 0.19, 0.2, 0.2, 0.2, 0.17, 0.02, 0, 0.02], 12);
      return true;
    }
    case 'pots': {
      if (lod) return true;
      go();
      for (let i = 0; i < 3; i++) {
        const s = 0.7 + r() * 0.6,
          x = (i - 1) * 0.5;
        m.mat(L.MUD, [232, 176, 138], 0.85 + r() * 0.15).lathe(
          x,
          -0.02,
          0.35 + r() * 0.15,
          [0.1, 0, 0.19, 0.1, 0.23, 0.24, 0.17, 0.4, 0.09, 0.48, 0.12, 0.54, 0.1, 0.54, 0.07, 0.46].map((v) => v * s),
          14,
        );
      }
      m.mat(L.METAL, [150, 156, 160]).lathe(0.15, 0, 1, [0.22, 0, 0.36, 0.13, 0.37, 0.13, 0.33, 0.12, 0.2, 0.015, 0, 0.015], 16);
      m.mat(L.METAL, [60, 56, 54]).lathe(-0.75, 0, 0.9, [0.1, 0, 0.13, 0.05, 0.12, 0.15, 0.05, 0.2, 0.05, 0.22, 0, 0.24], 11);
      m.rod(-0.64, 0.1, 0.9, -0.52, 0.2, 0.9, 0.018, 5, 0.012);
      return true;
    }
    case 'swing': {
      go();
      m.mat(L.WOOD, [220, 204, 180]);
      for (const x of [-0.95, 0.95]) for (const z of [0.55, 1.65]) m.rod(x * 1.12, low(x, z) - 0.2, z, x, 2.25, 1.1, 0.045, lod ? 3 : 6, 0.036);
      m.rod(-1.15, 2.24, 1.1, 1.15, 2.26, 1.1, 0.045, lod ? 3 : 6);
      if (lod) return true;
      m.mat(L.PLAIN, [170, 150, 116]);
      for (const x of [-0.24, 0.24]) m.rod(x, 2.24, 1.1, x, 0.5, 1.16, 0.011, 4);
      m.mat(L.PLANKS).box(-0.3, 0.47, 1.03, 0.3, 0.5, 1.29);
      m.mat(L.CLOTH, [138, 58, 60]).box(-0.26, 0.5, 1.04, 0.26, 0.54, 1.28);
      return true;
    }
    case 'toys': {
      if (lod) return true;
      go();
      const c = pick(r, [hex(0xc8402e), hex(0x2f6fb0), hex(0xe0a92e)]);
      m.mat(L.PLAIN, c).lathe(0.3, 0, 0.7, [0, 0, 0.07, 0.02, 0.11, 0.08, 0.115, 0.115, 0.1, 0.17, 0.05, 0.22, 0, 0.23], 12);
      m.mat(L.PLAIN, [230, 226, 214]).lathe(0.3, 0.095, 0.7, [0.113, 0, 0.117, 0.02, 0.113, 0.04], 12);
      /* toy lorry */ m.push()
        .move(-0.4, 0.05, 0.6)
        .ry(r() * 3);
      m.mat(L.PLAIN, hex(0xc8882e)).box(-0.22, 0.03, -0.09, 0.08, 0.15, 0.09);
      m.mat(L.PLAIN, hex(0x3a6ea8)).box(0.09, 0.03, -0.085, 0.22, 0.2, 0.085);
      m.mat(L.PLAIN, [40, 38, 36]);
      for (const x of [-0.14, 0.15])
        for (const z of [-0.1, 0.1]) {
          m.push()
            .move(x, 0.02, z)
            .rx(Math.PI / 2);
          m.lathe(0, -0.015, 0, [0, 0, 0.05, 0, 0.05, 0.03, 0, 0.03], 9);
          m.pop();
        }
      m.pop();
      m.mat(L.METAL, [90, 86, 80]);
      let q = [0, 0];
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * 6.283,
          p = [Math.cos(a) * 0.27, Math.sin(a) * 0.27];
        if (i) m.rod(0.95 + q[0], 0.012, 0.8 + q[1], 0.95 + p[0], 0.012, 0.8 + p[1], 0.01, 4);
        q = p;
      }
      for (let i = 0; i < 6; i++) m.mat(L.STONE, [200, 186, 164]).heap(-0.1 + r() * 0.4, -0.01, 1.1 + r() * 0.3, 0.035, 0.03, 0.04, 5);
      return true;
    }
    case 'adobe': {
      go();
      const n = Math.max(3, Math.round((l || 3) / 0.36)),
        k = Math.max(3, Math.round((d || 2) / 0.27));
      if (lod) {
        m.mat(L.BRICKMUD, [214, 196, 172]).tq(-n * 0.18, 0.1, k * 0.27, n * 0.18, 0.1, k * 0.27, n * 0.18, 0.1, 0, -n * 0.18, 0.1, 0);
        return true;
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < k; j++) {
          if (r() < 0.06) continue;
          const x = (i - n / 2) * 0.36 + r() * 0.03,
            z = j * 0.27 + r() * 0.03,
            y = low(x, z);
          m.mat(L.MUD, j > k * 0.6 ? [186, 166, 144] : [244, 232, 214], 0.88 + r() * 0.12).box(x, y - 0.05, z, x + 0.27, y + 0.1, z + 0.17, 55 - 32 + 32);
        }
      return true;
    }
    case 'poles': {
      go();
      m.mat(L.WOOD, [226, 214, 194]);
      const n = lod ? 3 : 13;
      for (let i = 0; i < n; i++) {
        const z = 0.2 + (lod ? i * 0.4 : (i % 6) * 0.16 + r() * 0.05),
          y = 0.07 + ((i / 6) | 0) * 0.13;
        m.rod(-2.4 + r() * 0.5, y, z, 2 + r() * 0.8, y + r() * 0.05, z + (r() - 0.5) * 0.2, 0.065, lod ? 3 : 6, 0.045, !lod);
      }
      return true;
    }
    case 'jui':
      jui(m, o, T, lod);
      return true;
  }
  return false;
}
/** Small water channel beside a lane: mud lips, stones, brown water. o.a, o.b: end point; the ground is followed. */
function jui(m: MB, o: Misc, T: Town, lod: number) {
  const x1 = o.a!,
    z1 = o.b!,
    dx = x1 - o.x,
    dz = z1 - o.z,
    l = Math.hypot(dx, dz),
    ax = dx / l,
    az = dz / l,
    n = Math.max(1, Math.round(l / (lod ? 5 : 0.9)));
  m.frame(o.x, 0, o.z, ax, az);
  m.weather();
  const g = (x: number, z: number) => T.height(o.x + ax * x - az * z, o.z + az * x + ax * z);
  const strip = (layer: number, c: RGB, pr: (x: number) => [number, number][], up = 0) => {
    m.mat(layer, c);
    const b = m.vn,
      k = 1 / 1.6;
    let q = 0;
    for (let i = 0; i <= n; i++) {
      const x = (l * i) / n,
        p = pr(x);
      q = p.length;
      const y0 = g(x, 0);
      p.forEach(([z, y], j) => {
        const a = p[Math.max(0, j - 1)],
          c2 = p[Math.min(q - 1, j + 1)],
          ny = c2[0] - a[0],
          nz = -(c2[1] - a[1]),
          w = Math.hypot(ny, nz) || 1;
        m.v(x, Math.max(y0 + y, up ? -1e9 : g(x, z) + y - 0.02), z, 0, Math.abs(ny / w), (nz / w) * Math.sign(ny || 1), x * k, z * k);
      });
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < q - 1; j++) {
        const a = b + i * q + j,
          c2 = a + q;
        m.t(a, a + 1, c2 + 1);
        m.t(a, c2 + 1, c2);
      }
  };
  m.cast = 0;
  const w = (x: number) => (lod ? 0 : (noise3((o.x + ax * x) * 0.9, 1, (o.z + az * x) * 0.9) - 0.5) * 0.24);
  strip(
    L.ROOF,
    [104, 88, 68],
    (x) => [
      [-0.4, 0.09],
      [0.4, 0.09],
    ],
    1,
  );
  /* a thread of dirty water in the silt; between the wet stretches the bed lies dry */ strip(
    L.PLAIN,
    [66, 58, 44],
    (x) => {
      const k = lod ? 0.12 : Math.max(0.015, 0.05 + noise3((o.x + ax * x) * 0.35, 5, (o.z + az * x) * 0.35) * 0.24 - 0.06),
        c = w(x + 4) * 0.4;
      return [
        [c - k, 0.098],
        [c + k, 0.098],
      ];
    },
    1,
  );
  for (const s of [-1, 1])
    strip(L.ROOF, s < 0 ? [244, 226, 196] : [250, 234, 206], (x) => {
      const u = w(x + s * 9),
        p: [number, number][] = [
          [s * (0.17 + u * 0.4), 0.05],
          [s * (0.27 + u * 0.6), 0.21 + u * 0.6],
          [s * (0.36 + u * 0.8), 0.25 + u * 0.7],
          [s * (0.55 + u), 0.17 + u * 0.5],
          [s * (0.95 + u), -0.16],
        ];
      return s < 0 ? p.reverse() : p;
    });
  if (lod) return;
  {
    // what the water leaves behind, and here and there a slab or two poles to cross on
    const q = rng((o.s * 3.7 + 0.13) % 1);
    for (let x = 0.2; x < l; x += 0.25 + q() * 0.9) {
      const a = 0.05 + q() * 0.09,
        z = (q() - 0.5) * 0.3,
        y = g(x, 0) + 0.1,
        k = q();
      m.push()
        .move(x, y, z)
        .ry(q() * 6);
      if (k < 0.45) {
        m.mat(L.PLAIN, k < 0.2 ? [188, 184, 172] : k < 0.32 ? [132, 152, 164] : [52, 50, 48], 0.8);
        mound(m, 0, -0.01, 0, a * 1.3, a, a * 0.7, 2, 1.3, q() * 90, 7, 2);
      } else if (k < 0.75) m.mat(L.STONE, [176, 162, 140], 0.8).heap(0, -0.02, 0, a, a * 0.8, a * 0.7, 5);
      else m.mat(L.STRAW, [150, 132, 96], 0.8).rod(-a * 1.5, 0.01, 0, a * 1.5, 0.015, a * 0.5, 0.012, 3);
      m.pop();
    }
    if (o.s > 0.45) {
      const x = l * (0.3 + q() * 0.4),
        y = Math.max(g(x, -0.6), g(x, 0.6)) + 0.33;
      /* on top of the lips */ if (q() < 0.6)
        for (let i = 0; i < 2; i++)
          (m
            .mat(i ? L.CONCRETE : L.STONE, [226, 214, 194], 0.85 + q() * 0.15)
            .push()
            .move(x + i * 0.56, y + q() * 0.02, 0)
            .ry((q() - 0.5) * 0.1)
            .rx((q() - 0.5) * 0.06)
            .box(-0.26, -0.1, -0.85, 0.26, 0, 0.85),
            m.pop());
      else
        for (let i = 0; i < 5; i++)
          m.mat(L.WOOD, [200, 180, 150], 0.8 + q() * 0.2).rod(
            x + i * 0.13,
            y - 0.05,
            -0.9 - q() * 0.12,
            x + i * 0.13 + (q() - 0.5) * 0.04,
            y - 0.05,
            0.9 + q() * 0.12,
            0.06,
            6,
            0.05,
            true,
          );
    }
  }
  const r = rng(o.s);
  for (let x = 0.3; x < l; x += 0.35 + r() * 0.9) {
    const s = r() < 0.5 ? 1 : -1,
      z = s * (0.3 + r() * 0.35),
      q = 0.05 + r() * 0.1;
    if (r() < 0.6) m.mat(L.STONE, r() < 0.5 ? [205, 192, 172] : [178, 168, 154]).heap(x, g(x, z) + 0.13, z, q * 1.2, q, q * 0.9, 6);
    else {
      m.mat(L.PLAIN, [104, 128, 66], 0.8 + r() * 0.4);
      for (let k = 0; k < 7; k++) {
        const a = r() * 6.28,
          u = 0.08 + r() * 0.08;
        m.rod(x, g(x, z) + 0.04, z, x + Math.cos(a) * u, g(x, z) + 0.18 + r() * 0.16, z + Math.sin(a) * u, 0.006, 3, 0.002);
      }
    }
  }
}
