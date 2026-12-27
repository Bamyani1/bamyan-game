import type { Hero } from '../../../../actors/player';
import type { V3 } from '../../../../core/types';
import { Ear } from '../../../chapter2/night';
import type { Run, Step } from '../../../run';
import { flat, V, wrap } from '../../noise';
import { armed, arrive, day, face, gunDown, gunUp, lay, on, type P2 } from './common';
import { sheet, shown } from './drawing';
import { hill, type Hill } from './hill';
import { END, ROCK } from './place';
import { say, tell } from './say';
import type { Seeker } from './seekers';
import { Snares } from './snares';
import { LOST, SEARCH } from './track_words';
import { runs } from './work';
/** The hollow in the thickest fog: he finds Gorgak by his ears, among nets with bells, and two men hold a lantern to his face. */
const { atan2, hypot, max, min, sin, cos, random, PI } = Math;
const /** straight to the rock */ WAY = atan2(ROCK.x - END.x, ROCK.z - END.z),
  NETS = [0.2, 0.4, 0.57].map((k, i) => ({
    x: END.x + (ROCK.x - END.x) * k + [0.6, -1.4, 0.8][i],
    z: END.z + (ROCK.z - END.z) * k,
    yaw: WAY + [0.1, -0.16, 0.12][i],
  })),
  /** they walk to and fro, two beside the way and one on the slope */ WALKS: P2[][] = [
    [
      { x: -2861, z: -146 },
      { x: -2851, z: -136 },
      { x: -2843, z: -128 },
    ],
    [
      { x: -2822, z: -164 },
      { x: -2816, z: -152 },
      { x: -2811, z: -143 },
    ],
    [
      { x: -2838, z: -104 },
      { x: -2826, z: -98 },
      { x: -2816, z: -100 },
    ],
  ],
  WATER: P2 = { x: -2872, z: -118 },
  /** so long he has to stand before he hears more than himself, seconds */ STILL = 1.2,
  /** a breath every so many seconds */ BREATH = 2.7,
  /** from here on two of them come to him; here the breathing stops, metres from the rock */ MEET = 29,
  STOPS = 10,
  /** the whistle reaches so far, metres */ WHISTLE = 60;
/** What he hears: when he walks his own feet, when he stands still everything else, and Gorgak's breath from where he really is. */
class Listen {
  /** 0 his own feet .. 1 everything */ k = 0;
  still = 0;
  walked = 0;
  /** breaths heard while he stood */ heard = 0;
  /** Gorgak has stopped breathing */ dead = false;
  private t = 0;
  private ear: Ear;
  private other = 2;
  constructor(
    private m: Run,
    private H: Hill,
  ) {
    const g = m.g,
      water = g.audio.loop('ditch', { pos: on(m, WATER), vol: 0, ref: 16 });
    this.ear = new Ear(m);
    const lungs = ['wolf_hurt', 'wolf_hurt_far'].map((n) => g.audio.loop(n, { pos: this.from(), vol: 0 }));
    m.after(() => [water, ...lungs].forEach((l) => l.stop(0.8)), true);
    m.each((dt) => {
      const P = g.player,
        v = hypot(P.velocity.x, P.velocity.z);
      if (!dt) return;
      if (v < 0.25) {
        this.still += dt;
        this.walked = 0;
      } else {
        this.still = 0;
        this.walked += dt;
      }
      const want = this.still > STILL ? 1 : 0;
      this.k += (want - this.k) * (1 - Math.exp(-dt * (want ? 2.4 : 6)));
      water.set({ vol: this.dead ? 0 : 0.08 + 0.75 * this.k });
      /* near one hears the throat, far only the breath */ const d = this.far0,
        close = Math.max(0, Math.min(1, (34 - d) / 20)),
        loud = this.dead ? 0 : max(this.k, max(0, 0.5 - d / 60)),
        pos = this.from();
      lungs.forEach((l, i) => l.set({ pos, vol: loud * (i ? 1 - close : close) }));
      if (this.dead) return;
      if ((this.t += dt) > BREATH) {
        this.t = 0;
        this.breath();
      }
      if ((this.other -= dt) < 0 && this.k > 0.6) {
        this.other = 5 + random() * 5;
        this.far();
      }
    });
  }
  /** From here to the rock. */
  get way() {
    return face(this.m.g.player.position, ROCK);
  }
  get far0() {
    return flat(this.m.g.player.position, ROCK);
  }
  /** As if he were nearer than he is, but from the right side: a breath doesn't carry 70 m. */
  private from() {
    const p = this.m.g.player.position,
      d = min(this.far0, 5 + this.far0 * 0.12),
      y = this.way;
    return V(p.x + sin(y) * d, p.y + 0.6, p.z + cos(y) * d);
  }
  private breath() {
    if (this.k < 0.6) return;
    this.heard++;
    this.ear.show(this.way, 0.16 + min(0.4, this.far0 / 170), BREATH);
  }
  /** Gorgak answers his whistle: once, clearly. */
  answer() {
    this.t = -1.5;
    this.m.g.audio.play('wolf_growl', { pos: this.from(), vol: 0.75, rate: 0.8 });
    this.ear.show(this.way, 0.13, 3.4);
  }
  /** a stone that rolls away, or one of their radios */ private far() {
    const g = this.m.g,
      k = this.H.S.nearest();
    if (random() < 0.5 && k) return g.audio.play(random() < 0.5 ? 'radio_on' : 'radio_off', { pos: k.pos, vol: 0.9, ref: 9 });
    const a = random() * 6.28;
    g.audio.play('stone', { pos: V(g.player.position.x + sin(a) * 14, g.player.position.y, g.player.position.z + cos(a) * 14), vol: 0.5 });
  }
}
/** A low stone that he can lay the gun behind: where he is when they come there is always one near. */
async function stones(m: Run) {
  const g = m.g,
    f = await m.guard(g.assets.model('nature/rock_1.glb')),
    l: (P2 & { yaw: number })[] = [];
  for (let i = 0; i < 11; i++) {
    const a = WAY + PI + (i - 5) * 0.27,
      r = MEET - 3.5 + (i % 2) * 2.2,
      p = { x: ROCK.x + sin(a) * r, z: ROCK.z + cos(a) * r, yaw: i * 1.9 },
      o = lay(m, f!.scene.clone(), p, -0.08);
    o.scale.setScalar(0.42 + 0.05 * (i % 3));
    l.push(p);
  }
  return l;
}
/** They go to and fro until something else is asked of them. */
function patrol(k: Seeker, way: P2[], free: () => boolean) {
  const go = async () => {
    for (let i = 0; k.up; i++) {
      const p = i % (2 * way.length - 2),
        q = way[p < way.length ? p : 2 * way.length - 2 - p];
      if (!(await k.walk([{ x: q.x, z: q.z, how: i % 2 ? 'down' : 'up', wait: 2.4 }]))) return;
      if (!free()) return;
    }
  };
  void go();
}
/** Two of them out of the fog, from both sides. He is a shepherd boy as long as nobody sees the gun and he stays where he is. */
async function met(m: Run, H: Hill, all: (P2 & { yaw: number })[]) {
  const g = m.g,
    P = g.player as unknown as Hero,
    p0 = V().copy(P.position),
    stone = [...all].sort((a, b) => flat(a, p0) - flat(b, p0))[0],
    y = face(p0, ROCK);
  /* whoever is far off is taken from there and comes out of the fog nearer by */ [0, 1].forEach((i) => {
    const k = H.S.list.find((s) => s.i0 === i)!;
    if (flat(k.pos, p0) < day(m).fog.sight * 2.6) return;
    const a = y + (i ? 1.9 : -1.9);
    H.S.drop(i);
    H.S.add(i, { x: p0.x + sin(a) * 27, z: p0.z + cos(a) * 27, yaw: a + PI }).flame = 0;
  });
  const [one, two] = [0, 1].map((i) => H.S.list.find((s) => s.i0 === i)!),
    both = [one, two];
  let bends = false,
    /* the gun is gone: whoever has come up to him stays there */ calm = false,
    done = false,
    t = 9;
  for (const k of both) {
    k.forget();
    k.deaf = true;
    k.eyes = 0;
  }
  const stands = [false, false],
    dist = () => min(...both.map((k) => flat(k.pos, P.position)));
  m.each((dt) => {
    for (const k of both) k.flame = min(1, k.flame + dt * 0.7);
    if (done || H.S.found) return;
    if ((t += dt) > 0.4) {
      t = 0;
      both.forEach((k, i) => {
        if (stands[i]) return;
        const p = P.position,
          a = face(p, one.pos) - 0.75;
        /* the second comes to stand beside the first */ const to = i ? { x: p.x + sin(a) * 1.9, z: p.z + cos(a) * 1.9 } : p,
          d = flat(k.pos, p);
        if (d > (i ? 2.2 : 1.45)) void k.walk([{ x: to.x, z: to.z }], { pace: d > 9 ? 2.3 : 1.4 });
        else {
          stands[i] = calm;
          k.stand();
          k.look(p);
        }
      });
    }
    const near = dist();
    if (near < 4.2 && armed(m) && !bends) {
      done = true;
      H.lose(one, LOST.gun);
    } else if (near < 14 && (runs(m) || flat(P.position, p0) > 11)) {
      done = true;
      say(m, 'm3-71', { now: true });
      H.S.raise(one);
      H.lose(one, LOST.ran);
    }
  });
  await m.use(SEARCH.gun, undefined, on(m, stone), SEARCH.under, 2);
  bends = true;
  await gunDown(m, { ...stone, x: stone.x - sin(y) * 0.45, z: stone.z - cos(y) * 0.45 });
  m.goal(SEARCH.calm);
  calm = true;
  await m.until(() => stands[0] || (stands[1] && flat(one.pos, P.position) < 3));
  /* he stands before them; his camera is free */ const hold = () =>
    (P.guide = { x: P.position.x, z: P.position.z, yaw: face(P.position, one.pos), hand: null, side: 0 });
  P.crouching = false;
  hold();
  let shift = 0,
    turns = 0;
  const held = { on: true };
  const free = () => {
    held.on = false;
    P.guide = null;
  };
  m.after(free, true);
  m.each((dt) => {
    if (!held.on || done) return;
    /* his view goes to them once, then it is his again */ if ((turns += dt) < 1.3)
      P.camera.yaw += wrap(face(P.position, one.pos) + 0.5 - P.camera.yaw) * (1 - Math.exp(-dt * 5));
    const I = g.input;
    /* he wants to run: then he runs, and they after him */ shift =
      I.down('ShiftLeft') && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((k) => I.down(k)) ? shift + dt : 0;
    if (shift < 0.3) return;
    free();
    done = true;
    say(m, 'm3-71', { now: true });
    H.S.raise(one);
    H.lose(one, LOST.ran);
  });
  for (const l of ['m3-61', 'm3-62', 'm3-63', 'm3-64'] as const) await tell(m, l);
  const paper = sheet();
  let up = 0;
  one.n.root.add(paper);
  g.engine.adopt(paper);
  paper.visible = false;
  let shows = true;
  one.right = (r, dt) => {
    up += ((shows ? 1 : 0) - up) * (1 - Math.exp(-dt * 6));
    const q = r.palms[1];
    q.w = q.dir = up;
    q.p.set(-0.16, 1.3, 0.46);
    q.f.set(0.25, 0.9, 0.3).normalize();
    q.n.set(0.35, -0.1, -0.93).normalize();
    q.grip = 0.75;
    paper.visible = up > 0.25;
    paper.position.set(-0.13, 1.44, 0.53);
    paper.rotation.set(-0.12, 0.1, 0.03);
    if (up > 0.02 || shows) return;
    q.w = q.dir = 0;
    one.right = null;
    paper.removeFromParent();
  };
  /* the paper stands before him until he has answered */ const dog = Promise.all([tell(m, 'm3-65'), m.wait(2.6)]).then(() => tell(m, 'm3-66'));
  void shown(m, dog).catch(() => {});
  await dog;
  for (const l of ['m3-67', 'm3-68', 'm3-69'] as const) await tell(m, l);
  shows = false;
  /* the breathing goes on, and the ring on the ground says where he must not point */ m.goal(SEARCH.point);
  let points = false;
  g.interact.add({ id: 'point', pos: () => P.position, r: 3, label: SEARCH.there, priority: 8, run: () => (points = true) });
  const no = () => g.interact.remove('point');
  m.after(no, true);
  await m.until(() => points);
  no();
  const to = P.camera.yaw,
    there = { x: P.position.x + sin(to) * 40, z: P.position.z + cos(to) * 40 };
  let arm = 0,
    down = false;
  P.guide!.yaw = to;
  const L = P.lay((r, dt) => {
    arm += ((down ? 0 : 1) - arm) * (1 - Math.exp(-dt * 7));
    const q = r.palms[1];
    q.w = q.dir = arm;
    /* seen a little from the side, or his back hides it */ if (!down) P.camera.yaw += wrap(to + 0.8 - P.camera.yaw) * (1 - Math.exp(-dt * 4));
    q.p.set(-0.22, 1.47, 0.72);
    q.f.set(0.02, 0.06, 1).normalize();
    q.n.set(0.3, -0.95, 0).normalize();
    q.grip = 0.12;
    if (!down || arm > 0.03) return;
    q.w = q.dir = 0;
    L.off();
  });
  const wrong = Math.abs(wrap(to - face(P.position, ROCK))) < 0.62;
  const told = tell(m, 'm3-69a');
  await m.wait(0.5);
  for (const k of both) k.look(there);
  await Promise.all([told, m.wait(2.6)]);
  down = true;
  if (wrong) {
    done = true;
    for (const k of both) k.look({ x: ROCK.x, z: ROCK.z });
    H.S.raise(one);
    return void H.lose(one, LOST.told);
  }
  m.did();
  for (const [i, k] of both.entries()) {
    const s = i ? 1.6 : -1.6,
      a = { x: there.x + cos(to) * s, z: there.z - sin(to) * s };
    k.look(null);
    /* round him, not through him */ const q = { x: P.position.x + sin(to) * 3 + cos(to) * s * 1.3, z: P.position.z + cos(to) * 3 - sin(to) * s * 1.3 };
    void k.walk([q, a, { ...a, how: 'up', wait: 60 }], { pace: 1.55 });
  }
  await m.until(() => flat(two.pos, P.position) > 5);
  two.look(P.position);
  await tell(m, 'm3-70');
  two.look(null);
  free();
  done = true;
  await m.until(() => dist() > 8);
  if (day(m).laid) {
    await m.use(SEARCH.take, undefined, day(m).laid!.o.position, SEARCH.take, 2);
    await gunUp(m);
  }
  say(m, 'm3-72');
  /* once out of sight they look for him again */ void m
    .until(() => dist() > 32)
    .then(() => both.forEach((k) => ((k.eyes = 1), (k.deaf = false))))
    .catch(() => {});
}
export const search: Step = {
  id: 'search',
  back: (m) => arrive(m, END),
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      H = hill(m),
      { fog } = day(m),
      ear = new Listen(m, H);
    void g.audio.prepare?.('wolf');
    g.audio.music(null);
    H.hold = true;
    fog.thin(7, 16, 240);
    H.S.drop();
    WALKS.forEach((w, i) => patrol(H.S.add(i, { ...w[0], yaw: face(w[0], w[1]) }), w, () => !meeting));
    let meeting = false,
      whistled = -99,
      calls = 0,
      rang = false;
    const near = stones(m);
    const nets = new Snares(m, NETS, (at, r) => {
      /* they think the wolf is in it, and run */ H.S.hear(at, r, 2, 3.3);
      say(m, 'm3-59', { at: () => at, now: true });
      if (rang) return;
      rang = true;
      /* they have been there and found nothing */ let there = 0;
      void m
        .until((dt) => {
          there += dt;
          return there > 6 && H.S.list.every((k) => k.state === 'search') && flat(P.position, at) > 6;
        })
        .then(() => say(m, 'm3-60', { at: () => at }))
        .catch(() => {});
    });
    H.S.onFound = (by) => H.lose(by, g.time - nets.last < 25 ? LOST.net : g.time - whistled < 25 ? LOST.whistle : g.time - H.ran < 7 ? LOST.heard : LOST.seen);
    const whistle = async () => {
      whistled = g.time;
      calls++;
      const at: V3 = V().copy(P.position);
      g.audio.play('whistle_soft', { pos: at });
      await m.wait(0.7);
      H.S.hear(at, WHISTLE);
      if (calls === 1) say(m, 'm3-52', { now: true });
      await m.wait(1);
      ear.answer();
      if (calls > 1) return;
      say(m, 'm3-53');
      const k = H.S.nearest();
      if (!k) return;
      for (const l of ['m3-54', 'm3-55', 'm3-56'] as const) say(m, l, { at: () => k.pos });
    };
    let first = false,
      nudged = 0;
    m.each((dt) => {
      if (!first && ear.walked > [6, 12][nudged]) say(m, (['m3-50', 'm3-51'] as const)[nudged++]);
      if (dt && first && !meeting && !ear.dead && P.state === 'foot' && !g.ui.blocking && g.time - whistled > 5 && g.input.pressed('KeyH'))
        void whistle().catch(() => {});
    });
    say(m, 'm3-49');
    m.goal(SEARCH.listen);
    await m.until(() => ear.heard > 0);
    await m.wait(1.4);
    first = true;
    m.did();
    m.goal(SEARCH.find, SEARCH.whistle);
    await m.until(() => ear.far0 < MEET && !H.S.found);
    meeting = nets.quiet = true;
    await met(m, H, await near);
    m.goal(SEARCH.find, SEARCH.whistle);
    meeting = nets.quiet = false;
    await m.until(() => ear.far0 < STOPS);
    ear.dead = true;
    /* he goes on more and more slowly */ (P as unknown as Hero).limit = 1.1;
    m.after(() => ((P as unknown as Hero).limit = 1e9), true);
    H.hold = true;
    await m.wait(1.7);
    /* very close, where he isn't looking */ const y = P.camera.yaw + PI;
    g.audio.play('wolf_growl', { pos: V(P.position.x + sin(y) * 1.4, P.position.y + 0.6, P.position.z + cos(y) * 1.4), vol: 1.3 });
    await m.wait(0.7);
    await tell(m, 'm3-73');
    H.S.drop();
  },
};
