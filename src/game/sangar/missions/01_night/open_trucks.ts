import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import type { Rig } from '../../../../actors/rig';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { Glow } from '../../glow';
import { aim0, hold } from '../../hold';
import { Torch } from './open_torch';
import { flat, V, wrap } from '../../noise';
import { rifle } from '../../props';
import { rank } from '../../../../actors/people';
import { cries, says, told } from './act';
import { goal, head, night, on, SLUNG } from './night';
import { BEHIND } from './open_place';
import { CAUGHT, GOAL, LABEL, TIP } from './open_words';
import { NOOK } from './place';
/** Where the third truck comes to a stand, where its man stands with his light, and where he looks first. */
const STOP = -173,
  /** north of the house */ ROUNDS_IT = -184,
  STAND = { x: -309.5, z: -161.2 },
  /** his light: along the wall of the house to its corner, down the lane, over to its other side, and back to the corner. Seconds to get there, and to stay */ SWEEP: [
    { x: number; z: number },
    number,
    number,
  ][] = [
    [{ x: -314, z: -165.5 }, 0.8, 0.3],
    [{ x: -324, z: -163 }, 1.8, 0.8],
    [{ x: -332, z: -160.4 }, 1.3, 0.7],
    [{ x: -319, z: -163.4 }, 1.6, 0.4],
  ],
  /** then he comes to the corner and shines round it, close past whoever stands behind the wall */ PEEK = { x: -316, z: -162.1 },
  ROUND: typeof SWEEP = [
    [{ x: -326, z: -163.2 }, 0.9, 0.4],
    [{ x: -323, z: -164.6 }, 1.4, 1.5],
    [{ x: -328, z: -160.6 }, 1, 0.5],
  ];
/** Two on each open bed, back to back. */
const SEATS = [
  [0.5, 0.25],
  [-0.5, -0.5],
];
export class Convoy {
  private men = new Map<Vehicle, Person[]>();
  private glow: Glow;
  private n;
  /** the truck stands and he searches the wall */ stands = false;
  done = false;
  /** he has gone round the house and is behind them all; and over the road */ slipped = false;
  past = false;
  private torch: Torch | null = null;
  /** the man who searches has found him */ private out = false;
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
    void this.knocks(this.n.column.at(-1)!).catch(() => {});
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
  /** The third one stops beside him, and everything behind it. A man gets down and searches with his light. */
  async stop() {
    const { m, n } = this,
      g = m.g,
      P = g.player,
      v = n.column.find((q) => q.id === 'column2');
    if (!v) return void (this.done = true);
    /* the man on the bed has seen him, and beats on the roof of the cab */ await m.until(() => v.position.z > STOP - 10);
    cries(m, '3.2');
    await m.until(() => v.position.z > STOP);
    const held = n.column.filter((q) => q.position.z <= v.position.z + 0.1);
    n.halt(held);
    this.stands = true;
    g.audio.play('truck_stop', { pos: v.position.clone() });
    if (this.past) return;
    goal(m, GOAL.still);
    /* it must not call him away from where he lies */ if (flat(P.position, NOOK) > 3) g.ui.unmark('goal');
    const he = this.men.get(v)![1],
      gun = he.held!.o,
      aim = aim0();
    await m.wait(1.1);
    await this.hop(he, v, true);
    he.stands(on(m, { x: v.position.x - 1.9, z: v.position.z + 1.2 }), -Math.PI / 2);
    he.aboard = null;
    he.held = null;
    void he.play(null);
    aim.k = 1;
    he.act = (r: Rig) => hold(r, gun, aim);
    says(m, '3.3', '3.4');
    this.tells();
    const torch = (this.torch = new Torch(m, he, gun, aim, this.glow, () => combat(m.g).me.lit));
    torch.found = () => {
      this.out = true;
      m.tip = torch.bright > 0.55 ? TIP.lit : TIP.close;
      cries(m, '3.x');
      n.eyes.raise();
      void this.hunts(he, torch).catch(() => {});
    };
    const back = [{ x: v.position.x - 1.9, z: v.position.z + 1.2 }],
      calm = () => !this.out && !torch.saw;
    await this.goes(he, STAND, torch);
    for (const [q, secs, rest] of SWEEP) if (calm()) await this.shines(he, torch, q, secs, rest);
    if (calm()) {
      await m.wait(0.4);
      back.push(STAND);
      torch.want = null;
      await this.goes(he, PEEK, torch);
      for (const [q, secs, rest] of ROUND) if (calm()) await this.shines(he, torch, q, secs, rest);
    }
    /* back to the truck, as often as he sees nothing more */ for (let asked = false; !this.out;) {
      if (torch.saw) {
        back.push({ x: he.position.x, z: he.position.z });
        await this.search(he, torch);
        continue;
      }
      if (!asked) {
        asked = true;
        /* the driver has waited long enough; he answers as he walks back */ says(m, '3.5', '3.6', '3.7');
        await m.wait(1.4);
        continue;
      }
      torch.want = null;
      const q = back.at(-1);
      if (!q) break;
      await this.goes(he, q, torch);
      if (!torch.saw) back.pop();
    }
    if (this.out) return;
    torch.off();
    he.act = null;
    he.held = { o: gun, k: 'Spine2', off: SLUNG };
    await this.hop(he, v, false);
    this.sits(he, v, SEATS[1]);
    await m.until(() => !g.ui.talking);
    await m.wait(0.3);
    /* they don't drive off before he is over the road, unless he dawdles; then they stand there until he is out of sight */ let t = 0;
    await m.until((dt) => this.past || !this.slipped || (t += dt) > 30);
    if (this.past) return;
    n.go(held);
    this.stands = false;
    this.done = true;
  }
  /** While he searches the lane the way behind the last truck is free; whoever stays in his corner is safe too, if he keeps out of the light. */
  private tells() {
    if (this.past) return;
    this.n.dog.heel();
    head(this.m, GOAL.slip, BEHIND, LABEL.over, false);
  }
  /** He is on his way round. `over`: beyond the road, behind them all. */
  slips(over: boolean) {
    if (!this.stands && !this.done) return;
    this.slipped ||= this.m.g.player.position.z < ROUNDS_IT;
    this.past ||= over;
  }
  /** Out of sight: nothing of them comes on to the bridge any more. */
  ends() {
    const { m, n } = this;
    this.out = true;
    this.torch?.off();
    for (const v of n.column.splice(0)) {
      m.cars.delete(v.id);
      v.remove();
    }
  }
  /** He has seen something there: his light goes to it, he follows it, and looks round the place. */
  private async search(he: Person, torch: Torch) {
    const { m } = this,
      p = he.position;
    torch.saw = false;
    if (!this.past) goal(m, GOAL.seen);
    const there = () => Math.atan2(torch.last.x - p.x, torch.last.z - p.z);
    let t = 0;
    void he.walkTo(p.x, p.z);
    await m.until((dt) => {
      torch.want = there();
      return this.out || (t += dt) > 1;
    });
    if (this.out) return;
    const l = flat(p, torch.last),
      far = Math.min(l - 1.2, 15);
    if (far > 0.8) {
      const q = { x: p.x + ((torch.last.x - p.x) * far) / l, z: p.z + ((torch.last.z - p.z) * far) / l },
        a = there();
      await this.goes(he, q, torch, () => {
        /* close to it the direction says nothing */ torch.want = flat(p, torch.last) > 2 ? there() : a;
      });
    }
    const a = torch.want ?? he.yaw;
    for (const [d, secs, rest] of [
      [0.9, 0.9, 0.5],
      [-0.9, 1.3, 0.5],
      [0, 0.8, 0.2],
    ])
      if (!this.out && !torch.saw) await this.turns(torch, a + d, secs, rest);
    if (!this.out && !torch.saw) this.tells();
  }
  /** Found: he runs after him and shoots whenever he sees him. */
  private async hunts(he: Person, torch: Torch) {
    const { m } = this,
      P = m.g.player;
    let t = 0,
      step = 0;
    await m.until((dt) => {
      t += dt;
      if ((step -= dt) <= 0) {
        step = 0.5;
        const near = torch.sight.part > 0.3 && torch.sight.far < 12;
        void he.walkTo(near ? he.position.x : P.position.x, near ? he.position.z : P.position.z, { run: true, stop: 1.5 });
      }
      return t > 12 || P.state === 'dead';
    });
    if (P.state !== 'dead') m.fail(CAUGHT);
  }
  private shines(he: Person, torch: Torch, q: { x: number; z: number }, secs: number, rest: number) {
    return this.turns(torch, Math.atan2(q.x - he.position.x, q.z - he.position.z), secs, rest);
  }
  /** His light goes over to that direction and stays there a while, unless it finds something on the way. */
  private async turns(torch: Torch, yaw: number, secs: number, rest: number) {
    const a = torch.want ?? torch.yaw,
      d = wrap(yaw - a);
    let t = 0;
    await this.m.until((dt) => {
      t += dt;
      const u = Math.min(1, t / secs);
      torch.want = a + d * u * u * (3 - 2 * u);
      return this.out || torch.saw || t > secs + rest;
    });
  }
  /** He walks there, until he sees something. */
  private async goes(q: Person, { x, z }: { x: number; z: number }, torch: Torch, each = () => {}) {
    if (this.out) return;
    let t = 0,
      there = false;
    const most = 3 + flat(q.position, { x, z });
    void q.walkTo(x, z, { stop: 0.5 }).then(() => (there = true));
    await this.m.until((dt) => {
      each();
      return there || this.out || torch.saw || (t += dt) > most;
    });
  }
  /** Somebody beats against the wall of the last truck from inside while it rolls past, or when Arman comes by behind it. */
  private async knocks(v: Vehicle) {
    const { m } = this,
      g = m.g;
    await m.until(() => (this.stands && flat(m.g.player.position, v.position) < 22) || (this.done && !this.past && v.position.z > NOOK.z - 22));
    let said = false;
    for (let i = 0; i < 6 && v.position.z < NOOK.z + 34; i++) {
      for (let k = 0; k < 3; k++) {
        g.audio.play('door_wood_blows', { pos: v.position.clone().setY(v.position.y + 1.4), vol: 1.6, rate: 0.8 });
        await m.wait(0.32);
      }
      if (i === 1 && !said) {
        said = true;
        void told(m, '3.8')
          .then(() => told(m, '3.9'))
          .catch(() => {});
      }
      await m.wait(0.55);
    }
  }
}
