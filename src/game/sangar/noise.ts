import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Game, V3 } from '../../core/types';
import { combat } from '../../combat';
import { elements } from '../../combat/elements';
import { steps } from '../../combat/mind/senses';
import { TONES, type Glow } from './glow';
/** Something loud to walk behind. It goes round and round in the same order, so that a patient ear can learn it. */
export interface Plan {
  id: string;
  name: Pair;
  at: V3;
  /** how far it covers, m */ r: number;
  /** length of one round, s */ round: number;
  /** when it sounds: from, to */ spans: [number, number][];
  /** single blows of a hammer */ blows?: number[];
  /** called when a span or a blow begins */ on?: (k: 'begin' | 'end' | 'blow', s: Source) => void;
}
export class Source {
  t = 0;
  private was = false;
  quiet = false;
  constructor(
    public plan: Plan,
    start = 0,
  ) {
    this.t = start;
  }
  private in(t: number) {
    const u = ((t % this.plan.round) + this.plan.round) % this.plan.round;
    return this.plan.spans.some(([a, b]) => u >= a && u < b);
  }
  get sounding() {
    return !this.quiet && this.in(this.t);
  }
  get wait() {
    if (this.quiet) return 1e9;
    const { round, spans } = this.plan,
      u = this.t % round;
    if (this.in(this.t)) return 0;
    let b = 1e9;
    for (const [a] of spans) b = Math.min(b, a >= u ? a - u : a + round - u);
    return b;
  }
  get left() {
    const { round, spans } = this.plan,
      u = this.t % round;
    for (const [a, b] of spans) if (u >= a && u < b) return b - u;
    return 0;
  }
  /** Seconds to the nearest blow, negative when it has just fallen. */
  get beat() {
    let b = 1e9;
    if (this.quiet) return b;
    const { round, blows } = this.plan,
      u = this.t % round;
    for (const q of blows ?? []) for (const o of [q - u, q + round - u, q - round - u]) if (Math.abs(o) < Math.abs(b)) b = o;
    return b;
  }
  /** Seconds to the next blow that is still to come. */
  get next() {
    let b = 1e9;
    if (this.quiet) return b;
    const { round, blows } = this.plan,
      u = this.t % round;
    for (const q of blows ?? []) {
      const o = q >= u ? q - u : q + round - u;
      if (o < b) b = o;
    }
    return b;
  }
  /** Starts the first span at once, `lead` seconds from now. */
  begin(lead = 0) {
    this.t = this.plan.spans[0][0] - lead + this.plan.round;
  }
  update(dt: number) {
    const a = this.t % this.plan.round,
      b = a + dt;
    this.t += dt;
    if (this.quiet) {
      if (this.was) {
        this.was = false;
        this.plan.on?.('end', this);
      }
      return;
    }
    for (const q of this.plan.blows ?? []) if ((q >= a && q < b) || (q + this.plan.round >= a && q + this.plan.round < b)) this.plan.on?.('blow', this);
    const now = this.sounding;
    if (now !== this.was) {
      this.was = now;
      this.plan.on?.(now ? 'begin' : 'end', this);
    }
  }
}
/** How far Jan Mohsen can be heard, and what covers him. */
export class Noise {
  sources: Source[] = [];
  /** metres, as drawn: less in a strong wind */ ring = 0;
  /** how far the wind carries the ring off */ private drift = V();
  private pulse = 0;
  private off: (() => void)[] = [];
  /** what covers him just now */ cover: Source | null = null;
  constructor(private g: Game) {
    this.off.push(
      g.on('player:land', ({ speed }) => {
        if (speed > 1.6) this.knock(Math.min(16, 5 + speed * 1.6));
      }),
    );
  }
  add(p: Plan, start = 0) {
    const s = new Source(p, start);
    this.sources.push(s);
    return s;
  }
  get(id: string) {
    return this.sources.find((s) => s.plan.id === id);
  }
  /** Whoever listens for more than his steps. */ onKnock: (r: number) => void = () => {};
  knock(r: number) {
    this.pulse = Math.max(this.pulse, r);
    this.onKnock(r);
  }
  covers(p: { x: number; z: number }): Source | null {
    for (const s of this.sources) if (Math.hypot(p.x - s.plan.at.x, p.z - s.plan.at.z) < s.plan.r && s.sounding) return s;
    return null;
  }
  update(dt: number) {
    for (const s of this.sources) s.update(dt);
    const P = this.g.player,
      E = elements(this.g),
      w = E.wind,
      want = P.state === 'foot' ? steps(combat(this.g).fighters.player) * (1 - 0.5 * w) : 0;
    this.ring += (want - this.ring) * (1 - Math.exp(-(want > this.ring ? 9 : 5) * dt));
    this.ring = Math.max(this.ring, this.pulse * (1 - 0.5 * w));
    this.drift.set(E.way.x, 0, E.way.y).multiplyScalar(this.ring * ((0.25 * w) / (1 - 0.5 * w)));
    this.pulse = Math.max(0, this.pulse - 26 * dt);
    if (this.ring < 0.05) this.ring = 0;
    this.cover = this.covers(P.position);
  }
  /** Metres at which somebody could hear him now. */
  get heard() {
    return this.cover ? 0 : this.ring;
  }
  /** The ring on the ground, and what covers him. */
  draw(l: Glow) {
    const P = this.g.player,
      r = this.ring;
    if (r > 0.3 && P.state === 'foot') l.steps(this.drift.add(P.position), r, this.cover ? TONES.safe : TONES.mine);
  }
  clear() {
    for (const f of this.off.splice(0)) f();
    for (const s of this.sources) s.plan.on?.('end', s);
    this.sources = [];
  }
}
export const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
