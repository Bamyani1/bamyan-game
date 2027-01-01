/** How a fighting kite flies, and how two lines that cross saw each other through. Pure numbers: no drawing, no game, so a robot can play it in a second (tools/qa/kites.mjs). */
/** The wind of the game always blows this way (gWind in world/sky.ts); `across` is to its right. */
export const DOWN: [number, number] = [0.917, 0.399];
const ACROSS: [number, number] = [-DOWN[1], DOWN[0]];
export const LEN = { /** shortest line in a fight */ near: 34, /** of the plain reel, and of the big one */ plain: 125, big: 155, /** to begin with */ up: 62 };
const /** metres of line over which the heat of one place is spread while it runs */ FRESH = 1.5,
  /** heat for each newton-like unit of pressure and metre of slip */ SAW = 0.11,
  /** share of the heat that stays for good, each second */ WEAR = 0.16;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  soft = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** 0 in a lull, 1 in a gust: some three seconds of each. */
export const gust = (t: number) => soft(-0.35, 0.55, Math.sin(t * 0.86 + 0.9 * Math.sin(t * 0.31)) + 0.3 * Math.sin(t * 1.9 + 1));
/** What the kites feel, about 0.4 in a lull and 1.4 in a gust. `wind`: Sky.wind, 0.2 on a clear day, 0.85 on a windy one. */
export const blow = (t: number, wind: number) => (0.86 + 0.3 * soft(0.15, 0.8, wind)) * (0.42 + 0.9 * gust(t));
/** A kite on its line. */
export class Wing {
  /** the hand that holds the line */ x = 0;
  y = 0;
  z = 0;
  /** where the kite is */ kx = 0;
  ky = 0;
  kz = 0;
  len = 0;
  /** height angle, side angle and how fast that changes */ el = 0;
  az = 0;
  va = 0;
  /** what the hands do: 1 pull in, -1 let run, 0 hold; -1..1 to the left of the wind, or the right */ pull = 0;
  steer = 0;
  /** speed of the line through the hand, out is more than 0 */ v = 0;
  /** how hard it pulls, about 1 */ tight = 0;
  /** of the hands while they pull, 0..1, one stroke after the other */ stroke = 0;
  /** heat where the other line saws, and what is gone for good; 1 together and it parts */ heat = 0;
  worn = 0;
  /** line on the reel */ most = LEN.plain;
  /** × how well it cuts others, × how much it bears */ sharp = 1;
  tough = 1;
  /** metres from corner to corner; how little gusts throw it about, 0..1 */ size = 1;
  calm = 0.5;
  cut = false;
  /** hooked to another line: it can hardly move sideways */ held = false;
  constructor(public seed = 0) {}
  /** metres to the right of the wind */ get side() {
    return (this.kx - this.x) * ACROSS[0] + (this.kz - this.z) * ACROSS[1];
  }
  hand(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  step(dt: number, t: number, w: number, ground: number) {
    w *= 1 + (1 - this.calm) * 0.14 * Math.sin(t * 1.7 + this.seed * 7);
    const big = 0.75 + 0.25 * this.size;
    let to = 0;
    if (this.pull < 0) to = this.len < this.most ? Math.max(0.8, 5.4 * w - 0.9) * big : 0;
    else if (this.pull > 0 && this.len > LEN.near * 0.16) {
      /* hand over hand: the line stands for a moment between two strokes */ this.stroke = (this.stroke + dt / 0.58) % 1;
      to = -Math.max(1, 6.9 - 3.9 * w) * clamp(Math.sin(Math.PI * clamp(this.stroke / 0.8)) * 1.5) / big;
    }
    if (this.pull <= 0) this.stroke = 0;
    this.v += (to - this.v) * (1 - Math.exp(-(this.pull > 0 ? 26 : 9) * dt));
    this.len = clamp(this.len + this.v * dt, 3, this.most);
    const load = this.pull > 0 ? 1.15 + 0.5 * clamp(-this.v / 5) : this.pull < 0 && this.v > 0.3 ? 0.45 : 1;
    this.tight += (load * (0.45 + 0.65 * w) * big - this.tight) * (1 - Math.exp(-8 * dt));
    const goal = clamp(0.34 + 0.42 * w + (this.pull > 0 ? 0.34 : this.pull < 0 ? -0.3 : 0) - 0.3 * Math.abs(this.az), 0.1, 1.22),
      slow = this.held ? 0.45 : 1;
    this.el += (goal - this.el) * (1 - Math.exp(-(goal > this.el ? 0.62 : 0.5) * slow * dt));
    /* the same push sideways in metres, however long the line is; a big kite answers later */ const reach = Math.max(14, this.len * Math.cos(this.el));
    this.va += ((this.steer * 17 * slow) / (reach * big) - this.az * 0.24 + ((1 - this.calm) * 2.2 * Math.sin(t * 0.9 + this.seed * 3)) / reach) * dt;
    this.va *= Math.exp(-(this.held ? 2.6 : 1.25) * dt);
    this.az = clamp(this.az + this.va * dt, -1.05, 1.05);
    this.heat = Math.max(0, this.heat - this.heat * (Math.abs(this.v) / FRESH + 0.25) * dt);
    this.place(t, ground);
  }
  /** From angles and length to a place. */
  place(t: number, ground: number) {
    const c = Math.cos(this.el) * this.len,
      a = Math.cos(this.az) * c,
      b = Math.sin(this.az) * c;
    this.kx = this.x + DOWN[0] * a + ACROSS[0] * b;
    this.kz = this.z + DOWN[1] * a + ACROSS[1] * b;
    this.ky = Math.max(ground + 0.3, this.y + Math.sin(this.el) * this.len + 0.15 * Math.sin(t * 2.9 + this.seed));
  }
}
/** Flies for itself: to this place beside the hand, this high, on so much line. */
export function ease(w: Wing, side: number, el = 0.78, len = LEN.up) {
  w.steer = clamp((side - w.side) * 0.09 - w.va * w.len * 0.12, -1, 1);
  w.pull = w.len < len - 4 && w.el > 0.3 ? -1 : w.len > len + 6 || w.el < el - 0.12 ? 1 : w.el > el + 0.2 ? -1 : 0;
  if (w.len < LEN.near && w.pull > 0) w.pull = 0;
}
/** Two lines, and the place where they cross. Once they touch they are hooked: who wants to get away steers back to his own side for a second. */
export class Cross {
  on = false;
  /** which of the two lies on top */ top: 0 | 1 = 0;
  /** how far up each line, 0 hand to 1 kite */ s = [0, 0];
  x = 0;
  y = 0;
  z = 0;
  /** how fast they rub, m/s × pressure: what one hears */ rub = 0;
  /** seconds since they met */ t = 0;
  /** height of the first line over the second where they cross, seen from above; NaN: they don't */ over = NaN;
  private was = 0;
  /** seconds that somebody has steered away, and until they can touch again */ private away = 0;
  private free = 0;
  constructor(public a: Wing, public b: Wing) {}
  /** Where the lines cross on the map. */
  private meet() {
    const { a, b } = this,
      ax = a.kx - a.x,
      az = a.kz - a.z,
      bx = b.kx - b.x,
      bz = b.kz - b.z,
      d = ax * bz - az * bx;
    this.over = NaN;
    if (Math.abs(d) < 1e-3) return;
    let s = ((b.x - a.x) * bz - (b.z - a.z) * bx) / d,
      u = ((b.x - a.x) * az - (b.z - a.z) * ax) / d;
    if (this.on) {
      s = clamp(s, 0.3, 0.97);
      u = clamp(u, 0.3, 0.97);
    } else if (s < 0.08 || u < 0.08 || s > 0.985 || u > 0.985) return;
    this.s = [s, u];
    this.x = a.x + ax * s;
    this.z = a.z + az * s;
    this.over = a.y + (a.ky - a.y) * s - (b.y + (b.ky - b.y) * u);
  }
  /** +1: the second one stands to the right of the first. */
  private get way() {
    return Math.sign((this.b.x - this.a.x) * ACROSS[0] + (this.b.z - this.a.z) * ACROSS[1]) || 1;
  }
  /** After both have flown. Returns the one whose line parts, if it does. */
  step(dt: number, t: number, ground: number): Wing | null {
    const { a, b } = this,
      W = this.way;
    this.free -= dt;
    if (this.on) {
      /* each kite stays past the other's line, by 3 to 9 m */ const past = -W * ((b.kx - a.kx) * ACROSS[0] + (b.kz - a.kz) * ACROSS[1]),
        give = (past < 3 ? 3 - past : past > 9 ? 9 - past : 0) * (1 - Math.exp(-6 * dt));
      for (const [k, d] of [[a, W], [b, -W]] as const) {
        k.az = clamp(k.az + (d * give * 0.5) / Math.max(10, k.len * Math.cos(k.el)), -1.05, 1.05);
        k.place(t, ground);
      }
      const flee = Math.max(-a.steer * W, b.steer * W);
      this.away = flee > 0.4 ? this.away + dt * flee : Math.max(0, this.away - dt);
      if (this.away > 0.9) {
        this.off();
        this.free = 1.6;
        a.va -= (W * 9) / a.len;
        b.va += (W * 9) / b.len;
      }
    }
    this.meet();
    const h = this.over;
    if (Number.isNaN(h) || a.cut || b.cut || this.free > 0) {
      this.off();
      return null;
    }
    if (!this.was) this.was = Math.sign(h) || 1;
    if (!this.on) {
      if (h * this.was > 0.12) return null;
      this.on = true;
      this.t = this.away = 0;
      this.top = this.was > 0 ? 0 : 1;
      a.held = b.held = true;
    }
    this.t += dt;
    /* they lean on each other: both give way half */ for (const [k, d] of [[a, -h / 2], [b, h / 2]] as const) {
      const s = this.s[k === a ? 0 : 1];
      k.el = clamp(k.el + d / Math.max(8, k.len * Math.cos(k.el) * s), 0.08, 1.3);
      k.place(t, ground);
    }
    this.y = a.y + (a.ky - a.y) * this.s[0];
    const da = [a.kx - a.x, a.ky - a.y, a.kz - a.z].map((q) => q / a.len),
      db = [b.kx - b.x, b.ky - b.y, b.kz - b.z].map((q) => q / b.len),
      slip = Math.hypot(...da.map((q, i) => q * a.v - db[i] * b.v)),
      press = 0.5 * (a.tight + b.tight);
    this.rub = slip * press;
    for (const [k, o] of [[a, b], [b, a]] as const) {
      /* the upper line is pressed on when it runs, the lower one when it is pulled */ const up = (k === a ? 0 : 1) === this.top,
        well = (up && k.v > 1) || (!up && k.v < -1) ? 0.72 : 1;
      k.heat += (SAW * this.rub * o.sharp * well * dt) / k.tough;
      k.worn += WEAR * k.heat * dt;
    }
    const hot = (k: Wing) => k.heat + k.worn,
      k = hot(a) > hot(b) ? a : b;
    if (hot(k) < 1) return null;
    k.cut = true;
    this.off();
    return k;
  }
  off() {
    if (this.on) this.a.held = this.b.held = false;
    this.on = false;
    this.was = 0;
    this.rub = 0;
    this.t = 0;
  }
}
/** A kite without a hand: it sinks with the wind in wide swings and trails what is left of its line. Just before the ground a gust carries it a little further, so who keeps his eyes on it gets there first. */
export class Loose {
  x: number;
  y: number;
  z: number;
  t = 0;
  /** how far it leans, for the picture */ bank = 0;
  nod = 0;
  /** metres of line that hang from it */ tail = 13;
  down = false;
  private x0: number;
  private y0: number;
  private z0: number;
  constructor(
    w: Wing,
    /** where it will come down */ public to: [number, number],
    /** seconds until then */ public T: number,
    /** the last gust: metres east and south */ private late: [number, number],
    /** a bend in the way */ private via: [number, number] | null = null,
  ) {
    this.x0 = this.x = w.kx;
    this.y0 = this.y = w.ky;
    this.z0 = this.z = w.kz;
  }
  /** Where it will be, as far as one can see now. */
  get aim(): [number, number] {
    const g = soft(0.62, 0.86, this.t / this.T);
    return [this.to[0] + this.late[0] * g, this.to[1] + this.late[1] * g];
  }
  step(dt: number, ground: (x: number, z: number) => number) {
    if (this.down) return;
    this.t += dt;
    const u = Math.min(1, this.t / this.T),
      q = 1 - u,
      [ax, az] = this.aim,
      a = (this.t * 2 * Math.PI) / 4.4,
      wide = 5 * Math.min(1, this.t / 2) * Math.min(1, q * 3),
      [mx, mz] = this.via ?? [(this.x0 + ax) / 2, (this.z0 + az) / 2],
      swing = wide * Math.sin(a);
    this.x = q * q * this.x0 + 2 * q * u * mx + u * u * ax + ACROSS[0] * swing;
    this.z = q * q * this.z0 + 2 * q * u * mz + u * u * az + ACROSS[1] * swing;
    const g = ground(this.x, this.z) + 0.25,
      top = this.y0 - ground(this.x0, this.z0) - 0.25;
    this.y = Math.max(g, g + top * q ** 0.9 + 0.32 * wide * Math.cos(2 * a) - 0.32 * wide);
    this.bank = (0.9 * Math.cos(a) * wide) / 5;
    this.nod = 0.5 + (0.5 * Math.sin(2 * a) * wide) / 5;
    if (u >= 1) {
      this.down = true;
      this.y = g;
      this.bank = 0;
      this.nod = 1.35;
    }
  }
}
