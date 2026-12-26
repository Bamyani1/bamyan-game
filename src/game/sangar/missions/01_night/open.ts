import { phone, raise } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V, wrap } from '../../noise';
import type { Hero } from '../../../../actors/player';
import { crust } from '../../pieces/trail';
import type { Line } from '../../words';
import { at, begin, chat, goal, later, near, on, soon } from './night';
import { Below, GLADE, IN, LAMP, LEAVE, MEN, Offer, OUTSIDE, OVER, PILLAR, ROUND, TO_BANK, TO_NOOK, under, Valley, Wash, YardRadio } from './open_place';
import { BRIDGE, CALL, CAVES, DEAD, GOAL, LABEL, TEACH, TIP, YARD } from './open_words';
import { BANK, BARK, CORNER, EDGE, GATEWAY, NOOK, RIDGE, SHORE, UPHILL, WEST } from './place';
/** Bread for Gorgak, in the light of the lamp. He keeps his hands and his feet: no scene. */
async function bread(m: Run) {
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
  g.ui.unmark('goal');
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
      set = new YardRadio(m, on(m, { x: h.x + 3.3, z: h.z + 2.9 }));
    D.place(spot.x, spot.z, Math.atan2(h.x - spot.x, h.z - spot.z));
    void D.stay(spot.x, spot.z, undefined, 'sit');
    g.audio.music(null);
    await bread(m);
    await m.wait(3);
    set.stop();
    await m.wait(0.8);
    chat(m, YARD.law);
    await m.wait(3.2);
    g.audio.play('lamp_switch', { pos: set.p });
    const far = V(-200, 0, -240);
    D.body.rest = 'stand';
    D.look(on(m, far, 20), 8);
    await m.wait(0.7);
    D.act('growl');
    chat(m, YARD.what);
    goal(m, GOAL.look);
    m.mark('goal', on(m, GATEWAY), 'objective', LABEL.yard, true);
    m.teach('run', TEACH.run, { done: () => flat(P.velocity, V()) > 4 });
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
      { secs: 2.6, do: () => chat(m, YARD.trucks) },
    ]);
    n.busy = false;
    D.freeze(false);
    D.heel();
    goal(m, GOAL.yard);
    let way = 0,
      said = false;
    m.each(() => {
      if (way === 0 && near(m, GATEWAY, 2.6)) {
        way = 1;
        goal(m, GOAL.run);
        m.mark('goal', on(m, CORNER), 'objective', LABEL.home, true);
        n.folk.start(UPHILL);
      }
      if (way === 1 && near(m, CORNER, 5)) {
        way = 2;
        m.mark('goal', on(m, EDGE), 'objective', LABEL.home, true);
      }
      if (way === 2 && near(m, EDGE, 7)) {
        way = 3;
        goal(m, GOAL.down);
        m.mark('goal', on(m, GLADE), 'objective', LABEL.home, true);
      }
      if (way === 3 && (near(m, GLADE, 7) || near(m, RIDGE, 25))) {
        way = 4;
        m.mark('goal', on(m, RIDGE), 'objective', LABEL.home, true);
      }
    });
    await m.wait(0.8);
    const call = raise(P, phone());
    g.audio.play('phone_ring', { vol: 0.6 });
    m.after(() => call.end());
    void (async () => {
      const speak = (l: Line) => g.ui.say(l[0], l[1], l[2], l[3]);
      await m.wait(0.9);
      call.up(1e9);
      for (const l of CALL) await speak(l);
      if (m.over) return;
      g.audio.play('radio_off', { vol: 0.5 });
      call.down();
      for (const l of DEAD) await speak(l);
      said = true;
    })().catch(() => {});
    await m.until(() => near(m, RIDGE, 7));
    await m.until(() => said);
    chat(m, CAVES);
    await m.wait(2.2);
    valley.clear();
  },
};
/** Over the wall of the yard, down into the valley and up to the edge of the plain behind it. */
const VIEW = (y: number) => ({
  from: [-643, y + 5, -581] as [number, number, number],
  to: [-642, y + 9, -580] as [number, number, number],
  look: [-209, y + 6, -166] as [number, number, number],
  fov: 31,
  dur: 8.8,
  ease: 'linear' as const,
});
/** The middle of the main road beside the corner where he lies. */
const ROADSIDE_X = -305;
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
    goal(m, GOAL.corner);
    for (const q of TO_NOOK) {
      m.mark('goal', on(m, q), 'objective', LABEL.home, true);
      await m.until(() => near(m, q, 5) || near(m, NOOK, 4.5));
    }
    const wash = new Wash(m);
    n.roll(5, 404, 9);
    goal(m, GOAL.trucks);
    m.tip = TIP.trucks;
    m.teach('crouch', TEACH.down, { done: () => P.crouching });
    n.growl(on(m, { x: -306, z: -200 }));
    m.mark('goal', on(m, NOOK), 'objective', LABEL.corner);
    let t = 0,
      shook = 0;
    const far = g.audio.loop('trucks_far', { pos: on(m, NOOK, 1), vol: 0 }),
      came = new Set<string>();
    m.after(() => far.stop(1.5), true);
    await m.until((dt) => {
      t += dt;
      const v = n.column.reduce<(typeof n.column)[0] | null>((a, b) => (!a || flat(b.position, P.position) < flat(a.position, P.position) ? b : a), null);
      wash.update(n.column);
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
      return t > 21 || (t > 6 && n.column.every((v) => v.position.z > NOOK.z + 16));
    });
    goal(m, GOAL.road);
    for (const q of TO_BANK) {
      m.mark('goal', on(m, q), 'objective', LABEL.home, true);
      await m.until(() => near(m, q, 5) || near(m, BANK, 5));
      if (q === TO_BANK[0]) goal(m, GOAL.round);
    }
    m.mark('goal', on(m, BANK), 'objective', LABEL.home, true);
    await m.until(() => near(m, BANK, 5));
  },
};
/** The view turns to a place by itself, unless he moves the mouse. */
function show(m: Run, p: ReturnType<typeof V>) {
  const g = m.g,
    P = g.player;
  let t = 0;
  m.each((dt) => {
    if (t > 1.6) return;
    t += dt;
    if (Math.abs(g.input.mouse.dx) + Math.abs(g.input.mouse.dy) > 2) t = 9;
    else P.camera.yaw += wrap(Math.atan2(p.x - P.position.x, p.z - P.position.z) - P.camera.yaw) * (1 - Math.exp(-4 * dt));
  });
}
/** Two ways over: Gorgak's bark and the shallows, or alone through the water under the bridge, below the two men. */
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
    const both = () => {
      m.mark('goal', on(m, SHORE), 'objective', LABEL.shallow, true);
      m.mark('under', on(m, IN), 'objective', LABEL.under, true);
    };
    both();
    m.after(() => g.ui.unmark('under'), true);
    chat(m, BRIDGE.see);
    show(m, on(m, LAMP, 1.5));
    n.barked = false;
    let way: '' | 'dog' | 'under' = '',
      part: 'in' | 'below' | 'out' | 'away' = 'in',
      told = false,
      go: boolean | null = null,
      dark = 0,
      heard = 0;
    const went = [false, false];
    /* the two on the bridge: each stands a while at the end of it and a while over the water, and looks out from there */
    m.each((dt) => {
      heard -= dt;
      if (n.barked && !told) heard = 18;
      men.forEach((q, i) => {
        const stand = MEN[i][q.i];
        if (q.busy) went[i] = true;
        else if (!q.n.down && n.eyes.hot <= 0 && heard <= 0) q.n.faceTo(on(m, stand.look, 1.4));
        if (!q.busy && went[i]) {
          went[i] = false;
          q.t = stand.rest;
        }
        /* as long as he is under them they stand there and talk */ if (part === 'below' || part === 'out') q.t = q.i === 1 ? 2 : Math.min(q.t, 0.2);
      });
    });
    g.interact.add({
      id: 'send',
      pos: () => P.position,
      r: 4,
      label: LABEL.send,
      priority: 1,
      enabled: () => !way && near(m, BANK, 16) && P.state === 'foot',
      run: () => {
        way = 'dog';
        g.ui.unmark('under');
        chat(m, BRIDGE.go);
        goal(m, GOAL.wait);
        void (async () => {
          for (let i = 0; i < 3 && !n.barked && !m.over; i++) {
            if (i) D.place(...BARK, 0);
            /* something stood in his way */ await Promise.race([D.lure(...BARK), m.wait(6)]);
          }
          if (n.lamp) D.heel();
        })().catch(() => {});
      },
    });
    m.after(() => g.interact.remove('send'), true);
    /** One goal while he has to wait, another at the moment to go. Once he is on his way it stays. */
    const turn = (now: boolean, yes: (typeof GOAL)['under'], no: (typeof GOAL)['under']) => {
      if (now === go) return;
      go = now;
      goal(m, now ? yes : no);
    };
    const step = (next: typeof part, p: { x: number; z: number }, label: (typeof LABEL)['under']) => {
      part = next;
      go = null;
      m.mark('goal', on(m, p), 'objective', label, true);
    };
    let past = false,
      round = false;
    await m.until((dt) => {
      if (way === 'dog' && n.barked && !told) {
        told = true;
        chat(m, BRIDGE.dog);
        goal(m, GOAL.shallow);
      }
      if (!way && near(m, IN, 24)) {
        way = 'under';
        chat(m, BRIDGE.stay);
        void D.stay(BANK.x - 1.5, BANK.z - 1);
        g.ui.unmark('under');
        step('in', IN, LABEL.under);
      }
      if (way !== 'under') return near(m, SHORE, 5);
      if (part === 'in') {
        const q = men[0];
        /* he walks to the middle, or stands there for a while yet */ if (!near(m, IN, 12)) turn(q.i === 1 && (q.busy || q.t > 4.5), GOAL.under_go, GOAL.under);
        if (under(m)) {
          step('below', PILLAR, LABEL.under);
          goal(m, GOAL.below);
        } else if (near(m, BANK, 8)) {
          /* both ways are open again */ way = '';
          D.heel();
          goal(m, GOAL.river);
          both();
        }
      } else if (part === 'below') {
        if (under(m) && (dark += dt) > 1 && dark < 90) {
          dark = 99;
          chat(m, BRIDGE.sock, BRIDGE.dry);
        }
        if (!past && near(m, PILLAR, 1.6)) {
          past = true;
          m.mark('goal', on(m, LEAVE), 'objective', LABEL.under);
        }
        if (near(m, LEAVE, 2.2)) step('out', OVER, LABEL.out);
      } else if (part === 'out') {
        const q = men[1];
        if (near(m, LEAVE, 1.9)) turn(!q.busy && q.i === 1 && lamp.open(LEAVE, OVER, 4, 0.8), GOAL.leave_go, GOAL.leave);
        if (near(m, OVER, 5)) {
          step('away', ROUND, LABEL.far);
          /* now nobody looks at the shallows: he comes through the water by himself */ void D.goTo(SHORE.x - 2, SHORE.z - 1, { run: true });
        }
      } else if (near(m, OVER, 2.2)) turn(lamp.open(OVER, ROUND, 4, 0.5) && lamp.open(ROUND, { x: -221, z: -113.8 }, 4, 2.6), GOAL.bank_go, GOAL.bank);
      else if (!round && near(m, ROUND, 3)) {
        round = true;
        m.mark('goal', on(m, SHORE), 'objective', LABEL.far, true);
      }
      return near(m, SHORE, 5);
    });
    D.heel();
    if (flat(D.position, P.position) > 18) D.place(P.position.x - 2, P.position.z + 1);
    n.eyes.busy = false;
  },
};
