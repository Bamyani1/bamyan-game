import * as THREE from 'three';
import type { Game, Npc, NpcModel, Vehicle } from '../../core/types';
import { phone, raise, vec, via } from '../kit';
import { BIKE, type Mission, type Run } from '../run';
import { B, K, N, Z, carWatch, face, two, turn } from '../story';
import { drop } from '../life/things';
import { Line } from './line';
import { gate, horn, plate, toMouth, type Gate } from './props';
const G = 'Nilofar';
/** One round: east below the cliff, north bridge, back through the bazaar, west bridge, home. The start and the finish are the same gate. */
const ROUND: [number, number][] = [[-935, -561], [-215, -668], [445, -651], [651, -493], [601, -311], [560, -266], [60, -214], [-267, -82], [-331, -553], [-475, -636], [-990, -560]];
/** Metres along the round where a gate should stand; it moves a little to where there is room. */
const GATES = [340, 620, 900, 1250, 1500, 1690, 1850, 2050, 2400, 2680, 2980, 3320, 3600, 3950];
/** The others. `lead`: metres they would like to be ahead of Jan Mohsen, by share of the round; `lo` and `hi`: how far they bend their own speed for it. So the field stays together, but a slow rider is left behind. */
interface Rider { id: string; name: string; model: NpcModel; color: number; speed: number; grip: number; lane: number; lead: [number, number][]; lo: number; hi: number }
const RIDERS: Rider[] = [
  { id: 'nilofar', name: G, model: 'woman_b', color: 0x1c6f7d, speed: 19.4, grip: 1.05, lane: -0.7, lead: [[0, 10], [0.3, 34], [0.65, 42], [0.88, 24], [1, 7]], lo: 0.83, hi: 1.14 },
  { id: 'karim', name: 'Karim', model: 'man_a', color: 0x23262b, speed: 18.8, grip: 1, lane: 0.9, lead: [[0, 14], [0.4, 40], [1, 40]], lo: 0.84, hi: 1.12 },
  { id: 'yusuf', name: 'Yusuf', model: 'man_c', color: 0x8a5a14, speed: 17.6, grip: 0.96, lane: -1.4, lead: [[0, 6], [0.35, 16], [0.7, -4], [1, -16]], lo: 0.74, hi: 1.1 },
  { id: 'taher', name: 'Taher', model: 'man_b', color: 0x1c2f55, speed: 17.2, grip: 0.92, lane: 1.5, lead: [[0, 2], [0.3, 4], [0.6, -14], [1, -34]], lo: 0.72, hi: 1.09 },
  { id: 'sabir', name: 'Sabir', model: 'elder_man', color: 0x5b1d1a, speed: 16.6, grip: 0.9, lane: 0.3, lead: [[0, -2], [0.4, -18], [1, -60]], lo: 0.72, hi: 1.08 },
];
const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th'], PRIZE = [1500, 1000, 500];
const lerp = (t: [number, number][], f: number) => { let i = 1; while (i < t.length - 1 && t[i][0] < f) i++; const [a, b] = t[i - 1], [c, d] = t[i]; return b + (d - b) * Math.max(0, Math.min(1, (f - a) / (c - a))); };
/** Lost before: the slower ones ease off a little each time. */
let tries = 0;
interface Race { line: Line; pts: [number, number][]; gates: (Gate & { s: number })[]; start: number; end: number; riders: (Rider & { v: Vehicle; s: number; ai: { mode: 'flee'; points: [number, number][]; speed: number; race: { grip: number; lane: number } }; flat: boolean })[]; crowd: Npc[]; loud: number }
const bike = (m: Run) => m.cars.get('bike')!;
type Body = Vehicle & { place(x: number, z: number, yaw: number): void; who: number };
/** The road below the cliff on the morning of the race: gates, riders, people. Only on a black screen. */
async function build(m: Run) {
  const g = m.g, W = g.world; for (const v of [...g.vehicles.list]) if (!v.story && v.driver === 'ai') v.remove();
  const pts = via(g, ROUND), line = new Line(pts), gates: Race['gates'] = []; const half = (s: number) => { const p = line.at(s); return (W.nearestRoad(p.x, p.z, 10, 0)?.road.w ?? 7) / 2 + 0.7; };
  const stand = (s: number, tall?: number) => { for (let k = 0; k < 24; k++) { const q = s + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 3, h = half(q), p = line.at(q), bad = [-h, h].some((r) => { const e = line.at(q, r); return g.vehicles.parkedAt(e.x, e.z, 0.7) || W.wetAt(e.x, e.z) > 0.3 || W.buildings.some((b) => Math.abs(b.p[0] - e.x) < 40 && Math.abs(b.p[1] - e.z) < 40 && inside(b.p, e.x, e.z)); }); const a = line.at(q - 14).yaw, c = line.at(q + 14).yaw; if (bad || Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) > 0.35) continue; const t = Object.assign(gate(g, p, h, tall), { s: q }); m.after(() => t.remove()); return t; } return null; };
  const first = stand(45, 5.2)!; for (const s of GATES) { const t = stand(s); if (t) gates.push(t); } const end = line.near(first.x, first.z, line.len - 60, 200).s; gates.push({ ...first, s: end, yaw: line.at(end).yaw });
  const R: Race = (m.data.race = { line, pts, gates, start: first.s, end, riders: [], crowd: [], loud: 0 }); const RD = (g.vehicles as unknown as { ctx: { models: { riders: { add(n: string): Promise<number> } } } }).ctx.models.riders;
  for (const [i, r] of RIDERS.entries()) { const v = m.car(r.id, 'motorbike', grid(R, i), { color: r.color, health: 400 }) as Body; v.who = await m.guard(RD.add(r.model)); number(m, v, i + 1); v.setAi({ mode: 'park' }); R.riders.push({ ...r, v, s: 0, flat: false, ai: { mode: 'flee', points: pts, speed: r.speed, race: { grip: r.grip, lane: r.lane } } }); }
  const my = m.car('bike', 'motorbike', grid(R, 5), { keep: true, health: 130, color: BIKE }); number(m, my, 6);
  /* people on both sides, a step back from the road */ const C: [NpcModel, number, number][] = [['man_a', 9, 1.6], ['boy', 11, -1.4], ['woman_c', 14, 1.9], ['man_b', 17, -1.7], ['elder_man', 20, 1.5], ['woman_a', -9, 2.1], ['man_c', -13, -1.8], ['boy', -3, 1.5], ['man_b', 25, 1.7], ['woman_c', 23, -2]];
  for (const [i, [q, d, r]] of C.entries()) { const s = first.s + d, h = half(s), a = line.at(s, Math.sign(r) * (h + Math.abs(r))); const n = m.person('fan' + i, q, 'Neighbour', { x: a.x, z: a.z, y: W.floorAt(a.x, a.z), yaw: a.yaw + (r > 0 ? Math.PI / 2 : -Math.PI / 2) }, { anim: ['cheer', 'idle_look', 'talk_a', 'cheer', 'idle_look', 'wave'][i % 6] }); R.crowd.push(n); }
  stands(m, R); const box = await m.guard(g.assets.instance('props/crate_wood.glb')); const bp = line.at(first.s + 1.2, -(first.half + 1.1)), by = W.floorAt(bp.x, bp.z), top = box ? new THREE.Box3().setFromObject(box).max.y : 0; if (box) { box.position.set(bp.x, by, bp.z); box.rotation.y = bp.yaw; g.scene.add(box); m.after(() => box.removeFromParent()); } const b = m.person('basir', 'boy', B, { x: bp.x, z: bp.z, y: by + top, yaw: bp.yaw - Math.PI / 2 }); m.after(toMouth(b, horn(), () => g.time < R.loud));
  let t = 0; m.each((dt) => { t += dt; for (const k of [first, ...gates]) if (Math.hypot(k.x - g.camera.position.x, k.z - g.camera.position.z) < 90) k.wave(t + k.s); }, true); return R;
}
/** Neighbours who wait beside some of the gates. They come and go out of his sight. */
function stands(m: Run, R: Race) {
  const g = m.g, at = R.gates.filter((_, i) => i === 3 || i === 7 || i === 9 || i === 12).map((k) => ({ k, who: [] as Npc[], done: false })), M: NpcModel[] = ['man_b', 'boy', 'woman_c', 'man_a', 'elder_man']; let wait = 0;
  m.each((dt) => { if ((wait -= dt) > 0) return; wait = 0.5; const p = g.player.position; for (const [j, a] of at.entries()) { const d = Math.hypot(a.k.x - p.x, a.k.z - p.z); if (!a.who.length && !a.done && d < 240) { a.done = true; for (let i = 0; i < 5; i++) { const e = i % 2 ? 1 : -1, q = R.line.at(a.k.s + 3 + i * 1.7, e * (a.k.half + 0.7 + (i % 3) * 0.5)); if (g.vehicles.parkedAt(q.x, q.z, 0.4) || walled(g, q.x, q.z)) continue; const n = g.npcs.spawn({ model: M[(i + j) % 5], x: q.x, z: q.z, yaw: q.yaw + (e > 0 ? Math.PI / 2 : -Math.PI / 2), story: true, anim: i % 3 === 1 ? 'wave' : 'cheer' }); a.who.push(n); } } else if (a.who.length && a.done && d < 30) { a.done = false; g.audio.play('cheer', { pos: a.who[0].position, vol: 0.7 }); g.audio.play('clap', { pos: a.who[0].position, vol: 0.6 }); } else if (a.who.length && d > 260) { a.done = true; for (const n of a.who.splice(0)) n.remove(); } } }, true); m.after(() => at.forEach((a) => a.who.splice(0).forEach((n) => n.remove())));
}
/** In a house, or with a shoulder in its wall. */
const walled = (g: Game, x: number, z: number) => g.world.buildings.some((b) => Math.abs(b.p[0] - x) < 60 && Math.abs(b.p[1] - z) < 60 && [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([a, c]) => inside(b.p, x + a, z + c)));
const inside = (p: number[], x: number, z: number) => { let k = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) k = !k; return k; };
const number = (m: Run, v: Vehicle, n: number) => { const p = plate(n); v.root.add(p); m.after(() => { p.removeFromParent(); drop(p); (p.material as THREE.Material).dispose(); }); };
/** Places on the grid, two by two behind the first gate; Jan Mohsen has the last one. */
const grid = (R: Race, i: number) => { const p = R.line.at(R.start - 5 - (i >> 1) * 4.2, i & 1 ? 1.7 : -1.7); return { x: p.x, z: p.z, y: 0, yaw: p.yaw }; };
const seat = (m: Run) => { const P = m.g.player; if (P.vehicle !== bike(m)) m.g.vehicles.enter(bike(m)); P.camera.yaw = bike(m).yaw; P.camera.pitch = -0.1; };
/** Basir over grandfather's loudspeaker near the start, and over the phone from everywhere else. */
const call = (m: Run, text: string, dari?: string) => { const R = m.data.race as Race, near = m.g.player.position.distanceTo(m.people.get('basir')!.position) < 130; if (near) R.loud = m.g.time + 1.2 + text.length * 0.07; void m.g.ui.say(B + (near ? ' (loudspeaker)' : ' (phone)'), text, dari); };

export const race: Mission = {
  id: 'race', title: 'The Valley Race', dari: 'مسابقه دره', sub: 'One round. Six motorbikes. No excuses.', at: 'race_start', hour: 9.4, traffic: 0, ambient: 0.35, heat: false, sky: { season: 'autumn', weather: 'clear' }, pay: 0,
  steps: [
    { id: 'meet', back: async (m) => { const R = await build(m), a = R.line.at(R.start - 13.4, 3.2); m.put({ x: a.x, z: a.z, y: m.g.world.floorAt(a.x, a.z), yaw: a.yaw }); }, enter: async (m) => {
      const g = m.g, P = g.player, R = m.data.race as Race, L = R.line, W = g.world; g.audio.music('explore'); const on = (s: number, r: number, yaw = 0) => { const p = L.at(s, r); return { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + yaw }; }; R.riders[0].v.setAi(null); /* she stands beside it */ const s = R.start - 15.5; const me = on(s, 3.4, 0.4); P.teleport(me.x, me.z, me.yaw, me.y);
      const k = m.person('kaka', 'elder_man', K, on(s + 1.6, 4.6, Math.PI)), n = m.person('nil', 'woman_b', G, on(s + 0.4, 1.4, Math.PI / 2)); face(m, k); face(m, n); const ck = two(m, () => P.position, () => k.position), cn = two(m, () => P.position, () => n.position); const up = (d: number, r: number, h: number): [number, number, number] => { const p = L.at(R.start + d, r); return [p.x, W.heightAt(p.x, p.z) + h, p.z]; };
      await m.scene([
        { cam: { from: up(46, 9, 9), to: up(34, 7, 6.2), look: up(-14, -8, 6), lookTo: up(-14, -4, 3.5), fov: 46, dur: 7, ease: 'inout' }, who: B + ' (loudspeaker)', text: 'Salaam, Bamyan! Six motorbikes! One round! Can you hear me at the back?', dari: 'سلام بامیان! شش موترسایکل، یک دور!', secs: 5.4, do: () => { R.loud = g.time + 5; g.audio.play('cheer', { pos: R.crowd[0].position, vol: 0.8 }); } },
        { cam: () => { turn(m, k.position); return ck.b(); }, who: K, text: 'First prize is four new tyres. I have already told the pickup.', dari: 'جایزه اول چار تایر نو است. به موتر گفته‌ام.', do: () => { face(m, k); void k.play('talk_a', { loop: true }); } },
        { cam: ck.a, who: N, text: 'And if I come second?', dari: 'اگر دوم شدم؟' },
        { cam: ck.b, who: K, text: 'Then you tell her yourself.', dari: 'باز خودت برایش بگو.' },
        { cam: () => { turn(m, n.position); return cn.b(); }, who: G, text: 'So you are the one with the red motorbike. I only know it from my mirror.', dari: 'موترسایکل سرخ از تو است؟', do: () => { void k.play(null); face(m, n); void n.play('talk_b', { loop: true }); } },
        { cam: cn.a, who: N, text: 'Today you will know it from the back.', dari: 'امروز از پشت می‌بینی.' },
        { cam: cn.b, who: G, text: 'Nilofar. My father has the workshop by the bridge. If something falls off, bring it to him. Bring all the pieces.', dari: 'مه نیلوفر استم. ورکشاپ از پدرم است.' },
        { cam: cn.both, who: B + ' (loudspeaker)', text: 'Through every gate! Whoever forgets one goes back and says sorry to it!', dari: 'از هر دروازه تیر شوید!', do: () => { void n.play(null); R.loud = g.time + 4; } },
      ]); m.still(); await m.guard(g.ui.fade(1, 0.35));
    } },
    { id: 'race', back: async (m) => { if (!m.data.race) await build(m); }, enter: async (m) => {
      const g = m.g, P = g.player, R = m.data.race as Race, L = R.line, my = bike(m), W = g.world; for (const id of ['nil']) { m.people.get(id)?.remove(); m.people.delete(id); }
      if (!m.people.has('kaka')) { const p = L.at(R.start - 13.9, 4.6); m.person('kaka', 'elder_man', K, { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + Math.PI / 2 }); } m.people.get('kaka')!.faceTo(my.position);
      R.riders.forEach((r, i) => { const p = grid(R, i); (r.v as Body).place(p.x, p.z, p.yaw); r.v.setAi({ mode: 'park' }); }); const q = grid(R, 5); (my as Body).place(q.x, q.z, q.yaw); P.camera.release(); g.ui.letterbox(false); g.ui.hud(true); seat(m); P.setControl(false); carWatch(m, my, 'The motorbike will need a doctor and a week in bed.'); g.audio.music('tense'); await m.wait(0.4); void g.ui.fade(0, 0.5);
      m.goal('Finish among the first three', 'Through every gate. The others brake late: brake earlier, go sooner.'); let next = 0, mine = L.near(my.position.x, my.position.z, 0, 60).s, place = 6, missed = false, on = true; const n = R.gates.length; const goal = () => R.gates[next]; const show = () => g.ui.meter(`${PLACE[place - 1]} of 6 · gate ${Math.min(next + 1, n)} of ${n}`, Math.max(0, mine - R.start), R.end - R.start); show();
      const mark = () => g.ui.mark({ id: 'goal', pos: vec({ x: goal().x, y: W.heightAt(goal().x, goal().z), z: goal().z }), kind: 'objective', beam: true, label: next === n - 1 ? 'Finish' : undefined }); m.after(() => { g.ui.unmark('goal'); g.ui.meter(null); }, true); mark(); for (const r of R.riders) { g.ui.mark({ id: 'r-' + r.id, pos: () => r.v.position, kind: 'place', map: true }); m.after(() => g.ui.unmark('r-' + r.id), true); }
      await m.wait(1.1); call(m, 'Three! Two! One!', 'سه! دو! یک!'); for (const c of ['3', '2', '1']) { g.ui.count(c); g.audio.play('ui_click', { vol: 0.9, rate: 0.7 }); await m.wait(1); } g.ui.count('Boro!', 1.2); g.audio.play('whistle', { vol: 0.9 }); g.audio.play('cheer', { pos: R.crowd[3].position }); g.audio.music('chase'); P.setControl(true);
      let t = 0, quiet = 5, seconds = 0; const home: string[] = [], was = new Map<string, boolean>(), prev = { f: -1 }, once = new Set<string>(); const say = (id: string, f: () => void, gap = 6) => { if (once.has(id) || quiet > 0) return; once.add(id); quiet = gap; f(); };
      R.riders.forEach((r, i) => { was.set(r.id, true); let w = 0.12 + i * 0.07; const go = (dt: number) => { if (r.ai.points !== R.pts || w < 0) return; if ((w -= dt) < 0) r.v.setAi(r.ai); }; m.each(go); });
      m.on('vehicle:exit', (e) => { if (!m.over && !home.length && e.v === my && Math.abs(my.speed) > 3) { quiet = 0; say('fall' + seconds, () => call(m, ['He is down! He is up! He is looking for his shoe!', 'The road has him again! It likes him!', 'That was not a gate! That was the ground!'][seconds++ % 3], ['افتاد! خیست!', undefined, undefined][(seconds - 1) % 3])); } });
      await m.until((dt) => {
        t += dt; quiet -= dt; const p = (P.vehicle ?? P).position, seated = P.vehicle === my; if (seated !== on) { on = seated; if (on) { m.goal('Finish among the first three', 'Through every gate'); mark(); } else { m.goal('Get back on the motorbike', 'Press E next to it'); g.ui.mark({ id: 'goal', pos: () => my.position, kind: 'objective' }); } }
        const c = L.near(p.x, p.z, mine, 50, 40); if (c.off < 40) mine = c.s; const a = goal(), dx = p.x - a.x, dz = p.z - a.z, f = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), side = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)); const mineS = Math.min(mine, a.s + 6);
        if (Math.abs(f) < 12 && side < a.half + 0.7 && f >= 0 !== prev.f >= 0 && (f >= 0 || missed)) { next++; prev.f = -1; missed = false; g.audio.play('ui_objective', { vol: 0.5 }); if (next >= n) return true; if (on) mark(); } else { if (!missed && f > 16 && Math.hypot(dx, dz) < 70 && mine > a.s + 10) { missed = true; g.ui.toast('Gate missed', 'Go back and ride through it.'); call(m, 'The gate is crying! Go back!', 'دروازه ماند! پس برو!'); } prev.f = f; }
        const share = Math.max(0, (mineS - R.start) / (R.end - R.start));
        for (const r of R.riders) {
          if (r.flat) continue; const q = r.v.position; r.s = L.near(q.x, q.z, r.s, 80, 20).s; const fs = (r.s - R.start) / (R.end - R.start); const gap = mineS + lerp(r.lead, share) - r.s; r.ai.speed = r.speed * Math.max(r.lo - Math.min(3, tries) * 0.05, Math.min(r.hi, 1 + gap / 110)); if (r.v.health < 120) r.v.health = 120;
          if (r.id === 'karim' && fs > 0.5 && (Math.abs(r.s - mineS) < 90 || fs > 0.62)) { r.ai.race.lane = 3.3; r.ai.speed = Math.max(0, (m.data.flat = (m.data.flat ?? 13) - 5 * dt)); if (!once.has('hiss')) { once.add('hiss'); g.audio.play('dust_hiss', { pos: q, vol: 1 }); } if (r.ai.speed <= 0.2) { r.flat = true; r.v.setAi({ mode: 'park' }); g.ui.unmark('r-karim'); quiet = Math.min(quiet, 0.5); } }
          if (r.s > R.end && !home.includes(r.id)) { home.push(r.id); if (home.length >= 3) { tries++; m.fail('Three riders are home already. Kaka is looking at his old tyres. Brake before the bend, not in it.'); return false; } call(m, r.id === 'nilofar' ? 'Nilofar! Nilofar is home! She is not even dusty!' : `${r.name} is home!`, r.id === 'nilofar' ? 'نیلوفر رسید!' : undefined); }
          const ahead = r.s > mineS; if (ahead !== was.get(r.id) && Math.abs(r.s - mineS) > 4) { was.set(r.id, ahead); if (r.id === 'nilofar') { if (ahead) { r.v.horn(); say('nil+' + (seconds & 1), () => m.chat([[G, 'Salaam! Your mirror is dirty!', 'سلام! آیینه‌ات چتل است!']])); } else say('nil-', () => m.chat([[N, 'Now you know it from the back.', undefined], [G, 'Enjoy it. The road is long!', 'صبر کو، راه دراز است!']])); } else if (!ahead) say('past-' + r.id, () => call(m, { karim: 'He passed Karim! Karim has two mirrors and used none!', yusuf: 'Yusuf looked back! That is how you pass Yusuf!', taher: 'Past Taher! It is his brother\'s motorbike, he is being careful!', sabir: 'He passed Sabir. Sabir is waving. Sabir is a nice man.' }[r.id]!, r.id === 'yusuf' ? 'یوسف پشت سرش سیل کرد!' : undefined)); }
        }
        place = 1 + home.length + R.riders.filter((r) => !r.flat && !home.includes(r.id) && r.s > mineS).length; show();
        if (R.riders[1].flat) say('flat', () => call(m, 'Karim is standing! His tyre is lying down!', 'تایر کریم پنچر شد!')); if (t > 22) say('dust', () => call(m, 'I see you from the roof! You are the small dust behind the big dust!', 'از بام می‌بینمت!')); if (share > 0.47) say('bazaar', () => m.chat([['Baker', 'Slowly! The bread is still sleeping!', 'آهسته! نان هنوز خام است!']])); if (share > 0.68) say('bridge', () => call(m, 'The west bridge! Hold your breath, it is narrow!', 'پل غربی! احتیاط!')); if (share > 0.88) say('last', () => call(m, 'I see dust! Kaka is praying for the tyres!', 'رسیدند! کاکا به تایرها دعا می‌کند!'));
        return false;
      });
      tries = 0; place = 1 + home.length; m.data.place = m.data.gone = place; /* kept with the checkpoint */ m.data.pay = PRIZE[place - 1]; g.ui.unmark('goal'); g.ui.meter(null); m.goal(null); g.ui.hush(); g.ui.count(['First!', 'Second!', 'Third!'][place - 1], 2); g.audio.play('cheer', { vol: 1 }); g.audio.play('clap', { vol: 0.8 }); g.audio.music(null); for (const c of R.crowd) void c.play('cheer', { loop: true }); await m.wait(2.6);
    } },
    { id: 'prize', back: async (m) => { await build(m); m.data.place = Math.max(1, Math.min(3, m.data.from ?? 3)); m.data.pay = PRIZE[m.data.place - 1]; }, enter: async (m) => {
      const g = m.g, P = g.player, R = m.data.race as Race, L = R.line, W = g.world, place = m.data.place as number; await m.guard(g.ui.fade(1, 0.5)); g.ui.hush(); if (P.vehicle) g.vehicles.exit(); const on = (s: number, r: number, yaw = 0) => { const p = L.at(s, r); return { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + yaw }; };
      /* they stand where they started; everybody's motorbike in a row behind them */ const s = R.start - 4; R.riders.forEach((r, i) => { const p = on(s - 6 - i * 1.5, i & 1 ? 2.6 : 1.2); (r.v as Body).place(p.x, p.z, p.yaw + 0.5); r.v.setAi(null); }); const b = on(s - 1, 3.2); (bike(m) as Body).place(b.x, b.z, b.yaw + 2.2);
      const me = on(s, 0.6, Math.PI / 2); P.teleport(me.x, me.z, me.yaw, me.y); const k = m.person('kaka', 'elder_man', K, on(s + 1.5, -0.7)), n = m.person('nil', 'woman_b', G, on(s - 1, -1)); face(m, k); face(m, n); const cn = two(m, () => P.position, () => n.position), ck = two(m, () => P.position, () => k.position); const ring = raise(P, phone()); m.after(() => ring.end()); g.audio.music('explore'); await m.wait(0.5); void g.ui.fade(0, 0.5);
      const won: { cam: () => ReturnType<typeof cn.a>; who: string; text: string; dari?: string; do?: () => void }[] = place === 1 ? [
        { cam: cn.b, who: G, text: 'My chain was loose.', dari: 'زنجیرم سست بود.' }, { cam: cn.a, who: N, text: 'Was it?', dari: 'راستی؟' }, { cam: cn.b, who: G, text: 'No. But next year it will be tight.', dari: 'نی. سال آینده باز می‌بینیم.' },
        { cam: ck.b, who: K, text: 'Four tyres! Feel this one. Feel it! It has edges!', dari: 'چار تایر! دست بزن، نو نو است!' }] : place === 2 ? [
        { cam: cn.b, who: G, text: 'Second. That is what they call the first of all the others.', dari: 'دوم شدی. شاباش!' }, { cam: cn.a, who: N, text: 'Next year.', dari: 'سال آینده.' },
        { cam: ck.b, who: K, text: 'Second prize is two tyres. The pickup will drive in circles, but in new ones.', dari: 'جایزه دوم دو تایر است.' }] : [
        { cam: cn.b, who: G, text: 'Third. You were quite fast between the falls.', dari: 'سوم شدی.' }, { cam: cn.a, who: N, text: 'I was admiring the road.', dari: 'سرک را سیل می‌کردم.' },
        { cam: ck.b, who: K, text: 'Third prize is one tyre. One! What does a man do with one tyre?', dari: 'یک تایر؟ یک تایر را چه کنم؟' }];
      await m.scene([{ ...won[0], do: () => { turn(m, n.position); face(m, n); void n.play('talk_a', { loop: true }); } }, ...won.slice(1, -1), { ...won[won.length - 1], do: () => { void n.play(null); turn(m, k.position); face(m, k); void k.play('talk_b', { loop: true }); } },
        { cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2, h: 1.6, look: 1.5, fov: 36 }), who: Z + ' (phone)', text: 'Jan Mohsen, what is that noise? Are you at a wedding?', dari: 'جان محسن، این چی صداست؟', do: () => { void k.play(null); ring.up(1e9); g.audio.music(null); } },
        { who: N, text: 'Something like that, Ustad.', dari: 'همیطو یک چیز، استاد.' },
        { cam: () => m.shot(() => P.position, P.yaw, { az: 0.45, d: 1.7, h: 1.62, look: 1.54, fov: 32, push: 0.2 }), who: Z + ' (phone)', text: 'I cleaned the edge of the relic today. It is not broken there. It is cut, very straight, so that something fits against it.', dari: 'لب این توته شکسته نیست. بریده شده.', secs: 6.2 },
        { who: Z + ' (phone)', text: 'There was a second piece, Jan Mohsen. A second hand. Come to my office. Slowly, please.', dari: 'یک توته دیگر هم بوده. دفتر من بیا.', secs: 5.6 }, { secs: 1.6 }]); ring.down();
    } },
  ],
};
