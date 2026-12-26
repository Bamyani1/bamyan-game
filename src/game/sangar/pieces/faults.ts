import type { Collider } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { RAPIER } from '../../../core/physics';
import type { Truck } from '../../chapter2/brakes';
import type { Line } from '../../chapter2/line';
import type { Run } from '../../run';
/** Trucks with one planned fault. Where a truck will stop is worked out before it starts, so that a map can show it; the wheels only play the last metres. */
export type Fault = 'hose' | 'drum' | 'water';
export const FAULTS: Fault[] = ['drum', 'water', 'hose'];
/** Room between two trucks that stand one behind the other. */
export const GAP = 15;
/** How many metres down the road each truck stops, the front one first. `at`: where each fault ends on a free road. Nobody can pass on this street: who stands blocks all behind him. A truck without a fault does not stop: Infinity. */
export function stops(f: readonly (Fault | null)[], at: Record<Fault, number>) {
  let most = Infinity;
  return f.map((k) => {
    const s = Math.min(k ? at[k] : Infinity, most);
    most = s - GAP;
    return s;
  });
}
/** How many metres before its end the fault begins to show. */
const FROM: Record<Fault, number> = { hose: 230, drum: 150, water: 125 };
const LONG = 90,
  _v = new THREE.Vector3();
/** Closed off for bullets and eyes: a standing truck is cover. */
export function park(m: Run, v: Truck) {
  const g = m.g,
    p = v.position;
  v.setAi(null);
  (v as unknown as { setKin(on: boolean): void }).setKin(true);
  /* a body on rails takes away the steps of whoever touches it, even those along its side: he stuck to the truck until he walked back */ v.body.setBodyType(
    RAPIER.RigidBodyType.Fixed,
    true,
  );
  const a: Collider = g.physics.staticBox(p.x, p.y + 1.75, p.z, 1.12, 1.3, 3.45, v.yaw);
  let on = true;
  const off = () => {
    if (!on) return;
    on = false;
    g.physics.world.removeCollider(a, false);
  };
  m.after(off);
  return off;
}
export class Faulty {
  stood = false;
  /** the fault has begun */ begun = false;
  onBegin: () => void = () => {};
  onStand: () => void = () => {};
  private t = 0;
  private still = 0;
  private puffT = 0;
  private beat = 0;
  private cough = 0;
  private ai: { mode: 'path'; points: [number, number][]; speed: number };
  private s: number;
  private done = false;
  constructor(
    private m: Run,
    public v: Truck,
    private line: Line,
    public fault: Fault,
    from: number,
    /** metres down the road */ public end: number,
    private pace = 9,
  ) {
    this.s = from;
    const pts: [number, number][] = [];
    for (let s = from; s < end - 3; s += 6) {
      const a = line.at(s);
      pts.push([a.x, a.z]);
    }
    const e = line.at(end);
    pts.push([e.x, e.z]);
    this.ai = { mode: 'path', points: pts, speed: pace };
    v.setAi(this.ai);
    m.each((dt) => this.tick(dt), true);
  }
  /** metres still to go */ get left() {
    return Math.max(0, this.end - this.s);
  }
  private at(x: number, y: number, z: number) {
    return this.v.root.localToWorld(_v.set(x, y, z));
  }
  private puff(k: string, x: number, y: number, z: number, size: number, a: number, up = 0.6) {
    const v = this.v,
      p = this.at(x, y, z),
      V = v.speed * 0.3;
    v.x.fx.puff(k, p.x, p.y, p.z, v.fwd.x * V + (Math.random() - 0.5), up, v.fwd.z * V + (Math.random() - 0.5), size, a);
  }
  private tick(dt: number) {
    if (!dt || this.v.dead) return;
    const v = this.v,
      g = this.m.g,
      p = v.position;
    if (this.done) {
      this.after(dt);
      return;
    }
    this.t += dt;
    const V = Math.abs(v.speed);
    this.s = this.line.near(p.x, p.z, this.s, 40, 10).s;
    const d = this.left;
    if (!this.begun && d < FROM[this.fault]) {
      this.begun = true;
      if (this.fault === 'hose') {
        g.audio.play('string_snap', { pos: p, vol: 0.9, rate: 0.6 });
        g.audio.play('steam', { pos: p, vol: 0.8 });
      }
      this.onBegin();
    }
    if (this.begun) this.play(dt, d, V);
    this.still = V < 0.35 && this.t > 3 ? this.still + dt : 0;
    if (d < 2.6 && V < 0.5) return this.stand();
    /* a wall or a dog must not change the plan */ if (this.still > 9 || this.t > LONG) {
      const e = this.line.at(this.end);
      v.place(e.x, e.z, e.yaw);
      this.stand();
    }
  }
  private play(dt: number, d: number, V: number) {
    const f = this.fault,
      g = this.m.g,
      pos = this.v.position;
    this.puffT -= dt;
    this.beat -= dt;
    if (f === 'hose') {
      this.ai.speed = 12.5;
      if (this.puffT <= 0) {
        this.puffT = 0.14;
        this.puff(d < 32 ? 'dust' : 'smoke', (Math.random() - 0.5) * 2, 0.4, d < 32 ? 2.6 : -2.4, d < 32 ? 1.1 : 0.5, d < 32 ? 1 : 0.5);
      }
      if (this.beat <= 0) {
        this.beat = 2.6;
        g.audio.play('horn_truck', { pos });
      }
    }
    if (f === 'drum') {
      this.ai.speed = Math.max(3.6, 8 - (1 - Math.min(1, d / FROM.drum)) * 5);
      if (this.puffT <= 0) {
        this.puffT = 0.1;
        this.puff('smoke', (Math.random() < 0.5 ? -1 : 1) * 1.15, 0.5, Math.random() < 0.6 ? -2.3 : 2.2, 0.55, 0.9);
      }
      if (this.beat <= 0) {
        this.beat = 2.2;
        g.audio.play(d < 18 ? 'skid_dirt' : 'sizzle', { pos, vol: 0.8 });
      }
    }
    if (f === 'water') {
      /* he stutters: a push, then nothing */ if (this.beat <= 0) {
        this.beat = 0.7 + Math.random() * 0.9;
        this.cough = this.cough ? 0 : 1;
        if (this.cough) {
          g.audio.play('starter', { pos, vol: 0.8, rate: 0.7 });
          for (let i = 0; i < 7; i++) this.puff('exhaust', -1.2, 0.7, -2.6, 0.8, 1, 0.9);
        }
      }
      this.ai.speed = this.cough ? 7 : 3.4;
    }
    if (V < 1 && d > 6) this.ai.speed = Math.max(this.ai.speed, 5);
  }
  private stand() {
    this.done = this.stood = true;
    const g = this.m.g,
      pos = this.v.position;
    g.audio.play(this.fault === 'water' ? 'engine_off' : 'steam', { pos });
    this.puffT = 0;
    this.t = 0;
    park(this.m, this.v);
    this.onStand();
  }
  /** It still smokes a while. */
  private after(dt: number) {
    if ((this.t += dt) > 45 || (this.puffT -= dt) > 0) return;
    this.puffT = 0.3 + this.t * 0.02;
    if (this.fault === 'drum') this.puff('smoke', (Math.random() < 0.5 ? -1 : 1) * 1.15, 0.6, -2.3, 0.6, 0.6);
    else this.puff(this.fault === 'water' ? 'exhaust' : 'smoke', 0, 1.5, 3.2, 0.7, 0.55);
  }
}
