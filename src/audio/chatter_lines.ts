import type { Week } from '../actors/week';
/** Who says what in passing, put together from lines that are recorded: public/assets/audio/voice/free/lines.json, found by their English words. No new line begins here. */
export interface Now {
  h: number;
  rain: number;
  /** snow on the ground */ snow: number;
  cold: number;
  week: Week;
}
export interface Bit {
  /** the first says one, the other the next */ say: string[];
  /** called out: carries farther */ loud?: boolean;
  /** only with these goods */ trade?: RegExp;
  when?: (n: Now) => boolean;
  /** s until it may be heard again */ again?: number;
}
const FINE = "I'm fine, thank you.",
  SALAAM = 'Peace be upon you.',
  day = (n: Now) => n.h > 9 && n.h < 17;
/** Two who stand together. */
export const TALK: Bit[] = [
  { say: ['Did it rain at your place?', 'Only a few drops.'], when: (n) => n.snow < 0.2 },
  { say: ['How much are the potatoes?', 'Same as yesterday.'] },
  { say: ['My cousin is in Kabul now.', "Mine too. Everybody's going to Kabul."] },
  { say: ['The bus was late again.', "It's late every day."] },
  { say: ['Is the tea ready?', "Yes, it's ready. Sit down."] },
  { say: ['Your donkey was in my clover again.', "Forgive me. I'll tie him up."] },
  { say: ['Shall we go to the river on Friday?', "Good. I'll bring the tea."], when: (n) => n.cold < 0.4 },
  { say: ["How's your back?", 'Better, thank God.'] },
  { say: ['Is the road over the pass open?', "Yes, but it's bad. Drive slowly."] },
  { say: ['My friend! How are you?', 'Better, thank God.', 'May you live long.'] },
  { say: ['Hello. How are you?', FINE, 'May you never be tired.'] },
  { say: ['We dug potatoes all day. My back hurts.', 'May you never be tired.'], when: (n) => n.week.digging },
  { say: ["It's a good year for potatoes.", 'How much are the potatoes?', 'Same as yesterday.'], when: (n) => n.week.digging },
  { say: ["I hope my roof at home isn't leaking.", 'The rain will stop soon, God willing.'], when: (n) => n.rain > 0.3 },
  { say: ['Have you cleared the snow off your roof?', 'Snow is good for the fields.'], when: (n) => n.snow > 0.3 },
  { say: ["It's Thursday. The bazaar's full today.", 'Tomorrow the shops are closed. Buy your bread today.'], when: (n) => n.week.thursday },
  { say: ['Where are you going?', 'Peace. I have to go.', 'Goodbye. God be with you.'] },
];
/** Two who pass each other. */
export const LANES: Bit[] = [
  { say: [SALAAM, SALAAM], again: 25 },
  { say: [SALAAM, 'Hello. How are you?', FINE], again: 60 },
  { say: ['Hello. How are you?', 'Are you well? In good health?'], again: 60 },
  { say: ['May you never be tired.', 'May you live long.'], again: 50 },
  { say: ['Good morning.', SALAAM], when: (n) => n.h < 10, again: 40 },
  { say: ['Good evening.', SALAAM], when: (n) => n.h > 17, again: 40 },
  { say: ['Goodbye. God be with you.', 'May you live long.'], again: 60 },
  { say: ['If you have no worries, buy a goat!'] },
];
export const ALOUD: Bit[] = [{ say: ["Come in under the roof, there's room."], loud: true }, { say: ["You're wet through. Go and stand under a roof!"], loud: true }];
/** What a keeper calls out of his shop or over his stall. */
export const CALLS: Bit[] = [
  { say: ['Bamyan potatoes!'], loud: true, trade: /potato|greens|fruit|grocer/, again: 22 },
  { say: ['Fresh tea!'], loud: true, trade: /tea|kebab|hotel|bolani/, again: 30 },
  { say: ["Come, it's cheap."], loud: true, again: 24 },
  { say: ['Have a look.'], loud: true, again: 30 },
  { say: ['Please, come in.'], again: 45 },
];
/** And in the thick of a big city's bazaar. */
export const CRIES: Bit[] = [
  ...CALLS,
  { say: ['Hot bread!'], loud: true, trade: /bread|bak|kebab|bolani/ },
  { say: ['Welcome. Come in.'], loud: true },
  { say: ["Come in! We're open late."], loud: true, when: (n) => n.h > 17.5 },
];
export const KIDS: Bit[] = [
  { say: ['Look!', 'Really?'], loud: true, again: 30 },
  { say: ['Look!'], loud: true, again: 25 },
  { say: ['Hey!', 'Look!', 'Well done!'], loud: true, again: 45 },
  { say: ['Hey!'], loud: true, again: 25 },
  { say: ['Well done!'], loud: true, again: 35 },
  { say: ['What is your name?'] },
  { say: ['No school today!', 'Really?'], loud: true, when: (n) => n.week.friday },
  { say: ['The ice is good for sliding today!', 'My snowball is bigger than your head!'], loud: true, when: (n) => n.snow > 0.3 },
];
/** In the fields they call across to each other. */
export const WORK: Bit[] = [
  { say: ['Bring some water.', 'Brother, give me a hand.'], loud: true, again: 70, when: day },
  { say: ['Brother, give me a hand.'], loud: true, again: 60 },
  { say: ['Bring some water.'], loud: true, again: 60 },
  { say: ["I'm worn out.", 'May you never be tired.'], loud: true, again: 80 },
  { say: ["It's a good year for potatoes."], loud: true, when: (n) => n.week.digging },
];
/** Heard through the wall of a house. */
export const AT_HOME: Bit[] = [
  ...TALK.slice(0, 8),
  { say: ['Come in, come in. Sit by the stove.', 'May you live long.'], when: (n) => n.cold > 0.3 },
  { say: [SALAAM, "You're our guest. The tea's hot."] },
  { say: ['Peace be upon you. Sit down and eat something.', 'May you live long.'] },
  { say: ['Good morning.', 'Is the tea ready?', "Yes, it's ready. Sit down."], when: (n) => n.h < 10 },
];
