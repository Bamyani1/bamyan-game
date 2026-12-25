import * as THREE from 'three';
import type { Game, V3 } from '../core/types';
import type { Pair } from '../core/read';
import { GUNS } from './guns';
import { sandbags } from '../game/sangar/props';
import { combat } from './index';
import { MADE } from './stuff';
import type { Blow, Fighter, GunId, Hit, Struck, Zone } from './types';
/** The shooting range in the title menu; `?qa&range` in the address opens it at once, `range=ak,m24` with some of the guns only. Wooden men stand 8 to 120 m away, fall when they are hit enough and get up again; two of them are pulled to and fro. */
const X = -973, Z = -373, YAW = (3 * Math.PI) / 4, _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** [metres ahead, metres to his right, metres it is pulled, metres a second] */ const ROW: [number, number, number?, number?][] = [[8, -3], [12, 2.5], [18, -5], [25, 0], [25, 7, 5, 1.6], [40, -9], [40, 5], [55, -2, 9, 3.2], [60, 11], [90, -6], [120, 3]];
/** [half width, from, to] of the board, from the feet up */ const PARTS: [Zone, number, number, number][] = [['head', 0.12, 1.5, 1.78], ['chest', 0.23, 1.08, 1.46], ['belly', 0.19, 0.82, 1.08], ['leg', 0.17, 0.05, 0.82]];
const shape = () => { const s = new THREE.Shape([[-0.15, 0], [0.15, 0], [0.18, 0.5], [0.19, 0.95], [0.21, 1.1], [0.25, 1.36], [0.2, 1.45], [0.07, 1.49], [0.08, 1.52]].map(([x, y]) => new THREE.Vector2(x, y))); s.absarc(0, 1.64, 0.13, -0.95, Math.PI + 0.95, false); s.lineTo(-0.07, 1.49); s.lineTo(-0.2, 1.45); s.lineTo(-0.25, 1.36); s.lineTo(-0.21, 1.1); s.lineTo(-0.19, 0.95); s.lineTo(-0.18, 0.5); return s; };
class Board implements Fighter {
  side = 'them' as const; readonly stuff = 'wood' as const; position = new THREE.Vector3(); velocity = new THREE.Vector3(); crouching = false; lit = 1; safe = 0; health = 100; private down = 0; private lean = 0; private t = Math.random() * 9; readonly o = new THREE.Group();
  constructor(readonly id: string, private home: V3, readonly yaw: number, private pull: number, private pace: number, board: THREE.Mesh) { this.o.add(board); this.o.rotation.set(0, yaw, 0, 'YXZ'); this.position.copy(home); }
  get alive() { return this.down <= 0; } eyes(o: V3) { return o.copy(this.position).setY(this.position.y + 1.64); } chest(o: V3) { return o.copy(this.position).setY(this.position.y + 1.27); }
  meet(o: V3, d: V3, max: number): Hit | null { const n = _a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), v = n.dot(d); if (Math.abs(v) < 0.05) return null; const t = _b.copy(this.position).sub(o).dot(n) / v; if (t < 0 || t > max) return null; _b.copy(o).addScaledVector(d, t).sub(this.position); const x = Math.abs(_b.x * n.z - _b.z * n.x), p = PARTS.find(([, w, a, b]) => x < w && _b.y > a && _b.y < b); return p ? { dist: t, zone: p[0], bone: '' } : null; }
  take(b: Blow): Struck { this.health -= b.damage; this.lean += 0.05 * b.power; if (this.health > 0) return 'hurt'; this.down = 2.4; return 'down'; }
  step(dt: number) { this.down -= dt; if (this.down > 0) this.health = 100; const to = this.down > 0 ? 1.5 : 0; this.lean += (to - this.lean) * (1 - Math.exp(-(to ? 11 : 5) * dt)); if (this.pull && this.down <= 0) { const w = this.pace / this.pull; this.t += dt; const s = Math.sin(this.t * w) * this.pull; this.velocity.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(Math.cos(this.t * w) * this.pace); this.position.copy(this.home).addScaledVector(_a.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), s); } else this.velocity.set(0, 0, 0); this.o.position.copy(this.position); this.o.rotation.x = -this.lean; }
}
const HELP: [Pair, Pair][] = [
  [['Shooting range', 'میدان انداخت'], ['{RightClick} to aim, {Click} to shoot, {R} to load.', 'با {RightClick} نشان بگیر، با {Click} فیر کن، با {R} تفنگ را پر کن.']],
  [['All the guns are yours', 'تمام تفنگ‌ها از تو است'], ['{NextGun} brings the next one. {V} while you aim: through the sights.', 'با {NextGun} تفنگ بعدی را بگیر. وقتی نشان می‌گیری، {V} دید را به نشانگاه می‌برد.']],
];
const AIR: [Pair, Pair] = [['Through the scope', 'از دوربین تفنگ'], ['Keep {Shift} pressed to hold your breath, then it stands still.', '{Shift} را بگیر و نفست را نگاه کن، باز آرام می‌ماند.']];
/** Opens it and gives back what closes it. */
export async function range(g: Game, only?: string) {
  const w = combat(g), at = (d: number, r: number) => { const x = X + Math.sin(YAW) * d - Math.cos(YAW) * r, z = Z + Math.cos(YAW) * d + Math.sin(YAW) * r; return new THREE.Vector3(x, g.world.heightAt(x, z), z); };
  /* something to shoot from behind: a low wall and the end of a high one */ const bags: THREE.Object3D[] = [], solid = [[3.2, 3, 0], [2.4, -3.6, 0], [2.4, -3.6, 0.88]].map(([d, r, up]) => { const o = sandbags(6), p = at(d, r); o.position.copy(p).setY(p.y + up); o.rotation.y = YAW; o.castShadow = o.receiveShadow = true; g.engine.adopt(o); g.scene.add(o); bags.push(o); const c = g.physics.staticBox(p.x, p.y + up + 0.44, p.z, 1.5, 0.46, 0.2, YAW); MADE.set(c.handle, 'earth'); return c; });
  /* nobody walks in between */ g.npcs.setAmbient(0); g.player.teleport(X, Z, YAW); (g.player.camera as unknown as { reset(y: number): void }).reset(YAW); const geo = new THREE.ExtrudeGeometry(shape(), { depth: 0.03, bevelEnabled: false }), mat = new THREE.MeshStandardMaterial({ color: 0xe0cda6, roughness: 0.9 }), boards = ROW.map(([d, r, pull = 0, pace = 0], i) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; const b = new Board('board' + i, at(d, r), YAW + Math.PI, pull, pace, m); g.engine.adopt(b.o); g.scene.add(b.o); w.fighters.add(b); return b; });
  let told = false, t = 0; const step = (dt: number) => { for (const b of boards) b.step(dt); /* the keys have their names once a gun is in his hands */ if (w.guns.on && t < 1 && (t += dt) >= 1) for (const h of HELP) g.ui.toast(...h); if (!told && w.guns.glass > 0.5) { told = true; g.ui.toast(...AIR); } for (const q of w.guns.own) q.spare = Math.max(q.spare, q.gun.mag * 3); }; w.also.add(step); g.audio.prepare?.('guns');
  let open = true; const ids = (only ? only.split(',') : Object.keys(GUNS).filter((k) => k !== 'dshk')) as GunId[], end = () => { open = false; w.also.delete(step); for (const b of boards) { w.fighters.remove(b); b.o.removeFromParent(); } for (const o of bags) o.removeFromParent(); for (const c of solid) { MADE.delete(c.handle); g.physics.world.removeCollider(c, false); } geo.dispose(); mat.dispose(); w.clear(); };
  void (async () => { for (const id of ids) if (GUNS[id] && open) await w.guns.give(id, { draw: id === ids[0] }); if (!open) w.guns.clear(); })(); return end;
}
