import type { Person } from '../../../../actors/person';
import { spot, type Spot } from '../../../kit';
import type { Run, Step } from '../../../run';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { soon } from '../../pieces/soon';
import { begin, chat, dusk, night, tip, up } from './common';
import { ROOF } from './place';
import { carter } from './way_cart';
import { entrance } from './way_homes';
import { Arm } from './way_signs';
import { FOLLOW } from './way_words';
import { ROAD } from './words';
import { MATE } from '../../words';
/** Where he waits for Arman. The second one is before the silent house, the third is the last corner before the light. */
const CORNERS: [number, number][] = [
    [8, -206.2],
    [37.5, -208.4],
    [53, -209.4],
  ],
  /** the walled-up shop under the low roof; its stairs are inside */ STAIRS: [number, number] = [64.8, -206.6];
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
    x = P.x + 1.8,
    z = P.z + 1.1;
  return { x, z, y: g.world.floorAt(x, z, P.y + 0.6), yaw: 1.6 };
}
/** He goes ahead from corner to corner, looks back there and waits; whoever overtakes him has him run after. */
async function leads(m: Run, r: Person, arm: Arm) {
  const P = m.g.player.position;
  for (const [x, z] of CORNERS) {
    if (P.x > x + 3) continue;
    r.faceTo(null);
    await m.guard(r.walkTo(x, z, { run: P.x > r.position.x + 3, stop: 0.5 }));
    r.faceTo(P);
    if (x !== CORNERS[2][0]) await m.until(() => flat(P, r.position) < 6 || P.x > x);
  }
  /* here he holds him back with his arm, and looks at the light himself */ arm.sign = 'wait';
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
    const F = n.shops(),
      stairs = F ? entrance(n, F, STAIRS) : null,
      door = stairs?.at ?? { x: ROOF.door[0], z: ROOF.door[1] },
      cart = carter(m, n),
      r = n.friend('mate', beside(m)),
      arm = new Arm(),
      last = CORNERS[2];
    let dt = 0.016;
    m.each((t) => (dt = t), true);
    /* the arm towards the road */ r.act = (rig) => arm.draw(rig, dt, 1);
    void g.ui.fade(0, 0.6);
    tip(m, n);
    soon(m, 1.5, () => m.chat([chat(ROAD.book)]));
    m.goal(...FOLLOW);
    m.mark('goal', () => V(r.position.x, r.position.y + 1.2, r.position.z), 'objective', [MATE.name], 'small');
    void leads(m, r, arm).catch(() => {});
    /* the man with the cart sets off so that he is in the light when Arman gets to the corner */ await m.until(() => P.position.x > last[0] - 17);
    cart.start();
    await m.until(() => P.position.x > 63 || (cart.over && flat(P.position, r.position) < 9));
    arm.sign = null;
    r.faceTo(null);
    climb(m, n, r, door, stairs?.open);
    await m.until(() => !n.squad.angry && P.state === 'foot' && P.position.x > last[0] - 4);
    m.did();
    g.ui.unmark('goal');
  },
};
/** In at the door by himself; a moment later he kneels up there. It goes on while Arman is on his way. */
function climb(m: Run, n: Night, r: Person, at: { x: number; z: number }, open?: (on: boolean) => void) {
  let t = 0,
    done = false;
  n.keep.roof = 'low';
  open?.(true);
  void r.walkTo(at.x, at.z, { stop: 0.4 });
  m.each((dt) => {
    t += dt;
    if (done || (t < 12 && flat(r.position, at) > 0.8)) return;
    done = true;
    r.remove();
    m.people.delete('mate');
    soon(m, 0.6, () => open?.(false));
    soon(m, 3.4, () => up(m, n));
  }, true);
}
