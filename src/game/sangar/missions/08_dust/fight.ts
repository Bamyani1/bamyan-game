import { combat } from '../../../../combat';
import type { Run } from '../../../run';
import type { Prey } from '../../../team/wolf';
import { Glow } from '../../glow';
import { Squad } from '../../guards';
import { Noise } from '../../noise';
import { Rifle } from '../../rifle';
/** The men in the dust: calm they see a few metres and come after what they hear; in the fight they see and shoot 30 m, as far as he does. */
const DUST = { sight: 6, hunt: 60, most: 1, flank: false, back: false } as const;
export class Patrol {
  squad: Squad;
  private noise: Noise;
  on = false;
  private rifle: Rifle;
  private glow: Glow;
  private calm = 0;
  private hp = 100;
  onFound: () => void = () => {};
  constructor(
    private m: Run,
    ways: { x: number; z: number; wait?: number }[][],
  ) {
    const g = m.g;
    this.noise = new Noise(g);
    const S = (this.squad = new Squad(m, this.noise, DUST));
    S.reach = () => 9;
    S.onRaise = () => this.onFound();
    for (const w of ways) S.add(w);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.rifle = new Rifle(g);
    m.each((dt) => this.update(dt));
    m.after(() => {
      this.noise.clear();
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    }, true);
    m.after(() => {
      this.rifle.drop();
      for (const q of this.squad.men) g.ui.unmark(q.id);
    }, true);
  }
  get men(): Prey[] {
    return this.squad.men.map((q) => q.n);
  }
  get left() {
    return this.squad.alive.length;
  }
  /** Nearest of them, metres. */
  near(p: { x: number; z: number }) {
    return Math.min(1e9, ...this.squad.alive.map((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z)));
  }
  /** The fight itself; it is over when nobody of them stands any more. */
  async fight() {
    this.on = true;
    this.squad.gloom = 0.16;
    combat(this.m.g).calm(1.5);
    this.rifle.take();
    const F = combat(this.m.g).guns.frag;
    F.most = F.count = 2;
    this.squad.rally(this.m.g.player.position);
    await this.m.until(() => !this.left);
    await this.m.wait(0.8);
  }
  private update(dt: number) {
    const P = this.m.g.player;
    if (!dt) return;
    this.noise.update(dt);
    this.squad.update(dt);
    if (P.health < this.hp - 0.5) this.calm = 0;
    else this.calm += dt;
    if (this.calm > 3 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(13 * dt);
    this.hp = P.health;
    const l = this.glow;
    l.begin();
    this.squad.draw(l);
    l.end();
  }
}
