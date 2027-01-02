import type { Pair } from '../../../../core/read';
import { HERO, LEADS, THEM } from '../../words';
/** All that is spoken and shown in the money truck job. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0],
  GUARD = THEM.one;
export type Said = [who: string, en: string];
export type Plan = 'deck' | 'jam' | 'escort';
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'The Money Truck',
  sub: ["Thursday in Kabul. The bazaar's money drives west."],
  why: [`Every Thursday ${THEM.group} empties the tills of the bazaar and drives the money west over the Kote Sangi flyover. Take the truck and bring the money back.`],
};
export const HINT: Pair = ['A big job in Kabul: follow the money truck, choose one of three plans, stop it, drive it away and vanish.'];
export const TAIL = {
  wait: [
    [SOHRAB, 'One armoured truck between two gun pickups. Every Thursday, with the tills of the whole bazaar.'],
    [ME, 'Today we only follow. I want to see every turn they take, and where they are weak.'],
  ] as Said[],
  come: [SOHRAB, 'There they are. Let them pass, then go after them.'] as Said,
  go: [ARMAN, 'Keep a car between us and the last pickup. Its gunner looks back.'] as Said,
  near: [SOHRAB, 'Too close. Fall back, let a car in between.'] as Said,
  far: [SOHRAB, 'We are losing them. Faster.'] as Said,
  ahead: [SOHRAB, 'Not in front of them. Let them pass.'] as Said,
  road: [
    [OMID, 'Down here the jam holds them like a fist. Every car is a wall, for them and for us.'],
    [ARMAN, 'And their post is at the foot of the flyover. Shots here, and its men come running.'],
  ] as Said[],
  post: [
    [SOHRAB, 'They stop at the post. A man with a lamp walks round the last pickup and reads a paper.'],
    [OMID, 'A fresh crew for the rear pickup, with an order for the day. So that is how one joins them.'],
  ] as Said[],
  deck: [
    [OMID, 'Up here there is the railing and nothing else. No side street, no help.'],
    [SOHRAB, 'And no way out but the two ends.'],
  ] as Said[],
  done: [
    [SOHRAB, 'Off the flyover and west. The same way as every week.'],
    [ME, 'I have seen enough. Three places where it can be done. To the court.'],
  ] as Said[],
};
export const GOAL = {
  car: [['Get into the Corolla'], ['{F} beside it. The convoy comes down this street.']] as [Pair, Pair],
  tail: [['Follow the money truck, unseen'], ['Keep a car between you and the last pickup. Do not lose them.']] as [Pair, Pair],
  again: [['Get back behind the convoy'], ['It drives towards the Kote Sangi flyover.']] as [Pair, Pair],
};
export const LABEL = {
  car: ['Corolla'] as Pair,
  truck: ['Money truck'] as Pair,
  seen: ['They look at you'] as Pair,
  lost: ['Out of sight'] as Pair,
};
export const FAIL = {
  seen: [['The rear gunner made out the car behind him.'], ['Stay further back, with a car between you. The week after, they take another way.']] as [Pair, Pair],
  lost: [['The convoy got away from you.'], ['Keep the last pickup in sight. Not closer than a car between you, not further than the next crossing.']] as [Pair, Pair],
  car: [['The Corolla is a wreck.'], ['Drive calmly. Today nobody must notice you.']] as [Pair, Pair],
};
export const NUDGE = {
  car: [SOHRAB, 'Get in, they come any minute.'] as Said,
  tail: [SOHRAB, 'After them, towards the flyover.'] as Said,
};
export const PLAN = {
  title: ['The money truck at Kote Sangi'] as Pair,
  ask: ['Where do we stop it?'] as Pair,
  goal: [['Choose the plan'], ['Read the sheet. Go to 1, 2 or 3 and press {E}.']] as [Pair, Pair],
  key: ['Take this plan'] as Pair,
  good: ['Good'] as Pair,
  bad: ['Price'] as Pair,
  ways: {
    deck: {
      name: ['On top of the flyover'],
      good: ['A "broken" bus across the lanes. Up there no help reaches them.'],
      bad: ['You need the bus. And you are boxed in with them: one way down.'],
    },
    jam: {
      name: ['In the jam below'],
      good: ['A lorry across their lane is all it takes. Cars for cover, and streets to every side for the way out.'],
      bad: ['Their post is 150 m away. Its men come running.'],
    },
    escort: {
      name: ["Take the escort's place"],
      good: ['Their own pickup, their own paper. You ride behind the truck, and no shot is needed.'],
      bad: ['Long to prepare: the pickup and the order, both without a sound.'],
    },
  } as Record<Plan, { name: Pair; good: Pair; bad: Pair }>,
  marks: { post: 'Post', deck: 'Flyover', yard: 'Their cars' },
  talk: [
    [ME, 'Three places. On top of the flyover, in the jam at its foot, or from inside, as their own escort.'],
    [ARMAN, 'Each one has its price. You saw it. You say.'],
  ] as Said[],
  said: {
    deck: [ME, 'On top. Up there they are alone. First we need a bus.'] as Said,
    jam: [ME, 'In the jam. A lorry to shut their lane, and we must be fast.'] as Said,
    escort: [ME, 'From inside. Their pickup, their paper, and not one shot.'] as Said,
  } as Record<Plan, Said>,
};
export const STEAL = {
  talk: {
    jam: [[ARMAN, 'Omid is on his roof by now.'], [SOHRAB, 'Their car yard. What they take from drivers stands here, and their spare pickup. The lorry is ours.']],
    deck: [[ARMAN, 'Omid is on his roof by now.'], [SOHRAB, 'Their car yard. The bus in the middle they took from a driver last week. Today it breaks down on the flyover.']],
    escort: [[ARMAN, 'Omid is on his roof by now.'], [SOHRAB, 'Their car yard. The pickup is the one that relieves the rear escort. One shot, and they radio its number.']],
  } as Record<Plan, Said[]>,
  goal: {
    jam: [['Take the lorry from their car yard'], ['From behind and quietly ({E} on a man who has not seen you), or with the guns.']],
    deck: [['Take the bus from their car yard'], ['From behind and quietly ({E} on a man who has not seen you), or with the guns.']],
    escort: [['Take their pickup without a sound'], ['The man at the mouth of the yard has its key: {E} behind him while the other one walks away.']],
  } as Record<Plan, [Pair, Pair]>,
  label: { jam: ['Lorry'], deck: ['Bus'], escort: ['Their pickup'] } as Record<Plan, Pair>,
  hold: ['Take him quietly'] as Pair,
  key: [ME, 'The key of the pickup.'] as Said,
  loud: [ARMAN, 'That was heard at the post. They will be awake.'] as Said,
  got: [SOHRAB, 'Out to the street, and left to the main road.'] as Said,
  nudge: [ARMAN, 'The car yard. Keep low and come from behind.'] as Said,
  order: {
    talk: [
      [ARMAN, 'Three orders, forged last night. The forger did not know which pickup they change, and on which day.'],
      [ME, 'I saw it at their post.'],
    ] as Said[],
    title: ['Which order do you take?'] as Pair,
    take: ['Take this order'] as Pair,
    name: ['Order of the day'] as Pair,
    head: ['ORDER OF THE DAY · KOTE SANGI'] as Pair,
    rows: { day: ['Day'], car: ['Relief for'], at: ['At'] } as Record<string, Pair>,
    thursday: ['Thursday'] as Pair,
    wednesday: ['Wednesday'] as Pair,
    rear: ['Rear pickup'] as Pair,
    front: ['Front pickup'] as Pair,
    post: ['Post, north foot'] as Pair,
    good: ['Rear escort, Thursday. Wait at the kerb, they are due.'] as Pair,
    bad: {
      seal: ['No seal on it.'],
      day: ['This order is of yesterday. Out of the car!'],
      car: ['The front pickup is not changed here. Who are you?'],
    } as Record<string, Pair>,
  },
};
export const STOPS = {
  park: {
    jam: [['Put the lorry across their lane'], ['At the mark, 110 m before the flyover. Stop on it.']],
    deck: [['Put the bus across the lanes on top'], ['Up the flyover to the mark. Stop on it.']],
    escort: [['Drive to their post at the foot'], ['Stop at the mark by the kerb.']],
  } as Record<Plan, [Pair, Pair]>,
  out: [['Get out and take cover'], ['{F}. They come down this road in a minute.']] as [Pair, Pair],
  wait: [['Wait for the convoy'], ['Stay behind a car. Your friends hold their fire until you shoot.']] as [Pair, Pair],
  come: [SOHRAB, 'They come.'] as Said,
  held: [ARMAN, 'They stand. Now!'] as Said,
  fight: (n: number): [Pair, Pair] => [['Beat the escort'], [`${n} of them still fight. A gunner behind his plate can be hit when he loads.`]],
  crew: [OMID, 'The crew gets out of the truck!'] as Said,
  help: [ARMAN, 'The men of the post! They come from the flyover!'] as Said,
  won: [SOHRAB, 'The truck is ours. Get in, we cover you!'] as Said,
  truck: [['Get into the money truck'], ['{F} at its door.']] as [Pair, Pair],
  show: [['Show the order'], ['{F} to get out. The man of the post comes to you.']] as [Pair, Pair],
  back: [['Get back into the pickup'], ['{F}. The convoy is due.']] as [Pair, Pair],
  due: [['Wait in the pickup'], ['The convoy halts at the post, and the old rear pickup pulls out.']] as [Pair, Pair],
  place: [['Take the place behind the truck'], ['The old pickup pulls out. Drive in behind the truck, close.']] as [Pair, Pair],
  follow: [['Ride behind the truck'], ['Stay close, as an escort does. On top of the flyover you send the false order.']] as [Pair, Pair],
  radio: [['Send the false order'], ['Press {T}.']] as [Pair, Pair],
  said: [
    [ME, 'Post to convoy. Trouble at the south foot. Front car, go ahead and clear it. Truck, halt on top and wait.'],
    [GUARD, 'Front car. Understood.'],
  ] as Said[],
  alone: [ARMAN, 'The front pickup is gone. The truck stands alone.'] as Said,
  crewGoal: [['Take the truck from its crew'], ['Get out and walk up to the two men. No shot.']] as [Pair, Pair],
  hands: [ME, 'Out, and run. Not a word on the radio.'] as Said,
  missed: ['They miss their escort'] as Pair,
  nudge: [SOHRAB, 'To the mark, before they are through.'] as Said,
};
export const AWAY = {
  go: [['Drive the money away'], ['Over the flyover, round in the gap behind it, first street on the right.']] as [Pair, Pair],
  bus: [SOHRAB, 'I take the bus out of your way. Go, go!'] as Said,
  stay: [ARMAN, 'Go! We hold the road and come on foot.'] as Said,
  where: [SOHRAB, 'Over the flyover, turn round in the gap behind it, then the first street on the right. Omid lies on the roof at its corner.'] as Said,
  hunt: [SOHRAB, 'Pickups behind you! Their guns tear the doors open.'] as Said,
  late: [ARMAN, 'The front pickup is back. It saw through the order.'] as Said,
  drop: ['{G} throws a money bag out: the pickup behind you stops for it'] as Pair,
  dropped: [ME, 'Let them have one bag.'] as Said,
  lost: [SOHRAB, 'A bag is gone through the back door!'] as Said,
  omid: [OMID, 'I have the first one. Drive!'] as Said,
  bags: ['Money bags'] as Pair,
  roof: ['Omid'] as Pair,
  corner: ['Turn in here'] as Pair,
};
export const VANISH = {
  goal: [['Vanish with the truck'], ['Nobody behind you: into the court. They stay on you: on to the river bridge, and you will lose money.']] as [Pair, Pair],
  court: ['Court'] as Pair,
  river: ['River bridge'] as Pair,
  seen: [ARMAN, 'Not with them behind you. Shake them first, or run for the river!'] as Said,
  quiet: [
    [SOHRAB, 'Gate shut. They drive past.'],
    [ARMAN, 'Nobody saw where it went.'],
    [ME, 'Tonight it goes back to the bazaar by hand cart, one bag under each load. To every shop what was taken from it.'],
  ] as Said[],
  loud: [
    [SOHRAB, 'The carts of the porters shut the bridge behind you. They cannot follow.'],
    [ARMAN, 'But they know now that somebody takes their money. Tomorrow there are twice as many patrols.'],
    [ME, 'What is left goes back to the bazaar.'],
  ] as Said[],
  night: ['That night, in the lanes of the bazaar'] as Pair,
};
export const FAIL2 = {
  loud: [['They radio the number of the stolen pickup.'], ['For this plan the car yard must stay silent: wait until the one who walks is far off, take the man with the key from behind ({E}), and stay low until you sit in the pickup.']],
  paper: [['The man at the post reads the order twice, and calls the others.'], ['Think of the day you followed them: which pickup was changed at the post, and it was a Thursday.']],
  late: [['The convoy drove on without its new escort.'], ['Drive in behind the truck as soon as the old pickup pulls out.']],
  gap: [['The truck asks on the radio where its escort is.'], ['Stay close behind the truck, all the way up the flyover.']],
  over: [['They are off the flyover, and among their own again.'], ['Send the false order with {T} while the truck is on top.']],
  wreck: [['Your car is a wreck.'], ['It has to reach its place whole.']],
  truck: [['The money truck burns.'], ['Do not shoot at the truck itself.']],
  through: [['The convoy is through.'], ['Your car has to stand on the mark before they come.']],
} as Record<string, [Pair, Pair]>;
export const KEYS = { plan: 'Take a plan on the sheet, take a man quietly', drop: 'In the money truck: throw a bag to those behind you' };
export const FACTS = { plan: ['Plan'] as Pair, bags: ['Money bags brought home'] as Pair, end: ['How it ended'] as Pair, quiet: ['Quiet'] as Pair, loud: ['Loud'] as Pair };
