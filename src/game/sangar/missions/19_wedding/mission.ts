import { num, took, type Pair } from '../../../../core/read';
import type { Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { barrier } from '../../props';
import { COUNT } from '../../words';
import { BAR, BAY, BOARD, CRATES, GATE, LAND, OUT, OWN, PICK, START, YARD, by } from './place';
import { sheet } from './plan';
import {
  alarm,
  at,
  board,
  covered,
  crew,
  embark,
  fireworks,
  flat,
  hero,
  hunting,
  keep,
  locks,
  patrol,
  pickups,
  ready,
  readies,
  roll,
  seated,
  stage,
  stageRoad,
  toSky,
  W,
  type World,
} from './stage';
import { samples, tray } from './things';
import { DEALER, FACTS, FAIL, GOAL, HINT, LABEL, MISSION, NUDGE, PLAN, TALK, type Way } from './words';
/**
 * The wedding cars, the fifth of Kabul's big jobs: five armoured cars of the Dark Army's chiefs out of the car park of a wedding hall, under the noise of the fireworks, and across the night city into a car dealer's yard.
 * Three ways in (hall staff, a guest with a forged card, over the back wall), keys from the board or locks opened by Sohrab, engines that start under a bang, the bar at the gate bluffed, lifted or rammed, and gun pickups behind the convoy. She need not fire a shot. How many cars reach the yard is what it brings.
 */
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
const WAYS: Way[] = ['staff', 'guest', 'wall'];
/** The sheet lies over the picture; she goes to one of three marks. */
async function choose(m: Run): Promise<Way> {
  const g = m.g;
  let got: Way | null = null;
  g.ui.over(sheet(g));
  m.after(() => g.ui.over(null), true);
  m.goal(...PLAN.goal, { way: false });
  WAYS.forEach((k, i) => {
    const id = 'way' + i,
      p = () => at(g, PICK[k], 0.2);
    m.mark(id, p, 'objective', [LABEL.one, LABEL.two, LABEL.three][i]);
    g.interact.add({
      id,
      pos: p(),
      r: 1.1,
      label: PLAN.key,
      priority: 5,
      run: () => void (got = k),
    });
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
/** Out of the gate, metres: negative inside the yard. */
const outOf = (p: { x: number; z: number }) => (p.x - GATE[0]) * OUT[0] + (p.z - GATE[1]) * OUT[1];
/** Something she does from the wheel with {E}: the key that otherwise lets her out of the car. Resolves once done, or when `over` says it no longer matters. */
async function atWheel(m: Run, id: string, label: Pair, car: Vehicle, can: () => boolean, over: () => boolean = () => false) {
  const g = m.g;
  let done = false;
  g.interact.add({ id, pos: () => car.position, r: 4, label, priority: 9, enabled: () => g.player.vehicle === car && !done && can(), run: () => void (done = true) });
  m.after(() => g.interact.remove(id), true);
  await m.until(() => done || over());
  g.interact.remove(id);
  return done;
}
/** Her friends stand in the dark between the wall and the cars. */
function wait(w: World) {
  w.team.mates.forEach((q, i) =>
    q.order('go', {
      x: START.inside.x - i * 1.5,
      z: START.inside.z + (i % 2) * 0.9,
    }),
  );
}
async function asStaff(m: Run, w: World) {
  const g = m.g,
    P = hero(m),
    cup = tray();
  g.scene.add(cup);
  g.engine.adopt(cup);
  m.after(() => cup.removeFromParent());
  P.carry(cup);
  let said = false;
  w.team.sign('come');
  /* the man of the gate lifts the bar for the tea and those who come with it */ m.each(() => {
    const o = outOf(P.position);
    if (said || o > 7 || o < 0) return;
    said = true;
    w.bar!.want = 1;
    m.chat([TALK.staffIn]);
  });
  const to = by(3.6, -6.4);
  await m.reach(...GOAL.staff, at(g, to), {
    r: 2.2,
    label: LABEL.board,
    way: false,
  });
  P.carry(null);
  cup.position.copy(at(g, by(3.6, -7.1)));
  cup.rotation.set(0, 0.6, 0);
  let t = 0;
  await m.until((dt) => (t += dt) > 7 || w.team.mates.every((q) => outOf(q.n.position) < -2));
  w.team.mates.forEach((q, i) => outOf(q.n.position) > -2 && q.place(START.inside.x - i * 1.5, START.inside.z + 1.5, Math.PI));
  w.bar!.want = 0;
  wait(w);
}
async function asGuest(m: Run, w: World) {
  const g = m.g,
    own = m.car(
      'own',
      'corolla',
      { x: OWN.x, z: OWN.z, yaw: OWN.yaw, y: g.world.floorAt(OWN.x, OWN.z) },
      /* dents do not stop it: without it there is no way in */ { color: 0xd8d4c8, health: 1e5 },
    );
  for (const q of w.team.mates) q.n.root.visible = false;
  await m.ride(...GOAL.car, own, LABEL.own);
  const stop = by(-4.6, 6.5);
  await m.reach(...GOAL.toGate, at(g, stop), {
    r: 5,
    car: own,
    label: LABEL.gate,
    way: false,
  });
  await m.until(() => Math.abs(own.speed) < 1.5);
  m.chat([TALK.card[0]]);
  m.goal(...GOAL.show);
  await atWheel(
    m,
    'card',
    LABEL.card,
    own,
    () => true,
    () => W(m).loud,
  );
  m.did();
  g.audio.play('cloth', { vol: 0.6 });
  m.chat([TALK.card[1]]);
  await m.wait(1.6);
  w.bar!.want = 1;
  await m.reach(...GOAL.park, at(g, [BAY.x, BAY.z]), {
    r: 3.2,
    car: own,
    label: LABEL.bay,
    way: false,
  });
  await m.leave(...GOAL.out);
  w.bar!.want = 0;
  await m.guard(g.ui.fade(1, 0.3));
  w.team.mates.forEach((q, i) => {
    q.n.root.visible = true;
    q.place(START.inside.x - i * 1.5, START.inside.z + (i % 2) * 0.9, Math.PI);
    q.order('stay');
  });
  void g.ui.fade(0, 0.5);
}
async function overWall(m: Run, w: World) {
  const g = m.g,
    P = hero(m);
  w.team.sign('come');
  await m.reach(...GOAL.wall, at(g, LAND), {
    r: 2.4,
    label: LABEL.wall,
    way: [
      [CRATES[0] + 14, CRATES[1] + 1.8],
      [CRATES[0], CRATES[1] + 1.6],
    ],
  });
  await m.until(() => P.state === 'foot' && P.position.y < g.world.floorAt(...LAND) + 0.5);
  await m.guard(g.ui.fade(1, 0.3));
  w.team.mates.forEach((q, i) => {
    q.place(LAND[0] - 2 - i * 1.3, LAND[1] - 0.2 - (i % 2) * 1.1, Math.PI);
    q.order('stay');
  });
  void g.ui.fade(0, 0.5);
  patrol(w);
  m.chat([TALK.over]);
}
const M: TaleMission = {
  id: 's19_wedding',
  ...MISSION,
  at: [START.plan.x, START.plan.z],
  hour: 20.75,
  traffic: 0.4,
  ambient: 0.5,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 19,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  /* less is better: the cars that did not reach the yard */ brings: (m) => ({
    past: { cruisers_lost: 5 - (keep(m).saved ?? 0) },
  }),
  keys: [
    [['E'], 'Take a way on the sheet, lift a key, start the engines, show the paper', ['Y']],
    [['T'], 'Radio: one false order sends the gate\u2019s men away', ['D-pad up']],
    ...SIGN,
    ...GUN,
  ],
  warm: () => [...samples(), barrier(BAR.l), tray()],
  steps: [
    {
      id: 'plan',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        await m.guard(m.g.vehicles.need?.(['cruiser']));
        stage(m, START.plan, null);
        music(m, 'tense');
        m.chat(TALK.look);
        const k = keep(m);
        k.way = await choose(m);
        m.chat([TALK[k.way]]);
      },
    },
    {
      id: 'in',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          way = (k.way ??= 'staff'),
          fresh = !m.data.world;
        await m.guard(g.vehicles.need?.(['cruiser']));
        if (!fresh) {
          await m.guard(g.ui.fade(1, 0.35));
          m.put({
            ...START[way],
            y: g.world.floorAt(START[way].x, START[way].z),
          });
          void g.ui.fade(0, 0.6);
        }
        const w = stage(m, START[way], way);
        music(m, 'tense');
        if (way === 'staff') await asStaff(m, w);
        else if (way === 'guest') await asGuest(m, w);
        else await overWall(m, w);
      },
    },
    {
      id: 'keys',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          way = (k.way ??= 'staff'),
          fresh = !m.data.world;
        await m.guard(g.vehicles.need?.(['cruiser']));
        const w = stage(m, way === 'wall' ? { x: LAND[0], z: LAND[1], yaw: Math.PI } : { x: START.inside.x + 2.5, z: START.inside.z - 4, yaw: Math.PI }, way, true);
        if (fresh) {
          music(m, 'tense');
          w.team.mates.forEach((q, i) => {
            q.place(START.inside.x - i * 1.5, START.inside.z + (i % 2) * 0.9, Math.PI);
            q.order('stay');
          });
        }
        board(m);
        locks(m);
        /* five locks take him longer than the two or three that her keys leave */ fireworks(m, way === 'wall' ? 120 : 80);
        m.tip = FAIL.tip;
        m.chat(TALK.inside);
        m.mark('board', at(g, BOARD, 1), 'objective', LABEL.board);
        let was = -1,
          told = false;
        await m.until(() => {
          const n = readies(w);
          if (n !== was) {
            was = n;
            m.goal(...(k.keys < 5 && n < 5 ? GOAL.keys(n) : GOAL.wait(n)), {
              left: () => 5 - readies(w),
              way: false,
              nudge: NUDGE.keys,
            });
            if (n === 5) w.showIn = Math.min(w.showIn, 6);
          }
          if (!told && w.showIn < 60 && w.showIn > 20) {
            told = true;
            m.chat([TALK.minute]);
          }
          return w.showIn <= 0 || w.loud;
        });
        g.ui.unmark('board');
      },
    },
    {
      id: 'fire',
      enter: async (m) => {
        await m.guard(m.g.vehicles.need?.(['cruiser']));
        const g = m.g,
          k = keep(m),
          w = stage(m, START.inside, k.way ?? 'staff', true),
          car = w.cars[0] as Car,
          P = g.player;
        if (!w.fire) {
          board(m);
          locks(m);
          fireworks(m, 0);
        }
        if (!w.loud) {
          m.chat(TALK.show);
          toSky(m);
        }
        m.tip = FAIL.tip;
        m.mark('first', () => car.position, 'objective', LABEL.car);
        let was = -1;
        await m.until(() => {
          const n = readies(w),
            open = ready(w, 0);
          car.locked = !open;
          if (n * 2 + +open !== was) {
            was = n * 2 + +open;
            m.goal(...(open ? GOAL.board(n) : GOAL.keys(n)), {
              way: false,
              nudge: open ? NUDGE.board : NUDGE.keys,
            });
          }
          return P.vehicle === car;
        });
        g.ui.unmark('first');
        m.did();
        /* she sits: nothing moves before the engines run */ car.setKin(true);
        m.after(() => !car.gone && car.setKin(false), true);
        let t = 0,
          ask = 0,
          last = -1;
        await m.until((dt) => {
          t += dt;
          if ((ask -= dt) <= 0) {
            ask = 1;
            void embark(m, w.loud);
          }
          const n = seated(w),
            of = crew(w);
          if (n * 9 + of !== last) {
            last = n * 9 + of;
            if (of) m.goal(...GOAL.mates(n, of), { way: false });
          }
          return n >= of || t > 11;
        });
        if (seated(w) < crew(w)) await m.guard(embark(m, true));
        if (crew(w)) m.chat([TALK.seated]);
        if (!w.loud) {
          m.goal(...GOAL.start, { way: false, nudge: NUDGE.start });
          await atWheel(
            m,
            'start',
            LABEL.start,
            car,
            () => true,
            () => w.loud,
          );
          m.did();
          if (!w.loud) {
            if (covered(w)) m.chat([TALK.quiet]);
            else {
              m.warn(TALK.heard);
              alarm(m, 'heard');
            }
          }
        }
        /* engines that start after the doors are shut: whose lock is still shut rides with her */ void embark(m, true);
        car.setKin(false);
        roll(m);
      },
    },
    {
      id: 'gate',
      enter: async (m) => {
        const g = m.g,
          k = keep(m),
          w = W(m),
          car = w.cars[0] as Car,
          P = hero(m),
          way = w.way,
          near = () => w.guards.some((s) => s.alive && flat(s.position, { x: GATE[0], z: GATE[1] }) < 9);
        let state = '',
          asked = false,
          sent = false;
        g.interact.add({
          id: 'lift',
          pos: at(g, BAR.at, 1),
          r: 2.2,
          label: LABEL.lift,
          priority: 6,
          enabled: () => P.state === 'foot' && !w.loud && !!w.bar && !w.bar.broken && w.bar.want < 1 && !near(),
          run: () => {
            w.bar!.want = 1;
            g.audio.play('metal_hit', { pos: w.bar!.o.position, vol: 0.4 });
            m.chat([TALK.lifted]);
          },
        });
        m.after(() => g.interact.remove('lift'), true);
        await m.until(() => {
          const open = !!w.bar && (w.bar.broken || w.bar.want >= 1),
            s = open ? 'away' : w.loud || way === 'wall' ? 'ram' : 'gate';
          if (s !== state) {
            state = s;
            m.goal(...GOAL[s], { way: false, nudge: NUDGE.gate });
          }
          const skill = (
            g.missions as unknown as {
              lead?: { skill?: { spent?: boolean; told?: string } };
            }
          ).lead?.skill;
          if (!sent && !w.loud && skill?.spent && skill.told === 'there') {
            sent = true;
            m.chat([TALK.sent]);
          }
          /* before the bar, standing: the man of the gate asks, and a paper answers */ const o = outOf(car.position) + car.model.hl;
          if (!open && !w.loud && P.vehicle === car && o > -7 && o < 0 && Math.abs(car.speed) < 1.2 && near()) {
            if (!asked) {
              asked = true;
              m.chat([TALK.ask]);
              if (way === 'wall') m.chat(TALK.bluff.wall);
              else
                void atWheel(m, 'paper', LABEL.paper, car, () => !w.loud && w.bar!.want < 1 && outOf(car.position) < 0).then((ok) => {
                  if (!ok || w.loud) return;
                  g.audio.play('cloth', { vol: 0.6 });
                  m.chat(TALK.bluff[way]);
                  w.bar!.want = 1;
                });
            }
          }
          return P.vehicle === car && outOf(car.position) > 13;
        });
        w.out = true;
        k.loud = w.loud;
        m.chat([TALK.out]);
      },
    },
    {
      id: 'run',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m);
        await m.guard(g.vehicles.need?.(['cruiser']));
        const fresh = !m.data.world,
          w = fresh ? stageRoad(m) : W(m),
          car = w.cars[0] as Car,
          C = w.convoy ?? roll(m);
        music(m, 'chase');
        m.tip = FAIL.car[1];
        let lost = 0,
          t = 0,
          after = k.loud ? 2 : 24,
          was = -1;
        C.onLost = (d) => {
          if (d.mine) return;
          m.warn(TALK.lost[lost++ % TALK.lost.length]);
          g.audio.play('ui_fail', { vol: 0.4 });
        };
        const left = () => C.cars.filter((d) => !d.out || d.mine).length,
          far = new Map<string, number>(),
          age = new Map<string, number>(),
          gone: { car: Vehicle; gun: { remove(): void } }[] = [],
          /** It shoots no more and stays behind; it goes once nobody is near. Its wheel is let go first: the convoy asks a car's body every frame. */ quit = (
            q: { off?: boolean; wheel: { most: number; over: boolean } | null },
            c: Vehicle,
            gun: { still: boolean; prey: Vehicle[]; remove(): void },
          ) => {
            q.off = true;
            w.rid++;
            gun.still = true;
            gun.prey = [];
            if (q.wheel) {
              q.wheel.most = 0;
              q.wheel.over = true;
              q.wheel = null;
            }
            gone.push({ car: c, gun });
          };
        m.each((dt) => {
          if (car.dead) return void m.fail(...FAIL.car);
          if (!w.hunters && (t += dt) > after) {
            pickups(m, k.loud ? 3 : 2);
            if (!w.hunters) after = 1e9;
          }
          for (let i = gone.length - 1; i >= 0; i--)
            if (flat(gone[i].car.position, car.position) > 150) {
              gone[i].gun.remove();
              gone.splice(i, 1);
            }
          (w.hunters?.cars ?? []).forEach((d, i) => {
            const q = d as unknown as {
                off?: boolean;
                wheel: { most: number; over: boolean } | null;
              },
              gun = d.gun;
            if (!gun || q.off) return;
            if (gun.fate) {
              q.off = true;
              w.rid++;
              return void m.chat([TALK.wreck]);
            }
            const near = Math.min(...C.cars.filter((c) => !c.out || c.mine).map((c) => flat(c.car.position, d.car.position))),
              s = near > 185 ? (far.get(d.id) ?? 0) + dt : 0,
              a = (age.get(d.id) ?? 0) + (near < 120 ? dt : 0);
            far.set(d.id, s);
            age.set(d.id, a);
            /* nobody of the convoy near for ten seconds: it has lost them. And a machine gun has only so many belts */ if (s > 10) {
              quit(q, d.car as Vehicle, gun);
              if (!hunting(m)) m.chat([TALK.shaken]);
            } else if (a > 70 + i * 22) {
              quit(q, d.car as Vehicle, gun);
              m.chat([TALK.spent]);
            }
          });
        });
        const gate = at(g, [YARD.gate[0], YARD.gate[1] + 3.5]),
          goal = () => {
            const n = left() * 10 + hunting(m);
            if (n === was) return;
            was = n;
            m.goal(...GOAL.run(left()), { nudge: NUDGE.run });
          };
        m.each(goal);
        let said = false;
        m.each(() => {
          if (!said && flat(car.position, gate) < 420) {
            said = true;
            m.chat([TALK.near]);
          }
        });
        await m.reach(...GOAL.run(left()), gate, {
          r: 26,
          car,
          label: LABEL.yard,
          nudge: NUDGE.run,
          beam: true,
        });
        if (hunting(m)) {
          m.warn(TALK.tail);
          let n = -1;
          await m.until(() => {
            const h = hunting(m);
            if (h !== n && h) {
              n = h;
              m.goal(...GOAL.shake(h), { left: () => hunting(m), way: false });
            }
            return !h;
          });
          m.did();
        }
        after = 1e9;
        await m.reach(...GOAL.into, at(g, [YARD.gate[0], YARD.gate[1] - 4.5]), {
          r: 4.5,
          car,
          label: LABEL.yard,
          way: false,
        });
        let wait = 0;
        await m.until((dt) => (wait += dt) > 14 || C.cars.every((d) => d.out || d.mine || flat(d.car.position, car.position) < 70));
        k.saved = left();
      },
    },
    {
      id: 'yard',
      enter: async (m) => {
        await m.guard(m.g.vehicles.need?.(['cruiser']));
        const g = m.g,
          k = keep(m),
          w = stageRoad(m),
          C = w.convoy,
          P = g.player,
          here = C ? C.cars.filter((d) => !d.out || d.mine).map((d) => d.car as Vehicle) : w.cars.slice(0, k.saved ?? 5);
        k.saved = here.length;
        await m.guard(g.ui.fade(1, 0.6));
        C?.end();
        w.hunters?.end();
        if (P.vehicle) g.vehicles.exit();
        here.forEach((c, i) => {
          const [x, z, yaw] = YARD.bays[i],
            v = c as Car;
          v.setAi(null);
          v.place(x, z, yaw, g.world.floorAt(x, z));
          /* other plates by morning */ (v.vis as unknown as { dress(k: string): void }).dress('hilux');
        });
        for (const c of w.cars) if (!here.includes(c)) c.remove();
        const d = YARD.dealer;
        m.person('dealer', 'elder_man', DEALER, { x: d[0], z: d[1], y: g.world.floorAt(...d), yaw: -0.6 }, { look: 7 });
        const e = YARD.her;
        m.put({ x: e[0], z: e[1], yaw: -2.9, y: g.world.floorAt(...e) });
        music(m, 'explore');
        await m.wait(0.8);
        void g.ui.fade(0, 1.2);
        const lines = here.length >= 5 ? TALK.yard5 : TALK.yardFew;
        for (const l of lines) await m.say(l[0], l[1]);
        const plan: Pair = PLAN.ways[k.way ?? 'staff'].name;
        m.facts = [
          [COUNT.time, took(k.t)],
          [FACTS.plan, plan],
          [FACTS.cars, num(here.length)],
          [FACTS.keys, num(k.keys)],
          [FACTS.quiet, num(k.loud ? 0 : 1)],
          [FACTS.shots, num(k.shots)],
        ];
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
