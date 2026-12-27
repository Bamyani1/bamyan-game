import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { G, SOLID } from '../../../../core/physics';
import type { CameraShot, V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { soon } from '../../pieces/soon';
import { off } from './door_cast';
type Who = Pick<Person | Hero, 'rig' | 'position' | 'yaw'>;
interface How {
  /** sides to try, seen from the front of his face */ az?: number[];
  d?: number;
  h?: number;
  look?: number;
  fov?: number;
  push?: number;
  dur?: number;
  /** nobody of these stands in the picture */ crowd?: Who[];
}
const SIDES = [0.42, -0.42, 0.75, -0.75, 0.1, 1.1, -1.1, 1.5, -1.5];
/** Nothing solid and none of the others between two points. */
function free(m: Run, a: V3, b: V3, crowd: Who[]) {
  const w = b.clone().sub(a),
    l = w.length();
  return crowd.every((n) => off(n.position, a, b) > 0.5) && !m.g.physics.raycast(a, w.divideScalar(l), l + 0.25, SOLID | G.VEHICLE | G.PROP);
}
const head = (q: Who) => q.rig?.bone('Head', V()) ?? V(q.position.x, q.position.y + 1.6, q.position.z);
/** His face, from the first side from which it can be seen. */
export function face(m: Run, q: Who, o: How = {}): CameraShot {
  const p = head(q),
    d = o.d ?? 1.25,
    h = o.h ?? 0.02,
    az = (o.az ?? SIDES).find((e) => free(m, p, V(p.x + Math.sin(q.yaw + e) * d, p.y + h, p.z + Math.cos(q.yaw + e) * d), o.crowd ?? [])) ?? 0.42;
  return m.shot(() => p, q.yaw, { az, d, h, look: o.look ?? -0.03, fov: o.fov ?? 34, to: 0.03, push: o.push ?? 0.08, dur: o.dur ?? 7 });
}
/** The two of them, from the side that is open. */
export function both(m: Run, a: Who, b: Who, o: How = {}): CameraShot {
  const p = head(a),
    q = head(b),
    mid = p.clone().add(q).multiplyScalar(0.5),
    d = o.d ?? 2.6,
    yaw = Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2,
    az =
      (o.az ?? [0.25, -0.25, 0.55, -0.55, Math.PI + 0.25, Math.PI - 0.25, Math.PI + 0.55, Math.PI - 0.55]).find((e) =>
        free(m, mid, V(mid.x + Math.sin(yaw + e) * d, mid.y, mid.z + Math.cos(yaw + e) * d), o.crowd ?? []),
      ) ?? 0.25;
  return m.shot(() => mid, yaw, { az, d, h: o.h ?? 0.05, look: o.look ?? -0.2, fov: o.fov ?? 40, to: 0.03, push: o.push ?? 0.2, dur: o.dur ?? 9 });
}
/** Another picture in the middle of a line. */
export function cut(m: Run, secs: number, shot: () => CameraShot) {
  soon(m, secs, () => {
    const c = m.g.player.camera;
    if (c.mode === 'cinematic' && !m.over) void c.cinematic([shot()], { hold: true });
  });
}
