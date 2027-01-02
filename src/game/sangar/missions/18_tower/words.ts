import type { Pair } from '../../../../core/read';
import { HERO, LEADS, TAKEN, THEM } from '../../words';
/** All that is spoken and shown in The Glass Tower. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0],
  FARHAD = TAKEN.name,
  AIR = 'Their radio';
export type Said = [who: string, en: string];
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'The Glass Tower',
  sub: ['Dusk in Shahr-e Naw. One room on a roof watches the whole city.'],
  why: [`${THEM.Group} watches Kabul through thousands of street cameras and has cut its mobile internet. Both are run from one room on top of the glass tower. Take that room.`],
};
export const HINT: Pair = ['Take the room on top of the glass tower: cameras off, internet on, then down the glass by rope.'];
export const TALK = {
  brief: [
    [FARHAD, 'Every street camera in Kabul ends in one room on that roof. The block on the phones too.'],
    [ARMAN, 'Eighteen floors of glass. And a camera up there that sees whoever comes over the edge.'],
    [ME, 'Then the drone goes first. I fly it, you watch the street.'],
  ] as Said[],
  blind: [FARHAD, 'Their roof camera sees nothing but paint now.'] as Said,
  heard: [OMID, 'One of them has heard it. Get it away from him!'] as Said,
  shot: [ARMAN, 'They shot it down. Now they know that somebody is coming.'] as Said,
  empty: [FARHAD, 'The battery is gone. It will not fly again today.'] as Said,
  back: (n: number, blind: boolean): Said => [FARHAD, `${n ? `${n} of their men are on your sheet` : 'No man is on your sheet'}, and the roof camera ${blind ? 'is blind' : 'still sees'}.`],
  ways: [ME, 'Three ways up. Look at the sheet, then I say which.'] as Said,
  cradle: [ME, 'The cradle. Arman, Omid, with me. Farhad comes up by the lift when the room is ours.'] as Said,
  lift: [ME, 'The goods lift, all four of us. Read the pass before he takes it out of my hand.'] as Said,
  line: [ME, 'The south end. Arman and I go up the line. You two come by the lift when the room is ours.'] as Said,
  knock: [ARMAN, 'Not in the gust. It knocks us against the glass.'] as Said,
  lamp: [OMID, 'A lamp at the parapet. Keep still.'] as Said,
  seen: [ARMAN, 'He has seen us. They will be waiting up there.'] as Said,
  passed: [SOHRAB, 'He believed it. The lift is ours.'] as Said,
  failed: [ARMAN, 'He does not believe it. Guns!'] as Said,
  pull: [FARHAD, 'The drone has the thin line round the tank up there. Pull the rope through with it.'] as Said,
  top: [ARMAN, 'On the roof. The glass room is in the north-east corner.'] as Said,
  topWarned: [ARMAN, 'They are ready for us. Stay behind the stair houses.'] as Said,
  taken: [
    [ARMAN, 'The room is ours.'],
    [FARHAD, 'Give me three minutes at that desk. Nobody touches me until the bar is full.'],
  ] as Said[],
  start: [FARHAD, 'It runs. The cameras go dark street by street.'] as Said,
  half: [FARHAD, 'Half of the city is blind to them now.'] as Said,
  most: [FARHAD, 'The phones come back first in the west. A little longer.'] as Said,
  full: [FARHAD, 'A hundred. Every camera is dead and every phone has a net.'] as Said,
  down: [OMID, 'Farhad is down! The bar stands still!'] as Said,
  wave: { stairs: [AIR, 'The stairs in the north-west. They come up now.'] as Said, lift: [AIR, 'The lift in the south. They come up now.'] as Said },
  soon: { stairs: [AIR, 'Next group by the stairs, north-west.'] as Said, lift: [AIR, 'Next group by the lift, south.'] as Said },
  lied: [AIR, 'Wrong floor? Back down, all of you!'] as Said,
  early: (n: number): Said => [FARHAD, `We are at ${n} percent. If we go now, the rest of the city stays watched. Press again to go.`],
  go: [ME, 'To the rope. All of you, over the edge after me.'] as Said,
  hang: [SOHRAB, 'The whole yard films that patrol. They only want to get away.'] as Said,
  lights: [OMID, 'Look down. The phones.'] as Said,
  over: [
    [SOHRAB, 'Get in. Look at the street: everybody has a phone in the hand.'],
    [ME, 'Now they film the patrols. Let them watch that.'],
  ] as Said[],
  overPart: (n: number): Said[] => [
    [SOHRAB, 'Get in. Some streets have their phones back.'],
    [ME, `${n} percent. The rest of Kabul they still watch.`],
  ],
};
export const PLAN = {
  title: ['The glass tower'] as Pair,
  ask: ['How do we get up?'] as Pair,
  goal: [['Choose the way up'], ['Read the sheet. Go to 1, 2 or 3 and press {E}.']] as [Pair, Pair],
  key: ['Take this way'] as Pair,
  good: ['Good'] as Pair,
  bad: ['Price'] as Pair,
  ways: {
    cradle: { name: ["The window cleaners' cradle"], good: ['Nobody sees it. Arman and Omid come up with you.'], bad: ['Slow. You stop for every gust and every lamp.'] },
    lift: { name: ['The goods lift, with a forged pass'], good: ['Fast, and all four of you stand on the roof together.'], bad: ['One check at the goods door. A wrong answer warns the roof.'] },
    line: { name: ['Up the blind south end, on a line'], good: ['No check, no lamp. Nobody looks down that wall.'], bad: ['Only you and Arman take the room.'] },
  } as Record<'cradle' | 'lift' | 'line', { name: Pair; good: Pair; bad: Pair }>,
  roof: { cam: 'Camera', room: 'Room', blind: 'blind', sees: 'sees', men: (n: number) => `Guards seen: ${n}`, front: 'Glass front', south: 'South end', goods: 'Goods door' },
};
/** What stands on the forged pass, and the one thing the man at the goods door asks when he has it in his hand. */
export const PASS = {
  title: 'Service pass',
  rows: [
    ['Firm', 'Shamal Lift Service'],
    ['Work', 'Goods lift 2, brake test'],
    ['Order', '4417'],
    ['Signed', 'Duty officer, night'],
  ] as [string, string][],
  asks: [
    { q: 'Which lift?', a: ['Goods lift 2', 'Goods lift 1', 'The passenger lift'] },
    { q: 'Your order number?', a: ['4417', '4471', '7414'] },
    { q: 'Which firm sends you?', a: ['Shamal Lift Service', 'Shamal Glass Cleaning', 'Kabul Lift Works'] },
  ],
  guard: 'Man at the goods door',
  show: ['Show the pass'] as Pair,
  read: [['Go to the goods door on the street'], ['Read the pass on the way. He asks one thing that stands on it.']] as [Pair, Pair],
  answer: [['Answer him'], ['Press {1}, {2} or {3}.']] as [Pair, Pair],
};
const men = (n: number) => `${n} ${n === 1 ? 'man' : 'men'}`;
export const GOAL = {
  fly: [['Fly the drone up to the roof'], ['{W}{A}{S}{D} fly, {Space} up, {C} down, {Mouse} look.']] as [Pair, Pair],
  spray: [['Blind the roof camera'], ['Hover close before its glass until the paint covers it.']] as [Pair, Pair],
  scout: [['Look at the guards, then bring it back'], ['Hold a man in the picture to mark him. {E} ends the flight.']] as [Pair, Pair],
  cradle: [['Get into the cradle'], ['It hangs on the glass front.']] as [Pair, Pair],
  crank: [['Crank the cradle up to the roof'], ['Hold {W}. Let go in a gust and while the lamp is on the glass.']] as [Pair, Pair],
  foot: [['Go to the foot of the south end'], ['Along the glass front and round its far corner.']] as [Pair, Pair],
  haul: [['Pull yourself up the line'], ['Hold {W}. {A}{D} sideways.']] as [Pair, Pair],
  door: (n: number): [Pair, Pair] => [[`Beat the ${n === 1 ? 'man' : 'men'} at the goods door`], ['Then the lift is free.']],
  lift: [['Take the goods lift to the roof'], ['The door is open now.']] as [Pair, Pair],
  room: (n: number): [Pair, Pair] => [[`Take the glass room. ${men(n)} left`], ['Shots break the glass. The doors are in its short sides.']],
  desk: [['Bring Farhad to the desk'], ['He comes up by the lift.']] as [Pair, Pair],
  hold: (n: number): [Pair, Pair] => [[`Hold the roof until the bar is full: ${n}%`], ['{T}: one false order sends the next group to the wrong floor.']],
  rope: [['Go to the rope on the glass front'], ['It is tied to a ring at the parapet.']] as [Pair, Pair],
  down: [['Go down the glass on the rope'], ['{S} down, {Space} to push off, {A}{D} sideways.']] as [Pair, Pair],
  car: [["Get to Sohrab's car"], ['He waits on the street, left of the glass front.']] as [Pair, Pair],
};
export const LABEL = {
  one: ['1'] as Pair,
  two: ['2'] as Pair,
  three: ['3'] as Pair,
  cam: ['Roof camera'] as Pair,
  cradle: ['Cradle'] as Pair,
  in: ['Get in'] as Pair,
  goods: ['Goods door'] as Pair,
  foot: ['Line'] as Pair,
  pull: ['Pull the rope through'] as Pair,
  lift: ['Take the lift'] as Pair,
  desk: ['Desk'] as Pair,
  rope: ['Rope'] as Pair,
  take: ['Go down the rope'] as Pair,
  leave: ['Leave before the bar is full'] as Pair,
  yard: ['Yard'] as Pair,
  car: ['Sohrab'] as Pair,
  bar: ['Cameras off, internet on'] as Pair,
  stop: ['Farhad is down'] as Pair,
};
export const DRONE = { battery: ['Battery'] as Pair, high: ['Height'] as Pair, spray: ['Paint'] as Pair, marked: ['Marked'] as Pair };
export const CRADLE = { crank: ['Cradle'] as Pair, gust: ['Gust: wait'] as Pair, lamp: ['Lamp: keep still'] as Pair };
export const NUDGE = {
  fly: [FARHAD, 'Up the glass front, then over the parapet. The camera stands on the highest house.'] as Said,
  room: [ARMAN, 'The glass room, north-east. Through the glass if you have to.'] as Said,
  hold: [ARMAN, 'Back to the room. Farhad needs us there.'] as Said,
  rope: [OMID, 'The rope is on the glass front, south of the middle.'] as Said,
  car: [SOHRAB, 'Here, on the street, by the car.'] as Said,
};
export const LOST = { farhad: [['Farhad was carried off. Nobody else can work that desk.'], ['Help him up with {E} as soon as he goes down.']] as [Pair, Pair] };
export const FACTS = { plan: ['Way up'] as Pair, share: ['Cameras dead'] as Pair, blind: ['Roof camera blinded'] as Pair, seen: ['Guards marked by the drone'] as Pair, lied: ['False order used'] as Pair };
