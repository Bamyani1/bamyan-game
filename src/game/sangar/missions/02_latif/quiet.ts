import * as THREE from 'three';
import { mood } from '../../../../actors/moods';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { gunModel } from '../../../../combat/models';
import type { Game } from '../../../../core/types';
import { raise } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { purpose } from '../../pieces/aim';
import { soon } from '../../pieces/soon';
import { handset } from '../../props';
import { K } from '../../words';
import { both, cut, face, shine } from '../01_night/shots';
import { Busy, gives, past, sees } from './busy';
import { night } from './common';
import { desk } from './desk';
import { hut, late } from './hut';
import { bullets, takes } from './loot';
import { POST } from './place';
import { ACT, AIM } from './scene_words';
import { reads, sheet } from './things';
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
/** Where the three stand while they talk, between the hut and the sandbags; the small crate with the bullets stands beside the long one. */
const HERE = {
  me: { x: 251, z: -236.4 },
  mate: { x: 249.5, z: -235.9 },
  kaka: { x: 250, z: -237.4 },
  crate: { x: 252.35, z: -238.55 },
};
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
/** All three on their places at a cut, turned to each other. */
function together(m: Run, mate: Person, kaka: Person) {
  const g = m.g,
    P = g.player as unknown as Hero,
    to = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z),
    on = (a: { x: number; z: number }) => V(a.x, g.world.floorAt(a.x, a.z), a.z);
  for (const [p, a] of [
    [mate, HERE.mate],
    [kaka, HERE.kaka],
  ] as const) {
    p.brain = null;
    p.faceTo(null);
    p.look = P.position;
    p.position.copy(on(a));
    p.yaw = p.root.rotation.y = to(a, HERE.me);
  }
  P.crouching = false;
  P.lies(on(HERE.me), to(HERE.me, HERE.mate));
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
      crate = bullets();
    crate.position.set(HERE.crate.x, g.world.floorAt(HERE.crate.x, HERE.crate.z), HERE.crate.z);
    crate.rotation.y = 0.5;
    g.scene.add(crate);
    g.engine.adopt(crate);
    m.after(() => crate.removeFromParent());
    const on = (p: V3) => ({ x: p.x, z: p.z, y: g.world.floorAt(p.x, p.z), yaw: Math.atan2(H.before.x - p.x, H.before.z - p.z) }),
      door = V(H.before.x, g.world.floorAt(H.before.x, H.before.z) + 1, H.before.z);
    if (flat(P.position, H.before) > 8) {
      m.goal(...AIM.hut);
      m.mark('goal', door, 'objective');
      await m.until(() => flat(P.position, H.before) < 6);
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
    await back(m, mate, kaka, crate);
  },
};
/** He isn't in the hut. Before Arman can say it the telephone rings, and Kaka answers as if he were one of the guards. */
async function phone(m: Run, mate: Busy, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    k = kaka.who,
    { beat } = said(m),
    table = m.data.desk as THREE.Object3D,
    ear = table.getObjectByName('ear')!,
    at = () => ear.getWorldPosition(V()),
    /* before the table, and before the telephone on it */ spot = table.localToWorld(V(0.24, 0, 0.62)),
    all = [P, r, k],
    see =
      (q: Person | Hero, d = 1.25) =>
      () => ((seen = q), face(m, q, { d, crowd: all.filter((o) => o !== q) })),
    two =
      (a: Person | Hero, b: Person | Hero, d = 2.1) =>
      () =>
        both(m, a, b, { d, crowd: all.filter((o) => o !== a && o !== b) });
  let ring = false,
    next = 0,
    /** whose face has the light */ seen: Person | Hero = r;
  m.each((dt) => {
    if (ring && (next -= dt) <= 0) {
      next = 2.3;
      g.audio.play('phone_ring', { pos: at() });
    }
  });
  let hold: ReturnType<typeof raise> | null = null;
  /** He goes to it and has it at his ear. */
  const lifts = async () => {
    k.look = null;
    await m.guard(k.walkTo(spot.x, spot.z, { stop: 0.12 }));
    k.faceTo(table.position);
    kaka.to(1, at, 0.7);
    await m.wait(0.7);
    ring = false;
    ear.visible = false;
    m.after(() => (ear.visible = true));
    kaka.to(1, null);
    hold = raise(k, handset());
    const ears = k.act!;
    /* he has bent over the table for it, and stands up straight with it */ k.act = (o, dt) => ((o.bend *= Math.exp(-6 * dt)), ears(o, dt));
    hold.up();
  };
  let done: Promise<void> = Promise.resolve();
  const listen = (on: boolean) => void (r.look = on ? k.position : P.position);
  await m.scene(
    [
      beat('8.1', {
        cam: () => (together(m, r, k), see(r)()),
        do: () => shine(m, () => seen, 0.35, 0.8),
      }),
      beat('8.2', { cam: see(P), do: () => soon(m, 3, () => (ring = true)) }),
      beat('8.3', {
        cam: see(k),
        do: () => {
          ring = true;
          done = m.wait(2.4).then(lifts);
          done.catch(() => {});
        },
      }),
      { secs: 2.6, cam: two(P, r), do: () => listen(true) },
      beat('8.4', { cam: () => m.shot(k.position, k.yaw, { az: Math.PI * 0.72, d: 2.3, h: 1.65, look: 1.4, fov: 42, to: 0.05, push: 0.25, dur: 9 }) }),
      beat('8.5', { cam: see(k, 1.15) }),
      beat('8.6', { cam: two(P, r, 1.9) }),
      beat('8.7', { cam: see(k, 1.05) }),
    ],
    { stand: 0 },
  );
  await m.guard(done);
  const up = hold as ReturnType<typeof raise> | null;
  up?.end();
  /* it leaves his elbows up at the ear */ k.rig!.elbows = 0;
  k.rig!.palms[1].elbow = undefined;
  k.act = (o, dt) => kaka.act(o, dt);
  kaka.to(1, at, 0.7);
  await m.wait(0.5);
  ear.visible = true;
  g.audio.play('line_dead', { pos: at(), vol: 0.3 });
  kaka.to(1, null);
  k.faceTo(P.position);
  await m.guard(k.walkTo(HERE.kaka.x, HERE.kaka.z, { stop: 0.15 }));
  k.faceTo(P.position);
  listen(true);
  await m.scene(
    [
      beat('8.8', { cam: () => (together(m, r, k), (r.look = k.position), see(r)()) }),
      beat('8.9', { cam: see(k) }),
      beat('8.10', { cam: see(P) }),
      beat('8.11', { cam: two(k, P, 2) }),
      beat('8.12', { cam: see(P, 1.1) }),
      beat('8.13', { cam: see(r, 1.1), do: () => listen(false) }),
      beat('8.14', { cam: see(P, 1.1), do: () => cut(m, 4.4, see(r, 1.15)) }),
    ],
    { stand: 0.6 },
  );
}
/** The list of the prisoners, and the commander's list that falls out of the pocket with it. */
async function letter(m: Run, mate: Busy, kaka: Busy) {
  const g = m.g,
    P = g.player as unknown as Hero,
    r = mate.who,
    k = kaka.who,
    { beat } = said(m),
    page = sheet('page'),
    list = sheet('list'),
    see =
      (q: Person | Hero, d = 1.2) =>
      () =>
        face(m, q, { d, crowd: [P, r, k].filter((o) => o !== q) });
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
      beat('8.15', { cam: see(r), do: () => (sees(m, r, page.position), soon(m, 1, () => (r.look = k.position))) }),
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
      beat('8.18', { cam: see(r, 1.1), do: () => soon(m, 2, () => (r.look = P.position)) }),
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
    { beat } = said(m),
    { o: gun } = await m.guard(gunModel(g, 'enfield'));
  k.look = null;
  k.faceTo(P.position);
  r.look = null;
  r.faceTo(null);
  /* Sohrab doesn't stand about with them */ void r
    .walkTo(crate.position.x - 0.35, crate.position.z + 0.5, { stop: 0.12 })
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
  const see =
    (q: Person | Hero, d = 1.2) =>
    () =>
      face(m, q, { d, crowd: [P, r, k].filter((o) => o !== q) });
  let away: Promise<void> = Promise.resolve();
  await m.scene(
    [
      beat('8.21', { cam: () => both(m, P, k, { d: 2, crowd: [r] }) }),
      beat('8.22', {
        cam: see(k),
        do: () => {
          k.look = P.position;
          soon(m, 1.4, () => ((lift = 1), sees(m, k, gun.position)));
          cut(m, 3.2, see(k, 0.95));
        },
      }),
      beat('8.23', { cam: see(P, 1.1), do: () => (k.look = P.position) }),
      beat('8.24', {
        cam: () => m.shot(crate.position, r.yaw, { az: 0.75, d: 2.6, h: 1.35, look: 0.75, fov: 44, to: 0.05, push: 0.35, dur: 9 }),
        do: () => {
          lift = 0;
          soon(m, 0.4, () => kaka.bears(gun, true));
          away = takes(m, mate, crate, HERE.mate);
          away.catch(() => {});
        },
      }),
      /* and they go, the crate between his arms */ {
        secs: 3,
        cam: () => m.shot(crate.position, r.yaw, { az: 0.35, d: 3.6, h: 1.6, look: 1.05, fov: 46, to: 0.05, push: -0.3, dur: 5 }),
      },
    ],
    { stand: 0 },
  );
  await m.guard(away);
}
