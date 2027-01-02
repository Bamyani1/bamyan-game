import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { GUNS } from '../../../../combat/guns';
import { num, took } from '../../../../core/read';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { Convoy } from '../../pieces/convoy';
import { COUNT } from '../../words';
import { loaded, ready, theBody } from './load';
import { onStrip } from './place';
import { carAt, field, flat, keep, light, mate, music, PAINT, release, stage } from './stage';
import { FACTS, GOAL, LABEL, LOST, NUDGE, PLAN, TALK } from './words';
/** Out of the city: she drives Sohrab's truck, two gun pickups come after it, Arman shoots back from his window. */
type Lorry = Vehicle & { dead: boolean; locked: boolean };
const { sin, cos, random } = Math;
/** She sits in the loaded truck. Where the step begins anew it stands on the strip, and only Arman is with her. */
async function seat(m: Run): Promise<Lorry> {
  const g = m.g,
    k = keep(m),
    old = m.cars.get('truck') as Lorry | undefined;
  if (ready(m) && old && g.player.vehicle === old) return old;
  const at = onStrip((k.land ??= 'field'), k.land === 'field' ? 190 : 130, 2);
  if (k.land === 'field') at.yaw += Math.PI;
  await stage(m, { x: at.x + cos(at.yaw) * 2.6, z: at.z - sin(at.yaw) * 2.6, yaw: at.yaw }, ['arman']);
  const truck = carAt(m, 'truck', 'truck', at, { look: 'canter', color: PAINT, health: 1500 }) as Lorry;
  if ((k.end ??= 'whole') === 'whole') loaded(m, await theBody(m), truck);
  g.vehicles.enter(truck);
  void (mate(m, 'arman').n as Person).getIn(truck, 1, { now: true });
  light(m);
  return truck;
}
/** Arman at his window: a few rounds at the nearest of them, now and then one that counts. */
function window(m: Run, truck: Vehicle, left: () => { car: Vehicle; gun: { position: THREE.Vector3 } | null }[]) {
  const g = m.g,
    from = new THREE.Vector3(),
    dir = new THREE.Vector3();
  let rest = 2,
    n = 0;
  m.each((dt) => {
    if (g.player.vehicle !== truck || (rest -= dt) > 0) return;
    const q = mate(m, 'arman');
    if (q?.n.ride?.stage !== 'sit') return void (rest = 1);
    const d = left().sort((a, b) => flat(a.car.position, truck.position) - flat(b.car.position, truck.position))[0];
    if (!d || flat(d.car.position, truck.position) > 75) return void ((rest = 0.6), (n = 0));
    if (n <= 0) n = 4;
    rest = --n > 0 ? 0.13 : 1.7 + random();
    from.set(truck.position.x - cos(truck.yaw) * 1.25 + sin(truck.yaw) * 1.9, truck.position.y + 1.75, truck.position.z + sin(truck.yaw) * 1.25 + cos(truck.yaw) * 1.9);
    dir.copy(d.car.position).setY(d.car.position.y + 1 + random() * 0.5).sub(from);
    const w = dir.length() * 0.022;
    dir.x += (random() - 0.5) * w * 2;
    dir.y += (random() - 0.5) * w;
    dir.z += (random() - 0.5) * w * 2;
    dir.normalize();
    const c = combat(g);
    c.shoot({ from: from.clone(), dir: dir.clone(), gun: GUNS.ak, by: q.soldier, skip: truck.body } as unknown as Parameters<typeof c.shoot>[0]);
    c.flash(from, dir, GUNS.ak, q.soldier);
    g.audio.play('gun_ak', { pos: from, vol: 0.9 });
  }, true);
}
export async function out(m: Run) {
  const g = m.g,
    k = keep(m),
    F = field(m),
    truck = await seat(m),
    end = new THREE.Vector3(F.out[0], g.world.heightAt(...F.out) + 0.3, F.out[1]);
  m.data.ready = undefined;
  music(m, 'chase');
  /* the others run to the van, and are gone when nobody sees it */ const van = m.cars.get('van'),
    crew = ['sohrab', 'farhad', 'omid'].map((id) => release(m, id)).filter((n) => !!n);
  if (van) crew.forEach((n, i) => void n.getIn(van, i, { run: true }));
  m.each(() => {
    for (const n of crew) if (!n.gone && flat(n.position, truck.position) > 130) n.remove();
  });
  m.chat([TALK.drive]);
  const began = truck.position.clone(),
    rise = { x: F.rise[0], z: F.rise[1] };
  let pack: Convoy | null = null,
    t = 0,
    away = 0,
    past = false,
    shook = false;
  const left = () => pack?.cars.filter((d) => d.gun && !d.gun.fate && !(d.car as unknown as { gone?: boolean }).gone && !d.car.dead && d.wheel) ?? [],
    near = () => Math.min(1e9, ...left().map((d) => flat(d.car.position, truck.position)));
  window(m, truck, () => left() as never);
  m.after(() => pack?.end());
  m.each((dt) => {
    t += dt;
    if (truck.dead) return void m.fail(...LOST.truck);
    const far = flat(truck.position, rise);
    past ||= far < 60;
    /* behind her, never before her nose */ if (!pack && !shook && far > 70 && (F.pass ? past : flat(truck.position, began) > 150 || t > 30)) {
      try {
        pack = new Convoy(m, { cars: ['h1', 'h2'].map((id) => ({ id, kind: 'gun' as const, name: LABEL.gun, health: 380 })), way: F.hunt, at: 46, pace: 21 });
        pack.go();
        pack.hunt(truck);
        m.warn(TALK.behind);
      } catch (e) {
        console.error('[drone] no way for the pickups', e);
        shook = true;
      }
    }
    if (!pack || shook) return;
    away = near() > 230 ? away + dt : 0;
    if (left().length && away < 15 && !(flat(truck.position, end) < 260 && near() > 60)) return;
    shook = true;
    pack.end();
    m.remark(TALK.shook);
    music(m, 'tense');
  }, true);
  if (F.road) {
    const [x, z] = F.road,
      road = { x, z };
    m.goal(...GOAL.road, { way: false });
    m.mark('goal', new THREE.Vector3(x, g.world.floorAt(x, z) + 0.3, z), 'objective', LABEL.road, true);
    /* or she finds another way out of the field */ await m.until(() => flat(truck.position, road) < 15 || flat(truck.position, began) > 190);
    g.ui.unmark('goal');
  }
  await m.reach(...GOAL.out, end, { r: 16, car: truck, carName: LABEL.truck, label: LABEL.out, nudge: NUDGE.out });
  (pack as Convoy | null)?.end();
  shook = true;
  music(m, 'explore');
  const over = TALK.over[k.end!];
  await m.until(() => Math.abs(truck.speed) < 4 || (truck.setAi(null), true));
  await m.scene(
    over.map(([who, text], i) => ({ who, text, cam: () => m.shot(truck.position, truck.yaw, { az: [2.5, 0.7, 0.25][i], d: [9, 7.5, 6][i], h: [2.6, 2.2, 1.9][i], look: 1.6, fov: 42 }) })),
  );
  m.facts = [
    [COUNT.time, took(k.t)],
    [FACTS.way, PLAN.way.ways[k.way ?? 'meal'].name],
    [FACTS.land, PLAN.land.ways[k.land ?? 'field'].name],
    [FACTS.hits, num(k.hits ?? 0)],
    [FACTS.end, FACTS[k.end ?? 'whole']],
  ];
}
