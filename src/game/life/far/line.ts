import * as THREE from 'three';
import type { Game, NpcModel, V3, Vehicle } from '../../../core/types';
import type { Person } from '../../../actors/person';
import { freeSpot, onRoad, type Spot } from '../../kit';
import { Act, type Info } from '../act';
import { clamp } from '../hands';
import { digits, type Pair } from '../../../core/read';
/** The shared minivan down the valley: real villages along the main road, people who want to go there, and a road that decides about the tip.
 *  Villages: OpenStreetMap and GeoNames, as in tools/geo/valley_names.json. x, z lie on the main road beside each one. */
interface Halt {
  en: string;
  fa: string;
  x: number;
  z: number;
  km: number;
}
const HALTS: Halt[] = [
  { en: 'Bamyan', fa: 'بامیان', x: 1040, z: -150, km: 0 },
  { en: 'Mollayan', fa: 'قریه ملایان', x: 3739, z: 550, km: 3.5 },
  { en: 'Fatemasti', fa: 'قریه فاطمستی', x: 5335, z: 461, km: 5 },
  { en: 'Sumara', fa: 'قریه سوماره', x: 6316, z: 372, km: 6 },
  { en: 'Dahan Ahangaran', fa: 'قریه دهن آهنگران', x: 7868, z: 1167, km: 8 },
  { en: 'Toopchi', fa: 'قریه توپچی', x: 10598, z: 636, km: 11 },
  { en: 'Jarastooghi', fa: 'قریه جرستوقی', x: 12233, z: -304, km: 13 },
  { en: 'Shahr-e Zuhak', fa: 'شهر ضحاک', x: 14360, z: -388, km: 16 },
];
/** Where a line ends, and who gets off where on the way (numbers of HALTS). */
const LINES = [
  { end: 2, off: [1, 1, 2, 2] },
  { end: 4, off: [1, 2, 3, 4, 4] },
  { end: 7, off: [3, 4, 5, 6, 7] },
];
/** Afghani for each passenger and kilometre. */
const FARE = 15;
/** Who rides: said on the way, and said at the door. */
const FOLK: { m: NpcModel; n: string; way: Pair; bye: Pair }[] = [
  {
    m: 'elder_man',
    n: 'An old farmer',
    way: ['When I was young, I walked this road with a donkey. It took a whole day.', 'جوان که بودم، این راه را با خر می‌رفتم. یک روز پوره می‌گرفت.'],
    bye: ['Stop here, please. My house is behind that tree.', 'همینجا ایستاد کن. خانه‌ام پشت همو درخت است.'],
  },
  {
    m: 'woman_a',
    n: 'A teacher',
    way: ["I have forty-one children in my class. It's finally quiet in this van.", 'در صنفم چهل و یک شاگرد دارم. در این موتر آخر آرامی است.'],
    bye: ['Drive carefully. My pupils walk along this road.', 'احتیاط کن. شاگردهایم از همین سرک می‌روند.'],
  },
  {
    m: 'man_b',
    n: 'A potato trader',
    way: [
      'As soon as I sell my potatoes, the price goes up. If I keep them, it drops.',
      'کچالو را که می‌فروشم، قیمت بالا می‌رود. که نگاه می‌کنم، پایین می‌آید.',
    ],
    bye: ["Thank you. Next time I'll bring you a sack of potatoes.", 'تشکر. دفعه دیگر یک بوجی کچالو برایت می‌آورم.'],
  },
  {
    m: 'woman_c',
    n: 'A grandmother',
    way: ["These apricots are for my daughter. I've already eaten half of them.", 'این زردآلوها از دخترم است. نیمش را خودم خوردم.'],
    bye: ["Take some apricots, my {son}. You're too thin.", 'چند دانه زردآلو بگیر، بچیم. بسیار لاغر استی.'],
  },
  {
    m: 'man_c',
    n: 'A mason',
    way: ['I built that wall. My cousin built the other one. You see, it leans.', 'آن دیوار را مه ساخته‌ام. دیگرش را بچه کاکایم ساخته. می‌بینی، کج است.'],
    bye: ['This is my house, the one with the straight wall.', 'خانه‌ام همین است، همو که دیوارش راست است.'],
  },
  {
    m: 'man_a',
    n: 'A student',
    way: ['Tomorrow I have an exam on the history of this valley. Do you know anything about it?', 'صبا امتحان تاریخ همین دره را دارم. تو چیزی از آن می‌فهمی؟'],
    bye: ["If I pass, I'll pay you double next time.", 'اگر کامیاب شدم، دفعه دیگر دو چند کرایه می‌دهم.'],
  },
  {
    m: 'boy',
    n: 'A schoolboy',
    way: ['Is this van faster than a horse?', 'این موتر از اسپ تیزتر می‌رود؟'],
    bye: ['Please beep the horn, so my friends see me!', 'هارن بزن که رفیق‌هایم مرا ببینند!'],
  },
  {
    m: 'woman_b',
    n: 'A weaver',
    way: ["One carpet takes me four months. I'm bringing the money home.", 'یک قالین چار ماه وقتم را می‌گیرد. پیسه‌اش را خانه می‌برم.'],
    bye: ['God bless you. Go safely.', 'خیر ببینی. به خیر بروی.'],
  },
  {
    m: 'elder_man',
    n: 'A miller',
    way: ['When the river is low, my mill stands still, and I have no work.', 'آب دریا که کم شود، آسیابم ایستاد می‌شود و مه بیکار می‌مانم.'],
    bye: ['Come in autumn, when the mill is running.', 'خزان بیا، وقتی آسیاب کار می‌کند.'],
  },
  {
    m: 'man_b',
    n: 'A shepherd',
    way: ["My dog doesn't like cars. He's walking home.", 'سگم موتر را خوش ندارد. پیاده خانه می‌رود.'],
    bye: ['Stop here. I hope my dog is home already.', 'همینجا ایستاد کن. خدا کند سگم خانه رسیده باشد.'],
  },
];
/** Beside the sliding door. */
const door = (c: Vehicle, out: V3): V3 => {
  const k = ((c as Vehicle & { model?: { hw: number } }).model?.hw ?? 0.85) + 0.55,
    b = -0.3;
  return out.set(c.position.x - Math.cos(c.yaw) * k + Math.sin(c.yaw) * b, c.position.y, c.position.z + Math.sin(c.yaw) * k + Math.cos(c.yaw) * b);
};
/** He gets out and walks off, away from the road. */
const letOut = (g: Game, car: Vehicle, p: Person) =>
  void p.getOut().then(() => {
    const q = p.position,
      a = freeSpot(g, q.x - Math.cos(car.yaw) * 7 - Math.sin(car.yaw) * 14, q.z + Math.sin(car.yaw) * 7 - Math.cos(car.yaw) * 14, 0.7);
    void p.walkTo(a.x, a.z);
  });
interface Ride {
  p: Person;
  who: (typeof FOLK)[0];
  from: number;
  to: number;
  seat: number;
  at: 'wait' | 'come' | 'in' | 'out';
  t: number;
}
export class Line extends Act {
  info: Info = {
    id: 'line',
    title: 'Drive the valley minivan',
    dari: 'مینی‌بس دره',
    icon: 'sack',
    note: [
      'Take people home to the villages down the valley, as far as Shahr-e Zuhak. Every passenger pays by the kilometre, and more for a smooth ride.',
      'مردم را به قریه‌های پایین دره ببر، تا شهر ضحاک. هر مسافر فی کیلومتر پیسه می‌دهد، و برای آرام راندن زیادتر.',
    ],
    hours: [6, 18],
  };
  locks = false;
  rides = true;
  r = 2.8;
  sight = 120;
  room: [number, number] = [3, 1.6];
  mode: 'pick' | 'board' | 'drive' | 'halt' | 'end' = 'pick';
  van: Vehicle | null = null;
  folk: Ride[] = [];
  line = 0;
  /** halts still ahead */ way: number[] = [];
  back = false;
  soft = 100;
  earned = 0;
  private gone: { p: Person; t: number }[] = [];
  private t = 0;
  private sel = 0;
  private vel = 0;
  private yaw = 0;
  /** hardest pull of the last moments, m/s² */ private pull = 0;
  private talk = 0;
  private said = 0;
  private told = false;
  private offs: (() => void)[] = [];
  private far = 0;
  private left = false;
  find(): Spot {
    return this.L.stand('line_stand', 1040, -150);
  }
  label(): Pair {
    return ['Drive the valley minivan', 'مینی‌بس دره را بران'];
  }
  can() {
    return super.can() && !this.left;
  }
  protected spent: Pair = ['The van is on the road, come back later', 'مینی‌بس در سرک است، پسان بیا'];
  build() {
    this.spawnVan();
    const c = this.person('man_c', 'The owner of the van', Math.sin(this.spot.yaw + Math.PI / 2) > 0 ? -3.1 : 3.1, 1, Math.PI);
    c.brain = () => {
      c.ts = 0;
    };
  }
  private spawnVan() {
    const p = this.w(0, 0, 2.3),
      y0 = this.spot.yaw + Math.PI / 2,
      yaw = Math.sin(y0) > 0 ? y0 : y0 + Math.PI;
    /* the nose points down the valley */ for (const z of [-1.4, 2.2]) {
      const q = this.w(0, 0, z);
      this.g.vehicles.keepClear(q.x, q.z, 5);
    }
    this.van = this.g.vehicles.spawn('van', { x: p.x, z: p.z, yaw, story: true, color: 0xe0ddd2, id: 'line-van' });
  }
  /** The van is out on the road without a driver of ours: the place starts again once nobody is near either. */
  stale(p: V3) {
    const v = this.van;
    if (this.left && (!v || v.position.distanceTo(p) > 170) && Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 60) {
      this.left = false;
      return true;
    }
    return !!v?.dead && v.position.distanceTo(p) > 60;
  }
  keep(p: V3) {
    return !!this.van && this.van.position.distanceTo(p) < 170;
  }
  /** Where the van has to stop for halt n. */
  spotOf(n: number): V3 {
    const h = HALTS[n],
      o = n ? onRoad(this.g, h.x, h.z, 6) : { ...this.w(0, 0, 0) };
    return _h.set(o.x, this.g.world.heightAt(o.x, o.z), o.z);
  }
  get next() {
    return this.way[0];
  }
  get inside() {
    return this.folk.filter((r) => r.at === 'in');
  }
  begin() {
    this.mode = 'pick';
    this.sel = Math.min(LINES.length - 1, this.L.log.line?.n ?? 0);
    this.L.hero.setControl(false);
    this.earned = 0;
    this.t = 0;
    this.soft = 100;
    this.said = this.far = 0;
    this.back = false;
    this.offs = [
      this.g.on('vehicle:crash', (e) => {
        if (e.v === this.van && e.power > 2.5) this.jolt(Math.min(25, e.power * 3));
      }),
    ];
    void this.g.ui.say(
      'The owner of the van',
      ['Five seats, five people. And no goats, please! Last time was enough.', 'پنج چوکی، پنج نفر. و بز نی، لطفاً! دفعه پیش بس بود.'],
      undefined,
      3.6,
    );
  }
  private jolt(n: number) {
    if (this.mode !== 'drive' || !this.inside.length) return;
    const a = this.soft;
    this.soft = Math.max(0, this.soft - n);
    if (a > 60 && this.soft <= 60)
      void this.g.ui.say(this.inside[0].who.n, ["Slowly! We're people, not potatoes.", 'آهسته! ما آدم استیم، کچالو نیستیم.'], undefined, 2.6);
    else if (a > 25 && this.soft <= 25)
      void this.g.ui.say(this.inside[0].who.n, ['Stop shaking us! I want to get home alive.', 'اینقدر تکان نده! می‌خواهم زنده خانه برسم.'], undefined, 2.8);
  }
  /** Pay for the way down when everybody sits softly. */
  private worth(l: (typeof LINES)[number]) {
    return l.off.reduce((a, to) => a + Math.round((HALTS[to].km * FARE) / 5) * 5, 0);
  }
  private start(line: number) {
    this.line = line;
    const L = LINES[line];
    this.way = [...new Set(L.off)].sort((a, b) => a - b);
    this.L.hero.setControl(true);
    this.call(L.off.map((to) => ({ from: 0, to })));
    this.mode = 'board';
    this.t = 0;
    this.told = false;
    this.g.ui.mark({ id: 'line', pos: () => _m.copy(this.van!.position).setY(this.van!.position.y + 2.4), kind: 'vehicle' });
  }
  /** People for these rides, standing beside the van. */
  private call(want: { from: number; to: number }[]) {
    const v = this.van!,
      d = door(v, new THREE.Vector3()),
      n0 = (this.L.log.line?.n ?? 0) * 3 + this.said;
    want.forEach((q, i) => {
      const who = FOLK[(n0 + i) % FOLK.length],
        f = freeSpot(
          this.g,
          d.x - Math.cos(v.yaw) * (1 + (i % 2) * 0.8) + Math.sin(v.yaw) * (i - 2) * 0.9,
          d.z + Math.sin(v.yaw) * (1 + (i % 2) * 0.8) + Math.cos(v.yaw) * (i - 2) * 0.9,
          0.5,
        );
      const p = this.g.npcs.spawn({ model: who.m, name: who.n, x: f.x, z: f.z, yaw: v.yaw + Math.PI / 2, story: true }) as unknown as Person,
        seat = [0, 1, 2, 3, 4].findIndex((s) => !this.folk.some((r) => r.seat === s && r.at !== 'out'));
      this.folk.push({ p, who, ...q, seat: Math.max(0, seat), at: 'wait', t: 0 });
    });
  }
  /** Each to his seat; at the sliding door one after the other. True when all sit. */
  private board() {
    const v = this.van!;
    for (const r of this.folk)
      if (r.at === 'wait' && r.p.rig) {
        r.at = 'come';
        void r.p.getIn(v, r.seat + 1).then((ok) => {
          if (r.at === 'come') r.at = ok ? 'in' : 'wait';
        });
      }
    return this.folk.every((r) => r.at === 'in' || r.at === 'out');
  }
  private aim() {
    const n = this.next,
      q = this.spotOf(n);
    this.g.ui.unmark('line');
    this.L.ui.setWaypoint(q.x, q.z);
    const at = q.clone();
    this.g.ui.mark({ id: 'line', pos: () => _m.copy(at).setY(at.y + 2), kind: 'objective' });
  }
  /** How soft the drive is: hard corners and hard brakes count, not the stones of the road. */
  private feel(dt: number) {
    const v = this.van!,
      a = (v.speed - this.vel) / Math.max(dt, 1e-3),
      dy = Math.atan2(Math.sin(v.yaw - this.yaw), Math.cos(v.yaw - this.yaw)),
      side = Math.abs((dy / Math.max(dt, 1e-3)) * v.speed);
    this.pull += (Math.max(Math.abs(a) * 0.8, side) - this.pull) * (1 - Math.exp(-4 * dt));
    this.vel = v.speed;
    this.yaw = v.yaw;
    if (this.pull > 5) this.jolt((this.pull - 5) * dt * 4);
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      v = this.van,
      H = this.L.hero,
      driving = !!v && g.player.vehicle === v,
      title: Pair = ['The valley minivan', 'مینی‌بس دره'];
    if (!v || v.dead) {
      g.ui.toast(title, ['The van is broken. The owner is not happy.', 'مینی‌بس شکست. صاحبش خوش نیست.']);
      this.L.stop();
      return;
    }
    this.t += dt;
    this.walkers(dt);
    const [mood, moodFa] =
      this.soft > 80
        ? ['everybody is content', 'همه خوش استند']
        : this.soft > 50
          ? ['some are holding on tight', 'بعضی‌ها خود را محکم گرفته‌اند']
          : ['nobody is talking now', 'دیگر کسی گپ نمی‌زند'];
    if (this.mode === 'pick') {
      if (i.pressed('KeyW') || i.pressed('ArrowUp')) this.sel = (this.sel + LINES.length - 1) % LINES.length;
      if (i.pressed('KeyS') || i.pressed('ArrowDown')) this.sel = (this.sel + 1) % LINES.length;
      if (i.pressed('KeyE') && this.t > 0.4) {
        this.start(this.sel);
        return;
      }
      this.L.ui.panel({
        title,
        note: ['How far down the valley?', 'تا کجای دره پایین می‌روی؟'],
        rows: LINES.map((l) => ({ t: HALTS[l.end].en, fa: HALTS[l.end].fa, r: `${HALTS[l.end].km} km, up to ${this.worth(l)} afghani` })),
        sel: this.sel,
        main: ['E', ['Call the passengers', 'مسافرها را صدا کن']],
        keys: [
          ['W S', ['Choose', 'انتخاب کن']],
          ['X', ['Leave', 'برو']],
        ],
      });
      return;
    }
    const all = this.mode === 'board' ? this.board() : true,
      near = Math.hypot(H.position.x - v.position.x, H.position.z - v.position.z);
    this.far = driving || near < 90 ? 0 : this.far + dt;
    if (this.far > 3) {
      g.ui.toast(title, ['You left the van. The passengers will find another one.', 'مینی‌بس را ماندی. مسافرها یکی دیگر پیدا می‌کنند.']);
      this.L.stop();
      return;
    }
    if (this.mode === 'board') {
      if (all && driving) {
        this.mode = 'drive';
        this.t = 0;
        this.talk = 9;
        this.vel = v.speed;
        this.yaw = v.yaw;
        this.pull = 0;
        this.aim();
        return;
      }
      this.L.ui.panel({
        title,
        note: all
          ? ["Everyone's seated", 'همه نشستند']
          : driving
            ? ["Wait until they're all seated", 'صبر کن تا همه بنشینند']
            : ["They're getting in. The wheel is yours", 'بالا می‌شوند. موتر به دست توست'],
        keys: driving
          ? []
          : [
              ['F', ['Get in', 'بالا شو']],
              ['X', ['Stop work', 'کار را بس کن']],
            ],
      });
      return;
    }
    if (this.mode === 'end') {
      this.finish(driving);
      return;
    }
    const to = this.next,
      q = this.spotOf(to),
      d = Math.hypot(v.position.x - q.x, v.position.z - q.z),
      here = d < 24;
    if (this.mode === 'drive') {
      if (driving) this.feel(dt);
      if ((this.talk -= dt) < 0 && this.inside.length && !here) {
        this.talk = 32;
        const r = this.inside[this.said++ % this.inside.length];
        g.ui.remark(r.who.n, r.who.way);
      }
      if (here && Math.abs(v.speed) < 0.8) {
        this.mode = 'halt';
        this.t = 0;
        g.ui.unmark('line');
        g.audio.play('van_open', { pos: v.position });
      }
    } else if (this.t > 1.1) {
      const r = this.inside.find((o) => o.to === to);
      if (Math.abs(v.speed) > 1.5) {
        this.t = 0.6;
        /* they wait until it stands again */ if (d > 60) ((this.mode = 'drive'), this.aim());
      } else if (r) {
        this.t = 0;
        r.at = 'out';
        letOut(g, v, r.p);
        this.gone.push({ p: r.p, t: 25 });
        const km = Math.abs(HALTS[r.to].km - HALTS[r.from].km),
          pay = Math.round((km * FARE * (0.6 + 0.4 * clamp(this.soft / 80))) / 5) * 5;
        this.earned += pay;
        this.L.pay(pay);
        if (!this.told) {
          this.told = true;
          g.ui.hush();
          void g.ui.say(r.who.n, r.who.bye, undefined, 3.2);
        }
      } else if (this.folk.some((o) => o.at === 'out' && o.p.ride)) this.t = 1.1; /* the last one is still in the door */
      else {
        g.audio.play('van_close', { pos: v.position });
        this.told = false;
        this.way.shift();
        this.t = 0;
        if (this.way.length) {
          this.mode = 'drive';
          this.talk = 12;
          this.aim();
        } else {
          this.mode = 'end';
          this.L.ui.setWaypoint(null);
        }
      }
    }
    this.L.ui.panel({
      title,
      note:
        this.mode === 'halt'
          ? [`${HALTS[to].en}: they get out`, `${HALTS[to].fa}: پایین می‌شوند`]
          : [
              `${HALTS[to].en}, ${d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'}. ${this.inside.length} aboard, ${mood}`,
              `${HALTS[to].fa}، ${d < 1000 ? digits(Math.round(d / 10) * 10) + ' متر' : digits((d / 1000).toFixed(1)) + ' کیلومتر'}. ${digits(this.inside.length)} نفر در موتر، ${moodFa}`,
            ],
      rows: this.way.map((n) => ({ t: HALTS[n].en, fa: HALTS[n].fa, r: `${this.inside.filter((o) => o.to === n).length}` })),
      sel: 0,
      keys: driving
        ? [['M', ['Map', 'نقشه']]]
        : [
            ['F', ['Get in', 'بالا شو']],
            ['X', ['Stop work', 'کار را بس کن']],
          ],
    });
  }
  /** At the end of the line: back with new people, or the work is done. */
  private finish(driving: boolean) {
    const g = this.g,
      i = g.input,
      title: Pair = ['The valley minivan', 'مینی‌بس دره'];
    if (this.back) {
      this.close();
      return;
    }
    if (i.pressed(driving ? 'KeyH' : 'KeyE') && this.t > 0.8) {
      /* E would open the door while driving */ const e = LINES[this.line].end;
      this.back = true;
      this.soft = 100;
      this.way = [0];
      this.call([0, 1, 2].map(() => ({ from: e, to: 0 })));
      this.mode = 'board';
      this.told = false;
      return;
    }
    if (!driving && i.pressed('KeyQ')) {
      this.close();
      return;
    }
    this.L.ui.panel({
      title,
      note: [
        `End of the line. ${this.earned} afghani earned. Three people want to go to Bamyan`,
        `آخر خط است. ${digits(this.earned)} افغانی گرفتی. سه نفر می‌خواهند به بامیان بروند`,
      ],
      main: driving ? ['H', ['Beep: take them to Bamyan', 'هارن بزن: به بامیان ببرشان']] : ['E', ['Take them to Bamyan', 'به بامیان ببرشان']],
      keys: driving
        ? [['F', ['Get out to finish here', 'پایین شو و اینجا بس کن']]]
        : [
            ['Q', ['Finish here', 'اینجا بس کن']],
            ['F', ['Get in', 'بالا شو']],
          ],
    });
  }
  private close() {
    this.L.done('line', this.line + 1);
    this.L.friend('The owner of the van', 1);
    this.g.ui.toast(
      ['The valley minivan', 'مینی‌بس دره'],
      [
        `${this.earned} afghani, and ${this.soft > 80 ? 'everybody had a smooth ride.' : "they're glad to get out."}`,
        `${digits(this.earned)} افغانی، و ${this.soft > 80 ? 'همه آرام سفر کردند.' : 'خوش استند که پایین شدند.'}`,
      ],
    );
    this.L.stop();
  }
  private walkers(dt: number) {
    for (const o of [...this.gone])
      if ((o.t -= dt) < 0 && o.p.position.distanceTo(this.g.player.position) > 35) {
        o.p.remove();
        this.gone.splice(this.gone.indexOf(o), 1);
      }
  }
  idle(dt: number) {
    if (this.gone.length) this.walkers(dt);
  }
  end() {
    for (const f of this.offs) f();
    this.offs = [];
    this.g.ui.unmark('line');
    this.L.ui.setWaypoint(null);
    if (this.mode === 'pick') this.L.hero.setControl(true);
    const v = this.van;
    for (const r of this.folk) {
      if (r.at === 'out') continue;
      if (r.at === 'in' && v && !v.dead && Math.abs(v.speed) < 3) letOut(this.g, v, r.p);
      else if (r.at === 'in') {
        r.p.remove();
        continue;
      }
      this.gone.push({ p: r.p, t: 12 });
    }
    this.folk = [];
    if (this.mode !== 'pick' && v && Math.hypot(v.position.x - this.spot.x, v.position.z - this.spot.z) > 25) this.left = true;
  }
  hide() {
    for (const o of this.gone) o.p.remove();
    this.gone = [];
    for (const r of this.folk) r.p.remove();
    this.folk = [];
    if (this.van && this.g.player.vehicle !== this.van) this.van.remove();
    this.van = null;
    this.left = false;
    super.hide();
  }
}
const _h = new THREE.Vector3(),
  _m = new THREE.Vector3();
