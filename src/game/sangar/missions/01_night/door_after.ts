import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { reach } from '../../../../actors/grasp';
import { mood } from '../../../../actors/moods';
import { num, type Pair } from '../../../../core/read';
import type { CameraShot, V3 } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { G, SOLID } from '../../../../core/physics';
import { COUNT } from '../../words';
import { facing, go, latif, lose, Low, ready, type Cast, type Lost, type P2 } from './door_cast';
import { FAR, from, holds, STORE, Title } from './door_place';
import { GOAL, LABEL, LATER, NEAR, STAND, type Goal } from './door_words';
import { Both } from './door_talk';
import { DOWN } from './place';
import { PURPOSE } from './words';
import { says, talk as speaks } from './act';
import { wears } from './gun';
import { still, strays } from '../../pieces/strays';
import { past } from '../02_latif/busy';
import { solid } from '../02_latif/stand';
import { line, type No } from './script';
import { cut, during, face } from './shots';
import { about, at, begin, goal, near, night, on, say, show, soon, there } from './night';
/** Where Latif stops when he has come out, and Arman before him. */
const HIS = from(STORE, 1.7, -0.5),
  OPPOSITE = from(STORE, 2.05, 0.6),
  /** seconds on hands and knees before he can stand up */ KNEES = 7;
/** Takes it, from the ground or on his feet. False: he did something else first. */
async function takes(m: Run, how: 'take' | 'lift', at: V3, touch: () => void, thing?: THREE.Object3D) {
  const low = m.data.low as Low | null;
  if (!low) return m.guard(reach(m.g.player as unknown as Hero, { how, at, thing, touch }));
  await low.reach(V(at.x, at.y, at.z), touch, thing);
  return true;
}
const mate = (m: Run) => m.people.get('mate') as unknown as Person | undefined;
/** For who begins again after the blow: the rifle lies in the dust, as it fell. */
const dropped = (m: Run) => void lose(m, 2.2, on(m, { x: DOWN.x + 0.9, z: DOWN.z - 0.9 }, 0.4)).then((o) => (m.data.lost = o));
type Nine = Extract<No, `9.${string}`>;
/** Slow and on the ground, he finds what lies before him, and the one behind the door. */
export const store: Step = {
  id: 'store',
  back: async (m) => {
    at(m, { ...DOWN, yaw: facing(DOWN, { x: -43.3, z: -158.9 }) });
    (await begin(m)).dog.remove();
    ready(m, true);
    m.data.low = new Low(m);
    dropped(m);
  },
  enter: async (m) => {
    about(m, PURPOSE.mate);
    const c = ready(m, true),
      g = m.g,
      P = g.player as unknown as Hero,
      s = c.store,
      d = s.at,
      lens = c.lens.position.clone(),
      leaf = V(from(d, 0.25, 0).x, s.y + 1.1, from(d, 0.25, 0).z),
      lockAt = V(from(d, 0.2, 0.38).x, s.y + 1.11, from(d, 0.2, 0.38).z),
      l = latif(m, { ...from(d, -0.9, 0), yaw: d.yaw }, s.y),
      done = { things: false, open: false },
      busy = { on: false };
    g.audio.music(null);
    l.floor = s.y;
    l.through = 1e9;
    /* on his feet again as soon as he can and wants to */ let t = 0;
    m.each((dt) => {
      if ((t += dt) < KNEES || !m.data.low) return;
      const I = g.input;
      if (I.pressed('KeyC') || I.pressed('Space') || I.down('ShiftLeft') || done.open) stands(m);
    }, true);
    m.teach('stand', STAND, { when: () => t > KNEES && !!m.data.low, done: () => !m.data.low });
    knocks(m, c, () => !done.open && !m.data.calls);
    m.stay({ x: -44, z: -165, y: P.position.y, yaw: 0 }, 30, NEAR, { secs: 1e9 });
    const next = () => {
      const k = (['things', 'open'] as const).find((q) => !done[q]);
      if (!k) return;
      const [what, how]: Goal = GOAL[k];
      m.goal(what, how, { way: false });
      const p = { things: lens, open: leaf }[k];
      m.mark('goal', p, 'objective', undefined, k === 'open' ? false : 'small');
      if (k !== 'open') show(m, p);
    };
    night(m).glints = [{ p: lens.clone().add(V(0, 0.05, 0)), on: () => !done.things && !busy.on }];
    const use = (k: keyof typeof done, p: V3, r: number, label: Pair, run: () => Promise<void>) => {
      const id = 'door-' + k;
      g.interact.add({
        id,
        pos: p as never,
        r,
        label,
        priority: k === 'open' ? 5 : 6,
        enabled: () => !busy.on && !done[k] && P.state === 'foot' && (k === 'open' || !m.data.low || flat(P.position, p) < 1.25),
        run: () => {
          busy.on = true;
          void run()
            .then(() => {
              if (!done[k]) return;
              g.interact.remove(id);
              g.ui.unmark('goal');
              m.did();
              next();
            })
            .catch(() => {})
            .finally(() => (busy.on = false));
        },
      });
      m.after(() => g.interact.remove(id), true);
    };
    use('things', lens, 1.9, LABEL.things, async () => {
      const touch = () => {
        g.audio.play('sherd', { pos: lens, vol: 0.35 });
        g.audio.play('metal_hit', { pos: lens, vol: 0.25 });
        c.key.visible = false;
      };
      if (!(await takes(m, 'take', lens, touch, c.lens))) return;
      c.lens.visible = false;
      done.things = true;
    });
    /* it is quiet now, and somebody calls */ soon(m, 1.6, () => !done.open && says(m, '9.1'));
    use('open', leaf, 1.9, LABEL.open, async () => {
      const lock = () => g.audio.play('door_wood_lock', { pos: leaf, vol: done.things ? 1 : 0.5 });
      if (!done.things) {
        const touch = () => {
          lock();
          shake(c, 1);
        };
        if (!m.data.low) return void (await m.guard(reach(P, { how: 'turn', side: 'left', at: lockAt, touch })));
        touch();
        return m.wait(0.7);
      }
      /* he pulls himself up by the door */ if (m.data.low) {
        await m.wait(stands(m));
      }
      await hesitates(m, c, leaf);
      let k = -1;
      const touch = () => {
        lock();
        k = 0;
      };
      if (!(await m.guard(reach(P, { how: 'turn', side: 'left', at: lockAt, touch }))) && k < 0) return;
      await m.wait(0.3);
      g.audio.play('door_wood_open', { pos: leaf });
      done.open = true;
      s.in.emissiveIntensity = 0.55;
      void out(m, l, c)
        .then(() => (m.data.out = true))
        .catch(() => {});
      await m.until((dt) => {
        k = Math.min(1, k + dt / 0.35);
        s.leaf.rotation.y = -2.1 * k * k;
        return k === 1;
      });
      await m.until(() => m.data.out);
    });
    next();
    /* also until the last one has cleared its own mark */ await m.until(() => done.things && done.open && !busy.on);
    stands(m);
  },
};
/** The key is in his hand, and he can't turn it yet: he has to tell him. */
async function hesitates(m: Run, c: Cast, leaf: V3) {
  /* once: a step away from the lock doesn't bring all of it back */ if (m.data.answered) return;
  const g = m.g,
    P = g.player as unknown as Hero,
    d = c.store.at,
    key = c.key,
    p = from(d, 0.95, 0.12),
    a = V();
  let t = 0;
  m.each((dt) => void (t += dt), true);
  g.ui.hush();
  P.lies(on(m, p), facing(p, leaf));
  key.visible = true;
  P.root.add(key);
  P.pose = (r: Rig) => {
    const k = Math.min(1, t / 0.7),
      q = r.palms[1];
    r.local('Spine2', a);
    q.w = k * k * (3 - 2 * k);
    q.dir = 1;
    q.p.set(-0.1, a.y - 0.14, a.z + 0.3);
    q.f.set(0.35, 0.2, 0.9).normalize();
    q.n.set(0.35, 0.8, -0.45).normalize();
    q.grip = 0.4;
    r.lookYaw = 0;
    /* down to the key, and up to the door when he answers */ r.lookPitch = m.data.answered ? -0.05 : -0.6 * q.w;
    r.palm(1, a);
    key.position.copy(a).add(a.set(0.02, 0.022, 0.03));
  };
  const side = [1.15, -1.15, 0.8, -0.8, 1.5, -1.5].find(
    (e) => !g.physics.raycast(V(p.x, c.store.y + 1.4, p.z), V(Math.sin(P.yaw + e), 0, Math.cos(P.yaw + e)), 1.5, SOLID | G.VEHICLE | G.PROP),
  );
  try {
    await m.scene(
      [
        { secs: 1, cam: () => m.shot(() => P.position, P.yaw, { az: side ?? 1.15, d: 1.6, h: 1.5, look: 1.43, fov: 40, push: 0.15, dur: 9 }) },
        say(line('9.2'), { do: () => (m.data.calls = true) }),
        say(line('9.3'), {
          do: () => {
            m.data.answered = true;
            /* what he can't say stands in his face */ cut(m, 0.59, () => face(m, P, { d: 1.1 }));
            during(m, 0.59, () => mood(P, 'ashamed', 1, 6));
          },
        }),
        /* he can't say it through a door */ { quiet: 1.8, do: () => mood(P, 'ashamed', 1) },
      ],
      { stand: 0 },
    );
  } finally {
    m.data.calls = m.data.answered = true;
    P.pose = null;
    if (P.rig) P.rig.palms[1].w = 0;
    mood(P, 'calm', 0);
    key.visible = false;
    key.removeFromParent();
  }
}
const stands = (m: Run) => {
  const low = m.data.low as Low | undefined;
  m.data.low = null;
  return low?.end() ?? 0;
};
/** how far the leaf still shakes, for each door */ const shakes = new WeakMap<Cast, { k: number }>();
const shake = (c: Cast, k: number) => {
  const s = shakes.get(c);
  if (s) s.k = k;
};
/** Fists against the door from inside, until somebody answers. */
function knocks(m: Run, c: Cast, on: () => boolean) {
  const s = { k: 0 },
    d = c.store.at,
    face = V(d.x, c.store.y + 1.2, d.z);
  shakes.set(c, s);
  let t = 0.5,
    n = 0;
  m.each((dt) => {
    if (c.store.leaf.rotation.y < -0.1) return;
    if (on() && (t -= dt) < 0) {
      t = ++n % 4 ? 0.36 : 1.7 + Math.random();
      s.k = 1;
      m.g.audio.play('door_wood_blows', { pos: face, vol: 1 });
    }
    s.k *= Math.exp(-9 * dt);
    c.store.leaf.rotation.y = -Math.abs(Math.sin(s.k * 14)) * 0.022 * s.k;
  });
}
/** He comes out, looks at him, and then up the lane, where nobody is any more. */
async function out(m: Run, l: Person, c: Cast) {
  const d = c.store.at,
    P = m.g.player,
    cam = P.camera;
  let t = 0;
  m.each((dt) => {
    if ((t += dt) > 1.6) return;
    const a = facing(P.position, l.position) - cam.yaw;
    cam.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-3 * dt));
  }, true);
  l.look = P.position;
  mood(l, 'afraid', 0.8, 5);
  await go(m, l, [from(d, 0.32, -0.3)], 1.6);
  l.faceTo(P.position.clone());
  await m.wait(0.5);
  l.faceTo(null);
  l.look = null;
  await go(m, l, [from(d, 0.9, -0.4), HIS], 2.2);
  l.faceTo(on(m, FAR));
  await m.wait(1.3);
  l.faceTo(P.position.clone());
}
/** The two before the storeroom, and then the name of the story over the valley. */
export const fire: Step = {
  id: 'fire',
  back: async (m) => {
    at(m, { ...OPPOSITE, yaw: facing(OPPOSITE, HIS) });
    (await begin(m)).dog.remove();
    const c = ready(m, true);
    c.lens.visible = c.key.visible = false;
    c.store.leaf.rotation.y = -2.1;
    latif(m, { ...HIS, yaw: facing(HIS, OPPOSITE) });
    dropped(m);
  },
  enter: async (m) => {
    about(m, null);
    const g = m.g,
      P = g.player as unknown as Hero,
      l = mate(m)!,
      c = ready(m, true),
      title = new Title(m);
    await there(m, l);
    goal(m, GOAL.mate);
    m.mark('goal', () => l.position, 'objective', LABEL.mate);
    await m.until(() => near(m, l.position, 4) && P.state === 'foot' && !m.data.low);
    g.ui.unmark('goal');
    m.did();
    m.goal(null);
    l.look = null;
    l.faceTo(P.position.clone());
    await m.wait(0.4);
    /* he puts them into his hands without a word */ const o = c.lens;
    o.visible = true;
    const his = () => l.position.clone().add(V(Math.sin(l.yaw) * 0.32, 1.12, Math.cos(l.yaw) * 0.32));
    await m.guard(reach(P, { how: 'give', at: his, thing: o, to: l }));
    /* no longer in one hand, as the grasp left them: both hands turn them */ l.held = null;
    o.matrixAutoUpdate = true;
    l.root.add(o);
    let t = 0;
    l.act = (r: Rig, dt: number) => holds(r, o, (t += dt), 0.8);
    await talk(m, l, title, o);
  },
};
/** Something shines on their faces: the lamp in the open storeroom. */
function lit(m: Run, a: { x: number; z: number }, b: { x: number; z: number }, side: number) {
  const L = m.g.heritage?.lantern?.(true);
  if (!L) return;
  const y = facing(a, b) + (Math.PI / 2) * side;
  L.pos.copy(on(m, { x: (a.x + b.x) / 2 + Math.sin(y) * 1.3, z: (a.z + b.z) / 2 + Math.cos(y) * 1.3 }, 2.1));
  L.k = 0.5;
}
/** Both stand still, eye to eye. */
function stand(m: Run, l: Person, a: { x: number; z: number }, b: { x: number; z: number }) {
  const P = m.g.player as unknown as Hero;
  l.brain = null;
  l.ts = 0;
  l.faceTo(null);
  l.position.copy(on(m, a));
  l.yaw = l.root.rotation.y = facing(a, b);
  P.crouching = false;
  P.lies(on(m, b), facing(b, a));
}
/** Beside the rifle in the dust, with room for both and for the camera; where they stand when there is none. */
function beside(m: Run, p: V3) {
  const g = m.g,
    chest = V(p.x, p.y + 1, p.z),
    room = (a: number, d: number) => !g.physics.raycast(chest, V(Math.sin(a), 0, Math.cos(a)), d, SOLID | G.VEHICLE | G.PROP),
    a = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.1].find((e) => room(e, 1.3) && room(e + Math.PI, 1.6) && (room(e + 1.57, 1.9) || room(e - 1.57, 1.9)));
  if (a === undefined) return null;
  return { his: { x: p.x + Math.sin(a) * 0.55, z: p.z + Math.cos(a) * 0.55 }, mine: { x: p.x - Math.sin(a) * 0.75, z: p.z - Math.cos(a) * 0.75 } };
}
/** They talk while he goes about. Pictures are only for what he keeps from him, and for the end. */
async function talk(m: Run, l: Person, title: Title, glasses: THREE.Object3D) {
  let fetches = false;
  const g = m.g,
    P = g.player as unknown as Hero,
    two = new Both(m, l, glasses),
    away = strays(
      m,
      [l],
      LABEL.mate,
      () => !fetches,
      (off) => (off ? goal(m, GOAL.mate) : m.goal(null)),
    ),
    him = (o = {}) => face(m, l, { crowd: [P], d: 1.2, ...o }),
    me = (o = {}) => face(m, P, { crowd: [l], d: 1.2, ...o }),
    line9 = (k: Nine, cam?: () => CameraShot) => say(line(k), { cam, do: () => two.say(k) }),
    speak = async (...q: Nine[]) => {
      for (const k of q) {
        two.say(k);
        await speaks(m, [k], away);
      }
    },
    /** at a cut: both on their places, with a light on them */ stood = (a: P2, b: P2, side: number) => {
      stand(m, l, a, b);
      lit(m, a, b, side);
      two.both(true);
    };
  lit(m, HIS, OPPOSITE, 1);
  mood(l, 'grief', 1, 4);
  solid(m, l, () => still(l), false);
  l.faceTo(P.position);
  past(m, l.position, 0.6);
  await m.wait(1);
  await speak('9.4', '9.5', '9.6', '9.7');
  await m.until(() => !away());
  await m.scene(
    [
      say(line('9.8'), {
        cam: him,
        do: () => {
          stood(HIS, OPPOSITE, 1);
          two.say('9.8');
        },
      }),
      line9('9.9', me),
      {
        secs: 2.6,
        cam: () => him({ d: 1.05 }),
        do: () => {
          two.say('long');
          mood(l, 'closed', 0.8, 3.4);
          mood(P, 'ashamed', 0.8, 3);
        },
      },
    ],
    { stand: 0 },
  );
  two.both(false);
  l.faceTo(P.position);
  past(m, l.position, 0.6);
  await m.wait(0.8);
  /* from the hills in the west, where the caves are, once: he is alive */ const west = V(-215, g.world.heightAt(-90, -120) + 55, -125);
  g.audio.play('wolf_howl', { pos: west });
  await m.wait(0.6);
  two.say('howl');
  show(m, west, 0.2);
  await m.wait(2.4);
  await speak('9.10');
  two.say('gun');
  two.away = true;
  glasses.visible = false;
  fetches = true;
  const spot = await lifted(m, l);
  fetches = false;
  await speak('9.11');
  await m.until(() => !away());
  await m.scene(
    [
      say(line('9.12'), {
        cam: me,
        do: () => {
          const q = spot && beside(m, spot);
          if (q) stood(q.his, q.mine, -1);
          else stood(HIS, OPPOSITE, 1);
          two.say('9.12');
        },
      }),
      line9('9.13', him),
      { secs: 1.2 },
      {
        secs: 8.6,
        cam: {
          from: [-90, g.world.heightAt(-90, -120) + 34, -110],
          to: [-86, g.world.heightAt(-90, -120) + 41, -104],
          look: [-90, 14, -175],
          fov: 46,
          dur: 14,
          ease: 'linear',
        },
        do: () => {
          soon(m, 0.9, () => title.show('SANGAR', true));
          soon(m, 7.2, () => title.hide());
        },
      },
      {
        secs: 4.6,
        do: () => {
          title.show(LATER, false);
          soon(m, 3.5, () => title.hide());
        },
      },
    ],
    { stand: 0 },
  );
  title.end();
  g.heritage?.lantern?.(false);
  P.pose = null;
  mood(P, 'calm', 0);
  m.still();
  m.facts = [[COUNT.seen, num(night(m).eyes.found)]];
}
/** Kaka's rifle lies in the dust: he fetches it, and Sohrab comes along. Where it lay; null when there is none. */
async function lifted(m: Run, l: Person): Promise<V3 | null> {
  const P = m.g.player as unknown as Hero,
    lost = m.data.lost as Lost | null | undefined;
  if (!lost) return null;
  const o = lost.o,
    at = o.position.clone();
  l.faceTo(null);
  void go(m, l, [mid(at, l.position, 1.5)], 1.7).then(() => l.faceTo(P.position));
  await m.use(...GOAL.rifle, () => at, LABEL.rifle, 1.9);
  await m.guard(reach(P, { how: 'take', at, thing: o, touch: () => lost.lift() }));
  lost.lift();
  o.removeFromParent();
  wears(m);
  return at;
}
/** So far before a place, seen from where he comes. */
const mid = (p: P2, from: P2, d: number) => {
  const l = flat(p, from) || 1,
    k = Math.min(1, d / l);
  return { x: p.x + (from.x - p.x) * k, z: p.z + (from.z - p.z) * k };
};
