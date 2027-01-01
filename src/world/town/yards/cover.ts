/** Roofs in their real colour, read from open 1 m pictures (tools/geo/city/roofs.py): which are of sheet metal and which are flat ones of mud or concrete follows from the colour. */
import { L, type MB, type RGB } from '../mb';
import type { House } from '../layout';
import { isMud, trim } from './shape';
export interface Cover {
  c: RGB;
  sheet: boolean;
}
/** null: nobody has seen it from above */
export function cover(H: House): Cover | null {
  if (H.roof === undefined || H.part) return null;
  const r = ((H.roof >> 10) & 31) << 3,
    g = ((H.roof >> 5) & 31) << 3,
    b = (H.roof & 31) << 3,
    lum = 0.3 * r + 0.59 * g + 0.11 * b;
  /* galvanised or white, blue, green, red: mud and dusty concrete are none of these */
  return { c: [r, g, b], sheet: (b >= r - 8 && lum > 84) || lum > 186 || g > r + 6 || (r > g * 1.32 && r - b > 40) };
}
/** Takes the colour of the roof, or `or` where it is not known. */
export function paint(m: MB, C: Cover | null, or: RGB, k = 1): MB {
  return C ? m.mat(C.sheet ? L.TIN : L.TOP, C.c, k) : m.mat(L.ROOF, or, k);
}
/** A roof of metal on four slopes: always where the colour shows metal on a free, low, four-cornered house, by rule where nobody has looked. */
export function hipped(H: House): boolean {
  if (H.p.length !== 8) return false;
  if (H.roof === undefined) return (H.k === 'civic' && H.s < 0.8) || (H.k === 'modern' && (H.s * 13.7) % 1 < 0.14);
  const w = Math.hypot(H.p[2] - H.p[0], H.p[3] - H.p[1]),
    d = Math.hypot(H.p[4] - H.p[2], H.p[5] - H.p[3]);
  return !isMud(H) && !trim(H) && H.k !== 'mosque' && H.h < 11 && Math.min(w, d) > 5 && Math.min(w, d) < 22 && !H.shops && cover(H)!.sheet && (H.s * 13.7) % 1 < (H.k === 'shop' ? 0.25 : 0.75);
}
