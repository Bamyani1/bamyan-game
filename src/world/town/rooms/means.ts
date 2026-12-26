/** What tells a poor house from a well-off one: a kitchen corner in the only room, a glass cupboard with a television, a cradle. */
import { L, pick, type MB, type RGB, type Rnd } from '../mb';
import { openSack } from '../house';
import { teapot } from '../yards/wares';
import { glass, jug, kettle, naan, pad, pot, plant } from './furn';
/** Wooden cradle on rockers with a rail to hold it by, a quilt inside. Stands along x. */
export function cradle(m: MB, r: Rnd) {
  const c: RGB = pick(r, [
    [176, 60, 46],
    [70, 124, 116],
    [196, 150, 70],
  ] as RGB[]);
  m.mat(L.WOOD, [220, 186, 146]);
  for (const x of [-0.38, 0.38]) {
    for (const z of [-0.2, 0.2]) m.rod(x, 0.06, z * 1.05, x, 0.52, z * 0.8, 0.018, 7);
    for (let i = 0; i < 6; i++) {
      const a = -0.27 + i * 0.09,
        y = (v: number) => 0.022 + v * v * 0.75;
      m.rod(x, y(a), a, x, y(a + 0.09), a + 0.09, 0.017, 6);
    }
    m.rod(x, 0.52, -0.17, x, 0.52, 0.17, 0.017, 6, 0.017, true);
  }
  m.mat(L.PLANKS, c);
  m.box(-0.4, 0.2, -0.2, 0.4, 0.225, 0.2, 63);
  for (const z of [-0.2, 0.19]) m.box(-0.4, 0.22, z, 0.4, 0.36, z + 0.012, 63);
  for (const x of [-0.4, 0.388]) m.box(x, 0.22, -0.2, x + 0.012, 0.38, 0.2, 63);
  m.mat(L.WOOD, c);
  m.rod(-0.44, 0.545, 0, 0.44, 0.545, 0, 0.02, 8, 0.02, true);
  m.mat(L.QUILT, [214, 176, 160]);
  pad(m, -0.37, 0.225, -0.18, 0.37, 0.33, 0.18, 0.04, 0.02, 0.05, 0.03);
  m.mat(L.CLOTH, [230, 224, 210]);
  pad(m, 0.2, 0.32, -0.12, 0.35, 0.37, 0.12, 0.02, 0.012, 0.04);
}
/** Kitchen corner along the wall of a one-room house: shelves with pots and glasses, water, flour, bread in a cloth. */
export function hearthside(m: MB, l: number, r: Rnd) {
  const b = Math.min(2.4, l - 1.3),
    a = 0.15;
  for (const y of [0.62, 1.05, 1.48]) {
    m.mat(L.PLANKS, [178, 156, 128], 0.85).box(a, y, 0, b, y + 0.03, 0.3, 63);
    for (const x of [a + 0.12, b - 0.12]) m.mat(L.WOOD, [170, 144, 112]).rod(x, y - 0.18, 0.02, x, y, 0.27, 0.014, 5);
  }
  let x = a + 0.2;
  while (x < b - 0.15) {
    const k = r();
    if (k < 0.5) pot(m, x, 0.65, 0.15, 0.78, r() * 6);
    else
      teapot(
        m,
        x,
        0.65,
        0.15,
        pick(r, [
          [80, 150, 160],
          [150, 60, 55],
          [196, 150, 70],
        ] as RGB[]),
      );
    x += 0.34;
  }
  for (let i = 0; i < 4; i++)
    m.mat(L.PLAIN, [226, 224, 214]).lathe(a + 0.3, 1.08 + i * 0.016, 0.15, [0.05, 0, 0.12, 0.022, 0.115, 0.024, 0.05, 0.006, 0, 0.006], 16);
  for (let i = 0; i < 5; i++) glass(m, a + 0.62 + i * 0.085, 1.08, 0.12 + (i % 2) * 0.07, false);
  m.mat(L.MUD, [206, 158, 124]).lathe(b - 0.3, 1.08, 0.15, [0.05, 0, 0.1, 0.09, 0.05, 0.19, 0.06, 0.22, 0.03, 0.21], 13);
  m.mat(L.CHEST).face(a + 0.15, 1.51, a + 0.65, 1.8, 0.27);
  m.mat(L.PLAIN, [104, 42, 36]).box(a + 0.15, 1.51, 0.02, a + 0.65, 1.8, 0.269, 1 | 2 | 4);
  m.mat(L.CLOTH, [196, 160, 120]);
  pad(m, a + 0.8, 1.51, 0.03, b - 0.1, 1.7, 0.27, 0.05, 0.02, 0.06, 0.04);
  dung(m, Math.min(l - 0.5, b + 0.45), 0.4, r);
  jug(m, a + 0.22, 0, 0.24, 1.05);
  jug(m, a + 0.56, 0, 0.26, 0.9, 2);
  openSack(m, a + 1.0, 0, 0.26, r, L.SACK, [240, 234, 220], 0.44);
  if (b > 1.75) {
    m.mat(L.CLOTH, [206, 188, 160]);
    pad(m, b - 0.62, 0, 0.06, b - 0.12, 0.05, 0.46, 0.02, 0.01, 0.06, 0.03);
    for (let i = 0; i < 4; i++) naan(m, b - 0.37, 0.055 + i * 0.02, 0.26, 1.4 + i * 0.12, 0.95);
  }
}
/** What a poor family puts before a guest: a kettle, glasses, bread in a cloth. */
export function poorTea(m: MB, x: number, z: number, r: Rnd) {
  m.mat(L.CLOTH, [176, 160, 134]);
  pad(m, x - 0.45, 0.024, z - 0.3, x + 0.45, 0.032, z + 0.3, 0.004, 0, 0.03);
  kettle(m, x - 0.22, 0.033, z + 0.02, 1, r() * 6);
  for (let i = 0; i < 3; i++) glass(m, x + 0.02 + (i % 2) * 0.11, 0.033, z - 0.18 + i * 0.1, false);
  for (let i = 0; i < 3; i++) naan(m, x + 0.28, 0.035 + i * 0.02, z, 1.2 + i * 0.2, 0.95);
}
/** Flat cakes of dried dung, the fuel of the valley, heaped against a wall. */
export function dung(m: MB, x: number, z: number, r: Rnd) {
  for (let i = 0; i < 22; i++) {
    const q = i < 11 ? 0 : i < 18 ? 1 : 2,
      a = r() * 6.28,
      d = r() * (0.3 - q * 0.09),
      R = 0.09 + r() * 0.03;
    m.push()
      .move(x + Math.cos(a) * d, 0.012 + q * 0.05 + r() * 0.02, z + Math.sin(a) * d)
      .rx((r() - 0.5) * 0.5)
      .rz((r() - 0.5) * 0.5);
    m.mat(L.DUNG, [196, 176, 146], 0.8 + r() * 0.2).lathe(0, 0, 0, [R * 0.9, 0, R, 0.015, R * 0.8, 0.034, 0, 0.04], 9);
    m.pop();
  }
}
/** Glass-fronted cupboard with china, a television on its middle, plastic flowers: the pride of a guest room. c: its middle along the wall. */
export function cupboard(m: MB, c: number, r: Rnd) {
  const W = 0.92,
    wood: RGB = [150, 100, 66],
    D = 0.42;
  m.mat(L.PLANKS, wood);
  m.box(c - W, 0.05, 0.01, c + W, 0.62, D, 63);
  m.box(c - W, 0, 0.03, c + W, 0.05, D - 0.04, 63);
  for (const s of [-1, 1]) {
    const a = s < 0 ? c - W : c + 0.42,
      b = s < 0 ? c - 0.42 : c + W;
    m.mat(L.PLANKS, wood).box(a, 0.62, 0.01, a + 0.03, 1.85, D - 0.06, 63);
    m.box(b - 0.03, 0.62, 0.01, b, 1.85, D - 0.06, 63);
    m.box(a, 1.82, 0.01, b, 1.86, D - 0.05, 63);
    m.box(a, 0.62, 0.005, b, 1.85, 0.015, 16);
    for (const y of [1.02, 1.42]) m.box(a + 0.03, y, 0.015, b - 0.03, y + 0.015, D - 0.09, 63);
    for (const y of [0.625, 1.036, 1.436]) {
      let x = a + 0.12;
      while (x < b - 0.08) {
        const k = r();
        if (k < 0.4) {
          teapot(
            m,
            x + 0.03,
            y,
            0.18,
            pick(r, [
              [226, 222, 210],
              [80, 120, 170],
              [186, 60, 60],
            ] as RGB[]),
            0.9,
          );
          x += 0.24;
        } else if (k < 0.75) {
          glass(m, x, y, 0.15);
          glass(m, x + 0.02, y, 0.25);
          x += 0.14;
        } else {
          for (let i = 0; i < 5; i++)
            m.mat(L.PLAIN, i % 2 ? [232, 230, 222] : [180, 200, 212]).lathe(x + 0.03, y + i * 0.013, 0.19, [0.05, 0, 0.105, 0.02, 0.1, 0.022, 0, 0.006], 14);
          x += 0.25;
        }
      }
    }
    m.mat(L.METAL, [196, 190, 178]);
    for (const x of [a + 0.03, (a + b) / 2, b - 0.03]) m.box(x - 0.006, 0.63, D - 0.075, x + 0.006, 1.82, D - 0.065, 63);
  }
  for (let i = 0; i < 4; i++) {
    const x = c - W + (i + 0.5) * (W / 2);
    m.mat(L.PLANKS, [wood[0] * 0.86, wood[1] * 0.86, wood[2] * 0.86]).box(x - 0.21, 0.09, D, x + 0.21, 0.58, D + 0.012, 31);
    m.mat(L.METAL, [190, 160, 90]).box(x + (i % 2 ? -0.17 : 0.15), 0.32, D + 0.012, x + (i % 2 ? -0.15 : 0.17), 0.38, D + 0.022, 63);
  }
  // television with a crocheted cloth on it
  m.mat(L.PLAIN, [34, 34, 37]).box(c - 0.3, 0.65, 0.05, c + 0.3, 1.1, D - 0.02, 63);
  m.mat(L.PLAIN, [58, 66, 70]).box(c - 0.25, 0.71, D - 0.02, c + 0.17, 1.05, D - 0.014, 16);
  for (const y of [0.98, 0.9]) {
    m.push()
      .move(c + 0.235, y, D - 0.02)
      .rx(Math.PI / 2);
    m.mat(L.METAL, [150, 150, 146]).lathe(0, 0, 0, [0.022, 0, 0.02, 0.014, 0, 0.014], 10);
    m.pop();
  }
  m.mat(L.CLOTH, [238, 234, 224]);
  m.tq(c - 0.22, 1.103, D - 0.02, c + 0.22, 1.103, D - 0.02, c + 0.22, 1.103, 0.08, c - 0.22, 1.103, 0.08);
  m.quad(c - 0.2, 1.1, D - 0.015, c, 0.99, D - 0.012, c + 0.2, 1.1, D - 0.015, c, 1.103, D - 0.015);
  plant(m, c, 1.105, 0.2, r);
}
