import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { SOLID } from '../../../../core/physics';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { Glow, TONES } from '../../glow';
import { aim0, hold, muzzle } from '../../hold';
import { flat, V } from '../../noise';
import { rifle } from '../../props';
import { rank } from '../../../../actors/people';
import { chat, goal, night, on, SLUNG } from './night';
import { GOAL, HALT } from './open_words';
import { NOOK } from './place';
/** Where the third truck comes to a stand, where its man stands with his light, and where he looks first. */
const STOP = -173,
  STAND = { x: -309.5, z: -161.2 },
  /** whoever is not to be seen from there has hidden further back: he comes round the corner, and on between the houses */ ROUND = [
    { x: -318.5, z: -162.6 },
    { x: -332, z: -164.8 },
  ],
  FROM = -0.75,
  /** the light stays so far beside him, radians */ SHORT = 0.13;
/** Two on each open bed, back to back. */
const SEATS = [
  [0.5, 0.25],
  [-0.5, -0.5],
];
/** Seconds of moving beside the light until he is found. */
const NERVE = 0.45;
export class Convoy {
  private men = new Map<Vehicle, Person[]>();
  private glow: Glow;
  private n;
  /** the truck stands and he searches the wall */ stands = false;
  done = false;
  private moved = 0;
  private hit = 0;
  constructor(private m: Run) {
    const g = m.g;
    this.n = night(m);
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    }, true);
    this.n.column.forEach((v, i) => {
      if (v.kind !== 'truck')
        this.men.set(
          v,
          SEATS.map((s, k) => this.rides(v, 'crew' + i + k, i * 2 + k, s)),
        );
    });
    m.each(() => {
      for (const [v, l] of this.men)
        if (m.cars.get(v.id) !== v) {
          this.men.delete(v);
          l.forEach((q) => this.drop(q));
        }
    }, true);
  }
  private drop(q: Person) {
    if (q.gone) return;
    q.aboard = null;
    q.remove();
    this.m.people.delete(q.id);
  }
  private rides(v: Vehicle, id: string, i: number, seat: number[]) {
    const { m } = this,
      { model, look } = rank('soldier', i + 2),
      n = m.person(id, model, '', { x: v.position.x, z: v.position.z, y: v.position.y, yaw: v.yaw }, { look }) as unknown as Person,
      gun = rifle(true);
    n.through = 1e9;
    n.root.add(gun);
    m.g.engine.adopt(gun);
    n.held = { o: gun, k: 'Spine2', off: SLUNG };
    this.sits(n, v, seat);
    return n;
  }
  private sits(n: Person, v: Vehicle, [x, z]: number[]) {
    void n.play('sit_ground', { loop: true });
    n.aboard = (p) => {
      p.copy(v.cargo.position).add(V(x, 0.02, z));
      v.root.localToWorld(p);
      return v.yaw - Math.sign(x) * 1.57;
    };
  }
  /** From the bed to the ground, or back, in an arc. */
  private async hop(n: Person, v: Vehicle, down: boolean) {
    const bed = v.root.localToWorld(V(-0.5, 0.02, -0.5).add(v.cargo.position)),
      foot = on(this.m, { x: v.position.x - 1.9, z: v.position.z + 1.2 });
    let u = 0;
    const [a, b] = down ? [bed, foot] : [foot, bed];
    void n.play('jump_start');
    n.aboard = (p) => {
      p.lerpVectors(a, b, u).y += 0.45 * Math.sin(u * Math.PI);
      return -Math.PI / 2;
    };
    await this.m.until((dt) => (u = Math.min(1, u + dt / 0.8)) >= 1);
  }
  /** The third one stops beside him, and everything behind it. A man shines along the wall; whoever moves is found. */
  async stop() {
    const { m, n } = this,
      g = m.g,
      P = g.player,
      D = n.dog,
      v = n.column.find((q) => q.id === 'column2');
    if (!v) return void (this.done = true);
    await m.until(() => v.position.z > STOP);
    const held = n.column.filter((q) => q.position.z <= v.position.z + 0.1);
    n.halt(held);
    this.stands = true;
    g.audio.play('truck_stop', { pos: v.position.clone() });
    goal(m, GOAL.still);
    /* it must not call him away from where he lies */ if (flat(P.position, NOOK) > 3) g.ui.unmark('goal');
    const he = this.men.get(v)![1],
      gun = he.held!.o,
      aim = aim0();
    let off = FROM,
      out = false,
      lit = false;
    await m.wait(1.1);
    if (flat(D.position, P.position) < 3) D.calm(30);
    await this.hop(he, v, true);
    he.stands(on(m, { x: v.position.x - 1.9, z: v.position.z + 1.2 }), -Math.PI / 2);
    he.aboard = null;
    he.held = null;
    void he.play(null);
    aim.k = 1;
    he.act = (r: Rig) => hold(r, gun, aim);
    const spot = V(),
      eye = V(),
      dir = V();
    const chest = () => V(P.position.x, P.position.y + 0.65, P.position.z);
    m.each((dt) => {
      const l = this.glow;
      l.begin();
      if (lit && !he.gone && dt) {
        muzzle(gun, eye);
        const to = Math.atan2(P.position.x - he.position.x, P.position.z - he.position.z),
          c = chest(),
          d = flat(c, he.position);
        dir.set(c.x - eye.x, 0, c.z - eye.z).normalize();
        const sees = !g.physics.raycast(V(eye.x, c.y + 0.3, eye.z), dir, Math.max(0.1, d - 0.9), SOLID) && d < 26,
          steps = Math.hypot(g.input.move.x, g.input.move.y) > 0.2,
          quiet = !steps && (D.calmed || (P.crouching && Math.hypot(P.velocity.x, P.velocity.z) < 0.4));
        if (steps && D.calmed) D.calm(0);
        this.moved = quiet || !sees ? Math.max(0, this.moved - dt * 0.5) : this.moved + dt;
        if (this.moved > NERVE * (m.tries > 1 ? 2 : 1) && !out) {
          out = true;
          m.warn(HALT.there);
          n.eyes.raise();
        }
        const yaw = out ? to : to + off;
        he.faceTo(V(he.position.x + Math.sin(yaw) * 5, he.position.y, he.position.z + Math.cos(yaw) * 5));
        dir.set(Math.sin(yaw), -0.06, Math.cos(yaw)).normalize();
        const w = g.physics.raycast(eye, dir, 24, SOLID),
          far = w ? w.dist : 24;
        l.field(eye.x, eye.z, yaw, 0.12, far, TONES.beam, 0.4, true);
        l.cone(eye, yaw, 0.06, Math.min(far, 14), 0.11, TONES.beam, 0.16);
        if (w) l.spot(spot.copy(w.point).addScaledVector(w.normal, 0.03), w.normal, 0.25 + far * 0.1, TONES.beam, 0.85);
        l.flash(eye, 0.12, TONES.beam, 1.2);
        if (out && (this.hit -= dt) <= 0) {
          this.hit = 0.3;
          g.audio.play('gun_auto', { pos: eye });
          l.flash(eye, 0.34, TONES.fire, 1.4, 5, g.time * 60);
          P.damage(26, he.position);
        }
      }
      l.end();
    }, true);
    await this.goes(he, STAND.x, STAND.z);
    lit = true;
    /** from there his light falls on him */ const finds = () => {
      const c = chest(),
        d = flat(c, he.position);
      dir.set(c.x - he.position.x, 0, c.z - he.position.z).normalize();
      return d < 16 && !g.physics.raycast(V(he.position.x, c.y + 0.3, he.position.z), dir, Math.max(0.1, d - 0.9), SOLID);
    };
    const back: { x: number; z: number }[] = [];
    for (const q of ROUND) {
      if (out || finds()) break;
      back.unshift(back.length ? ROUND[0] : STAND);
      await this.goes(he, q.x, q.z);
    }
    /* along the wall in three goes, the last one slow */ for (const [to, secs, rest] of [
      [-0.5, 1.4, 0.5],
      [-0.3, 1.2, 0.8],
      [-SHORT, 2.2, 1.1],
    ]) {
      const a = off;
      let t = 0;
      await m.until((dt) => {
        t += dt;
        const u = Math.min(1, t / secs);
        off = a + (to - a) * u * u * (3 - 2 * u);
        return t > secs + rest;
      });
      if (to === -0.3) chat(m, HALT.now);
    }
    if (out) return;
    chat(m, HALT.saw);
    await m.wait(2.1);
    chat(m, HALT.village);
    await m.wait(1.5);
    lit = false;
    he.faceTo(null);
    const foot = { x: v.position.x - 1.9, z: v.position.z + 1.2 };
    for (const q of [...back, foot]) await this.goes(he, q.x, q.z);
    he.act = null;
    he.held = { o: gun, k: 'Spine2', off: SLUNG };
    await this.hop(he, v, false);
    this.sits(he, v, SEATS[1]);
    await m.wait(0.5);
    n.go(held);
    D.calm(1);
    this.stands = false;
    this.done = true;
    void this.knocks(n.column.at(-1)!).catch(() => {});
  }
  private async goes(q: Person, x: number, z: number) {
    let t = 0,
      there = false;
    const most = 3 + flat(q.position, { x, z });
    void q.walkTo(x, z, { stop: 0.5 }).then(() => (there = true));
    await this.m.until((dt) => there || (t += dt) > most);
  }
  /** Somebody beats against the wall of the last truck from inside while it rolls past. */
  private async knocks(v: Vehicle) {
    const { m } = this,
      g = m.g;
    await m.until(() => v.position.z > NOOK.z - 22);
    let said = false;
    for (let i = 0; i < 6 && v.position.z < NOOK.z + 34; i++) {
      for (let k = 0; k < 3; k++) {
        g.audio.play('door_wood_blows', { pos: v.position.clone().setY(v.position.y + 1.4), vol: 1.6, rate: 0.8 });
        await m.wait(0.32);
      }
      if (i === 1 && !said) {
        said = true;
        chat(m, HALT.inside);
      }
      await m.wait(0.55);
    }
  }
}
