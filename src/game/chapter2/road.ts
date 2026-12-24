import * as THREE from 'three';
import type { Npc, NpcModel, V3 } from '../../core/types';
import { lamp, phone, raise, spot, vec, via } from '../kit';
import { item } from '../life/things';
import type { Mission, Run } from '../run';
import { K, N, Z, face, turn } from '../story';
import type { Truck } from './brakes';
import { Line } from './line';
import { Ear, lantern, where } from './night';
import { SIT, biscuits } from './props';
import { Cord } from './rope';
import { Drifts, Poles, Tow, blanket, blow, digs, pile, slack, type Drift } from './snow';
const L2 = 'Nilofar', R = 'Rahim', W = 'The Guest', E = 'Old man', A = 'Woman', PAINT = 0xd8d3c6, UP = new THREE.Vector3(0, 1, 0);
type Body = Truck & { beam: boolean; dust: number; pose(x: number, z: number, yaw: number, p: V3, q: THREE.Quaternion, y?: number): void; setKin(on: boolean): void; prev(): void; kinMove(p: V3, q: THREE.Quaternion, v: number, steer: number): void };
type Talk = [string, string, string?][];
/** The real road east out of the town: past the crossing and on towards Shibar and Kabul. */
const WAY: [number, number][] = [[1318, -240], [1600, -295], [1812, -136], [2045, -50]];
/** Here the drift is higher than the bonnet. Not further east: the map ends at x 2033, and the pickup pulls the bus fifty metres on from here. */ const WALL = { x: 1960, z: -77.4 };
/** Drifts: metres along the road, from and to metres right of the middle, length, height. */
const HEAPS: [number, number, number, number, number][] = [[62, -5.4, 0.8, 11, 0.62], [128, -1.4, 5.4, 12, 0.6], [292, -5.6, 5.6, 9, 0.42], [366, -5.4, 1.4, 14, 0.7], [438, -5.6, 5.6, 10, 0.5], [512, -1.6, 5.4, 15, 0.75], [590, -5.6, 5.6, 12, 0.56], [650, -5.4, 0.6, 12, 0.72], [706, -5.6, 5.6, 9, 0.52]];
/** Said on the phone while he drives, until there is no phone any more. */
const PHONE: [number, Talk][] = [
  [14, [[L2 + ' (phone)', 'What do you see?', 'چی می‌بینی؟'], [N, 'One pole. And something that wants to be a second pole.', 'یک پایه. و یک چیز که می‌خواهد پایهٔ دوم شوه.']]],
  [140, [[L2 + ' (phone)', 'At the crossing turn right. Left is the river, and it does not look like a river today.', 'سر چهارراهی دست راست. دست چپ دریا است و امروز به دریا نمی‌مانه.']]],
  [262, [[L2 + ' (phone)', 'The driver is Rahim. He talks from here to Kabul without a comma. If you stop and hear nobody talking, it is not his bus.', 'دریور رحیم است. از اینجه تا کابل یک‌ریز گپ می‌زنه. اگر ایستادی و گپ نشنیدی، موتر او نیست.']]],
  [404, [[N, 'The snow comes from the side now.', 'حالی برف از پهلو میایه.'], [L2 + ' (phone)', 'Then the poles are your road. Forget the road. If the phone goes, you …', 'باز سرک تو همو پایه‌ها است. سرک را یادت بره. اگر تلفون قطع شد، تو …'], [N, 'If the phone goes, what?', 'اگر تلفون قطع شد، چی؟']]],
];
const lane = (m: Run) => (m.data.line ??= new Line(via(m.g, WAY))) as Line;
const wall = (m: Run) => (m.data.wall ??= lane(m).near(WALL.x, WALL.z).s) as number;
const ground = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
/** Where the bus lies: off the road on the right, its nose back towards it. */
const berth = (m: Run) => { const a = lane(m).at(wall(m) + 30, 20), yaw = a.yaw + 0.85; return ground(m, a.x, a.z, yaw); };
/** The way the bus takes when somebody pulls it. */
const track = (m: Run) => { if (m.data.track) return m.data.track as Line; const L = lane(m), s = wall(m) + 30, p: [number, number][] = [[20, 0], [16.2, 3.3], [12.4, 6.7], [8.7, 10], [5.4, 13.2], [3, 17], [1.8, 21.5], [1.4, 27], [1.4, 34], [1.4, 44], [1.4, 60]].map(([r, f]) => { const a = L.at(Math.min(L.len, s + f), r); return [a.x, a.z]; }); return (m.data.track = new Line(p, 1.5)) as Line; };
/** To the right and in front of somebody who looks out of the side door of the bus, where the wind does not reach. */
const lee = (m: Run, r: number, f: number, yaw = 0) => { const b = berth(m), Y = b.yaw - Math.PI / 2, x = b.x + Math.sin(Y) * (f + 2.4) - Math.cos(Y) * r, z = b.z + Math.cos(Y) * (f + 2.4) + Math.sin(Y) * r; return ground(m, x, z, Y + yaw); };
/** Inside the tea house, on the long bench at the back wall: `r` to the right of somebody who comes in, `f` metres from the door. */
const inn = (m: Run, r: number, f = 10.5, yaw = 0) => { const d = spot(m.g, 'teahouse_door'); return { x: d.x + Math.sin(d.yaw) * f - Math.cos(d.yaw) * r, z: d.z + Math.cos(d.yaw) * f + Math.sin(d.yaw) * r, y: d.y + 0.43, yaw: d.yaw + yaw }; };
/** Pictures of somebody on that bench. */
const sat = (m: Run, w: { position: V3; yaw: number }, az: number, d = 1.75, h = 1.03) => () => m.shot(() => w.position, w.yaw, { az, d, h, look: 0.76, fov: 36 });
const air = (m: Run, metres: number) => { m.g.sky.dense = Math.max(0, 50000 / metres - 385); };
/** The road under snow. Only on a black screen. */
function dress(m: Run, metres: number, hour: number) {
  if (m.g.sky.time < hour) m.g.sky.set(hour); air(m, metres); m.g.ui.chart(false); if (m.data.drifts) return; const L = lane(m), w = wall(m), g = m.g; m.after(() => { g.sky.dense = 0; });
  m.data.poles = new Poles(m, L, 5.7, 17, (s, side) => (side > 0 && s > w - 6 && s < w + 58) /* the bus took them with it */ || (Math.floor(s / 17) * 7 + side) % 9 === 0 || (s > 176 && s < 212) /* the crossing */);
  m.data.drifts = new Drifts(m, L, [...HEAPS.map(([s, a, b, len, h]): Drift => ({ s, a, b, len, h, left: 1 })), { s: w + 4, a: -7, b: 9, len: 15, h: 1.5, left: 1 }]); m.data.loop = g.audio.loop('gust', { vol: 0 }); m.after(() => m.data.loop.stop(0.5));
}
/** How hard it blows now; the sound follows. */
const wind = (m: Run) => { const w = blow(m.g.time); m.data.loop?.set({ vol: 0.25 + w * 1.1, rate: 0.9 + 0.2 * w }); return w; };
function pickup(m: Run, s: number) { const a = lane(m).at(s, 1.6), v = m.car('hilux', 'hilux', ground(m, a.x, a.z, a.yaw), { color: PAINT, health: 240 }) as Body; v.dust = 0; v.place(a.x, a.z, a.yaw); v.setAi(null); return v; }
/** The bus, held by the snow. */
function bus(m: Run, at = 0) {
  const old = m.cars.get('bus') as Body | undefined; const v = old ?? (m.car('bus', 'van', berth(m), { look: 'minibus', color: 0xe9e4d6, locked: true }) as Body); v.dust = 0.5; v.setAi(null); v.setKin(true); const p = new THREE.Vector3(), q = new THREE.Quaternion(), tip = new THREE.Quaternion(), T = track(m); m.data.along = at;
  const put = (s: number, speed: number, deep: number) => { const a = T.at(s); v.prev(); v.pose(a.x, a.z, a.yaw, p, q); p.y -= 0.22 * deep; q.multiply(tip.setFromAxisAngle(UP.clone().set(0, 0, 1), -0.09 * deep)); v.kinMove(p, q, speed, 0); }; m.data.move = put; put(at, 0, 1); v.place(T.at(at).x, T.at(at).z, T.at(at).yaw); put(at, 0, 1); return v;
}
const FOLK: [string, NpcModel, string, number, number, number, number][] = [['rahim', 'man_c', R, 3, -1.6, 0.1, 0.85], ['elder', 'elder_man', E, 4, -1.0, -0.95, 0.25], ['aunt', 'woman_c', A, 6, -0.25, -1.0, 0.1], ['kid', 'boy', 'Boy', 3, 0.4, -1.0, 0], ['aunt2', 'woman_c', A, 3, 1.35, -0.05, -0.7], ['guest', 'man_b', W, 5, 2.55, -0.85, -0.45]];
/** They sit where the wind does not come, round the one lamp. */
function folk(m: Run) { for (const [id, mo, name, look, r, f, y] of FOLK) m.person(id, mo, name, lee(m, r, f, y), { anim: SIT, look }); }
const wheel = (m: Run, i: number) => { const v = m.cars.get('bus') as Body, w = v.wheelsLocal[i], c = Math.cos(v.yaw), s = Math.sin(v.yaw), k = Math.sign(w.x) || 1, o = (d: number) => { const x = w.x + k * d; return { x: v.position.x + x * c + w.z * s, z: v.position.z - x * s + w.z * c }; }; const a = o(0.35), b = o(1.55); return { at: ground(m, a.x, a.z), stand: ground(m, b.x, b.z, Math.atan2(a.x - b.x, a.z - b.z)) }; };
type Heap = ReturnType<typeof pile> & { k: number; i: number };
const heaps = (m: Run) => (m.data.heaps ??= (m.cars.get('bus') as Body).wheelsLocal.map((_, i): Heap => { const a = wheel(m, i).at; return { ...pile(m, a.x, a.z, 0.95, 0.72), k: 1, i }; })) as Heap[];
/** One needle that swings; the shovel is full at its right end. */
class Beat {
  private el = document.createElement('div'); private t = 0; private lock = 0; k = 0;
  constructor(private m: Run) { this.el.className = 'b-beat'; this.el.innerHTML = '<i></i><b></b>'; m.g.ui.over(this.el); }
  /** null: nothing, else how good the stroke was, 0..1. */
  tick(dt: number, speed: number) { this.t += dt * speed; this.lock -= dt; const f = this.t % 1; this.k = f < 0.62 ? f / 0.62 : 1 - (f - 0.62) / 0.38; this.el.style.setProperty('--k', this.k.toFixed(3)); const I = this.m.g.input; if (this.lock > 0 || !(I.pressed('Space') || I.pressed('KeyE'))) return null; this.lock = 0.42; const good = this.k > 0.76; this.el.className = 'b-beat ' + (good ? 'good' : 'bad'); setTimeout(() => (this.el.className = 'b-beat'), 260); return good ? 1 : this.k > 0.5 ? 0.45 : 0.1; }
  end() { this.m.g.ui.over(null); }
}
const puff = (v: Body, x: number, y: number, z: number, n = 6) => { for (let i = 0; i < n; i++) v.x.fx.puff('exhaust', x, y, z, (Math.random() - 0.5) * 1.8, 0.8 + Math.random(), (Math.random() - 0.5) * 1.8, 0.28, 0.5, 1.6, y - 0.4); };
export const road: Mission = {
  id: 'road', title: 'White Road', dari: 'سرک سفید', sub: 'The bus to Kabul left at nine. It has not arrived anywhere.', at: 'teahouse_door', hour: 5.6, traffic: 0, ambient: 0, heat: false, sky: { season: 'winter', weather: 'blizzard' }, pay: 0,
  steps: [
    { id: 'call', back: (m) => { m.put('teahouse_door'); }, enter: async (m) => {
      const g = m.g, P = g.player, me = inn(m, -0.95, 10.5, -Math.PI / 2 - 0.45); g.audio.music('tense'); const k = m.person('kaka', 'elder_man', K, inn(m, 0.95, 10.5, Math.PI / 2 + 0.45), { anim: 'sit_ground' }); void k.play('sit_ground', { loop: true }); P.teleport(me.x, me.z, me.yaw, me.y); void P.play('sit_ground', { loop: true }); m.after(() => void P.play(null), true); k.faceTo(P.position);
      const ring = raise(P, phone()), glass = raise(k, item('tea'), true); ring.up(1e9, true); m.after(() => { ring.end(); glass.end(); }, true); const him = sat(m, P, -0.62), old = sat(m, k, 0.5), both = () => m.shot(() => vec(inn(m, 0)), inn(m, 0, 10, Math.PI).yaw, { az: 0.22, d: 3.5, h: 1.35, look: 0.72, fov: 42, push: 0.4 });
      await m.scene([
        { cam: both, who: L2 + ' (phone)', text: 'Are you awake?', dari: 'بیدار استی؟', secs: 2.6 }, { who: N, text: 'No.', dari: 'نی.', secs: 1.6 },
        { cam: him, who: L2 + ' (phone)', text: 'The bus to Kabul left last night at nine. It has not passed the last village. Eleven people, and nobody picks up.', dari: 'موتر کابل دیشب ساعت نه حرکت کد. از قریهٔ آخر تیر نشده. یازده نفر، و هیچ‌کس گوشی را نمی‌گیره.', secs: 7.4 },
        { who: N, text: 'The road is closed.', dari: 'سرک بند است.', secs: 2.2 }, { who: L2 + ' (phone)', text: 'That is why I am calling you, and not a bus.', dari: 'برای همی به تو زنگ زدم، نی به موتر.', secs: 3.4 },
        { cam: old, who: K, text: 'Take the pickup. A rope, two shovels, every blanket in the house. And the big thermos.', dari: 'موتر را بگیر. ریسمان، دو بیل، هر چی کمپل در خانه است. و ترموز کلان.', secs: 6 },
        { cam: him, who: Z + ' (phone)', text: 'Jan Mohsen? Somebody was in my office last night. The tin is gone.', dari: 'جان محسن؟ دیشب کسی در دفترم بود. قطی نیست.', secs: 5, do: () => g.audio.play('ui_toast', { vol: 0.35 }) },
        { who: N, text: 'And the Guest?', dari: 'و مهمان؟', secs: 2 }, { who: Z + ' (phone)', text: 'He paid for his room at eight. The hotel says he asked for a bus.', dari: 'ساعت هشت پیسهٔ اتاق را داد. در هوتل گفتند پشت موتر می‌گشت.', secs: 5 },
        { cam: both, secs: 1.8, do: () => ring.down() },
        { cam: old, who: K, text: 'First the people. Then the tin.', dari: 'اول آدم‌ها، باز قطی.', secs: 3.2 },
        { who: K, text: 'I put up the poles on that road. Red on top, both sides. One pole in front of you: drive. No pole: stop, and wait until you see one.', dari: 'پایه‌های او سرک را مه زدیم. سرش سرخ، هر دو طرف. یک پایه پیش رویت بود، برو. نبود، ایستاد شو تا ببینی.', secs: 8.4 },
        { cam: him, who: N, text: 'And if I wait too long?', dari: 'اگر زیاد منتظر شوم؟', secs: 2.6 }, { cam: old, who: K, text: 'Then the engine freezes, and I have to come. I am old. Do not make me come.', dari: 'باز ماشین یخ می‌زنه و مه باید بیایم. مه پیر استم. مرا نیار.', secs: 5.6 }, { secs: 0.4 },
      ]); m.still(); await m.guard(g.ui.fade(1, 0.6)); m.people.get('kaka')?.remove(); m.people.delete('kaka'); void P.play(null); dress(m, 42, 6.65); const v = pickup(m, 6); m.put(ground(m, v.position.x + 3, v.position.z, v.yaw)); g.vehicles.enter(v); g.ui.letterbox(false); g.ui.hud(true); P.camera.release(); P.camera.yaw = v.yaw; P.camera.pitch = -0.14;
    } },
    { id: 'poles', back: (m) => { dress(m, 42, 6.65); const v = pickup(m, Math.max(6, (m.data.from ?? 0) - 4)), a = lane(m).at(lane(m).near(v.position.x, v.position.z).s, 5); m.put(ground(m, a.x, a.z, a.yaw)); drive(m, v); }, enter: async (m) => {
      const g = m.g, P = g.player, L = lane(m), D = m.data.drifts as Drifts, v = m.cars.get('hilux') as Body, end = wall(m); g.ui.chart(false); void g.ui.fade(0, 0.8); g.audio.music('tense'); g.ui.toast('White road', 'Stay between the poles. A low drift needs speed, a high one has a lower side. When you are stuck: back a little, and again.'); let s = L.near(v.position.x, v.position.z).s, warm = m.data.warm ?? 1, held = 0, got = true; const talk = PHONE.filter(([at]) => at > s - 5); const goal = () => m.goal(got ? 'Follow the poles to the minibus' : 'Get back in the pickup', got ? 'No pole in sight: stop. But do not let the engine freeze.' : 'Press F next to it'); goal(); m.after(() => g.ui.meter(null), true);
      await m.until((dt) => {
        const p = v.position, n = L.near(p.x, p.z, s, 60, 40); if (n.off < 45) s = n.s; const a = L.at(s), right = -(p.x - a.x) * Math.cos(a.yaw) + (p.z - a.z) * Math.sin(a.yaw), off = Math.abs(right), V = Math.abs(v.speed), w = wind(m); air(m, 44 - 25 * w); m.data.s = s; if (s > (m.data.gone ?? 0)) m.data.gone = s;
        const field = 0.26 * THREE.MathUtils.smoothstep(off, 5.4, 7.6), deep = Math.max(field, D.deep(s, right)); Drifts.hold(v, deep, dt); D.press(s, right, V * dt * 0.05); held = V < 0.6 && v.ctl.gas > 0.1 && deep > 0.08 ? held + dt : Math.max(0, held - dt * 2); const stuck = held > 0.7;
        warm = m.data.warm = Math.max(0, Math.min(1, warm + dt * (V > 2.4 ? 1 / 40 : V > 0.9 ? -1 / 160 : -1 / 58))); g.ui.meter(stuck ? 'The snow holds the wheels. Back a little, and again' : field > 0.1 ? 'This is not the road any more' : warm < 0.35 ? 'The engine gets cold. Keep it moving' : w > 0.6 ? 'White. Slowly, until you see a pole' : 'The engine is warm', warm);
        const i = P.vehicle === v; if (i !== got) { got = i; goal(); if (!i) m.mark('ride', () => v.position, 'vehicle', 'The pickup'); else g.ui.unmark('ride'); }
        while (talk.length && s > talk[0][0]) m.chat(talk.shift()![1]);
        if (v.dead || v.health <= 0) m.fail('The pickup lies on its side, and the snow tucks it in.'); else if (warm <= 0) m.fail('The engine froze. Now there are two cars out here that nobody can find.'); else if (off > 32 || P.position.distanceTo(p) > 60) m.fail('No pole in front, no pole behind. When it is white, the valley has no edges.');
        return !m.over && i && ((s > end - 16 && V < 1.3) || s > end - 7);
      }); m.data.gone = 2000; g.ui.meter(null);
    } },
    { id: 'rope', back: (m) => { dress(m, 17, 6.85); pickup(m, wall(m) - 12); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.6)); g.ui.hush(); g.ui.objective(null); if (P.vehicle) g.vehicles.exit(); const v = m.cars.get('hilux') as Body, a = lane(m).at(wall(m) - 11, 0.8); v.place(a.x, a.z, a.yaw); v.beam = true; bus(m); folk(m); heaps(m); dress(m, 17, 6.85); const st = lane(m).at(wall(m) - 9.2, 3.4); m.put(ground(m, st.x, st.z, a.yaw + 0.6)); g.ui.chart(false); g.ui.hud(true);
      const hook = () => v.root.localToWorld(new THREE.Vector3(0, 0.52, 2.45)), mid = vec(berth(m)); fire(m); P.mount = { walk: 1.7, run: 2.9, turn: 6 }; m.after(() => { P.mount = null; g.ui.meter(null); }, true); void g.ui.fade(0, 0.7); m.chat([[N, 'He said: no pole, stop. He did not say what comes after stop.', 'گفت پایه نبود، ایستاد شو. نگفت باز چی.']]);
      await m.use('Tie the rope to the pickup', 'It is fifty metres long. Whoever cannot see must hold on to something.', hook, 'Tie the rope', 2.8); g.audio.play('saddle', { pos: P.position, vol: 0.6 }); const cord = new Cord(g, 40, 0.011), pts = Array.from({ length: 40 }, () => new THREE.Vector3()), knot = new THREE.Vector3(), from = hook(); m.after(() => cord.end(), true); let out = 3, cold = 0; P.mount = { walk: 1.7, run: 2.9, turn: 6, rope: { x: from.x, z: from.z, r: 50 } };
      const ear = new Ear(m), HOW = 'Go to the end of the rope and walk in a circle round the pickup. Somebody is knocking.'; let next = 2.4, told = ''; const goal = () => m.goal('Find the minibus', told || HOW); goal(); g.ui.toast('On the rope', 'You cannot lose the pickup. Walk out until the rope is tight, then round in a circle. The ring shows where the knocking comes from.');
      let hit = false; const door = () => vec(lee(m, 0, 0.4)); g.interact.add({ id: 'bus-door', pos: door, r: 4.4, label: 'Knock back', priority: 6, run: () => { hit = true; } }); m.after(() => g.interact.remove('bus-door'), true);
      await m.until((dt) => {
        const p = P.position, w = wind(m), d = Math.hypot(p.x - from.x, p.z - from.z); air(m, 19 - 7 * w); out = Math.max(out, d); { /* round the waist, on the side of the pickup */ const y = Math.atan2(from.x - p.x, from.z - p.z) - P.yaw; P.root.localToWorld(knot.set(Math.sin(y) * 0.17, 0.98, Math.cos(y) * 0.14)); } cord.set(slack(pts, from, knot, Math.min(3, Math.sqrt(Math.max(0, out * out - d * d)) * 0.3), (x, z) => g.world.heightAt(x, z)));
        cold = Math.max(0, Math.min(1, cold + dt * (d < 4.5 ? -0.09 : (1 + 0.6 * w) / 210))); const e = mid.distanceTo(p); next -= dt; if (next <= 0 && w < 0.62) { next = 4.6 + Math.random() * 1.6; const y = Math.atan2(mid.x - p.x, mid.z - p.z) + (Math.random() - 0.5) * Math.min(0.8, e / 55); for (let i = 0; i < 3; i++) setTimeout(() => !m.over && g.audio.play('hammer', { pos: mid, vol: 1.1, rate: 0.62 + i * 0.02 }), i * 330); ear.show(y, Math.min(0.75, 0.18 + e / 70), 3); told = `Knocking, ${where(P.camera.yaw, y)}`; goal(); }
        g.ui.meter(d > 49 ? 'The rope is tight. Walk round in a circle' : d < 4.5 && cold > 0.02 ? 'Your hands get warm on the bonnet' : cold > 0.7 ? 'You do not feel your fingers. Back along the rope!' : cold > 0.35 ? 'Your fingers get stiff' : `${Math.round(Math.min(50, d))} metres of rope`, 1 - cold); if (cold >= 1) m.fail('He sat down for a moment. In the snow nobody sits down for only a moment.'); return hit && !m.over;
      }); await m.guard(g.ui.fade(1, 0.5)); g.ui.meter(null); g.ui.hush(); g.ui.objective(null); g.ui.over(null); P.mount = null; g.audio.music('explore'); cord.end(); await found(m);
    } },
    { id: 'dig', back: (m) => { dress(m, 30, 7.05); const v = pickup(m, wall(m) - 11); v.beam = true; bus(m); heaps(m); const p = lee(m, 0.4, 2.4, Math.PI); m.put(p); }, enter: async (m) => {
      const g = m.g, P = g.player, H = heaps(m), v = m.cars.get('bus') as Body; dress(m, 32, 7.05); for (const k of ['aunt', 'aunt2', 'kid', 'elder', 'rahim', 'guest']) { m.people.get(k)?.remove(); m.people.delete(k); } for (const f of (m.data.warmth ?? []) as (() => void)[]) f(); (m.data.box as THREE.Object3D | undefined)?.removeFromParent();
      const r = m.person('rahim', 'man_c', R, lee(m, -0.6, -0.55), { look: 3 }), e = m.person('elder', 'elder_man', E, lee(m, 0.05, -0.8, -0.2), { look: 4 }), w2 = m.person('guest', 'man_b', W, lee(m, 3.9, -1.4, -0.5), { look: 5 }), light = lantern(m, r, 0.1), beam = g.heritage.lantern(true); m.after(() => { light.end(); g.heritage.lantern(false); }, true); m.put(lee(m, 0.4, 2.6, Math.PI)); void g.ui.fade(0, 0.7); P.mount = { walk: 1.7, run: 3, turn: 6 }; m.after(() => { P.mount = null; g.ui.over(null); g.ui.meter(null); }, true);
      m.chat([[R, 'The heater went first, then the battery, then my jokes.', 'اول بخاری رفت، باز بطری، باز فکاهی‌هایم.'], [E, 'The jokes went before the heater.', 'فکاهی‌ها پیش از بخاری رفته بود.']]); let busy = -1, his = -1, stop = () => {}, free = () => {}, beat: Beat | null = null, helped = false, walk = false; const left = () => H.filter((h) => h.k > 0);
      const pick = () => { const q = left().filter((h) => h.i !== his); q.sort((a, b) => dist(wheel(m, a.i).stand, P.position) - dist(wheel(m, b.i).stand, P.position)); return q[0] ?? left()[0]; }; const goal = () => { m.goal('Dig the wheels free', `${4 - left().length} of 4. ${busy < 0 ? 'Press E at a wheel' : 'Space, when the needle is at the right end'}`); if (busy < 0 && left().length) m.mark('goal', () => vec(wheel(m, (pick() ?? H[0]).i).at).add(new THREE.Vector3(0, 1.2, 0)), 'objective', 'Wheel'); else g.ui.unmark('goal'); }; goal();
      const start = (i: number) => { busy = i; const q = wheel(m, i).stand; P.teleport(q.x, q.z, q.yaw, q.y); P.setControl(false); void P.play('work_dig', { loop: true, speed: 1.15 }); free = digs(m, P, true); beat = new Beat(m); goal(); }, done = () => { busy = -1; free(); beat?.end(); beat = null; void P.play(null); P.setControl(true); goal(); };
      g.interact.add({ id: 'wheel', pos: () => { const h = pick(); return h ? vec(wheel(m, h.i).stand) : new THREE.Vector3(0, -99, 0); }, r: 1.9, label: 'Dig', priority: 6, enabled: () => busy < 0 && left().length > 0, run: () => { const h = pick(); if (h) start(h.i); } }); m.after(() => { g.interact.remove('wheel'); free(); void P.play(null); P.setControl(true); }, true);
      await m.until((dt) => {
        const w = wind(m); air(m, 34 - 9 * w); if (beam) { beam.pos.set(r.position.x + Math.sin(r.yaw) * 0.6, r.position.y + 1.2, r.position.z + Math.cos(r.yaw) * 0.6); beam.k = 0.85; } r.faceTo(P.position); e.faceTo(P.position); for (const h of left()) if (h.i !== busy && h.i !== his) h.k = Math.min(1, h.k + 0.012 * w * dt); for (const h of H) h.set(h.k);
        if (busy >= 0 && beat) { const h = H[busy], q = beat.tick(dt, 0.72 + 0.1 * (1 - h.k)); if (q !== null) { h.k = Math.max(0, h.k - 0.21 * q); const t = wheel(m, busy).at; g.audio.play(q > 0.9 ? 'step_gravel' : 'thud', { pos: vec(t), vol: q > 0.9 ? 0.9 : 0.35, rate: q > 0.9 ? 0.8 : 1.8 }); if (q > 0.4) puff(v, t.x, t.y + 0.4, t.z); } if (h.k <= 0) { const n = 4 - left().length; done(); if (n === 1) m.chat([[R, 'One! I could dig too, but somebody must hold the lamp.', 'یکی شد! مه هم کنده می‌تانم، مگر کسی باید چراغ را بگیره.']]); } }
        /* nobody asked him */ if (!helped && left().length <= 3 && busy >= 0) { helped = true; his = left().filter((h) => h.i !== busy).sort((a, b) => dist(wheel(m, a.i).stand, w2.position) - dist(wheel(m, b.i).stand, w2.position))[0].i; const q = wheel(m, his).stand; walk = true; void w2.walkTo(q.x, q.z, { stop: 0.25 }).then(() => { if (m.over) return; walk = false; const t = wheel(m, his).at; w2.yaw = Math.atan2(t.x - w2.position.x, t.z - w2.position.z); void w2.play('work_dig', { loop: true }); stop = digs(m, w2, false); m.chat([[R, 'Who is digging over there?', 'او طرف کی کنده میره؟'], [E, 'Leave him. He does it well.', 'بانش. خوب می‌کنه.']]); }); }
        if (his >= 0 && !walk && H[his].k > 0) { H[his].k = Math.max(0, H[his].k - dt * 0.052); if (H[his].k <= 0) { his = -2; stop(); void w2.play(null); w2.faceTo(P.position); goal(); } } return !left().length;
      }); if (busy >= 0) done(); stop(); g.ui.unmark('goal'); m.chat([[N, 'Four wheels. Now it can roll, if it still remembers how.', 'چهار تایر. حالی می‌تانه بره، اگر یادش نرفته باشه.']]); await m.wait(3);
    } },
    { id: 'pull', back: (m) => { dress(m, 46, 7.35); pickup(m, wall(m) - 11); bus(m); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.6)); g.ui.hush(); dress(m, 46, 7.35); for (const k of [...m.people.keys()]) { m.people.get(k)!.remove(); m.people.delete(k); } for (const h of (m.data.heaps ?? []) as Heap[]) h.set(0); const v = m.cars.get('hilux') as Body, b = m.cars.get('bus') as Body, T = track(m), put = m.data.move as (s: number, v: number, deep: number) => void; v.beam = false; let s = 0, u = 0, ropes = m.data.ropes ?? 3, cut = 0; const FREE = 5.2, tow = new Tow(FREE), rear = new THREE.Vector3(), nose = new THREE.Vector3(), GAP = 10.1; /* middle to middle, the rope a little slack */
      const set = () => { const a = T.at(s + GAP); v.place(a.x, a.z, a.yaw); tow.t = 0; }; set(); const side = T.at(s + 10, 3); m.put(ground(m, side.x, side.z, side.yaw)); g.vehicles.enter(v); P.camera.yaw = v.yaw + 0.5; P.camera.pitch = -0.2; g.ui.hud(true);
      const push = ([['rahim', 'man_c', R, 3, -0.65], ['guest', 'man_b', W, 5, 0.65], ['uncle', 'man_a', 'Passenger', 6, 0]] as [string, NpcModel, string, number, number][]).map(([id, mo, name, look, x]) => { const a = T.at(0, x), z = ground(m, a.x - Math.sin(a.yaw) * 3.75, a.z - Math.cos(a.yaw) * 3.75, a.yaw); return { n: m.person(id, mo, name, z, { look }), x }; }); let chase = 0;
      const cord = new Cord(g, 20, 0.014), pts = Array.from({ length: 20 }, () => new THREE.Vector3()); m.after(() => { cord.end(); g.ui.meter(null); }, true); void g.ui.fade(0, 0.7); const goal = () => m.goal('Pull the minibus back to the road', `Gently, when they push. ${ropes} ${ropes === 1 ? 'rope' : 'ropes'} left`); goal(); g.ui.toast('The rope', 'Tighten it slowly. Pull when they push, let go in between. A jerk snaps it.'); m.chat([[R, 'One, two, three, and on four we push. I count, that I can do.', 'یک، دو، سه، سر چهار تیله می‌کنیم. حساب کدن را یاد دارم.']]); let t0 = g.time + 1.5, was = '', drag = 0;
      await m.until((dt) => {
        air(m, 50 - 14 * wind(m)); const c = Math.max(0, g.time - t0) % 3.9, word = c < 0.85 ? 'One' : c < 1.7 ? 'Two' : c < 2.5 ? 'Three' : 'Push!', now = word === 'Push!'; if (word !== was) { was = word; g.audio.play(now ? 'grunt' : 'clap', { pos: b.position, vol: now ? 0.9 : 0.35, rate: now ? 0.85 : 1 }); }
        v.root.localToWorld(rear.set(0, 0.5, -2.45)); b.root.localToWorld(nose.set(0, 0.5, 3.15)); const d = rear.distanceTo(nose), t = cut > 0 ? 0 : tow.pull(d, dt); m.data.t = t; m.data.push = now; if (cut <= 0) cord.set(slack(pts, nose, rear, Math.sqrt(Math.max(0, FREE * FREE - d * d)) * 0.36, (x, z) => g.world.heightAt(x, z)));
        /* the snow under the bus, the edge of the road, and twenty hands */ const R0 = (now ? 0.34 : 0.78) + 0.1 * Math.exp(-(((s - 1) / 1.6) ** 2)) + 0.12 * Math.exp(-(((s - 16) / 2.2) ** 2)) - (s > 21 ? 0.12 : 0); if (u > 0.01 || t > R0) u = Math.max(0, Math.min(1.7, u + ((t - R0) * 4.6 - u * 0.5) * dt)); s = m.data.along = s + u * dt; put(s, u, Math.max(0, 1 - s / 6)); if (u > 0.2 && Math.random() < dt * 9) puff(b, b.position.x + (Math.random() - 0.5) * 2, b.position.y + 0.3, b.position.z + (Math.random() - 0.5) * 2, 2);
        if (t > 0) { const k = (t * 2.7 * dt * v.body.mass()) / (d || 1); v.body.applyImpulse({ x: (nose.x - rear.x) * k, y: 0, z: (nose.z - rear.z) * k }, true); } drag += dt; if (drag > 0.3) { drag = 0; if (t > 0.55) g.audio.play('saddle', { pos: rear, vol: 0.5 * t, rate: 0.8 + t * 0.5 }); }
        if ((chase -= dt) < 0) { chase = 0.35; for (const q of push) { const a = T.at(s, q.x), x = a.x - Math.sin(a.yaw) * 3.75, z = a.z - Math.cos(a.yaw) * 3.75; if (Math.hypot(q.n.position.x - x, q.n.position.z - z) > 0.35) void q.n.walkTo(x, z, { stop: 0.12 }); else q.n.faceTo(b.position); } }
        g.ui.meter(cut > 0 ? 'The rope is gone' : `${word}${t > 0.8 ? '  The rope sings. Off the gas!' : t < 0.05 ? '  The rope is slack' : ''}`, t); if (t >= 1 && cut <= 0) { cut = 1.9; ropes--; m.data.ropes = ropes; u = 0; for (const p of pts) p.y = -50; cord.set(pts); g.audio.play('string_snap', { pos: rear, vol: 1, rate: 0.55 }); P.camera.shake(0.4, 0.3); goal(); m.chat([ropes === 2 ? [R, 'That was the good one.', 'خوبش همو بود.'] : [R, 'We have one more. After that we have a scarf.', 'یک دانه دگه داریم. باز یک دستمال داریم.']]); if (ropes <= 0) m.fail('Three ropes, three jerks. Now they wait for spring.'); else void g.ui.fade(1, 0.5); }
        if (cut > 0 && (cut -= dt) <= 0 && !m.over) { set(); t0 = g.time + 1.2; void g.ui.fade(0, 0.5); } if (v.dead) m.fail('The pickup is broken. Now somebody has to pull two.'); return s >= 23.5 && !m.over;
      }); g.ui.meter(null); P.setControl(false); /* he lets it roll out and listens */ m.after(() => P.setControl(true), true); m.chat([[R, 'It stands on the road! I can feel the road, it is as hard as ever!', 'سر سرک است! سرک را حس می‌کنم، مثل همیشه سخت!'], [E, 'Everybody in. Count the noses.', 'همه بالا شوین. بینی‌ها را حساب کنین.'], [R, 'Twelve.', 'دوازده.'], [E, 'We were eleven.', 'یازده بودیم.'], [R, 'The one with the rope belongs to us now.', 'همو که ریسمان داره حالی از ما است.']]); await m.wait(9.5);
    } },
    { id: 'tea', back: (m) => { m.put('teahouse_door'); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.8)); g.ui.hush(); g.ui.objective(null); if (P.vehicle) g.vehicles.exit(); for (const k of [...m.people.keys()]) { m.people.get(k)!.remove(); m.people.delete(k); } g.sky.dense = 0; g.sky.scene({ season: 'winter', weather: 'snow' }); g.sky.set(9.2); m.data.loop?.set({ vol: 0 }); const me = inn(m, -1.15, 10.4, -Math.PI / 2 - 0.45), gs = inn(m, 0, 10.75, Math.PI), cloth = inn(m, 0, 9.95, Math.PI); m.put('teahouse_door'); const k = m.person('kaka', 'elder_man', K, inn(m, 1.15, 10.4, Math.PI / 2 + 0.45), { anim: 'sit_ground' }), w = m.person('guest', 'man_b', W, gs, { anim: 'sit_ground', look: 5 }), r = m.person('rahim', 'man_c', R, inn(m, 3.3, 10.7, Math.PI), { anim: 'sit_ground', look: 3 }), e = m.person('elder', 'elder_man', E, inn(m, 4.3, 10.6, Math.PI - 0.3), { anim: 'sit_ground', look: 4 }); r.faceTo(e.position); e.faceTo(r.position); P.teleport(me.x, me.z, me.yaw, me.y); void P.play('sit_ground', { loop: true }); m.after(() => void P.play(null)); blanket(m, w, 1);
      /* a grey morning does not reach the back of the room: the lamp under the ceiling is still on */ const lamp0 = g.heritage.lantern(true), up = inn(m, 0, 6.4); if (lamp0) { lamp0.pos.set(up.x, up.y + 2.1, up.z); lamp0.k = 5; } m.after(() => { g.heritage.lantern(false); });
      const tin = biscuits(); w.root.add(tin); tin.position.set(0, 0.17, 0.3); m.after(() => tin.removeFromParent()); const his = raise(w, item('tea'), true), mine = raise(P, item('tea'), true), old = raise(k, item('tea'), true); m.after(() => { his.end(); mine.end(); old.end(); }); const him = sat(m, P, -0.62), uncle = sat(m, k, 0.5), on = (az: number, d = 1.6) => sat(m, w, az, d); k.faceTo(w.position); w.faceTo(k.position); g.audio.music('explore'); await m.wait(0.7); void g.ui.fade(0, 0.8); const wide = () => m.shot(() => vec(gs), gs.yaw, { az: 0.16, d: 3.7, h: 1.4, look: 0.68, fov: 44, push: 0.4 });
      await m.scene([
        { cam: wide, who: K, text: 'Eleven went out and twelve came in. Good. I cooked for thirteen.', dari: 'یازده نفر رفت، دوازده نفر آمد. خوب است، مه برای سیزده نفر پخته بودم.', secs: 5.4 },
        { cam: on(-0.35), secs: 3.2, do: () => { w.faceTo(null); his.up(1.3); g.audio.play('sip', { pos: w.position }); } },
        { cam: wide, secs: 2.8, do: () => { tin.removeFromParent(); g.scene.add(tin); tin.position.set(cloth.x, cloth.y + 0.012, cloth.z); tin.rotation.y = cloth.yaw + 0.12; g.audio.play('sherd', { vol: 0.5, rate: 0.7 }); } },
        { cam: on(0.4), who: W, text: 'Nobody asked me what was in my bag.', dari: 'هیچ‌کس مرا پرسان نکد که در بکسم چی است.', secs: 3.8 },
        { cam: uncle, who: K, text: 'We could see that you were cold.', dari: 'ما دیدیم که خنک خورده بودی.', secs: 3.6, do: () => k.faceTo(w.position) },
        { cam: on(-0.35, 1.45), secs: 2.6 }, { cam: on(0.4), who: W, text: 'What does the tea cost?', dari: 'چای چند است؟', secs: 2.8 },
        { cam: uncle, who: K, text: 'For somebody who digs? Drink. It gets cold.', dari: 'برای کسی که بیل می‌زنه؟ بنوش، سرد می‌شه.', secs: 4 },
        { cam: him, who: Z + ' (phone)', text: 'Jan Mohsen! Did you find it?', dari: 'جان محسن! پیدایش کدی؟', secs: 2.8, do: () => { mine.end(); const p = raise(P, phone()); p.up(1e9, true); m.after(() => p.end()); } },
        { who: N, text: 'Yes, Ustad. It is drinking tea with us.', dari: 'ها استاد. همرای ما چای می‌نوشه.', secs: 3.6 }, { cam: wide, secs: 2.4 },
      ]);
    } },
  ],
};
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Behind the wheel, looking ahead. */
const drive = (m: Run, v: Body) => { m.g.vehicles.enter(v); m.g.player.camera.yaw = v.yaw; m.g.player.camera.pitch = -0.14; };
/** The lamp in the middle of them, on the snow. */
function fire(m: Run) { const p = lee(m, 0.1, 0.35), o = lamp(true); o.position.set(p.x, p.y, p.z); m.g.scene.add(o); m.data.box = o; m.after(() => o.removeFromParent()); return o; }
/** At the side door: ten people who are glad, and one who says nothing. */
async function found(m: Run) {
  const g = m.g, P = g.player, me = lee(m, -0.5, 1.75, Math.PI), n = (id: string) => m.people.get(id)!, all = FOLK.map(([id]) => n(id)); P.teleport(me.x, me.z, me.yaw, me.y); void P.play(null); air(m, 40); const r = n('rahim'), w = n('guest'), a = n('aunt2'), e = n('elder'), tin = biscuits(); w.root.add(tin); tin.position.set(0, 0.17, 0.3); for (const q of all) if (q !== w) q.faceTo(P.position); face(m, r); turn(m, r.position); const beam = g.heritage.lantern(true), l = lee(m, 0.1, 0.35), hood = (): void => { for (const [i, q] of all.entries()) if (q !== w) (m.data.warmth ??= []).push(blanket(m, q, i).off); }; if (beam) { beam.pos.set(l.x, l.y + 0.85, l.z); beam.k = 0.75; } m.after(() => g.heritage.lantern(false), true); m.data.warmth = [() => tin.removeFromParent()];
  const on = (q: Npc, az: number, d = 1.7, h = 1.0, look = 0.84) => () => m.shot(() => q.position, q.yaw, { az, d, h, look, fov: 36 }), far = lee(m, 3.6, 6.2), eye = lee(m, 0.4, -0.6), wide = { from: [far.x, far.y + 1.9, far.z] as [number, number, number], to: [far.x * 0.9 + eye.x * 0.1, far.y + 1.7, far.z * 0.9 + eye.z * 0.1] as [number, number, number], look: [eye.x, eye.y + 0.9, eye.z] as [number, number, number], fov: 46, dur: 8, ease: 'linear' as const }, him = () => m.shot(() => P.position, P.yaw, { az: -0.4, d: 1.7, h: 1.6, look: 1.5, fov: 36 }); const glass = item('tea'); await m.wait(0.5); void g.ui.fade(0, 0.7);
  await m.scene([
    { cam: wide, who: R, text: 'We knocked all night. You are the first one who knocks back.', dari: 'تمام شب تق‌تق کدیم. تو اولین کسی استی که جواب دادی.', secs: 5.4 },
    { cam: him, who: N, text: 'They told me you never stop talking.', dari: 'گفتند تو هیچ‌وقت از گپ نمی‌مانی.', secs: 3.4 },
    { cam: on(r, 0.4), who: R, text: 'At two o\'clock my mouth froze.', dari: 'ساعت دو دهنم یخ زد.', secs: 3 },
    { cam: on(e, -0.35), who: E, text: 'That was the best hour of the journey.', dari: 'بهترین ساعت سفر همو بود.', secs: 3.4 },
    { cam: him, who: N, text: 'Is anybody hurt?', dari: 'کسی افگار شده؟', secs: 2.4 },
    { cam: on(r, 0.4), who: R, text: 'Eleven people, eleven noses. We count them every hour, so that nobody falls asleep.', dari: 'یازده نفر، یازده بینی. هر ساعت حساب می‌کنیم که کس خو نره.', secs: 6 },
    { cam: on(w, 0.35, 1.9), secs: 3.6, do: () => { hood(); g.audio.play('cloth', { vol: 0.7 }); w.faceTo(null); } }, { cam: him, secs: 2.4, do: () => turn(m, w.position) }, { cam: on(w, -0.3, 1.5), secs: 2.6 },
    { cam: on(a, 0.35), who: A, text: 'He gave his coat to the boy. Since then he has not said a word.', dari: 'بالاپوشش را به بچه داد. از او وقت یک گپ هم نزده.', secs: 5.2 },
    { cam: on(w, 0.35, 1.9), who: N, text: 'Tea. Careful, it is hot.', dari: 'چای. احتیاط، گرم است.', secs: 4.2, do: () => { (m.data.warmth as (() => void)[]).push(blanket(m, w, 1).off); const t = raise(w, glass, true); (m.data.warmth as (() => void)[]).push(() => t.end()); g.audio.play('cloth', { vol: 0.8 }); g.audio.play('pour', { vol: 0.5 }); } },
    { cam: on(r, 0.4), who: R, text: 'And the bus?', dari: 'و موتر؟', secs: 2 }, { cam: him, who: N, text: 'The bus gets no tea. Where is the second shovel?', dari: 'موتر چای نداره. بیل دوم کجاست؟', secs: 4.2, do: () => turn(m, r.position) }, { secs: 0.4 },
  ]); m.still(); await m.guard(g.ui.fade(1, 0.6)); g.ui.letterbox(false); g.ui.hud(true); P.camera.release();
}
