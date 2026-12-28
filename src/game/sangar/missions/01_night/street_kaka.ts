import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { steps } from '../../../../actors/steps';
import { as } from '../../../../actors/cast';
import type { Run } from '../../../run';
import { clamp } from '../../../life/hands';
import { V } from '../../noise';
import { K } from '../../words';
import { BLAST, KAKA_AT } from './place';
import { BACK, Beam, by, GRIP, rubble } from './street_beam';
import { GETUP, KNEES, Low, STANDS, type Off } from './street_lie';
import { DIG, Hidden } from './street_rifle';
/** Kaka under the roof beam before the burning house. He crawls out while Jan holds it, comes to his hands and knees, gets up with Jan's hand and fetches his father's rifle from under the floor. What Jan does is in street_lift.ts. */
const /** how far he crawls, and how fast beside the recorded man: he is old, and his back hurts */ CLEAR = 1.4,
  HASTE = 0.95,
  /** nobody helps him: so long he rests on his knees, seconds */ ALONE = 9;
/** Seconds on his way up, and where in the recording he is then: slow until his foot stands, then Jan pulls. */
const RISE = [
  [0, KNEES],
  [0.55, 1.0],
  [1.15, 1.22],
  [1.75, 1.5],
  [2.3, STANDS],
];
/** Where he gives it to him: away from the beam, the porch and the cart. */ const OPEN = [by(-0.55, 1.95), by(0.7, 1.7)];
export class Kaka {
  h: Person;
  beam: Beam;
  things: Hidden;
  /** the beam lies on him, he crawls, he is on his hands and knees, he gets up, he stands, he opens the floor, Jan has the rifle */ stage:
    'under' | 'out' | 'knees' | 'rises' | 'stands' | 'digs' | 'empty' = 'under';
  /** metres he has crawled */ way = 0;
  /** seconds on his way up */ risen = 0;
  /** seconds in this stage */ t = 0;
  private low: Low | null = null;
  private off: Off = [0, 0, 0];
  private from: Off = [KAKA_AT.x, KAKA_AT.z, KAKA_AT.yaw];
  private push = 0;
  private ground: number;
  private solid = true;
  private store: Awaited<ReturnType<typeof steps>> = null;
  constructor(private m: Run) {
    const g = m.g,
      role = as('kaka'),
      y = g.world.floorAt(KAKA_AT.x, KAKA_AT.z),
      h = (this.h = m.person('kaka', role.model, K, { ...KAKA_AT, y }, { look: role.look }) as unknown as Person);
    this.ground = y;
    this.beam = new Beam(m);
    this.things = new Hidden(m, () => h.root);
    for (const o of [this.beam.o, rubble(m)]) {
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
    }
    /* so high that nobody steps onto him */ const c = g.physics.staticBox(KAKA_AT.x, y + 0.5, KAKA_AT.z, 0.26, 0.5, 0.75, KAKA_AT.yaw);
    this.clear = () => {
      if (this.solid) g.physics.world.removeCollider(c, false);
      this.solid = false;
    };
    m.after(this.clear);
    void steps(g).then((s) => (this.store = s));
    h.act = (r, dt) => this.pose(r, dt);
    /* he looks ahead of him, not up at whoever comes from behind the beam */ h.look = null;
    m.each((dt) => this.update(dt), true);
  }
  private clear: () => void;
  /** Jan pulls at the beam now. */ pull = false;
  /** until then he calls and stretches his hand out */ private calls = 0;
  call(secs: number) {
    this.calls = this.m.g.time + secs;
  }
  get gun() {
    return this.things.gun;
  }
  /** Where the marker stands, and where the key works. */
  get spot() {
    const p = this.h.position;
    return V(p.x, p.y + (this.stage === 'under' || this.stage === 'out' || this.stage === 'knees' ? 0.6 : 1.1), p.z);
  }
  /** The free end of the beam. */
  get end() {
    return this.beam.at(GRIP, 0.12, 0, V(0, 0, 0));
  }
  get offers() {
    return this.stage === 'digs' && this.things.offers;
  }
  private go(s: Kaka['stage']) {
    this.stage = s;
    this.t = 0;
    const p = this.h.position;
    this.from = [p.x, p.z, this.h.yaw];
    this.off = [0, 0, 0];
  }
  /** The way is free above him. */
  crawl() {
    if (this.stage !== 'under') return;
    this.calls = 0;
    this.clear();
    this.go('out');
  }
  /** Up on his feet, from his hands and knees. */
  up() {
    if (this.stage === 'knees') this.go('rises');
  }
  /** The rifle has gone over to Jan. */
  give() {
    this.stage = 'empty';
    return this.things.give();
  }
  /** All of it is behind him: he stands on the road, the floor of his porch is open. */
  done() {
    const { x, z } = this.out;
    this.clear();
    this.stage = 'empty';
    this.things.emptied();
    this.h.position.set(x, this.m.g.world.floorAt(x, z), z);
    this.h.yaw = this.h.root.rotation.y = Math.atan2(BLAST.x - x, BLAST.z - z);
  }
  /** Over to the porch, onto his knee, and up again with the rifle and the box. */
  async digs() {
    const { h, m, things } = this,
      p = h.position;
    h.act = null;
    if (h.rig) h.rig.palms[0].w = h.rig.palms[1].w = h.rig.bend = 0;
    h.faceTo(null);
    await h.play(null);
    let there = false,
      t = 0;
    void h.walkTo(DIG.x, DIG.z, { stop: 0.25 }).then(() => (there = true));
    await m.until((dt) => (t += dt) > 7 || there);
    this.go('digs');
    const from = [p.x, p.z];
    let k = 0;
    /* the last step exactly to the board */ m.each((dt) => {
      if (this.stage !== 'digs' || things.ready) return;
      k = clamp(k + dt * 2);
      p.x = from[0] + (DIG.x - from[0]) * k;
      p.z = from[1] + (DIG.z - from[1]) * k;
      h.yaw += Math.atan2(Math.sin(DIG.yaw - h.yaw), Math.cos(DIG.yaw - h.yaw)) * (1 - Math.exp(-9 * dt));
    }, true);
    h.act = (r, dt) => this.pose(r, dt);
    await m.until(() => things.ready);
    /* out onto the road with it: there Arman can stand on every side of him */ h.faceTo(null);
    const P = m.g.player.position,
      to = (this.out = OPEN.find((q) => Math.hypot(q.x - P.x, q.z - P.z) > 1.1) ?? OPEN[0]);
    there = false;
    t = 0;
    things.walks = true;
    void h.walkTo(to.x, to.z, { stop: 0.2 }).then(() => (there = true));
    await m.until((dt) => (t += dt) > 5 || there);
    things.walks = false;
    h.faceTo(P);
  }
  private out = OPEN[0];
  /** While the picture shows only the box: both stand face to face, on open ground, whatever was in their way. Says where Arman stands. */
  meet() {
    const { h, m, out } = this,
      g = m.g,
      p = h.position,
      P = g.player.position;
    if (Math.hypot(p.x - out.x, p.z - out.z) > 0.6) {
      p.set(out.x, g.world.floorAt(out.x, out.z), out.z);
      h.root.position.copy(p);
    }
    const a = Math.atan2(P.x - p.x, P.z - p.z),
      way = V(0, 0, 0),
      from = V(0, 0, 0),
      open = (b: number) => [0.35, 1.1].every((u) => !g.physics.raycast(from.set(p.x, p.y + u, p.z), way.set(Math.sin(b), 0, Math.cos(b)), 1.45)),
      b = a + ([0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].find((d) => open(a + d)) ?? 0),
      at = { x: p.x + Math.sin(b) * 1.05, z: p.z + Math.cos(b) * 1.05, yaw: b + Math.PI };
    if (Math.hypot(P.x - at.x, P.z - at.z) > 0.3) g.player.teleport(at.x, at.z, at.yaw);
    h.yaw = h.root.rotation.y = b;
    return at;
  }
  /** He goes home. */
  async leave(way: readonly (readonly [number, number])[]) {
    const { h, m } = this;
    h.act = null;
    if (h.rig) h.rig.palms[0].w = h.rig.palms[1].w = h.rig.bend = 0;
    h.look = null;
    h.faceTo(null);
    await h.play(null);
    for (const [x, z] of way) if (!(await m.guard(h.walkTo(x, z, { stop: 1.2 })))) return;
  }
  private update(dt: number) {
    this.t += dt;
    this.beam.step(dt, this.pull, this.stage === 'under' ? this.push * 0.0035 : 0);
    /* on the ground, whatever solid thing lies on him or beside him: else he climbs the beam */ this.h.floor =
      this.stage === 'under' || this.stage === 'out' || this.stage === 'knees' || this.stage === 'rises' ? this.ground : null;
    if (this.stage !== 'out' && this.stage !== 'knees' && this.stage !== 'rises') return;
    const p = this.h.position,
      [x0, z0, a] = this.from,
      [x, z, turned] = this.off,
      s = Math.sin(a),
      c = Math.cos(a);
    p.x = x0 + c * x + s * z;
    p.z = z0 - s * x + c * z;
    p.y = this.ground = this.m.g.world.floorAt(p.x, p.z);
    this.h.yaw = a + turned;
    if (this.stage === 'out') this.way = z;
    if (this.stage === 'rises' && this.risen >= RISE.at(-1)![0]) {
      this.low?.end();
      this.h.sat = false;
      this.go('stands');
      this.h.faceTo(this.m.g.player.position);
    }
  }
  private pose(r: Rig, dt: number) {
    const { h, stage } = this;
    if (stage === 'stands') return;
    if (stage === 'digs') return this.things.step(r, this.t, dt);
    if (stage === 'empty') return this.things.letGo(r, dt);
    if (!this.store || !r.lib.clips.has(GETUP)) return;
    h.sat = true;
    r.stepping = false;
    const low = (this.low ??= new Low(r, this.store, CLEAR)),
      P = this.m.g.player as unknown as Hero;
    if (stage === 'under') this.push = low.lies(h, dt, P.position, this.m.g.time < this.calls);
    else if (stage === 'out') {
      if (low.out(dt, HASTE, this.off)) this.go('knees');
    } else if (stage === 'knees') {
      /* up on his hands, and there he gets his breath back */ const k = clamp(this.t / 1.5);
      low.up2(KNEES * k * k * (3 - 2 * k) + 0.02 * Math.sin(this.t * 2.6) * clamp(this.t - 1.5), dt, this.off);
      if (this.t > ALONE) this.up();
    } else {
      this.risen += dt;
      const i = Math.max(
          1,
          RISE.findIndex((q) => q[0] > this.risen),
        ),
        [t0, c0] = RISE[i - 1],
        [t1, c1] = RISE[i],
        f = this.risen >= RISE.at(-1)![0] ? STANDS : c0 + ((c1 - c0) * (this.risen - t0)) / (t1 - t0);
      low.firm = clamp(1 - this.risen / 0.45);
      low.up2(f, dt, this.off);
      this.off[0] -= this.base[0];
      this.off[1] -= this.base[1];
      return;
    }
    if (stage === 'knees') this.base = [this.off[0], this.off[1]];
  }
  /** how far the recording had taken him when he began to get up from his knees */ private base: [number, number] = [0, 0];
  /** Metres from the middle of the beam's way to his feet: the beam may come down. */
  get safe() {
    return this.stage !== 'under' && (this.stage !== 'out' || this.way > 1.25);
  }
  /** Beside him on the side of the road, where Jan kneels down to him. */
  beside(side: number, ahead: number) {
    const p = this.h.position,
      s = Math.sin(KAKA_AT.yaw),
      c = Math.cos(KAKA_AT.yaw);
    return { x: p.x + c * side + s * ahead, z: p.z - s * side + c * ahead };
  }
  /** Past the free end of the beam, on the way on. */ static readonly past = by(GRIP - BACK + 1.3, -0.4);
}
