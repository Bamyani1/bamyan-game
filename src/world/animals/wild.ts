import type * as THREE from 'three';
import type { Game } from '../../core/types';
import { elements } from '../../combat/elements';
import { heard, passing } from './chase';
import type { Clip } from './clips';
import { pace, type Beast, type Crowd } from './crowd';
/** The wild animals that live around Bamyan and Band-e Amir: a fox at dusk and dawn, Afghan pikas among stones and at the edges of fields, and, seldom and far up, a few ibex rams.
 *  They go by the shape of the land alone, so they are wherever the land suits them. None of them ever lets anyone come near. Sources: docs/credits. */
interface Host {
  g: Game;
  c: Crowd;
  readonly hour: number;
  fresh: number;
  busy(x: number, z: number, r: number): boolean;
  hidden(x: number, z: number, r: number, near?: number): boolean;
  seat(b: Beast, dt: number, len?: number): void;
}
interface Mind {
  b: Beast;
  v: number;
  want: number;
  t: number;
  still: Clip;
  sx: number;
  sz: number;
}
const TAU = Math.PI * 2,
  R = Math.random,
  turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
  mind = (b: Beast, still: Clip): Mind => ({ b, v: 0, want: 0, t: R() * 6, still, sx: 0, sz: 0 });
export class Wild {
  private fox: Mind | null = null;
  private rams: Mind[] = [];
  private band = { x: 0, z: 0, t: 0, flee: 0, quiet: 60 };
  private pikas: (Mind & { hx: number; hz: number; gone: number })[] = [];
  private scan = 0;
  constructor(private z: Host) {}
  private step(m: Mind, yaw: number, want: number, dt: number, quick: number) {
    const b = m.b;
    m.v += (want - m.v) * (1 - Math.exp(-quick * dt));
    if (want === 0 && m.v < 0.05 * b.scale) m.v = 0;
    if (m.v > 0) {
      b.yaw += clamp(turn(yaw - b.yaw), -quick * dt, quick * dt);
      b.x += Math.sin(b.yaw) * m.v * dt;
      b.z += Math.cos(b.yaw) * m.v * dt;
    }
  }
  /** Turns its head to the player. */
  private stare(b: Beast, P: THREE.Vector3) {
    b.lookTo = clamp(turn(Math.atan2(P.x - b.x, P.z - b.z) - b.yaw), -1, 1);
  }
  update(dt: number, P: THREE.Vector3) {
    const hr = this.z.hour;
    if ((this.scan -= dt) < 0) {
      this.scan = 1.5;
      this.look(P, hr);
    }
    this.vixen(dt, P, hr);
    this.ibex(dt, P, hr);
    for (const p of [...this.pikas]) this.pika(p, dt, P);
  }
  private get snow() {
    return (this.z.g.sky as unknown as { lie?: number }).lie ?? 0;
  }
  /** Looks for places that suit them. */
  private look(P: THREE.Vector3, hr: number) {
    const Z = this.z,
      w = Z.g.world,
      c = Z.c;
    if (hr > 7 && hr < 18 && this.snow < 0.3)
      for (let i = 0; i < 6 && this.pikas.length < 3; i++) {
        const a = R() * TAU,
          r = 13 + R() * 26,
          x = P.x + Math.sin(a) * r,
          z = P.z + Math.cos(a) * r,
          s = w.slopeAt(x, z),
          f = w.fieldAt(x, z);
        if (
          w.urbanAt(x, z) > 0.3 ||
          w.wetAt(x, z) > 0.12 ||
          w.roadAt(x, z) > 0.05 ||
          s > 0.9 ||
          !((s > 0.28 && f < 0.1) || (f > 0.08 && f < 0.4 && s > 0.04)) ||
          Z.busy(x, z, 0.4) ||
          R() > 0.22 ||
          !Z.hidden(x, z, 0.5, 26)
        )
          continue;
        const b = c.add('pika');
        b.scale = 0.21 + R() * 0.03;
        b.x = x;
        b.z = z;
        b.yaw = R() * TAU;
        Z.seat(b, 0, 0.06);
        this.pikas.push({ ...mind(b, 'idle'), hx: x, hz: z, gone: 0 });
      }
    if (!this.fox && ((hr > 18.4 && hr < 20.7) || (hr > 4.4 && hr < 6)) && R() < 0.07) {
      const a = R() * TAU,
        x = P.x + Math.cos(a) * 80,
        z = P.z + Math.sin(a) * 80;
      if (w.urbanAt(x, z) < 0.15 && w.wetAt(x, z) < 0.3 && w.slopeAt(x, z) < 0.5 && !Z.busy(x, z, 2) && Z.hidden(x, z, 1)) {
        const b = c.add('fox');
        b.x = x;
        b.z = z;
        b.yaw = a + Math.PI / 2;
        this.fox = mind(b, 'alert');
        Z.seat(b, 0, 0.2);
      }
    }
    const B = this.band;
    B.quiet -= 1.5;
    if (this.rams.length || B.quiet > 0 || !((hr > 5 && hr < 10.5) || (hr > 15.5 && hr < 19.5))) return;
    for (let i = 0; i < 5; i++) {
      const a = R() * TAU,
        r = 170 + R() * 190,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r,
        s = w.slopeAt(x, z);
      if (s < 0.42 || s > 1.05 || w.heightAt(x, z) < P.y + 22 || w.fieldAt(x, z) > 0.05 || w.wetAt(x, z) > 0.05) continue;
      let far = true;
      for (let k = 0; k < 8 && far; k++) far = w.urbanAt(x + Math.cos(k * 0.785) * 110, z + Math.sin(k * 0.785) * 110) < 0.06 && !w.nearestRoad(x, z, 60);
      if (!far || R() > 0.3 || (Z.fresh <= 0 && !Z.hidden(x, z, 14, 100))) continue;
      const n = 3 + Math.floor(R() * 4);
      B.x = x;
      B.z = z;
      B.t = 20 + R() * 30;
      B.flee = 0;
      for (let k = 0; k < n; k++) {
        const m = mind(c.add('ibex'), 'graze'),
          b = m.b;
        m.sx = (R() - 0.5) * 11;
        m.sz = (R() - 0.5) * 11;
        b.scale = 0.86 + R() * 0.2;
        b.x = x + m.sx;
        b.z = z + m.sz;
        b.yaw = R() * TAU;
        Z.seat(b, 0);
        this.rams.push(m);
      }
      return;
    }
  }
  /** Trots along with the nose low, stops to listen, and is off when anyone comes near. */
  private vixen(dt: number, P: THREE.Vector3, hr: number) {
    const m = this.fox;
    if (!m) return;
    const Z = this.z,
      b = m.b,
      d = Math.hypot(b.x - P.x, b.z - P.z);
    if (d > 170 || (hr > 6.3 && hr < 18.2 && Z.hidden(b.x, b.z, 1))) {
      Z.c.drop(b);
      this.fox = null;
      return;
    }
    if ((m.t -= dt) < 0) {
      const r = R();
      m.t = 3 + R() * 7;
      m.want = r < 0.38 ? 0 : r < 0.6 ? 0.7 : 1.9;
      m.still = r < 0.12 ? 'graze' : r < 0.2 ? 'sit' : 'alert';
      m.sx = b.yaw + (R() - 0.5) * 1.1;
    }
    let yaw = m.sx,
      want = m.want,
      q = 2.5;
    if (d < 45 * elements(Z.g).scent(P, b) || heard(Z.g, b.x, b.z, 90) < 3) {
      yaw = Math.atan2(b.x - P.x, b.z - P.z);
      want = 6;
      q = 5;
      m.sx = yaw;
    } else if (d < 75 && want === 0) {
      m.still = 'alert';
      this.stare(b, P);
    } else b.lookTo = 0;
    if (Z.busy(b.x + Math.sin(b.yaw), b.z + Math.cos(b.yaw), 0.4)) {
      m.sx = b.yaw + 0.9;
      yaw = b.yaw + 1.4;
    }
    this.step(m, yaw, want, dt, q);
    pace(b, Z.c.info('fox'), m.v, m.still);
    Z.seat(b, dt, 0.2);
  }
  /** Rams keep together on the steep ground. They stand and stare at 190 metres, and are off uphill long before anyone reaches them. */
  private ibex(dt: number, P: THREE.Vector3, hr: number) {
    if (!this.rams.length) return;
    const Z = this.z,
      w = Z.g.world,
      B = this.band,
      d = Math.hypot(B.x - P.x, B.z - P.z);
    if (d > 520 || ((B.flee > 9 || hr > 20.5 || d > 420) && this.rams.every((m) => Z.hidden(m.b.x, m.b.z, 2, 60)))) {
      for (const m of this.rams) Z.c.drop(m.b);
      this.rams = [];
      B.quiet = 240 + R() * 300;
      return;
    }
    /* they smell him with the wind long before; against it he comes nearer */ const off = d < 125 * elements(Z.g).scent(P, B) || B.flee > 0 || heard(Z.g, B.x, B.z, 260) < 2 || !!passing(Z.g, B.x, B.z, 110, 3),
      eye = !off && d < 190;
    if (off) {
      B.flee += dt;
      const a0 = Math.atan2(B.x - P.x, B.z - P.z);
      let best = a0,
        bh = -1e9;
      for (let k = -3; k <= 3; k++) {
        const a = a0 + k * 0.33,
          x = B.x + Math.sin(a) * 14,
          z = B.z + Math.cos(a) * 14,
          s = w.slopeAt(x, z),
          h = w.heightAt(x, z) - Math.abs(k) * 0.8 - (s > 1.2 ? 30 : 0) - w.urbanAt(x, z) * 60;
        if (h > bh) {
          bh = h;
          best = a;
        }
      }
      const v = 4.6;
      B.x += Math.sin(best) * v * dt;
      B.z += Math.cos(best) * v * dt;
      if (d > 330) B.flee = Math.max(0, B.flee - dt * 3);
    } else if ((B.t -= dt) < 0) {
      B.t = 25 + R() * 40;
      for (let i = 0; i < 8; i++) {
        const a = R() * TAU,
          x = B.x + Math.cos(a) * 12,
          z = B.z + Math.sin(a) * 12,
          s = w.slopeAt(x, z);
        if (s > 0.3 && s < 1.05 && w.urbanAt(x, z) < 0.05) {
          B.x = x;
          B.z = z;
          break;
        }
      }
    }
    for (const m of this.rams) {
      const b = m.b,
        dx = B.x + m.sx - b.x,
        dz = B.z + m.sz - b.z,
        l = Math.hypot(dx, dz);
      if ((m.t -= dt) < 0) {
        m.t = 8 + R() * 18;
        const r = R();
        m.still = r < 0.68 ? 'graze' : r < 0.82 ? 'chew' : r < 0.93 ? 'alert' : 'lie';
        if (!off) {
          m.sx = (R() - 0.5) * 11;
          m.sz = (R() - 0.5) * 11;
        }
      }
      this.step(m, Math.atan2(dx, dz), l < 1.3 ? 0 : off ? clamp(l * 1.2, 2.5, 6.8) : eye ? 0 : 0.7, dt, off ? 4 : 1.6);
      pace(b, Z.c.info('ibex'), m.v, eye || off ? 'alert' : m.still);
      if (eye) this.stare(b, P);
      else b.lookTo = 0;
      Z.seat(b, dt);
    }
  }
  /** Sits by its hole, nibbles, darts a little way and back. It is down the hole before anyone is close. */
  private pika(m: Mind & { hx: number; hz: number; gone: number }, dt: number, P: THREE.Vector3) {
    const Z = this.z,
      b = m.b,
      d = Math.hypot(b.x - P.x, b.z - P.z),
      hx = m.hx - b.x,
      hz = m.hz - b.z,
      hl = Math.hypot(hx, hz),
      drop = () => {
        Z.c.drop(b);
        this.pikas.splice(this.pikas.indexOf(m), 1);
      };
    if (d > 62) return drop();
    if (m.gone > 0) {
      m.gone += dt;
      if (m.gone > 0.3) {
        b.show = false;
        if (m.gone > 45 || d > 45) drop();
        return;
      }
      b.y -= dt * 0.7;
      b.pitch = -0.6;
      return;
    }
    let want = 0,
      yaw = b.yaw;
    if (d < 8 || heard(Z.g, b.x, b.z, 40) < 1.5) {
      if (hl < 0.22) {
        m.gone = 0.01;
        return;
      }
      want = 2.6;
      yaw = Math.atan2(hx, hz);
    } else {
      if ((m.t -= dt) < 0) {
        const r = R();
        m.t = r < 0.4 ? 0.35 + R() * 0.5 : 2 + R() * 6;
        m.want = r < 0.4 ? 1.7 : 0;
        m.still = r < 0.7 ? 'graze' : r < 0.88 ? 'idle' : 'alert';
        m.sx = hl > 1.8 ? Math.atan2(hx, hz) + (R() - 0.5) * 0.6 : R() * TAU;
      }
      want = m.want;
      yaw = m.sx;
    }
    this.step(m, yaw, want, dt, 12);
    pace(b, Z.c.info('pika'), m.v, d < 14 ? 'alert' : m.still);
    b.lookTo = 0;
    Z.seat(b, dt, 0.06);
  }
}
