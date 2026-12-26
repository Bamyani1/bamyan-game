import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { DARK, type Keep } from '../../night';
import { begin, dusk, night, tip } from './common';
import { HALF, POST, ROOFS } from './place';
import { DO, NOTE, STUCK, TEACH, WAY } from './words';
/** In front of the door his friend went up by. */
const doorstep = (m: Run) => {
  const q = ROOFS[(m.data.keep as Keep).roof ?? 'low'];
  m.put({ x: q.door[0], z: q.door[1], y: m.g.world.floorAt(...q.door), yaw: 1.7 });
};
/** The road to the post, as far as `x` (then nobody may be after him) or to the hut itself. Unseen he has time for the book there; hunted he still gets to the crate. */
async function road(m: Run, x = 1e9) {
  const g = m.g,
    P = g.player,
    n = night(m),
    at = (q: { x: number; z: number }) => V(q.x, g.world.floorAt(q.x, q.z), q.z),
    p = at(POST),
    half = at(HALF),
    dark = DARK.map(at),
    first = x < 1e9,
    near = () => flat(P.position, p) < 34;
  let was = '',
    on = false,
    past = !first;
  tip(m, n);
  /* the checkpoint in steps: into the dark, wait, on to the next dark place, wait, and past the guard */ const step = () => {
    const d = n.dark;
    on = d.i < 2 && (d.open || (on && !d.at && P.position.x > dark[d.i].x - 3));
    return n.squad.angry ? 7 : d.i > 1 ? (n.squad.men.some((q) => q.no === 0 && !q.down) ? 5 : 6) : d.i * 3 + (on ? 2 : d.at ? 1 : 0);
  };
  const show = () => {
    /* hunted he cannot stay at the generator: there the way goes on to the post */ past =
      !first || (n.squad.angry && (past || flat(P.position, half) < 12 || P.position.x > x));
    const c = 3 - n.lights.live.length,
      i = step(),
      k = past ? `${c}${near()}` : `part ${i}`;
    if (k === was) return;
    if (/part [0-2]/.test(was) && i > 2 && i < 7) m.did();
    was = k;
    if (past) {
      m.goal(...NOTE.goal(c, near()), { way: false, nudge: STUCK.post });
      return m.mark('goal', p, 'objective', DO.post, true);
    }
    const [title, how] = WAY[i];
    m.goal(title, how, { way: false, nudge: STUCK.past[i < 3 ? 0 : i < 7 ? 1 : 2] });
    m.mark('goal', i > 4 ? half : dark[i < 2 ? 0 : 1], 'objective', i > 4 ? DO.past : i < 2 ? DO.hide : DO.bags, true);
  };
  show();
  m.each(show);
  const calm = () => P.state === 'foot' && !n.squad.angry;
  m.teach('creep', TEACH.creep, { when: calm, done: () => P.crouching });
  let inside = 0;
  m.each((dt) => {
    if (n.noise.cover && P.crouching) inside += dt;
  });
  m.teach('noise', TEACH.noise, { when: () => calm() && P.crouching && !!n.noise.cover, done: () => inside > 7 });
  m.teach('dark', TEACH.dark, { when: () => calm() && !n.orders.no('dark') && n.lights.live.some((l) => flat(l.pos, P.position) < 45) });
  m.teach('stone', TEACH.stone, { when: () => calm() && n.squad.alive.some((q) => flat(q.pos, P.position) < 24) });
  await m.until(() => {
    const d = flat(P.position, p),
      hot = n.squad.angry;
    if (n.lights.live.some((l) => flat(l.pos, P.position) < 13)) n.once('cable', () => g.ui.toast(...NOTE.cable));
    if (P.state !== 'foot') return false;
    if (P.position.x > x && !hot) return true;
    return d < 5.5 && (hot || !n.squad.alive.some((q) => flat(q.pos, p) < 11 && q.mind !== 'look'));
  });
}
export const cross: Step = {
  id: 'cross',
  back: (m) => {
    dusk(m);
    if (!m.data.tak) {
      begin(m);
      doorstep(m);
    }
  },
  enter: (m) => road(m, 124),
};
export const half: Step = {
  id: 'half',
  back: (m) => {
    dusk(m);
    if (!m.data.tak) {
      const low = (m.data.keep as Keep | undefined)?.roof !== 'tall';
      begin(m, true, low ? HALF : undefined);
      if (low) m.put({ x: HALF.x, z: HALF.z, y: m.g.world.floorAt(HALF.x, HALF.z), yaw: 1.7 });
      else doorstep(m);
    }
  },
  enter: (m) => road(m),
};
