import type { Game } from '../core/types';
/** How hard every fight of Sangar is. The missions are made for `normal`; the other two change it by these numbers, and nothing else has to be touched. */
export interface Hard {
  /** so many more aim at him at once */ most: number;
  /** × chance of a hit on him, × their seconds to notice and to shoot, × seconds between two hits */ hit: number; react: number; gap: number;
  /** × what a hit takes from him and his friends, × what an enemy can take */ harm: number; tough: number;
}
export const LEVELS = {
  easy: { most: -1, hit: 0.7, react: 1.35, gap: 1.4, harm: 0.7, tough: 0.85 },
  normal: { most: 0, hit: 1, react: 1, gap: 1, harm: 1, tough: 1 },
  hard: { most: 1, hit: 1.3, react: 0.75, gap: 0.75, harm: 1.25, tough: 1.15 },
} satisfies Record<string, Hard>;
export type Level = keyof typeof LEVELS;
declare module '../core/types' { interface Settings { /** how hard the fights are */ level?: Level } }
export const level = (g: Game): Hard => LEVELS[g.settings.level ?? 'normal'] ?? LEVELS.normal;
