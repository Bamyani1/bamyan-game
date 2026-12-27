import * as THREE from 'three';
import { box, canvasTex, mats, mesh, once, std } from '../../../life/things';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { begin, night } from './common';
import { left } from './fight';
declare module '../../night' {
  interface Keep {
    /** the gun truck burnt out here: x, z, yaw */ wreck?: [number, number, number];
  }
}
/** The door of the hut, metres in the frame of the post, and how it is made. */
const DOOR = { x: 4.65, z: 2.7, w: 0.84, h: 2.12, sill: 0.12 };
/** The room behind the door, painted: a bulb, a chair, a rope on the floor. Nobody. */
const room = once(() => {
    const t = canvasTex(256, 640, (x) => {
      const fill = (c: string, ...p: number[]) => {
        x.fillStyle = c;
        x.beginPath();
        for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
        x.fill();
      };
      fill('#4d4636', 0, 0, 256, 0, 256, 640, 0, 640);
      const wall = x.createRadialGradient(128, 120, 6, 128, 190, 330);
      wall.addColorStop(0, '#ffe9b4');
      wall.addColorStop(0.14, '#cdb078');
      wall.addColorStop(0.55, '#7d6a48');
      wall.addColorStop(1, '#2b2419');
      x.fillStyle = wall;
      x.fillRect(44, 60, 168, 400);
      fill('#6f5e40', 0, 0, 44, 60, 44, 460, 0, 640);
      fill('#4a3e2a', 256, 0, 212, 60, 212, 460, 256, 640);
      fill('#2c3f52', 0, 390, 44, 330, 44, 460, 0, 640);
      fill('#22313f', 44, 330, 212, 330, 212, 460, 44, 460);
      fill('#1b2833', 212, 330, 256, 390, 256, 640, 212, 460);
      fill('#5a4a33', 44, 460, 212, 460, 256, 640, 0, 640);
      fill('#fff6d8', 122, 118, 134, 118, 137, 134, 128, 142, 119, 134);
      x.fillStyle = '#1a140c';
      x.fillRect(127, 0, 2, 118);
      /* the chair he sat on */ const wood = '#24180d';
      for (const [a, b, c, d] of [
        [96, 330, 7, 200],
        [152, 330, 7, 200],
        [96, 440, 63, 9],
        [96, 345, 63, 8],
        [96, 385, 63, 8],
        [84, 452, 7, 96],
        [163, 452, 7, 96],
      ]) {
        x.fillStyle = wood;
        x.fillRect(a, b, c, d);
      }
      fill('#3a2816', 96, 440, 159, 440, 172, 462, 82, 462);
      x.strokeStyle = '#b79a63';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(100, 420);
      x.bezierCurveTo(60, 470, 80, 560, 130, 575);
      x.bezierCurveTo(190, 590, 200, 545, 150, 550);
      x.stroke();
    });
    return std(0x000000, 1, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.75 });
  }),
  tin = once(() => std(0x2f5f96, 0.6, { metalness: 0.25 }));
/** A place in the frame of the post. */
const spot = (m: Run, x: number, z: number) => {
  const a = m.g.world.anchors.get('police_post')!,
    c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  return V(a.x + (x - 8) * c + (z - 5.4) * s, 0, a.z - (x - 8) * s + (z - 5.4) * c);
};
/** Its door at the height of his eyes, for somebody who only looks there. */
export const hutDoor = (m: Run) => {
  const p = spot(m, DOOR.x, DOOR.z),
    q = spot(m, DOOR.x, 3.6);
  return p.setY(m.g.world.floorAt(q.x, q.z) + 1.5);
};
/** The front of the hut with a door that opens. `open` 0..1. */
export function hut(m: Run) {
  const g = m.g,
    a = g.world.anchors.get('police_post')!,
    at = (x: number, z: number) => spot(m, x, z),
    o = new THREE.Group(),
    leaf = new THREE.Group(),
    q = at(DOOR.x, DOOR.z);
  o.position.copy(q).setY(g.world.floorAt(at(DOOR.x, 3.6).x, at(DOOR.x, 3.6).z) + DOOR.sill);
  o.rotation.y = a.yaw;
  mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), room(), 0, DOOR.h / 2, 0.02, o);
  for (const k of [-1, 1]) mesh(box(0.06, DOOR.h + 0.06, 0.07), tin(), (k * (DOOR.w + 0.06)) / 2, DOOR.h / 2, 0.03, o);
  mesh(box(DOOR.w + 0.12, 0.06, 0.07), tin(), 0, DOOR.h + 0.03, 0.03, o);
  leaf.position.set(-DOOR.w / 2, 0, 0.05);
  mesh(box(DOOR.w - 0.01, DOOR.h - 0.02, 0.03), tin(), DOOR.w / 2, DOOR.h / 2, 0, leaf);
  for (const y of [0.5, 1.5]) mesh(box(DOOR.w - 0.16, 0.05, 0.04), tin(), DOOR.w / 2, y, 0.004, leaf);
  mesh(box(0.03, 0.12, 0.06), mats().iron, DOOR.w - 0.08, 1.02, 0.02, leaf);
  o.add(leaf);
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return {
    at,
    /** where he stands to look in */ before: at(DOOR.x + 0.12, 3.75),
    inside: o.localToWorld(V(0, 1.3, -0.6)),
    set open(v: number) {
      leaf.rotation.y = -1.9 * v;
    },
  };
}
/** Back at a checkpoint after the fight: the cars still stand there, and the gun truck where it burnt. */
export function late(m: Run) {
  const n = begin(m, false),
    w = n.keep.wreck;
  left(m);
  if (w) {
    const v = m.car('guntruck', 'hilux', { x: w[0], z: w[1], y: m.g.world.floorAt(w[0], w[1]), yaw: w[2] }, { color: 0x5d5646, locked: true });
    Object.assign(v, { dead: true, health: 0 });
  }
  return night(m);
}
