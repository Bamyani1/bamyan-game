import * as THREE from 'three';
import type RAPIER_T from '@dimforge/rapier3d-compat';
import { G, RAPIER, groups } from '../core/physics';
import { Car } from './car';
import { SPECS, clamp, wrap } from './specs';
import { Visual } from './model';
/** Farm trailer on the hook of a tractor: its axle follows the hook, as a real one-axle trailer does. */
const HOOK = -1.56,
  BAR = 3.15,
  FOLD = 1.3,
  p = new THREE.Vector3(),
  q = new THREE.Quaternion();
export class Trailer {
  x: number;
  z: number;
  yaw: number;
  vis: Visual;
  body: RAPIER_T.RigidBody;
  private col: RAPIER_T.Collider;
  private a = new THREE.Vector3();
  private aq = new THREE.Quaternion();
  private b = new THREE.Vector3();
  private bq = new THREE.Quaternion();
  private roll = 0;
  constructor(private c: Car) {
    const x = c.x,
      m = x.models.get('trailer'),
      g = x.g,
      t = c.body.translation(),
      r = c.body.rotation();
    q.set(r.x, r.y, r.z, r.w);
    p.set(0, 0, 1).applyQuaternion(q);
    this.yaw = Math.atan2(p.x, p.z);
    this.x = t.x + p.x * (HOOK - BAR);
    this.z = t.z + p.z * (HOOK - BAR);
    this.vis = x.pool.get(m)?.pop() ?? new Visual(m, x.models);
    this.vis.reset();
    this.vis.dress('truck');
    this.vis.paint(SPECS.trailer.colors[(Math.random() * 3) | 0]);
    this.vis.state(0.35, 0, 0, 0, 0);
    g.scene.add(this.vis.root);
    Car.rest(x, SPECS.trailer, this.x, this.z, this.yaw, this.b, this.bq, g.world.decks ? t.y : undefined);
    this.a.copy(this.b);
    this.aq.copy(this.bq);
    this.body = g.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.b.x, this.b.y, this.b.z).setRotation(this.bq),
    );
    this.col = g.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.98, 0.72, 1.72).setTranslation(0, 1.4, 0).setCollisionGroups(groups(G.VEHICLE, 0xffff)),
      this.body,
    );
    g.physics.owners.set(this.col.handle, c);
  }
  capture() {
    this.a.copy(this.b);
    this.aq.copy(this.bq);
  }
  /** The trailer moves on rails and nothing can hold it back. When the driver of a tractor cuts a corner it must not shove a standing car through the street, so it lets that car be. The player's own car always meets it. */
  private soft = false;
  private spare() {
    const c = this.c,
      s = Math.sin(this.yaw),
      k = Math.cos(this.yaw),
      on =
        c.driver === 'ai' &&
        c.x.list.some((o) => {
          if (o === c || o === c.x.player) return false;
          const dx = o.position.x - this.x,
            dz = o.position.z - this.z;
          if (dx * dx + dz * dz > 36) return false;
          const turn = Math.abs(o.fwd.x * k - o.fwd.z * s),
            l = o.model.hl * (1 - turn) + o.model.hw * turn,
            w = o.model.hw * (1 - turn) + o.model.hl * turn;
          return Math.abs(dx * s + dz * k) < 2.1 + l && Math.abs(dx * k - dz * s) < 1.3 + w;
        });
    if (on !== this.soft) {
      this.soft = on;
      this.col.setCollisionGroups(groups(G.VEHICLE, on ? 0xffff & ~G.VEHICLE : 0xffff));
    }
  }
  step() {
    this.spare();
    const c = this.c,
      hx = c.position.x + c.fwd.x * HOOK,
      hz = c.position.z + c.fwd.z * HOOK;
    let dx = hx - this.x,
      dz = hz - this.z;
    const l = Math.hypot(dx, dz) || 1;
    const h = Math.atan2(c.fwd.x, c.fwd.z),
      k = wrap(Math.atan2(dx, dz) - h),
      far = l > BAR + 6,
      fold = Math.abs(k) > FOLD;
    if (!far && !fold && Math.abs(l - BAR) < 0.002) return;
    if (far) {
      dx = c.fwd.x;
      dz = c.fwd.z;
    } else if (fold) {
      /* the drawbar stops against the tractor */ const a = h + clamp(k, -FOLD, FOLD);
      dx = Math.sin(a);
      dz = Math.cos(a);
    } else {
      dx /= l;
      dz /= l;
    }
    const nx = hx - dx * BAR,
      nz = hz - dz * BAR;
    this.roll = (this.roll + ((nx - this.x) * dx + (nz - this.z) * dz) / 0.42) % 6.2832;
    this.x = nx;
    this.z = nz;
    this.yaw = Math.atan2(dx, dz);
    Car.rest(c.x, SPECS.trailer, nx, nz, this.yaw, this.b, this.bq, c.x.g.world.decks ? this.b.y : undefined);
    this.body.setNextKinematicTranslation(this.b);
    this.body.setNextKinematicRotation(this.bq);
  }
  frame(alpha: number, D: number) {
    const r = this.vis.root;
    r.visible = D < 900;
    r.position.lerpVectors(this.a, this.b, alpha);
    r.quaternion.slerpQuaternions(this.aq, this.bq, alpha);
    if (D < 900) {
      this.vis.setLod(D < 24 ? 0 : D < 75 ? 1 : 2, D);
      this.vis.spinA.fill(this.roll);
      this.vis.wheels(0);
    }
  }
  remove() {
    const x = this.c.x,
      g = x.g,
      m = this.vis.model;
    g.physics.owners.delete(this.col.handle);
    g.physics.world.removeRigidBody(this.body);
    g.scene.remove(this.vis.root);
    let l = x.pool.get(m);
    if (!l) x.pool.set(m, (l = []));
    l.push(this.vis);
  }
}
