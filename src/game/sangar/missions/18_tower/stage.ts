import type { Hero } from '../../../../actors/player';
import { as } from '../../../../actors/cast';
import { combat } from '../../../../combat';
import type { Soldier } from '../../../../combat/types';
import type { Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { Rifle } from '../../rifle';
import { LEADS } from '../../words';
import { FARHAD, LOST } from './words';
/** Who goes up the tower and what she carries: built once for a try, wherever play begins. */
export type Way = 'cradle' | 'lift' | 'line';
export interface Keep {
  way: Way | null;
  t: number;
  /** the roof camera no longer sees */ blind?: boolean;
  /** guards the drone has shown */ seen?: number;
  /** the roof knows that somebody comes */ warned?: boolean;
  /** how full the bar was when she left, 0..100 */ share?: number;
  /** her one false order sent a wave to the wrong floor */ lied?: boolean;
  /** which of the roof's men the drone marked */ marks?: number[];
}
export interface World {
  team: Team;
  rifle: Rifle;
  men: Soldier[];
}
export const keep = (m: Run) => (m.data.keep ??= { way: null, t: 0 }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  alive = (l: Soldier[]) => l.filter((s) => s.alive).length;
export const FRIENDS = [
  { id: 'arman', name: LEADS.jan[0], model: 'hero' as const, look: 0, gun: 'ak' as const },
  { id: 'omid', name: LEADS.ali[0], ...as('ali'), gun: 'svd' as const },
  { id: 'farhad', name: FARHAD, ...as('enayat'), gun: 'makarov' as const },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif'), gun: 'ak' as const },
];
export interface At {
  x: number;
  z: number;
  yaw: number;
  y?: number;
}
/** She stands at `at` with rifle and pistol, her friends behind her. */
export function stage(m: Run, at: At): World {
  if (m.data.world) return W(m);
  const g = m.g;
  m.put({ ...at, y: at.y ?? g.world.floorAt(at.x, at.z) });
  const rifle = new Rifle(g, () => {}, 'ak');
  rifle.take({ spare: 120 });
  void combat(g).guns.give('makarov', { spare: 16, draw: false });
  const team = joinTeam(
    m,
    FRIENDS.map((f, i) => ({
      id: f.id,
      name: [f.name] as [string],
      model: f.model,
      look: f.look,
      at: { x: at.x - Math.sin(at.yaw) * 2.2 + Math.cos(at.yaw) * (i - 1.5) * 1.6, z: at.z - Math.cos(at.yaw) * 2.2 - Math.sin(at.yaw) * (i - 1.5) * 1.6, yaw: at.yaw, y: at.y },
      health: 130,
      gun: f.gun,
      skill: f.id === 'farhad' ? 0.25 : 0.45,
    })),
    { bleed: 75, onLost: (q) => void (q.id === 'farhad' && m.fail(...LOST.farhad)) },
  );
  giveSigns(m, team);
  const k = keep(m);
  m.each((dt) => void (k.t += dt), true);
  m.after(() => rifle.drop());
  return (m.data.world = { team, rifle, men: [] });
}
