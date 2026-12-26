import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import { reach } from '../../../../actors/grasp';
import { mood } from '../../../../actors/moods';
import { num, type Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { COUNT } from '../../words';
import { facing, go, latif, Low, ready, type Cast } from './door_cast';
import { FAR, from, holds, Title } from './door_place';
import { AFTER, BACK, GOAL, LABEL, LATER, NEAR, STAND, STORE_SAY, type Goal } from './door_words';
import { Both } from './door_talk';
import { DOWN } from './place';
import { PURPOSE } from './words';
import { about, at, begin, chat, goal, near, night, on, say, show, soon, there } from './night';
/** Where Latif stops: with his back to the wall beside the front door, which looks that way. */
const HIS = { x: -45.32, z: -159.3, yaw: 2 },
  /** seconds on hands and knees before he can stand up */ KNEES = 7;
/** Takes it, from the ground or on his feet. False: he did something else first. */
async function takes(m: Run, how: 'take' | 'lift', at: V3, touch: () => void, thing?: THREE.Object3D) {
  const low = m.data.low as Low | null;
  if (!low) return m.guard(reach(m.g.player as unknown as Hero, { how, at, thing, touch }));
  await low.reach(V(at.x, at.y, at.z), touch, thing);
  return true;
}
const mate = (m: Run) => m.people.get('mate') as unknown as Person | undefined;
/** Slow and on the ground, he finds the glasses, the key, and the one behind the door. */
export const store: Step = {
  id: 'store',
  back: async (m) => {
    at(m, { ...DOWN, yaw: facing(DOWN, { x: -43.3, z: -158.9 }) });
    (await begin(m)).dog.remove();
    ready(m, true);
    m.data.low = new Low(m);
  },
  enter: async (m) => {
    about(m, PURPOSE.mate);
    const c = ready(m, true),
      g = m.g,
      P = g.player as unknown as Hero,
      s = c.store,
      d = s.at,
      low = m.data.low as Low,
      lens = c.lens.position.clone(),
      face = V(from(d, 0.25, 0).x, s.y + 1.1, from(d, 0.25, 0).z),
      lockAt = V(from(d, 0.2, 0.38).x, s.y + 1.11, from(d, 0.2, 0.38).z),
      foot = V(from(d, 0.5, 0).x, s.y + 0.2, from(d, 0.5, 0).z),
      l = latif(m, { ...from(d, -0.9, 0), yaw: d.yaw }, s.y),
      done = { glasses: false, key: false, open: false },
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
    knocks(m, c, () => !done.open && !m.data.answered);
    m.each(() => {
      if (m.data.answered || !near(m, face, 2.1)) return;
      m.data.answered = true;
      g.ui.hush();
      chat(m, STORE_SAY.me);
    });
    m.stay({ x: -44, z: -165, y: P.position.y, yaw: 0 }, 30, NEAR, { secs: 1e9 });
    const next = () => {
      const k = (['glasses', 'key', 'open'] as const).find((q) => !done[q]);
      if (!k) return;
      const [what, how, nudge]: Goal = GOAL[k];
      m.goal(what, how, { way: false, nudge });
      const p = { glasses: lens, key: foot, open: face }[k];
      m.mark('goal', p, 'objective', undefined, k === 'open' ? false : 'small');
      if (k !== 'open') show(m, p);
    };
    night(m).glints = [{ p: lens.clone().add(V(0, 0.05, 0)), on: () => !done.glasses && !busy.on }];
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
    use('glasses', lens, 1.9, LABEL.glasses, async () => {
      const touch = () => g.audio.play('sherd', { pos: lens, vol: 0.35 });
      if (!(await takes(m, 'take', lens, touch, c.lens))) return;
      c.lens.visible = false;
      done.glasses = true;
    });
    use('key', foot, 1.7, LABEL.key, async () => {
      let k = 0;
      const touch = () => {
        s.key.visible = true;
        g.audio.play('stone', { pos: foot, vol: 0.7 });
        m.each((dt) => {
          k = done.key ? Math.max(0, k - dt / 0.5) : Math.min(1, k + dt / 0.6);
          s.step.position.z = 0.36 + 0.34 * k;
          s.step.rotation.y = 0.16 * k;
        });
      };
      if (!s.key.visible && !(await takes(m, 'lift', foot, touch))) return;
      const metal = () => g.audio.play('metal_hit', { pos: foot, vol: 0.3 });
      if (!(await takes(m, 'take', s.key.getWorldPosition(V()), metal))) return;
      s.key.visible = false;
      done.key = true;
    });
    use('open', face, 1.9, LABEL.open, async () => {
      const lock = () => g.audio.play('door_wood_lock', { pos: face, vol: done.key ? 1 : 0.5 });
      if (!done.key) {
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
      let k = -1;
      const touch = () => {
        lock();
        k = 0;
      };
      if (!(await m.guard(reach(P, { how: 'turn', side: 'left', at: lockAt, touch }))) && k < 0) return;
      await m.wait(0.3);
      g.audio.play('door_wood_open', { pos: face });
      done.open = true;
      void runs(m, l, c).catch(() => {});
      await m.until((dt) => {
        k = Math.min(1, k + dt / 0.35);
        s.leaf.rotation.y = -2.1 * k * k;
        return k === 1;
      });
    });
    next();
    /* also until the last one has cleared its own mark */ await m.until(() => done.glasses && done.open && !busy.on);
    stands(m);
  },
};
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
/** Past him and up the lane, as far as his legs carry him. */
async function runs(m: Run, l: Person, c: Cast) {
  const d = c.store.at;
  m.data.runs = true;
  soon(m, 4.4, () => chat(m, STORE_SAY.shout));
  /* a moment in the doorway, face to face */ const cam = m.g.player.camera;
  let t = 0;
  m.each((dt) => {
    if ((t += dt) > 1.3) return;
    const a = facing(m.g.player.position, l.position) - cam.yaw;
    cam.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-3 * dt));
  }, true);
  l.look = m.g.player.position;
  await go(m, l, [from(d, 0.32, -0.3)], 1.6);
  l.faceTo(m.g.player.position.clone());
  await m.wait(0.75);
  l.faceTo(null);
  l.look = null;
  await go(m, l, [from(d, 0.9, -0.2), from(d, 1.9, 0.2), { x: -43.4, z: -156.6 }, { x: -42.4, z: -160.5 }, { x: -44.6, z: -168 }, FAR], 5);
  mood(l, 'grief', 1);
}
/** The two at the wall, and then the name of the story over the valley. */
export const fire: Step = {
  id: 'fire',
  back: async (m) => {
    const s = { x: -44, z: -164, yaw: facing({ x: -44, z: -164 }, FAR) };
    at(m, s);
    (await begin(m)).dog.remove();
    const c = ready(m, true);
    c.lens.visible = false;
    c.store.leaf.rotation.y = -2.1;
    latif(m, { ...FAR, yaw: 3 });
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
    await m.until(() => near(m, l.position, 2.8) && flat(l.position, FAR) < 1.5);
    g.ui.unmark('goal');
    m.did();
    l.faceTo(P.position.clone());
    await m.wait(0.7);
    /* he puts them into his hands without a word */ const o = c.lens;
    o.visible = true;
    const his = () => l.position.clone().add(V(Math.sin(l.yaw) * 0.32, 1.12, Math.cos(l.yaw) * 0.32));
    await m.guard(reach(P, { how: 'give', at: his, thing: o, to: l }));
    /* no longer in one hand, as the grasp left them: both hands turn them */ l.held = null;
    o.matrixAutoUpdate = true;
    l.root.add(o);
    let t = 0;
    l.act = (r: Rig, dt: number) => holds(r, o, (t += dt), 0.9);
    mood(l, 'grief', 1);
    await m.wait(1);
    l.faceTo(null);
    const two = new Both(m, l, o);
    goal(m, GOAL.back);
    m.mark('goal', () => l.position, 'objective', LABEL.mate);
    await back(m, l);
    two.stands = true;
    await m.until(() => near(m, l.position, 2.8));
    g.ui.unmark('goal');
    m.did();
    m.goal(null);
    m.stay(l.position, 5, BACK, { secs: 1e9 });
    past(m, l);
    await m.wait(0.6);
    await talk(m, l, title, two);
  },
};
/** Back to the wall. If somebody stands on his place he stops before it, and takes it as soon as it is free, also when he has been pushed away. */
async function back(m: Run, l: Person) {
  const P = m.g.player;
  let there = false,
    held = 0;
  void go(m, l, [{ x: -44.6, z: -168 }, { x: -43.9, z: -161.4 }, HIS], () => (flat(P.position, HIS) < flat(l.position, HIS) - 1 ? 2.4 : 1.6)).then(
    () => (there = true),
  );
  await m.until((dt) => {
    held = flat(l.position, HIS) < 1.6 && l.speed < 0.2 ? held + dt : 0;
    return there || held > 0.8 || (flat(P.position, HIS) < 0.6 && flat(l.position, P.position) < 1.15);
  });
  l.brain = null;
  l.ts = 0;
  let off = 0;
  m.each((dt) => {
    off = flat(l.position, HIS) > 0.45 && flat(P.position, HIS) > 0.8 ? off + dt : 0;
    if (off < 0.8 || l.brain) return;
    off = 0;
    void go(m, l, [HIS], 1).catch(() => {});
  });
}
/** Once he stands still, the view goes to the side until he no longer hides the one he talks with; the mouse ends it at once. */
function past(m: Run, l: Person) {
  const g = m.g,
    P = g.player as unknown as Hero,
    away = (a: number) => Math.cos(a - HIS.yaw),
    wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  let t = 0,
    side = 0,
    his = false;
  m.each((dt) => {
    his ||= Math.abs(g.input.mouse.dx) + Math.abs(g.input.mouse.dy) > 2;
    if (his) return;
    if (Math.hypot(P.velocity.x, P.velocity.z) > 0.4 || !near(m, l.position, 3)) t = side = 0;
    else t += dt;
    if (!t || t > 2.2) return;
    const to = facing(P.position, l.position),
      /* the nearer they are, the farther round */ by = Math.asin(Math.min(0.95, 0.85 / Math.max(0.1, flat(P.position, l.position))));
    /* the camera behind him keeps away from the wall */ side ||= away(to + by) < away(to - by) ? 1 : -1;
    P.camera.yaw += wrap(to + side * by - P.camera.yaw) * (1 - Math.exp(-3 * dt));
  });
}
/** For the last picture they stand at the wall, Jan on the side he was on. */
function beside(m: Run, l: Person) {
  const P = m.g.player as unknown as Hero,
    { x, z } = HIS,
    [n, c] = [Math.sin(HIS.yaw), Math.cos(HIS.yaw)],
    s = (P.position.x - x) * -c + (P.position.z - z) * n < 0 ? -1 : 1,
    p = { x: x + n * 0.1 - c * s, z: z + c * 0.1 + n * s };
  l.brain = null;
  l.ts = 0;
  l.position.copy(on(m, HIS));
  P.crouching = false;
  P.lies(on(m, p), facing(p, HIS));
}
async function talk(m: Run, l: Person, title: Title, two: Both) {
  const g = m.g,
    P = g.player as unknown as Hero,
    /* from the lane, the wall behind them: both faces in the light of the fire */ both = () => {
      const mid = P.position.clone().add(l.position).multiplyScalar(0.5);
      return m.shot(() => mid, HIS.yaw, { az: 0, d: 2.5, h: 1.5, look: 1.38, fov: 34, push: 0.15, dur: 6 });
    };
  const live = [
    say(AFTER.locked, { live: true, do: () => two.say('locked') }),
    { live: true, quiet: 1.6, do: () => two.say('still') },
    say(AFTER.who, { live: true, do: () => two.say('who') }),
    {
      live: true,
      quiet: 2.2,
      do: () => {
        mood(P, 'ashamed', 1);
        two.say('dark');
      },
    },
    say(AFTER.dark, { live: true }),
    { live: true, quiet: 1, do: () => two.say('still') },
    say(AFTER.see, { live: true, do: () => two.say('see') }),
  ];
  /* when he walks off, the next line waits for him */ for (const b of live) {
    await m.until(() => near(m, l.position, 5));
    await m.scene([b]);
  }
  await m.until(() => near(m, l.position, 3.4) && P.state === 'foot');
  await m.scene([
    say(AFTER.bring, {
      cam: both,
      do: () => {
        beside(m, l);
        mood(P, 'closed', 1);
        two.say('bring');
      },
    }),
    { secs: 1.6 },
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
  P.pose = null;
  mood(P, 'calm', 0);
  m.still();
  m.facts = [[COUNT.seen, num(night(m).eyes.found)]];
}
