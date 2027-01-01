/** Draws a fuel station of a city of tiles, from the pieces station_plan.ts lays out. The pumps and the board are those of Bamyan's stations. */
import { here } from '../../../city';
import type { Misc, Town } from '../layout';
import { L, type MB, type RGB } from '../mb';
import { board } from './board';
import { ISLAND, parts } from './station_plan';
const PAINT: RGB[] = [
    [60, 110, 160],
    [170, 56, 44],
    [54, 128, 92],
    [206, 150, 44],
  ],
  STEEL: RGB = [176, 180, 182],
  WHITE: RGB = [232, 232, 228];
/** metres of a piece of its floor */ const CELL = 2;
function floor(m: MB, o: Misc, P: ReturnType<typeof parts>) {
  const l = o.a! + 3,
    w = o.b! + 3,
    n = Math.round(l / CELL),
    k = Math.round(w / CELL),
    at = (i: number, j: number): [number, number, number] => {
      const a = -l / 2 + (l * i) / n,
        b = -w / 2 + (w * j) / k;
      return [a, P.G(a, b) - o.y + 0.05, b];
    };
  m.mat(L.CONCRETE, [190, 184, 173]).glow = 46;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k; j++) if (P.free(-l / 2 + (l * (i + 0.5)) / n, -w / 2 + (w * (j + 0.5)) / k, 1.5)) m.tq(...at(i, j + 1), ...at(i + 1, j + 1), ...at(i + 1, j), ...at(i, j));
  m.glow = 0;
}
function pump(m: MB, a: number, b: number, y: number, paint: RGB, lod: number) {
  m.push().move(a, y, b);
  m.mat(L.CONCRETE).box(-ISLAND.hx, -0.3, -ISLAND.hz, ISLAND.hx, ISLAND.y, ISLAND.hz, 63 - 8);
  m.mat(L.METAL, paint).box(-0.38, ISLAND.y, -0.27, 0.38, 1.65, 0.27);
  if (lod < 2)
    for (let s = 0; s < 2; s++) {
      m.mat(L.PLAIN, [30, 34, 38]).glow = 110;
      m.face(-0.27, 1.16, 0.27, 1.48, 0.28);
      m.glow = 0;
      m.mat(L.METAL, [235, 235, 230]).box(-0.38, 0.72, 0.265, 0.38, 1.08, 0.278);
      if (!lod) {
        m.mat(L.PLAIN, [28, 28, 28]);
        m.rod(0.4, 1.35, 0.1, 0.54, 0.5, 0.16, 0.022, 5);
        m.rod(0.54, 0.5, 0.16, 0.44, 0.98, 0.22, 0.022, 5);
      }
      m.ry(Math.PI);
    }
  m.pop();
}
function cabin(m: MB, a: number, y: number, w: number, paint: RGB, lod: number) {
  const h = w / 2;
  /* its front, with door and window, looks along the pumps */ m.push().move(a, y, 0).ry(Math.PI / 2);
  m.mat(L.PLASTER, [236, 230, 214]).box(-h, -0.6, -1.5, h, 2.7, 1.5, 63 - 8 - 4);
  m.mat(L.CONCRETE).box(-h - 0.15, 2.7, -1.65, h + 0.15, 2.88, 1.65);
  m.mat(L.PLAIN, paint);
  m.face(-h, 0, h, 0.75, 1.512);
  if (lod < 2) {
    m.mat(L.DOORMETAL, paint).face(-h + 0.25, 0, -h + 1.15, 2.05, 1.53);
    m.mat(L.WINALU, [255, 255, 255]).glow = 160;
    m.face(-h + 1.4, 0.95, h - 0.2, 2.15, 1.525);
    m.glow = 0;
  }
  m.pop();
}
export function station(m: MB, o: Misc, T: Town, lod: number) {
  const P = parts(T, o),
    w = o.b! / 2,
    paint = PAINT[o.c! % PAINT.length],
    name = here?.stations?.[o.c!]?.name ?? 'Fuel',
    /* half of its board */ wide = name.length > 6 ? 3 : 1.9,
    down = (y: number) => y - o.y;
  if (lod < 2) floor(m, o, P);
  P.roof.forEach(({ a: [a, b], y }, i) => {
    const q = down(y);
    m.mat(L.METAL, WHITE).box(a, q, -w, b, q + 0.6, w, 63 - 8);
    /* lit from its lamps at night, and the floor with it */ m.mat(L.METAL, [214, 212, 204]).glow = 120;
    m.tq(a, q, -w, b, q, -w, b, q, w, a, q, w);
    m.glow = 0;
    for (const s of [0, 1]) {
      m.push().ry(s * Math.PI);
      const [x0, x1] = s ? [-b, -a] : [a, b];
      m.mat(L.PLAIN, paint).face(x0, q + 0.1, x1, q + 0.42, w + 0.012);
      if (lod < 2 && i === (P.roof.length >> 1)) board(m, { kind: 'fuel', name, line: '', real: true }, (x0 + x1) / 2 - wide, q - 0.1, (x0 + x1) / 2 + wide, q + 0.9, w + 0.14, lod, o.s, 140);
      m.pop();
    }
    if (lod < 2)
      for (let e = a + 2; e < b - 1; e += 5)
        for (const v of w > 6 ? [-w / 2, w / 2] : [0]) {
          m.mat(L.PLAIN, [250, 248, 238]).glow = 210;
          m.tq(e, q - 0.03, v - 0.25, e + 1.4, q - 0.03, v - 0.25, e + 1.4, q - 0.03, v + 0.25, e, q - 0.03, v + 0.25);
          m.glow = 0;
        }
  });
  m.mat(L.METAL, STEEL);
  for (const [a, b] of P.post) m.box(a - 0.16, down(P.G(a, b)) - 0.3, b - 0.16, a + 0.16, down((P.roof.find((r) => a >= r.a[0] && a <= r.a[1]) ?? P.roof[0]).y), b + 0.16, 51);
  for (const [a, b] of P.pump) pump(m, a, b, down(P.G(a, b)), paint, lod);
  if (P.cabin) cabin(m, -o.a! / 2 + 1.8, down(P.G(-o.a! / 2 + 2, 0)), P.cabin, paint, lod);
}
