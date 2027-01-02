import { combat } from '../../../../combat';
import { foe } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import type { Pair } from '../../../../core/read';
import type { Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Run } from '../../../run';
import { Papers, type Ask, type Paper } from '../../pieces/papers';
import { THEM } from '../../words';
import { LOT } from './place';
import { alive, flat, hero, keep, move, on } from './stage';
import { FAIL2, STEAL, type Plan } from './words';
/** Step three: out of the Dark Army's car yard comes what the plan needs. A lorry or a bus may cost shots; their own pickup only counts if nobody heard it go. */
const O = STEAL.order,
  order = (id: string, day: Pair, car: Pair): Paper => ({
    id,
    name: O.name,
    color: 'white',
    head: O.head,
    rows: [
      ['day', O.rows.day, day],
      ['car', O.rows.car, car],
      ['at', O.rows.at, O.post],
    ],
    seal: {},
  }),
  is = (part: string, want: Pair) => (p: Paper) => p.rows?.find((r) => r[0] === part)?.[2][0] === want[0];
/** Three forged orders; only the last names the pickup and the day she saw at the post. */
export const ORDERS: Paper[] = [order('order1', O.thursday, O.front), order('order2', O.wednesday, O.rear), order('order3', O.thursday, O.rear)];
/** What the man at the post reads, one line after the other. */
export const ASKS: Ask[] = [
  { part: 'seal', ok: (p) => !!p.seal, bad: O.bad.seal },
  { part: 'day', ok: is('day', O.thursday), bad: O.bad.day },
  { part: 'car', ok: is('car', O.rear), bad: O.bad.car },
];
const ID: Record<Plan, string> = { jam: 'lorry', deck: 'bus', escort: 'relief' },
  /** what blocks the road has to outlast the fight: Sohrab drives the bus away afterwards */ TOUGH = 6000;
/** The car of a plan: a light lorry, a minibus, or a pickup in their colour. */
export function wheels(m: Run, plan: Plan, at: { x: number; z: number; yaw: number; y: number }, locked = false): Car {
  const v = plan === 'jam' ? m.car(ID.jam, 'truck', at, { look: 'canter', locked, health: TOUGH }) : plan === 'deck' ? m.car(ID.deck, 'van', at, { look: 'minibus', locked, health: TOUGH }) : m.car(ID.escort, 'hilux', at, { color: 0x5d5646, locked });
  return v as Car;
}
export const mine = (m: Run, plan: Plan) => m.cars.get(ID[plan]) as Car | undefined;
/** From behind, an arm round his neck: only while he has not made her out. */
export function quiet(m: Run, s: Soldier, then?: () => void) {
  const g = m.g,
    P = hero(m),
    n = s.person,
    id = 'hold-' + n.id,
    behind = () => Math.sin(n.yaw) * (P.position.x - n.position.x) + Math.cos(n.yaw) * (P.position.z - n.position.z) < 0.15,
    trace = () => minds(g).of(s)?.senses.of(combat(g).me),
    sure = () => (trace()?.sure ?? 0) >= 1,
    off = () => g.interact.remove(id);
  g.interact.add({
    id,
    pos: () => n.position,
    r: 2.1,
    label: STEAL.hold,
    priority: 6,
    enabled: () => s.alive && !s.resting && !sure() && behind() && P.state === 'foot',
    run: async () => {
      off();
      s.rest(true);
      g.audio.play('cloth', { vol: 0.9 });
      if (!(await m.guard(P.takeDown(n)))) n.struck(999, P.position, false);
      then?.();
    },
  });
  m.after(off, true);
  m.each(() => {
    if (!s.alive) return off();
    /* who creeps up straight behind him has the time to press the key */ const t = trace();
    if (t && P.crouching && behind() && flat(P.position, n.position) < 3.5) t.sure = Math.min(t.sure, 0.5);
  });
}
/** She looks through the three orders and takes one. */
export async function pick(m: Run) {
  const papers = new Papers(m);
  let i = -1;
  while (i < 0) i = await papers.choose(ORDERS, O.title, O.take, null);
  return i;
}
export async function steal(m: Run) {
  const g = m.g,
    k = keep(m),
    plan = (k.plan ??= 'jam'),
    w = await move(m, { x: LOT.from[0], z: LOT.from[1], yaw: 0 });
  g.audio.music('tense');
  w.team.fire = 'hold';
  w.team.sign('stay');
  if (plan === 'escort' && k.paper === undefined) {
    m.chat(O.talk);
    await m.wait(1.2);
    k.paper = await pick(m);
  }
  m.chat(STEAL.talk[plan]);
  const car = (['jam', 'deck', 'escort'] as Plan[]).map((p) => wheels(m, p, on(g, LOT.cars[p]), p !== plan))[['jam', 'deck', 'escort'].indexOf(plan)],
    men = LOT.men.map((q, i) => foe(m, q.kind, i, on(g, q.at, q.yaw), { id: 'lot' + i, name: THEM.one, squad: 'lot', leader: i === 0, round: q.round?.map(([x, z]) => ({ x, z, wait: 3 })) }));
  m.data.lot = men;
  /* the pickup's key hangs on the belt of the man at the mouth */ if (plan === 'escort') (car as unknown as { locked: boolean }).locked = true;
  men.forEach((s, i) =>
    quiet(m, s, () => {
      if (i || plan !== 'escort') return;
      (car as unknown as { locked: boolean }).locked = false;
      m.remark(STEAL.key);
    }),
  );
  let loud = false;
  m.each(() => {
    if (loud || !minds(g).squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length)) return;
    loud = k.alarm = true;
    if (plan === 'escort') return void m.fail(...FAIL2.loud);
    w.team.fire = 'free';
    w.team.sign('come');
    g.audio.music('chase');
    m.warn(STEAL.loud);
  });
  m.near('men', () => alive(men));
  await m.ride(...STEAL.goal[plan], car as Vehicle, STEAL.label[plan], { nudge: STEAL.nudge, way: false });
  w.team.sign('come');
  m.chat([STEAL.got]);
}
