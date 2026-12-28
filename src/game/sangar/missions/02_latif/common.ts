import * as THREE from 'three';
import { gunModel } from '../../../../combat/models';
import { next } from '../../../../core/next';
import type { Game } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { V, wrap } from '../../noise';
import { Night, type Keep } from '../../night';
import { purpose } from '../../pieces/aim';
import { build } from '../../pieces/cover';
import { desk, rack, wirebox } from '../../props';
import { bullets } from './loot';
import { AID, BOX, BULLETS, CRATE, DESK, POST, ROOF } from './place';
import { POST as COVER } from './post.space';
import { heard, Law, overhear, voices } from './voices';
import { DO, NOTE, PURPOSE, TIP } from './words';
type V3 = THREE.Vector3;
/** A place on the roof of the house at `house`. */
export function top(g: Game, r: { house: [number, number]; seat: [number, number] }): V3 {
  const [x, z] = r.house,
    [sx, sz] = r.seat;
  let y: number | null = null,
    d = 1e9;
  for (const q of g.world.buildings as unknown as { p: number[]; y: number; h: number }[]) {
    let X = 0,
      Z = 0;
    const n = q.p.length / 2;
    for (let i = 0; i < q.p.length; i += 2) {
      X += q.p[i] / n;
      Z += q.p[i + 1] / n;
    }
    const l = Math.hypot(X - x, Z - z);
    if (l < d) {
      d = l;
      y = q.y + q.h;
    }
  }
  if (y === null) return V(sx, g.world.heightAt(sx, sz), sz);
  return V(sx, g.physics.groundY(sx, y + 1.4, sz, 1.6) ?? y, sz);
}
export const night = (m: Run) => m.data.tak as Night;
/** Everything of this night, made anew at a checkpoint and kept from step to step. */
export function begin(m: Run, all = true, free?: { x: number; z: number }) {
  const g = m.g,
    /* what happens from here on counts only once he has reached the next checkpoint, see `saves` */ k = structuredClone(m.data.keep ?? {}) as Keep;
  next.use(g, true);
  m.after(() => next.use(g, false));
  /* older saves name one of two roofs; started in the middle for a test somebody must sit up there too */ if (k.roof || m.step > 1) k.roof = 'low';
  const n = (m.data.tak = new Night(m, k));
  m.data.law = new Law(m, voices(m));
  n.sounds();
  if (all) {
    n.trucks();
    n.guards(free);
    overhear(m, n);
  }
  if (k.roof) up(m, n);
  props(m);
  /* the walls and the dark lamps of the post stand there all night */ m.data.post = build(m, COVER);
  purpose(m, PURPOSE, { pos: V(POST.x, g.world.floorAt(POST.x, POST.z) + 2, POST.z), label: DO.post });
  m.after(() => purpose(m, null));
  return n;
}
/** Every step is a checkpoint: what he did in it stays only when he has come through. After a loss each man and each light is there again. */
export const saves = (s: Step): Step => ({
  ...s,
  back:
    s.back &&
    (async (m) => {
      await s.back!(m);
      await heard(m, s.id);
    }),
  exit: (m) => {
    s.exit?.(m);
    m.data.keep = structuredClone(night(m).keep);
  },
});
/** His friend sits on the roof, the road to the post before him. */
export function up(m: Run, n: Night) {
  const p = top(m.g, ROOF);
  n.keep.roof = 'low';
  n.lookout(p, Math.atan2(POST.x - p.x, POST.z - p.z));
}
/** The crate with the town's rifles, the field telephone and the box where all three wires end. */
function props(m: Run) {
  const g = m.g,
    set = (o: THREE.Object3D, x: number, z: number, yaw: number, up = 0) => {
      o.position.set(x, g.world.floorAt(x, z) + up, z);
      o.rotation.y = yaw;
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
      return o;
    };
  const c = (m.data.crate = set(rack(), CRATE.x, CRATE.z, 0.13));
  for (let i = 0; i < 4; i++)
    void gunModel(g, 'enfield').then(({ o }) => {
      o.position.set(-0.12 + i * 0.02, 0.44 + i * 0.012, -0.15 + i * 0.09);
      o.rotation.set(0, Math.PI / 2 + (i - 1.5) * 0.05, Math.PI / 2);
      c.add(o);
      g.engine.adopt(o);
    });
  m.data.box = set(wirebox(), BOX.x, BOX.z, 0.13);
  m.data.bullets = set(bullets(), BULLETS.x, BULLETS.z, 0.02);
  m.data.desk = set(desk(), DESK.x, DESK.z, 0.13);
  night(m).mend.lay(AID);
  /* the crate is full of bullets too: nobody has to end the fight with an empty rifle */ const n = night(m),
    at = V(CRATE.x, c.position.y + 0.4, CRATE.z);
  g.interact.add({
    id: 'bullets',
    pos: () => at,
    r: 2.3,
    label: DO.bullets,
    priority: 3,
    enabled: () => n.fight && !n.busy && !g.player.vehicle && n.rifle.low && !n.bottle?.held,
    run: () => {
      n.rifle.fill();
      g.audio.play('gun_ready', { pos: at });
    },
  });
  m.after(() => g.interact.remove('bullets'));
  m.each(() => {
    if (n.fight && !n.busy && n.rifle.left < 8 && n.rifle.out) n.once('few', () => g.ui.toast(...NOTE.few));
  }, true);
}
/** The hour stands still at night, and the bazaar has gone home. */
export const dusk = (m: Run) => {
  m.g.audio.music('tense');
};
/** A light has him and he stands there: the view turns to it, so that he sees what has found him. Not while he walks or moves the mouse. */
export const glare = (m: Run, n: Night) => {
  const { player: P, input } = m.g;
  let t = 0,
    idle = 0;
  m.each((dt) => {
    const l = n.lights.list.find((q) => q.lit);
    idle = Math.abs(input.mouse.dx) + Math.abs(input.mouse.dy) > 1 || Math.hypot(P.velocity.x, P.velocity.z) > 0.4 ? 0 : idle + dt;
    t = l && !n.fight && !n.busy ? t + dt : 0;
    if (!l || t < 0.35 || idle < 0.6 || P.state !== 'foot') return;
    const a = wrap(Math.atan2(l.pos.x - P.position.x, l.pos.z - P.position.z) - P.camera.yaw);
    if (Math.abs(a) > 0.35) P.camera.yaw += a * (1 - Math.exp(-3 * dt));
  });
};
/** What to do better next time goes by how they found him. */ export const tip = (m: Run, n: Night) => m.each(() => (m.tip = TIP[n.how ?? 'hurt']));
