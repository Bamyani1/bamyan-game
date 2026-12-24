import type { Mixer } from './mixer';
import type { MusicState } from './sounds';
interface Deck { state: MusicState; src: AudioBufferSourceNode; gain: GainNode; t0: number; bar: number; end: number }
const INSTEAD: Record<MusicState, MusicState[]> = { title: ['explore'], explore: ['title'], tense: ['title', 'explore'], chase: ['tense', 'explore'], finale: ['title', 'explore'] };
/** Seconds of quiet between plays of the explore piece, so that it does not wear out. */
const REST = 55;
/** How loud each piece plays: the one for walking about stays behind the town, the wind and the night. */
const LEVEL: Record<MusicState, number> = { title: 1, explore: 0.45, tense: 1, chase: 1, finale: 1 };
/** One piece at a time; changes land on a bar line of the piece that is playing. */
export class Music {
  want: MusicState | null = null; private deck: Deck | null = null; private busy = false; private rest = 0; private used: MusicState[] = [];
  constructor(private m: Mixer) {}
  get playing() { return this.deck?.state ?? null; }
  set(s: MusicState | null) { if (s === this.want) return; this.want = s; this.rest = 0; void this.turn(); }
  /** Next bar line at least 60 ms away, but never more than 1.6 s off (slow pieces also change on the half bar). */
  private line(d: Deck) { const now = this.m.ctx.currentTime, b = d.bar > 1.6 ? d.bar / 2 : d.bar; return Math.max(now + 0.02, d.t0 + Math.ceil((now + 0.06 - d.t0) / b) * b); }
  /** The piece itself, or the nearest one that exists. */
  private async find(s: MusicState) { for (const x of [s, ...INSTEAD[s]]) { const c = await this.m.load('music_' + x); if (c) return c; } return null; }
  private async turn() {
    if (this.busy) return; this.busy = true;
    try {
      while (this.want !== (this.deck?.state ?? null)) {
        const s = this.want, m = this.m, clip = s ? await this.find(s) : null; if (s !== this.want) continue; const old = this.deck, now = m.ctx.currentTime, at = old ? this.line(old) : now + 0.03;
        if (old) { const len = s === 'chase' ? 0.5 : s ? Math.min(2, old.bar) : old.state === 'explore' ? 5 : 2.6; const p = old.gain.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else p.cancelScheduledValues(now); old.gain.gain.setTargetAtTime(0, at, len / 4); old.src.stop(at + len * 1.6); this.deck = null; }
        if (!s) break; if (!clip) { if (m.ready) this.want = null; break; } // the list of sounds may still be on its way: update() asks again
        const L = LEVEL[s], loop = !!clip.meta.loop, src = m.source(clip, loop), gain = m.ctx.createGain(), fast = s === 'chase' || s === 'finale' || !old; gain.gain.value = 0; src.connect(gain); gain.connect(m.bus.music); gain.gain.setValueAtTime(0, at); const rise = s === 'explore' ? 6 : fast ? 0.03 : 0.6; gain.gain.linearRampToValueAtTime(L, at + rise); src.start(at, clip.from);
        const life = s === 'explore' ? clip.len * 2 : loop ? Infinity : clip.buf.duration; this.deck = { state: s, src, gain, t0: at, bar: clip.meta.bar ?? 2, end: at + life }; if (loop && life < Infinity) { gain.gain.setValueAtTime(L, at + life - 8); gain.gain.linearRampToValueAtTime(0, at + life); src.stop(at + life + 0.02); }
        this.used = [s, ...this.used.filter((x) => x !== s)]; for (const x of this.used.splice(2)) m.drop('music_' + x);
      }
    } finally { this.busy = false; }
  }
  /** Call a few times a second. */
  update(dt: number) {
    const d = this.deck, now = this.m.ctx.currentTime;
    if (d && now >= d.end) { // the explore piece rests and returns; after the finale the title piece plays for the credits
      this.deck = null; this.rest = d.state === 'explore' ? REST : 0; if (d.state === 'finale' && this.want === 'finale') this.want = 'title';
    }
    if (!this.deck && this.want && !this.busy) { this.rest -= dt; if (this.rest <= 0) void this.turn(); }
  }
}
