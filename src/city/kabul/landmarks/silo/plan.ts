/**
 * The Kabul Silo, Silo-e Markaz: granary, mill and bread factory of 1956 on Silo Road, built with Soviet help.
 * Ground plan: satellite picture of 16 December 2022 (Satellogic EarthView, 1 m, CC BY 4.0), its slant taken out; the row is 160.3 m long.
 * Bays and heights: cameras of two photographs worked out together with that plan, from the south-west (wikimapia.org/12166102, second picture)
 * and from the yard in the east (Jonathan Saruk, July 2012, gettyimages 159498401); they meet to about a third of a metre. How high the whole stands over
 * the ground is good to about 1.5 m, since bushes and sheds hide its foot; the shadow of the tower on the roof (14.5 m) fits. Looks: those two, the
 * other two of wikimapia, Pajhwok's of 2017 (pajhwok.com/?p=279283) and gettyimages 159498425. All looked at only.
 * The cells show no round fronts: the walls are flat, ochre between white piers.
 * Guesses: the north end, the tower's north side over the roof, windows low on its south side, the shape of the roofs, the mill's north side, its stone
 * storey in the east in detail, depth and posts of the loading roof. Left out on purpose: letters, flags, the coat of arms on the tower, holes of the war.
 * Own axes: s from the tower's south front to the north along the row, v from the west front to the east, y over the ground, in metres.
 */
import type { ByHand } from '../../../../world/valley/byhand';
export type P = [number, number];
/** the tower's south-west corner */
export const AT = { x: -1065.3, y: 29.6, z: 35.48 },
  TURN = (-7.89 * Math.PI) / 180;
const C = Math.cos(TURN),
  S = Math.sin(TURN);
export const toWorld = (s: number, v: number): P => [AT.x + v * C - s * S, AT.z - v * S - s * C];
/** breadth of the row, depth of the tower, from pier to pier, from block to block, half a pier and how far it stands out */
export const WIDE = 18.15,
  DEEP = 5.97,
  BAY = 3.48,
  GAP = 5.03,
  PIER = 0.45,
  OUT = 0.28;
/** floor of the gallery over the cells, its eaves, the tower's upper ledge, its parapet; a white block stands on every pier */
export const H = { gallery: 30.5, eaves: 34.5, ledge: 45.1, top: 48.85, knob: 1.05 };
/** The four blocks of cells from the tower on: first pier, bays; the last bay of the second and the fourth has no window. */
export const BLOCKS = [6, 10, 12, 12].reduce<{ s: number; n: number; blank: boolean }[]>((l, n, i) => {
  const a = l[i - 1];
  return [...l, { s: a ? a.s + a.n * BAY + GAP : DEEP, n, blank: i % 2 === 1 }];
}, []);
export const END = BLOCKS[3].s + 12 * BAY + PIER;
/** Piers of the tower's broad fronts (v) and of its narrow ones (s). */
export const PIERS = [PIER, 3.6, 7.25, 10.9, 14.55, WIDE - PIER],
  NARROW = [PIER, 1.5, 4.8, DEEP];
export const MILL = { s0: -45.05, s1: -13.65, v0: 4.4, v1: 15.1, band: 13.3, eaves: 20, /** middle of the first window from the north, and from one to the next */ first: -16, next: 2.46, n: 11 },
  HOUSE = { s0: -27.6, s1: -21.7, v0: 4.9, v1: 14.6, top: 24.2 },
  BRIDGE = { v0: 6.4, v1: 9.2, y0: 16.9, y1: 19.6 },
  DOCK = { s0: -29, s1: -14.2, v0: -2.6, y: 4.5 };
const box = (s0: number, s1: number, v0: number, v1: number) => [toWorld(s0, v0), toWorld(s0, v1), toWorld(s1, v1), toWorld(s1, v0)].flat();
export const SILO: ByHand[] = [
  { id: 'silo', p: box(-0.3, END + 0.3, -0.3, WIDE + 0.3) },
  { id: 'silo mill', p: box(MILL.s0 - 0.3, MILL.s1 + 0.3, MILL.v0 - 0.3, MILL.v1 + 0.5) },
  { id: 'silo yard', p: box(MILL.s1 + 0.3, -0.3, MILL.v0, WIDE), walk: true, grow: 0 },
  { id: 'silo dock', p: box(DOCK.s0, DOCK.s1, DOCK.v0, MILL.v0 - 0.3), walk: true, grow: 0 },
];
