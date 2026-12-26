import * as THREE from 'three';
import { rugs } from '../../world/nature';
import type { Game, Npc } from '../../core/types';
import { appleGeo, apricotGeo, canvasTex, fruitMat, fuse, heap, item, mats, mesh, naanGeo, naanMat, once, std } from '../life/things';
/** Things made in code for chapter two. */
export const FARSI = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const bark = once(() => std(0x9a9482, 0.95)),
  rope = once(() => std(0x9c8560, 1));
/** How Bibi Gul sits. */
export const SIT = 'sit_ground';
/** A woven band: diamonds between two borders, in the reds and browns of the valley's rugs. */
const woven = once(() => {
  const t = canvasTex(512, 128, (x) => {
    x.fillStyle = '#6e2620';
    x.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 8; i++) {
      const c = 32 + i * 64;
      const d = (r: number, f: string) => {
        x.fillStyle = f;
        x.beginPath();
        for (let k = 0; k <= 8; k++)
          for (const s of [1, -1]) {
            /* stepped edge, as a loom makes it */ const w = Math.max(0, r - k * (r / 8));
            x.rect(c - w, 64 + s * k * (r / 8) * 1.15 - r / 14, w * 2, r / 7 + 1);
          }
        x.fill();
      };
      d(30, i % 2 ? '#c08a3c' : '#1f3350');
      d(20, '#6e2620');
      d(12, i % 2 ? '#1f3350' : '#c08a3c');
      d(5, '#e6d6b4');
    }
    for (const y of [0, 108]) {
      x.fillStyle = '#1f1a1c';
      x.fillRect(0, y, 512, 20);
      for (let i = 0; i < 32; i++) {
        x.fillStyle = i % 2 ? '#d9c7a0' : '#8f3a2a';
        x.beginPath();
        x.moveTo(i * 16, y + 16);
        x.lineTo(i * 16 + 8, y + 4);
        x.lineTo(i * 16 + 16, y + 16);
        x.fill();
      }
    }
    for (let j = 0; j < 128; j += 2) {
      x.fillStyle = `rgba(${j % 4 ? '20,10,6' : '255,236,200'},.07)`;
      x.fillRect(0, j, 512, 1);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});
const wovenMat = once(() => new THREE.MeshStandardMaterial({ map: woven(), bumpMap: woven(), bumpScale: 0.6, roughness: 0.97, side: THREE.DoubleSide }));
export interface Gate {
  root: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  half: number;
  wave(t: number): void;
  remove(): void;
}
/** Two young poplar trunks beside the road with a woven band between them. `half`: from the middle of the road to a trunk. */
export function gate(g: Game, at: { x: number; z: number; yaw: number }, half: number, tall = 4.5): Gate {
  const root = new THREE.Group(),
    W = g.world,
    c = Math.cos(at.yaw),
    s = Math.sin(at.yaw),
    y0 = W.floorAt(at.x, at.z),
    ends: THREE.Vector3[] = [];
  const cols: ReturnType<Game['physics']['staticBox']>[] = [];
  root.name = 'race-gate';
  for (const k of [-1, 1]) {
    const x = at.x - c * half * k,
      z = at.z + s * half * k,
      y = W.floorAt(x, z),
      h = y0 + tall - y;
    const p = mesh(new THREE.CylinderGeometry(0.045, 0.085, h + 0.7, 9, 5), bark(), x, y + h / 2 - 0.05, z, root),
      q = p.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const v = q.getY(i);
      q.setX(i, q.getX(i) + Math.sin(v * 1.3 + k) * 0.035);
      q.setZ(i, q.getZ(i) + Math.cos(v * 1.7 + k * 2) * 0.03);
    }
    p.geometry.computeVertexNormals();
    const e = mesh(new THREE.TorusGeometry(0.075, 0.018, 5, 12), rope(), x, y0 + tall - 0.12, z, root);
    e.rotation.x = Math.PI / 2;
    ends.push(new THREE.Vector3(x, y0 + tall - 0.1, z));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + k;
      const o = mesh(new THREE.SphereGeometry(0.14 + (i % 3) * 0.03, 6, 4), mats().stone, x + Math.cos(a) * 0.2, y + 0.05, z + Math.sin(a) * 0.2, root);
      o.rotation.set(a, a * 2, 0);
    }
    cols.push(g.physics.staticBox(x, y + 1.6, z, 0.09, 1.6, 0.09, at.yaw));
  }
  const n = 28,
    geo = new THREE.PlaneGeometry(half * 2 - 0.2, 0.62, n, 3),
    P = geo.attributes.position as THREE.BufferAttribute,
    u = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) * (half * 2)) / 2.5);
  const base = Float32Array.from(P.array);
  const band = mesh(geo, wovenMat(), at.x, y0 + tall - 0.42, at.z, root);
  band.rotation.y = at.yaw;
  const X = half - 0.1;
  const wave = (t: number) => {
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3],
        k = 1 - (x / X) ** 2,
        low = (0.31 - base[i * 3 + 1]) / 0.62;
      P.setXYZ(i, x, base[i * 3 + 1] - 0.2 * k, Math.sin(x * 1.6 + t * 2.7) * 0.07 * k * (0.35 + low) + Math.sin(x * 3.7 - t * 4.1) * 0.03 * low);
    }
    P.needsUpdate = true;
    geo.computeVertexNormals();
  };
  wave(at.x);
  fuse(root, band);
  g.scene.add(root);
  return {
    root,
    ...at,
    half,
    wave,
    remove() {
      root.removeFromParent();
      root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const k of cols) g.physics.world.removeCollider(k, false);
    },
  };
}
/** A rider's number, painted on a square of white tin over the rear light. */
export function plate(n: number) {
  const t = canvasTex(128, 128, (x) => {
    x.fillStyle = '#e9e2d0';
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = '#2b2622';
    x.lineWidth = 6;
    x.strokeRect(6, 6, 116, 116);
    x.fillStyle = '#241f1c';
    x.font = '700 92px Kufi, Vazirmatn, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(FARSI(n), 64, 68);
  });
  t.userData.own = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }));
  o.position.set(0, 0.66, -0.985);
  o.rotation.set(-0.12, Math.PI, 0);
  return o;
}
/** Grandfather's loudspeaker: a tin cone with a handle. Mouthpiece at the origin, opening towards +z. */
export function horn() {
  const o = new THREE.Group(),
    tin = tinMat();
  mesh(new THREE.CylinderGeometry(0.032, 0.145, 0.36, 24, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.2), tin, 0, 0, 0, o);
  mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.05, 16).rotateX(Math.PI / 2), mats().dark, 0, 0, 0, o);
  mesh(new THREE.TorusGeometry(0.145, 0.006, 6, 28), tin, 0, 0, 0.38, o);
  mesh(new THREE.BoxGeometry(0.022, 0.1, 0.03), mats().dark, 0, -0.085, 0.12, o);
  return o;
}
const tinMat = once(() => std(0xb9bcb8, 0.42, { metalness: 0.75, side: THREE.DoubleSide }));
/** Holds something to the mouth with the right hand, as long as `on` says so. */
export function toMouth(n: Npc, o: THREE.Object3D, on: () => boolean) {
  const w = n as unknown as { root: THREE.Object3D; act: ((r: Rig, dt: number) => void) | null },
    h = new THREE.Vector3();
  let k = 1;
  type Rig = {
    local(b: string, v: THREE.Vector3): THREE.Vector3;
    palms: { w: number; p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; grip: number; dir: number }[];
  };
  w.root.add(o);
  const act = (r: Rig, dt: number) => {
    k = Math.max(0, Math.min(1, k + (on() ? dt : -dt) * 2.2));
    const e = k * k * (3 - 2 * k),
      p = r.palms[1];
    r.local('Head', h);
    o.position.set(h.x - 0.02 - 0.2 * (1 - e), h.y - 0.01 - 0.55 * (1 - e), h.z + 0.12 + 0.05 * (1 - e));
    o.rotation.set(0.9 * (1 - e) - 0.08, 0, 0);
    p.dir = 1;
    p.w = 1;
    p.p.set(o.position.x, o.position.y - 0.1, o.position.z + 0.1);
    p.f.set(0.35, 0.25, 0.9).normalize();
    p.n.set(0.9, 0, -0.35).normalize();
    p.grip = 0.75;
  };
  w.act = act;
  return () => {
    o.removeFromParent();
    if (w.act === act) w.act = null;
  };
}
/** Three stones, one on top of the other. */
export function cairn(g: Game, x: number, z: number) {
  const root = new THREE.Group();
  let y = 0;
  for (const [i, r] of [0.21, 0.155, 0.1].entries()) {
    const o = mesh(new THREE.IcosahedronGeometry(r, 3), stone(), Math.sin(i * 2.3) * 0.025, y + r * 0.62, Math.cos(i * 3.1) * 0.02, root),
      q = o.geometry.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const a = q.getX(k) / r,
        b = q.getY(k) / r,
        c = q.getZ(k) / r,
        n = 1 + 0.13 * Math.sin(a * 3.1 + i * 5) * Math.cos(c * 2.7 - i) + 0.05 * Math.sin(b * 7 + a * 5 + i);
      q.setXYZ(k, a * r * n * 1.12, Math.sign(b) * Math.abs(b) ** 0.8 * r * 0.66 * n, c * r * n);
    }
    o.geometry.computeVertexNormals();
    o.rotation.y = i * 1.9;
    y += r * 1.2;
  }
  root.position.set(x, g.world.floorAt(x, z) - 0.03, z);
  root.name = 'cairn';
  g.scene.add(root);
  g.engine.adopt(root);
  return root;
}
const stone = once(() => {
  const t = canvasTex(128, 128, (x) => {
    x.fillStyle = '#9b8468';
    x.fillRect(0, 0, 128, 128);
    let s = 5;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 700; i++) {
      x.fillStyle = `rgba(${r() > 0.5 ? '222,204,172' : '70,54,40'},${0.06 + r() * 0.16})`;
      x.beginPath();
      x.ellipse(r() * 128, r() * 128, 1 + r() * 7, 1 + r() * 3, r() * 3, 0, 7);
      x.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 1 });
});
/** Something flat and hard, tied up in a child's scarf. As big as two hands. */
export function bundle() {
  const o = new THREE.Group(),
    g = new THREE.SphereGeometry(1, 30, 20),
    q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const a = q.getX(i),
      b = q.getY(i),
      c = q.getZ(i),
      f = 1 + 0.07 * Math.sin(a * 9 + c * 4) * (1 - Math.abs(b)) + 0.05 * Math.sin(c * 11 - a * 3);
    q.setXYZ(i, Math.sign(a) * Math.abs(a) ** 0.7 * 0.145 * f, Math.sign(c) * Math.abs(c) ** 0.7 * 0.17 * f, b * 0.06 * f);
  }
  g.computeVertexNormals();
  mesh(g, scarf(), 0, 0, 0, o);
  for (const k of [-1, 1]) {
    const e = mesh(new THREE.ConeGeometry(0.045, 0.13, 10, 3), scarf(), 0.05 * k, 0.19, 0.035, o);
    e.rotation.set(0.5, 0, 1.9 * k);
    e.scale.z = 0.4;
  }
  mesh(new THREE.SphereGeometry(0.032, 12, 9), scarf(), 0, 0.165, 0.04, o);
  return o;
}
const scarf = once(() => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#e9dcc0';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const a = i * 32 + (j & 1 ? 16 : 0) + 8,
          b = j * 32 + 16;
        x.fillStyle = '#9a2f2a';
        for (let k = 0; k < 5; k++) {
          x.beginPath();
          x.arc(a + Math.cos(k * 1.257) * 5, b + Math.sin(k * 1.257) * 5, 2.8, 0, 7);
          x.fill();
        }
        x.fillStyle = '#d58a2c';
        x.beginPath();
        x.arc(a, b, 2.6, 0, 7);
        x.fill();
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide });
});
/** The painted side and lid of an old biscuit tin: a garden and the word for biscuits, scratched by fifty winters. */
const tinArt = once(() =>
  [true, false].map((lid) => {
    const t = canvasTex(256, lid ? 256 : 96, (x) => {
      const h = lid ? 256 : 96;
      x.fillStyle = lid ? '#7d2320' : '#1f5a55';
      x.fillRect(0, 0, 256, h);
      x.strokeStyle = '#d2a653';
      x.lineWidth = 5;
      x.strokeRect(9, 9, 238, h - 18);
      x.lineWidth = 1.5;
      x.strokeRect(17, 17, 222, h - 34);
      const rose = (a: number, b: number, r: number) => {
        for (let i = 0; i < 6; i++) {
          x.fillStyle = i % 2 ? '#e9b8a0' : '#d98a78';
          x.beginPath();
          x.arc(a + Math.cos(i * 1.047) * r * 0.6, b + Math.sin(i * 1.047) * r * 0.6, r * 0.55, 0, 7);
          x.fill();
        }
        x.fillStyle = '#f0d58a';
        x.beginPath();
        x.arc(a, b, r * 0.35, 0, 7);
        x.fill();
      };
      if (lid) {
        for (let i = 0; i < 12; i++) rose(128 + Math.cos(i * 0.5236) * 88, 128 + Math.sin(i * 0.5236) * 88, 13);
        x.fillStyle = '#f0dcae';
        x.font = 'bold 66px Vazirmatn, "Noto Naskh Arabic", "Noto Sans Arabic", serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('کلچه', 128, 128);
      } else for (let i = 0; i < 7; i++) rose(32 + i * 32, 48, 11);
      let s = 9;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 46; i++) {
        const a = r() * 256,
          b = r() * h,
          q = 2 + r() ** 3 * 24,
          g = x.createRadialGradient(a, b, 0, a, b, q);
        g.addColorStop(0, 'rgba(88,46,24,.85)');
        g.addColorStop(1, 'rgba(88,46,24,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 256, h);
      }
      x.strokeStyle = 'rgba(205,200,190,.5)';
      for (let i = 0; i < 34; i++) {
        x.lineWidth = 0.5 + r();
        x.beginPath();
        const a = r() * 256,
          b = r() * h;
        x.moveTo(a, b);
        x.lineTo(a + (r() - 0.5) * 60, b + (r() - 0.5) * 26);
        x.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.52, metalness: 0.35 });
  }),
);
/** The biscuit tin, closed, or open with the scarf in it and the lid leaning on its side. Forty centimetres long. */
export function biscuits(open = false) {
  const o = new THREE.Group(),
    [lid, side] = tinArt(),
    inner = mats().steel,
    w = 0.34,
    d = 0.4,
    h = 0.13,
    wall = (a: number, c: number, x: number, z: number) => {
      const m: THREE.Material[] = [side, side, inner, inner, side, side];
      if (c > a) m[x > 0 ? 1 : 0] = inner;
      else m[z > 0 ? 5 : 4] = inner;
      const q = new THREE.Mesh(new THREE.BoxGeometry(a, h, c), m);
      q.position.set(x, h / 2, z);
      q.castShadow = q.receiveShadow = true;
      o.add(q);
    };
  wall(w, 0.006, 0, d / 2);
  wall(w, 0.006, 0, -d / 2);
  wall(0.006, d, w / 2, 0);
  wall(0.006, d, -w / 2, 0);
  mesh(new THREE.BoxGeometry(w, 0.006, d), inner, 0, 0.003, 0, o);
  const top = mesh(new THREE.BoxGeometry(w + 0.014, 0.024, d + 0.014), lid, 0, h - 0.002, 0, o);
  if (open) {
    top.position.set(w / 2 + 0.075, 0.165, 0.03);
    top.rotation.set(0.06, 0, -1.22);
    const b = bundle();
    b.rotation.x = -Math.PI / 2;
    b.position.set(0, 0.075, 0.02);
    b.scale.setScalar(0.94);
    o.add(b);
  }
  return o;
}
type Hands = {
  local(b: string, v: THREE.Vector3): THREE.Vector3;
  palms: { w: number; p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; grip: number; dir: number }[];
};
/** Something small held in front of the chest with the right hand. Returns what lets go of it. */
export function holding(n: Npc, o: THREE.Object3D) {
  const w = n as unknown as { act: ((r: Hands, dt: number) => void) | null },
    h = new THREE.Vector3();
  const act = (r: Hands) => {
    const p = r.palms[1];
    r.local('Head', h);
    p.dir = 1;
    p.w = 1;
    p.p.set(h.x - 0.1, h.y - 0.36, h.z + 0.3);
    p.f.set(0.75, 0.35, 0.5).normalize();
    p.n.set(0.35, 0.3, -0.85).normalize();
    p.grip = 0.6;
    o.position.set(p.p.x + 0.085, p.p.y + 0.07, p.p.z + 0.035);
    o.rotation.set(-0.5, 0.25, 0.08);
  };
  w.act = act;
  return () => {
    if (w.act === act) w.act = null;
  };
}
/** A measuring tape on the ground between two points. */
export function tape(g: Game, a: { x: number; z: number }, b: { x: number; z: number }) {
  const n = 24,
    d = Math.hypot(b.x - a.x, b.z - a.z),
    ux = (b.x - a.x) / d,
    uz = (b.z - a.z) / d,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * d,
      s = Math.sin(t * 2.1) * 0.03,
      x = a.x + ux * t - uz * s,
      z = a.z + uz * t + ux * s;
    for (const k of [-1, 1]) {
      const X = x - uz * k * 0.016,
        Z = z + ux * k * 0.016;
      p.push(X, g.world.floorAt(X, Z) + 0.014 + Math.abs(Math.sin(t * 3.3)) * 0.012, Z);
      uv.push(t * 2, k * 0.5 + 0.5);
    }
    if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.setIndex(ix);
  q.computeVertexNormals();
  const o = new THREE.Mesh(q, tapeMat());
  o.receiveShadow = true;
  g.scene.add(o);
  g.engine.adopt(o);
  return () => {
    o.removeFromParent();
    q.dispose();
  };
}
const tapeMat = once(() => {
  const t = canvasTex(256, 16, (x) => {
    x.fillStyle = '#d9b62e';
    x.fillRect(0, 0, 256, 16);
    x.fillStyle = '#2a2418';
    for (let i = 0; i < 32; i++) x.fillRect(i * 8, 0, 1.5, i % 8 ? 6 : 16);
  });
  t.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide });
});
/** A flat-woven rug that lies on uneven ground, `w` across and `l` along `yaw`: whole bands of about half a metre side by side. No plant stands on it, nor within `clear` metres of its middle. */
export function gelim(g: Game, at: { x: number; z: number; yaw: number }, w: number, l: number, clear = 0) {
  const spot = { x: at.x, z: at.z, r: Math.max(clear, Math.hypot(w, l) / 2) };
  rugs.push(spot);
  const rows = Math.max(1, Math.round(w / 0.52)),
    q = new THREE.PlaneGeometry(w, l, 16, 24).rotateX(-Math.PI / 2),
    p = q.attributes.position,
    u = q.attributes.uv,
    c = Math.cos(at.yaw),
    s = Math.sin(at.yaw);
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getZ(i),
      x = at.x + a * c + b * s,
      z = at.z - a * s + b * c;
    u.setXY(i, b / 2.1, (a / w + 0.5) * rows);
    p.setXYZ(i, x - at.x, g.world.floorAt(x, z) + 0.02 + 0.012 * Math.sin(a * 5 + b * 3), z - at.z);
  }
  q.computeVertexNormals();
  const o = new THREE.Mesh(q, wovenMat());
  o.position.set(at.x, 0, at.z);
  o.receiveShadow = true;
  g.scene.add(o);
  g.engine.adopt(o);
  return () => {
    rugs.splice(rugs.indexOf(spot), 1);
    o.removeFromParent();
    q.dispose();
  };
}
const enamel = once(() => std(0x2f5f86, 0.32));
/** An enamel teapot, blue, with a chipped lid. */
export function pot() {
  const o = new THREE.Group();
  mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.062, 0],
        [0.082, 0.02],
        [0.09, 0.055],
        [0.078, 0.1],
        [0.048, 0.125],
        [0.044, 0.13],
        [0.03, 0.142],
        [0.008, 0.147],
        [0.012, 0.16],
        [0, 0.166],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      24,
    ),
    enamel(),
    0,
    0,
    0,
    o,
  );
  mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.07, 0.045, 0),
        new THREE.Vector3(0.115, 0.07, 0),
        new THREE.Vector3(0.128, 0.115, 0),
        new THREE.Vector3(0.152, 0.13, 0),
      ]),
      12,
      0.011,
      8,
    ),
    enamel(),
    0,
    0,
    0,
    o,
  );
  const h = mesh(new THREE.TorusGeometry(0.046, 0.006, 7, 16, Math.PI * 1.15), enamel(), -0.082, 0.075, 0, o);
  h.rotation.z = Math.PI * 0.42;
  return o;
}
/** The printed cloth for the floor that food stands on, `w` by `l`, with a border and folds that never went out. */
const linen = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTex(512, 256, (x) => {
        x.fillStyle = '#d9cba6';
        x.fillRect(0, 0, 512, 256);
        x.strokeStyle = '#8c2f22';
        x.lineWidth = 12;
        x.strokeRect(14, 14, 484, 228);
        x.lineWidth = 2.5;
        x.strokeRect(27, 27, 458, 202);
        x.fillStyle = '#2f5a4c';
        for (let i = 0; i < 30; i++)
          for (const y of [38, 218]) {
            x.beginPath();
            x.arc(41 + i * 14.8, y, 3.6, 0, 7);
            x.fill();
          }
        x.fillStyle = '#a5503a';
        for (let i = 0; i < 9; i++)
          for (let j = 0; j < 3; j++) {
            x.beginPath();
            x.ellipse(72 + i * 46, 84 + j * 44, 9, 4.5, (i + j) % 2 ? 0.8 : -0.8, 0, 7);
            x.fill();
          }
        x.fillStyle = 'rgba(60,40,20,.09)';
        for (const a of [128, 256, 384]) x.fillRect(a, 0, 3, 256);
        x.fillRect(0, 128, 512, 3);
      }),
    }),
);
/** Bread and tea on the cloth, long side on x. */
export function meal() {
  const o = new THREE.Group(),
    q = new THREE.PlaneGeometry(1.36, 0.56, 24, 10).rotateX(-Math.PI / 2),
    p = q.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.004 + 0.003 * Math.sin(p.getX(i) * 21) * Math.sin(p.getZ(i) * 17 + 1));
  q.computeVertexNormals();
  mesh(q, linen(), 0, 0, 0, o).castShadow = false;
  for (const [x, y, z, r] of [
    [-0.45, 0.018, 0.02, 1.4],
    [-0.43, 0.038, -0.01, 1.75],
    [-0.46, 0.058, 0.03, 1.2],
  ])
    mesh(naanGeo(), naanMat(), x, y, z, o).rotation.y = r;
  const t = pot();
  t.position.set(0.42, 0.008, -0.06);
  t.rotation.y = 2.5;
  o.add(t);
  for (const [x, z] of [
    [0.56, 0.12],
    [0.3, 0.14],
  ]) {
    const c = item('tea');
    c.position.set(x, 0.048, z);
    o.add(c);
  }
  return o;
}
/** What stands in the middle on the longest night: pomegranates, apples, walnuts and dried apricots on a round tray. */
export function chella() {
  const o = new THREE.Group();
  mesh(
    new THREE.LatheGeometry(
      [
        [0, 0.004],
        [0.2, 0.004],
        [0.222, 0.022],
        [0.23, 0.022],
        [0.206, 0],
        [0, 0],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      36,
    ),
    tinned(),
    0,
    0,
    0,
    o,
  );
  const put = (h: THREE.Object3D, x: number, z: number) => {
    h.position.set(x, 0.005, z);
    o.add(h);
  };
  put(heap(appleGeo(), fruitMat(0xffffff), 0.06, 0.036, 1, [0xa8322a, 0xc9803a]), 0.1, -0.075);
  put(heap(apricotGeo(), fruitMat(0xffffff), 0.062, 0.017, 2, [0x8a6238, 0x6b4a2a]), 0.075, 0.105);
  put(heap(apricotGeo(), fruitMat(0xffffff), 0.058, 0.015, 2, [0xb8662a, 0x8f4a1f]), -0.075, 0.115);
  for (const [x, y, z, a] of [
    [-0.12, 0.05, -0.02, 0.5],
    [-0.035, 0.05, -0.115, -0.4],
    [-0.045, 0.106, -0.06, 0.2],
  ]) {
    const f = new THREE.Group();
    mesh(new THREE.SphereGeometry(0.046, 18, 14), rind(), 0, 0, 0, f);
    mesh(new THREE.CylinderGeometry(0.015, 0.009, 0.018, 6, 1, true), rind(), 0, 0.052, 0, f);
    f.position.set(x, y, z);
    f.rotation.set(a, 0, a * 0.7);
    o.add(f);
  }
  return o;
}
const rind = once(() => {
    const k = std(0x9c2a2c, 0.42);
    k.side = THREE.DoubleSide;
    return k;
  }),
  tinned = once(() => std(0xb9b2a4, 0.34, { metalness: 0.8 }));
