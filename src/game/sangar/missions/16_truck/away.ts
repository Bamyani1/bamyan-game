import type { Person } from '../../../../actors/person';
import type { Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Way } from '../../../life/kabul/chase/ways';
import { num, took } from '../../../../core/read';
import type { Run } from '../../../run';
import { Convoy, type Driven } from '../../pieces/convoy';
import { convoySounds, moneyTruck, StrongRoom } from '../../pieces/money_truck';
import { COUNT } from '../../words';
import { COURT, RIVER, ROOF, STOP, WAYS } from './place';
import { atWheel, flat, keep, move, on, route, spot, W } from './stage';
import { AWAY, FACTS, PLAN, VANISH, type Said } from './words';
/** Steps five and six: she drives the truck, their pickups come after her. Each one close behind costs money through the torn back door; a bag thrown out stops one for a while, Omid takes one from his roof. Whoever is rid of them hides the truck in the court; whoever is not runs for the river. */
interface Chase {
  truck: Car;
  pack: Convoy | null;
  /** pickups that still hunt */ left: () => Driven[];
  /** how many of them are within so many metres */ near: (r: number) => number;
}
const BAGS = 12,
  /** below this nothing more is lost */ LEAST = 4;
const P2 = (p: [number, number]) => ({ x: p[0], z: p[1] });
/** The pickups and what they do to the money. Made once for a try, from where the hunt begins. */
function chase(m: Run, truck: Car, way: Way, from: number, n: number, delay: number, late = false): Chase {
  if (m.data.chase) return m.data.chase as Chase;
  const g = m.g,
    k = keep(m),
    P = g.player,
    roof = P2(ROOF.at),
    c: Chase = {
      truck,
      pack: null,
      left: () => c.pack?.cars.filter((d) => d.gun && !d.gun.fate && !d.car.dead && d.wheel) ?? [],
      near: (r) => c.left().filter((d) => flat(d.car.position, truck.position) < r).length,
    };
  let t = 0,
    loss = 0,
    cool = 0,
    shot = n < 1;
  const up = g.world.floorAt(roof.x, roof.z) + ROOF.up;
  m.mark('omid', P.position.clone().set(roof.x, up + 1, roof.z), 'story', AWAY.roof);
  /* what is being said is said to its end first */ const news: Said[] = [],
    tell = (l: Said) => void (news.includes(l) || news.push(l));
  m.each((dt) => {
    if (news.length && !g.ui.talking) m.warn(news.shift()!);
    if (!c.pack && n > 0 && (t += dt) > delay) {
      c.pack = new Convoy(m, { cars: Array.from({ length: n }, (_, i) => ({ id: 'hunt' + i, kind: 'gun' as const })), way, at: Math.max(45, from), pace: 20 });
      c.pack.hunt(truck as Vehicle);
      tell(late ? AWAY.late : AWAY.hunt);
      g.audio.music('chase');
    }
    const on = P.vehicle === truck;
    /* one shot from the roof, at the first that comes by */ if (!shot && flat(truck.position, roof) < 170)
      for (const d of c.left()) {
        if (shot || flat(d.car.position, roof) > 80) continue;
        shot = true;
        const at = d.gun!.position.clone();
        g.audio.play('gun_long', { pos: P.position.clone().set(roof.x, up + 1.2, roof.z), vol: 1 });
        d.gun!.take({ at, dir: at.clone().set(roof.x - at.x, 0, roof.z - at.z).normalize().negate(), zone: 'head', bone: 'Head', damage: 1e5, power: 1.4, by: null });
        tell(AWAY.omid);
      }
    const by = on ? c.near(42) : 0;
    if (by && k.bags > LEAST && (loss += dt * by) > 8) {
      loss = 0;
      k.bags--;
      g.audio.play('coins', { vol: 0.8 });
      tell(AWAY.lost);
    }
    cool -= dt;
    if (on && cool <= 0 && k.bags > LEAST && g.input.pressed('KeyG')) {
      const d = c.left().sort((a, b) => flat(a.car.position, truck.position) - flat(b.car.position, truck.position))[0];
      if (d && flat(d.car.position, truck.position) < 90) {
        cool = 2.5;
        k.bags--;
        d.wheel!.stall = 7;
        g.audio.play('money_bag', { vol: 0.9 });
        m.remark(AWAY.dropped);
      }
    }
    g.ui.meter(on ? AWAY.bags : null, k.bags, BAGS);
  }, true);
  convoySounds(m);
  m.after(() => g.ui.meter(null));
  return (m.data.chase = c);
}
/** She sits in the truck at `at` on their way: where a step begins anew. */
async function seat(m: Run, at: { x: number; z: number; yaw: number; y: number }) {
  const g = m.g;
  let truck = m.cars.get('truck') as Car | undefined;
  if (m.data.world && truck && !truck.dead && g.player.vehicle === truck) return truck;
  await m.guard(moneyTruck(g));
  await move(m, at);
  truck = m.car('truck', 'truck', at, { look: 'armored', health: 2600 }) as Car;
  g.vehicles.enter(truck as Vehicle);
  return truck;
}
export async function away(m: Run) {
  const g = m.g,
    k = keep(m),
    plan = (k.plan ??= 'jam'),
    way = route(g, WAYS[k.way]) ?? route(g, WAYS.east);
  if (!way) throw new Error('no way for the money truck');
  const at = way.bridge[0] + STOP[plan],
    truck = await seat(m, spot(g, way, at + 2)),
    w = W(m),
    old = m.data.convoy as Convoy | undefined;
  /* her friends stay and hold the road */ w.team.remove();
  const bus = plan === 'deck' ? (m.cars.get('bus') as Car | undefined) : undefined;
  if (bus && !bus.dead) {
    const pts: [number, number][] = [],
      from = bus.position.clone(),
      side = spot(g, way, at + 18, spot(g, way, at + 18).right - 1.5);
    for (let s = at + 50; s < Math.min(way.path.len - 5, at + 700); s += 50) pts.push([spot(g, way, s).x, spot(g, way, s).z]);
    atWheel(m, bus);
    bus.setAi({ mode: 'path', points: pts, speed: 16 });
    m.chat([AWAY.bus]);
    let t = 0;
    m.each((dt) => {
      if (t < 0 || (t += dt) < 8) return;
      t = -1;
      /* wedged against the railing: he has it along the kerb at least */ if (flat(bus.position, from) < 9) bus.setAi(null), bus.place(side.x, side.z, side.yaw, side.y);
    });
  }
  m.chat([AWAY.stay, ...AWAY.where]);
  if (plan === 'escort') old?.get('back')?.gun?.remove();
  const c = chase(m, truck, way, at - (plan === 'deck' ? 240 : 180), plan === 'escort' ? 1 : 2, plan === 'jam' ? 6 : plan === 'deck' ? 12 : k.quiet ? 35 : 8, plan === 'escort');
  m.mark('corner', g.player.position.clone().set(COURT.corner[0], g.world.floorAt(...COURT.corner) + 0.3, COURT.corner[1]), 'objective', AWAY.corner, true);
  m.goal(...AWAY.go, { way: false });
  m.teach('truck-bag', AWAY.drop, { when: () => g.player.vehicle === truck && c.left().length > 0 });
  await m.until(() => flat(truck.position, P2(COURT.corner)) < 24 || truck.position.z > COURT.turn[1] + 70);
  k.hunt = c.left().length;
  g.ui.unmark('corner');
  m.did();
}
/** The end: behind the truck, her rifle on her back. Her friends open its doors, and there lies what is left of the money. */
function gather(m: Run, truck: Car) {
  const g = m.g,
    P = g.player,
    q = truck.position,
    hl = truck.model.hl,
    /* metres left of the truck's middle and behind its back */ at = (l: number, b: number) => {
      const x = q.x + truck.left.x * l - truck.fwd.x * (hl + b),
        z = q.z + truck.left.z * l - truck.fwd.z * (hl + b);
      return { x, z, y: g.world.floorAt(x, z, q.y + 1) };
    },
    free = (g.physics.raycast(q.clone().setY(q.y + 1.2), truck.fwd.clone().setY(0).normalize().negate(), hl + 7)?.dist ?? hl + 7) - hl,
    me = at(0.3, Math.max(2.2, Math.min(4.6, free - 2.2))),
    store = new StrongRoom(m, truck, { bags: keep(m).bags });
  if (P.vehicle) g.vehicles.exit();
  (truck as unknown as { locked: boolean }).locked = true;
  m.put({ ...me, yaw: Math.atan2(q.x - me.x, q.z - me.z) });
  W(m).rifle?.sling(true);
  (
    [
      ['arman', 2.3, 0.9],
      ['sohrab', -2.3, 0.7],
      ['omid', -3.1, 2.1],
    ] as const
  ).forEach(([id, l, b]) => {
    const n = m.people.get(id) as unknown as Person | undefined,
      p = at(l, b);
    /* Sohrab may still sit in the bus */ n?.ride?.end(false);
    if (n && !n.gone && !n.down) n.stands(P.position.clone().set(p.x, p.y, p.z), Math.atan2(me.x - p.x, me.z - p.z));
  });
  store.open();
}
export async function vanish(m: Run) {
  const g = m.g,
    k = keep(m),
    way = route(g, WAYS[k.way]) ?? route(g, WAYS.east);
  if (!way) throw new Error('no way for the money truck');
  const fresh = !m.data.chase,
    truck = await seat(m, on(g, COURT.corner, Math.PI / 2));
  if (fresh) W(m).team.remove();
  const c = chase(m, truck, way, way.bridge[1] + 30, fresh ? (k.hunt ?? 1) : 0, 1.5),
    P = g.player,
    court = P2(COURT.mid),
    river = P2(RIVER),
    pin = (p: { x: number; z: number }) => P.position.clone().set(p.x, g.world.floorAt(p.x, p.z) + 0.3, p.z);
  m.mark('court', pin(court), 'objective', VANISH.court, true);
  m.mark('river', pin(river), 'place', VANISH.river, true);
  m.goal(...VANISH.goal, { way: false });
  let told = 0;
  await m.until((dt) => {
    told -= dt;
    if (flat(truck.position, river) < 24) return (k.gone = false), true;
    if (flat(truck.position, court) > 17 || Math.abs(truck.speed) > 1.5) return false;
    if (!c.near(150)) return (k.gone = true);
    if (told <= 0) (told = 9), m.warn(VANISH.seen);
    return false;
  });
  for (const id of ['court', 'river', 'omid']) g.ui.unmark(id);
  m.did();
  /* the end: in the dark the pickups are gone, and her friends are with her */ await m.guard(g.ui.fade(1, 0.6));
  c.pack?.end();
  g.ui.meter(null);
  if (k.gone) g.sky.set(21.5);
  else k.bags = Math.min(k.bags, BAGS - 3);
  gather(m, truck);
  g.audio.music('explore');
  void g.ui.fade(0, 0.9);
  await m.walk(k.gone ? VANISH.quiet : VANISH.loud);
  m.facts = [
    [COUNT.time, took(k.t)],
    [FACTS.plan, PLAN.ways[k.plan ?? 'jam'].name],
    [FACTS.bags, num(k.bags)],
    [FACTS.end, k.gone ? FACTS.quiet : FACTS.loud],
  ];
}
