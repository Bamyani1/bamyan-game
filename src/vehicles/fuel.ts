import { digits, type Pair } from '../core/read';
import { here } from '../city';
import { pumps } from '../world/town/street/station_plan';
import * as THREE from 'three';
import type { Car, Ctx } from './car';
/** Petrol and diesel. A full tank lasts about three quarters of an hour at the wheel, far less than in life, so that filling up now and then is part of owning a car. Nobody is left standing: on the last fumes the engine still pulls at a crawl, and while a mission runs the tank never falls below a reserve. */
/** Kilometres on a full tank. */ const RANGE = 42,
  RESERVE = 0.15,
  LOW = 0.12;
/** Afghani for a full tank, in the money of the game. */
const price = (c: Car) => (c.spec.bike ? 60 : c.spec.mass > 6000 ? 480 : c.spec.mass > 2600 ? 360 : c.spec.mass > 1300 ? 240 : c.spec.mass < 600 ? 90 : 180);
/** Fuel stations: the anchors pump_0, pump_1 ... of the town, in the middle between the pumps, and in a city of tiles every pump of its stations. */
export class Tank {
  pumps: { x: number; y?: number; z: number }[] = [];
  private warned = false;
  private goal = 0;
  private at = new THREE.Vector3();
  private here: { x: number; z: number } | null = null;
  private wait = 0;
  constructor(private x: Ctx) {
    const g = x.g;
    for (let i = 0; g.world.anchors.has('pump_' + i); i++) this.pumps.push(g.world.anchors.get('pump_' + i)!);
    for (const s of here.stations ?? [])
      for (const [a, b] of pumps(s.l, s.w)) this.pumps.push({ x: s.x + Math.cos(s.turn) * a - Math.sin(s.turn) * b, z: s.z + Math.sin(s.turn) * a + Math.cos(s.turn) * b });
    const self = this;
    g.interact.add({
      id: 'pump',
      r: 12,
      priority: 3,
      get label() {
        return self.offer();
      },
      pos: () => {
        const c = x.player;
        return c ? this.at.copy(c.position) : this.at;
      },
      enabled: () => !!this.here && !this.goal && this.wait <= 0,
      run: () => this.fill(),
    });
  }
  private cost(c: Car) {
    return Math.max(5, Math.round(((1 - c.fuel) * price(c)) / 5) * 5);
  }
  private money() {
    return this.x.g.missions?.money ?? 0;
  }
  private offer(): Pair {
    const c = this.x.player;
    if (!c) return ['', ''];
    const n = this.cost(c),
      m = this.money();
    return m >= n
      ? [`Fill the tank for ${n} afghani`, `تانکی را پر کن، ${digits(n)} افغانی`]
      : m >= 5
        ? [`Fuel for ${m} afghani`, `تیل به ${digits(m)} افغانی`]
        : ['Fuel (no money)', 'تیل (پیسه نیست)'];
  }
  private fill() {
    const g = this.x.g,
      c = this.x.player;
    if (!c) return;
    const full = this.cost(c),
      n = Math.min(full, Math.floor(this.money())),
      life = (g.missions as unknown as { life?: { spend(n: number): boolean } }).life;
    if (n < 5 || !life?.spend(n)) {
      g.ui.toast(['No money', 'پیسه نیست'], ['You need money to buy fuel.', 'برای تیل پیسه کار داری.']);
      this.wait = 3;
      return;
    }
    this.goal = Math.min(1, c.fuel + ((1 - c.fuel) * n) / full);
    g.audio.play('ui_pay');
  }
  update(dt: number) {
    const c = this.x.player;
    if (this.wait > 0) this.wait -= dt;
    if (!c || c.mute || c.dead) {
      this.here = null;
      this.goal = 0;
      this.warned = false;
      return;
    }
    if (dt <= 0) return;
    const P = c.position,
      V = Math.abs(c.speed);
    this.here = null;
    if (V < 0.6 && c.fuel < 0.97) for (const p of this.pumps) if (Math.hypot(P.x - p.x, P.z - p.z) < 7.5 && Math.abs(P.y - (p.y ?? P.y)) < 3) this.here = p;
    if (this.goal) {
      /* he has paid: driving off early only saves the wait */ c.fuel = V > 1 ? this.goal : Math.min(this.goal, c.fuel + dt * 0.22);
      if (c.fuel >= this.goal - 1e-4) {
        if (this.goal > 0.95) this.x.g.ui.toast(['Tank full', 'تانکی پر است']);
        this.goal = 0;
        this.warned = false;
      }
      return;
    }
    const m = this.x.g.missions?.active,
      floor = m && m !== 'free' ? RESERVE : 0,
      use = ((V * (0.7 + 0.6 * Math.max(0, c.throttle))) / (RANGE * 1000) + 0.00004) * dt;
    c.fuel = Math.max(floor, c.fuel - use); /* also lifts a tank that was nearly empty when the mission began */
    if (c.fuel < LOW && !this.warned) {
      this.warned = true;
      this.x.g.ui.toast(['Low on fuel', 'تیل کم است'], ['The fuel stations are on the map', 'تانک‌های تیل در نقشه است']);
    }
  }
}
