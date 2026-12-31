import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import { RAPIER, SOLID } from '../../core/physics';
import type { Npc, NpcModel, Vehicle } from '../../core/types';
import { onRoad, phone, raise, vec } from '../kit';
import type { Mission, Run, Said } from '../run';
import { K, N, Z, carWatch, face, rings, two, turn } from '../story';
import { Line } from './line';
import { overhear } from './listen';
const G = 'The Guest',
  GM: Pair = [G, 'مهمان'];
/** Where he asks: metres east along the bazaar, on the south side. Every shop has its own answer. */
const SHOPS: { x: number; model: NpcModel; look: number; name: string; lines: [0 | 1, string, string][] }[] = [
  {
    x: 25,
    model: 'man_a',
    look: 3,
    name: 'Photographer',
    lines: [
      [0, 'Can you make ten copies of this picture? Bigger, please.', 'از این عکس ده کاپی جور کرده می‌توانی؟ کلان‌تر، لطفاً.'],
      [1, 'Who is the girl?', 'این دختر کیست؟'],
      [0, 'That is what I want to know. I will pay for her name.', 'همین را می‌خواهم بدانم. برای نامش پیسه می‌دهم.'],
      [1, 'I can sell you copies, but no names.', 'کاپی برت می‌فروشم، مگر نام نی.'],
    ],
  },
  {
    x: 50,
    model: 'elder_man',
    look: 1,
    name: 'Carpet seller',
    lines: [
      [
        0,
        'I am looking for this girl. She must be about sixty now. Do you know her family?',
        'این دختر را می‌پالم. حالا باید شصت‌ساله باشد. فامیلش را می‌شناسی؟',
      ],
      [1, 'No. But I have beautiful carpets. Look at this one!', 'نی. مگر قالین‌های مقبول دارم. این را سیل کن!'],
      [0, 'Has anybody tried to sell you something very old?', 'کسی یک چیز بسیار کهنه برای فروش نیاورده؟'],
      [1, 'Everything here is old. My mother-in-law too!', 'اینجا همه چیز کهنه است. خشویم هم!'],
    ],
  },
  {
    x: 76,
    model: 'man_c',
    look: 1,
    name: 'Baker',
    lines: [
      [
        0,
        'If you hear her name, tell me first. Not the police, and not the woman from the museum.',
        'اگر نامش را شنیدی، اول به مه بگو. نی به پولیس، نی به آن زن موزیم.',
      ],
      [1, 'And how much do you pay for the name?', 'برای نامش چند می‌دهی؟'],
      [0, 'More than you earn in a year.', 'زیادتر از عاید یک سالت.'],
      [1, "Thank you, but I'd rather sell bread.", 'تشکر، مه نان فروختن را خوش دارم.'],
    ],
  },
];
const LINES = SHOPS.reduce((n, s) => n + s.lines.length, 0);
const CAR_AT = { x: 93, side: -6.6 },
  BIKE_X = 63;
/** His walk between the round tents while he is on the phone. The last number: how long he stands there. */
const ROUND: [number, number, number][] = [
  [-568.5, 313, 2.6],
  [-558.75, 313, 0],
  [-558.75, 302, 1.6],
  [-551.25, 302, 0],
  [-551.25, 313, 2.2],
  [-541, 312.5, 2.6],
  [-541, 302.2, 1.2],
  [-555, 301.6, 0],
  [-568.5, 302.5, 1.8],
];
const CALL: [string, string][] = [
  ['No, nobody will tell me her name. They only want to sell me carpets.', 'نی، نامش را هیچ‌کس برم نمی‌گوید. فقط می‌خواهند قالین بفروشند.'],
  ['I have offered them a lot of money. It does not help.', 'پیسه بسیار گفتم. فایده نکرد.'],
  ['The picture is real. She is holding the piece in her hands.', 'عکس راستی است. همان توته در بغلش است.'],
  ['If she has come back, she lives near the cliff.', 'اگر پس آمده باشد، نزدیک کوه زندگی می‌کند.'],
  ['Yes, I know. The buyer wants both pieces or nothing.', 'بلی، می‌فهمم. خریدار یا هر دو توته را می‌خواهد، یا هیچ.'],
  ['I will find it before the snow comes. After that the roads are closed.', 'پیش از برف پیدایش می‌کنم. بعد از آن راه‌ها بند می‌شود.'],
];
type Body = Vehicle & { place(x: number, z: number, yaw: number): void; dust: number };
const bike = (m: Run) => m.cars.get('bike')!,
  man = (m: Run) => m.people.get('guest')!;
const walkway = (m: Run, x: number, side = 5.6) => {
  const g = m.g,
    r = onRoad(g, x, -210, 6, 60),
    z = r.z + side;
  return { x, z, y: g.world.floorAt(x, z), yaw: Math.PI / 2 };
};
/** The first stretch of roadside near `x0` where a car fits between the stalls, poles and parked cars, and gets out again: `out` metres free to the west. */
function gap(m: Run, x0: number, side: number, out: number) {
  const g = m.g,
    D = new THREE.Vector3(1, 0, 0),
    L = 6.2 + out;
  for (let i = 0; i < 40; i++)
    for (const s of [side, side * 0.88, side * 0.76, side * 1.12]) {
      const x = x0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 1.5,
        p = walkway(m, x, s);
      let free = true;
      for (let d = -2.6 - out; d <= 2.6 && free; d += 2.6) free = !g.vehicles.parkedAt(p.x + d, p.z, 1.3);
      if (
        !free ||
        [-1.05, -0.5, 0, 0.5, 1.05].some((d) =>
          [0.35, 1.3].some(
            (h) =>
              g.physics.raycast(new THREE.Vector3(p.x + 3.1 - L, p.y + h, p.z + d), D, L, SOLID) ||
              g.physics.raycast(new THREE.Vector3(p.x + 3.1, p.y + h, p.z + d), D.clone().negate(), L, SOLID),
          ),
        )
      )
        continue;
      /* and nothing that has no collider yet, because the player comes from the other end of the valley */ if (
        g.physics.planned(
          { x: p.x + 3.1 - L / 2, y: p.y + 0.85, z: p.z },
          { x: 0, y: 0, z: 0, w: 1 },
          new RAPIER.Cuboid(L / 2, 0.5, 1.05),
          L / 2 + 1,
          SOLID & ~1,
        )
      )
        continue;
      return p;
    }
  return walkway(m, x0, side * 0.76);
}
/** Sees him, if nothing stands between and he is in front of his eyes. */
function sees(m: Run, n: Npc, range: number, cone: number) {
  const P = m.g.player,
    eye = new THREE.Vector3(n.position.x, n.position.y + 1.6, n.position.z),
    to = new THREE.Vector3(P.position.x, P.position.y + (P.crouching ? 0.95 : 1.5), P.position.z).sub(eye),
    d = to.length();
  if (d > range) return 0;
  const a = Math.atan2(to.x, to.z) - n.yaw;
  if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > cone) return 0;
  if (d > 0.6 && m.g.physics.raycast(eye, to.normalize(), d - 0.4, SOLID)) return 0;
  return 1.2 - (d / range) * 0.9;
}
/** How uneasy he is, 0..1. At 1 he knows that somebody follows him. */
class Nerves {
  v = 0;
  constructor(
    private m: Run,
    private lost: Pair,
  ) {
    m.after(() => m.g.ui.meter(null), true);
  }
  tick(dt: number, up: number, word: Pair | null) {
    this.v = Math.max(0, Math.min(1, this.v + (up > 0 ? up : -0.05) * dt));
    const w: Pair =
      word ||
      (this.v < 0.12
        ? ['He feels safe', 'دلش آرام است']
        : this.v < 0.5
          ? ['He is a little uneasy', 'کمی ناآرام است']
          : this.v < 0.8
            ? ['He feels watched', 'فکر می‌کند کسی می‌پایدش']
            : ['One more look and he is gone', 'یک بار دیگر ببیندت، می‌رود']);
    this.m.g.ui.meter(w, this.v, 1);
    if (this.v >= 1) this.m.fail(this.lost);
  }
}
/** The Guest, his clean car, the three shops and the motorbike. Only on a black screen. */
function street(m: Run) {
  const c = gap(m, CAR_AT.x, CAR_AT.side, 9);
  /* and nothing parked where he turns out into the street */ for (const [x, z] of [
    [-7.5, 2.5],
    [-11, 6],
    [-15, 9],
  ]) {
    m.g.vehicles.keepClear(c.x + x, c.z + z, 4.6);
    for (const q of [...m.g.vehicles.list])
      if ((q as Body & { parked: boolean }).parked && Math.hypot(q.position.x - c.x - x, q.position.z - c.z - z) < 5) q.remove();
  }
  const v = m.car('clean', 'hilux', { ...c, yaw: -Math.PI / 2 }, { color: 0x14171c, look: 'surf' }) as Body;
  v.dust = 0;
  m.each(() => (v.dust = 0), true);
  const b = gap(m, BIKE_X, -6, 3);
  m.car('bike', 'motorbike', { ...b, yaw: -Math.PI / 2 }, { keep: true });
  for (const [i, s] of SHOPS.entries()) {
    const p = walkway(m, s.x, 7);
    m.person('shop' + i, s.model, s.name, { ...p, yaw: Math.PI }, { look: s.look });
  }
  const s = walkway(m, 5);
  m.person('guest', 'man_b', G, s, { look: 5 });
}
export const guest: Mission = {
  id: 'guest',
  title: 'The Clean Car',
  dari: 'موتر پاک',
  sub: ['Who is the stranger, and what does he want?', 'این بیگانه کیست و چی می‌خواهد؟'],
  why: [
    'A stranger from the city is asking everybody about Gul. Follow him and find out what he wants.',
    'یک بیگانه از شهر، از هر کس گل را پرسان می‌کند. پشتش برو و بفهم که چی می‌خواهد.',
  ],
  at: 'teahouse_door',
  hour: 15.2,
  traffic: 0.35,
  ambient: 0.8,
  heat: false,
  cars: ['jingle', 'surf'],
  sky: { season: 'autumn', weather: 'clear' },
  pay: 400,
  paid: ['from Ustad Zahra, for your work and your petrol', 'از استاد زهرا، برای کار و تیلت'],
  steps: [
    {
      id: 'shops',
      back: (m) => {
        street(m);
        m.put({ ...walkway(m, -13, 5.4), yaw: Math.PI / 2 });
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = man(m),
          car = m.cars.get('clean')!;
        g.audio.music('explore');
        const kp = walkway(m, -14.4, 6.1),
          k = m.person('kaka', 'elder_man', K, { ...kp, yaw: Math.PI / 2 });
        n.faceTo(vec(walkway(m, 40)));
        const c = two(
          m,
          () => P.position,
          () => k.position,
        );
        face(m, k);
        turn(m, k.position);
        const cp = car.position,
          call = raise(P, phone());
        m.after(() => call.end());
        await m.scene([
          {
            cam: {
              from: [cp.x - 5.2, cp.y + 0.9, cp.z + 4.2],
              to: [cp.x - 3.8, cp.y + 0.8, cp.z + 4.8],
              look: [cp.x, cp.y + 0.8, cp.z],
              fov: 42,
              dur: 7,
              ease: 'linear',
            },
            who: K,
            text: "Look, that's the car of the guest from the city. He's asking everybody about Gul.",
            dari: 'سیل کن، این موتر مهمان شهری است. از هر کس گل را پرسان می‌کند.',
            secs: 5.4,
          },
          {
            cam: () => m.shot(() => n.position, n.yaw, { az: 0.5, d: 2.6, h: 1.5, look: 1.35, fov: 38 }),
            who: K,
            text: "And that's him. Don't stare! Pretend you're looking for something.",
            dari: 'این هم خودش است. طرفش تیز سیل نکن! خود را طوری بگیر که چیزی می‌پالی.',
            secs: 5.6,
          },
          { cam: c.a, who: N, text: 'What does he do all day?', dari: 'تمام روز چی می‌کند؟' },
          {
            cam: c.b,
            who: K,
            text: 'He goes from shop to shop with the old picture. Nobody has told him her name.',
            dari: 'با عکس کهنه دکان به دکان می‌گردد. هیچ‌کس نامش را برایش نگفته.',
            secs: 6.4,
          },
          { cam: c.a, ...rings(m, call) },
          {
            who: Z + ' (phone)',
            text: "Jan Mohsen, I need to know why he's looking for her. I think he wants the second hand too.",
            dari: 'جان محسن، باید بدانم چرا او را می‌پالد. فکر می‌کنم او هم دست دوم را می‌خواهد.',
            secs: 6,
          },
          {
            cam: c.b,
            who: K,
            text: "Then follow him and listen to what he says. When he turns round, stand still, so he doesn't notice you.",
            dari: 'پس پشت سرش برو و گوش بگیر که چی می‌گوید. وقتی دور خورد، شور نخور که متوجه‌ات نشود.',
            secs: 6,
            do: () => call.end(),
          },
        ]);
        k.faceTo(null);
        n.faceTo(null);
        turn(m, n.position);
        P.camera.yaw = P.yaw - 0.32; /* past the post of the porch */
        const nerve = new Nerves(m, ['He has seen you too often. He gets into his car and drives away.', 'بسیار دیدت. در موترش بالا شد و رفت.']);
        let look = false,
          talk = false,
          heard = 0,
          away = 0;
        const said = () =>
          m.goal(
            ['Follow the Guest and listen', 'پشت مهمان برو و گوش بگیر'],
            [
              `Stay three to nine metres behind him. Stand still when he looks back. Heard: ${heard} of ${LINES}. You need 6`,
              `سه تا نه متر پشت سرش باش. وقتی پس سیل کرد، شور نخور. شنیدی: ${digits(heard)} از ${digits(LINES)}، ۶ لازم است`,
            ],
            { way: false, left: () => -heard },
          );
        said();
        m.mark('guest', () => n.position, 'story', GM);
        g.ui.toast(['Follow him', 'پشت سرش برو'], ['The nearer you are, the more words you hear.', 'هر قدر نزدیک‌تر باشی، زیادتر می‌شنوی.']);
        m.each((dt) => {
          const d = n.position.distanceTo(P.position),
            moving = Math.hypot(P.velocity.x, P.velocity.z) > 0.35;
          let up = 0,
            w: Pair | null = look ? ['He is looking back. Stand still!', 'پس سیل می‌کند. شور نخور!'] : null;
          if (look) {
            const s = sees(m, n, 26, 1.25);
            if (s && moving) up = 1.15 * s;
            else if (s && d < 3) up = 0.25;
          } else if (talk) {
            if (d < 7 && sees(m, n, 7, 1.0)) {
              up = 0.16;
              w = ['He can see you', 'پیش چشمش استی'];
            }
          }
          if (!look && d < 1.5) {
            up = Math.max(up, 0.3);
            w = ['Too close', 'بسیار نزدیک'];
          }
          if (P.vehicle && d < 25) up = Math.max(up, 0.25);
          nerve.tick(dt, up, w);
          if (d > 42) {
            away += dt;
            if (away > 3) g.ui.timer(Math.max(0, 15 - away));
            if (away > 15) m.fail(['You lost him between the shops.', 'در بین دکان‌ها گمش کردی.']);
          } else if (away) {
            away = 0;
            g.ui.timer(null);
          }
        });
        m.after(() => g.ui.timer(null), true);
        const back = async () => {
          await m.wait(0.55);
          n.faceTo(new THREE.Vector3(n.position.x - 8, n.position.y, n.position.z - 1.5));
          await m.wait(0.35);
          look = true;
          g.audio.play('cloth', { pos: n.position, vol: 0.5 });
          await m.wait(1.9);
          look = false;
          n.faceTo(null);
          await m.wait(0.15);
        };
        for (const [i, s] of SHOPS.entries()) {
          const from = n.position.x,
            to = s.x;
          for (const f of i % 2 ? [0.42, 0.8] : [0.36, 0.7]) {
            const p = walkway(m, from + (to - from) * f);
            await m.guard(n.walkTo(p.x, p.z, { stop: 0.5 }));
            await back();
          }
          const p = walkway(m, to, 5.5);
          await m.guard(n.walkTo(p.x, p.z, { stop: 0.4 }));
          const shop = m.people.get('shop' + i)!;
          n.faceTo(shop.position);
          talk = true;
          await m.wait(0.7);
          void n.play('talk_a', { loop: true });
          for (const [who, text, dari] of s.lines) {
            const q = who ? shop : n;
            void n.play(who ? null : 'talk_a', { loop: true });
            void shop.play(who ? 'talk_b' : null, { loop: true });
            const c = await overhear(m, who ? s.name : G, text, dari, () => q.position, 6.5, 15);
            if (c > 0.6) heard++;
            said();
          }
          void n.play(null);
          void shop.play(null);
          talk = false;
          n.faceTo(null);
          await m.wait(0.3);
        }
        if (heard < 6) {
          m.fail(['He is going to his car, and you have not heard enough.', 'طرف موترش می‌رود و تو کم شنیدی.']);
          await m.wait(9);
        }
        m.data.gone = 1;
        m.goal(
          ['Go back to your motorbike', 'طرف موترش می‌رود'],
          ['He is going to his car. Your motorbike is behind you, across the road', 'موترسایکلت پشت سرت است، آن طرف سرک'],
        );
        await m.guard(n.getIn(car, 0, { run: true }));
      },
    },
    {
      id: 'road',
      back: (m) => {
        if (!m.cars.has('clean')) {
          street(m);
          man(m).remove();
          m.people.delete('guest');
          const b = bike(m).position;
          m.put({ ...walkway(m, b.x + 1.6, -4.6), yaw: Math.PI / 2 });
        }
        m.data.fresh = true;
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          W = g.world,
          car = m.cars.get('clean')! as Body,
          my = bike(m);
        const a = car.position.clone(),
          end = new THREE.Vector3(-637, W.heightAt(-637, 402), 402);
        const road = g.vehicles.route(a, end) as unknown as [number, number][],
          j = Math.max(
            1,
            road.findIndex((p) => Math.hypot(p[0] - a.x, p[1] - a.z) > 17),
          ),
          out = (f: number, u: number): [number, number] => [a.x + (road[j][0] - a.x) * f, a.z + (road[j][1] - a.z) * u];
        /* along the shops first, then gently out: straight across he ends in a handcart */ const pts = [
            out(0.25, 0.03),
            out(0.5, 0.25),
            out(0.76, 0.66),
            ...road.slice(j),
            [-622, 373],
            [-604, 367],
            [-593, 358],
            [-590, 345],
            [-586, 330],
            [-575, 317],
          ] as [number, number][],
          L = (m.data.line = new Line(pts));
        carWatch(m, my, ['The motorbike is wrecked. You cannot follow him any more.', 'موترسایکل شکست. دیگر پشت سرش رفته نمی‌توانی.']);
        const ai = {
          mode: 'path' as const,
          points: pts,
          passes: true,
          speed: 14.6 /* the most he ever drives: the line is made for it, below it may only get less */,
        };
        m.people.get('guest')?.remove();
        m.people.delete('guest');
        car.setAi(ai);
        ai.speed = 5;
        /* nobody else sets out now: the painted truck and an oncoming van do not get past each other in the bends */ g.vehicles.setTraffic(0);
        m.after(() => g.vehicles.setTraffic(0.35), true);
        const nerve = new Nerves(m, ['He has seen the red motorbike too often. He drives away.', 'موترسایکل سرخ را بسیار دید. تیز رفت.']);
        m.mark('guest', () => car.position, 'vehicle', GM);
        g.audio.music('tense');
        /* a painted truck goes the same way for a while: something to hide behind */ const cut = pts.findIndex(
            (p, i) => i > 4 && L.near(p[0], p[1], 0, 1e4, 0).s > 150,
          ),
          t = L.at(Math.min(L.len, 150), 4.7 /* on the shoulder, three metres beside his lane: he has to get past */),
          truck = m.car('cover', 'truck', { x: t.x, z: t.z, y: 0, yaw: t.yaw }, { look: 'jingle' });
        truck.setAi({ mode: 'park' });
        let rolling = 0;
        /* and nothing parked in front of the truck, where it turns out into the lane */ for (let k = 156; k < 186; k += 6) {
          const q = L.at(k, 4.7 - (k - 156) * 0.12);
          g.vehicles.keepClear(q.x, q.z, 4);
          for (const v of [...g.vehicles.list])
            if ((v as Body & { parked: boolean }).parked && Math.hypot(v.position.x - q.x, v.position.z - q.z) < 4.4) v.remove();
        }
        const GOAL: Pair = ['Follow the clean car', 'پشت موتر پاک برو'],
          HOW: Pair = [
            'Stay 80 to 140 metres behind him. His marker shows the distance. Behind the truck you can get closer.',
            '۸۰ تا ۱۴۰ متر پشت سرش باش. نشانی‌اش فاصله را می‌گوید. پشت لاری نزدیک‌تر رفته می‌توانی.',
          ];
        m.goal(['Get on your motorbike', 'بر موترسایکلت سوار شو'], ['The clean car is driving away', 'موتر پاک حرکت کرد']);
        let on = false,
          rode = false,
          s = 0,
          next = 7,
          look = 0,
          away = 0,
          halt = 0,
          told = 0,
          talk = 0;
        const chat = (k: number, l: Said[]) => {
          if (talk === k) {
            talk++;
            m.chat(l);
          }
        };
        const big = (v: Vehicle) => !['motorbike', 'zarang'].includes(v.kind) && !v.mute;
        const hidden = () => {
          const c = car.position,
            p = P.position,
            dx = p.x - c.x,
            dz = p.z - c.z,
            d = Math.hypot(dx, dz) || 1;
          return g.vehicles.list.some((v) => {
            if (v === car || v === P.vehicle || !big(v)) return false;
            const x = v.position.x - c.x,
              z = v.position.z - c.z,
              f = (x * dx + z * dz) / d;
            return f > 3 && f < d - 1 && Math.abs(x * dz - z * dx) / d < 1.7;
          });
        };
        await m.until((dt) => {
          const seat = !!P.vehicle,
            c = car.position,
            p = (P.vehicle ?? P).position,
            dx = p.x - c.x,
            dz = p.z - c.z,
            d = Math.hypot(dx, dz),
            back = -(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / (d || 1);
          s = L.near(c.x, c.z, s, 80, 30).s;
          const f = s / L.len;
          rode ||= seat;
          if (seat !== on) {
            on = seat;
            m.goal(
              on ? GOAL : ['Get on your motorbike', 'بر موترسایکلت سوار شو'],
              on ? HOW : ['The clean car is driving away', 'موتر پاک حرکت کرد'],
              on ? { way: false, left: () => -Math.floor(s / 40) } : {},
            );
            if (on) g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'vehicle', label: GM });
          }
          if (halt === 0 && f > 0.56) {
            halt = 10;
            car.setAi({ mode: 'park' });
          } else if (halt > 0) {
            halt -= dt;
            if (halt <= 0) {
              halt = -1;
              next = 9;
              ai.speed = 11;
              car.setAi(ai);
            }
          } else
            ai.speed = !rode
              ? s < 75
                ? 5
                : 1.2 /* the bazaar holds him up until somebody sits on the motorbike */
              : f > 0.93
                ? 8
                : /* never the same for long: who falls asleep behind him is in his mirror */ (11 + 2.5 * Math.sin(s / 61) + 1 * Math.sin(s / 23)) *
                  /* one fall is not the end: the farther back the motorbike, the more time he takes */ Math.max(0.55, Math.min(1, 1 - (d - 105) / 110));
          if (rolling === 0 && s > 168) {
            rolling = 1;
            truck.setAi({ mode: 'path', points: pts.slice(Math.max(0, cut)), speed: 11 });
          } else if (rolling === 1 && s > L.len * 0.52) {
            rolling = 2;
            truck.setAi({ mode: 'park' });
          }
          next -= dt;
          if (next <= 0 && look <= 0 && halt <= 0) {
            look = 2.6;
            next = 7.5 + Math.random() * 5;
            g.audio.play('ui_click', { vol: 0.6, rate: 0.6 });
            g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'enemy', label: ['He is looking', 'سیل می‌کند'] });
          }
          if (look > 0 && (look -= dt) <= 0) g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'vehicle', label: GM });
          const cover = d < 90 && back > 0 && hidden();
          let up = 0,
            w: Pair | null = null;
          if (halt > 0) {
            w = ['He has stopped. Stay far back, or ride past him', 'ایستاد شد. دور باش، یا از پیشش تیر شو'];
            if (back > 0.3 && d < 75 && !cover && Math.abs(P.vehicle?.speed ?? 0) < 3) up = 0.2;
          }
          if (look > 0) {
            w = cover ? ['He is looking. The truck hides you', 'سیل می‌کند. لاری پنهانت می‌کند'] : ['He is looking in the mirror!', 'در آیینه سیل می‌کند!'];
            if (back > 0.75 && d < 76 && !cover) up = 0.38 * Math.max(0.3, Math.min(1, (88 - d) / 50));
          }
          if (back > 0.2 && d < 13 && !cover) {
            up = Math.max(up, 0.28);
            w ||= ['Too close', 'بسیار نزدیک'];
          }
          if (s < 120) up = 0;
          /* he has just passed the motorbike: nobody can be far away yet */ nerve.tick(dt, up, w);
          if (d > 150) {
            away += dt;
            g.ui.timer(Math.max(0, 15 - away));
            if (away > 15) m.fail(['The clean car is out of sight. You have lost him.', 'موتر پاک دیگر معلوم نمی‌شود. گمش کردی.']);
          } else if (away > 0) {
            away = Math.max(0, away - dt * 2);
            if (!away) g.ui.timer(null);
          }
          if (told === 0 && s > 175) {
            told = 1;
            g.ui.toast(['Cover', 'جای پنهان شدن'], ['Behind the painted truck he cannot see you.', 'پشت لاری نقاشی‌دار دیده نمی‌تواندت.']);
          }
          if (f > 0.1)
            chat(0, [
              [K + ' (phone)', 'Where is he going?', 'کجا می‌رود؟'],
              [N, 'South, and slowly. He even stops for goats.', 'طرف جنوب، آهسته. حتی برای بزها ایستاد می‌شود.'],
              [K + ' (phone)', "A very careful man. I don't trust him.", 'آدم بسیار محتاط است. سرش باور ندارم.'],
            ]);
          if (f > 0.36)
            chat(1, [
              [N, 'Kaka, he drives so slowly. What if he notices me?', 'کاکا، بسیار آهسته می‌راند. اگر متوجه‌ام شود، چی؟'],
              [K + ' (phone)', 'Just ride along as if you were going to the fields.', 'طوری برو که گویا سر زمین می‌روی.'],
            ]);
          if (f > 0.72)
            chat(2, [
              [N, "He's driving up to the round tents, the hotel on the hill.", 'بالا طرف خرگاه‌ها می‌رود، به هوتل سر تپه.'],
              [Z + ' (phone)', 'From up there he can see the whole road. Be careful, Jan Mohsen.', 'از آن بالا تمام سرک معلوم می‌شود. احتیاط کن، جان محسن.'],
            ]);
          return s > L.len - 12;
        });
        car.setAi(null);
        g.ui.timer(null);
        g.ui.unmark('guest');
      },
    },
    {
      id: 'yurts',
      back: (m) => {
        const g = m.g;
        if (!m.cars.has('clean')) {
          const v = m.car('clean', 'hilux', { x: -577, z: 318, y: 0, yaw: 1 }, { color: 0x14171c, look: 'surf' }) as Body;
          v.dust = 0;
          m.each(() => (v.dust = 0), true);
          const p = { x: -628, z: 384, y: g.world.floorAt(-628, 384), yaw: 2.4 };
          m.put(p);
          m.car('bike', 'motorbike', { ...p, x: -630, z: 381 }, { keep: true });
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          W = g.world,
          at = (i: number) => {
            const [x, z] = ROUND[i % ROUND.length];
            return { x, z, y: W.floorAt(x, z), yaw: 0 };
          };
        g.audio.music('tense');
        const n = m.person('guest', 'man_b', G, { ...at(0), yaw: 0.6 }, { look: 5 }),
          ring = raise(n, phone());
        ring.up(1e9, true);
        m.after(() => ring.end());
        const nerve = new Nerves(m, ['He has seen you. He stops talking and puts the phone away.', 'دیدت. گپش را بس کرد و تلفون را ماند.']);
        const left = CALL.map((c, i) => ({ c, i }));
        let turnNo = 0;
        const show = () =>
          m.goal(
            ['Listen to his call', 'به تلفونش گوش بگیر'],
            [
              `Keep the round tents between you and him. Heard: ${CALL.length - left.length} of ${CALL.length}`,
              `خرگاه‌ها را بین خود و او نگاه کن. شنیدی: ${digits(CALL.length - left.length)} از ${digits(CALL.length)}`,
            ],
            { way: false, left: () => left.length },
          );
        m.goal(
          ['Go to the round tents on foot', 'پیاده طرف خرگاه‌ها برو'],
          ['Leave the motorbike before he hears it. C to crouch.', 'پیش از آنکه بشنود، از موترسایکل پایین شو. با {C} خم برو.'],
          { way: false },
        );
        m.mark('guest', () => n.position, 'story', GM);
        m.each((dt) => {
          const d = n.position.distanceTo(P.position),
            s = sees(m, n, 21, 1.15);
          let up = s ? 0.75 * s : 0,
            w: Pair | null = s ? ['He sees somebody', 'کسی را می‌بیند'] : null;
          if (P.vehicle && d < 48) {
            up = Math.max(up, 0.3);
            w = ['He hears an engine', 'صدای ماشین را می‌شنود'];
          } else if (!s && d < 8 && !P.crouching && Math.hypot(P.velocity.x, P.velocity.z) > 3.2) {
            up = 0.22;
            w = ['He hears footsteps', 'صدای پای را می‌شنود'];
          }
          nerve.tick(dt, up, w);
        });
        /* his round */ void (async () => {
          for (let i = 1; ; i++) {
            const p = at(i),
              wait = ROUND[i % ROUND.length][2];
            await m.guard(n.walkTo(p.x, p.z, { stop: 0.6 }));
            if (wait) {
              const q = at(i + 1),
                a = Math.atan2(q.x - n.position.x, q.z - n.position.z) + (i % 2 ? 1.3 : -1.3);
              n.faceTo(new THREE.Vector3(n.position.x + Math.sin(a) * 6, n.position.y, n.position.z + Math.cos(a) * 6));
              await m.wait(wait);
              n.faceTo(null);
            }
          }
        })().catch(() => {});
        await m.until(() => !P.vehicle && n.position.distanceTo(P.position) < 32);
        show();
        g.ui.toast(['Listen', 'گوش بگیر'], ['You can hear him through the tent wall. He must not see you.', 'صدایش از پشت نمد می‌آید. نباید ببیندت.']);
        while (left.length) {
          if (++turnNo > 21) {
            m.fail(['He has finished his call, and you have not heard enough.', 'تلفونش خلاص شد و تو کم شنیدی.']);
            await m.wait(9);
          }
          const q = left.shift()!;
          if (turnNo > CALL.length && turnNo % 2)
            await overhear(m, G + ' (phone)', "What? It's a bad line. I said:", 'چی؟ صدا نمی‌آید. گفتم:', () => n.position, 7.5, 16, 2);
          const k = await overhear(m, G, q.c[0], q.c[1], () => n.position, 7.5, 16);
          if (k > 0.62) g.audio.play('ui_objective', { vol: 0.25 });
          else left.push(q);
          show();
          await m.wait(1.1);
        }
        m.data.gone = 2;
      },
    },
    {
      id: 'pair',
      back: (m) => {
        const g = m.g;
        const p = { x: -566, z: 326, y: g.world.floorAt(-566, 326), yaw: 2.6 };
        m.put(p);
        m.car('bike', 'motorbike', { ...p, x: -572, z: 331 }, { keep: true });
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await m.guard(g.ui.fade(1, 0.5));
        g.ui.hush();
        m.people.get('guest')?.remove();
        m.people.delete('guest');
        const x = -541.5,
          z = 300,
          y = g.world.floorAt(x, z);
        if (P.vehicle) g.vehicles.exit();
        P.teleport(x, z, Math.PI - 0.35, y);
        g.audio.music('explore');
        const ring = raise(P, phone());
        m.after(() => ring.end());
        ring.up(1e9, true);
        await m.wait(0.4);
        void g.ui.fade(0, 0.6);
        const s =
          (az: number, d = 2.2, fov = 36) =>
          () =>
            m.shot(() => P.position, P.yaw, { az, d, h: 1.6, look: 1.48, fov });
        await m.scene([
          {
            cam: s(2.6, 3.6, 46),
            who: N,
            text: "I heard him, Ustad. He doesn't know her name yet. But he knows she had the second hand.",
            dari: 'گپ‌هایش را شنیدم، استاد. نام گل را هنوز نمی‌فهمد. مگر می‌فهمد که دست دوم پیش او بود.',
            secs: 5.4,
          },
          { who: Z + ' (phone)', text: 'What does he want to do with it?', dari: 'با آن چی می‌کند؟', secs: 2.6 },
          {
            cam: s(0.5),
            who: N,
            text: 'He wants to sell it. A buyer will pay him a lot of money, but only for both hands together.',
            dari: 'می‌خواهد بفروشدش. یک خریدار برایش پیسه بسیار می‌دهد، مگر فقط برای هر دو دست یکجا.',
            secs: 4.4,
          },
          { who: N, text: 'And he has to find it before the snow closes the roads.', dari: 'و باید پیش از آن پیدایش کند که برف راه‌ها را بند کند.' },
          {
            who: Z + ' (phone)',
            text: 'Both hands? Then he wants ours too! We have to find Gul before he does.',
            dari: 'هر دو دست؟ پس از ما را هم می‌خواهد! باید گل را پیش از او پیدا کنیم.',
            secs: 5,
          },
          {
            cam: s(-0.55, 1.9, 34),
            who: N,
            text: "I'll write my number on the wall in the bazaar. Everybody reads that wall.",
            dari: 'نمبرم را سر دیوار بازار نوشته می‌کنم. آن دیوار را همه می‌خوانند.',
            secs: 4.6,
          },
          { who: Z + ' (phone)', text: 'And what else will you write?', dari: 'دیگر چی نوشته می‌کنی؟', secs: 2.6 },
          {
            cam: s(0.4, 1.7, 32),
            who: N,
            text: '"To the girl who threw snowballs at Qurban: he is not angry any more. Please call."',
            dari: '«برای دختری که قربان را با برف می‌زد: او دیگر قهر نیست. لطفاً زنگ بزن.»',
            secs: 5.6,
          },
          { secs: 1.4 },
        ]);
        ring.down();
      },
    },
  ],
};
