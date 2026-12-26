import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import type { Glow, Tone } from '../sangar/glow';
import { canvasTex, mats, mesh, once, std } from '../life/things';
import { SHEET } from './words';
/** Two loudspeakers on a pole. Their mouths look along the road, both ways. */
const hornGeo = once(() => {
  const bell = (s: number) =>
    new THREE.LatheGeometry(
      [
        [0.03, 0],
        [0.045, 0.1],
        [0.08, 0.2],
        [0.16, 0.3],
        [0.22, 0.34],
        [0.215, 0.35],
        [0.15, 0.31],
        [0.001, 0.12],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      18,
    )
      .rotateX((s * Math.PI) / 2 + s * 0.12)
      .translate(0, 3.95, s * 0.08);
  return mergeGeometries([new THREE.CylinderGeometry(0.035, 0.045, 4.1, 8).translate(0, 2.05, 0), bell(1), bell(-1)].map((q) => q.toNonIndexed()))!;
});
export const horn = () => {
  const o = new THREE.Group();
  mesh(hornGeo(), mats().paper, 0, 0, 0, o);
  return o;
};
/** The sheet at a closed shop: two languages, a stamp without any sign in it. */
const sheetGeo = once(() => new THREE.PlaneGeometry(0.42, 0.56));
const sheetMat = once(() =>
  std(0xffffff, 0.95, {
    map: canvasTex(192, 256, (x) => {
      x.fillStyle = '#d9cfb4';
      x.fillRect(0, 0, 192, 256);
      x.fillStyle = '#2b2722';
      x.textAlign = 'center';
      x.font = 'bold 30px Vazirmatn, "Noto Naskh Arabic", Tahoma, sans-serif';
      x.direction = 'rtl';
      const [a, b] = [SHEET[1]!.slice(0, 7), SHEET[1]!.slice(7)];
      x.fillText(a, 96, 58);
      x.fillText(b, 96, 98);
      x.direction = 'ltr';
      x.font = '18px Georgia, serif';
      x.fillText(SHEET[0], 96, 136);
      x.strokeStyle = 'rgba(120,34,28,.8)';
      x.lineWidth = 4;
      x.save();
      x.translate(122, 198);
      x.rotate(-0.25);
      x.beginPath();
      x.arc(0, 0, 34, 0, 7);
      x.stroke();
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, 27, 0, 7);
      x.stroke();
      for (const y of [-9, 0, 9]) {
        x.beginPath();
        x.moveTo(-18, y);
        x.lineTo(18, y);
        x.stroke();
      }
      x.restore();
    }),
  }),
);
export const sheet = () => {
  const m = mesh(sheetGeo(), sheetMat());
  m.castShadow = false;
  return m;
};
const WARM: Tone = [1, 0.6, 0.24],
  FLAME: Tone = [1.7, 1.15, 0.55];
/** Lamps on the roofs of a free town: points of light in the one mesh of the glow, no light source. They stand by the real stovepipes. */
export class Roofs {
  private near: THREE.Vector3[] = [];
  private at = new THREE.Vector3(1e9, 0, 0);
  constructor(private g: Game) {}
  private gather(p: THREE.Vector3) {
    this.at.copy(p);
    const all: [number, number, number, number][] = [];
    for (const L of this.g.world.flues.values())
      for (let i = 0; i + 2 < L.length; i += 3) {
        const d = Math.hypot(L[i] - p.x, L[i + 2] - p.z);
        if (d < 320) all.push([d, L[i], L[i + 1], L[i + 2]]);
      }
    all.sort((a, b) => a[0] - b[0]);
    this.near = [];
    for (const [, x, y, z] of all) {
      if (this.near.length >= 150) break;
      if (this.near.some((q) => Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5)) continue;
      this.near.push(new THREE.Vector3(x + 0.7, y - 0.35, z + 0.4));
    }
  }
  draw(glow: Glow, night: number) {
    if (night < 0.04) return;
    const p = this.g.player.position,
      t = this.g.time;
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > 30) this.gather(p);
    this.near.forEach((q, i) => {
      const f = 0.85 + 0.15 * Math.sin(t * 7 + i * 2.3) * Math.sin(t * 3.1 + i);
      glow.flash(q, 1.1, WARM, night * 0.07 * f);
      glow.flash(q, 0.42, WARM, night * 0.2 * f);
      glow.flash(q, 0.12, FLAME, night * f);
    });
  }
  forget() {
    this.at.set(1e9, 0, 0);
    this.near = [];
  }
}
