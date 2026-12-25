import * as THREE from 'three';
import type { V3 } from '../../core/types';
import { crowd, pace, type Beast } from '../../world/animals/crowd';
import { lamp, raise, sack, vec, via } from '../kit';
import { canvasTex, item, once } from '../life/things';
import type { Mission, Run } from '../run';
import { Load, N, face, turn, two } from '../story';
import { GEAR, Hill, type Truck } from './brakes';
import { Line } from './line';
import { SIT } from './props';
const S = 'Shir Agha', G = 'Bibi Gul', SACKS = 140, RED = 0x9c2a1c;
/** The street down from the upper village in the west to the valley road: 1.4 km, 148 m of fall. */
const WAY: [number, number][] = [[-1360, -1815], [-1421, -1609], [-1563, -1408], [-1647, -1185], [-1690, -1086], [-1764, -1015], [-1774, -940], [-1744, -838], [-1690, -691], [-1674, -640]];
/** After the last house the street turns right; straight on lies open sand. */
const SAND = { x: -1649, z: -583, r: 34 }, OUT: [number, number][] = [[-1672, -618], [-1664, -598], [-1651, -584], [-1636, -575]];
type Say = [string, string, string?][];
type Beats = [number, number, Say][];
/** Said when he comes past a place, x and z. */
const UPPER: Beats = [
  [-1376, -1755, [[S, 'Third gear holds her on this hill. In fourth she falls, and we fall with her.', 'گیر سه نگاهش می‌کنه. در گیر چهار می‌افته، ما هم همرایش.']]],
  [-1419, -1655, [[S, 'Bend! It goes right. Slow down before it, not in it!', 'گولایی! دست راست. پیش از گولایی آهسته، نی در گولایی!']]],
  [-1478, -1549, [[G, 'When I was small, this was a donkey path. And in the hard winters everybody hid something.', 'وقتی خرد بودم، اینجه راه خر بود. در زمستان‌های سخت هر کس یک چیز پت می‌کد.'], [G, 'My father hid flour. My mother hid her books.', 'پدرم آرد پت کد، مادرم کتاب‌هایش را.'], [N, 'And you, Khala?', 'تو چی، خاله؟'], [G, 'I was a child. I took the one thing that was small enough.', 'مه طفل بودم. همو یک چیز را گرفتم که خرد بود.']]],
  [-1650, -1236, [[S, 'There is ice in the shade. Brake before it. On it, do nothing at all.', 'در سایه یخ است. پیش از یخ برک بگیر، سر یخ هیچ کار نکو.']]],
];
const LOWER: Beats = [
  [-1684, -1088, [[N, 'Where is it now, Khala?', 'حالی کجاست، خاله؟'], [G, 'First the potatoes.', 'اول کچالو.']]],
  [-1737, -1047, [[S, 'Here the road forgot where it was going. Left at the crossing, and slowly!', 'اینجه سرک یادش رفت کجا می‌رفت. سر چهارراهی دست چپ، آهسته!']]],
  [-1769, -980, [[S, 'Now it gets steep.', 'حالی سرپایان می‌شه.'], [G, 'And before, what was that?', 'پیشتر چی بود؟']]],
];
/** Ice: from, to in metres after the place, width. */
const ICE: [number, number, number][] = [[-1650, -1206, 16], [-1768, -905, 14]];
const FLOCK = { x: -1592, z: -1368 };
const say = (m: Run, list: Say) => m.chat(list);
/** White patches that lie on the road like a skin. */
const frost = once(() => new THREE.MeshStandardMaterial({ color: 0xe9f1f6, roughness: 0.13, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: canvasTex(128, 512, (x) => { x.clearRect(0, 0, 128, 512); for (let i = 0; i < 260; i++) { const a = 64 + (Math.random() + Math.random() - 1) * 50, b = 40 + Math.random() * 432, r = 8 + Math.random() * 26, q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, 'rgba(236,244,250,.2)'); q.addColorStop(1, 'rgba(236,244,250,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 512); } x.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 46; i++) { x.lineWidth = 0.5 + Math.random(); x.beginPath(); const a = 20 + Math.random() * 88, b = 60 + Math.random() * 390; x.moveTo(a, b); x.lineTo(a + (Math.random() - 0.5) * 50, b + (Math.random() - 0.5) * 60); x.stroke(); } }) }));
function ice(m: Run, L: Line, s: number, len: number, w = 4.4) {
  const W = m.g.world, n = Math.ceil(len), k = 6, q = new THREE.PlaneGeometry(1, 1, k, n), p = q.attributes.position; for (let j = 0; j <= n; j++) for (let i = 0; i <= k; i++) { const a = L.at(s + (j / n) * len, (i / k - 0.5) * w); p.setXYZ(j * (k + 1) + i, a.x, W.heightAt(a.x, a.z) + 0.035, a.z); } const ix = q.index!; q.computeVertexNormals(); if (q.attributes.normal.getY(8) < 0) { for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } q.computeVertexNormals(); } const o = new THREE.Mesh(q, frost()); o.receiveShadow = true; m.g.scene.add(o); m.g.engine.adopt(o); m.after(() => { o.removeFromParent(); q.dispose(); });
}
/** Sheep on the road. They know a horn when they hear one, and jump aside when nobody sounds it. */
class Flock {
  list: { b: Beast; tx: number; tz: number; v: number; wait: number }[] = []; gone = false; private t = 0; mid: V3;
  constructor(private m: Run, L: Line, public s: number, n = 12) {
    const g = m.g, c = crowd(g), o = L.at(s); this.mid = vec({ x: o.x, y: g.world.heightAt(o.x, o.z), z: o.z }); for (let i = 0; i < n; i++) { const b = c.add('sheep'), a = L.at(s + ((i * 5) % n) * 0.85 - n * 0.4, ((i * 7) % 6) * 0.95 - 2.4), side = i % 3 ? 1 : -1, e = L.at(s + ((i * 5) % n) * 1.1 - n * 0.4, side * (5 + (i % 4))); b.scale = i % 5 === 4 ? 0.64 : 0.94 + (i % 4) * 0.04; b.x = a.x; b.z = a.z; b.y = g.world.floorAt(a.x, a.z); b.yaw = i * 2.1; b.clip = i % 2 ? 'graze' : 'idle'; this.list.push({ b, tx: e.x, tz: e.z, v: 0, wait: i * 0.09 }); } m.each((dt) => this.tick(dt), true); m.after(() => { for (const q of this.list) c.drop(q.b); });
  }
  go(scared: boolean) { if (this.gone) return; this.gone = true; this.t = scared ? 1 : 0; this.m.g.audio.play('sheep', { pos: this.mid, vol: 0.9 }); }
  private tick(dt: number) {
    const g = this.m.g, info = crowd(g).info('sheep'); for (const q of this.list) { const b = q.b, dx = q.tx - b.x, dz = q.tz - b.z, d = Math.hypot(dx, dz); if (this.gone) q.wait -= dt * (this.t ? 4 : 1); const want = this.gone && q.wait <= 0 && d > 0.3 ? (this.t ? 5 : 2.6) * Math.min(1, d) : 0; q.v += (want - q.v) * Math.min(1, dt * 7); if (q.v > 0.05) { b.x += (dx / d) * q.v * dt; b.z += (dz / d) * q.v * dt; const e = Math.atan2(dx, dz) - b.yaw; b.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 9); b.y = g.world.floorAt(b.x, b.z, b.y + 1); } pace(b, info, q.v, this.gone ? 'alert' : b.seed < 0.5 ? 'graze' : 'idle'); }
  }
}
/** The sacks one can see: the last wall of them, at the open back of the truck. */
class Pile extends Load {
  add(o: THREE.Object3D) { const i = this.on.length, k = i % 4, row = i >> 2; o.removeFromParent(); this.car.cargo.add(o); o.position.set((k - 1.5) * 0.49 + (row % 2 ? 0.05 : -0.05), 0.03 + row * 0.28, BACK + (((i * 7) % 5) - 2) * 0.03); o.rotation.set(0, Math.sin(i * 2.3) * 0.14, 0); this.on.push(o); }
}
/** Middle of the last row, from the middle of the bed. */ const BACK = -1.72;
const line = (m: Run) => { if (m.data.line) return m.data.line as Line; const p = via(m.g, WAY); while (p.length > 1 && p[p.length - 1][1] > OUT[0][1] - 6) p.pop(); return (m.data.line = new Line([...p, ...OUT], 3)); };
const mark = (m: Run, x: number, z: number) => line(m).near(x, z).s;
/** The truck with its load, `s` metres down the road. */
function load(m: Run, s: number) {
  const L = line(m), a = L.at(s), y = m.g.world.floorAt(a.x, a.z), v = m.car('truck', 'truck', { ...a, y }, { look: 'jingle', color: RED, health: 260 }) as Truck, P = new Pile(m, v); for (let i = 0; i < 16; i++) P.add(sack()); m.data.pile = P; m.data.lost ??= 0; return v;
}
const START = 22;
/** Everything on the road before he comes. */
function dress(m: Run) { if (m.data.flock) return; const L = line(m); m.data.flock = new Flock(m, L, mark(m, FLOCK.x, FLOCK.z)); for (const [x, z, l] of ICE) { const s = mark(m, x, z); ice(m, L, s, l); (m.data.ice ??= []).push([s, s + l]); } }
/** Behind the wheel, with the two others on the seat. */
async function aboard(m: Run, v: Truck, gear: number, heat: number) {
  const g = m.g; dress(m); for (const k of ['shir', 'bibi']) { m.people.get(k)?.remove(); m.people.delete(k); } const h = (m.data.hill = new Hill(m, v, gear)); h.heat = heat; h.jumped = () => { if (m.data.told) return; m.data.told = true; say(m, [[S, 'She threw the gear out! Slow her down, then push it in again!', 'گیر را پرتاب کد! آهسته‌اش کو، باز بینداز!']]); }; if (g.player.vehicle !== v) g.vehicles.enter(v); g.player.setControl(true); /* the scene before it held him still */ g.player.camera.yaw = v.yaw; g.player.camera.pitch = -0.16;
}
/** One half of the road down. Ends when `done` says so. */
async function down(m: Run, talk: Beats, done: (s: number) => boolean) {
  const g = m.g, I = g.input, L = line(m), v = m.cars.get('truck') as Truck, h = m.data.hill as Hill, P = m.data.pile as Pile, F = m.data.flock as Flock, D = m.data, list = talk.map(([x, z, t]) => ({ s: mark(m, x, z), t })), hose = mark(m, -1752, -862), last = mark(m, -1681, -668); let s = L.near(v.position.x, v.position.z).s, shown = '', horn = 0, grind = -9, off = 0, flip = 0; const warn = (t: Say) => { if (g.time - grind > 7) { grind = g.time; say(m, t); } };
  m.data.s = s; const show = () => { const t = `${h.name} gear. ${h.pedal ? '' : 'Space is the hand brake. '}Q lower, E higher. ${SACKS - D.lost} sacks`; if (t + D.straight !== shown) { shown = t + D.straight; m.goal(D.straight ? 'Straight on, into the sand' : 'Bring the potatoes down', t); } }; show(); /* where the street goes, a little ahead of the truck */ m.mark('goal', () => { const a = L.at(Math.min(L.len, s + 70)); return vec({ x: a.x, y: g.world.heightAt(a.x, a.z) + 1.2, z: a.z }); }, 'objective'); m.after(() => { g.ui.meter(null); g.ui.timer(null); }, true);
  P.onLose = () => { D.lost++; if (D.lost % 3 === 1) say(m, [[[G, 'That was one of mine.', 'او از مه بود.'], [S, 'The hill also wants to eat.', 'کوه هم نان می‌خوایه.'], [G, 'I count, boy. I count.', 'مه حساب می‌کنم، بچیم.']][Math.floor(D.lost / 3) % 3] as Say[number]]); };
  m.on('vehicle:crash', (e) => { if (!m.over && e.v === v && e.power > 4.5) { P.cool = Math.min(P.cool, 0); P.drop(e.power); } });
  await m.until((dt) => {
    const p = v.position, V = Math.abs(v.speed), n = L.near(p.x, p.z, s, 60, 30); if (n.off < 40) s = D.s = n.s; off = n.off; if (g.player.vehicle === v) { for (const [k, d] of [['KeyQ', -1], ['KeyE', 1]] as const) if (I.pressed(k)) { const r = h.shift(d); if (r === 'fast') warn([h.pedal ? [S, `Too fast for ${GEAR[h.gear - 2].toLowerCase()} gear! First the pedal, then the stick!`, 'تیز است! اول برک، باز گیر!'] : [S, 'Too fast! First the hand brake, then the stick!', 'تیز است! اول برک دستی، باز گیر!']]); } if (I.pressed('KeyH')) horn = 1.2; } horn -= dt; h.sand = Math.hypot(p.x - SAND.x, p.z - SAND.z) < SAND.r && off > -1 && s > last + 20 ? 1 : 0; h.ice = (D.ice as [number, number][]).some(([a, b]) => s > a - 2 && s < b + 2 && off < 3.2); h.tick(dt);
    D.left -= dt; g.ui.timer(Math.max(0, D.left)); const t = h.heat; g.ui.meter(!h.pedal ? 'The pedal is dead. Only the engine holds her' : t < 0.3 ? 'The brakes are cold' : t < 0.55 ? 'The brakes are warm' : t < 0.8 ? 'The brakes are hot and weak. Let the engine work' : 'The brakes are burning. Nothing holds her!', Math.max(0, 1 - t), t > 0.55 || !h.pedal ? 1 : 0.999); show();
    /* a bend taken too fast takes a sack */ if (V > 5 && Math.abs(v.speed * v.yawRate) > 4.4 && v.onGround > 0.7) P.drop(0.5);
    while (list.length && s > list[0].s) say(m, list.shift()!.t);
    if (!F.gone) { const d = F.s - s; if (d < 130 && !D.sheep) { D.sheep = true; say(m, [[S, 'Sheep on the road! The horn! What did I pay for that horn?', 'گوسفند! هارن کو! پیسهٔ هارن را برای چی دادم؟']]); g.ui.toast('Sheep on the road', 'H sounds the horn. Give them time to go.'); } if (horn > 0 && d < 95) { F.go(false); say(m, [[S, 'You hear that? From Kandahar to here they know this horn.', 'شنیدی؟ از قندهار تا اینجه ای هارن را می‌شناسن.']]); } else if (d < 9 + V * 0.9 && d > -4) { F.go(true); P.cool = 0; P.drop(0.5); say(m, [[G, 'The sheep have better brakes than you.', 'برک گوسفندها از تو بهتر است.']]); } }
    if (h.pedal && s > hose) { h.pedal = false; g.audio.play('string_snap', { pos: p, vol: 0.9, rate: 0.6 }); g.audio.play('steam', { pos: p, vol: 0.7 }); g.audio.music('chase'); say(m, [[N, 'The pedal is on the floor.', 'پیدل برک به زمین رسید.'], [S, 'That is the hose. I wanted to buy a hose.', 'پیپ برک است. می‌خواستم یک پیپ بخرم.'], [G, 'Then let the engine do it. My donkey has no brakes either.', 'خی ماشین نگاهش کنه. خر مه هم برک نداره.']]); g.ui.toast('No brakes', 'Second gear, now. Space pulls the hand brake: a little, and not for long.'); }
    if (!D.straight && s > last) { D.straight = true; m.mark('goal', () => vec({ x: SAND.x, y: g.world.heightAt(SAND.x, SAND.z), z: SAND.z }), 'objective', 'The sand', true); say(m, [[S, 'Not the bend! Straight on, into the sand!', 'گولایی نی! راست برو، در ریگ!']]); }
    if (v.dead || v.health <= 0) m.fail('The truck lies across the road, and forty families stand round it and count their sacks.'); else if (D.left <= 0) m.fail('The frost was faster. Forty families, one long winter, and a truck full of black potatoes.'); flip = v.up.y < 0.4 ? flip + dt : 0; if (flip > 1.5) m.fail('The truck lies on its side. Potatoes roll very well. Slow down before the bend: second gear helps.'); else if (off > 22 && !h.sand) m.fail('The truck left the road. Potatoes roll very well. Slow down before the bend: second gear helps.');
    return done(s) && !m.over;
  });
}
const enter = async (m: Run, s: number, gear: number, heat: number, left: number) => { const v = load(m, s), a = line(m).at(s); m.put({ x: a.x + Math.cos(a.yaw) * 3, z: a.z - Math.sin(a.yaw) * 3, y: m.g.world.floorAt(a.x + Math.cos(a.yaw) * 3, a.z - Math.sin(a.yaw) * 3), yaw: a.yaw }); m.data.left = left; await aboard(m, v, gear, heat); };
export const hot: Mission = {
  id: 'hot', title: 'Hot Brakes', dari: 'برک داغ', sub: 'Everything on this truck is new except the brakes.', at: 'upper_village', hour: 16.9, traffic: 0, ambient: 0.35, heat: false, sky: { season: 'autumn', weather: 'clear' }, pay: 0,
  steps: [
    { id: 'load', back: (m) => { const L = line(m); load(m, START); dress(m); const a = L.at(START + 7.4, 2.2); m.put({ ...a, y: m.g.world.floorAt(a.x, a.z), yaw: a.yaw + 0.4 }); }, enter: async (m) => {
      const g = m.g, P = g.player, L = line(m), v = m.cars.get('truck') as Truck, q = (s: number, r: number, yaw: number) => { const a = L.at(START + s, r); return { ...a, yaw: a.yaw + yaw, y: g.world.floorAt(a.x, a.z) }; }; g.audio.music('explore'); v.setAi({ mode: 'park' }); const s = m.person('shir', 'man_c', S, q(9.2, 1.6, Math.PI), { look: 1 }), b = m.person('bibi', 'woman_a', G, q(8.4, 3.6, Math.PI + 0.7), { look: 5 }); face(m, s); face(m, b); turn(m, s.position); const c = two(m, () => P.position, () => s.position), y = L.at(START).yaw, f = (d: number, r: number, h: number): [number, number, number] => { const a = L.at(START + d, r); return [a.x, Math.max(v.position.y + h, g.world.floorAt(a.x, a.z) + 1), a.z]; };
      await m.scene([
        { cam: { from: f(17, -4.5, 1.7), to: f(14.5, -4, 1.9), look: [v.position.x, v.position.y + 1.9, v.position.z], fov: 42, dur: 9, ease: 'linear' }, who: S, text: 'The paint is new. The horn is new. The brakes came with the truck.', dari: 'رنگش نو است، هارنش نو است. برک از خود موتر است.', secs: 5.4 },
        { cam: c.a, who: N, text: 'And your hand?', dari: 'دستت چی شده؟', secs: 2.2 },
        { cam: c.b, who: S, text: 'I polished the horn and fell off. Forty families, a hundred and forty sacks. Tonight comes the first frost, and a frozen potato is a black potato.', dari: 'هارن را پاک می‌کدم، افتادم. چهل خانه، یک‌صد و چهل بوجی. امشب یخ می‌زنه، کچالوی یخ‌زده سیاه می‌شه.', secs: 9 },
        { cam: () => m.shot(() => b.position, b.yaw, { az: 0.45, d: 1.8, h: 1.45, look: 1.35, fov: 38 }), who: G, text: 'Eleven of them are mine. I sit in front.', dari: 'یازده‌تایش از مه است. مه پیش می‌شینم.', secs: 3.8 },
        { cam: c.a, who: N, text: 'Khala Gul. You said I should ask again when the potatoes are in.', dari: 'خاله گل، گفته بودی وقتی کچالو جمع شد پرسان کنم.', secs: 4.6 },
        { cam: () => m.shot(() => b.position, b.yaw, { az: -0.4, d: 1.6, h: 1.45, look: 1.38, fov: 35 }), who: G, text: 'Are they in?', dari: 'جمع شده؟', secs: 2.2 },
        { cam: c.b, who: S, text: 'Listen. The more you brake, the hotter they get. The hotter they get, the less they brake. Short on the pedal. A low gear. Let the engine hold her.', dari: 'گوش کو. هر قدر برک بگیری داغ می‌شه، داغ که شد نمی‌گیره. برک کوتاه، گیر پایان. بان که ماشین نگاهش کنه.', secs: 9.4 },
        { cam: c.a, who: N, text: 'And when they are too hot?', dari: 'اگر بسیار داغ شد؟', secs: 2.6 },
        { cam: c.b, who: S, text: 'Then sound the horn. It is a very good horn.', dari: 'باز هارن کو. هارنش بسیار خوب است.', secs: 3.4 }, { secs: 0.4 },
      ]); void y; m.still(); await m.guard(g.ui.fade(1, 0.5)); v.setAi(null); m.data.left = 300; await aboard(m, v, 2, 0.06); g.ui.letterbox(false); g.ui.hud(true); P.camera.release(); await m.wait(0.3); void g.ui.fade(0, 0.6);
    } },
    { id: 'upper', back: (m) => enter(m, START, 2, 0.06, 300), enter: async (m) => { m.g.ui.toast('Gears', 'Q shifts down, E shifts up. Down only works when she is slow enough.'); const s1 = mark(m, -1660, -1118); await down(m, UPPER, (s) => s > s1); m.data.gone = 1; } },
    { id: 'lower', back: (m) => enter(m, mark(m, -1660, -1118), 2, 0.3, 210), enter: async (m) => {
      const v = m.cars.get('truck') as Truck, end = mark(m, -1674, -640); await down(m, LOWER, (s) => s > end - 4 && Math.abs(v.speed) < 0.7); m.g.ui.unmark('goal'); m.g.audio.play('steam', { pos: v.position, vol: 0.9 }); say(m, [[S, 'She stands.', 'ایستاد.'], [G, 'You may breathe now, Shir Agha.', 'حالی نفس بکش، شیرآغا.']]); await m.wait(3.4);
    } },
    { id: 'sand', back: (m) => { const L = line(m); m.data.lost ??= 0; load(m, L.len - 14); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.7)); g.ui.hush(); (m.data.hill as Hill | undefined)?.end(); if (P.vehicle) g.vehicles.exit(); const v = m.cars.get('truck') as Truck, W = g.world, lost = m.data.lost as number, Y = 2.1, X0 = SAND.x, Z0 = SAND.z, q = (r: number, f: number, yaw = 0) => { const x = X0 - Math.cos(Y) * r + Math.sin(Y) * f, z = Z0 + Math.sin(Y) * r + Math.cos(Y) * f; return { x, z, y: W.floorAt(x, z), yaw: Y + yaw }; }; v.place(q(-0.2, -5.4).x, q(-0.2, -5.4).z, Y + Math.PI / 2 - 0.25); (m.data.pile as Pile).on.forEach((o) => (o.visible = false)); g.sky.set(19.7);
      const stack = new THREE.Group(); for (let i = 0; i < 22; i++) { const o = sack(), row = i < 12 ? 0 : i < 19 ? 1 : 2, k = i - [0, 12, 19][row], a = q(-3.1 + (k % 4) * 0.8 + row * 0.35 + (row ? 0.1 : 0), -2.2 - Math.floor(k / 4) * 0.62 - row * 0.12, 0); o.position.set(a.x, a.y + row * 0.27 + 0.01, a.z); o.rotation.y = Y + Math.sin(i * 3.1) * 0.12; stack.add(o); } g.scene.add(stack); g.engine.adopt(stack);
      const b = m.person('bibi', 'woman_a', G, q(-0.7, 0), { anim: SIT, look: 5 }), s = m.person('shir', 'man_c', S, q(1.5, -0.7, -0.5), { look: 1 }), me = q(0.15, 1.95, Math.PI); P.teleport(me.x, me.z, me.yaw, me.y); void P.play('sit_ground', { loop: true }); s.faceTo(P.position); for (const [i, [r, f, w, n]] of ([[-4.4, -1.2, 0.5, 'man_a'], [-5.2, -0.1, 0.9, 'elder_man'], [3.4, -2.2, -0.6, 'boy']] as const).entries()) m.person('street' + i, n, ['Neighbour', 'Old man', 'Boy'][i], q(r, f, w), { look: i + 1 }).faceTo(vec(q(0, 0))); const la = lamp(true), lp = q(0.75, 0.75); la.position.set(lp.x, lp.y, lp.z); g.scene.add(la); const beam = g.heritage.lantern(true); if (beam) { beam.pos.set(lp.x, lp.y + 0.8, lp.z); beam.k = 0.8; } const mine = raise(P, item('tea'), true), hers = raise(b, item('tea'), true); m.after(() => { la.removeFromParent(); stack.removeFromParent(); g.heritage.lantern(false); mine.end(); hers.end(); void P.play(null); }); m.after(() => { for (const o of (m.data.pile as Pile).on) o.visible = true; });
      g.audio.music('explore'); await m.wait(0.6); void g.ui.fade(0, 0.8); const c = two(m, () => P.position, () => b.position, true), wide = q(7, 5.5), to = q(5.6, 4.8), mid = q(-0.5, -1.2); const n = SACKS - lost;
      await m.scene([
        { cam: { from: [wide.x, wide.y + 2.3, wide.z], to: [to.x, to.y + 1.9, to.z], look: [mid.x, mid.y + 1, mid.z], fov: 44, dur: 9, ease: 'linear' }, who: S, text: lost ? `${n} sacks, and not one of them black. The other ${lost === 1 ? 'one belongs' : lost + ' belong'} to the hill.` : 'A hundred and forty sacks, and not one of them black. The whole street carried.', dari: lost ? 'یک بوجی هم سیاه نشد. باقی از کوه است.' : 'یک‌صد و چهل بوجی، یکیش هم سیاه نشد. تمام کوچه بار کشید.', secs: 5.6 },
        { cam: c.b, who: G, text: 'The potatoes are in. Now you may ask.', dari: 'کچالو جمع شد. حالی پرسان کو.', secs: 4 },
        { cam: c.a, who: N, text: 'Where is it, Khala?', dari: 'کجاست، خاله؟', secs: 2.6 },
        { cam: c.b, who: G, text: 'You ask where. The man with the clean car asks how much.', dari: 'تو می‌گویی کجاست. نفر موترپاک می‌گویه چند است.', secs: 4.6 },
        { cam: () => m.shot(() => b.position, b.yaw, { az: -0.5, d: 1.5, h: 1, look: 0.86, fov: 34 }), who: G, text: 'That winter people broke things and sold the pieces. A hand lay in the dust, no bigger than mine. I wrapped it in my scarf.', dari: 'او زمستان مردم می‌شکستند و توته‌هایش را می‌فروختند. یک دست در خاک افتاده بود، کلانی دست خودم. در دستمالم پیچاندم.', secs: 8.4 },
        { cam: c.a, who: N, text: 'And then?', dari: 'باز؟', secs: 2 },
        { cam: c.b, who: G, text: 'Then I climbed. It is still in the cliff, beside Shahmama. Where a girl could climb, and an old woman cannot.', dari: 'باز بالا شدم. هنوز در کوه است، پهلوی شهمامه. جایی که یک دختر بالا شده می‌تانه، یک پیرزن نی.', secs: 7.4 },
        { cam: c.both, secs: 2.6, do: () => mine.up(1.6) },
        { cam: () => m.shot(() => s.position, s.yaw, { az: 0.4, d: 1.9, h: 1.5, look: 1.4, fov: 38 }), who: S, text: 'Tomorrow I buy a hose.', dari: 'صبا یک پیپ برک می‌خرم.', secs: 2.8 },
        { cam: c.b, who: G, text: 'He said that in spring.', dari: 'ای گپ را در بهار هم زده بود.', secs: 2.8 }, { secs: 1.4 },
      ]); m.data.pay = Math.max(300, 800 - lost * 40);
    } },
  ],
};
