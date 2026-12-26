import { spot, type Spot } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { DARK, type Roof } from '../../night';
import { begin, chat, dusk, night, say, tip, top } from './common';
import { ROOFS } from './place';
import { DO, GOAL, ROAD, ROOFS as SAID, STUCK, TEACH } from './words';
/** On the street before the tea house, out of the light. */
function start(m: Run) {
  const g = m.g,
    d = spot(g, 'teahouse_door'),
    x = d.x + Math.sin(d.yaw) * 1.8,
    z = d.z + Math.cos(d.yaw) * 1.8;
  m.put({ x, z, y: g.world.floorAt(x, z), yaw: 1.62 });
}
function beside(m: Run): Spot {
  const g = m.g,
    P = g.player.position,
    x = P.x - 1.6,
    z = P.z + 0.7;
  return { x, z, y: g.world.floorAt(x, z, P.y + 0.6), yaw: 1.6 };
}
export const roof: Step = {
  id: 'roof',
  back: (m) => {
    if (!m.data.tak) begin(m);
    start(m);
    m.data.street = true;
    dusk(m);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m);
    if (!m.data.street) start(m);
    m.data.street = true;
    const [d0] = DARK,
      dark = V(d0.x, g.world.floorAt(d0.x, d0.z), d0.z);
    g.ui.mark({ id: 'dark', pos: () => dark, kind: 'place', label: DO.hide, near: 30 });
    m.after(() => g.ui.unmark('dark'), true);
    const s = beside(m),
      r = n.friend('mate', s);
    r.follow(P.position, 1.9);
    m.after(() => {
      if (!r.gone) r.follow(null);
    }, true);
    void g.ui.fade(0, 0.6);
    tip(m, n);
    let t = 0,
      a = 0;
    m.each((dt) => {
      t += dt;
      if (a === 0 && t > 1.5) {
        a = 1;
        m.chat([chat(ROAD.roof), chat(ROAD.radio), chat(ROAD.book)]);
      }
      if (a < 4 && flat(P.position, n.lights.list[0]?.pos ?? P.position) < 62) {
        a = 4;
        m.chat([chat(ROAD.pass)]);
        n.hud.orders = true;
      }
    });
    m.teach('creep', TEACH.creep, { when: () => flat(P.position, n.lights.list[0]?.pos ?? P.position) < 75, done: () => P.crouching });
    m.goal(...GOAL.roof, { nudge: STUCK.roof });
    let pick: Roof | null = null;
    const off: (() => void)[] = [];
    for (const k of ['low', 'tall'] as Roof[]) {
      const q = ROOFS[k],
        p = V(q.door[0], g.world.heightAt(...q.door), q.door[1]);
      /* one place at a time: the far house is shown when he stands at the near one */ const show = (near?: number) => {
        g.ui.mark({ id: 'roof-' + k, pos: p, kind: 'objective', label: SAID[k].name, beam: true, near });
      };
      show(k === 'tall' ? 60 : undefined);
      m.after(() => g.ui.unmark('roof-' + k), true);
      g.interact.add({
        id: 'roof-' + k,
        pos: p,
        r: 2.6,
        label: SAID[k].send,
        priority: 5,
        enabled: () => !n.squad.angry && P.state === 'foot' && flat(r.position, p) < 9,
        run: () => {
          pick = k;
        },
      });
      off.push(() => g.interact.remove('roof-' + k));
      if (k === 'tall')
        m.each(() => {
          if (flat(P.position, { x: ROOFS.low.door[0], z: ROOFS.low.door[1] }) < 9)
            n.once('both', () => {
              show();
              m.goal(...GOAL.choose, { nudge: STUCK.choose, way: false });
            });
        });
    }
    off.forEach((f) => m.after(f, true));
    await m.until(() => !!pick);
    off.forEach((f) => f());
    const k = pick! as Roof,
      q = ROOFS[k];
    n.keep.roof = k;
    n.busy = true;
    await m.guard(g.ui.fade(1, 0.4));
    r.remove();
    m.people.delete('mate');
    const p = top(g, q),
      y = Math.atan2(255 - p.x, -238 - p.z);
    n.lookout(p, y);
    await m.wait(0.35);
    void g.ui.fade(0, 0.5);
    await m.scene([
      { cam: m.shot(p, y, { az: 0.75, d: 3.4, h: 1.5, look: 0.75, fov: 42, push: 0.5 }), ...say(ROAD.see) },
      { cam: m.shot(p, y + Math.PI, { az: 0.35, d: 2.6, h: 1.35, look: 1.0, fov: 50, push: 0.4 }), ...say(ROAD[k]) },
    ]);
    n.busy = false;
  },
};
