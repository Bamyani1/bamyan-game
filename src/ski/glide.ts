/** A man on skis as a sum of forces: his weight down the slope, the snow under the skis, the air against him, and the edges that turn him. Pure: tools/qa/ski.mjs runs it without the game.
 *  Leaning, jumping off crests and the numbers for landing are after Versant by red-reddington (MIT, see docs/credits). */
import * as THREE from 'three';

const V = () => new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  a = V(),
  b = V(),
  c = V();
const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x),
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
export const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

export const G = 9.81,
  /** half the length of a ski on the ground, half the way between them */ LONG = 0.85,
  WIDE = 0.35,
  /** what the snow and the bare earth hold back, and the air: upright and crouched */ SNOW = 0.045,
  EARTH = 0.42,
  AIR = 0.0085,
  TUCK = 0.003,
  /** what a turn costs, of what it takes to turn him */ CARVE = 0.12,
  /** m/s² across: what an edge holds, what he turns with, and with the brake as well */ HOLD = 13,
  TURN = 11.5,
  HARD = 17,
  /** rad/s, slow and on the spot */ ROUND = 1.9,
  /** m/s² of a snow plough and of skis thrown across */ PLOUGH = 6.2,
  ACROSS = 9.5,
  /** m/s: he pushes with his poles up to here, and climbs so fast */ PUSH = 5.2,
  CLIMB = 1.25,
  HOP = 3.5,
  /** m/s into the snow that throw him down; radians the skis may point beside his way on landing */ CRASH = 10.5,
  AWRY = 1.05;

export interface Want {
  /** -1 right to 1 left */ turn: number;
  /** W: crouch for speed, push when it is slow */ go: boolean;
  /** S */ brake: boolean;
  hop: boolean;
}
export interface Land {
  /** height of the snow */ y(x: number, z: number): number;
  /** 0 bare earth, 1 snow */ snow(x: number, z: number): number;
}

/** What better skis do: how much of the snow's drag is left, and how much harder their edges hold. */
export interface Kit {
  slide: number;
  hold: number;
}

export class Glide {
  readonly p = V();
  readonly v = V();
  /** across the snow under him, smoothed over the length of a ski */ readonly n = new THREE.Vector3(0, 1, 0);
  /** where the skis point, and how fast they turn */ yaw = 0;
  rate = 0;
  /** radians he leans into the turn, + to his left */ lean = 0;
  /** -1..1 the skis are thrown across his way, by how much and to which side */ across = 0;
  private side = 1;
  private thrown = false;
  /** 0..1 snow plough, crouch */ plough = 0;
  tuck = 0;
  /** seconds in the air, 0 on the snow */ air = 0;
  /** the last landing: m/s into the snow; and the longest flight so far, seconds */ hit = 0;
  flight = 0;
  /** how hard he is pressed into the snow, 1 = standing */ load = 1;
  /** m/s sideways that the edges scrape off */ scrape = 0;
  /** 0..1 how much of it is snow */ snow = 1;
  /** he pushes with his poles, or climbs with his skis in a V */ push: '' | 'poles' | 'climb' = '';
  /** where he is in one push or in two steps, 0..1 */ beat = 0;
  /** he has fallen: why */ fell: '' | 'hard' | 'awry' = '';
  constructor(
    private land: Land,
    public kit: Kit = { slide: 1, hold: 1 },
  ) {}
  get speed() {
    return this.v.length();
  }
  /** which way he goes */ get way() {
    return Math.hypot(this.v.x, this.v.z) > 0.6 ? Math.atan2(this.v.x, this.v.z) : this.yaw;
  }
  /** where the skis point with the throw across */ get heading() {
    return this.yaw + this.across * 1.25;
  }
  put(x: number, z: number, yaw: number, y = this.land.y(x, z)) {
    this.p.set(x, y, z);
    this.v.set(0, 0, 0);
    this.yaw = yaw;
    this.rate = this.lean = this.across = this.plough = this.tuck = this.air = this.hit = this.flight = this.scrape = this.beat = 0;
    this.thrown = false;
    this.push = this.fell = '';
    this.feel(1);
  }
  /** The plane under his skis. */
  private feel(k: number) {
    const { x, z } = this.p,
      s = Math.sin(this.yaw),
      q = Math.cos(this.yaw),
      L = this.land,
      f = L.y(x + s * LONG, z + q * LONG),
      r = L.y(x - s * LONG, z - q * LONG),
      l = L.y(x + q * WIDE, z - s * WIDE),
      o = L.y(x - q * WIDE, z + s * WIDE);
    a.set(s * 2 * LONG, f - r, q * 2 * LONG);
    b.set(q * 2 * WIDE, l - o, -s * 2 * WIDE);
    this.n.lerp(a.cross(b).normalize(), k).normalize();
  }
  step(dt: number, w: Want) {
    const { p, v, n } = this,
      e = (k: number) => 1 - Math.exp(-k * dt),
      flat = Math.hypot(v.x, v.z);
    this.hit = 0;
    this.fell = '';
    this.snow = this.air ? 1 : clamp(this.land.snow(p.x, p.z));
    // the brake: a plough while he is slow, else both skis across, to the side he turned last
    if (Math.abs(this.rate) > 0.15) this.side = Math.sign(this.rate);
    if (!w.brake || this.air) this.thrown = false;
    else if (flat > 6.5) this.thrown = true;
    const stops = w.brake && !this.air;
    this.across += ((this.thrown ? this.side : 0) - this.across) * e(this.thrown ? 7 : 5);
    if (this.thrown && flat < 0.35) {
      /* he stands: from now on that is where they point */ this.yaw = wrap(this.heading);
      this.across = 0;
      this.thrown = false;
    }
    this.plough += ((stops && !this.thrown ? 1 : 0) - this.plough) * e(8);
    const slow = flat < PUSH - 0.4;
    this.tuck += ((w.go && !stops && !slow ? 1 : 0) - this.tuck) * e(4.5);
    // the turn
    const most = this.air ? 1.1 : flat < 1 ? 1.4 : Math.min(ROUND, ((stops ? HARD : TURN) * this.kit.hold) / Math.max(1, flat)) * (1 - 0.25 * this.tuck);
    this.rate += (w.turn * most - this.rate) * e(this.air ? 3 : 7);
    this.yaw = wrap(this.yaw + this.rate * dt);
    this.lean += (Math.atan((this.rate * flat * (this.air ? 0.25 : 1)) / G) * 0.92 - this.lean) * e(9);
    if (this.air) return this.fly(dt);

    // on the snow
    const y0 = p.y;
    this.feel(e(22));
    const f = a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).addScaledVector(n, -(Math.sin(this.yaw) * n.x + Math.cos(this.yaw) * n.z)).normalize(),
      s = b.crossVectors(n, f);
    /* he follows a dip or a crest without losing speed */ const was = v.length();
    v.addScaledVector(n, -v.dot(n));
    if (v.lengthSq() > 1e-6) v.setLength(was);
    c.set(n.x * n.y * G, -G + n.y * n.y * G, n.z * n.y * G);
    v.addScaledVector(c, dt);
    let vf = v.dot(f),
      vs = v.dot(s);
    const press = n.y * G * clamp(this.load, 0.3, 2.2);
    // edges: what runs sideways is taken off, and in a clean turn it goes into the way ahead
    const slip = Math.atan2(Math.abs(vs), Math.abs(vf)),
      grip = (this.thrown ? 0 : HOLD * this.kit.hold) * (0.25 + 0.75 * this.snow) * clamp(this.load, 0.4, 1.6),
      off = Math.min(Math.abs(vs), grip * dt),
      keep = 1 - smooth((slip - 0.1) / 0.32),
      sum = vf * vf + vs * vs;
    this.scrape += (Math.abs(vs) - this.scrape) * e(12);
    vs -= Math.sign(vs) * off;
    vf += Math.sign(vf || 1) * (Math.sqrt(Math.max(0, sum - vs * vs)) - Math.abs(vf)) * keep;
    v.copy(f).multiplyScalar(vf).addScaledVector(s, vs);
    // snow, air, brake
    let sp = v.length();
    const drag = AIR + (TUCK - AIR) * this.tuck,
      rub = (EARTH + (SNOW * this.kit.slide - EARTH) * this.snow) * press + CARVE * Math.abs(this.rate) * flat,
      brake = this.plough * PLOUGH + Math.abs(this.across) * (this.thrown ? ACROSS : 2);
    if (sp > 0) v.multiplyScalar(Math.max(0, sp - (rub + drag * sp * sp + brake) * dt) / sp);
    sp = v.length();
    // poles and climbing
    const up = f.y;
    this.push = '';
    if (w.go && !stops && vf < PUSH && !this.thrown) {
      if (up > 0.09) {
        this.push = 'climb';
        const k = CLIMB * clamp(1.15 - up * 0.9, 0.35);
        this.beat = (this.beat + (dt * k) / 1.1) % 1;
        v.addScaledVector(f, (k * (0.85 + 0.3 * Math.abs(Math.sin(this.beat * 2 * Math.PI))) - v.dot(f)) * e(6));
      } else if (sp < PUSH - 0.4 || this.beat > 0) {
        this.push = 'poles';
        this.beat += dt / 0.95;
        if (this.beat >= 1) this.beat = sp < PUSH - 0.4 ? 0.0001 : 0;
        /* the push is in the middle of the swing */ if (this.beat > 0.18 && this.beat < 0.55) v.addScaledVector(f, 4.6 * dt * clamp(1.4 - sp / PUSH));
      }
    } else if (this.beat && !w.go) this.beat = 0;
    if (!this.push) {
      /* standing, or about to slide backwards: his edges hold him */ const back = v.dot(f);
      if ((up > 0.01 && back < 0.35) || (sp < 0.5 && (stops || c.dot(f) < rub))) v.multiplyScalar(Math.exp(-9 * dt));
      if (v.length() < 0.04) v.set(0, 0, 0);
    }
    if (w.hop) {
      v.addScaledVector(n, HOP * 0.4).addScaledVector(UP, HOP * 0.6);
      return this.off(dt);
    }
    // off a crest: his legs give a little before he leaves the snow
    const T = 0.2,
      yb = p.y + v.y * T - 0.5 * G * T * T;
    if (sp > 5 && yb - this.land.y(p.x + v.x * T, p.z + v.z * T) > 0.11) return this.off(dt);
    p.addScaledVector(v, dt);
    p.y = this.under(p.x, p.z);
    const vy = (p.y - y0) / dt;
    this.load += (clamp(1 + (vy - this.vy) / dt / G, 0, 3) - this.load) * e(10);
    this.vy = vy;
  }
  private vy = 0;
  private under(x: number, z: number) {
    const s = Math.sin(this.yaw) * LONG,
      q = Math.cos(this.yaw) * LONG,
      L = this.land;
    return (L.y(x + s, z + q) + L.y(x - s, z - q)) / 4 + L.y(x, z) / 2;
  }
  private off(dt: number) {
    this.air = 1e-4;
    this.push = '';
    this.fly(dt);
  }
  private fly(dt: number) {
    const { p, v, n } = this;
    this.air += dt;
    this.load = 0;
    this.scrape = 0;
    v.y -= G * dt;
    v.multiplyScalar(1 - Math.min(0.2, 0.0025 * v.length() * dt));
    p.addScaledVector(v, dt);
    const y = this.under(p.x, p.z);
    /* his skis turn to the slope he comes down on */ const to = a.set(0, 1, 0);
    if (v.y < 0 && p.y - y < 2.5) {
      const h = 0.8,
        L = this.land;
      to.set(L.y(p.x - h, p.z) - L.y(p.x + h, p.z), 2 * h, L.y(p.x, p.z - h) - L.y(p.x, p.z + h)).normalize();
    }
    n.lerp(to, 1 - Math.exp(-5 * dt)).normalize();
    if (p.y > y || (this.air < 0.08 && v.y > 0)) return;
    p.y = y;
    this.feel(1);
    const into = -v.dot(n);
    this.hit = Math.max(0, into);
    this.flight = Math.max(this.flight, this.air);
    const awry = Math.abs(wrap(this.way - this.yaw)),
      flat = Math.hypot(v.x, v.z);
    if (into > CRASH) this.fell = 'hard';
    else if (this.air > 0.25 && flat > 5 && awry > AWRY && awry < Math.PI - 0.5) this.fell = 'awry';
    v.addScaledVector(n, into);
    v.multiplyScalar(1 - Math.min(0.35, 0.012 * into));
    this.vy = v.y;
    this.air = 0;
    this.load = 1 + into / 4;
  }
  /** On a rope: it takes him towards `x, z` at `v` metres a second, `yaw` is the way it goes there. */
  haul(dt: number, x: number, z: number, yaw: number, v: number) {
    const e = (k: number) => 1 - Math.exp(-k * dt),
      y0 = this.p.y;
    this.rate += (clamp(wrap(yaw - this.yaw) * 4, -ROUND, ROUND) - this.rate) * e(9);
    this.yaw = wrap(this.yaw + this.rate * dt);
    this.air = this.hit = this.beat = 0;
    this.push = this.fell = '';
    this.thrown = false;
    for (const k of ['across', 'plough', 'tuck', 'lean', 'scrape'] as const) this[k] -= this[k] * e(6);
    this.snow = clamp(this.land.snow(x, z));
    this.feel(e(16));
    this.p.set(x, this.under(x, z), z);
    this.vy = (this.p.y - y0) / dt;
    this.v.set(Math.sin(yaw) * v, clamp(this.vy, -v, v), Math.cos(yaw) * v);
    this.load = 1;
  }
  /** Something solid: `nx, nz` points away from it. Gives how fast he ran into it. */
  bump(nx: number, nz: number) {
    const into = -(this.v.x * nx + this.v.z * nz);
    if (into <= 0) return 0;
    this.v.x += nx * into * 1.08;
    this.v.z += nz * into * 1.08;
    return into;
  }
}
