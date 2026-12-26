import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import { SOLID } from '../../../../core/physics';
import { mats } from '../../../life/things';
import type { Run } from '../../../run';
import type { Gorgak } from '../../../team/wolf';
import { TONES, type Glow } from '../../glow';
import type { Aim } from '../../hold';
import { flat, V, wrap } from '../../noise';
import { NAME } from './lane_words';
/** A torch under the barrel of a man who searches, and his eyes. The light goes where the gun points, and only what it falls on is lit. */
const LENS = V(0, 0.004, 0.71),
  /** metres it reaches */ REACH = 26,
  /** the barrel turns so far to each side of his body, radians, and hangs down so much */ TURNS = 0.75,
  DIP = -0.13,
  /** half of what he looks at, radians, and how far he makes out a man who stands, and one who creeps */ WIDE = 1.15,
  STANDS = 20,
  CREEPS = 13,
  /** heads lower than this are hidden among stones and shadows, metres */ LOW = 1.32,
  WHITE = new THREE.Color(1, 0.93, 0.8);
export class Torch {
  /** where he wants the light, or null: to and fro over his way */ want: number | null = null;
  /** the way to him: direction and metres */ to = 0;
  far = 99;
  /** nothing stands between them */ clear = false;
  /** 0 .. 1 he has found him */ sus = 0;
  found: () => void = () => {};
  private done = false;
  private gone = false;
  private hit = 0;
  private t = 0;
  private body = new THREE.Group();
  private lamp;
  constructor(
    private m: Run,
    private he: Person,
    private gun: THREE.Object3D,
    private aim: Aim,
    private glow: Glow,
    private dog: Gorgak,
  ) {
    const g = m.g,
      tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.13, 12).rotateX(Math.PI / 2).translate(0, LENS.y, LENS.z - 0.07), mats().dark),
      head = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 0.03, 14).rotateX(Math.PI / 2).translate(0, LENS.y, LENS.z - 0.012), mats().dark);
    this.body.add(tube, head);
    gun.add(this.body);
    g.engine.adopt(this.body);
    this.lamp = g.heritage?.lantern?.(true, WHITE);
    if (this.lamp) this.lamp.k = 0;
    m.each((dt) => this.step(dt), true);
    m.after(() => this.off());
  }
  off() {
    if (this.gone) return;
    this.gone = true;
    this.glow.begin();
    this.glow.end();
    this.body.removeFromParent();
    this.m.g.heritage?.lantern?.(false);
    this.m.g.ui.meter(null);
  }
  private step(dt: number) {
    if (this.gone || !dt || this.he.gone) return;
    const { he, aim } = this,
      e = 1 - Math.exp(-6 * dt);
    this.t += dt;
    this.looks(dt);
    const want = this.done ? this.to : (this.want ?? he.yaw + 0.42 * Math.sin(this.t * 1.5));
    if (this.done || this.want !== null) he.faceTo(V(he.position.x + Math.sin(want) * 5, he.position.y, he.position.z + Math.cos(want) * 5));
    else he.faceTo(null);
    aim.yaw += (Math.max(-TURNS, Math.min(TURNS, wrap(want - he.yaw))) - aim.yaw) * e;
    aim.pitch += ((this.done ? -Math.atan2(0.5, this.far) : DIP) - aim.pitch) * e;
    this.shine(dt);
  }
  /** What he sees: whoever stands, at once when he is near; whoever creeps, a little later; who lies low and still, never. */
  private looks(dt: number) {
    const { he, m } = this,
      g = m.g,
      P = g.player as unknown as Hero,
      eye = from.set(he.position.x, he.position.y + 1.6, he.position.z);
    if (P.rig) P.rig.bone('Head', head);
    else head.set(P.position.x, P.position.y + (P.crouching ? 1 : 1.65), P.position.z);
    /* also the least of him: his chest, if his head is behind something */ this.to = Math.atan2(P.position.x - he.position.x, P.position.z - he.position.z);
    this.far = flat(P.position, he.position);
    dir.subVectors(head, eye);
    const l = dir.length();
    this.clear = !g.physics.raycast(eye, dir.divideScalar(l || 1), Math.max(0.1, l - 0.45), SOLID);
    if (this.done) return;
    const low = head.y - P.position.y < LOW,
      moves = Math.hypot(P.velocity.x, P.velocity.z) > 0.4,
      steps = Math.hypot(g.input.move.x, g.input.move.y) > 0.2,
      side = Math.abs(wrap(this.to - he.yaw - this.aim.yaw * 0.5)),
      /* beside him he is noticed also out of the corner of his eye */ sees = this.clear && side < (this.far < 3 ? 1.9 : WIDE) && P.state === 'foot';
    if (steps && this.dog.calmed) this.dog.calm(0);
    let rate = -0.5;
    if (sees && !low && this.far < STANDS) rate = 1 / (0.3 + this.far * 0.07);
    else if (sees && moves && this.far < CREEPS) rate = 1 / (0.5 + this.far * 0.05);
    this.sus = Math.max(0, this.sus + (rate > 0 && m.tries > 1 ? rate * 0.6 : rate) * dt);
    g.ui.meter(this.sus > 0.05 ? NAME.sees : null, this.sus, 1);
    if (this.sus < 1) return;
    this.done = true;
    g.ui.meter(null);
    this.found();
  }
  private shine(dt: number) {
    const { m, gun, glow: l, lamp } = this,
      g = m.g,
      c = g.camera.position;
    gun.updateWorldMatrix(true, false);
    lens.copy(LENS).applyMatrix4(gun.matrixWorld);
    dir.set(0, 0, 1).transformDirection(gun.matrixWorld);
    /* from his shoulder: close to a wall the barrel may stand in it */ from.copy(lens).addScaledVector(dir, -0.75);
    const w = g.physics.raycast(from, dir, REACH, SOLID),
      far = (w ? w.dist : REACH) - 0.75,
      yaw = Math.atan2(dir.x, dir.z),
      dip = -Math.asin(dir.y);
    l.begin();
    if (far > 0.1) {
      l.cone(lens, yaw, dip, Math.min(far, 15), 0.12, TONES.beam, 0.15, 0.025);
      /* it dazzles only whoever it points at */ to.subVectors(c, lens).normalize();
      const at = Math.max(0, to.dot(dir));
      l.flash(lens, 0.03, TONES.beam, 1.5 * Math.min(1, at * 4));
      /* before the sight and the barrel, so that they cut nothing out of it */ if (at > 0)
        l.lamp(from.copy(lens).addScaledVector(to, 0.12), 0.16 + 0.6 * at ** 8, TONES.beam, 0.3 * at + 1.3 * at ** 6);
    }
    if (w) {
      const r = 0.12 + Math.max(0, far) * 0.115;
      to.copy(w.point).addScaledVector(w.normal, 0.035);
      l.spot(to, w.normal, r * 1.9, TONES.beam, 0.1);
      l.spot(to, w.normal, r, TONES.beam, 0.34);
    }
    if (lamp) {
      /* what it falls on throws light back at everything round it */ const near = Math.min(1.1, Math.max(0.35, far * 0.5));
      lamp.pos.copy(w ? w.point : from.copy(lens).addScaledVector(dir, 11)).addScaledVector(dir, w ? -near : 0);
      lamp.k += ((w ? 0.42 * near : 0.25) - lamp.k) * (1 - Math.exp(-10 * dt));
    }
    if (this.done && (this.hit -= dt) <= 0) {
      this.hit = 0.3;
      g.audio.play('gun_auto', { pos: lens });
      l.flash(lens, 0.34, TONES.fire, 1.4, 5, g.time * 60);
      this.aim.kick = 1;
      g.player.damage(26, this.he.position);
    } else this.aim.kick *= Math.exp(-12 * dt);
    l.end();
  }
}
const lens = V(),
  dir = V(),
  from = V(),
  to = V(),
  head = V();
