/**
 * Ministries, banks and public houses of Kabul. Plain long ones: tools/geo/cities/kabul_blocks/offices.json on the kit of the campus. Special ones: a file each.
 * Pashtany Bank (bank.ts): the outline is OpenStreetMap's (w928046596, ODbL), its short front 26.5 m instead of 23.6 after the satellite picture of 29 October 2022 (Satellogic EarthView, CC BY 4.0).
 * Measured on a photo (commons.wikimedia.org/wiki/File:Pashtany_Bank_and_Kabul_Tower.jpg, looked at only) with the camera solved from that outline: bays, windows, storeys of 3.35 m,
 * eaves 15.2 m and roof 18.8 m above the street, good to about a metre. Guesses: the ground floor behind the boards of the photo, the back, the low annex in the north-west, what is on the roof.
 */
import type { ByHand } from '../../../../world/valley/byhand';
import type { Yard } from '../../../../world/valley/yard';
import type { P } from '../../../brick/mesh';
import { handsOf, yardsOf, type Site } from '../campus/site';
import SITE from './site.json';
export const SITES: Record<string, Site> = SITE;
/** South corner at the crossing; s runs north-west along the street, t north-east along the short front. */
const C: P = [4044, 567.8],
  S: P = [-0.5461, -0.8377],
  T: P = [0.8377, -0.5461];
export const at = (s: number, t: number): P => [C[0] + S[0] * s + T[0] * t, C[1] + S[1] * s + T[1] * t];
export const BANK = { y: 10.5, lo: 9.4, eave: 25.7, roof: 29.3, storey: 3.35, bay: 11.2, wing: 33.6, end: 43.6, short: 26.5, deep: 17.4, annex: 61.7 };
const B = BANK,
  outline = ([[0, 0], [0, B.short], [9.6, B.short], [9.6, B.deep], [35.9, B.deep], [35.9, 23.4], [46.6, 23.4], [46.6, B.deep], [B.annex, B.deep], [B.annex, 0]] as P[]).flatMap(([s, t]) => at(s, t));
export const HANDS: ByHand[] = [{ id: 'offices pashtany', p: outline, trees: 1.5 }, ...handsOf('offices', SITES)];
/** Paving along both fronts; its edge is a guess. */
const WALK = [at(-2.6, -2.6), at(-2.6, B.short), at(0, B.short), at(0, 0), at(B.annex, 0), at(B.annex, -2.6)].flat();
export const GROUNDS: Yard[] = [{ p: WALK, lay: [{ s: 'slab', p: [at(-2.6, -2.6), at(-2.6, B.short), at(0, B.short), at(0, -2.6)].flat() }, { s: 'slab', p: [at(0, -2.6), at(0, 0), at(B.annex, 0), at(B.annex, -2.6)].flat() }] }, ...yardsOf(SITES)];
