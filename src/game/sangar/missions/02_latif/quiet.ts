import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { gunModel } from '../../../../combat/models';
import type { Game } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { purpose } from '../../pieces/aim';
import { soon } from '../../pieces/soon';
import { K } from '../../words';
import { Busy, gives, past, sees } from './busy';
import { night } from './common';
import { desk } from './desk';
import { hut, late } from './hut';
import { takes } from './loot';
import { POST } from './place';
import { phone } from './quiet_phone';
import { letter } from './quiet_letter';
import { ACT, AIM } from './scene_words';
import { apart, faces, HERE } from './stand';
import { said } from './voices';
import { PURPOSE } from './words';
type V3 = THREE.Vector3;
/** From where the two can come: the road on both sides and the lanes. The first one he doesn't see. */
const FROM: [number, number][] = [
  [226, -231],
  [231, -224],
  [277, -236],
  [262, -214],
  [214, -230],
];
/** A place out of his sight, not next to him. */
function unseen(m: Run, not?: V3) {
  const g = m.g,
    P = g.player.position,
    look = g.camera.getWorldDirection(V()).setY(0).normalize(),
    list = FROM.map(([x, z]) => {
      const p = V(x, g.world.floorAt(x, z), z),
        d = p.clone().sub(g.camera.position).setY(0);
      return { p, k: d.normalize().dot(look) + (flat(p, P) < 14 ? 2 : 0) + (not && flat(p, not) < 4 ? 2 : 0) };
    });
  return list.sort((a, b) => a.k - b.k)[0].p;
}
const eyes = (p: { position: V3 }) => V(p.position.x, p.position.y + 1.58, p.position.z);
export const quiet: Step = {
  id: 'quiet',
  back: (m) => {
    if (m.data.tak) return;
    const n = late(m);
    m.put({ x: POST.x - 1.8, z: POST.z, y: m.g.world.floorAt(POST.x - 1.8, POST.z), yaw: Math.PI });
    n.rifle.take();
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player as unknown as Hero,
      n = night(m);
    if (n.keep.unread) await desk(m);
    n.busy = true;
    /* nobody turns the lamps any more */ for (const h of n.lights.live) h.silence();
    P.peaceful = true;
    m.after(() => (P.peaceful = false), true);
    /* it is over: nothing here has a sign any more but what comes next */ n.mend.end();
    purpose(m, PURPOSE);
    n.rifle.take();
    n.rifle.sling(true);
    g.audio.music(null);
    const H = hut(m),
      on = (p: V3) => ({ x: p.x, z: p.z, y: g.world.floorAt(p.x, p.z), yaw: Math.atan2(H.before.x - p.x, H.before.z - p.z) }),
      door = V(H.before.x, g.world.floorAt(H.before.x, H.before.z) + 1, H.before.z);
    if (flat(P.position, H.before) > 8) {
      m.goal(...AIM.hut);
      m.mark('goal', door, 'objective');
      await m.until(() => flat(P.position, H.before) < 10);
      g.ui.unmark('goal');
      m.did();
    }
    m.goal(...AIM.come, { way: false });
    /* Sohrab runs to the hut, Kaka comes after him */ m.people.get('mate')?.remove();
    const here = unseen(m),
      r = n.friend('mate', on(here)),
      k = m.person('kaka', 'elder_man', K, on(unseen(m, here))) as unknown as Person,
      mate = new Busy(m, r),
      kaka = new Busy(m, k);
    m.data.quiet = { mate, kaka };
    void k.walkTo(HERE.kaka.x, HERE.kaka.z, { run: true, stop: 0.3 });
    await m.guard(r.walkTo(H.before.x, H.before.z, { run: true, stop: 0.3 }));
    m.did();
    r.faceTo(H.inside);
    g.audio.play('door_wood_open', { pos: H.inside, vol: 0.9 });
    let t = 0;
    await m.until((dt) => ((H.open = Math.min(1, (t += dt) / 0.45)), t > 0.5));
    sees(m, r, V(H.inside.x, H.inside.y, H.inside.z));
    mate.to(0, () => V(H.inside.x, H.inside.y, H.inside.z).lerp(eyes(r), 0.45));
    await m.wait(1.5);
    mate.to(0, null);
    m.goal(...AIM.talk, { way: false });
    await phone(m, mate, kaka);
    await letter(m, mate, kaka);
    await back(m, mate, kaka, m.data.bullets as THREE.Object3D);
  },
};
/** Kaka's rifle hangs no more on his back; another one he found stays with him. */
function own(g: Game) {
  const G = combat(g).guns;
  for (const w of G.own.filter((q) => q.gun.id === 'enfield')) for (const o of [w.held.o, w.sling?.band]) o?.removeFromParent();
  G.own = G.own.filter((q) => q.gun.id !== 'enfield');
}
/** The rifle goes back to Kaka. He finds the scratch; meanwhile Sohrab has looked round, and they go with the crate of bullets. */
async function back(m: Run, mate: Busy, kaka: Busy, crate: THREE.Object3D) {
  const g = m.g,
    P = g.player as unknown as Hero,
    k = kaka.who,
    r = mate.who,
    { beat, during } = said(m),
    { o: gun } = await m.guard(gunModel(g, 'enfield'));
  k.look = null;
  k.faceTo(P.position);
  r.look = null;
  r.faceTo(null);
  /* Sohrab doesn't stand about with them */ void r
    .walkTo(crate.position.x - 0.02, crate.position.z + 0.52, { stop: 0.1 })
    .then(() => (r.faceTo(crate.position), sees(m, r, crate.position)))
    .catch(() => {});
  await m.use(
    ...AIM.gun,
    () => k.position.clone().setY(k.position.y + 1.2),
    ACT.gun,
    2.1,
    () => k.position,
  );
  g.scene.add(gun);
  g.engine.adopt(gun);
  m.after(() => gun.removeFromParent());
  g.audio.play('gun_ready', { pos: k.position, vol: 0.5 });
  past(m, k.position);
  own(g);
  /* off his back, over the shoulder, and across */ await gives(m, gun, k, {
    from: V(-0.24, 1.36, 0.02),
    lay: [new THREE.Euler(-1.3, 0, 0), new THREE.Euler(0, Math.PI / 2, 0, 'YXZ')],
    grip: V(0, -0.03, 0.14),
  });
  kaka.bears(gun);
  sees(m, k, gun.position);
  let up = 0,
    lift = 0;
  m.each((dt) => {
    up += Math.sign(lift - up) * Math.min(Math.abs(lift - up), dt / 0.8);
    kaka.lift = up;
  });
  await m.wait(0.7);
  const { see, two, light } = faces(m, [P, r, k]);
  let away: Promise<void> = Promise.resolve();
  await m.scene(
    [
      beat('8.21', { cam: two(P, k, 2), do: () => (apart(m, k), light()) }),
      beat('8.22', {
        cam: see(k),
        do: () => {
          k.look = P.position;
          during('8.22', [0.36, () => ((lift = 1), sees(m, k, gun.position))], [0.5, () => void P.camera.cinematic([see(k, 0.95)()], { hold: true })]);
        },
      }),
      beat('8.23', { cam: see(P, 1.1), do: () => (k.look = P.position) }),
      beat('8.24', {
        cam: () => m.shot(crate.position.clone(), Math.PI, { az: -0.75, d: 3.1, h: 1.5, look: 1.05, fov: 46, to: 0.05, push: 0.25, dur: 9 }),
        do: () => {
          lift = 0;
          soon(m, 0.4, () => kaka.bears(gun, true));
          away = takes(m, mate, crate);
          away.catch(() => {});
        },
      }),
      /* and they go, the crate between his arms */ {
        secs: 3.4,
        cam: () => m.shot(V(252, P.position.y, -237.3), 0, { az: -0.62, d: 5.4, h: 1.75, look: 1.05, fov: 42, to: 0.05, push: 0.3, dur: 6 }),
        do: () => {
          k.look = null;
          for (const [q, x, z] of [
            [r, 251.6, -234.6],
            [k, 247.6, -237.8],
          ] as const) {
            q.look = null;
            q.faceTo(null);
            void q.walkTo(x, z, { stop: 0.3 }).catch(() => {});
          }
        },
      },
    ],
    { stand: 0 },
  );
  await m.guard(away);
}
