import * as THREE from 'three';
import type { Run } from '../../../run';
import { el } from '../../../../ui/index';
import { canvasTex, mats, mesh, once, rod } from '../../../life/things';
import { blank, canvas } from '../../pieces/paper_look';
import { paint, PEN } from '../01_night/list';
import { LIST } from '../01_night/patrol_words';
import { PAGE, RECEIPT } from './scene_words';
/** The small things of the story scenes: the list of the prisoners, the commander's list, the pen, the receipt. */
type X = CanvasRenderingContext2D;
export type Sheet = 'page' | 'list';
export const W = 480,
  H = 692;
const face = "'Alegreya Sans',sans-serif";
function page(x: X, w = W) {
  x.save();
  x.scale(w / W, w / W);
  blank(x, W, H, 'white', false, 5);
  x.strokeStyle = 'rgba(70,90,130,.25)';
  x.lineWidth = 2;
  for (let y = 118; y < H - 30; y += 46) {
    x.beginPath();
    x.moveTo(28, y);
    x.lineTo(W - 28, y);
    x.stroke();
  }
  x.fillStyle = 'rgba(30,22,16,.85)';
  x.font = `800 27px ${face}`;
  x.fillText(PAGE.head, 40, 66, 400);
  x.fillStyle = x.strokeStyle = PEN;
  x.lineCap = x.lineJoin = 'round';
  const line = (s: string, at: number, y: number, size: number, bold = 700) => {
    x.font = `italic ${bold} ${size}px ${face}`;
    x.fillText(s, at, y, W - at - 30);
    return x.measureText(s).width;
  };
  /* the guard's spelling, and how he was corrected */ const bad = line(PAGE.wrong, 42, 156, 40);
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(36, 146);
  x.lineTo(48 + bad, 140);
  x.stroke();
  line(PAGE.who, 62 + bad, 156, 62, 800);
  line(PAGE.what[0], 42, 210, 32);
  line(PAGE.what[1], 42, 256, 32);
  line(PAGE.north, 42, 302, 38, 800);
  PAGE.rows.forEach((s, i) => line(s, 42, 394 + i * 46, 30));
  /* one stroke of the pen for all of them */ x.lineWidth = 5;
  x.beginPath();
  x.moveTo(24, 368);
  x.lineTo(16, 374);
  x.lineTo(16, 532);
  x.lineTo(24, 538);
  x.stroke();
  line(PAGE.all, 42, 602, 44, 800);
  x.restore();
}
/** The commander's own sheet of the list: every name has its tick but the last. */
const list = (x: X, w = W) => {
  paint(x, w);
  const f = w / W;
  x.save();
  x.scale(f, f);
  x.strokeStyle = PEN;
  x.lineWidth = 5;
  x.lineCap = x.lineJoin = 'round';
  LIST.rows.forEach(([, been], i) => {
    if (been || i === LIST.rows.length - 1) return;
    const y = 136 + i * 62;
    x.beginPath();
    x.moveTo(402, y - 12);
    x.lineTo(412, y);
    x.lineTo(434, y - 28);
    x.stroke();
  });
  x.restore();
};
const DRAW = { page, list },
  made: Partial<Record<Sheet, THREE.Material>> = {};
/** What Kaka got for his rifle. */
export const receipt = () => {
  const map = canvasTex(300, 210, (x) => {
    blank(x, 300, 210, 'white', false, 3);
    x.fillStyle = 'rgba(30,22,16,.85)';
    x.font = `800 34px ${face}`;
    x.fillText(RECEIPT[0], 24, 52, 250);
    x.fillStyle = PEN;
    x.font = `italic 700 26px ${face}`;
    x.fillText(RECEIPT[1], 24, 112, 250);
    x.fillText(RECEIPT[2], 24, 156, 250);
  });
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.17, 0.12),
    new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide, emissive: 0xffe9b0, emissiveMap: map, emissiveIntensity: 0.22 }),
  );
};
/** A sheet of paper that lies on something, its upper edge away from him at -z. */
export function sheet(s: Sheet) {
  const mat = (made[s] ??= (() => {
    const map = canvasTex(W, H, (x) => DRAW[s](x));
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide, emissive: 0xffe9b0, emissiveMap: map, emissiveIntensity: 0.22 });
  })());
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.295).rotateX(-Math.PI / 2), mat);
  o.receiveShadow = true;
  return o;
}
const nib = once(() => new THREE.ConeGeometry(0.0045, 0.018, 10));
export function pen() {
  const o = new THREE.Group();
  mesh(rod(0.0048, 0.125, 10), mats().dark, 0, 0, 0, o);
  mesh(nib(), mats().steel, 0, 0.0715, 0, o);
  o.rotation.z = Math.PI / 2;
  return o;
}
/** What he reads stands large on the right, as on the first night, while `near`. He keeps his controls. */
export function reads(m: Run, s: Sheet, near: () => boolean) {
  const e = el('div', '', document.getElementById('ui') ?? document.body),
    c = canvas(W, H, DRAW[s]);
  e.style.cssText = `position:absolute;right:2.5%;top:20%;width:37vh;filter:drop-shadow(0 1.2rem 1.6rem rgba(8,5,2,.7));transition:opacity .35s;opacity:0;transform:rotate(${s === 'page' ? -1 : 1.5}deg)`;
  c.style.cssText = 'width:100%;display:block';
  e.append(c);
  let on = true;
  m.each(() => {
    e.style.opacity = on && near() ? '1' : '0';
  }, true);
  const gone = () => e.remove();
  m.after(gone);
  return () => {
    if (!on) return;
    on = false;
    void m.wait(0.5).then(gone, gone);
  };
}
