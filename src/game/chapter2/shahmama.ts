import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Npc, NpcModel, V3 } from '../../core/types';
import { relic, spot, vec } from '../kit';
import type { Mission, Run, Said } from '../run';
import { B, K, N, Z, face, turn, two } from '../story';
import { Clay, Flame, Valley, crutch, glow, snowball } from './flame';
import { does, lambkin } from './lamb';
import { Line } from './line';
import { Ear, Gusts, lantern, where, type Lantern } from './night';
import { SIT, bundle, chella, gelim, holding } from './props';
const G = 'Bibi Gul',
  S = 'Shir Agha',
  O = 'Omid',
  F = 'Farid',
  L2 = 'Nilofar',
  W = 'The Guest',
  H = 'Neighbour';
type Talk = Said[];
/** From Salsal's foot over the terrace to the real footpath below the cliff, and along it to Shahmama. */
const HEAD: [number, number][] = [
  [-999.6, -711.6],
  [-990, -698],
  [-995, -690],
  [-1005, -680],
  [-1012, -668],
  [-1013.5, -658],
  [-1013, -648],
  [-1012.6, -642.2],
];
function way(m: Run) {
  if (m.data.way) return m.data.way as Line;
  const W = m.g.world,
    e = spot(m.g, 'small_base'),
    pts = [...HEAD];
  const p = W.j.roads
    .filter((r) => r.w < 2.5)
    .map((r) => r.p)
    .sort((a, b) => far(a, e) - far(b, e))[0];
  const q: [number, number][] = [];
  for (let i = 0; i < p.length; i += 3) q.push([p[i], p[i + 2]]);
  if (Math.hypot(q[0][0] - e.x, q[0][1] - e.z) < Math.hypot(q[q.length - 1][0] - e.x, q[q.length - 1][1] - e.z)) q.reverse();
  const h = HEAD[HEAD.length - 1];
  let k = 0,
    d = 1e9;
  q.forEach(([x, z], i) => {
    const o = Math.hypot(x - h[0], z - h[1]);
    if (o < d) {
      d = o;
      k = i;
    }
  });
  pts.push(...q.slice(k + 1));
  return (m.data.way = new Line(pts));
}
const far = (p: number[], e: { x: number; z: number }) =>
  Math.min(Math.hypot(p[0] - e.x, p[2] - e.z), Math.hypot(p[p.length - 3] - e.x, p[p.length - 1] - e.z));
/** Who waits on the way with a lamp that does not burn. `at`: part of the way, `right`: metres beside it. */
const WHO: {
  id: string;
  model: NpcModel;
  name: string;
  look: number;
  at: number;
  right: number;
  on: Talk;
  out: Pair;
  /** his name in Dari */ fa: string;
  key?: Pair;
}[] = [
  {
    id: 'shir',
    fa: 'شیرآغا',
    model: 'man_c',
    name: S,
    look: 1,
    at: 0.125,
    right: -1.5,
    on: [
      [S, 'Careful with the fire near my truck!', 'پیش لاری‌ام با آتش احتیاط کن!'],
      [N, 'How are the brakes now?', 'برک‌ها حالا چطور است؟'],
      [S, 'New! Now everything on the truck is new. Only I am old.', 'نو! حالا همه چیز لاری نو است، فقط خودم کهنه استم.'],
    ],
    out: ['Did it go out? Light it from my lamp.', 'گل شد؟ از چراغ مه آتش بگیر.'],
  },
  {
    id: 'omid',
    fa: 'امید',
    model: 'boy',
    name: O,
    look: 1,
    at: 0.25,
    right: 1.4,
    on: [
      [O, "Roshana wanted to come too. She isn't afraid of the dark any more.", 'روشنا هم می‌خواست بیاید. دیگر از تاریکی نمی‌ترسد.'],
      [N, 'And you?', 'تو چی؟'],
      [O, "I'm holding her tight.", 'مه محکمش گرفته‌ام.'],
    ],
    out: ["Go slower, then it won't go out.", 'آهسته‌تر برو، کاکا، باز گل نمی‌شود.'],
  },
  {
    id: 'nilofar',
    fa: 'نیلوفر',
    model: 'woman_b',
    name: L2,
    look: 0,
    at: 0.375,
    right: -1.5,
    on: [
      [L2, 'Shall I take you there on my motorbike?', 'با موترسایکل ببرمت؟'],
      [N, "No, tonight I'm going on foot.", 'نی، امشب پیاده می‌روم.'],
      [L2, 'Good. The wind would blow out the flame anyway.', 'خوب است. باد هم شعله را گل می‌کرد.'],
    ],
    out: ['The wind is strong tonight. Put your hand in front of the flame.', 'امشب باد تیز است. دستت را پیش شعله بگیر.'],
  },
  {
    id: 'farid',
    fa: 'فرید',
    model: 'man_a',
    name: F,
    look: 2,
    at: 0.5,
    right: 1.5,
    on: [
      [
        F,
        "You're exactly halfway. It's four hundred and eighty-five metres to each of them.",
        'دقیق در نیم راه استی. تا هر کدامشان چهارصد و هشتاد و پنج متر است.',
      ],
      [N, 'Did you measure it with your bad foot?', 'با همان پای افگارت اندازه کردی؟'],
      [F, 'With the good one.', 'با پای جورم.'],
    ],
    out: ['Light it from my lamp and try again.', 'از چراغ مه آتش بگیر و باز کوشش کن.'],
  },
  {
    id: 'elder',
    fa: 'مرد موترنشین',
    model: 'elder_man',
    name: H,
    look: 4,
    at: 0.625,
    right: -1.5,
    on: [
      [H, 'You found us in the snow. There were eleven of us, with one lamp.', 'ما را در برف یافتی. یازده نفر بودیم و یک چراغ.'],
      [H, 'Tonight we brought eleven lamps. Please light them for us.', 'امشب یازده چراغ آوردیم. لطفاً برای ما روشنشان کن.'],
    ],
    out: ['Take your time. We are waiting here.', 'آهسته برو. ما همینجا منتظر استیم.'],
  },
  {
    id: 'guest',
    fa: 'مهمان',
    model: 'man_b',
    name: W,
    look: 5,
    at: 0.755,
    right: 2.6,
    key: ['Give him a lamp', 'یک چراغ برش بده'],
    on: [
      [W, 'I did not bring a lamp.', 'مه چراغ نیاورده‌ام.'],
      [N, 'I have two. Take this one.', 'مه دو تا دارم. این را بگیر.'],
      [W, 'How much is it?', 'چند است؟'],
      [N, 'Nothing. Just hold it straight.', 'هیچ. فقط راست بگیرش.'],
    ],
    out: ['My lamp is still burning. Light yours from it.', 'چراغم هنوز می‌سوزد. از آن آتش بگیر.'],
  },
  {
    id: 'aunt',
    fa: 'همسایه',
    model: 'woman_c',
    name: H,
    look: 3,
    at: 0.88,
    right: -1.4,
    on: [
      [H, "Go on, they're waiting for you.", 'زود برو، منتظرت استند.'],
      [N, 'Who?', 'کی؟'],
      [H, 'Gul and Shahmama.', 'گل و شهمامه.'],
    ],
    out: ["You're so close! Try once more.", 'بسیار نزدیک استی! یک بار دیگر کوشش کن.'],
  },
];
const ground = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const place = (m: Run, i: number) => {
  const L = way(m),
    w = WHO[i],
    a = L.at(w.at * L.len, w.right);
  return ground(m, a.x, a.z, a.yaw + Math.PI + (w.right > 0 ? 0.5 : -0.5));
};
/** Night without power, wind, and the lights that come back one after the other. Only on a black screen. */
function night(m: Run, lit: number) {
  if (m.data.valley) return m.data.valley as Valley;
  const g = m.g;
  g.sky.power = 0;
  m.after(() => (g.sky.power = 1));
  const L = way(m),
    v = (m.data.valley = new Valley(
      m,
      L,
      WHO.map((_, i) => vec(place(m, i))),
    ));
  v.now(lit);
  const w = (m.data.wind = new Gusts(m, [7.5, 11], [2.4, 3.4]));
  w.lit = 0.4;
  m.data.lit = lit;
  m.data.lamps = new Map<string, Lantern>();
  return v;
}
/** The people on the way: there when he is near, gone when he is far. Their lamps in the distance belong to `Valley`. */
function people(m: Run) {
  const g = m.g,
    P = g.player,
    lamps = m.data.lamps as Map<string, Lantern>,
    spots = WHO.map((_, i) => place(m, i));
  let t = 0;
  const drop = (id: string) => {
    m.people.get(id)?.remove();
    m.people.delete(id);
    lamps.get(id)?.end();
    lamps.delete(id);
    for (const k of ['aunt2', 'uncle2'])
      if (id === 'elder') {
        m.people.get(k)?.remove();
        m.people.delete(k);
      }
  };
  const near = (first = false) =>
    WHO.forEach((w, i) => {
      const p = spots[i],
        d = Math.hypot(p.x - P.position.x, p.z - P.position.z),
        n = m.people.get(w.id);
      if (n && d > 230) return drop(w.id);
      if (n || d > (first ? 200 : 175)) return;
      const q = m.person(w.id, w.model, w.name, p, { look: w.look });
      if (w.id !== 'guest' || m.data.lit > i) {
        const l = lantern(m, q, w.id === 'omid' ? -0.12 : 0.1);
        l.k = m.data.lit > i ? 1 : 0;
        lamps.set(w.id, l);
      }
      if (w.id === 'farid') crutch(m, q);
      if (w.id === 'elder')
        for (const [k, mo, look, r, f] of [
          ['aunt2', 'woman_c', 6, 1.1, -0.5],
          ['uncle2', 'man_a', 6, -1.2, -0.3],
        ] as [string, NpcModel, number, number, number][]) {
          const c = Math.cos(p.yaw),
            s = Math.sin(p.yaw);
          m.person(k, mo, H, ground(m, p.x + r * c + f * s, p.z - r * s + f * c, p.yaw + r * 0.2), { look });
        }
      if (w.id === 'omid')
        void lambkin(m)
          .then((s) => {
            if (!m.people.has('omid')) return;
            does(s, 'idle');
            const c = Math.cos(p.yaw),
              k = Math.sin(p.yaw),
              l = ground(m, p.x - 0.62 * c + 0.25 * k, p.z + 0.62 * k + 0.25 * c);
            s.root.position.set(l.x, l.y, l.z);
            s.root.rotation.y = p.yaw + 0.5;
            g.scene.add(s.root);
            m.after(() => s.root.removeFromParent());
          })
          .catch(() => {});
    });
  near(true);
  m.each((dt) => {
    if ((t -= dt) < 0) {
      t = 0.5;
      near();
    }
    for (const w of WHO) {
      const n = m.people.get(w.id);
      if (n) n.faceTo(n.position.distanceTo(P.position) < 9 ? P.position : null);
    }
  });
}
const start = (m: Run) => {
  const L = way(m),
    a = L.at(1.5);
  return ground(m, a.x, a.z, a.yaw);
};
export const shahmama: Mission = {
  id: 'flame',
  title: 'The Light of Shahmama',
  dari: 'روشنایی شهمامه',
  sub: ['Carry the light from Salsal to Shahmama.', 'روشنی را از صلصال به شهمامه ببر.'],
  why: [
    'The valley has no light tonight, and Shahmama has no lamp. Carry her a flame from Salsal, on foot.',
    'امشب دره برق ندارد و شهمامه چراغ ندارد. از پیش صلصال پیاده برایش شعله ببر.',
  ],
  at: 'big_base',
  hour: 19.6,
  traffic: 0,
  ambient: 0,
  heat: false,
  sky: { season: 'winter', weather: 'clear' },
  pay: 0,
  steps: [
    {
      id: 'dark',
      back: (m) => {
        night(m, 0);
        m.put(start(m));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        g.audio.music('explore');
        const L = way(m),
          b = spot(g, 'big_base'),
          o = L.at(5.5),
          q = (r: number, f: number, yaw = 0) =>
            ground(m, o.x - Math.cos(o.yaw) * r + Math.sin(o.yaw) * f, o.z + Math.sin(o.yaw) * r + Math.cos(o.yaw) * f, o.yaw + yaw);
        const z = m.person('zahra', 'woman_a', Z, q(-0.9, 0.7, Math.PI)),
          s = m.person('basir', 'boy', B, q(0.75, 0.9, Math.PI)),
          me = q(0, -1.1, 0);
        P.teleport(me.x, me.z, me.yaw, me.y);
        face(m, z);
        face(m, s);
        turn(m, z.position);
        /* Salsal's lamps, on the ground in front of him */ const row = [-1.3, -0.65, 0, 0.65, 1.3].map((r, i) => {
          const c = new Clay(m),
            p = ground(m, b.x + Math.cos(b.yaw) * r + Math.sin(b.yaw) * (i % 2) * 0.12, b.z - Math.sin(b.yaw) * r + Math.cos(b.yaw) * (i % 2) * 0.12);
          c.o.position.set(p.x, p.y + 0.004, p.z);
          c.o.rotation.y = r * 2;
          g.scene.add(c.o);
          return c;
        });
        m.each(() => {
          const w = m.data.wind as Gusts;
          for (const c of row) c.burn(0.85 - 0.25 * w.s, { x: w.dir.x * w.s * 0.5, y: w.dir.y * w.s * 0.5 });
        }, true);
        m.data.row = row;
        const beam = g.heritage.lantern(true),
          mid = (m.data.fire = vec(ground(m, b.x, b.z)));
        if (beam) {
          beam.pos.set(me.x + Math.sin(me.yaw + 2.2) * 1.2, me.y + 1.25, me.z + Math.cos(me.yaw + 2.2) * 1.2);
          beam.k = 0.5;
        }
        const c = two(
            m,
            () => P.position,
            () => z.position,
          ),
          kid = () => m.shot(() => s.position, s.yaw, { az: 0.4, d: 1.8, h: 1.2, look: 1.05, fov: 38 }),
          up = (h: number): [number, number, number] => [mid.x, mid.y + h, mid.z];
        await m.scene([
          {
            cam: {
              from: [mid.x + 30, mid.y + 9, mid.z + 42],
              to: [mid.x + 25, mid.y + 7, mid.z + 36],
              look: up(17),
              lookTo: up(11),
              fov: 52,
              dur: 9,
              ease: 'linear',
            },
            who: B,
            text: "The whole valley has been without power since sunset. The machine that shows Salsal in light isn't working.",
            dari: 'از شام در تمام دره برق نیست. ماشینی که صلصال را با روشنایی نشان می‌دهد کار نمی‌کند.',
            secs: 7,
          },
          {
            cam: c.b,
            who: Z,
            text: "We don't need it. It's the longest night of the year, and Salsal has his lamps.",
            dari: 'کار نیست. امشب درازترین شب سال است و صلصال چراغ‌های خود را دارد.',
            secs: 5,
            do: () => {
              if (beam) beam.pos.set(z.position.x + Math.sin(z.yaw + 0.5) * 1.1, z.position.y + 1.7, z.position.z + Math.cos(z.yaw + 0.5) * 1.1);
            },
          },
          {
            cam: c.a,
            who: N,
            text: 'And Shahmama?',
            dari: 'شهمامه چی؟',
            secs: 2.2,
            do: () => {
              if (beam) beam.pos.set(P.position.x + Math.sin(P.yaw - 0.5) * 1.1, P.position.y + 1.7, P.position.z + Math.cos(P.yaw - 0.5) * 1.1);
            },
          },
          {
            cam: c.b,
            who: Z,
            text: 'She has no lamps. Take her a flame from here, on foot, one kilometre along the cliff.',
            dari: 'او هیچ چراغ ندارد. از اینجا یک شعله برش ببر، پیاده، یک کیلومتر پهلوی صخره.',
            secs: 7,
            do: () => {
              if (beam) beam.pos.set(z.position.x + Math.sin(z.yaw + 0.5) * 1.1, z.position.y + 1.7, z.position.z + Math.cos(z.yaw + 0.5) * 1.1);
            },
          },
          {
            who: Z,
            text: 'Bibi Gul is waiting there with the second hand. Tonight the two painted hands come together again.',
            dari: 'بی‌بی گل آنجا با دست دوم منتظر است. امشب هر دو دست نقاشی پس یکجا می‌شود.',
          },
          { cam: c.a, who: N, text: 'With a flame in my hand, in this wind?', dari: 'با شعله در دست، در این باد؟', secs: 3 },
          {
            cam: c.b,
            who: Z,
            text: 'Turn your back to the wind and hold your hand in front of the flame.',
            dari: 'پشتت را به باد کن و دستت را پیش شعله بگیر.',
            secs: 6,
          },
          {
            cam: kid,
            who: B,
            text: 'And take a second lamp. Somebody always forgets his.',
            dari: 'یک چراغ دیگر هم بگیر. همیشه یکی چراغش را فراموش می‌کند.',
            secs: 4.2,
            do: () => {
              if (beam) beam.pos.set(s.position.x + Math.sin(s.yaw + 0.5) * 1.1, s.position.y + 1.4, s.position.z + Math.cos(s.yaw + 0.5) * 1.1);
            },
          },
          { secs: 0.5 },
        ]);
        if (beam) {
          beam.pos.set(mid.x, mid.y + 0.7, mid.z);
          beam.k = 0.8;
        }
        z.faceTo(null);
        s.faceTo(null);
        await m.use(
          ['Take the flame', 'شعله را بگیر'],
          ["The lamps at Salsal's feet", 'چراغ‌های پیش پای صلصال'],
          () => vec({ x: mid.x, y: mid.y + 0.4, z: mid.z }),
          ['Take the flame', 'شعله را بگیر'],
          2.6,
        );
        g.audio.play('sickle', { pos: mid, vol: 0.3, rate: 1.9 });
        m.data.flame = new Flame(m);
      },
    },
    {
      id: 'way',
      back: (m) => {
        const n = Math.min(WHO.length, Math.round((m.data.from ?? 0) / 200));
        night(m, n);
        const L = way(m),
          a = n ? L.at(WHO[n - 1].at * L.len + 2.2) : L.at(4);
        m.put(ground(m, a.x, a.z, a.yaw));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          L = way(m),
          v = m.data.valley as Valley,
          w = m.data.wind as Gusts,
          lamps = m.data.lamps as Map<string, Lantern>,
          fl = (m.data.flame ??= new Flame(m)) as Flame,
          end = spot(g, 'small_base'),
          ear = (m.data.ear = new Ear(m));
        g.audio.music('tense');
        people(m);
        v.want = m.data.lit;
        m.data.gone = Math.max(1, m.data.lit * 200);
        const CARE = { walk: 3.2, run: 5, turn: 5 },
          SLOW = { walk: 1.1, run: 1.1, turn: 5 };
        m.after(() => {
          P.mount = null;
          g.ui.meter(null);
        }, true);
        let s = m.data.lit ? WHO[m.data.lit - 1].at * L.len : 0,
          dead = false,
          light = -1,
          veer = -1,
          was = false,
          said = 0,
          told: Pair | null = null;
        const next = () => m.data.lit as number,
          HOW: Pair = [
            "Light everybody's lamp on the way. In a gust, walk two steps with the wind. Space shields the flame. Shift is faster.",
            'در راه چراغ همه را روشن کن. وقتی باد زد، دو قدم همرای باد برو. {Space} دست را پیش شعله می‌گیرد. با {Shift} تیزتر می‌روی.',
          ];
        /* the gust: mostly against him, sometimes from the side, seldom from behind */ w.turns = () => {
          const h = L.at(Math.min(L.len, s + 8)).yaw,
            r = Math.random(),
            side = Math.random() < 0.5 ? -1 : 1;
          return (
            h + (r < 0.5 ? Math.PI + (Math.random() - 0.5) * 1.3 : r < 0.87 ? side * (Math.PI / 2 + (Math.random() - 0.5) * 0.7) : (Math.random() - 0.5) * 0.8)
          );
        };
        m.after(() => (w.turns = null), true);
        const back = () =>
            next() ? vec(place(m, next() - 1)) : ((m.data.fire as V3 | undefined) ?? vec(ground(m, spot(g, 'big_base').x, spot(g, 'big_base').z))),
          goal = () => {
            const n = next(),
              W = WHO[n];
            if (dead)
              m.goal(
                ['Light the flame again', 'شعله را باز روشن کن'],
                n
                  ? [`${WHO[n - 1].name} still has a light`, `چراغ ${WHO[n - 1].fa} هنوز روشن است`]
                  : ["Salsal's lamps still burn", 'چراغ‌های صلصال هنوز می‌سوزد'],
              );
            else m.goal(['Carry the flame to Shahmama', 'شعله را به شهمامه ببر'], told || HOW);
            m.mark(
              'goal',
              () => {
                if (dead) return back().add(new THREE.Vector3(0, 1.4, 0));
                return n < WHO.length ? vec(place(m, n)).add(new THREE.Vector3(0, 1.5, 0)) : vec(end);
              },
              'objective',
              dead ? ['Light', 'آتش'] : W ? (W.id === 'guest' ? ['Somebody without a lamp', 'کسی که چراغ ندارد'] : [W.name, W.fa]) : ['Shahmama', 'شهمامه'],
            );
          };
        goal();
        if (!next())
          g.ui.toast(
            ['The flame', 'شعله'],
            [
              'Hold Space to shield it with your hand. The ring shows where a gust comes from. Walk two steps the other way, and your back keeps the wind off.',
              '{Space} را بگیر تا دستت پیش شعله باشد. حلقه نشان می‌دهد که باد از کجا می‌آید: دو قدم از آن طرف دور برو، پشتت باد را می‌گیرد.',
            ],
          );
        const use = 'flame-use';
        g.interact.add({
          id: use,
          pos: () => (dead ? back() : next() < WHO.length ? vec(place(m, next())) : new THREE.Vector3(0, -999, 0)),
          r: 2.7,
          label: ['Light the lamp', 'چراغ را روشن کن'],
          priority: 9,
          enabled: () => light < 0 && (dead ? !w.blowing : next() < WHO.length),
          run: () => {
            light = dead ? 1.1 : 1.5;
            turn(m, dead ? back() : vec(place(m, next())));
            g.audio.play('sickle', { pos: P.position, vol: 0.25, rate: 1.9 });
            if (!dead) {
              const q = WHO[next()],
                n = m.people.get(q.id);
              if (n && q.id === 'guest' && !lamps.has('guest')) {
                const l = lantern(m, n, 0.1);
                l.k = 0;
                lamps.set('guest', l);
                g.audio.play('cloth', { pos: P.position });
              }
            }
          },
        });
        m.after(() => g.interact.remove(use), true);
        m.each(() => {
          const o = g.interact.current;
          if (o?.id === use) o.label = dead ? ['Light the flame', 'شعله را روشن کن'] : (WHO[next()]?.key ?? ['Light the lamp', 'چراغ را روشن کن']);
        });
        await m.until((dt) => {
          const p = P.position,
            n = L.near(p.x, p.z, s, 90, 90);
          if (n.off < 25) s = n.s;
          const V = Math.hypot(P.velocity.x, P.velocity.z),
            f = s / L.len;
          w.calm = f < 0.5 ? [7.5, 11] : [6, 9];
          w.blow = f < 0.3 ? [2.4, 3.4] : [3, 4.4];
          /* a gust begins, and in the second half some of them turn */ if (w.blowing !== was) {
            was = w.blowing;
            if (was) {
              ear.show(Math.atan2(-w.dir.x, -w.dir.y), 0.4, 2.8);
              {
                const [a, f] = where(P.camera.yaw, Math.atan2(-w.dir.x, -w.dir.y));
                told = [`Wind, ${a}`, `باد ${f}`];
              }
              veer = f > 0.35 && Math.random() < 0.4 ? 2.4 : -1;
            } else told = null;
            if (!dead) goal();
          }
          if (veer > 0 && (veer -= dt) <= 0 && w.blowing) {
            const y = Math.atan2(w.dir.x, w.dir.y) + (Math.random() < 0.5 ? -1.4 : 1.4);
            w.dir.set(Math.sin(y), Math.cos(y));
            ear.show(y + Math.PI, 0.4, 2.2);
            {
              const [a, f] = where(P.camera.yaw, y + Math.PI);
              told = [`The wind is turning: now ${a}`, `باد دور خورد: حالا ${f}`];
            }
            if (!dead) goal();
          }
          const hold = g.input.down('Space') && !dead;
          fl.hand = Math.max(0, Math.min(1, fl.hand + (hold || light > 0 ? dt : -dt) * 5));
          P.mount = dead ? null : hold || light > 0 ? SLOW : CARE;
          fl.wind.x = w.dir.x * w.s;
          fl.wind.y = w.dir.y * w.s;
          const dot = Math.sin(P.yaw) * w.dir.x + Math.cos(P.yaw) * w.dir.y,
            body = THREE.MathUtils.smoothstep(dot, 0.3, 0.8) * 0.96,
            open = w.s * (1 - body) * (1 - 0.6 * fl.hand);
          m.data.open = open;
          const lose = open * 0.5 + Math.max(0, V - 3.4) * 0.075;
          if (!dead && light < 0) {
            fl.k = Math.max(0, Math.min(1, fl.k + (lose > 0.03 ? -lose : 0.2) * dt));
            g.ui.meter(
              open > 0.25
                ? hold
                  ? ['Your hand alone is not enough. Walk with the wind!', 'تنها دست بس نیست. همرای باد برو!']
                  : ['The wind is taking the flame. Walk with the wind!', 'باد شعله را می‌برد. همرای باد برو!']
                : w.s > 0.4
                  ? ['Your back keeps the wind off the flame', 'بین باد و شعله ایستاده‌ای']
                  : V > 3.7
                    ? ['The flame gets thin when you hurry', 'وقتی تیز می‌روی، شعله کم می‌شود']
                    : fl.k > 0.8
                      ? ['The flame is steady', 'شعله آرام می‌سوزد']
                      : ['The flame is coming back', 'شعله پس جان می‌گیرد'],
              fl.k,
            );
            if (fl.k <= 0) {
              dead = true;
              g.ui.meter(null);
              g.audio.play('swing', { vol: 0.3, rate: 0.6 });
              goal();
              m.chat([
                next()
                  ? [WHO[next() - 1].name, ...WHO[next() - 1].out]
                  : [Z, "Come back. Salsal's lamps are still burning.", 'پس بیا. چراغ‌های صلصال هنوز می‌سوزد.'],
              ]);
              said++;
            }
          }
          if (light > 0 && (light -= dt) <= 0) {
            light = -1;
            if (dead) {
              dead = false;
              fl.k = 1;
              g.audio.play('chime', { vol: 0.25 });
              goal();
            } else {
              const q = WHO[next()],
                l = lamps.get(q.id);
              if (l) {
                let k = 0;
                m.each((d) => {
                  if (k < 1 && m.people.has(q.id)) l.k = k = Math.min(1, k + d * 1.6);
                });
              }
              fl.k = 1;
              m.data.lit++;
              m.data.gone = m.data.lit * 200;
              v.want = m.data.lit;
              g.audio.play('chime', { vol: 0.35 });
              m.chat(q.on);
              told = null;
              goal();
            }
          }
          return !dead && next() >= WHO.length && Math.hypot(p.x - end.x, p.z - end.z) < 7;
        });
        void said;
        g.ui.unmark('goal');
        g.ui.meter(null);
        m.data.gone = 2000;
      },
    },
    {
      id: 'her',
      back: (m) => {
        night(m, WHO.length);
        m.put(spot(m.g, 'small_base'));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          v = m.data.valley as Valley,
          e = spot(g, 'small_base'),
          Y = e.yaw,
          w = m.data.wind as Gusts;
        await m.guard(g.ui.fade(1, 0.6));
        g.ui.hush();
        g.ui.objective(null);
        (m.data.flame as Flame | undefined)?.end();
        m.data.flame = null;
        P.mount = null;
        w.calm = [60, 90];
        w.turns = null;
        w.lit = 0.2;
        g.audio.music(null);
        for (const k of [...m.people.keys()]) {
          m.people.get(k)!.remove();
          m.people.delete(k);
        }
        for (const l of (m.data.lamps as Map<string, Lantern>).values()) l.end();
        v.now(WHO.length);
        /* r: to the right of somebody who looks out of the niche, f: towards him */ const out = Y + Math.PI,
          q = (r: number, f: number, yaw = 0) => ground(m, e.x - Math.cos(out) * r + Math.sin(out) * f, e.z + Math.sin(out) * r + Math.cos(out) * f, out + yaw);
        const b = m.person('bibi', 'woman_a', G, q(0, 0), { anim: SIT, look: 5 }),
          z = m.person('zahra', 'woman_a', Z, q(1.35, 0.1, 0.4)),
          s = m.person('basir', 'boy', B, q(2.1, 0.9, 1)),
          k = m.person('kaka', 'elder_man', K, q(-3.2, 4.2, 2.5)),
          more: [string, NpcModel, string, number, number, number, number][] = [
            ['omid', 'boy', O, 1, -1.5, 0.35, -0.5],
            ['farid', 'man_a', F, 2, -2.4, 0.2, -0.7],
            ['nilofar', 'woman_b', L2, 0, 2.9, 0, 0.6],
            ['shir', 'man_c', S, 1, -3.2, -0.5, -0.5],
            ['guest', 'man_b', W, 5, 4.3, 0.9, 0.9],
          ];
        const all = more.map(([id, mo, name, look, r, f, y]) => m.person(id, mo, name, q(r, f, y), { look }));
        all.forEach((n) => lantern(m, n, n.name === O ? -0.12 : 0.1));
        crutch(m, all[1]);
        const me = q(0.15, 1.75, Math.PI);
        P.teleport(me.x, me.z, me.yaw, me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null));
        m.after(gelim(g, q(0, 0.75), 1.5, 1.1));
        const prop = (o: THREE.Object3D, r: number, f: number, up: number, yaw: number) => {
          const p = q(r, f);
          o.position.set(p.x, p.y + up, p.z);
          o.rotation.y = out + yaw;
          g.scene.add(o);
          g.engine.adopt(o);
          m.after(() => o.removeFromParent());
          return o;
        };
        const one = prop(relic(), 0.21, 0.78, 0.045, 0),
          two2 = prop(relic(), -0.12, 0.78, 0.045, 0),
          cloth = prop(bundle(), -0.14, 0.62, 0.09, 0.4);
        prop(chella(), 0.5, 1.14, 0.034, 0.6);
        for (const [o, sx] of [
          [one, 0.8],
          [two2, -0.8],
        ] as [THREE.Object3D, number][]) {
          o.rotation.set(-Math.PI / 2 + 0.05, 0, out + Math.PI, 'YXZ');
          o.rotation.set(-Math.PI / 2 + 0.05, out + Math.PI, 0, 'YXZ');
          o.scale.set(sx, 0.8, 0.8);
        }
        two2.visible = false;
        const c0 = new Clay(m),
          lp = q(0.05, 1.12);
        c0.o.position.set(lp.x, lp.y + 0.03, lp.z);
        c0.o.rotation.y = out;
        g.scene.add(c0.o);
        const side = [-0.75, 0.8].map((r, i) => {
          const c = new Clay(m),
            p = q(r, 0.55 + i * 0.2);
          c.o.position.set(p.x, p.y + 0.004, p.z);
          g.scene.add(c.o);
          return c;
        });
        let spread = 0;
        m.each(() => {
          c0.burn(1);
          side.forEach((c, i) => c.burn(Math.max(0, Math.min(1, spread * 2 - i))));
        }, true);
        const beam = g.heritage.lantern(true);
        m.after(() => g.heritage.lantern(false));
        const at = (p: { position: V3; yaw: number } | null, az = 0.5, d = 1.1, h = 1.6) => {
          if (!beam) return;
          if (!p) {
            beam.pos.set(lp.x, lp.y + 0.8, lp.z);
            beam.k = 0.75;
          } else {
            beam.pos.set(p.position.x + Math.sin(p.yaw + az) * d, p.position.y + h, p.position.z + Math.cos(p.yaw + az) * d);
            beam.k = 0.5;
          }
        };
        at(null);
        face(m, b);
        for (const n of [z, s, ...all]) n.faceTo(vec(q(0, 0.7)));
        await m.wait(0.6);
        void g.ui.fade(0, 0.8);
        g.audio.music('explore');
        const on =
            (p: { position: V3; yaw: number }, az: number, d = 1.9, h = 1.55, look = 1.42) =>
            () =>
              m.shot(() => p.position, p.yaw, { az, d, h, look, fov: 38 }),
          low = two(
            m,
            () => P.position,
            () => b.position,
            true,
          ),
          hands = (d = 1): ReturnType<Run['shot']> => {
            const a = q(-0.55 * d, 1.55 * d),
              t = q(0.04, 0.72);
            return {
              from: [a.x, a.y + 0.95 * d, a.z],
              to: [a.x * 0.8 + t.x * 0.2, a.y + 0.82 * d, a.z * 0.8 + t.z * 0.2],
              look: [t.x, t.y + 0.06, t.z],
              fov: 36,
              dur: 8,
              ease: 'linear',
            };
          };
        const wide = q(-4.2, 6.4),
          eye = q(0.2, 0.4);
        const ball = snowball();
        let free: (() => void) | null = null;
        const k2: { n: Npc | null } = { n: null };
        await m.scene([
          {
            cam: {
              from: [wide.x, wide.y + 2.6, wide.z],
              to: [wide.x * 0.9 + eye.x * 0.1, wide.y + 2.2, wide.z * 0.9 + eye.z * 0.1],
              look: [eye.x, eye.y + 1.1, eye.z],
              fov: 46,
              dur: 8,
              ease: 'linear',
            },
            who: G,
            text: 'Bring the light closer. I want to see the two hands together.',
            dari: 'روشنی را نزدیک بیار. می‌خواهم هر دو دست را یکجا ببینم.',
            secs: 5,
          },
          {
            cam: low.b,
            who: G,
            text: 'I was eight. I hid it up there so that nobody could sell it.',
            dari: 'هشت ساله بودم. آن بالا پنهانش کردم که کسی فروخته نتواند.',
            secs: 5.2,
            do: () => at(b, 0.5, 1.1, 1.15),
          },
          {
            cam: low.a,
            who: N,
            text: 'And in fifty years you never told anybody where it was?',
            dari: 'و در پنجاه سال به هیچ‌کس نگفتین کجاست؟',
            secs: 3,
            do: () => at(P, -0.5, 1.1, 1.25),
          },
          {
            cam: low.b,
            who: G,
            text: 'Nobody asked me about it. They only asked about the price.',
            dari: 'هیچ‌کس از خودش پرسان نکرد. همه فقط قیمتش را پرسان کردند.',
            secs: 4.4,
            do: () => at(b, 0.5, 1.1, 1.15),
          },
          {
            cam: hands(),
            secs: 4.6,
            do: () => {
              at(null);
              cloth.visible = false;
              two2.visible = true;
              g.audio.play('cloth', { vol: 0.8 });
              g.audio.play('sherd', { vol: 0.6 });
            },
          },
          {
            cam: on(z, 0.4),
            who: Z,
            text: 'Look at the painting. Salsal is giving Shahmama his lamp.',
            dari: 'نقاشی را ببینین. صلصال چراغ خود را به شهمامه می‌دهد.',
            secs: 3,
            do: () => at(z),
          },
          {
            cam: on(s, -0.4, 1.8, 1.2, 1.05),
            who: B,
            text: "Or she's giving it to him!",
            dari: 'یا شهمامه به دست او می‌دهد!',
            secs: 2.8,
            do: () => at(s, 0.5, 1.1, 1.4),
          },
          {
            cam: () => m.shot(() => k2.n!.position, k2.n!.yaw, { az: 0.45, d: 2.1, h: 1.6, look: 1.42, fov: 38 }),
            who: K,
            text: 'Gul.',
            dari: 'گل.',
            secs: 2.6,
            do: () => {
              const p = q(-1.7, 2.1, 2.5);
              k.remove();
              m.people.delete('kaka');
              const n = m.person('kaka', 'elder_man', K, p);
              k2.n = n;
              n.faceTo(b.position);
              n.yaw = Math.atan2(b.position.x - p.x, b.position.z - p.z);
              (n as unknown as { root: THREE.Object3D }).root.add(ball);
              free = holding(n, ball);
              at(n);
            },
          },
          {
            cam: low.b,
            who: G,
            text: "Qurban. You've got old.",
            dari: 'قربان. پیر شده‌ای.',
            secs: 3.2,
            do: () => {
              b.faceTo(k2.n!.position);
              at(b, 0.2, 1.1, 1.15);
            },
          },
          {
            cam: () => m.shot(() => k2.n!.position, k2.n!.yaw, { az: -0.45, d: 1.6, h: 1.6, look: 1.36, fov: 38 }),
            who: K,
            text: "I brought you a snowball. This time there's no stone in it.",
            dari: 'برت یک گلوله برفی آورده‌ام. این بار سنگ ندارد.',
            secs: 4.6,
            do: () => at(k2.n!),
          },
          { cam: low.b, who: G, text: 'Give it to me.', dari: 'بدهش.', secs: 2.4, do: () => at(b, 0.2, 1.1, 1.15) },
          {
            cam: {
              from: [wide.x, wide.y + 2.6, wide.z],
              to: [wide.x, wide.y + 2.7, wide.z],
              look: [eye.x, eye.y + 1.1, eye.z],
              fov: 44,
              dur: 4,
              ease: 'linear',
            },
            secs: 2.4,
            do: () => {
              at(null);
              free?.();
              ball.removeFromParent();
              g.audio.play('step_gravel', { vol: 0.8, rate: 1.7 });
              g.audio.play('thud', { vol: 0.25, rate: 1.6 });
            },
          },
          {
            cam: () => m.shot(() => k2.n!.position, k2.n!.yaw, { az: 0.4, d: 1.7, h: 1.6, look: 1.42, fov: 36 }),
            who: K,
            text: 'Now we are even.',
            dari: 'حالا برابر شدیم.',
            secs: 3.2,
            do: () => at(k2.n!),
          },
          { cam: low.a, who: N, text: 'Khala, where shall I put the lamp?', dari: 'خاله، چراغ را کجا بمانم؟', secs: 3, do: () => at(P, -0.5, 1.1, 1.25) },
          {
            cam: low.b,
            who: G,
            text: 'At her feet. And one more for everybody who comes late.',
            dari: 'پیش پایش. و یکی دیگر برای هر کس که ناوقت می‌آید.',
            secs: 5.2,
            do: () => {
              b.faceTo(P.position);
              at(b, 0.5, 1.1, 1.15);
              spread = 1;
            },
          },
        ]);
        m.still();
        g.audio.music('finale');
        await lights(m, v, z);
      },
    },
  ],
};
/** The last picture: both niches, the way between them, and every roof of the valley. */
async function lights(m: Run, v: Valley, z: Npc) {
  const g = m.g,
    W = g.world,
    big = W.j.cliff.big,
    small = W.j.cliff.small,
    y = (x: number, q: number) => W.heightAt(x, q),
    a = glow(m, big.x + 3, y(big.x, big.z + 14) + 9, big.z + 6, 46),
    b = glow(m, small.x + 1, y(small.x, small.z + 10) + 7, small.z + 4, 34);
  let t = 0;
  m.each((dt) => {
    t += dt;
    a.opacity = 0.34 * Math.min(1, t / 6) * (0.94 + 0.06 * Math.sin(t * 5));
    b.opacity = 0.4 * Math.min(1, t / 2.5) * (0.94 + 0.06 * Math.sin(t * 6.1));
  }, true);
  v.want = WHO.length + 5;
  void z;
  const up = (x: number, q: number, h: number): [number, number, number] => [x, y(x, q) + h, q];
  await m.scene([
    {
      cam: {
        from: up(small.x - 6, small.z + 46, 6),
        to: up(small.x - 40, small.z + 120, 30),
        look: [small.x, y(small.x, small.z + 10) + 12, small.z],
        lookTo: [small.x - 90, y(small.x, small.z + 10) + 14, small.z + 10],
        fov: 52,
        dur: 10,
        ease: 'inout',
      },
      secs: 9,
    },
    {
      who: Z,
      text: "People say that Salsal's name means: the light shines through the universe.",
      dari: 'مردم می‌گویند معنای نام صلصال این است: روشنی از تمام جهان می‌تابد.',
      secs: 6,
      cam: { from: up(-560, -430, 60), to: up(-600, -330, 86), look: [-610, 70, -830], fov: 62, dur: 20, ease: 'linear' },
    },
    {
      who: K,
      text: 'Tonight it shines as far as my tea house. That is enough for me.',
      dari: 'امشب تا چایخانه مه می‌تابد. همین برای مه بس است.',
      secs: 5.4,
      cam: { from: up(-590, -360, 80), to: up(-640, -200, 118), look: [-600, 62, -820], fov: 60, dur: 16, ease: 'linear' },
    },
    {
      secs: 8.5,
      cam: { from: up(-420, -1010, 24), to: up(-400, -1060, 46), look: [-520, 20, -300], lookTo: [-480, 0, 200], fov: 60, dur: 11, ease: 'linear' },
    },
  ]);
  m.still();
  await m.guard(g.ui.fade(1, 1.6));
}
