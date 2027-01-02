import { enemy } from '../../../../actors/people';
import type { Person } from '../../../../actors/person';
import { foe, KINDS } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import type { Npc, Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Way } from '../../../life/kabul/chase/ways';
import type { Run } from '../../../run';
import { Convoy } from '../../pieces/convoy';
import { moneyTruck } from '../../pieces/money_truck';
import { Papers } from '../../pieces/papers';
import { THEM } from '../../words';
import { HALT, LOT, STOP, TAIL as T, WAYS } from './place';
import { help, idlers, post } from './post';
import { alive, flat, keep, move, on, route, spot, toBus, W } from './stage';
import { ASKS, mine, ORDERS, pick, wheels } from './steal';
import { CARS } from './tail';
import { FAIL2, GUARD, LABEL, STEAL, STOPS, type Plan } from './words';
/** Step four: the truck is stopped. With a lorry across its lane in the jam, with a bus on top of the flyover, or from inside, as its own rear escort with one false order. */
const pr = [0, 0];
/** The goal says how many still fight. */
async function fight(m: Run, left: () => number) {
  let was = -1;
  m.near('men', left);
  await m.until(() => {
    const n = left();
    if (n !== was && n) {
      was = n;
      m.goal(...STOPS.fight(n), { left, way: false });
    }
    return !n;
  });
  m.did();
}
/** Her car stands on the mark; true when it does, false when it is a wreck. */
async function park(m: Run, car: Car, here: { x: number; y: number; z: number }, plan: Plan) {
  const g = m.g,
    P = g.player;
  let ok = true;
  m.mark('block', P.position.clone().set(here.x, here.y + 0.3, here.z), 'objective', STEAL.label[plan], 'here');
  m.goal(...STOPS.park[plan], { nudge: STOPS.nudge });
  await m.until(() => {
    if (car.dead) return (ok = false), m.fail(...FAIL2.wreck), true;
    return P.vehicle === car && flat(car.position, here) < 5.5 && Math.abs(car.speed) < 0.8;
  });
  g.ui.unmark('block');
  if (ok) m.did();
  return ok;
}
/** A car across their lane, and then the guns: the escort, the crew that gets out of the truck, and in the jam the men of the post. */
async function block(m: Run, c: Convoy, way: Way, at: number, car: Car, plan: Plan) {
  const g = m.g,
    w = W(m),
    k = keep(m),
    here = spot(g, way, at + 18);
  if (!(await park(m, car, here, plan))) return false;
  await m.leave(...STOPS.out);
  c.go();
  m.warn(STOPS.come);
  w.team.fire = 'hold';
  m.goal(...STOPS.wait, { way: false });
  const front = c.get('front')!,
    truck = c.get('truck')!.car;
  let held = 0,
    hot = false,
    ok = true;
  c.onAlarm = () => {
    hot = true;
    /* they do not drive on into the guns */ c.stop();
  };
  await m.until((dt) => {
    if (!held && (front.wheel?.s ?? c.s) > at - 2) {
      if (flat(car.position, here) > 9) return (ok = false), m.fail(...FAIL2.through), true;
      c.stop();
      held = 0.01;
      m.warn(STOPS.held);
    }
    if (held && (held += dt) > 7) c.alarm('shut', car.position);
    return hot;
  });
  if (!ok) return false;
  m.did();
  w.team.fire = 'free';
  g.audio.music('chase');
  const men: Soldier[] = (m.data.foes = []),
    yaw = Math.atan2(truck.fwd.x, truck.fwd.z);
  (plan === 'deck' ? (['guard', 'runner', 'guard'] as const) : (['guard', 'runner'] as const)).forEach((kind, i) => {
    const side = i % 2 ? -2.6 : 2.6,
      f = 1.5 - i * 1.5;
    men.push(foe(m, kind, i, on(g, [truck.position.x + truck.left.x * side + truck.fwd.x * f, truck.position.z + truck.left.z * side + truck.fwd.z * f], yaw), { id: 'crew' + i, name: THEM.one, squad: 'truck', leader: i === 0 }));
  });
  minds(g).alarm();
  m.warn(STOPS.crew);
  const due = plan === 'jam' ? (k.alarm ? 8 : 18) : k.alarm ? 30 : 0;
  let t = 0,
    helped = !due;
  m.each((dt) => {
    if (helped || (t += dt) < due) return;
    helped = true;
    /* from the ground nobody finds his way up in time: they come up the flyover's slope */ men.push(...(plan === 'jam' ? help(m, 3, truck.position) : help(m, 2, truck.position, spot(g, way, at - 115))));
    minds(g).alarm();
    m.warn(STOPS.help);
  });
  await fight(m, () => alive(men) + c.guns.length);
  k.quiet = false;
  w.team.sign('come');
  g.audio.music('tense');
  m.chat([STOPS.won]);
  if (plan === 'deck') toBus(m, car);
  return true;
}
/** In their own pickup: the order is read at the post, the old rear pickup pulls out, she rides behind the truck, and on top one false order sends the front pickup away. */
async function escort(m: Run, c: Convoy, way: Way, foot: number, car: Car) {
  const g = m.g,
    k = keep(m),
    P = g.player,
    guard = idlers(m)[3],
    halt = foot - HALT.before,
    lane = spot(g, way, halt - 16),
    kerb = (s: number) => spot(g, way, s, lane.right - 1.3),
    here = kerb(halt - 16);
  if (!(await park(m, car, here, 'escort'))) return false;
  await m.leave(...STOPS.show);
  const home = guard.position.clone();
  await m.guard(Promise.resolve(guard.walkTo(P.position.x + 0.9, P.position.z - 1.1, { stop: 1.3 })).catch(() => {}));
  /* after a wrong one she chooses again */ if (k.paper === undefined) k.paper = await pick(m);
  const read = await new Papers(m).show(guard as unknown as Npc, ORDERS[k.paper ?? 0], ASKS, { who: GUARD, good: STEAL.order.good });
  if (!read.ok) return m.fail(...FAIL2.paper), false;
  void Promise.resolve(guard.walkTo(home.x, home.z, { stop: 0.5 })).catch(() => {});
  await m.ride(...STOPS.back, car as Vehicle, STEAL.label.escort, { way: false });
  c.go();
  m.warn(STOPS.come);
  m.goal(...STOPS.due, { way: false });
  const back = c.get('back')!,
    truck = c.get('truck')!,
    front = c.get('front')!;
  await m.until(() => (back.wheel?.s ?? 0) > halt);
  c.stop();
  await m.wait(2.5);
  /* the old pickup pulls out to the kerb */ const old = back.car;
  c.free('back');
  old.setAi({ mode: 'path', points: [9, 17].map((d) => [kerb(halt + d).x, kerb(halt + d).z] as [number, number]), speed: 4 });
  m.goal(...STOPS.place, { way: false });
  /* air between her and the truck while she is in its lane, else 99 */ const behind = () => {
    const ts = truck.wheel?.s ?? halt;
    way.path.project(truck.car.position.x, truck.car.position.z, ts, 40, pr);
    const lane = pr[0],
      s = way.path.project(car.position.x, car.position.z, ts, 90, pr);
    return Math.abs(pr[0] - lane) < 3 ? ts - s - truck.car.model.hl - car.model.hl : 99;
  };
  let t = 0,
    ok = true;
  await m.until((dt) => {
    if ((t += dt) > 45) return (ok = false), m.fail(...FAIL2.late), true;
    const gap = behind();
    return P.vehicle === car && gap > 0.5 && gap < 18;
  });
  if (!ok) return false;
  m.did();
  c.go();
  m.goal(...STOPS.follow, { way: false });
  m.after(() => {
    g.ui.meter(null);
    m.data.ownT = false;
  }, true);
  let miss = 0,
    asked = false;
  await m.until((dt) => {
    const s = truck.wheel?.s ?? 0;
    miss = behind() > 40 || P.vehicle !== car ? miss + dt : Math.max(0, miss - dt);
    g.ui.meter(miss > 0.5 ? STOPS.missed : null, 7 - miss, 7);
    if (miss > 7) return (ok = false), m.fail(...FAIL2.gap), true;
    if (!asked && s > foot + 150) {
      asked = true;
      /* T is the radio now, not the taxi */ m.data.ownT = true;
      m.goal(...STOPS.radio, { way: false });
    }
    if (asked && g.input.pressed('KeyT')) return true;
    if (s > way.bridge[1] - 70) return (ok = false), m.fail(...FAIL2.over), true;
    return false;
  });
  g.ui.meter(null);
  if (!ok) return false;
  m.did();
  g.audio.play('radio_on', { vol: 0.8 });
  await m.walk(STOPS.said);
  /* the front pickup hurries on alone, the truck halts */ front.out = true;
  if (front.wheel) (front.wheel.most = 21), (front.wheel.haste = 1.3);
  c.stop();
  let gone = 0;
  m.each((dt) => {
    if (gone >= 0 && (gone += dt) > 16) {
      gone = -1;
      front.gun?.remove();
    }
  }, true);
  m.warn(STOPS.alone);
  await m.until(() => Math.abs(truck.car.speed) < 0.5);
  const v = truck.car,
    yaw = Math.atan2(v.fwd.x, v.fwd.z),
    crew = [2.5, -2.5].map((side, i) => enemy(m, 'cab' + i, KINDS.guard.rank, i + 2, on(g, [v.position.x + v.left.x * side + v.fwd.x * 1.5, v.position.z + v.left.z * side + v.fwd.z * 1.5], yaw + Math.PI), { name: THEM.one }) as unknown as Person);
  m.goal(...STOPS.crewGoal, { way: false });
  await m.until(() => !P.vehicle && flat(P.position, v.position) < 8);
  m.did();
  m.warn(STOPS.hands);
  for (const n of crew) void Promise.resolve(n.walkTo(n.position.x - v.fwd.x * 70, n.position.z - v.fwd.z * 70, { run: true })).catch(() => {});
  let run = 0;
  m.each((dt) => {
    if (run >= 0 && (run += dt) > 12) {
      run = -1;
      for (const n of crew) if (!n.gone) n.remove();
    }
  }, true);
  await m.wait(1.5);
  k.quiet = true;
  return true;
}
export async function stop(m: Run) {
  const g = m.g,
    k = keep(m),
    plan = (k.plan ??= 'jam');
  await m.guard(moneyTruck(g));
  const way = route(g, WAYS[k.way]) ?? route(g, WAYS.east);
  if (!way) throw new Error('no way for the money truck');
  let car = mine(m, plan);
  if (!m.data.world || !car || car.dead || g.player.vehicle !== car) {
    const o = on(g, LOT.out, Math.PI / 2);
    await move(m, o);
    car = wheels(m, plan, o);
    g.vehicles.enter(car as Vehicle);
  }
  /* the men of the car yard are left behind */ for (const s of (m.data.lot as Soldier[] | undefined) ?? []) {
    s.remove();
    if (!s.person.gone) s.person.remove();
  }
  m.data.lot = undefined;
  post(m);
  g.audio.music('tense');
  const foot = way.bridge[0],
    at = foot + STOP[plan],
    /* they wait out of sight, far up the road */ c = new Convoy(m, { cars: CARS, way, at: foot - 800, pace: T.pace, street: true }),
    truck = c.get('truck')!.car;
  m.data.convoy = c;
  let burnt = false;
  m.each(() => {
    if (truck.dead && !burnt) (burnt = true), m.fail(...FAIL2.truck);
  });
  if (!(plan === 'escort' ? await escort(m, c, way, foot, car) : await block(m, c, way, at, car, plan))) return;
  /* they hold the road: nobody looks for a seat in the truck */ for (const q of W(m).team.mates) q.order('stay');
  const v = c.free('truck') ?? (truck as Vehicle);
  await m.ride(...STOPS.truck, v, LABEL.truck, { way: false });
}
