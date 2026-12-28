import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { Beat, Run } from '../../../run';
import { flat, V } from '../../noise';
import { facing, go, off, type Cast, type Low, type P2 } from './door_cast';
import { from } from './door_place';
import { falls } from './door_things';
import { say } from './night';
import { line } from './script';
import { face } from './shots';
/** Enayat tears himself loose, falls on his knees before Arman and lets fall what he can still give him: the key, and with it his glasses. Then they have him again. */
const /** so far before Arman he goes down, and so far before him it lies */ NEAR = 1.35,
  LIES = 0.74,
  FAST = 3.6;
/** Where the two hold him while the others talk. */
export const HELD = from({ x: -45.36, z: -157.35, yaw: 1.567 }, 2, 1.5);
/** Beside him on both sides, when he looks that way. */
export const sides = (p: P2, yaw: number, by = 0.6): [P2, P2] => [
  { x: p.x - Math.cos(yaw) * by, z: p.z + Math.sin(yaw) * by },
  { x: p.x + Math.cos(yaw) * by, z: p.z - Math.sin(yaw) * by },
];
export function loose(m: Run, c: Cast, low: Low): Beat[] {
  const g = m.g,
    P = g.player as unknown as Hero,
    en = c.en!,
    [a, b] = c.men,
    p = P.position,
    crowd = [P, a, b, c.qa!, c.third!.n],
    spot = (yaw: number, far: number, left: number, up: number) => {
      const x = p.x + Math.sin(yaw) * far + Math.cos(yaw) * left,
        z = p.z + Math.cos(yaw) * far - Math.sin(yaw) * left;
      return V(x, g.world.floorAt(p.x, p.z) + up, z);
    },
    way = () => facing(p, en.position);
  let yaw = 0,
    kneels = 0,
    fell = false;
  const knee = (r: Rig, dt: number) => {
    r.kneel = Math.max(0, Math.min(1, r.kneel + (kneels - r.kneel > 0 ? dt / 0.45 : -dt / 0.7)));
    r.bend = 0.22 * r.kneel;
  };
  const there = () => spot(yaw, NEAR, 0, 0);
  m.data.up = () => (kneels = 0);
  return [
    {
      secs: 2.8,
      cam: () => {
        yaw = way();
        /* so far round him that Farhad's fall is seen past his back, and nobody in between */ const at = (s: number, d: number) => {
            const e = yaw + Math.PI + s;
            return V(p.x + Math.sin(e) * d, p.y + 0.8, p.z + Math.cos(e) * d);
          },
          s =
            [0.95, -0.95, 0.7, -0.7, 0.5, -0.5].find(
              (e) =>
                !g.physics.raycast(V(p.x, p.y + 0.6, p.z), at(e, 1).setY(p.y).sub(p).setY(0), 2.1) && [a, b, c.qa!, c.third!.n].every((n) => off(n.position, at(e, 1.95), there()) > 0.5),
            ) ?? 0.5;
        return { from: at(s, 1.95).toArray(), to: at(s, 1.8).toArray(), look: [p.x + Math.sin(yaw) * 2, p.y + 0.95, p.z + Math.cos(yaw) * 2], fov: 52, dur: 2.8, ease: 'linear' };
      },
      do: () => {
        yaw = way();
        low.at = en.position;
        en.act = knee;
        en.faceTo(null);
        const [l, r] = sides(there(), yaw + Math.PI);
        g.audio.play('cloth', { pos: en.position, vol: 1 });
        void go(m, en, [there()], FAST).then(() => en.faceTo(p));
        /* his knees give way in the last steps, so that the fall is seen before the next picture */ m.each(() => {
          if (fell || flat(en.position, there()) > 0.6) return;
          fell = true;
          kneels = 1;
          void m.wait(0.3).then(() => g.audio.play('body_fall', { pos: en.position, vol: 0.7 }), () => {});
        });
        void m
          .wait(0.45)
          .then(() => Promise.all([go(m, a, [l], 2.9), go(m, b, [r], 2.7)]))
          .then(() => [a, b].forEach((q) => q.faceTo(en.position)))
          .catch(() => {});
      },
    },
    {
      secs: 2.4,
      cam: () => {
        const s = [0.45, -0.45, 0.7, -0.7].find((e) => crowd.every((q) => q === P || flat(q.position, spot(yaw, LIES + 0.25, e, 0)) > 0.35)) ?? 0.45;
        return {
          from: spot(yaw, LIES + 0.3, s, 0.3).toArray(),
          to: spot(yaw, LIES + 0.22, s * 0.85, 0.24).toArray(),
          look: spot(yaw, LIES - 0.06, 0, 0.05).toArray(),
          fov: 40,
          dur: 2.4,
          ease: 'linear',
        };
      },
      do: () => {
        const q = there();
        /* at rest on his mark: with the pace of his run he slides on into Arman */ if (flat(en.position, q) > 0.1) en.stands(V(q.x, en.position.y, q.z), facing(q, p));
        fell = true;
        kneels = 1;
        en.faceTo(p);
        const head = en.rig?.bone('Head', V()) ?? spot(yaw, NEAR - 0.1, 0, 1.1),
          hand = en.rig?.bone('R_Hand', V()) ?? spot(yaw, NEAR - 0.2, 0.2, 0.7);
        c.fallen = true;
        falls(m, c.lens, head, spot(yaw, LIES, 0.07, 0.03), () => g.audio.play('sherd', { pos: c.lens.position, vol: 0.5 }));
        void m
          .wait(0.55)
          .then(() => falls(m, c.key, hand, spot(yaw, LIES - 0.04, -0.1, 0.012), () => g.audio.play('metal_hit', { pos: c.key.position, vol: 0.4 })))
          .catch(() => {});
      },
    },
    /* his face for the whole line: around Arman the men stand so close that from no side his face is free */ say(line('8.8'), {
      cam: () => face(m, en, { d: 1.15, crowd, h: -0.1, look: 0 }),
    }),
  ];
}
