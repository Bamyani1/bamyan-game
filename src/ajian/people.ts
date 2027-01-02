// The people of the street with Ajian's movements: looped walks for everybody who does not use the store of steps, and ways of standing.
import * as THREE from 'three';
import type { Rig } from '../actors/rig';
import type { Game } from '../core/types';
import { aj } from './aj';
import { pack, swap } from './clips';
/** Each goes by our name in the file. `idle` is not among them: other movements are built out of it. */
const NAMES = 'walk walk_b walk_fast walk_f walk_f2 walk_old run sprint scared_run crouch_walk idle_b idle_c idle_f idle_f2 idle_wait idle_look'.split(' ');
/** Chest, head and the shoulder on that side as in `passby/YieldRight14` at its widest, radians; the legs go on. */
const TURN = 0.44,
  IN = 0.35;
const _p = new THREE.Vector3(),
  _q = new THREE.Vector3();
export async function start(g: Game) {
  const p = await pack(g, 'people'),
    back = swap(p, Object.fromEntries(NAMES.map((n) => [n, n]))),
    swings = new Map<Rig, number>();
  aj.pass = (r, side, k) => {
    const u = k * k * (3 - 2 * k);
    r.twist = side * TURN * u;
    /* the arms come in */ if (!swings.has(r)) swings.set(r, r.swing);
    r.swing = swings.get(r)! * (1 - (1 - IN) * u);
    if (!k) swings.delete(r);
  };
  /* as in their walk with a bucket: the weight keeps the hand still beside the hip, the other arm swings alone */ aj.bag = (r, h) => {
    h.upright = true;
    /* as long as the arm is just now, so that nothing pulls him down */ const l = r.palm(1, _p).distanceTo(r.local('R_UpperArm', _q));
    h.body(1, _p.set(-0.13, -1, -0.02).normalize().multiplyScalar(l).add(_q), { grip: 0.9, w: 0.8 });
  };
  return () => {
    delete aj.pass;
    delete aj.bag;
    for (const [r, v] of swings) {
      r.swing = v;
      r.twist = 0;
    }
    back();
  };
}
