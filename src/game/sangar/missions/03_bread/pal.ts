import type { Pair } from '../../../../core/read';
import { SOLID } from '../../../../core/physics';
import type { Run } from '../../../run';
import type { Gorgak } from '../../../team/wolf';
import type { Man, Squad } from '../../guards';
import { flat, V, wrap } from '../../noise';
import type { P2 } from './place';
import { SEND } from './around_words';
/** Arman points, and Gorgak goes: past a man, up to a place to howl from, or just there. Then he comes back and has to get his breath. */
export type Order = { kind: 'past'; k: Man } | { kind: 'howl' | 'there'; at: P2 };
/** m he is sent, s he rests beside Arman after it, and s he keeps away from a gun that has just been fired */
const FAR = 48,
  RESTS = 8,
  /** he can run so long beside Arman, s, then he has to lie down for so long */ BREATH = 6.5,
  LIES = 5,
  /** m/s above which it costs him breath */ RUNS = 3.6,
  SHY = 5,
  /** how near the middle of the picture a man or a place has to be */ MIDDLE = 0.965;
interface Told {
  go(o: Order): void;
  /** he is there: past the man, howling, or standing */ there(o: Order): void;
  /** he lies down to get his breath */ rests(beside: boolean): void;
}
export class Pal {
  order: Order | null = null;
  /** s until he can run again */ tired = 0;
  /** hangs in a net: nobody sends him */ held = false;
  /** what he would do where Arman looks now */ aim: Order | null = null;
  sent = 0;
  private shy = 0;
  private own: number;
  constructor(
    private m: Run,
    private D: Gorgak,
    private S: Squad,
    private perches: P2[],
    private told: Told,
  ) {
    const g = m.g,
      me = this;
    this.own = D.lame;
    g.interact.add({
      id: 'pal',
      pos: () => g.player.position,
      r: 4,
      get label(): Pair {
        return SEND[me.aim?.kind ?? 'there'];
      },
      priority: 1,
      enabled: () => this.free && !!(this.aim = this.pick()),
      run: () => this.aim && void this.send(this.aim).catch(() => {}),
    });
    m.after(() => g.interact.remove('pal'), true);
  }
  get free() {
    return (
      !this.order &&
      !this.held &&
      !this.shy &&
      this.down <= 0 &&
      this.tired <= 0 &&
      this.m.g.player.state === 'foot' &&
      flat(this.D.position, this.m.g.player.position) < 9
    );
  }
  /** Beside Arman: they want him alive, so nobody shoots. */ get shield() {
    return !this.order && !this.shy && flat(this.D.position, this.m.g.player.position) < 4;
  }
  private pick(): Order | null {
    const g = this.m.g,
      c = g.camera,
      P = g.player.position,
      eye = c.getWorldDirection(V()),
      seen = (x: number, y: number, z: number) => {
        const w = V(x, y, z).sub(c.position),
          l = w.length(),
          k = w.divideScalar(l).dot(eye);
        return k > MIDDLE && !g.physics.raycast(c.position, w, l - 0.8, SOLID) ? k : 0;
      };
    let best = 0,
      o: Order | null = null;
    for (const k of this.S.alive) {
      if (flat(k.pos, P) > FAR) continue;
      /* a head over the edge of the ground is enough */ const q = seen(k.pos.x, k.pos.y + (k.low ? 1 : 1.6), k.pos.z);
      if (q > best) [best, o] = [q, { kind: 'past', k }];
    }
    if (o) return o;
    for (const at of this.perches) {
      const l = flat(at, P);
      if (l < 9 || l > FAR + 20) continue;
      const q = seen(at.x, g.world.floorAt(at.x, at.z) + 2.4, at.z);
      if (q > best) [best, o] = [q, { kind: 'howl', at }];
    }
    if (o) return o;
    const r = g.physics.raycast(c.position, eye, FAR, SOLID);
    if (!r) return null;
    const at = c.position.clone().addScaledVector(eye, r.dist - 0.3),
      l = flat(at, P);
    return l > 6 && l < FAR && Math.abs(g.world.floorAt(at.x, at.z) - at.y) < 1 ? { kind: 'there', at: { x: at.x, z: at.z } } : null;
  }
  async send(o: Order) {
    const { m, D } = this,
      g = m.g;
    this.order = o;
    this.sent++;
    this.told.go(o);
    void g.player.play('point', { upper: true });
    await m.wait(0.35);
    try {
      if (o.kind === 'past') await this.past(o);
      else {
        const there = await m.guard(D.goTo(o.at.x, o.at.z, { run: true, stop: 0.9 }));
        if (there && !this.held) {
          if (o.kind === 'howl') D.act('howl');
          this.told.there(o);
          let t = 0;
          /* he waits there until one of them is too near */ await m.until(
            (dt) => (t += dt) > (o.kind === 'howl' ? 3.4 : 7) || this.held || this.S.alive.some((k) => flat(k.pos, D.position) < 6),
          );
        }
      }
    } finally {
      this.order = null;
      if (!m.over && !this.held) D.heel();
      this.tired = RESTS;
      this.breath = BREATH;
      this.lay = false;
    }
  }
  /** Three legs: with Arman running he comes along for a while, then he lies down where he is. */
  private winded(dt: number) {
    const { D } = this;
    if (this.down > 0) {
      if ((this.down -= dt) > 0 || this.held || this.order) return;
      this.breath = BREATH;
      D.heel();
      return;
    }
    if (this.order || this.held || this.shy) return;
    this.breath = Math.max(0, Math.min(BREATH, this.breath + (D.body.speed > RUNS ? -dt : D.body.speed < 2 ? dt * 0.9 : 0)));
    if (this.breath) return;
    this.down = LIES;
    void D.stay(D.position.x, D.position.z, undefined, 'lie');
    this.told.rests(flat(D.position, this.m.g.player.position) < 6);
  }
  private breath = BREATH;
  /** s he still lies there */ private down = 0;
  /** Close by him, barking, and on to where there is room, away from Arman. */
  private async past(o: { kind: 'past'; k: Man }) {
    const { m, D } = this,
      p = o.k.pos,
      P = m.g.player.position,
      a = Math.atan2(p.x - D.position.x, p.z - D.position.z),
      s = wrap(Math.atan2(p.x - P.x, p.z - P.z) - a) > 0 ? 1 : -1,
      by = { x: p.x + Math.cos(a) * 2.6 * s, z: p.z - Math.sin(a) * 2.6 * s };
    await m.guard(D.goTo(by.x, by.z, { run: true, stop: 1.6 }));
    if (this.held) return;
    D.act('bark');
    this.told.there(o);
    const nav = (m.g.npcs as unknown as { nav: { open(x: number, z: number, u: number, v: number, y: number): boolean } }).nav,
      from = D.position.clone();
    let to: P2 = by;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5])
      for (const l of [26, 18]) {
        const w = a + turn * s,
          q = { x: from.x + Math.sin(w) * l, z: from.z + Math.cos(w) * l };
        if (to === by && flat(q, P) > 14 && nav.open(from.x, from.z, q.x, q.z, from.y)) to = q;
      }
    if (to !== by) await m.guard(D.goTo(to.x, to.z, { run: true, stop: 1.5 }));
    if (this.held) return;
    D.act('bark');
    let t = 0;
    await m.until((dt) => (t += dt) > 3 || this.held || this.S.alive.some((k) => flat(k.pos, D.position) < 5.5));
  }
  private lay = true;
  /** Arman has fired: Gorgak runs from the noise, away from the men, and lies flat. */
  bang() {
    const { D } = this,
      P = this.m.g.player.position;
    if (this.order || this.held) return;
    const was = this.shy;
    this.shy = SHY;
    if (was) return;
    const foe = this.S.alive.slice().sort((a, b) => flat(a.pos, P) - flat(b.pos, P))[0]?.pos ?? P,
      w = Math.atan2(P.x - foe.x, P.z - foe.z) + 0.5;
    void D.stay(P.x + Math.sin(w) * 9, P.z + Math.cos(w) * 9, w + Math.PI, 'lie');
  }
  /** Nobody sends him any more. */
  end() {
    this.held = true;
    this.D.lame = this.own;
    this.D.heel();
  }
  update(dt: number) {
    const near = flat(this.D.position, this.m.g.player.position) < 6;
    if (this.shy && !this.held) {
      this.shy = Math.max(0, this.shy - dt);
      if (!this.shy) this.D.heel();
    }
    if (this.tired > 0 && near && !this.order && !this.held) {
      this.tired -= dt;
      if (!this.lay) {
        this.lay = true;
        this.told.rests(true);
      }
    }
    this.winded(dt);
    this.D.lame = Math.min(1, this.own + (this.tired > 0 ? 0.3 : 0.4 * (1 - this.breath / BREATH)));
  }
}
