import { combat } from '../../../../combat';
import type { Run } from '../../../run';
import { Glow } from '../../glow';
import { Squad } from '../../guards';
import { Noise } from '../../noise';
import { Rifle } from '../../rifle';
/** Few of them, on an open path: one aims at a time, and nobody goes round. */
const PATH = { most: 1, flank: false, back: false } as const;
/** Qader's soldiers with their lamps. They come down the path and notice nobody until fight(). */
export class Escort {
  squad: Squad;
  private noise: Noise;
  private on = false;
  private rifle: Rifle;
  private glow: Glow;
  private calm = 0;
  private hp = 100;
  constructor(
    private m: Run,
    ways: { x: number; z: number; wait?: number }[][],
  ) {
    const g = m.g;
    combat(g).calm(4);
    this.noise = new Noise(g);
    const S = (this.squad = new Squad(m, this.noise, PATH));
    S.gloom = 0;
    S.reach = () => 60;
    for (const w of ways) S.add(w);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    this.rifle = new Rifle(g, () => S.raise(g.player.position, null, 80));
    m.each((dt) => this.update(dt));
    m.after(() => this.end(), true);
  }
  get left() {
    return this.squad.alive.length;
  }
  /** Over when none of them stands any more. */
  async fight() {
    this.on = true;
    this.squad.gloom = null;
    combat(this.m.g).calm(1.5);
    this.rifle.take();
    this.squad.rally(this.m.g.player.position);
    await this.m.until(() => !this.left);
    await this.m.wait(1);
  }
  private update(dt: number) {
    const g = this.m.g,
      P = g.player;
    if (!dt) return;
    if (!this.on) combat(g).calm(2);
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
  private end() {
    this.rifle.drop();
    this.noise.clear();
    this.glow.mesh.removeFromParent();
    this.glow.mesh.geometry.dispose();
    for (const q of this.squad.men) this.m.g.ui.unmark(q.id);
  }
}
