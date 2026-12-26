import * as THREE from 'three';
import { G, RAPIER, groups } from '../core/physics';
import { next } from '../core/next';
import type { Game } from '../core/types';
import { keep, reach } from '../actors/grasp';
import type { Hero } from '../actors/player';
import { GUNS } from './guns';
import { gunModel, plain, type Model } from './models';
import type { GunId } from './types';
/** Guns that fall out of somebody's hands: they turn over, knock on the ground, lie there and can be picked up with the rounds that are left in them. */
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  hold = V(),
  q = new THREE.Quaternion(),
  MOST = 12,
  OWN = 1 << 15;
interface Lying {
  id: GunId;
  rounds: number;
  /** hand grenades he had with him */ eggs: number;
  m: Model;
  key: string;
  mid: THREE.Vector3;
  body: InstanceType<typeof RAPIER.RigidBody> | null;
  t: number;
  fall: number;
  knock: number;
}
let serial = 0;

export class Drops {
  list: Lying[] = [];
  /** `take`: what the player does with it; false: he can't. */
  constructor(
    private g: Game,
    private take: (id: GunId, rounds: number, eggs: number) => boolean | void,
  ) {}
  /** `from`: the gun as he held it, or his right hand. `vel`: how he moved. With `m` the very gun he held goes to the ground. */
  async drop(id: GunId, rounds: number, from: THREE.Object3D, vel: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }, m?: Model, eggs = 0) {
    from.updateWorldMatrix(true, false);
    const p = from.getWorldPosition(V()),
      r = from.getWorldQuaternion(new THREE.Quaternion()),
      g = this.g;
    if (!m) {
      m = await gunModel(g, id);
      g.engine.adopt(m.o);
    }
    const o = m.o;
    o.removeFromParent();
    o.position.copy(p);
    o.quaternion.copy(r);
    o.scale.setScalar(1);
    plain(m, true);
    g.scene.add(o);
    o.updateWorldMatrix(false, true);
    const box = new THREE.Box3(),
      back = o.matrixWorld.clone().invert(),
      M = new THREE.Matrix4();
    o.traverseVisible((c) => {
      const k = c as THREE.Mesh;
      if (!k.isMesh) return;
      k.geometry.boundingBox ?? k.geometry.computeBoundingBox();
      box.union(k.geometry.boundingBox!.clone().applyMatrix4(M.multiplyMatrices(back, k.matrixWorld)));
    });
    const mid = box.getCenter(V()),
      h = box.getSize(V()).multiplyScalar(0.5),
      W = g.physics.world,
      weight = GUNS[id].weight,
      n = () => Math.random() - 0.5;
    a.copy(mid).applyQuaternion(r).add(p);
    /* never begins inside the ground */ const floor = g.physics.groundY(a.x, a.y + 0.6, a.z, 4);
    if (floor !== null) a.y = Math.max(a.y, floor + 0.12);
    const body = W.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(a.x, a.y, a.z)
        .setRotation(r)
        .setLinvel(vel.x * 0.8 + n() * 1.1, vel.y * 0.5 + 0.5 + Math.random() * 0.8, vel.z * 0.8 + n() * 1.1)
        .setAngvel({ x: n() * 5, y: n() * 5, z: n() * 5 })
        .setCcdEnabled(true)
        .setAngularDamping(0.5)
        .setLinearDamping(0.05),
    );
    /* a stock, a barrel and what sticks out below: it does not lie like a brick */ const part = (
      hx: number,
      hy: number,
      hz: number,
      y: number,
      z: number,
      k: number,
    ) =>
      W.createCollider(
        RAPIER.ColliderDesc.roundCuboid(Math.max(0.006, hx - 0.006), Math.max(0.006, hy - 0.006), Math.max(0.006, hz - 0.006), 0.006)
          .setTranslation(0, y, z)
          .setMass(weight * k)
          .setFriction(0.75)
          .setRestitution(0.22)
          .setCollisionGroups(groups(OWN, G.TERRAIN | G.STATIC | G.VEHICLE | G.PROP)),
        body,
      );
    part(h.x, h.y * 0.42, h.z, h.y * 0.45, 0, 0.7);
    part(h.x * 0.8, h.y * 0.6, h.z * 0.22, -h.y * 0.35, 0, 0.3);
    const L: Lying = { id, rounds, eggs, m, key: `gun_${++serial}`, mid, body, t: 0, fall: 0, knock: 0 };
    this.list.push(L);
    const [en, fa] = GUNS[id].name;
    g.interact.add({
      id: L.key,
      pos: () => o.position,
      r: 1.5,
      priority: 2,
      label: [`Pick up: ${en}`, `گرفتن: ${fa}`],
      enabled: () => L.t > 0.6 && g.player.state === 'foot',
      run: () => {
        const touch = () => {
          if (!this.list.includes(L)) return;
          const P = g.player as unknown as Hero,
            has = P.arms as unknown as { now: unknown; own: { gun: { id: GunId } }[] } | null,
            get = () => this.take(id, L.rounds, L.eggs);
          /* the first in his hands: he comes up with this very one */ if (next.on && !has?.now && !has?.own.some((w) => w.gun.id === id)) {
            this.gone(L, true);
            void keep(P, o, get);
          } else if (get() !== false) this.gone(L);
        };
        if (next.on) void reach(g.player as unknown as Hero, { how: 'take', at: () => hold.copy(o.position).setY(o.position.y + 0.03), touch });
        else touch();
      },
    });
    while (this.list.length > MOST) this.gone(this.list[0]);
    return L;
  }
  private rest(L: Lying) {
    if (L.body) this.g.physics.world.removeRigidBody(L.body);
    L.body = null;
  }
  gone(L: Lying, stays = false) {
    this.rest(L);
    if (!stays) L.m.o.removeFromParent();
    this.g.interact.remove(L.key);
    this.list = this.list.filter((x) => x !== L);
  }
  update(dt: number) {
    for (const L of this.list) {
      L.t += dt;
      const B = L.body;
      if (!B) continue;
      const p = B.translation(),
        v = B.linvel();
      q.copy(B.rotation() as THREE.Quaternion);
      L.m.o.quaternion.copy(q);
      L.m.o.position.copy(p as THREE.Vector3).sub(b.copy(L.mid).applyQuaternion(q));
      /* it struck something: the way down ended at once */ L.knock -= dt;
      if (v.y - L.fall > 1.1 && L.knock <= 0) {
        this.g.audio.play('gun_down', { pos: L.m.o.position, vol: Math.min(1, (v.y - L.fall) * 0.28) });
        L.knock = 0.12;
      }
      L.fall = v.y;
      const over = this.topple(B, dt);
      if ((B.isSleeping() && !over) || L.t > 7) this.rest(L);
    }
  }
  /** No gun stays on its muzzle, its stock or its magazine: it tips over onto its side. True while it still has to. */
  private topple(B: NonNullable<Lying['body']>, dt: number) {
    a.copy(B.linvel() as THREE.Vector3);
    if (a.lengthSq() > 0.5) return false;
    a.set(0, 0, 1).applyQuaternion(q);
    b.set(0, 1, 0).applyQuaternion(q);
    const w = B.angvel(),
      end = Math.abs(a.y) > 0.4,
      edge = Math.abs(b.y) > 0.45;
    if (!end && !edge) return false;
    if (end) {
      b.set(a.x || 1e-3, 0, a.z).normalize();
      a.cross(b).normalize();
    } else if ((a.z * b.x - a.x * b.z) * b.y > 0) a.negate();
    if (w.x * a.x + w.y * a.y + w.z * a.z > (end ? 2 : 4)) return true;
    const k = (end ? 50 : 70) * dt;
    B.setAngvel({ x: w.x + a.x * k, y: w.y + a.y * k, z: w.z + a.z * k }, true);
    return true;
  }
  /** For the end of a mission. */ clear() {
    for (const L of [...this.list]) this.gone(L);
  }
}
