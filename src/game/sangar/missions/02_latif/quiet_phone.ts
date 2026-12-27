import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { raise } from '../../../kit';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { handset } from '../../props';
import { type Busy, past } from './busy';
import { HERE, solid } from './stand';
import { said } from './voices';
/** He isn't in the hut. Before Arman can say it the telephone rings, and Kaka answers as if he were one of the guards. Arman goes about between them as he likes. */
export async function phone(m: Run, mate: Busy, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    k = kaka.who,
    { talk, during } = said(m),
    table = m.data.desk as THREE.Object3D,
    ear = table.getObjectByName('ear')!,
    at = () => ear.getWorldPosition(V()),
    /* before the table, and before the telephone on it */ spot = table.localToWorld(V(0.24, 0, 0.62));
  let ring = false,
    next = 0;
  m.each((dt) => {
    if (ring && (next -= dt) <= 0) {
      next = 2.3;
      g.audio.play('phone_ring', { pos: at() });
    }
  });
  /** To his place, and turned to Arman wherever he goes. */
  const comes = async (q: Person, to: { x: number; z: number }) => {
    q.faceTo(null);
    if (flat(q.position, to) > 0.4) await q.walkTo(to.x, to.z, { stop: 0.25 });
    q.faceTo(P.position);
  };
  /** He goes to it and has it at his ear. */
  const lifts = async () => {
      k.look = null;
      k.faceTo(null);
      void k.walkTo(spot.x, spot.z, { stop: 0.12 });
      let t = 0;
      await m.until((dt) => (t += dt) > 8 || flat(k.position, spot) < 0.2);
      if (flat(k.position, spot) > 0.8) k.position.copy(spot);
      k.faceTo(table.position);
      kaka.to(1, at, 0.7);
      await m.wait(0.7);
      ring = ear.visible = false;
      m.after(() => (ear.visible = true));
      kaka.to(1, null);
      const hold = raise(k, handset()),
        ears = k.act!;
      /* he has bent over the table for it, and stands up straight with it */ k.act = (o, dt) => ((o.bend *= Math.exp(-6 * dt)), ears(o, dt));
      hold.up();
      return hold;
    },
    puts = async (hold: ReturnType<typeof raise>) => {
      hold.end();
      /* it leaves his elbows up at the ear */ k.rig!.elbows = 0;
      k.rig!.palms[1].elbow = undefined;
      k.act = (o, dt) => kaka.act(o, dt);
      kaka.to(1, at, 0.7);
      await m.wait(0.5);
      ear.visible = true;
      g.audio.play('line_dead', { pos: at(), vol: 0.3 });
      kaka.to(1, null);
      k.look = r.position;
      await comes(k, HERE.kaka);
    };
  mate.straight();
  r.look = k.look = P.position;
  let stands = false;
  solid(m, r, () => stands);
  void comes(r, HERE.mate).then(() => (stands = true));
  void comes(k, HERE.kaka);
  past(m, r.position);
  await talk('8.1');
  during('8.2', [0.93, () => (ring = true)]);
  await talk('8.2');
  ring = true;
  r.look = k.position;
  past(m, table.position, 0.5);
  const up = lifts();
  up.catch(() => {});
  await talk('8.3');
  const hold = await m.guard(up);
  await talk('8.4', '8.5', '8.6', '8.7');
  void puts(hold).catch(() => {});
  await talk('8.8', '8.9');
  k.look = P.position;
  await talk('8.10', '8.11', '8.12');
  /* he has waited for it long enough */ r.look = P.position;
  past(m, r.position);
  await talk('8.13', '8.14');
  stands = false;
}
