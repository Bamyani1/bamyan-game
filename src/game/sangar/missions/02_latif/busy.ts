import * as THREE from 'three';
import { reach } from '../../../../actors/grasp';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { Hands } from '../../../life/hands';
import type { Run } from '../../../run';
import { SLUNG } from '../../hold';
import { V } from '../../noise';
type V3 = THREE.Vector3;
type Spot = () => V3;
interface Grip {
  at: Spot;
  /** where the fingers point and the palm looks, beside his body; left out: the hand hangs as it likes */ f?: V3;
  n?: V3;
  grip: number;
  /** the forefinger, when it is not bent like the others */ index?: number;
}
/** He looks past his own shoulder at somebody he stands before: the view turns a little to the side that is free, unless he moves the mouse. `down`: and so far down, to what his hands do. */
export function past(m: Run, to: V3, far = 0.95, down?: number) {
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
    if (down !== undefined) P.camera.pitch += (down - P.camera.pitch) * (1 - Math.exp(-3.2 * dt));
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
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  S = V(),
  ONE = V(1, 1, 1);
const soft = (x: number) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
/** How Arman holds out what he gives: where his palm brings it from, in the space of his body, how it lies there and then, and which place of it is in his palm. */
export interface Held {
  from: V3;
  lay: [THREE.Euler, THREE.Euler];
  grip?: V3;
}
/** Arman gets something out, holds it before him, and it goes from his hand into the other's. Then it hangs in the scene, where that hand has left it. */
export async function gives(m: Run, o: THREE.Object3D, to: Person, how: Held) {
  const P = m.g.player as unknown as Hero,
    own = P.limit,
    out = V(-0.12, 1.12, 0.36),
    q = how.lay.map((e) => new THREE.Quaternion().setFromEuler(e)),
    grip = V();
  let t = 0;
  P.root.add(o);
  m.g.engine.adopt(o);
  o.visible = false;
  P.limit = 0;
  P.pose = (r, dt) => {
    const k = soft((t += dt) / 0.6),
      p = r.palms[1];
    p.w = soft(t / 0.25);
    p.dir = 1;
    p.p.lerpVectors(how.from, out, k);
    p.f.set(0.25, 0.05, 1).normalize();
    p.n.set(0.7, 0.5, 0).normalize();
    p.grip = 0.5;
  };
  P.posed = (r) => {
    if (o.parent !== P.root) return;
    o.visible = t > 0.2;
    o.quaternion.slerpQuaternions(q[0], q[1], soft(t / 0.6));
    r.palm(1, o.position);
    if (how.grip) o.position.sub(grip.copy(how.grip).applyQuaternion(o.quaternion));
  };
  const end = () => {
    P.pose = P.posed = null;
    P.limit = own;
    if (P.rig) P.rig.palms[1].w = 0;
  };
  m.after(end);
  await m.until(() => t > 0.65);
  const his = () =>
    to.position
      .clone()
      .lerp(P.position, 0.42)
      .setY(to.position.y + 1.14);
  const done = reach(P, { how: 'give', at: his, thing: o, to }),
    t1 = t,
    /* the grasp begins with a hanging arm: until it has the hand, his stays where it holds the thing */ stays = P.lay((r) => {
      r.palms[1].w = r.palms[1].dir = 1;
      if (t - t1 > 0.4) stays.off();
    });
  m.after(() => stays.off());
  await m.guard(done);
  end();
  /* the grasp has just fastened it to that one hand, and its place is still the one in the world */ to.held = null;
  m.g.scene.add(o);
  o.matrixAutoUpdate = true;
}
const HANGS = V(-0.42, -0.9, 0.05).normalize();
/** A glass in the right hand, from the side: where the fingers point, where the palm looks, and in that the middle of the glass before the palm. */
const ROUND = { f: V(0.52, 0.3, 0.8).normalize(), n: V(0.8, 0.1, -0.6).normalize(), r: 0.034, up: 0.045 },
  X = V(1, 0, 0);
/** The hands of somebody in a story: they go to a thing, carry it from place to place, or keep it. Rough until the new movements are in. */
export class Busy {
  private hands = new Hands();
  private at: [Grip | null, Grip | null] = [null, null];
  private keeps: [THREE.Object3D | null, THREE.Object3D | null] = [null, null];
  /** a long thing on its way into both of his hands, where it lies before him with the muzzle to his right, or onto his back */ private long: {
    o: THREE.Object3D;
    back: boolean;
    t: number;
    p: V3;
    q: THREE.Quaternion;
  } | null = null;
  /** how far it is lifted to his eyes, and how deep he bends his knees, 0..1 */ lift = 0;
  low = 0;
  /** a glass in his right hand: before his chest, or at his mouth and tilted, k 0..1 */ private glass: { o: THREE.Object3D; k: number; sip: boolean } | null =
    null;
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
    this.carry(r, dt);
    /* nobody else bends his knees or straightens them */ if (this.low > 0 || this.bent) r.crouch = this.low;
    this.bent = this.low > 0;
    this.at.forEach((q, i) => {
      if (q) this.hands.world(i, q.at(), { f: q.f, n: q.n, grip: q.grip, quick: 14 });
      r.palms[i].index = q?.index;
    });
    this.drink(r, dt);
    this.hands.apply(r, dt);
    this.keeps.forEach((o, i) => {
      if (!o?.parent) return;
      r.palm(i, o.position);
      o.parent.worldToLocal(this.who.root.localToWorld(o.position));
    });
  }
  /** He takes a long thing from where it is: before him, or on his back. */
  bears(o: THREE.Object3D | null, back = false) {
    this.straight();
    this.long = o && { o, back, t: 0, p: o.position.clone(), q: o.quaternion.clone() };
  }
  private carry(r: Rig, dt: number) {
    const L = this.long,
      root = this.who.root;
    if (!L) return;
    const { o, back } = L,
      k = soft((L.t += dt) / (back ? 0.8 : 0.6));
    if (back) {
      /* over the left shoulder */ const j = r.key.Spine2;
      M.compose(o.position.fromArray(r.mp, j * 3), o.quaternion.fromArray(r.mq, j * 4), ONE)
        .premultiply(root.matrixWorld)
        .multiply(SLUNG);
      M.decompose(o.position, o.quaternion, S);
      o.position.lerpVectors(L.p, S.copy(o.position), k);
      o.position.y += 0.22 * Math.sin(Math.PI * k);
      if (L.t > 0.8) {
        this.long = null;
        root.add(o);
        this.who.held = { o, k: 'Spine2', off: SLUNG };
        return;
      }
    } else {
      root.localToWorld(o.position.set(-0.02, 1.04 + this.lift * 0.22, 0.3));
      o.rotation.set(-0.25 * this.lift, this.who.yaw - Math.PI / 2, 0.35 * this.lift, 'YXZ');
      o.position.lerpVectors(L.p, S.copy(o.position), k);
    }
    o.quaternion.slerpQuaternions(L.q, Q.copy(o.quaternion), k);
    o.updateMatrixWorld();
    if (!back || k < 0.45) this.hands.world(0, o.localToWorld(V(0, -0.02, -0.24)), { grip: 0.7, quick: 20 });
    if (!back || k < 0.75) this.hands.world(1, o.localToWorld(V(0, -0.03, 0.3)), { grip: 0.7, quick: 20 });
  }
  private drink(r: Rig, dt: number) {
    const G = this.glass,
      own = r.palms[1];
    if (G) own.elbow = HANGS;
    else if (own.elbow === HANGS) own.elbow = undefined;
    if (!G) return;
    const root = this.who.root,
      k = soft((G.k = Math.max(0, Math.min(1, G.k + (G.sip ? dt : -dt) / 0.6)))),
      tilt = -0.6 * soft(k * 2 - 1);
    /* his mouth comes to the glass too, whoever he has looked at */ r.lookYaw *= 1 - k;
    r.lookPitch *= 1 - k;
    r.local('Head', S);
    /* the middle of the glass, and his palm on its side */ const p = V(S.x - 0.07, S.y - 0.34, S.z + 0.3).lerp(V(S.x + 0.01, S.y - 0.035, S.z + 0.148), k);
    this.hands.body(1, S.copy(p).addScaledVector(ROUND.n, -ROUND.r), { f: ROUND.f, n: ROUND.n, grip: 0.45, quick: 20 });
    /* it goes where the hand is, not where it should be */ r.palm(1, p).addScaledVector(ROUND.n, ROUND.r);
    Q.setFromAxisAngle(X, tilt);
    p.sub(S.set(0, ROUND.up, 0).applyQuaternion(Q));
    const o = G.o,
      home = o.parent!;
    home.worldToLocal(o.position.copy(root.localToWorld(p)));
    o.quaternion.copy(home.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(root.quaternion).multiply(Q);
  }
  /** He puts his hand on the side of a glass that stands there. */
  grasps(o: THREE.Object3D) {
    const v = V(),
      n = V();
    this.at[1] = {
      at: () =>
        o
          .getWorldPosition(v)
          .setY(v.y + ROUND.up)
          .addScaledVector(n.copy(ROUND.n).applyQuaternion(this.who.root.quaternion), -ROUND.r),
      f: ROUND.f,
      n: ROUND.n,
      grip: 0.45,
    };
  }
  /** Has the glass in his hand; `sip`: he drinks. Null: it stands where it is. */
  drinks(o: THREE.Object3D | null, sip = false) {
    if (this.glass && !o) this.glass.o.quaternion.identity();
    if (o) this.at[1] = null;
    this.glass = o && { o, sip, k: this.glass?.k ?? 0 };
  }
  /** He has bent down for something and comes up again: his back is straight at once, not when his hands think so. */
  straight() {
    this.hands = new Hands();
    this.hands.upright = true;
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
  /** Something small lies in his hand before him: the wrist is straight, the sleeve stays behind the hand. */
  before(i: 0 | 1, x: number, y: number, z: number, grip = 0.5) {
    const s = i ? 1 : -1;
    this.at[i] = { at: this.body(x, y, z), grip, f: V(0.5 * s, 0.2, 0.85).normalize(), n: V(0.62 * s, 0.6, -0.5).normalize() };
  }
  /** He points at something with a straight arm. */
  points(i: 0 | 1, to: Spot | null) {
    const f = V(),
      from = V(i ? -0.18 : 0.18, 1.36, 0.05);
    this.at[i] = to && {
      at: () => {
        this.who.root.worldToLocal(f.copy(to())).sub(from).normalize();
        return this.who.root.localToWorld(f.clone().multiplyScalar(0.56).add(from));
      },
      f,
      n: V(i ? 0.6 : -0.6, -0.8, 0),
      grip: 0.8,
      index: 0,
    };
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
