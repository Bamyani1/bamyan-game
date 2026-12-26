import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { next } from '../../../../core/next';
import type { Pair } from '../../../../core/read';
import type { Help } from '../../../guide';
import type { Beat, Run } from '../../../run';
import { joinWolf, type Gorgak } from '../../../team/wolf';
import { Glow } from '../../glow';
import { flat, V } from '../../noise';
import { purpose } from '../../pieces/aim';
import type { Trail } from '../../pieces/trail';
import type { Line } from '../../words';
import { Flock } from './flock';
import { CRATES, FLOCK as HERDED } from './place';
import { crate, net, rope } from './props';
import { GOAL, ONE, PURPOSE, STUCK, TWO } from './words';
export type P2 = { x: number; z: number; yaw?: number };
const { sin, cos, atan2 } = Math;
export const say = (l: Line, o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], secs: l[3], ...o });
/** Lines while he plays on. */
export const chat = (m: Run, ...ls: Line[]) => {
  for (const l of ls) void m.g.ui.say(...l);
};
/** A goal of words.ts with the line of the same name for when he is stuck. */
export const goal = (m: Run, k: keyof typeof GOAL, o: Help = {}) => {
  const n = (STUCK as Record<string, unknown>)[k === 'hill' ? 'track' : k];
  m.goal(...(GOAL[k] as [Pair, Pair]), { nudge: n as Help['nudge'], way: false, ...o });
};
export const on = (m: Run, p: P2, up = 0) => V(p.x, m.g.world.floorAt(p.x, p.z) + up, p.z);
export const spot = (m: Run, p: P2) => ({ x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 });
export const near = (m: Run, p: P2, r: number) => flat(m.g.player.position, p) < r;
export const face = (a: P2, b: P2) => atan2(b.x - a.x, b.z - a.z);
/** Until their bodies are there and drawn: a scene must not begin with a rope in the air or a man without a head. */
export function drawn(m: Run, who: Person[]) {
  let t = 0,
    calm = 0;
  return m.until((dt) => {
    t += dt;
    calm = who.every((n) => n.rig) && !m.g.engine.gate?.busy ? calm + dt : 0;
    return calm > 0.3 || t > 8;
  });
}
/** To a checkpoint. After a loss he is there already and need not wait. */
export async function arrive(m: Run, p: P2) {
  const here = near(m, p, 90);
  m.put(spot(m, p));
  if (!here) {
    await ground(m);
    m.put(spot(m, p));
  }
}
/** Things on the ground, gone with the mission. */
export function lay<T extends THREE.Object3D>(m: Run, o: T, p: P2, up = 0) {
  o.position.copy(on(m, p, up));
  o.rotation.y = p.yaw ?? 0;
  m.g.scene.add(o);
  m.g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}

/** What this morning is made of. Made anew when he comes back to a checkpoint. */
class Morning {
  glow: Glow;
  trail: Trail | null = null;
  flock: Flock | null = null;
  dog: Gorgak | null = null;
  men: Person[] = [];
  /** more light on the ground, drawn each frame */ extra: ((l: Glow) => void) | null = null;
  found = 0;
  constructor(public m: Run) {
    const g = m.g;
    next.use(g, true);
    purpose(m, PURPOSE);
    m.after(() => {
      purpose(m, null);
      next.use(g, false);
    });
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => {
      const l = this.glow;
      l.begin();
      if (g.player.state !== 'scripted') {
        this.trail?.update(dt);
        this.trail?.draw(l);
        this.extra?.(l);
      }
      l.end();
    }, true);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
  }
  sheep(at: P2 = HERDED) {
    return (this.flock ??= new Flock(this.m, at));
  }
  async wolf(at: P2) {
    if (this.dog) {
      this.dog.place(at.x, at.z, at.yaw);
      return this.dog;
    }
    return (this.dog = await joinWolf(this.m, at, { foes: () => this.men, marks: false }));
  }
  /** The two of them: nets and ropes, no guns. */
  hunters(at: P2[]) {
    const m = this.m;
    this.men = at.map((p, i) => {
      const n = m.person('hunter' + i, i ? 'looter_b' : 'looter_a', i ? TWO : ONE, spot(m, p), { look: 51 + i, health: 60 }) as unknown as Person,
        o = i ? net() : rope();
      n.held = { o, k: 'Spine2', off: i ? NET : ROPE };
      n.root.add(o);
      m.g.engine.adopt(o);
      return n;
    });
    return this.men;
  }
  part() {
    for (const n of this.men.splice(0)) {
      this.m.people.delete(n.id);
      n.remove();
    }
  }
}
const back = (x: number, y: number, z: number, e: THREE.Euler) =>
  new THREE.Matrix4()
    .makeRotationFromQuaternion(new THREE.Quaternion(-0.49, -0.51, -0.49, 0.51).normalize())
    .multiply(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z));
const NET = back(0, 0.02, -0.24, new THREE.Euler(0, 0, 0.45)),
  ROPE = back(0.02, -0.02, -0.17, new THREE.Euler(0, Math.PI / 2, 0));
export const day = (m: Run) => (m.data.s03 ??= new Morning(m)) as Morning;
/** A cut to another place, a little later, once the ground there has loaded. */
export async function cut(m: Run, p: P2, f?: () => unknown) {
  const g = m.g;
  await m.guard(g.ui.fade(1, 0.8));
  g.ui.hush();
  m.put(spot(m, p));
  await ground(m);
  m.put(spot(m, p));
  await m.guard(f?.());
  await m.wait(0.4);
}
function ground(m: Run) {
  let t = 0,
    calm = 0;
  const W = window as unknown as { __valley?: { busy: number } };
  return m.until((dt) => {
    t += dt;
    calm = W.__valley?.busy ? 0 : calm + dt;
    return calm > 0.6 || t > 14;
  });
}
export function boxes(m: Run) {
  if (m.data.boxes) return;
  m.data.boxes = true;
  const { x, z, yaw } = CRATES,
    c = cos(yaw),
    s = sin(yaw);
  lay(m, crate(0), { x: x - c * 0.98, z: z + s * 0.98, yaw });
  lay(m, crate(1), { x: x + c * 0.98, z: z - s * 0.98, yaw: yaw - 0.1 });
}
