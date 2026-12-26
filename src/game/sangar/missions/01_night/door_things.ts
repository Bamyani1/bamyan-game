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
    /* the small check of the one he wears */ const t = canvasTex(96, 480, (x) => {
      x.fillStyle = '#e8e4da';
      x.fillRect(0, 0, 96, 480);
      x.fillStyle = 'rgba(38,34,32,.55)';
      for (let i = 0; i < 480; i += 6) for (let k = (i / 6) % 2 ? 3 : 0; k < 96; k += 6) x.fillRect(k, i, 4, 4);
    });
    return std(SCARF, 1, { map: t, side: THREE.DoubleSide });
  }),
  tea = once(() => std(0x8a3d12, 0.1, { emissive: 0x5c2406, emissiveIntensity: 0.22 })),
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
const SIZE = 0.018;
/** Blue glass with a white and an orange thread in it. Qader and he played with it as boys. */
export const marbleOf = () => mesh(new THREE.SphereGeometry(SIZE, 20, 14), glass());
/** The wine red of Enayat's scarf. */
export const SCARF = 0xc0483a;
/** His scarf where it fell: a long cloth in folds, about 0.6 m across, lying on the ground at y 0. */
export function scarfOf() {
  const L = 1.7,
    B = 0.4,
    geo = new THREE.PlaneGeometry(B, L, 28, 120),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getY(i) / L + 0.5,
      v = p.getX(i) / B,
      /* one loose loop, its end over its beginning */ a = u * 6.6 - 0.9,
      r = 0.15 + 0.05 * Math.sin(u * 8 + 0.6) + 0.06 * u,
      w = v * B * (0.55 + 0.2 * Math.sin(u * 13 + 1) + 0.1 * Math.sin(u * 29)),
      fold = 0.5 + 0.5 * Math.sin(v * 19 + Math.sin(u * 11) * 1.6 + u * 6),
      crease = 0.5 + 0.5 * Math.sin(u * 47 + v * 5),
      over = 0.035 * THREE.MathUtils.smoothstep(u, 0.72, 0.86);
    p.setXYZ(
      i,
      Math.cos(a) * (r + w) + (u - 0.5) * 0.16,
      0.012 + (0.032 * fold + 0.012 * crease) * (1 - 2.6 * v * v) + over,
      Math.sin(a) * (r + w) * 0.85 + 0.012 * crease,
    );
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
    for (let i = 0; i < 5; i++) {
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
        k = (t * 0.34 + i / 5 + x * 3) % 1;
      p.position.set(x + Math.sin(t * 0.9 + i * 2 + x * 40) * 0.012 * k, 0.095 + 0.16 * k, 0);
      p.scale.set(0.03 + 0.045 * k, 0.075 + 0.07 * k, 1);
      p.material.opacity = 0.26 * Math.min(1, k * 4) * (1 - k);
    }
  }, true);
  m.after(() => {
    o.removeFromParent();
    for (const p of puffs) p.material.dispose();
  });
  return o;
}
