import * as THREE from 'three';
import type { Ambient } from '../../../actors/ambient';
import type { Nav } from '../../../actors/nav';
import type { Person } from '../../../actors/person';
import type { Game } from '../../../core/types';
import { stepOf, type ShopAt } from '../../../world/town/rooms/plan';
import { canvasTex, mesh, once } from '../../life/things';
import type { Run } from '../../run';
import { flat, V } from '../noise';
/** Men who search a row of shops, one after the other, always the same time for each. Whoever watches them can count how long is left: the shops that are done carry a chalk tick beside the door. */
export type P2 = { x: number; z: number };
export type Street = { ambient: Ambient; nav: Nav };
export const street = (g: Game) => g.npcs as unknown as Street;
/** The door of a shop: where one stands before it, where one stands in it, and the yaw of somebody who looks in. */
export interface Door {
  u: ShopAt;
  out: P2;
  in: P2 | null;
  yaw: number;
}
export const shopsOf = (g: Game) => (g.world as unknown as { shops?: ShopAt[] }).shops ?? [];
/** Shop frame to world: a along the front, c towards the street. */
const at = (u: ShopAt, a: number, c: number): P2 => ({ x: u.x + u.ax * a - u.az * c, z: u.z + u.az * a + u.ax * c });
export function doorOf(g: Game, u: ShopAt): Door {
  const { way } = stepOf(u),
    a = way ?? u.w / 2,
    yaw = Math.atan2(u.az, -u.ax);
  let room: P2 | null = null;
  if (way !== null) {
    const [x, c] = street(g).ambient.stand(u, way, -1.7);
    room = at(u, x, c);
  }
  return { u, out: at(u, a, 1.45), in: room, yaw };
}
/** Shops around a point, the nearest first. */
export const shopsNear = (g: Game, p: P2, r: number) =>
  shopsOf(g)
    .map((u) => ({ u, d: flat(at(u, u.w / 2, 1.4), p) }))
    .filter((q) => q.d < r)
    .sort((a, b) => a.d - b.d)
    .map((q) => q.u);
/** The next `n` shops along the same side of the street, from this one on; `dir` 1 goes the way its front runs. */
export function row(g: Game, first: ShopAt, n: number, dir: 1 | -1 = 1): ShopAt[] {
  const l = [first];
  while (l.length < n) {
    const q = l[l.length - 1];
    let b: ShopAt | null = null,
      bd = 14;
    for (const u of shopsOf(g)) {
      if (l.includes(u) || u.ax * q.ax + u.az * q.az < 0.8) continue;
      const dx = u.x - q.x,
        dz = u.z - q.z,
        a = (dx * q.ax + dz * q.az) * dir,
        c = Math.abs(dz * q.ax - dx * q.az);
      if (a > 0.5 && c < 4 && a + c < bd) {
        bd = a + c;
        b = u;
      }
    }
    if (!b) break;
    l.push(b);
  }
  return l;
}
const chalk = once(
    () =>
      new THREE.MeshStandardMaterial({
        map: canvasTex(128, 128, (x) => {
          x.lineCap = 'round';
          for (let k = 0; k < 26; k++) {
            const o = () => (Math.random() - 0.5) * 9;
            x.strokeStyle = `rgba(240,236,224,${0.3 + Math.random() * 0.35})`;
            x.lineWidth = 2 + Math.random() * 5;
            x.beginPath();
            x.moveTo(24 + o(), 66 + o());
            x.lineTo(52 + o(), 98 + o());
            x.lineTo(106 + o(), 24 + o());
            x.stroke();
          }
        }),
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
  ),
  square = once(() => new THREE.PlaneGeometry(0.44, 0.44));
/** Seconds before the end at which they come out again. */
const OUT = 7;
export class Sweep {
  /** the shop they are at now */ i = -1;
  /** seconds in it */ t = 0;
  done = false;
  readonly secs: number;
  private doors: Door[];
  private ticks: THREE.Object3D[] = [];
  private leg = 0;
  private legT = 0;
  private ticked = false;
  private looks = 0;
  /** `men`: the first goes in, the others stand before the door and look up and down the street. */
  constructor(
    private g: Game,
    private men: Person[],
    shops: ShopAt[],
    private o: { secs?: number; onShop?: (i: number) => void; onDone?: () => void } = {},
  ) {
    this.secs = o.secs ?? 40;
    this.doors = shops.map((u) => doorOf(g, u));
    this.next();
  }
  static in(m: Run, men: Person[], shops: ShopAt[], o: { secs?: number; onShop?: (i: number) => void; onDone?: () => void } = {}) {
    const s = new Sweep(m.g, men, shops, o);
    m.each((dt) => s.update(dt), true);
    m.after(() => s.end());
    return s;
  }
  static samples() {
    return [mesh(square(), chalk())];
  }
  /** Seconds until they stand at shop number i. */
  until(i: number) {
    return Math.max(0, (i - this.i) * this.secs - this.t);
  }
  /** Where the search stands now. */ get door() {
    return this.doors[this.i];
  }
  private next() {
    this.i++;
    this.t = this.legT = this.looks = 0;
    this.leg = 0;
    this.ticked = false;
    const d = this.door;
    if (!d) {
      this.done = true;
      for (const n of this.men) {
        void n.play(null);
        n.faceTo(null);
      }
      this.o.onDone?.();
      return;
    }
    const [first, ...rest] = this.men,
      s = Math.sin(d.yaw),
      c = Math.cos(d.yaw);
    void first.walkTo(d.out.x, d.out.z, { stop: 0.35 });
    rest.forEach((n, k) => {
      const e = (k & 1 ? -1 : 1) * (1.5 + (k >> 1));
      n.faceTo(null);
      void n.walkTo(d.out.x + c * e - s * 0.9, d.out.z - s * e - c * 0.9, { stop: 0.45 }).then((ok) => {
        if (ok) n.faceTo(V(n.position.x - s * 6 + c * e * 4, 0, n.position.z - c * 6 - s * e * 4));
      });
    });
    this.o.onShop?.(this.i);
  }
  update(dt: number) {
    const d = this.door,
      n = this.men[0];
    if (this.done || !d || !n || n.gone || n.down) return;
    this.t += dt;
    this.legT += dt;
    const p = n.position,
      there = !n.walking && flat(p, d.out) < 1;
    switch (this.leg) {
      /* to the door */ case 0:
        if (there) {
          this.leg = 1;
          this.legT = 0;
          n.faceTo(this.see(d, 1.3));
          for (const s of street(this.g).ambient.souls) if (flat(s.p.position, d.out) < 6) s.p.heed(p, 4 + s.p.seed * 4);
        } else if (!n.walking && this.legT > 0.5) {
          void n.walkTo(d.out.x, d.out.z, { stop: 0.35 });
          this.legT = 0;
        }
        break;
      /* a word at the door, then in */ case 1:
        if (this.legT < 1.6) break;
        this.leg = 2;
        this.legT = 9;
        n.through = 2;
        if (d.in) {
          n.faceTo(null);
          void n.walkTo(d.in.x, d.in.z, { stop: 0.3 });
        }
        break;
      /* looks into everything: low, high, behind */ case 2:
        if (this.t > this.secs - OUT) {
          this.leg = 3;
          void n.play(null);
          n.faceTo(null);
          if (d.in) void n.walkTo(d.out.x, d.out.z, { stop: 0.4 });
          break;
        }
        if (n.walking) break;
        if (this.legT > 3.2) {
          this.legT = 0;
          const k = ++this.looks % 4,
            a = d.yaw + [0, 1.5, -1.4, 0.5][k];
          n.faceTo(V(p.x + Math.sin(a) * 2, p.y, p.z + Math.cos(a) * 2));
          void n.play(k === 3 ? 'point' : k === 1 ? 'idle_look' : 'pickup', { loop: k === 1 });
        }
        break;
      /* the tick, and on */ case 3:
        if (n.walking) break;
        if (!this.ticked) {
          this.ticked = true;
          this.tick(d);
          this.legT = 0;
        }
        if (this.t >= this.secs) this.next();
    }
  }
  private see(d: Door, up: number) {
    return V(d.out.x + Math.sin(d.yaw) * 3, d.u.fy + up, d.out.z + Math.cos(d.yaw) * 3);
  }
  /** On the post beside the opening. */
  private tick(d: Door) {
    const o = mesh(square(), chalk()),
      p = at(d.u, 0.02, 0.07);
    o.position.set(p.x, d.u.fy + 1.6, p.z);
    o.rotation.y = d.yaw + Math.PI;
    o.castShadow = false;
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.ticks.push(o);
    this.g.audio.play('cloth', { pos: o.position, vol: 0.5 });
    void this.men[0].play('point', { upper: true, loop: false });
  }
  end() {
    this.done = true;
    for (const o of this.ticks.splice(0)) o.removeFromParent();
  }
}
