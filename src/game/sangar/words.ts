/**
 * Every name of this story and all that is spoken in it. A name that changes is changed here and nowhere else.
 * The Dari lines are listed in docs/dari_to_check.md.
 */
/** The story as the title menu shows it. */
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
const L = MATE.name;
/** His brother, a grown man: the engineer who built the telephones and the radio of the country. They took him on the night they came. */
export const TAKEN = { name: 'Enayat', dari: 'عنایت' };
/** Who, what, in Dari, and how many seconds it stands. */
export type Line = [who: string, text: string, dari: string, secs: number];
export const MISSION = { title: `${MATE.name}'s Roof`, dari: `بام ${MATE.dari}`, sub: 'The first night. Past the checkpoint and the searchlights, to the police post.' };
// ---- in the tea house ----
export const TEA = {
  came: [K, `Eleven nights since ${THEM.group} came over the pass. A checkpoint on every road, and at the end of the bazaar they sit in our police post.`, `یازده شب شد که ${THEM.dari} از پشت کوه آمد. سر هر راه ایستاده‌اند.`, 7],
  tax: [K, 'No music, no school, and a tax on everything. Yesterday they taxed me for an empty teapot.', 'نه موسیقی، نه مکتب، و از هر چیز پیسه می‌گیرند. دیروز از من هم گرفتند.', 5.6],
  took: [L, `And they have my brother. ${TAKEN.name} built the telephones of this whole country. Now he must build theirs.`, `برادرم ${TAKEN.dari} پیش‌شان است. تیلفون‌های این وطن را او ساخته.`, 5.8],
  where: [N, 'Where is he?', 'کجاست؟', 2],
  book: [L, 'They held him at the police post. They write everything in a book there. And every rifle of this town is there too.', 'در پوسته بود. آنجا همه چیز را در کتاب می‌نویسند.', 6],
  receipt: [K, 'Mine as well. They gave me a receipt.', 'تفنگ مرا هم بردند. رسید دادند.', 3],
  tonight: [N, 'Then we go tonight.', 'پس امشب می‌رویم.', 2.2],
  teapot: [K, 'Past a checkpoint and three searchlights. With what? My teapot?', 'از پیش این همه چراغ؟ با چی؟ با چاینک من؟', 4],
  roof: [L, 'With me. I know every roof in this bazaar. I look out, you walk, and I tell you when.', 'با من. من هر بام این بازار را می‌شناسم. تو برو، من می‌گویم چه وقت.', 5.4],
} satisfies Record<string, Line>;
// ---- on the road ----
export const ROAD = {
  radio: ["Keep my radio in your ear and do not answer. They know a strange voice. Show me with your arm.", 'رادیو در گوشت باشد. گپ نزن. با دست نشان بده.'],
  see: [L, 'I see the whole road. When a light comes your way, you hear it from me.', 'تمام راه را می‌بینم. چراغ که آمد، برایت می‌گویم.', 4.8],
  low: [L, 'From here I see you as far as the grocer. After that you are alone.', 'تا دکان بقالی تو را می‌بینم.', 4.6],
  tall: [L, 'From here I see the post. Nobody comes near you without my word.', 'از اینجا پوسته را می‌بینم.', 4.6],
} as const;
/** His friend in his ear: short, and only when it helps him. */
export const EAR = {
  light: [['Light. Get down.', 'چراغ! پایین شو.'], ['The light comes back.', 'چراغ پس می‌آید.'], ['Down. Do not move.', 'پایین. شور نخور.']],
  turns: [['He looks your way.', 'طرف تو می‌بیند.'], ['Careful, he turns round.', 'احتیاط، روی گرداند.']],
  now: [['Now. Go.', 'حالا. برو.'], ['It has passed. Go.', 'تیر شد. برو.']],
} as const;
// ---- at the post ----
export const POST = {
  gun: [N, '"Qurban, tea house. One rifle, old. Receipt given." He was not joking.', 'رسید واقعاً است.', 4.6],
  taken: [N, `"${TAKEN.name}, engineer. Will not build our telephones. Corrected my spelling. Moved north at six, by order of ${THEM.leader}."`, `${TAKEN.dari}، انجنیر. املای مرا هم اصلاح کرد. ساعت شش به شمال برده شد.`, 6.4],
  call: [B, 'Post two. You did not call at ten.', 'پوستهٔ دو. ساعت ده زنگ نزدی.', 3.2],
  asleep: [N, 'Everybody here is asleep.', 'اینجا همه خواب هستند.', 2.4],
  mine: [B, `You are not my guard. Listen well, boy. This country has one voice now, and it is ${THEM.leader}'s.`, `تو پهره‌دار من نیستی. گوش کن بچه. این وطن حالا یک صدا دارد، صدای ${THEM.leaderDari}.`, 5.6],
  truck: [B, 'My truck is on its way. It needs three minutes. You will need all of them to', 'موتر من در راه است. سه دقیقه', 3.4],
  wrong: [N, 'Wrong number.', 'نمبر غلط است.', 2.2],
  /** he took the rifle with them behind him: the radio of a guard calls them all */
  all: [B, 'All men to the post. Somebody is at my rifles.', 'همه به پوسته بیایند. کسی پیش تفنگ‌های من است.', 3.6],
  coming: [B, 'And send the truck.', 'موتر را هم روان کنید.', 2.2],
} satisfies Record<string, Line>;
export const FIGHT = {
  seen: [L, 'They come from both sides. Get behind the sangar.', 'از دو طرف می‌آیند. پشت سنگر شو.', 3.4],
  alone: [N, 'Behind the sangar. Breathe. Then shoot.', 'پشت سنگر. نفس بگیر.', 3],
  heavy: [L, 'All of them are down. But I hear an engine. A heavy one.', 'یک موتر سنگین می‌آید.', 4.4],
} satisfies Record<string, Line>;
// ---- afterwards ----
export const AFTER = {
  bamyan: ['A voice on the line', 'Evening call. Bamyan?', 'بامیان؟', 2.6],
  quiet: [K, 'All quiet.', 'همه جا آرام است.', 2.2],
  like: [N, 'You sound just like one of them.', 'عین خودشان گپ می‌زنی.', 3],
  voice: [K, 'Forty years of guests who do not pay. One learns the voice.', 'چهل سال مهمان بی‌پیسه. آدم صدا را یاد می‌گیرد.', 4.4],
  scratch: [K, 'Is that my rifle? You scratched it.', 'این تفنگ من است؟ خط انداختی.', 3],
  late: [N, `They moved ${TAKEN.name} at six. We came four hours late.`, `${TAKEN.dari} را ساعت شش بردند. ما چهار ساعت ناوقت رسیدیم.`, 3.8],
  alive: [L, 'He is alive, and he corrects their spelling. That is my brother.', 'زنده است، و املای‌شان را اصلاح می‌کند. برادرم است دیگر.', 4.2],
  road: [L, 'Tomorrow I drive. Every town on the road has a post like this one, and a commander like this one.', 'فردا من موتر می‌رانم. سر راه، هر شهر یک قومندان دارد.', 5.4],
  every: [N, 'Then we go to every one of them.', 'پس پیش هر کدام می‌رویم.', 3],
  who: [K, 'And when they ask me who is calling?', 'اگر پرسیدند کی است، چی بگویم؟', 3.2],
  wolf: [N, `${TEAM.name}. ${TEAM.en[0].toUpperCase()}${TEAM.en.slice(1)}.`, `${TEAM.dari}.`, 4],
} satisfies Record<string, Line>;
// ---- what the screen says about them ----
export const LIGHTS = { light1: 'Checkpoint', light2: 'Lane light', light3: 'Post light' };
const men = (n: number) => (n === 1 ? 'One man comes' : 'Two men come');
export const NOTE = {
  goal: (k: number) => ['Reach the police post', k === 3 ? 'All three searchlights are dark' : `If you dare: pull the battery cable behind a searchlight. ${k} of 3 dark`] as const,
  post: ['The post', 'Two men stand here. From behind: E. Or lead them away with a stone.'],
  ring: ['Your ring', 'It shows how far they can hear you. It turns green while something louder covers you.'],
  stone: ['A stone', 'Hold 3, aim, let go. They go to where it falls, and the searchlights turn there.'],
  light: ['The searchlight', 'It sees whoever stands in it. Get behind something, or get down and do not move until it has passed.'],
  signs: (near: boolean) => ['Arm signs', near ? 'He sees your arms: 2 puts out the street lamps for a while. 1 tells the tinsmith to hammer, when he can see you.' : '1 tells the tinsmith to hammer. 2 lets ' + MATE.name + ' put out the street lamps for a while.'] as const,
  /** a searchlight has found him: once, and again soon after */
  found: (name: string, n: number) => [`${name}: the light is on you`, n ? `${men(n)} to look. Do not be there.` : 'Nobody is near enough to look.'] as const,
  known: (name: string) => [`${name}: they know the place`, 'Found twice. Get away from here.'] as const,
  dark: (name: string, k: number) => [`${name} is dark`, `${k} of 3. A pickup without its battery brings nobody to the fight.`] as const,
  shotOut: (name: string) => [`${name} is dark`, 'They shoot worse when no light is on you.'] as const,
  coming: ['A gun truck is on its way', 'It needs three minutes. It drives to where they last saw you.'],
  seen: ['They have seen you', 'Get out of their sight and stay low. After a while they give up.'],
  lost: 'They have lost you', still: 'The gun truck still comes.',
  leaves: ['The gun truck drives off', 'They did not find you.'],
  trap: ['Set a trap', 'The gun truck will stop in the ring. Put the bottle down in it, get away, and shoot it when they stand there.'],
  fight: (n: number, k: number) => [`${n} of them are coming`, k ? `Two more for each of their pickups that still runs. ${k} did.` : 'None of their pickups runs any more. Nobody else comes.'] as const,
  cover: ['Sangar', 'A sangar is a wall you fight from, like these sandbags. Two of them shoot at a time. A yellow arc shows who takes aim. R loads.'],
  sees: 'Somebody sees something', onYou: 'The light is on you', behind: 'Hidden from the light',
} as const;
