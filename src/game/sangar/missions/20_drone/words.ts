import type { Pair } from '../../../../core/read';
import { HERO, LEADS, TAKEN, THEM } from '../../words';
import type { Land } from './place';
/** All that is spoken and shown in Their Drone. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0],
  FARHAD = TAKEN.name;
export type Said = [who: string, en: string];
export type In = 'meal' | 'ram';
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: 'Their Drone',
  sub: ['Night over Kote Sangi. Everybody knows that hum.'],
  why: [`A drone circles over Kabul day and night. It is the eye of ${THEM.group}. It is flown from a van, and tonight the van stands in this quarter. Take the van, then take the drone.`],
};
export const HINT: Pair = ['Steal the drone that watches Kabul: take its van, fly it through the gap, land it, and drive it out of the city.'];
export const HUD = {
  speed: ['Speed'] as Pair,
  high: ['Height'] as Pair,
  power: ['Engine'] as Pair,
  body: ['Body'] as Pair,
  signal: ['Signal'] as Pair,
  ahead: ['Gun ahead. Turn!'] as Pair,
  behind: ['Gun behind. Turn!'] as Pair,
  left: ['Gun on the left. Turn!'] as Pair,
  right: ['Gun on the right. Turn!'] as Pair,
};
export const TALK = {
  brief: [
    [ARMAN, 'There it is again. It has not been silent for one night since spring.'],
    [FARHAD, 'Somebody flies it, and he sits in a van. Every night another yard. Tonight it is this one.'],
    [SOHRAB, 'And my truck takes whatever you bring down. I carried cows. I can carry that.'],
  ] as Said[],
  meal: [ME, 'At their meal, then. Arman with me, low and quiet. The others wait by the truck.'] as Said,
  ram: [ME, 'Through the gate. Arman, get in. Omid, Farhad, run behind us.'] as Said,
  sitting: [OMID, 'Four of them sit down to eat. One stands at the gate, one walks. You have about four minutes.'] as Said,
  hole: [ARMAN, 'A loose sheet at the back of the fence. We fit through.'] as Said,
  two: [ARMAN, 'Both sentries are down. Now the four at the cloth. They have rice in their hands, not rifles.'] as Said,
  up: [ME, 'Hands up! Nobody reaches for anything.'] as Said,
  tied: [ARMAN, 'They will sit here until morning. Not one shot.'] as Said,
  full: [OMID, 'They have eaten. They are getting up!'] as Said,
  loud: [ARMAN, 'They know we are here. Guns!'] as Said,
  through: [ARMAN, 'We are in! Out of the cab and down!'] as Said,
  ours: [FARHAD, 'The yard is ours. Let me see that van.'] as Said,
  calls: [FARHAD, 'They have called it in. Every gun on the way will be awake.'] as Said,
  where: [
    [FARHAD, 'I have the picture. It circles over the west of the city, and it listens to me now.'],
    [ME, 'Where do we put it down?'],
  ] as Said[],
  field: [SOHRAB, 'Chaman-e Hozori. My friends from the taxi stand will light it for you. But there is a post beside it.'] as Said,
  lake: [SOHRAB, 'The lake shore, then. I put lanterns along the field. It is short. Do not think about it too long.'] as Said,
  yours: [
    [FARHAD, 'You have it. We drive below you, and the van holds the signal. Keep it between the hills.'],
    [ARMAN, 'They will shoot at it. When a light stays on you, turn. They aim at where you were going.'],
  ] as Said[],
  gap: [FARHAD, 'The gap at Deh Mazang is straight ahead. Stay low, they see you late over the roofs.'] as Said,
  high: [FARHAD, 'You are high. The whole city can see you up there.'] as Said,
  weak: [FARHAD, 'The signal breaks up. Come back over our way.'] as Said,
  hit: [OMID, 'It is hit! It still flies.'] as Said,
  bad: [FARHAD, 'One more like that and it comes down.'] as Said,
  past: [ARMAN, 'Through the gap. The old city is below you.'] as Said,
  near: {
    field: [SOHRAB, 'I hear it! Come round once, low. They switch on when they see you.'] as Said,
    lake: [SOHRAB, 'I see it. Come round once over the water, I light the lanterns.'] as Said,
  } as Record<Land, Said>,
  lit: {
    field: [SOHRAB, 'Lights on! Come down between the two rows.'] as Said,
    lake: [SOHRAB, 'They burn. Come in from the water, between the lanterns.'] as Said,
  } as Record<Land, Said>,
  slow: [FARHAD, 'Engine down, nose level. Let it sink, and lift the nose at the last moment.'] as Said,
  fast: [FARHAD, 'Too fast. Take the engine back.'] as Said,
  whole: [FARHAD, 'It stands. It stands! Not a scratch on the eye.'] as Said,
  wreck: [FARHAD, 'The body is gone. But the camera is in the nose. Get me that camera.'] as Said,
  fold: [SOHRAB, 'The wings fold back. Pull the pin at each root, then the winch does the rest.'] as Said,
  soon: {
    field: [OMID, 'The post has heard it. They are coming across the field.'] as Said,
    lake: [OMID, 'Lights on the road from the east. We have a minute, not more.'] as Said,
  } as Record<Land, Said>,
  pickup: [OMID, 'Gun pickup!'] as Said,
  winch: [SOHRAB, 'It climbs. Keep them off me until it is up.'] as Said,
  on: [SOHRAB, 'It is on the bed. Go, go! We take the van and draw some of them off.'] as Said,
  eye: [FARHAD, 'That is the camera. It sees at night better than all of us.'] as Said,
  drive: [ARMAN, 'I shoot from the window. You drive. Out of the city, and do not stop.'] as Said,
  behind: [ARMAN, 'Two pickups behind us!'] as Said,
  shook: [ARMAN, 'They are gone. Keep going.'] as Said,
  over: {
    whole: [
      [ARMAN, 'Listen. Nothing. Kabul has a quiet sky.'],
      [FARHAD, 'Tomorrow it flies again. But then it looks at them.'],
      [ME, 'Good. Show me every patrol they have.'],
    ],
    camera: [
      [ARMAN, 'Listen. Nothing. Kabul has a quiet sky.'],
      [FARHAD, 'The wings are gone. I hang the camera on a roof. It sees one street, not the city.'],
      [ME, 'One street is more than we saw yesterday.'],
    ],
  } as Record<'whole' | 'camera', Said[]>,
};
interface Choice {
  name: Pair;
  good: Pair;
  bad: Pair;
}
export const PLAN = {
  key: ['Take this way'] as Pair,
  good: ['Good'] as Pair,
  bad: ['Price'] as Pair,
  way: {
    title: ["Tonight's yard"] as Pair,
    ask: ['How do we get in?'] as Pair,
    goal: [['Choose the way in'], ['Read the sheet. Go to 1 or 2 and press {E}.']] as [Pair, Pair],
    ways: {
      meal: { name: ['Quietly, while they eat'], good: ['No shot, no alarm. The guns on the way sleep longer.'], bad: ['Slow. Two sentries to take from behind, and the meal ends.'] },
      ram: { name: ['Through the gate with the truck'], good: ['Fast. You are inside before they stand up.'], bad: ['A fight with all of them. More guns wait for the drone.'] },
    } as Record<In, Choice>,
    marks: { gate: 'Gate', hole: 'Loose sheet', van: 'Van', cloth: 'Meal' },
  },
  land: {
    title: ['Where it comes down'] as Pair,
    ask: ['Where do you land it?'] as Pair,
    goal: [['Choose the landing place'], ['Read the sheet. Go to 1 or 2 and press {E}.']] as [Pair, Pair],
    ways: {
      field: { name: ['Chaman-e Hozori'], good: ['Long and flat: 450 m between two rows of taxi headlights.'], bad: ['A post stands beside it. They are there at once.'] },
      lake: { name: ['The lake shore behind Bala Hissar'], good: ['Far from every post. Time to load it.'], bad: ['Short: 240 m, with the water before it.'] },
    } as Record<Land, Choice>,
    marks: { gap: 'The gap', start: 'The drone' },
  },
};
type G = [Pair, Pair];
export const GOAL = {
  hole: [['Get into the yard through the loose sheet'], ['Keep low with {C}. They look towards the street.']],
  sentries: (n: number) => [[n === 1 ? 'Take the last sentry from behind' : 'Take both sentries from behind'], ['Creep up behind him and press {E}.']],
  cloth: [['Surprise the four at their meal'], ['Go up to the cloth and press {E}.']],
  ride: [["Get into Sohrab's truck"], ['Press {E} at the door.']],
  ram: [['Drive through the gate'], ['Straight at the bar, and fast.']],
  men: (n: number) => [[n === 1 ? 'One guard left in the yard' : `Guards left in the yard: ${n}`], ['Farhad needs the van in one piece.']],
  van: [['Open the controls in the van'], ['Farhad waits at its back door.']],
  fly: [['Bring the drone through the gap, low'], ['Fly with the mouse, {W} and {S} for the engine. Turn when a light stays on you.']],
  on: { field: [['Fly on to Chaman-e Hozori'], ['Low over the old city.']], lake: [['Fly round the fortress to the lake'], ['Bala Hissar stays on your right.']] },
  reach: { field: [['Fly to the field'], ['Low. They light it when they see you.']], lake: [['Fly to the lake'], ['Low, past the fortress.']] },
  round: [['Fly one low circle over the landing place'], ['Under 120 m. Keep it on one side of you.']],
  land: { field: [['Land between the headlights'], ['Engine down with {S}. Lift the nose with {Space} just above the ground, then hold {S} to brake.']], lake: [['Land between the lanterns'], ['Come in over the water. Engine down with {S}, nose up with {Space}, then hold {S} to brake.']] },
  pin: (n: number) => [[n === 1 ? 'Fold the second wing' : 'Fold the wings'], ['Pull the pin where the wing meets the body.']],
  hook: [['Hook the winch to its nose'], ['Then it goes up by itself.']],
  winch: [['Keep them off until it is on the truck'], ['The winch needs twenty seconds.']],
  camera: [['Cut the camera out of the wreck'], ['It sits under the nose.']],
  bring: [['Bring the camera to the truck'], ['Press {E} at its door.']],
  seat: [["Get into Sohrab's truck"], ['Arman comes with you.']],
  road: [['Drive to the street at the end of the field'], ['It leads out of the city.']],
  out: [['Drive out of the city'], ['They are behind you. Do not stop.']],
} satisfies Record<string, G | ((n: number) => G) | Record<Land, G>>;
export const LABEL = {
  hole: ['Loose sheet'] as Pair,
  sentry: ['Sentry'] as Pair,
  cloth: ['The four at the cloth'] as Pair,
  up: ['Hands up!'] as Pair,
  truck: ["Sohrab's truck"] as Pair,
  gate: ['Gate'] as Pair,
  van: ['Control van'] as Pair,
  controls: ['Open the controls'] as Pair,
  way: ['This way'] as Pair,
  place: { field: ['Chaman-e Hozori'], lake: ['The lake shore'] } as Record<Land, Pair>,
  strip: ['Land here'] as Pair,
  pin: ['Pull the pin'] as Pair,
  wing: ['Wing'] as Pair,
  hook: ['Hook the winch'] as Pair,
  nose: ['Nose'] as Pair,
  cut: ['Cut it out'] as Pair,
  camera: ['Camera'] as Pair,
  put: ['Put it on the seat'] as Pair,
  winch: ['Winch'] as Pair,
  meal: ['Their meal'] as Pair,
  round: ['Circle'] as Pair,
  sign: ['This way'] as Pair,
  gun: ['Gun pickup'] as Pair,
  road: ['Street'] as Pair,
  out: ['Out of the city'] as Pair,
  one: ['1'] as Pair,
  two: ['2'] as Pair,
};
export const NUDGE = {
  hole: [ARMAN, 'The back of the fence, on the side away from the street.'] as Said,
  cloth: [ARMAN, 'The four at the cloth. Before they have eaten.'] as Said,
  fly: [FARHAD, 'East, through the gap between the two hills.'] as Said,
  land: [FARHAD, 'Come round again if it does not fit. It has fuel for hours.'] as Said,
  out: [ARMAN, 'Follow the line on the map. Out, before they close the roads.'] as Said,
};
export const LOST = {
  shot: [['They shot the drone down over the city.'], ['When a light stays on you, turn hard. They aim at where you were going.']] as [Pair, Pair],
  crash: [['The drone hit something and is gone.'], ['Keep some air below it, and do not fly into the hills or the masts.']] as [Pair, Pair],
  signal: [['The van lost the drone.'], ['Stay near the way through the gap, and not too high.']] as [Pair, Pair],
  far: [['It came down where they were faster than you.'], ['Land on the strip: between the lights.']] as [Pair, Pair],
  truck: [["Sohrab's truck is burnt."], ['Keep moving, and turn when they get close.']] as [Pair, Pair],
};
export const FACTS = {
  way: ['Way in'] as Pair,
  land: ['Landed'] as Pair,
  hits: ['Hits on the drone'] as Pair,
  end: ['Brought home'] as Pair,
  whole: ['The whole drone'] as Pair,
  camera: ['Only its camera'] as Pair,
};
