import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import { low, type Person } from './person';
import { pickLine, WHO } from './lines';
import { shared } from './shared';
import { rugs } from '../world/nature';
import { Hands, V } from '../game/life/hands';

const R = Math.random, pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
const curve = (c: [number, number][], h: number) => { for (let i = 1; i < c.length; i++) if (h <= c[i][0]) { const [a, x] = c[i - 1], [b, y] = c[i]; return x + ((y - x) * (h - a)) / (b - a); } return c[0][1]; };
/** How busy the street is by the hour, in the bazaar and outside it. */
const TOWN: [number, number][] = [[0, 0.05], [4, 0.08], [5.5, 0.35], [7, 0.8], [8.5, 1.25], [12, 1.2], [13, 0.9], [15, 0.95], [17, 1.15], [18.5, 0.85], [20, 0.35], [22, 0.1], [24, 0.05]];
const LAND: [number, number][] = [[0, 0.04], [5, 0.35], [7, 0.75], [12, 0.5], [14, 0.4], [17, 0.75], [19, 0.6], [21, 0.12], [24, 0.04]];
const MEN = ['Karim', 'Nabi', 'Hamid', 'Yasin', 'Latif', 'Rahim', 'Anwar', 'Sabir', 'Jawad', 'Zaman', 'Esmat', 'Qasim', 'Habib', 'Naim', 'Daud', 'Baba Sher', 'Baba Gul', 'Baba Ewaz', 'Baba Juma', 'Baba Nur'], BOYS = ['Omid', 'Farid', 'Samim', 'Navid', 'Belal'];
/** Two people talking to each other, overheard in passing. */
const OVERHEARD: [string, string][] = [['Did it rain on your side?', 'Three drops. I counted.'], ['How much for the potatoes?', 'For you, the same as for everyone.'], ['My cousin is in Kabul now.', 'Everyone\'s cousin is in Kabul now.'], ['The bus was late.', 'The bus is always late. You were early.'], ['Is the tea ready?', 'The tea has been ready since my father\'s time.'], ['Your donkey was in my clover.', 'He says the same about yours.'], ['Shall we go to the river on Friday?', 'I have to ask at home what I want.'], ['How is your back?', 'Better than your wall.'], ['Is the road over the pass open?', 'Open, yes. Pleasant, no.']];
/** Gates of the real schools (src/ui/places.ts, world/town/places/list.ts). */
const SCHOOLS = [{ x: -787.5, z: -359.5, girls: true }, { x: 571, z: 1322, girls: true }, { x: 1364, z: -48, girls: false }, { x: 617, z: -648, girls: false }, { x: -106, z: 1755, girls: false }];
/** Families sit here in the evening: centre and spread. */
const PARKS: [number, number, number][] = [[-289, 1438, 11], [122, 374, 12]];

/** What the hour does to the street, and what people remember about the player. */
export class Day {
  /** People already here for the activities. */ others = 0; on = false; mem: Record<string, number> = {}; quiet = () => false; gift: ((name: string) => void) | null = null; changed: () => void = () => {};
  private t = 1; private said = 8; private heard = 12; private met: { a: Soul; b: Soul; t: number }[] = []; private cool = new Map<string, number>(); private fam: { i: number; people: Person[]; mats: THREE.Object3D[] } | null = null; private bag: THREE.BufferGeometry; private bagMat = [0x2f4a6b, 0x7a2f33, 0x3d5a40].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })); private plate: THREE.BufferGeometry; private steel = new THREE.MeshStandardMaterial({ color: 0x8fa3a6, roughness: 0.55, metalness: 0.5 }); private jobs: { s: Soul; o: THREE.Mesh; t: number }[] = [];
  constructor(private g: Game, private amb: Ambient, private spawn: (m: NpcModel, x: number, z: number, yaw: number) => Person) {
    const b = new THREE.BoxGeometry(0.25, 0.32, 0.12, 4, 4, 3), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.125, y = p.getY(i) / 0.16, z = p.getZ(i) / 0.06; const k = 1 - 0.1 * (x * x * y * y); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * (1 + 0.35 * (1 - x * x) * (1 - y * y) * (z < 0 ? 1 : 0))); } b.computeVertexNormals(); this.bag = b;
    const s = new THREE.PlaneGeometry(2.3, 2.3, 1, 92).translate(0, -1.15, 0), q = s.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, 0.012 * Math.sin(q.getY(i) * 82)); s.computeVertexNormals(); this.plate = s;
    g.on('npc:hit', (e) => { if (this.on) this.wrong(e.npc as Person); });
  }
  get hour() { return this.g.sky.time; }
  /** People wanted, from the shops near by. */
  want(shop: number, urb: number) { const h = this.hour; return Math.max(3, 110 * Math.min(1, shop / 14) * curve(TOWN, h) + (6 + 4 * urb) * curve(LAND, h) - this.others); }
  start(mem: Record<string, number>) { this.mem = mem; this.on = true; }
  end() { this.on = false; this.met = []; this.clearFamilies(); for (const j of this.jobs) j.o.removeFromParent(); this.jobs = []; }

  // ---- memory ----
  key(p: Person) { const s = this.amb.souls.find((q) => q.p === p); return s && s.b >= 0 ? 'shop' + s.b : p.who; }
  name(p: Person, s?: Soul) { if (p.model.startsWith('woman')) return p.girl ? (s?.goal ? 'Student' : 'Girl') : 'Neighbour'; if (s && s.b >= 0) return `${MEN[(s.b * 7) % 15]}, shopkeeper`; const [m, t] = p.who.split(':'), i = ['man_a', 'man_b', 'man_c', 'elder_man'].indexOf(m); return m === 'boy' ? BOYS[+t] : i < 0 ? 'Passer-by' : MEN[i * 5 + +t]; }
  feel(p: Person) { return this.mem[this.key(p)] ?? 0; }
  turn(p: Person, n: number) { const k = this.key(p); if (!k) return; this.mem[k] = Math.max(-4, Math.min(6, (this.mem[k] ?? 0) + n)); if (!this.mem[k]) delete this.mem[k]; this.changed(); }
  private wrong(p: Person) {
    const P = this.g.player; if (!p.ambient || p.hostile || p.position.distanceTo(P.position) > (P.state === 'vehicle' ? 7 : 3.2)) return; const k = 'hit' + this.key(p); if ((this.cool.get(k) ?? 0) > this.g.time) return; this.cool.set(k, this.g.time + 6);
    this.turn(p, -2); for (const s of this.amb.souls) if (s.p !== p && s.b >= 0 && s.p.position.distanceTo(p.position) < 14) this.turn(s.p, -1);
  }
  label(p: Person | null) { return p && this.on && this.feel(p) < 0 ? 'Say sorry' : 'Greet'; }
  /** What somebody answers, by the hour and by what they remember. */
  answer(p: Person, role: string): [string, string, string | undefined] {
    const s = this.amb.souls.find((q) => q.p === p), f = this.feel(p), h = this.hour, who = this.name(p, s) || WHO[role]; if (f < 0) { this.turn(p, 1); return [who, f <= -2 ? 'I remember you. Words are cheap.' : 'Good. It is forgotten.', undefined]; }
    const k = 'day' + this.key(p); if ((this.cool.get(k) ?? 0) <= this.g.time) { this.cool.set(k, this.g.time + 240); this.turn(p, 1); if (f === 3 && s && s.b >= 0) { this.gift?.(who); return [who, 'For you. No, put your money away.', undefined]; } }
    if (R() < 0.35) return h < 10 ? [who, 'Good morning.', 'صبح بخیر.'] : h > 18.5 ? [who, 'Good evening.', 'شام بخیر.'] : [who, f > 1 ? 'My friend! Still walking?' : 'Peace be upon you.', f > 1 ? undefined : 'سلام علیکم.']; const [en, fa] = pickLine(role); return [who, en, fa];
  }

  // ---- who is born where ----
  /** Takes the place of the usual passer-by when the hour asks for somebody else. */
  birth(x: number, z: number, dx: number, dz: number, off: number, road: number, k: number, w: number, town: boolean): boolean {
    const h = this.hour, A = this.amb, along = Math.atan2(dx, dz), inward = Math.atan2(dz * Math.sign(off), -dx * Math.sign(off)), roll = R(), n = (f: (s: Soul) => boolean) => A.souls.filter(f).length;
    const school = (h > 6.6 && h < 8.3) || (h > 11.7 && h < 13.1); if (school && roll < 0.42 && n((s) => !!s.goal) < 10) {
      const girls = R() < 0.4, to = SCHOOLS.filter((q) => q.girls === girls).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (!to) return false; const s0 = Math.sign((to.x - x) * dx + (to.z - z) * dz) || 1, dir = (h > 10 ? -s0 : s0) as 1 | -1, goal = h > 10 ? { x: x - (to.x - x) * 9, z: z - (to.z - z) * 9 } : { x: to.x, z: to.z }, c = girls ? 2 : 2 + (R() < 0.4 ? 1 : 0), sp = 1.25 + R() * 0.2;
      for (let i = 0; i < c; i++) { if (A.parked(x - dx * i * 0.95 * dir, z - dz * i * 0.95 * dir)) continue; const s = A.add('walk', girls ? 'woman_c' : 'boy', x - dx * i * 0.95 * dir, z - dz * i * 0.95 * dir, 0, { road, k, dir, off: off + (i % 2) * 0.55 * Math.sign(off), t: 200, goal, sp }); s.p.yaw = along + (dir < 0 ? Math.PI : 0); this.satchel(s.p); } return true;
    }
    if (town && h > 5.3 && h < 9.6 && roll < 0.55 && [-1.5, -0.5, 0.5, 1.5].every((i) => A.offRoad(x + dx * i * 0.95, z + dz * i * 0.95)) && !n((s) => s.job === 'wait')) { for (let i = 0; i < 4; i++) { if (A.parked(x + dx * (i - 1.5) * 0.95, z + dz * (i - 1.5) * 0.95)) continue; const s = A.add('wait', A.model(['man_a', 'man_b', 'man_c', 'elder_man']), x + dx * (i - 1.5) * 0.95, z + dz * (i - 1.5) * 0.95, inward + (R() - 0.5) * 0.5, { t: 400 }); if (i % 3) void s.p.play(low(), { loop: true }); if (i < 3) { const o = new THREE.Mesh(A.props.spade, A.props.wood); o.rotation.set(0, 0.4 * (i - 1), Math.PI / 2); o.position.set(0.5, 0.035, 0.75); s.p.root.add(o); } } return true; }
    if (h > 20.5 || h < 5) { if (roll < 0.7) return true; }
    return false;
  }
  /** Children and women are at home late in the evening; children are at school in the morning. */
  kids() { const h = this.hour; return h > 13 && h < 19.6; }
  late() { const h = this.hour; return h > 20 || h < 5.2; }
  private satchel(p: Person) { const o = new THREE.Mesh(this.bag, pick(this.bagMat)); o.visible = false; p.root.add(o); p.act = (r) => { r.local('Spine2', _a); o.visible = true; o.position.set(_a.x, _a.y - 0.05, _a.z - 0.2); o.rotation.x = 0.08; }; }
  /** A trader lifts the shutter of his shop in the morning. */
  trader(s: Soul) {
    const h = this.hour, hs = new Hands(); if (h < 6.2 || h > 8.6 || this.jobs.length > 5) return; const p = s.p, o = new THREE.Mesh(this.plate, this.steel); o.receiveShadow = true; const f = p.yaw, x = p.position.x - Math.sin(f) * 0.62, z = p.position.z - Math.cos(f) * 0.62; o.position.set(x, p.position.y + 2.34, z); o.rotation.y = f; this.g.scene.add(o); this.g.engine.adopt(o); this.jobs.push({ s, o, t: -2 - R() * 14 }); p.yaw = f + Math.PI;
    p.act = (r, dt) => { const j = this.jobs.find((q) => q.s === s); if (!j) return; const u = Math.max(0, Math.min(1, j.t / 3.2)), y = 0.35 + 1.62 * u; if (j.t > -0.5 && u < 1) for (const k of [0, 1]) hs.body(k, V(k ? -0.24 : 0.24, y, 0.52), { f: V(0, 1, 0.2), n: V(0, 0.2, 1), grip: 0.5 }); hs.apply(r, dt); };
  }

  // ---- every frame ----
  update(dt: number) {
    if (!this.on) return; const g = this.g, P = g.player, p = P.position;
    for (const j of [...this.jobs]) { const gone = j.s.p.gone; if (P.position.distanceTo(j.o.position) < 45) j.t += dt; const u = Math.max(0, Math.min(1, j.t / 3.2)), e = u * u * (3 - 2 * u); if (j.t > 0 && j.t - dt <= 0) g.audio.play('shutter_roll', { pos: j.o.position, vol: 0.5 }); j.o.scale.y = 1 - 0.95 * e; if (gone || j.t > 4) { j.o.removeFromParent(); this.jobs.splice(this.jobs.indexOf(j), 1); if (!gone) { j.s.p.act = null; j.s.p.yaw += Math.PI; } } }
    for (const m of [...this.met]) if ((m.t -= dt) <= 0 || m.a.p.gone || m.b.p.gone) { this.met.splice(this.met.indexOf(m), 1); for (const s of [m.a, m.b]) if (!s.p.gone) { s.p.faceTo(null); s.p.look = null; } }
    this.said -= dt; this.heard -= dt; if ((this.t -= dt) > 0) return; this.t = 0.4; this.families(p); const near = this.amb.souls.filter((s) => s.p.position.distanceToSquared(p) < 900 && !s.p.down && !s.p.fleeing);
    // two walkers meet and stop for a word
    if (this.met.length < 2) for (const a of near) { if (a.job !== 'walk' || a.rest > 0 || a.goal || (this.cool.get('w' + a.p.id) ?? 0) > g.time) continue; const b = near.find((q) => q !== a && q.job === 'walk' && q.rest <= 0 && !q.goal && q.dir !== a.dir && q.p.position.distanceTo(a.p.position) < 2.3 && q.p.position.distanceTo(a.p.position) > 0.8); if (!b) continue; const t = 4 + R() * 5; this.met.push({ a, b, t }); for (const [s, o, c] of [[a, b, 'talk_a'], [b, a, 'talk_b']] as [Soul, Soul, string][]) { this.cool.set('w' + s.p.id, g.time + 90); s.rest = t; s.p.faceTo(o.p.position); s.p.look = o.p.position; void s.p.play(c, { upper: true }); } break; }
    if (shared.engaged || this.quiet() || P.state !== 'foot' || g.ui.blocking) return;
    // somebody the player passes speaks first
    if (this.said <= 0) for (const s of near) { const q = s.p, d = q.position.distanceTo(p); if (d > 3.3 || (this.cool.get('g' + this.key(q)) ?? 0) > g.time) continue; this.cool.set('g' + this.key(q), g.time + 120); const f = this.feel(q); if (f < 0 ? R() > 0.6 : f < 1 && R() > 0.3) continue; this.said = 16 + R() * 12; q.said = this.name(q, s); const role = s.job === 'shop' ? 'shop' : q.model === 'boy' ? 'boy' : q.girl ? 'girl' : q.model.startsWith('woman') ? 'woman' : 'any'; if (f < 0) { q.look = p; if (s.job === 'walk') s.dir *= -1; void g.ui.say(this.name(q, s), 'You. I will take the other side of the road.', undefined, 2.2); break; } q.look = p; if (s.job !== 'sit' && s.job !== 'wait') { s.rest = Math.max(s.rest, 2.4); q.faceTo(p); if (s.job !== 'carry') q.greet(); } setTimeout(() => { if (!q.gone) { q.look = null; q.faceTo(null); } }, 2600); const [en, fa] = pickLine(role); void g.ui.say(this.name(q, s), f > 1 ? 'There he is! Come by for tea.' : en, f > 1 || !g.settings.dari ? undefined : fa, 2.4); break; }
    if (this.heard <= 0 && this.said < 12) { const s = near.find((q) => q.job === 'chat' && q.mate && q.p.position.distanceTo(p) < 6 && q.p.position.distanceTo(p) > 2); if (s) { this.heard = 40 + R() * 30; this.said = 9; const m = this.amb.souls.find((q) => q.p === s.mate), [a, b] = pick(OVERHEARD); s.p.said = this.name(s.p, s); s.mate!.said = this.name(s.mate!, m); void g.ui.say(s.p.said, a, undefined, 2.4); void g.ui.say(s.mate!.said, b, undefined, 2.6); } }
  }
  /** Families on their rugs from late afternoon until dark. */
  private families(p: THREE.Vector3) {
    const h = this.hour, i = h > 16.2 && h < 19.7 ? PARKS.findIndex((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 100) : -1; if (this.fam) { const q = PARKS[this.fam.i]; if (i === this.fam.i || Math.hypot(q[0] - p.x, q[1] - p.z) < 30) return; this.clearFamilies(); } if (i < 0) return; const [cx, cz, r] = PARKS[i], fam = (this.fam = { i, people: [] as Person[], mats: [] as THREE.Object3D[] }), w = this.g.world; let made = 0;
    for (let t = 0; t < 24 && made < 3; t++) { const a = (t * 2.4) % 6.283, d = r * (0.35 + 0.65 * ((t * 0.37) % 1)), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (w.slopeAt(x, z) > 0.12 || w.wetAt(x, z) > 0.2 || this.amb.busyAt(x, z, 1.6) || fam.mats.some((o) => Math.hypot(o.userData.x - x, o.userData.z - z) < 5)) continue; const o = new THREE.Group(); o.userData = { x, z }; fam.mats.push(o); rugs.push({ x, z, r: 1.7 }); const yaw = a + 0.6; o.position.set(x, w.heightAt(x, z) + 0.015, z); o.rotation.y = yaw; this.g.scene.add(o); void this.g.assets.instance('props/carpet_flat.glb').then((m) => { if (m && this.fam === fam) { o.add(m); this.g.engine.adopt(o); } }); void this.g.assets.instance('props/tea_set.glb').then((m) => { if (m && this.fam === fam) { m.position.y = 0.02; o.add(m); this.g.engine.adopt(o); } });
      const men: NpcModel[] = [pick(['man_a', 'man_b', 'man_c']), pick(['woman_a', 'woman_b', 'woman_c']), 'boy']; if (made === 1) men.push('elder_man'); men.forEach((m, k) => { const b = yaw + (k * 6.283) / men.length, X = x + Math.sin(b) * 0.95, Z = z + Math.cos(b) * 0.95, q = this.spawn(m, X, Z, b + Math.PI); void q.play(m.startsWith('woman') ? 'squat' : 'sit_ground', { loop: true }); q.look = o.position.clone().setY(o.position.y + 0.7); fam.people.push(q); }); made++; }
  }
  private clearFamilies() { const f = this.fam; if (!f) return; this.fam = null; rugs.length = 0; for (const q of f.people) q.remove(); for (const o of f.mats) o.removeFromParent(); }
}
const _a = new THREE.Vector3();
