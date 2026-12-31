/** Pages of large cards to choose from: the city and the person of free play, and who leads a mission (heroes.ts). Light, without the game: the first file of the page shows them while everything else is still on its way (front.ts). */
import type { Pair } from '../core/read';
import { TESTERS } from '../core/testers';
import { LEADS } from '../game/sangar/words';
import { C } from './kilim';
type Text = readonly [english: string, dari?: string];
export interface Card {
  /** its data-id */ id: string;
  /** address of its picture */ img: string;
  name: Text;
  role: Text;
  can: Text[];
  /** a word in its upper corner */ tag?: Text;
}
export interface Page {
  head: Text;
  /** what the choice is for */ sub: Text;
  cards: Card[];
  /** the card that stands ready */ last: string;
  dari: boolean;
  pick(id: string): void;
  back(): void;
}
const CSS = `.b-heroes{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.5rem;background:rgba(12,8,5,.62);animation:b-show .25s}
.b-heroes h2{margin:0;font:500 2.5rem/1.1 Kufi;color:${C.plaster};text-align:center}.b-heroes h2 .fa{font-family:Vazirmatn;font-size:.8em;margin-left:1.1rem;color:#d8cdb5}.b-heroes .for{margin:.5rem 0 0;text-align:center;font-size:1.25rem;color:#f2bd6b}.b-heroes .for .fa{margin-left:.7rem}
.b-heroes .row{display:flex;gap:2rem}#ui .b-heroes .hero{position:relative;width:26rem;height:38rem;padding:0;overflow:hidden;text-align:left;background:${C.night} 50% 0/cover;color:${C.plaster};box-shadow:0 1rem 2.4rem rgba(10,6,3,.6);filter:saturate(.6) brightness(.78);transform:scale(.965);transition:filter .18s,transform .18s}
#ui .b-heroes.many .hero{width:21rem}#ui .b-heroes .hero:focus{filter:none;transform:none;outline:.22rem solid ${C.ochre};outline-offset:.3rem}
.b-heroes .txt{position:absolute;left:0;right:0;bottom:0;display:block;padding:6.5rem 1.5rem 1.3rem;background:linear-gradient(transparent,rgba(12,8,5,.8) 34%,rgba(12,8,5,.94))}.b-heroes .txt b{display:flex;justify-content:space-between;align-items:baseline;font:500 2rem/1.2 Kufi}.b-heroes .txt b .fa{font:500 1.6rem Vazirmatn}
.b-heroes .role{display:flex;justify-content:space-between;margin:.15rem 0 .7rem;font-size:1.22rem;color:#f2bd6b}.b-heroes .can{display:block;padding:.32rem 0;border-top:.07rem solid rgba(234,223,201,.2);font-size:1.14rem;line-height:1.32}.b-heroes .can .fa{display:block;text-align:right;font-size:1.02rem;line-height:1.6;color:#d8cdb5}
.b-heroes .tag{position:absolute;left:0;top:1.3rem;padding:.3rem 1rem .34rem 1.5rem;background:${C.ochre};color:${C.night};font:500 1.1rem Kufi;word-spacing:.14em}
@media (prefers-reduced-motion:reduce){.b-heroes,#ui .b-heroes .hero{animation:none;transition:none}}`;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: Element, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};
/** One page: a card for each choice, the one of last time in front. */
export function cards(root: HTMLElement, p: Page) {
  const m = el('div', 'b-heroes' + (p.cards.length > 2 ? ' many' : ''), root),
    two = (e: HTMLElement, t: Text) => {
      el('span', '', e, t[0]);
      if (p.dari && t[1]) el('span', 'fa', e, t[1]);
    };
  el('style', '', m, CSS);
  const h = el('div', '', m);
  two(el('h2', '', h), p.head);
  two(el('p', 'for', h), p.sub);
  const row = el('div', 'row', m);
  for (const k of p.cards) {
    const b = el('button', 'hero', row);
    b.dataset.id = k.id;
    b.style.backgroundImage = `url(${k.img})`;
    b.setAttribute('aria-label', [k.name[0], k.tag?.[0], k.role[0], ...k.can.map((c) => c[0])].filter(Boolean).join('. '));
    if (k.tag) two(el('span', 'tag', b), k.tag);
    const t = el('span', 'txt', b);
    two(el('b', '', t), k.name);
    two(el('span', 'role', t), k.role);
    for (const c of k.can) two(el('span', 'can', t), c);
    b.onpointerenter = () => b.focus({ preventScroll: true });
    b.onclick = () => p.pick(k.id);
  }
  const q = el('button', 'b-item', m, 'Back');
  q.dataset.id = 'back';
  q.onclick = p.back;
  (row.querySelector<HTMLElement>(`[data-id="${p.last}"]`) ?? (row.firstElementChild as HTMLElement | null))?.focus({ preventScroll: true });
}
const BASE = `${import.meta.env.BASE_URL}assets/ui/`;
/** Whom one plays in free play. */
export type Who = 'jan' | 'roya';
/** What is said of Arman Mohsen wherever he can be chosen. */
export const KNOWS: Pair = ['He knows every path', 'هر راه را بلد است'];
const FREE: Record<Who, Pick<Card, 'role' | 'can'>> = {
  jan: { role: KNOWS, can: [['Grew up here in the valley']] },
  roya: { role: ['Teacher'], can: [['Born in Bamyan, worked in Kabul'], ['Here to open a school']] },
};
/** The cities of free play, in the order of their cards. */
export const CITY = {
  bamyan: { name: ['Bamyan', 'بامیان'], role: ['The valley, the cliff and the lakes'], can: [['Work, races, games and trips'], ['Your house, your cars and your horse are here']], img: 'valley.webp' },
  kabul: { name: ['Kabul', 'کابل'], role: ['From Kote Sangi to Bala Hissar'], can: [['Streets, traffic and people'], ['Nothing to do here yet: no work, no games']], tag: ['Early look'], img: 'kabul.webp' },
} satisfies Record<string, Omit<Card, 'id'>>;
export type Town = keyof typeof CITY;
/** The cities this build can show: the one for testers has Bamyan alone. */
export const TOWNS = (TESTERS ? ['bamyan'] : Object.keys(CITY)) as Town[];
export const isTown = (id: string | null | undefined): id is Town => TOWNS.includes(id as Town);
const FOR: Text = ['Free play', 'بازی آزاد'];
/** Where free play begins. */
export function cityPage(root: HTMLElement, o: Pick<Page, 'dari' | 'back'> & { last: Town; pick(t: Town): void }) {
  cards(root, {
    head: ['Where do you play?'],
    sub: FOR,
    cards: TOWNS.map((t) => ({ ...CITY[t], id: 'city-' + t, img: BASE + CITY[t].img })),
    last: 'city-' + o.last,
    dari: o.dari,
    pick: (id) => o.pick(id.slice(5) as Town),
    back: o.back,
  });
}
/** Arman or Laila: there both can do the same. */
export function whoPage(root: HTMLElement, o: Pick<Page, 'dari' | 'back'> & { last: Who; pick(w: Who): void }) {
  cards(root, {
    head: ['Who do you play?'],
    sub: FOR,
    cards: (['jan', 'roya'] as const).map((w) => ({ ...FREE[w], id: 'lead-' + w, name: LEADS[w], img: `${BASE}hero_${w}.jpg` })),
    last: 'lead-' + o.last,
    dari: o.dari,
    pick: (id) => o.pick(id.slice(5) as Who),
    back: o.back,
  });
}
