import * as THREE from 'three';
import type { Npc, NpcModel, VehicleKind } from '../core/types';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { Brain } from './ai';
import { Car, type Ctx } from './car';
import { ParkedRows } from './parked';
import { SPECS, clamp } from './specs';
import { crush, curve, life, mixed, squareAt, stripAt } from '../city/life';
const MIX: [VehicleKind, number][] = [
  ['corolla', 0.3],
  ['taxi', 0.22],
  ['motorbike', 0.16],
  ['van', 0.13],
  ['zarang', 0.1],
  ['hilux', 0.05],
  ['truck', 0.04],
];
/** Out on the country roads: more lorries, vans and pickups, few taxis. */ const COUNTRY: [VehicleKind, number][] = [
  ['van', 0.24],
  ['corolla', 0.23],
  ['truck', 0.18],
  ['motorbike', 0.14],
  ['hilux', 0.12],
  ['taxi', 0.06],
  ['zarang', 0.03],
];
const pick = (M = MIX) => mixed(M, Math.random());
/** Share of the full traffic through the day: the bazaar is thick about ten, the night is nearly empty. */
const DAY: [number, number][] = [
  [0, 0.12],
  [4.5, 0.12],
  [7, 0.7],
  [9, 1.05],
  [10, 1.2],
  [11.5, 1.1],
  [13, 0.8],
  [16, 1],
  [18, 0.75],
  [20, 0.35],
  [22, 0.16],
  [24, 0.12],
];
export const busy = (h: number) => {
  return life ? life.cars(h) : curve(DAY, h);
};
/** How likely a car begins on a road of this kind. */
const BUSY: Record<string, number> = { primary: 1, secondary: 0.9, tertiary: 0.6, unclassified: 0.35 },
  /** metres from which a car is a few points on the screen */ LAST = 235;
const v = new THREE.Vector3(),
  f = new THREE.Frustum(),
  m = new THREE.Matrix4(),
  sp = new THREE.Sphere();
export class Traffic {
  density = 1;
  rows: ParkedRows;
  private rowsOn = false;
  get shown() {
    return this.rowsOn || this.density > 0;
  }
  private t = 0;
  private lx = 1e9;
  private lz = 1e9;
  private started = false;
  removedStuck = 0;
  constructor(private x: Ctx) {
    this.rows = new ParkedRows(x);
  }
  /** Passengers who got out; they go once nobody sees them. */ private out: { n: Npc; t: number; /** still in there */ c?: Car | null }[] = [];
  /** Someone gets out on the kerb side and walks off. Far away, or where no door leads to the seat, he just stands there, if nobody sees it. */
  drop(c: Car) {
    if (!Array.isArray((this.x.g.npcs as unknown as { ambient?: { souls?: unknown } }).ambient?.souls)) return; // no people loaded
    const door = (c.pass & 1) > 0 && c.camD < 60 && c.way(1) !== null;
    if (!c.pass || this.out.length > 2 || (!door && c.camD < 26 && this.inView(c.position.x, c.position.z))) return;
    const g = this.x.g,
      k = -(c.model.hw + 0.45),
      x = c.position.x + c.left.x * k,
      z = c.position.z + c.left.z * k;
    if (this.x.roads.inBuilding(x, z)) return;
    try {
      const n = g.npcs.spawn({
        model: DRIVERS[(Math.random() * DRIVERS.length) | 0],
        ...(door ? { x: c.position.x, z: c.position.z, y: c.position.y } : { x, z }),
        yaw: c.yaw - Math.PI / 2,
      });
      this.out.push({ n, t: g.time + 25, c: door ? c : null });
      if (door) return;
      c.pass = 0;
      this.off(n, c);
    } catch (e) {
      console.warn('passenger', e);
    }
  }
  private off(n: Npc, c: Car) {
    const p = n.position;
    void n.walkTo(p.x - c.left.x * 3 - c.fwd.x * 14, p.z - c.left.z * 3 - c.fwd.z * 14).catch(() => false);
  }
  /** As soon as he has a body he takes the place of the plain figure in the seat and gets out by the door. */
  private rise(o: Traffic['out'][0], i: number) {
    const c = o.c!,
      n = o.n;
    if (c.dead || Math.abs(c.speed) > 1 || this.x.g.time > o.t - 21) {
      n.remove();
      this.out.splice(i, 1);
      return;
    }
    void n.getIn(c, 1, { now: true });
    if (!n.seated) return;
    o.c = null;
    c.pass &= ~1;
    void n.getOut().then(() => this.off(n, c));
  }
  look() {
    const c = this.x.g.camera;
    c.updateMatrixWorld();
    f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, m.copy(c.matrixWorld).invert()));
  }
  inView(x: number, z: number, r = 4, y = this.x.g.world.heightAt(x, z)) {
    sp.center.set(x, y + 1, z);
    sp.radius = r;
    return f.intersectsSphere(sp);
  }
  /** Out of sight: behind the camera, far away, or behind a hill. y: the road there, when it is not the ground. */
  hidden(x: number, z: number, d: number, at?: number) {
    if (d > 330 || !this.inView(x, z, 4, at)) return true;
    const c = this.x.g.camera.position,
      W = this.x.g.world,
      y = (at ?? W.heightAt(x, z)) + 1.6;
    let n = 0;
    for (let i = 1; i < 24; i++) {
      const t = i / 24,
        px = c.x + (x - c.x) * t,
        pz = c.z + (z - c.z) * t;
      if (W.heightAt(px, pz) > c.y + (y - c.y) * t) return true;
      if (this.x.roads.inBuilding(px, pz) && c.y + (y - c.y) * t < W.heightAt(px, pz) + 3) n++;
    }
    return n > 1;
  }
  /** Puts an AI vehicle on a live road between two distances from the player. */
  spawnRoad(kind: VehicleKind, near: number, far: number, needHidden: boolean, towards?: THREE.Vector3, open = 0, gap = 16): Car | null {
    const go = this.x.player && Math.abs(this.x.player.speed) > 8 ? this.x.player.vel : null;
    const p = this.x.me(),
      S = this.x.roads.about(p.x, p.z),
      W = this.x.g.world;
    if (S.length)
      for (let t = 0; t < 60; t++) {
        const s = S[(Math.random() * S.length) | 0];
        void t;
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < near || d > far) {
          const j = this.ring(near, far);
          if (!j) return null;
          Object.assign(tmp, j);
        } else Object.assign(tmp, s);
        const q = tmp,
          dd = Math.hypot(q.x - p.x, q.z - p.z),
          ahead = !!go && go.x * (q.x - p.x) + go.z * (q.z - p.z) > 0;
        if (go && !ahead && Math.random() < 0.75 * open) continue;
        /* on the open road he meets what is before him */ const r = W.roads[q.i];
        if ((kind === 'truck' || kind === 'van') && r.w < 5) continue;
        if (life && !(r.cls in BUSY) && Math.random() > 0.06) continue; /* the cars of a city keep to its streets */
        if (Math.random() > BUSY[r.cls] && Math.random() > 0.04) continue;
        const end = !!life && dd > LAST; /* so far down the street nobody sees it begin */
        const y = r.dk === undefined ? undefined : r.p[q.k + 1];
        if (needHidden && !end && !this.hidden(q.x, q.z, dd, y)) continue;
        if (!W.isClear(q.x, q.z, 6) || this.x.list.some((c) => Math.hypot(c.position.x - q.x, c.position.z - q.z) < gap)) continue;
        let fwd = r.oneway || r.w < 5 || Math.random() < 0.5;
        if (ahead && !towards && Math.random() < 0.55 * open) towards = p;
        const dx = r.p[q.k + 3] - r.p[q.k],
          dz = r.p[q.k + 5] - r.p[q.k + 2];
        if (towards && !r.oneway && r.w >= 5) fwd = dx * (towards.x - q.x) + dz * (towards.z - q.z) > 0;
        const k = fwd ? 1 : -1,
          l = Math.hypot(dx, dz) || 1,
          /* who takes people on or is slow keeps to the kerb */ u = life ? (/^(taxi|van|zarang|truck)$/.test(kind) ? 0.99 : Math.random()) : 0;
        /* mostly those who will come past him */ if (needHidden && life && (dx * (p.x - q.x) + dz * (p.z - q.z)) * k < 0 && (end || Math.random() < 0.7)) continue;
        const off = this.x.roads.lane({ i: q.i, fwd }, u) ?? Math.min(1.9, r.oneway || r.w < 5 ? 0 : r.w * 0.24);
        const x = q.x - (dz / l) * k * off,
          z = q.z + (dx / l) * k * off;
        const c = new Car(this.x, kind, { x, z, y, yaw: Math.atan2(dx * k, dz * k), look: this.x.models.worn(this.x.models.vary(kind), kind) });
        c.driver = 'ai';
        c.vis.carry(this.x.models.loads.mesh(this.x.models.loads.pick(c.spec.file, Math.random())));
        if (!c.spec.bike && kind !== 'zarang' && c.look !== 'tractor')
          c.pass =
            kind === 'police'
              ? 1
              : kind === 'truck' || kind === 'hilux'
                ? Math.random() < 0.6
                  ? 1
                  : 0
                : (Math.random() < 0.6 ? 1 : 0) | (Math.random() < 0.4 ? 2 : 0) | (Math.random() < 0.45 ? 4 : 0) | (kind === 'van' ? (Math.random() * 4) << 3 : 0);
        c.brain = new Brain(c, null, this.x, { i: q.i, fwd }, u);
        c.brain.v = open > 0.5 ? 12 : gap < 16 ? 3 : 6;
        return c;
      }
    return null;
  }
  private ring(near: number, far: number) {
    const p = this.x.me(),
      S = this.x.roads.about(p.x, p.z);
    const n0 = (Math.random() * S.length) | 0;
    for (let n = 0; n < S.length; n++) {
      const s = S[(n0 + n * 7) % S.length],
        d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d >= near && d <= far) return s;
    }
    return null;
  }
  /** While a mission runs: places where the story loads, starts or stops cars, or people wait. Nothing big may stand there. */
  private spots: [number, number][] = [];
  private spotsFor: string | null = null;
  missionSpot(x: number, z: number, r: number) {
    for (const s of this.spots) if ((s[0] - x) ** 2 + (s[1] - z) ** 2 < r * r) return true;
    return false;
  }
  private findSpots() {
    const g = this.x.g,
      a = g.missions?.active ?? null;
    if (a === this.spotsFor) return;
    this.spotsFor = a;
    this.spots = [];
    if (!a || a === 'free') return;
    for (const n of SPOTS) {
      const q = g.world.anchors.get(n);
      if (q) this.spots.push([q.x, q.z]);
    }
    if (a === 'dust') this.spots.push([-905, -590], [-346, -672], [-317, -368], [86, -216], [604, -270], [502, 199]); /* start and way of the chase */
  }
  update(dt: number) {
    for (let i = this.out.length - 1; i >= 0; i--) if (this.out[i].c) this.rise(this.out[i], i);
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    this.findSpots();
    const x = this.x,
      p = x.me(),
      g = x.g;
    if (!Number.isFinite(p.x)) return;
    this.look();
    const cars = x.list.filter((c) => c.traffic);
    x.roads.about(p.x, p.z);
    /* he comes out of a journey, or was put here: the street is full already */ if (life && Math.hypot(p.x - this.lx, p.z - this.lz) > 150) this.started = false;
    this.lx = p.x;
    this.lz = p.z;
    const open = x.roads.open(p.x, p.z),
      out = open * 120,
      /* round a crowded square they come from near by, and go once they have left it */ /* a crowded street: a little of the same, more would be too much to draw */ full = (squareAt(p.x, p.z, 60) ? 1 : stripAt(p.x, p.z, 20) ? 0.3 : 0) * crush(g.sky.time);
    /* one road through empty country: few cars, seen from further away; none while he drives on a race track */ const want =
      x.player && g.world.raced(p.x, p.z)
      ? -2
      : Math.round(clamp(x.roads.metres / (45 + 75 * open), 3, life?.most ?? 18) * this.density * (g.q.has('qa') && g.q.has('fulltraffic') ? 1 : busy(g.sky.time)));
    for (const c of cars) {
      const d = Math.hypot(c.position.x - p.x, c.position.z - p.z);
      c.seen = !this.hidden(c.position.x, c.position.z, d, g.world.decks ? c.position.y : undefined);
      if (
        d > 420 + out ||
        ((d > 285 + out - 115 * full || cars.length > want + 2) && !c.seen && d > 60) ||
        (!c.seen && d > 45 && (c.dead || c.brain?.done || !c.brain || c.brain.idle > 20)) ||
        (c.kind === 'truck' && !c.seen && this.missionSpot(c.position.x, c.position.z, 160))
      )
        c.remove();
    }
    if (this.density > 0) {
      let n = x.list.filter((c) => c.traffic).length;
      const bulk = !this.started || n < want * 0.4;
      for (let i = 0; i < (bulk ? want : 1) && n < want; i++) {
        const here = Math.random() < 0.75 * full,
          k = pick(life?.mix(p.x, p.z, g.sky.time) ?? (Math.random() < open ? COUNTRY : MIX)),
          c = this.spawnRoad(
            k === 'truck' && this.missionSpot(p.x, p.z, 430) ? 'corolla' : k,
            this.started ? (life ? 60 : 85 + open * 65) : life ? 14 : 30,
            here ? (this.started ? 160 : 75) : life ? (this.started ? 300 : 220) : 270 + out,
            this.started,
            undefined,
            open,
            here ? 9 : 16,
          );
        if (!c) break;
        c.traffic = true;
        n++;
      }
      if (n) this.started = true;
    }
    if (this.density > 0 || this.rowsOn) {
      const c = x.player;
      this.rows.tick(p, c ? Math.abs(c.speed) : 0, !this.rowsOn);
      this.rowsOn = true;
    }
    for (let i = this.out.length - 1; i >= 0; i--) {
      const o = this.out[i];
      if (o.c) continue;
      if (g.time < o.t || !this.hidden(o.n.position.x, o.n.position.z, 30)) continue;
      o.n.remove();
      this.out.splice(i, 1);
    }
    // left behind by the player
    const old = x.list.filter((c) => !c.traffic && !c.parked && !c.story && !c.police && !c.driver && c.touched > -1e8).sort((a, b) => a.touched - b.touched);
    old.forEach((c, i) => {
      const d = Math.hypot(c.position.x - p.x, c.position.z - p.z);
      if (d > 500 || (old.length - i > 4 && d > 120) || (c.dead && d > 150)) c.remove();
    });
  }
}
const SPOTS = [
  'home',
  'home_bike',
  'teahouse_door',
  'tea_seat_player',
  'potato_field',
  'hilux_spot',
  'big_base',
  'big_stairs',
  'big_head',
  'dig_site',
  'ghol_parking',
  'ghol_top',
  'crowd_centre',
];
const tmp = { x: 0, z: 0, i: 0, k: 0 };
/** Wanted level, police pickups and arrest. */
export class Police {
  heat = 0;
  level = 0;
  enabled = true;
  private t = 0;
  private hold = 0;
  private busy = false;
  units: Car[] = [];
  private unseen = 0;
  private last = new THREE.Vector3();
  private spawnT = 0;
  constructor(
    private x: Ctx,
    private tr: Traffic,
  ) {}
  add(n: number) {
    if (!this.enabled || this.busy || n <= 0) return;
    this.heat = clamp(this.heat + n, 0, 3);
    this.unseen = 0;
    this.emit();
  }
  clear() {
    this.off++;
    this.heat = 0;
    this.emit();
    this.standDown();
  }
  /** how often they were called off */ private off = 0;
  private emit() {
    const l = Math.min(3, Math.floor(this.heat + 1e-3));
    if (l !== this.level) {
      this.level = l;
      this.x.g.emit('wanted', { level: l });
      if (l === 0) this.standDown();
    }
  }
  private standDown() {
    for (const u of this.units) {
      if (u.gone || u.dead) continue;
      const n = this.x.g.world.nearestRoad(u.position.x, u.position.z, 60, 4.4, u.position.y);
      u.police = false;
      if (n && this.x.roads.live[n.index]) {
        const p = n.road.p,
          k = Math.min(n.k, p.length - 6),
          f = n.road.oneway || (p[k + 3] - p[k]) * u.fwd.x + (p[k + 5] - p[k + 2]) * u.fwd.z > 0;
        u.brain?.stop();
        u.brain = new Brain(u, null, this.x, { i: n.index, fwd: f });
        u.traffic = true;
      } else {
        u.setAi({ mode: 'park' });
        u.touched = this.x.g.time;
        u.traffic = true;
      }
    }
    this.units = [];
  }
  target = () => {
    const p = this.x.me();
    return this.last.copy(p);
  };
  update(dt: number) {
    if (!this.enabled) {
      if (this.heat || this.units.length) this.clear();
      return;
    }
    if (this.busy) return;
    this.t -= dt;
    const p = this.x.me(),
      g = this.x.g;
    this.units = this.units.filter((u) => !u.gone);
    if (this.level === 0 && !this.units.length) {
      if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.03);
      return;
    }
    let near = 1e9;
    for (const u of this.units) if (!u.dead) near = Math.min(near, Math.hypot(u.position.x - p.x, u.position.z - p.z));
    // slowed right down next to a patrol car: arrested
    const spd = this.x.player ? Math.abs(this.x.player.speed) : 0;
    const st = g.player.state;
    if (near < 8.5 && spd < 1.6 && st !== 'dead' && st !== 'scripted') {
      this.hold += dt;
      if (this.hold > 2.6) {
        void this.bust();
        return;
      }
    } else this.hold = Math.max(0, this.hold - dt * 2);
    if (this.t > 0) return;
    this.t = 0.4;
    this.tr.look();
    let sight = false;
    for (const u of this.units) {
      const d = Math.hypot(u.position.x - p.x, u.position.z - p.z);
      if (u.dead) continue;
      if (d < 75) {
        v.set(p.x - u.position.x, p.y - u.position.y, p.z - u.position.z).normalize();
        const o = u.position.clone();
        o.y += 1.6;
        if (d < 14 || !g.physics.raycast(o, v, d - 2, SOLID)) sight = true;
      }
      if (d > 340 || (d > 230 && this.tr.hidden(u.position.x, u.position.z, d) && spd > 12)) {
        u.remove();
      }
    }
    this.unseen = sight ? 0 : this.unseen + 0.4;
    if (this.unseen > (near < 160 ? 18 : 10)) {
      this.heat = Math.max(0, this.heat - 0.4 * 0.05);
      this.emit();
    }
    if (!this.level) return;
    const live = this.units.filter((u) => !u.dead && !u.gone);
    if (live.length < this.level && (this.spawnT -= 0.4) <= 0) {
      this.spawnT = 3;
      const post = g.world.anchor('police_post', 620, -255);
      const dp = Math.hypot(post.x - p.x, post.z - p.z);
      let u: Car | null = null;
      if (dp < 260 && dp > 25) {
        const n = g.world.nearestRoad(post.x, post.z, 60, 4.4);
        if (n && !this.x.list.some((c) => Math.hypot(c.position.x - n.road.p[n.k], c.position.z - n.road.p[n.k + 2]) < 7)) {
          const q = n.road.p,
            k = Math.min(n.k, q.length - 6);
          u = new Car(this.x, 'police', { x: q[k], z: q[k + 2], yaw: Math.atan2(q[k + 3] - q[k], q[k + 5] - q[k + 2]) });
        }
      }
      u ??= this.tr.spawnRoad('police', 110, 230, true, p);
      if (u) {
        u.police = true;
        u.setAi({ mode: 'chase', target: this.target });
        this.units.push(u);
      }
    }
    const S: [number, number][] = [
      [0, 5.5],
      [2.6, 1.5],
      [-2.6, 1.5],
    ];
    live
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .forEach((u, i) => {
        if (u.brain) u.brain.slot = this.x.player && Math.hypot(u.position.x - p.x, u.position.z - p.z) < 30 ? S[i % 3] : null;
      });
  }
  private async bust() {
    const g = this.x.g,
      off = this.off;
    this.busy = true;
    this.hold = 0;
    g.emit('busted', {});
    g.ui.banner('Busted|دستگیر شدی', ['The police are taking you in', 'پولیس ترا به پوسته می‌برد'], 'fail');
    await g.ui.fade(1, 0.8);
    if (off !== this.off) {
      /* a mission has begun meanwhile, or he went down: that takes him elsewhere */ this.busy = false;
      if (g.player.state === 'dead') void g.ui.fade(0, 0.4);
      return;
    }
    const post = g.world.anchor('police_post', 620, -255);
    if (this.x.player) {
      this.x.player.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      g.vehicles.exit();
    }
    for (const u of this.units) if (!u.gone) u.remove();
    this.units = [];
    this.heat = 0;
    this.level = 0;
    g.emit('wanted', { level: 0 });
    g.player.respawn(post.x + Math.sin(post.yaw) * 3, post.z + Math.cos(post.yaw) * 3, post.yaw);
    await g.ui.fade(0, 0.8);
    this.busy = false;
  }
}
export const DRIVERS: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man'];
