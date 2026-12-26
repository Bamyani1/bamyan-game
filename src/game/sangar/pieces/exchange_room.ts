import * as THREE from 'three';
import type { Game, V3 } from '../../../core/types';
import { L, MB, type RGB } from '../../../world/town/mb';
import { toGeometry } from '../../../world/town/material';
import { desk } from '../props';
import { townStuff } from './lines';
/** The switch room of the telephone exchange: a closed set in the air above its own house, seen only from inside, so the town stays as it is. Metres from the middle of the floor, x to the east, z to the south. */
export const ROOM = { x: -33.5, z: 262, up: 34, w: 6, d: 4, h: 3.1 };
/** Where things are in it, and where one stands to use them. */
export const SPOT = { door: [-5.1, 2.9], map: [2.6, -2.75], printer: [4.5, 2.6], light: [5.2, 0.2], in: [-3, 2.95] } as const;
const DOOR = { z: 2.9, w: 0.55, h: 2.1 },
  RACKS = [-2.6, 0.6],
  RZ = [-1.35, 1.75] as const,
  LAMPS = [
    [-4.3, 0.2],
    [-1, 0.2],
    [3.2, 0.2],
  ] as const,
  MAP = { x: 2.6, y: 1.72, w: 1.5, h: 0.86 };
/** The two kinds of surface that only this room has, for `warm` of a mission. */
export function roomSamples() {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.SphereGeometry(0.05, 4, 3);
  return [
    { map, roughness: 0.95 },
    { color: 0xffc070, emissive: 0xff9a3c, roughness: 0.4 },
  ].map((q) => new THREE.Mesh(g, new THREE.MeshStandardMaterial(q)));
}
export type Lamp = 'off' | 'on' | 'found';
export class ExchangeRoom {
  y: number;
  lit = true;
  private o = new THREE.Group();
  private sets: THREE.Mesh[] = [];
  private holds;
  private floor;
  private bulbs = new Map<string, THREE.Mesh>();
  private kinds;
  private made: { dispose(): void }[] = [];
  constructor(
    private g: Game,
    lamps: { id: string; x: number; y: number }[],
  ) {
    this.y = g.world.heightAt(ROOM.x, ROOM.z) + ROOM.up;
    const o = this.o,
      stuff = townStuff(g);
    o.position.set(ROOM.x, this.y, ROOM.z);
    for (const lit of [true, false]) {
      const m = new THREE.Mesh(toGeometry(build(lit)), stuff);
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.visible = lit;
      this.sets.push(m);
      o.add(m);
      this.made.push(m.geometry);
    }
    const t = desk();
    t.position.set(5.2, 0, -2.4);
    t.rotation.y = -Math.PI / 2;
    o.add(t);
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 588;
    sketch(c.getContext('2d')!, 1024, 588);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
      sheet = new THREE.Mesh(new THREE.PlaneGeometry(MAP.w * 2, MAP.h * 2), face);
    face.color.setRGB(2.3, 2.2, 2);
    sheet.position.set(MAP.x, MAP.y, -ROOM.d + 0.075);
    o.add(sheet);
    this.made.push(tex, face, sheet.geometry);
    const lampMat = (c: number, e: number, i: number) => {
      const q = new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: i, roughness: 0.4 });
      this.made.push(q);
      return q;
    };
    this.kinds = { off: lampMat(0x6b5a48, 0x3a2f24, 0.5), on: lampMat(0xffc070, 0xff9a3c, 5), found: lampMat(0x9fe0c8, 0x35c79a, 4) };
    const ball = new THREE.SphereGeometry(0.036, 14, 10);
    this.made.push(ball);
    for (const q of lamps) {
      const b = new THREE.Mesh(ball, this.kinds.off);
      b.position.set(MAP.x + (q.x * 2 - 1) * MAP.w, MAP.y + (1 - q.y * 2) * MAP.h, -ROOM.d + 0.1);
      o.add(b);
      this.bulbs.set(q.id, b);
    }
    g.scene.add(o);
    g.engine.adopt(o);
    const { w, d, h } = ROOM,
      box = (x: number, y: number, z: number, a: number, b: number, e: number) => g.physics.staticBox(ROOM.x + x, this.y + y, ROOM.z + z, a, b, e);
    this.holds = [
      box(0, -0.25, 0, w + 0.5, 0.25, d + 0.5),
      box(0, h + 0.25, 0, w + 0.5, 0.25, d + 0.5),
      box(-w - 0.25, h / 2, 0, 0.25, h, d + 0.5),
      box(w + 0.25, h / 2, 0, 0.25, h, d + 0.5),
      box(0, h / 2, -d - 0.25, w + 0.5, h, 0.25),
      box(0, h / 2, d + 0.25, w + 0.5, h, 0.25),
      ...RACKS.map((x) => box(x, 1.1, (RZ[0] + RZ[1]) / 2, 0.3, 1.1, (RZ[1] - RZ[0]) / 2)),
      box(5.2, 0.5, -2.4, 0.3, 0.5, 0.45),
      box(5.45, 0.5, 2.6, 0.4, 0.5, 0.5),
    ];
    const y = this.y;
    this.floor = (x: number, z: number, at: number) => (at > y - 1.2 && at < y + h && Math.abs(x - ROOM.x) < w && Math.abs(z - ROOM.z) < d ? y : null);
    g.world.floors.push(this.floor);
    this.light(true);
  }
  /** A place in the room as a place in the world. */
  at(q: readonly [number, number] | readonly number[], up = 0): V3 {
    return new THREE.Vector3(ROOM.x + q[0], this.y + up, ROOM.z + q[1]);
  }
  get mapAt() {
    return new THREE.Vector3(ROOM.x + MAP.x, this.y + MAP.y, ROOM.z - ROOM.d + 0.1);
  }
  /** The tubes on or off. */ light(on: boolean) {
    this.lit = on;
    this.sets[0].visible = on;
    this.sets[1].visible = !on;
    if (!on) this.g.world.glow = null;
  }
  /** The town has one lamp to lend: it hangs under the ceiling before whoever is looked at. */ shine(p: V3) {
    if (!this.lit) return;
    const c = this.g.camera.position,
      a = c.x - p.x,
      b = c.z - p.z,
      l = Math.hypot(a, b) || 1,
      k = Math.min(1.3, l * 0.6) / l;
    this.lend(p.x + a * k, this.y + 2.5, p.z + b * k);
  }
  private lent = { x: 0, y: 0, z: 0 };
  /** Always the same object: a new one would begin dark again. */ lend(x: number, y: number, z: number) {
    Object.assign(this.lent, { x, y, z });
    this.g.world.glow = this.lent;
  }
  lamp(id: string, k: Lamp) {
    const b = this.bulbs.get(id);
    if (b) b.material = this.kinds[k];
  }
  remove() {
    this.o.removeFromParent();
    for (const q of this.made.splice(0)) q.dispose();
    for (const c of this.holds.splice(0)) this.g.physics.world.removeCollider(c, false);
    const i = this.g.world.floors.indexOf(this.floor);
    if (i >= 0) this.g.world.floors.splice(i, 1);
    this.g.world.glow = null;
  }
}
/** The valley on the wall: cliff in the north, river, the bazaar road. It hangs in the room and is the ground of the puzzle. */
export function sketch(x: CanvasRenderingContext2D, W: number, H: number) {
  const line = (c: string, w: number, p: [number, number][]) => {
    x.strokeStyle = c;
    x.lineWidth = w * W;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    p.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H)));
    x.stroke();
  };
  x.fillStyle = '#d8c79f';
  x.fillRect(0, 0, W, H);
  x.fillStyle = '#c3c79a';
  x.beginPath();
  x.moveTo(0, H * 0.24);
  x.bezierCurveTo(W * 0.3, H * 0.2, W * 0.6, H * 0.34, W, H * 0.26);
  x.lineTo(W, H * 0.4);
  x.bezierCurveTo(W * 0.7, H * 0.46, W * 0.3, H * 0.34, 0, H * 0.4);
  x.fill();
  x.fillStyle = '#b08a62';
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(W, 0);
  x.lineTo(W, H * 0.06);
  for (let i = 20; i >= 0; i--) x.lineTo((i / 20) * W, H * (0.075 + 0.02 * Math.sin(i * 2.3)));
  x.fill();
  x.fillStyle = '#5e4632';
  for (const [a, h] of [
    [0.2, 0.075],
    [0.47, 0.055],
  ]) {
    x.beginPath();
    x.ellipse(a * W, H * 0.088, W * 0.011, H * h, 0, Math.PI, 0);
    x.fill();
  }
  line('#7ea6b8', 0.007, [
    [0, 0.3],
    [0.2, 0.28],
    [0.45, 0.33],
    [0.7, 0.31],
    [1, 0.34],
  ]);
  line('#f1e6c8', 0.012, [
    [0, 0.4],
    [0.3, 0.38],
    [0.55, 0.41],
    [0.8, 0.39],
    [1, 0.42],
  ]);
  line('#f1e6c8', 0.007, [
    [0.24, 0.39],
    [0.26, 0.6],
    [0.22, 0.98],
  ]);
  line('#f1e6c8', 0.007, [
    [0.72, 0.4],
    [0.75, 0.7],
    [0.7, 0.98],
  ]);
  x.strokeStyle = 'rgba(94,70,50,.28)';
  x.lineWidth = W * 0.0016;
  for (const [a, b, r] of [
    [0.5, 0.62, 0.08],
    [0.14, 0.66, 0.06],
    [0.88, 0.68, 0.07],
    [0.48, 0.94, 0.07],
  ])
    for (let k = 1; k <= 3; k++) {
      x.beginPath();
      x.ellipse(a * W, b * H, (r * W * k) / 3, (r * W * k) / 5, 0.2, 0, 7);
      x.stroke();
    }
}
const near = (x: number, y: number, z: number, lit: boolean) => {
  if (!lit) return 3;
  let s = 34;
  for (const [a, b] of LAMPS) {
    const d = Math.hypot(x - a, y - 2.9, z - b);
    s += 330 / (1.6 + d * d);
  }
  return Math.min(200, s);
};
/** All that stands still in the room, by lamp light or in the dark. */
function build(lit: boolean) {
  const b = new MB(),
    { w, d, h } = ROOM,
    raw = b.v.bind(b);
  let own = false;
  /* the light of the tubes is laid on every corner of every surface; what shines by itself says so with `own` */ b.v = (x, y, z, ...r) => {
    if (!own) {
      const f = b.f;
      b.glow = near(f[0] + f[3] * x + f[6] * y + f[9] * z, f[1] + f[4] * x + f[7] * y + f[10] * z, f[2] + f[5] * x + f[8] * y + f[11] * z, lit);
    }
    return raw(x, y, z, ...r);
  };
  b.indoor = true;
  /* walls and floor in squares of a metre, so that the light falls off from the lamps */
  const wall = (n: number, f: (i: number, y0: number, y1: number) => void) => {
    for (let i = 0; i < n; i++)
      for (const [y0, y1, c] of [
        [0, 1.2, [120, 140, 138]],
        [1.2, 2.1, [218, 208, 186]],
        [2.1, h, [224, 216, 196]],
      ] as [number, number, RGB][]) {
        b.mat(L.PLASTER, c);
        f(i, y0, y1);
      }
  };
  wall(12, (i, a, c) => {
    const x = -w + i;
    b.tq(x, a, -d, x + 1, a, -d, x + 1, c, -d, x, c, -d, x, a);
    b.tq(x + 1, a, d, x, a, d, x, c, d, x + 1, c, d, x, a);
  });
  wall(8, (i, a, c) => {
    const z = -d + i;
    b.tq(w, a, z, w, a, z + 1, w, c, z + 1, w, c, z, z, a);
    b.tq(-w, a, z + 1, -w, a, z, -w, c, z, -w, c, z + 1, z, a);
  });
  for (let i = 0; i < 12; i++)
    for (let k = 0; k < 8; k++) {
      const x = -w + i,
        z = -d + k;
      b.mat(L.CONCRETE, [168, 158, 142]);
      b.tq(x, 0, z + 1, x + 1, 0, z + 1, x + 1, 0, z, x, 0, z, x, k);
      b.mat(L.PLASTER, [206, 202, 192]);
      b.tq(x, h, z, x + 1, h, z, x + 1, h, z + 1, x, h, z + 1, x, k);
    }
  /* the door, its frame, and the switch on the wall across */
  b.mat(L.WOOD, [92, 70, 52]);
  b.box(-w, 0, DOOR.z - DOOR.w - 0.09, -w + 0.07, DOOR.h + 0.09, DOOR.z - DOOR.w);
  b.box(-w, 0, DOOR.z + DOOR.w, -w + 0.07, DOOR.h + 0.09, DOOR.z + DOOR.w + 0.09);
  b.box(-w, DOOR.h, DOOR.z - DOOR.w, -w + 0.07, DOOR.h + 0.09, DOOR.z + DOOR.w);
  b.mat(L.DOORMETAL, [70, 106, 138]);
  b.quad(-w + 0.035, 0, DOOR.z + DOOR.w, -w + 0.035, 0, DOOR.z - DOOR.w, -w + 0.035, DOOR.h, DOOR.z - DOOR.w, -w + 0.035, DOOR.h, DOOR.z + DOOR.w);
  b.mat(L.PLAIN, [232, 226, 210]);
  b.box(w - 0.03, 1.22, 0.1, w, 1.42, 0.3);
  b.mat(L.PLAIN, [60, 56, 50]);
  b.box(w - 0.06, 1.28, 0.17, w - 0.03, 1.36, 0.23);
  /* tubes on the ceiling */
  for (const [x, z] of LAMPS) {
    b.mat(L.METAL, [190, 190, 186]);
    b.box(x - 0.09, h - 0.07, z - 0.65, x + 0.09, h, z + 0.65);
    b.mat(L.EMIT, lit ? [255, 246, 224] : [90, 90, 86]);
    own = true;
    b.glow = lit ? 235 : 0;
    b.box(x - 0.03, h - 0.13, z - 0.6, x + 0.03, h - 0.07, z + 0.6);
    own = false;
  }
  /* the shelves with the switches: frame, rows of small boxes, bundles of wire over them */
  for (const x of RACKS) {
    b.mat(L.METAL, [96, 104, 104]);
    for (const z of [RZ[0], (RZ[0] + RZ[1]) / 2, RZ[1] - 0.05]) for (const s of [-0.3, 0.25]) b.box(x + s, 0, z, x + s + 0.05, 2.25, z + 0.05);
    b.box(x - 0.3, 2.2, RZ[0], x + 0.3, 2.25, RZ[1]);
    b.box(x - 0.02, 0.06, RZ[0], x + 0.02, 2.2, RZ[1]);
    for (let r = 0; r < 8; r++) {
      const y = 0.14 + r * 0.26;
      for (const s of [-1, 1]) {
        b.mat(L.METAL, [120, 126, 122]);
        b.box(Math.min(x, x + s * 0.27), y - 0.03, RZ[0] + 0.05, Math.max(x, x + s * 0.27), y, RZ[1] - 0.05);
        for (let k = 0; k < 14; k++) {
          const z = RZ[0] + 0.12 + k * 0.21,
            q = (r * 5 + k * 3 + (s > 0 ? 1 : 0)) % 7;
          if (q === 6) continue;
          b.mat(L.PLAIN, q < 2 ? [58, 62, 60] : q < 4 ? [146, 138, 116] : [92, 84, 70]);
          const e = x + s * (0.2 + 0.02 * (q % 3));
          b.box(Math.min(x, e), y, z, Math.max(x, e), y + 0.17, z + 0.15);
          if (q === 3) {
            b.mat(L.EMIT, [255, 170, 70]);
            own = true;
            b.glow = 120;
            b.box(e - 0.006, y + 0.12, z + 0.06, e + 0.006, y + 0.135, z + 0.075);
            own = false;
          }
        }
      }
    }
    b.mat(L.PLAIN, [70, 44, 34]);
    for (const [k, c] of [
      [-0.12, [120, 60, 44]],
      [0, [52, 60, 84]],
      [0.12, [98, 92, 70]],
    ] as [number, RGB][]) {
      b.mat(L.PLAIN, c);
      b.rod(x + k, 2.32, RZ[0], x + k, 2.32, RZ[1], 0.05, 7);
      b.rod(x + k, 2.32, RZ[0], x + k * 2 + (MAP.x - x) * 0.25, 2.86, -d + 0.1, 0.05, 7);
    }
  }
  /* the wall map in its frame, with a thick cable coming down to it */
  b.mat(L.WOOD, [104, 78, 54]);
  const X0 = MAP.x - MAP.w - 0.07,
    X1 = MAP.x + MAP.w + 0.07,
    Y0 = MAP.y - MAP.h - 0.07,
    Y1 = MAP.y + MAP.h + 0.07;
  b.box(X0, Y0, -d, X1, Y0 + 0.07, -d + 0.1);
  b.box(X0, Y1 - 0.07, -d, X1, Y1, -d + 0.1);
  b.box(X0, Y0, -d, X0 + 0.07, Y1, -d + 0.1);
  b.box(X1 - 0.07, Y0, -d, X1, Y1, -d + 0.1);
  b.mat(L.METAL, [110, 112, 108]);
  b.box(X0, 0.5, -d, X1, Y0 - 0.02, -d + 0.22);
  for (let i = 0; i < 12; i++) {
    b.mat(L.PLAIN, [34, 32, 30]);
    b.cyl(MAP.x + (i - 5.5) * 0.22, Y0 - 0.02, -d + 0.13, 0.025, 0.02, 8);
  }
  /* the typing machine on its table */
  const px = 5.45,
    pz = 2.6;
  b.mat(L.WOOD, [122, 92, 64]);
  b.box(px - 0.4, 0.7, pz - 0.5, px + 0.4, 0.75, pz + 0.5);
  for (const s of [-0.45, 0.41]) for (const e of [-0.36, 0.3]) b.box(px + e, 0, pz + s, px + e + 0.05, 0.7, pz + s + 0.05);
  b.mat(L.PLAIN, [158, 152, 132]);
  b.box(px - 0.22, 0.75, pz - 0.3, px + 0.24, 0.98, pz + 0.3);
  b.box(px - 0.02, 0.98, pz - 0.3, px + 0.24, 1.12, pz + 0.3);
  b.box(px - 0.36, 0.75, pz - 0.27, px - 0.22, 0.82, pz + 0.27);
  b.mat(L.PLAIN, [226, 220, 204]);
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 9; k++)
      b.box(px - 0.35 + r * 0.042, 0.82, pz - 0.23 + k * 0.052, px - 0.35 + r * 0.042 + 0.028, 0.832, pz - 0.23 + k * 0.052 + 0.034, 63);
  b.push()
    .move(px + 0.05, 1.14, pz - 0.24)
    .rx(Math.PI / 2);
  b.lathe(0, 0, 0, [0, 0, 0.055, 0, 0.055, 0.48, 0, 0.48], 12);
  b.pop();
  b.quad(px - 0.04, 1.12, pz + 0.21, px - 0.04, 1.12, pz - 0.21, px + 0.02, 1.42, pz - 0.21, px + 0.02, 1.42, pz + 0.21);
  /* a chair */ b.mat(L.WOOD, [112, 84, 58]);
  b.box(4.2, 0.42, -2.6, 4.6, 0.46, -2.2);
  for (const x of [4.2, 4.55]) for (const z of [-2.6, -2.25]) b.box(x, 0, z, x + 0.05, x < 4.3 ? 0.9 : 0.42, z + 0.05);
  b.box(4.2, 0.66, -2.6, 4.24, 0.9, -2.2);
  return b.take()!;
}
