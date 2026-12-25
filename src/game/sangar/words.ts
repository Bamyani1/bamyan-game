import type { HeroId } from './info';
/** The names of this story. A name that changes is changed here and nowhere else. What is spoken stands in the words.ts of each mission. */
export const STORY = { title: 'Sangar', dari: 'سنگر' };
/** The four friends who fight back. Jan Mohsen leads them, Latif is with him from the first night; Roya joins in Mazar-e Sharif, Ali in Herat. The wolf Gorgak has his place in another mission. */
export const TEAM = { name: 'Gorg-e Khakestari', en: 'the Grey Wolf', dari: 'گرگ خاکستری' };
/** The enemy: an invented movement that began as a small band in the civil war and wants one law and one voice. Its men come from every province. No flag, no sign, no people and no faith belongs to it. */
export const THEM = {
  group: 'the Dark Army',
  /** where a line begins with it */ Group: 'The Dark Army',
  dari: 'لشکر تاریک',
  one: 'Guard',
  count: 'Dark Army',
  /** its leader; every city has a commander of his own under him */ leader: 'Sardar',
  leaderDari: 'سردار',
  /** the commander of Bamyan, whom Jan Mohsen and Latif knew as boys */ boss: 'Commander Qader',
  bossDari: 'قومندان قادر',
};
/** The four who can lead. Who is unlocked stands in the saved game (Tale.leads). */
export const LEADS: Record<HeroId, readonly [english: string, dari: string]> = {
  jan: ['Jan Mohsen', 'جان محسن'],
  latif: ['Latif', 'لطیف'],
  roya: ['Roya', 'رویا'],
  ali: ['Ali', 'علی'],
};
/** Whoever leads this mission: as the speaker or inside a spoken line the game puts the name in. For the missions that Jan Mohsen leads alone, N. */
export const HERO = '{hero}',
  HERO_DARI = '{hero-dari}';
export const N = LEADS.jan[0],
  K = 'Kaka Qurban',
  B = THEM.boss;
/** The friend on the roof, and how he looks. */
export const MATE = { name: 'Latif', dari: 'لطیف', model: 'man_a' as const, look: 60 };
/** His brother, a grown man: the engineer who built the telephones and the radio of the country. They took him on the night they came. */
export const TAKEN = { name: 'Enayat', dari: 'عنایت' };
/** The guns on the roll cage of the buggy. */
export const ARMS: Record<string, [string, string]> = {
  mate: ['Your friend mans the gun', 'رفیقت پشت سلاح است'],
  mateKeys: ['Hold {RightClick} to take it yourself.', '{RightClick} را محکم بگیر تا خودت بگیری.'],
  matePad: ['Hold {LB} to take it yourself.', '{LB} را محکم بگیر تا خودت بگیری.'],
  m2: ['Machine gun', 'ماشیندار'],
  mk19: ['Grenade launcher', 'بم‌انداز'],
  full: ['Ammunition is full again', 'مرمی دوباره پوره شد'],
  title: ['Guns on the buggy', 'سلاح موتر صحرایی'],
  keys: ['{Click} shoots, {RightClick} aims, {Q} changes the gun.', '{Click} فیر می‌کند، {RightClick} نشان می‌گیرد، {Q} سلاح را تبدیل می‌کند.'],
  pad: ['{RB} shoots, {LB} aims, {Y} changes the gun.', '{RB} فیر می‌کند، {LB} نشان می‌گیرد، {Y} سلاح را تبدیل می‌کند.'],
};
/** What the cards at the end of more than one mission count. */
export const COUNT = {
  time: ['Time', 'وقت'],
  seen: ['Times seen', 'چند بار ترا دیدند'],
  hit: ['Shots that hit', 'فیرهایی که خورد'],
  trucks: ['Gun trucks stopped', 'موترهای ماشیندار که ایستاد شد'],
} satisfies Record<string, [string, string]>;
/** Who, what, in Dari, and how many seconds it stands. */
export type Line = [who: string, text: string, dari: string, secs: number];
