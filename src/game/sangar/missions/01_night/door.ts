import type { Person } from '../../../../actors/person';
import { as } from '../../../../actors/cast';
import type { Rig } from '../../../../actors/rig';
import type { CameraShot } from '../../../../core/types';
import { num } from '../../../../core/read';
import type { Run, Step } from '../../../run';
import { hold } from '../../hold';
import { flat, V } from '../../noise';
import { rifle } from '../../props';
import { B, COUNT, MATE, TAKEN } from '../../words';
import { AWAY, DOWN, SAT, TRUCK } from './place';
import { at, begin, goal, near, night, on, say, soon, there, truck, type Guard } from './night';
import { doorway, FAR, from, glasses, HOUSE, lean, lifted, STORE, Title, turns, wall, type Door } from './door_place';
import { AFTER, GOAL, LABEL, LATER, NEAR, TAKE, type Goal } from './door_words';
export const door: Step = {
  id: 'taken',
  back: async (m) => {
    at(m, { ...DOWN, yaw: 3.6 });
    await begin(m);
  },
  enter: async (m) => {
    const store = await taken(m);
    await free(m, store);
    await fire(m);
    m.facts = [[COUNT.seen, num(night(m).eyes.found)]];
  },
};
const LENS = V(-43.3, 0, -158.9);
const facing = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
/** He came in time for the two at the gate, and too late for the others. */
async function taken(m: Run) {
  const g = m.g,
    P = g.player,
    n = night(m),
    v = truck(m),
    D = n.dog;
  g.ui.unmark('goal');
  m.goal(null);
  n.busy = true;
  await m.guard(g.ui.fade(1, 0.35));
  g.audio.music('tense');
  const off = (q: Person) => {
    q.aboard = null;
    q.remove();
    m.people.delete(q.id);
    g.ui.unmark(q.id);
  };
  for (const q of n.guards.splice(0)) off(q.n);
  n.eyes.list = [];
  const d = wall(m, HOUSE),
    st = wall(m, STORE),
    house = doorway(m, d, 1.95),
    store = doorway(m, st),
    tail = V(TRUCK.x - Math.sin(TRUCK.yaw) * 3.4, 0, TRUCK.z - Math.cos(TRUCK.yaw) * 3.4),
    mid = { x: (d.x + tail.x) / 2 + 0.5, z: (d.z + tail.z) / 2 };
  at(m, { ...DOWN, yaw: facing(DOWN, mid) });
  P.setControl(false);
  P.crouching = false;
  /* places as he sees them: so far towards what happens, so far to the side */
  const ul = Math.hypot(mid.x - DOWN.x, mid.z - DOWN.z),
    ux = (mid.x - DOWN.x) / ul,
    uz = (mid.z - DOWN.z) / ul,
    by = (f: number, s: number) => ({ x: DOWN.x + ux * f * ul + uz * s, z: DOWN.z + uz * f * ul - ux * s }),
    eye = (f: number, s: number, up: number): [number, number, number] => {
      const q = by(f, s);
      return [q.x, P.position.y + up, q.z];
    };
  const dog = by(0.2, 1.7);
  D.place(dog.x, dog.z, P.yaw);
  const man = (id: string, i: number, q: { x: number; z: number }, yaw: number) => n.guard(id, i, [{ ...q, yaw }], 1),
    stand = (id: 'enayat' | 'qader', name: string, q: { x: number; z: number }, yaw: number) => {
      const w = as(id);
      return m.person(id, w.model, name, { ...q, y: g.world.floorAt(q.x, q.z), yaw }, { look: w.look }) as unknown as Person;
    };
  const lane = facing(from(d, 0.9, 0.1), tail),
    en = stand('enayat', TAKEN.name, from(d, 0.9, 0.5), lane),
    kin = from(d, 0.5, -1.12),
    qa = stand('qader', B, kin, facing(kin, tail) - 0.5),
    a = man('take0', 2, from(d, 0.5, 1.25), lane),
    b = man('take1', 3, from(d, 1.55, -0.05), lane),
    c = man('take2', 4, by(-0.3, -1.3), P.yaw);
  const all = [en, qa, a.n, b.n, c.n],
    post = V(from(d, 0.2, -0.6).x, qa.position.y + 1.32, from(d, 0.2, -0.6).z);
  let palm = 1,
    butt = 0,
    want = 0,
    over = false;
  qa.act = (r: Rig) => lean(r, qa.root, qa.yaw, post, palm);
  c.n.act = (r: Rig) => {
    hold(r, c.gun, c.aim);
    lifted(r, c.gun, butt);
  };
  m.each((dt) => {
    butt += Math.sign(want - butt) * Math.min(Math.abs(want - butt), dt * 3.2);
    bare(en);
  });
  const go = (q: Person, s: number) => void q.walkTo(tail.x + Math.cos(TRUCK.yaw) * s, tail.z - Math.sin(TRUCK.yaw) * s, { stop: 0.4 });
  g.audio.play('door_open', { pos: V(d.x, house.y + 1, d.z) });
  await m.wait(0.3);
  await there(m, ...all);
  void g.ui.fade(0, 0.4);
  const wide = (): CameraShot => ({
      from: eye(-0.28, -0.6, 1.72),
      to: eye(-0.22, -0.55, 1.68),
      look: [mid.x, P.position.y + 1.15, mid.z],
      fov: 44,
      dur: 6,
      ease: 'linear',
    }),
    low = (): CameraShot => ({
      from: eye(0.1, -0.5, 0.42),
      to: eye(0.12, -0.45, 0.44),
      look: [tail.x, P.position.y + 1.3, tail.z],
      fov: 42,
      dur: 8,
      ease: 'linear',
    }),
    boss = (o: Parameters<Run['shot']>[2]) => () => m.shot(() => qa.position, qa.yaw, { d: 2.1, h: 1.5, look: 1.42, fov: 38, ...o });
  const bed = (q: Person, x: number, z: number) => {
    const o = V();
    void q.play('sit_ground', { loop: true });
    q.aboard = (p) => {
      p.copy(v.position).add(o.set(x, 0.95, z).applyQuaternion(v.root.quaternion));
      return v.yaw + Math.PI;
    };
  };
  const gun = rifle();
  try {
    await m.scene([
      { secs: 2.4, cam: wide },
      say(TAKE.hands, { cam: boss({ az: d.yaw - qa.yaw + 0.05, d: 2.2 }) }),
      say(TAKE.spelled, {
        cam: () => m.shot(() => en.position, en.yaw, { az: 0.35, d: 2.5, h: 1.55, fov: 38 }),
      }),
      {
        secs: 1.7,
        cam: () => m.shot(() => P.position, P.yaw, { az: 0.75, d: 3, h: 1.4, look: 1.1, fov: 44 }),
        do: () => {
          go(en, 0);
          go(a.n, 0.85);
          go(b.n, -0.85);
          void P.play('scared_run', { speed: 0.6 });
          const q = by(-0.06, -0.55);
          void c.n.walkTo(q.x, q.z, { run: true, stop: 0.4 });
          soon(m, 0.65, () => {
            if (over) return;
            void c.n.play('punch_r');
            g.audio.play('hit_hard', { pos: P.position });
            void P.play('knockdown');
            P.camera.shake(0.6, 0.4);
            m.data.rifle?.drop();
            const q = by(0.2, 0.55);
            gun.position.copy(on(m, q, 0.05));
            gun.rotation.set(0, P.yaw + 1.1, Math.PI / 2);
            g.scene.add(gun);
            g.engine.adopt(gun);
            g.audio.play('metal_hit', { pos: gun.position, vol: 0.5 });
          });
          soon(m, 1.35, () => {
            c.n.faceTo(P.position.clone());
            want = 1;
          });
        },
      },
      { secs: 1.4, cam: () => m.shot(() => c.n.position, facing(c.n.position, P.position), { az: 0.55, d: 2.3, h: 0.45, look: 1.45, fov: 46 }) },
      say(TAKE.not, {
        cam: () => boss({ az: facing(qa.position, P.position) - qa.yaw - 0.3, d: 1.9 })(),
        do: () => {
          qa.faceTo(P.position.clone());
          want = 0;
        },
      }),
      say(TAKE.who, { cam: () => m.shot(() => P.position, P.yaw, { az: 0.5, d: 2, h: 0.5, look: 0.35, fov: 38 }) }),
      say(TAKE.roof, { cam: () => boss({ az: facing(qa.position, P.position) - qa.yaw + 0.25, d: 1.6, h: 1.4, look: 1.5, fov: 36 })() }),
      say(TAKE.key, {
        cam: () => m.shot(() => en.position, v.yaw + Math.PI, { az: 0.25, d: 2.9, h: 0.9, look: 0.7, fov: 38 }),
        do: () => {
          palm = 0;
          bed(en, 0, -1.2);
          bed(a.n, 0.42, -0.6);
          bed(b.n, -0.42, -0.6);
          const q = from(d, 2.6, 2.2);
          void qa.walkTo(q.x, q.z, { stop: 0.4 });
        },
      }),
      {
        secs: 2.6,
        cam: low,
        do: () => {
          for (const q of [qa, c.n]) off(q);
          n.guards = n.guards.filter((q: Guard) => q !== c);
          gun.removeFromParent();
          v.setAi({ mode: 'path', points: AWAY, speed: 9 });
          g.audio.play('van_close', { pos: v.position });
          D.freeze(false);
          D.act('growl');
          void D.goTo(...AWAY[2], { run: true });
        },
      },
      say(TAKE.wolf, {
        cam: () => m.shot(() => D.position.clone().add(V(-0.9, 0, -3.4)), 0.6, { az: 0.9, d: 5.6, h: 1, look: 0.6, fov: 46 }),
        do: () => {
          const p = v.position.clone().setY(v.position.y + 1.6);
          for (let i = 0; i < 4; i++) soon(m, i * 0.11, () => g.audio.play('gun_auto', { pos: p }));
          soon(m, 0.42, () => D.hurt(p));
        },
      }),
      { secs: 2.4, cam: low },
    ]);
  } finally {
    over = true;
    gun.removeFromParent();
  }
  if (m.data.rifle?.out) m.data.rifle.drop();
  for (const q of n.guards.splice(0)) off(q.n);
  for (const q of all) if (m.people.get(q.id) === (q as unknown)) off(q);
  n.eyes.list = [];
  m.cars.delete('taken');
  v.remove();
  void P.play(null);
  soon(m, 5, () => D.remove());
  n.busy = false;
  return store;
}
/** No glasses on him tonight: they lie in the dust. */
function bare(q: Person) {
  q.root.traverse((o) => {
    const w = (o as { material?: { name?: string } }).material;
    if (w?.name?.startsWith('g_goatee')) o.layers.disableAll();
  });
}
/** On the ground and slow, he finds the glasses, and the one behind the door. */
async function free(m: Run, store: Door) {
  const g = m.g,
    P = g.player,
    lens = on(m, LENS, 0.03),
    s = store.at,
    o = glasses(),
    face = V(from(s, 0.25, 0).x, store.y + 1.1, from(s, 0.25, 0).z),
    foot = V(from(s, 0.5, 0).x, store.y + 0.2, from(s, 0.5, 0).z);
  o.position.copy(lens);
  o.rotation.set(-0.35, 2.4, 0.12);
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  at(m, { ...DOWN, yaw: facing(DOWN, LENS) });
  P.crouching = true;
  let hurt = true,
    shut = true,
    t = 0.6,
    hit = 0;
  m.each((dt) => {
    if (hurt) P.crouching = true;
    if (!shut) return;
    if ((t -= dt) < 0) {
      t = Math.random() < 0.6 ? 0.42 : 2.1 + Math.random();
      hit = 1;
      g.audio.play('knock', { pos: face, vol: 1 });
      g.audio.play('thud', { pos: face, vol: 0.8 });
    }
    hit *= Math.exp(-9 * dt);
    store.leaf.rotation.y = Math.sin(hit * 14) * 0.022 * hit;
  });
  m.stay({ x: -44, z: -165, y: P.position.y, yaw: 0 }, 28, NEAR, { secs: 1e9 });
  const use = (k: 'glasses' | 'key' | 'open', p: typeof lens, r: number) => {
    const [what, how, nudge]: Goal = GOAL[k];
    return m.use(what, how, p, LABEL[k], r, p, { way: false, nudge });
  };
  await use('glasses', lens, 1.9);
  P.setControl(false);
  void P.play('pickup');
  await m.wait(0.55);
  o.removeFromParent();
  g.audio.play('sherd', { pos: lens, vol: 0.35 });
  await m.wait(0.35);
  P.setControl(true);
  await use('key', foot, 1.8);
  store.key.visible = true;
  g.audio.play('stone', { pos: foot, vol: 0.7 });
  let k = 0;
  await m.until((dt) => {
    k = Math.min(1, k + dt / 0.6);
    store.step.position.z = 0.36 + 0.34 * k;
    store.step.rotation.y = 0.16 * k;
    return k === 1;
  });
  await m.wait(0.5);
  store.key.visible = false;
  g.audio.play('metal_hit', { pos: foot, vol: 0.3 });
  await use('open', face, 1.9);
  shut = false;
  hurt = false;
  P.crouching = false;
  g.audio.play('door_creak', { pos: face });
  const w = from(s, 0.45, 0),
    l = m.person('mate', MATE.model, MATE.name, { ...w, y: store.y, yaw: s.yaw }, { look: MATE.look }) as unknown as Person;
  k = 0;
  await m.until((dt) => {
    k = Math.min(1, k + dt / 0.35);
    store.leaf.rotation.y = 1.9 * k * k;
    return k === 1;
  });
  g.audio.play('door', { pos: face });
  void (async () => {
    await m.guard(l.walkTo(-43.6, -163, { run: true, stop: 1 }));
    await m.guard(l.walkTo(FAR.x, FAR.z, { run: true, stop: 0.6 }));
  })().catch(() => {});
  goal(m, GOAL.mate);
  m.mark('goal', () => l.position, 'objective', LABEL.mate);
  let still = 0,
    since = 0;
  await m.until((dt) => {
    if (flat(l.position, FAR) < 2) still += dt;
    return (since += dt) > 3 && near(m, l.position, 3.2) && (still > 1.2 || since > 18);
  });
  g.ui.unmark('goal');
  m.did();
}
/** The two by the fire, and then the name of the story over the valley. */
async function fire(m: Run) {
  const g = m.g,
    P = g.player,
    n = night(m),
    title = new Title(m);
  P.setControl(false);
  n.busy = true;
  await m.guard(g.ui.fade(1, 0.9));
  m.goal(null);
  P.crouching = false;
  const lx = SAT.x + 1.1,
    lz = SAT.z + 0.9,
    l = m.person(
      'mate',
      MATE.model,
      MATE.name,
      { x: lx, z: lz, y: g.world.floorAt(lx, lz), yaw: facing({ x: lx, z: lz }, SAT) },
      {
        look: MATE.look,
      },
    ) as unknown as Person,
    o = glasses();
  P.teleport(SAT.x, SAT.z, facing(SAT, { x: lx, z: lz }), g.world.floorAt(SAT.x, SAT.z));
  void P.play('sit_ground', { loop: true });
  void l.play('sit_ground', { loop: true });
  m.after(() => void P.play(null));
  l.root.add(o);
  g.engine.adopt(o);
  let t = 0;
  l.act = (r: Rig, dt: number) => turns(r, o, (t += dt));
  await m.wait(0.6);
  await there(m, l);
  void g.ui.fade(0, 1);
  const both = () => m.shot(() => P.position, P.yaw, { az: 1.35, d: 3.2, h: 1.25, look: 0.75, fov: 40, side: -0.65 }),
    his = (d: number, look: number, fov: number) => () => m.shot(() => l.position, l.yaw, { az: -0.6, d, h: 1.1, look, fov }),
    mine = (d: number) => () => m.shot(() => P.position, P.yaw, { az: 0.8, d, h: 1.1, look: 0.85, fov: 36 });
  await m.scene([
    { secs: 1.6, cam: both },
    say(AFTER.locked, { cam: his(2.1, 0.62, 40) }),
    { secs: 4, cam: () => m.shot(() => l.position, l.yaw, { az: -0.35, d: 1.25, h: 1, look: 0.5, fov: 34 }) },
    say(AFTER.who, { cam: his(1.9, 0.66, 38) }),
    { secs: 2.6, cam: mine(1.6) },
    say(AFTER.dark, { cam: mine(1.5) }),
    { secs: 1.3, cam: his(1.9, 0.66, 38) },
    say(AFTER.see, { cam: his(1.8, 0.66, 38) }),
    say(AFTER.bring, { cam: both }),
    { secs: 1, cam: both },
    {
      secs: 7.5,
      cam: {
        from: [-90, g.world.heightAt(-90, -120) + 34, -110],
        to: [-86, g.world.heightAt(-90, -120) + 41, -104],
        look: [-90, 14, -175],
        fov: 46,
        dur: 12,
        ease: 'linear',
      },
      do: () => {
        soon(m, 0.9, () => title.show('SANGAR', true));
        soon(m, 6.1, () => title.hide());
      },
    },
    {
      secs: 4.6,
      do: () => {
        title.show(LATER, false);
        soon(m, 3.5, () => title.hide());
      },
    },
  ]);
  title.end();
  m.still();
}
