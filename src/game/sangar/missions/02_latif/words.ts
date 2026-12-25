import type { Pair } from '../../../../core/read';
import { digits } from '../../../../core/read';
import { B, K, MATE, N, TAKEN, TEAM, THEM, type Line } from '../../words';
/** All that is spoken and shown in Latif's Roof. */
const L = MATE.name;
export const MISSION: { title: string; dari: string; sub: Pair } = { title: `${MATE.name}'s Roof`, dari: `بام ${MATE.dari}`, sub: ['Eleven nights later. Past the checkpoint and the searchlights, to the police post.', 'یازده شب بعد. از پیش تلاشی و نورافگن‌ها تا پوسته پولیس.'] };
export const HINT: Pair = [`${THEM.group} took ${MATE.name}'s brother ${TAKEN.name} to the police post. The town's rifles are there too.`, `${THEM.dari} ${TAKEN.dari}، برادر ${MATE.dari} را به پوسته پولیس برد. تفنگ‌های شهر هم آنجاست.`];
export const TEA = {
  came: [K, `Eleven nights ago ${THEM.group} came over the pass with trucks and guns. Now they hold our town.`, `یازده شب پیش ${THEM.dari} با موتر و تفنگ از کوتل آمد. حالا شهر ما دست آن‌هاست.`, 7],
  tax: [K, 'They forbid music. They closed the school. And we must pay them a tax for everything, even for this teapot.', 'موسیقی را منع کردند. مکتب را بستند. و از هر چیز مالیه می‌گیرند، حتی از همین چاینک.', 6],
  took: [L, `And they took my brother ${TAKEN.name}. You saw it: they threw him into a truck.`, `برادرم ${TAKEN.dari} را هم بردند. خودت دیدی: در موتر انداختندش.`, 5],
  why: [L, `He is the engineer who built the telephones of this country. Now ${THEM.group} wants him to work for them.`, `تیلفون‌های این وطن را او ساخته، انجنیر است. حالا ${THEM.dari} می‌خواهد برایشان کار کند.`, 6],
  where: [N, `${L}, where did they take your brother?`, `${MATE.dari}، برادرت را کجا بردند؟`, 2.4],
  book: [L, 'To the police post at the end of the bazaar. They sit there now, and they write every prisoner in a book.', 'به پوسته پولیس، در آخر بازار. حالا آنجا نشسته‌اند و نام هر بندی را در یک کتاب می‌نویسند.', 6],
  rifles: [L, 'They keep the rifles there too. They took one from every house.', 'تفنگ‌ها هم آنجاست. از هر خانه تفنگش را گرفتند.', 4],
  receipt: [K, 'Mine too. They even gave me a receipt.', 'از مرا هم. رسید هم دادند.', 3],
  tonight: [N, `Then we go tonight. We look for ${TAKEN.name}, and we take back your rifle.`, `پس امشب می‌رویم. ${TAKEN.dari} را می‌پالیم و تفنگت را پس می‌گیریم.`, 4],
  teapot: [K, 'Past a checkpoint and three searchlights? With what? With my teapot?', 'از پیش تلاشی و سه نورافگن؟ با چی؟ با چاینک من؟', 4],
  roof: [L, 'With me. I sit on a roof and watch the road. You walk, and on the radio I tell you when it is safe.', 'با مه. مه سر یک بام می‌شینم و سرک را می‌بینم. تو پیاده برو، و مه در مخابره می‌گویم چه وقت امن است.', 6],
} satisfies Record<string, Line>;
export const ROAD = {
  radio: [L, "Keep the radio in your ear, but don't talk: the guards would hear you. If you need me, lift your arm.", 'مخابره در گوشت باشد، مگر گپ نزن: پیره‌دارها می‌شنوند. اگر کارم داشتی، دستت را بالا کن.', 5],
  see: [L, 'I am up. When a light comes your way, I tell you.', 'بالا شدم. چراغ که طرفت آمد، برایت می‌گویم.', 4],
  low: [L, "From this roof I see you as far as the grocer's shop, half way. After that you are alone.", 'از این بام ترا تا دکان بقالی می‌بینم، تا نیم راه. بعد از آن تنها استی.', 4.6],
  tall: [L, 'From this roof I see the police post. If somebody comes, I warn you.', 'از این بام پوسته پولیس را می‌بینم. اگر کسی آمد، خبرت می‌کنم.', 4.6],
} satisfies Record<string, Line>;
/** His friend in his ear: short, and only when it helps him. */
export const EAR = {
  light: [['The light. Get down!', 'چراغ آمد. خم شو!'], ['The light is coming back.', 'چراغ پس می‌آید.'], ["Down. Don't move.", 'خم شو. شور نخور.']],
  turns: [['He is looking your way.', 'طرف تو سیل می‌کند.'], ['Careful, he is turning round.', 'احتیاط، رویش را می‌گرداند.']],
  now: [['Now. Go.', 'حالا. برو.'], ['The light has passed. Go.', 'چراغ تیر شد. برو.']],
} as const;
export const POST = {
  gun: [N, 'Here is their book. "Qurban, tea house. One old rifle. Receipt given."', 'کتاب‌شان اینجاست. «قربان، چایخانه. یک تفنگ کهنه. رسید داده شد.»', 4.6],
  taken: [N, `And here the guard writes: "${TAKEN.name}, engineer. He refuses to work for us. He also corrected my spelling."`, `و اینجا پیره‌دار نوشته: «${TAKEN.dari}، انجنیر. برای ما کار نمی‌کند. املای مرا هم اصلاح کرد.»`, 5.4],
  north: [N, `"Taken north at six, by order of ${THEM.leader}." ${THEM.leader} leads ${THEM.group}. So ${TAKEN.name} is not here any more.`, `«ساعت شش به امر ${THEM.leaderDari} به شمال برده شد.» ${THEM.leaderDari} کلان ${THEM.dari} است. پس ${TAKEN.dari} دیگر اینجا نیست.`, 6.4],
  call: [B, `Commander Qader here. Why did you not call me at ten?`, `قومندان قادر استم. چرا ساعت ده زنگ نزدی؟`, 3.6],
  asleep: [N, 'Everybody here is asleep.', 'اینجا همه خو استند.', 2.4],
  mine: [B, `You are not my guard. Listen, boy: this country has only one voice now, the voice of ${THEM.leader}.`, `تو پیره‌دار مه نیستی. گوش کن، بچه: این وطن حالا تنها یک صدا دارد، صدای ${THEM.leaderDari}.`, 5.6],
  truck: [B, 'I am sending my gun truck to you. In three minutes it is there, and then…', 'موتر ماشیندارم را پیشت روان می‌کنم. سه دقیقه بعد می‌رسد، و باز…', 3.8],
  wrong: [N, 'Wrong number.', 'نمبر غلط است.', 2.2],
  /** he took the rifle with them behind him: the radio of a guard calls them all */
  all: [B, 'Commander Qader here. All men to the police post! Somebody is taking the rifles.', 'قومندان قادر استم. همه به پوسته پولیس بیایید! کسی تفنگ‌ها را می‌برد.', 4],
  coming: [B, 'And send the gun truck.', 'موتر ماشیندار را هم روان کنید.', 2.2],
} satisfies Record<string, Line>;
export const FIGHT = {
  seen: [L, 'They are coming from both sides. Get behind the sandbags!', 'از دو طرف می‌آیند. پشت سنگر شو!', 3.4],
  alone: [N, 'Behind the sandbags. Breathe. Then shoot.', 'پشت سنگر. دم بگیر. بعد فیر کن.', 3],
  heavy: [L, 'All of them are down. But I hear an engine. That is the gun truck.', 'همه‌شان افتادند. مگر صدای ماشین می‌آید. موتر ماشیندار است.', 4.4],
} satisfies Record<string, Line>;
export const AFTER = {
  bamyan: ['A voice on the telephone', 'This is the night call. Bamyan, is all quiet?', 'زنگ شب است. بامیان، خیریت است؟', 3],
  quiet: [K, 'All quiet here.', 'اینجا خیریت است.', 2.2],
  like: [N, 'You sound just like one of their guards.', 'بیخی مثل پیره‌دارهای‌شان گپ می‌زنی.', 3],
  voice: [K, "Forty years of guests who shout and don't pay. I know how they talk.", 'چهل سال مهمان‌هایی داشتم که چیغ می‌زنند و پیسه نمی‌دهند. گپ زدن‌شان را یاد دارم.', 4.4],
  scratch: [K, 'Is that my rifle? You scratched it.', 'این تفنگ مه است؟ خط انداختی‌اش.', 3],
  late: [N, `${TAKEN.name} was here. They took him north at six. We came four hours too late.`, `${TAKEN.dari} اینجا بود. ساعت شش به شمال بردندش. ما چهار ساعت ناوقت رسیدیم.`, 4.6],
  alive: [L, 'But he is alive, and he corrects their spelling. That is my brother.', 'مگر زنده است، و املای‌شان را اصلاح می‌کند. برادر مه همین است.', 4.2],
  road: [L, 'So we go north and get him. But every town on the road has a post like this, and a commander like Qader.', 'پس به شمال می‌رویم و می‌آریمش. مگر هر شهر سر راه یک پوسته مثل این دارد، و یک قومندان مثل قادر.', 6],
  every: [N, 'Then we free every town on the road.', 'پس هر شهر سر راه را آزاد می‌کنیم.', 3],
  who: [K, 'And when they ask me who did this?', 'و اگر پرسیدند این کار کی بود؟', 3],
  wolf: [N, `Say it was the Grey Wolf, ${TEAM.name}. That is our name from today.`, `بگو کار ${TEAM.dari} بود. از امروز نام ما همین است.`, 4],
} satisfies Record<string, Line>;
export const LIGHTS: Record<'light1' | 'light2' | 'light3', Pair> = { light1: ['Checkpoint light', 'نورافگن تلاشی'], light2: ['Lane light', 'نورافگن کوچه'], light3: ['Post light', 'نورافگن پوسته'] };
export const SOUNDS: Record<'shutter' | 'generator' | 'hammer', Pair> = { shutter: ['Shutter', 'دروازه دکان'], generator: ['Generator', 'جنراتور'], hammer: ['Hammer', 'چکش'] };
export const ROOFS: Record<'low' | 'tall', { name: Pair; note: Pair; send: Pair }> = {
  low: { name: ['Low roof', 'بام پست'], note: ['Near. He sees the road as far as the bakery and the grocer.', 'نزدیک است. سرک را تا نانوایی و بقالی می‌بیند.'], send: [`Send ${L} up: low roof`, `${MATE.dari} را به بام پست روان کن`] },
  tall: { name: ['Tall house', 'خانه بلند'], note: ['Far. He sees the tinsmith, the police post and everybody who comes there.', 'دور است. حلبی‌ساز، پوسته پولیس و هر کسی را که آنجا بیاید می‌بیند.'], send: [`Send ${L} up: tall house`, `${MATE.dari} را به خانه بلند روان کن`] },
};
/** The goals, each with how it is done. */
export const GOAL = {
  roof: [[`Take ${L} to a roof`, `${MATE.dari} را به یک بام ببر`], ['C to creep. Shift is loud. Green ring: nobody hears you', '{C} بی‌صدا رفتن. {Shift} صدا دارد. حلقه سبز: کسی صدایت را نمی‌شنود']],
  rifle: [["Take back Kaka's rifle", 'تفنگ کاکا را پس بگیر'], ['It lies in the crate beside the hut', 'در صندوق پهلوی اتاقک است']],
  hold: [['Hold the post', 'پوسته را نگاه کن'], ['Right click aims, left click shoots. Chest and head bring a man down at once', 'با {RightClick} نشان بگیر، با {Click} فیر کن. سینه و سر، نفر را فوری می‌اندازد']],
  ready: [['Get ready for the gun truck', 'برای موتر ماشیندار آماده شو'], ['It comes from the east. Carry the gas bottle to where it will stop, or find a wall', 'از شرق می‌آید. بالون گاز را به جایی ببر که موتر ایستاد می‌شود، یا پشت یک دیوار شو']],
  stop: [['Stop the gun truck', 'موتر ماشیندار را ایستاد کن'], ["Shoot the gunner's head while he loads, or the engine, or the gas bottle beside it", 'وقتی ماشیندار را پر می‌کند، سر نفر را بزن؛ یا ماشین موتر را، یا بالون گاز پهلویش را']],
} satisfies Record<string, [Pair, Pair]>;
/** What E does, and the names on the marks and bars. */
export const DO = {
  post: ['Police post', 'پوسته پولیس'], rifle: ['Take the rifle', 'تفنگ را بگیر'], bullets: ['Take bullets', 'مرمی بگیر'], cable: ['Pull the battery cable', 'سیم بطری را بکش'], bottle: ['Take the gas bottle', 'بالون گاز را بگیر'], put: ['Put the bottle down', 'بالون را بمان'], gas: ['Gas bottle', 'بالون گاز'], here: ['It will stop here', 'اینجا ایستاد می‌شود'], truck: ['Gun truck', 'موتر ماشیندار'],
} satisfies Record<string, Pair>;
const men = (n: number): Pair => (n === 1 ? ['One man comes', 'یک نفر'] : ['Two men come', 'دو نفر']);
type Note = [title: Pair, text: Pair];
const note = (a: string, b: string, c: string, d: string): Note => [[a, b], [c, d]];
export const NOTE = {
  goal: (k: number): Note => [['Reach the police post', 'خود را به پوسته پولیس برسان'], k === 3 ? ['All three searchlights are dark', 'هر سه نورافگن گل است'] : [`If you dare: pull the battery cable behind a searchlight. ${k} of 3 dark`, `اگر دلش را داری: سیم بطری پشت نورافگن را بکش. ${digits(k)} از ۳ گل شد`]],
  post: note('The police post', 'پوسته پولیس', 'Two guards stand here. Come from behind and press E, or lead them away with a stone.', 'دو پیره‌دار اینجا ایستاد استند. از پشت بیا و {E} را بزن، یا با یک سنگ دورشان کن.'),
  ring: note('Your ring', 'حلقه تو', 'It shows how far the guards can hear you. It turns green while something louder covers you.', 'نشان می‌دهد پیره‌دارها تا کجا صدایت را می‌شنوند. وقتی یک صدای بلندتر صدایت را بپوشاند، سبز می‌شود.'),
  stone: note('A stone', 'سنگ', 'Hold 3, aim, let go. The guards go to where it falls, and the searchlights turn there.', '{3} را بگیر، نشان بگیر، ایلا کن. پیره‌دارها به جایی می‌روند که سنگ می‌افتد، و نورافگن‌ها هم آن طرف می‌گردند.'),
  light: note('The searchlight', 'نورافگن', 'It sees whoever stands in it. Get behind something, or get down and do not move until it has passed.', 'هر کسی را که در نورش باشد می‌بیند. پشت چیزی شو، یا خم شو و شور نخور تا تیر شود.'),
  signs: (near: boolean): Note => near ? note('Arm signs', 'اشاره دست', `${L} sees your arms. 2: he puts out the street lamps for a while. 1: the tinsmith hammers, if he can see you.`, `${MATE.dari} دستت را می‌بیند. {2}: چراغ‌های سرک را برای مدتی گل می‌کند. {1}: حلبی‌ساز چکش می‌زند، اگر ترا ببیند.`) : note('Arm signs', 'اشاره دست', `1: the tinsmith hammers. 2: ${L} puts out the street lamps for a while.`, `{1}: حلبی‌ساز چکش می‌زند. {2}: ${MATE.dari} چراغ‌های سرک را برای مدتی گل می‌کند.`),
  /** a searchlight has found him: once, and again soon after */
  found: (name: Pair, n: number): Note => [[`${name[0]}: it sees you`, `${name[1]} ترا دید`], n ? [`${men(n)[0]} to look. Do not be there.`, `${men(n)[1]} برای دیدن می‌آید. از آنجا دور شو.`] : ['Nobody is near enough to look.', 'کسی نزدیک نیست که بیاید.']],
  known: (name: Pair): Note => [[`${name[0]}: they know where you are`, `${name[1]}: جایت را یاد گرفتند`], ['It saw you twice. Get away from here.', 'دو بار ترا دید. از اینجا دور شو.']],
  dark: (name: Pair, k: number): Note => [[`${name[0]} is dark`, `${name[1]} گل شد`], [`${k} of 3. This pickup cannot bring guards to the fight any more.`, `${digits(k)} از ۳. این پیکپ دیگر پیره‌دار به جنگ آورده نمی‌تواند.`]],
  shotOut: (name: Pair): Note => [[`${name[0]} is dark`, `${name[1]} گل شد`], ['They shoot worse when no light is on you.', 'وقتی نور سرت نباشد، بدتر فیر می‌کنند.']],
  coming: note('A gun truck is on its way', 'یک موتر ماشیندار در راه است', 'It needs three minutes. It drives to where they last saw you.', 'سه دقیقه بعد می‌رسد. به جایی می‌رود که بار آخر ترا دیدند.'),
  seen: note('They have seen you', 'ترا دیدند', 'Get out of their sight and stay low. After a while they give up.', 'از پیش چشم‌شان گم شو و خم بمان. بعد از مدتی دست می‌کشند.'),
  lost: ['They have lost you', 'گمت کردند'] as Pair, still: ['The gun truck still comes.', 'موتر ماشیندار باز هم می‌آید.'] as Pair,
  leaves: note('The gun truck drives off', 'موتر ماشیندار رفت', 'They did not find you.', 'ترا پیدا نکردند.'),
  trap: note('Set a trap', 'تلک بمان', 'The gun truck will stop in the ring. Put the gas bottle there, get away, and shoot it when they stand beside it.', 'موتر ماشیندار در حلقه ایستاد می‌شود. بالون گاز را آنجا بمان، دور شو، و وقتی پهلویش ایستاد شدند فیر کن.'),
  fight: (n: number, k: number): Note => [[`${n} guards are coming`, `${digits(n)} پیره‌دار می‌آید`], k ? [`Each pickup that still runs brings two more. ${k} still ${k === 1 ? 'runs' : 'run'}.`, `هر پیکپ که هنوز کار می‌کند دو نفر دیگر می‌آرد. ${digits(k)} تا کار می‌کند.`] : ['None of their pickups runs any more. Nobody else comes.', 'هیچ پیکپ‌شان دیگر کار نمی‌کند. کس دیگر نمی‌آید.']],
  cover: note('Sangar', 'سنگر', 'A sangar is a wall you fight from, like these sandbags. Two of them shoot at a time. A yellow arc shows who takes aim. R loads.', 'سنگر دیواری است که از پشتش می‌جنگی، مثل این بوجی‌های ریگ. هر بار دو نفر فیر می‌کنند. کمان زرد نشان می‌دهد کی نشان می‌گیرد. {R} تفنگ را پر می‌کند.'),
  few: note('Few bullets left', 'مرمی کم مانده', 'There are more in the crate beside the hut.', 'در صندوق پهلوی اتاقک زیادتر است.'),
  bottle: note('The gas bottle', 'بالون گاز', 'One stands at the bolani stall. Take it, and you will see where the gun truck is going to stop.', 'یکی پیش کراچی بولانی است. بگیرش، باز می‌بینی موتر ماشیندار کجا ایستاد می‌شود.'),
  truck: note('The gun truck', 'موتر ماشیندار', 'A red line shows where it will shoot. Get behind a wall. Run when it stops shooting.', 'خط سرخ نشان می‌دهد کجا فیر می‌کند. پشت دیوار شو. وقتی فیرش بس شد، بدو.'),
  far: note('The tinsmith cannot see you from here', 'حلبی‌ساز از اینجا ترا نمی‌بیند', 'Come nearer to his door.', 'نزدیک دروازه‌اش بیا.'),
  roofFar: note(`${L} cannot see you from here`, `${MATE.dari} از اینجا ترا نمی‌بیند`, 'He sees about a hundred metres from his roof.', 'از بامش تا صد متر را می‌بیند.'),
  left: (n: number): Pair => [`${THEM.count}: ${n} left`, `${THEM.dari}: ${digits(n)} نفر مانده`],
  sees: ['Somebody sees something', 'کسی چیزی را می‌بیند'] as Pair, onYou: ['The light is on you', 'نور سر تو است'] as Pair, behind: ['Hidden from the light', 'از نور پت استی'] as Pair, unheard: ['Nobody hears you', 'کسی صدایت را نمی‌شنود'] as Pair,
};
