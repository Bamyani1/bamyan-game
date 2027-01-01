/** The title before the game is there. The first file of the page draws the menu at once, on its rug and over a still picture, while the game is fetched and built behind it. What is chosen here waits: the menu of the game (menus.ts) takes it over as soon as it stands, and `hold` keeps a start back until the world does. */
import { lines, ONLY } from '../core/edition';
import { stands } from '../core/later';
import { DARI, dariOf } from '../core/read';
import { store, TESTERS } from '../core/testers';
import { leadOf } from '../game/lead';
import { LEADS, STORY } from '../game/sangar/words';
import { hang, measure, settle } from './loom';
import { CITY, cityPage, isTown, whoPage, type Town, type Who } from './pick';
import { CSS } from './style';
/** What was chosen before the game could answer: a line of the title, and whom he plays. */
export interface Go {
  row: string;
  me?: Who;
}
/** What a page leaves for the one that loads after it: a line to open, or the question whom he plays in this city. */
interface Note extends Partial<Go> {
  ask?: 'who';
  /** a mission of Salsal that plays in the city he goes to: what the rug says while that page loads */ wait?: [what: string, line: string];
}
export interface Row {
  id: string;
  t: string;
  /** in Dari */ fa?: string;
  s?: string;
  sfa?: string;
  /** named only: it cannot be chosen */ off?: boolean;
}
const NOTE = 'bamyan.go',
  ROWS = store('bamyan.rows'),
  LAST = store('bamyan.city'),
  /** ms in which the waiting panel takes no Back: the second click of a double click lands where Back stands */ TWICE = 500;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: Element, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};
const read = <T>(s: Storage, k: string): T | null => {
  try {
    return JSON.parse(s.getItem(k) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
/** Under the list of Salsal's missions as long as none is done: a job of another city is open from the first day. */
export const JOBS = 'Every mission, city by city';
/** The lines of somebody new, as menus.ts draws them: tools/qa/title.mjs holds the two against each other. */
const NEW: Row[] = ONLY
  ? lines()
  : TESTERS
  ? [
      { id: 'sangar', t: STORY.title, s: 'A new story: The Night They Came' },
      { id: 'free', t: 'Free play', s: 'Your story is kept.' },
      { id: 'end', t: 'Tell us what you think', s: 'Six short questions' },
    ]
  : [
      { id: 'play', t: 'Play' },
      { id: 'free', t: 'Free play', s: 'Your story is kept.' },
      { id: 'sangar', t: STORY.title, s: 'A new story: The Night They Came' },
      { id: 'sangar-list', t: `${STORY.title} missions`, s: JOBS },
      { id: 'new', t: 'The Light of Salsal', s: 'The first story' },
      { id: 'range', t: 'Shooting range' },
    ];
const END: Row[] = [
  { id: 'settings', t: 'Settings' },
  { id: 'controls', t: 'Controls' },
  { id: 'credits', t: 'Credits' },
];
let root: HTMLElement | null = null,
  town: Town = 'bamyan',
  go: Go | null = null,
  page: 'cities' | 'who' | null = null,
  dari = DARI,
  text = 1;
/** Whom he played last, from the saved game. */
const me = (): Who => leadOf(town, read<{ me?: string }>(localStorage, store('bamyan.save'))?.me);
/** The line that stands ready: what he played last, and Play after free play. */
export const lastRow = () => {
  if (ONLY) return 'play';
  try {
    const l = localStorage.getItem('bamyan.last') ?? '';
    return !l || l === 'free' ? 'play' : l;
  } catch {
    return 'play';
  }
};
/** The line under Play: where and as whom. */
export const playLine = (t: Town, w: Who) => `${CITY[t].name[0]}, ${LEADS[w][0]}`;
/** The city of free play last time, for a page that names none. */
export const lastTown = (): Town | null => {
  try {
    const t = localStorage.getItem(LAST);
    return isTown(t) ? t : null;
  } catch {
    return null;
  }
};
export function keepTown(t: string) {
  try {
    if (isTown(t)) localStorage.setItem(LAST, t);
  } catch {
    /* no memory in this browser: Bamyan next time */
  }
}
/** The title as the game drew it last, for the first second of the next visit. */
export function keepRows(rows: Row[]) {
  if (ONLY) return;
  try {
    localStorage.setItem(ROWS, JSON.stringify(rows.map(({ id, t, fa, s, sfa }) => ({ id, t, fa, s, sfa }))));
  } catch {
    /* then the lines of somebody new */
  }
}
/** To another city, or home to Bamyan for what only Bamyan has: the page loads again and goes on there. */
export function leave(to: Town, note: Note) {
  try {
    sessionStorage.setItem(NOTE, JSON.stringify(note));
  } catch {
    /* he arrives at the plain title */
  }
  const u = new URL(location.href);
  /* by name, Bamyan too: an address without a city would open the city of free play last time (start.ts) */ u.searchParams.set('city', to);
  location.assign(u.href);
}
const rows = (): Row[] => {
  if (ONLY) return [...NEW, ...END];
  const kept = read<Row[]>(localStorage, ROWS),
    list = Array.isArray(kept) && kept.length > 3 && kept.every((r) => r?.id && r.t) ? kept : [...NEW, ...END];
  return list.map((r) => (r.id === 'play' ? { ...r, s: playLine(town, me()) } : r));
};
function draw(focus?: string) {
  const r = root;
  if (!r) return;
  r.textContent = '';
  const m = el('div', 'b-menu', r);
  m.style.pointerEvents = 'auto';
  const back = () => {
    page = page === 'who' && !TESTERS ? 'cities' : null;
    draw('free');
  };
  if (page === 'cities')
    return cityPage(m, {
      dari,
      last: town,
      back,
      pick: (t) => {
        if (t !== town) return leave(t, { ask: 'who' });
        page = 'who';
        draw();
      },
    });
  if (page === 'who') return whoPage(m, { dari, last: me(), back, pick: (w) => commit({ row: 'free', me: w }) });
  const size = measure(true),
    { K, w } = size,
    box = el('div', 'b-rug', m);
  box.style.cssText = `width:${w}px;height:${size.h}px`;
  const inn = el('div', 'b-in', box);
  inn.style.cssText = `left:${9 * K}px;right:${9 * K}px;top:${size.top}px`;
  const t = el('div', 'b-head', inn);
  t.style.cssText = 'display:flex;justify-content:flex-end;padding:0 .1rem';
  el('div', 'b-title-fa fa', t, ONLY ? CITY[ONLY].name[1] : 'بامیان').style.fontFamily = 'Kufi';
  const list = el('div', 'b-items', inn),
    all = rows();
  let first: HTMLElement | null = null,
    few: HTMLElement | null = null;
  for (const i of all) {
    if (i.id === 'settings' && all.length > 7) few = el('div', 'b-few', list);
    const b = el('button', 'b-item', few ?? list, i.t);
    b.dataset.id = i.id;
    if (i.fa) el('span', 'fa', b, i.fa);
    const s = i.s ? el('small', '', b, i.s) : null;
    if (i.sfa) el(s && i.s!.length < 24 ? 'span' : 'small', 'fa', s && i.s!.length < 24 ? s : b, i.sfa);
    if (go?.row === i.id) b.setAttribute('aria-busy', 'true');
    b.disabled = !!i.off;
    b.onclick = () => press(i.id);
    b.onpointerenter = () => b.focus({ preventScroll: true });
    if (!i.off) first ??= b;
    if (i.id === focus) first = b;
  }
  box.prepend(hang(true, settle(inn, list, size, text)).c);
  first?.focus({ preventScroll: true });
}
function press(id: string) {
  if (id === 'play') return commit({ row: 'play' });
  if (id === 'free') {
    page = TESTERS ? 'who' : 'cities';
    return draw();
  }
  /* everything else is drawn by the game: it opens the moment its menu stands */ go = { row: id };
  draw(id);
}
/** Free play is chosen, or a mission sent him to this city: it begins when the world stands. */
function commit(g: Go, says?: [string, string]) {
  go = g;
  page = null;
  draw(g.row);
  void (says ? hold(...says) : ONLY ? hold(CITY[town].name[0]) : hold('Free play', playLine(town, g.me ?? me()))).then((ok) => {
    if (ok || !root) return;
    go = null;
    draw(g.row);
  });
}
/** The next button, or the one before. */
function move(box: HTMLElement, step: number) {
  const f = [...box.querySelectorAll<HTMLElement>('button:not([disabled])')],
    i = f.indexOf(document.activeElement as HTMLElement);
  f[i < 0 ? 0 : (i + step + f.length) % f.length]?.focus({ preventScroll: true });
}
function key(e: KeyboardEvent) {
  if (!root || held) return;
  const c = e.code,
    step = c === 'ArrowDown' || c === 'ArrowRight' ? 1 : c === 'ArrowUp' || c === 'ArrowLeft' ? -1 : 0;
  if (c === 'Escape' && page) root.querySelector<HTMLElement>('[data-id=back]')?.click();
  else if (step) move(root, step);
  else return;
  e.preventDefault();
}
/** A controller, before the game is there to read it: the stick or the cross, A and B. */
let was = [false, false, false, false],
  pads: ReturnType<typeof setInterval> | undefined;
function pad() {
  const p = navigator.getGamepads?.().find((q) => q?.connected),
    at = held?.e ?? root;
  if (!p || !at) return;
  const d = (i: number) => !!p.buttons[i]?.pressed,
    x = p.axes[0] ?? 0,
    y = p.axes[1] ?? 0,
    now = [d(12) || d(14) || y < -0.6 || x < -0.6, d(13) || d(15) || y > 0.6 || x > 0.6, d(0), d(1)],
    hit = now.map((v, i) => v && !was[i]),
    on = document.activeElement as HTMLElement | null;
  was = now;
  if (hit[0] || hit[1]) move(at, hit[1] ? 1 : -1);
  else if (hit[2] && on && at.contains(on)) on.click();
  else if (hit[3]) at.querySelector<HTMLElement>('[data-id=back]')?.click();
}
const again = () => draw((document.activeElement as HTMLElement | null)?.dataset?.id);
/** Is this a page that shows its menu while it loads? Not for tests, a view from outside, or somebody on his way between two cities. */
export function menuFirst(q: URLSearchParams) {
  if (q.has('qa') || q.has('cam') || q.has('only') || !isTown(q.get('city') ?? 'bamyan')) return false;
  const trip = read<{ city?: string }>(sessionStorage, 'bamyan.trip');
  return !trip || trip.city !== (q.get('city') ?? 'bamyan');
}
/** Draws the menu. `city`: the one this page loads. */
export function front(city: string) {
  const ui = document.getElementById('ui'),
    l = document.getElementById('load');
  if (!ui || !l) return;
  const s = read<{ text?: number; dari?: boolean; dariWas?: boolean }>(localStorage, 'bamyan.settings') ?? {};
  text = s.text ?? 1;
  dari = dariOf(s);
  if (isTown(city)) town = city;
  l.classList.add('menu');
  l.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/ui/${CITY[town].img})`;
  const st = el('style', '', document.head, CSS + "#front .b-item[aria-busy]{color:#ffd592}#front .b-item[aria-busy]>small::after,#front .b-item[aria-busy]:not(:has(small))::after{content:' …'}");
  st.id = 'front-css';
  document.documentElement.classList.toggle('dari', dari);
  root = el('div', '', ui);
  root.id = 'front';
  const note = read<Note>(sessionStorage, NOTE);
  try {
    sessionStorage.removeItem(NOTE);
  } catch {
    /* it is asked once more after the next load */
  }
  if (note?.ask === 'who') page = 'who';
  else if (note?.row) go = { row: note.row, me: note.me };
  addEventListener('keydown', key, true);
  addEventListener('resize', again);
  pads = setInterval(pad, 50);
  /* the cards of the pages that ask where and as whom: that version asks neither */ if (!ONLY) for (const f of [...Object.values(CITY).map((c) => c.img), 'hero_jan.jpg', 'hero_roya.jpg']) new Image().src = `${import.meta.env.BASE_URL}assets/ui/${f}`;
  draw(go?.row ?? lastRow());
  if (go?.row === 'play') commit(go);
  else if (go && note?.wait) commit(go, note.wait);
}
/** The menu of the game stands and takes over: what was chosen here, the page that is open and the line that has the focus. Once. */
export function taken() {
  if (!root) return null;
  const r = { go, page, focus: (document.activeElement as HTMLElement | null)?.dataset?.id ?? '' };
  root.remove();
  root = null;
  removeEventListener('keydown', key, true);
  removeEventListener('resize', again);
  clearInterval(pads);
  document.getElementById('front-css')?.remove();
  return r;
}
let up = false,
  held: { e: HTMLElement; p: Promise<boolean>; done: (ok: boolean) => void; at: number; key: (e: KeyboardEvent) => void; more?: More } | null = null;
/** Something else a start waits for besides the world: the guns of a mission (core/later.ts). */
interface More {
  here: boolean;
  need(): Promise<unknown>;
}
/** A start is being held back until the world stands. */
export const holding = () => !!held;
const end = (ok: boolean) => {
  const h = held;
  if (!h) return;
  held = null;
  h.e.remove();
  removeEventListener('keydown', h.key, true);
  document.getElementById('ui')?.classList.remove('held');
  document.getElementById('load')?.classList.remove('wait');
  h.done(ok);
};
/** The world stands, and what else he waits for is here: the game begins, however long it took. If the browser has taken the mouse back by then, the game says so and the next key or click takes it (`look` in ui/index.ts). A page he is not looking at waits until he is back. */
function ripe() {
  const h = held;
  if (!h || !up || (h.more && !h.more.here)) return;
  if (document.hidden) return void document.addEventListener('visibilitychange', ripe, { once: true });
  end(true);
}
void stands.then(() => {
  up = true;
  ripe();
});
/** Keeps a start back until the world stands, and `more` is here, and says so on the rug. `what` begins, `line` says more. False: he went back to the menu. */
export function hold(what: string, line = '', more?: More): Promise<boolean> {
  if (held) {
    /* the panel stood before anybody knew what else the start needs */ if (more && !held.more) {
      held.more = more;
      if (!more.here) void more.need().then(ripe, ripe);
    }
    return held.p;
  }
  const ui = document.getElementById('ui');
  if ((up && (!more || more.here)) || !ui) return Promise.resolve(true);
  if (more && !more.here) void more.need().then(ripe, ripe);
  const e = el('div', 'b-menu', ui),
    size = measure(true),
    box = el('div', 'b-rug', e);
  e.id = 'hold';
  e.style.pointerEvents = 'auto';
  box.style.cssText = `width:${size.w}px;height:${size.h}px`;
  box.append(hang(true, true).c);
  const inn = el('div', 'b-in', box);
  inn.style.cssText = `left:${9 * size.K}px;right:${9 * size.K}px;top:${size.top}px`;
  el('div', 'b-head', inn);
  const a = el('div', 'b-ask', inn);
  el('b', '', a, what);
  if (line) el('span', '', a, line);
  const says = el('p', '', a, 'It begins as soon as everything is here.');
  says.style.cssText = 'margin:1rem 0 0;color:#d8cdb5';
  const list = el('div', 'b-items', inn),
    b = el('button', 'b-item', list, 'Back');
  b.dataset.id = 'back';
  b.onclick = () => {
    if (held && performance.now() - held.at > TWICE) end(false);
  };
  /* no focus on it by itself: Enter or A of somebody who waits must not lead back */ b.onpointermove = () => b.focus({ preventScroll: true });
  (document.activeElement as HTMLElement | null)?.blur?.();
  /* the page he chose on must not look through beside the rug (index.html) */ ui.classList.add('held');
  document.getElementById('load')?.classList.add('wait');
  let done = (_: boolean) => {};
  const key = (k: KeyboardEvent) => {
    if (k.code === 'Escape') end(false);
    else if (k.code === 'ArrowDown' || k.code === 'ArrowUp') move(e, 1);
    else return;
    k.preventDefault();
    k.stopImmediatePropagation();
  };
  addEventListener('keydown', key, true);
  held = { e, at: performance.now(), key, more, done: (ok) => done(ok), p: new Promise<boolean>((f) => (done = f)) };
  return held.p;
}
