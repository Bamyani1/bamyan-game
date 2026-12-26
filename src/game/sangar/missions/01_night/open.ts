import { phone, raise } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import type { Hero } from '../../../../actors/player';
import { crust } from '../../pieces/trail';
import type { Line } from '../../words';
import { about, at, begin, chat, goal, head, later, near, night, on, show, soon } from './night';
import { Below, GLADE, LAMP, MEN, Offer, OUTSIDE, STEP, TO_BANK, TO_NOOK, TO_WEST, Valley, Wash, YardRadio } from './open_place';
import { PURPOSE } from './words';
import { ALONE_SAY, BRIDGE, CALL, CAVES, GOAL, HALT, LABEL, PASSED, TEACH, TIP, YARD } from './open_words';
import { Neighbours, Son, spray } from './open_signs';
import { Convoy } from './open_trucks';
import { BANK, BARK, CORNER, EDGE, GATEWAY, NOOK, RIDGE, SHORE, UPHILL, WEST } from './place';
/** Bread for Gorgak, in the light of the lamp. He keeps his hands and his feet: no scene. */
async function bread(m: Run, set: YardRadio) {
  const g = m.g,
    P = g.player,
    D = (await begin(m, false)).dog;
  let gave = false;
  goal(m, GOAL.bread);
  m.mark('goal', () => D.position, 'objective', LABEL.wolf);
  m.teach('walk', TEACH.walk, { done: () => flat(P.velocity, V()) > 0.8 });
  g.interact.add({
    id: 'bread',
    pos: () => D.position,
    r: 2.6,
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
  g.interact.remove('bread');
  m.goal(null);
  m.g.ui.unmark('goal');
  /* he needn't do anything for it: it talks while Gorgak eats */ show(m, set.p);
  const loaf = crust(),
    hand = new Offer(P as Hero, loaf);
  m.after(() => {
    hand.end();
    loaf.removeFromParent();
  });
  g.engine.adopt(loaf);
  chat(m, YARD.slow);
  await m.wait(0.5);
  /* he may walk about meanwhile; if Gorgak can't get to the hand, he has it all the same */ await m.guard(Promise.race([D.feed(hand.at), m.wait(9)]));
  g.audio.play('wolf_eat', { pos: D.position });
  hand.down();
  loaf.removeFromParent();
}
export const wake: Step = {
  id: 'wake',
  back: async (m) => {
    m.put('home');
    await begin(m, false);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = await begin(m, false),
      h = P.position.clone(),
      D = n.dog,
      spot = on(m, { x: h.x + 2.2, z: h.z + 1.8 }),
      valley = new Valley(m),
      set = new YardRadio(m, V(h.x + STEP.x, h.y, h.z + STEP.z)),
      others = new Neighbours(m);
    D.place(spot.x, spot.z, Math.atan2(h.x - spot.x, h.z - spot.z));
    void D.stay(spot.x, spot.z, undefined, 'sit');
    g.audio.music(null);
    await bread(m, set);
    /* every radio at once */ set.stop();
    others.stop();
    await m.wait(0.4);
    chat(m, YARD.law);
    await m.wait(2.6);
    g.audio.play('lamp_switch', { pos: set.p });
    /* his is off, and it goes on all the same */ await m.wait(0.7);
    others.crack();
    chat(m, YARD.all);
    await m.wait(2.8);
    const far = V(-200, 0, -240);
    D.body.rest = 'stand';
    D.look(on(m, far, 20), 8);
    await m.wait(0.7);
    D.act('growl');
    chat(m, YARD.what);
    goal(m, GOAL.look);
    m.mark('goal', on(m, GATEWAY), 'objective', LABEL.yard);
    await m.wait(1.2);
    D.heel();
    await m.until(() => near(m, GATEWAY, 6));
    /* the picture of this night: the valley goes dark, quarter by quarter, and their lights come down into it */ g.audio.music('tense');
    n.busy = true;
    const out = (i: number) =>
      soon(m, 0.9 + i * 0.85, () => {
        valley.out();
        g.audio.play('power_off', { vol: 0.35 + i * 0.12 });
      });
    for (let i = 0; i < 5; i++) out(i);
    soon(m, 6.6, () => valley.sign());
    soon(m, 4.6, () => {
      valley.start(230);
      g.audio.play('horn_truck', { pos: on(m, { x: -260, z: 140 }, 2), vol: 0.6 });
    });
    await m.scene([
      {
        secs: 6.2,
        cam: VIEW(h.y),
        do: () => {
          at(m, OUTSIDE);
          D.place(OUTSIDE.x - 0.5, OUTSIDE.z - 1.8, OUTSIDE.yaw);
          D.freeze(true);
        },
      },
      { secs: 3.4, do: () => chat(m, YARD.trucks) },
      { secs: 2, do: () => chat(m, YARD.roof) },
    ]);
    n.busy = false;
    D.freeze(false);
    D.heel();
    P.camera.yaw = OUTSIDE.yaw;
    P.camera.pitch = -0.12;
    let said = false,
      since = 0;
    const son = new Son(m, CAVES);
    head(m, GOAL.down, [GATEWAY, CORNER, EDGE, GLADE, ...TO_WEST, WEST, ...TO_NOOK], LABEL.road);
    n.folk.start(UPHILL);
    m.teach('map', TEACH.map, { done: () => g.input.pressed('KeyM') || g.time > (since ||= g.time) + 12 });
    m.teach('run', TEACH.run, { done: () => flat(P.velocity, V()) > 4 });
    await m.wait(0.8);
    const call = raise(P, phone());
    g.audio.play('phone_ring', { vol: 0.6 });
    m.after(() => call.end());
    void (async () => {
      const speak = (l: Line) => g.ui.say(l[0], l[1], l[2], l[3]);
      await m.wait(0.9);
      call.up(1e9);
      await speak(CALL.gate);
      /* on their door, through the telephone */ for (let i = 0; i < 3; i++) {
        g.audio.play('door_wood_blows', { vol: 0.55, rate: 0.92 });
        await m.wait(0.55);
      }
      await m.wait(0.3);
      await speak(CALL.calm);
      await speak(CALL.open);
      if (m.over) return;
      g.audio.play('line_dead', { vol: 0.7 });
      about(m, PURPOSE.both);
      /* now he knows what for */ if (m.mission.steps[m.step] === wake)
        goal(
          m,
          GOAL.run,
          m.data.way.map((p: { x: number; z: number }) => [p.x, p.z]),
        );
      await m.wait(0.5);
      call.down();
      said = true;
      son.come(m.data.way);
    })().catch(() => {});
    /* anywhere at the lower edge of the plain: nothing in the picture tells him one point of it */ await m.until(
      () => near(m, RIDGE, 18) || P.position.x + P.position.z > RIDGE.x + RIDGE.z,
    );
    await m.until(() => said);
    await m.until(() => son.met);
    await m.wait(0.6);
    valley.clear();
  },
};
/** Over the wall of the yard, down into the valley and up to the edge of the plain behind it. */
const VIEW = (y: number) => ({
  from: [-643, y + 5, -581] as [number, number, number],
  to: [-642, y + 9, -580] as [number, number, number],
  look: [-209, y + 6, -166] as [number, number, number],
  fov: 31,
  dur: 11.6,
  ease: 'linear' as const,
});
/** The middle of the main road beside the corner where he lies. */
const ROADSIDE_X = -305,
  /** east of it he stands in the open before the trucks */ ROAD_EDGE = -311.5;
export const road: Step = {
  id: 'road',
  back: async (m) => {
    at(m, WEST);
    await begin(m);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      P = g.player,
      D = n.dog;
    n.dark();
    if (!near(m, WEST, 20))
      await later(m, () => {
        n.folk.clear();
        at(m, WEST);
        D.place(WEST.x - 2, WEST.z - 1, WEST.yaw);
      });
    n.column.splice(0).forEach((v) => {
      m.cars.delete(v.id);
      v.remove();
    });
    n.eyes.list = [];
    head(m, GOAL.corner, [WEST, ...TO_NOOK], LABEL.road);
    await m.until(() => near(m, TO_NOOK.at(-1)!, 7) || (P.position.x > NOOK.x - 3 && P.position.z > -185));
    const wash = new Wash(m);
    n.roll(5, 404, 9);
    const line = new Convoy(m);
    let halted = false;
    goal(m, GOAL.trucks);
    m.tip = TIP.trucks;
    D.heel();
    n.growl(on(m, { x: -306, z: -200 }));
    m.mark('goal', on(m, NOOK), 'objective', LABEL.corner, 'here');
    let t = 0,
      shook = 0,
      there = false,
      gone = -1,
      ahead = 0,
      hit = 0,
      down = 0;
    /* down in truth, not only on the way */ m.teach('crouch', TEACH.down, {
      when: () => there,
      done: () => !!(down = P.crouching ? down || g.time : 0) && g.time > down + 0.6,
    });
    const far = g.audio.loop('trucks_far', { pos: on(m, NOOK, 1), vol: 0 }),
      came = new Set<string>();
    m.after(() => far.stop(1.5), true);
    await m.until((dt) => {
      t += dt;
      const v = n.column.reduce<(typeof n.column)[0] | null>((a, b) => (!a || flat(b.position, P.position) < flat(a.position, P.position) ? b : a), null);
      wash.update(n.column);
      if (!there && near(m, NOOK, 3)) {
        there = true;
        void D.stay(NOOK.x - 0.9, NOOK.z + 0.35, 1.7).catch(() => {});
        /* he has found it: from now on he looks at the trucks */ m.mark('goal', on(m, NOOK), 'objective', LABEL.corner);
      }
      const past = n.column.filter((q) => q.position.z > NOOK.z + 6).length;
      if (there && !halted) {
        halted = true;
        void line.stop().catch(() => {});
      }
      if (there && !ahead && !line.stands && past !== gone) goal(m, [GOAL.trucks[0], PASSED((gone = past), n.column.length), GOAL.trucks[2]]);
      if (v) far.set({ pos: v.position, vol: Math.min(0.7, t * 0.2) });
      /* the sound of one passing is loudest 2.6 s after it began */ for (const q of n.column)
        if (!came.has(q.id) && (NOOK.z - q.position.z) / 9 < 2.6) {
          came.add(q.id);
          g.audio.play('truck_pass', { pos: on(m, { x: ROADSIDE_X, z: NOOK.z }, 1) });
        }
      if ((shook -= dt) <= 0) {
        shook = 0.22;
        /* the ground shakes with each of them */ const d = Math.min(99, ...n.column.map((v) => flat(v.position, P.position)));
        if (d < 34) P.camera.shake(0.05 * (1 - d / 34) + 0.008, 0.3);
      }
      if (line.stands) gone = -1;
      /* out on the road before them, or beyond it: they see him from the trucks */ const last = n.column.at(-1),
        open = P.position.x > ROAD_EDGE && !!last && last.position.z < NOOK.z + 16 && P.state === 'foot';
      if (open && !ahead) {
        m.warn(HALT.road);
        goal(m, GOAL.off);
        gone = -1;
      }
      ahead = open ? ahead + dt : 0;
      if (ahead > ALONE.warn / 2 && (hit -= dt) <= 0 && v) {
        hit = ALONE.every;
        n.eyes.raise();
        g.audio.play('gun_auto', { pos: v.position });
        P.damage(ALONE.takes, v.position);
      }
      return t > 75 || (!line.stands && (!halted || line.done) && t > 6 && n.column.every((v) => v.position.z > NOOK.z + 16));
    });
    D.heel();
    head(m, GOAL.road, [NOOK, ...TO_BANK, BANK], LABEL.bank);
    /* or along the road, until the lamp on the bridge is before him */ await m.until(() => near(m, BANK, 5) || near(m, LAMP, 46));
  },
};
/** The river runs from north-west to south-east here. In its water, or on the ground beyond it, he has gone over. */
const over = (P: { wade?: boolean; position: { x: number; z: number } }) => {
  const k = P.position.x + P.position.z;
  return k > -336 || (!!P.wade && k > -360);
};
/** Seconds the light needs to come round to him when he goes alone, and seconds between two hits from then on. */
const ALONE = { warn: 2.2, every: 0.35, takes: 22 };
/** x and z together in the middle of the water; and where Gorgak has run to, out of the light. */
const MIDDLE = -350,
  FAR = { x: -312, z: -128 };
/** Gorgak comes out of the river behind him and shakes all of it over him. */
async function wet(m: Run) {
  const D = night(m).dog,
    P = m.g.player.position;
  let t = 0,
    came = false;
  D.place(SHORE.x - 7, SHORE.z - 6);
  void D.goTo(P.x - 0.9, P.z - 0.7, { run: true, stop: 1.1 }).then(() => (came = true));
  await m.until((dt) => (t += dt) > 4 || came || near(m, D.position, 1.6));
  D.act('shake');
  spray(m, () => D.position);
  for (let i = 0; i < 4; i++) soon(m, i * 0.2, () => m.g.audio.play('step_water', { pos: D.position, vol: 0.5, rate: 1.5 + i * 0.1 }));
  await m.wait(1);
  chat(m, BRIDGE.thanks);
  await m.wait(1.4);
  D.heel();
}
/** Only Gorgak's bark draws the light from the water. Whoever goes without it, above the bridge or below, is found and shot. */
export const river: Step = {
  id: 'river',
  back: async (m) => {
    at(m, BANK);
    (await begin(m)).dog.place(BANK.x - 1.5, BANK.z - 1);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      P = g.player,
      D = n.dog,
      lamp = (n.lamp = n.lights.add(LAMP)),
      men = MEN.map((way, i) => n.guard('bridge' + i, i, way, 15));
    new Below(m);
    D.heel();
    /* once found he is shot at from the bridge for as long as he stands in the light */ const beam = {
      at: () => (lamp.lit && n.eyes.hot > 0 ? lamp.pos : null),
      yaw: () => lamp.yaw,
      half: 0.22,
      far: 64,
      up: 2,
    };
    n.eyes.list.push(beam);
    m.after(() => (n.eyes.list = n.eyes.list.filter((e) => e !== beam)), true);
    goal(m, GOAL.river);
    m.tip = TIP.river;
    m.mark('goal', on(m, LAMP, 2), 'objective', LABEL.light);
    chat(m, BRIDGE.sock, BRIDGE.stand, BRIDGE.see);
    show(m, on(m, LAMP, 1.5));
    n.barked = false;
    let sent = false,
      told = false,
      heard = 0,
      alone = 0,
      hit = 0;
    let shot = false,
      back = false;
    /* one shot from the bridge, and nothing after it: he stands still in the water until he hears him */ const hush = async () => {
      const q = on(m, { x: BARK[0], z: BARK[1] }, 1);
      n.lamp?.turn(q, 40);
      g.audio.music(null);
      g.audio.play('gun_rifle', { pos: lamp.pos });
      D.place(FAR.x, FAR.z, 0);
      void D.stay(FAR.x, FAR.z, 0).catch(() => {});
      goal(m, GOAL.shot);
      P.setControl(false);
      await m.wait(3.6);
      for (let i = 0; i < 2; i++) {
        g.audio.play('wolf_bark', { pos: on(m, FAR, 1), vol: 1.6 });
        await m.wait(0.7);
      }
      P.setControl(true);
      back = true;
      g.audio.music('tense');
      goal(m, GOAL.shallow);
    };
    m.after(() => P.setControl(true), true);
    const went = [false, false];
    /* the two on the bridge: each stands a while at the end of it and a while over the water, and looks out from there */
    m.each((dt) => {
      heard -= dt;
      if (sent && n.barked && !told) heard = 18;
      men.forEach((q, i) => {
        const stand = MEN[i][q.i];
        if (q.busy) went[i] = true;
        else if (!q.n.down && n.eyes.hot <= 0 && heard <= 0) q.n.faceTo(on(m, stand.look, 1.4));
        if (!q.busy && went[i]) {
          went[i] = false;
          q.t = stand.rest;
        }
      });
      if (told || P.state !== 'foot' || !over(P as unknown as Hero)) return void (alone = Math.max(0, alone - dt));
      if (!alone) {
        m.warn(ALONE_SAY);
        goal(m, GOAL.back);
      }
      alone += dt;
      lamp.turn(P.position, 2);
      n.eyes.raise();
      if (alone < ALONE.warn || (hit -= dt) > 0) return;
      hit = ALONE.every;
      g.audio.play('gun_auto', { pos: lamp.pos });
      P.damage(ALONE.takes, lamp.pos);
    });
    g.interact.add({
      id: 'send',
      pos: () => P.position,
      r: 4,
      label: LABEL.send,
      priority: 1,
      enabled: () => !sent && near(m, BANK, 26) && !over(P as unknown as Hero) && P.state === 'foot',
      run: () => {
        sent = true;
        n.barked = false;
        g.ui.hush();
        m.warn([BRIDGE.go[0], BRIDGE.go[1], '']);
        goal(m, GOAL.wait);
        void (async () => {
          /* his hands round his head, for a moment */ if (!near(m, D.position, 3)) D.place(P.position.x - 1, P.position.z - 0.6);
          D.calm(2.6);
          await m.wait(3.2);
          for (let i = 0; i < 3 && !n.barked && !m.over; i++) {
            if (i) D.place(...BARK, 0);
            /* something stood in his way */ await Promise.race([D.lure(...BARK), m.wait(6)]);
          }
          if (n.lamp && !shot) D.heel();
        })().catch(() => {});
      },
    });
    m.after(() => g.interact.remove('send'), true);
    await m.until(() => {
      if (sent && n.barked && !told) {
        told = true;
        goal(m, GOAL.shallow);
        m.mark('goal', on(m, SHORE), 'objective', LABEL.far);
      }
      /* out of the water again */ if (!told && !alone && m.data.wet) goal(m, sent ? GOAL.wait : GOAL.river);
      m.data.wet = !told && alone > 0;
      if (told && !shot && (P as unknown as Hero).wade && P.position.x + P.position.z > MIDDLE) {
        shot = true;
        void hush().catch(() => {});
      }
      return told && near(m, SHORE, 5) && (!shot || back);
    });
    await wet(m);
    n.eyes.busy = false;
  },
};
