import type { Game } from '../core/types';
import type { Life } from '../game/life';
import { GOODS } from '../game/life/goods';
import { el } from './index';
import { arrow, badge, TINT } from './mapdraw';
import { hint } from './keys';
import { GUIDE, wayTo, type Place } from './places';
import type { Hud } from './index';
export const lifeOf = (g: Game) => (g.missions as unknown as { life?: Life }).life;
const icon = (kind: string, parent: Element) => { const c = el('canvas', '', parent); c.width = c.height = 96; const x = c.getContext('2d')!; x.translate(48, 48); badge(x, kind, 40); };
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
export type Tab = 'bag' | 'journal' | 'guide';
/** Bag and journal in one book. `go` sets a map waypoint, `eat` closes the book and eats. */
export function book(root: HTMLElement, g: Game, tab: Tab, act: { id?: string; tab(t: Tab, id?: string): void; map(p: Place): void; go(x: number, z: number): void; eat(id: string): void }) {
  const L = lifeOf(g); const b = el('div', 'b-book', root), top = el('div', 'top', b); top.setAttribute('role', 'tablist'); for (const [t, n] of [['bag', 'Bag'], ['journal', 'Journal'], ['guide', 'Guide book']] as [Tab, string][]) { const q = el('button', 'tab', top, n); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', String(t === tab)); q.onclick = () => act.tab(t); } el('div', 'r', top, `${g.missions.money} afghani`); const body = el('div', 'body', b); if (!L) return;
  if (tab === 'bag') {
    const e = el('div', 'en', body, 'Energy'); el('i', '', el('div', '', e)).style.width = L.energy + '%'; el('span', '', e, `${Math.round(L.energy)} of 100`); const ids = Object.keys(L.bag); if (!ids.length) el('p', '', body, 'Your bag is empty. Buy food in the bazaar.'); const w = el('div', 'things', body);
    for (const id of ids) { const q = GOODS[id]; if (!q) continue; const r = el('button', 'act', w); r.dataset.id = id; icon(q.shape === 'fruit' ? 'fruit' : q.shape === 'bottle' ? 'water' : q.shape, r); const m = el('div', '', r), n = el('b', '', m, `${q.name}, ${L.bag[id]}`); el('span', 'fa', n, q.dari); el('small', '', m, q.food ? `Gives ${q.food} energy` : 'To sell or give'); el('em', '', r, q.food ? (q.drink ? 'Drink' : 'Eat') : ''); r.onclick = () => q.food && act.eat(id); }
  } else if (tab === 'guide') guide(body, g, L, act);
  else {
    const w = el('div', 'things', body); for (const a of L.list) { const r = el('button', 'act', w); r.dataset.id = a.id; icon(a.icon, r); const m = el('div', '', r), n = el('b', '', m, a.title); el('span', 'fa', n, a.dari); el('small', '', m, a.note + (a.hours ? ` Open ${clock(a.hours[0])} to ${clock(a.hours[1])}.` : '')); const s = el('em', '', r); s.append(a.n ? `Done ${a.n} ${a.n === 1 ? 'time' : 'times'}` : 'Not yet'); if (a.best !== undefined) { el('br', '', s); s.append(`Best ${a.best}`); } r.onclick = () => act.go(a.x, a.z); }
    const fr = Object.entries(L.friends).filter(([, n]) => n); if (fr.length) { el('h3', '', body, 'People who know you'); for (const [n, k] of fr) el('p', '', body, `${n}: ${k >= 5 ? 'a good friend' : k >= 2 ? 'a friend' : k > 0 ? 'greets you by name' : 'has not forgiven you'}`); }
  }
  el('div', 'foot', b, hint(tab === 'bag' ? 'Pick something to eat or drink it. B closes the bag.' : tab === 'guide' ? 'Visit a place to open its page. G closes the book.' : 'Pick an activity to set a waypoint. J closes the journal.', g.input.usingPad));
  (body.querySelector<HTMLElement>('[aria-current=true],button') ?? top.querySelector<HTMLElement>('[aria-selected=true]'))?.focus({ preventScroll: true });
}
const km = (d: number) => (d > 995 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m');
/** Two sides: the list of places, and the page of the one you picked. */
function guide(body: HTMLElement, g: Game, L: Life, act: { id?: string; map(p: Place): void; go(x: number, z: number): void }) {
  body.classList.add('gd'); const list = el('div', 'li', body), page = el('div', 'pg', body), me = g.player.position, G = L.guide!; const far = (p: Place) => Math.hypot(p.x - me.x, p.z - me.z), all = [...GUIDE].sort((a, b) => +G.got.has(b.id) - +G.got.has(a.id) || far(a) - far(b)); const n = el('p', 'n', list, `${G.got.size} of ${GUIDE.length} places visited, ${G.shots.size} photographed`); void n; const bs = new Map<string, HTMLElement>();
  const away = (p: Place) => wayTo(p, g.world) !== p, dist = (p: Place) => (away(p) ? '75 km by road' : km(far(p)));
  const show = (p: Place) => {
    for (const [id, b] of bs) b.setAttribute('aria-current', String(id === p.id)); page.textContent = ''; page.scrollTop = 0; const on = G.got.has(p.id), c = el('canvas', '', page), D = Math.min(2, devicePixelRatio || 1), W = Math.round(page.clientWidth * D), H = Math.round(W * 0.42); c.width = W; c.height = H; const x = c.getContext('2d')!, s = W / 520, art = (g.ui as unknown as Hud).art; art.draw(x, { cx: p.x, cz: p.z, s, w: W, h: H, d: D }, true); x.restore(); const v = G.view(p); x.save(); x.translate(W / 2 + (v[0] - p.x) * s, H / 2 + (v[1] - p.z) * s); if (on) badge(x, 'camera', 11 * D, G.shots.has(p.id), '#2c1d14'); x.restore(); x.save(); x.translate(W / 2, H / 2); badge(x, p.k, 15 * D, false, TINT(p.k)); x.restore(); { const a = (me.x - p.x) * s + W / 2, b = (me.z - p.z) * s + H / 2; if (a > 0 && a < W && b > 0 && b < H) { x.save(); x.translate(a, b); x.rotate(Math.PI - g.player.yaw); arrow(x, 10 * D); x.restore(); } }
    const h = el('h3', '', page, p.en); el('span', 'fa', h, p.fa); if (on) { el('p', 'tx', page, p.t); if (p.tip) el('p', 'tip', page, 'For a good picture: ' + p.tip.charAt(0).toLowerCase() + p.tip.slice(1)); el('p', 'src', page, 'Source: ' + [...new Set(p.src!.map((u) => new URL(u).hostname.replace(/^www\./, '')))].join(', ')); if (G.shots.has(p.id)) el('p', 'ok', page, 'You have a picture of this place.'); } else el('p', 'tx', page, `You have not been here yet. It is ${dist(p)} from you. Go there to open this page.`);
    const w = el('div', 'bt', page), a = el('button', '', w, 'Show on the map'); a.onclick = () => act.map(p); const b = el('button', '', w, on ? 'Set a marker at the view point' : 'Set a marker'); b.onclick = () => { const q = wayTo(p, g.world); if (on && q === p) act.go(v[0], v[1]); else act.go(q.x, q.z); };
  };
  for (const p of all) { const on = G.got.has(p.id), b = el('button', 'pl' + (on ? '' : ' off'), list), i = el('canvas', '', b); i.width = i.height = 56; const x = i.getContext('2d')!; x.translate(28, 28); badge(x, p.k, 26, !on, on ? TINT(p.k) : '#5a5560'); const t = el('span', '', b, p.en); void t; el('em', '', b, on ? (G.shots.has(p.id) ? 'Pictured' : 'Visited') : dist(p)); b.onclick = () => show(p); b.onfocus = () => show(p); bs.set(p.id, b); } const cur = all.find((p) => p.id === act.id) ?? all[0]; requestAnimationFrame(() => { show(cur); bs.get(cur.id)?.scrollIntoView({ block: 'nearest' }); });
}
