import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { V3, Vehicle } from '../../core/types';
import { relic, vec } from '../kit';
import type { Mission, Run } from '../run';
import { B, N, PAINT, Z, face, turn, two } from '../story';
import { pickaback } from './carry';
import { Gusts } from './night';
import { biscuits } from './props';
import { Abseil, Face, Wall, type Rot, type Will } from './rope';
const F = 'Farid', G = 'Nilofar';
/** The rock east of Shahmama. The rope runs over the edge at EDGE; Farid sits on the shelf in the next gully, forty-five metres lower. */
const EDGE = { x: -155, y: 113.2 }, SHELF = { x: -149.5, z: -951.6 }, ROPE = 50;
/** Farid's red ribbons, from the top to the shelf, and the rock that nobody should touch. */
const PEGS: [number, number][] = [[-156.6, 106.5], [-158.2, 98], [-153, 91], [-151.3, 82], [-150, 74]], ROTTEN: Rot[] = [{ x: -153.5, y: 100.8, rx: 1.9, ry: 1.9 }, { x: -157, y: 88.4, rx: 2.7, ry: 1.9 }, { x: -155, y: 80, rx: 2.1, ry: 2.5 }];
type Body = Vehicle & { place(x: number, z: number, yaw: number, y?: number): void };
const at = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const shelf = (m: Run) => { const h = m.g.physics.groundY(SHELF.x, 74, SHELF.z, 14) ?? 67; return { x: SHELF.x, z: SHELF.z, y: h, yaw: 0.2 }; };
/** Pickup, wall, ribbons, loose rock. Only on a black screen. */
async function rock(m: Run) {
  if (m.data.face) return; const g = m.g, v = m.car('hilux', 'hilux', at(m, EDGE.x - 0.4, -975, Math.PI), { color: PAINT }) as Body; v.place(EDGE.x - 0.4, -975, Math.PI, g.world.floorAt(EDGE.x, -975)); v.setAi({ mode: 'park' }); const all = await m.guard(Promise.all([1, 2, 4].map((n) => g.assets.model(`nature/rock_${n}.glb`)))); const rocks = all.map((q) => { const o = q!.scene.clone(); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); o.position.sub(b.getCenter(new THREE.Vector3())); const t = new THREE.Group(); t.add(o); t.scale.setScalar(1 / Math.max(s.x, s.y, s.z)); return t; }); await m.wait(0.1);
  const wall = new Wall(g, -174, -138, 60, 114.5, -905), f = (m.data.face = new Face(g, wall, PEGS, ROTTEN, rocks)), w = (m.data.wind = new Gusts(m, [8, 13], [3, 4.6])); w.lit = 0.5; m.each((dt) => f.tick(dt, w.s), true); m.after(() => f.end());
}
/** The map ends in the rock; the ground on top belongs to the cliff itself. People and cars find it while the mission runs. */
function summit(m: Run) { const g = m.g, W = g.world, f = (x: number, z: number, y: number) => { if (x < -185 || x > -125 || z > -957 || z < -996 || y < 100) return null; const h = g.physics.groundY(x, Math.min(y + 1.4, 140), z, 60); return h !== null && h > 100 ? h : null; }; W.floors.push(f); m.after(() => { const i = W.floors.indexOf(f); if (i >= 0) W.floors.splice(i, 1); }); }
/** Right after loading no ray finds the rock yet, and everybody would stand at the foot of the cliff. */
const top = async (m: Run) => { summit(m); await m.until(() => m.g.physics.groundY(EDGE.x, 140, -967, 60) !== null); m.put(at(m, EDGE.x - 1.5, -967.4, 1.4)); await rock(m); };
const wind = (m: Run) => m.data.wind as Gusts, face2 = (m: Run) => m.data.face as Face;
/** The strength in his hands, what the wind and the rock do to it. Resolves when `done` says so. */
async function hang(m: Run, a: Abseil, o: { will: (dt: number) => Will; done: () => boolean; words?: () => string; loss: number; lost: string }) {
  const g = m.g, P = g.player, f = face2(m), w = wind(m); let hurt = 0, dir = 1, blew = false, tell = 0; const cry = (k: number) => { if (hurt > 0) return; hurt = 2.2; f.crack(k, a.x, a.y); a.grip -= 0.2; P.camera.shake(0.5, 0.4); g.audio.play('grunt', { vol: 0.6 }); if (tell++ < 1) m.chat([[G, 'Not the dark rock! It has waited a thousand years for you!', 'سنگ سیاه را نی! هزار سال منتظر تو بوده!']]); }; m.after(() => g.ui.meter(null), true); a.onStep = (x, y) => { const k = f.rotten(x, y); if (k >= 0) cry(k); }; a.onLand = (x, y) => { const k = f.rotten(x, y); if (k >= 0) cry(k); };
  await m.until((dt) => {
    hurt -= dt; if (w.blowing !== blew) { blew = w.blowing; if (blew) dir = Math.random() < 0.5 ? -1 : 1; } a.wind = w.s * dir * (a.onWall ? 2.6 : 3.6); const q = o.will(dt); a.tick(dt, q); const peg = a.onWall ? f.hold(a.x, a.y) : -1; a.rest = peg >= 0 && Math.abs(a.vl) < 0.3; const sin = Math.abs(a.x - a.edge.x) / a.l;
    const lose = a.rest ? -0.3 : o.loss * (a.onWall ? 1 + (q.down ? 0.7 : 0) + (q.up ? 1 : 0) + Math.abs(q.side) * 0.6 + sin * 3 + w.s * 2 : 3.4); a.grip = Math.max(0, Math.min(1, a.grip - lose * dt)); g.ui.meter(a.rest ? 'Good foothold. The hands rest' : a.grip > 0.6 ? 'Your hands are fresh' : a.grip > 0.3 ? 'Your hands are getting tired' : 'Your hands burn. Find a red ribbon!', a.grip);
    if (a.grip <= 0) { a.slide(); P.camera.shake(0.8, 0.5); if (a.slips > 2) m.fail(o.lost); else m.chat([[G, a.slips === 1 ? 'The knot holds! My knots always hold!' : 'It still holds. Do not make a habit of it!', a.slips === 1 ? 'گره‌ام محکم است!' : 'باز هم محکم است. عادت نکو!']]); } return o.done();
  });
}
export const ledge: Mission = {
  id: 'ledge', title: 'The Ledge', dari: 'لب صخره', sub: 'Only forwards.', at: 'small_base', hour: 9.2, traffic: 0.2, ambient: 0.4, heat: false, sky: { season: 'winter', weather: 'clear' }, pay: 500,
  steps: [
    { id: 'top', back: (m) => top(m), enter: async (m) => {
      const g = m.g, P = g.player; g.audio.music('explore'); const n = m.person('nilofar', 'woman_b', G, at(m, EDGE.x + 0.7, -967, -1.6)), b = m.person('basir', 'boy', B, at(m, EDGE.x + 0.4, -969.4, -0.8)); face(m, n); face(m, b); turn(m, n.position); const c = { a: () => m.shot(() => P.position, P.yaw, { az: 1.12, d: 1.75, h: 1.6, look: 1.46, fov: 37 }), b: two(m, () => P.position, () => n.position).b };
      await m.scene([
        { cam: { from: [EDGE.x + 34, 101, -922], to: [EDGE.x + 28, 104, -926], look: [EDGE.x - 1, 108, -962], fov: 46, dur: 8, ease: 'linear' }, who: G, text: 'His name is Farid. He measures the cliff for his diploma. This morning he measured it with his foot. Now he sits on a shelf down there and cannot climb up.', dari: 'نامش فرید است. کوه را برای دیپلوم اندازه می‌گیره. امروز صبح با پای اندازه گرفت. حالی سر یک لب سنگ شیشته، بالا شده نمی‌تانه.', secs: 9.4 },
        { cam: c.a, who: N, text: 'He went down there alone? With what?', dari: 'تنها رفته؟ با چی؟', secs: 3 },
        { cam: c.b, who: G, text: 'With a rope. My mother hangs wet shirts on better ones.', dari: 'با ریسمان. مادرم کالای تر را هم سر ریسمان بهتر می‌اندازه.', secs: 4.6 },
        { cam: () => m.shot(() => b.position, b.yaw, { az: 0.45, d: 2, h: 1.2, look: 1.05, fov: 38 }), who: B, text: 'And I drive! When you shout, I pull. Kaka says I may. Only forwards.', dari: 'مه موتروان استم! صدا کدی، کش می‌کنم. کاکا گفته: فقط پیش.', secs: 5.2 },
        { cam: c.a, who: N, text: 'And if you have to go backwards?', dari: 'اگر پس رفتن لازم شد؟', secs: 2.6 },
        { cam: () => m.shot(() => b.position, b.yaw, { az: -0.35, d: 1.8, h: 1.2, look: 1.05, fov: 36 }), who: B, text: 'Then I call Kaka.', dari: 'باز کاکا را صدا می‌کنم.', secs: 2.6 },
        { cam: { from: [EDGE.x - 5, 107.4, -949.5], to: [EDGE.x - 5.4, 105, -948], look: [EDGE.x - 1.5, 105.7, -955.4], lookTo: [EDGE.x - 0.2, 100.6, -953.6], fov: 42, dur: 9, ease: 'linear' }, who: G, text: 'The red ribbons are his. Where one hangs, a foot finds a hold. Where the rock is dark, do not touch it.', dari: 'فیته‌های سرخ از فرید است. آنجا پای جای داره. سنگ سیاه را دست نزن.', secs: 6.6 },
        { cam: c.b, who: G, text: 'The rope is fifty metres long. The cliff is eighty. So do not walk past him.', dari: 'ریسمان پنجاه متر است، کوه هشتاد. از پیشش تیر نشو.', secs: 5.2 },
        { cam: c.a, who: N, text: 'Bibi Gul hid the second hand somewhere in this rock. But first the student.', dari: 'بی‌بی گل دست دوم را در همی کوه پت کده. مگر اول محصل.', secs: 5 }, { secs: 0.5 },
      ]); n.faceTo(null); b.faceTo(null); await m.use('Tie yourself to the rope', 'It lies at the edge', () => new THREE.Vector3(EDGE.x, g.world.floorAt(EDGE.x, -964.6), -964.6), 'Take the rope', 2.2); await m.guard(g.ui.fade(1, 0.4));
    } },
    { id: 'down', back: (m) => top(m), enter: async (m) => {
      const g = m.g, P = g.player, I = g.input, f = face2(m), S = shelf(m), car = m.cars.get('hilux')!, far = m.person('farid', 'man_a', F, S, { anim: 'sit_ground', look: 2, yaw: 0.2 }); if (!m.people.has('nilofar')) m.person('nilofar', 'woman_b', G, at(m, EDGE.x + 1.6, -964.6, 0.1)); else { const p = at(m, EDGE.x + 1.6, -964.6, 0.1); void m.people.get('nilofar')!.walkTo(p.x, p.z, { stop: 0.3 }); }
      m.people.get('basir')?.remove(); m.people.delete('basir'); P.setControl(false); const a = (m.data.ab = new Abseil(m, f.wall, EDGE.x, EDGE.y, new THREE.Vector3(EDGE.x - 0.4, car.position.y + 0.55, car.position.z + 2.3), 1.6)); P.camera.release(); P.camera.yaw = Math.PI + 1.0; P.camera.pitch = -0.5; g.ui.letterbox(false); g.ui.hud(true); g.audio.music('tense'); await m.wait(0.3); void g.ui.fade(0, 0.6);
      const say = () => m.goal('Climb down to Farid', `Hold S and press Space: you jump down a few metres. W up, A and D sideways. Rope: ${Math.round(Math.min(ROPE, a.l))} of ${ROPE} m`); say(); g.ui.toast('Red ribbons', 'Stand there and your hands get their strength back. When they give up three times, it is over.'); m.mark('goal', () => far.position, 'objective', F); let shown = 0, part = 0, warn = -1, stone: ReturnType<Face['drop']> | null = null; const drops = [103, 86.5]; const TALK: [number, [string, string, string?][]][] = [[108, [[B, 'Is it high?', 'بلند است؟'], [N, 'I am not looking.', 'سیل نمی‌کنم.']]], [94, [[F, 'Good morning! Are you from the university?', 'صبح بخیر! از پوهنتون استین؟'], [N, 'I am a driver!', 'مه موتروان استم!'], [F, 'Then who is driving?', 'پس کی موتروانی می‌کنه؟']]], [79, [[N, 'A boy. Only forwards.', 'یک بچه. فقط پیش.'], [F, 'I have a very good helmet. It is at home.', 'کلاه خوب دارم. در خانه است.']]]];
      await hang(m, a, { loss: 0.0135, lost: 'Your hands gave up. The knot held, the pickup held, and Basir pulled you up like a bucket of water. Rest at every red ribbon.', will: (dt) => {
        const r = Math.round(a.l); if (r !== shown) { shown = r; say(); } while (part < TALK.length && a.y < TALK[part][0]) m.chat(TALK[part++][1]); if (drops.length && a.y < drops[0]) { drops.shift(); warn = 1.5; void g.ui.say(G, 'Stone! Get away!', 'سنگ! یک طرف شو!', 1.4); stone = f.drop(a.x, Math.min(EDGE.y, a.y + 24)); }
        if (stone && warn > -3) { warn -= dt; const q = stone.o.position; if (Math.abs(q.x - a.x) < 0.75 && Math.abs(q.y - a.y - 0.8) < 1.1 && a.off < 0.5) { stone = null; a.grip -= 0.34; a.vx += 1.4; P.camera.shake(0.9, 0.5); g.audio.play('hurt', { vol: 0.7 }); } } return { down: I.down('KeyS') && a.l < ROPE ? 1 : 0, up: I.down('KeyW') ? 1 : 0, side: (I.down('KeyD') ? 1 : 0) - (I.down('KeyA') ? 1 : 0), push: I.pressed('Space') };
      }, done: () => Math.abs(a.x - S.x) < 2 && a.y < S.y + 1.4 }); m.data.gone = 1; await m.guard(g.ui.fade(1, 0.5));
    } },
    { id: 'pull', back: (m) => top(m), enter: async (m) => {
      const g = m.g, P = g.player, I = g.input, f = face2(m), S = shelf(m), car = m.cars.get('hilux') as Body, w = wind(m); (m.data.ab as Abseil | undefined)?.end(); P.setControl(true); const far = m.people.get('farid') ?? m.person('farid', 'man_a', F, S, { anim: 'sit_ground', look: 2, yaw: 0.2 }); if (!m.people.has('nilofar')) m.person('nilofar', 'woman_b', G, at(m, EDGE.x + 1.6, -964.6, 0.1)); const box = biscuits(); box.position.set(S.x - 0.35, S.y + 0.02, S.z + 0.42); box.rotation.y = 0.5; g.scene.add(box); g.engine.adopt(box); m.after(() => box.removeFromParent());
      const px = S.x - 1.5, pz = S.z + 0.5, py = g.physics.groundY(px, S.y + 2.5, pz, 6) ?? S.y; P.teleport(px, pz, Math.atan2(S.x - px, S.z - pz), py); far.faceTo(P.position); P.setControl(false); void P.play('crouch_idle', { loop: true }); await m.wait(0.5); void g.ui.fade(0, 0.6); const fp = far.position, c = { f: () => m.shot(() => fp, Math.atan2(px - fp.x, pz - fp.z), { az: 0.75, d: 1.9, h: 1.05, look: 0.75, fov: 40 }), n: () => m.shot(() => P.position, Math.atan2(fp.x - px, fp.z - pz), { az: -0.5, d: 1.7, h: 0.62, look: 0.86, fov: 40 }), wide: { from: [S.x + 9, S.y + 5, S.z + 15], to: [S.x + 7, S.y + 4.4, S.z + 13], look: [S.x - 1, S.y + 1.2, S.z], fov: 46, dur: 8, ease: 'linear' } as ReturnType<Run['shot']> };
      await m.scene([
        { cam: c.wide, who: F, text: 'My foot is not good. But look what was behind the stone! I knew it from my measurements. There was one centimetre too much.', dari: 'پایم خوب نیست. مگر سیل کو، پشت سنگ چی بود! از اندازه‌ها فهمیدم: یک سانتی زیاد بود.', secs: 8 },
        { cam: c.n, who: N, text: 'Did you open it?', dari: 'بازش کدی؟', secs: 2.2 },
        { cam: c.f, who: F, text: 'It is not mine. And I had both hands full with falling.', dari: 'از مه نیست. هر دو دستم هم بند افتادن بود.', secs: 4.4 },
        { cam: c.n, who: N, text: 'You hold the box. I hold you.', dari: 'تو قطی را بگیر، مه ترا.', secs: 2.8 },
        { cam: c.f, who: F, text: 'And who holds you?', dari: 'ترا کی می‌گیره؟', secs: 2.2 },
        { cam: c.n, who: N, text: 'A boy with a pickup.', dari: 'یک بچه با موتر.', secs: 2.6 }, { secs: 0.5 },
      ]); m.still(); await m.guard(g.ui.fade(1, 0.5)); void P.play(null); P.setControl(false);
      const l0 = Math.hypot(S.x + 0.2 - EDGE.x, EDGE.y - (S.y + 0.6)), hook = new THREE.Vector3(EDGE.x - 0.4, car.position.y + 0.55, car.position.z + 2.3), a = (m.data.ab = new Abseil(m, f.wall, EDGE.x, EDGE.y, hook, l0, S.x + 0.2)); a.heavy = true; const { pack, hand } = pickaback(g, far, 0.3, 0.46); box.removeFromParent(); box.position.copy(hand).add(new THREE.Vector3(-0.12, -0.02, 0.02)); box.rotation.set(0.2, 0.3, 0); box.scale.setScalar(0.62); pack.add(box); P.root.add(pack); const v = new THREE.Vector3(); a.more = (r: Rig) => { r.local('Spine2', v); pack.position.set(v.x, v.y - 0.3, v.z - 0.24); pack.rotation.set(0.24, 0, Math.sin(g.time * 1.7) * 0.02 + a.wind * 0.03); }; m.data.pack = pack; m.after(() => pack.removeFromParent());
      P.camera.release(); P.camera.yaw = Math.PI - 0.8; P.camera.pitch = -0.05; g.ui.letterbox(false); g.ui.hud(true); await m.wait(0.3); void g.ui.fade(0, 0.6); m.goal('Bring Farid up', 'Hold W: Basir pulls. Let go when the wind comes. A and D sideways, round the dark rock.'); m.mark('goal', () => a.edge, 'objective', 'The edge'); let pull = 0, back = 0, wrong = false, part = 0; const TALK: [number, [string, string, string?][]][] = [[72, [[N, 'Pull, Basir!', 'کش کو، بصیر!'], [B, 'Forwards!', 'پیش!']]], [84, [[F, 'Are you afraid?', 'می‌ترسی؟'], [N, 'I have no hand free for that.', 'دستم بند است، وقت ترس ندارم.']]], [103, [[F, 'From here it is seventy-nine metres and forty.', 'از اینجه هفتادونه متر و چهل سانتی است.'], [N, 'Farid.', 'فرید.'], [F, 'I only say it because it is correct.', 'فقط چون درست است.']]]];
      await hang(m, a, { loss: 0.0105, lost: 'Your hands gave up. Nilofar let you both down to the shelf again, slowly, without a word.', will: (dt) => {
        while (part < TALK.length && a.y > TALK[part][0]) m.chat(TALK[part++][1]); if (!wrong && a.y > 94) { wrong = true; back = 1.5; m.chat([[F, 'That was downwards.', 'ای خو پایان بود.'], [B, 'Sorry! It is the same stick!', 'ببخشی! گیرش یک چوب است!']]); } back -= dt; const want = I.down('KeyW') && back <= 0; pull += ((want ? 1 : 0) - pull) * (1 - Math.exp(-dt * 3.2)); if (pull > 0.1 && w.s > 0.4 && a.onWall) a.grip -= 0.1 * w.s * dt; const z = -975 - (l0 - a.l); hook.z = z + 2.3; hook.y = g.world.floorAt(EDGE.x, z) + 0.55; return { down: back > 0 ? 2.2 : 0, up: pull, side: (I.down('KeyD') ? 1 : 0) - (I.down('KeyA') ? 1 : 0), push: I.pressed('Space') };
      }, done: () => a.l < 2.1 }); g.ui.unmark('goal'); m.data.gone = 2; await m.guard(g.ui.fade(1, 0.5)); a.end(); pack.removeFromParent(); m.people.delete('farid'); car.place(EDGE.x - 0.4, -990, Math.PI, g.world.floorAt(EDGE.x, -990));
    } },
    { id: 'tin', back: (m) => top(m), enter: async (m) => {
      const g = m.g, P = g.player; g.audio.music('explore'); m.data.wind.lit = 0.2; for (const k of ['nilofar', 'farid', 'basir']) { m.people.get(k)?.remove(); m.people.delete(k); } const o = { x: EDGE.x + 1, z: -971 }, f = m.person('farid', 'man_a', F, at(m, o.x + 1.1, o.z - 0.2, -0.7), { anim: 'sit_ground', look: 2 }), z = m.person('zahra', 'woman_a', Z, at(m, o.x - 0.7, o.z - 0.9, 0.5)), n = m.person('nilofar', 'woman_b', G, at(m, o.x + 0.8, o.z - 1.7, 0)), b = m.person('basir', 'boy', B, at(m, o.x - 1.7, o.z - 0.1, 1.1)); const me = at(m, o.x - 0.3, o.z + 1.1, Math.PI); m.put(me); const box = biscuits(true), q = at(m, o.x + 0.1, o.z + 0.1); box.position.set(q.x, q.y + 0.01, q.z); g.scene.add(box); g.engine.adopt(box); const hand = relic(), it = vec(q); hand.position.set(q.x - 0.02, q.y + 0.15, q.z + 0.05); hand.rotation.set(-1.35, 0.5, 0); hand.scale.set(-0.8, 0.8, 0.8); hand.visible = false; g.scene.add(hand); g.engine.adopt(hand); m.after(() => { box.removeFromParent(); hand.removeFromParent(); });
      for (const p of [z, n, b]) p.faceTo(it); face(m, f); await m.wait(0.5); void g.ui.fade(0, 0.7); const on = (p: { position: V3; yaw: number }, az: number, h = 1.5, d = 1.9, look = 1.4) => () => m.shot(() => p.position, p.yaw, { az, d, h, look, fov: 38 }), close = (): ReturnType<Run['shot']> => ({ from: [q.x - 0.5, q.y + 0.85, q.z + 0.75], to: [q.x - 0.35, q.y + 0.72, q.z + 0.6], look: [q.x, q.y + 0.08, q.z], fov: 38, dur: 6, ease: 'linear' });
      await m.scene([
        { cam: { from: [o.x - 5.5, q.y + 2.3, o.z - 5], to: [o.x - 4.6, q.y + 2, o.z - 4.4], look: [o.x + 0.3, q.y + 0.8, o.z + 0.2], fov: 46, dur: 7, ease: 'linear' }, who: F, text: 'I touched nothing. I only fell on it.', dari: 'به هیچ چیز دست نزدم. فقط سرش افتادم.', secs: 3.6 },
        { cam: on(z, 0.45), who: Z, text: 'This is a biscuit tin.', dari: 'ای قطی کلچه است.', secs: 2.6 },
        { cam: close, who: N, text: 'With a scarf in it. A child\'s scarf.', dari: 'بینش یک دستمال است. دستمال یک طفل.', secs: 4, do: () => g.audio.play('cloth') },
        { cam: on(z, -0.4, 1.5, 1.6), who: Z, text: 'I know this scarf. It is in the photograph.', dari: 'ای دستمال را می‌شناسم. در عکس است.', secs: 3.8 },
        { cam: close, secs: 3.4, do: () => { hand.visible = true; g.audio.play('sherd', { vol: 0.6 }); } },
        { cam: on(b, 0.4, 1.2, 1.7, 1.05), who: B, text: 'Ustad? She says nothing. She always says something!', dari: 'استاد؟ هیچ نمی‌گویه! همیشه یک چیز می‌گویه!', secs: 4 },
        { cam: on(z, 0.3, 1.5, 1.4), secs: 2.8 },
        { who: Z, text: 'The edges fit. He gives her the lamp. Or she gives it to him. After fifteen hundred years one could ask them both.', dari: 'لبه‌ها جور می‌آیند. چراغ را به دست یک دیگر می‌تن.', secs: 7.2 },
        { cam: () => m.shot(() => P.position, P.yaw, { az: 0.4, d: 1.9, h: 1.55, look: 1.45, fov: 38 }), who: N, text: '"Where a girl could climb, and an old woman cannot." She was eight.', dari: '«جایی که یک دختر بالا شده می‌تانه، یک پیرزن نی.» هشت‌ساله بود.', secs: 5.4 },
        { cam: on(f, -0.4, 0.95, 1.8, 0.75), who: F, text: 'Will it count for my diploma?', dari: 'در دیپلومم حساب می‌شه؟', secs: 2.8 },
        { cam: on(z, 0.4), who: Z, text: 'First you get a crutch.', dari: 'اول عصا می‌گیری.', secs: 2.8 }, { secs: 1.4 },
      ]);
    } },
  ],
};
