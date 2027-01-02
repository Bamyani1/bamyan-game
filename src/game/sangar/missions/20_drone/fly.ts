import * as THREE from 'three';
import { combat } from '../../../../combat';
import { air as kites } from '../../../../city/kabul/landmarks/hozori/kites/state';
import type { Vehicle } from '../../../../core/types';
import { mats, mesh, std } from '../../../life/things';
import type { Run } from '../../../run';
import { Glow, type Tone } from '../../glow';
import { Bird, body } from './bird';
import { Flak } from './flak';
import { FIELDS, FLAK, FROM, LONG, MID, off, onStrip, PATH, SIGNS, type Land } from './place';
import { carAt, dark, field, flat, ground, keep, later, light, music, put } from './stage';
import { GOAL, LABEL, LOST, NUDGE, TALK } from './words';
/** In the air: through the gap with their guns below her, one low circle over the landing place, and down between the lights. */
const { sin, cos, abs, min, max, atan2, PI, hypot } = Math,
  wrap = (a: number) => atan2(sin(a), cos(a)),
  HEAD: Tone = [1, 0.93, 0.74],
  FIRE: Tone = [1.05, 0.66, 0.3];
interface Sky {
  bird: Bird;
  flak: Flak | null;
  /** the landing place is lit: now she may come down */ lit?: boolean;
}
const sky = (m: Run) => m.data.sky as Sky | undefined;
/** The drone is in the air at `at`; the city below is there. */
async function take(m: Run, at: { x: number; z: number; yaw: number; high: number }, guns: boolean): Promise<Sky> {
  const g = m.g,
    k = keep(m),
    land = (k.land ??= 'field');
  await dark(m);
  m.put({ x: at.x, z: at.z, yaw: at.yaw, y: g.world.floorAt(at.x, at.z) });
  combat(g).guns.draw(null);
  const b = await body(m);
  await ground(m, at.x, at.z);
  const bird = new Bird(m, b, { x: at.x, y: g.world.heightAt(at.x, at.z) + at.high, z: at.z, yaw: at.yaw });
  /* a landing tried again begins with something left to lose */ bird.health = max(k.health ?? 100, m.tries ? 60 : 30);
  bird.hits = k.hits ?? 0;
  bird.line = PATH[land];
  const f = FLAK[land],
    s: Sky = { bird, flak: guns ? new Flak(m, [...f.both, ...(k.loud ? f.loud : [])], () => bird) : null };
  kites.shut = true;
  m.after(() => (kites.shut = false));
  let told = 0,
    fall = 0,
    seen = 0,
    was = bird.hits;
  const say = new Set<string>(),
    once = (id: string, f: () => void) => void (say.has(id) || (say.add(id), f()));
  m.each((dt) => {
    if (m.data.sky !== s) return;
    bird.tick(dt);
    s.flak?.tick(dt);
    told -= dt;
    if (bird.hits !== was) {
      was = bird.hits;
      once('hit', () => m.warn(TALK.hit));
      if (bird.health < 42) once('bad', () => m.warn(TALK.bad));
    }
    if (bird.signal < 0.5 && !bird.lost && told <= 0) {
      told = 9;
      m.warn(TALK.weak);
    }
    seen = bird.high > 190 ? seen + dt : 0;
    if (seen > 5 && s.flak && !s.flak.hush) once('high', () => m.remark(TALK.high));
    /* over the city a lost drone is a lost try; near the landing place `land` decides */ if (bird.lost && !m.data.landing) {
      fall += dt;
      if (bird.down ? fall > 2 : fall > 7) m.fail(...LOST[bird.lost]);
    }
  }, true);
  light(m);
  return (m.data.sky = s);
}
export async function fly(m: Run) {
  const g = m.g,
    k = keep(m);
  k.health = k.hits = undefined;
  const land = (k.land ??= 'field'),
    { bird } = await take(m, FROM, true),
    signs = SIGNS[land],
    at = (i: number) => new THREE.Vector3(signs[i][0], g.world.heightAt(signs[i][0], signs[i][1]) + signs[i][2], signs[i][1]),
    line = PATH[land],
    left = () => hypot(...([line[line.length - 1][0] - bird.p.x, line[line.length - 1][1] - bird.p.z] as const));
  music(m, 'chase');
  m.chat(TALK.yours);
  m.near('metres', left);
  let i = 0,
    goal = '';
  const next = () => {
    const text = i < 2 ? GOAL.fly : GOAL.on[land];
    if (goal !== text[0][0]) {
      goal = text[0][0];
      m.goal(...text, { way: false, nudge: NUDGE.fly });
    }
    m.mark('sign', at(i), 'objective', LABEL.sign, true);
  };
  next();
  await m.until(() => {
    if (bird.lost) return false;
    if (hypot(bird.p.x - signs[i][0], bird.p.z - signs[i][1]) < 190 || (bird.p.x > signs[i][0] + 40 && i < signs.length - 1)) {
      if (i === 0) m.remark(TALK.gap);
      if (i === 1) m.remark(TALK.past);
      g.audio.play('ui_objective', { vol: 0.5 });
      if (++i >= signs.length) return true;
      next();
    }
    return false;
  });
  g.ui.unmark('sign');
  k.health = bird.health;
  k.hits = bird.hits;
}
/** Two rows of taxis whose headlights are the runway, or lanterns along the water with Sohrab's truck behind the end. Dark until he lights them. */
function rows(m: Run, land: Land) {
  const g = m.g,
    F = FIELDS[land],
    long = LONG(land),
    glow = new Glow(g),
    lamps: { p: THREE.Vector3; yaw: number }[] = [],
    cars: Vehicle[] = [],
    bulbs: THREE.Mesh[] = [],
    flatUp = new THREE.Vector3(0, 1, 0),
    spot = new THREE.Vector3();
  let on = false,
    t = 0;
  g.scene.add(glow.mesh);
  later(m, () => {
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  if (land === 'field')
    for (let i = 0; i < 7; i++)
      for (const s of [-1, 1]) {
        const q = onStrip(land, 25 + (i * (long - 50)) / 6, s * (F.half + 4)),
          yaw = q.yaw - s * (PI / 2) + s * 0.5;
        cars.push(carAt(m, `taxi${i}${s}`, i % 3 ? 'taxi' : 'corolla', { x: q.x, z: q.z, yaw }, { locked: true }));
        lamps.push({ p: new THREE.Vector3(q.x + sin(yaw) * 2.2, g.world.heightAt(q.x, q.z) + 0.68, q.z + cos(yaw) * 2.2), yaw });
      }
  else {
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1]) {
        const q = onStrip(land, 4 + (i * (long - 8)) / 8, s * F.half),
          o = new THREE.Group(),
          b = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12).translate(0, 0.16, 0), std(0x2a1c0c, 0.5), 0, 0, 0, o);
        mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.08, 14).translate(0, 0.04, 0), mats().iron, 0, 0, 0, o);
        mesh(new THREE.ConeGeometry(0.09, 0.07, 14).translate(0, 0.27, 0), mats().iron, 0, 0, 0, o);
        bulbs.push(b);
        put(m, o, q.x, q.z);
        lamps.push({ p: o.position.clone().setY(o.position.y + 0.18), yaw: 0 });
      }
  }
  m.each((dt) => {
    glow.begin();
    if (on) {
      t += dt;
      lamps.forEach((l, i) => {
        /* one pair after the other */ const k = min(1, max(0, t * 2.4 - (i >> 1)) * 3);
        if (!k) return;
        if (cars[i]) {
          (cars[i] as Vehicle & { beam?: boolean }).beam = true;
          glow.cone(l.p, l.yaw, 0.045, 15, 0.2, HEAD, 0.3 * k, 0.5);
          glow.spot(spot.set(l.p.x + sin(l.yaw) * 9, l.p.y - 0.62, l.p.z + cos(l.yaw) * 9), flatUp, 6.5, HEAD, 0.3 * k);
          glow.lamp(l.p, 1.5, HEAD, 0.8 * k);
        } else {
          const f = k * (0.85 + 0.15 * sin(t * 11 + i * 2.3) * sin(t * 5 + i));
          glow.lamp(l.p, 1.3, FIRE, f);
          glow.spot(spot.copy(l.p).setY(l.p.y - 0.14), flatUp, 3.4, FIRE, 0.42 * f);
          const q = bulbs[i].material as THREE.MeshStandardMaterial;
          q.emissive.set(0xff9a3c);
          q.emissiveIntensity = 7 * f;
        }
      });
    }
    glow.end();
  }, true);
  return () => {
    if (on) return;
    on = true;
    g.audio.play('ui_objective', { vol: 0.4 });
  };
}
/** Nobody walks where it comes down. */
export function bare(m: Run, x: number, z: number, r: number) {
  const { a, b } = field(m);
  let t = 0;
  m.each((dt) => {
    if ((t -= dt) > 0) return;
    t = 0.5;
    for (const n of [...m.g.npcs.list]) if (!(n as { story?: boolean }).story && !(n as { foe?: boolean }).foe && hypot(n.position.x - x, n.position.z - z) < r) n.remove();
    /* a street leads across the strip at the lake */ for (const c of [...m.g.vehicles.list]) if ((c as { traffic?: boolean }).traffic && off([a, b], c.position.x, c.position.z) < 26) c.remove();
  });
}
export async function land(m: Run) {
  const g = m.g,
    k = keep(m),
    place = (k.land ??= 'field'),
    F = field(m),
    [mx, mz] = MID(place),
    s = sky(m) ?? (await take(m, F.start, false)),
    { bird } = s,
    mid = new THREE.Vector3(mx, g.world.heightAt(mx, mz) + 2, mz);
  m.data.landing = true;
  bird.line = null;
  music(m, 'tense');
  bare(m, mx, mz, LONG(place) / 2 + 30);
  m.near('away', () => flat(bird.p, mid));
  m.goal(...GOAL.reach[place], { way: false });
  m.mark('strip', mid, 'objective', LABEL.place[place], true);
  /* it may come down before its time: whatever happens to it, that is the end of the flight */ const over = () => bird.still || bird.down || !!bird.lost;
  /* the ground there has to be fine before cars stand on it; on a very slow computer rough ground must do */ let late = 0;
  await m.until((dt) => over() || (flat(bird.p, mid) < 620 && (g.world.known(mx, mz) || (late += dt) > 12)));
  const lights = rows(m, place);
  if (!over()) {
    m.did();
    m.chat([TALK.near[place]]);
    m.goal(...GOAL.round, { way: false, nudge: NUDGE.land });
    let was = atan2(bird.p.x - mx, bird.p.z - mz),
      sum = 0;
    const WHOLE = PI * 1.7;
    await m.until(() => {
      const a = atan2(bird.p.x - mx, bird.p.z - mz),
        d = flat(bird.p, mid);
      if (bird.high < 150 && d < 760) sum += wrap(a - was);
      was = a;
      g.ui.meter(LABEL.round, min(WHOLE, abs(sum)), WHOLE);
      return over() || abs(sum) >= WHOLE;
    });
    g.ui.meter(null);
    m.did();
  }
  m.after(() => g.ui.meter(null));
  /* they shoot no more: what she needs now is a quiet hand */ if (s.flak) s.flak.hush = true;
  lights();
  s.lit = true;
  if (!over()) {
    m.warn(TALK.lit[place]);
    m.goal(...GOAL.land[place], { way: false, nudge: NUDGE.land });
    m.mark('strip', mid, 'objective', LABEL.strip);
  }
  let slow = 0,
    fast = 0,
    hold = 0;
  await m.until((dt) => {
    const d = flat(bird.p, mid);
    if (!bird.f.rolling && d < 420 && bird.high < 60 && !slow) m.remark((slow = 1) && TALK.slow);
    if (!bird.f.rolling && d < 260 && bird.high < 25 && bird.speed > 33 && !fast) m.warn((fast = 1) && TALK.fast);
    if (bird.lost) return (hold += dt) > (bird.down ? 2.2 : 7);
    hold = bird.still ? hold + dt : 0;
    return hold > 1;
  });
  const d = flat(bird.p, mid);
  g.ui.unmark('strip');
  if (bird.lost ? !bird.down || d > F.wreck : d > F.near) return void m.fail(...(bird.lost ? LOST[bird.lost] : LOST.far));
  k.end = bird.lost ? 'camera' : 'whole';
  k.at = { x: bird.p.x, z: bird.p.z, yaw: bird.f.yaw };
  k.hits = bird.hits;
  m.did();
  m.chat([k.end === 'whole' ? TALK.whole : TALK.wreck]);
  await m.wait(2.6);
  await m.guard(g.ui.fade(1, 0.5));
  close(m);
}
/** The flight is over: she stands on her own feet again. */
function close(m: Run) {
  const s = sky(m);
  s?.flak?.end();
  s?.bird.end();
  s?.bird.b.root.removeFromParent();
  m.data.sky = m.data.landing = undefined;
  m.data.body = s?.bird.b;
}
