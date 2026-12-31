import { later } from '../../core/later';
import * as THREE from 'three';
import { SOLID } from '../../core/physics';
import type { Game, LoopHandle, V3, Vehicle } from '../../core/types';
import type { Nav } from '../../actors/nav';
import type { Person } from '../../actors/person';
import type { Hero } from '../../actors/player';
import type { Rig } from '../../actors/rig';
import { Hands } from '../life/hands';
import type { Run } from '../run';
import { Bite } from './bite';
import { senses } from '../../actors/mind';
import { halves } from '../../actors/shared';
import { combat } from '../../combat';
import { elements } from '../../combat/elements';
import { link } from '../../combat/view/link';
import { next } from '../../core/next';
import { beasts } from '../../actors/view_clear';
import { ACTS, eats, PACE, TAKES, Wolf, wolfFile, type Act } from '../../world/animals/wolf';
/** Gorgak at Jan Mohsen's side. By himself he keeps near, looks about, rests when the hero rests and warns of men he smells. Every order gives a promise: true when it is done, false when it could not be done or another order came. He cannot be killed: hurt, he runs off and comes back later. */

/** Somebody he can smell, point out and pull down; every Npc is one. */
export interface Prey {
  position: V3;
  down: boolean;
  hit?(dmg: number, from: V3): void;
}
export interface WolfOptions {
  /** the men he looks out for */ foes?: () => Prey[];
  /** he has smelled or seen this one for the first time */ onSpot?: (f: Prey) => void;
  /** he is heard: a bark, a howl, metres that it carries */ onNoise?: (p: V3, r: number) => void;
  /** his weight strikes a man; without it the man goes down */ onSeize?: (f: Prey, from: V3) => void;
  onAway?: () => void;
  onBack?: () => void;
  /** he puts the men he finds on the map and in the picture */ marks?: boolean;
  /** seconds he stays away when hurt */ away?: number;
  /** may he be stroked just now? */ stroked?: () => boolean;
}
export interface Hunt {
  to?: P2;
  shots?: (at: V3) => void;
  /** they shoot when he is so near the car, m */ near?: number;
  /** or after so many seconds */ most?: number;
}
export type Deed = 'heel' | 'go' | 'stay' | 'scout' | 'track' | 'lure' | 'seize' | 'feed' | 'chase' | 'away';
/** what is asked of one who lies there */ const LIES = ['Head', 'Spine2', 'Pelvis', 'L_Foot', 'R_Foot'] as const;
const NOSE = 26,
  SEES = 48,
  LEAP = 3.1,
  AIR = 0.4;
const { sin, cos, abs, min, max, hypot, atan2, exp } = Math,
  turn = (a: number) => atan2(sin(a), cos(a)),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  a = V(),
  b = V(),
  h0 = V(),
  h1 = V(),
  h2 = V();
type P2 = { x: number; z: number };
const flat = (p: P2, q: P2) => hypot(p.x - q.x, p.z - q.z),
  sm = (e: number, f: number, x: number) => {
    const t = min(1, max(0, (x - e) / (f - e)));
    return t * t * (3 - 2 * t);
  };

let kit = false;
/** For `warm` of a mission with him: his body comes as soon as the title stands. How it is drawn is prepared while loading (core/kinds.json). */
export async function wolfKit(g: Game): Promise<THREE.Object3D[]> {
  if (!kit)
    void later(async () => {
      const f = await wolfFile(g);
      if (f) g.engine.gate.soon(new Wolf(f).root);
    }, true);
  kit = true;
  return [];
}
/** He joins a mission: moves with it and leaves with it. */
export async function joinWolf(m: Run, at: P2 & { yaw?: number }, o: WolfOptions = {}): Promise<Gorgak> {
  const f = await m.guard(wolfFile(m.g));
  if (!f) throw new Error('no wolf');
  const w = new Gorgak(m.g, new Wolf(f), at, o);
  m.each((dt) => w.update(dt), true);
  senses.sights.add(w);
  /* Jan looks at him now and then */ m.after(() => {
    senses.sights.delete(w);
    w.remove();
  });
  return w;
}

type Driven = Vehicle & { brain?: { waits: unknown } | null };
export class Gorgak {
  deed: Deed = 'heel';
  /** men he knows of, and since when */ known = new Map<Prey, number>();
  /** he has run off, out of sight */ gone = false;
  /** an old wound in his left fore leg, 0..1: he limps and is slower, until it is set back */ lame = 0;
  private job: Generator<void, boolean> | null = null;
  private end: ((ok: boolean) => void) | null = null;
  private dt = 0;
  private nav: Nav;
  private want = 0;
  private wish = 0;
  private way: [number, number][] = [];
  private wayT = 0;
  private goal = V(1e9);
  private clear = false;
  private trail: V3[] = [];
  private side = 1;
  private hv = 0;
  private hyaw = 0;
  private still = 0;
  private senseT = 0;
  private warnT = 0;
  private stare: Prey | null = null;
  private near: Prey | null = null;
  private glance: V3 | null = null;
  private glanceT = 2;
  private errand: { x: number; z: number; t: number } | null = null;
  private errandT = 14;
  private sore = 0;
  private stuckT = 0;
  private hold = false;
  private pat: { t: number; side: number; secs: number; pose: (r: Rig, dt: number) => void } | null = null;
  private patT = 0;
  private marked = new Map<Prey, { id: string; till: number }>();
  private serial = 0;
  private growlT = 0;
  private stepped = false;
  /** what the men notice of him while he goes for one of them */ private bite: Bite | null = null;
  constructor(
    private g: Game,
    public body: Wolf,
    at: P2 & { yaw?: number },
    public o: WolfOptions = {},
  ) {
    this.nav = (g.npcs as unknown as { nav: Nav }).nav;
    body.ground = (x, z, y) => g.world.floorAt(x, z, y);
    g.scene.add(body.root);
    beasts.add(body);
    g.engine.adopt(body.root);
    void g.audio.prepare?.('wolf');
    body.put(at.x, at.z, at.yaw ?? 0, g.world.floorAt(at.x, at.z));
    this.wish = body.yaw;
    const self = this;
    g.interact.add({
      id: 'gorgak',
      pos: () => body.joint('neck1', a),
      r: 1.9,
      label: ['Stroke Gorgak', 'گرگک را نوازش کن'],
      priority: 0.02,
      enabled: () =>
        !this.gone &&
        this.o.stroked?.() !== false &&
        this.deed === 'heel' &&
        this.patT <= 0 &&
        !this.near &&
        g.player.state === 'foot' &&
        g.player.camera.mode !== 'cinematic' &&
        this.still > 0.6 &&
        body.speed < 0.2,
      run: () => self.stroke(),
    });
  }
  get position() {
    return this.body.position;
  }

  // ---- orders
  /** Back to the hero's side, and near him from now on. */
  heel() {
    if (this.deed === 'away') return;
    this.stop();
    this.body.rest = 'stand';
  }
  goTo(x: number, z: number, o: { run?: boolean; stop?: number } = {}) {
    return this.start(
      'go',
      this.reach(() => ({ x, z }), o.run ? PACE.run : PACE.trot, o.stop ?? 0.5),
    );
  }
  /** Goes there and waits until another order comes. The promise ends when he has sat down. */
  stay(x = this.position.x, z = this.position.z, yaw?: number, rest: Wolf['rest'] = 'sit') {
    return this.start('stay', this.waiting(x, z, yaw, rest));
  }
  /** Runs ahead to this place, looks round there and comes back. `known` then holds everybody he found. */
  scout(x: number, z: number) {
    return this.start('scout', this.scouting(x, z));
  }
  /** Follows a trail with his nose down and waits for the hero whenever he is too far behind. `lead`: he knows the way: he runs ahead, stops, looks back and barks for him. `calls`: somebody who has lost his way hears him each time he waits. */
  track(points: [number, number][], o: { wait?: number; lead?: boolean; calls?: boolean } = {}) {
    return this.start('track', this.tracking(points, o.wait ?? 13, !!o.lead, !!o.calls));
  }
  /** Shows himself there and barks, so that the men come after him, then he is off and comes back in a wide turn. */
  lure(x: number, z: number, to?: [number, number]) {
    return this.start('lure', this.luring(x, z, to));
  }
  /** Runs at a man, springs and pulls him down. The others see and hear it, call out and shoot at him; `sure`: in a scene nobody does. */
  seize(f: Prey, sure = false) {
    const p = this.start('seize', this.seizing(f));
    if (!sure && this.deed === 'seize') this.bite = Bite.at(this.g, this, f);
    return p;
  }
  /** Comes and eats out of a hand that holds bread at this point, 0.6 to 1 m over the ground; it may move, he follows it. True the moment his teeth close on it and the bread may vanish. */
  feed(from: V3) {
    return this.start('feed', this.feeding(from));
  }
  /** Runs after a car that drives off, until they shoot at him: he goes down, gets up and turns off, best to `to`, out of the light. `shots` is called at the first shot of the burst. True when nobody can see him any more; he stays away as after `hurt`. */
  chase(car: { position: V3 }, o: Hunt = {}) {
    return this.start('chase', this.chasing(car, o));
  }
  /** The hero kneels beside him and keeps a hand on his neck for so long; it ends at once when he walks off. */
  calm(secs: number) {
    if (this.pat) this.pat.secs = Math.min(this.pat.secs, this.pat.t + secs);
    else if (secs) this.stroke(secs);
  }
  get calmed() {
    return !!this.pat;
  }
  /** Something he does once where he stands, with its sound. */
  act(k: Act) {
    this.body.do(k);
    if (k === 'howl') this.howlT = 0.6; /* his head goes up first */
    else if (k === 'growl') this.voice('wolf_growl', 0.6, 0);
    else if (k === 'bark') this.voice('wolf_bark', 0.9, 30);
    else if (k === 'yelp') this.voice('wolf_yelp', 0.9, 12);
  }
  /** For the hero alone: a low bark that no guard hears. */
  calls() {
    this.look(this.g.player.position.clone().setY(this.g.player.position.y + 1.5), 1.5);
    this.body.do('bark');
    this.voice('wolf_bark', 0.35, 0);
  }
  /** Looks there for a moment. */
  look(p: V3, secs = 2.5) {
    this.glance = p.clone();
    this.glanceT = secs;
  }
  /** A bullet or a blow. He yelps and runs off; no other order reaches him before he is back. */
  hurt(from: V3, away = this.o.away ?? 45) {
    if (this.deed === 'away') return;
    this.act('yelp');
    this.sore = 1;
    this.o.onAway?.();
    const f = from.clone();
    void this.start('away', this.fleeing(f, undefined, away));
  }
  /** Ray against his trunk, for bullets: distance or -1. */
  test(o: V3, u: V3, far: number) {
    if (this.gone) return -1;
    const B = this.body;
    B.joint('hips', h0);
    B.joint('chest', h1);
    let best = -1;
    for (let i = 0; i <= 4; i++) {
      a.lerpVectors(h0, h1, i / 4).sub(o);
      const t = a.dot(u);
      if (t > 0 && t < far && a.lengthSq() - t * t < 0.045 && (best < 0 || t < best)) best = t;
    }
    return best;
  }
  /** At once to another place, for scenes and checkpoints. */
  place(x: number, z: number, yaw = this.body.yaw, y?: number) {
    this.stop();
    this.appear();
    this.sore = 0;
    this.trail = [];
    this.body.rest = 'stand';
    this.body.put(x, z, yaw, this.g.world.floorAt(x, z, y ?? 1e9));
    this.wish = yaw;
  }
  /** Held still by a scene: he looks and breathes but goes nowhere. */
  freeze(on: boolean) {
    this.hold = on;
  }
  remove() {
    this.stop();
    this.g.interact.remove('gorgak');
    for (const m of this.marked.values()) this.g.ui.unmark(m.id);
    this.marked.clear();
    if (this.pat) this.letBe();
    this.pant?.stop(0.1);
    beasts.delete(this.body);
    this.body.remove();
  }

  private start(d: Deed, j: Generator<void, boolean>): Promise<boolean> {
    if (this.deed === 'away') return Promise.resolve(false);
    this.stop();
    this.deed = d;
    this.job = j;
    if (this.body.rest !== 'stand') this.body.rest = 'stand';
    return new Promise((ok) => (this.end = ok));
  }
  private stop(ok = false) {
    const e = this.end;
    this.bite?.end();
    this.bite = null;
    this.job = null;
    this.end = null;
    this.deed = 'heel';
    this.errand = null;
    this.body.low = 0;
    this.body.air = null;
    this.body.food = null;
    e?.(ok);
  }
  private appear() {
    this.gone = false;
    this.body.root.visible = true;
  }
  private voice(k: 'wolf_howl' | 'wolf_growl' | 'wolf_bark' | 'wolf_yelp', vol: number, r: number) {
    this.g.audio.play(k, { pos: this.body.joint('head', V()), vol, rate: 0.97 + Math.random() * 0.06 });
    if (r) this.o.onNoise?.(this.position, r);
  }
  /** After running one hears him breathe. */
  private breath() {
    const B = this.body,
      on = !this.gone && B.breath > 0.4 && B.alert < 0.5;
    if (on && !this.pant) this.pant = this.g.audio.loop('wolf_pant', { pos: B.joint('head', V()), vol: 0 });
    if (this.pant) {
      this.pant.set({ vol: on ? sm(0.35, 0.8, B.breath) * 0.8 : 0, pos: B.joint('head', a) });
      if (!on) {
        this.pant.stop(0.4);
        this.pant = null;
      }
    }
  }
  private pant: LoopHandle | null = null;
  private howlT = 0;

  update(dt: number) {
    if (!dt) return;
    const g = this.g;
    this.dt = dt;
    this.hero(dt);
    this.sense(dt);
    this.patT -= dt;
    this.sore = max(0, this.sore - dt / 45);
    this.want = 0;
    this.stepped = false;
    const B = this.body,
      P = this.g.player;
    if (this.job) {
      const r = this.job.next();
      if (r.done) this.stop(r.value);
    } else if (!this.hold) this.beside(dt);
    if (this.gone) {
      this.pant?.stop(0.4);
      this.pant = null;
      return;
    }
    if (this.pat) this.patting(dt);
    if (this.hold) this.want = 0;
    B.limp = 0.75 * max(this.lame, this.sore > 0.15 ? sm(0.1, 0.6, this.sore) : 0);
    if (this.stare && this.stare.down) this.stare = null;
    const on = !!this.near && this.deed !== 'seize' && this.deed !== 'away';
    B.alert += ((this.stare ? 1 : on ? 0.65 : 0) - B.alert) * (1 - exp(-4 * dt));
    B.meek += ((this.deed === 'away' ? 1 : this.sore * 0.5) - B.meek) * (1 - exp(-3 * dt));
    B.glad += ((this.pat ? 1 : 0) - B.glad) * (1 - exp(-3 * dt));
    if (B.air === null) {
      const x = B.position.x,
        z = B.position.z;
      if (B.rest !== 'stand' && this.want > 0) B.rest = 'stand';
      const up = B.rest === 'stand' && B.up;
      B.go(dt, up ? this.want * (1 - 0.45 * this.lame) : 0, up ? this.wish : B.yaw);
      this.bounds(x, z, dt);
    }
    this.eyes(dt);
    B.step(dt);
    B.detail(B.position.distanceTo(this.g.camera.position), this.g.camera.position);
    if (this.howlT > 0 && (this.howlT -= dt) <= 0) this.voice('wolf_howl', 1, 90);
    this.breath();
    if (B.position.distanceTo(P.position) < 18)
      for (const s of B.steps) if (s.fore) g.audio.play('wolf_paws', { pos: a.set(s.x, s.y, s.z), vol: 0.45 + 0.55 * sm(1, 7, B.speed) });
  }
  /** Where the hero goes, how fast, and his footsteps. */
  private hero(dt: number) {
    const P = this.g.player,
      p = (P as unknown as Hero).swim?.stays ?? P.position,
      v = hypot(P.velocity.x, P.velocity.z);
    this.hv += (v - this.hv) * (1 - exp(-6 * dt));
    if (v > 0.6) this.hyaw = turn(this.hyaw + turn(atan2(P.velocity.x, P.velocity.z) - this.hyaw) * (1 - exp(-4 * dt)));
    this.still = v < 0.3 ? this.still + dt : 0;
    const l = this.trail.at(-1);
    if (!l || l.distanceTo(p) > 0.7) {
      if (l && l.distanceTo(p) > 12) this.trail = [];
      this.trail.push(p.clone());
      if (this.trail.length > 90) this.trail.shift();
    }
  }
  /** Nose and eyes. A man near him he knows through walls, further off he has to see him. */
  private sense(dt: number) {
    const g = this.g,
      p = this.position;
    for (const [f, m] of this.marked)
      if (f.down || g.time > m.till) {
        g.ui.unmark(m.id);
        this.marked.delete(f);
      }
    this.warnT -= dt;
    if ((this.senseT -= dt) > 0) return;
    this.senseT = 0.3;
    this.near = null;
    if (this.gone || !this.o.foes) return;
    let bd = NOSE;
    for (const f of this.o.foes()) {
      if (f.down) {
        this.known.delete(f);
        continue;
      }
      const d = f.position.distanceTo(p);
      if (d > SEES) continue;
      let ok = d < NOSE * elements(g).scent(f.position, p);
      if (!ok) {
        a.copy(p).setY(p.y + 0.8);
        b.copy(f.position)
          .setY(f.position.y + 1.3)
          .sub(a);
        const l = b.length();
        ok = cos(this.body.yaw) * b.z + sin(this.body.yaw) * b.x > 0 && !g.physics.raycast(a, b.divideScalar(l), l - 0.4, SOLID);
      }
      if (!ok) continue;
      if (d < bd) {
        bd = d;
        this.near = f;
      }
      const was = this.known.get(f);
      this.known.set(f, g.time);
      if (was === undefined || g.time - was > 40) this.spot(f);
    }
  }
  private spot(f: Prey) {
    const g = this.g;
    this.o.onSpot?.(f);
    if (this.o.marks !== false) {
      const id = this.marked.get(f)?.id ?? `gorgak:${this.serial++}`;
      this.marked.set(f, { id, till: g.time + 14 });
      g.ui.mark({ id, pos: () => f.position, kind: 'enemy', near: SEES });
    }
    if (this.deed === 'heel' && this.warnT <= 0 && !this.pat) {
      this.warnT = 9;
      this.stare = f;
      this.errand = null;
      this.growlT = 0.35;
    }
  }
  private warned = 0;
  /** nearest he came to the hero, and how long he has not come nearer */ private farD = 1e9;
  private farT = 0;

  // ---- by himself
  private beside(dt: number) {
    const g = this.g,
      B = this.body,
      P = g.player,
      p = B.position,
      h = (P as unknown as Hero).swim?.stays ?? P.position,
      d = flat(p, h);
    if (this.pat) return;
    this.crowd = P.vehicle ? [] : this.bodies();
    if ((this.hv < 1 || (P as unknown as Hero).reach.grab) && this.giveRoom(dt)) return;
    B.low += ((P.crouching ? 0.85 : 0) - B.low) * (1 - exp(-4 * dt));
    if (this.stare) {
      /* he stops, looks at the man and growls low: that is the warning */ if (this.growlT > 0 && (this.growlT -= dt) <= 0) this.act('growl');
      this.warned += dt;
      const q = this.stare.position;
      this.wish = atan2(q.x - p.x, q.z - p.z);
      if (B.rest !== 'stand') B.rest = 'stand';
      if (B.speed < 0.3 && abs(turn(this.wish - B.yaw)) > 0.5) this.want = 0.35;
      if (this.warned > 3 || d > 11 || this.hv > 4.5) {
        this.warned = 0;
        this.stare = null;
      }
      return;
    }
    this.warned = 0;
    const fast = P.vehicle ? abs(P.vehicle.speed) : this.hv;
    if (d < this.farD - 1.5 || d < 14) {
      this.farD = d < 14 ? 1e9 : d;
      this.farT = 0;
    } else this.farT += dt;
    if (d > 32 || (d > 22 && abs(h.y - p.y) > 6) || this.farT > (fast > 3 ? 2 : 6)) {
      if (this.follow()) return;
    }
    if (this.errand) {
      const e = this.errand;
      if (d > 13 || this.near || fast > 3.2) this.errand = null;
      else if (!this.move(e.x, e.z, PACE.trot * 0.85, 0.5)) return;
      else {
        if (e.t === 0) B.do('sniff');
        if ((e.t += dt) > 2.7) {
          this.look(h.clone().setY(h.y + 1.6), 1.6);
          if (e.t > 4.4) this.errand = null;
        }
        return;
      }
    }
    // a place beside the hero, a little ahead while they walk, where the camera can see him
    const y = this.hyaw,
      away = this.still > 1 ? 1.25 : 1.15,
      lead = min(1.1, fast * 0.35);
    {
      const s = (p.x - h.x) * cos(y) - (p.z - h.z) * sin(y);
      if (abs(s) > 0.5) this.side = Math.sign(s);
    }
    let x = h.x + cos(y) * away * this.side + sin(y) * lead,
      z = h.z - sin(y) * away * this.side + cos(y) * lead;
    if (P.vehicle) {
      x = h.x - sin(y) * 6 + cos(y) * 2.4 * this.side;
      z = h.z - cos(y) * 6 - sin(y) * 2.4 * this.side;
    }
    /* gun in hand he goes ahead on the left, where the hero sees him through his own eyes; in a fight he keeps beside and behind him, on the side where he is, and never crosses the line of fire */ const gun =
      next.on && link.gun.out && !P.vehicle;
    if (gun) {
      const c = P.camera.yaw,
        war = link.gun.ads > 0.3 || combat(g).told.mood === 'fight',
        s = war && (p.x - h.x) * cos(c) - (p.z - h.z) * sin(c) < 0 ? -1 : 1,
        w = c + s * (war ? 1.9 : 0.52),
        r = war ? 1.7 : 2.6;
      x = h.x + sin(w) * r + sin(y) * lead;
      z = h.z + cos(w) * r + cos(y) * lead;
    }
    const out = P.vehicle ? null : this.aside(dt, x, z);
    if (out) ({ x, z } = out);
    const by = P.vehicle ? null : this.letBy(x, z);
    if (by) ({ x, z } = by);
    const l = flat(p, { x, z }),
      resting = fast < 0.4 && !this.veiled && (!by || l < 0.35) && (gun ? l < (B.speed < 0.1 && link.gun.ads < 0.3 ? 0.9 : 0.35) : B.speed < 0.1 ? d < 3.4 : l < 0.7),
      on = (x - p.x) * sin(y) + (z - p.z) * cos(y);
    if (resting || /* somebody is in his place: he waits where he is */ (fast < 0.4 && !this.veiled && !by && d < 6 && this.gap(this.crowd, x, z, B.yaw) < 0.45)) {
      this.rest(dt);
      return;
    }
    const v = min(P.vehicle || d > 6 ? 11 : PACE.sprint, max(0, fast + (l - 0.35) * 1.15 * (fast < 0.4 ? 0.8 : 1)));
    /* while they go he aims at a point ahead of his place, so that he runs beside the hero and not after him */ const run =
        fast > 0.7 && l < 3.5 && !P.vehicle && on > -2.5,
      far = fast * 0.6 + 0.6;
    if (run && this.nav.open(p.x, p.z, x + sin(y) * far, z + cos(y) * far, p.y)) {
      this.move(x + sin(y) * far, z + cos(y) * far, 11, 0.1);
      this.want = min(PACE.sprint, max(0.5, fast + on * 1.7));
    } else this.move(x, z, fast < 0.4 ? min(v, max(1.1, l * 1.1)) : max(v, 0.7), 0.25, h);
    if ((this.errandT -= dt) < 0) {
      this.errandT = 16 + Math.random() * 22;
      if (fast > 0.7 && fast < 2.6 && !this.near && !P.crouching) {
        const q = y + (Math.random() - 0.5) * 1.1,
          r = 6 + Math.random() * 3.5,
          e = { x: h.x + sin(q) * r, z: h.z + cos(q) * r, t: 0 };
        if (this.nav.open(p.x, p.z, e.x, e.z, p.y)) this.errand = e;
      }
    }
  }
  /** He is on his way out from between people, and where to. */ private room: P2 | null = null;
  private roomT = 0;
  private crowd: { x: number; z: number; r: number }[] = [];
  /** Where bodies are or will be in a moment, near him: a man in the hero's arms and the ground he is let down on, whoever lies there, a foe on his feet. */
  private bodies(): { x: number; z: number; r: number }[] {
    const p = this.position,
      l: { x: number; z: number; r: number }[] = [],
      held = (this.g.player as unknown as Hero).reach.grab?.q as unknown as Person | undefined,
      foes = this.o.foes?.() ?? [];
    if (held) for (const k of [0.2, -0.5, -1.2, -1.9]) l.push({ x: held.position.x + sin(held.yaw) * k, z: held.position.z + cos(held.yaw) * k, r: 0.65 });
    for (const n of this.g.npcs.list as unknown as Person[]) {
      if (n === held || n.gone || flat(n.position, p) > 5) continue;
      if (!n.down) {
        if (foes.includes(n)) l.push({ x: n.position.x, z: n.position.z, r: 0.45 });
      } else if (n.rig)
        for (const k of LIES) {
          const q = n.rig.bone(k, a);
          l.push({ x: q.x, z: q.z, r: 0.4 });
        }
    }
    return l;
  }
  /** How far his body, nose to tail, is from the nearest of them; below 0 he touches one. */
  private gap(l: { x: number; z: number; r: number }[], x: number, z: number, yaw: number) {
    let m = 9;
    for (const q of l) {
      const k = max(-0.85, min(0.7, (q.x - x) * sin(yaw) + (q.z - z) * cos(yaw)));
      m = min(m, hypot(q.x - x - sin(yaw) * k, q.z - z - cos(yaw) * k) - q.r);
    }
    return m;
  }
  /** Too near to one of them he goes a step or two away. True while he does. */
  private giveRoom(dt: number) {
    const B = this.body,
      p = B.position,
      h = this.g.player.position,
      l = this.crowd,
      gap = this.gap(l, p.x, p.z, B.yaw);
    if (!l.length || gap > (this.room ? 0.4 : 0)) {
      this.room = null;
      return false;
    }
    if (!this.room || (this.roomT -= dt) < 0) {
      this.roomT = 0.8;
      let best = 1e9;
      for (let i = 0; i < 16; i++) {
        const w = (i / 16) * 2 * Math.PI;
        for (const r of [1.4, 2.2, 3]) {
          const x = p.x + sin(w) * r,
            z = p.z + cos(w) * r,
            free = this.gap(l, x, z, w);
          if (free < 0.45 || flat(h, { x, z }) < 1 || !this.nav.open(p.x, p.z, x, z, p.y)) continue;
          /* the shortest way that leads out, not through them, and rather one he already looks along */ const cost =
            r +
            2.5 * max(0, gap - this.gap(l, x - sin(w) * r * 0.5, z - cos(w) * r * 0.5, w)) +
            0.4 * abs(turn(w - B.yaw)) +
            0.3 * max(0, flat(h, { x, z }) - 2);
          if (cost < best) {
            best = cost;
            this.room = { x, z };
          }
        }
      }
    }
    if (!this.room) return false;
    if (B.rest !== 'stand') B.rest = 'stand';
    this.errand = null;
    this.move(this.room.x, this.room.z, PACE.trot, 0.2);
    return true;
  }
  /** He stands where the camera looks at the hero from: s, and that he has to leave. */ private veilT = 0;
  private veiled = false;
  /** His place, if it lies between the camera and the hero, moved out to the side of it. */
  private aside(dt: number, x: number, z: number) {
    const h = this.g.player.position,
      c = this.g.camera.position,
      p = this.position,
      l = flat(c, h);
    /* in the hero's own eyes the way of the camera back out is kept free */ const y =
        l > 0.8 ? atan2(c.x - h.x, c.z - h.z) : this.g.player.camera.yaw + Math.PI,
      back = max(l, 3.3) + 0.9,
      along = (q: { x: number; z: number }) => (q.x - h.x) * sin(y) + (q.z - h.z) * cos(y),
      off = (q: { x: number; z: number }) => (q.x - h.x) * cos(y) - (q.z - h.z) * sin(y),
      within = (q: { x: number; z: number }, wide: number) => along(q) > 0.05 && along(q) < back && abs(off(q)) < wide;
    this.veilT = within(p, 1) ? this.veilT + dt : 0;
    if (this.veilT > 0.35) this.veiled = true;
    else if (!within(p, 1.15)) this.veiled = false;
    if (!this.veiled && !within({ x, z }, 1.15)) return null;
    const s = Math.sign(off(p)) || this.side,
      free = (k: number) => ({ x: h.x + cos(y) * 1.35 * k - sin(y) * 0.45, z: h.z - sin(y) * 1.35 * k - cos(y) * 0.45 }),
      a = free(s),
      b = free(-s);
    return this.nav.open(h.x, h.z, a.x, a.z, h.y) || !this.nav.open(h.x, h.z, b.x, b.z, h.y) ? a : b;
  }
  private car: Driven | null = null;
  /** A car has stopped for him: a place beside its way, if he or his place is in it, until the car has gone by. */
  private letBy(x: number, z: number) {
    const p = this.position;
    this.car = (this.g.vehicles.list as Driven[]).find((v) => v.brain?.waits === this.body) ?? this.car;
    const v = this.car;
    if (!v) return null;
    const [hl, hw] = halves(v),
      s = sin(v.yaw),
      c = cos(v.yaw),
      ahead = (q: P2) => (q.x - v.position.x) * s + (q.z - v.position.z) * c,
      off = (q: P2) => (q.x - v.position.x) * c - (q.z - v.position.z) * s,
      a = ahead(p);
    if (!v.brain || a < -hl - 1 || a > hl + 14) {
      this.car = null;
      return null;
    }
    const wide = hw + 1.2,
      within = (q: P2) => abs(off(q)) < wide - 0.2 && ahead(q) > -hl - 1 && ahead(q) < hl + 10;
    if (!within(p) && !within({ x, z })) return null;
    const to = (k: number) => ({ x: v.position.x + s * a + c * wide * k, z: v.position.z + c * a - s * wide * k }),
      k = Math.sign(off(p)) || 1,
      near = to(k),
      far = to(-k);
    return this.nav.open(p.x, p.z, near.x, near.z, p.y) || !this.nav.open(p.x, p.z, far.x, far.z, p.y) ? near : far;
  }
  /** The hero stands still: first he only looks about, then he sits, later he lies down. */
  private rest(dt: number) {
    const B = this.body,
      t = this.still;
    void dt;
    if (this.near || this.g.player.crouching) {
      if (B.rest === 'lie' || B.rest === 'sleep') B.rest = 'stand';
      return;
    }
    if (B.rest === 'stand' && t > 5 && B.speed === 0) B.rest = 'sit';
    if (B.rest === 'sit' && t > 38) B.rest = 'lie';
    if (!B.doing && Math.random() < dt * 0.03) B.do(B.rest === 'stand' ? (Math.random() < 0.5 ? 'shake' : 'stretch') : 'yawn');
  }
  /** Too far behind: he comes in again on the hero's own way, where nobody looks. True when he did. */
  private follow() {
    const P = this.g.player,
      p = P.position,
      B = this.body;
    if (this.seen(this.position)) return false;
    const to = (q: V3) => {
      B.put(q.x, q.z, atan2(p.x - q.x, p.z - q.z), q.y);
      /* he comes running, not from a stand */ B.speed = P.vehicle ? 0 : min(PACE.run, this.hv * 1.2);
      this.way = [];
      this.goal.x = 1e9;
      this.farT = 0;
      return true;
    };
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const q = this.trail[i],
        d = flat(q, p);
      if (d > 11 && d < 42 && !this.seen(q)) return to(q);
    }
    if (this.farT < 9) return false;
    const q = this.hidden();
    return q ? to(q) : false;
  }
  private seen(q: V3) {
    const c = this.g.camera;
    a.copy(q)
      .setY(q.y + 0.6)
      .sub(c.position);
    const l = a.length();
    a.divideScalar(l || 1);
    c.getWorldDirection(b);
    return l < 120 && b.dot(a) > 0.5 && !this.g.physics.raycast(c.position, a, l - 0.5, SOLID);
  }
  private eyes(dt: number) {
    const B = this.body,
      P = this.g.player,
      p = B.position;
    let e: V3 | null = null;
    if (this.stare) e = b.copy(this.stare.position).setY(this.stare.position.y + 1.4);
    else if (this.pat) e = b.copy(P.position).setY(P.position.y + 0.95);
    else if ((this.glanceT -= dt) > 0) e = this.glance;
    else if (this.near && this.deed !== 'track') e = b.copy(this.near.position).setY(this.near.position.y + 1.4);
    if (this.glanceT < -1.2 - Math.random() * 4) {
      const w = B.yaw + (Math.random() - 0.5) * 2.4,
        r = Math.random();
      this.glance =
        r < 0.45 && flat(p, P.position) < 9
          ? V(P.position.x, P.position.y + 1.6, P.position.z)
          : r < 0.8
            ? V(p.x + sin(w) * 9, p.y + 0.3 + Math.random(), p.z + cos(w) * 9)
            : null;
      this.glanceT = 1 + Math.random() * 2.2;
    }
    B.eye = e ? (B.eye ?? V()).copy(e) : null;
  }

  // ---- on his feet
  /** One step on the way there; true when he has arrived. `lead`: whose footsteps he takes when no straight way is open. */
  private move(x: number, z: number, v: number, stop = 0.4, lead?: V3): boolean {
    const B = this.body,
      p = B.position,
      d = hypot(x - p.x, z - p.z);
    if (d < stop) return true;
    this.stepped = true;
    this.wayT -= this.dt;
    if (this.wayT <= 0 || hypot(this.goal.x - x, this.goal.z - z) > 4) {
      this.wayT = 0.3 + Math.random() * 0.1;
      this.goal.set(x, 0, z);
      this.clear = this.nav.open(p.x, p.z, x, z, p.y);
      if (this.clear) this.way = [];
      else {
        const s = lead && this.steps(lead);
        if (s) this.way = s;
        else if (!this.way.length || this.stuckT > 0) {
          const w = this.nav.path(p.x, p.z, x, z, p.y, this);
          this.way = w;
        }
      }
    }
    let tx = x,
      tz = z,
      left = d;
    if (!this.clear) {
      while (this.way.length && hypot(this.way[0][0] - p.x, this.way[0][1] - p.z) < 0.55) this.way.shift();
      if (!this.way.length) {
        this.want = 0;
        return false;
      }
      [tx, tz] = this.way[0];
      left = hypot(tx - p.x, tz - p.z) + (this.way.length > 1 ? 3 : 0);
    }
    this.wish = atan2(tx - p.x, tz - p.z);
    this.dodge(tx, tz);
    this.want = min(v, max(0.55, (left - stop * 0.5) * 2.6));
    return false;
  }
  /** The newest footstep of the hero that he can go to in a straight line, then on in his steps. */
  private steps(h: V3): [number, number][] | null {
    const T = this.trail,
      p = this.position;
    if (!T.length || T.at(-1)!.distanceTo(h) > 2.5) return null;
    for (let i = T.length - 1, n = 0; i >= 0 && n < 14; i -= 1 + (n >> 1), n++)
      if (abs(T[i].y - p.y) < 3 && this.nav.open(p.x, p.z, T[i].x, T[i].z, p.y)) {
        const o: [number, number][] = [];
        for (let k = i; k < T.length; k += 1) o.push([T[k].x, T[k].z]);
        return o;
      }
    return null;
  }
  /** Round people, not through them. */
  private dodge(tx: number, tz: number) {
    const p = this.position,
      B = this.body,
      L = hypot(tx - p.x, tz - p.z) || 1,
      ux = (tx - p.x) / L,
      uz = (tz - p.z) / L;
    let off = 0;
    const see = (q: P2, r: number) => {
      const dx = q.x - p.x,
        dz = q.z - p.z,
        f = dx * ux + dz * uz,
        s = dx * uz - dz * ux;
      if (f < 0.05 || f > min(L, 1.2 + B.speed * 0.5) || abs(s) > r) return;
      off += -Math.sign(s || 1) * (1 - abs(s) / r) * min(1.1, 1.3 / max(0.5, f));
    };
    if (this.deed !== 'seize') {
      see(this.g.player.position, 0.75);
      for (const n of this.g.npcs.list) if (!n.down && abs(n.position.x - p.x) < 5 && abs(n.position.z - p.z) < 5) see(n.position, 0.7);
      if (this.deed === 'heel') for (const q of this.crowd) see(q, q.r + 0.3);
    }
    this.wish += off;
  }
  /** the side he steps to at an edge, until he is past it */ private edge = 0;
  /** Walls and cars push him back. Going against one for long, he asks for another way. */
  private bounds(x: number, z: number, dt: number) {
    const B = this.body,
      p = B.position;
    for (const v of this.g.vehicles.list) {
      const dx = p.x - v.position.x,
        dz = p.z - v.position.z;
      if (abs(dx) > 6 || abs(dz) > 6) continue;
      const s = sin(v.yaw),
        c = cos(v.yaw),
        r = dx * c - dz * s,
        f = dx * s + dz * c,
        [hl, hw] = halves(v),
        w = hw + 0.2,
        l = hl + 0.3;
      if (abs(r) < w && abs(f) < l) {
        const side = w - abs(r) < l - abs(f),
          k = min(1, (10 + 100 * min(w - abs(r), l - abs(f))) * dt) /* the deeper, the harder */,
          q = side ? (w - abs(r)) * Math.sign(r || 1) * k : 0,
          o = side ? 0 : (l - abs(f)) * Math.sign(f) * k;
        p.x += c * q + s * o;
        p.z += c * o - s * q;
      }
    }
    if (B.speed < 0.05) {
      this.stuckT = max(0, this.stuckT - dt);
      return;
    }
    const fx = p.x + sin(B.yaw) * 0.3,
      fz = p.z + cos(B.yaw) * 0.3;
    if (!this.nav.solid(fx, fz, p.y)) {
      this.stuckT = max(0, this.stuckT - dt);
      return;
    }
    const free = (q: number, r: number) => !this.nav.solid(q + sin(B.yaw) * 0.3, r + cos(B.yaw) * 0.3, p.y);
    if (free(p.x, z)) p.z = z;
    else if (free(x, p.z)) p.x = x;
    else {
      p.x = x;
      p.z = z;
      /* his nose at the edge of a pillar or a corner: a step to the side where it is open */ const c = cos(B.yaw),
        n = sin(B.yaw),
        e = this.stuckT > 0.1 ? this.edge : 0,
        k = (e ? [0.2, 0.4, 0.6, -0.2, -0.4, -0.6].map((k) => k * e) : [0.2, -0.2, 0.4, -0.4, 0.6, -0.6]).find(
          (k) => !this.nav.solid(x + c * k, z - n * k, p.y) && free(x + c * k, z - n * k),
        );
      if (k) {
        this.edge = Math.sign(k);
        const l = min(abs(k), 1.3 * dt) * this.edge;
        if (!this.nav.solid(x + c * l, z - n * l, p.y)) {
          p.x += c * l;
          p.z -= n * l;
        }
      }
    }
    B.speed *= exp(-6 * dt);
    this.stuckT += dt;
    this.wayT = min(this.wayT, 0.1);
    if (this.stuckT > 2.5 && !this.seen(p)) {
      this.stuckT = 0;
      const w = this.way[0];
      if (w) p.set(w[0], this.g.world.floorAt(w[0], w[1], p.y + 1), w[1]);
    }
  }

  // ---- what an order is made of: each yield is one picture
  private *pause(s: number, f?: () => void): Generator<void, void> {
    for (let t = 0; t < s; t += this.dt) {
      f?.();
      yield;
    }
  }
  private *reach(to: () => P2, v: number, stop: number, most = 60): Generator<void, boolean> {
    /* t: how long he has hardly come on; a way round a yard may lead away from the goal first */ let t = 0,
      all = 0;
    const at = this.position.clone();
    for (;;) {
      const q = to();
      if (this.move(q.x, q.z, v, stop)) return true;
      if (flat(at, this.position) > 2.5) {
        at.copy(this.position);
        t = 0;
      }
      if ((t += this.dt) > min(most, 9) || (all += this.dt) > most) return false;
      yield;
    }
  }
  private *waiting(x: number, z: number, yaw: number | undefined, rest: Wolf['rest']): Generator<void, boolean> {
    const ok = yield* this.reach(() => ({ x, z }), PACE.trot, 0.4);
    const B = this.body;
    if (yaw !== undefined)
      for (let t = 0; t < 3 && abs(turn(yaw - B.yaw)) > 0.2; t += this.dt) {
        this.wish = yaw;
        this.want = 0.3;
        yield;
      }
    B.rest = rest;
    yield* this.pause(1);
    const e = this.end;
    this.end = null;
    e?.(ok);
    for (;;) yield;
  }
  private *scouting(x: number, z: number): Generator<void, boolean> {
    const B = this.body,
      near = () => {
        const d = hypot(x - B.position.x, z - B.position.z),
          f = this.near;
        return d < 9 || (f && flat(f.position, B.position) < 16) ? 1 : 0;
      };
    let ok = false,
      t = 0;
    for (;;) {
      const k = near();
      B.low += (k * 0.8 - B.low) * (1 - exp(-3 * this.dt));
      if (this.move(x, z, k ? 1.5 : PACE.run, 0.6)) {
        ok = true;
        break;
      }
      if ((t += this.dt) > 45 || (this.near && flat(this.near.position, B.position) < 7)) break;
      yield;
    }
    for (const s of [0.9, -0.9]) {
      const w = B.yaw + s,
        p = B.position;
      this.look(V(p.x + sin(w) * 12, p.y + 0.9, p.z + cos(w) * 12), 1.3);
      yield* this.pause(1.3);
    }
    B.low = 0;
    const P = this.g.player;
    yield* this.reach(() => P.position, PACE.run, 2.6);
    this.look(P.position.clone().setY(P.position.y + 1.6), 2);
    return ok;
  }
  private *tracking(l: [number, number][], wait: number, lead: boolean, calls: boolean): Generator<void, boolean> {
    const B = this.body,
      P = this.g.player;
    let nose = 0;
    for (const [x, z] of l) {
      for (;;) {
        const late = (k: number) => flat(P.position, B.position) > k && flat(P.position, { x, z }) > flat(B.position, { x, z });
        if (late(wait)) {
          /* he looks back and waits */ B.do(null);
          let t = 0,
            call = 0.6;
          while (late(wait * 0.55)) {
            if (calls && (call -= this.dt) < 0) {
              call = 6;
              this.calls();
            }
            this.look(P.position.clone().setY(P.position.y + 1.5), 0.5);
            if ((t += this.dt) > 5 && B.rest === 'stand') B.rest = 'sit';
            yield;
          }
          B.rest = 'stand';
        }
        if (!lead && (nose -= this.dt) < 0) {
          nose = 3.4 + Math.random() * 2.5;
          B.do('sniff');
        }
        if (this.move(x, z, B.doing === 'sniff' ? 1.15 : max(lead ? 4 : 2.7, this.hv + (lead ? 1.6 : 0.9)), lead ? 1.6 : 0.7)) break;
        if (this.stuckT > 6) return false;
        yield;
      }
    }
    B.do(null);
    B.rest = 'sit';
    this.look(P.position.clone().setY(P.position.y + 1.6), 3);
    return true;
  }
  private *luring(x: number, z: number, to?: [number, number]): Generator<void, boolean> {
    if (!(yield* this.reach(() => ({ x, z }), PACE.run, 0.8))) return false;
    const B = this.body,
      p = B.position;
    let f: Prey | null = null,
      bd = 60;
    for (const q of this.o.foes?.() ?? []) {
      const d = flat(q.position, p);
      if (!q.down && d < bd) {
        bd = d;
        f = q;
      }
    }
    for (let i = 0; i < 4; i++) {
      this.act('bark');
      yield* this.pause(0.62, () => {
        if (f) {
          this.wish = atan2(f.position.x - p.x, f.position.z - p.z);
          this.look(f.position, 0.3);
          if (abs(turn(this.wish - B.yaw)) > 0.3) this.want = 0.4;
        }
      });
    }
    yield* this.pause(1.2);
    const P = this.g.player.position,
      w = f ? atan2(p.x - f.position.x, p.z - f.position.z) : atan2(p.x - P.x, p.z - P.z),
      e = to ? { x: to[0], z: to[1] } : (this.hole(w, 24, 40) ?? { x: p.x + sin(w) * 20, z: p.z + cos(w) * 20 });
    yield* this.reach(() => e, PACE.sprint, 1.5);
    this.act('bark');
    yield* this.pause(2.5);
    if (!(yield* this.reach(() => P, PACE.run, 2.4, 30))) this.farT = 9;
    return true;
  }
  private *seizing(f: Prey): Generator<void, boolean> {
    const B = this.body,
      p = B.position;
    let t = 0;
    for (;;) {
      if (f.down || (t += this.dt) > 25) return false;
      const d = flat(f.position, p);
      this.bite?.comes(d);
      if (d < LEAP && B.speed > 4 && abs(turn(atan2(f.position.x - p.x, f.position.z - p.z) - B.yaw)) < 0.5) break;
      if (d < 1.2) break;
      this.move(f.position.x, f.position.z, d > 20 ? PACE.run : PACE.sprint, 0.3);
      this.want = max(this.want, min(PACE.sprint, d > 20 ? PACE.run : 9));
      if (d < 9) this.look(a.copy(f.position).setY(f.position.y + 1.2), 0.3);
      yield;
    }
    // the leap: from here to him in a low arc, his chest is the goal
    const from = p.clone();
    this.bite?.leaps();
    this.voice('wolf_growl', 0.8, 0);
    for (let u = 0; u < 1; u += this.dt / AIR) {
      const q = f.position,
        l = flat(q, from) || 1,
        k = max(0, l - 0.55) / l;
      B.yaw = B.yaw + turn(atan2(q.x - from.x, q.z - from.z) - B.yaw) * min(1, 14 * this.dt);
      B.air = u;
      p.set(from.x + (q.x - from.x) * k * u, from.y + (q.y - from.y) * u + 0.42 * sin(Math.PI * u), from.z + (q.z - from.z) * k * u);
      if (u > 0.72 && !f.down) this.strike(f, from);
      yield;
    }
    B.air = null;
    if (!f.down) this.strike(f, from);
    B.put(p.x, p.z, B.yaw, this.g.world.floorAt(p.x, p.z, f.position.y + 0.5));
    B.speed = 1;
    yield* this.pulls(f);
    if (this.bite?.driven) {
      /* bullets, or somebody comes to help: he lets go and is off, away from them and not to the hero */ B.do(null);
      const q = this.bite.from,
        w = atan2(p.x - q.x, p.z - q.z),
        e = this.hole(w, 12, 24) ?? { x: p.x + sin(w) * 14, z: p.z + cos(w) * 14 };
      yield* this.reach(() => e, PACE.sprint, 1.5, 5);
    }
    return true;
  }
  /** He holds the man who lies there, until he is driven off. */
  private *pulls(f: Prey): Generator<void, void> {
    const B = this.body,
      p = B.position,
      off = () => !!this.bite?.driven;
    yield* this.pause(0.35, () => {
      this.want = 0;
    });
    // he takes hold of the sleeve: round to the side of the man where the nearer hand lies
    const rig = (f as { rig?: Rig | null }).rig,
      hand = V(),
      mid = V(),
      grip = () => {
        if (!rig) return hand.copy(f.position);
        rig.bone('L_Hand', hand);
        rig.bone('R_Hand', mid);
        if (mid.distanceToSquared(p) < hand.distanceToSquared(p)) hand.copy(mid);
        return hand;
      };
    yield* this.pause(0.55, () => {
      this.want = 0;
    });
    if (rig) {
      const out = grip().clone();
      rig.bone('Spine2', mid);
      const w = atan2(out.x - mid.x, out.z - mid.z),
        at = { x: out.x + sin(w) * 0.62, z: out.z + cos(w) * 0.62 };
      for (let k = 0; k < 2.2 && !off() && !this.move(at.x, at.z, 2.2, 0.18); k += this.dt) yield;
    }
    for (let k = 0; k < 1.2 && !off(); k += this.dt) {
      const q = grip();
      this.wish = atan2(q.x - p.x, q.z - p.z);
      if (abs(turn(this.wish - B.yaw)) < 0.25) break;
      this.want = 0.3;
      yield;
    }
    if (off()) return;
    this.voice('wolf_growl', 0.7, 0);
    B.do('tug');
    let jerk = 0.3;
    for (let t = 0; t < 2.5 && !off(); t += this.dt) {
      const q = grip();
      this.want = 0;
      this.wish = atan2(q.x - p.x, q.z - p.z);
      if ((jerk -= this.dt) < 0) {
        jerk = 0.45 + Math.random() * 0.25;
        this.bite?.jerk(q, p);
      }
      yield;
    }
    B.do(null);
  }
  private strike(f: Prey, from: V3) {
    this.g.audio.play('thud', { pos: f.position, vol: 0.8 });
    this.bite?.strikes();
    if (this.o.onSeize) this.o.onSeize(f, from);
    else f.hit?.(999, from);
  }
  /** The promise is kept now, and what he does goes on. */
  private kept(ok: boolean) {
    const e = this.end;
    this.end = null;
    e?.(ok);
  }
  private *feeding(from: V3): Generator<void, boolean> {
    const B = this.body,
      p = B.position,
      h = this.g.player.position,
      hero = atan2(h.x - from.x, h.z - from.z);
    let w = atan2(p.x - from.x, p.z - from.z);
    /* not from behind the one who gives */ if (abs(turn(w - hero)) < 2) w = hero + 2 * (Math.sign(turn(w - hero)) || 1);
    const at = () => {
      const l = eats(from.y - this.g.world.floorAt(p.x, p.z, p.y + 0.6));
      return { x: from.x + sin(w) * l, z: from.z + cos(w) * l };
    };
    if (!(yield* this.reach(at, PACE.trot * 0.7, 0.3, 20))) return false;
    for (let t = 0; t < 2.5; t += this.dt) {
      const q = at(),
        l = flat(q, p),
        k = min(1, (0.5 * this.dt) / max(1e-3, l));
      this.wish = atan2(from.x - p.x, from.z - p.z);
      this.look(from, 0.3);
      p.x += (q.x - p.x) * k;
      p.z += (q.z - p.z) * k;
      const e = abs(turn(this.wish - B.yaw));
      if (e > 0.36) this.want = 0.2;
      else B.yaw += turn(this.wish - B.yaw) * min(1, 4 * this.dt);
      if (l < 0.03 && e < 0.06 && B.speed < 0.05) break;
      yield;
    }
    B.food = from;
    B.do('eat');
    yield* this.pause(ACTS.eat * TAKES);
    this.kept(true);
    B.food = from.clone();
    this.look(h.clone().setY(h.y + 1.6), 3);
    yield* this.pause(ACTS.eat * (1 - TAKES));
    B.food = null;
    return true;
  }
  private *chasing(car: { position: V3 }, o: Hunt): Generator<void, boolean> {
    const B = this.body,
      p = B.position,
      c = car.position,
      was = c.clone(),
      way = V();
    let t = 0,
      bark = 0.5;
    for (;;) {
      if (c.distanceToSquared(was) > 0.04) {
        way.subVectors(c, was).setY(0).normalize();
        was.copy(c);
      }
      const d = flat(c, p);
      if ((t += this.dt) > (o.most ?? 1.9) || (t > 1.2 && d < (o.near ?? 5))) break;
      this.move(c.x - way.x * 2.9, c.z - way.z * 2.9, PACE.sprint, 0.6);
      if ((bark -= this.dt) < 0) {
        bark = 0.55 + Math.random() * 0.3;
        this.act('bark');
      }
      yield;
    }
    const run = () => {
      this.wish = atan2(c.x - p.x, c.z - p.z);
      this.want = PACE.sprint;
    };
    o.shots?.(c.clone());
    yield* this.pause(0.3, run);
    // hit: the shoulder gives way under him, he slides on and gets up
    this.deed = 'away';
    this.sore = 1;
    this.o.onAway?.();
    B.do('hit');
    this.voice('wolf_yelp', 1, 12);
    yield* this.pause(0.8, () => {
      this.wish = B.yaw;
      this.want = 1.6;
    });
    return yield* this.fleeing(c.clone(), o.to);
  }
  /** Off to a place nobody sees, away for a while, and back from where nobody looks. */
  private *fleeing(from: V3, to?: P2, away = this.o.away ?? 45): Generator<void, boolean> {
    const B = this.body,
      p = B.position,
      P = this.g.player;
    if (!to) yield* this.pause(0.3);
    const w = atan2(p.x - from.x, p.z - from.z);
    let e: P2 | null = to ?? this.hole(w, 30, 55) ?? { x: p.x + sin(w) * 45, z: p.z + cos(w) * 45 };
    const back = this.g.time + away;
    let t = 0;
    while (e) {
      const there = this.move(e.x, e.z, to ? 6 : 7.4, 2);
      if ((t += this.dt) > 2.5 && flat(p, P.position) > 14 && !this.seen(p)) break;
      if (there) {
        e = flat(p, P.position) < 80 ? this.hole(atan2(p.x - P.position.x, p.z - P.position.z), 25, 50) : null;
        if (!e)
          while (this.seen(p) && this.g.time < back) {
            B.rest = 'lie';
            yield;
          }
      }
      if (t > 40) break;
      yield;
    }
    this.gone = true;
    B.root.visible = false;
    B.speed = 0;
    B.rest = 'stand';
    if (to) this.kept(true);
    while (this.g.time < back || P.state !== 'foot') yield;
    for (let i = 0; ; i++) {
      const l = this.trail.filter((q) => flat(q, P.position) > 11 && !this.seen(q)),
        q = l.at(-1) ?? (i > 60 ? this.hidden() : null);
      if (q) {
        B.put(q.x, q.z, atan2(P.position.x - q.x, P.position.z - q.z), q.y);
        break;
      }
      yield;
    }
    this.appear();
    this.sore = 0.6;
    this.way = [];
    while (!(yield* this.reach(() => P.position, PACE.trot, 2.2, 40))) {
      /* no way from there: he tries it from another side, and is back only when he stands beside the hero */ const q = this.seen(p) ? null : this.hidden();
      if (q) B.put(q.x, q.z, atan2(P.position.x - q.x, P.position.z - q.z), q.y);
      this.way = [];
      this.goal.x = 1e9;
      yield;
    }
    this.o.onBack?.();
    this.look(P.position.clone().setY(P.position.y + 1.6), 3);
    return true;
  }
  /** A place near the hero where nobody looks, best with a straight way to him. */
  private hidden(): V3 | null {
    const P = this.g.player.position;
    let any: V3 | null = null;
    for (let i = 0; i < 6; i++) {
      const w = Math.random() * 6.28,
        r = 14 + Math.random() * 16,
        x = P.x + sin(w) * r,
        z = P.z + cos(w) * r,
        q = V(x, this.g.world.floorAt(x, z, P.y + 2), z);
      if (this.nav.solid(x, z, q.y) || this.seen(q)) continue;
      if (this.nav.open(x, z, P.x, P.z, q.y)) return q;
      any ??= q;
    }
    return any;
  }
  /** An open place in about this direction, best where no eye of the hero or of a foe reaches. */
  private hole(w: number, r0: number, r1: number): P2 | null {
    const p = this.position,
      g = this.g;
    let best: P2 | null = null,
      bs = 1.2;
    for (let i = 0; i < 12; i++) {
      const y = w + (Math.random() - 0.5) * 2,
        r = r0 + Math.random() * (r1 - r0),
        x = p.x + sin(y) * r,
        z = p.z + cos(y) * r,
        gy = g.world.floorAt(x, z, p.y + 3);
      if (abs(gy - p.y) > 9 || this.nav.solid(x, z, gy)) continue;
      let s = 2 - abs(turn(y - w)) * 0.5 + (this.seen(V(x, gy, z)) ? 0 : 1.5) + (this.nav.open(p.x, p.z, x, z, p.y) ? 1.2 : 0);
      for (const f of this.o.foes?.() ?? []) if (!f.down && flat(f.position, { x, z }) < 20) s -= 1.5;
      if (s > bs) {
        bs = s;
        best = { x, z };
      }
    }
    return best;
  }

  // ---- a hand on his neck
  private stroke(secs = 5.6) {
    const P = this.g.player as unknown as Hero,
      B = this.body,
      p = B.position;
    if (this.pat || (P.pose && P.pose !== P.daily)) return;
    const side = Math.sign((P.position.x - p.x) * cos(B.yaw) - (P.position.z - p.z) * sin(B.yaw)) || 1,
      hands = new Hands(),
      turned = new THREE.Quaternion(),
      down = V(),
      there = V(-0.35 * side, 0.1, 1).normalize();
    let face = 0;
    B.do(null);
    B.rest = 'sit';
    this.patT = secs + 1.4;
    this.g.audio.play('cloth', { pos: p, vol: 0.5 });
    const pat = (this.pat = {
      t: 0,
      side,
      secs,
      pose: (r: Rig, dt: number) => {
        if (pat.t > 0.6 && pat.t < pat.secs) {
          const c = ((pat.t - 0.6) % 2.45) / 2.45,
            u = c < 0.68 ? sm(0, 0.68, c) : 1 - sm(0.68, 1, c),
            up = c > 0.68 ? 0.035 * sin(((c - 0.68) / 0.32) * Math.PI) : 0;
          B.coat(0.05 + 0.85 * u, side, h0, h1);
          h0.addScaledVector(h1, up);
          B.press += ((up > 0.01 ? 0.2 : 1) - B.press) * (1 - exp(-7 * dt));
          down.copy(h1).negate().applyQuaternion(turned.copy(r.root.quaternion).invert());
          hands.world(side > 0 ? 1 : 0, h0, { grip: 0.1, n: down, quick: 14 });
          /* he goes down to him; the other hand scratches his chest, below the muzzle */ B.joint('neck1', h0);
          const out = 0.115 * side,
            on = 0.09 + 0.012 * sin(pat.t * 11);
          h0.x += cos(B.yaw) * out + sin(B.yaw) * on;
          h0.z += -sin(B.yaw) * out + cos(B.yaw) * on;
          h0.y -= 0.1;
          r.palms[side > 0 ? 0 : 1].elbow = h2.set(0.4 * side, -0.9, 0.05);
          hands.world(side > 0 ? 0 : 1, h0, {
            grip: 0.18,
            n: there,
            quick: 12,
          });
          hands.crouch(1);
          hands.look = 0.3;
        } else B.press *= exp(-5 * dt);
        hands.apply(r, dt);
        if (r.palms[side > 0 ? 1 : 0].w > 0.05) {
          /* he looks him in the face */ const q = r.root.worldToLocal(B.joint('muzzle', h0));
          face += (max(-0.9, min(0.9, atan2(q.x, q.z))) - face) * (1 - exp(-4 * dt));
          r.lookYaw = face;
        }
      },
    });
    P.pose = pat.pose;
    P.lent = true;
  }
  private patting(dt: number) {
    const q = this.pat!,
      P = this.g.player as unknown as Hero,
      B = this.body,
      s = sin(B.yaw),
      c = cos(B.yaw),
      out = 0.71 * q.side;
    q.t += dt;
    this.still = max(this.still, 1);
    const end = q.secs + 0.2,
      go = q.t < end && P.resist < 0.35 && P.state === 'foot';
    if (!go && q.t < end) q.secs = q.t - 0.2;
    P.guide = go
      ? { x: B.position.x - s * 0.05 + c * out, z: B.position.z - c * 0.05 - s * out, yaw: atan2(-c * q.side, s * q.side), hand: null, side: 1 }
      : null;
    if (q.t > q.secs + 0.9) this.letBe();
  }
  private letBe() {
    const P = this.g.player as unknown as Hero;
    if (P.pose === this.pat!.pose) P.pose = null;
    P.lent = false;
    P.guide = null;
    this.pat = null;
    this.body.press = 0;
  }
}
