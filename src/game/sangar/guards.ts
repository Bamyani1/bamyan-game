import { combat, type Soldier } from '../../combat';
import { elements } from '../../combat/elements';
import { arm, KINDS, type Kind } from '../../combat/foe';
import { minds, type Mind as Head, type Rules, type Stop } from '../../combat/mind';
import { carry } from '../../combat/mind/senses';
import { soldier, type Man as Trooper } from '../../combat/soldier';
import { PACE } from '../../combat/view/link';
import { next } from '../../core/next';
import { G, SOLID } from '../../core/physics';
import type { Person } from '../../actors/person';
import type { Hero } from '../../actors/player';
import type { Run } from '../run';
import { TONES, type Glow } from './glow';
import { flat, V, wrap, type Noise } from './noise';
import { THEM } from './words';
/** The guards of a night: their rounds, their marks, who has fallen, and what they have noticed together. What each of them thinks is combat/mind, how he shoots and falls is combat/soldier.ts. */
export type Mind = 'round' | 'look' | 'fight' | 'hunt';
type V3 = ReturnType<typeof V>;
type P2 = { x: number; z: number };
const SIGHT = 17,
  LAMP = 0.75,
  HUNT = 17,
  PACK = 'guards',
  /** the ground they know reaches 60 m round the player: from further off they are led nearer */ FAR = 53,
  NEAR = 46;
const a = V(),
  b = V();
let serial = 0;
export class Man {
  readonly id = 'guard' + serial++;
  readonly n: Person;
  readonly s: Soldier;
  /** which of the six rounds is his, for the save; -1 for those who come later */ no = -1;
  /** he went down without a sound */ mute = false;
  private done = false;
  /** which way he stood when he came to his place: from there he looks about to both sides */ private faced: number;
  private went = false;
  private led: { t: number; at: V3; since: number } | null = null;
  private off: () => void;
  constructor(
    private q: Squad,
    model: 'looter_a' | 'looter_b',
    look: number,
    readonly round: Stop[],
    y?: number,
    kind?: Kind,
  ) {
    const m = q.m,
      g = m.g,
      p = round[0],
      n = (this.n = m.person(
        this.id,
        model,
        THEM.one,
        { x: p.x, z: p.z, y: y ?? g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 },
        { look, health: kind ? KINDS[kind].health : 100 },
      ) as unknown as Person);
    const o = { id: this.id, grenades: 0 },
      join = { squad: PACK, round };
    this.s = kind ? arm(g, n, kind, o, join) : soldier(g, n, { side: 'them', gun: 'ak', ...o }, join);
    /* the lamp on his chest shows him too */ (this.s as Trooper).lamp = LAMP;
    this.faced = p.yaw ?? 0;
    this.mark();
    g.interact.add({
      id: this.id,
      pos: () => n.position,
      /* he comes quicker with the new speeds: the same time for the key */ r: next.on ? 2.1 : 1.75,
      label: ['Knock him out', 'بی‌هوشش کن'],
      priority: 6,
      enabled: () => !this.down && !this.s.resting && !this.head?.awake && this.behind() && g.player.state === 'foot',
      run: () => void this.choke(),
    });
    this.off = () => {
      g.interact.remove(this.id);
      g.ui.unmark(this.id);
    };
    m.after(this.off);
  }
  mark() {
    const g = this.q.m.g,
      n = this.n;
    g.ui.unmark(this.id);
    g.ui.mark({
      id: this.id,
      pos: () => n.position,
      kind: 'enemy',
      facing: this.q.hot ? undefined : () => n.yaw,
      sight: () => this.head?.senses.range(combat(g).me, false) ?? SIGHT,
      near: this.q.reach(this),
    } as never);
  }
  get head(): Head | undefined {
    return minds(this.q.m.g).of(this.s);
  }
  get down() {
    return !this.s.alive;
  }
  get pos() {
    return this.n.position;
  }
  get low() {
    return this.s.crouching;
  }
  get going() {
    return this.s.moving;
  }
  /** The one who fights. */ private get eye() {
    return this.head?.senses.traces.get(combat(this.q.m.g).me);
  }
  /** 0..1: how nearly he has noticed him. */ get sus() {
    return this.head?.awake || this.s.resting || this.n.caught ? 0 : (this.eye?.sure ?? 0);
  }
  get sees() {
    return !!this.eye?.sees;
  }
  get mind(): Mind {
    const h = this.head;
    return this.led ? 'hunt' : !h ? 'round' : h.awake ? (h.squad.phase === 'search' ? 'hunt' : 'fight') : h.doing === 'look' ? 'look' : 'round';
  }
  /** The stop of his round he goes to or stands at, and seconds until he leaves it. */ get i() {
    return this.head?.i ?? 0;
  }
  get rest() {
    const h = this.head,
      q = this.round[this.i];
    if (!h || !q || this.mind !== 'round') return 0;
    return this.going ? flat(this.pos, q) / 1.5 + (q.wait ?? 3) : Math.max(0, h.until - this.q.m.g.time);
  }
  /** "Now, go": he looks elsewhere long enough to creep from `a` to `b`, also for somebody who sets off two seconds late. */
  free(from: P2, to: P2): boolean {
    if (this.down) return true;
    const h = this.head,
      g = this.q.m.g,
      me = combat(g).me,
      r = this.round,
      q = r[this.i],
      v = next.on ? PACE.crouch : 1.25,
      l = flat(from, to),
      T = l / v + 2;
    if (!h || !q || this.mind !== 'round' || this.sus > 0.1 || this.rest < T) return false;
    const p = this.pos,
      way = this.going ? flat(p, q) : 0,
      heard = carry(v, true) * elements(g).hush(from, p),
      there = q.yaw ?? (way ? Math.atan2(q.x - p.x, q.z - p.z) : this.faced),
      max = h.senses.range(me, false) * (me.crouching ? 1 : 0.7);
    for (let t = 0; t <= T; t += 0.4) {
      const u = way ? Math.min(1, (t * 1.5) / way) : 1,
        x = p.x + (q.x - p.x) * (way ? u : 0),
        z = p.z + (q.z - p.z) * (way ? u : 0),
        yaw = u < 1 ? Math.atan2(q.x - p.x, q.z - p.z) : there,
        /* standing he looks about to both sides */ more = u < 1 ? 0.15 : 0.75;
      for (const late of [0, 2]) {
        const k = Math.max(0, Math.min(1, ((t - late) * v) / (l || 1))),
          X = from.x + (to.x - from.x) * k,
          Z = from.z + (to.z - from.z) * k,
          d = Math.hypot(X - x, Z - z);
        if (d < heard) return false;
        if (d > max || Math.abs(wrap(Math.atan2(X - x, Z - z) - yaw)) > (d > max * 0.55 ? 0.65 : 1.3) + more) continue;
        a.set(x, p.y + 1.6, z);
        b.set(X, g.world.floorAt(X, Z, p.y + 1) + 0.9, Z).sub(a);
        const far = b.length();
        if (!g.physics.raycast(a, b.divideScalar(far), far, SOLID | G.PROP)) return false;
      }
    }
    return true;
  }
  private behind() {
    const P = this.q.m.g.player.position,
      p = this.pos,
      y = this.n.yaw;
    return Math.cos(y) * (P.z - p.z) + Math.sin(y) * (P.x - p.x) < 0.15 && Math.abs(P.y - p.y) < 1.2;
  }
  /** An arm round his neck; where there is no room to let him down, a blow with the fist. */
  private async choke() {
    const g = this.q.m.g,
      P = g.player as unknown as Hero,
      t = g.time;
    this.mute = true;
    if (!(await P.takeDown(this.n)) && !this.down) {
      if (g.time - t > 0.2) return void (this.mute = false);
      void P.play('punch_r', { upper: true });
      g.audio.play('thud', { pos: this.pos, vol: 0.7 });
      this.s.take({
        at: this.s.eyes(V()),
        dir: V(Math.sin(this.n.yaw), -0.1, Math.cos(this.n.yaw)),
        zone: 'head',
        bone: 'Head',
        damage: 999,
        power: 0.6,
        by: null,
      });
    }
    this.q.noise.knock(4);
    this.q.quiet++;
  }
  /** Gone, as if he had never been there. */ leave() {
    this.done = true;
    this.off();
    this.s.remove();
    this.n.remove();
  }
  update(dt: number) {
    if (this.down) {
      if (!this.done) {
        this.done = true;
        this.led = null;
        this.off();
        if (this.n.down) this.q.onFallen(this);
      }
      return;
    }
    if (this.went && !this.going) this.faced = this.n.yaw;
    this.went = this.going;
    if (this.q.hot || this.led) this.lead(dt);
  }
  private lead(dt: number) {
    const q = this.q,
      P = q.m.g.player.position,
      p = this.pos,
      d = flat(p, P),
      s = this.s,
      now = q.m.g.time,
      L = this.led;
    if (!L) {
      if (d < FAR || s.resting) return;
      s.rest(true);
      this.led = { t: 0, at: p.clone(), since: now };
      return;
    }
    if (d < NEAR) {
      this.led = null;
      void this.n.walkTo(p.x, p.z);
      s.rest(false);
      return;
    }
    if (flat(p, L.at) > 4) {
      L.at.copy(p);
      L.since = now;
    } else if (now - L.since > 9) {
      /* shut in between the houses: while nobody looks he takes the way round and comes out of a door on the road */ L.since = now - 5;
      const o = q.wayRound(p);
      if (o) {
        p.set(o.x, q.m.g.world.floorAt(o.x, o.z), o.z);
        L.at.copy(p);
        L.since = now;
        L.t = 0;
      }
    }
    if ((L.t -= dt) <= 0) {
      L.t = 3;
      const w = Math.random() * 6.28;
      void this.n.walkTo(P.x + Math.cos(w) * 6, P.z + Math.sin(w) * 6, { run: true, stop: 1 });
    }
  }
  /** A lamp on his chest: it shows where he looks. */
  draw(l: Glow) {
    const n = this.n,
      c = this.q.m.g.camera.position;
    if (this.down || n.floored || n.caught || !n.rig || n.position.distanceToSquared(c) > 8100) return;
    const s = Math.sin(n.yaw),
      k = Math.cos(n.yaw);
    n.rig.bone('Spine2', a);
    a.x += s * 0.2;
    a.z += k * 0.2;
    a.y += 0.1;
    b.subVectors(c, a);
    const d = b.length() || 1,
      f = Math.max(0, (b.x * s + b.z * k) / d),
      /* near by only a small lamp: a glow would lie over him like a haze */ far = Math.max(0, Math.min(1, (d - 3) / 9));
    b.multiplyScalar(f / d);
    l.lamp(a.addScaledVector(b, 0.04), 0.035 + (0.05 + f * 0.13) * far, TONES.lamp, (0.3 * far + f * 1.1) * (0.6 + 0.4 * far));
    /* the glow stands before him, so that it cuts through nothing */ l.lamp(a.addScaledVector(b, 0.4), 1.1, TONES.lamp, (0.03 + f * 0.05) * far);
    l.field(n.position.x, n.position.z, n.yaw, 0.42, 9, TONES.lamp, 0.2, true);
  }
}
/** All of them together: what one knows, the others know too. */
export class Squad {
  /** The light of this place where no lamp shines, 0..1, if the mission wants another than the sky gives. */ gloom: number | null = null;
  /** Doors they come out of. */ doors: [number, number][] = [];
  men: Man[] = [];
  known = V();
  knownT = -99;
  /** the fight is on: nobody goes home */ hot = false;
  /** taken without a sound */ quiet = 0;
  private was = false;
  onFallen: (m: Man) => void = () => {};
  onRaise: (p: V3, by: Man | null, seen: boolean) => void = () => {};
  reach: (m: Man) => number = () => 60;
  constructor(
    readonly m: Run,
    readonly noise: Noise,
    private rules: Partial<Rules> = {},
  ) {
    const w = combat(m.g);
    this.rule();
    elements(m.g).ambient = () => (this.gloom === null ? null : this.gloom * (this.hot ? 0.75 : 1));
    noise.onKnock = (r) => {
      if (!noise.cover) minds(m.g).hear(m.g.player.position, r, w.me);
    };
    m.after(() => w.clear());
  }
  private rule() {
    minds(this.m.g).set(
      { sight: SIGHT, hunt: HUNT, grenades: false, hot: this.hot, quiet: (p) => (this.noise.covers(p) ? 0 : 1), ...this.rules, hit: (this.rules.hit ?? 1) * (this.hot ? 0.88 : 1) },
      this.m.tries,
    );
  }
  private get pack() {
    return minds(this.m.g).squads.find((q) => q.name === PACK);
  }
  add(round: Stop[], y?: number) {
    const i = this.men.length,
      k = new Man(this, i % 2 ? 'looter_b' : 'looter_a', 50 + (i % 5), round, y);
    this.men.push(k);
    if (this.hot) {
      k.head?.wake(0.1);
      /* the first of them after all others have fallen: nobody is left to tell him where */ const q = this.pack;
      if (q?.phase === 'calm') q.call(k.head ?? null, combat(this.m.g).me, this.known, false);
    }
    return k;
  }
  get alive() {
    return this.men.filter((q) => !q.down);
  }
  get angry() {
    return this.alive.length > 0 && (this.hot || (this.pack?.phase ?? 'calm') !== 'calm');
  }
  /** They fight with him, not only with the wolf, and do not only search. */ get found() {
    const q = this.pack,
      k = q?.known.get(combat(this.m.g).me);
    return this.angry && (this.hot || (q?.phase === 'fight' && !!k && (k.seen || this.m.g.time - k.t < 1)));
  }
  get sus() {
    return Math.max(0, ...this.alive.map((q) => q.sus));
  }
  saw(p: V3) {
    this.known.copy(p);
    this.knownT = this.m.g.time;
  }
  /** Everybody within call takes up the fight. */
  raise(p: V3, by: Man | null = null, r = 48) {
    const q = this.pack;
    this.saw(p);
    if (!q) return;
    q.call(by?.head ?? null, combat(this.m.g).me, p, false);
    const o = by?.pos ?? p;
    for (const m of this.alive) if (m.pos.distanceTo(o) < r) m.head?.wake(0.2 + Math.random() * 0.5);
  }
  /** A noise or a light: the two who stand nearest go and look. */
  rouse(p: V3, r: number) {
    const l = this.alive
      .filter((q) => !q.head?.awake && q.pos.distanceTo(p) < r)
      .sort((x, y) => x.pos.distanceToSquared(p) - y.pos.distanceToSquared(p))
      .slice(0, 2);
    for (const q of l) q.head?.hear(p, r, null);
    return l.length;
  }
  /** The fight begins: all of them come, and none goes home. */
  rally(p: V3) {
    this.hot = true;
    this.rule();
    for (const q of this.alive) q.mark();
    this.raise(p, null, 1e9);
  }
  /** While nobody looks: a door on the road, not too near. */
  wayRound(k: V3): P2 | null {
    const g = this.m.g,
      P = g.player.position,
      cam = g.camera,
      unseen = (x: number, y: number, z: number) => {
        a.set(x, y + 1.2, z).sub(cam.position);
        const l = a.length();
        a.divideScalar(l);
        cam.getWorldDirection(b);
        return b.dot(a) < 0.45 || !!g.physics.raycast(cam.position, a, l - 0.4, SOLID);
      };
    if (!unseen(k.x, k.y, k.z)) return null;
    return (
      this.doors
        .map(([x, z]): P2 => ({ x, z }))
        .filter((d) => flat(d, P) > 26 && unseen(d.x, g.world.floorAt(d.x, d.z), d.z))
        .sort((m, n) => flat(m, P) - flat(n, P))[0] ?? null
    );
  }
  update(dt: number) {
    /* the wolf counts only for the place */ const k = this.pack?.known.get(combat(this.m.g).me) ?? this.pack?.main,
      on = this.angry;
    if (k && k.t > this.knownT) {
      this.known.copy(k.at);
      this.knownT = k.t;
    }
    if (on && !this.was) {
      const by = this.alive.find((q) => q.sees) ?? null;
      this.onRaise(this.known, by, (!!k?.seen && !k.foe.beast) || !!by);
    }
    this.was = on;
    for (const q of this.men) q.update(dt);
  }
  draw(l: Glow) {
    for (const q of this.men) q.draw(l);
  }
}
