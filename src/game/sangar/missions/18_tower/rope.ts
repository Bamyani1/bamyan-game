import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { Abseil, Wall, type Front } from '../../../chapter2/rope';
import type { Run } from '../../../run';
/** A rope on a smooth front of the tower: down the 58 m of glass, or up the white south end on a line. The rope, its swing and the feet are `chapter2/rope.ts`; here are the start at the edge, the keys, the gusts and the landing. */
export interface Hang {
  front: Front;
  /** where it runs over the edge, on the face, and how far she may swing to the sides */ x: number;
  top: number;
  foot: number;
  sides: [number, number];
  /** how far the front stands out of itself at a place, exactly and for her body; nothing for plain wall */ hull?: (x: number, y: number) => number;
  round?: (x: number, y: number) => number;
  /** what the soles sound on */ sound?: string;
  /** m/s she pulls herself up, with a rope clamp */ haul?: number;
  /** pull along the front, m/s2, changing */ wind?: () => number;
}
export interface Hung {
  a: Abseil;
  /** metres above the foot */ high: () => number;
  /** seconds on the rope, and how often she pushed off */ secs: number;
  pushes: number;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** She hangs on it from now on, `out` metres of rope below the edge. Ends by itself at the foot (`up`: at the edge). */
export async function rope(m: Run, h: Hang, o: { out?: number; up?: boolean; /** where she stands when she is over the edge */ land?: { x: number; z: number; y: number; yaw: number }; each?: (s: Hung, dt: number) => void } = {}): Promise<Hung> {
  const g = m.g,
    P = g.player as unknown as Hero,
    I = g.input,
    flat = h.hull ?? (() => 0),
    wall = new Wall(g, h.sides[0] - 1, h.sides[1] + 1, h.foot - 1, h.top + 1, 0, 0.5, h.front, flat, h.round ?? flat),
    a = new Abseil(m, wall, h.x, h.top, V(h.x, h.top - 1.3, flat(h.x, h.top) - 1.6), o.out ?? 1.6);
  a.sides = h.sides;
  a.foot = h.sound ?? 'step_asphalt';
  a.haul = h.haul ?? 0.5;
  P.setControl(false);
  P.camera.release();
  P.camera.yaw = h.front.yaw + Math.PI + 0.9;
  P.camera.pitch = o.up ? 0.25 : -0.45;
  const s: Hung = { a, high: () => a.y - h.foot, secs: 0, pushes: 0 };
  await m.until((dt) => {
    const M = I.move,
      push = I.pressed('Space');
    a.wind = h.wind?.() ?? 0;
    if (push && a.onWall) s.pushes++;
    a.tick(dt, { down: M.y < -0.3 ? 1 : 0, up: M.y > 0.3 && a.l > 1.7 ? 1 : 0, side: Math.abs(M.x) > 0.3 ? Math.sign(M.x) : 0, push });
    a.grip = 1;
    s.secs += dt;
    o.each?.(s, dt);
    return o.up ? a.l < 1.8 && a.onWall : a.y < h.foot + 0.12;
  });
  if (m.over) return s;
  /* a hard landing after a long flight costs a little */ const hard = -P.velocity.y;
  a.end();
  P.setControl(true);
  if (o.land) P.teleport(o.land.x, o.land.z, o.land.yaw, o.land.y + 0.05);
  else if (!o.up) {
    const at = h.front.out(V(a.x, h.foot, flat(a.x, h.foot) + 1.5));
    P.teleport(at.x, at.z, h.front.yaw + Math.PI, at.y + 0.05);
    g.audio.play('land', { vol: 0.6 });
    if (hard > 3.2) P.camera.shake(0.35, 0.3);
  }
  return s;
}
