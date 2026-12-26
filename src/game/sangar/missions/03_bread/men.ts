import type { Person } from '../../../../actors/person';
import type { Run, Step } from '../../../run';
import { flat } from '../../noise';
import type { Line } from '../../words';
import { arrive, boxes, chat, day, face, goal, near, on } from './common';
import { BARK, LOOK, MEET as BESIDE, MEN as STAND2, OFF, WHEELS } from './place';
import { LABEL, MEN, TEACH, TIP } from './words';
const { sin, cos } = Math;
/** Two men between him and the crates. He may fight with Gorgak or have him lure them away. When the guns of this story know a fight without shots, this is theirs. */
async function past(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!,
    men = d.hunters(STAND2);
  let open = false;
  g.audio.music('tense');
  men.forEach((n, i) => {
    g.ui.mark({ id: 'foe' + i, pos: () => n.position, kind: 'enemy', label: LABEL.hunter, near: 90 });
    g.interact.add({
      id: 'knock' + i,
      pos: () => n.position,
      r: 1.8,
      label: LABEL.knock,
      priority: 6,
      enabled: () => !n.down && !open && P.state === 'foot' && cos(n.yaw) * (P.position.z - n.position.z) + sin(n.yaw) * (P.position.x - n.position.x) < 0.2,
      run: () => {
        void P.play('punch_r', { upper: true });
        g.audio.play('thud', { pos: n.position });
        n.struck(999, P.position, true);
      },
    });
  });
  m.after(
    () =>
      men.forEach((_, i) => {
        g.ui.unmark('foe' + i);
        g.interact.remove('knock' + i);
      }),
    true,
  );
  goal(m, 'look');
  m.teach('scout', TEACH.look);
  m.tip = TIP;
  g.input.use = 'gun';
  const free = () => {
    if (g.input.use === 'gun') g.input.use = '';
  };
  m.after(free, true);
  let asked = false,
    seen = false;
  const alarm = (l?: Line) => {
    if (open) return;
    open = true;
    free();
    g.audio.music('chase');
    if (l) m.warn([l[0], l[1], l[2]]);
    goal(m, 'fight', { left: () => men.filter((n) => !n.down).length });
    g.ui.unmark('goal');
    for (const n of men) if (!n.down) n.faceTo(null);
  };
  /* they run to him from wherever they stand, and strike when they are there */ let step = 0;
  const rush = (dt: number) => {
    const now = (step -= dt) <= 0;
    if (now) step = 0.8;
    for (const n of up())
      if (!n.hostile) {
        if (flat(n.position, P.position) < 9) n.setHostile(true, { damage: 7, aggro: 70 });
        else if (now) void n.walkTo(P.position.x, P.position.z, { run: true, stop: 3 });
      }
    men.forEach((n, i) => {
      if (n.down) g.ui.unmark('foe' + i);
    });
  };
  m.on('npc:hit', ({ npc }) => {
    if (men.some((n) => (n as unknown) === npc)) alarm();
  });
  const spotted = (r = 9) =>
      men.some(
        (n) =>
          !n.down &&
          flat(n.position, P.position) < (P.crouching ? r * 0.45 : r) &&
          cos(n.yaw) * (P.position.z - n.position.z) + sin(n.yaw) * (P.position.x - n.position.x) > 0,
      ),
    up = () => men.filter((n) => !n.down),
    key = (k: string) => P.state === 'foot' && g.input.pressed(k);
  await m.until(() => {
    if (spotted()) alarm(MEN.seen);
    if (!asked && key('Digit1')) {
      asked = true;
      void P.play('point', { upper: true });
      void D.scout(...LOOK).then(() => (seen = true));
    }
    return open || up().length < 2 || seen || (asked && D.known.size > 1);
  });
  let way: 'none' | 'lure' | 'seize' = open ? 'seize' : 'none',
    t = 0,
    bit = false;
  if (!open) {
    m.did();
    chat(m, MEN.two);
    goal(m, 'choose');
  }
  const seize = async (first?: Person) => {
    bit = true;
    const q = first && !first.down ? first : up().sort((a, b) => flat(b.position, P.position) - flat(a.position, P.position))[0];
    if (q) await D.seize(q);
    D.heel();
  };
  await m.until((dt) => {
    if (way === 'none') {
      if (key('Digit2')) {
        way = 'lure';
        void P.play('point', { upper: true });
        chat(m, MEN.go);
        void D.lure(...BARK, OFF).then(() => D.heel());
      } else if (key('Digit3')) {
        way = 'seize';
        void P.play('point', { upper: true });
        chat(m, MEN.go);
        void seize().then(() => alarm());
      } else if (spotted()) alarm(MEN.seen);
    }
    if (way === 'lure' && !open) {
      const b = D.deed === 'lure' && flat(D.position, { x: BARK[0], z: BARK[1] }) < 2.5;
      if (b && t === 0) {
        t = 0.01;
      }
      if (t > 0) {
        t += dt;
        if (t > 0.9 && t - dt <= 0.9) {
          chat(m, MEN.bark);
          men.forEach((n, i) => {
            n.faceTo(null);
            void n.walkTo(BARK[0] + 2 + i * 1.6, BARK[1] - 1 + i, { run: true, stop: 1 }).then(() => n.faceTo(on(m, { x: BARK[0] - 8, z: BARK[1] - 2 }, 1.4)));
          });
        }
        if (t > 5 && t - dt <= 5) {
          chat(m, MEN.away);
          goal(m, 'slip');
          m.mark('goal', on(m, WHEELS), 'objective', LABEL.wheels, true);
        }
        if (t > 5 && spotted(6)) alarm(MEN.seen);
        if (t > 5 && near(m, WHEELS, 4)) return true;
      }
    }
    if (open) {
      rush(dt);
      way = 'seize';
      if (!bit) {
        t += dt;
        if (t > 1) void seize();
      }
    }
    return !up().length;
  });
  m.did();
  if (!up().length) {
    D.heel();
    await m.wait(1);
    chat(m, MEN.down);
  }
  g.audio.music('explore');
  (m.data.keep ??= {}).fought = way === 'seize';
}
export const men: Step = {
  id: 'men',
  back: async (m) => {
    await arrive(m, { ...BESIDE, yaw: face(BESIDE, STAND2[0]) });
    await day(m).wolf({ x: BESIDE.x - 1.4, z: BESIDE.z + 0.6, yaw: 1 });
    boxes(m);
  },
  enter: past,
};
