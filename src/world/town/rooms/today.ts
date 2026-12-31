/** What stands behind the fronts of a city of today that Bamyan's bazaar does not have: offices, surgeries, cafes, clothes on rails, televisions, sofas, flowers, birds, cars under repair. Local frame as in trades.ts; nobody walks in, so only what the street sees. */
import { L, hex, pick, type MB, type RGB, type Rnd } from '../mb';
import { garment, tyre } from '../shop';
import { G } from './atlas';
import { PLASTIC, basin, desk, pic, picSide, rack, rackSide } from './kit';
const WEAR: RGB[] = [0x20283a, 0x6b2f35, 0xd8d3c6, 0x33513f, 0x8a7043, 0x3f5f86, 0x17181b, 0x9a9fa6, 0x7a3f5a, 0xc7b48c].map(hex),
  WALL: RGB[] = [0xe6e6de, 0xd3e0e2, 0xe6dcc4, 0xd6dfd0].map(hex);
const chair = (m: MB, x: number, z: number, c: RGB, back = true) => {
  m.mat(L.PLAIN, c).box(x - 0.21, 0.42, z - 0.2, x + 0.21, 0.47, z + 0.2, 63 - 8);
  if (back) m.box(x - 0.2, 0.5, z - 0.21, x + 0.2, 0.88, z - 0.17);
  m.mat(L.METAL, [120, 122, 124]);
  for (const a of [-0.18, 0.18]) for (const b of [-0.17, 0.17]) m.box(x + a - 0.012, 0, z + b - 0.012, x + a + 0.012, back && b < 0 ? 0.88 : 0.42, z + b + 0.012, 51);
};
const screen = (m: MB, x: number, y: number, z: number, w: number, on: RGB) => {
  const g = m.glow;
  m.mat(L.PLAIN, [20, 22, 25]).box(x - w / 2, y, z - 0.03, x + w / 2, y + w * 0.6, z);
  m.mat(L.PLAIN, on).glow = 230;
  m.face(x - w / 2 + 0.02, y + 0.02, x + w / 2 - 0.02, y + w * 0.6 - 0.02, z + 0.004);
  m.glow = g;
};
/** Leaves of a pot plant. */
const plant = (m: MB, x: number, z: number, h: number, r: Rnd) => {
  basin(m, x, 0, z, 0.15, 0.28, [150, 92, 62], 8);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + r(),
      l = 0.2 + r() * 0.16;
    m.mat(L.PLAIN, [58 + r() * 26, 104 + r() * 30, 48]).rod(x, 0.26, z, x + Math.cos(a) * l, h * (0.75 + r() * 0.3), z + Math.sin(a) * l, 0.012, 3, 0.03);
  }
};
export function today(m: MB, trade: string, r: Rnd, x0: number, x1: number, D: number, H: number): boolean {
  const w = x1 - x0,
    c = pick(r, WALL),
    wall = (k: RGB = c) => m.mat(L.PLAIN, k, 0.86).face(x0, 0, x1, H + 0.3, D + 0.012);
  switch (trade) {
    case 'office':
    case 'hospital':
    case 'clinic': {
      const med = trade !== 'office';
      wall(med ? [214, 230, 230] : c);
      if (med) {
        rack(m, x0 + 0.1, x0 + Math.min(1.5, w * 0.4), 1.05, H - 0.1, D + 0.03, G.MEDS, 0.95, r);
        m.mat(L.PLAIN, [176, 40, 36]).box(x1 - 0.95, 1.65, D + 0.02, x1 - 0.8, 2.1, D + 0.04, 16);
        m.box(x1 - 1.1, 1.8, D + 0.02, x1 - 0.65, 1.95, D + 0.045, 16);
      } else {
        rackSide(m, x0 + 0.02, D + 0.1, -0.5, 0.9, 1.9, 1, G.BOOKS, 0.8, r);
        pic(m, G.PAPERS, x0 + w * 0.42, 1.35, x0 + w * 0.42 + 1, 1.95, D + 0.03, 0.512, 0.021, 0.988, 0.463);
      }
      const X = x0 + w * 0.32,
        e = Math.min(x1 - 0.5, X + 1.5 + r() * 0.8);
      desk(m, X, e, -1.35, -0.8, 0.76, med ? [214, 218, 214] : [118, 78, 52], 0.92);
      screen(m, X + 0.42, 0.86, -1.02, 0.46, [96, 156, 196]);
      m.mat(L.PLAIN, [40, 42, 46]).box(X + 0.36, 0.79, -1.05, X + 0.48, 0.87, -1.01);
      m.mat(L.PLAIN, [236, 234, 226]).box(e - 0.5, 0.79, -1.1, e - 0.28, 0.83 + r() * 0.05, -0.84);
      chair(m, (X + e) / 2, -1.55, [38, 40, 44]);
      for (let i = 0; i < Math.min(3, w - 2); i++) chair(m, x0 + 0.45 + i * 0.5, -0.48, med ? [70, 120, 150] : [64, 62, 66]);
      if (r() < 0.6) plant(m, x1 - 0.3, -0.45, 1.1, r);
      return true;
    }
    case 'cafe': {
      wall(pick(r, [0x8a4a30, 0xd8b45a, 0x4f6d58, 0x7a3230].map(hex)));
      for (let i = 0; i < Math.floor(w / 1.1); i++) pic(m, i % 2 ? G.CHINA : G.PAPERS, x0 + 0.25 + i * 1.1, 1.45, x0 + 1.05 + i * 1.1, 2.05, D + 0.03, ...(i % 2 ? ([0, 0, 0.6, 0.4] as const) : ([0.512, 0.021, 0.988, 0.463] as const)));
      const n = Math.max(1, Math.floor((w - 1) / 1.35)),
        s = pick(r, PLASTIC);
      for (let i = 0; i < n; i++) {
        const x = x0 + 0.75 + i * 1.35;
        m.mat(L.PLAIN, [226, 220, 206]).box(x - 0.36, 0.72, -1.05, x + 0.36, 0.76, -0.45);
        m.mat(L.METAL, [110, 112, 114]).box(x - 0.03, 0, -0.78, x + 0.03, 0.72, -0.72, 51);
        chair(m, x, -1.32, s);
        chair(m, x + 0.02, -0.22, s, false);
        m.mat(L.PLAIN, [190, 40, 34]).box(x - 0.03, 0.76, -0.8, x + 0.03, 0.93, -0.74);
        if (r() < 0.6) m.mat(L.PLAIN, [240, 238, 230]).lathe(x + 0.17, 0.76, -0.62, [0.05, 0, 0.1, 0.012, 0, 0.014], 9);
      }
      return true;
    }
    case 'wear': {
      wall();
      rack(m, x0 + 0.02, x1 - 0.02, 0.1, 1.05, D + 0.02, G.CLOTH, 0.9, r);
      for (const [y, z] of [
        [H - 0.12, D + 0.4],
        [1.62, -0.42],
      ]) {
        const a = z < -1 ? x0 : x0 + 0.1,
          b = z < -1 ? x1 : x0 + w * 0.55;
        m.mat(L.METAL, [170, 172, 174]).rod(a, y + 0.03, z, b, y + 0.03, z, 0.012, 5);
        if (z > -1) for (const q of [a, b]) m.rod(q, 0, z, q, y + 0.03, z, 0.012, 5);
        for (let x = a + 0.15; x < b - 0.08; x += 0.2) {
          m.mat(L.CLOTH, pick(r, WEAR), z < -1 ? 0.86 : 0.98);
          garment(m, x, y, z, r);
        }
      }
      for (let x = x0 + w * 0.62; x < x1 - 0.25; x += 0.75) {
        /* a dress form in the window */ m.mat(L.PLAIN, pick(r, WEAR)).lathe(x, 0.85, -0.45, [0.13, 0, 0.15, 0.12, 0.115, 0.3, 0.17, 0.52, 0.19, 0.6, 0.05, 0.68, 0.045, 0.74], 9, 1, 0.62);
        m.mat(L.METAL, [150, 152, 152]).rod(x, 0, -0.45, x, 0.86, -0.45, 0.016, 5);
        m.lathe(x, 0, -0.45, [0.15, 0, 0.15, 0.02, 0, 0.03], 9);
      }
      return true;
    }
    case 'electro': {
      wall([196, 204, 210]);
      const n = Math.max(2, Math.floor(w / 0.8));
      for (let i = 0; i < n; i++) {
        const x = x0 + (w * (i + 0.5)) / n;
        screen(m, x, 1.5, D + 0.1, 0.7, pick(r, [0x3f86b0, 0x4a9a62, 0xb0663a, 0x7a5aa0].map(hex)));
        const h = 0.85 + r() * 0.75,
          z = -0.55 - r() * 0.3;
        if (r() < 0.55) {
          /* fridge or washing machine */ m.mat(L.PLAIN, pick(r, [[232, 234, 232], [188, 192, 194], [120, 126, 132]] as RGB[])).box(x - 0.29, 0, z - 0.3, x + 0.29, h, z + 0.28);
          m.mat(L.METAL, [90, 92, 94]).box(x + 0.2, h * 0.55, z + 0.28, x + 0.23, h * 0.85, z + 0.31);
          if (h < 1.1) {
            m.push().move(x, h * 0.48, z + 0.285).rx(1.5708);
            m.mat(L.PLAIN, [46, 52, 60]).lathe(0, 0, 0, [0.19, 0, 0.17, 0.02, 0, 0.022], 12);
            m.pop();
          }
        } else
          for (let q = 0, y = 0; q < 3; q++) {
            const b = 0.3 + r() * 0.12;
            m.mat(L.BOXES).ubox(x - 0.27, y, z - 0.25, x + 0.27, y + b, z + 0.25);
            y += b;
          }
      }
      return true;
    }
    case 'furniture': {
      wall([222, 208, 184]);
      for (let x = x0 + 0.15; x < x1 - 0.7; x += 0.5) m.mat(L.VELVET, pick(r, [[150, 60, 60], [170, 140, 90], [90, 110, 90]] as RGB[]), 0.8).face(x, 0.9, x + 0.46, H, D + 0.05);
      const s: RGB = pick(r, [[120, 52, 48], [74, 86, 104], [156, 128, 88], [84, 70, 62]] as RGB[]);
      for (let x = x0 + 0.2; x < x1 - 1.5; x += 2.1) {
        const e = Math.min(x1 - 0.1, x + 1.8);
        m.mat(L.VELVET, s).box(x, 0.12, -1.15, e, 0.44, -0.4);
        m.box(x, 0.44, -1.2, e, 0.86, -0.98);
        for (const q of [x, e - 0.18]) m.box(q, 0.12, -1.15, q + 0.18, 0.6, -0.4);
        m.mat(L.WOOD, [190, 160, 120]).box(x + 0.5, 0.3, -0.32, x + 1.2, 0.34, -0.05);
      }
      return true;
    }
    case 'florist': {
      wall([196, 214, 186]);
      const petal = [0xc22238, 0xe9d04a, 0xf0ece6, 0xd4568c, 0xe07a34, 0x8a4aa0].map(hex);
      for (let row = 0; row < 3; row++)
        for (let x = x0 + 0.25; x < x1 - 0.2; x += 0.42) {
          const z = 0.62 - row * 0.62,
            y = row * 0.3,
            p = pick(r, petal);
          if (row) m.mat(L.PLANKS, [150, 128, 98]).box(x - 0.2, 0, z - 0.2, x + 0.22, y, z + 0.2, 4 | 16);
          basin(m, x, y, z, 0.13, 0.26, pick(r, PLASTIC), 8);
          for (let i = 0; i < 6; i++) {
            const a = i * 1.05 + r(),
              l = 0.05 + r() * 0.13,
              X = x + Math.cos(a) * l,
              Z = z + Math.sin(a) * l,
              h = y + 0.5 + r() * 0.16;
            m.mat(L.PLAIN, [62, 110, 54]).rod(x, y + 0.2, z, X, h, Z, 0.01, 3);
            m.mat(L.PLAIN, p, 0.85 + r() * 0.15).lathe(X, h - 0.02, Z, [0.015, 0, 0.055, 0.03, 0.045, 0.065, 0, 0.07], 6);
          }
        }
      return true;
    }
    case 'birds': {
      wall([204, 196, 170]);
      for (let row = 0; row < 3; row++)
        for (let x = x0 + 0.32; x < x1 - 0.25; x += 0.62) {
          const y = 0.3 + row * 0.7,
            z = row === 2 ? 0.25 : -0.35 - r() * 0.2,
            s = 0.2 + r() * 0.05;
          m.mat(L.WOOD, [190, 160, 118]);
          m.box(x - s, y, z - s, x + s, y + 0.03, z + s);
          m.box(x - s, y + 0.42, z - s, x + s, y + 0.45, z + s);
          for (let q = 0; q <= 4; q++) for (const d of [-s, s]) m.bar(x - s + (q * s) / 2, y, y + 0.43, z + d, 0.012, q % 2);
          m.mat(L.PLAIN, pick(r, [0xe0c02e, 0x5a9a4a, 0x8a6a4a, 0xc9c6bc].map(hex))).lathe(x + (r() - 0.5) * 0.12, y + 0.12, z, [0.012, 0, 0.045, 0.04, 0.035, 0.1, 0.02, 0.13, 0, 0.15], 6);
        }
      return true;
    }
    case 'garage': {
      wall([112, 106, 98]);
      rack(m, x0 + 0.05, x1 - 0.05, 0.9, H - 0.2, D + 0.02, G.PARTS, 0.7, r);
      picSide(m, x0 + 0.02, D + 0.2, -0.3, 1, 2, 1, G.TOOLS, [0, 0, 1, 1], 0.75);
      for (let i = 0; i < 4; i++) tyre(m, x1 - 0.42, i * 0.18, -0.7, 0.3, true);
      m.mat(L.METAL, [150, 44, 38]).box(x0 + 0.3, 0, -0.95, x0 + 0.95, 0.75, -0.55);
      for (let q = 1; q < 4; q++) m.mat(L.METAL, [180, 180, 178]).box(x0 + 0.36, q * 0.18, -0.55, x0 + 0.9, q * 0.18 + 0.02, -0.53);
      for (let i = 0; i < 3; i++) m.mat(L.PLAIN, pick(r, PLASTIC)).box(x0 + 1.15 + i * 0.26, 0, -0.75, x0 + 1.35 + i * 0.26, 0.3, -0.6);
      m.mat(L.PLAIN, [30, 27, 25]).quad(x0 + 0.6, 0.008, -0.1, x1 - 0.7, 0.008, -0.1, x1 - 0.7, 0.008, -0.55, x0 + 0.6, 0.008, -0.55);
      return true;
    }
  }
  return false;
}
