/** The hanging rug of the menus, and the loading screen on which it is woven. */
import { canvas, rug, weave } from './kilim';
import { dropped } from '../core/lost';
import { DARI, dariOf, type Pair } from '../core/read';
import { cap, useKeys } from '../core/keymap';
import { button } from './keys';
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
let tips: ReturnType<typeof setInterval> | undefined,
  H = 0,
  over: HTMLElement | null = null,
  inner: HTMLElement | null = null;
/** Hangs the rug on the loading screen, at the very place where the title has it. */
export function loom() {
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
    const l = JSON.parse(localStorage.getItem('bamyan.load') ?? 'null');
    if (l?.total > 0 && Array.isArray(l.at)) past = l;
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
  const r = hang(true, plain);
  H = r.h;
  over.style.width = r.w + 'px';
  over.style.height = H + 'px';
  inner.prepend(r.c);
  const n = byId('load-name')!,
    w = byId('load-warp')!;
  n.style.cssText = `left:${9 * r.K}px;right:${9 * r.K}px;top:${25 * r.K}px`;
  w.style.width = r.w + 'px';
  w.style.backgroundSize = `${2 * r.K}px 100%`;
  byId('load-foot')!.style.left = `calc(5vw + ${r.w}px + 4rem)`;
  weaving(0.02, 'Setting up the loom');
  void over.offsetWidth;
  byId('load')!.classList.add('on');
  let i = Math.floor(Math.random() * TIPS.length);
  const tip = byId('load-tip'),
    next = () => {
      pads();
      if (tip) [tip.textContent, tip.dataset.fa = ''] = TIPS[i++ % TIPS.length];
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
  ['Shops close in the evening. Sleep at home to get to the morning.', 'دکان‌ها شام بسته می‌شود. در خانه خواب کن تا صبح شود.'],
  ['The journal lists what there is to do, with the nearest first.', 'در ژورنال همه کارها نوشته است، نزدیک‌ترین اول.'],
  ['Walk up to a place and its page opens in the guide book.', 'نزدیک یک جای برو، صفحه‌اش در کتاب راهنما باز می‌شود.'],
  ['Ask for a lower price at the food stalls before you buy.', 'پیش از خریدن خوردنی بگو که ارزان‌تر بدهد.'],
  ['Hard knocks throw sacks off, and passengers pay less for them.', 'تکر سخت بوجی‌ها را می‌اندازد، و مسافرها کمتر پیسه می‌دهند.'],
  ['The donkey can be ridden when its back is free.', 'وقتی پشت خر خالی باشد، سوارش شده می‌توانی.'],
  ['Click anywhere on the big map to be shown the way.', 'در نقشه کلان هر جا را بزنی، راهش را نشان می‌دهد.'],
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
  'Sweeping the yard, this takes longer on the first visit': 'حویلی را جارو می‌کنیم، کمی دیگر می‌گیرد',
  Ready: 'تیار',
};
/** How long the loading took last time, in ms, and how far through that time each step came. */ let past: { total: number; at: [number, number][] } | null =
  null;
const seen: [number, number][] = [];
let far = 0;
/** Reading the valley is short, the surfaces at the end are long. */ const FIRST: [number, number][] = [
  [0.2, 0.05],
  [0.7, 0.5],
];
/** The share of the time that is over at step p. The steps are not equally long, so last time tells; the first time a rough guess has to do. */
const spent = (p: number) => {
  let a: [number, number] = [0, 0];
  for (const b of [...(past?.at ?? FIRST), [1, 1] as [number, number]]) {
    if (p <= b[0]) return b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (p - a[0])) / (b[0] - a[0]) : b[1];
    a = b;
  }
  return 1;
};
/** How far the loading is, 0 to 1, and what is being made. Two moves that cancel each other uncover the rug: the browser runs them by itself, also while the game keeps the page busy. */
export function weaving(p: number, t: string) {
  const now = performance.now();
  if (!seen.length || p >= seen[seen.length - 1][0] + 0.02) seen.push([p, now]);
  const f = Math.max(far, spent(Math.min(1, p))),
    m = byId('load-msg');
  if (seen.length > 1 && f < far + 0.004 && f < 1 && m?.textContent === t) return;
  /* called many times a second */ far = f;
  const y = (1 - far) * H;
  if (over && inner) {
    over.style.transform = `translateY(${-y}px)`;
    inner.style.transform = `translateY(${y}px)`;
  }
  if (m && m.textContent !== t) {
    m.textContent = t;
    m.dataset.fa = DOING[t] ?? '';
    /* a long line gets its Dari below it, not squeezed in behind */ m.classList.toggle('long', t.length > 26);
  }
  const l = byId('load'),
    n = byId('load-num'),
    q = Math.round(far * 100);
  l?.setAttribute('aria-valuenow', String(q));
  if (!n || !l) return;
  /* what is left: from last time at first, then more and more from how fast it goes now */ const left = past
    ? ((1 - far) * (past.total * (1 - far) + (far > 0.05 ? now / far : past.total) * far)) / 1000
    : 0;
  n.textContent =
    `${q}%` + (!past ? '. The first time takes longest.' : left > 4 ? `, about ${left < 12 ? Math.ceil(left) : Math.ceil(left / 5) * 5} seconds left` : '');
}
/** The picture of the game is there. */
export function woven() {
  clearInterval(tips);
  const l = byId('load'),
    T = performance.now();
  try {
    localStorage.setItem(
      'bamyan.load',
      JSON.stringify({ total: Math.round(T), at: seen.filter(([p]) => p > 0 && p < 1).map(([p, t]) => [+p.toFixed(3), +(t / T).toFixed(3)]) }),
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
/** It cannot start: says why, and what helps. */
export function stuck(e: unknown) {
  console.error('boot failed', e);
  const l = byId('load'),
    m = byId('load-msg');
  if (!l || !m) return;
  l.classList.add('bad');
  delete m.dataset.fa;
  const gl = !!document.createElement('canvas').getContext('webgl2');
  m.textContent = gl ? 'The game could not start.' : dropped() ? 'The graphics chip is not back yet.' : 'This browser cannot draw the game.';
  const p = document.createElement('p');
  p.textContent = gl
    ? `Load the page again. If it stops here a second time, close other tabs first. (${(e as Error)?.message ?? e})`
    : dropped()
      ? 'Your progress is saved. Close other tabs and load again. If that does not help, restart the browser.'
      : 'It needs WebGL 2. Use a current version of Chrome, Edge, Firefox or Safari, and turn on hardware acceleration in its settings.';
  const b = document.createElement('button');
  b.textContent = 'Load again';
  b.onclick = () => location.reload();
  m.after(p, b);
  b.focus();
}
