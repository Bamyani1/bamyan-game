import type * as THREE from 'three';
import type { Step } from '../../../run';
import { flat, V } from '../../noise';
import { begin, dusk, night, tip } from './common';
import { arm, desk, papers } from './desk';
import { CRATE, POST } from './place';
import { said } from './voices';
import { DO, GOAL, STUCK } from './words';
export const post: Step = {
  id: 'post',
  back: (m) => {
    dusk(m);
    if (!m.data.tak) {
      begin(m, true, POST);
      m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI });
    }
    Object.assign(night(m).keep, { desk: 0, unread: false });
  },
  enter: async (m) => {
    const g = m.g,
      n = night(m),
      c = V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z) + 0.4, CRATE.z);
    m.data.inside = false;
    papers(m);
    void n.gas();
    tip(m, n);
    /* he sees it before he has it */ let sees: Promise<unknown> = Promise.resolve();
    void m
      .until(() => flat(g.player.position, c) < 3.4)
      .then(() => {
        if (!n.squad.angry) sees = said(m).tell('5.1');
      })
      .catch(() => {});
    await m.use(...GOAL.rifle, c, DO.rifle, 2.3, c, { name: DO.crate, nudge: STUCK.rifle, hand: 'take' });
    g.audio.play('bolt', { pos: c });
    m.data.inside = true;
    const own = (m.data.crate as THREE.Object3D | undefined)?.children.at(-1);
    if (own) own.visible = false;
    n.rifle.take({ back: true });
    if (!n.squad.angry) await sees;
    if (!n.squad.angry && (await desk(m))) {
      n.rifle.sling(true);
      n.rifle.sling(false);
      arm(n);
      return void n.squad.saw(g.player.position);
    }
    /* no time to read: they are here, their commander calls them all, and the papers wait until the last man is down */ n.keep.unread = true;
    n.dismiss(true);
    g.ui.timer(null);
    n.rifle.sling(true);
    n.rifle.sling(false);
    g.audio.play('line_ring', { pos: (m.data.desk as THREE.Object3D).position });
    said(m).say('6.x', { now: true });
  },
};
