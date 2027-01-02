import type { Game } from '../core/types';
import type { Life } from '../game/life';
import { GOODS } from '../game/life/goods';
import { digits, en, fa, type Pair, type Words } from '../core/read';
import { el } from './index';
import { arrow, badge, TINT } from './mapdraw';
import { keyed } from './keys';
import { GUIDE_DARI } from './guidedari';
import { TESTERS } from '../core/testers';
import { ONLY } from '../core/edition';
import { here } from '../city';
import { called, home, KABUL } from '../world/amir/rides';
import { away, farTo, GUIDE, km, PLACES, TRIP, wayTo, type Place } from './places';
import type { Hud } from './index';
import { drop, pictures, save, type Picture } from './album';
export const lifeOf = (g: Game) => (g.missions as unknown as { life?: Life }).life;
const icon = (kind: string, parent: Element) => {
  const c = el('canvas', '', parent);
  c.width = c.height = 96;
  const x = c.getContext('2d')!;
  x.translate(48, 48);
  badge(x, kind, 40);
};
const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
export type Tab = 'bag' | 'journal' | 'guide' | 'album';
/** Bag and journal in one book. `go` sets a map waypoint, `eat` closes the book and eats. */
export function book(
  root: HTMLElement,
  g: Game,
  tab: Tab,
  act: { id?: string; tab(t: Tab, id?: string): void; map(p: Place): void; go(x: number, z: number): void; eat(id: string): void; ring(): void },
) {
  const L = lifeOf(g);
  const b = el('div', 'b-book', root),
    top = el('div', 'top', b);
  top.setAttribute('role', 'tablist');
  for (const [t, n] of [
    ['bag', 'Bag'],
    ['journal', 'Journal'],
    ['guide', 'Guide book'],
    ['album', 'Pictures'],
  ] as [Tab, string][]) {
    if (t === 'guide' && L && !L.guide) continue;
    const q = el('button', 'tab', top, n);
    q.setAttribute('role', 'tab');
    q.setAttribute('aria-selected', String(t === tab));
    q.onclick = () => act.tab(t);
  }
  el('div', 'r', top, `${g.missions.money} afghani`);
  const body = el('div', 'body', b);
  if (!L) return;
  if (tab === 'bag') {
    const e = el('div', 'en', body, 'Energy');
    el('i', '', el('div', '', e)).style.width = L.energy + '%';
    el('span', '', e, `${Math.round(L.energy)} of 100`);
    const ids = Object.keys(L.bag);
    if (!ids.length) el('p', '', body, 'Your bag is empty. Buy food in the bazaar.');
    const w = el('div', 'things', body);
    for (const id of ids) {
      const q = GOODS[id];
      if (!q) continue;
      const r = el('button', 'act', w);
      r.dataset.id = id;
      icon(q.shape === 'fruit' ? 'fruit' : q.shape === 'bottle' ? 'water' : q.shape, r);
      const m = el('div', '', r),
        n = el('b', '', m, `${q.name}, ${L.bag[id]}`);
      el('span', 'fa', n, q.dari);
      el('small', '', m, q.food ? `Gives ${q.food} energy` : 'To sell or give');
      el('em', '', r, q.food ? (q.drink ? 'Drink' : 'Eat') : '');
      r.onclick = () => q.food && act.eat(id);
    }
  } else if (tab === 'guide') guide(body, g, L, act);
  else if (tab === 'album') void album(body, g);
  else {
    journal(body, g, L, act.go, act.ring);
    const fr = Object.entries(L.friends).filter(([, n]) => n);
    if (fr.length) {
      el('h3', '', body, 'People who know you');
      for (const [n, k] of fr)
        el('p', '', body, `${n}: ${k >= 5 ? 'a good friend' : k >= 2 ? 'a friend' : k > 0 ? 'greets you by name' : 'has not forgiven you'}`);
    }
  }
  const foot: Pair =
    tab === 'bag'
      ? ['Choose something to eat or drink. B closes the bag.', 'چیزی برای خوردن یا نوشیدن انتخاب کن. {B} خریطه را بسته می‌کند.']
      : tab === 'guide'
        ? ['Visit a place to open its page. G closes the book.', 'به جایی برو تا صفحه‌اش باز شود. {G} کتاب را بسته می‌کند.']
        : tab === 'album'
          ? ['The last 60 pictures stay in this browser. Esc closes the album.', '۶۰ عکس آخر در همین براوزر می‌ماند. {Esc} عکس‌ها را بسته می‌کند.']
          : ['Choose a line to see the way on the map. J closes the journal.', 'یک خط را انتخاب کن، نقشه راه را نشانت می‌دهد. {J} ژورنال را بسته می‌کند.'];
  {
    const f = el('div', 'foot', b);
    keyed(el('span', '', f), foot[0], g.input.usingPad);
    if (g.settings.dari) keyed(el('span', 'fa', f), foot[1], g.input.usingPad);
  }
  (body.querySelector<HTMLElement>('[aria-current=true],button') ?? top.querySelector<HTMLElement>('[aria-selected=true]'))?.focus({ preventScroll: true });
}
/** Which part of the journal a thing to do stands in, by its sign. Signs that are not named here are work. */
const PART: [string, string[]][] = [
  ['Work for money', []],
  ['Games and company', ['arch', 'ball', 'kite', 'marble', 'dambura', 'tea', 'donkey', 'ski', 'cliff']],
  ['Shops and food', ['fruit', 'bolani', 'cloth', 'coin', 'wrench']],
  ['A place to sleep', ['bed', 'seat']],
  ['People to meet', ['talk']],
  ['Views to photograph', ['camera']],
];
/** Days out, by their page in the guide book: the name of the trip, and what waits there. */
const OUT: [string, string, string, Pair][] = [
  [
    'haibat',
    'Band-e Amir, the blue lakes',
    'بند امیر',
    [
      'Lakes behind dams of natural stone, and swan boats to pedal. Go by car, or take a minivan on the road west.',
      'آب‌ها پشت بندهای سنگ طبیعی، و قایق‌های قو برای پیدل زدن. با موتر، یا با مینی‌بس از سرک غرب.',
    ],
  ],
  [
    'folady',
    'Foladi Valley',
    'دره فولادی',
    ['A side valley under the high mountains, with old caves on the way.', 'یک دره زیر کوه‌های بلند، با مغاره‌های کهنه در راه.'],
  ],
  [
    'kakrakniche',
    'Kakrak caves',
    'سموچ‌های ککرک',
    ['More than a hundred caves and an empty niche, east of the town.', 'زیادتر از صد مغاره و یک طاق خالی، شرق شهر.'],
  ],
  ['zuhak', 'Shahr-e Zuhak', 'شهر ضحاک', ['The red fortress on its hill, down the river. Go by car, or take a minivan from the bus station.', 'قلعه سرخ سر تپه، پایین دریا.']],
];
type Line = {
  id: string;
  icon: string;
  title: string;
  dari?: string;
  note: Words;
  /** at the right: how far, and how it stands */ where: string;
  state: string;
  fresh?: boolean;
  shut?: boolean;
  go?: () => void;
};
/** The story first, then what is close, then everything else by kind. The nearest comes first everywhere, and what is closed stands at the end. */
function journal(body: HTMLElement, g: Game, L: Life, go: (x: number, z: number) => void, ring: () => void) {
  const me = g.player.position,
    w = g.world,
    far = (a: { x: number; z: number }) => Math.hypot(a.x - me.x, a.z - me.z),
    all = [...L.list].sort((a, b) => +b.open - +a.open || far(a) - far(b)),
    lakes = w.atLakes;
  const line = (to: HTMLElement, a: Line) => {
    const r = el(a.go ? 'button' : 'div', 'act' + (a.shut ? ' shut' : ''), to);
    r.dataset.id = a.id;
    icon(a.icon, r);
    const m = el('div', '', r),
      n = el('b', '', m, a.title);
    el('span', 'fa', n, a.dari);
    if (en(a.note)) keyed(el('small', '', m), en(a.note), g.input.usingPad);
    if (g.settings.dari && fa(a.note)) keyed(el('small', 'fa', m), fa(a.note), g.input.usingPad);
    const s = el('em', '', r, a.where);
    el('br', '', s);
    el('i', a.fresh ? 'new' : '', s, a.state);
    if (a.go) r.onclick = a.go;
  };
  const job = (a: (typeof all)[number]): Line => {
    const view = a.id.startsWith('view-');
    return {
      id: a.id,
      icon: a.icon,
      title: a.title,
      dari: a.dari,
      note: [
        a.note[0] + (a.hours ? ` ${a.icon === 'talk' ? 'There from' : 'Open'} ${clock(a.hours[0])} to ${clock(a.hours[1])}.` : ''),
        a.note[1] && a.note[1] + (a.hours ? ` از ${digits(clock(a.hours[0]))} تا ${digits(clock(a.hours[1]))} باز است.` : ''),
      ],
      where: away(a, w) ? 'In Bamyan' : far(a) < 6 ? 'Here' : km(far(a)),
      state: a.n ? (view ? 'Pictured' : `Done ${a.n} ${a.n === 1 ? 'time' : 'times'}`) + (a.best !== undefined ? `, best ${a.best}` : '') : 'New',
      fresh: !a.n,
      shut: !a.open && !view,
      go: () => go(a.x, a.z),
    };
  };
  const next = g.missions.list.find((m) => !m.done),
    st = (g.ui as unknown as Hud).marks.get('story');
  if (next && st) {
    const p = typeof st.pos === 'function' ? st.pos() : st.pos,
      r = el('button', 'act tale', body);
    icon('niche', r);
    const m = el('div', '', r),
      n = el('b', '', m, next.title);
    el('span', 'fa', n, next.dari);
    el('small', '', m, 'The story goes on here.');
    el('em', '', r, !away(p, w) && far(p) < 6 ? 'Here' : farTo(p, w, me));
    r.onclick = () => go(p.x, p.z);
  }
  const part = (t: string, l: Line[], note = '') => {
    if (!l.length) return;
    const h = el('h3', '', body, t);
    if (note) el('span', 'n', h, note);
    const q = el('div', 'things', body);
    for (const a of l) line(q, a);
  };
  if (here.core) {
    const M = L.pack.pal,
      on = M.on;
    part('Phone', [
      {
        id: 'sohrab',
        icon: 'phone',
        title: on ? 'Send Sohrab home' : 'Call Sohrab',
        note: [
          M.state === 'called'
            ? 'He is on his way to you.'
            : !M.can
              ? 'Your hands are busy now. Stand on your own feet and try again.'
              : on
                ? 'He says goodbye and goes home.'
                : 'Your oldest friend. He comes to you, walks along and rides in the car.',
        ],
        where: on ? 'With you' : 'At home',
        state: '',
        shut: !M.can,
        go: M.can ? ring : undefined,
      },
    ]);
  }
  const page = (p: Place, title = p.en, dari = p.fa, note: Words = ''): Line => {
    const been = L.book.has(p.id);
    return { id: 'trip-' + p.id, icon: p.k, title, dari, note, where: farTo(p, w, me), state: been ? 'Visited' : 'New', fresh: !been, go: () => go(p.x, p.z) };
  };
  if (lakes) {
    const boat = PLACES.find((p) => p.en === 'Swan boats')!,
      home = GUIDE.find((p) => p.id === 'salsal')!,
      stop = wayTo(home, w, me);
    part('Here at the lakes', [
      {
        id: 'boats',
        icon: 'lake',
        title: boat.en,
        dari: boat.fa,
        note: ['Pedal a boat out on Band-e Haibat.', 'در بند هیبت با قایق پیدل بزن.'],
        where: farTo(boat, w, me),
        state: '',
        go: () => go(boat.x, boat.z),
      },
      ...GUIDE.filter((p) => !away(p, w) && p.k !== 'ticket')
        .sort((a, b) => +L.book.has(a.id) - +L.book.has(b.id) || far(a) - far(b))
        .map((p) => page(p, p.en, p.fa, p.k === 'lake' ? ['One of the lakes.', 'یکی از بندها.'] : ['A place in the guide book.', 'یک جای در کتاب راهنما.'])),
      {
        id: 'home',
        icon: 'bus',
        title: 'The way back to Bamyan',
        dari: 'راه برگشت به بامیان',
        note: [
          `${TRIP}. It starts at the ${stop.en === 'Minivan stop' ? 'minivan stop' : 'edge of the park'}.`,
          `از ${stop.en === 'Minivan stop' ? 'ایستگاه مینی‌بس' : 'لب پارک'} شروع می‌شود.`,
        ],
        where: km(far(stop)),
        state: '',
        go: () => go(home.x, home.z),
      },
    ]);
    const h = el('h3', 'apart', body, 'In Bamyan');
    el('span', 'n', h, TRIP);
  }
  const near = lakes
    ? []
    : all
        .filter((a) => a.open && far(a) < 400)
        .sort((a, b) => +!!a.n - +!!b.n || far(a) - far(b))
        .slice(0, 4)
        .sort((a, b) => far(a) - far(b));
  part('Close to you', near.map(job));
  const fares = L.save.fares,
    found = g.missions.sherds;
  const more: Record<string, Line[]> = {
    [PART[0][0]]: TESTERS || !here.core ? [] : [
      {
        id: 'taxi',
        icon: 'coin',
        title: 'Taxi work',
        dari: 'تکسی‌رانی',
        note: [
          'Sit in a car and press T. Passengers pay by the distance, and more for a smooth ride.',
          'در موتر بشین و {T} را بزن. مسافر از روی راه پیسه می‌دهد، و برای آرام راندن زیادتر.',
        ],
        where: 'In any car',
        state: fares ? `Done ${fares} ${fares === 1 ? 'time' : 'times'}` : 'New',
        fresh: !fares,
      },
    ],
  };
  const rest = all.filter((a) => !near.includes(a)),
    of = (a: { icon: string }) => PART.find(([, i]) => i.includes(a.icon))?.[0] ?? PART[0][0];
  for (const [t] of PART) {
    const every = all.filter((a) => of(a) === t);
    part(
      t,
      [...(more[t] ?? []), ...rest.filter((a) => of(a) === t).map(job)],
      ((x) => `${every.filter((a) => a.n).length + x.filter((a) => !a.fresh).length} of ${every.length + x.length} tried`)(more[t] ?? []),
    );
  }
  if (TESTERS) return;
  if (!here.core) {
    if (here.id !== 'kabul' || ONLY) return;
    const s = KABUL.stop(w),
      to = called(home(KABUL)[0]);
    return part('Days out', [
      {
        id: 'home',
        icon: 'bus',
        title: `The road to ${to}`,
        note: [`${KABUL.card}. A minivan waits at the stop before Kote Sangi, or stop there in your own car. Your money and your bag go with you.`],
        where: km(far(s)),
        state: '',
        go: () => go(s.x, s.z),
      },
    ]);
  }
  if (!lakes)
    part(
      'Days out',
      OUT.map(([id, t, fa, note]) =>
        page(
          GUIDE.find((p) => p.id === id)!,
          t,
          fa,
          note,
        ),
      ),
    );
  part('To find', [
    {
      id: 'sherds',
      icon: 'sherd',
      title: 'Twelve pottery sherds',
      dari: 'دوازده توته سفال',
      note: [
        'Pieces of one blue bowl lie at old sites, bridges and villages. 50 afghani for each, and a reward for all twelve.',
        'توته‌های یک کاسه آبی در جاهای کهنه، پل‌ها و قریه‌ها افتاده. هر کدام ۵۰ افغانی، و برای هر دوازده یک انعام.',
      ],
      where: `${found} of 12`,
      state: found ? 'Found' : 'New',
      fresh: !found,
    },
  ]);
}
/** Two sides: the list of places, and the page of the one you picked. */
function guide(body: HTMLElement, g: Game, L: Life, act: { id?: string; map(p: Place): void; go(x: number, z: number): void }) {
  body.classList.add('gd');
  const mine = pictures(),
    list = el('div', 'li', body),
    page = el('div', 'pg', body),
    me = g.player.position,
    G = L.guide!;
  const far = (p: Place) => Math.hypot(p.x - me.x, p.z - me.z),
    all = [...GUIDE].sort((a, b) => +G.got.has(b.id) - +G.got.has(a.id) || far(a) - far(b));
  const dari = (e: HTMLElement, c: string, t: string) => {
    if (g.settings.dari) el('p', c + ' fa', e, t);
  };
  el('p', 'n', list, `${G.got.size} of ${GUIDE.length} places visited, ${G.shots.size} photographed`);
  dari(list, 'n', `${digits(G.got.size)} از ${digits(GUIDE.length)} جا را دیدی، از ${digits(G.shots.size)} جا عکس گرفتی`);
  const bs = new Map<string, HTMLElement>();
  const dist = (p: Place) => farTo(p, g.world, me);
  const show = (p: Place) => {
    for (const [id, b] of bs) b.setAttribute('aria-current', String(id === p.id));
    page.textContent = '';
    page.scrollTop = 0;
    const on = G.got.has(p.id),
      c = el('canvas', '', page),
      D = Math.min(2, devicePixelRatio || 1),
      W = Math.round(page.clientWidth * D),
      H = Math.round(W * 0.42);
    c.width = W;
    c.height = H;
    const x = c.getContext('2d')!,
      s = W / 520,
      art = (g.ui as unknown as Hud).art;
    art.draw(x, { cx: p.x, cz: p.z, s, w: W, h: H, d: D }, true);
    x.restore();
    const v = G.view(p);
    x.save();
    x.translate(W / 2 + (v[0] - p.x) * s, H / 2 + (v[1] - p.z) * s);
    if (on) badge(x, 'camera', 11 * D, G.shots.has(p.id), '#2c1d14');
    x.restore();
    x.save();
    x.translate(W / 2, H / 2);
    badge(x, p.k, 15 * D, false, TINT(p.k));
    x.restore();
    {
      const a = (me.x - p.x) * s + W / 2,
        b = (me.z - p.z) * s + H / 2;
      if (a > 0 && a < W && b > 0 && b < H) {
        x.save();
        x.translate(a, b);
        x.rotate(Math.PI - g.player.yaw);
        arrow(x, 10 * D);
        x.restore();
      }
    }
    const h = el('h3', '', page, p.en);
    el('span', 'fa', h, p.fa);
    if (on) {
      const [ft, fp] = GUIDE_DARI[p.id];
      el('p', 'tx', page, p.t);
      dari(page, 'tx', ft);
      if (p.tip) el('p', 'tip', page, 'For a good picture: ' + p.tip.charAt(0).toLowerCase() + p.tip.slice(1));
      if (fp) dari(page, 'tip', 'برای عکس خوب: ' + fp);
      el('p', 'src', page, 'Source: ' + [...new Set(p.src!.map((u) => new URL(u).hostname.replace(/^www\./, '')))].join(', '));
      if (G.shots.has(p.id)) {
        const ok = el('p', 'ok', page, 'You have a picture of this place.');
        void mine.then((l) => {
          const q = l.find((x) => x.place === p.id);
          if (!q || !ok.isConnected) return;
          const f = el('figure', 'own', page),
            i = el('img', '', f);
          i.alt = `Your picture: ${q.caption}`;
          i.src = url(q);
          el('figcaption', '', f, q.caption);
          ok.replaceWith(f);
        });
      }
    } else {
      el(
        'p',
        'tx',
        page,
        `You have not been here yet. ${away(p, g.world) ? `The way there: ${dist(p)}.` : `It is ${dist(p)} away.`} Go there to open this page.`,
      );
      dari(page, 'tx', 'هنوز اینجا نیامده‌ای. اول برو، باز این صفحه باز می‌شود.');
    }
    const w = el('div', 'bt', page),
      a = el('button', '', w, 'Show on the map');
    a.onclick = () => act.map(p);
    const b = el('button', '', w, on ? 'Set a marker at the viewpoint' : 'Set a marker');
    b.onclick = () => {
      const q = wayTo(p, g.world, me);
      if (on && q === p) act.go(v[0], v[1]);
      else act.go(q.x, q.z);
    };
  };
  for (const p of all) {
    const on = G.got.has(p.id),
      b = el('button', 'pl' + (on ? '' : ' off'), list),
      i = el('canvas', '', b);
    i.width = i.height = 56;
    const x = i.getContext('2d')!;
    x.translate(28, 28);
    badge(x, p.k, 26, !on, on ? TINT(p.k) : '#5a5560');
    const t = el('span', '', b, p.en);
    void t;
    el('em', '', b, on ? (G.shots.has(p.id) ? 'Pictured' : 'Visited') : dist(p));
    b.onclick = () => show(p);
    b.onfocus = () => show(p);
    bs.set(p.id, b);
  }
  const cur = all.find((p) => p.id === act.id) ?? all[0];
  requestAnimationFrame(() => {
    show(cur);
    bs.get(cur.id)?.scrollIntoView({ block: 'nearest' });
  });
}
/** One address for each picture, as long as the page is open. */
const urls = new Map<number, string>(),
  url = (p: Picture) => {
    let u = urls.get(p.id);
    if (!u) urls.set(p.id, (u = URL.createObjectURL(p.blob)));
    return u;
  };
/** Prints on the page; a click makes one large. */
async function album(body: HTMLElement, g: Game, big?: number) {
  const all = await pictures();
  if (!body.isConnected) return;
  body.textContent = '';
  const p = all.find((q) => q.id === big);
  if (p) {
    const i = all.indexOf(p),
      f = el('figure', 'big', body),
      m = el('img', '', f);
    m.src = url(p);
    m.alt = p.caption;
    const c = el('figcaption', '', f, p.caption);
    el('span', '', c, new Date(p.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }));
    const w = el('div', 'bt', body),
      b = (t: string, fn: () => void) => {
        const q = el('button', '', w, t);
        q.onclick = fn;
        return q;
      };
    const all1 = b('All pictures', () => void album(body, g));
    if (all[i + 1]) b('Older', () => void album(body, g, all[i + 1].id));
    if (i > 0) b('Newer', () => void album(body, g, all[i - 1].id));
    b('Save as a file', () => save(p));
    const away = b('Throw away', () => {
      if (away.dataset.sure) void drop(p.id).then(() => album(body, g));
      else {
        away.dataset.sure = '1';
        away.textContent = 'Really throw it away?';
      }
    });
    all1.focus({ preventScroll: true });
    return;
  }
  if (!all.length) {
    keyed(el('p', '', body), 'No pictures yet. Press P to raise the camera.', g.input.usingPad);
    return;
  }
  const w = el('div', 'prints', body);
  for (const q of all) {
    const b = el('button', '', w),
      m = el('img', '', b);
    m.src = url(q);
    m.alt = '';
    el('span', '', b, q.caption);
    b.onclick = () => void album(body, g, q.id);
  }
  w.querySelector('button')!.focus({ preventScroll: true });
}
