/** Where the lakes hold a man and where not: an unseen wall in open water that opens for a swimmer (actors/swim.ts), a floor of ice in deep winter, and the way out for somebody who still got into the deep. */
import * as THREE from 'three';
import type { Game, Vehicle } from '../../core/types';
import type { Hero } from '../../actors/player';
import type { AmirJson, Lake } from './data';
import { wanders } from './trip';
import { ice, shores } from './water';
type Car = Vehicle & { place(x: number, z: number, yaw: number): void };
/** Water up to the chest, metres over the feet or the wheels, and how long until somebody pulls him out. */
const CHEST = 1.4,
  SOON = 0.45;
const WALL = 'lake-edge';
/** Colder than this and nobody goes in. */ const COLD = 0.45;
export class Edge {
  /** the lakes carry a man and a car */ solid = false;
  private floor: ReturnType<Game['physics']['trimesh']>[] = [];
  private t = 0;
  private n = 0;
  private in: Lake | null = null;
  private busy = false;
  private dry: { x: number; z: number; yaw: number } | null = null;
  private box: number[][];
  private wall: ReturnType<typeof shores>;
  /** the wall is away: he may swim */ private open = false;
  private told = 0;
  constructor(
    private g: Game,
    private J: AmirJson,
    private water: THREE.Object3D,
  ) {
    this.box = J.lakes.map((L) => {
      let a = 1e9,
        b = -1e9,
        c = 1e9,
        d = -1e9;
      for (let i = 0; i < L.p.length; i += 2) {
        a = Math.min(a, L.p[i]);
        b = Math.max(b, L.p[i]);
        c = Math.min(c, L.p[i + 1]);
        d = Math.max(d, L.p[i + 1]);
      }
      return [a, b, c, d];
    });
    this.wall = shores(g, J, WALL);
    g.world.lakeLevel = (x, z) => this.at(x, z)?.y ?? null;
  }
  /** The lake over or around this point. */
  private at(x: number, z: number) {
    for (let k = 0; k < this.box.length; k++) {
      const [a, b, c, d] = this.box[k];
      if (x < a || x > b || z < c || z > d) continue;
      const p = this.J.lakes[k].p,
        n = p.length;
      let on = false;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2)
        if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) on = !on;
      if (on) return this.J.lakes[k];
    }
    return null;
  }
  /** Ice carries: the wall goes and a floor comes. */
  private freeze(on: boolean) {
    const g = this.g;
    this.solid = on;
    if (!on) {
      for (const c of this.floor) g.physics.world.removeCollider(c, false);
      this.floor = [];
      this.wall = shores(g, this.J, WALL);
      this.open = false;
      return;
    }
    g.physics.unstream(WALL);
    for (const m of this.water.children) this.floor.push(g.physics.trimesh(m as THREE.Mesh));
    /* whoever stands in the shallows is on the ice, not in it */ const P = g.player as Game['player'] & { aboard?: unknown },
      L = this.at(P.position.x, P.position.z);
    if (L && !P.vehicle && !P.aboard /* boats.ts brings him ashore */ && P.position.y < L.y + 0.02) P.teleport(P.position.x, P.position.z, P.yaw, L.y + 0.05);
  }
  /** In free play and not in the cold months he may go in; whoever is in may always swim on. */
  private lets(P: Hero) {
    /* he sits in or on something now */ if (P.swim.on && (P.vehicle || P.mount || P.aboard || P.roped)) P.swim.reset();
    const g = this.g,
      S = P.swim,
      foot = !this.solid && P.state === 'foot' && !P.vehicle && !P.mount && !P.aboard && !P.roped && wanders(g) && !g.missions.active,
      cold = g.sky.look.cold > COLD,
      on = S.on || (foot && (!cold || (this.open && S.deep > 0.7)));
    S.may = on;
    if (on !== this.open) {
      this.open = on;
      for (const s of this.wall) g.physics.away(s, on);
    }
    if (!foot || S.on || S.deep < 0.6 || this.told & (cold ? 2 : 1)) return;
    this.told |= cold ? 2 : 1;
    if (cold) g.ui.toast(['Too cold to swim'], ['The lake is icy in these months. Come back when it is warmer.']);
    else g.ui.toast(['Swimming'], ['Walk on into the deep and you swim. Shift: faster. Space: climb out over an edge.']);
  }
  update(dt: number) {
    if (this.solid ? ice.value < 0.35 : ice.value > 0.6) this.freeze(!this.solid);
    const P = this.g.player as unknown as Hero,
      v = P.vehicle as Car | null;
    this.lets(P);
    if (this.busy || P.swim.on || P.aboard || (P.state !== 'foot' && P.state !== 'vehicle')) {
      this.t = 0;
      return;
    }
    const p = v ? v.position : P.position;
    if (++this.n % 10 === 1) {
      this.in = this.at(p.x, p.z);
      if (!this.in && this.g.world.known(p.x, p.z)) this.dry = { x: p.x, z: p.z, yaw: v ? v.yaw : P.yaw };
    }
    if (!this.in || this.in.y - p.y < CHEST) {
      this.t = 0;
      return;
    }
    if ((this.t += dt) > SOON) void this.out(this.in, v);
  }
  /** Back on the last dry ground, wet and cold; a car comes out with him. */
  private async out(L: Lake, car: Car | null) {
    const g = this.g,
      P = g.player;
    this.busy = true;
    this.t = 0;
    P.setControl(false);
    g.audio.play('splash', { pos: P.position });
    try {
      await g.ui.fade(1, 0.3);
      if (!wanders(g)) return;
      /* a mission has begun or he quit: that takes him elsewhere */ let q = this.dry;
      const at = P.position;
      if (!q || Math.hypot(q.x - at.x, q.z - at.z) > 120) q = this.bank(L, at.x, at.z);
      if (car && P.vehicle === car) {
        car.place(q.x, q.z, q.yaw);
        car.damage(Math.min(20, car.health - 1));
      } else P.teleport(q.x, q.z, q.yaw);
      P.damage(Math.max(0, Math.min(20, P.health - 5)));
      await new Promise((r) => setTimeout(r, 350));
    } finally {
      if (wanders(g)) {
        P.setControl(true);
        await g.ui.fade(0, 0.6);
      }
      this.busy = false;
    }
    g.ui.toast(['Out of the water', 'از آب برآمدی'], ['The lake is deep and very cold. Stay near the shore.', 'بند چقر و بسیار یخ است. نزدیک لب آب باش.']);
  }
  /** The nearest place on the shore, with his back to the water. */
  private bank(L: Lake, x: number, z: number) {
    const p = L.p,
      near: number[] = [];
    for (let i = 0; i < p.length; i += 2) near.push(i);
    near.sort((a, b) => Math.hypot(p[a] - x, p[a + 1] - z) - Math.hypot(p[b] - x, p[b + 1] - z));
    const w = this.g.world;
    for (const i of near)
      for (const s of [2, -2]) {
        const j = (i + 2) % p.length,
          dx = p[j] - p[i],
          dz = p[j + 1] - p[i + 1],
          l = Math.hypot(dx, dz) || 1,
          X = p[i] + (dz / l) * s,
          Z = p[i + 1] - (dx / l) * s;
        if (this.at(X, Z) || Math.abs(w.heightAt(X, Z) - L.y) > 1.2 || w.slopeAt(X, Z) > 0.6) continue;
        return { x: X, z: Z, yaw: Math.atan2(X - p[i], Z - p[i + 1]) };
      }
    return { x: p[0], z: p[1], yaw: 0 };
  }
}
