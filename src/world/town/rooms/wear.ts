/** What years do to the walls of a room: runs of rain under a leaking roof, hands and backs along the lower wall, plaster that fell off the mud, cracks, and the wire that was laid later. */
import { L, noise3, type MB, type RGB, type Rnd } from '../mb';
import type { Op } from '../house';
/** Shade of a wall, about 0.7 to 1. x along it, h its height, k tells walls apart. */
export function grime(x: number, y: number, h: number, k: number) {
  const run = Math.max(0, noise3(x * 2.1 + k * 3.7, k, 6) - 0.62) * 2.6 * Math.max(0, 1 - (h - y) / (0.5 + 1.3 * noise3(x * 0.6 + k, 3, 2))),
    hand = Math.max(0, 1 - Math.abs(y - 0.85) / 0.45) * noise3(x * 1.4 + k, y * 2, 8);
  return (1 - 0.3 * Math.min(1, run)) * (1 - 0.13 * hand);
}
/** Is the wall whole here? */
const whole = (ops: Op[], x: number, y: number, p: number) => !ops.some((o) => x > o.x0 - p && x < o.x1 + p && y > o.y0 - p && y < o.y1 + p);
/** A flat patch with a ragged edge on the wall at (x, y). */
function patch(m: MB, x: number, y: number, a: number, b: number, z: number, r: Rnd, shape: number[]) {
  const n = shape.length,
    c = m.v(x, y, z, 0, 0, 1, x, y),
    i0 = m.vn;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2,
      px = x + Math.cos(t) * a * shape[i],
      py = Math.max(0.004, y + Math.sin(t) * b * shape[i]);
    m.v(px, py, z, 0, 0, 1, px, py);
  }
  void r;
  for (let i = 0; i < n; i++) m.t(c, i0 + i, i0 + ((i + 1) % n));
}
/** Fallen plaster, mostly low and near corners and doors, with the pale broken edge around the mud; fine cracks from the corners of windows. Drawn in the frame of the wall. */
export function chips(m: MB, l: number, h: number, ops: Op[], r: Rnd, n: number, mud: RGB = [214, 190, 158]) {
  const cast = m.cast;
  m.cast = 0;
  for (let i = 0; i < n; i++) {
    const low = r() < 0.7,
      edge = r() < 0.5,
      x = edge ? (r() < 0.5 ? 0.12 + r() * 0.5 : l - 0.12 - r() * 0.5) : 0.3 + r() * (l - 0.6),
      a = 0.035 + r() ** 2 * 0.17,
      b = a * (0.5 + r() * 0.8),
      y = low ? 0.04 + r() * 0.6 : 0.9 + r() * (h - 1.3);
    if (x - a < 0.02 || x + a > l - 0.02 || !whole(ops, x, y, Math.max(a, b) + 0.05)) continue;
    const s: number[] = [];
    for (let k = 0; k < 13; k++) s.push(0.62 + r() * 0.42);
    m.mat(L.PLASTER, [206, 194, 172], 0.86);
    patch(m, x + 0.004, y + 0.005, a + 0.007, b + 0.007, 0.0035, r, s);
    m.mat(L.MUD, mud, 0.7);
    patch(m, x, y, a, b, 0.006, r, s);
  }
  m.mat(L.PLAIN, [96, 84, 70]);
  for (const o of ops)
    if (r() < 0.9 && o.y1 < h - 0.4) {
      let x = r() < 0.5 ? o.x0 - 0.07 : o.x1 + 0.07,
        y = o.y1 + 0.06;
      const d = x < (o.x0 + o.x1) / 2 ? -1 : 1;
      for (let k = 0; k < 5; k++) {
        const X = x + d * (0.03 + r() * 0.07),
          Y = y + 0.05 + r() * 0.07,
          w = 0.0028 * (1 - k / 6);
        if (Y > h - 0.05 || X < 0.02 || X > l - 0.02 || !whole(ops, X, Y, 0)) break;
        m.tq(x - w, y, 0.003, x + w, y, 0.003, X + w, Y, 0.003, X - w, Y, 0.003);
        x = X;
        y = Y;
      }
    }
  m.cast = cast;
}
/** Switch beside the door with its wire up the wall and along under the ceiling, held by clips. x: at the switch. */
export function wire(m: MB, x: number, h: number, l: number, r: Rnd) {
  const cast = m.cast;
  m.cast = 0;
  m.mat(L.PLAIN, [222, 216, 200]).box(x - 0.04, 1.28, 0, x + 0.04, 1.37, 0.022, 63);
  m.mat(L.PLAIN, [96, 92, 86]).box(x - 0.012, 1.305, 0.022, x + 0.012, 1.345, 0.03, 63);
  const top = h - 0.16,
    to = x < l / 2 ? l - 0.1 : 0.1;
  m.mat(L.PLAIN, [52, 48, 44]);
  m.rod(x, 1.37, 0.006, x + 0.012, top, 0.006, 0.0045, 4);
  let a = x + 0.012,
    y = top;
  for (let i = 1; i <= 5; i++) {
    const b = x + ((to - x) * i) / 5,
      z = top - (i % 2) * (0.015 + r() * 0.02);
    m.rod(a, y, 0.006, b, z, 0.006, 0.0045, 4);
    a = b;
    y = z;
  }
  m.cast = cast;
}
