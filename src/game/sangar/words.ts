import type { HeroId } from './info';
/** The names of this story. What is spoken stands in the words.ts of each mission. Since December 2026 people are called differently than the code calls them: jan is Arman, latif Sohrab, roya Arezu (Laila until January 2027), ali Omid, enayat Farhad, qader Jawad, sardar Zamir, and Kaka Qurban is Kaka Rahim. The old missions keep the old names. */
export const STORY = { title: 'Salsal', dari: 'سنگر' };
/** The four friends who fight back. Arman Mohsen leads them, Sohrab is with him from the first night; Arezu joins in Mazar-e Sharif, Omid in Herat. The wolf Gorgak has his place in another mission. */
export const TEAM = { name: 'Gorg-e Khakestari', en: 'the Grey Wolf', dari: 'گرگ خاکستری' };
/** The enemy: an invented movement that began as a small band in the civil war and wants one law and one voice. Its men come from every province. No flag, no sign, no people and no faith belongs to it. */
export const THEM = {
  group: 'the Dark Army',
  /** where a line begins with it */ Group: 'The Dark Army',
  dari: 'لشکر تاریک',
  one: 'Guard',
  count: 'Dark Army',
  /** its leader; every city has a commander of his own under him */ leader: 'Zamir',
  leaderDari: 'سردار',
  /** the commander of Bamyan, whom Arman Mohsen and Sohrab knew as boys */ boss: 'Commander Jawad',
  bossDari: 'قومندان قادر',
};
/** The four who can lead. Who is unlocked stands in the saved game (Tale.leads). */
export const LEADS: Record<HeroId, readonly [english: string, dari: string]> = {
  jan: ['Arman Mohsen', 'جان محسن'],
  latif: ['Sohrab', 'لطیف'],
  roya: ['Arezu', 'رویا'],
  ali: ['Omid', 'علی'],
};
/** Whoever leads this mission: as the speaker or inside a spoken line the game puts the name in. For the missions that Arman Mohsen leads alone, N. */
export const HERO = '{hero}',
  HERO_DARI = '{hero-dari}';
export const N = LEADS.jan[0],
  K = 'Kaka Rahim',
  B = THEM.boss;
/** The street, the map and the hero himself belong to both games and are written with the names of the old missions. While Sangar is played (`on`, set in missions.ts), `called` gives them the names of this story. */
export const OLD = { on: false, /** Arezu is played */ she: false, me: 'Jan Mohsen', kaka: 'Kaka Qurban' };
/** What people call the hero, a man or a woman. */
const KIN = { son: ['son', 'daughter'], brother: ['brother', 'sister'], Brother: ['Brother', 'Sister'], uncle: ['uncle', 'auntie'] };
/* his own tea house burns down in the first night: the one that is left is not his */ export const called = (s: string) => {
  if (s.includes('{')) s = s.replace(/\{(son|brother|Brother|uncle)\}/g, (_, k: keyof typeof KIN) => KIN[k][+OLD.she]);
  if (OLD.she) s = s.replaceAll(OLD.me, LEADS.roya[0]);
  return OLD.on ? s.replaceAll(OLD.me, N).replaceAll(`${OLD.kaka}'s tea house`, 'The tea house').replaceAll(OLD.kaka, K) : s;
};
/** The friend on the roof, and how he looks. */
export const MATE = { name: 'Sohrab', dari: 'لطیف', model: 'man_a' as const, look: 60 };
/** His brother, a grown man: the engineer who built the telephones and the radio of the country. They took him on the night they came. */
export const TAKEN = { name: 'Farhad', dari: 'عنایت' };
/** The guns on the roll cage of the buggy. */
export const ARMS: Record<string, [string, string]> = {
  mate: ['Your friend is on the gun', 'رفیقت پشت سلاح است'],
  mateKeys: ['Hold {RightClick} to take it yourself.', '{RightClick} را محکم بگیر تا خودت بگیری.'],
  matePad: ['Hold {LB} to take it yourself.', '{LB} را محکم بگیر تا خودت بگیری.'],
  m2: ['Machine gun', 'ماشیندار'],
  mk19: ['Grenade launcher', 'بم‌انداز'],
  full: ['Ammunition is full again', 'مرمی دوباره پوره شد'],
  title: ['Guns on the buggy', 'سلاح موتر صحرایی'],
  keys: ['{Click} shoots, {RightClick} aims, {Q} switches guns.', '{Click} فیر می‌کند، {RightClick} نشان می‌گیرد، {Q} سلاح را تبدیل می‌کند.'],
  pad: ['{RB} shoots, {LB} aims, {Y} changes the gun.', '{RB} فیر می‌کند، {LB} نشان می‌گیرد، {Y} سلاح را تبدیل می‌کند.'],
};
/** What the cards at the end of more than one mission count. */
export const COUNT = {
  time: ['Time', 'وقت'],
  seen: ['Times seen', 'چند بار ترا دیدند'],
  hit: ['Shots on target', 'فیرهایی که خورد'],
  trucks: ['Gun trucks stopped', 'موترهای ماشیندار که ایستاد شد'],
} satisfies Record<string, [string, string]>;
/** Who, what, in Dari, and how many seconds it stands. */
export type Line = [who: string, text: string, dari: string, secs: number];
