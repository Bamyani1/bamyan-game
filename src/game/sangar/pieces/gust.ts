import * as THREE from 'three';
import type { Game, LoopHandle } from '../../../core/types';
import { canvasTex, once, puffTex, rod, std } from '../../life/things';
import type { Run } from '../../run';
import { BEAT, Clock, REST, type Beat } from './gust_clock';
/**
 * The wind of Herat for everybody at once: about 12 s strong, 5 s still (gust_clock.ts). One number moves the whole street: the weather's wind and dust are set from it,
 * so awnings, washing, trees, people's clothes, the dust on the ground and the sound of the air all rise and fall together. Strips of cloth on poles show it in every picture.
 * `still` is what the Teacher waits for. It is heard coming before the cloth moves, and it dies down for more than a second before it rests.
 */
const { sin, cos, min, max, hypot, random, exp } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SEG = 9, MOST = 48, DUST = 10;
/** Plain cloth, washed out: madder, indigo, straw, undyed, walnut. No two colours side by side, so nothing looks like a flag. */
const DYES = [0x9c4a34, 0x3d5878, 0xc2a368, 0xd8cdb6, 0x6b5a48];
const weave = once(() => { const t = canvasTex(64, 64, (x) => { x.fillStyle = '#d9d4c8'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(60,48,36,${0.1 + 0.1 * random()})`; x.fillRect(i, 0, 1, 64); x.fillStyle = `rgba(255,250,240,${0.08 + 0.1 * random()})`; x.fillRect(0, i, 64, 1); } for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(70,52,34,${0.05 + 0.1 * random()})`; x.beginPath(); x.ellipse(random() * 64, random() * 64, 3 + random() * 9, 2 + random() * 5, random() * 3, 0, 7); x.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const cloth = once(() => std(0xffffff, 0.96, { map: weave(), vertexColors: true, side: THREE.DoubleSide })), wood = once(() => std(0x6f5a42, 0.92)), veil = once(() => new THREE.SpriteMaterial({ map: puffTex(), color: 0xc4ab85, transparent: true, depthWrite: false, opacity: 0 }));
interface Strip { x: number; y: number; z: number; long: number; wide: number; seed: number; p: Float32Array; q: Float32Array; pole: THREE.Mesh | null; flap: number }
export interface StripOpts { /** metres */ long?: number; wide?: number; /** which of the dyes */ dye?: number; /** a pole from the ground up to it; without one it is tied to what is there */ pole?: boolean }
/** Things a mission shows for the first time: drawn once while the game loads. */
export function gustKit(): THREE.Object3D[] { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1), cloth()), s = new THREE.Sprite(veil()), p = new THREE.Mesh(rod(0.03, 1, 6), wood()); return [m, s, p]; }
export class Gust {
  clock: Clock; /** where it blows to, on the ground, length 1 */ dir = new THREE.Vector2(0.92, 0.39); /** false: the weather is left alone, as in a room */ rules = true;
  /** called when it falls still and when it comes back */ onRest: (() => void) | null = null; onBlow: (() => void) | null = null;
  private g: Game; private strips: Strip[] = []; private mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private poles = new THREE.Group(); private loops: LoopHandle[] = []; private heard = 0; private rested = false; private t = 0; private acc = 0; private veils: { o: THREE.Sprite; k: number }[] = []; private mats: THREE.SpriteMaterial[] = [];
  constructor(private m: Run, o: { beat?: Beat; seed?: number; /** seconds it blows before the first rest */ first?: number } = {}) {
    const g = (this.g = m.g); this.clock = new Clock(o.beat ?? BEAT, o.seed ?? 7, o.first ?? 7); const w = g.engine.uniforms.gWind.value as THREE.Vector2; if (w.length() > 0.05) this.dir.copy(w).normalize();
    const n = MOST * (SEG + 1) * 2, q = new THREE.BufferGeometry(), ix: number[] = [], uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(1); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    for (let s = 0; s < MOST; s++) for (let i = 0; i <= SEG; i++) { const a = (s * (SEG + 1) + i) * 2; uv.set([(i / SEG) * 3, 0, (i / SEG) * 3, 0.5], a * 2); if (i < SEG) ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    q.setAttribute('position', this.pos); q.setAttribute('normal', this.nor); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setIndex(ix); q.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(q, cloth()); this.mesh.name = 'gust-strips'; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; g.scene.add(this.mesh, this.poles); g.engine.adopt(this.mesh);
    for (let i = 0; i < DUST; i++) { const mt = veil().clone(), o = new THREE.Sprite(mt); o.visible = false; g.scene.add(o); this.mats.push(mt); this.veils.push({ o, k: i / DUST }); }
    this.loops = [g.audio.loop('gust', { vol: 0 }), g.audio.loop('dust_hiss', { vol: 0 })]; m.each((dt) => this.update(dt), true); m.after(() => this.end());
  }
  /** 0 still .. 1 full */ get s() { return this.clock.s; } /** it rests: cloth hangs, and a shot can be true */ get still() { return this.clock.s < REST; }
  /** A strip of cloth tied at this point; y is metres above the ground. */
  strip(x: number, z: number, y = 3.1, o: StripOpts = {}) {
    if (this.strips.length >= MOST) return; const g = this.g, y0 = g.world.floorAt(x, z), n = this.strips.length, long = o.long ?? 1.25 + ((n * 7) % 5) * 0.12, s: Strip = { x, y: y0 + y, z, long, wide: o.wide ?? 0.17, seed: n * 2.39, p: new Float32Array((SEG + 1) * 3), q: new Float32Array((SEG + 1) * 3), pole: null, flap: 1 + random() * 2 };
    for (let i = 0; i <= SEG; i++) { s.p.set([x, s.y - (i / SEG) * long, z], i * 3); s.q.set([x, s.y - (i / SEG) * long, z], i * 3); }
    if (o.pole !== false) { const p = (s.pole = new THREE.Mesh(rod(0.022, y + 0.12, 6), wood())); p.position.set(x, y0 + (y + 0.12) / 2, z); p.rotation.z = 0.03 * sin(n * 1.7); p.castShadow = true; this.poles.add(p); this.g.engine.adopt(p); }
    const c = new THREE.Color(DYES[o.dye ?? (n * 3) % DYES.length]), col = this.mesh.geometry.attributes.color as THREE.BufferAttribute, a = n * (SEG + 1) * 2; for (let i = 0; i < (SEG + 1) * 2; i++) { const k = 0.82 + 0.18 * sin(i * 1.3 + n); col.setXYZ(a + i, c.r * k, c.g * k, c.b * k); } col.needsUpdate = true;
    this.strips.push(s); this.mesh.geometry.setDrawRange(0, this.strips.length * SEG * 6);
  }
  /** Strips on poles down both sides of a way, about every `every` metres; none inside a house. */
  line(way: [number, number][], side = 5, every = 14) {
    const g = this.g; let over = every * 0.4, k = 0; for (let i = 0; i < way.length - 1; i++) { const [ax, az] = way[i], [bx, bz] = way[i + 1], l = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l; for (let d = over; d < l; d += every, k++) { const e = (k % 2 ? 1 : -1) * (side + (k % 3) * 0.4), x = ax + ((bx - ax) * d) / l + nx * e, z = az + ((bz - az) * d) / l + nz * e; if (g.world.floorAt(x, z) - g.world.heightAt(x, z) < 0.6 && !g.physics.raycast(V(x, g.world.heightAt(x, z) + 30, z), V(0, -1, 0), 28.6)) this.strip(x, z, 2.9 + (k % 4) * 0.22); } over = (over - l) % every; if (over < 0) over += every; }
  }
  /** The wind at its word, for a scene: `phase` now, for so many seconds. */
  hold(phase: 'strong' | 'still', secs?: number) { this.clock.set(phase === 'still' ? 'fall' : 'rise'); if (secs !== undefined) { const c = this.clock, beat = c.beat; c.beat = { ...beat, [phase]: [secs, secs] }; const back = () => { if (c.phase === phase) { c.beat = beat; return true; } return false; }; void this.m.until(back).catch(() => {}); } }
  private update(dt: number) {
    const g = this.g, c = this.clock, was = c.resting; c.step(dt); this.t += dt; const s = c.s; if (c.resting !== was) (c.resting ? this.onRest : this.onBlow)?.();
    if (this.rules) { const a = g.sky.air.now; a.wind = 0.01 + 1.12 * s; a.dust = 0.14 + 0.74 * s; }
    /* the ear is ahead of the eye: it swells in the last second of a rest and falls with the cloth */ const want = max(s, c.coming * 0.55); this.heard += (want - this.heard) * (1 - exp(-(want > this.heard ? 5 : 3.2) * dt)); this.loops[0].set({ vol: 0.06 + 1.25 * this.heard ** 1.4, rate: 0.9 + 0.18 * this.heard }); this.loops[1].set({ vol: 0.55 * s * s });
    if (c.resting && !this.rested) { /* the last cloth settles */ const n = this.nearest(); if (n) g.audio.play('cloth_big', { pos: V(n.x, n.y - 0.5, n.z), vol: 0.5, rate: 0.8 }); } this.rested = c.resting;
    this.acc = min(this.acc + dt, 0.05); while (this.acc >= 1 / 90) { this.acc -= 1 / 90; this.swing(1 / 90, s); } this.draw(s); this.dust(dt, s);
    /* a strip near him cracks in the wind */ const n = this.nearest(); if (n && s > 0.4 && (n.flap -= dt * (0.4 + s)) <= 0) { n.flap = 0.5 + random() * 1.6; g.audio.play('cloth', { pos: V(n.p[SEG * 3], n.p[SEG * 3 + 1], n.p[SEG * 3 + 2]), vol: 0.35 + 0.5 * s, rate: 1.05 + random() * 0.3 }); }
  }
  private nearest() { const P = this.g.camera.position; let best: Strip | null = null, d = 22; for (const s of this.strips) { const l = hypot(s.x - P.x, s.y - P.y, s.z - P.z); if (l < d) { d = l; best = s; } } return best; }
  /** Each strip is a chain of points: the wind drags it out, its weight pulls it down, and it never gets longer. */
  private swing(dt: number, s: number) {
    const t = this.t, dx = this.dir.x, dz = this.dir.y, P = this.g.camera.position; for (const r of this.strips) {
      if (hypot(r.x - P.x, r.z - P.z) > 130) continue; const p = r.p, q = r.q, l = r.long / SEG, e = r.seed;
      for (let i = 1; i <= SEG; i++) { const k = i * 3, f = i / SEG, w = s * (0.7 + 0.45 * sin(t * 2.3 + e + i * 0.5) + 0.25 * sin(t * 5.1 + e * 3)), side = s * 11 * f * sin(t * 9.5 - i * 1.15 + e), lift = s * (5 + 7 * f * sin(t * 7.3 - i * 0.9 + e * 2)) + 0.5 * sin(t * 1.3 + e + i), air = 0.35 * sin(t * 0.9 + e);
        const ax = dx * (30 * w + air) - dz * side, ay = -9.2 + lift, az = dz * (30 * w + air) + dx * side, vx = (p[k] - q[k]) * 0.965, vy = (p[k + 1] - q[k + 1]) * 0.965, vz = (p[k + 2] - q[k + 2]) * 0.965; q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2]; p[k] += vx + ax * dt * dt; p[k + 1] += vy + ay * dt * dt; p[k + 2] += vz + az * dt * dt; }
      p[0] = r.x; p[1] = r.y; p[2] = r.z; for (let n = 0; n < 4; n++) for (let i = 1; i <= SEG; i++) { const k = i * 3, j = k - 3, ex = p[k] - p[j], ey = p[k + 1] - p[j + 1], ez = p[k + 2] - p[j + 2], d = hypot(ex, ey, ez) || 1e-6, c = (d - l) / d, h = i === 1 ? 1 : 0.5; p[k] -= ex * c * h; p[k + 1] -= ey * c * h; p[k + 2] -= ez * c * h; if (i > 1) { p[j] += ex * c * 0.5; p[j + 1] += ey * c * 0.5; p[j + 2] += ez * c * 0.5; } }
    }
  }
  private draw(s: number) {
    const P = this.pos, N = this.nor, t = this.t, sx = -this.dir.y, sz = this.dir.x; this.strips.forEach((r, n) => { const p = r.p; for (let i = 0; i <= SEG; i++) { const a = max(0, i - 1) * 3, b = min(SEG, i + 1) * 3, k = i * 3; let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      /* its width stands across its length and across the wind, and twists a little as it flutters */ let wx = ty * sz, wy = tz * sx - tx * sz, wz = -ty * sx; const wl = hypot(wx, wy, wz); if (wl < 0.05) { wx = 0; wy = 1; wz = 0; } else { wx /= wl; wy /= wl; wz /= wl; } let nx = ty * wz - tz * wy, ny = tz * wx - tx * wz, nz = tx * wy - ty * wx; const tw = 0.55 * s * sin(t * 8 + i * 1.2 + r.seed) + 0.25 * sin(r.seed + i * 0.7), ct = cos(tw), st = sin(tw); const ux = wx * ct + nx * st, uy = wy * ct + ny * st, uz = wz * ct + nz * st; nx = nx * ct - wx * st; ny = ny * ct - wy * st; nz = nz * ct - wz * st;
      const h = r.wide * 0.5 * (i === 0 ? 0.35 : 1 - 0.25 * (i / SEG) ** 3), o = (n * (SEG + 1) + i) * 2; P.setXYZ(o, p[k] + ux * h, p[k + 1] + uy * h, p[k + 2] + uz * h); P.setXYZ(o + 1, p[k] - ux * h, p[k + 1] - uy * h, p[k + 2] - uz * h); N.setXYZ(o, nx, ny, nz); N.setXYZ(o + 1, nx, ny, nz); } });
    P.needsUpdate = N.needsUpdate = true;
  }
  /** Low swathes of dust that the gust drives down the street past him. */
  private dust(dt: number, s: number) {
    const g = this.g, c = g.camera.position, dx = this.dir.x, dz = this.dir.y; this.veils.forEach((v, i) => { const o = v.o; if (!o.visible) { if (s < 0.35 || random() > dt * 1.4 * s) return; const back = 16 + random() * 14, off = (random() - 0.5) * 30; o.position.set(c.x - dx * back - dz * off, 0, c.z - dz * back + dx * off); if (g.world.floorAt(o.position.x, o.position.z) - g.world.heightAt(o.position.x, o.position.z) > 0.5) return; o.visible = true; v.k = 0; o.scale.set(5 + random() * 5, 1.1 + random() * 1.1, 1); }
      v.k += dt / 4.2; const sp = (7 + 2.5 * sin(i * 2.1)) * (0.35 + 0.65 * s) * dt; o.position.x += dx * sp; o.position.z += dz * sp; o.position.y = g.world.heightAt(o.position.x, o.position.z) + 0.35 + 0.3 * sin(i + v.k * 3); this.mats[i].opacity = 0.2 * sin(Math.PI * min(1, v.k)) * min(1, s * 1.6 + 0.15); if (v.k >= 1) o.visible = false; });
  }
  private end() { for (const l of this.loops) l.stop(0.6); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.poles.removeFromParent(); for (const p of this.poles.children) (p as THREE.Mesh).geometry.dispose(); this.veils.forEach((v, i) => { v.o.removeFromParent(); this.mats[i].dispose(); }); }
}
