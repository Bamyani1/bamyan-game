/** Outlines of Kabul's hand-built places, in the city's metres: the map's own houses, walls, trees, poles and lamps are left out inside them (world/valley/byhand.ts). */
import { KIND } from '../../world/plots';
import type { ByHand } from '../../world/valley/byhand';
import { FUEL } from './fuel';
import { ARG } from './landmarks/arg/plan';
import { BABUR } from './landmarks/babur/plan';
import { HANDS as BALA } from './landmarks/bala/plan';
import * as IDGAH from './landmarks/idgah/plan';
import { GHAZI } from './landmarks/ghazi/plan';
import { GATES } from './landmarks/gates/plan';
import { HISSAR } from './landmarks/hissar/plan';
import { HANDS as MOSQUES } from './landmarks/mosques/plan';
import { HOZORI } from './landmarks/hozori/plan';
import { KOLOLA } from './landmarks/kolola/plan';
import { MAZANG } from './landmarks/mazang/plan';
import { OLDWALL } from './landmarks/oldwall/plan';
import { OUTLINES as CRAGS } from './landmarks/crags/plan';
import { STEPS } from './landmarks/steps/plan';
import { ASMAI } from './landmarks/asmai/plan';
import * as RAHMAN from './landmarks/rahman/plan';
import { AT, COURT, FRONT, HALL, toWorld } from './landmarks/khishti/plan';
import { SAKHI } from './landmarks/sakhi/plan';
import { HANDS as ZARNEGAR } from './landmarks/zarnegar/plan';
import { HANDS as CITYPARK } from './landmarks/citypark/plan';
import { HANDS as SHAHRNAW } from './landmarks/shahrnaw/plan';
import { SHAMSHIRA } from './landmarks/shamshira/plan';
import { SILO } from './landmarks/silo/plan';
import { SQUARES as TOWN_SQUARES } from './landmarks/squares/plan';
import { HANDS as CAMPUS } from './landmarks/campus/plan';
import { HANDS as SCHOOLS } from './landmarks/schools/plan';
import { TIMUR } from './landmarks/timur/plan';
import { HANDS as COLUMN } from './landmarks/column/plan';
import { HANDS as SERENA } from './landmarks/serena/plan';
import { HANDS as CITYCENTRE } from './landmarks/citycentre/plan';
import { HANDS as MANSIONS } from './landmarks/mansions/plan';
import { HANDS as RUSCENTRE } from './landmarks/ruscentre/plan';
import { HANDS as WEDDINGS } from './landmarks/weddings/plan';
import { HANDS as TOWERS } from './landmarks/towers/plan';
import { HANDS as SHAHRARA } from './landmarks/shahrara/plan';
/** the mosque and its court: even marble */
const KHISHTI: ByHand = {
  id: 'khishti',
  p: Array.from({ length: COURT.length / 2 }, (_, i) => toWorld(COURT[i * 2], COURT[i * 2 + 1])).flat(),
  walk: true,
  holy: 0.2,
  level: AT.y - 0.12,
  trees: 6,
};
const HALL_OF_IT: ByHand = {
  id: 'khishti hall',
  p: [[0, 0], [HALL.x, 0], [HALL.x, FRONT.z0], [FRONT.x, FRONT.z0], [FRONT.x, FRONT.z1], [HALL.x, FRONT.z1], [HALL.x, HALL.z], [0, HALL.z]].flatMap(([x, z]) => toWorld(x, z)),
};
/** The palace grounds and the offices round them: white, cream and light grey on the photos of 2013 from the clock tower's side. */
export const PALE = [[4085, -250, 4330, -290, 4700, -110, 4700, 330, 4420, 330, 4085, 150]];
/** The tower south of Id Gah: blue-green on the photo of 2013 over the mosque's roof, its west wall blue-grey on the satellite picture of 2022. */
export const GLAZED = [{ x: 5293, z: 996.5, tint: 0x4f8290 }];
/** Id Gah: its park as one even lawn, bare earth under terrace, drive and paved squares, then the house itself */
const { PARK, TERRACE, DRIVE, END, FROM, NOTCH, SQUARES, SQUARE, ACROSS, ALONG, NARROW, box } = IDGAH;
const ID_GAH: ByHand[] = [
  {
    id: 'idgah park',
    p: [[-6, -118.5], [-6, 118.5], [13.5, 118.5], [13.5, PARK.z1], [PARK.far(PARK.z1), PARK.z1], [PARK.far(PARK.z0), PARK.z0], [13.5, PARK.z0], [13.5, -118.5]].flatMap(([x, z]) => IDGAH.toWorld(x, z)),
    walk: true,
    level: IDGAH.AT.y + IDGAH.LAWN,
    soft: 1.7,
    grow: KIND.lawn,
  },
  ...[
    box(-6, 14.3, -TERRACE.z, TERRACE.z),
    box(12, 21, -13.5, 13.5),
    box(12, PARK.far(0), -DRIVE.z, DRIVE.z),
    ...[-1, 1].flatMap((s) => [...ACROSS.map(([z, t]) => box(13, PARK.far(s * z), s * z - t, s * z + t)), ...ALONG.map(([x, a, b]) => box(x - NARROW, x + NARROW, Math.min(s * a, s * b), Math.max(s * a, s * b)))]),
  ].map((p, i) => ({ id: `idgah bare ${i}`, p, walk: true, grow: 0 })),
  /* paved rings round a piece of lawn */ ...SQUARES.flatMap(([x, z]) =>
    [0, KIND.lawn].map((grow) => {
      const [a, b] = grow ? SQUARE.in : [SQUARE.x, SQUARE.z];
      return { id: 'idgah square', p: box(x - a, x + a, z - b, z + b), walk: true, grow };
    }),
  ),
  { id: 'idgah', holy: 0.6, p: [[-15.5, -END - 0.7], [NOTCH, -END - 0.7], [NOTCH, -IDGAH.FRONT - 0.7], [0.6, -IDGAH.FRONT - 0.7], [0.6, -FROM], [1.7, -FROM], [3.2, -8], [3.2, 8], [1.7, FROM], [0.6, FROM], [0.6, IDGAH.FRONT + 0.7], [NOTCH, IDGAH.FRONT + 0.7], [NOTCH, END + 0.7], [-15.5, END + 0.7]].flatMap(([x, z]) => IDGAH.toWorld(x, z)) },
];
/** Abdul Rahman mosque: lawn up to the park, bare earth under all that is paved, then the house itself */
const ABDUL_RAHMAN: ByHand[] = [
  { id: 'rahman grounds', p: RAHMAN.world(RAHMAN.GROUND), walk: true, level: RAHMAN.AT.y, soft: 6, grow: KIND.lawn, trees: 3 },
  ...[...RAHMAN.PAVED.map((q) => RAHMAN.box(...q)), ...RAHMAN.LANES.map((l) => RAHMAN.world(RAHMAN.lane(l).flat()))].map((p, i) => ({ id: `rahman bare ${i}`, p, walk: true, grow: 0 })),
  { id: 'rahman', p: RAHMAN.world(RAHMAN.HOUSE) },
  { id: 'rahman fence', p: RAHMAN.world(RAHMAN.FENCE.slice(0, -2)), walk: true, holy: 0 },
];
/** Pulled down for the Governorate flyover's round ramp and the side road to Joy Shir: bare on the municipality's photos of September and November 2026 (km.gov.af/?p=27742). The outline is good to about 5 m. */
const CLEARED: ByHand = {
  id: 'governorate clearing',
  p: [3280, -46, 3350, -1, 3425, 47, 3416, 62, 3392, 110, 3384, 128, 3388, 142, 3366, 140, 3352, 122, 3338, 106, 3316, 92, 3299, 78, 3289, 60, 3285, 36, 3283, 12, 3280, -14],
  walk: true,
  over: true,
  lay: 'free',
  grow: 0,
};
<<<<<<< HEAD
export const BYHAND: ByHand[] = [CLEARED, ...HOZORI, ...SHAHRNAW, ...CITYPARK, ...ARG, ...SHAMSHIRA, KHISHTI, HALL_OF_IT, ...ASMAI, ...HISSAR, ...ID_GAH, ...SAKHI, ...ABDUL_RAHMAN, ...TIMUR, ...BABUR, ...BALA, ...ZARNEGAR, ...GATES, ...GHAZI, ...KOLOLA, ...MAZANG, ...OLDWALL, ...CRAGS, ...STEPS, ...TOWN_SQUARES, ...SILO, ...FUEL, ...MOSQUES, ...COLUMN, ...SERENA, ...CITYCENTRE, ...MANSIONS, ...RUSCENTRE, ...WEDDINGS, ...SHAHRARA, ...TOWERS, ...CAMPUS];
=======
export const BYHAND: ByHand[] = [CLEARED, ...SCHOOLS, ...HOZORI, ...SHAHRNAW, ...CITYPARK, ...ARG, ...SHAMSHIRA, KHISHTI, HALL_OF_IT, ...ASMAI, ...HISSAR, ...ID_GAH, ...SAKHI, ...ABDUL_RAHMAN, ...TIMUR, ...BABUR, ...BALA, ...ZARNEGAR, ...GATES, ...GHAZI, ...KOLOLA, ...MAZANG, ...OLDWALL, ...CRAGS, ...STEPS, ...TOWN_SQUARES, ...SILO, ...FUEL, ...MOSQUES, ...COLUMN, ...SERENA, ...CITYCENTRE, ...MANSIONS, ...RUSCENTRE, ...WEDDINGS, ...SHAHRARA, ...CAMPUS];
>>>>>>> origin/next
