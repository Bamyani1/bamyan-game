import type * as THREE from 'three';
import { gunModel } from '../../../../combat/models';
import { raise } from '../../../kit';
import type { Beat, Step } from '../../../run';
import type { Night } from '../../night';
import { V } from '../../noise';
import { handset } from '../../props';
import { begin, chat, dusk, night, say, tip } from './common';
import { blink } from './lamp';
import { CRATE, POST } from './place';
import { DO, GOAL, POST as AT, STUCK } from './words';
/** What the police wrote down. */
export const book = (dp: { x: number; y: number; z: number }): Beat[] => [
  {
    cam: {
      from: [dp.x - 0.75, dp.y + 1.5, dp.z + 0.75],
      to: [dp.x - 0.45, dp.y + 1.3, dp.z + 0.5],
      look: [dp.x - 0.1, dp.y + 0.74, dp.z + 0.02],
      fov: 40,
      dur: 6,
      ease: 'linear',
    },
    ...say(AT.gun),
  },
  say(AT.taken),
  say(AT.north),
];
/** The gun truck has set out, and it is nearer for every pickup that still runs. */
const arm = (n: Night) => {
  n.clock = Math.min(n.clock ?? 999, 180 - 30 * n.lights.live.length);
};
export const post: Step = {
  id: 'post',
  back: (m) => {
    dusk(m);
    if (!m.data.tak) {
      begin(m, true, POST);
      m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI });
    }
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m),
      c = V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z), CRATE.z),
      table = m.data.desk as THREE.Object3D,
      ear = table.getObjectByName('ear')!;
    const dp = table.position;
    void n.gas();
    tip(m, n);
    await m.use(
      ...GOAL.rifle,
      () => V(c.x, c.y + 0.4, c.z),
      DO.rifle,
      2.3,
      () => V(c.x, c.y + 0.4, c.z),
      { name: DO.crate, nudge: STUCK.rifle },
    );
    g.audio.play('bolt', { pos: c });
    if (n.squad.angry) {
      /* no time to read: the fight begins with the Commander on the guards' own radio, and the book waits */ n.keep.unread = true;
      n.rifle.take();
      arm(n);
      g.audio.play('line_ring', { pos: dp });
      m.warn(chat(AT.all));
      return;
    }
    n.busy = true;
    const sx = table.position.x + 0.12,
      sz = table.position.z + 0.85;
    await m.guard(g.ui.fade(1, 0.3));
    n.dismiss(true);
    P.crouching = false;
    P.teleport(sx, sz, Math.PI + 0.05, g.world.floorAt(sx, sz));
    /* the rifle leans on the table while he reads and speaks */ const lean = (await m.guard(gunModel(g, 'enfield'))).o;
    lean.position.set(dp.x + 0.5, dp.y + 0.34, dp.z + 0.32);
    lean.rotation.set(-1.36, 0, 0, 'YXZ');
    g.scene.add(lean);
    g.engine.adopt(lean);
    const call = raise(P, handset());
    let on = true;
    const armed = () => {
      if (!on) return;
      on = false;
      call.end();
      ear.visible = true;
      lean.removeFromParent();
    };
    m.after(armed);
    await m.wait(0.25);
    void g.ui.fade(0, 0.35);
    const at = () => P.position;
    const ring = () => g.audio.play('line_ring', { pos: dp });
    await m.scene([
      ...book(dp),
      { cam: m.shot(at, P.yaw, { az: 0.5, d: 2.2, h: 1.55, fov: 40 }), secs: 2.3, do: ring },
      {
        cam: m.shot(at, P.yaw, { az: 0.32, d: 1.7, h: 1.58, look: 1.52, fov: 36 }),
        secs: 1.8,
        do: () => {
          ear.visible = false;
          call.up(1e9, true);
        },
      },
      say(AT.mine),
      { cam: m.shot(at, P.yaw, { az: -0.6, d: 2.5, h: 1.3, fov: 42 }), ...say(AT.truck) },
      {
        secs: 1.5,
        do: () => {
          g.audio.play('wire_cut', { pos: dp });
          call.down();
        },
      },
      say(AT.wrong),
    ]);
    armed();
    /* nobody finds him while he looks at it */ blink(m);
    await m.wait(3.4);
    n.busy = false;
    n.rifle.take();
    arm(n);
    n.squad.saw(P.position);
  },
};
