import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import { here } from '../city';
import { nameId } from '../world/town/sites';
import { PLACES } from '../world/town/places/list';
import { ditchAt, ditchCells } from '../world/ground';
import { CitySound } from './city';
import { Lakes } from './lakes';
import { Stirring } from './stirring';
import { Rooms } from './rooms';
import { CAP, type Mixer } from './mixer';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 inside the hours a..b with soft edges of `e` hours. */
const hours = (h: number, a: number, b: number, e = 1) => step(a - e, a + e, h) * (1 - step(b - e, b + e, h));
const CELL = 32,
  key = (x: number, z: number) => Math.floor((x + 4096) / CELL) * 1024 + Math.floor((z + 4096) / CELL);
const BEDS = [
  'wind',
  'wind_high',
  'gust',
  'wind_holes',
  'leaves',
  'wheat',
  'crickets',
  'bazaar',
  'crowd',
  'birds',
  'kids_far',
  'crowd_kids',
  'rain_ground',
  'rain_roof',
  'rain_leaves',
  'dust_hiss',
] as const;
type Bed = (typeof BEDS)[number];
const zero = () => Object.fromEntries(BEDS.map((b) => [b, 0])) as Record<Bed, number>;
const RAYS = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0.7, 0.71, 0],
  [-0.7, 0.71, 0],
].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

/** Work heard from its own spot: loop, x, z, metres above the ground, level, full level within, heard within, hours. */
type Work = [string, number, number, number, number, number, number, number, number];
const WORK: Work[] = [
  // treadle machines stand in the open tailor shops of the town layout
  ['sewing', 75, -208, 0.8, 0.6, 2.5, 28, 8, 18],
  ['sewing', 198, -219, 0.8, 0.6, 2.5, 28, 8.5, 17.5],
  ['sewing', 305, -250, 0.8, 0.6, 2.5, 28, 8, 18],
  ['sewing', 568, -240, 0.8, 0.6, 2.5, 28, 8, 17],
  ['sewing', 1104, -184, 0.8, 0.6, 2.5, 28, 8, 18],
  // behind the shops, for the hours without town power
  ['generator', 160, -275, 0.6, 0.5, 7, 110, 9, 21.5],
  ['generator', 700, -330, 0.6, 0.5, 7, 110, 9, 21.5],
  // shopkeepers sweep before they open
  ['broom', 96, -198, 0.3, 0.55, 3.5, 40, 5.8, 7.8],
  ['broom', 224, -234, 0.3, 0.55, 3.5, 40, 6.2, 8.2],
  ['broom', 652, -250, 0.3, 0.55, 3.5, 40, 6, 8],
];
/** The same, standing at places the town module names: loop, anchor, level, full level within, heard within, hours. */
const AT: [string, string, number, number, number, number, number][] = [
  ['sizzle', 'bolani_stall', 0.3, 1.8, 25, 10, 20.5],
  ['tandoor', 'bakery_oven', 0.3, 1.8, 22, 4.5, 19],
  /* talk of the guests comes out of the tea houses */ ['guests', 'teahouse_door', 0.6, 3.5, 24, 6.5, 21],
  ['guests', 'teahouse2_seat', 0.6, 3.5, 24, 6.5, 21],
];
/** School bell: start, breaks, noon, the second shift and home time. */
const BELLS = [7.75, 10, 10.33, 12.25, 13, 15.75];
const AROUND = [
  [130, 0],
  [-130, 0],
  [0, 130],
  [0, -130],
  [92, 92],
  [-92, 92],
  [92, -92],
  [-92, -92],
];
const RING = Array.from({ length: 24 }, (_, i) => {
  const r = [7, 15, 26][i % 3],
    a = (i * 2.39996) % 6.2832;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const APRON = { x: -108, z: 1168 };

interface Spot {
  name: string;
  x: number;
  y: number;
  z: number;
  vol: number;
  ref: number;
  reach: number;
  a: number;
  b: number;
  h: LoopHandle | null;
}
/** What rings out of the murmur under a roof. */ const LIGHT = ['coins', 'dishes', 'glass_down', 'paper', 'pour', 'sack', 'coins', 'paper', 'cloth_big', 'pour'];
/** What hands do in a market. */ const TRADE = [
  'coins',
  'sack',
  'load_down',
  'dishes',
  'potatoes',
  'load_up',
  'cloth_big',
  'coins',
  'glass_down',
  'sheet',
  'gear',
  'clap',
];
/** A sound that travels: a handcart, a broom at work, a small plane high up. */
interface Mover {
  h: LoopHandle;
  pos: THREE.Vector3;
  vx: number;
  vz: number;
  t: number;
  vol: number;
}

/** Beds and distant one-shots that follow the place, the height, the hour and the weather. */
export class Ambience {
  private trees = new Map<number, number>();
  private streams = new Float32Array(0);
  private mapped: number[] = [];
  private cells = 0;
  private poplars = new Map<number, number>();
  private river = new Float32Array(0);
  private bed: Partial<Record<Bed, LoopHandle>> = {};
  private lev = zero();
  private quiet = zero();
  private rv: LoopHandle | null = null;
  private rf: LoopHandle | null = null;
  private rp = new THREE.Vector3();
  private rs = { vol: 0, rate: 1, pos: this.rp };
  private bs = { vol: 0, rate: 1 };
  private dv: LoopHandle | null = null;
  private dp = new THREE.Vector3();
  private ds = { vol: 0, pos: this.dp };
  private ditch = { x: 0, z: 0, on: false, i: 0, best: 1e9, bx: 0, bz: 0 };
  private spots: Spot[] = [];
  private forges: { x: number; z: number; y: number }[] = [];
  private movers: Mover[] = [];
  private schools: { x: number; z: number }[] = [];
  private hospitals: { x: number; z: number }[] = [];
  private t = 0;
  private rayT = 0;
  private ray = 0;
  private hit = new Float32Array(RAYS.length).fill(99);
  private o = new THREE.Vector3();
  private lastH = -1;
  private next = {
    trade: 3,
    bird: 2,
    dog: 8,
    rooster: 5,
    herd: 12,
    donkey: 40,
    hammer: 3,
    hoopoe: 20,
    swift: 3,
    owl: 15,
    cow: 30,
    horse: 60,
    hen: 4,
    cat: 40,
    frog: 3,
    door: 9,
    shutter: 4,
    cart: 14,
    broom: 6,
    spade: 8,
    plane: 70,
    thunder: 25,
    flap: 3,
    chough: 9,
    crow: 12,
    pigeon: 5,
    chukar: 30,
    goat: 6,
  };
  indoor = 0;
  /** house fronts all round */ private lane = 0;
  cave = 0;
  niche = 0;
  wet = 0;
  rain = 0;
  /** snow on the ground */ snow = 0;
  info: Record<string, number> = {};
  private lakes: Lakes;
  /** Only Bamyan's town stands where the numbers of this file say; the other cities are tiles alone. */ private home = here.core > 0;
  city: CitySound | null = null;
  private stir: Stirring;
  private rooms: Rooms;
  private bells: LoopHandle | null = null;
  private bellP = new THREE.Vector3();
  private bellQ = { vol: 0, pos: this.bellP };
  constructor(
    private g: Game,
    private m: Mixer,
  ) {
    this.lakes = new Lakes(g, m);
    if (!this.home) this.city = new CitySound(g, m, this);
    this.stir = new Stirring(g, m);
    this.rooms = new Rooms(g, m);
    g.on('combat:shot', ({ at, loud }) => this.scare(at, Math.min(260, loud * 1.5)));
    g.on('combat:blast', ({ at }) => this.scare(at, 400));
    g.on('next:change', () => (this.shy = 0));
  }
  init() {
    const w = this.g.world,
      t = w.trees;
    if (t)
      for (let i = 0; i + 5 < t.length; i += 6) {
        const k = key(t[i], t[i + 2]);
        this.trees.set(k, (this.trees.get(k) ?? 0) + (t[i + 3] === 0 ? 1 : 0.6));
        if (t[i + 3] === 0) this.poplars.set(k, (this.poplars.get(k) ?? 0) + 1);
      }
    // water: x, y, z, width and how fast it runs (from the fall of its bed)
    const pts: number[] = [];
    for (const r of w.rivers) {
      const n = r.p.length / 2;
      for (let i = 0; i < n; i += 2) {
        const a = Math.max(0, i - 8),
          b = Math.min(n - 1, i + 8),
          run = Math.hypot(r.p[b * 2] - r.p[a * 2], r.p[b * 2 + 1] - r.p[a * 2 + 1]) || 1,
          fall = Math.abs((r.y[a] ?? 0) - (r.y[b] ?? 0)) / run;
        pts.push(r.p[i * 2], r.y[i] ?? w.heightAt(r.p[i * 2], r.p[i * 2 + 1]), r.p[i * 2 + 1], r.w, step(0.006, 0.022, fall));
      }
    }
    this.river = new Float32Array(pts);
    const sp: number[] = [];
    for (const r of w.j.streams ?? []) for (let i = 0; i + 1 < r.p.length; i += 2) sp.push(r.p[i], r.p[i + 1]);
    this.mapped = sp;
    this.streams = new Float32Array(sp);
    if (!this.home) return void this.city!.init();
    const by = (x: number, z: number) => {
      const r = w.nearestRoad(x, z, 60, 4);
      const q = r ? r.road.p : null,
        i = r?.k ?? 0;
      return q ? { x: q[i], z: q[i + 2] - 7, y: w.heightAt(q[i], q[i + 2] - 7) + 2 } : { x, z, y: w.heightAt(x, z) + 2 };
    };
    const spot = (name: string, p: { x: number; y: number; z: number }, vol: number, ref: number, reach: number, a: number, b: number) =>
      this.spots.push({ name, x: p.x, y: p.y, z: p.z, vol, ref, reach, a, b, h: null });
    for (const [name, x, z, up, vol, ref, reach, a, b] of WORK) spot(name, { x, z, y: w.heightAt(x, z) + up }, vol, ref, reach, a, b);
    for (const [name, at, vol, ref, reach, a, b] of AT) {
      const p = w.anchors.get(at);
      if (p) spot(name, { x: p.x, y: p.y + 0.9, z: p.z }, vol, ref, reach, a, b);
    }
    const tin = w.anchors.get('tinsmith_seat');
    this.forges.push(tin ? { x: tin.x, y: tin.y + 0.5, z: tin.z } : by(300, -250), by(820, -250));
    // the named buildings: what is heard outdoors stands in front of the house, a hospital's generator in its yard or behind it
    for (const q of PLACES(nameId)) {
      const school = /SCHOOL/.test(q.n);
      if (!school && !/HOSPITAL/.test(q.n)) continue;
      const sx = Math.sin(q.yaw),
        sz = Math.cos(q.yaw),
        k = school ? q.c.d / 2 + 3 : -(q.c.d / 2 + 4),
        bam = q.n === 'BAMYAN HOSPITAL';
      const p = { x: bam ? 516 : q.x + sx * k, z: bam ? -668 : q.z + sz * k },
        y = w.heightAt(p.x, p.z);
      if (school) {
        this.schools.push(p);
        spot('kids_far', { ...p, y: y + 1.5 }, 0.8, 16, 170, 7.6, 16.2);
      } else {
        this.hospitals.push(p);
        spot('generator', { ...p, y: y + 0.6 }, 0.4, 6, 90, -1, 25);
      }
    }
  }
  private set(b: Bed, v: number, dt: number, rate = 1) {
    this.lev[b] += (clamp(v, 0, 1.3) - this.lev[b]) * Math.min(1, dt * 1.6);
    const l = this.lev[b];
    let h = this.bed[b];
    if (l > 0.012) {
      this.quiet[b] = 0;
      if (!h && this.m.has(b) && this.m.live < CAP - 6) h = this.bed[b] = this.m.loop(b, { vol: 0 });
    } else if (h && (this.quiet[b] += dt) > 4) {
      h.stop(0.5);
      this.bed[b] = undefined;
      return;
    }
    if (h) {
      this.bs.vol = l;
      this.bs.rate = rate;
      h.set(this.bs);
    }
  }
  /** A sound at a spot `d` metres away in a direction, `up` metres above the ground. */
  private traded = ['', ''];
  at(name: string, a: number, d: number, vol: number, up: number, delay = 0, rate = 1) {
    if (this.m.live >= CAP - 4) return;
    const x = this.m.lx + Math.cos(a) * d,
      z = this.m.lz + Math.sin(a) * d;
    this.m.shot(name, vol, rate, true, x, this.g.world.heightAt(x, z) + up, z, undefined, delay);
  }
  /** Distant sound in a random direction. */
  far(name: string, lo: number, hi: number, vol: number, up = 1.5, delay = 0) {
    this.at(name, Math.random() * 6.2832, lo + Math.random() * (hi - lo), vol, up, delay);
  }
  private due(k: keyof Ambience['next'], dt: number, mean: number) {
    if ((this.next[k] -= dt) > 0) return false;
    this.next[k] = mean * (0.45 + Math.random() * 1.1);
    return true;
  }
  private move(name: string, x: number, z: number, up: number, vx: number, vz: number, secs: number, vol: number, ref: number) {
    if (this.movers.length >= 2 || this.m.live >= CAP - 6) return;
    const pos = new THREE.Vector3(x, this.g.world.heightAt(x, z) + up, z);
    this.movers.push({ h: this.m.loop(name, { pos, vol: 0.001, ref }), pos, vx, vz, t: secs, vol });
  }
  /** Looks for water in a field ditch round the listener, a few points at a time. */
  private seekDitch(x: number, z: number) {
    const w = this.g.world,
      q = this.ditch,
      S = this.streams;
    if (ditchCells.size !== this.cells) {
      this.cells = ditchCells.size;
      const near = new Map<number, number[]>();
      for (const [k, v] of ditchCells) {
        if (v !== 2) continue;
        const [cx, cz] = ditchAt(k);
        near.set(key(cx * 4, cz * 4), [cx + 0.5, cz + 0.5]);
      }
      this.streams = new Float32Array([...this.mapped, ...[...near.values()].flat()]);
    }
    // the ditches that are drawn (or mapped) win; the wet ground is only a guess for when there are none
    let best = 30 * 30;
    for (let i = 0; i < S.length; i += 2) {
      const d = (S[i] - x) ** 2 + (S[i + 1] - z) ** 2;
      if (d < best) {
        best = d;
        q.x = S[i];
        q.z = S[i + 1];
        q.on = true;
      }
    }
    if (S.length) {
      q.on = best < 30 * 30;
      return;
    }
    for (let n = 0; n < 4; n++) {
      const [dx, dz] = RING[q.i],
        px = x + dx,
        pz = z + dz,
        d = Math.hypot(dx, dz);
      if (d < q.best && w.wetAt(px, pz) > 0.3 && w.fieldAt(px + 4, pz) + w.fieldAt(px - 4, pz) + w.fieldAt(px, pz + 4) + w.fieldAt(px, pz - 4) > 0.6) {
        q.best = d;
        q.bx = px;
        q.bz = pz;
      }
      if (++q.i >= RING.length) {
        q.i = 0;
        q.on = q.best < 1e9;
        if (q.on) {
          q.x = q.bx;
          q.z = q.bz;
        }
        q.best = 1e9;
      }
    }
  }
  update(dt: number) {
    const g = this.g,
      w = g.world,
      m = this.m;
    this.o.set(m.lx, m.ly, m.lz);
    const pp = g.player.position;
    if (typeof pp?.x === 'number') this.o.set(pp.x, pp.y + 1.6, pp.z);
    const o = this.o;
    if ((this.rayT -= dt) <= 0) {
      this.rayT = 0.06;
      const r = g.physics.raycast(o, RAYS[this.ray], 20);
      this.hit[this.ray] = r ? r.dist : 99;
      this.ray = (this.ray + 1) % RAYS.length;
    }
    if ((this.t -= dt) > 0) return;
    const e = 0.2 - this.t;
    this.t = 0.2;
    m.dull();
    m.drift();
    const x = m.lx,
      z = m.lz,
      H = g.sky?.time ?? 12,
      h = this.hit,
      inMap = w.known(x, z);
    const sk = g.sky as unknown as { rain?: number; wind?: number; dust?: number; wet?: number } | undefined,
      rain = (this.rain = sk?.rain ?? 0),
      blow = sk?.wind ?? 0,
      dust = sk?.dust ?? 0;
    this.wet = sk?.wet ?? 0;
    const cold = g.sky.look.cold,
      bare = g.sky.look.bare;
    this.snow = g.sky.lie;
    if (this.snow > 0.1) this.want('step_snow');
    /* new snow swallows sound */ const hush = 1 - 0.4 * step(0.3, 0.9, this.snow);
    // Shelter: a low ceiling and walls close by. Inside the cliff it rings; in a mud house it only dulls, with a short room.
    let walls = 0;
    for (let i = 1; i < 5; i++) if (h[i] < 14) walls++;
    const roof = h[0] < 9 ? 1 : 0,
      close = roof * step(1, 3.5, walls + (h[5] < 9 ? 0.5 : 0) + (h[6] < 9 ? 0.5 : 0));
    this.indoor += (close - this.indoor) * Math.min(1, e * 4);
    const ind = this.indoor,
      rooms = this.rooms,
      shut = ind * (1 - 0.6 * rooms.door),
      out = 1 - 0.8 * shut;
    const heard = (n: string) => this.spots.some((k) => k.name === n && !!k.h && Math.hypot(k.x - x, k.z - z) < 14);
    rooms.update(e, H, heard('guests'), heard('tandoor'));
    const cl = w.j.cliff;
    let cd = 1e9,
      ci = 0;
    for (let i = 0; this.home && i < cl.pts.length; i += 8) {
      const d = Math.hypot(cl.pts[i] - o.x, cl.pts[i + 1] - o.z);
      if (d < cd) {
        cd = d;
        ci = i;
      }
    }
    const nearCliff = 1 - step(35, 60, cd);
    this.cave = ind * (0.3 + 0.7 * nearCliff);
    const nb = this.home ? Math.hypot(cl.big.x - o.x, cl.big.z - o.z) : 1e9,
      ns = this.home ? Math.hypot(cl.small.x - o.x, cl.small.z - o.z) : 1e9;
    this.niche = Math.max(1 - step(14, 42, nb), 0.8 * (1 - step(10, 30, ns)), 0.18 * (1 - step(30, 90, cd))) * (1 - ind);
    m.soft = this.snow;
    m.close = ind > 0.5 ? 4.5 : 7;
    m.space(
      this.cave,
      this.niche,
      ind,
      ind * (1 - nearCliff) * rooms.ring,
      shut,
      (this.lane += ((1 - ind) * step(0.8, 3.2, walls) - this.lane) * (1 - Math.exp(-e / 1.6))),
    );
    // Exposure: how far the listener stands above the lowest ground around.
    let low = 1e9;
    for (const [i, j] of AROUND) low = Math.min(low, w.heightAt(o.x + i, o.z + j));
    const high = step(12, 48, o.y - low),
      day = hours(H, 6, 19.2),
      night = 1 - hours(H, 5.4, 19.8),
      swell = Math.sin(g.time * 0.11) * Math.sin(g.time * 0.043),
      gust = 0.8 + 0.2 * swell,
      fear = step(0, 12, this.shy - g.time),
      calm = (1 - clamp(rain * 1.6)) * (1 - 0.6 * dust) * (1 - 0.8 * g.sky.snow) * hush,
      easy = calm * (1 - fear);
    let tree = 0,
      pop = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const k = key(x + i * CELL, z + j * CELL),
          f = i || j ? 0.35 : 1;
        tree += (this.trees.get(k) ?? 0) * f;
        pop += (this.poplars.get(k) ?? 0) * f;
      }
    tree = clamp(tree / 26);
    pop = clamp(pop / 26);
    const urban = inMap ? w.urbanAt(x, z) : 0;
    let field = 0,
      wheat = 0;
    if (inMap)
      for (let i = 0; i < 9; i++) {
        const px = x + ((i % 3) - 1) * 24,
          pz = z + (((i / 3) | 0) - 1) * 24,
          f = w.fieldAt(px, pz);
        field += f / 9;
        if (f > 0.5 && w.cropAt(px, pz) === 2) wheat += 1 / 9;
      }
    const zr = x < -46 ? -201 : x > 1274 ? -123 : x > 900 ? -210 : -245,
      bz = this.home ? Math.hypot(Math.max(0, -46 - x, x - 1274), Math.max(0, Math.abs(z - zr) - 25)) : 1e9,
      market = this.city ? this.city.market(x, z, H, this.silenced, high) : (1 - step(15, 130, bz)) * (0.35 + 0.65 * clamp(urban * 1.4)) * hours(H, 7.3, 18.8),
      lanes = step(0.12, 0.45, urban) * (1 - clamp(market * 1.5));
    const air = this.home ? Math.hypot(APRON.x - x, APRON.z - z) : 1e9,
      airport = 1 - step(150, 420, air);
    let sick = 1e9;
    for (const p of this.hospitals) sick = Math.min(sick, Math.hypot(p.x - x, p.z - z));
    const ward = 1 - step(30, 80, sick);
    // Wind: stronger up high and in the weather's own gusts; the poplars answer it.
    const force = clamp(blow + 0.25 * Math.max(0, swell));
    const open = this.home ? 1 : 0.6; /* among so many houses, and on a hill in the middle of them */
    this.set('wind', open * (0.58 + 0.3 * high + 0.15 * airport) * out * gust * (1 - 0.35 * market) * (1 + 0.9 * blow), e);
    /* on a hill above a city it comes in puffs, one after the other, never alike */ const t = g.time,
      puff = this.city ? step(-0.5, 1.3, Math.sin(t * 0.83) * Math.sin(t * 0.37 + 1) + 0.8 * Math.sin(t * 0.21) * Math.sin(t * 1.31)) * high * out : 0;
    this.set('wind_high', this.city ? high * out * (0.4 + 0.9 * puff) : open * 0.95 * high * out * gust * (1 + 0.5 * blow), e);
    this.set('gust', (0.85 * step(0.25, 0.9, blow) + 0.12 * high + 0.8 * puff) * (1 - 0.7 * ind), e);
    this.set('wind_holes', nearCliff * (0.22 + 0.7 * blow) * gust * (1 - 0.5 * ind), e);
    this.set('leaves', (1 - 0.92 * bare) * (0.6 * tree + 0.25 * pop) * gust * (0.55 + 1.3 * force), e, 0.96 + 0.16 * force);
    this.set('wheat', 0.9 * puff + 1.5 * wheat * step(0.4, 0.8, g.sky.look.crop) * (0.35 + 1.1 * force) * (1 - clamp(rain * 2)), e, 0.95 + 0.1 * force);
    this.set('crickets', 1.05 * night * (1 - step(0.08, 0.3, cold)) * clamp(field * 1.2 + tree * 0.4) * (1 - 0.6 * urban) * calm, e);
    const din = hours(H, 7.3, 18.8) * (1 - 0.5 * clamp(rain + dust)),
      amid = 1 - step(8, 60, bz);
    this.set('bazaar', (1.1 * market * amid * (1 - 0.5 * clamp(rain + dust)) + 0.12 * ward) * out, e);
    this.murmur(e, clamp(x, -46, 1274), zr, bz, din * (1 - amid) * out);
    this.set(
      'birds',
      0.55 * (1 - 0.75 * cold) * (1 + 0.6 * g.sky.look.fresh) * hours(H, 5.6, 9.5, 0.8) * clamp(tree * 1.2 + field * 0.4) * (1 - market) * easy,
      e,
    );
    /* its own people over the sounds of the market: the more stand about, the fuller */ const free = typeof g.missions?.active !== 'string',
      folk = free ? clamp(this.folk(x, z) / 14) : 0;
    this.set('crowd', (this.silenced ? 0.16 : 0.45) * folk * (0.35 + 0.65 * market) * hours(H, 6.5, 19.5) * (1 - 0.5 * clamp(rain + dust)) * out, e);
    this.set('kids_far', this.silenced || this.city ? 0 : 0.3 * lanes * hours(H, 13.3, 18.6) * easy * out, e);
    this.set('crowd_kids', this.silenced || !free ? 0 : 0.4 * step(0.04, 0.25, urban) * (1 - 0.7 * market) * hours(H, 8.5, 18.8) * easy * out, e);
    this.city?.update(e, { x, y: o.y, z, H, out, high, calm, easy, rain, blow, cold, lane: this.lane, tree, quiet: this.silenced, free });
    const sheltered = ind > 0.35;
    this.set('rain_ground', 1.1 * rain * (1 - 0.8 * ind), e);
    this.set('rain_roof', rain * (sheltered ? 1.1 : 0.55 * step(0.1, 0.5, urban)), e);
    this.set('rain_leaves', 1.2 * rain * tree * (1 - ind), e);
    this.set('dust_hiss', 0.8 * dust * (1 - 0.8 * ind), e);
    // River: one place at the nearest point of the water, a slow and a fast voice mixed by how the water runs there.
    let bd = 1e9,
      bi = -1;
    const R = this.river;
    for (let i = 0; i < R.length; i += 5) {
      const d = (R[i] - x) ** 2 + (R[i + 2] - z) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    bd = Math.sqrt(bd);
    if (bi >= 0 && bd < 140) {
      if (!this.rv) {
        this.rp.set(R[bi], R[bi + 1], R[bi + 2]);
        this.rv = m.loop('river', { pos: this.rp, vol: 0, ref: 9 });
        this.rf = m.loop('river_fast', { pos: this.rp, vol: 0, ref: 9 });
      }
      const k = Math.min(1, e * 3);
      this.rp.x += (R[bi] - this.rp.x) * k;
      this.rp.y += (R[bi + 1] - this.rp.y) * k;
      this.rp.z += (R[bi + 2] - this.rp.z) * k;
      const size = clamp(0.45 + R[bi + 3] / 18) * (this.city ? 0.55 /* a broad bed between walls, little water in it */ : 1),
        v = (1 - step(90, 135, bd)) * size * (1 + 0.3 * (inMap ? w.wetAt(x, z) : 0) + 0.3 * this.wet),
        fast = R[bi + 4];
      this.rs.rate = clamp(1.1 - R[bi + 3] / 70, 0.9, 1.08);
      this.rs.vol = v * Math.sqrt(1 - 0.85 * fast);
      this.rv.set(this.rs);
      this.rs.vol = v * Math.sqrt(fast);
      this.rf?.set(this.rs);
    } else if (this.rv) {
      this.rv.stop(1);
      this.rf?.stop(1);
      this.rv = this.rf = null;
    }
    // Water in the field ditches.
    if (inMap && (field > 0.15 || this.streams.length > 0) && bd > 30) this.seekDitch(x, z);
    else this.ditch.on = false;
    const q = this.ditch;
    if (q.on && Math.hypot(q.x - x, q.z - z) < 34) {
      if (!this.dv) {
        this.dp.set(q.x, w.heightAt(q.x, q.z), q.z);
        this.dv = m.loop('ditch', { pos: this.dp, vol: 0, ref: 3 });
      }
      const k = Math.min(1, e * 2);
      this.dp.x += (q.x - this.dp.x) * k;
      this.dp.z += (q.z - this.dp.z) * k;
      this.dp.y = w.heightAt(this.dp.x, this.dp.z);
      this.ds.vol = 0.5 * (1 - step(22, 33, Math.hypot(q.x - x, q.z - z)));
      this.dv.set(this.ds);
    } else if (this.dv) {
      this.dv.stop(1);
      this.dv = null;
    }
    // Cloth in the wind, the channels from the map, kites in the air.
    this.stir.update(e, x, o.y, z, blow, out, !!this.dv);
    // Band-e Amir has its own water and no town.
    const lake = !!(w as unknown as { atLakes?: boolean }).atLakes;
    if (lake) this.lakes.update(e, x, z, blow, out);
    else if (this.wasLake) this.lakes.stop();
    this.wasLake = lake;
    if (here.id !== 'kabul') this.flock(e, x, z, out, hush);
    // Loops at fixed places. In a town under the Dark Army no music plays and no child is out.
    for (const k of this.spots) {
      const d = Math.hypot(k.x - x, k.z - z),
        open = H > k.a && H < k.b && !(k.name === 'kids_far' && (this.silenced || fear > 0.5));
      if (open && d < k.reach && !k.h) {
        if (m.live < CAP - 6) k.h = m.loop(k.name, { pos: new THREE.Vector3(k.x, k.y, k.z), vol: k.vol, ref: k.ref });
      } else if (k.h && (!open || d > k.reach * 1.25)) {
        k.h.stop(1.5);
        k.h = null;
      }
    }
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const v = this.movers[i];
      v.t -= e;
      v.pos.x += v.vx * e;
      v.pos.z += v.vz * e;
      v.h.set({ vol: v.vol * clamp(v.t / 3), pos: v.pos });
      if (Math.hypot(v.pos.x - x, v.pos.z - z) > 600) v.t = 0;
      if (v.t <= 0) {
        v.h.stop(1);
        this.movers.splice(i, 1);
      }
    }
    this.events(e, H, { day, night, field, tree, urban, market, lanes, high, nearCliff, cd, ci, bd, airport, air, calm: easy, out, rain, blow, cold });
    const n = this.info;
    n.high = high;
    n.tree = tree;
    n.poplar = pop;
    n.field = field;
    n.wheat = wheat;
    n.urban = urban;
    n.market = market;
    n.lanes = lanes;
    n.river = bd;
    n.fast = bi >= 0 ? R[bi + 4] : 0;
    n.cliff = cd;
    n.airport = airport;
    n.hospital = ward;
    n.ditch = q.on ? 1 : 0;
    n.indoor = ind;
    n.cave = this.cave;
    n.niche = this.niche;
    n.rain = rain;
    n.wind = blow;
    n.dust = dust;
    for (const b of BEDS) n[b] = this.lev[b];
  }
  private owl = { n: 0, x: 0, z: 0 };
  /** Until then no bird, frog or child is heard: somebody shot or something blew up near by. Dogs go on barking. */
  private shy = 0;
  private scare(at: { x: number; z: number }, far: number) {
    if (Math.hypot(at.x - this.m.lx, at.z - this.m.lz) < far) this.shy = this.g.time + 32;
  }
  get scared() {
    return this.shy > this.g.time;
  }
  /** Schools are closed and music is forbidden (game/town). */
  get silenced() {
    const s = (this.g as { town?: { state: string | null } }).town?.state;
    return s === 'occupied' || s === 'retaken';
  }
  /** From outside, the bazaar is heard from where it lies. */
  private bm: LoopHandle | null = null;
  private bp = new THREE.Vector3();
  private bq = { vol: 0, pos: this.bp };
  private murmur(e: number, x: number, z: number, d: number, v: number) {
    if (d > 330 || v < 0.02) {
      this.bm?.stop(1.5);
      this.bm = null;
      return;
    }
    const y = this.g.world.heightAt(x, z) + 2;
    if (!this.bm) {
      if (this.m.live > CAP - 6) return;
      this.bp.set(x, y, z);
      this.bq.vol = 0;
      this.bm = this.m.loop('bazaar', { pos: this.bp, vol: 0, ref: 30 });
    }
    const k = Math.min(1, e * 2);
    this.bp.x += (x - this.bp.x) * k;
    this.bp.y += (y - this.bp.y) * k;
    this.bp.z += (z - this.bp.z) * k;
    this.bq.vol += (0.9 * v * (1 - step(220, 320, d)) - this.bq.vol) * k;
    this.bm.set(this.bq);
  }
  private wasLake = false;
  /** How many people stand and walk within 30 m. */
  private folk(x: number, z: number) {
    let n = 0;
    for (const p of this.g.npcs?.list ?? []) if (Math.hypot(p.position.x - x, p.position.z - z) < 30) n++;
    return n;
  }
  private herd: { x: number; y: number; z: number; d: number } | null = null;
  private herdT = 0;
  /** Bells and feet of the nearest flock that is really there. */
  private flock(e: number, x: number, z: number, out: number, hush: number) {
    const F = (this.g as unknown as { zoo?: { flocks: { heads: { b: { x: number; y: number; z: number; kind?: string } }[] }[] } }).zoo?.flocks;
    let best = 170,
      near = -1;
    this.herd = null;
    if (F)
      for (const [j, f] of F.entries()) {
        const n = f.heads.length;
        if (!n) continue;
        let a = 0,
          b = 0,
          c = 0,
          k = 0;
        for (let i = 0; i < n; i += 3) {
          const q = f.heads[i].b;
          a += q.x;
          b += q.y;
          c += q.z;
          k++;
        }
        const d = Math.hypot(a / k - x, c / k - z);
        if (d < best) {
          best = d;
          near = j;
          this.herd = { x: a / k, y: b / k + 0.6, z: c / k, d };
        }
      }
    const h = this.herd;
    if (!h) {
      this.bells?.stop(1.5);
      this.bells = null;
      return;
    }
    if (!this.bells) {
      if (this.m.live > CAP - 6) return;
      this.bellP.set(h.x, h.y, h.z);
      this.bellQ.vol = 0;
      this.bells = this.m.loop('flock_bells', { pos: this.bellP, vol: 0, ref: 9 });
    }
    this.bellP.set(h.x, h.y, h.z);
    this.bellQ.vol += (0.7 * out * hush * (1 - step(120, 165, h.d)) - this.bellQ.vol) * Math.min(1, e * 2);
    this.bells.set(this.bellQ);
    this.want('goat');
    if (h.d < 90 && (this.herdT -= e) < 0) {
      this.herdT = 5 + Math.random() * 11;
      /* one of its goats calls, from where it stands */ const l = F![near].heads,
        at = Math.floor(Math.random() * l.length);
      for (let i = 0; i < l.length; i++) {
        const b = l[(at + i) % l.length].b;
        if (b.kind === 'goat') {
          this.m.shot('goat', 0.7 * out, 0.94 + Math.random() * 0.12, true, b.x, b.y + 0.6, b.z);
          break;
        }
      }
    }
  }
  private want(...names: string[]) {
    for (const n of names) this.m.want(n);
  }
  /** Single sounds by place and hour. */
  private events(
    e: number,
    H: number,
    p: {
      day: number;
      night: number;
      field: number;
      tree: number;
      urban: number;
      market: number;
      lanes: number;
      high: number;
      nearCliff: number;
      cd: number;
      ci: number;
      bd: number;
      airport: number;
      air: number;
      calm: number;
      out: number;
      rain: number;
      blow: number;
      cold: number;
    },
  ) {
    const m = this.m,
      w = this.g.world,
      x = m.lx,
      z = m.lz,
      { day, night, field, tree, urban, lanes, calm, out } = p,
      rnd = Math.random;
    const live = (w as unknown as { atLakes?: boolean }).atLakes ? 0 : clamp(0.25 + urban + field * 0.5),
      dawn = hours(H, 4.6, 8.6),
      eve = hours(H, 17, 20),
      morning = hours(H, 5.8, 9.2, 0.6),
      wet = p.bd < 55 || this.ditch.on,
      /** beasts, hens and field work: none in Kabul, only birds and a few dogs at night */ farm = !here.farmless;
    // animals are fetched when they are due; what is close, or comes often, before that
    if (farm && day > 0.3 && field > 0.45) this.want('spade');
    if (p.market > 0.2) this.want('coins', 'dishes', 'hammer', 'snips', 'sheet', 'shutter_roll');
    if (calm > 0.4) {
      if (day > 0.3 && !(this.city && p.high > 0.5) && this.due('bird', e, (5 - 3 * hours(H, 5.5, 9)) * (1 + 2 * p.cold))) {
        const q = rnd();
        if (p.cold < 0.5 && ((field > 0.35 && q < 0.5) || (p.high > 0.6 && q < 0.35))) this.far('bird_lark', 18, 60, 0.8 * out, 22);
        else if (tree > 0.12 || urban > 0.3) this.far(q > 0.88 && tree > 0.1 ? 'bird_magpie' : 'bird_sparrow', 8, 34, out, 5);
      }
      if (p.cold < 0.4 && day > 0.5 && (field > 0.25 || tree > 0.2) && urban < 0.4 && this.due('hoopoe', e, 34 - 18 * morning))
        this.far('hoopoe', 25, 80, out, 4);
      // swifts race along the cliff face in the morning and the evening
      if (p.cold < 0.3 && p.cd < 170 && this.due('swift', e, 6) && rnd() < morning + eve + 0.2 * day) {
        const cl = w.j.cliff.pts,
          i = Math.max(0, Math.min(cl.length - 2, p.ci + 2 * Math.round((rnd() - 0.5) * 24))),
          cx = cl[i],
          cz = cl[i + 1] + 8;
        m.shot('swifts', 0.9 * out, 0.95 + rnd() * 0.1, true, cx, w.heightAt(cx, cz) + 18 + rnd() * 25, cz);
      }
      // choughs tumble about the cliff and the ruins all year, rock doves coo in the holes, chukars call from the dry slopes
      if (day > 0.4 && (p.cd < 320 || p.high > 0.6) && urban < 0.5 && this.due('chough', e, this.city ? 40 : 15)) {
        const cl = w.j.cliff.pts,
          i = Math.max(0, Math.min(cl.length - 2, p.ci + 2 * Math.round((rnd() - 0.5) * 30)));
        for (let k = 0, n = 1 + ((rnd() * 2.6) | 0); k < n; k++) {
          if (p.cd < 320)
            m.shot(
              'chough',
              0.85 * out,
              0.95 + rnd() * 0.1,
              true,
              cl[i] + rnd() * 20,
              w.heightAt(cl[i], cl[i + 1] + 8) + 25 + rnd() * 25,
              cl[i + 1] + 8 + rnd() * 12,
              undefined,
              k * (0.5 + rnd()),
            );
          else this.far('chough', 30, 110, 0.85 * out, 25, k * (0.5 + rnd()));
        }
      }
      if (day > 0.2 && p.cd < 90 && this.due('pigeon', e, 8 + 5 * p.cold)) {
        const cl = w.j.cliff.pts,
          i = Math.max(0, Math.min(cl.length - 2, p.ci + 2 * Math.round((rnd() - 0.5) * 8)));
        m.shot('pigeon', 0.8 * out, 0.95 + rnd() * 0.1, true, cl[i], w.heightAt(cl[i], cl[i + 1] + 6) + 4 + rnd() * 12, cl[i + 1] + 3);
      }
      if (day > 0.3 && field < 0.3 && urban < 0.15 && (p.high > 0.4 || p.cd < 200) && this.due('chukar', e, 60 - 35 * (morning + eve)))
        this.far('chukar', 50, 150, out, 0.5);
      if (day > 0.3 && (urban > 0.15 || field > 0.2) && this.due('crow', e, 26 - 12 * p.cold)) {
        const a = rnd() * 6.2832,
          d = 22 + rnd() * 70;
        this.at('crow', a, d, 0.8 * out, 9);
        if (rnd() < 0.35) this.at('crow', a + 0.4, d + 25, 0.7 * out, 9, 2.6 + rnd());
      }
      if (night > 0.6 && (p.cd < 260 || tree > 0.25) && this.due('owl', e, 55)) {
        // one owl calls a few times from its tree, then it is quiet for a while
        const o = this.owl,
          a = rnd() * 6.2832,
          d = 45 + rnd() * 95;
        if (o.n < 1 || Math.hypot(o.x - x, o.z - z) > 170) Object.assign(o, { n: 3 + ((rnd() * 4) | 0), x: x + Math.cos(a) * d, z: z + Math.sin(a) * d });
        m.shot('owl', out, 1, true, o.x, w.heightAt(o.x, o.z) + 14, o.z);
        if (--o.n) this.next.owl = 3.4 + rnd() * 1.4;
      }
      if (farm && p.cold < 0.35 && wet && this.due('frog', e, night > 0.3 || eve > 0.5 ? 2.2 : 22)) this.far('frog', 8, 28, (0.6 + 0.4 * night) * out, 0.1);
      if (farm && this.due('herd', e, eve > 0.5 ? 18 : 38) && day > 0.4 && field > 0.2 && urban < 0.6 && p.cold < 0.7) this.far('sheep', 45, 130, out);
      if (farm && day > 0.3 && field > 0.1 && p.cold < 0.7 && this.due('cow', e, 75 - 45 * (eve + morning))) this.far('cow', 40, 180, out);
      if (farm && p.cold < 0.7 && day > 0.4 && field > 0.2 && this.due('horse', e, 130)) this.far('horse', 50, 180, out);
      if (farm && day > 0.6 && (lanes > 0.3 || (field > 0.3 && urban > 0.08)) && this.due('hen', e, 9)) this.far('hen', 7, 30, out, 0.4);
      if (farm && lanes > 0.3 && (eve > 0.3 || night > 0.5) && this.due('cat', e, 60)) this.far('cat', 7, 30, out, 1.2);
    }
    // Dogs: one starts, and at night others answer from across the valley.
    if ((farm || night > 0.5) && this.due('dog', e, night > 0.5 ? (farm ? 20 : 34) : 60) && rnd() < live) {
      const a = rnd() * 6.2832,
        d = 90 + rnd() * 170;
      this.at('dog', a, d, 0.9 * out, 1.5);
      if (night > 0.5 && rnd() < 0.8) {
        this.at('dog', a + 2 + rnd() * 2, 150 + rnd() * 150, 0.9 * out, 1.5, 2.2 + rnd() * 2);
        if (rnd() < 0.5) this.at('dog', a - 1 - rnd(), 200 + rnd() * 140, 0.9 * out, 1.5, 6 + rnd() * 3);
      }
    }
    if (farm && this.due('rooster', e, 14 + 60 * (1 - dawn)) && !this.scared && H > 4 && H < 17 && rnd() < live) {
      this.far('rooster', 60, 200, 0.9 * out);
      if (dawn > 0.5 && rnd() < 0.6) this.far('rooster', 90, 240, 0.8 * out, 1.5, 3 + rnd() * 3);
    }
    if (farm && this.due('donkey', e, 170) && day > 0.4 && rnd() < live) this.far('donkey', 90, 260, out);
    // Lanes: doors, a broom in the morning.
    if (lanes > 0.35 && H > 5.5 && H < 21.5 && this.due('door', e, 22)) this.far('door_creak', 8, 30, out, 1.2);
    if (lanes > 0.35 && morning > 0.5 && !p.rain && this.due('broom', e, 26)) {
      const a = rnd() * 6.2832;
      this.move('broom', x + Math.cos(a) * 14, z + Math.sin(a) * 14, 0.3, 0, 0, 7 + rnd() * 6, 0.5, 3);
    }
    // Bazaar: the smith, shutters going up and coming down, a handcart pushed past.
    if (this.due('hammer', e, 5) && hours(H, 8, 17.5) > 0.5)
      for (const f of this.forges)
        if (Math.hypot(f.x - x, f.z - z) < 170) {
          const q = rnd();
          m.shot(q < 0.12 ? 'snips' : q < 0.22 ? 'sheet' : 'hammer', 0.8, 1, true, f.x, f.y, f.z);
          break;
        }
    const opening = hours(H, 7, 8.8, 0.3) + hours(H, 17.6, 19, 0.3);
    if (this.home && p.market + opening > 0.6 && Math.abs(z + 230) < 90 && x > -90 && x < 1300 && opening > 0.3 && this.due('shutter', e, 7)) {
      const sx = x + (rnd() - 0.5) * 70,
        sz = z + (rnd() < 0.5 ? -1 : 1) * (8 + rnd() * 6);
      m.shot('shutter_roll', 0.9, 0.9 + rnd() * 0.2, true, sx, w.heightAt(sx, sz) + 2, sz);
    }
    // trade: money counted, a sack set down, a crate, glasses, somebody unloading
    const roof = this.city?.roof ?? 0,
      birds = this.city?.birds ?? 0;
    if (p.market > 0.5 && this.due('trade', e, (2.6 - 1.2 * roof) * (1 + 3 * birds))) {
      let n = roof > 0.5 ? LIGHT[(rnd() * LIGHT.length) | 0] : TRADE[(rnd() * TRADE.length) | 0];
      /* never the same thing three times running */ for (let i = 0; i < 6 && this.traded.includes(n); i++) n = roof > 0.5 ? LIGHT[(rnd() * LIGHT.length) | 0] : TRADE[(rnd() * TRADE.length) | 0];
      this.traded = [this.traded[1], n];
      this.far(n, 5 - 2 * roof, 19 - 11 * roof, (0.5 + rnd() * 0.5) * (1 + 1.5 * roof * (1 - birds)) * p.market * (1 - 0.6 * p.rain) * out, 0.9);
    }
    if (p.market > 0.5 && this.due('cart', e, 30 - 14 * roof)) {
      const dir = rnd() < 0.5 ? 1 : -1;
      this.move('handcart', x - dir * 16, z + (rnd() - 0.5) * 10, 0.4, dir * (1.1 + rnd() * 0.5), 0, 22, 0.55, 3);
    }
    // Fields: a few strokes of the spade.
    if (farm && field > 0.45 && urban < 0.3 && !p.rain && p.cold < 0.5 && hours(H, 6.5, 11.3) + hours(H, 14.5, 18.5) > 0.6 && this.due('spade', e, 24)) {
      const a = rnd() * 6.2832,
        d = 14 + rnd() * 35;
      for (let i = 0, n = 2 + ((rnd() * 4) | 0); i < n; i++) this.at('spade', a, d, out, 0.3, i * (1.5 + rnd() * 0.3));
    }
    // Airport: the windsock in the wind, now and then a small propeller plane far above.
    if (p.airport > 0.4 && p.blow > 0.15 && this.due('flap', e, 2.5))
      m.shot('cloth', 0.5, 0.7, true, APRON.x + 20, w.heightAt(APRON.x + 20, APRON.z) + 5, APRON.z, 8);
    if (p.air < 900 && H > 8 && H < 16 && !p.rain && this.due('plane', e, 220)) this.move('plane', x - 420, z - 130, 160, 48, 8, 18, 0.55, 150);
    // Thunder, far off and not often.
    if (p.rain > 0.35 && this.g.sky.kind !== 'storm' /* there every clap has its flash, see air.ts */ && this.due('thunder', e, 55))
      this.far('thunder', 350, 800, 0.55 + rnd() * 0.35, 120);
    // The school bell rings as the hour passes it.
    if (this.schools.some((s) => Math.hypot(s.x - x, s.z - z) < 400)) this.want('school_bell'); // loaded before it is due, or the first ring is dropped
    if (this.lastH >= 0 && H > this.lastH && H - this.lastH < 0.3 && !this.silenced)
      for (const b of BELLS)
        if (this.lastH < b && H >= b)
          for (const s of this.schools)
            if (Math.hypot(s.x - x, s.z - z) < 300) {
              const y = w.heightAt(s.x, s.z) + 3;
              m.shot('school_bell', 0.9, 1, true, s.x, y, s.z);
              break;
            }
    this.lastH = H;
  }
}
