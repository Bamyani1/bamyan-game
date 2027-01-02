import { num, took, type Pair } from '../../../../core/read';
import { combat } from '../../../../combat';
import type { Vehicle } from '../../../../core/types';
import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { barrier, generator, rack, sandbags, searchlight, wirebox } from '../../props';
import { COUNT } from '../../words';
import { after, board2, column, hunters, loading, second, tail } from './escape';
import { GATE, MANDAWI, OUT, OUTSIDE, PICK, PORTERS, ROAD, SHORE, START, STORE, TANKER_IN, TRACK, TRUCKS, UP, type At } from './place';
import { sheet } from './plan';
import { bare, Base, flat, keep, on, put, spot, stage, there, trucks, V, W, type World } from './stage';
import { before, enter, tanker } from './ways';
import { FACTS, GOAL, HINT, LABEL, MISSION, NO, NUDGE, PLAN, TALK, YES, type Way } from './words';
/** The guns in the fortress: into Bala Hissar at night by one of three ways, across the yard between two searchlights, out through the gate with the fort's own two trucks, down through the old city to Mandawi, and the shells to the lake shore. Nothing of it stands in Kabul outside the mission. */
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
const WAYS = Object.keys(PICK) as Way[];
/** The sheet lies over the picture; she goes to one of three marks. */
async function choose(m: Run): Promise<Way> {
  const g = m.g;
  let got: Way | null = null;
  g.ui.over(sheet(g));
  m.after(() => g.ui.over(null), true);
  m.goal(...PLAN.goal, { way: false });
  WAYS.forEach((k, i) => {
    const id = 'way' + i,
      at = () => spot(g, PICK[k], 0.2);
    m.mark(id, at, 'place', [LABEL.one, LABEL.two, LABEL.three][i]);
    g.interact.add({ id, pos: at(), r: 1.2, label: PLAN.key(i + 1), priority: 5, run: () => void (got = k) });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  WAYS.forEach((_, i) => {
    g.interact.remove('way' + i);
    g.ui.unmark('way' + i);
  });
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
const who = (m: Run) => (keep(m).plan === 'wall' ? ['arman'] : undefined);
/** Her friends beside her, at once. */
function gather(w: World, at: At) {
  w.team.mates.forEach((q, i) => q.place(at.x - Math.sin(at.yaw) * 1.8 + Math.cos(at.yaw) * (i - 1) * 1.5, at.z - Math.cos(at.yaw) * 1.8 - Math.sin(at.yaw) * (i - 1) * 1.5, at.yaw));
}
/** The goal says how many are left, as long as anybody is there. */
async function fight(m: Run, goal: (n: number) => [Pair, Pair], left: () => number) {
  let was = -1;
  m.near('men', left);
  await m.until(() => {
    const n = left();
    if (n !== was && n) {
      was = n;
      m.goal(...goal(n), { left, way: false });
    }
    return !n;
  });
  m.did();
}
/** She sits at the wheel of the first truck, whoever rides with her beside her. */
function drive(m: Run, t: Vehicle) {
  const g = m.g;
  (t as Vehicle & { locked: boolean }).locked = false;
  if (g.player.vehicle !== t) g.vehicles.enter(t);
}
const M: TaleMission = {
  id: 's17_fortress',
  ...MISSION,
  at: [START.x, START.z],
  hour: 22,
  traffic: 0.35,
  ambient: 0.5,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 17,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  /* 2: both trucks came to Mandawi, 1: only hers */ brings: (m) => ({ past: { fortress: keep(m).two ? 2 : 1 } }),
  keys: [[['E'], 'Take a way on the sheet, knock a man out from behind, carry a crate, dig', ['Y']], [['T'], 'Radio: one false order in a fight', ['D-pad up']], ...SIGN, ...GUN],
  warm: () => [sandbags(4), rack(), generator(), barrier(7), searchlight(), wirebox()],
  steps: [
    {
      id: 'plan',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        const w = stage(m, START);
        combat(m.g).calm(3);
        music(m, 'tense');
        w.team.fire = 'hold';
        m.chat(TALK.look);
        const k = keep(m);
        k.plan = await choose(m);
        m.chat([TALK[k.plan]]);
        await m.wait(1.2);
      },
    },
    {
      id: 'fetch',
      back: () => {},
      enter: async (m) => {
        music(m, 'tense');
        await before(m);
      },
    },
    {
      id: 'in',
      back: () => {},
      enter: async (m) => {
        music(m, 'tense');
        m.data.dark = await enter(m);
      },
    },
    {
      id: 'yard',
      back: (m) => {
        const k = keep(m);
        k.seen = false;
        k.quiet = 0;
      },
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          way = (k.plan ??= 'tunnel'),
          first = !m.data.world,
          at = way === 'tunnel' ? UP : way === 'tanker' ? OUT : { x: 5342, z: 2036, yaw: 1.2 },
          w = stage(m, at, who(m));
        if (way === 'tanker' && first) await tanker(m, TANKER_IN);
        if (way !== 'wall' && !first) {
          m.put(on(g, [at.x, at.z], at.yaw));
          gather(w, at);
        }
        const b = new Base(m, [0, 1, 2, 3, 4, 5, 6]);
        w.team.fire = 'hold';
        w.team.sign('stay');
        music(m, 'tense');
        if (m.data.dark || first) void g.ui.fade(0, 0.8);
        m.data.dark = false;
        m.chat([way === 'tunnel' ? TALK.yard : way === 'tanker' ? TALK.out : TALK.top]);
        if (way === 'wall') await m.reach(...GOAL.down, spot(g, TRACK), { r: 9 });
        const man = b.squad.men.find((q) => q.no === 0),
          there = () => flat(g.player.position, { x: STORE[0], z: STORE[1] }) < 10;
        let told = false;
        b.onLook = () => m.warn(TALK.lit);
        b.onAlarm = () => {
          k.seen = true;
          music(m, 'chase');
          m.warn(TALK.alarm);
          w.team.sign('come');
          b.alarm(way === 'wall' ? 1 : 2);
          m.chat([TALK.more]);
        };
        m.goal(...GOAL.store, { nudge: NUDGE.store, way: false });
        m.mark('goal', spot(g, STORE, 0.8), 'objective', LABEL.store);
        await m.until(() => {
          if (!told && !b.loud && man && !man.down && flat(g.player.position, man.pos) < 26) {
            told = true;
            m.remark(TALK.man);
          }
          return b.loud || (there() && (!man || man.down));
        });
        if (b.loud) {
          await fight(m, GOAL.fight, () => b.left);
          music(m, 'tense');
        }
        k.quiet = Math.max(k.quiet, b.squad.quiet);
        g.ui.unmark('goal');
        m.did();
        w.team.sign('come');
      },
    },
    {
      id: 'load',
      back: (m) => void (keep(m).carried = 0),
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          wall = k.plan === 'wall',
          at = { x: STORE[0] - 2, z: STORE[1] + 3, yaw: Math.PI },
          first = !m.data.world,
          w = stage(m, at, who(m)),
          b = w.base ?? new Base(m, k.seen ? [5, 6] : [1, 2, 3, 4, 5, 6]),
          [t1, t2] = w.trucks;
        if (first) w.team.fire = 'hold';
        music(m, b.loud ? 'chase' : 'tense');
        m.chat([TALK.store, TALK.load]);
        await loading(m, 4, GOAL.load, NUDGE.load);
        m.chat([wall ? TALK.startOne : TALK.start]);
        w.team.sign('go', { x: t2.position.x, z: t2.position.z });
        await m.wait(3);
        g.audio.play('starter', { pos: t2.position, vol: 1 });
        b.onAlarm = () => {};
        b.alarm(wall ? 1 : 2);
        music(m, 'chase');
        const T = wall ? 40 : 24;
        let t = 0,
          half = false;
        m.goal(...GOAL.hold, { left: () => Math.ceil(T - t), way: false });
        m.mark('goal', () => tail(t1, 0), 'objective', LABEL.truck);
        await m.until((dt) => {
          t += dt;
          if (!half && t > T / 2) {
            half = true;
            g.audio.play('starter', { pos: t1.position, vol: 1 });
            m.remark([second(m), TALK.first[1]]);
          }
          return t >= T;
        });
        g.ui.unmark('goal');
        m.did();
        board2(m);
        w.team.sign('come');
        m.chat([wall ? TALK.bothOne : TALK.both]);
        (t1 as Vehicle & { locked: boolean }).locked = false;
        await m.ride(...GOAL.drive, t1, LABEL.truck, { nudge: NUDGE.truck });
      },
    },
    {
      id: 'gate',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          first = !m.data.world,
          w = stage(m, { x: TRUCKS[0].x + 3, z: TRUCKS[0].z + 3, yaw: TRUCKS[0].yaw }, keep(m).plan === 'wall' ? [] : ['arman']),
          b = w.base ?? new Base(m, [4, 5, 6]),
          t1 = w.trucks[0];
        if (first) {
          b.alarm();
          board2(m, true);
          drive(m, t1);
        }
        w.team.fire = 'free';
        music(m, 'chase');
        column(m);
        m.chat([TALK.gate]);
        m.goal(...GOAL.gate, { nudge: NUDGE.gate, way: false });
        m.mark('goal', spot(g, GATE, 1), 'objective', LABEL.gate);
        await m.until(() => flat(t1.position, { x: OUTSIDE[0], z: OUTSIDE[1] }) < 14 || t1.position.x > OUTSIDE[0]);
        g.ui.unmark('goal');
        m.did();
        m.chat([TALK.through]);
      },
    },
    {
      id: 'run',
      back: (m) => void (keep(m).two = true),
      enter: async (m) => {
        if (!m.data.world) await there(m, ROAD[0]);
        const g = m.g,
          k = keep(m),
          first = !m.data.world,
          w = stage(m, { x: ROAD[0].x, z: ROAD[0].z - 3, yaw: ROAD[0].yaw }, k.plan === 'wall' ? [] : ['arman']);
        if (first) {
          trucks(m, ROAD);
          board2(m, true);
          drive(m, w.trucks[0]);
        }
        const t1 = w.trucks[0];
        w.team.fire = 'free';
        music(m, 'chase');
        column(m);
        hunters(m);
        /* the bandages went in the yard: Arman sees to her in the cab */ g.player.health = Math.max(g.player.health, 85);
        bare(m, 'porters', [4111, 995], 18);
        await m.reach(...(k.two ? GOAL.run : GOAL.alone), spot(g, MANDAWI), { r: 15, car: t1, carName: ['into the truck'], stop: true, label: LABEL.mandawi, nudge: NUDGE.run });
        if (w.hunt && !w.shook) await fight(m, GOAL.pickups, () => (w.shook ? 0 : after(w.hunt).length));
        w.conv?.stop();
        m.chat([TALK.near]);
      },
    },
    {
      id: 'mandawi',
      back: () => {},
      enter: async (m) => {
        if (!m.data.world) await there(m, { x: MANDAWI[0], z: MANDAWI[1] });
        const g = m.g,
          k = keep(m),
          first = !m.data.world,
          w = stage(m, { x: MANDAWI[0] + 3, z: MANDAWI[1] - 3, yaw: 3.7 }, k.plan === 'wall' ? [] : ['arman']);
        if (first) trucks(m, [{ x: MANDAWI[0], z: MANDAWI[1], yaw: 0.8 }, { x: MANDAWI[0] - 9, z: MANDAWI[1] + 9, yaw: 0.8 }].slice(0, k.two ? 2 : 1));
        music(m, 'explore');
        combat(g).calm(5);
        if (first) bare(m, 'porters', [4111, 995], 18);
        const men = PORTERS.map((p, i) => m.person('porter' + i, i % 2 ? 'man_b' : 'man_a', 'Porter', on(g, [p.x, p.z], p.yaw), { look: 3 + i }));
        void men;
        await m.leave();
        await m.scene([
          { who: TALK.porters[0][0], text: TALK.porters[0][1] },
          { who: TALK.porters[1][0], text: TALK.porters[1][1] },
          { who: (k.two ? TALK.all : TALK.half)[0], text: (k.two ? TALK.all : TALK.half)[1] },
          { who: TALK.shells[0], text: TALK.shells[1] },
          { who: TALK.lake[0], text: TALK.lake[1] },
        ]);
        await m.guard(g.ui.fade(1, 0.8));
      },
    },
    {
      id: 'shore',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          w = stage(m, SHORE.hero, k.plan === 'wall' ? [] : ['arman']),
          S = SHORE.truck;
        w.conv?.end();
        for (const t of w.trucks.splice(0)) t.remove();
        await there(m, SHORE.hero);
        m.put(on(g, [SHORE.hero.x, SHORE.hero.z], SHORE.hero.yaw));
        gather(w, SHORE.hero);
        const t = m.car('shells', 'truck', on(g, [S.x, S.z], S.yaw), { color: 0x57503c, locked: true, health: 900 }),
          box = put(m, wirebox(), SHORE.box, 0);
        void box;
        /* nobody walks or drives by: her friends have shut the road */ bare(m, 'shells', [S.x, S.z], 170);
        g.vehicles.setTraffic(0);
        for (const v of [...g.vehicles.list]) if ((v as Vehicle & { traffic?: boolean }).traffic && flat(v.position, S) < 170) v.remove();
        music(m, 'tense');
        void g.ui.fade(0, 1);
        m.chat(TALK.shore);
        await m.use(...GOAL.box, spot(g, SHORE.box, 0.4), LABEL.fire, 2.2, undefined, { name: LABEL.box });
        g.audio.play('switch');
        await m.wait(0.7);
        const at = (i: number) => V(S.x + (i % 3) * 2.4 - 2.4, g.world.floorAt(S.x, S.z) + 1.2, S.z + (i % 2) * 2 - 1);
        for (let i = 0; i < 6; i++) {
          /* before the shock wave, which would only stop a car of the mission */ if (!i) g.vehicles.burst?.(t.position, t);
          combat(g).blast(at(i), i ? 13 : 20, i ? 400 : 2500, null);
          await m.wait(i < 2 ? 0.5 : 0.28);
        }
        m.chat([TALK.blast]);
        await m.wait(5);
        music(m, 'explore');
        m.chat(TALK.over);
        /* the last word is heard to its end */ let gone = 0;
        await m.until((dt) => (gone += dt) > 20 || (gone > 1 && !g.ui.talking));
        m.facts = [
          [COUNT.time, took(k.t)],
          [FACTS.plan, PLAN.ways[k.plan ?? 'tunnel'].name],
          [FACTS.quiet, num(k.quiet)],
          [FACTS.seen, k.seen ? YES : NO],
          [FACTS.trucks, num(k.two ? 2 : 1)],
          [FACTS.crates, num(k.two ? 10 : 4)],
        ];
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
