import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Person } from './person';
/** seconds in which somebody is gone or there again */ const TIME = 0.22;
/** Gorgak, or whoever else runs with the hero */ export interface Beast {
  root: THREE.Object3D;
  position: THREE.Vector3;
  yaw: number;
}
/** a pillar the view swings past: middle, radius, seconds it stays out of the way, 0..1 gone */ export interface Post {
  x: number;
  z: number;
  r: number;
  t: number;
  k: number;
}
export const beasts = new Set<Beast>();
const isMan = (n: Person | Beast): n is Person => 'rig' in n;
/** Whoever stands between the lens and the hero, or right before the lens, dissolves with all he carries; whoever lies on the ground stays. */
export class Clear {
  private gone = new Map<Person | Beast, number>();
  /** what they carry, and which views saw it */ private put = new Map<THREE.Object3D, number>();
  /** `far`: metres over the ground from the lens to him, 0: nobody has to give way. `himself`: the hero does, too. */
  step(dt: number, g: Game, him: { pos: THREE.Vector3; head: THREE.Vector3 }, far: number, posts: Post[], himself: boolean) {
    const c = g.camera.position,
      hero = g.player as unknown as Person,
      out = g.engine.uniforms.gGone.value,
      x = far ? (him.pos.x - c.x) / far : 0,
      z = far ? (him.pos.z - c.z) / far : 0,
      tall = Math.max(0.8, him.head.y + 0.2 - him.pos.y);
    g.engine.uniforms.gHim.value.set(him.pos.x, him.pos.y + 0.67 * tall, him.pos.z, far ? 0.4 * tall : 0);
    g.engine.uniforms.gPost.value.forEach((v, i) => {
      const p = posts[i];
      if (p) p.k = THREE.MathUtils.clamp(p.k + (far && (p.t -= dt) > 0 ? dt : -dt) / TIME, 0, 1);
      v.set(p?.x ?? 0, p?.z ?? 0, p?.r ?? 0, far && p ? p.k : 0);
    });
    const over = (n: Person | Beast, more: number) => {
      if (n === hero) return himself;
      const dx = n.position.x - c.x,
        dz = n.position.z - c.z;
      if (dx * dx + dz * dz > 9) return false;
      if (isMan(n)) return !n.down && !n.limp && !!n.rig?.root.visible && this.before(dx, dz, x, z, far, more);
      /* the beast is long and low: only right before the lens. Beside the hero he stays, also where a wall keeps the view near */ const s = Math.sin(n.yaw),
        k = Math.cos(n.yaw),
        t = THREE.MathUtils.clamp(-dx * s - dz * k, -0.5, 0.5),
        u = dx + s * t,
        v = dz + k * t,
        d = Math.hypot(u, v);
      return d < 0.8 + more || (d < 1.85 + more && u * x + v * z > 0 && Math.abs(u * z - v * x) < 0.5 + more);
    };
    if (far) {
      if (himself && !this.gone.has(hero)) this.gone.set(hero, 0);
      for (const n of g.npcs.list as unknown as Person[]) if (!this.gone.has(n) && over(n, 0)) this.gone.set(n, 0);
      for (const n of beasts) if (!this.gone.has(n) && over(n, 0)) this.gone.set(n, 0);
    }
    let i = 0;
    const away = new Set<THREE.Object3D>();
    for (const [n, k] of this.gone) {
      const q = far && over(n, 0.15) ? Math.min(1, k + dt / TIME) : k - dt / TIME;
      if (q <= 0) this.gone.delete(n);
      else {
        this.gone.set(n, q);
        if (i < out.length) out[i++].set(n.position.x, n.position.z, isMan(n) ? 0 : 1, q);
        if (q > 0.5 && isMan(n)) n.root.traverse((o) => (o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && away.add(o));
      }
    }
    for (; i < out.length; i++) out[i].w = 0;
    for (const o of away)
      if (!this.put.has(o)) {
        this.put.set(o, o.layers.mask);
        o.layers.mask = 0;
      }
    for (const [o, mask] of this.put)
      if (!away.has(o)) {
        o.layers.mask = mask;
        this.put.delete(o);
      }
  }
  /** `more`: metres more until he counts as out of the way again. */
  private before(dx: number, dz: number, x: number, z: number, far: number, more: number) {
    const l = dx * x + dz * z,
      off = Math.abs(dx * z - dz * x);
    return (l > -0.2 && l < far - 0.7 + more && off < 0.45 + more) || Math.hypot(dx, dz) < 1 + more;
  }
}
