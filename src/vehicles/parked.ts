import * as THREE from 'three';
import type { VehicleKind } from '../core/types';
import { G, RAPIER, groups } from '../core/physics';
import { Car, type Ctx } from './car';
import { MEDIC } from './ambulance';
import { bridal } from './bridal';
import { SIGN, cluster, signTop } from './model';
import { BASE, SPECS, SURF_BLUE, type Look } from './specs';
import { PARKING } from '../world/town/places/list';
import { crush, life, mixed, paints, squareAt, stripAt } from '../city/life';
import { middleOf, tileKey } from '../world/valley/format';
import { NEARBY } from '../world/amir/rides';
import { here } from '../city';
import { busStop, kabulOut, lakeStop, REDCITY, townStop, westStop } from '../world/amir/stops';
/** Rows of parked vehicles. Far ones are cheap copies; each becomes a real, drivable car shortly before the player reaches it. */
interface Spot {
  x: number;
  z: number;
  yaw: number;
  kind: VehicleKind;
  look: Look;
  color: THREE.Color;
  hex: number;
  dust: number;
  m: THREE.Matrix4;
  car: Car | null;
  /** 0 not checked yet, 1 free, 2 blocked by a wall or stall */ ok: 0 | 1 | 2;
  /** driven away or wrecked */ gone: boolean;
  hide: boolean;
  /** times moved along the row to find room */ tries: number;
  /** set by hand in a yard, where no other car may stand */ sure: boolean;
  /** tile of the valleys it stands in */ tile?: number;
  /** waits on a square by day only; away: it is night and it has gone */ day?: boolean;
  away?: boolean;
  /** what is tied on its roof (loads.ts), none: -1 */ load?: number;
}
interface List {
  mesh: THREE.InstancedMesh;
  a: THREE.InstancedBufferAttribute;
  b: THREE.InstancedBufferAttribute;
  n: number;
  cap: number;
  /** which vehicle the buffers hold in each place, and whether that is new for the graphics chip */ has: (Spot | null)[];
  fresh: boolean;
}
const BRIDAL = 'bridal',
  REAL = 27,
  L1 = 46,
  L2 = 115,
  SHOW = 420;
const BAZAAR = (x: number, z: number) => x > -60 && x < 1290 && z > -310 && z < -100;
/** Middle of each trading yard: x, z, half width, half depth, vehicles. */
const YARDS = [
  [343, -180, 22, 16, 7],
  [402, -178, 18, 14, 5],
  [664, -214, 20, 13, 6],
  [214, -170, 20, 12, 5],
  [925, -168, 24, 12, 6],
];
/** The walled yard east of the bazaar, full on satellite pictures: rows along its walls and groups in the middle. x, z, heading, number, step along x and z. */
const YARD_ROWS = [
  [945, -214, 0.35, 12, 3.6, 1.15],
  [987, -193, 1.9, 5, -1.7, 5.4],
  [974, -152, 1.9, 5, -2.2, 5.6],
  [931, -203, 1.2, 4, -1.4, 5.8],
  [962, -181, 0.1, 4, 3.4, 0.6],
  [933, -153, 0.4, 4, 3.6, 1.2],
  [919, -152, 0.5, 2, 1.2, 5.6],
];
/** Where shared taxis wait, in a row: x, z, number, heading. */
const STANDS = [
  [389, -184, 6, 0],
  [391, -172, 5, Math.PI],
  [655, -209, 5, 0],
];
/** Places that need more free space than the usual 5.5 m. */
const ROOM: Record<string, number> = { bakery_oven: 8 };
/** The Surf and the buggy in the yard of the hero's home, both turned to the gate, so that straight on is the way out: x, z, heading. */
const HOME_SURF: [number, number, number] = [-640.6, -571, -2.85];
const HOME_BUGGY: [number, number, number] = [-637.4, -572.2, -2.51];
/** Places kept free on request: x, z, radius. */
export const KEEP: [number, number, number][] = [];
/** The square of 10 m a place lies in, as one number: this is asked for every person at every step. */
const WIDE = 1 << 16,
  cell = (x: number, z: number) => (Math.floor(x / 10) + 0x8000) * WIDE + Math.floor(z / 10) + 0x8000;
export class ParkedRows {
  spots: Spot[] = [];
  private grid = new Map<number, Spot[]>();
  private lists = new Map<string, { near: List; mid: List; far: List; glass: List[]; shade: List }>();
  private sign!: List;
  private loads: List[] = [];
  /** flowers for a wedding car, among the loads */ private wedding = -1;
  /** band, word and lamps of an ambulance */ private medic = -1;
  /** Half of those with a rack are loaded while they wait, always the same ones. */
  private loadOf(s: Spot) {
    return (s.load ??= this.x.models.loads.pick(SPECS[s.look].file, Math.abs(Math.sin(s.x * 12.9898 + s.z * 78.233) * 43758.5) % 1, 0.5));
  }
  private late!: (file: string) => { near: List; mid: List; far: List; glass: List[]; shade: List };
  private f = new THREE.Frustum();
  private pv = new THREE.Matrix4();
  private ball = new THREE.Sphere();
  private seed = 11;
  private rnd = () => (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  private mouths: [number, number, number][] = [];
  private early = true;
  constructor(private x: Ctx) {
    this.find();
    this.early = false;
    this.offPoles();
    this.build();
    x.g.on('valley:enter', ({ i, k }) => this.village(i, k));
    /* a city of tiles has its first ones before there are vehicles */ if (!here.core)
      for (const t of x.g.world.light?.tiles.keys() ?? []) {
        const i = (t % 256) - 64,
          k = Math.floor(t / 256) - 64;
        if (x.g.world.known(middleOf(i), middleOf(k))) this.village(i, k);
      }
    x.g.on('valley:leave', ({ i, k }) => this.leave(tileKey(i, k)));
  }
  /** A tile of the valleys appeared: beside a few of its houses a car or a motorbike waits at the edge of the road. */
  private village(i: number, k: number) {
    const W = this.x.g.world,
      key = tileKey(i, k),
      H = W.light?.tiles.get(key)?.houses,
      X = middleOf(i),
      Z = middleOf(k);
    if (W.amir || here.id === 'kabul')
      for (const { van: v } of W.amir ? [lakeStop(W), westStop(W), ...NEARBY.map((r) => r.stop(W))] : [kabulOut(W)])
        if (Math.abs(v.x - X) < 512 && Math.abs(v.z - Z) < 512) {
          const s = this.waiting(v);
          if (s) s.tile = key;
        }
    for (const { cars } of W.valley?.byhand ?? [])
      for (const [x, z, yaw, kind] of cars ?? [])
        if (Math.abs(x - X) < 512 && Math.abs(z - Z) < 512) {
          const wed = kind === BRIDAL,
            medic = kind === 'ambulance',
            s = this.put(x, z, yaw, wed ? 'corolla' : medic ? 'van' : (kind as VehicleKind), 0, 0.4, wed ? 'corolla' : medic ? 'hiace' : undefined, true);
          if (s) s.tile = key;
          if (s && (wed || medic)) {
            s.load = wed ? this.wedding : this.medic;
            /* white and washed for the day */ s.hex = 0xf1eee6;
            s.color.setHex(s.hex);
            s.dust = wed ? 0.04 : 0.2;
          }
        }
    if (!H) return;
    const seed = this.seed;
    this.seed = 1 + Math.abs((i * 7919 + k * 104729) % 1e6);
    const inside = (x: number, z: number, r: number) => {
      for (let e = 0; e < H.length; e += 7) {
        const dx = x - X - H[e] / 16,
          dz = z - Z - H[e + 1] / 16,
          a = H[e + 2] / 16 + r,
          b = H[e + 3] / 16 + r;
        if (dx * dx + dz * dz > a * a + b * b) continue;
        const t = (H[e + 4] / 1e4) * Math.PI * 2,
          c = Math.cos(t),
          s = Math.sin(t);
        if (Math.abs(dx * c + dz * s) < a && Math.abs(dz * c - dx * s) < b) return true;
      }
      return false;
    };
    for (let e = 0; e < H.length; e += 7) {
      const u = this.rnd(),
        v = this.rnd(),
        turn = this.rnd() < 0.5 ? 0 : Math.PI;
      if (u > 0.1) continue;
      const hx = X + H[e] / 16,
        hz = Z + H[e + 1] / 16,
        n = W.nearestRoad(hx, hz, 30, 3);
      if (!n) continue;
      const p = n.road.p,
        o = Math.min(n.k, p.length - 6),
        dx = p[o + 3] - p[o],
        dz = p[o + 5] - p[o + 2],
        l = Math.hypot(dx, dz) || 1,
        side = Math.sign((hz - p[o + 2]) * dx - (hx - p[o]) * dz) || 1;
      /* a main street with measured sides: see below */ if (n.road.lanes) continue;
      const kind: VehicleKind = life ? mixed(life.parked, v) : v < 0.42 ? 'motorbike' : v < 0.68 ? 'corolla' : v < 0.86 ? 'hilux' : 'zarang',
        w = n.road.w / 2 + SPECS[kind].size[0] / 2 + 0.25,
        x = p[o] - (dz / l) * side * w,
        z = p[o + 2] + (dx / l) * side * w;
      /* no car gets into a bazaar road (City.bazaars) */ if (n.road.cls === 'pedestrian' && kind !== 'motorbike') continue;
      if (inside(x, z, SPECS[kind].size[2] / 2)) continue;
      const s = this.put(x, z, Math.atan2(dx, dz) + turn + (v - 0.5) * 0.12, kind, 0.4);
      if (s) s.tile = key;
    }
    this.rows(X, Z, key);
    this.ranks(X, Z, key);
    this.seed = seed;
  }
  /** The rows of parked cars that were measured along the main streets of a city of tiles: their places are real, the cars and the gaps are not. */
  private rows(X: number, Z: number, key: number) {
    for (const r of this.x.g.world.roads) {
      if (!r.park) continue;
      const p = r.p,
        n = p.length;
      if (Math.abs(p[0] - X) > 2000 || Math.abs(p[2] - Z) > 2000) continue;
      const end = [p[0], p[2], p[n - 3], p[n - 1]];
      for (const side of [-1, 1]) {
        const w = r.park[side > 0 ? 1 : 0];
        if (!w) continue;
        let next = 9;
        for (let q = 0, s = 0; q + 5 < n; q += 3) {
          const dx = p[q + 3] - p[q],
            dz = p[q + 5] - p[q + 2],
            l = Math.hypot(dx, dz) || 1;
          for (; next < s + l; next += 5.6 + this.rnd()) {
            const t = (next - s) / l,
              u = this.rnd(),
              v = this.rnd(),
              o = r.w / 2 - w / 2 - 0.1,
              x = p[q] + dx * t - (dz / l) * side * o,
              z = p[q + 2] + dz * t + (dx / l) * side * o;
            if (u > (squareAt(x, z, 60) ? 0.85 : stripAt(x, z) ? 0.65 : 0.5) || Math.abs(x - X) > 512 || Math.abs(z - Z) > 512) continue;
            /* the crossings stay free */ if (Math.hypot(x - end[0], z - end[1]) < 9 || Math.hypot(x - end[2], z - end[3]) < 9) continue;
            const kind: VehicleKind = life ? mixed(life.parked, v) : 'corolla',
              e = this.put(x, z, Math.atan2(dx, dz) + (r.oneway || side > 0 ? 0 : Math.PI) + (v - 0.5) * 0.08, kind, w + 0.3);
            if (e) e.tile = key;
          }
          s += l;
        }
      }
    }
  }
  /** Those who wait for passengers on the squares. */
  private ranks(X: number, Z: number, key: number) {
    for (const q of life?.squares ?? [])
      for (const { p, beside, mix } of q.ranks ?? [])
        for (let i = 1, next = 0; i < p.length; i++) {
          const [x0, z0] = p[i - 1],
            dx = p[i][0] - x0,
            dz = p[i][1] - z0,
            l = Math.hypot(dx, dz),
            yaw = Math.atan2(dx, dz);
          for (; next <= l; ) {
            const x = x0 + (dx / l) * next + (this.rnd() - 0.5) * 0.4,
              z = z0 + (dz / l) * next + (this.rnd() - 0.5) * 0.4,
              look = mixed(mix, this.rnd());
            next += beside ? 2.75 : SPECS[look].size[2] + 0.9 + this.rnd() * 0.9;
            if (Math.abs(x - X) > 512 || Math.abs(z - Z) > 512) continue;
            const e = this.put(x, z, yaw + (beside ? Math.PI / 2 : 0) + (this.rnd() - 0.5) * 0.14, BASE[look], 99, 0.4, look);
            if (e) Object.assign(e, { tile: key, day: true });
          }
          next -= l;
        }
  }
  /** The minivans of the trips. The other rows keep their places. */
  private waiting(v: { x: number; z: number; yaw: number }) {
    const s = this.seed;
    this.seed = 23;
    const e = this.put(v.x, v.z, v.yaw, 'van', 0, 0.5, this.x.models.has('minibus') ? 'minibus' : 'van');
    this.seed = s;
    return e;
  }
  private leave(key: number) {
    this.spots = this.spots.filter((s) => {
      if (s.tile !== key) return true;
      if (s.car?.parked) s.car.remove();
      const g = cell(s.x, s.z),
        l = this.grid.get(g)?.filter((q) => q !== s);
      if (l?.length) this.grid.set(g, l);
      else this.grid.delete(g);
      return false;
    });
  }
  /** The town poles that stand in a vehicle of this size here. */
  private inPole(x: number, z: number, yaw: number, S: { size: readonly number[] }) {
    const P = this.x.g.world.poles,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    for (let i = 0; i < P.length; i += 2) {
      const dx = P[i] - x,
        dz = P[i + 1] - z;
      if (Math.abs(dx) < 8 && Math.abs(dz) < 8 && Math.abs(dx * c - dz * s) < S.size[0] / 2 + 0.3 && Math.abs(dx * s + dz * c) < S.size[2] / 2 + 0.3)
        return true;
    }
    return false;
  }
  /** Whatever the rows put into a pole moves along the road to the nearest free place. This comes after all rows, so the others stay where they are. */
  private offPoles() {
    const seed = this.seed;
    for (const e of this.spots.filter((q) => this.inPole(q.x, q.z, q.yaw, SPECS[q.look]))) {
      const k = cell(e.x, e.z),
        r = this.x.g.world.nearestRoad(e.x, e.z, 12, 3),
        p = r?.road.p,
        o = p ? Math.min(r!.k, p.length - 6) : 0,
        a = p ? Math.atan2(p[o + 3] - p[o], p[o + 5] - p[o + 2]) : e.yaw;
      this.spots = this.spots.filter((q) => q !== e);
      this.grid.set(
        k,
        this.grid.get(k)!.filter((q) => q !== e),
      );
      for (let i = 2; i < 40; i++) {
        const d = (i >> 1) * (i % 2 ? -0.4 : 0.4),
          n = this.put(e.x + Math.sin(a) * d, e.z + Math.cos(a) * d, e.yaw, e.kind, 0.7, 0.3, e.look);
        if (n) {
          n.hex = e.hex;
          n.color.copy(e.color);
          n.dust = e.dust;
          break;
        }
      }
    }
    this.seed = seed;
  }
  private find() {
    const W = this.x.g.world,
      R = this.x.roads;
    /* all of these places are in Bamyan */ if (!W.core) return;
    const rnd = this.rnd;
    const pick = (l: [VehicleKind, number][]) => {
      let t = rnd() * l.reduce((s, e) => s + e[1], 0);
      for (const [k, w] of l) if ((t -= w) <= 0) return k;
      return l[0][0];
    };
    for (const r of W.j.roads)
      if (r.w >= 3 && !(r.w >= 9 && r.paved)) for (const k of [0, r.p.length - 3]) this.mouths.push([r.p[k], r.p[k + 2], r.w / 2 + 3.6]);
    const put = (x: number, z: number, yaw: number, kind: VehicleKind, onRoad: number, gap = 0.5) => !!this.put(x, z, yaw, kind, onRoad, gap);
    {
      const s = this.seed,
        e = this.put(...HOME_SURF, 'hilux', 0, 0.5, 'surf', true);
      this.seed = s;
      if (e) {
        e.hex = SURF_BLUE;
        e.color.setHex(SURF_BLUE);
        e.dust = 0.3;
      }
      this.seed = 37;
      const o = this.put(...HOME_BUGGY, 'hilux', 0, 0.5, 'buggy', true);
      this.seed = s;
      if (o) {
        o.hex = SPECS.buggy.colors[1];
        o.color.setHex(o.hex);
        o.dust = 0.45;
      }
    }
    if (W.amir) {
      this.waiting(townStop(W).van);
      if (REDCITY) this.waiting(busStop(W).van);
    }
    // shared taxis and vans wait side by side in the yard for passengers
    for (const [x0, z0, n, turn] of STANDS)
      for (let i = 0; i < n; i++)
        put(
          x0 + i * 2.75,
          z0 + (rnd() - 0.5) * 0.5,
          turn + (rnd() - 0.5) * 0.08,
          pick([
            ['taxi', 0.55],
            ['van', 0.45],
          ]),
          0,
          0.5,
        );
    // the mapped bus station: minibuses and vans in a row
    for (const m of (W.j as unknown as { points?: { k: string; x: number; z: number }[] }).points ?? [])
      if (m.k === 'bus_station')
        for (let i = 0; i < 7; i++)
          this.put(
            m.x - 11 + i * 3.7,
            m.z + (rnd() - 0.5) * 0.6,
            (rnd() - 0.5) * 0.06,
            'van',
            0,
            0.5,
            rnd() < 0.35 && this.x.models.has('minibus') ? 'minibus' : 'hiace',
          );
      else if (m.k === 'parking')
        for (let i = 0; i < 5; i++)
          if (rnd() < 0.7)
            put(
              m.x - 6 + i * 2.8,
              m.z,
              (rnd() - 0.5) * 0.08,
              pick([
                ['corolla', 0.5],
                ['taxi', 0.3],
                ['hilux', 0.2],
              ]),
              0,
              0.5,
            );
    // mapped car parks: airport, hospital, cultural centre, university, hotels; not every space is taken
    for (const [x0, z0, y, n] of PARKING)
      for (let i = 0; i < n; i++)
        if (rnd() < 0.72) {
          const o = (i - (n - 1) / 2) * 2.8;
          put(
            x0 + Math.cos(y) * o,
            z0 - Math.sin(y) * o,
            y + (rnd() < 0.3 ? Math.PI : 0) + (rnd() - 0.5) * 0.06,
            pick([
              ['corolla', 0.45],
              ['hilux', 0.35],
              ['van', 0.12],
              ['taxi', 0.08],
            ]),
            0,
            0.5,
          );
        }
    for (const r of W.j.roads) {
      if (!r.paved || r.w < 7) continue;
      for (const side of [1, -1]) {
        if (r.oneway && side < 0) continue;
        let next = rnd() * 7,
          s = 0;
        for (let k = 3; k < r.p.length; k += 3) {
          const x0 = r.p[k - 3],
            z0 = r.p[k - 1],
            dx = r.p[k] - x0,
            dz = r.p[k + 2] - z0,
            l = Math.hypot(dx, dz);
          if (l < 0.01) continue;
          while (next < s + l) {
            const t = (next - s) / l,
              x = x0 + dx * t,
              z = z0 + dz * t,
              tx = dx / l,
              tz = dz / l,
              bz = BAZAAR(x, z),
              busy = bz && x > 60 && x < 820;
            const kind = pick([
                ['corolla', 0.34],
                ['taxi', 0.2],
                ['van', 0.2],
                ['hilux', 0.1],
                ['zarang', 0.08],
                ['truck', bz ? 0.05 : 0.02],
                ['motorbike', 0.09],
              ]),
              S = SPECS[kind],
              off = r.w / 2 + 0.3 + (kind === 'truck' ? 0.5 : S.size[0] * 0.1),
              dir = rnd() < 0.86 ? side : -side,
              yaw = Math.atan2(tx * dir, tz * dir);
            // Room to walk between the car and the shops.
            const at = (o: number, a = 0): [number, number] => [x - tz * side * o + tx * a, z + tx * side * o + tz * a];
            const tight = [-1.5, 1.5].some((a) => R.inBuilding(...at(off + S.size[0] / 2 + 0.9, a)));
            if (!tight) {
              if (kind === 'motorbike') {
                const n = 2 + ((rnd() * 4) | 0);
                for (let i = 0; i < n; i++) put(...at(r.w / 2 + 1.1, i * 0.85), yaw + Math.PI / 2 + (rnd() - 0.5) * 0.25, 'motorbike', 0.4, 0);
              } else put(...at(off + (rnd() - 0.5) * 0.3), yaw + (rnd() - 0.5) * 0.07, kind, 0.7);
            }
            next += kind === 'motorbike' ? 5 : S.size[2] + (rnd() < (busy ? 0.72 : bz ? 0.45 : 0) ? 0.9 + rnd() * 1.6 : bz ? 7 + rnd() * 16 : 60 + rnd() * 150);
          }
          s += l;
        }
      }
    }
    // a road site west of town: roller and water tanker on the verge
    site: for (const r of W.j.roads) {
      if (r.cls !== 'primary' && r.cls !== 'secondary') continue;
      for (let k = 6; k < r.p.length - 6; k += 3) {
        const x = r.p[k],
          z = r.p[k + 2];
        if (x > -200 || x < -900) continue;
        const dx = r.p[k + 3] - x,
          dz = r.p[k + 5] - z,
          l = Math.hypot(dx, dz) || 1,
          o = r.w / 2 + 1.5,
          y = Math.atan2(dx, dz);
        const at = (q: number): [number, number] => [x - (dz / l) * o + (dx / l) * q, z + (dx / l) * o + (dz / l) * q];
        if (this.put(...at(0), y, 'truck', 0, 1, 'roller')) {
          this.put(...at(-11), y, 'truck', 0, 1, 'tanker');
          break site;
        }
      }
    }
    for (const [cx, cz, w, d, n] of YARDS)
      for (let i = 0, t = 0; i < n && t < 120; t++) {
        const x = cx + (rnd() * 2 - 1) * w,
          z = cz + (rnd() * 2 - 1) * d;
        if (
          put(
            x,
            z,
            rnd() < 0.7 ? (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.3 : rnd() * 6.28,
            pick([
              ['truck', 0.5],
              ['van', 0.25],
              ['hilux', 0.15],
              ['zarang', 0.1],
            ]),
            0,
            1.4,
          )
        )
          i++;
      }
    for (const [x0, z0, y, n, dx, dz] of YARD_ROWS)
      for (let i = 0; i < n; i++)
        if (rnd() < 0.85)
          put(
            x0 + dx * i,
            z0 + dz * i,
            y + (rnd() - 0.5) * 0.16 + (rnd() < 0.3 ? Math.PI : 0),
            pick([
              ['corolla', 0.4],
              ['van', 0.25],
              ['hilux', 0.2],
              ['truck', 0.15],
            ]),
            0,
            0.35,
          );
    // minivans home from the places in the town, last: the rows above stay as they were
    if (W.amir)
      for (const r of NEARBY) {
        const { van: v } = r.stop(W);
        if (Math.max(Math.abs(v.x), Math.abs(v.z)) < 2048) this.waiting(v);
      }
  }
  private put(x: number, z: number, yaw: number, kind: VehicleKind, onRoad: number, gap = 0.5, look: Look = this.x.models.vary(kind, this.rnd()), /** a place set by hand, inside a yard */ sure = false): Spot | null {
    const W = this.x.g.world,
      R = this.x.roads;
    /* a body that has not come yet: the plain one of its type stands there and stays */ look = this.x.models.worn(look, kind);
    const S = SPECS[look],
      hw = S.size[0] / 2,
      hl = S.size[2] / 2,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    if (!sure && !W.isClear(x, z, 3)) return null;
    if (W.slopeAt(x, z) > 0.2 || W.wetAt(x, z) > 0.4) return null;
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1]) {
        const px = x + s * (hl + 0.35) * a + c * (hw + 0.2) * b,
          pz = z + c * (hl + 0.35) * a - s * (hw + 0.2) * b;
        if (R.inBuilding(px, pz)) return null;
      }
    const own = W.nearestRoad(x, z, 12, 3);
    if (own && own.dist < own.road.w / 2 - onRoad) return null;
    for (const m of this.mouths) if (Math.hypot(m[0] - x, m[1] - z) < m[2] + hl * 0.6) return null;
    if (!sure) for (const m of KEEP) if (Math.hypot(m[0] - x, m[1] - z) < m[2] + hl * 0.4) return null;
    if (!sure) for (const [n, a] of W.anchors) if (Math.hypot(a.x - x, a.z - z) < (ROOM[n] ?? 5.5) + hl * 0.4) return null;
    const box = (k: Spot) => {
      if (k.ok === 2) return false;
      const T = SPECS[k.look],
        dx = k.x - x,
        dz = k.z - z,
        d = k.yaw - yaw,
        l = Math.abs(dx * s + dz * c),
        w = Math.abs(dx * c - dz * s),
        cs = Math.abs(Math.cos(d)),
        sn = Math.abs(Math.sin(d));
      return l < hl + (cs * T.size[2] + sn * T.size[0]) / 2 + gap && w < hw + (cs * T.size[0] + sn * T.size[2]) / 2 + 0.3;
    };
    if (this.near(x, z).some(box) || (!this.early && this.inPole(x, z, yaw, S))) return null;
    // Not beside a bridge, nor where the ground drops away under a wheel or right next to the car. At the start such a place still counts as taken, so the rest of the rows stay the same.
    let bad = W.bridges.some((b) => {
      const dx = x - b.x,
        dz = z - b.z,
        bs = Math.sin(b.yaw),
        bc = Math.cos(b.yaw);
      return Math.abs(dx * bs + dz * bc) < b.len / 2 + 10 && Math.abs(dx * bc - dz * bs) < b.w / 2 + 4;
    });
    {
      const y0 = W.heightAt(x, z);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          for (const [o, lim] of [
            [0, 0.42],
            [0.9, 0.75],
          ]) {
            const u = (hl * 0.75 + o) * a,
              v = (hw * 0.85 + o) * b;
            if (Math.abs(W.heightAt(x + s * u + c * v, z + c * u - s * v) - y0) > lim) bad = true;
          }
    }
    if (bad && !this.early) return null;
    const rnd = this.rnd,
      q = new THREE.Quaternion(),
      p = new THREE.Vector3(),
      one = new THREE.Vector3(1, 1, 1),
      grid = this.grid,
      /* a taxi is yellow whatever its body */ paint = kind === 'taxi' ? SPECS.taxi.colors : paints(look, S.colors),
      c0 = (rnd() * paint.length) | 0,
      /* in a city no two alike side by side */ row = here.core ? [] : this.near(x, z).filter((n) => n.look === look && Math.hypot(n.x - x, n.z - z) < 14),
      hex = paint.map((_, i) => paint[(c0 + i) % paint.length]).find((h) => !row.some((n) => n.hex === h)) ?? paint[c0],
      e: Spot = {
        x,
        z,
        yaw,
        kind,
        look,
        hex,
        color: new THREE.Color(hex),
        dust: 0.25 + rnd() * 0.3,
        m: new THREE.Matrix4(),
        car: null,
        ok: 0,
        gone: false,
        hide: false,
        tries: 0,
        sure,
      };
    Car.rest(this.x, S, x, z, yaw, p, q);
    e.m.compose(p, q, one);
    if (bad) e.gone = true;
    else this.spots.push(e);
    const k = cell(x, z);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(e);
    return e;
  }
  private tops = new Map<Look, [number, number, number]>();
  private top(l: Look) {
    let t = this.tops.get(l);
    if (!t) this.tops.set(l, (t = signTop(this.x.models.get(l), 'taxi').toArray()));
    return t;
  }
  private near(x: number, z: number) {
    const o: Spot[] = [],
      c = cell(x, z);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const l = this.grid.get(c + i * WIDE + j);
        if (l) for (const s of l) o.push(s);
      }
    return o;
  }
  /** Takes away the parked vehicles around a place, unless one is already a real car. */
  free(x: number, z: number, r: number) {
    this.spots = this.spots.filter((s) => {
      if (s.car || Math.hypot(s.x - x, s.z - z) > r + SPECS[s.look].size[2] * 0.2) return true;
      const k = cell(s.x, s.z);
      this.grid.set(
        k,
        this.grid.get(k)!.filter((o) => o !== s),
      );
      return false;
    });
  }
  /** The parked vehicle covering this point, with some space around it. */
  at(x: number, z: number, pad = 0.3) {
    for (const s of this.near(x, z)) {
      if (s.gone || s.ok === 2 || s.hide) continue;
      const S = SPECS[s.look].size,
        dx = x - s.x,
        dz = z - s.z,
        c = Math.cos(s.yaw),
        n = Math.sin(s.yaw);
      if (Math.abs(dx * c - dz * n) < S[0] / 2 + pad && Math.abs(dx * n + dz * c) < S[2] / 2 + pad) return s;
    }
    return null;
  }
  private build() {
    const own = (m: THREE.Material) => {
        const c = m.clone();
        c.userData = {};
        return c;
      },
      M = this.x.models,
      root = new THREE.Group();
    root.name = 'parked_rows';
    this.x.g.scene.add(root);
    const count = new Map<string, number>();
    for (const s of this.spots) count.set(SPECS[s.look].file, (count.get(SPECS[s.look].file) ?? 0) + 1);
    const list = (g: THREE.BufferGeometry, mat: THREE.Material, cap: number, glass = false): List => {
      const r = new THREE.BufferGeometry();
      for (const k of Object.keys(g.attributes)) r.setAttribute(k, g.attributes[k]);
      r.setIndex(g.index);
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4),
        b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      for (const e of [a, b]) e.setUsage(THREE.DynamicDrawUsage);
      r.setAttribute('iA', a);
      r.setAttribute('iB', b);
      const mesh = new THREE.InstancedMesh(r, mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = glass ? 2 : 0;
      mesh.count = 0;
      mesh.visible = false;
      root.add(mesh);
      return { mesh, a, b, n: 0, cap, has: new Array(cap).fill(null), fresh: false };
    };
    const plain = M.plain,
      make = (file: string, n: number) => {
        const kind = (Object.keys(SPECS) as Look[]).find((k) => SPECS[k].file === file)!,
          m = M.get(kind),
          body = m.far.body,
          cap = Math.min(n + (this.x.g.world.valley ? 40 : 0), 160);
        const shade = list(cluster(body[1], 0.2), plain, cap);
        this.x.g.engine.shade(shade.mesh, () => shade.n);
        const l = {
          near: list(body[2], plain, cap),
          mid: list(body[1], plain, cap),
          far: list(cluster(body[1], 0.3), plain, cap),
          glass: m.body.filter((p) => p.glass).map((p) => list(p.geo[Math.min(1, p.geo.length - 1)], p.mat, cap, true)),
          shade,
        };
        this.lists.set(file, l);
        return l;
      };
    for (const [file, n] of count) make(file, n);
    /* a tile can bring a kind of car that stood nowhere at the start */ this.late = (file) => make(file, 120);
    this.sign = list(SIGN.g, own(SIGN.mat()), 80);
    if (this.x.g.world.valley?.byhand?.some((b) => b.cars?.some((c) => c[3] === BRIDAL))) {
      const f = bridal(M.get('corolla').far.body[2]);
      this.wedding = M.loads.add(BRIDAL, f.g, f.mat);
    }
    if (this.x.g.world.valley?.byhand?.some((b) => b.cars?.some((c) => c[3] === 'ambulance'))) this.medic = M.loads.add('ambulance', MEDIC.g(), MEDIC.mat());
    if (M.loads.mat) {
      const m = own(M.loads.mat);
      this.loads = M.loads.all.map((l) => list(l.g, l.mat ? own(l.mat) : m, 24));
    }
  }
  /** A body that came after the title: with the next tile it may stand here, so its rows are made now. */
  prepare(l: Look) {
    const f = SPECS[l].file;
    if (!this.lists.has(f)) this.late(f);
  }
  /** Same test as for a real car: does a wall, stall or prop stand here? */
  private blocked(s: Spot) {
    const M = this.x.models.get(s.look),
      S = SPECS[s.look];
    s.m.decompose(_p, _q, _s);
    const h = (M.box.max.y - S.clear) / 2;
    _p.add(_v.set(0, S.clear + h + 0.12, 0).applyQuaternion(_q));
    return !!this.x.g.physics.world.intersectionWithShape(
      _p,
      _q,
      new RAPIER.Cuboid(M.hw * 0.95, h - 0.1, M.hl * 0.97),
      undefined,
      groups(0xffff, G.STATIC | G.PROP),
    );
  }
  /** Somebody is driving through the copy: a real car would appear inside him and throw both apart. It waits until he is out. */
  private taken(s: Spot) {
    const spot = { position: _p.setFromMatrixPosition(s.m), fwd: _v.set(Math.sin(s.yaw), 0, Math.cos(s.yaw)), model: this.x.models.get(s.look) };
    return this.x.list.some((q) => !q.parked && q.inside(spot));
  }
  /** Four times a second: swaps copies for real cars near the player and back. */
  tick(p: THREE.Vector3, speed: number, first: boolean) {
    const x = this.x,
      W = x.g.world,
      reach = REAL + Math.min(40, speed * 1.3);
    let made = 0,
      tests = 0;
    for (const s of this.spots) {
      /* the buggy is real from further off: in Sangar it has guns, which the copies do not */ const near = s.look === 'buggy' ? Math.max(reach, 115) : reach,
        d = Math.hypot(s.x - p.x, s.z - p.z);
      if (s.gone) {
        if (!s.car && d > 700) s.gone = false;
        else if (!s.car) continue;
      }
      if (d > SHOW + 40 && !s.car) continue;
      if (s.day && (first || d > 150 || !this.f.intersectsSphere(this.ball.set(_v.set(s.x, p.y, s.z), 4)))) s.away = crush(x.g.sky.time) < 0.3;
      s.hide = !!s.away || (!s.sure && !W.isClear(s.x, s.z, 3));
      if (s.car) {
        const c = s.car;
        if (c.gone) {
          s.car = null;
          s.gone = true;
        } else if (!c.parked) {
          s.car = null;
          s.gone = true;
        } else {
          const moved = Math.hypot(c.position.x - s.x, c.position.z - s.z) > 0.35 || c.health < c.maxHealth;
          if (moved) {
            s.gone = true;
            if (d > 290) {
              c.remove();
              s.car = null;
            }
          } else if (d > near + 9) {
            c.remove();
            s.car = null;
          }
        }
        continue;
      }
      if (s.ok === 0 && d < 92 && (first || tests < 6)) {
        tests++;
        s.ok = this.blocked(s) ? 2 : 1;
        // Something stands there: try a little further along the row, both ways.
        if (s.ok === 2 && s.tries < 4) {
          const f = (s.tries % 2 ? -1 : 1) * (1.1 + s.tries * 1.1),
            i = this.spots.indexOf(s);
          s.gone = true;
          const e = this.put(s.x + Math.sin(s.yaw) * f, s.z + Math.cos(s.yaw) * f, s.yaw, s.kind, 1.2, 0.4, s.look) ?? s;
          e.tries = s.tries + 1;
          if (e !== s) {
            this.spots.pop();
            this.spots[i] = e;
          } else {
            s.gone = false;
            s.ok = s.tries < 4 ? 0 : 2;
          }
        }
      }
      if (s.ok === 2 || s.hide) continue;
      if (d < near && s.ok === 1 && (first || made < 3) && x.list.length < 70 && !this.taken(s)) {
        made++;
        const c = new Car(x, s.kind, { x: s.x, z: s.z, yaw: s.yaw, color: s.hex, look: s.look });
        c.parked = true;
        c.checked = true;
        c.trailer?.remove();
        c.trailer = null;
        c.dust = s.dust;
        c.vis.carry(x.models.loads.mesh(this.loadOf(s)));
        s.car = c;
      }
    }
  }
  /** Every frame: fills the lists with what the camera sees. */
  draw() {
    const cam = this.x.g.camera,
      c = cam.position;
    cam.updateMatrixWorld();
    this.f.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const all: List[] = [this.sign, ...this.loads];
    for (const l of this.lists.values()) all.push(l.near, l.mid, l.far, l.shade, ...l.glass);
    for (const l of all) l.n = 0;
    const add = (l: List, s: Spot, m: THREE.Matrix4, sign = false) => {
      if (l.n >= l.cap) return;
      if (l.has[l.n] === s) {
        l.n++;
        return;
      }
      l.has[l.n] = s;
      l.fresh = true;
      m.toArray(l.mesh.instanceMatrix.array, l.n * 16);
      if (!sign) {
        const a = l.a.array,
          o = l.n * 4;
        a[o] = s.color.r;
        a[o + 1] = s.color.g;
        a[o + 2] = s.color.b;
        a[o + 3] = s.dust + (s.kind === 'taxi' ? (s.look === 'wagon' ? 6 : 2) : s.look === 'surf' ? 4 : 0);
      }
      l.n++;
    };
    for (const s of this.spots) {
      if (s.car || s.gone || s.ok === 2 || s.hide) continue;
      const d = Math.hypot(s.x - c.x, s.z - c.z);
      if (d > SHOW) continue;
      const l = this.lists.get(SPECS[s.look].file) ?? this.late(SPECS[s.look].file);
      if (d < 90) add(l.shade, s, s.m);
      this.ball.center.setFromMatrixPosition(s.m);
      this.ball.center.y += 1;
      this.ball.radius = 4.5;
      if (!this.f.intersectsSphere(this.ball)) continue;
      add(d < L1 ? l.near : d < L2 ? l.mid : l.far, s, s.m);
      if (d < 160) for (const g of l.glass) add(g, s, s.m);
      const load = d < 200 ? this.loadOf(s) : -1;
      if (load >= 0) add(this.loads[load], s, s.m, true);
      if (s.kind === 'taxi' && d < 130) add(this.sign, s, _m.copy(s.m).multiply(_m2.makeTranslation(...this.top(s.look))), true);
    }
    for (const l of all) {
      l.mesh.count = l.n;
      l.mesh.visible = l.n > 0;
      if (l.fresh)
        for (const a of [l.mesh.instanceMatrix, l.a]) {
          a.addUpdateRange(0, l.n * a.itemSize);
          a.needsUpdate = true;
        }
      l.fresh = false;
    }
  }
}
const _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  _m2 = new THREE.Matrix4();
