/** The hanging rug of the menus, and the loading screen on which it is woven. */
import { canvas, rug, weave } from './kilim';
import { ONLY } from '../core/edition';
import { got } from '../core/get';
import { dropped } from '../core/lost';
import { DARI, dariOf, type Pair } from '../core/read';
import { cap, useKeys } from '../core/keymap';
import { button } from './keys';
import { CITY } from './pick';
const dpr = () => Math.min(2, devicePixelRatio || 1),
  byId = (id: string) => document.getElementById(id);
/** Size of the text on the whole screen; 1 is normal. */
export const textSize = (t = 1) => {
  document.documentElement.style.fontSize = t === 1 ? '' : `clamp(${14.5 * t}px,min(${t}vw,${1.7778 * t}vh),${48 * t}px)`;
};
/** The size of the rug for the window as it is now. A knot is a whole number of device pixels, so the weave stays crisp. K: one knot in css pixels; low: where its woven field ends below; arch: where the niches at its foot begin. */
export function measure(title: boolean) {
  const R = parseFloat(getComputedStyle(document.documentElement).fontSize),
    D = dpr(),
    cols = title ? 72 : 58,
    k = Math.max(3, Math.round(((title ? 30.5 : 25) * R * D) / cols)),
    rows = Math.floor((innerHeight * (title ? 0.93 : 0.86) * D) / k),
    fr = Math.round(2.6 * R * D),
    K = k / D;
  return {
    D,
    cols,
    k,
    rows,
    fr,
    K,
    w: cols * K,
    h: rows * K + fr / D,
    top: (title ? 25 : 12) * K,
    low: (rows - 9) * K - 0.3 * R,
    arch: (rows - (title ? 34 : 28)) * K - 0.4 * R,
  };
}
/** One rug; plain: without the niches, when the lines of the menu need their room. */
export function hang(title: boolean, plain: boolean) {
  const { D, cols, k, rows, fr, K, w, h } = measure(title),
    c = canvas(cols * k, rows * k + fr),
    x = c.getContext('2d')!,
    pat = rug(cols, rows, title, plain);
  c.style.cssText = `display:block;width:${w}px;height:${h}px`;
  weave(x, k, cols, 0, rows, pat);
  for (let i = 0; i < cols; i += 2) {
    const X = (i + 0.5) * k,
      l = fr * (0.7 + 0.28 * Math.abs(Math.sin(i * 2.7))),
      b = Math.sin(i * 1.9) * k * 0.5;
    x.strokeStyle = i % 4 ? '#cdbb96' : '#e2d3b1';
    x.lineWidth = k * 0.75;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(X, rows * k);
    x.quadraticCurveTo(X + b, rows * k + l * 0.6, X - b * 0.4, rows * k + l);
    x.stroke();
  }
  return { c, K, w, h };
}
/** The lines stay on the woven field: they come closer when that saves the niches; else the niches go, then the lines get smaller, and at the very end the list scrolls. Answers whether the niches had to go. `text`: the size of the words from the settings. */
export function settle(inn: HTMLElement, list: HTMLElement, size: ReturnType<typeof measure>, text = 1) {
  const room = size.low - size.top,
    high = () => inn.offsetHeight;
  /* a Dari name that just misses its line gives up the air around it before it breaks in two */ for (const b of list.querySelectorAll<HTMLElement>(
    ':scope > .b-item',
  )) {
    const f = b.querySelector<HTMLElement>(':scope > span.fa'),
      r = document.createRange();
    if (!f || !b.firstChild) continue;
    r.selectNodeContents(b.firstChild);
    const q = f.getBoundingClientRect();
    if ((q.top + q.bottom) / 2 > r.getBoundingClientRect().bottom) {
      b.style.paddingRight = '0';
      f.style.marginLeft = '0';
    }
  }
  const arch = size.arch - size.top;
  if (high() > arch) {
    inn.classList.add('many');
    if (high() > arch) inn.classList.remove('many');
  }
  if (high() > room) {
    inn.classList.add('many');
    /* with large words the rows may give back what the setting added, not more */ for (let k = 1, least = 0.8 / Math.max(1, text); k > least && high() > room; k -= 0.03)
      inn.style.setProperty('--s', String(k));
    if (high() > room) {
      list.style.maxHeight = `${list.offsetHeight - (high() - room)}px`;
      list.classList.add('long');
    }
  }
  return size.top + high() > size.arch;
}
let tips: ReturnType<typeof setInterval> | undefined,
  H = 0,
  over: HTMLElement | null = null,
  inner: HTMLElement | null = null;
/** Hangs the rug on the loading screen, at the very place where the title has it. `menu`: the title stands there already (front.ts), and only the corner says how far the loading is. */
export function loom(menu = false) {
  let t = 1,
    dari = DARI;
  try {
    const s = JSON.parse(localStorage.getItem('bamyan.settings') ?? '{}');
    t = s.text ?? 1;
    dari = dariOf(s);
    useKeys(s.keys);
  } catch {
    /* unreadable settings */
  }
  textSize(t);
  byId('load')?.classList.toggle('dari', dari);
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (l?.total > 0 && l.rest >= 0 && Array.isArray(l.at)) past = l;
  } catch {
    /* first time */
  }
  for (const k of document.querySelectorAll('#load kbd')) k.textContent = cap(k.textContent!);
  over = byId('load-rug');
  inner = byId('load-in');
  if (!over || !inner) return;
  let plain = true;
  try {
    plain = localStorage.getItem('bamyan.rug') !== 'arches';
  } catch {
    /* no store */
  }
  /* behind the menu the rug of the menu itself is seen, not this one */ const r = menu ? measure(true) : hang(true, plain);
  H = r.h;
  over.style.width = r.w + 'px';
  over.style.height = H + 'px';
  if ('c' in r) inner.prepend(r.c);
  const n = byId('load-name')!,
    w = byId('load-warp')!;
  n.style.cssText = `left:${9 * r.K}px;right:${9 * r.K}px;top:${25 * r.K}px`;
  w.style.width = r.w + 'px';
  w.style.backgroundSize = `${2 * r.K}px 100%`;
  byId('load-foot')!.style.left = `calc(5vw + ${r.w}px + 4rem)`;
  const city = new URLSearchParams(location.search).get('city') ?? 'bamyan';
  /* the picture of the page's own city, and no other is fetched (index.html names none) */ byId('load')!.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/ui/${city === 'kabul' ? 'kabul' : 'valley'}.webp)`;
  if (ONLY) n.firstElementChild!.textContent = CITY[ONLY].name[1];
  try {
    /* the build writes down what each city has to fetch (tools/pack) */ all = +(JSON.parse(byId('load')!.dataset.bytes ?? '{}')[city] ?? 0) || 0;
  } catch {
    all = 0;
  }
  byId('load')!.classList.toggle('menu', menu);
  weaving(0.02, 'Setting up the loom');
  beat = setInterval(show, 250);
  void over.offsetWidth;
  byId('load')!.classList.add('on');
  let list = ONLY ? CALM : TIPS;
  try {
    if (!ONLY && !['', 'sangar'].includes(localStorage.getItem('bamyan.last') ?? '')) list = OLDER;
  } catch {
    /* no store */
  }
  let i = Math.floor(Math.random() * list.length);
  const tip = byId('load-tip'),
    next = () => {
      pads();
      if (tip) [tip.textContent, tip.dataset.fa = ''] = list[i++ % list.length];
    };
  next();
  tips = setInterval(next, 7000);
  addEventListener('gamepadconnected', pads);
}
/** A controller in the hand: the loading screen names its buttons, in the order of the keys in index.html. A browser shows a controller only after its first button, so it is asked again with every tip. */
let padded = false;
const PAD = [['Left stick'], ['L3'], ['Y'], ['X'], ['View'], ['Menu']];
function pads() {
  if (padded || !navigator.getGamepads?.().some((p) => p?.connected)) return;
  padded = true;
  document.querySelectorAll('#load .keys span').forEach((s, i) => {
    if (!PAD[i]) return;
    s.querySelectorAll('kbd').forEach((e) => e.remove());
    for (const b of [...PAD[i]].reverse()) {
      const e = document.createElement('kbd');
      e.textContent = button(b);
      s.prepend(e);
    }
  });
}
/** One at a time, while it takes long. */
const TIPS: Pair[] = [
  ['Click anywhere on the big map to see the way there.', 'در نقشه کلان هر جا را بزنی، راهش را نشان می‌دهد.'],
  ['Crouch near soldiers. Running is heard far away.'],
  ['When soldiers run after you, get round a corner. They give up once they lose sight of you.'],
  ['Behind a wall no searchlight can find you.'],
  ['Show your papers at a post, or find another way round it.'],
  ['When a patrol stops you, stand still. Walk away, and they chase you.'],
  ['A low growl from Gorgak, your wolf, means that a man is close.'],
  ['In a fight, stay behind something solid and lean out to shoot.'],
  ['In the dark and in the shade, soldiers see you late. A lamp, a fire or your own shot shows you.'],
  ['A strong wind swallows your steps. Come at soldiers against the wind, and they hear even less.'],
  ['With a low sun behind you, soldiers look into the light and miss more.'],
];
/** For a city at peace: nothing of soldiers. */
const CALM: Pair[] = [TIPS[0], ['Press J to see what you can do here.']];
/** For the first story, if that is what was played last. */
const OLDER: Pair[] = [
  ['Shops close in the evening. Sleep at home to skip to morning.', 'دکان‌ها شام بسته می‌شود. در خانه خواب کن تا صبح شود.'],
  ['The journal lists things to do, nearest first.', 'در ژورنال همه کارها نوشته است، نزدیک‌ترین اول.'],
  ['Walk up to a place to open its page in the guide book.', 'نزدیک یک جای برو، صفحه‌اش در کتاب راهنما باز می‌شود.'],
  ['Ask for a lower price at the food stalls before you buy.', 'پیش از خریدن خوردنی بگو که ارزان‌تر بدهد.'],
  ['Hard knocks throw sacks off and cut what passengers pay.', 'تکر سخت بوجی‌ها را می‌اندازد، و مسافرها کمتر پیسه می‌دهند.'],
  ['You can ride the donkey when he has no load.', 'وقتی پشت خر خالی باشد، سوارش شده می‌توانی.'],
];
/** What is being made, in Dari. */
const DOING: Record<string, string> = {
  'Setting up the loom': 'کارگاه قالین را جور می‌کنیم',
  'Reading the valley': 'دره را می‌خوانیم',
  'Raising the mountains': 'کوه‌ها را بالا می‌کنیم',
  'Filling the river': 'دریا را پر می‌کنیم',
  'Opening the valleys': 'دره‌ها را باز می‌کنیم',
  'Marking the road to the lakes': 'راه بندها را نشانی می‌کنیم',
  'Planting poplars': 'سفیدار می‌کاریم',
  'Carving the cliff': 'صخره را می‌تراشیم',
  'Opening the bazaar': 'بازار را باز می‌کنیم',
  'Getting Jan Mohsen ready': 'جان محسن را تیار می‌کنیم',
  'Waking the neighbours': 'همسایه‌ها را بیدار می‌کنیم',
  'Starting engines': 'موترها را چالان می‌کنیم',
  'Tuning the dambura': 'دمبوره را جور می‌کنیم',
  'Fuelling the plane': 'طیاره را تیل می‌دهیم',
  'Drawing the map': 'نقشه را می‌کشیم',
  'Preparing the missions': 'ماموریت‌ها را تیار می‌کنیم',
  'Sweeping the yard': 'حویلی را جارو می‌کنیم',
  'Sweeping the yard. This takes longer the first time': 'حویلی را جارو می‌کنیم، کمی دیگر می‌گیرد',
  Ready: 'تیار',
};
/** How long the loading took last time, in ms, how much of that came after the last file, and how far through that time each part of the work came. */
let past: { total: number; rest: number; at: [number, number][] } | null = null;
const seen: [number, number][] = [],
  KEY = 'bamyan.loading';
let far = 0,
  step = 0,
  doing = '',
  /** bytes that have to come before the title, written into the page by the build (tools/pack); 0: not known */ all = 0,
  /** when the last of them came */ whole = 0,
  beat: ReturnType<typeof setInterval> | undefined;
/** Bytes that are here. Code does not come through get(): the browser tells its size when a file is complete. */
const here = () => {
  /* the last sweep begins when all files are there, whatever the list said */ if (step > 0.705) return all;
  let n = got.bytes;
  for (const e of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) if (/\.js($|\?)/.test(e.name)) n += e.decodedBodySize;
  return Math.min(n, all);
};
/** the last seconds: time and bytes */ const lately: [number, number][] = [];
/** The share of the work done, 0 to 1: of the files and of the steps. */
const done = () => (all ? (0.6 * here()) / all + 0.4 * step : step);
/** The share of the time that is over with this much of the work done. The parts are not equally long, so last time tells; the first time a rough guess has to do. */
const spent = (p: number) => {
  let a: [number, number] = [0, 0];
  for (const b of [...(past?.at ?? (all ? [[0.88, 0.8] as const] : [[0.2, 0.05] as const, [0.7, 0.5] as const])), [1, 1] as const]) {
    if (p <= b[0]) return b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (p - a[0])) / (b[0] - a[0]) : b[1];
    a = [b[0], b[1]];
  }
  return 1;
};
/** Seconds that are left: what is still to come at the speed of the last seconds, and the work after it. */
function left(now: number) {
  const n = here(),
    [t0, n0] = lately[0] ?? [now, n];
  lately.push([now, n]);
  while (lately.length > 2 && now - lately[0][0] > 12000) lately.shift();
  const rest = past?.rest ?? 4000;
  if (all && n < all) return n > n0 && now - t0 > 2000 ? ((all - n) / ((n - n0) / (now - t0)) + rest) / 1000 : 0;
  if (all) whole ||= now;
  return past ? Math.max(0, (all ? rest - (now - whole) : (1 - far) * past.total) / 1000) : 0;
}
/** How far the loading is, 0 to 1, and what is being made. */
export function weaving(p: number, t: string) {
  step = Math.max(step, Math.min(1, p));
  doing = t;
  show();
}
let shown = 0,
  told = '',
  /** ms without a byte while files are on their way, counted only while the page itself is awake */ idle = 0,
  bytes = -1;
/** A line that broke or stands still: the player reads it instead of watching a bar that does not move. */
function trouble(now: number) {
  idle = got.open > 0 && got.bytes === bytes ? idle + Math.min(300, now - shown) : 0;
  bytes = got.bytes;
  return got.again ? 'The download stopped. Trying again' : idle > 8000 ? 'The connection is slow. Still loading' : '';
}
/** Two moves that cancel each other uncover the rug: the browser runs them by itself, also while the game keeps the page busy. */
function show() {
  const now = performance.now(),
    p = done(),
    m = byId('load-msg');
  if (step < 1 && now - shown < 200 && told === doing) return;
  const slow = trouble(now),
    /* one plain line instead of the steps, most of which speak of the valley */ text = slow || (ONLY && doing !== 'Ready' ? 'Loading Kabul' : doing);
  /* called many times a second */ shown = now;
  told = doing;
  if (!seen.length || p >= seen[seen.length - 1][0] + 0.02) seen.push([p, now]);
  far = Math.max(far, spent(p));
  const y = (1 - far) * H;
  if (over && inner) {
    over.style.transform = `translateY(${-y}px)`;
    inner.style.transform = `translateY(${y}px)`;
  }
  if (m && m.textContent !== text) {
    m.textContent = text;
    m.dataset.fa = slow || ONLY ? '' : (DOING[doing] ?? '');
    /* a long line gets its Dari below it, not squeezed in behind */ m.classList.toggle('long', text.length > 26);
  }
  const l = byId('load'),
    n = byId('load-num'),
    q = Math.round(far * 100),
    /* while the line stands still nobody knows how long it takes */ s = slow ? left(now) * 0 : left(now),
    mb = (b: number) => Math.round(b / 1e6);
  l?.setAttribute('aria-valuenow', String(q));
  l?.classList.toggle('slow', !!slow);
  if (!n || !l) return;
  n.textContent =
    `${q}%` +
    (all && here() < all ? `, ${mb(here())} of ${mb(all)} MB` : '') +
    (s > 90 ? `, about ${Math.round(s / 60)} minutes left` : s > 4 ? `, about ${s < 12 ? Math.ceil(s) : Math.ceil(s / 5) * 5} seconds left` : '');
}
/** The picture of the game is there. */
export function woven() {
  clearInterval(tips);
  clearInterval(beat);
  const l = byId('load'),
    T = performance.now();
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        total: Math.round(T),
        rest: Math.round(T - (whole || T)),
        at: seen.filter(([p]) => p > 0 && p < 1).map(([p, t]) => [+p.toFixed(3), +(t / T).toFixed(3)]),
      }),
    );
  } catch {
    /* no room to store */
  }
  if (!l) return;
  l.classList.add('done');
  setTimeout(() => {
    l.textContent = '';
    over = inner = null;
  }, 1500);
}
const KEEN = 'bamyan.keen';
/** A phone or a tablet: says so before anything large is loaded. `go` starts the game all the same. */
export function handheld(go: () => void) {
  const l = byId('load'),
    m = byId('load-msg');
  let keen = !l || !m;
  try {
    keen ||= !!sessionStorage.getItem(KEEN);
  } catch {
    /* no store: it is asked every time */
  }
  if (keen || !l || !m) return go();
  l.classList.add('bad', 'hand');
  const { c } = hang(true, true),
    p = document.createElement('p'),
    b = document.createElement('button');
  c.style.cssText = '';
  l.prepend(c);
  const was = m.textContent;
  m.textContent = 'Salsal needs a computer.';
  p.textContent = 'Open the same link on a computer with a keyboard and mouse, or with a controller. The game cannot be played by touch.';
  b.textContent = 'Try anyway';
  b.onclick = () => {
    try {
      sessionStorage.setItem(KEEN, '1');
    } catch {
      /* as above */
    }
    for (const e of [c, p, b]) e.remove();
    m.textContent = was;
    l.classList.remove('bad', 'hand');
    go();
  };
  m.after(p, b);
}
/** A browser of before 2023 cannot open the files. */
export function old() {
  const m = byId('load-msg'),
    p = document.createElement('p');
  byId('load')?.classList.add('bad');
  p.textContent = 'Use a current version of Chrome, Edge, Firefox or Safari.';
  if (m) m.textContent = 'This browser is too old for the game.';
  m?.after(p);
}
/** It cannot start: says why, and what helps. */
export function stuck(e: unknown) {
  console.error('boot failed', e);
  const l = byId('load'),
    m = byId('load-msg');
  if (!l || !m) return;
  clearInterval(beat);
  l.classList.add('bad');
  l.classList.remove('slow');
  delete m.dataset.fa;
  const gl = !!document.createElement('canvas').getContext('webgl2'),
    why = String((e as Error)?.message ?? e),
    /* a file of the game, or a part of its code, did not come */ net = !!(e as { net?: boolean })?.net || /dynamically imported|importing a module|Failed to fetch/i.test(why);
  m.textContent = net ? 'The download stopped.' : gl ? 'The game could not start.' : dropped() ? 'The graphics chip is not back yet.' : 'This browser cannot draw the game.';
  const p = document.createElement('p');
  p.textContent = net
    ? `Check your connection, then try again. Your saved games are safe. (${why})`
    : gl
    ? `Load the page again. If it stops here a second time, close other tabs first. (${why})`
    : dropped()
      ? 'Your progress is saved. Close other tabs and load again. If that does not help, restart the browser.'
      : 'It needs WebGL 2. Use a current version of Chrome, Edge, Firefox or Safari, and turn on hardware acceleration in its settings.';
  const b = document.createElement('button');
  b.textContent = net ? 'Try again' : 'Load again';
  b.onclick = () => location.reload();
  m.after(p, b);
  b.focus();
}
