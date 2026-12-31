import { combat } from '../../../../combat';
import { minds, type Rules, type Stop } from '../../../../combat/mind';
import { rank } from '../../../../actors/people';
import type { Hero } from '../../../../actors/player';
import { SOLID } from '../../../../core/physics';
import type { Run } from '../../../run';
import type { Gorgak } from '../../../team/wolf';
import { Man, Squad } from '../../guards';
import type { Glow, Tone } from '../../glow';
import { flat, Noise, V, wrap } from '../../noise';
import { HOT, KIND } from '../../pieces/aim';
import { hardy } from '../../pieces/hardy';
import { day, kept, type P2 } from './common';
import { LINES } from './lines';
import { Nets } from './nets';
import { Pal, type Order } from './pal';
import { HOWLS } from './place';
import { say, type Id } from './say';
/** Where each of the six walks on the bare top. The last two of the first list are in the ravine when the false trail has worked. */
const ROUNDS: [no: number, round: Stop[]][] = [
    [
      0,
      [
        { x: -2790, z: -97, wait: 4, yaw: 0.6 },
        { x: -2785, z: -89, wait: 6, yaw: 0.9 },
        { x: -2797, z: -89, wait: 8, yaw: -1.2 },
      ],
    ],
    [
      1,
      [
        { x: -2766, z: -80, wait: 8, yaw: 2.9 },
        { x: -2769, z: -72, wait: 8, yaw: 0.3 },
      ],
    ],
    [
      2,
      [
        { x: -2783, z: -62, wait: 6, yaw: 2.6 },
        { x: -2771, z: -57, wait: 8, yaw: 1.3 },
      ],
    ],
    [
      4,
      [
        { x: -2811, z: -99, wait: 5, yaw: -0.4 },
        { x: -2818, z: -84, wait: 5 },
        { x: -2811, z: -101, wait: 6, yaw: 2.6 },
      ],
    ],
    [
      3,
      [
        { x: -2761, z: -111, wait: 6, yaw: -1.7 },
        { x: -2762, z: -100, wait: 5, yaw: 0.8 },
      ],
    ],
    [
      5,
      [
        { x: -2806, z: -143, wait: 6, yaw: 2.8 },
        { x: -2786, z: -147, wait: 5, yaw: 2 },
        { x: -2797, z: -138, wait: 5, yaw: 0.1 },
      ],
    ],
  ],
  IN_RAVINE = [3, 5],
  /** the nets hang on these */ NETS = [1, 4, 2];
/** What he meets at first, and after two losses. */
const FIRST = { ...HOT, miss: 0, back: false, most: 3, hit: 1.6, gap: 0.55, sight: 25, hunt: 32, lazy: 36, aim: 0.55 },
  AGAIN = { ...KIND, back: false, sight: 20, hunt: 24, lazy: 50, aim: 0.25 },
  /** × how long they stand and look one way: long enough to creep to the next rock */ STANDS = 1.6;
/** s they run after Gorgak when he comes past, and when they only see him; how many at once */
const RUN = 8.5,
  GLIMPSE = 4,
  MOST = 3,
  /** m from the man he passes in which others come along */ WITH = 12,
  /** m a howl carries, less each time: they know it by then */ HOWL = [46, 34, 24],
  /** m at which they see him run alone */ SEE = 24,
  /** m from which they can hit him and spare the wolf */ SURE = 8.5,
  /** m within which nobody may see him go down from the pass */ CLOSE = 42,
  /** s until their eyes are used to the light after the fog */ BLINK = 14,
  /** whoever stands upright on one spot in the fight: s until they have his range and s until it is at its worst; × their hits, × the pause between two */
  RANGE = { from: 3, over: 2, hit: 4, gap: 0.3 },
  /** what is left of a blow: they are dressed for the mountain, and only one after the other comes near, because of the wolf */ COAT = 0.42;
/** the ring that shows where Gorgak would go */ const BLUE: Tone = [0.5, 0.75, 1];
type Why = 'wait' | 'bait' | 'net' | 'pull' | 'turn' | 'off';
export class Hunters {
  readonly S: Squad;
  readonly noise: Noise;
  readonly nets: Nets;
  readonly pal: Pal;
  readonly easy: boolean;
  private does = new Map<Man, { why: Why; till: number }>();
  private words: { k: Id; by: Man | null; till: number }[] = [];
  private said = new Set<Id>();
  private howls = 0;
  private t = 0;
  private pressT = 0;
  private spot = V();
  private still = 0;
  constructor(
    private m: Run,
    private D: Gorgak,
    /** he hangs in a net, he is free again, he is gone */ private on: (k: 'caught' | 'freed' | 'gone') => void,
  ) {
    const g = m.g,
      keep = kept(m);
    this.easy = m.tries > 1;
    const { aim, lazy: _, ...rules } = this.easy ? AGAIN : FIRST,
      noise = (this.noise = new Noise(g)),
      S = (this.S = new Squad(m, noise, rules));
    m.after(() => noise.clear());
    S.reach = () => 70;
    for (const [no, round] of ROUNDS) {
      /* two fewer also for whoever has lost here twice */ if ((keep.ravine || this.easy) && IN_RAVINE.includes(no)) continue;
      const { model, look } = rank('soldier', no),
        k = new Man(
          S,
          model as 'looter_a',
          look,
          round.map((q) => ({ ...q, wait: (q.wait ?? 3) * STANDS })),
        );
      k.no = no;
      S.men.push(k);
      this.take(k, 'wait', 1e9);
    }
    S.onRaise = (_p, by, seen) => {
      if (!seen) return;
      this.call('m3-95', by);
      this.call('m3-96');
      this.call('m3-97');
    };
    /* nobody runs up to a man with a rifle and beats him down */ hardy(m, S.men, this.easy, this.easy ? undefined : COAT);
    this.nets = new Nets(
      m,
      D,
      NETS.slice(keep.cut).flatMap((no) => S.men.filter((k) => k.no === no)),
      aim,
      {
        busy: (k, on) => (on ? this.take(k, this.nets.caught ? 'pull' : 'net', 1e9) : this.let(k)),
        thrown: () => this.call('m3-103'),
        caught: () => {
          this.pal.held = true;
          this.call('m3-104');
          if (!this.said.has('m3-106')) this.mine('m3-106');
          this.on('caught');
        },
        pulls: () => this.call('m3-105'),
        freed: () => {
          this.pal.held = false;
          this.mine('m3-107');
          this.on('freed');
        },
        gone: () => this.on('gone'),
      },
    );
    this.pal = new Pal(m, D, S, HOWLS, {
      go: () => this.mine('m3-94'),
      there: (o) => this.there(o),
      rests: (beside) => beside && !S.angry && (this.said.has('m3-108') ? this.mine('m3-109') : this.mine('m3-108')),
    });
    D.o.foes = () => (this.pal.order || S.angry ? [] : S.alive.map((k) => k.n));
    /* nobody strokes a wolf while men are after them */ D.o.stroked = () => !S.angry;
    m.after(
      combat(g).onNoise((_at, _loud, by) => {
        if (by !== combat(g).me) return;
        if (this.pal.shield && S.angry) this.call('m3-100');
        this.pal.bang();
      }),
      true,
    );
    const glow = (l: Glow) => {
      if (g.player.state === 'foot') noise.draw(l);
      const o = this.pal.free && this.pal.aim;
      if (!o) return;
      const at = o.kind === 'past' ? o.k.pos : o.at;
      l.ring(at.x, at.z, o.kind === 'howl' ? 1.1 : 0.75, 0.2, BLUE, 0.8);
    };
    day(m).extra.add(glow);
    m.after(() => (g.ui.unmark('dog'), g.ui.unmark('perch')), true);
    m.after(() => day(m).extra.delete(glow), true);
    m.after(() => ((g.player as unknown as Hero).mends = true), true);
    m.each((dt) => this.update(dt));
  }
  /** The fog has gone: now they look about. */
  begin() {
    const P = this.m.g.player.position,
      from = P.clone();
    let t = 0;
    this.m.each((dt) => {
      /* the morning waits for him: while he only looks at them from where the fog has left him, nobody finds him */ this.off ||=
        flat(P, from) > 2 || this.S.angry;
      /* whoever has seen him once does not lose him to the light again */ t = this.S.angry ? BLINK : this.off ? t + dt : 0;
      this.S.gloom = t < BLINK ? 0.2 + 0.8 * (t / BLINK) ** 2 : null;
    });
    for (const [k, j] of this.does) if (j.why === 'wait') this.let(k);
  }
  private take(k: Man, why: Why, till: number) {
    if (!k.s.resting) k.s.rest(true);
    this.does.set(k, { why, till });
  }
  /** Back to his round or into the fight; `look`: there he saw something last. */
  private let(k: Man, look?: P2) {
    if (!this.does.delete(k) || k.down) return;
    k.n.faceTo(null);
    void k.n.walkTo(k.pos.x, k.pos.z);
    k.s.rest(false);
    if (this.S.angry) k.head?.wake(0.4);
    else if (look) k.head?.hear(V(look.x, k.pos.y, look.z), 70, null);
  }

  // ---- what they say ----
  /** One after the other over their heads, each time by the man with this voice; when he has fallen the nearest one says it. */
  private call(k: Id, by: Man | null = null, secs = 6) {
    if (this.said.has(k)) return;
    this.said.add(k);
    this.words.push({ k, by: by ?? this.voice(k), till: this.m.g.time + secs });
  }
  private voice(k: Id): Man | null {
    const q = this.S.men[['one', 'two', 'three', 'four'].indexOf(LINES[k][0])];
    return q && !q.down ? q : this.nearest();
  }
  /** Somebody is on his heels: an awake man near enough has had him in his eyes a moment ago. */
  get chased() {
    const p = this.m.g.player.position;
    if (this.S.alive.some((k) => k.head?.awake && k.sees && flat(k.pos, p) < CLOSE)) this.seenT = this.m.g.time;
    return this.m.g.time - this.seenT < 2.5;
  }
  private seenT = -99;
  nearest(p: P2 = this.m.g.player.position): Man | null {
    return this.S.alive.sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0] ?? null;
  }
  private mine(k: Id) {
    if (this.said.has(k)) return;
    this.said.add(k);
    say(this.m, k);
  }
  private speak() {
    const w = this.words[0];
    if (w && (!w.by || w.by.down || this.m.g.time > w.till || day(this.m).said.shout(w.k, w.by.n))) this.words.shift();
  }

  // ---- what Gorgak does to them ----
  private there(o: Order) {
    const { D, S, m } = this,
      now = m.g.time;
    if (o.kind === 'past') {
      if (o.k.down) return;
      for (const k of S.alive
        .filter((q) => flat(q.pos, o.k.pos) < WITH)
        .sort((a, b) => flat(a.pos, o.k.pos) - flat(b.pos, o.k.pos))
        .slice(0, MOST))
        this.after(k, RUN);
    } else if (o.kind === 'howl') {
      const r = HOWL[Math.min(this.howls++, 2)] * (this.easy ? 1.25 : 1);
      for (const k of S.alive) {
        if (this.does.has(k) || flat(k.pos, D.position) > r) continue;
        if (k.head?.awake) {
          /* in the fight he only turns round for a moment */ this.take(k, 'turn', now + 2.6);
          k.n.faceTo(D.position.clone());
        } else k.head?.hear(D.position, 80, null);
      }
      this.call(this.howls > 1 ? 'm3-102' : 'm3-101', this.nearest(D.position));
    }
  }
  /** He runs after Gorgak for a while. */
  private after(k: Man, secs: number) {
    const j = this.does.get(k);
    if (j && j.why !== 'bait') return;
    this.take(k, 'bait', this.m.g.time + secs);
    this.call('m3-98');
  }
  private sees(k: Man) {
    const p = this.D.position,
      l = flat(k.pos, p);
    if (l > SEE || (l > 5 && Math.abs(wrap(Math.atan2(p.x - k.pos.x, p.z - k.pos.z) - k.n.yaw)) > 1)) return false;
    const a = V(k.pos.x, k.pos.y + 1.6, k.pos.z),
      b = V(p.x, p.y + 0.6, p.z).sub(a),
      d = b.length();
    return !this.m.g.physics.raycast(a, b.divideScalar(d), d - 0.4, SOLID);
  }
  private busy(why: Why) {
    let n = 0;
    for (const j of this.does.values()) if (j.why === why) n++;
    return n;
  }

  // ---- each frame ----
  private update(dt: number) {
    const { S, D, nets, pal } = this,
      P = this.m.g.player,
      now = this.m.g.time;
    this.noise.update(dt);
    S.update(dt);
    pal.update(dt);
    nets.update(dt);
    this.speak();
    this.signs();
    if (this.over || (this.t -= dt) > 0) return;
    this.t = 0.25;
    const shield = pal.shield,
      alone = !shield && !nets.caught && !D.gone && flat(D.position, P.position) > 6;
    for (const [k, j] of this.does) {
      if (k.down) this.does.delete(k);
      else if (j.why === 'turn' && now > j.till) this.let(k);
      else if (j.why === 'bait') {
        if (now > j.till || !alone) this.let(k, D.position);
        else if (!nets.try(k) && flat(k.pos, D.position) > 1.8) void k.n.walkTo(D.position.x, D.position.z, { run: true, stop: 1.5 });
      }
    }
    for (const k of S.alive) {
      const no = shield && flat(k.pos, P.position) > SURE;
      /* he has come near enough to shoot past the wolf */ if (!no && k.s.fire === 'hold' && k.head?.role === 'press') k.head.take('near');
      k.s.fire = no ? 'hold' : 'free';
    }
    if (alone) for (const k of S.alive) if (!this.does.has(k) && this.busy('bait') < MOST && this.sees(k)) this.after(k, GLIMPSE);
    if (nets.caught) nets.come(S.alive.sort((a, b) => flat(a.pos, D.position) - flat(b.pos, D.position)));
    if (shield && S.angry) this.close(now);
    this.idle(0.25);
    this.range(0.25);
  }
  /** Where he is while he is away from Arman, and from where he would howl. */
  private signs() {
    const { ui, world } = this.m.g,
      { pal, D } = this,
      away = !this.nets.caught && !D.gone && flat(D.position, this.m.g.player.position) > 7,
      a = pal.free && pal.aim?.kind === 'howl' ? pal.aim.at : null;
    if (away !== this.shown.away) {
      this.shown.away = away;
      if (away) ui.mark({ id: 'dog', pos: () => D.position, kind: 'place', label: ['Gorgak'] });
      else ui.unmark('dog');
    }
    if (a === this.shown.perch) return;
    this.shown.perch = a;
    if (a) ui.mark({ id: 'perch', pos: V(a.x, world.floorAt(a.x, a.z) + 1, a.z), kind: 'place' });
    else ui.unmark('perch');
  }
  private shown: { away: boolean; perch: P2 | null } = { away: false, perch: null };
  /** They must not shoot: whoever has a net comes near enough to throw it, or the nearest one until he can shoot past the wolf. */
  private close(now: number) {
    const { S, nets, D } = this,
      up = S.alive.filter((k) => k.head?.awake && !this.does.has(k));
    if (up.length) this.call('m3-99');
    for (const k of up) if (nets.has(k) && nets.try(k)) return;
    if (now < this.pressT || nets.caught) return;
    this.pressT = now + 2;
    const l = up.sort((a, b) => flat(a.pos, D.position) - flat(b.pos, D.position)),
      k = l.find((q) => nets.has(q)) ?? l[0];
    if (k && !l.some((q) => q.head?.role === 'press')) k.head?.take('press');
  }
  /** Whoever only sits there is found: they go through the place where he has been for so long. */
  private idle(dt: number) {
    if (!this.off) return;
    const p = this.m.g.player.position;
    if (flat(p, this.spot) > 7) {
      this.spot.copy(p);
      this.still = 0;
    } else if ((this.still += dt) > (this.easy ? AGAIN : FIRST).lazy && !this.S.angry && !this.busy('wait')) {
      this.still -= 14;
      this.S.rouse(p, 90);
    }
  }
  /** On his feet in the open he is safe nowhere for long, and no wound closes there; behind a rock, low or on the move he is. Whoever frees Gorgak must stand, and whoever has lost twice may. */
  private range(dt: number) {
    const { S, D, nets, m } = this,
      P = m.g.player as unknown as Hero,
      p = P.position,
      R = minds(m.g).rules,
      by = S.angry && S.alive.filter((k) => k.head?.awake).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0];
    if (this.easy) return;
    /* new ones when he changes how hard the game is */ if (this.fair?.of !== R) this.fair = { of: R, hit: R.hit, gap: R.gap };
    const chest = V(p.x, p.y + 1.1, p.z);
    if (
      !by ||
      P.crouching ||
      flat(p, this.feet) > 2 ||
      (nets.caught && flat(p, D.position) < 3) ||
      m.g.physics.raycast(
        chest,
        V(by.pos.x, by.pos.y + 1.1, by.pos.z)
          .sub(chest)
          .normalize(),
        3,
        SOLID,
      )
    ) {
      this.feet.copy(p);
      this.stood = 0;
    } else this.stood += dt;
    const k = Math.min(1, Math.max(0, (this.stood - RANGE.from) / RANGE.over));
    R.hit = this.fair.hit * (1 + (RANGE.hit - 1) * k);
    R.gap = this.fair.gap * (1 + (RANGE.gap - 1) * k);
    P.mends = !k;
  }
  private feet = V();
  private stood = 0;
  private fair: { of: Rules; hit: number; gap: number } | null = null;
  /** Called off: they stop where they are. */
  halt() {
    combat(this.m.g).calm(40);
    this.words = [];
    this.over = true;
    (this.m.g.player as unknown as Hero).mends = true;
    for (const k of this.S.alive) {
      this.take(k, 'off', 1e9);
      k.n.faceTo(null);
      void k.n.walkTo(k.pos.x, k.pos.z);
    }
  }
  private over = false;
  /** he has set off */ private off = false;
  /** And run back over the hill. */
  leave() {
    const m = this.m,
      P = m.g.player.position;
    this.S.alive.forEach((k, i) => {
      void m
        .wait(0.3 * i)
        .then(() => k.n.walkTo(-2806 + i * 5, -146 - i * 3, { run: true, stop: 2 }))
        .catch(() => {});
    });
    m.each(() => {
      for (const k of this.S.alive) if (flat(k.pos, P) > 62) k.leave();
    }, true);
  }
}
