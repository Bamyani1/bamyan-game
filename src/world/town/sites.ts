/** Named places, yards, ruins and walk-in shops: where they stand and what is solid. The shapes are in sites_build.ts. */
import { teaSolids } from './rooms/solids';
import { guestSeats, shopSeats, teaSeats } from './rooms/halls';
import type { House, Town } from './layout';
import { pick, rng } from './mb';
import { SIGNS } from './places/list';
import { buildGrounds, buildPlace, keepFronts, placeSites } from './places';
/** Frame of a site: origin at the left end of the front, x along it, z outward. */
export interface Frame {
  x: number;
  z: number;
  ax: number;
  az: number;
  w: number;
}
/** n name, t type, f frame, d depth behind the front, front kept free before it, a b c go to the builder. */
export interface Site {
  n: string;
  t: string;
  f: Frame;
  d: number;
  front: number;
  a?: number;
  b?: number;
  c?: number;
  y?: number;
  soft?: boolean;
}
/** Signs from this number on carry real names (see NAMES). */
export const NAME0 = 128;
/** x, z of the real building; g: 1 gate and yard wall in front; k and h change the building. */
export interface Name {
  fa: string;
  en: string;
  x?: number;
  z?: number;
  g?: number;
  k?: string;
  h?: number;
}
export const NAMES: Name[] = [
  { fa: 'شفاخانه بیست بستر مهدی', en: 'MAHDI HOSPITAL' },
  { fa: 'شفاخانه بامیان', en: 'BAMYAN HOSPITAL' },
  { fa: 'پوهنتون بامیان', en: 'BAMYAN UNIVERSITY' },
  { fa: 'لیسه نسوان مرکز بامیان', en: "GIRLS' HIGH SCHOOL" },
  { fa: 'مؤسسه تحصیلات عالی خصوصی بامیکا', en: 'BAMICA INSTITUTE' },
  { fa: 'لیسه نسوان سیدآباد', en: "SAYED ABAD GIRLS' SCHOOL" },
  { fa: 'مکتب آینده', en: 'AAYENDA SCHOOL' },
  { fa: 'شاروالی بامیان', en: 'MUNICIPALITY', x: -650, z: -573 + 40, k: 'modern' },
  { fa: 'ریاست معارف', en: 'EDUCATION OFFICE' },
  { fa: 'ریاست اطلاعات و فرهنگ', en: 'CULTURE OFFICE' },
  { fa: 'مستوفیت بامیان', en: 'TAX OFFICE' },
  { fa: 'مخابرات', en: 'COMMUNICATIONS' },
  { fa: 'عزیزی بانک', en: 'AZIZI BANK', x: 652, z: -297, k: 'modern', h: 6.4 },
  { fa: 'کابل بانک', en: 'KABUL BANK' },
  { fa: 'افغان یونایتد بانک', en: 'AFGHAN UNITED BANK' },
  { fa: 'هوتل نگین', en: 'NEGIN HOTEL' },
  { fa: 'هوتل زهاک', en: 'ZUHAK HOTEL', x: 893, z: -250, k: 'modern', h: 6.4 },
  { fa: 'هوتل نوربند قلعه', en: 'NOORBAND QALA HOTEL', x: 116, z: -332, h: 6.2 },
  { fa: 'هوتل بامیان', en: 'BAMYAN HOTEL' },
  { fa: 'هوتل راه ابریشم', en: 'SILK ROAD HOTEL' },
  { fa: 'هتل شاهی بامیان', en: 'ROYAL HOTEL' },
  { fa: 'مهمان‌خانه هایلند', en: 'HIGHLAND GUEST HOUSE' },
  { fa: 'مهمان‌خانه گرزندوی', en: 'GARZANDOI GUEST HOUSE' },
  { fa: 'مهمان‌خانه کوه بابا', en: 'KOH-E-BABA GUEST HOUSE' },
  { fa: 'مهمان‌خانه شهر', en: 'CITY GUEST HOUSE' },
  { fa: 'رستورانت صفا', en: 'SAFA RESTAURANT', x: 499, z: -231, h: 6.2 },
  { fa: 'نانوایی فرهاد', en: 'FARHAD BAKERY', x: -374, z: 223 },
  { fa: 'کتابخانه عامه', en: 'PUBLIC LIBRARY' },
  { fa: 'رادیو بامیان', en: 'RADIO BAMYAN' },
  { fa: 'اطفائیه', en: 'FIRE STATION' },
  { fa: 'کلینیک صحی', en: 'HEALTH CLINIC', x: -327, z: -154, k: 'modern' },
  // signs used by sites, not by real footprints
  { fa: 'میدان هوایی بامیان', en: 'BAMYAN AIRPORT' },
  { fa: 'تانک تیل', en: 'FUEL' },
  { fa: 'زیارت میر سید علی یخسوز', en: 'SHRINE' },
  { fa: 'پارک بامیان', en: 'PARK' },
  { fa: 'نانوایی تنوری', en: 'BAKERY' },
  { fa: 'خوراکه‌فروشی', en: 'GENERAL STORE' },
  { fa: 'حلبی‌سازی', en: 'TINSMITH' },
  { fa: 'چایخانه کاروان', en: 'TEA HOUSE' },
  { fa: 'بولانی گرم', en: 'BOLANI' },
  { fa: 'گدام و سرای تجارتی', en: 'TRADING YARD' },
  { fa: 'میدان فوتبال', en: 'FOOTBALL' },
  { fa: 'بازار سرپوشیده', en: 'COVERED MARKET' },
  ...SIGNS.map(([fa, en]) => ({ fa, en })),
];
export const nameId = (en: string) => NAME0 + NAMES.findIndex((n) => n.en === en);
/** Frame with its front centred on x, z and looking along yaw (0 = south). */
export const fr = (x: number, z: number, yaw: number, w: number): Frame => {
  const ax = Math.cos(yaw),
    az = -Math.sin(yaw);
  return { x: x - (ax * w) / 2, z: z - (az * w) / 2, ax, az, w };
};
export const at = (f: Frame, x: number, z: number): [number, number] => [f.x + f.ax * x - f.az * z, f.z + f.az * x + f.ax * z];
export const yawOf = (f: Frame) => Math.atan2(-f.az, f.ax);
const N = Math.PI,
  E = Math.PI / 2,
  W = -Math.PI / 2;
export const RUNWAY = { x0: -2040, z0: 1893, x1: -21, z1: 1162 };
/** All sites, before any house is placed. */
export function sites(T: Town): Site[] {
  const o: Site[] = [];
  const add = (n: string, t: string, f: Frame, d: number, front = 0, x: Partial<Site> = {}) => {
    o.push({ n, t, f, d, front, ...x });
  };
  const row = (x0: number, x1: number, D = 7.6) => T.frame(T.sAt(x0), T.sAt(x1), 1, D);
  // walk-in shops on the south side of the bazaar
  add('bakery', 'bakery', row(84, 92), 7, 2.4);
  add('grocer', 'grocer', row(150, 158), 7, 2.4);
  add('tinsmith', 'tinsmith', row(203, 209.5), 7, 2.4);
  add('bolani', 'bolani', row(231, 236.5), 5, 2.4);
  add('pass', 'none', row(239, 242.4), 12, 2.4);
  add('teahouse2', 'teahouse2', row(641, 654, 9.4), 8, 4);
  add('guest', 'guest', fr(262, -184, 0, 9), 6, 0.2);
  add('guest_yard', 'none', fr(262, -169.6, 0, 21), 14.2, 1);
  add('market', 'market', fr(523, -212.5, -0.06, 60), 13.4, 0.6);
  // trading yards
  const sheds = (x: number, z: number, yaw: number, n: number, s: number) => {
    const c = Math.cos(yaw),
      q = -Math.sin(yaw);
    for (let i = 0; i < n; i++) {
      const k = (i - (n - 1) / 2) * 6.8;
      add('shed', 'shed', fr(x + c * k, z + q * k, yaw, 6.8), 6.5, 1.6, { a: s + i * 0.137 });
    }
  };
  const box = (x: number, z: number, yaw: number, c: number) => add('container', 'container', fr(x, z, yaw, 6.06), 2.44, 0.3, { a: c }),
    pile = (t: string, x: number, z: number, yaw: number, w: number, d: number, s = 0.3) => add(t, t, fr(x, z, yaw, w), d, 0.3, { a: s });
  sheds(341, -151, N, 7, 0.11);
  sheds(316, -181, E, 4, 0.37);
  for (const [x, z, y, c] of [
    [377, -186, W, 0],
    [377, -179, W, 1],
    [377, -171.5, W, 2],
    [330, -193.5, 0.05, 3],
    [337.5, -193.2, 0.02, 4],
  ] as number[][])
    box(x, z, y, c);
  pile('sackpile', 343, -173.2, N, 5, 2.4);
  pile('timber', 353, -164.5, N, 6, 2.4, 0.2);
  pile('timber', 330.5, -166, N, 6, 2.2, 0.6);
  pile('sackpile', 361, -174, W, 4, 2, 0.7);
  pile('bricks2', 366, -160.5, N, 4, 2);
  sheds(388, -150, N, 5, 0.29);
  sheds(424, -181, W, 5, 0.83);
  pile('timber', 400, -172, 0, 6, 2.4, 0.9);
  pile('sackpile', 409, -165, N, 5, 2, 0.12);
  box(395, -186, 0.03, 2);
  box(403, -186.2, 0, 0);
  sheds(664, -197, N, 6, 0.53);
  for (const [x, z, y, c] of [
    [688, -222, W, 2],
    [688, -214.5, W, 5],
    [688, -207.5, W, 0],
  ] as number[][])
    box(x, z, y, c);
  pile('sackpile', 662, -206.8, N, 5, 2, 0.4);
  pile('timber', 675.5, -217, N, 6, 2.4, 0.8);
  pile('timber', 675, -227, N, 6, 2.2, 0.15);
  sheds(214, -148, N, 4, 0.71);
  box(205, -168, 0.1, 1);
  box(221, -170, 0, 4);
  pile('timber', 212, -160, N, 6, 2.2, 0.5);
  pile('sackpile', 222, -160.5, N, 4, 2, 0.9);
  pile('bricks2', 228.5, -163, N, 4, 2);
  sheds(925, -152, N, 5, 0.23);
  box(905, -172, 0.3, 3);
  box(925, -174, 0.1, 5);
  pile('timber', 938, -170, N, 6, 2.4, 0.33);
  pile('timber', 915, -163.5, N, 6, 2.2, 0.77);
  add('yard_load', 'none', fr(343, -174, 0, 8), 8);
  add('yard_drop', 'none', fr(662, -208, 0, 8), 7.6);
  add('stand', 'none', fr(636, -204.6, 0, 7.4), 7.4);
  add('view', 'none', fr(0, 120, 0, 8), 14);
  // sport, parks, squares, groves
  /* the mapped outline of the pitch, less 4 m at the south end where the shops of the bazaar stand; the boys play across its middle */ add(
    'football',
    'football',
    fr(49.3, -304.1, 0.335, 62.7),
    91.3,
  );
  add('park', 'park', fr(-289, 1452, 0, 34), 30, 0.5);
  add('round', 'round', fr(-280, 409, 0, 18), 18);
  add('shrine', 'shrine', fr(-569, -587, 0, 6.4), 6.4, 4);
  add('tomb', 'shrine', fr(-692, -639, E, 5), 5, 3, { a: 1 });
  for (const [x, z, yaw] of [
    [1608, -250.5, N],
    [-823, 266, 0],
    [-699, 192, 0],
    [1425, -400, 0],
  ] as number[][])
    add('fuel', 'fuel', fr(x, z, yaw, 13), 12, 5);
  // airport
  for (let i = 0, dx = RUNWAY.x1 - RUNWAY.x0, dz = RUNWAY.z1 - RUNWAY.z0, L = Math.hypot(dx, dz), n = Math.ceil(L / 60); i < n; i++) {
    const t = (i + 0.5) / n;
    add('runway', 'runway', fr(RUNWAY.x0 + dx * t - (dz / L) * 15, RUNWAY.z0 + dz * t + (dx / L) * 15, Math.atan2(-dz, dx), L / n + 0.02), 30, 0, {
      a: i,
      b: n,
    });
  }
  add('apron', 'apron', fr(-140.6, 1112.6, 0.337, 195), 0.1, 72);
  add('gate', 'gate2', fr(-47.3, 1058.6, N, 9), 1.2, 4, { a: nameId('BAMYAN AIRPORT') });
  o.push(...placeSites());
  // old farmsteads and ruins
  for (const [x, z, yaw, w, s] of [
    [-711, -166, 0.4, 26, 0.2],
    [1596, -1206, 0.4, 27, 0.6],
    [-1208, 500, -0.4, 26, 0.4],
  ])
    add('qala', 'qala', fr(x + (Math.sin(yaw) * w) / 2, z + (Math.cos(yaw) * w) / 2, yaw, w), w, 1.5, { a: s });
  for (const [x, z, yaw, w, s] of [
    [-388, -178, 0.4, 24, 0.3],
    [170, -395, -0.2, 24, 0.5],
    [-820, -520, 0.5, 28, 0.7],
    [980, -385, 0.1, 22, 0.9],
    [-540, -330, 1.2, 24, 0.15],
    [-60, -430, -0.5, 22, 0.42],
  ])
    add('ruin', 'ruin', fr(x, z, yaw, w), 9, 2, { a: s, soft: true });
  add('yurts', 'yurts', fr(-555, 312, 0, 22), 9, 2);
  return o;
}
/** Rows of seats beside the football pitch: x beyond the left (negative) or right edge, middle and length along it. */
export const STANDS = [
  { x: -4.4, z: -47, l: 34 },
  { x: 4.4, z: -47, l: 34 },
];
/** Colliders, floors, anchors and drawing order for every site. */
export function buildSites(T: Town) {
  const g = (f: Frame, x: number, z: number) => T.height(...at(f, x, z));
  const top = (f: Frame, z0: number, z1: number, hi = true) => {
    let y = hi ? -1e9 : 1e9;
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++) {
        const h = g(f, (f.w * a) / 4, z0 + ((z1 - z0) * b) / 4);
        y = hi ? Math.max(y, h) : Math.min(y, h);
      }
    return y;
  };
  let pumps = 0;
  const anchor = (n: string, f: Frame, x: number, z: number, turn: number, y?: number) => {
    const [px, pz] = at(f, x, z);
    T.anchor(n, px, pz, yawOf(f) + turn, y);
  };
  for (const s of T.sites) {
    const { f, d } = s,
      w = f.w,
      yaw = yawOf(f);
    if (s.t === 'none') {
      if (s.n === 'yard_load' || s.n === 'yard_drop') anchor(s.n, f, w / 2, -d / 2, 0);
      if (s.n === 'stand') anchor('minivan_stand', f, w / 2, -d / 2, W);
      continue;
    }
    const put = (y: number) => {
      s.y = y;
      T.add(s.t, f.x, f.z, yaw, s.a ?? 0.5, y, w, d, s.b ?? s.a);
    };
    const room = (y: number, h: number, holes: [number, number][], t = 0.4) => {
      T.fbox(f, 0, y - 2, -d, w, y, 0.05);
      T.fbox(f, 0, y, -d, w, y + h, -d + t);
      T.fbox(f, 0, y, -d, t, y + h, 0);
      T.fbox(f, w - t, y, -d, w, y + h, 0);
      T.fbox(f, 0, y + h - 0.1, -d, w, y + h + 0.3, 0.1);
      let x = 0;
      for (const [a, b] of [...holes, [w, w]]) {
        if (a - x > 0.05) T.fbox(f, x, y, -t, a, y + h, 0);
        x = b;
      }
      const [fx, fz] = at(f, w / 2, -d / 2);
      T.floor(fx, fz, f.ax, f.az, w / 2, d / 2 + 0.05, y);
    };
    const walk = (y: number, z: number) => {
        T.fbox(f, 0, y - 2, 0, w, y, z);
        const [fx, fz] = at(f, w / 2, z / 2);
        T.floor(fx, fz, f.ax, f.az, w / 2, z / 2, y);
      },
      lamp = (x: number, y: number, z: number) => {
        const [a, b] = at(f, x, z);
        T.out.lamps.push(a, y, b);
        if (z < -2) {
          T.out.soft.push(T.out.rooms.length);
          T.out.rooms.push(a, y, b);
        }
      };
    switch (s.t) {
      case 'pl_civ':
      case 'pl_culture':
        buildPlace(T, s);
        break;
      case 'bakery':
      case 'grocer':
      case 'tinsmith': {
        const y = top(f, 2, -d * 0.6) + 0.12;
        put(y);
        shopSeats(T, f, s.t, w, d, y);
        room(y, 3.2, [[0.5, w - 0.5]]);
        walk(y, 2.05);
        {
          const [a, b] = at(f, w / 2, 2.5);
          for (const [z, h] of stepsOf(y - T.height(a, b))) T.fbox(f, w * 0.25, y - 2, z, w * 0.75, y + h, z + 0.36);
        }
        lamp(w / 2 - 1, y + 2.4, -2.4);
        lamp(w / 2 + 1, y + 2.4, -4.2);
        lamp(w / 2, y + 2.4, 1);
        if (s.t === 'bakery') {
          anchor('bakery_oven', f, w / 2, -2.6, N, y);
          T.fbox(f, 0.4, y, -d + 0.4, 1.5, y + 0.95, -3);
          T.fbox(f, w - 1.4, y, -d + 0.4, w - 0.4, y + 0.9, -4);
          T.fbox(f, 1.9, y, -d + 0.4, w - 1.2, y + 1, -d + 1);
        } else if (s.t === 'grocer') {
          T.fbox(f, w / 2 - 1.55, y, -3.8, w / 2 + 0.65, y + 0.96, -3.18);
          T.fbox(f, w / 2 + 0.8, y, -3.75, w / 2 + 1.65, y + 0.6, -3.4);
          T.fbox(f, w / 2 - 1.5, y, -3.18, w / 2 - 0.5, y + 0.36, -2.75);
          anchor('grocer_counter', f, w / 2, -1.2, N, y);
          T.fbox(f, 0.4, y, -d + 0.4, w - 0.4, y + 2.2, -d + 0.95);
          T.fbox(f, 0.4, y, -d + 0.9, 0.95, y + 2.2, -1);
          T.fbox(f, w - 0.95, y, -d + 0.9, w - 0.4, y + 2.2, -1);
        } else {
          anchor('tinsmith_seat', f, w / 2, -2.2, 0, y + 0.22);
          T.fbox(f, 0.4, y, -d + 0.4, 1.2, y + 0.9, -1.6);
          T.fbox(f, w - 1.1, y, -d + 0.4, w - 0.4, y + 1.6, -2.6);
        }
        break;
      }
      case 'bolani': {
        const y = top(f, 2, -d) + 0.1;
        put(y);
        T.fbox(f, 0, y - 2, -d, w, y, 1.6);
        T.fbox(f, 0, y, -d, w, y + 2.9, -d + 0.3);
        const [fx, fz] = at(f, w / 2, (1.6 - d) / 2);
        T.floor(fx, fz, f.ax, f.az, w / 2, (d + 1.6) / 2, y);
        for (const x of [0.12, w - 0.12]) T.fbox(f, x - 0.08, y, 1.3, x + 0.08, y + 2.7, 1.46);
        anchor('bolani_stall', f, w / 2, -0.2, N, y);
        lamp(w / 2, y + 2.3, -0.4);
        break;
      }
      case 'teahouse2': {
        const y = top(f, 3, -d * 0.7) + 0.12;
        put(y);
        room(y, 3.3, [
          [0.8, 4.6],
          [w / 2 - 1.2, w / 2 + 1.2],
          [w - 4.6, w - 0.8],
        ]);
        T.fbox(f, 0.8, y, -0.4, 4.6, y + 0.6, 0);
        T.fbox(f, w - 4.6, y, -0.4, w - 0.8, y + 0.6, 0);
        walk(y, 3);
        T.fbox(f, w / 2 - 1.4, y - 1.2, 3, w / 2 + 1.4, y - 0.18, 3.5);
        T.fbox(f, 0.4, y, -d + 0.4, w - 0.4, y + 0.42, -d + 3.2);
        {
          const [a, b] = at(f, w / 2, -d + 1.8);
          T.floor(a, b, f.ax, f.az, w / 2 - 0.4, 1.4, y + 0.42);
        }
        T.fbox(f, w - 2.4, y, -3.4, w - 0.4, y + 0.95, -2);
        for (const [x0, z0, x1, z1, h] of teaSolids(w, 3.2)) T.fbox(f, x0, y, z0, x1, y + h, z1);
        teaSeats(T, f, 'teahouse2', w, d, y, 3.1, { deep: 2.8, high: 0.42, hz: [-2, -3.4], pipe: 3.2 });
        anchor('teahouse2_seat', f, 4.2, -d + 1.5, 0, y + 0.42);
        for (const x of [3, w - 3]) lamp(x, y + 2.5, -3);
        lamp(w / 2, y + 2.4, 1.6);
        break;
      }
      case 'guest': {
        const y = top(f, 1, -d) + 0.18;
        put(y);
        room(y, 2.9, [[4, 5.2]]);
        T.fbox(f, 3.7, y - 1, 0, 5.5, y - 0.02, 0.9);
        T.fbox(f, 0.45, y - 0.1, -d + 0.45, w - 0.45, y + 0.14, -d + 1.3);
        T.fbox(f, 0.45, y - 0.1, -d + 1.3, 1.25, y + 0.14, -1.2);
        /* mattresses */ T.fbox(f, 5.98, y, -2.82, 6.42, y + 1, -2.38);
        T.fbox(f, w - 1.3, y, -3.6, w - 0.4, y + 0.9, -2.3);
        guestSeats(T, f, w, d, y);
        anchor('house_guest_seat', f, 2.4, -d + 1, 0, y + 0.14);
        lamp(w / 2, y + 2.3, -3);
        lamp(6.8, y + 2.2, 1);
        const x0 = 252,
          x1 = 272,
          z0 = -184.2,
          z1 = -170;
        for (const [a, b, c, e] of [
          [x0, z0, 257.7, z0],
          [266.3, z0, x1, z0],
          [x0, z0, x0, z1],
          [x0, z1, x1, z1],
          [x1, z0, x1, -180.4],
          [x1, -177.4, x1, z1],
        ])
          T.wall(a, b, c, e, 2.1, 0.46, 0, 0.41);
        T.cellAt(x1, -179).gates.push({ x: x1, z: -180.4, ax: 0, az: 1, w: 3, h: 2.3, s: -0.35, y: T.height(x1, -179) });
        for (const [t, x, z, r] of [
          ['well', 269, -174, 0.3],
          ['laundry', 257, -173.4, 0],
          ['tandoor', 254.6, -180, 0],
          ['woodpile', 254, -176, 1.57],
          ['takht', 266.6, -181.4, 0],
          ['hay', 262, -172.4, 0],
        ] as [string, number, number, number][])
          T.add(t, x, z, r, 0.4);
        break;
      }
      case 'shed': {
        const y = top(f, 0.5, -d, true) + 0.05;
        put(y);
        T.fbox(f, 0, y - 2.5, -d, w, y, 0.3);
        T.fbox(f, 0, y, -d, w, y + 3, -d + 0.35);
        for (const x of [0, w]) T.fbox(f, x - 0.12, y, -0.25, x + 0.12, y + 3, 0);
        const [fx, fz] = at(f, w / 2, (0.3 - d) / 2);
        T.floor(fx, fz, f.ax, f.az, w / 2, d / 2 + 0.15, y);
        if ((s.a! * 7) % 1 < 0.55) T.fbox(f, 0.8, y, -d + 0.4, w - 0.8, y + 1.3, -d + 2.6);
        break;
      }
      case 'container': {
        const y = top(f, 0, -d) + 0.08;
        put(y);
        T.fbox(f, 0, y - 1, -d, w, y + 2.6, 0);
        break;
      }
      case 'sackpile':
      case 'timber':
      case 'bricks2': {
        const y = top(f, 0, -d, false);
        put(y);
        T.fbox(f, 0, y - 0.5, -d, w, y + 1.5, 0);
        break;
      }
      case 'football': {
        put(g(f, w / 2, -d / 2));
        anchor('football_centre', f, w / 2, -d / 2, W);
        const post = (x: number, z: number) => {
          const [a, b] = at(f, x, z);
          T.box(a, T.height(a, b) + 1.2, b, 0.07, 1.3, 0.07);
        };
        for (const x of [w / 2 - 27, w / 2 + 27]) for (const z of [-3.66, 3.66]) post(x, -d / 2 + z);
        for (const z of [-1.5, 1.5 - d]) for (const x of [-3.66, 3.66]) post(w / 2 + x, z);
        // steps to sit on along both sides, and a low wall round it all with openings
        for (const s of STANDS)
          for (let i = 0; i < 3; i++) {
            const l = s.x < 0,
              y = g(f, l ? 0 : w, s.z);
            T.fbox(f, l ? s.x : w + s.x - 1.8 + i * 0.6, y - 0.5, s.z - s.l / 2, l ? s.x + 1.8 - i * 0.6 : w + s.x, y + 0.42 * (i + 1), s.z + s.l / 2);
          }
        const e = 5.6,
          C: [number, number][] = [
            [-e, 0],
            [w + e, 0],
            [w + e, -d - e],
            [-e, -d - e],
          ];
        for (let k = 1; k < 4; k++) {
          const [p, q] = [C[k], C[(k + 1) % 4]],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]),
            n = Math.round(l / 5.5);
          for (let i = 0; i < n; i++) {
            if (i === n >> 1 || (k !== 2 && i === 1)) continue;
            const P = (t: number) => at(f, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t),
              a = P(i / n),
              b = P((i + 1) / n);
            if (
              [0, 0.5, 1].some((t) => {
                const x = a[0] + (b[0] - a[0]) * t,
                  z = a[1] + (b[1] - a[1]) * t;
                return T.edge(x, z).d < 1.2 || T.river(x, z) < 3 || T.houseAt(x, z) >= 0;
              })
            )
              continue;
            T.wall(a[0], a[1], b[0], b[1], 1.5, 0.4, 0, 0.27);
          }
        }
        break;
      }
      case 'market': {
        put(top(f, -d, 0, false));
        const n = Math.floor((w - 2) / 6.2);
        for (let i = 0; i <= n; i++)
          for (const z of [-5.5, -d + 5.5]) {
            const x = 1 + (i * (w - 2)) / n,
              y = g(f, x, z);
            T.fbox(f, x - 0.09, y - 0.3, z - 0.09, x + 0.09, y + 3.6, z + 0.09);
          }
        for (let i = 1; i < n; i += 2) {
          const x = 1 + (i * (w - 2)) / n,
            [a, b] = at(f, x, -d / 2);
          T.out.lamps.push(a, g(f, x, -d / 2) + 3.1, b);
        }
        break;
      }
      case 'fuel': {
        const y = top(f, 3, -9) + 0.1;
        put(y);
        anchor('pump_' + pumps++, f, w / 2, -3, 0, y);
        /* where vehicles fill up */ {
          /* the slope cars come up */ const q = T.apron(f, w, y),
            { l, p } = q,
            h: number[] = [],
            on = (a: number, b: number) => at(f, q.x + q.ex * a + q.nx * b, q.z + q.ez * a + q.nz * b);
          for (const x of [0, q.w])
            for (const [z, v] of [
              [-0.1, y],
              [l, y - p * l],
              [l, y - p * l - 2],
              [-0.1, y - 2],
            ]) {
              const [a, b] = on(x, z);
              h.push(a, v, b);
            }
          h.push(0);
          T.out.hulls.push(h);
          const ax = f.ax * q.ex - f.az * q.ez,
            az = f.az * q.ex + f.ax * q.ez;
          for (let z = 0.25; z < l; z += 0.5) {
            const [a, b] = on(q.w / 2, z);
            T.floor(a, b, ax, az, q.w / 2, 0.25, y - p * z);
          }
        }
        T.fbox(f, 0, y - 2, -9, w, y, 3);
        {
          const [a, b] = at(f, w / 2, -3);
          T.floor(a, b, f.ax, f.az, w / 2, 6, y);
        }
        for (const x of [3.2, w - 3.2]) {
          T.fbox(f, x - 0.2, y, -1, x + 0.2, y + 4.4, -0.6);
          T.fbox(f, x - 0.45, y, 0, x + 0.45, y + 1.6, 0.6);
        }
        T.fbox(f, 2, y, -d, w - 2, y + 3, -8);
        T.out.street.push(...((p) => [p[0], y + 4, p[1]])(at(f, w / 2, 0)));
        break;
      }
      case 'shrine': {
        const y = top(f, 1, -d) + 0.15;
        put(y);
        T.fbox(f, 0, y - 2, -d, w, y + 3.2, 0);
        break;
      }
      case 'terminal': {
        const y = top(f, 2, -d) + 0.15;
        put(y);
        T.fbox(f, 0, y - 2.5, -d, w, y + 4, 0);
        break;
      }
      case 'gate2': {
        const y = g(f, w / 2, 0);
        put(y);
        for (const x of [0, w]) T.fbox(f, x - 0.6, y - 1, -1, x + 0.6, y + 4, 0);
        break;
      }
      case 'qala': {
        const y = top(f, 0, -d) - 0.6;
        s.y = y;
        put(y);
        const h = 5.2,
          q = [
            [0, 0, w * 0.4, 0],
            [w * 0.55, 0, w, 0],
            [w, 0, w, -d],
            [w, -d, 0, -d],
            [0, -d, 0, 0],
          ];
        for (const [a, b, c, e] of q) T.fbox(f, Math.min(a, c) - 0.45, y - 4, Math.min(b, e) - 0.45, Math.max(a, c) + 0.45, y + h * 0.8, Math.max(b, e) + 0.45);
        for (const [a, b] of [
          [0, 0],
          [w, 0],
          [w, -d],
          [0, -d],
        ])
          T.fbox(f, a - 1.6, y - 4, b - 1.6, a + 1.6, y + 6, b + 1.6);
        break;
      }
      case 'ruin': {
        const y = g(f, w / 2, 0);
        put(y);
        for (let i = 0; i < 6; i++) {
          const a = (w * i) / 6,
            yy = g(f, a + w / 12, 0);
          T.fbox(f, a, yy - 1, -0.9, a + w / 6, yy + 1.8, 0);
        }
        break;
      }
      case 'yurts': {
        put(g(f, w / 2, -4));
        for (const x of [3.5, 11, 18.5]) {
          const [a, b] = at(f, x, -4.5),
            y = T.height(a, b);
          T.box(a, y + 1.2, b, 2.2, 1.4, 2.2);
        }
        for (const x of [24.85, 27.15]) {
          const [a, b] = at(f, x, -21);
          T.box(a, T.height(a, b) + 2.5, b, 0.06, 2.8, 0.06);
        }
        break;
      }
      case 'park':
      case 'round':
        put(g(f, w / 2, -d / 2));
        break;
    }
  }
  for (const H of T.houses) if (H.gate) yard(T, H);
  buildGrounds(T);
  keepFronts(T);
  T.anchor('viewpoint_town', 0, 116, 3);
  dress(T);
}
/** Loose things where people leave them: in front of sheds, against back walls, by gates and along yard walls. */
function dress(T: Town) {
  const r = rng(0.317);
  const free = (x: number, z: number, p: number, e = 0.7) =>
    !T.solidAt(x, z, p) &&
    T.edge(x, z).d > e &&
    T.river(x, z) > 3 &&
    T.field(x, z) < 0.5 &&
    !T.out.anchors.some((a) => Math.hypot(a[1] - x, a[2] - z) < (a[0].startsWith('yard') || a[0] === 'minivan_stand' ? 5 : 2.6));
  let n = 0;
  const put = (t: string, x: number, z: number, yaw: number, p = 0.5, e = 0.7) => {
    if (!free(x, z, p, e)) return false;
    T.add(t, x, z, yaw, r());
    n++;
    return true;
  };
  // trading yards: goods in front of each shed, work tools by the stacks, the middle left open for trucks
  for (const s of T.sites) {
    const f = s.f,
      w = f.w,
      yw = yawOf(f),
      side = (t: string, X: number, Z: number, p = 0.5) => {
        const [x, z] = at(f, X, Z);
        return put(t, x, z, yw + (r() - 0.5) * 0.5, p);
      };
    if (s.t === 'shed') {
      const k = pick(r, [
        ['sacks', 'cart', 'straw'],
        ['crates', 'crates', 'litter'],
        ['jerry', 'barrels', 'oil'],
        ['tyres', 'oil', 'motorbike'],
        ['sacks', 'straw', 'zarang'],
        ['planks', 'bricks', 'litter'],
        ['potheap', 'cartold', 'straw'],
        ['shade', 'crates', 'litter'],
      ]);
      side(k[0], w * (0.2 + r() * 0.2), 1 + r() * 0.4);
      side(k[1], w * (0.65 + r() * 0.2), 1.2 + r() * 0.8, 0.9);
      side(k[2], w * r(), 2 + r() * 1.8, 0.3);
      if (r() < 0.3) side('straw', w * r(), 2 + r() * 3, 0.3);
      if (r() < 0.35) side('shade', w / 2, 5.2 + r() * 1.5, 1.7);
    }
    if (s.t === 'container') {
      side(pick(r, ['jerry', 'tyres', 'barrel']), -0.7, -0.9);
      side(pick(r, ['crates', 'planks', 'barrels']), w * (0.3 + r() * 0.4), 0.75);
      if (r() < 0.6) side('litter', w * r(), -s.d - 0.8, 0.3);
      if (r() < 0.5) side('oil', w * r(), 2, 0.3);
    }
    if (s.t === 'timber' || s.t === 'bricks2') {
      side('sticks', -1.2, -s.d / 2, 0.6);
      side('planks', w + 0.9, -s.d / 2, 0.6);
      side('cartold', w / 2, 1.9, 1);
    }
    if (s.t === 'sackpile') {
      side('cart', w / 2, 1.8, 1);
      side('straw', w * 0.2, 0.7, 0.3);
      side('straw', w + 0.6, -1, 0.3);
    }
    if (s.t === 'fuel') {
      side('jerry', w * 0.3, 1.4);
      side('oil', w * 0.6, 2.4, 0.3);
    }
  }
  for (const [x0, z0, x1, z1, q] of [
    [318, -197, 422, -152, 22],
    [630, -228, 694, -200, 9],
    [202, -176, 246, -152, 7],
    [898, -182, 950, -156, 7],
  ])
    for (let i = 0; i < q; i++) {
      const x = x0 + r() * (x1 - x0),
        z = z0 + r() * (z1 - z0);
      if (!put(pick(r, ['zarang', 'cart', 'shade', 'motorbike', 'cartold', 'sandpile', 'rubble']), x, z, r() * 6.28, 1.4, 2)) continue;
      put(pick(r, ['litter', 'straw', 'oil', 'sacks']), x + 1.7 * Math.cos(r() * 6), z + 1.7 * Math.sin(r() * 6), r() * 6, 0.4, 2);
    }
  // shops: rubbish, fuel and old tyres behind, spare stock beside the door
  for (const u of T.shops) {
    const yw = Math.atan2(-u.az, u.ax);
    if (r() < 0.42) {
      const [x, z] = at(u, u.w * (0.25 + r() * 0.5), -u.d - 0.6 - r() * 0.25);
      put(pick(r, ['litter', 'litter', 'litter', 'jerry', 'crates', 'barrel', 'sticks', 'tyres', 'planks', 'rubble', 'woodpile']), x, z, yw + Math.PI, 0.5);
    }
    if (r() < 0.13) {
      const [x, z] = at(u, u.w * r(), 2.75 + r() * 0.3);
      put(pick(r, ['litter', 'jerry', 'straw', 'litter', 'sacks']), x, z, yw, 0.25, 0.5);
    }
  }
  // families: fuel, water cans and straw along the walls of the yard
  for (const { R, ax, az, s } of T.yards) {
    const q = rng((s * 0.77 + 0.13) % 1),
      m = 1 + ((q() * 3) | 0);
    for (let k = 0; k < m; k++) {
      const long = q() < 0.5,
        a = (q() - 0.5) * 1.5,
        b = q() < 0.5 ? -1 : 1,
        u = long ? a * R.hw : b * (R.hw - 0.95),
        v = long ? b * (R.hd - 0.95) : a * R.hd;
      put(
        pick(q, ['jerry', 'sticks', 'straw', 'litter', 'sticks', 'planks', 'sacks', 'jerry']),
        R.x + u * ax - v * az,
        R.z + u * az + v * ax,
        Math.atan2(-az, ax) + (long ? (b > 0 ? Math.PI : 0) : b > 0 ? -Math.PI / 2 : Math.PI / 2),
        0.35,
      );
    }
  }
  // lanes: against house walls that face one
  for (const H of T.houses) {
    const q = rng((H.s * 0.53 + 0.31) % 1);
    if (q() > 0.2) continue;
    const l = H.p.length / 2,
      i = (q() * l) | 0,
      k = (i + 1) % l,
      dx = H.p[k * 2] - H.p[i * 2],
      dz = H.p[k * 2 + 1] - H.p[i * 2 + 1],
      L = Math.hypot(dx, dz);
    if (L < 2.6) continue;
    const t = 0.25 + q() * 0.5;
    for (const s of [1, -1]) {
      const x = H.p[i * 2] + dx * t - (dz / L) * 0.75 * s,
        z = H.p[i * 2 + 1] + dz * t + (dx / L) * 0.75 * s;
      if (
        T.houseAt(x, z) < 0 &&
        put(pick(q, ['litter', 'sticks', 'straw', 'jerry', 'woodpile', 'rubble', 'planks']), x, z, Math.atan2((-dz / L) * s, (dx / L) * s), 0.35)
      )
        break;
    }
  }
  // things near a road are solid, so parked cars keep out of them
  const SOLID: Record<string, [number, number, number]> = {
    cart: [1, 0.95, 0.65],
    stall: [1, 0.95, 0.65],
    cartold: [0.65, 0.8, 1],
    barrel: [0.32, 0.9, 0.32],
    barrels: [0.95, 0.9, 0.4],
    crates: [0.6, 0.6, 0.3],
    sacks: [0.8, 0.8, 0.45],
    zarang: [0.65, 1.7, 1.35],
    motorbike: [0.35, 1, 0.95],
    bicycle: [0.2, 1, 0.85],
    cylinders: [0.55, 1.2, 0.4],
    woodpile: [0.95, 0.7, 0.5],
    bricks: [0.95, 0.75, 0.35],
    tyres: [0.5, 0.8, 0.4],
    shade: [1.5, 1, 1.15],
    potheap: [1.1, 0.5, 0.8],
    hay: [1.3, 1.6, 1.1],
    rubble: [1, 0.4, 0.8],
    sandpile: [1.2, 0.6, 1],
    well: [0.8, 1, 0.8],
  };
  let solid = 0;
  for (const c of T.out.cells.values())
    for (const o of c.misc) {
      const s = SOLID[o.t];
      if (!s || T.edge(o.x, o.z).d > 7 || T.out.anchors.some((a) => Math.hypot(a[1] - o.x, a[2] - o.z) < 3)) continue;
      T.box(o.x, o.y + s[1] / 2, o.z, s[0], s[1] / 2, s[2], o.yaw);
      solid++;
    }
  T.out.stats.solid = solid;
  T.out.stats.dress = n;
}
/** Give real buildings their name, use and height. */
export function nameHouses(T: Town) {
  NAMES.forEach((n, i) => {
    if (n.x === undefined) return;
    let b: House | null = null,
      bd = 1e9;
    for (const H of T.houses) {
      if (H.sign || H.k === 'home') continue;
      const e = Math.sqrt(T.area(H)) / 2,
        d = Math.hypot(H.cx - n.x, H.cz - n.z!) - Math.min(16, e * 1.6) + (e < 3.5 ? 14 : 0);
      if (d < bd) {
        bd = d;
        b = H;
      }
    }
    if (!b || bd > 45) return;
    b.sign = NAME0 + i;
    if (n.k) b.k = n.k;
    if (n.h) b.h = n.h;
    b.gate = !!n.g;
    if (b.k !== 'shop') openFront(T, b);
  });
}
/** Turns the front of a named building to the long side with the clearest view, and keeps yard walls out of it. */
function openFront(T: Town, H: House) {
  const p = H.p,
    n = p.length / 2,
    E = p.flatMap((_, q) => {
      if (q % 2) return [];
      const i = q / 2,
        k = (i + 1) % n,
        dx = p[k * 2] - p[q],
        dz = p[k * 2 + 1] - p[q + 1],
        l = Math.hypot(dx, dz) || 1,
        nx = -dz / l,
        nz = dx / l;
      let c = 0;
      for (let d = 1; d <= 18; d++) {
        if ([0.2, 0.5, 0.8].some((t) => T.solidAt(p[q] + dx * t + nx * (d + 0.3), p[q + 1] + dz * t + nz * (d + 0.3), 0.1))) break;
        c = d;
      }
      return [{ i, l, nx, nz, c, x: p[q] + dx / 2, z: p[q + 1] + dz / 2, ax: dx / l, az: dz / l }];
    });
  const L = Math.max(...E.map((e) => e.l)),
    v = (e: (typeof E)[0]) => Math.min(e.c, 14) + (e.i === H.fe ? 4 : 0) + (e.l / L) * 4 - Math.min(6, T.edge(e.x + e.nx * 2, e.z + e.nz * 2).d * 0.1);
  const g = E.filter((e) => e.l > Math.min(6, L * 0.6)).sort((a, b) => v(b) - v(a))[0];
  if (!g) return;
  H.fe = g.i;
  H.fx = g.nx;
  H.fz = g.nz;
  H.blind &= ~(1 << g.i);
  H.high = g.c < 14 && H.h > 5;
  const d = Math.min(12, g.c) / 2;
  if (d > 1) T.fronts.push({ x: g.x + g.nx * (d + 0.2), z: g.z + g.nz * (d + 0.2), ax: g.ax, az: g.az, hw: g.l / 2, hd: d });
}
/** School and hospital yards: stone piers, tall green gate, name board. */
function yard(T: Town, H: House) {
  const p = H.p,
    k = (H.fe + 1) % (p.length / 2),
    ax = H.fz,
    az = -H.fx,
    mx = (p[H.fe * 2] + p[k * 2]) / 2,
    mz = (p[H.fe * 2 + 1] + p[k * 2 + 1]) / 2,
    l = Math.hypot(p[k * 2] - p[H.fe * 2], p[k * 2 + 1] - p[H.fe * 2 + 1]);
  for (const D of [16, 13, 10, 7.5])
    for (const w of [Math.min(34, l + 8), Math.min(24, l), 14, 9]) {
      const f: Frame = { x: mx + H.fx * D - (ax * w) / 2, z: mz + H.fz * D - (az * w) / 2, ax, az, w };
      let ok = true;
      for (let a = 0; a <= 8 && ok; a++)
        for (const b of [0, -D * 0.33, -D * 0.66]) {
          const [x, z] = at(f, (w * a) / 8, b);
          if (T.edge(x, z).d < 1 || T.solidAt(x, z, 0.5)) {
            ok = false;
            break;
          }
        }
      if (!ok) continue;
      const c = w / 2,
        seg = (a: number, b: number, e: number, g: number) => {
          const [x0, z0] = at(f, a, b),
            [x1, z1] = at(f, e, g);
          T.wall(x0, z0, x1, z1, 1.9, 0.4, 3, 0.4);
        };
      seg(0, 0, c - 2.4, 0);
      seg(c + 2.4, 0, w, 0);
      if (w > 12) {
        seg(0, 0, 0, -D + 1);
        seg(w, 0, w, -D + 1);
      }
      const g = fr(...at(f, c, 0), Math.atan2(-az, ax), 4.6),
        y = T.height(...at(g, 2.3, 0));
      T.add('gatesign', g.x, g.z, Math.atan2(-az, ax), 0.5, y, 4.6, H.sign, D);
      for (const x of [0.35, 4.25]) T.fbox(g, x - 0.4, y - 1, -0.4, x + 0.4, y + 3.2, 0.4);
      return;
    }
  H.gate = false;
}
/** Steps up to a walkway that stands `gap` metres over the street: distance out from the front and height, highest first. */
export function stepsOf(gap: number) {
  const n = Math.min(4, Math.max(0, Math.ceil(gap / 0.2) - 1)),
    o: [number, number][] = [];
  for (let i = 0; i < n; i++) o.push([2.05 + i * 0.34, (-gap * (i + 1)) / (n + 1)]);
  return o;
}
