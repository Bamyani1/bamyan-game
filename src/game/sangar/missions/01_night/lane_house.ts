import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { G, SOLID } from '../../../../core/physics';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { from, STORE } from './door_place';
import { HANDS } from './lane_words';
import { chat, say } from './night';
/** Somebody hammers on a door inside the house, now and then, dull through the walls. Nobody says who it is: he stands behind the storeroom door. */
export function hammers(m: Run, on: () => boolean) {
  const p = from(STORE, -1.5, 0),
    at = V(p.x, m.g.world.floorAt(STORE.x + 1, STORE.z) + 1.2, p.z);
  let t = 5,
    n = 0;
  m.each((dt) => {
    if (!on() || (t -= dt) > 0) return;
    t = ++n % 5 ? 0.42 : 5 + Math.random() * 3;
    m.g.audio.play('door_wood_blows', { pos: at, vol: 0.7, rate: 0.82 });
  });
}
const a = V(),
  /** s until his hands are up before him, and until they are fists */ UP = 0.7,
  SHUT = 2.6;
/** It is over, and his hands shake. He looks at them until they obey. */
export async function trembles(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    p = P.position;
  combat(g).guns.draw(null);
  /* whoever still talked lies on the ground now */ g.ui.hush();
  let still = 0,
    t = 0;
  await m.until((dt) => {
    still = P.state === 'foot' && P.ready && Math.hypot(P.velocity.x, P.velocity.z) < 0.6 ? still + dt : 0;
    return still > 0.35 || (t += dt) > 3;
  });
  if (still <= 0.35) return chat(m, HANDS);
  const chest = V(p.x, p.y + 1.25, p.z),
    side =
      [0.7, -0.7, 0.35, -0.35, 1.1, -1.1, 1.6, -1.6].find(
        (e) => !g.physics.raycast(chest, V(Math.sin(P.yaw + e), 0.15, Math.cos(P.yaw + e)).normalize(), 1.7, SOLID | G.VEHICLE | G.PROP),
      ) ?? 0.7;
  t = 0;
  P.crouching = false;
  /* the lane is dark: a glow of the fires falls on his hands */ const lamp = g.heritage?.lantern?.(true),
    lit = P.yaw + side * 0.5;
  lamp?.pos.set(p.x + Math.sin(lit) * 1.5, p.y + 1.75, p.z + Math.cos(lit) * 1.5);
  m.each((dt) => void (t += dt), true);
  P.pose = (r) => {
    const up = Math.min(1, t / UP) ** 2 * (3 - 2 * Math.min(1, t / UP)),
      fist = Math.max(0, Math.min(1, (t - SHUT) / 0.4)),
      shake = 0.011 * (1 - 0.85 * fist);
    if (lamp) lamp.k = 0.4 * up;
    r.local('Spine2', a);
    r.lookYaw = 0;
    r.lookPitch = -0.75 * up * (1 - 0.6 * Math.max(0, Math.min(1, (t - SHUT - 0.7) / 0.5)));
    r.bend = 0.12 * up;
    for (const [i, s] of [
      [0, 1],
      [1, -1],
    ] as const) {
      const q = r.palms[i],
        w = t * (47 + i * 5);
      q.w = up;
      q.dir = 1;
      q.p.set(s * 0.115 + Math.sin(w) * shake * 0.6, a.y - 0.05 + Math.sin(w * 1.31 + i) * shake, a.z + 0.34);
      q.f.set(-s * 0.22 + Math.sin(w * 0.9) * shake * 5, 0.28 + Math.sin(w * 1.17 + 2) * shake * 6, 0.93).normalize();
      q.n.set(-s * 0.2, 0.86, -0.45).normalize();
      q.grip = 0.22 + 0.72 * fist;
    }
  };
  try {
    await m.scene([{ secs: 1.3, cam: () => m.shot(() => p, P.yaw, { az: side, d: 1.6, h: 1.5, look: 1.2, fov: 40, push: 0.2 }) }, say(HANDS), { secs: 0.5 }], {
      stand: 0,
    });
  } finally {
    g.heritage?.lantern?.(false);
    P.pose = null;
    if (P.rig) P.rig.palms[0].w = P.rig.palms[1].w = P.rig.bend = 0;
  }
}
