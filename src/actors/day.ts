import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import { low, type Person } from './person';
import { pickLine, WHO } from './lines';
import { shared } from './shared';
import { Kin, kinFa } from './kin';
import { about, remark } from './remarks';
import { rugs } from '../world/nature';
import { Hands, V } from '../game/life/hands';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Pair } from '../core/read';
import { here } from '../city';
import { curve } from '../city/life';

const R = Math.random,
  pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
/** How busy the street is by the hour, in the bazaar and outside it. */
const TOWN: [number, number][] = [
  [0, 0.05],
  [4, 0.08],
  [5.5, 0.35],
  [7, 0.8],
  [8.5, 1.25],
  [12, 1.2],
  [13, 0.9],
  [15, 0.95],
  [17, 1.15],
  [18.5, 0.85],
  [20, 0.28],
  [21, 0.1],
  [22, 0.06],
  [24, 0.05],
];
const LAND: [number, number][] = [
  [0, 0.04],
  [5, 0.35],
  [7, 0.75],
  [12, 0.5],
  [14, 0.4],
  [17, 0.75],
  [19, 0.6],
  [21, 0.12],
  [24, 0.04],
];
const MEN = [
    'Karim',
    'Nabi',
    'Hamid',
    'Yasin',
    'Latif',
    'Rahim',
    'Anwar',
    'Sabir',
    'Jawad',
    'Zaman',
    'Esmat',
    'Qasim',
    'Habib',
    'Naim',
    'Daud',
    'Baba Sher',
    'Baba Gul',
    'Baba Ewaz',
    'Baba Juma',
    'Baba Nur',
  ],
  BOYS = ['Omid', 'Farid', 'Samim', 'Navid', 'Belal'];
/** Two people talking to each other, overheard in passing. */
const OVERHEARD: [Pair, Pair][] = [
  [
    ['Did it rain at your place?', 'طرف شما باران شد؟'],
    ['Only a few drops.', 'فقط چند قطره.'],
  ],
  [
    ['How much are the potatoes?', 'کچالو چند است؟'],
    ['Same as yesterday.', 'همو نرخ دیروز.'],
  ],
  [
    ['My cousin is in Kabul now.', 'بچه کاکایم حالا در کابل است.'],
    ["Mine too. Everybody's going to Kabul.", 'از مه هم. همه کابل می‌روند.'],
  ],
  [
    ['The bus was late again.', 'بس باز ناوقت آمد.'],
    ["It's late every day.", 'هر روز ناوقت می‌آید.'],
  ],
  [
    ['Is the tea ready?', 'چای تیار است؟'],
    ["Yes, it's ready. Sit down.", 'بلی، تیار است. بشین.'],
  ],
  [
    ['Your donkey was in my clover again.', 'خرت باز در رشقه مه بود.'],
    ["Forgive me. I'll tie him up.", 'ببخش. بسته‌اش می‌کنم.'],
  ],
  [
    ['Shall we go to the river on Friday?', 'روز جمعه لب دریا برویم؟'],
    ["Good. I'll bring the tea.", 'خوب است. چای را مه می‌آورم.'],
  ],
  [
    ["How's your back?", 'کمرت چطور است؟'],
    ['Better, thank God.', 'شکر، بهتر است.'],
  ],
  [
    ['Is the road over the pass open?', 'راه کوتل باز است؟'],
    ["Yes, but it's bad. Drive slowly.", 'باز است، مگر خراب است. آهسته بران.'],
  ],
];
/** Gates of the real schools (src/ui/places.ts, world/town/places/list.ts). */
export const SCHOOLS: { x: number; z: number; girls: boolean; /** before the school door */ to?: [number, number] }[] = [
  { x: -787.5, z: -359.5, girls: true, to: [-793, -372] },
  { x: 571, z: 1322, girls: true },
  { x: 1364, z: -48, girls: false },
  { x: 617, z: -648, girls: false },
  { x: -106, z: 1755, girls: false },
];
/** Families sit here in the evening: centre and spread. */
const PARKS: [number, number, number][] = [
  [-289, 1438, 11],
  [122, 374, 12],
];

/** Said to somebody who has helped. */
const THANKS: Record<string, Pair[]> = {
  lift: [
    ["You helped me with the shutter. I haven't forgotten.", 'با دروازه دکان کمکم کردی. یادم نرفته.'],
    ['The shutter still sticks sometimes. Thank you again.', 'دروازه هنوز گاهی بند می‌ماند. باز هم تشکر.'],
  ],
  load: [
    ['You picked up my load that day. Thank you.', 'آن روز بارم را بالا کردی. تشکر.'],
    ["Look, today I'm holding it with both hands.", 'ببین، امروز با هر دو دست گرفته‌ام.'],
  ],
};
/** A school satchel: a soft sack with a pocket, a flap, a grip and two straps over the shoulders. Its back lies at +z against the child, whose chest is `deep` metres before it. */
function satchel(deep: number) {
  const P: number[] = [],
    C: number[] = [],
    add = (g: THREE.BufferGeometry, t: number) => {
      const q = g.index ? g.toNonIndexed() : g,
        p = q.attributes.position;
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        /* worn and dusty towards the bottom */ const d = t * (0.82 + 0.18 * THREE.MathUtils.clamp((p.getY(i) + 0.17) / 0.12, 0, 1));
        C.push(d, d, d);
      }
    };
  const pad = (w: number, h: number, d: number, sag: number) => {
    const g = new THREE.SphereGeometry(1, 20, 14),
      p = g.attributes.position,
      f = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k;
    for (let i = 0; i < p.count; i++) {
      const x = f(p.getX(i), 0.42),
        y = f(p.getY(i), 0.42),
        z = f(p.getZ(i), 0.6);
      p.setXYZ(i, (x * w * (1 - 0.07 * y)) / 2, (y * h) / 2, (z * d * (1 - sag * y)) / 2);
    }
    return g;
  };
  add(pad(0.25, 0.33, 0.13, 0.22), 1);
  add(pad(0.19, 0.14, 0.05, 0.1).translate(0, -0.07, -0.068), 0.86);
  add(pad(0.255, 0.1, 0.125, 0).translate(0, 0.12, -0.006), 0.74);
  const tube = (l: [number, number, number][], r: number, t: number) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((v) => new THREE.Vector3(...v))), 16, r, 5);
    add(g, t);
  };
  tube(
    [
      [-0.035, 0.155, 0.02],
      [-0.02, 0.195, 0.02],
      [0.02, 0.195, 0.02],
      [0.035, 0.155, 0.02],
    ],
    0.006,
    0.5,
  );
  for (const s of [-1, 1])
    tube(
      [
        [s * 0.07, 0.14, 0.05],
        [s * 0.085, 0.195, deep * 0.4],
        [s * 0.095, 0.175, deep * 0.77],
        [s * 0.105, 0.08, deep],
        [s * 0.125, -0.03, deep * 0.9],
        [s * 0.145, -0.09, deep * 0.56],
        [s * 0.1, -0.13, 0.05],
      ],
      0.009,
      0.55,
    );
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const m = mergeVertices(b);
  m.computeVertexNormals();
  return m;
}
/** What the times do to people's words (game/town). */
export interface Mood {
  line(role: string, h: number): Pair;
  talk: [Pair, Pair][];
  /** nobody speaks to anybody here just now */ hush(): boolean;
}
/** What the hour does to the street, and what people remember about the player. */
export class Day {
  /** null: the usual talk */ mood: Mood | null = null;
  /** People already here for the activities. */ others = 0;
  on = false;
  mem: Record<string, number> = {};
  quiet = () => false;
  gift: ((name: string) => void) | null = null;
  changed: () => void = () => {};
  private t = 1;
  private rung = 0;
  private said = 8;
  private heard = 12;
  private met: { a: Soul; b: Soul; t: number }[] = [];
  private cool = new Map<string, number>();
  private fam: { i: number; people: Person[]; mats: THREE.Object3D[] } | null = null;
  /** for boys and for girls */ private bag: THREE.BufferGeometry[];
  private bagMat = [0x2f4a6b, 0x7a2f33, 0x3d5a40].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, vertexColors: true }));
  /** what stayed in mind: the last thing the player did for or to somebody */ deeds: Record<string, string> = {};
  private last = -1;
  kin: Kin;
  /** when he last sat on something, what it was, and when he drove fast past people */ rode = -1e9;
  ridden = '';
  raced = -1e9;
  /** how many people think well of him */ good = 0;
  constructor(
    private g: Game,
    readonly amb: Ambient,
    private spawn: (m: NpcModel, x: number, z: number, yaw: number) => Person,
  ) {
    this.bag = [satchel(0.285), satchel(0.245)];
    this.kin = new Kin(amb.folk, (m, k) => MEN[m * 5 + (k % 5)]);
    g.on('npc:hit', (e) => {
      if (this.on) this.wrong(e.npc as Person);
    });
  }
  get hour() {
    return this.g.sky.time;
  }
  /** People wanted, from the shops near by. */
  want(shop: number, urb: number) {
    const h = this.hour;
    if (this.amb.folk.week.order?.crowd(h) === 0) return 0;
    return Math.max(this.late() ? 0 : 2, 38 * Math.min(1, shop / 14) * curve(TOWN, h) * this.amb.folk.week.crowd(h) + (3 + 3 * urb) * curve(LAND, h) - this.others);
  }
  start(mem: Record<string, number>, deeds: Record<string, string> = {}) {
    this.mem = mem;
    this.deeds = deeds;
    this.last = -1;
    this.on = true;
    this.amb.folk.start();
    /* older saves know keepers by number */ const L = (this.g.world as unknown as { shops?: { x: number; z: number }[] }).shops ?? [];
    for (const k of Object.keys(mem)) {
      const m = /^shop1(\d{5})$/.exec(k),
        u = m && L[+m[1]];
      if (!m) continue;
      if (u) mem[`k${Math.round(u.x)},${Math.round(u.z)}`] ??= mem[k];
      delete mem[k];
    }
  }
  end() {
    this.on = false;
    this.met = [];
    this.clearFamilies();
    this.amb.folk.end();
  }

  // ---- memory ----
  key(p: Person) {
    const s = this.amb.souls.find((q) => q.p === p),
      f = s && this.amb.folk.front(s);
    if (s?.key) return s.key;
    if (f) return this.amb.folk.key(f);
    return s && s.b >= 0 ? 'shop' + s.b : p.who;
  }
  name(p: Person, s?: Soul) {
    if (p.model.startsWith('woman')) return p.girl ? (s?.goal ? 'Student' : 'Girl') : 'Neighbour';
    const [m, t] = p.who.split(':'),
      i = ['man_a', 'man_b', 'man_c', 'elder_man'].indexOf(m),
      f = s && this.amb.folk.front(s);
    if (f || s?.title) return `${MEN[i * 5 + (+t % 5)]}, ${f ? this.amb.folk.trade(f) : s!.title}`;
    if (s && s.b >= 0) return `${MEN[(s.b * 7) % 15]}, shopkeeper`;
    return m === 'boy' ? BOYS[+t] : i < 0 ? 'Passer-by' : MEN[i * 5 + (+t % 5)];
  }
  feel(p: Person) {
    return this.mem[this.key(p)] ?? 0;
  }
  turn(p: Person, n: number) {
    const k = this.key(p);
    if (!k) return;
    this.mem[k] = Math.max(-4, Math.min(6, (this.mem[k] ?? 0) + n));
    if (!this.mem[k]) delete this.mem[k];
    this.changed();
  }
  /** What somebody will speak of next time. */
  note(p: Person, deed: string) {
    const k = this.key(p);
    if (k) {
      this.deeds[k] = deed;
      this.spread(k, deed);
      this.changed();
    }
  }
  /** Word goes round: his people think a little better or worse of the player too, and know why. */
  private spread(k: string, deed: string) {
    const bad = !THANKS[deed],
      me = this.kin.of(k);
    for (const t of me) {
      const back = this.kin.of(t.to.key).find((q) => q.to.key === k);
      if (!back) continue;
      const v = this.mem[t.to.key] ?? 0,
        n = Math.max(-2, Math.min(4, v + (bad ? -1 : 1)));
      if (bad ? n < v : n > v) this.mem[t.to.key] = n;
      if (!this.mem[t.to.key]) delete this.mem[t.to.key];
      if (!this.deeds[t.to.key]) this.deeds[t.to.key] = `kin:${bad ? 0 : 1}:${deed}:${back.they} ${back.to.name}`;
    }
  }
  /** What he has heard from his people about the player; said once. */
  private heardOf(p: Person): Pair | null {
    const d = this.deeds[this.key(p)];
    if (!d?.startsWith('kin:')) return null;
    const [, good, deed, who] = d.split(':');
    this.forget(p);
    this.changed();
    const fa = kinFa(who);
    return good === '1'
      ? deed === 'load'
        ? [`You picked up the load for my ${who}. God bless you.`, `بار ${fa} را بالا کردی. خیر ببینی.`]
        : [`You helped my ${who} with his shutter. God bless you.`, `با دروازه دکان ${fa} کمک کردی. خیر ببینی.`]
      : deed === 'car'
        ? [`You hit my ${who} with your car. He told me everything.`, `${fa} را با موتر زدی. همه گپ را برم گفت.`]
        : [`You hit my ${who}. I know about it.`, `${fa} را زدی. مه خبر دارم.`];
  }
  private wrong(p: Person) {
    const P = this.g.player;
    if (!p.ambient || p.hostile || p.position.distanceTo(P.position) > (P.state === 'vehicle' ? 7 : 3.2)) return;
    const k = 'hit' + this.key(p);
    if ((this.cool.get(k) ?? 0) > this.g.time) return;
    this.cool.set(k, this.g.time + 6);
    this.turn(p, -2);
    this.note(p, P.state === 'vehicle' ? 'car' : 'hit');
    for (const s of this.amb.souls) if (s.p !== p && s.b >= 0 && s.p.position.distanceTo(p.position) < 14) this.turn(s.p, -1);
  }
  private forget(p: Person) {
    delete this.deeds[this.key(p)];
  }
  /** A night's sleep takes a little off every grudge; the last bit stays until he has said sorry. */
  private night() {
    const h = this.hour;
    if (this.last >= 0 && (h < this.last - 6 || (this.last < 5 && h >= 5 && h < 12))) for (const k in this.mem) if (this.mem[k] < -1) this.mem[k]++;
    this.last = h;
  }
  label(p: Person | null): Pair {
    return p && this.on && this.feel(p) < 0 ? ['Say sorry', 'بخشش بخواه'] : ['Greet', 'سلام بده'];
  }
  /** What somebody answers, by the hour and by what they remember. */
  answer(p: Person, role: string): [string, Pair] {
    const s = this.amb.souls.find((q) => q.p === p),
      f = this.feel(p),
      h = this.hour,
      who = this.name(p, s) || WHO[role];
    const told = this.heardOf(p),
      deed = this.deeds[this.key(p)];
    if (told && f >= 0) return [who, told];
    if (f < 0) {
      this.turn(p, 1);
      if (f === -1) this.forget(p);
      return [
        who,
        told ??
          (f <= -2
            ? deed === 'car' && R() < 0.5
              ? ['You hit me with your car. My leg still hurts.', 'مرا با موتر زدی. پایم هنوز درد می‌کند.']
              : ["I remember you. Sorry isn't enough.", 'تو یادم استی. به یک ببخشید نمی‌شود.']
            : ['All right. I forgive you.', 'خیر است. بخشیدمت.']),
      ];
    }
    const k = 'day' + this.key(p);
    if ((this.cool.get(k) ?? 0) <= this.g.time) {
      this.cool.set(k, this.g.time + 240);
      this.turn(p, 1);
      if (f === 3 && s && s.b >= 0) {
        this.gift?.(who);
        return [who, ["This is for you, my friend. No, I don't want any money.", 'این از تو، رفیق. نی، پیسه نمی‌گیرم.']];
      }
    }
    if (f > 0 && THANKS[deed] && R() < 0.6) return [who, pick(THANKS[deed])];
    if (this.mood) return [who, this.mood.line(role, h)];
    const kin = s && s.b >= 1e5 ? this.kin.of(this.key(p)) : [];
    if (kin.length && R() < 0.22) {
      const t = pick(kin);
      return [who, about(t.they, t.to.name)];
    }
    const seen = R() < 0.4 ? remark(this.g, s ?? ({ p, job: 'walk' } as Soul), this) : null;
    if (seen) return [who, seen];
    if (R() < 0.35)
      return [
        who,
        h < 10
          ? ['Good morning.', 'صبح بخیر.']
          : h > 18.5
            ? ['Good evening.', 'شام بخیر.']
            : f > 1
              ? ['My friend! How are you?', 'رفیقم! چطور استی؟']
              : ['Peace be upon you.', 'سلام علیکم.'],
      ];
    return [who, pickLine(role)];
  }

  // ---- work in the fields ----
  /** Somebody is out in the fields at this hour and in this season. */
  fields() {
    const h = this.hour,
      y = (this.g.sky as unknown as { look?: { crop?: number } }).look;
    return h > 5.4 && h < 18.2 && !(h > 11.9 && h < 13) && ((y?.crop ?? 1) > 0.25 || this.amb.folk.week.digging);
  }
  /** Noon: the spade lies beside him and he eats. Evening: home with the spade on his shoulder. True when that takes his time. */
  farmer(s: Soul, dt: number) {
    const h = this.hour,
      p = s.p,
      M = this.amb.folk.meals,
      noon = h > 12 + p.seed * 0.3 && h < 12.8 + p.seed * 0.3;
    if (noon) {
      if (!s.ate) {
        if (s.gathers) s.gathers = 2;
        s.ate = true;
        p.stays = true;
        const o = p.held?.o;
        p.held = null;
        if (o) {
          o.rotation.set(0, 0.5, Math.PI / 2);
          o.position.set(0.5, 0.035, 0.75);
        }
        void p.play('sit_ground', { loop: true });
        M.eat(s, null);
      }
      return true;
    }
    if (s.gathers === 2) {
      M.done(s);
      s.gathers = 1;
      this.amb.folk.harvest.gather(s);
      return true;
    }
    if (s.ate && p.sat && !s.gathers) {
      M.done(s);
      void p.play(null);
      const o = p.root.children.find((q) => q.userData.spade);
      if (o) p.held = { o, k: 'shaft', off: new THREE.Matrix4() };
      s.t = 5;
      return true;
    }
    if (h > 18.2 + p.seed * 0.6 || h < 5) {
      const o = p.held?.o ?? null;
      p.held = null;
      void p.play(null);
      this.amb.folk.stroll(s);
      if (o) shoulder(p, o);
      this.amb.folk.doors.send(s, 5, 90);
      return true;
    }
    void dt;
    return !!s.gathers;
  }

  // ---- who is born where ----
  /** Takes the place of the usual passer-by when the hour asks for somebody else. */
  birth(x: number, z: number, dx: number, dz: number, off: number, road: number, k: number, w: number, town: boolean): boolean {
    const h = this.hour,
      A = this.amb,
      along = Math.atan2(dx, dz),
      inward = Math.atan2(dz * Math.sign(off), -dx * Math.sign(off)),
      roll = R(),
      n = (f: (s: Soul) => boolean) => A.souls.filter(f).length;
    const school = here.core && this.amb.folk.week.school && ((h > 6.6 && h < 8.3) || (h > 11.7 && h < 13.1));
    if (school && h < 8.1 && roll > 0.6 && this.leaves(x, z)) return true;
    if (school && roll < 0.42 && n((s) => !!s.goal) < 7) {
      const girls = R() < 0.4,
        to = SCHOOLS.filter((q) => q.girls === girls).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      if (!to) return false;
      const s0 = Math.sign((to.x - x) * dx + (to.z - z) * dz) || 1,
        dir = (h > 10 ? -s0 : s0) as 1 | -1,
        goal = h > 10 ? { x: x - (to.x - x) * 9, z: z - (to.z - z) * 9 } : { x: to.x, z: to.z },
        c = 2 + Math.floor(R() * 3),
        sp = 1.25 + R() * 0.2,
        /* two and two, never quite in line */ row = (i: number) => (i >> 1) * 1.25 + (i % 2) * (0.15 + R() * 0.3);
      for (let i = 0; i < c; i++) {
        const b = row(i) * dir,
          o = (i % 2) * 0.62 * Math.sign(off),
          X = x - dx * b - dz * o,
          Z = z - dz * b + dx * o;
        if (A.parked(X, Z) || A.nav.inBuilding(X, Z, 0.3)) continue;
        const s = A.add('walk', girls ? 'woman_c' : 'boy', X, Z, 0, { road, k, dir, off: off + o, t: 200, goal, sp });
        s.p.yaw = along + (dir < 0 ? Math.PI : 0);
        this.satchel(s);
      }
      return true;
    }
    if (
      town &&
      h > 5.3 &&
      h < 9.6 &&
      roll < 0.55 &&
      [-1.5, -0.5, 0.5, 1.5].every((i) => A.offRoad(x + dx * i * 0.95, z + dz * i * 0.95)) &&
      !n((s) => s.job === 'wait')
    ) {
      for (let i = 0; i < 4; i++) {
        if (A.parked(x + dx * (i - 1.5) * 0.95, z + dz * (i - 1.5) * 0.95)) continue;
        const s = A.add(
          'wait',
          A.model(['man_a', 'man_b', 'man_c', 'elder_man']),
          x + dx * (i - 1.5) * 0.95,
          z + dz * (i - 1.5) * 0.95,
          inward + (R() - 0.5) * 0.5,
          { t: 400 },
        );
        if (i % 3) void s.p.play(low(), { loop: true });
        if (i < 3) {
          const o = new THREE.Mesh(A.props.spade, A.props.wood);
          o.rotation.set(0, 0.4 * (i - 1), Math.PI / 2);
          o.position.set(0.5, 0.035, 0.75);
          s.p.root.add(o);
        }
      }
      return true;
    }
    const F = A.folk,
      M = F.meals;
    if (R() < F.doors.out(h)) {
      const q = F.doors.near(x, z, 0, 45),
        P = this.g.player.position;
      if (q && Math.hypot(q.x - P.x, q.z - P.z) > 5) {
        const men = h < 7 || R() < 0.6,
          s = F.doors.exit(q, men ? A.model(['man_a', 'man_b', 'man_c', 'elder_man']) : A.model(['woman_a', 'woman_b', 'woman_c']));
        if (s) return true;
      }
    }
    // noon: a cloth on the ground, bread and tea
    if (town && here.core && h > 11.8 && h < 13.4 && roll < 0.5 && M.room) {
      const X = x - Math.sin(inward) * 0.9,
        Z = z - Math.cos(inward) * 0.9;
      if (
        A.offRoad(X, Z, 1.4) &&
        [0, 1, 2, 3, 4, 5].every((i) => !A.busyAt(X + Math.cos(i * 1.047) * 1.3, Z + Math.sin(i * 1.047) * 1.3, 0.4)) &&
        M.fits(X, Z, inward) &&
        !A.solid(X, Z) &&
        this.g.world.slopeAt(X, Z) < 0.1 &&
        !A.souls.some((s) => Math.hypot(s.p.position.x - X, s.p.position.z - Z) < 1.9)
      ) {
        const c = 4 + (R() < 0.45 ? 1 : 0),
          T = M.lay(X, Z, inward, c);
        for (let i = 0; i < c; i++) {
          const a = inward + 0.5 + (i * 6.283) / c,
            s = A.add('sit', A.model(['man_a', 'man_b', 'man_c', 'elder_man']), X + Math.sin(a) * 0.98, Z + Math.cos(a) * 0.98, a + Math.PI);
          void s.p.play('sit_ground', { loop: true });
          M.sit(T, s);
        }
        return true;
      }
    }
    if (h > 20.5 || h < 5) {
      if (roll < 0.7) return true;
    }
    return false;
  }
  /** A child comes out of a house near by with the satchel on the back and sets off for school. */
  private leaves(x: number, z: number) {
    const A = this.amb,
      D = A.folk.doors,
      q = D.near(x, z, 0, 45),
      P = this.g.player.position;
    if (!q || Math.hypot(q.x - P.x, q.z - P.z) < 5 || A.souls.filter((s) => s.goal).length > 11) return false;
    const girl = R() < 0.4,
      to = SCHOOLS.filter((c) => c.girls === girl).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0];
    if (!to) return false;
    const s = D.exit(q, girl ? 'woman_c' : 'boy', '', { goal: { x: to.x, z: to.z }, sp: 1.25 + R() * 0.25 });
    if (!s) return false;
    this.satchel(s);
    return true;
  }
  /** How far a school is from its road. */
  private offs(q: { x: number; z: number }) {
    return this.g.world.nearestRoad(q.x, q.z, 60)?.dist;
  }
  /** Near a school: groups of pupils on all roads to it in the morning, and out of the gate at noon. */
  private bell(P: THREE.Vector3) {
    const A = this.amb,
      h = this.hour,
      come = h > 6.7 && h < 7.95,
      go = h > 11.9 && h < 12.7;
    if (!here.core || !A.folk.week.school || (!come && !go)) return;
    if ((this.rung -= 0.4) > 0 && !A.fresh) return;
    this.rung = 1 + R() * 2.5;
    const q = SCHOOLS.find((c) => Math.hypot(c.x - P.x, c.z - P.z) < 95);
    if (!q || A.souls.filter((s) => s.bag).length > 15) return;
    const r = this.g.world.nearestRoad(q.x, q.z, 60);
    if (!r) return;
    const rx = r.road.p[r.k],
      rz = r.road.p[r.k + 2],
      f = 0.15 + R() * 0.75,
      mx = rx + (q.x - rx) * f,
      mz = rz + (q.z - rz) * f;
    /* the player has just come here: some are already between road and gate */ const o =
      A.fresh && come && r.dist > 20 && Math.hypot(mx - P.x, mz - P.z) > 6 && A.nav.open(mx, mz, q.x, q.z, P.y)
        ? { x: mx, z: mz, yaw: Math.atan2(q.x - rx, q.z - rz), road: r.index, k: r.k, dir: 1 as const, off: this.amb.lane(r.road) }
        : A.wayside(rx, rz, come ? 16 : 4, come ? 92 : 14, A.fresh);
    if (!o) {
      this.rung = 0.4;
      return;
    }
    const n = 2 + Math.floor(R() * 3),
      sp = 1.2 + R() * 0.25,
      dir = (come ? o.dir : -o.dir) as 1 | -1,
      yaw = come ? o.yaw : o.yaw + Math.PI,
      fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      goal = come ? { x: q.x, z: q.z } : { x: o.x + fx * 400, z: o.z + fz * 400 };
    for (let i = 0; i < n; i++) {
      const b = (i >> 1) * 1.25 + (i % 2) * (0.15 + R() * 0.3),
        u = (i % 2) * 0.65,
        X = o.x - fx * b + fz * u,
        Z = o.z - fz * b - fx * u;
      if (A.parked(X, Z) || A.nav.inBuilding(X, Z, 0.3) || A.souls.some((s) => Math.hypot(s.p.position.x - X, s.p.position.z - Z) < 0.55)) continue;
      const s = A.add('walk', q.girls ? 'woman_c' : 'boy', X, Z, yaw, { road: o.road, k: o.k, dir, off: o.off + Math.sign(o.off) * u, t: 200, goal, sp });
      this.satchel(s);
    }
  }
  /** At the gate: in to the others, and into class as soon as nobody looks. */
  private gate() {
    const A = this.amb,
      C = this.g.camera.position;
    for (const s of [...A.souls]) {
      if (!s.bag || s.steps || s.dest) continue;
      const p = s.p.position;
      if (!s.goal) {
        if (s.job === 'stand' && A.hidden(p.x, p.y, p.z, Math.hypot(p.x - C.x, p.z - C.z))) A.drop(s);
        continue;
      }
      const q = SCHOOLS.find((c) => c.x === s.goal!.x && c.z === s.goal!.z);
      if (!q) continue;
      const far = Math.hypot(p.x - q.x, p.z - q.z);
      /* some schools lie well off the road */ if (far > 16 && (far > 46 || far > (this.offs(q) ?? 0) + 7)) continue;
      s.goal = undefined;
      const F = A.folk,
        [x, z] = q.to ?? [q.x, q.z],
        a = R() * 6.283,
        r = 1 + R() * 2.2,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r,
        in_ = q.to ? [F.walk(s, q.x + (R() - 0.5) * 1.6, q.z, 0.6)] : [];
      F.plan(s, [
        ...in_,
        F.walk(s, X, Z, 0.5),
        F.turn(s, a + Math.PI),
        F.run(() => {
          s.job = 'stand';
          s.p.stays = true;
          s.hx = s.p.position.x;
          s.hz = s.p.position.z;
        }),
      ]);
    }
  }
  /** Children and women are at home late in the evening; children are at school in the morning. */
  kids() {
    const h = this.hour;
    return this.amb.folk.week.order?.kids !== false && h > (this.amb.folk.week.school ? 13 : 8.8) && h < 19.6;
  }
  late() {
    const h = this.hour;
    return h > (here.night ? 21.6 : 20) || h < 5.2;
  }
  private satchel(s: Soul) {
    const p = s.p,
      o = new THREE.Mesh(this.bag[p.model === 'boy' ? 0 : 1], pick(this.bagMat));
    o.visible = false;
    p.root.add(o);
    p.act = s.bag = (r) => {
      r.local('Spine2', _a);
      o.visible = true;
      o.position.set(_a.x, _a.y - 0.05, _a.z - 0.19);
      o.rotation.x = 0.08;
    };
  }

  // ---- every frame ----
  update(dt: number) {
    if (!this.on) return;
    const g = this.g,
      P = g.player,
      p = P.position;
    for (const m of [...this.met])
      if ((m.t -= dt) <= 0 || m.a.p.gone || m.b.p.gone) {
        this.met.splice(this.met.indexOf(m), 1);
        for (const s of [m.a, m.b])
          if (!s.p.gone) {
            s.p.faceTo(null);
            s.p.look = null;
          }
      }
    this.said -= dt;
    this.heard -= dt;
    if ((this.t -= dt) > 0) return;
    this.t = 0.4;
    this.night();
    this.families(p);
    this.gate();
    this.bell(p);
    this.riding(p);
    const near = this.amb.souls.filter((s) => s.p.position.distanceToSquared(p) < 900 && !s.p.down && !s.p.fleeing);
    // two walkers meet and stop for a word
    if (this.met.length < 2)
      for (const a of near) {
        if (a.job !== 'walk' || a.rest > 0 || a.goal || (this.cool.get('w' + a.p.id) ?? 0) > g.time) continue;
        const b = near.find(
          (q) =>
            q !== a &&
            q.job === 'walk' &&
            q.rest <= 0 &&
            !q.goal &&
            q.dir !== a.dir &&
            q.p.position.distanceTo(a.p.position) < 2.3 &&
            q.p.position.distanceTo(a.p.position) > 0.8,
        );
        if (!b) continue;
        const t = 4 + R() * 5;
        this.met.push({ a, b, t });
        for (const [s, o, c] of [
          [a, b, 'talk_a'],
          [b, a, 'talk_b'],
        ] as [Soul, Soul, string][]) {
          this.cool.set('w' + s.p.id, g.time + 90);
          s.rest = t;
          s.p.faceTo(o.p.position);
          s.p.look = o.p.position;
          void s.p.play(c, { upper: true });
        }
        break;
      }
    if (shared.engaged || this.quiet() || this.mood?.hush() || P.state !== 'foot' || g.ui.blocking || this.amb.talks.next) return;
    // somebody the player passes speaks first
    if (this.said <= 0 && !g.audio.lone?.())
      for (const s of near) {
        const q = s.p,
          d = q.position.distanceTo(p);
        /* they have a voice of their own */ if (this.amb.talks.mine(s)) continue;
        if (d > 4.5 || (this.cool.get('g' + this.key(q)) ?? 0) > g.time) continue;
        this.cool.set('g' + this.key(q), g.time + 90);
        const f = this.feel(q);
        /* in a big city strangers seldom greet */ if (f < 0 ? R() > 0.6 : f < 1 && R() > (here.core ? 0.55 : 0.22)) continue;
        this.said = (13 + R() * 11) * (here.core ? 1 : 2.5);
        q.said = this.name(q, s);
        const role = s.job === 'shop' ? 'shop' : q.model === 'boy' ? 'boy' : q.girl ? 'girl' : q.model.startsWith('woman') ? 'woman' : 'any';
        if (f < 0) {
          q.look = p;
          if (s.job === 'walk') s.dir *= -1;
          void g.ui.say(this.name(q, s), ['You again? Stay away from me.', 'باز تو؟ از مه دور باش.'], undefined, 2.2);
          break;
        }
        q.look = p;
        if (s.job !== 'sit' && s.job !== 'wait') {
          s.rest = Math.max(s.rest, 2.4);
          q.faceTo(p);
          if (s.job !== 'carry') q.greet();
        }
        setTimeout(() => {
          if (!q.gone) {
            q.look = null;
            q.faceTo(null);
          }
        }, 2600);
        const mood = this.mood,
          seen = !mood && R() < 0.55 ? remark(g, s, this) : null,
          line = mood?.line(role, this.hour) ?? pickLine(role);
        void g.ui.say(
          this.name(q, s),
          seen ?? (f > 1 && !mood ? ['There you are! Come and drink tea with us.', 'آمدی! بیا، با ما چای بخور.'] : line),
          undefined,
          seen ? 3 : 2.4,
        );
        break;
      }
    if (this.heard <= 0 && this.said < 12) {
      const s = near.find((q) => q.job === 'chat' && q.mate && q.p.position.distanceTo(p) < 6 && q.p.position.distanceTo(p) > 2);
      if (s) {
        this.heard = 40 + R() * 30;
        this.said = 9;
        const m = this.amb.souls.find((q) => q.p === s.mate),
          [a, b] = pick(this.mood?.talk ?? (here.id === 'kabul' ? OVERHEARD.filter((q) => !/Kabul|clover/.test(q.flat().join())) : OVERHEARD));
        s.p.said = this.name(s.p, s);
        s.mate!.said = this.name(s.mate!, m);
        void g.ui.say(s.p.said, a, undefined, 2.4);
        void g.ui.say(s.mate!.said, b, undefined, 2.6);
      }
    }
  }
  /** How he came here. Heads turn after a fast car in the bazaar. */
  private riding(p: THREE.Vector3) {
    const g = this.g,
      v = g.player.vehicle;
    this.good = 0;
    for (const k in this.mem) if (this.mem[k] > 1) this.good++;
    if (!v) return;
    this.rode = g.time;
    this.ridden = v.mute ? 'bicycle' : v.kind;
    if (Math.abs(v.speed) < 11) return;
    for (const s of this.amb.souls) {
      const q = s.p;
      if (q.look || s.steps || s.job === 'chat' || q.position.distanceToSquared(p) > 100) continue;
      this.raced = g.time;
      q.look = p;
      setTimeout(() => {
        if (!q.gone && q.look === p) q.look = null;
      }, 2200);
    }
  }
  /** Families on their rugs from late afternoon until dark. */
  private families(p: THREE.Vector3) {
    const h = this.hour,
      i =
        here.core && this.amb.folk.week.order?.parks !== false && h > (this.amb.folk.week.friday ? 10.5 : 16.2) && h < 19.7
          ? PARKS.findIndex((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 100)
          : -1;
    if (this.fam) {
      const q = PARKS[this.fam.i];
      if (i === this.fam.i || Math.hypot(q[0] - p.x, q[1] - p.z) < 30) return;
      this.clearFamilies();
    }
    if (i < 0) return;
    const [cx, cz, r] = PARKS[i],
      fam = (this.fam = { i, people: [] as Person[], mats: [] as THREE.Object3D[] }),
      w = this.g.world;
    let made = 0;
    for (let t = 0; t < 24 && made < 3; t++) {
      const a = (t * 2.4) % 6.283,
        d = r * (0.35 + 0.65 * ((t * 0.37) % 1)),
        x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d;
      if (
        w.slopeAt(x, z) > 0.12 ||
        w.wetAt(x, z) > 0.2 ||
        this.amb.busyAt(x, z, 1.6) ||
        fam.mats.some((o) => Math.hypot(o.userData.x - x, o.userData.z - z) < 5)
      )
        continue;
      const o = new THREE.Group();
      o.userData = { x, z };
      fam.mats.push(o);
      rugs.push((o.userData.bare = { x, z, r: 1.7 }));
      const yaw = a + 0.6;
      o.position.set(x, w.heightAt(x, z) + 0.015, z);
      o.rotation.y = yaw;
      this.g.scene.add(o);
      void this.g.assets.instance('props/carpet_flat.glb').then((m) => {
        if (m && this.fam === fam) {
          o.add(m);
          this.g.engine.adopt(o);
        }
      });
      void this.g.assets.instance('props/tea_set.glb').then((m) => {
        if (m && this.fam === fam) {
          m.position.y = 0.02;
          o.add(m);
          this.g.engine.adopt(o);
        }
      });
      const men: NpcModel[] = [pick(['man_a', 'man_b', 'man_c']), pick(['woman_a', 'woman_b', 'woman_c']), 'boy'];
      if (made === 1) men.push('elder_man');
      men.forEach((m, k) => {
        const b = yaw + (k * 6.283) / men.length,
          X = x + Math.sin(b) * 0.95,
          Z = z + Math.cos(b) * 0.95,
          q = this.spawn(m, X, Z, b + Math.PI);
        void q.play(m.startsWith('woman') ? 'squat' : 'sit_ground', { loop: true });
        q.look = o.position.clone().setY(o.position.y + 0.7);
        fam.people.push(q);
      });
      made++;
    }
  }
  private clearFamilies() {
    const f = this.fam;
    if (!f) return;
    this.fam = null;
    for (const o of f.mats) {
      const i = rugs.indexOf(o.userData.bare);
      if (i >= 0) rugs.splice(i, 1);
    }
    for (const q of f.people) q.remove();
    for (const o of f.mats) o.removeFromParent();
  }
}
const _a = new THREE.Vector3();
/** A spade carried home: over the right shoulder, the hand on the shaft. */
function shoulder(p: Person, o: THREE.Object3D) {
  const h = new Hands();
  o.scale.setScalar(1);
  p.act = (r, dt) => {
    r.local('Spine2', _a);
    o.position.set(_a.x - 0.17, _a.y + 0.24, _a.z - 0.2);
    o.rotation.set(1.95, 0, 0);
    h.body(1, V(_a.x - 0.18, _a.y + 0.06, _a.z + 0.27), { f: V(0.3, 0.9, 0.3), n: V(0.2, 0, -1), grip: 0.85 });
    h.apply(r, dt);
  };
}
