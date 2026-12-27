import * as THREE from 'three';
import { mood } from '../../../../actors/moods';
import type { Hero } from '../../../../actors/player';
import type { Run } from '../../../run';
import { flat, V } from '../../noise';
import { soon } from '../../pieces/soon';
import { type Busy, gives, past, sees } from './busy';
import { ACT, AIM } from './scene_words';
import { apart, faces } from './stand';
import { reads, sheet } from './things';
import { said } from './voices';
type V3 = THREE.Vector3;
/** A sheet of paper glides to the ground. */
function falls(m: Run, o: THREE.Object3D, from: V3, to: V3) {
  let t = 0;
  o.position.copy(from);
  return m.until((dt) => {
    const k = Math.min(1, (t += dt) / 1.25),
      s = Math.sin(k * 9) * (1 - k);
    o.position.set(from.x + (to.x - from.x) * k + s * 0.13, from.y + (to.y - from.y) * k ** 1.3, from.z + (to.z - from.z) * k);
    o.rotation.set(s * 0.7, k * 1.4, s * 0.5);
    return k >= 1;
  });
}
/** The list of the prisoners, and the commander's list that falls out of the pocket with it. */
export async function letter(m: Run, mate: Busy, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    k = kaka.who,
    { beat } = said(m),
    page = sheet('page'),
    list = sheet('list'),
    { see, light } = faces(m, [P, r, k]);
  r.faceTo(P.position);
  r.look = null;
  await m.use(
    ...AIM.tell,
    () => r.position.clone().setY(r.position.y + 1.3),
    ACT.tell,
    2.1,
    () => r.position,
  );
  for (const o of [page, list]) {
    g.scene.add(o);
    g.engine.adopt(o);
    m.after(() => o.removeFromParent());
  }
  list.visible = false;
  past(m, r.position);
  g.audio.play('paper', { pos: r.position });
  /* out of his jacket, its face to Sohrab */ await gives(m, page, r, {
    from: V(-0.02, 1.2, 0.16),
    lay: [new THREE.Euler(-1.2, 0, 0), new THREE.Euler(-0.5, 0, 0)],
    grip: V(0, 0, 0.09),
  });
  /* it lies between them, a step from his feet */ const d = P.position.clone().sub(r.position).setY(0).normalize(),
    floor = r.position.clone().addScaledVector(d, 0.42);
  floor.y = g.world.floorAt(floor.x, floor.z) + 0.015;
  const holds = () => {
    mate.before(1, -0.09, 1.2, 0.3, 0.6);
    mate.before(0, 0.11, 1.18, 0.3, 0.6);
  };
  holds();
  /* the page before his eyes, its face to him */ const hangs = { page: true, list: false };
  m.each(() => {
    for (const [o, on] of [
      [page, hangs.page],
      [list, hangs.list],
    ] as const) {
      if (!on) continue;
      r.root.localToWorld(o.position.set(0.01, 1.24, 0.31));
      o.rotation.set(0.95, r.yaw + Math.PI, 0, 'YXZ');
    }
  });
  sees(m, r, page.position);
  const off = reads(m, 'page', () => flat(P.position, r.position) < 4);
  await m.wait(2.4);
  off();
  await m.wait(0.3);
  /** the commander's list has been in the same pocket */ const drop = async () => {
    list.visible = true;
    await falls(
      m,
      list,
      P.position
        .clone()
        .lerp(r.position, 0.3)
        .setY(P.position.y + 0.95),
      floor,
    );
  };
  let down: Promise<void> = Promise.resolve();
  k.look = r.position;
  await m.scene(
    [
      beat('8.15', { cam: see(r), do: () => (apart(m, r), light(), sees(m, r, page.position), soon(m, 1, () => (r.look = k.position))) }),
      beat('8.16', { cam: see(k) }),
      beat('8.17', { cam: see(r, 1.1), do: () => (r.look = P.position) }),
      {
        secs: 1.9,
        cam: () => m.shot(floor, r.yaw, { az: 1.35, d: 1.5, h: 0.75, look: 0.35, fov: 44, to: 0, push: 0.1, dur: 4 }),
        do: () => {
          down = drop();
          down.catch(() => {});
          sees(m, r, list.position);
        },
      },
    ],
    { stand: 0 },
  );
  await m.guard(down);
  hangs.page = page.visible = false;
  mate.to(0, null);
  let b = 0;
  const bow = (up: number) => m.until((dt) => ((mate.low = Math.max(0, Math.min(1, (b += dt * up)))), up > 0 ? b >= 1 : b <= 0));
  mate.to(1, () => list.position, 0.5);
  await bow(1.6);
  await m.wait(0.25);
  mate.straight();
  g.audio.play('paper', { pos: r.position });
  hangs.list = true;
  holds();
  await bow(-1.8);
  sees(m, r, list.position);
  const end = reads(m, 'list', () => flat(P.position, r.position) < 4);
  await m.wait(2.6);
  end();
  await m.wait(0.3);
  r.faceTo(P.position);
  await m.scene(
    [
      beat('8.18', { cam: see(r, 1.1), do: () => (light(), soon(m, 2, () => (r.look = P.position))) }),
      beat('8.19', { cam: see(P, 1.05) }),
      beat('8.20', { cam: see(r, 1.05) }),
      /* what he keeps to himself */ { quiet: 1.4, do: () => mood(P, 'ashamed', 1) },
    ],
    { stand: 0 },
  );
  hangs.list = list.visible = false;
  mate.to(0, null);
  mate.to(1, mate.body(-0.1, 1.2, 0.14), 0.4);
  await m.wait(0.5);
  mate.to(1, null);
}
