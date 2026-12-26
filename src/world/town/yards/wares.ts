/** Cups, pots, bulbs and gas bottles for the rooms. A copy of the ones in shop.ts, which cannot be loaded before the layout is complete. */
import { K, L, type MB, type RGB } from '../mb';
export function bulb(m: MB, x: number, y: number, z: number, drop = 0.35) {
  m.mat(L.PLAIN, [30, 28, 26]).rod(x, y + drop, z, x, y, z, 0.006, 3);
  m.mat(L.PLAIN, [40, 40, 42]).lathe(x, y, z, [0.022, 0, 0.022, 0.05], 5);
  const g = m.glow;
  m.mat(L.EMIT).glow = 255;
  m.lathe(x, y - 0.1, z, [0.0, 0, 0.035, 0.03, 0.04, 0.06, 0.022, 0.1], 8);
  m.glow = g;
}
export const cylinder = (m: MB, x: number, y: number, z: number, c: RGB) =>
  m.swap(
    [[K.GAS, x, y, z, x * 9 + z * 5, 1.05, 1.1, 1.05]],
    () => {
      m.mat(L.METAL, c).lathe(x, y, z, [0.14, 0, 0.15, 0.03, 0.16, 0.1, 0.16, 0.4, 0.12, 0.5, 0.04, 0.54], 11);
      m.mat(L.METAL, [150, 150, 150]).lathe(x, y + 0.53, z, [0.09, 0, 0.09, 0.09, 0.085, 0.09, 0.085, 0], 8);
    },
    c,
  );
export function teapot(m: MB, x: number, y: number, z: number, c: RGB, s = 1) {
  m.swap(
    [[K.TEAPOT, x, y, z, 0, s * 1.05, s * 1.12, s * 1.05]],
    () => {
      m.mat(L.METAL, c).lathe(
        x,
        y,
        z,
        [
          0.05 * s,
          0,
          0.085 * s,
          0.03 * s,
          0.09 * s,
          0.07 * s,
          0.05 * s,
          0.13 * s,
          0.045 * s,
          0.14 * s,
          0.05 * s,
          0.145 * s,
          0.012,
          0.17 * s,
          0.014,
          0.19 * s,
          0,
          0.195 * s,
        ],
        10,
      );
      m.rod(x + 0.07 * s, y + 0.05 * s, z, x + 0.15 * s, y + 0.13 * s, z, 0.014 * s, 5, 0.008 * s);
      m.rod(x - 0.075 * s, y + 0.1 * s, z, x - 0.13 * s, y + 0.09 * s, z, 0.007, 4);
      m.rod(x - 0.13 * s, y + 0.09 * s, z, x - 0.085 * s, y + 0.04 * s, z, 0.007, 4);
    },
    c,
  );
}
export function cup(m: MB, x: number, y: number, z: number) {
  m.mat(L.PLAIN, [205, 214, 210]).lathe(x, y, z, [0.02, 0, 0.032, 0.03, 0.035, 0.065, 0.031, 0.065, 0.028, 0.03, 0, 0.025], 8);
  m.mat(L.PLAIN, [120, 78, 28]).lathe(x, y + 0.05, z, [0.03, 0, 0, 0.001], 8);
}
