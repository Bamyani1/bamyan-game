import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { gunModel } from '../../../../combat/models';
import { next } from '../../../../core/next';
import type { Run, Step } from '../../../run';
import { joinWolf, type Gorgak, type WolfOptions } from '../../../team/wolf';
import { Glow } from '../../glow';
import { flat, V } from '../../noise';
import { purpose } from '../../pieces/aim';
import type { Trail } from '../../pieces/trail';
import { Rifle } from '../../rifle';
import { boulders } from './boulders';
import { Fog } from './fog';
import type { Flock } from './flock';
import type { P2 } from './place';
import { lines } from './say';
import { HOME, PURPOSE, SHOT } from './words';
export type { P2 } from './place';
export const on = (m: Run, p: P2, up = 0) => V(p.x, m.g.world.floorAt(p.x, p.z) + up, p.z);
export const spot = (m: Run, p: P2) => ({ x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 });
export const near = (m: Run, p: P2, r: number) => flat(m.g.player.position, p) < r;
export const face = (a: P2, b: P2) => Math.atan2(b.x - a.x, b.z - a.z);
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

/** What one scene leaves behind for a later one. It counts once the next checkpoint is reached; whoever starts later without a save has the harder way. */
export interface Kept {
  /** the false trail worked: two of the six look for him down in the ravine */ ravine: boolean;
  /** nets he cut in the hollow, 0 to 3 */ cut: number;
}
/** The six who look for Gorgak, always the same faces: `rank('soldier', i)`. In the fog the first three carry lanterns. */
export const MEN = [0, 1, 2, 3, 4, 5],
  LANTERNS = 3;
/** rounds in the gun he brings from the police post, and with him */ const MAG = 30;
/** What this morning is made of. Made anew when he comes back to a checkpoint. */
class Morning {
  readonly keep: Kept;
  readonly fog: Fog;
  readonly said: ReturnType<typeof lines>;
  readonly glow: Glow;
  readonly rifle: Rifle;
  trail: Trail | null = null;
  flock: Flock | null = null;
  dog: Gorgak | null = null;
  /** more light on the ground and in the fog, drawn each frame */ readonly extra = new Set<(l: Glow) => void>();
  /** his gun, where he has laid it, and what is in it */ laid: { o: THREE.Object3D; rounds: number; spare: number } | null = null;
  constructor(public m: Run) {
    const g = m.g;
    this.keep = { ravine: false, cut: 0, ...structuredClone(m.data.keep ?? {}) };
    this.fog = new Fog(m);
    this.said = lines(m);
    void boulders(m).catch(() => {});
    next.use(g, true);
    m.after(() => {
      purpose(m, null);
      next.use(g, false);
    });
    this.rifle = new Rifle(g, () => this.shot(), 'ak');
    this.rifle.take({ back: true, rounds: MAG, spare: 2 * MAG });
    m.after(() => this.rifle.drop());
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => {
      const l = this.glow;
      l.begin();
      if (g.player.state !== 'scripted') {
        this.trail?.update(dt);
        this.trail?.draw(l);
      }
      for (const f of this.extra) f(l);
      l.end();
    }, true);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
  }
  /** They are together: from now on it is about getting him away. */
  together(yes: boolean) {
    purpose(this.m, yes ? HOME : PURPOSE);
  }
  /** Until the fog has lifted a shot brings all of them. */
  private shot() {
    const m = this.m;
    if (m.mission.steps[m.step].id !== 'around' && m.mission.steps[m.step].id !== 'truck') m.fail(...SHOT);
  }
  async wolf(at: P2, o: WolfOptions = {}) {
    if (this.dog) {
      this.dog.o = { marks: false, ...o };
      this.dog.place(at.x, at.z, at.yaw);
      return this.dog;
    }
    return (this.dog = await joinWolf(this.m, at, { marks: false, ...o }));
  }
}
export const day = (m: Run) => (m.data.s03 ??= new Morning(m)) as Morning;
export const kept = (m: Run) => day(m).keep;
/** Every step is a checkpoint: what he did in it stays only when he has come through. */
export const saves = (s: Step): Step => ({
  ...s,
  back: async (m) => {
    day(m).together(s.id === 'around' || s.id === 'truck');
    await s.back?.(m);
  },
  exit: (m) => {
    s.exit?.(m);
    m.data.keep = structuredClone(day(m).keep);
  },
});
/** He bends down, and at the deepest point it happens. */
async function bend(m: Run, at: P2, f: () => unknown) {
  const g = m.g,
    P = g.player;
  P.setControl(false);
  P.teleport(P.position.x, P.position.z, flat(P.position, at) > 0.2 ? face(P.position, at) : P.yaw, P.position.y);
  const done = P.play('pickup');
  await m.wait(0.5);
  await m.guard(f());
  g.audio.play('cloth', { pos: P.position, vol: 0.5 });
  await m.guard(done);
  P.setControl(true);
}
/** He lays his gun down there. It lies as a thing on the ground until `gunUp`. */
export async function gunDown(m: Run, at: P2) {
  const d = day(m),
    g = m.g;
  if (d.laid || !d.rifle.out) return;
  const { o } = await m.guard(gunModel(g, 'ak'));
  await bend(m, at, () => {
    d.laid = { o, rounds: d.rifle.clip, spare: d.rifle.spare };
    d.rifle.drop();
    lay(m, o, at, 0.05);
    o.rotation.set(0, (at.yaw ?? g.player.yaw) + Math.PI / 2, Math.PI / 2);
    g.audio.play('gun_ready', { pos: o.position, vol: 0.4 });
  });
}
/** And takes it onto his back again. */
export async function gunUp(m: Run) {
  const d = day(m),
    l = d.laid;
  if (!l) return;
  await bend(m, l.o.position, () => {
    l.o.removeFromParent();
    d.laid = null;
    d.rifle.take({ back: true, rounds: l.rounds, spare: l.spare });
  });
}
/** Is the gun on him, on his back or in his hands? */ export const armed = (m: Run) => !day(m).laid && combat(m.g).guns.own.length > 0;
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
