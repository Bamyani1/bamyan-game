import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import { shape, type Shape } from '../../actors/animals';
import { COATS } from '../../world/animals/model';
import type { Npc, NpcModel, V3 } from '../../core/types';
import { lamp, outside, phone, raise, vec } from '../kit';
import type { Mission, Run } from '../run';
import { K, N, face, turn, two } from '../story';
import { item } from '../life/things';
import { Ear, Gusts, boulder, hoofs, lantern, scarf, stick, where, type Lantern } from './night';
import { gelim, pot } from './props';
const G = 'Bibi Gul', O = 'Omid', H = 'Neighbour';
/** Behind the cliff, where the last houses stand on the slope and no road goes. */
const HOUSE = { x: -41, z: -1284, yaw: -2.3 }, START = { x: -58, z: -1250, yaw: -1.2 };
/** Where the boy may sit: three hollows, each on another side of the houses. */
const HOLLOWS = [{ x: -102, z: -1100 }, { x: -254, z: -1136 }, { x: -94, z: -1376 }];
/** The neighbours: where each one searches. None of them is near a hollow. */
const SEARCH: { model: NpcModel; look: number; at: [number, number][] }[] = [{ model: 'man_a', look: 4, at: [[-120, -1230], [-150, -1200], [-170, -1240], [-130, -1262]] }, { model: 'man_c', look: 3, at: [[-60, -1180], [-85, -1165], [-110, -1185], [-80, -1205]] }, { model: 'elder_man', look: 4, at: [[-72, -1300], [-100, -1310], [-120, -1290], [-88, -1278]] }, { model: 'man_b', look: 1, at: [[-190, -1290], [-170, -1330], [-150, -1300], [-175, -1275]] }];
const NIGHT = 540, LAMB = 0.42;
const at = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const wind = (m: Run) => m.data.wind as Gusts, light = (m: Run) => m.data.light as Lantern | null;
/** Night, wind and the neighbours with their lamps. Only on a black screen. */
function slope(m: Run) {
  const g = m.g; g.sky.setWeather('windy', 1); m.after(() => g.sky.setWeather(null)); m.data.wind = new Gusts(m, [9, 15]); wind(m).lit = 0.5;
  SEARCH.forEach((s, i) => { const [x, z] = s.at[0], n = m.person('search' + i, s.model, H, at(m, x, z, i), { look: s.look }); lantern(m, n, 0.16); void (async () => { for (let k = 1 + i; ; k++) { const [a, b] = s.at[k % 4]; await m.guard(n.walkTo(a + Math.random() * 8 - 4, b + Math.random() * 8 - 4, { stop: 1.5 })); await m.wait(2 + Math.random() * 4); } })().catch(() => {}); });
}
/** The lamb, as small as it is: three weeks old, with a head too big for it. */
async function lambkin(m: Run): Promise<Shape> { const s = await m.guard(shape(m.g, 'sheep', { ...COATS.sheep[4], dirt: 0.3 })); s.root.scale.setScalar(LAMB); s.head?.scale.setScalar(1.22); m.g.engine.adopt(s.root); m.each((dt) => s.mixer?.update(dt), true); return s; }
const does = (s: Shape, c: 'lie' | 'idle' | 'alert') => { for (const a of Object.values(s.acts)) a?.stop(); s.acts[c]?.reset().play(); };
const bleat = (m: Run, pos: V3, vol = 0.8) => m.g.audio.play('sheep', { pos, vol, rate: 1.5 + Math.random() * 0.12 });
/** The boy behind his boulder, the lamb beside him. */
async function hidden(m: Run, i: number) {
  const g = m.g, h = HOLLOWS[i], off = await m.guard(boulder(g, h.x, h.z)); m.after(off); /* on the side away from the houses */ const a = Math.atan2(h.x - START.x, h.z - START.z), b = at(m, h.x + Math.sin(a) * 1.75, h.z + Math.cos(a) * 1.75, a + 0.5); const boy = m.person('omid', 'boy', O, b, { anim: 'sit_ground', look: 1 }), s = await lambkin(m); does(s, 'lie'); const l = at(m, b.x + Math.sin(b.yaw - 0.75) * 0.52, b.z + Math.cos(b.yaw - 0.75) * 0.52); s.root.position.set(l.x, l.y, l.z); s.root.rotation.y = b.yaw + 1.5; g.scene.add(s.root); m.after(() => s.root.removeFromParent()); m.data.lamb = s; return boy;
}
/** The boy on Jan Mohsen's back with the lantern in his hand, the lamb over the shoulder. */
function aback(m: Run) {
  const g = m.g, P = g.player as Game['player'] & Posed, boy = m.people.get('omid')! as unknown as Npc & { rig: Rig | null }, s = m.data.lamb as Shape, r = boy.rig!, pack = new THREE.Group(), list = g.npcs.list as Npc[], k = list.indexOf(boy); if (k >= 0) list.splice(k, 1); boy.faceTo(null); void boy.play('sit_chair', { loop: true }); const feet = [new THREE.Vector3(), new THREE.Vector3()];
  r.ikOn = 0; r.lookYaw = 0.25; r.lookPitch = r.speed = 0; r.setLod(0); for (let n = 0; n < 14; n++) { const hip = r.local('Pelvis', new THREE.Vector3()); for (const i of [0, 1]) { const x = i ? -1 : 1; feet[i].set(hip.x + x * 0.27, hip.y - 0.34, hip.z + 0.2); r.footT[i].copy(feet[i]); r.footW[i] = 1; const q = r.palms[i]; q.w = q.dir = q.grip = 1; if (i) { q.p.set(hip.x - 0.1, hip.y + 0.27, hip.z + 0.36); q.f.set(0.9, -0.2, 0.3).normalize(); q.n.set(0, -0.3, -1).normalize(); } else { q.p.set(hip.x + 0.3, hip.y + 0.42, hip.z + 0.46); q.f.set(-0.3, -0.45, 0.85).normalize(); q.n.set(-0.9, -0.3, -0.3).normalize(); } } r.update(0.05); }
  const hip = r.local('Pelvis', new THREE.Vector3()).clone(), hand = r.palm(0, new THREE.Vector3()).clone(), l = lamp(true); (l.children.at(-1) as THREE.Sprite).scale.setScalar(1.15); boy.root.position.set(-hip.x, -hip.y, -hip.z); boy.root.rotation.set(0, 0, 0); pack.add(boy.root); l.position.copy(hand).sub(hip).add(new THREE.Vector3(0, -0.33, 0)); pack.add(l); does(s, 'lie'); s.root.position.set(-0.23, 0.2, 0.2); s.root.rotation.set(-0.12, -0.35, 0.1); pack.add(s.root);
  const load = new THREE.Group(); P.carry(load); /* walks as with a load; the load itself sits higher */ g.player.root.add(pack); const beam = g.heritage.lantern(true), v = new THREE.Vector3(); let sway = 0; const pose = (q: Rig) => { q.bend = 0.24; for (const i of [0, 1]) { const x = i ? -1 : 1, p = q.palms[i]; q.local('Pelvis', v); p.w = p.dir = 1; p.grip = 0.4; p.p.set(v.x + x * 0.2, v.y - 0.02, v.z + 0.12); p.f.set(-x * 0.35, 0.25, -0.9).normalize(); p.n.set(-x * 0.55, 0.8, 0).normalize(); } };
  const posed = (q: Rig) => { q.local('Spine2', v); sway += ((m.data.tilt ?? 0) - sway) * 0.1; pack.position.set(v.x, v.y - 0.24, v.z - 0.23); pack.rotation.set(0.2, 0, sway * 0.3 * Math.sin(g.time * 3.1)); if (beam) g.player.root.localToWorld(beam.pos.copy(l.position).add(new THREE.Vector3(0.12, 0.2, 0.3)).applyEuler(pack.rotation).add(pack.position)); };
  P.pose = pose; P.posed = posed; let on = true; return () => { if (!on) return; on = false; g.heritage.lantern(false); if (P.pose === pose) { P.pose = P.posed = null; const q = P.rig; if (q) { q.palms[0].w = q.palms[1].w = 0; q.bend = 0; } } P.carry(null); pack.removeFromParent(); s.root.removeFromParent(); };
}
type Game = Run['g']; type Posed = { pose: ((r: Rig, dt: number) => void) | null; posed: ((r: Rig) => void) | null; rig: Rig | null };
export const lamb: Mission = {
  id: 'lamb', title: 'The Lost Lamb', dari: 'برهٔ گم‌شده', sub: 'Call. Then be quiet.', at: 'teahouse_door', hour: 20.6, traffic: 0.1, ambient: 0.2, heat: false, pay: 300,
  steps: [
    { id: 'call', back: (m) => { m.put(outside(m.g)); }, enter: async (m) => {
      const g = m.g, P = g.player; g.audio.music('explore'); const ring = raise(P, phone()); m.after(() => ring.end()); ring.up(1e9, true); const s = (az: number, d = 2.2, fov = 36) => () => m.shot(() => P.position, P.yaw, { az, d, h: 1.6, look: 1.48, fov }), W = 'A woman (phone)';
      await m.scene([
        { cam: s(-0.5, 3.4, 44), who: W, text: 'Is this the number on the wall?', dari: 'ای همو نمبر روی دیوار است؟', secs: 3 },
        { who: N, text: 'Yes. Is this Gul? Who throws snowballs?', dari: 'بلی. شما گل استین؟ که برف‌جنگی می‌کد؟', secs: 3.6 },
        { cam: s(0.45), who: W, text: 'I have no time for snowballs. The boy has not come home. He came down with the sheep, counted them, and went up again.', dari: 'وقت برف‌جنگی نیست. بچه خانه نامده. گوسفندها را حساب کرد، پس بالا رفت.', secs: 7 },
        { cam: s(-0.35, 1.9, 34), who: N, text: 'How many were missing?', dari: 'چند تا کم بود؟', secs: 2.6 },
        { who: W, text: 'One. The smallest. He is nine years old and he counts very well.', dari: 'یکی. خردترینش. نه‌ساله است و خوب حساب می‌کند.', secs: 4.8 },
        { cam: s(0.5, 2, 34), who: N, text: 'Where are you, Khala?', dari: 'کجا استین، خاله؟', secs: 2.4 },
        { who: W, text: 'Behind the cliff, where the road does not go. Bring a lamp. We have five, and it is a big mountain.', dari: 'پشت کوه، جایی که سرک نیست. چراغ بیار. ما پنج تا داریم، کوه کلان است.', secs: 6.2 }, { secs: 0.8 },
      ]); m.still(); await m.guard(g.ui.fade(1, 0.6)); ring.end();
    } },
    { id: 'search', back: (m) => { m.put(at(m, START.x, START.z, START.yaw)); }, enter: async (m) => {
      const g = m.g, P = g.player, I = g.input, W = g.world; slope(m); m.put(at(m, START.x, START.z, START.yaw)); const n = (m.data.spot = Math.floor(Math.random() * HOLLOWS.length)), boy = await hidden(m, n), B = boy.position, L = (m.data.light = lantern(m, P)), w = wind(m); g.audio.music('tense'); const kp = at(m, START.x - 2.1, START.z + 0.9), man = m.person('man', 'man_a', H, { ...kp, yaw: 1 }, { look: 1 }), ml = lantern(m, man); face(m, man); turn(m, man.position); const c = two(m, () => P.position, () => man.position); await m.wait(0.4); void g.ui.fade(0, 0.8);
      await m.scene([
        { cam: () => { const p = P.position; return { from: [p.x - 9, p.y + 3.4, p.z + 4.4], to: [p.x - 7.8, p.y + 2.9, p.z + 3.9], look: [p.x + 8, p.y - 1.2, p.z - 3.4], fov: 46, dur: 7, ease: 'linear' }; }, who: H, text: 'You are the man from the wall? Good. Five lamps for a whole mountain. Now we are six.', dari: 'همو نفر دیوار تو استی؟ خوب. پنج چراغ داشتیم، حالی شش شد.', secs: 6 },
        { cam: c.a, who: N, text: 'Where did he go up?', dari: 'از کدام طرف بالا رفت؟', secs: 2.4 },
        { cam: c.b, who: H, text: 'We asked the sheep. They do not agree. Call him. Then stand still: a man who runs hears only his own shoes.', dari: 'صدایش کو، باز ایستاد شو. کسی که می‌دود، فقط بوت خود را می‌شنود.', secs: 6.6 },
        { who: H, text: 'And when the wind comes, do not run with the flame. It does not like that.', dari: 'وقتی باد آمد، با چراغ ندو.', secs: 4.6 }, { secs: 0.4 },
      ]); man.faceTo(null); L.grab(); void (async () => { await m.guard(man.walkTo(START.x - 10, START.z + 34, { stop: 2 })); await m.guard(man.walkTo(-95, -1238, { stop: 2 })); })().catch(() => {}); void ml;
      P.camera.yaw = P.yaw; const ear = (m.data.ear = new Ear(m)); let cool = 0, wait = -1, calls = 0, found = 0, dark = false, strike = 0, told = 0, own = 0, heard = 'H: call his name. Then stand still and listen.'; const goal = () => (dark ? m.goal('Light the lantern', 'E: strike a match. Not while the wind blows.') : m.goal('Find Omid', heard)); goal(); g.ui.toast('H: call', 'Then stand still and listen. The bright part of the ring shows where the answer came from.');
      /* on the way: his scarf, his stick, the prints of the lamb */ const S = { x: START.x, z: START.z }, len = flat(S, B), ux = (B.x - S.x) / len, uz = (B.z - S.z) / len, on = (f: number, side: number) => at(m, S.x + ux * len * f - uz * side, S.z + uz * len * f + ux * side); const clue = (id: string, o: THREE.Object3D, p: { x: number; y: number; z: number }, say: [string, string]) => { o.position.set(p.x, p.y + 0.01, p.z); o.rotation.y = p.x; g.scene.add(o); g.engine.adopt(o); m.after(() => { o.removeFromParent(); g.interact.remove('clue-' + id); }); const q = vec(p); let seen = false; g.interact.add({ id: 'clue-' + id, pos: q, r: 2.4, label: 'Look', priority: 4, enabled: () => seen, run: () => { g.interact.remove('clue-' + id); g.ui.unmark('clue-' + id); found++; g.audio.play('pickup'); if (id !== 'hoofs') { o.removeFromParent(); g.audio.play('cloth'); } m.chat([[N, ...say]]); heard = id === 'hoofs' ? 'Follow the small prints' : 'You are on the right way. Call again.'; goal(); } }); m.each(() => { if (!seen && L.k > 0.3 && q.distanceTo(P.position) < 7.5) { seen = true; g.ui.mark({ id: 'clue-' + id, pos: q, kind: 'place', label: '?' }); } }); };
      clue('scarf', scarf(), on(0.3, 4), ['A scarf. Small, blue, and somebody has wiped his nose with it. This is his.', 'دستمال گردن. خرد است، آبی. از خودش است.']); clue('stick', stick(), on(0.55, -5), ['His stick. He needed both hands for something.', 'چوبش است. هر دو دستش بند بوده.']); const h0 = on(0.74, 2); m.after(hoofs(g, h0, { x: B.x + ux * 0.4, z: B.z + uz * 0.4 })); clue('hoofs', new THREE.Group(), h0, ['Small hoofs. And next to them small shoes.', 'پای بره. پهلویش بوت خرد.']);
      m.after(() => { g.ui.meter(null); g.ui.timer(null); }, true); g.interact.add({ id: 'match', pos: () => P.position, r: 9, label: 'Strike a match', priority: 9, enabled: () => dark && strike <= 0 && Math.hypot(P.velocity.x, P.velocity.z) < 0.6, run: () => { strike = 1.7; g.audio.play('sickle', { pos: P.position, vol: 0.3, rate: 1.9 }); } }); m.after(() => g.interact.remove('match'), true);
      await m.until((dt) => {
        const d = flat(P.position, B), v = Math.hypot(P.velocity.x, P.velocity.z), hard = w.s; w.lit = 0.25 + 0.75 * L.k; cool -= dt;
        /* the flame */ if (!dark) { const lose = hard > 0.4 && v > 2.1 ? 0.62 * hard : hard > 0.4 && v > 0.5 && !P.crouching ? 0.1 * hard : -0.3; L.k = Math.max(0, Math.min(1, L.k - lose * dt)); if (hard > 0.4 && lose < 0) L.k = Math.min(L.k, 0.72 + 0.12 * Math.sin(g.time * 17)); g.ui.meter(L.k > 0.75 ? 'The flame burns quietly' : hard > 0.4 && lose > 0 ? 'The wind takes the flame. Stand still!' : hard > 0.4 ? 'You keep the wind off the flame' : 'The flame recovers', L.k, L.k < 0.45 ? 1 : 0); if (L.k <= 0) { dark = true; g.audio.play('swing', { vol: 0.3, rate: 0.6 }); g.ui.meter(null); goal(); } }
        else if (strike > 0) { strike -= dt; if (v > 0.8 || hard > 0.4) { strike = 0; m.chat([[N, hard > 0.4 ? 'The wind has better matches than I have.' : 'One thing after the other.', hard > 0.4 ? 'باد گوگرد را گل کد.' : 'یکی یکی.']]); } else if (strike <= 0) { dark = false; L.k = 0.4; goal(); } else L.k = 0.12 * Math.sin((1.7 - strike) * 1.8); if (strike <= 0 && dark) L.k = 0; }
        /* the call */ if (I.pressed('KeyH') && cool <= 0 && P.state === 'foot') { cool = 4.4; calls++; L.shout = 1.2; wait = 1.7 + Math.min(1.1, d / 200); void g.ui.say(N, calls % 3 ? 'Omiiid!' : 'Omid! Say something!', calls % 3 ? 'امیــــد!' : 'امید! یک چیز بگو!', 1.4); }
        if (wait > 0 && (wait -= dt) <= 0) {
          const yaw = Math.atan2(B.x - P.position.x, B.z - P.position.z); if (hard > 0.35) { heard = 'The wind was louder than the answer. Wait until it is over.'; goal(); } else if (v > 0.6) { heard = 'You heard only your own steps. Stand still after you call.'; goal(); } else { const half = Math.min(0.95, 0.12 + d * 0.0036), miss = (Math.random() - 0.5) * half * 0.9; own = 0; ear.show(yaw + miss, half, 3.4); const q = P.position.clone().add(new THREE.Vector3(Math.sin(yaw), 0.05, Math.cos(yaw)).multiplyScalar(Math.min(d, 13))); bleat(m, q, Math.max(0.16, 0.95 - d / 260)); heard = `A lamb, ${where(P.camera.yaw, yaw + miss)}, ${d > 150 ? 'far away' : d > 70 ? 'not so far any more' : d > 25 ? 'near' : 'very near'}`; goal(); }
        }
        /* near him it calls by itself */ own += dt; if (d < 24 && own > 6.5 && hard < 0.3) { own = 0; bleat(m, B, 0.6); ear.show(Math.atan2(B.x - P.position.x, B.z - P.position.z), 0.35, 1.6); }
        /* the night */ const cold = (m.data.cold = (m.data.cold ?? 0) + dt); if (told === 0 && cold > 120) { told = 1; m.chat([[H, 'Omiiid! Nothing here!', 'امیــــد! اینجه نیست!']]); } if (told === 1 && cold > 270) { told = 2; m.chat([[H, 'The wind smells of snow. Hurry!', 'باد بوی برف می‌ته. زود شوین!']]); } if (cold > NIGHT - 90) g.ui.timer(Math.max(0, NIGHT - cold)); if (cold > NIGHT) m.fail('The neighbours were faster. Omid is at home, and the whole slope knows who came second.');
        return d < 4.2 && !dark && Math.abs(P.position.y - B.y) < 2.5;
      }); g.ui.meter(null); g.ui.timer(null); m.data.gone = n + 1; g.ui.objective(null); const a = Math.atan2(B.x - P.position.x, B.z - P.position.z); boy.faceTo(P.position); void a;
    } },
    { id: 'home', back: async (m) => { if (m.data.light) return; const i = Math.max(0, Math.min(HOLLOWS.length - 1, (m.data.from ?? 1) - 1)), h = HOLLOWS[i], a = Math.atan2(h.x - START.x, h.z - START.z); slope(m); m.data.spot = i; await hidden(m, i); m.put(at(m, h.x + Math.sin(a) * 3.2, h.z + Math.cos(a) * 3.2, a + Math.PI)); m.data.light = lantern(m, m.g.player); }, enter: async (m) => {
      const g = m.g, P = g.player, W = g.world, boy = m.people.get('omid')!, B = boy.position, w = wind(m), h = HOLLOWS[m.data.spot]; const a = Math.atan2(h.x - START.x, h.z - START.z); await m.guard(g.ui.fade(1, 0.35)); const me = at(m, B.x + Math.sin(a + 0.5) * 1.6, B.z + Math.cos(a + 0.5) * 1.6); P.teleport(me.x, me.z, Math.atan2(B.x - me.x, B.z - me.z), me.y); turn(m, B); light(m)!.grab(); boy.faceTo(P.position); boy.yaw = Math.atan2(P.position.x - B.x, P.position.z - B.z); await m.wait(0.3); void g.ui.fade(0, 0.5); const s = m.data.lamb as Shape;
      const c = { b: () => m.shot(() => B, boy.yaw, { az: 0.35, d: 1.7, h: 0.95, look: 0.62, fov: 38 }), a: () => m.shot(() => P.position, P.yaw, { az: 0.4, d: 1.7, h: 1.15, look: 1.45, fov: 38 }), both: () => m.shot(() => B.clone().lerp(P.position, 0.5), boy.yaw + Math.PI / 2, { az: 0.2, d: 4, h: 1.35, look: 0.95, fov: 44 }) }; bleat(m, s.root.position, 0.6);
      await m.scene([
        { cam: c.b, who: O, text: 'Not so loud. She has only just stopped shaking.', dari: 'آهسته! تازه لرزش‌اش بند شده.', secs: 3.8 },
        { cam: c.a, who: N, text: 'You are Omid.', dari: 'تو امید استی.', secs: 2 },
        { cam: c.b, who: O, text: 'I am coming home. As soon as she can walk. She is three weeks old, so it may take a while.', dari: 'خانه میایم، وقتی که بره راه رفته بتانه.', secs: 5.8 },
        { cam: c.a, who: N, text: 'And your foot?', dari: 'پایت چی شده؟', secs: 2 },
        { cam: c.b, who: O, text: 'My foot is only a foot. I will not leave her here.', dari: 'پای خو پای است. مه بره را اینجه نمی‌مانم.', secs: 4 },
        { cam: c.both, who: N, text: 'Nobody leaves anybody. I carry you, you carry her. And the lamp.', dari: 'هیچ‌کس هیچ‌کس را نمی‌مانه. مه ترا می‌برم، تو بره را. چراغ را هم.', secs: 5.4 }, { secs: 0.6 },
      ]); m.still(); await m.guard(g.ui.fade(1, 0.5)); light(m)?.end(); m.data.light = null; const drop = (m.data.drop = aback(m)); m.after(drop); const home = at(m, HOUSE.x, HOUSE.z), to = Math.atan2(home.x - P.position.x, home.z - P.position.z); P.setControl(true); const out = at(m, h.x + Math.sin(to) * 3.4, h.z + Math.cos(to) * 3.4); P.teleport(out.x, out.z, to, out.y); P.camera.release(); P.camera.yaw = to; P.camera.pitch = -0.12; g.ui.letterbox(false); g.ui.hud(true); await m.wait(0.3); void g.ui.fade(0, 0.6);
      const GOAL = 'Carry Omid home', HOW = 'The lamp at the house shows the way. Stand still when the wind pushes.'; m.goal(GOAL, HOW); m.mark('goal', home, 'objective', 'The house'); const bg = m.person('bibi', 'woman_a', G, { ...home, yaw: to + Math.PI }, { look: 5 }); lantern(m, bg, 0.3); m.after(() => g.ui.meter(null), true); let tilt = 0, rest = 0, part = 0; const len = flat(P.position, home); m.data.tilt = 0;
      const TALK: [string, string, string?][][] = [
        [[O, 'Are you the man from the wall?', 'تو همو نفر دیوار استی؟'], [N, 'I only wrote on it.', 'مه فقط نوشته کدیم.'], [O, 'Grandmother read it four times. Then the bread was black.', 'بی‌بی چهار دفعه خواند. نان سوخت.']],
        [[O, 'Is the lamb too heavy?', 'بره گرنگ است؟'], [N, 'The lamb is fine. What did you eat today?', 'بره خوب است. تو امروز چی خوردی؟'], [O, 'Everything.', 'هر چیز.']],
        [[O, 'She has no name yet.', 'هنوز نام نداره.'], [N, 'She found the way with one lamp. Call her Roshana.', 'با یک چراغ راه یافت. نامش را روشنا بان.'], [O, 'Roshana. She says yes.', 'روشنا. میگه بلی.']],
        [[O, 'Grandmother has something from the cliff as well. I am not allowed to talk about it.', 'بی‌بی هم از کوه یک چیز داره. نباید بگویم.'], [N, 'Then do not talk about it.', 'پس نگو.'], [O, 'I did not say anything.', 'مه خو چیزی نگفتم.'], [N, 'What thing?', 'کدام چیز؟'], [O, 'Exactly.', 'آفرین.']],
      ];
      await m.until((dt) => {
        const v = Math.hypot(P.velocity.x, P.velocity.z), f = 1 - flat(P.position, home) / len; if (rest > 0) { rest -= dt; if (rest <= 0) { P.setControl(true); m.goal(GOAL, HOW); } } const push = w.s > 0.4 && v > 0.5 ? 0.42 * w.s : 0, steep = v > 0.6 ? Math.max(0, W.slopeAt(P.position.x, P.position.z) - 0.42) * 0.5 : 0; tilt = Math.max(0, Math.min(1, tilt + (push || steep ? push + steep : -0.4) * dt)); m.data.tilt = tilt; w.lit = 1; g.ui.meter(tilt < 0.15 ? 'You stand firm' : push ? 'The wind pushes. Stand still!' : steep ? 'Steep. Slowly.' : 'You find your feet again', tilt, 1); if (tilt >= 1 && rest <= 0) { tilt = 0.55; rest = 2.6; P.setControl(false); g.audio.play('land', { pos: P.position }); m.goal('Get your breath back', 'He is heavier than he looks'); m.chat([[O, 'Uncle, the lamb says: slower.', 'کاکا، بره میگه: آهسته.']]); }
        if (part < TALK.length && f > 0.06 + part * 0.24) m.chat(TALK[part++]); return flat(P.position, home) < 3.6;
      }); g.ui.unmark('goal'); g.ui.meter(null); m.data.gone = 9;
    } },
    { id: 'tea', back: async (m) => { const home = at(m, HOUSE.x, HOUSE.z); if (m.data.drop) return; slope(m); m.person('bibi', 'woman_a', G, { ...home, yaw: HOUSE.yaw }, { look: 5 }); m.person('omid', 'boy', O, home, { look: 1 }); m.data.lamb = await lambkin(m); m.after(() => (m.data.lamb as Shape).root.removeFromParent()); m.put(at(m, HOUSE.x - 2, HOUSE.z)); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.6)); g.ui.hush(); m.data.drop?.(); m.people.get('bibi')?.remove(); for (let i = 0; i < SEARCH.length; i++) m.people.get('search' + i)?.remove(); const Y = HOUSE.yaw, q = (r: number, f: number, yaw = 0) => at(m, HOUSE.x - Math.cos(Y) * r + Math.sin(Y) * f, HOUSE.z + Math.sin(Y) * r + Math.cos(Y) * f, Y + yaw); const b = m.person('bibi', 'woman_a', G, q(0, 0), { anim: 'sit_ground', look: 5 }), o = m.person('omid', 'boy', O, q(-1.15, 0.15, 0.35), { anim: 'sit_ground', look: 1 }), s = m.data.lamb as Shape, me = q(0.35, 1.9, Math.PI); P.teleport(me.x, me.z, Y + Math.PI, me.y); void P.play('sit_ground', { loop: true }); m.after(() => void P.play(null)); g.scene.add(s.root); const l = q(-0.75, 0.75, 0.6); s.root.position.set(l.x, l.y, l.z); s.root.rotation.set(0, l.yaw, 0); does(s, 'lie'); const la = lamp(true), lp = q(0.75, 0.85); la.position.set(lp.x, lp.y, lp.z); g.scene.add(la); const beam = g.heritage.lantern(true); if (beam) beam.pos.set(lp.x, lp.y + 0.75, lp.z); m.after(() => { la.removeFromParent(); g.heritage.lantern(false); }); m.after(gelim(g, q(-0.25, 0.75), 2.5, 2.7)); const tp = pot(), t0 = q(0.3, 0.7); tp.position.set(t0.x, t0.y + 0.03, t0.z); tp.rotation.y = Y + 2; g.scene.add(tp); m.after(() => tp.removeFromParent()); const mine = raise(P, item('tea'), true), hers = raise(b, item('tea'), true); m.after(() => { mine.end(); hers.end(); }); g.audio.music('explore'); m.data.wind.lit = 0.6; await m.wait(0.5); void g.ui.fade(0, 0.8);
      const c = two(m, () => P.position, () => b.position, true), shoes = (): ReturnType<Run['shot']> => m.shot(() => P.position, P.yaw, { az: 0.5, d: 1.5, h: 0.55, look: 0.12, fov: 36 });
      await m.scene([
        { cam: c.both, who: G, text: 'Omid. The lamb sleeps in the stable. You sleep in the house. I say it now, so that nobody is surprised.', dari: 'امید، بره در طویله خو می‌شه، تو در خانه. حالی گفتم.', secs: 6.4 },
        { cam: () => m.shot(() => o.position, o.yaw, { az: -0.4, d: 1.7, h: 0.9, look: 0.65, fov: 38 }), who: O, text: 'Her name is Roshana, Bibi. She is nearly a person.', dari: 'نامش روشنا است، بی‌بی. کم مانده آدم شوه.', secs: 4.2 },
        { cam: c.b, who: G, text: 'Drink. It is hot, and there is nothing else to say thank you with.', dari: 'چای بخو. گرم است. دیگر چیزی ندارم که تشکر کنم.', secs: 4.8, do: () => g.audio.play('pour', { pos: b.position }) },
        { cam: shoes, secs: 2.6, do: () => mine.up(1.6) },
        { cam: c.b, who: G, text: 'You came on foot. Good.', dari: 'پیاده آمدی. خوب.', secs: 3 },
        { cam: c.a, who: N, text: 'Khala. The man with the clean car also asks for Gul. I ask because of the photograph.', dari: 'خاله، او نفر موترپاک هم گل را پرسان می‌کنه. مه از خاطر عکس آمدم.', secs: 5.8 },
        { cam: c.b, who: G, text: 'I know why you ask. I read walls. Is it true that he has forgiven me?', dari: 'می‌فهمم چرا. مه دیوار می‌خوانم. راستی مرا بخشیده؟', secs: 5.2 },
        { cam: c.a, who: N, text: K + ' forgives everybody. It only takes him sixty years.', dari: 'کاکا قربان همه را می‌بخشه. فقط شصت سال کار داره.', secs: 4.6 },
        { cam: c.b, who: G, text: 'Hm. Ask me again when the potatoes are in.', dari: 'هوم. وقتی کچالو جمع شد، باز پرسان کو.', secs: 4.4 }, { secs: 1.6 },
      ]); m.data.lamb && s.root.removeFromParent();
    } },
  ],
};
