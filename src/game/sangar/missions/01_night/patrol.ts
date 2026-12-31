import { combat } from '../../../../combat';
import type { Stop } from '../../../../combat/mind/mind';
import { rank } from '../../../../actors/people';
import type { Step } from '../../../run';
import { Glow, TONES } from '../../glow';
import { Man, Squad } from '../../guards';
import { Noise, V } from '../../noise';
import { arm, gun, theirs } from './gun';
import { LANE } from './place';
import { stalls } from './street_place';
import { behind } from './street';
import { ready } from './lane';
import { hardy } from '../../pieces/hardy';
import { List } from './list';
import { NAME } from './lane_words';
import { heard, once } from './act';
import { KEYS, LOST, MORE, SAY, SEND } from './patrol_words';
import { LABEL } from './words';
import { at, begin, goal, head, near, night, on, soon, type V3 } from './night';
import { HOT, KIND } from '../../pieces/aim';
import { wolfOn } from '../../pieces/wolf_on';
type Look = ConstructorParameters<typeof Man>[1];
/** Where he takes up the way again after a loss: beside Kaka's house, behind the first cart. */
export const AGAIN = { x: -119.5, z: -160.2, yaw: 1.97 };
/** Up and down the street: one in its middle, one along the arches, one along the shops across. */
const ROUNDS: Stop[][] = [
  [
    { x: -99, z: -168.9, wait: 5, yaw: -1.13 },
    { x: -83, z: -182, wait: 4, yaw: 1.9 },
  ],
  [
    { x: -93, z: -181, wait: 4, yaw: 1.2 },
    { x: -103, z: -174.5, wait: 5, yaw: -1.2 },
  ],
  [
    { x: -95.5, z: -163, wait: 6, yaw: -0.9 },
    { x: -91.5, z: -167, wait: 4, yaw: 1.6 },
  ],
  /* further down, before the lane: whoever shoots the first three has no bullet left for him */ [
    { x: -80.5, z: -181, wait: 5, yaw: -1 },
    { x: -73, z: -176.5, wait: 5, yaw: -1.6 },
  ],
];
/** The two with the list stand face to face in the middle of the street, until they have talked about it. */
const TALK: Stop[] = [
    { x: -99, z: -168.9, wait: 24, yaw: 2.18 },
    { x: -97, z: -170.3, wait: 23, yaw: -0.96 },
  ],
  /** seconds until they notice anything: they shoot a lock off first, and he sees what their rifles do */ LOCK = {
    x: -92,
    z: -160.5,
    up: 1.1,
    at: 0.9,
    shots: 5,
  },
  CALM = 4.5,
  /** metres to the lane from which the next men may be put there unseen */ NEXT = 22;
/** At the first go: he may make a mistake, but not two. What they shoot first is a warning, and whoever gets behind a cart then or keeps low has a chance; in the open they find their aim. */
const NEAR = 0.72,
  /** nearer, they would hit more often */ FIRST = { ...HOT, hit: 0.95, react: 0.95, harm: 0.72, near: NEAR, warn: 4.5, low: 0.4, cover: 0.35 },
  /** for somebody who has lost here */ SOFT = { ...KIND, hit: 0.75, near: NEAR, warn: 4.5, low: 0.35, cover: 0.25 };
const ANGRY = { ...MORE, lose: SAY.lose };
/** Four men with rifles search the shops, far enough from the engineer to shoot. Two aim at him at once, they go round his cover and search for him. */
export const patrol: Step = {
  id: 'patrol',
  back: async (m) => {
    at(m, AGAIN);
    (await begin(m)).dog.place(AGAIN.x - 1.5, AGAIN.z + 0.5);
    stalls(m);
    behind(m);
    arm(m);
    night(m).mend.least(1);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      P = g.player,
      kind = m.tries > 0,
      noise = new Noise(g),
      glow = new Glow(g),
      S = new Squad(m, noise, kind ? SOFT : FIRST);
    n.eyes.list = [];
    if (!gun(m)) arm(m);
    g.scene.add(glow.mesh);
    g.engine.adopt(glow.mesh);
    m.after(() => {
      noise.clear();
      glow.mesh.removeFromParent();
      glow.mesh.geometry.dispose();
    }, true);
    const talks = !heard(m, '6.6');
    ROUNDS.forEach((r, i) => {
      const { model, look } = rank('soldier', i + 2),
        k = new Man(S, model as Look, look, talks && TALK[i] ? [TALK[i], ...r] : [...r]);
      k.s.rest(true);
      S.men.push(k);
    });
    /* nobody walks up to a man with a rifle and beats him down */ hardy(m, S.men, kind);
    m.data.patrol = S;
    S.gloom = 0.8;
    S.reach = () => 70;
    const bare = () => gun(m)?.left === 0;
    /* four men, three bullets: Gorgak goes once more for who has none left */ wolfOn(m, night(m).dog, SEND, S, () => (kind ? 2 : 1) + +bare());
    const first = S.men[0],
      lock = on(m, LOCK, LOCK.up),
      lines: { a: V3; t: number }[] = [];
    goal(m, SAY.past);
    m.nearTo(on(m, LANE), LABEL.way);
    /* over the roofs, not on the men who stand before it; in a fight there is none */ const sign = () => m.mark('goal', on(m, LANE, 7), 'objective', LABEL.way);
    sign();
    m.tip = LOST;
    n.dog.heel();
    const list = new List(m, S);
    first.n.faceTo(lock);
    for (let i = 0; i < LOCK.shots; i++)
      soon(m, LOCK.at + i * 0.11, () => {
        const a = first.s.chest(V());
        g.audio.play('gun_auto', { pos: a });
        g.audio.play('ricochet', { pos: lock, vol: 0.6 });
        lines.push({ a, t: 0.07 });
      });
    if (talks) {
      const [a, b] = S.men;
      soon(m, LOCK.at + 0.9, () => !awake && a.n.faceTo(b.pos));
      /* the long stop only once */ soon(m, 45, () => [a, b].forEach((k) => k.round.shift()));
      void m
        .wait(2.3)
        .then(() => once(m, ['6.1', '6.2', '6.3', '6.4', '6.5', '6.6'], () => !S.angry && [a, b].every((k) => !k.down && !k.n.caught)))
        .then((all) => all && m.wait(1).then(() => once(m, ['6.7'], () => !S.angry)))
        .catch(() => {});
    }
    const looks = theirs(m);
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
    let was = 'past',
      found = false,
      calm = 0;
    await m.until((dt) => {
      if (!dt) return false;
      noise.update(dt);
      S.update(dt);
      looks();
      g.ui.meter(S.sus > 0.05 && !S.angry && P.state === 'foot' ? NAME.sees : null, S.sus, 1);
      const hot = S.angry;
      /* the goal itself says that they have seen him, no card beside it */ found = hot && (found || S.found);
      const now = hot ? (!found ? 'stir' : bare() ? 'bare' : 'lose') : S.alive.length ? 'past' : 'on';
      if (now !== was) {
        const before = was in ANGRY;
        was = now;
        if (hot !== before) {
          g.audio.music(hot ? 'chase' : 'tense');
          if (hot) {
            /* no more talk about lists */ g.ui.hush();
            g.ui.unmark('goal');
          } else sign();
        }
        goal(m, now in ANGRY ? ANGRY[now as keyof typeof ANGRY] : SAY[now as 'past' | 'on']);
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
    head(m, SAY.on, [P.position.clone(), LANE], LABEL.way);
    await m.until(() => near(m, LANE, 12));
  },
};
