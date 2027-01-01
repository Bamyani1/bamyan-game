import type { Game, LoopHandle, Vehicle, VehicleKind } from '../core/types';
import { Knob, type Clip, type Mixer } from './mixer';

type Eng = 'petrol' | 'diesel' | 'lorry' | 'single' | /** three wheels and a bed */ 'three' | /** open air-cooled four */ 'buggy' | 'bugatti' | 'utopia';
/** lo..hi: real engine speed at idle and where the last gear change comes. */
interface KindSound {
  e: Eng;
  lo: number;
  hi: number;
  vol: number;
  horn: string;
  bike?: boolean;
  /** no cabin around the driver */ open?: boolean;
  /** how quickly it gains speed when it runs free, 1 = a car */ quick?: number;
  /** how much of the recording an octave down lies under it on the gas: the growl */ deep?: number;
  /** what it does beside running */ wild?: Temper;
}
/** How loud and at which pitch it whistles, blows off, shoots in the pipe and starts, from the recordings made for the Utopia. `gate`: a bare lever. */
interface Temper {
  start?: number;
  pop?: [number, number];
  blow?: [number, number];
  turbo?: [number, number];
  gate?: boolean;
}
const KIND: Record<VehicleKind, KindSound> = {
  corolla: { e: 'petrol', lo: 880, hi: 4500, vol: 0.72, horn: 'horn_car' },
  taxi: { e: 'petrol', lo: 840, hi: 4300, vol: 0.72, horn: 'horn_car' },
  van: { e: 'petrol', lo: 820, hi: 4000, vol: 0.78, horn: 'horn_car' },
  hilux: { e: 'diesel', lo: 780, hi: 3500, vol: 0.88, horn: 'horn_car', quick: 0.8, deep: 0.8, wild: { turbo: [0.3, 0.8] } },
  police: { e: 'diesel', lo: 800, hi: 3700, vol: 0.88, horn: 'horn_car', quick: 0.8, deep: 0.8, wild: { turbo: [0.3, 0.8] } },
  truck: { e: 'lorry', lo: 620, hi: 2200, vol: 1.1, horn: 'horn_truck', quick: 0.5, deep: 0.8, wild: { turbo: [0.4, 0.62] } },
  motorbike: { e: 'single', lo: 1400, hi: 6800, vol: 0.7, horn: 'horn_moto', bike: true, quick: 1.6, deep: 0.5 },
  zarang: { e: 'three', lo: 1750, hi: 4800, vol: 0.75, horn: 'horn_moto', bike: true, quick: 1.4 },
};
/** Bodies with an engine of their own. */
const OWN: Record<string, KindSound> = {
  buggy: { e: 'buggy', lo: 1000, hi: 4700, vol: 1, horn: 'horn_car', open: true, quick: 1.4, deep: 0.9, wild: { pop: [0.5, 1.15] } },
  bugatti: { e: 'bugatti', lo: 850, hi: 5200, vol: 1.02, horn: 'horn_car', quick: 2, deep: 1.3, wild: { start: 0.84, pop: [0.75, 0.82], blow: [1, 0.85], turbo: [1, 0.82] } },
  /* a V8 too, slower and deeper */ urus: { e: 'bugatti', lo: 780, hi: 4700, vol: 1, horn: 'horn_car', quick: 1.6, deep: 1.5, wild: { start: 0.78, pop: [0.95, 0.74], blow: [0.5, 1], turbo: [0.5, 0.95] } },
  utopia: { e: 'utopia', lo: 860, hi: 6700, vol: 1.15, horn: 'horn_car', quick: 2.6, deep: 0.7, wild: { start: 1, pop: [1, 1], blow: [1, 1], turbo: [1, 1], gate: true } },
  patrol: { e: 'diesel', lo: 700, hi: 3900, vol: 1.1, horn: 'horn_car', quick: 1.1, deep: 1.1, wild: { blow: [0.7, 0.9], turbo: [0.8, 0.7] } },
  minibus: { e: 'diesel', lo: 720, hi: 3000, vol: 0.9, horn: 'horn_car', quick: 0.6 },
  hiace: { e: 'diesel', lo: 760, hi: 3900, vol: 0.85, horn: 'horn_car', quick: 0.85 },
  canter: { e: 'diesel', lo: 640, hi: 2900, vol: 0.95, horn: 'horn_truck', quick: 0.55 },
  cruiser: { e: 'diesel', lo: 640, hi: 3300, vol: 1.05, horn: 'horn_car', quick: 0.75, deep: 1.35, wild: { turbo: [0.7, 0.62], blow: [0.4, 0.75] } },
  armored: { e: 'lorry', lo: 590, hi: 2150, vol: 1.2, horn: 'horn_truck', quick: 0.42, deep: 1.1, wild: { turbo: [0.55, 0.56], blow: [0.45, 0.6] } },
  tractor: { e: 'lorry', lo: 640, hi: 2100, vol: 0.9, horn: 'horn_truck', open: true, quick: 0.5 },
};
/** Recordings of each motor, from idle up: with and without load, idle without. */
const LAYERS: Record<Eng, number> = { petrol: 5, diesel: 4, lorry: 4, single: 4, three: 4, buggy: 4, bugatti: 4, utopia: 7 };
const files = (e: Eng) => Array.from({ length: LAYERS[e] }, (_, i) => (i ? [`eng_${e}_${i}off`, `eng_${e}_${i}on`] : [`eng_${e}_0off`])).flat();
const extra = ({ wild: w }: KindSound) =>
  w ? [w.start && 'start', w.pop && 'pop', w.pop && 'bang', w.blow && 'blow', w.turbo && 'turbo', w.gate && 'gate'].filter((n) => n).map((n) => `utopia_${n}`) : [];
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
/** What the ear hears of the gearbox. The physics changes up only at the red line; a driver who asks for little changes up early, and changes down again when he puts his foot down. */
class Revs {
  r = 0;
  gear = 1;
  /** 0 rolling, 1 flat out */ load = 0;
  /** how hard he has been driving for a while */ private ask = 0;
  private wait = 0;
  private v0 = -1;
  private pull = 0;
  private t = 0;
  /** seconds the foot still blips between two gears on the way down */ private blip = 0;
  /** the limiter cuts the sparks */ cut = false;
  reset(k: KindSound) {
    this.r = k.lo;
    this.gear = 1;
    this.ask = this.load = this.wait = this.blip = 0;
    this.cut = false;
    this.v0 = -1;
  }
  /** True when he has just changed gear. */
  step(dt: number, v: Vehicle, k: KindSound, own: boolean) {
    const car = v as unknown as { gear?: number; spec?: { gears?: number[]; change?: number }; box?: { tops?: number[] } | null; onGround?: number },
      G = car.box?.tops ?? car.spec?.gears ?? [10, 18, 27, 37, 46],
      V = Math.abs(v.speed),
      span = k.hi - k.lo;
    let gas = Math.min(1, Math.abs(v.throttle));
    if (!own) {
      /* the others: from how they gain speed */ if (this.v0 >= 0 && dt > 0) this.pull += ((V - this.v0) / dt - this.pull) * Math.min(1, dt * 3);
      this.v0 = V;
      gas = Math.max(0, Math.min(1, (V > 0.5 ? 0.3 : 0) + this.pull * 0.45));
    }
    this.ask += (gas - this.ask) * Math.min(1, dt * (gas > this.ask ? 1.7 : 0.8));
    this.wait -= dt;
    const at = (g: number) => Math.min(1.08, V / G[g - 1]),
      e = this.ask * this.ask,
      was = this.gear,
      loose = own && (v.skid > 0.4 || (car.onGround ?? 1) < 0.3);
    this.gear = Math.min(this.gear, G.length);
    if (car.box || (this.ask > 0.85 && own)) this.gear = car.gear ?? 1;
    else if (this.wait <= 0 && !loose) {
      if (this.gear < G.length && at(this.gear) > 0.34 + 0.58 * e) this.gear++;
      else while (this.gear > 1 && at(this.gear) < 0.14 + 0.28 * e) this.gear--;
    }
    const changed = this.gear !== was;
    if (changed) this.wait = this.gear > was ? (car.spec?.change ?? 0.26) + 0.1 : 0.2;
    if (k.wild?.pop) {
      if (changed && this.gear < was && V > 4) this.blip = 0.2;
      this.blip -= dt;
    }
    const blip = this.blip > 0,
      shut = this.wait > 0 && this.gear > 1 && !blip;
    if (blip) gas = Math.max(gas, 0.85);
    this.load += ((shut ? 0 : gas) - this.load) * Math.min(1, dt * (shut ? 25 : 9));
    let q = at(this.gear);
    /* the clutch slips as he moves off */ if (this.gear === 1) q += (0.06 + 0.24 * this.load) * Math.max(0, 1 - V / (0.5 * G[0])) * (this.load > 0.05 ? 1 : 0);
    /* he stands on the brake and plays with the gas: 4000 a minute, no more */ if (k.wild?.pop && V < 1.5) q = Math.max(q, 0.55 * gas);
    if (blip) q += 0.1;
    if (own) q += 0.2 * v.skid * this.load;
    if (own && (car.onGround ?? 1) < 0.3 && gas > 0.3) q = Math.max(q, 0.9 * gas);
    this.t += dt;
    const breath = (Math.sin(this.t * 2.1) + Math.sin(this.t * 3.7 + 1)) * 0.006 * (1 - Math.min(1, q * 4)),
      want = (k.lo + span * Math.min(1.12, q)) * (1 + breath),
      most = span * (k.quick ?? 1) * dt * (want > this.r ? 1.5 : k.wild?.pop && V < 1.5 ? 0.6 : 1.3),
      d = (want - this.r) * Math.min(1, dt * 14);
    this.r += Math.max(-most, Math.min(most, d));
    this.cut = !!k.wild?.pop && this.load > 0.5 && (V < 1.5 ? q > 0.52 && this.r > want * 0.985 : q > 1.03) && this.t % 0.085 < 0.045;
    return changed && was > 0;
  }
}
/** What a wild motor does beside running: the turbos wind up and let go, shots in the pipe when the foot comes off or a gear goes in. */
class Wild {
  /** pressure of the turbos, 0..1 */ boost = 0;
  /** unburnt fuel in the pipe, 0..1 */ private heat = 0;
  /** how high it turned a moment ago: standing, the revs are down before the shots come */ private high = 0;
  private pulled = false;
  private left = 0;
  private next = 0;
  private whistle: LoopHandle | null = null;
  private set = { vol: 0, rate: 1 };
  constructor(
    private m: Mixer,
    private is: Temper,
  ) {
    if (is.turbo) this.whistle = m.loop('utopia_turbo', { vol: 0 });
  }
  private shot(n: string, vol: number, rate: number, p: Vehicle['position']) {
    this.m.shot(`utopia_${n}`, vol, rate, true, p.x, p.y + 0.5, p.z);
  }
  private blow(v: Vehicle, vol: number, rate: number) {
    const b = this.is.blow;
    if (b) this.shot('blow', vol * b[0], rate * b[1], v.position);
  }
  private pop(v: Vehicle, vol: number, rate: number, n = 'pop') {
    const q = this.is.pop;
    if (!q) return;
    this.shot(n, vol * q[0], rate * q[1], v.position);
    (v as { spit?(k: number): void }).spit?.(n === 'bang' ? 1 : vol);
  }
  /** x: how high it turns, 0..1; change: gears up or down. */
  step(dt: number, v: Vehicle, x: number, load: number, change: number) {
    const r = Math.random,
      up = load * Math.min(1, Math.max(0, (x - 0.08) / 0.32)),
      b = this.boost,
      h = (this.high = Math.max(x, this.high - 0.8 * dt));
    this.boost += (up - b) * Math.min(1, dt * (up > b ? 1.9 : 6));
    this.heat = Math.max(0, Math.min(1, this.heat + dt * (load > 0.6 ? 0.8 * (0.4 + x) : -0.5)));
    if (change && this.is.gate) this.shot('gate', 0.9, 1, v.position);
    if (change > 0 && this.heat > 0.12 && x > 0.35) {
      this.pop(v, 0.55 + 0.45 * x, 0.95 + 0.1 * r(), 'bang');
      if (b > 0.5) this.blow(v, 0.5 * b, 1.25);
      this.boost *= 0.7;
    } else if (change < 0 && x > 0.3) this.pop(v, 0.5, 0.9);
    if (load > 0.55) this.pulled = true;
    if (load < 0.2 && this.pulled && Math.abs(v.throttle) < 0.2) {
      /* the foot comes off */ this.pulled = false;
      if (b > 0.25) this.blow(v, 0.35 + 0.65 * b, 1.12 - 0.2 * b);
      this.left = h > 0.3 ? Math.max(2, Math.round((2 + 9 * r()) * (0.35 + 0.65 * this.heat) * (0.5 + h))) : 0;
      this.next = 0.09 + 0.1 * r();
    }
    if (load > 0.4 || h < 0.12) this.left = 0;
    if (this.left > 0 && (this.next -= dt) <= 0) {
      /* bursts, with gaps between them */ this.left--;
      this.next = r() < 0.65 ? 0.045 + 0.06 * r() : 0.18 + 0.3 * r();
      this.pop(v, (0.45 + 0.55 * r()) * (0.55 + 0.45 * h), 0.82 + 0.3 * r());
    }
    const [loud, high] = this.is.turbo ?? [0, 1];
    this.set.vol = 0.65 * loud * Math.pow(this.boost, 1.6);
    this.set.rate = (0.5 + 0.8 * this.boost) * high;
    this.whistle?.set(this.set);
  }
  stop() {
    this.whistle?.stop(0.4);
    this.whistle = null;
  }
}
/** A motor that works hard: its peaks are pressed flat, one side more than the other, and that fills the sound with a rasp. */
const RASP = (() => {
  const c = new Float32Array(2049);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh((i / 1024 - 1) * 4 + 0.3) - Math.tanh(0.3);
  return c;
})();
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
  /** all recordings together, before they are pressed; `deep` are those an octave down */ private all: GainNode;
  private allK: Knob;
  private under: BiquadFilterNode;
  private deep: AudioBufferSourceNode[] = [];
  private deepG: GainNode[] = [];
  private deepK: Knob[] = [];
  private deepR: Knob[] = [];
  /** which recording each of them belongs to */ private deepOf: number[] = [];
  private bite: BiquadFilterNode;
  private biteK: Knob;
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
  /** speed a moment ago, how fast he loses it, and the stop that is already heard */ private was = 0;
  private slow = 0;
  private stopped = true;
  private live = 0;
  private woke = 0;
  private sk = { vol: 0, rate: 1, pos: undefined as unknown as Vehicle['position'] };
  private revs = new Revs();
  private wild: Wild | null = null;
  private tone: BiquadFilterNode;
  private toneK: Knob;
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
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 6000;
    this.tone.Q.value = 0.3;
    this.bus.connect(this.tone);
    this.tone.connect(this.lp);
    this.all = c.createGain();
    this.allK = new Knob(c, this.all.gain, 1);
    const press = c.createWaveShaper(),
      still = c.createBiquadFilter();
    press.curve = RASP;
    if (own) press.oversample = '2x';
    still.type = 'highpass';
    still.frequency.value = 28;
    this.bite = c.createBiquadFilter();
    this.bite.type = 'peaking';
    this.bite.frequency.value = 2300;
    this.bite.Q.value = 0.7;
    this.bite.gain.value = 0;
    this.biteK = new Knob(c, this.bite.gain, 0);
    this.all.connect(press).connect(still).connect(this.bite).connect(this.bus);
    this.under = c.createBiquadFilter();
    this.under.type = 'lowpass';
    this.under.frequency.value = 330;
    this.under.connect(this.all);
    this.toneK = new Knob(c, this.tone.frequency, 6000);
    this.busK = new Knob(c, this.bus.gain, 0);
    for (let i = 0; i < 2 * Math.max(...Object.values(LAYERS)); i++) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.all);
      this.g.push(g);
      this.gk.push(new Knob(c, g.gain, 0));
    }
    for (let i = 0; own && i < Math.max(...Object.values(LAYERS)); i++) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.under);
      this.deepG.push(g);
      this.deepK.push(new Knob(c, g.gain, 0));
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
    return this.revs.r;
  }
  /** seconds until the starter is through */ get wait() {
    return Math.max(0, this.live - this.m.ctx.currentTime);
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
    const e = sound(v).e,
      now = this.m.ctx.currentTime + 0.05;
    this.v = v;
    this.revs.reset(sound(v));
    this.d0 = -1;
    this.y0 = v.position.y;
    this.vy0 = this.slow = this.was = 0;
    this.stopped = true;
    this.live = now + delay;
    this.woke = now;
    const w = this.own ? sound(v).wild : undefined;
    if (w) this.wild = new Wild(this.m, w);
    this.rpm.length = this.load.length = this.need.length = 0;
    const add = (name: string) => {
      const c = this.m.clip(name);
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
      this.load.push(name.endsWith('_0off') || !this.own ? -1 : name.endsWith('on') ? 1 : 0);
      if (!this.own || !name.endsWith('on') || !sound(v).deep) return;
      const o = this.m.source(c, true, 0.5),
        q = this.deep.length;
      this.deepR[q] = new Knob(this.m.ctx, o.playbackRate, 0.5);
      o.connect(this.deepG[q]);
      o.start(now, c.from);
      this.deep.push(o);
      this.deepOf[q] = n;
    };
    if (v.mute) {
      /* a bicycle: only its tyres */
    } else
      for (const name of files(e)) {
        /* the others are heard under load, their idle apart */ if (this.own || name.endsWith('on') || name.endsWith('0off')) add(name);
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
    for (const s of this.deep) s.stop(t + 0.35);
    for (const s of this.roll) s?.stop(t + 0.35);
    for (const n of this.files) this.m.lend(n, -1);
    this.files.length = this.src.length = this.deep.length = 0;
    this.roll[0] = this.roll[1] = null;
    for (const k of this.gk) k.to(0, 0.06);
    for (const k of this.deepK) k.to(0, 0.06);
    for (const k of this.rollK) k.to(0, 0.06);
    this.busK.to(0, 0.06);
    this.need.length = 0;
    this.skid?.stop(0.1);
    this.skid = null;
    this.siren?.stop(0.5);
    this.siren = null;
    this.wild?.stop();
    this.wild = null;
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
    const R = this.revs,
      g0 = R.gear,
      changed = R.step(dt, v, k, this.own),
      wild = !!this.wild,
      gate = !!k.wild?.gate;
    if (changed && this.own && !k.bike && !gate) m.shot('shift', 0.7, k.e === 'petrol' ? 1 : 0.92, true, p.x, p.y, p.z);
    const f = R.r * (0.97 + 0.06 * hash(v.id)),
      t = R.load,
      x = Math.max(0, Math.min(1, (R.r - k.lo) / (k.hi - k.lo))),
      per = this.own ? 2 : 1,
      n = this.src.length;
    for (let i = 0; i < n; i++) {
      /* idle stands alone, then two by two */ const j = i && Math.floor((i - 1) / per) * per + 1,
        a = this.rpm[i],
        lo = j ? this.rpm[Math.max(0, j - per)] : undefined,
        hi = this.rpm[j ? j + per : 1];
      let w = 1;
      if (f < a) w = lo === undefined ? 1 : Math.sin(way(f, lo, a));
      else if (hi !== undefined) w = Math.cos(way(f, a, hi));
      if (this.load[i] >= 0) w *= Math.sqrt(this.load[i] ? t : 1 - t);
      this.gk[i].to(w, 0.03);
      this.rk[i].to(Math.max(0.3, Math.min(3, (f / a) * this.dop)), 0.03);
      const q = this.deepOf.indexOf(i);
      if (q >= 0 && q < this.deep.length) {
        this.deepK[q].to(w * (k.deep ?? 0), 0.03);
        this.deepR[q].to(Math.max(0.15, Math.min(1.5, (f / a) * 0.5)), 0.03);
      }
    }
    if (this.wild) {
      if (now > this.live) this.wild.step(dt, v, x, t, changed ? R.gear - g0 : 0);
      else if (Math.abs(v.speed) > 2 && now > this.woke + 0.9) this.live = now;
    }
    const slow = R.cut ? 0.008 : !wild ? 0.07 : now < this.live + 0.5 ? 0.2 : 0.03;
    /* the harder it works the more it is pressed; `even` takes back what that alone makes it louder */
    const press = this.own ? 0.8 + 1.9 * t * (0.5 + 0.5 * x) : 1,
      even = 0.25 * (Math.sqrt(1 + 0.25 * press * press) / press);
    this.allK.to(press, 0.05);
    this.biteK.to(this.own ? 1 + 4 * t : 1.5, 0.08);
    this.busK.to(on && now > this.live ? even * k.vol * (this.own ? 0.4 + 0.2 * x + 0.6 * t : 0.37 + 0.25 * x + 0.37 * t) * (R.cut ? 0.25 : 1) * (this.own && m.talks ? 0.68 : 1) : 0, slow);
    this.toneK.to((1700 + 3000 * x + 7500 * t) * (gate ? 1.5 : 1), 0.06);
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
      this.brakes(dt, sp, d, k);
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
  /** s until brakes in the traffic may squeak again: in a jam not every one does */ private static quiet = 0;
  /** He comes to a stand: old brakes squeak over the last metres, a lorry lets its air out. */
  private brakes(dt: number, sp: number, d: number, k: KindSound) {
    this.slow += ((this.was - sp) / dt - this.slow) * Math.min(1, dt * 8);
    this.was = sp;
    if (sp > 4) this.stopped = false;
    if (this.stopped || this.slow < 1.5 || sp > this.slow * 0.9) return;
    this.stopped = true;
    const v = this.v!,
      p = v.position,
      big = k.e === 'lorry',
      hard = Math.min(1, this.slow / 7);
    if (v.mute || k.bike || v.skid > 0.3 || d > 60) return;
    const now = this.m.ctx.currentTime;
    if (!this.own) {
      if (now < Voice.quiet) return;
      Voice.quiet = now + 4 + 4 * Math.random();
    }
    if (big || hash(v.id + 'b') > 0.4) this.m.shot('brakes', 0.3 + 0.5 * hard, big ? 0.8 : 0.95 + 0.2 * hash(v.id), true, p.x, p.y, p.z);
    if (big && !k.open) this.m.shot('air_off', 0.5 + 0.5 * hard, 1, true, p.x, p.y, p.z, undefined, sp / this.slow + 0.25);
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
        s = sound(v),
        b = s.bike;
      for (const o of this.others) if (o.v === v) o.detach();
      if (v.mute) m.shot('gear', 1, 1, true, p.x, p.y, p.z);
      else if (!v.dead && s.wild?.start) m.shot('utopia_start', 1, s.wild.start, true, p.x, p.y, p.z, undefined, 0.3);
      else if (!v.dead) m.shot(b ? 'kick' : 'starter', 1, v.kind === 'truck' ? 0.8 : 1, true, p.x, p.y, p.z, undefined, b ? 0.1 : 0.4);
      this.own.attach(v, b ? 0.45 : s.wild?.start ? 2.1 / s.wild.start : 1.05);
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
    for (const n of [...files(sound(v).e), ...extra(sound(v))]) {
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
  many: (() => boolean) | null = null;
  horn(pos: Vehicle['position'], vol: number) {
    if (pos === this.held) return;
    const v = this.at(pos),
      k = sound(v);
    /* in a big city no two cars have the same horn */ if (this.many?.() && !v?.mute) {
      const h = hash(v?.id ?? '');
      if (k.horn !== 'horn_truck' || h < 0.5) return void this.m.shot('k_horn', 1.4 * vol, 0.84 + 0.32 * h, true, pos.x, pos.y + 0.8, pos.z);
    }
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
      for (const o of [this.own, ...this.others]) if (o.v && o.late) o.attach(o.v, o.wait);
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
