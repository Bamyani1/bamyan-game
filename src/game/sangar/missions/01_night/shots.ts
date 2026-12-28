import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { G, SOLID } from '../../../../core/physics';
import type { CameraShot, V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { V } from '../../noise';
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
/** Where his head is. Whoever has just been put somewhere else has his bones still in the old place, and whoever has just got up or down is still on the way. */
const head = (q: Who) => {
  const p = q.position,
    h = q.rig?.bone('Head', V()),
    { low = 0, crouching } = q as unknown as { low?: number; /** only the hero has it */ crouching?: boolean },
    moves = crouching !== undefined && Math.abs((crouching ? 1 : 0) - low) > 0.05;
  return h && !moves && Math.hypot(h.x - p.x, h.z - p.z) < 1.1 ? h : V(p.x, p.y + (crouching ? 1 : 1.6), p.z);
};
/** Him standing straight, for a picture that begins while he still bends over the rifle in his hands: he gets up as soon as he speaks. From his lower foot, also on rubble. */
export const upright = (q: Hero): Who => {
  const [l, r] = (['L_Foot', 'R_Foot'] as const).map((b) => q.rig?.bone(b, V())?.y ?? q.position.y + 0.08);
  return { position: V(q.position.x, Math.min(l, r) - 0.08, q.position.z), yaw: q.yaw, rig: null };
};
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
interface Spoke {
  t: number;
  voice?: { on: boolean; secs: number } | null;
}
/** Something in the middle of the line that comes next, at this share of it, so that it also fits a new recording. Whoever skips the line skips it too. */
export function during(m: Run, share: number, f: () => void) {
  const T = (m.g.ui as unknown as { talk: { q: Spoke[]; time(l: Spoke): number } }).talk,
    before = T.q[0];
  let l: Spoke | null = null,
    over = false;
  m.each(() => {
    if (over) return;
    const now = T.q[0];
    if (!l && now && now !== before && now.t > 0) l = now;
    if (!l) return;
    if (now !== l) return void (over = true);
    /* how long the voice takes is known a moment after it began */ if (l.voice?.on && !l.voice.secs) return;
    if (l.t < share * (l.voice?.secs || T.time(l))) return;
    over = true;
    f();
  }, true);
}
/** Another picture there. */
export const cut = (m: Run, share: number, shot: () => CameraShot) =>
  during(m, share, () => {
    const c = m.g.player.camera;
    if (c.mode === 'cinematic' && !m.over) void c.cinematic([shot()], { hold: true });
  });
const MOON = new THREE.Color(0xb9ccff);
/** The night is too dark for a face: a soft light on it, from the side of his nose, for as long as the scene lasts. `tone`: moonlight, if it isn't given. */
export function shine(m: Run, q: () => Who, k = 0.35, side = 0.8, tone?: THREE.Color) {
  const h = m.g.heritage,
    L = h?.lantern?.(true, tone ?? MOON);
  if (!L) return;
  let t = 0,
    idle = 0,
    on = true;
  L.k = 0;
  const off = () => {
    if (on) h.lantern(false);
    on = false;
  };
  m.after(off);
  m.each((dt) => {
    if (!on) return;
    t += dt;
    idle = m.g.player.camera.mode === 'cinematic' ? 0 : idle + dt;
    if (t > 1.5 && idle > 0.1) return off();
    const w = q(),
      a = w.yaw + side;
    L.k = k * Math.min(1, t / 0.3);
    L.pos.copy(head(w)).add(V(Math.sin(a) * 1.7, 0.55, Math.cos(a) * 1.7));
  }, true);
}
/** How far before him Gorgak stands then: his snout is free. */
export const HUG = 1.04;
/** Down on one knee before Gorgak, his head between both hands; also while the keys are taken from him. The answer lets him up again. */
export function knees(m: Run, P: Hero, dog: { position: V3 }) {
  let k = 0,
    down = true;
  const d = V(),
    pose = (r: Rig, dt: number) => {
      k = Math.max(0, Math.min(1, k + (down ? dt : -dt) / 0.7));
      const u = k * k * (3 - 2 * k);
      r.kneel = u;
      d.copy(dog.position).sub(P.position);
      const far = Math.hypot(d.x, d.z),
        h = d.y + 0.78;
      for (const i of [0, 1] as const) {
        const s = i ? -1 : 1,
          p = r.palms[i];
        p.w = u;
        p.dir = 1;
        p.p.set(s * 0.17, h, Math.min(0.62, Math.max(0.35, far - 0.48)));
        p.f.set(-s * 0.2, 0.25, 0.95).normalize();
        p.n.set(-s * 0.95, 0.2, -0.2).normalize();
        p.grip = 0.05;
      }
      r.lookYaw = 0;
      r.lookPitch = -0.27 * u;
      r.bend = 0.13 * u;
      if (!down && k === 0 && P.pose === pose) {
        P.pose = null;
        r.palms[0].w = r.palms[1].w = 0;
      }
    };
  P.crouching = false;
  P.pose = pose;
  return () => (down = false);
}
