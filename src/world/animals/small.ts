import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { Flying } from './flying';
import { BIRDS, birdGeo, birdMat, row, unit, type Bird } from './birds';
import { banged } from './chase';
/** Small wild things near the player, all in two draw calls: birds (one body, many plumages) and insects, lizards, frogs. */
interface One {
  k: Bird;
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
  yaw: number;
  t: number;
  fly: number;
  tx: number;
  ty: number;
  tz: number;
  vy: number;
  ph: number;
  on: boolean;
  /** seconds until it follows the others into the air */ go?: number;
}
const NB = 120,
  NI = 24,
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  R = Math.random;
const part = (g: THREE.BufferGeometry, id: number, wing = 0) => {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    a[i * 2] = id;
    a[i * 2 + 1] = wing;
  }
  g.setAttribute('part', new THREE.BufferAttribute(a, 2));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
export class Small {
  private birds: Flying;
  private list: One[] = [];
  private bugs: THREE.InstancedMesh;
  private bA: THREE.InstancedBufferAttribute;
  private fl: { x: number; y: number; z: number; k: number; ph: number; hx: number; hz: number; on: boolean }[] = [];
  private scan = 0;
  private out: { x: number; z: number }[] = [];
  private cliff: { x: number; y: number; z: number }[] = [];
  constructor(private g: Game) {
    this.birds = new Flying(g, birdGeo(), birdGeo(true), birdMat(), NB);
    // Insects and lizards: butterfly wings, a dragonfly, a bee, a lizard, a frog, chosen by the kind number.
    const q: THREE.BufferGeometry[] = [];
    const add = (g: THREE.BufferGeometry, k: number, w = 0) => q.push(part(g, k, w));
    for (const s of [1, -1]) {
      add(
        new THREE.CircleGeometry(0.5, 7)
          .scale(0.9, 1.1, 1)
          .rotateX(-Math.PI / 2)
          .translate(s * 0.46, 0, 0.1),
        0,
        s,
      );
      for (const z of [0.12, -0.12])
        add(
          new THREE.CircleGeometry(0.5, 7)
            .scale(1.1, 0.24, 1)
            .rotateX(-Math.PI / 2)
            .translate(s * 0.56, 0.02, z),
          1,
          s,
        );
      add(
        new THREE.CircleGeometry(0.4, 6)
          .scale(1, 0.5, 1)
          .rotateX(-Math.PI / 2)
          .translate(s * 0.35, 0.18, 0),
        2,
        s,
      );
    }
    add(new THREE.CapsuleGeometry(0.045, 0.7, 3, 6).rotateX(Math.PI / 2), 0);
    add(new THREE.CapsuleGeometry(0.05, 1.2, 3, 6).rotateX(Math.PI / 2).translate(0, 0, -0.3), 1);
    add(new THREE.SphereGeometry(0.25, 8, 6).scale(0.8, 0.8, 1.3), 2);
    {
      const l = new THREE.CapsuleGeometry(0.085, 0.42, 4, 8)
        .rotateX(Math.PI / 2)
        .scale(1, 0.6, 1)
        .translate(0, 0.07, 0.18);
      add(l, 3);
      add(new THREE.ConeGeometry(0.07, 0.62, 6).rotateX(-Math.PI / 2).translate(0, 0.045, -0.36), 3);
      for (const s of [1, -1]) for (const z of [0.3, 0]) add(new THREE.CapsuleGeometry(0.02, 0.17, 2, 4).rotateZ(s * 1.2).translate(s * 0.13, 0.04, z), 3);
      add(new THREE.SphereGeometry(0.4, 10, 8).scale(0.8, 0.62, 1).translate(0, 0.28, 0), 4);
      for (const s of [1, -1]) {
        add(new THREE.SphereGeometry(0.1, 7, 6).translate(s * 0.2, 0.5, 0.22), 4);
        add(new THREE.CapsuleGeometry(0.1, 0.36, 3, 6).rotateX(1.3).translate(s * 0.34, 0.12, -0.15), 4);
      }
    }
    const bg = mergeGeometries(q)!;
    this.bA = new THREE.InstancedBufferAttribute(new Float32Array(NI * 4), 4);
    this.bA.setUsage(THREE.DynamicDrawUsage);
    bg.setAttribute('iA', this.bA);
    const bm = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
    bm.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 part; attribute vec4 iA; varying vec3 vC;').replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
      if (abs(part.x - iA.x) > .5) transformed = vec3(0.); vC = iA.x < .5 ? (part.y != 0. ? (length(position.xz - vec2(sign(position.x) * .46, .1)) > .38 ? vec3(.03) : iA.z < .4 ? vec3(.75, .72, .60) : iA.z < .75 ? vec3(.62, .26, .05) : vec3(.55, .50, .12)) : vec3(.02)) : iA.x < 1.5 ? (part.y != 0. ? vec3(.45, .5, .52) : iA.z < .5 ? vec3(.05, .20, .34) : vec3(.42, .08, .03)) : iA.x < 2.5 ? (part.y != 0. ? vec3(.4) : mix(vec3(.05, .03, .01), vec3(.55, .30, .05), step(.5, fract(position.z * 4.)))) : iA.x < 3.5 ? mix(vec3(.24, .18, .11), vec3(.11, .08, .05), step(.55, fract(position.z * 9.))) : vec3(.10, .15, .04); if (part.y != 0.) { float x = abs(position.x); transformed.x = part.y * x * cos(iA.y); transformed.y += x * sin(iA.y); }`,
      );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vC;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vC;');
    };
    bm.customProgramCacheKey = () => 'smallbugs';
    this.bugs = new THREE.InstancedMesh(bg, bm, NI);
    this.bugs.frustumCulled = false;
    this.bugs.count = 0;
    this.bugs.name = 'smallbugs';
    g.scene.add(this.bugs);
    const C = g.world.j.cliff;
    for (let i = 0; i < 12; i++) {
      const k = Math.floor((((i + 0.5) / 12) * C.normal.length) / 2) * 2,
        x = C.pts[k],
        z = C.pts[k + 1];
      this.out.push({ x: C.normal[k], z: C.normal[k + 1] });
      this.cliff.push({ x: x + C.normal[k] * 14, z: z + C.normal[k + 1] * 14, y: (C.foot[k / 2] ?? g.world.heightAt(x, z)) + 32 });
    }
  }
  private put(k: Bird, x: number, z: number, n: number) {
    const w = this.g.world;
    for (let i = 0; i < n && this.list.length < 58; i++) {
      const X = x + (R() - 0.5) * 3.2 * Math.sqrt(n),
        Z = z + (R() - 0.5) * 3.2 * Math.sqrt(n);
      this.list.push({
        k,
        x: X,
        y: w.floorAt(X, Z),
        z: Z,
        hx: x,
        hz: z,
        yaw: R() * 6.28,
        t: R() * 4,
        fly: 0,
        tx: X,
        ty: 0,
        tz: Z,
        vy: 0,
        ph: R() * 9,
        on: true,
      });
    }
  }
  private rare = 40;
  private steep: { x: number; y: number; z: number; t: number } | null = null;
  /** What lives where: sparrows by houses, wagtails at water, crows and hoopoes in fields, larks and snowfinches on the open steppe, wheatears and redstarts among stones, partridges seldom on the slopes. Half of them winter in the south. */
  private fill(P: THREE.Vector3, hour: number) {
    const w = this.g.world,
      L = w as unknown as { atLakes?: boolean; lakeDepth?(x: number, z: number): number; amir?: { lakes: { y: number }[] } };
    this.list = this.list.filter((b) => Math.hypot(b.x - P.x, b.z - P.z) < (BIRDS[b.k].len > 0.3 ? 130 : 62));
    this.rare -= 1.2;
    if (hour < 5.2 || hour > 19.4) {
      if (this.list.length && R() < 0.3) this.list.length = 0;
      return;
    }
    const sky = this.g.sky as unknown as { season?: string; lie?: number },
      cold = sky.season === 'winter' || (sky.lie ?? 0) > 0.4,
      n = (k: Bird) => this.list.reduce((s, b) => s + +(b.k === k), 0),
      some = (k: Bird, most: number, chance: number) => !(cold && BIRDS[k].away) && n(k) < most && R() < chance;
    if (this.steep && Math.hypot(this.steep.x - P.x, this.steep.z - P.z) > 420) this.steep = null;
    for (let i = 0; i < 8; i++) {
      const a = R() * 6.28,
        r = 16 + R() * 34,
        sx = Math.cos(a),
        sz = Math.sin(a),
        x = P.x + sx * r,
        z = P.z + sz * r,
        wet = w.wetAt(x, z);
      if (!this.steep && i < 3) {
        const q = 60 + R() * 220,
          X = P.x + sx * q,
          Z = P.z + sz * q;
        if (w.slopeAt(X, Z) > 1 && w.urbanAt(X, Z) < 0.05) this.steep = { x: X, y: w.heightAt(X, Z) + 22, z: Z, t: R() * 9 };
      }
      if (L.atLakes && L.lakeDepth && !cold && n('coot') < 7) {
        const q = 30 + R() * 60,
          X = P.x + sx * q,
          Z = P.z + sz * q,
          d = L.lakeDepth(X, Z);
        if (d > 0.5 && d < 6) {
          this.put('coot', X, Z, 2 + Math.floor(R() * 3));
          continue;
        }
      }
      const u = w.urbanAt(x, z),
        f = w.fieldAt(x, z),
        s = w.slopeAt(x, z);
      if (s > 0.75 || w.roadAt(x, z) > 0.4 || w.floorAt(x, z) > w.heightAt(x, z) + 0.1) continue;
      if (s > 0.5) {
        if (u < 0.1 && some('redstart', 1, 0.15)) this.put('redstart', x, z, 1);
        continue;
      }
      if (wet > 0.25 && wet < 0.9 && some('wagtail', 3, 1)) this.put('wagtail', x, z, 1);
      else if (wet > 0.3 && wet < 0.9 && some('redshank', 2, L.atLakes ? 0.4 : 0.01)) this.put('redshank', x, z, 1 + +(R() < 0.5));
      else if (wet > 0.25) continue;
      else if (u > 0.12 && n('sparrow') < 16) this.put('sparrow', x, z, 6);
      else if (f > 0.5 && n('crow') < 7 && R() < 0.5) {
        const q = 2.2;
        this.put('crow', P.x + sx * r * q, P.z + sz * r * q, 5);
      } else if (f > 0.4 && some('hoopoe', 1, 0.4)) this.put('hoopoe', x, z, 1);
      else if (f > 0.25 && n('magpie') < 2) this.put('magpie', x, z, 1);
      else if (u < 0.06 && f < 0.1) {
        if (s > 0.2 && this.rare < 0 && some('chukar', 1, 0.06)) {
          this.rare = 260 + R() * 200;
          this.put('chukar', P.x + sx * 48, P.z + sz * 48, 5 + Math.floor(R() * 4));
        } else if (some('wheatear', 2, 0.12)) this.put('wheatear', x, z, 1);
        else if (s < 0.3 && some('lark', 6, 0.12)) this.put('lark', x, z, 3);
        else if (s < 0.3 && some('snowfinch', 6, cold ? 0.12 : 0.04)) this.put('snowfinch', x, z, 5);
      }
    }
  }
  /** The water it swims on, or null on land. */
  private water(x: number, z: number): number | null {
    const L = this.g.world as unknown as { atLakes?: boolean; lakeDepth?(x: number, z: number): number; amir?: { lakes: { y: number }[] } };
    if (!L.atLakes || !L.lakeDepth) return null;
    const d = L.lakeDepth(x, z);
    if (d < 0.25) return null;
    const y = this.g.world.heightAt(x, z) + d;
    let b: number | null = null;
    for (const l of L.amir?.lakes ?? []) if (b === null || Math.abs(l.y - y) < Math.abs(b - y)) b = l.y;
    return b;
  }
  private bugFill(P: THREE.Vector3, hour: number) {
    const w = this.g.world;
    this.fl = this.fl.filter((b) => Math.hypot(b.hx - P.x, b.hz - P.z) < 16);
    if (hour < 7.5 || hour > 18.3) {
      this.fl.length = 0;
      return;
    }
    for (let i = 0; i < 10 && this.fl.length < NI; i++) {
      const a = R() * 6.28,
        r = 3 + R() * 11,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r,
        f = w.fieldAt(x, z),
        wet = w.wetAt(x, z),
        s = w.slopeAt(x, z);
      let k = -1;
      if (wet > 0.3) k = R() < 0.6 ? 1 : wet < 0.85 ? 4 : 1;
      else if (f > 0.5) k = R() < 0.5 ? 0 : 2;
      else if (s > 0.22 && hour > 10 && hour < 16 && R() < 0.25) k = 3;
      if (k < 0) continue;
      this.fl.push({ x, y: w.floorAt(x, z), z, k, ph: R() * 9, hx: x, hz: z, on: true });
    }
  }
  update(dt: number, P: THREE.Vector3, hour: number, scare: (x: number, y: number, z: number) => void) {
    const g = this.g,
      w = g.world,
      T = g.time;
    if ((this.scan -= dt) < 0) {
      this.scan = 1.2;
      this.fill(P, hour);
      this.bugFill(P, hour);
    }
    const A = this.birds.data;
    let n = 0;
    const write = (
      k: Bird,
      x: number,
      y: number,
      z: number,
      yaw: number,
      pitch: number,
      roll: number,
      fly: number,
      flap: number,
      tail: number,
      nod: number,
    ) => {
      if (n >= NB) return;
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll)), _s.setScalar(unit(k)));
      row(A, n++ * 36, k, _m, fly, flap, tail, nod);
    };
    const off = (b: One) => {
      const a = Math.atan2(b.x - P.x, b.z - P.z) + (R() - 0.5) * 1.2,
        d = BIRDS[b.k],
        r = (d.len > 0.3 ? 30 : 14) + R() * (d.runs ? 40 : 16);
      b.go = undefined;
      b.fly = 0.001;
      b.tx = b.x + Math.sin(a) * r;
      b.tz = b.z + Math.cos(a) * r;
      if (b.k === 'coot' ? this.water(b.tx, b.tz) === null : w.wetAt(b.tx, b.tz) > 0.9) {
        b.tx = b.hx;
        b.tz = b.hz;
      }
      b.vy = 0;
      if (d.len < 0.2) scare(b.x, b.y, b.z);
    };
    for (const b of this.list) {
      const d = BIRDS[b.k];
      b.t -= dt;
      const near = Math.hypot(P.x - b.x, P.z - b.z);
      if (!b.fly) {
        const sp = Math.hypot(g.player.velocity?.x ?? 0, g.player.velocity?.z ?? 0),
          shy = d.shy * (sp > 2.5 ? 1.7 : sp > 0.4 ? 1 : 0.55);
        if (b.go !== undefined) b.go -= dt;
        let run = 0;
        if ((b.go !== undefined && b.go < 0) || near < (d.runs ? shy * 0.42 : shy) || banged(g, b.x, b.z)) {
          off(b);
          /* the others go up right after the first */ for (const o of this.list)
            if (o !== b && o.k === b.k && !o.fly && o.go === undefined && Math.abs(o.x - b.x) + Math.abs(o.z - b.z) < 9) o.go = R() * 0.6;
        } else if (d.runs && near < shy) {
          run = 2.4;
          b.yaw +=
            Math.atan2(
              Math.sin(Math.atan2(b.x - P.x, b.z - P.z) + 0.4 * Math.sin(b.ph) - b.yaw),
              Math.cos(Math.atan2(b.x - P.x, b.z - P.z) + 0.4 * Math.sin(b.ph) - b.yaw),
            ) *
            (1 - Math.exp(-7 * dt));
        } else if (b.t < 0) {
          b.t = 0.35 + R() * 1.6;
          if (R() < 0.6) {
            b.yaw += (R() - 0.5) * 1.6;
            b.vy = 1;
          }
        }
        if (b.k === 'coot') {
          const y = this.water(b.x, b.z);
          if (y === null) {
            b.yaw = Math.atan2(b.hx - b.x, b.hz - b.z);
            b.x += Math.sin(b.yaw) * dt;
            b.z += Math.cos(b.yaw) * dt;
          } else {
            const v = 0.16 + 0.08 * Math.sin(b.ph);
            b.x += Math.sin(b.yaw) * v * dt;
            b.z += Math.cos(b.yaw) * v * dt;
            b.y = y;
          }
          write(b.k, b.x, b.y - 0.27 * unit('coot') + 0.006 * Math.sin(T * 1.7 + b.ph), b.z, b.yaw, 0, 0, 0, 0, 0, 0.05 + 0.1 * Math.sin(T * 5 + b.ph));
          continue;
        }
        const mv = b.vy > 0 && !run;
        if (mv || run) {
          b.vy = Math.max(0, b.vy - dt * 4);
          const q = dt * (run || (d.hop ? 1.0 : 0.7) * Math.min(1.6, d.len / 0.17));
          b.x += Math.sin(b.yaw) * q;
          b.z += Math.cos(b.yaw) * q;
          b.y = w.floorAt(b.x, b.z, b.y);
        }
        const peck = run ? 0 : Math.max(0, Math.sin(T * 1.7 + b.ph) - 0.55) * 2,
          bob =
            b.k === 'redstart'
              ? 0.2 * Math.max(0, Math.sin(T * 9 + b.ph)) * +(Math.sin(T * 0.9 + b.ph) > 0)
              : b.k === 'redshank' || b.k === 'wheatear'
                ? 0.1 * Math.max(0, Math.sin(T * 2.3 + b.ph))
                : 0;
        write(
          b.k,
          b.x,
          b.y + (d.hop && mv ? Math.sin(b.vy * 3.14) * 0.035 : 0),
          b.z,
          b.yaw,
          peck * 0.28 + bob * 0.5,
          run ? 0.06 * Math.sin(T * 22 + b.ph) : 0,
          0,
          0,
          b.k === 'wagtail' ? 0.22 * Math.sin(T * 13 + b.ph) : bob + 0.03 * Math.sin(T * 3 + b.ph),
          peck * 0.9,
        );
      } else {
        const dx = b.tx - b.x,
          dz = b.tz - b.z,
          l = Math.hypot(dx, dz);
        b.fly += dt;
        const a = Math.atan2(dx, dz),
          da = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw));
        b.yaw += da * (1 - Math.exp(-6 * dt));
        const v = Math.min(d.v, 2 + b.fly * 6, 2.2 + l * 0.9);
        b.x += Math.sin(b.yaw) * v * dt;
        b.z += Math.cos(b.yaw) * v * dt;
        const sea = b.k === 'coot' ? this.water(b.x, b.z) : null,
          gy = sea ?? w.floorAt(b.x, b.z, b.y + 1),
          top = Math.min(d.runs ? 3 : 4.5, l * 0.45);
        b.y += (gy + top + 0.1 - b.y) * (1 - Math.exp(-2.6 * dt));
        /* finches and larks bound along; big ones glide in */ const glide = d.len > 0.25 ? l < 12 && l > 2 : b.fly > 0.8 && Math.sin(T * 5 + b.ph) > 0.45;
        write(
          b.k,
          b.x,
          b.y,
          b.z,
          b.yaw,
          l > 6 ? -0.2 : 0.2,
          -0.5 * Math.max(-1, Math.min(1, da)),
          1,
          glide ? 0.12 : 0.1 + 0.95 * Math.sin(T * d.flap * 6.28 + b.ph),
          l < 2 ? -0.3 : 0,
          0,
        );
        if (l < 0.7 || b.fly > 14) {
          b.fly = 0;
          b.hx = b.x;
          b.hz = b.z;
          b.y = sea ?? w.floorAt(b.x, b.z, b.y);
          b.t = 1;
          b.vy = 0;
        }
      }
    }
    const S = g.sky as unknown as { season?: string },
      winter = S.season === 'winter',
      ring = (k: Bird, c: { x: number; y: number; z: number }, i: number, pace: number, r: number, flap: (t: number) => number) => {
        const o = i * 2.4 + c.x,
          t = T * pace * (1 + 0.12 * (i % 3)) + o,
          at = (u: number) => [c.x + Math.cos(u) * r * 1.6 + 6 * Math.sin(u * 2.3 + o), c.y + 9 * Math.sin(u * 1.3 + o) + i, c.z + Math.sin(u) * r];
        const p = at(t),
          q = at(t + 0.04);
        write(
          k,
          p[0],
          p[1],
          p[2],
          Math.atan2(q[0] - p[0], q[2] - p[2]),
          -Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])),
          -0.6 * Math.sin(t),
          1,
          flap(t),
          0,
          0,
        );
      };
    // Red-billed choughs soar over the cliffs all day, crag martins glide along the rock.
    if (hour > 6.8 && hour < 18) {
      const soar = (c: { x: number; y: number; z: number }) => {
        if (Math.hypot(c.x - P.x, c.z - P.z) < 420)
          for (let i = 0; i < 9; i++)
            ring('chough', { x: c.x, y: c.y + 6, z: c.z }, i, 0.17, 24 + 6 * Math.sin(i * 2.1), (t) =>
              Math.sin(t * 5 + i) > 0.35 ? 0.1 + 0.65 * Math.sin(T * 21 + i) : 0.16,
            );
      };
      for (const i of [2, 8]) {
        const c = this.cliff[i],
          q = this.out[i];
        if (c) soar({ x: c.x + q.x * 20, y: c.y, z: c.z + q.z * 20 });
      }
      if (this.steep) soar(this.steep);
    }
    if (!winter && hour > 6 && hour < 19)
      this.cliff.forEach((c, j) => {
        if (j % 3 === 1 && Math.hypot(c.x - P.x, c.z - P.z) < 260)
          for (let i = 0; i < 5; i++)
            ring('martin', { x: c.x, y: c.y - 8, z: c.z }, i, 0.34, 13 + 5 * Math.sin(i * 3.1), (t) =>
              Math.sin(t * 6 + i) > 0.5 ? 0.7 * Math.sin(T * 36 + i) : 0.1,
            );
      });
    // Swifts sweep along the cliff in the morning and evening of the warm months.
    if (!winter && ((hour > 5.4 && hour < 11) || (hour > 15.5 && hour < 19.3)))
      this.cliff.forEach((c, j) => {
        if (j % 3 !== 1 && Math.hypot(c.x - P.x, c.z - P.z) < 330)
          for (let i = 0; i < 6; i++)
            ring('swift', c, i, 0.44, 17 + 9 * Math.sin((i * 2.4 + c.x) * 3.1), (t) => (Math.sin(t * 7) > 0 ? 0.7 * Math.sin(T * 60 + i) : 0.12));
      });
    this.birds.n = n;
    const F = this.bA.array as Float32Array;
    let m = 0;
    for (const b of this.fl) {
      const t = T + b.ph * 7;
      let x = b.x,
        y = b.y,
        z = b.z,
        yaw = b.ph,
        flap = 0,
        s = 0.03;
      if (b.k === 0) {
        x += Math.sin(t * 0.7) * 1.1 + Math.sin(t * 1.9) * 0.3;
        z += Math.cos(t * 0.53) * 1.1;
        y += 0.55 + 0.25 * Math.sin(t * 2.3) + 0.12 * Math.sin(t * 5.1);
        yaw = t * 0.7;
        flap = 0.2 + 1.1 * Math.abs(Math.sin(t * 11));
        s = 0.028;
      } else if (b.k === 1) {
        const h = Math.floor(t * 0.6),
          u = Math.min(1, (t * 0.6 - h) * 4),
          r = (k: number) => Math.sin(k * 127.1 + b.ph) * 1.6,
          r2 = (k: number) => Math.cos(k * 311.7 + b.ph) * 1.6;
        x += r(h - 1) + (r(h) - r(h - 1)) * u;
        z += r2(h - 1) + (r2(h) - r2(h - 1)) * u;
        y += 0.7;
        yaw = Math.atan2(r(h) - r(h - 1), r2(h) - r2(h - 1));
        flap = 0.3 * Math.sin(t * 90);
        s = 0.05;
      } else if (b.k === 2) {
        x += Math.sin(t * 1.3) * 0.35;
        z += Math.cos(t * 1.7) * 0.35;
        y += 0.45 + 0.08 * Math.sin(t * 4);
        yaw = t;
        flap = Math.sin(t * 160);
        s = 0.013;
      } else if (b.k === 3) {
        const d = Math.hypot(P.x - b.x, P.z - b.z);
        if (d < 2.4) {
          b.x += ((b.x - P.x) / d) * dt * 2.5;
          b.z += ((b.z - P.z) / d) * dt * 2.5;
          b.ph = Math.atan2(b.x - P.x, b.z - P.z);
          b.y = w.floorAt(b.x, b.z, b.y);
        }
        s = 0.2;
      } else {
        const d = Math.hypot(P.x - b.x, P.z - b.z);
        if (d < 1.8) b.on = false;
        if (!b.on) continue;
        s = 0.075;
      }
      if (m >= NI) break;
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(s));
      _m.toArray(this.bugs.instanceMatrix.array, m * 16);
      F.set([b.k, flap, (b.ph * 7.3) % 1, 0], m * 4);
      m++;
    }
    this.bugs.count = m;
    this.bugs.visible = m > 0;
    if (m) this.bugs.instanceMatrix.needsUpdate = this.bA.needsUpdate = true;
  }
}
