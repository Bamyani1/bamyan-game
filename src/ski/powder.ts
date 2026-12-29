/** What his skis do to the snow, seen and heard: lines behind them, spray out of a turn, a cloud when he stops or falls, and the sound of it. */
import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import { press } from '../world/tracks';
import { wrap, type Glide } from './glide';
import type { Stance } from './stance';

const V = () => new THREE.Vector3(),
  a = V(),
  clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x),
  rnd = (n: number) => (Math.random() - 0.5) * n;
/** clouds in one picture at most */ const MOST = 16;

export class Powder {
  private last = [V(), V()];
  private drawn = false;
  private owe = 0;
  private sun = 1;
  private sunT = 0;
  private loops: Partial<Record<'ski_glide' | 'ski_carve' | 'wind_high', LoopHandle>> = {};
  private vols = { ski_glide: 0, ski_carve: 0, wind_high: 0 };
  private hushed = 0;
  private beat = 0;
  /** `own`: the player, who hears the wind in his ears */ constructor(
    private g: Game,
    private own = true,
  ) {}
  private get fx() {
    return this.g.vehicles.fx;
  }
  /** One picture, after he has been posed. */
  step(dt: number, G: Glide, S: Stance, root: THREE.Object3D) {
    const { v } = G,
      flat = Math.hypot(v.x, v.z),
      on = !G.air,
      beside = Math.abs(Math.sin(wrap(G.way - G.heading))) * clamp(flat / 2),
      edge = clamp((Math.abs(G.rate) * flat) / 11);
    if ((this.sunT -= dt) < 0) {
      this.sunT = 0.5;
      this.sun = this.fx.sunAt(G.p.x, G.p.y + 0.5, G.p.z);
    }
    root.updateMatrixWorld();
    for (let i = 0; i < 2; i++) {
      const was = this.last[i],
        at = S.touch(root, i, 0, a),
        d = Math.hypot(at.x - was.x, at.z - was.z);
      if (this.drawn && on && d < 3 && d > 0.03 && at.y - this.g.world.heightAt(at.x, at.z) < 0.09) press(was.x, was.z, at.x, at.z, 0.02 + 1.2 * beside, 0.3 + 0.2 * Math.max(edge, beside));
      if (d > 0.03 || !on) was.copy(at);
    }
    this.drawn = on;
    if (S.poled === 0 || (G.push && this.beat > G.beat + 0.4) || (G.push === 'climb' && this.beat < 0.5 && G.beat >= 0.5)) {
      for (let i = 0; i < 2; i++) if (S.tip(root, i, a).y - this.g.world.heightAt(a.x, a.z) < 0.12) press(a.x, a.z, a.x + 0.04, a.z, 0.06, 0.6);
      this.g.audio.play('ski_push', { pos: G.p, vol: S.poled === 0 ? 0.35 : G.push === 'climb' ? 0.5 : 0.8 });
    }
    this.beat = G.push ? G.beat : 0;
    if (on && G.snow > 0.3) this.owe += dt * G.snow * (flat < 1.5 ? 0 : 1.2 * flat * edge ** 1.4 * 2.6 + 34 * beside * clamp(flat / 9) + G.plough * flat * 2.2 + 0.25 * flat);
    const n = Math.min(MOST, Math.floor(this.owe));
    this.owe = Math.min(this.owe - n, 1);
    for (let k = 0; k < n; k++) this.fling(G, S, root, edge, beside, flat);
    if (G.hit > 1.6) this.burst(G.p, v, clamp(G.hit / 9), Math.round(5 + G.hit * 3));
    this.hear(dt, G, edge, beside, flat);
  }
  /** One small cloud or crumb from under the edge, away from the turn. */
  private fling(G: Glide, S: Stance, root: THREE.Object3D, edge: number, beside: number, flat: number) {
    const s = beside > 0.3 ? -Math.sign(Math.sin(wrap(G.heading - G.way))) || 1 : -Math.sign(G.rate) || 1,
      hard = Math.max(edge, beside, G.plough * 0.35),
      outer = G.plough > 0.4 ? (Math.random() < 0.5 ? 0 : 1) : s > 0 ? 0 : 1,
      p = S.touch(root, outer, beside > 0.3 ? rnd(1.5) : -0.6 + Math.random() * 0.7, a),
      w = G.way,
      side = (beside > 0.3 ? 0.35 : 1) * s * (0.5 + hard * flat * 0.2) * (0.5 + Math.random()),
      on = beside > 0.3 ? 0.75 : 0.42,
      x = G.v.x * on + Math.cos(w) * side + rnd(0.8),
      z = G.v.z * on - Math.sin(w) * side + rnd(0.8),
      up = 0.35 + hard * (0.8 + flat * 0.13) * (0.4 + Math.random());
    if (Math.random() < 0.3) this.fx.puff('crumb', p.x, p.y + 0.03, p.z, x, up * 1.4, z, 0.025 + Math.random() * 0.03, 1, this.sun, p.y);
    else this.fx.puff('snow', p.x, p.y + 0.04, p.z, x, up, z, 0.1 + 0.2 * hard, 0.3 + 0.45 * hard, this.sun, p.y);
  }
  /** Snow thrown up by a landing or a fall. */
  burst(at: THREE.Vector3, v: THREE.Vector3, k: number, n: number) {
    for (let i = 0; i < n; i++) {
      const t = Math.random() * 6.28,
        r = (1 + Math.random() * 2.4) * (0.5 + k),
        x = v.x * 0.45 + Math.sin(t) * r,
        z = v.z * 0.45 + Math.cos(t) * r,
        up = (0.6 + Math.random() * 2) * (0.5 + k);
      if (i % 3) this.fx.puff('snow', at.x + rnd(0.7), at.y + 0.1, at.z + rnd(0.7), x, up, z, 0.2 + 0.3 * k, 0.9, this.sun, at.y - 0.3, 1.2);
      else this.fx.puff('crumb', at.x + rnd(0.5), at.y + 0.1, at.z + rnd(0.5), x, up * 1.5, z, 0.03 + Math.random() * 0.04, 1, this.sun, at.y - 0.3);
    }
    this.g.audio.play('ski_stop', { pos: at, vol: 0.35 + 0.6 * k });
  }
  private hear(dt: number, G: Glide, edge: number, beside: number, flat: number) {
    const on = G.air ? 0 : 1,
      fast = clamp(flat / 17),
      hard = Math.max(edge * 0.85, beside, G.plough * 0.7);
    this.loop('ski_glide', on * clamp(flat / 2) * (0.1 + 0.55 * fast) * (1 - 0.4 * hard), 0.82 + 0.4 * fast, G.p, dt);
    this.loop('ski_carve', on * clamp(flat / 3) * hard * (0.35 + 0.65 * fast), 0.86 + 0.22 * fast, G.p, dt);
    if (this.own) this.loop('wind_high', 0.75 * clamp((flat - 6) / 22) ** 1.4, 0.95 + 0.25 * fast, undefined, dt);
    this.hushed -= dt;
    if (beside > 0.55 && flat > 5 && on && this.hushed < 0) {
      this.hushed = 1.4;
      this.g.audio.play('ski_stop', { pos: G.p, vol: 0.4 + 0.5 * fast });
    }
  }
  private loop(k: keyof Powder['vols'], to: number, rate: number, pos: THREE.Vector3 | undefined, dt: number) {
    const v = (this.vols[k] += (to - this.vols[k]) * (1 - Math.exp(-(to > this.vols[k] ? 14 : 8) * dt)));
    if (v < 0.01) {
      this.loops[k]?.stop(0.15);
      delete this.loops[k];
    } else if (this.loops[k]) this.loops[k]!.set({ vol: v, rate, pos });
    else this.loops[k] = this.g.audio.loop(k, { vol: v, rate, pos, ref: 4 });
  }
  quiet() {
    for (const k of Object.keys(this.loops) as (keyof Powder['vols'])[]) this.loops[k]?.stop(0.25);
    this.loops = {};
    this.vols = { ski_glide: 0, ski_carve: 0, wind_high: 0 };
    this.drawn = false;
    this.owe = 0;
  }
}
