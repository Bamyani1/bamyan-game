import type { Run, Step } from '../../../run';
import { combat } from '../../../../combat';
import { keep } from '../../../../actors/grasp';
import type { Hero } from '../../../../actors/player';
import { mood } from '../../../../actors/moods';
import { ALONG, BLAST, GAP, HOMEWARD, KAKA_AT, LANE, SHORE, STREET, STREET2 } from './place';
import { GOAL, LABEL, TIP } from './words';
import { arm } from './gun';
import { stalls } from './street_place';
import { thief, wreck } from './street_folk';
import { Kaka } from './street_kaka';
import { ONWARD } from './street_talk';
import { KAKA, KEYS, NAME, SAY } from './street_words';
import { at, begin, chat, goal, head, near, night, on, show, soon } from './night';

export const bazaar: Step = {
  id: 'bazaar',
  back: async (m) => {
    at(m, { ...SHORE, yaw: 1.7 });
    (await begin(m)).dog.place(SHORE.x - 1.5, SHORE.z);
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
    const k = new Kaka(m);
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
    await freed(m, k);
    await taken(m, k);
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
  n.fires.add(BLAST);
  n.fires.add({ ...BLAST, x: BLAST.x - 1.6, z: BLAST.z - 2.8, y: g.world.heightAt(BLAST.x, BLAST.z) + 3.5, size: 3.8, smoke: 1.4 });
}
async function freed(m: Run, k: Kaka) {
  const [what, how, nudge] = SAY.beam;
  await m.use(what, how, () => k.spot, NAME.lift, 2.8, undefined, { nudge, name: NAME.kaka });
  m.warn([KAKA.beam[0], KAKA.beam[1]]);
  mood(k.h, 'pain', 0.7);
  soon(m, 2.3, () => {
    mood(k.h, 'complain');
    chat(m, KAKA.roof);
  });
  await k.lift();
}
/** He sits, takes it out of its cloth and doesn't look at Jan. Jan takes it out of his hands. */
async function taken(m: Run, k: Kaka) {
  const g = m.g,
    h = k.h;
  let had = Infinity;
  /* on the road at the old man's right, where neither the view nor the barrel goes when Jan has the rifle */ const dog = night(m).dog,
    p = h.position;
  void dog.stay(p.x - 2.4, p.z + 1.6, 2).catch(() => {});
  goal(m, SAY.stay);
  await m.until(() => !!k.gun);
  soon(m, 1.4, () => {
    chat(m, KAKA.father, KAKA.three);
    mood(h, 'afraid', 0.7);
  });
  await m.until(() => k.stage === 'offers');
  const [what, how, nudge] = SAY.rifle;
  await m.use(what, how, () => k.spot, NAME.rifle, 2.1, undefined, { nudge, name: NAME.kaka, hand: 'both', on: k.gun! });
  const rifle = k.give();
  /* the cloth it was wrapped in, when he has looked at the rifle */ soon(m, 6, () => night(m).mend.add());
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
  h.look = on(m, BLAST, 1.5);
  chat(m, KAKA.go, KAKA.course);
  /* only when he is well on his way does the old man get up; he doesn't run */ let up = false;
  m.each(() => {
    if (up || near(m, h.position, 25)) return;
    up = true;
    void k.leave(HOMEWARD).catch(() => {});
  }, true);
}
