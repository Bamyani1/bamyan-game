/**
 * The stone tower on the roundabout of Deh Mazang, about 100 years old.
 * Place: the satellite picture of December 2022 (Satellogic EarthView, 1 m, CC BY 4.0) shows it and its shadow. Shape: the municipality's photo of July 2022
 * (km.gov.af/?p=9449, looked at only), measured by the people in it (1.7 m). The text says 6 m, which fits its lower storey to the cornice; photo and
 * shadow both give 9.5 to 10 m for the whole. Guesses: the four sides that the photo does not show, the turn (about 10 degrees), the inside.
 * Left out: the sign, the spike's banner, scaffolds.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { P } from '../../../brick/mesh';
import type { ShrubKind } from '../../../shrub';
export const AT = { x: 1976.1, y: 16.9, z: 1483 },
  /** one corner looks this way, radians from the south against the clock */ TURN = -0.95,
  /** corner to middle: lower storey, upper storey */ LOW = 2.31,
  HIGH = 1.8,
  /** the planted ring round it, to the painted kerb */ RING = 6.4;
export const corner = (i: number, r: number): P => [AT.x + Math.sin(TURN + (i * Math.PI) / 3) * r, AT.z + Math.cos(TURN + (i * Math.PI) / 3) * r];
export const MAZANG: ByHand[] = [{ id: 'mazang', p: Array.from({ length: 6 }, (_, i) => corner(i, 2.95)).flat() }];
/** Low shrubs and roses in the ring, as on the photo; their places are a rule. */
export const SHRUBS: [number, number, number, number, ShrubKind][] = Array.from({ length: 44 }, (_, i) => {
  const a = i * 2.399963,
    r = 4 + 1.9 * Math.sqrt(((i * 7) % 44) / 44);
  return [AT.x + Math.sin(a) * r, AT.y + 0.12, AT.z + Math.cos(a) * r, 0.35 + ((i * 5) % 7) / 22, i % 3 ? 'bush' : 'rose'];
});
