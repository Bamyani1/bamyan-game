import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Soul } from './ambient';
import { Hands } from '../game/life/hands';
import { mesh, naanGeo, naanMat } from '../game/life/things';
import { bite } from './folk';
/** People who eat together round a cloth on the ground. At most two such places at a time, so they cost next to nothing. */
interface Table { o: THREE.Group; who: Set<Soul>; t: number }
export class Meals {
  list: Table[] = []; private cloth: THREE.Mesh; private tea: THREE.Object3D | null = null;
  constructor(private g: Game) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#a8453a'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#e2cfa4'; x.lineWidth = 7; x.strokeRect(14, 14, 228, 228); x.lineWidth = 2; x.strokeRect(28, 28, 200, 200); for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { x.fillStyle = (i + k) % 2 ? '#d9b86a' : '#3e5f58'; x.save(); x.translate(46 + i * 20.5, 46 + k * 20.5); x.rotate(0.785); x.fillRect(-3.4, -3.4, 6.8, 6.8); x.restore(); } for (let i = 0; i < 256; i += 2) { x.fillStyle = `rgba(0,0,0,${0.04 + (i % 6) * 0.012})`; x.fillRect(i, 0, 1, 256); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const q = new THREE.PlaneGeometry(1, 1, 14, 14).rotateX(-Math.PI / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.012 + 0.006 * Math.sin(p.getX(i) * 15) * Math.cos(p.getZ(i) * 12)); q.computeVertexNormals(); this.cloth = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); this.cloth.receiveShadow = true;
    void g.assets?.instance?.('props/tea_set.glb').then((m) => { this.tea = m; });
  }
  kit() { return [this.cloth.clone()]; }
  get room() { return this.list.length < 2; }
  /** Lays the cloth; the guests are added with `sit`. */
  lay(x: number, z: number, yaw: number) { const o = new THREE.Group(); o.position.set(x, this.g.world.floorAt(x, z), z); o.rotation.y = yaw; o.add(this.cloth.clone()); for (const [a, b, r] of [[-0.24, 0.1, 0.4], [-0.2, -0.16, 1.9], [0.22, -0.2, 2.8]]) { const n = mesh(naanGeo(), naanMat(), a, 0.035, b, o); n.rotation.y = r; n.scale.setScalar(0.85); n.castShadow = false; } if (this.tea) { const t = this.tea.clone(); t.position.set(0.14, 0.02, 0.14); o.add(t); } this.g.scene.add(o); this.g.engine.adopt(o); const T: Table = { o, who: new Set(), t: 0 }; this.list.push(T); return T; }
  sit(T: Table, s: Soul) { T.who.add(s); this.eat(s, T.o.position); }
  /** Eats where he sits. */
  eat(s: Soul, at: THREE.Vector3 | null) { const h = new Hands(); let t = Math.random() * 3; if (at) s.p.look = at; s.p.act = (r, dt) => { t += dt; if (!s.p.sat) return; if (t % 17 < 12) bite(r, h, t, null, true); h.apply(r, dt); }; }
  leave(s: Soul) { for (const T of this.list) if (T.who.delete(s) && !T.who.size) this.away(T); }
  /** Everybody has eaten. */
  done(s: Soul) { this.leave(s); s.p.act = null; s.p.look = null; }
  private away(T: Table) { T.o.removeFromParent(); this.list.splice(this.list.indexOf(T), 1); }
  clear() { for (const T of [...this.list]) this.away(T); }
  /** After the meal they get up and go their way. */
  update(dt: number) { for (const T of [...this.list]) if ((T.t += dt) > 110) for (const s of [...T.who]) { this.done(s); (this.g.npcs as unknown as { ambient: { folk: { stroll(s: Soul): void } } }).ambient.folk.stroll(s); } }
}
