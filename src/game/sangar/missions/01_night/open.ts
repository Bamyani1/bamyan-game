import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { readTime } from '../../../../core/read';
import { phone, raise } from '../../../kit';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import type { Hero } from '../../../../actors/player';
import { crust } from '../../pieces/trail';
import { cries, heard as knows, says, talk } from './act';
import { about, at, begin, goal, head, later, near, night, on, say, show, soon, talked } from './night';
import { Below, GLADE, LAMP, MEN, Offer, OUT, OUTSIDE, STEP, TO_BANK, TO_NOOK, TO_WEST, Valley, Wash, YardRadio } from './open_place';
import { PURPOSE } from './words';
import { GOAL, LABEL, PASSED, TEACH, TIP } from './open_words';
import { Neighbour, Neighbours, spray } from './open_signs';
import { Convoy } from './open_trucks';
import { line } from './script';
import { both, cut, face, knees, shine } from './shots';
import { mood } from '../../../../actors/moods';
import type { V3 } from '../../../../core/types';
import { BANK, BARK, CORNER, EDGE, GATEWAY, NOOK, RIDGE, SHORE, UPHILL, WEST } from './place';
/** Bread for Gorgak, in the light of the lamp. He keeps his hands and his feet: no scene. */
async function bread(m: Run, set: YardRadio) {
  const g = m.g,
    P = g.player,
    D = night(m).dog;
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
  const loaf = crust(),
    hand = new Offer(P as Hero, loaf);
  m.after(() => {
    hand.end();
    loaf.removeFromParent();
  });
  g.engine.adopt(loaf);
  await m.wait(0.5);
  /* he may walk about meanwhile; if Gorgak can't get to the hand, he has it all the same */ await m.guard(Promise.race([D.feed(hand.at), m.wait(9)]));
  g.audio.play('wolf_eat', { pos: D.position });
  hand.down();
  loaf.removeFromParent();
  /* not a word before he has it in his mouth */ says(m, '1.1');
  await talked(m, 2.4);
}
/** Where the neighbour looks over the wall. */
const WALL_AT = { x: -652.7, z: -566.6 };
/** Somebody calls over the wall of the yard, and Arman hears what is coming. */
async function neighbour(m: Run, old: Neighbour) {
  const g = m.g,
    P = g.player as Hero,
    he = old.he;
  show(m, on(m, WALL_AT, 2.5));
  await old.rises();
  const p = P.position,
    his = () => face(m, he, { d: 1.7, h: -0.12, look: -0.1, fov: 36, az: [0.35, -0.35, 0.1, 0.6, -0.6] }),
    mine = () => face(m, P, { d: 1.25 });
  await m.scene([
    say(line('1.3'), {
      cam: his,
      do: () => {
        P.crouching = false;
        P.lies(p.clone(), Math.atan2(he.position.x - p.x, he.position.z - p.z));
      },
    }),
    say(line('1.4'), { cam: mine }),
    say(line('1.5'), { cam: his }),
    say(line('1.6'), { cam: mine }),
  ]);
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
      others = new Neighbours(m),
      old = new Neighbour(m);
    D.place(spot.x, spot.z, Math.atan2(h.x - spot.x, h.z - spot.z));
    void D.stay(spot.x, spot.z, undefined, 'sit');
    g.audio.music(null);
    await bread(m, set);
    /* the song breaks off in every house at once */ set.stop();
    others.stop();
    show(m, set.p);
    await m.wait(0.7);
    says(m, '1.2');
    await talked(m, 3);
    g.audio.play('lamp_switch', { pos: set.p });
    D.body.rest = 'stand';
    D.look(on(m, WALL_AT, 1.5), 6);
    D.act('growl');
    await neighbour(m, old);
    goal(m, GOAL.look);
    m.mark('goal', on(m, GATEWAY), 'objective', LABEL.yard);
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
    await m.scene(
      [
        {
          secs: 10.4,
          cam: VIEW(h.y),
          do: () => {
            old.goes();
            at(m, OUTSIDE);
            D.place(OUTSIDE.x - 0.5, OUTSIDE.z - 1.8, OUTSIDE.yaw);
            D.freeze(true);
            soon(m, 9.4, () => g.audio.play('phone_ring', { vol: 0.6 }));
          },
        },
        say(line('1.7'), { cam: () => face(m, P as Hero, { d: 1.4 }), do: () => shine(m, () => P as Hero) }),
      ],
      { stand: 0, cut: true },
    );
    n.busy = false;
    D.freeze(false);
    D.heel();
    P.camera.yaw = OUTSIDE.yaw;
    P.camera.pitch = -0.12;
    let said = false,
      since = 0;
    head(m, GOAL.down, [GATEWAY, CORNER, EDGE, GLADE, ...TO_WEST, WEST, ...TO_NOOK], LABEL.road);
    n.folk.start(UPHILL);
    m.teach('map', TEACH.map, { done: () => g.input.pressed('KeyM') || g.time > (since ||= g.time) + 12 });
    m.teach('run', TEACH.run, { done: () => flat(P.velocity, V()) > 4 });
    const call = raise(P, phone());
    m.after(() => call.end());
    void (async () => {
      await m.wait(0.5);
      call.up(1e9);
      await talk(m, ['2.1', '2.2', '2.3', '2.4', '2.5', '2.6']);
      if (m.over) return;
      g.audio.play('line_dead', { vol: 0.7 });
      about(m, PURPOSE.both);
      /* now he knows what for */ if (m.mission.steps[m.step] === wake)
        goal(
          m,
          GOAL.run,
          m.data.way.map((p: { x: number; z: number }) => [p.x, p.z]),
        );
      await m.wait(0.6);
      call.down();
      said = true;
      old.come(m.data.way);
    })().catch(() => {});
    /* anywhere at the lower edge of the plain: nothing in the picture tells him one point of it */ await m.until(
      () => near(m, RIDGE, 18) || P.position.x + P.position.z > RIDGE.x + RIDGE.z,
    );
    await m.until(() => said);
    await m.until(() => old.met);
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
/** The middle of the main road beside the house where he hides. */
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
    await m.until(() => near(m, TO_NOOK.at(-1)!, 7) || (P.position.x > NOOK.x + 1 && P.position.z > -185));
    /* what was said on the way is said first */ says(m, '3.1');
    const wash = new Wash(m);
    n.roll(5, 404, 9);
    const line = new Convoy(m);
    /* wherever he hides: the third one stops */ void line.stop().catch(() => {});
    goal(m, GOAL.trucks);
    m.tip = TIP.trucks;
    D.heel();
    n.growl(on(m, { x: -306, z: -200 }));
    m.mark('goal', on(m, NOOK), 'objective', LABEL.corner, 'here');
    let t = 0,
      shook = 0,
      there = false,
      gone = -1,
      /* those before the third one are long round the bend when it goes on */ past = 0,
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
        void D.stay(NOOK.x - 0.7, NOOK.z - 1, 0.6).catch(() => {});
        /* he has found it: from now on he looks at the trucks */ m.mark('goal', on(m, NOOK), 'objective', LABEL.corner);
      }
      past = Math.max(past, n.column.filter((q) => q.position.z > NOOK.z + 6).length + 5 - n.column.length);
      if ((there || line.done) && !ahead && !line.stands && past !== gone) goal(m, [GOAL.trucks[0], PASSED((gone = past), 5)]);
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
        cries(m, '3.x');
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
      return (t > 75 && !line.stands) || (line.done && n.column.every((v) => v.position.z > NOOK.z + 16));
    });
    D.heel();
    head(m, GOAL.road, [NOOK, ...OUT, ...TO_BANK, BANK], LABEL.bank);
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
  const shakes = () => {
    if (m.over) return;
    D.act('shake');
    spray(m, () => D.position);
    for (let i = 0; i < 4; i++) soon(m, i * 0.2, () => m.g.audio.play('step_water', { pos: D.position, vol: 0.5, rate: 1.5 + i * 0.1 }));
  };
  const H = m.g.player as unknown as Hero;
  let up = () => {};
  await m.scene([
    say(line('4.9'), {
      cam: () => low(m, D, 12),
      do: () => {
        H.lies(P.clone(), Math.atan2(D.position.x - P.x, D.position.z - P.z));
        /* close, so that his hands reach him */ D.place(P.x + Math.sin(H.yaw) * 0.95, P.z + Math.cos(H.yaw) * 0.95, H.yaw + Math.PI);
        D.look(P.clone().setY(P.y + 1), 12);
        up = knees(m, H, D);
        shine(m, () => H, 0.3, 0.8, FIRELIGHT);
        /* where he says: stop it */ soon(m, readTime(line('4.9')[1]) * 0.55, () => {
          up();
          shakes();
          /* he jumps up: now the two of them from farther off */ void m.g.player.camera.cinematic([low(m, D, 7, 1)], { hold: true });
        });
      },
    }),
  ]);
  up();
  D.heel();
}
const FIRELIGHT = new THREE.Color(0xffb26b);
/** Arman low before Gorgak, from the side that is open: his face and the head of the other. */
function low(m: Run, D: { position: V3 }, dur: number, up = 0) {
  const P = m.g.player.position,
    q = D.position,
    mid = V(P.x * 0.6 + q.x * 0.4, P.y, P.z * 0.6 + q.z * 0.4),
    yaw = Math.atan2(q.x - P.x, q.z - P.z),
    from = mid.clone().setY(P.y + 0.9),
    free = (a: number) =>
      !m.g.physics.raycast(from, V(Math.sin(a), 0, Math.cos(a)), 2.3 + up) &&
      m.g.world.floorAt(mid.x + Math.sin(a) * 1.9, mid.z + Math.cos(a) * 1.9) < P.y + 0.6,
    az = [1.1, -1.1, 1.35, -1.35, 0.8, -0.8, 1.7, -1.7].find((e) => free(yaw + e)) ?? 1.1;
  return m.shot(() => mid, yaw, { az, d: 1.95 + up, h: 0.98 + up * 0.3, look: 0.82 + up * 0.13, fov: 42, push: 0.25, dur });
}
/** Where the two on the bridge stand and talk: beside their lamp. */
const TALK = [
  { x: -265.6, z: -86.1 },
  { x: -264.2, z: -85.6 },
];
/** They have no idea that somebody listens. */
async function guards(m: Run, [a, b]: { n: Person; busy: boolean }[]) {
  const p = on(m, TALK[0]),
    q = on(m, TALK[1]),
    y = Math.atan2(q.x - p.x, q.z - p.z),
    first = () => face(m, a.n, { d: 1.3, crowd: [b.n] }),
    second = () => face(m, b.n, { d: 1.3, crowd: [a.n] });
  a.busy = b.busy = true;
  await m.scene(
    [
      say(line('4.1'), {
        cam: () => both(m, a.n, b.n, { d: 2.9 }),
        do: () => {
          for (const [e, at, yaw, to] of [
            [a.n, p, y, q],
            [b.n, q, y + Math.PI, p],
          ] as const) {
            e.faceTo(null);
            e.position.copy(at);
            void e.walkTo(at.x, at.z);
            e.stands(at, yaw);
            e.look = to.clone();
          }
          shine(m, () => a.n, 0.4);
          cut(m, 3.4, first);
        },
      }),
      say(line('4.2'), { cam: second, do: () => shine(m, () => b.n, 0.4) }),
      say(line('4.3'), { cam: first, do: () => shine(m, () => a.n, 0.4) }),
      say(line('4.4'), { cam: () => both(m, b.n, a.n, { d: 2.4 }), do: () => shine(m, () => b.n, 0.4) }),
    ],
    { stand: 0 },
  );
  a.n.look = b.n.look = null;
  a.busy = b.busy = false;
}
/** He kneels down to him, his hands round his head, and tells him what to do. */
async function asks(m: Run) {
  const D = night(m).dog,
    H = m.g.player as unknown as Hero,
    P = H.position,
    a = H.yaw;
  let up = () => {};
  await m.scene(
    [
      say(line('4.5'), {
        cam: () => low(m, D, 13),
        do: () => {
          H.crouching = false;
          D.place(P.x + Math.sin(a) * 0.95, P.z + Math.cos(a) * 0.95, a + Math.PI);
          D.look(P.clone().setY(P.y + 1), 14);
          up = knees(m, H, D);
          shine(m, () => H);
        },
      }),
    ],
    { stand: 0 },
  );
  up();
  H.crouching = true;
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
      men = MEN.map((way, i) => n.guard('bridge' + i, i, way, 40));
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
    m.tip = TIP.river;
    m.mark('goal', on(m, LAMP, 2), 'objective', LABEL.light);
    show(m, on(m, LAMP, 1.5));
    /* he hears the two out first, but only once */ let heardOut = knows(m, '4.4');
    goal(m, heardOut ? GOAL.river : GOAL.guards);
    if (!heardOut) {
      await guards(m, men);
      m.data.keep = { ...m.data.keep, heard: [...(m.data.keep?.heard ?? []), '4.4'] };
      heardOut = true;
      goal(m, GOAL.river);
    }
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
      cries(m, '4.7');
      await talked(m, 1.1);
      g.audio.play('gun_rifle', { pos: lamp.pos });
      D.place(FAR.x, FAR.z, 0);
      void D.stay(FAR.x, FAR.z, 0).catch(() => {});
      goal(m, GOAL.shot);
      P.setControl(false);
      await m.wait(0.25);
      await m.scene(
        [
          say(line('4.8'), { cam: () => face(m, P as unknown as Hero, { d: 1.6, h: 0.1, look: 0.12 }), do: () => shine(m, () => P as unknown as Hero) }),
          { quiet: 2.6, do: () => mood(P, 'afraid', 1, 3.4) },
        ],
        {
          stand: 0,
        },
      );
      P.setControl(false);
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
        cries(m, '4.x');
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
      enabled: () => heardOut && !sent && near(m, BANK, 26) && !over(P as unknown as Hero) && P.state === 'foot',
      run: () => {
        sent = true;
        n.barked = false;
        void (async () => {
          await asks(m);
          goal(m, GOAL.wait);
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
        cries(m, '4.6');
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
