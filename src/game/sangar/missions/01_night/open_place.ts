import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import * as THREE from 'three';
import { SOLID } from '../../../../core/physics';
import { Glow, glowSample, TONES } from '../../glow';
import { flat, V } from '../../noise';
import type { LoopHandle, V3, Vehicle } from '../../../../core/types';
import { radio } from '../../props';
import { LAMP as LIGHT } from './place';
/** The lamp stands on the deck, back from the parapet, so that the water beside the bridge lies in its shadow (`near` metres). It sweeps the shallows and the bank before the houses, then rests a while on the road (`away`): the moment to go, on both ways. */
export const LAMP = { ...LIGHT, x: -262.8, z: -82.9, base: 1.98, reach: 62, near: 7.5, away: 5 };
/** Round the houses to the corner at the main road, and behind the big house to the bank: a mark never stands behind a wall. */
export const TO_NOOK = [
    { x: -349, z: -184 },
    { x: -341, z: -166.5 },
    { x: -320.5, z: -162.5 },
  ],
  TO_BANK = [
    { x: -274, z: -164.5 },
    { x: -244, z: -160 },
    { x: -226, z: -143 },
    { x: -226.5, z: -135 },
    { x: -229, z: -127.5 },
  ];
/** Under the bridge: in from the bank, the water beside the pillar, where he waits for the light, the dark corner behind the houses, and round the last one. */
export const IN = { x: -269, z: -90 },
  PILLAR = { x: -265.4, z: -87.6 },
  LEAVE = { x: -259.6, z: -85.2 },
  OVER = { x: -231, z: -105 },
  ROUND = { x: -230, z: -113.4 };
/** The two men: one end of the bridge, and the parapet above the water. `look`: where he looks when he stands there, `rest`: for how many seconds. */
export const MEN: { x: number; z: number; look: { x: number; z: number }; rest: number }[][] = [
  [
    { x: -274.9, z: -88.9, look: { x: -270, z: -98 }, rest: 3.5 },
    { x: -268.1, z: -86.7, look: { x: -250, z: -96 }, rest: 7 },
  ],
  [
    { x: -249, z: -81, look: { x: -238, z: -72 }, rest: 4 },
    { x: -260.8, z: -84.5, look: { x: -255, z: -104 }, rest: 5 },
  ],
];
/** Has he the deck over his head? */
export const under = (m: Run) => {
  const p = m.g.player.position;
  return Math.hypot(p.x + 266, p.z + 82) < 14 && m.g.world.floorAt(p.x, p.z) > p.y + 0.9;
};
/** What the bridge has below its deck: a pillar nobody walks through, and drops that fall from the edge into the water. */
export class Below {
  private glow: Glow;
  private drops: { p: V3; t: number; every: number; fell: boolean }[] = [];
  constructor(private m: Run) {
    const g = m.g,
      b = g.world.bridges.find((q) => flat(q, LAMP) < 12);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
    if (!b) return;
    const wall = g.physics.staticBox(b.x, b.y - 2.4, b.z, b.w / 2 - 0.3, 1.3, 0.55, b.yaw);
    m.after(() => g.physics.world.removeCollider(wall, true));
    const s = Math.sin(b.yaw),
      c = Math.cos(b.yaw);
    for (const [x, z] of DRIPS)
      this.drops.push({ p: V(b.x + c * x + s * z, b.y - 1.1, b.z - s * x + c * z), t: Math.abs(x * z) % 2, every: 1.7 + (Math.abs(x + z) % 1.9), fell: false });
    m.each((dt) => this.update(dt), true);
  }
  private update(dt: number) {
    const g = this.m.g,
      l = this.glow,
      near = flat(g.player.position, LAMP) < 22;
    l.begin();
    if (near)
      for (const d of this.drops) {
        d.t += dt;
        if (d.t > d.every) {
          d.t = 0;
          d.fell = false;
        }
        const y = g.world.heightAt(d.p.x, d.p.z) + WATER,
          fall = Math.sqrt((d.p.y - y) / 4.9);
        if (d.t < fall) {
          const h = d.p.y - 4.9 * d.t * d.t;
          l.streak(V(d.p.x, h, d.p.z), V(d.p.x, h + 0.05 + d.t * 0.16, d.p.z), 0.005, TONES.beam, 0.35);
        } else if (!d.fell) {
          d.fell = true;
          g.audio.play('step_water', { pos: V(d.p.x, y, d.p.z), vol: 0.16, rate: 1.9 + Math.random() * 0.5 });
        }
      }
    l.end();
  }
}
/** Metres of water over its bed there; and where it drips, from the middle of the bridge. */
const WATER = 0.25,
  DRIPS = [
    [-7.3, 4.2],
    [-7.6, 1.6],
    [-6.7, -1.9],
    [-7.7, -3.4],
    [-5.9, 2.7],
    [-7.2, -5.6],
  ];
/** The quarters of the valley, from the furthest to the nearest: middle, half the width and depth, how many lamps. */
const QUARTERS: [number, number, number, number, number][] = [
  [140, -205, 120, 55, 50],
  [-60, -165, 90, 60, 60],
  [-150, 150, 130, 70, 44],
  [-230, -40, 120, 60, 44],
  [-400, -330, 90, 110, 46],
];
/** The road from the high plain in the south down into the valley, over the bridge and into the bazaar. */
const DOWNHILL: [number, number][] = [
  [-271, 203],
  [-264, 158],
  [-257, 128],
  [-228, 94],
  [-205, 74],
  [-193, 48],
  [-196, 18],
  [-225, 8],
  [-265, 8],
  [-292, -15],
  [-296, -45],
  [-278, -78],
  [-232, -76],
  [-157, -129],
  [-69, -190],
  [20, -209],
];
/** The lights of the whole valley as he sees them from his yard: they go out quarter by quarter, and then theirs come down from the plain in the south. Small points of light, no cars. */
export class Valley {
  private glow: Glow;
  private spots: { p: ReturnType<typeof V>; q: number; k: number; off: number }[] = [];
  private road: [number, number, number][] = [];
  private t = 0;
  private outs = 0;
  /** metres the first pair of headlights has come, or none yet */ private come = -1;
  /** 0..1, all of it */ k = 1;
  constructor(private m: Run) {
    const g = m.g;
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    QUARTERS.forEach(([x, z, w, d, n], q) => {
      for (let i = 0; i < n; i++) {
        const X = x + (r() * 2 - 1) * w,
          Z = z + (r() * 2 - 1) * d;
        this.spots.push({ p: V(X, g.world.heightAt(X, Z) + 2.5 + r() * 3, Z), q, k: 0.5 + r() * 0.5, off: r() * 0.7 });
      }
    });
    const line = DOWNHILL;
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x1, z1] = line[i],
        n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let j = 0; j < n; j++) this.road.push([x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n, Math.atan2(x1 - x0, z1 - z0)]);
    }
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.clear());
  }
  private gone = false;
  clear() {
    if (this.gone) return;
    this.gone = true;
    this.glow.mesh.removeFromParent();
    this.glow.mesh.geometry.dispose();
  }
  /** The next quarter goes dark. */
  out() {
    this.outs++;
    this.t = 0;
    this.m.g.sky.power = [1, 0.62, 0.42, 0.26, 0.12, 0][Math.min(5, this.outs)];
  }
  /** Their headlights come over the edge into the dark valley. */
  start(from = 0) {
    this.come = from;
  }
  private update(dt: number) {
    if (this.gone) return;
    const l = this.glow,
      c = this.m.g.camera.position;
    this.t += dt;
    if (this.come >= 0) this.come += dt * 24;
    l.begin();
    if (this.k > 0.01) {
      for (const s of this.spots) {
        if (s.q < this.outs - 1 || (s.q === this.outs - 1 && this.t > s.off)) continue;
        const d = flat(s.p, c);
        l.flash(s.p, 0.35 + d * 0.0013, TONES.lamp, s.k * this.k);
        l.flash(s.p, 1.4 + d * 0.007, TONES.lamp, 0.12 * s.k * this.k);
      }
      if (this.come >= 0)
        for (let i = 0; i < 14; i++) {
          const q = this.road[Math.floor((this.come - i * 21) / 2)];
          if (!q) continue;
          const y = this.m.g.world.heightAt(q[0], q[1]) + 1.1,
            p = V(q[0], y, q[1]),
            d = flat(p, c);
          l.field(q[0], q[1], q[2], 0.4, 26, TONES.beam, 0.5 * this.k, true);
          for (const w of [-1, 1]) {
            const u = V(q[0] + Math.cos(q[2]) * w, y, q[1] - Math.sin(q[2]) * w);
            l.cone(u, q[2], 0.03, 18, 0.2, TONES.beam, 0.12 * this.k);
            l.flash(u, 0.3 + d * 0.0019, TONES.beam, 1.6 * this.k);
          }
          l.flash(p, 1.5 + d * 0.008, TONES.beam, 0.16 * this.k);
        }
    }
    l.end();
  }
}
const COLS = 12,
  ROWS = 5;
/** Headlights on the walls of the houses: they run over them while a truck comes by. */
export class Wash {
  private mesh: THREE.Mesh;
  private pos = new Float32Array(2 * (COLS + 1) * (ROWS + 1) * 3);
  private col = new Float32Array(this.pos.length);
  constructor(private m: Run) {
    const g = m.g,
      q = new THREE.BufferGeometry();
    for (const [n, a] of [
      ['position', this.pos],
      ['color', this.col],
    ] as const)
      q.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
    q.setIndex([]);
    this.mesh = new THREE.Mesh(q, glowSample().material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.name = 'sangar-wash';
    g.scene.add(this.mesh);
    g.engine.adopt(this.mesh);
    m.after(() => {
      this.mesh.removeFromParent();
      q.dispose();
    }, true);
  }
  /** The two nearest that still come towards him. */
  update(cars: Vehicle[]) {
    const g = this.m.g,
      P = g.player.position,
      ix: number[] = [],
      d = V(),
      o = V(),
      W = COLS + 1,
      list = cars
        .filter((c) => flat(c.position, P) < 75)
        .sort((a, b) => flat(a.position, P) - flat(b.position, P))
        .slice(0, 2);
    list.forEach((c, n) => {
      const v0 = n * W * (ROWS + 1),
        far: number[] = [];
      o.set(c.position.x + Math.sin(c.yaw) * 3.4, c.position.y + 0.9, c.position.z + Math.cos(c.yaw) * 3.4);
      for (let j = 0; j <= ROWS; j++)
        for (let i = 0; i <= COLS; i++) {
          const u = (i / COLS) * 2 - 1,
            v = j / ROWS,
            a = c.yaw + u * 0.45,
            e = -0.02 + v * 0.2,
            k = (v0 + j * W + i) * 3;
          d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
          const h = g.physics.raycast(o, d, 55, SOLID),
            wall = !!h && Math.abs(h.normal.y) < 0.6;
          far.push(wall ? h.dist : -1);
          if (wall) h.point.addScaledVector(h.normal, 0.03).toArray(this.pos, k);
          const b = wall ? (0.5 * (1 - u * u) * (1 - v) ** 1.2) / (1 + h.dist / 22) : 0;
          TONES.beam.forEach((t, q) => (this.col[k + q] = t * b));
        }
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < COLS; i++) {
          const q = [j * W + i, j * W + i + 1, (j + 1) * W + i, (j + 1) * W + i + 1],
            l = q.map((k) => far[k]);
          if (Math.min(...l) < 0 || Math.max(...l) - Math.min(...l) > 3.5) continue;
          ix.push(v0 + q[0], v0 + q[1], v0 + q[2], v0 + q[1], v0 + q[3], v0 + q[2]);
        }
    });
    const q = this.mesh.geometry;
    q.setIndex(ix);
    q.attributes.position.needsUpdate = q.attributes.color.needsUpdate = true;
    this.mesh.visible = ix.length > 0;
  }
}
/** The small radio by the lamp plays until the voice comes. */
export class YardRadio {
  private el: LoopHandle | null;
  constructor(
    private m: Run,
    public p: V3,
  ) {
    const g = m.g,
      o = radio(),
      l = lamp(true);
    o.scale.setScalar(1.7);
    o.position.copy(p);
    l.position.copy(p).add(V(0.45, 0, 0.12));
    for (const q of [o, l]) {
      g.scene.add(q);
      g.engine.adopt(q);
      m.after(() => q.removeFromParent());
    }
    this.el = g.audio.loop('radio_small', { pos: p });
    m.after(() => this.stop(false));
  }
  /** It breaks off in the middle of a note. */
  stop(heard = true) {
    this.el?.stop(0.01);
    this.el = null;
    if (heard) this.m.g.audio.play('radio_small_off', { pos: this.p, vol: 1 });
  }
}
