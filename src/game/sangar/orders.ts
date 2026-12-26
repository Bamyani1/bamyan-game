import * as THREE from 'three';
import { G, SOLID } from '../../core/physics';
import type { Run } from '../run';
import { TONES, type Glow } from './glow';
import type { Squad } from './guards';
import type { Lights } from './lights';
import { flat, V, type Noise } from './noise';
import { pebble } from './props';
import { NOTE } from './missions/02_latif/words';
type V3 = THREE.Vector3;
export type Order = 'noise' | 'dark' | 'stone';
const REST: Record<Order, number> = { noise: 24, dark: 55, stone: 2.2 },
  DARK = 14,
  FAR = 24,
  LOUD = 15;
/** Arm signs, because a voice would be heard: the tinsmith sees him from his door, and his friend from the roof. The stone he throws himself. */
export class Orders {
  cool: Record<Order, number> = { noise: 0, dark: 0, stone: 0 };
  darkT = 0;
  aiming = false;
  used = 0;
  private stones: { o: THREE.Mesh; a: V3; b: V3; t: number; T: number }[] = [];
  private to = V();
  private good = false;
  private rings: { x: number; z: number; y: number; t: number }[] = [];
  private dir = V();
  constructor(
    private m: Run,
    private noise: Noise,
    private squad: Squad,
    private lights: Lights,
    /** where his friend sits */ private mate: () => V3 | null,
  ) {
    m.after(() => {
      (m.g.world as { blackout?: boolean }).blackout = false;
      for (const s of this.stones) s.o.removeFromParent();
    });
  }
  /** Why an order cannot be given just now, or nothing. */
  no(o: Order): string | null {
    const p = this.m.g.player.position;
    if (this.cool[o] > 0) return 'wait';
    if (o === 'noise') {
      const s = this.noise.get('hammer');
      return !s || flat(p, s.plan.at) > 95 ? 'too far' : null;
    }
    if (o === 'dark') {
      const r = this.mate();
      return !r || flat(p, r) > 115 ? 'too far' : null;
    }
    return null;
  }
  rest(o: Order) {
    return this.cool[o] <= 0 ? 0 : this.cool[o] / REST[o];
  }
  give(o: Order) {
    const g = this.m.g;
    if (this.no(o)) {
      if (this.no(o) === 'too far') g.ui.toast(...(o === 'noise' ? NOTE.far : NOTE.roofFar));
      g.audio.play('ui_hover', { vol: 0.5 });
      return false;
    }
    this.cool[o] = REST[o];
    this.used++;
    if (o !== 'stone') void g.player.play('point', { upper: true });
    if (o === 'noise') this.noise.get('hammer')!.begin(0.9);
    if (o === 'dark') {
      this.darkT = DARK;
      (g.world as { blackout?: boolean }).blackout = true;
      g.audio.play('power_off', { pos: g.player.position });
    }
    return true;
  }
  private look() {
    const g = this.m.g,
      c = g.camera,
      P = g.player.position,
      d = this.dir;
    c.getWorldDirection(d);
    const h = g.physics.raycast(c.position, d, 60, SOLID | G.PROP);
    const t = this.to;
    if (h) t.copy(h.point).addScaledVector(h.normal, 0.05);
    else t.copy(c.position).addScaledVector(d, 34);
    const l = flat(t, P);
    if (l > FAR) {
      t.x = P.x + ((t.x - P.x) * FAR) / l;
      t.z = P.z + ((t.z - P.z) * FAR) / l;
    }
    t.y = g.world.floorAt(t.x, t.z, Math.max(P.y, t.y) + 1.2);
    this.good = l > 2;
  }
  update(dt: number, free: boolean) {
    const g = this.m.g,
      i = g.input;
    for (const k of ['noise', 'dark', 'stone'] as const) this.cool[k] = Math.max(0, this.cool[k] - dt);
    if (this.darkT > 0 && (this.darkT -= dt) <= 0) {
      (g.world as { blackout?: boolean }).blackout = false;
      g.audio.play('power_on', { pos: g.player.position });
    }
    this.squad.gloom += ((this.darkT > 0 ? 0.48 : 1) - this.squad.gloom) * Math.min(1, dt * 4);
    if (free) {
      if (i.pressed('Digit1')) this.give('noise');
      if (i.pressed('Digit2')) this.give('dark');
      if (i.pressed('Digit3') && !this.no('stone')) this.aiming = true;
      if (this.aiming) {
        this.look();
        if (i.released('Digit3') || !i.down('Digit3')) {
          this.aiming = false;
          if (this.good && this.give('stone')) this.toss();
        }
      }
    } else this.aiming = false;
    for (const s of this.stones) {
      s.t += dt;
      const u = Math.min(1, s.t / s.T);
      s.o.position.lerpVectors(s.a, s.b, u);
      s.o.position.y += Math.sin(u * Math.PI) * (1 + flat(s.a, s.b) * 0.16);
      s.o.rotation.x += dt * 11;
      if (u >= 1 && s.o.parent && s.t - dt < s.T) this.fell(s.b);
      if (s.t > s.T + 6) s.o.removeFromParent();
    }
    this.stones = this.stones.filter((s) => s.o.parent);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 1.1);
  }
  private toss() {
    const g = this.m.g,
      P = g.player,
      o = pebble(),
      a = P.position.clone();
    a.y += 1.6;
    void P.play('punch_r', { upper: true, speed: 0.9 });
    g.audio.play('swing', { vol: 0.5 });
    g.scene.add(o);
    g.engine.adopt(o);
    o.position.copy(a);
    this.stones.push({ o, a, b: this.to.clone(), t: 0, T: 0.45 + flat(a, this.to) * 0.032 });
  }
  /** Where it falls something was heard: the men near it go there, and the searchlights turn away from him. */
  private fell(p: V3) {
    this.m.g.audio.play('stone', { pos: p });
    this.rings.push({ x: p.x, y: p.y, z: p.z, t: 0 });
    this.squad.rouse(p, LOUD + 3);
    this.lights.turn(p, REACHED, 6);
  }
  draw(l: Glow) {
    if (this.aiming && this.good) {
      l.ring(this.to.x, this.to.z, LOUD, 0.5, TONES.mine, 0.5, this.to.y);
      l.ring(this.to.x, this.to.z, 0.35, 0.3, TONES.mine, 1.2, this.to.y);
    }
    for (const r of this.rings) {
      const u = r.t / 1.1;
      l.ring(r.x, r.z, LOUD * Math.sqrt(u), 1.1, TONES.heard, (1 - u) * 0.9, r.y);
    }
  }
}
const REACHED = 60;
