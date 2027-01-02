import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { as } from '../../../../actors/cast';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { MADE } from '../../../../combat/stuff';
import type { Soldier } from '../../../../combat/types';
import type { Pair } from '../../../../core/read';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { Rifle } from '../../rifle';
import { LEADS } from '../../words';
import { FIELDS, YARDS, type At, type Land } from './place';
import { FARHAD, type In } from './words';
/** Who is there in each part of the job. Yard, sky, landing place and road lie kilometres apart: between them the screen goes dark, everything of the last place is taken away, and the next one is built when its ground is there. */
export interface Keep {
  way: In | null;
  land: Land | null;
  /** seconds played */ t: number;
  /** which of the three yards */ yard: number;
  /** they called for help: more guns on the way */ loud?: boolean;
  /** rounds that hit the drone, and what is left of it */ hits?: number;
  health?: number;
  end?: 'whole' | 'camera';
  /** where it came to rest */ at?: At;
}
export interface World {
  team: Team;
  rifle: Rifle;
  men: Soldier[];
}
/** `&yard=1`, `&way=ram`, `&land=lake`, `&end=camera` in the address choose for tests that begin at a later step. */
export const keep = (m: Run) =>
    (m.data.keep ??= {
      way: m.g.q.get('way') as In | null,
      land: m.g.q.get('land') as Land | null,
      end: (m.g.q.get('end') as Keep['end']) ?? undefined,
      yard: m.g.q.get('yard') ? +m.g.q.get('yard')! : Math.floor(Math.random() * YARDS.length),
      t: 0,
    }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  alive = (l: Soldier[]) => l.filter((s) => s.alive).length,
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z),
  yard = (m: Run) => YARDS[keep(m).yard % YARDS.length],
  field = (m: Run) => FIELDS[(keep(m).land ??= 'field')],
  music = (m: Run, n: string) => m.g.audio.music(n as 'tense'),
  mate = (m: Run, id: string) => W(m).team.mates.find((q) => q.id === id)!;
export const FRIENDS = [
  { id: 'arman', name: LEADS.jan[0], model: 'hero' as const, look: 0, gun: 'ak' as const },
  { id: 'omid', name: LEADS.ali[0], ...as('ali'), gun: 'svd' as const },
  { id: 'farhad', name: FARHAD, ...as('enayat'), gun: 'makarov' as const },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif'), gun: 'ak' as const },
];
/** He is no longer with her: he stays and does what the mission says. */
export function release(m: Run, id: string) {
  const T = W(m).team,
    q = mate(m, id);
  if (!q) return null;
  q.dismiss();
  T.mates = T.mates.filter((o) => o !== q);
  m.g.ui.unmark('mate:' + id);
  m.g.interact.remove('mate:' + id);
  return q.n;
}
const bag = (m: Run) => (m.data.bag ??= []) as (() => void)[];
/** What belongs to this place goes when she leaves it, or when the mission ends. */
export const later = (m: Run, f: () => void) => void bag(m).push(f);
/** A car of the mission that goes with its place. */
/** Sohrab's truck, the same one in every step. */ export const PAINT = 0x1f6a78;
export function carAt(m: Run, id: string, kind: Parameters<Run['car']>[1], at: At, o: Parameters<Run['car']>[3] = {}) {
  const y = at.y ?? m.g.world.floorAt(at.x, at.z),
    v = m.car(id, kind, { ...at, y }, o);
  later(m, () => {
    if (m.cars.get(id) !== v) return;
    if (m.g.player.vehicle === v) m.g.vehicles.exit();
    m.cars.delete(id);
    v.remove();
  });
  return v;
}
/** A thing that belongs to this place, `up` metres over its ground. */
export function put<T extends THREE.Object3D>(m: Run, o: T, x: number, z: number, yaw = 0, up = 0): T {
  const g = m.g;
  o.position.set(x, g.world.floorAt(x, z) + up, z);
  o.rotation.y = yaw;
  g.scene.add(o);
  g.engine.adopt(o);
  later(m, () => o.removeFromParent());
  return o;
}
/** Half sizes of a box nobody walks or shoots through; what comes back takes it away. */
export function block(m: Run, x: number, y: number, z: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(x, y, z, a, b, c, yaw);
  let on = true;
  MADE.set(k.handle, stuff);
  const off = () => {
    if (!on) return;
    on = false;
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  };
  later(m, off);
  return off;
}
function empty(m: Run) {
  const w = m.data.world as World | undefined;
  w?.team.remove();
  w?.rifle.drop();
  for (const s of w?.men ?? []) s.person.remove();
  m.data.world = undefined;
  for (const f of bag(m).splice(0).reverse()) f();
}
/** Waits, with the screen dark, until the ground round this place is there. */
export async function ground(m: Run, x: number, z: number) {
  let t = 0;
  await m.until((dt) => m.g.world.there(x, z) || (t += dt) > 25);
  /* as a job begins the clock stands until the picture comes */ if (!m.g.still) await m.wait(0.4);
}
/** The screen goes dark and the last place is cleared. */
export async function dark(m: Run) {
  if (!m.data.opened) {
    m.data.opened = true;
    m.after(() => empty(m));
    /* nobody sees the place before it stands */ void m.g.ui.fade(1, 0.01);
    return false;
  }
  await m.guard(m.g.ui.fade(1, 0.5));
  if (m.g.player.vehicle) m.g.vehicles.exit();
  empty(m);
  return true;
}
export const light = (m: Run) => void m.g.ui.fade(0, 0.8);
/** She stands at `at` with rifle and pistol, those of `ids` behind her. */
export async function stage(m: Run, at: At, ids: string[] = FRIENDS.map((f) => f.id)): Promise<World> {
  const g = m.g;
  await dark(m);
  m.put({ ...at, y: at.y ?? g.world.floorAt(at.x, at.z) });
  await ground(m, at.x, at.z);
  m.put({ ...at, y: at.y ?? g.world.floorAt(at.x, at.z) });
  const rifle = new Rifle(g, () => {}, 'ak');
  rifle.take({ spare: 120 });
  void combat(g).guns.give('makarov', { spare: 16, draw: false });
  const who = FRIENDS.filter((f) => ids.includes(f.id)),
    mid = (who.length - 1) / 2,
    team = joinTeam(
      m,
      who.map((f, i) => ({
        id: f.id,
        name: [f.name] as [string],
        model: f.model,
        look: f.look,
        at: { x: at.x - Math.sin(at.yaw) * 2.2 + Math.cos(at.yaw) * (i - mid) * 1.6, z: at.z - Math.cos(at.yaw) * 2.2 - Math.sin(at.yaw) * (i - mid) * 1.6, yaw: at.yaw },
        health: 130,
        gun: f.gun,
        skill: f.id === 'farhad' ? 0.25 : 0.45,
      })),
      { bleed: 75 },
    );
  giveSigns(m, team);
  if (!m.data.clock) {
    m.data.clock = true;
    const k = keep(m);
    m.each((dt) => void (k.t += dt), true);
  }
  return (m.data.world = { team, rifle, men: [] });
}
/** The goal says how many are left, as long as anybody is there. */
export async function fight(m: Run, goal: (n: number) => [Pair, Pair?], left: () => number) {
  let was = -1;
  m.near('men', left);
  await m.until(() => {
    const n = left();
    if (n !== was && n) m.goal(...goal((was = n)), { left, way: false });
    return !n;
  });
  m.did();
}
export const sit = (n: Person, car: Vehicle, seat: number) => void n.getIn(car, seat, { now: true });
