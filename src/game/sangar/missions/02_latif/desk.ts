import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import { raise } from '../../../kit';
import type { Run } from '../../../run';
import { TONES } from '../../glow';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { handset } from '../../props';
import { past } from './busy';
import { chat, night } from './common';
import { blink } from './lamp';
import { ACT, AIM } from './scene_words';
import { pen, reads, sheet } from './things';
import { POST as AT } from './words';
declare module '../../night' {
  interface Keep {
    /** at the desk: he has the page, the list, he has spoken */ desk?: number;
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
/** What lies on the table when he comes. The page is the right one of the open book, the list lies loose on the left one. */
export function papers(m: Run): Papers {
  if (m.data.papers) return m.data.papers;
  const t = m.data.desk as THREE.Object3D,
    at = night(m).keep.desk ?? 0,
    book = new THREE.Group(),
    page = sheet('page'),
    list = sheet('list'),
    ink = pen();
  book.position.set(-0.17, 0.738, 0.04);
  book.rotation.y = 0.12;
  page.position.set(0.113, 0.0262, 0);
  page.rotation.z = -0.035;
  list.position.set(-0.1, 0.0272, 0.012);
  list.rotation.set(0, 0.09, 0.035, 'YXZ');
  ink.position.set(0.005, 0.034, 0.125);
  ink.rotation.y = 0.3;
  page.visible = at < 1;
  list.visible = at < 2;
  book.add(page, list, ink);
  t.add(book);
  m.g.engine.adopt(book);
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
/** Book, page, list and telephone, one after the other. He keeps his controls. False: they found him in the middle of it, and it goes on here after the fight. */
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
    paper = () => g.audio.play('paper', { pos: table.position });
  let off = () => {},
    gone = false;
  const read = async (s: 'page' | 'list', secs: number) => {
    paper();
    off = reads(m, s, near);
    await m.wait(secs);
  };
  const steps = [
    async () => {
      const at = of(page);
      await m.use(...AIM.page, at, ACT.page, NEAR, before(page, table), { name: ACT.book, hand: 'press', on: at });
      await read('page', 0.8);
      if (gone) return;
      /* he has just read the rest himself on the page */ m.chat([chat(AT.north)]);
      await m.use(...AIM.tear, at, ACT.tear, NEAR, before(page, table), { name: ACT.book, hand: 'take', on: at });
      paper();
      off();
      page.visible = false;
    },
    async () => {
      const at = of(list);
      await read('list', 0.8);
      if (gone) return;
      await m.use(...AIM.list, at, ACT.list, NEAR, before(list, table), { name: ACT.book, hand: 'take', on: at });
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
  /* past his shoulder and nearer: table, book and hands are in the picture, not his back */ const frame = (P.camera as unknown as { frame: { tight: number } })
    .frame;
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
/** It rings until he lifts the receiver. From then until he puts it down nothing else happens, and he can only look round. */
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
  /* from his right side, where the receiver is */ past(m, at(), 1.4, -0.12);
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
  await m.wait(1.8);
  await m.say(...AT.mine);
  await m.wait(0.7);
  await m.say(...AT.truck);
  g.audio.play('line_dead', { pos: at() });
  await m.wait(1);
  m.chat([chat(AT.wrong)]);
  await m.use(...AIM.down, at, ACT.down, 9, () => P.position, { name: ACT.phone, hand: 'press', on: at });
  stop();
}
