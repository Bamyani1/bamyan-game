/** Who is in the park: families who stroll and look, people on benches and at the tables, riders on everything that turns, and those who sell and mind the rides. They are part of the usual number of the street (Ambient.spare keeps their places). Nobody under age drives a bumper car or sits on the drop tower. */
import * as THREE from 'three';
import type { Ambient, Soul } from '../../../../actors/ambient';
import type { Step } from '../../../../actors/folk';
import type { Person } from '../../../../actors/person';
import type { Game, NpcModel } from '../../../../core/types';
import { CAR, FLOOR_Y } from './cars';
import { cabinAt, MOVERS, place } from './draw';
import { AWNINGS, BENCHES, CAROUSEL, CUPS, facing, ground, KIOSKS, own, PLANE, TOWER, WHEEL, world, type P } from './plan';
import { GATE_OUT, VIEWS, Ways } from './places';
import { TABLES } from './plane';
import { CABIN, CHAIRS, FLOOR } from './rides';
import { park } from './state';
import { tablesOf } from './yard';
type Who = NpcModel | 'girl';
const MEN: NpcModel[] = ['man_a', 'man_b', 'man_c'],
  OLD: NpcModel[] = ['elder_man', 'man_a', 'man_b', 'man_c'],
  WOMEN: NpcModel[] = ['woman_a', 'woman_b', 'woman_c'],
  KIDS: Who[] = ['boy', 'girl'],
  R = Math.random,
  pick = <T>(a: readonly T[]) => a[Math.floor(R() * a.length)],
  hash = (a: number) => {
    const s = Math.sin(a * 127.1 + 11.3) * 43758.5453;
    return s - Math.floor(s);
  };
/** Where one sits: hips at p in the park's axes, looking along yaw there; lean: to the side, with the chains of the swing. */
interface Pose {
  p: THREE.Vector3;
  yaw: number;
  lean: number;
}
interface Seat {
  /** roughly where, for the distance */ at: P;
  who: 'adult' | 'kid' | 'any';
  /** how often somebody sits there at the best hour */ share: number;
  pose: (o: Pose) => void;
  way?: 'astride' | 'wheel' | 'stand';
  /** not now */ shut?: () => boolean;
  taken?: (on: boolean) => void;
  title?: string;
  /** seen only from in there */ indoors?: boolean;
}
const m = new THREE.Matrix4(),
  e = new THREE.Euler(0, 0, 0, 'YXZ'),
  q = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  v = new THREE.Vector3(),
  hip = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  one = new THREE.Vector3(),
  T = park.turns;
const fixed = (s: number, y: number, o: number, yaw: number) => (w: Pose) => {
  w.p.set(s, y, o);
  w.yaw = yaw;
};
function seats() {
  const l: Seat[] = [];
  for (let i = 0; i < 20; i++) {
    const out = i < 12,
      a = ((out ? i : i - 12 + 0.5) / (out ? 12 : 8)) * 2 * Math.PI,
      r = out ? 4.35 : 2.75,
      y = FLOOR.carousel + 1.08 + (i % 3) * 0.13;
    l.push({
      at: [CAROUSEL.s, CAROUSEL.o],
      who: out ? 'kid' : 'any',
      share: 0.5,
      way: 'astride',
      pose: (w) => {
        const g = a + T.carousel;
        w.p.set(CAROUSEL.s + Math.sin(g) * r, y, CAROUSEL.o + Math.cos(g) * r);
        w.yaw = g + Math.PI / 2;
      },
    });
  }
  for (let i = 0; i < 12; i++)
    l.push({
      at: [CUPS.s, CUPS.o],
      who: i % 2 ? 'kid' : 'adult',
      share: 0.6,
      pose: (w) => {
        place('cups', i >> 1, T, 0, m);
        const f = Math.PI + (i % 2 ? 0.75 : -0.75);
        w.p.set(Math.sin(f) * 0.7, 0.6, Math.cos(f) * 0.7).applyMatrix4(m);
        w.yaw = Math.atan2(m.elements[8], m.elements[10]) + f + Math.PI;
      },
    });
  const chairs = MOVERS.find((d) => d.id === 'chairs')!;
  for (let i = 0; i < chairs.n; i++)
    l.push({
      at: [chairs.at[0], chairs.at[2]],
      who: 'adult',
      share: 0.42,
      pose: (w) => {
        place('chairs', i, T, park.speed, m);
        w.p.set(0, 0.07 - CHAIRS.chain, -0.02).applyMatrix4(m);
        m.decompose(v, q, one);
        e.setFromQuaternion(q);
        w.yaw = e.y;
        w.lean = e.z;
      },
    });
  for (let i = 0; i < 16; i++) {
    const g = ((i >> 2) * Math.PI) / 2,
      x = ((i % 4) - 1.5) * 0.56,
      z = TOWER.half + 0.25 + 0.36;
    l.push({
      at: [TOWER.s, TOWER.o],
      who: 'adult',
      share: 0.45,
      pose: (w) => {
        place('gondola', 0, T, 0, m);
        w.p.set(x * Math.cos(g) + z * Math.sin(g), 0.06, -x * Math.sin(g) + z * Math.cos(g)).applyMatrix4(m);
        w.yaw = g;
      },
    });
  }
  for (let i = 0; i < WHEEL.cabins * 2; i++)
    l.push({
      at: [WHEEL.s, WHEEL.o],
      who: i % 4 === 1 ? 'kid' : 'adult',
      share: 0.5,
      shut: () => park.mine === i >> 1,
      pose: (w) => {
        cabinAt(i >> 1, T.wheel, w.p);
        const f = i & 1 ? 1 : -1;
        w.p.y += CABIN.seat + 0.06;
        w.p.z += f * 0.56;
        w.p.x += f * 0.28;
        w.yaw = f > 0 ? Math.PI : 0;
      },
    });
  for (let i = 1; i < CAR.n; i++)
    l.push({
      at: [291, 42],
      who: 'adult',
      share: 1,
      way: 'wheel',
      taken: (on) => void (park.cars.list[i].on = on),
      pose: (w) => {
        const c = park.cars.list[i];
        w.p.set(c.s - Math.sin(c.a) * 0.46, FLOOR_Y + CAR.seat, c.o - Math.cos(c.a) * 0.46);
        w.yaw = c.a;
      },
    });
  for (const [s, o, a] of BENCHES) for (const x of [-0.42, 0.42]) l.push({ at: [s, o], who: 'any', share: 0.45, pose: fixed(s + Math.cos(a) * x, ground(s, o) + 0.46, o - Math.sin(a) * x, a) });
  for (const a of AWNINGS) for (const [s, o] of tablesOf(a as unknown as number[])) for (const [x, z] of [[0.72, 0], [-0.72, 0], [0, 0.72], [0, -0.72]]) l.push({ at: [s, o], who: 'any', share: 0.42, pose: fixed(s + x, ground(s, o) + 0.45, o + z, Math.atan2(-x, -z)) });
  for (const f of [1, -1])
    for (let i = 0; i < TABLES.n; i++)
      for (const d of [-1, 1]) {
        const t = TABLES.from + i * TABLES.every + d * 0.63;
        l.push({ at: [PLANE.s + t, PLANE.o], who: 'any', share: 0.45, indoors: true, pose: fixed(PLANE.s + t + f * Math.sin(PLANE.turn), PLANE.y + PLANE.floor + 0.48, PLANE.o - t * Math.sin(PLANE.turn) + f, d > 0 ? -Math.PI / 2 : Math.PI / 2) });
      }
  /* who sells and who minds the rides; they stand */
  const stand = (s: number, o: number, yaw: number, title: string, y = ground(s, o), indoors = false) => l.push({ at: [s, o], who: 'adult', share: 1, way: 'stand', title, indoors, pose: fixed(s, y, o, yaw) });
  for (const [s, o, w, yaw] of KIOSKS) stand(s + Math.sin(yaw) * (w - 0.62), o + Math.cos(yaw) * (w - 0.62), yaw, 'kiosk seller', ground(s, o) + 0.1);
  stand(CAROUSEL.s + 5.9, CAROUSEL.o - 2.2, 1.2, 'who minds the carousel');
  stand(CUPS.s + 3.2, CUPS.o + 5.3, 0.4, 'who minds the teacups');
  stand(TOWER.s - 0.4, TOWER.o - 3.6, Math.PI, 'who minds the tower');
  stand(PLANE.s + 29.6, PLANE.o + 0.1, -Math.PI / 2, 'the waiter', PLANE.y + PLANE.floor, true);
  return l;
}
export class People {
  private seats: (Seat & { s?: Soul; n: number })[] = [];
  private ways: Ways | null = null;
  private walkers = new Set<Soul>();
  private t = 0;
  constructor(private g: Game) {}
  private get amb() {
    return (this.g.npcs as unknown as { ambient?: Ambient }).ambient;
  }
  init() {
    this.seats = seats().map((s, n) => ({ ...s, n }));
    this.ways = new Ways();
  }
  /** Puts somebody on his seat: called by him in each picture, before he is posed. */
  private sit(p: Person, c: Seat) {
    const w: Pose = { p: new THREE.Vector3(), yaw: 0, lean: 0 };
    return (at: THREE.Vector3) => {
      w.lean = 0;
      c.pose(w);
      const yaw = facing(w.yaw);
      if (c.way !== 'stand') {
        /* his hips come to the seat, so his feet are where the legs of the clip leave them */ if (p.rig) p.rig.hips(hip);
        if (!p.rig || hip.y < 0.12) hip.set(0, p.child ? 0.36 : 0.5, 0);
        hip.y -= 0.09;
        q.setFromAxisAngle(UP, w.yaw).multiply(q2.setFromEuler(e.set(0, 0, w.lean)));
        w.p.sub(hip.applyQuaternion(q));
      }
      p.root.rotation.z = w.lean;
      const [x, z] = world(w.p.x, w.p.z);
      at.set(x, w.p.y, z);
      return yaw;
    };
  }
  private seat(c: Seat & { s?: Soul }, A: Ambient) {
    const w: Pose = { p: new THREE.Vector3(), yaw: 0, lean: 0 };
    c.pose(w);
    const [x, z] = world(w.p.x, w.p.z),
      who = c.who === 'kid' || (c.who === 'any' && R() < 0.25) ? pick(KIDS) : A.model(c.title ? MEN : R() < 0.42 ? WOMEN : OLD),
      s = A.add('task', who, x, z, facing(w.yaw), c.title ? { title: c.title } : {});
    A.folk.plan(s, [() => false]);
    s.p.position.y = w.p.y;
    s.p.aboard = this.sit(s.p, c);
    if (c.way === 'stand') s.p.stays = true;
    else void s.p.play('sit_chair', { loop: true });
    if (c.way === 'astride')
      s.p.act = (r) => {
        r.hips(hip);
        const k = s.p.child ? 0.72 : 1;
        for (let i = 0; i < 2; i++) {
          r.footT[i].set((i ? -1 : 1) * 0.27, Math.max(0.04, hip.y - 0.62 * k), hip.z + 0.12);
          r.footW[i] = 1;
          r.palms[i].p.set((i ? -1 : 1) * 0.05, hip.y + 0.36 * k, hip.z + 0.36 * k);
          r.palms[i].w = 1;
          r.palms[i].grip = 0.8;
        }
      };
    else if (c.way === 'wheel')
      s.p.act = (r) => {
        r.hips(hip);
        for (let i = 0; i < 2; i++) {
          r.palms[i].p.set((i ? -1 : 1) * 0.14, hip.y + 0.27, hip.z + 0.46);
          r.palms[i].w = 1;
          r.palms[i].grip = 0.8;
        }
      };
    c.s = s;
    c.taken?.(true);
  }
  private leave(c: Seat & { s?: Soul }, A?: Ambient) {
    if (c.s && A?.souls.includes(c.s)) A.drop(c.s);
    c.s = undefined;
    c.taken?.(false);
  }
  update(dt: number, d: number) {
    const A = this.amb;
    if (!A || (this.t -= dt) > 0) return;
    this.t = A.arriving ? 0.1 : 0.35;
    for (const s of this.walkers) if (!A.souls.includes(s)) this.walkers.delete(s);
    for (const c of this.seats) if (c.s && !A.souls.includes(c.s)) this.leave(c);
    A.spare = 0;
    const free = A.day.on || typeof this.g.missions?.active !== 'string';
    if (!this.ways || d > 75 || !free || !park.open) {
      if (d > 110 || !free) for (const c of this.seats) if (c.s) this.leave(c, A);
      if (!park.open) this.close(A);
      return;
    }
    const pl = this.g.player.position,
      [ps, po] = own(pl.x, pl.z),
      up = pl.y > PLANE.y,
      /* of all who are about here: fewer while he only passes by */ total = Math.round(Math.min(88, A.want) * Math.max(0, 1 - d / 75)),
      busy = Math.min(1, total / 55),
      far = (c: Seat) => Math.hypot(c.at[0] - ps, c.at[1] - po),
      day = Math.floor(this.g.sky.day ?? 0),
      want = this.seats
        .filter((c) => (c.indoors ? up : !up || far(c) > 12 || c.at[0] > 240) && !c.shut?.() && far(c) < (c.s ? 70 : 62) && hash(c.n + day * 0.37) < c.share * (c.title ? 1 : 0.35 + 0.65 * busy))
        .sort((a, b) => far(a) + (a.title ? -8 : 0) - far(b) - (b.title ? -8 : 0))
        .slice(0, Math.round(total * 0.66)),
      keep = new Set(want);
    for (const c of this.seats) {
      if (!c.s || keep.has(c)) continue;
      const p = c.s.p.position;
      if (c.shut?.() || far(c) > 72 || (c.indoors && !up) || A.unseen(p.x, p.y, p.z)) this.leave(c, A);
    }
    const miss = want.filter((c) => !c.s),
      stroll = Math.max(0, Math.round(total * 0.34) - this.walkers.size);
    A.spare = miss.length + stroll;
    let n = A.arriving ? 12 : 3;
    for (const c of miss) {
      if (!n) break;
      c.pose(this.probe);
      const [x, z] = world(this.probe.p.x, this.probe.p.z);
      if (A.arriving || c.indoors || far(c) > 52 || A.unseen(x, this.probe.p.y, z)) this.seat(c, A), n--;
    }
    for (let i = 0, k = A.arriving ? 4 : 1; i < 8 && k > 0 && stroll > 0; i++) if (this.come(A, ps, po)) k--;
  }
  private probe: Pose = { p: new THREE.Vector3(), yaw: 0, lean: 0 };
  /** One to four people who belong together. */
  private come(A: Ambient, ps: number, po: number) {
    const W = this.ways!,
      gate = Math.floor(R() * W.gates.length),
      k = R() < 0.3 ? W.gates[gate] : Math.floor(R() * W.nodes.length),
      [s, o] = W.nodes[k],
      d = Math.hypot(s - ps, o - po),
      [x, z] = world(s, o),
      y = ground(s, o);
    if (d < 6 || d > 64 || !(A.arriving || d > 58 || A.unseen(x, y, z)) || A.souls.some((b) => Math.hypot(b.p.position.x - x, b.p.position.z - z) < 1.2)) return false;
    const family = R() < 0.6,
      men = R() < 0.6,
      first = A.add('walk', A.model(men ? (R() < 0.15 ? ['elder_man'] : MEN) : WOMEN), x, z, R() * 6.28, { t: 200 }),
      all = [first];
    const more: Who[] = family ? [A.model(men ? WOMEN : MEN), ...(R() < 0.75 ? [pick(KIDS)] : []), ...(R() < 0.35 ? [pick(KIDS)] : [])] : R() < 0.6 ? [A.model(men ? MEN : WOMEN)] : [];
    more.forEach((who, i) => {
      const b = A.add('walk', who, x + Math.cos(i * 2) * 0.7, z + Math.sin(i * 2) * 0.7, first.p.yaw, { t: 200, sp: first.sp });
      A.folk.plan(b, [() => !A.souls.includes(first)]);
      b.p.follow(first.p.position, 0.75 + i * 0.35);
      all.push(b);
    });
    for (const b of all) this.walkers.add(b);
    this.next(first, k, 3 + Math.floor(R() * 5), A);
    return true;
  }
  /** From one thing to look at to the next, then home. */
  private next(s: Soul, from: number, left: number, A: Ambient) {
    const W = this.ways!,
      F = A.folk,
      go = left > 0 ? Math.floor(R() * VIEWS.length) : -1,
      gate = Math.floor(R() * W.gates.length),
      to = go < 0 ? W.gates[gate] : W.views[go],
      way = W.path(from, to),
      steps: Step[] = [];
    for (const c of way ?? []) {
      const l = c === way![way!.length - 1] ? 0.35 : 0.5,
        [x, z] = world(c[0] + (R() - 0.5) * l, c[1] + (R() - 0.5) * l);
      steps.push(F.walk(s, x, z, 0.5));
    }
    if (go >= 0) {
      const { at, to: t, up } = VIEWS[go],
        [x, z] = world(...t);
      steps.push(
        F.turn(s, facing(Math.atan2(t[0] - at[0], t[1] - at[1]))),
        F.run(() => {
          s.p.look = new THREE.Vector3(x, ground(...at) + up, z);
          if (R() < 0.35) void s.p.play('talk_a', { loop: true, speed: 0.9 + R() * 0.2 });
        }),
        F.wait(6 + R() * 16),
        F.run(() => {
          s.p.look = null;
          void s.p.play(null);
          this.next(s, to, left - 1, A);
        }),
      );
    } else {
      const [x, z] = world(...GATE_OUT[gate]);
      steps.push(F.walk(s, x, z, 0.6), F.run(() => void this.walkers.delete(s)));
    }
    F.plan(s, steps);
  }
  /** Closing time: who is not seen is gone, the others go home. */
  private close(A: Ambient) {
    for (const c of this.seats)
      if (c.s) {
        const p = c.s.p.position;
        if (A.unseen(p.x, p.y, p.z) || Math.hypot(p.x - this.g.player.position.x, p.z - this.g.player.position.z) > 40) this.leave(c, A);
      }
    for (const s of this.walkers) if (A.unseen(s.p.position.x, s.p.position.y, s.p.position.z)) A.drop(s);
  }
  /** For tests. */
  get count() {
    return { seats: this.seats.filter((c) => c.s).length, walkers: this.walkers.size, of: this.seats.length };
  }
}
