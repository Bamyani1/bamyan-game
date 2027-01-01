/** The pieces of each place, for the game and for tools/qa/khishti.mjs. */
import type { Lod, Mesh } from '../khishti/mesh';
import { shrine } from './fazl';
import { built } from './houses';
import * as khatam from './khatam';
import { wazir, yaqub } from './small';
export const PARTS: Record<string, ((lod: Lod) => Mesh)[]> = {
  khatam: [khatam.mosque, khatam.court, khatam.university],
  yaqub: [yaqub],
  wazir: [wazir],
  fazl: [shrine],
  murad0: [built(0)],
  murad1: [built(1)],
  murad2: [built(2)],
  murad3: [built(3)],
};
export const sightOf = (id: string) => PARTS[id];
