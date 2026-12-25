/** What closes, frames and lights a shop front. Local frame as in shop.ts: x along the front, z towards the street. */
import { L, hex, pick, type MB, type RGB, type Rnd } from '../mb';
import type { Unit } from '../layout';
import { CAL, LAND, pic } from './kit';
import { G } from './atlas';
/** Sold from an open front. */ const RAW = new Set(['greens', 'butcher', 'kebab', 'bakery', 'hardware', 'plastic', 'pots']);
const GLASSY = new Set(['mobile', 'photo', 'jewel', 'pharmacy', 'books', 'toys', 'barber', 'solar']);
/** Shops with an aluminium front; the free way in is 1.25 m wide at the right. plan.ts makes the fixed part solid. */
export const glassy = (u: Unit) => u.open && (u.of ? !RAW.has(u.trade) && (u.s * 91.7) % 1 < (GLASSY.has(u.trade) ? 0.85 : 0.45) : !u.lite && GLASSY.has(u.trade) && (u.s * 91.7) % 1 < 0.6);
/** Paint of the steel shutters and frames of a big city: most stay bare metal. */
const STEEL = [0xa9acab, 0x9c9a92, 0xb4b8b8, 0x7f8f98, 0x5f8296, 0x6f7f68, 0x8a6650, 0xa9acab].map(hex);
export const steel = (u: Unit) => STEEL[Math.floor(((u.s * 61.3) % 1) * STEEL.length)];
/** Rolled up shutter in its box over the opening, with the rails at both sides. */
export function rolled(m: MB, w: number, oh: number, c: RGB, lod: number) { m.mat(L.SHUTTER, c).quad(0.1, oh - 0.06, 0.24, w - 0.1, oh - 0.06, 0.24, w - 0.1, oh + 0.26, 0.24, 0.1, oh + 0.26, 0.24, 0, 0, (w - 0.2) / 1.2, 0.27); m.mat(L.METAL, c, 0.9).box(0.1, oh - 0.06, 0, w - 0.1, oh + 0.27, 0.235, 1 | 2 | 4 | 8); if (lod) return; for (const x of [0.13, w - 0.2]) m.box(x, 0, 0, x + 0.07, oh, 0.06, 1 | 2 | 16); }
export function glassFront(m: MB, u: Unit, oh: number, ac: RGB) {
  const W = u.w - 0.2, X = W - 1.25, c: RGB = (u.s * 53) % 1 < 0.5 ? [186, 188, 186] : [92, 80, 66], b = (x0: number, y0: number, x1: number, y1: number, z = -0.05) => m.mat(L.METAL, c).box(x0, y0, z - 0.025, x1, y1, z + 0.025);
  m.glow = 60; b(0.2, 0, X, 0.42); b(0.2, oh - 0.5, W, oh - 0.44); b(0.2, oh - 0.05, W, oh); const n = Math.max(1, Math.round((X - 0.2) / 0.95)); for (let i = 0; i <= n; i++) { const x = 0.2 + ((X - 0.2) * i) / n; b(x - 0.025, 0, x + 0.025, oh); } b(W - 0.05, 0, W, oh);
  // faint stripe of paint and two stickers, so the pane is seen
  m.mat(L.PLAIN, ac).box(0.24, 0.98, -0.052, X - 0.03, 1.02, -0.046, 48); for (let i = 0; i < 2; i++) m.mat(L.PLAIN, i ? [214, 206, 184] : [150, 48, 40]).box(0.34 + i * 0.3, 1.5, -0.052, 0.54 + i * 0.3, 1.66, -0.045, 48);
  m.push().move(W - 0.02, 0, 0).ry(1.35); const d = (x0: number, y0: number, x1: number, y1: number) => m.mat(L.METAL, c).box(x0, y0, -0.02, x1, y1, 0.02); d(-1.1, 0.03, -1.03, oh - 0.55); d(-0.07, 0.03, 0, oh - 0.55); d(-1.1, 0.03, 0, 0.4); d(-1.1, oh - 0.62, 0, oh - 0.55); d(-1.1, 0.98, 0, 1.04); m.pop(); m.glow = 0;
}
/** Roller shutter that is let down to y, with its rail and handle. */
export function halfShutter(m: MB, w: number, y: number, oh: number, ac: RGB) { m.glow = 30; m.mat(L.SHUTTER, ac).tq(0.2, y, -0.06, w - 0.2, y, -0.06, w - 0.2, oh, -0.06, 0.2, oh, -0.06); m.mat(L.SHUTTER, ac, 0.5).tq(w - 0.2, y, -0.07, 0.2, y, -0.07, 0.2, oh, -0.07, w - 0.2, oh, -0.07); m.mat(L.METAL, [150, 150, 148]).box(0.2, y - 0.03, -0.09, w - 0.2, y + 0.05, -0.03); m.box(w / 2 - 0.12, y + 0.08, -0.05, w / 2 + 0.12, y + 0.1, -0.02); for (const x of [0.2, w - 0.24]) m.box(x, 0, -0.09, x + 0.04, oh, -0.03); m.glow = 0; }
/** Small things on the wall over the sign: spout, stovepipe through the wall, tube light, brackets under the beam. */
export function trim(m: MB, u: Unit, r: Rnd, oh: number, top: number) {
  const w = u.w, s = (u.s * 211) % 1; if (s < 0.45 && !u.of) { const x = 0.3 + r() * (w - 0.6), y = top - 0.36; m.mat(L.METAL, [132, 124, 112]).box(x - 0.06, y, -0.1, x + 0.06, y + 0.015, 0.62, 63); for (const q of [-0.06, 0.05]) m.box(x + q, y, -0.1, x + q + 0.01, y + 0.07, 0.62, 63); }
  if (s > 0.62 && !u.of) { const x = s > 0.8 ? 0.22 : w - 0.22; m.mat(L.METAL, [104, 98, 92]).rod(x, oh + 0.3, -0.05, x, oh + 0.3, 0.2, 0.055, 8); m.rod(x, oh + 0.26, 0.2, x, top + 0.65, 0.2, 0.055, 8); m.lathe(x, top + 0.68, 0.2, [0.11, 0, 0.02, 0.07, 0, 0.08], 8); for (const y of [oh + 0.9, top - 0.1]) m.rod(x - 0.07, y, 0.2, x + 0.07, y, 0.2, 0.062, 6); }
  if (u.open && s > 0.25) { const g = m.glow, z = 0.42, y = oh - 0.12, c: RGB = s > 0.75 ? [120, 235, 170] : s > 0.6 ? [255, 120, 110] : [236, 245, 255]; m.mat(L.PLAIN, [196, 194, 186]).box(w * 0.22, y + 0.03, z - 0.03, w * 0.78, y + 0.07, z + 0.03, 63); m.mat(L.EMIT, c).glow = 140; m.box(w * 0.23, y, z - 0.014, w * 0.77, y + 0.028, z + 0.014, 63); m.glow = g; }
  // notices pasted on the pier
  if (s > 0.35 && s < 0.7) { const y = 1.25 + r() * 0.35; pic(m, G.PAPERS, 0.02, y, 0.18, y + 0.21, 0.016, ...(s > 0.5 ? LAND : CAL), 0.82); if (s > 0.55) pic(m, G.PAPERS, 0.03, y - 0.27, 0.17, y - 0.05, 0.014, ...(s > 0.6 ? CAL : LAND), 0.7); }
  // paper on closed shutters
  if (!u.open && s > 0.3) { const z = -0.07, x = 0.4 + r() * (w - 1.5); pic(m, G.PAPERS, x, 1.15, x + 0.42, 1.6, z, ...(s > 0.6 ? LAND : CAL), 0.8); if (s > 0.7) pic(m, G.SMALL, x + 0.5, 1.25, x + 0.78, 1.62, z, 0.1, 0, 0.2, 0.5, 0.75); }
}
