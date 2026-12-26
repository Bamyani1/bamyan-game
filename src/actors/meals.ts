import * as THREE from 'three';
import type { Game } from '../core/types';
import RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/physics';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Soul } from './ambient';
import { Hands } from '../game/life/hands';
import { lathe, mesh, naanGeo, naanMat } from '../game/life/things';
import { bite } from './folk';
/** What stands on the cloth, as one thing: a platter of rice for all, a bowl of soup, a glass of tea and a spoon for everybody. */
const DISH = new THREE.MeshStandardMaterial({ name: 'meal', vertexColors: true, roughness: 0.42 });
function dishes(n: number) {
  const out: THREE.BufferGeometry[] = [],
    put = (g: THREE.BufferGeometry, c: number, x: number, y: number, z: number, ry = 0, grain = 0) => {
      const q = (g.index ? g.toNonIndexed() : g).rotateY(ry).translate(x, y, z),
        p = q.attributes.position,
        k = new Float32Array(p.count * 3),
        a = new THREE.Color(c);
      for (let i = 0; i < p.count; i++) {
        const v = 1 - grain * (0.5 + 0.5 * Math.sin(p.getX(i) * 311 + p.getZ(i) * 197 + p.getY(i) * 151));
        k[i * 3] = a.r * v;
        k[i * 3 + 1] = a.g * v;
        k[i * 3 + 2] = a.b * v;
      }
      q.setAttribute('color', new THREE.BufferAttribute(k, 3));
      q.deleteAttribute('uv');
      out.push(q);
    };
  put(
    lathe(
      [
        [0, 0.004],
        [0.13, 0.004],
        [0.2, 0.03],
        [0.215, 0.034],
        [0.2, 0.024],
        [0.13, 0],
        [0, 0],
      ],
      28,
    ),
    0xb9bcbd,
    0,
    0.016,
    0,
  );
  const rice = lathe(
      [
        [0.175, 0.02],
        [0.15, 0.045],
        [0.1, 0.075],
        [0.05, 0.092],
        [0, 0.096],
      ],
      26,
    ),
    p = rice.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.006 * Math.sin(p.getX(i) * 90) * Math.cos(p.getZ(i) * 83));
  put(rice, 0xc99a5c, 0, 0.016, 0, 0, 0.22);
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4,
      d = 0.018 * Math.sqrt(i) * 1.15,
      y = 0.096 * (1 - (d / 0.185) ** 2) + 0.012;
    put(
      i % 3 ? new THREE.BoxGeometry(0.034, 0.006, 0.007) : new THREE.SphereGeometry(0.0075, 6, 5),
      i % 3 ? 0xc8571a : 0x2a1512,
      Math.cos(a) * d,
      y + 0.012,
      Math.sin(a) * d,
      a * 3,
    );
  } // carrots and raisins
  for (let i = 0; i < n; i++) {
    const a = 0.5 + (i * 6.283) / n,
      X = Math.sin(a),
      Z = Math.cos(a),
      bx = X * 0.4 - Z * 0.09,
      bz = Z * 0.4 + X * 0.09,
      gx = X * 0.42 + Z * 0.12,
      gz = Z * 0.42 - X * 0.12;
    put(
      lathe(
        [
          [0, 0.006],
          [0.035, 0.006],
          [0.07, 0.05],
          [0.074, 0.052],
          [0.06, 0.024],
          [0.034, 0],
          [0, 0],
        ],
        18,
      ),
      i % 2 ? 0xe4e0d4 : 0x7fa3a0,
      bx,
      0.016,
      bz,
    );
    put(new THREE.CircleGeometry(0.06, 16).rotateX(-Math.PI / 2), 0x9a4a1c, bx, 0.052, bz, 0, 0.2);
    put(
      lathe(
        [
          [0, 0.004],
          [0.022, 0.004],
          [0.028, 0.075],
          [0.03, 0.075],
          [0.025, 0],
          [0, 0],
        ],
        12,
      ),
      0xb9c4bf,
      gx,
      0.016,
      gz,
    );
    put(new THREE.CylinderGeometry(0.0265, 0.0235, 0.055, 12), 0xb07a24, gx, 0.048, gz);
    put(new THREE.BoxGeometry(0.012, 0.004, 0.15), 0xa9adb0, bx - Z * 0.1, 0.022, bz + X * 0.1, a);
  }
  const g = mergeGeometries(out)!;
  g.computeVertexNormals();
  return g;
}
/** People who eat together round a cloth on the ground. At most two such places at a time, so they cost next to nothing. */
interface Table {
  o: THREE.Group;
  who: Set<Soul>;
  t: number;
}
export class Meals {
  list: Table[] = [];
  private cloth: THREE.Mesh;
  private mat: THREE.Mesh;
  private set = new Map<number, THREE.BufferGeometry>();
  private tea: THREE.Object3D | null = null;
  constructor(private g: Game) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#a8453a';
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = '#e2cfa4';
    x.lineWidth = 7;
    x.strokeRect(14, 14, 228, 228);
    x.lineWidth = 2;
    x.strokeRect(28, 28, 200, 200);
    for (let i = 0; i < 9; i++)
      for (let k = 0; k < 9; k++) {
        x.fillStyle = (i + k) % 2 ? '#d9b86a' : '#3e5f58';
        x.save();
        x.translate(46 + i * 20.5, 46 + k * 20.5);
        x.rotate(0.785);
        x.fillRect(-3.4, -3.4, 6.8, 6.8);
        x.restore();
      }
    for (let i = 0; i < 256; i += 2) {
      x.fillStyle = `rgba(0,0,0,${0.04 + (i % 6) * 0.012})`;
      x.fillRect(i, 0, 1, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const q = new THREE.PlaneGeometry(1, 1, 14, 14).rotateX(-Math.PI / 2),
      p = q.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.012 + 0.006 * Math.sin(p.getX(i) * 15) * Math.cos(p.getZ(i) * 12));
    q.computeVertexNormals();
    this.cloth = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
    this.cloth.receiveShadow = true;
    // the woven mat they sit on: stripes, a border and worn threads at both ends
    const d = document.createElement('canvas');
    d.width = d.height = 512;
    const y = d.getContext('2d')!;
    y.fillStyle = '#6e2b26';
    y.fillRect(0, 0, 512, 512);
    const S = ['#8d3a2d', '#26343f', '#8a6a3c', '#59241f', '#3d4a3a', '#a08a62'];
    for (let v = 22, i = 0; v < 490; i++) {
      const w = 7 + ((i * 7) % 5) * 7;
      y.fillStyle = S[(i * 5) % 6];
      y.fillRect(22, v, 468, w);
      if (i % 3 === 0) {
        y.fillStyle = '#b79c6c';
        for (let u = 30; u < 482; u += 22) {
          y.beginPath();
          y.moveTo(u, v + w / 2);
          y.lineTo(u + 8, v);
          y.lineTo(u + 16, v + w / 2);
          y.lineTo(u + 8, v + w);
          y.fill();
        }
      }
      v += w;
    }
    for (let i = 0; i < 512; i += 2) {
      y.fillStyle = `rgba(0,0,0,${0.05 + (i % 8) * 0.012})`;
      y.fillRect(0, i, 512, 1);
      y.fillRect(i, 0, 1, 512);
    }
    for (let i = 0; i < 60; i++) {
      const a = (i * 97.3) % 512,
        b = (i * 61.7) % 512,
        q = 14 + ((i * 31) % 50),
        h = y.createRadialGradient(a, b, 0, a, b, q);
      h.addColorStop(0, 'rgba(176,150,116,0.2)');
      h.addColorStop(1, 'rgba(176,150,116,0)');
      y.fillStyle = h;
      y.fillRect(a - q, b - q, q * 2, q * 2);
    }
    const e = new THREE.CanvasTexture(d);
    e.colorSpace = THREE.SRGBColorSpace;
    e.anisotropy = 8;
    this.mat = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: e, color: 0xc9bfb0, roughness: 1 }));
    this.mat.receiveShadow = true;
    void g.assets?.instance?.('props/tea_set.glb').then((m) => {
      this.tea = m;
    });
  }
  kit() {
    return [this.cloth.clone(), this.mat.clone(), mesh(this.table(4), DISH)];
  }
  private table(n: number) {
    let g = this.set.get(n);
    if (!g) this.set.set(n, (g = dishes(n)));
    return g;
  }
  /** A cloth of w by d metres that lies on the ground as it is. */
  private spread(m: THREE.Mesh, o: THREE.Group, w: number, d: number, up: number) {
    const g = m.geometry.clone(),
      p = g.attributes.position,
      c = Math.cos(o.rotation.y),
      s = Math.sin(o.rotation.y);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * w,
        z = p.getZ(i) * d;
      p.setXYZ(
        i,
        x,
        this.g.world.floorAt(o.position.x + c * x + s * z, o.position.z - s * x + c * z, o.position.y + 0.3) - o.position.y + up + p.getY(i) * 0.6,
        z,
      );
    }
    g.computeVertexNormals();
    const q = new THREE.Mesh(g, m.material);
    q.receiveShadow = true;
    o.add(q);
  }
  get room() {
    return this.list.length < 2;
  }
  /** No pole, stone or cart stands where the mat would lie. */
  fits(x: number, z: number, yaw: number) {
    const p = this.g.physics,
      y = this.g.world.floorAt(x, z);
    return !p.planned({ x, y: y + 0.8, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, new RAPIER.Cuboid(1.35, 0.45, 1.35), 2, G.STATIC);
  }
  /** Spreads the mat and lays the table for n; the guests are added with `sit`. Guest i sits at the angle 0.5 + i * 2π / n. */
  lay(x: number, z: number, yaw: number, n: number) {
    const w = this.g.world,
      o = new THREE.Group(),
      y = w.floorAt(x, z),
      top = new THREE.Group();
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    this.spread(this.mat, o, 2.7, 2.7, 0.006);
    this.spread(this.cloth, o, 1.25, 1.25, 0.018);
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      h = (a: number, b: number) => w.floorAt(x + c * a + s * b, z - s * a + c * b, y + 0.3) - y;
    top.rotation.set(Math.atan2(h(0, -0.5) - h(0, 0.5), 1), 0, Math.atan2(h(0.5, 0) - h(-0.5, 0), 1));
    top.position.y = 0.012;
    const t = mesh(this.table(n), DISH, 0, 0, 0, top);
    t.castShadow = false;
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + ((i + 0.5) * 6.283) / Math.max(4, n),
        b = mesh(naanGeo(), naanMat(), Math.sin(a) * 0.36, 0.03, Math.cos(a) * 0.36, top);
      b.rotation.y = a + 1.2;
      b.scale.setScalar(0.85);
      b.castShadow = false;
    }
    if (this.tea) {
      const q = this.tea.clone();
      q.position.set(Math.sin(0.1) * 0.52, 0.02, Math.cos(0.1) * 0.52);
      top.add(q);
    }
    o.add(top);
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    const T: Table = { o, who: new Set(), t: 0 };
    this.list.push(T);
    return T;
  }
  sit(T: Table, s: Soul) {
    T.who.add(s);
    this.eat(s, T.o.position);
  }
  /** Eats where he sits. */
  eat(s: Soul, at: THREE.Vector3 | null) {
    const h = new Hands();
    let t = Math.random() * 3;
    if (at) s.p.look = at;
    s.p.act = (r, dt) => {
      t += dt;
      if (!s.p.sat) return;
      if (t % 17 < 12) bite(r, h, t, null, true);
      h.apply(r, dt);
    };
  }
  leave(s: Soul) {
    for (const T of this.list) if (T.who.delete(s) && !T.who.size) this.away(T);
  }
  /** Everybody has eaten. */
  done(s: Soul) {
    this.leave(s);
    s.p.act = null;
    s.p.look = null;
  }
  private away(T: Table) {
    T.o.removeFromParent();
    for (const q of T.o.children.slice(0, 2)) (q as THREE.Mesh).geometry.dispose();
    /* mat and cloth */ this.list.splice(this.list.indexOf(T), 1);
  }
  clear() {
    for (const T of [...this.list]) this.away(T);
  }
  /** After the meal they get up and go their way. */
  update(dt: number) {
    for (const T of [...this.list])
      if ((T.t += dt) > 110)
        for (const s of [...T.who]) {
          this.done(s);
          (this.g.npcs as unknown as { ambient: { folk: { stroll(s: Soul): void } } }).ambient.folk.stroll(s);
        }
  }
}
