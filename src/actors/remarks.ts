import type { Game } from '../core/types';
import type { Soul } from './ambient';
import type { Day } from './day';
import type { Wear } from './outfits';
/** Small things people say about what they see: the weather, the day, his clothes, how he came. */
const R = Math.random, said: string[] = [];
type Set = [when: boolean, ...lines: string[]];
export function remark(g: Game, s: Soul, D: Day): string | null {
  const w = (g.player as unknown as { worn: Wear }).worn, sky = g.sky, h = sky.time, W = D.amb.folk.week, cold = sky.season === 'winter', warm = sky.season === 'summer', m = s.p.model, child = m === 'boy' || !!s.p.girl, keeper = s.job === 'shop' && !!D.amb.folk.front(s), rides = g.time - D.rode < 45, look = D.ridden, digs = sky.season === 'autumn';
  const sets: Set[] = [
    [sky.rain > 0.35 && !!s.dry, 'Come under, there is room.', 'It will stop. It always stops. When, I cannot say.', 'My roof at home is drinking this too.'],
    [sky.rain > 0.35 && !s.dry && !child, 'You are wet through. Go and stand somewhere!'],
    [sky.snow > 0.3, 'Snow on my beard, and I am not even old.', 'Good for the fields, bad for the knees.'],
    [sky.lie > 0.3 && sky.snow < 0.2 && child, 'I know where the ice is good. I will not tell.', 'My snowball is bigger than your head.'],
    [sky.lie > 0.3 && sky.snow < 0.2 && !child, 'Did you clear your roof? Mine groaned all night.', 'Walk like a duck, brother. It is ice.'],
    [sky.wind > 0.7 && !child, 'Hold on to your hat. If it goes, it goes to Kabul.'],
    [W.friday && !child, 'It is Friday. Even the donkeys walk slower.', 'Half the shops are asleep today. Come back tomorrow.'], [W.friday && child, 'No school today!'],
    [W.thursday && h > 12.5 && !child, 'Thursday! Everybody wants everything at once.', 'Tomorrow the shops are shut. Buy your bread today.'],
    [!W.school && !W.friday && child, 'No school until the snow goes.'],
    [digs && W.digging && !child, 'The potatoes are out of the ground. So is my back.', 'A good year for potatoes. The sacks do not close.'],
    [w.over === 'chapan', 'That is a chapan! Now you look like somebody\'s uncle.', 'A fine chapan. Turn round, let me see the back.'],
    [w.over === 'coat' && warm, 'A wool coat, in this sun? Are you hiding a sheep?'], [w.over === 'coat' && cold, 'A good coat. This winter bites.'],
    [w.over === 'none' && cold, 'Put something on, you will catch your death!', 'I am cold from looking at you.'],
    [w.suit === 'white', 'White clothes on this street. You are a brave man.'], [w.head !== 'bare', 'The pakol suits you. It makes you taller.'], [w.scarf === 'wine' || w.scarf === 'green', 'Where did you find that scarf? My wife will ask me.'],
    [rides && look === 'bicycle', 'A bicycle! My knees remember those.'], [rides && look === 'motorbike', 'One turn on your motorbike? Only to the corner.'], [rides && !/bicycle|motorbike/.test(look), 'Is that yours? What does it drink?', 'Wash it, and people will think you are rich.'],
    [g.time - D.raced < 90, 'Was that you, driving like the wind? There are children here.', 'I jumped into my own potatoes when you came by.'],
    [keeper && h < 9.2, 'You are my first today. That brings luck.'], [keeper && h > 17, 'I am counting the last hour now.'],
    [D.good > 4 && !child, 'You are the one who helps. People talk about it.', 'I heard a good word about you at the tea house.'],
  ];
  const all = sets.filter((q) => q[0]).flatMap((q) => q.slice(1) as string[]).filter((l) => !said.includes(l)); if (!all.length) return null; const l = all[Math.floor(R() * all.length)]; said.push(l); if (said.length > 7) said.shift(); return l;
}
/** What the man in a shop says about his own people. */
const ABOUT: Record<string, string[]> = { brother: ['{} has a place down the road. He got the looks, I got the sense.', 'If you see {}, tell him he owes me forty afghani.'], cousin: ['{} sells here too. We eat together on Fridays.'], father: ['{} taught me to count. He still counts after me.'], son: ['{} works here too. He says I talk too much.'], 'old friend': ['{} and I have sat here since before the road was paved.'], neighbour: ['{} opens before me every day. I pretend not to see it.', 'Leave your things with {}. He watches better than I do.'] };
export function about(they: string, name: string) { const l = ABOUT[they]; return l[Math.floor(R() * l.length)].replace('{}', `My ${they} ${name}`).replace(/ My /g, ' my '); }
