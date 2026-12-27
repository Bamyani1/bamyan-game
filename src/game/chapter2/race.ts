import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Npc } from '../../core/types';
import { phone, raise, vec, via } from '../kit';
import type { Mission, Run } from '../run';
import { B, K, N, Z, carWatch, face, rings, two, turn } from '../story';
import { GATES, Lap, ROUND, lay, type Course } from '../race/course';
import { PLACE, RIDERS, crowd, enlist, grid, mount, off, pace, type Body, type Racer } from '../race/field';
import { horn, toMouth } from './props';
const G = 'Nilofar';
const PRIZE = [1500, 1000, 500];
/** Lost before: the slower ones ease off a little each time. */
let tries = 0;
interface Race extends Course {
  riders: Racer[];
  crowd: Npc[];
  loud: number;
}
const bike = (m: Run) => m.cars.get('bike')!;
/** The road below the cliff on the morning of the race: gates, riders, people. Only on a black screen. */
async function build(m: Run) {
  const g = m.g,
    W = g.world;
  const c = lay(m, via(g, ROUND), GATES),
    { line, first } = c,
    R: Race = (m.data.race = { ...c, riders: await enlist(m, c, RIDERS), crowd: [], loud: 0 });
  mount(m, c);
  R.crowd = crowd(m, c);
  const box = await m.guard(g.assets.instance('props/crate_wood.glb'));
  const bp = line.at(first.s + 1.2, -(first.half + 1.1)),
    by = W.floorAt(bp.x, bp.z),
    top = box ? new THREE.Box3().setFromObject(box).max.y : 0;
  if (box) {
    box.position.set(bp.x, by, bp.z);
    box.rotation.y = bp.yaw;
    g.scene.add(box);
    m.after(() => box.removeFromParent());
  }
  const b = m.person('basir', 'boy', B, { x: bp.x, z: bp.z, y: by + top, yaw: bp.yaw - Math.PI / 2 });
  m.after(toMouth(b, horn(), () => g.time < R.loud));
  return R;
}
const seat = (m: Run) => {
  const P = m.g.player;
  if (P.vehicle !== bike(m)) m.g.vehicles.enter(bike(m));
  P.camera.yaw = bike(m).yaw;
  P.camera.pitch = -0.1;
};
/** Basir over grandfather's loudspeaker near the start, and over the phone from everywhere else. */
const call = (m: Run, text: string, dari?: string) => {
  const R = m.data.race as Race,
    near = m.g.player.position.distanceTo(m.people.get('basir')!.position) < 130;
  if (near) R.loud = m.g.time + 1.2 + text.length * 0.07;
  void m.g.ui.say(B + (near ? ' (loudspeaker)' : ' (phone)'), text, dari);
};

const NAMES: Record<string, string> = { nilofar: 'نیلوفر', karim: 'کریم', yusuf: 'یوسف', taher: 'طاهر', sabir: 'صابر' };
const FALLS: Pair[] = [
  ['Jan Mohsen has fallen! Get up, quick!', 'جان محسن افتاد! زود بخیز!'],
  ["He's fallen again! Slow down in the bends!", 'باز افتاد! در گولایی آهسته‌تر بران!'],
  ['Another fall! The race is not over yet!', 'یک بار دیگر افتاد! مسابقه هنوز خلاص نشده!'],
];
export const race: Mission = {
  id: 'race',
  title: 'The Valley Race',
  dari: 'مسابقه دره',
  sub: ['One lap. Six motorbikes.', 'یک دور، شش موترسایکل.'],
  why: [
    "Kaka's pickup needs new tyres, and tyres are the prize. One lap, six motorbikes.",
    'پیکپ کاکا تایر نو کار دارد و جایزه تایر است. یک دور، شش موترسایکل.',
  ],
  at: 'race_start',
  hour: 9.4,
  traffic: 0,
  ambient: 0.35,
  heat: false,
  sky: { season: 'autumn', weather: 'clear' },
  pay: 0,
  paid: ['in prize money', 'پیسه جایزه'],
  steps: [
    {
      id: 'meet',
      back: async (m) => {
        const R = await build(m),
          a = R.line.at(R.start - 13.4, 3.2);
        m.put({ x: a.x, z: a.z, y: m.g.world.floorAt(a.x, a.z), yaw: a.yaw });
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          R = m.data.race as Race,
          L = R.line,
          W = g.world;
        g.audio.music('explore');
        const on = (s: number, r: number, yaw = 0) => {
          const p = L.at(s, r);
          return { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + yaw };
        };
        R.riders[0].v.setAi(null);
        /* she stands beside it */ const s = R.start - 15.5;
        const me = on(s, 3.4, 0.4);
        P.teleport(me.x, me.z, me.yaw, me.y);
        const k = m.person('kaka', 'elder_man', K, on(s + 1.6, 4.6, Math.PI)),
          n = m.person('nil', 'woman_b', G, on(s + 0.4, 1.4, Math.PI / 2));
        face(m, k);
        face(m, n);
        const ck = two(
            m,
            () => P.position,
            () => k.position,
          ),
          cn = two(
            m,
            () => P.position,
            () => n.position,
          );
        const up = (d: number, r: number, h: number): [number, number, number] => {
          const p = L.at(R.start + d, r);
          return [p.x, W.heightAt(p.x, p.z) + h, p.z];
        };
        await m.scene([
          {
            cam: { from: up(46, 9, 9), to: up(34, 7, 6.2), look: up(-14, -8, 6), lookTo: up(-14, -4, 3.5), fov: 46, dur: 7, ease: 'inout' },
            who: B + ' (loudspeaker)',
            text: 'Welcome to the Valley Race! Six motorbikes, one lap! Can you hear me at the back?',
            dari: 'به مسابقه دره خوش آمدید! شش موترسایکل، یک دور! نفرهای پشت سر، صدایم را می‌شنوید؟',
            secs: 5.4,
            do: () => {
              R.loud = g.time + 5;
              g.audio.play('cheer', { pos: R.crowd[0].position, vol: 0.8 });
            },
          },
          {
            cam: () => {
              turn(m, k.position);
              return ck.b();
            },
            who: K,
            text: 'The first prize is four new tyres, and my pickup needs them. Please win, my boy!',
            dari: 'جایزه اول چهار تایر نو است، و پیکپ مه تایر کار دارد. اول شو، بچیم!',
            do: () => {
              face(m, k);
              void k.play('talk_a', { loop: true });
            },
          },
          { cam: ck.a, who: N, text: 'And if I come second?', dari: 'اگر دوم شدم؟' },
          { cam: ck.b, who: K, text: 'Then we only get two.', dari: 'باز فقط دو تایر می‌گیریم.' },
          {
            cam: () => {
              turn(m, n.position);
              return cn.b();
            },
            who: G,
            text: 'So the red motorbike is yours. I overtake you on the road all the time.',
            dari: 'پس موترسایکل سرخ از تو است. سر سرک همیشه مه از تو تیزتر استم.',
            do: () => {
              void k.play(null);
              face(m, n);
              void n.play('talk_b', { loop: true });
            },
          },
          { cam: cn.a, who: N, text: 'Not today!', dari: 'امروز نی!' },
          {
            cam: cn.b,
            who: G,
            text: "I'm Nilofar. My father runs the workshop by the bridge. If your motorbike breaks down today, he can fix it.",
            dari: 'مه نیلوفر استم. ورکشاپ پهلوی پل از پدرم است. اگر امروز موترسایکلت شکست، او جورش کرده می‌تواند.',
          },
          {
            cam: cn.both,
            who: B + ' (loudspeaker)',
            text: 'Ride through every gate! If you miss one, go back!',
            dari: 'از هر دروازه تیر شوید! هر کس یکی را ماند، باید پس بیاید!',
            do: () => {
              void n.play(null);
              R.loud = g.time + 4;
            },
          },
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.35));
      },
    },
    {
      id: 'race',
      back: async (m) => {
        if (!m.data.race) await build(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          R = m.data.race as Race,
          L = R.line,
          my = bike(m),
          W = g.world;
        for (const id of ['nil']) {
          m.people.get(id)?.remove();
          m.people.delete(id);
        }
        if (!m.people.has('kaka')) {
          const p = L.at(R.start - 13.9, 4.6);
          m.person('kaka', 'elder_man', K, { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + Math.PI / 2 });
        }
        m.people.get('kaka')!.faceTo(my.position);
        R.riders.forEach((r, i) => {
          const p = grid(R, i);
          (r.v as Body).place(p.x, p.z, p.yaw);
          r.v.setAi({ mode: 'park' });
        });
        const q = grid(R, 5);
        (my as Body).place(q.x, q.z, q.yaw);
        P.camera.release();
        g.ui.letterbox(false);
        g.ui.hud(true);
        seat(m);
        P.setControl(false);
        carWatch(m, my, ['The motorbike is wrecked. You cannot finish the race.', 'موترسایکل شکست. مسابقه را خلاص کرده نمی‌توانی.']);
        g.audio.music('tense');
        await m.wait(0.4);
        void g.ui.fade(0, 0.5);
        m.goal(
          ['Finish in the top three', 'جزو سه نفر اول شو'],
          ['Ride through every gate. Brake before the bend, not in it.', 'از هر دروازه تیر شو. پیش از گولایی برک بگیر، نی در گولایی.'],
        );
        const lap = new Lap(R, my.position),
          n = R.gates.length,
          goal = () => lap.goal;
        let place = 6,
          on = true;
        const show = () =>
          g.ui.meter(
            [
              `${PLACE[place - 1]} of 6 · gate ${Math.min(lap.next + 1, n)} of ${n}`,
              `نفر ${digits(place)} از ۶ · دروازه ${digits(Math.min(lap.next + 1, n))} از ${digits(n)}`,
            ],
            Math.max(0, lap.at - R.start),
            R.end - R.start,
          );
        show();
        const mark = () =>
          g.ui.mark({
            id: 'goal',
            pos: vec({ x: goal().x, y: W.heightAt(goal().x, goal().z), z: goal().z }),
            kind: 'objective',
            beam: true,
            label: lap.last ? ['Finish', 'پایان'] : undefined,
          });
        m.after(() => {
          g.ui.unmark('goal');
          g.ui.meter(null);
        }, true);
        mark();
        for (const r of R.riders) {
          g.ui.mark({ id: 'r-' + r.id, pos: () => r.v.position, kind: 'place', map: true });
          m.after(() => g.ui.unmark('r-' + r.id), true);
        }
        await m.wait(1.1);
        call(m, 'Three! Two! One!', 'سه! دو! یک!');
        for (const c of ['3', '2', '1']) {
          g.ui.count(c);
          g.audio.play('ui_click', { vol: 0.9, rate: 0.7 });
          await m.wait(1);
        }
        g.ui.count('Boro!', 1.2);
        g.audio.play('whistle', { vol: 0.9 });
        g.audio.play('cheer', { pos: R.crowd[3].position });
        g.audio.music('chase');
        P.setControl(true);
        let t = 0,
          quiet = 5,
          seconds = 0;
        const home: string[] = [],
          was = new Map<string, boolean>(),
          once = new Set<string>();
        const say = (id: string, f: () => void, gap = 6) => {
          if (once.has(id) || quiet > 0) return;
          once.add(id);
          quiet = gap;
          f();
        };
        for (const r of R.riders) was.set(r.id, true);
        off(m, R.riders);
        m.on('vehicle:exit', (e) => {
          if (!m.over && !home.length && e.v === my && Math.abs(my.speed) > 3) {
            quiet = 0;
            say('fall' + seconds, () => call(m, ...FALLS[seconds++ % 3]));
          }
        });
        await m.until((dt) => {
          t += dt;
          quiet -= dt;
          const p = (P.vehicle ?? P).position,
            seated = P.vehicle === my;
          if (seated !== on) {
            on = seated;
            if (on) {
              m.goal(['Finish in the top three', 'جزو سه نفر اول شو'], ['Ride through every gate', 'از هر دروازه تیر شو']);
              mark();
            } else {
              m.goal(['Get back on the motorbike', 'پس بر موترسایکل سوار شو'], ['Press E next to it', 'پهلویش {E} را بزن']);
              g.ui.mark({ id: 'goal', pos: () => my.position, kind: 'objective' });
            }
          }
          const did = lap.step(p);
          if (did === 'home' || did === 'gate') g.audio.play('ui_objective', { vol: 0.5 });
          if (did === 'home') return true;
          if (did === 'gate' && on) mark();
          if (did === 'missed') {
            g.ui.toast(['Gate missed', 'یک دروازه ماند'], ['Go back and ride through it.', 'پس برو و از آن تیر شو.']);
            call(m, 'You missed a gate! Go back!', 'یک دروازه ماند! پس برو!');
          }
          const share = lap.share,
            mineS = lap.sure;
          for (const r of R.riders) {
            if (r.flat) continue;
            pace(r, R, mineS, share, Math.min(3, tries) * 0.05);
            const q = r.v.position,
              fs = (r.s - R.start) / (R.end - R.start);
            if (r.id === 'karim' && fs > 0.5 && (Math.abs(r.s - mineS) < 90 || fs > 0.62)) {
              r.ai.race.lane = 3.3;
              r.ai.speed = Math.max(0, (m.data.flat = (m.data.flat ?? 13) - 5 * dt));
              if (!once.has('hiss')) {
                once.add('hiss');
                g.audio.play('dust_hiss', { pos: q, vol: 1 });
              }
              if (r.ai.speed <= 0.2) {
                r.flat = true;
                r.v.setAi({ mode: 'park' });
                g.ui.unmark('r-karim');
                quiet = Math.min(quiet, 0.5);
              }
            }
            if (r.s > R.end && !home.includes(r.id)) {
              home.push(r.id);
              if (home.length >= 3) {
                tries++;
                m.fail([
                  'Three riders finished before you. Brake before the bend, not in it.',
                  'سه نفر پیش از تو رسیدند. پیش از گولایی برک بگیر، نی در گولایی.',
                ]);
                return false;
              }
              call(m, `${r.name} has finished!`, `${NAMES[r.id]} به پایان رسید!`);
            }
            const ahead = r.s > mineS;
            if (ahead !== was.get(r.id) && Math.abs(r.s - mineS) > 4) {
              was.set(r.id, ahead);
              if (r.id === 'nilofar') {
                if (ahead) {
                  r.v.horn();
                  say('nil+' + (seconds & 1), () => m.chat([[G, "Hello! I'm faster than you!", 'سلام! مه از تو تیزتر استم!']]));
                } else
                  say('nil-', () =>
                    m.chat([
                      [N, "Now I'm faster than you!", 'حالا مه از تو تیزتر استم!'],
                      [G, "Just wait, it's a long way to the finish!", 'صبر کن، راه هنوز دراز است!'],
                    ]),
                  );
              } else if (!ahead) say('past-' + r.id, () => call(m, `Jan Mohsen has passed ${r.name}!`, `جان محسن از ${NAMES[r.id]} تیر شد!`));
            }
          }
          place = 1 + home.length + R.riders.filter((r) => !r.flat && !home.includes(r.id) && r.s > mineS).length;
          show();
          if (R.riders[1].flat) say('flat', () => call(m, "Karim has stopped! He's got a flat tyre!", 'کریم ایستاد شد! تایرش پنچر است!'));
          if (t > 22) say('dust', () => call(m, "I can see you from the roof! You're making a lot of dust!", 'از بام می‌بینمت! بسیار خاک‌باد می‌کنی!'));
          if (share > 0.47) say('bazaar', () => m.chat([['Baker', "Slow down! You're getting dust on my bread!", 'آهسته! نانم را خاک‌پر می‌کنی!']]));
          if (share > 0.68) say('bridge', () => call(m, "Now the west bridge! Careful, it's narrow!", 'حالا پل غربی! احتیاط، تنگ است!'));
          if (share > 0.88) say('last', () => call(m, 'I can see the leaders! The finish is close!', 'نفرهای اول را می‌بینم! پایان نزدیک است!'));
          return false;
        });
        tries = 0;
        place = 1 + home.length;
        m.data.place = m.data.gone = place;
        /* kept with the checkpoint */ m.data.pay = PRIZE[place - 1];
        g.ui.unmark('goal');
        g.ui.meter(null);
        m.goal(null);
        g.ui.hush();
        g.ui.count(['First!', 'Second!', 'Third!'][place - 1], 2);
        g.audio.play('cheer', { vol: 1 });
        g.audio.play('clap', { vol: 0.8 });
        g.audio.music(null);
        for (const c of R.crowd) void c.play('cheer', { loop: true });
        await m.wait(2.6);
      },
    },
    {
      id: 'prize',
      back: async (m) => {
        await build(m);
        m.data.place = Math.max(1, Math.min(3, m.data.from ?? 3));
        m.data.pay = PRIZE[m.data.place - 1];
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          R = m.data.race as Race,
          L = R.line,
          W = g.world,
          place = m.data.place as number;
        await m.guard(g.ui.fade(1, 0.5));
        g.ui.hush();
        if (P.vehicle) g.vehicles.exit();
        const on = (s: number, r: number, yaw = 0) => {
          const p = L.at(s, r);
          return { x: p.x, z: p.z, y: W.floorAt(p.x, p.z), yaw: p.yaw + yaw };
        };
        /* they stand where they started; everybody's motorbike in a row behind them */ const s = R.start - 4;
        R.riders.forEach((r, i) => {
          const p = on(s - 6 - i * 1.5, i & 1 ? 2.6 : 1.2);
          (r.v as Body).place(p.x, p.z, p.yaw + 0.5);
          r.v.setAi(null);
        });
        const b = on(s - 1, 3.2);
        (bike(m) as Body).place(b.x, b.z, b.yaw + 2.2);
        const me = on(s, 0.6, Math.PI / 2);
        P.teleport(me.x, me.z, me.yaw, me.y);
        const k = m.person('kaka', 'elder_man', K, on(s + 1.5, -0.7)),
          n = m.person('nil', 'woman_b', G, on(s - 1, -1));
        face(m, k);
        face(m, n);
        const cn = two(
            m,
            () => P.position,
            () => n.position,
          ),
          ck = two(
            m,
            () => P.position,
            () => k.position,
          );
        const ring = raise(P, phone());
        m.after(() => ring.end());
        g.audio.music('explore');
        await m.wait(0.5);
        void g.ui.fade(0, 0.5);
        const won: { cam: () => ReturnType<typeof cn.a>; who: string; text: string; dari?: string; do?: () => void }[] =
          place === 1
            ? [
                { cam: cn.b, who: G, text: "You won. I didn't think anybody was faster than me.", dari: 'تو بردی. فکر نمی‌کردم کسی از مه تیزتر باشد.' },
                { cam: cn.a, who: N, text: 'You were very fast too, Nilofar.', dari: 'تو هم بسیار تیز بودی، نیلوفر.' },
                { cam: cn.b, who: G, text: "Next year I'll beat you.", dari: 'سال دیگر مه از تو می‌برم.' },
                { cam: ck.b, who: K, text: 'Four new tyres! Thank you, my boy!', dari: 'چهار تایر نو! تشکر، بچیم!' },
              ]
            : place === 2
              ? [
                  { cam: cn.b, who: G, text: 'Second place. Well done.', dari: 'دوم شدی. شاباش.' },
                  { cam: cn.a, who: N, text: "Next year I'll win.", dari: 'سال دیگر مه می‌برم.' },
                  { cam: ck.b, who: K, text: 'Second prize is two tyres. So half my pickup is new.', dari: 'جایزه دوم دو تایر است. پس نیم موترم نو می‌شود.' },
                ]
              : [
                  { cam: cn.b, who: G, text: 'Third place. You were quite fast, between the bends.', dari: 'سوم شدی. در راه راست تیز بودی.' },
                  { cam: cn.a, who: N, text: 'I was looking at the view.', dari: 'منظره را سیل می‌کردم.' },
                  {
                    cam: ck.b,
                    who: K,
                    text: 'Third prize is one tyre. One! What am I supposed to do with one tyre?',
                    dari: 'جایزه سوم یک تایر است. یک تایر را چی کنم؟',
                  },
                ];
        await m.scene([
          {
            ...won[0],
            do: () => {
              turn(m, n.position);
              face(m, n);
              void n.play('talk_a', { loop: true });
            },
          },
          ...won.slice(1, -1),
          {
            ...won[won.length - 1],
            do: () => {
              void n.play(null);
              turn(m, k.position);
              face(m, k);
              void k.play('talk_b', { loop: true });
            },
          },
          {
            cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2, h: 1.6, look: 1.5, fov: 36 }),
            secs: 2,
            do: () => {
              void k.play(null);
              g.audio.music(null);
              rings(m, ring).do!();
            },
          },
          { who: Z + ' (phone)', text: "Jan Mohsen, it's Zahra. What is that noise?", dari: 'جان محسن، مه زهرا استم. این چی غالمغال است؟' },
          { who: N, text: "A race, Ustad. What's the matter?", dari: 'مسابقه است، استاد. خیریت است؟' },
          {
            cam: () => m.shot(() => P.position, P.yaw, { az: 0.45, d: 1.7, h: 1.62, look: 1.54, fov: 32, push: 0.2 }),
            who: Z + ' (phone)',
            text: 'Today I cleaned the painted hand that you took back from Dalal. One side was cut straight, on purpose.',
            dari: 'امروز همان دست نقاشی را که از دلال پس گرفتی پاک کردم. یک طرفش را قصداً راست بریده‌اند.',
            secs: 6.2,
          },
          {
            who: Z + ' (phone)',
            text: 'So there must be a second piece: another painted hand that fits beside it. Come to my office. We have to find it!',
            dari: 'پس باید یک توته دیگر باشد: یک دست دیگر که پهلویش جور بیاید. به دفترم بیا، باید پیدایش کنیم!',
            secs: 5.6,
          },
          { secs: 1.6 },
        ]);
        ring.down();
      },
    },
  ],
};
