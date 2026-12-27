import type { Run } from '../../../run';
import { crowd, pace, type Beast } from '../../../../world/animals/crowd';
import type { LoopHandle } from '../../../../core/types';
import { flat, V, wrap } from '../../noise';
type P2 = { x: number; z: number };
interface Sheep {
  b: Beast;
  vx: number;
  vz: number;
  /** seconds until it lifts its head */ t: number;
  /** it goes its own way, whoever is near */ way: P2[];
  pace: number;
  done: (() => void) | null;
  /** it stands and keeps looking at him */ stares: boolean;
}
const { hypot, min, max, exp, atan2, sin, cos, sqrt, random } = Math;
/** m/s from which they scatter instead of going before him; how near he is then, and when he walks or creeps, metres */
const FAST = 3.6,
  FAR = 11,
  NEAR = 7,
  LOW = 1.05,
  /** crouched and slower than this he may be among them, m/s */ CALM = 1.7,
  /** m/s: driven, scattered */ DRIVEN = 1.35,
  WILD = 4.2;
/** Sheep that keep together, go gently before somebody who walks behind them, and scatter from somebody who runs. Nobody can hurt them. */
export class Flock {
  list: Sheep[] = [];
  /** they go before him; false: they only step aside */ shy = true;
  /** where they would like to go a little rather than elsewhere */ lean: P2 | null = null;
  /** they graze slowly towards this place, all of them */ drift: P2 | null = null;
  /** they have scattered, once in a while */ onScatter: (at: P2) => void = () => {};
  private wild = 0;
  private voice = 3;
  /** bells round their necks: louder the more of them move */ private bells: LoopHandle | null = null;
  private loud = 0;
  constructor(
    private m: Run,
    at: P2,
    n = 12,
  ) {
    const g = m.g,
      c = crowd(g);
    for (let i = 0; i < n; i++) {
      const b = c.add('sheep'),
        a = i * 2.4,
        r = 0.9 + sqrt(i) * 1.15;
      b.x = at.x + cos(a) * r;
      b.z = at.z + sin(a) * r;
      b.y = g.world.heightAt(b.x, b.z);
      b.yaw = a * 1.7;
      b.scale = 0.9 + ((i * 7) % 5) * 0.045;
      b.play('graze');
      this.list.push({ b, vx: 0, vz: 0, t: i * 0.6, way: [], pace: 1, done: null, stares: false });
    }
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.bells?.stop(0.6);
      for (const s of this.list) c.drop(s.b);
    });
  }
  get middle() {
    const p = V();
    for (const { b } of this.list) {
      p.x += b.x;
      p.z += b.z;
    }
    p.multiplyScalar(1 / this.list.length);
    p.y = this.m.g.world.heightAt(p.x, p.z);
    return p;
  }
  /** They have run apart and are not yet quiet again. */
  get scattered() {
    return this.wild > 0;
  }
  /** Low and between them: nobody sees more than one back among others. */
  get hides() {
    const P = this.m.g.player;
    return P.crouching && this.list.filter((s) => flat(s.b, P.position) < 3).length >= 3;
  }
  /** Moved at once, for checkpoints. */
  place(at: P2) {
    const c = this.middle,
      W = this.m.g.world;
    for (const s of this.list) {
      s.b.x += at.x - c.x;
      s.b.z += at.z - c.z;
      s.b.y = W.heightAt(s.b.x, s.b.z);
      s.vx = s.vz = 0;
    }
  }
  /** The nearest to a place, and from there on it goes its own way. */
  send(from: P2, way: P2[], v = 0.8) {
    const s = [...this.list].sort((a, b) => flat(a.b, from) - flat(b.b, from))[0];
    s.way = [...way];
    s.pace = v;
    return new Promise<void>((f) => (s.done = f));
  }
  /** The nearest lifts its head and keeps looking at him; false: all of them graze again. */
  stare(on: boolean) {
    const P = this.m.g.player.position;
    for (const s of this.list) s.stares = false;
    if (on) [...this.list].filter((s) => flat(s.b, P) > 1).sort((a, b) => flat(a.b, P) - flat(b.b, P))[0].stares = true;
  }
  /** Is one of them walking here? */
  over(p: P2, r = 1.6) {
    let n = 0;
    for (const s of this.list) if (flat(s.b, p) < r && hypot(s.vx, s.vz) > 0.25) n++;
    return n;
  }
  private update(dt: number) {
    if (!dt) return;
    const g = this.m.g,
      P = g.player,
      p = P.position,
      v = P.state === 'foot' ? hypot(P.velocity.x, P.velocity.z) : 0,
      c = this.middle,
      runs = v > FAST && this.list.some((s) => flat(s.b, p) < FAR),
      R = !this.shy ? 1.8 : this.wild > 0 ? FAR : P.crouching && v < CALM ? LOW : NEAR;
    this.wild -= dt;
    if (runs) {
      if (this.wild <= 0) {
        g.audio.play('sheep', { pos: c, vol: 0.9 });
        this.onScatter(c);
      }
      this.wild = 2.6;
    }
    if ((this.voice -= dt) < 0) {
      this.voice = 4 + random() * 7;
      g.audio.play('sheep', { pos: c, vol: 0.35 + random() * 0.25 });
    }
    for (const s of this.list) this.step(s, dt, p, c, R);
    const go = this.list.reduce((a, s) => a + min(1, hypot(s.vx, s.vz)), 0) / this.list.length;
    this.loud += ((this.wild > 0 ? 1.5 : 0.3 + go * 0.6) - this.loud) * (1 - exp(-2.5 * dt));
    this.bells ??= g.audio.loop('flock_bells', { pos: c, vol: 0, ref: 7 });
    this.bells.set({ pos: c, vol: this.loud });
  }
  private step(s: Sheep, dt: number, p: P2, c: P2, R: number) {
    const g = this.m.g,
      b = s.b,
      wild = this.wild > 0,
      dx = b.x - p.x,
      dz = b.z - p.z,
      d = hypot(dx, dz) || 1,
      ex = c.x - b.x,
      ez = c.z - b.z,
      e = hypot(ex, ez) || 1;
    let x = 0,
      z = 0,
      top = wild ? WILD : DRIVEN;
    const add = (X: number, Z: number, k: number) => {
      const l = hypot(X, Z) || 1;
      x += (X / l) * k;
      z += (Z / l) * k;
    };
    s.t -= dt;
    if (s.way.length) {
      const q = s.way[0];
      top = s.pace;
      add(q.x - b.x, q.z - b.z, s.pace);
      if (flat(b, q) < 0.35) s.way.shift();
      if (!s.way.length) {
        s.done?.();
        s.done = null;
      }
    } else if (d < R) {
      const f = (1 - d / R) * (wild ? 9 : 3.4);
      add(dx, dz, f);
      if (wild) /* each to another side */ add(-ex, -ez, 1.6);
      else if (R > LOW) {
        if (e > 2) add(ex, ez, f * 0.45);
        if (this.lean && this.shy) add(this.lean.x - b.x, this.lean.z - b.z, f * 0.28);
      }
    } else if (!wild && !s.stares) {
      if (e > 4.6) add(ex, ez, min(0.9, 0.3 + (e - 4.6) * 0.3));
      if (this.drift) add(this.drift.x - c.x, this.drift.z - c.z, min(0.55, flat(this.drift, c)));
    }
    if (d < 0.75) add(dx, dz, 1.4);
    for (const o of this.list)
      if (o !== s) {
        const ax = b.x - o.b.x,
          az = b.z - o.b.z,
          r = ax * ax + az * az;
        if (r < 1.1 && r > 1e-4) {
          x += (ax / r) * 0.6;
          z += (az / r) * 0.6;
        }
      }
    for (const n of g.npcs.list) {
      const r = flat(b, n.position);
      if (r < 1.7) add(b.x - n.position.x, b.z - n.position.z, (1.7 - r) * 2.4);
    }
    const w = hypot(x, z);
    if (w < 0.25) x = z = 0;
    else if (w > top) {
      x *= top / w;
      z *= top / w;
    }
    const k = 1 - exp(-(wild ? 4 : 2.6) * dt);
    s.vx += (x - s.vx) * k;
    s.vz += (z - s.vz) * k;
    const sp = hypot(s.vx, s.vz);
    if (sp > 0.06) {
      b.yaw += wrap(atan2(s.vx, s.vz) - b.yaw) * (1 - exp(-5 * dt));
      b.x += s.vx * dt;
      b.z += s.vz * dt;
    } else if (s.stares) b.yaw += wrap(atan2(-dx, -dz) - b.yaw) * (1 - exp(-2.5 * dt));
    this.stand(b, dt);
    if (s.t < 0) s.t = 5 + random() * 8;
    pace(b, crowd(g).info('sheep'), sp, s.stares || s.t < 3.2 ? 'alert' : 'graze');
  }
  /** Feet on the ground, also on a slope. */
  private stand(b: Beast, dt: number) {
    const W = this.m.g.world,
      e = 0.45,
      x = sin(b.yaw) * e,
      z = cos(b.yaw) * e;
    b.y += (W.heightAt(b.x, b.z) - b.y) * (1 - exp(-14 * dt));
    b.pitch = Math.atan((W.heightAt(b.x + x, b.z + z) - W.heightAt(b.x - x, b.z - z)) / max(0.1, 2 * e));
  }
}
