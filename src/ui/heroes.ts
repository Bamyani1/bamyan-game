import type { Pair } from '../core/read';
import { stands } from '../core/later';
import type { Game } from '../core/types';
import type { HeroId } from '../game/sangar/info';
import { LEADS } from '../game/sangar/words';
import { TRAITS, type Trait } from '../game/team/heroes';
import { el } from './index';
import { C } from './kilim';
const CSS = `.b-heroes{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.5rem;background:rgba(12,8,5,.62);animation:b-show .25s}
.b-heroes h2{margin:0;font:500 2.5rem/1.1 Kufi;color:${C.plaster};text-align:center}.b-heroes h2 .fa{font-family:Vazirmatn;font-size:.8em;margin-left:1.1rem;color:#d8cdb5}.b-heroes .for{margin:.5rem 0 0;text-align:center;font-size:1.25rem;color:#f2bd6b}.b-heroes .for .fa{margin-left:.7rem}
.b-heroes .row{display:flex;gap:2rem}#ui .b-heroes .hero{position:relative;width:26rem;height:38rem;padding:0;overflow:hidden;text-align:left;background:${C.night} 50% 0/cover;color:${C.plaster};box-shadow:0 1rem 2.4rem rgba(10,6,3,.6);filter:saturate(.6) brightness(.78);transform:scale(.965);transition:filter .18s,transform .18s}
#ui .b-heroes.many .hero{width:21rem}#ui .b-heroes .hero:focus{filter:none;transform:none;outline:.22rem solid ${C.ochre};outline-offset:.3rem}
.b-heroes .txt{position:absolute;left:0;right:0;bottom:0;display:block;padding:6.5rem 1.5rem 1.3rem;background:linear-gradient(transparent,rgba(12,8,5,.8) 34%,rgba(12,8,5,.94))}.b-heroes .txt b{display:flex;justify-content:space-between;align-items:baseline;font:500 2rem/1.2 Kufi}.b-heroes .txt b .fa{font:500 1.6rem Vazirmatn}
.b-heroes .role{display:flex;justify-content:space-between;margin:.15rem 0 .7rem;font-size:1.22rem;color:#f2bd6b}.b-heroes .can{display:block;padding:.32rem 0;border-top:.07rem solid rgba(234,223,201,.2);font-size:1.14rem;line-height:1.32}.b-heroes .can .fa{display:block;text-align:right;font-size:1.02rem;line-height:1.6;color:#d8cdb5}
@media (prefers-reduced-motion:reduce){.b-heroes,#ui .b-heroes .hero{animation:none;transition:none}}`;
/** Whom one plays in free play: there both can do the same. */
const FREE: Partial<Record<HeroId, Pick<Trait, 'role' | 'can'>>> = {
  jan: { role: TRAITS.jan.role, can: [['Grew up here in the valley']] },
  roya: { role: ['Teacher'], can: [['Born in Bamyan, worked in Kabul'], ['Here to open a school']] },
};
/** The page before a mission that more than one of the team may lead: a card for each who has joined, the one of last time in front. */
export function heroes(
  root: HTMLElement,
  g: Game,
  mission: { title: string; dari?: string },
  list: HeroId[],
  last: HeroId,
  pick: (h: HeroId) => void,
  back: () => void,
  free = false,
) {
  const m = el('div', 'b-heroes' + (list.length > 2 ? ' many' : ''), root),
    fa = g.settings.dari,
    two = (e: HTMLElement, t: readonly [string, string?]) => {
      el('span', '', e, t[0]);
      if (fa && t[1]) el('span', 'fa', e, t[1]);
    };
  el('style', '', m, CSS);
  const h = el('div', '', m);
  two(el('h2', '', h), free ? ['Who do you play?'] : ['Who leads?', 'کی پیش می‌رود؟']);
  two(el('p', 'for', h), [mission.title, mission.dari]);
  const row = el('div', 'row', h.parentElement!);
  for (const k of list) {
    const b = el('button', 'hero', row),
      T = (free && FREE[k]) || TRAITS[k];
    b.dataset.id = 'lead-' + k;
    b.style.backgroundImage = `url(${g.assets.base}ui/hero_${k}.jpg)`;
    b.setAttribute('aria-label', `${LEADS[k][0]}. ${T.role[0]}. ${T.can.map((c: Pair) => c[0]).join('. ')}`);
    const t = el('span', 'txt', b);
    two(el('b', '', t), LEADS[k]);
    two(el('span', 'role', t), T.role);
    for (const c of T.can) two(el('span', 'can', t), c);
    b.onpointerenter = () => b.focus({ preventScroll: true });
    b.onclick = () => pick(k);
  }
  const q = el('button', 'b-item', m, 'Back');
  q.dataset.id = 'back';
  q.onclick = back;
  (row.querySelector<HTMLElement>(`[data-id=lead-${last}]`) ?? (row.firstElementChild as HTMLElement | null))?.focus({ preventScroll: true });
}
/** Loads the portraits beforehand, so that no card stands there without a face. */
export const portraits = async (g: Game, list: HeroId[]) => {
  await stands;
  for (const k of list) new Image().src = `${g.assets.base}ui/hero_${k}.jpg`;
};
