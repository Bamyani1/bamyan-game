/** The way between the street and the rooms: guests who come to the tea house and leave it, its man and the baker who come to work and go home, buyers who carry bread away. Who sits where and what he does there is the business of indoors.ts; this only brings people to their places and back. Only what the player could see is walked, everything else changes unseen. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Ambient, Soul } from './ambient';
import type { Place } from './indoors';
import type { Hall } from '../world/town/rooms/halls';
import type { Step } from './folk';
import type { Person } from './person';
import { Hands, V, ease } from '../game/life/hands';
import { mesh, naanGeo, naanMat } from '../game/life/things';
const R = Math.random,
  SEE = 46,
  MEN = ['man_a', 'man_b', 'man_c', 'elder_man'] as const,
  _h = new THREE.Vector3();
interface Trip {
  s: Soul;
  p: Place | null;
  t: number;
  /** metres from the door when he set off */ hall: Hall;
}
/** Two loaves held against the chest. */
function bread(p: Person) {
  const o = new THREE.Group(),
    a = mesh(naanGeo(), naanMat()),
    b = mesh(naanGeo(), naanMat()),
    h = new Hands();
  b.position.set(0.02, 0.03, 0.022);
  b.rotation.z = 0.12;
  o.add(a, b);
  for (const m of [a, b]) m.castShadow = true;
  o.visible = false;
  p.root.add(o);
  p.act = (r, dt) => {
    o.visible = !p.down;
    r.local('Spine2', _h);
    o.position.set(_h.x + 0.1, _h.y - 0.04, _h.z + 0.2);
    o.rotation.set(Math.PI / 2 - 0.12, 0, 0.35);
    h.body(0, V(_h.x + 0.07, _h.y - 0.13, _h.z + 0.255), { f: V(-0.75, 0.35, 0.25), n: V(0, 0.1, -1), grip: 0.35 });
    h.apply(r, dt);
  };
}
export class Guests {
  trips: Trip[] = [];
  private t = 2;
  private next = new Map<string, number>();
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {}
  /** Frame of a room: a along the front from the middle of the door, c to the street; inside c is negative. */
  at(H: Hall, a: number, c: number): [number, number] {
    return [H.door[0] + a * H.ax - c * H.az, H.door[2] + a * H.az + c * H.ax];
  }
  private own(H: Hall, x: number, z: number): [number, number] {
    const dx = x - H.door[0],
      dz = z - H.door[2];
    return [dx * H.ax + dz * H.az, dz * H.ax - dx * H.az];
  }
  /** Front edge of the platform: where the floor rises on the way to the back wall. */
  private edge(H: Hall) {
    const y = (c: number) => {
      const [x, z] = this.at(H, 0, c);
      return this.g.physics.groundY(x, H.y + 1.5, z, 3) ?? H.y;
    };
    for (let c = -3; c > -H.d; c -= 0.1) if (y(c) > H.y + 0.25) return c;
    return null;
  }
  /** Points from the street to a place, the place itself last; null when others would sit in the way. */
  way(H: Hall, p: Place): [number, number][] | null {
    const [a, c] = this.own(H, p.s[2], p.s[4]),
      kind = p.s[1],
      out: [number, number][] = [];
    if (H.kind === 'bakery') {
      if (kind !== 'knead') return null;
      out.push([a + 0.3, 1.3], [a + 0.3, -0.5], [a, c]);
      /* round the oven, which is in the middle */ return out;
    }
    const e = this.edge(H);
    if (H.kind !== 'teahouse' || e === null) return null;
    out.push([0, 1.3], [0, -0.6]);
    if (kind === 'teaman') {
      out.push([a - 0.5, Math.min(-2.4, c + 0.2)], [a, c]);
      return out;
    }
    if (kind !== 'guest') return null;
    const aisle = e + 0.5;
    if (c > e - 1.2) {
      out.push([a, aisle], [a, c]);
      return out;
    } // the front row, right at the edge
    // the row along the wall: up between two cloths, then along before the mattresses; at most one place away from the gap
    const w = H.w - 0.04,
      n = Math.max(1, Math.floor(w / 3.6));
    let gap = 0,
      d = 1e9;
    for (let i = 0; i <= n; i++) {
      const q = THREE.MathUtils.clamp(-w / 2 + (w * i) / n, -w / 2 + 0.45, w / 2 - 0.45);
      if (Math.abs(q - a) < d) {
        d = Math.abs(q - a);
        gap = q;
      }
    }
    if (d > 1.15) return null;
    out.push([gap, aisle], [gap, c + 0.75], [a, c + 0.5], [a, c]);
    return out;
  }
  private steps(H: Hall, s: Soul, l: [number, number][], stop = 0.45): Step[] {
    return l.map(([a, c]) => {
      const [x, z] = this.at(H, a, c);
      return this.amb.folk.walk(s, x, z, stop);
    });
  }
  /** Shoes stay on the floor before the platform. */
  private feet(s: Soul, p: Place, off: boolean): Step[] {
    return p.s[1] === 'guest' ? [this.amb.folk.wait(0.7), this.amb.folk.run(() => s.p.socks(off))] : [];
  }
  /** From where he stands exactly onto his place, while he turns round. */
  private settle(s: Soul, p: Place): Step {
    let x = 0,
      z = 0,
      a = 0;
    return (_d, t) => {
      const q = s.p;
      if (!a) {
        a = 1;
        x = q.position.x;
        z = q.position.z;
      }
      const k = ease(Math.min(1, t / 0.5));
      q.position.x = x + (p.s[2] - x) * k;
      q.position.z = z + (p.s[4] - z) * k;
      return k >= 1;
    };
  }
  /** A place that somebody can walk to now. The man who works here comes before the guests. */
  private vacancy(H: Hall): Place | null {
    const I = this.amb.indoors,
      l: Place[] = [];
    for (let p = I.free(H.group); p; p = I.free(H.group)) l.push(p);
    const ok = l.filter((p) => this.way(H, p)),
      b = ok.find((p) => p.s[1] !== 'guest') ?? ok[Math.floor(R() * ok.length)] ?? null;
    for (const p of l) if (p !== b) I.release(p);
    return b;
  }
  /** Somebody passing by, or somebody who comes from further off, on his way to the door. */
  private comer(H: Hall, p: Place | null, go: (s: Soul) => void): Soul | null {
    const A = this.amb,
      [x, z] = this.at(H, 0, 1.6),
      work = p && p.s[1] !== 'guest',
      road = (X: number, Z: number) => this.g.world.nearestRoad(X, Z, 60)?.index,
      here = road(x, z);
    /* only who walks on the same road and on this side of it finds the door without a detour */ let s = work
      ? null
      : (A.souls.find(
          (q) =>
            q.job === 'walk' &&
            !q.goal &&
            !q.dest &&
            !q.steps &&
            !q.stall &&
            !q.bag &&
            q.b < 0 &&
            !q.p.act &&
            !q.p.carry &&
            !q.p.down &&
            !q.p.fleeing &&
            (MEN as readonly string[]).includes(q.p.model) &&
            Math.hypot(q.p.position.x - x, q.p.position.z - z) < 28 &&
            Math.hypot(q.p.position.x - x, q.p.position.z - z) > 3 &&
            road(q.p.position.x, q.p.position.z) === here &&
            this.own(H, q.p.position.x, q.p.position.z)[1] < 9,
        ) ?? null);
    if (!s) {
      const m = p && p.model !== 'girl' ? p.model : A.model([...MEN]),
        D = A.folk.doors,
        door = work ? D.near(x, z, 12, 60, true, this.g.world.nearestRoad(x, z, 30)?.index) : null,
        q = door ? null : A.wayside(x, z, 18, 55);
      if (!door && !q) return null;
      s = door ? D.exit(door, m, p!.look) : A.add('walk', m, q!.x, q!.z, q!.yaw, { road: q!.road, k: q!.k, dir: q!.dir, off: q!.off }, p?.look ?? '');
      if (!s) return null;
    }
    const m = s;
    m.rest = 0;
    m.road = -1;
    m.dest = { x, z, r: 9, go: () => go(m), lost: () => this.over(m) };
    return m;
  }
  private over(s: Soul) {
    const i = this.trips.findIndex((q) => q.s === s);
    if (i < 0) return;
    const { p } = this.trips[i];
    this.trips.splice(i, 1);
    if (p && p.soul !== s) this.amb.indoors.release(p);
    if (!p || p.soul !== s) s.p.socks(false);
  }
  /** Comes in from the street and sits down, or starts to work. */
  arrive(H: Hall): boolean {
    const p = this.vacancy(H);
    if (!p) return false;
    const F = this.amb.folk,
      l = this.way(H, p)!;
    const s = this.comer(H, p, (q) =>
      F.plan(q, [
        ...this.steps(H, q, l.slice(0, 3 - +(l.length < 4))),
        ...this.feet(q, p, true),
        ...this.steps(H, q, l.slice(3 - +(l.length < 4), -1)),
        ...this.steps(H, q, l.slice(-1), 0.12),
        F.turn(q, p.s[5]),
        this.settle(q, p),
        F.run(() => {
          this.over(q);
          this.amb.indoors.take(p, q);
        }),
      ]),
    );
    if (!s) {
      this.amb.indoors.release(p);
      return false;
    }
    this.trips.push({ s, p, t: 0, hall: H });
    return true;
  }
  /** Gets up, steps down and goes out by the door. */
  depart(H: Hall, p: Place): boolean {
    const l = this.way(H, p);
    if (!l) return false;
    const s = this.amb.indoors.leave(p);
    if (!s) return false;
    const F = this.amb.folk;
    this.trips.push({ s, p: null, t: 0, hall: H });
    F.plan(s, [
      F.wait(1.1),
      F.run(() => {
        s.p.floor = null;
      }),
      ...this.steps(H, s, l.slice(2, -1).reverse()),
      ...this.feet(s, p, false),
      ...this.steps(H, s, l.slice(0, 2).reverse()),
      F.run(() => {
        this.over(s);
        F.stroll(s);
        if (p.s[1] !== 'guest') F.doors.send(s);
      }),
    ]);
    return true;
  }
  /** Stops before the bakery, waits for two loaves and walks on with them. */
  buy(H: Hall): boolean {
    const F = this.amb.folk,
      a = 1.5 + R() * 1.2,
      [x, z] = this.at(H, a, 1.05);
    if (this.amb.solid(x, z) || this.amb.parked(x, z) || Math.hypot(this.g.player.position.x - x, this.g.player.position.z - z) < 1.3) return false;
    const yaw = Math.atan2(H.az, -H.ax);
    const s = this.comer(H, null, (q) =>
      F.plan(q, [
        F.walk(q, x, z, 0.2),
        F.turn(q, yaw),
        F.run(() => {
          void q.p.play('talk_a', { loop: true });
        }),
        F.wait(4 + R() * 5),
        F.run(() => {
          void q.p.play(null);
          this.g.audio.play('cloth', { pos: q.p.position, vol: 0.35 });
          bread(q.p);
        }),
        F.wait(0.8),
        F.run(() => {
          const act = q.p.act;
          this.over(q);
          F.stroll(q);
          q.p.act = act;
        }),
      ]),
    );
    if (!s) return false;
    this.trips.push({ s, p: null, t: 0, hall: H });
    return true;
  }
  /** He walks on the other side: over to the side of the door, as soon as no car is near. */
  private cross(q: Trip) {
    const s = q.s,
      r = this.g.world.roads[s.road].p,
      k = THREE.MathUtils.clamp(s.k, 0, r.length - 6),
      dx = r[k + 3] - r[k],
      dz = r[k + 5] - r[k + 2],
      [x, z] = this.at(q.hall, 0, 1.6),
      P = s.p.position;
    if (Math.hypot(x - P.x, z - P.z) > 32) return;
    const side = Math.sign((x - r[k]) * -dz + (z - r[k + 2]) * dx);
    if (!side || Math.sign(s.off) === side || this.g.vehicles.list.some((v) => Math.abs(v.speed) > 0.5 && v.position.distanceToSquared(P) < 260)) return;
    s.off = side * Math.abs(s.off);
  }
  clear() {
    for (const q of [...this.trips]) this.over(q.s);
    this.next.clear();
  }
  update(dt: number) {
    for (const q of [...this.trips]) {
      q.t += dt;
      if (q.s.p.gone || !this.amb.souls.includes(q.s) || q.s.p.down || q.s.p.fleeing || (!q.s.steps && !q.s.dest)) this.over(q.s);
      else if (q.t > 110 && this.amb.unseen(q.s.p.position.x, q.s.p.position.y, q.s.p.position.z)) {
        this.over(q.s);
        this.amb.drop(q.s);
      }
    }
    for (const q of this.trips) if (q.s.dest && q.s.road >= 0) this.cross(q);
    if ((this.t -= dt) > 0) return;
    this.t = 1;
    if (!this.amb.day.on || this.g.player.state === 'dead') return;
    const P = this.g.player.position,
      now = this.g.time,
      h = this.g.sky.time;
    for (const H of this.g.world.halls ?? []) {
      if (
        (H.kind !== 'teahouse' && H.kind !== 'bakery') ||
        Math.hypot(H.door[0] - P.x, H.door[2] - P.z) > SEE ||
        this.trips.filter((q) => q.hall === H).length > 1
      )
        continue;
      const due = this.next.get(H.group) ?? 0;
      if (!due) {
        this.next.set(H.group, now + 4 + R() * 6);
        continue;
      }
      if (due > now) continue;
      this.next.set(H.group, now + 9 + R() * 14);
      const L = this.amb.indoors.places(H.group).filter((p) => p.soul && p.way !== 'sleep' && p.soul.p.camD < SEE && this.way(H, p)),
        late = L.find((p) => !p.here(h));
      if (late) {
        this.depart(H, late);
        continue;
      }
      if (H.kind === 'bakery') {
        if (!this.arrive(H) && h > 5.5 && h < 18.5) this.buy(H);
        continue;
      }
      const guests = L.filter((p) => p.s[1] === 'guest');
      if (guests.length > 2 && R() < 0.45) this.depart(H, guests[Math.floor(R() * guests.length)]);
      else if (!this.arrive(H) && guests.length) this.depart(H, guests[Math.floor(R() * guests.length)]);
    }
  }
}
