import * as THREE from 'three';
import { canvasTex, once, std } from '../../life/things';
/** The cloth of Herat's streets, shared by the strips that show the wind (gust.ts) and the roofs that give shade (shade.ts). */
const { random } = Math;
/** Plain cloth, washed out: madder, indigo, straw, undyed, walnut. No two colours side by side in one piece, so nothing looks like a flag. */
export const DYES = [0x9c4a34, 0x3d5878, 0xc2a368, 0xd8cdb6, 0x6b5a48];
/** The same dyes fresh from the vat, for lengths that hang on a dyer's line: the sun and the bright weave take much of the colour away again. */
export const DEEP = [0x7e2416, 0x1b3560, 0xb47a1c, 0xd8cdb6, 0x47362a];
const threads = (x: CanvasRenderingContext2D, w: number, h: number) => {
  for (let i = 0; i < w; i += 2) {
    x.fillStyle = `rgba(60,48,36,${0.1 + 0.1 * random()})`;
    x.fillRect(i, 0, 1, h);
  }
  for (let i = 0; i < h; i += 2) {
    x.fillStyle = `rgba(255,250,240,${0.08 + 0.1 * random()})`;
    x.fillRect(0, i, w, 1);
  }
};
const stains = (x: CanvasRenderingContext2D, w: number, h: number, n: number) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(70,52,34,${0.05 + 0.1 * random()})`;
    x.beginPath();
    x.ellipse(random() * w, random() * h, 3 + random() * 9, 2 + random() * 5, random() * 3, 0, 7);
    x.fill();
  }
};
/** Undyed weave; the colour comes from the corners of the mesh. */
export const weave = once(() => {
  const t = canvasTex(64, 64, (x) => {
    x.fillStyle = '#d9d4c8';
    x.fillRect(0, 0, 64, 64);
    threads(x, 64, 64);
    stains(x, 64, 64, 26);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});
export const strip = once(() => std(0xffffff, 0.96, { map: weave(), vertexColors: true, side: THREE.DoubleSide }));
const made = new Map<number, THREE.MeshStandardMaterial>();
/** Awning cloth: broad stripes of one dye on undyed cotton, bleached by the sun, mended in places. The light comes through it, so it is not black from below. */
export function striped(dye: number) {
  let m = made.get(dye);
  if (m) return m;
  const c = '#' + new THREE.Color(DYES[dye % DYES.length]).getHexString();
  const t = canvasTex(256, 128, (x) => {
    x.fillStyle = '#d6ccb6';
    x.fillRect(0, 0, 256, 128);
    x.fillStyle = c;
    for (const [a, w] of [
      [18, 34],
      [64, 10],
      [120, 34],
      [166, 10],
      [222, 34],
    ])
      x.fillRect(a, 0, w, 128);
    x.globalAlpha = 0.5;
    threads(x, 256, 128);
    x.globalAlpha = 1;
    stains(x, 256, 128, 40);
    /* bleached along the folds, and two patches */ for (let i = 0; i < 5; i++) {
      x.fillStyle = `rgba(236,226,204,${0.1 + 0.12 * random()})`;
      x.fillRect(0, random() * 128, 256, 3 + random() * 6);
    }
    for (let i = 0; i < 2; i++) {
      x.fillStyle = 'rgba(190,176,150,.85)';
      const px = random() * 220,
        py = random() * 100;
      x.fillRect(px, py, 16 + random() * 12, 12 + random() * 10);
      x.strokeStyle = 'rgba(60,45,30,.5)';
      x.setLineDash([2, 2]);
      x.strokeRect(px, py, 20, 14);
    }
  });
  m = std(0xffffff, 0.97, { map: t, side: THREE.DoubleSide, emissive: 0x4a3f30, emissiveMap: t, emissiveIntensity: 0.55 });
  made.set(dye, m);
  return m;
}
export const pole = once(() => std(0x6f5a42, 0.92));
