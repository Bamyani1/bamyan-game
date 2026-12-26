/** The covered walk of the bazaar: one flat arch before every shop, a room, a terrace or a parapet above it. Local frame as in shop.ts. */
import { fill, reveal, wallGrid, type Op } from '../house';
import type { Unit } from '../layout';
import { L, TILE, hex, type Daylight, type MB, type RGB } from '../mb';
/** Light thrown back from the street into the walk. */ const BACK: Daylight = { w: [], base: 0.26 };
/** Front and back of the arches, and half the width of a pier. */ export const OUT = 2.05,
  INN = 1.76,
  PIER = 0.17;
/** Floor of a terrace over the ceiling of the walk, and steps of the stairs. */ export const HEAD = 0.14,
  STEPS = 15;
const CREAM: RGB[] = [0xf2dfbb, 0xe6cfa6, 0xf6e9cf, 0xdcc49b, 0xeed6b4, 0xd2b88e, 0xf4e6c6, 0xe9d8bc].map(hex);
/** Aluminium of the glazed rooms: blue, brown, white, green. */ const ALU: RGB[] = [0x2f64a4, 0x5a4636, 0xd8d8d2, 0x2f64a4, 0x3c7460, 0x8a3f52].map(hex);
export const cream = (u: Unit) => CREAM[(u.tint * CREAM.length) | 0];
/** Is the upper floor set back behind a terrace? The same for all bays of a building. */
export const terrace = (u: Unit) => u.two && (u.tint * 37.7 + u.accent * 11.9) % 1 < 0.3;
/** Glass from wall to wall upstairs. */ const glazed = (u: Unit) => (u.tint * 53.3 + u.accent * 7.7) % 1 < 0.5;
/** Where the front of the upper floor or parapet stands. */ export const front = (u: Unit) => (u.face === 2 && !terrace(u) ? OUT : 0);
/** Windows of the upper floor, instead of those of a plain shop. */
export function upper(u: Unit, lit: (i: number) => number): Op[] {
  const w = u.w,
    y = u.h1 + 0.2;
  if (glazed(u)) {
    const n = Math.max(3, Math.round(w / 1.05)),
      a = (w - 0.12) / n;
    return Array.from({ length: n }, (_, i) => ({
      x0: 0.06 + i * a + 0.02,
      x1: 0.06 + (i + 1) * a - 0.02,
      y0: y + 0.42,
      y1: u.top - u.fy - 0.5,
      t: 'w' as const,
      lit: lit(0),
      win: L.WINALU,
    }));
  }
  const n = w > 3.7 ? 2 : 1,
    a = n > 1 ? 1.15 : 1.75;
  return Array.from({ length: n }, (_, i) => {
    const c = (w * (i + 0.5)) / n;
    return { x0: c - a / 2, x1: c + a / 2, y0: y + 0.75, y1: y + 2.15, t: 'w' as const, lit: lit(i) };
  });
}
export function arches(m: MB, u: Unit, lo: number, up: Op[], lod: number) {
  const w = u.w,
    top = u.top - u.fy,
    h = u.h1,
    c = cream(u),
    n = lod ? 6 : 14,
    spring = 1.95,
    crown = h - 0.22,
    a = PIER,
    b = w - PIER,
    r = (b - a) / 2,
    x = (i: number) => w / 2 - r * Math.cos((i / n) * Math.PI),
    y = (i: number) => spring + (crown - spring) * Math.pow(Math.sin((i / n) * Math.PI), 0.8),
    head = h + 0.16;
  m.mat(L.PLASTER, c).weather(u.gy, u.top);
  const k = 1 / TILE[L.PLASTER],
    o = (u.s * 7) % 3,
    flat = (z: number, s: number, p: number[][]) => {
      const v = p.map(([X, Y]) => m.v(X, Y, z, 0, 0, s, (X * s + o) * k, Y * k));
      if (s > 0) {
        m.t(v[0], v[1], v[2]);
        m.t(v[0], v[2], v[3]);
      } else {
        m.t(v[0], v[2], v[1]);
        m.t(v[0], v[3], v[2]);
      }
    };
  for (const [z, s, t] of [
    [OUT, 1, head],
    [INN, -1, h],
  ] as const) {
    if (s < 0 && lod) continue;
    if (s < 0) {
      m.indoor = true;
      m.day = BACK;
    }
    flat(z, s, [
      [0, lo],
      [a, lo],
      [a, t],
      [0, t],
    ]);
    flat(z, s, [
      [b, lo],
      [w, lo],
      [w, t],
      [b, t],
    ]);
    for (let i = 0; i < n; i++)
      flat(z, s, [
        [x(i), y(i)],
        [x(i + 1), y(i + 1)],
        [x(i + 1), t],
        [x(i), t],
      ]);
    m.indoor = false;
    m.day = null;
  }
  // inside of the arch and of the piers
  m.mat(L.PLASTER, c, 0.86);
  m.tq(a, 0, OUT, a, 0, INN, a, spring, INN, a, spring, OUT);
  m.tq(b, 0, INN, b, 0, OUT, b, spring, OUT, b, spring, INN);
  for (let i = 0; i < n; i++) m.tq(x(i), y(i), INN, x(i + 1), y(i + 1), INN, x(i + 1), y(i + 1), OUT, x(i), y(i), OUT);
  m.weather();
  if (u.first) m.tq(0, lo, INN, 0, lo, OUT, 0, head, OUT, 0, head, INN);
  if (u.last) m.tq(w, lo, OUT, w, lo, INN, w, head, INN, w, head, OUT);
  m.indoor = true;
  m.day = BACK;
  m.mat(L.PLASTER, c, 0.7).tq(0, h, 0, w, h, 0, w, h, INN, 0, h, INN);
  m.indoor = false;
  m.day = null; // ceiling of the walk
  const F = front(u),
    end = (Y: number, T: number) => {
      /* on every bay: the next one may be lower or stand back behind a terrace */ m.tq(0, Y, 0, 0, Y, F, 0, T, F, 0, T, 0);
      m.tq(w, Y, F, w, Y, 0, w, T, 0, w, T, F);
    };
  if (!lod) {
    m.mat(L.PLASTER, c, 0.97).box(-0.005, head - 0.12, OUT, w + 0.005, head, OUT + 0.07, 4 | 8 | 16);
    m.box(0, lo, OUT, a + 0.03, 0.32, OUT + 0.03, 1 | 4 | 16);
    m.box(b - 0.03, lo, OUT, w, 0.32, OUT + 0.03, 2 | 4 | 16);
  }
  if (!u.two) {
    m.mat(L.PLASTER, c).weather(u.gy, u.top).tq(0, head, OUT, w, head, OUT, w, top, OUT, 0, top, OUT);
    end(h, top);
    m.weather();
    return;
  }
  const alu = ALU[(u.accent * ALU.length) | 0],
    g = glazed(u),
    P = { frame: alu, win: L.WINALU as number, door: L.DOORMETAL, dtint: alu, mud: false },
    y0 = F ? head : h - 0.02,
    brick = !g && (u.tint * 71.3) % 1 < 0.35;
  m.push().move(0, 0, F);
  m.mat(brick ? L.BRICK : L.PLASTER, brick ? [255, 240, 226] : c, g ? 0.94 : 1).weather(u.gy, u.top);
  wallGrid(m, w, y0, top, up, lod ? 1e3 : 1.8, lod ? 1e3 : 1.4, () => 0);
  m.weather();
  m.cast = 0;
  for (const p of up) {
    if (!lod) {
      m.mat(L.PLASTER, c, 0.9);
      reveal(m, p, g ? 0.05 : 0.14, () => 0);
    }
    fill(m, p, P, lod ? 0.02 : g ? 0.05 : 0.14, lod, 0, 2);
  }
  m.cast = 2;
  m.pop();
  m.mat(L.PLASTER, c);
  if (F) end(h, top);
  if (F) return; // terrace: floor, kerb, thin steel rail
  m.mat(L.CONCRETE, [226, 212, 190]).tq(0, head - 0.03, OUT, w, head - 0.03, OUT, w, head - 0.03, 0, 0, head - 0.03, 0);
  if (u.stair === 1 && lod < 2) stairs(m, u, lod);
  const z = OUT - 0.08,
    x0 = u.stair === 2 ? 0.85 : 0;
  m.mat(L.METAL, alu);
  m.rod(x0, head + 0.95, z, w, head + 0.95, z, 0.024, lod ? 3 : 6);
  if (lod) return;
  m.rod(x0, head + 0.5, z, w, head + 0.5, z, 0.014, 5);
  for (let i = 0; i < 4; i++) {
    const X = x0 + ((w - x0) * i) / 3;
    m.rod(X, head - 0.02, z, X, head + 0.95, z, 0.018, 5);
  }
}
/** Steel or timber stairs along the front, from the ground to the terrace of the next bay. */
function stairs(m: MB, u: Unit, lod: number) {
  const y0 = u.gy - u.fy - 0.05,
    H = u.h1 + HEAD - y0,
    a = 0.1,
    l = u.w - 0.2,
    z0 = OUT + 0.06,
    z1 = OUT + 0.86,
    steel = (u.s * 19.3) % 1 < 0.45,
    c: RGB = steel ? [112, 110, 104] : [206, 180, 142],
    t = steel ? L.METAL : L.PLANKS;
  m.mat(t, c);
  for (const z of [z0, z1 - 0.05]) {
    m.tq(a, y0 - 0.12, z + 0.05, a + l, y0 + H - 0.12, z + 0.05, a + l, y0 + H + 0.08, z + 0.05, a, y0 + 0.08, z + 0.05);
    m.tq(a + l, y0 + H - 0.12, z, a, y0 - 0.12, z, a, y0 + 0.08, z, a + l, y0 + H + 0.08, z);
    m.tq(a, y0 + 0.08, z + 0.05, a + l, y0 + H + 0.08, z + 0.05, a + l, y0 + H + 0.08, z, a, y0 + 0.08, z);
  }
  for (let i = 0; i < STEPS; i++) {
    const x = a + (l * i) / STEPS,
      y = y0 + (H * (i + 1)) / STEPS;
    m.box(x, y - 0.04, z0, x + l / STEPS + 0.03, y, z1);
  }
  m.box(u.w - 0.1, y0 + H - 0.08, OUT - 0.02, u.w + 0.8, y0 + H, z1);
  const X = u.w + 0.74;
  for (const x of [u.w - 0.05, X]) m.box(x - 0.045, y0 - 0.2, z1 - 0.1, x + 0.045, y0 + H - 0.08, z1 - 0.01, 51);
  const rail = (d: number, r: number) => {
    m.rod(a, y0 + d, z1 - 0.03, a + l, y0 + H + d, z1 - 0.03, r, lod ? 3 : 5);
    m.rod(a + l, y0 + H + d, z1 - 0.03, X, y0 + H + d, z1 - 0.03, r, lod ? 3 : 5);
    m.rod(X, y0 + H + d, z1 - 0.03, X, y0 + H + d, OUT, r, lod ? 3 : 5);
  };
  rail(0.95, 0.024);
  if (lod) return;
  rail(0.5, 0.015);
  for (let i = 0; i <= 5; i++) {
    const x = a + (l * i) / 5,
      y = y0 + (H * i) / 5;
    m.rod(x, y, z1 - 0.03, x, y + 0.95, z1 - 0.03, 0.02, 5);
  }
}
