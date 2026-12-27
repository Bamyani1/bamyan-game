import * as THREE from 'three';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { scarfOf } from '../01_night/door_things';
import type { Offer } from './offer';
/** Farhad's scarf: under Gorgak, before his nose, in Arman's hands. */
const { sin, cos, min, max, PI } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
const ALONG = 36,
  ACROSS = 8,
  /** metres: what hangs over each hand, and between them */ TAIL = 0.34,
  SAG = 0.52,
  WIDE = 0.15;
const p = V(0, 0, 0),
  q = V(0, 0, 0),
  side = V(0, 0, 0),
  out = V(0, 0, 0);
/** A long cloth over two hands. */
export class Drape {
  readonly o: THREE.Mesh;
  constructor(m: Run, mat: THREE.Material) {
    const g = new THREE.PlaneGeometry(1, 1, ACROSS, ALONG);
    this.o = new THREE.Mesh(g, mat);
    this.o.frustumCulled = false;
    this.o.castShadow = this.o.receiveShadow = true;
    this.o.visible = false;
    m.g.scene.add(this.o);
    m.g.engine.adopt(this.o);
    m.after(() => {
      this.o.removeFromParent();
      g.dispose();
    });
  }
  /** From the left hand to the right one, both in the world. `k`: how much of it hangs free. */
  hang(l: V3, r: V3, t: number, k = 1) {
    const P = this.o.geometry.getAttribute('position') as THREE.BufferAttribute,
      d = l.distanceTo(r),
      deep = Math.sqrt(max(0, (SAG * k) ** 2 - d * d)) * 0.5;
    out
      .subVectors(r, l)
      .cross(V(0, 1, 0))
      .normalize();
    for (let i = 0; i <= ALONG; i++) {
      const s = (i / ALONG) * 3;
      if (s < 1)
        p.copy(l)
          .add(q.set(0, -TAIL * k * (1 - s), 0))
          .addScaledVector(out, 0.03 * sin(t * 1.7) * (1 - s));
      else if (s <= 2) p.lerpVectors(l, r, s - 1).setY(l.y + (r.y - l.y) * (s - 1) - deep * sin(PI * (s - 1)));
      else
        p.copy(r)
          .add(q.set(0, -TAIL * 1.25 * k * (s - 2), 0))
          .addScaledVector(out, 0.03 * sin(t * 1.7 + 1) * (s - 2));
      /* gathered where a hand holds it */ const free = min(1, 0.5 + 1.5 * min(Math.abs(s - 1), Math.abs(s - 2)));
      side.copy(out);
      for (let j = 0; j <= ACROSS; j++) {
        const v = j / ACROSS - 0.5,
          fold = 0.014 * sin(v * 17 + sin(s * 2.1) * 1.4) * free;
        q.copy(p).addScaledVector(side, v * WIDE * free);
        /* on the hands it lies flat, where it hangs its folds go outwards */ if (s < 1 || s > 2) q.addScaledVector(V(side.z, 0, -side.x), fold);
        else q.y += fold + 0.012;
        P.setXYZ(i * (ACROSS + 1) + j, q.x, q.y, q.z);
      }
    }
    P.needsUpdate = true;
    this.o.geometry.computeVertexNormals();
  }
}
export class Scarf {
  readonly down = scarfOf();
  readonly drape: Drape;
  private t = 0;
  constructor(
    private m: Run,
    at: V3,
    yaw: number,
  ) {
    const o = this.down;
    this.drape = new Drape(m, o.material as THREE.Material);
    o.scale.set(0.82, 0.9, 0.82);
    o.rotation.y = yaw;
    this.put(at);
    m.g.scene.add(o);
    m.g.engine.adopt(o);
    m.after(() => o.removeFromParent());
  }
  put(at: { x: number; z: number }) {
    this.down.position.set(at.x, this.m.g.world.floorAt(at.x, at.z, this.m.g.player.position.y + 1) + 0.005, at.z);
  }
  /** With both hands off the ground, held in the light, and into his jacket. `on` when he has it before his eyes; it stays there until that is over. */
  async take(O: Offer, on: () => Promise<unknown>) {
    const { m, down, drape } = this,
      g = m.g,
      l = V(0, 0, 0),
      r = V(0, 0, 0),
      low = [V(0, 0, 0), V(0, 0, 0)];
    let t = 0,
      up = 0,
      away = 0,
      going = false;
    const world = (rig: Rig, i: number, v: V3) => rig.root.localToWorld(rig.palm(i, v));
    O.work = (H, rig, dt) => {
      t += dt;
      this.t += dt;
      const near = ease(t / 0.7);
      if (t > 0.85) up = min(1, up + dt / 1.1);
      if (going) away = min(1, away + dt / 1);
      const k = ease(up),
        a = ease(away);
      for (const i of [0, 1]) {
        const s = i ? -1 : 1;
        low[i].copy(down.position);
        rig.root.worldToLocal(low[i]).add(V(0.13 * s, 0.05 + 0.25 * (1 - near), -0.02));
        low[i].lerp(V(0.17 * s, 1.05 + 0.006 * sin(this.t * 1.6), 0.4), k).lerp(V(0.06 + 0.03 * s, 0.98, 0.17), a);
        H.body(i, low[i], {
          f: V(-0.45 * s, -0.5 * (1 - k) + 0.15 * k, 0.8),
          n: V(0, -1 + 1.9 * k, 0.1),
          grip: 0.35 + 0.45 * near * (1 - k) + 0.4 * a,
          quick: 9,
        });
      }
      return 0.85 - 0.62 * k;
    };
    let had = false;
    const follow = () => {
      const rig = O.rig;
      if (!rig || t < 0.85) return;
      if (!had) {
        had = true;
        down.visible = false;
        drape.o.visible = true;
        g.audio.play('cloth', { pos: down.position, vol: 0.8 });
      }
      drape.hang(world(rig, 0, l), world(rig, 1, r), this.t, max(0.06, 1 - ease(away * 1.3)));
      drape.o.visible = away < 0.9;
    };
    g.engine.before.push(follow);
    const off = () => {
      g.engine.before = g.engine.before.filter((f) => f !== follow);
    };
    m.after(off);
    await m.until(() => up >= 1);
    await on();
    going = true;
    g.audio.play('cloth', { pos: g.player.position, vol: 0.6 });
    await m.until(() => away >= 1);
    off();
    drape.o.visible = false;
  }
}
/** The cloth the bread was wrapped in, hanging out of a hand. */
export function rag(mat: THREE.Material) {
  const g = new THREE.PlaneGeometry(1, 1, 18, 18),
    P = g.getAttribute('position');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      r = Math.hypot(x, y),
      a = Math.atan2(y, x),
      wide = 0.022 + 0.06 * r + 0.022 * r * sin(a * 5 + r * 3);
    P.setXYZ(i, cos(a) * wide * min(1, r * 6), 0.012 - 0.24 * r + 0.012 * sin(a * 3), sin(a) * wide * min(1, r * 6));
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat);
  o.castShadow = o.receiveShadow = true;
  return o;
}
