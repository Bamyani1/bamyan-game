import type { Game, Spoken, V3, VoiceSet, VoiceWay } from '../core/types';
import type { Mixer } from './mixer';
import { get } from '../core/get';
/** Spoken lines, one file each. The line on the screen starts its voice and ends it; here it gets a place and a sound of its own. */
interface Tone {
  vol: number;
  /** metres within which it is at full level */ ref: number;
  /** a line of the story, which stands on the screen, is never heard from farther off than this */ far: number;
  low?: number;
  high?: number;
  /** a small loudspeaker rattles */ dirt?: number;
  /** share that comes back from walls */ room: number;
}
/* the files are equally loud; `vol` is set so that measured in the game talk stands at 0 dB, low at -1.5, a whisper at -3.5, a shout at +3, the telephone at 0 and the radio at -4 */
const WAYS: Record<VoiceWay, Tone> = {
  talk: { vol: 1, ref: 10, far: 13, room: 0.5 },
  low: { vol: 0.66, ref: 7, far: 8, room: 0.35 },
  whisper: { vol: 0.46, ref: 6, far: 6, room: 0.15 },
  shout: { vol: 1.48, ref: 15, far: 30, room: 1 },
  phone: { vol: 0.5, ref: 9, far: 9, low: 340, high: 3300, dirt: 2, room: 0 },
  radio: { vol: 0.15, ref: 5, far: 9, low: 420, high: 2900, dirt: 4, room: 0.6 },
  /** the same line out of several houses round him */ radios: { vol: 0.3, ref: 9, far: 9, low: 420, high: 2900, dirt: 4, room: 0.6 },
  door: { vol: 1.05, ref: 6, far: 8, high: 850, room: 0.4 },
};
/** Unpacked lines kept for the next time. */
const KEPT = 8,
  /** s between the sets when one line comes out of several */ ECHO = 0.31;
interface Part {
  /** a voice out of the din of a street has lost its edge */ dull?: number;
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: PannerNode;
  air: BiquadFilterNode;
  at: () => V3 | null;
  seen: V3 | null;
  nodes: AudioNode[];
}
type Lines = VoiceSet & { files: Set<string>; bytes: Map<string, ArrayBuffer>; by: Map<string, [string, VoiceWay]> };
class Playing implements Spoken {
  on = true;
  secs = 0;
  level = 0;
  parts: Part[] = [];
  buf: AudioBuffer | null = null;
  /** s of it that are heard already, and when this stretch of it began */ from = 0;
  t0 = 0;
  w0 = 0;
  held = false;
  constructor(
    private v: Voices,
    readonly text: string,
    /** a shout over the heads: it gives way to the story */ readonly aside: boolean,
    readonly set: Lines,
    readonly file: string,
    readonly way: VoiceWay,
    readonly who: string,
    readonly near: (() => V3 | null) | null,
  ) {}
  /* by the clock of the pictures, which also goes on through a halt */ get heard() {
    return this.on && this.parts.length ? Math.max(0, this.from + (performance.now() - this.w0) / 1000 - this.v.late) : null;
  }
  stop(fade = 0.09) {
    if (!this.on) return;
    this.on = false;
    this.level = 0;
    this.v.quiet(this, fade);
  }
  /** how loud it is just now, 0 .. 1, for his mouth */ hear(t: number) {
    if (!this.buf) return;
    const d = this.buf.getChannelData(0),
      r = this.buf.sampleRate,
      a = Math.floor(t * r),
      n = Math.floor(r * 0.03);
    let s = 0;
    for (let i = a; i < Math.min(a + n, d.length); i += 4) s += d[i] * d[i];
    this.level = Math.min(1, Math.sqrt((s * 4) / n) * 6);
  }
}
export class Voices {
  private sets = new Map<string, Lines>();
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private now: Playing[] = [];
  private paused = false;
  /** what was heard, for the tests */ log: { t: number; who: string; text: string; file: string; secs: number; at: number[] | null }[] = [];
  constructor(
    private g: Game,
    private m: Mixer,
  ) {}
  /** s from here to the ear: wireless loudspeakers take their time */ get late() {
    return Math.min(0.5, this.m.ctx.outputLatency || 0);
  }
  private dirt(k: number) {
    const n = this.m.ctx.createWaveShaper();
    n.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k));
    return n;
  }
  /** The lines of a mission. Those whose file is missing stay silent. */
  async add(id: string, set: VoiceSet | null) {
    const had = this.sets.get(id);
    if (!set) {
      for (const p of this.now) if (p.set === had) p.stop();
      return;
    }
    if (had) return void Object.assign(had, set);
    const s: Lines = { ...set, files: new Set(), bytes: new Map(), by: new Map() };
    this.sets.set(id, s);
    for (const [who, text, file, way] of set.lines) s.by.set(`${who}|${text}`, [file, way]);
    const take = async (f: string) => {
        const r = await get(`${set.base}${f}.m4a`).catch(() => null);
        if (!r?.ok) return;
        s.bytes.set(f, await r.arrayBuffer());
        s.files.add(f);
      },
      first = set.first ?? [],
      soon = first.map(take),
      list = (await get(set.base + 'list.json')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => [])) as string[];
    if (set.lazy) return void (s.files = new Set(list));
    /* another mission may want only some lines of this folder */ const used = new Set(set.lines.map((l) => l[2])),
      all = list.filter((f) => used.has(f) && !first.includes(f)),
      lane = async () => {
        for (let f = all.shift(); f; f = all.shift()) await take(f);
      };
    await Promise.all([...soon, lane(), lane(), lane(), lane()]);
  }
  private find(who: string, text: string): [Lines, string, VoiceWay] | null {
    for (const s of this.sets.values()) {
      if (s.when && !s.when()) continue;
      const q = s.by.get(`${who}|${text}`) ?? s.by.get(`*|${text}`);
      if (!q) continue;
      const own = s.as?.(q[0], who),
        file = own && s.files.has(own) ? own : q[0];
      if (s.files.has(file)) return [s, file, q[1]];
    }
    return null;
  }
  private clip(s: Lines, file: string) {
    const key = s.base + file;
    let c = this.clips.get(key);
    if (!c)
      c = this.bytes(s, file)
        .then((b) => this.m.ctx.decodeAudioData(b.slice(0)))
        .catch(() => null);
    this.clips.delete(key);
    this.clips.set(key, c);
    if (this.clips.size > KEPT) this.clips.delete(this.clips.keys().next().value!);
    return c;
  }
  private async bytes(s: Lines, file: string) {
    let b = s.bytes.get(file);
    if (b) return b;
    const r = await get(`${s.base}${file}.m4a`);
    if (!r.ok) throw new Error(`${r.status} ${file}`);
    b = await r.arrayBuffer();
    s.bytes.set(file, b);
    return b;
  }
  /** It will be wanted soon. Returns whether there is a file. */
  ready(who: string, text: string) {
    const q = this.find(who, text);
    if (q) void this.clip(q[0], q[1]);
    return !!q;
  }
  /** How long this line is, s; 0 without a file. */
  async long(who: string, text: string) {
    const q = this.find(who, text);
    return (q && (await this.clip(q[0], q[1]))?.duration) || 0;
  }
  /** Somebody can be heard; `aside`: only shouts over the heads. */
  busy(aside = false) {
    return this.now.some((p) => p.on && (!aside || p.aside));
  }
  /** Starts a line. The story breaks off a shout, a shout never the story. */
  say(who: string, text: string, near: (() => V3 | null) | null = null): Spoken | null {
    const q = this.find(who, text);
    if (!q) return null;
    if (near && this.busy()) return null;
    for (const p of this.now) p.stop();
    const p = new Playing(this, text, !!near, q[0], q[1], q[2], who, near);
    this.now.push(p);
    void this.clip(q[0], q[1]).then((b) => {
      if (!b) return void (p.on = false);
      p.buf = b;
      p.secs = b.duration;
      if (p.on && !this.paused) this.begin(p);
    });
    return p;
  }
  private begin(p: Playing) {
    const m = this.m,
      c = m.ctx,
      W = WAYS[p.way],
      o = p.near ?? p.set.from(p.file, p.who),
      many = Array.isArray(o) ? o : [o ?? (() => this.g.player.position)];
    p.t0 = c.currentTime;
    p.w0 = performance.now();
    p.held = false;
    many.forEach((at, i) => {
      const src = c.createBufferSource(),
        gain = c.createGain(),
        air = c.createBiquadFilter(),
        pan = m.panner(p.set.din ? 3.5 : W.ref),
        nodes: AudioNode[] = [src];
      src.buffer = p.buf;
      const then = (n: AudioNode) => {
        nodes[nodes.length - 1].connect(n);
        nodes.push(n);
      };
      if (W.low) {
        const f = c.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = W.low;
        then(f);
      }
      if (W.dirt) then(this.dirt(W.dirt));
      if (W.high)
        for (let k = 0; k < 2; k++) {
          const f = c.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = W.high;
          then(f);
        }
      air.type = 'lowpass';
      then(air);
      gain.gain.value = (W.vol * (p.set.din ?? 1)) / Math.sqrt(many.length);
      then(gain);
      then(pan);
      pan.connect(p.set.din ? m.crowd : m.speech);
      if (p.set.din) {
        /* in the street of a city the houses answer */ const back = c.createGain();
        back.gain.value = 1.1;
        gain.connect(back).connect(m.yard);
        nodes.push(back);
      }
      if (W.room) {
        const send = c.createGain();
        send.gain.value = W.room;
        pan.connect(send);
        send.connect(m.reverbIn);
        nodes.push(send);
      }
      const part: Part = { src, gain, pan, air, at, seen: null, nodes, dull: p.set.din ? 0.3 : 1 };
      p.parts.push(part);
      this.place(part, W, p.aside, true);
      src.start(c.currentTime + i * ECHO, Math.max(0, p.from - i * ECHO));
    });
    const last = p.parts[p.parts.length - 1].src;
    last.onended = () => {
      if (!p.held && p.on) {
        p.on = false;
        p.level = 0;
        this.free(p);
      }
    };
    m.talk(this.now.some((p) => p.on && !p.set.din));
    const q = p.parts[0].seen;
    if (p.from > 0) return;
    this.log.push({ t: this.g.time, who: p.who, text: p.text, file: p.file, secs: p.secs, at: q && [q.x, q.y, q.z] });
    if (this.log.length > 300) this.log.shift();
  }
  private place(q: Part, W: Tone, aside: boolean, first = false) {
    const p = q.at() ?? q.seen,
      m = this.m;
    if (!p) return;
    q.seen = p.clone();
    const off = m.dist(p.x, p.y, p.z),
      d = aside ? off : Math.min(off, W.far),
      k = off > d ? d / off : 1;
    m.place(q.pan, m.lx + (p.x - m.lx) * k, m.ly + (p.y - m.ly) * k, m.lz + (p.z - m.lz) * k);
    const wall = d > 9 && (m.occluded?.(p.x, p.y, p.z) ?? false),
      f = Math.min(18000, wall ? 4000 : 18000 * Math.exp(-Math.max(0, d - W.ref) / 60)) * (q.dull ?? 1);
    if (first) q.air.frequency.value = f;
    else q.air.frequency.setTargetAtTime(f, m.ctx.currentTime, 0.2);
  }
  private free(p: Playing) {
    for (const q of p.parts) for (const n of q.nodes) n.disconnect();
    p.parts = [];
    this.now = this.now.filter((o) => o !== p);
    this.m.talk(this.now.some((p) => p.on && !p.set.din));
  }
  quiet(p: Playing, fade: number) {
    const t = this.m.ctx.currentTime;
    for (const q of p.parts) {
      q.gain.gain.setTargetAtTime(0, t, fade / 3);
      q.src.stop(t + fade);
    }
    const last = p.parts[p.parts.length - 1];
    if (last) last.src.onended = () => this.free(p);
    else this.free(p);
  }
  /** Once a frame, also while the game stands still: then the voice waits and goes on where it was. */
  update(paused: boolean) {
    const t = this.m.ctx.currentTime;
    if (paused !== this.paused) {
      this.paused = paused;
      for (const p of this.now) {
        if (!p.on) continue;
        if (paused && p.parts.length) {
          p.held = true;
          p.from += t - p.t0;
          for (const q of p.parts) {
            q.src.onended = null;
            q.src.stop();
            for (const n of q.nodes) n.disconnect();
          }
          p.parts = [];
        } else if (!paused && p.buf && !p.parts.length) this.begin(p);
      }
    }
    if (paused) return;
    this.tick++;
    for (const p of this.now) {
      if (!p.on || !p.parts.length) continue;
      p.hear(Math.max(0, p.from + t - p.t0 - this.late));
      if (this.tick % 6 === 0) for (const q of p.parts) this.place(q, WAYS[p.way], p.aside);
    }
  }
  private tick = 0;
}
