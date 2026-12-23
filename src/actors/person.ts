import * as THREE from 'three';
import { G, SOLID } from '../core/physics';
import type { Game, NpcModel, NpcSpawn, Vehicle } from '../core/types';
import type { Nav } from './nav';
import { Rig, character, type PlayOpts } from './rig';
import { carAt, shared, strikeTime, velOf, rel, type FighterNpc } from './shared';
import { wrap } from './camera';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
const TINT = [0xffffff, 0xd6dfe8, 0xf4e2cc, 0xc4beb6, 0xe2ead8]; const variants = new Map<string, THREE.Material>();
/** Shared colour variants, so that the same coat does not walk past twice in a row. */
const vary = (m: THREE.Material, k: number) => { if (!k || /skin|face|head|hair|eye|beard|body/i.test(m.name)) return m; const id = m.uuid + k; let v = variants.get(id); if (!v) { v = m.clone(); v.userData = {}; (v as THREE.MeshStandardMaterial).color?.multiply(new THREE.Color(TINT[k])); variants.set(id, v); } return v; };
const faces = new Map<string, THREE.BufferGeometry>(), looks = new Map<string, THREE.Material>();
let crop: THREE.CanvasTexture | null = null;
/** Short cropped hair: fine strands with a little shine. */
const hairMap = () => { if (crop) return crop; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const a = Math.random() * 256, b = Math.random() * 256, g = 40 + Math.random() * 175; x.strokeStyle = `rgba(${g},${g},${g},.5)`; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (Math.random() - 0.5) * 5, b + 6 + Math.random() * 9); x.stroke(); } crop = new THREE.CanvasTexture(c); crop.wrapS = crop.wrapT = THREE.RepeatWrapping; crop.repeat.set(4, 4); crop.anisotropy = 4; return crop; };
/** Three boys from one model: 0 as built, 1 round face and short nose, 2 long narrow face, bigger ears, bare head with cropped hair. */
export function boyFace(r: Rig, k: number) {
  if (!k) return; for (const m of [...r.full, ...r.low]) {
    const mat = [m.material].flat()[0], nm = mat.name; if (/_head/.test(nm)) {
      const id = m.geometry.uuid + k; let g = faces.get(id); if (!g) {
        g = m.geometry.clone(); const p = (m.geometry.attributes.position as THREE.BufferAttribute), o = new Float32Array(p.count * 3); let t = -1, tz = -1e9, lo = 1e9, hi = -1e9; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); } for (let i = 0; i < p.count; i++) if (p.getY(i) > lo + (hi - lo) * 0.3 && p.getZ(i) > tz) { tz = p.getZ(i); t = i; } const ny = p.getY(t), nx = 0, u = (hi - lo) / 0.3; const b = (v: number, c: number, s: number) => Math.exp(-(((v - c * u) / (s * u)) ** 2));
        for (let i = 0; i < p.count; i++) { let x = p.getX(i) - nx, y = p.getY(i), z = p.getZ(i); const v = y - ny, front = Math.min(1, Math.max(0, (z - tz + 0.12 * u) / (0.08 * u))), nose = b(v, 0.005, 0.022) * b(x, 0, 0.02) * b(z - tz, 0, 0.028), jaw = b(v, -0.05, 0.035), cheek = b(v, -0.012, 0.035), ear = Math.min(1, Math.max(0, (Math.abs(x) / u - 0.062) / 0.012)) * b(v, 0.015, 0.035);
          if (k === 1) { x *= 1 + 0.1 * cheek + 0.09 * jaw * front; y += 0.011 * u * b(v, -0.08, 0.035) * front; z -= 0.007 * u * nose; x *= 1 + 0.18 * nose; } else { x *= 1 - 0.11 * jaw * front - 0.06 * cheek * front; y -= 0.012 * u * b(v, -0.08, 0.035) * front; z += 0.007 * u * nose + 0.005 * u * b(v, 0.045, 0.014) * front; x += Math.sign(x) * 0.008 * u * ear; }
          o[i * 3] = x + nx; o[i * 3 + 1] = y; o[i * 3 + 2] = z; }
        g.setAttribute('position', new THREE.BufferAttribute(o, 3)); g.computeBoundingSphere(); faces.set(id, g); }
      m.geometry = g; const q = mat.uuid + k; let v = looks.get(q); if (!v) { v = mat.clone(); v.userData = {}; (v as THREE.MeshStandardMaterial).color.multiply(new THREE.Color(k === 1 ? 0xffeadb : 0xd9c0aa)); looks.set(q, v); } m.material = v;
    } else if (k === 2 && /_cap/.test(nm)) { let v = looks.get('hair'); if (!v) { v = new THREE.MeshStandardMaterial({ name: 'boy_crop', color: 0x2a211b, map: hairMap(), bumpMap: hairMap(), bumpScale: 1.2, roughness: 0.72 }); looks.set('hair', v); } m.material = v; const id = m.geometry.uuid + 'h'; let g = faces.get(id); if (!g) { g = m.geometry.clone(); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()), h = g.boundingBox!.max.y - g.boundingBox!.min.y, p = g.attributes.position, o = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) - c.y + h * 0.5) / (h * 0.55))), s = 0.9 + 0.075 * t; o[i * 3] = c.x + (p.getX(i) - c.x) * s; o[i * 3 + 1] = p.getY(i) - 0.006; o[i * 3 + 2] = c.z + (p.getZ(i) - c.z) * s; } g.setAttribute('position', new THREE.BufferAttribute(o, 3)); g.computeVertexNormals(); faces.set(id, g); } m.geometry = g; }
  }
}
export interface Ctx { g: Game; nav: Nav; movers: Vehicle[]; frame: number; people: Person[]; turn: Person | null; turnT: number; panic(p: THREE.Vector3, r: number, from?: Person): void }
type Fight = 'idle' | 'chase' | 'circle' | 'close' | 'windup' | 'recover';
let serial = 0;

export class Person implements FighterNpc {
  id: string; name: string; model: NpcModel; root = new THREE.Group(); position = new THREE.Vector3(); yaw = 0; health: number; max: number; down = false; hostile = false; rig: Rig | null = null; story: boolean; ambient = false; gone = false;
  /** Same face and coat, same person: model and colour. */ who = ''; camD = 0; seed = Math.random(); private n = Math.floor(Math.random() * 60);
  // motion
  private vx = 0; private vz = 0; private kx = 0; private kz = 0; private vy = 0; private gy = 0; private speed = 0; private wantYaw: number | null = null; private face: THREE.Vector3 | null = null; private strafe = false; private detour = 0; private detourT = 0; private side = Math.random() < 0.5 ? 1 : -1; private wallN = new THREE.Vector3(); private wallD = 9; stuck = 0;
  /** steering target set by whoever is in charge this frame */ tx = 0; tz = 0; ts = 0;
  private path: [number, number][] = []; private goal: { x: number; z: number; run: boolean; stop: number; done: (ok: boolean) => void; tries: number; ghost: number } | null = null; private lead: THREE.Vector3 | null = null; private leadD = 2.2; private leadT = 0; private leadPath: [number, number][] = [];
  private stun = 0; private downT = 0; private fleeT = 0; private fx = 0; private fz = 0; private hop = 0; private hx = 0; private hz = 0; private aside = 0; private busy = false; private sat = false; private token = {}; private pendingAnim: [string, PlayOpts] | null = null; private lookP = 0; private lookYw = 0; look: THREE.Vector3 | null = null; private acc = 0; private lodT = 0;
  // fighting
  private o = { damage: 8, reach: 1.45, aggro: 14 }; private mode: Fight = 'idle'; private mt = 0; private cool = 1; private heavy = false; private hitAt = 0; private clip = 'punch_r'; private struckN = 0; private struckT = 0; private alert = false; private stance = false; private orbit = Math.random() < 0.5 ? 1 : -1;
  held: { o: THREE.Object3D; k: 'R_Hand' | 'both'; off: THREE.Matrix4 } | null = null; carry = 0; onArrive: (() => void) | null = null; /** Replaces the street brain while an activity directs this person. */ brain: ((dt: number) => void) | null = null; /** Activities steer the hands and back here. */ act: ((r: Rig, dt: number) => void) | null = null;
  constructor(private c: Ctx, o: NpcSpawn, tint = 0) {
    const g = c.g; this.id = o.id ?? `npc_${++serial}`; this.model = o.model; this.name = o.name ?? this.id; this.health = this.max = o.health ?? 100; this.story = !!o.story; this.yaw = o.yaw ?? 0; const y = o.y ?? g.world.floorAt(o.x, o.z); this.position.set(o.x, y, o.z); this.gy = y; this.root.position.copy(this.position); this.root.rotation.y = this.yaw; this.root.name = 'npc:' + this.id; g.scene.add(this.root); if (o.anim) void this.play(o.anim, { loop: true });
    void character(g, o.model).then(({ def, lib }) => { if (this.gone) return; const r = (this.rig = new Rig(def, lib, this.root)); const s = this.story ? 1 : 0.965 + this.seed * 0.07; this.root.scale.setScalar(s); if (tint) r.setMaterial((m) => vary(m, tint)); if (o.model === 'boy') boyFace(r, tint % 3); g.engine.adopt(this.root); r.onStep = () => { if (this.camD < 14) g.emit('footstep', { pos: this.position.clone(), surface: g.world.surfaceAt(this.position.x, this.position.z), run: this.speed > 2.4, player: false }); }; r.idle = this.seed < 0.4 && (!this.story || o.name === 'Villager') ? 'idle_look' : 'idle'; /* main characters hold still for their close-ups */ if (this.pendingAnim) { r.play(this.pendingAnim[0], { ...this.pendingAnim[1], fade: 0.01 }); this.pendingAnim = null; } this.lodT = 0; r.update(0); });
  }
  // ---- contract ----
  play(clip: string | null, o: { loop?: boolean; speed?: number; upper?: boolean } = {}): Promise<void> {
    if (!clip) { this.rig?.stop(); this.busy = this.sat = false; this.pendingAnim = null; return Promise.resolve(); } this.busy = !o.upper; this.sat = /sit|knock/.test(clip); if (!this.rig) { this.pendingAnim = [clip, o]; return Promise.resolve(); }
    const me = (this.token = {}); const loop = o.loop ?? this.rig.lib.get(clip).loop; return this.rig.play(clip, { ...o, fade: 0.3, fadeOut: 0.3 }).then(() => { if (!loop && this.token === me) this.busy = false; });
  }
  walkTo(x: number, z: number, o: { run?: boolean; stop?: number } = {}) { this.interrupt(); if (this.down || this.gone) return Promise.resolve(false); if (this.busy) this.play(null); this.lead = null; return new Promise<boolean>((done) => { this.goal = { x, z, run: !!o.run, stop: o.stop ?? 0.35, done, tries: 0, ghost: 0 }; this.path = this.c.nav.path(this.position.x, this.position.z, x, z, this.position.y); this.stuck = 0; }); }
  private interrupt() { const g = this.goal; this.goal = null; this.path = []; g?.done(false); }
  follow(t: THREE.Vector3 | null, dist = 2.2) { this.interrupt(); this.lead = t; this.leadD = dist; this.leadPath = []; if (t && this.busy) this.play(null); }
  faceTo(p: THREE.Vector3 | null) { this.face = p; }
  setHostile(on: boolean, o: { damage?: number; reach?: number; aggro?: number } = {}) { this.hostile = on && !this.down; Object.assign(this.o, Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))); this.mode = 'idle'; this.alert = false; this.cool = 0.6 + Math.random(); if (on) { this.interrupt(); this.lead = null; } else { this.freeTurn(); this.guard(false); } }
  flee(from: THREE.Vector3) { if (this.down || this.downT > 0) return; this.interrupt(); this.lead = null; if (this.busy) this.play(null); this.fleeT = 6 + Math.random() * 5; const a = Math.atan2(this.position.x - from.x, this.position.z - from.z) + (Math.random() - 0.5) * 0.9; this.fx = Math.sin(a); this.fz = Math.cos(a); }
  get fleeing() { return this.fleeT > 0; }
  hit(dmg: number, from: THREE.Vector3) { const v = carAt(this.c.g, from); if (v) this.crushed(v, dmg); else this.struck(dmg, from, dmg >= 20); }
  /** Friends of the story can be shoved but not beaten. */
  private get spared() { return this.story && !this.hostile && !this.model.startsWith('looter'); }
  remove() { if (this.gone) return; this.interrupt(); this.freeTurn(); this.gone = true; this.held?.o.removeFromParent(); this.rig?.dispose(); this.root.removeFromParent(); const l = this.c.people, i = l.indexOf(this); if (i >= 0) l.splice(i, 1); }

  // ---- being hit ----
  stagger(s: number) { this.freeTurn(); this.guard(false); this.stun = Math.max(this.stun, s); this.mode = 'circle'; this.cool = 0.8; this.rig?.play('hit', { fade: 0.05, speed: Math.min(1.4, 0.55 / s + 0.35) }); }
  struck(dmg: number, from: THREE.Vector3, heavy: boolean, crime = false) {
    if (this.down || this.gone) return; const g = this.c.g, dx = this.position.x - from.x, dz = this.position.z - from.z, l = Math.hypot(dx, dz) || 1; const away = (v: number) => { this.kx += (dx / l) * v; this.kz += (dz / l) * v; };
    if (this.hostile && !heavy && this.downT <= 0 && this.stun <= 0 && (this.mode === 'circle' || this.mode === 'chase') && Math.random() < 0.22) { this.rig?.play('block', { upper: true, fade: 0.05 }); setTimeout(() => { this.rig?.stop(true, 0.2); this.stance = false; }, 420); away(0.8); dmg *= 0.2; this.health = Math.max(1, this.health - dmg); g.emit('npc:hit', { npc: this, pos: this.position.clone() }); return; }
    const spared = this.spared; if (!spared) this.health -= dmg; this.alert = true; if (g.time - this.struckT > 2.5) this.struckN = 0; this.struckT = g.time; this.struckN++; this.interrupt(); if (this.busy && !this.sat) this.play(null); g.emit('npc:hit', { npc: this, pos: this.position.clone() }); if (crime && !spared) g.emit('crime', { kind: 'assault', heat: 0.5 }); this.c.panic(this.position, 16, this);
    if (this.health <= 0) { this.fall(from, 2.6, true); return; } if (heavy && !spared && (this.struckN > 1 || Math.random() < 0.45)) { this.fall(from, 2.8, false); return; }
    away(heavy ? 2.6 : 1.5); this.yaw = Math.atan2(-dx, -dz); this.stagger(heavy ? 0.62 : 0.4); this.busy = this.sat = false; if (!this.hostile && !this.story) setTimeout(() => this.flee(from), 420);
  }
  private fall(from: THREE.Vector3, v: number, forGood: boolean) {
    this.freeTurn(); this.guard(false); const dx = this.position.x - from.x, dz = this.position.z - from.z, l = Math.hypot(dx, dz) || 1; this.yaw = Math.atan2(-dx, -dz); this.kx += (dx / l) * v; this.kz += (dz / l) * v; this.rig?.play('knockdown', { hold: true, fade: 0.07 }); this.busy = this.sat = false; const d = this.rig?.lib.get('knockdown').dur ?? 1.4; this.downT = d + (forGood ? 1e9 : 0.6 + Math.random() * 0.6); this.fleeT = 0; this.interrupt(); this.lead = null;
    if (forGood) { this.health = 0; this.down = true; this.hostile = false; this.c.g.emit('npc:down', { npc: this }); if (this.ambient) this.downT = d + 9; }
  }
  private crushed(v: Vehicle, dmg: number) {
    if (this.down || this.gone || this.downT > 0) return;
    const l = velOf(v), sp = Math.hypot(l.x, l.z); const x = l.x, z = l.z, g = this.c.g; if (!this.spared) this.health -= dmg; g.emit('npc:hit', { npc: this, pos: this.position.clone() }); _w.set(this.position.x - x, 0, this.position.z - z); this.fall(_w, 0.1, this.health <= 0); this.kx = x * 0.8; this.kz = z * 0.8; this.vy = Math.min(4.2, 1 + sp * 0.2); this.c.panic(this.position, 22, this);
  }

  // ---- thinking ----
  private freeTurn() { if (this.c.turn === this) { this.c.turn = null; this.c.turnT = 0.55 + Math.random() * 0.8; } }
  private guard(on: boolean) { if (on === this.stance) return; this.stance = on; if (on) this.rig?.play('punch_l', { upper: true, from: 0, to: 0.02, speed: 0.01, hold: true, fade: 0.3 }); else this.rig?.stop(true, 0.25); }
  private fight(dt: number) {
    const P = this.c.g.player, p = P.position, dx = p.x - this.position.x, dz = p.z - this.position.z, d = Math.hypot(dx, dz) || 1, dy = Math.abs(p.y - this.position.y), to = Math.atan2(dx, dz); this.mt += dt; this.cool -= dt; this.ts = 0; this.strafe = false; this.wantYaw = null;
    if (P.state === 'dead') { this.guard(false); this.freeTurn(); this.mode = 'idle'; return; }
    if (!this.alert) { const low = ((P as unknown as { crouching?: boolean }).crouching ? 0.42 : 1) * (Math.abs(wrap(to - this.yaw)) > 1.5 ? 0.55 : 1); if (d < this.o.aggro * low && dy < 4 && (d < 3 || this.n % 12 === 0 && this.sees(p))) { this.alert = true; for (const q of this.c.people) if (q.hostile && !q.alert && q.position.distanceTo(this.position) < 11) q.alert = true; } else return; }
    if (this.busy) this.play(null); if (this.mode === 'idle') this.mode = 'chase'; const reach = this.o.reach; this.look = p; const go = (x: number, z: number, s: number) => { this.tx = x; this.tz = z; this.ts = s; };
    if (P.state === 'vehicle') { this.freeTurn(); this.guard(false); if (d > 5) this.hunt(p, d, 4.4, dt); else this.wantYaw = to; return; }
    switch (this.mode) {
      case 'chase': this.guard(d < 6); if (d < 3.6 && dy < 1.3) { this.mode = 'circle'; this.mt = 0; } else this.hunt(p, d, d > 5 ? 4.6 : 3.2, dt); break;
      case 'circle': {
        this.guard(true); this.strafe = true; this.wantYaw = to; if (d > 5.2) { this.mode = 'chase'; break; } if (this.mt > 2.2 + this.seed * 2) { this.mt = 0; if (Math.random() < 0.5) this.orbit *= -1; }
        const cam = this.c.g.camera.position, bh = wrap(Math.atan2(-dx, -dz) - Math.atan2(cam.x - p.x, cam.z - p.z)), hides = Math.abs(bh) < 1.05; if (hides) this.orbit = Math.sign(bh) || 1; // do not stand between the camera and the hero
        const R = 2.5 + this.seed * 0.7; const a = Math.atan2(-dx, -dz) + this.orbit * (hides ? 0.8 : 0.5), rr = d + (R - d) * 0.6; go(p.x + Math.sin(a) * rr, p.z + Math.cos(a) * rr, hides ? 2.3 : Math.abs(R - d) > 0.7 ? 1.7 : 0.95); if (this.wallD < 0.7) this.orbit *= -1;
        if (!hides && this.cool <= 0 && !this.c.turn && this.c.turnT <= 0 && dy < 1) { this.c.turn = this; this.mode = 'close'; this.mt = 0; this.heavy = Math.random() < 0.28; this.clip = this.heavy ? 'kick' : Math.random() < 0.5 ? 'punch_l' : 'punch_r'; } break; }
      case 'close': this.wantYaw = to; this.strafe = true; if (d > reach - 0.32) { go(p.x, p.z, 3.4); if (this.mt > 1.8) { this.freeTurn(); this.mode = 'circle'; this.cool = 0.7; } } else { this.mode = 'windup'; this.mt = 0; this.guard(false); const r = this.rig; if (r) { this.hitAt = strikeTime(r, this.clip); const lead = Math.min(this.hitAt, 0.4), tele = this.heavy ? 0.62 : 0.44; r.play(this.clip, { from: this.hitAt - lead, speed: lead / tele, fade: 0.12, fadeOut: 0.25 }); this.hitAt = tele; } else this.hitAt = 0.45; } break;
      case 'windup': // the slow draw is the warning; the last tenth of a second no longer turns
        this.wantYaw = this.mt < this.hitAt - 0.12 ? to : this.yaw; if (d > reach - 0.35 && this.mt > this.hitAt * 0.5 && this.mt < this.hitAt) go(p.x, p.z, 2.2);
        if (this.mt >= this.hitAt) { this.mode = 'recover'; this.mt = 0; if (d < reach + 0.2 && dy < 1.2 && Math.abs(wrap(to - this.yaw)) < 0.9) { const r = shared.receive?.(this.o.damage * (this.heavy ? 1.7 : 1), this.position, this.heavy); if (r === 'parry') { this.stagger(1.15); this.cool = 1.4; return; } if (r === 'hit' && this.rig) this.rig.freeze = 0.06; } } break;
      case 'recover': this.wantYaw = to; if (this.mt > 0.3) { this.strafe = true; const a = Math.atan2(-dx, -dz); go(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3, 1.5); } if (this.mt > 0.75) { this.freeTurn(); this.mode = 'circle'; this.mt = 0; this.cool = 0.9 + Math.random() * 1.6; } break;
    }
  }
  private sees(p: THREE.Vector3) { _v.set(this.position.x, this.position.y + 1.6, this.position.z); _w.set(p.x, p.y + 1.1, p.z).sub(_v); const l = _w.length(); return !this.c.g.physics.raycast(_v, _w.divideScalar(l || 1), l, SOLID); }
  /** Chases a moving point, planning a route only when the straight way is shut. */
  private hunt(p: THREE.Vector3, d: number, s: number, dt: number) {
    this.leadT -= dt; if (this.leadT <= 0) { this.leadT = 0.9 + this.seed * 0.4; this.leadPath = d < 45 ? this.c.nav.path(this.position.x, this.position.z, p.x, p.z, this.position.y) : []; if (this.leadPath.length < 2) this.leadPath = []; }
    while (this.leadPath.length && Math.hypot(this.leadPath[0][0] - this.position.x, this.leadPath[0][1] - this.position.z) < 0.7) this.leadPath.shift(); const q = this.leadPath[0]; this.tx = q ? q[0] : p.x; this.tz = q ? q[1] : p.z; this.ts = s;
  }

  update(dt: number, brain?: (dt: number) => void) {
    const c = this.c, g = c.g, pos = this.position; this.n++; this.camD = pos.distanceTo(g.camera.position); const near = this.camD < 45; this.stun = Math.max(0, this.stun - dt); if (this.rig && this.rig.freeze > 0) { this.rig.update(dt); return; } this.ts = 0; this.wantYaw = null; this.strafe = false; let scared = false;
    if (this.downT > 0) { this.downT -= dt; if (this.downT <= 0) { this.down = false; if (this.health <= 0) this.health = this.max * 0.4; const me = (this.token = {}); this.stun = (this.rig?.lib.get('getup').dur ?? 1.5) / 1.15; this.busy = false; void this.rig?.play('getup', { speed: 1.15, fade: 0.15, fadeOut: 0.3 }).then(() => { if (this.token === me && this.ambient) this.flee(g.player.position); }); } }
    else if (this.stun > 0) { /* wait */ }
    else {
      if (this.hop > 0) { this.hop -= dt; this.tx = pos.x + this.hx * 3; this.tz = pos.z + this.hz * 3; this.ts = 4.6; scared = true; }
      else if (this.fleeT > 0) { this.fleeT -= dt; this.tx = pos.x + this.fx * 6; this.tz = pos.z + this.fz * 6; this.ts = 4.7; scared = true; if (this.wallD < 1.2) { const a = Math.atan2(this.fx, this.fz) + this.side * 2 * dt; this.fx = Math.sin(a); this.fz = Math.cos(a); } }
      else if (this.hostile) this.fight(dt);
      else if (this.goal) this.travel(dt);
      else if (this.lead) { const d = Math.hypot(this.lead.x - pos.x, this.lead.z - pos.z); if (d > this.leadD + (this.speed > 0.3 ? 0 : 0.8)) this.hunt(this.lead, d, d > this.leadD + 5 ? 4.4 : d > this.leadD + 1.8 ? 2.6 : 1.45, dt); }
      else if (!this.busy || this.carry) brain?.(dt); else brain?.(dt);
      if (this.face && this.ts === 0) this.wantYaw = Math.atan2(this.face.x - pos.x, this.face.z - pos.z); if (near || this.camD < 90) this.traffic(dt);
    }
    this.move(dt, near, scared); this.pose(dt, scared);
  }
  private travel(dt: number) {
    const G0 = this.goal!, p = this.position; while (this.path.length > 1 && Math.hypot(this.path[0][0] - p.x, this.path[0][1] - p.z) < 0.55) this.path.shift(); const d = Math.hypot(G0.x - p.x, G0.z - p.z); const q = this.path[0] ?? [G0.x, G0.z];
    if (d < G0.stop) { this.goal = null; this.path = []; G0.done(true); return; } if (this.path.length === 1 && d > G0.stop && Math.hypot(q[0] - p.x, q[1] - p.z) < 0.4) { G0.tries++; if (G0.tries > 40) { G0.ghost = 1e9; this.path = [[G0.x, G0.z]]; } else this.path = this.c.nav.path(p.x, p.z, G0.x, G0.z, p.y); }
    G0.ghost -= dt; this.tx = q[0]; this.tz = q[1]; this.ts = Math.min(G0.run ? 3.7 : 1.42, 0.5 + d * 2.2); if (this.stuck > 1.6) { this.stuck = 0; G0.tries++; if (G0.tries > 4) { G0.ghost = 2.5; } this.path = this.c.nav.path(p.x, p.z, G0.x, G0.z, p.y); }
  }
  /** Step off the road for cars, jump when there is no time left. */
  private traffic(dt: number) {
    this.aside -= dt; for (const v of this.c.movers) {
      const q = rel(v, this.position.x, this.position.z), sp = v.speed, f = sp < 0 ? -q.f : q.f; if (f < 0 || f > 26 || Math.abs(v.position.y - this.position.y) > 3) continue; const t = Math.max(0, f - q.hl) / Math.max(1, Math.abs(sp)); if (t > 2.4 || Math.abs(q.l) > q.hw + 0.9) continue; const s = Math.abs(q.l) < 0.15 ? this.side : Math.sign(q.l), x = Math.cos(v.yaw) * s, z = -Math.sin(v.yaw) * s;
      if (t < 0.75 && Math.abs(sp) > 4.5) { if (this.hop <= 0) { this.hop = 0.55; this.hx = x; this.hz = z; if (this.busy && !this.hostile) this.play(null); } } else if (!this.sat) { this.tx = this.position.x + x * 2; this.tz = this.position.z + z * 2; this.ts = Math.max(this.ts, 2); this.wantYaw = null; this.strafe = false; } return;
    }
  }
  private move(dt: number, near: boolean, scared: boolean) {
    const g = this.c.g, p = this.position; const still = this.busy && !scared && !this.goal && !this.lead; let wx = 0, wz = 0; const dx = this.tx - p.x, dz = this.tz - p.z, d = Math.hypot(dx, dz); if (this.ts > 0 && d > 0.05 && !(still && this.sat)) { wx = (dx / d) * this.ts; wz = (dz / d) * this.ts; }
    const ghost = (this.goal?.ghost ?? 0) > 0; const moving = wx * wx + wz * wz > 0.01;
    // whiskers: one ray ahead, two more only when it finds something
    if (near && moving && !ghost && (this.n % 5 === 0 || this.wallD < 0.8)) { const a = Math.atan2(wx, wz) + this.detour, L = 1.1 + this.ts * 0.35; const h = this.ray(a, L); if (h) { this.wallD = h.dist; this.wallN.copy(h.normal); let best = 0, bs = 0; for (const o of [this.side * 0.6, -this.side * 0.6, this.side * 1.25, -this.side * 1.25, this.side * 2]) { const q = this.ray(Math.atan2(wx, wz) + o, L); const s = (q ? q.dist : L) - Math.abs(o) * 0.35; if (s > bs) { bs = s; best = o; } } this.detour = best; this.detourT = 0.45; if (best) this.side = Math.sign(best); } else { this.wallD = 9; if (this.detourT <= 0) this.detour = 0; } } this.detourT -= dt; if (!moving) { this.wallD = 9; this.detour = 0; }
    if (this.detour && moving && !ghost) { const s = Math.sin(this.detour), c = Math.cos(this.detour), x = wx * c + wz * s; wz = -wx * s + wz * c; wx = x; }
    if (this.camD < 60 && !ghost) for (const q of this.c.people) { if (q === this || q.down) continue; const ax = p.x - q.position.x, az = p.z - q.position.z, r2 = ax * ax + az * az; if (r2 > 0.8 || r2 < 1e-6) continue; const r = Math.sqrt(r2); if (moving || r < 0.5) { const k = (0.9 - r) * (this.hostile ? 2.4 : 1.6); wx += (ax / r) * k; wz += (az / r) * k; if (moving) { wx += (-az / r) * k * 0.5; wz += (ax / r) * k * 0.5; } } }
    const k = 1 - Math.exp(-(scared || this.hostile ? 9 : 5.5) * dt); this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k; if (this.stun > 0 || this.downT > 0) this.vx = this.vz = 0; const kd = Math.exp(-(p.y > this.gy + 0.1 ? 1 : 5.5) * dt); this.kx *= kd; this.kz *= kd; let mx = this.vx + this.kx, mz = this.vz + this.kz;
    if (this.wallD < 0.45 && !ghost) { const n = this.wallN, o = mx * n.x + mz * n.z; if (o < 0) { mx -= n.x * o; mz -= n.z * o; } } if (near && Math.abs(this.kx) + Math.abs(this.kz) > 1) { const h = this.ray(Math.atan2(this.kx, this.kz), 0.6); if (h) this.kx = this.kz = 0; }
    p.x += mx * dt; p.z += mz * dt; const v = Math.hypot(this.vx, this.vz); this.speed += (v - this.speed) * (1 - Math.exp(-12 * dt)); if (moving && this.ts > 0.5) { if (Math.hypot(mx, mz) < this.ts * 0.3 || this.wallD < 0.35) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 0.6); }
    if (near) { if (this.n % (this.camD < 18 ? 2 : 5) === 0 && (v > 0.02 || this.n % 30 === 0 || this.vy)) { // A ray that starts inside a stall or a cart is not ground: people would climb it.
      const y = g.physics.groundY(p.x, p.y + 0.75, p.z, 3.5), f = g.world.floorAt(p.x, p.z, p.y); this.gy = y === null || y > p.y + 0.74 || (y > this.gy + 0.5 && y > f + 0.1) ? f : y; } } else if (v > 0.02) this.gy = g.world.floorAt(p.x, p.z, p.y);
    if (this.vy > 0 || p.y > this.gy + 0.45) { this.vy -= 12 * dt; p.y += this.vy * dt; if (p.y <= this.gy) { p.y = this.gy; this.vy = 0; } } else { this.vy = 0; p.y += (this.gy - p.y) * (1 - Math.exp(-14 * dt)); }
    let yaw = this.wantYaw; if (yaw === null && v > 0.25 && !this.strafe) yaw = Math.atan2(this.vx, this.vz); if (yaw !== null && this.downT <= 0 && this.stun <= 0) this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-(this.hostile || scared ? 11 : this.ts ? 6 : 4) * dt));
  }
  private ray(a: number, l: number) { _v.set(this.position.x, this.position.y + 0.75, this.position.z); _w.set(Math.sin(a), 0, Math.cos(a)); const h = this.c.g.physics.raycast(_v, _w, l, G.STATIC | G.PROP | G.VEHICLE | G.TERRAIN); return h && h.normal.y < 0.6 ? h : null; }
  nudge(x: number, z: number) { if (this.busy && this.story) return; this.position.x += x; this.position.z += z; }
  private pose(dt: number, scared: boolean) {
    this.root.position.copy(this.position); this.root.rotation.y = this.yaw; const r = this.rig; if (!r) return; const D = this.camD, g = this.c.g; this.lodT -= dt; if (this.lodT <= 0) { this.lodT = 0.25; const cut = r.lod === 0 ? 27 : 24; r.setLod(D > 165 ? 2 : D > cut && (r.low.length > 0) ? 1 : 0); r.cast(D < 38); } if (r.lod === 2) return;
    this.acc += dt; const every = D < 26 ? 1 : D < 50 ? 2 : D < 80 ? 4 : 8; if (this.n % every) return; _v.copy(this.position); _v.y += 1; const e = (k: number) => 1 - Math.exp(-k * this.acc);
    r.speed += (this.speed - r.speed) * e(12); r.scared = scared ? 1 : 0; r.carry += (this.carry - r.carry) * e(6); let ly = 0, back = false; if (this.strafe && this.speed > 0.25) { ly = wrap(Math.atan2(this.vx, this.vz) - this.yaw); if (Math.abs(ly) > 1.75) { back = true; ly = wrap(ly + Math.PI); } ly = Math.max(-1.2, Math.min(1.2, ly)); } r.back = back; r.legYaw += (ly - r.legYaw) * e(9);
    let hy = 0, hp = 0; const P = g.player.position; let at = this.look; if (!at && typeof P?.x === 'number' && this.position.distanceTo(P) < 5.5 && !scared) at = P; if (at && !this.down && this.downT <= 0) { hy = wrap(Math.atan2(at.x - this.position.x, at.z - this.position.z) - this.yaw); hp = Math.atan2(at.y - this.position.y, Math.max(0.8, Math.hypot(at.x - this.position.x, at.z - this.position.z))); if (Math.abs(hy) > 1.75) hy = hp = 0; hy = Math.max(-1.1, Math.min(1.1, hy)); } this.lookYw += (hy - this.lookYw) * e(4); this.lookP += (Math.max(-0.4, Math.min(0.4, hp)) - this.lookP) * e(4); r.lookYaw = this.lookYw; r.lookPitch = this.lookP;
    const ik = D < 16 && !this.sat && this.downT <= 0 && this.vy === 0 && Math.abs(this.position.y - this.gy) < 0.3 ? 1 : 0; r.ikOn += (ik - r.ikOn) * e(8); if (r.ikOn > 0.05) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (let i = 0; i < 2; i++) if ((this.n + i) % 2 === 0 || this.speed > 1) { r.bone(i ? 'R_Foot' : 'L_Foot', _v); _v.y = this.position.y + 0.6; const h = g.physics.raycast(_v, DOWN, 1.1, SOLID); if (h && h.normal.y > 0.5) { r.footY[i] = h.point.y - this.position.y; r.footN[i].set(h.normal.x * c - h.normal.z * s, h.normal.y, h.normal.x * s + h.normal.z * c); } } }
    this.act?.(r, this.acc); r.update(this.acc, D > 14); this.acc = 0; const h = this.held; if (h) { if (h.k === 'both') r.hold(h.o, 0.06, 0.05); else r.inHand(h.o, h.k, h.off); }
  }
}
