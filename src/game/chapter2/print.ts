import { en, fa, type Words } from '../../core/read';
import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Run } from '../run';
/** Old photographs: taken in the game from the place where the photographer stood, then aged. */
export interface Stand {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  zoom: number;
  /** how far he may stand from the place, m */ near: number;
  /** part of the picture's height that the print covers */ share: number;
  /** its width for a height of 1 */ shape: number;
}
export const fovOf = (zoom: number) => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) / zoom) * THREE.MathUtils.RAD2DEG;
export const eyeOf = (g: Game, t: Stand) => new THREE.Vector3(t.x, g.world.floorAt(t.x, t.z) + 1.62, t.z);
const aimOf = (t: Stand) => new THREE.Vector3(Math.sin(t.yaw) * Math.cos(t.pitch), Math.sin(t.pitch), Math.cos(t.yaw) * Math.cos(t.pitch));
export const shotOf = (g: Game, t: Stand, dur = 5) => {
  const e = eyeOf(g, t),
    a = aimOf(t).multiplyScalar(60).add(e);
  return { from: e.toArray() as [number, number, number], look: a.toArray() as [number, number, number], fov: fovOf(t.zoom), dur, ease: 'linear' as const };
};
/** Only on a black screen. `dress` puts things and people of that time there; it returns what takes them away again. */
export async function develop(m: Run, t: Stand, caption: string, dress?: () => Promise<() => void> | (() => void)) {
  const g = m.g;
  void g.player.camera.cinematic([shotOf(g, t, 999)], { hold: true });
  await m.guard(g.heritage.old(true));
  const undo = await m.guard(dress?.());
  const town = g.scene.getObjectByName('town');
  let n = -1,
    calm = 0,
    all = 0;
  await m.until((dt) => {
    all += dt;
    let k = 0;
    if (town) for (const c of town.children) if (c.name === 'town0') k++;
    if (k !== n) {
      n = k;
      calm = 0;
    } else calm += dt;
    return (calm > 0.6 && all > 1.2) || all > 5;
  });
  const hidden: THREE.Object3D[] = [];
  for (const o of [...g.vehicles.list.map((v) => v.root), ...g.npcs.list.filter((q) => !q.name.startsWith('then:')).map((q) => q.root), g.player.root])
    if (o.visible) {
      o.visible = false;
      hidden.push(o);
    }
  const full = g.engine.picture();
  for (const o of hidden) o.visible = true;
  undo?.();
  await m.guard(g.heritage.old(false));
  return new Print(full, t, caption);
}
export class Print {
  readonly el = document.createElement('div');
  readonly was = document.createElement('div');
  private tag = document.createElement('p');
  private text = '';
  constructor(full: HTMLCanvasElement, t: Stand, caption: string) {
    const H = full.height * t.share,
      W = Math.min(full.width, H * t.shape),
      c = document.createElement('canvas'),
      h = Math.round(1400 * t.share),
      w = Math.round((h * W) / H);
    const pad = 26;
    c.width = w + pad * 2;
    c.height = h + pad * 2;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.fillStyle = '#efe5cd';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(full, (full.width - W) / 2, (full.height - H) / 2, W, H, pad, pad, w, h);
    this.age(x, pad, w, h, caption);
    this.el.className = 'b-old gone';
    this.el.style.height = `${(t.share * 100 * c.height) / h}%`;
    this.el.append(c, this.tag);
    this.was.className = 'b-was';
    this.was.append(full);
  }
  /** Brown tones, grain, a soft light leak, scratches, a pencil line on the border. */
  private age(x: CanvasRenderingContext2D, p: number, w: number, h: number, caption: string) {
    const im = x.getImageData(p, p, w, h),
      d = im.data;
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let j = 0, i = 0; j < h; j++)
      for (let k = 0; k < w; k++, i += 4) {
        let l = (d[i] * 0.34 + d[i + 1] * 0.5 + d[i + 2] * 0.16) / 255;
        const u = k / w - 0.5,
          v = j / h - 0.5;
        l = Math.min(1, Math.max(0, (l - 0.5) * 1.12 + 0.52 + (r() - 0.5) * 0.09)) * (1 - 0.42 * (u * u + v * v));
        l = 0.07 + l * 0.86;
        d[i] = 255 * Math.min(1, l * 1.05 + 0.035);
        d[i + 1] = 255 * Math.min(1, l * 0.915 + 0.018);
        d[i + 2] = 255 * l * 0.72;
      }
    x.putImageData(im, p, p);
    const g = x.createRadialGradient(p + w * 0.98, p + h * 0.1, 0, p + w * 0.98, p + h * 0.1, w * 0.42);
    g.addColorStop(0, 'rgba(255,224,170,.34)');
    g.addColorStop(1, 'rgba(255,224,170,0)');
    x.fillStyle = g;
    x.fillRect(p, p, w, h);
    x.strokeStyle = 'rgba(248,236,206,.5)';
    for (let i = 0; i < 9; i++) {
      x.lineWidth = 0.6 + r();
      x.beginPath();
      let a = p + r() * w,
        b = p + r() * h;
      x.moveTo(a, b);
      for (let k = 0; k < 4; k++) x.lineTo((a += (r() - 0.5) * 26), (b += r() * 46));
      x.stroke();
    }
    x.fillStyle = 'rgba(92,70,44,.85)';
    x.font = '500 19px Kufi, sans-serif';
    x.textAlign = 'right';
    x.fillText(caption, p + w - 6, p * 2 + h - 7);
  }
  /** The hint on its upper edge, and how near he is, 0..1. */
  tell(w: Words, k: number, both: boolean) {
    const t = en(w);
    if (t !== this.text) {
      this.text = t;
      this.tag.textContent = t;
      if (both && fa(w)) {
        const f = document.createElement('span');
        f.className = 'fa';
        f.textContent = fa(w);
        this.tag.append('  ', f);
      }
      this.tag.append(document.createElement('i'));
    }
    this.tag.style.setProperty('--k', `${Math.round(k * 100)}%`);
  }
  /** A piece of the picture under a magnifying glass: around a point of the world, `k` of its height. */
  detail(g: Game, t: Stand, p: THREE.Vector3, k: number) {
    const s = this.el.querySelector('canvas')!,
      cam = new THREE.PerspectiveCamera(2 * Math.atan(t.share * Math.tan(THREE.MathUtils.degToRad(fovOf(t.zoom) / 2))) * THREE.MathUtils.RAD2DEG, t.shape),
      e = eyeOf(g, t);
    cam.position.copy(e);
    cam.lookAt(e.add(aimOf(t)));
    cam.updateMatrixWorld();
    const v = p.clone().project(cam),
      h = (s.height - 52) * k,
      w = h * 0.86,
      x = 26 + (v.x * 0.5 + 0.5) * (s.width - 52) - w / 2,
      y = 26 + (0.5 - v.y * 0.5) * (s.height - 52) - h / 2;
    const o = document.createElement('div'),
      c = document.createElement('canvas'),
      H = 760,
      W = Math.round(H * 0.86);
    c.width = W + 44;
    c.height = H + 44;
    const q = c.getContext('2d')!;
    q.fillStyle = '#efe5cd';
    q.fillRect(0, 0, c.width, c.height);
    q.imageSmoothingQuality = 'high';
    q.drawImage(s, Math.max(26, x), Math.min(s.height - 26 - h, y), w, h, 22, 22, W, H);
    o.className = 'b-old side';
    o.append(c);
    return o;
  }
  show(k: 'gone' | 'thin' | 'full', good = false) {
    this.el.classList.toggle('gone', k === 'gone');
    this.el.classList.toggle('thin', k === 'thin');
    this.el.classList.toggle('good', good && k !== 'gone');
  }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How well he stands: 0..1 and the one thing that would help most. */
export function judge(g: Game, t: Stand) {
  const c = g.camera,
    e = eyeOf(g, t),
    d = c.getWorldDirection(new THREE.Vector3()),
    dx = e.x - c.position.x,
    dz = e.z - c.position.z,
    f = dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw),
    r = -dx * Math.cos(t.yaw) + dz * Math.sin(t.yaw),
    off = Math.hypot(dx, dz);
  const yaw = wrap(t.yaw - Math.atan2(d.x, d.z)),
    pitch = t.pitch - Math.asin(d.y),
    z = Math.log(Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(fovOf(t.zoom) / 2))); /* + = zoom in */
  const lim = 0.045 / Math.sqrt(t.zoom),
    q = (v: number, a: number, b: number) => Math.max(0, Math.min(1, 1 - (Math.abs(v) - a) / b));
  const score = q(off, t.near, 16) * 0.5 + q(z, 0.09, 0.7) * 0.2 + q(Math.hypot(yaw, pitch), lim, 0.5) * 0.3;
  const hint: Words =
    Math.abs(yaw) > 0.7
      ? yaw < 0
        ? ['Turn right', 'راست دور بخور']
        : ['Turn left', 'چپ دور بخور']
      : off > t.near
        ? Math.abs(f) > Math.abs(r)
          ? f > 0
            ? ['Closer', 'نزدیک‌تر']
            : ['Further back', 'پس‌تر']
          : r > 0
            ? ['More to the right', 'زیادتر به راست']
            : ['More to the left', 'زیادتر به چپ']
        : Math.abs(z) > 0.09
          ? z > 0
            ? ['Zoom in a little', 'کمی نزدیک کن']
            : ['Zoom out a little', 'کمی دور کن']
          : Math.abs(yaw) > lim
            ? yaw < 0
              ? ['Turn right', 'راست دور بخور']
              : ['Turn left', 'چپ دور بخور']
            : Math.abs(pitch) > lim
              ? pitch > 0
                ? ['Look higher', 'بالاتر سیل کن']
                : ['Look lower', 'پایین‌تر سیل کن']
              : '';
  return { score, hint, good: !hint, off };
}
