/** The plane as one sees it: moving tail, wing flaps, wheels, door, propeller. x left, y up, z nose. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { RAPIER } from '../core/physics';
import type { Flight } from './flight';
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  q = new THREE.Quaternion(),
  clamp = THREE.MathUtils.clamp;
/** The turning blades as a grey haze: one picture, once made. */
let haze: THREE.MeshBasicMaterial | null = null;
function blur() {
  if (haze) return haze;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 127);
  g.addColorStop(0, 'rgba(70,72,78,0)');
  g.addColorStop(0.16, 'rgba(70,72,78,.3)');
  g.addColorStop(0.8, 'rgba(96,98,104,.16)');
  g.addColorStop(0.83, 'rgba(225,225,222,.17)');
  g.addColorStop(0.97, 'rgba(225,225,222,.12)');
  g.addColorStop(1, 'rgba(225,225,222,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.3,
      w = x.createConicGradient(a, 128, 128);
    w.addColorStop(0, 'rgba(255,255,255,0)');
    w.addColorStop(0.04, 'rgba(235,238,245,.16)');
    w.addColorStop(0.08, 'rgba(255,255,255,0)');
    w.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = w;
    x.globalCompositeOperation = 'source-atop';
    x.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (haze = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
}
export class Body {
  root = new THREE.Group();
  /** 0 shut, 1 open */ door = 0;
  doorTo = 0;
  /** turns of the engine per second */ rps = 0;
  private n: Record<string, THREE.Object3D> = {};
  private hinge = new Map<THREE.Object3D, THREE.Vector3>();
  private disc: THREE.Mesh[];
  private turn = 0;
  private column = 0;
  private cols: { c: InstanceType<typeof RAPIER.Collider>; at: THREE.Vector3 }[] = [];
  constructor(
    private g: Game,
    scene: THREE.Object3D,
    /** middle and half size of the solid parts */ solid: [number, number, number, number, number, number][],
    blade: number,
  ) {
    for (const o of [...scene.children]) {
      this.root.add(o);
      this.n[o.name] = o;
      if (typeof o.userData.hinge === 'number') this.hinge.set(o, new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.userData.hinge));
      if (typeof o.userData.tilt === 'number') this.hinge.set(o, new THREE.Vector3(0, 1, 0).applyAxisAngle(X, o.userData.tilt));
      o.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) {
          m.castShadow = ((m as THREE.Mesh).material as THREE.Material).name !== 'glass';
          m.receiveShadow = true;
        }
      });
    }
    const G = new THREE.CircleGeometry(blade, 40);
    this.disc = [this.n.prop, this.n.prop2].filter(Boolean).map((p) => {
      const d = new THREE.Mesh(G, blur());
      d.position.copy(p.position);
      d.position.z += 0.02;
      d.renderOrder = 6;
      this.root.add(d);
      return d;
    });
    this.column = this.n.yokeL.position.z;
    this.root.name = 'plane';
    for (const [x, y, z, a, b, c] of solid) this.cols.push({ c: g.physics.staticBox(0, -500, 0, a, b, c), at: new THREE.Vector3(x, y, z) });
  }
  get yoke() {
    return this.n.yokeL;
  }
  part(n: string) {
    return this.n[n];
  }
  /** Its solid parts stand where it stands, or are away while it moves. */
  solid(on: boolean) {
    const v = new THREE.Vector3(),
      r = this.root;
    r.updateMatrixWorld();
    for (const o of this.cols) {
      o.c.setEnabled(on);
      if (!on) continue;
      v.copy(o.at).applyMatrix4(r.matrixWorld);
      o.c.setTranslation(v);
      o.c.setRotation(r.quaternion);
    }
  }
  show(f: Flight, dt: number, running: boolean) {
    const n = this.n,
      e = (k: number) => 1 - Math.exp(-k * dt),
      s = f.stick;
    this.root.position.copy(f.p);
    this.root.quaternion.copy(f.q);
    const set = (o: THREE.Object3D | undefined, a: number) => {
      if (o) o.quaternion.setFromAxisAngle(this.hinge.get(o) ?? X, a);
    };
    const fl = -0.55 * f.flaps * (running ? 1 : 0);
    set(n.flapL, fl);
    set(n.flapR, fl);
    set(n.aileronL, -0.4 * s.x);
    set(n.aileronR, 0.4 * s.x);
    set(n.elevator, 0.42 * s.y);
    n.rudder.quaternion.setFromAxisAngle(this.hinge.get(n.rudder) ?? Y, f.rolling ? -f.steer * 0.8 : clamp(s.x * 0.18 - f.beta * 0.5, -0.4, 0.4));
    for (const y of [n.yokeL, n.yokeR])
      if (y) {
        y.rotation.z = s.x * 0.95;
        y.position.z = this.column - s.y * 0.07;
      }
    if (n.fork) n.fork.rotation.y = f.steer;
    for (const w of ['wheel0', 'wheelL', 'wheelR'])
      if (n[w]) {
        q.setFromAxisAngle(X, f.spin / f.k.tyre);
        n[w].quaternion.identity();
        if (w === 'wheel0') n[w].rotation.y = f.steer;
        n[w].quaternion.multiply(q);
      }
    this.door += clamp(this.doorTo - this.door, -dt * 1.9, dt * 1.7);
    const open = this.door * this.door * (3 - 2 * this.door);
    n.door.rotation.y = -1.25 * open;
    if (n.ladder) {
      n.ladder.visible = open > 0.02;
      n.ladder.scale.y = Math.max(0.02, open);
    }
    const two = !!n.prop2,
      to = running ? (two ? 17 + 9 * f.throttle : 11 + 32 * f.throttle) + f.air * 0.06 : 0;
    this.rps += (to - this.rps) * e(running ? 1.6 : 0.9);
    if (!running && this.rps < 0.3) this.rps = 0;
    this.turn = (this.turn + this.rps * Math.PI * 2 * dt) % (Math.PI * 2);
    n.prop.rotation.z = this.turn;
    if (two) n.prop2.rotation.z = -this.turn;
    const k = THREE.MathUtils.smoothstep(this.rps, 5, 12);
    blur().opacity = k;
    n.prop.visible = k < 0.9;
    if (two) n.prop2.visible = n.prop.visible;
    this.disc.forEach((d, i) => {
      d.visible = k > 0.01;
      d.rotation.z = (i ? 0.13 : -0.13) * this.turn;
    });
  }
}
