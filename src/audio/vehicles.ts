import type { Game, LoopHandle, Vehicle, VehicleKind } from '../core/types';
import { Knob, type Clip, type Mixer } from './mixer';

type Eng = 'petrol' | 'diesel' | 'single' | 'twostroke' | /** open air-cooled four */ 'buggy';
/** lo..hi: real engine speed at the game's idle (850) and red line (top). */
interface KindSound {
  e: Eng;
  lo: number;
  hi: number;
  top: number;
  vol: number;
  horn: string;
  bike?: boolean;
  /** no cabin around the driver */ open?: boolean;
}
const KIND: Record<VehicleKind, KindSound> = {
  corolla: { e: 'petrol', lo: 850, hi: 5600, top: 5800, vol: 0.62, horn: 'horn_car' },
  taxi: { e: 'petrol', lo: 800, hi: 5300, top: 5800, vol: 0.62, horn: 'horn_car' },
  van: { e: 'petrol', lo: 780, hi: 4900, top: 5800, vol: 0.7, horn: 'horn_car' },
  hilux: { e: 'diesel', lo: 760, hi: 4000, top: 5800, vol: 0.8, horn: 'horn_car' },
  police: { e: 'diesel', lo: 780, hi: 4200, top: 5800, vol: 0.8, horn: 'horn_car' },
  truck: { e: 'diesel', lo: 560, hi: 2300, top: 2900, vol: 1, horn: 'horn_truck' },
  motorbike: { e: 'single', lo: 1350, hi: 8000, top: 7800, vol: 0.7, horn: 'horn_moto', bike: true },
  zarang: { e: 'twostroke', lo: 1250, hi: 6000, top: 7800, vol: 0.75, horn: 'horn_moto', bike: true },
};
/** Bodies with an engine of their own. */
const OWN: Record<string, KindSound> = { buggy: { e: 'buggy', lo: 900, hi: 5800, top: 5800, vol: 0.9, horn: 'horn_car', open: true } };
const sound = (v?: Vehicle | null) => OWN[v?.look ?? ''] ?? KIND[v?.kind ?? 'corolla'] ?? KIND.corolla;
const hash = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000;
};
const loose = (s: string) => s === 'dirt' || s === 'gravel' || s === 'grass' || s === 'rock' || s === 'water';

/** How far the ear is on the way from the recording at `a` to the one at `b`, as an angle: their loudness stays even, and both sound together only in the middle half. */
const way = (f: number, a: number, b: number) => {
  const x = Math.max(0, Math.min(1, (2 * Math.log(f / a)) / Math.log(b / a) - 0.5));
  return (Math.PI / 2) * x * x * (3 - 2 * x);
};
/** One vehicle's running sounds. The recordings of a motor with and without load start together, so they stay in phase while they crossfade. */
class Voice {
  v: Vehicle | null = null;
  private src: AudioBufferSourceNode[] = [];
  private g: GainNode[] = [];
  private gk: Knob[] = [];
  private rk: Knob[] = [];
  private rpm: number[] = [];
  private load: number[] = [];
  private bus: GainNode;
  private busK: Knob;
  private lp: BiquadFilterNode;
  private lpK: Knob;
  private pan: PannerNode;
  private roll: (AudioBufferSourceNode | null)[] = [null, null];
  private rollG: GainNode[] = [];
  private rollK: Knob[] = [];
  private rollR: (Knob | null)[] = [null, null];
  private skid: LoopHandle | null = null;
  private skidOn = '';
  private siren: LoopHandle | null = null;
  private d0 = -1;
  private dop = 1;
  private y0 = 0;
  private vy0 = 0;
  private knock = 0;
  private r = 0;
  private th = 0;
  private live = 0;
  private sk = { vol: 0, rate: 1, pos: undefined as unknown as Vehicle['position'] };
  private cog = -1;
  private shift = 0;
  constructor(
    private m: Mixer,
    private own: boolean,
    private snow: () => number,
  ) {
    const c = m.ctx;
    this.pan = m.panner(own ? 9 : 5);
    this.pan.connect(own ? m.bus.sfx : m.outside);
    this.lp = c.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 9000;
    this.lp.Q.value = 0.4;
    this.lp.connect(this.pan);
    this.lpK = new Knob(c, this.lp.frequency, 9000);
    this.bus = c.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(this.lp);
    this.busK = new Knob(c, this.bus.gain, 0);
    for (let i = 0; i < 6; i++) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.bus);
      this.g.push(g);
      this.gk.push(new Knob(c, g.gain, 0));
    }
    for (let i = 0; i < 2; i++) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.lp);
      this.rollG.push(g);
      this.rollK.push(new Knob(c, g.gain, 0));
    }
  }
  /** A wall or a hill between this car and the ear. */ wall = false;
  get rate() {
    return this.r;
  }
  /** Clips that were not decoded yet when the voice was attached. */ private need: string[] = [];
  /** True once they have arrived, so that attaching again will give the car its sound. */
  get late() {
    const n = this.need;
    return n.length > 0 && n.every((c) => this.m.clip(c) || this.m.failed(c)) && n.some((c) => this.m.clip(c));
  }
  /** Files this voice plays from. */ private files: string[] = [];
  private keep(name: string) {
    this.files.push(name);
    this.m.lend(name, 1);
  }
  private lack(name: string) {
    this.need.push(name);
    this.m.want(name);
  }
  attach(v: Vehicle, delay = 0) {
    this.detach();
    this.cog = -1;
    this.shift = 0;
    const e = sound(v).e,
      now = this.m.ctx.currentTime + 0.05;
    this.v = v;
    this.r = sound(v).lo;
    this.d0 = -1;
    this.y0 = v.position.y;
    this.vy0 = 0;
    this.live = now + delay;
    this.rpm.length = this.load.length = this.need.length = 0;
    const add = (i: number, on: boolean) => {
      const name = `eng_${e}_${i}${on ? 'on' : 'off'}`,
        c = this.m.clip(name);
      if (!c) {
        this.lack(name);
        return;
      }
      this.keep(name);
      const n = this.src.length,
        s = this.m.source(c, true, 1);
      this.rk[n] = new Knob(this.m.ctx, s.playbackRate, 1);
      s.connect(this.g[n]);
      s.start(now, c.from);
      this.src.push(s);
      this.rpm.push(c.meta.rpm ?? 2000);
      this.load.push(on ? 1 : 0);
    };
    if (v.mute) {
      /* a bicycle: only its tyres */
    } else if (this.own)
      for (let i = 0; i < 3; i++) {
        add(i, false);
        add(i, true);
      }
    else {
      add(0, false);
      add(1, true);
      add(2, true);
      for (let i = 0; i < 3; i++) this.load[i] = -1;
    }
    const roll = (i: number, name: string) => {
      const c: Clip | undefined = this.m.clip(name);
      if (!c) {
        this.lack(name);
        return;
      }
      this.keep(name);
      const s = this.m.source(c, true, 1);
      s.connect(this.rollG[i]);
      s.start(now, c.from + Math.random() * c.len * 0.9);
      this.roll[i] = s;
      this.rollR[i] = new Knob(this.m.ctx, s.playbackRate, 1);
    };
    if (this.own || loose(v.surface)) roll(0, 'roll_dirt');
    if (this.own || !loose(v.surface)) roll(1, 'roll_asphalt');
    if (this.own) for (const n of ['skid_dirt', 'skid_asphalt']) this.m.want(n);
  }
  detach() {
    const t = this.m.ctx.currentTime;
    for (const s of this.src) s.stop(t + 0.35);
    for (const s of this.roll) s?.stop(t + 0.35);
    for (const n of this.files) this.m.lend(n, -1);
    this.files.length = this.src.length = 0;
    this.roll[0] = this.roll[1] = null;
    for (const k of this.gk) k.to(0, 0.06);
    for (const k of this.rollK) k.to(0, 0.06);
    this.busK.to(0, 0.06);
    this.need.length = 0;
    this.skid?.stop(0.1);
    this.skid = null;
    this.siren?.stop(0.5);
    this.siren = null;
    this.v = null;
  }
  update(dt: number, wanted: number) {
    const v = this.v;
    if (!v) return;
    const m = this.m,
      p = v.position,
      k = sound(v),
      now = m.ctx.currentTime,
      on = !v.dead && (v.driver !== null || this.own);
    m.place(this.pan, p.x, p.y + 0.6, p.z);
    const d = m.dist(p.x, p.y, p.z);
    if (this.own) this.dop = 1;
    else {
      if (this.d0 >= 0 && dt > 0) {
        const vr = Math.max(-60, Math.min(60, (d - this.d0) / dt));
        this.dop += (340 / (340 + vr) - this.dop) * Math.min(1, dt * 8);
      }
      this.d0 = d;
    }
    const q = ((v.rpm || 0) - 850) / (k.top - 850),
      target = Math.max(k.lo * 0.6, Math.min(k.hi * 1.15, k.lo + q * (k.hi - k.lo)));
    this.r += (target - this.r) * Math.min(1, dt * 22);
    // the foot comes off for a moment while he changes gear
    const cog = (v as { gear?: number }).gear ?? -1;
    if (cog !== this.cog) {
      if (this.cog > 0 && cog > 0 && this.own && !k.bike) m.shot('shift', 0.7, k.e === 'diesel' ? 0.92 : 1, true, p.x, p.y, p.z);
      if (this.cog > 0 && cog > 0) this.shift = k.bike || k.open ? 0.16 : v.kind === 'truck' ? 0.45 : 0.28;
      this.cog = cog;
    }
    this.shift -= dt;
    this.th += ((this.shift > 0 ? 0.1 : Math.min(1, Math.abs(v.throttle))) - this.th) * Math.min(1, dt * (this.shift > 0 ? 25 : 12));
    const f = this.r * (0.97 + 0.06 * hash(v.id)),
      t = this.th,
      per = this.own ? 2 : 1,
      n = this.src.length;
    for (let i = 0; i < n; i++) {
      const j = Math.floor(i / per) * per,
        a = this.rpm[i],
        lo = this.rpm[j - per],
        hi = this.rpm[j + per];
      let w = 1;
      if (f < a) w = lo === undefined ? 1 : Math.sin(way(f, lo, a));
      else if (hi !== undefined) w = Math.cos(way(f, a, hi));
      const l = this.load[i];
      w *= l < 0 ? 0.55 + 0.45 * t : l > 0 ? t : 1 - 0.85 * t;
      this.gk[i].to(w, 0.03);
      this.rk[i].to(Math.max(0.3, Math.min(3, (f / a) * this.dop)), 0.03);
    }
    this.busK.to(on && now > this.live ? k.vol * (0.6 + 0.3 * t + 0.25 * Math.min(1, f / 5000)) * (this.own ? 0.76 : 0.8) : 0, 0.09);
    this.lpK.to(this.wall ? 600 : Math.max(700, 11000 * Math.exp(-d / 95)), 0.12);
    const sp = Math.abs(v.speed),
      ground = loose(v.surface),
      rv = Math.min(1, sp / 24);
    if (this.rollR[0]) {
      this.rollK[0].to(ground || !this.own ? 0.75 * Math.pow(rv, 0.8) : 0, 0.08);
      this.rollR[0].to((0.65 + 0.6 * rv) * this.dop, 0.1);
    }
    if (this.rollR[1]) {
      this.rollK[1].to(!ground || !this.own ? 0.6 * Math.pow(rv, 0.9) : 0, 0.08);
      this.rollR[1].to((0.7 + 0.55 * rv) * this.dop, 0.1);
    }
    const s = Math.min(1, v.skid),
      lie = Math.min(1, this.snow() * 1.6),
      snowy = lie > 0.3,
      /* no tyre squeals on snow: it slides with a soft hiss */ name = ground || snowy ? 'skid_dirt' : 'skid_asphalt',
      want = s > 0.12 && sp > 1.2;
    if (this.skid && (!want || name !== this.skidOn)) {
      this.skid.stop(0.18);
      this.skid = null;
    }
    if (want && !this.skid && (this.own || d < 70)) {
      this.skidOn = name;
      this.skid = m.loop(name, { pos: p, vol: 0, ref: 6 });
    }
    if (this.skid) {
      this.sk.vol = Math.pow(s, 0.8) * (snowy ? 0.35 : ground ? 0.8 : 0.6);
      this.sk.rate = (snowy ? 0.7 : 0.85) + 0.25 * rv;
      this.sk.pos = p;
      this.skid.set(this.sk);
    }
    const w = v.kind === 'police' && v.driver === 'ai' && wanted > 0 && !v.dead;
    if (w && !this.siren) this.siren = m.loop('siren', { pos: p, vol: 0.8, rate: 0.98 + 0.04 * hash(v.id) });
    else if (!w && this.siren) {
      this.siren.stop(0.6);
      this.siren = null;
    }
    if (this.siren) {
      this.sk.vol = 0.8;
      this.sk.rate = this.dop;
      this.sk.pos = p;
      this.siren.set(this.sk);
    }
    this.knock -= dt;
    if (dt > 0) {
      const vy = (p.y - this.y0) / dt,
        j = Math.abs(vy - this.vy0);
      this.y0 = p.y;
      this.vy0 += (vy - this.vy0) * Math.min(1, dt * 14);
      if (j > 1.1 && j < 30 && sp > 1.5 && this.knock <= 0 && (this.own || d < 45)) {
        this.knock = 0.11 + Math.random() * 0.1;
        m.shot('suspension', Math.min(1, j / 4.5), k.bike ? 1.35 : v.kind === 'truck' ? 0.75 : 1, true, p.x, p.y, p.z);
      }
    }
  }
}

export class VehicleSounds {
  private own: Voice;
  private others: Voice[] = [];
  private t = 0;
  private near: Vehicle[] = [];
  private nd: number[] = [];
  private last = -1;
  private air: LoopHandle | null = null;
  private airSet = { vol: 0, rate: 1 };
  /** the body of the car booms and rattles */ private hum: LoopHandle | null = null;
  private humSet = { vol: 0, rate: 1 };
  constructor(
    private g: Game,
    private m: Mixer,
  ) {
    const snow = () => g.sky?.lie ?? 0;
    this.own = new Voice(m, true, snow);
    for (let i = 0; i < 5; i++) this.others.push(new Voice(m, false, snow));
    g.on('vehicle:enter', ({ v }) => {
      const p = v.position,
        b = sound(v).bike;
      for (const o of this.others) if (o.v === v) o.detach();
      if (v.mute) m.shot('gear', 1, 1, true, p.x, p.y, p.z);
      else if (!v.dead) m.shot(b ? 'kick' : 'starter', 1, v.kind === 'truck' ? 0.8 : 1, true, p.x, p.y, p.z, undefined, b ? 0.1 : 0.4);
      this.own.attach(v, b ? 0.45 : 1.05);
    });
    g.on('vehicle:exit', ({ v }) => {
      const p = v.position;
      this.own.detach();
      if (v.dead || v.mute) return;
      if (!sound(v).bike) m.shot('handbrake', 1, 1, true, p.x, p.y, p.z);
      m.shot('engine_off', 1, v.kind === 'truck' ? 0.8 : sound(v).bike ? 1.35 : 1, true, p.x, p.y, p.z, undefined, 0.15);
    });
    g.on('vehicle:crash', ({ v, power, pos }) => this.crash(power, pos.x, pos.y, pos.z, v.kind === 'truck' ? 0.85 : sound(v).bike ? 1.25 : 1));
    g.on('vehicle:hit', ({ a, b, power }) => this.crash(power, (a.position.x + b.position.x) / 2, a.position.y + 0.6, (a.position.z + b.position.z) / 2, 0.95));
    g.on('vehicle:dead', ({ v }) => {
      if (v.mute) return;
      m.shot('engine_off', 1, 0.8, true, v.position.x, v.position.y, v.position.z);
      const h = m.loop('steam', { pos: v.position, vol: 1 });
      setTimeout(() => h.stop(4), 14000);
    });
  }
  /** Power is the change of speed in m/s: about 1 is a scrape, 10 a wreck. */
  private crash(power: number, x: number, y: number, z: number, rate: number) {
    const f = Math.min(1, power / 10),
      now = this.m.ctx.currentTime;
    if (f < 0.04 || now - this.last < 0.09) return;
    this.last = now;
    /* one contact raises both a crash and a hit */ this.m.shot(
      f < 0.25 ? 'crash_light' : f < 0.65 ? 'crash_mid' : 'crash_heavy',
      f < 0.25 ? 0.35 + f * 2.4 : f < 0.65 ? 0.6 + f * 0.6 : 1,
      rate,
      true,
      x,
      y,
      z,
    );
  }
  /** He may get in at any moment: its motor is fetched, and kept while he stands by. */
  private warm(v: Vehicle) {
    for (const i of ['0off', '0on', '1off', '1on', '2off', '2on']) {
      const n = `eng_${sound(v).e}_${i}`;
      this.m.want(n);
      this.m.lend(n);
    }
  }
  /** The vehicle that owns this position vector. */
  private at(pos: unknown) {
    const l = this.g.vehicles.list;
    if (Array.isArray(l)) for (const v of l) if (v.position === pos) return v;
    return null;
  }
  /** The player leans on his horn: it sounds until he lets go. */ private held: unknown = null;
  hold(pos: Vehicle['position'], vol: number): LoopHandle {
    const v = this.at(pos),
      k = sound(v),
      h = this.m.loop(k.horn, { pos, vol, held: true, rate: 0.94 + 0.12 * hash(v?.id ?? '') });
    this.held = pos;
    return {
      set: (o) => h.set(o),
      stop: (f) => {
        this.held = null;
        h.stop(f);
      },
    };
  }
  horn(pos: Vehicle['position'], vol: number) {
    if (pos === this.held) return;
    const v = this.at(pos),
      k = sound(v);
    this.m.shot(v?.mute ? 'bike_bell' : k.horn, vol, 0.94 + 0.12 * hash(v?.id ?? ''), true, pos.x, pos.y + 0.8, pos.z);
  }
  hasDoor(pos: unknown) {
    const v = this.at(pos);
    const k = sound(v);
    return !v || (!k.bike && !k.open);
  }
  /** He sits behind glass. */ get closed() {
    const v = this.own.v;
    return !!v && !v.mute && !sound(v).bike && !sound(v).open;
  }
  debug() {
    return { own: this.own.v?.id ?? null, rpm: this.own.rate, others: this.others.filter((o) => o.v).length };
  }
  /** The wind of driving, in the player's ears only: it grows with the square of the speed, open on a bike and dull behind glass. */
  private rush(v: Vehicle | null) {
    const k = v && !v.dead ? Math.min(1, Math.abs(v.speed) / 28) : 0,
      open = v ? v.mute || sound(v).bike || sound(v).open : false,
      vol = k * k * (open ? 0.8 : 0.22);
    const hum = open ? 0 : Math.min(1, k * 1.6) * 0.5;
    if (hum > 0.02) {
      this.humSet.vol = hum;
      this.humSet.rate = 0.85 + 0.35 * k;
      this.hum ??= this.m.loop('cabin', { vol: 0 });
      this.hum.set(this.humSet);
    } else if (this.hum) {
      this.hum.stop(0.5);
      this.hum = null;
    }
    if (vol < 0.012) {
      this.air?.stop(0.4);
      this.air = null;
      return;
    }
    this.airSet.vol = vol;
    this.airSet.rate = (open ? 0.95 : 0.75) + 0.5 * k;
    if (!this.air) this.air = this.m.loop('wind_high', { vol: 0, rate: this.airSet.rate });
    this.air.set(this.airSet);
  }
  update(dt: number) {
    const g = this.g,
      mine = typeof g.player.vehicle?.speed === 'number' ? g.player.vehicle : null;
    if (this.own.v !== mine) {
      if (mine) this.own.attach(mine);
      else this.own.detach();
    }
    if ((this.t -= dt) <= 0) {
      this.t = 0.3;
      const near = this.near,
        nd = this.nd;
      near.length = nd.length = 0;
      const list = g.vehicles.list;
      if (Array.isArray(list))
        for (const v of list) {
          if (v === mine || v.dead) continue;
          let d = this.m.dist(v.position.x, v.position.y, v.position.z);
          if (d < 14 && !v.mute) this.warm(v);
          if (v.driver === null) continue;
          if (d > 150) continue;
          for (const o of this.others) if (o.v === v) d *= 0.8;
          let i = nd.length;
          while (i > 0 && nd[i - 1] > d) i--;
          if (i < 5) {
            nd.splice(i, 0, d);
            near.splice(i, 0, v);
            if (nd.length > 5) nd.length = near.length = 5;
          }
        }
      for (const o of this.others) if (o.v && !near.includes(o.v)) o.detach();
      for (const v of near) {
        let has = false,
          free: Voice | null = null;
        for (const o of this.others) {
          if (o.v === v) has = true;
          else if (!o.v && !free) free = o;
        }
        if (!has && free) free.attach(v);
      }
      // a car that came before its clips were decoded is attached again
      for (const o of [this.own, ...this.others]) if (o.v && o.late) o.attach(o.v);
      for (const o of this.others)
        if (o.v) {
          const p = o.v.position;
          o.wall = this.m.dist(p.x, p.y, p.z) > 8 && (this.m.occluded?.(p.x, p.y, p.z) ?? false);
        }
    }
    this.rush(mine);
    const w = +g.vehicles.wanted || 0;
    this.own.update(dt, w);
    for (const o of this.others) o.update(dt, w);
  }
}
