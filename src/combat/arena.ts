import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Pair } from '../core/read';
import type { Game } from '../core/types';
import { mats, mesh } from '../game/life/things';
import { sandbags } from '../game/sangar/props';
import { rugs } from '../world/nature';
import { MADE } from './stuff';
/** The ground of the practice fight: old walls and sandbags to hide behind, and a rack of painted boards that calls the enemies. */
type P2 = { x: number; z: number };
const { sin, cos, max, min, ceil, floor, abs, PI } = Math;
/** West of the shooting range; he comes in from the east. `at(d, r)`: d metres in, r to the right. */
export const FIELD = { x: -1264, z: -482, yaw: -PI / 2, deep: 46, wide: 34 };
export const at = (d: number, r: number): P2 => ({
  x: FIELD.x + sin(FIELD.yaw) * d - cos(FIELD.yaw) * r,
  z: FIELD.z + cos(FIELD.yaw) * d + sin(FIELD.yaw) * r,
});
/** Where the boards stand, towards the start of the range, and the place in front of them. */
export const RACK = { x: -1259.5, z: -488, yaw: 0.63 },
  STAND = { x: RACK.x + sin(RACK.yaw) * 1.8, z: RACK.z + cos(RACK.yaw) * 1.8, yaw: RACK.yaw + PI };
/** bags: up to the hip, two: up to the head, low and high: mud walls. [what, metres in, to the right, long, turned, how much of its right end has fallen] */
const PIECES: ['bags' | 'two' | 'low' | 'high', number, number, number?, number?, number?][] = [
  ['bags', 2, -5],
  ['bags', 3, 2.5],
  ['low', 6.5, -11, 3.6, 0.15, 0.4],
  ['two', 8, 7.5],
  ['high', 13.5, -3.5, 3.4, 0, 0.35],
  ['low', 14, 3.8, 3],
  ['bags', 15, 12.5, 0, 0.2],
  ['bags', 17, -12],
  ['high', 22.5, 7.5, 3.6, -0.1, 0.45],
  ['low', 23, -7, 4, 0, 0.3],
  ['bags', 24.5, 0.5],
  ['low', 31, 13, 3.2, 0.1, 0.4],
  ['two', 31.5, -13],
  ['low', 32, 4, 3.4],
  ['bags', 32.5, -4.5],
  ['bags', 38.5, 9],
  ['low', 39, -9, 3.6, 0, 0.35],
  ['bags', 39.5, 0.5],
  ['high', 44, 0, 13, 0, 0.12],
];
const THICK = 0.42,
  SUNK = 0.3,
  HIGH = { low: 1.08, high: 2.25 };
const dice = (n: number) => {
  const s = sin(n * 127.1 + 311.7) * 43758.5453;
  return s - floor(s);
};
/** An old wall of mud bricks: courses missing at the top, one end fallen, bricks on the ground beside it. */
function ruin(w: number, h: number, fell: number, seed: number) {
  const g = new THREE.BoxGeometry(w, h + SUNK, THICK, ceil(w / 0.07), ceil((h + SUNK) / 0.14), 3).translate(0, (h - SUNK) / 2, 0),
    P = g.attributes.position,
    N = g.attributes.normal,
    U = g.attributes.uv,
    COURSE = 0.13;
  const top = (x: number) => {
    const k = floor((x + w / 2) / 0.28),
      t = fell ? max(0, ((x + w / 2) / w - (1 - fell)) / fell) : 0;
    return h - COURSE * (floor(dice(k + seed) * 2.3) + floor((t * h * 0.62) / COURSE + dice(k * 3 + seed) * 0.9 * +(t > 0)));
  };
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i);
    y = min(y, top(x));
    const n = seed + floor(x * 50) * 7.3 + floor(y * 50) * 3.1 + floor(z * 50) * 1.7,
      worn = 0.03 * max(0, y / h) ** 3 * (abs(z) > THICK * 0.4 ? 1 : 0);
    x += (dice(n) - 0.5) * 0.022;
    y += (dice(n + 1) - 0.5) * 0.022;
    z += (dice(n + 2) - 0.5) * 0.026 - Math.sign(z) * worn;
    P.setXYZ(i, x, y, z);
    if (abs(N.getX(i)) > 0.5) U.setXY(i, z / 2.2, y / 2.2);
    else if (abs(N.getY(i)) > 0.5) U.setXY(i, (x + y) / 2.2, z / 2.2);
    else U.setXY(i, x / 2.2 + seed * 0.37, y / 2.2);
  }
  g.computeVertexNormals();
  const all: THREE.BufferGeometry[] = [g];
  for (let i = 0, m = 4 + fell * 30; i < m; i++) {
    const b = new THREE.BoxGeometry(0.12 + dice(seed + i * 13) * 0.16, 0.1, 0.09 + dice(seed + i * 17) * 0.07),
      q = b.attributes.uv,
      u = dice(seed + i * 5) * 0.8;
    for (let k = 0; k < q.count; k++) q.setXY(k, u + q.getX(k) * 0.11, 0.015 + q.getY(k) * 0.05);
    const s = dice(seed + i) < 0.5 ? -1 : 1;
    b.rotateX((dice(i * 3 + seed) - 0.5) * 0.9)
      .rotateZ((dice(i + seed * 2) - 0.5) * 0.9)
      .rotateY(dice(i * 2 + seed) * 6)
      .translate(
        w / 2 - dice(i * 7 + seed) ** (fell ? 2 : 1) * w * 0.9 + 0.35 * fell,
        -0.01 - dice(i * 19 + seed) * 0.045,
        s * (THICK / 2 + 0.04 + dice(i * 11 + seed) ** 2 * 0.7),
      );
    all.push(b);
  }
  return mergeGeometries(all)!;
}
/** One board of the rack: a painted plank with a line in both languages. */
export interface Plate {
  o: THREE.Mesh;
  write(t: Pair): void;
}
const INK = ['rgba(228,217,190,.86)', '#2b2f28'],
  HEAD = ['rgba(52,58,44,.92)', '#efe6cf'];
function plate(w: number, h: number, wood: CanvasImageSource | null, head = false): Plate & { drop(): void } {
  const c = document.createElement('canvas'),
    x = c.getContext('2d')!,
    t = new THREE.CanvasTexture(c),
    m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.88 }),
    edge = mats().wood,
    o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), [edge, edge, edge, edge, m, edge]),
    W = (c.width = 768),
    H = (c.height = Math.round((768 * h) / w));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  o.castShadow = o.receiveShadow = true;
  let now: Pair = ['', ''],
    open = true;
  const draw = () => {
    const [en, fa = ''] = now,
      [ground, ink] = head ? HEAD : INK;
    x.fillStyle = '#9c7d54';
    x.fillRect(0, 0, W, H);
    if (wood) x.drawImage(wood, 0, 0, W * 1.3, W * 1.3);
    x.fillStyle = ground;
    x.fillRect(20, 20, W - 40, H - 40);
    x.fillStyle = ink;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const fit = (s: string, f: (n: number) => string, n: number, y: number) => {
      do x.font = f(n);
      while (x.measureText(s).width > W - 90 && (n -= 3) > 20);
      x.fillText(s, W / 2, y);
    };
    x.direction = 'rtl';
    fit(fa, (n) => `700 ${n}px Vazirmatn, Tahoma, sans-serif`, H * 0.34, H * 0.34);
    x.direction = 'ltr';
    fit(en, (n) => `700 ${n}px "Alegreya Sans", Verdana, sans-serif`, H * 0.25, H * 0.71);
    /* the grain comes through the paint */ for (let i = 0; i < 260; i++) {
      const X = dice(i) * W,
        Y = dice(i + 500) * H;
      x.fillStyle = dice(i + 900) < 0.6 ? 'rgba(150,118,76,.2)' : 'rgba(24,18,12,.12)';
      x.fillRect(X, Y, 14 + dice(i + 40) * 90, 1 + dice(i + 70) * 2);
    }
    t.needsUpdate = true;
  };
  return {
    o,
    write(s) {
      now = s;
      draw();
      void Promise.all([document.fonts.load('700 90px Vazirmatn', s[1]), document.fonts.load('700 66px "Alegreya Sans"', s[0])]).then(
        () => open && draw(),
        () => {},
      );
    },
    drop() {
      open = false;
      t.dispose();
      m.dispose();
      o.geometry.dispose();
    },
  };
}
/** Builds it all and gives back the boards and the way to take it down again. */
export async function arena(g: Game, boards: number) {
  const A = g.assets,
    [map, normalMap, arm, planks] = await Promise.all([
      A.texture('textures/mudbrick_col.webp', true),
      A.texture('textures/mudbrick_nor.webp'),
      A.texture('textures/mudbrick_arm.webp'),
      A.texture('textures/wood_planks_col.webp', true),
    ]);
  const mud = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, roughness: 1, metalness: 0, color: 0xddd8cc }),
    root = new THREE.Group(),
    solid: { handle: number }[] = [],
    clean: { x: number; z: number; r: number }[] = [],
    own: THREE.BufferGeometry[] = [],
    ground = (x: number, z: number) => g.world.heightAt(x, z);
  root.name = 'practice fight';
  const wall = (x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number, stuff: 'earth' | 'mudbrick' | 'wood') => {
    const c = g.physics.staticBox(x, y, z, hx, hy, hz, yaw);
    MADE.set(c.handle, stuff);
    solid.push(c);
  };
  for (const [i, [what, d, r, l = 3, turn = 0, fell = 0]] of PIECES.entries()) {
    const p = at(d, r),
      y = ground(p.x, p.z),
      yaw = FIELD.yaw + PI + turn,
      bags = what === 'bags' || what === 'two',
      w = bags ? 3 : l;
    for (let k = 0, n = ceil(w / 3); k < n; k++) {
      const u = ((k + 0.5) / n - 0.5) * w;
      clean.push({ x: p.x + cos(yaw) * u, z: p.z - sin(yaw) * u, r: 2.4 });
    }
    if (bags)
      for (const up of what === 'two' ? [0, 0.88] : [0]) {
        const o = sandbags(6);
        o.position.set(p.x, y - 0.03 + up, p.z);
        o.rotation.y = yaw;
        o.castShadow = o.receiveShadow = true;
        root.add(o);
        wall(p.x, y + up + 0.43, p.z, 1.5, 0.46, 0.2, yaw, 'earth');
      }
    else {
      const h = HIGH[what as 'low' | 'high'],
        q = ruin(w, h, fell, i * 3.7 + 1),
        o = mesh(q, mud, p.x, y, p.z, root);
      own.push(q);
      o.rotation.y = yaw;
      const whole = w * (1 - fell * 0.55),
        side = (u: number) => [p.x + cos(yaw) * u, p.z - sin(yaw) * u] as const,
        [x, z] = side((whole - w) / 2);
      wall(x, y + h / 2 - 0.12, z, whole / 2, h / 2, THICK / 2 - 0.02, yaw, 'mudbrick');
      if (fell) {
        const [x2, z2] = side(whole / 2);
        wall(x2, y + h * 0.25, z2, (w - whole) / 2, h * 0.28, THICK / 2 - 0.02, yaw, 'mudbrick');
      }
    }
  }
  /* the rack */ const rack = new THREE.Group(),
    WIDE = 1.42,
    long = boards * WIDE + 0.1,
    wood = mats().wood,
    y = ground(RACK.x, RACK.z),
    post = (u: number, h: number) => {
      const x = RACK.x + cos(RACK.yaw) * u,
        z = RACK.z - sin(RACK.yaw) * u;
      mesh(new THREE.BoxGeometry(0.09, h + 0.4, 0.09), wood, u, ground(x, z) - y + (h - 0.4) / 2, -0.07, rack);
      wall(x, y + h / 2, z, 0.06, h / 2, 0.06, RACK.yaw, 'wood');
    };
  rack.position.set(RACK.x, y, RACK.z);
  rack.rotation.y = RACK.yaw;
  for (let i = 0; i <= boards; i += 2) post((i / boards - 0.5) * long, i * 2 === boards ? 2.35 : 1.85);
  for (const h of [1.22, 1.62]) mesh(new THREE.BoxGeometry(long, 0.07, 0.035), wood, 0, h, -0.045 + 0.02, rack);
  wall(RACK.x, y + 1.42, RACK.z, long / 2, 0.32, 0.05, RACK.yaw, 'wood');
  const paint = (planks?.image as CanvasImageSource | undefined) ?? null,
    plates = Array.from({ length: boards }, (_, i) => {
      const q = plate(WIDE - 0.12, 0.64, paint);
      q.o.position.set((i - (boards - 1) / 2) * WIDE, 1.42, 0.012);
      q.o.rotation.z = (dice(i + 3) - 0.5) * 0.02;
      rack.add(q.o);
      return q;
    }),
    title = plate(2.7, 0.44, paint, true);
  title.o.position.set(0, 2.1, 0.012);
  rack.add(title.o);
  root.add(rack);
  clean.push({ ...RACK, r: 3.4 }, { ...STAND, r: 2.6 });
  g.engine.adopt(root);
  g.scene.add(root);
  rugs.push(...clean);
  return {
    title,
    plates,
    /** in front of each board */ spots: plates.map((_, i) => {
      const u = (i - (boards - 1) / 2) * WIDE;
      return new THREE.Vector3(RACK.x + cos(RACK.yaw) * u + sin(RACK.yaw) * 0.3, y + 0.9, RACK.z - sin(RACK.yaw) * u + cos(RACK.yaw) * 0.3);
    }),
    end() {
      root.removeFromParent();
      for (const c of solid) {
        MADE.delete(c.handle);
        g.physics.world.removeCollider(c as Parameters<typeof g.physics.world.removeCollider>[0], false);
      }
      for (const c of clean) rugs.splice(rugs.indexOf(c), 1);
      for (const q of own) q.dispose();
      for (const q of [title, ...plates]) q.drop();
      mud.dispose();
    },
  };
}
