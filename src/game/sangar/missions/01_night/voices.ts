import type { Person } from '../../../../actors/person';
import type { V3, VoiceSet, VoiceWay } from '../../../../core/types';
import type { Run } from '../../../run';
import type { Man } from '../../guards';
import { V } from '../../noise';
import { AFTER, GOAL as DOOR_GOAL, STORE_SAY, TAKE } from './door_words';
import { EMPTY, HANDS, MEN_SAY, SAY as LANE } from './lane_words';
import { ALONE_SAY, BRIDGE, CALL, CAVES, GOAL, HALT, YARD } from './open_words';
import { LIST_SAY, PATROL_SAY, SAY as PATROL } from './patrol_words';
import { KAKA, SAY as STREET } from './street_words';
import { ONWARD, STREET_SAY } from './street_talk';
import { GOAL as OLD } from './words';
import { HOUSE, STORE, from as inside } from './door_place';
/** Which file belongs to which line, and whose mouth it comes from. The files carry the numbers of the script: public/assets/audio/voice/s01/<number>.m4a. To change a line put another file in its place (docs/voices.md). */
type Said = readonly unknown[];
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
const all: [Said | string, string, VoiceWay][] = [
  [GOAL.bread[2], '1', 'low'],
  [YARD.slow, '2', 'low'],
  [YARD.law, '3', 'radio'],
  [YARD.all, '3a', 'radios'],
  [YARD.what, '4', 'low'],
  [GOAL.look[2], '5', 'low'],
  [YARD.trucks, '6', 'whisper'],
  [YARD.roof, '6a', 'whisper'],
  [CALL.gate, '8', 'phone'],
  [CALL.calm, '10', 'phone'],
  [CALL.open, '10a', 'phone'],
  [GOAL.run[2], '13', 'talk'],
  [CAVES, '14', 'shout'],
  [GOAL.corner[2], '15', 'low'],
  [GOAL.trucks[2], '16', 'whisper'],
  [HALT.road, '16a', 'shout'],
  [HALT.now, '16b', 'whisper'],
  [HALT.there, '16c', 'shout'],
  [HALT.saw, '16d', 'talk'],
  [HALT.village, '16e', 'talk'],
  [HALT.inside, '16f', 'whisper'],
  [GOAL.road[2], '17', 'low'],
  [BRIDGE.sock, '27', 'talk'],
  [BRIDGE.stand, '28', 'talk'],
  [BRIDGE.see, '18', 'whisper'],
  [GOAL.river[2], '19', 'whisper'],
  [BRIDGE.go, '20', 'whisper'],
  [ALONE_SAY, '20a', 'low'],
  [GOAL.shallow[2], '22', 'whisper'],
  [BRIDGE.thanks, '22a', 'low'],
  [OLD.bazaar[2], '33', 'talk'],
  [STREET_SAY.water, '34', 'shout'],
  [STREET_SAY.radio, '34a', 'radio'],
  [KAKA.help, '35', 'shout'],
  [STREET.beam[2]!, '36', 'shout'],
  [KAKA.beam, '37', 'talk'],
  [KAKA.glasses, '38a', 'low'],
  [KAKA.legs, '38b', 'talk'],
  [KAKA.three, '38c', 'low'],
  [KAKA.father, '38d', 'low'],
  [KAKA.ask, '38e', 'low'],
  [STREET.rifle[2]!, '41', 'low'],
  [KAKA.back, '43a', 'low'],
  [ONWARD[2]!, '43b', 'low'],
  [PATROL_SAY.read, '44a', 'talk'],
  [PATROL_SAY.have, '44b', 'talk'],
  [PATROL_SAY.why, '44c', 'talk'],
  [PATROL_SAY.long, '44d', 'talk'],
  [PATROL_SAY.low, '44e', 'whisper'],
  [PATROL.past[2]!, '44f', 'whisper'],
  [PATROL_SAY.too, '44g', 'whisper'],
  [PATROL.list[2]!, '44h', 'low'],
  [LIST_SAY.mine, '44i', 'low'],
  [LIST_SAY.crossed, '44j', 'whisper'],
  [PATROL.on[2]!, '44', 'low'],
  [MEN_SAY.voice, '45a', 'door'],
  [MEN_SAY.order, '45', 'talk'],
  [MEN_SAY.young, '45b', 'talk'],
  [MEN_SAY.old, '45c', 'talk'],
  [MEN_SAY.tired, '46', 'talk'],
  [LANE.lamp[2]!, '47', 'whisper'],
  [MEN_SAY.shot, '48', 'shout'],
  [MEN_SAY.dark, '49', 'shout'],
  [MEN_SAY.look, '50', 'talk'],
  [MEN_SAY.who, '51', 'shout'],
  [MEN_SAY.come, '51a', 'shout'],
  [LANE.men[2]!, '52', 'whisper'],
  [EMPTY, '53', 'low'],
  [MEN_SAY.dog, '54', 'shout'],
  [HANDS, '54a', 'whisper'],
  [TAKE.hands, '55', 'talk'],
  [TAKE.spelled, '56', 'talk'],
  [TAKE.not, '57', 'talk'],
  [TAKE.who, '58', 'low'],
  [TAKE.roof, '59', 'low'],
  [TAKE.marble, '59a', 'whisper'],
  [TAKE.key, '60', 'talk'],
  [TAKE.wolf, '61', 'shout'],
  [DOOR_GOAL.glasses[2], '62', 'whisper'],
  [STORE_SAY.lens, '62a', 'low'],
  [DOOR_GOAL.key[2], '63', 'whisper'],
  [STORE_SAY.call, '63a', 'door'],
  [STORE_SAY.me, '64', 'low'],
  [STORE_SAY.shout, '65', 'shout'],
  [DOOR_GOAL.mate[2], '66', 'low'],
  [AFTER.locked, '67', 'talk'],
  [AFTER.who, '68', 'low'],
  [AFTER.dark, '69', 'low'],
  [AFTER.see, '70', 'low'],
  [AFTER.bring, '71', 'low'],
  [AFTER.many, '71a', 'low'],
  [AFTER.none, '71b', 'low'],
  [AFTER.start, '71c', 'low'],
  ...CALLS,
];
type At = () => V3 | null;
/** Who says it, when it is not Arman. */
const people = (m: Run, file: string): Person | V3 | undefined => {
  const id = (k: string) => m.people.get(k) as unknown as Person | undefined,
    man = (i: number, l = m.data.lane?.men as Man[] | undefined) => l?.[i]?.n as unknown as Person | undefined,
    next = (l: (Person | undefined)[]) => {
      const p = m.g.player.position;
      return l.filter((q): q is Person => !!q && !q.gone && !q.down).sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p))[0];
    },
    shops = m.data.patrol?.men as Man[] | undefined,
    crew = [0, 1, 3].flatMap((i) => [id(`crew${i}0`), id(`crew${i}1`)]);
  switch (file) {
    case '14':
      return id('son');
    case '16a':
      return next(crew);
    case '16c':
    case '16d':
      return id('crew21');
    case '16e':
      return m.cars
        .get('column2')
        ?.position.clone()
        .setY(m.cars.get('column2')!.position.y + 1.8);
    case '27':
    case '28':
      return id(file === '27' ? 'bridge0' : 'bridge1');
    case '34':
      return id('shopkeeper');
    case '44a':
    case '44c':
      return man(0, shops);
    case '44b':
    case '44d':
      return man(1, shops);
    case '44g':
      return shops?.find((k) => k.n.caught)?.n as unknown as Person | undefined;
    case '45a':
      return V(HOUSE.x, m.g.world.floorAt(HOUSE.x, HOUSE.z) + 1.5, HOUSE.z);
    case '45':
    case '45c':
      return man(0);
    case '45b':
    case '46':
    case '50':
      return man(1) ?? man(0);
    case '51':
    case '51a':
      return next(((m.data.lane?.men ?? []) as Man[]).map((k) => k.n as unknown as Person));
    case '55':
    case '57':
    case '59':
      return m.data.door?.qa;
    case '56':
    case '60':
      return m.data.door?.en;
    case '63a': {
      const p = inside(STORE, -0.6, 0);
      return V(p.x, m.g.world.floorAt(STORE.x + 1, STORE.z) + 1.4, p.z);
    }
  }
  return undefined;
};
const mouth =
  (q: { rig: Person['rig'] | null; position: V3 }): At =>
  () =>
    q.rig ? q.rig.bone('Head', V()) : V(q.position.x, q.position.y + 1.6, q.position.z);
/** The voices of this night, for this try. */
export const voices = (m: Run): VoiceSet => ({
  base: m.g.assets.base + 'audio/voice/s01/',
  lines: all.map(([l, file, way]) => (typeof l === 'string' ? ['*', l, file, way] : [l[0] as string, l[1] as string, file, way])),
  from: (file, who) => {
    if (file === '3' || file === '34a') return () => (m.data.radio as V3 | undefined) ?? null;
    if (file === '3a') return ((m.data.houses ?? []) as V3[]).map((p) => () => p);
    const q = /^(35|36|37|38.|41|43a)$/.test(file)
      ? (m.people.get('kaka') as unknown as Person)
      : /^(65|67|68|70|71a|71c)$/.test(file)
        ? (m.people.get('mate') as unknown as Person)
        : people(m, file);
    if (!q) return mouth(m.g.player as unknown as Person);
    if (!('position' in q)) return () => q;
    /* his mouth moves with it, also when nobody knows his name */ for (const o of m.people.values() as unknown as Iterable<Person>)
      if (o.said === who) o.said = '';
    q.said = who;
    return mouth(q);
  },
});
