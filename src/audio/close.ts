import type { SoundOpts } from '../core/types';
import type { Clip, Mixer } from './mixer';
import { SOUNDS } from './sounds';

/** Voices that belong to him alone: nobody else can take them. */
const VOICES = 22;
interface Voice {
  gain: GainNode;
  tone: BiquadFilterNode;
  side: StereoPannerNode;
  /** its share of the valley */ land: GainNode;
  src: AudioBufferSourceNode | null;
  name: string;
  prio: number;
  end: number;
}
interface How {
  vol?: number;
  rate?: number;
  delay?: number;
  /** -1 left, 1 right */ side?: number;
  /** nothing above this, Hz */ top?: number;
  /** into the valley's echo */ land?: number;
}
const OPEN = 20000;
const GUN = /^own_(ak|kaka)$/;
/** Said twice within this many seconds, it was one: gun, steps and body may each report the same thing. */
const ONCE: Record<string, number> = { own_ak: 0.04, own_kaka: 0.4, own_ak_rattle: 0.16, own_kaka_rattle: 0.16, own_hit: 0.03, own_hit_last: 0.05 };

/** What he does himself. It does not come from a place in the world but from him, so it stays the same wherever the camera is, and the street, the room or the valley answers it. */
export class Close {
  private voices: Voice[] = [];
  private takes = new Map<string, number[]>();
  private said = new Map<string, number>();
  private ring: Voice | null = null;
  /** shots of this burst, and when the last one was */ private run = 0;
  private shotAt = -9;
  constructor(private m: Mixer) {
    const c = m.ctx;
    for (let i = 0; i < VOICES; i++) {
      const gain = c.createGain(),
        tone = c.createBiquadFilter(),
        side = c.createStereoPanner(),
        land = c.createGain();
      tone.type = 'lowpass';
      tone.frequency.value = OPEN;
      tone.Q.value = 0.3;
      land.gain.value = 0;
      gain.connect(tone);
      tone.connect(side);
      side.connect(m.bus.sfx);
      side.connect(land);
      land.connect(m.farIn);
      this.voices.push({ gain, tone, side, land, src: null, name: '', prio: 0, end: 0 });
    }
  }
  has(name: string) {
    return name.startsWith('own_') || name === 'radio_on' || name === 'radio_off';
  }
  get busy() {
    const now = this.m.ctx.currentTime;
    return this.voices.filter((v) => v.src && v.end > now).length;
  }
  play(name: string, o?: SoundOpts) {
    const now = this.m.ctx.currentTime,
      gap = ONCE[name] ?? 0.012;
    if (now - (this.said.get(name) ?? -9) < gap) return;
    this.said.set(name, now);
    if (GUN.test(name)) this.fire(name, o?.vol ?? 1, o?.rate ?? 1);
    else this.sound(name, { vol: o?.vol, rate: o?.rate });
  }
  /** Crack and body, the bolt at his cheek, then the place. In a burst the later rounds lean back a little, and only the last one rings out. */
  private fire(gun: string, vol: number, rate: number) {
    const m = this.m,
      now = m.ctx.currentTime,
      w = m.where,
      out = 1 - w.shut,
      yard = Math.min(1, w.street + w.room);
    this.run = now - this.shotAt < 0.25 ? this.run + 1 : 0;
    this.shotAt = now;
    const late = Math.min(1, this.run / 3),
      v = vol * (1 - 0.12 * w.street) * (0.97 + Math.random() * 0.06);
    m.stun(0.45 * vol, 0.4);
    m.fired();
    this.sound(gun, { vol: v * (1 - 0.1 * late), rate, land: 0.9 * out * (1 - 0.35 * late) + 3 * w.room });
    this.sound(gun + '_work', { vol: vol * (0.8 + 0.2 * Math.random()), rate, side: 0.1 });
    if (out < 0.1) return;
    const old = this.ring;
    if (old?.src && old.name.endsWith('_tail') && old.end > now) {
      old.gain.gain.setTargetAtTime(0, now, 0.07);
      old.src.stop(now + 0.4);
      old.end = Math.min(old.end, now + 0.4);
    }
    this.ring = this.sound(gun + '_tail', { vol: vol * out * (1.45 - 0.9 * yard) * (1 - 0.2 * late), rate, delay: 0.05, land: 0.5 + 0.9 * (1 - yard) });
  }
  /** False if it is not there yet; then it comes as soon as it is, if that is soon enough. */
  sound(name: string, o: How = {}, again = true): Voice | null {
    const m = this.m,
      S = SOUNDS[name],
      c = m.clip(S?.file ?? name),
      now = m.ctx.currentTime;
    if (!c) {
      if (again) void m.load(S?.file ?? name).then(() => m.ctx.currentTime - now < 0.3 && this.sound(name, o, false));
      return null;
    }
    const vol = (o.vol ?? 1) * (S?.vol ?? 1),
      prio = S?.prio ?? 5;
    if (m.ctx.state !== 'running' || vol <= 0.001) return null;
    let v = this.voices.find((q) => !q.src || q.end <= now);
    v ??= this.voices.reduce((a, b) => (b.prio < a.prio || (b.prio === a.prio && b.end < a.end) ? b : a));
    let t = now + (o.delay ?? 0);
    if (v.src && v.end > now) {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setTargetAtTime(0, now, 0.004);
      v.src.stop(now + 0.02);
      t = Math.max(t, now + 0.021);
    }
    const rate = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (S?.jit ?? 0.03)),
      src = m.source(c, false, rate);
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(vol, t);
    v.tone.frequency.setValueAtTime(o.top ?? OPEN, t);
    v.side.pan.setValueAtTime(o.side ?? 0, t);
    v.land.gain.setValueAtTime((o.land ?? 0) * m.loud, t);
    src.connect(v.gain);
    const k = this.take(name, c),
      sec = c.lens[k] ?? c.dur;
    src.start(t, c.at[k] ?? 0, sec);
    v.src = src;
    v.name = name;
    v.prio = prio;
    v.end = t + sec / rate;
    m.note(name, vol);
    return v;
  }
  /** Which variation: another one than the last few. */
  private take(name: string, c: Clip) {
    const n = c.at.length;
    if (n < 2) return 0;
    let l = this.takes.get(name);
    if (!l) this.takes.set(name, (l = []));
    let k = Math.floor(Math.random() * n);
    while (l.includes(k)) k = (k + 1) % n;
    l.push(k);
    if (l.length > Math.floor(n * 0.6)) l.shift();
    return k;
  }
  reset() {
    const now = this.m.ctx.currentTime;
    for (const v of this.voices)
      if (v.src && v.end > now) {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setTargetAtTime(0, now, 0.03);
        v.src.stop(now + 0.15);
        v.end = now + 0.15;
      }
    this.ring = null;
    this.run = 0;
    this.said.clear();
  }
}
