import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { SOLID } from '../../../../core/physics';
import { mats } from '../../../life/things';
import type { Run } from '../../../run';
import type { V3 } from '../../../../core/types';
import { TONES, type Glow } from '../../glow';
import type { Aim } from '../../hold';
import { V, wrap } from '../../noise';
import { Sight } from '../../sight';
import { NAME } from './lane_words';
/** A torch under the barrel of a man who searches, and his eyes. The light goes where the gun points, and only what it falls on is lit. */
const LENS = V(0, 0.004, 0.71),
  /** metres it reaches */ REACH = 26,
  /** the barrel turns so far to each side of his body, radians, and hangs down so much */ TURNS = 0.75,
  DIP = -0.13,
  /** half of what he looks at, radians, and how far he makes out a man in full light, metres */ WIDE = 1.15,
  SEES = 32,
  /** so sure he goes to look, and from then on he needs so many seconds more */ HALF = 0.5,
  SURE = 1.5,
  WHITE = new THREE.Color(1, 0.93, 0.8);
export class Torch {
  /** where he wants the light, or null: to and fro over his way */ want: number | null = null;
  /** how much of Arman he sees, and how light he is */ sight: Sight;
  bright = 0;
  /** he has seen something, there: whoever leads him takes it back */ saw = false;
  last = V();
  private armed = true;
  /** where his light falls */ private spot: V3 | null = null;
  /** 0 .. 1 he has found him */ sus = 0;
  found: () => void = () => {};
  private done = false;
  private gone = false;
  private hit = 0.35;
  private t = 0;
  private body = new THREE.Group();
  private lamp;
  constructor(
    private m: Run,
    private he: Person,
    private gun: THREE.Object3D,
    private aim: Aim,
    private glow: Glow,
    /** what else throws light on somebody there, 0..1 */ private light: (p: V3) => number,
  ) {
    const g = m.g,
      tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.13, 12).rotateX(Math.PI / 2).translate(0, LENS.y, LENS.z - 0.07), mats().dark),
      head = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 0.03, 14).rotateX(Math.PI / 2).translate(0, LENS.y, LENS.z - 0.012), mats().dark);
    this.sight = new Sight(g);
    this.body.add(tube, head);
    gun.add(this.body);
    g.engine.adopt(this.body);
    this.lamp = g.heritage?.lantern?.(true, WHITE);
    if (this.lamp) this.lamp.k = 0;
    m.each((dt) => this.step(dt), true);
    m.after(() => this.off());
  }
  /** where his light points now */ get yaw() {
    return this.he.yaw + this.aim.yaw;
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
    const want = this.done ? this.sight.to : (this.want ?? he.yaw + 0.42 * Math.sin(this.t * 1.5));
    if (this.done || this.want !== null) he.faceTo(V(he.position.x + Math.sin(want) * 5, he.position.y, he.position.z + Math.cos(want) * 5));
    else he.faceTo(null);
    aim.yaw += (Math.max(-TURNS, Math.min(TURNS, wrap(want - he.yaw))) - aim.yaw) * e;
    aim.pitch += ((this.done ? -Math.atan2(0.5, this.sight.far) : DIP) - aim.pitch) * e;
    this.shine(dt);
  }
  /** Light on Arman: of the night and its fires, of the torch itself, and what comes back from the place it falls on. */
  private lit(P: V3) {
    to.copy(P)
      .setY(P.y + 0.9)
      .sub(lens);
    const l = to.length(),
      off = to.angleTo(ray),
      near = this.spot ? Math.max(0, 1 - this.spot.distanceTo(P) / 3) : 0;
    return Math.min(1, this.light(P) + (l < REACH ? Math.max(0, Math.min(1, (0.21 - off) / 0.09)) : 0) + 0.35 * near);
  }
  /** He sees what a man would see. Half sure he turns to it and goes to look; quite sure he shoots. */
  private looks(dt: number) {
    const { he, m, sight } = this,
      g = m.g,
      P = g.player.position;
    from.set(he.position.x, he.position.y + 1.6, he.position.z);
    this.bright = this.lit(P);
    let rate = sight.rate(dt, from, { yaw: he.yaw + this.aim.yaw * 0.5, reach: SEES, wide: WIDE, lit: this.bright });
    if (this.done) return;
    if (m.tries > 1) rate *= 0.7;
    /* he makes sure of it before he shoots: time to get out of his light */ if (this.sus >= HALF && sight.far > 4) rate = Math.min(rate, HALF / SURE);
    this.sus = Math.max(0, this.sus + (rate || -0.35) * dt);
    g.ui.meter(this.sus > 0.05 ? NAME.sees : null, this.sus, 1);
    /* the trucks beside him already keep the music near */ if (this.sus > 0.1) g.audio.danger?.(this.sus);
    if (rate && this.sus > 0.3) this.last.copy(P);
    if (this.sus < 0.3) this.armed = true;
    if (this.sus >= HALF && this.armed) {
      this.armed = false;
      this.saw = true;
    }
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
    ray.copy(dir.set(0, 0, 1).transformDirection(gun.matrixWorld));
    /* from his shoulder: close to a wall the barrel may stand in it */ from.copy(lens).addScaledVector(dir, -0.75);
    const w = g.physics.raycast(from, dir, REACH, SOLID),
      far = (w ? w.dist : REACH) - 0.75,
      yaw = Math.atan2(dir.x, dir.z),
      dip = -Math.asin(dir.y);
    to.copy(g.player.position)
      .setY(g.player.position.y + 0.9)
      .sub(lens);
    /* metres to him, if he stands in it: behind him there is no haze */ const hit = this.sight.part > 0.12 && ray.angleTo(to) < 0.16 ? to.length() : 99;
    l.begin();
    if (far > 0.1) {
      l.cone(lens, yaw, dip, Math.min(far, 15, Math.max(0.3, hit - 0.5)), 0.12, TONES.beam, 0.15, 0.025);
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
    this.spot = w ? w.point : null;
    /* the picture shows that it falls on him */ const body = hit < far;
    if (lamp) {
      /* what it falls on throws light back at everything round it */ const near = Math.min(1.1, Math.max(0.35, far * 0.5));
      lamp.pos
        .copy(body ? from.copy(lens).addScaledVector(dir, hit) : w ? w.point : from.copy(lens).addScaledVector(dir, 11))
        .addScaledVector(dir, body ? -2.4 : w ? -near : 0);
      lamp.k += ((body ? 0.45 : w ? 0.42 * near : 0.25) - lamp.k) * (1 - Math.exp(-10 * dt));
    }
    if (this.done && this.sight.part > 0.12 && (this.hit -= dt) <= 0) {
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
  ray = V();
