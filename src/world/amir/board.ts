/** The big board of the bus station: every place the minivans go to, and how far it is. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { RIDES } from './rides';
import { busStop } from './stops';
const W = 1024,
  H = 896,
  WIDE = 3.5,
  HIGH = (WIDE * H) / W,
  FOOT = 1.75;
function draw(x: CanvasRenderingContext2D) {
  x.fillStyle = '#1b4f9b';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = x.fillStyle = '#f2efe2';
  x.lineWidth = 9;
  x.strokeRect(14, 14, W - 28, H - 28);
  x.textBaseline = 'middle';
  const put = (t: string, at: number, y: number, n: number, align: CanvasTextAlign, font = '"Alegreya Sans", Verdana, sans-serif') => {
    x.font = `700 ${n}px ${font}`;
    x.textAlign = align;
    x.direction = font.startsWith('V') ? 'rtl' : 'ltr';
    x.fillText(t, at, y);
  };
  const FA = 'Vazirmatn, Tahoma, sans-serif';
  put('BUS STATION', 54, 80, 82, 'left');
  put('ترمینل', W - 54, 80, 74, 'right', FA);
  x.fillRect(48, 134, W - 96, 7);
  const step = (H - 170) / RIDES.length;
  RIDES.forEach((r, i) => {
    const y = 156 + step * (i + 0.5);
    put(r.en, 54, y, 60, 'left');
    if (r.fa) put(r.fa, 800, y, r.fa.length > 16 ? 36 : 46, 'right', FA);
    put(`${r.km} km`, W - 54, y, 60, 'right');
  });
  const d = x.createLinearGradient(0, 0, 0, H);
  d.addColorStop(0, 'rgba(222,208,180,.12)');
  d.addColorStop(0.7, 'rgba(200,180,150,.03)');
  d.addColorStop(1, 'rgba(160,132,96,.34)');
  x.fillStyle = d;
  x.fillRect(0, 0, W, H);
}
/** Where it stands: x, z, yaw. */
export const boardAt = (g: Game) => {
  const s = busStop(g.world),
    a = 7.6,
    o = 0.5;
  return { x: s.van.x + Math.sin(s.yaw) * a - Math.cos(s.yaw) * o, z: s.van.z + Math.cos(s.yaw) * a + Math.sin(s.yaw) * o, yaw: s.yaw + Math.PI };
};
export function destinations(g: Game) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!,
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  draw(x);
  void Promise.all([document.fonts.load('700 60px Vazirmatn', RIDES[1].fa), document.fonts.load('700 60px "Alegreya Sans"')]).then(
    () => {
      draw(x);
      t.needsUpdate = true;
    },
    () => {},
  );
  const at = boardAt(g),
    y = g.world.heightAt(at.x, at.z),
    q = new THREE.Group(),
    steel = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.6, metalness: 0.4, name: 'sign_post' }),
    face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, name: 'trip_sign' }),
    add = (geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz: number, turn = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(px, py, pz);
      o.rotation.y = turn;
      o.castShadow = o.receiveShadow = true;
      q.add(o);
    },
    mid = FOOT + HIGH / 2,
    plate = new THREE.PlaneGeometry(WIDE, HIGH),
    leg = new THREE.CylinderGeometry(0.06, 0.06, FOOT + HIGH + 0.6, 10);
  q.name = 'station_board';
  q.position.set(at.x, y, at.z);
  q.rotation.y = at.yaw;
  add(plate, face, 0, mid, 0.035);
  add(plate, face, 0, mid, -0.035, Math.PI);
  add(new THREE.BoxGeometry(WIDE + 0.06, HIGH + 0.06, 0.05), steel, 0, mid, 0);
  for (const e of [-1, 1]) add(leg, steel, e * (WIDE / 2 + 0.09), (FOOT + HIGH) / 2 - 0.26, 0);
  g.physics.stream(at.x, at.z, 1.8, () => g.physics.boxDesc(at.x, y + 1.8, at.z, WIDE / 2 + 0.1, 1.8, 0.08, at.yaw));
  return q;
}
