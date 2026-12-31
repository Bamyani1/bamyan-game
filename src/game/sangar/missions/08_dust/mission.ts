import * as THREE from 'three';
import { combat } from '../../../../combat';
import { num, outOf, took, type Pair } from '../../../../core/read';
import type { Game, V3 } from '../../../../core/types';
import { lathe, mats, mesh, once, Puffs } from '../../../life/things';
import type { Run } from '../../../run';
import { two } from '../../../story';
import { joinWolf, type Gorgak, type Prey } from '../../../team/wolf';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { FRAG, GUN } from '../../keys';
import { before, hideout, hideoutKit, inRoom, ROOM } from '../../pieces/hideout';
import { flat, Lead, nest, Way, type Who } from '../../pieces/lead';
import { samples } from '../../props';
import { COUNT, HERO, LEADS, MATE } from '../../words';
import { Patrol } from './fight';
import { Gun, pole, Poles, Storm, Trucks, veil } from './storm';
import {
  ALL,
  BELL,
  CAVE,
  CLIMB,
  DOCTOR,
  FACTS,
  FIELD,
  GOAL,
  HABIB,
  HINT,
  KEY,
  LOST,
  MARK,
  ME,
  METER,
  MISSION,
  NUDGE,
  PAL,
  PARWIN,
  PATROL,
  ROAD,
  TEACH,
  TIP,
  WALK,
  YARD,
} from './words';
type Said = readonly [who: string, en: string, fa?: string];
type P2 = [number, number];
/** From the school to the cliff: six poles, no wall and no tree between them. */
const POLES: P2[] = [
    [-700, -515],
    [-676, -575],
    [-606, -636],
    [-596, -715],
    [-565, -790],
    [-536, -858],
  ],
  YARD_ROPE: P2[] = [
    [-787, -404],
    [-776, -396.5],
    [-762, -387],
  ],
  START = { x: -762, z: -387, yaw: 2.66 },
  CROSS: P2 = [-658, -590.5],
  LOSTAT = { x: -643, z: -645 },
  HILL: P2 = [-555, 312];
const start = (m: Run) => ({ ...START, y: m.g.world.floorAt(START.x, START.z) });
/** The twenty-three, all of them grown up: eight, eight, and seven with the friend who goes last. */
const FOLK: Who[] = (
    [
      ['woman_a', 1, PARWIN],
      ['man_b', 5, DOCTOR],
      ['woman_b', 2, ''],
      ['man_a', 1, ''],
      ['woman_a', 4, ''],
      ['man_c', 2, ''],
      ['woman_b', 3, ''],
      ['elder_man', 2, ''],
      ['woman_c', 3, ''],
      ['man_a', 4, ''],
      ['man_c', 3, ''],
      ['woman_a', 2, ''],
      ['man_b', 1, ''],
      ['woman_b', 1, ''],
      ['man_a', 2, ''],
      ['woman_c', 2, ''],
      ['man_b', 2, ''],
      ['woman_a', 5, ''],
      ['man_c', 1, ''],
      ['man_b', 3, ''],
      ['woman_b', 4, ''],
      ['man_c', 4, ''],
      ['elder_man', 1, HABIB],
    ] as const
  ).map(([model, look, name]) => ({ model, look, name: name || 'Teacher' })),
  H = ALL - 1,
  LAST = ALL;
interface Dust {
  lead: Lead;
  storm: Storm;
  poles: Poles;
  gun: Gun;
  wolf: Gorgak;
  foes: Prey[];
  /** he sits on the ground */ low: boolean;
  /** on the road of step four */ trucks?: Trucks;
}
const D = (m: Run) => m.data.dust as Dust,
  keep = (m: Run) => (m.data.keep ??= { t: 0, shots: 0 }) as { t: number; shots: number };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  ground = (g: Game, x: number, z: number) => V(x, g.world.floorAt(x, z), z);
/** Whoever leads and whoever goes last: each of the two friends can be either. */
const names = (m: Run) => (m.data.hero === 'latif' ? [HERO, LEADS.jan[0]] : [HERO, MATE.name]),
  line = (m: Run, l: Said): [string, string, string?] => {
    const [me, pal] = names(m);
    return [l[0] === ME ? me : l[0] === PAL ? pal : l[0], l[1], l[2]];
  };
const chat = (m: Run, ...l: Said[]) => m.chat(l.map((q) => line(m, q))),
  beat = (m: Run, l: Said) => {
    const [who, text, dari] = line(m, l);
    return { who, text, dari };
  };
type Hero = Game['player'] & { crouching: boolean };
/** The key for sitting down and for getting up again, each only while it is the right thing to do. */
const lessons = (m: Run, on: () => boolean = () => true) => {
  const P = m.g.player as Hero,
    S = D(m).storm,
    bad = () => S.dropping || S.thin;
  m.teach('dust-down', TEACH.down, { when: () => on() && bad() && !P.crouching, done: () => P.crouching && bad() });
  m.teach('dust-up', TEACH.up, { when: () => P.crouching && !bad(), done: () => !P.crouching && !bad() && S.rolling && S.air > 0.8 && m.data.sat });
  m.each(() => {
    if (P.crouching && bad()) m.data.sat = true;
  });
};
const bell = once(() =>
  lathe(
    [
      [0.001, 0.1],
      [0.02, 0.1],
      [0.035, 0.085],
      [0.045, 0.03],
      [0.065, 0],
      [0.058, 0.002],
      [0.036, 0.04],
      [0.001, 0.09],
    ],
    20,
  ),
);

/** Everything that lasts from the first step to the last, made once. */
async function begin(m: Run): Promise<Dust> {
  if (m.data.dust) return D(m);
  const g = m.g,
    P = g.player,
    storm = new Storm(m),
    foes: Prey[] = [];
  g.ui.chart(false);
  m.after(() => {
    g.ui.chart(true);
    P.mount = null;
    g.ui.meter(null);
  });
  const mate: Who = m.data.hero === 'latif' ? { model: 'hero', look: 0, name: LEADS.jan[0] } : { model: MATE.model, look: MATE.look, name: MATE.name },
    lead = new Lead(m, [...FOLK, mate], [8, 8, 8]),
    poles = new Poles(m, POLES, storm),
    gun = new Gun(m, storm, HILL),
    wolf = await joinWolf(m, { x: P.position.x + 2, z: P.position.z }, { foes: () => foes });
  const d: Dust = (m.data.dust = { lead, storm, poles, gun, wolf, foes, low: false }),
    b = mesh(bell(), mats().steel);
  lead.folk[H].n.root.add(b);
  b.position.set(-0.27, 0.72, 0.3);
  g.engine.adopt(b);
  m.g.audio.music('tense');
  let howl = 7,
    by = -1;
  m.each((dt) => {
    keep(m).t += dt;
    keep(m).shots = Math.max(keep(m).shots, gun.shots);
    lead.wind = storm.gust;
    const i = poles.next;
    /* he runs ahead to the next pole, sits down there and is heard */ if (i !== by) {
      by = i;
      howl = 7;
      if (i >= 0) {
        const p = poles.list[i].p;
        void wolf.stay(p.x + 1.5, p.z + 1.1);
      } else wolf.heel();
    }
    if (i >= 0 && (howl -= dt) < 0 && flat(wolf.position, poles.list[i].p) < 4) {
      howl = 11;
      if (flat(P.position, wolf.position) > 13) wolf.act('howl');
    }
  }, true);
  return d;
}
/** All of them sit round this pole, he stands beside it. */
function camp(m: Run, i: number, without?: number) {
  const d = D(m),
    g = m.g,
    p = POLES[i],
    q = POLES[i + 1] ?? p,
    yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
  d.lead.settle(
    d.lead.folk.filter((s) => s.i !== without),
    round(i),
  );
  d.wolf.place(p[0] + 2, p[1] - 2);
  m.put({ x: p[0] + Math.sin(yaw) * 1.7, z: p[1] + Math.cos(yaw) * 1.7, y: g.world.floorAt(p[0], p[1]), yaw });
  d.storm.steady(1);
  d.storm.now(1);
}
const round = (i: number) => {
  const p = POLES[i],
    q = POLES[i + 1] ?? p;
  return nest(p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1]) + (i === 2 ? -1.95 : 1.95));
}; /* at the third pole the guards come from the other side */
/** The rope in his hand sets the pace. {C} sits him down and up again, and those behind him do the same. */
function stride(m: Run, walk: number, run: number) {
  const g = m.g,
    P = g.player as Hero,
    d = D(m);
  let sit = false,
    up = 0;
  P.crouching = d.low = false;
  const on = { walk, run, turn: 7 };
  m.each((dt) => {
    if (sit) {
      sit = false;
      up = 0;
      P.crouching = d.low = true;
      return;
    }
    if (d.low) {
      /* nobody goes far while the others sit: walking on gets everybody up */ up =
        d.lead.line.length && !d.storm.dropping && !d.storm.thin && Math.hypot(P.velocity.x, P.velocity.z) > 0.4 ? up + dt : 0;
      if (up > 0.8) P.crouching = false;
      if (!P.crouching) d.low = false;
      return;
    }
    if (P.state === 'foot' && g.input.pressed('KeyC')) {
      P.mount = null;
      sit = true;
      return;
    }
    P.mount = P.state === 'foot' ? on : null;
  });
  const off = () => {
    P.mount = null;
  };
  m.after(off, true);
}
/** Somebody who stands where the gun could see him. */
function standing(m: Run): V3 | null {
  const d = D(m),
    P = m.g.player as Hero;
  for (const s of d.lead.folk) if (s.does === 'line' && !s.low && s.s > 0) return s.n.position;
  return !P.crouching && !d.poles.list.some((q) => flat(q.p, P.position) < 4.5) ? P.position : null;
}
/** To the next pole, which rattles; the wolf waits there. */
async function toPole(m: Run, i: number, goal: readonly [Pair, Pair], r = 3.4, nudge: Said = NUDGE.pole) {
  const d = D(m);
  d.poles.next = i;
  await m.reach(goal[0], goal[1], () => d.poles.list[i].p, { r, foot: true, label: MARK.pole(i + 1), way: [POLES[i]], nudge: line(m, nudge) });
}
/** What is said when the dust gets thin and when it is back, for people who follow him. */
function weather(m: Run) {
  const { storm, lead, gun } = D(m);
  let n = 0;
  storm.onDrop = () => {
    m.warn(line(m, WALK.clear));
  };
  storm.onThick = () => {
    if (n++ < 2) chat(m, WALK.thick);
  };
  gun.onShot = () => m.warn(line(m, WALK.shot));
  lessons(m);
  m.each((dt) => {
    lead.halt = D(m).low;
    gun.watch(dt, standing(m));
  });
  m.after(() => {
    storm.onDrop = storm.onThick = gun.onShot = () => {};
    lead.halt = false;
  }, true);
}

/** One leg over open ground: he carries the rope from pole to pole and ties it, then he calls the groups. */
async function crossing(m: Run, a: number, trucks: Trucks | null) {
  const g = m.g,
    P = g.player as Hero,
    d = D(m),
    { lead, storm, poles, gun } = d,
    b = a + 1,
    from = poles.top(a),
    to = poles.top(b),
    lost = trucks ? H : -1,
    all = trucks ? ALL - 1 : ALL;
  poles.next = b;
  await m.use(...GOAL.take, () => from, KEY.take, 3, undefined, { name: MARK.pole(a + 1), nudge: line(m, NUDGE.take) });
  g.audio.play('saddle', { pos: P.position, vol: 0.7 });
  let way = new Way([[from.x, from.z]]),
    carry = true;
  lead.rope(way, from, () => lead.fist());
  lead.take(() => P.position);
  stride(m, 2.5, 4.2);
  m.each((dt) => {
    if (carry) way.add(P.position.x, P.position.z);
    if (!trucks) gun.watch(dt, standing(m));
    else {
      const f = trucks.far,
        on = (p: V3) => g.world.roadAt(p.x, p.z) > 0.35;
      g.ui.meter(trucks.near ? METER.truck : null, 1 - f / 90);
      if (f > 0 && f < 17 && (on(P.position) || lead.line.some((s) => s.s > 0 && on(s.n.position)))) {
        g.audio.play('horn_truck', { pos: trucks.car!.position });
        m.fail(...LOST.road);
      }
    }
  });
  gun.onShot = () => m.warn(line(m, WALK.shot));
  m.after(() => {
    gun.onShot = storm.onDrop = storm.onThick = () => {};
    g.ui.meter(null);
  }, true);
  if (!trucks) {
    storm.onDrop = () => {
      if (carry || lead.line.length) m.warn(line(m, carry ? WALK.clear : FIELD.thin));
    };
    lessons(m, () => carry);
    storm.waves(30, 4.5, 7, 16);
  }
  await toPole(m, b, GOAL.carry, 3);
  poles.next = -1;
  await m.use(...GOAL.tie, () => to, KEY.tie, 3, undefined, { name: MARK.pole(b + 1), nudge: line(m, NUDGE.tie) });
  carry = false;
  lead.take(null);
  const straight = flat(from, to);
  if (way.length > straight * 1.2)
    way = new Way([
      [from.x, from.z],
      [to.x, to.z],
    ]);
  lead.rope(way, from, to);
  g.audio.play('saddle', { pos: to, vol: 0.8 });
  chat(m, FIELD.sign);
  let next = 0,
    here = 0;
  const show = () => m.goal(...GOAL.bring(here), { left: () => all - here, nudge: line(m, NUDGE.pull), way: false });
  show();
  m.near('people', () => all - here, MARK.pole(b + 1), all);
  m.mark('goal', () => to, 'objective', MARK.pole(b + 1));
  lead.halt = false;
  lead.open = trucks ? (p) => g.world.roadAt(p.x, p.z) > 0.2 : () => false;
  lead.onThere = (s) => {
    if (s.i < ALL) here++;
    show();
    if (here === 8 && !trucks) chat(m, FIELD.first);
  };
  const pull = (n: number) => {
      for (let i = 0; i < n; i++)
        void m.wait(i * 0.35).then(
          () => g.audio.play('saddle', { pos: to, vol: 0.9, rate: 1.2 }),
          () => {},
        );
    },
    free = () => next < 3 && lead.line.every((s) => s.s > 13),
    stop = () => !lead.halt && lead.line.length > 0 && (storm.dropping || storm.thin || !!trucks?.near || !free());
  const it = {
    id: 'signal',
    pos: () => to,
    r: 4.4,
    label: KEY.come as Pair,
    priority: 5,
    enabled: () => !g.player.vehicle && (lead.line.length > 0 || next < 3),
    run: () => {
      if (stop()) {
        lead.halt = true;
        pull(1);
        return;
      }
      pull(2);
      if (lead.halt) {
        lead.halt = false;
        if (lead.line.length) return;
      }
      if (free()) {
        if (next === 2 && lost >= 0) lead.hide(lead.folk[lost]);
        lead.send(next++, round(b));
      }
    },
  };
  g.interact.add(it);
  m.after(() => {
    g.interact.remove(it.id);
    lead.onThere = () => {};
    lead.halt = false;
    lead.open = () => false;
  }, true);
  m.each(() => {
    it.label = stop() ? KEY.stop : lead.halt && lead.line.length ? KEY.on : KEY.come;
  });
  await m.until(() => here >= all && !lead.line.length);
  g.ui.unmark('goal');
  g.interact.remove(it.id);
  m.did();
  storm.steady(1);
}
/** The last climb: everybody behind him again. */
/** At the gate of the school: he in front, all the others on the rope behind him. */
async function row(m: Run, air: number) {
  m.put(start(m));
  const d = await begin(m),
    L = d.lead;
  d.storm.steady(air);
  d.storm.now(air);
  L.back = 1.35;
  L.follow(() => m.g.player.position, YARD_ROPE);
  for (const s of L.folk) {
    const q = L.way.at(s.s),
      t = L.way.at(s.s + 1);
    L.put(s, q.x, q.z, Math.atan2(t.x - q.x, t.z - q.z));
  }
}
const climb = (m: Run) => {
  stride(m, 2.3, 3.2);
  weather(m);
};

const M: TaleMission = {
  id: 's08_dust',
  ...MISSION,
  at: [START.x, START.z],
  hour: 12.4,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'autumn', weather: 'dust' },
  tale: 'sangar',
  city: 'bamyan',
  order: 8,
  needs: ['s06_families', 's07_exchange'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: [[['C'], 'Get down, and everybody behind you too', ['B']], [['E'], 'Take, tie and pull the rope', ['Y']], ...GUN, ...FRAG],
  warm: () => [
    ...samples(),
    glowSample(),
    pole(),
    ...hideoutKit(),
    mesh(bell(), mats().steel),
    new Puffs(1, 0xb9a07a, 1, 1, 1, 0.5).o,
    new THREE.Sprite(veil()),
  ],
  steps: [
    {
      id: 'school',
      back: async (m) => {
        m.data.keep = { t: 0, shots: 0 };
        await row(m, 0.62);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          L = d.lead,
          me = V(START.x, P.position.y, START.z),
          set = (i: number, x: number, z: number) => {
            const s = L.folk[i];
            s.does = 'stand';
            L.put(s, x, z, Math.atan2(me.x - x, me.z - z));
            s.n.faceTo(me);
            return s.n;
          };
        g.audio.music('tense');
        L.back = 5.6;
        for (const s of L.folk) s.s -= 4.25;
        for (const s of L.folk.filter((q) => q.s > 0)) {
          const q = L.way.at(s.s);
          L.put(s, q.x, q.z, START.yaw - 1);
        }
        const w = set(0, me.x - 1.7, me.z - 0.4),
          l = set(LAST, me.x - 1.0, me.z + 1.7);
        set(1, me.x - 2.6, me.z + 1.0);
        P.teleport(me.x, me.z, Math.atan2(w.position.x - me.x, w.position.z - me.z), me.y);
        d.wolf.place(me.x + 1.4, me.z + 0.9, 3.6);
        const c = two(
            m,
            () => me,
            () => w.position,
          ),
          e = two(
            m,
            () => me,
            () => l.position,
          ),
          far = m.shot(me, START.yaw + Math.PI, { az: 2.5, d: 7.5, h: 2.5, look: 1.1, fov: 46, push: 0.8 });
        await m.scene([
          { ...beat(m, YARD.list), cam: c.b },
          { ...beat(m, YARD.here), cam: far },
          { ...beat(m, YARD.caves), cam: c.a },
          { ...beat(m, YARD.rope), cam: e.both },
        ]);
        m.put(start(m));
        L.back = 1.35;
        let s = L.way.length - 1.7;
        for (const q of L.folk) {
          q.n.faceTo(null);
          q.does = 'line';
          q.s = s;
          s -= 1.15;
        }
      },
    },
    {
      id: 'walk',
      back: (m) => row(m, 1),
      enter: async (m) => {
        const d = D(m),
          P = m.g.player,
          S = d.storm;
        d.lead.take(() => P.position);
        S.steady(1);
        stride(m, 2.2, 3.1);
        weather(m);
        chat(m, WALK.tins, WALK.wolf, YARD.gun);
        m.teach('dust-run', TEACH.run, { when: () => flat(P.position, START) > 12 });
        let first = true;
        m.each(() => {
          if (first && flat(P.position, START) > 62) {
            first = false;
            S.waves(45, 5, 7, 0.1);
          }
        });
        await toPole(m, 0, GOAL.walk);
        d.poles.next = -1;
        S.steady(1);
        d.lead.take(null);
        d.lead.release();
        const home = round(0);
        for (const s of d.lead.folk) {
          s.home = home(s.i);
        }
        await m.until(() => !d.lead.line.length);
      },
    },
    {
      id: 'field',
      back: async (m) => {
        await begin(m);
        camp(m, 0);
      },
      enter: async (m) => {
        chat(m, FIELD.open, FIELD.how);
        await crossing(m, 0, null);
        chat(m, FIELD.over);
      },
    },
    {
      id: 'road',
      back: async (m) => {
        await begin(m);
        camp(m, 1);
      },
      enter: async (m) => {
        const d = D(m),
          t = (d.trucks = new Trucks(m, CROSS, 46, 9));
        t.onCome = () => m.warn(line(m, ROAD.truck));
        t.onPast = () => chat(m, ROAD.gone);
        m.after(() => {
          d.trucks = undefined;
          t.off = true;
          t.onCome = t.onPast = () => {};
        }, true);
        d.storm.steady(1);
        chat(m, ROAD.hear);
        await crossing(m, 1, t);
      },
    },
    {
      id: 'bell',
      back: async (m) => {
        await begin(m);
        camp(m, 2, H);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          L = d.lead,
          s = L.folk[H],
          at = ground(g, LOSTAT.x, LOSTAT.z);
        d.storm.steady(1);
        L.settle([s], () => ({ ...LOSTAT, yaw: 1 }));
        let ring = 1.5,
          on = true;
        m.each((dt) => {
          if (on && (ring -= dt) < 0) {
            ring = 3.4;
            g.audio.play('school_bell', { pos: at, vol: 1 });
          }
        });
        chat(m, BELL.count, BELL.who);
        await m.wait(1.2);
        void d.wolf.stay(at.x + 1.6, at.z + 0.6);
        await m.use(...GOAL.bell, () => V(at.x, at.y + 0.6, at.z), KEY.help, 2.6, undefined, { name: MARK.bell, way: false, nudge: line(m, NUDGE.bell) });
        on = false;
        g.audio.play('cloth', { pos: at });
        L.lend(s);
        s.n.follow(P.position, 1.5);
        d.wolf.heel();
        chat(m, BELL.here, BELL.up, BELL.knee);
        const p = d.poles.list[2].p;
        await m.reach(...GOAL.back, () => p, { r: 4, foot: true, label: MARK.pole(3), way: false, nudge: line(m, NUDGE.back) });
        await m.until(() => flat(s.n.position, p) < 8);
        L.join(s, round(2)(H));
      },
    },
    {
      id: 'patrol',
      back: async (m) => {
        await begin(m);
        camp(m, 2);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player as Hero,
          d = D(m),
          [x, z] = POLES[2];
        d.storm.steady(1);
        d.lead.rope(new Way([POLES[1], POLES[2]]), d.poles.top(1), d.poles.top(2));
        const S = new Patrol(
          m,
          [
            [
              [-34, -12],
              [-9, -4.5],
              [6, 9],
            ],
            [
              [-37, -9],
              [-12, 1],
              [-4, 14],
            ],
            [
              [-41, -14],
              [-14, -9],
              [9, -12],
            ],
            [
              [-45, -10],
              [-19, -5],
              [-8, 6],
            ],
          ]
            .slice(m.tries > 2 ? 2 : 0)
            .map((w) => w.map(([a, b], i) => ({ x: x + a, z: z + b, wait: i ? 3 : 5 }))),
        );
        d.foes.push(...S.men);
        m.after(() => {
          d.foes.length = 0;
        }, true);
        let found = false;
        S.onFound = () => {
          found = true;
        };
        m.warn(line(m, PATROL.heard));
        m.tip = TIP.fight;
        m.after(() => {
          m.tip = null;
        }, true);
        m.goal(...GOAL.still, { way: false, left: () => 0 });
        m.mark('goal', () => d.poles.list[2].p, 'objective', MARK.pole(3));
        m.teach('dust-still', GOAL.still[1], { when: () => !P.crouching && !found, done: () => P.crouching || found });
        let t = 0,
          a = 0;
        await m.until((dt) => {
          t += dt;
          const n = S.near(P.position);
          if (a === 0 && t > 9) {
            a = 1;
            chat(m, PATROL.call1);
          }
          if (a === 1 && t > 15) {
            a = 2;
            chat(m, PATROL.call2);
            d.wolf.act('growl');
          }
          return found || (t > 21 && (n < 9 || t > 34));
        });
        g.ui.unmark('goal');
        g.audio.music('chase');
        m.warn(line(m, PATROL.rope));
        m.warn(line(m, PATROL.fight));
        m.teach('dust-aim', TEACH.aim);
        const F = combat(g).guns.frag,
          frag = () => F.count > 0;
        m.teach('frag', TEACH.frag, { when: frag, done: () => F.count < F.most });
        let left = -1,
          bite = 5;
        m.each((dt) => {
          if (S.left !== left) {
            left = S.left;
            if (left) m.goal(...GOAL.fight(left), { left: () => S.left, nudge: line(m, NUDGE.fight), way: false });
          }
          if ((bite -= dt) < 0 && d.wolf.deed === 'heel') {
            const q = S.squad.alive.map((k) => k.n).sort((u, v) => flat(u.position, d.wolf.position) - flat(v.position, d.wolf.position))[0];
            bite = 22;
            if (q && flat(q.position, d.wolf.position) < 22) void d.wolf.seize(q);
          }
        });
        m.near('men', () => S.left);
        await S.fight();
        m.did();
        g.audio.music('tense');
        chat(m, PATROL.end);
        await m.wait(2);
      },
    },
    {
      id: 'climb',
      back: async (m) => {
        await begin(m);
        camp(m, 2);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          top = d.poles.top(2);
        d.storm.steady(1);
        d.poles.next = 3;
        chat(m, CLIMB.on);
        await m.use(...GOAL.up, () => top, KEY.take, 3, undefined, { name: MARK.pole(3), nudge: line(m, NUDGE.take) });
        g.audio.play('saddle', { pos: top, vol: 0.7 });
        d.lead.gather(() => P.position);
        d.lead.take(() => P.position);
        climb(m);
        d.storm.waves(32, 4.5, 7, 14);
        await toPole(m, 3, GOAL.climb(4));
        await toPole(m, 4, GOAL.climb(5));
      },
    },
    {
      id: 'slope',
      back: async (m) => {
        const d = await begin(m),
          [x, z] = POLES[4];
        m.put({ x: x + 1.8, z: z - 2, y: m.g.world.floorAt(x, z), yaw: 2.75 });
        d.storm.steady(1);
        d.storm.now(1);
        const p = m.g.player.position;
        d.lead.follow(
          () => p,
          [
            [x - 15, z + 32],
            [x - 3, z + 4],
            [p.x, p.z],
          ],
        );
        for (const s of d.lead.folk) {
          const q = d.lead.way.at(s.s);
          d.lead.put(s, q.x, q.z, 2.75);
        }
        d.wolf.place(x + 3, z);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          L = d.lead,
          S = d.storm;
        L.halt = d.low = false;
        L.take(() => P.position);
        stride(m, 2.4, 3.4);
        S.end(125);
        chat(m, CLIMB.ends);
        let safe = 0;
        m.each(() => {
          L.halt = d.low;
          g.ui.meter(METER.end, S.left / 125, 1);
          if (S.left <= 0 && safe < ALL && !m.over) {
            d.gun.shoot(P.position);
            m.fail(...LOST.late);
          }
        });
        m.after(() => g.ui.meter(null), true);
        m.teach('dust-run', TEACH.run);
        await toPole(m, 5, GOAL.climb(6));
        d.poles.next = -1;
        const [x, z] = before(2.2, 0.9),
          door = ground(g, x, z);
        await m.reach(...GOAL.cave(0), () => door, {
          r: 2,
          foot: true,
          label: MARK.cave,
          way: [
            [-500, -905],
            [x, z],
          ],
          nudge: line(m, NUDGE.cave),
        });
        chat(m, CLIMB.door);
        L.take(null);
        L.release();
        for (const p of [before(0.4), before(-1.2)]) L.way.add(p[0], p[1], 0);
        const count = () => m.goal(...GOAL.cave(safe), { left: () => ALL - safe, way: false });
        count();
        m.near('people', () => ALL - safe, MARK.cave, ALL);
        L.onThere = (s) => {
          L.hide(s);
          if (s.i < ALL) safe++;
          count();
        };
        m.after(() => {
          L.onThere = () => {};
        }, true);
        await m.until(() => !L.line.length);
        m.did();
        g.ui.meter(null);
        S.steady(0);
        await m.wait(1);
        S.clear();
        await m.scene([
          {
            secs: 7,
            cam: { from: [-492, door.y + 6.5, -918], to: [-496, door.y + 7.5, -912], look: [-600, 14, -600], fov: 52, dur: 7, ease: 'linear' },
            do: () => g.audio.music('explore'),
          },
        ]);
      },
    },
    {
      id: 'cave',
      back: async (m) => {
        await begin(m);
        m.put(inRoom(-0.3, -0.7));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m);
        d.lead.end();
        d.poles.next = -1;
        await m.guard(g.ui.fade(1, 0.4));
        d.storm.clear();
        d.storm.now(0);
        const h = hideout(m, { wire: true }),
          mate = m.data.hero === 'latif' ? { model: 'hero' as const, look: 0 } : MATE;
        const sit = (id: string, w: { model: Who['model']; look: number }, name: string, r: number, on: number, yaw: number, low = true) => {
          const s = inRoom(r, on, yaw),
            n = m.person(id, w.model, name, s, { look: w.look }) as ReturnType<Run['person']> & { floor: number | null };
          n.floor = s.y;
          if (low) void n.play('sit_ground', { loop: true });
          return n;
        };
        const me = inRoom(-0.55, -0.55, 2.6),
          w = sit('parwin', FOLK[0], PARWIN, 0.75, 0.75, 0.35),
          l = sit('pal', mate, names(m)[1], -0.75, 0.85, -0.2),
          doc = sit('doctor', FOLK[1], DOCTOR, 0.95, -0.35, 1.2),
          old = sit('habib', FOLK[H], HABIB, -1.05, -1.05, 0.9, false);
        old.faceTo(h.wire);
        m.put(me);
        P.teleport(me.x, me.z, me.yaw, me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null), true);
        const den = inRoom(0.15, -1.2);
        d.wolf.place(den.x, den.z, den.yaw + 2.4, ROOM.y);
        void d.wolf.stay(den.x, den.z, den.yaw + 2.4, 'lie');
        const v = (r: number, on: number, up: number) => {
            const s = inRoom(r, on);
            return [s.x, s.y + up, s.z] as [number, number, number];
          },
          to = (n: { position: V3 }, up: number) => [n.position.x, n.position.y + up, n.position.z] as [number, number, number],
          cam = (a: [number, number, number], b: [number, number, number], fov = 46) => ({ from: a, look: b, fov, dur: 6, ease: 'linear' as const });
        await m.wait(0.4);
        void g.ui.fade(0, 0.7);
        await m.scene([
          { ...beat(m, CAVE.all), cam: cam(v(0.2, -1.75, 1.5), v(0.1, 0.9, 0.7), 62) },
          { ...beat(m, CAVE.school), cam: cam(v(-0.5, -0.2, 1.05), to(w, 0.8)) },
          { ...beat(m, CAVE.stay), cam: cam(v(0.5, 0.75, 1.0), to(P, 0.8)) },
          { ...beat(m, CAVE.boys), cam: cam(v(0.45, -0.35, 1.05), to(l, 0.8)) },
          { ...beat(m, CAVE.wire), cam: cam(v(0.5, 0.2, 1.4), to(old, 1.3), 50), do: () => void old.play('talk_a') },
          { ...beat(m, CAVE.doctor), cam: cam(v(-0.3, 0.5, 1.0), to(doc, 0.8)) },
          { ...beat(m, CAVE.end), cam: cam(v(-0.35, -0.7, 1.15), [h.wire.x, h.wire.y + 0.5, h.wire.z], 40) },
        ]);
        m.facts = [
          [COUNT.time, took(keep(m).t)],
          [FACTS.people, outOf(ALL, ALL)],
          [FACTS.seen, num(keep(m).shots)],
        ];
      },
    },
  ],
};
export default M;
