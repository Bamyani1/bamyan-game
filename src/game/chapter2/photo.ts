import { type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Npc, Vehicle } from '../../core/types';
import { onRoad, outside, phone, raise, spot, vec } from '../kit';
import { Hands, V } from '../life/hands';
import { item } from '../life/things';
import type { Beat, Mission, Run } from '../run';
import { B, K, N, Z, face, shade, turn, two } from '../story';
import { develop, eyeOf, judge, shotOf, type Print, type Stand } from './print';
import { bundle, cairn, holding, tape } from './props';
const F = 'Farid';
/** Where the teacher stood. The three places get harder: the whole cliff from far away, Salsal with a longer lens, Shahmama within one step. */
const CLIFF: Stand = { x: -297, z: 93, yaw: -2.815, pitch: 0.035, zoom: 1.05, near: 5, share: 0.44, shape: 2.25 };
const NICHE: Stand = { x: -905, z: -588, yaw: Math.atan2(-99, -130), pitch: 0.32, zoom: 1.45, near: 3.5, share: 0.76, shape: 0.78 };
const FOOT: Stand = { x: -219, z: -930, yaw: Math.atan2(4, -25), pitch: 0.08, zoom: 1, near: 1.4, share: 0.66, shape: 1.36 };
const OFFICE = { x: -287.6, z: 113, yaw: 0.9 },
  BIKE_AT = { x: -278, z: 122, yaw: 0.6 };
type Body = Vehicle & { place(x: number, z: number, yaw: number): void };
const bike = (m: Run) => m.cars.get('bike')!;
const at = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const near = (m: Run, t: { x: number; z: number }) => {
  const p = (m.g.player.vehicle ?? m.g.player).position;
  return Math.hypot(p.x - t.x, p.z - t.z);
};
/** On a black screen: off the motorbike, which stands to one side. */
function park(m: Run, x: number, z: number, yaw: number) {
  const v = m.cars.get('bike') ? bike(m) : m.car('bike', 'motorbike', { x, z, y: 0, yaw }, { keep: true });
  if (m.g.player.vehicle) m.g.vehicles.exit();
  (v as Body).place(x, z, yaw);
  m.g.vehicles.clearHeat();
}
/** The girl of the third picture, for as long as the picture is being made. */
const GIRL = FOOT.yaw + 0.2,
  at3 = (m: Run) => {
    const x = FOOT.x + Math.sin(GIRL) * 5.9,
      z = FOOT.z + Math.cos(GIRL) * 5.9;
    return new THREE.Vector3(x, m.g.world.floorAt(x, z) + 0.72, z);
  };
function girl(m: Run) {
  const g = m.g,
    { x, z } = at3(m),
    n = g.npcs.spawn({
      id: 'then:gul',
      name: 'then:gul',
      model: 'woman_c',
      look: 13,
      x,
      z,
      y: g.world.floorAt(x, z),
      yaw: GIRL + Math.PI + 0.18,
      story: true,
    }) as Npc & { act: ((r: Rig, dt: number) => void) | null },
    b = bundle(),
    h = new Hands(),
    c = V(0, 0, 0),
    p = V(0, 0, 0),
    across = [V(-1, 0.25, 0.1), V(1, 0.25, 0.1)],
    back = V(0, 0.15, -1);
  b.scale.setScalar(0.88);
  n.root.add(b);
  g.engine.adopt(b);
  // She hugs it to her chest with both hands, below her face.
  n.act = (r, dt) => {
    r.local('Spine2', c);
    b.position.set(0, c.y - 0.14, c.z + 0.18);
    b.rotation.x = -0.2;
    for (const i of [0, 1]) h.body(i, p.set(i ? -0.07 : 0.07, b.position.y - (i ? 0.02 : 0.09), b.position.z + 0.09), { f: across[i], n: back, grip: 0.3 });
    h.apply(r, dt);
  };
  return () => {
    n.act = null;
    n.remove();
  };
}
const third = (m: Run) =>
  m.data.foot ? Promise.resolve(m.data.foot as Print) : develop(m, FOOT, 'شهمامه، ۱۳۵۲', () => girl(m)).then((p) => (m.data.foot = p));
/** The search: hold the picture up, walk until its edges run on in the world behind it, press the shutter. */
async function match(m: Run, t: Stand, p: Print, o: { goal: Pair; stones?: boolean; late: Pair }) {
  const g = m.g,
    cam = g.player.camera,
    hero = g.player as unknown as { peaceful: boolean },
    e = eyeOf(g, t);
  let done = false,
    last = g.time,
    clock = 0,
    told = 0,
    up = false,
    away = false;
  e.y -= 1.62;
  if (o.stones) {
    const c = cairn(g, t.x - Math.cos(t.yaw) * -0.75, t.z + Math.sin(t.yaw) * -0.75);
    m.after(() => c.removeFromParent());
  }
  const shoot = () => {
    if (g.time - last < 0.6) return;
    last = g.time;
    const j = judge(g, t);
    if (!j.good) {
      g.audio.play('ui_click');
      g.ui.toast(['Not yet', 'هنوز نی'], ['The edges of the picture must line up with the view behind it.', 'کنارهای عکس باید با منظره پشت سرش یکی شود.']);
      return;
    }
    done = true;
  };
  const lay = (on: boolean) => {
    up = on;
    hero.peaceful = on;
    if (!on) p.show('gone');
  };
  m.after(() => {
    lay(false);
    m.data.shoot = null;
    g.ui.over(null);
    if (cam.mode === 'photo') cam.photo(false);
  }, true);
  g.ui.over(p.el);
  m.data.shoot = shoot;
  m.goal(o.goal, ['P holds the picture up. Q looks through it.', '{P} عکس را بالا می‌گیرد. با {Q} از میانش سیل می‌کنی.']);
  await m.until((dt) => {
    clock += dt;
    const on = cam.mode === 'photo',
      far = near(m, t);
    if (on !== up) lay(on);
    if (far > 70 !== away) {
      away = far > 70;
      if (away) {
        m.goal(['Go back to where the picture was taken', 'پس به جای عکس برو']);
        m.mark('goal', e, 'objective');
      } else {
        m.goal(o.goal, ['P holds the picture up. Q looks through it.', '{P} عکس را بالا می‌گیرد. با {Q} از میانش سیل می‌کنی.']);
        if (told < 2) g.ui.unmark('goal');
      }
    }
    if (on) {
      const j = judge(g, t);
      p.show(g.input.down('KeyQ') ? 'thin' : 'full', j.good);
      g.ui.photoGood(j.good);
      p.tell(j.good ? ['The edges line up. Click!', 'کنارها یکی شد. عکس بگیر!'] : j.hint, j.score, g.settings.dari);
      if (g.input.pressed('KeyE')) shoot();
    }
    if (told === 0 && clock > 45) {
      told = 1;
      g.ui.toast(['The picture', 'عکس'], o.late);
    } else if (told === 1 && clock > 90) {
      told = 2;
      m.mark('goal', e, 'objective');
      g.ui.toast(['The picture', 'عکس'], ['The place is marked now.', 'حالا جایش نشانی شده.']);
    }
    return done;
  });
}
/** The shutter: the old picture in its own colours, and then what is there today. */
async function then(m: Run, t: Stand, p: Print, talk: Beat[]) {
  const g = m.g,
    P = g.player,
    w = p.was,
    back = { x: t.x - Math.sin(t.yaw) * 2.6, z: t.z - Math.cos(t.yaw) * 2.6 };
  m.data.shoot = null;
  g.audio.play('shutter');
  P.camera.photo(false);
  g.ui.unmark('goal');
  m.goal(null);
  g.ui.hush();
  g.audio.music('title');
  w.style.transition = 'none';
  w.style.opacity = '1';
  w.style.filter = 'sepia(1) contrast(.92) brightness(1.04)';
  g.ui.over(w);
  P.teleport(back.x, back.z, t.yaw);
  const see = { ...shotOf(g, t, 40), to: undefined };
  await m.scene([
    {
      cam: see,
      secs: 3.4,
      do: () => {
        void w.offsetWidth;
        w.style.transition = 'filter 1.8s ease-in .4s';
        w.style.filter = 'none';
      },
    },
    {
      secs: 3.4,
      do: () => {
        w.style.transition = 'opacity 3.4s ease-in-out';
        w.style.opacity = '0';
      },
    },
    ...talk,
  ]);
  g.ui.over(null);
  g.audio.music('explore');
}
const cut = (m: Run, x: number, z: number, yaw: number) => {
  m.g.player.teleport(x, z, yaw, m.g.world.floorAt(x, z));
};
/** Basir from below, so that the cliff stands behind him. */
const kid = (m: Run, b: Npc) => {
  const p = m.g.player.position;
  return m.shot(() => b.position, Math.atan2(p.x - b.position.x, p.z - b.position.z), { az: -0.5, d: 1.75, h: 0.85, look: 1.28, fov: 46, push: 0.12 });
};
export const photo: Mission = {
  id: 'photo',
  title: 'The Old Photograph',
  dari: 'عکس کهنه',
  sub: ['Stand where he stood.', 'همانجا ایستاد شو که او ایستاده بود.'],
  why: [
    'Old pictures of the cliff may show where the second painted hand was. Find the places where they were taken.',
    'شاید عکس‌های کهنه نشان بدهد که دست دوم نقاشی کجا بود. جایی را پیدا کن که عکس‌ها گرفته شده.',
  ],
  at: 'office',
  hour: 8.6,
  traffic: 0.5,
  ambient: 0.7,
  heat: false,
  sky: { season: 'autumn', weather: 'fair' },
  pay: 300,
  paid: ['from Ustad Zahra, for the old places you found', 'از استاد زهرا، برای جاهای کهنه که یافتی'],
  steps: [
    {
      id: 'office',
      back: (m) => {
        m.put(at(m, OFFICE.x, OFFICE.z, OFFICE.yaw));
        park(m, BIKE_AT.x, BIKE_AT.z, BIKE_AT.yaw);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        g.audio.music('explore');
        const yaw = CLIFF.yaw + 1.2,
          q = { x: OFFICE.x + Math.sin(yaw) * 1.55, z: OFFICE.z + Math.cos(yaw) * 1.55 };
        cut(m, OFFICE.x, OFFICE.z, yaw);
        const z = m.person('zahra', 'woman_a', Z, at(m, q.x, q.z, yaw + Math.PI));
        face(m, z);
        const c = two(
          m,
          () => P.position,
          () => z.position,
        );
        const cards = prints();
        z.root.add(cards);
        m.after(holding(z, cards));
        m.after(() => cards.removeFromParent());
        const Y = (d: number, r: number, h: number): [number, number, number] => {
          const a = CLIFF.yaw,
            x = OFFICE.x + Math.sin(a) * d - Math.cos(a) * r,
            zz = OFFICE.z + Math.cos(a) * d + Math.sin(a) * r;
          return [x, g.world.heightAt(x, zz) + h, zz];
        };
        await m.scene([
          {
            cam: { from: Y(-9, 5, 3.4), to: Y(-6.5, 3.6, 2.5), look: Y(30, -4, 3), lookTo: Y(6, -0.6, 1.5), fov: 48, fovTo: 42, dur: 8, ease: 'inout' },
            who: Z,
            text: 'My teacher took these three pictures of the cliff fifty years ago.',
            dari: 'این سه عکس صخره را استادم پنجاه سال پیش گرفته بود.',
            secs: 5.6,
          },
          { cam: c.a, who: N, text: 'Can they help us find the second hand?', dari: 'با این‌ها دست دوم را یافته می‌توانیم؟' },
          {
            cam: c.b,
            who: Z,
            text: 'Perhaps. The second hand may still have been in the cliff in those days. Then one of the pictures will show it.',
            dari: 'شاید. آن وقت دست دوم شاید هنوز در صخره بود. پس در یکی از عکس‌ها معلوم می‌شود.',
            secs: 5.2,
          },
          {
            who: Z,
            text: 'Stand where he stood, and compare each picture with the cliff. Then you will see what was there.',
            dari: 'همانجا ایستاد شو که او ایستاده بود، و هر عکس را با صخره برابر کن. باز می‌بینی آنجا چی بود.',
            secs: 7.2,
          },
          { cam: c.a, who: N, text: 'How do I find the place where he stood?', dari: 'جایی را که ایستاده بود، چطور پیدا کنم؟' },
          { cam: c.b, who: Z, text: 'At each place he left three stones, one on top of the other.', dari: 'در هر جای سه سنگ را سر به سر ماند.', secs: 5.2 },
          { cam: c.a, who: N, text: "Aren't you coming, Ustad?", dari: 'شما نمی‌آیید، استاد؟', secs: 2.2 },
          {
            cam: c.b,
            who: Z,
            text: 'My knees hurt, Jan Mohsen, and you have a motorbike. He took the first picture right here, on this hill.',
            dari: 'زانوهایم درد می‌کند، جان محسن، و تو موترسایکل داری. عکس اول را همینجا گرفت، سر همین تپه.',
            secs: 5.6,
          },
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.35));
      },
    },
    {
      id: 'cliff',
      back: async (m) => {
        m.put(at(m, OFFICE.x, OFFICE.z, CLIFF.yaw));
        park(m, BIKE_AT.x, BIKE_AT.z, BIKE_AT.yaw);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await m.guard(g.ui.fade(1, 0.2));
        const print = await develop(m, CLIFF, 'دره بامیان، ۱۳۵۲');
        cut(m, OFFICE.x - 1.6, OFFICE.z - 5.4, CLIFF.yaw);
        const f = m.person('farid', 'man_a', F, at(m, OFFICE.x - 3.4, OFFICE.z - 6.4), { look: 2 });
        face(m, f);
        f.yaw = Math.atan2(P.position.x - f.position.x, P.position.z - f.position.z);
        turn(m, f.position);
        const roll = tape(g, { x: f.position.x + 0.15, z: f.position.z + 0.1 }, { x: P.position.x - 0.05, z: P.position.z });
        m.after(roll);
        const c = two(
          m,
          () => P.position,
          () => f.position,
        );
        void g.ui.fade(0, 0.5);
        await m.scene([
          {
            cam: c.b,
            who: F,
            text: "Please don't move! You're standing on my tape measure.",
            dari: 'لطفاً شور نخور! سر فیته مترم ایستاده‌ای.',
            do: () => void f.play('talk_a', { loop: true }),
          },
          { cam: c.a, who: N, text: 'Are you building something?', dari: 'چیزی آباد می‌کنی؟' },
          {
            cam: c.b,
            who: F,
            text: "No, I'm measuring the hill. I'm Farid, from the university.",
            dari: 'نی، تپه را اندازه می‌گیرم. مه فرید استم، از پوهنتون.',
            secs: 5,
          },
          {
            cam: c.a,
            who: N,
            text: "Then maybe you can help me. Fifty years ago somebody took a picture here. I'm looking for the exact place.",
            dari: 'پس کمکم کن. پنجاه سال پیش کسی اینجا عکس گرفته. جای دقیقش را می‌پالم.',
          },
          {
            cam: c.b,
            who: F,
            text: "Hold the picture up in front of you. When it lines up with the real cliff, you're in the right place.",
            dari: 'عکس را پیش رویت بگیر. وقتی عکس و صخره راستی به هم جور آمد، جایت درست است.',
            secs: 7,
          },
        ]);
        void f.play(null);
        f.faceTo(null);
        g.ui.toast(
          ['The old picture', 'عکس کهنه'],
          [
            'P holds it up and puts it down. Walk and turn until its edges line up with the view.',
            '{P} آن را بالا و پایین می‌کند. راه برو و دور بخور تا کنارهایش با منظره یکی شود.',
          ],
        );
        await match(m, CLIFF, print, {
          goal: ['Stand where the first picture was taken', 'جایی ایستاد شو که عکس اول گرفته شده'],
          stones: true,
          late: ['Look for three stones, one on top of the other, at the edge of the hill.', 'در لب تپه سه سنگ را بپال که سر به سر مانده شده.'],
        });
        roll();
        await then(m, CLIFF, print, [
          {
            who: F,
            text: "In this picture both statues are still there! I've only ever seen the empty niches.",
            dari: 'در این عکس هر دو پیکره هنوز است! مه فقط طاق‌های خالی را دیده‌ام.',
            secs: 5,
          },
          {
            cam: () => {
              const p = P.position;
              f.root.position.set(p.x + 1.3, g.world.floorAt(p.x + 1.3, p.z - 0.6), p.z - 0.6);
              turn(m, f.position);
              face(m, f);
              f.yaw = Math.atan2(p.x - f.position.x, p.z - f.position.z);
              return two(
                m,
                () => P.position,
                () => f.position,
              ).a();
            },
            who: N,
            text: "Everything's too far away here. I can't see the hand in this one.",
            dari: 'اینجا همه چیز بسیار دور است. در این عکس دست معلوم نمی‌شود.',
            secs: 5,
          },
          {
            cam: () =>
              two(
                m,
                () => P.position,
                () => f.position,
              ).b(),
            who: F,
            text: "Were the other two taken closer to the cliff? Then I'll come and measure there too.",
            dari: 'دو عکس دیگر از نزدیک گرفته شده؟ پس مه هم می‌آیم و آنجا را اندازه می‌گیرم.',
            secs: 5,
          },
        ]);
      },
    },
    {
      id: 'niche',
      back: (m) => {
        m.put(at(m, OFFICE.x, OFFICE.z, 0.9));
        park(m, BIKE_AT.x, BIKE_AT.z, BIKE_AT.yaw);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          my = bike(m),
          r = onRoad(g, -899, -568, 5);
        m.chat([
          [
            B + ' (phone)',
            'Jan Mohsen! Ustad Zahra says I have to look for three stones. There are hundreds of stones here!',
            'جان محسن! استاد زهرا می‌گوید سه سنگ را بپالم. اینجا صدها سنگ است!',
          ],
        ]);
        await m.reach(
          ['Ride to the road below the great niche', 'به سرک پایین طاق کلان برو'],
          ['Basir is waiting there', 'بصیر آنجا منتظر است'],
          () => vec(r),
          { r: 14, stop: true, car: my, carName: ['on the motorbike', 'به موترسایکل'] },
        );
        await m.guard(g.ui.fade(1, 0.4));
        m.people.get('farid')?.remove();
        m.people.delete('farid');
        m.people.get('zahra')?.remove();
        m.people.delete('zahra');
        const print = await develop(m, NICHE, 'صلصال، ۱۳۵۲');
        const s = { x: r.x + 6, z: r.z - 8 };
        park(m, r.x + 11, r.z - 6.5, r.yaw);
        cut(m, s.x, s.z, NICHE.yaw);
        const b = m.person('basir', 'boy', B, at(m, s.x - 0.9, s.z - 1.1));
        face(m, b);
        b.yaw = Math.atan2(s.x - b.position.x, s.z - b.position.z);
        turn(m, b.position);
        const c = two(
          m,
          () => P.position,
          () => b.position,
        );
        void g.ui.fade(0, 0.5);
        await m.scene([
          {
            cam: () => kid(m, b),
            who: B,
            text: 'Is Salsal really in this picture? Show me!',
            dari: 'راستی صلصال در این عکس است؟ نشانم بده!',
            do: () => void b.play('talk_b', { loop: true }),
          },
          {
            cam: c.a,
            who: N,
            text: 'Yes, but first we have to find the place. This picture was taken from far away, with a long lens.',
            dari: 'بلی، مگر اول باید جایش را پیدا کنیم. این عکس را از دور گرفته، با لنز دراز.',
          },
          { cam: () => kid(m, b), who: B, text: "What's a long lens?", dari: 'لنز دراز چیست؟', secs: 2.2 },
          { cam: c.a, who: N, text: 'It makes faraway things look near.', dari: 'چیزهای دور را نزدیک نشان می‌دهد.', secs: 4 },
        ]);
        void b.play(null);
        b.follow(P.position, 3.2);
        g.ui.toast(['Long lens', 'لنز دراز'], ['Scroll to zoom while you hold the picture up.', 'وقتی عکس بالا است، با {Scroll} نزدیک و دور کن.']);
        await match(m, NICHE, print, {
          goal: ['Find the place of the second picture', 'جای عکس دوم را پیدا کن'],
          stones: true,
          late: [
            'It is near the road, on the side towards the cliff. Look for three stones, one on top of the other.',
            'نزدیک سرک است، طرف کوه. سه سنگ را بپال که سر به سر مانده شده.',
          ],
        });
        b.follow(null);
        await then(m, NICHE, print, [
          { secs: 0.8 },
          { who: B, text: "He's so big! Show me again.", dari: 'چقدر کلان است! باز نشانم بده.', secs: 3 },
          {
            cam: () => {
              const p = P.position;
              const a = NICHE.yaw + 0.3,
                x = p.x + Math.sin(a) * 1.5,
                z = p.z + Math.cos(a) * 1.5;
              b.root.position.set(x, g.world.floorAt(x, z), z);
              turn(m, b.position);
              face(m, b);
              b.yaw = Math.atan2(p.x - b.position.x, p.z - b.position.z);
              return two(
                m,
                () => P.position,
                () => b.position,
              ).a();
            },
            who: N,
            text: 'The statue stood there for fourteen hundred years, Basir.',
            dari: 'پیکره هزار و چارصد سال آنجا ایستاد بود، بصیر.',
            secs: 4.6,
          },
          {
            cam: () => kid(m, b),
            who: B,
            text: 'My grandmother said hello to him every morning when she was a girl.',
            dari: 'بی‌بی‌ام وقتی دختر بود، هر صبح به او سلام می‌داد.',
            secs: 5.6,
          },
          {
            cam: () =>
              two(
                m,
                () => P.position,
                () => b.position,
              ).a(),
            who: N,
            text: "The second hand isn't in this one either. The last picture shows Shahmama, the smaller statue.",
            dari: 'در این هم دست دوم نیست. عکس آخر از شهمامه است، پیکره خردتر.',
          },
        ]);
      },
    },
    {
      id: 'foot',
      back: (m) => {
        const r = onRoad(m.g, -899, -568, 5);
        m.put(at(m, r.x + 6, r.z - 8, NICHE.yaw));
        park(m, r.x + 11, r.z - 6.5, r.yaw);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await m.reach(
          ['Go to the foot of the small niche', 'به پای طاق خرد برو'],
          ['Eight hundred metres along the cliff, then up the path', 'هشتصد متر پهلوی کوه، باز از راه بالا'],
          () => vec(at(m, FOOT.x + 1, FOOT.z + 1)),
          { r: 13 },
        );
        await m.guard(g.ui.fade(1, 0.4));
        m.people.get('basir')?.remove();
        m.people.delete('basir');
        const v = P.vehicle;
        if (v) {
          g.vehicles.exit();
          if (v === bike(m)) (v as Body).place(FOOT.x + 9, FOOT.z + 6, 1.2);
        }
        const print = await m.guard(third(m));
        cut(m, FOOT.x + 7, FOOT.z + 1.6, FOOT.yaw);
        const ring = raise(P, phone());
        m.after(() => ring.end());
        ring.up(1e9, true);
        void g.ui.fade(0, 0.5);
        await m.scene([
          {
            cam: () => m.shot(() => P.position, P.yaw, { az: 0.6, d: 2.2, h: 1.6, look: 1.45, fov: 38 }),
            who: N,
            text: "Ustad, I'm at Shahmama. I can't find the three stones.",
            dari: 'استاد، پیش شهمامه استم. سه سنگ را پیدا نمی‌کنم.',
            secs: 4.8,
          },
          {
            who: Z + ' (phone)',
            text: "They're not there any more. Goats knocked them over long ago.",
            dari: 'دیگر نیست. بزها بسیار سال پیش چپه‌اش کردند.',
            secs: 5.4,
          },
          {
            who: Z + ' (phone)',
            text: "You'll have to find the place yourself. Walk slowly, and compare the picture with the cliff.",
            dari: 'باید جایش را خودت پیدا کنی. آهسته راه برو و عکس را با صخره برابر کن.',
            secs: 4.8,
          },
        ]);
        ring.down();
        await match(m, FOOT, print, {
          goal: ['Find the place of the third picture', 'جای عکس سوم را پیدا کن'],
          late: ['Compare how much rock is between the niche and the caves on the left.', 'ببین بین طاق و مغاره‌های طرف چپ چقدر سنگ است.'],
        });
        const ring2 = raise(P, phone());
        m.after(() => ring2.end());
        await then(m, FOOT, print, [
          {
            cam: () => {
              ring2.up(1e9, true);
              return m.shot(() => P.position, P.yaw, { az: 0.5, d: 2, h: 1.6, look: 1.5, fov: 34 });
            },
            who: N,
            text: "Ustad, there's a girl in this picture.",
            dari: 'استاد، در این عکس یک دختر است.',
            secs: 3.4,
          },
          {
            who: Z + ' (phone)',
            text: 'Children often stood in his pictures. What about her?',
            dari: 'در عکس‌هایش بسیار وقت اولادها ایستاده بودند. این دختر چی؟',
            secs: 4,
          },
          { do: () => card(m, print, true), secs: 1.4 },
          {
            who: N,
            text: "She's eight or nine. She's holding something wrapped in a scarf, very carefully.",
            dari: 'هشت یا نه ساله است. یک چیز را در دستمال پیچانده و بسیار به احتیاط گرفته.',
            secs: 6,
          },
          { who: Z + ' (phone)', text: 'How big is it?', dari: 'چقدر کلان است؟', secs: 2.4 },
          { who: N, text: 'As big as a hand.', dari: 'به اندازه یک دست.', secs: 3 },
          { do: () => card(m, print, false), secs: 0.8 },
        ]);
        ring2.down();
        await m.wait(0.6);
      },
    },
    {
      id: 'tea',
      back: (m) => {
        m.put(at(m, FOOT.x + 7, FOOT.z + 2, 0.6));
        park(m, FOOT.x + 9, FOOT.z + 6, 1.2);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        m.chat([
          [
            Z + ' (phone)',
            'Then that may be the second hand! We have to find this girl. Ask your uncle, he knows everybody here.',
            'پس شاید همان دست دوم باشد! باید این دختر را پیدا کنیم. از کاکایت پرسان کن، او همه را می‌شناسد.',
          ],
        ]);
        /* two rides are enough: the third is a cut */ const s = spot(g, 'tea_seat_uncle'),
          o = outside(g),
          r = onRoad(g, o.x, o.z, 3.4, 80);
        await m.wait(4.6);
        await m.guard(g.ui.fade(1, 0.6));
        park(m, r.x + Math.cos(r.yaw) * 3.2, r.z - Math.sin(r.yaw) * 3.2, r.yaw);
        m.put(o);
        const k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' });
        void k.play('sit_ground', { loop: true });
        await m.wait(0.5);
        void g.ui.fade(0, 0.6);
        await m.use(
          ['Sit down with Kaka Qurban', 'پیش کاکا قربان بشین'],
          ['Walk to him and press E', 'پیشش برو و {E} را بزن'],
          'tea_seat_player',
          ['Sit down for tea', 'برای چای بشین'],
          4.5,
        );
        const me = spot(g, 'tea_seat_player');
        await m.guard(g.ui.fade(1, 0.4));
        const print = await m.guard(third(m));
        P.teleport(me.x, me.z, Math.atan2(s.x - me.x, s.z - me.z), me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null), true);
        k.faceTo(P.position);
        m.after(() => g.ui.over(null), true);
        await m.wait(0.5);
        void g.ui.fade(0, 0.5);
        shade(m, vec(me), vec(s));
        const c = two(
            m,
            () => vec(me),
            () => vec(s),
            true,
            true,
          ),
          his = raise(k, item('tea'), true),
          mine = raise(P, item('tea'), true);
        m.after(() => {
          his.end();
          mine.end();
        }, true);
        g.audio.music('explore');
        await m.scene([
          {
            cam: c.both,
            who: N,
            text: 'Kaka, look at this picture. Do you know this girl?',
            dari: 'کاکا، این عکس را سیل کن. این دختر را می‌شناسی؟',
            do: () => {
              mine.up(1.5);
              g.audio.play('sip', { vol: 0.8 });
            },
          },
          { cam: c.b, do: () => card(m, print, true), secs: 1.2 },
          { who: K, text: "Where are my glasses? No, I don't need them. That's Gul!", dari: 'عینکم کجاست؟ نی، کار نیست. این خو گل است!', secs: 4.6 },
          {
            who: K,
            text: 'She once hit me with a snowball, and there was a stone in it! It still hurts when it rains.',
            dari: 'یک بار مرا با گلوله برفی زد، در بینش سنگ بود! هنوز وقت باران درد می‌کند.',
            secs: 5.4,
            do: () => card(m, print, false),
          },
          { cam: c.a, who: N, text: 'Where is she now?', dari: 'حالا کجاست؟', secs: 2.2 },
          {
            cam: c.b,
            who: K,
            text: "Her family left the valley in the war, like many others. Maybe she's come back. I don't know.",
            dari: 'در جنگ فامیلش از دره رفت، مثل بسیار مردم. شاید پس آمده باشد. نمی‌فهمم.',
            secs: 5,
          },
          {
            who: K,
            text: "But you're the second person today to ask me about her!",
            dari: 'مگر تو امروز نفر دوم استی که از او پرسان می‌کنی!',
            secs: 5.2,
            do: () => {
              his.up(1.6);
              g.audio.play('sip', { pos: k.position });
            },
          },
          {
            who: K,
            text: 'This morning a guest from the city was here, with a very clean car. He showed me the same picture.',
            dari: 'صبح یک مهمان از شهر آمده بود، با یک موتر بسیار پاک. همین عکس را نشانم داد.',
          },
          {
            cam: c.a,
            who: N,
            text: 'Why does he have this picture? What does he want with her?',
            dari: 'این عکس پیش او چی می‌کند؟ از او چی می‌خواهد؟',
            secs: 3.6,
          },
          {
            cam: c.b,
            who: K,
            text: "I asked him that too. He only smiled. I don't trust him.",
            dari: 'مه هم همین را پرسان کردم. فقط خنده کرد. سرش باور ندارم.',
            secs: 6,
          },
          { cam: c.both, secs: 1.8 },
        ]);
      },
    },
  ],
};
/** Shows the girl of the third picture from close by, in a scene. */
function card(m: Run, p: Print, on: boolean) {
  const g = m.g;
  g.ui.over(on ? p.detail(g, FOOT, at3(m), 0.42) : null);
}
/** Three brown cards in a fan. */
function prints() {
  const o = new THREE.Group(),
    g = new THREE.PlaneGeometry(0.135, 0.1);
  for (let i = 0; i < 3; i++) {
    const q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: [0xc9ad82, 0xb99a6c, 0xd8c19a][i], roughness: 0.7, side: THREE.DoubleSide }));
    q.rotation.z = (i - 1) * 0.3;
    q.position.set((i - 1) * 0.022, Math.abs(i - 1) * -0.006, i * 0.0015);
    q.castShadow = true;
    o.add(q);
  }
  return o;
}
