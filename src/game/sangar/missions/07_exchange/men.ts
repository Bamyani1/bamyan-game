import * as THREE from 'three';
import type { Npc, V3 } from '../../../../core/types';
import { SOLID } from '../../../../core/physics';
import type { Run } from '../../../run';
import { rank } from '../../../../actors/people';
import { GUARD, HEY, NOTE, NOTICED, DO, GOAL, TEACH } from './words';
/** Men without rifles who walk a round and look about. Whoever is seen too long has to fight them with his fists. */
export interface Man {
  n: Npc;
  way: V3[];
  k: number;
  sus: number;
  walking: boolean;
  wait: number;
}
export interface Eyes {
  /** how far they see somebody upright, in metres */ far: number;
  /** how fast they grow sure */ keen: number;
}
export class Watch {
  men: Man[] = [];
  private told = false;
  private calm = 0;
  private eye = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private chest = new THREE.Vector3();
  constructor(
    private m: Run,
    private eyes: Eyes,
  ) {
    m.each((dt) => this.step(dt), true);
    m.on('npc:hit', ({ npc }) => {
      const c = this.men.find((q) => q.n === npc);
      if (c && !npc.down && npc.health > 0) this.wake(c);
    });
  }
  get alive() {
    return this.men.filter((c) => !c.n.down);
  }
  get angry() {
    return this.men.some((c) => c.n.hostile && !c.n.down);
  }
  add(id: string, way: V3[], start = 0) {
    const { m } = this,
      g = m.g,
      P = g.player,
      army = rank('raider', this.men.length),
      p = way[start],
      q = way[(start + 1) % way.length],
      n = m.person(id, army.model, GUARD, { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) }, { health: 45, look: army.look }),
      c: Man = { n, way, k: (start + 1) % way.length, sus: 0, walking: false, wait: 0.4 };
    this.men.push(c);
    g.ui.mark({ id, pos: () => n.position, kind: 'enemy', facing: () => n.yaw, sight: this.eyes.far });
    g.interact.add({
      id,
      pos: () => n.position,
      r: 1.7,
      label: DO.knock,
      priority: 6,
      enabled: () => {
        if (n.down || n.hostile) return false;
        const x = P.position.x - n.position.x,
          z = P.position.z - n.position.z;
        return Math.cos(n.yaw) * z + Math.sin(n.yaw) * x < 0;
      },
      run: () => {
        void P.play('punch_r');
        n.hit(999, P.position);
        g.audio.play('thud', { pos: n.position });
        g.ui.unmark(id);
      },
    });
    m.after(() => {
      g.ui.unmark(id);
      g.interact.remove(id);
    });
    return c;
  }
  /** Away with all of them. */
  clear() {
    for (const c of this.men.splice(0)) {
      this.m.g.ui.unmark(c.n.id);
      this.m.g.interact.remove(c.n.id);
      this.m.people.delete(c.n.id);
      c.n.remove();
    }
    this.m.g.ui.meter(null);
  }
  /** One has seen him: he shouts, and all who are near come. */
  wake(c: Man) {
    if (c.n.down || c.n.hostile) return;
    const g = this.m.g;
    this.m.data.keep.seen = (this.m.data.keep.seen ?? 0) + 1;
    g.ui.warn(GUARD, HEY[this.men.indexOf(c) % 2]);
    for (const o of this.alive)
      if (o.n.position.distanceTo(c.n.position) < 14) {
        o.sus = 1;
        o.n.faceTo(null);
        o.n.setHostile(true, { damage: 6, aggro: 40 });
      }
    g.audio.music('chase');
  }
  private step(dt: number) {
    const { m, eye, dir, chest } = this,
      g = m.g,
      P = g.player;
    if (!this.men.length) return;
    let top = 0;
    const v = Math.hypot(P.velocity.x, P.velocity.z),
      low = P.crouching && v < 2.6;
    chest.copy(P.position);
    chest.y += low ? 0.8 : 1.3;
    const range = this.eyes.far * (low ? 0.65 : 1);
    for (const c of this.men) {
      const n = c.n;
      if (n.down) {
        g.ui.unmark(n.id);
        continue;
      }
      if (n.hostile) continue;
      dir.copy(chest).sub(eye.copy(n.position).setY(n.position.y + 1.6));
      const d = dir.length();
      let see = 0;
      if (P.state === 'foot' && Math.abs(dir.y) < 6 && !g.ui.blocking && !m.data.scene) {
        dir.divideScalar(d || 1);
        const ahead = dir.x * Math.sin(n.yaw) + dir.z * Math.cos(n.yaw);
        if (d < range && ahead > 0.6 && !g.physics.raycast(eye, dir, d - 0.4, SOLID)) see = (1.3 - d / range) * this.eyes.keen * (low ? 0.7 : 1);
        if (d < 5 && v > 3.4) see = Math.max(see, 0.7);
        if (d < 0.9) see = Math.max(see, 0.6);
      }
      const was = c.sus;
      c.sus = Math.max(0, Math.min(1, c.sus + (see || -0.3) * dt));
      if (was < 0.35 && c.sus >= 0.35) {
        g.ui.warn(GUARD, NOTICED);
        if (!this.told) {
          this.told = true;
          g.ui.toast(...NOTE.bar);
        }
      }
      if (c.sus >= 1) {
        this.wake(c);
        continue;
      }
      top = Math.max(top, c.sus);
      if (c.sus > 0.35 && see) {
        n.faceTo(P.position.clone());
        c.wait = 1.6;
        continue;
      }
      if (c.walking) continue;
      if ((c.wait -= dt) > 0) continue;
      n.faceTo(null);
      c.walking = true;
      const to = c.way[c.k];
      void n.walkTo(to.x, to.z, { stop: 0.5 }).then((ok) => {
        c.walking = false;
        c.wait = ok ? 1.1 : 0.5;
        if (ok) c.k = (c.k + 1) % c.way.length;
      });
    }
    g.ui.meter(top > 0.04 ? NOTE.wary : null, top, 1);
    if (this.angry) this.calm = 0;
    else this.calm += dt;
  }
  /** The place for the fight: the old fist fight, until the work on fighting has something better for bare hands. Over when nobody stands any more. */
  async fight() {
    const { m } = this,
      g = m.g;
    if (!this.angry) return;
    m.goal(...GOAL.fight, { left: () => this.alive.length, way: false });
    m.near('men', () => (this.angry ? this.alive.length : 0));
    m.teach('punch7', TEACH.punch, { when: () => this.angry });
    const off = () => g.ui.unmark('goal');
    off();
    await m.until(() => !this.angry);
    m.did();
    g.audio.music('tense');
  }
}
/** Brings him to a place; when he is seen on the way, the fight comes first and then the same goal again. */
export async function sneak(m: Run, w: Watch, goal: () => void, done: () => boolean) {
  for (;;) {
    goal();
    await m.until(() => w.angry || done());
    if (!w.angry) return;
    await w.fight();
  }
}
