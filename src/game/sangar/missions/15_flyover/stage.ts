import type * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { as } from '../../../../actors/cast';
import { combat } from '../../../../combat';
import { foe } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { MADE } from '../../../../combat/stuff';
import { GunTruck } from '../../../../combat/truck';
import type { Soldier } from '../../../../combat/types';
import type { Game } from '../../../../core/types';
import type { Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { generator, rack, sandbags } from '../../props';
import { Rifle } from '../../rifle';
import { LEADS, THEM } from '../../words';
import { BAGS, CREW, DRIVE, NORTH, POST, POWER, RACK, WATCH, type Bags, type P2 } from './place';
import { LABEL, PLAN } from './words';
/** What stands at the foot of the flyover and who fights there: built once for a try, wherever play begins. */
export type Way = keyof typeof PLAN.ways;
export interface Keep {
  plan: Way | null;
  t: number;
  /** the man on the pavement went down without a sound */ quiet?: boolean;
}
export interface World {
  team: Team;
  rifle: Rifle;
  crew: Soldier[];
  watch: Soldier[];
  truck: GunTruck | null;
}
export const keep = (m: Run) => (m.data.keep ??= { plan: null, t: 0 }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  alive = (l: Soldier[]) => l.filter((s) => s.alive).length;
/** The floor at a place: the deck where the flyover runs over it, else the ground. */
export const on = (g: Game, [x, z]: P2, yaw = 0) => ({ x, z, yaw, y: g.world.decks?.at(x, z)?.y ?? g.world.floorAt(x, z) });
function put(m: Run, o: THREE.Object3D, at: P2, yaw = 0, up = 0) {
  const g = m.g;
  o.position.set(at[0], g.world.floorAt(...at) + up, at[1]);
  o.rotation.y = yaw;
  o.castShadow = o.receiveShadow = true;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
function solid(m: Run, at: P2, y: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(at[0], y, at[1], a, b, c, yaw);
  MADE.set(k.handle, stuff);
  m.after(() => {
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  });
}
function wall(m: Run, b: Bags) {
  const o = put(m, sandbags(b.n), b.at, b.yaw, -0.03);
  solid(m, b.at, o.position.y + 0.44, b.n * 0.25, 0.46, 0.2, b.yaw, 'earth');
}
const FRIENDS = [
  { id: 'arman', name: LEADS.jan[0], model: 'hero' as const, look: 0 },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif') },
  { id: 'omid', name: LEADS.ali[0], ...as('ali') },
];
/** He stands at `at`, his three friends behind him. */
export function stage(m: Run, at: { x: number; z: number; yaw: number }): World {
  if (m.data.world) return W(m);
  const g = m.g;
  m.put(on(g, [at.x, at.z], at.yaw));
  for (const b of BAGS) wall(m, b);
  const r = put(m, rack(), RACK, 0.2);
  solid(m, RACK, r.position.y + 0.21, 0.65, 0.21, 0.25, 0.2, 'wood');
  const e = put(m, generator(), POWER, 1.3);
  solid(m, POWER, e.position.y + 0.35, 0.45, 0.35, 0.3, 1.3, 'metal');
  const rifle = new Rifle(g, () => {}, 'ak');
  rifle.take({ spare: 90 });
  void combat(g).guns.give('makarov', { spare: 16, draw: false });
  const team = joinTeam(
    m,
    FRIENDS.map((f, i) => ({
      id: f.id,
      name: [f.name] as [string],
      model: f.model,
      look: f.look,
      at: { x: at.x - Math.sin(at.yaw) * 2.2 + Math.cos(at.yaw) * (i - 1) * 1.8, z: at.z - Math.cos(at.yaw) * 2.2 - Math.sin(at.yaw) * (i - 1) * 1.8, yaw: at.yaw },
      health: 130,
      gun: i === 2 ? ('svd' as const) : ('ak' as const),
      skill: 0.45,
    })),
    { bleed: 75 },
  );
  giveSigns(m, team);
  const k = keep(m);
  m.each((dt) => void (k.t += dt), true);
  m.after(() => rifle.drop());
  return (m.data.world = { team, rifle, crew: [], watch: [], truck: null });
}
/** The men of the post, at their places and looking up the street. */
export function crew(m: Run) {
  const g = m.g,
    w = W(m);
  w.crew = CREW.map((c, i) =>
    foe(m, c.kind, i, on(g, c.at, NORTH), { id: 'post' + i, name: THEM.one, squad: 'post', leader: i === 1, post: { x: POST[0], z: POST[1], r: c.kind === 'gunner' ? 4 : 30 } }),
  );
  mark(m, w.crew);
  return w.crew;
}
/** Two men up on the deck, and the pickup that comes down its east lane. */
export function deck(m: Run) {
  const g = m.g,
    w = W(m),
    y = (p: P2) => on(g, p).y;
  w.watch = WATCH.map((p, i) => foe(m, 'guard', 7 + i, on(g, p, NORTH), { id: 'deck' + i, name: THEM.one, squad: 'deck', leader: !i, post: { x: p[0], z: p[1], r: 40 } }));
  mark(m, w.watch);
  const [a, , , b] = DRIVE,
    t = (w.truck = new GunTruck(m, { from: { x: a[0], z: a[1], y: y(a) }, to: { x: b[0], z: b[1] }, id: 'deck_truck', name: LABEL.truck, health: 300 }));
  t.car.setAi({ mode: 'path', points: DRIVE, speed: 9 });
  /* up there it keeps its place: the roads under the deck are not its way */ m.each(() => {
    if (t.mode === 'hold') (t as unknown as { moveT: number }).moveT = 99;
  });
  minds(g).alarm(combat(g).me, 'them');
  return t;
}
function mark(m: Run, l: Soldier[]) {
  const g = m.g;
  for (const s of l) g.ui.mark({ id: s.person.id, pos: () => s.position, kind: 'enemy', near: 70 });
  m.each(() => {
    for (const s of l) if (!s.alive) g.ui.unmark(s.person.id);
  });
  m.after(() => l.forEach((s) => g.ui.unmark(s.person.id)));
}
