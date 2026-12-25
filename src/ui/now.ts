/** The sheet beside the pause menu: where the player stands, in the story and in the valley. */
import { en, fa, type Words } from '../core/read';
import type { Game } from '../core/types';
import { el } from './index';
import { lifeOf } from './book';
import { drawn, keyed } from './keys';
import { PLACES } from './places';
const clock = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export function now(root: HTMLElement, g: Game, goal: Words, how: Words) {
  const M = g.missions, list = M.list, cur = list.find((m) => m.id === M.active), next = cur ?? list.find((m) => !m.done), done = list.filter((m) => m.done).length, L = lifeOf(g), s = el('div', 'b-now', root);
  el('small', 'up', s, cur ? 'Mission' : next ? 'Next in the story' : 'The story is finished'); const h = el('h2', '', s, next?.title ?? 'Explore freely'); if (next) el('span', 'fa', h, next.dari); if (M.why) { el('p', 'why', s, M.why[0]); if (g.settings.dari) el('p', 'fa why', s, M.why[1]); }
  const d2 = g.settings.dari; if (goal && en(goal) !== next?.title) { el('b', '', s, en(goal)); if (d2 && fa(goal)) el('b', 'fa', s, fa(goal)); } if (how) { keyed(el('p', '', s), en(how), g.input.usingPad); if (d2 && fa(how)) keyed(el('p', 'fa', s), fa(how), g.input.usingPad); } else if (!cur && !next) el('p', '', s, 'Work, drive, take pictures, travel to the lakes of Band-e Amir, or play a mission again from the map. The journal lists everything you can do.');
  const d = el('div', 'dots', s); d.setAttribute('aria-label', `${done} of ${list.length} missions done`); for (const m of list) el('i', m.done ? 'on' : m.id === cur?.id ? 'me' : '', d);
  const f = el('dl', '', s), row = (t: string, v: string) => { const r = el('div', '', f); el('dt', '', r, t); el('dd', '', r, v); }; row('Time of day', clock(g.sky.time)); row('In your pocket', `${M.money} afghani`); row('Pottery sherds', `${M.sherds} of 12`); if (L) row('Guide book places', `${L.book.size} of ${PLACES.filter((p) => p.t).length}`);
}
/** Which keys do what here, at the lower edge of the screen. */
export function legend(root: HTMLElement, pad: boolean, items: [string, string][]) { const e = el('div', 'b-legend', root); for (const [k, t] of items) { const s = el('span', '', e); drawn(s, `${k} ${t}`, pad); } return e; }
