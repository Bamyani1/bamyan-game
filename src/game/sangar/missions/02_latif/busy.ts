import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { Hands } from '../../../life/hands';
import type { Run } from '../../../run';
import { V } from '../../noise';
type V3 = THREE.Vector3;
type Spot = () => V3;
interface Grip {
  at: Spot;
  f?: V3;
  grip: number;
}
/** He looks past his own shoulder at somebody he stands before: the view turns a little to the side that is free, unless he moves the mouse. */
export function past(m: Run, to: V3, far = 0.95) {
  const g = m.g,
    P = g.player,
    way = Math.atan2(to.x - P.position.x, to.z - P.position.z),
    head = P.position.clone().setY(P.position.y + 1.6),
    room = (a: number) => {
      const d = V(-Math.sin(a), 0, -Math.cos(a)),
        near = ([...m.people.values()] as unknown as Person[]).some(
          (n) =>
            !n.gone &&
            head
              .clone()
              .addScaledVector(d, 2)
              .distanceTo(V(n.position.x, head.y, n.position.z)) < 1.3,
        );
      return (g.physics.raycast(head, d, 3.4)?.dist ?? 3.4) - (near ? 2 : 0);
    },
    turn = room(way + far) + 0.5 >= room(way - far) ? far : -far;
  let t = 0;
  m.each((dt) => {
    if (t > 2.2) return;
    t += Math.abs(g.input.mouse.dx) + Math.abs(g.input.mouse.dy) > 2 ? 9 : dt;
    if (t > 2.2) return;
    const a = way + turn - P.camera.yaw;
    P.camera.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-3.2 * dt));
  });
}
/** Somebody looks at a thing, also while it moves. The game counts a look from his feet: at another person it is `position`, at a thing it lies lower by the height of his eyes. */
export function sees(m: Run, who: Person, at: V3) {
  const v = (who.look = V()),
    set = () => {
      if (who.look === v) v.copy(at).setY(at.y - 1.55);
    };
  set();
  m.each(set, true);
}
/** The hands of somebody in a story: they go to a thing, carry it from place to place, or keep it. Rough until the new movements are in. */
export class Busy {
  private hands = new Hands();
  private at: [Grip | null, Grip | null] = [null, null];
  private keeps: [THREE.Object3D | null, THREE.Object3D | null] = [null, null];
  /** a long thing he holds before him in both hands, muzzle to his right */ across: THREE.Object3D | null = null;
  /** how far it is lifted to his eyes, and how deep he bends his knees, 0..1 */ lift = 0;
  low = 0;
  private bent = false;
  /** he keeps upright and reaches only as far as his arms go */ set upright(on: boolean) {
    this.hands.upright = on;
  }
  constructor(
    private m: Run,
    public who: Person,
  ) {
    who.act = (r, dt) => this.act(r, dt);
  }
  act(r: Rig, dt: number) {
    const g = this.across,
      root = this.who.root;
    if (g?.parent) {
      root.localToWorld(g.position.set(-0.02, 1.04 + this.lift * 0.22, 0.3));
      g.rotation.set(-0.25 * this.lift, this.who.yaw - Math.PI / 2, 0.35 * this.lift, 'YXZ');
      g.updateMatrixWorld();
      this.hands.world(0, g.localToWorld(V(0, -0.02, -0.24)), { grip: 0.7, quick: 20 });
      this.hands.world(1, g.localToWorld(V(0, -0.03, 0.3)), { grip: 0.7, quick: 20 });
    }
    /* nobody else bends his knees or straightens them */ if (this.low > 0 || this.bent) r.crouch = this.low;
    this.bent = this.low > 0;
    this.at.forEach((q, i) => q && this.hands.world(i, q.at(), { f: q.f, grip: q.grip, quick: 14 }));
    this.hands.apply(r, dt);
    this.keeps.forEach((o, i) => {
      if (!o?.parent) return;
      r.palm(i, o.position);
      o.parent.worldToLocal(this.who.root.localToWorld(o.position));
    });
  }
  /** A place beside his body: metres to his left, up from the floor, before him. */
  body(x: number, y: number, z: number): Spot {
    const v = V();
    return () => this.who.root.localToWorld(v.set(x, y, z));
  }
  /** A hand goes there and stays. */
  to(i: 0 | 1, at: Spot | null, grip = 0.5) {
    this.at[i] = at && { at, grip };
  }
  /** Has it in his hand from now on. Null: it stays where it is. */
  keep(i: 0 | 1, o: THREE.Object3D | null) {
    this.keeps[i] = o;
  }
  /** Takes a thing and sets it down somewhere else in the room. */
  async move(i: 0 | 1, o: THREE.Object3D, to: V3, secs = 0.6, up = 0.08, lift = 0.05) {
    const v = V(),
      from = o.position.clone();
    this.to(i, () => o.parent!.localToWorld(v.copy(o.position).setY(o.position.y + lift)), 0.6);
    await this.m.wait(0.45);
    let t = 0;
    await this.m.until((dt) => {
      const k = Math.min(1, (t += dt) / secs),
        e = k * k * (3 - 2 * k);
      o.position.lerpVectors(from, to, e);
      o.position.y += Math.sin(k * Math.PI) * up;
      return k >= 1;
    });
    this.to(i, null);
  }
}
