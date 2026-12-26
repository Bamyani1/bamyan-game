import * as THREE from 'three';
import type { Palm, Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { gunModel } from '../../../../combat/models';
import { clamp, ease } from '../../../life/hands';
import { canvasTex, mesh, once, std } from '../../../life/things';
import { V } from '../../noise';
/** Kaka stands and takes his father's rifle from under his coat, folds the cloth off it and holds it out. */
/** an old shawl, dark, with two pale stripes along each edge */ const rag = once(() =>
  std(0xffffff, 1, {
    side: THREE.DoubleSide,
    map: canvasTex(128, 256, (x) => {
      x.fillStyle = '#37393d';
      x.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 256; i += 2) {
        x.fillStyle = i % 4 ? 'rgba(255,245,225,0.05)' : 'rgba(0,0,0,0.12)';
        x.fillRect(0, i, 128, 1);
      }
      x.fillStyle = '#9c8b6c';
      for (const [at, w] of [
        [8, 5],
        [18, 2],
      ])
        for (const q of [at, 128 - at - w]) x.fillRect(q, 0, w, 256);
      for (const q of [10, 20, 234, 244]) x.fillRect(0, q, 128, 3);
    }),
  }),
);
const NU = 12,
  NV = 16,
  p0 = V(0, 0, 0),
  p1 = V(0, 0, 0),
  p2 = V(0, 0, 0),
  dir = V(0, 0, 0),
  flat = V(0, 0, 0),
  side = V(0, 0, 0),
  up = V(0, 0, 0),
  Y = V(0, 1, 0),
  M4 = new THREE.Matrix4(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion();
/** The cloth round the rifle: wound about it, open over his hands, on the ground. All in the space of his body. */
class Cloth {
  o: THREE.Mesh;
  private g = new THREE.PlaneGeometry(1, 1, NU, NV);
  constructor() {
    this.o = mesh(this.g, rag());
    this.o.frustumCulled = false;
  }
  /** `open` 0..1 from the muzzle to the butt, `fall` 0..1 from his hands to the ground. */
  shape(gun: THREE.Object3D, open: number, fall: number) {
    const p = this.g.attributes.position;
    dir.set(0, 0, 1).applyQuaternion(gun.quaternion);
    flat.set(-dir.z, 0, dir.x).normalize();
    for (let j = 0, n = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++, n++) {
        const u = (i / NU) * 2 - 1,
          v = j / NV,
          z = -0.42 + v * 1.3,
          /* the butt hangs lower than the barrel */ thick = 1 - clamp((z + 0.35) / 0.5),
          mid = 0.05 - 0.11 * thick,
          half = 0.064 + 0.044 * thick,
          fold = Math.sin(v * 23 + u * 5) * 0.5 + Math.sin(v * 9 - u * 11) * 0.5,
          a = u * Math.PI * 1.12,
          tight = 1 + 0.1 * fold;
        p0.set(Math.sin(a) * 0.042 * tight, mid - Math.cos(a) * half * tight, z)
          .applyQuaternion(gun.quaternion)
          .add(gun.position);
        const s = Math.abs(u) * 0.3,
          out = Math.min(s, 0.08) + fold * 0.012,
          k = ease(open * 1.7 - (1 - v) * 0.7);
        p1.set(0, mid - half, z)
          .applyQuaternion(gun.quaternion)
          .add(gun.position)
          .addScaledVector(flat, Math.sign(u) * out);
        p1.y -= Math.max(0, s - 0.08) + 0.02 * Math.abs(fold);
        p0.lerp(p1, k);
        /* dropped, not spread out */ p1.set(
          -0.14 + (v - 0.5) * 0.55 + u * 0.09 + Math.sin(v * 15 + u * 2) * 0.035,
          0.014 + 0.085 * (1 - 0.7 * u * u) * (0.5 + 0.5 * Math.sin(v * 21 + u * 4)) * (1 - 0.6 * Math.abs(v * 2 - 1)) + 0.012 * Math.abs(fold),
          0.42 + u * 0.15 + Math.sin(v * 11) * 0.05,
        );
        p0.lerp(p1, ease(fall * 1.5 - Math.abs(u) * 0.3 - v * 0.2));
        p.setXYZ(n, p0.x, p0.y, p0.z);
      }
    p.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}
/** The rifle lies this way: `d` along the barrel, `at` the point of it that his right hand holds, `HELD` metres before the grip. */
const HELD = 0.42;
function lay(o: THREE.Object3D, at: THREE.Vector3, q: THREE.Quaternion) {
  o.quaternion.copy(q);
  o.position.copy(at).addScaledVector(dir.set(0, 0, 1).applyQuaternion(q), -HELD);
}
const turn = (x: number, y: number, z: number, out: THREE.Quaternion) => {
  dir.set(x, y, z).normalize();
  side.crossVectors(Y, dir).normalize();
  up.crossVectors(dir, side);
  return out.setFromRotationMatrix(M4.makeBasis(side, up, dir));
};
/** Upright behind his right side, the muzzle down, and level before his belt. */
const COAT = turn(-0.06, -0.98, -0.12, new THREE.Quaternion()),
  BELT = turn(-0.99, 0.05, 0.1, new THREE.Quaternion());
const under = (q: Palm, p: THREE.Vector3, w: number, x: number) => {
  q.p.copy(p);
  q.f.set(x * 0.25, 0.1, 1).normalize();
  q.n.set(0, 1, 0);
  q.dir = 1;
  q.grip = 0.62;
  q.w = w;
};
/** Seconds after he stands: his hand is at it, it is out, the cloth is open. */ const REACH = 0.5,
  OUT = 1.5,
  OPEN = 2.9;
export class Bundle {
  gun: THREE.Object3D | null = null;
  /** he holds it out */ offers = false;
  readonly cloth = new Cloth();
  private rifle: THREE.Object3D | null = null;
  private gone = 0;
  constructor(
    private m: Run,
    private body: () => THREE.Object3D,
  ) {
    void gunModel(m.g, 'enfield').then((q) => {
      m.g.engine.adopt(q.o);
      this.rifle = q.o;
    });
    m.after(() => this.cloth.o.removeFromParent());
  }
  give() {
    const o = this.gun;
    this.gun = null;
    return o;
  }
  /** Seconds since Jan took it. */ get empty() {
    return this.gone;
  }
  letGo(r: Rig, dt: number) {
    const [L, R] = r.palms;
    this.gone += dt;
    /* he holds on until Jan has it, his hands stay open a moment, then sink */ R.w = L.w = clamp(1.6 - this.gone);
    R.grip = L.grip = 0.62 - 0.5 * ease((this.gone - 0.28) / 0.25);
    r.bend *= Math.exp(-2 * dt);
  }
  /** `t`: seconds since he stands. */
  step(r: Rig, t: number) {
    if (!this.rifle) return;
    const o = this.rifle,
      [L, R] = r.palms;
    if (!this.gun) {
      this.gun = o;
      this.body().add(o, this.cloth.o);
      this.m.g.engine.adopt(this.cloth.o);
      this.m.g.audio.play('cloth_gun', { pos: this.body().position });
    }
    const out = ease((t - REACH) / (OUT - REACH)),
      open = clamp((t - OUT) / (OPEN - OUT)),
      fall = clamp((t - OPEN + 0.25) / 0.7),
      gives = ease((t - OPEN - 0.2) / 0.7);
    r.local('Spine2', p2);
    /* from behind his hip round to the front, then out to Jan */ p0.set(-0.25, p2.y - 0.36, -0.17);
    p1.set(-0.24, p2.y - 0.3, p2.z + 0.3);
    p0.lerp(p1, out);
    p0.x -= Math.sin(out * Math.PI) * 0.2;
    p1.set(-0.22, p2.y - 0.14, p2.z + 0.45);
    p0.lerp(p1, gives);
    qa.copy(COAT).slerp(qb.copy(BELT), out);
    lay(o, p0, qa);
    /* held out he has it by the middle: both ends are free for Jan's hands */ p0.addScaledVector(dir.set(0, 0, 1).applyQuaternion(qa), -0.13 * gives);
    p0.y -= 0.035 * out;
    under(R, p0, clamp(t / 0.4), -1);
    /* round the upright barrel the hand closes from the side */ R.n.set(-1 + out, out, 0.3 * (1 - out)).normalize();
    /* the left hand strokes the cloth back from the middle to the butt, then goes under it */ const strokes = ease(open * 1.15),
      z = 0.24 - 0.5 * strokes * (1 - gives) - 0.15 * gives,
      above = Math.sin(clamp(open * 1.1) * Math.PI);
    p1.set(0, -0.045 + 0.13 * above, z)
      .applyQuaternion(o.quaternion)
      .add(o.position);
    under(L, p1, ease((t - REACH - 0.35) / 0.5), 1);
    L.n.set(0, 1 - 1.9 * above, -0.25 * above).normalize();
    r.bend = 0.04 + 0.05 * gives;
    this.cloth.shape(o, open, fall);
    if (t > OPEN + 0.9) this.offers = true;
  }
}
