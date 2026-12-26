import type * as THREE from 'three';
import { combat } from '../../combat';
import { bar, Thing } from '../../combat/thing';
import { room } from '../../combat/truck';
import type { Game } from '../../core/types';
import { onRoad } from '../kit';
import type { Run } from '../run';
import { V } from './noise';
import { DO } from './missions/02_latif/words';
type V3 = THREE.Vector3;
/** Metres around the bottle that its bang reaches. */
export const BANG = 7.5;
/** Where on the road the gun truck stops when he is at `k`: to the east of him, where it has room. */
export const stopFor = (g: Game, k: { x: number; z: number }) => {
  const l = [24, 28, 20, 32, 36, 16, 40].map((d) => onRoad(g, k.x + d, k.z, 5, 70)),
    r = l.find((q) => room(g, q)) ?? l[0];
  return { x: r.x, z: r.z };
};
const a = V(),
  b = V();
/** A gas bottle from the bolani stall. A bullet does the rest. */
export class Bottle {
  gone = false;
  held = false;
  pos = V();
  constructor(
    private m: Run,
    public o: THREE.Object3D,
    at: V3,
  ) {
    const g = m.g,
      w = combat(g);
    this.pos.copy(at);
    o.position.copy(at);
    g.scene.add(o);
    g.engine.adopt(o);
    g.interact.add({
      id: 'bottle',
      pos: this.pos,
      r: 1.8,
      label: DO.bottle,
      priority: 4,
      enabled: () => !this.gone && !this.held && g.player.state === 'foot',
      run: () => {
        this.held = true;
        g.player.carry(o);
        g.audio.play('load_up', { pos: this.pos });
      },
    });
    m.after(() => {
      g.interact.remove('bottle');
      if (this.held) g.player.carry(null);
      o.removeFromParent();
    });
    m.after(
      w.fighters.add(
        new Thing('gas_bottle', this.pos, 'metal', {
          whole: () => !this.gone && !this.held,
          reach: (from, dir) => bar(from, dir, a.copy(this.pos).setY(this.pos.y + 0.05), b.copy(this.pos).setY(this.pos.y + 0.62), 0.24),
          hit: (h) => {
            this.gone = true;
            this.o.removeFromParent();
            w.blast(this.pos.clone().setY(this.pos.y + 0.4), BANG, 900, h.by);
            return null;
          },
        }),
      ),
    );
  }
  /** Down at his feet. */
  put() {
    if (!this.held) return;
    const g = this.m.g,
      P = g.player,
      y = P.yaw,
      x = P.position.x + Math.sin(y) * 0.6,
      z = P.position.z + Math.cos(y) * 0.6;
    this.held = false;
    P.carry(null);
    g.scene.add(this.o);
    this.pos.set(x, g.world.floorAt(x, z, P.position.y + 0.6), z);
    this.o.position.copy(this.pos);
    this.o.rotation.set(0, y, 0);
    g.audio.play('load_down', { pos: this.pos });
  }
  update() {
    if (this.held && this.m.g.player.state === 'dead') this.put();
  }
}
