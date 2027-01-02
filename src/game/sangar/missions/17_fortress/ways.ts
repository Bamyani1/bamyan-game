import * as THREE from 'three';
import { combat } from '../../../../combat';
import { foe } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import type { Vehicle } from '../../../../core/types';
import { mats, mesh } from '../../../life/things';
import type { Run } from '../../../run';
import { between, Cellars, lengthOf, materials, type Plan, type Room } from '../../pieces/cellar';
import { dig, Ears, Face, type Cover } from '../../pieces/dig';
import { desk, generator } from '../../props';
import { THEM } from '../../words';
import { BREACH, CAMP, CAMP_MAN, DRIVER, FOOT_WEST, HATCH, PICKS, ROOMS, START, TANKER, TANKER_IN, TANKER_START, type At } from './place';
import { hero, keep, on, part, put, spot, stage, V, W } from './stage';
import { GOAL, LABEL, LOST, NUDGE, TALK } from './words';
/** The three ways in, up to the moment she stands inside the walls: what each one needs stolen first, and how it gets her in. */
/** From behind, an arm round his neck: only while he has not made her out. */
export function quiet(m: Run, s: Soldier) {
  const g = m.g,
    P = hero(m),
    n = s.person,
    id = 'hold-' + n.id,
    behind = () => Math.sin(n.yaw) * (P.position.x - n.position.x) + Math.cos(n.yaw) * (P.position.z - n.position.z) < 0.15,
    sure = () => (minds(g).of(s)?.senses.of(combat(g).me).sure ?? 0) >= 1,
    off = () => g.interact.remove(id);
  g.interact.add({
    id,
    pos: () => n.position,
    r: 1.9,
    label: ['Knock him out'],
    priority: 6,
    enabled: () => s.alive && !s.resting && !sure() && behind() && P.state === 'foot',
    run: async () => {
      off();
      s.rest(true);
      g.audio.play('cloth', { vol: 0.9 });
      if (!(await m.guard(P.takeDown(n)))) n.struck(999, P.position, false);
      keep(m).quiet++;
    },
  });
  m.after(off, true);
  m.each(() => {
    if (!s.alive) off();
  });
}
/** One man alone at his place, looking one way. */
function lone(m: Run, id: string, at: At) {
  const g = m.g,
    s = foe(m, 'guard', 11, on(g, [at.x, at.z], at.yaw), { id, name: THEM.one, squad: id, leader: true, post: { x: at.x, z: at.z, r: 3 } });
  g.ui.mark({ id, pos: () => s.position, kind: 'enemy', near: 45 });
  m.each(() => {
    if (!s.alive) g.ui.unmark(id);
  });
  m.after(() => g.ui.unmark(id));
  quiet(m, s);
  m.data.lone = s;
  /* once he has made her out it is no secret any more: her friends help */ const found = (m.data.found = () => s.alive && !!minds(g).of(s)?.awake);
  m.each(() => {
    if (found()) W(m).team.fire = 'free';
  });
  return s;
}
/** Two picks leaning on a wall. */
function picks() {
  const o = new THREE.Group(),
    M = mats();
  for (const i of [0, 1]) {
    const p = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.95, 8).translate(0, 0.475, 0), M.wood, 0, 0, 0, p);
    mesh(new THREE.BoxGeometry(0.5, 0.05, 0.045).translate(0, 0.93, 0), M.iron, 0, 0, 0, p);
    p.position.set(i * 0.3 - 0.15, 0, 0);
    p.rotation.set(-0.32, i * 0.9, 0);
    o.add(p);
  }
  return o;
}
async function cut(m: Run, secs = 0.5) {
  await m.guard(m.g.ui.fade(1, secs));
}
/** What the way needs before it can begin. Nothing for the wall. */
export async function before(m: Run) {
  const g = m.g,
    k = keep(m),
    way = (k.plan ??= 'tunnel'),
    first = !m.data.world,
    w = stage(m, way === 'tanker' ? TANKER_START : START, way === 'wall' ? ['arman'] : undefined);
  w.team.fire = 'hold';
  if (way === 'wall') {
    if (!first) {
      await cut(m);
      for (const n of part(m, ['sohrab', 'omid'])) n.remove();
      void g.ui.fade(0, 0.6);
    }
    return;
  }
  if (way === 'tunnel') {
    put(m, desk(), CAMP, 0.4);
    put(m, generator(), [CAMP[0] + 2.2, CAMP[1] + 1], 1.2);
    const tools = put(m, picks(), PICKS, 0.4),
      man = lone(m, 'camp', CAMP_MAN);
    m.chat([TALK.camp]);
    await m.use(...GOAL.picks, spot(g, PICKS, 0.5), LABEL.picks, 2.2, undefined, { nudge: NUDGE.fetch });
    tools.removeFromParent();
    g.audio.play('pickup');
    m.chat([TALK.picks]);
    void man;
    const lid = put(m, mesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), mats().wood), HATCH, 0.3, 0.03);
    await m.use(...GOAL.cellar, spot(g, HATCH, 0.3), LABEL.hatch, 2.2);
    g.audio.play('door_wood_open');
    await cut(m);
    lid.removeFromParent();
    return;
  }
  if (!first) {
    await cut(m);
    m.put(on(g, [TANKER_START.x, TANKER_START.z], TANKER_START.yaw));
    w.team.mates.forEach((q, i) => q.place(TANKER_START.x - 2 + i * 2, TANKER_START.z - 2.5, 0));
  }
  const t = await tanker(m, TANKER),
    man = lone(m, 'driver', DRIVER);
  void g.ui.fade(0, 0.6);
  m.chat([TALK.driver]);
  m.goal(...GOAL.driver, { nudge: NUDGE.fetch });
  m.mark('goal', () => man.position, 'objective');
  await m.until(() => !man.alive);
  g.ui.unmark('goal');
  m.did();
  const tail = () => V(t.position.x - Math.sin(t.yaw) * 4.6, t.position.y + 1, t.position.z - Math.cos(t.yaw) * 4.6);
  await m.use(...GOAL.tank, tail, LABEL.tank, 2.6);
  g.audio.play('metal_hit', { vol: 0.5 });
  await cut(m);
}
export async function tanker(m: Run, at: At): Promise<Vehicle> {
  const g = m.g;
  await m.guard(g.vehicles.need(['tanker']));
  const t = m.car('tanker', 'truck', on(g, [at.x, at.z], at.yaw), { look: 'tanker', locked: true, health: 3000 });
  return t;
}
/** The generator of the fort, heard through the earth: while it runs nobody hears a pick. */
const hum = (m: Run): Cover => ({
  id: 'hum',
  now: LABEL.hum,
  round: 17,
  spans: [[3, 11.5]],
  start: (secs) => {
    const l = m.g.audio.loop('generator', { vol: 0.42 });
    window.setTimeout(() => l.stop(0.6), secs * 1000);
    m.after(() => l.stop(0), true);
  },
});
const room = (id: keyof typeof ROOMS, L: number): Room => ({ id, ...ROOMS[id], L, W: 1.9, h: 2.3, use: 'bare', hatch: [id === 'cellar' ? -L + 1 : L - 1, 0.9], lamps: [[0, 0]] });
/** Gets her inside the walls. True: the screen is dark and the next step shows her the yard. */
export async function enter(m: Run): Promise<boolean> {
  const g = m.g,
    k = keep(m),
    way = (k.plan ??= 'tunnel'),
    first = !m.data.world,
    w = stage(m, way === 'tanker' ? TANKER_START : START, way === 'wall' ? ['arman'] : undefined);
  w.team.fire = 'hold';
  if (way === 'wall') {
    await m.reach(...GOAL.breach, spot(g, FOOT_WEST), { r: 7, label: LABEL.breach });
    m.chat([TALK.climb]);
    await m.reach(...GOAL.breach, spot(g, BREACH), { r: 3.5, label: LABEL.breach });
    return false;
  }
  if (first) await cut(m, 0.01);
  if (way === 'tanker') {
    g.audio.play('starter', { vol: 0.8 });
    m.chat([TALK.tank]);
    await m.wait(3.5);
    g.audio.play('truck_pass', { vol: 0.8 });
    await m.wait(4);
    g.audio.play('truck_stop', { vol: 0.8 });
    ((await tanker(m, TANKER_IN)) as Vehicle & { place(x: number, z: number, yaw: number): void }).place(TANKER_IN.x, TANKER_IN.z, TANKER_IN.yaw);
    return true;
  }
  const c = new Cellars(m),
    a = room('cellar', 3),
    b = room('under', 2.6),
    drain = between(a, b, 3),
    plan: Plan = { rooms: [a, b], ways: [{ ...drain, lamp: 7 }] };
  await c.dig(plan);
  c.down(true, false);
  w.team.sign('stay');
  m.put(c.spot('cellar', -1, 0));
  const M = await m.guard(materials(g)),
    F = (m.data.face = new Face(m, c, c.on(drain.id, lengthOf(drain) - 5.5), 2.2, 12, M.earth)),
    ears = (m.data.ears = new Ears(m, [hum(m)], 2.5));
  void g.ui.fade(0, 0.8);
  m.chat([TALK.drain, TALK.hum]);
  m.tip = LOST.heard[1];
  m.goal(...GOAL.dig, { left: () => Math.ceil(F.blows * (1 - F.done)), nudge: NUDGE.dig });
  m.mark('goal', () => F.point(0, 1.2, F.front), 'objective');
  await dig(m, {
    face: F,
    ears,
    label: LABEL.dig,
    blow: (safe) => {
      if (!safe && ears.heard >= ears.most) m.fail(...LOST.heard);
    },
  });
  g.ui.unmark('goal');
  m.did();
  ears.remove();
  m.chat([TALK.up]);
  await m.use(...GOAL.ladder, c.at('under', 1.6, 0.9, 0.6), LABEL.ladder, 2.4);
  await cut(m);
  c.down(false);
  c.remove();
  F.remove();
  return true;
}
