import * as THREE from 'three';
import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import { rugs } from '../../../world/nature';
import { where } from '../../chapter2/night';
import { canvasTex, mats, mesh, naanGeo, naanMat, once, std } from '../../life/things';
import type { Run } from '../../run';
import type { Glow } from '../glow';
import { flat, V } from '../noise';
/** A trail one can read on the ground: a dark band pressed into wet grass, big prints in mud, blood, hair on a thorn bush, a piece of bread, a place where somebody slept. Nothing shines; whoever loses the trail is told which way it is. */
export interface Sign {
  x: number;
  z: number;
  kind?: 'print' | 'wool' | 'bread' | 'bed';
  /** drops of blood beside the prints, 0 .. 1 */ blood?: number;
  /** on short, dry grass: only drops from here to the next, no band and two or three prints */ dry?: boolean;
}
export interface TrailOptions {
  /** he stands at this sign for the first time */ onFind?(i: number, s: Sign): void;
  /** no step nearer for `after` seconds: where it is, seen through the camera, and how many metres away */ onLost?(way: Pair, metres: number, s: Sign): void;
  /** seconds */ after?: number;
  /** the first sign that is still to be found */ from?: number;
  /** nothing of it is there yet: `show(i)` makes it, one sign after the other */ blank?: boolean;
}
const TILES = 5,
  FOUND = 3.4,
  /** half the width of the band in the grass, metres, and the length of its pieces */ BAND = 0.36,
  PIECE = 0.4,
  STEPS = 9,
  HOOVES = 40,
  rnd = (i: number, k: number) => {
    const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
/** How far the way swings out between two signs, metres, 0..1 on the way from one to the next. */
const sway = (i: number, u: number) => Math.sin(Math.min(1, u) * Math.PI) * 0.3 * Math.sin(i * 2.3 + u * 5);
/** Pictures side by side: a paw, two cloven hooves, bare wet earth, a metre of trodden wet grass, blood. Toes point down in the picture, ahead on the ground. */
const print = once(() => {
  const m = new THREE.MeshStandardMaterial({
    map: canvasTex(256 * TILES, 256, (x) => {
      x.scale(2, 2);
      const spot = (cx: number, cy: number, rx: number, ry: number, a: number, turn = 0) => {
        x.save();
        x.translate(cx, cy);
        x.rotate(turn);
        x.scale(rx, ry);
        const g = x.createRadialGradient(0, 0, 0.72, 0, 0, 1);
        g.addColorStop(0, `rgba(26,14,7,${a})`);
        g.addColorStop(1, 'rgba(34,19,9,0)');
        x.fillStyle = g;
        x.fillRect(-1, -1, 2, 2);
        x.restore();
      };
      /* earth pushed up round it */ for (const [a, b, r] of [
        [64, 44, 38],
        [44, 78, 26],
        [84, 78, 26],
      ]) {
        const g = x.createRadialGradient(a, b, r * 0.55, a, b, r);
        g.addColorStop(0, 'rgba(150,118,86,.26)');
        g.addColorStop(1, 'rgba(176,132,92,0)');
        x.fillStyle = g;
        x.fillRect(a - r, b - r, r * 2, r * 2);
      }
      spot(64, 42, 28, 22, 0.96);
      spot(48, 34, 12, 12, 0.9);
      spot(80, 34, 12, 12, 0.9);
      for (const [a, b, t] of [
        [31, 70, 0.35],
        [51, 86, 0.1],
        [77, 86, -0.1],
        [97, 70, -0.35],
      ]) {
        spot(a, b, 11, 16, 0.96, t);
        spot(a - t * 18, b + 21, 3.5, 7, 0.85, t);
      }
      for (const s of [-1, 1]) spot(192 + s * 20, 64, 17, 44, 0.92, s * 0.12);
      for (let i = 0; i < 130; i++) {
        const a = rnd(i, 1) * 6.283,
          r = Math.sqrt(rnd(i, 2)) * (rnd(i, 5) < 0.3 ? 50 : 38),
          q = 5 + rnd(i, 3) * 11,
          X = 320 + Math.cos(a) * r,
          Y = 64 + Math.sin(a) * r,
          g = x.createRadialGradient(X, Y, q * 0.2, X, Y, q),
          c = 62 + rnd(i, 4) * 40;
        g.addColorStop(0, `rgba(${c},${c * 0.77},${c * 0.56},.4)`);
        g.addColorStop(1, `rgba(${c},${c * 0.77},${c * 0.56},0)`);
        x.fillStyle = g;
        x.fillRect(X - q, Y - q, q * 2, q * 2);
      }
      /* blades pressed flat along the way; what leaves the tile below comes in again above */ for (let i = 0; i < 260; i++) {
        const u = rnd(i, 21) + rnd(i, 22) - 1,
          X = 448 + u * 50,
          Y = rnd(i, 23) * 128,
          l = 12 + rnd(i, 24) * 26,
          d = (rnd(i, 25) - 0.5) * 9,
          k = 14 + rnd(i, 26) * 26;
        x.strokeStyle = `rgba(${k * 1.25},${k * 1.05},${k * 0.55},${0.36 * (1 - u * u)})`;
        x.lineWidth = 2 + rnd(i, 27) * 4;
        x.beginPath();
        for (const o of [-128, 0, 128]) {
          x.moveTo(X, Y + o);
          x.lineTo(X + d, Y + l + o);
        }
        x.stroke();
      }
      x.clearRect(512, 0, 128, 128);
      for (let i = 0; i < 15; i++) {
        const q = i < 4 ? 9 + rnd(i, 31) * 9 : 2 + rnd(i, 31) * 4,
          a = rnd(i, 32) * 6.283,
          r = i < 4 ? 20 * rnd(i, 33) : 16 + 34 * rnd(i, 33);
        x.fillStyle = `rgba(${112 + rnd(i, 34) * 34},8,6,.96)`;
        x.beginPath();
        x.ellipse(576 + Math.cos(a) * r, 64 + Math.sin(a) * r, q, q * (0.7 + 0.3 * rnd(i, 35)), a, 0, 6.283);
        x.fill();
      }
    }),
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  m.map!.wrapT = THREE.RepeatWrapping;
  return m;
});
const tile = (g: THREE.BufferGeometry, k: number) => {
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setX(i, (k + 0.02 + u.getX(i) * 0.96) / TILES);
  return g;
};
const paw = once(() => tile(new THREE.PlaneGeometry(0.25, 0.25).rotateX(-Math.PI / 2), 0)),
  hoof = once(() => tile(new THREE.PlaneGeometry(0.17, 0.17).rotateX(-Math.PI / 2), 1)),
  drops = once(() => tile(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), 4));
const hair = once(() => std(0x938d84, 1)),
  thorn = once(() => std(0x5a4a38, 0.95));
const strand = once(() => {
    const g = new THREE.CylinderGeometry(0.0015, 0.0035, 0.15, 3, 5).translate(0, 0.08, 0),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 7 + Math.sin(p.getY(i) * 40) * 0.006);
    return g;
  }),
  twig = once(() => new THREE.CylinderGeometry(0.004, 0.011, 1, 5).translate(0, 0.5, 0));
/** Grey hair that a thorn bush has pulled out. */
function wool(n = 26) {
  const o = new THREE.InstancedMesh(strand(), hair(), n),
    q = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    q.position.set((rnd(i, 5) - 0.5) * 0.09, (rnd(i, 6) - 0.5) * 0.07, (rnd(i, 7) - 0.5) * 0.09);
    q.rotation.set(1.2 + rnd(i, 8) * 1.4, rnd(i, 9) * 6.28, 0, 'YXZ');
    q.scale.setScalar(0.6 + rnd(i, 10) * 0.7);
    q.updateMatrix();
    o.setMatrixAt(i, q.matrix);
  }
  o.castShadow = o.receiveShadow = true;
  return o;
}
function bush() {
  const o = new THREE.Group(),
    n = 22,
    t = new THREE.InstancedMesh(twig(), thorn(), n),
    q = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    q.position.set((rnd(i, 11) - 0.5) * 0.12, 0, (rnd(i, 12) - 0.5) * 0.12);
    q.rotation.set(0.15 + rnd(i, 13) * 0.75, rnd(i, 14) * 6.28, 0, 'YXZ');
    q.scale.set(1, 0.4 + rnd(i, 15) * 0.55, 1);
    q.updateMatrix();
    t.setMatrixAt(i, q.matrix);
  }
  t.castShadow = t.receiveShadow = true;
  o.add(t);
  const w = wool(170);
  w.position.set(0.1, 0.5, 0.1);
  w.scale.setScalar(1.5);
  o.add(w);
  return o;
}
export function crust() {
  const o = mesh(naanGeo(), naanMat());
  o.scale.set(0.75, 1.2, 0.45);
  return o;
}
const thing = (k: Sign['kind']) => {
  if (k === 'wool') return bush();
  if (k === 'bread') {
    const o = new THREE.Group(),
      a = crust(),
      b = crust();
    a.position.y = 0.02;
    b.position.set(0.24, 0.02, 0.13);
    b.rotation.y = 1.9;
    b.scale.multiplyScalar(0.55);
    o.add(a, b);
    return o;
  }
  if (k === 'bed') {
    const w = wool(130);
    w.scale.setScalar(1.7);
    w.position.y = 0.03;
    const o = new THREE.Group();
    o.add(w);
    return o;
  }
  return null;
};

export class Trail {
  /** the sign that is to be found next */ next: number;
  /** he has gone long without coming nearer, until he finds it */ lost = false;
  private root = new THREE.Group();
  private paws: THREE.InstancedMesh;
  private hooves: THREE.InstancedMesh;
  private blood: THREE.InstancedMesh;
  private red: { i: number; at: THREE.Matrix4 }[] = [];
  private band!: THREE.BufferGeometry;
  /** the middle of the band, which way is across, and the sign it belongs to */ private line: { x: number; z: number; cx: number; cz: number; i: number }[] =
    [];
  private home: THREE.Matrix4[] = [];
  private trod: number[];
  private there: boolean[];
  private best = 1e9;
  private t = 0;
  private bare: (typeof rugs)[number][] = [];
  /** the dark earth under the prints as it was laid, and where in it each sign begins */ private mud!: {
    all: THREE.BufferAttribute;
    home: Float32Array;
    from: number[];
  };
  constructor(
    private m: Run,
    public signs: Sign[],
    private o: TrailOptions = {},
  ) {
    const g = m.g,
      n = signs.length;
    this.next = o.from ?? 0;
    this.trod = signs.map(() => 0);
    this.there = signs.map(() => !o.blank);
    this.paws = new THREE.InstancedMesh(paw(), print(), n * STEPS);
    this.hooves = new THREE.InstancedMesh(hoof(), print(), n * HOOVES);
    const P: number[] = [],
      U: number[] = [],
      I: number[] = [],
      from: number[] = [];
    signs.forEach((s, i) => {
      const a = signs[i + 1] ?? s,
        b = signs[i + 1] ? s : (signs[i - 1] ?? { x: s.x, z: s.z - 1 }),
        yaw = Math.atan2(a.x - b.x, a.z - b.z),
        fx = Math.sin(yaw),
        fz = Math.cos(yaw),
        big = s.kind === 'bed' ? 1.7 : s.dry ? 0.3 : 0.85;
      from[i] = -1;
      if (!s.dry && !this.o.blank) {
        from[i] = P.length;
        this.earth(s, yaw, big, P, U, I);
      }
      this.clear(s.x, s.z, big + 0.2);
      /* the prints stay on the way he went, also round a bend */ const step = (f: number, r: number) => {
        const o = f < 0 ? signs[i - 1] : signs[i + 1],
          l = o ? flat(s, o) : 1,
          c = o ? ((o.z - s.z) / l) * Math.sign(f || 1) : fz,
          d = o ? (-(o.x - s.x) / l) * Math.sign(f || 1) : -fx,
          u = Math.abs(f) / l,
          w = r + (o ? sway(f < 0 ? i - 1 : i, f < 0 ? 1 - u : u) : 0);
        return { x: s.x - d * f + c * w, z: s.z + c * f + d * w, yaw: Math.atan2(-d, c) };
      };
      for (let k = 0; k < STEPS; k++) {
        const q = step(-0.9 + (s.dry ? 2 + k * 0.15 : k) * 0.56, (k % 2 ? 0.17 : -0.17) + Math.sin(k * 1.7 + i) * 0.04);
        this.home.push(this.lay(q.x, q.z, q.yaw + (rnd(k, i) - 0.5) * 0.3));
      }
      for (let k = 0; k < (s.blood ?? 0) * 8; k++) {
        const q = step(-0.5 + rnd(k, i + 90) * 3, (rnd(k, i + 91) - 0.5) * 0.5);
        this.red.push({ i, at: this.lay(q.x, q.z, rnd(k, i + 92) * 6.28) });
      }
      const o = thing(s.kind);
      if (o) {
        const x = s.x + fz * 0.7,
          z = s.z - fx * 0.7,
          c = s.kind === 'bed' ? 0 : 1;
        o.position.set(s.x + (x - s.x) * c, 0, s.z + (z - s.z) * c);
        o.position.y = g.world.heightAt(o.position.x, o.position.z);
        o.rotation.y = yaw + 0.6;
        this.root.add(o);
      }
    });
    this.blood = new THREE.InstancedMesh(drops(), print(), Math.max(1, this.red.length));
    this.blood.count = this.red.length;
    const band = this.press(signs);
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    e.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    e.setIndex(I);
    e.computeVertexNormals();
    this.mud = { all: e.attributes.position as THREE.BufferAttribute, home: new Float32Array(P), from };
    const earth = new THREE.Mesh(e, print());
    earth.renderOrder = 1;
    this.paws.renderOrder = this.hooves.renderOrder = 2;
    this.blood.renderOrder = 3;
    for (const q of [band, earth, this.paws, this.hooves, this.blood]) {
      q.receiveShadow = true;
      q.frustumCulled = false;
      this.root.add(q);
    }
    signs.forEach((_, i) => this.tread(i));
    g.scene.add(this.root);
    g.engine.adopt(this.root);
    m.after(() => this.remove());
  }
  /** The way he went through the grass, bent a little to both sides. */
  private press(signs: Sign[]) {
    const U: number[] = [],
      I: number[] = [];
    let run = 0;
    signs.forEach((s, i) => {
      const o = signs[i + 1];
      if (!o) return;
      const l = flat(s, o),
        cx = (o.z - s.z) / l,
        cz = -(o.x - s.x) / l,
        n = Math.max(2, Math.round(l / PIECE));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const u = k / n,
          w = sway(i, u);
        this.line.push({ x: s.x + (o.x - s.x) * u + cx * w, z: s.z + (o.z - s.z) * u + cz * w, cx, cz, i: u < 0.5 ? i : i + 1 });
        if (k % 3 === 1 && !s.dry) this.clear(s.x + (o.x - s.x) * u + cx * w, s.z + (o.z - s.z) * u + cz * w, 0.55);
        for (const a of [0.02, 0.5, 0.98]) U.push((3 + a) / TILES, (run + (u * l) / 1) % 1e3);
      }
      run += l;
    });
    for (let k = 0; k + 1 < this.line.length; k++)
      for (const a of [0, 1]) I.push(k * 3 + a, k * 3 + a + 3, k * 3 + a + 1, k * 3 + a + 1, k * 3 + a + 3, k * 3 + a + 4);
    const g = (this.band = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.line.length * 9), 3));
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        new Float32Array(this.line.length * 9).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    return new THREE.Mesh(g, print());
  }
  /** Where the sheep have been the band is gone. */
  private narrow() {
    const p = this.band.attributes.position,
      W = this.m.g.world;
    this.line.forEach((q, k) => {
      const w = BAND * (0.85 + 0.3 * rnd(k, 71)) * (this.there[q.i] && !this.signs[q.i].dry ? Math.max(0, 1 - this.trod[q.i] * 1.15) : 0);
      for (const [j, a] of [-1, 0, 1].entries()) {
        const x = q.x + q.cx * w * a,
          z = q.z + q.cz * w * a;
        p.setXYZ(k * 3 + j, x, W.heightAt(x, z) + 0.015, z);
      }
    });
    p.needsUpdate = true;
  }
  private clear(x: number, z: number, r: number) {
    const q = { x, z, r };
    rugs.push(q);
    this.bare.push(q);
  }
  private lay(x: number, z: number, yaw: number) {
    const W = this.m.g.world,
      up = V(W.heightAt(x - 0.3, z) - W.heightAt(x + 0.3, z), 0.6, W.heightAt(x, z - 0.3) - W.heightAt(x, z + 0.3)).normalize(),
      f = V(Math.sin(yaw), 0, Math.cos(yaw));
    f.addScaledVector(up, -f.dot(up)).normalize();
    return new THREE.Matrix4().makeBasis(V().crossVectors(up, f), up, f).setPosition(x, W.heightAt(x, z) + 0.03, z);
  }
  /** Bare earth that follows the ground. */
  private earth(s: Sign, yaw: number, r: number, P: number[], U: number[], I: number[]) {
    const N = 8,
      o = P.length / 3,
      W = this.m.g.world,
      c = Math.cos(yaw),
      q = Math.sin(yaw);
    for (let i = 0; i <= N; i++)
      for (let k = 0; k <= N; k++) {
        const a = (i / N - 0.5) * 2 * r,
          b = (k / N - 0.5) * 2.7 * r,
          x = s.x + a * c + b * q,
          z = s.z - a * q + b * c;
        P.push(x, W.heightAt(x, z) + 0.02, z);
        U.push((2.02 + (i / N) * 0.96) / TILES, k / N);
        if (i < N && k < N) {
          const v = o + i * (N + 1) + k;
          I.push(v, v + 1, v + N + 1, v + 1, v + N + 2, v + N + 1);
        }
      }
  }
  /** The dark earth of a print goes with it. */
  private fade(i: number) {
    const { all, home, from } = this.mud,
      s = this.signs[i],
      o = from[i],
      f = Math.max(0, 1 - this.trod[i] * 1.1);
    if (o < 0) return;
    for (let j = o; j < o + 243; j += 3) {
      const x = s.x + (home[j] - s.x) * f,
        z = s.z + (home[j + 2] - s.z) * f;
      all.setXYZ(j / 3, x, this.m.g.world.heightAt(x, z) + 0.02, z);
    }
    all.needsUpdate = true;
  }
  /** How far a sign has been trodden out, 0 to 1: the paws go, small hooves come. */
  cover(i: number, k: number) {
    const was = this.trod[i];
    this.trod[i] = Math.max(0, Math.min(1, k));
    /* a flock leaves no flower standing */ if (was < 0.5 && this.trod[i] >= 0.5) this.clear(this.signs[i].x, this.signs[i].z, 2);
    if (Math.floor(was * 16) !== Math.floor(this.trod[i] * 16)) this.tread(i);
  }
  /** For a trail that somebody lays now: this sign is there from here on. */
  show(i: number) {
    if (this.there[i]) return;
    this.there[i] = true;
    this.tread(i);
  }
  covered(i: number) {
    return this.trod[i];
  }
  private tread(i: number) {
    const s = this.signs[i],
      k = this.trod[i],
      none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let j = 0; j < STEPS; j++) this.paws.setMatrixAt(i * STEPS + j, !this.there[i] || (j * 7) % STEPS < k * STEPS ? none : this.home[i * STEPS + j]);
    for (let j = 0; j < HOOVES; j++)
      this.hooves.setMatrixAt(
        i * HOOVES + j,
        j < k * HOOVES ? this.lay(s.x + (rnd(j, i + 20) - 0.5) * 3.4, s.z + (rnd(j, i + 40) - 0.5) * 3.4, rnd(j, i + 60) * 6.28) : none,
      );
    this.red.forEach((q, j) => {
      if (q.i === i) this.blood.setMatrixAt(j, !this.there[i] || (j * 5) % 7 < k * 7 ? none : q.at);
    });
    this.blood.instanceMatrix.needsUpdate = true;
    this.fade(i);
    this.narrow();
    this.paws.instanceMatrix.needsUpdate = this.hooves.instanceMatrix.needsUpdate = true;
  }
  get done() {
    return this.next >= this.signs.length;
  }
  get sign(): Sign | null {
    return this.signs[this.next] ?? null;
  }
  /** The next sign as a place in the world. */
  at() {
    const s = this.sign ?? this.signs[this.signs.length - 1];
    return V(s.x, this.m.g.world.heightAt(s.x, s.z), s.z);
  }
  update(dt: number) {
    const g = this.m.g,
      p = g.player.position;
    if (this.done || !dt) return;
    for (let i = this.next; i < this.signs.length; i++)
      if (flat(p, this.signs[i]) < FOUND) {
        this.next = i + 1;
        this.lost = false;
        this.best = 1e9;
        this.t = 0;
        this.o.onFind?.(i, this.signs[i]);
        return;
      }
    const s = this.sign!,
      d = flat(p, s);
    if (d < this.best - 2.5) {
      this.best = d;
      this.t = 0;
    }
    if ((this.t += dt) < (this.o.after ?? 20)) return;
    this.t = 0;
    this.best = d;
    this.lost = true;
    this.o.onLost?.(where(g.player.camera.yaw, Math.atan2(s.x - p.x, s.z - p.z)), Math.round(d), s);
  }
  /** Nothing shines any more; common.ts still asks. */
  draw(_: Glow) {}
  remove() {
    this.root.removeFromParent();
    for (const q of this.bare.splice(0)) {
      const i = rugs.indexOf(q);
      if (i >= 0) rugs.splice(i, 1);
    }
    this.band.dispose();
    this.blood.dispose();
    this.paws.dispose();
    this.hooves.dispose();
  }
}
/** One of each, to be prepared while the game loads. */
export const trailSamples = (_g?: Game) => [
  new THREE.Mesh(hoof(), print()),
  new THREE.InstancedMesh(paw(), print(), 1),
  bush(),
  crust(),
  mesh(twig(), mats().wood),
];
