import * as THREE from 'three';
import { SOLID } from '../../../../core/physics';
import type { Npc } from '../../../../core/types';
import { along } from '../../../near';
import type { Run, Said } from '../../../run';
import { LOST, METER, TIP } from './words';
type Who = 'anwar' | 'musa';
export type P2 = [x: number, z: number];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** 0 when he cannot see the player, else more the nearer. */
function sees(m: Run, n: Npc, range: number, cone: number) {
  const P = m.g.player,
    eye = V(n.position.x, n.position.y + 1.6, n.position.z),
    to = V(P.position.x, P.position.y + (P.crouching ? 0.95 : 1.5), P.position.z).sub(eye),
    d = to.length(),
    a = Math.atan2(to.x, to.z) - n.yaw;
  if (d > range || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > cone || (d > 0.6 && m.g.physics.raycast(eye, to.normalize(), d - 0.4, SOLID))) return 0;
  return 1.2 - (d / range) * 0.9;
}
/** Somebody who must not notice that he is followed. He walks, stops, looks back and walks on; whoever stands still then is not seen. */
export class Shadow {
  looking = false;
  private v = 0;
  private away = 0;
  private turns = 0;
  constructor(
    private m: Run,
    private n: Npc,
    private who: Who,
    private word?: Said,
  ) {
    m.each((dt) => this.tick(dt));
    m.after(() => {
      m.g.ui.meter(null);
      m.g.ui.timer(null);
    }, true);
  }
  private tick(dt: number) {
    const { m, n } = this,
      g = m.g,
      P = g.player,
      d = Math.hypot(n.position.x - P.position.x, n.position.z - P.position.z),
      moving = Math.hypot(P.velocity.x, P.velocity.z) > 0.35,
      kind = m.tries > 1 ? 0.55 : 1;
    let up = -0.06,
      word = this.v > 0.45 ? METER.unsure : METER.calm[this.who];
    if (this.looking) {
      word = METER.look[this.who];
      const s = sees(m, n, 26, 1.2);
      if (s && (moving || d < 3)) up = 0.95 * s * kind;
    } else if (d < 4) {
      word = METER.near;
      up = 0.3 * kind;
    } else if (d > 38) word = METER.far;
    this.v = Math.max(0, Math.min(1, this.v + up * dt));
    g.ui.meter(word, this.v, 1);
    if (this.v >= 1) return m.fail(LOST.seen[this.who], TIP.still);
    if (d > 46) {
      this.away += dt;
      g.ui.timer(this.away > 2 ? Math.max(0, 17 - this.away) : null);
      if (this.away > 17) m.fail(LOST.gone[this.who], TIP.gone);
    } else if (this.away) {
      this.away = 0;
      g.ui.timer(null);
    }
  }
  /** Along these points; at every one named in `looks` he stops and looks back to where he came from. */
  async walk(way: P2[], looks: number[]) {
    const { m, n } = this;
    let from: P2 = [n.position.x, n.position.z];
    const all: P2[] = [from, ...way];
    m.near('metres', () => along(all, n.position), ['Where he goes']);
    for (const [i, p] of way.entries()) {
      await m.guard(n.walkTo(p[0], p[1], { stop: way.length > 9 ? 0.45 : 0.7 }));
      if (looks.includes(i)) {
        const y = n.position.y;
        n.faceTo(V(from[0], y, from[1]));
        await m.wait(0.55);
        this.looking = true;
        m.g.audio.play('cloth', { pos: n.position, vol: 0.5 });
        if (this.turns++ === 0 && this.word) m.remark(this.word);
        await m.wait(2.1);
        this.looking = false;
        n.faceTo(null);
        await m.wait(0.2);
      }
      from = p;
      /* he takes his time when the player has fallen back */ let t = 0;
      await m.until((dt) => (t += dt) > 8 || Math.hypot(n.position.x - m.g.player.position.x, n.position.z - m.g.player.position.z) < 34);
    }
    m.nearness.end();
  }
}
