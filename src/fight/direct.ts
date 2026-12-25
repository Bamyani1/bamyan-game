import type { Game } from '../core/types';
/** What the camera and the clock do with a fight: a push with a blow, a slow moment, its start and its end. */
export class Direct {
  constructor(readonly g: Game) {}
  init() {}
  update(_dt: number) {}
  /** After everybody is posed, before the picture. */ late(_dt: number) {}
}
