import * as THREE from 'three';
import { RAPIER, SOLID } from '../../core/physics';
import type { Npc, NpcModel, Vehicle } from '../../core/types';
import { onRoad, phone, raise, vec } from '../kit';
import type { Mission, Run } from '../run';
import { K, N, Z, carWatch, face, two, turn } from '../story';
import { Line } from './line';
import { overhear } from './listen';
const G = 'The Guest';
/** Where he asks: metres east along the bazaar, on the south side. Every shop has its own answer. */
const SHOPS: { x: number; model: NpcModel; look: number; name: string; lines: [0 | 1, string, string?][] }[] = [
  { x: 25, model: 'man_a', look: 3, name: 'Photographer', lines: [[0, 'Can you copy this? Ten times. Bigger, if you can.', 'این را ده دانه کاپی کو. کلان‌تر.'], [1, 'Who is she?', 'ای کیست؟'], [0, 'That is what I would like to know. I pay for a name.', 'همین را می‌خواهم بدانم. برای نامش پیسه می‌تم.'], [1, 'I have many names. Which one do you like?', 'نام بسیار دارم. کدامش خوش‌ات میایه؟']] },
  { x: 50, model: 'elder_man', look: 1, name: 'Carpet seller', lines: [[0, 'This girl. She must be sixty now. Do you know the family?', 'این دختر حالی شصت‌ساله است. فامیلش را می‌شناسی؟'], [1, 'Sixty? Then she is still young. Buy a carpet.', 'شصت؟ هنوز جوان است! یک قالین بخر.'], [0, 'Did anybody come back to the valley with something old to sell?', 'کسی یک چیز کهنه برای فروش آورده؟'], [1, 'Everything here is old. I have a mother-in-law, very good condition.', 'اینجه همه چیز کهنه است. خشو هم دارم!']] },
  { x: 76, model: 'man_c', look: 1, name: 'Baker', lines: [[0, 'If you hear her name, tell me first. Not the police. Not the woman from the museum. Me.', 'اگر نامش را شنیدی، اول به مه بگو.'], [1, 'And what does a name cost today?', 'نام امروز چند است؟'], [0, 'More than this bakery.', 'از این نانوایی زیادتر.'], [1, 'Then I would have to stop baking. I like baking.', 'باز نان پخته نمی‌تانم. مه نان پختن را خوش دارم.']] },
];
const LINES = SHOPS.reduce((n, s) => n + s.lines.length, 0);
const CAR_AT = { x: 93, side: -6.6 }, BIKE_X = 63;
/** His walk between the round tents while he is on the phone. The last number: how long he stands there. */
const ROUND: [number, number, number][] = [[-568.5, 313, 2.6], [-558.75, 313, 0], [-558.75, 302, 1.6], [-551.25, 302, 0], [-551.25, 313, 2.2], [-541, 312.5, 2.6], [-541, 302.2, 1.2], [-555, 301.6, 0], [-568.5, 302.5, 1.8]];
const CALL: [string, string][] = [
  ['No. Nobody knows her name. They sell me carpets.', 'نی، نامش را کسی نمی‌فهمد. همه قالین می‌فروشند.'],
  ['I told them what I pay. One of them gave me a melon.', 'گفتم چقدر می‌تم. یک نفر خربوزه داد.'],
  ['The picture is real. The thing is in it. She has it in her arms.', 'عکس راست است. همان چیز در بغلش است.'],
  ['If she came back, she lives near the cliff. They always go back to where they were children.', 'اگر پس آمده باشد، نزدیک کوه است.'],
  ['Yes, I remember what your buyer said. The pair, or nothing.', 'یادم است: یا جوره، یا هیچ.'],
  ['Before the snow. After the snow nobody finds anything here. Not even the road.', 'پیش از برف. بعد از برف، سرک هم گم می‌شود.'],
];
type Body = Vehicle & { place(x: number, z: number, yaw: number): void; dust: number };
const bike = (m: Run) => m.cars.get('bike')!, man = (m: Run) => m.people.get('guest')!;
const walkway = (m: Run, x: number, side = 5.6) => { const g = m.g, r = onRoad(g, x, -210, 6, 60), z = r.z + side; return { x, z, y: g.world.floorAt(x, z), yaw: Math.PI / 2 }; };
/** The first stretch of roadside near `x0` where a car fits between the stalls, poles and parked cars, and gets out again: `out` metres free to the west. */
function gap(m: Run, x0: number, side: number, out: number) {
  const g = m.g, D = new THREE.Vector3(1, 0, 0), L = 6.2 + out; for (let i = 0; i < 40; i++) for (const s of [side, side * 0.88, side * 0.76, side * 1.12]) { const x = x0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 1.5, p = walkway(m, x, s); let free = true; for (let d = -2.6 - out; d <= 2.6 && free; d += 2.6) free = !g.vehicles.parkedAt(p.x + d, p.z, 1.3); if (!free || [-1.05, -0.5, 0, 0.5, 1.05].some((d) => [0.35, 1.3].some((h) => g.physics.raycast(new THREE.Vector3(p.x + 3.1 - L, p.y + h, p.z + d), D, L, SOLID) || g.physics.raycast(new THREE.Vector3(p.x + 3.1, p.y + h, p.z + d), D.clone().negate(), L, SOLID)))) continue; /* and nothing that has no collider yet, because the player comes from the other end of the valley */ if (g.physics.planned({ x: p.x + 3.1 - L / 2, y: p.y + 0.85, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Cuboid(L / 2, 0.5, 1.05), L / 2 + 1, SOLID & ~1)) continue; return p; }
  return walkway(m, x0, side * 0.76);
}
/** Sees him, if nothing stands between and he is in front of his eyes. */
function sees(m: Run, n: Npc, range: number, cone: number) {
  const P = m.g.player, eye = new THREE.Vector3(n.position.x, n.position.y + 1.6, n.position.z), to = new THREE.Vector3(P.position.x, P.position.y + (P.crouching ? 0.95 : 1.5), P.position.z).sub(eye), d = to.length(); if (d > range) return 0; const a = Math.atan2(to.x, to.z) - n.yaw; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > cone) return 0; if (d > 0.6 && m.g.physics.raycast(eye, to.normalize(), d - 0.4, SOLID)) return 0; return 1.2 - (d / range) * 0.9;
}
/** How uneasy he is, 0..1. At 1 he knows that somebody follows him. */
class Nerves {
  v = 0; constructor(private m: Run, private lost: string) { m.after(() => m.g.ui.meter(null), true); }
  tick(dt: number, up: number, word: string) { this.v = Math.max(0, Math.min(1, this.v + (up > 0 ? up : -0.05) * dt)); const w = word || (this.v < 0.12 ? 'He feels safe' : this.v < 0.5 ? 'He is a little uneasy' : this.v < 0.8 ? 'He feels watched' : 'One more look and he is gone'); this.m.g.ui.meter(w, this.v, 1); if (this.v >= 1) this.m.fail(this.lost); }
}
/** The Guest, his clean car, the three shops and the motorbike. Only on a black screen. */
function street(m: Run) {
  const c = gap(m, CAR_AT.x, CAR_AT.side, 9); /* and nothing parked where he turns out into the street */ for (const [x, z] of [[-7.5, 2.5], [-11, 6], [-15, 9]]) { m.g.vehicles.keepClear(c.x + x, c.z + z, 4.6); for (const q of [...m.g.vehicles.list]) if ((q as Body & { parked: boolean }).parked && Math.hypot(q.position.x - c.x - x, q.position.z - c.z - z) < 5) q.remove(); } const v = m.car('clean', 'hilux', { ...c, yaw: -Math.PI / 2 }, { color: 0x14171c, look: 'surf' }) as Body; v.dust = 0; m.each(() => (v.dust = 0), true); const b = gap(m, BIKE_X, -6, 3); m.car('bike', 'motorbike', { ...b, yaw: -Math.PI / 2 }, { keep: true });
  for (const [i, s] of SHOPS.entries()) { const p = walkway(m, s.x, 7); m.person('shop' + i, s.model, s.name, { ...p, yaw: Math.PI }, { look: s.look }); } const s = walkway(m, 5); m.person('guest', 'man_b', G, s, { look: 5 });
}
export const guest: Mission = {
  id: 'guest', title: 'The Clean Car', dari: 'موتر پاک', sub: 'A man may ask questions.', at: 'teahouse_door', hour: 15.2, traffic: 0.35, ambient: 0.8, heat: false, sky: { season: 'autumn', weather: 'clear' }, pay: 400,
  steps: [
    { id: 'shops', back: (m) => { street(m); m.put({ ...walkway(m, -13, 5.4), yaw: Math.PI / 2 }); }, enter: async (m) => {
      const g = m.g, P = g.player, n = man(m), car = m.cars.get('clean')!; g.audio.music('explore'); const kp = walkway(m, -14.4, 6.1), k = m.person('kaka', 'elder_man', K, { ...kp, yaw: Math.PI / 2 }); n.faceTo(vec(walkway(m, 40)));
      const c = two(m, () => P.position, () => k.position); face(m, k); turn(m, k.position); const cp = car.position;
      await m.scene([
        { cam: { from: [cp.x - 5.2, cp.y + 0.9, cp.z + 4.2], to: [cp.x - 3.8, cp.y + 0.8, cp.z + 4.8], look: [cp.x, cp.y + 0.8, cp.z], fov: 42, dur: 7, ease: 'linear' }, who: K, text: 'You see that car? Four hundred kilometres of dust, and none of it stayed.', dari: 'این موتر را سیل کو. چارصد کیلومتر راه، یک ذره خاک ندارد!', secs: 5.4 },
        { cam: () => m.shot(() => n.position, n.yaw, { az: 0.5, d: 2.6, h: 1.5, look: 1.35, fov: 38 }), who: K, text: 'And that is him. Do not look. Look, but like a man who has lost a donkey.', dari: 'خودش است. سیل نکو! سیل کو، مگر مثل کسی که خرش گم شده.', secs: 5.6 },
        { cam: c.a, who: N, text: 'What does he do all day?', dari: 'تمام روز چی می‌کند؟' },
        { cam: c.b, who: K, text: 'He asks. From shop to shop, with your picture in his hand. Everybody told him something. Nobody told him anything.', dari: 'دکان به دکان پرسان می‌کند. همه گپ زدند، هیچ‌کس چیزی نگفت.', secs: 6.4 },
        { cam: c.a, who: Z + ' (phone)', text: 'A man may ask questions, Jan Mohsen. I would like to know who he asks. And what he pays.', dari: 'پرسان کردن گناه نیست. مه می‌خواهم بدانم چی می‌خواهد.', secs: 6 },
        { cam: c.b, who: K, text: 'So listen. When he turns round, stand still. Everybody stands still in this bazaar, nobody will notice.', dari: 'گوش بگیر. وقتی پشت سرش را دید، شور نخور.', secs: 6 },
      ]); k.faceTo(null); n.faceTo(null); turn(m, n.position); P.camera.yaw = P.yaw - 0.32; /* past the post of the porch */
      const nerve = new Nerves(m, 'He has seen you once too often. He smiles, and then he is gone.'); let look = false, talk = false, heard = 0, away = 0; const said = () => m.goal('Follow the Guest and listen', `Stay three to nine metres behind him. Stand still when he looks back. Heard: ${heard} of ${LINES}, you need 6`); said(); m.mark('guest', () => n.position, 'story', G); g.ui.toast('Follow him', 'The nearer you are, the more words you hear.');
      m.each((dt) => {
        const d = n.position.distanceTo(P.position), moving = Math.hypot(P.velocity.x, P.velocity.z) > 0.35; let up = 0, w = look ? 'He looks back. Stand still!' : ''; if (look) { const s = sees(m, n, 26, 1.25); if (s && moving) up = 1.15 * s; else if (s && d < 3) up = 0.25; } else if (talk) { if (d < 7 && sees(m, n, 7, 1.0)) { up = 0.16; w = 'You stand in his view'; } } if (!look && d < 1.5) { up = Math.max(up, 0.3); w = 'Too near'; } if (P.vehicle && d < 25) up = Math.max(up, 0.25);
        nerve.tick(dt, up, w); if (d > 42) { away += dt; if (away > 3) g.ui.timer(Math.max(0, 15 - away)); if (away > 15) m.fail('You lost him between the shops.'); } else if (away) { away = 0; g.ui.timer(null); }
      }); m.after(() => g.ui.timer(null), true);
      const back = async () => { await m.wait(0.55); n.faceTo(new THREE.Vector3(n.position.x - 8, n.position.y, n.position.z - 1.5)); await m.wait(0.35); look = true; g.audio.play('cloth', { pos: n.position, vol: 0.5 }); await m.wait(1.9); look = false; n.faceTo(null); await m.wait(0.15); };
      for (const [i, s] of SHOPS.entries()) {
        const from = n.position.x, to = s.x; for (const f of i % 2 ? [0.42, 0.8] : [0.36, 0.7]) { const p = walkway(m, from + (to - from) * f); await m.guard(n.walkTo(p.x, p.z, { stop: 0.5 })); await back(); }
        const p = walkway(m, to, 5.5); await m.guard(n.walkTo(p.x, p.z, { stop: 0.4 })); const shop = m.people.get('shop' + i)!; n.faceTo(shop.position); talk = true; await m.wait(0.7); void n.play('talk_a', { loop: true });
        for (const [who, text, dari] of s.lines) { const q = who ? shop : n; void n.play(who ? null : 'talk_a', { loop: true }); void shop.play(who ? 'talk_b' : null, { loop: true }); const c = await overhear(m, who ? s.name : G, text, dari, () => q.position, 6.5, 15); if (c > 0.6) heard++; said(); }
        void n.play(null); void shop.play(null); talk = false; n.faceTo(null); await m.wait(0.3);
      }
      if (heard < 6) { m.fail('He is on his way to his car, and you heard only the price of onions.'); await m.wait(9); } m.data.gone = 1;
      const door = { x: car.position.x - 0.4, z: car.position.z + 1.7 }; m.goal('He goes to his car', 'Your motorbike stands behind you, on the other side of the road'); await m.guard(n.walkTo(door.x, door.z, { run: true, stop: 0.6 })); n.remove(); m.people.delete('guest'); g.audio.play('door', { pos: car.position });
    } },
    { id: 'road', back: (m) => { if (!m.cars.has('clean')) { street(m); man(m).remove(); m.people.delete('guest'); const b = bike(m).position; m.put({ ...walkway(m, b.x + 1.6, -4.6), yaw: Math.PI / 2 }); } m.data.fresh = true; }, enter: async (m) => {
      const g = m.g, P = g.player, W = g.world, car = m.cars.get('clean')! as Body, my = bike(m); const a = car.position.clone(), end = new THREE.Vector3(-637, W.heightAt(-637, 402), 402); const road = g.vehicles.route(a, end) as unknown as [number, number][], j = Math.max(1, road.findIndex((p) => Math.hypot(p[0] - a.x, p[1] - a.z) > 17)), out = (f: number, u: number): [number, number] => [a.x + (road[j][0] - a.x) * f, a.z + (road[j][1] - a.z) * u]; /* along the shops first, then gently out: straight across he ends in a handcart */ const pts = [out(0.25, 0.03), out(0.5, 0.25), out(0.76, 0.66), ...road.slice(j), [-622, 372], [-606, 345], [-590, 324], [-575, 317]] as [number, number][], L = (m.data.line = new Line(pts)); carWatch(m, my, 'The motorbike has had enough of detective work.');
      const ai = { mode: 'path' as const, points: pts, passes: true, speed: 14.6 /* the most he ever drives: the line is made for it, below it may only get less */ }; car.setAi(ai); ai.speed = 5; const nerve = new Nerves(m, 'He has seen the red motorbike once too often. The clean car is gone.'); m.mark('guest', () => car.position, 'vehicle', G); g.audio.music('tense');
      /* a painted truck goes the same way for a while: something to hide behind */ const cut = pts.findIndex((p, i) => i > 4 && L.near(p[0], p[1], 0, 1e4, 0).s > 150), t = L.at(Math.min(L.len, 150), 4.7 /* on the shoulder, three metres beside his lane: he has to get past */), truck = m.car('cover', 'truck', { x: t.x, z: t.z, y: 0, yaw: t.yaw }, { look: 'jingle' }); truck.setAi({ mode: 'park' }); let rolling = 0; /* and nothing parked in front of the truck, where it turns out into the lane */ for (let k = 156; k < 186; k += 6) { const q = L.at(k, 4.7 - (k - 156) * 0.12); g.vehicles.keepClear(q.x, q.z, 4); for (const v of [...g.vehicles.list]) if ((v as Body & { parked: boolean }).parked && Math.hypot(v.position.x - q.x, v.position.z - q.z) < 4.4) v.remove(); }
      const GOAL = 'Follow the clean car', HOW = 'Stay 80 to 140 metres behind him: his mark shows the metres. Come nearer only behind the truck.'; m.goal('Get on your motorbike', 'The clean car is driving away'); let on = false, rode = false, s = 0, next = 7, look = 0, away = 0, halt = 0, told = 0, talk = 0; const chat = (k: number, l: [string, string, string?][]) => { if (talk === k) { talk++; m.chat(l); } };
      const big = (v: Vehicle) => !['motorbike', 'zarang'].includes(v.kind) && !v.mute; const hidden = () => { const c = car.position, p = P.position, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1; return g.vehicles.list.some((v) => { if (v === car || v === P.vehicle || !big(v)) return false; const x = v.position.x - c.x, z = v.position.z - c.z, f = (x * dx + z * dz) / d; return f > 3 && f < d - 1 && Math.abs(x * dz - z * dx) / d < 1.7; }); };
      await m.until((dt) => {
        const seat = !!P.vehicle, c = car.position, p = (P.vehicle ?? P).position, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), back = -(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / (d || 1); s = L.near(c.x, c.z, s, 80, 30).s; const f = s / L.len; if (seat && !rode) { rode = true; /* nobody comes towards them any more: the painted truck and an oncoming van do not get past each other in the bends */ g.vehicles.setTraffic(0); m.after(() => g.vehicles.setTraffic(0.35), true); } if (seat !== on) { on = seat; m.goal(on ? GOAL : 'Get on your motorbike', on ? HOW : 'The clean car is driving away'); if (on) g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'vehicle', label: G }); }
        if (halt === 0 && f > 0.56) { halt = 10; car.setAi({ mode: 'park' }); } else if (halt > 0) { halt -= dt; if (halt <= 0) { halt = -1; next = 9; ai.speed = 11; car.setAi(ai); } } else ai.speed = !rode ? (s < 75 ? 5 : 1.2 /* the bazaar holds him up until somebody sits on the motorbike */) : (f > 0.93 ? 8 : /* never the same for long: who falls asleep behind him is in his mirror */ (11 + 2.5 * Math.sin(s / 61) + 1 * Math.sin(s / 23)) * /* one fall is not the end: the farther back the motorbike, the more time he takes */ Math.max(0.55, Math.min(1, 1 - (d - 105) / 110)));
        if (rolling === 0 && s > 168) { rolling = 1; truck.setAi({ mode: 'path', points: pts.slice(Math.max(0, cut)), speed: 11 }); } else if (rolling === 1 && s > L.len * 0.52) { rolling = 2; truck.setAi({ mode: 'park' }); }
        next -= dt; if (next <= 0 && look <= 0 && halt <= 0) { look = 2.6; next = 7.5 + Math.random() * 5; g.audio.play('ui_click', { vol: 0.6, rate: 0.6 }); g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'enemy', label: 'He looks' }); } if (look > 0 && (look -= dt) <= 0) g.ui.mark({ id: 'guest', pos: () => car.position, kind: 'vehicle', label: G });
        const cover = d < 90 && back > 0 && hidden(); let up = 0, w = ''; if (halt > 0) { w = 'He has stopped. Stay far back, or ride past him'; if (back > 0.3 && d < 75 && !cover && Math.abs(P.vehicle?.speed ?? 0) < 3) up = 0.2; } if (look > 0) { w = cover ? 'He looks. The truck hides you' : 'He looks in the mirror!'; if (back > 0.75 && d < 76 && !cover) up = 0.38 * Math.max(0.3, Math.min(1, (88 - d) / 50)); } if (back > 0.2 && d < 13 && !cover) { up = Math.max(up, 0.28); w ||= 'Too near'; } if (s < 120) up = 0; /* he has just passed the motorbike: nobody can be far away yet */ nerve.tick(dt, up, w);
        if (d > 150) { away += dt; g.ui.timer(Math.max(0, 15 - away)); if (away > 15) m.fail('The clean car is out of sight. Only its smell of soap is left.'); } else if (away > 0) { away = Math.max(0, away - dt * 2); if (!away) g.ui.timer(null); } if (told === 0 && s > 175) { told = 1; g.ui.toast('Cover', 'Behind the painted truck he cannot see you.'); }
        if (f > 0.1) chat(0, [[K + ' (phone)', 'Where is he going?', 'کجا می‌رود؟'], [N, 'South. Slowly. He stops for goats.', 'طرف جنوب. آهسته. برای بزها ایستاد می‌شود.'], [K + ' (phone)', 'A polite man. I do not trust him.', 'آدم باادب است. باور ندارم.']]); if (f > 0.36) chat(1, [[N, 'Kaka, does everybody here drive this slowly when I am in a hurry?', undefined], [K + ' (phone)', 'You are not in a hurry. You are a donkey that happens to go the same way.', 'تو عجله نداری. تو یک خر استی که همین راه می‌رود.']]); if (f > 0.72) chat(2, [[N, 'He goes up to the yurts. The hotel on the hill.', 'بالا طرف خرگاه‌ها می‌رود.'], [Z + ' (phone)', 'From there one sees everything. Also you, Jan Mohsen.', 'از آنجا همه چیز معلوم می‌شود. تو هم.']]);
        return s > L.len - 12;
      }); car.setAi(null); g.ui.timer(null); g.ui.unmark('guest');
    } },
    { id: 'yurts', back: (m) => { const g = m.g; if (!m.cars.has('clean')) { const v = m.car('clean', 'hilux', { x: -577, z: 318, y: 0, yaw: 1 }, { color: 0x14171c, look: 'surf' }) as Body; v.dust = 0; m.each(() => (v.dust = 0), true); const p = { x: -628, z: 384, y: g.world.floorAt(-628, 384), yaw: 2.4 }; m.put(p); m.car('bike', 'motorbike', { ...p, x: -630, z: 381 }, { keep: true }); } }, enter: async (m) => {
      const g = m.g, P = g.player, W = g.world, at = (i: number) => { const [x, z] = ROUND[i % ROUND.length]; return { x, z, y: W.floorAt(x, z), yaw: 0 }; }; g.audio.music('tense'); const n = m.person('guest', 'man_b', G, { ...at(0), yaw: 0.6 }, { look: 5 }), ring = raise(n, phone()); ring.up(1e9, true); m.after(() => ring.end());
      const nerve = new Nerves(m, 'He has seen you. He puts the phone away and talks about the weather.'); const left = CALL.map((c, i) => ({ c, i })); let turnNo = 0; const show = () => m.goal('Listen to his call', `Keep the round tents between you and him. Heard: ${CALL.length - left.length} of ${CALL.length}`); m.goal('Go to the round tents on foot', 'Leave the motorbike before he hears it. C to go low.'); m.mark('guest', () => n.position, 'story', G);
      m.each((dt) => { const d = n.position.distanceTo(P.position), s = sees(m, n, 21, 1.15); let up = s ? 0.75 * s : 0, w = s ? 'He sees somebody' : ''; if (P.vehicle && d < 48) { up = Math.max(up, 0.3); w = 'He hears an engine'; } else if (!s && d < 8 && !P.crouching && Math.hypot(P.velocity.x, P.velocity.z) > 3.2) { up = 0.22; w = 'He hears steps'; } nerve.tick(dt, up, w); });
      /* his round */ void (async () => { for (let i = 1; ; i++) { const p = at(i), wait = ROUND[i % ROUND.length][2]; await m.guard(n.walkTo(p.x, p.z, { stop: 0.6 })); if (wait) { const q = at(i + 1), a = Math.atan2(q.x - n.position.x, q.z - n.position.z) + (i % 2 ? 1.3 : -1.3); n.faceTo(new THREE.Vector3(n.position.x + Math.sin(a) * 6, n.position.y, n.position.z + Math.cos(a) * 6)); await m.wait(wait); n.faceTo(null); } } })().catch(() => {});
      await m.until(() => !P.vehicle && n.position.distanceTo(P.position) < 32); show(); g.ui.toast('Listen', 'You hear him through the felt. He must not see you.');
      while (left.length) {
        if (++turnNo > 21) { m.fail('He puts the phone away. You know what he had for lunch, and nothing else.'); await m.wait(9); } const q = left.shift()!; if (turnNo > CALL.length && turnNo % 2) await overhear(m, G + ' (phone)', 'What? The line is bad. I said:', 'چی؟ صدا نمی‌آید. گفتم:', () => n.position, 7.5, 16, 2); const k = await overhear(m, G, q.c[0], q.c[1], () => n.position, 7.5, 16); if (k > 0.62) g.audio.play('ui_objective', { vol: 0.25 }); else left.push(q); show(); await m.wait(1.1);
      } m.data.gone = 2;
    } },
    { id: 'pair', back: (m) => { const g = m.g; const p = { x: -566, z: 326, y: g.world.floorAt(-566, 326), yaw: 2.6 }; m.put(p); m.car('bike', 'motorbike', { ...p, x: -572, z: 331 }, { keep: true }); }, enter: async (m) => {
      const g = m.g, P = g.player; await m.guard(g.ui.fade(1, 0.5)); g.ui.hush(); m.people.get('guest')?.remove(); m.people.delete('guest'); const x = -541.5, z = 300, y = g.world.floorAt(x, z); if (P.vehicle) g.vehicles.exit(); P.teleport(x, z, Math.PI - 0.35, y); g.audio.music('explore'); const ring = raise(P, phone()); m.after(() => ring.end()); ring.up(1e9, true); await m.wait(0.4); void g.ui.fade(0, 0.6); const s = (az: number, d = 2.2, fov = 36) => () => m.shot(() => P.position, P.yaw, { az, d, h: 1.6, look: 1.48, fov });
      await m.scene([
        { cam: s(2.6, 3.6, 46), who: N, text: 'He does not know who she is, Ustad. But he knows what she had in her arms.', dari: 'نامش را نمی‌فهمد، استاد. مگر می‌فهمد در بغلش چی بود.', secs: 5.4 },
        { who: Z + ' (phone)', text: 'And what does he want with it?', dari: 'چی کارش دارد؟', secs: 2.6 },
        { cam: s(0.5), who: N, text: 'Somebody pays for the pair, or for nothing. Before the snow.', dari: 'یک نفر جوره‌اش را می‌خرد. پیش از برف.', secs: 4.4 },
        { who: Z + ' (phone)', text: 'Then we must find her first. And she does not know that we are the nice ones.', dari: 'پس باید اول ما پیدایش کنیم.', secs: 5 },
        { cam: s(-0.55, 1.9, 34), who: N, text: 'I will write my number on the wall in the bazaar. Everybody reads that wall.', dari: 'نمبرم را روی دیوار بازار نوشته می‌کنم.', secs: 4.6 },
        { who: Z + ' (phone)', text: 'And what else will you write?', dari: 'دیگر چی نوشته می‌کنی؟', secs: 2.6 },
        { cam: s(0.4, 1.7, 32), who: N, text: '"To Gul, who throws snowballs: Kaka Qurban has forgiven you. Call."', dari: '«برای گل: کاکا قربان ترا بخشید. زنگ بزن.»', secs: 5.6 }, { secs: 1.4 },
      ]); ring.down();
    } },
  ],
};
