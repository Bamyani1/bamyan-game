/** The names of this story. A name that changes is changed here and nowhere else. What is spoken stands in the words.ts of each mission. */
export const STORY = { title: 'Sangar', dari: 'سنگر' };
/** The four friends who fight back. Jan Mohsen leads them, Latif is with him from the first night; Roya joins in Mazar-e Sharif, Ali in Herat. The wolf Gorgak has his place in another mission. */
export const TEAM = { name: 'Gorg-e Khakestari', en: 'the Grey Wolf', dari: 'گرگ خاکستری' };
/** The enemy: an invented movement that began as a small band in the civil war and wants one law and one voice. Its men come from every province. No flag, no sign, no people and no faith belongs to it. */
export const THEM = { group: 'the Dark Army', dari: 'لشکر تاریک', one: 'Guard', count: 'Dark Army', /** its leader; every city has a commander of his own under him */ leader: 'Sardar', leaderDari: 'سردار', /** the commander of Bamyan, whom Jan Mohsen and Latif knew as boys */ boss: 'Commander Qader', bossDari: 'قومندان قادر' };
/** Who the player is in this mission. Jan Mohsen leads a team of four; whoever may be chosen later speaks these lines under his or her own name. */
export const HERO = 'Jan Mohsen';
export const N = HERO, K = 'Kaka Qurban', B = THEM.boss;
/** The friend on the roof, and how he looks. */
export const MATE = { name: 'Latif', dari: 'لطیف', model: 'man_a' as const, look: 60 };
/** His brother, a grown man: the engineer who built the telephones and the radio of the country. They took him on the night they came. */
export const TAKEN = { name: 'Enayat', dari: 'عنایت' };
/** Who, what, in Dari, and how many seconds it stands. */
export type Line = [who: string, text: string, dari: string, secs: number];
