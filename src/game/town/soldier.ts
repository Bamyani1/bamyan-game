import * as THREE from 'three';
import { SOLID } from '../../core/physics';
import { combat } from '../../combat';
import { elements, type Body } from '../../combat/elements';
import type { Game, V3 } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import { aim0, hold, letGo, SLUNG } from '../sangar/hold';
import { rifle } from '../sangar/props';
import { GUARD } from './words';
/** Slung across the back, as the hero carries his. */
const LOOKS = [50, 51, 52, 53, 54],
  WIDE = Math.cos(1.05),
  a = new THREE.Vector3(),
  b = new THREE.Vector3();
let serial = 0;
export const flat = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
/** One armed man of the occupation: he looks, stops and runs after somebody. He does not shoot. */
export class Soldier {
  n: Person;
  sees = false;
  /** hands on the rifle, or free for his fists */ private armed = true;
  private gun = rifle(true);
  private s = aim0();
  private eyeT = Math.random() * 0.2;
  private body: Body = {
    position: null!,
    eyes: (o) => o.copy(this.pos).setY(this.pos.y + 1.6),
    chest: (o) => o.copy(this.pos).setY(this.pos.y + 1.25),
  };
  constructor(
    private g: Game,
    x: number,
    z: number,
    yaw: number,
  ) {
    const i = serial++;
    this.n = g.npcs.spawn({
      id: 'soldier' + i,
      model: i % 2 ? 'looter_a' : 'looter_b',
      look: LOOKS[i % LOOKS.length],
      name: GUARD,
      x,
      z,
      y: g.world.floorAt(x, z),
      yaw,
      story: true,
      health: 90,
    }) as unknown as Person;
    (this.body as { position: V3 }).position = this.n.position;
    this.n.root.add(this.gun);
    g.engine.adopt(this.gun);
    this.n.act = (r: Rig) => {
      if (this.armed && !this.n.down) hold(r, this.gun, this.s);
    };
  }
  get pos() {
    return this.n.position;
  }
  get down() {
    return this.n.down;
  }
  get gone() {
    return this.n.gone;
  }
  /** Takes the rifle in both hands, or slings it to fight with his fists. */
  arm(on: boolean) {
    if (this.armed === on) return;
    this.armed = on;
    const n = this.n;
    if (on) {
      n.held = null;
      n.root.add(this.gun);
    } else {
      letGo(n.rig);
      n.held = { o: this.gun, k: 'Spine2', off: SLUNG };
    }
  }
  /** Can he see the hero, up to `range` metres? A few times a second. */
  look(dt: number, range: number) {
    if ((this.eyeT -= dt) > 0) return this.sees;
    this.eyeT = 0.15;
    const P = this.g.player,
      p = this.pos,
      d = p.distanceTo(P.position),
      E = elements(this.g),
      r = Math.min(E.far, range * (0.5 + 0.5 * combat(this.g).me.lit) * (1 - 0.45 * E.glare(this.body, P.position)) * (P.crouching ? 0.63 : 1));
    if (this.down || P.state === 'dead' || d > r) return (this.sees = false);
    a.set(p.x, p.y + 1.6, p.z);
    b.copy(P.position);
    b.y += P.crouching ? 0.85 : 1.35;
    b.sub(a);
    const l = b.length() || 1;
    b.divideScalar(l);
    if (b.x * Math.sin(this.n.yaw) + b.z * Math.cos(this.n.yaw) < WIDE && d > (P.crouching ? 0.8 : 2.4)) return (this.sees = false);
    return (this.sees = !this.g.physics.raycast(a, b, l - 0.4, SOLID));
  }
  fists(on: boolean) {
    if (this.down || this.n.hostile === on) return;
    this.n.follow(null);
    this.arm(!on);
    this.n.setHostile(on, { damage: 8, aggro: 45 });
  }
  remove() {
    this.n.remove();
  }
}
