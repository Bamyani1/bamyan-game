import * as THREE from 'three';
import type { CameraShot, Npc, NpcModel, V3, Vehicle } from '../core/types';
import { SOLID } from '../core/physics';
import { lamp, onRoad, outside, phone, raise, relic, sack, spot, vec, via } from './kit';
import { item } from './life/things';
import { digits, type Pair } from '../core/read';
import type { Beat, Mission, Run, Said } from './run';
export const N = 'Jan Mohsen',
  K = 'Kaka Qurban',
  Z = 'Ustad Zahra',
  B = 'Basir',
  D = 'Dalal';
export const kaka = (m: Run, w: string, anim?: string, dx = 0, dz = 0) => m.person('kaka', 'elder_man', K, w, { anim, dx, dz });
/** Two people talking: cuts between them. */
export const two = (m: Run, a: () => V3, b: () => V3, sit = false, /** both of them from the other side: where a window stands in between */ round = false) => {
  const h = sit ? 1.0 : 1.62,
    l = sit ? 0.85 : 1.48;
  const over = (p: V3, q: V3, s: number) => {
    const yaw = Math.atan2(q.x - p.x, q.z - p.z);
    return m.shot(p, yaw, {
      az: 0.42 * s,
      d: 1.75,
      h,
      look: sit ? 0.62 /* the face above the words, not behind them */ : l,
      fov: 36,
      to: 0.05 * s,
      push: 0.12,
    });
  };
  return {
    a: () => over(a(), b(), 1),
    b: () => over(b(), a(), -1),
    both: () => {
      const p = a(),
        q = b(),
        c = p.clone().lerp(q, 0.5),
        k = round ? -1 : 1;
      return m.shot(c, Math.atan2(q.x - p.x, q.z - p.z) + (k * Math.PI) / 2, {
        az: 0.25 * k,
        to: 0.06 * k,
        d: Math.max(3.6, p.distanceTo(q) * 1.35),
        h: h + 0.35,
        look: l - 0.15,
        fov: 42,
        push: 0.35,
      });
    },
  };
};
/** Under a roof by day: a soft light between two who talk, and an eye that has got used to the shade. Ends with the step. */
export const shade = (m: Run, a: V3, b: V3, up = 2.2, lift = 1.3) => {
  const g = m.g;
  g.engine.lift = lift;
  g.world.glow = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + up, z: (a.z + b.z) / 2 };
  m.after(() => {
    g.engine.lift = 1;
    g.world.glow = null;
  }, true);
};
export const face = (m: Run, n: Npc) => {
  const p = m.g.player;
  n.faceTo(p.position);
};
/** On a cut: Jan Mohsen stands `gap` metres away from someone, where the way is free, so that he does not hide them. */
export const apart = (m: Run, n: Npc, gap: number) => {
  const g = m.g,
    p = g.player.position,
    q = n.position,
    a0 = Math.atan2(p.x - q.x, p.z - q.z),
    eyes = [0.5, 0.85, 1.2] /* also what is lower than the eyes: a broken wall */
      .map((h) => vec({ x: q.x, y: q.y + h, z: q.z }));
  for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
    const a = a0 + t,
      d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
      x = q.x + d.x * gap,
      z = q.z + d.z * gap,
      y = g.world.floorAt(x, z, q.y + 1);
    if (Math.abs(y - q.y) > 0.7 || eyes.some((e) => g.physics.raycast(e, d, gap + 0.5, SOLID))) continue;
    g.player.teleport(x, z, a + Math.PI, y);
    break;
  }
  n.faceTo(g.player.position);
  n.yaw = Math.atan2(g.player.position.x - q.x, g.player.position.z - q.z);
};
/** A close picture of someone, from a side where no wall stands between him and the camera. */
const seen = (m: Run, n: Npc, o: NonNullable<Parameters<Run['shot']>[2]> & { az: number }) => {
  const q = n.position,
    eye = vec({ x: q.x, y: q.y + 1.3, z: q.z });
  for (const az of [o.az, -o.az, 0.05, 1.1, -1.1]) {
    const s = m.shot(q, n.yaw, { ...o, az }),
      d = new THREE.Vector3(...s.from).sub(eye),
      l = d.length();
    if (!m.g.physics.raycast(eye, d.normalize(), l + 0.3, SOLID)) return s;
  }
  return m.shot(q, n.yaw, o);
};
/** His telephone rings, and he takes it to his ear: nobody speaks out of nowhere. */
export const rings = (m: Run, call?: { up(secs?: number): void }): Beat => ({
  secs: 2,
  do: () => {
    m.g.audio.play('line_ring', { vol: 0.45 });
    call?.up(1e9);
  },
});
export const turn = (m: Run, to: V3) => {
  const p = m.g.player;
  const y = Math.atan2(to.x - p.position.x, to.z - p.position.z);
  p.teleport(p.position.x, p.position.z, y, p.position.y);
};

/* 1 */
/** The start of the first morning: at home, his motorbike beside the house and turned the way he will ride. */
const yard = (m: Run) => {
  m.put('home');
  const p = spot(m.g, 'home_bike'),
    t = spot(m.g, 'teahouse_door');
  m.car(
    'bike',
    'motorbike',
    {
      ...p,
      yaw: aim(
        via(m.g, [
          [p.x, p.z],
          [t.x, t.z],
        ]),
        p.yaw,
      ),
    },
    { keep: true },
  );
};
const chai: Mission = {
  id: 'chai',
  title: 'Green Tea',
  dari: 'چای سبز',
  sub: ['Kaka Qurban has made tea. He also has a job for you.', 'کاکا قربان چای دم کرده. یک کار هم برت دارد.'],
  at: 'home',
  hour: 7.1,
  traffic: 0.45,
  ambient: 0.6,
  heat: false,
  next: undefined,
  pay: 0,
  steps: [
    {
      id: 'wake',
      back: yard,
      enter: async (m) => {
        const h = spot(m.g, 'home'),
          p = () => m.g.player.position;
        m.g.audio.music('explore');
        const call = raise(m.g.player, phone());
        m.after(() => call.end());
        const w = m.g.world,
          far = (x: number, z: number, up: number): [number, number, number] => [x, w.heightAt(x, z) + up, z];
        await m.scene([
          {
            cam: { from: far(-700, -470, 26), to: far(-730, -480, 24), look: far(-1004, -700, 30), fov: 40, dur: 6, ease: 'linear' },
            who: N,
            text: 'My name is Jan Mohsen. This is Bamyan, a valley in the mountains of Afghanistan.',
            dari: 'نام مه جان محسن است. اینجا بامیان است، دره‌ای در کوه‌های افغانستان.',
            secs: 5.2,
          },
          { cam: () => m.shot(p, h.yaw, { az: 0.6, d: 4.2, h: 1.9, fov: 40 }), ...rings(m, call) },
          { who: K + ' (phone)', text: 'Jan Mohsen! It is your uncle! Are you still asleep?', dari: 'جان محسن! مه استم، کاکایت! هنوز خواب استی؟' },
          {
            who: N,
            text: 'No, Kaka. I am already outside.',
            dari: 'نی کاکا، بیرون استم.',
            cam: () => m.shot(p, h.yaw, { az: 0.3, d: 1.7, h: 1.6, look: 1.5, fov: 36 }),
          },
          {
            who: K + ' (phone)',
            text: 'Then take your motorbike and come to my tea house. I have work for you.',
            dari: 'پس موترسایکلت را بگیر و به چایخانه مه بیا. برت کار دارم.',
          },
        ]);
        call.down();
      },
    },
    {
      id: 'walk',
      back: yard,
      enter: async (m) => {
        m.g.audio.music('explore');
        const P = m.g.player,
          a = P.position.clone();
        m.teach('walk', ['{W}{A}{S}{D} to walk, {Mouse} to look around', '{W}{A}{S}{D} راه رفتن، {Mouse} سیل کردن'], {
          done: () => P.position.distanceTo(a) > 3,
        });
        m.teach('run', ['Hold {Shift} to run', '{Shift} را بگیر و بدو']);
        await m.reach(
          ['Walk to the motorbike', 'طرف موترسایکل برو'],
          ['It stands beside your house', 'پهلوی خانه‌ات ایستاد است'],
          () => m.cars.get('bike')!.position,
          {
            r: 4,
            label: ['Motorbike', 'موترسایکل'],
            nudge: [K + ' (phone)', 'Go to the yellow light. Your motorbike stands under it.', 'طرف روشنی زرد برو. موترسایکلت زیرش ایستاد است.'],
          },
        );
      },
    },
    {
      id: 'ride',
      enter: (m) =>
        m.ride(['Get on the motorbike', 'بر موترسایکل سوار شو'], ['Stand next to it and press E', 'پهلویش ایستاد شو و {E} را بزن'], m.cars.get('bike')!, [
          'Motorbike',
          'موترسایکل',
        ]),
    },
    {
      id: 'road',
      back: async (m) => {
        m.g.audio.music('explore');
        if (!m.cars.has('bike')) {
          const r = onRoad(m.g, spot(m.g, 'home').x, spot(m.g, 'home').z, 7),
            t = spot(m.g, 'teahouse_door');
          r.yaw = aim(
            via(m.g, [
              [r.x, r.z],
              [t.x, t.z],
            ]),
            r.yaw,
          );
          m.put(r);
          m.g.vehicles.enter(m.car('bike', 'motorbike', r, { keep: true }));
        }
      },
      enter: async (m) => {
        const bike = m.cars.get('bike')!;
        carWatch(m, bike, ['The motorbike is wrecked. Ride more carefully.', 'موترسایکل شکست. به احتیاط‌تر بران.']);
        m.chat([
          [
            K + ' (phone)',
            'Follow the line on your map to the tea house. And ride slowly, the road is bad.',
            'از روی خط نقشه‌ات تا چایخانه بیا. آهسته بیا، سرک خراب است.',
          ],
        ]);
        let s = 0,
          tip = 0,
          told = false;
        m.each((dt) => {
          if (m.g.player.vehicle) s += dt;
          if (!told && s > 9) {
            told = true;
            m.chat([
              [
                N,
                'Fourteen hundred years ago, people carved two giant statues here: Salsal, the big one, and Shahmama.',
                'هزار و چارصد سال پیش مردم اینجا دو پیکره کلان تراشیدند: صلصال، کلانش، و شهمامه.',
              ],
              [
                N,
                'The statues were destroyed in a war. Only two empty niches in the rock are left. I grew up below them.',
                'پیکره‌ها در جنگ ویران شد. تنها دو طاق خالی در صخره مانده. مه زیر همین طاق‌ها کلان شده‌ام.',
              ],
            ]);
          }
          /* no driving tips beside the bike */ if (!tip && s > 38) {
            tip = 1;
            m.chat([
              [N, 'Kaka, why are you shouting?', 'کاکا، چرا چیغ می‌زنی؟'],
              [K + ' (phone)', 'So that you hear me. You are far away!', 'که صدایم را بشنوی. تو دور استی!'],
            ]);
          }
        });
        const at = (a: number, b: number) => ({ when: () => !!m.g.player.vehicle && s > a && s < b });
        m.teach('go', ['{W} to go, {S} to brake', '{W} رفتن، {S} برک'], { when: at(0, 1e9).when, done: () => (m.g.player.vehicle?.speed ?? 0) > 5 });
        m.teach('horn', ['{H} is the horn. People here use it to say hello', '{H} هارن است. مردم اینجا با هارن سلام می‌دهند'], at(34, 46));
        m.teach('view', ['{V} changes the view, {M} opens the map', '{V} دید را بدل می‌کند، {M} نقشه را باز می‌کند'], at(56, 68));
        await m.reach(
          ['Ride to the tea house', 'به چایخانه برو'],
          ['Follow the yellow arrows on the road', 'از پشت نشان‌های زرد سر سرک برو'],
          'teahouse_door',
          {
            r: 13,
            stop: true,
            car: bike,
            carName: ['on the motorbike', 'به موترسایکل'],
            label: ['Tea house', 'چایخانه'],
            nudge: [
              K + ' (phone)',
              'Where are you? Follow the yellow arrows on the road. They lead to my tea house.',
              'کجا استی؟ از پشت نشان‌های زرد سر سرک بیا. تا چایخانه مه می‌رسد.',
            ],
          },
        );
      },
    },
    {
      id: 'tea',
      back: (m) => {
        m.g.audio.music('explore');
        if (!m.cars.has('bike')) {
          const t = spot(m.g, 'teahouse_door');
          m.put(t);
          m.car('bike', 'motorbike', { ...onRoad(m.g, t.x, t.z, 4) }, { keep: true });
        }
      },
      enter: async (m) => {
        const s = spot(m.g, 'tea_seat_uncle');
        const k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' });
        await m.leave(['Get off the motorbike', 'از موترسایکل پایین شو']);
        await m.use(
          ['Sit down with Kaka Qurban', 'پیش کاکا قربان بشین'],
          ['He sits in front of the tea house', 'پیش روی چایخانه نشسته است'],
          'tea_seat_player',
          ['Sit down for tea', 'برای چای بشین'],
          4.5,
          'tea_seat_player',
          { name: [K, 'کاکا قربان'], nudge: [K, 'Jan Mohsen! Here I am. Come and sit beside me.', 'جان محسن! مه اینجا استم. بیا پهلویم بشین.'] },
        );
        const me = spot(m.g, 'tea_seat_player'),
          P = m.g.player;
        await m.guard(m.g.ui.fade(1, 0.35));
        P.teleport(me.x, me.z, Math.atan2(s.x - me.x, s.z - me.z), me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null), true);
        void k.play('sit_ground', { loop: true });
        k.faceTo(P.position);
        void m.g.ui.fade(0, 0.5);
        const c = two(
          m,
          () => vec(me),
          () => vec(s),
          true,
          true,
        );
        shade(m, vec(me), vec(s));
        const mine = raise(P, item('tea'), true),
          his = raise(k, item('tea'), true);
        m.after(() => {
          mine.end();
          his.end();
        }, true);
        const sip = () => {
          mine.up(1.5);
          m.g.audio.play('sip', { vol: 0.9 });
        };
        await m.scene([
          {
            cam: c.both,
            who: K,
            text: 'Sit, sit. Green tea with cardamom, just as your grandmother made it.',
            dari: 'بشین، بشین. چای سبز با هیل، همان رقم که مادرکلانت دم می‌کرد.',
            do: sip,
          },
          { cam: c.a, who: N, text: 'Thank you, Kaka jan. So, what is the work?', dari: 'تشکر، کاکا جان. خو، کار چیست؟' },
          { cam: c.b, who: K, text: 'First tea, then work!', dari: 'اول چای، باز کار!' },
          { cam: c.a, secs: 2.2, do: sip },
          {
            cam: c.b,
            who: K,
            text: 'All right. My potatoes are in sacks on the field, and my pickup stands beside them.',
            dari: 'خو، باشد. کچالوهایم در بوجی سر زمین است، و پیکپم هم پهلویش ایستاد است.',
          },
          {
            who: K,
            text: 'They must go to the bazaar today. Haji Murad buys them there, for the people in Kabul.',
            dari: 'امروز باید به بازار برسد. حاجی مراد آنجا می‌خرد، برای مردم کابل.',
          },
          { cam: c.a, who: N, text: 'And you want me to load them and drive them there.', dari: 'و می‌خواهی که مه بار کنم و ببرم.' },
          {
            cam: c.both,
            who: K,
            text: 'Yes. You are young and strong, and you drive better than I do.',
            dari: 'بلی. تو جوان و قوی استی، و از مه کرده خوب‌تر موتر می‌رانی.',
          },
          {
            cam: c.b,
            who: K,
            text: 'I will go ahead to the field and wait for you there. You come on the motorbike.',
            dari: 'مه پیش می‌روم و سر زمین منتظرت می‌باشم. تو با موترسایکل بیا.',
          },
          { cam: c.b, who: K, text: 'But drink your tea first.', dari: 'مگر اول چایت را بخور.', do: () => m.g.player.heal(100) },
          {
            cam: c.both,
            secs: 2.4,
            do: () => {
              sip();
              his.up(1.5);
            },
          },
        ]);
        await m.guard(m.g.ui.fade(1, 0.35));
        m.put(outside(m.g));
        void m.g.ui.fade(0, 0.6);
      },
    },
  ],
};
/** Ends the mission when its vehicle is wrecked. */
export function carWatch(m: Run, v: Vehicle, why: Pair) {
  m.each(() => {
    if (v.dead || v.health <= 0) m.fail(why);
  });
}

/** Heading of the first stretch of a route, so that cars start the right way round. */
export const aim = (p: [number, number][], yaw: number) => {
  const q = p.find((o) => Math.hypot(o[0] - p[0][0], o[1] - p[0][1]) > 20);
  return q ? Math.atan2(q[0] - p[0][0], q[1] - p[0][1]) : yaw;
};

/* 2 */
/** Sacks in the bed, each with its own place. */
export class Load {
  on: THREE.Object3D[] = [];
  loose: { o: THREE.Object3D; v: V3; spin: V3 }[] = [];
  coming: { o: THREE.Object3D; from: V3; q: THREE.Quaternion; to: V3; q1: THREE.Quaternion; t: number }[] = [];
  cool = 0;
  lost = 0;
  onLose = () => {};
  constructor(
    protected m: Run,
    public car: Vehicle,
  ) {
    m.after(() => {
      for (const o of this.on) o.removeFromParent();
      for (const l of this.loose) l.o.removeFromParent();
    });
    m.each((dt) => this.tick(dt), true);
  }
  add(o: THREE.Object3D) {
    const i = this.on.length,
      r = i % 2,
      k = i >> 1;
    /* out of his hands it goes in over the side */ const near = !!o.parent && o.getWorldPosition(new THREE.Vector3()).distanceTo(this.car.position) < 5;
    if (near) {
      this.car.cargo.updateWorldMatrix(true, false);
      this.car.cargo.attach(o);
    }
    const from = o.position.clone(),
      q = o.quaternion.clone();
    o.removeFromParent();
    this.car.cargo.add(o);
    o.position.set(r ? 0.3 : -0.3, k > 1 ? 0.27 : 0.02, k > 1 ? -0.06 : 0.3 - k * 0.68);
    o.rotation.set(0, (i * 1.7) % 0.35, 0);
    if (near) {
      this.coming.push({ o, from, q, to: o.position.clone(), q1: o.quaternion.clone(), t: 0 });
      o.position.copy(from);
      o.quaternion.copy(q);
    }
    this.on.push(o);
    this.m.g.audio.play('potatoes', { pos: this.car.position, vol: 0.8 });
  }
  drop(power: number) {
    if (this.cool > 0 || !this.on.length) return;
    this.cool = 5;
    this.coming = [];
    const o = this.on.pop()!;
    const g = this.m.g,
      w = o.getWorldPosition(new THREE.Vector3()),
      q = o.getWorldQuaternion(new THREE.Quaternion());
    o.removeFromParent();
    g.scene.add(o);
    o.position.copy(w);
    o.quaternion.copy(q);
    const s = this.car.speed,
      y = this.car.yaw,
      k = Math.random() < 0.5 ? 1 : -1;
    this.loose.push({
      o,
      v: new THREE.Vector3(Math.sin(y) * s * 0.55 + Math.cos(y) * 2.4 * k, 3 + Math.min(2, power), Math.cos(y) * s * 0.55 - Math.sin(y) * 2.4 * k),
      spin: new THREE.Vector3(3 * k, 1, 4),
    });
    this.lost++;
    g.audio.play('sack', { pos: w });
    this.onLose();
  }
  private tick(dt: number) {
    this.cool -= dt;
    for (const c of this.coming) {
      c.t = Math.min(1, c.t + dt / 0.55);
      const u = c.t * c.t * (3 - 2 * c.t);
      c.o.position.lerpVectors(c.from, c.to, u);
      c.o.position.y += 0.22 * Math.sin(Math.PI * u);
      c.o.quaternion.copy(c.q).slerp(c.q1, u);
    }
    if (this.coming.length) this.coming = this.coming.filter((c) => c.t < 1);
    const w = this.m.g.world;
    for (const l of this.loose) {
      if (l.v.lengthSq() < 0.01) continue;
      l.v.y -= 9.8 * dt;
      l.o.position.addScaledVector(l.v, dt);
      l.o.rotation.x += l.spin.x * dt;
      l.o.rotation.z += l.spin.z * dt;
      const f = w.floorAt(l.o.position.x, l.o.position.z, l.o.position.y + 0.5);
      if (l.o.position.y < f + 0.03) {
        l.o.position.y = f + 0.03;
        if (Math.abs(l.v.y) > 2) {
          l.v.y *= -0.22;
          l.v.x *= 0.5;
          l.v.z *= 0.5;
          l.spin.multiplyScalar(0.4);
        } else {
          l.v.set(0, 0, 0);
          l.o.rotation.set(0, l.o.rotation.y, 0);
        }
      }
    }
  }
}
const pickup = (m: Run) => m.cars.get('hilux')!;
const bed = (m: Run) => () => {
  const v = pickup(m);
  return new THREE.Vector3(v.position.x - Math.sin(v.yaw) * 2.9, v.position.y, v.position.z - Math.cos(v.yaw) * 2.9);
};
/** The rear half of the pickup, where a sack goes in over the side or the tailgate: its nearest point. */
const rear = (m: Run) => {
  const o = new THREE.Vector3();
  return () => {
    const v = pickup(m),
      p = m.g.player.position,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      dx = p.x - v.position.x,
      dz = p.z - v.position.z,
      f = Math.max(-2.5, Math.min(-0.5, dx * s + dz * c)),
      l = Math.max(-0.85, Math.min(0.85, dx * c - dz * s));
    return o.set(v.position.x + s * f + c * l, v.position.y, v.position.z + c * f - s * l);
  };
};
const LOST: Pair[] = [
  ['There goes one. The goats will be happy.', 'یکی افتاد. بزها خوش می‌شوند.'],
  ['Another one! Kaka must not hear about this.', 'یکی دیگر! کاکا خبر نشود.'],
  ['Hold on, potatoes, hold on!', 'محکم باشین کچالوها، محکم باشین!'],
];
const SACKS = 6;
export const PAINT = 0xcfcabc; /* Kaka's pickup is the same one in every mission */
const fresh = (m: Run, w: Parameters<Run['car']>[2], n: number) => {
  const v = m.car('hilux', 'hilux', w, { keep: true, health: 100, color: PAINT });
  const L = (m.data.load = new Load(m, v));
  for (let i = 0; i < n; i++) L.add(sack());
  return L as Load;
};
const kachalu: Mission = {
  id: 'kachalu',
  title: 'Potatoes',
  dari: 'کچالو',
  sub: ['Drive six sacks to the bazaar without losing any.', 'شش بوجی را به بازار برسان و هیچ کدام را نینداز.'],
  why: [
    "Kaka's potatoes must be sold in the bazaar today. Load the sacks and bring them there before Haji Murad goes to lunch.",
    'کچالوی کاکا باید امروز در بازار فروخته شود. بوجی‌ها را بار کن و پیش از نان چاشت حاجی مراد برسان.',
  ],
  at: 'potato_field',
  hour: 9.2,
  traffic: 0.35,
  ambient: 0.8,
  heat: false,
  pay: 0,
  paid: ['from Haji Murad, for the potatoes', 'از حاجی مراد، برای کچالو'],
  steps: [
    {
      id: 'load',
      back: (m) => {
        m.put('potato_field');
        fresh(m, 'hilux_spot', 2);
      },
      enter: async (m) => {
        const g = m.g,
          L = m.data.load as Load,
          k = kaka(m, 'potato_field', undefined, 1.6, 1.2);
        m.person('rahim', 'man_b', 'Rahim', 'sack_5', { anim: 'work_dig', dx: 2.5, dz: 2 });
        face(m, k);
        turn(m, k.position);
        const c = two(
          m,
          () => g.player.position,
          () => k.position,
        );
        g.audio.music('explore');
        const four = [1, 2, 3, 4].map((i) => {
          const s = spot(g, 'sack_' + i),
            o = sack();
          o.position.set(s.x, s.y + 0.01, s.z);
          o.rotation.y = i * 1.3;
          g.scene.add(o);
          m.after(() => o.removeFromParent());
          return o;
        });
        await m.scene([
          {
            cam: c.both,
            who: K,
            text: 'Good, you are here. My helper loaded two sacks, but now his back hurts. Please load the other four.',
            dari: 'خوب شد آمدی. شاگردم دو بوجی را بار کرد، مگر حالا کمرش درد می‌کند. چار تای دیگر را تو بار کن.',
            do: () => void k.play('talk_a', { loop: true }),
          },
          { cam: c.a, who: N, text: 'And you, Kaka?', dari: 'و تو، کاکا؟' },
          {
            cam: c.both,
            who: K,
            text: 'I am the boss. The boss does not carry sacks.',
            dari: 'مه صاحب کار استم. صاحب کار بوجی نمی‌برد.',
            do: () => void k.play('talk_b', { loop: true }),
          },
        ]);
        void k.play(null);
        for (let n = 0; n < 4; n++) {
          g.ui.meter([`Sacks in the pickup: ${L.on.length} of ${SACKS}`, `بوجی در پیکپ: ${digits(L.on.length)} از ${digits(SACKS)}`], L.on.length, SACKS);
          let got: THREE.Object3D | null = null;
          const left = four.filter((o) => !L.on.includes(o));
          const help = {
            left: () => left.length,
            nudge: [K, 'The sacks lie beside the pickup. Take one and put it in the back.', 'بوجی‌ها پهلوی پیکپ است. یکی را بگیر و پشت پیکپ بمان.'] as Said,
          };
          m.goal(['Load the potatoes', 'کچالو را بار کن'], ['Pick up a sack with E', 'با {E} یک بوجی را بگیر'], help);
          left.forEach((o, i) => {
            g.interact.add({
              id: 'sack' + i,
              pos: o.position,
              r: 1.9,
              label: ['Pick up the sack', 'بوجی را بگیر'],
              priority: 4,
              enabled: () => !got && !g.player.vehicle,
              run: () => {
                got = o;
              },
            });
            m.after(() => g.interact.remove('sack' + i), true);
            m.mark('sack' + i, o.position);
          });
          let sat = false;
          await m.until(() => {
            const v = !!g.player.vehicle;
            /* one E too many at the bed and he sits at the wheel */ if (v !== sat) {
              sat = v;
              m.goal(
                ['Load the potatoes', 'کچالو را بار کن'],
                v ? ['Press F to get out, there are sacks left', 'با {F} پایین شو، هنوز بوجی مانده'] : ['Pick up a sack with E', 'با {E} یک بوجی را بگیر'],
                help,
              );
            }
            return !!got;
          });
          left.forEach((_, i) => {
            g.interact.remove('sack' + i);
            g.ui.unmark('sack' + i);
          });
          g.audio.play('pickup');
          const o = got as unknown as THREE.Object3D;
          g.player.carry(o);
          m.data.held = o;
          await m.use(
            ['Load the potatoes', 'کچالو را بار کن'],
            ['Carry it to the back of the pickup', 'پشت پیکپ ببرش'],
            bed(m),
            ['Put it in the pickup', 'در پیکپ بمانش'],
            1.6,
            rear(m),
            { name: ['Pickup', 'پیکپ'], way: false },
          );
          g.player.carry(null);
          L.add(o);
          if (n === 1) m.chat([[K, 'Bend your knees, or your back will hurt too!', 'زانوهایت را خم کن، نی کمر تو هم درد می‌گیرد!']]);
        }
        g.ui.meter([`Sacks in the pickup: ${SACKS} of ${SACKS}`, `بوجی در پیکپ: ${digits(SACKS)} از ${digits(SACKS)}`], SACKS, SACKS);
        m.chat([
          [
            K,
            'Now take them to Haji Murad at the depot in the bazaar. He closes in a few minutes, so be quick.',
            'حالا به گدام حاجی مراد در بازار ببرش. چند دقیقه بعد بسته می‌کند، پس زود شو.',
          ],
          [K, 'But do not hit anything, or the sacks fall off. God be with you!', 'مگر به جایی نزنی که بوجی‌ها می‌افتد. خدا همراهت!'],
        ]);
      },
    },
    {
      id: 'drive',
      back: (m) => {
        m.g.audio.music('explore');
        if (!m.cars.has('hilux') || !m.data.load?.on.length) {
          const h = spot(m.g, 'hilux_spot'),
            r = onRoad(m.g, h.x, h.z, 5);
          m.put(r);
          fresh(m, r, SACKS);
          m.g.vehicles.enter(pickup(m));
        }
      },
      enter: async (m) => {
        const g = m.g,
          L = m.data.load as Load,
          v = pickup(m);
        await m.ride(['Get in the pickup', 'در پیکپ بالا شو'], ['Press E next to the door', 'پهلوی دروازه {E} را بزن'], v);
        let left = 240;
        const show = () => g.ui.meter([`Sacks: ${L.on.length} of ${SACKS}`, `بوجی: ${digits(L.on.length)} از ${digits(SACKS)}`], L.on.length, SACKS);
        show();
        g.ui.timer(left);
        m.after(() => {
          g.ui.timer(null);
          g.ui.meter(null);
        }, true);
        carWatch(m, v, ['The pickup is wrecked. Kaka will not be happy.', 'پیکپ شکست. کاکا خوش نمی‌شود.']);
        L.onLose = () => {
          show();
          if (!L.on.length) m.fail(['More potatoes on the road than in the pickup.', 'کچالو سر سرک زیادتر است تا در پیکپ.']);
          else m.g.ui.remark(N, LOST[(L.lost - 1) % 3]);
        };
        let own = 0;
        /* own speed just before a knock: being bumped while standing costs nothing */ m.on('vehicle:crash', (e) => {
          if (!m.over && e.v === v && e.power > 6.5 && own > 4) L.drop(e.power);
        });
        let air = 0,
          vy = 0,
          py = v.position.y;
        m.each((dt) => {
          own = Math.max(Math.abs(v.speed), own - 12 * dt);
          left -= dt;
          g.ui.timer(left);
          if (left <= 0) m.fail(['Too late. Haji Murad closed his book and went to lunch.', 'ناوقت رسیدی. حاجی مراد کتابش را بسته کرد و نان چاشت رفت.']);
          const y = (v.position.y - py) / Math.max(dt, 1e-3);
          py = v.position.y;
          if (y - vy > 5.5 && air > 0.3) L.drop(0.5);
          air = y < -2.5 ? air + dt : 0;
          vy = y;
        });
        const half = m.g.time;
        let said = false,
          rung = false;
        m.each(() => {
          if (!rung && m.g.time - half > 28.2) {
            rung = true;
            g.audio.play('line_ring', { vol: 0.4 });
          }
          if (!said && m.g.time - half > 30) {
            said = true;
            m.chat([
              [K + ' (phone)', 'How are my potatoes?', 'کچالوهایم چطور است؟'],
              [N, "Don't worry, Kaka. I am driving carefully.", 'غم نخور، کاکا. به احتیاط می‌رانم.'],
            ]);
          }
        });
        await m.reach(['Deliver the potatoes to the depot', 'کچالو را به گدام برسان'], ['Hard knocks throw sacks off', 'تکان سخت بوجی را می‌اندازد'], 'depot', {
          r: 10,
          stop: true,
          car: v,
          carName: ['in the pickup', 'به پیکپ'],
          label: ['Depot', 'گدام'],
          nudge: [
            K + ' (phone)',
            'Follow the yellow arrows to the bazaar. Haji Murad is waiting at the depot.',
            'از پشت نشان‌های زرد به بازار برو. حاجی مراد در گدام منتظر است.',
          ],
        });
        m.data.saved = L.on.length;
        m.data.left = left;
      },
    },
    {
      id: 'pay',
      enter: async (m) => {
        const g = m.g,
          d = spot(g, 'depot'),
          n = m.data.saved as number,
          v = pickup(m);
        await m.guard(g.ui.fade(1, 0.4));
        if (g.player.vehicle) g.vehicles.exit();
        const h = m.person('murad', 'man_b', 'Haji Murad', d);
        const r = onRoad(g, d.x, d.z),
          o = Math.atan2(r.x - d.x, r.z - d.z),
          px = d.x + Math.sin(o) * 1.9,
          pz = d.z + Math.cos(o) * 1.9;
        await m.wait(0.3);
        g.player.teleport(px, pz, o + Math.PI);
        h.faceTo(g.player.position);
        h.yaw = o;
        {
          const side = -9,
            vx = px + Math.cos(o) * side,
            vz = pz - Math.sin(o) * side;
          v.body.setTranslation({ x: vx, y: g.world.floorAt(vx, vz, d.y + 1.5) + 0.7, z: vz }, true);
          v.body.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.yaw), true);
          v.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        }
        void g.ui.fade(0, 0.5);
        const c = two(
          m,
          () => g.player.position,
          () => h.position,
        );
        const call = raise(g.player, phone());
        m.after(() => call.end());
        const pay = 200 * n + (m.data.left > 40 ? 200 : 0);
        await m.scene([
          {
            cam: c.both,
            who: 'Haji Murad',
            text:
              n === SACKS
                ? 'Six sacks. All six! Are you really from the family of Qurban?'
                : `I ordered six sacks. I count ${['none', 'one', 'two', 'three', 'four', 'five'][n]}.`,
            dari:
              n === SACKS
                ? 'شش بوجی. هر شش دانه! راستی تو از خانواده قربان استی؟'
                : `شش بوجی گفته بودم. اینجا ${['هیچ', 'یک', 'دو', 'سه', 'چار', 'پنج'][n]} بوجی است.`,
            do: () => void h.play('talk_a', { loop: true }),
          },
          {
            cam: c.a,
            who: N,
            text: n === SACKS ? 'My mother says so, Haji Sahib.' : 'The road was bad, Haji Sahib. It took its share.',
            dari: n === SACKS ? 'مادرم همین‌طور می‌گوید، حاجی صاحب.' : 'سرک خراب بود، حاجی صاحب. حق خود را گرفت.',
          },
          {
            cam: c.b,
            who: 'Haji Murad',
            text: `Here, ${pay} afghani. Get the springs of that pickup repaired.`,
            dari: `بگیر، ${digits(pay)} افغانی. کمانی آن موتر را جور کن.`,
          },
          { cam: c.a, ...rings(m, call) },
          {
            who: B + ' (phone)',
            text: 'Jan Mohsen, it is me, your friend Basir! Come to the cliff! Last night somebody was digging in the caves beside the big niche.',
            dari: 'جان محسن، مه استم، رفیقت بصیر! پیش صخره بیا! دیشب کسی در مغاره‌های پهلوی طاق کلان کندن‌کاری کرده.',
          },
          {
            who: B + ' (phone)',
            text: 'Ustad Zahra is here, the professor who takes care of the old paintings. She needs somebody who can climb.',
            dari: 'استاد زهرا هم اینجاست، همان که از نقاشی‌های کهنه نگهداری می‌کند. یک نفر کار دارد که بالا شده بتواند.',
          },
          { who: N, text: 'Tell her I am coming.', dari: 'برایش بگو که آمدم.' },
        ]);
        m.data.pay = pay;
      },
    },
  ],
};

/* 3 */
const WHAT = ['A fresh trench, cut with a shovel', 'Tool marks across the old plaster', 'Boot prints and a cigarette end'];
const SAY: Said[] = [
  [
    Z + ' (phone)',
    'I got your picture. They dug a hole to get behind the painted wall. It is fourteen hundred years old!',
    'عکست رسید. زمین را کنده‌اند که پشت دیوار نقاشی برسند. این دیوار هزار و چارصد سال عمر دارد!',
  ],
  [
    Z + ' (phone)',
    'They have cut a painting out of the wall! It was a hand with a lamp. That is what they came for.',
    'یک نقاشی را از دیوار بریده‌اند! یک دست بود با چراغ. از خاطر همین آمده بودند.',
  ],
  [B, 'Look, boot prints. They are fresh. The thieves were here a short time ago!', 'ببین، جای بوت. تازه است. دزدها همین چند دقیقه پیش اینجا بودند!'],
];
/** Down from the cliff: a short shot of the two running to Kaka's pickup, where the chase begins. */
async function runDown(m: Run) {
  const g = m.g,
    P = g.player as Run['g']['player'] & { place(x: number, y: number, z: number, yaw: number): void },
    W = g.world;
  m.still();
  await m.guard(g.ui.fade(1, 0.4));
  m.cars.get('thief')?.remove();
  m.cars.delete('thief');
  const a = onRoad(g, -905, -590, 7, 400);
  a.yaw = aim(via(g, [[a.x, a.z], CHASE[0]]), a.yaw);
  const v = m.car('hilux', 'hilux', a, { keep: true, health: 100, color: PAINT });
  const b = spot(g, 'big_base'),
    u = Math.atan2(b.x - a.x, b.z - a.z),
    s = Math.sin(u),
    c = Math.cos(u),
    at = (d: number, l: number) => ({ x: a.x + s * d + c * l, z: a.z + c * d - s * l });
  const from = at(17, 0),
    boy = at(13, 1.4);
  P.teleport(from.x, from.z, u + Math.PI);
  m.person('basir', 'boy', B, { ...boy, y: W.floorAt(boy.x, boy.z), yaw: u + Math.PI });
  void P.play('sprint', { loop: true });
  let d = 17;
  m.after(() => void P.play(null), true);
  m.each((dt) => {
    d = Math.max(1.8, d - 5.2 * dt);
    const q = at(d, 0);
    P.place(q.x, W.floorAt(q.x, q.z), q.z, u + Math.PI);
  });
  const e = at(3, 1.3);
  void m.people.get('basir')!.walkTo(e.x, e.z, { run: true });
  await m.wait(0.3);
  void g.ui.fade(0, 0.3);
  await m.scene([
    {
      cam: m.shot({ ...at(4, 0), y: a.y, yaw: u }, u, { az: 2.6, d: 8.5, h: 1.9, look: 1.1, fov: 44 }),
      who: B,
      text: "Quick, to Kaka's pickup! The police are too far away. We must follow them!",
      dari: 'زود، طرف پیکپ کاکا! پولیس دور است. باید خودمان پشتشان برویم!',
      secs: 2.9,
    },
  ]);
  m.still();
  await m.guard(g.ui.fade(1, 0.35));
}
const niche: Mission = {
  id: 'niche',
  title: 'The Empty Niche',
  dari: 'طاق خالی',
  sub: ['Somebody has been digging inside the cliff.', 'کسی در داخل کوه کندن‌کاری کرده.'],
  why: [
    'Somebody was digging inside the cliff last night. Climb up with Basir and take pictures for the police.',
    'دیشب کسی در داخل کوه کندن‌کاری کرده. با بصیر بالا برو و برای پولیس عکس بگیر.',
  ],
  at: 'big_base',
  hour: 14.3,
  traffic: 0.35,
  ambient: 0.4,
  heat: false,
  next: 'dust',
  pay: 0,
  steps: [
    {
      id: 'meet',
      back: (m) => {
        m.put('big_base');
      },
      enter: async (m) => {
        const g = m.g,
          b = spot(g, 'big_base'),
          f = (d: number, s: number) => ({ x: b.x + Math.sin(b.yaw) * d + Math.cos(b.yaw) * s, z: b.z + Math.cos(b.yaw) * d - Math.sin(b.yaw) * s });
        const p1 = f(2.3, 0.3),
          p2 = f(2.1, -1.1);
        const z = m.person('zahra', 'woman_a', Z, { ...p1, y: g.world.floorAt(p1.x, p1.z), yaw: b.yaw + Math.PI }),
          s = m.person('basir', 'boy', B, { ...p2, y: g.world.floorAt(p2.x, p2.z), yaw: b.yaw + Math.PI });
        face(m, z);
        face(m, s);
        g.audio.music('explore');
        const c = two(
          m,
          () => g.player.position,
          () => z.position,
        );
        const cc = spot(g, 'crowd_centre'),
          W = g.world,
          out = (d: number, y: number, s = 0): [number, number, number] => {
            const x = b.x - Math.sin(cc.yaw) * d + Math.cos(cc.yaw) * s,
              z = b.z - Math.cos(cc.yaw) * d - Math.sin(cc.yaw) * s;
            return [x, d ? Math.max(b.y + y, W.heightAt(x, z) + 9) : b.y + y, z];
          };
        await m.scene([
          { cam: { from: out(150, 34, -30), to: out(118, 27, -12), look: out(0, 22), lookTo: out(0, 34), fov: 44, dur: 6, ease: 'linear' }, secs: 5.2 },
          {
            cam: c.b,
            who: Z,
            text: "Salaam. You are Jan Mohsen, Qurban's nephew? I am Zahra. I study the old paintings in this cliff.",
            dari: 'سلام. تو جان محسن استی، برادرزاده قربان؟ مه زهرا استم. نقاشی‌های کهنه این صخره را مطالعه می‌کنم.',
            do: () => {
              shade(m, g.player.position, z.position, 2, 1.2);
              void z.play('talk_a', { loop: true });
            },
          },
          { cam: c.a, who: N, text: 'Salaam, Ustad. Basir says somebody was digging here.', dari: 'سلام، استاد. بصیر می‌گوید اینجا کسی کندن‌کاری کرده.' },
          {
            cam: c.b,
            who: Z,
            text: 'Yes. This morning there was fresh dust on the stairs inside the cliff. I think they are thieves.',
            dari: 'بلی. امروز صبح سر زینه‌های داخل صخره خاک نو بود. فکر می‌کنم دزد استند.',
          },
          {
            who: Z,
            text: 'The walls up there are painted, and very old. Thieves cut the paintings out and sell them in other countries.',
            dari: 'دیوارهای بالا نقاشی دارد و بسیار کهنه است. دزدها نقاشی را می‌برند و در خارج می‌فروشند.',
          },
          {
            cam: c.both,
            who: B,
            text: 'I heard them last night. Clink, clink, clink!',
            dari: 'دیشب صدایشان را شنیدم. ترق، ترق، ترق!',
            do: () => void s.play('point'),
          },
          {
            cam: c.b,
            who: Z,
            text: 'My knees are too old for those stairs. Please take my camera and go up with Basir.',
            dari: 'زانوهای مه دیگر به آن زینه‌ها نمی‌رسد. خواهش می‌کنم کمره‌ام را بگیر و با بصیر بالا برو.',
          },
          {
            who: Z,
            text: 'Take pictures of everything they did. With pictures, the police will believe me.',
            dari: 'از هر کاری که کرده‌اند عکس بگیر. با عکس، پولیس گپم را باور می‌کند.',
          },
          { cam: c.a, who: N, text: 'And if the thieves are still up there?', dari: 'اگر دزدها هنوز بالا باشند چی؟' },
          { cam: c.both, who: B, text: 'Then we come down again, very quietly!', dari: 'باز بی‌صدا پس پایین می‌شویم!' },
        ]);
        void z.play(null);
      },
    },
    {
      id: 'climb',
      back: (m) => {
        m.g.audio.music(null);
        if (!m.people.has('basir')) {
          m.put('big_stairs');
          const s = spot(m.g, 'big_stairs');
          m.person('basir', 'boy', B, s, { dx: 1.2 });
        }
      },
      enter: async (m) => {
        const g = m.g,
          s = m.people.get('basir')!;
        s.follow(g.player.position, 2.2);
        m.after(() => s.follow(null, 2));
        m.g.audio.music(null);
        await m.reach(
          ['Go to the stairs in the cliff', 'طرف زینه‌های داخل کوه برو'],
          ['The opening is beside the foot of the niche', 'دروازه‌اش پهلوی پای طاق است'],
          'big_stairs',
          {
            r: 3,
            foot: true,
            label: ['Stairs', 'زینه‌ها'],
            nudge: [B, 'Come, the stairs begin under the yellow light!', 'بیا، زینه‌ها از زیر روشنی زرد شروع می‌شود!'],
          },
        );
        m.chat([[B, 'Count the steps with me. I always lose count after a hundred.', 'زینه‌ها را همراهم حساب کن. مه همیشه بعد از صد غلط می‌کنم.']]);
        const top = spot(g, 'big_head'),
          y0 = spot(g, 'big_stairs').y;
        const lines: [number, Said][] = [
          [
            0.28,
            [
              B,
              'Long ago monks lived in these rooms. My grandfather lived here too, when he was small.',
              'در زمان قدیم راهب‌ها در این اتاق‌ها زندگی می‌کردند. پدرکلان مه هم، وقتی خرد بود.',
            ],
          ],
          [0.55, [N, 'Basir, do you never get tired?', 'بصیر، تو هیچ مانده نمی‌شوی؟']],
          [0.6, [B, 'No. Are you tired?', 'نی. تو مانده شدی؟']],
          [0.82, [N, 'No, no. I am only... looking at the wall.', 'نی، نی. مه فقط... دیوار را سیل می‌کنم.']],
        ];
        let dug = false;
        m.each(() => {
          const k = (g.player.position.y - y0) / Math.max(4, top.y - y0);
          while (lines.length && k > lines[0][0]) void g.ui.say(...lines.shift()![1]);
          if (!dug && m.dist('dig_site') < 5) {
            dug = true;
            m.chat([
              [
                B,
                'Look, this is where they were digging! Ustad wants us to start at the top. Then we come back here.',
                'ببین، اینجا را کنده‌اند! استاد گفت اول تا بالا برویم. باز پس اینجا می‌آییم.',
              ],
            ]);
          }
        });
        await m.reach(
          ['Climb to the gallery above the head', 'به دهلیز بالای سر برو'],
          ['Follow the stairs up through the cliff', 'از زینه‌ها در داخل کوه بالا برو'],
          'big_head',
          {
            r: 4,
            foot: true,
            way: false,
            label: ['Gallery', 'دهلیز'],
            nudge: [B, 'Up, always up! The stairs go all the way to the head.', 'بالا، همیشه بالا! زینه‌ها تا سر صلصال می‌رود.'],
          },
        );
      },
    },
    {
      id: 'view',
      back: (m) => {
        if (m.dist('big_head') > 8) {
          m.put('big_head');
        }
        const h = spot(m.g, 'big_head');
        if (!m.people.has('basir')) m.person('basir', 'boy', B, h, { dx: 0.9 });
      },
      enter: async (m) => {
        const g = m.g,
          h = spot(g, 'big_head'),
          n = g.world.j.cliff.big,
          sx = Math.sin(h.yaw),
          sz = Math.cos(h.yaw);
        void n;
        g.audio.music('title');
        g.ui.hush();
        await m.scene([
          {
            cam: {
              from: [h.x + sx * 0.6, h.y + 1.75, h.z + sz * 0.6],
              to: [h.x + sx * 2.2, h.y + 1.7, h.z + sz * 2.2],
              look: [h.x + sx * 360 - sz * 50, h.y - 14, h.z + sz * 360 + sx * 50],
              lookTo: [h.x + sx * 420 + sz * 40, h.y - 4, h.z + sz * 420 - sx * 40],
              fov: 58,
              fovTo: 50,
              dur: 9,
              ease: 'inout',
            },
            secs: 5,
          },
          {
            who: B,
            text: 'We are fifty-five metres up. The head of the big statue was here. Salsal saw this every day.',
            dari: 'پنجاه و پنج متر بالا استیم. سر پیکره کلان همینجا بود. صلصال هر روز همین را می‌دید.',
            secs: 4.2,
          },
          {
            who: N,
            text: 'The whole valley. I know every road down there, but I never saw it like this.',
            dari: 'تمام دره معلوم می‌شود. هر سرکش را بلدم، مگر هیچ وقت این‌طور ندیده بودم.',
            secs: 4.6,
          },
          { secs: 2.4 },
        ]);
        g.audio.music(null);
      },
    },
    {
      id: 'evidence',
      back: (m) => {
        m.g.audio.music(null);
        if (!m.people.has('basir')) {
          m.put('dig_site');
          m.person('basir', 'boy', B, 'dig_site', { dx: 0.8 });
        }
      },
      enter: async (m) => {
        const g = m.g,
          cam = g.player.camera;
        m.people.get('basir')?.follow(g.player.position, 2.4);
        if (m.dist('dig_site') > 3.4)
          await m.reach(
            ['Go back to the dig', 'پس به جای کندن‌کاری برو'],
            ['The room with the fresh dust, down the stairs', 'اتاقی که خاک تازه دارد، پایین زینه‌ها'],
            'dig_site',
            {
              r: 3,
              foot: true,
              way: false,
              label: ['Dig', 'کندن‌کاری'],
              nudge: [B, 'The room with the dust is further down. We came past it.', 'اتاق خاک‌پر پایین‌تر است. از پیشش تیر شدیم.'],
            },
          );
        const todo = [1, 2, 3];
        const pos = (i: number) => {
          const p = vec(spot(g, 'evidence_' + i));
          p.y += 0.35;
          return p;
        };
        const dir = new THREE.Vector3(),
          to = new THREE.Vector3();
        g.ui.toast(
          ['Camera', 'کمره'],
          ['P raises and lowers it. Scroll to zoom, click to take a picture.', '{P} بالا و پایینش می‌کند. {Scroll} نزدیک و دور می‌کند، {Click} عکس می‌گیرد.'],
        );
        const seen = () => {
          g.camera.getWorldDirection(dir);
          let best = 0,
            ang = 9;
          for (const i of todo) {
            to.copy(pos(i)).sub(g.camera.position);
            const d = to.length();
            if (d > 9 || d < 0.5) continue;
            to.normalize();
            const a = dir.angleTo(to);
            const lim = Math.min(0.34, THREE.MathUtils.degToRad(g.camera.fov) * 0.33);
            if (a > lim || a > ang) continue;
            const hit = g.physics.raycast(g.camera.position, to, d - 0.6, SOLID);
            if (hit) continue;
            best = i;
            ang = a;
          }
          return best;
        };
        let last = -9;
        const shoot = () => {
          if (g.time - last < 0.7) return;
          last = g.time;
          const i = seen();
          g.audio.play('shutter');
          if (!i) {
            g.ui.toast(
              ['Nothing useful in the frame', 'در عکس چیز مهم نیست'],
              ['Get closer and put the marker in the middle.', 'نزدیک‌تر برو و نشانی را در میان بگیر.'],
            );
            return;
          }
          todo.splice(todo.indexOf(i), 1);
          g.ui.snap(WHAT[i - 1]);
          g.ui.unmark('ev' + i);
          g.interact.remove('ev' + i);
          g.ui.hush();
          void g.ui.say(...SAY[i - 1]);
          show();
        };
        const show = () => {
          m.goal(
            ['Photograph the evidence', 'از ثبوت‌ها عکس بگیر'],
            todo.length ? ['P for the camera, click to take a picture', '{P} کمره را بالا می‌کند، {Click} عکس می‌گیرد'] : undefined,
            {
              left: () => todo.length,
              way: false,
              nudge: [B, 'Go near a yellow mark, press P, and take the picture.', 'نزدیک یک نشانی زرد برو، {P} را بزن و عکس بگیر.'],
            },
          );
          g.ui.meter([`Pictures: ${3 - todo.length} of 3`, `عکس: ${digits(3 - todo.length)} از ۳`], 3 - todo.length, 3);
        };
        m.data.shoot = shoot;
        m.data.owner = true;
        for (const i of todo) {
          m.mark('ev' + i, pos(i));
          g.interact.add({
            id: 'ev' + i,
            pos: pos(i),
            r: 3.2,
            label: ['Raise the camera', 'کمره را بالا کن'],
            priority: 4,
            enabled: () => cam.mode !== 'photo',
            run: () => {
              cam.photo(true, shoot);
              last = g.time - 0.3;
            },
          });
          m.after(() => g.interact.remove('ev' + i), true);
        }
        show();
        m.after(() => {
          m.data.shoot = null;
          g.ui.meter(null);
          if (cam.mode === 'photo') cam.photo(false);
        }, true);
        const ui = g.ui as unknown as { photoGood?(b: boolean): void };
        await m.until(() => {
          if (cam.mode === 'photo') {
            ui.photoGood?.(!!seen());
            if (g.input.pressed('KeyE') && g.time - last > 0.4) shoot();
          }
          return !todo.length;
        });
        await m.wait(2.2);
        g.ui.meter(null);
        m.goal(null);
      },
    },
    {
      id: 'thieves',
      enter: async (m) => {
        const g = m.g,
          r = onRoad(g, spot(g, 'big_base').x, spot(g, 'big_base').z, 3.4),
          b = spot(g, 'big_base'),
          W = g.world;
        g.audio.music('tense');
        /* she would have seen them load */ m.people.get('zahra')?.remove();
        m.people.delete('zahra');
        const me = g.player.position.clone();
        await m.say(
          B,
          'Jan Mohsen, look down! There is a pickup, and men are carrying something to it!',
          'جان محسن، پایین را ببین! یک پیکپ است، و چند نفر چیزی را طرفش می‌برند!',
        );
        await m.guard(g.ui.fade(1, 0.4));
        const ang = Math.atan2(r.x - b.x, r.z - b.z),
          Lx = b.x + Math.sin(ang) * 14,
          Lz = b.z + Math.cos(ang) * 14;
        const t = m.car('thief', 'hilux', { x: Lx, z: Lz, y: W.heightAt(Lx, Lz), yaw: ang }, { color: 0x1f4f8f });
        const q = (d: number, s: number) => {
          const x = Lx - Math.sin(ang) * d + Math.cos(ang) * s,
            z = Lz - Math.cos(ang) * d - Math.sin(ang) * s;
          return { x, z, y: W.heightAt(x, z), yaw: ang };
        };
        const l1 = m.person('l1', 'looter_a', 'Digger', q(11, 1)),
          l2 = m.person('l2', 'looter_b', 'Digger', q(12.5, -0.6)),
          da = m.person('dalal', 'man_c', D, q(2.6, 1.9));
        const rel = relic();
        rel.position.set(0, 1, 0.36);
        rel.rotation.x = -0.5;
        l1.root.add(rel);
        m.each(() => {
          const k = (l1 as unknown as { rig?: { carry: number } | null }).rig;
          if (k) k.carry = 1;
        });
        m.after(() => rel.removeFromParent());
        da.faceTo(l1.position);
        const top: [number, number, number] = [me.x + 1, me.y + 1.6, me.z + 1.4];
        void top;
        void g.ui.fade(0, 0.4);
        await m.scene([
          {
            cam: m.shot({ x: Lx, z: Lz, y: W.heightAt(Lx, Lz), yaw: ang }, ang, { az: 2.35, d: 11, h: 4.2, look: 0.9, fov: 40, to: 0.12, push: 1.2 }),
            who: D,
            text: 'Quickly, bring it here. And do not drop it!',
            dari: 'زود شوین، بیارینش اینجا. نیندازینش!',
            do: () => {
              void l1.walkTo(q(3.4, 0.4).x, q(3.4, 0.4).z, { run: true });
              void l2.walkTo(q(3, -1.4).x, q(3, -1.4).z, { run: true });
            },
          },
          {
            do: () => {
              for (const [n, s] of [
                [l1, q(3.4, 0.4)],
                [l2, q(3, -1.4)],
              ] as const) {
                n.position.set(s.x, s.y, s.z);
                void n.walkTo(s.x, s.z);
                n.faceTo(da.position);
                n.yaw = Math.atan2(da.position.x - s.x, da.position.z - s.z);
              }
            },
            cam: () => m.shot(() => l1.position, l1.yaw, { az: 0.6, d: 2.3, h: 1.6, look: 1.28, fov: 36 }),
            who: 'Digger',
            text: 'What is this thing, boss? A painted hand with a lamp?',
            dari: 'این چیست، صاحب؟ نقاشی یک دست با چراغ؟',
          },
          {
            cam: () => m.shot(() => da.position, da.yaw, { az: -0.4, d: 1.9, h: 1.6, look: 1.52, fov: 34 }),
            who: D,
            text: 'Somebody in Dubai will pay me the price of a house for it. Now drive!',
            dari: 'یک نفر در دوبی قیمت یک خانه را به مه می‌دهد. حالا برو!',
          },
          {
            cam: m.shot({ x: Lx, z: Lz, y: W.heightAt(Lx, Lz), yaw: ang }, ang, { az: 0.35, d: 15, h: 1.7, look: 1, fov: 34 }),
            secs: 2.6,
            do: () => {
              for (const n of ['l1', 'l2', 'dalal']) {
                m.people.get(n)?.remove();
                m.people.delete(n);
              }
              t.setAi({ mode: 'path', points: [[r.x, r.z]], speed: 11 });
              g.audio.play('engine_start', { pos: t.position });
            },
          },
          {
            who: B,
            text: 'They have the painting from the cliff! Jan Mohsen, they are getting away!',
            dari: 'نقاشی صخره پیش آن‌هاست! جان محسن، می‌گریزند!',
            cam: () => {
              const e = q(-12, 7),
                y = W.heightAt(e.x, e.z),
                p = t.position,
                s: CameraShot = { from: [e.x, y + 6, e.z], to: [e.x, y + 7, e.z], look: [p.x, p.y + 1, p.z], fov: 36, dur: 5, ease: 'linear' };
              m.each(() => {
                s.look[0] = p.x;
                s.look[1] = p.y + 1;
                s.look[2] = p.z;
              });
              /* the lens follows the pickup down the slope */ return s;
            },
          },
        ]);
        await runDown(m);
      },
    },
  ],
};

/* 4 */
/** The small roundabout before the west bridge. */
const RING: [number, number] = [-296, -91];
/** West bridge, bazaar, then south: never back over itself. */
const CHASE: [number, number][] = [
  [-346, -672],
  [-317, -368],
  [86, -216],
  [604, -270],
  [502, 199],
];
const HIT: Said[] = [
  [B, 'Again! Hit them again!', 'باز! باز بزنشان!'],
  [N, 'Kaka will be so angry about his pickup.', 'کاکا از خاطر پیکپش بسیار قهر می‌شود.'],
  [B, 'We hit them! I saw it!', 'خورد! مه دیدم!'],
  [N, 'That was for the wall in the cliff!', 'این از خاطر دیوار صخره بود!'],
  [B, 'One more and they will have to walk!', 'یکی دیگر بزنی، پیاده می‌روند!'],
];
const NEAR: Said[] = [
  [B, 'I closed my eyes. Are we dead?', 'چشم‌هایم را بسته کردم. مردیم؟'],
  [N, 'There was room. Not much.', 'جای بود. مگر کم بود.'],
  [B, 'That man shouted a word that I am not allowed to say.', 'آن آدم یک گپ زد که مه گفته نمی‌توانم.'],
  [N, 'He saw us. I think.', 'ما را دید. فکر کنم.'],
];
const FAR: Said[] = [
  [B, 'They are getting away! Faster!', 'دور شدند! تیزتر برو!'],
  [B, 'Can it not go faster than this?', 'موتر تیزتر از این نمی‌رود؟'],
  [N, 'Come on, come on. This pickup is old, but it is strong.', 'برو، برو. این موتر کهنه است، مگر قوی است.'],
];
/** The thieves' pickup: a blue that stands out from dust and fields. */
const THIEF = 0x1f4f8f;
/** Basir on the seat beside the driver. */
export const mate = (m: Run, v: Vehicle) => {
  const c = v as unknown as { mate: boolean };
  c.mate = true;
  m.after(() => (c.mate = false));
};
const dust: Mission = {
  id: 'dust',
  title: 'Dust',
  dari: 'گرد و خاک',
  sub: ['Follow the thieves. Do not lose them.', 'پشت دزدها برو. گمشان نکن.'],
  why: [
    'The thieves have cut an old painting out of the cliff. Follow their pickup and do not lose it.',
    'دزدها یک نقاشی کهنه را از کوه بریده‌اند. پشت پیکپشان برو و گمش نکن.',
  ],
  at: 'big_base',
  hour: 14.9,
  traffic: 0.45,
  ambient: 0.6,
  heat: false,
  pay: 500,
  paid: ['from Ustad Zahra, for your pictures', 'از استاد زهرا، برای عکس‌هایت'],
  steps: [
    {
      id: 'chase',
      back: (m) => {
        const g = m.g,
          h = g.world.j.roads,
          from = m.data.from as number | undefined;
        void h;
        const base = onRoad(g, -905, -590, 7, 400);
        const pts = via(g, [[base.x, base.z], ...CHASE, [spot(g, 'ghol_parking').x, spot(g, 'ghol_parking').z]]);
        m.data.pts = pts;
        let i0 = 0;
        if (from) {
          let acc = 0;
          for (i0 = 1; i0 < pts.length - 2 && acc < from; i0++) acc += Math.hypot(pts[i0][0] - pts[i0 - 1][0], pts[i0][1] - pts[i0 - 1][1]);
        }
        const at = (d: number) => {
          let i = i0,
            a = 0;
          while (i < pts.length - 2 && a < d) {
            a += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            i++;
          }
          const p = pts[i],
            q = pts[i + 1];
          return { x: p[0], z: p[1], y: g.world.heightAt(p[0], p[1]), yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), i };
        };
        const a = at(0),
          b = at(from ? 55 : 42);
        m.put(a);
        const v = m.car('hilux', 'hilux', a, { keep: true, health: 100, color: PAINT });
        const t = m.car('thief', 'hilux', b, { color: THIEF, health: 400 });
        m.data.next = b.i + 1;
        g.vehicles.enter(v);
        mate(m, v);
        void t;
        for (const n of m.people.values()) n.remove();
        m.people.clear();
      },
      enter: async (m) => {
        const g = m.g,
          v = pickup(m),
          t = m.cars.get('thief')!,
          pts = m.data.pts as [number, number][];
        const ai = { mode: 'flee' as const, points: pts.slice(m.data.next), speed: 17, loop: false };
        g.audio.music('chase');
        carWatch(m, v, ['The pickup gave up. Drive more carefully.', 'پیکپ از کار ماند. به احتیاط‌تر بران.']);
        let far = 0,
          sweep = 0,
          hits = 0,
          calm = 8,
          cd = 0,
          said = 0,
          slow = 0,
          gone = 0;
        const full = t.health,
          rel = relic();
        rel.position.set(0, 0.05, -0.2);
        rel.rotation.x = -1.2;
        t.cargo.add(rel);
        m.after(() => rel.removeFromParent());
        if (!g.player.vehicle) await m.ride(['Get in the pickup', 'در پیکپ بالا شو'], ['Press E next to the door', 'پهلوی دروازه {E} را بزن'], v);
        if (!m.data.from)
          m.chat([
            [N, 'Basir! Get out, this is dangerous!', 'بصیر! پایین شو، خطر دارد!'],
            [B, 'Too late, we are driving! We must get the painting back!', 'ناوقت شد، موتر روان است! باید نقاشی را پس بگیریم!'],
          ]);
        t.setAi(ai);
        m.after(() => g.ui.unmark('goal'), true);
        let seat = false;
        const seated = () => {
          const i = g.player.vehicle === v;
          if (i !== seat) {
            seat = i;
            if (i) {
              m.goal(
                ['Stay with the thieves', 'پشت دزدها باش'],
                ['Keep them close. Ram them to slow them down.', 'نزدیکشان باش. به موترشان بزن تا آهسته شوند.'],
                { way: false, left: () => -Math.floor(walked / 40) },
              );
              g.ui.mark({ id: 'goal', pos: () => t.position, kind: 'objective', high: true });
            } else {
              m.goal(['Get back in the pickup', 'پس به پیکپ بالا شو'], ['Press E next to it. They are getting away.', 'پهلویش {E} را بزن. دزدها می‌گریزند.']);
              g.ui.mark({ id: 'goal', pos: () => v.position, kind: 'objective' });
            }
          }
          return i;
        };
        seated();
        let walked = (m.data.from as number) ?? 0,
          px = v.position.x,
          pz = v.position.z;
        m.on('vehicle:hit', (e) => {
          if (m.over || cd > 0 || !((e.a === v && e.b === t) || (e.a === t && e.b === v)) || e.power < 0.8) return;
          cd = 1.6;
          hits++;
          slow = Math.min(4.5, slow + 0.8);
          g.player.camera.shake(0.35, 0.4);
          if (calm <= 0) {
            calm = 5;
            m.remark(HIT[(hits - 1) % HIT.length]);
          }
        });
        const near = new Map<Vehicle, number>();
        await m.until((dt) => {
          seated();
          cd -= dt;
          calm -= dt;
          if ((sweep -= dt) < 0) {
            sweep = 0.5;
            /* no queue on the roundabout: take cars away there while they are out of sight */ for (const o of [...g.vehicles.list] as (Vehicle & {
              seen?: boolean;
            })[])
              if (
                o !== v &&
                o !== t &&
                o.driver === 'ai' &&
                Math.hypot(o.position.x - RING[0], o.position.z - RING[1]) < 75 &&
                (o.seen === false || o.position.distanceTo(v.position) > 110)
              )
                o.remove();
          }
          const d = v.position.distanceTo(t.position);
          walked += Math.hypot(v.position.x - px, v.position.z - pz);
          px = v.position.x;
          pz = v.position.z;
          m.data.gone = Math.max(0, walked - 90);
          if (t.health < full * 0.3) t.health = full * 0.3;
          if (t.dead) {
            t.repair();
            t.setAi(ai);
          }
          ai.speed = Math.max(9.5, 17 - slow - 6 * Math.max(0, Math.min(1, (d - 50) / 80))); // they ease off when you fall behind
          if (d > 165) {
            far += dt;
            g.ui.meter(['They are getting away', 'دزدها می‌گریزند'], 12 - far, 12);
            if (far > 12) {
              m.data.from = Math.max(1, m.data.gone);
              m.fail(
                ['The dust settled, and the thieves were gone.', 'خاک نشست و دزدها رفته بودند.'],
                [
                  'Stay closer than 160 metres. Each time you hit them, they get slower.',
                  'از ۱۶۰ متر نزدیک‌تر باش. هر بار که به موترشان بزنی، آهسته‌تر می‌شوند.',
                ],
              );
            }
            if (calm <= 0 && seat) {
              calm = 7;
              m.remark(FAR[said++ % FAR.length]);
            }
          } else {
            if (far > 0) {
              far = Math.max(0, far - dt * 2);
              if (!far) g.ui.meter(null);
              else g.ui.meter(['They are getting away', 'دزدها می‌گریزند'], 12 - far, 12);
            }
          }
          for (const o of g.vehicles.list) {
            if (o === v || o === t || o.driver !== 'ai') continue;
            const q = o.position.distanceTo(v.position),
              was = near.get(o) ?? 99;
            near.set(o, q);
            if (was < 3.4 && q > was && was > 0 && Math.abs(v.speed) > 11) {
              near.set(o, 0);
              if (calm <= 0) {
                calm = 8;
                m.remark(NEAR[gone++ % NEAR.length]);
              }
            }
          }
          const e = spot(g, 'ghol_parking');
          return Math.hypot(t.position.x - e.x, t.position.z - e.z) < 60 || Math.hypot(v.position.x - e.x, v.position.z - e.z) < 45;
        });
        g.ui.meter(null);
        g.ui.unmark('goal');
        t.setAi({ mode: 'park' });
      },
    },
    {
      id: 'arrive',
      enter: async (m) => {
        const g = m.g,
          t = m.cars.get('thief')!,
          v = pickup(m),
          P = g.player;
        await m.guard(g.ui.fade(1, 0.5));
        if (P.vehicle) g.vehicles.exit();
        const p = spot(g, 'ghol_parking'),
          T = spot(g, 'ghol_top'),
          gate = spot(g, 'ghol_gate'),
          W = g.world,
          x = p.x - 30,
          z = p.z + 34;
        g.ui.hush();
        g.npcs.setAmbient(0);
        /* no passer-by in the pictures */ t.remove();
        m.cars.delete('thief');
        /* the two stand beside the pickup, across the view of the hill; the thieves are already on their way up */ const h = Math.atan2(
            gate.x - p.x,
            gate.z - p.z,
          ),
          at = (f: number, s: number, yaw: number) => {
            const X = p.x + Math.sin(h) * f - Math.cos(h) * s,
              Z = p.z + Math.cos(h) * f + Math.sin(h) * s;
            return { x: X, z: Z, y: W.floorAt(X, Z), yaw };
          };
        const me = at(0, -0.75, h - Math.PI / 2),
          c0 = at(1.6, 3.4, 0);
        (v as unknown as { mate: boolean }).mate = false;
        (v as unknown as { place(x: number, z: number, yaw: number): void }).place(c0.x, c0.z, h - 0.5);
        P.teleport(me.x, me.z, me.yaw, me.y);
        const b = m.person('basir', 'boy', B, at(0, 0.75, h + Math.PI / 2)),
          c = two(
            m,
            () => P.position,
            () => b.position,
          );
        (['man_c', 'looter_a', 'looter_b'] as const).forEach((q, i) => {
          const n = m.person(['dalal', 'l1', 'l2'][i], q, 'Digger', at(17 - i * 2, i * 0.9 - 1, h));
          void n.walkTo(gate.x, gate.z);
        });
        void g.ui.fade(0, 0.5);
        await m.scene([
          {
            cam: {
              from: [x + 9, W.heightAt(x, z) + 7, z - 6],
              to: [x + 15, W.heightAt(x, z) + 9, z - 10],
              look: [T.x, T.y - 16, T.z],
              lookTo: [T.x, T.y - 4, T.z],
              fov: 42,
              dur: 7,
              ease: 'linear',
            },
            who: B,
            text: 'They went up into the old ruined city. Its name is Shahr-e Gholghola, the City of Screams.',
            dari: 'به شهر ویران بالا شدند. نامش شهر غلغله است، یعنی شهر چیغ و فریاد.',
            secs: 4.8,
          },
          { who: B, text: 'My grandmother says you can still hear the screams at night.', dari: 'مادرکلانم می‌گوید شب‌ها هنوز صدای چیغ می‌آید.' },
          {
            cam: () => m.shot(at(0, 0, 0), h + Math.PI, { az: 0.15, d: 4.6, h: 1.95, look: 1.5, fov: 42, push: 0.4 }),
            who: N,
            text: 'That is only the wind. This evening I will go up and get the painting back. You stay in the pickup and lock the doors.',
            dari: 'آن فقط باد است. شام که شد، مه بالا می‌روم و نقاشی را پس می‌گیرم. تو در پیکپ باش و دروازه‌ها را قفل کن.',
          },
          { cam: c.b, who: B, text: 'The locks are broken.', dari: 'قفل‌ها خراب است.' },
          { cam: c.a, who: N, text: 'Then hide if somebody comes.', dari: 'پس اگر کسی آمد، پنهان شو.' },
        ]);
      },
    },
  ],
};

/* 5 */
const WATCH: Pair[] = [
  ['Who is there?', 'کی است آنجا؟'],
  ['Hey, you! Stop!', 'او بچه! ایستاد شو!'],
  ['It is the driver! Get him!', 'همو دریور است! بگیرینش!'],
];
/** On a cut: on his feet again at once, whatever the last blow did to him. */
export const upright = (n: Npc) => {
  const q = n as unknown as {
    downT: number;
    stun: number;
    /** until his back meets the ground: then he is laid flat */ thud: number;
    kx: number;
    kz: number;
    rig: { stop(u?: boolean, fade?: number): void } | null;
    limp: { end(): void } | null;
    root: THREE.Object3D;
  };
  if (n.down) return;
  /* he may still be falling by his own weight */ if (q.limp) {
    q.limp.end();
    q.limp = null;
    n.position.x = q.root.position.x;
    n.position.z = q.root.position.z;
  }
  q.downT = q.stun = q.thud = q.kx = q.kz = 0;
  void n.play(null);
  q.rig?.stop(undefined, 0.01);
};
/** A guard with eyes, ears and a short round. */
function guards(m: Run) {
  const g = m.g,
    P = g.player,
    eye = new THREE.Vector3(),
    chest = new THREE.Vector3(),
    dir = new THREE.Vector3();
  const crew: { n: Npc; post: ReturnType<typeof spot>; sus: number; t: number; look: number; walk: boolean }[] = [];
  let top = 0;
  for (let i = 1; i <= 6; i++) {
    const post = spot(g, 'ghol_guard_' + i),
      n = m.person('guard' + i, (i & 1 ? 'looter_a' : 'looter_b') as NpcModel, 'Digger', post, { health: 55 });
    const c = { n, post, sus: 0, t: i * 1.7, look: post.yaw, walk: false };
    crew.push(c);
    g.ui.mark({ id: 'gd' + i, pos: () => n.position, kind: 'enemy', facing: () => n.yaw, sight: 13 });
    g.interact.add({
      id: 'gd' + i,
      pos: () => n.position,
      r: 1.7,
      label: ['Knock him out', 'بی‌هوشش کن'],
      priority: 6,
      enabled: () => {
        if (n.down || n.hostile || P.vehicle) return false;
        dir.copy(P.position).sub(n.position);
        return Math.cos(n.yaw) * dir.z + Math.sin(n.yaw) * dir.x < 0;
      },
      run: () => {
        void P.play('punch_r');
        n.hit(999, P.position);
        g.audio.play('thud', { pos: n.position });
      },
    });
    m.after(() => {
      g.ui.unmark('gd' + i);
      g.interact.remove('gd' + i);
    });
  }
  const wake = (c: (typeof crew)[0], quiet = false) => {
    if (c.n.down || c.n.hostile) return;
    c.sus = 1;
    c.n.faceTo(null);
    c.n.setHostile(true, { damage: 8, aggro: 60 });
    m.data.seen = true;
    g.audio.music('tense');
    if (!quiet) {
      const w = WATCH[Math.floor(Math.random() * WATCH.length)];
      g.ui.hush();
      void g.ui.say('Digger', w);
      for (const o of crew) if (o !== c && o.n.position.distanceTo(c.n.position) < 17) setTimeout(() => !m.over && wake(o, true), 700);
    }
  };
  m.on('npc:hit', ({ npc }) => {
    const c = crew.find((q) => q.n === npc);
    if (c && !npc.down && npc.health > 0 /* the last blow is silent */) wake(c);
  });
  m.on('npc:down', ({ npc }) => {
    const i = crew.findIndex((q) => q.n === npc);
    if (i >= 0) g.ui.unmark('gd' + (i + 1));
  });
  const look = new THREE.Vector3();
  m.each((dt) => {
    top = 0;
    const sp = Math.hypot(P.velocity.x, P.velocity.z),
      low = sp < 1.7 && P.crouching;
    chest.copy(P.position);
    chest.y += low ? 0.8 : 1.3;
    for (const c of crew) {
      const n = c.n;
      if (n.down || n.hostile) continue;
      c.t -= dt;
      if (c.t < 0) {
        c.t = 3.4 + Math.random() * 3;
        if (c.walk) {
          c.walk = false;
          void n.walkTo(c.post.x, c.post.z);
        } else if (Math.random() < 0.45) {
          c.walk = true;
          const a = c.post.yaw + (Math.random() - 0.5) * 1.6;
          n.faceTo(null);
          void n.walkTo(c.post.x + Math.sin(a) * 4, c.post.z + Math.cos(a) * 4);
        } else {
          const a = c.post.yaw + (Math.random() - 0.5) * 2.4;
          look.set(n.position.x + Math.sin(a) * 5, n.position.y + 1.4, n.position.z + Math.cos(a) * 5);
          n.faceTo(look.clone());
        }
      }
      dir.copy(chest).sub(eye.copy(n.position).setY(n.position.y + 1.6));
      const d = dir.length(),
        range = low ? 8.5 : 13.5;
      let see = 0;
      if (P.state !== 'dead' && d < range) {
        dir.divideScalar(d || 1);
        const ca = dir.x * Math.sin(n.yaw) + dir.z * Math.cos(n.yaw);
        if (ca > 0.8 && !g.physics.raycast(eye, dir, d - 0.4, SOLID)) see = (1.25 - d / range) * (low ? 0.75 : 1.5);
      }
      if (d < 6 && sp > 3) see = Math.max(see, 0.9);
      if (d < 1 && !low) see = Math.max(see, 0.8);
      c.sus = Math.max(0, Math.min(1, c.sus + (see ? see : -0.35) * dt));
      if (c.sus > 0.35 && see) n.faceTo(P.position.clone());
      if (c.sus >= 1) wake(c);
      top = Math.max(top, c.sus);
    }
    g.ui.meter(top > 0.04 ? ['They are getting suspicious', 'شک می‌کنند'] : null, top, 1);
  });
  return crew;
}
const ghol: Mission = {
  id: 'gholghola',
  title: 'City of Screams',
  dari: 'شهر غلغله',
  sub: ['The thieves are hiding in the ruined city. Get the painting back.', 'دزدها در شهر ویران پنهان شده‌اند. نقاشی را پس بگیر.'],
  at: 'ghol_parking',
  hour: 18.55,
  traffic: 0.2,
  ambient: 0.1,
  heat: false,
  next: 'light',
  pay: 0,
  steps: [
    {
      id: 'sneak',
      back: (m) => {
        m.put('ghol_parking');
        const p = spot(m.g, 'ghol_parking'),
          r = onRoad(m.g, p.x, p.z, 3, 60);
        m.car('hilux', 'hilux', { ...r, x: r.x - 6 }, { keep: true, color: PAINT });
        m.g.audio.music('tense');
      },
      enter: async (m) => {
        const g = m.g;
        guards(m);
        m.person('basir', 'boy', B, 'ghol_parking', { dx: 2 });
        m.chat([
          [
            B,
            'I watched them. Six men guard the way up. Their boss sits at the top with the painting. They call him Dalal.',
            'سیلشان کردم. شش نفر راه را پیره می‌کنند. صاحبشان با نقاشی سر قله نشسته. دلال صدایش می‌کنند.',
          ],
          [B, 'When it is dark, somebody comes and buys it from him.', 'تاریک که شد، یک نفر می‌آید و از پیشش می‌خرد.'],
          [N, 'Then I must be there before the buyer.', 'پس باید پیش از خریدار برسم.'],
        ]);
        /* the hints come one at a time, when they are of use; how to do it stays on screen until the first man is down */ const HOW: Pair = [
            'C to crouch. Press E behind a man to knock him out.',
            '{C} خم رفتن. پشت سر یک نفر {E} را بزن تا بی‌هوش شود.',
          ],
          men = [...m.people.values()].filter((n) => n.id.startsWith('guard'));
        let t = 0,
          hints = 0,
          learnt = false,
          text: Pair = ['', ''],
          more: Pair | undefined;
        const near = (r: number) => men.some((n) => !n.down && n.position.distanceTo(g.player.position) < r);
        m.each((dt) => {
          t += dt;
          if (hints === 0 && (t > 16 || near(34))) {
            hints = 1;
            t = 0;
            g.ui.toast(
              ['Go in quietly', 'بی‌صدا داخل برو'],
              [
                'C to crouch. Stay out of the red cones on the map, or come up behind them and press E.',
                '{C} خم رفتن. در نقشه از جاهای سرخ دور باش، یا از پشت سرشان بیا و {E} را بزن.',
              ],
            );
          } else if (hints === 1 && (t > 12 || men.some((n) => n.hostile))) {
            hints = 2;
            g.ui.toast(
              ['If they see you', 'اگر دیدندت'],
              ['Left click to punch, right click to hit hard, Q to guard.', '{Click} مشت، {RightClick} مشت محکم، {Q} نگاه کردن خود.'],
            );
          }
          if (!learnt && men.some((n) => n.down)) {
            learnt = true;
            m.goal(text, more);
          }
        });
        const go = (w: string, r: number, a: Pair, b?: Pair) => {
          text = a;
          more = b;
          return m.reach(a, learnt ? b : HOW, w, { r, foot: true });
        };
        await go('ghol_gate', 6, ['Get into the ruins', 'داخل ویرانه برو']);
        await go('ghol_yard', 6, ['Climb to the old town', 'به شهر کهنه بالا برو']);
        await go('ghol_top', 7, ['Reach the summit', 'به سر قله برو'], ['Dalal is waiting there', 'دلال آنجا منتظر است']);
      },
    },
    {
      id: 'broker',
      back: (m) => {
        m.g.audio.music('tense');
        if (m.dist('ghol_top') > 14) m.put('ghol_top');
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = spot(g, 'relic_spot');
        g.ui.meter(null);
        const hot = [...m.people.values()].filter((n) => n.id.startsWith('guard') && n.hostile && !n.down);
        for (const n of hot) n.setHostile(false);
        const top = spot(g, 'ghol_top'),
          ta = Math.atan2(top.x - s.x, top.z - s.z),
          dx = s.x + Math.sin(ta) * 1.5,
          dz = s.z + Math.cos(ta) * 1.5;
        const d = m.person('dalal', 'man_c', D, { x: dx, z: dz, y: g.world.floorAt(dx, dz, s.y + 0.6), yaw: ta }, { health: 170 });
        const rel = relic();
        rel.position.set(s.x, s.y + 0.02, s.z);
        rel.rotation.set(-0.35, ta, 0, 'YXZ');
        g.scene.add(rel);
        m.after(() => {
          P.carry(null);
          rel.removeFromParent();
        });
        await m.guard(g.ui.fade(1, 0.35));
        P.teleport(top.x, top.z, Math.atan2(dx - top.x, dz - top.z), top.y);
        d.faceTo(P.position);
        void g.ui.fade(0, 0.5);
        const c = two(
          m,
          () => P.position,
          () => d.position,
        );
        await m.scene([
          {
            cam: c.both,
            who: D,
            text: m.data.seen ? 'All this trouble for a piece of plaster?' : 'You walked past six of my men. I should pay you instead of them.',
            dari: m.data.seen ? 'اینقدر جنجال برای یک توته گچ؟' : 'از پیش شش نفرم تیر شدی. باید معاش آن‌ها را به تو بدهم.',
          },
          { cam: c.a, who: N, text: 'Give the painting back. It belongs to the people of this valley.', dari: 'نقاشی را پس بده. از مردم همین دره است.' },
          {
            cam: c.b,
            who: D,
            text: 'I will give you money, as much as a driver earns in two years. Take it and go home.',
            dari: 'برایت پیسه می‌دهم، معاش دو ساله یک دریور. بگیر و خانه‌ات برو.',
          },
          { cam: c.a, who: N, text: 'This is my home.', dari: 'خانه‌ام همینجاست.' },
        ]);
        let beaten = false,
          floor = 80,
          label: Pair = ['Dalal', 'دلال'],
          max = 90;
        const cam = P.camera as unknown as { beside: number };
        m.after(() => (cam.beside = 0), true);
        /* the view steps to the side in the fight, so that his arms can be seen */ m.each((dt) => {
          if (!beaten) g.ui.meter(label, d.health - floor, max);
          cam.beside += ((!beaten && d.position.distanceTo(P.position) < 5 ? 0.6 : 0) - cam.beside) * Math.min(1, dt * 4);
        });
        g.audio.music('chase');
        d.faceTo(null);
        d.setHostile(true, { damage: 11, aggro: 80 });
        for (const n of hot) n.setHostile(true, { damage: 7, aggro: 60 });
        g.ui.mark({ id: 'boss', pos: () => d.position, kind: 'enemy' });
        m.after(() => g.ui.unmark('boss'));
        m.goal(
          ['Beat Dalal', 'دلال را بزن'],
          ['Left click to punch, right click to hit hard, Q to guard', '{Click} مشت، {RightClick} مشت محکم، {Q} نگاه کردن خود'],
        );
        await m.until(() => d.health <= 82 || d.down);
        if (!d.down) {
          d.setHostile(false);
          d.health = Math.max(d.health, 80);
          floor = 0;
          g.player.camera.shake(0.3, 0.4);
          await m.scene([
            {
              do: () => {
                upright(d);
                apart(m, d, 3);
              },
              cam: () => seen(m, d, { az: 0.35, d: 2, h: 1.4, look: 1.35, fov: 36 }),
              who: D,
              text: 'Boys, help me! Do not let him take it!',
              dari: 'بچه‌ها، کمکم کنین! نمانین که ببردش!',
            },
          ]);
          P.heal(35);
          for (const i of [0, 1]) {
            const a = d.yaw + Math.PI + (i ? 0.9 : -0.9),
              x = s.x + Math.sin(a) * 7,
              z = s.z + Math.cos(a) * 7;
            const n = m.person('last' + i, i ? 'looter_b' : 'looter_a', 'Digger', { x, z, y: g.world.floorAt(x, z), yaw: a + Math.PI }, { health: 40 });
            n.setHostile(true, { damage: 6, aggro: 60 });
            g.ui.mark({ id: 'last' + i, pos: () => n.position, kind: 'enemy' });
            m.after(() => g.ui.unmark('last' + i));
          }
          d.setHostile(true, { damage: 17, reach: 1.9, aggro: 90 });
          label = ['Dalal is furious', 'دلال سخت قهر است'];
          max = 80;
          m.goal(['Beat Dalal', 'دلال را بزن'], ['He hits harder now. Guard, then answer.', 'حالا محکم‌تر می‌زند. اول خود را نگاه کن، باز بزن.']);
          await m.until(() => d.down || d.health <= 0);
        }
        beaten = true;
        g.ui.meter(null);
        g.ui.unmark('boss');
        g.audio.music(null);
        for (const n of m.people.values())
          if (n.hostile && !n.down) {
            n.setHostile(false);
            n.flee(P.position);
          }
        await m.wait(1);
        /* he falls first */ await m.scene([
          {
            do: () => {
              const y = d.yaw;
              apart(m, d, 3.4);
              d.yaw = y;
            },
            cam: () => seen(m, d, { az: 0.75, d: 2.5, h: 1.5, look: 0.35, fov: 42 }),
            who: D,
            text: 'Stop! Take the painting! But my other men are still down on the road.',
            dari: 'بس! نقاشی را بگیر! مگر آدم‌های دیگرم هنوز پایین سر سرک استند.',
          },
        ]);
        await m.use(['Take the painting', 'نقاشی را بگیر'], undefined, rel.position, ['Pick up the painting', 'نقاشی را بردار'], 2.2);
        g.audio.play('pickup');
        /* the close-up is built on a man who stands still, clear of the pedestal and of Dalal */ P.setControl(false);
        await m.guard(g.ui.fade(1, 0.25));
        for (const q of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
          const a = ta + q,
            x = s.x + Math.sin(a) * 1.7,
            z = s.z + Math.cos(a) * 1.7,
            y = g.world.floorAt(x, z, s.y + 0.6);
          if (Math.hypot(x - d.position.x, z - d.position.z) < 1.8 || Math.abs(y - top.y) > 1) continue;
          P.teleport(x, z, a, y);
          break;
        }
        P.carry(rel);
        await m.wait(0.5);
        void g.ui.fade(0, 0.35);
        await m.scene([
          {
            cam: () => m.shot(() => P.position, P.yaw, { az: 0.35, d: 2.2, h: 1.5, look: 1.32, fov: 36, push: 0.2 }),
            who: N,
            text: "The painted hand with the lamp. It was above Salsal's head, so that he was never in the dark.",
            dari: 'همان دست با چراغ. بالای سر صلصال بود، که هیچ وقت در تاریکی نماند.',
            secs: 5.4,
          },
          { cam: () => m.shot(() => P.position, P.yaw, { az: Math.PI - 0.5, d: 3.4, h: 2, look: 1.5, fov: 46 }), ...rings(m) },
          {
            who: Z + ' (phone)',
            text: 'Jan Mohsen, you have it? Then bring it home! The whole village is waiting at the big niche with lamps.',
            dari: 'جان محسن، گرفتی‌اش؟ پس خانه‌اش بیار! تمام قریه با چراغ پیش طاق کلان منتظر است.',
          },
        ]); /* it stays in his hands until the screen is black */
      },
    },
  ],
};

/* 6 */
const light: Mission = {
  id: 'light',
  title: 'The Light of Salsal',
  dari: 'روشنایی صلصال',
  sub: ['Bring the painted lamp back to the great niche.', 'چراغ رسم‌شده را پس به طاق کلان ببر.'],
  why: [
    'The whole village is waiting at the great niche. Bring the painting back, and do not let the thieves take it again.',
    'تمام قریه پیش طاق کلان منتظر است. نقاشی را پس ببر و نمان که دزدها باز بگیرندش.',
  ],
  at: 'ghol_parking',
  hour: 19.0,
  traffic: 0.25,
  ambient: 0.3,
  heat: false,
  pay: 1500,
  paid: ["from Ustad Zahra's office, because you brought the painting home", 'از دفتر استاد زهرا، که نقاشی را پس آوردی'],
  steps: [
    {
      id: 'home',
      back: (m) => {
        const g = m.g,
          p = spot(g, 'ghol_parking'),
          r = onRoad(g, p.x, p.z, 4);
        const base = spot(g, 'crowd_centre');
        const path = via(g, [
          [r.x, r.z],
          [base.x, base.z],
        ]);
        r.yaw = aim(path, r.yaw);
        m.put(r);
        const v = m.car('hilux', 'hilux', r, { keep: true, health: 140, color: PAINT });
        g.vehicles.enter(v);
        const rel = relic();
        rel.position.set(0, 0.03, 0.2);
        rel.rotation.x = -1.35;
        v.cargo.add(rel);
        m.after(() => rel.removeFromParent());
        mate(m, v);
      },
      enter: async (m) => {
        m.g.sky.rate = 0.05;
        /* dusk lasts the whole drive */ m.g.heritage.setProjection(0);
        /* the statue of the finale is made during the drive */ const g = m.g,
          v = pickup(m),
          end = onRoad(g, spot(g, 'crowd_centre').x, spot(g, 'crowd_centre').z, 3.4, 300);
        if (!g.player.vehicle) await m.ride(['Get in the pickup', 'در پیکپ بالا شو'], ['Press E next to the door', 'پهلوی دروازه {E} را بزن'], v);
        carWatch(m, v, ['The pickup stopped for good. Do not let them ram it so often.', 'پیکپ دیگر نمی‌رود. نمان که اینقدر به آن بزنند.']);
        g.audio.music('tense');
        m.chat([
          [B, 'While you were up there, I drove the pickup a little. Only forwards!', 'تا تو بالا بودی، مه پیکپ را یک کمی راندم. فقط پیش رو!'],
          [
            N,
            'We will talk about that later. Put on your seat belt. We are taking the painting home to the niche.',
            'در این باره باز گپ می‌زنیم. کمربندت را بسته کن. نقاشی را پس خانه‌اش می‌بریم، پیش طاق.',
          ],
        ]);
        const hunters: Vehicle[] = [],
          held = [false, false],
          trail: [number, number][] = [],
          dir = new THREE.Vector3();
        let lost = 0,
          grab = 0,
          slow = true;
        const chase = (i: number) => ({ mode: 'chase' as const, target: () => v.position, speed: i ? 17 : 18.5 });
        /** a place on the road behind him that he cannot see, with nothing on it */ const unseen = (q: [number, number]) => {
          const c = g.camera.position,
            x = q[0] - c.x,
            z = q[1] - c.z,
            l = Math.hypot(x, z) || 1;
          return (
            Math.hypot(q[0] - v.position.x, q[1] - v.position.z) > 55 &&
            (dir.x * x + dir.z * z) / l < 0.3 &&
            !g.vehicles.list.some((o) => Math.hypot(o.position.x - q[0], o.position.z - q[1]) < 7)
          );
        };
        m.each((dt) => {
          const p = v.position,
            l = trail[trail.length - 1],
            n = trail.length;
          if (!l || Math.hypot(p.x - l[0], p.z - l[1]) > 6) trail.push([p.x, p.z]);
          if (!hunters.length && !lost && n > 16 && g.player.vehicle === v) {
            g.camera.getWorldDirection(dir);
            for (let k = n - 11; k > 2 && k > n - 24; k--)
              if (unseen(trail[k]) && unseen(trail[k - 2])) {
                for (const i of [0, 1]) {
                  const [x, z] = trail[k - i * 2],
                    q = trail[k - i * 2 + 1];
                  const h = m.car(
                    'hunter' + i,
                    'corolla',
                    { x, z, y: g.world.heightAt(x, z), yaw: Math.atan2(q[0] - x, q[1] - z) },
                    { color: i ? 0x6b2f27 : 0x20242a, health: 70 },
                  );
                  (h as unknown as { body: { setLinvel(v: object, wake: boolean): void } }).body.setLinvel(
                    { x: Math.sin(h.yaw) * 13, y: 0, z: Math.cos(h.yaw) * 13 },
                    true,
                  );
                  /* already moving */ h.setAi(chase(i));
                  hunters.push(h);
                  g.ui.mark({ id: 'hunter' + i, pos: () => h.position, kind: 'enemy' });
                  m.after(() => g.ui.unmark('hunter' + i));
                }
                g.audio.music('chase');
                m.chat([
                  [
                    B,
                    "Two cars behind us! Those are Dalal's other men! They want to take the painting again!",
                    'دو موتر پشت ماست! آدم‌های دیگر دلال استند! می‌خواهند نقاشی را باز بگیرند!',
                  ],
                ]);
                break;
              }
          }
          const home = Math.hypot(v.position.x - end.x, v.position.z - end.z);
          slow = Math.abs(v.speed) < (slow ? 2.5 : 1.2);
          let close = false;
          hunters.forEach((h, i) => {
            const d = h.position.distanceTo(v.position);
            if (h.dead || home < 320 || d > 420) {
              h.setAi({ mode: 'park' });
              g.ui.unmark('hunter' + i);
              delete hunters[i];
              lost++;
              if (lost === 1 && home >= 320) m.remark([B, 'One of the two cars has given up!', 'یکی از دو موتر دست کشید!']);
              if (lost === 2) {
                g.audio.music('explore');
                m.chat([
                  [B, 'They are gone. Look, there are lamps everywhere!', 'رفتند. ببین، هر طرف چراغ است!'],
                  [
                    N,
                    'The whole valley has come. With so many people here, the thieves are afraid to come near.',
                    'تمام دره آمده. پیش اینقدر مردم، دزدها از ترس نزدیک نمی‌آیند.',
                  ],
                ]);
              }
              return;
            }
            /* the pickup stands: they stop behind it and go for the relic */ const stop = slow && d < 11 + i * 7;
            if (stop !== held[i]) {
              held[i] = stop;
              h.setAi(stop ? { mode: 'park' } : chase(i));
            }
            if (slow && d < 30) close = true;
          });
          const was = grab;
          grab = close ? grab + dt : Math.max(0, grab - dt * 4);
          if (grab > 3) g.ui.meter(['They are reaching for the painting', 'دستشان به نقاشی می‌رسد'], 18 - grab, 15);
          else if (was > 3) g.ui.meter(null);
          if (grab > 18)
            m.fail(
              ['They took the painting from the back of the pickup.', 'نقاشی را از پشت پیکپ گرفتند.'],
              ['Do not stop. They cannot take it while you drive.', 'ایستاد نشو. وقتی روان باشی، گرفته نمی‌توانند.'],
            );
        });
        await m.reach(
          ['Take the painting home to the niche', 'نقاشی را پس به طاق ببر'],
          ['Do not let them wreck the pickup', 'نمان که پیکپ را بشکنانند'],
          end,
          {
            r: 14,
            stop: true,
            car: v,
            carName: ['in the pickup', 'به پیکپ'],
            label: ['Great niche', 'طاق کلان'],
            nudge: [B, 'Follow the yellow arrows! They lead to the great niche.', 'از پشت نشان‌های زرد برو! تا طاق کلان می‌رسد.'],
          },
        );
      },
    },
    {
      id: 'light',
      back: (m) => {
        if (!m.cars.has('hilux')) m.put('crowd_centre');
      },
      enter: async (m) => {
        const g = m.g,
          W = g.world;
        await m.guard(g.ui.fade(1, 0.8));
        g.ui.hush();
        if (g.player.vehicle) g.vehicles.exit();
        ((pickup(m) as unknown as { mate: boolean } | undefined) ?? { mate: false }).mate = false;
        g.ui.meter(null);
        await m.wait(0.3);
        m.data.night?.(19.7);
        g.audio.music(null);
        g.npcs.setAmbient(0);
        g.vehicles.setTraffic(0);
        const c = spot(g, 'crowd_centre'),
          n = W.j.cliff.big,
          ax = n.x - c.x,
          az = n.z - c.z,
          L = Math.hypot(ax, az) || 1,
          fx = ax / L,
          fz = az / L,
          yaw = Math.atan2(fx, fz);
        const at = (f: number, s: number) => {
          const x = c.x + fx * f - fz * s,
            z = c.z + fz * f + fx * s;
          return { x, z, y: W.floorAt(x, z), yaw };
        };
        g.player.teleport(at(3.4, 0.7).x, at(3.4, 0.7).z, yaw);
        const z = m.person('zahra', 'woman_a', Z, at(3.6, -0.7)),
          k = m.person('kaka', 'elder_man', K, at(2.9, 3.4)),
          b = m.person('basir', 'boy', B, at(3.9, 1.6));
        const kinds: NpcModel[] = [
          'woman_b',
          'man_a',
          'woman_c',
          'boy',
          'man_b',
          'elder_man',
          'man_c',
          'woman_b',
          'man_a',
          'boy',
          'woman_c',
          'man_b',
          'elder_man',
          'woman_a',
          'man_c',
          'woman_b',
        ];
        const halos: THREE.Material[] = [],
          halo = (depth: boolean) => halos.forEach((h) => (h.depthTest = depth));
        const glow = (s: { x: number; y: number; z: number }, near = false) => {
          const l = lamp(near);
          if (near)
            l.traverse((o) => {
              if (o instanceof THREE.Sprite) halos.push(o.material);
            });
          l.position.set(s.x, s.y, s.z);
          g.scene.add(l);
          m.after(() => l.removeFromParent());
        };
        kinds.forEach((q, i) => {
          const row = i >> 3,
            s = at(-1.6 - row * 2.3 + Math.sin(i * 5) * 0.5, (i % 8) * 1.75 - 6.1 + row * 0.8);
          const p = m.person('v' + i, q, 'Villager', s, { yaw: yaw + Math.sin(i * 9) * 0.25, anim: i % 5 === 3 ? 'sit_ground' : undefined });
          void p;
          if (i % 2 === 0) {
            const f = at(-0.9 - row * 2.3 + Math.sin(i * 5) * 0.5, (i % 8) * 1.75 - 5.5 + row * 0.8);
            glow(f);
          }
        });
        for (let i = 0; i < 14; i++) glow(at(9 + i * 2.6, (i & 1 ? 1 : -1) * (3.4 + (i % 3) * 0.3)));
        const rs = at(5.6, 0),
          rel = relic();
        rel.position.set(rs.x, rs.y + 0.02, rs.z);
        rel.rotation.set(-0.3, yaw + Math.PI, 0, 'YXZ');
        g.scene.add(rel);
        m.after(() => rel.removeFromParent());
        glow(at(5.7, 0.45), true);
        glow(at(5.7, -0.45), true);
        let key: THREE.Vector3 | null = null;
        /* lamp light on the face of whoever speaks: metres in front, metres to the side, height */ const lit = (
          o: V3,
          a: number,
          f: number,
          l: number,
          h: number,
        ) => {
          key?.set(o.x + Math.sin(a) * f + Math.cos(a) * l, o.y + h, o.z + Math.cos(a) * f - Math.sin(a) * l);
        };
        {
          /* the pooled cave lights follow these two lamps: relic and faces */ const pool = (g.heritage as unknown as { lamps?: THREE.Vector3[] }).lamps,
            add = [at(6.7, 0.5), at(4.9, -0.2)].map((q, i) => new THREE.Vector3(q.x, q.y + (i ? 1.25 : 0.75), q.z));
          key = add[1];
          if (pool) {
            pool.push(...add);
            m.after(() => {
              for (const q of add) {
                const i = pool.indexOf(q);
                if (i >= 0) pool.splice(i, 1);
              }
            });
          }
        }
        z.faceTo(g.player.position);
        turn(m, z.position);
        const foot = W.heightAt(n.x + (c.x - n.x) * 0.4, n.z + (c.z - n.z) * 0.4);
        const P = (f: number, s: number, up: number): [number, number, number] => {
          const q = at(f, s);
          return [q.x, W.heightAt(q.x, q.z) + up, q.z];
        };
        const pt = (h: number): [number, number, number] => [n.x, foot + h, n.z];
        g.heritage.setProjection(0);
        void g.ui.fade(0, 1.4);
        let v = 0,
          on = false;
        m.each((dt) => {
          if (on) {
            v = Math.min(1, v + dt / 13);
            g.heritage.setProjection(v * v * (3 - 2 * v));
          }
        });
        m.after(() => g.heritage.setProjection(0));
        const face = (q: [number, number, number] | null) => {
          (g.heritage as unknown as { faceLamp: THREE.Vector3 | null }).faceLamp = q && new THREE.Vector3(...q);
        };
        m.after(() => face(null));
        /* his head goes up to Salsal */ const up = (on: boolean) => {
          const p = g.player as unknown as { pose: ((r: { lookPitch: number; eyePitch: number }, dt: number) => void) | null };
          let k = 0;
          p.pose = on
            ? (r, dt) => {
                k = Math.min(1, k + dt / 1.6);
                const e = k * k * (3 - 2 * k);
                r.lookPitch += 0.4 * e;
                r.eyePitch += 0.12 * e;
              }
            : null;
        };
        m.after(() => up(false));
        const toMe = () => {
          const p = g.player.position;
          z.faceTo(p);
          z.yaw = Math.atan2(p.x - z.position.x, p.z - z.position.z);
        };
        /* on a cut, so the turn is not seen */ const two1 = two(
          m,
          () => g.player.position,
          () => z.position,
        );
        await m.scene([
          { cam: { from: P(-9, 5, 3.2), to: P(-7, 3.5, 2.4), look: P(6, 0, 1.2), fov: 44, dur: 6, ease: 'linear' }, secs: 2.6 },
          {
            cam: () => m.shot(() => k.position, k.yaw, { az: -0.5, d: 2.2, h: 1.6, look: 1.45, fov: 36 }),
            who: K,
            text: 'There you are, my boy! Everybody is waiting for you.',
            dari: 'آمدی، بچیم! همه منتظر تو استند.',
            do: () => {
              const p = g.player.position;
              k.faceTo(p);
              k.yaw = Math.atan2(p.x - k.position.x, p.z - k.position.z);
              lit(k.position, k.yaw, 1, -0.5, 1.8);
              void k.play('talk_a', { loop: true });
            },
          },
          {
            cam: two1.b,
            who: Z,
            text: 'Put the painting here, beside the lamps. Tomorrow I will put it back on its wall.',
            dari: 'نقاشی را اینجا بمان، پهلوی چراغ‌ها. صبا مه پس به دیوارش محکم می‌کنم.',
            do: () => {
              toMe();
              lit(z.position, Math.atan2(g.player.position.x - z.position.x, g.player.position.z - z.position.z), 0.95, -0.5, 1.85);
              void z.play('talk_a', { loop: true });
            },
          },
          {
            cam: { from: P(6.9, 0.7, 0.55), to: P(6.7, 0.5, 0.45), look: P(5.6, 0, 0.17), fov: 34, dur: 6, ease: 'linear' },
            do: () => halo(false),
            who: Z,
            text: 'And tonight you will see Salsal. The statue is gone, but this machine shows him again, made of light.',
            dari: 'و امشب صلصال را می‌بینی. پیکره‌اش نیست، مگر این ماشین او را با روشنایی پس نشان می‌دهد.',
            secs: 5.6,
          },
          {
            cam: () => m.shot(() => b.position, yaw, { az: 0.4, d: 1.9, h: 1.15, look: 1.05, fov: 34 }),
            who: B,
            text: 'Now? Can I press the button?',
            dari: 'حالا؟ مه دکمه را بزنم؟',
            do: () => {
              lit(b.position, yaw, 1, 0.55, 1.5);
              halo(true);
              void z.play(null);
              void k.play(null);
              z.faceTo(g.player.position);
            },
          },
          {
            cam: two1.b,
            who: Z,
            text: 'Now.',
            dari: 'حالا.',
            secs: 2,
            do: () => {
              toMe();
              lit(z.position, Math.atan2(g.player.position.x - z.position.x, g.player.position.z - z.position.z), 0.95, -0.5, 1.85);
            },
          },
          {
            cam: { from: P(-17, 0.8, 2.2), to: P(-13.5, 0.5, 2.6), look: pt(21), lookTo: pt(27), fov: 60, dur: 11, ease: 'linear' },
            secs: 10,
            do: () => {
              on = true;
              k.faceTo(null);
              k.yaw = yaw;
              z.faceTo(vec({ x: n.x, y: z.position.y, z: n.z }));
              turn(m, vec({ x: n.x, y: 0, z: n.z }));
              g.audio.music('finale');
            },
          },
          {
            cam: () => m.shot(() => k.position, yaw, { az: -0.45, d: 2.6, h: 1.55, look: 1.5, fov: 36 }),
            who: K,
            text: 'Salaam, Salsal, old friend.',
            dari: 'سلام، صلصال، دوست قدیمی.',
            secs: 5,
            do: () => face(P(4.3, 4, 1.9)),
          },
          { do: () => face(null), cam: { from: P(-12, 17, 13), to: P(-24, 20, 17), look: pt(33), lookTo: pt(31), fov: 48, dur: 9, ease: 'inout' }, secs: 8.4 },
          {
            cam: { from: P(5.4, 0.3, 1.7), to: P(5.2, 0.35, 1.7), look: P(3.4, 0.72, 1.5), fov: 36, dur: 6, ease: 'linear' },
            who: N,
            text: 'I grew up below an empty niche. Tonight, for the first time, I see who stood there.',
            dari: 'مه زیر یک طاق خالی کلان شدم. امشب بار اول می‌بینم کی آنجا ایستاد بود.',
            secs: 5.4,
            do: () => {
              face(P(4.6, 0.3, 1.9));
              up(true);
            },
          },
          {
            do: () => {
              face(null);
              up(false);
            },
            cam: { from: P(-26, 3, 7), to: P(-44, 6, 15), look: pt(28), lookTo: pt(24), fov: 44, dur: 12, ease: 'inout' },
            secs: 11,
          },
        ]);
        v = 1;
        on = false;
        g.heritage.setProjection(1);
        void g.player.camera.cinematic([{ from: P(-44, 6, 15), to: P(-60, -14, 22), look: pt(22), lookTo: pt(24), fov: 44, dur: 70, ease: 'linear' }], {
          hold: true,
        });
        g.ui.hud(false);
        g.player.setControl(false);
        m.after(() => {
          g.ui.hud(true);
          g.player.setControl(true);
          g.player.camera.release();
        });
        await m.guard(g.ui.credits());
        g.emit('game:end', {});
      },
    },
  ],
};
export const STORY: Mission[] = [chai, kachalu, niche, dust, ghol, light];
export type { Beat };
