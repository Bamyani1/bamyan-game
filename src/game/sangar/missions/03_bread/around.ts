import type { CameraShot } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { arrive, day, kept, near, on } from './common';
import { GOAL, PASS_SIGN, TAKEN, TEACH, TIP } from './around_words';
import { Hunters } from './hunters';
import { CREST, PASS, TRUCK } from './place';
import { beat, say, tell } from './say';
/** m from the pass at which they are through, and how near Gorgak has to be then */
const THERE = 4,
  WITH = 14,
  /** s until the fog has slid away, at first and when he comes back */ LIFT = [7.5, 1.5];
/** Which way the pass lies. */
const AHEAD = Math.atan2(PASS.x - CREST.x, PASS.z - CREST.z);
/** Over their two backs along the bare top, and then with a long lens at the men who stand there one behind the other. */
function views(m: Run): [CameraShot, CameraShot] {
  const y = m.g.world.floorAt(CREST.x, CREST.z),
    eye: [number, number, number] = [CREST.x + Math.sin(AHEAD) * 1.6, y + 1.7, CREST.z + Math.cos(AHEAD) * 1.6];
  return [
    m.shot(on(m, CREST), AHEAD + Math.PI, { az: 0.16, to: 0.05, d: 5.6, push: 0.7, h: 2.3, look: 1.15, fov: 48, dur: 4.8 }),
    { from: eye, look: [-2776.5, 54.4, -82], fov: 24, fovTo: 21, dur: 3.4, ease: 'linear' },
  ];
}
/** The fog slides off the hill and they stand among the men. From rock to rock to the pass; Gorgak goes where Arman points. */
export const around: Step = {
  id: 'around',
  back: async (m) => {
    await arrive(m, CREST);
    const d = day(m);
    d.fog.at(14);
    (await d.wolf({ x: CREST.x + 1.2, z: CREST.z + 0.6, yaw: CREST.yaw })).heel();
  },
  enter: async (m) => {
    const g = m.g,
      d = day(m),
      D = d.dog!,
      P = g.player;
    P.teleport(P.position.x, P.position.z, AHEAD, P.position.y);
    d.together(true);
    D.lame = 0.35;
    m.tip = TIP;
    let hangs = false;
    const pass = on(m, PASS, 1),
      go = () => {
        m.goal(...GOAL.pass);
        m.mark('pass', pass, 'objective', PASS_SIGN);
      },
      H = new Hunters(m, D, (k) => {
        hangs = k === 'caught';
        if (k === 'gone') return m.fail(...TAKEN);
        if (!hangs) return go();
        m.goal(...GOAL.net);
        g.ui.mark({ id: 'pass', pos: () => D.position, kind: 'objective' });
      });
    m.data.hill = H;
    m.after(() => g.ui.unmark('pass'), true);
    d.fog.lift(LIFT[m.tries ? 1 : 0]);
    if (!m.tries) {
      const [over, men] = views(m);
      await m.scene([{ cam: over, secs: 4.6 }, beat(m, kept(m).ravine ? 'm3-93' : 'm3-92', { cam: men })]);
    }
    await m.guard(d.fog.gone);
    H.begin();
    go();
    m.teach('low', ['Crouch: they see you later'], { done: () => P.crouching });
    m.teach('send', TEACH.send, { when: () => H.pal.free, done: () => H.pal.sent > 0 });
    m.teach('near', TEACH.near, { when: () => H.S.angry && H.pal.shield });
    let music = false,
      alone = false;
    m.each(() => {
      if (H.S.angry !== music) g.audio.music((music = H.S.angry) ? 'chase' : null);
      if (!alone && !H.S.alive.length) {
        alone = true;
        say(m, 'm3-110', { at: H.S.men.at(-1)!.pos.clone() });
        say(m, 'm3-112', { at: H.S.men.at(-1)!.pos.clone() });
      }
    });
    await m.until(() => near(m, PASS, THERE) && !hangs && !H.pal.order && !H.pal.held && flat(D.position, P.position) < WITH);
    m.did();
    g.audio.music(null);
    g.ui.unmark('pass');
    const k = H.nearest();
    H.pal.end();
    H.leave();
    if (k) {
      const mouth = () => (k.n.rig ? k.n.rig.bone('Head', V()) : k.pos);
      await tell(m, 'm3-110', { at: mouth });
      await tell(m, 'm3-111', { at: mouth });
      await tell(m, 'm3-112', { at: mouth });
      say(m, 'm3-113', { at: mouth });
    }
    await m.wait(k ? 2.2 : 0.8);
    /* behind the hill, so that he turns that way */ const l = flat(P.position, TRUCK);
    g.audio.play('starter', {
      pos: V(P.position.x + ((TRUCK.x - P.position.x) / l) * 14, P.position.y, P.position.z + ((TRUCK.z - P.position.z) / l) * 14),
      vol: 0.8,
    });
    await m.wait(1.4);
    await tell(m, 'm3-114');
  },
};
