/** The sheet beside the pause menu: where the player stands, in the story and in the valley. */
import type { Game } from '../core/types';
import { el } from './index';
import { lifeOf } from './book';
import { keyed } from './keys';
import { PLACES } from './places';
const clock = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export function now(root: HTMLElement, g: Game, goal: string, how: string) {
  const M = g.missions, list = M.list, cur = list.find((m) => m.id === M.active), next = cur ?? list.find((m) => !m.done), done = list.filter((m) => m.done).length, L = lifeOf(g), s = el('div', 'b-now', root);
  el('small', 'up', s, cur ? 'Mission' : next ? 'Next in the story' : 'The story is finished'); const h = el('h2', '', s, next?.title ?? 'Explore freely'); if (next) el('span', 'fa', h, next.dari);
  if (goal && goal !== next?.title) el('b', '', s, goal); if (how) keyed(el('p', '', s), how, g.input.usingPad); else if (!cur && !next) el('p', '', s, 'Work, drive, take pictures, travel to the lakes of Band-e Amir, or play a mission again from the map. The journal lists everything you can do.');
  const d = el('div', 'dots', s); d.setAttribute('aria-label', `${done} of ${list.length} missions done`); for (const m of list) el('i', m.done ? 'on' : m.id === cur?.id ? 'me' : '', d);
  const f = el('dl', '', s), row = (t: string, v: string) => { const r = el('div', '', f); el('dt', '', r, t); el('dd', '', r, v); }; row('Time of day', clock(g.sky.time)); row('In your pocket', `${M.money} afghani`); row('Pottery sherds', `${M.sherds} of 12`); if (L) row('Guide book places', `${L.book.size} of ${PLACES.filter((p) => p.t).length}`);
}
/** Which keys do what here, at the lower edge of the screen. */
export function legend(root: HTMLElement, pad: boolean, items: [string, string][]) { const e = el('div', 'b-legend', root); for (const [k, t] of items) { const s = el('span', '', e); keyed(s, `${k} ${t}`, pad); } return e; }
