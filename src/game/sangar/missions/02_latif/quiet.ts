import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { gunModel } from '../../../../combat/models';
import type { Game } from '../../../../core/types';
import { raise } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { handset } from '../../props';
import { purpose } from '../../pieces/aim';
import { K } from '../../words';
import { Box } from '../01_night/street_rifle';
import { Busy, gives, past, sees } from './busy';
import { night } from './common';
import { desk } from './desk';
import { hut, late } from './hut';
import { POST } from './place';
import { ACT, AIM } from './scene_words';
import { reads, sheet } from './things';
import { AFTER, PURPOSE } from './words';
type V3 = THREE.Vector3;
/** From where the two can come: the road on both sides and the lanes. The first one he doesn't see. */
const FROM: [number, number][] = [
  [226, -231],
  [231, -224],
  [277, -236],
  [262, -214],
  [214, -230],
];
/** Where Kaka gets his rifle, and where Sohrab stands by himself after the list. */
const OPEN = { x: 249.4, z: -237 },
  ASIDE = { x: 256, z: -233.6 };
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
/** Two sheets of paper glide out of his pocket: this one falls. */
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
      table = m.data.desk as THREE.Object3D,
      ear = table.getObjectByName('ear')!,
      c = Math.cos(table.rotation.y),
      s = Math.sin(table.rotation.y),
      /* before the table, and before the telephone on it */ phone = V(table.position.x + 0.24 * c + 0.62 * s, 0, table.position.z - 0.24 * s + 0.62 * c),
      on = (p: V3) => ({ x: p.x, z: p.z, y: g.world.floorAt(p.x, p.z), yaw: Math.atan2(H.before.x - p.x, H.before.z - p.z) }),
      door = V(H.before.x, g.world.floorAt(H.before.x, H.before.z) + 1, H.before.z);
    if (flat(P.position, H.before) > 13) {
      m.goal(...AIM.hut);
      m.mark('goal', door, 'objective');
      await m.until(() => flat(P.position, H.before) < 11);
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
    void k.walkTo(phone.x, phone.z, { run: true, stop: 0.15 }).then(() => k.faceTo(table.position));
    await m.guard(r.walkTo(H.before.x, H.before.z, { run: true, stop: 0.3 }));
    m.did();
    r.faceTo(H.inside);
    g.audio.play('door_wood_open', { pos: H.inside, vol: 0.9 });
    let t = 0;
    await m.until((dt) => ((H.open = Math.min(1, (t += dt) / 0.45)), t > 0.5));
    sees(m, r, V(H.inside.x, H.inside.y, H.inside.z));
    mate.to(0, () => V(H.inside.x, H.inside.y, H.inside.z).lerp(eyes(r), 0.45));
    await m.wait(2);
    mate.to(0, null);
    r.look = null;
    r.faceTo(P.position);
    sees(m, r, V(r.position.x, r.position.y + 0.4, r.position.z).lerp(P.position, 0.4));
    await m.wait(1.2);
    /* the telephone: all three stand still */ const at = () => ear.getWorldPosition(V());
    let ring = true,
      next = 0;
    m.each((dt) => {
      if (ring && (next -= dt) <= 0) {
        next = 2.3;
        g.audio.play('phone_ring', { pos: at() });
      }
    });
    m.goal(...AIM.call, { way: false });
    sees(m, r, at());
    past(m, phone, 0.5);
    await m.until((dt) => (t += dt) > 5 && flat(k.position, phone) < 0.8);
    k.faceTo(table.position);
    k.look = P.position;
    await m.wait(1.4);
    k.look = null;
    kaka.to(1, at, 0.7);
    await m.wait(0.7);
    ring = false;
    ear.visible = false;
    kaka.to(1, null);
    const hold = raise(k, handset()),
      ears = k.act!;
    /* he has bent over the table for it, and stands up straight with it */ k.act = (o, dt) => ((o.bend *= Math.exp(-6 * dt)), ears(o, dt));
    hold.up();
    m.after(() => (ear.visible = true));
    await m.wait(0.9);
    await m.say(...AFTER.bamyan);
    await m.say(...AFTER.quiet);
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
    k.look = null;
    m.goal(...AIM.talk, { way: false });
    await m.say(...AFTER.like);
    await m.say(...AFTER.voice);
    await m.say(...AFTER.who);
    await m.say(...AFTER.wolf);
    /* into the open, out of the corner by the table */ k.faceTo(null);
    void k.walkTo(OPEN.x, OPEN.z, { stop: 0.2 }).then(() => k.faceTo(P.position));
    await letter(m, mate);
    await back(m, kaka);
  },
};
/** The page, and the list that falls out of the pocket with it. After the list nobody speaks to him. */
async function letter(m: Run, mate: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    page = sheet('page'),
    list = sheet('list');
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
  mate.to(1, mate.body(-0.09, 1.2, 0.3), 0.6);
  mate.to(0, mate.body(0.11, 1.18, 0.3), 0.6);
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
  /* it lies between them, a step from his feet */ const d = P.position.clone().sub(r.position).setY(0).normalize(),
    floor = r.position.clone().addScaledVector(d, 0.42);
  floor.y = g.world.floorAt(floor.x, floor.z) + 0.015;
  const drop = (async () => {
    await m.wait(0.5);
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
  })();
  drop.catch(() => {});
  await m.say(...AFTER.late);
  await m.say(...AFTER.alive);
  await m.guard(drop);
  sees(m, r, list.position);
  await m.wait(0.7);
  hangs.page = false;
  page.visible = false;
  mate.to(0, null);
  let k = 0;
  const bow = (up: number) => m.until((dt) => ((mate.low = Math.max(0, Math.min(1, (k += dt * up)))), up > 0 ? k >= 1 : k <= 0));
  mate.to(1, () => list.position, 0.5);
  await bow(1.6);
  await m.wait(0.25);
  mate.straight();
  g.audio.play('paper', { pos: r.position });
  hangs.list = true;
  mate.to(1, mate.body(-0.09, 1.2, 0.3), 0.6);
  mate.to(0, mate.body(0.11, 1.18, 0.3), 0.6);
  await bow(-1.8);
  const off = reads(m, 'list', () => flat(P.position, r.position) < 4);
  await m.wait(2.6);
  off();
  /* he has seen the name */ r.faceTo(P.position);
  k = 0;
  r.look = P.position;
  await m.until((dt) => (k += dt) > 3.2);
  hangs.list = list.visible = false;
  mate.to(0, null);
  mate.to(1, mate.body(-0.1, 1.2, 0.14), 0.4);
  await m.wait(0.5);
  mate.to(1, null);
  r.look = null;
  r.faceTo(null);
  /* a few steps away from him, and north, where they took his brother */ void r
    .walkTo(ASIDE.x, ASIDE.z, { stop: 0.2 })
    .then(() => r.faceTo(V(ASIDE.x + 3, 0, ASIDE.z - 40)));
}
/** Kaka's rifle hangs no more on his back; another one he found stays with him. */
function own(g: Game) {
  const G = combat(g).guns;
  for (const w of G.own.filter((q) => q.gun.id === 'enfield')) for (const o of [w.held.o, w.sling?.band]) o?.removeFromParent();
  G.own = G.own.filter((q) => q.gun.id !== 'enfield');
}
/** The rifle goes back to Kaka. He looks at it, then into the box, where one is missing. */
async function back(m: Run, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    k = kaka.who,
    { o: gun } = await m.guard(gunModel(g, 'enfield'));
  k.faceTo(P.position);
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
  await m.wait(1);
  let t = 0;
  await m.until((dt) => (kaka.lift = Math.min(1, (t += dt) / 0.8)) >= 1);
  await m.wait(1);
  await m.say(...AFTER.scratch);
  await m.until((dt) => (kaka.lift = Math.max(0, (t -= dt) / 0.8)) <= 0);
  /* on his back with it, and the box out of his vest */ kaka.bears(gun, true);
  await m.wait(0.9);
  const box = new Box();
  kaka.upright = true;
  g.scene.add(box.o);
  g.engine.adopt(box.o);
  m.after(() => box.o.removeFromParent());
  /* his hand goes into the vest first and comes out with it */ let up = -0.7;
  box.o.visible = false;
  const lies = (dt: number) => {
    up = Math.min(1, up + dt / 0.6);
    if (up > 0 && up < 1) box.o.visible = true;
    const e = Math.max(0, up);
    k.root.localToWorld(box.o.position.set(0.07 - 0.04 * e, 1.12, 0.13 + 0.21 * e));
    box.o.rotation.set(0.45, k.yaw, 0, 'YXZ');
    box.o.updateMatrixWorld();
  };
  lies(0);
  m.each(lies);
  kaka.to(0, () => box.o.localToWorld(V(0.05, -0.012, 0)), 0.75);
  sees(m, k, box.o.position);
  await m.wait(1.1);
  t = 0;
  await m.until((dt) => ((box.open = Math.min(1, (t += dt) / 0.6)), t > 0.7));
  /* his thumb on the empty place */ kaka.to(1, () => box.o.localToWorld(V(-0.05, 0.035, 0.02)), 0.35);
  await m.wait(2.6);
  k.look = P.position;
  await m.wait(1.8);
  k.look = null;
  kaka.to(1, null);
  await m.until((dt) => (box.open = Math.max(0, (t -= dt) / 0.6)) <= 0);
  box.o.visible = false;
  kaka.to(0, null);
  await m.wait(0.8);
}
