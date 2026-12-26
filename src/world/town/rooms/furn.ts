/** What stands in the rooms of homes and tea houses. Local frame: a wall behind at z 0, the room towards +z, y 0 is the floor. */
import { K, L, TILE, hex, noise3, pick, type MB, type RGB, type Rnd } from '../mb';
import { cup } from '../yards/wares';
import { hang } from '../yards/things';
/** Stuffed thing with straight sides and soft edges: mattress, bolster, folded quilt. e: how round the edge is, up: how far the top swells, c: radius of the corners seen from above. */
export function pad(m: MB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, e = 0.05, up = 0.02, c = 0.06, wob = 0) {
  const k = 1 / (TILE[m.layer] ?? 1),
    h = y1 - y0,
    S: [number, number, number, number][] = [],
    C = Math.min(c, (x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01);
  e = Math.min(e, h / 2, (x1 - x0) / 2 - 0.02, (z1 - z0) / 2 - 0.02);
  // outline: straight sides cut in two or more, three points round each corner
  const side = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.4));
      for (let i = 0; i <= n; i++) S.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, nx, nz]);
    },
    turn = (cx: number, cz: number, a: number) => {
      const t = a + Math.PI / 4;
      S.push([cx + Math.cos(t) * C, cz + Math.sin(t) * C, Math.cos(t), Math.sin(t)]);
    };
  side(x0 + C, z0, x1 - C, z0, 0, -1);
  turn(x1 - C, z0 + C, -Math.PI / 2);
  side(x1, z0 + C, x1, z1 - C, 1, 0);
  turn(x1 - C, z1 - C, 0);
  side(x1 - C, z1, x0 + C, z1, 0, 1);
  turn(x0 + C, z1 - C, Math.PI / 2);
  side(x0, z1 - C, x0, z0 + C, -1, 0);
  turn(x0 + C, z0 + C, Math.PI);
  S.push(S[0]);
  const q = 0.29 * e,
    R: [number, number, number, number][] = [
      [e, y0, -0.9, h + e],
      [0, y0 + e, -0.1, h - e],
      [0, y1 - e, 0.12, e],
      [q, y1 - q, 0.7, e * 0.5],
      [e, y1, 0.96, 0],
    ],
    n = S.length,
    o = m.vn,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    sd = x0 * 3.1 + z0 * 1.7 + y0;
  for (const [d, y, ny, out] of R)
    for (const [x, z, nx, nz] of S) {
      const w = wob ? (noise3(x * 5 + sd, y * 6, z * 5) - 0.5) * wob : 0,
        a = Math.sqrt(1 - ny * ny);
      m.v(x - nx * d + nx * w, y + w * 0.6, z - nz * d + nz * w, nx * a, ny, nz * a, (x + nx * out) * k, (z + nz * out) * k);
    }
  // the top: a second ring further in, then the middle, so that it swells
  const u = m.vn,
    T = up;
  for (const t of [0.5])
    for (const [x, z, nx, nz] of S) {
      const X = cx + (x - nx * e - cx) * t,
        Z = cz + (z - nz * e - cz) * t;
      m.v(X, y1 + T * 0.8 + (wob ? (noise3(X * 4 + sd, 2, Z * 4) - 0.5) * wob * 1.6 : 0), Z, nx * 0.12, 0.99, nz * 0.12, X * k, Z * k);
    }
  const mid = m.v(cx, y1 + T, cz, 0, 1, 0, cx * k, cz * k);
  for (let j = 0; j < R.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = o + j * n + i,
        b = a + n;
      m.t(a, b, b + 1);
      m.t(a, b + 1, a + 1);
    }
  const l = o + (R.length - 1) * n;
  for (let i = 0; i < n - 1; i++) {
    m.t(l + i, u + i, u + i + 1);
    m.t(l + i, u + i + 1, l + i + 1);
    m.t(u + i, mid, u + i + 1);
  }
}
/** Lying cloth cut into squares, so that it takes the light of the windows. uv in repeats over the whole piece, or in metres. */
export function sheet(m: MB, x0: number, z0: number, x1: number, z1: number, y: number, u?: [number, number], step = 0.55) {
  const a = Math.max(1, Math.round((x1 - x0) / step)),
    b = Math.max(1, Math.round((z1 - z0) / step)),
    k = 1 / (TILE[m.layer] ?? 1),
    U = u ? u[0] : (x1 - x0) * k,
    V = u ? u[1] : (z1 - z0) * k,
    o = m.vn;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) m.v(x0 + ((x1 - x0) * i) / a, y, z1 + ((z0 - z1) * j) / b, 0, 1, 0, (U * i) / a, (V * j) / b);
  for (let j = 0; j < b; j++)
    for (let i = 0; i < a; i++) {
      const p = o + j * (a + 1) + i;
      m.t(p, p + 1, p + a + 2);
      m.t(p, p + a + 2, p + a + 1);
    }
}
/** The same seen from below: a ceiling. */
export function under(m: MB, x0: number, z0: number, x1: number, z1: number, y: number, step = 0.7) {
  const a = Math.max(1, Math.round((x1 - x0) / step)),
    b = Math.max(1, Math.round((z1 - z0) / step)),
    k = 1 / (TILE[m.layer] ?? 1),
    o = m.vn;
  for (let j = 0; j <= b; j++)
    for (let i = 0; i <= a; i++) {
      const x = x0 + ((x1 - x0) * i) / a,
        z = z0 + ((z1 - z0) * j) / b;
      m.v(x, y, z, 0, -1, 0, x * k, z * k);
    }
  for (let j = 0; j < b; j++)
    for (let i = 0; i < a; i++) {
      const p = o + j * (a + 1) + i;
      m.t(p, p + 1, p + a + 2);
      m.t(p, p + a + 2, p + a + 1);
    }
}
/** Pole in pieces of about 70 cm. */
export function pole(m: MB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, r1 = r, seg = 7) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.8));
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n;
    m.rod(
      x0 + (x1 - x0) * a,
      y0 + (y1 - y0) * a,
      z0 + (z1 - z0) * a,
      x0 + (x1 - x0) * b,
      y0 + (y1 - y0) * b,
      z0 + (z1 - z0) * b,
      r + (r1 - r) * a,
      seg,
      r + (r1 - r) * b,
    );
  }
}
/** Rug with its pattern once along the short side and fringes at both ends. */
export function rug(m: MB, layer: number, c: RGB, x: number, y: number, z: number, w: number, d: number, turn = 0, k = 1) {
  m.push().move(x, y, z).ry(turn);
  m.mat(layer, c, k);
  const whole = layer === L.CARPET;
  sheet(m, -w / 2, -d / 2, w / 2, d / 2, 0, whole ? [1, 1] : undefined);
  m.mat(L.CLOTH, [206, 192, 164], k * 0.9);
  for (const s of [-1, 1]) {
    const n = Math.round(d / 0.11);
    for (let i = 0; i < n; i++) {
      const a = -d / 2 + (d * (i + 0.25)) / n,
        b = a + (d / n) * 0.55;
      s > 0
        ? m.quad(w / 2, 0, b, w / 2 + 0.055, -0.002, b - 0.01, w / 2 + 0.055, -0.002, a, w / 2, 0, a)
        : m.quad(-w / 2 - 0.055, -0.002, b, -w / 2, 0, b, -w / 2, 0, a, -w / 2 - 0.055, -0.002, a + 0.01);
    }
  }
  m.pop();
}
export const WINE: RGB[] = [0xc2393f, 0xa92d50, 0xa83c30, 0x8e2f4c, 0x3f7a76, 0x4a6094].map(hex);
/** Mattresses along a wall from a to b, stiff bolsters leaning behind them. */
export function toshak(m: MB, a: number, b: number, c: RGB, r: Rnd) {
  const n = Math.max(1, Math.round((b - a) / 1.85)),
    l = (b - a) / n,
    plain: RGB = [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7];
  for (let i = 0; i < n; i++) {
    const x = a + i * l,
      s = (r() - 0.5) * 0.03;
    m.mat(L.VELVET, c, 0.94 + r() * 0.1);
    pad(m, x + 0.012, 0.012, 0.07 + s, x + l - 0.012, 0.125, 0.8 + s, 0.045, 0.018, 0.05, 0.012);
    m.mat(L.CLOTH, plain);
    m.box(x + 0.05, 0.062, 0.798 + s, x + l - 0.05, 0.07, 0.806 + s, 28);
    const k = Math.max(1, Math.round(l / 0.86)),
      w = l / k;
    for (let j = 0; j < k; j++) {
      const f = (i * k + j) % 4;
      m.push()
        .move(x + (j + 0.5) * w, 0.13, 0.115)
        .rx(-0.2)
        .rz((r() - 0.5) * 0.05)
        .rx(Math.PI / 2);
      /* the bolster lies on its back: local y towards the room */ m.mat(
        f === 2 ? L.KILIM : L.VELVET,
        f === 2 ? [236, 224, 214] : f === 3 ? pick(r, WINE) : c,
        0.92 + r() * 0.12,
      );
      pad(m, -w / 2 + 0.035, -0.07, -0.44, w / 2 - 0.035, 0.07, 0, 0.055, 0.03, 0.05, 0.016);
      m.pop();
    }
  }
}
/** Bedding of the family by day: quilts folded on a painted chest, a cloth drawn over them, pillows on top. */
export function bedding(m: MB, x: number, r: Rnd, cloth: RGB = [214, 196, 168]) {
  m.push().move(x, 0, 0.36);
  m.mat(L.CHEST).face(-0.62, 0.08, 0.62, 0.6, 0.28);
  m.mat(L.PLAIN, [112, 40, 34]).box(-0.62, 0.08, -0.28, 0.62, 0.6, 0.28, 1 | 2 | 4);
  for (const u of [-0.55, 0.55]) m.box(u - 0.05, 0, -0.22, u + 0.05, 0.09, 0.26);
  let y = 0.6;
  const cs: RGB[] = [
    [176, 70, 66],
    [84, 112, 140],
    [206, 184, 128],
    [134, 74, 110],
    [96, 124, 98],
    [186, 112, 76],
  ];
  for (let i = 0; i < 6; i++) {
    const h = 0.1 + r() * 0.05,
      w = 0.58 - r() * 0.05,
      q = (r() - 0.5) * 0.04;
    m.mat(i % 3 === 1 ? L.VELVET : i % 3 === 2 ? L.CLOTH : L.QUILT, cs[(i + ((r() * 3) | 0)) % 6]);
    pad(m, -w + q, y, -0.26, w + q, y + h, 0.25 + r() * 0.03, 0.045, 0.004, 0.05, 0.02);
    y += h * 0.97;
  }
  // printed cloth thrown over the pile: its front hangs down unevenly
  {
    m.mat(L.QUILT, cloth);
    const n = 12,
      k = 1 / 0.9,
      b = m.vn;
    for (let i = 0; i <= n; i++) {
      const u = -0.63 + (1.26 * i) / n,
        f = (noise3(u * 4, 3, 1) - 0.5) * 0.05,
        dr = 0.3 + (noise3(u * 2.2, 1, 8) - 0.5) * 0.12;
      for (const [yy, z, ny, nz, v] of [
        [y + 0.012, -0.28, 1, 0, 0],
        [y + 0.016, 0.2, 0.95, 0.3, 0.48],
        [y - 0.02, 0.3, 0.5, 0.86, 0.58],
        [y - dr, 0.33 + f, 0.05, 1, 0.6 + dr],
      ])
        m.v(u, yy, z, f * 5, ny, nz, u * k, v * k);
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        const p = b + i * 4 + j;
        m.t(p, p + 1, p + 5);
        m.t(p, p + 5, p + 4);
      }
  }
  for (const [a, b, c] of [
    [-0.54, -0.02, [226, 218, 204]],
    [0.03, 0.55, [196, 120, 112]],
  ] as [number, number, RGB][]) {
    m.mat(c[0] > 210 ? L.CLOTH : L.QUILT, c);
    pad(m, a, y + 0.016, -0.21, b, y + 0.15, 0.18, 0.065, 0.03, 0.07, 0.03);
  }
  m.pop();
}
const TIN: RGB = [98, 94, 90];
/** Stove of sheet iron on three legs, its pipe goes up and through the wall behind (at z of back). Turn it with ry. */
export function stove(m: MB, x: number, z: number, h: number, back: number, r: Rnd) {
  m.mat(L.METAL, [150, 146, 138]).box(x - 0.42, 0, z - 0.34, x + 0.42, 0.014, z + 0.46, 31);
  m.mat(L.METAL, TIN).lathe(x, 0.13, z, [0, 0, 0.2, 0, 0.215, 0.015, 0.215, 0.24, 0.222, 0.25, 0.215, 0.26, 0.21, 0.46, 0.22, 0.47, 0.2, 0.485, 0, 0.49], 18);
  for (const a of [0.5, 2.6, 4.7]) m.rod(x + Math.cos(a) * 0.17, 0, z + Math.sin(a) * 0.17, x + Math.cos(a) * 0.18, 0.15, z + Math.sin(a) * 0.18, 0.014, 5);
  // fire door with its latch, half open
  m.mat(L.PLAIN, [16, 13, 12]).box(x - 0.085, 0.2, z + 0.2, x + 0.085, 0.36, z + 0.222, 16);
  const g = m.glow;
  m.mat(L.EMIT, [255, 96, 28]).glow = 44;
  m.box(x - 0.06, 0.205, z + 0.2, x + 0.05, 0.25, z + 0.2235, 16);
  m.glow = g;
  m.mat(L.METAL, [84, 80, 76]);
  m.push()
    .move(x + 0.09, 0.19, z + 0.215)
    .ry(-0.9);
  m.box(-0.19, 0, 0, 0, 0.18, 0.012);
  m.rod(-0.165, 0.09, 0.012, -0.165, 0.09, 0.05, 0.008, 5);
  m.pop();
  // pipe in lengths that slip into each other, an elbow, wire to the ceiling
  const R = 0.055,
    px = x + 0.02,
    pz = z - 0.09,
    top = h - 0.5;
  m.mat(L.METAL, [112, 108, 104]);
  for (let y = 0.6, i = 0; y < top; y += 0.56, i++) {
    const b = Math.min(top, y + 0.58);
    m.lathe(px, y, pz, [R + (i & 1 ? 0.002 : 0), 0, R + (i & 1 ? 0.002 : 0), b - y], 11);
    m.lathe(px, y - 0.012, pz, [R + 0.004, 0, R + 0.008, 0.012, R + 0.004, 0.024], 11);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 8,
      b = ((i + 1) * Math.PI) / 8,
      q = 0.1;
    m.rod(px, top + Math.sin(a) * q, pz - (1 - Math.cos(a)) * q, px, top + Math.sin(b) * q, pz - (1 - Math.cos(b)) * q, R + 0.004, 11);
  }
  pole(m, px, top + 0.1, pz - 0.1, px, top + 0.16, back, R, R, 11);
  m.box(px - 0.14, top + 0.02, back, px + 0.14, top + 0.3, back + 0.012, 31);
  m.mat(L.PLAIN, [60, 56, 52]).rod(px, h - 0.02, (pz + back) / 2, px, top + 0.18, (pz + back) / 2, 0.003, 3);
  kettle(m, x + 0.07, 0.62, z + 0.07, 1.05, 0.6); // wood and a tin of ash beside it
  for (let i = 0; i < 6; i++) {
    const y = 0.04 + ((i / 3) | 0) * 0.075,
      q = i % 3;
    m.mat(L.WOOD, [226, 206, 176], 0.8 + r() * 0.25).rod(
      x + 0.52 + q * 0.09,
      y,
      z - 0.24 + r() * 0.05,
      x + 0.52 + q * 0.09 + (r() - 0.5) * 0.06,
      y + (r() - 0.5) * 0.02,
      z + 0.2 + r() * 0.08,
      0.036,
      6,
      0.032,
      true,
    );
  }
}
export function kettle(m: MB, x: number, y: number, z: number, s = 1, ry = 0) {
  m.swap([[K.KETTLE, x, y, z, ry, s, s, s]], () => {
    m.mat(L.METAL, [104, 98, 92]).lathe(
      x,
      y,
      z,
      [0.07 * s, 0, 0.085 * s, 0.02 * s, 0.085 * s, 0.07 * s, 0.05 * s, 0.13 * s, 0.045 * s, 0.14 * s, 0.01, 0.155 * s, 0.012, 0.17 * s, 0, 0.17 * s],
      12,
    );
    m.rod(x + 0.07 * s, y + 0.05 * s, z, x + 0.13 * s, y + 0.13 * s, z, 0.014 * s, 5, 0.009 * s);
    m.rod(x - 0.05 * s, y + 0.13 * s, z, x, y + 0.24 * s, z, 0.006, 4);
    m.rod(x, y + 0.24 * s, z, x + 0.05 * s, y + 0.13 * s, z, 0.006, 4);
  });
}
export function thermos(m: MB, x: number, y: number, z: number, ry = 0) {
  m.swap([[K.THERMOS, x, y, z, ry, 1.05, 1.05, 1.05]], () => {
    m.mat(L.PLAIN, [150, 60, 60]).lathe(x, y, z, [0.055, 0, 0.06, 0.02, 0.06, 0.22, 0.04, 0.26, 0.042, 0.32, 0, 0.32], 12);
  });
}
export function pot(m: MB, x: number, y: number, z: number, s = 1, ry = 0) {
  m.swap([[K.POT, x, y, z, ry, s, s, s]], () => {
    m.mat(L.METAL, [178, 150, 96]).lathe(
      x,
      y,
      z,
      [0.1 * s, 0, 0.145 * s, 0.06 * s, 0.15 * s, 0.16 * s, 0.12 * s, 0.24 * s, 0.13 * s, 0.26 * s, 0.05 * s, 0.28 * s, 0, 0.29 * s],
      14,
    );
  });
}
export function jug(m: MB, x: number, y: number, z: number, s = 1, ry = 0) {
  m.swap([[K.JUG, x, y, z, ry, s, s, s]], () => {
    m.mat(L.METAL, [150, 152, 150]).lathe(
      x,
      y,
      z,
      [0.1 * s, 0, 0.135 * s, 0.06 * s, 0.13 * s, 0.2 * s, 0.07 * s, 0.3 * s, 0.075 * s, 0.4 * s, 0.05 * s, 0.4 * s],
      12,
    );
  });
}
export function dambura(m: MB, x: number, y: number, z: number, ry = 0, lean = -0.12) {
  m.swap([[K.DAMBURA, x, y, z, ry, 1, 1, 1, lean]], () => {
    m.push().move(x, y, z).ry(ry).rx(lean);
    m.mat(L.PLANKS, [190, 128, 72]).lathe(0, 0, -0.04, [0.02, 0, 0.085, 0.09, 0.095, 0.18, 0.04, 0.34, 0.018, 0.4, 0.016, 1.1, 0, 1.12], 10, 1, 0.6);
    m.pop();
  });
}
/** Glass on a saucer. */
export function glass(m: MB, x: number, y: number, z: number, saucer = true) {
  if (saucer) m.mat(L.PLAIN, [228, 226, 218]).lathe(x, y, z, [0.03, 0, 0.055, 0.01, 0.052, 0.012, 0.025, 0.005, 0, 0.005], 11);
  cup(m, x, y + (saucer ? 0.006 : 0), z);
}
/** Flat bread: a long oval as long as a forearm, with grooves pressed in along it and a thicker rim. */
export function naan(m: MB, x: number, y: number, z: number, ry: number, k = 1, tilt = 0) {
  m.push().move(x, y, z).rx(tilt).ry(ry);
  const U = 10,
    V = 8,
    b = m.vn;
  for (let j = 0; j <= V; j++)
    for (let i = 0; i <= U; i++) {
      const u = (i / U) * 2 - 1,
        v = (j / V) * 2 - 1,
        w = 0.105 * k * Math.sqrt(Math.max(0.02, 1 - Math.abs(v) ** 3)),
        e = Math.max(Math.abs(u), Math.abs(v)),
        groove = i % 2 ? 0 : 1,
        h = e > 0.99 ? 0 : 0.013 + groove * 0.011 + (e > 0.7 ? 0.006 : 0),
        c = e > 0.99 ? 0.82 : groove ? 1 : 0.84;
      m.mat(L.BREAD, [255, 242, 220], c).v(
        u * w,
        h,
        v * 0.215 * k,
        (groove ? 0.12 : -0.12) * Math.sign(u),
        0.98,
        v * 0.15,
        (u * w) / 0.8 + x,
        (v * 0.215 * k) / 0.8 + z,
      );
    }
  for (let j = 0; j < V; j++)
    for (let i = 0; i < U; i++) {
      const a = b + j * (U + 1) + i,
        q = a + U + 1;
      m.t(a, q, q + 1);
      m.t(a, q + 1, a + 1);
    }
  m.pop();
}
const bowl = (m: MB, x: number, y: number, z: number, g: number) => {
  m.mat(L.PLAIN, [232, 230, 222]).lathe(x, y, z, [0.035, 0, 0.045, 0.006, 0.085, 0.04, 0.08, 0.042, 0.04, 0.012, 0, 0.012], 14);
  m.mat(g).heap(x, y + 0.02, z, 0.066, 0.066, 0.034, 9);
};
/** Tea on a cloth on the floor: tray, pot, glasses, bread wrapped in linen, two bowls. */
export function tea(m: MB, x: number, z: number, r: Rnd, y = 0.028, ry = 0) {
  m.push().move(x, y, z).ry(ry);
  m.mat(L.STRIPE, [255, 240, 226]);
  pad(m, -0.86, -0.006, -0.46, 0.86, 0.003, 0.46, 0.004, 0, 0.03);
  m.swap(
    [[K.TEASET, -0.08, 0.004, 0.02, r() * 3, 1, 1, 1]],
    () => {
      m.mat(L.METAL, [206, 206, 200]).lathe(-0.08, 0.004, 0.02, [0.19, 0, 0.23, 0.02, 0.22, 0.02, 0.18, 0.006, 0, 0.005], 18);
      cup(m, -0.2, 0.01, 0.06);
      cup(m, 0, 0.01, 0.12);
    },
    pick(r, [
      [80, 150, 160],
      [196, 150, 70],
      [150, 60, 55],
    ] as RGB[]),
  );
  for (const [a, b] of [
    [-0.6, 0.3],
    [0.32, 0.34],
    [0.14, -0.34],
    [-0.42, -0.32],
  ])
    glass(m, a, 0.004, b);
  m.swap([[K.BREAD, 0.56, 0.004, -0.04, 0.3 + r() * 0.4, 0.86, 0.72, 0.86]], () => {
    for (let i = 0; i < 4; i++) naan(m, 0.56 + (i % 2) * 0.03, 0.004 + i * 0.02, -0.04, 0.4 + i * 0.2);
  });
  bowl(m, -0.58, 0.004, -0.08, L.NUTS);
  bowl(m, -0.36, 0.004, 0.22, L.APRICOT);
  m.pop();
}
/** Deep sill of a window: cloth with a border, kettle, glasses, a plant in an oil tin. y is the sill, d how deep it is. */
export function sill(m: MB, x0: number, x1: number, y: number, d: number, r: Rnd) {
  const w = x1 - x0;
  m.mat(L.CLOTH, [228, 220, 204]).tq(
    x0 + 0.03,
    y + 0.003,
    0.012,
    x1 - 0.03,
    y + 0.003,
    0.012,
    x1 - 0.03,
    y + 0.003,
    -d + 0.03,
    x0 + 0.03,
    y + 0.003,
    -d + 0.03,
  );
  m.mat(L.QUILT, [226, 214, 196]).tq(x0 + 0.05, y - 0.085, 0.016, x1 - 0.05, y - 0.085, 0.016, x1 - 0.05, y + 0.003, 0.012, x0 + 0.05, y + 0.003, 0.012);
  const k = r();
  if (k < 0.7) {
    kettle(m, x0 + w * 0.3, y + 0.004, -d * 0.5, 0.95, 0.5 + r());
    for (let i = 0; i < 3; i++) glass(m, x0 + w * (0.55 + i * 0.13), y + 0.004, -d * (0.35 + (i & 1) * 0.3), false);
  } else {
    thermos(m, x0 + w * 0.7, y + 0.004, -d * 0.5, r() * 3);
    plant(m, x0 + w * 0.3, y, -d * 0.5, r);
  }
}
export function plant(m: MB, x: number, y: number, z: number, r: Rnd) {
  m.mat(
    L.METAL,
    pick(r, [
      [176, 140, 60],
      [150, 60, 48],
      [70, 110, 130],
    ] as RGB[]),
  ).lathe(x, y, z, [0.075, 0, 0.078, 0.16, 0.07, 0.16, 0, 0.15], 10);
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28,
      d = 0.04 + r() * 0.1,
      h = 0.22 + r() * 0.17;
    m.mat(L.LEAVES, [150, 190, 120], 0.8 + r() * 0.2).rod(x, y + 0.15, z, x + Math.cos(a) * d, y + h, z + Math.sin(a) * d * 0.7, 0.007, 3);
    m.heap(x + Math.cos(a) * d, y + h - 0.02, z + Math.sin(a) * d * 0.7, 0.05, 0.045, 0.045, 6);
    if (r() < 0.4) m.mat(L.PLAIN, [190, 56, 48]).heap(x + Math.cos(a) * d, y + h + 0.02, z + Math.sin(a) * d * 0.7, 0.024, 0.024, 0.03, 5);
  }
}
/** Curtains drawn aside on a pole, gathered in folds. */
export function curtains(m: MB, x0: number, x1: number, y0: number, y1: number, c: RGB, layer: number, r: Rnd) {
  m.mat(L.WOOD, [170, 150, 124]);
  m.rod(x0 - 0.24, y1, 0.085, x1 + 0.24, y1, 0.085, 0.013, 7, 0.013, true);
  for (const [a, b] of [
    [x0 - 0.2, x0 + 0.1],
    [x1 - 0.1, x1 + 0.2],
  ])
    folds(m, a, b, y0, y1, 0.085, c, layer, r);
}
/** Gathered cloth between two heights, seen from both sides. */
export function folds(m: MB, a: number, b: number, y0: number, y1: number, z: number, c: RGB, layer: number, r: Rnd) {
  m.mat(layer, c);
  const n = Math.max(8, Math.round((b - a) / 0.028)),
    k = 1 / (TILE[layer] ?? 1),
    s = r() * 9,
    rows = 4;
  for (const side of [1, -1]) {
    const o = m.vn;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        y = y1 + (y0 - y1) * t;
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          ph = u * (b - a) * 46 + s,
          A = 0.022 * (0.6 + t * 0.6),
          x = a + (b - a) * (0.5 + (u - 0.5) * (1 - 0.12 * Math.sin(t * Math.PI))),
          dz = Math.cos(ph) * A;
        m.v(x, y, z + dz + side * 0.003, Math.sin(ph) * 0.75 * side, 0, side * 0.66, u * (b - a) * 2 * k, (y1 - y) * k);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const p = o + j * (n + 1) + i,
          q = p + n + 1;
        side > 0 ? (m.t(p, q, q + 1), m.t(p, q + 1, p + 1)) : (m.t(p, q + 1, q), m.t(p, p + 1, q + 1));
      }
  }
}
/** Clothes and a bag on nails in a board. */
export function pegs(m: MB, x: number, n: number, r: Rnd) {
  m.mat(L.PLANKS, [172, 150, 120]).box(x, 1.66, 0, x + n * 0.27, 1.74, 0.025, 63);
  for (let i = 0; i < n; i++) {
    const u = x + 0.14 + i * 0.27,
      k = r();
    m.mat(L.WOOD, [160, 140, 116]).rod(u, 1.69, 0.02, u, 1.72, 0.11, 0.011, 6, 0.011, true);
    if (k < 0.18) continue;
    const c = pick(r, [
        [92, 84, 70],
        [66, 76, 88],
        [122, 58, 54],
        [188, 180, 162],
        [104, 88, 66],
        [58, 74, 66],
      ] as RGB[]),
      w = 0.12 + r() * 0.04,
      l = k < 0.7 ? 0.85 + r() * 0.25 : 0.5;
    folds(m, u - w, u + w, 1.72 - l, 1.72, 0.085, c, L.CLOTH, r);
    if (k > 0.45 && k < 0.7) {
      m.mat(L.CLOTH, c, 0.9);
      hang(m, u - w - 0.05, u - w + 0.07, () => 1.63, 0.62, r, 0);
    }
  }
}
/** Oil lamp with its glass. */
export function lamp(m: MB, x: number, y: number, z: number) {
  m.mat(L.METAL, [170, 142, 84]).lathe(x, y, z, [0.055, 0, 0.06, 0.012, 0.025, 0.03, 0.055, 0.06, 0.055, 0.1, 0.03, 0.118, 0.03, 0.135], 12);
  m.mat(L.WINPLAST, [235, 235, 228]).lathe(x, y + 0.135, z, [0.024, 0, 0.04, 0.045, 0.034, 0.08, 0.02, 0.17], 10);
}
/** Small radio with its aerial. */
export function radio(m: MB, x: number, y: number, z: number) {
  m.mat(L.PLAIN, [44, 42, 42]).box(x - 0.13, y, z - 0.035, x + 0.13, y + 0.15, z + 0.035, 63);
  m.mat(L.METAL, [150, 148, 142]).box(x - 0.115, y + 0.02, z + 0.035, x + 0.02, y + 0.12, z + 0.038, 16);
  m.mat(L.PLAIN, [206, 196, 160]).box(x + 0.035, y + 0.09, z + 0.035, x + 0.115, y + 0.125, z + 0.038, 16);
  for (const u of [0.05, 0.1])
    (m.push(),
      m.move(x + u, y + 0.045, z + 0.035).rx(Math.PI / 2),
      m.mat(L.METAL, [176, 172, 164]).lathe(0, 0, 0, [0.018, 0, 0.016, 0.014, 0, 0.014], 10),
      m.pop());
  m.mat(L.METAL, [180, 178, 172]).rod(x - 0.11, y + 0.15, z, x + 0.12, y + 0.52, z - 0.05, 0.003, 4);
}
/** Round clock on the wall behind. */
export function clock(m: MB, x: number, y: number) {
  m.push()
    .move(x, y, 0.012)
    .rx(Math.PI / 2);
  m.mat(L.PLAIN, [128, 44, 38]).lathe(0, 0, 0, [0.155, 0, 0.158, 0.02, 0.145, 0.034, 0.135, 0.026], 26);
  m.mat(L.PLAIN, [230, 226, 212]).lathe(0, 0, 0, [0.137, 0.024, 0, 0.0245], 26);
  m.pop();
  m.push().move(x, y, 0.04);
  m.mat(L.PLAIN, [34, 31, 29]);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      l = i % 3 ? 0.012 : 0.024;
    m.push().rz(a);
    m.box(-0.0025, 0.122 - l, 0, 0.0025, 0.122, 0.001, 16);
    m.pop();
  }
  for (const [a, l, w] of [
    [-0.95, 0.065, 0.005],
    [-4.4, 0.1, 0.0035],
  ]) {
    m.push().rz(a);
    m.box(-w, -0.01, 0.002, w, l, 0.003, 16);
    m.pop();
  }
  m.pop();
}
/** Full sack of flour lying on its side: a slumped pillow with sewn ends and a printed face. */
export function bag(m: MB, x: number, y: number, z: number, ry: number, c: RGB, blue = true) {
  m.push().move(x, y, z).ry(ry);
  m.mat(L.SACK, c);
  pad(m, -0.4, 0, -0.25, 0.4, 0.2, 0.25, 0.085, 0.045, 0.1, 0.02);
  for (const s of [-1, 1]) {
    m.mat(L.SACK, c, 0.86).box(s * 0.41 - 0.022, 0.09, -0.17, s * 0.41 + 0.022, 0.102, 0.17, 63);
  }
  if (blue) {
    m.mat(L.PLAIN, [62, 94, 142], 0.9);
    for (const u of [-0.17, 0.17]) m.box(u - 0.012, 0.06, 0.247, u + 0.012, 0.15, 0.2535, 63);
    m.mat(L.PLAIN, [150, 54, 46], 0.9).box(-0.1, 0.075, 0.247, 0.1, 0.135, 0.2535, 63);
  }
  m.pop();
}
