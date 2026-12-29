/** Road signs of the trip. The near ones stand in Bamyan, the others at the lakes. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { busStop, redStop, westStop, type Stop } from './stops';
interface Sign {
  x: number;
  z: number;
  yaw: number;
  en: string;
  fa: string;
  /** what stands at the right, 75 km if it is a number */ km?: number | string;
  /** times the usual size */ big?: number;
  /** the same on its back, for those who come the other way */ both?: boolean;
}
/** Named signs beside a road: x,z near it, the way the reader drives, metres off the edge. */
function beside(g: Game, x: number, z: number, tx: number, tz: number, minW: number, off = 1.9): { x: number; z: number; yaw: number } {
  const n = g.world.nearestRoad(x, z, 200, minW);
  let dx = tx - x,
    dz = tz - z;
  if (n) {
    const p = n.road.p,
      a = Math.max(0, n.k - 3),
      b = Math.min(p.length - 3, n.k + 3);
    const ex = p[b] - p[a],
      ez = p[b + 2] - p[a + 2],
      s = ex * dx + ez * dz < 0 ? -1 : 1;
    dx = ex * s;
    dz = ez * s;
    x = p[n.k];
    z = p[n.k + 2];
  }
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  const o = (n?.road.w ?? 4) / 2 + off;
  return { x: x - dz * o, z: z + dx * o, yaw: Math.atan2(-dx, -dz) };
}
/** Beside a waiting minivan, a few metres before its nose or tail. */
const by = (s: Stop) => ({ x: s.van.x + Math.sin(s.yaw) * 5.5, z: s.van.z + Math.cos(s.yaw) * 5.5, yaw: s.yaw + Math.PI });
export function signs(g: Game, where: 'town' | 'west' | 'lakes' | 'bus' | 'red' = 'lakes') {
  const W0 = westStop(g.world),
    amir = { en: 'Band-e Amir', fa: 'بند امیر', big: 1.9 };
  const L: Sign[] =
    where === 'town'
      ? [
          { ...beside(g, -1935, -634, -2040, -620, 8, 3.6), ...amir, km: 75, both: true },
          /* told in time, from both sides */ { ...beside(g, -1800, -600, -1950, -634, 8, 3.6), ...amir, km: '150 m' },
          { ...beside(g, -2100, -615, -1950, -634, 8, 3.6), ...amir, km: '150 m' },
        ]
      : where === 'west'
        ? [{ ...beside(g, W0.x + 16, W0.z + 9, W0.x - 40, W0.z - 22, 8, 3.6), ...amir, km: 75, both: true }]
        : where === 'bus'
          ? [{ ...by(busStop(g.world)), en: 'Shahr-e Zuhak', fa: 'شهر ضحاک', km: 15, both: true }]
          : where === 'red'
            ? [{ ...by(redStop(g.world)), en: 'Bamyan', fa: 'بامیان', km: 15, both: true }]
            : [
                { ...beside(g, 5880, 20040, 1300, 18980, 6), en: 'Band-e Amir National Park', fa: 'پارک ملی بند امیر' },
                { ...beside(g, 5930, 20080, 6141, 20253, 6), en: 'Bamyan', fa: 'بامیان', km: 75 },
              ];
  const root = new THREE.Group();
  root.name = 'trip_signs';
  const post = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.6, metalness: 0.4, name: 'sign_post' });
  for (const s of L) {
    const W = 768,
      H = 320,
      c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d')!,
      t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const draw = () => {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = '#1b4f9b';
      x.fillRect(0, 0, W, H);
      x.strokeStyle = '#ece8da';
      x.lineWidth = 9;
      x.strokeRect(14, 14, W - 28, H - 28);
      x.fillStyle = '#f2efe2';
      x.textBaseline = 'middle';
      const room = s.km ? W - 250 : W - 80,
        cx = s.km ? 40 + room / 2 : W / 2,
        fit = (q: string, f: (n: number) => string, n: number) => {
          do x.font = f(n);
          while (x.measureText(q).width > room && (n -= 2) > 16);
        };
      x.textAlign = 'center';
      x.direction = 'rtl';
      fit(s.fa, (n) => `700 ${n}px Vazirmatn, Tahoma, sans-serif`, 100);
      x.fillText(s.fa, cx, 118);
      x.direction = 'ltr';
      fit(s.en, (n) => `700 ${n}px "Alegreya Sans", Verdana, sans-serif`, 66);
      x.fillText(s.en, cx, 236);
      if (s.km) {
        x.font = '700 92px "Alegreya Sans", Verdana, sans-serif';
        x.fillText(String(s.km).split(' ')[0], W - 118, 128);
        x.font = '700 50px "Alegreya Sans", Verdana, sans-serif';
        x.fillText(String(s.km).split(' ')[1] ?? 'km', W - 118, 232);
      }
      const d = x.createLinearGradient(0, 0, 0, H);
      d.addColorStop(0, 'rgba(222,208,180,.16)');
      d.addColorStop(0.6, 'rgba(200,180,150,.04)');
      d.addColorStop(1, 'rgba(160,132,96,.42)');
      x.fillStyle = d;
      x.fillRect(0, 0, W, H);
      t.needsUpdate = true;
    };
    draw();
    void Promise.all([document.fonts.load('700 90px Vazirmatn', s.fa), document.fonts.load('700 66px "Alegreya Sans"', s.en)]).then(draw, () => {});
    const y = g.world.heightAt(s.x, s.z),
      q = new THREE.Group();
    q.position.set(s.x, y, s.z);
    q.rotation.y = s.yaw;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.88, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, name: 'trip_sign' }));
    face.position.set(0, 2.5, 0.03);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.88, 1.2, 0.04), post);
    back.position.set(0, 2.5, 0);
    q.add(face, back);
    if (s.both) {
      const f = face.clone();
      f.position.z = -0.13;
      f.rotation.y = Math.PI;
      q.add(f);
    }
    if (s.big) q.scale.set(s.big, s.big * 0.92, 1);
    for (const e of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.1, 10), post);
      m.position.set(e, 1.0, -0.07);
      q.add(m);
    }
    q.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    root.add(q);
    g.physics.stream(s.x, s.z, 1.6, () => g.physics.boxDesc(s.x, y + 1.6, s.z, 1.1 * (s.big ?? 1), 1.6, 0.08, s.yaw));
  }
  return root;
}
