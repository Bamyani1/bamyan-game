import * as THREE from 'three';
import type { CameraShot } from '../../../../core/types';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { raise } from '../../../kit';
import type { Run } from '../../../run';
import { TONES } from '../../glow';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { handset } from '../../props';
import { past } from './busy';
import { night } from './common';
import { blink } from './lamp';
import { ACT, AIM } from './scene_words';
import { hutDoor } from './hut';
import { pen, reads, sheet } from './things';
import { said } from './voices';
import { show } from '../01_night/night';
import { face, shine } from '../01_night/shots';
declare module '../../night' {
  interface Keep {
    /** at the desk: he has the list of the prisoners, the commander's list, he has spoken */ desk?: number;
  }
}
const /** he stands before the long side of the table */ NEAR = 1.55,
  /** the lamp and the headlights are on the same side */ ANSWER = { x: 55, z: -210, yaw: 1.5 };
/** The gun truck has set out, and it is nearer for every pickup that still runs. */
export const arm = (n: Night) => {
  n.clock = Math.min(n.clock ?? 999, 180 - 30 * n.lights.live.length);
};
interface Papers {
  page: THREE.Object3D;
  list: THREE.Object3D;
}
/** What lies on the table when he comes: the list of the prisoners beside the telephone, the commander's list left of it with the pen. */
export function papers(m: Run): Papers {
  if (m.data.papers) return m.data.papers;
  const t = m.data.desk as THREE.Object3D,
    at = night(m).keep.desk ?? 0,
    all = new THREE.Group(),
    page = sheet('page'),
    list = sheet('list'),
    ink = pen();
  const book = t.getObjectByName('book');
  if (book) book.visible = false;
  all.position.set(0, 0.7395, 0.05);
  page.position.set(-0.045, 0.001, 0);
  page.rotation.y = -0.06;
  list.position.set(-0.295, 0.001, 0.012);
  list.rotation.y = 0.11;
  ink.position.set(-0.17, 0.007, 0.13);
  ink.rotation.y = 0.5;
  page.visible = at < 1;
  list.visible = at < 2;
  all.add(page, list, ink);
  t.add(all);
  m.g.engine.adopt(all);
  const c = m.g.physics.staticBox(t.position.x, t.position.y + 0.38, t.position.z, 0.43, 0.38, 0.25, t.rotation.y);
  m.after(() => m.g.physics.world.removeCollider(c, false));
  return (m.data.papers = { page, list });
}
/** Before a thing on the table, where he can reach it from. */
const before = (o: THREE.Object3D, t: THREE.Object3D) => () => {
  const p = o.getWorldPosition(V());
  return p.set(p.x + Math.sin(t.rotation.y) * 0.42, p.y, p.z + Math.cos(t.rotation.y) * 0.42);
};
/** Two short flashes of headlights in the street under that lamp. */
function answer(m: Run) {
  const p = V(ANSWER.x, m.g.world.heightAt(ANSWER.x, ANSWER.z) + 1.1, ANSWER.z);
  let t = -0.6 - 2.4;
  m.each((dt) => (t += dt), true);
  night(m).more.push((l) => {
    if (!((t > 0 && t < 0.3) || (t > 0.6 && t < 0.95))) return;
    const d = flat(p, m.g.camera.position);
    for (const s of [-1, 1]) {
      const q = V(p.x + Math.cos(ANSWER.yaw) * s, p.y, p.z - Math.sin(ANSWER.yaw) * s);
      l.cone(q, ANSWER.yaw, 0.03, 18, 0.2, TONES.beam, 0.3);
      l.flash(q, 0.6 + d * 0.009, TONES.beam, 6);
    }
    l.flash(p, 3 + d * 0.035, TONES.beam, 0.9);
    l.field(p.x, p.z, ANSWER.yaw, 0.4, 26, TONES.beam, 0.8, true);
  });
}
/** The two lists and the telephone, one after the other. He keeps his controls. False: they found him in the middle of it, and it goes on here after the fight. */
export async function desk(m: Run): Promise<boolean> {
  const g = m.g,
    P = g.player as unknown as Hero,
    n = night(m),
    k = n.keep,
    fought = n.fight,
    table = m.data.desk as THREE.Object3D,
    ear = table.getObjectByName('ear')!,
    { page, list } = papers(m),
    of = (o: THREE.Object3D) => () => o.getWorldPosition(V()),
    near = () => flat(P.position, table.position) < 2.6 && P.state === 'foot',
    paper = () => g.audio.play('paper', { pos: table.position }),
    { once } = said(m);
  let off = () => {},
    gone = false;
  const read = async (s: 'page' | 'list', secs: number) => {
    paper();
    off = reads(m, s, near);
    await m.wait(secs);
  };
  /** What he says to himself, each line once. Over a paper he says it only while he stands before it: if he goes away, the mark brings him back. False: they have found him. */
  const says = async (at: (() => THREE.Vector3) | null, ...l: Parameters<typeof once>[0]) => {
    while (!(await once(l, () => !gone && (!at || near()))) && !gone) {
      if (at) m.mark('goal', at, 'objective');
      await m.until(() => gone || near());
      g.ui.unmark('goal');
    }
    return !gone;
  };
  const steps = [
    async () => {
      const at = of(page);
      show(m, hutDoor(m));
      if (!(await says(null, '5.2'))) return;
      await m.use(...AIM.page, at, ACT.page, NEAR, before(page, table), { name: ACT.book, hand: 'press', on: at });
      await read('page', 0.8);
      if (!(await says(at, '5.3', '5.4'))) return;
      await m.use(...AIM.tear, at, ACT.tear, NEAR, before(page, table), { name: ACT.book, hand: 'take', on: at });
      paper();
      off();
      page.visible = false;
      await says(null, '5.5');
    },
    async () => {
      const at = of(list);
      await read('list', 0.8);
      if (!(await says(at, '5.6'))) return;
      await m.use(...AIM.list, at, ACT.list, NEAR, before(list, table), { name: ACT.paper, hand: 'take', on: at });
      paper();
      off();
      list.visible = false;
    },
    () => call(m, ear, before(ear, table), () => gone),
  ];
  /* the light of the post rests on the road while he stands there: nobody could read for half a minute under it */ const road = V(262, 0, -222);
  if (!fought)
    m.each(() => {
      if (near()) for (const h of n.lights.live) if (flat(h.pos, table.position) < 80) h.turn(road, 1);
    });
  /* after the fight the gun goes on his back, or he would look past the paper over its sights */ else m.each(() => near() && n.rifle.sling(true));
  /* the signs of the night are for the way: here they would lie over the paper */ const signs = (n.hud as unknown as { root: HTMLElement }).root.style;
  let done = false;
  m.each(() => (signs.visibility = near() && !gone && !done ? 'hidden' : ''));
  m.after(() => (signs.visibility = ''), true);
  /* past his shoulder and nearer: table, papers and hands are in the picture, not his back */ const frame = (
    P.camera as unknown as { frame: { tight: number } }
  ).frame;
  let close = false;
  m.each((dt) => {
    const on = near() && flat(P.position, table.position) < 1.7 && !gone && !done;
    if (on && !close) past(m, table.position, 1.15, -0.42);
    close = on || (close && near());
    frame.tight += ((on ? 0.62 : 1) - frame.tight) * (1 - Math.exp(-3 * dt));
  });
  m.after(() => (frame.tight = 1));
  const found = fought ? null : m.until(() => n.squad.angry && !n.busy).then(() => true);
  found?.catch(() => {});
  for (k.desk ??= 0; k.desk < steps.length; k.desk++) {
    const now = steps[k.desk]().then(() => false);
    if (!(await (found ? Promise.race([now, found]) : now))) continue;
    gone = true;
    off();
    g.ui.hush();
    g.ui.unmark('goal');
    g.interact.remove('mission-use');
    k.unread = true;
    return false;
  }
  k.unread = false;
  blink(m);
  answer(m);
  await m.wait(4.8);
  done = true;
  n.busy = false;
  return true;
}
/** It rings until he lifts the receiver. He knows that voice, and they talk openly; nobody else hears it. */
async function call(m: Run, ear: THREE.Object3D, front: () => THREE.Vector3, gone: () => boolean) {
  const g = m.g,
    P = g.player as unknown as Hero,
    n = night(m),
    at = () => ear.getWorldPosition(V()),
    rest = ear.rotation.y;
  let t = 0;
  await m.until((dt) => !g.ui.talking && (t += dt) > 1.1);
  if (gone()) return;
  let ringing = true,
    next = 0;
  m.each((dt) => {
    if (!ringing) return;
    if ((next -= dt) <= 0) {
      next = 2.3;
      g.audio.play('phone_ring', { pos: at() });
    }
    /* the bell shakes the receiver on its rest */ ear.rotation.y = next > 1.3 ? rest + Math.sin(g.time * 95) * 0.03 : rest;
  });
  await m.use(...AIM.lift, at, ACT.lift, NEAR, front, { name: ACT.phone, hand: 'take', on: at });
  ringing = false;
  ear.rotation.y = rest;
  ear.visible = false;
  n.busy = true;
  const own = P.limit,
    held = raise(g.player, handset());
  held.up();
  let on = true;
  const stop = () => {
    if (!on) return;
    on = false;
    held.end();
    ear.visible = true;
    P.limit = own;
    P.peaceful = false;
  };
  m.after(stop);
  m.each(() => {
    if (!on) return;
    /* nobody shoots at somebody who can't move */ combat(g).calm(0.3);
    P.limit = 0;
    P.peaceful = true;
    P.crouching = false;
  });
  await m.wait(1.1);
  const { beat, during } = said(m),
    to = (shot: () => CameraShot) => () => void P.camera.cinematic([shot()], { hold: true }),
    near = (d: number, side = 1) => face(m, P, { d, h: 0, fov: 36, az: [0.5 * side, 0.8 * side, 0.25 * side, -0.5 * side, 1.2 * side], dur: 12 }),
    /** over his shoulder down the road, where the truck will come from */ road = () =>
      m.shot(P.position, Math.atan2(-1, 0.1), { az: Math.PI + 0.35, d: 2.1, h: 1.75, look: 1.45, fov: 46, to: 0.05, push: 0.25, dur: 14 }),
    side = () => m.shot(P.position, P.yaw, { az: -1.25, d: 1.9, h: 1.55, look: 1.42, fov: 40, to: 0.05, push: 0.3, dur: 14 });
  await m.scene(
    [
      beat('6.1', { cam: side, do: () => shine(m, () => P, 0.4, 0.7) }),
      beat('6.2', { cam: () => near(1.1) }),
      beat('6.3', { cam: road }),
      beat('6.4', { cam: () => near(1.2) }),
      beat('6.5', { cam: side, mood: [P, 'cold_anger', 0.5], do: () => during('6.5', [0.42, to(() => near(1.05, -1))]) }),
      beat('6.6', { cam: () => near(1.1) }),
      beat('6.7', { cam: road, mood: [P, 'afraid', 0.4], do: () => during('6.7', [0.42, to(() => near(1.25))]) }),
      beat('6.8', { cam: () => near(1) }),
      beat('6.9', { cam: side, do: () => during('6.9', [0.61, to(road)]) }),
    ],
    { stand: 0 },
  );
  g.audio.play('line_dead', { pos: at() });
  await m.wait(0.6);
  await m.use(...AIM.down, at, ACT.down, 9, () => P.position, { name: ACT.phone, hand: 'press', on: at });
  stop();
}
