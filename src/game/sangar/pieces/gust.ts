import * as THREE from 'three';
import type { Game, LoopHandle, V3 } from '../../../core/types';
import { once, puffTex, rod } from '../../life/things';
import type { Run } from '../../run';
import { DEEP, DYES, pole, strip } from './cloth';
import { BEAT, Clock, REST, type Beat } from './gust_clock';
/**
 * The wind of Herat for everybody at once: about 12 s strong, 5 s still (gust_clock.ts). One number moves the whole street: the weather's wind is set from it,
 * so awnings, washing, trees, people's clothes and the sound of the air rise and fall together. What shows it in every picture is its own: lines of dyed cloth across the street
 * and strips on poles that fly or hang, chaff and dust that stream through the air, and dust that rolls over the ground.
 * `still` is what the Teacher waits for. It is heard coming before the cloth moves, and it dies down for more than a second before it rests.
 */
const { sin, cos, min, max, hypot, random, exp, floor, PI } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  smooth = (x: number) => {
    const k = max(0, min(1, x));
    return k * k * (3 - 2 * k);
  };
const SEG = 7,
  MOST = 128,
  DUST = 14,
  BITS = 260,
  BOX = 19,
  TOP = 6.5,
  mod = (v: number) => ((v % (2 * BOX)) + 2 * BOX) % (2 * BOX);
const wood = pole,
  veil = once(() => new THREE.SpriteMaterial({ map: puffTex(), color: 0xc2aa80, transparent: true, depthWrite: false, opacity: 0 })),
  cord = once(() => new THREE.MeshBasicMaterial({ color: 0x2e261e })),
  chaff = once(() => new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
interface Strip {
  x: number;
  y: number;
  z: number;
  long: number;
  wide: number;
  seed: number;
  p: Float32Array;
  q: Float32Array;
  flap: number;
  /** how easily the wind lifts it */ light: number;
  /** the way of its width on the ground when it hangs from a line; without one it stands across the wind */ ax: number;
  az: number;
  line: boolean;
  /** its four corners now: at the line left and right, at its end right and left */ c: V3[];
}
interface Bit {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  v: number;
  l: number;
  w: number;
  a: number;
  ph: number;
  /** under the open sky, asked twice a second: none of it blows through a house */ out: number;
  ask: number;
}
export interface StripOpts {
  /** metres */ long?: number;
  wide?: number;
  /** which of the dyes */ dye?: number;
  /** a pole from the ground up to it; without one it is tied to what is there */ pole?: boolean;
}
/** Things a mission shows for the first time: drawn once while the game loads. */
export function gustKit(): THREE.Object3D[] {
  return [
    new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1), strip()),
    new THREE.Sprite(veil()),
    new THREE.Mesh(rod(0.03, 1, 6), wood()),
    new THREE.Mesh(rod(0.01, 1, 4), cord()),
    new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), chaff()),
  ];
}
export class Gust {
  clock: Clock;
  /** where it blows to, on the ground, length 1 */ dir = new THREE.Vector2(0.92, 0.39);
  /** false: the weather is left alone, as in a room */ rules = true;
  /** called when it falls still and when it comes back */ onRest: (() => void) | null = null;
  onBlow: (() => void) | null = null;
  private g: Game;
  private strips: Strip[] = [];
  private mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private uv: THREE.BufferAttribute;
  private fixed = new THREE.Group();
  private loops: LoopHandle[] = [];
  private heard = 0;
  private rested = false;
  private t = 0;
  private acc = 0;
  private veils: { o: THREE.Sprite; k: number }[] = [];
  private mats: THREE.SpriteMaterial[] = [];
  private bits: Bit[] = [];
  private air: THREE.Mesh;
  private bp: THREE.BufferAttribute;
  private bc: THREE.BufferAttribute;
  private shown = 0;
  constructor(
    private m: Run,
    o: { beat?: Beat; seed?: number; /** seconds it blows before the first rest */ first?: number } = {},
  ) {
    const g = (this.g = m.g);
    this.clock = new Clock(o.beat ?? BEAT, o.seed ?? 7, o.first ?? 7);
    const w = g.engine.uniforms.gWind.value as THREE.Vector2;
    if (w.length() > 0.05) this.dir.copy(w).normalize();
    const n = MOST * (SEG + 1) * 2,
      q = new THREE.BufferGeometry(),
      ix: number[] = [],
      col = new Float32Array(n * 3).fill(1);
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (let s = 0; s < MOST; s++)
      for (let i = 0; i < SEG; i++) {
        const a = (s * (SEG + 1) + i) * 2;
        ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    q.setAttribute('position', this.pos);
    q.setAttribute('normal', this.nor);
    q.setAttribute('uv', this.uv);
    q.setAttribute('color', new THREE.BufferAttribute(col, 3));
    q.setIndex(ix);
    q.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(q, strip());
    this.mesh.name = 'gust-cloth';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    g.scene.add(this.mesh, this.fixed);
    g.engine.adopt(this.mesh);
    for (let i = 0; i < DUST; i++) {
      const mt = veil().clone(),
        o = new THREE.Sprite(mt);
      o.visible = false;
      g.scene.add(o);
      this.mats.push(mt);
      this.veils.push({ o, k: i / DUST });
    }
    /* chaff and dust in the air round the camera: thin streaks that the gust drives along, motes that sink when it rests */ const bq =
        new THREE.BufferGeometry(),
      bi: number[] = [];
    this.bp = new THREE.BufferAttribute(new Float32Array(BITS * 12), 3);
    this.bc = new THREE.BufferAttribute(new Float32Array(BITS * 16), 4);
    for (let i = 0; i < BITS; i++) {
      bi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
      this.bits.push({
        x: (random() - 0.5) * 2 * BOX,
        y: 0.2 + random() * TOP,
        z: (random() - 0.5) * 2 * BOX,
        rx: 0,
        rz: 0,
        out: 0,
        ask: random() * 0.5,
        v: 0.6 + random() * 0.8,
        l: 0.3 + random() * 0.6,
        w: 0.014 + random() * 0.022,
        a: 0.5 + random() * 0.45,
        ph: random() * 6,
      });
    }
    bq.setAttribute('position', this.bp);
    bq.setAttribute('color', this.bc);
    bq.setIndex(bi);
    this.air = new THREE.Mesh(bq, chaff());
    this.air.name = 'gust-air';
    this.air.frustumCulled = false;
    this.air.renderOrder = 4;
    g.scene.add(this.air);
    this.loops = [g.audio.loop('gust', { vol: 0 }), g.audio.loop('dust_hiss', { vol: 0 })];
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
    /* the dust that runs over the ground follows the gust, the haze of the far air does not: set after the sky, just before drawing */ const drift = () => {
      if (this.rules) (g.engine.uniforms.gDrift.value as THREE.Vector4).w = 0.92 * smooth((this.clock.s - 0.15) / 0.6);
    };
    g.engine.before.push(drift);
    m.after(() => {
      const i = g.engine.before.indexOf(drift);
      if (i >= 0) g.engine.before.splice(i, 1);
    });
  }
  /** 0 still .. 1 full */ get s() {
    return this.clock.s;
  }
  /** it rests: cloth hangs, and a shot can be true */ get still() {
    return this.clock.s < REST;
  }
  private add(x: number, y: number, z: number, long: number, wide: number, dye: number, light: number, ax = 0, az = 0): Strip | null {
    if (this.strips.length >= MOST) return null;
    const n = this.strips.length,
      line = !!(ax || az),
      s: Strip = {
        x,
        y,
        z,
        long,
        wide,
        seed: n * 2.39,
        p: new Float32Array((SEG + 1) * 3),
        q: new Float32Array((SEG + 1) * 3),
        flap: 1 + random() * 2,
        light,
        ax,
        az,
        line,
        c: [V(), V(), V(), V()],
      };
    for (let i = 0; i <= SEG; i++) {
      s.p.set([x, y - (i / SEG) * long, z], i * 3);
      s.q.set([x, y - (i / SEG) * long, z], i * 3);
    }
    const c = new THREE.Color((line ? DEEP : DYES)[dye % DYES.length]),
      col = this.mesh.geometry.attributes.color as THREE.BufferAttribute,
      a = n * (SEG + 1) * 2;
    for (let i = 0; i <= SEG; i++) {
      const k = 0.8 + 0.2 * sin(i * 1.3 + n) - 0.1 * (i / SEG);
      col.setXYZ(a + i * 2, c.r * k, c.g * k, c.b * k);
      col.setXYZ(a + i * 2 + 1, c.r * k, c.g * k, c.b * k);
      this.uv.setXY(a + i * 2, ((i / SEG) * long) / 1.1, 0);
      this.uv.setXY(a + i * 2 + 1, ((i / SEG) * long) / 1.1, wide / 1.1);
    }
    col.needsUpdate = this.uv.needsUpdate = true;
    this.strips.push(s);
    this.mesh.geometry.setDrawRange(0, this.strips.length * SEG * 6);
    return s;
  }
  /** A strip of cloth tied at this point; y is metres above the ground. */
  strip(x: number, z: number, y = 4, o: StripOpts = {}) {
    const g = this.g,
      y0 = g.world.floorAt(x, z),
      n = this.strips.length;
    if (!this.add(x, y0 + y, z, o.long ?? 2.3 + ((n * 7) % 5) * 0.22, o.wide ?? 0.36, o.dye ?? n * 3, 1)) return;
    if (o.pole !== false) {
      const p = new THREE.Mesh(rod(0.034, y + 0.12, 6), wood());
      p.position.set(x, y0 + (y + 0.12) / 2, z);
      p.rotation.z = 0.03 * sin(n * 1.7);
      p.castShadow = true;
      this.fixed.add(p);
      g.engine.adopt(p);
    }
  }
  /** Strips on poles down both sides of a way, about every `every` metres; none inside a house. */
  line(way: [number, number][], side = 5, every = 14) {
    this.along(way, every, (x, z, nx, nz, k) => {
      const e = (k % 2 ? 1 : -1) * (side + (k % 3) * 0.4),
        px = x + nx * e,
        pz = z + nz * e;
      if (this.open(px, pz)) this.strip(px, pz, 3.7 + (k % 4) * 0.3);
    });
  }
  /** A line across the street between two poles, hung with lengths of dyed cloth as dyers dry them: the thing that shows the wind from anywhere in the street. Gives back the corners of each cloth, live, for whoever counts its shade. */
  rope(ax: number, az: number, bx: number, bz: number, o: { high?: number; dye?: number } = {}): V3[][] {
    const g = this.g,
      hi = o.high ?? 6.2,
      ya = g.world.floorAt(ax, az),
      yb = g.world.floorAt(bx, bz),
      l = hypot(bx - ax, bz - az) || 1,
      ux = (bx - ax) / l,
      uz = (bz - az) / l,
      sag = 0.03 * l,
      k0 = this.strips.length,
      dye = o.dye ?? floor(k0 / 3),
      out: V3[][] = [];
    for (const [x, y, z] of [
      [ax, ya, az],
      [bx, yb, bz],
    ]) {
      const p = new THREE.Mesh(rod(0.05, hi + 0.25, 7), wood());
      p.position.set(x, y + (hi + 0.25) / 2, z);
      p.rotation.z = 0.02 * sin(x);
      p.castShadow = true;
      this.fixed.add(p);
    }
    const at = (t: number, out = V()) => out.set(ax + (bx - ax) * t, ya + (yb - ya) * t + hi - 4 * sag * t * (1 - t), az + (bz - az) * t),
      c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(at(0), at(0.5).setY(at(0.5).y - sag), at(1)), 10, 0.014, 4), cord());
    this.fixed.add(c);
    g.engine.adopt(this.fixed);
    const n = max(1, floor((l - 1.6) / 2.05));
    for (let i = 0; i < n; i++) {
      const wide = 1.05 + ((i * 5 + k0) % 4) * 0.13,
        t = (0.8 + (i + 0.5) * ((l - 1.6) / n)) / l,
        p = at(t),
        s = this.add(p.x, p.y - 0.03, p.z, 1.7 + ((i * 7 + k0) % 5) * 0.2, wide, (i + k0) % 3 === 2 ? 3 : dye, 0.74, ux, uz);
      if (s) out.push(s.c);
    }
    return out;
  }
  /** Such lines across a way, about every `every` metres, from one side to the other; the poles stand `half` metres from its middle, nearer where a house is in the way. */
  span(way: [number, number][], half = 7.5, every = 19): V3[][] {
    const out: V3[][] = [];
    this.along(
      way,
      every,
      (x, z, nx, nz, k) => {
        const end = (e: number) => {
            for (let h = half; h > 3; h -= 0.7) if (this.open(x + nx * h * e, z + nz * h * e)) return h * e;
            return 0;
          },
          a = end(-1),
          b = end(1);
        if (a && b && b - a > 7) out.push(...this.rope(x + nx * a, z + nz * a, x + nx * b, z + nz * b, { dye: [1, 0, 2, 4][k % 4], high: 6 + (k % 3) * 0.3 }));
      },
      every * 0.5,
    );
    return out;
  }
  private along(way: [number, number][], every: number, f: (x: number, z: number, nx: number, nz: number, k: number) => void, first = every * 0.4) {
    let over = first,
      k = 0;
    for (let i = 0; i < way.length - 1; i++) {
      const [ax, az] = way[i],
        [bx, bz] = way[i + 1],
        l = hypot(bx - ax, bz - az) || 1;
      let d = over;
      for (; d < l; d += every, k++) f(ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l, -(bz - az) / l, (bx - ax) / l, k);
      over = d - l;
    }
  }
  /** Free ground under the open sky: no house, no roof, no awning with a body. */
  private open(x: number, z: number) {
    const w = this.g.world,
      h = w.heightAt(x, z);
    return w.floorAt(x, z) - h < 0.6 && !this.g.physics.raycast(V(x, h + 30, z), V(0, -1, 0), 28.6);
  }
  /** The wind at its word, for a scene: `phase` now, for so many seconds. */
  hold(phase: 'strong' | 'still', secs?: number) {
    this.clock.set(phase === 'still' ? 'fall' : 'rise');
    if (secs !== undefined) {
      const c = this.clock,
        beat = c.beat;
      c.beat = { ...beat, [phase]: [secs, secs] };
      const back = () => {
        if (c.phase === phase) {
          c.beat = beat;
          return true;
        }
        return false;
      };
      void this.m.until(back).catch(() => {});
    }
  }
  private update(dt: number) {
    const g = this.g,
      c = this.clock,
      was = c.resting;
    c.step(dt);
    this.t += dt;
    const s = c.s;
    if (c.resting !== was) (c.resting ? this.onRest : this.onBlow)?.();
    if (this.rules) {
      const a = g.sky.air.now;
      a.wind = 0.01 + 1.12 * s;
      a.dust = 0.15 + 0.07 * s;
    }
    /* the ear is ahead of the eye: it swells in the last second of a rest and falls with the cloth */ const want = max(s, c.coming * 0.55);
    this.heard += (want - this.heard) * (1 - exp(-(want > this.heard ? 5 : 3.2) * dt));
    this.loops[0].set({ vol: 0.06 + 1.25 * this.heard ** 1.4, rate: 0.9 + 0.18 * this.heard });
    this.loops[1].set({ vol: 0.55 * s * s });
    if (c.resting && !this.rested) {
      /* the last cloth settles */ const n = this.nearest();
      if (n) g.audio.play('cloth_big', { pos: V(n.x, n.y - 0.5, n.z), vol: 0.5, rate: 0.8 });
    }
    this.rested = c.resting;
    this.acc = min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 90) {
      this.acc -= 1 / 90;
      this.swing(1 / 90, s);
    }
    this.draw(s);
    this.dust(dt, s);
    this.chaff(dt, s);
    /* cloth near him cracks in the wind */ const n = this.nearest();
    if (n && s > 0.4 && (n.flap -= dt * (0.4 + s)) <= 0) {
      n.flap = 0.5 + random() * 1.6;
      g.audio.play(n.line ? 'cloth_big' : 'cloth', {
        pos: V(n.p[SEG * 3], n.p[SEG * 3 + 1], n.p[SEG * 3 + 2]),
        vol: 0.35 + 0.5 * s,
        rate: (n.line ? 0.95 : 1.05) + random() * 0.3,
      });
    }
  }
  private nearest() {
    const P = this.g.camera.position;
    let best: Strip | null = null,
      d = 26;
    for (const s of this.strips) {
      const l = hypot(s.x - P.x, s.y - P.y, s.z - P.z);
      if (l < d) {
        d = l;
        best = s;
      }
    }
    return best;
  }
  /** Each cloth is a chain of points down its middle: the wind drags it out, its weight pulls it down, and it never gets longer. */
  private swing(dt: number, s: number) {
    const t = this.t,
      dx = this.dir.x,
      dz = this.dir.y,
      P = this.g.camera.position;
    for (const r of this.strips) {
      if (hypot(r.x - P.x, r.z - P.z) > 150) continue;
      const p = r.p,
        q = r.q,
        l = r.long / SEG,
        e = r.seed,
        f0 = 30 * r.light;
      for (let i = 1; i <= SEG; i++) {
        const k = i * 3,
          f = i / SEG,
          w = s * (0.7 + 0.45 * sin(t * 2.3 + e + i * 0.5) + 0.25 * sin(t * 5.1 + e * 3)),
          side = s * 11 * r.light * f * sin(t * 9.5 - i * 1.15 + e),
          lift = s * (5 + 7 * f * sin(t * 7.3 - i * 0.9 + e * 2)) * r.light + 0.5 * sin(t * 1.3 + e + i),
          air = 0.35 * sin(t * 0.9 + e);
        const ax = dx * (f0 * w + air) - dz * side,
          ay = -9.2 + lift,
          az = dz * (f0 * w + air) + dx * side,
          vx = (p[k] - q[k]) * 0.965,
          vy = (p[k + 1] - q[k + 1]) * 0.965,
          vz = (p[k + 2] - q[k + 2]) * 0.965;
        q[k] = p[k];
        q[k + 1] = p[k + 1];
        q[k + 2] = p[k + 2];
        p[k] += vx + ax * dt * dt;
        p[k + 1] += vy + ay * dt * dt;
        p[k + 2] += vz + az * dt * dt;
      }
      p[0] = r.x;
      p[1] = r.y;
      p[2] = r.z;
      for (let n = 0; n < 4; n++)
        for (let i = 1; i <= SEG; i++) {
          const k = i * 3,
            j = k - 3,
            ex = p[k] - p[j],
            ey = p[k + 1] - p[j + 1],
            ez = p[k + 2] - p[j + 2],
            d = hypot(ex, ey, ez) || 1e-6,
            c = (d - l) / d,
            h = i === 1 ? 1 : 0.5;
          p[k] -= ex * c * h;
          p[k + 1] -= ey * c * h;
          p[k + 2] -= ez * c * h;
          if (i > 1) {
            p[j] += ex * c * 0.5;
            p[j + 1] += ey * c * 0.5;
            p[j + 2] += ez * c * 0.5;
          }
        }
    }
  }
  private draw(s: number) {
    const P = this.pos,
      N = this.nor,
      t = this.t,
      sx = -this.dir.y,
      sz = this.dir.x;
    this.strips.forEach((r, n) => {
      const p = r.p;
      for (let i = 0; i <= SEG; i++) {
        const a = max(0, i - 1) * 3,
          b = min(SEG, i + 1) * 3,
          k = i * 3;
        let tx = p[b] - p[a],
          ty = p[b + 1] - p[a + 1],
          tz = p[b + 2] - p[a + 2];
        const tl = hypot(tx, ty, tz) || 1;
        tx /= tl;
        ty /= tl;
        tz /= tl;
        /* its width lies along its line, or across its length and the wind; it twists a little as it flutters */ let wx = r.line ? r.ax : ty * sz,
          wy = r.line ? 0 : tz * sx - tx * sz,
          wz = r.line ? r.az : -ty * sx;
        const wl = hypot(wx, wy, wz);
        if (wl < 0.05) {
          wx = 0;
          wy = 1;
          wz = 0;
        } else {
          wx /= wl;
          wy /= wl;
          wz /= wl;
        }
        let nx = ty * wz - tz * wy,
          ny = tz * wx - tx * wz,
          nz = tx * wy - ty * wx;
        const nl = hypot(nx, ny, nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;
        const tw = (r.line ? 0.5 : 0.55) * s * sin(t * 8 + i * 1.2 + r.seed) * (i / SEG) + (r.line ? 0.06 : 0.25) * sin(r.seed + i * 0.7),
          ct = cos(tw),
          st = sin(tw),
          ux = wx * ct + nx * st,
          uy = wy * ct + ny * st,
          uz = wz * ct + nz * st;
        nx = nx * ct - wx * st;
        ny = ny * ct - wy * st;
        nz = nz * ct - wz * st;
        const h = r.wide * 0.5 * (r.line ? 1 - 0.06 * sin(i * 2.1 + r.seed) : i === 0 ? 0.35 : 1 - 0.25 * (i / SEG) ** 3),
          o = (n * (SEG + 1) + i) * 2;
        P.setXYZ(o, p[k] + ux * h, p[k + 1] + uy * h, p[k + 2] + uz * h);
        P.setXYZ(o + 1, p[k] - ux * h, p[k + 1] - uy * h, p[k + 2] - uz * h);
        N.setXYZ(o, nx, ny, nz);
        N.setXYZ(o + 1, nx, ny, nz);
      }
      if (r.line) {
        const h = r.wide * 0.5,
          e = SEG * 3;
        r.c[0].set(r.x + r.ax * h, r.y, r.z + r.az * h);
        r.c[1].set(r.x - r.ax * h, r.y, r.z - r.az * h);
        r.c[2].set(p[e] - r.ax * h, p[e + 1], p[e + 2] - r.az * h);
        r.c[3].set(p[e] + r.ax * h, p[e + 1], p[e + 2] + r.az * h);
      }
    });
    P.needsUpdate = N.needsUpdate = true;
  }
  /** Low swathes of dust that the gust rolls down the street past him. */
  private dust(dt: number, s: number) {
    const g = this.g,
      c = g.camera.position,
      dx = this.dir.x,
      dz = this.dir.y;
    this.veils.forEach((v, i) => {
      const o = v.o;
      if (!o.visible) {
        if (s < 0.35 || random() > dt * 2.2 * s) return;
        const back = 14 + random() * 22,
          off = (random() - 0.5) * 34;
        o.position.set(c.x - dx * back - dz * off, 0, c.z - dz * back + dx * off);
        if (g.world.floorAt(o.position.x, o.position.z) - g.world.heightAt(o.position.x, o.position.z) > 0.5) return;
        o.visible = true;
        v.k = 0;
        o.scale.set(7 + random() * 8, 1.6 + random() * 1.7, 1);
      }
      v.k += dt / 4.4;
      const sp = (8 + 2.5 * sin(i * 2.1)) * (0.3 + 0.7 * s) * dt;
      o.position.x += dx * sp;
      o.position.z += dz * sp;
      o.position.y = g.world.heightAt(o.position.x, o.position.z) + 0.55 + 0.3 * sin(i + v.k * 3);
      this.mats[i].opacity = 0.4 * sin(PI * min(1, v.k)) * min(1, s * 1.6 + 0.12);
      if (v.k >= 1) o.visible = false;
    });
  }
  /** Chaff in the air: each bit a thin streak along its way, turned to the camera. In a rest they slow, sink and fade. */
  private chaff(dt: number, s: number) {
    const g = this.g,
      C = g.camera.position,
      dx = this.dir.x,
      dz = this.dir.y,
      P = this.bp,
      K = this.bc,
      base = g.world.heightAt(C.x, C.z),
      k = smooth((s - 0.08) / 0.5),
      t = this.t;
    this.shown += (k - this.shown) * (1 - exp(-(k > this.shown ? 4 : 1.6) * dt));
    const A = this.shown,
      day = 0.12 + 0.88 * smooth(g.sky.sunDir.y / 0.25);
    this.air.visible = A > 0.01;
    if (!this.air.visible) return;
    this.bits.forEach((b, i) => {
      const sp = (9.5 * b.v + 3) * s + 0.12,
        vy = 0.9 * s * sin(t * 2.1 + b.ph) * b.v - 0.35 * (1 - s),
        wob = 1.4 * s * sin(t * 1.3 + b.ph * 2);
      b.x += (dx * sp - dz * wob) * dt;
      b.z += (dz * sp + dx * wob) * dt;
      b.y = max(0.1, min(TOP, b.y + vy * dt));
      /* the same bits again and again in a box that goes with the camera; one that comes in on the far side is a new one */ const rx =
          mod(b.x - C.x + BOX) - BOX,
        rz = mod(b.z - C.z + BOX) - BOX;
      if (Math.abs(rx - b.rx) > BOX || Math.abs(rz - b.rz) > BOX) b.y = 0.15 + random() ** 1.6 * TOP;
      b.rx = rx;
      b.rz = rz;
      const x = C.x + rx,
        z = C.z + rz;
      if ((b.ask -= dt) <= 0) {
        b.ask = 0.5;
        b.out = +this.open(x, z);
      }
      const y = base + b.y,
        l = b.l * (0.12 + 0.88 * s) * 0.5,
        hx = dx * l,
        hy = (vy / (sp + 0.5)) * l,
        hz = dz * l;
      /* its width stands across its way and the line to the camera */ const ex = C.x - x,
        ey = C.y - y,
        ez = C.z - z;
      let sx = hy * ez - hz * ey,
        sy = hz * ex - hx * ez,
        sz = hx * ey - hy * ex;
      const sl = hypot(sx, sy, sz) || 1,
        w = b.w / sl;
      sx *= w;
      sy *= w;
      sz *= w;
      const o = i * 4,
        far = hypot(ex, ez),
        a = A * b.out * b.a * smooth((hypot(ex, ey, ez) - 1.5) / 5) * (1 - smooth((far - BOX * 0.72) / (BOX * 0.28)));
      P.setXYZ(o, x - hx + sx, y - hy + sy, z - hz + sz);
      P.setXYZ(o + 1, x - hx - sx, y - hy - sy, z - hz - sz);
      P.setXYZ(o + 2, x + hx + sx, y + hy + sy, z + hz + sz);
      P.setXYZ(o + 3, x + hx - sx, y + hy - sy, z + hz - sz);
      for (let j = 0; j < 4; j++) K.setXYZW(o + j, 0.8 * day, 0.72 * day, 0.56 * day, j < 2 ? 0 : a * 0.8);
    });
    P.needsUpdate = K.needsUpdate = true;
  }
  private end() {
    for (const l of this.loops) l.stop(0.6);
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.air.removeFromParent();
    this.air.geometry.dispose();
    this.fixed.removeFromParent();
    for (const p of this.fixed.children) (p as THREE.Mesh).geometry.dispose();
    this.veils.forEach((v, i) => {
      v.o.removeFromParent();
      this.mats[i].dispose();
    });
  }
}
