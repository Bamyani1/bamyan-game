import * as THREE from 'three';
import type { Rig } from '../actors/rig';
/** What a soldier's free left arm does while he calls something. Every warning has its own, so that it can be read without sound; none of them looks like another. */
export type Signal = 'seen' | 'flank' | 'near' | 'close' | 'grenade' | 'run' | 'hold' | 'back' | 'search';
/** Seconds each stands. */
export const SIGNALS: Record<Signal, number> = { seen: 0.8, flank: 1, near: 1, close: 1.1, grenade: 1.15, run: 0.9, hold: 1.4, back: 1.3, search: 1.8 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  chest = V(),
  head = V(),
  p = V(),
  f = V(),
  n = V(),
  q = V(),
  OUT = V(0.75, -0.6, 0.1).normalize(),
  soft = (x: number) => x * x * (3 - 2 * x),
  part = (t: number, a: number, b: number) => soft(Math.max(0, Math.min(1, (t - a) / (b - a))));
export const isSignal = (c: string): c is Signal => c in SIGNALS;

/** Lays the arm over what it does with the gun. `t`: seconds since the call; `w` 0..1; `to`: where he means, unit vector as he stands (x to his left, z ahead). */
export function signal(r: Rig, kind: Signal, t: number, w: number, to: { x: number; z: number }, egg: THREE.Object3D | null) {
  const o = r.palms[0];
  let grip = 0.12;
  r.local('Spine2', chest);
  r.local('Head', head);
  p.copy(chest);
  switch (kind) {
    case 'seen':
      /* straight at him */ p.add(q.set(0.14 + to.x * 0.55, 0.2, to.z * 0.6));
      f.set(to.x, 0.02, to.z);
      n.set(0, -1, 0);
      grip = 0.4;
      break;
    case 'flank': {
      /* flat out to the side he goes to, pushed twice */ const s = to.x < 0 ? -1 : 1,
        k = 0.88 + 0.12 * Math.cos(t * 12);
      p.add(s > 0 ? q.set(0.2 + 0.52 * k, 0.22, 0.12) : q.set(0.1 - 0.42 * k, 0.16, 0.36));
      f.set(s, 0.05, 0.15);
      n.set(0, 0, 1);
      r.twist += s * 0.2 * w;
      break;
    }
    case 'near': {
      /* a flat hand chops ahead beside his ear, twice */ const k = 0.5 - 0.5 * Math.cos(Math.min(t, 1) * Math.PI * 4);
      p.add(q.set(0.32 + 0.04 * k, 0.42 - 0.3 * k, 0.12 + 0.42 * k));
      f.set(0, 1 - 0.85 * k, 0.15 + 0.85 * k);
      n.set(-1, 0, 0);
      break;
    }
    case 'close': {
      /* from high over his head one wide sweep ahead, and there it stays */ const k = part(t, 0.3, 0.62);
      p.add(q.set(0.2, 0.7 - 0.46 * k, 0.6 * Math.sin((k * Math.PI) / 2)));
      f.set(0, 1 - 0.95 * k, 0.05 + 0.95 * k);
      n.set(0, -0.05 - 0.95 * k, 1 - 0.95 * k);
      grip = 0.9;
      r.bend += 0.14 * k * w;
      break;
    }
    case 'hold':
      /* a fist straight up, quite still */ p.add(q.set(0.22, 0.72, 0.04));
      f.set(0, 1, 0);
      n.set(0, 0, 1);
      grip = 0.95;
      break;
    case 'back': {
      /* an open hand waves from side to side over his head */ const k = Math.sin(t * 10);
      p.add(q.set(0.24 + 0.26 * k, 0.64 - 0.08 * k * k, 0.05));
      f.set(0.5 * k, 1, 0);
      n.set(0, 0, 1);
      grip = 0.05;
      break;
    }
    case 'search':
      /* a hand over his eyes */ p.copy(head).add(q.set(0.07, 0.1, 0.13));
      f.set(-0.95, 0.05, 0.25);
      n.set(0, -1, 0.1);
      break;
    case 'run':
      /* an arm over his head, and bent low */ p.copy(head).add(q.set(0.03, 0.19, 0));
      f.set(-0.95, 0.1, -0.1);
      n.set(0, -1, 0);
      r.bend += 0.3 * w;
      break;
    case 'grenade': {
      /* out of his belt before the chest, the pin, then high beside his head for everybody to see */ const k = part(t, 0.5, 0.8);
      p.add(q.set(0.08 + 0.28 * k, 0.02 + 0.44 * k, 0.32 - 0.34 * k));
      f.set(-0.5 + 0.6 * k, 0.3 + 0.6 * k, 0.6 - 0.8 * k);
      n.set(-0.5 + 0.5 * k, 0.1, -0.5 + 1.4 * k);
      grip = 0.8;
      r.bend += 0.12 * (1 - k) * w;
      r.twist += 0.3 * k * w;
    }
  }
  o.p.lerp(p, w);
  o.f.lerp(f.normalize(), w).normalize();
  o.n.lerp(n.normalize(), w).normalize();
  o.grip += (grip - o.grip) * w;
  o.w = Math.max(o.w, w);
  if (w > 0.5) o.elbow = OUT;
  if (egg && kind === 'grenade') {
    egg.visible = t > 0.15;
    egg.position.copy(o.p).addScaledVector(o.n, 0.035);
  }
}
