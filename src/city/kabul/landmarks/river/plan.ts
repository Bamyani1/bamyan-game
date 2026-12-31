/**
 * Kabul river between Deh Mazang and Pul-e Mahmud Khan, 3.7 km: walls on both sides and a nearly dry bed with a narrow stream.
 * Real: where walls and stream run, traced on the open satellite picture of December 2022 (tools/geo/cities/kabul_river.json); steep walls of stone, a low grey parapet with one pipe on short posts,
 * silt, gravel and rubbish in the bed: notes from videos of 2025 and 2026 (looked at only). A wall that would stand in the tar of a street was moved off it, by up to 8 m.
 * Guesses: how high the walls are (the ground of the map gives 3 to 5 m), that all of it looks like the stretches in the videos, how much water it has in spring, every stone and every bag.
 */
import type { Banks } from '../../../../world/valley/banks';
import type { P } from '../../../brick/mesh';
import data from '../../river.json';
export const RIVER = data as unknown as Banks,
  /** stations of a block */ RUN = 26,
  MID: P = [3600, 1000];
