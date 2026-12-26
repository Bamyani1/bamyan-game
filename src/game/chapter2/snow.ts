import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { V3, Vehicle } from '../../core/types';
import { canvasTex, mesh, once, rod, std } from '../life/things';
import type { Run } from '../run';
import type { Posed } from './carry';
import type { Line } from './line';
import type { Truck } from './brakes';
/** What a buried road needs: poles on both edges, drifts that hold a car, a shovel, and a rope that wants to be pulled gently. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V(),
  _q = new THREE.Quaternion(),
  _m = new THREE.Matrix4(),
  UP = V(0, 1, 0);
/** Snow that somebody or the wind has heaped up. */
export const white = once(() => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 256, 256);
    let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) {
      const a = r() * 256,
        b = r() * 256,
        q = 1 + r() * 5;
      x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)';
      x.beginPath();
      x.ellipse(a, b, q * 2.4, q, 0.3, 0, 7);
      x.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return std(0xe6ecf5, 0.86, { bumpMap: t, bumpScale: 1.4 });
});
const bands = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 0.75,
      map: canvasTex(16, 256, (x) => {
        x.fillStyle = '#8b6b45';
        x.fillRect(0, 0, 16, 256);
        for (const [a, b, c] of [
          [0, 34, '#a3211a'],
          [34, 26, '#e8dfcd'],
          [60, 34, '#a3211a'],
        ] as [number, number, string][]) {
          x.fillStyle = c;
          x.fillRect(0, a, 16, b);
        }
      }),
    }),
);
/** Two rows of poles, a little crooked, some of them missing. `gone(s, side)` says which. */
export class Poles {
  readonly at: { s: number; side: number; x: number; z: number }[] = [];
  private o: THREE.InstancedMesh;
  private caps: THREE.InstancedMesh;
  constructor(m: Run, L: Line, half: number, every: number, gone: (s: number, side: number) => boolean) {
    let q = 5;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let s = 4; s < L.len - 2; s += every)
      for (const side of [-1, 1]) {
        const u = s + (R() - 0.5) * 3,
          a = L.at(Math.min(L.len, u), side * (half + (R() - 0.5) * 0.4));
        if (!gone(s, side)) this.at.push({ s: u, side, x: a.x, z: a.z });
      }
    const n = this.at.length;
    this.o = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.036, 0.042, 2.5, 9).translate(0, 1.25, 0), bands(), n);
    this.caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 10, 6, 0, 6.3, 0, 1.7).translate(0, 2.49, 0), white(), n);
    this.at.forEach((p, i) => {
      _q.setFromAxisAngle(_a.set(Math.sin(i * 7), 0, Math.cos(i * 5)).normalize(), 0.03 + 0.09 * R());
      _m.compose(_b.set(p.x, m.g.world.heightAt(p.x, p.z) - 0.12, p.z), _q, V(1, 0.9 + R() * 0.16, 1));
      this.o.setMatrixAt(i, _m);
      this.caps.setMatrixAt(i, _m);
    });
    for (const k of [this.o, this.caps]) {
      k.castShadow = true;
      k.frustumCulled = false;
      m.g.scene.add(k);
      m.g.engine.adopt(k);
      m.after(() => {
        k.removeFromParent();
        k.dispose();
        k.geometry.dispose();
      });
    }
  }
}
export interface Drift {
  s: number;
  /** metres to the right of the middle: from, to */ a: number;
  b: number;
  len: number;
  h: number;
  /** what is left of it, 1..0 */ left: number;
}
const hump = (t: number) => {
  const k = Math.max(0, 1 - t * t);
  return k * k * (3 - 2 * k);
};
/** Heaps the wind has laid over the road. A car needs momentum, or another try. */
export class Drifts {
  private o: THREE.Mesh[] = [];
  constructor(
    private m: Run,
    private L: Line,
    public list: Drift[],
  ) {
    const W = m.g.world;
    for (const d of list) {
      const nx = 16,
        nz = 20,
        g = new THREE.PlaneGeometry(1, 1, nx, nz),
        p = g.attributes.position,
        w = d.b - d.a,
        mid = L.at(d.s);
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2,
          v = p.getY(i) * 2,
          r = (d.a + d.b) / 2 + u * (w / 2 + 0.8),
          s = d.s + v * (d.len / 2 + 0.8),
          a = L.at(Math.max(0, Math.min(L.len, s)), r),
          k = this.shape(d, s, r) * (0.92 + 0.16 * Math.sin(s * 1.9 + r) * Math.sin(r * 1.3 - s * 0.7));
        p.setXYZ(i, a.x - mid.x, W.heightAt(a.x, a.z) - 0.05 + k, a.z - mid.z);
      }
      g.computeVertexNormals();
      if (g.attributes.normal.getY(Math.floor(p.count / 2)) < 0) {
        const ix = g.index!;
        for (let i = 0; i < ix.count; i += 3) {
          const t = ix.getX(i);
          ix.setX(i, ix.getX(i + 1));
          ix.setX(i + 1, t);
        }
        g.computeVertexNormals();
      }
      const o = mesh(g, white(), mid.x, 0, mid.z);
      m.g.scene.add(o);
      m.g.engine.adopt(o);
      this.o.push(o);
      m.after(() => {
        o.removeFromParent();
        g.dispose();
      });
    }
  }
  private shape(d: Drift, s: number, r: number) {
    return d.h * hump((s - d.s) / (d.len / 2 + 0.8)) * hump((r - (d.a + d.b) / 2) / ((d.b - d.a) / 2 + 0.8));
  }
  /** How deep the wheels are in, metres. */
  deep(s: number, r: number) {
    let k = 0;
    for (const d of this.list) if (Math.abs(d.s - s) < d.len) k = Math.max(k, this.shape(d, s, r) * d.left);
    return k;
  }
  /** Every pass makes a rut. */
  press(s: number, r: number, by: number) {
    this.list.forEach((d, i) => {
      if (Math.abs(d.s - s) < d.len / 2 + 1 && r > d.a - 1 && r < d.b + 1) {
        d.left = Math.max(0.25, d.left - by);
        const o = this.o[i],
          y = 0.35 + 0.65 * d.left;
        o.scale.y = 1;
        o.position.y = -d.h * 0.55 * (1 - y);
      }
    });
  }
  /** Snow holds the car: `deep` metres of it. */
  static hold(v: Vehicle, deep: number, dt: number) {
    const c = v as Truck,
      b = c.body,
      l = b.linvel(),
      V2 = Math.hypot(l.x, l.z);
    if (deep < 0.04 || V2 < 0.05) return;
    const a = deep * (14 + 0.5 * V2) * Math.min(1, V2 / 1.1),
      k = Math.min((a * dt) / V2, 0.9) * b.mass();
    b.applyImpulse({ x: -l.x * k, y: 0, z: -l.z * k }, true);
  }
}
/** What fell on the roof of a vehicle overnight, `w` by `l` metres, over everything that is tied down up there. Slow: only on a black screen. */
export function roofed(m: Run, v: Vehicle, w: number, l: number, low: number) {
  const nx = 18,
    nz = 50,
    root = (v as unknown as { root: THREE.Object3D }).root,
    ray = new THREE.Raycaster(),
    at = V(),
    down = V(0, -1, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())),
    y: number[] = [],
    g = new THREE.PlaneGeometry(w, l, nx, nz).rotateX(-Math.PI / 2),
    p = g.attributes.position,
    ix: number[] = [],
    R = nx + 1,
    hard: THREE.Object3D[] = [];
  root.updateMatrixWorld(true);
  root.traverseVisible((q) => {
    if ((q as THREE.Mesh).isMesh) hard.push(q);
  });
  for (let i = 0; i < p.count; i++) {
    ray.set(root.localToWorld(at.set(p.getX(i), 5, p.getZ(i))), down);
    const h = ray.intersectObjects(hard, false)[0];
    y.push(h ? root.worldToLocal(at.copy(h.point)).y : -1);
  }
  const on = (i: number, j: number) => i >= 0 && j >= 0 && i <= nx && j <= nz && y[j * R + i] > low;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const k = j * R + i;
      let n = 0,
        sum = 0,
        all = 0;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          if (on(i + a, j + b)) {
            n++;
            const f = a || b ? 1 : 3;
            sum += y[(j + b) * R + i + a] * f;
            all += f;
          }
      p.setY(k, on(i, j) ? Math.max(y[k], sum / all) + (n < 9 ? 0.004 : 0.055 + 0.02 * Math.sin(i * 1.7 + j * 0.6) * Math.sin(j * 0.9)) : 0);
      if (i < nx && j < nz && on(i, j) && on(i + 1, j) && on(i, j + 1) && on(i + 1, j + 1)) ix.push(k, k + R, k + 1, k + 1, k + R, k + R + 1);
    }
  g.setIndex(ix);
  g.computeVertexNormals();
  const o = mesh(g, white(), 0, 0, 0, root);
  m.g.engine.adopt(o);
  m.after(() => {
    o.removeFromParent();
    g.dispose();
  });
}
/** A heap at a wheel, smaller with every shovel. */
export function pile(m: Run, x: number, z: number, r: number, h: number) {
  const g = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      y = p.getY(i),
      c = p.getZ(i),
      k = 1 + 0.12 * Math.sin(a * 5 + c * 3 + x) + 0.08 * Math.sin(c * 9 - a * 4);
    p.setXYZ(i, a * k, y * k, c * k);
  }
  g.computeVertexNormals();
  const o = mesh(g, white(), x, m.g.world.heightAt(x, z) - 0.06, z);
  o.scale.set(r, h, r);
  m.g.scene.add(o);
  m.g.engine.adopt(o);
  m.after(() => {
    o.removeFromParent();
    g.dispose();
  });
  return {
    o,
    set: (k: number) => {
      o.scale.set(r * (0.45 + 0.55 * k), Math.max(0.02, h * k), r * (0.45 + 0.55 * k));
      o.visible = k > 0.02;
    },
  };
}
/** The shovel. Blade down, handle up, origin where the lower hand holds it. */
export function shovel() {
  const o = new THREE.Group(),
    w = std(0x8a6b47, 0.8),
    iron = std(0x5b6064, 0.45, { metalness: 0.7, side: THREE.DoubleSide });
  mesh(rod(0.017, 1.15), w, 0, 0.2, 0, o);
  const g = new THREE.PlaneGeometry(0.25, 0.31, 6, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setZ(i, x * x * 2.6);
    p.setX(i, x * (y < -0.08 ? 1 - (-0.08 - y) * 2.6 : 1));
  }
  g.computeVertexNormals();
  mesh(g, iron, 0, -0.52, 0, o);
  mesh(rod(0.021, 0.12), iron, 0, -0.36, 0, o);
  return o;
}
/** Puts the shovel into both hands while somebody digs. */
export function digs(m: Run, who: { root: THREE.Object3D }, hero: boolean) {
  const w = who as unknown as Posed & { act: ((r: Rig, dt: number) => void) | null },
    o = shovel();
  w.root.add(o);
  m.g.engine.adopt(o);
  const lay = (r: Rig) => {
    r.palm(1, _a);
    r.palm(0, _b);
    o.position.copy(_a).lerp(_b, 0.12);
    _b.sub(_a);
    if (_b.lengthSq() < 0.01) _b.set(0.1, 0.4, -0.3);
    /* the upper hand is nearer to the body */ o.quaternion.setFromUnitVectors(UP, _b.y < 0 ? _b.negate().normalize() : _b.normalize());
  };
  if (hero) w.posed = lay;
  else w.act = lay;
  let on = true;
  const end = () => {
    if (!on) return;
    on = false;
    o.removeFromParent();
    if (hero) {
      if (w.posed === lay) w.posed = null;
    } else if (w.act === lay) w.act = null;
  };
  m.after(end);
  return end;
}
/** The rope between the two cars. `free` is its length; it snaps at 1. */
export class Tow {
  /** 0 slack .. 1 breaks */ t = 0;
  constructor(public free: number) {}
  pull(d: number, dt: number) {
    const want = Math.max(0, (d - this.free) / 1.5);
    this.t += (want - this.t) * (1 - Math.exp(-dt * 14));
    return this.t;
  }
}
/** A rope that hangs, lies on the ground or stands straight, over `n` points. */
export function slack(pts: V3[], a: V3, b: V3, sag: number, y: (x: number, z: number) => number) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1),
      p = pts[i].lerpVectors(a, b, k);
    p.y = Math.max(p.y - sag * 4 * k * (1 - k), Math.min(p.y, y(p.x, p.z) + 0.03));
  }
  return pts;
}
/** Wind over open ground: 0 .. 1, never the same twice, with a calm in between. */
export const blow = (t: number) => {
  const k = Math.max(0, Math.min(1, (0.62 * Math.sin(t * 0.41) + 0.45 * Math.sin(t * 0.233 + 1.1) + 0.2 * Math.sin(t * 1.07) - 0.12) / 0.75));
  return k * k * (3 - 2 * k);
};
const wool = once(() =>
  [
    ['#4a4640', '#b7a88c'],
    ['#5b2f28', '#d9c39a'],
    ['#33404a', '#a9b0aa'],
  ].map(
    ([a, b]) =>
      new THREE.MeshStandardMaterial({
        roughness: 1,
        side: THREE.DoubleSide,
        map: canvasTex(256, 256, (x) => {
          x.fillStyle = a;
          x.fillRect(0, 0, 256, 256);
          x.fillStyle = b;
          for (const y of [206, 218, 236]) x.fillRect(0, y, 256, y === 218 ? 10 : 4);
          for (let i = 0; i < 256; i += 3) {
            x.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,240,215'},.06)`;
            x.fillRect(0, i, 256, 1);
            x.fillRect(i, 0, 1, 256);
          }
        }),
      }),
  ),
);
/** A blanket round somebody who sits on the ground, open in front. */
export function blanket(m: Run, who: { root: THREE.Object3D }, k = 0) {
  const nx = 40,
    ny = 14,
    g = new THREE.PlaneGeometry(1, 1, nx, ny),
    p = g.attributes.position,
    open = 0.62;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = 0.5 - p.getY(i) /* 0 at the neck, 1 on the ground */,
      a = open + u * (Math.PI * 2 - open * 2),
      r = 0.1 + 0.2 * Math.min(1, v * 3.2) ** 0.7 + 0.2 * v * v,
      fold = 1 + 0.07 * v * Math.sin(a * 11 + k) + 0.04 * v * Math.sin(a * 5 - k);
    p.setXYZ(i, Math.sin(a) * r * fold * 1.08, 0.66 - 0.64 * v ** 1.15, Math.cos(a) * r * fold * (Math.cos(a) > 0 ? 1.25 : 0.85) - 0.02);
  }
  g.computeVertexNormals();
  const o = mesh(g, wool()[k % 3], 0, 0, 0);
  who.root.add(o);
  m.g.engine.adopt(o);
  const off = () => o.removeFromParent();
  m.after(() => {
    off();
    g.dispose();
  });
  return { o, off };
}
