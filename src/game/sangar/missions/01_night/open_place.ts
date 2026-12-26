import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { flat, V } from '../../noise';
import { radio } from '../../props';
import { LAMP as LIGHT } from './place';
/** The light on the bridge comes to rest for some seconds on the near bank, away from the crossing beside it. */
export const LAMP = { ...LIGHT, swing: -0.62, away: 7 };
/** Beside the bridge: where he waits, and where he comes out on the other side. */
export const UNDER = { x: -253, z: -109 },
  OVER = { x: -243, z: -99 };
/** The quarters of the valley, from the furthest to the nearest: middle, half the width and depth, how many lamps. */
const QUARTERS: [number, number, number, number, number][] = [
  [140, -205, 120, 55, 50],
  [-60, -165, 90, 60, 60],
  [-150, 150, 130, 70, 44],
  [-230, -40, 120, 60, 44],
  [-400, -330, 90, 110, 46],
];
/** The road from the high plain in the south down into the valley, over the bridge and into the bazaar. */
const DOWNHILL: [number, number][] = [
  [-271, 203],
  [-264, 158],
  [-257, 128],
  [-228, 94],
  [-205, 74],
  [-193, 48],
  [-196, 18],
  [-225, 8],
  [-265, 8],
  [-292, -15],
  [-296, -45],
  [-278, -78],
  [-232, -76],
  [-157, -129],
  [-69, -190],
  [20, -209],
];
/** The lights of the whole valley as he sees them from his yard: they go out quarter by quarter, and then theirs come down from the plain in the south. Small points of light, no cars. */
export class Valley {
  private glow: Glow;
  private spots: { p: ReturnType<typeof V>; q: number; k: number; off: number }[] = [];
  private road: [number, number, number][] = [];
  private t = 0;
  private outs = 0;
  /** metres the first pair of headlights has come, or none yet */ private come = -1;
  /** 0..1, all of it */ k = 1;
  constructor(private m: Run) {
    const g = m.g;
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    QUARTERS.forEach(([x, z, w, d, n], q) => {
      for (let i = 0; i < n; i++) {
        const X = x + (r() * 2 - 1) * w,
          Z = z + (r() * 2 - 1) * d;
        this.spots.push({ p: V(X, g.world.heightAt(X, Z) + 2.5 + r() * 3, Z), q, k: 0.5 + r() * 0.5, off: r() * 0.7 });
      }
    });
    const line = DOWNHILL;
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x1, z1] = line[i],
        n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let j = 0; j < n; j++) this.road.push([x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n, Math.atan2(x1 - x0, z1 - z0)]);
    }
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.clear());
  }
  private gone = false;
  clear() {
    if (this.gone) return;
    this.gone = true;
    this.glow.mesh.removeFromParent();
    this.glow.mesh.geometry.dispose();
  }
  /** The next quarter goes dark. */
  out() {
    this.outs++;
    this.t = 0;
    this.m.g.sky.power = [1, 0.62, 0.42, 0.26, 0.12, 0][Math.min(5, this.outs)];
  }
  /** Their headlights come over the edge into the dark valley. */
  start(from = 0) {
    this.come = from;
  }
  private update(dt: number) {
    if (this.gone) return;
    const l = this.glow,
      c = this.m.g.camera.position;
    this.t += dt;
    if (this.come >= 0) this.come += dt * 24;
    l.begin();
    if (this.k > 0.01) {
      for (const s of this.spots) {
        if (s.q < this.outs - 1 || (s.q === this.outs - 1 && this.t > s.off)) continue;
        const d = flat(s.p, c);
        l.flash(s.p, 0.35 + d * 0.0013, TONES.lamp, s.k * this.k);
        l.flash(s.p, 1.4 + d * 0.007, TONES.lamp, 0.12 * s.k * this.k);
      }
      if (this.come >= 0)
        for (let i = 0; i < 14; i++) {
          const q = this.road[Math.floor((this.come - i * 21) / 2)];
          if (!q) continue;
          const y = this.m.g.world.heightAt(q[0], q[1]) + 1.1,
            p = V(q[0], y, q[1]),
            d = flat(p, c);
          l.field(q[0], q[1], q[2], 0.4, 26, TONES.beam, 0.5 * this.k, true);
          for (const w of [-1, 1]) {
            const u = V(q[0] + Math.cos(q[2]) * w, y, q[1] - Math.sin(q[2]) * w);
            l.cone(u, q[2], 0.03, 18, 0.2, TONES.beam, 0.12 * this.k);
            l.flash(u, 0.3 + d * 0.0019, TONES.beam, 1.6 * this.k);
          }
          l.flash(p, 1.5 + d * 0.008, TONES.beam, 0.16 * this.k);
        }
    }
    l.end();
  }
}
/** The small radio by the lamp plays until the voice comes. */
export class YardRadio {
  private el = new Audio();
  constructor(
    private m: Run,
    public p: ReturnType<typeof V>,
  ) {
    const g = m.g,
      o = radio(),
      l = lamp(true);
    o.scale.setScalar(1.7);
    o.position.copy(p);
    l.position.copy(p).add(V(0.45, 0, 0.12));
    for (const q of [o, l]) {
      g.scene.add(q);
      g.engine.adopt(q);
      m.after(() => q.removeFromParent());
    }
    this.el.src = g.assets.base + 'audio/dambura.m4a';
    this.el.loop = true;
    this.el.volume = 0;
    void this.el.play().catch(() => {});
    m.each(() => {
      if (!this.el.paused) this.el.volume = Math.min(1, (0.5 * g.settings.master * g.settings.sfx) / (1 + g.player.position.distanceTo(p) * 0.25));
    }, true);
    m.on('game:pause', ({ on }) => (on || this.off ? this.el.pause() : void this.el.play().catch(() => {})));
    m.after(() => this.stop(false));
  }
  private off = false;
  stop(heard = true) {
    this.off = true;
    this.el.pause();
    if (heard) this.m.g.audio.play('radio_off', { pos: this.p, vol: 1 });
  }
}
