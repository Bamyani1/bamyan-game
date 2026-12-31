import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Rig } from '../actors/rig';
import { G, SOLID } from '../core/physics';
import type { V3 } from '../core/types';
import { Glow, TONES } from '../game/sangar/glow';
import { holy } from '../city/holy';
import type { War } from './index';
/** How a hand grenade is thrown, by soldiers and by Jan Mohsen. */
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V(),
  soft = (x: number) => x * x * (3 - 2 * x),
  clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(h, x));
/** Seconds of a throw, when it leaves the hand, and where the arm waits while he aims it. */ export const THROW = 0.95,
  LETS = 0.52;
const WAIT = 0.36;
/** How far he throws. */ const FAR = 30;
export const FRAG = { fuse: 3.4, damage: 110, radius: 6 } as const;
/** With what speed it leaves the hand to come down there. */
export function cast(from: V3, at: V3, out = V()) {
  const t = 0.5 + Math.hypot(at.x - from.x, at.z - from.z) * 0.045;
  return out.set((at.x - from.x) / t, (at.y + 0.1 - from.y) / t + 4.9 * t, (at.z - from.z) / t);
}
/** The left arm, `t` 0..1: back over the shoulder and forward; `egg` lies in the hand. */
export function swing(r: Rig, t: number, egg: THREE.Object3D | null) {
  const o = r.palms[0],
    w = soft(clamp(Math.min(t / 0.18, (1 - t) / 0.25), 0, 1)),
    back = soft(clamp(t / 0.42, 0, 1)),
    k = soft(clamp((t - 0.42) / 0.2, 0, 1));
  r.local('Spine2', a);
  b.set(a.x + 0.34, a.y + 0.12 + 0.25 * back, a.z + 0.2 - 0.5 * back);
  c.set(a.x + 0.2, a.y + 0.22, a.z + 0.62);
  b.lerp(c, k);
  b.y += 0.28 * Math.sin(Math.PI * k);
  o.p.lerp(b, w);
  o.f.lerp(c.set(0.1, 0.9 - 0.7 * k, -0.3 + 1.1 * k).normalize(), w).normalize();
  o.n.lerp(c.set(0, 0.3 - 1.1 * k, 0.95 - 0.4 * k).normalize(), w).normalize();
  o.w = 1;
  o.grip = 0.8 - 0.5 * k;
  if (egg) {
    egg.visible = t > 0.1;
    egg.position.copy(o.p).addScaledVector(o.n, 0.035);
  }
  r.twist += (0.45 * back - 0.75 * k) * w;
  /* the whole body throws */ r.bend += (0.4 * k - 0.12 * back) * w;
}
/** Jan's own grenades: 3 held shows where it flies, let go it flies; the right mouse button puts it away again. */
export class Thrower {
  /** how many he has */ count = 0;
  /** how many he can carry; 0: he takes none from the ground, for missions that use 3 for something else */ most = 0;
  private t = 0;
  private held = false;
  private gone = false;
  private egg: THREE.Mesh | null = null;
  private to = V();
  private vel = V();
  private glow: Glow | null = null;
  private path: V3[] = [];
  private good = false;
  constructor(private war: War) {}
  /** One is in his hand. */ get busy() {
    return this.t > 0;
  }
  /** Put away; what has left the hand flies on. */
  stop() {
    this.t = 0;
    this.held = false;
    this.war.frags.back(this.egg);
    this.egg = null;
    this.show(false);
  }
  clear() {
    this.stop();
    this.count = this.most = 0;
    this.glow?.mesh.removeFromParent();
    this.glow?.mesh.geometry.dispose();
    this.glow = null;
  }
  find(n: number) {
    const was = this.count;
    this.count = Math.max(was, Math.min(this.most, was + n));
  }
  step(dt: number, can: boolean, root: THREE.Object3D) {
    const w = this.war,
      i = w.g.input;
    if (!this.t) {
      if (!can || this.count <= 0 || !i.pressed('Digit3')) return;
      this.t = 1e-3;
      this.held = true;
      this.gone = false;
      this.egg = w.frags.take(root);
      this.egg.visible = false;
      w.g.audio.play('gun_up', { pos: root.position, vol: 0.4 });
    }
    if (!this.gone && (!can || i.mouse.rightHit)) return this.stop();
    if (this.held && !i.down('Digit3')) {
      this.held = false;
      this.aim();
      if (!this.good) return this.stop();
    }
    this.t += dt;
    if (this.held) {
      this.t = Math.min(this.t, WAIT);
      this.aim();
    }
    this.show(this.held && this.good);
    if (!this.gone && this.t >= LETS) this.lob(root);
    if (this.t >= THROW) this.t = 0;
  }
  /** After his arms have taken the gun. */ pose(r: Rig) {
    if (this.t) swing(r, this.t / THROW, this.egg);
  }
  /** The spot in the middle of the picture, as far as he can throw. */
  private aim() {
    const g = this.war.g,
      C = g.camera,
      P = g.player.position;
    C.getWorldDirection(a);
    const h = g.physics.raycast(C.position, a, 60, SOLID | G.VEHICLE | G.PROP | G.NPC),
      man = !!h && !!((h.collider.collisionGroups() >>> 16) & G.NPC);
    if (h) this.to.copy(h.point).addScaledVector(h.normal, 0.1);
    else this.to.copy(C.position).addScaledVector(a, FAR + 6);
    const l = Math.hypot(this.to.x - P.x, this.to.z - P.z),
      k = Math.min(1, FAR / (l || 1));
    this.to.x = P.x + (this.to.x - P.x) * k;
    this.to.z = P.z + (this.to.z - P.z) * k;
    if (!h || k < 1 || man) /* at his feet */ this.to.y = g.world.floorAt(this.to.x, this.to.z, Math.max(P.y, this.to.y) + 1.2);
    this.good = l > 2 && !holy(g, this.to);
    /* the way it really takes, up to the first thing it meets */ a.subVectors(this.to, P).setY(0).normalize();
    const p = b.copy(P).addScaledVector(a, 0.35);
    p.x += a.z * 0.22;
    p.z -= a.x * 0.22;
    p.y += g.player.crouching ? 1.4 : 1.95;
    const v = cast(p, this.to, this.vel).clone();
    this.path = [p.clone()];
    for (let n = 0; n < 40; n++) {
      const q = p.clone().addScaledVector(v, 0.06);
      v.y -= 0.588;
      const L = q.distanceTo(p),
        s = g.physics.raycast(p, c.subVectors(q, p).divideScalar(L), L, SOLID | G.VEHICLE | G.PROP);
      this.path.push(s ? s.point : q);
      if (s) break;
      p.copy(q);
    }
  }
  private lob(root: THREE.Object3D) {
    const w = this.war,
      r = (w.g.player as unknown as Hero).rig,
      o = V();
    this.gone = true;
    this.count--;
    w.frags.back(this.egg);
    this.egg = null;
    if (r) r.bone('L_Hand', o);
    else o.copy(root.position).setY(root.position.y + 1.8);
    w.g.audio.play('swing', { pos: o, vol: 0.6 });
    w.lob({ from: o, vel: cast(o, this.to), by: w.me, ...FRAG });
  }
  private show(on: boolean) {
    if (!this.glow) {
      if (!on) return;
      this.glow = new Glow(this.war.g);
      this.war.g.scene.add(this.glow.mesh);
      this.war.g.engine.adopt(this.glow.mesh);
    }
    const l = this.glow;
    l.begin();
    if (on) {
      /* as wide for the eye far away as near, and brighter by day */ const q = this.path,
        e = q[q.length - 1],
        C = this.war.g.camera.position,
        k = 0.7 + 1.9 * this.war.g.sky.day;
      for (let i = 1; i < q.length; i += 2) l.streak(q[i - 1], q[i], 0.012 + 0.0026 * q[i].distanceTo(C), TONES.mine, k);
      l.ring(e.x, e.z, 0.45, 0.4, TONES.mine, k, e.y);
      l.ring(e.x, e.z, FRAG.radius, 0.7, TONES.found, k * 0.42, e.y);
    }
    l.end();
  }
}
