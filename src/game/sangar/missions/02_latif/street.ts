import type { Person } from '../../../../actors/person';
import type { Spot } from '../../../kit';
import type { Run, Step } from '../../../run';
import type { Night } from '../../night';
import { flat } from '../../noise';
import { soon } from '../../pieces/soon';
import { purpose } from '../../pieces/aim';
import { begin, dusk, glare, night, tip, up } from './common';
import { ROOF } from './place';
import { solid, turns } from './stand';
import type { Room } from './tea_room';
import { carter } from './way_cart';
import { entrance, SILENT } from './way_homes';
import { Arm } from './way_signs';
import { said } from './voices';
import { CART, CART_AT, FOLLOW } from './way_words';
import { PURPOSE } from './words';
import { MATE } from '../../words';
/** Where he waits for Arman. The second one is before the house of Kaka's neighbour, the third is the last corner before the light. */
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
/** He goes ahead from corner to corner, looks back there and waits. With Arman at his heels he runs. At the dark house they stop and talk. */
async function leads(m: Run, r: Person, arm: Arm, talk: () => Promise<void>, on: () => boolean) {
  const P = m.g.player.position,
    last = CORNERS[CORNERS.length - 1];
  let still = false;
  solid(m, r, () => still && on());
  for (const c of CORNERS) {
    const [x, z] = c;
    if (P.x > x + 3 && c !== last) {
      if (c === CORNERS[1]) await talk();
      continue;
    }
    let run = false,
      go = true;
    still = false;
    r.faceTo(null);
    await m.until(() => {
      if (!on()) return true;
      const near = P.x > r.position.x - 3;
      if (go || (near && !run)) void r.walkTo(x, z, { run: (run = near), stop: 0.5 });
      go = false;
      return Math.hypot(r.position.x - x, r.position.z - z) < 0.8;
    });
    if (!on()) return;
    r.faceTo(P);
    still = true;
    if (c !== last) await m.until(() => flat(P, r.position) < 9 || P.x > x);
    if (c === CORNERS[1]) await talk();
  }
  /* here he holds him back with his arm, for a moment: then one sees the cart and why */ arm.sign = 'wait';
  await m.wait(2.6);
  if (on()) arm.sign = null;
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
      { talk, tell, unsay, during } = said(m),
      found = () => n.squad.angry,
      /** What Sohrab still has to say, until somebody sees Arman. */ calmly = async (k: Parameters<typeof tell>[0]) => {
        if (!found()) await Promise.race([tell(k), m.until(found)]);
        if (found()) unsay(k);
      },
      /* from the tea house he has gone ahead */ r = (m.people.get('mate') as ReturnType<typeof n.friend> | undefined) ?? n.friend('mate', beside(m)),
      arm = new Arm(),
      last = CORNERS[2];
    let dt = 0.016,
      led = true,
      /** he is down on one knee, and how far */ low = false,
      k = 0;
    m.each((t) => (dt = t), true);
    /* out of the door the floor of the tea house carries him no longer */ const room = m.data.tea?.room as Room | undefined;
    m.each(() => {
      if (r.floor === null || (room && !room.gone && room.in(r.position).z < 1.7)) return;
      r.floor = null;
      r.through = 0;
    });
    /* the arm towards the road */ r.act = (rig) => {
      k = Math.max(0, Math.min(1, k + (low ? dt : -dt) / 0.45));
      if (k > 0 || rig.kneel) rig.kneel = k * k * (3 - 2 * k);
      arm.up = 1.38 - 0.4 * k;
      arm.draw(rig, dt, 1);
    };
    /* no radio before the dark house, or it would hold up what they say there and at the cart */ m.each(
      () => (m.data.telling = P.position.x > SILENT[0] - 24),
    );
    m.after(() => (m.data.telling = false), true);
    void g.ui.fade(0, 0.6);
    tip(m, n);
    glare(m, n);
    /* he follows Sohrab: a second sign, over the post, would only lead him past */ purpose(m, PURPOSE);
    m.goal(...FOLLOW);
    m.mark('goal', () => r.position, 'objective', [MATE.name]);
    /* the man with the cart sets off so that he is in the light when Arman gets to the corner */ const talks = async () => {
      turns(m, { x: SILENT[0], z: SILENT[1] });
      /* he is here: nothing calls Arman nearer */ g.ui.unmark('goal');
      await talk('2.1', '2.2', '2.3');
      cart.start();
      await talk('2.4');
      if (led) m.mark('goal', () => r.position, 'objective', [MATE.name]);
      /* the man in the light, not behind Arman's back */ await m.until(() => cart.held || !led);
      if (led && P.position.x < cart.at.x - 3) turns(m, cart.at, 0.12);
    };
    void leads(m, r, arm, talks, () => led).catch(() => {});
    await m.until(() => cart.over || P.position.x > last[0] - 6);
    cart.start();
    await m.until(() => P.position.x > 63 || (cart.over && flat(P.position, r.position) < 13));
    led = false;
    arm.sign = null;
    r.faceTo(null);
    /* whoever has run on past them all has no ear for it */ const calm = cart.over;
    if (calm) {
      const behind = cart.behind(),
        hide = () => {
          m.goal(...CART, { way: false });
          m.mark('goal', behind, 'objective', CART_AT);
        };
      m.did();
      hide();
      arm.sign = 'down';
      /* one of them on each side of it */ void r.walkTo(behind.x - 0.6, behind.z + 1.3, { run: true, stop: 0.25 }).then(() => {
        low = true;
        r.faceTo(P.position);
      });
      await tell('2.8');
      arm.sign = null;
      await m.until(() => found() || flat(P.position, behind) < 6 || P.position.x > 63);
      /* the last steps into cover he goes by himself */ if (!found() && P.position.x <= 63) await m.steps(behind, 1.6);
      if (!found()) {
        m.did();
        g.ui.unmark('goal');
      }
      /* he shows both signs that he will give from up there */ during('3.1', [0.45, () => low && (arm.sign = 'wait')], [0.72, () => low && (arm.sign = 'go')]);
      await calmly('3.1');
      await m.wait(0.6);
      arm.sign = null;
      await calmly('3.2');
      /* seen: the cart is still the best place until they have lost him */ if (found()) hide();
      low = false;
      r.faceTo(null);
    }
    climb(m, n, r, door, stairs?.open);
    if (calm) await calmly('3.3');
    /* found after all: he still has somewhere to go */ if (found()) m.goal(...CART, { way: false });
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
