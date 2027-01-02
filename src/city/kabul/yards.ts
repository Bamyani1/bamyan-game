/** Kabul's grounds laid out by hand (world/valley/yard.ts). */
import type { Yard } from '../../world/valley/yard';
import { FORECOURTS } from './fuel';
import { YARDS as ARG } from './landmarks/arg/plan';
import { YARDS as BABUR } from './landmarks/babur/plan';
import { GROUNDS as BALA, wood } from './landmarks/bala/plan';
import { GATE_YARDS } from './landmarks/gates/plan';
import { GROUNDS as SAKHI } from './landmarks/sakhi/plan';
import { GROUNDS as GHAZI } from './landmarks/ghazi/plan';
import { GROUNDS as ZARNEGAR } from './landmarks/zarnegar/plan';
import { GROUNDS as MOSQUES } from './landmarks/mosques/plan';
import { PLANTED } from './landmarks/squares/plan';
import { GROUNDS as CITYPARK, kept } from './landmarks/citypark/plan';
import { GROUNDS as SHAHRNAW } from './landmarks/shahrnaw/plan';
import { GROUNDS as CAMPUS } from './landmarks/campus/plan';
import { GROUNDS as SCHOOLS } from './landmarks/schools/plan';
import PINES from './pines.json';
import { CORNER, world } from './landmarks/rahman/plan';
import { PARK as TIMUR } from './landmarks/timur/plan';
import { GROUNDS as COLUMN } from './landmarks/column/plan';
import { GROUNDS as CITYCENTRE } from './landmarks/citycentre/plan';
import { GROUNDS as SERENA } from './landmarks/serena/plan';
import { GROUNDS as MANSIONS } from './landmarks/mansions/plan';
import { GROUNDS as RUSCENTRE } from './landmarks/ruscentre/plan';
import { GROUNDS as WEDDINGS } from './landmarks/weddings/plan';
import { GROUNDS as TOWERS } from './landmarks/towers/plan';
import { GROUNDS as SHAHRARA } from './landmarks/shahrara/plan';
/** The planted hills, tree by tree (tools/geo/city/green.py). */
const HILLS: Yard[] = PINES.filter((o) => o.id !== 'shahrnaw').map(({ id, p, trees }) => ({ p, trees: id === 'baghbala' ? wood(trees) : trees }));
<<<<<<< HEAD
export const YARDS: Yard[] = [...SHAHRNAW, ...CITYPARK, ...HILLS, ...ARG, ...SAKHI, TIMUR, ...BABUR, ...BALA, ...ZARNEGAR, ...GATE_YARDS, ...GHAZI, ...PLANTED.map((y) => (y.trees ? { ...y, trees: kept(y.trees) } : y)), ...FORECOURTS, ...MOSQUES, ...COLUMN, ...SERENA, ...CITYCENTRE, ...MANSIONS, ...RUSCENTRE, ...WEDDINGS, ...SHAHRARA, ...TOWERS, { p: world(CORNER), lay: [{ s: 'slab', p: world(CORNER) }] }, ...CAMPUS];
=======
export const YARDS: Yard[] = [...SHAHRNAW, ...CITYPARK, ...HILLS, ...ARG, ...SAKHI, TIMUR, ...BABUR, ...BALA, ...ZARNEGAR, ...GATE_YARDS, ...GHAZI, ...PLANTED.map((y) => (y.trees ? { ...y, trees: kept(y.trees) } : y)), ...FORECOURTS, ...MOSQUES, ...COLUMN, ...SERENA, ...CITYCENTRE, ...MANSIONS, ...RUSCENTRE, ...WEDDINGS, ...SHAHRARA, { p: world(CORNER), lay: [{ s: 'slab', p: world(CORNER) }] }, ...CAMPUS, ...SCHOOLS];
>>>>>>> origin/next
