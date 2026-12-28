import * as THREE from 'three';
import type { Run, Step } from '../../../run';
import { combat } from '../../../../combat';
import { keep } from '../../../../actors/grasp';
import type { Hero } from '../../../../actors/player';
import type { CameraShot } from '../../../../core/types';
import { solid, still } from '../02_latif/stand';
import type { Rig } from '../../../../actors/rig';
import { mood } from '../../../../actors/moods';
import { ALONG, BLAST, BLAZES, GAP, HOMEWARD, KAKA_AT, LANE, SHORE, STREET, STREET2 } from './place';
import { GOAL, LABEL, PURPOSE, TIP } from './words';
import { arm } from './gun';
import { V } from '../../noise';
import { stalls } from './street_place';
import { thief, wreck } from './street_folk';
import { by, lf } from './street_beam';
import { Kaka } from './street_kaka';
import { LAMP } from './open_place';
import { DIG } from './street_rifle';
import { lift, raise, View } from './street_lift';
import { cries, says, saying, talk } from './act';
import { line } from './script';
import { both, cut, during, face } from './shots';
import { KEYS, NAME, ONWARD, SAY } from './street_words';
import { about, at, begin, goal, head, near, night, on, say, show, soon } from './night';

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
    about(m, PURPOSE.both);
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
    cries(m, '5.2');
    k.call(7);
    says(m, '5.3');
    solid(m, k.h, () => ['stands', 'digs', 'empty'].includes(k.stage) && still(k.h), false);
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
  await m.until(() => near(m, k.h.position, 8) || near(m, k.end, 6));
  /* nobody touches the beam before he has begun to say what hurts, nor him before he has said it */ let said = false;
  void talk(m, ['5.4'])
    .then(() => (said = true))
    .catch(() => {});
  await m.until(() => said || saying(m, '5.4'));
  await lift(m, k, view, () => mood(k.h, 'pain', 0.7));
  await m.until(() => said);
  goal(m, SAY.up);
  m.mark('goal', () => k.spot, 'objective', NAME.kaka);
  await raise(m, k, view, () => mood(k.h, 'calm', 0));
  g.ui.unmark('goal');
  m.did();
  await asked(m, k);
}
/** Close to the box in his hand. */
const box = (m: Run, k: Kaka): CameraShot => {
  const b = k.things.box.o.getWorldPosition(new THREE.Vector3()),
    to = new THREE.Vector3().subVectors(m.g.player.position, k.h.position).setY(0).normalize(),
    at = (d: number, h: number): [number, number, number] => [b.x + to.x * d, b.y + h, b.z + to.z * d];
  return { from: at(0.24, 0.4), to: at(0.17, 0.3), look: at(0, 0.01), fov: 36, dur: 6.2, ease: 'linear' };
};
/** Up on his feet he hears that Arman has nothing in his hands. */
async function asked(m: Run, k: Kaka) {
  const P = m.g.player as unknown as Hero,
    h = k.h,
    p = P.position,
    him = () => face(m, h, { crowd: [P], d: 1.15 }),
    his = () => face(m, P, { crowd: [h], d: 1.15 });
  await m.until(() => k.stage === 'stands' && P.state === 'foot');
  await m.scene(
    [
      say(line('5.5'), {
        cam: () => both(m, P, h, { d: 2.2 }),
        do: () => {
          const a = Math.atan2(h.position.x - p.x, h.position.z - p.z);
          P.crouching = false;
          P.lies(p.clone(), a);
          h.yaw = h.root.rotation.y = a + Math.PI;
          h.look = p;
        },
      }),
      say(line('5.6'), { cam: him, do: () => cut(m, 0.7, () => both(m, h, P, { d: 2.1 })) }),
      say(line('5.7'), { cam: his, do: () => cut(m, 0.66, him) }),
      say(line('5.8'), { cam: him }),
    ],
    { stand: 0 },
  );
}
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
  await m.until(() => near(m, h.position, 6) && P.state === 'foot');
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
  await m.until((dt) => (t += dt) > 3 || (t > 1.1 && near(m, h.position, 1.5)));
  g.ui.unmark('goal');
  const him = () => face(m, h, { crowd: [P], d: 1.1 });
  await m.scene(
    [
      say(line('5.9'), {
        cam: () => him(),
        do: () => {
          P.guide = { ...k.meet(), hand: null, side: 0 };
          during(m, 0.29, () => (k.things.shows = true));
          cut(m, 0.31, () => box(m, k));
          cut(m, 0.78, him);
        },
      }),
      /* he has counted the empty places */ say(line('5.10'), { cam: () => face(m, P, { crowd: [h], d: 1.1 }) }),
      { quiet: 0.8 },
      say(line('5.11'), { cam: him, do: () => (k.things.shows = false) }),
    ],
    { stand: 0.5 },
  );
  free();
  k.things.putAway();
  await m.until(() => k.offers);
  view.show(null);
  const [what, how] = SAY.rifle;
  /* also over the beam, when he comes back from that side */ await m.use(what, how, () => k.spot, NAME.rifle, 2.6, undefined, { name: NAME.kaka, hand: 'both', on: k.gun! });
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
  h.look = g.player.position;
  /* when he has it in his own hands */ let since = 0;
  await m.until((dt) => (since += dt) > 4 || (since > 1.6 && guns.own.length > 0));
  (g.player as unknown as Hero).crouching = false;
  /* he still bends over the rifle and gets up while he speaks: the picture waits where his head will be, also above rubble */ const upright = () => {
    const [l, r] = (['L_Foot', 'R_Foot'] as const).map((b) => P.rig?.bone(b, V())?.y ?? P.position.y + 0.08);
    return { position: V(P.position.x, Math.min(l, r) - 0.08, P.position.z), yaw: P.yaw, rig: null };
  };
  await m.scene([say(line('5.12'), { cam: () => face(m, upright(), { crowd: [h], d: 1.25 }) }), say(line('5.13'), { cam: him })], { stand: 0 });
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
