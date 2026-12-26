import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat, type Soldier } from '../../../../combat';
import { minds } from '../../../../combat/mind';
import { soldier } from '../../../../combat/soldier';
import { GunTruck } from '../../../../combat/truck';
import type { Vehicle } from '../../../../core/types';
import { mats, mesh, once } from '../../../life/things';
import type { Run } from '../../../run';
import { flat } from '../../noise';
import { sandbags } from '../../props';
import { Rifle } from '../../rifle';
/** The chain across the road between the rivers. */
type P2 = { x: number; z: number };
const AT = { x: 13991, z: -605.6, yaw: -0.785 },
  HALF = 3.3,
  STOP = { x: 14001.5, z: -619.5 },
  FROM: [number, number] = [14132, -683],
  WEST: [number, number][] = [
    [13988, -603],
    [13980, -594],
    [13975, -585],
    [13965, -565],
    [13948, -555],
    [13905, -545],
    [13860, -528],
  ];
/** Where the sandbags stand: the hero's, a little above the road, and those of his people on the other side. */
export const BAGS = { x: 13988.6, z: -594.4, yaw: 2.66 },
  OTHERS = { x: 13978.6, z: -604.8, yaw: 2.12 };
/** Behind a wall of sandbags, `r` metres back and `s` to the side. */
export const behind = (b: { x: number; z: number; yaw: number }, r: number, s = 0) => ({
  x: b.x - Math.sin(b.yaw) * r + Math.cos(b.yaw) * s,
  z: b.z - Math.cos(b.yaw) * r - Math.sin(b.yaw) * s,
  yaw: b.yaw,
});
const post = once(() => new THREE.CylinderGeometry(0.07, 0.09, 1.25, 12).translate(0, 0.62, 0));
const LINKS = 34,
  link = once(() => new THREE.TorusGeometry(0.075, 0.019, 6, 12).scale(1.45, 1, 1));
export const chainSamples = () => {
  const q = new THREE.InstancedMesh(link(), mats().steel, 1);
  q.setMatrixAt(0, new THREE.Matrix4());
  return [q, mesh(post(), mats().iron)];
};
/** What the fight does with a truck beyond what missions usually ask: it stays before the chain, and later drives on through it. */
type Led = { moveT: number; goal: P2; firm: P2; t: number; mode: GunTruck['mode'] };
export class Breakout {
  rifle: Rifle;
  truck: GunTruck | null = null;
  /** seconds the chain still holds */ left = 0;
  private links: THREE.InstancedMesh;
  private calm = 0;
  private hp = 100;
  /** 0..1 while it tears, else -1 */ private fly = -1;
  private wall: ReturnType<Run['g']['physics']['staticBox']> | null = null;
  private helpers: Soldier[] = [];
  /** when one of them shot last */ private theirs = -1;
  constructor(private m: Run) {
    const g = m.g,
      put = (o: THREE.Object3D, p: P2 & { yaw: number }) => {
        o.position.set(p.x, g.world.floorAt(p.x, p.z) - 0.04, p.z);
        o.rotation.y = p.yaw;
        g.scene.add(o);
        g.engine.adopt(o);
        m.after(() => o.removeFromParent());
        return o;
      };
    for (const b of [BAGS, OTHERS]) {
      const o = put(sandbags(b === BAGS ? 6 : 9), b),
        c = g.physics.staticBox(b.x, o.position.y + 0.44, b.z, b === BAGS ? 1.5 : 2.25, 0.46, 0.2, b.yaw);
      m.after(() => g.physics.world.removeCollider(c, false));
    }
    for (const s of [-1, 1]) put(mesh(post(), mats().iron), { ...this.end(s), yaw: 0 });
    this.links = new THREE.InstancedMesh(link(), mats().steel, LINKS);
    this.links.castShadow = true;
    this.links.frustumCulled = false;
    g.scene.add(this.links);
    g.engine.adopt(this.links);
    m.after(() => {
      this.links.removeFromParent();
      this.links.dispose();
      this.shut(false);
    });
    this.hang();
    combat(g).calm(4);
    minds(g).set({ grenades: false, hot: true }, m.tries);
    this.rifle = new Rifle(g);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.stop();
      combat(g).clear();
    });
  }
  private end(s: number) {
    return { x: AT.x + Math.cos(AT.yaw) * HALF * s, z: AT.z - Math.sin(AT.yaw) * HALF * s };
  }
  /** From post to post; `k` 0 hangs, up to 1 torn and on the ground. */
  private hang(k = 0) {
    const a = this.end(-1),
      b = this.end(1),
      W = this.m.g.world,
      o = new THREE.Object3D();
    for (let i = 0; i < LINKS; i++) {
      const u = i / (LINKS - 1),
        x = a.x + (b.x - a.x) * u,
        z = a.z + (b.z - a.z) * u,
        top = W.heightAt(x, z) + 1.02 - Math.sin(u * Math.PI) * 0.42,
        low = W.heightAt(x, z) + 0.03;
      o.position.set(x - k * Math.sin(u * Math.PI) * 1.6, top + (low - top) * k, z + k * Math.sin(u * Math.PI) * 1.6);
      o.rotation.set(i % 2 ? Math.PI / 2 : 0, AT.yaw, (0.5 - u) * -0.5 * (1 - k), 'YXZ');
      o.updateMatrix();
      this.links.setMatrixAt(i, o.matrix);
    }
    this.links.instanceMatrix.needsUpdate = true;
  }
  /** A car cannot pass while it hangs. */
  private shut(on: boolean) {
    const P = this.m.g.physics;
    if (on && !this.wall) this.wall = P.staticBox(AT.x, this.m.g.world.heightAt(AT.x, AT.z) + 0.6, AT.z, HALF, 0.5, 0.12, AT.yaw);
    if (!on && this.wall) {
      P.world.removeCollider(this.wall, false);
      this.wall = null;
    }
  }
  /** His people behind the other sandbags shoot as well. They keep the men in the truck busy; stopping it is left to him. */
  arm(who: Person[]) {
    const g = this.m.g;
    for (const n of who) {
      const s = soldier(
        g,
        n,
        {
          side: 'us',
          gun: 'enfield',
          id: 'helper_' + n.id,
          spare: 999,
          grenades: 0,
          health: 9999,
          skill: 0.1,
          press: 0,
          post: { x: n.position.x, z: n.position.z, r: 2.5 },
        },
        { squad: 'chain' },
      );
      s.clear = () => {
        this.theirs = g.time;
        return true;
      };
      this.helpers.push(s);
    }
  }
  /** One gun truck: it comes, stands before the chain and shoots. True when it was stopped, false when it got through. */
  async fight(hold: number, onStand: () => void = () => {}): Promise<boolean> {
    const m = this.m,
      g = m.g;
    this.rifle.take();
    this.rifle.fill();
    this.hang();
    this.shut(true);
    this.fly = -1;
    const old = this.truck;
    if (old?.fate === 'burnt') this.aside(old.car);
    const t = (this.truck = new GunTruck(m, {
        from: { x: FROM[0], z: FROM[1] },
        to: STOP,
        known: { x: BAGS.x, z: BAGS.z },
        id: 'guntruck' + this.n++,
        health: m.tries > 2 ? 150 : 220,
      })),
      car = t.car,
      led = t as unknown as Led;
    this.spare(t);
    g.audio.play('horn_truck', { pos: car.position });
    this.left = hold;
    let stood = false;
    for (;;) {
      await m.until((dt) => {
        led.moveT = 99;
        if (t.fate) return true;
        if (t.mode === 'hold') {
          if (!stood) {
            stood = true;
            onStand();
          }
          this.left -= dt;
        }
        return this.left <= 0;
      });
      if (t.fate) break;
      this.shut(false);
      this.fly = 0;
      g.audio.play('string_snap', { pos: car.position, vol: 1 });
      g.audio.play('metal_hit', { pos: car.position });
      const [x, z] = WEST[WEST.length - 1];
      led.goal = led.firm = { x, z };
      led.t = 0;
      led.mode = 'come';
      car.setAi({ mode: 'path', points: [[car.position.x, car.position.z], ...WEST], speed: 13 });
      let s = 0;
      await m.until((dt) => t.fate !== null || flat(car.position, BAGS) > 62 || (s += dt) > 16);
      if (t.fate) break;
      if (flat(car.position, STOP) > 45) {
        this.away(t);
        return false;
      }
      /* something lies in its way: it stands and shoots again */ led.mode = 'hold';
      car.setAi({ mode: 'park' });
      this.left = hold * 0.6;
    }
    await m.wait(1.6);
    return true;
  }
  private n = 0;
  /** What his people hit does not end it. */
  private spare(t: GunTruck) {
    const g = this.m.g,
      v = t.car,
      me = combat(g).me,
      take = t.take.bind(t),
      hurt = v.damage.bind(v);
    t.take = (w) => (w.by && w.by !== me ? null : take(w));
    v.damage = (n) => {
      if (g.time !== this.theirs || n < v.health - 60) hurt(n);
    };
  }
  /** Still to be hit while it drives off, then gone from the world. */
  private away(t: GunTruck) {
    const m = this.m;
    this.truck = null;
    let s = 0,
      done = false;
    m.each((dt) => {
      if (!done && ((s += dt) > 9 || flat(t.car.position, m.g.player.position) > 150)) {
        done = true;
        if (!t.fate) t.remove();
      }
    }, true);
  }
  /** The first one burns on beside the road, or the next could not come. */
  private aside(v: Vehicle) {
    const x = v.position.x + 3.4,
      z = v.position.z + 3.6;
    v.body.setTranslation({ x, y: this.m.g.world.floorAt(x, z) + 0.6, z }, true);
  }
  private update(dt: number) {
    if (!dt) return;
    const g = this.m.g,
      P = g.player;
    if (this.fly >= 0 && this.fly < 1) this.hang((this.fly = Math.min(1, this.fly + dt * 3)));
    if (this.rifle.out && this.rifle.left < 8) this.rifle.fill();
    if (g.ui.titled) combat(g).calm(0.5);
    if (this.truck) this.truck.still = P.state === 'scripted';
    if (P.health < this.hp - 0.5) this.calm = 0;
    else this.calm += dt;
    if (this.calm > 2.5 && P.state !== 'dead' && P.health < P.maxHealth) P.heal(14 * dt);
    this.hp = P.health;
  }
  /** The guns go away, the sandbags stay. */
  private ended = false;
  stop() {
    if (this.ended) return;
    this.ended = true;
    for (const s of this.helpers.splice(0)) s.remove();
    this.rifle.drop();
    combat(this.m.g).drops.clear();
    if (this.m.g.input.use === 'gun') this.m.g.input.use = '';
  }
}
