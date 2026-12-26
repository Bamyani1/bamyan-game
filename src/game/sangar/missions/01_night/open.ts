import { phone, raise } from '../../../kit';
import type { Step } from '../../../run';
import { flat, V } from '../../noise';
import { type Line } from '../../words';
import { BANK, BARK, CORNER, DETOUR, EDGE, GATEWAY, LAMP, NOOK, RIDGE, ROUNDS, SHORE, UPHILL, WEST } from './place';
import { CALL, DEAD, FLEE, GOAL, LABEL, RIVER, TEACH, TIP, TRUCKS, WHO } from './words';
import { at, begin, chat, goal, later, near, on, soon } from './night';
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
      D = n.dog;
    D.place(h.x + 2.6, h.z + 1.6, 1.0);
    D.body.rest = 'stand';
    n.busy = true;
    const far = V(-60, 30, -190),
      e = (x: number, z: number, up: number): [number, number, number] => [h.x + x, g.world.heightAt(h.x + x, h.z + z) + up, h.z + z];
    await m.scene([
      {
        secs: 2.1,
        cam: { from: e(5.3, 1.05, 1.2), to: e(5.1, 1.1, 1.2), look: e(2.6, 2.3, 0.8), fov: 36, dur: 2.4, ease: 'linear' },
        do: () => n.growl(on(m, { x: -100, z: -160 }, 2)),
      },
      /* over the wall: the whole valley, and the first big blast in it */
      {
        secs: 3,
        cam: { from: e(-9, -5, 6.2), to: e(-8, -4.4, 6.6), look: [far.x, h.y + 6, far.z], fov: 40, dur: 3.4, ease: 'linear' },
        do: () =>
          soon(m, 0.5, () => {
            n.fires.burst(far, 60);
            P.camera.shake(0.2, 0.9);
            g.audio.play('blast_far', { pos: V(h.x + 60, h.y + 5, h.z + 40) });
            soon(m, 0.5, () => D.act('bark'));
          }),
      },
    ]);
    n.busy = false;
    D.heel();
    g.audio.music('tense');
    goal(m, GOAL.yard);
    m.mark('goal', on(m, GATEWAY), 'objective', LABEL.yard, true);
    m.teach('walk', TEACH.walk, { done: () => flat(P.position, h) > 2.5 });
    m.teach('run', TEACH.run, { when: () => way > 0, done: () => flat(P.velocity, V()) > 4 });
    n.roll(6, 60, 9);
    const call = raise(P, phone(), true);
    g.audio.play('line_ring', { vol: 0.6 });
    call.up(1e9, true);
    m.after(() => call.end());
    let said = false,
      way = 0;
    const speak = (l: Line) => g.ui.say(l[0], l[1], l[2], l[3]);
    void (async () => {
      for (const l of CALL) await speak(l);
      if (m.over) return;
      n.dark(true);
      call.down();
      for (const l of [DEAD, ...WHO]) await speak(l);
      said = true;
    })();
    m.each(() => {
      if (way === 0 && near(m, GATEWAY, 2.6)) {
        way = 1;
        goal(m, GOAL.run);
        m.mark('goal', on(m, CORNER), 'objective', LABEL.bridge, true);
        n.folk.start(UPHILL);
      }
      if (way === 1 && near(m, CORNER, 5)) {
        way = 2;
        m.mark('goal', on(m, EDGE), 'objective', LABEL.bridge, true);
      }
      if (way === 2 && near(m, EDGE, 7)) {
        way = 3;
        m.mark('goal', on(m, RIDGE), 'objective', LABEL.bridge, true);
      }
    });
    await m.until(() => near(m, RIDGE, 7));
    await m.until(() => said);
    chat(m, FLEE.caves, FLEE.friend);
    await m.wait(3.4);
  },
};
export const road: Step = {
  id: 'road',
  back: async (m) => {
    at(m, WEST);
    await begin(m);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      D = n.dog;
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
    m.mark('goal', on(m, NOOK), 'objective', LABEL.bridge, true);
    await m.until(() => near(m, NOOK, 4.5));
    n.roll(5, 398, 8.5);
    goal(m, GOAL.trucks);
    m.tip = TIP.trucks;
    m.teach('crouch', TEACH.down, { done: () => m.g.player.crouching });
    n.growl(on(m, { x: -306, z: -200 }));
    chat(m, TRUCKS.growl);
    m.mark('goal', on(m, NOOK), 'objective', LABEL.corner);
    let t = 0,
      told = false;
    await m.until((dt) => {
      t += dt;
      if (!told && t > 5) {
        told = true;
        chat(m, TRUCKS.many);
      }
      return t > 34 || (t > 6 && n.column.every((v) => v.position.z > NOOK.z + 16));
    });
    goal(m, GOAL.road);
    chat(m, TRUCKS.now);
    for (const q of DETOUR) {
      m.mark('goal', on(m, q), 'objective', LABEL.bridge, true);
      await m.until(() => near(m, q, 5) || near(m, BANK, 5));
      if (q === DETOUR[0]) goal(m, GOAL.round);
    }
    m.mark('goal', on(m, BANK), 'objective', LABEL.bridge, true);
    await m.until(() => near(m, BANK, 5));
  },
};
export const river: Step = {
  id: 'river',
  back: async (m) => {
    at(m, BANK);
    (await begin(m)).dog.place(BANK.x - 1.5, BANK.z - 1);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      D = n.dog;
    n.lamp = n.lights.add(LAMP);
    ROUNDS.forEach((r, i) =>
      n.guard(
        'bridge' + i,
        i,
        r.map(([x, z]) => ({ x, z })),
        15,
      ),
    );
    goal(m, GOAL.send);
    m.tip = TIP.river;
    m.mark('goal', on(m, SHORE), 'objective', LABEL.far, true);
    chat(m, RIVER.bridge);
    let sent = false;
    g.interact.add({
      id: 'send',
      pos: () => g.player.position,
      r: 4,
      label: LABEL.send,
      priority: 1,
      enabled: () => !sent && near(m, BANK, 16) && g.player.state === 'foot',
      run: () => {
        sent = true;
        chat(m, RIVER.go);
        goal(m, GOAL.wait);
        void (async () => {
          for (let i = 0; i < 3 && !n.barked && !m.over; i++) {
            if (i) D.place(...BARK, 0);
            /* something stood in his way */ await D.lure(...BARK);
          }
          if (n.lamp) D.heel();
        })();
      },
    });
    m.after(() => g.interact.remove('send'), true);
    n.barked = false;
    let told = false;
    await m.until(() => {
      if (n.barked && !told) {
        told = true;
        chat(m, RIVER.dog);
        goal(m, GOAL.river);
      }
      return near(m, SHORE, 5);
    });
    D.heel();
    if (flat(D.position, g.player.position) > 18) D.place(g.player.position.x - 2, g.player.position.z + 1);
    if (sent) chat(m, RIVER.brave);
    n.eyes.busy = false;
  },
};
