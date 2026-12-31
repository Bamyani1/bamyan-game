import { stands } from '../core/later';
import type { Game } from '../core/types';
import type { HeroId } from '../game/sangar/info';
import { LEADS } from '../game/sangar/words';
import { TRAITS } from '../game/team/heroes';
import { cards } from './pick';
/** The page before a mission that more than one of the team may lead: a card for each who has joined, the one of last time in front. */
export function heroes(root: HTMLElement, g: Game, mission: { title: string; dari?: string }, list: HeroId[], last: HeroId, pick: (h: HeroId) => void, back: () => void) {
  cards(root, {
    head: ['Who leads?', 'کی پیش می‌رود؟'],
    sub: [mission.title, mission.dari],
    cards: list.map((k) => ({ id: 'lead-' + k, img: `${g.assets.base}ui/hero_${k}.jpg`, name: LEADS[k], role: TRAITS[k].role, can: TRAITS[k].can })),
    last: 'lead-' + last,
    dari: g.settings.dari,
    pick: (id) => pick(id.slice(5) as HeroId),
    back,
  });
}
/** Loads the portraits beforehand, so that no card stands there without a face. */
export const portraits = async (g: Game, list: HeroId[]) => {
  await stands;
  for (const k of list) new Image().src = `${g.assets.base}ui/hero_${k}.jpg`;
};
