import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Person } from '../../../../actors/person';
import { num, type Pair } from '../../../../core/read';
import type { CameraShot, Npc, V3 } from '../../../../core/types';
import { lamp, raise, spot, vec, type Spot } from '../../../kit';
import { item, mats, mesh, once } from '../../../life/things';
import type { Beat, Run } from '../../../run';
import { turn, two } from '../../../story';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { Rumour, type Icon, type Row } from '../../pieces/rumour';
import { samples } from '../../props';
import { B, HERO, N, K, MATE } from '../../words';
import { Escort } from './fight';
import { Shadow, type P2 } from './follow';
import {
  ASK,
  BAITS,
  CHART,
  DO,
  EVENING,
  FACTS,
  FATE,
  FRIENDS,
  GOAL,
  GUARD,
  HILL,
  HINT,
  LAST,
  MARK,
  ME,
  MISSION,
  NOT,
  NOTES,
  NUDGE,
  PAGE,
  PAL,
  PATH,
  PLACES,
  SEARCH,
  SECOND,
  TALK,
  TEA,
  TEACH,
  THIRD,
  TIP,
  TWICE,
  WHO,
  WINDOW,
  YES,
  lie,
  type Friend,
  type Place,
} from './words';
type Said = readonly [who: string, en: string, fa?: string, secs?: number];
interface Keep {
  told: Partial<Record<Friend, Place>>;
  /** the riddle of the first evening is solved */ solved?: boolean;
  notes: (keyof typeof NOTES)[];
  wrong: number;
  fate?: number;
}
const keep = (m: Run) => (m.data.keep ??= { told: {}, notes: [], wrong: 0 }) as Keep,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const ORDER: Friend[] = ['daud', 'sima', 'anwar'],
  SPOTS: Place[] = ['bus', 'field', 'market'],
  ICON: Record<Friend | Place, Icon> = { daud: 'bus', sima: 'cross', anwar: 'scissors', bus: 'stop', field: 'ball', market: 'sack' };
/** Where they stand and how they look. All of them are grown up. */
const STAND: Record<Friend, P2> = { daud: [-23.2, -209.8], sima: [105, -227], anwar: [145, -229.4] },
  LOOK: Record<Friend, ['man_c' | 'woman_c' | 'man_b', number]> = { daud: ['man_c', 3], sima: ['woman_c', 2], anwar: ['man_b', 2] },
  MUSA = ['elder_man', 3] as const;
/** The three empty places, the way they are mapped, and the hill above the bazaar from where all of them can be seen. */
const AT: Record<Place, P2> = { bus: [-149, -176], field: [35, -345], market: [523, -212] },
  TOP: P2 = [-225, 8],
  LOOKING = 2.5;
/** The house of Anwar and Musa: its door, its window, and out of the wall; then the way there and the way to the guard. */
const DOOR: P2 = [-51.7, -272.4],
  WINDOW_AT: P2 = [-54.1, -274.8],
  OUT: P2 = [-0.894, 0.447],
  HOME: P2[] = [
    [96, -224],
    [86, -230],
    [84, -246],
    [82, -262],
    [80, -285],
    [76, -297],
    [45, -288],
  ],
  HOME2: P2[] = [
    [20, -277],
    [-8, -265],
    [-34, -254],
    [-50, -247.5],
    [-60, -248],
    [-62.5, -255],
    [-61.5, -267.6],
    [-58.6, -268.5],
    [-56.7, -268.9],
    [-55.2, -269.7],
    [-54.2, -271.2],
  ];
const NEWS: P2[] = [
    [-54.2, -271.2],
    [-55.2, -269.7],
    [-56.7, -268.9],
    [-59, -268.4],
    [-70, -268],
    [-86, -274],
    [-102, -279],
    [-118, -283],
    [-133, -283.5],
    [-143, -285],
    [-144.8, -290.4],
  ],
  GUARD_AT: P2 = [-146, -291.6],
  CORNER: P2 = [-137.4, -286];
/** The boys' path behind Shahr-e Gholghola, and the stones where the two friends wait. */
const PATH_AT: P2[] = [
    [1000, 698],
    [1022, 708],
    [1040, 718],
    [1060, 733],
  ],
  POST: P2 = [1083.4, 752],
  WALLS: [number, number, number][] = [
    [1081.4, 750.2, 0.87],
    [1086.6, 743.4, 0.87],
    [1076.6, 756.4, 0.87],
  ];
const names = (m: Run) => [HERO, m.data.hero === 'latif' ? N : MATE.name],
  line = (m: Run, l: Said): [string, string, string?] => {
    const [me, pal] = names(m);
    return [l[0] === ME ? me : l[0] === PAL ? pal : l[0], l[1], l[2]];
  };
const chat = (m: Run, ...l: Said[]) => m.chat(l.map((q) => line(m, q))),
  beat = (m: Run, l: Said, o: Beat = {}): Beat => {
    const [who, text, dari] = line(m, l);
    return { who, text, dari, secs: l[3], ...o };
  };
const ground = (m: Run, p: P2, yaw = 0): Spot => ({ x: p[0], z: p[1], y: m.g.world.floorAt(p[0], p[1]), yaw }),
  to = (a: P2, b: P2) => Math.atan2(b[0] - a[0], b[1] - a[1]),
  above =
    (n: { position: V3 }, up = 1.2) =>
    () =>
      V(n.position.x, n.position.y + up, n.position.z);
/** The hour of each evening. */
const hour = (m: Run, h: number) => (m.data.night as ((h: number) => void) | undefined)?.(h);
const ways = (s: { nudge: Said }, m: Run) => line(m, s.nudge);

/** The page, made once from what is kept. */
function page(m: Run): Rumour {
  return (m.data.page ??= new Rumour(m, PAGE.title, rows(m), notes(m), PAGE.notes)) as Rumour;
}
function rows(m: Run): Row[] {
  const k = keep(m),
    raid = k.told.anwar;
  return ORDER.map((f) => {
    const p = k.told[f];
    return {
      icon: ICON[f],
      ...FRIENDS[f],
      told: p && { icon: ICON[p], name: PLACES[p] },
      end: k.solved && p ? { good: p === raid, text: p === raid ? PAGE.came : PAGE.none } : undefined,
    };
  });
}
const notes = (m: Run): Pair[] => keep(m).notes.map((n) => NOTES[n]);
const learn = (m: Run, n: keyof typeof NOTES) => {
  const k = keep(m);
  if (!k.notes.includes(n)) k.notes.push(n);
  page(m).set(rows(m), notes(m));
};
/** Started in the middle for a test: what must have happened before is filled in. */
function past(m: Run) {
  const k = keep(m),
    n = m.step,
    have = (q: keyof typeof NOTES) => {
      if (!k.notes.includes(q)) k.notes.push(q);
    };
  ORDER.slice(0, n - 1).forEach((f) => {
    k.told[f] ??= SPOTS.find((p) => !Object.values(k.told).includes(p));
  });
  if (n > 4) k.solved = true;
  if (n > 7) have('anwar');
  if (n > 9) {
    have('musa');
    have('hands');
  }
  if (n > 10) have('bait');
  page(m).set(rows(m), notes(m), false);
}
/** Words on the black screen between two evenings. */
async function evening(m: Run, i: number) {
  const d = document.createElement('div'),
    [en, fa] = EVENING[i];
  d.style.cssText =
    'position:absolute;inset:0;z-index:5;display:grid;place-content:center;justify-items:center;gap:.4rem;font:500 2.6rem/1.3 Kufi;color:#eadfc9';
  d.append(Object.assign(document.createElement('div'), { textContent: en }));
  if (m.g.settings.dari)
    d.append(Object.assign(document.createElement('div'), { textContent: fa, className: 'fa', style: 'font-size:2.1rem;font-weight:600' }));
  document.querySelector('.b-fade')!.parentElement!.append(d);
  const off = () => d.remove();
  m.after(off, true);
  await m.wait(2.6);
  off();
}
const dark = (m: Run) => m.guard(m.g.ui.fade(1, 0.5)),
  light = (m: Run) => void m.g.ui.fade(0, 0.7);
const gone = (m: Run, ...ids: string[]) => {
  for (const id of ids.length ? ids : [...m.people.keys()]) {
    m.people.get(id)?.remove();
    m.people.delete(id);
  }
};
const mate = (m: Run, w: Spot, anim?: string) => {
  const l = m.data.hero === 'latif',
    n = m.person('pal', l ? 'hero' : MATE.model, names(m)[1], w, { look: l ? 0 : MATE.look, anim }) as Person;
  return n;
};
const friend = (m: Run, f: Friend, w = ground(m, STAND[f], f === 'daud' ? 0.4 : 0)) => m.person(f, LOOK[f][0], FRIENDS[f].name[0], w, { look: LOOK[f][1] });
const sit = (n: Npc, floor: number) => {
  (n as Person).floor = floor;
  void n.play('sit_ground', { loop: true });
  return n;
};
/** The three friends in the bazaar, and Daud's bus. */
function bazaar(m: Run) {
  if (m.people.has('anwar') && m.people.has('daud')) return;
  for (const f of ORDER) friend(m, f);
  m.g.vehicles.keepClear(-29.4, -213.4, 5);
  m.car('bus', 'van', { ...ground(m, [-29.4, -213.4], 1.62) }, { look: 'minibus', locked: true });
}
/** Everybody on the carpet of the tea house: the player, Kaka, the friend between them. */
function teahouse(m: Run) {
  const g = m.g,
    P = g.player,
    me = spot(g, 'tea_seat_player'),
    s = spot(g, 'tea_seat_uncle'),
    k = sit(m.person('kaka', 'elder_man', K, s), s.y);
  m.put({ ...me, yaw: Math.atan2(s.x - me.x, s.z - me.z) });
  void P.play('sit_ground', { loop: true });
  m.after(() => void P.play(null), true);
  k.faceTo(P.position);
  const w = Math.atan2(s.x - me.x, s.z - me.z),
    x = (me.x + s.x) / 2 + Math.cos(w) * 1.15,
    z = (me.z + s.z) / 2 - Math.sin(w) * 1.15,
    pal = sit(mate(m, { x, z, y: me.y, yaw: w - Math.PI / 2 }), me.y);
  return {
    k,
    pal,
    me,
    c: two(
      m,
      () => vec(me),
      () => vec(s),
      true,
      true,
    ),
    d: two(
      m,
      () => vec(me),
      () => pal.position,
      true,
      false,
    ),
  };
}
/** Before the door of the tea house, looking at Daud's bus across the road. */
const street = (m: Run) => {
  const d = spot(m.g, 'teahouse_door');
  m.put(ground(m, [d.x - Math.sin(d.yaw) * 4.6, d.z - Math.cos(d.yaw) * 4.6], 2.2));
};
/** One friend hears one lie. */
async function tell(m: Run, f: Friend) {
  const g = m.g,
    P = g.player,
    k = keep(m);
  page(m).show(true);
  const n = m.people.get(f) ?? friend(m, f),
    key = { daud: NUDGE.daud, sima: NUDGE.sima, anwar: NUDGE.anwar }[f];
  await m.use(...GOAL.tell(f), above(n), DO.talk(f), 2.8, above(n), { name: MARK.friend(f), nudge: ways({ nudge: key }, m) });
  n.faceTo(P.position);
  turn(m, n.position);
  const c = two(
    m,
    () => P.position,
    () => n.position,
  );
  await m.scene([beat(m, TALK[f].hello, { cam: c.b })]);
  m.still();
  const i = await page(m).ask(
      ASK.place(f),
      SPOTS.map((p) => ({ icon: ICON[p], text: PLACES[p] })),
      {
        check: (q) => {
          const o = ORDER.find((x) => x !== f && k.told[x] === SPOTS[q]);
          return o ? TWICE(SPOTS[q], o) : null;
        },
      },
    ),
    p = SPOTS[i];
  k.told[f] = p;
  page(m).set(rows(m));
  await m.scene([beat(m, lie(p), { cam: c.a }), beat(m, TALK[f].bye, { cam: c.b })]);
  n.faceTo(null);
}
/** Two cars of soldiers drive the last stretch to a place. Resolves when they are there. */
async function raid(m: Run, p: Place) {
  const g = m.g,
    W = g.world,
    e = V(AT[p][0], W.heightAt(...AT[p]), AT[p][1]),
    all = g.vehicles.route(V(200, W.heightAt(200, -217), -217), e) as unknown as P2[];
  let i = all.length - 1;
  for (let l = 0; i > 0 && l < 250; i--) l += Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]);
  const pts = all.slice(i),
    cars = [0, 1].map((k) => {
      const q = pts[Math.min(pts.length - 2, k ? 0 : 3)],
        r = pts[Math.min(pts.length - 1, k ? 1 : 4)];
      return m.car('raid' + k, 'hilux', { x: q[0], z: q[1], y: W.floorAt(q[0], q[1]), yaw: to(q, r) }, { color: 0x5d5646, look: 'jeep', locked: true });
    });
  cars.forEach((v, k) => v.setAi({ mode: 'path', points: pts.slice(k ? 1 : 4, pts.length - (k ? 2 : 0)), speed: 11 - k }));
  return { cars, there: () => flat(cars[0].position, { x: pts[pts.length - 1][0], z: pts[pts.length - 1][1] }) < 9 };
}
/** Three soldiers look for what is not there. */
function search(m: Run, p: Place, cars: { position: V3 }[]) {
  const g = m.g,
    [x, z] = AT[p],
    n = [0, 1, 2].map((i) => {
      const w = ground(m, [x + (i - 1) * 2.4, z + (i === 1 ? 1.4 : 0)], i * 2.1),
        o = m.person('search' + i, i % 2 ? 'looter_b' : 'looter_a', 'Guard', w, { look: 50 + i }) as Person,
        l = raise(o, lamp(true));
      l.up(1e9, true);
      m.after(() => l.end());
      return o;
    });
  void cars;
  void n[0].play('pickup', { loop: true });
  n[2].faceTo(V(x + 6, g.world.heightAt(x, z), z + 6));
  return n;
}
const stones = once(() =>
    mergeGeometries(
      [0, 1, 2].flatMap((y) =>
        Array.from({ length: 6 - y }, (_, i) => {
          const r = Math.sin(i * 12.99 + y * 78.2) * 0.5;
          return new THREE.DodecahedronGeometry(0.33, 0)
            .rotateX(r * 7)
            .rotateZ(r * 4)
            .scale(1.1 + r * 0.3, 0.68, 0.9)
            .rotateY(r * 0.8)
            .translate((i - (5 - y) / 2) * 0.54 + r * 0.1, 0.17 + y * 0.33, r * 0.12);
        }),
      ),
    )!,
  ),
  sheet = once(() => new THREE.BoxGeometry(0.44, 0.012, 0.3));
/** The stones where they hide: thick enough to stop a bullet. */
function walls(m: Run) {
  if (m.data.walls) return;
  m.data.walls = true;
  const g = m.g;
  for (const [x, z, yaw] of WALLS) {
    const o = mesh(stones(), mats().stone, x, g.world.heightAt(x, z) - 0.05, z);
    o.rotation.y = yaw;
    g.scene.add(o);
    g.engine.adopt(o);
    const c = g.physics.staticBox(x, o.position.y + 0.5, z, 1.5, 0.52, 0.26, yaw);
    m.after(() => {
      o.removeFromParent();
      g.physics.world.removeCollider(c, false);
    });
  }
}
/** Nobody but the two brothers sits in this room now. */
const empty = (m: Run) =>
  m.each(() => {
    for (const n of [...m.g.npcs.list] as (Npc & { story?: boolean })[]) if (!n.story && flat(n.position, { x: -50, z: -275.5 }) < 6) n.remove();
  });
/** Qader's map over the view: every path has its guard, and under the bazaar there is nothing. */
function chart(m: Run) {
  const d = document.createElement('div'),
    fa = m.g.settings.dari,
    t = (p: Pair, x: number, y: number, s = 15, c = '#231a12') =>
      `<text x="${x}" y="${y}" font-size="${s}" fill="${c}">${p[0]}</text>${fa ? `<text x="${x}" y="${y + s * 1.25}" font-size="${s}" font-family="Alegreya Sans, Vazirmatn, sans-serif" font-weight="700" fill="${c}">${p[1]}</text>` : ''}`,
    P = [
      'M300 120C230 150 210 210 120 226',
      'M300 120C290 180 320 210 260 262',
      'M300 120C360 160 350 220 420 240',
      'M300 120C390 110 430 150 520 140',
      'M300 120C220 90 170 110 90 100',
    ],
    G = [
      [205, 188],
      [299, 196],
      [362, 188],
      [432, 126],
      [186, 97],
    ];
  d.style.cssText =
    'position:absolute;left:2.6rem;top:9rem;transform:rotate(-1deg);width:39rem;background:#e9dcbd;padding:.8rem 1rem;box-shadow:0 1rem 3rem rgba(0,0,0,.6);z-index:2';
  d.innerHTML = `<svg viewBox="0 0 640 372" style="display:block;width:100%" font-family="Kufi" text-anchor="middle">${t(CHART.title, 90, 30, 17)}<path d="M250 128l22-34 18 12 16-26 20 24 14-8 18 32z" fill="#c9a877" stroke="#3b2a18" stroke-width="2"/>${t(CHART.fort, 300, 46)}${P.map((q) => `<path d="${q}" fill="none" stroke="#6a5238" stroke-width="3" stroke-dasharray="8 6"/>`).join('')}${G.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#a83427"/>`).join('')}${t(CHART.guard, 520, 196, 14, '#a83427')}${Array.from({ length: 9 }, (_, i) => `<rect x="${130 + i * 34}" y="${290 - (i % 3) * 3}" width="26" height="20" fill="#c9a877" stroke="#3b2a18" stroke-width="1.500"/>`).join('')}${t(CHART.bazaar, 80, 300)}<g class="none" style="opacity:0;transition:opacity .6s"><rect x="126" y="318" width="308" height="30" rx="6" fill="none" stroke="#1d6a4d" stroke-width="2.500" stroke-dasharray="5 5"/>${t(CHART.none, 534, 330, 14, '#1d6a4d')}</g></svg>`;
  m.g.ui.over(d);
  return {
    none: () => {
      (d.querySelector('.none') as HTMLElement).style.opacity = '1';
    },
    off: () => m.g.ui.over(null),
  };
}
function remember(m: Run, i: number) {
  const t = (m.g.missions as unknown as { tale?: { data: Record<string, unknown>; save?(): void } }).tale;
  if (!t) return;
  t.data.choices = { ...(t.data.choices as object | undefined), musa: i ? 'lie' : 'village' };
  t.save?.();
}

const M: TaleMission = {
  id: 's12_evenings',
  ...MISSION,
  at: 'tea_seat_player',
  hour: 16.4,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  cars: ['jeep', 'minibus'],
  pay: 0,
  sky: { season: 'autumn', weather: 'clear' },
  tale: 'sangar',
  city: 'bamyan',
  order: 12,
  needs: ['s10_hills'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  /* 1: Musa carries one last lie, 2: he is in a safe village */ brings: (m) => ({ past: { musa: keep(m).fate ? 1 : 2 } }),
  keys: [[['1', '2', '3'], 'Answer on the page', ['Stick', 'Y']], ...GUN, ...CREEP],
  warm: () => [...samples(), glowSample(), mesh(stones(), mats().stone), mesh(sheet(), mats().paper), lamp(true)],
  steps: [
    {
      id: 'tea',
      back: (m) => {
        m.data.keep = { told: {}, notes: [], wrong: 0 };
        m.put('tea_seat_player');
      },
      enter: async (m) => {
        const g = m.g,
          mine = raise(g.player, item('tea'), true);
        m.after(() => mine.end(), true);
        const { c, d } = teahouse(m);
        g.audio.music('explore');
        await m.scene([
          beat(m, TEA.waited, { cam: d.b }),
          beat(m, TEA.knew, { cam: c.a }),
          beat(m, TEA.three, { cam: c.b }),
          beat(m, TEA.plan, { cam: d.a }),
          beat(m, TEA.see),
          beat(m, TEA.sleep, { cam: c.b, do: () => mine.up(1.4) }),
        ]);
        await dark(m);
        gone(m);
        void g.player.play(null);
        bazaar(m);
        street(m);
        light(m);
      },
    },
    ...ORDER.map((f, i) => ({
      id: f,
      back: (m: Run) => {
        hour(m, 16.6);
        past(m);
        bazaar(m);
        if (i) m.put(ground(m, [STAND[ORDER[i - 1]][0] + 2.5, STAND[ORDER[i - 1]][1] + 3], 1.6));
        else street(m);
      },
      enter: (m: Run) => tell(m, f),
    })),
    {
      id: 'watch',
      back: (m) => {
        past(m);
        m.put(ground(m, TOP, LOOKING));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          k = keep(m),
          p = k.told.anwar!;
        await dark(m);
        gone(m);
        m.cars.get('bus')?.remove();
        m.cars.delete('bus');
        g.audio.music('tense');
        hour(m, 19.4);
        m.put(ground(m, TOP, LOOKING));
        P.camera.pitch = -0.2;
        const pal = mate(m, ground(m, [TOP[0] + 1.05, TOP[1] + 0.8], LOOKING));
        await evening(m, 0);
        page(m).show(true);
        page(m).left(true);
        m.after(() => page(m).left(false), true);
        light(m);
        for (const q of SPOTS) m.mark('place-' + q, V(AT[q][0], g.world.heightAt(...AT[q]) + 4, AT[q][1]), 'place', PLACES[q]);
        m.goal(...GOAL.watch, { way: false, nudge: ways({ nudge: NUDGE.watch }, m) });
        const cam = P.camera as unknown as { scope: number };
        m.each((dt) => {
          cam.scope += ((g.input.mouse.right && P.state === 'foot' ? 1 : 0) - cam.scope) * Math.min(1, dt * 8);
        });
        m.after(() => {
          cam.scope = 0;
        }, true);
        m.stay(() => V(TOP[0], P.position.y, TOP[1]), 14, GOAL.watch[0], { secs: 1e9 });
        await m.until(() => !g.ui.titled);
        chat(m, HILL.look);
        const { cars, there } = await raid(m, p);
        m.mark('cars', () => V(cars[0].position.x, cars[0].position.y + 2, cars[0].position.z), 'enemy', MARK.cars);
        chat(m, HILL.cars);
        m.teach('hill-zoom', TEACH.zoom);
        let t = 0;
        await m.until((dt) => (t += dt) > 48 || (t > 6 && there() && !g.ui.talking));
        for (const v of cars) v.setAi({ mode: 'park' });
        await m.say(...line(m, HILL.stop));
        m.did();
        const men = search(m, p, cars),
          at = () => men[1].position,
          a = Math.PI * 0.8;
        await m.scene([
          {
            ...beat(m, SEARCH[p]),
            cam: m.shot(at, a, { az: p === 'market' ? -2.2 : -1.2, d: 5.4, h: 1.7, look: 1.1, fov: 44, push: 0.5 }),
            do: () => {
              page(m).show(false);
              void men[1].play('talk_a', { loop: true });
            },
          },
        ]);
        gone(m, 'search0', 'search1', 'search2');
        page(m).show(true);
        turn(m, pal.position);
        pal.faceTo(P.position);
        const c = two(
          m,
          () => P.position,
          () => pal.position,
        );
        await m.scene([{ secs: 0.1, cam: c.both }]);
        m.still();
        const F = [...ORDER],
          was = page(m).misses;
        await page(m).ask(
          ASK.who(p),
          F.map((f) => ({ icon: ICON[f], text: FRIENDS[f].name })),
          {
            check: (i) => (k.told[F[i]] === p ? null : NOT(F[i], k.told[F[i]]!, p)),
            right: () => {
              k.solved = true;
              page(m).set(rows(m));
              return YES(p);
            },
          },
        );
        k.wrong += page(m).misses - was;
        await m.scene([beat(m, WHO.sad, { cam: c.b }), beat(m, WHO.home, { cam: c.a })]);
      },
    },
    {
      id: 'follow',
      back: (m) => {
        past(m);
        m.put(ground(m, [146.6, -226.4], -2.6));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await dark(m);
        gone(m);
        for (const id of ['raid0', 'raid1']) {
          m.cars.get(id)?.remove();
          m.cars.delete(id);
        }
        hour(m, 17.2);
        m.put(ground(m, [146.6, -226.4], -2.6));
        let n = friend(m, 'anwar');
        if (!m.tries) await evening(m, 1);
        light(m);
        page(m).show(true);
        n.faceTo(P.position);
        turn(m, n.position);
        const c = two(
          m,
          () => P.position,
          () => n.position,
        );
        if (!m.tries) await m.scene([beat(m, SECOND.school, { cam: c.a }), beat(m, SECOND.home, { cam: c.b })]);
        n.faceTo(null);
        /* the first dull stretch of the bazaar is cut */ await dark(m);
        n = friend(m, 'anwar', ground(m, [98, -225], -1.7));
        m.put(ground(m, [112, -225], -1.7));
        await m.wait(0.5);
        light(m);
        const s = new Shadow(m, n, 'anwar', line(m, SECOND.back));
        m.goal(...GOAL.follow, { way: false, nudge: ways({ nudge: NUDGE.behind }, m), left: () => n.position.x });
        m.mark('goal', above(n, 2.1), 'story', FRIENDS.anwar.name);
        m.tip = TIP.still;
        await s.walk(HOME.slice(1), [0, 2, 4]);
      },
    },
    {
      id: 'home',
      back: (m) => {
        past(m);
        hour(m, 17.9);
        friend(m, 'anwar', ground(m, HOME[6], -1.2));
        m.put(ground(m, [66, -294], -1.2));
      },
      enter: async (m) => {
        const n = m.people.get('anwar')!;
        page(m).show(true);
        const s = new Shadow(m, n, 'anwar');
        m.goal(...GOAL.follow, { way: false, nudge: ways({ nudge: NUDGE.behind }, m), left: () => n.position.x });
        m.mark('goal', above(n, 2.1), 'story', FRIENDS.anwar.name);
        m.tip = TIP.still;
        await s.walk(HOME2, m.tries > 1 ? [2] : [0, 2, 5]);
        m.g.audio.play('door', { pos: n.position });
        gone(m, 'anwar');
      },
    },
    {
      id: 'window',
      back: (m) => {
        past(m);
        m.put(ground(m, [-62, -262], 2.6));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        page(m).show(true);
        hour(m, 20);
        empty(m);
        const w = ground(m, WINDOW_AT);
        await m.reach(...GOAL.window, vec(w), { r: 1.5, foot: true, way: false, label: MARK.window, nudge: ways({ nudge: NUDGE.window }, m) });
        m.goal(...GOAL.window, { way: false });
        m.teach('low', TEACH.low, { when: () => !P.crouching, done: () => P.crouching });
        await m.until(() => P.crouching && flat(P.position, w) < 2.6);
        m.did();
        await m.guard(g.ui.fade(1, 0.3));
        const pa: P2 = [-51.7, -277],
          pb: P2 = [-49.5, -275.8],
          a = ground(m, pa, to(pa, pb)),
          b = ground(m, pb, to(pb, pa)),
          A = sit(friend(m, 'anwar', a), a.y),
          U = sit(m.person('musa', MUSA[0], 'Musa', b, { look: MUSA[1] }), b.y);
        A.faceTo(U.position);
        U.faceTo(A.position);
        const inside = (x: number, up: number, z: number, o: Spot, fov: number, h = 0.72) =>
            ({ from: [x, a.y + up, z], look: [o.x, o.y + h, o.z], fov, dur: 6, ease: 'linear' }) as CameraShot,
          c = {
            both: inside(-51.4, 1.55, -273.4, ground(m, [-50.5, -276.8]), 62, 0.5),
            a: inside(-49.6, 1.1, -274.7, a, 38, 0.52),
            b: inside(-51.3, 1.1, -275, b, 42, 0.52),
          };
        await m.wait(0.5);
        void g.ui.fade(0, 0.3);
        await m.scene([
          beat(m, WINDOW.secret, { cam: c.both }),
          beat(m, WINDOW.eat, { cam: c.b }),
          beat(m, WINDOW.school, { cam: c.a }),
          beat(m, WINDOW.bread, { cam: c.b }),
          beat(m, WINDOW.there, { cam: c.a }),
          beat(m, WINDOW.more, { cam: c.b }),
          beat(m, WINDOW.hero, { cam: m.shot(() => P.position, 0.46, { az: -0.16, d: 2.3, h: 1.25, look: 0.95, fov: 46 }) }),
        ]);
        gone(m, 'anwar', 'musa');
        learn(m, 'anwar');
      },
    },
    {
      id: 'musa',
      back: (m) => {
        past(m);
        hour(m, 20);
        m.put(ground(m, WINDOW_AT, 0.4));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        page(m).show(true);
        empty(m);
        const n = m.person('musa', MUSA[0], 'Musa', ground(m, [DOOR[0] + OUT[0] * 1.1, DOOR[1] + OUT[1] * 1.1], -0.6), { look: MUSA[1] }),
          l = raise(n, lamp(true));
        l.up(1e9, true);
        m.after(() => l.end());
        g.audio.play('door', { pos: n.position });
        const G = m.person('guard', 'looter_a', 'Guard', ground(m, GUARD_AT, 0.5), { look: 52 });
        const s = new Shadow(m, n, 'musa');
        m.goal(...GOAL.musa, { way: false, nudge: ways({ nudge: NUDGE.behind }, m), left: () => n.position.x });
        m.mark('goal', above(n, 2.1), 'story', MARK.musa);
        m.tip = TIP.still;
        await s.walk(NEWS, m.tries > 1 ? [6] : [4, 6]);
        g.ui.meter(null);
        m.data.met = true;
        n.faceTo(G.position);
        G.faceTo(n.position);
      },
    },
    {
      id: 'corner',
      back: (m) => {
        past(m);
        hour(m, 20.2);
        const G = m.person('guard', 'looter_a', 'Guard', ground(m, GUARD_AT, 0.5), { look: 52 }),
          e = NEWS[NEWS.length - 1],
          n = m.person('musa', MUSA[0], 'Musa', ground(m, e, to(e, GUARD_AT)), { look: MUSA[1] }),
          l = raise(n, lamp(true));
        l.up(1e9, true);
        m.after(() => l.end());
        G.faceTo(n.position);
        m.put(ground(m, [-118, -282], -1.6));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = m.people.get('musa')!,
          G = m.people.get('guard')!,
          c0 = vec(ground(m, CORNER));
        page(m).show(true);
        await m.reach(...GOAL.near, c0, { r: 1.7, foot: true, way: false, label: MARK.corner, nudge: ways({ nudge: NUDGE.corner }, m) });
        turn(m, G.position);
        const c = two(
          m,
          () => n.position,
          () => G.position,
        );
        await m.scene([
          beat(m, GUARD.who, { cam: c.b }),
          beat(m, GUARD.news, { cam: c.both, do: () => void n.play('talk_a', { loop: true }) }),
          beat(m, GUARD.angry, { cam: c.b }),
          beat(m, GUARD.son, { cam: c.a }),
          beat(m, GUARD.stays, { cam: c.b }),
          beat(m, GUARD.hands),
          beat(m, GUARD.hero, { cam: m.shot(() => P.position, P.yaw, { az: 0.55, d: 2.1, h: 1.5, fov: 42 }) }),
        ]);
        void n.play(null);
        learn(m, 'musa');
        learn(m, 'hands');
        await m.wait(0.1);
      },
    },
    {
      id: 'lie',
      back: (m) => {
        past(m);
        hour(m, 16.6);
        m.put('tea_seat_player');
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await dark(m);
        gone(m);
        g.audio.music('explore');
        hour(m, 16.6);
        const { c, d } = teahouse(m);
        await evening(m, 2);
        light(m);
        page(m).show(true);
        await m.scene([beat(m, THIRD.every, { cam: c.a }), beat(m, THIRD.want, { cam: d.b })]);
        m.still();
        const was = page(m).misses;
        await page(m).ask(
          ASK.bait,
          BAITS.map((b, i) => ({ icon: (['house', 'path', 'team'] as const)[i], text: b.text })),
          { want: ASK.want, check: (i) => BAITS[i].why },
        );
        keep(m).wrong += page(m).misses - was;
        await m.scene([beat(m, THIRD.bait, { cam: d.a }), beat(m, THIRD.ready, { cam: d.b })]);
        await dark(m);
        gone(m);
        void P.play(null);
        m.put(ground(m, [146.6, -226.4], -2.6));
        const n = friend(m, 'anwar');
        n.faceTo(P.position);
        turn(m, n.position);
        const e = two(
          m,
          () => P.position,
          () => n.position,
        );
        await m.wait(0.6);
        light(m);
        await m.scene([beat(m, THIRD.tell, { cam: e.a }), beat(m, THIRD.care, { cam: e.b })]);
        learn(m, 'bait');
      },
    },
    {
      id: 'path',
      back: (m) => {
        past(m);
        hour(m, 22.4);
        walls(m);
        m.put(ground(m, [1092, 760], -2.3));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await dark(m);
        gone(m);
        g.audio.music('tense');
        hour(m, 22.4);
        walls(m);
        m.put(ground(m, [1092, 760], -2.3));
        m.tip = TIP.fight;
        const pal = mate(m, ground(m, [1088.6, 744.8], -2.3));
        await m.wait(1.4);
        light(m);
        page(m).show(true);
        const post = vec(ground(m, POST));
        chat(m, PATH.hide);
        await m.reach(...GOAL.hide, post, { r: 1.6, foot: true, way: false, label: MARK.stones, nudge: ways({ nudge: NUDGE.stones }, m) });
        m.goal(...GOAL.hide, { way: false });
        m.teach('low', TEACH.low, { when: () => !P.crouching, done: () => P.crouching });
        void pal.play('crouch_idle', { loop: true });
        await m.until(() => P.crouching && flat(P.position, post) < 3.4);
        m.did();
        page(m).show(false);
        m.goal(...GOAL.wait, { way: false });
        m.stay(post, 9, GOAL.hide[0], { secs: 1e9 });
        const S = new Escort(
            m,
            [0, 1, 2, 3].slice(m.tries > 2 ? 2 : 0).map((i) => {
              const o = (i % 2 ? 1 : -1) * 1.1;
              return [
                { x: PATH_AT[0][0] - 5 - i * 3.4, z: PATH_AT[0][1] + o - 2, wait: 0.2 },
                ...PATH_AT.slice(1).map(([x, z], j) => ({ x: x - 6 - i * 2.6, z: z + o * 1.6 - 2, wait: j === 2 ? 1e3 : 0.1 })),
              ];
            }),
          ),
          q = m.person('qader', 'man_c', B, ground(m, PATH_AT[0], 1.2), { look: 62 }) as Person,
          l = raise(q, lamp(true));
        l.up(1e9, true);
        m.after(() => l.end(), true);
        m.mark('qader', above(q, 2.1), 'enemy', MARK.qader);
        void (async () => {
          for (const [x, z] of PATH_AT.slice(1)) await m.guard(q.walkTo(x, z, { stop: 0.8 }));
        })().catch(() => {});
        await m.wait(3);
        chat(m, PATH.lamps);
        let t = 0;
        await m.until((dt) => (t += dt) > 70 || flat(q.position, { x: PATH_AT[3][0], z: PATH_AT[3][1] }) < 0.95);
        q.faceTo(P.position);
        await m.wait(0.7);
        P.crouching = true;
        const Q = m.shot(() => q.position, to([q.position.x, q.position.z], [P.position.x, P.position.z]), { az: 0.5, d: 2.3, h: 1.45, look: 1.35, fov: 40 }),
          H = m.shot(() => P.position, to([P.position.x, P.position.z], [q.position.x, q.position.z]), { az: 0.6, d: 2.2, h: 1.1, look: 0.95, fov: 42 });
        await m.scene([beat(m, PATH.call, { cam: Q }), beat(m, PATH.goat, { cam: H }), beat(m, PATH.take, { cam: Q })]);
        g.audio.music('chase');
        chat(m, PATH.back);
        g.ui.unmark('qader');
        l.down();
        const map = drop(m, q.position);
        void (async () => {
          for (const p of [...PATH_AT].reverse().slice(1)) await m.guard(q.walkTo(p[0], p[1] - 3, { run: true, stop: 1.2 }));
          gone(m, 'qader');
        })().catch(() => {});
        let left = -1,
          told = false;
        m.teach('path-aim', TEACH.aim);
        m.each(() => {
          if (S.left !== left) {
            left = S.left;
            if (left) m.goal(...GOAL.fight(left), { left: () => S.left, way: false, nudge: ways({ nudge: NUDGE.fight }, m) });
          }
          if (!told && !g.ui.talking) {
            told = true;
            m.warn(line(m, PATH.run));
          }
        });
        m.near('men', () => S.left);
        await S.fight();
        m.did();
        m.data.map = map;
      },
    },
    {
      id: 'map',
      back: (m) => {
        past(m);
        hour(m, 22.4);
        walls(m);
        m.put(ground(m, POST, -2.3));
        mate(m, ground(m, [1088.6, 744.8], -2.3));
        m.data.map = drop(m, vec(ground(m, PATH_AT[3])));
      },
      enter: async (m) => {
        const g = m.g,
          o = m.data.map as THREE.Object3D,
          pal = m.people.get('pal') as Person | undefined;
        gone(m, 'qader');
        g.audio.music('explore');
        void pal?.play(null);
        pal?.follow(g.player.position, 2.4);
        chat(m, PATH.fell);
        const at = () => V(o.position.x, o.position.y + 0.3, o.position.z);
        await m.use(...GOAL.map, at, DO.map, 2.4, at, { name: MARK.map, way: false, nudge: ways({ nudge: NUDGE.map }, m) });
        void g.player.play('pickup');
        g.audio.play('cloth', { pos: g.player.position });
        await m.wait(0.5);
        o.removeFromParent();
        await m.say(...line(m, PATH.map));
        await m.wait(0.3);
      },
    },
    {
      id: 'end',
      back: (m) => {
        past(m);
        hour(m, 23);
        m.put('tea_seat_player');
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await dark(m);
        gone(m);
        page(m).show(false);
        hour(m, 23);
        const { c, d, me, k } = teahouse(m),
          s = spot(g, 'tea_seat_uncle'),
          w = Math.atan2(s.x - me.x, s.z - me.z),
          put = (side: number, on: number): Spot => ({
            x: (me.x + s.x) / 2 + Math.cos(w) * side + Math.sin(w) * on,
            z: (me.z + s.z) / 2 - Math.sin(w) * side + Math.cos(w) * on,
            y: me.y,
            yaw: w + Math.PI / 2,
          });
        await m.wait(0.8);
        light(m);
        const v = chart(m);
        await m.scene([
          beat(m, LAST.map, { cam: d.a }),
          beat(m, LAST.cellar, { cam: d.b, do: v.none }),
          beat(m, LAST.keep, { cam: d.a, do: () => setTimeout(v.off, 1800) }),
        ]);
        m.still();
        await m.guard(g.ui.fade(1, 0.4));
        v.off();
        const A = sit(friend(m, 'anwar', put(-1.2, 0.55)), me.y),
          U = sit(m.person('musa', MUSA[0], 'Musa', put(-1.2, -0.45), { look: MUSA[1] }), me.y);
        A.faceTo(P.position);
        U.faceTo(P.position);
        const e = two(
            m,
            () => vec(me),
            () => U.position,
            true,
          ),
          f = two(
            m,
            () => vec(me),
            () => A.position,
            true,
          );
        await m.wait(0.4);
        light(m);
        await m.scene([beat(m, LAST.anwar, { cam: f.b }), beat(m, LAST.me, { cam: e.b }), beat(m, LAST.lamp), beat(m, LAST.bring, { cam: e.a })]);
        m.still();
        const i = await page(m).ask(
          ASK.musa,
          FATE.map((q, j) => ({ icon: (['house', 'word'] as const)[j], text: q.text, then: q.then })),
        );
        page(m).show(false);
        keep(m).fate = i;
        k.faceTo(U.position);
        await m.scene([
          beat(m, i ? LAST.carry : LAST.village, { cam: e.b }),
          beat(m, LAST.nobody, { cam: c.b }),
          beat(m, LAST.sleep, { cam: d.b }),
          { secs: 1.4, cam: c.both },
        ]);
        m.facts = [
          [FACTS.wrong, num(keep(m).wrong)],
          [FACTS.musa, i ? FACTS.carry : FACTS.village],
        ];
      },
    },
  ],
};

/** The map case on the path. */
function drop(m: Run, p: V3) {
  const o = mesh(sheet(), mats().paper, p.x + 0.5, m.g.world.floorAt(p.x + 0.5, p.z) + 0.05, p.z);
  o.rotation.set(0.12, 0.7, -0.1);
  m.g.scene.add(o);
  m.g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
export default M;
