import * as THREE from 'three';
/** Name, parent, head and tail in the animal's own space (y up, nose towards +z). */
export type BoneDef = [string, number, [number, number, number], [number, number, number]];
export type Clip = 'idle' | 'walk' | 'trot' | 'run' | 'graze' | 'drink' | 'chew' | 'alert' | 'lie' | 'sleep' | 'sit' | 'scratch' | 'shake' | 'roll' | 'kick';
export const FPS = 30;
type Foot = { z: number; y: number; hoof: number; up: number };
export interface Pose {
  y: number;
  z: number;
  pitch: number;
  chest: number;
  roll: number;
  yaw: number;
  neck: [number, number, number];
  look: number;
  tilt: number;
  tail: [number, number];
  ears: [number, number];
  feet: Foot[];
}
const S = (p: number) => Math.sin(p * 6.28318),
  C = (p: number) => Math.cos(p * 6.28318),
  sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  bump = (a: number, b: number, w: number, x: number) => sm(a, a + w, x) * (1 - sm(b - w, b, x));
/** How a kind carries itself. graze: turns of neck1, neck2, head that bring the mouth to the ground. */
export interface Build {
  graze: [number, number, number];
  tailUp?: number;
  paw?: boolean;
  quick?: number;
}
export class Skel {
  leg: { j: THREE.Vector3[]; i: number; fore: boolean }[] = [];
  legLen: number;
  belly: number;
  idx = new Map<string, number>();
  constructor(
    public bones: BoneDef[],
    public build: Build,
  ) {
    bones.forEach((b, i) => this.idx.set(b[0], i));
    for (const n of ['FL', 'FR', 'HL', 'HR']) {
      const i = this.idx.get(n + '_upper')!;
      this.leg.push({ i, fore: n[0] === 'F', j: [0, 1, 2, 3].map((k) => new THREE.Vector3(...bones[i + k][2])).concat(new THREE.Vector3(...bones[i + 3][3])) });
    }
    this.legLen = this.leg[0].j[0].y;
    this.belly = this.leg[0].j[1].y;
    this.graze = this.reach(this.legLen * 0.05);
  }
  /** Turns of chest, neck1, neck2 and head that bring the mouth to the ground, found for this body: long necks bend little, short ones much. */
  graze: [number, number, number, number];
  private reach(y: number): [number, number, number, number] {
    const B = (n: string) => this.bones[this.idx.get(n)!],
      C = B('chest')[2],
      a = B('neck1')[2],
      b = B('neck2')[2],
      h = B('head')[2],
      m = B('head')[3],
      seg = (p: number[], q: number[]) => [q[2] - p[2], q[1] - p[1]],
      S = [seg(C, a), seg(a, b), seg(b, h), seg(h, m)],
      jaw = 0.13 * Math.hypot(...S[3]);
    let best: [number, number, number, number] = [0.05, ...this.build.graze],
      low = 1e9;
    const nose = Math.atan2(-S[3][1], S[3][0]);
    for (let c = 0.04; c <= 0.2; c += 0.02)
      for (let n = 0.3; n < 1.5; n += 0.04)
        for (let k = 0.1; k < 1.2; k += 0.05)
          for (let e = -0.9; e < 0.5; e += 0.06) {
            let q = 0,
              Y = C[1] - this.sink;
            [c, n, k, e].forEach((t, i) => {
              q += t;
              Y += S[i][1] * Math.cos(q) - S[i][0] * Math.sin(q);
            });
            const tip = nose + q,
              err =
                Math.abs(Y - jaw - y) * 60 + Math.abs(tip - 1.0) * 1.2 + c * 7 + Math.max(0, c + n + k - 1.45) * 4 + Math.abs(n - k) * 0.5 + Math.abs(e) * 0.2;
            if (err < low) {
              low = err;
              best = [c, n, k, e];
            }
          }
    return best;
  }
  private get sink() {
    return this.build.paw ? 0 : 0.02 * this.legLen;
  }
  dur(c: Clip) {
    const q = Math.sqrt(this.legLen / 0.52);
    return {
      idle: 9,
      walk: 1.02 * q,
      trot: 0.62 * q,
      run: 0.5 * q,
      graze: 10,
      drink: 6,
      chew: 8,
      alert: 6,
      lie: 9,
      sleep: 8,
      sit: 6,
      scratch: 3,
      shake: 1.2,
      roll: 5,
      kick: 1.4,
    }[c];
  }
  private gait(c: 'walk' | 'trot' | 'run') {
    return c === 'walk'
      ? { ph: [0.27, 0.77, 0, 0.5], st: 0.63, a: 0.34, lift: 0.13 }
      : c === 'trot'
        ? { ph: [0, 0.5, 0.5, 0], st: 0.42, a: 0.36, lift: 0.19 }
        : { ph: [0.42, 0.54, 0, 0.1], st: 0.3, a: 0.5, lift: 0.26 };
  }
  /** Ground speed at which the feet do not slide, metres a second. */
  speed(c: Clip) {
    if (c !== 'walk' && c !== 'trot' && c !== 'run') return 0;
    const g = this.gait(c);
    return (2 * g.a * this.legLen) / (g.st * this.dur(c));
  }
  pose(c: Clip, p: number): Pose {
    const L = this.legLen,
      [Gc, ...G] = this.graze,
      f = (z = 0, y = 0, hoof = 0, up = 0): Foot => ({ z, y, hoof, up }),
      r: Pose = { y: 0, z: 0, pitch: 0, chest: 0, roll: 0, yaw: 0, neck: [0, 0, 0], look: 0, tilt: 0, tail: [0, 0], ears: [0, 0], feet: [f(), f(), f(), f()] };
    const flick = (t: number) => bump(t, t + 0.05, 0.02, p) * 0.7,
      swish = (a: number, b: number, n: number) => bump(a, b, 0.04, p) * S(p * n);
    if (c === 'walk' || c === 'trot' || c === 'run') {
      const g = this.gait(c),
        A = g.a * L;
      g.ph.forEach((h, i) => {
        const q = (p + h) % 1,
          F = r.feet[i];
        if (q < g.st) {
          F.z = A * (1 - (2 * q) / g.st);
          F.hoof = q > g.st * 0.86 ? (q - g.st * 0.86) * 3.2 : 0;
          F.y = F.hoof * 0.02;
        } else {
          const u = (q - g.st) / (1 - g.st),
            e = u * u * (3 - 2 * u);
          F.z = -A + 2 * A * e;
          F.y = Math.sin(Math.PI * Math.pow(u, 0.8)) * g.lift * L;
          F.hoof = Math.sin(Math.PI * u) * 0.9 * (1 - u) + 0.1;
          F.up = Math.sin(Math.PI * u) * (i < 2 ? 0.16 : 0.12);
        }
      });
      const b = S(2 * p + 0.1);
      if (c === 'walk') {
        r.y = 0.01 * L * b - 0.012 * L;
        r.roll = 0.025 * S(p);
        r.yaw = 0.02 * S(p + 0.2);
        r.neck = [0.05 * b, -0.01 * b, -0.02 * b];
        r.tail = [0.05 * b, 0.13 * S(p)];
        r.ears = [0.08 * b, 0.08 * b];
      } else if (c === 'trot') {
        r.y = 0.035 * L * S(2 * p + 0.35) - 0.02 * L;
        r.neck = [-0.08, -0.04, 0.05 + 0.03 * b];
        r.tail = [0.2, 0.08 * S(p)];
        r.ears = [0.1 * b, 0.1 * b];
      } else {
        r.y = 0.06 * L * S(p + 0.6) - 0.03 * L;
        r.pitch = 0.09 * S(p + 0.15);
        r.chest = -0.05 * S(p + 0.15);
        r.neck = [0.12 + 0.12 * S(p + 0.5), 0.04, -0.1];
        r.tail = [0.35, 0.05];
        r.ears = [-0.25, -0.25];
        if (this.build.paw) {
          /* a dog runs with its head low and forward */ r.neck = [0.5 + 0.12 * S(p + 0.5), 0.15, -0.5];
        }
      }
      r.tail[0] += this.build.tailUp ?? 0;
      return r;
    }
    const breathe = 0.004 * L * S(p * 3);
    r.y = breathe;
    r.tail[0] = this.build.tailUp ?? 0;
    switch (c) {
      case 'idle': {
        const w = 0.5 - 0.5 * C(p);
        r.roll = 0.018 * S(p);
        r.y -= 0.01 * L * w;
        r.feet[3].hoof = 0.35 * w;
        r.feet[3].y = 0.012 * L * w;
        r.feet[3].z = -0.02 * L * w;
        r.neck = [0.1 + 0.04 * S(p), 0.03 * S(2 * p), 0.05 * S(p + 0.3)];
        r.look = 0.22 * bump(0.3, 0.62, 0.08, p) - 0.16 * bump(0.72, 0.95, 0.08, p);
        r.tail[1] = 0.55 * swish(0.1, 0.3, 14) + 0.5 * swish(0.62, 0.8, 14);
        r.ears = [flick(0.2) + flick(0.27) + 0.3 * flick(0.7), flick(0.23) + flick(0.74)];
        break;
      }
      case 'graze': {
        const m = S(16 * p),
          step = bump(0.42, 0.62, 0.1, p);
        r.neck = [G[0] + 0.02 * S(p), G[1] + 0.03 * S(2 * p), G[2] + 0.05 * m];
        r.chest = Gc;
        r.y -= this.sink;
        r.look = 0.16 * S(p);
        r.feet[0].z = 0.13 * L;
        r.feet[1].z = -0.12 * L;
        r.feet[2].z = -0.05 * L + 0.05 * L * step;
        r.tail[1] = 0.5 * swish(0.15, 0.35, 12) + 0.5 * swish(0.6, 0.85, 12);
        r.ears = [flick(0.12) + flick(0.5), flick(0.33) + flick(0.8)];
        break;
      }
      case 'drink': {
        const m = S(9 * p);
        r.neck = [G[0], G[1], G[2] + 0.02 * m];
        r.chest = Gc;
        r.y -= this.sink;
        r.feet[0].z = 0.12 * L;
        r.feet[1].z = 0.05 * L;
        r.ears = [0.1 * m, 0.1 * m];
        r.tail[1] = 0.3 * swish(0.3, 0.6, 9);
        break;
      }
      case 'chew': {
        const m = S(13 * p);
        r.neck = [-0.02, 0.02, 0.06 + 0.018 * m];
        r.tilt = 0.025 * C(13 * p);
        r.ears = [flick(0.3) + 0.03 * m, flick(0.6) + 0.03 * m];
        r.tail[1] = 0.45 * swish(0.4, 0.7, 11);
        break;
      }
      case 'alert':
        r.neck = [-0.22, -0.1, 0.22];
        r.tail[0] += 0.15;
        r.ears = [-0.12, -0.12];
        r.look = 0.05 * S(p);
        break;
      case 'lie':
      case 'sleep': {
        const d = this.belly * 0.86,
          m = c === 'lie' && !this.build.paw ? S(13 * p) : 0;
        r.y = -d + breathe;
        r.roll = 0.1;
        r.pitch = 0.02;
        for (let i = 0; i < 4; i++) {
          const J = this.leg[i].j,
            y0 = J[1].y - d;
          if (i < 2)
            r.feet[i] = this.build.paw
              ? f(J[1].z + (J[1].distanceTo(J[2]) + J[2].distanceTo(J[3])) * 0.93 - J[3].z, 0.03 - J[3].y, -0.55, 0)
              : f(J[1].z + 0.07 * L - J[3].z, Math.max(0.035, y0 * 0.4) - J[3].y, 2.5, 0.2);
          else r.feet[i] = f(J[1].z + 0.16 * L - J[3].z, 0.03 - J[3].y, this.build.paw ? -1.3 : -1.2, -0.45);
        }
        if (c === 'lie') {
          r.neck = [0.05, 0.02 + 0.03 * S(p), 0.05 + 0.02 * m];
          r.look = 0.3 * bump(0.25, 0.6, 0.1, p);
        } else {
          const [a, b, h] = G;
          if (this.build.paw) {
            r.neck = [a * 0.75, b * 0.5, -0.45];
            r.look = 0.25;
          } else {
            r.neck = [Math.min(0.55, a * 0.55), 0.25, -0.1];
            r.look = 0.85;
            r.tilt = 0.12;
          }
          void h;
        }
        r.tail = [-0.35, 0.3];
        r.ears = [flick(0.4), flick(0.45) + flick(0.8)];
        break;
      }
      case 'sit': {
        const H = this.leg[2].j,
          d = H[0].y * 0.6,
          U = this.leg[0].j[0],
          hz = this.bones[this.idx.get('hips')!][2];
        r.pitch = -Math.asin(Math.min(0.75, (d * 1.02) / (U.z - hz[2])));
        r.y = -d;
        r.chest = 0.05;
        const under = (U.z - hz[2]) * (Math.cos(r.pitch) - 1) + (U.y - hz[1]) * Math.sin(r.pitch);
        for (const i of [2, 3]) r.feet[i] = f(0.3 * L, 0.02 - H[3].y + 0.02, -0.7, -0.75);
        for (const i of [0, 1]) r.feet[i] = f(under + 0.02 * L, 0, 0, 0);
        r.neck = [0.22, 0.12, 0.26];
        r.look = 0.4 * bump(0.2, 0.6, 0.08, p);
        r.tail = [-0.5, 0.25 * S(6 * p)];
        break;
      }
      case 'scratch': {
        const k = S(12 * p),
          H = this.leg[2].j;
        r.pitch = -0.5;
        r.y = -H[0].y * 0.5;
        r.roll = 0.22;
        r.feet[3] = f(0.28 * L, 0.02 - H[3].y, -0.7, -0.7);
        r.feet[2] = f(0.62 * L, 0.42 * L + 0.05 * L * k, -0.4, -0.7);
        r.feet[0].z = r.feet[1].z = -0.12 * L;
        r.neck = [0.3, 0.2, 0.2];
        r.tilt = 0.5;
        r.look = 0.3;
        break;
      }
      case 'shake': {
        const e = bump(0.05, 0.95, 0.2, p),
          k = S(9 * p) * e;
        r.roll = 0.09 * k;
        r.tilt = 0.32 * S(9 * p + 0.2) * e;
        r.neck = [0.15 * e, 0.05 * e, 0.1 * e];
        r.ears = [0.8 * k, -0.8 * k];
        r.tail[1] = 0.5 * k;
        break;
      }
      case 'roll': {
        const e = S(1.5 * p),
          a = 2.3 + 0.75 * S(2 * p);
        r.roll = a;
        r.y = -this.leg[0].j[0].y * 1.02 + 0.06 * L;
        r.neck = [0.25, 0.1, -0.1 + 0.2 * e];
        for (let i = 0; i < 4; i++) {
          const J = this.leg[i].j;
          r.feet[i] = f((i < 2 ? -0.05 : 0.15) * L + 0.12 * L * S(3 * p + i * 0.3), J[0].y * 0.45 - J[3].y + 0.1 * L * S(2 * p + i * 0.21), 0.8, 0);
        }
        r.tail = [0, 0.4 * S(4 * p)];
        break;
      }
      case 'kick': {
        const k = bump(0.1, 0.9, 0.3, p) * (0.5 + 0.5 * S(4 * p));
        r.feet[0] = f(0.05 * L, 0.1 * L * k, 0.6 * k, 0.12 * k);
        r.neck = [0.12, 0.05, 0.15];
        r.tail[1] = 0.6 * S(5 * p);
        r.ears = [0.3 * S(4 * p), -0.3 * S(3 * p)];
        break;
      }
    }
    return r;
  }
  private e = new THREE.Euler();
  /** Turns the joints (their rest turn is zero) into a pose. The feet go where the pose wants them; knees and hocks follow. */
  apply(q: Pose, set: (i: number, rot: THREE.Quaternion, move: THREE.Vector3 | null) => void) {
    const Q = new THREE.Quaternion(),
      E = (x: number, y: number, z: number) => Q.setFromEuler(this.e.set(x, y, z)),
      I = (n: string) => this.idx.get(n)!,
      B = this.bones;
    const hip = B[I('hips')][2],
      ch = B[I('chest')][2];
    set(I('hips'), E(q.pitch, q.yaw, q.roll), new THREE.Vector3(0, q.y, q.z));
    set(I('chest'), E(q.chest, -q.yaw * 1.5, -q.roll * 0.25), null);
    set(I('neck1'), E(q.neck[0], q.look * 0.45, 0), null);
    set(I('neck2'), E(q.neck[1], q.look * 0.45, 0), null);
    set(I('head'), E(q.neck[2], q.look * 0.35, q.tilt), null);
    set(I('tail'), E(-q.tail[0], 0, q.tail[1]), null);
    set(I('tail2'), E(-q.tail[0] * 0.3, 0, q.tail[1] * 0.9), null);
    set(I('ear_L'), E(-q.ears[0] * 0.5, q.ears[0] * 0.5, -q.ears[0]), null);
    set(I('ear_R'), E(-q.ears[1] * 0.5, -q.ears[1] * 0.5, q.ears[1]), null);
    const rot = (z: number, y: number, oz: number, oy: number, a: number): [number, number] => {
        const c = Math.cos(a),
          s = Math.sin(a),
          dz = z - oz,
          dy = y - oy;
        return [oz + dy * s + dz * c, oy + dy * c - dz * s];
      },
      ang = (z: number, y: number) => Math.atan2(z, y);
    this.leg.forEach((l, n) => {
      const J = l.j,
        F = q.feet[n],
        bp = q.pitch + (l.fore ? q.chest : 0);
      let P: [number, number] = [J[0].z, J[0].y];
      if (l.fore) P = rot(P[0], P[1], ch[2], ch[1], q.chest);
      P = rot(P[0], P[1], hip[2], hip[1], q.pitch);
      P[0] += q.z;
      P[1] += q.y;
      const T: [number, number] = [J[3].z + F.z, J[3].y + F.y],
        len = (a: number, b: number) => Math.hypot(J[a].z - J[b].z, J[a].y - J[b].y),
        rest = (a: number, b: number) => ang(J[b].z - J[a].z, J[b].y - J[a].y);
      const L0 = len(0, 1),
        L1 = len(1, 2),
        L2 = len(2, 3),
        nrm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
      // The shoulder or thigh takes part of the swing, the two bones below reach for the foot.
      const sw = nrm(ang(T[0] - P[0], T[1] - P[1]) - rest(0, 3));
      let a0 = rest(0, 1) + sw * (l.fore ? 0.55 : 0.6) - F.up;
      for (let it = 0; it < 6; it++) {
        const kz = P[0] + Math.sin(a0) * L0,
          ky = P[1] + Math.cos(a0) * L0,
          D = Math.hypot(T[0] - kz, T[1] - ky);
        if (D <= (L1 + L2) * 0.997) break;
        const dir = nrm(ang(T[0] - P[0], T[1] - P[1]) - a0);
        a0 += dir * 0.3;
      }
      const kz = P[0] + Math.sin(a0) * L0,
        ky = P[1] + Math.cos(a0) * L0,
        D = Math.min((L1 + L2) * 0.999, Math.max(Math.abs(L1 - L2) * 1.02 + 1e-4, Math.hypot(T[0] - kz, T[1] - ky))),
        base = ang(T[0] - kz, T[1] - ky);
      const c = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))));
      // Fore knees bend forward, hocks bend back.
      const a1 = base + (l.fore ? -1 : 1) * c,
        hz = kz + Math.sin(a1) * L1,
        hy = ky + Math.cos(a1) * L1,
        a2 = ang(T[0] - hz, T[1] - hy),
        a3 = rest(3, 4) + F.hoof;
      const w = [bp, bp + nrm(a0 - rest(0, 1) - bp), 0, 0, 0];
      w[2] = a1 - rest(1, 2);
      w[3] = a2 - rest(2, 3);
      w[4] = a3 - rest(3, 4);
      for (let k = 0; k < 4; k++) set(l.i + k, E(nrm(w[k + 1] - w[k]), 0, 0), null);
    });
  }
}
