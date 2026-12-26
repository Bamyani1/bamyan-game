import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { NpcModel } from '../../../../core/types';
import { crowd, pace, type Beast } from '../../../../world/animals/crowd';
import { sack } from '../../../kit';
import type { Run } from '../../../run';
import { flat, V, wrap } from '../../noise';
import type { Flour } from './street';
import { doorway, ends, HOMES, place } from './street';
import { DO } from './words';
/** The neighbours: as soon as a truck is free they come out of their houses and carry the flour home, on their shoulders and on donkeys. */
interface Door {
  x: number;
  y: number;
  z: number;
  yaw: number;
  heap: number;
  /** how wide and high, when it is a real door */ w?: number;
  h?: number;
  open?: boolean;
}
interface Hand {
  n: Person;
  truck: number;
  door: Door;
  leg: 'out' | 'take' | 'home' | 'put';
  t: number;
  load: THREE.Object3D[];
  ass: Beast | null;
  v: number;
  k: number;
}
const WHO: [NpcModel, string, number][] = [
  ['man_b', 'Neighbour', 3],
  ['woman_b', 'Neighbour', 2],
  ['man_c', 'Neighbour', 6],
  ['elder_man', 'Old neighbour', 1],
  ['woman_a', 'Neighbour', 4],
  ['man_a', 'Neighbour', 8],
  ['man_b', 'Neighbour', 9],
  ['woman_b', 'Neighbour', 7],
  ['man_c', 'Neighbour', 10],
];
const HOLD = new THREE.Matrix4(),
  OUT = 1.3,
  LEG = 17;
export class Porters {
  /** sacks that are safe */ home = 0;
  hands: Hand[] = [];
  /** they stay in the houses while the gun truck shoots */ hidden = false;
  doors: Door[][] = [];
  mine: THREE.Object3D | null = null;
  /** the last sacks on each truck wait for him */ own = [2, 2, 2];
  onHome: (n: number) => void = () => {};
  private serial = 0;
  constructor(
    private m: Run,
    private loads: Flour[],
    at: number[],
  ) {
    const { doors: D, doorSize: Z } = m.g.world as unknown as { doors?: Float32Array; doorSize?: Float32Array };
    const E = ends(m),
      near = Object.fromEntries(
        (['drum', 'water', 'hose'] as const).map((f) => [
          f,
          HOMES[f].map(([x, z], n): Door => {
            for (let k = 0; D && k < D.length; k += 4)
              if (Math.hypot(D[k] - x, D[k + 2] - z) < 2)
                return { x: D[k], y: D[k + 1], z: D[k + 2], yaw: D[k + 3], heap: 0, w: Z?.[k / 2], h: Z?.[k / 2 + 1] };
            return { ...place(m, E[f] - 20 - n * 9, n % 2 ? 7 : -7), heap: 0 };
          }),
        ]),
      );
    this.doors = at.map((s) => near[(['drum', 'water', 'hose'] as const).reduce((a, b) => (Math.abs(E[b] - s) < Math.abs(E[a] - s) ? b : a))]);
    m.each((dt) => this.tick(dt), true);
    m.after(() => {
      for (const h of this.hands) if (h.ass) crowd(m.g).drop(h.ass);
    });
  }
  /** Behind the open back of truck `i`. */
  back(i: number, d = 4.4) {
    const v = this.loads[i].car;
    return V(v.position.x - Math.sin(v.yaw) * d, v.position.y, v.position.z - Math.cos(v.yaw) * d);
  }
  left(i: number) {
    return this.loads[i].on.length;
  }
  private spare(i: number) {
    return this.left(i) - this.own[i];
  }
  get rest() {
    return this.loads.reduce((s, l) => s + l.on.length, 0) + this.hands.reduce((s, h) => s + h.load.length, 0) + (this.mine ? 1 : 0);
  }
  /** The doors round truck `i` stand open from now on. */
  unlock(i: number) {
    const g = this.m.g;
    for (const d of this.doors[i])
      if (!d.open && d.w && d.h) {
        d.open = true;
        const o = doorway(d.w, d.h);
        o.position.set(d.x, d.y, d.z);
        o.rotation.y = d.yaw;
        g.scene.add(o);
        g.engine.adopt(o);
        g.audio.play('door_open', { pos: o.position, vol: 0.6 });
        this.m.after(() => o.removeFromParent());
      }
  }
  /** `n` people for this truck, one of them with a donkey. */
  open(i: number, n = 3) {
    this.unlock(i);
    const g = this.m.g;
    for (let k = 0; k < n && this.hands.length < WHO.length; k++) {
      const [model, name, look] = WHO[this.serial % WHO.length],
        door = this.doors[i][k % 3],
        p = this.step(door),
        q = this.m.person('porter' + this.serial++, model, name, { ...p, yaw: door.yaw }, { look }) as unknown as Person;
      q.through = 1e9;
      let ass: Beast | null = null;
      if (k === 1) {
        ass = crowd(g).add('donkey');
        ass.x = p.x + Math.cos(door.yaw) * 1.5;
        ass.z = p.z - Math.sin(door.yaw) * 1.5;
        ass.y = g.world.floorAt(ass.x, ass.z);
        ass.yaw = door.yaw;
      }
      this.hands.push({ n: q, truck: i, door, leg: 'put', t: k * 0.7, load: [], ass, v: 0, k });
    }
  }
  private step(d: Door, r = OUT) {
    const x = d.x + Math.sin(d.yaw) * r,
      z = d.z + Math.cos(d.yaw) * r;
    return { x, z, y: this.m.g.world.floorAt(x, z, d.y + 1) };
  }
  /** Everybody indoors, or out again. */
  hide(on: boolean) {
    if (on === this.hidden) return;
    this.hidden = on;
    for (const h of this.hands) {
      const p = this.step(h.door);
      if (on) {
        h.leg = 'put';
        h.t = 1e9;
        void h.n.walkTo(p.x, p.z, { run: true, stop: 0.5 });
      } else h.t = 0.3 + h.k * 0.6;
    }
  }
  private go(h: Hand, p: { x: number; z: number }) {
    h.t = h.ass ? LEG * 2 : LEG;
    void h.n.walkTo(p.x, p.z, { run: !h.ass, stop: 0.6 });
  }
  /** At a door the sacks lie in a small heap. */
  private lay(o: THREE.Object3D, d: Door) {
    const g = this.m.g,
      i = d.heap++,
      c = Math.cos(d.yaw),
      s = Math.sin(d.yaw),
      a = 1.05 + (i % 3) * 0.52,
      f = 0.55 + (i % 2) * 0.05,
      x = d.x + c * a + s * f,
      z = d.z - s * a + c * f;
    o.removeFromParent();
    g.scene.add(o);
    o.position.set(x, g.world.floorAt(x, z, d.y + 1) + 0.02 + Math.floor(i / 3) * 0.26, z);
    o.rotation.set(0, d.yaw + ((i * 7) % 5) * 0.08, 0);
    this.m.after(() => o.removeFromParent());
    this.home++;
    g.audio.play('sack', { pos: o.position, vol: 0.5 });
    this.onHome(this.home);
  }
  private tick(dt: number) {
    if (!dt) return;
    for (const h of this.hands) {
      h.t -= dt;
      const n = h.n,
        goal = h.leg === 'out' ? this.spot(h) : this.step(h.door);
      if ((h.leg === 'out' || h.leg === 'home') && (h.t <= 0 || flat(n.position, goal) < 0.9)) {
        if (h.t <= 0 && flat(n.position, goal) > 3) {
          n.position.set(goal.x, this.m.g.world.floorAt(goal.x, goal.z), goal.z);
        }
        h.leg = h.leg === 'out' ? 'take' : 'put';
        h.t = h.ass ? 2.4 : 1.1;
        if (h.leg === 'take') n.faceTo(this.loads[h.truck].car.position);
      } else if (h.leg === 'take' && h.t <= 0) {
        const load = this.loads[h.truck];
        for (let k = Math.min(h.ass ? 2 : 1, this.spare(h.truck)); k > 0; k--) {
          const o = load.take();
          if (o) this.pack(h, o);
        }
        if (h.load.length) this.m.g.audio.play('load_up', { pos: n.position, vol: 0.5 });
        h.leg = 'home';
        n.faceTo(null);
        this.go(h, this.step(h.door));
      } else if (h.leg === 'put' && h.t <= 0) {
        for (const o of h.load.splice(0)) this.lay(o, h.door);
        n.held = null;
        n.carry = 0;
        if (this.spare(h.truck) <= 0) {
          const next = this.loads.findIndex((_, i) => this.spare(i) > 0 && this.hands.some((q) => q.truck === i));
          if (next < 0 || this.hidden) {
            h.t = 4;
          } else {
            h.truck = next;
            h.door = this.doors[next][h.k % 3];
            h.leg = 'out';
            this.go(h, this.spot(h));
          }
        } else if (!this.hidden) {
          h.leg = 'out';
          this.go(h, this.spot(h));
        }
      }
      if (h.ass) this.lead(h, dt);
    }
  }
  private spot(h: Hand) {
    const v = this.loads[h.truck].car,
      b = this.back(h.truck, h.ass ? 5.6 : 4.4),
      r = (h.k - 1) * 1.1;
    return { x: b.x + Math.cos(v.yaw) * r, z: b.z - Math.sin(v.yaw) * r };
  }
  private pack(h: Hand, o: THREE.Object3D) {
    h.load.push(o);
    if (h.ass) {
      this.m.g.scene.add(o);
      return;
    }
    h.n.root.add(o);
    o.position.set(0, 0, 0);
    h.n.held = { o, k: 'both', off: HOLD };
    h.n.carry = 1;
  }
  /** The donkey comes after its man, with a sack on each side. */
  private lead(h: Hand, dt: number) {
    const g = this.m.g,
      b = h.ass!,
      p = h.n.position,
      dx = p.x - b.x,
      dz = p.z - b.z,
      d = Math.hypot(dx, dz),
      want = d > 2 ? Math.min(3.4, (d - 1.7) * 1.6) : 0;
    h.v += (want - h.v) * Math.min(1, dt * 5);
    if (d > 14) {
      b.x = p.x - Math.sin(h.n.yaw) * 1.8;
      b.z = p.z - Math.cos(h.n.yaw) * 1.8;
    } else if (h.v > 0.04) {
      b.x += (dx / d) * h.v * dt;
      b.z += (dz / d) * h.v * dt;
      b.yaw += wrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 6);
    }
    b.y = g.world.floorAt(b.x, b.z, b.y + 1);
    pace(b, crowd(g).info('donkey'), h.v, 'idle');
    h.load.forEach((o, i) => {
      const s = i ? -0.36 : 0.36;
      o.position.set(b.x + Math.cos(b.yaw) * s, b.y + 0.52, b.z - Math.sin(b.yaw) * s);
      o.rotation.set(0, b.yaw, (i ? -1 : 1) * 0.12);
    });
  }
  /** What the player can do himself: take a sack at the back of a truck, put it down at an open door. */
  help(free: () => readonly number[], ok: () => boolean, carry: (on: boolean) => void) {
    const m = this.m,
      g = m.g,
      P = g.player,
      near = () =>
        free()
          .filter((i) => this.left(i))
          .map((i) => ({ i, p: this.back(i, 4) }))
          .sort((a, b) => flat(a.p, P.position) - flat(b.p, P.position))[0],
      door = () =>
        this.doors
          .flat()
          .filter((_, k) => free().includes(Math.floor(k / 3)))
          .sort((a, b) => flat(a, P.position) - flat(b, P.position))[0],
      none = V(0, -999, 0);
    const drop = () => {
      if (!this.mine) return;
      P.carry(null);
      this.mine = null;
      carry(false);
    };
    g.interact.add({
      id: 'flour-take',
      pos: () => near()?.p ?? none,
      r: 2.3,
      label: DO.take,
      priority: 4,
      enabled: () => ok() && !this.mine && P.state === 'foot' && !!near(),
      run: () => {
        const o = this.loads[near().i].take() ?? null;
        if (!o) return;
        this.mine = o;
        carry(true);
        P.crouching = false;
        P.carry(o);
        g.audio.play('load_up', { pos: P.position });
      },
    });
    g.interact.add({
      id: 'flour-put',
      pos: () => {
        const d = door();
        return d ? V(d.x, d.y + 0.4, d.z) : none;
      },
      r: 3,
      label: DO.put,
      priority: 5,
      enabled: () => !!this.mine,
      run: () => {
        const o = this.mine!,
          d = door();
        drop();
        this.lay(o, d);
      },
    });
    m.after(() => {
      g.interact.remove('flour-take');
      g.interact.remove('flour-put');
      drop();
    });
    return { near, door };
  }
  /** Whatever is still on the way is home now. */
  finish() {
    for (const h of this.hands) {
      for (const o of h.load.splice(0)) this.lay(o, h.door);
      h.n.held = null;
      h.n.carry = 0;
    }
    this.loads.forEach((l, i) => {
      for (let o = l.take(); o; o = l.take()) this.lay(o, this.doors[i][this.home % 3]);
    });
  }
  /** After a checkpoint: `n` sacks lie at the doors already. */
  resume(n: number) {
    let k = 0;
    const f = this.onHome;
    this.onHome = () => {};
    const d = this.doors.flat();
    for (; k < n; k++) this.lay(sack(), d[k % d.length]);
    this.onHome = f;
  }
}
export const TOTAL = 40;
