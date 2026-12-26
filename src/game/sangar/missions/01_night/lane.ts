import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { rank } from '../../../../actors/people';
import { combat } from '../../../../combat';
import { places } from '../../../../combat/calls';
import { bark } from '../../../../ui/bark';
import type { Run, Step } from '../../../run';
import { Glow } from '../../glow';
import { Man, Squad } from '../../guards';
import type { Light } from '../../lights';
import { flat, Noise } from '../../noise';
import { LANE, MEN, STREET_MEN, WAY } from './place';
import type { Stop } from '../../../../combat/mind/mind';
import { SEND } from './patrol_words';
import { wolfOn } from '../../pieces/wolf_on';
import { ready as readyDoor } from './door_cast';
import { arm, gun } from './gun';
import { blocks, LAMP, OPENING, RESTS, SIGHT, SIGHT_AGAIN } from './street_place';
import { hardy } from '../../pieces/hardy';
import { hammers, trembles } from './lane_house';
import type { Line } from '../../words';
import { KEYS, LOST, MEN_SAY, NAME, SAY } from './lane_words';
import { at, begin, chat, goal, near, night, show, soon } from './night';
type Look = ConstructorParameters<typeof Man>[1];
/** The two men at Latif's door, their truck with the lamp, and what lies in the lane. */
export interface Lane {
  men: Man[];
  /** the last ones: still in the street, until somebody calls them */ behind: Man[];
  squad: Squad;
  noise: Noise;
  lamp: Light;
}
export const lane = (m: Run) => m.data.lane as Lane | undefined;
/** Sets the lane up while he can't see it yet. The men stand there and notice nothing until the step begins. */
export function ready(m: Run): Lane {
  const was = lane(m);
  if (was) return was;
  const n = night(m),
    g = m.g,
    noise = new Noise(g),
    squad = new Squad(m, noise, { sight: m.tries > 1 ? SIGHT_AGAIN : SIGHT, flank: true, back: false, giveUp: false, most: 1, hunt: 40, miss: hard(m).miss }),
    lamp = n.lights.add(LAMP),
    l: Lane = { men: squad.men, behind: [], squad, noise, lamp };
  m.after(() => noise.clear());
  (lamp.car as unknown as { beam: boolean }).beam = false;
  /* the goal already names it */ g.ui.unmark(LAMP.id);
  MEN.forEach((q, i) => {
    const { model, look } = rank('soldier', i),
      k = new Man(squad, model as Look, look, [i ? q : { ...q, wait: hard(m).back }]);
    /* near the engineer nobody shoots */ k.s.fire = 'hold';
    k.s.rest(true);
    squad.men.push(k);
  });
  const more = (i: number, p: { x: number; z: number; yaw: number }, round: Stop[]) => {
    const { model, look } = rank('soldier', i),
      k = new Man(squad, model as Look, look, round.length ? round : [p]);
    k.s.fire = 'hold';
    k.s.rest(true);
    squad.men.push(k);
    return k;
  };
  /* the way round the guest house has a man of its own */ more(2, { ...WAY[0], yaw: 0 }, WAY);
  const left: { x: number; z: number; yaw: number }[] = m.data.left ?? STREET_MEN;
  l.behind = left.slice(0, Math.min(m.data.keep?.left ?? 2, hard(m).behind)).map((p, i) => more(3 + i, p, []));
  squad.reach = () => 60;
  if (!n.fires.list.some((f) => flat(f.at, OPENING) < 3)) n.fires.add(OPENING);
  blocks(m);
  m.data.lane = l;
  m.data.lamp = lamp;
  return l;
}
/** What makes the lane hard, and what it is for somebody who has lost here twice. */
const HARD = {
    /** seconds until the second one follows the first */ second: 0.6,
    /** how often Gorgak may be sent */ dog: 1,
    /** men who come out of the street when there is an alarm, and s until they do */ behind: 2,
    call: 5,
    /** the one at the corner turns his back for so long, then looks into the lane */ back: 8,
    /** seconds until one misses the other */ miss: 5,
    /** bandages he has at least in a new try */ cloth: 1,
  },
  EASY = { second: 3.5, dog: 2, behind: 1, call: 12, back: 10, miss: 0, cloth: 2 },
  /** he may stand where the lane begins for so many seconds, his hand not yet on the mouse, and nobody finds him */ GRACE = 30,
  LOOKS = { yaw: -2.15, wait: 3 },
  hard = (m: Run) => (m.tries > 1 ? EASY : HARD);
/** Seconds between two times that one of them is sent at him. */
const AGAIN = 1,
  /** m: so near the men in the street notice him themselves once there is an alarm */ NOTICE = 20,
  /** the lane without the lamp, and beside its light */ DARK = 0.12,
  DIM = 0.35;
async function fight(m: Run, l: Lane) {
  const { squad: S, noise, lamp } = l,
    n = night(m),
    g = m.g,
    P = g.player as unknown as Hero,
    W = combat(g),
    H = hard(m),
    glow = new Glow(g);
  g.scene.add(glow.mesh);
  g.engine.adopt(glow.mesh);
  const gone = () => {
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  };
  m.after(gone, true);
  let known = -1,
    struck = false,
    heard = false,
    held = false,
    crept = false,
    called = false,
    came = false;
  const sent = new Map<Man, number>();
  const blow = () => {
    if (struck) return;
    struck = true;
    g.audio.music('chase');
  };
  let cried = -9;
  const shout = (t: string, k = S.alive[0]) => {
      cried = g.time;
      if (k) bark(g, k.n as Person, t);
    },
    /** One voice at a time. */ then = (l: Line, when = () => true) => soon(m, cried + 2 - g.time, () => when() && chat(m, l));
  /* so that they can name it */ places([{ at: [LAMP.x, LAMP.z], r: 6, name: 'truck' }]);
  m.after(() => places([]), true);
  /** They know that he is there. */
  const found = () => {
    if (known >= 0) return;
    known = g.time;
    g.ui.hush();
    then(MEN_SAY.who);
    goal(m, SAY.men);
    g.ui.unmark('goal');
  };
  /** The others in the street have heard it. They come from behind, and he is told so. */
  const call = () => {
    if (called) return;
    called = true;
    soon(m, H.call, come);
  };
  const come = () => {
    if (came || !l.behind.some((k) => !k.down) || !S.alive.some((k) => !l.behind.includes(k))) return;
    came = true;
    m.warn(MEN_SAY.come);
    for (const k of l.behind) if (!k.down) k.s.rest(false);
    S.raise(P.position, null, 1e9);
  };
  hardy(m, S.men, H === EASY);
  n.lights.busy = true;
  n.lights.onFound = (_, p) => S.raise(p);
  n.lights.onCut = () => {
    if (known >= 0) return;
    g.ui.hush();
    shout(MEN_SAY.dark);
    then(MEN_SAY.look, () => known < 0);
    goal(m, SAY.men);
    g.ui.unmark('goal');
  };
  const ember = n.fires.list.find((f) => flat(f.at, lamp.pos) < 7);
  let low = true;
  /* the fire beside the house has burnt low, or it would never be dark here; afterwards it comes back by itself */ m.each((dt) => {
    if (ember) ember.k += ((low ? (lamp.cut ? 0.12 : 0.4) : 1) - ember.k) * Math.min(1, dt * (low ? 1.5 : 0.25));
  }, true);
  wolfOn(
    m,
    night(m).dog,
    SEND,
    S,
    () => H.dog,
    (k) => {
      blow();
      shout(MEN_SAY.dog, k);
    },
  );
  m.after(() => {
    low = false;
    n.lights.onFound = n.lights.onCut = () => {};
    /* from now on it is the truck of the next step */ m.cars.delete(LAMP.id);
    m.cars.set('taken', lamp.car);
  }, true);
  m.mark('goal', () => lamp.lens, 'objective', NAME.lamp);
  m.after(
    W.onNoise((_, _loud, by) => {
      if (by !== W.me || heard || known >= 0 || lamp.cut) return;
      heard = true;
      shout(MEN_SAY.shot);
    }),
    true,
  );
  m.after(
    g.on('fight:blow', () => blow()),
    true,
  );
  /* in the dark, while they look for him somewhere else */ for (const k of S.men) {
    const id = 'dark-' + k.id;
    g.interact.add({
      id,
      pos: () => k.pos,
      r: 1.75,
      label: NAME.knock,
      priority: 6,
      enabled: () => !k.down && !k.s.resting && !!k.head?.awake && !k.sees && P.state === 'foot' && back(k, P.position),
      run: () => void grab(m, l, k),
    });
    m.after(() => g.interact.remove(id), true);
  }
  const from = P.position.clone(),
    since = g.time;
  let begun = false;
  m.each((dt) => {
    if (!dt) return;
    noise.update(dt);
    if (!begun) {
      begun = flat(P.position, from) > 2 || (gun(m)?.shots ?? 0) > 0 || S.angry || g.time - since > GRACE;
      if (begun) S.men[0].round.push({ ...MEN[0], ...LOOKS });
      else Object.assign(lamp, { ear: 0, rest: 1 });
    }
    S.lit = begun && lamp.lit;
    S.gloom = lamp.cut ? DARK : DIM;
    S.update(dt);
    /* the other one notices nothing while he holds the first: a clean grab is worth a second one */ const holds = S.men.some((k) => k.n.caught);
    if (!holds && !held) crept = P.crouching;
    if (holds !== held) {
      held = holds;
      /* a hand on his mouth */ if (holds) g.ui.hush();
      /* he goes on as low as he came */ if (!holds && !S.angry && P.state === 'foot') P.crouching = crept;
      for (const k of S.alive) if (!k.n.caught && !k.head?.awake) k.s.rest(holds);
    }
    g.ui.meter(S.sus > 0.05 && !S.angry && P.state === 'foot' ? NAME.sees : null, S.sus, 1);
    /* he has three bullets tonight, and no gun of theirs */ for (const q of W.drops.list) g.interact.remove(q.key);
    const up = S.alive.sort((a, b) => flat(a.pos, P.position) - flat(b.pos, P.position));
    if (up.some((k) => k.sees && k.head?.awake)) found();
    if (known >= 0) call();
    /* they don't sleep until he stands before them */ if (l.behind.some((k) => !k.down && flat(k.pos, P.position) < (known >= 0 ? NOTICE : 6))) come();
    up.forEach((k, i) => {
      const h = k.head;
      if (!h?.awake || h.squad.phase !== 'fight' || h.nerve < 0.45 || g.time - h.squad.shotT < 2.2) return;
      /* three round him are enough, the others wait for a place */ if (
        i > 2 ||
        (i && (known < 0 || g.time - known < H.second)) ||
        g.time - (sent.get(k) ?? -9) < AGAIN
      )
        return;
      sent.set(k, g.time);
      h.take('press');
    });
    glow.begin();
    if (known < 0) noise.draw(glow);
    /* a man in his grip has let go of his torch */ for (const k of S.men) if (!k.n.caught) k.draw(glow);
    glow.end();
  });
  /* who never heard of it stays in the street */ await m.until(() => !S.alive.some((k) => !l.behind.includes(k) || came));
  g.ui.meter(null);
  n.dog.heel();
}
const back = (k: Man, p: { x: number; z: number }) => Math.cos(k.n.yaw) * (p.z - k.pos.z) + Math.sin(k.n.yaw) * (p.x - k.pos.x) < 0.15;
/** An arm round his neck; where there is no room to let him down, a blow with the fist. */
async function grab(m: Run, l: Lane, k: Man) {
  const g = m.g,
    P = g.player as unknown as Hero,
    t = g.time;
  k.mute = true;
  if ((await P.takeDown(k.n as Person)) || k.down) return;
  if (g.time - t > 0.2) return void (k.mute = false);
  void P.play('punch_r', { upper: true });
  g.audio.play('thud', { pos: k.pos, vol: 0.7 });
  const y = k.n.yaw;
  k.s.take({
    at: k.s.eyes(new THREE.Vector3()),
    dir: new THREE.Vector3(Math.sin(y), -0.1, Math.cos(y)),
    zone: 'head',
    bone: 'Head',
    damage: 999,
    power: 0.6,
    by: null,
  });
  l.noise.knock(4);
}
export const gate: Step = {
  id: 'gate',
  back: async (m) => {
    at(m, LANE);
    (await begin(m)).dog.place(LANE.x - 1.5, LANE.z - 1);
    ready(m);
    arm(m);
    night(m).mend.least(hard(m).cloth);
  },
  enter: async (m) => {
    const n = await begin(m);
    /* they stand behind the closed door from now on */ readyDoor(m);
    const g = m.g,
      P = g.player,
      l = ready(m),
      calm = () => !l.squad.angry,
      { lamp } = l;
    n.folk.clear();
    n.eyes.list = [];
    n.eyes.hot = n.eyes.ear = 0;
    if (!gun(m)) arm(m);
    combat(g).calm(2);
    /* it begins to rest beside him, and what it saw before he could act doesn't count */ Object.assign(lamp, {
      t: RESTS,
      yaw: LAMP.base - LAMP.swing,
      ear: 0,
      rest: 2,
    });
    for (const k of l.men) if (!l.behind.includes(k)) k.s.rest(false);
    goal(m, SAY.lamp);
    /* the two men, their truck and its lamp: what the goal speaks of */ show(m, lamp.lens);
    m.tip = LOST;
    const from = g.time + 3,
      W = combat(g).guns,
      drawn = () => !!W.now;
    m.teach('lamp', KEYS.lamp, {
      when: () => g.time > from && !g.ui.talking && calm() && !lamp.cut && near(m, LANE, 9),
      done: () => (gun(m)?.shots ?? 1) > 0 || (drawn() && W.k > 0.9),
    });
    m.teach('lean', KEYS.lean, {
      when: () => g.time > from && !g.ui.talking && calm() && drawn() && !lamp.cut && near(m, LANE, 7),
      done: () => Math.abs((P as unknown as Hero).lean) > 0.1,
    });
    m.teach('behind', KEYS.behind, {
      when: () => calm() && l.men.some((k) => !k.down && back(k, P.position) && near(m, k.pos, 9)),
      done: () => P.crouching && l.men.some((k) => near(m, k.pos, 4)),
    });
    m.teach('hit', KEYS.hit, { when: () => (!gun(m)?.left || !drawn()) && l.men.some((k) => !k.down && k.sees && near(m, k.pos, 12)) });
    g.audio.music('quiet');
    hammers(m, () => true);
    soon(m, 0.8, () => calm() && chat(m, MEN_SAY.voice, MEN_SAY.order));
    /* the lessons come between the two talks */ soon(m, 15, () => calm() && chat(m, MEN_SAY.young, MEN_SAY.old));
    soon(m, 27, () => calm() && chat(m, MEN_SAY.tired));
    await fight(m, l);
    g.ui.unmark('goal');
    await trembles(m);
  },
};
