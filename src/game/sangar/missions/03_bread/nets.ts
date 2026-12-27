import * as THREE from 'three';
import { swing, THROW, LETS } from '../../../../combat/throw';
import { SOLID } from '../../../../core/physics';
import type { Nav } from '../../../../actors/nav';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import type { Gorgak } from '../../../team/wolf';
import { Cord } from '../../../chapter2/rope';
import type { Man } from '../../guards';
import { worn } from '../../hold';
import { flat, V } from '../../noise';
import type { P2 } from './place';
import { net, spread } from './props';
import { CUT } from './around_words';
/** The nets they have left: on the belt of a man, through the air, over Gorgak, and away with him until Arman cuts it. */
const REACH = 9,
  /** s between two throws */ PAUSE = 5,
  /** how near its middle he has to be, m */ OVER = 1.25,
  /** they pull so fast, one alone and two, m/s, and so far until he is gone */ PULL = [0.8, 1.35],
  AWAY = 24,
  BELT = worn('Spine2', new THREE.Matrix4().makeRotationZ(0.12).setPosition(0.02, -0.34, -0.17));
interface Told {
  thrown(k: Man): void;
  caught(k: Man): void;
  pulls(l: Man[]): void;
  freed(): void;
  gone(): void;
  /** these men do nothing else now; false: they are back in the fight */ busy(k: Man, on: boolean): void;
}
export class Nets {
  caught = false;
  private on = new Map<Man, THREE.Object3D>();
  private fly: { k: Man; t: number; from: V3 | null; to: V3; o: THREE.Mesh; secs: number; down?: boolean } | null = null;
  private rest = 0;
  private over: THREE.Mesh | null = null;
  private pull: Man[] = [];
  private ropes: Cord[] = [];
  private way = 0;
  private exit = 0;
  private since = 0;
  private cutting = false;
  constructor(
    private m: Run,
    private D: Gorgak,
    men: Man[],
    /** 0..1: how well they lead a running wolf */ private aim: number,
    private told: Told,
  ) {
    const g = m.g;
    for (const k of men) {
      const o = net();
      o.scale.setScalar(0.62);
      o.updateMatrix();
      o.applyMatrix4(BELT);
      const belt = new THREE.Group();
      belt.add(o);
      k.n.root.add(belt);
      g.engine.adopt(belt);
      this.on.set(k, belt);
      this.wear(k, belt);
    }
    g.interact.add({
      id: 'cut',
      pos: () => D.position,
      r: 2.3,
      label: CUT,
      priority: 9,
      enabled: () => this.caught && !this.cutting && g.player.state === 'foot',
      run: () => void this.cut().catch(() => {}),
    });
    m.after(() => {
      g.interact.remove('cut');
      this.end();
    }, true);
  }
  /** It hangs at his back and goes with him. */
  private wear(k: Man, belt: THREE.Object3D) {
    const act = k.n.act;
    belt.matrixAutoUpdate = false;
    k.n.act = (r: Rig, dt: number) => {
      act?.(r, dt);
      const j = r.key.Spine2;
      belt.matrix.compose(V().fromArray(r.mp, j * 3), new THREE.Quaternion().fromArray(r.mq, j * 4), V(1, 1, 1));
      const f = this.fly;
      if (f?.k === k && f.t < THROW) swing(r, f.t / THROW, null);
    };
  }
  has(k: Man) {
    return this.on.has(k);
  }
  get left() {
    return [...this.on.keys()].filter((k) => !k.down).length;
  }
  /** He throws if he can reach him. */
  try(k: Man) {
    const { D, m } = this,
      p = D.position;
    if (this.fly || this.caught || this.rest > 0 || !this.on.has(k) || k.down || k.n.caught || k.n.floored || D.gone) return false;
    const l = flat(k.pos, p);
    if (l > REACH || l < 1.5) return false;
    const a = V(k.pos.x, k.pos.y + 1.6, k.pos.z),
      b = V(p.x, p.y + 0.5, p.z).sub(a),
      d = b.length();
    if (m.g.physics.raycast(a, b.divideScalar(d), d - 0.5, SOLID)) return false;
    this.on.get(k)!.visible = false;
    this.on.delete(k);
    this.told.busy(k, true);
    k.n.faceTo(p);
    const o = spread();
    o.visible = false;
    m.g.scene.add(o);
    m.g.engine.adopt(o);
    m.after(() => o.removeFromParent());
    this.fly = { k, t: 0, from: null, to: V(), o, secs: 0.35 + l * 0.05 };
    this.told.thrown(k);
    return true;
  }
  update(dt: number) {
    this.rest -= dt;
    this.flying(dt);
    if (this.caught) this.pulling(dt);
  }
  private flying(dt: number) {
    const f = this.fly,
      { D, m } = this,
      p = D.position;
    if (!f) return;
    f.t += dt;
    if (f.k.down && !f.from) {
      this.fly = null;
      return;
    }
    if (f.t < LETS) return;
    if (!f.from) {
      const s = Math.sin(f.k.n.yaw),
        c = Math.cos(f.k.n.yaw);
      f.from = V(f.k.pos.x + s * 0.6 + c * 0.2, f.k.pos.y + 1.7, f.k.pos.z + c * 0.6 - s * 0.2);
      /* he aims at where Gorgak will be, and with a running wolf he aims too short */ const v = D.body.speed * f.secs * (this.aim + 0.35 * Math.random());
      f.to.set(p.x + Math.sin(D.body.yaw) * v, 0, p.z + Math.cos(D.body.yaw) * v);
      f.to.y = m.g.world.floorAt(f.to.x, f.to.z) + 0.5;
      f.o.visible = true;
      m.g.audio.play('net_throw', { pos: f.from });
    }
    const u = Math.min(1, (f.t - LETS) / f.secs);
    f.o.position.lerpVectors(f.from, f.to, u);
    f.o.position.y += Math.sin(Math.PI * u) * 1.1;
    f.o.scale.setScalar(0.3 + 0.7 * Math.min(1, u * 1.4));
    f.o.rotation.set(0.5 * (1 - u), f.t * 3, 0.3 * (1 - u));
    if (u < 1) return;
    if (!f.down) m.g.audio.play('net_fall', { pos: f.to });
    f.down = true;
    if (f.t < THROW) return;
    this.fly = null;
    this.rest = PAUSE;
    this.told.busy(f.k, false);
    if (flat(p, f.to) < OVER && !D.gone) return this.hold(f.k, f.o);
    f.o.position.y = m.g.world.floorAt(f.to.x, f.to.z);
    f.o.rotation.set(0, f.t * 3, 0);
    lean(m, f.o);
  }
  private hold(k: Man, flown: THREE.Mesh) {
    const { D, m } = this;
    flown.removeFromParent();
    this.caught = true;
    this.way = 0;
    this.pull = [];
    D.heel();
    D.freeze(true);
    D.body.rest = 'lie';
    m.g.audio.play('wolf_yelp', { pos: D.position, vol: 0.9 });
    this.since = m.g.time;
    this.over = spread(1.15, 0.52);
    m.g.scene.add(this.over);
    m.g.engine.adopt(this.over);
    this.exit = this.lane();
    this.told.caught(k);
  }
  /** Which way they pull him: open ground, away from Arman. */
  private lane() {
    const g = this.m.g,
      p = this.D.position,
      P = g.player.position,
      nav = (g.npcs as unknown as { nav: Nav }).nav,
      from = Math.atan2(p.x - P.x, p.z - P.z);
    for (const l of [AWAY, AWAY / 2, 5])
      for (let i = 0; i < 16; i++) {
        const w = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39;
        if (nav.open(p.x, p.z, p.x + Math.sin(w) * l, p.z + Math.cos(w) * l, p.y) && bare(this.m, p, w, l)) return w;
      }
    return from;
  }
  /** `men`: who can come, the nearest first. */
  come(men: Man[]) {
    if (!this.caught) return;
    this.pull = this.pull.filter((k) => !k.down && !k.n.caught && !k.n.floored);
    for (const k of men) {
      /* of the last two one pulls, the other shoots */ if (this.pull.length >= Math.min(2, men.length - 1 || 1)) break;
      if (this.pull.includes(k) || k.down || k.n.caught || k.n.floored || flat(k.pos, this.D.position) > 60) continue;
      this.pull.push(k);
      this.told.busy(k, true);
    }
  }
  private drag: ReturnType<Run['g']['audio']['loop']> | null = null;
  private stepT = 0;
  private growl = 0;
  private pulling(dt: number) {
    const { D, m } = this,
      g = m.g,
      p = D.position,
      w = this.exit,
      s = Math.sin(w),
      c = Math.cos(w),
      /* each has a place before him, a rope in his hands */ place = (i: number) => ({
        x: p.x + s * 2.3 + c * (i ? -0.7 : 0.7),
        z: p.z + c * 2.3 - s * (i ? -0.7 : 0.7),
      }),
      there = this.pull.filter((k, i) => !k.down && !k.n.caught && flat(k.pos, place(i)) < 1.4);
    if ((this.growl -= dt) < 0) {
      this.growl = 2.6 + Math.random() * 2;
      D.act(Math.random() < 0.5 ? 'growl' : 'yelp');
    }
    if ((this.stepT -= dt) < 0) {
      this.stepT = 0.4;
      this.pull.forEach((k, i) => {
        const q = place(i),
          far = flat(k.pos, q);
        void k.n.walkTo(q.x + s * (far < 1.4 ? 1.2 : 0), q.z + c * (far < 1.4 ? 1.2 : 0), { run: far > 3, stop: 0.2 });
      });
    }
    const goes = !!there.length && !this.cutting;
    this.drag ??= g.audio.loop('net_drag', { pos: p, vol: 0 });
    this.drag.set({ pos: p, vol: goes ? 1 : 0 });
    if (goes) {
      if (!this.way) this.told.pulls(there);
      const v = PULL[there.length - 1] * dt;
      this.way += v;
      D.body.put(p.x + s * v, p.z + c * v, w, g.world.floorAt(p.x + s * v, p.z + c * v, p.y + 0.8));
      D.body.rest = 'lie';
      if (this.way > AWAY) {
        this.caught = false;
        this.told.gone();
        return;
      }
    }
    const o = this.over!,
      /* he goes down under it */ up = 1 + 0.7 * Math.max(0, 1 - (g.time - this.since) / 0.9);
    o.position.copy(p);
    o.rotation.set(0, w, 0);
    o.scale.set(1 + 0.03 * Math.sin(g.time * 9), up, 1 + 0.03 * Math.cos(g.time * 7));
    lean(m, o);
    this.pull.forEach((k, i) => {
      const on = there.includes(k) && !!k.n.rig;
      let r = this.ropes[i];
      if (!r && on) r = this.ropes[i] = new Cord(g, 7, 0.012);
      if (!r) return;
      r.o.visible = on;
      if (!on) return;
      const a = k.n.rig!.bone('R_Hand', V()),
        b = V(p.x + s * 1.05 + c * (i ? -0.25 : 0.25), p.y + 0.08, p.z + c * 1.05 - s * (i ? -0.25 : 0.25));
      r.set(
        Array.from({ length: 7 }, (_, q) =>
          a
            .clone()
            .lerp(b, q / 6)
            .setY(a.y + (b.y - a.y) * (q / 6) - 0.1 * Math.sin((Math.PI * q) / 6)),
        ),
      );
    });
    if (this.ropes[1] && this.pull.length < 2) this.ropes[1].o.visible = false;
  }
  private async cut() {
    const { m, D } = this,
      P = m.g.player;
    this.cutting = true;
    try {
      P.setControl(false);
      P.teleport(P.position.x, P.position.z, Math.atan2(D.position.x - P.position.x, D.position.z - P.position.z), P.position.y);
      const done = P.play('pickup');
      await m.wait(0.2);
      m.g.audio.play('net_cut', { pos: D.position });
      await m.guard(done);
    } finally {
      this.cutting = false;
      if (!m.over) P.setControl(true);
    }
    if (!this.caught) return;
    this.end();
    /* what is left of it lies there */ const o = spread(1.1);
    o.position.copy(D.position);
    m.g.scene.add(o);
    m.g.engine.adopt(o);
    lean(m, o);
    m.after(() => o.removeFromParent());
    this.rest = PAUSE;
    this.told.freed();
  }
  private end() {
    const was = this.caught;
    this.caught = false;
    this.over?.removeFromParent();
    this.over = null;
    this.drag?.stop();
    this.drag = null;
    for (const r of this.ropes) {
      r.o.removeFromParent();
      r.o.geometry.dispose();
    }
    this.ropes = [];
    for (const k of this.pull) if (!k.down) this.told.busy(k, false);
    this.pull = [];
    if (!was) return;
    this.D.freeze(false);
    this.D.body.rest = 'stand';
    this.D.heel();
  }
}
type V3 = THREE.Vector3;
/** Nothing but the ground on this way: nobody is pulled over a boulder. */
function bare(m: Run, p: P2, w: number, l: number) {
  const g = m.g.world;
  for (let i = 1; i <= l; i++)
    for (const e of [-0.8, 0.8]) {
      const x = p.x + Math.sin(w) * i + Math.cos(w) * e,
        z = p.z + Math.cos(w) * i - Math.sin(w) * e;
      if (g.floorAt(x, z) - g.heightAt(x, z) > 0.2) return false;
    }
  return true;
}
/** It lies as the ground lies. */
function lean(m: Run, o: THREE.Object3D) {
  const p = o.position,
    h = (x: number, z: number) => m.g.world.floorAt(p.x + x, p.z + z),
    n = V(h(-0.8, 0) - h(0.8, 0), 1.6, h(0, -0.8) - h(0, 0.8)).normalize();
  o.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n));
  p.y = h(0, 0) + 0.02;
}
