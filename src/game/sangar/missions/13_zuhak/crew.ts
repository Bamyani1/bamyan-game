import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { NpcModel, V3 } from '../../../../core/types';
import type { Run } from '../../../run';
/** People who walk behind somebody in his own footsteps, two by two, or along a given way; who go to a place, work there or walk about. No path search. */
type P2 = { x: number; z: number };
export interface Who {
  model: NpcModel;
  look: number;
  name: string;
}
type Does = 'trail' | 'spot' | 'about';
export interface Soul {
  i: number;
  n: Person;
  does: Does;
  /** metres along the way */ s: number;
  to: P2;
  yaw: number;
  clip: string | null;
  wait: number;
  /** he stands at his spot */ there: boolean;
}
const { min, max, hypot, atan2, sin, cos } = Math,
  STEP = 0.5,
  KEEP = 700;
export class Crew {
  folk: Soul[] = [];
  private way: { x: number; z: number; l: number }[] = [];
  private head: (() => V3) | null = null;
  /** metres from him to the first of them, and from one pair to the next */ back = 5.4;
  gap = 0.95;
  /** half the width of the row */ side = 0.7;
  pace = 5.6;
  /** where those who walk about may go */ private yard: P2[] = [];
  /** somebody came to the end of the way */ onEnd: (s: Soul) => void = () => {};
  constructor(
    private m: Run,
    private id: string,
    who: Who[],
    at: P2,
  ) {
    who.forEach((w, i) => {
      const x = at.x + ((i % 4) - 1.5) * 1.1,
        z = at.z + (i >> 2) * 1.1,
        n = m.person(id + i, w.model, w.name, { x, z, y: m.g.world.floorAt(x, z), yaw: 0 }, { look: w.look }) as unknown as Person;
      const s: Soul = { i, n, does: 'spot', s: 0, to: { x, z }, yaw: 0, clip: null, wait: 0, there: false };
      n.brain = (dt) => this.walk(s, dt);
      this.folk.push(s);
    });
    m.each(() => {
      const h = this.head?.();
      if (h) this.add(h.x, h.z);
    }, true);
  }
  private get length() {
    return this.way.at(-1)?.l ?? 0;
  }
  private add(x: number, z: number, least = STEP) {
    const q = this.way.at(-1),
      d = q ? hypot(x - q.x, z - q.z) : 0;
    if (q && d < least) return;
    this.way.push({ x, z, l: q ? q.l + d : 0 });
    if (this.way.length > KEEP) this.way.splice(0, 100);
  }
  private at(s: number): P2 & { dx: number; dz: number } {
    const p = this.way;
    let b = p.length - 1;
    if (b < 1) return { x: p[0]?.x ?? 0, z: p[0]?.z ?? 0, dx: 0, dz: 1 };
    while (b > 1 && p[b - 1].l > s) b--;
    const a = p[b - 1],
      q = p[b],
      L = q.l - a.l || 1,
      f = max(-3, min(1, (s - a.l) / L));
    return { x: a.x + (q.x - a.x) * f, z: a.z + (q.z - a.z) * f, dx: (q.x - a.x) / L, dz: (q.z - a.z) / L };
  }
  put(s: Soul, x: number, z: number, yaw = 0) {
    s.n.position.set(x, this.m.g.world.floorAt(x, z), z);
    s.n.yaw = yaw;
  }
  /** They come behind him, the nearest first. */
  follow(head: () => V3) {
    const p = head();
    this.head = head;
    if (this.way.length < 2 || hypot(this.way.at(-1)!.x - p.x, this.way.at(-1)!.z - p.z) > 6) this.way = [{ x: p.x, z: p.z, l: 0 }];
    this.queue(p);
  }
  private queue(p: P2) {
    const l = [...this.folk].sort((a, b) => dist(a.n.position, p) - dist(b.n.position, p));
    l.forEach((s, k) => {
      this.free(s);
      s.does = 'trail';
      s.s = this.length - this.back - (k >> 1) * this.gap * 2 - (k % 2) * 0.5;
      s.yaw = k % 2 ? 1 : -1;
    });
  }
  /** At once in a row behind him. */
  line(head: () => V3, trail: [number, number][]) {
    this.way = [];
    for (const [x, z] of trail) this.add(x, z, 0);
    this.head = head;
    this.queue({ x: trail.at(-1)![0], z: trail.at(-1)![1] });
    this.folk.forEach((s, k) => {
      s.s = this.length - this.back - (k >> 1) * this.gap * 2 - (k % 2) * 0.5;
      s.yaw = k % 2 ? 1 : -1;
      const q = this.at(s.s),
        x = q.x + q.dz * s.yaw * this.side,
        z = q.z - q.dx * s.yaw * this.side;
      this.put(s, x, z, atan2(q.dx, q.dz));
    });
  }
  /** Along a way of their own, one after the other, the first of them already `from` metres along it. */
  march(pts: [number, number][], gap: number, pace: number, from = 0) {
    this.head = null;
    this.way = [];
    for (const [x, z] of pts) this.add(x, z, 0);
    this.pace = pace;
    this.folk.forEach((s, k) => {
      this.free(s);
      s.does = 'trail';
      s.s = from - k * gap;
      s.yaw = k % 2 ? 1 : -1;
      const q = this.at(max(0, s.s));
      this.put(s, q.x + q.dx * min(0, s.s), q.z + q.dz * min(0, s.s), atan2(q.dx, q.dz));
    });
    this.own = true;
  }
  private own = false;
  /** To a spot, with his face to `yaw`, and there `clip`. */
  spot(s: Soul, x: number, z: number, yaw: number, clip: string | null = null, now = false) {
    this.free(s);
    s.does = 'spot';
    s.to = { x, z };
    s.yaw = yaw;
    s.wait = 0;
    this.then.set(s, clip);
    if (now) this.put(s, x, z, yaw);
  }
  private then = new Map<Soul, string | null>();
  /** They walk about between these points as people do on guard. */
  about(yard: P2[]) {
    this.yard = yard;
    this.folk.forEach((s) => {
      this.free(s);
      s.does = 'about';
      s.wait = (s.i % 4) * 0.25;
      const q = yard[s.i % yard.length];
      s.to = { x: q.x, z: q.z };
    });
  }
  private free(s: Soul) {
    s.there = false;
    this.pose(s, null);
    s.n.faceTo(null);
  }
  private pose(s: Soul, clip: string | null) {
    if (s.clip === clip) return;
    s.clip = clip;
    void s.n.play(clip, clip ? { loop: true } : undefined);
  }
  private walk(s: Soul, dt: number) {
    const n = s.n,
      p = n.position;
    n.through = 0.5;
    if (s.does === 'trail') {
      if (this.own) {
        s.s += this.pace * dt;
        if (s.s >= this.length) {
          n.ts = 0;
          this.onEnd(s);
          return;
        }
      } else {
        const k = [...this.folk]
          .filter((o) => o.does === 'trail')
          .sort((a, b) => b.s - a.s)
          .indexOf(s);
        const goal = this.length - this.back - (k >> 1) * this.gap * 2 - (k % 2) * 0.5;
        s.s += max(-1, min(this.pace * dt, goal - s.s));
      }
      const q = this.at(s.s),
        x = q.x + q.dz * s.yaw * this.side,
        z = q.z - q.dx * s.yaw * this.side,
        d = hypot(x - p.x, z - p.z);
      if (d < 0.35) {
        n.ts = 0;
        return;
      }
      n.tx = x;
      n.tz = z;
      n.ts = this.own ? min(this.pace * 1.5, this.pace * 0.8 + d) : min(this.pace, d * 2.2);
      return;
    }
    const d = dist(p, s.to);
    if (d > 0.45) {
      n.tx = s.to.x;
      n.tz = s.to.z;
      n.ts = s.does === 'about' ? min(1.5, 0.4 + d) : min(this.pace, 0.6 + d * 1.6);
      return;
    }
    n.ts = 0;
    if (s.does === 'spot') {
      if (!s.there) {
        s.there = true;
        this.pose(s, this.then.get(s) ?? null);
        n.faceTo(new THREE.Vector3(p.x + sin(s.yaw) * 4, p.y + 1.4, p.z + cos(s.yaw) * 4));
      }
      return;
    }
    if ((s.wait -= dt) < 0) {
      s.wait = 0.8 + ((s.i * 7) % 5) * 0.5;
      const q = this.yard[Math.floor(Math.random() * this.yard.length)],
        w = Math.random() * 6.28;
      s.to = { x: q.x + sin(w) * 1.3, z: q.z + cos(w) * 1.3 };
    }
  }
  /** How many of them are within `r` metres. */
  near(p: P2, r: number) {
    return this.folk.filter((s) => dist(s.n.position, p) < r).length;
  }
  end() {
    this.head = null;
    for (const s of this.folk) {
      s.n.remove();
      this.m.people.delete(this.id + s.i);
    }
    this.folk = [];
  }
}
const dist = (a: P2, b: P2) => hypot(a.x - b.x, a.z - b.z);
