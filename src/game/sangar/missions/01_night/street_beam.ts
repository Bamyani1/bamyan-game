import * as THREE from 'three';
import type { Run } from '../../../run';
import { combat } from '../../../../combat';
import { MADE } from '../../../../combat/stuff';
import { canvasTex, mats, mesh, once, share, std } from '../../../life/things';
import { on } from './night';
import { KAKA_AT } from './place';
/** The roof beam that came down on Kaka: its burnt end on crates in the porch, its sound end on a lump of the wall at the side of the road, and he lies under it. */
export const LONG = 4.55,
  /** from its upper end to him */ BACK = 3.05,
  /** the upper end lies this high */ REST = 1.1,
  /** how steep it lies, and when Jan holds it */ LIES = -0.199,
  UP = -0.052,
  /** from its upper end to Jan's hands */ GRIP = LONG - 0.13,
  /** the line of the beam runs over the small of his back, this far ahead of his hips */ LINE = 0.09;
const HALF = 0.088,
  LUMP = 4.02;
const noise = (a: number) => {
    const x = Math.sin(a * 127.1) * 43758.5453;
    return x - Math.floor(x);
  },
  /** 0 sound wood, 1 coal, along the beam (0..1) and round it: the fire has eaten in at different depths */ coal = (u: number, v: number) => {
    const e = 0.34 + 0.07 * Math.sin(v * 12.6 + 1) + 0.05 * Math.sin(v * 37.7) + 0.03 * Math.sin(v * 88);
    return Math.max(0, Math.min(1, (e - u) / 0.16));
  };
const W = 1024,
  H = 128;
const pixels = (f: (u: number, v: number, x: number, y: number) => [number, number, number]) =>
  canvasTex(W, H, (c) => {
    const d = c.createImageData(W, H);
    for (let y = 0, k = 0; y < H; y++)
      for (let x = 0; x < W; x++, k += 4) {
        const [r, g, b] = f(x / W, y / H, x, y);
        d.data[k] = r;
        d.data[k + 1] = g;
        d.data[k + 2] = b;
        d.data[k + 3] = 255;
      }
    c.putImageData(d, 0, 0);
  });
/** cracks in the coal: squares with dark seams, as burnt wood breaks */
const seam = (x: number, y: number) => {
  const row = Math.floor(y / 11),
    at = (x + noise(row) * 40 + 3 * Math.sin(y * 0.6)) % 23;
  return Math.max(0, 1 - Math.min(at, 23 - at, (y % 11) * 1.3) / 2.2);
};
const skin = once(() =>
  std(0xffffff, 0.92, {
    map: pixels((u, v, x, y) => {
      const line = noise(y * 3.1) * 0.5 + noise(Math.floor(x / 90 + noise(y) * 9) * 17 + y) * 0.5,
        long = Math.sin(u * 40 + Math.sin(v * 25) * 2) * 0.05,
        split = Math.abs(v * 4 - Math.floor(v * 4) - 0.45 - 0.08 * Math.sin(u * 19)) < 0.035 && u < 0.94 ? 0.45 : 1,
        q = (0.62 + 0.38 * line + long) * split,
        k = coal(u, v),
        smoke = 1 - 0.5 * Math.max(0, Math.min(1, (0.75 - u) / 0.35)),
        b = 16 + 20 * line - 12 * seam(x, y),
        ash = noise(x * 7.7 + y * 131) > 0.93 ? 26 : 0;
      return [118, 84, 54].map((c, i) => c * q * smoke * (1 - k) + (b + ash - i) * k) as [number, number, number];
    }),
    emissive: 0xffffff,
    emissiveIntensity: 1.6,
    emissiveMap: pixels((u, v, x, y) => {
      const k = coal(u, v),
        hot = Math.max(0, Math.sin(u * 61 + v * 9) * Math.sin(u * 23 - v * 14) - 0.45) * seam(x, y) * (k > 0.4 ? 1 : 0);
      return [255 * hot, 70 * hot, 12 * hot];
    }),
  }),
);
/** Hewn with an axe, thinner and broken where it burnt. Origin at the upper end, along +x. */
function wood() {
  const N = 40,
    R = 16,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    for (let j = 0; j <= R; j++) {
      const v = j / R,
        a = v * Math.PI * 2 + Math.PI / 4,
        /* a square with worn corners */ s = 0.088 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.82,
        w = (j % R) + 1,
        eaten = 1 - 0.2 * coal(u, v) * (0.5 + 0.5 * Math.sin(u * 47 + w * 2.3)) - 0.75 * Math.max(0, (0.04 - u) / 0.04) ** 1.5,
        hewn = 1 + 0.03 * Math.sin(u * 31 + w * 1.7) + 0.02 * Math.sin(u * 83 + w * 4.1),
        r = s * eaten * hewn;
      p.push(u * LONG + (i ? 0 : 0.12 * noise(w * 3.3)), Math.sin(a) * r, Math.cos(a) * r);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j,
        b = a + R + 1;
      ix.push(a, a + 1, b, b, a + 1, b + 1);
    }
  for (const [i, u] of [
    [0, 0.02],
    [N, 0.99],
  ]) {
    const c = p.length / 3;
    p.push(i ? LONG : 0.09, 0, 0);
    uv.push(u, 0.5);
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j;
      ix.push(...(i ? [c, a, a + 1] : [c, a + 1, a]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** A place so far to Kaka's left (the road) and so far ahead of him. */
export const by = (l: number, f: number) => {
  const s = Math.sin(KAKA_AT.yaw),
    c = Math.cos(KAKA_AT.yaw);
  return { x: KAKA_AT.x + c * l + s * f, z: KAKA_AT.z - s * l + c * f };
};
/** The other way round: how far to his left and ahead of him a place is. */
export const lf = (p: { x: number; z: number }) => {
  const s = Math.sin(KAKA_AT.yaw),
    c = Math.cos(KAKA_AT.yaw),
    x = p.x - KAKA_AT.x,
    z = p.z - KAKA_AT.z;
  return { l: x * c - z * s, f: x * s + z * c };
};
/** Poles of the same roof, lumps of its clay, and the crates the beam came down on. */
export function rubble(m: Run) {
  const o = new THREE.Group();
  for (const [l, f, turn, r, len] of [
    [0.7, -1.5, -0.4, 0.032, 1.9],
    [2.1, -1.9, 1.9, 0.04, 1.6],
    [-1.4, -1.1, 0.35, 0.034, 1.7],
  ]) {
    const a = KAKA_AT.yaw + turn,
      c = by(l, f),
      end = (k: number) => on(m, { x: c.x + Math.cos(a) * len * k, z: c.z - Math.sin(a) * len * k }, r * 0.8),
      p = end(-0.5),
      q = end(0.5),
      d = q.clone().sub(p),
      g = new THREE.CylinderGeometry(r * 0.75, r, len, 9, 6).rotateZ(Math.PI / 2),
      n = g.attributes.position;
    /* poplar poles are never straight */ for (let i = 0; i < n.count; i++) n.setZ(i, n.getZ(i) + 0.035 * Math.sin(n.getX(i) * 2.4 + l * 5));
    g.computeVertexNormals();
    const s = mesh(g, skin(), 0, 0, 0, o);
    s.position.copy(p).add(q).multiplyScalar(0.5);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
  }
  const lump = (at: { x: number; z: number }, r: number, i: number) => {
    const g = new THREE.IcosahedronGeometry(r, r > 0.2 ? 4 : 2),
      n = g.attributes.position;
    for (let k = 0; k < n.count; k++) {
      const x = n.getX(k) / r,
        y = n.getY(k) / r,
        z = n.getZ(k) / r,
        e = 1 + 0.2 * Math.sin(x * 3 + i) * Math.sin(z * 3.7 - i) + 0.1 * Math.sin(y * 7 + x * 5 + i * 2);
      n.setXYZ(k, x * e * r, Math.min(y * e, 0.75) * r * 0.72, z * e * r);
    }
    g.computeVertexNormals();
    const q = mesh(g, mats().clay, 0, 0, 0, o);
    q.position.copy(on(m, at, r * 0.2));
    q.rotation.y = i * 2.4;
  };
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      d = 0.7 + ((i * 37) % 10) * 0.13,
      l = 0.3 + Math.sin(a) * d * 1.5,
      f = -0.5 - Math.abs(Math.cos(a)) * d;
    /* not in his legs */ if (Math.abs(l) > 0.45 || f < -1.2) lump(by(l, f), 0.03 + ((i * 53) % 9) * 0.009, i);
  }
  /* what holds the free end off the ground, so that hands get under it */ const top = REST + Math.sin(LIES) * LUMP - HALF;
  lump(by(LUMP * Math.cos(LIES) - BACK, LINE), top / 0.74, 3);
  const y = m.g.world.floorAt(KAKA_AT.x, KAKA_AT.z) + REST - HALF;
  for (const [i, turn] of [
    [0, 0.12],
    [1, -0.1],
    [2, 0.05],
  ])
    void m.g.assets.instance('props/crate_wood.glb').then((c) => {
      if (!c || m.over) return;
      const at = by(0.1 - BACK, LINE);
      c.position.set(at.x, y - 0.243 * (3 - i), at.z);
      c.rotation.y = KAKA_AT.yaw + turn;
      o.add(share(c));
      m.g.engine.adopt(c);
    });
  return o;
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** The beam as a heavy thing: it turns about its end in the porch, breaks loose slowly, trembles in his arms, sinks when he slackens and comes down hard. */
export class Beam {
  o = new THREE.Group();
  /** 0 where it lies, 1 held high */ up = 0;
  /** how hard he pulls now, 0..1 */ pull = 0;
  private v = 0;
  private t = 0;
  private sag = 0;
  private falls = false;
  private back = 0;
  private y: number;
  constructor(private m: Run) {
    const g = m.g,
      at = by(-BACK, LINE);
    mesh(wood(), skin(), 0, 0, 0, this.o);
    this.y = g.world.floorAt(KAKA_AT.x, KAKA_AT.z) + REST;
    this.o.position.set(at.x, this.y, at.z);
    this.o.rotation.order = 'YXZ';
    this.set(0, 0);
    const solid = [0.75, 2.05, 3.4].map((d) => {
      const p = by(d - BACK, LINE),
        h = REST + Math.sin(LIES) * d,
        c = g.physics.staticBox(p.x, this.y - REST + h - 0.12, p.z, 0.7, 0.21, HALF, KAKA_AT.yaw);
      MADE.set(c.handle, 'wood');
      return c;
    });
    m.after(() => {
      for (const c of solid) {
        MADE.delete(c.handle);
        g.physics.world.removeCollider(c, false);
      }
    });
  }
  private set(shake: number, back: number) {
    const t = this.t,
      s = LIES + (UP - LIES) * this.up + back;
    this.o.rotation.set(shake * 0.05 * Math.sin(t * 23), KAKA_AT.yaw + shake * 0.006 * Math.sin(t * 17 + 1), s + shake * 0.0035 * Math.sin(t * 29));
  }
  /** A point of it in the world: metres from its upper end, up, and towards his head. */
  at(d: number, y: number, z: number, out: THREE.Vector3) {
    return out.set(d, y, z).applyEuler(this.o.rotation).add(this.o.position);
  }
  drop() {
    this.falls = true;
    this.v = 0;
  }
  /** `push`: the back under it lifts it a little. */
  step(dt: number, pull: boolean, push: number) {
    this.t += dt;
    const e = (k: number) => 1 - Math.exp(-k * dt);
    if (this.falls) {
      this.pull = 0;
      this.v -= 7.5 * dt;
      this.up += this.v * dt;
      if (this.up <= 0) {
        const hard = -this.v;
        this.up = 0;
        this.v = hard > 1 ? hard * 0.17 : 0;
        if (hard > 1) this.lands(hard > 2);
        else this.falls = false;
      }
    } else {
      this.pull += ((pull ? 1 : 0) - this.pull) * e(pull ? 3.2 : 6);
      /* it sticks, then comes, and once more it is hard in the middle, where he gets his shoulders over it */ const u = this.up,
        want =
          this.pull > 0.55 ? (u < 0.07 ? 0.14 : 0.8 - 0.42 * Math.exp(-(((u - 0.52) / 0.13) ** 2)) - 0.5 * clamp((u - 0.86) / 0.16)) : -0.75 * (1 - this.pull);
      this.v += (want - this.v) * e(7);
      this.up = Math.max(0, Math.min(1, u + this.v * dt));
      if ((this.up === 0 && this.v < 0) || (this.up === 1 && this.v > 0)) this.v = 0;
    }
    this.back += (push - this.back) * e(10);
    this.sag = this.pull * (this.up < 0.07 ? 0.5 : 1);
    this.set(this.sag, this.up < 0.02 ? this.back : 0);
  }
  private lands(first: boolean) {
    const g = this.m.g,
      fx = combat(g).fx,
      n = new THREE.Vector3(),
      p = new THREE.Vector3(),
      q = new THREE.Vector3();
    if (first) {
      g.audio.play('beam_fall', { pos: this.at(LUMP, 0, 0, p) });
      g.player.camera.shake(0.32, 0.35);
    }
    for (const [d, a] of [
      [LUMP, 0],
      [LUMP - 0.1, 2.1],
      [LUMP + 0.3, 4.2],
      [BACK, 1],
    ]) {
      n.set(Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8).normalize();
      this.at(d, -HALF, 0, p).y = this.y - REST + 0.04;
      fx.land(
        { dist: 0, at: p.addScaledVector(n, 0.15), normal: n, stuff: 'body', who: null, car: null, zone: null, struck: null },
        q.copy(n).negate(),
        first ? 2.2 : 0.7,
      );
    }
  }
}
