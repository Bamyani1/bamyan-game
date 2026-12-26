import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { mood } from '../../../../actors/moods';
import { combat } from '../../../../combat';
import { G, SOLID } from '../../../../core/physics';
import type { CameraShot } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { B } from '../../words';
import { better, behind, Daze, dismiss, facing, fell, FIRE, go, loots, lose, Low, type Lost, ready, rises, TAIL, type Cast } from './door_cast';
import { from, type Spot } from './door_place';
import { fire, store } from './door_after';
import { GOAL, TAKE } from './door_words';
import { arm } from './gun';
import { AWAY, DOWN } from './place';
import { at, begin, chat, goal, near, night, say, soon, truck } from './night';
/** So near he has to be before it opens; so near the blow falls at once; and so long he may stand and look. */
const OPENS = 12,
  CLOSE = 1.1,
  LOOKS = 12;
/** He came in time for the two in the lane, and too late for the others. */
const taken: Step = {
  id: 'taken',
  back: async (m) => {
    at(m, { ...DOWN, yaw: 3.6 });
    await begin(m);
    truck(m);
    arm(m);
    await m.guard(ready(m).there);
  },
  enter: async (m) => {
    const c = ready(m);
    night(m).mend.end();
    m.g.audio.music(null);
    night(m).eyes.list = [];
    goal(m, GOAL.door);
    m.mark('goal', () => V(c.house.at.x, c.house.y + 1.2, c.house.at.z));
    /* what the two guards were saying ends with them */ m.g.ui.hush();
    clears(m);
    await sees(m, c);
    await opens(m, c);
    await struck(m, c);
    await leave(m, c);
  },
};
export const door: Step[] = [taken, store, fire];
interface Fallen {
  n: Person;
  id: string;
  remove?(): void;
}
/** The guards who lie in the lane. */
const lying = (m: Run) => ((m.data.lane?.men ?? []) as Fallen[]).filter((k) => !k.n.gone);
const takeAway = (m: Run, k: Fallen) => {
  k.remove?.();
  dismiss(m, k.n);
  m.g.ui.unmark(k.id);
};
const hips = (k: Fallen) => k.n.rig?.bone('Pelvis', V()) ?? k.n.position.clone();
/** They are gone as soon as he doesn't see them: whoever comes out of the door must not walk past them as if they were stones. */
function clears(m: Run) {
  const view = new THREE.Frustum(),
    M = new THREE.Matrix4(),
    ball = new THREE.Sphere(V(), 1.5),
    out = new Map<Fallen, number>(),
    eye = m.g.camera;
  m.each((dt) => {
    view.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    for (const k of lying(m)) {
      ball.center.copy(hips(k));
      const w = ball.center
          .clone()
          .setY(ball.center.y + 0.5)
          .sub(eye.position),
        l = w.length(),
        hidden = !view.intersectsSphere(ball) || (l > 4 && !!m.g.physics.raycast(eye.position, w.divideScalar(l), l - 1.6, SOLID)),
        t = hidden ? (out.get(k) ?? 0) + dt : 0;
      out.set(k, t);
      if (t > 0.25) takeAway(m, k);
    }
  }, true);
}
/** He stands before the house with the door in sight. */
async function sees(m: Run, c: Cast) {
  await m.guard(c.there);
  const d = c.house.at,
    P = m.g.player,
    leaf = V(from(d, 0.45, 0).x, c.house.y + 1.3, from(d, 0.45, 0).z),
    way = V();
  let t = 0,
    seen = 0;
  await m.until((dt) => {
    const p = P.position,
      out = (p.x - d.x) * Math.sin(d.yaw) + (p.z - d.z) * Math.cos(d.yaw),
      l = way
        .copy(leaf)
        .sub(p)
        .setY(leaf.y - p.y - 1.5)
        .length(),
      a = Math.atan2(way.x, way.z) - P.camera.yaw;
    t += dt;
    if (t < 1.2 || out < 1.4 || !near(m, d, OPENS)) return false;
    /* before his eyes, not behind their truck */ const free = !m.g.physics.raycast(V(p.x, p.y + 1.5, p.z), way.divideScalar(l), l, SOLID | G.VEHICLE);
    seen = free && (Math.cos(a) > 0.8 || l < 3) ? seen + dt : 0;
    return seen > 0.25;
  });
  m.g.ui.unmark('goal');
  m.goal(null);
}
/** The first of them; `man` is one of his own who lies before the door, and he bends down to him. */
async function comesOut(m: Run, a: Person, d: Spot, man?: THREE.Vector3) {
  const p = m.g.player.position,
    l = man && flat(man, d);
  if (!man || !l || flat(man, p) < 2.3) return go(m, a, [from(d, 0.8, 0.1), from(d, 1.75, 0.95)], 1.5);
  await go(m, a, [from(d, 0.8, 0.1), { x: man.x + ((d.x - man.x) / l) * 0.75, z: man.z + ((d.z - man.z) / l) * 0.75 }], 2.2);
  a.faceTo(man);
  await m.wait(0.2);
  void a.play('pickup', { speed: 0.7 });
  await m.wait(1.9);
  a.faceTo(null);
}
/** The door opens, and he can still walk, look and aim. Over when somebody reaches him from behind. */
async function opens(m: Run, c: Cast) {
  const g = m.g,
    P = g.player,
    d = c.house.at,
    en = c.en!,
    qa = c.qa!,
    [a, b] = c.men,
    third = c.third!,
    t = third.n;
  let k = 0,
    time = 0,
    now = false,
    comes = false;
  g.audio.play('door_wood_open', { pos: V(d.x, c.house.y + 1, d.z), vol: 1 });
  m.each((dt) => {
    k = Math.min(1, k + dt / 1.1);
    c.house.leaf.rotation.y = -2.95 * k * k * (3 - 2 * k);
    c.glow = k;
    time += dt;
  });
  night(m).growl(V(d.x, c.house.y + 1, d.z));
  /* whoever shoots at the door is struck before he can shoot again */ m.after(
    combat(g).onNoise((_, _loud, by) => {
      if (by === combat(g).me) now = true;
    }),
    true,
  );
  for (const q of [en, qa, a, b]) q.look = P.position;
  /* one of theirs still lies there: the first one goes to him, the others look at him before they look at Jan */ const man = lying(m)
    .map(hips)
    .find((q) => flat(q, d) < 5.5);
  if (man) {
    for (const q of [en, qa, a, b]) q.look = man;
    soon(m, 4.4, () => [en, qa, a, b].forEach((q) => (q.look = q === en ? qa.position : P.position)));
  }
  soon(m, 0.7, () => void comesOut(m, a, d, man).catch(() => {}));
  soon(m, 1.3, () => void go(m, en, [from(d, 0.7, 0), from(d, 1.55, 0.3)], 1.2));
  soon(m, 1.5, () => chat(m, TAKE.hands));
  soon(m, 2.1, () => void go(m, b, [from(d, 0.7, 0), from(d, 1.35, -0.32)], 1.3));
  soon(m, 3.6, () => {
    void go(m, qa, [from(d, 0.3, 0)], 1)
      .then(() => m.until((dt) => (c.palm = Math.min(1, c.palm + dt * 2.5)) === 1))
      .catch(() => {});
  });
  soon(m, 4.6, () => (en.look = qa.position));
  soon(m, 5, () => chat(m, TAKE.spelled));
  /* nobody waits for the end of his sentence */ soon(m, 7.4, () => {
    if (comes) return;
    void go(m, a, [from(d, 2.3, 2), from(d, 2.9, 3)], 0.75);
    void go(m, en, [from(d, 2, 1.2), from(d, 2.6, 2.1)], 0.7);
    void go(m, b, [from(d, 1.7, 0.4), from(d, 2.2, 1.4)], 0.7);
  });
  const run = () => {
    comes = true;
    const p = behind(m, !now);
    t.position.set(p.x, g.world.floorAt(p.x, p.z), p.z);
    t.floor = null;
    t.through = 1e9;
    t.yaw = facing(p, P.position);
    t.brain = () => {
      t.tx = P.position.x;
      t.tz = P.position.z;
      t.ts = 5.2;
      if (flat(t.position, P.position) < 2.6) third.want = 1;
    };
  };
  await m.until(() => {
    const p = P.position,
      far = flat(p, d);
    if (!comes && (now || time > LOOKS || (time > 9 && far < 7) || (time > 1 && (flat(p, en.position) < CLOSE || flat(p, a.position) < CLOSE || far > 17))))
      run();
    return comes && flat(t.position, p) < 1.4;
  });
  /* he stops and strikes; his brain would raise the butt again */ t.brain = null;
  t.ts = 0;
  third.want = 0;
  await m.wait(0.07);
}
/** Down in the dust: what he sees of them is seen from there. */
async function struck(m: Run, c: Cast) {
  const g = m.g,
    P = g.player as unknown as Hero,
    d = c.house.at,
    en = c.en!,
    qa = c.qa!,
    [a, b] = c.men,
    third = c.third!,
    t = third.n,
    daze = new Daze(m);
  m.goal(null);
  g.ui.hush();
  night(m).busy = true;
  g.audio.play('hit_hard', { pos: P.position });
  g.audio.play('ears_ring', { vol: 0.8 });
  daze.blow();
  P.setControl(false);
  P.camera.shake(0.6, 0.4);
  t.brain = null;
  const p = better(m, c);
  if (p) {
    const x = t.position.x - P.position.x,
      z = t.position.z - P.position.z;
    P.teleport(p.x, p.z, facing(p, d));
    t.position.set(p.x + x, P.position.y, p.z + z);
  }
  void lose(m).then((o) => (m.data.lost = o));
  fell(m, t.position);
  P.damage(Math.max(0, P.health - 38));
  for (const k of lying(m)) takeAway(m, k);
  /* out of the picture, on his other side */ const f = facing(P.position, d);
  night(m).dog.place(P.position.x + Math.sin(f) * 0.3 + Math.cos(f) * 2.7, P.position.z + Math.cos(f) * 0.3 - Math.sin(f) * 2.7, f);
  /* a step back from who falls before his feet */ soon(m, 0.3, () => {
    const l = facing(P.position, t.position);
    void go(m, t, [{ x: P.position.x + Math.sin(l) * 1.9, z: P.position.z + Math.cos(l) * 1.9 }], 1.2).then(() => t.faceTo(P.position.clone()));
  });
  /* a boot on the rifle */ soon(m, 1.5, () => {
    const l = facing(P.position, d),
      q = (m.data.lost as Lost | null)?.o.position ?? { x: P.position.x + Math.sin(l + 1.1) * 1.3, z: P.position.z + Math.cos(l + 1.1) * 1.3 };
    void go(m, t, [q], 1.3).then(() => t.faceTo(P.position.clone()));
  });
  en.look = P.position;
  await m.wait(1.5);
  const side = (q: Person, s: number) => void go(m, q, [{ x: TAIL.x + Math.cos(c.house.at.yaw) * s, z: TAIL.z - Math.sin(c.house.at.yaw) * s }], 1.35);
  side(en, 0);
  side(a, 0.75);
  side(b, -0.75);
  c.palm = 0;
  void go(m, qa, [from(d, 0.8, 0.05), from(d, 1.7, 0.2)], 1.1).then(() => qa.faceTo(P.position.clone()));
  const low = await rises(m);
  m.data.low = low;
  low.at = qa.position;
  const see = (q: () => { x: number; y: number; z: number }, o: Parameters<Run['shot']>[2], who: Person | Hero): CameraShot => {
      const e = q();
      return m.shot(() => V(e.x, e.y, e.z), facing(who.position, P.position), o);
    },
    head = () => P.rig?.bone('Head', V()) ?? P.position,
    ground = (): CameraShot => {
      const y = facing(P.position, qa.position),
        r = P.position,
        s = Math.sin(y),
        k = Math.cos(y),
        spot = (e: number, d: number, h: number) => V(r.x + Math.sin(y + Math.PI + e) * d, r.y + h, r.z + Math.cos(y + Math.PI + e) * d),
        free = (a: THREE.Vector3, b: THREE.Vector3, more = 0) => {
          const w = b.clone().sub(a),
            l = w.length();
          return !m.g.physics.raycast(a, w.divideScalar(l), l + more, SOLID | G.VEHICLE | G.PROP);
        },
        eyes = V(qa.position.x, qa.position.y + 1.6, qa.position.z);
      /* behind him, or as far round as the truck and the walls leave room */ const e =
        [0.39, -0.39, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2].find((q) => {
          const c = spot(q, 1.84, 0.72);
          return flat(c, FIRE) > 1.6 && free(V(r.x, r.y + 0.6, r.z), c, 0.4) && free(c, eyes);
        }) ?? 0.39;
      return {
        from: spot(e, 1.84, 0.72).toArray(),
        to: spot(e, 1.73, 0.74).toArray(),
        look: [r.x + s * 2 + k * 0.25, r.y + 1.0, r.z + k * 2 - s * 0.25],
        fov: 50,
        dur: 6,
        ease: 'linear',
      };
    };
  await m.scene(
    [
      { secs: 1.5, cam: ground, do: () => (third.want = 1) },
      say(TAKE.not, { do: () => soon(m, 1, () => (third.want = 0)) }),
      say(TAKE.who, {
        cam: () => m.shot(() => head(), facing(P.position, qa.position), { az: 0.42, d: 1.15, h: 0.02, look: 0, fov: 36, to: 0.02, push: 0.08 }),
        do: () => {
          qa.name = B;
          mood(P, 'recognise', 1, 7);
        },
      }),
      say(TAKE.roof, {
        cam: () => see(() => qa.position, { az: 0.12, d: 1.7, h: 1.15, look: 1.52, fov: 34 }, qa),
        do: () => mood(qa, 'long_smile', 1, 8),
      }),
      { secs: 1.2 },
    ],
    { stand: 0 },
  );
  P.setControl(false);
  P.camera.yaw = facing(P.position, TAIL);
  P.camera.pitch = -0.02;
}
/** He can only turn his head while the truck takes the engineer away. */
async function leave(m: Run, c: Cast) {
  const g = m.g,
    v = truck(m),
    D = night(m).dog,
    low = m.data.low as Low,
    en = c.en!,
    qa = c.qa!,
    [a, b] = c.men,
    t = c.third!.n;
  low.at = null;
  low.sees = en;
  const bed = (q: Person, x: number, z: number) => {
    const o = V();
    q.brain = null;
    q.act = null;
    void q.play('sit_ground', { loop: true });
    q.aboard = (p) => {
      p.copy(v.position).add(o.set(x, 0.95, z).applyQuaternion(v.root.quaternion));
      return v.yaw + Math.PI;
    };
  };
  bed(en, 0, -1.2);
  bed(a, 0.42, -0.6);
  bed(b, -0.42, -0.6);
  en.look = g.player.position;
  for (const q of [qa, t]) {
    q.faceTo(null);
    q.look = null;
    q.act = null;
    q.floor = null;
  }
  /* the last one shuts the house */ g.audio.play('door_close', { pos: V(c.house.at.x, c.house.y + 1, c.house.at.z), vol: 0.6 });
  let shut = 0;
  m.each((dt) => {
    shut = Math.min(1, shut + dt / 1.2);
    c.house.leaf.rotation.y = -2.95 * (1 - shut * shut * (3 - 2 * shut));
    c.glow = 1 - shut;
  });
  let inside = 0;
  void qa.getIn(v, 1).then(() => inside++);
  void loots(m, t, c.third!.gun, (m.data.lost as Lost | null) ?? null).then(async (done) => {
    await t.getIn(v, 2, { run: true });
    done();
    inside++;
  });
  await m.wait(0.7);
  const said = m.say(...TAKE.key);
  let time = 0;
  await m.until((dt) => (time += dt) > 7 || (inside > 1 && time > 4));
  await said;
  for (const [q, s] of [
    [qa, 1],
    [t, 2],
  ] as const)
    if (!q.ride) void q.getIn(v, s, { now: true });
  v.setAi({ mode: 'path', points: AWAY, speed: 9 });
  g.audio.play('van_close', { pos: v.position });
  D.freeze(false);
  const shots = (p: THREE_V) => {
    const w = p.clone().setY(p.y + 1.6);
    for (let i = 0; i < 4; i++) soon(m, i * 0.11, () => g.audio.play('gun_auto', { pos: w }));
    chat(m, TAKE.wolf);
  };
  void D.chase(v, { shots, to: { x: -64.5, z: -158.5 }, most: 3 });
  /* he can crawl while it drives off */ g.player.setControl(true);
  time = 0;
  await m.until((dt) => (time += dt) > 5);
  low.sees = null;
  /* it drives on out of the town by itself */ m.each(() => {
    if (flat(v.position, g.player.position) < 90 || m.cars.get('taken') !== v) return;
    dismiss(m, en, qa, a, b, t);
    m.cars.delete('taken');
    v.remove();
  }, true);
  soon(m, 14, () => {
    /* he is hurt and stays away for the rest of the night */ D.remove();
    dismiss(m, en, qa, a, b, t);
    if (m.cars.get('taken') !== v) return;
    m.cars.delete('taken');
    v.remove();
  });
  night(m).busy = false;
}
type THREE_V = ReturnType<typeof V>;
