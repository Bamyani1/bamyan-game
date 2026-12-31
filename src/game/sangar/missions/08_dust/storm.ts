import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { elements } from '../../../../combat/elements';
import type { LoopHandle, V3, Vehicle } from '../../../../core/types';
import { onRoad } from '../../../kit';
import { mats, mesh, once, Puffs, puffTex, rod } from '../../../life/things';
import type { Run } from '../../../run';
import { LOST, METER } from './words';
const { sin, cos, min, max, exp, random, hypot } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (x: number) => min(1, max(0, x));
/** What the weather 'dust' takes from the sight by itself, see murk() in world/sky.ts. */ const OWN = 75;
/** Where the wind blows to. */ const WIND = [0.94, -0.34];
export const veil = once(() => new THREE.SpriteMaterial({ map: puffTex(), color: 0xb79f7c, transparent: true, depthWrite: false, opacity: 0.3 }));
/** The dust comes in waves. Thick it hides everybody; before it gets thin the wind drops, and there are some seconds to sit down. */
export class Storm {
  /** 1 thick, 0 clear */ air = 1;
  /** how far one sees now, metres */ sight = 30;
  private want = 1;
  private t = 0;
  private at: 'still' | 'thick' | 'drops' | 'thin' | 'end' = 'still';
  private span: [number, number, number] = [30, 4, 8];
  private loops: LoopHandle[];
  private clock = 0;
  onDrop: () => void = () => {};
  onThick: () => void = () => {};
  /** seconds of the last wave */ private last = [0, 0];
  private veils: THREE.Sprite[] = [];
  constructor(private m: Run) {
    const g = m.g;
    for (let i = 0; i < 9; i++) {
      const v = new THREE.Sprite(veil());
      v.scale.set(7 + random() * 5, 2.4 + random() * 2, 1);
      this.fly(v, random());
      g.scene.add(v);
      g.engine.adopt(v);
      this.veils.push(v);
      m.after(() => v.removeFromParent());
    }
    this.loops = [g.audio.loop('gust', { vol: 0 }), g.audio.loop('dust_hiss', { vol: 0 })];
    elements(g).gust = () => this.gust * Math.min(1, this.air * 3);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      elements(g).gust = null;
      g.sky.dense = 0;
      for (const l of this.loops) l.stop(0.5);
    });
  }
  /** It blows evenly, `air` thick. */
  steady(air = 1) {
    this.at = 'still';
    this.want = air;
  }
  /** Seconds of thick dust, of warning, of thin air, again and again. */
  waves(thick: number, warn: number, thin: number, first = thick) {
    this.span = [thick, warn, thin];
    if (this.at === 'thick' || this.at === 'drops' || this.at === 'thin') return;
    this.at = 'thick';
    this.want = 1;
    this.t = first;
  }
  /** From now on it only gets less, and after `secs` the sky is blue. */
  end(secs: number) {
    this.at = 'end';
    this.last = [secs, secs];
  }
  /** It blows away for good, under a fair sky, and the whole valley is there again. */
  clear() {
    this.steady(0);
    this.own = 0;
    this.m.g.sky.scene({ season: 'autumn', weather: 'fair' });
  }
  private own = OWN;
  now(air: number) {
    this.air = this.want = air;
  }
  get left() {
    return this.at === 'end' ? max(0, this.last[0]) : 1e9;
  }
  get thin() {
    return this.air < 0.36;
  }
  get dropping() {
    return this.at === 'drops';
  }
  get rolling() {
    return this.at !== 'still' && this.at !== 'end';
  }
  private update(dt: number) {
    this.clock += dt;
    if (this.rolling && (this.t -= dt) <= 0) {
      if (this.at === 'thick') {
        this.at = 'drops';
        this.t = this.span[1];
        this.want = 0.5;
        this.onDrop();
      } else if (this.at === 'drops') {
        this.at = 'thin';
        this.t = this.span[2];
        this.want = 0.08;
      } else {
        this.at = 'thick';
        this.t = this.span[0];
        this.want = 1;
        this.onThick();
      }
    }
    if (this.at === 'end') {
      this.last[0] -= dt;
      const k = clamp(this.last[0] / this.last[1]);
      this.want = 0.02 + 0.98 * Math.sqrt(k);
    }
    this.air += (this.want - this.air) * (1 - exp(-(this.want > this.air ? 0.9 : 0.75) * dt));
    const w = this.gust;
    this.sight = 27 + 9 * (1 - w) * this.air + 260 * (1 - this.air) ** 2.2 + (this.own ? 0 : 6000 * (1 - this.air) ** 14);
    this.m.g.sky.dense = max(0, 50000 / this.sight - this.own);
    this.drift(dt);
    this.loops[0].set({ vol: 0.12 + 0.6 * this.air * (0.6 + 0.4 * w) });
    this.loops[1].set({ vol: 0.5 * this.air * (0.4 + 0.6 * w) });
  }
  /** Low swathes of dust that the wind drives past, across the way to the cliff. */
  private fly(v: THREE.Sprite, on = 0) {
    const c = this.m.g.camera.position,
      w = 26 * (1 - on) - 6,
      s = random() * 24 - 8;
    v.position.set(c.x - w * WIND[0] - s * WIND[1], 0, c.z - w * WIND[1] + s * WIND[0]);
    v.position.y = this.m.g.world.heightAt(v.position.x, v.position.z) + 0.5 + random() * 1.3;
  }
  private drift(dt: number) {
    const c = this.m.g.camera.position,
      k = (3 + 7 * this.gust) * dt;
    veil().opacity = 0.34 * this.air;
    for (const v of this.veils) {
      v.visible = this.air > 0.15;
      v.position.x += WIND[0] * k;
      v.position.z += WIND[1] * k;
      if ((v.position.x - c.x) * WIND[0] + (v.position.z - c.z) * WIND[1] > 14 || hypot(v.position.x - c.x, v.position.z - c.z) > 34) this.fly(v);
    }
  }
  /** 0..1 how hard it blows just now */
  get gust() {
    const t = this.clock;
    return clamp(0.5 + 0.3 * sin(t * 0.9) + 0.25 * sin(t * 0.37 + 1)) * (0.25 + 0.75 * this.air);
  }
}
const stones = once(() => {
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 22; i++) {
    const g = new THREE.IcosahedronGeometry(1, 1),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = 0.86 + 0.14 * sin(p.getX(k) * 5 + p.getY(k) * 7 + i);
      p.setXYZ(k, p.getX(k) * u, p.getY(k) * u, p.getZ(k) * u);
    }
    const row = i < 11 ? 0 : i < 18 ? 1 : 2,
      a = i * 2.4,
      q = [0.6, 0.36, 0.12][row] * (0.7 + 0.5 * r()),
      k = 0.2 + r() * 0.1;
    g.scale(k * 1.25, k * 0.8, k);
    g.rotateY(r() * 6);
    g.translate(cos(a) * q, 0.12 + row * 0.25, sin(a) * q);
    l.push(g);
  }
  const G = mergeGeometries(l)!;
  G.computeVertexNormals();
  return G;
});
const can = once(() =>
  mergeGeometries([
    new THREE.CylinderGeometry(0.055, 0.055, 0.15, 12, 1, true).translate(0, -0.24, 0),
    new THREE.CylinderGeometry(0.055, 0.055, 0.004, 12).translate(0, -0.166, 0),
    new THREE.CylinderGeometry(0.003, 0.003, 0.17, 4).translate(0, -0.08, 0),
  ])!,
);
/** One pole: a heap of stones, a stick with a cross bar, three empty tins on strings. */
export function pole() {
  const o = new THREE.Group(),
    M = mats();
  mesh(stones(), M.stone, 0, 0, 0, o);
  mesh(rod(0.03, 2.7, 8), M.wood, 0, 1.35, 0, o);
  mesh(rod(0.02, 0.8, 8), M.wood, 0, 2.5, 0, o).rotation.z = Math.PI / 2;
  for (const x of [-0.34, 0, 0.34]) {
    const c = mesh(can(), M.steel, x, 2.49, 0.02, o);
    c.name = 'tin';
  }
  return o;
}
/** The poles on the way. The next one is heard: its tins knock together in every gust. */
export class Poles {
  list: { o: THREE.Object3D; p: V3; tins: THREE.Object3D[] }[] = [];
  /** the one to go to, -1 none */ next = -1;
  private t = 0;
  private knock = 1;
  constructor(m: Run, at: readonly (readonly [number, number])[], storm: Storm) {
    const g = m.g;
    at.forEach(([x, z], i) => {
      const o = pole(),
        y = g.world.floorAt(x, z);
      o.position.set(x, y - 0.03, z);
      o.rotation.y = i * 1.3 + 0.4;
      g.scene.add(o);
      g.engine.adopt(o);
      const c = g.physics.staticBox(x, y + 0.4, z, 0.5, 0.45, 0.5, 0);
      m.after(() => {
        o.removeFromParent();
        g.physics.world.removeCollider(c, false);
      });
      this.list.push({ o, p: V(x, y, z), tins: o.children.filter((q) => q.name === 'tin') });
    });
    m.each((dt) => {
      this.t += dt;
      const w = storm.gust;
      for (const q of this.list)
        q.tins.forEach((c, i) => {
          c.rotation.x = sin(this.t * (5.1 + i * 0.7) + q.p.x) * 0.5 * w + 0.35 * w;
          c.rotation.z = sin(this.t * (6.3 - i * 0.9) + i * 2) * 0.4 * w;
        });
      const q = this.list[this.next];
      if (q && (this.knock -= dt) < 0) {
        this.knock = 0.35 + random() * (1.7 - w);
        g.audio.play('tin_blow', { pos: this.top(this.next, 2.3), vol: 0.5 + 0.4 * w, rate: 1.5 + random() * 0.35 });
      }
    }, true);
  }
  /** Where the rope is tied. */
  top(i: number, h = 1.0) {
    const p = this.list[i].p;
    return V(p.x, p.y + h, p.z);
  }
}
/** The gun on the hill. It only sees who stands while the air is thin: first a shot into the ground, then no second warning. */
export class Gun {
  seen = 0;
  shots = 0;
  private puff = new Puffs(9, 0xb9a07a, 3.4, 2.6, 1.7, 0.75);
  private burst = 0;
  private warned = false;
  onShot: () => void = () => {};
  constructor(
    private m: Run,
    private storm: Storm,
    private hill: [number, number],
  ) {
    const g = m.g;
    g.scene.add(this.puff.o);
    g.engine.adopt(this.puff.o);
    m.after(() => this.puff.o.removeFromParent());
    m.each((dt) => {
      this.burst -= dt;
      this.puff.update(dt, this.burst > 0, 2.2);
    }, true);
  }
  /** `who`: somebody who stands in the open, or nobody. */
  watch(dt: number, who: V3 | null) {
    const m = this.m,
      g = m.g;
    this.seen = clamp(this.seen + (who && this.storm.thin ? dt / 4.2 : -dt / 5));
    if (this.seen < 0.05) this.warned = false;
    if (who && this.seen > 0.4 && !this.warned) {
      this.warned = true;
      this.shoot(who);
      this.onShot();
    }
    if (this.seen >= 1 && !m.over) {
      this.shoot(g.player.position);
      m.fail(...LOST.gun);
    }
    const s = this.storm;
    g.ui.meter(this.seen > 0.04 ? METER.seen : s.rolling ? METER.dust : null, this.seen > 0.04 ? this.seen : s.air);
  }
  shoot(at: V3) {
    const g = this.m.g,
      W = g.world,
      [hx, hz] = this.hill,
      d = hypot(hx - at.x, hz - at.z),
      x = at.x + ((hx - at.x) / d) * 11 + 4,
      z = at.z + ((hz - at.z) / d) * 11;
    this.shots++;
    const p = V(x, W.floorAt(x, z), z);
    this.puff.o.position.copy(p);
    this.burst = 1.2;
    g.audio.play('blast_small', { pos: p, vol: 1 });
    g.audio.play('bullet_earth', { pos: p, vol: 1, rate: 0.7 });
    g.audio.play('blast_far', { pos: V(hx, W.heightAt(hx, hz) + 2, hz), vol: 1 });
    (g.player.camera as unknown as { shake(a: number, t: number): void }).shake(0.35, 0.4);
  }
}
/** Trucks that come along the road every now and then. One hears them long before one sees them. */
export class Trucks {
  car: Vehicle | null = null;
  private t: number;
  private no = 0;
  private way: [number, number][] = [];
  onCome: () => void = () => {};
  onPast: () => void = () => {};
  private told = 0;
  off = false;
  constructor(
    private m: Run,
    private cross: [number, number],
    private every: number,
    first: number,
  ) {
    this.t = first;
    const g = m.g,
      r = onRoad(g, cross[0], cross[1], 5),
      go = (s: number) => {
        const o: [number, number][] = [];
        let x = r.x,
          z = r.z,
          y = r.yaw + (s < 0 ? Math.PI : 0);
        for (let i = 0; i < 12; i++) {
          const q = onRoad(g, x + sin(y) * 14, z + cos(y) * 14, 5);
          y = Math.cos(q.yaw - y) < 0 ? q.yaw + Math.PI : q.yaw;
          x = q.x;
          z = q.z;
          o.push([x, z]);
        }
        return o;
      };
    this.way = [...go(-1).reverse(), [r.x, r.z], ...go(1)];
    m.each((dt) => this.update(dt), true);
  }
  /** metres to the crossing; less than nothing when it is past */
  get far() {
    const v = this.car;
    if (!v) return 1e9;
    const [x, z] = this.cross,
      d = hypot(v.position.x - x, v.position.z - z);
    return (x - v.position.x) * sin(v.yaw) + (z - v.position.z) * cos(v.yaw) > -3 ? d : -d;
  }
  /** It is so near that nobody may be on the road. */ get near() {
    const d = this.far;
    return d > 0 && d < 88;
  }
  private update(dt: number) {
    const m = this.m;
    if (!this.car) {
      if (!this.off && (this.t -= dt) <= 0) this.start();
      return;
    }
    const d = this.far;
    if (this.told === 0 && d > 0 && d < 95) {
      this.told = 1;
      this.onCome();
    }
    if (this.told === 1 && d < -14) {
      this.told = 2;
      this.onPast();
    }
    if (d < -120) {
      m.cars.delete(this.car.id);
      this.car.remove();
      this.car = null;
      this.t = this.every * (0.85 + random() * 0.3);
    }
  }
  private start() {
    const k = this.no++,
      w = k % 2 ? [...this.way].reverse() : this.way,
      [a, b] = w;
    this.told = 0;
    const v = (this.car = this.m.car(
      'storm-truck' + k,
      k % 3 === 1 ? 'hilux' : 'truck',
      { x: a[0], z: a[1], y: this.m.g.world.heightAt(a[0], a[1]), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) },
      { locked: true },
    ));
    (v as unknown as { beam: boolean }).beam = true;
    v.setAi({ mode: 'path', points: w.slice(1), speed: 9 });
  }
}
