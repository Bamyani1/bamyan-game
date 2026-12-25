import type { Run } from '../../../run';
import type { Prey } from '../../../team/wolf';
import { Glow } from '../../glow';
import { Squad } from '../../guards';
import { Hud } from '../../hud';
import { Lights } from '../../lights';
import { Noise } from '../../noise';
import { Orders } from '../../orders';
import { Rifle } from '../../rifle';
/** Stand-in until src/combat is here: the guards and the rifle of Latif's Roof, in thick dust. They see a few metres and come after what they hear. */
export class Patrol {
  squad: Squad; private noise: Noise; on = false; private rifle: Rifle; private glow: Glow; private hud: Hud; private orders: Orders; private lights: Lights; private calm = 0; private hp = 100; onFound: () => void = () => {};
  constructor(private m: Run, ways: { x: number; z: number; wait?: number }[][]) {
    const g = m.g; this.noise = new Noise(g); const S = (this.squad = new Squad(m, this.noise)); S.gloom = 0.3; S.most = 1; S.reach = () => 9; S.onRaise = () => this.onFound(); for (const w of ways) S.add(w); this.lights = new Lights(m); this.orders = new Orders(m, this.noise, S, this.lights, () => null); this.hud = new Hud(g); this.hud.orders = false; this.glow = new Glow(g); g.scene.add(this.glow.mesh); g.engine.adopt(this.glow.mesh);
    this.rifle = new Rifle(g, () => S.men, (p) => S.raise(p, null, false, 60)); m.each((dt) => this.update(dt)); m.after(() => this.end(), true);
  }
  get men(): Prey[] { return this.squad.men.map((q) => q.n); } get left() { return this.squad.alive.length; }
  /** Nearest of them, metres. */
  near(p: { x: number; z: number }) { return Math.min(1e9, ...this.squad.alive.map((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z))); }
  /** The fight itself; it is over when nobody of them stands any more. */
  async fight() { const g = this.m.g, S = this.squad; this.on = true; S.hot = true; S.gloom = 0.42; S.saw(g.player.position); this.rifle.take(); g.input.use = 'gun'; for (const q of S.alive) { q.mark(); q.set('hunt'); } await this.m.until(() => !this.left); await this.m.wait(0.8); }
  private update(dt: number) {
    const g = this.m.g, P = g.player, free = P.state === 'foot' && !g.ui.blocking; if (!dt) return; this.noise.update(dt); this.rifle.update(dt, free); this.squad.update(dt); if (P.health < this.hp - 0.5) this.calm = 0; else this.calm += dt; if (this.calm > 3 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(13 * dt); this.hp = P.health; const l = this.glow; l.begin(); this.rifle.draw(l); this.squad.draw(l); l.end();
    this.hud.update(dt, { rifle: this.rifle, orders: this.orders, noise: this.noise, lights: this.lights, squad: this.squad, fight: this.on, clear: false, busy: !this.on || P.state === 'dead' || P.state === 'scripted', truck: null });
  }
  private end() { const g = this.m.g; this.rifle.drop(); this.noise.clear(); this.glow.mesh.removeFromParent(); this.glow.mesh.geometry.dispose(); this.hud.remove(); (g.player.camera as unknown as { scope: number }).scope = 0; if (g.input.use === 'gun') g.input.use = ''; for (const q of this.squad.men) g.ui.unmark(q.id); }
}
