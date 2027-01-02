import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../../../core/types';
import { mats, mesh, std } from '../../../life/things';
/** What the wedding night puts into the car park and into the dealer's yard, made in code from the shared materials, and the fireworks over the hall. */
type Geo = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geo => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
  tube = (r: number, h: number, x = 0, y = 0, z = 0, r2 = r): Geo => new THREE.CylinderGeometry(r2, r, h, 14).translate(x, y, z),
  one = (...g: Geo[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
let lit: THREE.MeshStandardMaterial | null = null;
const glow = () =>
  (lit ??= std(0xffe2b0, 0.5, {
    emissive: 0xffc870,
    emissiveIntensity: 2.2,
  }) as THREE.MeshStandardMaterial);
/** The hut at the gate: 2.4 m square, a door to the gate, a lit window to the yard, and under the window the board with the five rings of keys. Its front (-z) looks into the yard. */
export function hut() {
  const o = new THREE.Group(),
    M = mats();
  mesh(one(box(2.4, 2.25, 2.4, 0, 1.125, 0)), M.plaster, 0, 0, 0, o);
  mesh(one(box(2.8, 0.1, 2.8, 0, 2.3, 0), box(0.9, 1.95, 0.06, 0.55, 0.975, 1.21), box(1.0, 0.04, 0.16, -0.3, 1.02, -1.27)), M.dark, 0, 0, 0, o);
  mesh(box(0.9, 0.7, 0.04, -0.3, 1.45, -1.215), glow(), 0, 0, 0, o);
  /* the window's frame with its bars, a plinth, corner posts, and a bulb under the roof's edge over the keys */ mesh(
    one(
      ...[-0.47, -0.16, 0.16, 0.47].map((x) => box(0.04, 0.76, 0.05, -0.3 + x, 1.45, -1.235)),
      ...[-0.37, 0, 0.37].map((y) => box(0.98, 0.04, 0.05, -0.3, 1.45 + y, -1.235)),
      box(2.5, 0.16, 2.5, 0, 0.08, 0),
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(0.12, 2.25, 0.12, a * 1.17, 1.125, b * 1.17))),
    ),
    M.dark,
    0,
    0,
    0,
    o,
  );
  mesh(new THREE.SphereGeometry(0.055, 10, 8).translate(0.45, 2.15, -1.3), glow(), 0, 0, 0, o);
  mesh(box(0.86, 0.36, 0.03, -0.3, 0.72, -1.215), M.wood, 0, 0, 0, o);
  const keys = [0, 1, 2, 3, 4].map((i) => {
    const k = mesh(
      one(new THREE.TorusGeometry(0.028, 0.005, 6, 14).translate(0, 0, 0), box(0.012, 0.07, 0.004, 0, -0.06, 0), box(0.03, 0.045, 0.012, 0.012, -0.1, 0)),
      M.steel,
      -0.62 + i * 0.16,
      0.8,
      -1.24,
      o,
    );
    return k;
  });
  return { o, keys };
}
/** The drivers' tea: a rug on the tar, a tray, a pot and five glasses. */
export function tea() {
  const o = new THREE.Group(),
    M = mats();
  mesh(box(2.9, 0.02, 2.1, 0, 0.012, 0), M.red, 0, 0, 0, o);
  mesh(one(box(2.6, 0.022, 0.12, 0, 0.013, 0.86), box(2.6, 0.022, 0.12, 0, 0.013, -0.86)), M.cloth, 0, 0, 0, o);
  o.add(tray());
  return o;
}
/** A round tray with a pot and glasses, for the rug and for her hands. */
export function tray() {
  const o = new THREE.Group(),
    M = mats();
  mesh(one(tube(0.24, 0.012, 0, 0.03, 0), new THREE.TorusGeometry(0.24, 0.008, 6, 24).rotateX(Math.PI / 2).translate(0, 0.04, 0)), M.steel, 0, 0, 0, o);
  mesh(one(new THREE.SphereGeometry(0.075, 14, 10).scale(1, 0.9, 1).translate(0.06, 0.11, 0), tube(0.012, 0.1, 0.16, 0.13, 0), tube(0.03, 0.02, 0.06, 0.185, 0)), M.cap, 0, 0, 0, o);
  mesh(one(...[0, 1, 2, 3, 4].map((i) => tube(0.022, 0.06, -0.1 + Math.cos(i * 1.3) * 0.1, 0.066, Math.sin(i * 1.3) * 0.13, 0.027))), M.dough, 0, 0, 0, o);
  return o;
}
/** Crates against a wall, as steps, three wide so that nobody walks past them in the dark: low ones before high ones (-z is the wall's side). */
export function crates() {
  const o = new THREE.Group(),
    M = mats(),
    slats = (w: number, h: number, d: number, x: number, z: number) =>
      one(box(w, h, d, x, h / 2, z), box(w + 0.03, 0.07, d + 0.03, x, 0.06, z), box(w + 0.03, 0.07, d + 0.03, x, h - 0.06, z));
  mesh(one(...[-1.16, 0, 1.15].map((x) => slats(1.1, 1.0, 0.9, x, -0.45)), ...[-1.02, 0.05, 1.1].map((x) => slats(1.0, 0.5, 0.8, x, 0.42))), M.wood, 0, 0, 0, o);
  return o;
}
/** The front of the dealer's yard: sheet panels on posts, `from` to `to` along x, with an open gate round `gate`; two lamps on the gate's posts. */
export function yardFront(from: number, to: number, gate: number, wide: number) {
  const o = new THREE.Group(),
    M = mats(),
    sheet: Geo[] = [],
    post: Geo[] = [];
  for (const [a, b] of [
    [from, gate - wide],
    [gate + wide, to],
  ]) {
    sheet.push(box(b - a, 2.0, 0.05, (a + b) / 2, 1.1, 0));
    for (let x = a; x < b + 0.1; x += (b - a) / Math.max(1, Math.round((b - a) / 2.4))) post.push(box(0.09, 2.25, 0.09, x, 1.125, 0.07));
  }
  for (const s of [-1, 1]) post.push(box(0.16, 3.2, 0.16, gate + s * wide, 1.6, 0), box(0.5, 0.05, 0.05, gate + s * (wide - 0.25), 3.15, 0));
  mesh(one(...sheet), M.iron, 0, 0, 0, o);
  mesh(one(...post), M.dark, 0, 0, 0, o);
  mesh(one(...[-1, 1].map((s) => new THREE.SphereGeometry(0.09, 10, 8).translate(gate + s * (wide - 0.5), 3.05, 0))), glow(), 0, 0, 0, o);
  return o;
}

const COLOURS = [0xffd27a, 0xff5a4a, 0x8fd8ff, 0xc9a2ff, 0x9dff9a, 0xffffff],
  MOST = 1800,
  G = 4.2;
interface Rocket {
  at: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  hue: number;
}
/** A soft round spark: points are squares without it. */
function spark() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d')!,
    r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.35, 'rgba(255,255,255,.75)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const sparks = () =>
  new THREE.PointsMaterial({
    size: 1.5,
    map: spark(),
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
/** Rockets from behind the hall that burst into stars over its roof, low enough to be seen from among the cars. One draw call, no light of its own; the sound comes from the mission's own recordings. */
export class Fireworks {
  readonly o: THREE.Points;
  private p = new Float32Array(MOST * 3);
  private c = new Float32Array(MOST * 3);
  private v = new Float32Array(MOST * 3);
  private life = new Float32Array(MOST);
  private hue = new Float32Array(MOST * 3);
  private next = 0;
  private rockets: Rocket[] = [];
  private wait = 0;
  /** rockets go up */ on = false;
  /** bursts so far */ n = 0;
  constructor(
    private g: Game,
    /** from where they rise, and how high they burst above it */ private from: {
      x: number;
      y: number;
      z: number;
    },
    private sound: (k: 'rise' | 'burst', at: THREE.Vector3) => void,
  ) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.p.fill(-9999);
    this.o = new THREE.Points(geo, sparks());
    this.o.frustumCulled = false;
    this.o.renderOrder = 5;
    g.scene.add(this.o);
  }
  private star(at: THREE.Vector3, vx: number, vy: number, vz: number, life: number, r: number, gr: number, b: number) {
    const i = this.next;
    this.next = (i + 1) % MOST;
    this.p.set([at.x, at.y, at.z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.hue.set([r, gr, b], i * 3);
    this.life[i] = life;
  }
  private burst(q: Rocket) {
    const c = new THREE.Color(COLOURS[q.hue % COLOURS.length]),
      n = 110 + Math.floor(Math.random() * 60),
      s = 15 + Math.random() * 9;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1,
        a = Math.random() * Math.PI * 2,
        r = Math.sqrt(1 - u * u),
        k = s * (0.82 + Math.random() * 0.25);
      this.star(q.at, r * Math.cos(a) * k, u * k, r * Math.sin(a) * k, 1.5 + Math.random() * 0.9, c.r, c.g, c.b);
    }
    this.n++;
    this.sound('burst', q.at);
  }
  update(dt: number) {
    if (this.on && (this.wait -= dt) <= 0) {
      this.wait = 0.45 + Math.random() * 1.1;
      const at = new THREE.Vector3(this.from.x + (Math.random() - 0.5) * 26, this.from.y, this.from.z + (Math.random() - 0.5) * 30);
      this.rockets.push({
        at,
        v: new THREE.Vector3((Math.random() - 0.5) * 5, 18 + Math.random() * 5, (Math.random() - 0.5) * 5),
        t: 1.25 + Math.random() * 0.5,
        hue: Math.floor(Math.random() * COLOURS.length),
      });
      this.sound('rise', at);
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const q = this.rockets[i];
      q.at.addScaledVector(q.v, dt);
      q.v.y -= G * dt;
      if (Math.random() < dt * 40) this.star(q.at, 0, -1, 0, 0.35, 1, 0.75, 0.4);
      if ((q.t -= dt) <= 0) {
        this.burst(q);
        this.rockets.splice(i, 1);
      }
    }
    const { p, v, c, life, hue } = this,
      drag = Math.exp(-1.5 * dt);
    for (let i = 0; i < MOST; i++) {
      if (life[i] <= 0) continue;
      const k = i * 3;
      if ((life[i] -= dt) <= 0) {
        p[k + 1] = -9999;
        continue;
      }
      v[k] *= drag;
      v[k + 1] = v[k + 1] * drag - G * 0.6 * dt;
      v[k + 2] *= drag;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
      const f = Math.min(1, life[i] * 1.6) * (0.75 + 0.25 * Math.sin(life[i] * 37 + i));
      c[k] = hue[k] * f;
      c[k + 1] = hue[k + 1] * f;
      c[k + 2] = hue[k + 2] * f;
    }
    this.o.geometry.attributes.position.needsUpdate = true;
    this.o.geometry.attributes.color.needsUpdate = true;
  }
  end() {
    this.o.removeFromParent();
    this.o.geometry.dispose();
    const m = this.o.material as THREE.PointsMaterial;
    m.map?.dispose();
    m.dispose();
  }
}
/** One of each, drawn once while the game loads: no halt when the first rocket bursts. */
export const samples = () => [
  hut().o,
  tea(),
  crates(),
  yardFront(0, 10, 5, 2),
  new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0], 3)).setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1], 3)),
    sparks(),
  ),
];
