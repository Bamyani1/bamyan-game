import * as THREE from 'three';
import { combat, type Fighter, type Soldier } from '../../combat';
import { bodies } from '../../combat/bodies';
import { elements } from '../../combat/elements';
import { minds } from '../../combat/mind';
import type { Blow, Hit } from '../../combat/types';
import type { Game, V3 } from '../../core/types';
import type { Gorgak, Prey } from './wolf';
const V = () => new THREE.Vector3(),
  /** m: from here on the man he goes for can still turn round */ TURNS = 6.5,
  /** m at which the others hear it: he is taken by surprise, or has time to cry out */ HUSHED = 8,
  CRIES = 18,
  /** m: a man so near drives him off */ CLOSE = 2.4,
  /** s he stays away after a bullet: a scare, not a loss; he is there again for the next order */ AWAY = 14;
/** Gorgak as one of the fighters, only while he goes for somebody: the others see and hear him like the hero, by the same eyes and ears, and shoot at him. */
export class Bite implements Fighter {
  readonly id = 'gorgak';
  readonly side = 'us' as const;
  readonly beast = true;
  /** paws */ readonly loud = 3;
  /** small and dark as somebody who creeps */ readonly crouching = true;
  readonly velocity = V();
  safe = 0;
  alive = true;
  /** bullets round him, or somebody who comes to help */ private shot = false;
  /** where that came from */ readonly from: V3;
  private warned = false;
  private cried = false;
  private off: () => void;
  static at(g: Game, dog: Gorgak, f: Prey) {
    const s = [...combat(g).men].find((m) => (m.person as unknown) === f);
    return s && s.side === 'them' ? new Bite(g, dog, s) : null;
  }
  private constructor(
    private g: Game,
    private dog: Gorgak,
    private man: Soldier,
  ) {
    this.from = V().copy(man.position);
    this.off = combat(g).fighters.add(this);
  }
  get position() {
    return this.dog.position;
  }
  get yaw() {
    return this.dog.body.yaw;
  }
  get lit(): number {
    return elements(this.g).lit(this);
  }
  eyes(o: V3) {
    return this.dog.body.joint('head', o as THREE.Vector3);
  }
  chest(o: V3) {
    return this.dog.body.joint('chest', o as THREE.Vector3);
  }
  meet(o: V3, d: V3, max: number): Hit | null {
    const dist = this.dog.test(o, d, max);
    return dist < 0 ? null : { dist, zone: 'chest', bone: 'Spine2' };
  }
  take(b: Blow) {
    this.dog.hurt(V().copy(this.position).addScaledVector(b.dir, -4), AWAY);
    return 'hurt' as const;
  }
  near(_at: V3, _gap: number, by: Fighter | null) {
    this.shot = true;
    if (by) this.from.copy(by.position);
  }
  get driven() {
    if (this.shot) return true;
    const h = this.others.find((m) => m.position.distanceTo(this.position) < CLOSE);
    if (h) this.from.copy(h.position);
    return !!h;
  }
  private get others() {
    return minds(this.g)
      .men.filter((m) => m.able && m.awake && m.s !== this.man && m.s.side === 'them')
      .map((m) => m.s);
  }
  /** Each frame on the way to him, metres left. */
  comes(d: number) {
    const b = this.dog.body;
    this.velocity.set(Math.sin(b.yaw) * b.speed, 0, Math.cos(b.yaw) * b.speed);
    if (d > TURNS || this.warned) return;
    const m = minds(this.g).of(this.man);
    if (!m || (!m.awake && (m.senses.traces.get(this)?.sure ?? 0) < 0.25)) return;
    this.warned = this.cried = true;
    m.brace(this, true);
  }
  /** Whom he takes by surprise only turns his head. */
  leaps() {
    this.velocity.set(0, 0, 0);
    if (this.warned) return;
    this.warned = true;
    minds(this.g).of(this.man)?.brace(this, false);
  }
  strikes() {
    const { g, man: who } = this;
    minds(g).leapt(who, this, this.cried ? CRIES : HUSHED);
    if (this.cried) g.emit('combat:hurt', { who, by: null, struck: 'down', zone: 'chest' });
  }
  /** He tears at the sleeve. */
  jerk(at: V3, to: V3) {
    const p = this.man.person,
      l = p.rig?.bone('L_Hand', V()),
      dir = V()
        .copy(to)
        .sub(at as THREE.Vector3)
        .normalize();
    bodies(this.g).tug(p, { at, dir, zone: 'arm', bone: l && l.distanceTo(at as THREE.Vector3) < 0.1 ? 'L_Forearm' : 'R_Forearm', power: 0.35 });
  }
  end() {
    this.alive = false;
    this.off();
  }
}
