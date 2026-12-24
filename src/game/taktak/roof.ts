import * as THREE from 'three';
import type { Person } from '../../actors/person';
import type { Game } from '../../core/types';
import { raise, spot, vec, type Spot } from '../kit';
import { item } from '../life/things';
import type { Beat, Mission, Run } from '../run';
import { face, two } from '../story';
import { flat, V } from './noise';
import { Night, type Keep, type Roof } from './night';
import { desk, handset, rack, rifle, wirebox } from './props';
const N = 'Jan Mohsen', K = 'Kaka Qurban', R = 'Roya', O = 'Nasrin';
type V3 = THREE.Vector3;
/** The two roofs: where one stands to go up, and the house itself. */
const ROOFS: Record<Roof, { name: string; door: [number, number]; house: [number, number]; seat: [number, number]; note: string }> = {
  low: { name: 'Low roof', door: [61, -210], house: [61, -200], seat: [59.6, -204.7], note: 'Near. She sees the road as far as the bakery and the grocer.' },
  tall: { name: 'Tall house', door: [194, -236.6], house: [194, -247], seat: [199, -241.8], note: 'Far. She sees the tinsmith, the police post and all that comes there.' },
};
/** Where she sits: on the roof of the house at `house`, near its front, so that she has the road before her. */
function top(g: Game, r: { house: [number, number]; seat: [number, number] }): V3 { const [x, z] = r.house, [sx, sz] = r.seat; let y: number | null = null, d = 1e9; for (const q of g.world.buildings as unknown as { p: number[]; y: number; h: number }[]) { let X = 0, Z = 0; const n = q.p.length / 2; for (let i = 0; i < q.p.length; i += 2) { X += q.p[i] / n; Z += q.p[i + 1] / n; } const l = Math.hypot(X - x, Z - z); if (l < d) { d = l; y = q.y + q.h; } } if (y === null) return V(sx, g.world.heightAt(sx, sz), sz); return V(sx, g.physics.groundY(sx, y + 1.4, sz, 1.6) ?? y, sz); }
/** The post: where the crate, the telephone and the main wire stand, beside the hut. */
const POST = { x: 251.6, z: -235.6 }, CRATE = { x: 253.6, z: -239.4 }, DESK = { x: 249.6, z: -239.5 }, BOX = { x: 248.75, z: -239.55 };
const night = (m: Run) => m.data.tak as Night;
/** Everything of this night, made anew at a checkpoint and kept from step to step. */
function begin(m: Run, all = true, free?: { x: number; z: number }) { const k = (m.data.keep ??= {}) as Keep; const n = (m.data.tak = new Night(m, k)); n.sounds(); if (all) { n.trucks(); n.guards(free); } if (k.roof) { const p = top(m.g, ROOFS[k.roof]); n.lookout(p, Math.atan2(255 - p.x, -238 - p.z)); } props(m); return n; }
/** The crate with the town's rifles, the field telephone and the box where all three wires end. */
function props(m: Run) {
  const g = m.g, set = (o: THREE.Object3D, x: number, z: number, yaw: number, up = 0) => { o.position.set(x, g.world.floorAt(x, z) + up, z); o.rotation.y = yaw; g.scene.add(o); g.engine.adopt(o); m.after(() => o.removeFromParent()); return o; }; const c = set(rack(), CRATE.x, CRATE.z, 0.13); for (let i = 0; i < 4; i++) { const r = rifle(true); r.position.set(-0.12 + i * 0.02, 0.44 + i * 0.012, -0.15 + i * 0.09); r.rotation.set(0, Math.PI / 2 + (i - 1.5) * 0.05, Math.PI / 2); c.add(r); } g.engine.adopt(c); m.data.box = set(wirebox(), BOX.x, BOX.z, 0.13);
  m.data.desk = set(desk(), DESK.x, DESK.z, 0.13);
  /* the crate is full of bullets too: nobody has to end the fight with an empty rifle */ const n = night(m), at = V(CRATE.x, c.position.y + 0.4, CRATE.z); g.interact.add({ id: 'bullets', pos: () => at, r: 2.3, label: 'Take bullets', priority: 3, enabled: () => n.fight && !g.player.vehicle && n.rifle.spare < 20 && !n.bottle?.held, run: () => { n.rifle.more(20 - n.rifle.spare); g.audio.play('gun_ready', { pos: at }); } }); m.after(() => g.interact.remove('bullets')); m.each(() => { if (n.fight && n.rifle.spare + n.rifle.clip < 8) n.once('few', () => g.ui.toast('Few bullets left', 'There are more in the crate beside the hut.')); }, true);
}
/** The hour stands still at night, and the bazaar has gone home. */
const dusk = (m: Run) => { m.g.audio.music('tense'); };
/** Half way, beside the generator, where nobody hears him: from here he goes on if he falls later. */
const HALF = { x: 127.5, z: -212.6 };
/** In front of the door she went up by. */
const doorstep = (m: Run) => { const q = ROOFS[(m.data.keep as Keep).roof ?? 'low']; m.put({ x: q.door[0], z: q.door[1], y: m.g.world.floorAt(...q.door), yaw: 1.7 }); };
/** What the police wrote down. */
const book = (dp: { x: number; y: number; z: number }): Beat[] => [
  { cam: { from: [dp.x - 0.75, dp.y + 1.5, dp.z + 0.75], to: [dp.x - 0.45, dp.y + 1.3, dp.z + 0.5], look: [dp.x - 0.1, dp.y + 0.74, dp.z + 0.02], fov: 40, dur: 6, ease: 'linear' }, who: N, text: '"Qurban, tea house. One rifle, old. Receipt given." He was not joking.', dari: 'رسید واقعاً است.', secs: 4.6 },
  { who: N, text: '"Nilofar, mechanic. Sent north, to Mazar-e Sharif. Reason: builds engines that nobody can hear."', dari: 'نیلوفر، مستری. به مزار شریف فرستاده شد.', secs: 6.4 },
];
/** The gun truck has set out, and it is nearer for every horn that still listens. */
const arm = (n: Night) => { n.clock = Math.min(n.clock ?? 999, 180 - 30 * n.horns.live.length); };
/** The road to the post, as far as `x` (then nobody may be after him) or to the hut itself. Unseen he has time for the book there; hunted he still gets to the crate. */
async function road(m: Run, x = 1e9) {
  const g = m.g, P = g.player, n = night(m), p = V(POST.x, g.world.floorAt(POST.x, POST.z), POST.z); let was = -1; const show = () => { const c = 3 - n.horns.live.length; if (c === was) return; was = c; m.goal('Reach the police post', c === 3 ? 'All three horns are deaf' : `If you dare: cut the wire behind a horn truck. ${c} of 3 cut`); }; show(); m.mark('goal', p, 'objective', 'Police post', true); m.each(show);
  await m.until(() => { const d = flat(P.position, p), hot = n.squad.angry; if (d < 34) n.once('near', () => g.ui.toast('The post', 'Two men stand here. From behind: E. Or lead them away with a stone.')); if (P.state !== 'foot') return false; if (P.position.x > x && !hot) return true; return d < 5.5 && (hot || !n.squad.alive.some((q) => flat(q.pos, p) < 11 && q.mind !== 'look')); });
}
const HOW = 'C to creep. Shift is loud. Green ring: nobody hears you';

export const ROOF: Mission = {
  id: 'roya', title: "Roya's Roof", dari: 'بام رویا', sub: 'Tak Tak, the first night. They hear everything, so be where it is loud.', at: 'teahouse_door', hour: 21.6, traffic: 0, ambient: 0, heat: false, pay: 0, tale: 'taktak',
  steps: [
    { id: 'tea', back: (m) => { m.data.keep = {}; m.put('tea_seat_player'); dusk(m); }, enter: async (m) => {
      const g = m.g, P = g.player, me = spot(g, 'tea_seat_player'), s = spot(g, 'tea_seat_uncle'), n = begin(m, false); n.busy = true; const k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' }); P.teleport(me.x, me.z, Math.atan2(s.x - me.x, s.z - me.z), me.y); void P.play('sit_ground', { loop: true }); m.after(() => void P.play(null), true); k.faceTo(P.position); const ax = (me.x + s.x) / 2, az = (me.z + s.z) / 2, w = Math.atan2(s.x - me.x, s.z - me.z), side = 1.15, rx = ax + Math.cos(w) * side, rz = az - Math.sin(w) * side; const r = n.friend('roya', { x: rx, y: me.y, z: rz, yaw: w - Math.PI / 2 }); r.floor = me.y; void r.play('sit_ground', { loop: true });
      const mine = raise(P, item('tea'), true); m.after(() => mine.end(), true); const c = two(m, () => vec(me), () => vec(s), true, true), d = two(m, () => vec(me), () => r.position, true, false);
      await m.scene([
        { cam: c.both, who: K, text: 'Eleven nights. After dark one may not start an engine. One may not drop a pot. They hear it.', dari: 'یازده شب شد. شب، دیگ هم از دست کس بیفتد، می‌شنوند.', secs: 5.6 },
        { cam: c.a, who: N, text: 'WHAT?', dari: 'چی؟', secs: 1.6 },
        { cam: c.b, who: K, text: 'That. Exactly that, nephew. Five years beside aeroplanes, and now you can only shout.', dari: 'همی گپ است، جان کاکا. تو فقط چیغ می‌زنی.', secs: 4.8 },
        { cam: d.b, who: R, text: 'The Listeners have three horns in the bazaar, as big as doors. One horn knows the direction. Two know the place. Then a gun truck comes.', dari: 'سه بلندگوی کلان دارند. هر صدا را می‌شنوند.', secs: 7.2 },
        { cam: c.b, who: K, text: 'And this morning they took Nilofar. The only mechanic in the valley. My generator has not spoken since.', dari: 'امروز صبح نیلوفر را بردند.', secs: 5.6 },
        { cam: d.a, who: N, text: 'Where did they take her?', dari: 'کجا بردند؟', secs: 2.4 },
        { cam: d.b, who: R, text: 'They write everything in a book. The book is at the police post. So is every rifle in this town.', dari: 'همه چیز را در کتاب می‌نویسند. کتاب در پسته است.', secs: 5.4 },
        { cam: c.b, who: K, text: 'Mine too. They gave me a receipt.', dari: 'تفنگ مرا هم بردند. رسید دادند.', secs: 3 },
        { cam: c.a, who: N, text: 'Then I go tonight. Very quietly.', dari: 'امشب می‌روم. بسیار آرام.', secs: 3 },
        { cam: c.both, who: K, text: 'You. Quietly.', dari: 'تو؟ آرام؟', secs: 2.2, do: () => mine.up(1.4) },
        { cam: d.b, who: R, text: 'He need not be quiet. He needs something louder. Put me on a roof, and I will tell you when.', dari: 'مرا به یک بام برسان. من برایت می‌گویم چه وقت.', secs: 5.8 },
      ]); await m.guard(g.ui.fade(1, 0.4)); k.remove(); m.people.delete('kaka'); r.remove(); m.people.delete('roya'); n.busy = false; n.trucks(); n.guards();
    } },
    { id: 'roof', back: (m) => { if (!m.data.tak) begin(m); start(m); m.data.street = true; dusk(m); }, enter: async (m) => {
      const g = m.g, P = g.player, n = night(m); if (!m.data.street) start(m); m.data.street = true; const s = beside(m), r = n.friend('roya', s); r.follow(P.position, 1.9); m.after(() => { if (!r.gone) r.follow(null); }, true); void g.ui.fade(0, 0.6); g.ui.toast('Your ring', 'It shows how far you can be heard. It turns green while something louder covers you.'); let t = 0, a = 0; m.each((dt) => { t += dt; if (a === 0 && t > 11) { a = 1; m.chat([[R, 'My soles are felt. I took them from one of them. Yours are not.', 'بوت‌های من از نمد است. از تو نیست.']]); } if (a === 1 && t > 24) { a = 2; g.ui.toast('A stone', `Hold 3, aim, let go. They go to where it falls, and the horns turn there.`); n.hud.orders = true; } if (a === 2 && n.horns.list[0].inside && !n.horns.list[0].cut) { a = 3; g.ui.toast('The red field', 'A horn hears every step in it. Creep and keep eleven metres away, or walk while something is louder.'); } });
      m.goal('Take Roya to a roof', HOW); let pick: Roof | null = null; const off: (() => void)[] = []; for (const k of ['low', 'tall'] as Roof[]) { const q = ROOFS[k], p = V(q.door[0], g.world.heightAt(...q.door), q.door[1]); m.mark('roof-' + k, p, 'objective', q.name, true); g.interact.add({ id: 'roof-' + k, pos: p, r: 2.6, label: `Send Roya up: ${q.name.toLowerCase()}`, priority: 5, enabled: () => !n.squad.angry && P.state === 'foot' && flat(r.position, p) < 9, run: () => { pick = k; } }); off.push(() => g.interact.remove('roof-' + k)); let told = false; m.each(() => { if (!told && flat(P.position, p) < 9) { told = true; g.ui.toast(q.name, q.note); } }); } off.forEach((f) => m.after(f, true));
      await m.until(() => !!pick); off.forEach((f) => f()); const k = pick! as Roof, q = ROOFS[k]; n.keep.roof = k; n.busy = true; await m.guard(g.ui.fade(1, 0.4)); r.remove(); m.people.delete('roya'); const p = top(g, q), y = Math.atan2(255 - p.x, -238 - p.z); n.lookout(p, y); await m.wait(0.35); void g.ui.fade(0, 0.5); await m.scene([
        { cam: m.shot(p, y, { az: 0.75, d: 3.4, h: 1.5, look: 0.75, fov: 42, push: 0.5 }), who: R, text: 'I hear all of it. The shutter, the generator, the tinsmith. I will count for you.', dari: 'همه را می‌شنوم. برایت حساب می‌کنم.', secs: 4.8 },
        { cam: m.shot(p, y + Math.PI, { az: 0.35, d: 2.6, h: 1.35, look: 1.0, fov: 50, push: 0.4 }), who: R, text: k === 'low' ? 'From here I see you as far as the grocer. After that you are alone.' : 'From here I see the post. Nobody comes near you without my word.', dari: k === 'low' ? 'تا دکان بقالی تو را می‌بینم.' : 'از اینجا پسته را می‌بینم.', secs: 4.6 },
      ]); n.busy = false; if (k === 'low') g.ui.toast('Arm signs', 'She sees your arms: 2 puts out all lamps for a while. 1 tells the tinsmith to hammer at once, when he can see you.'); else g.ui.toast('Arm signs', '1 tells the tinsmith to hammer at once. 2 lets Roya put out all lamps for a while.');
    } },
    { id: 'cross', back: (m) => { dusk(m); if (!m.data.tak) { begin(m); doorstep(m); } }, enter: (m) => road(m, 124) },
    { id: 'half', back: (m) => { dusk(m); if (!m.data.tak) { const low = (m.data.keep as Keep | undefined)?.roof !== 'tall'; begin(m, true, low ? HALF : undefined); if (low) m.put({ x: HALF.x, z: HALF.z, y: m.g.world.floorAt(HALF.x, HALF.z), yaw: 1.7 }); else doorstep(m); } }, enter: (m) => road(m) },
    { id: 'post', back: (m) => { dusk(m); if (!m.data.tak) { begin(m, true, POST); m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI }); } }, enter: async (m) => {
      const g = m.g, P = g.player, n = night(m), c = V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z), CRATE.z), table = m.data.desk as THREE.Object3D, ear = table.getObjectByName('ear')!; const dp = table.position; void n.gas(); await m.use("Take back Kaka's rifle", 'It lies in the crate beside the hut', () => V(c.x, c.y + 0.4, c.z), 'Take the rifle', 2.3); g.audio.play('bolt', { pos: c }); if (n.squad.angry) { /* no time to read: the fight begins with her voice in the horns, and the book waits */ n.keep.unread = true; n.rifle.take(); arm(n); g.audio.play('line_ring', { pos: dp }); m.chat([[O, 'Nasrin, the Operator. I will speak to your right ear, Jan Mohsen. The left one is no use to either of us.', 'من نسرین استم. به گوش راستت گپ می‌زنم.'], [O, 'My truck is on its way.', 'موتر من در راه است.']]); return; } n.busy = true; const sx = table.position.x + 0.12, sz = table.position.z + 0.85; await m.guard(g.ui.fade(1, 0.3)); n.dismiss(true); P.teleport(sx, sz, Math.PI + 0.05, g.world.floorAt(sx, sz)); /* the rifle leans on the table while he reads and speaks */ const lean = rifle(); lean.position.set(dp.x + 0.5, dp.y + 0.34, dp.z + 0.32); lean.rotation.set(-1.36, 0, 0, 'YXZ'); g.scene.add(lean); g.engine.adopt(lean); const call = raise(P, handset()); let on = true; const armed = () => { if (!on) return; on = false; call.end(); ear.visible = true; lean.removeFromParent(); }; m.after(armed); await m.wait(0.25); void g.ui.fade(0, 0.35); const at = () => P.position; const ring = () => g.audio.play('line_ring', { pos: dp });
      await m.scene([
        ...book(dp),
        { cam: m.shot(at, P.yaw, { az: 0.5, d: 2.2, h: 1.55, fov: 40 }), secs: 2.3, do: ring },
        { cam: m.shot(at, P.yaw, { az: 0.32, d: 1.7, h: 1.58, look: 1.52, fov: 36 }), who: O, text: 'Number, please. I know it already, but it is polite to ask.', dari: 'نمبر، لطفاً. می‌دانم، اما پرسیدن ادب است.', secs: 4.4, do: () => { ear.visible = false; call.up(1e9, true); } },
        { who: N, text: 'WHO IS THERE?', dari: 'کی است؟', secs: 1.9 },
        { who: O, text: 'Nasrin, the Operator. I will speak to your right ear, Jan Mohsen. The left one is no use to either of us.', dari: 'من نسرین استم. به گوش راستت گپ می‌زنم.', secs: 6 },
        { cam: m.shot(at, P.yaw, { az: -0.6, d: 2.5, h: 1.3, fov: 42 }), who: O, text: 'My truck is on its way. It needs three minutes. You will need all of them to', dari: 'موتر من در راه است. سه دقیقه', secs: 3.4 },
        { secs: 1.5, do: () => { g.audio.play('wire_cut', { pos: dp }); call.down(); } },
        { who: N, text: 'Wrong number.', dari: 'نمبر غلط است.', secs: 2.2 },
      ]); armed(); n.rifle.take(); n.busy = false; arm(n); n.squad.saw(P.position);
    } },
    { id: 'fight', back: (m) => { if (!m.data.tak) { const n = begin(m, true, POST); m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 }); n.rifle.take(); void n.gas(); n.clock = 180 - 30 * n.horns.live.length; n.squad.saw(m.g.player.position); } }, enter: async (m) => {
      const g = m.g, P = g.player, n = night(m); g.audio.music('chase'); n.wake(P.position); g.ui.toast(`${n.total} of them are coming`, n.horns.live.length ? `Two more for each horn that still listens. ${n.horns.live.length} did.` : 'No horn is left to call more of them.'); let was = -1, t = 0, a = 0; m.each((dt) => { t += dt; const l = n.left; if (l !== was) { was = l; g.ui.meter(`Listeners: ${l} left`, l, n.total); m.goal('Hold the post', 'Right click aims, left click shoots. On the hammer blow nobody hears it'); } if (a === 0 && t > 6) { a = 1; m.chat([n.sees(P.position) ? [R, 'Wait for the hammer. When the ring closes, shoot.', 'صبر کن. با چکش یکجا بزن.'] : [N, 'Listen for the hammer. Shoot with it.', 'با صدای چکش.']]); } if (a === 1 && t > 20) { a = 2; g.ui.toast('Get behind something', 'Two of them shoot at a time. A yellow arc shows who takes aim. R loads, 1 calls the hammer.'); } if (a === 2 && t > 40) { a = 3; g.ui.toast('The gas bottle', 'One stands at the bolani stall. Take it, and you will see where the gun truck is going to stop.'); g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: 'Gas bottle' }); } }); m.after(() => g.ui.unmark('gas'));
      await m.until(() => n.left === 0 || !!n.truck); g.ui.meter(null);
    } },
    { id: 'truck', back: (m) => { if (!m.data.tak) { const n = begin(m, false); n.trucks(); m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 }); n.rifle.take(); n.fight = n.squad.hot = true; void n.gas(); n.clock = 40; n.squad.saw(m.g.player.position); } }, enter: async (m) => {
      const g = m.g, P = g.player, n = night(m); g.audio.music('chase'); if (!n.truck) { n.clock = Math.min(n.clock ?? 45, 60); m.goal('Get ready for the gun truck', 'It comes from the east. Carry the gas bottle to where it will stop, or find a wall'); g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: 'Gas bottle' }); m.after(() => g.ui.unmark('gas')); n.squad.saw(P.position); if (n.sees(P.position)) m.chat([[R, 'All of them are down. But I hear an engine. A heavy one.', 'یک موتر سنگین می‌آید.']]); m.each(() => { if (!n.truck && !n.trap) n.squad.saw(P.position); }); await m.until(() => !!n.truck); }
      g.ui.unmark('gas'); m.goal('Stop the gun truck', 'His head shows above the plate while he loads. Or the engine, or the bottle beside it'); g.ui.toast('The gun truck', 'A red line shows where it will shoot. Get behind a wall, move between two bursts.'); m.each(() => { const v = n.truck!.car; if (!n.truck!.fate) g.ui.meter('Gun truck', v.health, v.maxHealth); }); await m.until(() => !!n.truck!.fate); g.ui.meter(null); m.data.fate = n.truck!.fate; await m.until(() => n.left === 0 || n.squad.alive.every((q) => flat(q.pos, P.position) > 45)); for (const q of n.squad.alive) q.n.remove(); g.audio.music(null); await m.wait(2.4);
    } },
    { id: 'quiet', back: (m) => { if (!m.data.tak) { begin(m, false); m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI }); } }, enter: async (m) => {
      const g = m.g, P = g.player, n = night(m); n.busy = true; await m.guard(g.ui.fade(1, 0.6)); n.rifle.take(); P.carry(null); n.rifle.sling(true); const dp = (m.data.desk as THREE.Object3D).position, x = dp.x + 0.75, z = dp.z + 1.25; P.teleport(x, z, Math.PI + 0.7, g.world.floorAt(x, z)); m.people.get('roya')?.remove(); m.people.delete('roya'); const rx = dp.x - 0.6, rz = dp.z + 0.95, r = n.friend('roya', { x: rx, y: g.world.floorAt(rx, rz), z: rz, yaw: 2.6 }) as Person; const kx = dp.x + 2.2, kz = dp.z + 1.9, k = m.person('kaka', 'elder_man', K, { x: kx, y: g.world.floorAt(kx, kz), z: kz, yaw: -1.9 }); face(m, k); await m.wait(0.5); void g.ui.fade(0, 0.7); const c = two(m, () => P.position, () => r.position), d = two(m, () => P.position, () => k.position);
      await m.scene([
        ...(n.keep.unread ? book(dp) : []),
        { cam: c.both, secs: 2.4, do: () => g.audio.play('line_ring', { pos: dp }) },
        { cam: c.b, who: 'A voice on the line', text: 'Evening call. Bamyan?', dari: 'بامیان؟', secs: 2.6 },
        { cam: c.a, secs: 1.6 },
        { cam: c.b, who: R, text: 'All quiet.', dari: 'همه جا آرام است.', secs: 2.4 },
        { cam: c.a, who: N, text: 'You sound just like one of them.', dari: 'عین خودشان گپ می‌زنی.', secs: 3 },
        { cam: c.b, who: R, text: 'I read the news for two years. I can say anything in that voice. Tomorrow they will ask again.', dari: 'فردا باز می‌پرسند.', secs: 5.2 },
        { cam: d.b, who: K, text: 'Is that my rifle? You scratched it.', dari: 'این تفنگ من است؟ خط انداختی.', secs: 3 },
        { cam: d.a, who: N, text: 'They took Nilofar to Mazar-e Sharif, Kaka. She builds engines that nobody can hear.', dari: 'نیلوفر را به مزار بردند.', secs: 5 },
        { cam: c.b, who: R, text: 'Mazar is my city. Every town on the road there has a post like this one.', dari: 'مزار شهر من است.', secs: 4.4 },
        { cam: c.both, who: N, text: 'Then we knock at every one of them.', dari: 'پس هر دروازه را تک تک می‌زنیم.', secs: 3.6 },
      ]); n.busy = true; const t = Math.round(n.time), k2 = n.keep; m.data.facts = [['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`], ['Horns cut', `${k2.cut?.length ?? 0} of 3`], ['Shots nobody heard', `${k2.hidden ?? 0} of ${k2.shots ?? 0}`]];
    } },
  ],
};
/** On the street before the tea house, out of the light. */
function start(m: Run) { const g = m.g, d = spot(g, 'teahouse_door'), x = d.x + Math.sin(d.yaw) * 1.8, z = d.z + Math.cos(d.yaw) * 1.8; m.put({ x, z, y: g.world.floorAt(x, z), yaw: 1.62 }); }
function beside(m: Run): Spot { const g = m.g, P = g.player.position, x = P.x - 1.6, z = P.z + 0.7; return { x, z, y: g.world.floorAt(x, z, P.y + 0.6), yaw: 1.6 }; }
