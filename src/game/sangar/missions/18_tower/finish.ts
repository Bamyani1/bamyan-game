import * as THREE from 'three';
import { cameras } from '../../../../city/cameras';
import type { Run } from '../../../run';
import { Glow, type Tone } from '../../glow';
/** The end in the street: the red lights of the camera poles go out, and a phone lights up in the hand of everybody who walks there. `share`: 0..1 of the city that is rid of the cameras. */
const PHONE: Tone = [0.55, 0.72, 1.05],
  _p = new THREE.Vector3();
export function lights(m: Run, share: number) {
  const g = m.g,
    was = cameras.dead,
    glow = new Glow(g),
    on = new Map<string, number>();
  let t = 0;
  g.scene.add(glow.mesh);
  m.after(() => {
    cameras.dead = was;
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  const chime = g.audio.has?.('phone_chime') ? 'phone_chime' : 'ui_move';
  m.each((dt) => {
    t += dt;
    cameras.dead = Math.max(was, Math.min(share, t / 9));
    glow.begin();
    let n = 0;
    const P = g.player.position;
    for (const q of g.npcs.list) {
      if (q.down || q.child || (q as { foe?: unknown }).foe || (q as { story?: unknown }).story) continue;
      const d = Math.hypot(q.position.x - P.x, q.position.z - P.z);
      if (d > 170 || n >= 60) continue;
      /* one after the other, and only the share of them whose street has its net back */ const h = Math.abs(Math.sin(q.position.x * 0.013 + q.id.length * 1.7 + q.id.charCodeAt(q.id.length - 1)));
      if (h > share) continue;
      let k = on.get(q.id);
      if (k === undefined) {
        if (t < 1 + h * 7) continue;
        on.set(q.id, (k = 0));
        if (d < 60) g.audio.play(chime, { pos: q.position, vol: 0.5, rate: 0.9 + h * 0.4 });
      }
      on.set(q.id, (k = Math.min(1, k + dt * 2)));
      n++;
      glow.lamp(_p.set(q.position.x + Math.sin(q.yaw) * 0.28, q.position.y + 1.18, q.position.z + Math.cos(q.yaw) * 0.28), 0.42, PHONE, k * (0.8 + 0.2 * Math.sin(t * 5 + h * 40)));
    }
    glow.end();
  }, true);
}
