import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { look } from '../../../../combat/foe';
import { level } from '../../../../combat/levels';
import { gunModel } from '../../../../combat/models';
import type { Vehicle } from '../../../../core/types';
import type { Car } from '../../../../vehicles/car';
import { onRoad } from '../../../kit';
import type { Run } from '../../../run';
import { Glow, TONES, type Tone } from '../../glow';
import { mount } from '../../props';
import { THEM } from '../../words';
import type { Bird } from './bird';
import type { P2 } from './place';
import { HUD } from './words';
/**
 * Gun pickups under her way. Each looks for the drone with its lamp, holds the light on it for a moment, and then shoots a burst at where it would be if it flew straight on: whoever turns in that moment is missed.
 * The lower she flies, the later they see her over the roofs.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  { sin, cos, max, min, hypot, atan2, random } = Math,
  a = V(),
  b = V(),
  c = V(),
  WARN = 1.7,
  SHOTS = 14,
  GAP = 0.105,
  /** m/s of a round */ FAST = 560,
  /** how near a round has to come, and what it does */ HIT = 2.7,
  HARM = 5.5,
  BEAM: Tone = [0.9, 0.95, 1];
interface Gun {
  at: THREE.Vector3;
  yaw: number;
  car: Vehicle | null;
  head: THREE.Object3D | null;
  man: Person | null;
  mode: 'dark' | 'seek' | 'warn' | 'fire';
  t: number;
  rest: number;
  left: number;
  next: number;
  /** where the drone was going when he made up his mind */ p: THREE.Vector3;
  v: THREE.Vector3;
  aim: THREE.Vector3;
  /** stands on the ground as it is drawn from near */ firm?: boolean;
}
interface Round {
  p: THREE.Vector3;
  d: THREE.Vector3;
  t: number;
  hit: boolean;
  by: Gun;
}
export class Flak {
  readonly guns: Gun[];
  /** nobody shoots while this is true */ hush = false;
  bursts = 0;
  /** seconds until the next one may aim */ private lull = 0;
  private rounds: Round[] = [];
  private glow: Glow;
  private told = '';
  private soft: number;
  constructor(
    private m: Run,
    places: P2[],
    private bird: () => Bird | null,
  ) {
    const g = m.g;
    this.soft = max(0.55, 1 - 0.15 * m.tries) * level(g).harm;
    this.guns = places.map(([x, z]) => {
      const r = onRoad(g, x, z, 6, 200);
      return { at: V(r.x, r.y, r.z), yaw: r.yaw, car: null, head: null, man: null, mode: 'dark', t: 0, rest: 1 + random(), left: 0, next: 0, p: V(), v: V(), aim: V(r.x, r.y + 90, r.z) };
    });
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    m.after(() => this.end());
  }
  /** Metres from which this gun sees it: over the roofs later than in the open sky. */
  static sight = (high: number) => 300 + min(high, 200) * 2.6;
  private stand(q: Gun, i: number) {
    const g = this.m.g,
      id = 'flak' + i;
    q.at.y = g.world.heightAt(q.at.x, q.at.z);
    q.car = this.m.car(id, 'hilux', { x: q.at.x, z: q.at.z, y: q.at.y, yaw: q.yaw }, { color: 0x5d5646, locked: true });
    const o = mount();
    o.position.set(0, 0, 0.1);
    q.car.cargo.add(o);
    g.engine.adopt(o);
    const head = (q.head = o.getObjectByName('head')!);
    void gunModel(g, 'dshk').then((w) => {
      g.engine.adopt(w.o);
      head.add(w.o);
    });
    const L = look('gunner', 20 + i),
      n = (q.man = this.m.person(id + 'man', L.model, THEM.one, { x: q.at.x + 2.4, z: q.at.z, y: q.at.y, yaw: q.yaw }, { look: L.look }) as unknown as Person);
    n.foe = true;
    n.aboard = (p) => {
      const w = atan2(q.aim.x - q.at.x, q.aim.z - q.at.z);
      o.getWorldPosition(p);
      p.x -= sin(w) * 1.02;
      p.z -= cos(w) * 1.02;
      p.y += 0.03;
      return w;
    };
  }
  private clear(q: Gun) {
    q.man?.remove();
    q.car?.remove();
    q.man = q.car = q.head = null;
    q.firm = false;
  }
  /** Is there a hill between them? */
  private open(q: Gun, p: THREE.Vector3) {
    const W = this.m.g.world,
      y = q.at.y + 2.6;
    for (let k = 0.15; k < 0.95; k += 0.1) if (W.heightAt(q.at.x + (p.x - q.at.x) * k, q.at.z + (p.z - q.at.z) * k) > y + (p.y - y) * k + 1) return false;
    return true;
  }
  tick(dt: number) {
    const B = this.bird(),
      g = this.m.g,
      G = this.glow;
    G.begin();
    let sign = '';
    this.lull -= dt;
    this.guns.forEach((q, i) => {
      if (!B) return;
      const d = hypot(B.p.x - q.at.x, B.p.z - q.at.z);
      if (!q.car && d < 620) this.stand(q, i);
      if (q.car && d > 900) this.clear(q);
      if (!q.car) return;
      /* it came before the fine ground: now it stands on that */ if (!q.firm && g.world.known(q.at.x, q.at.z)) {
        q.firm = true;
        q.at.y = g.world.heightAt(q.at.x, q.at.z);
        (q.car as Car).place(q.at.x, q.at.z, q.yaw, q.at.y);
      }
      const from = a.copy(q.at).setY(q.at.y + 2.3),
        sees = !this.hush && !B.lost && d < Flak.sight(B.high) && this.open(q, B.p);
      q.t += dt;
      q.rest -= dt;
      if (!sees && q.mode !== 'fire') q.mode = 'dark';
      if (q.mode === 'dark' && sees) {
        q.mode = 'seek';
        q.t = 0;
      }
      /* one at a time: she can turn away from one light, not from two */ if (q.mode === 'warn' || q.mode === 'fire') this.lull = 0.9;
      if (q.mode === 'seek' && q.t > 0.9 && q.rest <= 0 && this.lull <= 0) {
        this.lull = 0.9;
        q.mode = 'warn';
        q.t = 0;
        g.audio.play('gun_ready', { pos: B.p, vol: 1 });
      }
      if (q.mode === 'warn') {
        if (q.t < WARN - 0.75) {
          q.p.copy(B.p);
          q.v.copy(B.f.v);
        }
        if (q.t > WARN) {
          q.mode = 'fire';
          q.left = SHOTS;
          q.next = 0;
          q.t = 0;
          this.bursts++;
        }
      }
      if (q.mode === 'fire') {
        if ((q.next -= dt) <= 0) {
          q.next = GAP;
          q.left--;
          this.fire(q, from);
        }
        if (q.left <= 0) {
          q.mode = 'seek';
          q.t = 0;
          q.rest = 3.2 + random() * 1.6;
        }
      }
      /* the lamp wanders first, then it has it */ const wide = q.mode === 'seek' ? max(0, 1 - q.t / 0.9) * 40 + 6 : q.mode === 'warn' ? 0 : 3;
      if (q.mode !== 'fire') q.aim.lerp(b.copy(B.p).add(c.set(sin(g.time * 1.7 + i) * wide, 0, cos(g.time * 1.3 + i) * wide)), min(1, dt * (q.mode === 'dark' ? 0.6 : 6)));
      if (q.head && q.car) q.head.rotation.set(-atan2(q.aim.y - from.y, hypot(q.aim.x - from.x, q.aim.z - from.z)), atan2(q.aim.x - from.x, q.aim.z - from.z) - q.car.yaw, 0, 'YXZ');
      if (q.mode === 'dark') return;
      const hot = q.mode !== 'seek';
      b.copy(q.aim).sub(from);
      const l = b.length();
      b.multiplyScalar(min(1.15, 1.06)).add(from);
      for (const w of [2.6, 1.3]) G.streak(b, from, w + l * 0.004, hot ? TONES.found : BEAM, hot ? 0.34 : 0.2);
      G.lamp(from, hot ? 5 : 3.4, hot ? TONES.found : BEAM, 0.9);
      if (q.mode === 'warn' || q.mode === 'fire') sign = this.where(B, q);
    });
    for (const r of this.rounds) {
      const was = b.copy(r.p).addScaledVector(r.d, r.t * FAST);
      r.t += dt;
      const now = c.copy(r.p).addScaledVector(r.d, r.t * FAST);
      if (B && !r.hit && !B.lost) {
        const u = a.subVectors(now, was),
          l = u.length() || 1,
          k = max(0, min(1, (B.p.x - was.x) * (u.x / l / l) + (B.p.y + 1 - was.y) * (u.y / l / l) + (B.p.z - was.z) * (u.z / l / l)));
        u.multiplyScalar(k).add(was);
        const gap = hypot(u.x - B.p.x, u.y - B.p.y - 1, u.z - B.p.z);
        if (gap < HIT) {
          r.hit = true;
          B.hurt(HARM * this.soft);
        } else if (gap < 14 && random() < 0.3) g.audio.play('bullet_by', { pos: u.clone(), vol: 0.8 });
      }
      if (r.t > 0.02) G.streak(a.copy(now).addScaledVector(r.d, -min(26, r.t * FAST)), now, 0.16 + g.camera.position.distanceTo(now) * 0.0011, TONES.fire, 1);
    }
    this.rounds = this.rounds.filter((r) => r.t < 1.9 && !r.hit);
    G.end();
    if (sign !== this.told) B?.sign((this.told = sign));
  }
  private where(B: Bird, q: Gun) {
    const w = atan2(q.at.x - B.p.x, q.at.z - B.p.z) - B.f.yaw,
      s = atan2(sin(w), cos(w));
    return (Math.abs(s) < 0.5 ? HUD.ahead : Math.abs(s) > 2.5 ? HUD.behind : s > 0 ? HUD.left : HUD.right)[0];
  }
  private fire(q: Gun, from: THREE.Vector3) {
    const g = this.m.g,
      /* the place where it meets a drone that has not turned */ lead = c.copy(q.p),
      late = q.t + 0.75;
    let fly = lead.distanceTo(from) / FAST;
    for (let k = 0; k < 2; k++) {
      lead.copy(q.p).addScaledVector(q.v, late + fly);
      fly = lead.distanceTo(from) / FAST;
    }
    const n = lead.distanceTo(from),
      w = 1.3 + n * 0.0075,
      r = () => (random() + random() - 1) * w;
    lead.x += r();
    lead.y += 1 + r() * 0.7;
    lead.z += r();
    q.aim.copy(lead);
    const d = lead.clone().sub(from).normalize(),
      p = from.clone().addScaledVector(d, 1.2);
    this.rounds.push({ p, d, t: 0, hit: false, by: q });
    if (g.camera.position.distanceTo(from) < 700) this.glow.flash(p, 1.6, TONES.fire, 1, 5, random() * 3);
    g.audio.play('gun_heavy', { pos: p, vol: 1, rate: 0.97 + random() * 0.06 });
  }
  end() {
    for (const q of this.guns) this.clear(q);
    this.rounds = [];
    this.glow.mesh.removeFromParent();
  }
}
