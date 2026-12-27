import type { Hero } from '../../../../actors/player';
import type { CameraShot, V3 } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { TAKES } from '../../../../world/animals/wolf';
import { TONES, type Glow } from '../../glow';
import { flat, V } from '../../noise';
import { arrive, day, gunDown, gunUp, on, type P2 } from './common';
import { den } from './den';
import { Band, cloth, tend } from './leg';
import { Offer } from './offer';
import { CREST } from './place';
import { memory } from './pup';
import { beat, say, tell } from './say';
import { Scarf } from './scarf';
import { Seekers } from './seekers';
import { LIGHT, ROCK_SAYS as S } from './bread_words';
/** Gorgak under his rock takes the bread out of the hand. */
const { sin, cos } = Math,
  /** metres one sees when he comes, and when they go; on the crest they are in the next bank of it */ FOG = [20, 30, 14],
  /** where he lies, and the way the rock opens */ SITE: Required<P2> = { x: -2806.5, z: -113, yaw: -Math.PI / 2 - 0.28 },
  /** the cliff with the two empty niches, where the truck went */ CLIFF = V(-2523, 60, -757),
  /** m: here he sees him, here he can lay his gun down, and nearer he does not get on his feet */ SEES = 7.5,
  LAYS = 4.8,
  /** rad: he sees past his own shoulder */ VIEW = 0.55,
  HOLDS = 3.75;
/** So far before Gorgak, so far to his left, so high over the ground. */
const at = (m: Run, d: number, s = 0, up = 0) =>
  on(m, { x: SITE.x + sin(SITE.yaw) * d + cos(SITE.yaw) * s, z: SITE.z + cos(SITE.yaw) * d - sin(SITE.yaw) * s }, up);
type D3 = [d: number, s: number, up: number];
const cam = (m: Run, from: D3, look: D3, fov: number, o: { to?: D3; dur?: number } = {}): CameraShot => ({
  from: at(m, ...from).toArray(),
  to: o.to && at(m, ...o.to).toArray(),
  look: at(m, ...look).toArray(),
  fov,
  dur: o.dur ?? 60,
});
const film = (m: Run, ...a: Parameters<typeof cam> extends [Run, ...infer R] ? R : never) => {
  m.g.ui.chart(false);
  void m.g.player.camera.cinematic([cam(m, ...a)], { hold: true, cut: true });
};
/** His breath hurts: from far off one hears only that, near by every bit of it. Until the leg is bound. */
function pants(m: Run, B: { position: V3 }) {
  const [near, far] = ['wolf_hurt', 'wolf_hurt_far'].map((k) => m.g.audio.loop(k, { pos: B.position, vol: 0 }));
  let on = true;
  m.each(() => {
    if (!on) return;
    const k = Math.max(0, Math.min(1, (flat(m.g.player.position, B.position) - 4) / 9));
    near.set({ vol: Math.cos((k * Math.PI) / 2), pos: B.position });
    far.set({ vol: Math.sin((k * Math.PI) / 2), pos: B.position });
  });
  const off = (secs: number) => {
    if (on) for (const l of [near, far]) l.stop(secs);
    on = false;
  };
  m.after(() => off(0.5));
  return () => off(3);
}
/** A man with a lantern goes over the rock and hears whoever moves. */
function above(m: Run) {
  const d = day(m),
    all = new Seekers(m, d.fog),
    a = at(m, -6.4, -7.5),
    b = at(m, -6.2, 0.2),
    c = at(m, -7, 8),
    man = all.add(2, { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }),
    flame = V(0, 0, 0),
    draw = (l: Glow) => {
      all.draw(l);
      /* the rock hides the man; his light comes over its edge and runs over the ground before it */ const [x, z] = [man.pos.x - SITE.x, man.pos.z - SITE.z],
        s = x * cos(SITE.yaw) - z * sin(SITE.yaw),
        k = Math.exp(-((s / 4) ** 2)) * man.flame * (0.92 + 0.08 * sin(m.g.time * 9));
      flame.copy(at(m, -0.6, s * 0.5, 2.35));
      l.lamp(flame, 1.7, TONES.lamp, 2.6 * k);
      const p = at(m, 0.2, s * 0.35);
      l.field(p.x, p.z, SITE.yaw + s * 0.09, 0.85, 5.5, TONES.lamp, 3 * k, true);
    };
  let over = false,
    warned = 0,
    held = 0,
    last = 0,
    t = 0;
  /* it swings and creaks at each of his steps */ const was = man.pos.clone();
  let step = 0;
  man.eyes = 0;
  man.deaf = true;
  d.extra.add(draw);
  const off = () => {
    d.extra.delete(draw);
    all.remove();
  };
  m.after(off, true);
  void m
    .guard(man.walk([{ x: b.x, z: b.z, wait: 2.6, how: 'up' }], { pace: 1.35 }))
    .then(() => {
      say(m, 'm3-82', { now: true });
      return m.guard(man.walk([c], { pace: 1.35 }));
    })
    .then(() => {
      over = true;
      off();
    });
  m.each((dt) => {
    t += dt;
    step += flat(man.pos, was);
    was.copy(man.pos);
    if (!over && step > 0.7) {
      step = 0;
      m.g.audio.play('lantern', { pos: man.pos });
    }
    if (warned && !over && t - last > 1.8) man.look(null);
  });
  return {
    over: () => over || flat(man.pos, b) > 5.5 + (flat(man.pos, a) < flat(man.pos, c) ? 99 : 0),
    stir(dt: number) {
      /* one press may be an accident: it stops the light. The next one is heard */ held = t - last > 0.2 ? 0 : held + dt;
      const again = held === 0;
      last = t;
      if (!warned) {
        warned = 1;
        man.look(at(m, 1.8));
        m.goal(S.still);
      } else if (again) warned = 2;
      if ((warned === 2 && held > 0.35) || held > 2.2) m.fail(...LIGHT);
    },
  };
}
export const bread: Step = {
  id: 'bread',
  back: (m) => {
    const p = at(m, 10, -0.6);
    return arrive(m, { x: p.x, z: p.z, yaw: SITE.yaw + Math.PI });
  },
  enter: async (m) => {
    const g = m.g,
      d = day(m),
      P = g.player as unknown as Hero,
      near = () => flat(P.position, SITE);
    d.fog.at(FOG[0]);
    d.fog.thin(FOG[0], FOG[1], 110, null);
    const [D, rock] = [await d.wolf(SITE), await den(m, SITE)],
      B = D.body,
      band = (m.data.band ??= new Band(m, D)) as Band,
      scarf = new Scarf(m, at(m, 0.28, -0.3), SITE.yaw + 0.6);
    band.wound(0);
    band.red = 0.95;
    D.lame = 1;
    D.o.foes = () => [];
    B.rest = 'lie';
    void D.stay(SITE.x, SITE.z, SITE.yaw, 'lie');
    B.rest = 'lie';
    B.put(SITE.x, SITE.z, SITE.yaw, B.position.y);

    const eased = pants(m, B);
    /* on his feet he gets only so near */ const c = at(m, HOLDS, 0, 1),
      wall = g.physics.staticBox(c.x, c.y, c.z, 3.4, 2, 0.12, SITE.yaw),
      open = () => g.physics.world.removeCollider(wall, false);
    let walled = true,
      warns = 0,
      growl = 2;
    m.after(() => walled && open());
    m.each((dt) => {
      if (!walled) return;
      const h = P.position,
        r = near();
      B.meek += ((r < 6 ? 0.8 : 0.3) - B.meek) * (1 - Math.exp(-6 * dt));
      if (r < 14) D.look(V(h.x, h.y + 1.4, h.z), 0.4);
      warns -= dt;
      growl -= dt;
      if (r < HOLDS + 0.75 && warns < 0) {
        warns = 2.5;
        D.act('growl');
        B.do('bite');
      } else if (growl < 0) {
        growl = 5 + Math.random() * 3;
        D.act('growl');
      }
    });
    await m.reach(S.go, undefined, at(m, SEES - 1), { r: 1.6, foot: true });
    D.act('growl');
    growl = 9;
    await m.scene([beat(m, 'm3-74', { cam: cam(m, [1.75, 1.05, 0.5], [0.35, 0.05, 0.3], 34, { to: [1.65, 0.95, 0.48], dur: 3 }) })], { stand: 0.6 });
    await m.use(S.gun, undefined, () => at(m, LAYS), S.lay, 1.25);

    const h = P.position,
      side = Math.sign((h.x - SITE.x) * cos(SITE.yaw) - (h.z - SITE.z) * sin(SITE.yaw)) || 1,
      lies = at(m, near() - 0.35, side * 0.95);
    say(m, 'm3-75');
    await gunDown(m, { x: lies.x, z: lies.z, yaw: SITE.yaw + 0.5 });
    walled = false;
    open();
    P.setControl(false);
    let looked = 0;
    const O = (m.data.offer = new Offer(m, D, SITE, {
      on: (k, n) => {
        if (k === 'look' && !looked++) say(m, 'm3-76');
        else if (k === 'nearer' && n === 0 && looked === 1 && looked++) say(m, 'm3-77');
        else if (k === 'close') say(m, 'm3-78');
        else if (k === 'fright' && n < 4) say(m, (['m3-79', 'm3-80', 'm3-81'] as const)[n - 1], { now: true });
      },
      light: () => above(m),
    })) as Offer;
    P.kneel(true);
    P.setControl(true);
    P.camera.reset(SITE.yaw + Math.PI + VIEW);
    g.ui.chart(false);
    m.goal(S.offer);
    m.teach('offer', S.come, { when: () => O.mood === 'away', done: () => O.left < 2 });
    void m.wait(5).then(() => m.goal(null));
    await O.come();

    say(m, 'm3-83');
    await O.take();
    const loaf = O.loaf;
    await memory(m, O, [rock, B.root, band.on, scarf.down], () => say(m, 'm3-84'));
    d.fog.thin(d.fog.sight, FOG[1], 70, null);
    /* the rest lies between his paws */ const part = loaf.scale.clone().multiplyScalar(0.8),
      place = at(m, 0.86, 0.02, 0.03);
    g.scene.add(loaf);
    loaf.position.copy(place);
    loaf.rotation.set(0.1, 0.8, 0);
    loaf.scale.copy(part);
    O.down();
    /* he alone */ film(m, [1.4, -1.05, 0.5], [0.5, 0.04, 0.24], 36, { to: [1.32, -0.95, 0.48], dur: 9 });
    B.food = place;
    for (let i = 0; i < 2; i++) {
      B.do('eat');
      await m.until(() => B.part >= TAKES);
      loaf.scale.copy(part).multiplyScalar(i ? 0 : 0.6);
      await m.until(() => B.part > (i ? 0.8 : 0.62));
    }
    loaf.removeFromParent();
    B.food = null;

    B.rest = 'sleep';
    void O.shove(-0.32, 0.12);
    await m.wait(1.2);
    say(m, 'm3-85');
    film(m, [1.05, 1.35, 0.72], [0.62, 0.1, 0.2], 38, { to: [1.0, 1.2, 0.68], dur: 12 });
    m.goal(S.leg);
    let bound = false;
    m.teach('bind', S.bind, { done: () => bound });
    await tend(m, D, O, band, { on: (k) => k === 'clean' && say(m, 'm3-86') });
    bound = true;
    eased();
    m.did();
    O.work = (H, _, __) => {
      H.body(0, V(0.17, 0.56, 0.4), { f: V(-0.1, -0.35, 1), n: V(-0.15, -1, -0.2), grip: 0.25, quick: 5 });
      H.body(1, V(-0.2, 0.62, 0.34), { f: V(0.15, -0.35, 1), n: V(0.15, -1, -0.2), grip: 0.25, quick: 5 });
      return 0.25;
    };
    await m.wait(0.8);

    /* he raises himself off it and pushes it over */ film(m, [1.6, -2.5, 0.95], [0.88, 0, 0.58], 42, { to: [1.62, -2.35, 0.93], dur: 9 });
    B.rest = 'sit';
    await m.wait(1.5);
    await push(m, scarf, D);
    say(m, 'm3-87');
    m.mark('goal', () => scarf.down.position, 'objective');
    await m.use(S.scarf, undefined, () => scarf.down.position, S.take, 2.6);
    const cut = m.wait(1.1).then(() => film(m, [0.35, -0.55, 1.0], [1.2, 0.12, 0.98], 42, { to: [0.42, -0.5, 1.02], dur: 9 }));
    D.look(at(m, 1.2, 0.1, 1.3), 4);
    await scarf.take(O, async () => {
      await tell(m, 'm3-88');
      await m.wait(0.4);
    });
    await cut;

    film(m, [2.2, -1.7, 1.05], [0.2, 0.2, 0.75], 40, { to: [2.15, -1.55, 1.05], dur: 8 });
    B.do('sniff');
    B.do(null);
    let there = true;
    m.each((dt) => {
      if (!there) return;
      D.look(CLIFF, 0.4);
      B.alert += (1 - B.alert) * (1 - Math.exp(-8 * dt));
    });
    await m.wait(1);
    await tell(m, 'm3-89');
    there = false;

    /* first on three legs, then on four */ let sore = 1;
    m.each(() => {
      if (sore) B.limp = sore;
    });
    O.end();
    P.kneel(false);
    film(m, [2.9, -3.1, 0.75], [1.15, -0.5, 0.55], 40, { to: [3.1, -3, 0.8], dur: 9 });
    const o = at(m, 2.7, -1.15);
    void D.goTo(o.x, o.z, { stop: 0.3 });
    await m.wait(1.6);
    say(m, 'm3-90');
    await m.wait(3);
    sore = 0;
    await m.wait(1);
    P.camera.release();
    g.ui.chart(true);
    let k = 0;
    const sun = (l: Glow) => {
      l.field(at(m, -0.4).x, at(m, -0.4).z, SITE.yaw, 0.9, 6.5, TONES.lamp, 1.7 * k, true);
      l.cone(at(m, -3, 1.2, 4.6), SITE.yaw - 0.1, 0.75, 7, 0.16, TONES.beam, 0.9 * k, 0.5);
    };
    d.extra.add(sun);
    m.each((dt) => (k = Math.min(1, k + dt / 5)), true);
    m.after(() => d.extra.delete(sun));
    say(m, 'm3-91');
    if (d.laid) await m.use(S.arm, undefined, () => d.laid?.o.position ?? P.position, S.arm, 2);
    await gunUp(m);
    D.heel();
    d.fog.thin(d.fog.sight, FOG[2], 14, null);
    await m.reach(S.up, undefined, [CREST.x, CREST.z], { r: 3, foot: true });
  },
};
/** His nose goes under it and shoves it on, towards the hand. */
async function push(m: Run, s: Scarf, D: NonNullable<ReturnType<typeof day>['dog']>) {
  const B = D.body,
    a = s.down.position.clone(),
    b = at(m, 0.86, -0.02),
    nose: V3 = V(0, 0, 0);
  B.food = nose;
  B.do('eat');
  await m.until(() => {
    const t = B.part * 3.2,
      k = Math.max(0, Math.min(1, (t - 0.55) / 0.85)),
      e = k * k * (3 - 2 * k);
    s.put({ x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e });
    nose.copy(s.down.position);
    nose.x -= sin(SITE.yaw) * 0.16;
    nose.z -= cos(SITE.yaw) * 0.16;
    nose.y += 0.06;
    return t > 1.45;
  });
  B.do(null);
  B.food = null;
}
