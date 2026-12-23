import type { Game } from '../core/types';
import type { Life } from '../game/life';
import { GOODS } from '../game/life/goods';
import { el } from './index';
import { badge } from './mapdraw';
export const lifeOf = (g: Game) => (g.missions as unknown as { life?: Life }).life;
const icon = (kind: string, parent: Element) => { const c = el('canvas', '', parent); c.width = c.height = 96; const x = c.getContext('2d')!; x.translate(48, 48); badge(x, kind, 40); };
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
export type Tab = 'bag' | 'journal';
/** Bag and journal in one book. `go` sets a map waypoint, `eat` closes the book and eats. */
export function book(root: HTMLElement, g: Game, tab: Tab, act: { tab(t: Tab): void; go(x: number, z: number): void; eat(id: string): void }) {
  const L = lifeOf(g); const b = el('div', 'b-book', root), top = el('div', 'top', b); top.setAttribute('role', 'tablist'); for (const [t, n] of [['bag', 'Bag'], ['journal', 'Journal']] as [Tab, string][]) { const q = el('button', 'tab', top, n); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', String(t === tab)); q.onclick = () => act.tab(t); } el('div', 'r', top, `${g.missions.money} afghani`); const body = el('div', 'body', b); if (!L) return;
  if (tab === 'bag') {
    const e = el('div', 'en', body, 'Energy'); el('i', '', el('div', '', e)).style.width = L.energy + '%'; el('span', '', e, `${Math.round(L.energy)} of 100`); const ids = Object.keys(L.bag); if (!ids.length) el('p', '', body, 'Your bag is empty. Buy food in the bazaar.'); const w = el('div', 'things', body);
    for (const id of ids) { const q = GOODS[id]; if (!q) continue; const r = el('button', 'act', w); r.dataset.id = id; icon(q.shape === 'fruit' ? 'fruit' : q.shape === 'bottle' ? 'water' : q.shape, r); const m = el('div', '', r), n = el('b', '', m, `${q.name}, ${L.bag[id]}`); el('span', 'fa', n, q.dari); el('small', '', m, q.food ? `Gives ${q.food} energy` : 'To sell or give'); el('em', '', r, q.food ? (q.drink ? 'Drink' : 'Eat') : ''); r.onclick = () => q.food && act.eat(id); }
  } else {
    const w = el('div', 'things', body); for (const a of L.list) { const r = el('button', 'act', w); r.dataset.id = a.id; icon(a.icon, r); const m = el('div', '', r), n = el('b', '', m, a.title); el('span', 'fa', n, a.dari); el('small', '', m, a.note + (a.hours ? ` Open ${clock(a.hours[0])} to ${clock(a.hours[1])}.` : '')); const s = el('em', '', r); s.append(a.n ? `Done ${a.n} ${a.n === 1 ? 'time' : 'times'}` : 'Not yet'); if (a.best !== undefined) { el('br', '', s); s.append(`Best ${a.best}`); } r.onclick = () => act.go(a.x, a.z); }
    const fr = Object.entries(L.friends).filter(([, n]) => n); if (fr.length) { el('h3', '', body, 'People who know you'); for (const [n, k] of fr) el('p', '', body, `${n}: ${k >= 5 ? 'a good friend' : k >= 2 ? 'a friend' : k > 0 ? 'greets you by name' : 'has not forgiven you'}`); }
  }
  el('div', 'foot', b, tab === 'bag' ? 'Pick something to eat or drink it. B closes the bag.' : 'Pick an activity to set a waypoint. J closes the journal.');
  (body.querySelector('button') ?? top.querySelector<HTMLElement>('[aria-selected=true]'))?.focus({ preventScroll: true });
}
