/** Geometry of the cells of a finished layout: the town's worker and the villages' worker use it. */
import type { MB } from './mb';
import { NC, type Town } from './layout';
import { gate, house, wall } from './house';
import { unit } from './shop';
import { misc, pole } from './extras';
import { cover } from './street/cover';
import { along, walk } from './street/walk';
import { lane } from './street/sarai';
import { tent } from './street/tents';
import { faces } from './faces';
import { yardThing } from './yards/things';
import { BOOTH } from './street/tents_plan';
import { FAR, SITES } from './sites_build';
const COVER = new Set(['dalan', 'mats']),
  BIG = new Set(['teahouse', 'depot', 'garage', 'police', 'bridge', ...Object.keys(SITES)]);
/** span: cells per side merged into one mesh (1 for full detail). ex, ez: the cell number that the mesh carries for the detail mask, if it is another one. */
export function build(m: MB, T: Town, lod: number, cx: number, cz: number, span: number, ex = cx, ez = cz) {
  m.reset();
  m.rec = !lod;
  const parked: number[] = [],
    floors: number[] = [];
  const t = performance.now();
  for (let k = cz; k < cz + span; k++)
    for (let i = cx; i < cx + span; i++) {
      const c = T.out.cells.get(k * NC + i);
      if (!c) continue;
      m.cx = i - cx + ex;
      m.cz = k - cz + ez;
      const safe = (f: () => void) => {
        try {
          f();
        } catch (e) {
          console.error('town build', i, k, e);
        }
        m.weather();
        m.glow = 0;
        m.cast = 2;
        m.world();
      };
      if (lod < 2 && c.walks) {
        const turn = along(c.walks);
        for (const w of c.walks) safe(() => walk(m, w, T.m.tile!.x, T.m.tile!.z, turn, lod));
      }
      for (const h of c.houses) safe(() => house(m, h, T, lod));
      for (const w of c.walls) if (lod < 2 || w.k !== 4) safe(() => wall(m, w, T, lod));
      for (const g of c.gates) if (lod < 2) safe(() => gate(m, g, lod));
      for (const u of c.units) {
        const a = m.vn;
        safe(() => unit(m, u, T, lod));
        floors.push(a, m.vn, u.fy);
      }
      for (const o of c.misc) {
        m.cast = BIG.has(o.t) ? 2 : 1;
        if (lod < 2 || o.t === 'teahouse' || o.t === 'depot' || o.t === 'garage' || o.t === 'bridge' || o.a === BOOTH || FAR.has(o.t)) {
          const a = m.vn;
          safe(() => (COVER.has(o.t) ? cover(m, o, lod) : o.of ? lane(m, o, T, lod) : o.t === 'tent' ? tent(m, o, lod) : yardThing(m, o, T, lod) || misc(m, o, T, SITES[o.t] ? lod : Math.min(1, lod), parked)));
          /* a stall that goes home at night */ if (o.no) m.owned(a, o.no);
        }
        m.cast = 2;
      }
      for (const p of c.poles) if (lod < 2) safe(() => pole(m, p, lod));
    }
  const f = lod || !m.vn ? null : faces(m, T, floors),
    g = m.take();
  return { g, parked, covers: m.covers, faces: f, ms: performance.now() - t };
}
