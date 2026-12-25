import { HERO, MATE, THEM } from '../../words';
/** Every text of this mission, English and Dari side by side. A spoken line: who, what, in Dari. Both stand as long as the longer one takes to read. */
export type Pair = readonly [en: string, dari: string];
export type Said = readonly [who: string, en: string, dari: string];
const N = HERO, L = MATE.name, B = THEM.boss, G = THEM.one;
export const secs = (l: Said) => Math.max(2.2, 1.2 + 0.34 * Math.max(l[1].split(' ').length, l[2].split(' ').length));

export const TITLE: Pair = ['Fifty-Five and Thirty-Eight', 'پنجاه و پنج و سی و هشت'];
export const SUB: Pair = ['Take the charges off the cliff. Not one shot.', 'صندوق‌ها را از کوه خنثا کن. حتی یک مرمی هم نی.'];
export const HINT: Pair = [`${L} is waiting at the foot of the great niche, after midnight`, `${MATE.dari} بعد از نیم شب پای تاق کلان منتظر است`];

export const FOOT = [
  [L, 'One in the morning. Three men are on the stairs, each with a lantern. And in the rock are the boxes.', 'یک بجهٔ شب است. سه نفر در زینه‌ها هستند، هر کدام با یک چراغ. و در دل کوه، صندوق‌ها.'],
  [N, `If the valley rises, ${B} brings the cliff down. As long as he can do that, nobody dares.`, `اگر مردم بخیزند، ${THEM.bossDari} کوه را می‌پرانه. تا وقتی این کار از دستش می‌آید، هیچ کس جرئت نمی‌کنه.`],
  [L, 'So tonight we take it out of his hand.', 'پس امشب از دستش می‌گیریم.'],
  [N, 'Without one shot. These walls have heard enough.', 'بی یک مرمی. این دیوارها بس شنیده‌اند.'],
  [L, 'Then leave me the rifle. How will you know the right cords?', 'پس تفنگ را به من بان. تارهای درست را چطور می‌شناسی؟'],
  [N, `${B} numbered them himself. He has only ever known one game.`, `${THEM.bossDari} خودش نمبر زده. او در زندگی فقط یک بازی را یاد دارد.`],
  [L, 'I stay here with Gorgak. When his ears go up, I tell you.', 'من با گرگک همینجا می‌مانم. گوش‌هایش که تیز شد، برایت می‌گویم.'],
] as const satisfies readonly Said[];

export const STAIRS = {
  first: [L, 'The first one walks from landing to landing. At each end he stops and looks at the wall.', 'اولی از یک صفه تا صفهٔ دیگر می‌رود. در هر سر می‌ایستد و دیوار را سیل می‌کنه.'],
  cable: [N, 'Old rock, new cable. It goes up.', 'سنگ کهنه، سیم نو. بالا می‌رود.'],
  held: [N, 'Sleep. In the morning somebody will untie you.', 'خواب شو. صبح کسی بازت می‌کنه.'],
  asleep: [N, 'This one guards his dreams.', 'این یکی از خواب‌هایش پهره می‌کنه.'],
  third: [L, 'Gorgak lifts his ears. Somebody is at the windows, up behind the head.', 'گرگک گوش‌هایش را تیز کرد. کسی پیش کلکین‌هاست، بالا پشت سر.'],
} as const satisfies Record<string, Said>;

export const BOX = {
  first: [
    [N, 'A number on the lid: fifty-five. And a number on every cord.', 'سر سرپوش یک نمبر است: پنجاه و پنج. و سر هر تار هم یک نمبر.'],
    [L, "Fifty-five. That is Salsal's height in metres.", 'پنجاه و پنج. قد صلصال به متر.'],
    [N, 'We played this in the caves. Two stones that make the number are friends. The one left over is a liar.', 'این را در سموچ‌ها بازی می‌کردیم. دو سنگ که نمبر را پوره کنند، رفیق‌اند. آن که می‌ماند، دروغگو است.'],
    [L, 'And whoever touched the liar had to ring the school bell.', 'و هر که به دروغگو دست می‌زد، باید زنگ مکتب را می‌زد.'],
  ],
  firstDone: [
    [N, 'Both friends are loose. Now my own battery, so that the lamp keeps blinking.', 'هر دو رفیق باز شد. حالا بتری خودم، که چراغ همانطور چشمک بزنه.'],
    [L, 'From down here it looks alive.', 'از پایین زنده معلوم می‌شود.'],
  ],
  second: [[N, 'Four cords. He is getting careful.', 'چهار تار. محتاط شده.']],
  secondDone: [[L, 'How many more?', 'چند تای دیگر مانده؟'], [N, 'The cable goes on up, to the head.', 'سیم هنوز بالا می‌رود، تا سر.']],
  third: [[N, "Thirty-eight? Up here, behind Salsal's head?", 'سی و هشت؟ اینجا بالا، پشت سر صلصال؟'], [L, 'They carried the boxes up in the dark. Maybe they mixed them up.', 'صندوق‌ها را در تاریکی بالا بردند. شاید گد کرده باشند.'], [N, 'Then I believe the lid, not the place.', 'پس گپ سرپوش را باور می‌کنم، نی جای را.']],
  fourth: [[N, "Thirty-eight. Shahmama's own number.", 'سی و هشت. نمبر خود شهمامه.']],
  fifth: [[N, 'And here is the lost fifty-five.', 'و اینجا پنجاه و پنجِ گم شده.']],
  last: [[N, 'No number on the lid. And five cords.', 'سر سرپوش نمبر نیست. و پنج تار دارد.'], [L, 'We only ever had two numbers, you and I and he.', 'ما هر سه همیشه فقط دو نمبر داشتیم.'], [N, 'Then he wants both. Fifty-five and thirty-eight.', 'پس هر دو را می‌خواهد. پنجاه و پنج و سی و هشت.']],
  lies: [N, 'It pulls back. This one is the liar.', 'پس می‌کشد. دروغگو همین است.'],
  again: [N, 'Fifty-five and thirty-eight together. Ninety-three.', 'پنجاه و پنج و سی و هشت یکجا. نود و سه.'],
} as const satisfies Record<string, Said | readonly Said[]>;

export const HEAD = [
  [N, 'Every box up here is dead. But the needle still moves.', 'هر صندوق اینجا مرده است. مگر سوزن هنوز شور می‌خورد.'],
  [L, 'Where does the cable go?', 'سیم کجا می‌رود؟'],
  [N, 'East. To Shahmama.', 'طرف آفتاب‌برآمد. پیش شهمامه.'],
  [L, 'I take the rope. We meet on top of the rock.', 'من ریسمان را می‌گیرم. سر کوه می‌بینیم.'],
] as const satisfies readonly Said[];

export const EDGE = [
  [L, 'Two men sit at her feet. So we come from above.', 'دو نفر پیش پایش شیشته‌اند. پس ما از بالا می‌آییم.'],
  [N, 'Is that rope good?', 'این ریسمان خوب است؟'],
  [L, "It pulled your uncle's pickup out of the river.", 'موتر کاکایت را از دریا کشید.'],
  [N, 'The pickup went back in.', 'موتر پس در دریا رفت.'],
  [L, 'That was the brakes. Where a red ribbon hangs, a foot finds a hold. The dark rock is loose, and the men down there have ears.', 'آن گناه برک بود. جایی که فیتهٔ سرخ است، پای جای دارد. سنگ سیاه سست است، و آن دو نفر گوش دارند.'],
] as const satisfies readonly Said[];
export const ROPE = {
  stone: [G, 'Who is up there?', 'کی آنجا بالا است؟'],
  still: [L, 'Do not move until the light is gone.', 'تا چراغ نرفته، شور نخور.'],
  slip: [L, 'The knot holds. Rest at the next ribbon.', 'گره محکم است. پیش فیتهٔ دیگر دم بگیر.'],
} as const satisfies Record<string, Said>;

export const CAVE = {
  needle: [
    [N, 'Five boxes are dead, and the needle still moves. He has a second hand on this.', 'پنج صندوق مرده، و سوزن هنوز شور می‌خورد. یک دست دیگر هم در کار است.'],
    [L, 'Where would he hide it?', 'کجا پتش می‌کنه؟'],
    [N, 'Where he hid everything. In our cave.', 'جایی که همه چیز را پت می‌کرد. در سموچ ما.'],
  ],
  stone: [
    [N, 'Three marks on one stone. Mine, yours and his. It is still here.', 'سه نشان سر یک سنگ. از من، از تو و از او. هنوز اینجاست.'],
    [L, 'He always made his the biggest.', 'او همیشه از خود را کلان‌تر می‌کشید.'],
  ],
  done: [
    [N, 'Now it is quiet. He has not forgotten the game.', 'حالا آرام شد. بازی را فراموش نکرده.'],
    [L, 'Then he has not forgotten us either.', 'پس ما را هم فراموش نکرده.'],
  ],
} as const satisfies Record<string, readonly Said[]>;

export const END = [
  [G, 'Cliff to Gholghola. All the lamps are blinking.', 'از کوه به غلغله. همهٔ چراغ‌ها چشمک می‌زنند.'],
  [B, 'Good. As long as they blink, nobody in this valley stands up.', 'خوب است. تا وقتی که چشمک می‌زنند، در این دره هیچ کس نمی‌خیزد.'],
  [L, 'They blink on my batteries. Until Friday, if it does not get colder.', 'با بتری‌های من چشمک می‌زنند. تا جمعه، اگر هوا سردتر نشود.'],
  [N, 'Sunrise is enough. Now the three guns on the hills.', 'تا آفتاب‌برآمد بس است. حالا آن سه توپ سر تپه‌ها.'],
] as const satisfies readonly Said[];

/** Goals and hints: what to do, and how. */
export const GOAL = {
  stairs: [['Go to the stairs in the cliff', 'The opening is to the right of the great niche'], ['به زینه‌های کوه برو', 'دروازه‌اش طرف راست تاق کلان است']],
  climb: [['Climb past the guards', 'C to creep. Get behind a man with a lantern, or let him walk away'], ['از پیش پهره‌دارها بالا برو', 'با C خمیده برو. از پشت نفر چراغ‌دار بیا، یا بان که دور شود']],
  gallery: [['Go through the gallery to the first box', 'The third man looks out of the windows. Pass behind him'], ['از دهلیز تا صندوق اول برو', 'نفر سوم از کلکین بیرون را سیل می‌کنه. از پشتش تیر شو']],
  box: [['Follow the cable to the next box', 'It runs along the wall'], ['سیم را تا صندوق دیگر بگیر و برو', 'سیم سر دیوار است']],
  open: [['Kneel down at the box', 'E'], ['پیش صندوق زانو بزن', 'E']],
  rope: [['Tie yourself to the rope', 'It lies at the edge'], ['خود را به ریسمان بسته کن', 'لب کوه است']],
  down: [['Climb down to the box on the rock', 'S down, W up, A and D sideways. Rest at the red ribbons'], ['تا صندوق روی سنگ پایین شو', 'S پایین، W بالا، A و D پهلو. پیش فیته‌های سرخ دم بگیر']],
  shelf: [['Climb down to the box on the ledge', 'It stands below you, to the right'], ['تا صندوق لب سنگ پایین شو', 'پایین، طرف راستت است']],
  needle: [['Follow the needle', 'It rises when you look and walk the right way. One man walks here'], ['از پشت سوزن برو', 'وقتی راه درست باشد، سوزن بالا می‌رود. اینجا یک نفر می‌گردد']],
  cave: [['Look at the box in the old cave', 'E'], ['صندوق را در سموچ کهنه ببین', 'E']],
} as const satisfies Record<string, readonly [readonly [string, string], readonly [string, string]]>;
export const WORK = {
  goal: (n: number | null): Pair => (n === null ? ['Loosen the cords that make both numbers together', 'تارهایی را باز کن که هر دو نمبر را یکجا پوره می‌کنند'] : [`Loosen the two cords that together make ${n}`, `دو تاری را باز کن که یکجا ${n.toLocaleString('fa-AF')} می‌شوند`]),
  keys: ['A and D choose a cord. Hold E only while the lamp is dark. S to step back', 'با A و D تار را انتخاب کن. E را فقط وقتی محکم بگیر که چراغ گل است. با S پس شو'],
  dark: ['The lamp is dark. Work', 'چراغ گل است. کار کن'], lit: ['The lamp is on. Let go!', 'چراغ روشن است. ایلا کن!'], wait: ['The lamp is on. Wait', 'چراغ روشن است. صبر کن'],
  lies: ['The cord pulls back', 'تار پس می‌کشد'], done: ['This box is dead', 'این صندوق مرده است'],
} as const;
export const LABEL = { box: ['Kneel at the box', 'پیش صندوق زانو بزن'], hold: ['Hold him quietly', 'آرام محکمش بگیر'], heard: ['He is listening', 'گوش گرفته است'], rope: ['Take the rope', 'ریسمان را بگیر'], needle: ['The needle', 'سوزن'], cave: ['Our old cave', 'سموچ کهنهٔ ما'], next: ['Box', 'صندوق'] } as const satisfies Record<string, Pair>;
export const HANDS = { rest: ['Good foothold. The hands rest', 'پای جای دارد. دست‌ها دم می‌گیرند'], fresh: ['Your hands are fresh', 'دست‌هایت تازه است'], tired: ['Your hands are getting tired', 'دست‌هایت مانده می‌شود'], burn: ['Your hands burn. Find a red ribbon', 'دست‌هایت می‌سوزد. یک فیتهٔ سرخ پیدا کن'], still: ['The torch is searching. Hang still', 'چراغ دستی می‌پالد. شور نخور'] } as const satisfies Record<string, Pair>;
export const LOST = {
  seen: ['He saw you and rang the post. Before morning every box would be changed. Go more quietly.', 'ترا دید و به پوسته زنگ زد. تا صبح همهٔ صندوق‌ها تبدیل می‌شود. آرام‌تر برو.'],
  bell: ['A bell rang at the guard post, and men came running. The cord that does not fit must stay where it is.', 'در پوسته زنگ خورد و نفرها دویدند. تاری که نمی‌خواند باید در جایش بماند.'],
  rock: ['The men below saw you on the rock. When their torch searches, hang still.', 'نفرهای پایین ترا سر سنگ دیدند. وقتی چراغ‌شان می‌پالد، شور نخور.'],
  hands: [`Your hands gave up, and ${L} pulled you up. Rest at every red ribbon.`, `دست‌هایت دیگر تاب نیاورد و ${MATE.dari} بالایت کشید. پیش هر فیتهٔ سرخ دم بگیر.`],
} as const satisfies Record<string, Pair>;
export const FACTS = { boxes: ['Boxes', 'صندوق‌ها'], shots: ['Shots', 'مرمی'], lamps: ['Lamps still blinking', 'چراغ‌هایی که چشمک می‌زنند'] } as const satisfies Record<string, Pair>;
