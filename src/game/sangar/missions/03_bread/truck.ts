import type { Person } from '../../../../actors/person';
import { rank } from '../../../../actors/people';
import type { Hero } from '../../../../actors/player';
import type { Rig } from '../../../../actors/rig';
import type { CameraShot, V3 } from '../../../../core/types';
import { combat } from '../../../../combat';
import { Hands } from '../../../life/hands';
import { box, mesh, std } from '../../../life/things';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { THEM } from '../../words';
import { TRUCK_SAYS as S } from './bread_words';
import { arrive, day, lay, on } from './common';
import { tie, Tread } from './home';
import { bound } from './leg';
import { lift, stands } from './lid';
import { DOWN, PASS } from './place';
import { BED, grab, hang, Lorry, TAIL } from './ride';
import { say, tell } from './say';
/** The truck, the empty crates and the ride. */
const { sin, cos, min, max, PI } = Math,
  /** m: they talk, they see him */ HEARS = 75,
  SEEN = 17,
  /** s in which the truck is never faster than he is */ SLOW = 15,
  /** from the tail of the truck, metres back and to its left: the two on the ground */ BOXES = [
    [3.1, 1.55],
    [3.3, -1.5],
  ],
  /** the great empty niche */ CLIFF = { x: -1005, z: -719 },
  /** the road over the plain and in behind it, and from where one sees that and both niches */ ROUND = [
    [-1390, -545],
    [-1425, -585],
    [-1440, -606],
    [-1454, -644],
    [-1466, -684],
    [-1475, -748],
    [-1470, -803],
    [-1460, -872],
  ].map(([x, z]) => ({ x, z })),
  /** below in the fields, no tree before the cliff */ HOME = { x: -2652, z: -64 },
  VALLEY = { x: -1250, z: 100 };
const film = (m: Run, from: V3, look: V3, fov: number, o: Partial<CameraShot> = {}) => {
  m.g.ui.chart(false);
  void m.g.player.camera.cinematic([{ from: from.toArray(), look: look.toArray(), fov, dur: 60, ...o }], { hold: true, cut: true });
};
/** His gun hangs on his back, both hands are free and no picture is taken past its sights. */
const bare = (m: Run) => combat(m.g).guns.draw(null);
/** The two who load: hands on the end of the crate, and into the cab when they see him. */
class Loaders {
  readonly men: Person[];
  /** both are in, the doors are shut */ inside = 0;
  private k = 0;
  private pushes = true;
  constructor(
    private m: Run,
    private L: Lorry,
  ) {
    this.men = [0, 1].map((i) => {
      const { model, look } = rank('soldier', i + 7),
        p = L.world(i ? -0.5 : 0.5, 0, TAIL - 1.75),
        n = m.person('loader' + i, model, THEM.one, { x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: PI / 2 }, { look }) as unknown as Person,
        H = new Hands(),
        at = V(0, 0, 0);
      n.foe = true;
      n.act = (r: Rig, dt: number) => {
        H.upright = true;
        if (this.pushes) {
          H.bend(0.28 + 0.05 * sin(m.g.time * 2 + i));
          for (const s of [0, 1]) {
            L.box.o.localToWorld(at.set(-0.8, 0.12 + 0.3 * s, (i ? 1 : -1) * (0.16 + 0.2 * s)));
            H.world(s, at, { f: V(0, 0.4, 1), n: V(0, -0.2, 1), grip: 0.3, quick: 12 });
          }
        }
        H.apply(r, dt);
      };
      return n;
    });
    m.each((dt) => {
      if (!this.pushes) return;
      /* shove by shove */ const near = flat(m.g.player.position, L.v.position) < HEARS;
      if (near) this.k = min(1, this.k + (dt / 15) * max(0, 1 + 1.6 * sin(m.g.time * 2.1)));
      L.slide(this.k);
      this.men.forEach((n, i) => {
        const p = L.world(i ? -0.42 : 0.42, 0, L.box.o.position.z - 1.42);
        if (p.z !== n.position.z && flat(p, n.position) > 0.25) void n.walkTo(p.x, p.z, { stop: 0.15 });
        else n.faceTo(L.world(0, 1, 0));
      });
    });
  }
  async flee() {
    const { m, L } = this;
    this.pushes = false;
    L.slide(1);
    await Promise.all(
      this.men.map(async (n, i) => {
        await m.wait(0.25 + 0.3 * i);
        /* round the far side */ for (const [x, z] of [
          [-1.9 - 0.4 * i, TAIL + 0.3],
          [-1.85, 1.9 - 0.7 * i],
        ]) {
          const p = L.world(x, 0, z);
          await Promise.race([m.guard(n.walkTo(p.x, p.z, { run: true, stop: 0.5 })), m.wait(6)]);
        }
        m.g.audio.play('door_close', { pos: n.position, vol: 0.9 });
        n.remove();
        m.people.delete(n.id);
        this.inside++;
      }),
    );
  }
}
export const truck: Step = {
  id: 'truck',
  back: async (m) => {
    await arrive(m, PASS);
    (await day(m).wolf({ x: PASS.x + 1.2, z: PASS.z + 0.6, yaw: PASS.yaw })).heel();
  },
  enter: async (m) => {
    const g = m.g,
      d = day(m),
      P = g.player as unknown as Hero,
      D = d.dog!,
      B = D.body,
      c = P.camera;
    d.fog.lift(0.1);
    bound(m, D);
    D.lame = 0.25;
    D.o.foes = () => [];
    const L = new Lorry(m),
      crew = new Loaders(m, L),
      yaw = L.at(L.s).yaw,
      behind = L.world(0, 0, TAIL - 2.5),
      spot = ([back, left]: number[]) => {
        const p = L.world(left, 0, TAIL - back);
        return { x: p.x, z: p.z };
      },
      /* the numbers look to where he comes from */ boxes = BOXES.map((b, i) => stands(m, i as 0 | 1, { ...spot(b), yaw: yaw + PI / 2 + 0.35 - 0.3 * i })),
      cab = () => L.world(0.6, 2, 2.3);
    /* no potatoes grow through the crates */ g.world.clear.push([behind.x, behind.z, 9.5]);
    boxes[1].lid.position.set(0.12, 0.36, 0.72);
    boxes[1].lid.rotation.x = 1.12;
    const board = mesh(box(2.4, 0.04, 0.8), std(0x5a2018, 0.8), 0, 0, 0);
    lay(m, board, { ...spot([1.5, 2.9]), yaw: yaw + 0.4 }, 0.05);
    L.v.driver = 'ai';

    /* they talk while he runs down */ let seen = false;
    void (async () => {
      await m.until(() => flat(P.position, L.v.position) < HEARS);
      for (const k of ['m3-115', 'm3-116', 'm3-117', 'm3-118'] as const) if (!seen) await tell(m, k);
      /* only if there is time to hear it out */ if (!seen && flat(P.position, L.v.position) > SEEN + 14) say(m, 'm3-119', { at: cab });
    })().catch(() => {});
    const path = DOWN.slice(1).map((p) => on(m, p));
    m.goal(S.down);
    m.mark('goal', () => path[0] ?? L.v.position, 'objective');
    m.each(() => {
      /* a shorter way of his own is as good */ while (
        path.length &&
        (flat(P.position, path[0]) < 6 || flat(P.position, L.v.position) < flat(path[0], L.v.position))
      )
        path.shift();
    });
    await m.until(() => flat(P.position, crew.men[0].position) < SEEN);
    seen = true;
    g.ui.hush();
    say(m, 'm3-120', { now: true });
    void crew.flee();

    await m.use(S.look, undefined, () => boxes[0].o.position, S.lid, 2.2);
    const o = boxes[0].o,
      aside = o.localToWorld(V(-1.45, 0, -0.15));
    void D.goTo(aside.x, aside.z, { stop: 0.3 });
    bare(m);
    await lift(m, boxes[0]);
    const from = o.localToWorld(V(0.5, 1.85, 0.85)),
      down = o.localToWorld(V(-0.02, 0.4, -0.12));
    /* no arm of his before the picture */ const back = o.localToWorld(V(0.95, 0, 1.75));
    P.teleport(back.x, back.z, o.rotation.y + PI);
    film(m, from, down, 46, { to: o.localToWorld(V(0.35, 1.7, 0.7)).toArray(), dur: 9 });
    say(m, 'm3-121');
    await Promise.all([m.wait(3.6), tell(m, 'm3-122')]);
    say(m, 'm3-123');
    const stand = o.localToWorld(V(0.62, 0, 1.05));
    P.teleport(stand.x, stand.z, o.rotation.y + PI);
    film(m, o.localToWorld(V(-1.5, 1.3, 3.3)), o.localToWorld(V(-0.35, 0.5, -0.3)), 46, { to: o.localToWorld(V(-1.7, 1.25, 3.15)).toArray(), dur: 9 });
    await afraid(m, D, o);
    c.release();
    g.ui.chart(true);

    const tail = () => L.world(0, 0, TAIL - 0.7);
    await m.use(S.last, undefined, () => L.world(0, BED + 0.7, TAIL - 0.5), S.lid, 1.8, tail);
    P.setControl(false);
    P.teleport(tail().x, tail().z, yaw);
    bare(m);
    const hands = grab(m, (i, out) => L.world(i ? -0.3 : 0.3, BED + 0.7, TAIL + 0.1, out), { f: V(0, 0.6, 0.9), n: V(0, -0.7, 0.7) });
    await m.until(() => crew.inside > 1);
    await m.wait(0.9);
    L.want = 3;
    await m.wait(0.55);
    hands.off();
    P.setControl(true);
    say(m, 'm3-125', { now: true });

    /* it waits for him in secret */ let ran = 0,
      held = false;
    m.goal(S.run);
    m.mark('goal', () => L.v.position, 'objective');
    g.interact.add({
      id: 'tail',
      pos: () => L.world(0, 0.6, TAIL),
      r: 2.6,
      label: S.hold,
      priority: 9,
      enabled: () => !held && ran > 1.2,
      run: () => (held = true),
    });
    m.after(() => g.interact.remove('tail'), true);
    await m.until((dt) => {
      ran += dt;
      const gap = flat(P.position, tail());
      if (ran < SLOW) L.want = gap > 9 ? 2.6 : gap > 4 ? 3.8 : 4.6;
      else L.away();
      return held || gap > 45;
    });
    g.interact.remove('tail');
    m.did();
    g.ui.unmark('goal');
    if (held) {
      L.want = 6.5;
      await hang(m, L, () => say(m, 'm3-126'));
    }
    L.away();
    D.heel();
    await m.wait(held ? 3.2 : 1);

    /* small and smaller, and gone behind the cliff */ const h = P.position.clone();
    D.look(on(m, L.at(L.s + 60), 1.4), 5);
    D.act('bark');
    await m.wait(1.5);
    L.jump(ROUND, 75);
    const eye = on(m, VALLEY, 30).toArray(),
      [near, on1] = [95, 135].map((k) => on(m, L.at(k), 5).toArray());
    g.ui.chart(false);
    void c.cinematic(
      [
        { from: eye, look: near, lookTo: on1, fov: 5, fovTo: 6, dur: 3.4, ease: 'linear' },
        { from: eye, look: on1, lookTo: [-900, 70, -850], fov: 6, fovTo: 40, dur: 3.2 },
      ],
      { hold: true, cut: true },
    );
    say(m, 'm3-127');
    await m.wait(6);
    L.gone();
    const bells = g.audio.loop('bells_walk', { pos: V(h.x - 14, h.y + 3, h.z - 12), vol: 1 });
    m.after(() => bells.stop(2));
    await m.wait(1.6);
    c.release();
    g.ui.chart(true);

    await m.use(S.scarf, undefined, () => P.position, S.tie, 9);
    const f = P.position,
      y = P.yaw;
    film(m, on(m, { x: f.x + sin(y + 0.35) * 1.9, z: f.z + cos(y + 0.35) * 1.9 }, 1.5), V(f.x, f.y + 1.35, f.z), 40, { dur: 6 });
    say(m, 'm3-128');
    bare(m);
    await tie(m);
    c.release();
    g.ui.chart(true);

    new Tread(m, () => P.position, 0.42);
    new Tread(m, () => D.position, 0.3);
    say(m, 'm3-130');
    await m.reach(S.home, undefined, [HOME.x, HOME.z], { r: 3, foot: true });
    await last(m);
  },
};
/** Gorgak smells the straw and will not stay near it. */
async function afraid(m: Run, D: NonNullable<ReturnType<typeof day>['dog']>, o: V3Like) {
  const B = D.body,
    p = o.localToWorld(V(-1.45, 0, -0.15)),
    into = o.localToWorld(V(-0.45, 0.62, -0.05)),
    dir = V(p.x - into.x, 0, p.z - into.z).normalize();
  await Promise.race([D.goTo(p.x, p.z, { stop: 0.25 }), m.wait(3)]);
  let t = 0,
    said = false;
  B.food = into;
  B.do('sniff');
  await m.until((dt) => {
    t += dt;
    D.look(into, 0.4);
    B.meek += ((t > 1.5 ? 1 : 0) - B.meek) * (1 - Math.exp(-9 * dt));
    if (t > 1.7 && t < 3) {
      B.position.x += dir.x * dt * 0.75;
      B.position.z += dir.z * dt * 0.75;
    }
    if (!said && t > 1.8) {
      said = true;
      D.act('yelp');
      say(m, 'm3-124');
    }
    return t > 4.2;
  });
  B.food = null;
  D.heel();
}
type V3Like = { localToWorld(v: V3): V3 };
/** Gorgak stops, looks toward the cliff and howls. From far away something answers. */
async function last(m: Run) {
  const g = m.g,
    D = day(m).dog!,
    B = D.body,
    p = B.position,
    P = g.player as unknown as Hero,
    a = Math.atan2(CLIFF.x - p.x, CLIFF.z - p.z),
    far = V(p.x + sin(a) * 70, p.y + 12, p.z + cos(a) * 70),
    /** round him, metres off and radians from where he looks */ by = (r: number, w: number, up = 0) =>
      on(m, { x: p.x + sin(a + w) * r, z: p.z + cos(a + w) * r }, up);
  P.setControl(false);
  bare(m);
  g.ui.hud(false);
  /* one beside the other, nobody before the picture */ const h = by(1.15, -1.75);
  P.teleport(h.x, h.z, a);
  B.put(p.x, p.z, a, p.y);
  void D.stay(p.x, p.z, a, 'stand');
  D.look(far, 14);
  film(m, by(3, 2.25, 0.75), by(0.8, -0.5, 1), 46, { to: by(3.15, 2.3, 0.78).toArray(), dur: 9 });
  await m.wait(1);
  D.act('howl');
  await m.wait(4.8);
  g.audio.play('wolf_howl', { pos: far, vol: 0.3, rate: 0.86 });
  B.alert = 1;
  await m.wait(2.6);
}
