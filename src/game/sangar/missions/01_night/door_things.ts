import * as THREE from 'three';
import type { Run } from '../../../run';
import { canvasTex, mesh, once, std } from '../../../life/things';
import { V } from '../../noise';
import type { V3 } from '../../../../core/types';
/** The small things that tell of these four: a marble, a scarf, and what falls into the dust. */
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
/** Lets a thing fall straight down, and there it stays. */
export function falls(m: Run, o: THREE.Object3D, from: V3, to: V3, lands: () => void) {
  const secs = Math.sqrt((2 * Math.max(0.05, from.y - to.y)) / 9.8);
  let t = 0;
  o.visible = true;
  o.position.copy(from);
  m.each((dt) => {
    if (t >= secs) return;
    t = Math.min(secs, t + dt);
    const u = t / secs;
    o.position.set(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u * u, from.z + (to.z - from.z) * u);
    if (t >= secs) lands();
  }, true);
}
