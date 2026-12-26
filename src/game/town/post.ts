import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { lamp, onRoad } from '../kit';
import { barrier, desk, sandbags } from '../sangar/props';
import type { Occupation } from './index';
import { Party } from './party';
import { horn } from './things';
import { Soldier } from './soldier';
import { SAY } from './words';
const TALL = 1.32;
/** A post at a real crossing: the pole over the road, sandbags, the table with book and telephone, three men. In a free town it stands open, and neighbours sit there. */
export class Post extends Party {
  root = new THREE.Group();
  readonly x: number;
  readonly z: number;
  readonly y: number;
  private yaw: number;
  private W: number;
  private pole = new THREE.Group();
  private k: number;
  private cols: RAPIER.Collider[] = [];
  private bar: RAPIER.Collider | null = null;
  private side = 0;
  private openT = 0;
  private told = -99;
  private spots: [number, number, number][];
  /** before the table */ desk = new THREE.Vector3();
  mouth = new THREE.Vector3();
  private id: string;
  constructor(
    T: Occupation,
    at: readonly [number, number],
    readonly open: boolean,
  ) {
    super(T);
    const g = T.g,
      r = onRoad(g, at[0], at[1], 4),
      w = g.world.nearestRoad(at[0], at[1], 260, 4)?.road.w ?? 7,
      W = (this.W = Math.min(9, w));
    this.x = r.x;
    this.z = r.z;
    this.y = g.world.floorAt(r.x, r.z);
    this.yaw = r.yaw;
    this.id = `post${at[0]}`;
    this.k = open ? 1 : 0;
    const o = this.root,
      l = Math.round((W - 3.1) * 2) / 2;
    o.position.set(this.x, this.y, this.z);
    o.rotation.y = this.yaw;
    const put = (q: THREE.Object3D, x: number, z: number, yaw = 0) => {
      const [X, Z] = this.at(x, z);
      q.position.set(x, g.world.floorAt(X, Z) - this.y, z);
      q.rotation.y = yaw;
      o.add(q);
      return q;
    };
    const b = put(barrier(l), -W / 2 + 0.35, 0),
      stripes = [b.children[1], b.children[2]];
    this.pole.position.y = 1.02;
    for (const s of stripes) {
      s.position.y = -1.02;
      this.pole.add(s);
    }
    b.add(this.pole);
    const ux = W / 2 - 1.2;
    put(sandbags(5), ux, 0);
    put(horn(), W / 2 + 0.1, 1.3, 0.4);
    this.mouth.set(...this.world(W / 2, 1.3, 4));
    this.light = put(lamp(), ux - 0.5, 0);
    this.light.position.y += 0.94;
    if (!open) put(desk(), ux, 1.35, Math.PI);
    this.desk.set(...this.world(ux - 0.2, 1, 0.9));
    this.spots = [
      [-W / 2 + 0.35 + l + 0.35, 0.8, Math.PI],
      [ux + 0.1, 0.72, 0],
      [-W / 2 + 1.4, -2.6, Math.PI],
    ];
    g.scene.add(o);
    g.engine.adopt(o);
    this.block(-W / 2 + 0.35, 0, 0.3, 0.5, 0.3);
    this.block(ux, 0, 1.25, 0.45, 0.2);
    if (!open) this.block(ux, 1.35, 0.43, 0.38, 0.25);
    this.barL = l;
    this.shut();
    const A = T.amb;
    A.keepOff(this.id, { x: this.x, z: this.z, r: 4.2 });
    if (open) this.neighbours();
    else for (const [x, z, y] of this.spots) this.men.push(new Soldier(g, ...this.at(x, z), this.yaw + y));
  }
  private barL: number;
  private light: THREE.Object3D;
  private at(x: number, z: number): [number, number] {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return [this.x + c * x + s * z, this.z - s * x + c * z];
  }
  private world(x: number, z: number, up: number): [number, number, number] {
    const [X, Z] = this.at(x, z);
    return [X, this.T.g.world.floorAt(X, Z) + up, Z];
  }
  private block(x: number, z: number, hx: number, hy: number, hz: number) {
    const [X, y, Z] = this.world(x, z, hy);
    this.cols.push(this.T.g.physics.staticBox(X, y, Z, hx, hy, hz, this.yaw));
  }
  /** The pole is solid while it is down. */
  private shut() {
    const g = this.T.g,
      want = this.k < 0.3;
    if (want === !!this.bar) return;
    if (!want) {
      g.physics.world.removeCollider(this.bar!, false);
      this.bar = null;
      return;
    }
    const [x, y, z] = this.world(-this.W / 2 + 0.35 + this.barL / 2, 0, 0.95);
    this.bar = g.physics.staticBox(x, y, z, this.barL / 2, 0.2, 0.06, this.yaw);
  }
  /** Tea before the sandbags of the guards. */
  private neighbours() {
    const A = this.T.amb,
      g = this.T.g,
      ux = this.W / 2 - 1.2;
    for (const x of [ux - 0.75, ux + 0.5]) {
      const s = A.add('sit', A.model(['elder_man', 'man_a', 'man_c']), ...this.at(x, -0.62), this.yaw + Math.PI + (x > ux ? 0.4 : -0.4), { t: 1e6 });
      void s.p.play('sit_ground', { loop: true });
    }
    void g.assets.instance('props/tea_set.glb').then((m) => {
      if (!m || !this.root.parent) return;
      const [X, Z] = this.at(ux - 0.1, -1.35);
      m.position.set(ux - 0.1, g.world.floorAt(X, Z) - this.y, -1.35);
      this.root.add(m);
      g.engine.adopt(m);
    });
  }
  /** the light of the lamp on the sandbags */ get lampAt() {
    const [x, z] = this.at(this.W / 2 - 1.7, 0);
    return { x, z, yaw: this.yaw };
  }
  /** Where the hero is, seen from the post: x across the road, z along it. */
  private seen() {
    const p = this.T.g.player.position,
      dx = p.x - this.x,
      dz = p.z - this.z,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return { u: c * dx - s * dz, v: s * dx + c * dz };
  }
  override update(dt: number) {
    this.light.visible = (this.T.g.engine.uniforms.gNight.value as number) > 0.15;
    const to = this.open || this.openT > 0 ? 1 : 0;
    this.openT -= dt;
    if (this.k !== to) {
      this.k += Math.max(-dt * 0.8, Math.min(dt * 0.8, to - this.k));
      this.shut();
    }
    const e = this.k * this.k * (3 - 2 * this.k);
    this.pole.rotation.z = e * TALL;
    if (!this.open) super.update(dt);
  }
  /** He looks the way his place asks for, not to where he last saw somebody. */
  private ahead(i: number) {
    const m = this.men[i],
      y = this.yaw + this.spots[i][2],
      v = (this.aims[i] ??= new THREE.Vector3());
    m.n.faceTo(v.set(m.pos.x + Math.sin(y) * 5, m.pos.y, m.pos.z + Math.cos(y) * 5));
  }
  private aims: THREE.Vector3[] = [];
  /** seconds in which they still notice that he has just gone past */ private slip = 0;
  protected calm(dt: number) {
    const T = this.T,
      g = T.g,
      { u, v } = this.seen(),
      near = Math.abs(u) < this.W / 2 + 8 && Math.abs(v) < 12,
      was = this.side,
      [gate] = this.up;
    /* he may come round to the table, but not go on from there */ this.side = !near ? 0 : Math.abs(v) > 3.2 ? Math.sign(v) : was;
    this.slip = near ? this.slip - dt : 0;
    this.men.forEach((m, i) => {
      if (!m.down && !m.gone && !(near && m === gate && m.sees)) this.ahead(i);
    });
    if (!near) return;
    if (T.strict) return;
    if (gate.sees) gate.n.faceTo(g.player.position);
    if (T.paper) {
      this.openT = 6;
      if (g.time - this.told > 60 && gate.sees) {
        this.told = g.time;
        this.say(SAY.pass, 1.8);
      }
      return;
    }
    if (was && this.side && was !== this.side) this.slip = 1.5;
    if (this.slip > 0 && (this.up.some((m) => m.sees) || Math.abs(u) < this.W / 2)) {
      this.slip = 0;
      return this.halt();
    }
    if (Math.abs(v) < 9 && gate.sees && g.time - this.told > 40) {
      this.told = g.time;
      this.say(SAY.paper);
      T.hint('post');
    }
  }
  get ready() {
    return !this.open && this.mode === 'calm' && this.up.length > 0;
  }
  /** The stamp comes down on his paper, and the pole goes up. */
  pass() {
    this.told = this.T.g.time;
    this.openT = 14;
    this.T.g.audio.play('gear', { pos: this.desk, vol: 0.5 });
  }
  protected home() {
    let there = true;
    this.men.forEach((m, i) => {
      if (m.down || m.gone) return;
      const [x, z] = this.at(this.spots[i][0], this.spots[i][1]);
      if (Math.hypot(m.pos.x - x, m.pos.z - z) > 0.7) {
        there = false;
        if (this.t % 6 < 0.05) void m.n.walkTo(x, z, { stop: 0.4 });
      } else this.ahead(i);
    });
    return there;
  }
  /** At once back at their places, while the screen is black. */
  place() {
    this.men.forEach((m, i) => {
      if (m.gone || m.down) return;
      const [x, z] = this.at(this.spots[i][0], this.spots[i][1]);
      m.pos.set(x, this.T.g.world.floorAt(x, z), z);
      m.n.yaw = this.yaw + this.spots[i][2];
    });
    this.set('calm');
    this.side = this.slip = 0;
  }
  /** A free place on the road, some steps before the pole. */
  get before() {
    const [x, z] = this.at(0.3, 5.5);
    return { x, z, yaw: this.yaw };
  }
  override remove() {
    super.remove();
    const g = this.T.g,
      w = g.physics.world;
    for (const c of this.cols) w.removeCollider(c, false);
    if (this.bar) w.removeCollider(this.bar, false);
    this.cols = [];
    this.bar = null;
    this.root.removeFromParent();
    this.T.amb.keepOff(this.id, null);
  }
}
