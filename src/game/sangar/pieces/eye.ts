import { combat } from '../../../combat';
import { GunTruck } from '../../../combat/truck';
import type { Soldier } from '../../../combat/types';
import type { Run } from '../../run';
/** Her own eye in the sky, won in Their Drone: in every later job in Kabul it shows their patrols on the small map. The whole drone sees them far off and which way they look; its camera alone, on a roof, only those close by. */
const FAR = { whole: 250, camera: 80 },
  SEEN = 24;
export function eye(m: Run, whole: boolean) {
  const g = m.g,
    far = whole ? FAR.whole : FAR.camera,
    marks = (g.ui as unknown as { marks: Map<string, unknown> }).marks,
    on = new Set<string>();
  let t = 0;
  m.each((dt) => {
    if ((t -= dt) > 0) return;
    t = 0.5;
    const P = g.player.position,
      now = new Set<string>();
    for (const f of combat(g).fighters.list) {
      if (f.side !== 'them' || !f.alive || (f as Partial<Soldier>).resting || Math.hypot(f.position.x - P.x, f.position.z - P.z) > far) continue;
      const id = 'eye-' + f.id;
      /* who has a sign of the mission's own keeps that one */ if (now.size >= SEEN || marks.has(f.id)) continue;
      now.add(id);
      if (on.has(id)) continue;
      on.add(id);
      g.ui.mark({ id, kind: 'enemy', map: true, pos: () => f.position, ...(whole ? { facing: () => f.yaw, sight: f instanceof GunTruck ? 40 : 18 } : {}) });
    }
    for (const id of on)
      if (!now.has(id)) {
        on.delete(id);
        g.ui.unmark(id);
      }
  }, true);
  m.after(() => on.forEach((id) => g.ui.unmark(id)));
}
