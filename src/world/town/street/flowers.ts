/** What Flower Street sets out: roses in heaps and buckets, wreaths on stands, bouquets in paper, small conifers in pots. After photos of 2019 to 2023 (docs/ARCHITECTURE.md, Cities). */
import { hex, L, pick, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { PLASTIC, basin } from '../rooms/kit';
const set = (...a: number[]) => a.map(hex),
  ROSE: RGB = [186, 22, 44],
  PETAL = set(0xba162c, 0xba162c, 0xf2eee8, 0xe58aa6, 0xf0d048, 0xd9683a, 0x9a5ab0),
  LEAF = set(0x3c6a3a, 0x4f7d45, 0x2f5a34);
const bloom = (m: MB, x: number, y: number, z: number, s: number, c: RGB, r: Rnd) => m.mat(L.PLAIN, c, 0.78 + r() * 0.3).lathe(x, y, z, [0.012 * s, 0, 0.045 * s, 0.02 * s, 0.04 * s, 0.045 * s, 0.014 * s, 0.05 * s, 0, 0.038 * s], 5);
/** Roses in bundles, heads to the street, one on the other. */
function heap(m: MB, x0: number, x1: number, z: number, rows: number, r: Rnd) {
  m.mat(L.PLAIN, LEAF[0]).box(x0, 0, z - 0.45, x1, 0.06, z + 0.05, 55);
  for (let j = 0; j < rows; j++) {
    const a = x0 + j * 0.07,
      b = x1 - j * 0.07,
      y = j * 0.105;
    m.mat(L.PLAIN, pick(r, LEAF), 0.85).box(a, y, z - 0.45 + j * 0.03, b, y + 0.1, z - 0.06, 55);
    for (let x = a + 0.03; x < b; x += 0.075)
      for (const q of [0.025, 0.075]) {
        m.push().move(x + r() * 0.02, y + q, z - 0.05 + r() * 0.03).rx(1.3);
        bloom(m, 0, 0, 0, 1.05, ROSE, r);
        m.pop();
      }
  }
}
function bucket(m: MB, x: number, y: number, z: number, c: RGB, r: Rnd) {
  basin(m, x, y, z, 0.13, 0.27, pick(r, PLASTIC), 9);
  m.mat(L.PLAIN, pick(r, LEAF)).lathe(x, y + 0.24, z, [0.11, 0, 0.17, 0.14, 0.19, 0.24, 0, 0.28], 8);
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      d = 0.045 * Math.sqrt(i);
    bloom(m, x + Math.cos(a) * d, y + 0.5 - d * 0.35 + r() * 0.03, z + Math.sin(a) * d, 1.25, c, r);
  }
}
/** A ring of flowers on three legs, as for weddings and openings. */
function wreath(m: MB, x: number, z: number, R: number, r: Rnd) {
  const y = 0.72 + R;
  m.mat(L.WOOD, [150, 120, 84]);
  for (const s of [-1, 1]) m.rod(x + s * 0.28, 0, z + 0.06, x + s * 0.05, y + R, z - 0.05, 0.014, 4);
  m.rod(x, 0, z - 0.45, x, y + R * 0.8, z - 0.06, 0.014, 4);
  const c = [pick(r, PETAL), pick(r, PETAL)],
    n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      [s, k] = [Math.sin(a), Math.cos(a)];
    m.mat(L.PLAIN, pick(r, LEAF)).box(x + s * R - 0.07, y + k * R - 0.07, z - 0.03, x + s * R + 0.07, y + k * R + 0.07, z + 0.01, 55);
    for (const q of [0.86, 1.14]) {
      m.push().move(x + s * R * q, y + k * R * q, z + 0.01).rx(1.5);
      bloom(m, 0, 0, 0, 1.45, c[(i >> 1) & 1], r);
      m.pop();
    }
  }
}
function conifer(m: MB, x: number, z: number, h: number, r: Rnd) {
  m.mat(L.PLAIN, [150, 88, 60]).lathe(x, 0, z, [0.1, 0, 0.14, 0.22, 0.12, 0.22, 0, 0.2], 8);
  const c = pick(r, LEAF);
  for (let i = 0; i < 5; i++) m.mat(L.GREENS, c, 0.8 + i * 0.06).lathe(x, 0.2 + (i * h) / 6, z, [0.27 * (1 - i / 6), 0, 0.05, h / 4.2, 0, h / 4], 7, 1, 1, 1);
}
/** Flowers in printed paper, leaning in a row. */
function bouquet(m: MB, x: number, y: number, z: number, r: Rnd) {
  m.push().move(x, y, z).rx(0.25);
  m.mat(L.PLAIN, pick(r, set(0xf0ece4, 0xe9b8c4, 0xcfe0e6, 0x2c2c30))).lathe(0, 0, 0, [0.03, 0, 0.05, 0.14, 0.15, 0.36], 7);
  const c = pick(r, PETAL);
  for (let i = 0; i < 9; i++) bloom(m, Math.cos(i * 2.4) * 0.036 * Math.sqrt(i), 0.33 + r() * 0.03, Math.sin(i * 2.4) * 0.036 * Math.sqrt(i), 1.3, i % 4 ? c : [244, 240, 232], r);
  m.pop();
}
export function flowers(m: MB, u: Unit, r: Rnd) {
  const w = u.w,
    d = u.biz!.step,
    deep = d > 2,
    k = u.biz!.look ?? 0,
    left = k % 2 > 0,
    a = left ? 0.15 : w - 1.45,
    b = left ? w - 1.15 : 0.35;
  if (deep) {
    if (k % 3 !== 2) heap(m, a, a + 1.2, d - 0.1, 3 + ((r() * 4) | 0), r);
    else
      for (let i = 0; i < 2; i++) {
        m.mat(L.PLANKS, [176, 150, 112]).box(a, 0, d - 0.42 - i * 0.36, a + 1.3, i * 0.3 + 0.02, d - 0.06 - i * 0.36, 1 | 2 | 4 | 16);
        for (let x = a + 0.18; x < a + 1.2; x += 0.34) bucket(m, x, i * 0.3 + 0.02, d - 0.24 - i * 0.36, pick(r, PETAL), r);
      }
    (k >> 1) % 2 ? wreath(m, b + 0.4, d - 0.3, 0.36 + r() * 0.1, r) : [0, 0.5].forEach((q) => conifer(m, b + 0.15 + q, d - 0.3, 0.9 + r() * 0.5, r));
  } else {
    conifer(m, left ? w - 0.3 : 0.3, d - 0.25, 0.8 + r() * 0.3, r);
    if (d > 0.9) for (let x = a + 0.1; x < a + 1.2; x += 0.34) bouquet(m, x, 0, d - 0.2, r);
  }
}
