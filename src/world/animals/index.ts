import type { Pair } from '../../core/read';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, System } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { Hands } from '../../game/life/hands';
import { shape } from '../../actors/animals';
import { rel, vehicles } from '../../actors/shared';
import { Chase, alarm, banged, heard, listen, passing } from './chase';
import { Beast, crowd, pace, tame, type Crowd } from './crowd';
import type { Clip } from './clips';
import { load, strawFloor, type Load } from './loads';
import { COATS, WINTER, type Beastly } from './model';
import { poultry, type Poultry } from './poultry';
import { Small } from './small';
import { tileKey } from '../valley/format';
import { plots, type Plot } from '../valley/plots';
import { Wild } from './wild';
import { here } from '../../city';
type P2 = { x: number; z: number };
const TAU = Math.PI * 2,
  turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
  sm = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  rnd = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Houses of the valleys are numbered tile * HUT + n, those of the town below HUT. */ const HUT = 1e5;
/** Beast with what it needs to walk about by itself. */
interface Head {
  b: Beast;
  v: number;
  sx: number;
  sz: number;
  st: number;
  still: Clip;
  fear: number;
  o?: THREE.Mesh;
  peg?: P2 & { y: number };
  mate?: Head;
  rope?: boolean;
  /** seconds it hurries after a shot */ haste?: number;
  /** where the fright came from */ ax: number;
  az: number;
  /** seconds it still stands with its head up */ watch: number;
  /** place it walks to inside its yard */ to?: P2;
  run?: Chase;
  /** a yard dog's temper: seconds it still knows this visitor, barks left, time to the next */ knows?: number;
  barks?: number;
  wait?: number;
}
/** Where a hand strokes: z and height on top of the neck, the same at the shoulders, and how far to the side, in metres of the model. */ const PAT: Partial<
    Record<Beastly, [[number, number], [number, number], number]>
  > = {
    dog: [[0.3, 0.8], [0.13, 0.695], 0.03],
    cat: [[0.14, 0.33], [0.0, 0.3], 0.015],
    donkey: [[0.48, 1.175], [0.2, 1.035], 0.045],
    cow: [[0.6, 1.11], [0.28, 1.12], 0.06],
    goat: [[0.35, 0.82], [0.16, 0.7], 0.035],
    horse: [[0.63, 1.528], [0.25, 1.325], 0.05],
  },
  _down = new THREE.Vector3(0, -1, 0);
/** Half the room it needs beside others, metres. */ const FAT: Partial<Record<Beastly, number>> = { cow: 0.72, donkey: 0.62, horse: 0.75 };
const head = (b: Beast): Head => ({ b, v: 0, sx: 0, sz: 0, st: Math.random() * 20, still: 'graze', fear: 0, ax: 0, az: 0, watch: 0 });

class Zoo {
  c: Crowd;
  small: Small;
  fowl: Poultry;
  private hens = new Map<number, ReturnType<Poultry['flock']>>();
  flocks: Flock[] = [];
  trains: Train[] = [];
  team: Team | null = null;
  wild: Wild;
  tied: Head[] = [];
  private yards = new Map<number, Head[]>();
  /** houses of the loaded valley tiles, by tile */ private huts = new Map<number, Plot[]>();
  private tried = new Map<number, number>();
  private scan = 1;
  private trainT = 4;
  /** seconds until another man with donkeys, another pair of oxen may come */ private rest = { train: 0, team: 0 };
  private shops: P2[] = [];
  private ropes!: THREE.InstancedMesh;
  private pet: Head | null = null;
  private petT = 0;
  private dust!: Dust;
  private near: number[] = [];
  constructor(public g: Game) {
    this.c = crowd(g);
    this.small = new Small(g);
    this.fowl = poultry(g);
    this.wild = new Wild(this);
    /* feet that run raise the same dust, on dry earth */ g.on('footstep', ({ pos, run, surface }) => {
      if (
        !run ||
        surface !== 'dirt' ||
        g.sky.wet > 0.25 ||
        this.snow > 0.05 ||
        Math.hypot(pos.x - g.camera.position.x, pos.z - g.camera.position.z) > 45 ||
        Math.abs(pos.y - g.world.heightAt(pos.x, pos.z)) > 0.3 ||
        /* the bank of a stream is damp */ [0, 1, 2, 3].some((k) => g.world.wetAt(pos.x + 4 * Math.sin(k * 1.571), pos.z + 4 * Math.cos(k * 1.571)) > 0.2)
      )
        return;
      for (let i = 0; i < 2; i++) this.dust?.puff(pos.x, pos.y, pos.z, 0.6, 2);
    });
  }
  /** Game hour, 0..24. */ get hour() {
    return (this.g.sky as unknown as { time: number }).time;
  }
  /** A mission runs: no beasts on the roads and none that work beside them. */ get story() {
    return typeof this.g.missions?.active === 'string';
  }
  /** Beasts are kept here: fields close by, and neither the bazaar nor a main road. */
  private farm(x: number, z: number) {
    const w = this.g.world,
      rows = (w as unknown as { shops?: P2[] }).shops ?? [];
    /* the shop rows arrive with the town */ if (this.shops.length < rows.length || !this.shops.length)
      this.shops = [...rows, ...w.buildings.filter((b) => b.k === 'shop').map((b) => ({ x: b.p[0], z: b.p[1] }))];
    let n = 0;
    for (let k = 0; k < 16; k++) if (w.fieldAt(x + Math.cos(k * 0.785) * (k < 8 ? 25 : 45), z + Math.sin(k * 0.785) * (k < 8 ? 25 : 45)) > 0.4) n++;
    if (n < 3 || w.nearestRoad(x, z, 26, 7)) return false;
    return !this.shops.some((q) => Math.hypot(q.x - x, q.z - z) < 60);
  }
  init() {
    const g = this.g;
    listen(g);
    g.on('valley:enter', ({ i, k }) => {
      this.huts.set(tileKey(i, k), plots(g.world, i, k));
    });
    g.on('valley:leave', ({ i, k }) => {
      const t = tileKey(i, k);
      this.huts.delete(t);
      this.tried.delete(t);
      this.flocks = this.flocks.filter((f) => {
        if (f.tile !== t) return true;
        f.clear();
        return false;
      });
    });
    this.dust = new Dust(g);
    this.ropes = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.007, 0.007, 1, 5, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xa8956c, roughness: 1 }),
      8 * 24,
    );
    this.ropes.count = 0;
    this.ropes.frustumCulled = false;
    this.ropes.name = 'tethers';
    g.scene.add(this.ropes);
    this.plan();
    const self = this;
    g.interact.add({
      id: 'animal_pat',
      pos: () => {
        const b = self.pet?.b;
        return b ? _p.set(b.x + Math.sin(b.yaw) * 0.4, b.y + 0.6, b.z + Math.cos(b.yaw) * 0.4) : _p.set(0, -1e4, 0);
      },
      r: 1.9,
      get label(): Pair {
        const k = self.pet?.b.kind;
        return k === 'dog'
          ? ['Stroke the dog', 'سگ را نوازش کن']
          : k === 'cat'
            ? ['Stroke the cat', 'پشک را نوازش کن']
            : k === 'cow'
              ? ['Stroke the cow', 'گاو را نوازش کن']
              : k === 'goat'
                ? ['Scratch the goat', 'بز را بخار']
                : k === 'horse'
                  ? ['Stroke the horse', 'اسپ را نوازش کن']
                  : ['Stroke the donkey', 'خر را نوازش کن'];
      },
      priority: 0.02,
      enabled: () => !!self.pet && self.petT <= 0 && g.player.state === 'foot',
      run: () => self.stroke(),
    });
  }
  private patting: { h: Head; t: number; side: number; low: boolean; pose: (r: Rig, dt: number) => void; hands: Hands } | null = null;
  /** The hero steps beside the neck and strokes from there down to the shoulders, twice. */
  private stroke() {
    const h = this.pet,
      g = this.g,
      P = g.player as unknown as Hero;
    if (!h || this.patting || P.pose) return;
    const b = h.b,
      small = b.kind === 'dog' || b.kind === 'cat';
    this.petT = 6.5;
    if (h.still !== 'lie' && h.still !== 'sleep') h.still = small ? 'sit' : 'idle';
    h.st = 8;
    h.to = undefined;
    h.watch = 0;
    g.audio.play(small ? 'cloth' : 'snort', { pos: new THREE.Vector3(b.x, b.y + 1, b.z), vol: 0.6 });
    const side = Math.sign((P.position.x - b.x) * Math.cos(b.yaw) - (P.position.z - b.z) * Math.sin(b.yaw)) || 1,
      hands = new Hands(),
      pat = {
        h,
        t: 0,
        side,
        low: false,
        hands,
        pose: (r: Rig, dt: number) => {
          const k = PAT[b.kind];
          if (k && pat.t > 0.5 && pat.t < 5.4) {
            const c = ((pat.t - 0.5) % 2.45) / 2.45,
              u = c < 0.68 ? sm(0, 0.68, c) : 1 - sm(0.68, 1, c),
              up = c > 0.68 ? 0.07 * Math.sin(((c - 0.68) / 0.32) * Math.PI) : 0;
            this.on(b, 'neck2', _a.set(side * k[2], k[0][1] - k[2] * 0.4, k[0][0]));
            this.on(b, 'chest', _b.set(side * k[2], k[1][1] - k[2] * 0.4, k[1][0]));
            _a.lerp(_b, u);
            _a.y += 0.012 + up * (small ? 0.6 : 1);
            pat.low = _a.y - P.position.y < 0.62;
            hands.world(1, _a, { grip: 0.14, n: _down, quick: 9 });
            if (pat.low) hands.crouch(1);
            hands.look = pat.low ? 0.5 : 0.25;
          }
          hands.apply(r, dt);
        },
      };
    this.patting = pat;
    P.pose = pat.pose;
  }
  private patUpdate(dt: number) {
    const p = this.patting;
    if (!p) return;
    const P = this.g.player as unknown as Hero,
      b = p.h.b,
      k = PAT[b.kind]!;
    p.t += dt;
    p.h.st = Math.max(p.h.st, 1);
    p.h.to = undefined;
    const s = Math.sin(b.yaw),
      c = Math.cos(b.yaw),
      z = (k[0][0] * 0.45 + k[1][0] * 0.55) * b.scale,
      out = (b.kind === 'cow' || b.kind === 'horse' || b.kind === 'donkey' ? 0.56 : 0.46) * p.side;
    const go = p.t < 5.6 && P.resist < 0.35 && P.state === 'foot';
    if (!go && p.t < 5.6) p.t = 5.6;
    P.guide = go ? { x: b.x + s * z + c * out, z: b.z + c * z - s * out, yaw: Math.atan2(-c * p.side, s * p.side), hand: null, side: 1 } : null;
    if (p.t > 6.3) {
      if (P.pose === p.pose) P.pose = null;
      this.patting = null;
    }
  }
  // ---- flocks: real roads out of the village in the morning, a slope to graze on, and home before sunset
  private plan() {
    const w = this.g.world,
      R = rnd(4711),
      homes = w.buildings.filter((b) => b.k === 'mud'),
      out: Flock[] = [];
    for (let i = 0; i < 900 && out.length < 3; i++) {
      const b = homes[Math.floor(R() * homes.length)];
      if (!b) break;
      const hx = b.p[0],
        hz = b.p[1];
      if (Math.abs(hx) > 1750 || Math.abs(hz) > 1750 || !this.farm(hx, hz) || out.some((f) => Math.hypot(f.path[0].x - hx, f.path[0].z - hz) < 700))
        continue;
      const p = this.pasture(hx, hz, R);
      if (p) out.push(new Flock(this, p, out.length === 0 ? 34 : 14 + Math.floor(R() * 10), Math.floor(R() * 1e6)));
    }
    this.flocks = out;
  }
  /** One house of a loaded valley tile at a time, until its tile has a flock or nobody there keeps one. */
  private search() {
    for (const [t, H] of this.huts) {
      const n = this.tried.get(t) ?? 0;
      if (n >= Math.min(40, H.length)) continue;
      this.tried.set(t, n + 1);
      const R = rnd(1 + t * 40 + n),
        p = H[Math.floor(R() * H.length)].p;
      if (this.flocks.some((f) => Math.hypot(f.path[0].x - p[0], f.path[0].z - p[1]) < 1000)) return;
      const way = this.farm(p[0], p[1]) && this.pasture(p[0], p[1], R);
      if (way) {
        const f = new Flock(this, way, 12 + Math.floor(R() * 12), Math.floor(R() * 1e6));
        f.tile = t;
        this.flocks.push(f);
        this.tried.set(t, 40);
      }
      return;
    }
  }
  /** From the road at a house to a dry slope where a flock can graze. */
  private pasture(hx: number, hz: number, R: () => number): P2[] | null {
    const w = this.g.world,
      free = (x: number, z: number) => w.fieldAt(x, z) < 0.35 && w.wetAt(x, z) < 0.15 && w.slopeAt(x, z) < 0.5 && w.roadAt(x, z) < 0.15,
      q = w.nearestRoad(hx, hz, 30);
    if (!q) return null;
    const h0 = { x: q.road.p[q.k], z: q.road.p[q.k + 2] };
    for (let j = 0; j < 14; j++) {
      const a = R() * TAU,
        r = 130 + R() * 150,
        x = hx + Math.cos(a) * r,
        z = hz + Math.sin(a) * r,
        sl = w.slopeAt(x, z);
      if (sl < 0.05 || sl > 0.34 || w.urbanAt(x, z) > 0.12 || !w.isClear(x, z, 40) || w.tracks.some((t) => t.within(x, z, 350))) continue;
      let ok = true;
      for (let k = 0; k < 14 && ok; k++) {
        const e = (k / 14) * TAU,
          d = k % 2 ? 11 : 6;
        ok = free(x + Math.cos(e) * d, z + Math.sin(e) * d) && !this.busy(x + Math.cos(e) * d, z + Math.sin(e) * d, 1.5);
      }
      if (!ok) continue;
      const n = w.nearestRoad(x, z, 90);
      if (!n || n.dist < 13 + n.road.w / 2) continue;
      /* they graze beside the road, never on it */ const e0 = { x: n.road.p[n.k], z: n.road.p[n.k + 2] };
      const L = Math.hypot(e0.x - x, e0.z - z);
      for (let t = 0; t <= L && ok; t += 3) {
        const X = e0.x + ((x - e0.x) * t) / L,
          Z = e0.z + ((z - e0.z) * t) / L;
        ok = w.wetAt(X, Z) < 0.5 && w.fieldAt(X, Z) < 0.6 && !this.busy(X, Z, 1.2) && w.slopeAt(X, Z) < 0.6;
      }
      if (ok) return [h0, e0, { x, z }];
    }
    return null;
  }
  /** 0 bare ground .. 1 deep snow */ get snow() {
    return (this.g.sky as unknown as { lie?: number }).lie ?? 0;
  }
  /** Seconds after a start, a teleport or a time skip in which animals may simply be there. */
  fresh = 3;
  private lx = 1e9;
  private lz = 0;
  private lh = -1;
  /** In the camera's view, walls not counted. */
  inView(x: number, z: number, r: number) {
    const c = this.g.camera;
    _f.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    _o.center.set(x, this.g.world.heightAt(x, z) + 1, z);
    _o.radius = r;
    return _f.intersectsSphere(_o);
  }
  /** Nobody would notice it come or go: far away, or out of view and not right beside the camera. */
  hidden(x: number, z: number, r: number, near = 40) {
    const c = this.g.camera.position,
      d = Math.hypot(x - c.x, z - c.z);
    return d > 200 + r || (d > near && !this.inView(x, z, r));
  }
  private isBusy = (x: number, z: number, r: number) => this.busy(x, z, r);
  busy(x: number, z: number, r: number) {
    const a = (this.g.npcs as unknown as { ambient?: { busyAt?(x: number, z: number, r: number): boolean } }).ambient;
    return a?.busyAt ? a.busyAt(x, z, r) : false;
  }
  /** Steps out of the way of cars and people; true when frightened. */
  shy(h: Head, dt: number, soft: number) {
    const b = h.b,
      g = this.g,
      P = g.player.position;
    let hit = false;
    if (typeof P?.x === 'number') {
      const dx = b.x - P.x,
        dz = b.z - P.z,
        d = Math.hypot(dx, dz),
        sp = Math.hypot(g.player.velocity?.x ?? 0, g.player.velocity?.z ?? 0),
        r = soft * (sp > 2.5 ? 1.8 : 1);
      if (d < r && d > 1e-3) {
        const k = (r - d) * dt * (sp > 2.5 ? 2.6 : 1.4);
        b.x += (dx / d) * k;
        b.z += (dz / d) * k;
        hit = d < r * 0.75 && sp > 0.4;
        if (hit) {
          h.ax = P.x;
          h.az = P.z;
        }
      }
    }
    if (b.kind !== 'dog')
      for (const { position: q } of tame) {
        /* they know a wolf when they smell one */ const d = Math.hypot(b.x - q.x, b.z - q.z);
        if (d > 9) continue;
        h.ax = q.x;
        h.az = q.z;
        h.watch = Math.max(h.watch, 1.5);
        if (d < 4.5 && b.kind !== 'cow') hit = true;
      }
    for (const v of vehicles(g)) {
      if (Math.abs(v.position.x - b.x) > 16 || Math.abs(v.position.z - b.z) > 16) continue;
      const q = rel(v, b.x, b.z),
        f = q.f * (v.speed < 0 ? -1 : 1),
        s = Math.sign(q.l) || 1,
        side = q.hw + 0.55 - Math.abs(q.l);
      if (side > 0 && f < q.hl + 0.5 && f > -q.hl - 0.4) {
        const k = Math.min(side, 3.4 * dt + 0.02);
        b.x += Math.cos(v.yaw) * s * k;
        b.z -= Math.sin(v.yaw) * s * k;
        hit = true;
        h.ax = v.position.x;
        h.az = v.position.z;
      } else if (Math.abs(v.speed) > 1 && f > 0 && f < 10 && side > -0.8) {
        b.x += Math.cos(v.yaw) * s * 1.6 * dt;
        b.z -= Math.sin(v.yaw) * s * 1.6 * dt;
        hit = true;
        h.ax = v.position.x;
        h.az = v.position.z;
      }
    }
    return hit;
  }
  /** Heads come up for a horn, a car that comes close, or somebody running; each a little later than its neighbour. */
  wary(h: Head, dt: number) {
    const g = this.g,
      b = h.b;
    h.watch -= dt;
    if (h.watch > 0 || b.dist > 70 || Math.random() > dt * 2.2) return;
    const P = g.player.position,
      sp = Math.hypot(g.player.velocity?.x ?? 0, g.player.velocity?.z ?? 0);
    if (heard(g, b.x, b.z, 45) < 2) {
      h.watch = 2.5 + Math.random() * 3;
      h.ax = alarm.x;
      h.az = alarm.z;
    } else if (sp > 3.5 && Math.hypot(P.x - b.x, P.z - b.z) < 14) {
      h.ax = P.x;
      h.az = P.z;
      h.watch = 1.5 + Math.random() * 2.5;
      return;
    }
    const v = passing(g, b.x, b.z, h.watch > 0 ? 45 : 17, h.watch > 0 ? 0 : 3.5);
    if (v) {
      h.ax = v.position.x;
      h.az = v.position.z;
      h.watch = Math.max(h.watch, 1.5 + Math.random() * 2);
    }
  }
  /** Turns the head to what it watches. */
  stare(b: Beast, h: Head) {
    b.lookTo = clamp(turn(Math.atan2(h.ax - b.x, h.az - b.z) - b.yaw), -1, 1);
  }
  /** One step on its own feet towards a place; the speed it has now is kept in the head. */
  go(h: Head, x: number, z: number, want: number, dt: number, quick = 3) {
    const b = h.b,
      dx = x - b.x,
      dz = z - b.z;
    h.v += (want - h.v) * (1 - Math.exp(-quick * dt));
    if (h.v < 0.06 && !want) {
      h.v = 0;
      return;
    }
    if (Math.hypot(dx, dz) > 0.05) b.yaw += clamp(turn(Math.atan2(dx, dz) - b.yaw), -quick * dt, quick * dt);
    const nx = b.x + Math.sin(b.yaw) * h.v * dt,
      nz = b.z + Math.cos(b.yaw) * h.v * dt;
    if (this.busy(nx + Math.sin(b.yaw) * 0.3, nz + Math.cos(b.yaw) * 0.3, 0.2)) {
      h.v *= 0.4;
      h.to = undefined;
      b.yaw += 2 * dt;
    } else {
      b.x = nx;
      b.z = nz;
    }
  }
  /** On the ground, along the slope. */
  seat(b: Beast, dt: number, len = 0.35) {
    const w = this.g.world,
      gy = w.floorAt(b.x, b.z, b.y || 1e9),
      sx = Math.sin(b.yaw) * len,
      sz = Math.cos(b.yaw) * len;
    b.y = dt && Math.abs(gy - b.y) < 2 ? b.y + (gy - b.y) * (1 - Math.exp(-14 * dt)) : gy;
    const e = 1 - Math.exp(-6 * dt),
      pt = Math.atan2(w.heightAt(b.x + sx, b.z + sz) - w.heightAt(b.x - sx, b.z - sz), 2 * len);
    b.pitch += (pt - b.pitch) * (dt ? e : 1);
  }
  glance(b: Beast, r: number) {
    const P = this.g.player.position;
    if (typeof P?.x !== 'number') {
      b.lookTo = 0;
      return;
    }
    const d = Math.hypot(P.x - b.x, P.z - b.z),
      a = turn(Math.atan2(P.x - b.x, P.z - b.z) - b.yaw);
    b.lookTo = d < r && Math.abs(a) < 2 && b.clip !== 'graze' && b.clip !== 'sleep' && b.clip !== 'drink' ? clamp(a, -1, 1) : 0;
  }
  // ---- yards: cows, goats and donkeys tied behind farmhouses by day, in the stable at night; a dog in the shade
  private fillYards(P: THREE.Vector3) {
    const g = this.g,
      w = g.world,
      B = w.buildings,
      at = (i: number): Plot | undefined => (i < HUT ? B[i] : this.huts.get(Math.floor(i / HUT))?.[i % HUT]),
      hr = this.hour,
      night = hr < 5.3 || hr > 20,
      seldom = (x: number, z: number) => this.fresh > 0 || this.hidden(x, z, 3, 25);
    for (const [i, l] of this.yards) {
      const p = at(i)?.p;
      const away = (l[0].b.kind !== 'dog' && night) || (l[0].o && (this.story || hr < 7 || hr > 18));
      if (!p || Math.hypot(p[0] - P.x, p[1] - P.z) > 125 || (away && l.every((h) => seldom(h.b.x, h.b.z)))) {
        for (const h of l) {
          this.c.drop(h.b);
          h.o?.removeFromParent();
          this.tied.splice(this.tied.indexOf(h), 1);
        }
        this.yards.delete(i);
        const f = this.hens.get(i);
        if (f) {
          this.fowl.drop(f);
          this.hens.delete(i);
        }
      }
    }
    if (this.near.length === 0) {
      for (let i = 0; i < B.length; i++) {
        const p = B[i].p;
        if (Math.abs(p[0] - P.x) < 95 && Math.abs(p[1] - P.z) < 95) this.near.push(i);
      }
      for (const [t, H] of this.huts)
        H.forEach((h, n) => {
          if (Math.abs(h.p[0] - P.x) < 95 && Math.abs(h.p[1] - P.z) < 95) this.near.push(t * HUT + n);
        });
    }
    const cap = 7;
    for (let t = 0; t < 14 && this.near.length; t++) {
      const i = this.near.pop()!,
        q = at(i);
      if (!q || this.yards.has(i) || this.tied.length >= cap || (q.k !== 'mud' && w.urbanAt(q.p[0], q.p[1]) < 0.45)) continue;
      const town = q.k !== 'mud';
      const s = (q.s * 7919) % 1;
      if (s > (town ? 0.03 : 0.16)) continue;
      const dog = !town && s >= 0.115 && s < 0.145;
      /* in town only a loaded donkey that waits for its man, and only one */ if (
        town ? this.story || hr < 8 || hr > 17 || this.tied.some((h) => h.o) : (night && !dog) || !this.farm(q.p[0], q.p[1])
      )
        continue;
      const p = q.p;
      let A = 0;
      for (let k = 0; k < p.length; k += 2) {
        const e = (k + 2) % p.length;
        A += p[k] * p[e + 1] - p[e] * p[k + 1];
      }
      const sg = A > 0 ? 1 : -1;
      let best: (P2 & { nx: number; nz: number }) | null = null,
        bl = 0;
      for (let k = 0; k < p.length; k += 2) {
        const e = (k + 2) % p.length,
          ex = p[e] - p[k],
          ez = p[e + 1] - p[k + 1],
          l = Math.hypot(ex, ez);
        if (l < 3.5 || l < bl) continue;
        const nx = (ez / l) * sg,
          nz = (-ex / l) * sg,
          x = (p[k] + p[e]) / 2 + nx * 2.1,
          z = (p[k + 1] + p[e + 1]) / 2 + nz * 2.1;
        if (
          this.busy(x, z, 1.1) ||
          this.busy(x + nx * 1.4, z + nz * 1.4, 0.8) ||
          w.slopeAt(x, z) > 0.25 ||
          w.fieldAt(x, z) > 0.4 ||
          w.wetAt(x, z) > 0.2 ||
          w.roadAt(x, z) > 0.3 ||
          !w.isClear(x, z, 2)
        )
          continue;
        const r = w.nearestRoad(x, z, 14);
        if (r && r.dist < r.road.w / 2 + (town ? 2 : 4.5)) continue;
        bl = l;
        best = { x, z, nx, nz };
      }
      if (!best || (Math.hypot(best.x - P.x, best.z - P.z) < 70 && !seldom(best.x, best.z))) continue;
      const l: Head[] = [],
        R = rnd(1 + Math.floor(q.s * 1e6)),
        add = (k: Beastly, off: number, out: number, scale: number, rope: boolean) => {
          const b = this.c.add(k, COATS[k][Math.floor(R() * COATS[k].length)]);
          b.x = best!.x + best!.nz * off + best!.nx * out;
          b.z = best!.z - best!.nx * off + best!.nz * out;
          b.scale = scale;
          b.yaw = Math.atan2(best!.nz, -best!.nx) + (R() - 0.5) * 1.1 + (R() < 0.5 ? Math.PI : 0);
          const h = head(b);
          h.st = R() * 14;
          h.still = k === 'dog' || k === 'cat' ? 'sit' : R() < 0.4 ? 'chew' : R() < 0.5 ? 'lie' : 'idle';
          h.rope = rope;
          const pt = { x: b.x + Math.sin(b.yaw) * 1.25 * scale, z: b.z + Math.cos(b.yaw) * 1.25 * scale, y: 0 };
          pt.y = w.heightAt(pt.x, pt.z);
          h.peg = pt;
          b.clip = b.prev = h.still;
          this.seat(b, 0);
          l.push(h);
          this.tied.push(h);
          return h;
        };
      if (town) {
        const d = add('donkey', 0, 0.2, 0.95 + R() * 0.1, true);
        d.still = 'idle';
        d.o = load((['cans', 'bags', 'bale', 'sheaf', 'saddle'] as const)[Math.floor(R() * 5)]);
        d.o.matrixAutoUpdate = false;
        g.scene.add(d.o);
        g.engine.adopt(d.o);
      } else if (s < 0.04) {
        const c = add('cow', 0, 0.2, 0.94 + R() * 0.1, true);
        if (R() < 0.55) {
          const y = add('cow', 1.9, 0.3, 0.55, false);
          y.b.coat = c.b.coat;
        }
      } else if (s < 0.07) add('donkey', 0, 0, 0.95 + R() * 0.1, true);
      else if (s < 0.1) {
        add('goat', -0.8, 0, 1, true);
        add('goat', 0.9, 0.3, 0.9, false);
        if (R() < 0.6) add('goat', 1.9, 0.1, 0.55, false);
      } else if (s < 0.115) {
        add('sheep', -0.6, 0, 1, true);
        add('sheep', 0.7, 0.2, 0.95, true);
      } else if (dog) add('dog', 0, -0.3, 1.02, false);
      else add('cat', 0, -1.2, 1, false);
      const u = (q.s * 104729) % 1;
      if (!town && !night && u < 0.5 && this.fowl.list.length < 10)
        this.hens.set(
          i,
          this.fowl.flock(best.x + best.nz * 1.2, best.z - best.nx * 1.2, 2.6, u * 2, {
            x: best.x - best.nx * 1.72 + best.nz * 1.6,
            z: best.z - best.nz * 1.72 - best.nx * 1.6,
            dx: best.nz,
            dz: -best.nx,
          }),
        );
      this.yards.set(i, l);
    }
  }
  private yard(h: Head, dt: number) {
    const b = h.b;
    if (this.patting?.h === h) {
      b.rate = 1;
      h.v = 0;
      b.play(h.still, 0.5);
      b.lookTo = 0.25 * this.patting.side;
      this.seat(b, dt, 0.45 * b.scale);
      return;
    }
    if (b.dist > 90 && Math.random() > 0.3) return;
    h.st -= dt;
    const hr = this.hour,
      night = hr < 5.3 || hr > 20;
    if (h.st < 0) {
      h.st = 7 + Math.random() * 16;
      const r = Math.random();
      h.still = h.o
        ? Math.random() < 0.7
          ? 'idle'
          : 'chew'
        : b.kind === 'dog' || b.kind === 'cat'
          ? (hr > 10 && hr < 17) || night
            ? r < 0.6
              ? 'sleep'
              : 'lie'
            : r < 0.35
              ? 'sit'
              : r < 0.6
                ? 'lie'
                : r < 0.75
                  ? 'scratch'
                  : r < 0.82
                    ? 'shake'
                    : 'idle'
          : night
            ? r < 0.7
              ? 'sleep'
              : 'lie'
            : r < 0.3
              ? 'chew'
              : r < 0.55
                ? 'graze'
                : r < 0.7
                  ? b.kind === 'donkey'
                    ? 'kick'
                    : 'lie'
                  : r < 0.78
                    ? 'shake'
                    : 'idle';
      if (h.still === 'lie' || h.still === 'sleep') h.st += 45 + Math.random() * 60;
      /* they do not get up every minute */ if (h.still === 'shake') h.st = 1.2;
      if (h.still === 'kick') h.st = 2.8;
    }
    const dog = b.kind === 'dog';
    if (dog && !night) {
      h.run ??= new Chase();
      if (h.run.step(this.g, dt, b.x, b.z, h.peg!)) {
        this.go(h, h.run.x, h.run.z, h.run.speed, dt, 5);
        this.shy(h, dt, 0.9);
        pace(b, this.c.info('dog'), h.v, 'alert');
        this.seat(b, dt, 0.3);
        return;
      }
    }
    // The dog of the house gets up and barks when somebody comes to its yard, louder at night. It stays where it is, and after a while it knows the visitor.
    if (dog) {
      const q = this.g.player.position,
        d = Math.hypot(q.x - b.x, q.z - b.z),
        near = d < (night ? 13 : 8);
      h.knows = Math.max(0, (h.knows ?? 0) - dt);
      if (near && !h.knows) {
        h.knows = 150;
        h.barks = night ? 7 : 4;
        h.wait = 0.3;
      }
      if (near && h.barks) {
        h.still = 'idle';
        h.st = 4;
        h.watch = 1;
        h.ax = q.x;
        h.az = q.z;
        const e = turn(Math.atan2(q.x - b.x, q.z - b.z) - b.yaw);
        if (Math.abs(e) > 0.5) b.yaw += clamp(e, -3 * dt, 3 * dt);
        if ((h.wait = (h.wait ?? 0) - dt) < 0) {
          h.barks--;
          h.wait = 0.5 + Math.random() * 0.9;
          this.g.audio.play('dog', { pos: new THREE.Vector3(b.x, b.y + 0.6, b.z), vol: 0.8, rate: 0.9 + Math.random() * 0.15 });
        }
      }
    }
    // A cat is gone before somebody running reaches it, and comes back later.
    if (b.kind === 'cat') {
      const q = this.g.player,
        dx = b.x - q.position.x,
        dz = b.z - q.position.z,
        l = Math.hypot(dx, dz) || 1;
      if ((l < 5 && Math.hypot(q.velocity?.x ?? 0, q.velocity?.z ?? 0) > 2.5 && h.fear <= 0) || (banged(this.g, b.x, b.z) && h.fear <= 9)) {
        for (const t of [0, 0.7, -0.7, 1.3, -1.3]) {
          const a = Math.atan2(dx, dz) + t,
            x = b.x + Math.sin(a) * 7,
            z = b.z + Math.cos(a) * 7;
          if (!this.busy(x, z, 0.4) && !this.busy((x + b.x) / 2, (z + b.z) / 2, 0.4)) {
            h.fear = 14;
            h.to = { x, z };
            h.still = 'sit';
            h.st = 14;
            break;
          }
        }
      }
      if (h.fear > 0) {
        h.fear -= dt;
        const far = Math.hypot(b.x - h.peg!.x, b.z - h.peg!.z);
        if (!h.to && h.fear < 5 && far > 1.2) {
          h.to = { x: h.peg!.x, z: h.peg!.z };
          h.fear = 5;
        }
        const o = h.to,
          near = o && Math.hypot(o.x - b.x, o.z - b.z) < 0.4;
        if (near) h.to = undefined;
        this.go(h, h.to?.x ?? b.x, h.to?.z ?? b.z, h.to ? (h.fear > 5 ? 5 : 1) : 0, dt, 6);
        pace(b, this.c.info('cat'), h.v, h.fear > 5 ? 'alert' : 'sit');
        this.seat(b, dt, 0.18);
        return;
      }
    }
    // Between two rests they take a few steps, as far as the rope lets them.
    const shot = !h.o && banged(this.g, b.x, b.z);
    if (shot && !h.to) {
      /* off to the other side, as far as the rope goes */ const a = Math.atan2(h.peg!.x - alarm.x, h.peg!.z - alarm.z) + (Math.random() - 0.5),
        q = h.rope ? 1.6 : 2,
        x = h.peg!.x + Math.sin(a) * q,
        z = h.peg!.z + Math.cos(a) * q;
      h.still = 'idle';
      h.st = 6;
      h.haste = 2;
      if (!this.busy(x, z, 0.6 * b.scale)) h.to = { x, z };
    }
    h.haste = Math.max(0, (h.haste ?? 0) - dt);
    if (dog && shot && !h.barks) {
      h.barks = 5;
      h.knows = 0;
    }
    const up = h.still !== 'lie' && h.still !== 'sleep' && h.still !== 'kick';
    if (!h.o && up && !h.to && h.v === 0 && Math.random() < dt * (dog || !h.rope ? 0.06 : 0.035)) {
      const a = Math.random() * TAU,
        q = 0.6 + Math.random() * (h.rope ? 0.7 : 1.3),
        x = h.peg!.x + Math.sin(a) * q,
        z = h.peg!.z + Math.cos(a) * q;
      if (!this.busy(x, z, 0.6 * b.scale) && this.tied.every((o) => o === h || Math.hypot(o.b.x - x, o.b.z - z) > 1)) h.to = { x, z };
    }
    if (h.to && (!up || Math.hypot(h.to.x - b.x, h.to.z - b.z) < 0.35)) h.to = undefined;
    if (h.to || h.v > 0) this.go(h, h.to?.x ?? b.x, h.to?.z ?? b.z, h.to ? (h.haste ? 2.2 : 0.5) : 0, dt, h.haste ? 5 : 1.8);
    this.wary(h, dt);
    if (h.v > 0) pace(b, this.c.info(b.kind), h.v, h.still);
    else {
      const s: Clip = h.watch > 0 && up ? 'alert' : h.still;
      b.rate = 1;
      b.play(s, s === 'lie' || s === 'sleep' || b.clip === 'lie' || b.clip === 'sleep' ? 1.1 : 0.4);
    }
    if (h.watch > 0 && b.clip !== 'sleep') this.stare(b, h);
    else this.glance(b, 5);
    const x = b.x,
      z = b.z;
    this.shy(h, dt, 0.75);
    if (h.peg) {
      const d = Math.hypot(b.x - h.peg.x, b.z - h.peg.z);
      if (d > 2.2) {
        b.x = x;
        b.z = z;
      }
    }
    this.seat(b, dt, 0.45 * b.scale);
  }
  private tethers() {
    let n = 0;
    const M = this.ropes,
      A = _a,
      B = _b;
    for (const h of this.tied) {
      if (!h.rope || !h.peg || h.b.dist > 34 || !h.b.seen) continue;
      if (!this.muzzle(h.b, A)) continue;
      B.set(h.peg.x, h.peg.y + 0.03, h.peg.z);
      const L = Math.max(1.5 * h.b.scale + 0.3, A.distanceTo(B) * 1.02),
        sag = Math.sqrt(Math.max(0, L * L - A.distanceToSquared(B))) * 0.32;
      let px = A.x,
        py = A.y,
        pz = A.z;
      for (let i = 1; i <= 8 && n < 8 * 24; i++) {
        const u = i / 8,
          x = A.x + (B.x - A.x) * u,
          z = A.z + (B.z - A.z) * u,
          y = Math.max(h.peg.y + 0.012, A.y + (B.y - A.y) * u - sag * 4 * u * (1 - u));
        _p.set(x - px, y - py, z - pz);
        const l = _p.length() || 1e-3;
        _q.setFromUnitVectors(UP, _p.divideScalar(l));
        _m.compose(_p.set((x + px) / 2, (y + py) / 2, (z + pz) / 2), _q, _s.set(1, l * 1.05, 1));
        M.setMatrixAt(n++, _m);
        px = x;
        py = y;
        pz = z;
      }
    }
    M.count = n;
    M.visible = n > 0;
    if (n) M.instanceMatrix.needsUpdate = true;
  }
  /** Where the halter sits right now. */
  muzzle(b: Beast, out: THREE.Vector3) {
    const m = this.c.info(b.kind);
    if (!m) return false;
    const bn = m.skel.bones[m.skel.idx.get('head')!];
    return this.on(b, 'head', out.set(bn[2][0] * 0.4 + bn[3][0] * 0.6, bn[2][1] * 0.4 + bn[3][1] * 0.6 - 0.05, bn[2][2] * 0.4 + bn[3][2] * 0.6));
  }
  /** Where a point of the standing body is right now, when it moves with this bone. In: the point in the model; out: in the world. */
  on(b: Beast, bone: string, out: THREE.Vector3) {
    const m = this.c.info(b.kind);
    if (!m) return false;
    const c = m.clips[b.clip],
      N = m.skel.bones.length,
      d = m.boneTex.image.data as unknown as Float32Array,
      o = ((c.row + Math.round(b.t * c.n)) * N * 3 + m.skel.idx.get(bone)! * 3) * 4,
      { x, y, z } = out;
    out
      .set(
        d[o] * x + d[o + 1] * y + d[o + 2] * z + d[o + 3],
        d[o + 4] * x + d[o + 5] * y + d[o + 6] * z + d[o + 7],
        d[o + 8] * x + d[o + 9] * y + d[o + 10] * z + d[o + 11],
      )
      .multiplyScalar(b.scale)
      .applyEuler(_e.set(-b.pitch, b.yaw, b.roll, 'YXZ'));
    out.x += b.x;
    out.y += b.y;
    out.z += b.z;
    return true;
  }
  update(dt: number) {
    const g = this.g,
      P = g.player.position;
    if (dt <= 0 || typeof P?.x !== 'number') return;
    const hr = this.hour,
      skip = Math.abs(hr - this.lh);
    if (Math.hypot(P.x - this.lx, P.z - this.lz) > 60 || (skip > 0.4 && skip < 23.6)) this.fresh = 3;
    else this.fresh -= dt;
    this.lx = P.x;
    this.lz = P.z;
    this.lh = hr;
    this.small.update(dt, P, hr, (x, y, z) => {
      if (Math.random() < 0.25) g.audio.play('bird_sparrow', { pos: new THREE.Vector3(x, y, z), vol: 0.4 });
    });
    this.fowl.update(dt, P, hr, this.isBusy);
    if (here.farmless) {
      this.dust.update(dt);
      return;
    }
    if ((this.scan -= dt) < 0) {
      this.scan = 0.5;
      this.fillYards(P);
      this.search();
    }
    for (const h of this.tied) this.yard(h, dt);
    for (const f of this.flocks) f.update(dt, P, hr);
    this.trainT -= dt;
    this.rest.train -= dt;
    this.rest.team -= dt;
    if (this.trainT < 0) {
      this.trainT = 9;
      if (!this.story && !this.trains.length && this.rest.train < 0 && hr > 6 && hr < 18.8) this.send(P);
      if (!this.story && !this.team && this.rest.team < 0 && hr > 6.8 && hr < 17.5) this.tries = 700;
    }
    if (this.tries > 0) this.yoke(P);
    for (const t of [...this.trains])
      if (!t.update(dt, P) || (this.story && this.fresh > 0)) {
        t.end();
        this.rest.train = 150 + Math.random() * 150;
        this.trains.splice(this.trains.indexOf(t), 1);
      }
    if (this.team && (!this.team.update(dt, P, hr < 6.5 || hr > 18 || this.story) || (this.story && this.fresh > 0))) {
      this.team.end();
      this.rest.team = 240;
      this.team = null;
    }
    this.wild.update(dt, P);
    this.patUpdate(dt);
    this.petT -= dt;
    let best = 1.9;
    this.pet = null;
    for (const h of this.tied) {
      const d = Math.hypot(h.b.x + Math.sin(h.b.yaw) * 0.4 - P.x, h.b.z + Math.cos(h.b.yaw) * 0.4 - P.z);
      if (d < best && h.b.kind !== 'sheep') {
        best = d;
        this.pet = h;
      }
    }
    this.dust.update(dt);
  }
  puff(x: number, y: number, z: number, k: number) {
    this.dust.puff(x, y, z, k);
  }
  /** spots still to be tried for a threshing floor: some in each picture, for all at once are a jerk where there are no fields */ private tries = 0;
  /** A flat bare place beside the fields, as threshing floors are. */
  private yoke(P: THREE.Vector3) {
    const w = this.g.world,
      bare = (x: number, z: number) => w.fieldAt(x, z) < 0.3 && w.wetAt(x, z) < 0.15 && w.roadAt(x, z) < 0.2 && w.slopeAt(x, z) < 0.16 && !this.busy(x, z, 1);
    if (this.story || this.team) this.tries = 0;
    for (let i = 0; i < 30 && this.tries > 0; i++, this.tries--) {
      const a = Math.random() * TAU,
        r = 42 + Math.random() * 90,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r;
      let ok = true,
        crop = false;
      for (let k = 0; k < 12 && !crop; k++) crop = w.fieldAt(x + Math.sin((k / 12) * TAU) * 22, z + Math.cos((k / 12) * TAU) * 22) > 0.5;
      if (!crop || !bare(x, z) || w.urbanAt(x, z) > 0.5 || !w.isClear(x, z, 6) || w.nearestRoad(x, z, 7) || (this.fresh <= 0 && !this.hidden(x, z, 6, 25))) continue;
      for (let k = 0; k < 12 && ok; k++) {
        const e = (k / 12) * TAU,
          s = Math.sin(e),
          c = Math.cos(e);
        ok = bare(x + s * 5, z + c * 5) && bare(x + s * 2.6, z + c * 2.6);
      }
      if (ok) {
        this.team = new Team(this, { x, z });
        this.tries = 0;
        return;
      }
    }
  }
  /** Loaded donkeys with their man, on a real road that passes near the player. */
  private send(P: THREE.Vector3) {
    const w = this.g.world;
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * TAU,
        r = 85 + Math.random() * 45,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r,
        q = w.nearestRoad(x, z, 25),
        e = w.nearestRoad(P.x - Math.cos(a) * 190, P.z - Math.sin(a) * 190, 60);
      if (!q || !e) continue;
      const s = _a.set(q.road.p[q.k], 0, q.road.p[q.k + 2]),
        t = _b.set(e.road.p[e.k], 0, e.road.p[e.k + 2]);
      if (this.fresh <= 0 && !this.hidden(s.x, s.z, 13)) continue;
      const p = this.g.vehicles.route(s.clone().setY(w.heightAt(s.x, s.z)), t.clone().setY(w.heightAt(t.x, t.z)));
      if (!Array.isArray(p) || p.length < 6) continue;
      /* not through the bazaar */ if (p.some(([x, z]) => w.urbanAt(x, z) > 0.5 && w.nearestRoad(x, z, 4, 7))) continue;
      this.trains.push(new Train(this, p, q.road.w, this.trains.length ? !this.trains[0].ride : Math.random() < 0.5));
      return;
    }
  }
  late(dt: number) {
    {
      const y = this.g.sky as unknown as { snow?: number; look?: { cold?: number } };
      WINTER.uCold.value = sm(0.3, 0.8, y.look?.cold ?? 0);
      WINTER.uFlakes.value += (Math.min(1, (y.snow ?? 0) * 1.3) - WINTER.uFlakes.value) * Math.min(1, dt * 0.05);
    }
    this.c.draw(dt);
    this.tethers();
    const work = this.hour > 5.6 && this.hour < 19.8;
    for (const h of this.tied)
      if (h.o) {
        h.o.visible = work;
        /* the load comes off for the night */ if (work) carry(h);
      }
    for (const t of this.trains) t.late(dt);
    this.team?.late();
  }
}
/** A flock with its shepherd and dog. The middle follows the path by the clock; the sheep follow the middle. */
class Flock {
  /** the valley tile it lives in */ tile = -1;
  heads: Head[] = [];
  path: P2[];
  private way: P2[] = [];
  private len = 0;
  private man: Person | null = null;
  private dog: Head | null = null;
  private c = { x: 0, z: 0, dx: 0, dz: 1 };
  private bark = 0;
  private bleat = 5;
  private grid = new Map<number, Head[]>();
  private last = -1;
  constructor(
    private z: Zoo,
    path: P2[],
    private n: number,
    private seed: number,
  ) {
    this.path = path;
    this.c.x = path[path.length - 1].x;
    this.c.z = path[path.length - 1].z;
  }
  private route() {
    const g = this.z.g,
      w = g.world,
      [a, b, c] = this.path,
      r = g.vehicles.route(_a.set(a.x, w.heightAt(a.x, a.z), a.z).clone(), _b.set(b.x, w.heightAt(b.x, b.z), b.z).clone());
    const l: P2[] = [a, ...(Array.isArray(r) ? r.map(([x, z]) => ({ x, z })) : []), b, c];
    /* not driven through streets: they come from the last house before the fields */ for (let i = l.length - 3; i >= 0; i--)
      if (w.urbanAt(l[i].x, l[i].z) > 0.55) {
        l.splice(0, i + 1);
        break;
      }
    let L = 0;
    for (let i = 1; i < l.length; i++)
      L += Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z); /* a real flock's pace gives time for some 330 m between sunrise and grazing */
    while (L > 330 && l.length > 2) {
      const dx = l[1].x - l[0].x,
        dz = l[1].z - l[0].z,
        s = Math.hypot(dx, dz),
        cut = L - 330;
      if (s <= cut) {
        l.shift();
        L -= s;
      } else {
        l[0] = { x: l[0].x + (dx * cut) / s, z: l[0].z + (dz * cut) / s };
        L -= cut;
      }
    }
    // The last steps lead off the road, to a free place between the houses where they spend the night.
    const o = l[0],
      z = this.z;
    let best: P2 | null = null,
      bs = 1e9;
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4,
        q = 6 + (i / 90) * 22,
        x = o.x + Math.cos(a) * q,
        y = o.z + Math.sin(a) * q;
      let s = q + w.slopeAt(x, y) * 30;
      if (s > bs) continue;
      for (let k = 0; k < 9 && s < 1e8; k++) {
        const e = (k / 8) * TAU,
          m = k ? 3.6 : 0,
          X = x + Math.cos(e) * m,
          Y = y + Math.sin(e) * m;
        if (w.roadAt(X, Y) > 0.15 || w.fieldAt(X, Y) > 0.35 || w.wetAt(X, Y) > 0.15 || z.busy(X, Y, 0.6)) s = 1e9;
      }
      const n = w.nearestRoad(x, y, 12);
      if (n && n.dist < n.road.w / 2 + 4.2) s = 1e9;
      for (let t = 0.2; t < 1 && s < 1e8; t += 0.2) if (z.busy(o.x + (x - o.x) * t, o.z + (y - o.z) * t, 0.7)) s = 1e9;
      if (s < bs) {
        bs = s;
        best = { x, z: y };
      }
    }
    if (best) {
      l.unshift(best);
      L += Math.hypot(best.x - o.x, best.z - o.z);
    }
    this.way = l;
    this.len = L;
  }
  private at(s: number, o: { x: number; z: number; dx: number; dz: number }) {
    const l = this.way;
    for (let i = 1; i < l.length; i++) {
      const dx = l[i].x - l[i - 1].x,
        dz = l[i].z - l[i - 1].z,
        d = Math.hypot(dx, dz);
      if (d < 1e-3) continue;
      if (s <= d || i === l.length - 1) {
        const u = clamp(s / d, 0, 1);
        o.x = l[i - 1].x + dx * u;
        o.z = l[i - 1].z + dz * u;
        o.dx = dx / d;
        o.dz = dz / d;
        return;
      }
      s -= d;
    }
  }
  /** 0 at home .. 1 on the pasture; the walk takes as long as real legs need. */
  private when(h: number) {
    /* deep snow: they stay at the house and are fed there */ if (this.z.snow > 0.35) return 0;
    const T = (this.len / 0.95) * (0.5 / 60);
    return h < 12 ? clamp((h - 5.7) / T, 0, 1) : 1 - clamp((h - (18.6 - T)) / T, 0, 1);
  }
  private unseen(r: number) {
    const z = this.z,
      m = this.man?.position;
    if (!z.hidden(this.c.x, this.c.z, r) || (m && !z.hidden(m.x, m.z, 1.5))) return false;
    const q = z.g.camera.position;
    for (const h of this.heads) if (h.b.seen && Math.hypot(h.b.x - q.x, h.b.z - q.z) < 200) return false;
    const b = this.dog?.b;
    return !b || !b.seen || Math.hypot(b.x - q.x, b.z - q.z) > 200;
  }
  clear() {
    for (const h of this.heads) this.z.c.drop(h.b);
    this.heads = [];
    if (this.dog) this.z.c.drop(this.dog.b);
    this.dog = null;
    this.man?.remove();
    this.man = null;
  }
  update(dt: number, P: THREE.Vector3, hr: number) {
    if (!this.way.length) {
      if (this.seed % 97 && Math.random() > 0.02 + dt) return;
      this.route();
      if (!this.way.length) return;
    }
    const z = this.z,
      g = z.g,
      w = g.world,
      u = this.when(hr),
      C = this.c;
    this.at(u * this.len, C);
    const d = Math.hypot(P.x - C.x, P.z - C.z);
    const R0 = this.n * 0.13 + 7,
      jump = this.last >= 0 && Math.abs(u - this.last) * this.len > 25,
      deep = z.snow > 0.35,
      over = (z.story && u < 0.999) || (u <= 0.001 && !(deep ? hr > 8 && hr < 16.3 : (hr > 5 && hr < 12) || (hr > 18 && hr < 20.8)));
    this.last = u;
    // Home for the night: they stay as long as someone could see them go.
    if (d > 420 || (this.heads.length && over && (jump || (d > 40 && this.unseen(R0))))) {
      this.clear();
      return;
    }
    if (!this.heads.length && (over || (z.fresh <= 0 && !z.hidden(C.x, C.z, R0)))) return;
    const move = u > 0.001 && u < 0.999,
      home = u <= 0.001;
    const back = hr > 12;
    if (!this.heads.length || jump) {
      this.clear();
      const R = rnd(this.seed + 1);
      for (let i = 0; i < (deep ? Math.min(this.n, 20) : this.n); i++) {
        const k: Beastly = this.n < 40 && i % 7 === 5 && i < 28 ? 'cow' : i % 5 === 3 ? 'goat' : 'sheep',
          b = z.c.add(k, COATS[k][Math.floor(R() ** 1.5 * COATS[k].length)]);
        b.scale = i % 9 === 7 && k !== 'cow' ? 0.62 : (k === 'cow' ? 0.86 : 0.93) + R() * 0.16;
        const h = head(b);
        this.slot(h, i, move, home);
        const mx = back ? -C.dx : C.dx,
          mz = back ? -C.dz : C.dz;
        b.x = C.x + (move ? h.sx * mz + h.sz * mx : h.sx);
        b.z = C.z + (move ? -h.sx * mx + h.sz * mz : h.sz);
        b.yaw = move ? Math.atan2(C.dx, C.dz) + (back ? Math.PI : 0) : R() * TAU;
        b.y = w.floorAt(b.x, b.z);
        z.seat(b, 0);
        this.heads.push(h);
      }
    }
    if (d > 300) return;
    const sg = back ? -1 : 1,
      mx = C.dx * sg,
      mz = C.dz * sg;
    const G = this.grid;
    for (const l of G.values()) l.length = 0;
    const key = (x: number, zz: number) => Math.floor(x) * 8192 + Math.floor(zz);
    for (const h of this.heads) {
      const k = key(h.b.x, h.b.z);
      let l = G.get(k);
      if (!l) G.set(k, (l = []));
      l.push(h);
    }
    if (G.size > 900) G.clear();
    this.heads.forEach((h, i) => {
      const b = h.b;
      if ((h.st -= dt) < 0) {
        h.st = move ? 4 + Math.random() * 7 : 14 + Math.random() * 40;
        this.slot(h, i, move, home);
        const r = Math.random();
        h.still =
          home && deep
            ? r < 0.3
              ? 'lie'
              : r < 0.55
                ? 'chew'
                : r < 0.75
                  ? 'idle'
                  : r < 0.97
                    ? 'graze'
                    : 'shake'
            : home
              ? r < 0.6
                ? 'lie'
                : r < 0.85
                  ? 'sleep'
                  : 'chew'
              : r < 0.78
                ? 'graze'
                : r < 0.88
                  ? 'chew'
                  : r < 0.94
                    ? 'idle'
                    : hr > 11 && hr < 14.5
                      ? 'lie'
                      : 'shake';
      }
      // slots turn with the road: sx is across, sz along
      const tx = C.x + (move ? h.sx * mz + h.sz * mx : h.sx),
        tz = C.z + (move ? -h.sx * mx + h.sz * mz : h.sz);
      let dx = tx - b.x,
        dz = tz - b.z;
      const l = Math.hypot(dx, dz),
        dead = move ? 0.35 : 1.1;
      let want = l < dead ? 0 : move ? clamp(l * 0.9, 0.55, 2.6) : clamp(l * 0.3, 0.42, 1.7);
      if (l > 1e-3) {
        dx /= l;
        dz /= l;
      }
      const fat = FAT[b.kind] ?? 0.43;
      let ax = 0,
        az = 0;
      for (let a = -1; a <= 1; a++)
        for (let e = -1; e <= 1; e++) {
          const q = G.get(key(b.x + a, b.z + e));
          if (q)
            for (const o of q)
              if (o !== h) {
                const ox = b.x - o.b.x,
                  oz = b.z - o.b.z,
                  r = ox * ox + oz * oz,
                  w = fat + (FAT[o.b.kind] ?? 0.43);
                if (r < w * w && r > 1e-5) {
                  ax += ox / r;
                  az += oz / r;
                }
                /* fright runs through a flock from one to the next */ if (o.fear > h.fear + 0.45 && o.fear > 0.6) {
                  h.fear = o.fear - 0.35;
                  h.ax = o.ax;
                  h.az = o.az;
                }
              }
        }
      const f = z.shy(h, dt, 2.1);
      if (f) h.fear = 1.7;
      else if (h.fear <= 0.5 && banged(g, b.x, b.z)) {
        h.fear = 2.4 + Math.random();
        h.ax = alarm.x;
        h.az = alarm.z;
        if (h.still === 'lie' || h.still === 'sleep') h.still = 'idle';
      } else if (d < 60 && h.fear <= 0 && heard(g, b.x, b.z, 16) < 0.4) {
        h.fear = 1 + Math.random() * 0.6;
        h.ax = alarm.x;
        h.az = alarm.z;
      }
      h.fear -= dt;
      z.wary(h, dt);
      const push = Math.hypot(ax, az);
      if (push > 0.1) {
        const k = Math.min(0.5, push * 0.12) * dt;
        b.x += (ax / push) * k;
        b.z += (az / push) * k;
        if (want) {
          dx += ax * 0.16;
          dz += az * 0.16;
        }
      }
      if (h.fear > 0) {
        const q = Math.hypot(b.x - h.ax, b.z - h.az) || 1;
        dx = dx * 0.4 + (b.x - h.ax) / q;
        dz = dz * 0.4 + (b.z - h.az) / q;
        want = b.kind === 'cow' ? 1.7 : 1.5 + Math.min(1.5, h.fear);
        h.watch = Math.max(h.watch, h.fear + 0.8 + b.seed * 2);
      } else if (want && w.wetAt(b.x + dx, b.z + dz) > 0.6) want = 0;
      h.v += (want - h.v) * (1 - Math.exp(-3 * dt));
      if (h.v < 0.05) h.v = 0;
      else {
        b.yaw += clamp(turn(Math.atan2(dx, dz) - b.yaw), -2.8 * dt, 2.8 * dt);
        const nx = b.x + Math.sin(b.yaw) * h.v * dt,
          nz = b.z + Math.cos(b.yaw) * h.v * dt;
        if (b.dist > 60 || !z.busy(nx, nz, 0.25)) {
          b.x = nx;
          b.z = nz;
        } else b.yaw += 1.8 * dt;
      }
      if (b.clip === 'lie' && want === 0) h.v = 0;
      pace(b, z.c.info(b.kind), h.v, h.watch > 0 && h.still !== 'lie' && h.still !== 'sleep' ? 'alert' : h.still);
      z.seat(b, dt);
      if (h.watch > 0 && b.clip !== 'graze' && b.clip !== 'sleep') z.stare(b, h);
      else z.glance(b, 6);
      if (h.v > 0.7 && b.dist < 90 && Math.random() < dt * 0.5) z.puff(b.x, b.y, b.z, h.v);
    });
    if ((this.bleat -= dt) < 0 && d < 70) {
      this.bleat = 3 + Math.random() * 9;
      const h = this.heads[Math.floor(Math.random() * this.heads.length)];
      g.audio.play(h.b.kind === 'cow' ? 'cow' : 'sheep', { pos: new THREE.Vector3(h.b.x, h.b.y + 0.6, h.b.z), vol: 0.55, rate: 0.85 + Math.random() * 0.35 });
    }
    this.keepers(dt, d, P, move, home, mx, mz, hr);
  }
  private slot(h: Head, i: number, move: boolean, home: boolean) {
    if (move) {
      h.sx = (Math.random() - 0.5) * 3.6;
      h.sz = (0.5 - i / this.n) * this.n * 0.24 + (Math.random() - 0.5) * 2.2;
    } else {
      const a = i * 2.39996 + Math.random() * 0.7,
        r = (home ? 0.62 : 1.45) * Math.sqrt(i + 0.6) * (0.85 + Math.random() * 0.4);
      h.sx = Math.cos(a) * r * 1.25;
      h.sz = Math.sin(a) * r;
    }
  }
  private keepers(dt: number, d: number, P: THREE.Vector3, move: boolean, home: boolean, mx: number, mz: number, hr: number) {
    const z = this.z,
      g = z.g,
      C = this.c;
    const X = C.x - mx * 9 + 2,
      Z = C.z - mz * 9;
    if (d < 215 && !this.man && !(home && (hr < 5 || hr > 12)) && (z.fresh > 0 || z.hidden(X, Z, 1.5, 15))) {
      this.man = g.npcs.spawn({ model: this.seed % 2 ? 'elder_man' : 'man_b', name: 'Shepherd', x: X, z: Z, story: true }) as unknown as Person;
      const p = this.man;
      if (p?.position)
        p.brain = () => {
          const q = this.goal;
          const l = Math.hypot(q.x - p.position.x, q.z - p.position.z);
          p.tx = q.x;
          p.tz = q.z;
          p.ts = l < 1.2 ? 0 : clamp(l * 0.5, 0.7, 1.7);
        };
    } else if (d > 230 && this.man) {
      this.man.remove();
      this.man = null;
    }
    const back = this.n * 0.13 + 2.5,
      gr = 1.6 * Math.sqrt(this.n) + 2;
    if (move) {
      this.goal.x = C.x - mx * back + mz * 0.8;
      this.goal.z = C.z - mz * back - mx * 0.8;
    } else {
      const a = (this.seed % 628) / 100;
      this.goal.x = C.x + Math.cos(a) * gr;
      this.goal.z = C.z + Math.sin(a) * gr;
    }
    if (!this.dog) {
      const b = z.c.add('dog', COATS.dog[this.seed % 2]);
      b.scale = 1.06;
      b.x = this.goal.x + 1.5;
      b.z = this.goal.z + 1.5;
      z.seat(b, 0);
      this.dog = head(b);
      this.dog.still = 'sit';
    }
    const h = this.dog,
      b = h.b;
    h.run ??= new Chase();
    if (!home && d < 90 && h.run.step(g, dt, b.x, b.z, this.goal, 30)) {
      z.go(h, h.run.x, h.run.z, h.run.speed, dt, 5);
      z.shy(h, dt, 0.9);
      pace(b, z.c.info('dog'), h.v, 'alert');
      z.seat(b, dt);
      return;
    }
    const pd = Math.hypot(P.x - b.x, P.z - b.z),
      warn = pd < 15 && !home && Math.hypot(P.x - C.x, P.z - C.z) < 24;
    this.bark -= dt;
    if ((h.st -= dt) < 0) {
      h.st = 9 + Math.random() * 20;
      const r = Math.random();
      h.still = r < 0.4 ? 'lie' : r < 0.75 ? 'sit' : r < 0.85 ? 'scratch' : 'idle';
    }
    let gx = this.goal.x + 1.8 * mz + 0.6,
      gz = this.goal.z - 1.8 * mx + 0.6;
    if (warn) {
      const k = Math.min(3.2, pd * 0.3),
        a = Math.atan2(b.x - P.x, b.z - P.z);
      if (pd > 6) {
        gx = P.x + Math.sin(a) * 6;
        gz = P.z + Math.cos(a) * 6;
      } else {
        gx = b.x;
        gz = b.z;
      }
      void k;
      if (this.bark < 0) {
        this.bark = 0.7 + Math.random() * (pd < 9 ? 1.2 : 3);
        g.audio.play('dog', { pos: new THREE.Vector3(b.x, b.y + 0.7, b.z), vol: 0.9, rate: 0.8 });
      }
    }
    const dx = gx - b.x,
      dz = gz - b.z,
      l = Math.hypot(dx, dz),
      want = l < (h.v ? 0.4 : 1.6) ? 0 : clamp(l * 0.7, 0.8, warn ? 3.6 : 2.4);
    h.v += (want - h.v) * (1 - Math.exp(-4 * dt));
    if (h.v < 0.08) {
      h.v = 0;
      if (warn) b.yaw += clamp(turn(Math.atan2(P.x - b.x, P.z - b.z) - b.yaw), -4 * dt, 4 * dt);
    } else {
      b.yaw += clamp(turn(Math.atan2(dx, dz) - b.yaw), -4.5 * dt, 4.5 * dt);
      b.x += Math.sin(b.yaw) * h.v * dt;
      b.z += Math.cos(b.yaw) * h.v * dt;
    }
    z.shy(h, dt, 0.7);
    pace(b, z.c.info('dog'), h.v, warn ? 'alert' : h.still);
    z.seat(b, dt);
    z.glance(b, 18);
  }
  private goal: P2 = { x: 0, z: 0 };
}
/** Two or three loaded donkeys in a line and the man behind them. */
class Train {
  private list: Head[] = [];
  private s = 9;
  private L = 0;
  private cum: number[] = [0];
  private man: Person | null = null;
  private side: number;
  private gait = 0;
  private v = 0;
  /** metres nearer to the edge, when somebody sounds a horn behind them */ private give = 0;
  constructor(
    private z: Zoo,
    private p: [number, number][],
    w: number,
    /** the man sits on the first one */ readonly ride = false,
  ) {
    for (let i = 1; i < p.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    this.L = this.cum[p.length - 1];
    this.side = -Math.max(0.6, w / 2 - 0.9);
    const h = z.hour,
      kinds: Load[] = h < 10 ? ['cans', 'bags', 'bale', 'brush'] : h < 15 ? ['sheaf', 'bags', 'bale', 'cans'] : ['brush', 'sheaf', 'bags', 'brush'],
      k = kinds[Math.floor(Math.random() * 4)],
      n = this.ride ? 1 + +(Math.random() < 0.4) : k === 'cans' ? 1 : 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const b = z.c.add('donkey');
      b.scale = 0.95 + Math.random() * 0.1;
      const e = head(b);
      e.o = load(this.ride && !i ? 'saddle' : k);
      e.o.matrixAutoUpdate = false;
      z.g.scene.add(e.o);
      z.g.engine.adopt(e.o);
      this.list.push(e);
      this.place(e, i, 0);
    }
    const q = this.at(this.s - n * 2.7 - 0.6);
    this.man = z.g.npcs.spawn({ model: Math.random() < 0.5 ? 'elder_man' : 'man_a', name: 'Donkey man', x: q.x, z: q.z, story: true }) as unknown as Person;
    const m = this.man;
    if (this.ride) {
      this.mounted(0);
      return;
    }
    if (m?.position)
      m.brain = () => {
        const a = this.at(this.s - this.list.length * 2.7 + 0.4),
          l = Math.hypot(a.x - m.position.x, a.z - m.position.z);
        m.tx = a.x;
        m.tz = a.z;
        m.ts = l < 0.5 ? 0 : clamp(this.v + (l - 1) * 0.6, 0.4, 1.9);
      };
  }
  private at(s: number) {
    const c = this.cum,
      p = this.p;
    s = clamp(s, 0, this.L);
    let i = 1;
    while (i < c.length - 1 && c[i] < s) i++;
    const d = c[i] - c[i - 1] || 1,
      u = (s - c[i - 1]) / d,
      dx = (p[i][0] - p[i - 1][0]) / d,
      dz = (p[i][1] - p[i - 1][1]) / d;
    const e = this.side - this.give;
    return { x: p[i - 1][0] + dx * u * d - dz * e, z: p[i - 1][1] + dz * u * d + dx * e, yaw: Math.atan2(dx, dz) };
  }
  private place(h: Head, i: number, dt: number) {
    const a = this.at(this.s - i * 2.7),
      b = h.b;
    h.sx *= 1 - Math.min(1, dt * 0.5);
    h.sz *= 1 - Math.min(1, dt * 0.5);
    b.x = a.x + h.sx;
    b.z = a.z + h.sz;
    const x = b.x,
      z = b.z;
    if (dt) this.z.shy(h, dt, 0.8);
    h.sx += b.x - x;
    h.sz += b.z - z;
    b.yaw = dt ? b.yaw + turn(a.yaw - b.yaw) * (1 - Math.exp(-3 * dt)) : a.yaw;
    this.z.seat(b, dt, 0.5);
  }
  update(dt: number, P: THREE.Vector3) {
    const g = this.z.g,
      l = this.list[0].b,
      toot = heard(g, l.x, l.z, 30) < 5;
    this.give += ((toot ? 0.7 : 0) - this.give) * (1 - Math.exp(-1.2 * dt));
    let want = (this.ride ? 1.25 : 1.02) * (toot && alarm.bang ? 1.9 : 1);
    const f = this.at(this.s + 1.7);
    const there = this.s >= this.L - 1.5;
    if (there || Math.hypot(f.x - P.x, f.z - P.z) < 1.2) want = 0;
    for (const v of vehicles(g)) {
      const q = rel(v, f.x, f.z);
      if (Math.abs(q.f) < q.hl + 0.4 && Math.abs(q.l) < q.hw + 0.4) want = 0;
    }
    this.v += (want - this.v) * (1 - Math.exp(-3 * dt));
    this.s = Math.min(this.L, this.s + this.v * dt);
    if (there && this.v < 0.06) this.v = 0;
    this.list.forEach((h, i) => {
      this.place(h, i, dt);
      pace(h.b, this.z.c.info('donkey'), this.v < 0.06 ? 0 : this.v, 'idle');
      this.z.glance(h.b, 4);
      if (this.v > 0.5 && h.b.dist < 60 && Math.random() < dt * 0.8) this.z.puff(h.b.x, h.b.y, h.b.z, 1);
    });
    if ((this.gait += this.v * dt) > 0.42) {
      this.gait = 0;
      const b = this.list[0].b;
      if (b.dist < 30) g.audio.play('hoof', { pos: new THREE.Vector3(b.x, b.y, b.z), vol: 0.5 });
    }
    const b = this.list[0].b;
    if (Math.hypot(b.x - P.x, b.z - P.z) > 215) return false;
    if (!there) return true;
    const m = this.man?.position;
    return !(this.list.every((h) => this.z.hidden(h.b.x, h.b.z, 2)) && (!m || this.z.hidden(m.x, m.z, 1.5)));
  }
  /** The man on the donkey's back goes where the back goes and rocks with its steps; he holds the rope in front of him. */
  private mounted(dt: number) {
    const m = this.man,
      b = this.list[0].b;
    if (!m?.position) return;
    if (!m.sat) {
      void m.play('ride', { loop: true });
      m.sat = true;
      m.brain = () => {
        m.ts = 0;
      };
      m.act = (r) => {
        r.local('Pelvis', _a);
        this.hip = _a.y;
        for (let i = 0; i < 2; i++) {
          const o = r.palms[i],
            x = i ? -1 : 1;
          o.p.set(_a.x + x * 0.06, _a.y + 0.045 + 0.03 * i, _a.z + 0.31 - 0.05 * i);
          o.elbow = ELBOWS[i];
          o.f.set(-x * 0.45, -0.25, 0.85).normalize();
          o.n.set(-x * 0.6, -0.75, 0).normalize();
          o.dir = 1;
          o.grip = 0.85;
          o.w = 1;
        }
        r.bend = 0.12;
      };
    }
    const go = b.clip === 'walk' ? 1 : 0,
      back = -0.06 * b.scale,
      y = b.y + 1.13 * b.scale - this.hip + go * 0.014 * Math.sin(b.t * TAU * 2 + 0.6) + back * Math.sin(b.pitch);
    m.position.set(b.x + Math.sin(b.yaw) * back, y, b.z + Math.cos(b.yaw) * back);
    m.floor = y;
    m.yaw = b.yaw;
    m.root.position.copy(m.position);
    m.root.rotation.set(-b.pitch * 0.5, b.yaw, go * 0.03 * Math.sin(b.t * TAU));
    void dt;
  }
  private hip = 0.72;
  late(dt: number) {
    for (const h of this.list) carry(h);
    if (this.ride) this.mounted(dt);
  }
  end() {
    for (const h of this.list) {
      this.z.c.drop(h.b);
      h.o?.removeFromParent();
    }
    this.man?.remove();
  }
}
/** Elbows of a rider: down beside the ribs. */ const ELBOWS = [new THREE.Vector3(0.35, -0.85, -0.4), new THREE.Vector3(-0.35, -0.85, -0.4)];
/** The load rocks with the back it lies on. */
function carry({ b, o }: Head) {
  if (!o) return;
  o.visible = b.seen || b.dist < 50;
  const y = 0.012 * Math.sin(b.t * TAU * 2 + 0.6) * (b.clip === 'walk' ? 1 : 0);
  _m.compose(
    _p.set(b.x, b.y + y, b.z),
    _q.setFromEuler(_e.set(-b.pitch, b.yaw, b.clip === 'walk' ? 0.035 * Math.sin(b.t * TAU) : 0, 'YXZ')),
    _s.setScalar(b.scale),
  );
  o.matrix.copy(_m);
  o.matrixWorldNeedsUpdate = true;
}
/** Two oxen under one yoke tread the grain out on a straw floor, round and round, the farmer behind. */
class Team {
  a: Head;
  b: Head;
  private man: Person | null;
  private o: THREE.Mesh;
  private floor: THREE.Mesh;
  private p: P2[] = [];
  private cum = [0];
  private s = 4;
  private v = 0;
  constructor(
    private z: Zoo,
    public c: P2,
  ) {
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      this.p.push({ x: c.x + Math.sin(a) * 3.1, z: c.z + Math.cos(a) * 3.1 });
      if (i) this.cum.push(this.cum[i - 1] + Math.hypot(this.p[i].x - this.p[i - 1].x, this.p[i].z - this.p[i - 1].z));
    }
    const w = z.g.world;
    this.floor = strawFloor((x, y) => w.heightAt(x, y), c.x, c.z);
    z.g.scene.add(this.floor);
    z.g.engine.adopt(this.floor);
    const mk = (n: number) => {
      const b = z.c.add('cow', COATS.cow[n ? 5 : 0]);
      b.scale = 1.03;
      return head(b);
    };
    this.a = mk(0);
    this.b = mk(1);
    this.o = yoke();
    this.o.matrixAutoUpdate = false;
    z.g.scene.add(this.o);
    z.g.engine.adopt(this.o);
    this.pose(0);
    const m = this.at(this.s - 3);
    this.man = z.g.npcs.spawn({ model: 'man_b', name: 'Farmer', x: m.x, z: m.z, story: true }) as unknown as Person;
    const M = this.man;
    if (M?.position)
      M.brain = () => {
        const q = this.at(this.s - 2.5),
          l = Math.hypot(q.x - M.position.x, q.z - M.position.z);
        M.tx = q.x;
        M.tz = q.z;
        M.ts = l < 0.35 ? 0 : clamp(this.v + (l - 0.7) * 0.7, 0.35, 1.6);
      };
  }
  private at(s: number) {
    const n = this.cum[this.cum.length - 1];
    s = ((s % n) + n) % n;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const u = (s - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1] || 1),
      a = this.p[i - 1],
      b = this.p[i];
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
  }
  private pose(dt: number) {
    const f = this.at(this.s + 0.5),
      r = this.at(this.s - 0.5),
      y = Math.atan2(f.x - r.x, f.z - r.z),
      m = { x: (f.x + r.x) / 2, z: (f.z + r.z) / 2 };
    for (const [h, k] of [
      [this.a, 0.46],
      [this.b, -0.46],
    ] as const) {
      const b = h.b;
      b.x = m.x + Math.cos(y) * k;
      b.z = m.z - Math.sin(y) * k;
      b.yaw = dt ? b.yaw + turn(y - b.yaw) * (1 - Math.exp(-4 * dt)) : y;
      this.z.seat(b, dt, 0.5);
    }
  }
  /** After work they stand, and go once nobody looks. */
  update(dt: number, P: THREE.Vector3, over: boolean) {
    const f = this.at(this.s + 1.8),
      want = over || Math.hypot(f.x - P.x, f.z - P.z) < 1.5 ? 0 : 0.62;
    this.v += (want - this.v) * (1 - Math.exp(-2 * dt));
    this.s += this.v * dt;
    this.pose(dt);
    for (const h of [this.a, this.b]) pace(h.b, this.z.c.info('cow'), this.v < 0.06 ? 0 : this.v, 'chew');
    const t = this.at(this.s - 2.6);
    if (this.v > 0.4 && Math.random() < dt * 1.5) this.z.puff(t.x, this.z.g.world.heightAt(t.x, t.z), t.z, 0.6);
    return Math.hypot(this.c.x - P.x, this.c.z - P.z) < 215 && !(over && this.z.hidden(this.c.x, this.c.z, 6));
  }
  /** The bar lies on both necks, just ahead of the shoulders, and goes with them. */
  late() {
    const Z = this.z;
    if (!Z.on(this.a.b, 'neck1', _a.set(0, 1.118, 0.455)) || !Z.on(this.b.b, 'neck1', _b.set(0, 1.118, 0.455))) return;
    const X = _s.copy(_a).sub(_b).normalize(),
      z = _p.crossVectors(X, UP).normalize(),
      y = new THREE.Vector3().crossVectors(z, X);
    this.o.matrix.makeBasis(X, y, z).setPosition((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2);
    this.o.matrixWorldNeedsUpdate = true;
  }
  end() {
    this.z.c.drop(this.a.b);
    this.z.c.drop(this.b.b);
    this.o.removeFromParent();
    this.floor.removeFromParent();
    this.floor.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
    this.man?.remove();
  }
}
/** The yoke, from the middle of its bar: pins on both sides of each neck, tied below the throat. */
let yokeG: THREE.BufferGeometry | null = null,
  yokeM: THREE.MeshStandardMaterial | null = null;
function yoke() {
  const rod = (a: number[], b: number[], r: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      g = new THREE.CylinderGeometry(r, r, d.length(), 8).translate(0, d.length() / 2, 0);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a[0], a[1], a[2]);
  };
  yokeG ??= mergeGeometries([
    rod([-0.8, 0.01, 0], [0, 0.035, 0], 0.042),
    rod([0, 0.035, 0], [0.8, 0.01, 0], 0.042),
    ...[-0.625, -0.295, 0.295, 0.625].map((x) => rod([x, 0.1, 0], [x, -0.44, 0.02], 0.014)),
    ...[-0.46, 0.46].flatMap((x) => [rod([x - 0.165, -0.42, 0.02], [x, -0.5, 0.03], 0.008), rod([x, -0.5, 0.03], [x + 0.165, -0.42, 0.02], 0.008)]),
  ])!;
  yokeM ??= new THREE.MeshStandardMaterial({ color: 0x6d5236, roughness: 0.95 });
  const o = new THREE.Mesh(yokeG, yokeM);
  o.castShadow = o.receiveShadow = true;
  o.name = 'smallyoke';
  return o;
}
/** Dust under many hooves. */
export class Dust {
  private n = 90;
  private i = 0;
  private life = new Float32Array(this.n);
  private s = new Float32Array(this.n);
  private p = new Float32Array(this.n * 3);
  private a = new Float32Array(this.n * 2);
  private o: THREE.Points;
  private on = 0;
  constructor(g: Game, color = 0xb79a72) {
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    q.setAttribute('aA', new THREE.BufferAttribute(this.a, 2));
    const m = new THREE.PointsMaterial({ color, transparent: true, depthWrite: false, size: 1 });
    m.onBeforeCompile = (s) => {
      s.uniforms.gDay = g.engine.uniforms.gDay;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aA; varying float vA;')
        .replace('gl_PointSize = size;', 'vA = aA.x * smoothstep(1., 4., -mvPosition.z); /* close to the eye it would veil him */ gl_PointSize = aA.y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vA; uniform float gDay;')
        .replace(
          '#include <color_fragment>',
          'float r = length(gl_PointCoord - .5) * 2.; diffuseColor.rgb *= .05 + .95 * gDay; diffuseColor.a = vA * smoothstep(1., .0, r);',
        );
    };
    m.customProgramCacheKey = () => 'hoofdust';
    this.o = new THREE.Points(q, m);
    this.o.frustumCulled = false;
    this.o.visible = false;
    this.o.name = 'hoofdust';
    g.scene.add(this.o);
  }
  puff(x: number, y: number, z: number, k: number, /** how thick */ s = 1, /** below 1: seen at once */ life = 1) {
    const i = (this.i = (this.i + 1) % this.n);
    this.life[i] = life;
    this.s[i] = s;
    this.p[i * 3] = x + (Math.random() - 0.5) * 0.5;
    this.p[i * 3 + 1] = y + 0.08;
    this.p[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
    this.a[i * 2 + 1] = 0.5 + 0.25 * k;
    this.on = 3;
  }
  update(dt: number) {
    this.on -= dt;
    this.o.visible = this.on > 0;
    if (this.on <= 0) return;
    for (let i = 0; i < this.n; i++) {
      const l = (this.life[i] = Math.max(0, this.life[i] - dt * 0.42));
      this.a[i * 2] = l * (1 - l) * 0.62 * this.s[i];
      if (l > 0) {
        this.a[i * 2 + 1] += dt * 0.55;
        this.p[i * 3 + 1] += dt * 0.16;
        this.p[i * 3] += dt * 0.35;
      } else this.a[i * 2 + 1] = 0;
    }
    this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.aA.needsUpdate = true;
  }
}
const _f = new THREE.Frustum(),
  _o = new THREE.Sphere(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _m = new THREE.Matrix4(),
  UP = new THREE.Vector3(0, 1, 0);
export function create(g: Game): System {
  const z = new Zoo(g);
  (g as unknown as { zoo: Zoo }).zoo = z;
  return {
    name: 'animals',
    init() {
      z.init();
    },
    async warm() {
      await z.c.all();
      z.fowl.make();
      return [
        ...(['brush', 'bale', 'bags', 'saddle', 'cans', 'sheaf'] as const).map((k) => load(k)),
        (await shape(g, 'goat')).root,
        (await shape(g, 'donkey')).root,
      ]; /* the last two: led by hand, with joints of their own */
    },
    update(dt) {
      z.update(dt);
    },
    late(dt) {
      z.late(dt);
    },
  };
}
