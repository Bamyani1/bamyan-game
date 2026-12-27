import { combat } from '../../../../combat';
import type { Stop } from '../../../../combat/mind/mind';
import { rank } from '../../../../actors/people';
import type { Run, Step } from '../../../run';
import { Glow, TONES } from '../../glow';
import { Man, Squad } from '../../guards';
import { Noise, V } from '../../noise';
import { arm, gun } from './gun';
import { LANE } from './place';
import { stalls } from './street_place';
import { behind } from './street';
import { ready } from './lane';
import { hardy } from '../../pieces/hardy';
import { List } from './list';
import { NAME } from './lane_words';
import { KEYS, LOST, PATROL_SAY, SAY, SEND } from './patrol_words';
import { LABEL, NOTE } from './words';
import { at, begin, chat, goal, head, near, night, note, on, show, soon, type V3 } from './night';
import { HOT, KIND } from '../../pieces/aim';
import { wolfOn } from '../../pieces/wolf_on';
type Look = ConstructorParameters<typeof Man>[1];
/** Where he takes up the way again after a loss: beside Kaka's house, behind the first cart. */
export const AGAIN = { x: -119.5, z: -160.2, yaw: 1.97 };
/** Up and down the street: one in its middle, one along the arches, one along the shops across. */
const ROUNDS: Stop[][] = [
  [
    { x: -97, z: -170, wait: 5, yaw: -1.13 },
    { x: -80, z: -179.5, wait: 4, yaw: 1.9 },
  ],
  [
    { x: -90, z: -184, wait: 4, yaw: 1.2 },
    { x: -101, z: -176.5, wait: 5, yaw: -1.2 },
  ],
  [
    { x: -95.5, z: -163, wait: 6, yaw: -0.9 },
    { x: -86, z: -173.5, wait: 4, yaw: 1.6 },
  ],
  /* further down, before the lane: whoever shoots the first three has no bullet left for him */ [
    { x: -76, z: -186, wait: 5, yaw: -1 },
    { x: -70, z: -177.5, wait: 5, yaw: -1.6 },
  ],
];
/** Seconds until they notice anything: they shoot a lock off first, and he sees what their rifles do. */
const LOCK = { x: -92, z: -160.5, up: 1.1, at: 2.2, shots: 5 },
  CALM = 4.5,
  /** metres to the lane from which the next men may be put there unseen */ NEXT = 22;
/** At the first go: he may make a mistake, but not two. */
const FIRST = { ...HOT, hit: 1.12, react: 0.85, harm: 0.72 };
/** Four men with rifles search the shops, far enough from the engineer to shoot. Two aim at him at once, they go round his cover and search for him. */
export const patrol: Step = {
  id: 'patrol',
  back: async (m) => {
    stalls(m);
    at(m, AGAIN);
    (await begin(m)).dog.place(AGAIN.x - 1.5, AGAIN.z + 0.5);
    behind(m);
    arm(m);
    night(m).mend.least(1);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      P = g.player,
      kind = m.tries > 1,
      noise = new Noise(g),
      glow = new Glow(g),
      S = new Squad(m, noise, kind ? KIND : FIRST);
    n.eyes.list = [];
    if (!gun(m)) arm(m);
    g.scene.add(glow.mesh);
    g.engine.adopt(glow.mesh);
    m.after(() => {
      noise.clear();
      glow.mesh.removeFromParent();
      glow.mesh.geometry.dispose();
    }, true);
    ROUNDS.forEach((r, i) => {
      const { model, look } = rank('soldier', i + 2),
        k = new Man(S, model as Look, look, r);
      k.s.rest(true);
      S.men.push(k);
    });
    /* nobody walks up to a man with a rifle and beats him down */ hardy(m, S.men, kind);
    m.data.patrol = S;
    S.gloom = 0.8;
    S.reach = () => 70;
    wolfOn(m, night(m).dog, SEND, S, () => (kind ? 2 : 1));
    const first = S.men[0],
      lock = on(m, LOCK, LOCK.up),
      lines: { a: V3; t: number }[] = [];
    goal(m, SAY.past);
    m.mark('goal', on(m, LANE), 'objective', LABEL.lane);
    m.tip = LOST;
    show(m, first.pos);
    n.dog.heel();
    const list = new List(m, S);
    chat(m, PATROL_SAY.read, PATROL_SAY.have);
    first.n.faceTo(lock);
    for (let i = 0; i < LOCK.shots; i++)
      soon(m, LOCK.at + i * 0.11, () => {
        const a = first.s.chest(V());
        g.audio.play('gun_auto', { pos: a });
        g.audio.play('ricochet', { pos: lock, vol: 0.6 });
        lines.push({ a, t: 0.07 });
      });
    soon(m, CALM + 0.6, () => {
      if (!S.angry) chat(m, PATROL_SAY.why, PATROL_SAY.long, PATROL_SAY.low);
    });
    let awake = false;
    const wake = () => {
      if (awake) return;
      awake = true;
      first.n.faceTo(null);
      for (const k of S.men) k.s.rest(false);
    };
    soon(m, CALM, wake);
    /* whoever shoots at them doesn't have to wait for an answer */ m.after(
      combat(g).onNoise((_, __, by) => {
        if (awake || (by as unknown) !== combat(g).me) return;
        wake();
        S.raise(P.position.clone());
      }),
      true,
    );
    m.teach('creep', KEYS.behind, { when: () => !S.angry && S.alive.some((k) => near(m, k.pos, 12)), done: () => P.crouching });
    g.audio.music('tense');
    let hot = false,
      calm = 0;
    await m.until((dt) => {
      if (!dt) return false;
      noise.update(dt);
      S.update(dt);
      /* he has three bullets tonight, and no gun of theirs */ for (const q of combat(g).drops.list) g.interact.remove(q.key);
      g.ui.meter(S.sus > 0.05 && !S.angry && P.state === 'foot' ? NAME.sees : null, S.sus, 1);
      if (S.angry !== hot) {
        hot = S.angry;
        g.audio.music(hot ? 'chase' : 'tense');
        if (hot) {
          /* no more talk about lists */ g.ui.hush();
          note(m, NOTE.seen);
        }
        goal(m, hot ? SAY.lose : S.alive.length ? SAY.past : SAY.on);
      }
      calm = S.angry ? 0 : calm + dt;
      glow.begin();
      if (!S.angry) noise.draw(glow);
      for (const k of S.men) if (!k.n.caught) k.draw(glow);
      for (const l of lines)
        if ((l.t -= dt) > 0) {
          glow.bullet(l.a, lock, 1 - l.t / 0.07);
          glow.flash(l.a, 0.32, TONES.fire, 1.2, 5, l.t * 60);
        }
      glow.end();
      return calm > 0.5 && near(m, LANE, NEXT);
    });
    g.ui.meter(null);
    /* those who are left hear the alarm in the lane, also in a later try */ m.data.keep = { ...m.data.keep, left: Math.min(2, S.alive.length) };
    m.data.left = S.alive.map((k) => ({ x: k.pos.x, z: k.pos.z, yaw: k.n.yaw }));
    for (const k of S.men) if (!k.down) k.leave();
    ready(m);
    await list.find();
    head(m, SAY.on, [P.position.clone(), LANE], LABEL.lane);
    await m.until(() => near(m, LANE, 7));
  },
};
