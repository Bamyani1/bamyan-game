import type { Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import { shape, type Shape } from '../../actors/animals';
import { COATS } from '../../world/animals/model';
import type { Npc, NpcModel, V3 } from '../../core/types';
import { heard, lamp, outside, phone, raise, vec } from '../kit';
import type { Mission, Run, Said } from '../run';
import { K, N, face, turn, two } from '../story';
import { item } from '../life/things';
import { pickaback, under, type Posed } from './carry';
import { Ear, Gusts, boulder, hoofs, lantern, scarf, stick, where, type Lantern } from './night';
import { SIT, gelim, pot } from './props';
const G = 'Bibi Gul',
  O = 'Omid',
  H = 'Neighbour';
/** Behind the cliff, where the last houses stand on the slope and no road goes. */
const HOUSE = { x: -41, z: -1284, yaw: -2.3 },
  START = { x: -58, z: -1250, yaw: -1.2 };
/** Where the boy may sit: three hollows, each on another side of the houses. */
const HOLLOWS = [
  { x: -102, z: -1100 },
  { x: -254, z: -1136 },
  { x: -94, z: -1376 },
];
/** The neighbours: where each one searches. None of them is near a hollow. */
const SEARCH: { model: NpcModel; look: number; at: [number, number][] }[] = [
  {
    model: 'man_a',
    look: 4,
    at: [
      [-120, -1230],
      [-150, -1200],
      [-170, -1240],
      [-130, -1262],
    ],
  },
  {
    model: 'man_c',
    look: 3,
    at: [
      [-60, -1180],
      [-85, -1165],
      [-110, -1185],
      [-80, -1205],
    ],
  },
  {
    model: 'elder_man',
    look: 4,
    at: [
      [-72, -1300],
      [-100, -1310],
      [-120, -1290],
      [-88, -1278],
    ],
  },
  {
    model: 'man_b',
    look: 1,
    at: [
      [-190, -1290],
      [-170, -1330],
      [-150, -1300],
      [-175, -1275],
    ],
  },
];
const NIGHT = 540,
  LAMB = 0.42;
const at = (m: Run, x: number, z: number, yaw = 0) => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const wind = (m: Run) => m.data.wind as Gusts,
  light = (m: Run) => m.data.light as Lantern | null;
/** Night, wind and the neighbours with their lamps. Only on a black screen. */
function slope(m: Run) {
  const g = m.g;
  m.data.wind = new Gusts(m, [9, 15]);
  wind(m).lit = 0.5;
  SEARCH.forEach((s, i) => {
    const [x, z] = s.at[0],
      n = m.person('search' + i, s.model, H, at(m, x, z, i), { look: s.look });
    lantern(m, n, 0.16);
    void (async () => {
      for (let k = 1 + i; ; k++) {
        const [a, b] = s.at[k % 4];
        await m.guard(n.walkTo(a + Math.random() * 8 - 4, b + Math.random() * 8 - 4, { stop: 1.5 }));
        await m.wait(2 + Math.random() * 4);
      }
    })().catch(() => {});
  });
}
/** The lamb, as small as it is: three weeks old, with a head too big for it. */
export async function lambkin(m: Run): Promise<Shape> {
  const s = await m.guard(shape(m.g, 'sheep', { ...COATS.sheep[4], dirt: 0.3 }));
  s.root.scale.setScalar(LAMB);
  s.head?.scale.setScalar(1.22);
  m.g.engine.adopt(s.root);
  m.each((dt) => s.mixer?.update(dt), true);
  return s;
}
export const does = (s: Shape, c: 'lie' | 'idle' | 'alert') => {
  for (const a of Object.values(s.acts)) a?.stop();
  s.acts[c]?.reset().play();
};
const bleat = (m: Run, pos: V3, vol = 0.8) => m.g.audio.play('sheep', { pos, vol, rate: 1.5 + Math.random() * 0.12 });
/** The boy behind his boulder, the lamb beside him. */
async function hidden(m: Run, i: number) {
  const g = m.g,
    h = HOLLOWS[i],
    off = await m.guard(boulder(g, h.x, h.z));
  m.after(off);
  /* on the side away from the houses */ const a = Math.atan2(h.x - START.x, h.z - START.z),
    b = at(m, h.x + Math.sin(a) * 1.75, h.z + Math.cos(a) * 1.75, a + 0.5);
  const boy = m.person('omid', 'boy', O, b, { anim: 'sit_ground', look: 1 }),
    s = await lambkin(m);
  does(s, 'lie');
  const l = at(m, b.x + Math.sin(b.yaw - 0.75) * 0.52, b.z + Math.cos(b.yaw - 0.75) * 0.52);
  s.root.position.set(l.x, l.y, l.z);
  s.root.rotation.y = b.yaw + 1.5;
  g.scene.add(s.root);
  m.after(() => s.root.removeFromParent());
  m.data.lamb = s;
  return boy;
}
/** The boy on Jan Mohsen's back with the lantern in his hand, the lamb over the shoulder. */
function aback(m: Run) {
  const g = m.g,
    P = g.player as typeof g.player & Posed,
    s = m.data.lamb as Shape,
    { pack, hand } = pickaback(g, m.people.get('omid')!),
    l = lamp(true);
  (l.children.at(-1) as THREE.Sprite).scale.setScalar(1.15);
  l.position.copy(hand).add(new THREE.Vector3(0, -0.33, 0));
  pack.add(l);
  does(s, 'lie');
  s.root.position.set(-0.23, 0.2, 0.2);
  s.root.rotation.set(-0.12, -0.35, 0.1);
  pack.add(s.root);
  P.carry(new THREE.Group());
  /* walks as with a load; the load itself sits higher */ g.player.root.add(pack);
  const beam = g.heritage.lantern(true),
    v = new THREE.Vector3();
  let sway = 0;
  const pose = (q: Rig) => under(q, v);
  const posed = (q: Rig) => {
    q.local('Spine2', v);
    sway += ((m.data.tilt ?? 0) - sway) * 0.1;
    pack.position.set(v.x, v.y - 0.24, v.z - 0.23);
    pack.rotation.set(0.2, 0, sway * 0.3 * Math.sin(g.time * 3.1));
    if (beam)
      g.player.root.localToWorld(
        beam.pos
          .copy(l.position)
          .add(new THREE.Vector3(0.12, 0.2, 0.3))
          .applyEuler(pack.rotation)
          .add(pack.position),
      );
  };
  P.pose = pose;
  P.posed = posed;
  let on = true;
  return () => {
    if (!on) return;
    on = false;
    g.heritage.lantern(false);
    if (P.pose === pose) {
      P.pose = P.posed = null;
      const q = P.rig;
      if (q) {
        q.palms[0].w = q.palms[1].w = 0;
        q.bend = 0;
      }
    }
    P.carry(null);
    pack.removeFromParent();
    s.root.removeFromParent();
  };
}
export const lamb: Mission = {
  id: 'lamb',
  title: 'The Lost Lamb',
  dari: 'برهٔ گم‌شده',
  sub: ['Call him, then stand still and listen.', 'صدایش کن، باز ایستاد شو و گوش بگیر.'],
  why: [
    "Gul's grandson Omid went up the mountain for a lost lamb and has not come home. Find him.",
    'امید، نواسه گل، پشت یک بره گم‌شده به کوه رفته و پس نیامده. پیدایش کن.',
  ],
  at: 'teahouse_door',
  hour: 20.6,
  traffic: 0.1,
  ambient: 0.2,
  heat: false,
  sky: { season: 'autumn', weather: 'windy' },
  pay: 300,
  paid: ['from Gul, who would not take no for an answer', 'از گل، که هر چه گفتی نی، قبول نکرد'],
  steps: [
    {
      id: 'call',
      back: (m) => {
        m.put(outside(m.g));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        g.audio.music('explore');
        const ring = raise(P, phone());
        m.after(() => ring.end());
        ring.up(1e9, true);
        const s =
            (az: number, d = 2.2, fov = 36) =>
            () =>
              m.shot(() => P.position, P.yaw, { az, d, h: 1.6, look: 1.48, fov }),
          W = 'A woman (phone)';
        await m.scene([
          { cam: s(-0.5, 3.4, 44), who: W, text: 'Is this the number from the wall in the bazaar?', dari: 'این همان نمبر سر دیوار بازار است؟', secs: 3 },
          { who: N, text: 'Yes. Are you Gul, who threw the snowballs?', dari: 'بلی. شما گل استین که برف‌جنگی می‌کرد؟', secs: 3.6 },
          {
            cam: s(0.45),
            who: W,
            text: "Yes, I'm Gul. But that can wait. My grandson Omid hasn't come home!",
            dari: 'بلی، مه گل استم. مگر آن گپ باشد. نواسه‌ام امید خانه نیامده!',
            secs: 7,
          },
          {
            who: W,
            text: 'He brought the sheep down, counted them, and went up the mountain again.',
            dari: 'گوسفندها را پایین آورد، حساب کرد و پس به کوه بالا رفت.',
          },
          { cam: s(-0.35, 1.9, 34), who: N, text: 'How many were missing?', dari: 'چند تا کم بود؟', secs: 2.6 },
          { who: W, text: "One lamb, the smallest. He's only nine years old.", dari: 'یک بره، از همه خردتر. او فقط نه ساله است.', secs: 4.8 },
          { cam: s(0.5, 2, 34), who: N, text: 'Where are you, Khala?', dari: 'شما کجا استین، خاله؟', secs: 2.4 },
          {
            who: W,
            text: "Behind the cliff, where the road ends. Bring a lantern. It's dark, and the mountain is big.",
            dari: 'پشت کوه، جایی که سرک خلاص می‌شود. یک اریکین بیار. تاریک است و کوه کلان است.',
            secs: 6.2,
          },
          { secs: 0.8 },
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.6));
        ring.end();
      },
    },
    {
      id: 'search',
      back: (m) => {
        m.put(at(m, START.x, START.z, START.yaw));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          I = g.input,
          W = g.world;
        slope(m);
        m.put(at(m, START.x, START.z, START.yaw));
        const n = (m.data.spot = Math.floor(Math.random() * HOLLOWS.length)),
          boy = await hidden(m, n),
          B = boy.position,
          L = (m.data.light = lantern(m, P)),
          w = wind(m);
        g.audio.music('tense');
        const kp = at(m, START.x - 2.1, START.z + 0.9),
          man = m.person('man', 'man_a', H, { ...kp, yaw: 1 }, { look: 1 }),
          ml = lantern(m, man);
        face(m, man);
        turn(m, man.position);
        const c = two(
          m,
          () => P.position,
          () => man.position,
        );
        await m.wait(0.4);
        void g.ui.fade(0, 0.8);
        await m.scene([
          {
            cam: () => {
              const p = P.position,
                over = (x: number, h: number, z: number): [number, number, number] => [p.x + x, Math.max(p.y + h, W.floorAt(p.x + x, p.z + z) + 2.2), p.z + z];
              /* above the grass of the slope */ return {
                from: over(-9, 3.4, 4.4),
                to: over(-7.8, 2.9, 3.9),
                look: [p.x + 8, p.y - 2.9, p.z - 3.4],
                fov: 46,
                dur: 7,
                ease: 'linear',
              };
            },
            who: H,
            text: "You're the man from the wall in the bazaar? Good. There are five of us. Six, with you.",
            dari: 'تو نفر دیوار بازار استی؟ خوب شد. ما پنج نفر استیم. همرای تو شش شدیم.',
            secs: 6,
          },
          { cam: c.a, who: N, text: 'Where did he go up?', dari: 'از کدام طرف بالا رفت؟', secs: 2.4 },
          {
            cam: c.b,
            who: H,
            text: "We don't know. Call his name, then stand still. When you walk, you only hear your own steps.",
            dari: 'نمی‌دانیم. نامش را صدا کن، باز ایستاد شو. وقتی راه می‌روی، فقط صدای پای خودت را می‌شنوی.',
            secs: 6.6,
          },
          { who: H, text: "And when the wind blows, don't run, or your lantern will go out.", dari: 'وقتی باد آمد، ندو، که اریکینت گل می‌شود.', secs: 4.6 },
          { secs: 0.4 },
        ]);
        man.faceTo(null);
        L.grab();
        void (async () => {
          await m.guard(man.walkTo(START.x - 10, START.z + 34, { stop: 2 }));
          await m.guard(man.walkTo(-95, -1238, { stop: 2 }));
        })().catch(() => {});
        void ml;
        P.camera.yaw = P.yaw;
        const ear = (m.data.ear = new Ear(m));
        let cool = 0,
          wait = -1,
          calls = 0,
          found = 0,
          dark = false,
          strike = 0,
          told = 0,
          own = 0,
          heard: Pair = ['H calls his name. Then stand still and listen.', 'با {H} صدایش کن. باز ایستاد شو و گوش بگیر.'];
        const goal = () =>
          dark
            ? m.goal(['Light the lantern', 'اریکین را روشن کن'], ['E strikes a match. Not while the wind blows.', '{E} گوگرد می‌زند. وقت باد نی.'])
            : m.goal(['Find Omid', 'امید را پیدا کن'], heard);
        goal();
        g.ui.toast(
          ['Call him', 'صدایش کن'],
          [
            'Press H. Then stand still and listen. The bright part of the ring shows where the answer came from.',
            '{H} را بزن. باز ایستاد شو و گوش بگیر. طرف روشن حلقه نشان می‌دهد که جواب از کجا آمد.',
          ],
        );
        /* on the way: his scarf, his stick, the prints of the lamb */ const S = { x: START.x, z: START.z },
          len = flat(S, B),
          ux = (B.x - S.x) / len,
          uz = (B.z - S.z) / len,
          on = (f: number, side: number) => at(m, S.x + ux * len * f - uz * side, S.z + uz * len * f + ux * side);
        const clue = (id: string, o: THREE.Object3D, p: { x: number; y: number; z: number }, say: [string, string]) => {
          o.position.set(p.x, p.y + 0.01, p.z);
          o.rotation.y = p.x;
          g.scene.add(o);
          g.engine.adopt(o);
          m.after(() => {
            o.removeFromParent();
            g.interact.remove('clue-' + id);
          });
          const q = vec(p);
          let seen = false;
          g.interact.add({
            id: 'clue-' + id,
            pos: q,
            r: 2.4,
            label: ['Look', 'سیل کن'],
            priority: 4,
            enabled: () => seen,
            run: () => {
              g.interact.remove('clue-' + id);
              g.ui.unmark('clue-' + id);
              found++;
              g.audio.play('pickup');
              if (id !== 'hoofs') {
                o.removeFromParent();
                g.audio.play('cloth');
              }
              m.chat([[N, ...say]]);
              heard =
                id === 'hoofs'
                  ? ['Follow the small prints', 'پشت جای پاهای خرد برو']
                  : ['You are going the right way. Call again.', 'راهت درست است. باز صدا کن.'];
              goal();
            },
          });
          m.each(() => {
            if (!seen && L.k > 0.3 && q.distanceTo(P.position) < 7.5) {
              seen = true;
              g.ui.mark({ id: 'clue-' + id, pos: q, kind: 'place', label: ['?', '؟'] });
            }
          });
        };
        clue('scarf', scarf(), on(0.3, 4), ["A small blue scarf. It's his.", 'یک دستمال خرد آبی. از خودش است.']);
        clue('stick', stick(), on(0.55, -5), ['His stick. He must be carrying the lamb in both arms.', 'چوبش. حالا بره را با هر دو دست گرفته.']);
        const h0 = on(0.74, 2);
        m.after(hoofs(g, h0, { x: B.x + ux * 0.4, z: B.z + uz * 0.4 }));
        clue('hoofs', new THREE.Group(), h0, ['Small hoof prints, and small shoe prints beside them.', 'جای پای بره، و پهلویش جای بوت‌های خرد.']);
        m.after(() => {
          g.ui.meter(null);
          g.ui.timer(null);
        }, true);
        g.interact.add({
          id: 'match',
          pos: () => P.position,
          r: 9,
          label: ['Strike a match', 'گوگرد بزن'],
          priority: 9,
          enabled: () => dark && strike <= 0 && Math.hypot(P.velocity.x, P.velocity.z) < 0.6,
          run: () => {
            strike = 1.7;
            g.audio.play('sickle', { pos: P.position, vol: 0.3, rate: 1.9 });
          },
        });
        m.after(() => g.interact.remove('match'), true);
        await m.until((dt) => {
          const d = flat(P.position, B),
            v = Math.hypot(P.velocity.x, P.velocity.z),
            hard = w.s;
          w.lit = 0.25 + 0.75 * L.k;
          cool -= dt;
          /* the flame */ if (!dark) {
            const lose = hard > 0.4 && v > 2.1 ? 0.62 * hard : hard > 0.4 && v > 0.5 && !P.crouching ? 0.1 * hard : -0.3;
            L.k = Math.max(0, Math.min(1, L.k - lose * dt));
            if (hard > 0.4 && lose < 0) L.k = Math.min(L.k, 0.72 + 0.12 * Math.sin(g.time * 17));
            g.ui.meter(
              L.k > 0.75
                ? ['The flame is steady', 'شعله آرام می‌سوزد']
                : hard > 0.4 && lose > 0
                  ? ['The wind is taking the flame. Stand still!', 'باد شعله را می‌برد. ایستاد شو!']
                  : hard > 0.4
                    ? ['You are keeping the wind off the flame', 'شعله را از باد نگاه می‌کنی']
                    : ['The flame is coming back', 'شعله پس جان می‌گیرد'],
              L.k,
              L.k < 0.45 ? 1 : 0,
            );
            if (L.k <= 0) {
              dark = true;
              g.audio.play('swing', { vol: 0.3, rate: 0.6 });
              g.ui.meter(null);
              goal();
            }
          } else if (strike > 0) {
            strike -= dt;
            if (v > 0.8 || hard > 0.4) {
              strike = 0;
              m.chat([
                [
                  N,
                  hard > 0.4 ? 'The wind blew out the match.' : 'I have to stand still to light it.',
                  hard > 0.4 ? 'باد گوگرد را گل کرد.' : 'باید ایستاد باشم تا روشنش کنم.',
                ],
              ]);
            } else if (strike <= 0) {
              dark = false;
              L.k = 0.4;
              goal();
            } else L.k = 0.12 * Math.sin((1.7 - strike) * 1.8);
            if (strike <= 0 && dark) L.k = 0;
          }
          /* the call */ if (I.pressed('KeyH') && cool <= 0 && P.state === 'foot') {
            cool = 4.4;
            calls++;
            L.shout = 1.2;
            wait = 1.7 + Math.min(1.1, d / 200);
            void g.ui.say(N, calls % 3 ? 'Omiiid!' : 'Omid! Answer me!', calls % 3 ? 'امیــــد!' : 'امید! جواب بده!', 1.4);
          }
          if (wait > 0 && (wait -= dt) <= 0) {
            const yaw = Math.atan2(B.x - P.position.x, B.z - P.position.z);
            if (hard > 0.35) {
              heard = ['The wind was too loud. Wait until it drops, then call again.', 'صدای باد از جواب بلندتر بود. صبر کن تا بگذرد.'];
              goal();
            } else if (v > 0.6) {
              heard = ['You only heard your own steps. Stand still after you call.', 'فقط صدای پای خودت را شنیدی. بعد از صدا کردن ایستاد شو.'];
              goal();
            } else {
              const half = Math.min(0.95, 0.12 + d * 0.0036),
                miss = (Math.random() - 0.5) * half * 0.9;
              own = 0;
              ear.show(yaw + miss, half, 3.4);
              const q = P.position.clone().add(new THREE.Vector3(Math.sin(yaw), 0.05, Math.cos(yaw)).multiplyScalar(Math.min(d, 13)));
              bleat(m, q, Math.max(0.16, 0.95 - d / 260));
              {
                const [e, f] = where(P.camera.yaw, yaw + miss),
                  k = d > 150 ? 0 : d > 70 ? 1 : d > 25 ? 2 : 3;
                heard = [
                  `A lamb, ${e}, ${['far away', 'not far away', 'near', 'very near'][k]}`,
                  `صدای بره، ${f}، ${['بسیار دور', 'نی چندان دور', 'نزدیک', 'بسیار نزدیک'][k]}`,
                ];
              }
              goal();
            }
          }
          /* near him it calls by itself */ own += dt;
          if (d < 24 && own > 6.5 && hard < 0.3) {
            own = 0;
            bleat(m, B, 0.6);
            ear.show(Math.atan2(B.x - P.position.x, B.z - P.position.z), 0.35, 1.6);
          }
          /* the night */ const cold = (m.data.cold = (m.data.cold ?? 0) + dt);
          if (told === 0 && cold > 120) {
            told = 1;
            m.chat([[H, 'Omiiid! He is not here!', 'امیــــد! اینجا نیست!']]);
          }
          if (told === 1 && cold > 270) {
            told = 2;
            m.chat([[H, 'It smells of snow. Hurry!', 'بوی برف می‌آید. زود شوین!']]);
          }
          if (told === 2 && cold > NIGHT - 90) {
            told = 3;
            g.ui.toast(['Hurry', 'زود شو'], ['The neighbours will find him before you.', 'همسایه‌ها نزدیکش رسیده‌اند.']);
          }
          if (cold > NIGHT - 90) g.ui.timer(Math.max(0, NIGHT - cold));
          if (cold > NIGHT)
            m.fail([
              'The neighbours found Omid first. He is safe at home. Try again to find him yourself.',
              'همسایه‌ها امید را پیش از تو پیدا کردند. او جور و سلامت خانه است. باز کوشش کن که خودت پیدایش کنی.',
            ]);
          return d < 4.2 && !dark && Math.abs(P.position.y - B.y) < 2.5;
        });
        g.ui.meter(null);
        g.ui.timer(null);
        m.data.gone = n + 1;
        g.ui.objective(null);
        const a = Math.atan2(B.x - P.position.x, B.z - P.position.z);
        boy.faceTo(P.position);
        void a;
      },
    },
    {
      id: 'home',
      back: async (m) => {
        if (m.data.light) return;
        const i = Math.max(0, Math.min(HOLLOWS.length - 1, (m.data.from ?? 1) - 1)),
          h = HOLLOWS[i],
          a = Math.atan2(h.x - START.x, h.z - START.z);
        slope(m);
        m.data.spot = i;
        await hidden(m, i);
        m.put(at(m, h.x + Math.sin(a) * 3.2, h.z + Math.cos(a) * 3.2, a + Math.PI));
        m.data.light = lantern(m, m.g.player);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          W = g.world,
          boy = m.people.get('omid')!,
          B = boy.position,
          w = wind(m),
          h = HOLLOWS[m.data.spot];
        const a = Math.atan2(h.x - START.x, h.z - START.z);
        await m.guard(g.ui.fade(1, 0.35));
        const me = at(m, B.x + Math.sin(a + 0.5) * 1.6, B.z + Math.cos(a + 0.5) * 1.6);
        P.teleport(me.x, me.z, Math.atan2(B.x - me.x, B.z - me.z), me.y);
        turn(m, B);
        light(m)!.grab();
        boy.faceTo(P.position);
        boy.yaw = Math.atan2(P.position.x - B.x, P.position.z - B.z);
        await m.wait(0.3);
        void g.ui.fade(0, 0.5);
        const s = m.data.lamb as Shape;
        const c = {
          b: () => m.shot(() => B, boy.yaw, { az: 0.35, d: 1.7, h: 0.95, look: 0.62, fov: 38 }),
          a: () => m.shot(() => P.position, P.yaw, { az: 0.4, d: 1.7, h: 1.15, look: 1.45, fov: 38 }),
          both: () => m.shot(() => B.clone().lerp(P.position, 0.5), boy.yaw + Math.PI / 2, { az: 0.2, d: 4, h: 1.35, look: 0.95, fov: 44 }),
        };
        bleat(m, s.root.position, 0.6);
        await m.scene([
          { cam: c.b, who: O, text: 'Not so loud! The lamb has only just stopped shaking.', dari: 'آهسته! لرزش بره همین حالا بند شد.', secs: 3.8 },
          { cam: c.a, who: N, text: 'You must be Omid.', dari: 'تو امید استی.', secs: 2 },
          {
            cam: c.b,
            who: O,
            text: "Yes. I'll come home when she can walk. She's only three weeks old.",
            dari: 'بلی. وقتی راه رفته توانست، خانه می‌آیم. فقط سه هفته عمر دارد.',
            secs: 5.8,
          },
          { cam: c.a, who: N, text: 'And your foot?', dari: 'پایت چی شده؟', secs: 2 },
          { cam: c.b, who: O, text: "It hurts. But I won't leave her here.", dari: 'درد می‌کند. مگر بره را اینجا نمی‌مانم.', secs: 4 },
          {
            cam: c.both,
            who: N,
            text: "Nobody's staying here. I'll carry you, and you carry the lamb and the lantern.",
            dari: 'هیچ‌کس اینجا نمی‌ماند. مه ترا می‌برم، تو بره و اریکین را بگیر.',
            secs: 5.4,
          },
          { secs: 0.6 },
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.5));
        light(m)?.end();
        m.data.light = null;
        const drop = (m.data.drop = aback(m));
        m.after(drop);
        const home = at(m, HOUSE.x, HOUSE.z),
          to = Math.atan2(home.x - P.position.x, home.z - P.position.z);
        P.setControl(true);
        const out = at(m, h.x + Math.sin(to) * 3.4, h.z + Math.cos(to) * 3.4);
        P.teleport(out.x, out.z, to, out.y);
        P.camera.release();
        P.camera.yaw = to;
        P.camera.pitch = -0.12;
        g.ui.letterbox(false);
        g.ui.hud(true);
        await m.wait(0.3);
        void g.ui.fade(0, 0.6);
        const GOAL: Pair = ['Carry Omid home', 'امید را خانه ببر'],
          HOW: Pair = ['The lamp at the house shows the way. Stand still when the wind pushes.', 'چراغ خانه راه را نشان می‌دهد. وقتی باد تیله کرد، ایستاد شو.'];
        m.goal(GOAL, HOW);
        P.mount = { walk: 2.1, run: 2.1, turn: 6 };
        m.after(() => (P.mount = null), true);
        m.mark('goal', home, 'objective', ['The house', 'خانه']);
        const bg = m.person('bibi', 'woman_a', G, { ...home, yaw: to + Math.PI }, { look: 5 });
        lantern(m, bg, 0.3);
        m.after(() => g.ui.meter(null), true);
        let tilt = 0,
          rest = 0,
          part = 0;
        const len = flat(P.position, home);
        m.data.tilt = 0;
        const TALK: Said[][] = [
          [
            [O, 'Are you the man who wrote on the wall?', 'تو همان نفر استی که سر دیوار نوشته کرد؟'],
            [N, 'Yes, I wrote my number on it.', 'بلی، نمبرم را سرش نوشته کردم.'],
            [O, 'Grandmother read it four times. She forgot the bread, and it burned.', 'بی‌بی چهار دفعه خواندش. نان از یادش رفت و سوخت.'],
          ],
          [
            [O, 'Is the lamb too heavy for you?', 'بره برت سنگین نیست؟'],
            [N, 'The lamb is light. But what did you eat today?', 'بره سبک است. مگر تو امروز چی خوردی؟'],
            [O, 'Everything!', 'هر چیز!'],
          ],
          [
            [O, 'The lamb has no name yet.', 'بره هنوز نام ندارد.'],
            [N, 'We found our way with a light. Call her Roshana. It means light.', 'با روشنی راه را یافتیم. نامش را روشنا بمان.'],
            [O, 'Roshana. She likes it.', 'روشنا. خوشش آمد.'],
          ],
          [
            [
              O,
              "Grandmother hid something in the cliff long ago. But I'm not supposed to talk about it.",
              'بی‌بی بسیار سال پیش یک چیز را در صخره پنهان کرده. مگر نباید بگویم.',
            ],
            [N, "Then don't tell me. I'll ask her myself.", 'پس نگو. از خودش پرسان می‌کنم.'],
          ],
        ];
        await m.until((dt) => {
          const v = Math.hypot(P.velocity.x, P.velocity.z),
            f = 1 - flat(P.position, home) / len;
          if (rest > 0) {
            rest -= dt;
            if (rest <= 0) {
              P.setControl(true);
              m.goal(GOAL, HOW);
            }
          }
          const push = w.s > 0.4 && v > 0.5 ? 0.42 * w.s : 0,
            steep = v > 0.6 ? Math.max(0, W.slopeAt(P.position.x, P.position.z) - 0.42) * 0.5 : 0;
          tilt = Math.max(0, Math.min(1, tilt + (push || steep ? push + steep : -0.4) * dt));
          m.data.tilt = tilt;
          w.lit = 1;
          g.ui.meter(
            tilt < 0.15
              ? ['You stand firm', 'محکم ایستاده‌ای']
              : push
                ? ['The wind pushes. Stand still!', 'باد تیله می‌کند. ایستاد شو!']
                : steep
                  ? ['Steep. Stop and rest a moment', 'سربالایی است. ایستاد شو و کمی دم بگیر']
                  : ['You find your feet again', 'پس محکم شدی'],
            tilt,
            1,
          );
          if (tilt >= 1 && rest <= 0) {
            tilt = 0.55;
            rest = 2.6;
            P.setControl(false);
            g.audio.play('land', { pos: P.position });
            m.goal(['Get your breath back', 'دم بگیر'], ['Omid is heavier than he looks', 'امید از آنکه معلوم می‌شود، سنگین‌تر است']);
            m.chat([[O, 'Please go slower. The lamb is afraid.', 'کاکا، لطفاً آهسته‌تر برو. بره می‌ترسد.']]);
          }
          if (part < TALK.length && f > 0.05 + part * 0.22) m.chat(TALK[part++]);
          return flat(P.position, home) < 3.6;
        });
        g.ui.unmark('goal');
        g.ui.meter(null);
        if (g.ui.talking) await heard(m, 7);
        m.data.gone = 9;
      },
    },
    {
      id: 'tea',
      back: async (m) => {
        const home = at(m, HOUSE.x, HOUSE.z);
        if (m.data.drop) return;
        slope(m);
        m.person('bibi', 'woman_a', G, { ...home, yaw: HOUSE.yaw }, { look: 5 });
        m.person('omid', 'boy', O, home, { look: 1 });
        m.data.lamb = await lambkin(m);
        m.after(() => (m.data.lamb as Shape).root.removeFromParent());
        m.put(at(m, HOUSE.x - 2, HOUSE.z));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await m.guard(g.ui.fade(1, 0.6));
        g.ui.hush();
        m.data.drop?.();
        m.people.get('bibi')?.remove();
        for (let i = 0; i < SEARCH.length; i++) m.people.get('search' + i)?.remove();
        const Y = HOUSE.yaw,
          q = (r: number, f: number, yaw = 0) => at(m, HOUSE.x - Math.cos(Y) * r + Math.sin(Y) * f, HOUSE.z + Math.sin(Y) * r + Math.cos(Y) * f, Y + yaw);
        const b = m.person('bibi', 'woman_a', G, q(0, 0), { anim: SIT, look: 5 }),
          o = m.person('omid', 'boy', O, q(-1.15, 0.15, 0.35), { anim: 'sit_ground', look: 1 }),
          s = m.data.lamb as Shape,
          me = q(0.35, 1.9, Math.PI);
        P.teleport(me.x, me.z, Y + Math.PI, me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null));
        g.scene.add(s.root);
        const l = q(-0.75, 0.75, 0.6);
        s.root.position.set(l.x, l.y, l.z);
        s.root.rotation.set(0, l.yaw, 0);
        does(s, 'lie');
        const la = lamp(true),
          lp = q(0.75, 0.85);
        la.position.set(lp.x, lp.y, lp.z);
        g.scene.add(la);
        const beam = g.heritage.lantern(true);
        if (beam) beam.pos.set(lp.x, lp.y + 0.75, lp.z);
        m.after(() => {
          la.removeFromParent();
          g.heritage.lantern(false);
        });
        m.after(gelim(g, q(-0.25, 0.75), 2.5, 2.7, 3.4));
        const tp = pot(),
          t0 = q(0.3, 0.7);
        tp.position.set(t0.x, t0.y + 0.03, t0.z);
        tp.rotation.y = Y + 2;
        g.scene.add(tp);
        m.after(() => tp.removeFromParent());
        const mine = raise(P, item('tea'), true),
          hers = raise(b, item('tea'), true);
        m.after(() => {
          mine.end();
          hers.end();
        });
        g.audio.music('explore');
        m.data.wind.lit = 0.6;
        await m.wait(0.5);
        void g.ui.fade(0, 0.8);
        const c = two(
            m,
            () => P.position,
            () => b.position,
            true,
          ),
          shoes = (): ReturnType<Run['shot']> => m.shot(() => P.position, P.yaw, { az: 0.5, d: 1.5, h: 0.55, look: 0.12, fov: 36 });
        await m.scene([
          {
            cam: c.both,
            who: G,
            text: 'Omid! Thank God. The lamb sleeps in the stable tonight, and you sleep in the house.',
            dari: 'امید! خدا را شکر. امشب بره در طویله خو می‌شود و تو در خانه.',
            secs: 6.4,
          },
          {
            cam: () => m.shot(() => o.position, o.yaw, { az: -0.4, d: 1.7, h: 0.9, look: 0.65, fov: 38 }),
            who: O,
            text: "Her name is Roshana, Bibi. Can't she sleep beside me?",
            dari: 'نامش روشنا است، بی‌بی. پهلوی مه خو شده نمی‌تواند؟',
            secs: 4.2,
          },
          {
            cam: c.b,
            who: G,
            text: 'Drink, the tea is hot. You brought my grandson home. Thank you.',
            dari: 'بنوش، چای گرم است. نواسه‌ام را خانه آوردی. تشکر.',
            secs: 4.8,
            do: () => g.audio.play('pour', { pos: b.position }),
          },
          { cam: shoes, secs: 2.6, do: () => mine.up(1.6) },
          {
            cam: c.b,
            who: G,
            text: "You walked all this way in the dark for him. I won't forget that.",
            dari: 'از خاطر او این همه راه را در تاریکی پیاده آمدی. از یادم نمی‌رود.',
            secs: 3,
          },
          {
            cam: c.a,
            who: N,
            text: "Khala, I've been looking for you because of the old photograph. A man with a clean car is looking for you too.",
            dari: 'خاله، مه به خاطر آن عکس کهنه شما را می‌پالیدم. یک نفر با موتر پاک هم شما را می‌پالد.',
            secs: 5.8,
          },
          {
            cam: c.b,
            who: G,
            text: 'I know. I read your words on the wall. Has Qurban really forgiven me?',
            dari: 'می‌فهمم. نوشته‌ات را سر دیوار خواندم. راستی قربان مرا بخشیده؟',
            secs: 5.2,
          },
          { cam: c.a, who: N, text: 'Yes. It only took him fifty years.', dari: 'بلی. فقط پنجاه سال طول کشید.', secs: 4.6 },
          {
            cam: c.b,
            who: G,
            text: "I'll tell you about the photograph. But first we have to get our potatoes down before the frost. Ask me after that.",
            dari: 'گپ عکس را برایت می‌گویم. مگر اول باید کچالو پیش از یخ‌زدن پایین برسد. بعد از آن پرسان کن.',
            secs: 4.4,
          },
          { secs: 1.6 },
        ]);
        m.data.lamb && s.root.removeFromParent();
      },
    },
  ],
};
