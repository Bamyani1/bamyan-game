import type { Person } from '../../../../actors/person';
import type { Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Run } from '../../../run';
import { Convoy, type Member } from '../../pieces/convoy';
import { moneyTruck } from '../../pieces/money_truck';
import { HALT, TAIL as T, WAYS } from './place';
import { idlers, post } from './post';
import { ctx, flat, keep, route, spot, stage } from './stage';
import { FAIL, GOAL, LABEL, NUDGE, TAIL } from './words';
/** Step one: behind the convoy in a Corolla, from a street of the north to the far side of the flyover. Too near without a car between and the rear gunner makes her out; too far and they are gone. */
export const CARS: Member[] = [
  { id: 'front', kind: 'gun', health: 260 },
  { id: 'truck', kind: 'armored' },
  { id: 'back', kind: 'gun', health: 260 },
];
const pr = [0, 0],
  /** metres: nearer than this without a car between, and he begins to look */ NEAR = 38,
  CLOSE = 9,
  FAR = 150,
  /** seconds out of sight until they are gone */ GONE = 12;
export async function tail(m: Run) {
  const g = m.g,
    k = keep(m);
  await m.guard(moneyTruck(g));
  k.way = m.tries % 2 ? 'north' : 'east';
  const way = route(g, WAYS[k.way]) ?? route(g, WAYS.east);
  if (!way) throw new Error('no way for the money truck');
  const foot = way.bridge[0],
    end = way.bridge[1] + T.past,
    s0 = foot - T.from,
    /* she waits where they will come by: her car at the kerb, its nose their way */ mine = s0 + 150,
    here = spot(g, way, mine),
    kerb = spot(g, way, mine, here.right - 1.15),
    feet = spot(g, way, mine - 1, here.right + 0.9);
  stage(m, { x: feet.x, z: feet.z, yaw: feet.yaw + Math.PI / 2 });
  post(m);
  const men = idlers(m),
    car = m.car('corolla', 'corolla', { x: kerb.x, z: kerb.z, yaw: kerb.yaw, y: kerb.y }, { color: 0xb8b4a6 }) as Car,
    c = new Convoy(m, { cars: CARS, way, at: s0, pace: T.pace, street: true });
  m.after(() => c.end(), true);
  let seen = false;
  c.onAlarm = () => void (seen = true);
  m.chat(TAIL.wait);
  await m.ride(...GOAL.car, car as Vehicle, LABEL.car, { nudge: NUDGE.car });
  c.go();
  m.chat([TAIL.come]);
  const back = c.get('back')!,
    along = (p: { x: number; z: number }, guess: number) => way.path.project(p.x, p.z, guess, 500, pr);
  let me = mine,
    heat = 0,
    gone = 0,
    passed = false,
    told = 0,
    said = { road: false, post: false, deck: false },
    halt = 0;
  m.mark('truck', () => c.get('truck')!.car.position, 'vehicle', LABEL.truck);
  m.after(() => g.ui.meter(null), true);
  await m.until((dt) => {
    const P = g.player,
      p = (P.vehicle ?? P).position,
      last = back.wheel?.s ?? along(back.car.position, me);
    me = along(p, me);
    const off = pr[1],
      gap = last - me - back.car.model.hl - car.model.hl;
    if (car.dead) return (m.fail(...FAIL.car), true);
    if (!passed && gap > 6) {
      passed = true;
      m.goal(...GOAL.tail, { way: false, nudge: NUDGE.tail });
      m.chat([TAIL.go]);
    }
    /* cars between her and the last pickup hide her */ let between = 0;
    if (gap > 0)
      for (const q of ctx(g).list) {
        if (q === car || q.dead || c.cars.some((d) => d.car === q)) continue;
        const s = way.path.project(q.position.x, q.position.z, me, gap + 20, pr);
        if (pr[1] < 5 && s > me + 3 && s < last - 3) between++;
      }
    /* in front of them she is in the gunner's eyes as well, and far in front she learns nothing */ const ahead = gap < -4 && (passed || Math.abs(car.speed) > 2),
      bare = P.vehicle === car && (ahead ? gap > -45 : passed && gap < (between ? CLOSE : NEAR));
    heat = Math.max(0, Math.min(1, heat + dt * (bare ? 0.12 + 0.34 * (1 - Math.max(0, gap) / NEAR) : -0.14)));
    const far = passed ? gap > FAR || gap < -45 || off > 45 || P.vehicle !== car : ahead && gap < -45;
    gone = far ? gone + dt : Math.max(0, gone - dt * 2);
    g.ui.meter(heat > 0.04 ? LABEL.seen : gone > 2 ? LABEL.lost : null, heat > 0.04 ? heat : GONE - gone, heat > 0.04 ? 1 : GONE);
    if ((told -= dt) <= 0) {
      if (heat > 0.3 || (gone > 3 && gap < 0)) (told = 8), m.warn(gap < 0 ? TAIL.ahead : TAIL.near);
      else if (gone > 3) (told = 8), m.warn(TAIL.far);
    }
    if (seen || heat >= 1) return (c.alarm('told'), m.fail(...FAIL.seen), true);
    if (gone > GONE) return (m.fail(...FAIL.lost), true);
    /* what she learns on the way */ const lead = c.s;
    if (!said.road && lead > foot - 520) (said.road = true), m.chat(TAIL.road);
    if (!said.post && last > foot - HALT.before) {
      said.post = true;
      halt = HALT.secs;
      c.stop();
      look(men[3], back.car);
      m.chat(TAIL.post);
    }
    if (halt > 0 && (halt -= dt) <= 0) c.go();
    if (!said.deck && lead > foot + 230) (said.deck = true), m.chat(TAIL.deck);
    return last > end && me > way.bridge[1] - 60;
  });
  g.ui.meter(null);
  g.ui.unmark('truck');
  m.did();
  await m.walk(TAIL.done);
  void flat;
}
/** The man of the post walks round the last pickup, and back to his place. */
function look(n: Person | undefined, v: Car) {
  if (!n) return;
  const home = n.position.clone(),
    at = (f: number, l: number): [number, number] => [v.position.x + v.fwd.x * f + v.left.x * l, v.position.z + v.fwd.z * f + v.left.z * l],
    round = [at(0, 2.2), at(-4, 2), at(-4, -2), at(0, -2.2), [home.x, home.z] as [number, number]];
  let i = 0;
  const next = () => {
    if (i >= round.length) return;
    const [x, z] = round[i++];
    void Promise.resolve(n.walkTo(x, z, { stop: 0.5 })).then(next, () => {});
  };
  next();
}
