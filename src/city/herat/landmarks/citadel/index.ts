/** The citadel of Herat in the game. It is never damaged, and nobody fights inside. */
import type { Game, System } from '../../../../core/types'; import { sight } from '../../../brick/sight'; import { BLOCKS, MID } from './shape';
export const create = (g: Game): System => sight(g, { id: 'citadel', blocks: BLOCKS, mid: MID, spots: { citadel_gate: [-849, 1845.5, 3, Math.PI / 2], citadel_court: [-800, 1851, 3, 0], citadel_terrace: [-812, 1800, 12, 0], citadel_lane: [-747, 1849, 10, Math.PI / 2], citadel_high: [-700, 1860, 15, 0], citadel_walk: [-706, 1830.5, 22, Math.PI] } });
