/** Shutters and night covers of the bazaar: two draws for the whole street, and nothing to do while no shop opens or closes. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import type RAPIER from '@dimforge/rapier3d-compat';
import { stepOf, type ShopAt } from './rooms/plan';
import { takenIn } from './material';
import { hoursOf, inHours, isClothes } from './hours';
export interface Front { i: number; /** its place in g.world.shops */ no: number; /** what hangs before it: 0 outside, 1 taken in */ n: number; u: ShopAt; hours: [number, number]; goods: number[][]; /** x of the free way in, null: nobody walks through */ way: number | null; /** 0 open, 1 shut */ k: number; to: number; /** the cover over the goods, 0..1 */ c: number; cto: number; /** a keeper moves it, so it does not move by itself */ held: boolean; /** seconds past its time */ late: number; col: RAPIER.Collider | null; yaw: number }
const SPEED = 1 / 3.2, SOLID_AT = 45, COVER_AT = 120, MAX_COVER = 260;
const canvas = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
/** Same dirt every time. */
const noise = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export class Fronts {
  list: Front[]; /** follows the clock; in missions every shop stands open */ free = false; private shutters: THREE.InstancedMesh; private covers: THREE.InstancedMesh; private moving = new Set<Front>(); private t = 0; private hour = -1; private covered = ''; private dirty = false;
  constructor(private g: Game, shops: ShopAt[]) {
    g.world.shopDark = (x, z) => this.dark(x, z); this.list = shops.map((u, no) => ({ u, no })).filter((q) => !isClothes(q.u)).map(({ u, no }, i) => ({ i, no, n: 0, u, hours: hoursOf(u), ...stepOf(u), k: 0, to: 0, c: 0, cto: 0, held: false, late: 0, col: null, yaw: Math.atan2(-u.az, u.ax) }));
    // slats of a roller shutter, half a metre high; measured from the lower edge, so that they move with it
    const slat = canvas(256, 128, (x) => { x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 6; i++) { const y = (i * 128) / 6, g = x.createLinearGradient(0, y, 0, y + 21.4); g.addColorStop(0, '#5c5c5c'); g.addColorStop(0.14, '#b8b8b8'); g.addColorStop(0.45, '#f2f2f2'); g.addColorStop(0.85, '#b4b4b4'); g.addColorStop(1, '#6a6a6a'); x.fillStyle = g; x.fillRect(0, y, 256, 21.4); } for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${noise(i) > 0.6 ? '120,84,54' : '196,176,146'},${0.05 + noise(i + 99) * 0.16})`; x.fillRect(noise(i + 7) * 256, noise(i + 31) * 128, 2 + noise(i + 3) * 26, 1 + noise(i + 5) * 9); } }); slat.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshStandardMaterial({ name: 'town_shutter', map: slat, bumpMap: slat, bumpScale: 2.2, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide }); sm.customProgramCacheKey = () => 'town_shutter';
    sm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSh;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_INSTANCING\n vSh=vec2(length(instanceMatrix[0].xyz)*(position.x+.5),length(instanceMatrix[1].xyz)*(position.y+1.)); vMapUv=vBumpMapUv=vSh*vec2(.7,2.)+vec2(instanceMatrix[3].x*.37,0.);\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSh;').replace('#include <color_fragment>', '#include <color_fragment>\n float bar=1.-smoothstep(.055,.065,vSh.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.22,.2),bar*.85); diffuseColor.rgb*=1.-.35*exp(-vSh.y*3.5);'); };
    const n = Math.max(1, this.list.length); this.shutters = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), sm, n); this.shutters.name = 'shutters'; const c = new THREE.Color(); this.list.forEach((f, i) => { this.shutters.setColorAt(i, c.setHex(f.u.col)); this.place(f); });
    // a tarpaulin over the goods: flat on top, falling in folds
    const cg = new THREE.PlaneGeometry(1, 1, 18, 12).rotateX(-Math.PI / 2), p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, ex = Math.max(0, (Math.abs(x) - 0.8) / 0.2), ez = Math.max(0, (Math.abs(z) - 0.68) / 0.32), e = Math.min(1, Math.max(ex, ez)), fold = 0.03 * Math.sin(x * 17 + z * 5) + 0.025 * Math.sin(z * 19 - x * 3), y = (1 - e ** 1.7) * (0.93 + 0.07 * Math.sin(x * 5.1) * Math.cos(z * 4.3) + fold * 0.6); p.setXYZ(i, (Math.min(0.86, Math.abs(x)) + 0.14 * ex + fold * e) * Math.sign(x) * 0.5, y, (Math.min(0.78, Math.abs(z)) + 0.2 * ez + fold * e) * Math.sign(z) * 0.5); } cg.computeVertexNormals();
    const cloth = canvas(256, 256, (x) => { x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 3) { x.fillStyle = `rgba(0,0,0,${0.05 + noise(i) * 0.1})`; x.fillRect(i, 0, 1, 256); x.fillRect(0, i, 256, 1); } for (let i = 0; i < 40; i++) { const a = noise(i + 1) * 256, b = noise(i + 60) * 256, r = 10 + noise(i + 9) * 46, q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, `rgba(150,124,92,${0.1 + noise(i + 5) * 0.28})`); q.addColorStop(1, 'rgba(150,124,92,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); } }); cloth.colorSpace = THREE.SRGBColorSpace; cloth.repeat.set(2, 1);
    this.covers = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ name: 'town_cover', map: cloth, bumpMap: cloth, bumpScale: 1, roughness: 0.88, side: THREE.DoubleSide }), MAX_COVER); this.covers.name = 'covers'; this.covers.castShadow = true; this.covers.setColorAt(0, c.set(1, 1, 1));
    for (const m of [this.shutters, this.covers]) { m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.scene.add(m); }
  }
  /** One of each, drawn once while loading. */
  kit() { const l = [this.shutters, this.covers].map((m) => { const o = new THREE.InstancedMesh(m.geometry, m.material, 1); o.setMatrixAt(0, _m.identity()); o.setColorAt(0, _c.set(1, 1, 1)); o.castShadow = m.castShadow; o.receiveShadow = true; return o; }); return l; }
  /** Shop frame to world. */
  at(u: ShopAt, x: number, z: number): [number, number] { return [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z]; }
  open(f: Front, t = this.g.sky.time) { return !this.free || inHours(f.hours, t); }
  /** Somebody stands in the shop or in its door. */
  private inside(f: Front) { const P = this.g.player.position; if (typeof P?.x !== 'number') return false; const u = f.u, dx = P.x - u.x, dz = P.z - u.z, a = dx * u.ax + dz * u.az, c = dz * u.ax - dx * u.az; return a > -0.4 && a < u.w + 0.4 && c > -u.d - 0.3 && c < 0.75; }
  /** Moves a front; `now` without being seen to move. */
  shut(f: Front, on: boolean, now = false) { f.to = on ? 1 : 0; if (now) { f.k = f.n = f.to; this.hung(f); this.cover(f, on, true); this.moving.delete(f); this.place(f); this.solid(f); } else { if (f.k !== f.to) this.g.audio?.play('shutter_roll', { pos: _p.set(f.u.x + (f.u.ax * f.u.w) / 2, f.u.fy + 1.8, f.u.z + (f.u.az * f.u.w) / 2), vol: 0.5 }); this.moving.add(f); } }
  cover(f: Front, on: boolean, now = false) { f.cto = on ? 1 : 0; if (now) f.c = f.cto; else this.moving.add(f); this.dirty = true; }
  /** What hangs in the opening goes in before the shutter comes down, and out again when it is up. */
  private hung(f: Front) { const o = f.no * 4, e = f.n * f.n * (3 - 2 * f.n), d = takenIn.image.data as Float32Array; d[o] = f.u.az * e; d[o + 1] = -f.u.ax * e; takenIn.needsUpdate = true; }
  /** Is the shop at this lamp shut? Its light is out then. */
  dark(x: number, z: number) { if (!this.shutters.visible) return false; for (const f of this.list) if (f.k > 0.5 && Math.abs(x - f.u.x) < 6 && Math.abs(z - f.u.z) < 6) { const [X, Z] = this.at(f.u, f.u.w / 2, 1.1); if (Math.hypot(X - x, Z - z) < 0.3) return true; } return false; }
  private place(f: Front) {
    const u = f.u, h = Math.max(0.001, u.oh * (0.04 + 0.96 * f.k)); _q.setFromAxisAngle(_u, f.yaw); const [x, z] = this.at(u, u.w / 2, 0.022); this.shutters.setMatrixAt(f.i, f.k < 0.004 ? _m.makeScale(0, 0, 0) : _m.compose(_p.set(x, u.fy + u.oh, z), _q, _s.set(u.w - 0.4, h, 1))); this.shutters.instanceMatrix.needsUpdate = true;
  }
  /** Solid only near the player, and only once it is most of the way down. */
  private solid(f: Front) { const P = this.g.player.position, want = f.k > 0.55 && typeof P?.x === 'number' && Math.hypot(P.x - f.u.x, P.z - f.u.z) < SOLID_AT; if (want === !!f.col) return; const w = this.g.physics; if (!want) { w.world.removeCollider(f.col!, false); f.col = null; return; } const [x, z] = this.at(f.u, f.u.w / 2, -0.02); f.col = w.staticBox(x, f.u.fy + f.u.oh / 2, z, f.u.w / 2 - 0.2, f.u.oh / 2, 0.06, f.yaw); }
  private drape() {
    const P = this.g.camera.position; let n = 0, key = ''; const c = _c; const l = this.list.filter((f) => f.c > 0.01 && f.goods.length && Math.hypot(f.u.x - P.x, f.u.z - P.z) < COVER_AT); for (const f of l) key += f.i + ':' + f.c.toFixed(2) + ' '; if (key === this.covered) return; this.covered = key;
    for (const f of l) for (const [k, b] of f.goods.entries()) { if (n >= MAX_COVER) break; const [x, z] = this.at(f.u, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2), r = (f.u.s * (31 + k * 7)) % 1; _q.setFromAxisAngle(_u, f.yaw); this.covers.setMatrixAt(n, _m.compose(_p.set(x, f.u.fy + 0.01, z), _q, _s.set(b[2] - b[0] + 0.24, (b[4] + 0.34) * (0.25 + 0.75 * f.c), b[3] - b[1] + 0.26))); this.covers.setColorAt(n, c.setHex(TARP[Math.floor(r * TARP.length)]).multiplyScalar(0.85 + r * 0.25)); n++; }
    this.covers.count = n; this.covers.visible = n > 0; this.covers.instanceMatrix.needsUpdate = true; if (this.covers.instanceColor) this.covers.instanceColor.needsUpdate = true;
  }
  /** Out of sight, or too far to notice. */
  private unseen(f: Front) { const c = this.g.camera, x = f.u.x + (f.u.ax * f.u.w) / 2 - c.position.x, z = f.u.z + (f.u.az * f.u.w) / 2 - c.position.z, d = Math.hypot(x, z); if (d > 70) return true; if (d < 9) return false; const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; return (-e[8] * x - e[10] * z) / (l * d) < 0.2; }
  /** The clock was turned on: every front is where it belongs, at once. */
  now() { this.t = 0; this.hour = -1; }
  update(dt: number) {
    for (const f of this.moving) { const a = f.k, s = dt * SPEED, n = f.n; if (f.to < f.k || f.n >= 1) f.k += Math.max(-s, Math.min(s, f.to - f.k)); const m = f.to >= 1 || f.k > 0.02 ? 1 : 0; f.n += Math.max(-dt, Math.min(dt, m - f.n)); if (f.n !== n) this.hung(f); f.c += Math.max(-dt, Math.min(dt, f.cto - f.c)); if (f.k !== a) { this.place(f); this.solid(f); } this.dirty = true; if (f.k === f.to && f.c === f.cto && (f.n === f.to || (f.to > 0 && f.to < 1))) this.moving.delete(f); } if (this.dirty) { this.dirty = false; this.drape(); }
    if ((this.t -= dt) > 0) return; const step = 0.4 - this.t; this.t = 0.4; const h = this.g.sky.time, jump = this.hour < 0 || Math.abs(h - this.hour) > 0.2; this.hour = h; let any = false;
    for (const f of this.list) {
      this.solid(f); const shut = !this.open(f, h); if (f.k > 0 || f.to > 0) any = true; if (f.held && !jump) continue; if (shut === (f.to === 1)) { f.late = 0; continue; } if (shut && this.inside(f)) continue; any = true;
      // with nobody there to do it, it happens where nobody looks, or after a while by the hand of somebody inside
      if (jump || this.unseen(f)) this.shut(f, shut, true); else if ((f.late += step) > 6 + ((f.u.s * 57) % 1) * 30) { this.shut(f, shut); this.cover(f, shut); f.late = 0; }
    }
    this.shutters.visible = any; this.shutters.count = any ? this.list.length : 0; this.drape();
  }
  /** All open, at once: a mission begins. */
  reset() { this.free = false; for (const f of this.list) { f.held = false; f.late = 0; if (f.k || f.to || f.c || f.n) this.shut(f, false, true); } this.hour = -1; }
}
const TARP = [0x35618c, 0x7d7458, 0x3f6b55, 0x8a8272, 0x5f6c78, 0x6d4f3a], _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _u = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
