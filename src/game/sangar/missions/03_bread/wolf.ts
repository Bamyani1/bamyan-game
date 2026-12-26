import { Ear } from '../../../chapter2/night';
import type { Run, Step } from '../../../run';
import { crust } from '../../pieces/trail';
import { arrive, boxes, chat, day, face, goal, lay, near, on, say, spot } from './common';
import { MEET as BESIDE, MEN as STAND2, MOUTH, NEAR, WOLF } from './place';
import { CALL, LABEL, MEET, TEACH } from './words';
const { sin, cos } = Math;
/** He calls, stands still and hears where Gorgak is. */
async function call(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = await d.wolf(WOLF),
    ear = new Ear(m);
  void D.stay(WOLF.x, WOLF.z, WOLF.yaw, 'lie');
  goal(m, 'call');
  m.teach('call', TEACH.call);
  let cool = 0,
    wait = -1,
    moved = false,
    heard = false,
    idle = 0;
  await m.until((dt) => {
    const v = Math.hypot(P.velocity.x, P.velocity.z);
    cool -= dt;
    if (g.input.pressed('KeyH') && cool <= 0 && P.state === 'foot') {
      cool = 4;
      wait = 2.6;
      moved = false;
      idle = 0;
      chat(m, CALL.shout);
      g.audio.play('whistle', { pos: P.position, vol: 0.7 });
      void P.play('wave', { upper: true });
    }
    if (wait > 0) {
      if (v > 0.6 && wait < 1.7) moved = true;
      if ((wait -= dt) <= 0) {
        if (moved) chat(m, CALL.still);
        else {
          heard = true;
          D.act('howl');
          ear.show(face(P.position, D.position), 0.3, 4);
        }
      }
    } else if ((idle += dt) > 12) {
      idle = 0;
      D.act('howl');
      ear.show(face(P.position, D.position), 0.3, 3);
    }
    return heard;
  });
  m.did();
  await m.wait(1.6);
  chat(m, CALL.there);
  goal(m, 'come');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf, true);
  await m.until(() => near(m, D.position, 5));
}
/** The bread, and the two are together again. */
async function meet(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!;
  let gave = false;
  goal(m, 'give');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf);
  g.interact.add({
    id: 'bread',
    pos: () => D.position,
    r: 2.8,
    label: LABEL.bread,
    priority: 9,
    enabled: () => !gave && P.state === 'foot',
    run: () => {
      gave = true;
    },
  });
  m.after(() => g.interact.remove('bread'), true);
  await m.until(() => gave);
  m.did();
  g.ui.unmark('goal');
  g.interact.remove('bread');
  m.goal(null);
  P.crouching = false;
  P.setControl(false);
  const a = on(m, WOLF),
    b = { ...BESIDE, yaw: face(BESIDE, WOLF) },
    food = { x: a.x + sin(WOLF.yaw) * 0.72, z: a.z + cos(WOLF.yaw) * 0.72 };
  P.teleport(b.x, b.z, b.yaw, g.world.floorAt(b.x, b.z));
  D.place(WOLF.x, WOLF.z, WOLF.yaw);
  D.freeze(true);
  const loaf = crust();
  void P.play('pickup');
  g.audio.play('cloth', { pos: P.position, vol: 0.6 });
  const both =
      (dur = 6) =>
      () =>
        m.shot(() => a.clone().lerp(P.position, 0.5), b.yaw + Math.PI / 2, { az: 0.35, d: 3.3, h: 1.05, look: 0.75, fov: 42, dur }),
    wolf = () => m.shot(() => D.position, WOLF.yaw, { az: 0.55, d: 2.1, h: 0.75, look: 0.55, fov: 38 }),
    him = () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 1.9, h: 1.3, look: 1.2, fov: 38 });
  await m.scene([
    say(MEET.hello, {
      cam: both(),
      do: () => {
        lay(m, loaf, food, 0.02);
        D.body.do('sniff');
      },
    }),
    say(MEET.leg, {
      cam: wolf,
      do: () => {
        D.body.do('tug');
        g.audio.play('bite', { pos: D.position });
        void P.play('squat', { loop: true });
      },
    }),
    say(MEET.why, {
      cam: him,
      do: () => {
        loaf.visible = false;
        D.look(P.position.clone().setY(P.position.y + 0.9), 5);
      },
    }),
    {
      cam: wolf,
      secs: 2.6,
      do: () => {
        D.look(on(m, STAND2[0], 1), 6);
        D.act('growl');
      },
    },
  ]);
  void P.play(null);
  const y = face(BESIDE, STAND2[0]);
  m.put(spot(m, { ...BESIDE, yaw: y }));
  /* at his left hand, not between him and the camera */ D.place(BESIDE.x + cos(y) * 1.3 + sin(y) * 0.6, BESIDE.z - sin(y) * 1.3 + cos(y) * 0.6, y);
  D.freeze(false);
  D.heel();
}
export const howl: Step = {
  id: 'call',
  back: (m) => arrive(m, MOUTH),
  enter: async (m) => {
    boxes(m);
    await call(m);
  },
};
export const bread: Step = {
  id: 'bread',
  back: async (m) => {
    await arrive(m, NEAR);
    boxes(m);
    void (await day(m).wolf(WOLF)).stay(WOLF.x, WOLF.z, WOLF.yaw, 'lie');
  },
  enter: meet,
};
