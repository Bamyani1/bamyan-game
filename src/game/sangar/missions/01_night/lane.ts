import type { Run, Step } from '../../../run';
import { combat } from '../../../../combat';
import { letGo } from '../../hold';
import { flat } from '../../noise';
import { LANE, MEN } from './place';
import { LABEL } from './words';
import { arm, gun, Unaware } from './gun';
import { BLIND, LAMP, SIGHT, SIGHT_AGAIN } from './street_place';
import { KEYS, LOST, MEN_SAY, NAME, SAY } from './street_words';
import { at, begin, chat, goal, near, night, SLUNG, soon, type Guard } from './night';
/** The two men at the gate. They must not shoot: a bullet, a blow or a look at him, and they come with their hands. */
async function fight(m: Run, men: Guard[]) {
  const n = night(m),
    g = m.g,
    P = g.player,
    lamp = n.lights.add(LAMP);
  m.data.lamp = lamp;
  let open = false,
    heard = false;
  const start = () => {
    n.eyes.hot = n.eyes.ear = 0;
    g.ui.meter(null);
    if (open) return;
    open = true;
    g.audio.music('chase');
    g.ui.hush();
    chat(m, MEN_SAY.who);
    goal(m, SAY.men);
    g.ui.unmark('goal');
    for (const q of men)
      if (!q.n.down) {
        q.n.act = null;
        letGo(q.n.rig);
        q.n.held = { o: q.gun, k: 'Spine2', off: SLUNG };
        q.n.faceTo(null);
        q.n.setHostile(true, { damage: 9, aggro: 60 });
      }
  };
  /** They go to where the shot came from, one straight and one from the side. */
  const search = () => {
    const x = P.position.x,
      z = P.position.z;
    men.forEach((q, i) => {
      const { x: a, z: b } = q.n.position,
        l = Math.hypot(x - a, z - b) || 1,
        s = i ? 3 : 0;
      q.way = [
        { x: a, z: b },
        { x: x + ((z - b) / l) * s, z: z - ((x - a) / l) * s },
        { x: (x + a) / 2, z: (z + b) / 2 },
      ];
      q.i = 0;
      q.t = 0.6 + i * 1.6;
    });
  };
  /* the fire beside the house has burnt low, or it would never be dark here */ const ember = n.fires.list.find((f) => flat(f.at, lamp.pos) < 7);
  m.each((dt) => ember && (ember.k += ((lamp.cut ? 0.12 : 0.4) - ember.k) * Math.min(1, dt * 1.5)));
  m.after(() => ember && (ember.k = 1), true);
  n.eyes.onFound = start;
  n.lights.onFound = start;
  n.lights.onCut = () => {
    n.eyes.list.forEach((e) => (e.far = BLIND));
    if (open) return;
    g.ui.hush();
    chat(m, MEN_SAY.dark, MEN_SAY.look);
    goal(m, SAY.dark);
    g.ui.unmark('goal');
    search();
  };
  m.after(() => {
    n.eyes.onFound = n.lights.onFound = n.lights.onCut = () => {};
    /* from now on it is the truck of the next step */ m.cars.delete(LAMP.id);
    m.cars.set('taken', lamp.car);
  }, true);
  m.mark('goal', () => lamp.lens, 'objective', NAME.lamp);
  m.after(
    combat(g).onNoise((_, _loud, by) => {
      if (by !== combat(g).me || open) return;
      if (!heard && !lamp.cut) chat(m, MEN_SAY.shot);
      heard = true;
      search();
    }),
    true,
  );
  m.on('npc:hit', ({ npc }) => {
    if (men.some((q) => (q.n as unknown) === npc)) start();
  });
  men.forEach((q, i) => void new Unaware(m, 'gate' + i, q.n));
  men.forEach((q, i) => {
    const id = 'knock' + i,
      off = () => g.interact.remove(id);
    g.interact.add({
      id,
      pos: () => q.n.position,
      r: 1.8,
      label: LABEL.knock,
      priority: 6,
      enabled: () =>
        !q.n.down &&
        !q.n.hostile &&
        P.state === 'foot' &&
        Math.cos(q.n.yaw) * (P.position.z - q.n.position.z) + Math.sin(q.n.yaw) * (P.position.x - q.n.position.x) < 0.2,
      run: () => {
        void P.play('punch_r', { upper: true });
        g.audio.play('thud', { pos: q.n.position });
        q.n.struck(999, P.position, true);
      },
    });
    m.after(off, true);
  });
  let dog: Guard | null = null,
    t = 0;
  await m.until((dt) => {
    const up = men.filter((q) => !q.n.down);
    if (!up.length) return true;
    if (up.length < men.length) start();
    if (open) t += dt;
    if (open && !dog && t > (up.length > 1 ? 1.2 : 4.5)) {
      dog = up.length > 1 ? up.sort((a, b) => flat(b.n.position, P.position) - flat(a.n.position, P.position))[0] : up[0];
      const q = dog;
      void n.dog.seize(q.n).then(() => n.dog.heel());
      chat(m, MEN_SAY.dog);
    }
    return false;
  });
  g.ui.meter(null);
  n.dog.heel();
  await m.wait(0.8);
}
export const gate: Step = {
  id: 'gate',
  back: async (m) => {
    at(m, LANE);
    (await begin(m)).dog.place(LANE.x - 1.5, LANE.z - 1);
    arm(m);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g;
    n.folk.clear();
    n.eyes.list = [];
    if (!gun(m)) arm(m);
    const men = MEN.map((q, i) => n.guard('gate' + i, i, [q], m.tries > 1 ? SIGHT_AGAIN : SIGHT)),
      calm = () => !men.some((q) => q.n.hostile);
    goal(m, SAY.lamp);
    m.tip = LOST.gate;
    m.teach('lamp', KEYS.lamp, { when: () => calm() && !!gun(m)?.out && !(m.data.lamp as { cut: boolean })?.cut, done: () => (gun(m)?.shots ?? 1) > 0 });
    m.teach('behind', KEYS.behind, { when: calm, done: () => g.player.crouching && men.some((q) => near(m, q.n.position, 5)) });
    m.teach('hit', KEYS.hit, { when: () => !gun(m)?.out && men.some((q) => q.n.hostile && !q.n.down) });
    g.audio.music('tense');
    soon(m, 0.8, () => calm() && chat(m, MEN_SAY.order, MEN_SAY.tired));
    await fight(m, men);
  },
};
