/** Builds the pieces of the brick sights and their pictures beside the game. */
import { draw } from './pictures';
import type { Built, Lod } from './mesh';
import { divide, type Parts } from '../../core/parts';
export type Cut = Built & { parts: Parts };
<<<<<<< HEAD
export type SightId = 'arg' | 'asmai' | 'babur' | 'ghazi' | 'hissar' | 'hozori' | 'kolola' | 'mazang' | 'oldwall' | 'river' | 'steps' | 'timur' | 'bala' | 'intercon' | 'zoo' | 'campus' | 'squares' | 'crags' | 'column' | 'serena' | 'citycentre' | 'mansions' | 'ruscentre' | 'weddings' | 'shahrara' | 'towers' | 'university' | 'polytechnic';
=======
export type SightId = 'schools' | 'arg' | 'asmai' | 'babur' | 'ghazi' | 'hissar' | 'hozori' | 'kolola' | 'mazang' | 'oldwall' | 'river' | 'steps' | 'timur' | 'bala' | 'intercon' | 'zoo' | 'campus' | 'squares' | 'crags' | 'column' | 'serena' | 'citycentre' | 'mansions' | 'ruscentre' | 'weddings' | 'shahrara' | 'university' | 'polytechnic';
>>>>>>> origin/next
const SIGHTS: Record<SightId, () => Promise<{ build(b: never, l: Lod): Built }>> = {
  arg: () => import('../kabul/landmarks/arg/shape'),
  asmai: () => import('../kabul/landmarks/asmai/shape'),
  babur: () => import('../kabul/landmarks/babur/shape'),
  bala: () => import('../kabul/landmarks/bala/palace'),
  intercon: () => import('../kabul/landmarks/bala/hotel'),
  ghazi: () => import('../kabul/landmarks/ghazi/shape'),
  hissar: () => import('../kabul/landmarks/hissar/shape'),
  hozori: () => import('../kabul/landmarks/hozori/shape'),
  kolola: () => import('../kabul/landmarks/kolola/shape'),
  mazang: () => import('../kabul/landmarks/mazang/shape'),
  steps: () => import('../kabul/landmarks/steps/shape'),
  river: () => import('../kabul/landmarks/river/shape'),
  oldwall: () => import('../kabul/landmarks/oldwall/shape'),
  timur: () => import('../kabul/landmarks/timur/shape'),
  zoo: () => import('../kabul/landmarks/gates/zoo'),
  campus: () => import('../kabul/landmarks/gates/campus'),
  squares: () => import('../kabul/landmarks/squares/shape'),
  university: () => import('../kabul/landmarks/campus/university'),
  polytechnic: () => import('../kabul/landmarks/campus/polytechnic'),
  schools: () => import('../kabul/landmarks/schools/shape'),
  column: () => import('../kabul/landmarks/column/shape'),
  serena: () => import('../kabul/landmarks/serena/shape'),
  citycentre: () => import('../kabul/landmarks/citycentre/shape'),
  mansions: () => import('../kabul/landmarks/mansions/shape'),
  ruscentre: () => import('../kabul/landmarks/ruscentre/shape'),
  weddings: () => import('../kabul/landmarks/weddings/shape'),
  towers: () => import('../kabul/landmarks/towers/shape'),
  shahrara: () => import('../kabul/landmarks/shahrara/shape'),
  crags: () => import('../kabul/landmarks/crags/shape'),
};
export type Ask = { id: number; job: 'pictures' } | { id: number; job: 'build'; sight: SightId; block: string; lod: Lod };
/** Metres of a square; only squares in view and at the right distance are drawn. */
const CELL = 24;
function squares(d: Built): Cut {
  const w = Math.ceil((d.box[3] - d.box[0]) / CELL) + 1,
    h = Math.ceil((d.box[5] - d.box[2]) / CELL) + 1,
    n = d.idx.length / 3,
    key = new Uint16Array(n);
  for (let t = 0; t < n; t++) {
    let x = 0,
      z = 0;
    for (let k = 0; k < 3; k++) {
      const v = d.idx[t * 3 + k] * 3;
      x += d.pos[v] / 3;
      z += d.pos[v + 2] / 3;
    }
    /* a face right on the edge of the box comes out a hair before it */ key[t] =
      Math.max(0, Math.floor((z - d.box[2]) / CELL)) * w + Math.max(0, Math.floor((x - d.box[0]) / CELL));
  }
  const r = divide(d.pos, d.idx, [d.idx.length], key, w * h);
  return { ...d, idx: r.i, parts: r.parts };
}
onmessage = async (e: MessageEvent<Ask>) => {
  const q = e.data;
  try {
    if (q.job === 'pictures') {
      const r = draw();
      postMessage({ id: q.id, r }, { transfer: [r.col.buffer, r.nor.buffer] });
    } else {
      const r = squares((await SIGHTS[q.sight]()).build(q.block as never, q.lod));
      postMessage(
        { id: q.id, r },
        {
          transfer: [
            r.pos.buffer,
            r.nor.buffer,
            r.uv.buffer,
            r.k.buffer,
            r.w.buffer,
            r.idx.buffer,
            r.parts.start.buffer,
            r.parts.count.buffer,
            r.parts.box.buffer,
            r.parts.key.buffer,
            r.parts.group.buffer,
          ],
        },
      );
    }
  } catch (x) {
    postMessage({ id: q.id, err: String((x as Error).stack ?? x) });
  }
};
