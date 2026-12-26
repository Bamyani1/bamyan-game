/**
 * The Teacher's head: when he shoots, from where and at what. No picture, no sound, no game: teacher.ts gives him eyes and a rifle, `node tools/qa/teacher.mjs` runs him alone and proves that he never breaks a rule. Nothing is imported here.
 * His four rules: 1 the sun is behind me; 2 I shoot when the wind rests; 3 never twice from the same window; 4 the shot that counts is mine (he warns once, the next one counts, and he leaves a marked case where it was fired).
 * What he never does besides: shoot at somebody in the shade, at a child or an animal or past one, or without his three signs: the wind falls still, a glint, a bird flies up.
 */
export interface P3 {
  x: number;
  y: number;
  z: number;
}
export type Kind = 'grown' | 'child' | 'animal' | 'thing';
/** Somebody or something he can see. `at`: the chest, or the middle of a thing. */
export interface Mark {
  id: string;
  kind: Kind;
  at: P3;
  /** in the sun now, as shade.ts says */ sun: boolean;
  /** a thing: he shoots at it only while this is set */ wanted?: boolean;
  /** where a warning goes instead of into him: the hat, the bag in his hand */ spare?: P3 | null;
}
/** A place he can sit. used: a shot has been fired from it, by him or before the story. cased: a marked case lies there. */
export interface Win {
  id: string;
  at: P3;
  used: boolean;
  cased: boolean;
}
export interface Facts {
  /** 0 still .. 1 full, the wind's clock */ wind: number;
  /** towards the sun, length 1 */ sun: P3;
  /** can a bullet fly from one to the other */ sees(from: P3, to: P3): boolean;
}
export interface Habits {
  /** below this the wind rests */ rest: number;
  /** seconds of rest before he lifts the rifle */ calm: number;
  /** seconds in the sun before he has somebody */ seen: number;
  /** after the glint: seconds to the bird, and to the shot */ bird: number;
  lead: number;
  /** seconds to another window */ move: number;
  /** warnings before a shot counts */ grace: number;
  /** degrees: how far off his back the sun may stand */ cone: number;
  /** metres: no child and no animal this close to the way of the bullet */ safe: number;
  /** seconds before he lifts it again after lowering it */ again: number;
  /** seconds nobody may have stood in the sun before he turns to a thing */ idle: number;
}
export const HABITS: Habits = { rest: 0.12, calm: 0.35, seen: 0.3, bird: 0.7, lead: 1.7, move: 9, grace: 1, cone: 45, safe: 2.2, again: 0.9, idle: 2.5 };
export interface Fired {
  /** his clock */ t: number;
  win: Win;
  mark: Mark;
  /** false: a warning, or a thing */ counts: boolean;
  /** where the bullet is sent */ aim: P3;
  /** what he knew when he pressed */ wind: number;
  /** degrees between his back and the sun */ off: number;
}
export type Why = 'wind' | 'shade' | 'hidden' | 'sun' | 'near';
export type Told =
  { what: 'glint' | 'bird'; win: Win; mark: Mark } | { what: 'fire'; shot: Fired } | { what: 'lower'; why: Why; win: Win; mark: Mark } | { what: 'there' };
const flat = (x: number, z: number) => Math.hypot(x, z);
/** Rule 1 in degrees: between his line to the target and the way the sunlight goes, both on the ground. 0: the sun is right behind him. 180 at night. */
export function off(win: P3, to: P3, sun: P3) {
  const lx = to.x - win.x,
    lz = to.z - win.z,
    l = flat(lx, lz),
    s = flat(sun.x, sun.z);
  if (sun.y <= 0.03 || s < 0.05 || l < 0.01) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, (lx * -sun.x + lz * -sun.z) / (l * s)))) * 180) / Math.PI;
}
/** How near a point comes to the way of a bullet from a to b, which flies on for `past` metres. */
export function gap(p: P3, a: P3, b: P3, past = 8) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    l = Math.hypot(dx, dy, dz) || 1,
    t = Math.max(0, Math.min(l + past, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l));
  return Math.hypot(a.x + (dx / l) * t - p.x, a.y + (dy / l) * t - p.y, a.z + (dz / l) * t - p.z);
}
export class Mind {
  wins: Win[];
  habits: Habits;
  /** his clock, seconds */ t = 0;
  state: 'watch' | 'aim' | 'move' = 'watch';
  /** false: he only watches */ on = true;
  /** every shot he has fired */ shots: Fired[] = [];
  private calm = 0;
  private wait = 0;
  private aimT = 0;
  private bird = false;
  private win: Win | null = null;
  private mark: Mark | null = null;
  private out = new Map<string, number>();
  private warned = new Map<string, number>();
  private side = 1;
  private empty = 9;
  constructor(wins: { id: string; at: P3; used?: boolean }[], habits: Partial<Habits> = {}) {
    this.wins = wins.map((w) => ({ id: w.id, at: w.at, used: !!w.used, cased: false }));
    this.habits = { ...HABITS, ...habits };
  }
  /** Windows he has not shot from. When none is left he is beaten: rule 3. */ get free() {
    return this.wins.filter((w) => !w.used);
  }
  /** Whom he is looking at through the glass, and from where. */ get aiming() {
    return this.state === 'aim' && this.win && this.mark ? { win: this.win, mark: this.mark, left: this.habits.lead - this.aimT } : null;
  }
  warnings(id: string) {
    return this.warned.get(id) ?? 0;
  }
  /** He starts anew with somebody, or with everybody: the next shot is a warning again. */ pardon(id?: string) {
    if (id) this.warned.delete(id);
    else this.warned.clear();
  }
  /** The best window for this target that all his rules allow, or none. */
  window(m: Mark, f: Facts, all: Mark[]): Win | null {
    const H = this.habits;
    let best: Win | null = null,
      low = 1e9;
    for (const w of this.wins) {
      if (w.used) continue;
      const a = off(w.at, m.at, f.sun);
      if (a > H.cone - 2) continue;
      const d = Math.hypot(w.at.x - m.at.x, w.at.y - m.at.y, w.at.z - m.at.z),
        score = a / H.cone + Math.abs(d - 240) / 300;
      if (score >= low || !f.sees(w.at, m.at) || this.guarded(w.at, this.point(w, m), all)) continue;
      low = score;
      best = w;
    }
    return best;
  }
  private fair(m: Mark) {
    return m.kind === 'grown' ? m.sun && (this.out.get(m.id) ?? 0) >= this.habits.seen : m.kind === 'thing' && !!m.wanted;
  }
  private counts(m: Mark) {
    return m.kind === 'grown' && this.warnings(m.id) >= this.habits.grace;
  }
  /** Where the bullet goes: into him when it counts, else into his hat or bag, or into the ground half a step beside him. */
  private point(w: Win, m: Mark): P3 {
    if (m.kind === 'thing' || this.counts(m)) return m.at;
    if (m.spare) return m.spare;
    const dx = m.at.x - w.at.x,
      dz = m.at.z - w.at.z,
      l = flat(dx, dz) || 1;
    return { x: m.at.x + (-dz / l) * 0.55 * this.side + (dx / l) * 0.5, y: m.at.y - 1.05, z: m.at.z + (dx / l) * 0.55 * this.side + (dz / l) * 0.5 };
  }
  /** A child or an animal stands too near the way of the bullet. */
  private guarded(from: P3, to: P3, all: Mark[]) {
    for (const o of all) if ((o.kind === 'child' || o.kind === 'animal') && gap(o.at, from, to) < this.habits.safe) return true;
    return false;
  }
  /** Why he may not press now, or null. */
  private stop(w: Win, m: Mark, f: Facts, all: Mark[]): Why | null {
    const H = this.habits;
    return f.wind >= H.rest
      ? 'wind'
      : m.kind === 'grown' && !m.sun
        ? 'shade'
        : m.kind === 'thing' && !m.wanted
          ? 'shade'
          : off(w.at, m.at, f.sun) > H.cone
            ? 'sun'
            : !f.sees(w.at, m.at)
              ? 'hidden'
              : this.guarded(w.at, this.point(w, m), all)
                ? 'near'
                : null;
  }
  /** One step of his clock. Says what he did in it, in order. */
  step(dt: number, f: Facts, marks: Mark[]): Told[] {
    const H = this.habits,
      told: Told[] = [];
    this.t += dt;
    this.calm = f.wind < H.rest ? this.calm + dt : 0;
    this.wait -= dt;
    for (const m of marks) this.out.set(m.id, m.sun ? (this.out.get(m.id) ?? 0) + dt : 0);
    this.empty = marks.some((m) => m.kind === 'grown' && m.sun) ? 0 : this.empty + dt;
    if (this.state === 'move') {
      if (this.wait <= 0) {
        this.state = 'watch';
        told.push({ what: 'there' });
      }
      return told;
    }
    if (this.state === 'watch') {
      if (!this.on || this.wait > 0 || this.calm < H.calm) return told;
      /* whoever has stood in the sun longest comes first; a thing only when nobody has for a while, or he would waste the rest on a kettle while a man walks on */ const l =
        marks
          .filter((m) => this.fair(m) && (m.kind !== 'thing' || this.empty >= H.idle))
          .sort((a, b) => +(a.kind === 'thing') - +(b.kind === 'thing') || (this.out.get(b.id) ?? 0) - (this.out.get(a.id) ?? 0));
      for (const m of l) {
        const w = this.window(m, f, marks);
        if (!w) continue;
        this.state = 'aim';
        this.win = w;
        this.mark = m;
        this.aimT = 0;
        this.bird = false;
        this.side = -this.side;
        told.push({ what: 'glint', win: w, mark: m });
        break;
      }
      return told;
    }
    const w = this.win!,
      m = this.mark!,
      live = marks.includes(m),
      why = !this.on || !live ? 'hidden' : this.stop(w, m, f, marks);
    if (why) {
      this.state = 'watch';
      this.wait = H.again;
      this.win = this.mark = null;
      told.push({ what: 'lower', why, win: w, mark: m });
      return told;
    }
    this.aimT += dt;
    if (!this.bird && this.aimT >= H.bird) {
      this.bird = true;
      told.push({ what: 'bird', win: w, mark: m });
    }
    if (this.aimT >= H.lead) {
      const counts = this.counts(m),
        shot: Fired = { t: this.t, win: w, mark: m, counts, aim: this.point(w, m), wind: f.wind, off: off(w.at, m.at, f.sun) };
      w.used = true;
      if (counts) w.cased = true;
      else if (m.kind === 'grown') this.warned.set(m.id, this.warnings(m.id) + 1);
      this.shots.push(shot);
      this.out.set(m.id, 0);
      this.state = 'move';
      this.wait = H.move;
      this.win = this.mark = null;
      told.push({ what: 'fire', shot });
    }
    return told;
  }
}
