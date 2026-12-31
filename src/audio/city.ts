import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import { here, type CityId } from '../city';
import { life } from '../city/life';
import type { Ambience } from './ambience';
import { CAP, type Mixer } from './mixer';
/** What a city of tiles tells about its sound (src/city/<id>/sound.ts). */
export interface Place {
  quarter(x: number, z: number): [homes: number, roofs: number, hum: number];
  /** lanes with a roof over them */ roofed(x: number, z: number): boolean;
  /** 0..1 how much is bought and sold at this hour */ trade(h: number): number;
  /** loop, x, z, metres above the ground, level, full level within, heard within, hours */
  spots: [string, number, number, number, number, number, number, number, number][];
  /** houses with a big generator: x, z */ power: number[];
}
const LIST: Partial<Record<CityId, () => Promise<{ default: Place }>>> = { kabul: () => import('../city/kabul/sound') };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hours = (h: number, a: number, b: number, e = 0.7) => step(a - e, a + e, h) * (1 - step(b - e, b + e, h));
const hash = (x: number, z: number) => {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const rnd = Math.random;
/** The power is off in a block: most evenings, and for some hours of the day. */
export function cut(x: number, z: number, H: number) {
  const i = Math.floor(x / 256),
    k = Math.floor(z / 256),
    noon = 9 + 5 * hash(k, i);
  return (H > 17.4 && H < 21.8 && hash(i, k) < 0.7) || (H > noon && H < noon + 2.2);
}
const BEDS = ['k_traffic', 'k_city', 'k_night', 'k_bazaar', 'k_lane', 'k_kids'] as const;
type Bed = (typeof BEDS)[number];
/** How loud a main road is beside a small one. */
const ROAD: Record<string, number> = { primary: 1, secondary: 0.85, tertiary: 0.65 };
interface Source {
  name: string;
  x: number;
  y: number;
  z: number;
  vol: number;
  ref: number;
  reach: number;
  on(H: number): boolean;
  h: LoopHandle | null;
}
export interface Now {
  x: number;
  y: number;
  z: number;
  H: number;
  /** 1 in the open */ out: number;
  high: number;
  calm: number;
  /** calm, and nobody has shot */ easy: number;
  rain: number;
  blow: number;
  cold: number;
  /** house fronts all round */ lane: number;
  tree: number;
  /** under the Dark Army: no music, no children out */ quiet: boolean;
  /** no mission runs */ free: boolean;
}
export class CitySound {
  private place: Place | null = null;
  private lev = Object.fromEntries(BEDS.map((b) => [b, 0])) as Record<Bed, number>;
  private bed: Partial<Record<Bed, LoopHandle>> = {};
  private still = Object.fromEntries(BEDS.map((b) => [b, 0])) as Record<Bed, number>;
  private fixed: Source[] = [];
  /** generators in front of the shops round him */ private small = new Map<string, Source>();
  private look = 0;
  private road: { p: number[]; k: number; near: number } | null = null;
  private quarter = [0, 0, 0.6];
  private town = 0;
  /** An ice cream cart on its way through the lanes. */
  private cart: { p: number[]; k: number; dir: number; at: THREE.Vector3; t: number; h: LoopHandle } | null = null;
  private next = { horn: 3, bus: 40, smith: 2, dogs: 6, ice: 60, keeper: 20, myna: 5, dove: 8, hawk: 25, shutter: 4 };
  constructor(
    private g: Game,
    private m: Mixer,
    private amb: Ambience,
  ) {}
  init() {
    void LIST[here.id]?.()
      .then(({ default: p }) => {
        const w = this.g.world,
          add = (name: string, x: number, z: number, up: number, vol: number, ref: number, reach: number, on: Source['on']) =>
            this.fixed.push({ name, x, y: up, z, vol, ref, reach, on, h: null });
        for (const [n, x, z, up, vol, ref, reach, a, b] of p.spots) {
          const r = w.nearestRoad(x, z, 40),
            q = r?.road.p,
            t = r ? Math.max(0, 1 - (r.road.w / 2 + 1) / Math.max(0.1, r.dist)) : 0;
          /* at the edge of the lane, not inside a house */ add(n, q ? x + (q[r!.k] - x) * t : x, q ? z + (q[r!.k + 2] - z) * t : z, up, vol, ref, reach, (H) => H > a && H < b);
        }
        for (let i = 0; i < p.power.length; i += 2) {
          const [x, z] = [p.power[i], p.power[i + 1]];
          add('k_gen_big', x, z, 1, 0.75, 9, 130, (H) => cut(x, z, H));
        }
        this.place = p;
      })
      .catch((e: unknown) => console.warn('the sound of this city cannot be loaded', e));
  }
  /** 0..1: he stands in a bazaar that is open, not on the hill above it. */
  market(x: number, z: number, H: number, quiet: boolean, high: number) {
    if (!this.place || !life) return 0;
    return step(0.3, 0.85, life.town(x, z)) * this.place.trade(H) * (quiet ? 0.6 : 1) * (1 - step(0.2, 0.7, high));
  }
  /** Hard ground: beside a tarred main road, and in the roofed lanes of the bazaar. */
  paved(x: number, z: number) {
    const r = this.g.world.nearestRoad(x, z, 16, 6.5);
    return (!!r?.road.paved && r.dist < r.road.w / 2 + 7) || !!this.place?.roofed(x, z);
  }
  private set(b: Bed, v: number, e: number) {
    this.lev[b] += (clamp(v, 0, 1.2) - this.lev[b]) * Math.min(1, e * 1.2);
    const l = this.lev[b],
      h = this.bed[b];
    if (l > 0.04) {
      this.still[b] = 0;
      if (h) h.set({ vol: l });
      else if (this.m.has(b) && this.m.live < CAP - 6) this.bed[b] = this.m.loop(b, { vol: l * 0.2 });
    } else if (h && (this.still[b] += e) > 4) {
      h.stop(0.5);
      this.bed[b] = undefined;
    }
  }
  private due(k: keyof CitySound['next'], e: number, mean: number) {
    if ((this.next[k] -= e) > 0) return false;
    this.next[k] = mean * (0.45 + rnd() * 1.1);
    return true;
  }
  private tend(q: Source, x: number, z: number, H: number, there = true) {
    const d = Math.hypot(q.x - x, q.z - z),
      on = there && q.on(H);
    if (on && !q.h && d < q.reach && this.m.live < CAP - 6)
      q.h = this.m.loop(q.name, { pos: new THREE.Vector3(q.x, this.g.world.heightAt(q.x, q.z) + q.y, q.z), vol: q.vol, ref: q.ref });
    else if (q.h && (!on || d > q.reach * 1.25)) {
      q.h.stop(1.2);
      q.h = null;
    }
  }
  private shops(x: number, z: number, r: number) {
    return this.g.world.live.all('shops').flatMap((l) => l.filter((s) => Math.hypot(s.x - x, s.z - z) < r));
  }
  /** Once a second: the street, the quarter, the shops round him. */
  private see(n: Now) {
    const { x, z } = n,
      r = this.g.world.nearestRoad(x, z, 110, 6.5);
    this.road = r ? { p: r.road.p, k: r.k, near: (1 - step(8, 100, r.dist)) * (ROAD[r.road.cls] ?? 0.5) } : null;
    this.quarter = [0, 0, 0];
    for (const a of [-60, 0, 60]) for (const b of [-60, 0, 60]) this.place!.quarter(x + a, z + b).forEach((v, i) => (this.quarter[i] += v / 9));
    this.town = life?.town(x, z) ?? 0;
    const near = this.shops(x, z, 50)
        .filter((s) => hash(s.x, s.z) < 0.08)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
        .slice(0, 3),
      keep = new Set<string>();
    for (const s of near) {
      const k = `${Math.round(s.x)},${Math.round(s.z)}`;
      keep.add(k);
      if (!this.small.has(k)) this.small.set(k, { name: 'k_gen', x: s.x, y: 0.5, z: s.z, vol: 0.5, ref: 3, reach: 50, on: (H) => H > 7.5 && H < 21.5 && cut(s.x, s.z, H), h: null });
    }
    for (const [k, q] of this.small) {
      this.tend(q, x, z, n.H, keep.has(k));
      if (!keep.has(k)) this.small.delete(k);
    }
    for (const q of this.fixed) this.tend(q, x, z, n.H);
  }
  /** Along the lane he stands near, from one side to the other. */
  private send(n: Now) {
    const r = this.g.world.nearestRoad(n.x, n.z, 70, 3);
    if (!r || this.cart || this.m.live > CAP - 6) return;
    const p = r.road.p,
      dir = rnd() < 0.5 ? 3 : -3;
    let k = r.k;
    while (p[k - dir] !== undefined && Math.hypot(p[k] - n.x, p[k + 2] - n.z) < 85) k -= dir;
    const at = new THREE.Vector3(p[k], this.g.world.heightAt(p[k], p[k + 2]) + 1.4, p[k + 2]);
    this.cart = { p, k, dir, at, t: 150, h: this.m.loop('k_ice', { pos: at, vol: 0.55, ref: 7 }) };
  }
  private push(c: NonNullable<CitySound['cart']>, e: number) {
    const X = c.p[c.k + c.dir],
      Z = c.p[c.k + c.dir + 2],
      at = c.at;
    if (X === undefined) c.t = Math.min(c.t, 0);
    else {
      const d = Math.hypot(X - at.x, Z - at.z);
      if (d < 1) c.k += c.dir;
      else {
        at.x += ((X - at.x) / d) * Math.min(d, 1.2 * e);
        at.z += ((Z - at.z) / d) * Math.min(d, 1.2 * e);
      }
    }
    at.y = this.g.world.heightAt(at.x, at.z) + 1.4;
  }
  update(e: number, n: Now) {
    if (!this.place) return;
    if ((this.look -= e) <= 0) {
      this.look = 1;
      this.see(n);
    }
    const { x, z, H, out } = n,
      m = this.m,
      w = this.g.world,
      A = this.amb,
      cars = clamp((life?.cars(H) ?? 0) / 1.15, 0, 1.05) * (n.quiet ? 0.6 : 1),
      near = this.road?.near ?? 0,
      street = near * cars * (1 - 0.25 * n.rain),
      [homes, roofs, hum] = this.quarter,
      market = this.market(x, z, H, n.quiet, n.high) * (1 - 0.45 * n.rain),
      roofed = this.place.roofed(x, z) ? step(0.4, 0.8, n.lane) : 0,
      day = hours(H, 6, 19);
    this.set('k_traffic', 0.8 * street * out, e);
    this.set('k_city', (0.5 + 0.5 * n.high) * hum * step(0.15, 0.6, cars) * (1 - 0.65 * street) * out, e);
    this.set('k_night', 0.8 * hum * (1 - step(0.15, 0.6, cars)) * out, e);
    this.set('k_bazaar', 0.95 * market * (1 - 0.85 * roofed) * out, e);
    this.set('k_lane', market * roofed * out, e);
    const kids = n.quiet ? 0 : homes * hours(H, 14, 18.4) * n.easy;
    this.set('k_kids', 0.8 * kids * (1 - 0.7 * street) * out, e);

    if (street > 0.1 && this.road && this.due('horn', e, 5 / (0.25 + street))) {
      // somewhere along the road, never right beside him: there the real cars sound
      const { p, k } = this.road,
        q = clamp(k + 3 * Math.round((rnd() - 0.5) * 60), 0, p.length - 3),
        i = q - (q % 3),
        d = Math.hypot(p[i] - x, p[i + 2] - z);
      if (d > 28 && d < 260) m.shot('k_horn', (0.6 + 0.4 * rnd()) * out, 0.88 + 0.24 * rnd(), true, p[i], p[i + 1] + 1, p[i + 2]);
    } else if (street <= 0.1 && cars > 0.3 && this.due('horn', e, 14)) A.far('k_horn', 90, 260, 0.8 * out, 1);
    if (cars > 0.3 && this.due('bus', e, 95)) A.far('k_horn_bus', 80, 240, out, 2);

    /* over the ringing of the thin metal, the blows on the anvil of the nearest workshop */ const forge = this.fixed.find((q) => q.name === 'k_smiths' && q.h && Math.hypot(q.x - x, q.z - z) < 90);
    if (forge && this.due('smith', e, 2.6))
      m.shot('hammer', 1.2, 0.86 + 0.14 * rnd(), true, forge.x + 5 * (rnd() - 0.5), w.heightAt(forge.x, forge.z) + 0.8, forge.z + 5 * (rnd() - 0.5), 14);
    if (cars < 0.3 && n.easy > 0.4 && this.due('dogs', e, 9)) A.far('dog', 40, 120, 0.9 * out, 6);

    const opening = hours(H, 7, 8.8, 0.3) + hours(H, 18, 20, 0.3);
    if (this.town > 0.4 && opening > 0.3 && this.due('shutter', e, 9)) {
      const l = this.shops(x, z, 45),
        s = l[Math.floor(rnd() * l.length)];
      if (s) m.shot('k_shutter', 0.9 * out, 0.92 + 0.16 * rnd(), true, s.x, s.fy + 1.5, s.z);
    }

    const c = this.cart;
    if (c) {
      this.push(c, e);
      c.t -= e;
      if (c.t <= 0 || Math.hypot(c.at.x - x, c.at.z - z) > 170 || n.quiet) {
        c.h.stop(2);
        this.cart = null;
      } else c.h.set({ pos: c.at, vol: 0.55 * out });
    } else if (n.free && n.calm > 0.5 && !n.quiet && n.cold < 0.35 && homes + market > 0.35 && hours(H, 12, 19) > 0.5 && this.due('ice', e, 200)) this.send(n);

    if (n.easy < 0.4) return;
    if (roofs > 0.35 && hours(H, 6.8, 8.6, 0.4) + hours(H, 15.8, 18.4, 0.4) > 0.5 && this.due('keeper', e, 38 / roofs)) {
      // a man on his roof sends the pigeons up
      const a = rnd() * 6.2832,
        d = 35 + 70 * rnd();
      A.at('k_whistle', a, d, out, 8);
      if (rnd() < 0.6) A.at('k_whistle', a, d, 0.9 * out, 8, 1.6 + rnd());
      if (rnd() < 0.5) A.at('pigeons_up', a, d, 0.9 * out, 10, 2.4 + rnd());
    }
    if (day > 0.4 && this.due('myna', e, 11 - 6 * hours(H, 5.8, 9))) A.far('k_myna', 9, 38, out * (1 - 0.5 * street), 6);
    if (day > 0.3 && (n.tree > 0.1 || homes > 0.4) && this.due('dove', e, 17 - 8 * hours(H, 5.5, 9.5))) A.far('k_dove', 9, 34, out * (1 - 0.5 * street), 6);
    if (hours(H, 9, 17) > 0.6 && this.due('hawk', e, 55)) A.far('k_hawk', 30, 120, out, 45);
  }
  /** For tests. */
  get state() {
    return {
      ...Object.fromEntries(BEDS.map((b) => [b, +this.lev[b].toFixed(2)])),
      quarter: this.quarter.map((v) => +v.toFixed(2)),
      loops: [...this.fixed, ...this.small.values()].filter((q) => q.h).map((q) => q.name),
      cart: !!this.cart,
    };
  }
}
