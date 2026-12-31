import * as THREE from 'three';
import type { Person } from '../../../../actors/person';

import type { V3, Vehicle } from '../../../../core/types';
import { freeSpot, vec, type Spot } from '../../../kit';
import type { Beat, Run, Said } from '../../../run';
import { two } from '../../../story';
import type { TaleMission } from '../../info';
import { ask, Gate, List, Road, type Fare } from '../../pieces/ask';
import { samples } from '../../props';
import { num, took, type Fact } from '../../../../core/read';
import { COUNT, MATE, N, THEM } from '../../words';
import type { GunTruck } from '../../../../combat/truck';
import { aside, block, fight, greyVan, parked, Van } from './chase';
import { load, samples as dusty, Trail } from './dust';
import { Bed, gunPickup, Mate, overVan, shootout } from './ride';
import {
  ASK,
  BOARD,
  BYE,
  CHASE,
  DUST,
  FACTS,
  FARMER,
  FREE,
  GATE,
  GOAL,
  GRANNY,
  HINT,
  KEY,
  LIST,
  LOST,
  MARK,
  MASON,
  METER,
  MISSION,
  NUDGE,
  NURSE,
  PLACE,
  POSTMAN,
  SHEPHERD,
  SON,
  START,
  TEACH,
  TEACHER,
  TELL,
  TRUCKER,
  WHO,
} from './words';
/** Metres along the road from the car repair to the Red City. The villages and the road are those of the real map. */
const FROM: [number, number] = [751, -281],
  TO: [number, number] = [14060, -380],
  RED = 15050,
  VIEW = 14782,
  HOME = 8400;
type Place = keyof typeof PLACE;
type Id = 'farmer' | 'teacher' | 'mason' | 'granny';
const RIDERS: Record<Id, { model: 'elder_man' | 'woman_a' | 'man_c' | 'woman_c'; look: number; name: string; home: Place; seat: number }> = {
  farmer: { model: 'elder_man', look: 3, name: FARMER, home: 'mollayan', seat: 2 },
  teacher: { model: 'woman_a', look: 4, name: TEACHER, home: 'ahangaran', seat: 3 },
  mason: { model: 'man_c', look: 2, name: MASON, home: 'toopchi', seat: 4 },
  granny: { model: 'woman_c', look: 1, name: GRANNY, home: 'jarastooghi', seat: 5 },
};
/** The three parts of the way down: where each begins, its post, and who gets out where. */
interface Leg {
  from: number;
  gate: number;
  ride: Id[];
  tell: [Id, number, number][];
  stops: [Id, number][];
  hour: number;
}
const LEGS: Leg[] = [
  {
    from: 16,
    gate: 2960,
    ride: ['farmer', 'teacher', 'mason', 'granny'],
    tell: [
      ['farmer', 0, 420],
      ['teacher', 0, 900],
      ['mason', 0, 1400],
      ['granny', 0, 1900],
    ],
    stops: [['farmer', 3522]],
    hour: 17.55,
  },
  {
    from: 6250,
    gate: 7790,
    ride: ['teacher', 'mason', 'granny'],
    tell: [
      ['teacher', 1, 6370],
      ['mason', 1, 6650],
      ['granny', 1, 6930],
    ],
    stops: [['teacher', 8313]],
    hour: 17.7,
  },
  {
    from: 10350,
    gate: 12430,
    ride: ['mason', 'granny'],
    tell: [['mason', 2, 10640]],
    stops: [
      ['mason', 11152],
      ['granny', 13127],
    ],
    hour: 17.8,
  },
];
interface Keep {
  way: 'van' | 'dust';
  wrong: number;
  s: number;
  t: number;
}
/** Everything of the trip, made anew for each part of it. */
interface Trip {
  road: Road;
  leg: number;
  car: Vehicle;
  gate: Gate | null;
  fares: Fare[];
  list: List;
  truck: Vehicle | null;
  van: Van | null;
  /** the way home on the truck: Jan's place, the pickups, and Jan himself if Latif leads */ bed: Bed | null;
  guns: GunTruck[];
  mate: Mate | null;
}
const T = (m: Run) => m.data.trip as Trip,
  keep = (m: Run) => (m.data.keep ??= { way: m.g.q.get('way') === 'dust' ? 'dust' : 'van', wrong: 0, s: 10400, t: 0 }) as Keep;
const pal = (m: Run) =>
  m.data.hero === 'latif' ? { id: 'jan', model: 'hero' as const, look: 0, name: N } : { id: 'latif', model: MATE.model, look: MATE.look, name: MATE.name };
const beat = (l: Said, o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], ...o }),
  P3 = (s: Spot): V3 => vec(s),
  side = (v: Vehicle, k: number, f = 0): V3 =>
    new THREE.Vector3(v.position.x - Math.cos(v.yaw) * k + Math.sin(v.yaw) * f, v.position.y, v.position.z + Math.sin(v.yaw) * k + Math.cos(v.yaw) * f);
const WORDS = {
  title: LIST.title,
  where: LIST.where,
  empty: LIST.empty,
  list: KEY.list,
  shut: KEY.shut,
  choose: KEY.choose,
  say: KEY.say,
  wait: METER.wait,
} as const;

function trip(m: Run): Trip {
  if (m.data.trip) return T(m);
  const g = m.g,
    t = (m.data.trip = {
      road: new Road(g, FROM, TO),
      leg: -1,
      gate: null,
      fares: [],
      truck: null,
      van: null,
      bed: null,
      guns: [],
      mate: null,
    } as unknown as Trip);
  t.list = new List(m, () => t.fares, WORDS);
  g.sky.rate = 0.02;
  m.each((dt) => {
    keep(m).t += dt;
    t.gate?.update(dt);
  }, true);
  g.audio.music('tense');
  return t;
}
/** Takes away what the last part of the way has left. */
function clear(m: Run) {
  const t = T(m),
    g = m.g;
  t.list.close();
  if (g.player.vehicle) g.vehicles.exit();
  t.gate?.remove();
  t.bed?.drop();
  for (const q of t.guns) q.remove();
  t.guns = [];
  t.gate = t.truck = t.van = t.bed = t.mate = null;
  for (const n of m.people.values()) n.remove();
  m.people.clear();
  for (const v of m.cars.values()) v.remove();
  m.cars.clear();
}
/** On the black screen: he is far down the valley, and the ground there has to come first. */
async function land(m: Run, s: Spot) {
  const g = m.g,
    W = g.world,
    all = () =>
      [
        [0, 0],
        [170, 0],
        [-170, 0],
        [0, 170],
        [0, -170],
      ].every(([a, b]) => W.known(s.x + a, s.z + b));
  let t = 0,
    still = 0,
    again = 0;
  await m.until((dt) => {
    t += dt;
    if ((again -= dt) < 0) {
      again = 0.25;
      g.player.teleport(s.x, s.z, s.yaw, W.floorAt(s.x, s.z));
      g.player.camera.yaw = s.yaw;
    }
    still = all() ? still + dt : 0;
    return still > 0.6 || t > 14;
  });
}
/** Friend and passengers in their seats, and he at the wheel. */
async function aboard(m: Run, car: Vehicle, ids: Id[]) {
  const g = m.g,
    t = T(m),
    f = pal(m),
    sit: [Person, number][] = [
      [m.person('pal', f.model, f.name, car.position.toArray().filter((_, i) => i !== 1) as [number, number], { look: f.look }) as unknown as Person, 1],
    ];
  t.fares = ids.map((id) => {
    const r = RIDERS[id],
      n = m.person(id, r.model, r.name, [car.position.x, car.position.z], { look: r.look }) as unknown as Person;
    sit.push([n, r.seat]);
    return { id, who: WHO[id], home: PLACE[r.home], n, said: true };
  });
  let w = 0;
  await m.until((dt) => (w += dt) > 12 || sit.every(([n]) => n.rig));
  for (const [n, k] of sit) void n.getIn(car, k, { now: true });
  g.vehicles.enter(car);
  g.player.camera.yaw = car.yaw;
  g.player.camera.pitch = -0.12;
}
/** Without lights: the switch is off for as long as he follows the truck. */
function dark(m: Run, v: Vehicle) {
  Object.defineProperty(v, 'lights', { configurable: true, get: () => false, set: () => {} });
  m.after(() => {
    delete (v as { lights?: boolean }).lights;
  });
}
const smallCar = (m: Run, at: Spot) => m.car('car', 'corolla', at, { color: 0x4c4a40, health: 260 }),
  bigVan = (m: Run, at: Spot) => m.car('car', 'van', at, { color: 0xe0ddd2, health: 300 });
function lorry(m: Run, s: number, to: number) {
  const t = T(m),
    v = (t.truck = m.car('potatoes', 'truck', t.road.at(s, 2.1), { color: 0x8a3a24, locked: true, health: 9e3 }));
  load(v);
  m.g.engine.adopt(v.cargo);
  const ai = { mode: 'path' as const, points: t.road.part(s, to), speed: 19 };
  v.setAi(ai);
  ai.speed = 0;
  m.data.lorry = ai;
  return v;
}
/** One part of the way, from its first metre. */
async function begin(m: Run, k: number) {
  const g = m.g,
    t = trip(m),
    L = LEGS[k],
    K = keep(m);
  clear(m);
  t.leg = k;
  m.data.night?.(L.hour);
  await land(m, t.road.at(L.from, 2));
  t.gate = new Gate(m, t.road, L.gate);
  t.car = (K.way === 'van' ? bigVan : smallCar)(m, t.road.at(L.from, 2));
  if (K.way === 'dust') {
    lorry(m, L.from + 17, L.gate + 620);
    dark(m, t.car);
  }
  await aboard(m, t.car, K.way === 'van' ? L.ride : []);
  for (const f of t.fares) f.said = k > 0;
  g.audio.music('tense');
}
/** Black, somewhere else, and light again. */
async function cut(m: Run, f: () => Promise<void>) {
  const g = m.g;
  await m.guard(g.ui.fade(1, 0.7));
  g.ui.hush();
  await f();
  await m.wait(0.3);
  void g.ui.fade(0, 0.9);
}
const wreck = (m: Run) => {
  const v = T(m).car;
  m.each(() => {
    if (v.dead || v.health <= 0) m.fail(...LOST.wreck);
  });
};

/** With passengers: they talk, the guard asks, and one after the other gets home. */
async function withPeople(m: Run, k: number) {
  const g = m.g,
    t = T(m),
    { road, car, gate } = t,
    L = LEGS[k],
    told = new Set<number>(),
    last = k === 2,
    f = pal(m);
  let at = road.s(car.position);
  wreck(m);
  if (k === 0) m.chat([BOARD.nails]);
  m.each(() => {
    at = road.s(car.position, at);
    L.tell.forEach(([id, i, s], n) => {
      if (at > s && !told.has(n)) {
        told.add(n);
        m.chat([TELL[id][i]]);
        const q = t.fares.find((o) => o.id === id);
        if (q) q.said = true;
        if (!n && !k) m.teach('road-list', TEACH.list, { when: () => told.size > 1 && !g.ui.talking, done: () => t.list.open });
      }
    });
    if (last && at > 11420 && !told.has(9)) {
      told.add(9);
      m.chat([SON[f.id as 'jan' | 'latif']]);
      t.fares.push({ id: 'pal', who: WHO[f.id], home: PLACE.jarastooghi, said: true });
    }
  });
  const drop = async ([id, s]: [Id, number]) => {
    const n = m.people.get(id) as unknown as Person,
      p = P3(road.at(s, 2.2));
    await m.reach(...GOAL.drop(PLACE[RIDERS[id].home]), p, { r: 15, stop: true, car, label: PLACE[RIDERS[id].home], nudge: NUDGE.drop });
    g.player.setControl(false);
    m.after(() => g.player.setControl(true), true);
    g.audio.play('van_open', { pos: car.position });
    m.chat([BYE[id]]);
    await m.guard(n.getOut());
    const q = side(car, 7, 9),
      a = freeSpot(g, q.x, q.z, 0.6);
    void n.walkTo(a.x, a.z);
    t.fares = t.fares.filter((o) => o.id !== id);
    g.audio.play('van_close', { pos: car.position });
    await m.wait(0.7);
    g.player.setControl(true);
    let w = 0;
    await m.until((dt) => (w += dt) > 3 || !g.ui.talking);
  };
  for (const s of L.stops) if (s[1] < L.gate) await drop(s);
  let shouted = false;
  m.each(() => {
    if (!shouted && L.gate - at < 46 && L.gate > at) {
      shouted = true;
      g.audio.play('whistle', { pos: gate!.men[0].pos });
      m.warn(ASK.stop);
    }
    if (!gate!.up && at > L.gate - 1 && at < L.gate + 12) m.fail(...LOST.ram);
  });
  await m.reach(...GOAL.post(k + 1), P3(road.at(L.gate - 7, 2)), { r: 6.5, stop: true, car, label: MARK.post(k + 1), nudge: NUDGE.drive });
  await window_(m, k);
  for (const s of L.stops) if (s[1] > L.gate) await drop(s);
}
/** The guard at the window: one question about one of them. */
async function window_(m: Run, k: number) {
  const g = m.g,
    t = T(m),
    { car } = t,
    gate = t.gate!,
    ids = t.fares,
    K = keep(m),
    q = k === 2 ? ids[ids.length - 1] : ids[Math.floor(Math.random() * ids.length)],
    C = g.player.camera;
  g.player.setControl(false);
  const free = () => {
    C.release();
    C.yaw = car.yaw;
    g.player.setControl(true);
  };
  m.after(free, true);
  m.goal(...GOAL.answer, { way: false });
  m.teach('road-pick', TEACH.pick, { done: () => gate.up });
  const guard = await gate.come(car),
    eye = side(car, -4.1, 4.6),
    at = side(car, -0.7, 0.2),
    up = Math.max(eye.y + 1.75, g.world.floorAt(eye.x, eye.z) + 1.7);
  void C.cinematic([{ from: [eye.x, up, eye.z], look: [at.x, at.y + 1.25, at.z], fov: 44, dur: 1.2, ease: 'linear' }], { hold: true });
  const others = Object.values(PLACE)
      .filter((p) => p !== q.home)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2),
    options = [q.home, ...others].sort(() => Math.random() - 0.5);
  m.data.right = q.home[0];
  const wrong = await ask(m, t.list, WORDS, guard, {
    fare: q,
    ask: q.id === 'pal' ? ASK.beside : ASK[q.id as Id],
    options,
    right: q.home,
    good: ASK.good,
    odd: ASK.odd,
    slow: ASK.slow,
    after: q.id === 'pal' ? ASK.son : undefined,
  });
  K.wrong += wrong;
  if (wrong > 1) {
    m.fail(...LOST.wrong);
    return m.wait(9);
  }
  gate.open(true);
  gate.back();
  free();
  m.did();
  await m.until(() => gate.up);
}

/** Behind the potato truck: near enough to be hidden, not so near that he hears it. */
async function inDust(m: Run, k: number) {
  const g = m.g,
    t = T(m),
    { road, car } = t,
    gate = t.gate!,
    L = LEGS[k],
    truck = t.truck!,
    ai = m.data.lorry as { speed: number },
    trail = new Trail();
  g.scene.add(trail.o);
  m.after(() => {
    trail.drop();
    g.ui.meter(null);
  }, true);
  wreck(m);
  let at = road.s(car.position),
    ts = road.s(truck.position),
    bare = 0,
    away = 0,
    bumps = 0,
    hit = -9,
    time = 0,
    warned = -20,
    near = false,
    past = false,
    talked = k === 0;
  if (k === 0) m.chat([BOARD.lights, BOARD.nails, DUST.how]);
  m.goal(...GOAL.truck(k + 1), { left: () => Math.round((L.gate + 130 - at) / 20), way: false, nudge: DUST.far });
  m.near('metres', () => L.gate + 130 - at, ['Past the post']);
  m.mark('truck', () => truck.position, 'vehicle', MARK.truck);
  m.on('vehicle:crash', (e) => {
    if (e.v !== car || time - hit < 1.5 || e.power < 1.2 || at < ts - 14) return;
    hit = time;
    if (++bumps > 2) m.fail(...LOST.bump);
    else m.chat([DUST.bump]);
  });
  await m.until((dt) => {
    time += dt;
    at = road.s(car.position, at);
    ts = road.s(truck.position, ts);
    trail.update(dt, g, truck, 3.9);
    const gap = ts - at - 5.8,
      by = ts > L.gate - 75 && ts < L.gate + 40;
    ai.speed = g.ui.titled || (time < 2.5 && Math.abs(car.speed) < 1) ? 0 : by ? 5.5 : gap > 55 ? 7 : gap > 24 ? 10.5 : 13;
    const cover = gap < 0 ? 0 : Math.max(0, Math.min(1, (34 - gap) / 12));
    g.ui.meter(METER.dust, Math.max(0.02, cover), 1);
    if (gap > 30 && time - warned > 14) {
      warned = time;
      m.remark(DUST.far);
    }
    away = gap > 95 ? away + dt : 0;
    if (away > 5) m.fail(...LOST.lost);
    if (!talked && at > L.from + 330 && !g.ui.talking) {
      talked = true;
      m.chat(k === 1 ? [DUST.on, DUST.first] : [DUST.hungry, DUST.eat]);
    }
    const zone = at > L.gate - 70 && at < L.gate + 45;
    if (!near && ts > L.gate - 190) {
      near = true;
      g.ui.hush();
      m.chat([DUST.post]);
    }
    bare = zone && cover < (m.tries > 1 ? 0.12 : 0.3) ? bare + dt : Math.max(0, bare - dt);
    if (bare > 1.3) {
      g.audio.play('whistle', { pos: gate.men[0].pos });
      m.fail(...LOST.seen);
    }
    gate.open(ts > L.gate - 60 && (ts < L.gate + 34 || Math.abs(at - L.gate) < 7));
    if (!past && at > L.gate + 12) {
      past = true;
      m.chat([k === 2 ? DUST.third : DUST.past]);
    }
    return at > L.gate + 130;
  });
  m.did();
  await m.until(() => !g.ui.talking);
}
const leg = (k: number) => async (m: Run) => {
  if (trip(m).leg !== k) await cut(m, () => begin(m, k));
  await (keep(m).way === 'van' ? withPeople : inDust)(m, k);
};

/** Three vehicles before the car repair, and four people who want to go home. */
async function yard(m: Run) {
  const g = m.g,
    t = trip(m),
    R = t.road;
  clear(m);
  t.leg = 9;
  const at = R.at(9.5, 3.4);
  m.put(at);
  await land(m, at);
  m.car('van', 'van', R.at(18, 2.2), { color: 0xe0ddd2, health: 300 });
  lorry(m, 54, LEGS[0].gate + 620);
  m.data.lorry.speed = 0;
  m.car('small', 'corolla', R.at(41, 2.6), { color: 0x4c4a40, health: 260 });
  const f = pal(m),
    n = m.person('pal', f.model, f.name, R.at(11.2, 4.6), { look: f.look });
  void n;
  Object.keys(RIDERS).forEach((id, i) => {
    const r = RIDERS[id as Id],
      p = R.at(20 + i * 1.1, 4.9 + (i % 2) * 0.6),
      q = m.person(id, r.model, r.name, p, { look: r.look });
    q.faceTo(m.cars.get('van')!.position);
  });
  m.person('trucker', 'man_b', TRUCKER, R.at(47, 5), { look: 3 });
  m.put(at);
}
/** Below the Red City: the shut gate, both pickups and the grey van before it. */
async function below(m: Run) {
  const t = trip(m),
    R = t.road,
    K = keep(m);
  clear(m);
  t.leg = 3;
  m.data.night?.(17.86);
  await land(m, R.at(13900, 2));
  t.car = (K.way === 'van' ? bigVan : smallCar)(m, R.at(13900, 2));
  await aboard(m, t.car, []);
  const v = m.car('potatoes', 'truck', R.at(VIEW - 24, -3, true), { color: 0x8a3a24, locked: true, health: 9e3 });
  load(v);
  m.g.engine.adopt(v.cargo);
  m.person('trucker', 'man_b', TRUCKER, R.at(VIEW - 1, 5), { look: 3 });
}
function strong(m: Run) {
  const t = T(m),
    R = t.road;
  t.gate = new Gate(m, R, RED, { wall: true, men: [0, 1, 2, 3, 4] });
  t.guns = [gunPickup(m, 0, R.at(RED - 16, -2.6, true)), gunPickup(m, 1, R.at(RED - 25, 3.6, true))];
  for (const q of t.guns) {
    q.car.setAi({ mode: 'park' });
    m.g.ui.unmark(q.id);
  }
  greyVan(m, R.at(RED - 9, 2.4, true));
}
/** He at the wheel with the nose homewards, `s` metres along; the van behind him, and the pickups between. */
async function homeward(m: Run, s: number, hunted: boolean) {
  const t = trip(m),
    R = t.road,
    g = m.g;
  clear(m);
  t.leg = hunted ? 4 : 5;
  m.data.night?.(17.9);
  await land(m, R.at(s, -2, true));
  t.car = m.car('car', 'truck', R.at(s, -2, true), { color: 0x8a3a24, health: 900 });
  t.bed = new Bed(m, t.car);
  m.after(() => t.bed?.drop());
  if (hunted) t.guns = [gunPickup(m, 0, R.at(s + 38, -2, true)), gunPickup(m, 1, R.at(s + 52, -2, true))];
  const v = greyVan(m, R.at(s + (hunted ? 92 : 48), -2, true));
  const f = pal(m),
    latif = m.data.hero === 'latif',
    p0: [number, number] = [t.car.position.x, t.car.position.z],
    n = m.person('pal', f.model, f.name, p0, { look: f.look }) as unknown as Person,
    k = m.person('trucker', 'man_b', TRUCKER, p0, { look: 3 }) as unknown as Person;
  let i = 0;
  await m.until((dt) => (i += dt) > 12 || (!!n.rig && !!k.rig));
  void k.getIn(t.car, 1, { now: true });
  if (latif) {
    t.mate = new Mate(m, t.bed, n);
    g.vehicles.enter(t.car);
    g.player.camera.yaw = t.car.yaw;
    g.player.camera.pitch = -0.12;
  } else {
    void n.getIn(t.car, 0, { now: true });
    t.bed.carry();
  }
  const all = [
      [NURSE, 'woman_b', 5],
      [POSTMAN, 'man_b', 4],
      [SHEPHERD, 'elder_man', 5],
    ] as const,
    ps = all.map(([n, model, look], i) => m.person('free' + i, model, n, [v.position.x, v.position.z], { look }) as unknown as Person);
  let w = 0;
  await m.until((dt) => (w += dt) > 10 || ps.every((n) => n.rig));
  ps.forEach((n, i) => void n.getIn(v, 3 + i, { now: true }));
  t.van = new Van(m, v as ConstructorParameters<typeof Van>[1], R, HOME - 300);
}
/** The posts on the way home stand open: they let their own van through. */
function openPosts(m: Run) {
  const t = T(m),
    R = t.road;
  let at = R.s(t.car.position),
    told = false;
  const due = [12430, 7790];
  m.each(() => {
    at = R.s(t.car.position, at);
    const s = due[0];
    if (s && at - s < 520 && at > s && m.g.world.known(R.at(s).x, R.at(s).z)) {
      due.shift();
      t.gate?.remove();
      t.gate = new Gate(m, R, s, { open: true, men: [2, 3] });
    }
    if (!told && t.gate && at - t.gate.s < 130 && at > t.gate.s) {
      told = true;
      m.remark(CHASE.pole);
    }
  });
}

const M: TaleMission = {
  id: 's04_road',
  ...MISSION,
  at: FROM,
  hour: 17.45,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'autumn', weather: 'clear' },
  tale: 'sangar',
  city: 'bamyan',
  order: 4,
  needs: ['s03_bread'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: [
    [['T'], 'List: who lives where', ['D-pad left']],
    [['Q'], 'Throw nails from the car', ['LB']],
  ],
  warm: () => [...samples(), ...dusty()],
  steps: [
    {
      id: 'start',
      back: async (m) => {
        m.data.keep = undefined;
        keep(m);
        await yard(m);
      },
      enter: async (m) => {
        const g = m.g,
          t = T(m),
          R = t.road,
          P = g.player,
          n = m.people.get('pal')!,
          van = m.cars.get('van')!,
          small = m.cars.get('small')!,
          truck = t.truck!,
          driver = m.people.get('trucker')!;
        n.faceTo(P.position);
        P.teleport(P.position.x, P.position.z, Math.atan2(n.position.x - P.position.x, n.position.z - P.position.z), P.position.y);
        const jan = m.data.hero === 'latif' ? () => n.position : () => P.position,
          lat = m.data.hero === 'latif' ? () => P.position : () => n.position,
          c = two(m, jan, lat);
        const yaw = R.at(20).yaw;
        await m.scene([
          { ...beat(START.now), cam: c.a },
          { ...beat(START.look), cam: c.b },
          { ...beat(START.posts), cam: c.both },
          { ...beat(START.two), cam: () => m.shot(van.position, yaw, { az: -0.75, d: 7.5, h: 1.9, look: 1.1, fov: 44, push: 0.6 }) },
          { ...beat(START.truck), cam: () => m.shot(small.position, yaw, { az: Math.PI - 0.45, d: 9, h: 2.2, look: 1.3, fov: 46, push: 0.6 }) },
        ]);
        P.camera.yaw = Math.atan2(van.position.x - P.position.x, van.position.z - P.position.z) - 0.25;
        P.camera.pitch = -0.1;
        m.goal(...GOAL.choose, { nudge: NUDGE.choose, left: () => 1, way: false });
        m.mark('van', () => van.position, 'objective', MARK.van);
        m.mark('small', () => small.position, 'objective', MARK.car);
        driver.faceTo(P.position);
        n.follow(P.position, 1.8);
        await m.until(() => P.vehicle === van || P.vehicle === small);
        g.ui.unmark('van');
        g.ui.unmark('small');
        const K = keep(m),
          way = (K.way = P.vehicle === van ? 'van' : 'dust'),
          car = (t.car = P.vehicle!);
        m.did();
        g.player.setControl(false);
        m.after(() => g.player.setControl(true), true);
        void (n as unknown as Person).getIn(car, 1);
        let w = 0;
        if (way === 'van') {
          m.goal(...GOAL.wait, { way: false, left: () => 0 });
          m.chat([BOARD.all, BOARD.in]);
          const ids = Object.keys(RIDERS) as Id[],
            ps = ids.map((id) => m.people.get(id) as unknown as Person);
          ps.forEach((p, i) => {
            p.faceTo(null);
            void m.wait(i * 1.3).then(
              () => p.getIn(car, RIDERS[ids[i]].seat),
              () => {},
            );
          });
          await m.until((dt) => (w += dt) > 22 || (ps.every((p) => p.seated) && !!n.seated));
          m.did();
          g.audio.play('van_close', { pos: car.position });
        } else {
          m.chat([BOARD.trucker, BOARD.close]);
          await m.until((dt) => (w += dt) > 22 || (!g.ui.talking && !!n.seated));
        }
        /* the truck starts its engine, and the way begins */ g.audio.play('starter', { pos: way === 'van' ? car.position : truck.position });
        await m.wait(0.6);
        /* no black screen here: the first part begins where he sits */ t.leg = 0;
        t.gate = new Gate(m, R, LEGS[0].gate);
        void (driver as unknown as Person).getIn(truck, 0, { now: true });
        if (way === 'van') {
          t.fares = (Object.keys(RIDERS) as Id[]).map((id) => ({
            id,
            who: WHO[id],
            home: PLACE[RIDERS[id].home],
            n: m.people.get(id) as unknown as Person,
            said: false,
          }));
          m.data.lorry.speed = 19;
          m.each(() => {
            if (t.truck && (truck.position.distanceTo(car.position) > 330 || R.s(truck.position) > 2600)) {
              t.truck = null;
              driver.remove();
              m.people.delete('trucker');
              truck.remove();
              m.cars.delete('potatoes');
            }
          }, true);
        } else dark(m, car);
      },
    },
    { id: 'first', back: (m) => begin(m, 0), enter: leg(0) },
    { id: 'second', back: (m) => begin(m, 1), enter: leg(1) },
    { id: 'third', back: (m) => begin(m, 2), enter: leg(2) },
    {
      id: 'gate',
      back: below,
      enter: async (m) => {
        if (trip(m).leg !== 3) await cut(m, () => below(m));
        const g = m.g,
          t = T(m),
          R = t.road,
          P = g.player,
          car = t.car,
          look = P3(R.at(VIEW + 8, 7.6));
        let made = false;
        wreck(m);
        const make = () => {
          const s = R.at(RED);
          if (!made && g.world.known(s.x, s.z)) {
            made = true;
            strong(m);
          }
        };
        m.each(make);
        m.nearTo(P3(R.at(VIEW, 2.2)), ['Above the gate']);
        await m.reach(...GOAL.gate, P3(R.at(VIEW, 2.2)), { r: 11, stop: true, car, label: MARK.gate, nudge: NUDGE.drive });
        m.chat([GATE.stop]);
        m.nearness.end();
        await m.leave();
        const n = m.people.get('pal') as unknown as Person;
        void n.getOut().then(() => n.follow(P.position, 1.6));
        await m.use(...GOAL.look, look, KEY.look, 2.6, undefined, { name: MARK.look, nudge: NUDGE.look, way: false });
        if (!made) {
          made = true;
          strong(m);
        }
        const G = R.at(RED - 14),
          yaw = Math.atan2(G.x - look.x, G.z - look.z),
          a = m.data.hero === 'latif';
        P.teleport(look.x, look.z, yaw, look.y);
        n.follow(null);
        const q = side({ position: look, yaw } as Vehicle, 1.3, -0.3);
        n.position.set(q.x, g.world.floorAt(q.x, q.z), q.z);
        n.yaw = yaw - 0.5;
        n.faceTo(P.position);
        await m.wait(0.1);
        const jan = () => (a ? n.position : P.position),
          lat = () => (a ? P.position : n.position),
          c = two(m, jan, lat),
          far = (fov: number, up: number) => ({
            from: [look.x, look.y + up, look.z] as [number, number, number],
            look: [G.x, G.y + 1.2, G.z] as [number, number, number],
            fov,
            dur: 7,
            ease: 'linear' as const,
          });
        await m.scene([
          { ...beat(GATE.shut), cam: far(6.2, 2.4) },
          { ...beat(GATE.van), cam: c.a },
          { ...beat(GATE.no), cam: c.b },
          { ...beat(GATE.brother), cam: c.a },
          {
            ...beat(GATE.seen),
            cam: far(4.4, 2.6),
            do: () => {
              g.audio.play('siren', { pos: P.position, vol: 0.25 });
            },
          },
          {
            ...beat(GATE.back),
            cam: () => m.shot(m.people.get('trucker')!.position, m.people.get('trucker')!.yaw, { az: 0.35, d: 2.6, h: 1.65, look: 1.5, fov: 40, push: 0.2 }),
          },
          { ...beat(GATE.run), cam: c.both },
        ]);
      },
    },
    {
      id: 'home',
      back: (m) => homeward(m, 14640, true),
      enter: async (m) => {
        if (trip(m).leg !== 4) await cut(m, () => homeward(m, 14640, true));
        const g = m.g,
          t = T(m);
        g.audio.music('chase');
        wreck(m);
        openPosts(m);
        await m.until(() => !g.ui.titled);
        if (t.mate) await fight(m, t.car, t.road, t.van!, HOME, t.guns, t.mate);
        else await shootout(m, t.bed!, t.road, t.van!, t.guns, HOME);
        keep(m).s = Math.max(9300, Math.min(14500, t.road.s(t.car.position)));
      },
    },
    {
      id: 'van',
      back: (m) => homeward(m, keep(m).s, false),
      enter: async (m) => {
        const g = m.g,
          t = T(m),
          v = t.van!.v,
          car = t.car,
          P = g.player;
        if (t.leg !== 5) {
          t.leg = 5;
          for (const i of [0, 1]) {
            const h = m.cars.get('pick' + i);
            let done = false;
            if (h)
              m.each(() => {
                if (!done && h.position.distanceTo(car.position) > 60) {
                  done = true;
                  aside(h, t.road);
                }
              });
          }
        }
        g.audio.music('chase');
        wreck(m);
        openPosts(m);
        if (t.mate) await block(m, car, t.road, t.van!, HOME - 250);
        else await overVan(m, t.bed!, t.road, t.van!, HOME - 300);
        g.audio.music('tense');
        const d = side(v, -1.7, 0.4),
          run = m.person('driver', 'looter_b', THEM.one, { x: d.x, z: d.z, y: g.world.floorAt(d.x, d.z), yaw: v.yaw }, { look: 51 });
        parked(g, v);
        m.chat([CHASE.runs]);
        run.flee(side(v, 3));
        if (t.mate) {
          t.mate.down();
          const q = side(car, 2.4, -3),
            n = t.mate.n;
          n.position.set(q.x, g.world.floorAt(q.x, q.z), q.z);
          n.follow(P.position, 1.8);
        } else {
          const q = side(car, -0.6, -5.2);
          await m.guard(g.ui.fade(1, 0.3));
          t.bed!.down();
          P.teleport(q.x, q.z, car.yaw + Math.PI, g.world.floorAt(q.x, q.z));
          P.camera.yaw = car.yaw + Math.PI;
          void g.ui.fade(0, 0.4);
        }
        const door = () => side(v, 1.55, -0.3);
        await m.use(...GOAL.door, door, KEY.open, 2.4, undefined, { name: MARK.door, nudge: NUDGE.door, way: false });
        g.audio.play('van_open', { pos: v.position });
        m.chat([FREE.open]);
        g.player.setControl(false);
        m.after(() => g.player.setControl(true), true);
        const ps = [0, 1, 2].map((i) => m.people.get('free' + i) as unknown as Person),
          pl = m.people.get('pal') as unknown as Person;
        void pl.getOut();
        let w = 0;
        await Promise.race([m.guard(Promise.all(ps.map((p) => p.getOut()))), m.until((dt) => (w += dt) > 14)]);
        await m.guard(g.ui.fade(1, 0.4));
        run.remove();
        const at = (x: number, z: number): Spot => {
            const q = side(v, x, z);
            return { x: q.x, z: q.z, y: g.world.floorAt(q.x, q.z), yaw: 0 };
          },
          me = at(5.6, 0.4),
          to = at(3.4, 0.4);
        ps.forEach((p, i) => {
          p.ride?.out();
          const s = at(3.3, 1.7 - i * 1.25);
          p.position.set(s.x, s.y, s.z);
          p.yaw = Math.atan2(me.x - s.x, me.z - s.z);
          p.faceTo(vec(me));
        });
        P.teleport(me.x, me.z, Math.atan2(to.x - me.x, to.z - me.z), me.y);
        const f = at(5.7, -0.9);
        pl.follow(null);
        pl.position.set(f.x, f.y, f.z);
        pl.yaw = Math.atan2(to.x - f.x, to.z - f.z);
        pl.faceTo(ps[1].position);
        await m.wait(0.3);
        void g.ui.fade(0, 0.5);
        const lead = m.data.hero === 'latif',
          jan = () => (lead ? pl.position : P.position),
          lat = () => (lead ? P.position : pl.position),
          nurse = two(
            m,
            () => P.position,
            () => ps[0].position,
          ),
          post = two(
            m,
            () => P.position,
            () => ps[1].position,
          ),
          old = two(
            m,
            () => P.position,
            () => ps[2].position,
          ),
          us = two(m, jan, lat);
        await m.scene([
          { ...beat(FREE.three), cam: nurse.b },
          { ...beat(FREE.not), cam: post.b, do: () => void ps[1].play('talk_a') },
          { ...beat(FREE.path), cam: old.b, do: () => void ps[2].play('talk_b') },
          {
            ...beat(FREE.boys),
            cam: us.b,
            do: () => {
              pl.faceTo(P.position);
              P.teleport(P.position.x, P.position.z, Math.atan2(pl.position.x - P.position.x, pl.position.z - P.position.z), P.position.y);
            },
          },
          { ...beat(FREE.chose), cam: us.a },
          { ...beat(FREE.three2), cam: us.both },
        ]);
        const K = keep(m);
        m.facts = [
          [COUNT.time, took(K.t)],
          [FACTS.way, K.way === 'van' ? FACTS.van : FACTS.truck],
          ...(K.way === 'van' ? [[FACTS.wrong, num(K.wrong)] as Fact] : []),
          [FACTS.free, num(3)],
        ];
      },
    },
  ],
};
export default M;
