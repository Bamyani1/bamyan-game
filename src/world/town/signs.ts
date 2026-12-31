/** Hand-painted shop signs in Persian script, one canvas atlas. The browser shapes the text; direction is set to rtl. */
import * as THREE from 'three';
import { SIGN_V, TRADES } from './layout';
import { SIGN_COLS, SIGN_ROWS } from './shop';
import { rng } from './mb';
import { NAME0, NAMES } from './sites';
import { goodsAtlas, T0 } from './rooms/atlas';
import { EXTRA, EXTRA0, EXTRA_V } from './rooms/plan';
import { cityBoards, dariBoards } from './street/signs_city';
import { here } from '../../city';
import type { Steps } from '../../core/steps';
const W = 512,
  H = 128;
/** [headline, small line] versions per trade. Names are invented; phone numbers are plain dots. */
const TXT: Record<string, [string, string][]> = {
  bakery: [
    ['نانوایی گندم', 'نان گرم هر وقت'],
    ['نانوایی بامیان', 'نان تنوری و خاصه'],
    ['نانوایی صبحدم', 'فرمایش پذیرفته می‌شود'],
    ['نانوایی بابا', 'نان گرم'],
  ],
  grocer: [
    ['خوراکه‌فروشی امید', 'برنج، روغن، بوره، چای'],
    ['مواد خوراکی دره', 'عمده و پرچون'],
    ['فروشگاه بند امیر', 'خوراکه و لوازم منزل'],
    ['دکان همسایه', 'چای، بوره، صابون'],
  ],
  tailor: [
    ['خیاطی نقش', 'دوخت لباس وطنی و دریشی'],
    ['خیاطی سوزن طلایی', 'مردانه و پسرانه'],
    ['خیاطی پامیر', 'دوخت در یک روز'],
    ['خیاطی هنر', 'واسکت و پیراهن تنبان'],
  ],
  mobile: [
    ['مبایل‌فروشی ستاره', 'فروش و ترمیم مبایل'],
    ['مرکز مبایل کوهستان', 'سیم‌کارت و کریدت کارت'],
    ['مبایل سنتر بامیان', 'ترمیم، چارجر، گوشکی'],
    ['دنیای مبایل', 'خرید و فروش'],
  ],
  carpet: [
    ['قالین‌فروشی لاله', 'قالین و گلیم دست‌باف'],
    ['صنایع دستی بامیان', 'گلیم، نمد، برک دست‌باف'],
    ['گلیم و قالین شهمامه', 'کار دست زنان بامیان'],
    ['فرش ابریشم', 'قالین افغانی'],
  ],
  butcher: [
    ['قصابی تازه', 'گوشت گوسفند و گاو'],
    ['قصابی کوه بابا', 'گوشت تازه هر روز'],
    ['گوشت‌فروشی چمن', 'گوسفند وطنی'],
    ['قصابی انصاف', 'گوشت تازه'],
  ],
  tea: [
    ['چایخانه صلصال', 'چای سبز، چای سیاه، قابلی'],
    ['چایخانه مسافر', 'چای و نان گرم'],
    ['سماوار دره', 'چای سبز با هیل'],
    ['چایخانه لب سرک', 'خوش آمدید'],
  ],
  pharmacy: [
    ['دواخانه شفا', 'ادویه و لوازم صحی'],
    ['دواخانه بامیان', 'شب و روز باز است'],
    ['دواخانه صحت', 'فروش ادویه'],
    ['دواخانه مرهم', 'لوازم طبی'],
  ],
  hardware: [
    ['فروشگاه سامان‌آلات', 'بیل، کلنگ، سیم، میخ'],
    ['آهن‌فروشی پولاد', 'لوازم ساختمانی'],
    ['سامان برق و نل', 'نل، سیم، گروپ'],
    ['سامان‌آلات کوهستان', 'لوازم زراعتی'],
  ],
  moto: [
    ['ترمیم موترسایکل', 'پرزه‌جات و روغنیات'],
    ['ورکشاپ شهباز', 'ترمیم موتر و موترسایکل'],
    ['پرزه‌فروشی سرعت', 'هوندا و زرنج'],
    ['ترمیم‌گاه رفیق', 'پنچری و مبلایل'],
  ],
  driedfruit: [
    ['میوه خشک بامیان', 'زردآلو، توت، چهارمغز'],
    ['میوه خشک بابا', 'بادام، کشمش، پسته'],
    ['میوه خشک باغ', 'تحفه بامیان'],
    ['خسته و کشمش', 'عمده و پرچون'],
  ],
  greens: [
    ['میوه و سبزیجات تازه', 'از باغ تا دکان'],
    ['سبزی‌فروشی بهار', 'کچالو، پیاز، بادرنگ'],
    ['میوه‌فروشی انار', 'سیب، زردآلو، خربوزه'],
    ['ترکاری تازه', 'هر روز'],
  ],
  cloth: [
    ['بزازی نوبهار', 'تکه‌های زنانه و مردانه'],
    ['لباس‌فروشی گلستان', 'لباس آماده'],
    ['تکه‌فروشی رنگین', 'چادر، شال، تکه'],
    ['فروشگاه لباس سحر', 'زنانه و طفلانه'],
  ],
  shoes: [
    ['بوت‌فروشی قدم', 'بوت، چپلک، کلوش'],
    ['بوت‌فروشی رهرو', 'مردانه و زنانه'],
    ['بوت پامیر', 'بوت زمستانی'],
    ['بوت و چپلی', 'قیمت مناسب'],
  ],
  barber: [
    ['سلمانی دوستان', 'اصلاح سر و ریش'],
    ['آرایشگاه مردانه نو', 'خوش آمدید'],
    ['سلمانی آیینه', 'اصلاح سر'],
    ['سلمانی جوان', 'مردانه و پسرانه'],
  ],
  books: [
    ['کتاب‌فروشی دانش', 'کتاب، کتابچه، قلم'],
    ['قرطاسیه‌فروشی قلم', 'لوازم مکتب'],
    ['کتاب‌فروشی و قرطاسیه', 'کاپی و پرنت'],
    ['کتاب‌سرای بامیان', 'کتاب‌های درسی'],
  ],
  solar: [
    ['سولر و برق آفتابی', 'سولر، بتری، انورتر'],
    ['برق آفتاب', 'نصب سولر'],
    ['سولر کوه بابا', 'بتری و چراغ'],
    ['الکترونیک نور', 'تلویزیون، دیش، ریسیور'],
  ],
  kebab: [
    ['کبابی زغال', 'کباب گوسفندی، چپلی'],
    ['رستورانت بند امیر', 'قابلی، کباب، منتو'],
    ['آشپزخانه بامیان', 'غذای وطنی'],
    ['کبابی سیخ', 'کباب داغ'],
  ],
  stoves: [
    ['بخاری‌سازی فولاد', 'بخاری، نل، دیگدان'],
    ['حلبی‌سازی', 'بخاری و دودکش'],
    ['بخاری‌فروشی زمستان', 'چوبی و زغالی'],
    ['آهنگری دره', 'داس، بیل، بخاری'],
  ],
  flour: [
    ['آرد و برنج‌فروشی', 'آرد، برنج، بوره'],
    ['گدام کچالو بامیان', 'خرید و فروش کچالو'],
    ['آرد‌فروشی خوشه', 'عمده و پرچون'],
    ['غله‌فروشی', 'گندم، جو، آرد'],
  ],
  photo: [
    ['عکاسی یادگار', 'عکس فوری'],
    ['عکاسی و کمپیوتر', 'کاپی، پرنت، عکس'],
    ['استدیو نگاه', 'عکس و ویدیو'],
    ['عکاسی چشم‌انداز', 'عکس تذکره و پاسپورت'],
  ],
  tyres: [
    ['تایر‌فروشی راه', 'تایر، تیوب، پنچری'],
    ['پنچری شبانه‌روزی', 'هوا و پنچری'],
    ['تایر و رینگ', 'خرید و فروش'],
    ['مبلایل‌فروشی', 'روغنیات و تایر'],
  ],
  hotel: [
    ['هوتل و رستورانت', 'اتاق پاک، غذای گرم'],
    ['مهمان‌خانه نیلوفر', 'اتاق برای سیاحین'],
    ['هوتل دره بامیان', 'خوش آمدید'],
    ['مسافرخانه آرام', 'اتاق و چای'],
  ],
  jewel: [
    ['زرگری نگین', 'طلا، نقره، لاجورد'],
    ['جواهر‌فروشی لاجورد', 'انگشتر و گردنبند'],
    ['زرگری مروارید', 'نقره دست‌ساز'],
    ['ساعت و جواهرات', 'فروش و ترمیم ساعت'],
  ],
};
/** Trades added along the bazaar. */
const MORE: Record<string, [string, string][]> = {
  spice: [
    ['مصاله‌جات زعفران', 'زیره، هیل، مرچ، زردچوبه'],
    ['عطاری بهار', 'مصاله، گیاه، چای کوهی'],
  ],
  pots: [
    ['ظروف‌فروشی کوهستان', 'دیگ، چاینک، سماوار'],
    ['مسگری و ظروف', 'دیگ بخار، ترموز، پیاله'],
  ],
  plastic: [
    ['پلاستیک‌فروشی', 'سطل، تشت، آفتابه'],
    ['لوازم خانه نسیم', 'پلاستیک، جارو، ترموز'],
  ],
  carpenter: [
    ['نجاری چنار', 'دروازه، کلکین، الماری'],
    ['نجاری بامیان', 'ساخت دروازه و چوکات'],
  ],
  handicraft: [
    ['صنایع دستی دره', 'نمد، گلیم، گلدوزی'],
    ['تحفه بامیان', 'نمد، برک، زیورات'],
  ],
  toys: [
    ['بازیچه و قرطاسیه', 'توپ، گدی، بایسکل طفل'],
    ['فروشگاه اطفال', 'بازیچه و لباس طفل'],
  ],
  gas: [
    ['گاز مایع', 'فروش و پُرکاری بالون گاز'],
    ['گازفروشی کوه بابا', 'بالون، منقل، پیپ'],
  ],
  firewood: [
    ['چوب‌فروشی', 'چوب سوخت و زغال'],
    ['چوب و زغال', 'فروش به سیر و خروار'],
  ],
};
/** English line for tourists on some signs. */
const EN: Record<string, string> = {
  carpet: 'CARPETS & HANDICRAFTS',
  tea: 'TEA HOUSE',
  hotel: 'HOTEL & RESTAURANT',
  kebab: 'KEBAB',
  pharmacy: 'PHARMACY',
  mobile: 'MOBILE',
  solar: 'SOLAR',
  bakery: 'BAKERY',
  handicraft: 'HANDICRAFTS',
  spice: 'SPICES',
  driedfruit: 'DRIED FRUIT',
  tailor: 'TAILOR',
  photo: 'PHOTO COPY',
  greens: 'FRESH FRUIT',
  moto: 'MOTOR REPAIR',
  books: 'STATIONERY',
};
const STY = [
  ['#1f4f86', '#fff', '#ffd84a'],
  ['#f3ecd8', '#a3211c', '#1c3f7a'],
  ['#1f6b43', '#fff', '#ffe27a'],
  ['#a5231d', '#fff', '#ffe27a'],
  ['#f2c02e', '#8c1714', '#1b1b1b'],
  ['#eef1ee', '#1d5a94', '#b3261e'],
  ['#2b8d8c', '#fff', '#fff3b0'],
  ['#e9e3d3', '#205b38', '#8c1714'],
  ['#22262c', '#f4d04a', '#fff'],
  ['#6b2a5a', '#fff', '#ffd84a'],
];
const FONTS = ['"Noto Nastaliq Urdu"', '"Geeza Pro"', '"DecoType Naskh"', '"Geeza Pro"', '"Baghdad"', 'Tahoma', '"Noto Naskh Arabic"'];
/** In steps: the painting takes long, and the menu is up meanwhile. */
export function* signAtlas(): Steps<THREE.CanvasTexture> {
  const c = document.createElement('canvas');
  c.width = W * SIGN_COLS;
  c.height = H * SIGN_ROWS;
  const x = c.getContext('2d')!;
  /* real names in Dari and English instead of the painted boards */ if (here?.commerce) cityBoards(x);
  else yield* painted(x);
  if (SIGN_ROWS >= 64) yield* goodsAtlas(x, H);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (here?.commerce)
    void dariBoards(x).then(
      () => (t.needsUpdate = true),
      () => {},
    );
  return t;
}
function* painted(x: CanvasRenderingContext2D): Steps<void> {
  const r = rng(0.177);
  const has = (f: string) => {
    try {
      return document.fonts.check(`20px ${f}`, 'پچگ');
    } catch {
      return false;
    }
  };
  const fonts = FONTS.filter(has);
  if (!fonts.length) fonts.push('Tahoma');
  const fit = (t: string, f: string, size: number, max: number, wt = 'bold') => {
    let s = size;
    do {
      x.font = `${wt} ${s}px ${f}, "Geeza Pro", Tahoma, "Noto Sans Arabic", sans-serif`;
      s -= 2;
    } while (x.measureText(t).width > max && s > 12);
  };
  for (let id = 0; id < SIGN_COLS * Math.min(SIGN_ROWS, T0); id++) {
    if (!(id & 3)) yield;
    const ti = (id / SIGN_V) | 0,
      more = id >= EXTRA0 && id < EXTRA0 + EXTRA.length * EXTRA_V ? EXTRA[((id - EXTRA0) / EXTRA_V) | 0] : '',
      v = more ? id % EXTRA_V : id % SIGN_V,
      trade = more || TRADES[ti];
    const X = (id % SIGN_COLS) * W,
      Y = ((id / SIGN_COLS) | 0) * H;
    x.save();
    x.beginPath();
    x.rect(X, Y, W, H);
    x.clip();
    x.translate(X, Y);
    const [bg, fg, ac] = STY[(ti * 3 + v * 7 + ((r() * 2) | 0)) % STY.length];
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bg);
    g.addColorStop(1, bg);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.direction = 'rtl';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const nm = NAMES[id - NAME0];
    if (nm) {
      const [b, f] = [
        ['#1f4f86', '#fff'],
        ['#eef1ee', '#1d4a84'],
        ['#1f6b43', '#fff'],
      ][id % 3];
      x.fillStyle = b;
      x.fillRect(0, 0, W, H);
      x.strokeStyle = f;
      x.lineWidth = 3;
      x.strokeRect(7, 7, W - 14, H - 14);
      x.fillStyle = f;
      fit(nm.fa, '"Geeza Pro"', 60, W - 50);
      x.fillText(nm.fa, W / 2, 48);
      x.direction = 'ltr';
      fit(nm.en, 'Arial', 30, W - 50);
      x.fillText(nm.en, W / 2, 102);
    } else if (!trade) {
      const pol = id === 126;
      x.fillStyle = pol ? '#1f3f70' : bg;
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff';
      fit(pol ? 'پوسته پولیس' : 'بازار بامیان', '"Geeza Pro"', 62, 420);
      x.fillText(pol ? 'پوسته پولیس' : 'بازار بامیان', W / 2, 50);
      x.direction = 'ltr';
      x.font = 'bold 30px Arial, sans-serif';
      x.fillText(pol ? 'POLICE POST' : 'BAMYAN BAZAAR', W / 2, 104);
    } else {
      const [t, sub] = (TXT[trade] ?? MORE[trade])[v].map((q) => q.replace('بامیان', here.name[1] ?? '')),
        k = r();
      if (k < 0.35) {
        x.strokeStyle = ac;
        x.lineWidth = 5;
        x.strokeRect(9, 9, W - 18, H - 18);
      } else if (k < 0.6) {
        x.fillStyle = ac;
        x.fillRect(0, H - 32, W, 32);
      }
      const bar = k >= 0.35 && k < 0.6;
      const pk = r(),
        pic = pk < 0.8,
        left = r() < 0.5,
        both = pk < 0.22,
        side = left ? 62 : W - 62;
      if (pk < 0.62) {
        wares(x, trade, side, r);
        if (both) wares(x, trade, W - side, r);
      } else if (pic) icon(x, trade, side, bar ? 48 : 64, ac, fg);
      const cx = both || !pic ? W / 2 : left ? W / 2 + 58 : W / 2 - 58,
        mw = both ? W - 266 : pic ? W - 150 : W - 56;
      const f = fonts[(ti + v * 3 + ((r() * 3) | 0)) % fonts.length],
        nast = f.includes('Nastaliq');
      const en = EN[trade] && v % 2 === 0;
      fit(t, f, nast ? 46 : 64, mw);
      x.lineJoin = 'round';
      if (r() < 0.45) {
        x.strokeStyle = 'rgba(0,0,0,.55)';
        x.lineWidth = 7;
        x.strokeText(t, cx + 2, (bar ? 44 : 50) + 2);
      }
      x.fillStyle = fg;
      x.fillText(t, cx, bar ? 44 : 50);
      fit(sub, '"Geeza Pro"', 25, mw, 'normal');
      x.fillStyle = bar ? (ac === '#fff' || ac.startsWith('#ff') ? '#222' : '#fff') : ac;
      if (en) {
        x.direction = 'ltr';
        x.font = 'bold 21px Arial, sans-serif';
        x.fillText(EN[trade], cx, bar ? H - 15 : 104);
      } else x.fillText(sub, cx, bar ? H - 16 : 102);
    }
    // sun-bleached paint, dust, scratches, rust at the screws
    for (let i = 0; i < 34; i++) {
      x.fillStyle = `rgba(${190 + r() * 40},${170 + r() * 30},${130 + r() * 30},${r() * 0.12})`;
      x.beginPath();
      x.ellipse(r() * W, r() * H, 10 + r() * 70, 4 + r() * 22, r() * 3, 0, 6.3);
      x.fill();
    }
    const d = x.createLinearGradient(0, 0, 0, H);
    d.addColorStop(0, 'rgba(235,220,190,.2)');
    d.addColorStop(0.5, 'rgba(200,180,150,.04)');
    d.addColorStop(1, 'rgba(120,96,66,.34)');
    x.fillStyle = d;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(215,205,185,.35)';
    for (let i = 0; i < 16; i++) {
      x.lineWidth = 0.6 + r();
      const a = r() * W,
        b = r() * H;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + (r() - 0.5) * 50, b + (r() - 0.5) * 26);
      x.stroke();
    }
    x.fillStyle = 'rgba(105,58,28,.65)';
    for (const [a, b] of [
      [8, 8],
      [W - 8, 8],
      [8, H - 8],
      [W - 8, H - 8],
    ]) {
      x.beginPath();
      x.arc(a, b, 2.5 + r() * 3, 0, 6.3);
      x.fill();
      x.fillRect(a - 1, b, 2, r() * 26);
    }
    x.restore();
  }
  // sun, dust and rust: every board is worn in its own way
  const q = rng(0.613);
  for (let id = 0; id < SIGN_COLS * Math.min(SIGN_ROWS, T0); id++) {
    if (!(id & 3)) yield;
    const X = (id % SIGN_COLS) * W,
      Y = ((id / SIGN_COLS) | 0) * H,
      old = q();
    x.save();
    x.beginPath();
    x.rect(X, Y, W, H);
    x.clip();
    x.fillStyle = `rgba(196,182,156,${0.08 + old * 0.24})`;
    x.fillRect(X, Y, W, H);
    const g = x.createLinearGradient(0, Y + H * 0.45, 0, Y + H);
    g.addColorStop(0, 'rgba(176,152,116,0)');
    g.addColorStop(1, `rgba(176,152,116,${0.25 + old * 0.3})`);
    x.fillStyle = g;
    x.fillRect(X, Y, W, H);
    for (let i = 0; i < 4 + old * 14; i++) {
      const a = X + q() * W,
        l = 20 + q() * 70;
      x.fillStyle = q() < 0.5 ? `rgba(92,52,28,${0.1 + q() * 0.25})` : `rgba(226,214,190,${0.1 + q() * 0.2})`;
      x.fillRect(a, Y + q() * 24, 1 + q() * 3, l);
    }
    if (old > 0.55)
      for (let i = 0; i < 5; i++) {
        x.fillStyle = q() < 0.5 ? 'rgba(98,60,36,.75)' : 'rgba(168,162,150,.7)';
        x.beginPath();
        const a = X + (q() < 0.5 ? q() * 40 : W - q() * 40),
          b = Y + q() * H;
        x.ellipse(a, b, 3 + q() * 11, 2 + q() * 7, q() * 3, 0, 6.3);
        x.fill();
      }
    x.restore();
  }
}
/** A painted or printed picture of what the shop sells, 124 pixels wide, over the whole height of the board. */
export function wares(x: CanvasRenderingContext2D, k: string, cx: number, r: () => number) {
  x.save();
  x.beginPath();
  x.rect(cx - 62, 0, 124, H);
  x.clip();
  x.translate(cx, H / 2);
  const sky = x.createLinearGradient(0, -64, 0, 64),
    [a, b] = [
      ['#dfe9ee', '#a9bfc9'],
      ['#f0e6cc', '#cdb588'],
      ['#5f8fb0', '#dbe6e6'],
      ['#39424c', '#76828c'],
    ][(r() * 4) | 0];
  sky.addColorStop(0, a);
  sky.addColorStop(1, b);
  x.fillStyle = sky;
  x.fillRect(-62, -64, 124, 128);
  const any = <T>(l: T[]) => l[(r() * l.length) | 0],
    el = (px: number, py: number, w: number, h: number, c: string, rot = 0) => {
      x.fillStyle = c;
      x.beginPath();
      x.ellipse(px, py, w, h, rot, 0, 6.3);
      x.fill();
    },
    box = (px: number, py: number, w: number, h: number, c: string) => {
      x.fillStyle = c;
      x.fillRect(px, py, w, h);
      x.fillStyle = 'rgba(255,255,255,.22)';
      x.fillRect(px, py, w * 0.25, h);
      x.fillStyle = 'rgba(0,0,0,.22)';
      x.fillRect(px + w * 0.82, py, w * 0.18, h);
    },
    line = (w: number, c: string, ...p: number[]) => {
      x.strokeStyle = c;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
      x.stroke();
    };
  const fruit = (px: number, py: number, R: number, c: string) => {
      el(px, py, R, R, c);
      el(px - R * 0.35, py - R * 0.35, R * 0.3, R * 0.22, 'rgba(255,255,255,.45)');
      el(px + R * 0.2, py + R * 0.45, R * 0.7, R * 0.4, 'rgba(0,0,0,.14)');
    },
    pile = (c: string[], R: number) => {
      for (let row = 0; row < 4; row++) for (let i = 0; i <= 5 - row; i++) fruit((i - (5 - row) / 2) * R * 1.8, 50 - row * R * 1.45, R, any(c));
    };
  const bolt = () => {
    for (let i = 0; i < 6; i++) {
      const c = any(['#8c2f3a', '#2d4f7c', '#3c6b4a', '#b98a34', '#6d3c70', '#c9c0ab']);
      box(-56 + i * 19, -40 + r() * 16, 17, 104, c);
      for (let y = -20; y < 60; y += 13) el(-48 + i * 19, y, 3, 3, 'rgba(255,240,200,.6)');
    }
  };
  switch (k) {
    case 'greens':
    case 'driedfruit':
      pile(k === 'greens' ? ['#c03425', '#d8892c', '#7f9c36', '#c03425'] : ['#c8842f', '#8a5a2e', '#d6a457'], k === 'greens' ? 12 : 9);
      el(38, -34, 17, 26, k === 'greens' ? '#5d7f36' : '#7a4c28', 0.4);
      break;
    case 'grocer':
    case 'spice':
    case 'pharmacy':
    case 'flour':
      for (let i = 0; i < 5; i++) {
        const c = any(k === 'pharmacy' ? ['#e6ebe8', '#3f86a6', '#b8433a', '#3f8a5c'] : ['#c23b2c', '#d9a22d', '#2f6f9c', '#3f7f48', '#e8e0cc']),
          h = 44 + r() * 46;
        box(-58 + i * 24, 58 - h, 21, h, c);
        x.fillStyle = 'rgba(255,255,255,.75)';
        x.fillRect(-56 + i * 24, 58 - h * 0.62, 17, h * 0.24);
      }
      break;
    case 'bakery':
      for (let i = 0; i < 4; i++) {
        const px = -40 + i * 27;
        el(px, 4, 15, 52, '#c98d44', 0.12);
        el(px, 2, 11, 46, '#dda95c', 0.12);
        for (const q of [-5, 0, 5]) line(2, '#9a6228', px + q - 4, -34, px + q + 4, 38);
      }
      break;
    case 'tea':
    case 'hotel':
    case 'pots': {
      const c = any(['#4a93a0', '#b98a3a', '#9c3f38']);
      el(-6, 16, 32, 28, c);
      x.fillStyle = c;
      x.fillRect(-18, -22, 24, 16);
      el(-6, -28, 7, 6, c);
      line(9, c, 22, 14, 46, -14);
      x.strokeStyle = c;
      x.lineWidth = 7;
      x.beginPath();
      x.arc(-38, 12, 16, 1.2, 5.1);
      x.stroke();
      el(-17, 4, 7, 14, 'rgba(255,255,255,.35)');
      el(34, 48, 15, 9, '#f2efe6');
      el(34, 45, 11, 5, '#a8641e');
      break;
    }
    case 'mobile':
    case 'photo':
    case 'solar':
    case 'toys':
      if (k === 'solar') {
        x.fillStyle = '#17305c';
        x.fillRect(-52, -46, 74, 92);
        for (let i = 0; i <= 4; i++) {
          line(1.6, '#a9b8cc', -52 + i * 18.5, -46, -52 + i * 18.5, 46);
          line(1.6, '#a9b8cc', -52, -46 + i * 23, 22, -46 + i * 23);
        }
        fruit(42, 20, 15, '#f3e39a');
      } else
        for (let i = 0; i < 3; i++) {
          x.save();
          x.translate(-34 + i * 34, 4 + (i & 1) * 8);
          x.rotate((i - 1) * 0.16);
          box(-15, -42, 30, 82, '#1c2024');
          x.fillStyle = any(['#58a4cc', '#cf7a3c', '#6aa65c']);
          x.fillRect(-12, -34, 24, 62);
          x.fillStyle = 'rgba(255,255,255,.3)';
          x.fillRect(-12, -34, 8, 62);
          x.restore();
        }
      break;
    case 'butcher':
    case 'kebab':
      for (let i = 0; i < 3; i++) {
        const y = -30 + i * 32;
        line(3, '#c9ccce', -60, y + 5, 60, y - 5);
        for (let q = 0; q < 5; q++) {
          el(-40 + q * 20, y + 3 - q * 1.7, 10, 11, q & 1 ? '#8d3a22' : '#a9502c');
          el(-43 + q * 20, y - q * 1.7, 3, 4, 'rgba(255,220,180,.5)');
        }
      }
      break;
    case 'moto':
    case 'tyres':
      x.strokeStyle = '#1d1c1c';
      x.lineWidth = 17;
      x.beginPath();
      x.arc(-4, 4, 40, 0, 6.3);
      x.stroke();
      x.strokeStyle = '#b9bdc0';
      x.lineWidth = 5;
      x.beginPath();
      x.arc(-4, 4, 28, 0, 6.3);
      x.stroke();
      for (let i = 0; i < 8; i++) line(2.5, '#c8ccd0', -4, 4, -4 + Math.cos(i * 0.785) * 27, 4 + Math.sin(i * 0.785) * 27);
      box(38, -10, 20, 66, '#b9342a');
      break;
    case 'shoes':
      for (let i = 0; i < 2; i++) {
        const y = -18 + i * 46,
          c = any(['#3a2416', '#1b1b1d', '#6e4424']);
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(-46, y - 26);
        x.lineTo(-18, y - 26);
        x.quadraticCurveTo(-8, y - 4, 26, y);
        x.quadraticCurveTo(48, y + 4, 46, y + 16);
        x.lineTo(-46, y + 16);
        x.fill();
        x.fillStyle = '#0f0d0c';
        x.fillRect(-46, y + 14, 92, 6);
        el(20, y + 5, 12, 3, 'rgba(255,255,255,.3)');
      }
      break;
    case 'barber':
      line(7, '#c7cbce', -30, -44, 18, 22);
      line(7, '#aeb3b7', 30, -44, -18, 22);
      x.strokeStyle = '#a02c26';
      x.lineWidth = 8;
      for (const s of [-1, 1]) {
        x.beginPath();
        x.arc(s * 25, 36, 13, 0, 6.3);
        x.stroke();
      }
      break;
    case 'books':
      for (let i = 0; i < 6; i++) box(-56 + i * 19, -44 + r() * 20, 16, 110, any(['#7c2c28', '#2d4d72', '#35624a', '#c2a454', '#5b4470']));
      break;
    case 'carpet':
    case 'handicraft':
      x.fillStyle = '#7f1f22';
      x.fillRect(-50, -56, 100, 112);
      x.strokeStyle = '#e0c68a';
      x.lineWidth = 4;
      x.strokeRect(-42, -48, 84, 96);
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++) {
          el(-18 + i * 36, -28 + j * 28, 12, 9, '#1d2436');
          el(-18 + i * 36, -28 + j * 28, 6, 5, '#d8a860');
        }
      break;
    case 'cloth':
    case 'tailor':
      bolt();
      break;
    case 'plastic':
    case 'gas':
      for (let i = 0; i < 3; i++) {
        const c = any(['#2f74a8', '#b93c34', '#3f8f55', '#d6a333']);
        if (k === 'gas') {
          el(-38 + i * 38, 14, 17, 38, c);
          x.fillStyle = '#8c9094';
          x.fillRect(-45 + i * 38, -36, 14, 16);
        } else {
          x.fillStyle = c;
          x.beginPath();
          x.moveTo(-58 + i * 40, -14);
          x.lineTo(-20 + i * 40, -14);
          x.lineTo(-26 + i * 40, 50);
          x.lineTo(-52 + i * 40, 50);
          x.fill();
          el(-39 + i * 40, -14, 19, 6, 'rgba(0,0,0,.35)');
        }
      }
      break;
    case 'jewel':
      for (let i = 0; i < 9; i++) {
        const t = 0.35 + i * 0.305;
        fruit(Math.cos(t) * 40, -20 + Math.sin(t) * 52, 8, i % 2 ? '#27489a' : '#d2a640');
      }
      break;
    default:
      line(9, '#7a5230', -44, 48, 12, -30);
      x.fillStyle = '#8d9396';
      x.save();
      x.translate(14, -34);
      x.rotate(0.62);
      x.fillRect(-26, -12, 52, 22);
      x.restore();
      line(8, '#94999d', 46, 50, -10, -14);
      el(-16, -22, 13, 13, '#94999d');
      el(-20, -28, 7, 7, a);
      box(20, 24, 34, 30, '#b9892f'); // hammer, spanner, tin
  }
  x.fillStyle = 'rgba(30,24,18,.5)';
  x.fillRect(cx < 200 ? 59 : -62, -64, 3, 128);
  x.restore();
}
function icon(x: CanvasRenderingContext2D, k: string, cx: number, cy: number, c: string, d: string) {
  x.save();
  x.translate(cx, cy);
  x.fillStyle = c;
  x.strokeStyle = c;
  x.lineWidth = 5;
  const el = (a: number, b: number, w: number, h: number, rot = 0) => {
    x.beginPath();
    x.ellipse(a, b, w, h, rot, 0, 6.3);
    x.fill();
  };
  switch (k) {
    case 'bakery':
      for (const i of [-1, 0, 1]) {
        x.fillStyle = '#d99a4a';
        el(i * 17, i * 3, 12, 34, 0.25);
        x.strokeStyle = '#8a5520';
        x.lineWidth = 2;
        x.stroke();
      }
      break;
    case 'tea':
    case 'hotel':
      el(0, 8, 24, 22);
      x.fillRect(-10, -20, 20, 10);
      el(0, -24, 5, 5);
      x.beginPath();
      x.moveTo(20, 6);
      x.lineTo(40, -14);
      x.stroke();
      x.beginPath();
      x.arc(-26, 6, 12, 1.2, 5);
      x.stroke();
      break;
    case 'mobile':
    case 'photo':
      x.fillRect(-19, -36, 38, 72);
      x.fillStyle = d;
      x.fillRect(-14, -28, 28, 48);
      break;
    case 'butcher':
      x.fillStyle = '#c23a30';
      el(0, 0, 32, 20, 0.5);
      x.fillStyle = '#f4e6d6';
      el(-22, -14, 9, 7);
      break;
    case 'pharmacy':
      x.fillRect(-10, -32, 20, 64);
      x.fillRect(-32, -10, 64, 20);
      break;
    case 'greens':
    case 'driedfruit':
      x.fillStyle = '#d63a28';
      el(-13, 8, 19, 19);
      x.fillStyle = '#e8a02c';
      el(15, 12, 16, 16);
      x.fillStyle = '#3f8a3a';
      el(-6, -18, 14, 6, -0.6);
      break;
    case 'moto':
    case 'tyres':
      x.lineWidth = 11;
      x.beginPath();
      x.arc(0, 0, 26, 0, 6.3);
      x.stroke();
      x.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(Math.cos(i) * 24, Math.sin(i) * 24);
        x.stroke();
      }
      break;
    case 'solar':
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.moveTo(Math.cos(i * 0.785) * 24, Math.sin(i * 0.785) * 24);
        x.lineTo(Math.cos(i * 0.785) * 38, Math.sin(i * 0.785) * 38);
        x.stroke();
      }
      el(0, 0, 18, 18);
      break;
    case 'tailor':
    case 'barber':
      x.lineWidth = 6;
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(s * 16, -34);
        x.lineTo(-s * 10, 16);
        x.stroke();
        x.beginPath();
        x.arc(-s * 16, 25, 9, 0, 6.3);
        x.stroke();
      }
      break;
    case 'carpet':
      x.fillRect(-28, -36, 56, 72);
      x.fillStyle = d;
      x.fillRect(-20, -28, 40, 56);
      x.fillStyle = c;
      el(0, 0, 12, 18);
      break;
    case 'shoes':
      el(0, 14, 34, 10);
      x.fillRect(-32, -18, 24, 32);
      break;
    case 'kebab':
      x.lineWidth = 3;
      for (const i of [-14, 0, 14]) {
        x.beginPath();
        x.moveTo(-36, i + 6);
        x.lineTo(36, i - 6);
        x.stroke();
        for (const q of [-18, 0, 18]) {
          x.fillStyle = '#a4442a';
          el(q, i - q / 6, 8, 6);
        }
      }
      break;
    default:
      x.lineWidth = 5;
      x.strokeRect(-24, -24, 48, 48);
      el(0, 0, 13, 13);
  }
  x.restore();
}
