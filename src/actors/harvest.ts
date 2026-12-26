import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../core/types';
import type { Ambient, Soul } from './ambient';
import { rugs } from '../world/nature';
import { Hands, V, ease } from '../game/life/hands';
/** Autumn: the potatoes come out of the ground. One man digs, two or three gather on their heels, and the full sacks stand in a row. */
const R = Math.random,
  EARTH = 0x80684b,
  SKIN = [0xb08a55, 0xa27c4a, 0xbd9762, 0x94724a];
const paint = (g: THREE.BufferGeometry, c: number, k = 1) => {
  const q = g.index ? g.toNonIndexed() : g,
    n = q.attributes.position.count,
    a = new Float32Array(n * 3),
    v = new THREE.Color(c).multiplyScalar(k);
  for (let i = 0; i < n; i++) v.toArray(a, i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  q.deleteAttribute('uv');
  return q;
};
/** Threads of a big sack, over and under. */
let threads: THREE.CanvasTexture | null = null;
const fine = () => {
  if (threads) return threads;
  const c = document.createElement('canvas'),
    r = seq(43);
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 16; i++)
    for (let k = 0; k < 16; k++) {
      const l = ((i + k) % 2 ? 236 : 196) + r() * 18;
      x.fillStyle = `rgb(${l},${l},${l})`;
      x.fillRect(i * 4, k * 4, 4, 4);
      x.fillStyle = 'rgba(0,0,0,.28)';
      if ((i + k) % 2) x.fillRect(i * 4, k * 4, 4, 1);
      else x.fillRect(i * 4, k * 4, 1, 4);
    }
  threads = new THREE.CanvasTexture(c);
  threads.wrapS = threads.wrapT = THREE.RepeatWrapping;
  threads.repeat.set(12, 7);
  threads.anisotropy = 8;
  threads.colorSpace = THREE.SRGBColorSpace;
  return threads;
};
/** Crumbs and small clods: grey, so that the colour of the earth stays. */
let crumb: THREE.CanvasTexture | null = null;
function crumbs() {
  if (crumb) return crumb;
  const c = document.createElement('canvas'),
    r = seq(911);
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  x.fillStyle = '#b4b4b4';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    const a = r() * 512,
      b = r() * 512,
      d = 1 + r() * r() * 13,
      l = 105 + r() * 140;
    for (const [X, Y] of [
      [a, b],
      [a - 512, b],
      [a, b - 512],
    ]) {
      const q = x.createRadialGradient(X - d * 0.3, Y - d * 0.3, 0, X, Y, d);
      q.addColorStop(0, `rgba(${l},${l},${l},.85)`);
      q.addColorStop(0.7, `rgba(${l * 0.7},${l * 0.7},${l * 0.7},.6)`);
      q.addColorStop(1, 'rgba(60,60,60,0)');
      x.fillStyle = q;
      x.fillRect(X - d, Y - d, 2 * d, 2 * d);
    }
  }
  crumb = new THREE.CanvasTexture(c);
  crumb.wrapS = crumb.wrapT = THREE.RepeatWrapping;
  crumb.repeat.set(6, 3.4);
  crumb.anisotropy = 8;
  crumb.colorSpace = THREE.SRGBColorSpace;
  return crumb;
}
/** The same numbers every time. */
const seq = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const potato = (r: () => number, x: number, y: number, z: number, detail = 1) => {
  const s = 0.026 + r() * 0.018,
    g = new THREE.SphereGeometry(1, 6 + 2 * detail, 4 + detail);
  g.scale(s * 1.35, s * 0.9, s);
  g.rotateY(r() * 6.28)
    .rotateZ((r() - 0.5) * 0.8)
    .translate(x, y, z);
  return paint(g, SKIN[Math.floor(r() * 4)], 0.75 + r() * 0.35);
};
/** A heap on the ground, and single ones round it. */
function heap() {
  const r = seq(77),
    out: THREE.BufferGeometry[] = [];
  const core = new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, 1.5708).scale(0.4, 0.2, 0.36);
  out.push(paint(core, EARTH));
  for (let i = 0; i < 170; i++) {
    const d = Math.sqrt(r()),
      a = r() * 6.283;
    out.push(potato(r, Math.cos(a) * d * 0.42, 0.21 * Math.sqrt(Math.max(0, 1 - d * d)) + 0.012, Math.sin(a) * d * 0.38, 0));
  }
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.283,
      d = 0.5 + r() * 0.5;
    out.push(potato(r, Math.cos(a) * d, 0.018, Math.sin(a) * d, 0));
  }
  return mergeGeometries(out)!;
}
/** A sack that stands by itself: full to the brim, or tied with string. Cloth first, what lies in it second. */
function sack(open: boolean): THREE.BufferGeometry[] {
  // radius and height from the ground up: it bulges, then the neck is drawn together and the cloth opens above the string
  const H = open
    ? [
        [0.15, 0],
        [0.19, 0.03],
        [0.215, 0.12],
        [0.222, 0.25],
        [0.21, 0.4],
        [0.195, 0.52],
        [0.2, 0.58],
        [0.212, 0.6],
        [0.205, 0.585],
        [0.185, 0.54],
      ]
    : [
        [0.15, 0],
        [0.19, 0.03],
        [0.215, 0.12],
        [0.225, 0.27],
        [0.215, 0.42],
        [0.18, 0.54],
        [0.11, 0.61],
        [0.05, 0.645],
        [0.036, 0.665],
        [0.05, 0.69],
        [0.085, 0.735],
        [0.1, 0.765],
        [0.07, 0.74],
        [0.02, 0.69],
      ];
  const c = new THREE.CatmullRomCurve3(H.map(([a, b]) => new THREE.Vector3(a, b, 0))),
    g = new THREE.LatheGeometry(
      c.getPoints(44).map((q) => new THREE.Vector2(Math.max(0.005, q.x), q.y)),
      40,
    ),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    v = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      up = Math.max(0, (y - 0.4) / 0.25),
      k = 1 + 0.03 * Math.sin(a * 5 + y * 16) + 0.022 * Math.sin(a * 3 - y * 23 + 1) + (open ? 0 : Math.min(0.16, up * 0.1) * Math.sin(a * 11)),
      slump = 0.035 * Math.sin(y * 3.4);
    p.setXYZ(i, x * k + slump, y, z * k * 0.88);
    v.set(0xcbbd98)
      .lerp(new THREE.Color(EARTH), 0.65 * Math.exp(-y * 9) + 0.12 * (0.5 + 0.5 * Math.sin(a * 2 + y * 8)))
      .toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  if (!open) return [g];
  const r = seq(31),
    out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283,
      d = Math.sqrt(r()) * 0.17;
    out.push(potato(r, Math.cos(a) * d + 0.03, 0.545 + 0.06 * (1 - d / 0.17), Math.sin(a) * d * 0.88));
  }
  return [g, mergeGeometries(out)!];
}
/** Earth turned over by the spade, in rows; its edge sinks into the field. */
function dug(w: Game['world'], x: number, z: number, yaw: number) {
  const L = 9,
    B = 5,
    g = new THREE.PlaneGeometry(L, B, 90, 50).rotateX(-Math.PI / 2),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    v = new THREE.Color(),
    n2 = (a: number, b: number) => Math.sin(a * 3.1 + b * 1.7) * Math.cos(b * 2.9 - a * 0.8) + 0.5 * Math.sin(a * 7.7 - b * 5.3),
    clod = (a: number, b: number) => {
      const h = Math.sin(Math.round(a * 11) * 12.99 + Math.round(b * 11) * 78.23) * 43758.5;
      return h - Math.floor(h);
    };
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getZ(i),
      e = Math.min(1, Math.max(0, (1 - Math.hypot(a / (L / 2), b / (B / 2)) ** 3 + 0.16 * n2(a, b)) * 2.4)),
      X = x + c * a - s * b,
      Z = z + s * a + c * b,
      q = clod(a, b),
      up = 0.022 * Math.sin(b * 8.4 + 0.6 * n2(a, b)) + 0.035 * q + 0.012 * n2(a * 2.3, b * 2.1) + 0.03;
    p.setXYZ(i, X - x, w.heightAt(X, Z) - w.heightAt(x, z) + up * e - 0.07 * (1 - e), Z - z);
    v.set(EARTH)
      .multiplyScalar(1.25 + 0.35 * q + 3 * (up - 0.04))
      .toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
let cloth: THREE.MeshStandardMaterial | null = null;
export const sackcloth = () =>
  (cloth ??= new THREE.MeshStandardMaterial({
    name: 'sackcloth',
    vertexColors: true,
    map: fine(),
    bumpMap: fine(),
    bumpScale: 0.8,
    roughness: 1,
    side: THREE.DoubleSide,
  }));
interface Crew {
  o: THREE.Group;
  earth: THREE.Mesh;
  bare: { x: number; z: number; r: number }[];
  x: number;
  z: number;
  t: number;
}
export class Harvest {
  crews: Crew[] = [];
  private geo: THREE.BufferGeometry[][] | null = null;
  private cloth = sackcloth();
  private soil = new THREE.MeshStandardMaterial({ name: 'dug earth', vertexColors: true, map: crumbs(), bumpMap: crumbs(), bumpScale: 3, roughness: 1 });
  private mat = new THREE.MeshStandardMaterial({ name: 'harvest', vertexColors: true, roughness: 0.95 });
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {}
  private get kits() {
    return (this.geo ??= [[heap()], sack(true), sack(false)]);
  }
  private parts(i: number) {
    return this.kits[i].map((q, k) => {
      const m = new THREE.Mesh(q, i && !k ? this.cloth : this.mat);
      m.castShadow = m.receiveShadow = true;
      return m;
    });
  }
  kit() {
    return [
      ...this.parts(0),
      ...this.parts(1),
      new THREE.Mesh(new THREE.PlaneGeometry(1, 1).setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)), this.soil),
    ];
  }
  /** Everything stands on the field as it slopes. */
  private put(o: THREE.Group, i: number, x: number, z: number, yaw: number, s = 1) {
    const w = this.g.world,
      m = new THREE.Group(),
      y = w.heightAt(x, z),
      n = V(w.heightAt(x - 0.3, z) - w.heightAt(x + 0.3, z), 0.6, w.heightAt(x, z - 0.3) - w.heightAt(x, z + 0.3)).normalize();
    m.position.set(x, y + 0.035, z);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw));
    m.scale.setScalar(s);
    m.add(...this.parts(i));
    o.add(m);
  }
  /** People gather behind the man with the spade at (x, z). */
  crew(x: number, z: number, see: (x: number, z: number) => boolean) {
    const w = this.g.world,
      A = this.amb;
    if (this.crews.length > 1 || !/[14]/.test(`${w.cropAt(x, z)}`) || w.slopeAt(x, z) > 0.2) return false;
    const a = R() * 6.283,
      c = Math.cos(a),
      s = Math.sin(a),
      at = (u: number, v: number): [number, number] => [x + c * u - s * v, z + s * u + c * v],
      ok = (u: number, v: number) => {
        const [X, Z] = at(u, v);
        return w.fieldAt(X, Z) > 0.5 && w.wetAt(X, Z) < 0.3 && !A.kept(X, Z) && see(X, Z) && w.plotEdgeAt(X, Z) > 0.8;
      };
    if (
      ![
        [-6, 0],
        [-3, 2],
        [-3, -2],
        [-7, 3],
        [2, 0],
      ].every(([u, v]) => ok(u, v))
    )
      return false;
    const o = new THREE.Group();
    this.put(o, 0, ...at(-4.6, 0.3), a);
    this.put(o, 0, ...at(-7.4, -1.1), a + 2, 0.8);
    this.put(o, 1, ...at(-5.1, 1.7), a);
    const n = 3 + Math.floor(R() * 4);
    for (let i = 0; i < n; i++) this.put(o, 2, ...at(-6.2 - i * 0.62, 2.9 + (R() - 0.5) * 0.2), R() * 6, 0.93 + R() * 0.14);
    const [ex, ez] = at(-4.2, -0.2),
      earth = new THREE.Mesh(dug(w, ex, ez, a), this.soil);
    earth.position.set(ex, w.heightAt(ex, ez), ez);
    earth.receiveShadow = true;
    o.add(earth);
    const bare = [-3, 0, 3].map((u) => {
      const [X, Z] = at(-4.2 + u, -0.2);
      return { x: X, z: Z, r: u ? 1.7 : 2.3 };
    });
    rugs.push(...bare);
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.crews.push({ o, earth, bare, x, z, t: 0 });
    const team = [
      [-3.75, 0.35, -4.6, 0.3],
      [-4.75, -0.6, -4.6, 0.3],
      [-6.7, -0.85, -7.4, -1.1],
    ];
    for (const [i, [u, v, tu, tv]] of team.entries()) {
      if (i === 2 && R() < 0.35) continue;
      const [X, Z] = at(u, v),
        [tx, tz] = at(tu, tv),
        q = A.add(
          'farm',
          A.model(i === 1 ? ['woman_a', 'woman_b', 'woman_c'] : R() < 0.25 ? ['boy'] : ['man_a', 'man_b', 'man_c', 'elder_man']),
          X,
          Z,
          Math.atan2(tx - X, tz - Z),
          { gathers: 1 },
        );
      this.gather(q);
    }
    return true;
  }
  /** On his heels: takes one from the loose earth, wipes it and lays it on the heap. */
  gather(s: Soul) {
    const p = s.p,
      h = new Hands();
    let t = R() * 4;
    void p.play('squat', { loop: true });
    p.act = (r, dt) => {
      t += dt;
      const u = (t % 3.1) / 3.1,
        i = Math.floor(t / 3.1) % 2,
        sx = i ? -1 : 1,
        from = V(sx * 0.42, 0.1, 0.32),
        mid = V(sx * 0.08, 0.42, 0.4),
        to = V(sx * 0.07, 0.24, 0.62),
        P =
          u < 0.3
            ? mid.clone().lerp(from, ease(u / 0.3))
            : u < 0.38
              ? from
              : u < 0.62
                ? from.clone().lerp(mid, ease((u - 0.38) / 0.24))
                : u < 0.8
                  ? mid.clone().lerp(to, ease((u - 0.62) / 0.18))
                  : to.clone().lerp(mid, ease((u - 0.8) / 0.2));
      h.body(i, P, { f: V(-sx * 0.2, -0.7, 0.7), n: V(-sx * 0.4, -0.7, -0.4), grip: u > 0.33 && u < 0.76 ? 0.75 : 0.25 });
      h.body(1 - i, V(-sx * 0.1, 0.4 + 0.02 * Math.sin(t * 5), 0.4), { f: V(sx * 0.5, -0.3, 0.8), n: V(sx * 0.6, 0.4, 0), grip: 0.4 });
      h.bend(u > 0.2 && u < 0.45 ? 0.3 : 0.16);
      h.apply(r, dt);
    };
  }
  /** Sacks and heaps go when the player is far away. */
  update(dt: number) {
    for (const c of [...this.crews]) {
      if ((c.t -= dt) > 0) continue;
      c.t = 1;
      const P = this.g.player.position;
      if (Math.hypot(P.x - c.x, P.z - c.z) > 150) this.away(c);
    }
  }
  private away(c: Crew) {
    c.o.removeFromParent();
    c.earth.geometry.dispose();
    for (const q of c.bare) if (rugs.includes(q)) rugs.splice(rugs.indexOf(q), 1);
    this.crews.splice(this.crews.indexOf(c), 1);
  }
  clear() {
    for (const c of [...this.crews]) this.away(c);
  }
}
