import type { Run } from '../../../run';
import { crowd, pace, type Beast } from '../../../../world/animals/crowd';
import { flat, V, wrap } from '../../noise';
interface Sheep {
  b: Beast;
  vx: number;
  vz: number;
  t: number;
}
type P2 = { x: number; z: number };
/** Sheep that keep together and walk away from whoever comes near. Nobody can hurt them. */
export class Flock {
  list: Sheep[] = [];
  /** they run from him; false: they only step aside */ shy = true;
  private shout = 0;
  private voice = 3;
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
        r = 0.9 + Math.sqrt(i) * 1.15;
      b.x = at.x + Math.cos(a) * r;
      b.z = at.z + Math.sin(a) * r;
      b.y = g.world.heightAt(b.x, b.z);
      b.yaw = a * 1.7;
      b.scale = 0.9 + ((i * 7) % 5) * 0.045;
      b.play('graze');
      this.list.push({ b, vx: 0, vz: 0, t: i * 0.6 });
    }
    m.each((dt) => this.update(dt), true);
    m.after(() => {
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
  /** Hey! For a moment they run further. */
  call() {
    if (this.shout > 0) return false;
    this.shout = 1.6;
    const g = this.m.g;
    void g.player.play('wave', { upper: true });
    g.audio.play('sheep', { pos: this.middle, vol: 0.8 });
    return true;
  }
  /** Moved at once, for scenes and checkpoints. */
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
  /** Where the flock leans to while it walks: the player's work goes a little easier. */ lean: P2 | null = null;
  private update(dt: number) {
    if (!dt) return;
    const g = this.m.g,
      W = g.world,
      P = g.player.position,
      info = crowd(g).info('sheep'),
      c = this.middle,
      R = !this.shy ? 1.8 : this.shout > 0 ? 14 : 8.5;
    this.shout -= dt;
    if ((this.voice -= dt) < 0) {
      this.voice = 4 + Math.random() * 7;
      g.audio.play('sheep', { pos: c, vol: 0.35 + Math.random() * 0.25 });
    }
    for (const s of this.list) {
      const b = s.b,
        dx = b.x - P.x,
        dz = b.z - P.z,
        d = Math.hypot(dx, dz) || 1;
      let x = 0,
        z = 0;
      s.t -= dt;
      if (d < R) {
        const f = (1 - d / R) * (this.shout > 0 ? 6 : 5),
          e = Math.hypot(b.x - c.x, b.z - c.z);
        x += (dx / d) * f;
        z += (dz / d) * f;
        if (e > 2) {
          x += ((c.x - b.x) / e) * f * 0.5;
          z += ((c.z - b.z) / e) * f * 0.5;
        }
        if (this.lean && this.shy) {
          const q = Math.hypot(this.lean.x - b.x, this.lean.z - b.z) || 1,
            k = f * 0.55;
          x += ((this.lean.x - b.x) / q) * k;
          z += ((this.lean.z - b.z) / q) * k;
        }
      } else {
        const e = Math.hypot(b.x - c.x, b.z - c.z);
        if (e > 5.5) {
          x = ((c.x - b.x) / e) * 0.9;
          z = ((c.z - b.z) / e) * 0.9;
        }
      }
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
        const ax = b.x - n.position.x,
          az = b.z - n.position.z,
          r = Math.hypot(ax, az);
        if (r < 2.4 && r > 0.01) {
          x += (ax / r) * (2.4 - r) * 2;
          z += (az / r) * (2.4 - r) * 2;
        }
      }
      let v = Math.hypot(x, z);
      if (v < 0.4) x = z = v = 0;
      if (v > 3.1) {
        x *= 3.1 / v;
        z *= 3.1 / v;
      }
      const k = 1 - Math.exp(-3.2 * dt);
      s.vx += (x - s.vx) * k;
      s.vz += (z - s.vz) * k;
      const sp = Math.hypot(s.vx, s.vz);
      if (sp > 0.06) {
        b.yaw += wrap(Math.atan2(s.vx, s.vz) - b.yaw) * (1 - Math.exp(-6 * dt));
        b.x += s.vx * dt;
        b.z += s.vz * dt;
      }
      b.y += (W.heightAt(b.x, b.z) - b.y) * (1 - Math.exp(-14 * dt));
      const e = 0.45;
      b.pitch = Math.atan(
        (W.heightAt(b.x + Math.sin(b.yaw) * e, b.z + Math.cos(b.yaw) * e) - W.heightAt(b.x - Math.sin(b.yaw) * e, b.z - Math.cos(b.yaw) * e)) / (2 * e),
      );
      if (s.t < 0) s.t = 5 + Math.random() * 8;
      pace(b, info, sp, s.t > 3.2 ? 'graze' : 'alert');
    }
  }
  /** Is one of them walking here? */
  over(p: P2, r = 1.6) {
    let n = 0;
    for (const s of this.list) if (flat(s.b, p) < r && Math.hypot(s.vx, s.vz) > 0.25) n++;
    return n;
  }
}
