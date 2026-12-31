/** What hangs on the walls of a roofed market, in the stalls and along the lanes. All of it faces +z, x is its middle and y its middle too. */
import { hex, L, pick, type MB, type RGB, type Rnd } from '../mb';
import { G } from '../rooms/atlas';
import { CAL, CREDIT, LAND, pic } from '../rooms/kit';
import { CELLS, onHooks } from './sarai_ware';
const INK: RGB = [34, 32, 31];
/** t: how bright the wall is there. */
type Thing = (m: MB, x: number, y: number, r: Rnd, t: number) => void;
const print = (uv: [number, number, number, number], w: number, h: number): Thing => (m, x, y, _r, t) => {
  pic(m, G.PAPERS, x - w / 2, y - h / 2, x + w / 2, y + h / 2, 0.012, ...uv, t);
};
export const calendar = print(CAL, 0.36, 0.54);
const view = print(LAND, 0.52, 0.36),
  credit = print(CREDIT, 0.2, 0.32);
const dial: Thing = (m, x, y, r, t) => {
  m.push()
    .move(x, y, 0.004)
    .rx(Math.PI / 2);
  m.mat(L.PLAIN, pick(r, [0x7e2c26, 0x2b3440, 0xb58a3e].map(hex)), t).lathe(0, 0, 0, [0.15, 0, 0.15, 0.03, 0.132, 0.03], 14);
  m.mat(L.PLAIN, [232, 229, 218], t).lathe(0, 0, 0, [0.133, 0.022, 0, 0.022], 14);
  m.pop();
  for (let i = 0; i < 14; i++) {
    /* twelve marks and two hands */ const a = i < 12 ? (i * Math.PI) / 6 : i === 12 ? -0.95 : -4.4;
    m.push().move(x, y, 0.029).rz(a);
    if (i < 12) m.mat(L.PLAIN, INK, t).face(-0.004, 0.1, 0.004, 0.122, 0);
    else m.mat(L.PLAIN, INK, t).face(-0.005, -0.01, 0.005, i === 12 ? 0.065 : 0.095, 0.002);
    m.pop();
  }
};
const mirror: Thing = (m, x, y, r, t) => {
  m.mat(L.PLAIN, pick(r, [0xb58a3e, 0x8e3a34, 0xd8d6cc].map(hex)), t).box(x - 0.17, y - 0.24, 0, x + 0.17, y + 0.24, 0.02, 1 | 2 | 4 | 8 | 16);
  m.mat(L.PLAIN, [138, 150, 156], t).tq(x - 0.145, y - 0.215, 0.022, x + 0.145, y - 0.215, 0.022, x + 0.145, y + 0.215, 0.022, x - 0.145, y + 0.215, 0.022);
  m.mat(L.PLAIN, [184, 194, 198], t).tq(x - 0.145, y - 0.1, 0.024, x + 0.02, y - 0.215, 0.024, x + 0.145, y - 0.1, 0.024, x - 0.1, y + 0.13, 0.024);
};
/** Switch, socket and the bill of the electricity company stuck behind the wire. */
const sockets: Thing = (m, x, y, _r, t) => {
  m.mat(L.PLANKS, [150, 120, 90], t).box(x - 0.13, y - 0.1, 0, x + 0.13, y + 0.1, 0.02, 1 | 2 | 4 | 8 | 16);
  m.mat(L.PLAIN, [226, 224, 214], t);
  for (const q of [-0.06, 0.06]) m.box(x + q - 0.042, y - 0.05, 0.02, x + q + 0.042, y + 0.05, 0.045, 1 | 2 | 4 | 8 | 16);
  m.mat(L.PLAIN, INK, t).rod(x + 0.1, y + 0.1, 0.012, x + 0.1, y + 0.75, 0.012, 0.007, 3);
};
export const THINGS: Thing[] = [calendar, dial, mirror, view, credit, sockets];
/** Meters in a row on a board, their wires going up to the ceiling at H. */
export function meters(m: MB, x: number, r: Rnd, t: number, H: number) {
  const n = 2 + ((r() * 3) | 0);
  m.mat(L.PLANKS, [142, 112, 84], t).box(x, 1.35, 0, x + n * 0.24 + 0.06, 1.85, 0.025, 1 | 2 | 4 | 8 | 16);
  for (let i = 0; i < n; i++) {
    const a = x + 0.05 + i * 0.24;
    m.mat(L.PLAIN, r() < 0.7 ? [92, 96, 98] : [206, 204, 194], t).box(a, 1.45, 0.025, a + 0.17, 1.72, 0.12, 1 | 2 | 4 | 8 | 16);
    m.mat(L.PLAIN, [222, 224, 220], t).face(a + 0.02, 1.6, a + 0.15, 1.69, 0.122);
    m.mat(L.PLAIN, [150, 40, 36], t).face(a + 0.05, 1.49, a + 0.12, 1.53, 0.122);
    m.mat(L.PLAIN, INK, t).rod(a + 0.085, 1.72, 0.05, a + 0.06 + r() * 0.05, H - 0.06, 0.04, 0.008, 3);
  }
}
/** Along a bare wall w long, from the door jamb on: goods the neighbour hangs out, a board with goods, papers, meters. */
export function dress(m: MB, w: number, r: Rnd, H: number, light: (x: number) => number) {
  const kinds = Object.keys(CELLS);
  for (let x = 0.25 + r() * 0.3; x < w - 0.7; ) {
    const l = Math.min(w - 0.15 - x, 0.9 + r() * 0.8),
      t = light(x + l / 2),
      g = m.glow,
      q = r();
    /* the lamps' light, as the walls have it */ m.glow = 150 + 46 * Math.min(1, t);
    if (q < 0.4 && l > 0.6) onHooks(m, pick(r, ['cloth', 'cloth', 'trims', 'beads', 'socks', 'hats', 'house', 'tools', 'yarn']), x, x + l, 1.95 + r() * 0.1, 0.01, r);
    else if (q < 0.62 && l > 0.6) {
      const kind = pick(r, kinds),
        C = CELLS[kind];
      for (const y of [1.22, 1.62]) {
        m.mat(L.PLANKS, [186, 152, 112], t).box(x, y, 0, x + l, y + 0.025, 0.2, 1 | 2 | 4 | 8 | 16);
        m.push().move(x + 0.03, y + 0.025, 0);
        const n = Math.max(1, Math.round(l / 0.5));
        for (let i = 0; i < n; i++) {
          C[(r() * C.length) | 0](m, r, l / n - 0.06, 0.32, 0.19);
          m.move(l / n, 0, 0);
        }
        m.pop();
      }
    } else if (q < 0.76) meters(m, x, r, t, H);
    else {
      let a = x + 0.2;
      for (let i = 0; i < 2 && a < x + l; i++, a += 0.55) pick(r, THINGS)(m, a, 1.62 + r() * 0.14, r, Math.min(1, t));
    }
    m.glow = g;
    x += l + 0.25 + r() * 0.5;
  }
}
