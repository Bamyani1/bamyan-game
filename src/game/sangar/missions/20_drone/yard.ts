import { bite } from '../../../../actors/folk';
import { Hands } from '../../../life/hands';
import { enemy } from '../../../../actors/people';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { combat } from '../../../../combat';
import { arm, foe, KINDS, type Kind } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { THEM } from '../../words';
import { quiet } from '../16_truck/steal';
import { build, type Base } from './base';
import { DEEP, HOLE, inYard, STANDS, WIDE } from './place';
import { alive, carAt, fight, flat, hero, keep, light, mate, music, PAINT, stage, yard } from './stage';
import { GOAL, LABEL, NUDGE, TALK } from './words';
/** The yard: in at the back while four of them eat, or through the gate with the truck. Who is heard has to fight all of them. */
/** seconds their meal takes */ const MEAL = 210;
/** Both hands beside the head, palms to the front. */
const up = (r: Rig) => {
  for (let i = 0; i < 2; i++) {
    const q = r.palms[i],
      s = i ? -1 : 1;
    q.p.set(s * 0.33, r.local('Head', q.p).y + 0.1, 0.16);
    q.f.set(s * 0.1, 1, 0.05).normalize();
    q.n.set(0, 0, 1);
    q.dir = 1;
    q.grip = 0.1;
    q.w = 1;
  }
};
/** Where she and the friends begin: in the street beside Sohrab's truck. */
export const street = (m: Run) => {
  const t = yard(m).truck;
  return { x: t.x + Math.cos(t.yaw) * 3.4, z: t.z - Math.sin(t.yaw) * 3.4, yaw: t.yaw };
};
export const truck = (m: Run) => carAt(m, 'truck', 'truck', yard(m).truck, { look: 'canter', color: PAINT, health: 6000 });
/** The four at the cloth. Until they are called to their guns they are only people who eat. */
class Eaters {
  n: Person[];
  men: Soldier[] = [];
  /** hands up */ held = false;
  constructor(
    private m: Run,
    at: { x: number; y: number; z: number },
    yaw: number,
  ) {
    this.n = [0, 1, 2, 3].map((i) => {
      const a = yaw + 0.5 + (i * Math.PI) / 2,
        n = enemy(m, 'eat' + i, KINDS[i ? 'guard' : 'runner'].rank, i + 2, { x: at.x + Math.sin(a) * 1.06, z: at.z + Math.cos(a) * 1.06, y: at.y, yaw: a + Math.PI }, { name: THEM.one }) as unknown as Person,
        h = new Hands();
      let t = i * 0.9;
      void n.play(i % 2 ? 'sit_ground' : 'sit_ground_b', { loop: true });
      n.act = (r, dt) => {
        t += dt;
        if (n.sat && !this.held && t % 15 < 12) bite(r, h, t, null, true);
        h.apply(r, dt);
      };
      return n;
    });
  }
  get up() {
    return this.men.length > 0;
  }
  /** To their guns. */
  wake() {
    if (this.up || this.held) return;
    this.men = this.n.filter((n) => !n.down && !n.gone).map((n, i) => {
      n.act = null;
      void n.play(null);
      return arm(this.m.g, n, i ? 'guard' : 'runner', {}, { squad: 'yard' });
    });
  }
  hold() {
    this.held = true;
    for (const n of this.n) {
      n.act = (r) => up(r);
      n.faceTo(this.m.g.player.position);
    }
  }
}
const KIND: Kind[] = ['guard', 'guard', 'runner'];
export async function takeYard(m: Run): Promise<Base> {
  const g = m.g,
    k = keep(m),
    y = yard(m),
    way = (k.way ??= 'meal'),
    w = await stage(m, street(m)),
    P = hero(m),
    lorry = truck(m) as Vehicle & { locked: boolean },
    b = build(m),
    on = (f: number, l: number, turn = 0) => {
      const [x, z] = inYard(y, f, l);
      return { x, z, y: g.world.floorAt(x, z), yaw: y.yaw + turn };
    },
    eat = new Eaters(m, b.cloth, y.yaw + STANDS.cloth[2]),
    posts = [
      { at: on(DEEP - 2.2, -2.2), round: undefined },
      { at: on(-10, -3, Math.PI), round: [on(-10, -3), on(-9, 14), on(8, 14), on(9, -13), on(0, -14)].map((q) => ({ x: q.x, z: q.z, wait: 9 })) },
      ...(way === 'ram' ? [{ at: on(6, -11), round: undefined }] : []),
    ],
    sentries = posts.map((q, i) => foe(m, KIND[i], i, q.at, { id: 'yard' + i, name: THEM.one, squad: 'yard', leader: i === 0, round: q.round }));
  w.men.push(...sentries);
  let loud = false;
  const wake = () => {
    if (loud) return;
    loud = k.loud = true;
    eat.wake();
    w.men.push(...eat.men);
    minds(g).alarm(combat(g).me, 'them');
    w.team.fire = 'free';
    w.team.sign('come');
    g.ui.meter(null);
    music(m, 'chase');
  };
  lorry.locked = way !== 'ram';
  music(m, 'tense');
  light(m);
  const rest = () => alive(sentries) + (loud ? alive(eat.men) : eat.n.length);
  if (way === 'ram') {
    w.team.fire = 'free';
    w.team.sign('stay', undefined, [mate(m, 'omid'), mate(m, 'farhad'), mate(m, 'sohrab')]);
    w.team.sign('come', undefined, [mate(m, 'arman')]);
    m.chat([TALK.ram]);
    const gate = on(DEEP, 0),
      /* metres she is inside of the gate */ inn = (p: { x: number; z: number }) => -((p.x - gate.x) * Math.sin(y.yaw) + (p.z - gate.z) * Math.cos(y.yaw)),
      near = (p: { x: number; z: number }) => Math.abs((p.x - gate.x) * Math.cos(y.yaw) - (p.z - gate.z) * Math.sin(y.yaw)) < 3.4;
    m.each(() => {
      const d = inn(lorry.position);
      if (!b.broken && near(lorry.position) && d > -5.4 && d < 2 && Math.abs(lorry.speed) > 3) {
        b.burst();
        wake();
      }
      if (!loud && minds(g).angry) wake();
    });
    await m.ride(...GOAL.ride, lorry, LABEL.truck, { way: false });
    m.goal(...GOAL.ram, { way: false });
    m.mark('goal', () => P.position.clone().set(gate.x, gate.y + 1, gate.z), 'objective', LABEL.gate);
    await m.until(() => inn(P.position) > 2);
    g.ui.unmark('goal');
    wake();
    m.did();
    m.warn(TALK.through);
  } else {
    w.team.fire = 'hold';
    w.team.sign('stay', undefined, [mate(m, 'omid'), mate(m, 'farhad'), mate(m, 'sohrab')]);
    w.team.sign('come', undefined, [mate(m, 'arman')]);
    m.chat([TALK.meal, TALK.sitting]);
    sentries.forEach((s) => quiet(m, s));
    /* Arman goes where she goes, and it is her steps alone that they hear */ m.each(() => {
      if (!loud) for (const f of combat(g).fighters.list) if (f.side === 'us' && f.id !== 'player') f.safe = g.time + 0.5;
    });
    let t = MEAL,
      said = false;
    m.after(() => g.ui.meter(null), true);
    m.each((dt) => {
      if (loud || eat.held) return;
      t -= dt;
      g.ui.meter(LABEL.meal, Math.max(0, t), MEAL);
      const d = Math.min(...eat.n.map((n) => flat(n.position, P.position))),
        /* while she holds a man she is as quiet as he is */ v = Math.hypot(P.velocity.x, P.velocity.z),
        heard = P.state === 'foot' && !P.crouching && v > 0.4 && d < (v > 3 ? 14 : 7),
        angry = minds(g).squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length);
      if (!(t <= 0 || heard || angry || eat.n.some((n) => n.down))) return;
      const late = t <= 0;
      wake();
      m.warn(late ? TALK.full : TALK.loud);
    });
    m.after(
      combat(g).onNoise((p, far, by) => {
        if (!loud && !eat.held && by?.side !== 'them' && far > 30 && flat(p, b.cloth) < far) t = 0.01;
      }),
      true,
    );
    const gap = on(-DEEP - 1.2, HOLE.l),
      inside = () => {
        const a = P.position.x - y.x,
          b = P.position.z - y.z,
          f = a * Math.sin(y.yaw) + b * Math.cos(y.yaw);
        return f > -DEEP + 0.8 && f < DEEP && Math.abs(a * Math.cos(y.yaw) - b * Math.sin(y.yaw)) < WIDE;
      };
    m.goal(...GOAL.hole, { way: false, nudge: NUDGE.hole });
    m.mark('goal', () => P.position.clone().set(gap.x, gap.y + 0.8, gap.z), 'objective', LABEL.hole);
    await m.until(() => loud || (flat(P.position, gap) < 1.6 && !said && ((said = true), m.remark(TALK.hole), false)) || inside());
    g.ui.unmark('goal');
    m.did();
    let was = -1;
    await m.until(() => {
      const n = alive(sentries);
      if (!loud && n && n !== was) {
        m.goal(...GOAL.sentries((was = n)), { way: false });
        sentries.forEach((s, i) => (s.alive ? m.mark('sentry' + i, () => s.position, 'enemy', LABEL.sentry) : g.ui.unmark('sentry' + i)));
      }
      return loud || !n;
    });
    posts.forEach((_, i) => g.ui.unmark('sentry' + i));
    m.did();
    if (!loud) {
      m.remark(TALK.two);
      m.goal(...GOAL.cloth, { way: false, nudge: NUDGE.cloth });
      m.mark('goal', () => b.cloth, 'objective', LABEL.cloth);
      let got = false;
      g.interact.add({ id: 'cloth', pos: () => b.cloth, r: 3.6, label: LABEL.up, priority: 6, enabled: () => !loud && P.state === 'foot', run: () => void (got = true) });
      m.after(() => g.interact.remove('cloth'), true);
      await m.until(() => loud || got);
      g.interact.remove('cloth');
      g.ui.unmark('goal');
      if (got && !loud) {
        eat.hold();
        g.ui.meter(null);
        P.crouching = false;
        g.audio.play('gun_ready', { pos: P.position, vol: 0.8 });
        m.did();
        m.chat([TALK.up, TALK.tied]);
        w.team.sign('come');
        await m.wait(4);
      }
    }
  }
  if (loud) {
    await fight(m, GOAL.men, () => rest());
    m.chat([TALK.calls]);
  }
  music(m, 'tense');
  w.team.fire = 'hold';
  m.chat([TALK.ours]);
  const far = mate(m, 'farhad');
  if (flat(far.pos, b.door) > 4) void far.n.walkTo(b.door.x + 1, b.door.z + 0.6, { run: true });
  const at = P.position.clone().set(b.door.x, b.door.y, b.door.z);
  await m.use(...GOAL.van, at, LABEL.controls, 2.6, at, { name: LABEL.van });
  return b;
}
