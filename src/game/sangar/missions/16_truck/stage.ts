import type { Hero } from '../../../../actors/player';
import { as } from '../../../../actors/cast';
import { combat } from '../../../../combat';
import { MADE } from '../../../../combat/stuff';
import type { Soldier } from '../../../../combat/types';
import type { Person } from '../../../../actors/person';
import type { Game, Vehicle } from '../../../../core/types';
import type { Car, Ctx } from '../../../../vehicles/car';
import { Ways, type Way } from '../../../life/kabul/chase/ways';
import type { Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { Rifle } from '../../rifle';
import { LEADS } from '../../words';
import { ROOF, type P2, type Via } from './place';
import type { Plan } from './words';
/** Who is there in every step of the money truck job, and what a try has to remember. */
export interface Keep {
  plan: Plan | null;
  /** seconds played */ t: number;
  /** which way they came when she followed them */ way: 'east' | 'north';
  /** the stop went without a shot */ quiet?: boolean;
  /** money bags still in the truck */ bags: number;
  /** nobody saw where the truck went */ gone?: boolean;
  /** which forged order she took */ paper?: number;
  /** shots in their car yard: the post is awake */ alarm?: boolean;
  /** pickups still behind her when she turned into the street of the court */ hunt?: number;
}
export interface World {
  team: Team;
  rifle: Rifle | null;
}
/** `&plan=deck` in the address takes a plan without the sheet, `&hunt=0` begins the last step with nobody behind her: for tests that begin at a later step. */
export const keep = (m: Run) => (m.data.keep ??= { plan: (m.g.q.get('plan') as Plan | null) ?? null, t: 0, way: 'east', bags: 12, hunt: m.g.q.get('hunt') ? Number(m.g.q.get('hunt')) : undefined }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  alive = (l: Soldier[]) => l.filter((s) => s.alive).length,
  ctx = (g: Game) => (g.vehicles as unknown as { ctx: Ctx }).ctx,
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** The floor at a place: the deck where the flyover runs over it, else the ground. */
export const on = (g: Game, [x, z]: P2, yaw = 0) => ({ x, z, yaw, y: g.world.decks?.at(x, z)?.y ?? g.world.floorAt(x, z) });
/** A way for cars through these places; null where the streets give none. */
export const route = (g: Game, via: Via[], seed = 1): Way | null => new Ways(ctx(g).roads, g.world.roads, g.world.nodes).through(via, seed);
/** A point on a way: `s` metres along it, `lat` metres right of its line. */
const o7 = [0, 0, 0, 0, 0, 0, 0];
export function spot(g: Game, w: Way, s: number, lat?: number) {
  const i = Math.max(0, Math.min(w.home.length - 1, Math.round(s / 2.5)));
  w.path.at(s, o7, lat ?? w.home[i]);
  const [x, z] = o7;
  return { x, z, yaw: Math.atan2(o7[2], o7[3]), y: (o7[6] ? g.world.decks?.at(x, z, 2)?.y : undefined) ?? g.world.heightAt(x, z), right: w.right[i], left: w.left[i] };
}
/** A box that stops people, cars and bullets, gone with the mission. */
export function solid(m: Run, at: P2, y: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(at[0], y, at[1], a, b, c, yaw);
  MADE.set(k.handle, stuff);
  m.after(() => {
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  });
}
const FRIENDS = [
  { id: 'arman', name: LEADS.jan[0], model: 'hero' as const, look: 0 },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif') },
  { id: 'omid', name: LEADS.ali[0], ...as('ali') },
];
/** She stands at `at`, her three friends behind her. Built once for a try, wherever play begins. */
export function stage(m: Run, at: { x: number; z: number; yaw: number; y?: number }): World {
  if (m.data.world) return W(m);
  const g = m.g;
  m.put({ x: at.x, z: at.z, yaw: at.yaw, y: at.y ?? g.world.floorAt(at.x, at.z) });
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
  return (m.data.world = { team, rifle: null });
}
/** From the plan on she carries the rifle. */
export function arm(m: Run) {
  const w = W(m);
  if (w.rifle) return;
  const rifle = (w.rifle = new Rifle(m.g, () => {}, 'ak'));
  rifle.take({ spare: 120 });
  void combat(m.g).guns.give('makarov', { spare: 16, draw: false });
  m.after(() => rifle.drop());
}
/** To another place while the screen is dark, her friends behind her; at the beginning of a try they are made there. `roof`: Omid goes up to his roof. */
export async function move(m: Run, at: { x: number; z: number; yaw: number }, roof = true): Promise<World> {
  const g = m.g,
    fresh = !m.data.world;
  if (!fresh) {
    await m.guard(g.ui.fade(1, 0.5));
    if (g.player.vehicle) g.vehicles.exit();
    m.put({ ...at, y: on(g, [at.x, at.z]).y });
  }
  const w = stage(m, { ...at, y: on(g, [at.x, at.z]).y });
  if (!fresh) {
    w.team.mates.forEach((q, i) => q.place(at.x - Math.sin(at.yaw) * 2.2 + Math.cos(at.yaw) * (i - 1) * 1.8, at.z - Math.cos(at.yaw) * 2.2 - Math.sin(at.yaw) * (i - 1) * 1.8, at.yaw));
  }
  if (roof) perch(m);
  if (!fresh) void g.ui.fade(0, 0.7);
  arm(m);
  return w;
}
/** One of the three leaves the team for a task of his own. */
function release(m: Run, id: string) {
  const T = W(m).team,
    o = T.mates.find((q) => q.id === id);
  if (!o) return;
  o.dismiss();
  T.mates = T.mates.filter((q) => q !== o);
  m.g.ui.unmark('mate:' + id);
  m.g.interact.remove('mate:' + id);
  return m.people.get(id) as unknown as Person | undefined;
}
/** The fight is won: Sohrab runs to the bus to clear the lane. */
export const toBus = (m: Run, bus: Car) => void release(m, 'sohrab')?.getIn(bus as Vehicle, 0, { run: true });
/** He sits at its wheel now, also when she was faster than he. */
export function atWheel(m: Run, bus: Car) {
  const n = m.people.get('sohrab') as unknown as Person | undefined;
  if (!n || n.gone || n.down) return;
  if (!n.seated) void n.getIn(bus as Vehicle, 0, { now: true });
  bus.manned = !!n.seated;
}
/** From the car yard on Omid is no longer with them: he lies on his roof above the street of the court and waits for the pickups. In the dark, so that nobody sees him go. */
export function perch(m: Run) {
  const g = m.g,
    n = release(m, 'omid'),
    [x, z] = ROOF.at;
  n?.stands(g.player.position.clone().set(x, g.world.floorAt(x, z) + ROOF.up, z), -1.2);
}
