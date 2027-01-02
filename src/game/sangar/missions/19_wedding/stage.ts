import * as THREE from 'three';
import { as } from '../../../../actors/cast';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { foe } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { MADE } from '../../../../combat/stuff';
import type { Soldier } from '../../../../combat/types';
import type { Game, Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import type { Run } from '../../../run';
import { joinTeam, type Mate, type Team } from '../../../team/mate';
import { giveSigns } from '../../../team/signs';
import { Convoy, HEALTH } from '../../pieces/convoy';
import { barrier } from '../../props';
import { Rifle } from '../../rifle';
import { LEADS, THEM } from '../../words';
import { ALONG, BACK, BAR, BAY, BOARD, CARS, CRATES, EAST, GATE, GUARDS, HUT, LINE, NORTH, OUT, ROAD, ROUND, RUG, SKY, START, TAKE, YARD, lee, type P2 } from './place';
import { crates, Fireworks, hut, tea, yardFront } from './things';
import { FARHAD, LABEL, SHOUT, TALK, type Way } from './words';
/** The night at the hall: what stands there, who watches, what they know, and the five cars. Built once for a try, wherever play begins. */
export interface Keep {
  way: Way | null;
  t: number;
  /** rings of keys she lifted from the board */ keys: number;
  /** cars that were ready when she left the yard */ cars: number;
  /** they knew before she was out of the gate */ loud: boolean;
  /** her own shots */ shots: number;
  /** cars that stand in the dealer's yard */ saved?: number;
}
/** watch: the two who face the hut look at the board. pour: tea is poured, all look at their glasses. sky: they stand before the hall and watch the fireworks. gone: they ran. */
export type Gaze = 'watch' | 'pour' | 'sky' | 'gone';
export interface Bar {
  o: THREE.Object3D;
  /** 0 down .. 1 up */ up: number;
  want: number;
  broken: boolean;
  /** solid across the gate, or not */ block(on: boolean): void;
}
export interface World {
  way: Way;
  team: Team;
  rifle: Rifle | null;
  cars: Vehicle[];
  /** a key in her pocket for this car, and how far Sohrab is with its lock, 0..1 */ keyed: boolean[];
  opened: number[];
  /** whose friend sits at its wheel */ manned: boolean[];
  rings: THREE.Object3D[];
  drivers: Person[];
  gaze: Gaze;
  gazeT: number;
  guards: Soldier[];
  walker: Soldier | null;
  /** the stops of his round; may change while he walks */ stops: { x: number; z: number; wait: number }[];
  bar: Bar | null;
  fire: Fireworks | null;
  /** seconds until the fireworks, then seconds of them; -1: over */ showIn: number;
  show: number;
  /** seconds since the last bang */ bang: number;
  loud: boolean;
  /** 0..1: how sure the drivers are that she has no business there */ heat: number;
  /** what gave them away, for tests */ why?: string;
  convoy: Convoy | null;
  hunters: Convoy | null;
  /** pickups that gave up or were wrecked */ rid: number;
  /** her car is through the gate */ out: boolean;
  /** seconds since the fireworks ended */ after: number;
}
export const keep = (m: Run) =>
    (m.data.keep ??= {
      way: null,
      t: 0,
      keys: 0,
      cars: 0,
      loud: false,
      shots: 0,
    }) as Keep,
  W = (m: Run) => m.data.world as World,
  hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean },
  alive = (l: Soldier[]) => l.filter((s) => s.alive).length,
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  at = (g: Game, [x, z]: P2, up = 0) => V(x, g.world.floorAt(x, z) + up, z);
export const ready = (w: World, i: number) => w.keyed[i] || w.opened[i] >= 1,
  readies = (w: World) => w.cars.filter((_, i) => ready(w, i)).length;
/** Seconds of fireworks, and when in them rockets go up: the silences between are for the ear. */
export const SHOW = 64,
  SPANS: [number, number][] = [
    [0, 8],
    [13.5, 21],
    [27, 37],
    [43, 49],
    [54, 62.5],
  ],
  /** seconds after a bang that still cover an engine */ COVER = 1.7;
export const covered = (w: World) => w.bang < COVER;
function put(m: Run, o: THREE.Object3D, p: P2, yaw = 0, up = 0) {
  const g = m.g;
  o.position.set(p[0], g.world.floorAt(...p) + up, p[1]);
  o.rotation.y = yaw;
  o.traverse((q) => void (q.castShadow = q.receiveShadow = true));
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
function solid(m: Run, p: P2, y: number, a: number, b: number, c: number, yaw: number, stuff: 'earth' | 'wood' | 'metal') {
  const P = m.g.physics,
    k = P.staticBox(p[0], y, p[1], a, b, c, yaw);
  MADE.set(k.handle, stuff);
  let gone = false;
  const free = () => {
    if (gone) return;
    gone = true;
    MADE.delete(k.handle);
    P.world.removeCollider(k, false);
  };
  m.after(free);
  return free;
}
const FRIENDS = [
  {
    id: 'arman',
    name: LEADS.jan[0],
    model: 'hero' as const,
    look: 0,
    gun: 'ak' as const,
  },
  { id: 'omid', name: LEADS.ali[0], ...as('ali'), gun: 'svd' as const },
  { id: 'farhad', name: FARHAD, ...as('enayat'), gun: 'ak' as const },
  { id: 'sohrab', name: LEADS.latif[0], ...as('latif'), gun: 'ak' as const },
];
/** Her four friends: Arman takes the second car, Omid the third, Farhad the fourth, and Sohrab, who opens the locks, the last. */
function friends(m: Run, way: Way, p: { x: number; z: number; yaw: number }) {
  const team = joinTeam(
    m,
    FRIENDS.map((f, i) => ({
      id: f.id,
      name: [f.name] as [string],
      model: f.model,
      look: f.look,
      at: {
        x: p.x - Math.sin(p.yaw) * 2.2 + Math.cos(p.yaw) * (i - 1.5) * 1.5,
        z: p.z - Math.cos(p.yaw) * 2.2 - Math.sin(p.yaw) * (i - 1.5) * 1.5,
        yaw: p.yaw,
      },
      health: 130,
      gun: way === 'staff' ? undefined : way === 'guest' ? ('makarov' as const) : f.gun,
      skill: 0.45,
    })),
    { bleed: 90 },
  );
  giveSigns(m, team);
  team.fire = 'hold';
  return team;
}
/** The hall's yard as it is tonight. `p`: where she stands. Without a way only what everybody sees is there; her friends, their guns and the crates come with the way (`equip`). */
export function stage(m: Run, p: { x: number; z: number; yaw: number }, way: Way | null = keep(m).way, inside = false): World {
  const g = m.g,
    k = keep(m),
    C = combat(g);
  if (m.data.world) {
    const w = W(m);
    if (way && !w.team) equip(m, way, p, inside);
    return w;
  }
  m.put({ x: p.x, z: p.z, yaw: p.yaw, y: g.world.floorAt(p.x, p.z) });
  /* the bar, the hut with the keys, the rug */ const b = put(m, barrier(BAR.l), BAR.at, Math.atan2(ALONG[1], -ALONG[0]));
  let free: (() => void) | null = null;
  const bar: Bar = {
    o: b,
    up: 0,
    want: 0,
    broken: false,
    block(on) {
      if (on === !!free) return;
      if (on) free = solid(m, [BAR.at[0] - ALONG[0] * BAR.l * 0.5, BAR.at[1] - ALONG[1] * BAR.l * 0.5], b.position.y + 1.02, BAR.l * 0.5, 0.06, 0.06, b.rotation.y, 'metal');
      else {
        free!();
        free = null;
      }
    },
  };
  bar.block(true);
  const h = hut();
  put(m, h.o, HUT, EAST + Math.PI / 2);
  solid(m, HUT, h.o.position.y + 1.15, 1.2, 1.15, 1.2, h.o.rotation.y, 'earth');
  put(m, tea(), RUG, NORTH);
  const cars = CARS.map(([x, z, yaw], i) => m.car('chief' + i, 'hilux', { x, z, yaw, y: g.world.floorAt(x, z) }, { look: 'cruiser', health: HEALTH.cruiser, locked: true }));
  for (const c of cars) (c as Car).story = true;
  /* five drivers round the rug: the first two face the hut, the last one pours */ const seat = (a: number): P2 => [
      RUG[0] + (OUT[0] * Math.cos(a) + ALONG[0] * Math.sin(a)) * 1.5,
      RUG[1] + (OUT[1] * Math.cos(a) + ALONG[1] * Math.sin(a)) * 1.5,
    ],
    drivers = [Math.PI - 0.45, Math.PI + 0.45, -0.8, 0.5, Math.PI / 2].map((a, i) => {
      const q = seat(a);
      return m.person(
        'driver' + i,
        (['man_a', 'man_b', 'man_c'] as const)[i % 3],
        SHOUT.hey[0],
        {
          x: q[0],
          z: q[1],
          y: g.world.floorAt(...q),
          yaw: Math.atan2(RUG[0] - q[0], RUG[1] - q[1]),
        },
        { anim: 'sit_ground', look: 20 + i * 3 },
      ) as unknown as Person;
    });
  const stops = ROUND.map(([x, z]) => ({ x, z, wait: 5 })),
    guards = GUARDS.map((q, i) =>
      foe(
        m,
        'guard',
        i,
        { x: q.at[0], z: q.at[1], y: g.world.floorAt(...q.at), yaw: q.yaw },
        {
          id: 'gate' + i,
          name: THEM.one,
          squad: 'gate',
          leader: !i,
          post: { x: GATE[0], z: GATE[1], r: 9 },
        },
      ),
    ),
    walker = foe(
      m,
      'guard',
      4,
      {
        x: ROUND[0][0],
        z: ROUND[0][1],
        y: g.world.floorAt(...ROUND[0]),
        yaw: 0,
      },
      {
        id: 'round',
        name: THEM.one,
        squad: 'round',
        round: stops,
      },
    );
  const w: World = {
    way: way ?? 'staff',
    team: null as unknown as Team,
    rifle: null,
    cars,
    keyed: cars.map(() => false),
    opened: cars.map(() => 0),
    manned: cars.map(() => false),
    rings: h.keys,
    drivers,
    gaze: 'watch',
    gazeT: 0,
    guards,
    walker,
    stops,
    bar,
    fire: null,
    showIn: 1e9,
    show: 0,
    bang: 99,
    loud: false,
    heat: 0,
    convoy: null,
    hunters: null,
    rid: 0,
    out: false,
    after: 0,
  };
  for (let i = 0; i < k.keys; i++) {
    w.keyed[i] = true;
    w.rings[i].visible = false;
  }
  m.data.world = w;
  common(m);
  if (way) equip(m, way, p, inside);
  else C.calm(4);
  return w;
}
/** The third man goes round the yard, from the hall's front first. */
export const patrol = (w: World) => void w.stops.splice(0, 9, ...[2, 3, 0, 1].map((i) => ({ x: ROUND[i][0], z: ROUND[i][1], wait: 5 })));
/** What every beginning has: the clock, her shots counted, the night's rules, the dealer's yard. */
function common(m: Run) {
  const k = keep(m),
    C = combat(m.g);
  /* they see as far as the guards of every other night, and a bang over the roof covers steps and doors */ minds(m.g).set(
    { sight: 17, hunt: 17, grenades: false, quiet: () => (covered(W(m)) ? 0.35 : 1) },
    m.tries,
  );
  m.each((dt) => {
    k.t += dt;
    night(m, dt);
  }, true);
  m.after(
    C.onNoise((_, __, by) => {
      if (by === C.me) k.shots++;
      if (by && by.side !== 'them' && by.side !== 'none' && !W(m).out) alarm(m, 'shot');
    }),
  );
  yard(m);
}
/** Her friends behind her at `p`, and what this way lets them carry. `inside`: play goes on in the yard, so what the way left there stands there. */
export function equip(m: Run, way: Way, p: { x: number; z: number; yaw: number }, inside = false) {
  const g = m.g,
    w = W(m),
    C = combat(g);
  w.way = way;
  w.team = friends(m, way, p);
  if (way === 'staff') C.guns.clear();
  else if (way === 'wall') {
    const rifle = (w.rifle = new Rifle(g, () => {}, 'ak'));
    rifle.take({ spare: 90 });
    void C.guns.give('makarov', { spare: 16, draw: false });
    m.after(() => rifle.drop());
    const c = put(m, crates(), CRATES, 0);
    solid(m, [CRATES[0], CRATES[1] - 0.45], c.position.y + 0.5, 1.7, 0.5, 0.45, 0, 'wood');
    solid(m, [CRATES[0] + 0.05, CRATES[1] + 0.42], c.position.y + 0.25, 1.56, 0.25, 0.4, 0, 'wood');
    if (w.walker) {
      quiet(m, w.walker);
      /* while she climbs he stands before the hall, and goes on his round once she is in the yard (`patrol`) */ const [x, z] = ROUND[2];
      w.walker.person.stands(at(g, ROUND[2]), 0);
      w.stops.splice(0, 9, { x, z, wait: 6 }, { x: x + 5, z: z + 1, wait: 6 });
      if (inside) patrol(w);
    }
  }
  if (way === 'guest' && inside) m.car('own', 'corolla', { x: BAY.x, z: BAY.z, yaw: BAY.yaw, y: g.world.floorAt(BAY.x, BAY.z) }, { color: 0xd8d4c8 });
}
/** Play goes on out on the road: the cars that got away stand in a line before the hall, she in the first, her friends at the other wheels. */
export function stageRoad(m: Run): World {
  if (m.data.world) return W(m);
  const g = m.g,
    k = keep(m),
    n = k.cars || 5,
    cars = Array.from({ length: n }, (_, i) => {
      const [x, z, yaw] = LINE[i];
      return m.car('chief' + i, 'hilux', { x, z, yaw, y: g.world.floorAt(x, z) }, { look: 'cruiser', health: HEALTH.cruiser, locked: false });
    });
  for (const c of cars) (c as Car).story = true;
  const w: World = {
    way: k.way ?? 'staff',
    team: null as unknown as Team,
    rifle: null,
    cars,
    keyed: cars.map(() => true),
    opened: cars.map(() => 1),
    manned: cars.map(() => true),
    rings: [],
    drivers: [],
    gaze: 'gone',
    gazeT: 0,
    guards: [],
    walker: null,
    stops: [],
    bar: null,
    fire: null,
    showIn: 1e9,
    show: 0,
    bang: 99,
    loud: k.loud,
    heat: 0,
    convoy: null,
    hunters: null,
    rid: 0,
    out: true,
    after: 0,
  };
  m.data.world = w;
  m.put({
    x: cars[0].position.x + OUT[0] * 2,
    z: cars[0].position.z + OUT[1] * 2,
    yaw: LINE[0][2],
    y: g.world.floorAt(cars[0].position.x, cars[0].position.z),
  });
  g.vehicles.enter(cars[0]);
  common(m);
  return w;
}
/** Whether this one has `p` before his eyes: a cone of 55 degrees, `far` metres, and nothing solid between. */
function sees(g: Game, n: { position: THREE.Vector3; yaw: number }, p: THREE.Vector3, far: number) {
  const x = p.x - n.position.x,
    z = p.z - n.position.z,
    l = Math.hypot(x, z);
  if (l > far) return false;
  const a = Math.atan2(x, z) - n.yaw;
  if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.96) return false;
  const e = V(n.position.x, n.position.y + 1.1, n.position.z),
    d = V(p.x, p.y + 1.1, p.z).sub(e),
    L = d.length();
  return L < 0.8 || !g.physics.raycast(e, d.divideScalar(L), L - 0.5);
}
/** The two who face the hut have the board before their eyes. */
export const watched = (m: Run, p: THREE.Vector3 = at(m.g, TAKE)) => {
  const w = W(m);
  if (w.loud || w.gaze !== 'watch') return false;
  return w.drivers.slice(0, 2).some((n) => sees(m.g, n, p, 16));
};
/** Every frame: where the drivers look, what they make of her, the fireworks, the bar, and that nobody of the gate sees friends where a story covers them. */
function night(m: Run, dt: number) {
  const g = m.g,
    w = W(m),
    C = combat(g),
    P = hero(m),
    p = P.position;
  /* the drivers */ if (w.gaze === 'watch' || w.gaze === 'pour') {
    w.gazeT += dt;
    const pour = w.gazeT % 23 > 16.5;
    if (pour !== (w.gaze === 'pour')) {
      w.gaze = pour ? 'pour' : 'watch';
      if (pour) g.audio.play('cloth', { pos: at(g, RUG, 0.3), vol: 0.7 });
    }
    const to = w.gaze === 'pour' ? w.drivers[4].position : at(g, BOARD);
    for (const n of w.drivers.slice(0, 2)) {
      const a = Math.atan2(to.x - n.position.x, to.z - n.position.z),
        d = Math.atan2(Math.sin(a - n.yaw), Math.cos(a - n.yaw));
      n.yaw += d * Math.min(1, dt * 3.5);
    }
  }
  if (!w.loud) {
    /* a story covers them: nobody of the Dark Army takes them for what they are */ if (w.way !== 'wall') C.me.safe = Math.max(C.me.safe, g.time + 0.4);
    for (const q of w.team?.mates ?? []) if (q.soldier) (q.soldier as unknown as { safe: number }).safe = g.time + 0.4;
    /* nor do her friends aim at the men there or hide from them, before she says so */ for (const q of w.team?.mates ?? []) q.works = w.team.fire !== 'free';
    const near = flat(p, at(g, BOARD)) < 5 || w.cars.some((c) => flat(c.position, p) < 3.4),
      inside = (p.x - GATE[0]) * OUT[0] + (p.z - GATE[1]) * OUT[1] < -1 && p.z < -1556.2 - (p.x - 1068.5) * 0.113,
      far = P.crouching ? 7 : 15,
      eyes = w.gaze === 'watch' ? w.drivers.slice(0, 2) : [],
      seen = P.state === 'foot' && eyes.some((n) => sees(g, n, p, far));
    const rate = w.way === 'guest' ? (near && seen ? 1 / 4 : -1 / 8) : w.way === 'wall' ? (inside && seen ? 1 / 1.6 : -1 / 8) : -1;
    const was = w.heat;
    w.heat = Math.max(0, Math.min(1, w.heat + rate * dt));
    if (was < 0.4 && w.heat >= 0.4) m.remark(SHOUT.hey);
    if (w.heat >= 1) alarm(m, 'seen');
    else if (minds(g).angry) alarm(m, 'fight');
  }
  /* the fireworks */ if (w.showIn < 1e8 && w.show >= 0) {
    if (w.showIn > 0) w.showIn -= dt;
    else {
      w.show += dt;
      if (w.fire) w.fire.on = SPANS.some(([a, b]) => w.show >= a && w.show < b);
      if (w.show > SHOW) {
        w.show = -1;
        if (w.fire) w.fire.on = false;
      }
    }
  }
  /* the fireworks are over: the drivers go back to their tea, and find the places empty */ if (w.show < 0 && !w.loud && (w.after += dt) > 9) alarm(m, 'late');
  w.bang += dt;
  w.fire?.update(dt);
  /* the bar */ const b = w.bar;
  if (b && !b.broken && b.up !== b.want) {
    b.up += Math.sign(b.want - b.up) * Math.min(Math.abs(b.want - b.up), dt / 1.6);
    const a = b.up * 1.35;
    for (const q of b.o.children.slice(1, 3)) {
      q.rotation.z = a;
      q.position.set(1.02 * Math.sin(a), 1.02 - 1.02 * Math.cos(a), 0);
    }
    b.block(b.up < 0.5);
  }
  if (b && !b.broken && b.up < 0.5)
    for (const c of w.cars as Car[]) {
      const nx = c.position.x + c.fwd.x * c.model.hl - GATE[0],
        nz = c.position.z + c.fwd.z * c.model.hl - GATE[1],
        o = nx * OUT[0] + nz * OUT[1];
      if (o > -2.2 && o < 0.6 && Math.abs(nx * ALONG[0] + nz * ALONG[1]) < 4.4 && c.speed > 2.6) crash(m);
    }
}
/** The bar breaks before a car that comes fast enough. */
function crash(m: Run) {
  const g = m.g,
    w = W(m),
    b = w.bar!;
  b.broken = true;
  b.block(false);
  g.audio.play('metal_hit', { pos: b.o.position, vol: 1 });
  g.audio.play('crash_heavy', { pos: b.o.position, vol: 0.8 });
  let t = 0;
  const pole = b.o.children.slice(1, 3);
  m.each((dt) => {
    if (t > 0.6) return;
    t += dt;
    const a = Math.min(1, t / 0.45);
    for (const q of pole) {
      q.rotation.y = -a * 1.5;
      q.rotation.z = -a * 0.16;
    }
  }, true);
  m.warn(TALK.rammed);
  alarm(m, 'bar');
}
/** They know it. The gate's men fight, the drivers run into the hall, and her friends may shoot if they have something to shoot with. */
export function alarm(m: Run, why: 'seen' | 'fight' | 'shot' | 'heard' | 'late' | 'bar' | 'keys') {
  const g = m.g,
    w = W(m),
    k = keep(m),
    C = combat(g);
  if (w.loud) return;
  w.loud = true;
  w.why = why;
  if (!w.out) k.loud = true;
  C.me.safe = 0;
  for (const q of w.team?.mates ?? []) {
    q.works = false;
    if (q.soldier) (q.soldier as unknown as { safe: number }).safe = 0;
  }
  if (w.team) w.team.fire = 'free';
  if (why === 'seen') m.remark(SHOUT.thief);
  else if (why === 'late' || why === 'heard') m.remark(SHOUT.cars);
  minds(g).alarm(C.me, 'them');
  g.audio.music('chase');
  /* the drivers run for the hall's door */ if (w.gaze !== 'gone') {
    w.gaze = 'gone';
    w.drivers.forEach((n, i) => {
      void n.walkTo(1074 + i * 1.2, -1578 - i * 2.2, { run: true });
    });
    let t = 0;
    m.each((dt) => {
      if ((t += dt) > 14 && w.drivers.length) for (const n of w.drivers.splice(0)) n.remove();
    }, true);
  }
}
/** The board: one ring a press, only while none of the drivers looks at it. */
export function board(m: Run) {
  const g = m.g,
    w = W(m),
    k = keep(m),
    P = hero(m);
  let busy = false;
  g.interact.add({
    id: 'keys',
    pos: at(g, BOARD, 0.9),
    r: 1.9,
    label: LABEL.key,
    priority: 6,
    enabled: () => !busy && k.keys < 5 && P.state === 'foot' && !watched(m, P.position),
    run: async () => {
      busy = true;
      g.audio.play('cloth', { vol: 0.5 });
      await m.guard(m.wait(0.7));
      busy = false;
      if (watched(m, P.position)) return void alarm(m, 'seen');
      /* her own car first, then from the far end: Sohrab comes from the near one */ const i = [0, 4, 3, 2, 1].find((j) => !ready(w, j)) ?? -1;
      if (i < 0) return;
      w.keyed[i] = true;
      if (w.rings[k.keys]) w.rings[k.keys].visible = false;
      g.audio.play('ui_objective', { vol: 0.5 });
      m.chat([TALK.key[k.keys++]]);
    },
  });
  m.after(() => g.interact.remove('keys'));
}
/** Sohrab opens what has no key yet, one car after the other along the row: twelve seconds a car, and he waits while the man on his round is near. */
export function locks(m: Run) {
  const g = m.g,
    w = W(m),
    s = w.team.mates[3];
  let on = -1,
    sent = 0,
    said = 0;
  m.each((dt) => {
    if (!s.able) return;
    sent += dt;
    if (on < 0 || ready(w, on)) {
      on = w.cars.findIndex((_, i) => !ready(w, i));
      if (on < 0) return;
      sent = 99;
    }
    const q = lee(on, 0.4);
    if (flat(s.pos, { x: q[0], z: q[1] }) > 1.4) {
      /* and again, should he lose his way between the cars */ if (sent > 9) {
        sent = 0;
        s.order('go', { x: q[0], z: q[1] });
      }
      return;
    }
    const near = !w.loud && w.walker?.alive && flat(w.walker.position, s.pos) < 8;
    if (near) {
      if (g.time - said > 40) {
        said = g.time;
        m.chat([TALK.duck]);
      }
      return;
    }
    if ((w.opened[on] += dt / 12) >= 1) {
      g.audio.play('ui_objective', { vol: 0.35 });
      m.chat([TALK.opened]);
    }
  }, true);
}
/** The fireworks begin in `secs`. The drivers get up and watch from before the hall's door, their backs to the cars. */
export function fireworks(m: Run, secs: number) {
  const g = m.g,
    w = W(m);
  w.showIn = Math.min(w.showIn, secs);
  if (w.fire) return;
  const from = { x: 1028, y: g.world.floorAt(1028, -1590) + 14, z: -1590 };
  w.fire = new Fireworks(g, from, (kind, p) => {
    if (kind === 'burst') w.bang = 0;
    g.audio.play(kind === 'burst' ? 'w19_burst' : 'w19_rise', {
      pos: p,
      vol: kind === 'burst' ? 1 : 0.55,
      rate: 0.92 + Math.random() * 0.16,
    });
  });
  m.after(() => w.fire?.end());
}
export function toSky(m: Run) {
  const w = W(m);
  if (w.gaze === 'gone' || w.gaze === 'sky') return;
  w.gaze = 'sky';
  w.drivers.forEach((n, i) => {
    void n.walkTo(SKY[0] + (i - 2) * 1.3, SKY[1] + (i % 2) * 1.2);
  });
  /* there they stand and look up over the roof */ m.each(() => {
    if (w.gaze !== 'sky') return;
    for (const n of w.drivers) if (flat(n.position, { x: SKY[0], z: SKY[1] }) < 4.5) n.yaw = -Math.PI / 2;
  }, true);
}
/** Each friend whose car is ready gets in at its wheel. May be called again and again, for cars that became ready since. `now`: without the walk, also for those on their way. */
export function embark(m: Run, now = false) {
  const w = W(m),
    jobs: Promise<unknown>[] = [];
  w.team.mates.forEach((q, i) => {
    const c = w.cars[i + 1];
    if (now && w.manned[i + 1] && !q.n.seated) q.n.ride?.jump();
    if (w.manned[i + 1] || !ready(w, i + 1) || !q.able) return;
    /* Sohrab stays at the locks as long as he may */ if (i === 3 && !now && !w.cars.every((_, j) => ready(w, j))) return;
    w.manned[i + 1] = true;
    q.order('stay');
    /* from here on he is the driver of his own car: the team's rule that friends ride with her would fetch him out of it */ (q as unknown as { deed: string }).deed = 'gone';
    (c as Car).locked = false;
    jobs.push(
      q.n.getIn(c, 0, { run: true, now }).then((ok) => {
        (c as Car).locked = true;
        /* he is seen at the wheel himself */ (c as Car).manned = !!ok;
        if (ok) return;
        w.manned[i + 1] = false;
        (q as unknown as { deed: string }).deed = 'stay';
      }),
    );
  });
  return Promise.all(jobs);
}
export const seated = (w: World) => w.team.mates.filter((q, i) => w.manned[i + 1] && q.n.seated).length,
  /** friends whose car is ready, Sohrab only once no lock is left to open */ crew = (w: World) =>
    w.team.mates.filter((q, i) => w.manned[i + 1] || (q.able && ready(w, i + 1) && (i < 3 || w.cars.every((_, j) => ready(w, j))))).length;
/** The cars that go, she in the first: one convoy that follows her track. */
export function roll(m: Run) {
  const w = W(m),
    k = keep(m),
    list = w.cars.filter((_, i) => !i || w.manned[i]);
  k.cars = list.length;
  for (const c of list) (c as Car).locked = false;
  /* whose car is still shut rides with her */ w.team?.mates.forEach((q, i) => !w.manned[i + 1] && q.order('come'));
  const c = (w.convoy = new Convoy(m, {
    cars: list.map((car, i) => ({
      id: car.id,
      kind: 'cruiser',
      car,
      mine: !i,
    })),
  }));
  c.touchy = false;
  c.go();
  return c;
}
/** Gun pickups come down the road after her, `n` of them. */
export function pickups(m: Run, n: number) {
  const g = m.g,
    w = W(m);
  if (w.hunters || !w.convoy) return null;
  const me = w.convoy.cars[0].car,
    names = ['h1', 'h2', 'h3'].slice(0, n);
  try {
    /* on the streets she came by, a good hundred metres behind the last car */ const last = w.convoy.cars[w.convoy.cars.length - 1].car.position,
      r = (
        g.vehicles as unknown as {
          ctx: {
            roads: {
              route(a: number, b: number, c: number, d: number, e?: number, f?: number): number[][];
            };
          };
        }
      ).ctx.roads.route(last.x, last.z, ROAD[0][0], ROAD[0][1], last.y, last.y),
      far = r.length > 4 && flat({ x: r[0][0], z: r[0][1] }, last) < 40;
    const way: [number, number][] = far ? [[last.x, last.z], ...ROAD] : [[1131, -1490], ...ROAD];
    const h = (w.hunters = new Convoy(m, {
      cars: names.map((id) => ({
        id,
        kind: 'gun' as const,
        name: LABEL.pickup,
      })),
      way,
      at: 30 * n,
    }));
    h.go();
    h.hunt(
      me as Vehicle,
      w.convoy.cars.slice(1).map((d) => d.car as Vehicle),
    );
    m.chat([TALK.hunt]);
    return h;
  } catch (e) {
    console.error('[wedding] pickups', e);
    return null;
  }
}
/** Pickups that still hunt: not wrecked, and not left far behind. */
export function hunting(m: Run) {
  const w = W(m),
    h = w.hunters;
  if (!h) return 0;
  return h.cars.filter((d) => d.gun && !d.gun.fate && !(d as unknown as { off?: boolean }).off).length;
}
/** What the dealer has made ready at Deh Buri: the front of sheet metal with its open gate. */
function yard(m: Run) {
  const g = m.g,
    o = yardFront(YARD.west, YARD.east, YARD.gate[0], YARD.wide);
  o.position.set(0, g.world.floorAt(...YARD.gate), YARD.gate[1]);
  o.traverse((q) => void (q.castShadow = q.receiveShadow = true));
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  for (const [a, b] of [
    [YARD.west, YARD.gate[0] - YARD.wide],
    [YARD.gate[0] + YARD.wide, YARD.east],
  ])
    solid(m, [(a + b) / 2, YARD.gate[1]], o.position.y + 1.1, (b - a) / 2, 1.1, 0.06, 0, 'metal');
}
/** A man of the gate held from behind: only while he has not made her out. */
export function quiet(m: Run, s: Soldier) {
  const g = m.g,
    P = hero(m),
    n = s.person,
    id = 'hold-' + n.id,
    behind = () => Math.sin(n.yaw) * (P.position.x - n.position.x) + Math.cos(n.yaw) * (P.position.z - n.position.z) < 0.15,
    sure = () => (minds(g).of(s)?.senses.of(combat(g).me).sure ?? 0) >= 1,
    off = () => g.interact.remove(id);
  g.interact.add({
    id,
    pos: () => n.position,
    r: 1.8,
    label: LABEL.hold,
    priority: 7,
    enabled: () => s.alive && !s.resting && !sure() && behind() && P.state === 'foot',
    run: async () => {
      off();
      s.rest(true);
      g.audio.play('cloth', { vol: 0.9 });
      if (!(await m.guard(P.takeDown(n)))) n.struck(999, P.position, false);
    },
  });
  m.after(off, true);
  m.each(() => {
    if (!s.alive) off();
  });
}
export type { Mate };
export { BACK, START };
