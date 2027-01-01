import * as THREE from 'three';
import type { Run } from './run';
import { twoFaced, white } from '../core/plain';
import type { Game, Npc, PlayerApi } from '../core/types';
import type { Rig } from '../actors/rig';
/** Used until the module that owns an anchor has published it. */
const FALL: Record<string, [number, number, number?]> = {
  home: [-470, -612, 2.6],
  home_bike: [-476, -622, 1.5],
  teahouse_door: [60, -224, 0],
  tea_seat_player: [62, -228, 0],
  tea_seat_uncle: [64, -228, -1.5],
  depot: [690, -262, 0],
  potato_field: [-292, -470, 0],
  sack_1: [-296, -474],
  sack_2: [-298, -472],
  sack_3: [-300, -475],
  sack_4: [-294, -477],
  sack_5: [-297, -478],
  sack_6: [-301, -478],
  hilux_spot: [-312, -462, 2.8],
  garage: [751, -276],
  police_post: [600, -262],
  big_base: [-985, -655, 2.6],
  big_stairs: [-978, -676, 0],
  big_head: [-1000, -690, 0],
  dig_site: [-1004, -688, 0],
  evidence_1: [-1007, -690],
  evidence_2: [-1003, -692],
  evidence_3: [-998, -688],
  projector: [-985, -620],
  crowd_centre: [-990, -630, 3.6],
  small_base: [-217, -925],
  race_start: [-916, -565, 1.6],
  office: [-287.6, 113, 0.9],
  upper_village: [-1371, -1772, 3.4],
  ghol_parking: [736, 745, 1],
  ghol_gate: [752, 716, 2.6],
  ghol_yard: [800, 655, 2.6],
  ghol_top: [880, 566, 2.6],
  relic_spot: [886, 560, 0],
  ghol_guard_1: [765, 700, 2],
  ghol_guard_2: [786, 668, 3],
  ghol_guard_3: [815, 640, 2],
  ghol_guard_4: [838, 610, 3],
  ghol_guard_5: [860, 588, 3.6],
  ghol_guard_6: [874, 578, 4],
};
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
export type At = string | readonly [x: number, z: number];
export const spot = (g: Game, n: At): Spot => {
  const a = typeof n === 'string' && g.world.anchors.get(n);
  if (a) return a;
  if (typeof n === 'string' && !FALL[n]) console.error('no such place: ' + n);
  const [x, z, yaw = 0] = (typeof n === 'string' ? FALL[n] : n) ?? [0, 0];
  return { x, z, y: g.world.heightAt(x, z), yaw: yaw ?? 0 };
};
export const vec = (s: { x: number; y: number; z: number }) => new THREE.Vector3(s.x, s.y, s.z);
/** Nearest wide road to a point, with the road's direction. */
export function onRoad(g: Game, x: number, z: number, minW = 0, max = 260, y?: number): Spot {
  const r = g.world.nearestRoad(x, z, max, minW, y);
  if (!r) return { x, z, y: g.world.heightAt(x, z), yaw: 0 };
  const p = r.road.p,
    k = r.k,
    a = Math.max(0, k - 3),
    b = Math.min(p.length - 3, k + 3);
  return { x: p[k], y: p[k + 1], z: p[k + 2], yaw: Math.atan2(p[b] - p[a], p[b + 2] - p[a + 2]) };
}
/** In front of the tea house, where Jan Mohsen comes back to the world: at the roadside, looking down the bazaar. */
export function outside(g: Game): Spot {
  const d = spot(g, 'teahouse_door'),
    yaw = d.yaw + Math.PI - 1.25,
    x = d.x - Math.sin(d.yaw) * 4.1 - Math.sin(yaw) * 2,
    z = d.z - Math.cos(d.yaw) * 4.1 - Math.cos(yaw) * 2;
  return { x, z, y: g.world.heightAt(x, z), yaw };
}
/** Joins road routes through a list of points. */
export function via(g: Game, pts: [number, number][]) {
  const o: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(pts[i][0], g.world.heightAt(...pts[i]), pts[i][1]),
      b = new THREE.Vector3(pts[i + 1][0], g.world.heightAt(...pts[i + 1]), pts[i + 1][1]);
    const r = g.vehicles.route(a, b) as unknown;
    o.push(...(Array.isArray(r) && r.length > 1 ? (r as [number, number][]) : [pts[i], pts[i + 1]]));
  }
  return o.filter((p, i) => !i || Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > 1);
}
/** Moves a point out of buildings and blocked circles. */
export function freeSpot(g: Game, x: number, z: number, pad = 1.2) {
  const near = g.world.buildings.filter((b) => Math.abs(b.p[0] - x) < 90 && Math.abs(b.p[1] - z) < 90);
  const bad = (X: number, Z: number) =>
    near.some((b) => {
      let inn = false,
        d = 1e9;
      const p = b.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ax = p[j],
          az = p[j + 1],
          bx = p[i],
          bz = p[i + 1];
        if (az > Z !== bz > Z && X < ((bx - ax) * (Z - az)) / (bz - az) + ax) inn = !inn;
        const t = Math.max(0, Math.min(1, ((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / Math.max(0.01, (bx - ax) ** 2 + (bz - az) ** 2)));
        d = Math.min(d, Math.hypot(ax + (bx - ax) * t - X, az + (bz - az) * t - Z));
      }
      return inn || d < pad;
    });
  for (let r = 0; r < 50; r += 1.5)
    for (let a = 0; a < (r ? 10 : 1); a++) {
      const X = x + Math.cos(a * 0.628 + r) * r,
        Z = z + Math.sin(a * 0.628 + r) * r;
      if (!bad(X, Z) && g.world.wetAt(X, Z) < 0.5 && g.world.slopeAt(X, Z) < 0.7) return { x: X, z: Z };
    }
  return { x, z };
}
const noise = (s: number) => {
  const q = Math.sin(s * 91.7) * 4375.5;
  return q - Math.floor(q);
};
function tex(w: number, h: number, f: (x: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let sackG: THREE.BufferGeometry | undefined, sackM: THREE.MeshStandardMaterial | undefined;
/** Full jute sack, tied at the neck, 0.78 m long and lying on its side along z. */
export function sack() {
  if (!sackG) {
    const g = new THREE.SphereGeometry(1, 28, 20);
    const p = g.attributes.position,
      v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const q = (e: number, k: number) => Math.sign(e) * Math.abs(e) ** k;
      let x = q(v.x, 0.72) * 0.235,
        y = q(v.y, 0.72) * 0.155,
        z = q(v.z, 0.6) * 0.39;
      const lump = Math.sin(x * 34 + z * 21) * Math.cos(z * 27 - y * 30) * 0.011;
      const l = 1 + lump / 0.2;
      x *= l;
      y *= l;
      const neck = THREE.MathUtils.smoothstep(z, 0.3, 0.37);
      x *= 1 - neck * 0.72;
      y *= 1 - neck * 0.6;
      if (neck > 0) z += neck * 0.07;
      if (y < -0.11) y = -0.11 - (y + 0.11) * 0.2;
      p.setXYZ(i, x, y + 0.12, z);
    }
    g.computeVertexNormals();
    sackG = g;
    const map = tex(256, 256, (x) => {
      x.fillStyle = '#a98b5c';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 4)
        for (let j = 0; j < 256; j += 4) {
          const l = ((i + j) / 4) & 1 ? 1 : 0.8;
          const n = l * (0.82 + noise(i * 3.1 + j * 7.7) * 0.32);
          x.fillStyle = `rgb(${168 * n},${137 * n},${91 * n})`;
          x.fillRect(i, j, 3.4, 3.4);
        }
      x.fillStyle = 'rgba(70,46,24,.28)';
      for (let i = 0; i < 26; i++) {
        x.beginPath();
        x.ellipse(noise(i) * 256, noise(i + 40) * 256, 8 + noise(i + 9) * 26, 5 + noise(i + 5) * 14, noise(i) * 3, 0, 7);
        x.fill();
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 1.5);
    sackM = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, roughness: 0.97 });
  }
  const m = new THREE.Mesh(sackG, sackM);
  m.castShadow = m.receiveShadow = true;
  return m;
}
let relicG: THREE.BufferGeometry | undefined, relicM: THREE.Material[] | undefined;
/** The relic: a palm-wide piece of painted wall plaster, a hand holding a lamp. */
export function relic() {
  if (!relicG) {
    const s = new THREE.Shape();
    const pts = [
      [-0.13, -0.15],
      [-0.03, -0.17],
      [0.09, -0.15],
      [0.14, -0.05],
      [0.11, 0.06],
      [0.13, 0.14],
      [0.02, 0.17],
      [-0.07, 0.15],
      [-0.14, 0.07],
      [-0.12, -0.03],
    ];
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    relicG = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).translate(
      0,
      0.17,
      0,
    );
    const map = tex(512, 512, (x) => {
      x.fillStyle = '#27488a';
      x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 900; i++) {
        x.fillStyle = `rgba(${noise(i) > 0.5 ? '214,196,160' : '14,26,58'},${noise(i + 3) * 0.16})`;
        x.fillRect(noise(i * 1.3) * 512, noise(i * 2.7) * 512, 3 + noise(i + 8) * 22, 2 + noise(i + 4) * 9);
      }
      x.strokeStyle = '#7c2f22';
      x.lineWidth = 7;
      x.fillStyle = '#d9b184';
      x.beginPath();
      x.moveTo(150, 420);
      x.bezierCurveTo(170, 330, 200, 300, 214, 268);
      x.bezierCurveTo(236, 238, 290, 236, 330, 256);
      x.bezierCurveTo(352, 270, 340, 292, 316, 292);
      x.bezierCurveTo(300, 330, 262, 360, 238, 450);
      x.closePath();
      x.fill();
      x.stroke();
      x.fillStyle = '#c98a2c';
      x.beginPath();
      x.ellipse(276, 240, 66, 24, 0, 0, Math.PI);
      x.fill();
      x.stroke();
      const f = x.createRadialGradient(276, 176, 4, 276, 180, 110);
      f.addColorStop(0, 'rgba(255,226,150,.95)');
      f.addColorStop(1, 'rgba(255,190,90,0)');
      x.fillStyle = f;
      x.fillRect(130, 40, 300, 260);
      x.fillStyle = '#f2d488';
      x.beginPath();
      x.moveTo(276, 116);
      x.quadraticCurveTo(312, 200, 276, 236);
      x.quadraticCurveTo(240, 200, 276, 116);
      x.fill();
      x.stroke();
      x.strokeStyle = 'rgba(40,24,14,.55)';
      x.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        x.beginPath();
        let a = noise(i) * 512,
          b = noise(i + 20) * 512;
        x.moveTo(a, b);
        for (let k = 0; k < 6; k++) x.lineTo((a += (noise(i * 7 + k) - 0.5) * 90), (b += (noise(i * 5 + k) - 0.5) * 90));
        x.stroke();
      }
    });
    map.repeat.set(1 / 0.34, 1 / 0.38);
    map.offset.set(0.5, 0.5); /* the outline runs from -0.17 to 0.17 */
    relicM = [
      new THREE.MeshStandardMaterial({ map, roughness: 0.86, bumpMap: map, bumpScale: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xb79c74, roughness: 1 }),
    ];
  }
  const m = new THREE.Mesh(relicG, relicM);
  m.castShadow = true;
  return m;
}
let lampParts: { g: THREE.BufferGeometry; m: THREE.Material }[] | undefined, halo: THREE.SpriteMaterial | undefined;
/** Hurricane lamp with a warm glow; no light source, so shaders stay as they are. */
export function lamp(near = false) {
  if (!lampParts) {
    const iron = new THREE.MeshStandardMaterial({ color: 0x3a3f42, metalness: 0.7, roughness: 0.55 }),
      glass = new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff9a3c, emissiveIntensity: 6, roughness: 0.3 });
    const L = (pts: number[][]) =>
      new THREE.LatheGeometry(
        pts.map(([a, b]) => new THREE.Vector2(a, b)),
        16,
      );
    /* the wire begins under the lid on both sides */ const side = [
        [0.036, 0.222],
        [0.062, 0.236],
        [0.076, 0.275],
        [0.054, 0.324],
      ],
      wire = [...side, [0, 0.345], ...side.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => new THREE.Vector3(x, y, 0)),
      handle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 36, 0.004, 6);
    lampParts = [
      {
        g: L([
          [0, 0],
          [0.075, 0],
          [0.08, 0.045],
          [0.04, 0.07],
          [0.03, 0.085],
        ]),
        m: iron,
      },
      {
        g: L([
          [0.03, 0.085],
          [0.052, 0.12],
          [0.05, 0.16],
          [0.032, 0.205],
        ]),
        m: glass,
      },
      {
        g: L([
          [0.034, 0.205],
          [0.04, 0.215],
          [0.03, 0.25],
          [0, 0.262],
        ]),
        m: iron,
      },
      { g: handle, m: iron },
    ];
    halo = new THREE.SpriteMaterial({
      map: tex(128, 128, (x) => {
        const r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (let i = 0; i <= 16; i++) {
          const f = i / 16;
          r.addColorStop(f, `rgba(255,${Math.round(196 - 70 * f)},${Math.round(110 - 65 * f)},${(0.6 * (1 - f) ** 5).toFixed(4)})`);
        }
        x.fillStyle = r;
        x.fillRect(0, 0, 128, 128);
      }),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    });
  }
  const o = new THREE.Group();
  for (const p of lampParts) o.add(new THREE.Mesh(p.g, p.m));
  let h = halo!;
  if (near) {
    h = h.clone();
    /* it counts as new, or the engine leaves it out and it needs a shader that nobody prepared */ h.userData = {};
  }
  const s = new THREE.Sprite(h);
  s.scale.setScalar(1.6);
  s.position.y = 0.17;
  o.add(s);
  return o;
}
let phG: THREE.BufferGeometry | undefined, phM: THREE.Material | undefined;
/** Jan Mohsen's phone, upright, screen towards +x. */
export function phone() {
  if (!phG) {
    phG = new THREE.BoxGeometry(0.01, 0.145, 0.07);
    phM = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.28, metalness: 0.2 });
  }
  const m = new THREE.Mesh(phG, phM);
  m.castShadow = true;
  return m;
}
const _h = new THREE.Vector3(),
  _r = new THREE.Vector3(),
  /** the elbow of a hand at the mouth */ LOW = new THREE.Vector3(-0.42, -0.9, 0.05).normalize(),
  /** and at the ear */ EAR = new THREE.Vector3(-0.45, -0.65, 0.6).normalize();
const soft = (k: number) => k * k * (3 - 2 * k);
type Posed = {
  root: THREE.Object3D;
  pose?: ((r: Rig, dt: number) => void) | null;
  posed?: ((r: Rig) => void) | null;
  act?: ((r: Rig, dt: number) => void) | null;
};
/** Something small in the right hand: a phone that goes to the ear, or a glass that waits in the lap and goes to the mouth. */
export class Raise {
  private k = 0;
  private left = 0;
  private used = false;
  private steer;
  private hero: boolean;
  constructor(
    private who: Posed,
    private o: THREE.Object3D,
    private glass = false,
  ) {
    this.hero = 'posed' in who;
    who.root.add(o);
    o.visible = glass;
    this.steer = (r: Rig, dt: number) => {
      this.hand(r, dt);
      if (!this.hero) this.lay(r);
    };
    if (this.hero) {
      who.pose = this.steer;
      who.posed = (r) => this.lay(r);
    } else who.act = this.steer;
  }
  /** Up for so many seconds; `now` on a cut, when the hand is there already. */
  up(secs = 1e9, now = false) {
    this.used = true;
    this.left = secs;
    if (now) this.k = 1;
  }
  down() {
    this.left = 0;
  }
  private hand(r: Rig, dt: number) {
    this.left -= dt;
    this.k = Math.max(0, Math.min(1, this.k + (this.left > 0 ? dt : -dt) / 0.75));
    const k = soft(this.k),
      p = r.palms[1];
    if (!this.glass && this.used && this.k === 0) return this.end();
    /* the handlebars want this hand next */ r.local('Head', _h);
    p.dir = 1;
    if (this.glass) {
      p.w = 1;
      p.p.set(_h.x - 0.13, _h.y - 0.42, _h.z + 0.27).lerp(_r.set(_h.x - 0.04, _h.y - 0.02, _h.z + 0.14), k);
      p.f.set(0.6, -0.1, 0.75 - 0.4 * k).normalize();
      p.n.set(0.65, 0, -0.5).normalize();
      p.grip = 0.55;
      p.elbow = LOW;
    } else {
      /* by way of his pocket, up and down: straight from the swing of a run the arm would fly out */ const up = soft(Math.max(0, this.k - 0.4) / 0.6);
      p.w = soft(Math.min(1, this.k / 0.4));
      /* the fingers point up and back, so that the wrist is before the shoulder and not on it */ p.p
        .set(_h.x - 0.17, _h.y - 0.56, _h.z + 0.14)
        .lerp(_r.set(_h.x - 0.115, _h.y + 0.02, _h.z + 0.06), up);
      p.f.set(0.35 - 0.23 * up, -0.15 + 0.87 * up, 0.9 - 1.5 * up).normalize();
      p.n.set(1, 0, 0.1).normalize();
      p.grip = 0.5;
      r.elbows = 0.95 * p.w;
      /* down, not out to the side; it doesn't follow the swing of a run */ p.elbow = EAR;
    }
  }
  private lay(r: Rig) {
    r.palm(1, this.o.position);
    if (this.glass) this.o.rotation.x = -0.8 * soft(Math.max(0, this.k * 2 - 1));
    else {
      this.o.visible = this.k > 0.3;
      this.o.position.x += 0.012;
      this.o.rotation.set(-0.35, 0, 0.06);
    }
  }
  /** Empty hand, back to the clip. */
  end() {
    this.o.removeFromParent();
    const w = this.who;
    if (this.hero) {
      if (w.pose === this.steer) {
        w.pose = w.posed = null;
        const r = (w as unknown as { rig: Rig | null }).rig;
        if (r) {
          r.palms[1].w = r.elbows = 0;
          r.palms[1].elbow = undefined;
        }
      }
    } else if (w.act === this.steer) w.act = null;
  }
}
export const raise = (who: PlayerApi | Npc, o: THREE.Object3D, glass = false) => new Raise(who as unknown as Posed, o, glass);
/** Turquoise-glazed sherd for the free-roam hunt. */
let shG: THREE.BufferGeometry | undefined, shM: THREE.MeshStandardMaterial | undefined;
export function sherd() {
  if (!shG) {
    shG = twoFaced(new THREE.CylinderGeometry(0.16, 0.13, 0.17, 10, 1, true, 0, 1.5));
    shM = new THREE.MeshStandardMaterial({ color: 0x2f9d90, roughness: 0.18, metalness: 0.05, map: white(), emissive: 0x0d4a44, emissiveIntensity: 0.9 });
  }
  const m = new THREE.Mesh(shG, shM);
  m.rotation.set(1.25, 0, 0.3);
  m.castShadow = true;
  return m;
}
/** Waits until what is being said has been read: at least three seconds, at most `max`. */
export const heard = (m: Run, max: number) => {
  let t = 0;
  return m.until((dt) => (t += dt) > 3 && (t > max || !m.g.ui.talking));
};
