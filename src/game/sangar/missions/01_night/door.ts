import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { G, SOLID } from '../../../../core/physics';
import type { CameraShot } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { B } from '../../words';
import { better, behind, Daze, dismiss, facing, fell, FIRE, go, HE, lose, Low, mark, off, ready, rises, TAIL, type Cast } from './door_cast';
import { from, type Spot } from './door_place';
import { fire, store } from './door_after';
import { marble } from './door_things';
import { HELD, loose, sides } from './door_loose';
import { GOAL, TAKES } from './door_words';
import { cries, told } from './act';
import { line } from './script';
import { cut, face } from './shots';
import { arm } from './gun';
import { AWAY, DOWN } from './place';
import { at, begin, goal, near, night, note, say, SLUNG, soon, truck } from './night';
/** So near he has to be before it opens; so near the blow falls at once; and so long he may stand and look. */
const OPENS = 12,
  CLOSE = 1.1,
  LOOKS = 15;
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
    /* nobody offers him their truck while they lead Enayat out */ (truck(m) as unknown as { quiet: boolean }).quiet = true;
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
    heard = false,
    comes = false;
  g.audio.play('door_wood_open', { pos: V(d.x, c.house.y + 1, d.z), vol: 1 });
  m.each((dt) => {
    k = Math.min(1, k + dt / 1.1);
    c.house.leaf.rotation.y = -2.95 * k * k * (3 - 2 * k);
    c.glow = k;
    time += dt;
  });
  /* Gorgak goes to Jan's side that is away from the men, so that he hides none of them */ const y = facing(P.position, d),
    beside = [1, -1].map((e) => ({ x: P.position.x + Math.cos(y) * e * 1.3, z: P.position.z - Math.sin(y) * e * 1.3 })),
    mid = from(d, 2.3, 1.6),
    [bx] = beside.sort((p, q) => flat(q, mid) - flat(p, mid));
  void night(m).dog.stay(bx.x, bx.z, y, 'stand');
  soon(m, 1.6, () => night(m).growl(V(d.x, c.house.y + 1, d.z)));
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
  /* he sees who they have between them, and screams; the blow falls as soon as he has been told to run */ soon(m, 2.4, () => {
    void told(m, '8.1')
      .then(() => {
        en.look = P.position;
        return told(m, '8.2');
      })
      .then(() => (heard = true))
      .catch(() => {});
  });
  soon(m, 2.1, () => void go(m, b, [from(d, 0.7, 0), from(d, 1.35, -0.32)], 1.3));
  soon(m, 3.6, () => {
    void go(m, qa, [from(d, 0.3, 0)], 1)
      .then(() => m.until((dt) => (c.palm = Math.min(1, c.palm + dt * 2.5)) === 1))
      .catch(() => {});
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
    if (!comes && (now || heard || time > LOOKS || (time > 1 && (flat(p, en.position) < CLOSE || flat(p, a.position) < CLOSE || far > 17)))) run();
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
  if (p) P.teleport(p.x, p.z, facing(p, d));
  /* it is dark: he stands where he can step to Jan's left side and never comes between him and the door */ const behind = mark(P.position, -0.95, 1.05);
  t.position.set(behind.x, P.position.y, behind.z);
  t.yaw = facing(behind, P.position);
  const left = mark(P.position, 0.3, 1.5);
  const rounds: number = m.data.rifle?.left ?? 0;
  void lose(m, facing(P.position, left)).then((o) => (m.data.lost = o));
  fell(m, behind);
  P.damage(Math.max(0, P.health - 38));
  for (const k of lying(m)) takeAway(m, k);
  /* out of the picture, on his other side */ const f = facing(P.position, d);
  night(m).dog.place(P.position.x - Math.sin(f) * 1.2 + Math.cos(f) * 2.9, P.position.z - Math.cos(f) * 1.2 - Math.sin(f) * 2.9, f);
  /* a boot beside the rifle, at the edge of what Jan sees */ soon(m, 0.9, () => {
    void go(m, t, [mark(P.position, -0.2, 1.5), mark(P.position, 0.55, 1.35)], 1.3).then(() => t.faceTo(P.position.clone()));
  });
  /* what he has not shot they take: later there is no bullet left */ for (let i = 0; i < rounds; i++)
    soon(m, 2.3 + i * 0.55, () => g.audio.play(i % 2 ? 'bolt_fwd' : 'bolt_back', { pos: t.position }));
  if (rounds) soon(m, 2.3, () => note(m, TAKES));
  en.look = P.position;
  await m.wait(1.5);
  /* they hold him aside, so that the other one can come out */ const [toLeft, toRight] = sides(HELD, facing(HELD, P.position));
  for (const [q, w] of [
    [en, HELD],
    [a, toRight],
    [b, toLeft],
  ] as const)
    void go(m, q, [w], 1.35).then(() => q.faceTo(P.position.clone()));
  c.palm = 0;
  void go(m, qa, [from(d, 0.8, 0.05), HE], 1.1).then(() => qa.faceTo(P.position.clone()));
  const low = await rises(m);
  m.data.low = low;
  low.at = qa.position;
  const crowd = [en, qa, a, b, t],
    /* nothing solid and none of them between two points; `who` is the one it is about */ free = (
      p: THREE.Vector3,
      q: THREE.Vector3,
      more = 0,
      who?: Person,
    ) => {
      const w = q.clone().sub(p),
        l = w.length();
      return crowd.every((n) => n === who || off(n.position, p, q) > 0.5) && !g.physics.raycast(p, w.divideScalar(l), l + more, SOLID | G.VEHICLE | G.PROP);
    },
    /** From the first of these sides, seen from who looks at whom, from which nobody stands in the picture. */ clear = (
      at: THREE.Vector3,
      yaw: number,
      sides: number[],
      far: number,
      up: number,
      who?: Person,
    ) => sides.find((e) => free(at, V(at.x + Math.sin(yaw + e) * far, at.y + up, at.z + Math.cos(yaw + e) * far), 0.3, who)) ?? sides[0],
    head = () => P.rig?.bone('Head', V()) ?? P.position.clone(),
    ground = (): CameraShot => {
      const y = facing(P.position, qa.position),
        r = P.position,
        s = Math.sin(y),
        k = Math.cos(y),
        spot = (e: number, d: number, h: number) => V(r.x + Math.sin(y + Math.PI + e) * d, r.y + h, r.z + Math.cos(y + Math.PI + e) * d),
        eyes = V(qa.position.x, qa.position.y + 1.6, qa.position.z);
      /* behind him, or as far round as the truck, the walls and the men leave room */ const e =
        [0.39, -0.39, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2].find((q) => {
          const c = spot(q, 1.84, 0.72);
          return flat(c, FIRE) > 1.6 && free(V(r.x, r.y + 0.6, r.z), c, 0.4) && free(c, eyes, 0, qa);
        }) ?? 0.39;
      return {
        from: spot(e, 1.84, 0.72).toArray(),
        to: spot(e, 1.73, 0.74).toArray(),
        look: [r.x + s * 2 + k * 0.25, r.y + 1.0, r.z + k * 2 - s * 0.25],
        fov: 50,
        dur: 6,
        ease: 'linear',
      };
    },
    his = (): CameraShot => {
      const h = head(),
        yaw = facing(P.position, qa.position);
      return m.shot(() => h, yaw, {
        az: clear(h, yaw, [0.42, -0.42, 0.75, -0.75, 0.1, 1.1, -1.1], 1.15, 0.02),
        d: 1.15,
        h: 0.02,
        look: 0,
        fov: 36,
        to: 0.02,
        push: 0.08,
      });
    },
    roof = (): CameraShot => {
      const p = qa.position,
        yaw = facing(p, P.position),
        az = clear(V(p.x, p.y + 1.4, p.z), yaw, [0.12, -0.25, 0.45, -0.6, 0.8, -0.95], 1.7, -0.25, qa);
      return m.shot(() => p, yaw, { az, d: 1.7, h: 1.15, look: 1.52, fov: 34 });
    };
  /* a marble falls out of Qader's hand and rolls to Jan, who closes his fingers over it */ const lies = V(),
    /** So far beyond the marble, seen from Jan, to its left, over the ground. */ by = (f: number, l: number, h: number) => {
      const y = facing(P.position, qa.position),
        q = V(P.position.x + Math.sin(y) * (0.86 + f) + Math.cos(y) * (l - 0.08), 0, P.position.z + Math.cos(y) * (0.86 + f) - Math.sin(y) * (l - 0.08));
      return q.setY(g.world.floorAt(P.position.x, P.position.z) + h);
    },
    /* from the boots of the other, close over the ground: it rolls in, stops, and his hand closes over it */ dust = (): CameraShot => {
      const s = [0.3, -0.3, 0.55, -0.55].find((q) => free(by(0.75, q, 0.3), by(0, 0, 0.12), 0)) ?? 0.3;
      return { from: by(0.8, s, 0.32).toArray(), to: by(0.62, s * 0.8, 0.24).toArray(), look: by(-0.05, 0, 0.07).toArray(), fov: 36, dur: 3.6, ease: 'linear' };
    },
    drops = () => {
      lies.copy(by(0, 0, 0));
      lies.y = g.world.floorAt(lies.x, lies.z);
      const h = qa.rig?.bone('R_Hand', V()) ?? V(qa.position.x, qa.position.y + 0.9, qa.position.z),
        w = V(P.position.x - h.x, 0, P.position.z - h.z).normalize();
      m.data.marble = marble(m, h.addScaledVector(w, 0.12), lies);
    },
    takes = async () => {
      const o = m.data.marble as THREE.Object3D;
      await low.reach(lies, () => {}, o);
      o.visible = false;
    };
  await m.scene(
    [
      { secs: 1.5, cam: ground, do: () => (third.want = 1) },
      say(line('8.3'), { do: () => soon(m, 0.7, () => (third.want = 0)) }),
      say(line('8.4'), { cam: his, do: () => (qa.name = B) }),
      say(line('8.5'), { cam: roof }),
      say(line('8.6'), { cam: his, do: () => cut(m, 3, () => face(m, en, { d: 1.7, crowd: [a, b, qa, t], fov: 38 })) }),
      say(line('8.7'), { cam: roof }),
      {
        secs: 3.5,
        cam: dust,
        do: () => {
          drops();
          soon(m, 2, () => void takes().catch(() => {}));
        },
      },
      { secs: 1.6, cam: his },
      ...loose(m, c, low),
    ],
    { stand: 0 },
  );
  P.setControl(false);
  /* at the cut Gorgak comes to his other side: neither before the view nor before the truck */ const y = facing(P.position, TAIL),
    r = P.position;
  night(m).dog.place(r.x + Math.sin(y) * 0.9 - Math.cos(y) * 1.6, r.z + Math.cos(y) * 0.9 + Math.sin(y) * 1.6, y);
  P.camera.yaw = y;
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
      if (q.rig) q.rig.kneel = q.rig.bend = 0;
      void q.play('sit_ground', { loop: true });
      q.aboard = (p) => {
        p.copy(v.position).add(o.set(x, 0.95, z).applyQuaternion(v.root.quaternion));
        return v.yaw + Math.PI;
      };
    },
    P = g.player;
  /* they pull him up and drag him to the truck; he looks back as long as he can */ m.data.up();
  en.look = P.position;
  cries(m, '8.9');
  let on = 0,
    inside = 0;
  const [toLeft, toRight] = sides(TAIL, facing(en.position, TAIL), 0.55),
    drag = (q: Person, w: { x: number; z: number }, x: number, z: number) => {
      q.faceTo(null);
      void go(m, q, [w], 1.9).then(() => {
        bed(q, x, z);
        on++;
      });
    };
  drag(a, toRight, 0.42, -0.6);
  drag(b, toLeft, -0.42, -0.6);
  soon(m, 0.35, () => drag(en, TAIL, 0, -1.2));
  for (const q of [qa, t]) {
    q.faceTo(null);
    q.look = null;
    q.act = q === qa ? (c.lamp?.hang ?? null) : null;
    q.floor = null;
  }
  t.held = { o: c.third!.gun, k: 'Spine2', off: SLUNG };
  /* short, short, long: he has given this sign before tonight */ c.lamp?.sign();
  /* the last one shuts the house */ g.audio.play('door_close', { pos: V(c.house.at.x, c.house.y + 1, c.house.at.z), vol: 0.6 });
  let shut = 0;
  m.each((dt) => {
    shut = Math.min(1, shut + dt / 1.2);
    c.house.leaf.rotation.y = -2.95 * (1 - shut * shut * (3 - 2 * shut));
    c.glow = 1 - shut;
  });
  void qa.getIn(v, 1).then(() => inside++);
  void t.getIn(v, 2, { run: true }).then(() => inside++);
  let time = 0;
  await m.until((dt) => (time += dt) > 11 || (inside > 1 && on > 2));
  if (on < 3) [[a, 0.42, -0.6] as const, [b, -0.42, -0.6] as const, [en, 0, -1.2] as const].forEach(([q, x, z]) => !q.aboard && bed(q, x, z));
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
  };
  /* he is off after it before anybody can hold him */ soon(m, 0.5, () => cries(m, '8.10'));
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
