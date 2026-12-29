import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { G, groups } from '../../../../core/physics';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { both, face, shine } from '../01_night/shots';
type V3 = THREE.Vector3;
/** Where the three stand while they talk, between the hut and the sandbags. */
export const HERE = {
  me: { x: 251, z: -236.4 },
  mate: { x: 249.5, z: -235.9 },
  kaka: { x: 250, z: -237.4 },
};
/** All three on their places at a cut, turned to each other. */
export function together(m: Run, mate: Person, kaka: Person) {
  const g = m.g,
    P = g.player as unknown as Hero,
    to = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z),
    on = (a: { x: number; z: number }) => V(a.x, g.world.floorAt(a.x, a.z), a.z);
  for (const [p, a] of [
    [mate, HERE.mate],
    [kaka, HERE.kaka],
  ] as const) {
    p.brain = null;
    p.faceTo(null);
    p.look = P.position;
    p.position.copy(on(a));
    p.yaw = p.root.rotation.y = to(a, HERE.me);
  }
  P.crouching = false;
  P.lies(on(HERE.me), to(HERE.me, HERE.mate));
}
/** The faces of those who talk: `see` one of them, `two` of them, with a soft light on that side of whoever is seen that the picture shows. */
export function faces(m: Run, all: (Person | Hero)[]) {
  let seen = all[0];
  const rest = (...q: (Person | Hero)[]) => all.filter((o) => !q.includes(o)),
    wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
    lit = () => {
      const c = m.g.camera.position,
        p = seen.position,
        from = Math.atan2(c.x - p.x, c.z - p.z);
      return { rig: seen.rig, position: p, yaw: from + Math.max(-0.8, Math.min(0.8, wrap(seen.yaw - from))) };
    };
  return {
    see:
      (q: Person | Hero, d = 1.25, o: Parameters<typeof face>[2] = {}) =>
      () => ((seen = q), face(m, q, { d, crowd: rest(q), ...o })),
    two:
      (a: Person | Hero, b: Person | Hero, d = 2.1) =>
      () => ((seen = a), both(m, a, b, { d, crowd: rest(a, b) })),
    light: (k = 0.55) => shine(m, lit, k, 0),
  };
}
/** He stands: nobody and nothing makes him walk. */
export const still = (q: Person) => !q.gone && q.ts === 0;
/** While somebody stands and waits, `on`, Arman can't walk into him. At his heels, or hidden behind Arman's back: once the other one steps to where one sees his face past Arman's shoulder, if he is free to go `aside`. */
export function solid(m: Run, r: Person, on: () => boolean, aside = true) {
  const { physics, camera } = m.g;
  let steps = false,
    hid = 0,
    once = false,
    body: ReturnType<typeof physics.staticBox> | null = null;
  const off = () => {
    if (body) physics.world.removeCollider(body, false);
    body = null;
  };
  m.after(off);
  m.each((dt) => {
    const P = m.g.player.position,
      d = flat(P, r.position);
    if (!on()) once = false;
    if (steps || !on()) return off();
    const c = camera.getWorldDirection(V()).setY(0).normalize(),
      dx = r.position.x - P.x,
      dz = r.position.z - P.z;
    /* metres to the side of the line that the camera looks along */ hid =
      d < 4 && dx * c.x + dz * c.z > 0 && Math.abs(dz * c.x - dx * c.z) < 0.55 ? hid + dt : 0;
    if (once || !aside || (d > 1 && hid < 0.8)) {
      /* never round Arman himself: he would be stuck in it */ if (!body && d < 1.8 && d > 0.68) {
        body = physics.staticBox(r.position.x, r.position.y + 0.9, r.position.z, 0.45, 0.9, 0.45);
        /* no wall for the view: it would jump into the back of his head */ body.setCollisionGroups(groups(G.PROP, 0xffff));
      }
      return;
    }
    off();
    steps = once = true;
    r.faceTo(null);
    void r.walkTo(P.x + c.x * 1.6 - c.z * 1.1, P.z + c.z * 1.6 + c.x * 1.1, { stop: 0.15 }).then(() => {
      steps = false;
      if (on()) r.faceTo(P);
    });
  }, true);
}
/** The view turns to a place, so far to the left of it, unless he moves the mouse. */
export function turns(m: Run, p: { x: number; z: number }, left = 0) {
  const P = m.g.player;
  let t = 0;
  m.each((dt) => {
    if (t > 2) return;
    t += P.camera.lead(Math.atan2(p.x - P.position.x, p.z - P.position.z) + left, 3.2, dt) ? dt : 9;
  });
}
/** At a cut: he stands turned to somebody. */
export const turn = (q: Person | Hero, to: { position: V3 }) => {
  q.yaw = Math.atan2(to.position.x - q.position.x, to.position.z - q.position.z);
  if ('faceTo' in q) {
    (q as Person).faceTo(null);
    (q as Person).root.rotation.y = q.yaw;
  }
};
/** At a cut: an arm's length between Arman and somebody he has given something to, and face to face. */
export const apart = (m: Run, q: Person, d = 1.05) => {
  const P = m.g.player as unknown as Hero,
    w = V(P.position.x - q.position.x, 0, P.position.z - q.position.z).normalize(),
    p = V(q.position.x + w.x * d, 0, q.position.z + w.z * d);
  P.lies(p.setY(m.g.world.floorAt(p.x, p.z)), Math.atan2(-w.x, -w.z));
  turn(q, P);
};
