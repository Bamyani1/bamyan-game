import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { Hands } from '../../../life/hands';
import { canvasTex, mats, mesh, once } from '../../../life/things';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { lay, type P2 } from './common';
import { crate } from './props';
/** The crates: straw with the shape of something long in it, two numbers, and a lid that two hands lift. */
const { sin, cos, min, max, PI } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
const strewn = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 1,
      vertexColors: true,
      map: canvasTex(512, 256, (x) => {
        x.fillStyle = '#6d5a34';
        x.fillRect(0, 0, 512, 256);
        for (let i = 0; i < 2600; i++) {
          const a = Math.sin(i * 12.9) * 1.1,
            u = (i * 97.31) % 512,
            v = (i * 61.7) % 256,
            l = 12 + ((i * 7) % 26);
          x.strokeStyle = ['#b79a5d', '#cdb277', '#8d7440', '#a78a4e', '#ddc48c'][i % 5];
          x.globalAlpha = 0.75;
          x.lineWidth = 1 + (i % 3) * 0.5;
          x.beginPath();
          x.moveTo(u, v);
          x.lineTo(u + cos(a) * l, v + sin(a) * l);
          x.stroke();
        }
      }),
    }),
);
/** How deep the straw is pressed there: long, round at one end, broad below it, narrow at the other. */
const pressed = (x: number, z: number) => {
  const wide = x > 0.42 ? 0.115 * Math.sqrt(clamp(1 - ((x - 0.52) / 0.15) ** 2)) : x > 0.3 ? 0.075 : 0.2 * ease((x + 0.72) / 0.5) ** 0.6;
  return ease(clamp((wide - Math.abs(z)) / 0.07 + 0.3));
};
const straw = once(() => {
  const g = new THREE.PlaneGeometry(1.53, 0.83, 44, 22).rotateX(-PI / 2),
    P = g.getAttribute('position'),
    C = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      z = P.getZ(i),
      rough = 0.011 * sin(x * 19 + sin(z * 23) * 2) * sin(z * 17 + x * 9) + 0.007 * sin(x * 57 + z * 41 + sin(x * 31)),
      k = pressed(x, z);
    P.setY(i, 0.44 + rough * (1 - 0.75 * k) - 0.24 * k + 0.03 * Math.abs(z));
    /* the light does not reach the bottom of it */ C.fill(1 - 0.55 * k, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
});
/** `k`: the number on it, null: none. */
export function chest(k: 0 | 1 | null) {
  const { o, lid } = crate(k ?? 0, false),
    chalk = o.children.at(-1) as THREE.Mesh;
  mesh(straw(), strewn(), 0, 0, 0, o);
  if (k === null) chalk.removeFromParent();
  else {
    const on = chalk.clone();
    on.position.set(0, 0.0145, 0);
    on.rotation.set(-PI / 2, 0, 0);
    on.scale.set(0.82, 0.82, 1);
    on.renderOrder = 1;
    lid.add(on);
  }
  return { o, lid };
}
/** Something long in a cloth, tied with cord: what one sees of it between two boards. */
export function wrapped() {
  const o = new THREE.Group(),
    g = new THREE.CylinderGeometry(0.17, 0.13, 1.25, 20, 44).rotateZ(PI / 2),
    P = g.getAttribute('position');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      a = Math.atan2(P.getZ(i), P.getY(i)),
      tied = 1 - 0.16 * [-0.42, -0.05, 0.3].reduce((s, q) => s + Math.exp(-(((x - q) / 0.035) ** 2)), 0),
      fold = 1 + 0.05 * sin(a * 7 + x * 9) + 0.03 * sin(a * 13 - x * 21);
    P.setY(i, P.getY(i) * tied * fold);
    P.setZ(i, P.getZ(i) * tied * fold);
  }
  g.computeVertexNormals();
  mesh(g, sack(), 0, 0, 0, o);
  for (const x of [-0.42, -0.05, 0.3]) mesh(new THREE.TorusGeometry(0.143, 0.008, 5, 24).rotateY(PI / 2), mats().dark, x, 0, 0, o);
  return o;
}
const sack = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 1,
      map: canvasTex(128, 128, (x) => {
        x.fillStyle = '#b7ab93';
        x.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 128; i += 2) {
          x.fillStyle = `rgba(70,58,40,${0.1 + 0.1 * Math.abs(sin(i * 3.1))})`;
          x.fillRect(i, 0, 1, 128);
          x.fillRect(0, i, 128, 1);
        }
      }),
    }),
);
/** On the ground, closed; `yaw`: the side with the number looks there. */
export function stands(m: Run, k: 0 | 1, at: Required<P2>) {
  const c = chest(k);
  lay(m, c.o, at);
  const p = c.o.position,
    w = m.g.physics.staticBox(p.x, p.y + 0.35, p.z, 0.8, 0.35, 0.45, at.yaw);
  m.after(() => m.g.physics.world.removeCollider(w, false));
  return c;
}
/** He takes the lid at its near edge with both hands and turns it over to the far side. He stands before the number. */
export async function lift(m: Run, c: { o: THREE.Object3D; lid: THREE.Object3D }) {
  const g = m.g,
    P = g.player as unknown as Hero,
    H = new Hands(),
    l = [V(0, 0, 0), V(0, 0, 0)],
    from = c.o.localToWorld(V(0, 0, 0.98)),
    yaw = c.o.rotation.y + PI;
  let t = 0,
    turn = 0;
  P.setControl(false);
  P.teleport(from.x, from.z, yaw);
  const layer = P.lay((r, dt) => {
    const go = ease(t / 0.55),
      off = ease((t - 1.75) / 0.5);
    H.upright = true;
    H.bend((0.62 - 0.3 * ease(turn / 1.1)) * go * (1 - off));
    if (off < 1)
      for (const i of [0, 1]) {
        c.lid.localToWorld(l[i].set(i ? 0.42 : -0.42, 0.02, 0.45));
        H.world(i, l[i], { f: V(0, 0.15, 1), n: V(0, -0.9 + 1.2 * ease(turn), 0.35), grip: 0.55, quick: 14, w: go * (1 - off) });
      }
    H.apply(r, dt);
    r.lookPitch = -0.5;
  }, null);
  const off = () => layer.off();
  m.after(off);
  let rang = 0;
  await m.until((dt) => {
    t += dt;
    if (t > 0.65) turn = min(1.95, turn + dt * (0.5 + 1.5 * ease((t - 0.65) / 0.7)));
    /* it turns about its far edge, then leans on it */ c.lid.rotation.x = -turn;
    c.lid.position.set(0, 0.69 + 0.45 * sin(min(turn, PI / 2)) * 1 + 0.03 - (turn > PI / 2 ? 0.45 * (1 - sin(turn)) : 0), -0.45 + 0.45 * cos(turn));
    if (!rang && t > 0.65) ((rang = 1), g.audio.play('step_wood', { pos: c.o.position, vol: 0.7 }));
    if (rang === 1 && turn >= 1.95) ((rang = 2), g.audio.play('step_wood', { pos: c.o.position, vol: 0.5, rate: 0.8 }));
    return t > 2.3;
  });
  off();
  P.setControl(true);
}
