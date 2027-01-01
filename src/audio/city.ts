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
  /** lanes full of metal workshops: x, z */ forges: number[];
  /** a market of birds: x, z, m */ birds?: [number, number, number];
  /** junctions with a jam from morning to evening: x, z, m */ jams: number[];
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
const BEDS = ['k_traffic', 'k_jam', 'k_city', 'k_night', 'k_bazaar', 'k_lane', 'k_kids'] as const;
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
  /** its own pitch */ rate?: number;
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
  /** workshops along the lanes of the smiths */ private forges: THREE.Vector3[] = [];
  /** 0..1: people are few and far between here, a lane of homes or a hill */ few = 0;
  /** 0..1: in the thick of a bazaar, where single steps and voices drown */ thick = 0;
  /** 0..1: among the cages of a bird market */ birds = 0;
  /** 0..1: in the middle of a traffic jam */ jam = 0;
  /** stray dogs of the night, each with a place and a voice of its own */ private strays = [0, 1, 2, 3].map((i) => ({ a: rnd() * 6.2832, d: 16 + 14 * i + 10 * rnd(), r: [0.9, 1.14, 0.96, 1.05][i] }));
  /** 0..1: under the roof of a bazaar */ roof = 0;
  /** 0..1: on a hill above the city */ hill = 0;
  /** Men who mend a main road at night, now and then: heard from afar, never reached. */
  private works: { at: THREE.Vector3; h: LoopHandle } | null = null;
  private mend(n: Now) {
    const { x, z, H } = n,
      W = this.works,
      on = (H > 21.5 || H < 4.3) && n.rain < 0.3 && !n.quiet;
    if (W) {
      const d = Math.hypot(W.at.x - x, W.at.z - z);
      if (on && d > 100 && d < 330) return void W.h.set({ vol: this.toil() });
      W.h.stop(3);
      this.works = null;
    }
    if (!on || this.m.live > CAP - 6) return;
    const r = this.g.world.nearestRoad(x, z, 260, 8),
      p = r?.road.p;
    if (!r || !p || !ROAD[r.road.cls]) return;
    for (let i = 3; i < p.length; i += 3)
      for (const k of [r.k + i, r.k - i]) {
        const d = p[k] === undefined ? 0 : Math.hypot(p[k] - x, p[k + 2] - z);
        if (d < 150 || d > 260) continue;
        /* not every road is dug up */ if (hash(Math.floor(p[k] / 400), Math.floor(p[k + 2] / 400)) > 0.6) return;
        const at = new THREE.Vector3(p[k], p[k + 1] + 1, p[k + 2]);
        this.works = { at, h: this.m.loop('k_works', { pos: at, vol: this.toil(), ref: 26 }) };
        return;
      }
  }
  /** They work for some seconds, then it is quiet for a minute or more. */
  private toil() {
    const t = this.g.time % 210;
    return 0.4 * step(0, 4, t) * (1 - step(18, 24, t));
  }
  /** An ice cream cart on its way through the lanes. */
  private cart: { p: number[]; k: number; dir: number; at: THREE.Vector3; t: number; h: LoopHandle } | null = null;
  private next = { horn: 3, bus: 40, smith: 2, dogs: 6, ice: 60, keeper: 20, myna: 5, dove: 8, hawk: 25, shutter: 4, file: 5 };
  private horned = '';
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
          add('k_gen_big', x, z, 1, 0.35, 7, 70, (H) => cut(x, z, H));
        }
        for (let i = 0; i < p.forges.length; i += 2) {
          const r = w.nearestRoad(p.forges[i], p.forges[i + 1], 60);
          if (!r) continue;
          const q = r.road.p,
            off = r.road.w / 2 + 1.2;
          let gone = 99,
            side = 1;
          for (let k = 0; k + 5 < q.length; k += 3) {
            const [ax, az] = [q[k], q[k + 2]],
              dx = q[k + 3] - ax,
              dz = q[k + 5] - az,
              l = Math.hypot(dx, dz) || 1;
            for (let t = 0; t < l; t += 2) {
              gone += 2;
              const x = ax + (dx * t) / l,
                z = az + (dz * t) / l;
              if (gone < 13 || Math.hypot(x - p.forges[i], z - p.forges[i + 1]) > 75) continue;
              gone = 0;
              side = -side;
              if (this.forges.length % 2 === 0) add('k_forge', x - (dz / l) * off * side, z + (dx / l) * off * side, 0.7, 2.6, 5, 40, (H) => H > 8 && H < 17.5);
              this.forges.push(new THREE.Vector3(x - (dz / l) * off * side, w.heightAt(x, z) + 0.8, z + (dx / l) * off * side));
            }
          }
        }
        this.place = p;
      })
      .catch((e: unknown) => console.warn('the sound of this city cannot be loaded', e));
  }
  /** 0..1: he stands in a bazaar that is open, not on the hill above it. */
  market(x: number, z: number, H: number, quiet: boolean, high: number) {
    if (!this.place || !life) return 0;
    /* a lane of homes has a shop here and there, no bazaar, unless a main street is near */ const homes = 1 - Math.min(1, 1.6 * this.quarter[0]) * (1 - (this.road?.near ?? 0));
    return step(0.3, 0.85, life.town(x, z)) * homes * this.place.trade(H) * (quiet ? 0.6 : 1) * (1 - step(0.2, 0.7, high));
  }
  /** Hard ground: beside a tarred main road, and in the roofed lanes of the bazaar. */
  paved(x: number, z: number) {
    const r = this.g.world.nearestRoad(x, z, 16, 6.5);
    return (!!r?.road.paved && r.dist < r.road.w / 2 + 7) || !!this.place?.roofed(x, z);
  }
  private set(b: Bed, v: number, e: number) {
    this.lev[b] += (clamp(v, 0, 2.2) - this.lev[b]) * Math.min(1, e * 1.2);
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
    /* horns come in twos and threes, then none for a while */ this.next[k] = k === 'horn' ? (rnd() < 0.4 ? 0.3 + 0.9 * rnd() : mean * (0.5 + 2.6 * rnd() * rnd())) : mean * (0.45 + rnd() * 1.1);
    return true;
  }
  private tend(q: Source, x: number, z: number, H: number, there = true) {
    const d = Math.hypot(q.x - x, q.z - z),
      on = there && q.on(H);
    if (on && !q.h && d < q.reach && this.m.live < CAP - 6)
      q.h = this.m.loop(q.name, { pos: new THREE.Vector3(q.x, this.g.world.heightAt(q.x, q.z) + q.y, q.z), vol: q.vol, ref: q.ref, rate: q.rate });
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
        .filter((s) => hash(s.x, s.z) < 0.16)
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
        .slice(0, 3),
      keep = new Set<string>();
    for (const s of near) {
      const k = `${Math.round(s.x)},${Math.round(s.z)}`;
      keep.add(k);
      if (!this.small.has(k)) this.small.set(k, { name: 'k_gen', x: s.x, y: 0.5, z: s.z, vol: 1, ref: 14, reach: 45, rate: 0.92 + 0.16 * hash(s.x + 1, s.z), on: (H) => H > 7.5 && H < 21.5 && cut(s.x, s.z, H), h: null });
    }
    /* the nearest one is the one he hears, the others hum behind it */ near.forEach((s, i) => (this.small.get(`${Math.round(s.x)},${Math.round(s.z)}`)!.vol = [1.7, 1.2, 1][i]));
    for (const [k, q] of this.small) {
      this.tend(q, x, z, n.H, keep.has(k));
      /* the load on it changes */ const w = 0.5 + 0.5 * Math.sin(this.g.time * 0.23 + 40 * (q.rate ?? 1));
      q.h?.set({ vol: q.vol * (0.9 + 0.1 * w), rate: (q.rate ?? 1) * (1.012 - 0.03 * w) });
      if (!keep.has(k)) this.small.delete(k);
    }
    for (const q of this.fixed) this.tend(q, x, z, n.H);
    this.mend(n);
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
      day = hours(H, 6, 19),
      J = this.place.jams;
    let jam = 0;
    for (let i = 0; i < J.length; i += 3) jam = Math.max(jam, 1 - step(0.45 * J[i + 2], J[i + 2], Math.hypot(J[i] - x, J[i + 1] - z)));
    jam *= hours(H, 6.8, 19.5) * (n.quiet ? 0.5 : 1);
    this.thick = market;
    this.jam = jam;
    this.roof = roofed;
    this.hill = n.high;
    const B = this.place.birds;
    this.birds = B ? 1 - step(0.6 * B[2], B[2], Math.hypot(B[0] - x, B[1] - z)) : 0;
    this.few = clamp(Math.max(n.high, homes) * (1 - market) * (1 - 0.8 * street));
    this.set('k_traffic', 1.35 * street * (1 - 0.1 * market) * (1 - 0.6 * jam) * (cut(x, z, H) ? 0.3 : 1) * out, e);
    this.set('k_jam', 1.5 * jam * out, e);
    this.set('k_city', 0.65 * hum * step(0.15, 0.6, cars) * (1 - 0.65 * street) * out, e);
    this.set('k_night', 0.8 * hum * (1 - step(0.15, 0.6, cars)) * out, e);
    this.set('k_bazaar', 1.3 * market * (1 - 0.6 * jam) * (1 - 0.85 * roofed) * (1 - 0.6 * this.birds) * out, e);
    this.set('k_lane', 0.85 * market * roofed * (1 - 0.6 * this.birds) * out, e);
    const kids = n.quiet ? 0 : homes * hours(H, 14, 18.4) * n.easy;
    this.set('k_kids', 1.1 * kids * (1 - 0.7 * street) * (1 - n.high) * out, e);

    if (street > 0.1 && this.road && this.due('horn', e, (5 - 3 * jam) / (0.25 + street))) {
      // somewhere along the road, never right beside him: there the real cars sound
      const a = rnd() * 6.2832,
        b = 25 + 190 * rnd() ** 1.4,
        r = w.nearestRoad(x + Math.cos(a) * b, z + Math.sin(a) * b, 70, 6.5);
      if (r) {
        const p = r.road.p,
          i = r.k,
          j = p[i + 3] === undefined ? i - 3 : i + 3,
          t = rnd(),
          X = p[i] + (p[j] - p[i]) * t,
          Z = p[i + 2] + (p[j + 2] - p[i + 2]) * t,
          s = `${Math.round(X / 25)},${Math.round(Z / 25)}`,
          q = rnd();
        /* not twice running from one spot */ if (Math.hypot(X - x, Z - z) > 20 && s !== this.horned) {
          this.horned = s;
          m.shot(q < 0.97 ? 'k_horn' : 'k_horn_bus', (0.6 + 0.4 * rnd()) * out, 0.8 + 0.36 * rnd(), true, X, p[i + 1] + 1, Z);
        }
      }
    } else if (street <= 0.1 && cars > 0.3 && this.due('horn', e, 14)) A.far('k_horn', 90, 260, 0.8 * out, 1);
    if (cars > 0.3 && this.due('bus', e, 150)) A.far('k_horn_bus', 80, 240, out, 2);

    // the nearest workshops work side by side, never quite together
    if (hours(H, 8, 17.5) > 0.5 && this.due('smith', e, rnd() < 0.15 ? 5.5 : 1.7)) {
      const l = this.forges
          .map((p) => ({ p, d: Math.hypot(p.x - x, p.z - z) }))
          .filter((q) => q.d > 5 && q.d < 60)
          .sort((p, q) => p.d - q.d),
        q = l[Math.floor(rnd() * rnd() * Math.min(4, l.length))];
      if (q) m.shot(rnd() < 0.5 ? 'k_anvil' : 'hammer', 1.5 * out, 0.86 + 0.2 * hash(q.p.x, q.p.z), true, q.p.x, q.p.y, q.p.z, 11);
    }
    if (hours(H, 8, 17.5) > 0.5 && this.due('file', e, 7)) {
      const l = this.forges.filter((p) => Math.hypot(p.x - x, p.z - z) < 25),
        q = l[Math.floor(rnd() * l.length)];
      if (q) m.shot('k_file', 1.3 * out, 0.9 + 0.2 * rnd(), true, q.x, q.y, q.z);
    }
    if (cars < 0.3 && n.easy > 0.4 && this.due('dogs', e, 9)) {
      const q = this.strays[Math.floor(rnd() * this.strays.length)];
      q.a += 0.3 * (rnd() - 0.5);
      /* in the still of the night a bark carries, bright as it is */ const bark = (a: number, d: number, vol: number, rate: number, late = 0) => {
        const X = x + Math.cos(a) * d,
          Z = z + Math.sin(a) * d;
        m.shot('dog', vol * out, rate, true, X, w.heightAt(X, Z) + 1, Z, 26, late, 9000);
      };
      bark(q.a, q.d, 2, q.r * (0.97 + 0.06 * rnd()));
      /* another answers from farther off */ if (rnd() < 0.4) bark(q.a + 2 + 2 * rnd(), q.d + 30, 1.8, q.r > 1 ? 0.84 : 1.12, 1.2 + 1.5 * rnd());
    }

    const opening = hours(H, 7, 8.8, 0.3) + hours(H, 18, 20, 0.3);
    if (this.town > 0.4 && opening > 0.3 && this.due('shutter', e, 6)) {
      const l = this.shops(x, z, 24),
        s = l[Math.floor(rnd() * l.length)];
      if (s) m.shot('k_shutter', 1.5 * out, 0.92 + 0.16 * rnd(), true, s.x, s.fy + 1.5, s.z);
    }

    const c = this.cart;
    if (c) {
      this.push(c, e);
      c.t -= e;
      if (c.t <= 0 || Math.hypot(c.at.x - x, c.at.z - z) > 170 || n.quiet) {
        c.h.stop(2);
        this.cart = null;
      } else c.h.set({ pos: c.at, vol: 0.55 * out });
    } else if (n.free && n.calm > 0.5 && !n.quiet && n.cold < 0.35 && n.high < 0.5 && homes + market > 0.35 && hours(H, 12, 19) > 0.5 && this.due('ice', e, 200)) this.send(n);

    if (n.easy < 0.4) return;
    if (roofs > 0.35 && hours(H, 6.8, 8.6, 0.4) + hours(H, 15.8, 18.4, 0.4) > 0.5 && this.due('keeper', e, 38 / roofs)) {
      // a man on his roof sends the pigeons up
      const a = rnd() * 6.2832,
        d = 35 + 70 * rnd();
      A.at('k_whistle', a, d, out, 8);
      if (rnd() < 0.6) A.at('k_whistle', a, d, 0.9 * out, 8, 1.6 + rnd());
      if (rnd() < 0.5) A.at('pigeons_up', a, d, 0.9 * out, 10, 2.4 + rnd());
    }
    if (day > 0.4 && n.high < 0.5 && this.due('myna', e, 11 - 6 * hours(H, 5.8, 9))) A.far('k_myna', 9, 38, out * (1 - 0.5 * street), 6);
    if (day > 0.3 && n.high < 0.5 && (n.tree > 0.1 || homes > 0.4) && this.due('dove', e, 17 - 8 * hours(H, 5.5, 9.5))) A.far('k_dove', 9, 34, out * (1 - 0.5 * street), 6);
    if (hours(H, 9, 17) > 0.6 && this.due('hawk', e, 55 - 38 * n.high)) A.far('k_hawk', 30, 120 - 60 * n.high, out, 45 - 20 * n.high);
  }
  /** For tests. */
  get state() {
    return {
      ...Object.fromEntries(BEDS.map((b) => [b, +this.lev[b].toFixed(2)])),
      hill: +this.hill.toFixed(2),
      roof: +this.roof.toFixed(2),
      birds: +this.birds.toFixed(2),
      quarter: this.quarter.map((v) => +v.toFixed(2)),
      loops: [...this.fixed, ...this.small.values()].filter((q) => q.h).map((q) => `${q.name}@${Math.round(Math.hypot(q.x - this.m.lx, q.z - this.m.lz))}`),
      cart: !!this.cart,
      works: !!this.works,
    };
  }
}
