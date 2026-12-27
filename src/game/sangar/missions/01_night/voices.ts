import type { Person } from '../../../../actors/person';
import type { V3, VoiceSet, VoiceWay } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Man } from '../../guards';
import { V } from '../../noise';
import { HOUSE, STORE, from as inside } from './door_place';
import { SCRIPT, type No } from './script';
/** Which file belongs to which line, and whose mouth it comes from: public/assets/audio/voice/s01/<number of the script>.m4a. To change a line put another file in its place (docs/voices.md). */
/** What the men call to each other in a fight, in every mission: src/combat/calls.ts. */
export const CALLS: [string, string, VoiceWay][] = [
  ["Who's there?", '72', 'talk'],
  ['Is that the relief?', '73', 'talk'],
  ['Quiet. Listen.', '74', 'low'],
  ['There! By the truck!', '75', 'shout'],
  ['There! Spread out!', '76', 'shout'],
  ['Where did he go?', '77', 'talk'],
  ['He was right there.', '78', 'talk'],
  ['Lost him. Eyes open!', '79', 'talk'],
  ['Stay where you are!', '80', 'shout'],
  ['Nobody leaves this truck!', '81', 'shout'],
  ['Wait. Let him come.', '82', 'low'],
  ["He's down! He's down!", '83', 'shout'],
  ['They got the sergeant!', '84', 'shout'],
  ['Sergeant? Sergeant!', '85', 'talk'],
  ['Look under the truck.', '86', 'talk'],
  ['You look under the truck.', '87', 'talk'],
  ['My boots are wet, and he sits somewhere dry.', '88', 'talk'],
  ['They said pay comes on Thursday. Which Thursday?', '89', 'talk'],
  ["I can't feel my fingers.", '90', 'talk'],
  ['Then use your eyes.', '91', 'talk'],
  ['Who tells the Commander we found nothing?', '92', 'low'],
  ['Shine it over there. Not in my face!', '93', 'talk'],
  ['Gone. Write down: all quiet.', '94', 'talk'],
  ['It was a dog. Write down: a dog.', '95', 'talk'],
];
/** Who says it: somebody, or the place it comes from. Arman, when nobody else is found. */
export function speaker(m: Run, k: No): Person | V3 | null {
  const g = m.g,
    id = (q: string) => (m.people.get(q) as unknown as Person | undefined) ?? null,
    lane = ((m.data.lane?.men ?? []) as Man[]).map((q) => q.n as unknown as Person),
    shops = ((m.data.patrol?.men ?? []) as Man[]).map((q) => q.n as unknown as Person),
    up = (l: Person[]) => l.filter((q) => !q.gone && !q.down),
    next = (l: Person[]) => up(l).sort((a, b) => a.position.distanceTo(g.player.position) - b.position.distanceTo(g.player.position))[0] ?? null,
    one = (l: Person[], i: number) => (l[i] && !l[i].gone && !l[i].down ? l[i] : next(l)),
    truck = (q: string, h: number) => {
      const c = m.cars.get(q);
      return c ? c.position.clone().setY(c.position.y + h) : null;
    },
    door = (d: typeof HOUSE, back: number) => {
      const p = inside(d, -back, 0);
      return V(p.x, g.world.floorAt(d.x + 1, d.z) + 1.4, p.z);
    };
  if (SCRIPT[k].who === SCRIPT['1.1'].who) return g.player as unknown as Person;
  switch (k) {
    case '1.2':
      return (m.data.radio as V3 | undefined) ?? null;
    case '1.3':
    case '1.5':
    case '2.7':
    case '2.9':
      return id('son');
    case '3.2':
    case '3.4':
    case '3.6':
    case '3.x':
      return id('crew21');
    case '3.3':
    case '3.5':
    case '3.7':
      return truck('column2', 1.8);
    case '3.8':
      return truck('column4', 1.6);
    case '4.1':
    case '4.3':
    case '4.6':
    case '4.x':
      return id('bridge0');
    case '4.2':
    case '4.4':
    case '4.7':
      return id('bridge1');
    case '5.1':
      return id('shopkeeper');
    case '6.1':
    case '6.3':
    case '6.5':
      return one(shops, 0);
    case '6.2':
    case '6.4':
    case '6.6':
      return one(shops, 1);
    case '6.8':
      return (m.data.begs as Person | undefined) ?? null;
    case '7.1':
      return door(HOUSE, 0.4);
    case '7.x':
      return next(lane);
    case '7.2':
    case '7.4':
    case '7.6':
    case '7.8':
    case '7.10':
    case '7.12':
      return one(lane, 0);
    case '7.3':
    case '7.5':
    case '7.7':
    case '7.11':
      return one(lane, 1);
    case '8.2':
    case '8.8':
      return (m.data.door?.en as Person | undefined) ?? null;
    case '8.3':
    case '8.5':
    case '8.7':
      return (m.data.door?.qa as Person | undefined) ?? null;
    case '8.9':
      return (m.data.door?.men[0] as Person | undefined) ?? null;
    case '9.1':
    case '9.3':
      return door(STORE, 0.6);
  }
  return id(/^9/.test(k) ? 'mate' : 'kaka');
}
const mouth = (q: Person) => () => (q.rig ? q.rig.bone('Head', V()) : V(q.position.x, q.position.y + 1.6, q.position.z));
/** The voices of this night, for this try. */
export const voices = (m: Run): VoiceSet => ({
  base: m.g.assets.base + 'audio/voice/s01/',
  lines: [
    ...Object.entries(SCRIPT).map(([k, l]) => [l.who, l.text, k, l.way] as [string, string, string, VoiceWay]),
    ...CALLS.map((l) => ['*', ...l] as [string, string, string, VoiceWay]),
  ],
  from: (file, who) => {
    const q = file in SCRIPT ? speaker(m, file as No) : null;
    if (!q) return mouth(m.g.player as unknown as Person);
    if (!('position' in q)) return () => q;
    /* his mouth moves with it, also when nobody knows his name */ if (q !== (m.g.player as unknown)) {
      for (const o of m.people.values() as unknown as Iterable<Person>) if (o.said === who) o.said = '';
      q.said = who;
    }
    return mouth(q);
  },
});
