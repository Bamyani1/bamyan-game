import type { Pair } from "../../../../core/read";
import { HERO, LEADS, THEM } from "../../words";
/** All that is spoken and shown in the night of the wedding cars. English only: the Dari is written by hand before the game goes live. */
export const ME = HERO,
  ARMAN = LEADS.jan[0],
  SOHRAB = LEADS.latif[0],
  OMID = LEADS.ali[0],
  FARHAD = "Farhad",
  DEALER = "Kaka Sharif",
  DRIVER = "Driver",
  GUARD = THEM.one;
export type Said = [who: string, en: string];
export type Way = "staff" | "guest" | "wall";
export const MISSION: { title: string; sub: Pair; why: Pair } = {
  title: "The Wedding Cars",
  sub: ["A wedding night at the Taj Continental. Five armoured cars."],
  why: [
    `The chiefs of ${THEM.group} feast at a wedding. Their five armoured cars stand in the car park. Drive off with them while the fireworks cover the engines.`,
  ],
};
export const HINT: Pair = [
  "Five armoured cars out of a wedding hall, under the noise of the fireworks, and across the night city.",
];
export const TALK = {
  look: [
    [
      SOHRAB,
      "Five of them, nose to the gate. Armoured, black glass. No rifle gets through that.",
    ],
    [
      FARHAD,
      "Their drivers sit at tea by the gate hut. The keys hang on the hut wall. At nine the wedding has its fireworks.",
    ],
    [
      ME,
      "Then at nine five engines start, and nobody hears them. Three ways in. Look at the sheet.",
    ],
  ] as Said[],
  staff: [
    ME,
    "I carry the tea in. You come behind me, and we look at nobody.",
  ] as Said,
  guest: [ME, "I drive. You are my brothers, and the card says so."] as Said,
  wall: [
    ME,
    "Over the wall behind the guests\u2019 cars. Low, and no shot before I say so.",
  ] as Said,
  staffIn: [GUARD, "Staff? You are late. In with you."] as Said,
  card: [
    [GUARD, "Your card."],
    [
      GUARD,
      "Guests of the groom\u2019s side. Park on the left, with the others.",
    ],
  ] as Said[],
  over: [ARMAN, "We are in. Nobody looked up."] as Said,
  inside: [
    [
      SOHRAB,
      "Give me twelve seconds a car and I open them without a key. Faster with the keys.",
    ],
    [
      FARHAD,
      "The drivers look at that board. Only when the tea is poured they look at their glasses.",
    ],
  ] as Said[],
  key: [
    [SOHRAB, "One."],
    [SOHRAB, "Two."],
    [ARMAN, "Three."],
    [OMID, "Four."],
    [FARHAD, "All five. Nobody has to break a lock tonight."],
  ] as Said[],
  opened: [SOHRAB, "This one is open."] as Said,
  duck: [SOHRAB, "The guard walks past. I wait."] as Said,
  minute: [FARHAD, "One minute to the fireworks."] as Said,
  show: [
    [FARHAD, "There they go. The drivers get up to watch."],
    [ME, "Into the cars. Engines only while it bangs."],
  ] as Said[],
  seated: [ARMAN, "We sit. Say when."] as Said,
  quiet: [SOHRAB, "Five engines, and not one head turned."] as Said,
  heard: [OMID, "They heard that. The whole yard looks at us."] as Said,
  late: [
    FARHAD,
    "The fireworks are over. They are coming back to their tea.",
  ] as Said,
  ask: [GUARD, "Stop. Where do these cars go?"] as Said,
  bluff: {
    staff: [
      [
        ME,
        "To the door. The commander leaves before the crowd, he wants them ready on the road.",
      ],
      [GUARD, "Nobody told me. Go on then, and don\u2019t scratch them."],
    ],
    guest: [
      [
        ME,
        "The groom\u2019s father sends the cars for the old people. Here is his card.",
      ],
      [GUARD, "His seal. Go on."],
    ],
    wall: [[ME, "I have no paper that he would believe."]],
  } as Record<Way, Said[]>,
  rammed: [ARMAN, "That was the bar. Now they all know."] as Said,
  lifted: [ME, "Nobody at the bar. It goes up by hand."] as Said,
  sent: [
    OMID,
    "The men of the gate run to the back wall. Your radio lies well.",
  ] as Said,
  out: [SOHRAB, "All out of the gate. Lead, we stay on your tail."] as Said,
  hunt: [
    OMID,
    "Gun pickups behind us. Let them shoot: nothing comes through. Push them off the road if they come close.",
  ] as Said,
  first: [FARHAD, "They hit my car. It holds."] as Said,
  lost: [
    [FARHAD, "Mine is burning. I am out and away, don\u2019t wait!"],
    [OMID, "They shot my wheels to pieces. I leave it, go on!"],
    [ARMAN, "My car is done. I get away on foot, drive!"],
    [SOHRAB, "Engine dead. I am out. Keep going!"],
  ] as Said[],
  shaken: [OMID, "The road behind us is empty."] as Said,
  wreck: [ARMAN, "One pickup less."] as Said,
  spent: [OMID, "That one has shot its belts empty. It drops back."] as Said,
  near: [
    SOHRAB,
    "Deh Buri. The yard is behind the dealers\u2019 row, its gate stands open for us.",
  ] as Said,
  tail: [
    OMID,
    "Not into the yard with them on our tail. Lose them first.",
  ] as Said,
  yard5: [
    [DEALER, "Five. I counted on three."],
    [SOHRAB, "New plates by morning?"],
    [
      DEALER,
      "New plates, new papers. From tomorrow these cars have always been yours.",
    ],
    [ME, "Then from tomorrow we ride where their bullets stay outside."],
  ] as Said[],
  yardFew: [
    [DEALER, "I heard shooting across half the city. How many did you bring?"],
    [SOHRAB, "Not all five."],
    [DEALER, "What stands here gets new plates by morning."],
    [ME, "It will do. Nobody of us stayed behind."],
  ] as Said[],
};
export const SHOUT = {
  hey: [DRIVER, "Hey! What are you doing there?"] as Said,
  thief: [DRIVER, "The keys! Guards!"] as Said,
  cars: [DRIVER, "Our cars! Guards, the cars!"] as Said,
};
export const PLAN = {
  title: ["The wedding at the Taj Continental"] as Pair,
  ask: ["How do we get in?"] as Pair,
  goal: [
    ["Choose the way in"],
    ["Read the sheet. Go to 1, 2 or 3 and press {E}."],
  ] as [Pair, Pair],
  key: ["Take this way"] as Pair,
  good: ["Good"] as Pair,
  bad: ["Price"] as Pair,
  ways: {
    staff: {
      name: ["As hall staff, carrying the tea"],
      good: [
        "Nobody minds you beside the keys. The gate believes staff who bring the cars round.",
      ],
      bad: ["No weapons. If it gets loud you can only run for the cars."],
    },
    guest: {
      name: ["As a guest, with a forged card"],
      good: [
        "Your own car inside, pistols under its seats. The card also opens the gate on the way out.",
      ],
      bad: ["A guest has no business at the keys: be quick there."],
    },
    wall: {
      name: ["Over the back wall"],
      good: ["Rifles, and the dark side of the yard."],
      bad: [
        "No story: whoever sees you shoots. The bar at the gate has to be rammed.",
      ],
    },
  } as Record<Way, { name: Pair; good: Pair; bad: Pair }>,
  marks: {
    hall: "Hall",
    gate: "Gate",
    cars: "Five cars",
    tea: "Drivers",
    wall: "Back wall",
    you: "You",
  },
};
const of5 = (n: number) => `${n} of 5`;
export const GOAL = {
  staff: [
    ["Carry the tea to the drivers"],
    ["In through the gate. You are staff: walk, don\u2019t run."],
  ] as [Pair, Pair],
  car: [["Get into your car"], ["It waits up the road."]] as [Pair, Pair],
  toGate: [["Drive to the gate of the hall"], ["Stop before the bar."]] as [
    Pair,
    Pair,
  ],
  show: [["Show the card at the gate"], ["{E} at the guard."]] as [Pair, Pair],
  park: [
    ["Park beside the guests\u2019 cars"],
    ["On the left, along the wall."],
  ] as [Pair, Pair],
  out: [["Get out"], ["{F}"]] as [Pair, Pair],
  wall: [
    ["Climb over the back wall"],
    ["Onto the crates, then {Space} at the wall."],
  ] as [Pair, Pair],
  keys: (n: number): [Pair, Pair] => [
    [`Get the cars ready. ${of5(n)}`],
    [
      "Take keys from the board while the drivers look at their tea. Sohrab opens the others.",
    ],
  ],
  wait: (n: number): [Pair, Pair] => [
    [`Wait for the fireworks. ${of5(n)} ready`],
    ["Stay out of the drivers\u2019 sight."],
  ],
  board: (n: number): [Pair, Pair] => [
    [`Get into the first car. ${of5(n)} ready`],
    ["More keys hang on the board while the drivers watch the sky."],
  ],
  start: [
    ["Start the engines under the fireworks"],
    ["{E} while it bangs. In a silence they hear you."],
  ] as [Pair, Pair],
  mates: (n: number, of: number): [Pair, Pair] => [
    [`Wait for the others. ${n} of ${of} sit`],
    ["They get in on the dark side."],
  ],
  gate: [
    ["Drive out through the gate"],
    ["Stop at the bar and show the paper with {E}, or ram it."],
  ] as [Pair, Pair],
  ram: [["Ram the bar at the gate"], ["Foot down: at a crawl it holds."]] as [
    Pair,
    Pair,
  ],
  away: [["Get away from the hall"], ["The others follow your track."]] as [
    Pair,
    Pair,
  ],
  run: (n: number): [Pair, Pair] => [
    [`Lead the cars to the dealer\u2019s yard. ${n} left`],
    ["Deh Buri, in the west. Any road you like."],
  ],
  shake: (n: number): [Pair, Pair] => [
    [`Lose the gun pickups. ${n} behind you`],
    ["Outrun them or push them off the road."],
  ],
  into: [["Drive into the yard"], ["Through the open gate."]] as [Pair, Pair],
};
export const LABEL = {
  one: ["1"] as Pair,
  two: ["2"] as Pair,
  three: ["3"] as Pair,
  key: ["Take a key"] as Pair,
  card: ["Show the card"] as Pair,
  paper: ["Show the paper"] as Pair,
  start: ["Start the engines"] as Pair,
  lift: ["Lift the bar"] as Pair,
  hold: ["Take him quietly"] as Pair,
  pickup: ["Gun pickup"] as Pair,
  board: ["Keys"] as Pair,
  gate: ["Gate"] as Pair,
  bay: ["Parking"] as Pair,
  wall: ["Crates"] as Pair,
  car: ["First car"] as Pair,
  own: ["Your car"] as Pair,
  yard: ["Dealer\u2019s yard"] as Pair,
};
export const TEACH = {
  start: ["{E} start the engines while the fireworks bang"] as Pair,
};
export const NUDGE = {
  keys: [SOHRAB, "The keys hang on the wall of the gate hut."] as Said,
  board: [
    ARMAN,
    "The first car is yours. Its door is on the drivers\u2019 side.",
  ] as Said,
  start: [FARHAD, "Wait for the next bang, then the engines."] as Said,
  gate: [SOHRAB, "The gate. We are right behind you."] as Said,
  run: [SOHRAB, "West, to Deh Buri. We follow wherever you drive."] as Said,
};
export const FAIL = {
  car: [
    ["Your car burnt out."],
    ["Keep moving: a gun pickup that stands still shoots straight."],
  ] as [Pair, Pair],
  none: [
    ["No car got away."],
    ["Be in the first car before the fireworks end."],
  ] as [Pair, Pair],
  tip: [
    "Lift the keys only while the drivers look at their tea, and start the engines under a bang.",
  ] as Pair,
};
export const FACTS = {
  plan: ["Way in"] as Pair,
  cars: ["Cars brought to the yard"] as Pair,
  keys: ["Keys lifted"] as Pair,
  quiet: ["Out of the gate unheard"] as Pair,
  shots: ["Shots you fired"] as Pair,
};
