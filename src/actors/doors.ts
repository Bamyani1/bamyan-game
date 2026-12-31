import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
/** A house door people use: the sill, the way out (n), its size. */
export interface Home {
  i: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  w: number;
  h: number;
  /** nobody could get there */ bad: number;
  /** used until this moment */ busy: number;
  road: number;
}
interface Way {
  o: THREE.Mesh;
  home: Home | null;
  k: number;
  to: number;
  s: Soul | null;
  t: number;
}
const REACH = 95,
  R = Math.random;
/** Front doors that people of the street come out of and go home to. */
export class Doors {
  /** the doors of the town, or of each tile that is loaded */ private lists: { d: Float32Array; s?: Float32Array; known: Map<number, Home | null> }[] = [];
  private todo: [list: number, door: number][] = [];
  list: Home[] = [];
  private lx = 1e9;
  private lz = 1e9;
  private ways: Way[] = [];
  private lit: THREE.MeshBasicMaterial;
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    // the dark of the room behind the door; it widens from the latch to the hinge as the leaf swings in
    this.lit = new THREE.MeshBasicMaterial({ color: 0x0b0907 });
    this.lit.name = 'doorway';
    const q = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(q, this.lit);
      o.visible = false;
      g.scene.add(o);
      this.ways.push({ o, home: null, k: 0, to: 0, s: null, t: 0 });
    }
  }
  private find() {
    const w = this.g.world;
    if (!w.prints) {
      const D = this.D;
      if (D.doors && this.lists[0]?.d !== D.doors) this.lists = [{ d: D.doors, s: D.doorSize, known: new Map() }];
      return;
    }
    const all = w.live.all('doors'),
      sizes = w.live.all('doorSize');
    if (all.length === this.lists.length && all.every((d, i) => d === this.lists[i].d)) return;
    this.lists = all.map((d) => this.lists.find((l) => l.d === d) ?? { d, s: sizes.find((s) => s.length === d.length / 2), known: new Map() });
    this.lx = 1e9;
  }
  kit() {
    return [this.ways[0].o.clone()].map((o) => {
      o.visible = true;
      return o;
    });
  }
  clear() {
    for (const w of this.ways) {
      w.home = w.s = null;
      w.k = w.to = 0;
      w.o.visible = false;
    }
  }
  private get D() {
    return this.g.world as unknown as { doors?: Float32Array; doorSize?: Float32Array };
  }
  /** The nearest usable door between two distances of a point, if asked only along one road. */
  near(x: number, z: number, lo: number, hi: number, open = true, road?: number): Home | null {
    let b: Home | null = null,
      bd = hi;
    for (const q of this.list) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < lo || d > bd || (open && (q.busy > this.g.time || q.bad > 1)) || (road !== undefined && q.road !== road)) continue;
      bd = d;
      b = q;
    }
    return b;
  }
  /** A point before the door (d > 0) or behind it. */
  private at(q: Home, d: number): [number, number] {
    return [q.x + Math.sin(q.yaw) * d, q.z + Math.cos(q.yaw) * d];
  }
  /** Usable: on level ground beside a road, nothing between. */
  private test(row: number, i: number): Home | null {
    const { d: D, s: S } = this.lists[row],
      w = this.g.world;
    if (w.leaves?.at(D[i * 4], D[i * 4 + 2])) return null;
    /* the hero can walk in there and would see them vanish */ const k = i * 4,
      q: Home = { i, x: D[k], y: D[k + 1], z: D[k + 2], yaw: D[k + 3], w: S?.[i * 2] ?? 1.05, h: S?.[i * 2 + 1] ?? 1.95, bad: 0, busy: 0, road: -1 },
      [fx, fz] = this.at(q, 1.2);
    if (Math.abs(w.floorAt(fx, fz, q.y + 0.3) - q.y) > 0.55 || this.amb.nav.inBuilding(fx, fz, 0.3) || this.amb.kept(fx, fz)) return null;
    const r = w.nearestRoad(fx, fz, 24);
    if (!r) return null;
    q.road = r.index;
    const p = r.road.p,
      tx = p[r.k],
      tz = p[r.k + 2],
      l = Math.hypot(tx - fx, tz - fz);
    for (let t = 0.6; t < l - r.road.w / 2; t += 0.6) if (this.amb.nav.inBuilding(fx + ((tx - fx) * t) / l, fz + ((tz - fz) * t) / l, 0.3)) return null;
    return q;
  }
  private way(q: Home, s: Soul) {
    const w = this.ways.find((v) => v.home === q) ?? this.ways.find((v) => !v.home);
    if (!w) return null;
    w.home = q;
    w.s = s;
    w.to = 1;
    w.t = 0;
    w.o.visible = true;
    w.o.rotation.y = q.yaw;
    this.g.audio.play('door_creak', { pos: w.o.position.set(q.x, q.y + 1, q.z), vol: 0.5 });
    return w;
  }
  release(s: Soul) {
    for (const w of this.ways)
      if (w.s === s) {
        w.to = 0;
        w.s = null;
      }
  }
  /** Somebody comes out of a house. */
  exit(q: Home, m: NpcModel, look = '', o: Partial<Soul> = {}): Soul | null {
    if (!this.ways.some((v) => !v.home) || q.busy > this.g.time) return null;
    q.busy = this.g.time + 14;
    const F = this.amb.folk,
      [ix, iz] = this.at(q, -0.75),
      [ox, oz] = this.at(q, 1.3),
      s = this.amb.add('walk', m, ix, iz, q.yaw, o, look),
      p = s.p;
    p.position.y = q.y;
    p.floor = q.y;
    p.through = 1;
    const [vx, vz] = [Math.sin(q.yaw), Math.cos(q.yaw)];
    let w: Way | null = null;
    F.plan(s, [
      () => {
        p.through = 1;
        p.floor = q.y;
        if (!p.rig) return false;
        w = this.way(q, s);
        return true;
      },
      (_d, t) => {
        p.through = 1;
        p.floor = q.y;
        return t > 0.7;
      },
      (_d, t) => {
        const d = (p.position.x - q.x) * vx + (p.position.z - q.z) * vz;
        p.through = 0.3;
        p.floor = d < 0.4 ? q.y : null;
        p.tx = ox;
        p.tz = oz;
        p.ts = 1.1;
        return d > 1.05 || t > 5;
      },
      F.run(() => {
        p.through = 0;
        p.floor = null;
        if (w) this.release(s);
        this.g.audio.play('door_creak', { pos: p.position, vol: 0.3 });
      }),
    ]);
    return s;
  }
  /** Finds him a door to go home to; without one he walks on and is not seen again. */
  send(s: Soul, lo = 9, hi = 70) {
    const p = s.p.position,
      q = this.near(p.x, p.z, lo, hi);
    if (!q || s.dest || s.steps) return false;
    q.busy = this.g.time + 50;
    const [ox, oz] = this.at(q, 1.25);
    s.goal = undefined;
    s.dest = {
      x: ox,
      z: oz,
      r: 15,
      go: () => this.enter(s, q),
      lost: () => {
        q.bad++;
        q.busy = 0;
      },
    };
    s.road = -1;
    return true;
  }
  private enter(s: Soul, q: Home) {
    const F = this.amb.folk,
      p = s.p,
      [ox, oz] = this.at(q, 1.25),
      [ix, iz] = this.at(q, -1.4),
      vx = Math.sin(q.yaw),
      vz = Math.cos(q.yaw);
    let off = false;
    F.plan(s, [
      F.walk(s, ox, oz, 0.35),
      () => {
        if (Math.hypot(p.position.x - ox, p.position.z - oz) > 1.1 || !this.way(q, s)) {
          off = true;
          q.bad++;
          F.stroll(s);
          return true;
        }
        return true;
      },
      F.turn(s, q.yaw + Math.PI),
      (_d, t) => off || t > 0.55,
      (_d, t) => {
        if (off) return true;
        const d = (p.position.x - q.x) * vx + (p.position.z - q.z) * vz;
        p.through = 0.3;
        p.floor = d < 0.45 ? q.y : null;
        p.tx = ix;
        p.tz = iz;
        p.ts = 1.05;
        if (d > -0.7 && t < 6) return false;
        this.release(s);
        q.busy = this.g.time + 6;
        this.amb.drop(s);
        return true;
      },
    ]);
  }
  update(dt: number) {
    const night = this.g.engine.uniforms.gNight.value as number;
    for (const w of this.ways) {
      if (!w.home) continue;
      w.t += dt;
      if (w.t > 12) w.to = 0;
      w.k += Math.max(-dt * 2.2, Math.min(dt * 2.2, w.to - w.k));
      if (w.k <= 0 && w.to === 0) {
        w.home = w.s = null;
        w.o.visible = false;
        continue;
      }
      const q = w.home,
        k = Math.max(0.02, w.k * w.k * (3 - 2 * w.k)) * 0.93,
        c = Math.cos(q.yaw),
        n = Math.sin(q.yaw),
        a = -q.w * 0.46;
      w.o.position.set(q.x + c * a + n * 0.03, q.y + 0.03, q.z - n * a + c * 0.03);
      w.o.scale.set(q.w * k, q.h - 0.07, 1);
      this.lit.color.setRGB(0.004 + 0.2 * night, 0.003 + 0.1 * night, 0.002 + 0.035 * night);
    }
  }
  /** Twice a second: learns the doors round here, a few at a time, and sends people home when it gets late. */
  tick(h: number, P: THREE.Vector3) {
    this.find();
    if (!this.lists.length) return;
    if (Math.hypot(P.x - this.lx, P.z - this.lz) > 25) {
      this.lx = P.x;
      this.lz = P.z;
      this.todo = [];
      this.list = [];
      for (const [l, { d: D, known }] of this.lists.entries())
        for (let k = 0; k < D.length; k += 4)
          if (Math.abs(D[k] - P.x) < REACH && Math.abs(D[k + 2] - P.z) < REACH && Math.hypot(D[k] - P.x, D[k + 2] - P.z) < REACH) {
            const q = known.get(k / 4);
            if (q === undefined) this.todo.push([l, k / 4]);
            else if (q) this.list.push(q);
          }
    }
    for (let n = 0; n < 5 && this.todo.length; n++) {
      const [l, i] = this.todo.pop()!,
        q = this.test(l, i);
      this.lists[l].known.set(i, q);
      if (q) this.list.push(q);
    }
    /* pupils on their way home */ if (h > 11.6 && h < 14)
      for (const s of this.amb.souls) if (s.goal && s.bag && !s.dest && !s.steps && s.p.camD < 85 && R() < 0.05 && this.send(s, 6, 60)) break;
    if (!this.list.length) return;
    const late = h < 4.5 || h > 20.4 ? 0.05 : h > 18.6 ? 0.03 : h > 17 ? 0.012 : h > 11.4 && h < 12.6 ? 0.008 : 0.002;
    let n = 0;
    for (const s of this.amb.souls) if (s.dest) n++;
    for (const s of this.amb.souls) {
      if (n > 7) break;
      if (s.job !== 'walk' || s.dest || s.steps || s.goal || s.b >= 0 || s.p.fleeing || s.p.down || s.p.camD > 85) continue;
      const child = s.p.model === 'boy' || s.p.girl;
      if (R() < late * (child && h > 18.3 ? 3 : 1) && this.send(s, 8, 60)) n++;
    }
  }
  /** How likely somebody of the street comes out of a house just now. */
  out(h: number) {
    return h > 5 && h < 8.6 ? 0.45 : h >= 8.6 && h < 17 ? 0.1 : h >= 17 && h < 20 ? 0.05 : 0;
  }
}
