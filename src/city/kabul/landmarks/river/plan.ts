/**
 * Kabul river between Deh Mazang and Pul-e Mahmud Khan, 3.7 km: walls on both sides and a nearly dry bed with a narrow stream.
 * Real: where walls and stream run, traced on the open satellite picture of December 2022 (tools/geo/cities/kabul_river.json); steep walls of stone, a low grey parapet with one pipe on short posts,
 * silt, gravel and rubbish in the bed: notes from videos of 2025 and 2026 (looked at only). A wall that would stand in the tar of a street was moved off it, by up to 8 m.
 * The north wall along City Park (from above the trees hide it) was moved by hand in river.json, by up to 13 m, to five metres past the park's edge on OpenStreetMap: writing the file again with the tool would put it back into the park.
 * Guesses: how high the walls are (the ground of the map gives 3 to 5 m), that all of it looks like the stretches in the videos, how much water it has in spring, every stone and every bag, and where stairs lead down to the bed
 * (one about every 500 m on each side, so that nobody who climbs or falls in is caught).
 */
import type { Banks } from '../../../../world/valley/banks';
import type { P } from '../../../brick/mesh';
import data from '../../river.json';
export const RIVER = data as unknown as Banks,
  /** stations of a block */ RUN = 26,
  MID: P = [3600, 1000];
/** A stair goes down along the wall from the end of the piece after station i; c: 0 left wall, 4 right wall. */
export const stairsAt = (i: number, c: 0 | 4) => {
  if ((i + (c ? 65 : 0)) % 130 !== 47) return false;
  for (let k = i - 4; k < i + 4; k++) if (!RIVER.at[k] || RIVER.at[k][11] || RIVER.at[k][c + 3] < 2) return false;
  return true;
};
