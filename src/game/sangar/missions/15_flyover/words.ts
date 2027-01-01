import type { Pair } from '../../../../core/read';
import { HERO, LEADS, THEM } from '../../words';
/** All that is spoken and shown in the trial at Kote Sangi. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0];
export type Said = [who: string, en: string];
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'The Foot of the Bridge',
  sub: ['Late afternoon at Kote Sangi. A post under the flyover.'],
  why: [`${THEM.Group} keeps a post at the foot of the Kote Sangi flyover and a gun pickup up on it. Take the post, then the bridge.`],
};
export const HINT: Pair = ['A first fight in Kabul: the post at the foot of the Kote Sangi flyover, and the gun pickup on its deck.'];
export const TALK = {
  look: [
    [SOHRAB, 'Five men on the strip between the lanes. The machine gun looks straight up this street.'],
    [ARMAN, 'And one walks at the mouth of the ramp. The traffic they let through.'],
    [ME, 'Two ways. Look at the sheet, then I say which.'],
  ] as Said[],
  street: [ME, 'Together, from here. Car to car, and keep low.'] as Said,
  side: [ME, 'You three keep the machine gun busy from here. I come out of the side street, into their flank.'] as Said,
  sideGo: [ARMAN, 'We shoot when you shoot.'] as Said,
  taken: [
    [SOHRAB, 'The post is ours.'],
    [OMID, 'They had a radio. Something heavy starts up on the bridge.'],
  ] as Said[],
  truck: [OMID, 'A gun pickup, up on the deck. It comes down the east lane.'] as Said,
  burnt: [SOHRAB, 'That was the pickup.'] as Said,
  over: [
    [SOHRAB, 'Nobody left up here.'],
    [ME, 'Then we know it. Up here they can be beaten.'],
  ] as Said[],
};
export const PLAN = {
  title: ['The post at the foot of the flyover'] as Pair,
  ask: ['How do we take it?'] as Pair,
  goal: [['Choose the way'], ['Read the sheet. Go to 1 or 2 and press {E}.']] as [Pair, Pair],
  key: ['Take this way'] as Pair,
  good: ['Good'] as Pair,
  bad: ['Price'] as Pair,
  ways: {
    street: {
      name: ['Down the street, together'],
      good: ['Arman, Sohrab and Omid beside you from the first shot.'],
      bad: ['The machine gun looks up this street.'],
    },
    side: {
      name: ['Out of the side street'],
      good: ['You come into their flank. The machine gun looks at your friends.'],
      bad: ['You are alone until the post falls.'],
    },
  } as Record<'street' | 'side', { name: Pair; good: Pair; bad: Pair }>,
  marks: { post: 'Post', you: 'You', side: 'Side street', bridge: 'Flyover' },
};
const men = (n: number) => `${n} ${n === 1 ? 'man' : 'men'}`;
export const GOAL = {
  post: (n: number): [Pair, Pair] => [[`Take the post at the foot of the flyover. ${men(n)} left`], ['The machine gunner hides behind his sandbags while he loads.']],
  ramp: [['Go up the ramp of the flyover'], ['The west lane leads up. Stay close to the wall.']] as [Pair, Pair],
  truck: (n: number): [Pair, Pair] => [
    [n ? `Stop the gun pickup and ${men(n)} on the deck` : 'Stop the gun pickup'],
    ['Shoot at the engine, or at the gunner when he stands up.'],
  ],
  deck: (n: number): [Pair, Pair] => [[`Clear the deck. ${men(n)} left`], ['They stand where the bridge is highest.']],
};
export const LABEL = { truck: ['Gun pickup'] as Pair, one: ['1'] as Pair, two: ['2'] as Pair, hold: ['Take him quietly'] as Pair };
export const NUDGE = {
  post: [SOHRAB, 'The post first. They stand on the strip between the lanes.'] as Said,
  deck: [OMID, 'Up the ramp. The pickup is still up there.'] as Said,
};
export const FACTS = { plan: ['Plan'] as Pair, quiet: ['Taken without a sound'] as Pair };
