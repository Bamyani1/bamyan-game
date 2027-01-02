/** The goods of a roofed market, piece by piece: what stands in the cubbies, lies in the glass cases and hangs on the walls, by trade. */
import { hex, L, pick, type MB, type RGB, type Rnd } from '../mb';
import { G } from '../rooms/atlas';
import { pic, thermos } from '../rooms/kit';
const set = (...a: number[]) => a.map(hex);
export const THREAD = set(0xd2ae58, 0xb04a42, 0x4a6ea0, 0xe8e2d2, 0x4f7d5e, 0xa2507a, 0xd9a850, 0x6e4f80, 0x34302f, 0xd9d3c6, 0xc9b48a);
const SOFT = set(0xc98f9c, 0x7fa3b0, 0xe6dcc4, 0x9a3f4c, 0x3f5676, 0x8aa07a, 0xd8b98a, 0x5b4a68, 0xb9b4aa, 0x2f3a3c),
  GOLD = set(0xe0b84e, 0xd8ac44, 0xeccb6c, 0xd9d9d6),
  VELVET = set(0x26263f, 0x5a1c2a, 0x1f3b36, 0xe9e2d4, 0x2a2426),
  STONE = set(0xb0202c, 0x1f8a5c, 0x2352a8, 0xe8f0f4, 0x3aa6a0),
  BEAD = set(0xb5762e, 0x7d2b24, 0x2f7f7a, 0x24252a, 0xd8cdb4, 0x3a5fa8, 0x4f8a4a, 0xe0b84e),
  CREAM = set(0xe79ab0, 0xf0e6da, 0xb8405e, 0x86a8c8, 0xd8b04e, 0x5f8f74, 0x8a5a9a, 0x2c2c34),
  STEEL: RGB = [198, 200, 202],
  BRASS: RGB = [196, 160, 78],
  WHITE: RGB = [232, 229, 220],
  CARTON: RGB = [184, 150, 108];
const flat = (m: MB, layer: number, c: RGB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k = 1) => m.mat(layer, c, k).ubox(x0, y0, z0, x1, y1, z1, 1 | 2 | 4 | 16);
/** Something round that shows its flat side: pr is laid along the way to the buyer. */
const facing = (m: MB, layer: number, c: RGB, x: number, y: number, z: number, pr: number[], seg = 8) => {
  m.push()
    .move(x, y, z)
    .rx(Math.PI / 2);
  m.mat(layer, c).lathe(0, 0, 0, pr, seg);
  m.pop();
};
const reel = (m: MB, x: number, y: number, z: number, R: number, h: number, c: RGB) => {
  facing(m, L.CLOTH, c, x, y + R, z, [R, 0, R, h, R * 0.42, h - 0.006], 7);
  facing(m, L.PLAIN, WHITE, x, y + R, z, [R * 0.44, h - 0.004, 0, h - 0.012], 6);
};
const tape = (m: MB, x: number, y: number, z: number, R: number, h: number, c: RGB, top: boolean) => m.mat(L.CLOTH, c).lathe(x, y, z, top ? [R, 0, R, h, R * 0.35, h, 0, h - 0.01] : [R, 0, R, h], 7);
function bust(m: MB, x: number, y: number, z: number, s: number, r: Rnd) {
  m.mat(L.PLAIN, pick(r, VELVET)).lathe(x, y, z, [0.085 * s, 0, 0.1 * s, 0.07 * s, 0.075 * s, 0.15 * s, 0.032 * s, 0.185 * s, 0.03 * s, 0.24 * s, 0, 0.245 * s], 7, 1, 0.55);
  const g = pick(r, GOLD),
    st = pick(r, STONE),
    n = 6,
    lo = (0.05 + r() * 0.03) * s;
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n - 0.5,
        w = (0.064 - row * 0.02) * s,
        X = x + a * 2 * w,
        Y = y + 0.17 * s - (1 - 4 * a * a) * (lo - row * 0.028 * s),
        q = 0.011 * s;
      m.mat(row ? L.PLAIN : L.METAL, row ? st : g).ubox(X - q, Y - q * (i === 2 || i === 3 ? 2 : 1), z + 0.03 * s, X + q, Y + q, z + 0.062 * s, 4 | 16);
    }
}
function bangles(m: MB, x0: number, x1: number, y: number, z: number, r: Rnd) {
  m.mat(L.PLAIN, pick(r, VELVET)).rod(x0, y, z, x1, y, z, 0.022, 5);
  for (let x = x0 + 0.03; x < x1 - 0.05; ) {
    const l = 0.03 + r() * 0.03,
      R = 0.032 + r() * 0.006;
    m.push()
      .move(x + l, y - 0.012, z)
      .rz(Math.PI / 2);
    m.mat(L.METAL, r() < 0.75 ? pick(r, GOLD) : pick(r, STONE)).lathe(0, 0, 0, [R, 0, R, l * 0.46, R * 0.88, l * 0.5, R, l * 0.54, R, l], 7);
    m.pop();
    x += l + 0.03;
  }
}
function rings(m: MB, x0: number, x1: number, y: number, z0: number, z1: number, r: Rnd) {
  const g = pick(r, GOLD);
  flat(m, L.PLAIN, pick(r, VELVET), x0, y, z0, x1, y + 0.022, z1);
  const nx = Math.max(2, Math.round((x1 - x0) / 0.05)),
    nz = Math.max(2, Math.round((z1 - z0) / 0.06));
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      if (r() < 0.12) continue;
      const x = x0 + ((i + 0.5) * (x1 - x0)) / nx,
        z = z0 + ((k + 0.5) * (z1 - z0)) / nz,
        st = r() < 0.4;
      m.mat(st ? L.PLAIN : L.METAL, st ? pick(r, STONE) : g).ubox(x - 0.01, y + 0.02, z - 0.007, x + 0.01, y + 0.038, z + 0.007, 4 | 16);
    }
}
/** An open case with a set on velvet, the lid leaning back. */
function setBox(m: MB, x: number, y: number, z: number, w: number, r: Rnd) {
  const c = pick(r, VELVET),
    g = pick(r, GOLD);
  flat(m, L.PLAIN, c, x - w / 2, y, z - 0.07, x + w / 2, y + 0.03, z + 0.07);
  m.push()
    .move(x, y + 0.03, z - 0.07)
    .rx(-0.25);
  flat(m, L.PLAIN, c, -w / 2, 0, -0.012, w / 2, w * 0.85, 0);
  for (let i = 0; i < 5; i++) {
    const a = i / 4 - 0.5;
    flat(m, L.METAL, g, a * w * 0.7 - 0.009, w * (0.25 + 1.4 * a * a) - 0.012, 0, a * w * 0.7 + 0.009, w * (0.25 + 1.4 * a * a) + 0.012, 0.008);
  }
  m.pop();
  for (const q of [-0.25, 0.25]) flat(m, L.METAL, g, x + q * w - 0.012, y + 0.03, z, x + q * w + 0.012, y + 0.042, z + 0.024);
}
const hats = (m: MB, x: number, y: number, z: number, n: number, c: RGB, kind: number) => {
  const pr: number[] = [];
  /* nested one in the other, only the rims stand out; the round felt cap has a rolled rim */ for (let i = 0; i < n; i++) pr.push(0.093, i * 0.042, 0.106, i * 0.042 + 0.03);
  const t = n * 0.042;
  if (kind) pr.push(0.118, t - 0.03, 0.12, t, 0.09, t + 0.012, 0.085, t + 0.02, 0, t + 0.028);
  else pr.push(0.098, t + 0.03, 0.07, t + 0.055, 0, t + 0.062);
  m.mat(kind ? L.PLAIN : L.VELVET, c, kind ? 0.8 : 1.1).lathe(x, y, z, pr, 8);
};
const skein = (m: MB, x: number, y: number, z: number, l: number, c: RGB) => {
  facing(m, L.CLOTH, c, x, y + 0.048, z - l / 2, [0.04, 0, 0.05, l * 0.7, 0.04, l - 0.02, 0, l], 6);
};
const bottle = (m: MB, x: number, y: number, z: number, h: number, c: RGB, cap: RGB) => {
  const R = h * 0.2;
  m.mat(L.PLAIN, c).lathe(x, y, z, [R, 0, R, h * 0.62, R * 0.4, h * 0.8], 6);
  m.mat(L.PLAIN, cap).lathe(x, y + h * 0.78, z, [R * 0.5, 0, R * 0.45, h * 0.22, 0, h * 0.22], 4);
};
const jar = (m: MB, x: number, y: number, z: number, R: number, h: number, c: RGB, lid: RGB) => {
  m.mat(L.PLAIN, c).lathe(x, y, z, [R, 0, R, h * 0.75], 6);
  m.mat(L.PLAIN, lid).lathe(x, y + h * 0.74, z, [R * 1.05, 0, R * 1.05, h * 0.24, 0, h * 0.26], 6);
};
/** A printed box: a coloured lid and a stripe, no writing. */
const packet = (m: MB, x: number, y: number, z: number, w: number, h: number, d: number, c: RGB, b: RGB) => {
  flat(m, L.PLAIN, c, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
  m.mat(L.PLAIN, b).face(x - w * 0.36, y + h * 0.3, x + w * 0.36, y + h * 0.72, z + d / 2 + 0.002);
};
export const lock = (m: MB, x: number, y: number, z: number, s: number, c: RGB) => {
  flat(m, L.METAL, c, x - 0.028 * s, y, z - 0.012, x + 0.028 * s, y + 0.045 * s, z + 0.012);
  m.mat(L.METAL, STEEL).face(x - 0.022 * s, y + 0.045 * s, x + 0.022 * s, y + 0.082 * s, z);
  m.mat(L.PLAIN, [60, 50, 42]).face(x - 0.012 * s, y + 0.045 * s, x + 0.012 * s, y + 0.072 * s, z + 0.002);
};
const coil = (m: MB, x: number, y: number, z: number, R: number, c: RGB) => facing(m, L.SACK, c, x, y, z, [R, 0, R * 1.02, 0.035, R * 0.8, 0.055, R * 0.6, 0.02], 9);
const hammer = (m: MB, x: number, y: number, z: number) => {
  m.mat(L.WOOD, [180, 140, 90]).rod(x, y, z, x, y + 0.26, z, 0.012, 4);
  flat(m, L.METAL, [92, 94, 98], x - 0.055, y + 0.25, z - 0.014, x + 0.05, y + 0.285, z + 0.016);
};
const saw = (m: MB, x: number, y: number, z: number) => {
  m.mat(L.WOOD, [186, 120, 66]).ubox(x - 0.045, y + 0.32, z, x + 0.045, y + 0.43, z + 0.02);
  m.mat(L.METAL, STEEL).tq(x - 0.018, y, z + 0.008, x + 0.018, y, z + 0.008, x + 0.05, y + 0.33, z + 0.008, x - 0.045, y + 0.33, z + 0.008);
};
/** A string of beads from y down over l, with a tassel. */
export const beads = (m: MB, x: number, y: number, z: number, l: number, c: RGB, r: Rnd) => {
  const R = 0.011 + r() * 0.005,
    n = Math.min(10, Math.round(l / (R * 2.4))),
    pr: number[] = [];
  for (let i = 0; i <= n; i++) pr.push(R * 0.3, (i * l) / n, ...(i < n ? [R, ((i + 0.5) * l) / n] : []));
  m.mat(L.PLAIN, c).lathe(x, y - l, z, pr, 3);
  m.lathe(x, y - l - 0.06, z, [0.012, 0, 0.004, 0.06], 3);
};
const bowls = (m: MB, x: number, y: number, z: number, R: number, n: number, c: RGB) => {
  const pr = [R * 0.45, 0];
  for (let i = 0; i < n; i++) pr.push(R, 0.045 + i * 0.02, R * 0.93, 0.05 + i * 0.02);
  m.mat(L.PLAIN, c).lathe(x, y, z, [...pr, R * 0.4, 0.02 + n * 0.02, 0, 0.018 + n * 0.02], 8);
};
const plate = (m: MB, x: number, y: number, z: number, R: number, c: RGB, b: RGB) => {
  m.push()
    .move(x, y + R, z)
    .rx(Math.PI / 2 - 0.2);
  m.mat(L.PLAIN, c).lathe(0, 0, 0, [R, 0.012, R * 0.72, 0.002], 9);
  m.mat(L.PLAIN, b).lathe(0, 0, 0, [R * 0.72, 0.002, 0, 0.004], 9);
  m.pop();
};
const kettle = (m: MB, x: number, y: number, z: number, R: number, c: RGB) => {
  m.mat(L.METAL, c).lathe(x, y, z, [R * 0.8, 0, R, R * 0.5, R * 0.8, R * 1.2, R * 0.4, R * 1.45, 0, R * 1.6], 9);
  m.rod(x + R * 0.8, y + R * 0.6, z, x + R * 1.5, y + R * 1.3, z, R * 0.14, 4, R * 0.09);
  for (const s of [-1, 1]) m.rod(x + s * R * 0.6, y + R * 1.2, z, x, y + R * 2, z, 0.006, 3);
};
const potOf = (m: MB, x: number, y: number, z: number, R: number, c: RGB) => {
  m.mat(L.METAL, c).lathe(x, y, z, [R * 0.92, 0, R, R * 0.2, R, R * 1.05, R * 1.06, R * 1.08, R * 0.5, R * 1.25, R * 0.12, R * 1.3, R * 0.12, R * 1.45, 0, R * 1.46], 10);
  for (const s of [-1, 1]) flat(m, L.PLAIN, [40, 38, 38], x + s * R * 1.1 - 0.02, y + R * 0.8, z - 0.025, x + s * R * 1.1 + 0.02, y + R * 0.86, z + 0.025);
};
const fold = (m: MB, x0: number, x1: number, y: number, z0: number, z1: number, n: number, h: number, c: (i: number) => RGB, layer: number, r: Rnd) => {
  for (let i = 0; i < n; i++) flat(m, layer, c(i), x0 + r() * 0.012, y + i * h, z0, x1 - r() * 0.012, y + (i + 0.9) * h, z1 - r() * 0.03);
};
/** Pairs of socks in a paper band. */
const socks = (m: MB, x: number, y: number, z0: number, z1: number, n: number, c: RGB) => {
  for (let i = 0; i < n; i++) {
    m.mat(L.CLOTH, c, 0.86 + 0.14 * (i & 1)).ubox(x - 0.05, y + i * 0.04, z0, x + 0.05, y + i * 0.04 + 0.034, z1, 1 | 2 | 16 | (i === n - 1 ? 4 : 0));
    m.mat(L.PLAIN, WHITE).face(x - 0.05, y + i * 0.04 + 0.006, x + 0.012, y + i * 0.04 + 0.028, z1 + 0.002);
  }
};
const along = (w: number, d: number, f: (x: number, i: number) => void) => {
  const n = Math.max(1, Math.floor((w - 0.02) / d));
  for (let i = 0; i < n; i++) f((w * (i + 0.5)) / n, i);
};
/** One cubby full of goods. Its corner at the back, on the board, is the origin; w wide, h high, d deep. */
type Cell = (m: MB, r: Rnd, w: number, h: number, d: number) => void;
export const CELLS: Record<string, Cell[]> = {
  trims: [
    (m, r, w, h, d) => along(w, 0.17, (x) => reel(m, x, 0, d - 0.12 - r() * 0.03, Math.min(0.078, h * 0.4), 0.06 + r() * 0.03, pick(r, THREAD))),
    (m, r, w, h, d) =>
      along(w, 0.15, (x) => {
        const n = Math.min(5, Math.floor(h / 0.06)) - ((r() * 2) | 0);
        for (let i = 0; i < n; i++) tape(m, x, i * 0.052, d - 0.1, 0.066, 0.046, r() < 0.5 ? pick(r, GOLD) : pick(r, THREAD), i === n - 1);
      }),
    (m, r, w, h, d) => {
      const n = 3;
      /* boxes of buttons, one button sewn on the front of each */ for (let k = 0; k < 2; k++)
        along(w, w / n - 0.01, (x) => {
          flat(m, L.PLAIN, k ? WHITE : [206, 190, 160], x - w / n / 2 + 0.006, k * h * 0.44, 0, x + w / n / 2 - 0.006, k * h * 0.44 + h * 0.41, d - 0.05);
          facing(m, L.PLAIN, pick(r, BEAD), x, k * h * 0.44 + h * 0.2, d - 0.05, [0.026, 0, 0.022, 0.01, 0, 0.007], 6);
        });
    },
    (m, r, w, h, d) => along(w, 0.075, (x) => {
      const c = r() < 0.5 ? pick(r, GOLD) : pick(r, THREAD);
      m.mat(L.CLOTH, c).lathe(x, h * 0.2, d - 0.08, [0.03, 0, 0.018, h * 0.4, 0.004, h * 0.48, 0.003, h * 0.78], 4);
    }),
  ],
  jewel: [
    (m, r, w, h, d) => along(w, 0.24, (x) => bust(m, x, 0, d - 0.11, Math.min(1.25, h / 0.27), r)),
    (m, r, w, h, d) => bangles(m, 0.04, w - 0.04, h * 0.4, d - 0.1, r),
    (m, r, w, h, d) => {
      m.push()
        .move(0, 0.03, d - 0.07)
        .rx(0.75);
      for (let i = 0; i < 2; i++) rings(m, 0.03 + (i * w) / 2, w / 2 - 0.02 + (i * w) / 2, 0, -Math.min(0.24, h * 0.7), 0, r);
      m.pop();
    },
    (m, r, w, _h, d) => along(w, 0.22, (x) => setBox(m, x, 0, d - 0.11, 0.19, r)),
  ],
  cloth: [
    (m, r, w, h, d) => {
      const R = Math.min(0.062, w / 8);
      for (let k = 0; k < Math.min(3, Math.floor(h / (R * 1.8))); k++)
        for (let x = R + 0.01 + (k & 1) * R; x < w - R; x += R * 2) {
          const c = pick(r, r() < 0.5 ? THREAD : SOFT),
            q = d - r() * 0.05;
          facing(m, L.CLOTH, c, x, R + k * R * 1.75, 0, [R, q - 0.08, R, q, 0, q + 0.004], 7);
        }
    },
    (m, r, w, h, d) =>
      along(w, 0.24, (x, i) => {
        const P = r() < 0.5 ? THREAD : SOFT,
          l = pick(r, [L.CLOTH, L.CLOTH, L.VELVET, L.STRIPE]);
        fold(m, x - 0.115, x + 0.115, 0, 0.02, d - 0.03 + (i & 1) * 0.02, Math.max(3, ((h - 0.05) / 0.045 - r() * 2) | 0), 0.045, () => pick(r, P), l, r);
      }),
    (m, r, w, h, d) => along(w, 0.075, (x) => {
      const t = h * (0.8 + r() * 0.17);
      flat(m, r() < 0.3 ? L.STRIPE : L.CLOTH, pick(r, r() < 0.5 ? THREAD : SOFT), x - 0.033, 0, 0.02, x + 0.033, t, d - 0.02 - r() * 0.04);
    }),
  ],
  hats: [
    (m, r, w, h, d) => along(w, 0.24, (x) => hats(m, x, 0, d - 0.13, Math.max(1, Math.floor((h - 0.09) / 0.042 - r() * 2)), pick(r, SOFT), 0)),
    (m, r, w, h, d) => along(w, 0.25, (x) => hats(m, x, 0, d - 0.13, Math.max(1, Math.floor((h - 0.06) / 0.042 - r() * 3)), pick(r, set(0x8d7352, 0xb7a68a, 0x5a4a3c, 0x3a3634, 0xd8cfbd)), 1)),
    (m, r, w, h, d) => along(w, 0.27, (x) => fold(m, x - 0.125, x + 0.125, 0, 0.02, d - 0.03, Math.max(2, ((h - 0.06) / 0.06 - r()) | 0), 0.06, () => pick(r, set(0x2c2c30, 0x4d4338, 0x5e6266, 0x39455a, 0x7a6a50)), L.CLOTH, r)),
  ],
  yarn: [
    (m, r, w, h, d) => {
      const n = Math.min(3, Math.floor(h / 0.095)),
        c = pick(r, r() < 0.5 ? THREAD : SOFT);
      for (let k = 0; k < n; k++) along(w - 0.05, 0.105, (x) => skein(m, x + 0.025 * (k & 1), k * 0.088, d / 2, d - 0.03, c));
    },
    (m, r, w, h, d) => along(w, 0.13, (x) => {
      for (let k = 0; k < (h > 0.3 ? 2 : 1); k++) m.mat(L.CLOTH, pick(r, r() < 0.5 ? THREAD : SOFT)).lathe(x, k * 0.105, d - 0.09 - k * 0.03, [0.03, 0, 0.062, 0.05, 0.045, 0.1, 0, 0.12], 6);
    }),
    (m, r, w, h, d) => {
      const c = pick(r, SOFT);
      m.mat(L.CLOTH, c).lathe(w / 2, 0, d / 2, [0.82, 0, 1, h * 0.2, 0.95, h * 0.55, 0.3, h * 0.78, 0.14, h * 0.82, 0.24, h * 0.94], 8, w * 0.44, d * 0.46);
    },
  ],
  cosmetics: [
    (m, r, w, h, d) => {
      const c = pick(r, CREAM),
        cap = r() < 0.5 ? pick(r, GOLD) : WHITE,
        t = h * (0.55 + r() * 0.3);
      along(w, t * 0.44, (x) => bottle(m, x, 0, d - 0.06, t, c, cap));
    },
    (m, r, w, _h, d) => {
      const c = pick(r, CREAM),
        lid = r() < 0.5 ? pick(r, GOLD) : pick(r, CREAM);
      for (let k = 0; k < 2; k++) along(w, 0.09, (x) => jar(m, x, k * 0.062, d - 0.06 - k * 0.01, 0.036, 0.06, c, lid));
    },
    (m, r, w, h, d) => {
      const c = pick(r, CREAM),
        b = pick(r, CREAM),
        t = h * (0.36 + r() * 0.1);
      for (let k = 0; k < 2; k++) along(w, 0.1, (x) => r() < 0.94 && packet(m, x, k * t, d - 0.08, 0.086, t - 0.004, 0.07, c, b));
    },
    (m, r, w, h, d) => {
      const c = pick(r, CREAM);
      along(w, 0.07, (x) => m.mat(L.PLAIN, x < w / 2 ? c : WHITE).lathe(x, 0, d - 0.05, [0.02, 0, 0.03, h * 0.55], 6, 1, 0.45));
    },
  ],
  tools: [
    (m, r, w, h, d) => {
      for (let k = 0; k < 2; k++) along(w, 0.085, (x) => lock(m, x, k * h * 0.46 + 0.02, d - 0.05 - k * 0.04, 0.8 + r() * 0.5, r() < 0.6 ? BRASS : [70, 74, 80]));
      flat(m, L.PLAIN, [150, 40, 36], 0, h * 0.44, 0, w, h * 0.46, d - 0.05);
    },
    (m, r, w, h, d) => {
      for (let k = 0; k < 2; k++) along(w, 0.15, (x) => packet(m, x, k * h * 0.42, d - 0.12, 0.14, h * 0.4, 0.2, k ? CARTON : pick(r, set(0xb8322c, 0x2c4f8c, 0xd8a83a)), WHITE));
    },
    (m, r, w, h, d) => along(w, 0.24, (x) => coil(m, x, h * 0.45, d - 0.12, Math.min(0.11, h * 0.36), pick(r, set(0xd8b04a, 0x3d7a4c, 0xc8bfae, 0xb03a34)))),
    (m, r, w, h, d) => along(w, 0.2, (x) => {
      const R = 0.07;
      m.mat(L.METAL, [150, 152, 150]).lathe(x, 0, d - 0.1, [R, 0, R, h * 0.42, 0, h * 0.3], 8);
      for (let i = 0; i < 4; i++) m.mat(L.PLAIN, pick(r, set(0xc8322c, 0xe0b030, 0x2c5a9c, 0x2a2a2c))).rod(x + (r() - 0.5) * 0.07, h * 0.3, d - 0.1 + (r() - 0.5) * 0.07, x + (r() - 0.5) * 0.13, h * (0.75 + r() * 0.15), d - 0.1 + (r() - 0.5) * 0.08, 0.011, 4);
    }),
  ],
  socks: [
    (m, r, w, h, d) => {
      const P = r() < 0.5 ? THREAD : SOFT;
      along(w, 0.112, (x) => socks(m, x, 0, 0.02, d - 0.02 - r() * 0.03, Math.max(3, ((h - 0.05) / 0.04 - r() * 3) | 0), pick(r, P)));
    },
    (m, r, w, h, d) => along(w, 0.25, (x) => fold(m, x - 0.12, x + 0.12, 0, 0.02, d - 0.03, Math.max(3, ((h - 0.05) / 0.035 - r() * 3) | 0), 0.035, () => (r() < 0.75 ? WHITE : pick(r, SOFT)), L.CLOTH, r)),
    (m, r, w, h, d) => {
      /* a sack of a dozen, tied up */ for (let k = 0; k < 2; k++)
        along(w, 0.21, (x) => {
          const c = pick(r, SOFT);
          flat(m, L.CLOTH, c, x - 0.095, k * h * 0.44, 0.03, x + 0.095, k * h * 0.44 + h * 0.41, d - 0.04);
          flat(m, L.PLAIN, WHITE, x - 0.1, k * h * 0.44 + h * 0.15, 0.03, x + 0.1, k * h * 0.44 + h * 0.23, d - 0.034);
        });
    },
  ],
  beads: [
    (m, r, w, h, d) => along(w, 0.13, (x) => jar(m, x, 0, d - 0.08, 0.052, Math.min(0.2, h * 0.62), pick(r, BEAD), r() < 0.5 ? STEEL : [170, 44, 40])),
    (m, r, w, h, d) => {
      m.mat(L.METAL, STEEL).rod(0.01, h * 0.94, d - 0.06, w - 0.01, h * 0.94, d - 0.06, 0.006, 4);
      along(w, 0.09, (x) => beads(m, x, h * 0.93, d - 0.06, h * (0.5 + r() * 0.2), pick(r, BEAD), r));
    },
    (m, r, w, h, d) => {
      const o = ((r() * 4) | 0) / 4,
        n = Math.max(3, Math.round(w / 0.1)),
        u = ((r() * (10 - n)) | 0) / 10;
      m.push()
        .move(0, 0, d - 0.1)
        .rx(-0.12);
      pic(m, G.SMALL, 0.01, 0, w - 0.01, h * 0.8, 0, u, o, u + n / 10, o + 0.25);
      m.pop();
    },
    (m, r, w, h, d) => along(w, 0.16, (x) => {
      const c = pick(r, BEAD);
      m.mat(L.PLAIN, WHITE).lathe(x, 0, d - 0.1, [0.05, 0, 0.075, 0.05, 0.068, 0.05], 8);
      m.mat(L.NUTS, c).lathe(x, 0.04, d - 0.1, [0.068, 0, 0.045, h * 0.1, 0, h * 0.14], 8);
    }),
  ],
  house: [
    (m, r, w, _h, d) => {
      const c = pick(r, set(0xb8322c, 0x2c5a8c, 0xd9d2c0, 0x3f7a5a));
      along(w, 0.16, (x) => thermos(m, x, 0, d - 0.09, c));
    },
    (m, r, w, h, d) => along(w, 0.21, (x) => bowls(m, x, 0, d - 0.12, 0.092, 2 + ((r() * 4) | 0), pick(r, [WHITE, WHITE, [120, 160, 170], [206, 150, 60]] as RGB[]))),
    (m, r, w, h, d) => {
      const c = pick(r, [WHITE, [226, 214, 190]] as RGB[]),
        b = pick(r, set(0x2c5a8c, 0xa83a34, 0x4f8a5a, 0xd8b04a));
      along(w, 0.19, (x) => plate(m, x, 0, d - 0.09, Math.min(0.115, h * 0.44), c, b));
    },
    (m, r, w, h, d) => along(w, 0.25, (x) => potOf(m, x, 0, d - 0.13, Math.min(0.1, h * 0.55), r() < 0.7 ? STEEL : pick(r, set(0x9a3430, 0x2f4d70, 0x3a3a3c)))),
    (m, r, w, h, d) => along(w, 0.23, (x) => kettle(m, x - 0.02, 0, d - 0.12, Math.min(0.082, h * 0.4), r() < 0.6 ? STEEL : pick(r, set(0x2f8a9a, 0xc99a3a, 0xa83a34)))),
    (m, _r, w, h, d) => {
      for (const z of [d - 0.14, d - 0.06]) along(w, 0.082, (x) => m.mat(L.PLAIN, [190, 212, 214]).lathe(x, 0, z, [0.026, 0, 0.034, h * 0.3, 0, h * 0.06], 5));
    },
  ],
};
/** The plainer ones, for the side walls, which one sees at a slant. */
const PLAINER: Record<string, number[]> = { trims: [0, 0, 3], jewel: [0, 3], cloth: [1, 2], hats: [2, 2, 1], yarn: [2, 1], cosmetics: [2, 3], tools: [1, 2], socks: [1, 2], beads: [2, 3, 0], house: [2, 4, 0] };
/** Cubbies from floor to ceiling against a wall that faces +z, full of the goods of a trade. Below `low` a counter hides them: cartons will do. */
export function cubbies(m: MB, kind: string, x0: number, x1: number, y0: number, y1: number, z: number, d: number, r: Rnd, wood: RGB, side = false) {
  const set_ = side ? PLAINER[kind].map((q) => CELLS[kind][q]) : CELLS[kind],
    rows = Math.round((y1 - y0) / 0.4),
    cols = Math.max(1, Math.round((x1 - x0) / (0.46 + r() * 0.12))),
    h = (y1 - y0) / rows,
    w = (x1 - x0) / cols,
    g = m.glow,
    /* half the stock is the thing the stall is known for */ main = (r() * set_.length) | 0,
    dark = (y: number) => 0.72 + 0.28 * Math.min(1, y / 1.7);
  m.glow = Math.max(150, g - 26);
  m.mat(L.PLANKS, wood, 0.5).face(x0, y0, x1, y1, z + 0.004);
  m.glow = g;
  for (let i = 0; i < rows; i++)
    for (let c = 0; c < cols; c++) {
      const y = y0 + i * h,
        x = x0 + c * w;
      m.push().move(x + 0.02, y + 0.014, z + 0.008);
      if (y < 0.75) {
        const n = side ? 1 : 1 + ((r() * 2) | 0);
        for (let q = 0; q < n; q++) flat(m, L.PLAIN, r() < 0.7 ? CARTON : [206, 200, 186], (q * (w - 0.04)) / n + 0.01, 0, 0.02, ((q + 1) * (w - 0.04)) / n - 0.01, h * (0.55 + r() * 0.35), d - 0.03, dark(y) * 0.86);
      } else if (r() < 0.96) (r() < 0.42 ? set_[main] : pick(r, set_))(m, r, w - 0.04, h - 0.03, d - 0.02);
      m.pop();
    }
  for (let i = 0; i <= rows; i++) {
    const y = y0 + i * h;
    m.mat(L.PLANKS, wood, dark(y));
    m.box(x0, y - 0.01, z, x1, y + 0.012, z + d, 4 | 8 | 16);
  }
  m.mat(L.PLANKS, wood, 0.92);
  for (let c = 0; c <= cols; c++) m.box(x0 + c * w - 0.012 + (c ? 0 : 0.012), y0 - 0.05, z, x0 + c * w + 0.012 - (c === cols ? 0.012 : 0), y1 + 0.01, z + d + 0.004, 1 | 2 | 16);
}
/** The same along a side wall at x, from z0 at the back to z1. dir 1 faces +x. */
export function cubbiesSide(m: MB, kind: string, x: number, z0: number, z1: number, y0: number, y1: number, dir: number, d: number, r: Rnd, wood: RGB) {
  m.push();
  if (dir > 0) m.move(x, 0, z1).ry(1.5708);
  else m.move(x, 0, z0).ry(-1.5708);
  cubbies(m, kind, 0, z1 - z0, y0, y1, 0.004, d, r, wood, true);
  m.pop();
}
/** Goods on nails and strings on a wall that faces +z, from y down. */
export function onHooks(m: MB, kind: string, x0: number, x1: number, y: number, z: number, r: Rnd) {
  const w = x1 - x0;
  m.mat(L.METAL, [120, 120, 118]).rod(x0, y, z + 0.05, x1, y, z + 0.05, 0.007, 4);
  m.push().move(x0, 0, z);
  switch (kind) {
    case 'beads':
    case 'jewel':
      along(w, 0.08, (x) => beads(m, x, y, 0.05, 0.2 + r() * 0.14, pick(r, kind === 'jewel' ? GOLD : BEAD), r));
      break;
    case 'tools':
      along(w, 0.13, (x) => (r() < 0.4 ? saw(m, x, y - 0.46, 0.03) : r() < 0.6 ? hammer(m, x, y - 0.3, 0.05) : coil(m, x, y - 0.12, 0.01, 0.075, pick(r, THREAD))));
      break;
    case 'house':
      along(w, 0.2, (x) => {
        const R = 0.085,
          c = pick(r, set(0xb8322c, 0x2c5a8c, 0x3f7a5a, 0xc6c8ca));
        facing(m, L.METAL, c, x, y - 0.12, 0.01, [R, 0, R, 0.045, R * 0.9, 0.045, R * 0.88, 0.01, 0, 0.01], 9);
        m.mat(L.PLAIN, [40, 38, 38]).rod(x, y - 0.2, 0.04, x, y - 0.36, 0.05, 0.012, 4);
      });
      break;
    case 'socks':
      along(w, 0.11, (x) => {
        const c = pick(r, r() < 0.4 ? THREAD : SOFT);
        for (let i = 0; i < 2; i++) {
          const q = y - 0.03 - i * 0.3;
          flat(m, L.CLOTH, c, x - 0.035, q - 0.24, 0.035, x + 0.02, q, 0.06, 0.9 + 0.1 * i);
          flat(m, L.CLOTH, c, x - 0.035, q - 0.27, 0.034, x + 0.05, q - 0.21, 0.062);
          m.mat(L.PLAIN, WHITE).face(x - 0.034, q - 0.1, x + 0.019, q - 0.05, 0.063);
        }
      });
      break;
    case 'hats':
      along(w, 0.22, (x) => {
        for (let i = 0; i < 3; i++) facing(m, L.VELVET, pick(r, SOFT), x, y - 0.12 - i * 0.22, 0, [0.1, 0, 0.1, 0.06, 0.07, 0.09, 0, 0.096], 9);
      });
      break;
    case 'cosmetics':
      along(w, 0.15, (x) => {
        const c = pick(r, CREAM);
        for (let i = 0; i < 4; i++) {
          m.mat(L.PLAIN, WHITE).face(x - 0.06, y - 0.17 - i * 0.18, x + 0.06, y - 0.02 - i * 0.18, 0.04);
          flat(m, L.PLAIN, c, x - 0.035, y - 0.14 - i * 0.18, 0.04, x + 0.035, y - 0.06 - i * 0.18, 0.055);
        }
      });
      break;
    default:
      /* lengths of cloth, braid or wool over a rail */ along(w, kind === 'cloth' ? 0.24 : 0.08, (x) => {
        const l = 0.45 + r() * 0.55,
          q = kind === 'cloth' ? 0.1 : 0.025,
          c = pick(r, kind === 'trims' && r() < 0.5 ? GOLD : r() < 0.5 ? THREAD : SOFT);
        m.mat(kind === 'cloth' && r() < 0.4 ? L.STRIPE : L.CLOTH, c).lathe(x, y - l, 0.05, [1, 0, 0.9, l * 0.5, 0.8, l * 0.96, 0.3, l + 0.012], 6, q, 0.022);
      });
  }
  m.pop();
}
/** Goods on a counter or a table from a to b, y high, its front edge at z 0 and d deep: heaps, stands and trays by turns. */
export function counterful(m: MB, kind: string, a: number, b: number, y: number, d: number, r: Rnd) {
  for (let x = a; x < b - 0.2; ) {
    const w = Math.min(b - x, 0.34 + r() * 0.3);
    if (r() < 0.88) {
      m.push().move(x, y, -d);
      piece(m, kind, w - 0.05, d, r);
      m.pop();
    }
    x += w;
  }
}
/** Bundles of banknotes by colour alone, without a picture on them; here and there a calculator. */
const NOTES: RGB[] = [0xb9855c, 0x8f9bb8, 0x93a088, 0xa98a9c, 0xa3ad9c, 0xc3a06a].map(hex);
function notes(m: MB, w: number, d: number, q: number, r: Rnd) {
  const c = pick(r, NOTES);
  if (q === 2) {
    /* it lies towards the buyer, its keys in rows */ flat(m, L.PLAIN, [44, 46, 50], 0.03, 0, d * 0.5, 0.17, 0.022, d * 0.5 + 0.19);
    flat(m, L.PLAIN, [168, 184, 160], 0.045, 0.022, d * 0.5 + 0.02, 0.155, 0.026, d * 0.5 + 0.055);
    for (let k = 0; k < 3; k++) flat(m, L.PLAIN, k ? [206, 206, 200] : [196, 120, 70], 0.045, 0.022, d * 0.5 + 0.075 + k * 0.036, 0.155, 0.027, d * 0.5 + 0.1 + k * 0.036);
  }
  for (let x = q === 2 ? 0.2 : 0.02; x < w - 0.06; x += 0.084)
    for (const z of [0.04, 0.22]) {
      if (r() < 0.14) continue;
      const h = 0.016 * (1 + Math.floor(r() * r() * 9)),
        o = (r() - 0.5) * 0.02;
      flat(m, L.PLAIN, r() < 0.75 ? c : pick(r, NOTES), x, 0, z + o, x + 0.068, h, z + o + 0.155);
      flat(m, L.PLAIN, [226, 222, 208], x - 0.001, 0, z + o + 0.066, x + 0.069, h + 0.002, z + o + 0.088);
    }
}
function piece(m: MB, kind: string, w: number, d: number, r: Rnd) {
  const q = (r() * 3) | 0;
  if (kind === 'money') return notes(m, w, d, q, r);
  if (kind === 'jewel') {
    if (q === 0) along(w, 0.22, (x) => bust(m, x, 0, d * 0.4, 1.15 + r() * 0.25, r));
    else if (q === 1) rings(m, 0, w, 0, d * 0.3, d * 0.85, r);
    else {
      for (const x of [0.02, w - 0.03]) m.mat(L.WOOD, [120, 80, 54]).rod(x, 0, d * 0.45, x, 0.17, d * 0.45, 0.01, 4);
      bangles(m, 0.01, w - 0.01, 0.17, d * 0.45, r);
      if (d > 0.4) bangles(m, 0.01, w - 0.01, 0.08, d * 0.62, r);
    }
  } else if (kind === 'beads') {
    if (q === 0) {
      m.mat(L.WOOD, [120, 80, 54]).rod(w / 2, 0, d * 0.45, w / 2, 0.42, d * 0.45, 0.012, 5);
      m.rod(0.03, 0.42, d * 0.45, w - 0.03, 0.42, d * 0.45, 0.01, 4);
      along(w, 0.065, (x) => beads(m, x, 0.41, d * 0.45, 0.18 + r() * 0.12, pick(r, BEAD), r));
    } else along(w, 0.17, (x) => {
      for (const z of d > 0.4 ? [0.3, 0.7] : [0.5]) {
        flat(m, L.PLAIN, [190, 160, 120], x - 0.078, 0, z * d - 0.078, x + 0.078, 0.03, z * d + 0.078);
        m.mat(L.NUTS, pick(r, BEAD)).heap(x, 0.02, z * d, 0.07, 0.07, 0.05, 6);
      }
    });
  } else if (kind === 'tools') {
    if (q === 0) {
      /* a stand of padlocks that turns */ m.mat(L.METAL, [168, 44, 40]).lathe(w / 2, 0, d / 2, [0.1, 0, 0.09, 0.015, 0.012, 0.02, 0.012, 0.46, 0, 0.47], 8);
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 7; i++) {
          const t = i * 0.9 + k * 0.4;
          lock(m, w / 2 + Math.sin(t) * 0.09, 0.05 + k * 0.135, d / 2 + Math.cos(t) * 0.09, 1.15, r() < 0.65 ? BRASS : [70, 74, 80]);
        }
    } else if (q === 1) along(w, 0.09, (x) => {
      m.push().move(x, 0.012, d * 0.75).rx(-Math.PI / 2).rz((r() - 0.5) * 0.3);
      hammer(m, 0, 0, 0);
      m.pop();
    });
    else along(w, 0.15, (x) => {
      for (let k = 0; k < 1 + r() * 2; k++) packet(m, x, k * 0.1, d * 0.45, 0.14, 0.096, 0.16, k ? CARTON : pick(r, set(0xb8322c, 0x2c4f8c, 0xd8a83a)), WHITE);
    });
  } else if (kind === 'yarn') {
    if (q === 0) m.mat(L.CLOTH, pick(r, SOFT)).lathe(w / 2, 0, d / 2, [0.85, 0, 1, 0.08, 0.95, 0.2, 0.3, 0.3, 0.12, 0.32, 0.22, 0.38], 9, w * 0.48, d * 0.44);
    else for (let k = 0; k < 2; k++) along(w - 0.08 * k, 0.11, (x) => skein(m, x + 0.04 * k, k * 0.085, d * 0.5, Math.min(0.24, d * 0.7), pick(r, r() < 0.5 ? THREAD : SOFT)));
  } else if (kind === 'hats') along(w, 0.23, (x) => hats(m, x, 0, d * 0.5, 1 + ((r() * 6) | 0), pick(r, q ? SOFT : set(0x8d7352, 0xb7a68a, 0x5a4a3c, 0x3a3634)), q ? 0 : 1));
  else if (kind === 'cloth') {
    const P = r() < 0.5 ? THREAD : SOFT;
    if (q) fold(m, 0, w, 0, 0.03, d - 0.02, 2 + ((r() * 4) | 0), 0.062, () => pick(r, P), pick(r, [L.CLOTH, L.STRIPE, L.CLOTH, L.VELVET]), r);
    else {
      /* bolts laid across, the end of the topmost thrown open over the edge */ const c = pick(r, P);
      along(w, 0.13, (x) => facing(m, L.CLOTH, pick(r, P), x, 0.06, 0.03, [0, 0, 0.06, 0, 0.06, d - 0.06, 0.015, d - 0.055], 8));
      m.mat(L.CLOTH, c).tq(0.02, 0.122, 0.05, 0.02, 0.122, d, w - 0.02, 0.122, d, w - 0.02, 0.122, 0.05);
      const l = 0.12 + r() * 0.3;
      m.tq(0.02, -l, d + 0.045, w - 0.02, -l, d + 0.045, w - 0.02, 0.112, d + 0.04, 0.02, 0.112, d + 0.04);
      m.tq(0.02, 0.112, d + 0.04, w - 0.02, 0.112, d + 0.04, w - 0.02, 0.122, d, 0.02, 0.122, d);
    }
  } else if (kind === 'socks') {
    if (q) along(w, 0.112, (x) => socks(m, x, 0, 0.04, d - 0.03, 2 + ((r() * 5) | 0), pick(r, r() < 0.5 ? THREAD : SOFT)));
    else fold(m, 0, w * 0.9, 0, 0.04, d - 0.04, 3 + ((r() * 4) | 0), 0.034, () => (r() < 0.7 ? WHITE : pick(r, SOFT)), L.CLOTH, r);
  } else {
    const C = CELLS[kind] ?? CELLS.house;
    for (const k of d > 0.4 ? [0.5, 0.95] : [0.9]) C[(r() * (kind === 'trims' ? 2 : C.length)) | 0](m, r, w, 0.24 + r() * 0.08, d * k);
  }
}
