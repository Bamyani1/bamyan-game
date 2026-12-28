import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rig } from '../actors/rig';
import type { Car } from './car';
import type { Wheel } from './model';
import { clamp } from './specs';
/** What the driver has before him: gauges, the hands on the wheel, and how the people inside sway. */
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  p = new THREE.Vector3(),
  q = new THREE.Vector3(),
  e = new THREE.Vector3(),
  n = new THREE.Vector3();
/** Where a hand rests: angle on the rim above the horizontal, and how far it may be taken along before it grips anew. */
const HOME = 0.32,
  UP = 1.05,
  DOWN = -0.62;
/** A point on the rim. i: 0 left, 1 right. a: angle above the horizontal, on that hand's side. */
export function rim(w: Wheel, i: number, a: number, out: THREE.Vector3) {
  return out
    .copy(w.pos)
    .addScaledVector(X, (i ? -1 : 1) * Math.cos(a) * w.r)
    .addScaledVector(w.up, Math.sin(a) * w.r);
}
/** The angle of a hand that goes along with the wheel and stops at the end of its reach: for people seen from outside. */
export const along = (i: number, turn: number) => clamp(HOME + (i ? turn : -turn), DOWN, UP);
/** Two hands on a turning wheel. Each goes along with the rim; at the end of its reach it lets go, one hand at a time, and takes a new hold further back. */
export class Hands {
  private a = [HOME, HOME];
  private t = [1, 1];
  private from = [HOME, HOME];
  private to = [HOME, HOME];
  private last = 0;
  update(dt: number, turn: number) {
    const d = turn - this.last;
    this.last = turn;
    const busy = this.t[0] < 1 || this.t[1] < 1;
    let one = busy;
    for (let i = 0; i < 2; i++) {
      const go = i ? d : -d;
      if (this.t[i] < 1) {
        this.t[i] = Math.min(1, this.t[i] + dt / 0.2);
        const k = this.t[i];
        this.a[i] = this.from[i] + (this.to[i] - this.from[i]) * k * k * (3 - 2 * k);
        continue;
      }
      this.a[i] = clamp(this.a[i] + go, DOWN - 0.5, UP + 0.4);
      if (one) continue;
      const s = this.a[i],
        end = s > UP ? DOWN + 0.35 : s < DOWN ? UP - 0.3 : Math.abs(turn) < 0.12 && Math.abs(d) < 0.02 && Math.abs(s - HOME) > 0.2 ? HOME : null;
      if (end === null) continue;
      this.from[i] = s;
      this.to[i] = end;
      this.t[i] = 0;
      one = true;
    }
  }
  /** Puts the palms of the figure on the rim. `root` is the figure's own space, which stands parallel to the vehicle. */
  hold(r: Rig, w: Wheel, car: THREE.Object3D, root: THREE.Object3D) {
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        a = this.a[i],
        lift = Math.sin(Math.PI * this.t[i]) * (this.t[i] < 1 ? 1 : 0);
      rim(w, i, a, p);
      n.copy(p).sub(w.pos).normalize(); /* outwards from the hub */
      p.addScaledVector(n, -0.02 + 0.06 * lift).addScaledVector(w.axis, 0.012 + 0.05 * lift);
      car.localToWorld(p);
      root.worldToLocal(o.p.copy(p));
      o.f.copy(w.axis).multiplyScalar(-0.86).addScaledVector(w.up, 0.42).addScaledVector(n, -0.12).normalize();
      o.n.copy(n).multiplyScalar(-0.9).addScaledVector(w.axis, -0.42).normalize();
      o.w = o.dir = 1;
      o.grip = 1 - 0.7 * lift;
    }
    r.elbows = 0.55;
    r.handW[0] = r.handW[1] = 0;
  }
}
/** People in a car are thrown a little to the outside of a bend, forward when it brakes and back when it pulls away; they settle with a small swing. Metres sideways and lengthways at one metre above the seat. */
export class Sway {
  x = 0;
  z = 0;
  private vx = 0;
  private vz = 0;
  private v0 = 0;
  private az = 0;
  update(dt: number, speed: number, yawRate: number) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    const acc = clamp((speed - this.v0) / dt, -14, 14);
    this.v0 = speed;
    this.az += (acc - this.az) * Math.min(1, dt * 12);
    const tx = clamp(-speed * yawRate, -9, 9) * 0.017,
      tz = clamp(-this.az, -5, 9) * 0.016;
    this.vx += ((tx - this.x) * 60 - this.vx * 9) * dt;
    this.vz += ((tz - this.z) * 60 - this.vz * 9) * dt;
    this.x = clamp(this.x + this.vx * dt, -0.2, 0.2);
    this.z = clamp(this.z + this.vz * dt, -0.12, 0.2);
  }
  /** Leans a figure whose origin is its seat: what is higher moves further, the legs stay. */
  lean(m: THREE.Matrix4, s: [number, number, number]) {
    m.set(1, this.x, 0, s[0], 0, 1, 0, s[1], 0, this.z, 1, s[2], 0, 0, 0, 1);
  }
}
const TOPS: [number, number][] = [
  [60, 10],
  [100, 20],
  [140, 20],
  [180, 20],
  [320, 40],
];
const S0 = -2.2,
  S1 = 2.2,
  F0 = -0.95,
  F1 = 0.95,
  NEED = 0xff5a1e;
function dial(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  a0: number,
  a1: number,
  n: number,
  sub: number,
  text: (i: number) => string | null,
) {
  c.strokeStyle = c.fillStyle = '#e9e3cf';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 0; i <= n * sub; i++) {
    const a = a0 + ((a1 - a0) * i) / (n * sub),
      s = Math.sin(a),
      k = -Math.cos(a),
      big = i % sub === 0;
    c.lineWidth = big ? 5 : 2.5;
    c.beginPath();
    c.moveTo(x + s * r, y + k * r);
    c.lineTo(x + s * r * (big ? 0.85 : 0.91), y + k * r * (big ? 0.85 : 0.91));
    c.stroke();
    const t = big ? text(i / sub) : null;
    if (t) c.fillText(t, x + s * r * 0.68, y + k * r * 0.68);
  }
}
/** One panel of gauges for the vehicle the player drives: speed, fuel, the two arrows and the lamp sign. It moves from car to car. */
export class Dash {
  root = new THREE.Group();
  private face: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private needle: THREE.MeshBasicMaterial;
  private speed: THREE.Object3D;
  private fuel: THREE.Object3D;
  private arrows: THREE.Mesh[];
  private low: THREE.Mesh;
  private tex = new Map<number, THREE.CanvasTexture>();
  private car: Car | null = null;
  private top = 100;
  private a = 0;
  private f = 0;
  private spots = new Map<string, { p: THREE.Vector3; q: THREE.Quaternion } | null>();
  constructor(adopt: (m: THREE.Material) => void) {
    this.root.name = 'veh_dash';
    this.root.scale.setScalar(0.86);
    const box = new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.85 });
    adopt(box);
    const dark: THREE.BufferGeometry[] = [
      new THREE.BoxGeometry(0.29, 0.012, 0.075).translate(0, 0.068, 0.012),
      new THREE.BoxGeometry(0.285, 0.13, 0.05).translate(0, 0, -0.028),
    ]; /* hood, back and the caps of the needles: drawn as one */
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0 });
    adopt(this.mat);
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.264, 0.112), this.mat);
    this.root.add(this.face);
    this.needle = new THREE.MeshBasicMaterial({ color: NEED });
    const pin = (l: number, w: number, x: number, y: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, 0.004);
      o.add(new THREE.Mesh(new THREE.PlaneGeometry(w, l * 1.2).translate(0, l * 0.4, 0), this.needle));
      dark.push(new THREE.CircleGeometry(w * 2.4, 12).translate(x, y, 0.005));
      this.root.add(o);
      return o;
    };
    this.speed = pin(0.04, 0.0026, -0.044, -0.003);
    this.fuel = pin(0.026, 0.0022, 0.076, -0.018);
    this.root.add(new THREE.Mesh(mergeGeometries(dark), box));
    const tri = (s: number) => {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([s * 0.007, 0, 0, 0, s * 0.006, 0, 0, -s * 0.006, 0], 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x27d04a }));
      m.position.set(0.045 + s * 0.012 + 0.018, 0.043, 0.003);
      this.root.add(m);
      return m;
    };
    this.arrows = [tri(-1), tri(1)];
    this.low = new THREE.Mesh(new THREE.CircleGeometry(0.0042, 12), new THREE.MeshBasicMaterial({ color: 0xffa21a }));
    this.low.position.set(0.103, -0.04, 0.003);
    this.root.add(this.low);
    this.root.visible = false;
  }
  /** As it looks in a car, to be prepared while the game loads; `put` takes it away again. */
  early() {
    this.mat.map = this.mat.emissiveMap = this.picture(180);
    this.mat.needsUpdate = true;
    this.root.visible = true;
    return this.root;
  }
  put() {
    this.root.removeFromParent();
    this.root.visible = false;
  }
  private picture(top: number) {
    let t = this.tex.get(top);
    if (t) return t;
    const cv = document.createElement('canvas');
    cv.width = 660;
    cv.height = 280;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#0a0a0b';
    c.fillRect(0, 0, 660, 280);
    const step = TOPS.find((q) => q[0] >= top)![1];
    c.font = '600 25px system-ui, sans-serif';
    dial(c, 220, 148, 124, S0, S1, top / step, 4, (i) => String(i * step));
    c.font = '500 18px system-ui, sans-serif';
    c.fillStyle = '#b9b29c';
    c.fillText('km/h', 220, 222);
    c.font = '600 27px system-ui, sans-serif';
    dial(c, 520, 186, 84, F0, F1, 2, 2, (i) => ['E', null, 'F'][i]);
    c.fillStyle = '#e9e3cf';
    c.fillRect(510, 205, 15, 21);
    c.fillStyle = '#0a0a0b';
    c.fillRect(513, 208, 9, 7);
    c.fillStyle = '#e9e3cf';
    c.fillRect(507, 226, 21, 3);
    c.fillRect(526, 211, 3, 14); /* a pump */
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.tex.set(top, t);
    return t;
  }
  /** Where the panel fits: on the dashboard, seen from the seat through the upper half of the wheel. */
  private spot(c: Car) {
    let s = this.spots.get(c.look);
    if (s !== undefined) return s;
    s = null;
    const w = c.model.wheel;
    if (w && !c.spec.bike && c.kind !== 'zarang') {
      e.set(...c.spec.seat);
      e.y += c.spec.mass > 6000 ? 0.82 : 0.67;
      e.z += 0.06;
      q.copy(w.pos)
        .addScaledVector(w.up, w.r * 0.6)
        .sub(e);
      const reach = q.length();
      q.normalize();
      let d = reach + 0.2;
      const m2 = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      /* in front of whatever is there, all of it */ for (const [a, k] of [
        [0, 0],
        [0, -0.055],
        [-0.13, -0.055],
        [0.13, -0.055],
        [-0.13, 0.05],
        [0.13, 0.05],
      ]) {
        const to = e
          .clone()
          .addScaledVector(q, reach + 0.1)
          .addScaledVector(X, a);
        to.y += k;
        const v = to.sub(e).normalize(),
          ray = new THREE.Raycaster(e.clone(), v, reach + 0.02, reach + 0.5);
        for (const b of c.model.body)
          if (!b.glass) for (const h of ray.intersectObject(new THREE.Mesh(b.geo[0], m2), false)) d = Math.min(d, h.distance * v.dot(q) - 0.012);
      }
      /* but always behind the rim */ for (const a of [-0.055, 0.055])
        d = Math.max(d, -(p.copy(e).sub(w.pos).addScaledVector(Y, a).dot(w.axis) + 0.03) / q.dot(w.axis));
      const m = new THREE.Matrix4(),
        z = q.clone().negate(),
        at = e.clone().addScaledVector(q, d),
        x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize();
      m.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
      s = { p: at, q: new THREE.Quaternion().setFromRotationMatrix(m) };
    }
    this.spots.set(c.look, s);
    return s;
  }
  update(dt: number, c: Car | null, night: number, near: boolean) {
    if (c !== this.car) {
      this.root.removeFromParent();
      this.car = c;
      const s = c && this.spot(c);
      if (s) {
        this.root.position.copy(s.p);
        this.root.quaternion.copy(s.q);
        c!.root.add(this.root);
        this.top = TOPS.find((t) => t[0] >= c!.spec.top * 3.0)?.[0] ?? 180;
        this.mat.map = this.mat.emissiveMap = this.picture(this.top);
        this.mat.needsUpdate = true;
        this.a = 0;
        this.f = 0;
      }
    }
    if (!c || !this.root.parent) return;
    this.root.visible = near;
    if (!near) return;
    this.speed.visible = this.fuel.visible = c.camD < 4;
    /* 2 mm wide: from behind the car nobody sees them */ const on = !c.dead;
    this.a += ((on ? Math.abs(c.speed) * 3.6 : 0) - this.a) * Math.min(1, dt * 9);
    this.f += ((on ? c.fuel : 0) - this.f) * Math.min(1, dt * 1.6); /* a float in a tank is slow */
    this.speed.rotation.z = -(S0 + (S1 - S0) * Math.min(1.03, this.a / this.top));
    this.fuel.rotation.z = -(F0 + (F1 - F0) * clamp(this.f, 0, 1));
    this.mat.emissiveIntensity = c.lights ? 0.75 : 0.02;
    this.needle.color.setHex(NEED).multiplyScalar(c.lights ? 1 : 0.35 + 0.65 * (1 - night));
    const b = c.blinking;
    this.arrows[0].visible = (b & 2) > 0;
    this.arrows[1].visible = (b & 4) > 0;
    this.low.visible = on && c.fuel < 0.12;
  }
}
/** First person at the wheel: the driver sees his own arms and lap, not the inside of his head. */
export function headless(r: Rig, on: boolean) {
  const B = (r as unknown as { def: { bones: { name: string; parent: number }[] } }).def.bones;
  if (!on && !r.girth) return;
  const g = (r.girth ??= new Float32Array(B.length * 3).fill(1)),
    top = B.findIndex((b) => /(^|_)Head$/.test(b.name));
  if (top < 0) return;
  const kept = KEPT.get(r) ?? g.slice();
  if (on && !KEPT.has(r)) KEPT.set(r, kept);
  for (let i = top; i < B.length; i++) {
    let k = i;
    while (k > top) k = B[k].parent;
    if (k === top) for (let j = 0; j < 3; j++) g[i * 3 + j] = on ? 1e-3 : kept[i * 3 + j];
  }
  if (!on) KEPT.delete(r);
}
const KEPT = new WeakMap<Rig, Float32Array>();
