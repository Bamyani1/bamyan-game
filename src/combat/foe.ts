import { enemy, rank } from '../actors/people';
import type { Person } from '../actors/person';
import type { Game } from '../core/types';
import { KINDS, type Kind } from './kinds';
import type { Join } from './mind';
import { soldier } from './soldier';
import type { Soldier, SoldierSpec } from './types';
export { KINDS, type Kind };
/** Only what he looks like, for whoever makes his own person: `g.npcs.spawn({ ...look('runner', i), x, z, id })`. The same i, the same man. */
export const look = (kind: Kind, i = 0) => rank(KINDS[kind].rank, i);
/** Makes a man of this type of somebody who is there already. What `o` names goes before the row. */
export const arm = (g: Game, person: Person, kind: Kind, o: Partial<SoldierSpec> = {}, join: Join = {}): Soldier => {
  const { gun, health, skill, press, grenades } = KINDS[kind];
  return soldier(g, person, { side: 'them', id: person.id, gun, health, skill, press, grenades, ...o, kind }, join);
};
type Stage<W, R> = Parameters<typeof enemy<W, R>>[0] & { g: Game };
/** The whole man on the stage of a mission: `foe(m, 'gunner', 0, at, { id: 'hill_gun', post, squad: 'hill' })`. His person is `.person`. */
export const foe = <W, R>(
  m: Stage<W, R>,
  kind: Kind,
  i: number,
  at: W,
  o: Partial<Omit<SoldierSpec, 'kind'>> & Join & { name?: string; anim?: string; yaw?: number } = {},
): Soldier => {
  const { name, anim, yaw, squad, leader, round, ...spec } = o,
    health = spec.health ?? KINDS[kind].health,
    n = enemy(m, spec.id ?? kind + i, KINDS[kind].rank, i, at, { name, anim, yaw, health });
  return arm(m.g, n as unknown as Person, kind, spec, { squad, leader, round });
};
