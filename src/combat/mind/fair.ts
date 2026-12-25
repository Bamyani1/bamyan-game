import type { Fighter, Sign, Soldier, Stage } from './stage';
import { V, flat } from './stage';
import { clamp } from './ground';

/** Chance of a hit by distance, after Uncharted 2: sure at arm's length, one in three at 20 m, nearly none at 60. */
const FAR: [number, number][] = [[0, 0.9], [4, 0.85], [8, 0.55], [12, 0.43], [20, 0.32], [35, 0.2], [60, 0.06], [90, 0.02]];
const byDistance = (d: number) => { for (let i = 1; i < FAR.length; i++) if (d < FAR[i][0]) { const [a, p] = FAR[i - 1], [b, q] = FAR[i]; return p + ((q - p) * (d - a)) / (b - a); } return 0.02; };
const a = V();
interface Bare { /** seconds in sight of somebody */ open: number; hidden: number; shots: number; hitT: number }

/** Keeps a fight fair: how many aim at one man, and which of their shots may meet him. All the others go by, close enough to be heard. */
export class Fair {
  private aimers = new Map<Fighter, Set<Soldier>>(); private bare = new Map<Fighter, Bare>(); private oursT = -9; /** where the last hit on the player came from */ from: Sign | null = null;
  constructor(private w: Stage) {}
  private state(f: Fighter) { let b = this.bare.get(f); if (!b) this.bare.set(f, (b = { open: 0, hidden: 9, shots: 0, hitT: -9 })); return b; }
  /** Who may aim now. */
  ask(s: Soldier, f: Fighter) {
    let q = this.aimers.get(f); if (!q) this.aimers.set(f, (q = new Set())); for (const o of q) if (!o.alive || o.resting) q.delete(o); if (q.has(s)) return true;
    const most = f === this.w.fighters.player ? this.w.rules.most : 2; if (q.size >= most) return false; q.add(s); return true;
  }
  free(s: Soldier) { for (const q of this.aimers.values()) q.delete(s); }
  aiming(f: Fighter) { return this.aimers.get(f)?.size ?? 0; }
  /** Seconds he has been in sight of somebody. */
  open(f: Fighter) { return this.state(f).open; }
  /** Told each frame who is in sight of the other side. */
  update(dt: number, seen: Set<Fighter>) {
    for (const f of this.w.fighters.list) { const b = this.state(f); if (seen.has(f)) { if (b.hidden > 0.7) { b.open = 0; b.shots = 0; } b.hidden = 0; b.open += dt; } else b.hidden += dt; }
    for (const f of this.bare.keys()) if (!this.w.fighters.list.includes(f)) { this.bare.delete(f); this.aimers.delete(f); }
  }
  /** In the player's picture? */
  shown(s: Soldier) { const c = this.w.camera(); if (!c) return true; a.copy(s.position).sub(c.p); a.y += 1.2; return a.dot(c.d) > a.length() * 0.62; }
  /** The next shot of this man: 0 lets it fly true, otherwise so many metres beside him. */
  shot(s: Soldier, f: Fighter) {
    const w = this.w, b = this.state(f), now = w.time(), d = flat(s.position, f.position), beside = () => 0.4 + w.random() * 0.7 + d * 0.008; b.shots++;
    if (s.side === 'us') { if (now - this.oursT < 1.8 - s.skill || w.random() > (0.25 + 0.5 * s.skill) * (0.4 + byDistance(d))) return beside(); this.oursT = now; return 0; }
    const me = f === w.fighters.player, shown = !me || this.shown(s), v = Math.hypot(f.velocity.x, f.velocity.z);
    if (b.shots <= 1 || now - b.hitT < (me ? w.rules.gap : 4.5) * (f.crouching ? 1.4 : 1) * (shown ? 1 : 1.8)) return beside();
    const p = byDistance(d) * clamp((b.open - 0.35) / 3.2, 0, 1) * (v > 4.4 ? 0.5 : v > 2.2 ? 0.65 : v > 0.5 ? 0.85 : 1) * (f.crouching ? 0.75 : 1) * (shown ? 1 : 0.35) * (0.5 + 0.5 * clamp(f.lit, 0, 1)) * (0.6 + 0.8 * s.skill) * w.rules.hit;
    if (w.random() > p) return beside(); b.hitT = now; return 0;
  }
}
