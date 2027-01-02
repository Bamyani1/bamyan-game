import * as THREE from 'three';
import { combat } from '../../../../combat';
import { foe } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { GunTruck } from '../../../../combat/truck';
import type { Vehicle } from '../../../../core/types';
import { mats, mesh } from '../../../life/things';
import type { Run } from '../../../run';
import { THEM } from '../../words';
import { body, type Body } from './bird';
import { bare } from './fly';
import { LONG, MID, onStrip, type At } from './place';
import { alive, carAt, field, flat, hero, keep, later, light, mate, music, PAINT, put, stage, W } from './stage';
import { GOAL, LABEL, LOST, TALK } from './words';
/** On the ground: the wings folded back, the winch hooked in, and the drone goes up two planks onto Sohrab's truck while they come. Of a wreck only the camera is left to take. */
const { sin, cos, max, min, atan2, PI, hypot, random } = Math,
  /** of the truck, m: height of its bed, where the bed ends, how far the planks reach behind it, where the drone stands at last */ BED = 1.05,
  TAIL = -3.55,
  PLANK = 3.4,
  REST = -1.25,
  /** wheels of the drone before and behind its middle */ NOSE = 1.87,
  MAIN = -0.19,
  SECS = 22;
/** Where it stands for the loading: her friends have pushed it straight, away from rows and water. */
function settle(m: Run): At {
  const k = keep(m),
    land = k.land!,
    [mx, mz] = MID(land),
    at = k.at ?? { x: mx, z: mz, yaw: onStrip(land, 0).yaw },
    o = onStrip(land, 0),
    dx = at.x - o.x,
    dz = at.z - o.z,
    /* at the lake a yard wall stands beside the first 60 m */ s = max(land === 'lake' ? 62 : 38, min(LONG(land) - 38, dx * sin(o.yaw) + dz * cos(o.yaw))),
    l = max(3 - field(m).half, min(field(m).half - 3, dx * cos(o.yaw) - dz * sin(o.yaw))),
    yaw = cos(at.yaw - o.yaw) >= 0 ? o.yaw : o.yaw + PI;
  return { ...onStrip(land, s, l), yaw };
}
/** Sohrab's truck with its tail to the nose of the drone. */
export const before = (at: At): At => ({ x: at.x + sin(at.yaw) * (2.86 + PLANK + 1.4 - TAIL), z: at.z + cos(at.yaw) * (2.86 + PLANK + 1.4 - TAIL), yaw: at.yaw });
const fold = (b: Body, i: number, k: number) => {
  const w = b.wings[i],
    e = k * k * (3 - 2 * k);
  w.rotation.y = (i ? -1 : 1) * e * (PI / 2);
  w.position.y = 1.2 + e * 0.5;
};
/** The drone as it lies on the bed: wings back, tail over the edge. */
export function loaded(m: Run, b: Body, truck: Vehicle) {
  const o = truck.cargo;
  for (const i of [0, 1]) fold(b, i, 1);
  b.prop.rotation.z = PI / 2;
  b.lamp.visible = false;
  o.add(b.root);
  b.root.position.set(0, BED - o.position.y + 0.02, REST - o.position.z);
  b.root.rotation.set(0, 0, 0);
  later(m, () => b.root.removeFromParent());
}
export async function theBody(m: Run): Promise<Body> {
  const b = (m.data.body as Body | undefined) ?? (await body(m));
  m.data.body = b;
  m.g.scene.add(b.root);
  for (const i of [0, 1]) fold(b, i, 0);
  return b;
}
/** What is left after a crash: nose up in the dirt, one wing off. */
function wreck(b: Body, at: At, y: number) {
  b.root.position.set(at.x, y - 0.28, at.z);
  b.root.rotation.set(0.14, at.yaw, 0.32, 'YXZ');
  /* torn off, flat on the ground beside it */ b.wings[0].rotation.set(0.12, 0.75, -0.36);
  b.wings[0].position.set(2.3, -0.46, -1.6);
  b.wings[1].rotation.set(0, -0.25, 0.1);
  b.lamp.visible = false;
}
/** A camera ball in its ring, as it sits under the nose. */
export function eyeball() {
  const o = new THREE.Group(),
    M = mats();
  mesh(new THREE.SphereGeometry(0.15, 24, 18), M.dark, 0, 0.15, 0, o);
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 24).translate(0, 0.27, 0), M.iron, 0, 0, 0, o);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20).rotateX(PI / 2), M.steel, 0, 0.15, 0.135, o);
  return o;
}
export async function load(m: Run) {
  const g = m.g,
    k = keep(m),
    whole = (k.end ??= 'whole') === 'whole',
    F = field(m),
    at = settle(m),
    T = before(at),
    side = (f: number, l: number, turn = 0) => ({ x: at.x + sin(at.yaw) * f + cos(at.yaw) * l, z: at.z + cos(at.yaw) * f - sin(at.yaw) * l, yaw: at.yaw + turn });
  const w = await stage(m, side(-1, 5.5, -PI / 2)),
    P = hero(m),
    truck = carAt(m, 'truck', 'truck', T, { look: 'canter', color: PAINT, health: 1500 }) as Vehicle & { locked: boolean; beam?: boolean },
    b = await theBody(m),
    y0 = g.world.floorAt(at.x, at.z);
  carAt(m, 'van', 'van', side(10, -7.5, 0.25), { look: 'hiace', color: 0x4b5348, locked: true, health: 9000 });
  truck.locked = true;
  truck.beam = true;
  bare(m, at.x, at.z, 90);
  w.team.fire = 'free';
  w.team.sign('come');
  const hands = mate(m, 'sohrab');
  hands.place(truck.position.x + cos(T.yaw) * 2.2, truck.position.z - sin(T.yaw) * 2.2, T.yaw + PI);
  hands.order('stay');
  later(m, () => b.root.removeFromParent());
  /* who comes, and when */ let t = 0,
    came = 0,
    /** seconds until somebody tells those who are still far off where she is */ call = 0;
  const gone = { gun: null as GunTruck | null },
    here = { x: at.x, z: at.z, r: 34 },
    squad = (n: number, from: number) => {
      const l = Array.from({ length: n }, (_, i) => {
        const [x, z] = F.foes[(from + i) % F.foes.length],
          a = i * 1.9;
        return foe(m, i === 2 ? 'runner' : 'guard', from + i + 8, { x: x + sin(a) * 1.5, z: z + cos(a) * 1.5, y: g.world.floorAt(x, z), yaw: atan2(at.x - x, at.z - z) }, { id: `come${from}_${i}`, name: THEM.one, squad: 'come' + from, leader: i === 0, post: here });
      });
      w.men.push(...l);
      call = 0;
    };
  m.each((dt) => {
    t += dt;
    if (truck.dead) return void m.fail(...LOST.truck);
    if (came && (call -= dt) <= 0) {
      call = 5;
      if (w.men.some((s) => s.alive && flat(s.position, at) > 45)) minds(g).alarm(combat(g).me, 'them');
    }
    if (came === 0 && t > F.soon[0]) {
      came = 1;
      squad(k.loud ? 4 : 3, 0);
      m.warn(TALK.soon[k.land!]);
      music(m, 'chase');
    }
    if (came === 1 && t > F.soon[1]) {
      came = 2;
      const [x, z] = F.pickup;
      gone.gun = new GunTruck(m, { id: 'loadgun', from: { x, z }, known: { x: at.x, z: at.z }, health: 200 });
      later(m, () => gone.gun?.remove());
      m.warn(TALK.pickup);
    }
    if (came === 2 && t > F.soon[1] + 25 && alive(w.men) < 2) {
      came = 3;
      squad(3, 5);
    }
  });
  music(m, 'tense');
  if (whole) {
    b.root.position.set(at.x, y0, at.z);
    b.root.rotation.set(0, at.yaw, 0);
    b.lamp.visible = true;
    b.prop.rotation.z = PI / 2;
    for (const l of [0.62, -0.62]) {
      const q = mesh(new THREE.BoxGeometry(0.34, 0.05, hypot(PLANK, BED)), mats().wood, 0, 0, 0),
        [x, z] = [truck.position.x + sin(T.yaw) * (TAIL - PLANK / 2) + cos(T.yaw) * l * 1.55, truck.position.z + cos(T.yaw) * (TAIL - PLANK / 2) - sin(T.yaw) * l * 1.55];
      put(m, q, x, z, T.yaw);
      q.rotation.set(-atan2(BED, PLANK), T.yaw, 0, 'YXZ');
      q.position.y = y0 + BED / 2;
    }
    light(m);
    m.chat([TALK.fold]);
    const done = [false, false],
      root = (i: number) => {
        const l = i ? -1 : 1,
          q = side(0.5, l * 1.15);
        return new THREE.Vector3(q.x, y0 + 1.1, q.z);
      };
    for (let n = 2; n; n--) {
      let got = -1;
      m.goal(...GOAL.pin(n), { way: false });
      done.forEach((d, i) => {
        if (d) return;
        m.mark('pin' + i, root(i), 'objective', LABEL.wing);
        g.interact.add({ id: 'pin' + i, pos: root(i), r: 2.3, label: LABEL.pin, priority: 6, enabled: () => P.state === 'foot', run: () => void (got = i) });
        m.after(() => g.interact.remove('pin' + i), true);
      });
      await m.until(() => got >= 0);
      done[got] = true;
      for (const i of [0, 1]) {
        g.interact.remove('pin' + i);
        g.ui.unmark('pin' + i);
      }
      void P.play('pickup');
      g.audio.play('metal_hit', { pos: root(got), vol: 0.6 });
      const i = got;
      let u = 0;
      g.audio.play('plane_touch', { pos: root(i), vol: 0.35 });
      await m.until((dt) => {
        fold(b, i, (u = min(1, u + dt / 1.8)));
        return u >= 1;
      });
      m.did();
    }
    const nose = side(3.5, 0.3),
      hook = new THREE.Vector3(nose.x, y0 + 0.8, nose.z);
    await m.use(...GOAL.hook, hook, LABEL.hook, 2.4, hook, { name: LABEL.nose });
    await pull(m, b, truck, at, y0);
    loaded(m, b, truck);
  } else {
    wreck(b, at, y0);
    light(m);
    let puff = 0;
    const hot = side(-1.6, 0);
    m.each((dt) => {
      if ((puff -= dt) > 0) return;
      puff = 0.16;
      g.vehicles.fx.puff('smoke', hot.x, y0 + 0.9, hot.z, 0.5 + random() * 0.5, 1.3 + random() * 0.6, random() * 0.4, 0.7, 0.55);
    });
    const eye = new THREE.Vector3(side(2.9, 0).x, y0 + 0.5, side(2.9, 0).z);
    await m.use(...GOAL.camera, eye, LABEL.cut, 2.6, eye, { name: LABEL.camera });
    let u = 0;
    P.crouching = true;
    await m.until((dt) => {
      if (flat(P.position, eye) < 3.4) u += dt;
      g.ui.meter(LABEL.camera, u, 4.5);
      if (u % 1.1 < dt) g.audio.play('metal_hit', { pos: eye, vol: 0.5, rate: 1.3 });
      return u >= 4.5;
    });
    g.ui.meter(null);
    P.crouching = false;
    const ball = eyeball();
    g.engine.adopt(ball);
    P.carry(ball);
    m.chat([TALK.eye]);
    const door = new THREE.Vector3(truck.position.x + cos(T.yaw) * 1.8 + sin(T.yaw) * 2.2, y0 + 1, truck.position.z - sin(T.yaw) * 1.8 + cos(T.yaw) * 2.2);
    await m.use(...GOAL.bring, door, LABEL.put, 2.6, door, { name: LABEL.truck });
    P.carry(null);
    ball.removeFromParent();
  }
  m.after(() => g.ui.meter(null));
  m.chat([TALK.on]);
  truck.locked = false;
  const crew = ['omid', 'farhad', 'sohrab'].map((id) => mate(m, id)),
    arman = mate(m, 'arman');
  /* the seat beside her is Arman's; the three take the van */ for (const q of crew) q.order('stay');
  w.team.sign('come', undefined, [arman]);
  await m.ride(...GOAL.seat, truck, LABEL.truck, { way: false });
  k.health = undefined;
  m.data.ready = true;
}
/** The winch: along the ground, up the planks, and level again on the bed. The wheels follow what is under them. */
async function pull(m: Run, b: Body, truck: Vehicle, at: At, y0: number) {
  const g = m.g,
    T = before(at),
    L = -(2.86 + PLANK + 1.4 - TAIL),
    wire = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5).rotateX(PI / 2).translate(0, 0, 0.5), mats().steel, 0, 0, 0),
    from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    high = (z: number) => max(0, min(BED, ((z - (TAIL - PLANK)) / PLANK) * BED)),
    drum = g.audio.loop('winch', { pos: truck.position, vol: 0.8, ref: 8 });
  put(m, wire, at.x, at.z);
  m.after(() => drum.stop(0.2), true);
  m.goal(...GOAL.winch, { way: false });
  m.chat([TALK.winch]);
  let u = 0;
  await m.until((dt) => {
    u = min(1, u + dt / SECS);
    g.ui.meter(LABEL.winch, u, 1);
    const z = L + (REST - L) * u,
      a = high(z + NOSE),
      c = high(z + MAIN),
      p = atan2(a - c, NOSE - MAIN);
    b.root.position.set(T.x + sin(T.yaw) * z, y0 + c - MAIN * sin(p) + 0.02, T.z + cos(T.yaw) * z);
    b.root.rotation.set(-p, T.yaw, 0, 'YXZ');
    from.set(T.x + sin(T.yaw) * (z + 2.8), b.root.position.y + 0.7 + sin(p) * 2.8, T.z + cos(T.yaw) * (z + 2.8));
    to.set(T.x + sin(T.yaw) * 1.85, y0 + 1.75, T.z + cos(T.yaw) * 1.85);
    wire.position.copy(from);
    wire.lookAt(to);
    wire.scale.z = max(0.05, from.distanceTo(to));
    return u >= 1;
  });
  g.ui.meter(null);
  wire.removeFromParent();
  drum.stop(0.2);
  g.audio.play('load_down', { pos: truck.position });
  m.did();
}
export const ready = (m: Run) => !!m.data.ready && !!W(m);
