import * as THREE from 'three';
import { combat } from '../../../../combat';
import { foe, type Kind } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { MADE } from '../../../../combat/stuff';
import { G, groups } from '../../../../core/physics';
import type { Soldier } from '../../../../combat/types';
import type { Run } from '../../../run';
import { generator, rack } from '../../props';
import { THEM } from '../../words';
import { EYE, face, FRONT, LIFT, ROOF, ROOM, ROPE, spot, STAIRS } from './place';
import { anchor, glassMat, roofCam, room, shard, type Room } from './things';
/** What the mission sets up on the roof and who keeps it: the glass room, the camera on the lift house, crates for cover, the ring for the rope; six men, eight when they were warned. Built once for a try; gone with the mission. */
export interface Top {
  room: Room;
  eye: ReturnType<typeof roofCam>;
  men: Soldier[];
  /** whole sheets of glass */ panes: number;
  broke: number;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _p = V();
/** Who stands where, along the front and in from it; the last two only when the roof was warned. */
const MEN: { kind: Kind; at: [number, number]; r: number }[] = [
  { kind: 'guard', at: [30.5, 3], r: 14 },
  { kind: 'guard', at: [26, 31.5], r: 6 },
  { kind: 'guard', at: [29.6, 25.6], r: 8 },
  { kind: 'runner', at: [19, 15], r: 30 },
  { kind: 'sharp', at: [47, 19.5], r: 6 },
  { kind: 'guard', at: [14, 17], r: 10 },
  { kind: 'gunner', at: [27, 24.5], r: 5 },
  { kind: 'guard', at: [40, 18], r: 25 },
];
const COVER: [x: number, inn: number, what: 'rack' | 'power', yaw: number][] = [
  [21.5, 14.5, 'rack', 0.3],
  [22.4, 15.6, 'rack', 1.2],
  [33, 20.5, 'power', 0.2],
  [12, 15.5, 'rack', 0.9],
  [38.5, 4.2, 'rack', 0.1],
  [52, 4.5, 'power', 1.1],
  [34, 22.5, 'rack', 0.5],
];
export const top = (m: Run) => m.data.top as Top | undefined;
const man = (m: Run, i: number) => {
  const q = MEN[i],
    at = spot(q.at[0], q.at[1], FRONT.yaw + Math.PI + i * 1.3),
    home = q.r < 12 ? at : spot(ROOM.x, ROOM.inn);
  return foe(m, q.kind, 20 + i, at, { id: 'roof' + i, name: THEM.one, squad: 'roof', leader: i === 1, post: { x: home.x, z: home.z, r: q.r } });
};
/** The roof knows that somebody comes: two more men, and all of them awake. `here`: she is up there already. */
export function warn(m: Run, here = false) {
  const t = top(m);
  if (!t) return;
  if (t.men.length < MEN.length) for (let i = t.men.length; i < MEN.length; i++) t.men.push(man(m, i));
  if (here) minds(m.g).alarm(combat(m.g).me, 'them');
}
export function build(m: Run): Top {
  if (m.data.top) return m.data.top;
  const g = m.g,
    P = g.physics,
    solid = (x: number, y: number, z: number, a: number, b: number, c: number, yaw: number, stuff: 'wood' | 'metal' | 'glass') => {
      const k = P.staticBox(x, y, z, a, b, c, yaw);
      MADE.set(k.handle, stuff);
      m.after(() => {
        MADE.delete(k.handle);
        if (P.world.getCollider(k.handle)) P.world.removeCollider(k, false);
      });
      return k;
    },
    add = (o: THREE.Object3D, x: number, inn: number, yaw: number, up = 0) => {
      const s = spot(x, inn);
      o.position.set(s.x, ROOF + up, s.z);
      o.rotation.y = yaw;
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
      return o;
    };
  const R = add(room(ROOM.long, ROOM.deep), ROOM.x, ROOM.inn, FRONT.yaw, 0.02) as Room,
    eye = add(roofCam(), EYE.x, EYE.inn, FRONT.yaw + 2.2, EYE.up) as ReturnType<typeof roofCam>;
  add(anchor(), ROPE.x, 1.5, FRONT.yaw);
  R.updateMatrixWorld(true);
  const t: Top = { room: R, eye, men: [], panes: R.panes.length, broke: 0 };
  /* glass stops people and bullets until a shot breaks it; everybody sees through it */ const whole = R.panes.map((p) => {
    const w = R.localToWorld(p.at.clone());
    const k = solid(w.x, w.y, w.z, p.side ? 0.03 : p.w, p.h, p.side ? p.w : 0.03, FRONT.yaw, 'glass');
    /* a thing, not a wall: eyes go through it, bodies and bullets do not */ k.setCollisionGroups(groups(G.PROP, 0xffff));
    return { p, k: k as ReturnType<typeof P.staticBox> | null };
  });
  const bits = new THREE.InstancedMesh(shard(), glassMat(), 96),
    fly: { p: THREE.Vector3; v: THREE.Vector3; t: number }[] = [],
    M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    S = V(1, 1, 1);
  bits.count = 0;
  bits.frustumCulled = false;
  g.scene.add(bits);
  m.after(() => {
    bits.removeFromParent();
    bits.dispose();
  });
  m.on('combat:land', ({ at }) => {
    const l = R.worldToLocal(_p.copy(at));
    for (const q of whole) {
      const a = q.p.at;
      if (!q.k || Math.abs(l.y - a.y) > q.p.h + 0.1 || Math.abs(q.p.side ? l.x - a.x : l.z - a.z) > 0.25 || Math.abs(q.p.side ? l.z - a.z : l.x - a.x) > q.p.w + 0.1) continue;
      MADE.delete(q.k.handle);
      P.world.removeCollider(q.k, false);
      q.k = null;
      q.p.o.visible = false;
      t.panes--;
      t.broke++;
      g.audio.play('glass_break', { pos: at, vol: 1 });
      for (let i = 0; i < 16 && fly.length < 96; i++) {
        const u = (Math.random() - 0.5) * 2 * q.p.w,
          h = (Math.random() - 0.5) * 2 * q.p.h,
          w = R.localToWorld(V(a.x + (q.p.side ? 0 : u), a.y + h, a.z + (q.p.side ? u : 0)));
        fly.push({ p: w, v: V((Math.random() - 0.5) * 2.4, Math.random() * 1.5, (Math.random() - 0.5) * 2.4), t: 0 });
      }
      return;
    }
  });
  m.each((dt) => {
    eye.head.rotation.y = Math.sin(g.time * 0.35) * 1.1;
    if (!fly.length) return void (bits.count = 0);
    for (let i = fly.length - 1; i >= 0; i--) {
      const f = fly[i];
      f.t += dt;
      f.v.y -= 9.81 * dt;
      f.p.addScaledVector(f.v, dt);
      if (f.p.y < ROOF + 0.03 || f.t > 2.5) {
        fly[i] = fly[fly.length - 1];
        fly.pop();
      }
    }
    bits.count = fly.length;
    fly.forEach((f, i) => bits.setMatrixAt(i, M4.compose(f.p, Q.setFromEuler(E.set(f.t * 7 + i, f.t * 5, i)), S)));
    bits.instanceMatrix.needsUpdate = true;
  }, true);
  /* desk and racks inside; crates and a generator on the open roof */ const inRoom = (x: number, z: number, a: number, b: number, c: number) => {
    const w = R.localToWorld(V(x, b, z));
    solid(w.x, w.y, w.z, a, b, c, FRONT.yaw, 'wood');
  };
  inRoom(0, -ROOM.deep / 2 + 0.75, 3.1, 0.42, 0.4);
  inRoom(ROOM.long / 2 - 0.9, ROOM.deep / 2 - 0.7, 0.68, 0.98, 0.46);
  for (const [x, inn, what, yaw] of COVER) {
    const o = add(what === 'rack' ? rack() : generator(), x, inn, yaw);
    o.traverse((q) => void (q.castShadow = q.receiveShadow = true));
    if (what === 'rack') solid(o.position.x, ROOF + 0.21, o.position.z, 0.65, 0.21, 0.25, yaw, 'wood');
    else solid(o.position.x, ROOF + 0.35, o.position.z, 0.45, 0.35, 0.3, yaw, 'metal');
  }
  t.men = MEN.slice(0, 6).map((_, i) => man(m, i));
  m.after(() => t.men.forEach((s) => g.ui.unmark(s.person.id)));
  return (m.data.top = t);
}
/** Men who come up later, out of the stair house in the north-west or the lift house in the south. */
export function wave(m: Run, from: 'stairs' | 'lift', n: number, k: number): Soldier[] {
  const g = m.g,
    d = from === 'stairs' ? STAIRS : LIFT,
    mid = spot(ROOM.x, ROOM.inn),
    kinds: Kind[] = ['guard', 'runner', 'guard', 'guard', 'gunner'],
    men = Array.from({ length: n }, (_, i) =>
      foe(m, kinds[(i + k) % kinds.length], 40 + k * 6 + i, spot(d.x + (i % 2) * 1.3, d.inn + (i >> 1) * 1.3, 0), {
        id: `wave${k}_${i}`,
        name: THEM.one,
        squad: 'wave' + k,
        leader: !i,
        post: { x: mid.x, z: mid.z, r: 12 },
      }),
    );
  for (const s of men) g.ui.mark({ id: s.person.id, pos: () => s.position, kind: 'enemy', near: 70 });
  m.each(() => {
    for (const s of men) if (!s.alive) g.ui.unmark(s.person.id);
  });
  m.after(() => men.forEach((s) => g.ui.unmark(s.person.id)));
  return men;
}
export const ropeTop = () => face(ROPE.x, ROOF, -1.5);
