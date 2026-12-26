import type { Person } from '../../../../actors/person';
import type { Spot } from '../../../kit';
import type { Run, Step } from '../../../run';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { soon } from '../../pieces/soon';
import { begin, chat, dusk, night, tip, up } from './common';
import { ROOF } from './place';
import type { Room } from './tea_room';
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
    [54.2, -207.8],
  ],
  /** the walled-up shop under the low roof; its stairs are inside */ STAIRS: [number, number] = [64.8, -206.6];
/** On the street before the tea house, past its platforms, out of the light. */
function start(m: Run) {
  const [x, z] = [-32.5, -200.2];
  m.put({ x, z, y: m.g.world.floorAt(x, z), yaw: 1.75 });
}
function beside(m: Run): Spot {
  const g = m.g,
    P = g.player.position,
    x = P.x + 1.8,
    z = P.z - 1.2;
  return { x, z, y: g.world.floorAt(x, z, P.y + 0.6), yaw: 1.6 };
}
/** He goes ahead from corner to corner, looks back there and waits. With Arman at his heels he runs. */
async function leads(m: Run, r: Person, arm: Arm) {
  const P = m.g.player.position,
    last = CORNERS[CORNERS.length - 1];
  for (const c of CORNERS) {
    const [x, z] = c;
    if (P.x > x + 3 && c !== last) continue;
    let run = false,
      go = true;
    r.faceTo(null);
    await m.until(() => {
      const near = P.x > r.position.x - 3;
      if (go || (near && !run)) void r.walkTo(x, z, { run: (run = near), stop: 0.5 });
      go = false;
      return Math.hypot(r.position.x - x, r.position.z - z) < 0.8;
    });
    r.faceTo(P);
    if (c !== last) await m.until(() => flat(P, r.position) < 6 || P.x > x);
  }
  /* here he holds him back with his arm, for a moment: then one sees the cart and why */ arm.sign = 'wait';
  await m.wait(2.6);
  arm.sign = null;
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
      /* from the tea house he has gone ahead */ r = (m.people.get('mate') as ReturnType<typeof n.friend> | undefined) ?? n.friend('mate', beside(m)),
      arm = new Arm(),
      last = CORNERS[2];
    let dt = 0.016;
    m.each((t) => (dt = t), true);
    /* out of the door the floor of the tea house carries him no longer */ const room = m.data.tea?.room as Room | undefined;
    m.each(() => {
      if (r.floor === null || (room && !room.gone && room.in(r.position).z < 1.7)) return;
      r.floor = null;
      r.through = 0;
    });
    /* the arm towards the road */ r.act = (rig) => arm.draw(rig, dt, 1);
    void g.ui.fade(0, 0.6);
    tip(m, n);
    soon(m, 1.5, () => m.chat([chat(ROAD.book)]));
    m.goal(...FOLLOW);
    m.mark('goal', () => V(r.position.x, r.position.y + 1.2, r.position.z), 'objective', [MATE.name], 'small');
    void leads(m, r, arm).catch(() => {});
    /* the man with the cart sets off so that he is in the light when Arman gets to the corner */ await m.until(() => P.position.x > last[0] - 28);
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
