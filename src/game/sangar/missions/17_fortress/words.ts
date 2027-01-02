import type { Pair } from '../../../../core/read';
import { HERO, LEADS, THEM } from '../../words';
/** All that is spoken and shown in the fortress job. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0];
export type Said = [who: string, en: string];
export type Way = 'tunnel' | 'wall' | 'tanker';
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'The Guns in the Fortress',
  sub: ['Night under Bala Hissar. Rifles and shells behind the old walls.'],
  why: [`${THEM.Group} keeps rifles and shells in Bala Hissar, the old fortress above the lake. Get in, load its own two trucks and drive them out through the gate.`],
};
export const HINT: Pair = ['A night job: into Bala Hissar by one of three ways, out through its gate with two trucks, and down through the old city.'];
export const TALK = {
  look: [
    [OMID, 'Two searchlights in the yard. Five men on their rounds, two at the gate.'],
    [SOHRAB, 'Their two trucks stand beside the store. Get me to them and I start both without a key.'],
    [ME, 'Three ways in. Look at the sheet, then I say which.'],
  ] as Said[],
  tunnel: [ME, 'Under the wall. We need the builders\' picks first.'] as Said,
  wall: [ME, 'Over the broken wall in the west. Arman comes with me. Sohrab, Omid: wait below the gate.'] as Said,
  tanker: [ME, 'In their own water tanker. It stops on the road below before it goes up.'] as Said,
  camp: [ARMAN, 'One man sleeps on his feet at the builders\' hut. The picks lean on the wall behind him.'] as Said,
  picks: [ARMAN, 'Got them. The old drain starts in the cellar of the empty house.'] as Said,
  driver: [SOHRAB, 'The driver smokes beside his cab. Take him from behind, then we get into the tank.'] as Said,
  tank: [SOHRAB, 'I drive. They know the tanker, not the driver\'s face in the dark.'] as Said,
  drain: [ARMAN, 'The drain ends here. Behind this earth is the cellar under the north wall.'] as Said,
  hum: [OMID, 'Their generator runs in rounds. Dig while it is loud.'] as Said,
  up: [ARMAN, 'Through. Up the ladder, one by one.'] as Said,
  climb: [ARMAN, 'The wall is low here. Over it, then down the track into the yard.'] as Said,
  top: [ARMAN, 'We are in. The yard is below us, the store on its far side. One man walks the track.'] as Said,
  out: [SOHRAB, 'The tanker stands in the middle of the yard. Out, on the dark side. One man walks past us to the north.'] as Said,
  yard: [OMID, 'We are behind the western light. Cut its cable, and the wall is dark all the way to the store.'] as Said,
  man: [ARMAN, 'One man walks at the store. From behind, and without a sound.'] as Said,
  lit: [OMID, 'A light had you. Two of them come to look. Stay low.'] as Said,
  alarm: [SOHRAB, 'They have seen us. Now it is a fight.'] as Said,
  more: [OMID, 'More of them come out of the barracks.'] as Said,
  store: [ARMAN, 'Rifles, crate on crate. The shells are on the first truck already: they meant to move them.'] as Said,
  load: [ME, 'The rifle crates onto the first truck. What I carry, we have for sure.'] as Said,
  start: [SOHRAB, 'Now the engines. That they will hear.'] as Said,
  startOne: [ARMAN, 'I start them, one after the other. It takes me longer than Sohrab.'] as Said,
  first: [SOHRAB, 'The first one runs.'] as Said,
  both: [SOHRAB, 'Both run. You take the first, I keep behind you.'] as Said,
  bothOne: [ARMAN, 'Both run. Sohrab waits below the gate, he takes the second one there. Go!'] as Said,
  gate: [ARMAN, 'The gate: a bar and two men. Do not stop.'] as Said,
  through: [ARMAN, 'Through! Down the hill, the old city is to the north.'] as Said,
  behind: [ARMAN, 'Their patrol, at the big road! Two gun pickups pull out behind us.'] as Said,
  hurt: [ARMAN, 'They are shooting our truck to pieces! Faster, and do not stop.'] as Said,
  far: [SOHRAB, 'Not so fast, I lose you.'] as Said,
  cut: [SOHRAB, 'They are between us. I cannot get through.'] as Said,
  lost: [ARMAN, 'The second truck is gone. Sohrab and Omid are out of it and away on foot.'] as Said,
  burnt: [ARMAN, 'The second truck burns. Sohrab and Omid got out of it.'] as Said,
  shook: [ARMAN, 'Nobody behind us any more.'] as Said,
  near: [ARMAN, 'Mandawi. The porters wait at the end of this lane.'] as Said,
  porters: [
    ['Porter', 'Forty men, forty backs. Before the morning prayer nobody finds a single crate.'],
    [ARMAN, 'Into the cellars under the cloth shops, as agreed.'],
  ] as Said[],
  all: [ME, 'Both trucks. Every rifle they had up there is ours.'] as Said,
  half: [ME, 'One truck. We have what I carried, no more.'] as Said,
  shells: [ARMAN, 'And the shells? Nobody in this city wants them in a cellar.'] as Said,
  lake: [ME, 'Down to the lake, behind the fort. Nobody lives on that shore.'] as Said,
  shore: [
    [ARMAN, 'The wire is laid. Omid has shut the road, nobody comes by.'],
    [ME, 'The old walls stay as they are. Only their shells go.'],
  ] as Said[],
  blast: [OMID, 'They will hear that in the whole city.'] as Said,
  over: [
    [SOHRAB, 'The fortress stands. Its store is empty.'],
    [ME, 'Tomorrow they count what is left. Nothing.'],
  ] as Said[],
};
export const PLAN = {
  title: ['Bala Hissar, the store in the yard'] as Pair,
  ask: ['How do we get in?'] as Pair,
  goal: [['Choose the way in'], ['Read the sheet. Go to 1, 2 or 3 and press {E}.']] as [Pair, Pair],
  key: (n: number): Pair => [`Take way ${n}`],
  good: ['Good'] as Pair,
  bad: ['Price'] as Pair,
  ways: {
    tunnel: {
      name: ['Dig in from a cellar at the foot'],
      good: ['Nobody sees you. All four come up inside the wall.'],
      bad: ['Slow: first steal the picks, then dig while their generator is loud.'],
    },
    wall: {
      name: ['Climb the broken west wall'],
      good: ['Fast, and nothing to steal.'],
      bad: ['Only you and Arman get over. He starts the trucks slower than Sohrab.'],
    },
    tanker: {
      name: ['Ride in inside the water tanker'],
      good: ['All four of you, through the gate without a shot.'],
      bad: ['It stops in the middle of the yard, between the lights.'],
    },
  } as Record<Way, { name: Pair; good: Pair; bad: Pair }>,
  marks: { store: 'Store', you: 'You', gate: 'Gate', cellar: 'Cellar', wall: 'Broken wall', tanker: 'Tanker' },
};
const men = (n: number) => `${n} ${n === 1 ? 'man' : 'men'}`;
export const GOAL = {
  picks: [['Steal the picks at the builders\' hut'], ['One man stands there. Come from behind, or wait until he looks away.']] as [Pair, Pair],
  cellar: [['Go down into the cellar of the empty house'], ['The old drain under the hill starts there.']] as [Pair, Pair],
  dig: [['Dig through to the cellar under the wall'], ['Hold {E} while the generator is loud. Stop when it is quiet.']] as [Pair, Pair],
  ladder: [['Climb up into the yard'], ['The ladder stands at the end of the cellar.']] as [Pair, Pair],
  driver: [['Take the tanker on the road below the fort'], ['Its driver stands beside the cab. Come from behind.']] as [Pair, Pair],
  tank: [['Get into the tank'], ['The lid is at the back.']] as [Pair, Pair],
  breach: [['Climb up to the broken wall in the west'], ['Up the slope, away from the road. The wall is lowest at its north end.']] as [Pair, Pair],
  down: [['Go down the track to the yard'], ['Keep off the middle of the track.']] as [Pair, Pair],
  store: [['Cross the yard to the store without being seen'], ['Go when a light looks away. A man on his round can be taken from behind.']] as [Pair, Pair],
  fight: (n: number): [Pair, Pair] => [[`Clear the yard. ${men(n)} left`], ['They know the place. Use the crates and the trucks.']],
  pickups: (n: number): [Pair, Pair] => [[`Stop the gun ${n === 1 ? 'pickup' : 'pickups'} before the porters come out. ${n} left`], ['Get out and shoot at the engine, or at the man behind the gun.']],
  load: (n: number): [Pair, Pair] => [[`Carry the rifle crates to the first truck. ${n} left`], ['Take a crate at the store with {E}, bring it to the tail of the truck.']],
  hold: [['Keep them off while the trucks are started'], ['Stay near the trucks.']] as [Pair, Pair],
  drive: [['Get into the first truck'], ['{E} at the driver\'s door.']] as [Pair, Pair],
  gate: [['Break out through the gate'], ['Straight at the bar, and do not brake.']] as [Pair, Pair],
  run: [['Drive to Mandawi. Keep the second truck behind you'], ['Follow the way on the map. If you are too fast for Sohrab, he is cut off.']] as [Pair, Pair],
  alone: [['Drive to Mandawi'], ['Follow the way on the map.']] as [Pair, Pair],
  box: [['Go to the firing box'], ['The shells stand on the shore, far from any house.']] as [Pair, Pair],
};
export const LABEL = {
  one: ['1'] as Pair,
  two: ['2'] as Pair,
  three: ['3'] as Pair,
  picks: ['Take the picks'] as Pair,
  hatch: ['Go down'] as Pair,
  ladder: ['Climb up'] as Pair,
  dig: ['Dig'] as Pair,
  tank: ['Get into the tank'] as Pair,
  crate: ['Pick up a crate'] as Pair,
  put: ['Put the crate on the truck'] as Pair,
  truck: ['First truck'] as Pair,
  second: ['Second truck'] as Pair,
  store: ['Store'] as Pair,
  gate: ['Gate'] as Pair,
  breach: ['Broken wall'] as Pair,
  mandawi: ['Mandawi'] as Pair,
  fire: ['Set it off'] as Pair,
  box: ['Firing box'] as Pair,
  gun: ['Gun pickup'] as Pair,
  light: ['Searchlight'] as Pair,
  hum: ['The generator is loud'] as Pair,
};
export const NUDGE = {
  store: [OMID, 'The store is under the north wall, where the two trucks stand.'] as Said,
  load: [ARMAN, 'The crates, Arezu. One after the other.'] as Said,
  truck: [SOHRAB, 'Into the first truck. We are right behind you.'] as Said,
  gate: [ARMAN, 'The gate is in the east wall, past the light.'] as Said,
  run: [ARMAN, 'North through the old city, then west to Mandawi.'] as Said,
  dig: [ARMAN, 'The earth at the end of the drain. When the generator is loud.'] as Said,
  fetch: [ARMAN, 'First what we need for the way in.'] as Said,
};
export const LOST = {
  truck: [['Your truck is burnt out'], ['Keep moving. The gun pickups aim at what stands still.']] as [Pair, Pair],
  heard: [['They heard the digging'], ['Dig only while the generator is loud.']] as [Pair, Pair],
  left: [['You left the trucks behind'], ['Stay with the first truck.']] as [Pair, Pair],
};
export const FACTS = { plan: ['Way in'] as Pair, quiet: ['Men taken without a sound'] as Pair, seen: ['Alarm before the engines'] as Pair, trucks: ['Trucks in Mandawi'] as Pair, crates: ['Crates of rifles saved'] as Pair };
export const YES: Pair = ['yes'],
  NO: Pair = ['no'];
