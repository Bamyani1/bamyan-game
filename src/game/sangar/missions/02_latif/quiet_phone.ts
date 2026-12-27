import type * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { raise } from '../../../kit';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { soon } from '../../pieces/soon';
import { handset } from '../../props';
import { cut } from '../01_night/shots';
import type { Busy } from './busy';
import { faces, HERE, together, turn } from './stand';
import { said } from './voices';
/** He isn't in the hut. Before Arman can say it the telephone rings, and Kaka answers as if he were one of the guards. */
export async function phone(m: Run, mate: Busy, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    k = kaka.who,
    { beat } = said(m),
    table = m.data.desk as THREE.Object3D,
    ear = table.getObjectByName('ear')!,
    at = () => ear.getWorldPosition(V()),
    /* before the table, and before the telephone on it */ spot = table.localToWorld(V(0.24, 0, 0.62)),
    { see, two, light } = faces(m, [P, r, k]);
  let ring = false,
    next = 0;
  m.each((dt) => {
    if (ring && (next -= dt) <= 0) {
      next = 2.3;
      g.audio.play('phone_ring', { pos: at() });
    }
  });
  /** He goes to it and has it at his ear. */
  const lifts = async () => {
      k.look = null;
      void k.walkTo(spot.x, spot.z, { stop: 0.12 }).catch(() => {});
      let t = 0;
      await m.until((dt) => (t += dt) > 3 || flat(k.position, spot) < 0.2);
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
      k.faceTo(P.position);
      k.look = r.position;
    };
  let up: ReturnType<typeof lifts> | null = null,
    down: Promise<void> | null = null;
  const lift = () => (up ??= lifts()).catch(() => {}),
    put = () => (down ??= (up ?? lifts()).then(puts)).catch(() => {});
  await m.scene(
    [
      beat('8.1', { cam: see(r), do: () => (mate.straight(), together(m, r, k), light()) }),
      beat('8.2', { cam: see(P), do: () => soon(m, 2.6, () => (ring = true)) }),
      beat('8.3', { cam: see(k), do: () => (ring = true) }),
      { secs: 2.8, cam: two(P, r), do: () => (lift(), (r.look = k.position)) },
      beat('8.4', { cam: see(k, 1.7, { fov: 40, az: [-0.9, -1.2, 0.9, 1.2, -0.6, 0.6] }) }),
      beat('8.5', { cam: see(k, 1.15) }),
      beat('8.6', { cam: two(P, r, 1.9) }),
      beat('8.7', { cam: see(k, 1.05) }),
      { secs: 1.6, cam: see(k, 1.7, { fov: 42, az: [0.9, 1.2, -0.9, -1.2] }), do: put },
      beat('8.8', { cam: see(r), do: () => (together(m, r, k), turn(r, k), (r.look = k.position)) }),
      beat('8.9', { cam: see(k), do: () => turn(k, r) }),
      beat('8.10', { cam: see(P), do: () => (turn(P, k), (k.look = P.position)) }),
      beat('8.11', { cam: two(k, P, 2), do: () => turn(k, P) }),
      beat('8.12', { cam: see(P, 1.25, { az: [-0.42, 0.42, -0.75] }), do: () => turn(P, k) }),
      beat('8.13', { cam: see(r, 1.1), do: () => (turn(r, P), (r.look = P.position)) }),
      beat('8.14', { cam: see(P, 1.1), do: () => (turn(P, r), cut(m, 4.4, see(r, 1.15))) }),
    ],
    { stand: 0.6 },
  );
  put();
  await m.guard(down!);
  /* skipped: they have not come together yet */ if (flat(k.position, HERE.kaka) > 0.3) together(m, r, k);
}
