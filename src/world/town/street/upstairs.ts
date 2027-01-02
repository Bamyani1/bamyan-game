/** Boards on the upper floors, over the doors of schools and offices and on the roofs of markets. */
import type { Edge } from '../house';
import type { House } from '../layout';
import { L, type MB } from '../mb';
import { floorsOf, isTall } from '../yards/hotel';
import { LIT, board, topOf } from './board';
import { outOf } from './facade';
import type { Business } from './commerce';
export interface Sign {
  /** wall, middle along it, floor (0: over the door), width */ e: number;
  x: number;
  f: number;
  w: number;
  b: Omit<Business, 'step'>;
  /** the big one of a market, a mall or a hotel */ big?: boolean;
}
export function boards(m: MB, H: House, E: Edge[], lod: number) {
  const n = isTall(H) ? floorsOf(H) : H.h > 5 ? 2 : 1,
    fh = H.h / n,
    OUT = outOf(H) + 0.02,
    top = H.y + H.h;
  m.seed = (H.s * 255) | 1;
  for (const s of H.boards!) {
    if (s.b.bare === 'none') continue;
    const e = E[s.e],
      w = Math.min(s.w, e.l - 0.3),
      x = Math.max(w / 2 + 0.15, Math.min(e.l - w / 2 - 0.15, s.x)),
      q = (H.s * 977 + s.x * 3.7 + s.f * 1.3) % 1;
    let y0: number,
      h: number,
      z = OUT,
      roof = false;
    if (s.big) {
      h = Math.min(1.9, Math.max(1, w * 0.2));
      roof = n < 4;
      y0 = roof ? top + 0.35 : H.y + fh * Math.min(s.f + 1, n) - 0.3;
      z = roof ? 0.05 : OUT + 0.1;
    } else if (s.f) {
      h = Math.min(0.62, w * 0.3);
      y0 = H.y + fh * Math.min(s.f, n - 1) + 0.32;
      /* over the boards of the shops below */ if (s.f === 1) for (const u of H.shops?.find((q) => q.e === s.e)?.bays ?? []) if (u.biz && Math.abs((u.x - e.x) * e.ax + (u.z - e.z) * e.az + u.w / 2 - x) < (u.w + w) / 2) y0 = Math.max(y0, u.fy + topOf(u) + 0.05);
    } else {
      h = Math.min(1, w * 0.28);
      y0 = Math.min(Math.max(H.y, e.g) + 2.45, top - h * 0.6);
    }
    if (lod > 1 && h < 0.5) continue;
    m.frame(e.x, 0, e.z, e.ax, e.az);
    board(m, s.b, x - w / 2, y0, x + w / 2, y0 + h, z, lod, q, s.big ? 190 : s.b.brand ? LIT : q < 0.4 ? 120 : 0);
    if (!roof || lod > 1) continue;
    m.mat(L.METAL, [112, 114, 114]);
    if (lod) m.box(x - w / 2, y0, z - 0.1, x + w / 2, y0 + h, z - 0.08, 32);
    else {
      m.box(x - w / 2, y0, z - 0.1, x + w / 2, y0 + h, z - 0.08, 32);
      for (let a = x - w / 2 + 0.3; a < x + w / 2; a += 1.4) {
        m.rod(a, top - 0.1, z - 0.12, a, y0 + h, z - 0.12, 0.03, 4);
        m.rod(a, y0 + h * 0.8, z - 0.12, a, top, z - 1.1, 0.02, 4);
      }
    }
  }
  m.world();
}
