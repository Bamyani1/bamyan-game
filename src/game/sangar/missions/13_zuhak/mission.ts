import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { outOf, took, type Pair } from '../../../../core/read';
import type { Game, LoopHandle, V3, Vehicle, VehicleKind } from '../../../../core/types';
import { lamp, raise } from '../../../kit';
import { mesh, Puffs } from '../../../life/things';
import type { Run, Said as Line } from '../../../run';
import { two } from '../../../story';
import { joinWolf, type Gorgak, type Prey } from '../../../team/wolf';
import { Glow, glowSample, TONES } from '../../glow';
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { Belief, Scout, type LookPlan } from '../../pieces/belief';
import { SLUNG } from '../../hold';
import { desk, handset, rifle, samples } from '../../props';
import { COUNT, HERO, LEADS, MATE } from '../../words';
import { BAGS, behind, Breakout, chainSamples, OTHERS } from './chain';
import { Shine } from './shine';
import { Ascent, dammed, DESK, GATE, PATH, TOWER, type P2 } from './climb';
import { Coats, coatSamples, PLACE, type Stick } from './coats';
import { Crew, type Who } from './crew';
import {
  BELIEF,
  BELIEVED,
  CALL,
  CHAIN,
  COATS,
  END,
  GOAL,
  HANG,
  HINT,
  KEY,
  LAMP,
  LOOK,
  LOST,
  MAN,
  MARK,
  ME,
  MEN,
  METER,
  MISSION,
  MOST,
  MOTOR,
  NEED,
  NUDGE,
  PAL,
  PATH as SAID,
  PLACES,
  PLAN,
  START,
  TEACH,
  TIP,
  WALKOUT,
} from './words';
type Said = readonly [who: string, en: string, fa?: string];
type Hero = Game['player'] & { crouching: boolean; rig: Rig | null };
const { sin, cos, atan2, hypot, min, max, PI } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => hypot(a.x - b.x, a.z - b.z),
  at = (p: P2) => ({ x: p[0], z: p[1] }),
  ground = (g: Game, x: number, z: number, up = 0) => V(x, g.world.floorAt(x, z) + up, z);
/** Behind the houses of Shash Pul, where the old road leaves the highway. */
const BEGIN = { x: 14258, z: -693, yaw: 0.6 };
/** The ten who came along, all of them grown up. The eleventh is the friend. */
const FOLK: Who[] = (
    [
      ['man_b', 2],
      ['woman_a', 3],
      ['man_c', 4],
      ['man_a', 1],
      ['woman_b', 2],
      ['man_b', 4],
      ['elder_man', 1],
      ['man_a', 5],
      ['woman_c', 1],
      ['man_c', 2],
    ] as const
  ).map(([model, look]) => ({ model, look, name: 'Friend' })),
  PALI = FOLK.length;
/** The four cars, nose to the valley, between the places. */
const CARS: { kind: VehicleKind; color: number; between: number; pull: number; /** from the middle to the bumper */ front: number }[] = [
  { kind: 'van', color: 0x8d9299, between: 0, pull: 1, front: 2.3 },
  { kind: 'corolla', color: 0xd9d6cc, between: 1, pull: 3, front: 2.2 },
  { kind: 'truck', color: 0x3f6a86, between: 2, pull: 1, front: 3.65 },
  { kind: 'hilux', color: 0x9a3b2f, between: 3, pull: 1, front: 2.6 },
];
/** Where the scouts come from, what they look at, and how long. */
const SCOUTS: { place: number; way: P2[]; pace: number; secs: number }[] = [
  {
    place: 1,
    way: [
      [14192, -663],
      [14215, -650],
      [14252, -622],
    ],
    pace: 1.6,
    secs: 12,
  },
  {
    place: 4,
    way: [
      [14240, -570],
      [14280, -545],
      [14318, -522],
    ],
    pace: 1.65,
    secs: 12,
  },
  {
    place: 2,
    way: [
      [14262, -590],
      [14292, -592],
      [14322, -595],
    ],
    pace: 1.7,
    secs: 15,
  },
];
/** Lamps of the garrison, seen from the camp. */
const FORT: [number, number, number][] = [
  [14121, -424, 9],
  [14101, -395, 4],
  [14136, -374, 1.6],
  [14104, -491, 1.4],
  [14053, -461, 3],
  [14070, -375, 5],
];
interface Show {
  shine: Shine;
  wolf: Gorgak;
  foes: Prey[];
  coats: Coats;
  crew: Crew;
  belief: Belief;
  cars: Vehicle[];
  runs: LoopHandle[];
  scout: Scout | null;
  glow: Glow;
  t: number;
  asc?: Ascent;
  chain?: Breakout;
  desk?: THREE.Object3D;
}
const D = (m: Run) => m.data.zuhak as Show,
  keep = (m: Run) => (m.data.keep ??= { t: 0, sum: MOST, through: 0 }) as { t: number; sum: number; through: number };
const names = (m: Run) => (m.data.hero === 'latif' ? [HERO, LEADS.jan[0]] : [HERO, MATE.name]),
  line = (m: Run, l: Said): Line => {
    const [me, pal] = names(m);
    return [l[0] === ME ? me : l[0] === PAL ? pal : l[0], l[1], l[2]];
  };
const chat = (m: Run, ...l: Said[]) => m.chat(l.map((q) => line(m, q))),
  beat = (m: Run, l: Said) => {
    const [who, text, dari] = line(m, l);
    return { who, text, dari };
  };
const friend = (m: Run): Who =>
  m.data.hero === 'latif' ? { model: 'hero', look: 0, name: LEADS.jan[0] } : { model: MATE.model, look: MATE.look, name: MATE.name };
const hour = (m: Run, h: number) => {
  const S = m.g.sky;
  if (Math.abs(S.time - h) > 0.08) S.set(h);
};
const put = (m: Run, p: { x: number; z: number; yaw: number }) => m.put({ ...p, y: m.g.world.floorAt(p.x, p.z) });

/** Everything that stands on this side of the river, as far as the story has come. */
async function begin(m: Run, coats: number, engines: number): Promise<Show> {
  if (m.data.zuhak) return D(m);
  const g = m.g,
    P = g.player,
    foes: Prey[] = [],
    wolf = await joinWolf(m, { x: P.position.x + 1.6, z: P.position.z - 1 }, { foes: () => foes }),
    glow = new Glow(g);
  g.scene.add(glow.mesh);
  g.engine.adopt(glow.mesh);
  m.after(() => shine.end());
  const c = new Coats(g),
    shine = new Shine(g, () => (d.scout && d.scout.state !== 'gone' ? [...c.flames, d.scout.flame()] : c.flames)),
    crew = new Crew(m, 'mate', [...FOLK, friend(m)], BEGIN),
    belief = new Belief(m, BELIEF, NEED, MOST);
  const d: Show = (m.data.zuhak = { shine, wolf, foes, coats: c, crew, belief, cars: [], runs: [], scout: null, glow, t: 0 });
  CARS.forEach((q, i) => {
    const a = PLACE[q.between],
      b = PLACE[q.between + 1],
      w = atan2(b[0] - a[0], b[1] - a[1]),
      x = (a[0] + b[0]) / 2 - cos(w) * 1.4,
      z = (a[1] + b[1]) / 2 + sin(w) * 1.4;
    d.cars.push(m.car('old' + i, q.kind, { x, z, y: g.world.floorAt(x, z), yaw: atan2(-cos(w), sin(w)) }, { color: q.color, locked: true }));
  });
  for (const s of c.sticks.slice(0, coats)) {
    c.set(s, true);
    belief.add('coat' + s.i, LAMP, true);
  }
  for (let i = 0; i < engines; i++) run(m, i, true);
  m.each((dt) => {
    d.t += dt;
    keep(m).t += dt;
    glow.begin();
    c.draw(glow, d.t);
    const eye = g.camera.position;
    if (d.scout && d.scout.state !== 'gone') {
      const p = d.scout.flame(),
        l = p.distanceTo(eye);
      glow.flash(p, 0.35 + l * 0.006, TONES.lamp, 1);
      glow.flash(p, 1.6 + l * 0.008, TONES.lamp, 0.13);
    }
    if (g.sky.night > 0.2)
      for (const [x, z, up] of FORT) {
        const p = ground(g, x, z, up),
          l = p.distanceTo(eye);
        if (l > 40) glow.flash(p, 0.3 + l * 0.0035, TONES.lamp, 0.8 * g.sky.night);
      }
    d.cars.forEach((v, i) => {
      if (!belief.has('car' + i) || !v.position) return;
      for (const s of [-0.62, 0.62]) {
        const p = V(v.position.x + sin(v.yaw) * 2.2 + cos(v.yaw) * s, v.position.y + 0.75, v.position.z + cos(v.yaw) * 2.2 - sin(v.yaw) * s);
        glow.flash(p, 0.5 + p.distanceTo(eye) * 0.004, TONES.beam, 0.7);
      }
      glow.cone(V(v.position.x + sin(v.yaw) * 2.2, v.position.y + 0.8, v.position.z + cos(v.yaw) * 2.2), v.yaw, 0.03, 30, 0.2, TONES.beam, 0.09);
    });
    glow.end();
  }, true);
  m.after(() => {
    c.remove();
    for (const l of d.runs) l.stop(0.4);
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  return d;
}
/** This engine runs, its lights are on, and they count it. */
function run(m: Run, i: number, quiet = false) {
  const d = D(m),
    v = d.cars[i] as Vehicle & { beam: boolean };
  v.beam = true;
  d.belief.add('car' + i, MOTOR, quiet);
  d.runs.push(m.g.audio.loop(CARS[i].kind === 'truck' ? 'eng_lorry_0off' : 'eng_petrol_0off', { pos: v.position, vol: 0.75, rate: 0.95 + i * 0.03 }));
}
/** They stand in the dark round their friend, near the beginning. */
const wait = (m: Run, p: { x: number; z: number }, now = true) =>
  D(m).crew.folk.forEach((s, k) => {
    const a = 1.3 + (k / D(m).crew.folk.length) * 3.6,
      r = 2.6 + (k % 3) * 0.8,
      x = p.x + sin(a) * r,
      z = p.z + cos(a) * r;
    D(m).crew.spot(s, x, z, atan2(p.x - x, p.z - z), null, now);
  });
const here = (m: Run, k: number, r: number) => flat(m.g.player.position, at(PLACE[k])) < r;
/** Six sticks at each of the five places. He does what he likes, the others take the rest. */
async function hang(m: Run) {
  const g = m.g,
    P = g.player,
    d = D(m),
    C = d.coats,
    busy = new Map<number, { s: Stick; t: number }>();
  let doing = -1,
    next = 0;
  const up = (s: Stick) => {
    if (s.on) return;
    C.set(s, true);
    d.belief.add('coat' + s.i, LAMP);
    g.audio.play('cloth', { pos: s.p, vol: 0.8 });
    g.audio.play('switch', { pos: s.p, vol: 0.4 });
  };
  m.teach('zuhak-hang', TEACH.hang, { when: () => !!g.interact.current && g.interact.current.id === 'stick', done: () => C.sticks.some((s) => s.on) });
  for (let k = 0; k < PLACES; k++) {
    const open = () => C.at(k).filter((s) => !s.on),
      near = () => open().sort((a, b) => flat(a.p, P.position) - flat(b.p, P.position)),
      show = () =>
        m.goal(...GOAL.coats(k + 1, C.burning(k)), {
          left: () => C.sticks.filter((s) => !s.on).length * 6 + flat(P.position, at(PLACE[k])),
          nudge: line(m, NUDGE.coats),
          way: false,
        });
    show();
    m.mark(
      'goal',
      () => {
        const s = near()[0];
        return s && here(m, k, 13) ? V(s.p.x, s.p.y + 0.9, s.p.z) : ground(g, ...PLACE[k]);
      },
      'objective',
      MARK.place(k + 1),
      true,
    );
    g.interact.add({
      id: 'stick',
      pos: () => near().find((s) => s.i !== doing)?.p ?? V(0, -999, 0),
      r: 2.3,
      label: KEY.hang,
      priority: 5,
      enabled: () => P.state === 'foot' && doing < 0 && open().length > 0,
      run: () => {
        const s = near()[0];
        if (!s) return;
        doing = s.i;
        void (P as unknown as { play(c: string, o: object): Promise<void> }).play('pickup', { upper: true, speed: 1.3 });
        void m.wait(0.55).then(
          () => {
            up(s);
            doing = -1;
            show();
          },
          () => {},
        );
      },
    });
    m.after(() => g.interact.remove('stick'), true);
    await m.until((dt) => {
      if (!here(m, k, 16) && !busy.size) return !open().length;
      if ((next -= dt) < 0 && busy.size < 3) {
        next = 1.5;
        const s = open()
            .reverse()
            .find((q) => q.i !== doing && ![...busy.values()].some((b) => b.s === q)),
          w = d.crew.folk.filter((q) => q.i !== PALI && !busy.has(q.i)).sort((a, b) => (s ? flat(a.n.position, s.p) - flat(b.n.position, s.p) : 0))[0];
        if (s && w) {
          busy.set(w.i, { s, t: 0 });
          d.crew.spot(w, s.p.x + sin(s.yaw) * 0.7, s.p.z + cos(s.yaw) * 0.7, s.yaw + PI);
        }
      }
      for (const [i, b] of busy) {
        const w = d.crew.folk[i];
        if (!w.there && (b.t += dt) < 12) continue;
        if (b.t < 100) {
          b.t = 100;
          void w.n.play('pickup', { speed: 1.2 });
        } else if ((b.t += dt) > 100.9) {
          up(b.s);
          show();
          busy.delete(i);
        }
      }
      return !open().length;
    });
    busy.clear();
    g.interact.remove('stick');
    g.ui.unmark('goal');
    d.crew.follow(() => P.position);
    if (k === 0) chat(m, HANG.good);
    if (k === 2) chat(m, HANG.half, HANG.joke);
  }
}
/** One look of a scout: he is there in so many seconds, and by then real people have to walk between the lamps. */
async function look(m: Run, i: number) {
  const g = m.g,
    P = g.player,
    d = D(m),
    q = SCOUTS[i],
    close = i === 2,
    k = q.place,
    spots = d.coats.at(k).map((s) => ({ x: s.p.x, z: s.p.z })),
    more = 1 + 0.25 * min(3, max(0, m.tries - 1));
  let inside = false,
    howled = false,
    told = 0;
  const real = () => here(m, k, 14) && d.crew.near(at(PLACE[k]), 17) >= 5,
    lose = () => {
      const s = d.coats
        .at(k)
        .filter((o) => o.on)
        .pop();
      if (!s) return;
      d.coats.set(s, false);
      d.belief.drop('coat' + s.i);
      g.audio.play('ui_fail', { vol: 0.3 });
      if (told++ === 1) g.ui.remark(MAN, [LOOK.doubt[1], LOOK.doubt[2]]);
    };
  const plan: LookPlan = {
    name: MAN,
    look: 53 + i,
    way: q.way,
    at: ground(g, ...PLACE[k], 1),
    secs: q.secs,
    pace: q.pace / more,
    real,
    onFalse: close ? () => {} : lose,
    each: 1.7 * more,
    hurry: () => inside && !close,
  };
  const s = (d.scout = new Scout(m, plan)),
    far = plan.way.length ? s.eta : 1;
  g.ui.mark({ id: 'scout', pos: () => s.flame(), kind: 'enemy', label: MARK.scout, near: 400 } as never);
  m.after(() => g.ui.unmark('scout'), true);
  const aim = () => {
    if (inside && close) return m.goal(...GOAL.howl, { way: false, nudge: line(m, NUDGE.howl) });
    if (inside) return m.goal(...GOAL.stay, { way: false });
    m.goal(...GOAL.look(k + 1), { way: PLACE.slice(min(k, nearest(m)), max(k, nearest(m)) + 1), nudge: line(m, NUDGE.look) });
  };
  aim();
  m.mark('goal', () => ground(g, ...PLACE[k]), 'objective', MARK.place(k + 1), true);
  m.teach('run', TEACH.run, { when: () => !inside });
  if (close) m.teach('zuhak-howl', TEACH.howl, { when: () => flat(s.position, at(PLACE[k])) < 38 && here(m, k, 20), done: () => howled });
  let t = 0;
  await m.until((dt) => {
    const now = here(m, k, 12);
    if (now && !inside) {
      inside = true;
      aim();
      d.crew.about(spots);
      chat(m, LOOK.walk);
      void d.wolf.stay(PLACE[k][0] - 2, PLACE[k][1] + 1, -1.6);
    } else if (inside && !here(m, k, 17)) {
      inside = false;
      aim();
      d.crew.follow(() => P.position);
      d.wolf.heel();
    }
    if (s.state === 'come') g.ui.meter(METER.comes(Math.ceil(s.eta)), s.eta, far);
    else if (s.state === 'look') g.ui.meter(METER.looks, q.secs - s.seen, q.secs);
    else g.ui.meter(null);
    if (close && !howled && g.input.pressed('Digit1') && P.state === 'foot' && !g.ui.blocking) {
      howled = true;
      d.wolf.act('howl');
      t = 0;
    }
    if (howled && (t += dt) > 1.3 && s.state !== 'back') {
      s.scare();
      chat(m, LOOK.wolf);
    }
    if (s.state === 'look' && s.seen > 3 && s.alone < 0.5 && told === 0 && !close) {
      told = 9;
      g.ui.remark(MAN, [LOOK.many[1], LOOK.many[2]]);
    }
    if (!d.belief.enough) m.fail(...LOST.fake);
    if (close && s.state === 'look' && s.seen > q.secs * more - 0.2 && !howled) m.fail(...LOST.touch);
    return (s.state === 'back' && (!close || flat(s.position, at(PLACE[k])) > 16)) || s.state === 'gone';
  });
  g.ui.meter(null);
  g.ui.unmark('goal');
  g.ui.unmark('scout');
  m.did();
  d.wolf.heel();
  d.crew.follow(() => P.position);
}
const nearest = (m: Run) => PLACE.map((p, i) => [flat(m.g.player.position, at(p)), i]).sort((a, b) => a[0] - b[0])[0][1];
/** In the dark after a held picture: the player has the screen and his own eyes back. */
function released(m: Run) {
  const g = m.g;
  g.ui.letterbox(false);
  g.ui.hud(true);
  g.player.setControl(true);
  g.player.camera.release();
}
/** Leaves the camp behind: from here on he is alone with Gorgak, and the lamps burn on by themselves. */
async function alone(m: Run, from: number, spot: { x: number; z: number; yaw: number }) {
  const d = await begin(m, PLACES * COATS, 4);
  if (d.asc) return d;
  d.shine.end();
  d.belief.show(false);
  d.crew.folk.forEach((s, i) => {
    const q = d.coats.sticks[(i * 3) % 30].p;
    d.crew.spot(s, q.x + 1, q.z + 1, -1.7, null, true);
  });
  put(m, spot);
  if (from > 2) {
    /* the dam of the path loads when somebody is near */ const t = performance.now();
    await m.until(() => dammed(m.g) || performance.now() - t > 40000);
    put(m, spot);
  }
  d.wolf.place(spot.x + 1.4, spot.z + 1.1, spot.yaw);
  d.wolf.heel();
  d.asc = new Ascent(m, d.wolf, from, d.foes, (l) => m.remark(line(m, l)), SAID.breath as unknown as Line, SAID.slip as unknown as Line, METER.sees);
  d.asc.onSeen = () => m.remark(line(m, SAID.seen));
  table(m);
  return d;
}
/** The field telephone on the plateau, with a lamp beside it. */
function table(m: Run) {
  const d = D(m),
    g = m.g;
  if (d.desk) return d.desk;
  const o = (d.desk = desk()),
    l = lamp();
  l.position.set(-0.3, 0.74, -0.12);
  o.add(l);
  o.position.set(DESK.x, g.world.floorAt(DESK.x, DESK.z), DESK.z);
  o.rotation.y = DESK.yaw;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
const sit = () => ({ x: DESK.x + sin(DESK.yaw) * 0.85, z: DESK.z + cos(DESK.yaw) * 0.85, yaw: DESK.yaw + PI });
const way = (a: number, b: number) => PATH.slice(a, b);
/** Along the path until he is there and nobody is after him. */
async function creep(m: Run, goal: [Pair, Pair], to: { x: number; z: number }, label: Pair, pts: P2[]) {
  const g = m.g,
    P = g.player as Hero,
    a = D(m).asc!,
    p = ground(g, to.x, to.z);
  m.tip = TIP.path;
  m.after(() => {
    m.tip = null;
  }, true);
  m.goal(goal[0], goal[1], { way: pts, nudge: [line(m, NUDGE.path), line(m, NUDGE.help)] });
  m.nearBy([...pts.slice(0, -1), [to.x, to.z]], label);
  m.mark('goal', p, 'objective', label, true);
  const calm = () => P.state === 'foot' && !a.squad.angry;
  m.teach('creep', TEACH.creep, { when: () => calm() && a.near(P.position) < 60, done: () => P.crouching });
  m.teach('zuhak-out', TEACH.out, { when: () => calm() && a.near(P.position) < 5, done: () => a.squad.quiet > 0 });
  m.teach('zuhak-wolf', TEACH.wolf, { when: () => calm() && !!a.prey && flat(a.prey.pos, P.position) < 34 && a.rest <= 0, done: () => a.sent > 0 });
  m.teach('stone', TEACH.stone, { when: () => calm() && a.sent > 0 && a.near(P.position) < 24 });
  await m.until(() => flat(P.position, p) < 4 && Math.abs(P.position.y - p.y) < 4 && !a.squad.angry);
  m.nearness.end();
  g.ui.unmark('goal');
  m.did();
}
/** The men of the fort come out of the gate, put their rifles on the heap and go down. */
async function leaving(m: Run) {
  const g = m.g,
    d = D(m),
    P = g.player,
    W = g.world,
    /* beside the path */ heap = { x: GATE.x + 4.4, z: GATE.z + 5.8 },
    men = new Crew(
      m,
      'gone',
      Array.from({ length: 14 }, (_, i) => ({ model: i % 2 ? ('looter_b' as const) : ('looter_a' as const), look: 50 + (i % 5), name: MAN })),
      GATE,
    ),
    guns = men.folk.map((s) => {
      const o = rifle(true);
      s.n.root.add(o);
      s.n.held = { o, k: 'Spine2', off: SLUNG };
      g.engine.adopt(o);
      return { s, o, down: false };
    });
  const y = W.floorAt(heap.x, heap.z);
  let n = 0;
  m.after(() => {
    for (const q of guns) q.o.removeFromParent();
  });
  men.gap = 1;
  men.side = 0.4;
  men.march([...way(32, 41).reverse(), ...way(19, 32).reverse()].slice(1) as P2[], 2.1, 1.35, /* the heap is 85 m along this way */ 88);
  const lay = (q: (typeof guns)[0]) => {
    q.down = true;
    /* side by side, four in a layer, never quite in line */ const a = 0.5 + (((n * 7) % 5) - 2) * 0.11 + (n % 3 ? 0 : PI),
      r = ((n % 4) - 1.5) * 0.17;
    q.s.n.held = null;
    g.scene.attach(q.o);
    q.o.matrixAutoUpdate = true;
    q.o.position.set(heap.x + cos(0.5) * r, y + 0.05 + (n >> 2) * 0.06, heap.z - sin(0.5) * r);
    q.o.rotation.set(0.05, a, PI / 2);
    n++;
    g.audio.play('load_down', { pos: q.o.position, vol: 0.7 });
  };
  m.each(() => {
    for (const { n } of men.folk) {
      /* the player is far away, so the dam under them is only drawn and cannot carry them */ n.through = 1;
      n.floor = W.floorAt(n.position.x, n.position.z, n.position.y + 0.6);
    }
    for (const q of guns) if (!q.down && flat(q.s.n.position, heap) < 3.4) lay(q);
  });
  void P.play(null);
  const eye = ground(g, GATE.x + 11, GATE.z + 5.5, 2.1),
    look2 = ground(g, GATE.x + 1, GATE.z + 1, 1.1),
    low = ground(g, heap.x + 1.6, heap.z + 2.6, 1.0),
    pile: [number, number, number] = [heap.x, y + 0.3, heap.z];
  await m.scene([
    { secs: 6, cam: { from: eye.toArray(), to: [eye.x - 1.5, eye.y + 0.3, eye.z], look: look2.toArray(), fov: 46, dur: 6, ease: 'linear' } },
    { ...beat(m, WALKOUT.rifles), cam: { from: low.toArray(), to: [low.x - 0.4, low.y + 0.2, low.z - 0.3], look: pile, fov: 44, dur: 5, ease: 'linear' } },
    {
      ...beat(m, WALKOUT.trucks),
      cam: { from: [eye.x + 3, eye.y + 1.5, eye.z + 2], look: ground(g, 14133, -380, 1).toArray(), fov: 50, dur: 5, ease: 'linear' },
    },
    beat(m, WALKOUT.chain),
  ]);
  await m.guard(g.ui.fade(1, 0.5));
  men.end();
  for (const q of guns) q.o.removeFromParent();
  void d;
}
/** At the chain, with the friend and the others behind the second row of sandbags. */
async function post(m: Run) {
  const d = await begin(m, PLACES * COATS, 4);
  if (d.chain) return d;
  d.shine.end();
  d.belief.show(false);
  d.asc?.clear();
  hour(m, 6.3);
  const g = m.g,
    c = (d.chain = new Breakout(m)),
    P = g.player;
  put(m, behind(BAGS, 6, -1.5));
  const n = d.crew.folk,
    men: Person[] = [];
  n.forEach((s, i) => {
    const b = i === PALI ? behind(BAGS, 0.85, -0.95) : i < 6 ? behind(OTHERS, 0.9, -1.9 + i * 0.76) : behind(OTHERS, 3.2 + (i % 2), -1.6 + (i - 6) * 1.1);
    d.crew.spot(s, b.x, b.z, b.yaw, 'crouch_idle', true);
    const shoots = i === PALI || i === 0 || i === 2 || i === 3;
    if (!shoots && i < 6) arm(m, s.n);
    if (shoots) men.push(s.n);
  });
  c.arm(men);
  const w = behind(BAGS, 3.6, 2.4);
  d.wolf.place(w.x, w.z, w.yaw);
  void d.wolf.stay(w.x, w.z, w.yaw, 'lie');
  P.crouching = false;
  return d;
}
/** A rifle in the arm of somebody who waits behind the sandbags. */
function arm(m: Run, n: Person) {
  const o = rifle(true);
  o.position.set(-0.16, 0.72, 0.3);
  o.rotation.set(-0.12, 0.1, 0);
  n.root.add(o);
  m.g.engine.adopt(o);
}

const M: TaleMission = {
  id: 's13_zuhak',
  ...MISSION,
  at: [BEGIN.x, BEGIN.z],
  hour: 18.3,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'autumn', weather: 'fair' },
  tale: 'sangar',
  city: 'bamyan',
  order: 13,
  needs: ['s10_hills'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: [[['1'], 'Gorgak: howl, or pull a guard down', ['D-pad left']], ...CREEP.filter((r) => !['1', '2'].includes(r[0][0])), ...GUN],
  warm: async () => [
    ...samples(),
    glowSample(),
    ...coatSamples(),
    ...chainSamples(),
    mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial()),
    new Puffs(1, 0xb9a07a, 1, 1, 1, 0.5).o,
  ],
  brings: (m) => ({ past: { trucks: keep(m).through } }),
  steps: [
    {
      id: 'plan',
      back: async (m) => {
        m.data.keep = { t: 0, sum: MOST, through: 0 };
        put(m, BEGIN);
        await begin(m, 0, 0);
        hour(m, 17.9);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          me = ground(g, BEGIN.x, BEGIN.z),
          fort = ground(g, 14110, -420, 20),
          f = behind({ ...BEGIN, yaw: 0.6 }, 0.2, -1.5);
        g.audio.music('tense');
        wait(m, { x: me.x + 0.4, z: me.z + 0.6 });
        const L = d.crew.folk[PALI];
        d.crew.spot(L, f.x, f.z, atan2(me.x - f.x, me.z - f.z), null, true);
        P.teleport(me.x, me.z, atan2(f.x - me.x, f.z - me.z), me.y);
        d.wolf.place(me.x + 1.3, me.z + 0.9, -1.6);
        const c = two(
            m,
            () => P.position,
            () => L.n.position,
          ),
          over = ground(g, 14262, -688, 6.5);
        await m.scene([
          {
            ...beat(m, PLAN.forty),
            cam: { from: over.toArray(), to: [over.x - 3, over.y + 0.6, over.z + 1], look: fort.toArray(), fov: 34, dur: 7, ease: 'linear' },
          },
          { ...beat(m, PLAN.count), cam: c.a },
          { ...beat(m, PLAN.eight), cam: c.b },
          { ...beat(m, PLAN.leave), cam: c.both },
        ]);
        put(m, { ...BEGIN, yaw: atan2(PLACE[0][0] - BEGIN.x, PLACE[0][1] - BEGIN.z) });
      },
    },
    {
      id: 'coats',
      back: async (m) => {
        if (!m.data.zuhak) {
          put(m, { ...BEGIN, yaw: atan2(PLACE[0][0] - BEGIN.x, PLACE[0][1] - BEGIN.z) });
          await begin(m, 0, 0);
          wait(m, BEGIN);
          hour(m, 18);
          m.g.audio.music('tense');
        }
      },
      enter: async (m) => {
        const d = D(m),
          P = m.g.player;
        m.g.sky.rate = 0.1;
        d.belief.show(true);
        d.crew.follow(() => P.position);
        chat(m, HANG.first);
        await hang(m);
        m.g.sky.rate = 0.04;
        chat(m, HANG.all);
      },
    },
    {
      id: 'engines',
      back: async (m) => {
        if (!m.data.zuhak) {
          const [x, z] = PLACE[4];
          put(m, { x: x + 1, z: z + 0.5, yaw: -1.9 });
          await begin(m, PLACES * COATS, 0);
          wait(m, { x: x + 2, z: z - 2 });
          hour(m, 18.2);
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          pulls = CARS.map((c) => (m.tries > 2 ? 1 : c.pull));
        d.belief.show(true);
        d.crew.follow(() => P.position);
        chat(m, START.go);
        let n = 0,
          busy = false;
        const nose = (i: number) => {
            const v = d.cars[i];
            const l = CARS[i].front + 0.3;
            return V(v.position.x + sin(v.yaw) * l, v.position.y + 0.8, v.position.z + cos(v.yaw) * l);
          },
          off = () =>
            d.cars
              .map((_, i) => i)
              .filter((i) => !d.belief.has('car' + i))
              .sort((a, b) => flat(d.cars[a].position, P.position) - flat(d.cars[b].position, P.position));
        let tried = false;
        const show = () =>
          m.goal(...GOAL.engines(n), {
            left: () => (4 - n) * 60 + (off().length ? flat(P.position, d.cars[off()[0]].position) : 0),
            nudge: line(m, NUDGE.engines),
            way: false,
          });
        show();
        m.mark('goal', () => (off().length ? nose(off()[0]).setY(d.cars[off()[0]].position.y + 1.5) : P.position), 'objective', MARK.car, true);
        const it = {
          id: 'motor',
          pos: () => (off().length ? nose(off()[0]) : V(0, -999, 0)),
          r: 3.2,
          label: KEY.start as Pair,
          priority: 6,
          enabled: () => !busy && P.state === 'foot' && n < 4,
          run: () => {
            const i = off()[0];
            busy = true;
            g.audio.play('starter', { pos: d.cars[i].position, rate: 0.9 + i * 0.05 });
            void P.play('pickup', { upper: true });
            void m.wait(1.1).then(
              () => {
                busy = false;
                if (--pulls[i] > 0) {
                  it.label = KEY.again as Pair;
                  if (!tried) {
                    tried = true;
                    chat(m, START.old);
                  }
                  return;
                }
                it.label = KEY.start as Pair;
                run(m, i);
                n++;
                show();
              },
              () => {},
            );
          },
        };
        g.interact.add(it);
        m.after(() => g.interact.remove('motor'), true);
        await m.until(() => n >= 4);
        g.ui.unmark('goal');
        m.did();
        chat(m, START.runs);
        await m.wait(3);
      },
    },
    {
      id: 'scouts',
      back: async (m) => {
        if (!m.data.zuhak) {
          const [x, z] = PLACE[0];
          put(m, { x, z, yaw: 0.6 });
          await begin(m, PLACES * COATS, 4);
          wait(m, at(PLACE[0]));
          hour(m, 18.35);
        }
      },
      enter: async (m) => {
        const d = D(m),
          P = m.g.player;
        d.belief.show(true);
        d.crew.follow(() => P.position);
        m.tip = LOST.fake[1];
        m.after(() => {
          m.tip = null;
        }, true);
        chat(m, LOOK.comes, LOOK.sticks);
        await m.until(() => !m.g.ui.titled);
        await look(m, 0);
        chat(m, LOOK.second);
        await look(m, 1);
        chat(m, LOOK.third);
        await look(m, 2);
        chat(m, LOOK.over);
        keep(m).sum = d.belief.sum;
        await m.wait(7);
        await m.scene([
          { ...beat(m, SAID.phone), cam: m.shot(() => P.position, P.yaw, { az: 0.6, d: 4.4, h: 1.9, fov: 46 }) },
          beat(m, SAID.take),
          { ...beat(m, SAID.chain), cam: m.shot(() => P.position, P.yaw, { az: -0.7, d: 3.2, h: 1.6, fov: 42 }) },
        ]);
        m.still();
        await m.guard(m.g.ui.fade(1, 0.6));
        released(m);
        d.crew.folk.forEach((s) => s.n.faceTo(null));
      },
    },
    {
      id: 'path',
      back: async (m) => {
        hour(m, 6);
        await alone(m, 0, { x: PATH[1][0], z: PATH[1][1], yaw: 0.2 });
      },
      enter: async (m) => {
        hour(m, 6);
        await alone(m, 0, { x: PATH[1][0], z: PATH[1][1], yaw: 0.2 });
        void m.g.ui.fade(0, 0.8);
        m.g.audio.music('tense');
        chat(m, SAID.guards);
        await creep(m, GOAL.tower, TOWER, MARK.tower, way(1, 27));
        chat(m, SAID.tower);
      },
    },
    {
      id: 'gate',
      back: async (m) => {
        hour(m, 6.1);
        await alone(m, 3, { x: TOWER.x, z: TOWER.z, yaw: 0.4 });
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = D(m),
          a = d.asc!;
        m.g.audio.music('tense');
        await creep(m, GOAL.gate, GATE, MARK.gate, way(25, 35));
        chat(m, SAID.gate);
        m.tip = TIP.path;
        m.goal(...GOAL.man, { way: way(33, 41), nudge: line(m, NUDGE.man) });
        m.mark('goal', () => a.phone.pos, 'objective', MARK.phone, true);
        await m.until(() => a.phone.down && !a.squad.angry);
        g.ui.unmark('goal');
        m.did();
        m.tip = null;
        void P;
      },
    },
    {
      id: 'call',
      back: async (m) => {
        hour(m, 6.1);
        if (!m.data.zuhak) {
          const s = sit();
          await alone(m, 5, { x: s.x + 1.5, z: s.z + 0.4, yaw: s.yaw });
          const a = D(m).asc!;
          a.phone.n.remove();
          a.on = false;
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player as Hero,
          d = D(m),
          o = table(m),
          s = sit(),
          ear = o.getObjectByName('ear')!,
          bell = V(DESK.x, o.position.y + 0.9, DESK.z);
        let ring = 0,
          on = true;
        m.each((dt) => {
          if (on && (ring -= dt) < 0) {
            ring = 3.2;
            g.audio.play('line_ring', { pos: bell });
          }
        });
        await m.use(...GOAL.phone, () => bell, KEY.answer, 2.6, undefined, { name: MARK.phone, nudge: line(m, NUDGE.phone), way: false });
        on = false;
        d.asc!.on = false;
        await m.guard(g.ui.fade(1, 0.3));
        d.asc!.clear();
        hour(m, 6.1);
        P.crouching = false;
        P.teleport(s.x, s.z, s.yaw, g.world.floorAt(s.x, s.z));
        d.wolf.place(s.x + 0.5, s.z + 1.3, s.yaw + 0.5);
        const call = raise(P as never, handset());
        m.after(() => {
          call.end();
          ear.visible = true;
        }, true);
        await m.wait(0.3);
        void g.ui.fade(0, 0.4);
        const me = () => P.position;
        await m.scene([
          {
            ...beat(m, CALL.help),
            cam: m.shot(me, s.yaw, { az: 0.5, d: 2.3, h: 1.55, fov: 40 }),
            do: () => {
              ear.visible = false;
              call.up(1e9, true);
            },
          },
          { ...beat(m, CALL.none), cam: m.shot(me, s.yaw, { az: 0.3, d: 1.7, h: 1.58, look: 1.5, fov: 36 }) },
          beat(m, CALL.what),
          { ...beat(m, CALL.home), cam: m.shot(me, s.yaw, { az: -0.55, d: 1.9, h: 1.5, look: 1.45, fov: 38 }) },
          { ...beat(m, CALL.long), do: () => call.down() },
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.5));
        released(m);
        hour(m, 6.3);
        await m.wait(0.2);
        void g.ui.fade(0, 0.6);
        await leaving(m);
      },
    },
    {
      id: 'chain',
      back: async (m) => {
        await post(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player as Hero,
          d = await post(m),
          c = d.chain!,
          K = keep(m),
          hero = behind(BAGS, 0.95, 0.75),
          bags = ground(g, hero.x, hero.z),
          safe = () => flat(P.position, bags) < 1.9;
        K.through = 0;
        void g.ui.fade(0, 0.7);
        g.audio.music('tense');
        m.tip = TIP.chain;
        m.after(() => {
          m.tip = null;
        }, true);
        chat(m, CHAIN.why);
        c.rifle.take();
        m.goal(...GOAL.bags, { way: false, nudge: line(m, NUDGE.bags) });
        m.mark('goal', bags, 'objective', MARK.bags, true);
        let t = 0;
        await m.until((dt) => !g.ui.titled && ((t += dt) > 14 || (t > 2 && safe())));
        g.audio.music('chase');
        g.ui.unmark('goal');
        m.did();
        m.teach('down', TEACH.down, { when: safe, done: () => P.crouching });
        const shots = c.rifle.shots;
        m.teach('shoot', TEACH.shoot, { when: () => c.truck?.mode === 'hold', done: () => c.rifle.shots > shots });
        const hold = m.tries > 2 ? 55 : 38;
        m.each(() => {
          const q = c.truck;
          if (q && !q.fate && q.mode === 'hold') g.ui.meter(METER.chain, c.left, hold);
          else g.ui.meter(null);
        });
        for (let k = 1; k <= 2; k++) {
          m.goal(...GOAL.stop(k), { left: () => c.truck?.car.health ?? 1, nudge: line(m, NUDGE.stop), way: false });
          m.near('truck', () => (c.truck?.fate ? 0 : (c.truck?.car.health ?? 1)), [`Truck ${k} stopped`], undefined);
          const ok = await c.fight(hold);
          if (!ok) K.through++;
          else m.did();
          if (k === 1) {
            m.warn(line(m, ok ? CHAIN.second : CHAIN.after));
            await m.wait(4);
          }
          if (!ok) chat(m, CHAIN.through);
        }
        g.ui.meter(null);
        g.audio.music('tense');
        await m.wait(2);
        chat(m, CHAIN.done);
        await m.wait(4);
      },
    },
    {
      id: 'end',
      back: async (m) => {
        await post(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player as Hero,
          d = D(m),
          L = d.crew.folk[PALI],
          leads = m.data.hero !== 'latif';
        await m.guard(g.ui.fade(1, 0.6));
        d.chain!.stop();
        hour(m, 6.6);
        g.audio.music('explore');
        P.crouching = false;
        const a = { x: 13975, z: -584, yaw: 0 },
          b = { x: 13976.3, z: -583 };
        P.teleport(a.x, a.z, atan2(b.x - a.x, b.z - a.z), g.world.floorAt(a.x, a.z));
        d.crew.spot(L, b.x, b.z, atan2(a.x - b.x, a.z - b.z), null, true);
        d.crew.folk.filter((s) => s !== L).forEach((s, i) => d.crew.spot(s, OTHERS.x - 3 + (i % 4) * 1.5, OTHERS.z + 3 + (i >> 2) * 1.5, 0.6 + i, null, true));
        d.wolf.place(a.x - 1.2, a.z + 0.6, 1);
        await m.wait(0.4);
        void g.ui.fade(0, 0.9);
        const jan = () => (leads ? P.position : L.n.position),
          lat = () => (leads ? L.n.position : P.position),
          c = two(m, jan, lat),
          top = ground(g, a.x - 5, a.z + 7, 3.4);
        await m.scene([
          {
            ...beat(m, END.open),
            cam: {
              from: top.toArray(),
              to: [top.x + 1, top.y + 0.5, top.z],
              look: [a.x + 14, P.position.y - 1, a.z - 18] as [number, number, number],
              fov: 50,
              dur: 6,
              ease: 'linear',
            },
          },
          { ...beat(m, END.go), cam: c.a },
          { ...beat(m, END.key), cam: c.b },
          { ...beat(m, END.after), cam: c.both, do: () => g.audio.play('coins', { pos: lat(), vol: 0.5 }) },
          { secs: 3 },
        ]);
        const K = keep(m);
        m.facts = [
          [COUNT.time, took(K.t)],
          [BELIEVED, MEN(K.sum)],
          [COUNT.trucks, outOf(2 - K.through, 2)],
        ];
      },
    },
  ],
};
export default M;
