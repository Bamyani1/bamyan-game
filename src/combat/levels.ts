import type { Game } from '../core/types';
/** How hard every fight of Sangar is. The missions are made for `normal`; the other two change it by these numbers, and nothing else has to be touched. */
export interface Hard {
  /** so many more aim at him at once */ most: number;
  /** × chance of a hit on him, × their seconds to notice and to shoot, × seconds between two hits */ hit: number;
  react: number;
  gap: number;
  /** × what a hit takes from him and his friends, × what an enemy can take */ harm: number;
  tough: number;
  /** × chance that a shot of a friend hits, and how many of all enemies in a fight the friends may bring down: 0.25 = one in four */ mates: number;
  ends: number;
}
export const LEVELS = {
  easy: { most: -1, hit: 0.7, react: 1.35, gap: 1.4, harm: 0.7, tough: 0.85, mates: 1.25, ends: 0.25 },
  normal: { most: 0, hit: 1, react: 1, gap: 1, harm: 1, tough: 1, mates: 1, ends: 0.25 },
  hard: { most: 1, hit: 1.3, react: 0.75, gap: 0.75, harm: 1.25, tough: 1.15, mates: 0.85, ends: 0.2 },
} satisfies Record<string, Hard>;
export type Level = keyof typeof LEVELS;
declare module '../core/types' {
  interface Settings {
    /** how hard the fights are */ level?: Level;
  }
}
export const level = (g: Game): Hard => LEVELS[g.settings.level ?? 'normal'] ?? LEVELS.normal;
