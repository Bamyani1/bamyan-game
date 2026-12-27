import { lamp } from '../../../kit';
import type { Run } from '../../../run';
import * as THREE from 'three';
import { SOLID } from '../../../../core/physics';
import { Glow, glowSample, TONES } from '../../glow';
import { flat, V } from '../../noise';
import { passes } from '../../../../actors/hide';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { LoopHandle, V3, Vehicle } from '../../../../core/types';
import { radio } from '../../props';
import { CORNER, LAMP as LIGHT } from './place';
/** The lamp stands on the deck, back from the parapet, so that the water beside the bridge lies in its shadow (`near` metres). It sweeps the shallows and the bank before the houses, then rests a while on the road (`away`): the moment to go, on both ways. */
export const LAMP = { ...LIGHT, x: -262.8, z: -82.9, base: 1.98, reach: 62, near: 7.5, away: 5 };
/** Round the houses to the corner at the main road, and behind the big house to the bank: a mark never stands behind a wall. */
/** Outside the gate, where he stands when the view comes back to him. */
export const OUTSIDE = { x: -640.5, z: -586.5, yaw: Math.atan2(CORNER.x + 640.5, CORNER.z + 586.5) },
  /** Over the stream east of the trees: between them it is black. */ GLADE = { x: -566, z: -451 };
/** From the glade to the west road, clear of the walled yard and the corner of a house. */
export const TO_WEST = [
  { x: -556, z: -424 },
  { x: -542, z: -415 },
  { x: -404, z: -247 },
  { x: -378, z: -224 },
];
export const TO_NOOK = [
    { x: -349, z: -184 },
    { x: -341, z: -166.5 },
    { x: -328, z: -164.2 },
  ],
  /** from there round the corner of the house to the road */ OUT = [
    { x: -321, z: -161.8 },
    { x: -311, z: -161.5 },
  ],
  /** round the garden behind the house, whose wall is closed, and over the road behind the last truck */ BEHIND = [
    { x: -324, z: -170.5 },
    { x: -332, z: -171 },
    { x: -343, z: -174 },
    { x: -347.5, z: -183 },
    { x: -347.5, z: -201.5 },
    { x: -330, z: -203.5 },
    { x: -317, z: -224 },
    { x: -303, z: -226 },
    { x: -291, z: -226 },
  ],
  /** then over the field, beside the trucks that stand there, to the big house */ FIELD = [
    { x: -286, z: -207 },
    { x: -278, z: -178 },
  ],
  TO_BANK = [
    { x: -274, z: -164.5 },
    { x: -244, z: -160 },
    { x: -226, z: -143 },
    { x: -226.5, z: -135 },
    { x: -229, z: -127.5 },
  ];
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
/** Short, short, long: the lamp on the roof tonight, and the one at Jawad's belt. 0 or 1 after so many seconds. */
export const signal = (t: number) => ((t > 0 && t < 0.22) || (t > 0.5 && t < 0.72) || (t > 1 && t < 1.9) ? 1 : 0);
/** The roof from which somebody signals: the highest one before the trees, so that it is seen from the yard. */
const ROOF = { x: -403, z: -288, y: 21.8 };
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
  /** seconds since the lamp on the roof began */ private lampT = -1;
  /** Somebody on a roof gives them a sign, and the first of them answers with his headlights. */
  sign() {
    this.lampT = 0;
  }
  private update(dt: number) {
    if (this.gone) return;
    const l = this.glow,
      c = this.m.g.camera.position;
    this.t += dt;
    if (this.come >= 0) this.come += dt * 24;
    if (this.lampT >= 0) this.lampT += dt;
    l.begin();
    if (this.k > 0.01) {
      for (const s of this.spots) {
        if (s.q < this.outs - 1 || (s.q === this.outs - 1 && this.t > s.off)) continue;
        const d = flat(s.p, c);
        l.flash(s.p, 0.35 + d * 0.0013, TONES.lamp, s.k * this.k);
        l.flash(s.p, 1.4 + d * 0.007, TONES.lamp, 0.12 * s.k * this.k);
      }
      const on = Math.max(signal(this.lampT), signal(this.lampT - 3));
      if (on) {
        const d = flat(ROOF, c),
          p = V(ROOF.x, ROOF.y, ROOF.z);
        l.lamp(p, 2 + d * 0.012, TONES.fire, 1.7 * this.k);
      }
      /* two flashes of the headlights */ const a = this.lampT - 2.4,
        wink = a > 0 && (a < 0.3 || (a > 0.6 && a < 0.95)) ? 5 : 1;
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
            l.flash(u, (0.3 + d * 0.0019) * (i > 1 ? 1 : Math.sqrt(wink)), TONES.beam, 1.6 * this.k * (i > 1 ? 1 : wink));
          }
          l.flash(p, 1.5 + d * 0.008 * (i > 1 ? 1 : Math.sqrt(wink)), TONES.beam, 0.16 * this.k * (i > 1 ? 1 : wink));
        }
    }
    l.end();
  }
}
const COLS = 20,
  ROWS = 6;
/** Headlights on the walls of the houses: they run over them while a truck comes by. */
export class Wash {
  private mesh: THREE.Mesh;
  private pos = new Float32Array((COLS + 1) * (ROWS + 1) * 3);
  private col = new Float32Array(this.pos.length);
  private o = V();
  private d = V();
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
  /** The nearest of them. Soft at every edge, also where a tree stands in the light. */
  update(cars: Vehicle[]) {
    const g = this.m.g,
      P = g.player.position,
      ix: number[] = [],
      far: number[] = [],
      W = COLS + 1,
      c = cars.reduce<Vehicle | null>((a, b) => (flat(b.position, P) < (a ? flat(a.position, P) : 75) ? b : a), null);
    this.mesh.visible = !!c;
    if (!c) return;
    this.o.set(c.position.x + Math.sin(c.yaw) * 3.4, c.position.y + 0.9, c.position.z + Math.cos(c.yaw) * 3.4);
    /* he keeps still while it is near */ passes(this.o, 44);
    const ray = (i: number) => -0.45 + (0.9 * i) / COLS;
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        const a = c.yaw + ray(i),
          e = -0.02 + (0.2 * j) / ROWS;
        this.d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
        const h = g.physics.raycast(this.o, this.d, 55, SOLID),
          wall = !!h && Math.abs(h.normal.y) < 0.6;
        far.push(wall ? h.dist : -1);
        if (wall) h.point.addScaledVector(h.normal, 0.03).toArray(this.pos, (j * W + i) * 3);
      }
    const one = (a: number, b: number) => far[a] > 0 && far[b] > 0 && Math.abs(far[a] - far[b]) < 2.5;
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        const k = j * W + i,
          u = (i / COLS) * 2 - 1,
          whole = i > 0 && i < COLS && j < ROWS && one(k, k - 1) && one(k, k + 1) && one(k, k + W) && (!j || one(k, k - W)),
          b = whole ? (0.22 * (1 - u * u) * (1 - j / ROWS)) / (1 + far[k] / 22) : 0;
        TONES.beam.forEach((t, q) => (this.col[k * 3 + q] = t * b));
        if (i < COLS && j < ROWS && one(k, k + 1) && one(k, k + W) && one(k + 1, k + W + 1) && one(k + W, k + W + 1))
          ix.push(k, k + 1, k + W, k + 1, k + W + 1, k + W);
      }
    const q = this.mesh.geometry;
    q.setIndex(ix);
    q.attributes.position.needsUpdate = q.attributes.color.needsUpdate = true;
    this.mesh.visible = ix.length > 0;
  }
}
/** Bread in his open hand, held out until the wolf has taken it. */
export class Offer {
  /** where it is in the world */ at = V();
  private k = 0;
  private on = true;
  constructor(
    private P: Hero,
    private loaf: THREE.Object3D,
  ) {
    P.root.add(loaf);
    P.pose = this.pose;
    P.posed = this.posed;
    this.at.copy(P.position);
  }
  private pose = (r: Rig, dt: number) => {
    this.k = Math.max(0, Math.min(1, this.k + (this.on ? dt : -dt) / 0.6));
    const p = r.palms[1];
    if (!this.on && !this.k) return this.end();
    p.dir = 1;
    p.w = this.k * this.k * (3 - 2 * this.k);
    p.p.set(-0.14, 0.86, 0.5);
    p.f.set(0.1, -0.1, 1).normalize();
    p.n.set(0, 1, 0.1).normalize();
    p.grip = 0.15;
  };
  private posed = (r: Rig) => {
    if (this.loaf.parent !== this.P.root) return;
    r.palm(1, this.loaf.position);
    this.loaf.position.y += 0.02;
    this.loaf.getWorldPosition(this.at);
  };
  down() {
    this.on = false;
  }
  end() {
    const P = this.P;
    if (P.pose !== this.pose) return;
    P.pose = P.posed = null;
    if (P.rig) P.rig.palms[1].w = 0;
  }
}
/** The doorstep, from where he wakes: beside Gorgak, not behind him, so that he sees both. */
export const STEP = { x: 1.8, z: 2.85 };
/** The small radio by the lamp plays until the voice comes. */
export class YardRadio {
  private el: LoopHandle | null;
  constructor(
    private m: Run,
    public p: V3,
    /** the lamp beside it, and its song */ home = true,
  ) {
    const g = m.g,
      o = radio(),
      l = lamp(true);
    o.scale.setScalar(1.7);
    /* on the stone, not on the ground below it */ const down = g.physics.raycast(V(p.x, p.y + 1.6, p.z), V(0, -1, 0), 3, SOLID);
    if (down) p.y = down.point.y;
    m.data.radio = p;
    o.position.copy(p);
    l.position.copy(p).add(V(-0.45, 0, 0.1));
    for (const q of home ? [o, l] : [o]) {
      g.scene.add(q);
      g.engine.adopt(q);
      m.after(() => q.removeFromParent());
    }
    this.el = home ? g.audio.loop('radio_small', { pos: p }) : null;
    m.after(() => this.stop(false));
  }
  /** It breaks off in the middle of a note. */
  stop(heard = true) {
    this.el?.stop(0.01);
    this.el = null;
    if (heard) this.m.g.audio.play('radio_small_off', { pos: this.p, vol: 1 });
  }
}
