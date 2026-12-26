import * as THREE from 'three';
import type { Run, Step } from '../../../run';
import { combat } from '../../../../combat';
import { keep } from '../../../../actors/grasp';
import type { Hero } from '../../../../actors/player';
import type { CameraShot } from '../../../../core/types';
import type { Rig } from '../../../../actors/rig';
import type { Line } from '../../words';
import { mood } from '../../../../actors/moods';
import { ALONG, BLAST, BLAZES, GAP, HOMEWARD, KAKA_AT, LANE, SHORE, STREET, STREET2 } from './place';
import { GOAL, LABEL, TIP } from './words';
import { arm } from './gun';
import { stalls } from './street_place';
import { thief, wreck } from './street_folk';
import { by, lf } from './street_beam';
import { Kaka } from './street_kaka';
import { LAMP } from './open_place';
import { DIG } from './street_rifle';
import { lift, raise, View } from './street_lift';
import { ONWARD } from './street_talk';
import { KAKA, KEYS, NAME, SAY } from './street_words';
import { at, begin, chat, goal, head, near, night, on, show, soon } from './night';

export const bazaar: Step = {
  id: 'bazaar',
  back: async (m) => {
    at(m, { ...SHORE, yaw: 1.7 });
    const n = await begin(m);
    n.dog.place(SHORE.x - 1.5, SHORE.z);
    /* still on the bridge behind him */ n.lamp = n.lights.add(LAMP);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g;
    for (const q of n.guards.splice(0)) {
      q.n.remove();
      m.people.delete(q.n.id);
      g.ui.unmark(q.n.id);
    }
    n.eyes.list = [];
    n.lamp?.silence();
    head(m, GOAL.bazaar, [SHORE, ...ALONG, LANE], LABEL.way);
    show(m, on(m, GAP));
    m.tip = TIP.fire;
    const k = (m.data.kaka = new Kaka(m));
    stalls(m);
    thief(m);
    wreck(m);
    let ran = false;
    m.each(() => {
      if (ran || !(near(m, GAP, 3) || g.player.position.x > GAP.x + 4)) return;
      ran = true;
      /* all at once: later the street is empty, and nobody runs into his first shots */ n.folk.start([...STREET, ...STREET2]);
    });
    await m.until(() => near(m, KAKA_AT, 17));
    blast(m);
    await m.wait(1.2);
    m.warn([KAKA.help[0], KAKA.help[1]]);
    k.call(5);
    const view = new View(m, k);
    await freed(m, k, view);
    await taken(m, k, view);
    head(m, ONWARD, [KAKA_AT, LANE], LABEL.way);
    /* he has it in his hands and is on his way */ await m.until(() => !near(m, k.h.position, 5));
  },
};
/** The next house goes up while he is on his way to him. */
function blast(m: Run) {
  const n = night(m),
    g = m.g,
    p = on(m, BLAST, 1.6);
  n.fires.burst(p, 7);
  g.audio.play('blast', { pos: p });
  g.audio.play('glass_break', { pos: p });
  g.audio.play('deaf', { vol: 4 });
  g.player.camera.shake(0.7, 0.9);
  n.burn(BLAZES);
}
/** The key is held at the free end of the beam; then Jan gives him his hand. */
async function freed(m: Run, k: Kaka, view: View) {
  const g = m.g,
    dog = night(m).dog;
  /* where neither the beam nor the view goes */ const p = by(2.7, -1.7);
  void dog.stay(p.x, p.z, 2).catch(() => {});
  goal(m, SAY.beam);
  m.mark('goal', () => k.end, 'objective', NAME.kaka);
  await lift(m, k, view, () => {
    m.warn([KAKA.beam[0], KAKA.beam[1]]);
    mood(k.h, 'pain', 0.7);
    soon(m, 4.5, () => {
      mood(k.h, 'complain');
      chat(m, KAKA.glasses);
    });
  });
  goal(m, SAY.up);
  m.mark('goal', () => k.spot, 'objective', NAME.kaka);
  await raise(m, k, view, () => {
    mood(k.h, 'calm', 0);
    chat(m, KAKA.legs);
  });
  g.ui.unmark('goal');
  m.did();
}
/** Close to the box in his hand, to Arman's eyes, to his own. */
const seen = (m: Run, k: Kaka, what: 'box' | 'jan' | 'kaka', dur: number): CameraShot => {
  const g = m.g,
    P = g.player as unknown as Hero,
    box = k.things.box.o.getWorldPosition(new THREE.Vector3()),
    to = new THREE.Vector3().subVectors(P.position, k.h.position).setY(0).normalize(),
    face = (r: Rig, back: number, side: number): CameraShot => {
      const e = r.bone('Head', new THREE.Vector3()),
        x = e.x + to.x * back + to.z * side,
        z = e.z + to.z * back - to.x * side;
      return {
        from: [x, e.y + 0.04, z],
        to: [x - to.x * back * 0.06, e.y + 0.04, z - to.z * back * 0.06],
        look: [e.x, e.y + 0.03, e.z],
        fov: 34,
        dur,
        ease: 'linear',
      };
    };
  if (what === 'jan') return face(P.rig!, -0.85, 0.3);
  if (what === 'kaka') return face(k.h.rig!, 0.95, 0.42);
  const at = (d: number, h: number): [number, number, number] => [box.x + to.x * d, box.y + h, box.z + to.z * d];
  return { from: at(0.24, 0.4), to: at(0.17, 0.3), look: at(0, 0.01), fov: 36, dur, ease: 'linear' };
};
/** He brings it from under the floor of his tea house. In the box is room for four. */
async function taken(m: Run, k: Kaka, view: View) {
  const g = m.g,
    h = k.h,
    P = g.player as unknown as Hero,
    dog = night(m).dog;
  let had = Infinity;
  goal(m, SAY.stay);
  m.mark('goal', () => k.spot, 'objective', NAME.kaka);
  /* over his shoulder into the porch, Kaka on the right; not from the porch itself or across the beam */ const stood = lf(g.player.position);
  view.show(stood.l > -0.8 && stood.f > 0.6 ? { k: 0.62, yaw: DIG.yaw + 0.5, pitch: -0.26, loose: true } : null);
  await k.digs();
  await m.until(() => near(m, h.position, 3.2) && P.state === 'foot');
  /* a step nearer, face to face */ const p = P.position,
    a = Math.atan2(p.x - h.position.x, p.z - h.position.z);
  P.guide = { x: h.position.x + Math.sin(a) * 1.05, z: h.position.z + Math.cos(a) * 1.05, yaw: a + Math.PI, hand: null, side: 0 };
  /* his eyes on what Kaka has in his hand */ const eyes = (r: Rig) => {
    r.lookYaw = 0;
    r.lookPitch = -0.42;
  };
  P.pose = eyes;
  const free = () => {
    P.guide = null;
    if (P.pose === eyes) P.pose = null;
  };
  m.after(free, true);
  let t = 0;
  await m.until((dt) => (t += dt) > 1.1);
  g.ui.unmark('goal');
  const line = ([who, text, dari, secs]: Line) => ({ who, text, dari, secs });
  await m.scene(
    [
      {
        ...line(KAKA.three),
        cam: () => seen(m, k, 'box', 6.2),
        do: () => {
          P.guide = { ...k.meet(), hand: null, side: 0 };
          k.things.shows = true;
        },
      },
      { ...line(KAKA.father), mood: [h, 'afraid', 0.5] },
      { quiet: 1 },
      { secs: 1.5, cam: () => seen(m, k, 'jan', 1.5) },
      { ...line(KAKA.ask), cam: () => seen(m, k, 'kaka', 2.4), do: () => (k.things.shows = false) },
    ],
    { stand: 0.5 },
  );
  free();
  k.things.putAway();
  await m.until(() => k.offers);
  view.show(null);
  const [what, how, nudge] = SAY.rifle;
  await m.use(what, how, () => k.spot, NAME.rifle, 2.1, undefined, { nudge, name: NAME.kaka, hand: 'both', on: k.gun! });
  const rifle = k.give();
  /* a clean cloth from his shop, when he has looked at the rifle */ soon(m, 6, () => night(m).mend.add());
  had = g.time;
  soon(m, 0.35, () => g.audio.play('gun_up', { pos: g.player.position, vol: 0.7 }));
  soon(m, 1, () => g.audio.play('bolt', { pos: g.player.position, vol: 0.8 }));
  /* out of the old man's hands into his own, not onto his back */ const guns = combat(g).guns,
    his = () => {
      if (m.over) return;
      arm(m);
      void m
        .until(() => guns.own.length > 0)
        .then(() => guns.draw(guns.own[0]))
        .catch(() => {});
    };
  if (rifle) void keep(g.player as unknown as Hero, rifle, his);
  else his();
  /* not in front of the barrel */ soon(m, 2.5, () => dog.heel());
  m.teach('rifle', KEYS.rifle, { when: () => !!guns.now && g.time > had + 4 && g.time < had + 12, done: () => g.input.mouse.right });
  soon(m, 3.2, () => chat(m, KAKA.back));
  stays(m, k);
}
/** He looks at his house. Only when Jan is well on his way does the old man go; he doesn't run. */
function stays(m: Run, k: Kaka) {
  const h = k.h;
  h.look = on(m, BLAST, 1.5);
  let up = false;
  m.each(() => {
    if (up || near(m, h.position, 25)) return;
    up = true;
    void k.leave(HOMEWARD).catch(() => {});
  }, true);
}
/** For who comes back to the street after a loss: the cart in the road, and Kaka where he stood when he had given the rifle away. */
export function behind(m: Run) {
  wreck(m);
  const k = new Kaka(m);
  k.done();
  stays(m, k);
}
