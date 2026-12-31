import type { LoopHandle, SoundOpts, V3, VoiceHandle, Volume } from '../core/types';
import { ALIAS, FIGHT, LIFE, SOUNDS, type Bus, type Sound, type SoundSet } from './sounds';
import { get } from '../core/get';

export interface Meta {
  loop?: [number, number];
  slot?: number;
  takes?: number;
  rpm?: number;
  bar?: number;
  /** seconds at which it may begin */ ins?: number[];
  /** nothing above 9 kHz (46 dB down, measured by dsp.save): unpacked at half the rate it takes half the room */ half?: 1;
  bars?: number;
  /** where the file lies, if not beside the others */ url?: string;
}
/** Decoded file. Loops run from `from` for `len` seconds; packed variations start at `at[i]`. */
/** An entry of a mission's sounds.json: how the file is cut (Meta) and how it is played (see SOUNDS). */
export type OwnSound = Meta & Partial<Omit<Sound, 'file' | 'set'>> & { /** the one mission that has it */ only?: string };
export interface Clip {
  buf: AudioBuffer;
  meta: Meta;
  from: number;
  len: number;
  at: number[];
  /** how long each variation may sound: never into the next one */ lens: number[];
  dur: number;
}

/** Audio parameter that skips changes too small to hear. */
export class Knob {
  private last = NaN;
  constructor(
    private c: BaseAudioContext,
    private p: AudioParam,
    v: number,
  ) {
    p.value = v;
    this.last = v;
  }
  to(v: number, tc = 0.05) {
    if (!Number.isFinite(v) || Math.abs(v - this.last) < 0.0008 * (1 + Math.abs(this.last))) return;
    this.last = v;
    this.p.setTargetAtTime(v, this.c.currentTime, tc);
  }
}

interface Channel {
  gain: GainNode;
  air: BiquadFilterNode | null;
  airK: number;
  pan: PannerNode | null;
  src: AudioBufferSourceNode | null;
  prio: number;
  end: number;
  /** how loud it began at his ear, when, and whether it gives way already */ level: number;
  from: number;
  gone: boolean;
  bus: GainNode;
  /** its share of the valley's tail */ far: GainNode | null;
}
interface Voice {
  h: Channel;
  src: AudioBufferSourceNode;
}
export const CAP = 60;
/** One-shots may still begin while so many sources sound; beds and far things stop at CAP. */
const MOST = CAP + 40;
const SPATIAL = 40,
  FLAT = 7,
  /** the last ones only for calls, shots and the three nearest men */ KEPT = 8,
  /** more places than may sound at once: in these the ones that gave way fade out */ SPARE = 14,
  MUST = 9,
  OPEN = 18000;
/** A lowpass set this high lets everything through. */
const CLEAR = 22050;
/** The level of the voices after they are evened out; those of the street make the rest step back within so many metres. */
const VOICED = 0.95,
  CLOSE_BY = 14,
  /** ms */ PAUSE = 1100;
/** High tones die first with distance: the lowpass for a sound `d` metres away that is at full level within `ref`. */
const airCut = (d: number, ref: number) => Math.max(650, OPEN * Math.exp(-Math.max(0, d - ref) / 110));
/** How much of a sound `d` metres away goes into the tail of the valley: none close by; far off, more than comes straight. */
const tail = (d: number, ref: number) => {
  const k = Math.min(1, Math.max(0, (d - 12) / 90));
  return 1.1 * k * Math.pow(ref / Math.max(ref, d), 0.8);
};
/** Loud enough to come back off the great cliff. */
const LOUD =
  /^(blast|wolf_howl|gun_[a-z0-9]+_tail|crash_(mid|heavy)|wreck|horn_|thunder|hammer|dog|rooster|donkey|cow|horse|whistle|cheer|school_bell|string_snap)/;
/** A single toot held on: two places in its middle where the wave looks the same. */
function seam(b: AudioBuffer): [number, number] {
  const d = b.getChannelData(0),
    r = b.sampleRate,
    n = d.length,
    a = Math.floor(n * 0.3),
    W = 900;
  let best = -1e9,
    z = Math.floor(n * 0.6);
  for (let i = Math.floor(n * 0.5); i < n * 0.72; i++) {
    let s = 0;
    for (let k = 0; k < W; k += 6) {
      const e = d[a + k] - d[i + k];
      s -= e * e;
    }
    if (s > best) {
      best = s;
      z = i;
    }
  }
  return [a / r, z / r];
}
/** Loops of noise and murmur that never come round: every few seconds another part of the recording takes over. Engines, music and machines keep their own beat. */
const DRIFT = new Set([
  'k_traffic',
  'k_jam',
  'k_city',
  'k_night',
  'k_bazaar',
  'k_lane',
  'k_kids',
  'k_loft',
  'k_cage',
  'crowd',
  'crowd_kids',
  'wind',
  'wind_high',
  'gust',
  'wind_holes',
  'leaves',
  'wheat',
  'crickets',
  'bazaar',
  'birds',
  'kids_far',
  'rain_ground',
  'rain_roof',
  'rain_leaves',
  'dust_hiss',
  'river',
  'river_fast',
  'ditch',
  'fall_near',
  'fall_far',
  'lap',
  'flock_bells',
  'coals',
  'tandoor',
  'sizzle',
  'stove',
  'samovar',
  'guests',
]);
const RISE = Float32Array.from({ length: 33 }, (_, i) => Math.sin(((i / 32) * Math.PI) / 2)),
  FALL = RISE.slice().reverse();
/** The last 8 ms of every one-shot run out to nothing, so that none ends with a click. */
function close(c: Clip) {
  const r = c.buf.sampleRate,
    n = Math.round(0.008 * r);
  for (let ch = 0; ch < c.buf.numberOfChannels; ch++) {
    const d = c.buf.getChannelData(ch);
    for (const [i, t] of (c.at.length ? c.at : [0]).entries()) {
      const end = Math.min(d.length, Math.round((t + (c.lens[i] ?? c.dur)) * r));
      for (let k = 1; k <= n && end - k >= 0; k++) d[end - k] *= (k - 1) / n;
    }
  }
}
const tracks = new WeakMap<AudioBuffer, Float32Array>();
/** How loud a recording is, 50 times a second, 1 at its loudest. */
function loudness(b: AudioBuffer) {
  let l = tracks.get(b);
  if (l) return l;
  const d = b.getChannelData(0),
    n = Math.floor(b.sampleRate / 50);
  l = new Float32Array(Math.ceil(d.length / n));
  let top = 1e-6;
  for (let i = 0; i < l.length; i++) {
    let e = 0;
    for (let k = i * n; k < Math.min(d.length, (i + 1) * n); k++) e += d[k] * d[k];
    top = Math.max(top, (l[i] = Math.sqrt(e / n)));
  }
  for (let i = 0; i < l.length; i++) l[i] /= top;
  tracks.set(b, l);
  return l;
}
interface Drift {
  c: Clip;
  g: GainNode;
  src: AudioBufferSourceNode;
  fade: GainNode;
  at: number;
  t0: number;
  next: number;
  rate: number;
}
interface Placed {
  p: PannerNode;
  lp: BiquadFilterNode;
  k: Knob;
  ref: number;
  /** a voice is told each time whether a wall is between */ wall?: (on: boolean) => void;
}

export class Mixer {
  ctx: AudioContext;
  out: GainNode;
  world: GainNode;
  bus: Record<Bus | 'music' | 'action', GainNode>;
  ambTone: BiquadFilterNode;
  reverbIn: GainNode;
  farIn: GainNode;
  /** spoken lines, before and after they are evened out */ speech: GainNode;
  voiced: GainNode;
  /** people of the street among themselves, see chatter.ts */ crowd: GainNode;
  /** where everything goes that is not on him or on his car */ outside: GainNode;
  meter: AnalyserNode;
  private lim: DynamicsCompressorNode;
  private trim: GainNode;
  /** Sources sounding now. */ live = 0;
  private clips = new Map<string, Clip>();
  private raw = new Map<string, ArrayBuffer>();
  private coming = new Map<string, { meta?: Meta; clip: Promise<Clip | null> }>();
  private index: Record<string, Meta> = {};
  private base: string;
  private missing = new Set<string>();
  /** unpacks at half the rate */ private half = new OfflineAudioContext(1, 1, 22050);
  /** voices with a place */ all: Channel[] = [];
  private flat: Channel[] = [];
  private placed: Placed[] = [];
  private drifts: Drift[] = [];
  private turn = 0;
  private loading = new Set<string>();
  private echoing = false;
  private lastTake = new Map<string, number[]>();
  private lastAt = new Map<string, number>();
  private k: {
    duck: Knob;
    master: Knob;
    pause: Knob;
    music: Knob;
    action: Knob;
    sfx: Knob;
    open: Knob;
    speech: Knob;
    crowd: Knob;
    amb: Knob;
    ui: Knob;
    cave: Knob;
    niche: Knob;
    room: Knob;
    street: Knob;
    tone: Knob;
    outside: Knob;
    glass: Knob;
    valley: Knob;
  };
  private vol = { master: 0.8, music: 0.6, action: 0.6, sfx: 0.9, voice: 0.9 };
  private ducked = false;
  private aside = false;
  /** the list of files is here */ ready = false;
  /** the title stands: they may be fetched */ open = false;
  lx = 0;
  ly = 0;
  lz = 0;
  /** Set by the game side: is there a wall or hill between the ear and this point; where does the cliff throw a loud sound back from. */
  /** Nearer than this nothing is behind a wall; less inside a room, where the street is close. */ close = 7;
  occluded: ((x: number, y: number, z: number) => boolean) | null = null;
  echo: ((x: number, y: number, z: number) => { x: number; y: number; z: number; delay: number; gain: number; path: number } | null) | null = null;
  /** The last few one-shots and their level, for tests. */ heard: [string, number][] = [];

  constructor(base: string) {
    this.base = base;
    /* On Windows the smallest buffer, 10 ms, runs dry while the game draws: heard as crackling. 60 ms are still too short to hear a shot come late. */ const calm = /Windows/.test(navigator.userAgent),
      c = (this.ctx = new AudioContext({ latencyHint: calm ? 0.06 : 'interactive', sampleRate: 44100 }));
    const G = (to: AudioNode, v = 1) => {
      const n = c.createGain();
      n.gain.value = v;
      n.connect(to);
      return n;
    };
    // The compressor adds make-up gain of its own, so `trim` takes it back out. The shaper is the last guard against clipping.
    this.meter = c.createAnalyser();
    this.meter.fftSize = 2048;
    this.meter.connect(c.destination);
    const clip = c.createWaveShaper(),
      curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 2048 - 1,
        a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
    }
    clip.curve = curve;
    clip.connect(this.meter);
    const trim = (this.trim = G(clip, 0.89)),
      lim = (this.lim = c.createDynamicsCompressor());
    lim.threshold.value = -2;
    lim.knee.value = 4;
    lim.ratio.value = 18;
    lim.attack.value = 0.002;
    lim.release.value = 0.18;
    lim.connect(trim);
    this.out = G(lim, 0.0001);
    const ears = this.lowpass();
    ears.frequency.value = CLEAR;
    ears.connect(this.out);
    this.world = G(ears);
    this.ears = ears;
    this.ambTone = c.createBiquadFilter();
    this.ambTone.type = 'lowpass';
    this.ambTone.frequency.value = 18000;
    this.ambTone.Q.value = 0.3;
    const hush = G(this.world);
    this.ambTone.connect(hush);
    this.bus = { sfx: G(this.world), amb: G(this.ambTone), music: G(this.world), action: G(this.world), ui: G(this.out), open: G(this.world) };
    /* Voices stand above everything else. The deep part, which small loudspeakers swallow, gives way to the part words are understood by; soft words are lifted, and what sticks out of a shout is pressed down here and doesn't crackle further on. */ const band =
        (type: BiquadFilterType, f: number, dB = 0, q = 0.7) => {
          const n = c.createBiquadFilter();
          n.type = type;
          n.frequency.value = f;
          n.gain.value = dB;
          n.Q.value = q;
          return n;
        },
      press = (at: number, knee: number, ratio: number, attack: number, release: number) => {
        const n = c.createDynamicsCompressor();
        n.threshold.value = at;
        n.knee.value = knee;
        n.ratio.value = ratio;
        n.attack.value = attack;
        n.release.value = release;
        return n;
      },
      way = [band('highpass', 100), band('lowshelf', 230, -5), band('peaking', 2900, 4.5), press(-30, 12, 3, 0.005, 0.16), press(-12, 4, 14, 0.001, 0.08)];
    way.reduce((a, b) => (a.connect(b), b)).connect((this.voiced = G(this.world, VOICED)));
    this.speech = G(way[0]);
    const glass = this.lowpass();
    glass.connect(this.bus.sfx);
    this.outside = G(glass);
    /* words are understood by their middle, and a deep voice booms in a crowd */ const clear = band('peaking', 2700, 4);
    clear.connect(this.outside);
    this.crowd = G(clear);
    this.reverbIn = G(this.world, 0);
    this.reverbIn.disconnect();
    this.reverbIn.gain.value = 1;
    const cave = c.createConvolver(),
      niche = c.createConvolver();
    cave.buffer = this.ir(1.3, 1.0, 1700, 0.004, [0.011, 0.019, 0.031]);
    niche.buffer = this.ir(2.4, 1.9, 3200, 0.03, [0.06, 0.11, 0.17]);
    const room = c.createConvolver();
    room.buffer = this.ir(0.6, 0.38, 2300, 0.004, [0.007, 0.012, 0.018]);
    const rg = G(this.world, 0);
    room.connect(rg);
    // A street answers at once: single throws from the house fronts, then a short rest.
    const lane = c.createConvolver();
    lane.buffer = this.ir(0.5, 0.34, 4200, 0.013, [0.014, 0.023, 0.037, 0.052, 0.071]);
    const sg = G(this.world, 0);
    lane.connect(sg);
    const cg = G(this.world, 0),
      ng = G(this.world, 0);
    cave.connect(cg);
    niche.connect(ng);
    this.bus.sfx.connect(this.reverbIn);
    /* a shout under the open sky: hardly any of it comes back */ this.bus.open.connect(G(this.reverbIn, 0.08));
    // The open valley: slopes on both sides give a far call a soft, late tail. Placed sounds send more of themselves here the farther off they are.
    const vy = c.createConvolver();
    vy.buffer = this.ir(2.6, 2.1, 1500, 0.045, [0.17, 0.31, 0.52]);
    const vg = G(this.world, 0);
    this.farIn = G(vy, 1);
    vy.connect(vg);
    this.rings = { cave, niche, room, street: lane, valley: vy };
    this.farIn.connect(this.reverbIn);
    const K = (n: GainNode, v: number) => new Knob(c, n.gain, v);
    this.k = {
      duck: K(hush, 1),
      master: K(this.out, 0),
      pause: K(this.world, 1),
      music: K(this.bus.music, 0.6),
      action: K(this.bus.action, 0.6),
      sfx: K(this.bus.sfx, 0.9),
      open: K(this.bus.open, 0.9),
      speech: K(this.speech, 0.9),
      crowd: K(this.crowd, 0.9),
      amb: K(this.bus.amb, 0.9),
      ui: K(this.bus.ui, 0.9),
      cave: K(cg, 0),
      niche: K(ng, 0),
      room: K(rg, 0),
      street: K(sg, 0),
      tone: new Knob(c, this.ambTone.frequency, 18000),
      outside: K(this.outside, 1),
      glass: new Knob(c, glass.frequency, OPEN),
      valley: K(vg, 0),
    };
    for (let i = 0; i < SPATIAL + FLAT + SPARE; i++) {
      const g = c.createGain();
      let p: PannerNode | null = null,
        air: BiquadFilterNode | null = null,
        far: GainNode | null = null;
      if (i < SPATIAL + SPARE - 3) {
        p = this.panner(4);
        air = this.lowpass();
        far = G(this.farIn, 0);
        g.connect(air);
        air.connect(p);
        air.connect(far);
        p.connect(this.outside);
      } else g.connect(this.bus.sfx);
      const one: Channel = {
        gain: g,
        air,
        airK: OPEN,
        pan: p,
        src: null,
        prio: 0,
        end: 0,
        level: 0,
        from: 0,
        gone: false,
        bus: p ? this.outside : this.bus.sfx,
        far,
      };
      (p ? this.all : this.flat).push(one);
    }
    this.mix();
  }
  /** Noise tail with a few early reflections. */
  private ir(sec: number, t60: number, hi: number, pre: number, early: number[]) {
    const c = this.ctx,
      r = c.sampleRate,
      n = Math.floor(sec * r),
      b = c.createBuffer(2, n, r),
      a = 1 - Math.exp((-2 * Math.PI * hi) / r);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let y = 0;
      for (let i = Math.floor(pre * r); i < n; i++) {
        y += a * (Math.random() * 2 - 1 - y);
        d[i] = y * Math.pow(10, (-3 * i) / (t60 * r));
      }
      early.forEach((e, k) => {
        d[Math.floor((e + ch * 0.0013) * r)] += 0.5 / (k + 1);
      });
    }
    return b;
  }
  private lowpass() {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = OPEN;
    f.Q.value = 0.3;
    return f;
  }
  panner(ref: number) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = ref;
    p.rolloffFactor = 1.15;
    return p;
  }

  // ---- files ----
  async start() {
    try {
      const r = await get(this.base + 'manifest.json');
      if (r.ok) this.index = (await r.json()) as Record<string, Meta>;
    } catch {
      /* no manifest: stay silent */
    }
    this.ready = true;
    for (const [n, r] of Object.entries(this.rings))
      void this.load('ir_' + n).then((c) => {
        if (c) r.buffer = c.buf;
        this.drop('ir_' + n);
      });
  }
  has(name: string) {
    return name in this.index;
  }
  failed(name: string) {
    return this.missing.has(name);
  }
  meta(name: string) {
    return this.index[name];
  }
  clip(name: string) {
    return this.clips.get(name);
  }
  private async bytes(name: string) {
    let b = this.raw.get(name);
    if (!b) {
      const r = await get(this.index[name]?.url ?? `${this.base}${name}.m4a`);
      if (!r.ok) throw new Error(String(r.status));
      b = await r.arrayBuffer();
    }
    return b;
  }
  /** Fetches without decoding (music is large once decoded). */
  async stash(name: string) {
    if (!this.has(name) || this.raw.has(name)) return;
    try {
      this.raw.set(name, await this.bytes(name));
    } catch {
      this.missing.add(name);
    }
  }
  private sets = new Map<string, { names: string[]; done: Promise<void>; was: Record<string, { meta?: Meta; sound?: Sound }> }>();
  /** Sounds that only one mission has: known and fetched from now on, until `forget`. Refuses the whole list if a name is taken, unless it may take its place for so long. Asking again for the same list changes nothing. */
  add(id: string, list: Record<string, OwnSound>, base = this.base, instead = false): Promise<void> {
    const had = this.sets.get(id);
    if (had) return had.done;
    const names = Object.keys(list),
      set = { names: [] as string[], done: Promise.resolve(), was: {} as Record<string, { meta?: Meta; sound?: Sound }> };
    this.sets.set(id, set);
    set.done = (async () => {
      while (!this.ready) await new Promise((r) => setTimeout(r, 100));
      if (this.sets.get(id) !== set) return;
      const taken = names.filter((n) => this.has(n) || n in SOUNDS || n in ALIAS);
      if (taken.length && !instead) {
        this.sets.delete(id);
        throw new Error(`sounds of ${id}: name already taken: ${taken.join(', ')}`);
      }
      for (const n of names) {
        if (taken.includes(n)) {
          set.was[n] = { meta: this.index[n], sound: SOUNDS[n] };
          this.clips.delete(n);
          this.raw.delete(n);
          this.missing.delete(n);
        }
        const { vol = 1, ref = 4, prio = 4, jit = 0.05, bus = 'sfx', only: _, ...meta } = list[n];
        this.index[n] = { ...meta, url: meta.url ?? `${base}${n}.m4a` };
        SOUNDS[n] = { file: n, vol, ref, prio, jit, bus };
      }
      set.names = names;
      await this.loadAll(names);
      if (this.sets.get(id) !== set) for (const n of names) if (!this.has(n)) this.clips.delete(n);
    })();
    return set.done;
  }
  /** The mission is over: its sounds leave the memory. What still sounds may end. */
  forget(id: string) {
    const s = this.sets.get(id);
    if (!s) return;
    this.sets.delete(id);
    for (const n of s.names) {
      delete this.index[n];
      delete SOUNDS[n];
      this.clips.delete(n);
      this.raw.delete(n);
      this.missing.delete(n);
      const w = s.was[n];
      if (w?.meta) this.index[n] = w.meta;
      if (w?.sound) SOUNDS[n] = w.sound;
    }
  }
  /** The things of part one (sets.ts): their addresses count from the audio folder, and a name may be taken. */
  things(list: Record<string, OwnSound>, mission: string) {
    const of = (only?: string): Record<string, OwnSound> =>
      Object.fromEntries(
        Object.entries(list)
          .filter(([, q]) => q.only === only)
          .map(([n, q]) => [n, { ...q, url: this.base + (q.url ?? `${n}.m4a`) }]),
      );
    if (this.owner !== mission) this.forget(`only ${this.owner}`);
    this.owner = mission;
    return Promise.all([this.add('part one', of(), this.base, true), this.add(`only ${mission}`, of(mission), this.base, true)]);
  }
  private owner = '';
  /** What the missions of part one brought with them. */
  release() {
    this.forget('part one');
    this.forget(`only ${this.owner}`);
  }
  /** Unpacked sounds in memory, MB. */ get weight() {
    let b = 0;
    for (const { buf } of this.clips.values()) b += buf.length * buf.numberOfChannels * 4;
    return b / 1048576;
  }
  /** What a mission of part one has no use for leaves the memory; if it is asked for after all, it is fetched again. */
  shed() {
    for (const n of [...this.clips.keys()]) if (LIFE.test(n)) this.clips.delete(n);
  }
  drop(name: string) {
    this.clips.delete(name);
  }
  /** Two who ask for the same file at once share one download. */
  load(name: string): Promise<Clip | null> {
    const had = this.clips.get(name);
    if (had) return Promise.resolve(had);
    const m = this.index[name],
      on = this.coming.get(name);
    if (on && on.meta === m) return on.clip;
    const clip = this.unpack(name).finally(() => this.coming.get(name)?.clip === clip && this.coming.delete(name));
    this.coming.set(name, { meta: m, clip });
    return clip;
  }
  private async unpack(name: string): Promise<Clip | null> {
    const m = this.index[name];
    if (!m || this.missing.has(name)) return null;
    try {
      const b = await this.bytes(name),
        buf = await (m.half ? this.half : this.ctx).decodeAudioData(b.slice(0)),
        clip: Clip = { buf, meta: m, from: m.loop?.[0] ?? 0, len: m.loop?.[1] ?? buf.duration, at: [], lens: [], dur: m.slot ?? buf.duration };
      if (m.slot && m.takes) {
        const d = buf.getChannelData(0),
          r = buf.sampleRate;
        for (let i = 0; i < m.takes; i++) {
          const a = Math.floor(i * m.slot * r),
            z = Math.min(d.length, a + Math.floor(m.slot * r * 0.5));
          let k = a;
          while (k < z && Math.abs(d[k]) < 0.004) k++;
          clip.at.push(Math.max(0, (k >= z ? a : k) / r - 0.002));
        }
        clip.dur = m.slot - 0.05;
        clip.lens = clip.at.map((t, i) => Math.min(clip.dur, (i + 1) * m.slot! - 0.01 - t));
      }
      if (!m.loop) close(clip);
      this.clips.set(name, clip);
      return clip;
    } catch {
      this.missing.add(name);
      return null;
    }
  }
  async loadAll(names: string[], lanes = 6) {
    let i = 0;
    const run = async () => {
      while (i < names.length) await this.load(names[i++]);
    };
    await Promise.all(Array.from({ length: lanes }, run));
  }

  // ---- levels ----
  volume(kind: Volume, v: number) {
    this.vol[kind] = Math.min(1, Math.max(0, v));
    this.mix();
  }
  duck(on: boolean) {
    this.ducked = on;
    this.mix();
  }
  /** The car radio is on: the score steps aside. */
  radio(on: boolean) {
    this.aside = on;
    this.mix();
  }
  talks = false;
  private told = false;
  private chat = 0;
  /** Somebody is heard: music and the sounds of the place make room, what happens a little. */
  talk(on: boolean) {
    this.told = on;
    this.yield();
  }
  private back = 0;
  /** Between two lines the rest stays back, or it would swell in every pause. */
  private yield() {
    const on = this.told || this.chat > 0,
      set = () => {
        this.talks = on;
        this.mix();
      };
    clearTimeout(this.back);
    if (on === this.talks) return;
    if (on) set();
    else this.back = window.setTimeout(set, PAUSE);
  }
  // a line of text alone takes the music back only a little
  private mix() {
    const v = this.vol,
      q = (x: number) => x * x;
    this.k.master.to(q(v.master) * 2.1, 0.05);
    this.k.music.to(this.aside ? 0 : q(v.music) * 1.7 * (this.talks ? 0.28 : this.ducked ? 0.74 : 1), 0.3);
    this.k.action.to(this.aside ? 0 : q(v.action) * 1.35 * (this.talks ? 0.3 : 1), 0.3);
    for (const k of [this.k.sfx, this.k.open]) k.to(q(v.sfx) * (this.talks ? 0.75 : 1), 0.18);
    this.k.speech.to(q(v.voice) * 1.82, 0.05);
    this.k.crowd.to(q(v.voice) * 3.4 * (this.talks ? 0.7 : 1), 0.18);
    this.k.amb.to(q(v.sfx) * (this.shutIn ? 0.25 : 1) * (this.talks ? 0.36 : 1), 0.2);
    this.k.ui.to(q(v.sfx) * 0.42, 0.05);
  }
  /** Which way a sound takes: what lies beyond the glass goes through it. */
  private way(S: Sound | undefined, placed: boolean, x = 0, y = 0, z = 0) {
    const b = S?.bus ?? 'sfx';
    if (b === 'open' && this.shutIn) return this.outside;
    return b === 'sfx' && placed && !(this.shutIn && this.his?.(x, y, z)) ? this.outside : this.bus[b];
  }
  private shutIn = false;
  /** He sits in a closed car: the world is a quarter as loud and has no high tones. */
  cabin(on: boolean) {
    if (on === this.shutIn) return;
    this.shutIn = on;
    this.k.outside.to(on ? 0.25 : 1, 0.13);
    this.k.glass.to(on ? 1200 : OPEN, 0.13);
    this.mix();
  }
  private busVol(b?: Bus) {
    return b === 'ui' ? 0 : this.vol.sfx * this.vol.sfx;
  }
  pause(on: boolean) {
    this.k.pause.to(on ? 0 : this.ctx.currentTime < this.numb - 1.5 ? 0.316 : 1, on ? 0.12 : 0.2);
  }
  /** 0..1: snow on the ground swallows the tail. */ soft = 0;
  /** 0..1: how much the place rings by itself (cave, niche): then near sounds ring too */ private ring = 0;
  /** cave, niche, room: 0..1 reverb; indoor muffles the outside, as far as no door stands open; street: how much of the way round is house fronts. */
  space(cave: number, niche: number, indoor: number, room = 0, shut = indoor, street = 0) {
    this.where = { room, shut, street };
    this.ringing('cave', cave);
    this.ringing('niche', niche);
    this.ringing('room', room);
    this.ringing('street', street);
    this.k.street.to(street * 1.9 * (1 - 0.5 * this.soft), 0.5);
    this.ring = Math.max(niche, cave);
    this.k.room.to(room * 0.92, 0.35);
    this.k.cave.to(cave * 0.9, 0.35);
    this.k.niche.to(niche * 0.55, 0.5);
    this.k.valley.to((this.shutIn ? 0.12 : 0.5) * (1 - shut) * (1 - 0.7 * niche) * (1 - 0.6 * this.soft), 0.5);
    this.k.tone.to(Math.min(this.shutIn ? 1200 : OPEN, 18000 * Math.pow(0.05, shut)), this.shutIn ? 0.13 : 0.35);
  }
  private yardIn: GainNode | null = null;
  /** What comes back of a voice between the houses of a big city, as loud from afar as from near by. */
  get yard() {
    if (this.yardIn) return this.yardIn;
    const v = this.ctx.createConvolver();
    v.buffer = this.ir(1.1, 0.75, 2600, 0.035, [0.05, 0.085, 0.13, 0.19]);
    v.connect(this.crowd);
    this.yardIn = this.ctx.createGain();
    this.yardIn.connect(v);
    return this.yardIn;
  }
  where = { room: 0, shut: 0, street: 0 };
  /** Made up at first, then as recorded in real places: tools/audio/echo.py. */ private rings!: Record<
    'cave' | 'niche' | 'room' | 'street' | 'valley',
    ConvolverNode
  >;
  private rung: Record<string, number> = {};
  /** An echo costs work all the time, so it is joined on only where it is heard, and let go when it has died away. */
  private ringing(n: keyof Mixer['rings'], v: number) {
    const now = this.ctx.currentTime,
      was = this.rung[n];
    if (v > 0.01) {
      if (was === undefined) this.reverbIn.connect(this.rings[n]);
      this.rung[n] = now;
    } else if (was !== undefined && now - was > 4) {
      this.reverbIn.disconnect(this.rings[n]);
      delete this.rung[n];
    }
  }
  resume() {
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  listener(x: number, y: number, z: number, fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) {
    this.lx = x;
    this.ly = y;
    this.lz = z;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = y;
      l.positionZ.value = z;
      l.forwardX.value = fx;
      l.forwardY.value = fy;
      l.forwardZ.value = fz;
      l.upX.value = ux;
      l.upY.value = uy;
      l.upZ.value = uz;
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }
  place(p: PannerNode, x: number, y: number, z: number) {
    if (!Number.isFinite(x + y + z)) return;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else p.setPosition(x, y, z);
  }
  dist(x: number, y: number, z: number) {
    return Math.hypot(x - this.lx, y - this.ly, z - this.lz);
  }
  /** Source node that keeps the live count right. */
  source(c: Clip, loop: boolean, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = c.buf;
    s.playbackRate.value = rate;
    if (loop) {
      s.loop = true;
      s.loopStart = c.from;
      s.loopEnd = c.from + c.len;
    }
    this.live++;
    s.onended = () => {
      s.onended = null;
      this.live--;
      s.disconnect();
    };
    return s;
  }

  private din = { t: 0, guns: 0, lands: 0 };
  private fades(now: number) {
    const d = this.din,
      fade = Math.exp((d.t - now) / 0.7);
    d.t = now;
    d.guns *= fade;
    d.lands *= fade;
    return d;
  }
  /** His own gun counts too: he must hear the warnings while he fires. */
  fired() {
    this.fades(this.ctx.currentTime).guns++;
  }
  private warned = 0;
  /** the ring of a grenade and the clicks of a magazine need more room than a voice */ private pin = 0;
  private low = 0.45;
  /** In a dense fight the bullets that land step back, up to 8 dB, and a call comes forward, up to 4.5 dB: guns and voices are never drowned. A warning takes 3.5 dB and no more, or near and far would be equally loud at the top of the mix; instead the guns of others, their echo and the hits make room for it. */
  private front(name: string, now: number) {
    const d = this.fades(now),
      lands = /^bullet_(?!by)/.test(name),
      warn = name.startsWith('warn_'),
      room = warn || now > this.warned ? 1 : lands || /_(tail|far)$/.test(name) ? 0.55 : /^(gun_|foe_ak)/.test(name) ? (now < this.pin ? this.low : 0.7) : 1,
      k = lands ? 0.8 / (1 + 0.12 * d.lands) : warn ? 1 + Math.min(0.5, 0.06 * (d.guns + d.lands)) : name.startsWith('call') ? 1 + Math.min(0.7, 0.05 * (d.guns + d.lands)) : 1;
    if (this.echoing) return k * room;
    if (warn) this.warned = now + 1;
    if (/^warn_(grenade|load|mag)$/.test(name)) {
      this.low = name === 'warn_grenade' ? 0.45 : 0.55;
      this.warned = this.pin = now + 1.4;
    }
    if (lands) d.lands++;
    else if (/^(gun_|foe_ak)/.test(name) && !/_(tail|far)$/.test(name)) d.guns++;
    return k * room;
  }
  /** A place for one more sound. When `most` sound already, the one that is missed least gives way: it fades in a tenth of a second, in its own place. */
  private room(list: Channel[], most: number, prio: number, now: number): Channel | null {
    let free: Channel | null = null,
      fading: Channel | null = null,
      least: Channel | null = null,
      low = Infinity,
      n = 0;
    for (const q of list) {
      if (!q.src || q.end <= now) free ??= q;
      else if (q.gone) fading = !fading || q.end < fading.end ? q : fading;
      else {
        n++;
        if (q.prio > prio) continue;
        /* recordings die away by about 50 dB; one step of rank weighs as much as 5 dB */ const k =
          20 * Math.log10(q.level + 1e-4) - (50 * Math.max(0, now - q.from)) / Math.max(0.05, q.end - q.from) + 5 * q.prio;
        if (k < low) {
          low = k;
          least = q;
        }
      }
    }
    if (n < most && this.live < MOST) return free ?? fading;
    if (!least) return null;
    const g = least.gain.gain;
    if (least.from > now) g.cancelScheduledValues(now);
    g.setTargetAtTime(0, now, 0.03);
    least.src!.stop(now + 0.16);
    least.end = Math.min(least.end, now + 0.16);
    least.gone = true;
    return free ?? fading ?? least;
  }

  play(name0: string, o?: SoundOpts) {
    const p = o?.pos;
    if (p && this.has(name0 + '_tail')) return this.gun(name0, p, o?.vol ?? 1, o?.rate ?? 1);
    if (p && (name0 === 'blast' || name0 === 'blast_small')) return this.blast(name0, p, o?.vol ?? 1, o?.rate ?? 1);
    this.shot(name0, o?.vol ?? 1, o?.rate ?? 1, !!p, p?.x ?? 0, p?.y ?? 0, p?.z ?? 0, o?.ref);
  }
  /** One-shot. Returns false if it was skipped (not loaded, too far, no free voice). */
  shot(name0: string, vol: number, rate: number, spatial: boolean, x = 0, y = 0, z = 0, ref?: number, delay = 0, cut = 0): boolean {
    const name = name0 in SOUNDS ? name0 : (ALIAS[name0] ?? name0),
      S = SOUNDS[name],
      c = this.clips.get(S?.file ?? name);
    if (!c) {
      if (!this.again) this.later(S?.file ?? name, [name0, vol, rate, spatial, x, y, z, ref, delay, cut]);
      else this.want(S?.file ?? name);
      return false;
    }
    if (S?.bus === 'amb') this.lend(S.file);
    if (this.ctx.state !== 'running' || vol <= 0.002) return false;
    const now = this.ctx.currentTime,
      key = spatial ? `${name} ${Math.round(x)} ${Math.round(z)}` : name,
      prev = this.lastAt.get(key) ?? -1;
    /* the last man may still reach the ground */ if (now < this.stillT && !(name === 'body_fall' && now < this.fallT)) return false;
    if (!this.echoing && Math.abs(now + delay - prev) < (S?.bus === 'ui' ? 0.06 : 0.012)) return false;
    const r = ref ?? (S?.ref || 4),
      prio = spatial ? (this.rank?.(name, x, z, S?.prio ?? 4) ?? 4) : (S?.prio ?? 4);
    const d0 = spatial ? this.dist(x, y, z) : 0;
    if (d0 > r * 45) return false;
    const h = this.room(spatial ? this.all : this.flat, !spatial ? FLAT : prio >= MUST ? SPATIAL : SPATIAL - KEPT, prio, now);
    if (!h) return false;
    let t = now + delay;
    if (h.src && h.end > now) {
      h.gain.gain.cancelScheduledValues(now);
      h.gain.gain.setTargetAtTime(0, now, 0.003);
      h.src.stop(now + 0.02);
      t = Math.max(t, now + 0.021);
    }
    let k = 0;
    if (c.at.length > 1) {
      let l = this.lastTake.get(name);
      if (!l) this.lastTake.set(name, (l = []));
      if (this.echoing) k = l[l.length - 1] ?? 0;
      else {
        const n = c.at.length;
        k = Math.floor(Math.random() * n);
        while (l.includes(k)) k = (k + 1) % n;
        l.push(k);
        if (l.length > Math.floor(n * 0.6)) l.shift();
      }
    }
    const pr = rate * (1 + (Math.random() * 2 - 1) * (S?.jit ?? 0.03)),
      s = this.source(c, false, pr),
      sec = c.lens[k] ?? c.dur,
      d = sec / pr,
      bus = this.way(S, spatial, x, y, z);
    if (h.pan) {
      h.pan.refDistance = r;
      this.place(h.pan, x, y, z);
    }
    if (h.bus !== bus) {
      const n = h.pan ?? h.gain;
      n.disconnect();
      n.connect(bus);
      h.bus = bus;
    }
    const wall = !this.echoing && d0 > this.close && d0 < 90 && (this.occluded?.(x, y, z) ?? false);
    if (h.air) {
      h.airK = wall ? Math.min(cut || OPEN, prio >= MUST ? 1100 : 700) : cut || airCut(d0, r);
      h.air.frequency.cancelScheduledValues(now);
      h.air.frequency.setValueAtTime(h.airK, t);
    }
    const level = vol * (S?.vol ?? 1) * (wall ? 0.6 : 1) * this.front(name, now);
    if (h.far)
      h.far.gain.setValueAtTime(
        this.echoing ? 0 : Math.max(S?.bus === 'open' ? 0.3 * tail(d0 - 20, r) : tail(d0, r), S?.bus === 'amb' ? 0.6 * this.ring * Math.min(1, r / Math.max(r, d0)) : 0) * this.busVol(S?.bus),
        t,
      );
    h.gain.gain.setValueAtTime(level, t);
    s.connect(h.gain);
    s.start(t, c.at[k] ?? 0, sec);
    h.src = s;
    if (!this.echoing) this.newly = [];
    this.newly.push({ h, src: s });
    h.prio = prio;
    h.end = t + d;
    h.from = t;
    h.gone = false;
    h.level = level * Math.min(1, r / Math.max(r, d0));
    this.heard.push([name, +h.level.toFixed(3)]);
    if (this.heard.length > 60) this.heard.shift();
    if (this.echoing) return true;
    this.lastAt.set(key, now + delay);
    if (this.lastAt.size > 600) this.lastAt.clear();
    if (spatial && LOUD.test(name)) {
      const e = this.echo?.(x, y, z);
      if (e) {
        this.echoing = true;
        this.shot(name, vol * e.gain, rate, true, e.x, e.y, e.z, this.dist(e.x, e.y, e.z) + 1, delay + e.delay, airCut(e.path, r));
        this.echoing = false;
      }
    }
    return true;
  }
  private near: Promise<void> | null = null;
  /** Fetches what a scene will need, so that its first sound is heard. `story`: in part one, whose fights know only the guns of the story. */
  async prepare(what: SoundSet, story = false) {
    while (!this.ready) await new Promise((r) => setTimeout(r, 200));
    if (what === 'guns') await (this.near ??= this.loadAll(FIGHT.filter((f) => this.has(f))));
    if (story && what === 'guns') return;
    await this.loadAll(
      Object.values(SOUNDS)
        .filter((s) => s.set === what)
        .map((s) => s.file)
        .filter((f) => this.has(f)),
    );
  }
  private tails = new Map<string, Voice[]>();
  /** A long sound of which only the newest rings out: the one before it from the same place fades in `fade` seconds. */
  private newest(
    name: string,
    key: string,
    vol: number,
    rate: number,
    o: { x: number; y: number; z: number },
    late: number,
    fade: number,
    ref?: number,
    cut = 0,
  ) {
    const k = name + key,
      old = this.tails.get(k),
      t = this.ctx.currentTime + late;
    for (const { h, src } of old ?? [])
      if (h.src === src && !h.gone && h.end > t) {
        h.gain.gain.setTargetAtTime(0, t, fade);
        src.stop(t + fade * 5);
        h.end = Math.min(h.end, t + fade * 5);
        h.gone = late < 0.3;
      }
    this.tails.delete(k);
    if (this.shot(name, vol, rate, true, o.x, o.y, o.z, ref, late, cut)) this.tails.set(k, this.newly);
    if (this.tails.size > 32) this.tails.delete(this.tails.keys().next().value!);
  }
  /** Is this point at his own hands? Set by the game side. */ his: ((x: number, y: number, z: number) => boolean) | null = null;
  /** A gun that has no own sound for his hands (own_ak and the like, close.ts): the blow and the answer of the land. */
  private gun(name: string, o: { x: number; y: number; z: number }, vol: number, rate: number) {
    if (!this.his?.(o.x, o.y, o.z)) return this.theirs(name, o, vol, rate);
    this.stun(0.5 * vol, 0.5);
    this.shot(name, vol, rate, true, o.x, o.y, o.z);
    this.newest(name + '_tail', 'his', vol * 0.55, rate, o, 0.03, 0.05);
  }
  /** A shot of somebody else. Well under his own, the recording from down the range comes in from 8 m on, and two men who fire at once are both heard. */
  private theirs(name: string, o: { x: number; y: number; z: number }, vol: number, rate: number) {
    const d = this.dist(o.x, o.y, o.z),
      late = Math.min(3, Math.max(0, d - 8) / 343),
      far = Math.min(1, Math.max(0, (d - 8) / 32)),
      key = Math.round(o.x / 6) + ',' + Math.round(o.z / 6),
      v = vol * 0.385 * Math.pow(10 / Math.max(5, d), 0.5),
      top = this.air(d, 12);
    if (d < 25) this.stun(0.35 * (1 - d / 25) * vol, 0.3);
    if (far < 1) this.shot(name === 'gun_auto' ? 'foe_ak' : name, v * Math.sqrt(1 - far), rate, true, o.x, o.y, o.z, d + 1, late, top);
    if (far > 0) this.newest(name + '_far', key, v * 2.1 * Math.sqrt(far), rate, o, late, 0.1, d + 1, top);
    /* one roll for a burst, not one a round */ const now = this.ctx.currentTime;
    if (now - (this.rolled.get(key) ?? -9) < 0.18) return;
    if (this.rolled.size > 60) this.rolled.clear();
    this.rolled.set(key, now);
    this.newest(name + '_tail', key, v * 0.9, rate, o, late + 0.03, 0.05);
  }
  private rolled = new Map<string, number>();
  air = airCut;
  /** his place among the voices, see fresh.ts */ rank: ((name: string, x: number, z: number, prio: number) => number) | null = null;
  get loud() {
    return this.busVol();
  }
  /** The name a recording goes by, for those that have none of their own. */
  known(name: string) {
    return name in SOUNDS ? name : (ALIAS[name] ?? name);
  }
  note(name: string, vol: number) {
    this.heard.push([name, +vol.toFixed(3)]);
    if (this.heard.length > 60) this.heard.shift();
  }
  private again = false;
  /** Files that nobody fetched before their first sound was asked for: it came late or not at all. For tests, see EARLY in sounds.ts. */ cold =
    new Set<string>();
  /** Not there yet: it is fetched and still played, if it comes within a third of a second. An animal of the valley may take three. */
  private later(file: string, a: Parameters<Mixer['shot']>) {
    const t = this.ctx.currentTime,
      calm = SOUNDS[this.known(a[0])]?.bus === 'amb' && a[3] && this.dist(a[4]!, a[5]!, a[6]!) > 7;
    if (!this.has(file) || this.missing.has(file)) return this.want(file);
    if (!calm && !this.coming.has(file)) this.cold.add(file);
    void this.load(file).then(() => {
      if (this.ctx.currentTime - t > (calm ? 3 : 0.35)) return;
      this.again = true;
      this.shot(...a);
      this.again = false;
    });
  }
  private stillT = 0;
  private fallT = 0;
  /** Nothing but the beds and what he does himself, for so many seconds; what still rings may fade. */
  still(sec: number) {
    const now = this.ctx.currentTime;
    this.stillT = sec > 0 ? now + sec : 0;
    this.fallT = now + 1.6;
    if (sec > 0)
      for (const h of [...this.all, ...this.flat])
        if (h.src && h.end > now + 0.3) {
          h.gain.gain.setTargetAtTime(0, now + 0.15, 0.2);
          h.src.stop(now + 1.4);
          h.end = Math.min(h.end, now + 1.4);
        }
  }
  /** what the last call began: the sound and its echo from a wall */ private newly: Voice[] = [];
  /** An explosion: the blow and the falling stones close by, a long roll from afar, after the time that sound needs. */
  private blast(name: string, o: { x: number; y: number; z: number }, vol: number, rate: number) {
    const d = this.dist(o.x, o.y, o.z),
      late = Math.min(4, Math.max(0, d - 8) / 343),
      far = Math.min(1, Math.max(0, (d - 50) / 130)),
      k = name === 'blast' ? 1 : 0.6;
    setTimeout(() => this.stun(0.85 * Math.max(0, 1 - d / (80 * k)) * vol, 1.4 * k), late * 1000);
    if (far < 1) this.shot(name, vol * Math.sqrt(1 - far), rate, true, o.x, o.y, o.z, undefined, late);
    this.shot('blast_far', vol * k * Math.sqrt(0.15 + 0.85 * far), rate, true, o.x, o.y, o.z, undefined, late);
  }
  private ears!: BiquadFilterNode;
  private numb = 0;
  /** After a blow: everything dull and 10 dB lower for so many seconds, open again over the last 1.5. */
  deaf(sec: number) {
    const now = this.ctx.currentTime,
      f = this.ears.frequency,
      end = now + Math.max(1.6, sec);
    if (end < this.numb) return;
    this.numb = end;
    f.cancelScheduledValues(now);
    f.setValueAtTime(Math.max(500, f.value), now);
    f.exponentialRampToValueAtTime(500, now + 0.06);
    f.setValueAtTime(500, end - 1.5);
    f.exponentialRampToValueAtTime(CLEAR, end);
    this.k.pause.to(0.316, 0.02);
    setTimeout(() => this.numb === end && this.k.pause.to(1, 0.4), (end - now - 1.5) * 1000);
    this.whine(1);
  }
  private rungAt = -99;
  /** The ringing in his ears goes round everything else, and never sounds twice at once. */
  whine(vol: number) {
    const S = SOUNDS.ears_ring,
      now = this.ctx.currentTime;
    if (!S || now - this.rungAt < 5) return;
    this.rungAt = now;
    void this.load(S.file).then((c) => {
      if (!c || this.ctx.currentTime - now > 0.5) return;
      const g = this.ctx.createGain(),
        s = this.source(c, false);
      g.gain.value = vol * S.vol * this.busVol();
      s.connect(g);
      g.connect(this.out);
      s.start();
      this.note('ears_ring', vol * S.vol);
    });
  }
  private stunned = 0;
  /** A very loud sound close by: for a moment everything softer steps back, as in the ear. */
  stun(k: number, sec: number) {
    const now = this.ctx.currentTime,
      g = this.k.duck;
    if (k < 0.05) return;
    this.stunned = now + sec;
    g.to(1 - k, 0.012);
    setTimeout(() => {
      if (this.ctx.currentTime >= this.stunned - 0.03) g.to(1, 0.35);
    }, sec * 1000);
  }
  /** Fetches a sound the first time something asks for it: that first call stays silent. */
  want(file: string) {
    if (this.ready && !this.has(file) && !this.missing.has(file) && /[?&]qa/.test(location.search)) console.warn('no such sound: ' + file);
    if (this.clips.has(file) || !this.has(file) || this.missing.has(file) || this.loading.has(file)) return;
    this.loading.add(file);
    void this.load(file).finally(() => this.loading.delete(file));
  }
  /** A few times a second: one placed loop gets the dulling its distance and the walls ask for; whoever speaks gets it each time. */
  dull() {
    const n = this.placed.length;
    for (let i = 0; i < Math.min(3, n); i++) this.dim(this.placed[(this.turn = (this.turn + 1) % n)]);
    for (const q of this.placed) if (q.wall) this.dim(q);
  }
  private dim(q: Placed) {
    const pos = q.p,
      x = pos.positionX?.value ?? 0,
      y = pos.positionY?.value ?? 0,
      z = pos.positionZ?.value ?? 0,
      d = this.dist(x, y, z),
      wall = d > this.close && d < 90 && (this.occluded?.(x, y, z) ?? false);
    q.k.to(wall ? 700 : airCut(d, q.ref), 0.2);
    q.wall?.(wall);
  }

  /** A part of a long loop, faded in at equal power. */
  private part(d: Drift, first: boolean) {
    const c = this.ctx,
      now = c.currentTime,
      x = first ? 0.05 : Math.min(2.5, d.c.len * 0.2),
      src = this.source(d.c, true, d.rate),
      fade = c.createGain(),
      end = src.onended;
    src.onended = (e) => {
      end?.call(src, e);
      fade.disconnect();
    };
    // far from the part that is sounding, so that nobody hears the same gust twice in a row
    const L = d.c.len,
      was = first ? Math.random() * L : d.at + (now - d.t0) * d.rate,
      at = (((was + L * (0.25 + Math.random() * 0.5)) % L) + L) % L;
    src.connect(fade);
    fade.connect(d.g);
    src.start(now, d.c.from + at);
    if (first) fade.gain.value = 1;
    else {
      fade.gain.setValueCurveAtTime(RISE, now, x);
      const o = d.fade.gain;
      o.cancelScheduledValues(now);
      o.setValueCurveAtTime(FALL, now, x);
      d.src.stop(now + x + 0.02);
    }
    d.src = src;
    d.fade = fade;
    d.at = at;
    d.t0 = now;
    d.next = now + Math.max(x * 1.5, L * (0.35 + Math.random() * 0.4));
  }
  /** Call a few times a second. */
  drift() {
    const now = this.ctx.currentTime;
    this.rest();
    for (const d of this.drifts) if (now > d.next && this.live < CAP - 2) this.part(d, false);
  }

  /** Sounds of the place and motors: how many play now, and when each was last asked for. */ private lent = new Map<string, { n: number; at: number }>();
  /** `by`: 1 when a loop of it begins, -1 when it ends, 0 for a single sound. */
  lend(file: string, by = 0, after = 0) {
    let q = this.lent.get(file);
    if (!q) this.lent.set(file, (q = { n: 0, at: 0 }));
    q.n += by;
    q.at = this.ctx.currentTime + after;
  }
  /** What nobody has heard for a minute and a half leaves the memory; it is fetched again when it is wanted. */
  private rest() {
    const now = this.ctx.currentTime;
    for (const [n, q] of this.lent)
      if (!q.n && now - q.at > 90) {
        this.lent.delete(n);
        this.clips.delete(n);
      }
  }
  /** Endless loop with its own nodes. Starts as soon as the file is there. */
  loop(name0: string, o?: SoundOpts): LoopHandle {
    const name = name0 in SOUNDS ? name0 : (ALIAS[name0] ?? name0),
      S = SOUNDS[name],
      base = S?.vol ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    let p: PannerNode | null = null,
      q0: Placed | null = null;
    const p0 = o?.pos,
      bus = this.way(S, !!p0, p0?.x, p0?.y, p0?.z);
    if (o?.pos) {
      const ref = o.ref ?? (S?.ref || 4),
        lp = this.lowpass();
      p = this.panner(ref);
      g.connect(lp);
      lp.connect(p);
      p.connect(bus);
      this.place(p, o.pos.x, o.pos.y, o.pos.z);
      lp.frequency.value = airCut(this.dist(o.pos.x, o.pos.y, o.pos.z), ref);
      this.placed.push((q0 = { p, lp, ref, k: new Knob(this.ctx, lp.frequency, lp.frequency.value) }));
    } else g.connect(bus);
    let vol = o?.vol ?? 1,
      rate = o?.rate ?? 1,
      dead = false,
      src: AudioBufferSourceNode | null = null;
    const gk = new Knob(this.ctx, g.gain, 0);
    let rk: Knob | null = null,
      df: Drift | null = null;
    let held = false;
    void this.load(S?.file ?? name).then((c) => {
      if (!c || dead) return;
      if ((held = S?.bus === 'amb' || c.buf.duration > 8)) this.lend(S?.file ?? name, 1);
      if (DRIFT.has(S?.file ?? name) && c.meta.loop && !o?.held) {
        df = { c, g, rate } as Drift;
        this.part(df, true);
        this.drifts.push(df);
        gk.to(vol * base, 0.05);
        return;
      }
      src = this.source(c, true, rate);
      if (!c.meta.loop) src.loopEnd = c.buf.duration;
      rk = new Knob(this.ctx, src.playbackRate, rate);
      src.connect(g);
      if (o?.held) {
        [src.loopStart, src.loopEnd] = seam(c.buf);
        src.start(0);
      } else src.start(0, c.from + /* what is no loop begins at its beginning */ (c.meta.loop ? Math.random() * c.len * 0.9 : 0));
      gk.to(vol * base, o?.held ? 0.01 : 0.05);
    });
    return {
      set: (q) => {
        if (dead) return;
        if (q.vol !== undefined) {
          vol = q.vol;
          if (src || df) gk.to(vol * base, 0.06);
        }
        if (q.rate !== undefined) {
          rate = q.rate;
          rk?.to(rate, 0.06);
          if (df && Math.abs(df.rate - rate) > 0.004) {
            df.rate = rate;
            df.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.3);
          }
        }
        if (q.pos && p) this.place(p, q.pos.x, q.pos.y, q.pos.z);
      },
      stop: (f = 0.2) => {
        if (dead) return;
        dead = true;
        if (held) this.lend(S?.file ?? name, -1, f);
        gk.to(0, Math.max(0.01, f / 4));
        src?.stop(this.ctx.currentTime + f + 0.1);
        if (df) {
          df.src.stop(this.ctx.currentTime + f + 0.1);
          this.drifts.splice(this.drifts.indexOf(df), 1);
        }
        if (q0) {
          const i = this.placed.indexOf(q0);
          if (i >= 0) this.placed.splice(i, 1);
        }
        setTimeout(
          () => {
            g.disconnect();
            q0?.lp.disconnect();
            p?.disconnect();
          },
          (f + 0.3) * 1000,
        );
      },
    };
  }
  /** Asks for these sounds; true when all of them are here. They stay a minute and a half after the last question. */
  hold(names: string[]) {
    let all = true;
    for (const n of names) {
      const f = SOUNDS[n]?.file ?? n;
      this.want(f);
      this.lend(f);
      all &&= this.clips.has(f);
    }
    return all;
  }
  /** A recorded voice from its place, from second `at` on. It is not changed in any way; only distance and walls dull it. */
  voice(name: string, o: { pos: V3; vol?: number; at?: number }): VoiceHandle | null {
    const S = SOUNDS[name],
      file = S?.file ?? name,
      c = this.clips.get(file),
      ctx = this.ctx,
      from = o.at ?? 0;
    if (!c || ctx.state !== 'running' || from >= c.buf.duration) return null;
    const /* full level as near as the voices of the story, spoken.ts */ ref = S?.ref || 8,
      base = (S?.vol ?? 1) * 0.6,
      { x, y, z } = o.pos,
      g = ctx.createGain(),
      lp = this.lowpass(),
      p = this.panner(ref),
      src = this.source(c, false),
      echo = ctx.createGain(),
      t0 = ctx.currentTime,
      loud = loudness(c.buf),
      by = !this.shutIn && this.dist(x, y, z) < CLOSE_BY ? 1 : 0;
    let vol = o.vol ?? 1,
      shut = false,
      over = false;
    g.gain.value = 0;
    lp.frequency.value = airCut(this.dist(x, y, z), ref);
    /* these recordings are duller than those of the story */ const open = ctx.createBiquadFilter();
    open.type = 'highshelf';
    open.frequency.value = 2000;
    open.gain.value = 5;
    src.connect(open);
    open.connect(g);
    g.connect(lp);
    lp.connect(p);
    if (this.shutIn) p.connect(this.outside);
    else {
      echo.gain.value = 0.5;
      p.connect(this.speech);
      p.connect(echo);
      echo.connect(this.reverbIn);
    }
    this.place(p, x, y, z);
    const gk = new Knob(ctx, g.gain, 0),
      k = new Knob(ctx, lp.frequency, lp.frequency.value),
      go = (tc = 0.06) => gk.to(vol * base * (shut ? 0.6 : 1), tc),
      q: Placed = {
        p,
        lp,
        ref,
        k,
        wall: (on) => {
          shut = on;
          go(0.15);
        },
      };
    this.placed.push(q);
    this.dim(q);
    go(0.004);
    this.lend(file, 1);
    const end = src.onended;
    src.onended = (e) => {
      end?.call(src, e);
      over = true;
      this.chat -= by;
      this.yield();
      this.lend(file, -1);
      const i = this.placed.indexOf(q);
      if (i >= 0) this.placed.splice(i, 1);
      for (const n of [open, g, lp, p, echo]) n.disconnect();
    };
    src.start(t0, from);
    this.chat += by;
    this.yield();
    this.heard.push([name, +(vol * base).toFixed(3)]);
    return {
      secs: c.buf.duration,
      level: () => (over ? 0 : (loud[Math.floor((from + ctx.currentTime - t0) * 50)] ?? 0)),
      set: (n) => {
        if (n.vol !== undefined) vol = n.vol;
        if (n.pos) this.place(p, n.pos.x, n.pos.y, n.pos.z);
        go();
      },
      stop: (f = 0.1) => {
        if (over) return;
        vol = 0;
        gk.to(0, Math.max(0.01, f / 4));
        src.stop(ctx.currentTime + f + 0.05);
      },
    };
  }
}
