/** What closes, frames and lights a shop front. Local frame as in shop.ts: x along the front, z towards the street. */
import { L, hex, pick, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { CAL, LAND, pic } from './kit';
import { G } from './atlas';
const GLASSY = new Set(['mobile', 'photo', 'jewel', 'pharmacy', 'books', 'toys', 'barber', 'solar']);
/** Shops with an aluminium front; the free way in is 1.25 m wide at the right. plan.ts makes the fixed part solid. */
export const glassy = (u: Unit) => u.open && !u.lite && GLASSY.has(u.trade) && (u.s * 91.7) % 1 < 0.6;
export function glassFront(m: MB, u: Unit, oh: number, ac: RGB) {
  const W = u.w - 0.2, X = W - 1.25, c: RGB = (u.s * 53) % 1 < 0.5 ? [186, 188, 186] : [92, 80, 66], b = (x0: number, y0: number, x1: number, y1: number, z = -0.05) => m.mat(L.METAL, c).box(x0, y0, z - 0.025, x1, y1, z + 0.025);
  m.glow = 60; b(0.2, 0, X, 0.42); b(0.2, oh - 0.5, W, oh - 0.44); b(0.2, oh - 0.05, W, oh); const n = Math.max(1, Math.round((X - 0.2) / 0.95)); for (let i = 0; i <= n; i++) { const x = 0.2 + ((X - 0.2) * i) / n; b(x - 0.025, 0, x + 0.025, oh); } b(W - 0.05, 0, W, oh);
  // faint stripe of paint and two stickers, so the pane is seen
  m.mat(L.PLAIN, ac).box(0.24, 0.98, -0.052, X - 0.03, 1.02, -0.046, 48); for (let i = 0; i < 2; i++) m.mat(L.PLAIN, i ? [214, 206, 184] : [150, 48, 40]).box(0.34 + i * 0.3, 1.5, -0.052, 0.54 + i * 0.3, 1.66, -0.045, 48);
  m.push().move(W - 0.02, 0, 0).ry(1.35); const d = (x0: number, y0: number, x1: number, y1: number) => m.mat(L.METAL, c).box(x0, y0, -0.02, x1, y1, 0.02); d(-1.1, 0.03, -1.03, oh - 0.55); d(-0.07, 0.03, 0, oh - 0.55); d(-1.1, 0.03, 0, 0.4); d(-1.1, oh - 0.62, 0, oh - 0.55); d(-1.1, 0.98, 0, 1.04); m.pop(); m.glow = 0;
}
/** Roller shutter that is let down to y, with its rail and handle. */
export function halfShutter(m: MB, w: number, y: number, oh: number, ac: RGB) { m.glow = 30; m.mat(L.SHUTTER, ac).tq(0.2, y, -0.06, w - 0.2, y, -0.06, w - 0.2, oh, -0.06, 0.2, oh, -0.06); m.mat(L.SHUTTER, ac, 0.5).tq(w - 0.2, y, -0.07, 0.2, y, -0.07, 0.2, oh, -0.07, w - 0.2, oh, -0.07); m.mat(L.METAL, [150, 150, 148]).box(0.2, y - 0.03, -0.09, w - 0.2, y + 0.05, -0.03); m.box(w / 2 - 0.12, y + 0.08, -0.05, w / 2 + 0.12, y + 0.1, -0.02); for (const x of [0.2, w - 0.24]) m.box(x, 0, -0.09, x + 0.04, oh, -0.03); m.glow = 0; }
/** Tarpaulin tied between the wall and two poles; it sags in the middle and the edges flap. */
export function tarp(m: MB, u: Unit, oh: number, lod: number) {
  const w = u.w, c = pick(() => (u.s * 17.9) % 1, [0x3a6a96, 0x8f8464, 0x4e7a66, 0xa89a78, 0x6f7f8c].map(hex)), y0 = oh - 0.02, y1 = oh - 0.42, d = 1.9, nx = lod ? 1 : 6, nz = lod ? 1 : 4, Y = (a: number, b: number) => y0 + (y1 - y0) * b - (lod ? 0 : 0.2 * Math.sin(Math.PI * b) * (0.55 + 0.45 * Math.sin(Math.PI * a)) + 0.035 * Math.sin(a * 23 + u.s * 9) * b);
  m.glow = 60; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i / nx, b = (i + 1) / nx, p = j / nz, q = (j + 1) / nz, x0 = w * a, x1 = w * b, z0 = 0.03 + d * p, z1 = 0.03 + d * q; m.mat(L.CLOTH, c, 0.92).tq(x0, Y(a, q), z1, x1, Y(b, q), z1, x1, Y(b, p), z0, x0, Y(a, p), z0); m.mat(L.CLOTH, c, 0.62).tq(x1, Y(b, q) - 0.008, z1, x0, Y(a, q) - 0.008, z1, x0, Y(a, p) - 0.008, z0, x1, Y(b, p) - 0.008, z0); }
  if (!lod) { for (const [x, l] of [[0.06, 0.05], [w - 0.06, -0.05]]) { m.mat(L.WOOD, [225, 205, 180]).rod(x + l, -0.02, 1.93, x, y1 + 0.12, 1.93, 0.035, 6, 0.028); m.mat(L.PLAIN, [190, 180, 158]).rod(x, y1 + 0.08, 1.93, x + l, 0.02, 2.0, 0.006, 3); } } m.glow = 0;
}
/** Small things on the wall over the sign: spout, stovepipe through the wall, tube light, brackets under the beam. */
export function trim(m: MB, u: Unit, r: Rnd, oh: number, top: number) {
  const w = u.w, s = (u.s * 211) % 1; if (s < 0.45) { const x = 0.3 + r() * (w - 0.6), y = top - 0.36; m.mat(L.METAL, [132, 124, 112]).box(x - 0.06, y, -0.1, x + 0.06, y + 0.015, 0.62, 63); for (const q of [-0.06, 0.05]) m.box(x + q, y, -0.1, x + q + 0.01, y + 0.07, 0.62, 63); }
  if (s > 0.62) { const x = s > 0.8 ? 0.22 : w - 0.22; m.mat(L.METAL, [104, 98, 92]).rod(x, oh + 0.3, -0.05, x, oh + 0.3, 0.2, 0.055, 8); m.rod(x, oh + 0.26, 0.2, x, top + 0.65, 0.2, 0.055, 8); m.lathe(x, top + 0.68, 0.2, [0.11, 0, 0.02, 0.07, 0, 0.08], 8); for (const y of [oh + 0.9, top - 0.1]) m.rod(x - 0.07, y, 0.2, x + 0.07, y, 0.2, 0.062, 6); }
  if (u.open && s > 0.25) { const g = m.glow, z = 0.42, y = oh - 0.12, c: RGB = s > 0.75 ? [120, 235, 170] : s > 0.6 ? [255, 120, 110] : [236, 245, 255]; m.mat(L.PLAIN, [196, 194, 186]).box(w * 0.22, y + 0.03, z - 0.03, w * 0.78, y + 0.07, z + 0.03, 63); m.mat(L.EMIT, c).glow = 140; m.box(w * 0.23, y, z - 0.014, w * 0.77, y + 0.028, z + 0.014, 63); m.glow = g; }
  if (u.awn === 3 || (u.style === 0 && u.awn < 3)) { const y = oh - 0.36; m.mat(L.WOOD, [236, 214, 182]); for (const x of u.last ? [0.08, w - 0.08] : [0.08]) { m.box(x - 0.24, y - 0.1, 1.79, x + 0.24, y - 0.03, 1.91, 63); m.rod(x, y - 0.55, 1.85, x + 0.33, y - 0.05, 1.85, 0.025, 5); if (x > 0.3) m.rod(x, y - 0.55, 1.85, x - 0.33, y - 0.05, 1.85, 0.025, 5); } }
  // paper on closed shutters and sewn patches on cloth roofs
  if (!u.open && s > 0.3) { const z = -0.07, x = 0.4 + r() * (w - 1.5); pic(m, G.PAPERS, x, 1.15, x + 0.42, 1.6, z, ...(s > 0.6 ? LAND : CAL), 0.8); if (s > 0.7) pic(m, G.SMALL, x + 0.5, 1.25, x + 0.78, 1.62, z, 0.1, 0, 0.2, 0.5, 0.75); }
  if (u.awn === 2 || u.awn >= 4) return; if (u.awn < 2) for (let i = 0; i < 3; i++) { const x = 0.3 + r() * (w - 0.8), t = 0.25 + r() * 0.5; const Y = (q: number) => oh + 0.08 - (q / 1.95) * 0.4 + 0.012, c: RGB = pick(r, [[120, 74, 48], [150, 146, 138], [92, 104, 112]] as RGB[]); if (i < 2) { const z = 0.3 + r() * 1.1; m.mat(L.CORR, c).tq(x, Y(z + t), z + t, x + 0.5, Y(z + t), z + t, x + 0.5, Y(z), z, x, Y(z), z); } else m.mat(L.STONE, [200, 186, 164]).box(x, Y(1) - 0.02, 0.95, x + 0.2, Y(1) + 0.1, 1.12, 63); }
}
