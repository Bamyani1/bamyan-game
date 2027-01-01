/** Houses on Kabul's hillsides: below the floor of the map's outline further floors with windows step down to the ground, instead of one tall foot of stone. Floors and doors down there are by rule, no picture shows them house by house. */
import { here } from '../../../city';
import { L } from '../mb';
import { isMud } from './shape';
import { isTall } from './hotel';
import type { Edge } from '../house';
import type { House, Town } from '../layout';
export interface Under {
  /** floors below H.y */ n: number;
  /** height of each */ h: number;
  /** up to here the foot is stone */ foot: number;
}
const M = 2.4; // shortest wall with windows
export const onSlope = (H: House) => !!here?.commerce && !!H.t && !H.part && !H.glass && !H.shops && H.walk === undefined && !/^(mosque|construction|ruined|shop)$/.test(H.k) && !isMud(H) && !isTall(H);
/** Adds the openings of the lower floors to the walls. */
export function under(H: House, T: Town, edges: Edge[]): Under | undefined {
  if (!onSlope(H)) return;
  const at = (e: Edge, x: number, out: number) => T.height(e.x + e.ax * x - e.az * out, e.z + e.az * x + e.ax * out);
  let low = 1e9,
    best = -1,
    most = 0,
    deep = 0;
  edges.forEach((e, i) => {
    let s = 0;
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const y = at(e, e.l * t, 0.4);
      s += y / 5;
      low = Math.min(low, y);
    }
    const d = H.y - s;
    if (e.l < M || (i < 30 && H.blind & (1 << i))) return;
    const q = d * Math.min(e.l, 12) * (i === H.fe ? 1.3 : 1);
    if (q > most) (most = q), (best = i), (deep = d);
  });
  const foot = Math.min(H.y - 0.02, low + 0.35 + ((H.s * 71.3) % 1) * 0.5);
  if (best < 0 || deep < 1.9) return H.y - H.lo > 2.6 || H.t === 'T04' ? { n: 0, h: 0, foot } : undefined;
  const n = Math.max(1, Math.round(deep / 3)),
    h = Math.max(2.25, Math.min(3.4, deep / n));
  edges.forEach((e, i) => {
    if (e.l < M || (i < 30 && H.blind & (1 << i))) return;
    const main = i === best,
      c = Math.max(1, Math.floor((e.l - 0.7) / 2.5)),
      st = e.l / c;
    if (main || i === H.fe) {
      /* the way in lies at the ground now */ const up = e.ops.findIndex((o) => o.t === 'd');
      if (up >= 0 && H.y - at(e, (e.ops[up].x0 + e.ops[up].x1) / 2, 0.4) > 1.2) e.ops[up] = { ...e.ops[up], x0: e.ops[up].x0 - 0.15, x1: e.ops[up].x1 + 0.15, y0: e.ops[up].y0 + 0.85, t: 'w' };
    }
    let door = false;
    for (let f = n; f > 0; f--)
      for (let k = 0; k < c; k++) {
        const x = st * (k + 0.5),
          y = H.y - h * f,
          g = Math.max(at(e, x, 0.4), at(e, x - 0.5, 0.4), at(e, x + 0.5, 0.4)),
          q = (H.s * 919.3 + i * 0.37 + f * 0.61 + k * 0.173) % 1;
        if (main && !door && k >= ((c / 3) | 0) && Math.abs(y - g) < 1.1 && g + 2.1 < y + h - 0.1) {
          const y0 = Math.max(y, g + 0.05);
          e.ops.push({ x0: x - 0.52, x1: x + 0.52, y0, y1: y0 + 2, t: 'd', lit: 0 });
          door = true;
          continue;
        }
        const w = Math.min(st - 0.9, 1.15 + q * 0.4) / 2,
          y0 = y + 0.85,
          y1 = Math.min(y0 + 1.3, y + h - 0.35);
        if (w < 0.35 || y1 - y0 < 0.6 || y0 < g + 0.4 || q > (main ? 0.92 : 0.5)) continue;
        e.ops.push({ x0: x - w, x1: x + w, y0, y1, t: 'w', lit: q * 2.2 < 1 ? 110 + q * 300 : 0, win: q < 0.3 ? L.WINCASE : undefined });
      }
  });
  return { n, h, foot };
}
