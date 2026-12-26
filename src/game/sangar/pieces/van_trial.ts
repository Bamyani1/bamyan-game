import * as THREE from 'three';
import { num, took } from '../../../core/read';
import type { Game } from '../../../core/types';
import { box, mats, mesh } from '../../life/things';
import { glowSample } from '../glow';
import type { Mission, Run } from '../../run';
import { TOWNS, TRIAL as T } from './call_words';
import { Calls, type Phone } from './calls';
import { ListeningVan, type Wire } from './van';
import { telephone, vanSamples } from './van_look';
/** Not a mission of the story: the listening van in the lanes north of Bamyan's bazaar, to try it before the maps of Mazar and Herat are there. Started with ?qa&try=van or by tools/qa/van_game.mjs. Nothing is saved. */
const QUARTER = { x: 260, z: -255 },
  ROUND = 230,
  HALF = 5;
/** Where the two telephones stand: x, z, and where their front looks. */
export const PHONES: [number, number, number][] = [
  [173.8, -272.5, 0.12],
  [328.7, -297.4, 0.1],
];
/** The second telephone of a friend, that leads the van astray. */
const DECOY = { x: 236, z: -252 },
  TRICK = 25;
export interface VanTrial {
  van: ListeningVan;
  calls: Calls;
  phones: Phone[];
  decoy: Wire;
  tricks: number;
}
/** A telephone on a crate, with its wire up the wall. */
function stand(m: Run, id: string, [x, z, yaw]: [number, number, number]): Phone {
  const g = m.g,
    y = g.world.floorAt(x, z),
    o = new THREE.Group(),
    t = telephone(),
    M = mats();
  mesh(box(0.62, 0.05, 0.44), M.wood, 0, 0.72, 0, o);
  for (const s of [-1, 1]) for (const q of [-1, 1]) mesh(box(0.05, 0.7, 0.05), M.wood, s * 0.27, 0.35, q * 0.18, o);
  t.o.position.y = 0.745;
  o.add(t.o);
  o.position.set(x, y, z);
  o.rotation.y = yaw;
  g.scene.add(o);
  g.engine.adopt(o);
  const hold = g.physics.staticBox(x, y + 0.36, z, 0.31, 0.36, 0.22, yaw);
  m.after(() => {
    o.removeFromParent();
    g.physics.world.removeCollider(hold, false);
  });
  return { wire: { id, x, z, live: false }, pos: new THREE.Vector3(x, y + 0.8, z), set: t.set };
}
async function lanes(m: Run) {
  const g = m.g,
    P = g.player,
    phones = PHONES.map((p, i) => stand(m, 'house' + i, p)),
    decoy: Wire = { id: 'friend', ...DECOY, live: false, loud: 6 },
    van = new ListeningVan(m, { centre: QUARTER, r: ROUND, at: { x: 420, z: -302 }, wires: [decoy] }),
    calls = new Calls(m, { towns: TOWNS.slice(1, 1 + HALF * 2), van });
  const [a] = PHONES,
    D: VanTrial = (m.data.van = { van, calls, phones, decoy, tricks: 2 }),
    t0 = g.time;
  for (const p of phones) calls.phone(p);
  calls.drop(phones[1]);
  const sx = a[0] + Math.sin(a[2]) * 1.3,
    sz = a[1] + Math.cos(a[2]) * 1.3;
  m.put({ x: sx, y: g.world.heightAt(sx, sz), z: sz, yaw: a[2] + Math.PI });
  P.camera.yaw = a[2] + Math.PI;
  m.goal(T.first, T.how);
  m.tip = T.tip;
  let trick = 0;
  calls.onTown = (n) => {
    if (n !== HALF) return;
    calls.drop(phones[0]);
    calls.phone(phones[1]);
    m.goal(T.move, T.moveHow);
    g.ui.mark({ id: 'tel', pos: phones[1].pos, kind: 'objective', label: T.phone, beam: true });
    m.after(() => g.ui.unmark('tel'));
  };
  calls.onCall = () => {
    g.ui.unmark('tel');
    if (calls.n >= HALF) m.goal(T.second, T.how);
    if (calls.n === 1 && D.tricks === 2) m.teach('trick', T.trick);
  };
  van.onFound = (w) => {
    if (w !== decoy) return m.fail(T.lost, T.tip);
    trick = 0;
    decoy.live = false;
    van.lost();
    van.send(w, 12);
  };
  m.each((dt) => {
    if ((trick -= dt) <= 0) decoy.live = false;
    if (D.tricks && trick <= 0 && g.input.pressed('Digit2')) {
      D.tricks--;
      trick = TRICK;
      decoy.live = true;
      g.audio.play('tel_crank', { vol: 0.4 });
    }
  }, true);
  await new Promise<void>((ok) => (calls.onDone = ok));
  const s = Math.round(g.time - t0);
  calls.hide = true;
  m.goal(null);
  await m.guard(
    g.ui.card(`${T.title}|${T.dari}`, T.done, 'pass', {
      facts: [
        [T.facts.time, took(s)],
        [T.facts.cut, num(calls.cuts)],
      ],
      secs: 7,
    }),
  );
  void (g.missions as unknown as { leave(): Promise<void> }).leave();
}
export const TRIAL: Mission = {
  id: 'try_van',
  title: T.title,
  dari: T.dari,
  sub: T.sub,
  why: T.why,
  at: [PHONES[0][0], PHONES[0][1]],
  hour: 19.6,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  warm: async () => [glowSample(), ...vanSamples()],
  steps: [{ id: 'lanes', enter: lanes, update: () => false }],
};
/** Starts the trial from anywhere. */
export function tryVan(g: Game) {
  return (g.missions as unknown as { go(m: Mission, from: number, keep: Record<string, unknown>): Promise<void> }).go(TRIAL, 0, {});
}
