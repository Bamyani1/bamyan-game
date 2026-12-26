import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { box, canvasTex, lathe, mats, mesh, once, puffTex, rod, std } from '../../../life/things';
import { V } from '../../noise';
import type { V3 } from '../../../../core/types';
/** The small things that tell of these four: a marble, a bag of sugar, two glasses of tea. */
const swirl = once(() =>
    canvasTex(128, 64, (x) => {
      x.fillStyle = '#1d6f8f';
      x.fillRect(0, 0, 128, 64);
      for (const [c, w, o] of [
        ['#f3ead2', 13, 0],
        ['#d8742a', 6, 15],
      ] as const) {
        x.strokeStyle = c;
        x.lineWidth = w;
        x.beginPath();
        for (let i = 0; i <= 128; i += 4) x.lineTo(i, 32 + o - 8 + Math.sin(i / 10) * 13);
        x.stroke();
      }
    }),
  ),
  glass = once(() => std(0xffffff, 0.08, { map: swirl(), emissive: 0xffffff, emissiveMap: swirl(), emissiveIntensity: 0.16 })),
  cloth = once(() => {
    const t = canvasTex(64, 320, (x) => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 64, 320);
      x.fillStyle = 'rgba(40,16,16,.45)';
      for (const y of [14, 22, 34, 286, 298, 306]) x.fillRect(0, y, 64, 4);
      x.fillStyle = 'rgba(0,0,0,.07)';
      for (let i = 0; i < 320; i += 2) x.fillRect(0, i, 64, 1);
    });
    return std(SCARF, 1, { map: t, side: THREE.DoubleSide });
  }),
  tea = once(() => std(0xb4531a, 0.12, { emissive: 0x7a2c08, emissiveIntensity: 0.5 })),
  china = once(() => std(0xe6e2d6, 0.4)),
  paper = once(() => {
    const t = canvasTex(128, 192, (x) => {
      x.fillStyle = '#e9e2cf';
      x.fillRect(0, 0, 128, 192);
      x.fillStyle = '#2d5d8c';
      x.fillRect(0, 62, 128, 58);
      x.fillStyle = '#f4efe0';
      x.font = '700 33px Kufi,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('SUGAR', 64, 92);
    });
    return std(0xffffff, 0.95, { map: t });
  });
const SIZE = 0.015;
/** Blue glass with a white and an orange thread in it. Qader and he played with it as boys. */
export const marbleOf = () => mesh(new THREE.SphereGeometry(SIZE, 20, 14), glass());
/** The wine red of Enayat's scarf. */
export const SCARF = 0xb0483c;
/** His scarf where it fell: a long cloth in folds, about 0.6 m across, lying on the ground at y 0. */
export function scarfOf() {
  const L = 1.5,
    B = 0.3,
    geo = new THREE.PlaneGeometry(B, L, 14, 90),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getY(i) / L + 0.5,
      v = p.getX(i) / B,
      /* it lies in one loose loop */ a = u * 5.2 - 0.6,
      r = 0.17 + 0.06 * Math.sin(u * 7),
      w = v * B * (0.62 + 0.22 * Math.sin(u * 11 + 1)),
      fold = 0.5 + 0.5 * Math.sin(v * 15 + u * 9),
      over = Math.max(0, u - 0.82) * 0.12;
    p.setXYZ(i, Math.cos(a) * (r + w) + (u - 0.5) * 0.12, 0.006 + 0.028 * fold * (1 - 1.6 * v * v) + over, Math.sin(a) * (r + w));
  }
  geo.computeVertexNormals();
  return mesh(geo, cloth());
}
/** Out of somebody's hand onto the ground, two small jumps, and then it rolls until it lies at `to`. */
export function marble(m: Run, from: V3, to: V3) {
  const g = m.g,
    o = marbleOf(),
    a = V(from.x, to.y, from.z),
    /* it comes down a little nearer to him */ b = a.clone().lerp(to, 0.22),
    high = Math.max(0.2, from.y - to.y),
    fall = Math.sqrt((2 * high) / 9.8),
    /** when it touches the ground, s */ hits = [fall, fall + 0.26, fall + 0.4],
    end = fall + 1.7;
  let t = 0,
    n = 0;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  m.each((dt) => {
    if (t >= end) return;
    t += dt;
    if (n < hits.length && t >= hits[n]) g.audio.play('glass_down', { pos: b, vol: 0.55 / ++n, rate: 1.9 });
    if (t < fall) o.position.set(a.x, from.y - 4.9 * t * t, a.z);
    else {
      const i = t < hits[1] ? 0 : t < hits[2] ? 1 : 2,
        k = i > 1 ? 0 : (t - hits[i]) / (hits[i + 1] - hits[i]),
        u = Math.min(1, (t - fall) / (end - fall));
      o.position.lerpVectors(a, to, 1 - (1 - u) ** 2.2);
      o.position.y += (i ? 0.03 : 0.08) * 4 * k * (1 - k);
      o.rotation.x += (dt * (1 - u) * 1.4) / SIZE / 4;
      o.rotation.y = 0.7;
    }
    o.position.y = Math.max(o.position.y, to.y) + (t < fall ? 0 : SIZE);
  });
  return o;
}
/** A pound of sugar in a paper bag, in his left hand from the storeroom on. */
export function sugar(m: Run, l: Person): THREE.Object3D {
  const o = new THREE.Group();
  mesh(box(0.09, 0.13, 0.055), paper(), 0, 0, 0, o);
  mesh(box(0.088, 0.018, 0.03), paper(), 0, 0.072, 0, o);
  l.root.add(o);
  m.g.engine.adopt(o);
  const p = V();
  l.act = (r: Rig) => {
    r.palm(0, p);
    o.position.copy(p);
    o.position.y -= 0.03;
    r.palms[0].grip = 0.7;
  };
  m.data.sugar = o;
  return o;
}
/** Two glasses on the threshold. The tea in them is still warm. */
export function teas(m: Run, at: V3, yaw: number) {
  const o = new THREE.Group(),
    puffs: THREE.Sprite[] = [];
  o.position.copy(at);
  o.rotation.y = yaw;
  mesh(box(0.27, 0.008, 0.13), mats().wood, 0, 0.004, 0, o);
  for (const s of [-1, 1]) {
    const x = s * 0.062;
    mesh(
      lathe([
        [0.001, 0.009],
        [0.03, 0.009],
        [0.046, 0.017],
        [0.044, 0.019],
        [0.02, 0.013],
        [0.001, 0.013],
      ]),
      china(),
      x,
      0,
      0,
      o,
    );
    mesh(rod(0.024, 0.056, 18), tea(), x, 0.042, 0, o);
    mesh(new THREE.TorusGeometry(0.0262, 0.0016, 6, 22).rotateX(Math.PI / 2), mats().steel, x, 0.083, 0, o);
    for (const y of [0.014, 0.07]) mesh(new THREE.TorusGeometry(0.0252, 0.0011, 6, 22).rotateX(Math.PI / 2), mats().steel, x, y, 0, o);
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: 0xffe2bd, transparent: true, depthWrite: false, opacity: 0 }));
      p.userData = { x, i };
      puffs.push(p);
      o.add(p);
    }
  }
  m.g.scene.add(o);
  m.g.engine.adopt(o);
  let t = 0;
  m.each((dt) => {
    t += dt;
    for (const p of puffs) {
      const { x, i } = p.userData as { x: number; i: number },
        k = (t * 0.42 + i / 3 + x * 3) % 1;
      p.position.set(x + Math.sin(t * 0.9 + i * 2 + x * 40) * 0.012 * k, 0.085 + 0.15 * k, 0);
      p.scale.setScalar(0.03 + 0.065 * k);
      p.material.opacity = 0.5 * Math.min(1, k * 5) * (1 - k);
    }
  }, true);
  m.after(() => {
    o.removeFromParent();
    for (const p of puffs) p.material.dispose();
  });
  return o;
}
