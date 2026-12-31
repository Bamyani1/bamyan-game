import * as THREE from 'three';

/** Springs of one body: chest pitch, chest roll, chest turn, head pitch, head roll, head turn. */
const W = [11, 11, 12, 15, 15, 16],
  Z = [0.5, 0.5, 0.55, 0.42, 0.42, 0.5],
  MOST = [0.62, 0.5, 0.7, 0.7, 0.55, 0.8];
const q = new THREE.Quaternion(),
  p = new THREE.Quaternion(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Zs = new THREE.Vector3(0, 0, 1);
type Bend = (bone: 'Spine1' | 'Spine2' | 'Neck' | 'Head', q: THREE.Quaternion) => void;

/** How a body gives way to a blow, on top of whatever clip plays: at once, in the direction of the blow, and swinging back like something heavy. Also the turn of the shoulders before and in a blow of one's own. */
export class Jolt {
  private a = new Float32Array(6);
  private v = new Float32Array(6);
  private live = false;
  private turn = 0;
  /** where the shoulders turn to, radians, and how fast they follow */ coil = 0;
  quick = 10;
  /** A push along (x, z) in the space of the body, 1 = a good punch. `head`: it lands on the head; `body`: in the belly, he folds over it; `lean`: his own movement, the chest goes first. */
  hit(x: number, z: number, power: number, kind: 'head' | 'body' | 'lean', turn = 0) {
    const f = kind === 'body' ? -1 : 1,
      c = kind === 'head' ? 0.17 : kind === 'body' ? 0.34 : 0.2,
      h = kind === 'head' ? 0.4 : kind === 'body' ? 0.16 : -0.08,
      to = [z * c * f, -x * c, turn * 0.55, z * h * f, -x * h, turn];
    for (let i = 0; i < 6; i++) {
      const t = to[i] * power;
      /* a head flies at once, a chest is heavy */ const now = kind === 'lean' ? 0.1 : i < 3 ? 0.16 : 0.36;
      this.a[i] += t * now;
      this.v[i] += t * W[i] * (kind === 'lean' ? 0.95 : 1.2 - 0.6 * now);
    }
    this.live = true;
  }
  still() {
    this.a.fill(0);
    this.v.fill(0);
    this.live = false;
    this.coil = this.turn = 0;
  }
  step(dt: number) {
    this.turn += (this.coil - this.turn) * (1 - Math.exp(-this.quick * dt));
    if (!this.live) return;
    let most = 0;
    const n = Math.max(1, Math.ceil(dt / 0.012)),
      h = dt / n;
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < n; k++) {
        this.v[i] += (-W[i] * W[i] * this.a[i] - 2 * Z[i] * W[i] * this.v[i]) * h;
        this.a[i] += this.v[i] * h;
      }
      if (Math.abs(this.a[i]) > MOST[i]) {
        this.a[i] = Math.sign(this.a[i]) * MOST[i];
        this.v[i] *= 0.5;
      }
      most = Math.max(most, Math.abs(this.a[i]) + Math.abs(this.v[i]) * 0.05);
    }
    if (most < 0.002) {
      this.a.fill(0);
      this.v.fill(0);
      this.live = false;
    }
  }
  bend(put: Bend) {
    const a = this.a,
      t = this.turn;
    if (!this.live && Math.abs(t) < 0.002) return;
    const rot = (k: number, x: number, z: number, y: number) =>
      q
        .setFromAxisAngle(X, x * k)
        .multiply(p.setFromAxisAngle(Zs, z * k))
        .multiply(p.setFromAxisAngle(Y, y));
    put('Spine1', rot(0.5, a[0], a[1], a[2] * 0.4 + t * 0.45));
    put('Spine2', rot(0.5, a[0], a[1], a[2] * 0.6 + t * 0.55));
    put('Neck', rot(0.4, a[3], a[4], a[5] * 0.4 - t * 0.35));
    put('Head', rot(0.6, a[3], a[4], a[5] * 0.6 - t * 0.5));
  }
}
