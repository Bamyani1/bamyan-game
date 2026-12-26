import { spot, type Spot } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { DARK } from '../../night';
import { begin, chat, dusk, night, tip, up } from './common';
import { ROOF } from './place';
import { DO, GOAL, ROAD, TEACH } from './words';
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
      dark = V(d0.x, g.world.floorAt(d0.x, d0.z), d0.z),
      door = V(ROOF.door[0], g.world.floorAt(...ROOF.door), ROOF.door[1]);
    g.ui.mark({ id: 'dark', pos: () => dark, kind: 'place', label: DO.hide, near: 30 });
    m.after(() => g.ui.unmark('dark'), true);
    /* from the tea house he has gone ahead and waits before the door */ const r = (m.people.get('mate') as ReturnType<typeof n.friend> | undefined) ?? n.friend('mate', beside(m));
    r.follow(P.position, 1.9);
    m.after(() => {
      if (!r.gone) r.follow(null);
    }, true);
    void g.ui.fade(0, 0.6);
    tip(m, n);
    let t = 0,
      said = false;
    m.each((dt) => {
      if (!said && (t += dt) > 1.5) {
        said = true;
        m.chat([chat(ROAD.book)]);
      }
      if (flat(P.position, n.lights.list[0]?.pos ?? P.position) < 62) n.hud.orders = true;
    });
    m.teach('creep', TEACH.creep, { when: () => flat(P.position, n.lights.list[0]?.pos ?? P.position) < 75, done: () => P.crouching });
    m.goal(...GOAL.roof);
    m.mark('goal', door, 'objective', DO.roof, true);
    await m.until(() => !n.squad.angry && P.state === 'foot' && flat(P.position, door) < 9 && flat(r.position, door) < 14);
    m.did();
    g.ui.unmark('goal');
    /* he goes in by himself, and a moment later he sits up there */ r.follow(null);
    void r.walkTo(door.x, door.z, { stop: 0.5 });
    t = 0;
    await m.until((dt) => (t += dt) > 9 || flat(r.position, door) < 1);
    r.remove();
    m.people.delete('mate');
    await m.wait(2.5);
    up(m, n);
  },
};
