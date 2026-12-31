/** A round for whoever checks the sound by ear, only with `?qa&listen` in the address: the keys 1 to 9 and 0 bring the hero to a place at the hour that shows its sounds best, and say what should be heard. */
import type { Game } from '../core/types';
import { here } from '../city';
interface Hall {
  kind: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  door: [number, number, number];
  leaf: boolean;
}
type At = { x: number; z: number; y?: number; yaw?: number };
export function listen(g: Game) {
  const w = g.world,
    halls = () => (w as unknown as { halls?: Hall[] }).halls ?? [],
    hall = (kind: string) => halls().find((h) => h.kind === kind),
    anchor = (n: string): At => {
      const a = w.anchor(n);
      return { x: a.x, z: a.z, y: a.y, yaw: a.yaw };
    };
  const room = (kind: string, or: string): At => {
    const h = hall(kind);
    return h ? { x: h.x, z: h.z, y: h.y + 0.05, yaw: Math.atan2(h.door[0] - h.x, h.door[2] - h.z) } : anchor(or);
  };
  const river = (): At => {
    const a = anchor('teahouse_door');
    let b = 1e9,
      x = a.x,
      z = a.z;
    for (const r of w.j.rivers)
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const d = Math.hypot(r.p[i] - a.x, r.p[i + 1] - a.z);
        if (r.w > 4 && d < b) {
          b = d;
          const ux = r.p[i + 2] - r.p[i],
            uz = r.p[i + 3] - r.p[i + 1],
            l = Math.hypot(ux, uz) || 1;
          x = r.p[i] - (uz / l) * (r.w / 2 + 3);
          z = r.p[i + 1] + (ux / l) * (r.w / 2 + 3);
        }
      }
    return { x, z };
  };
  const road = (): At & { px: number; pz: number } => {
    const a = anchor('teahouse_door'),
      q = w.nearestRoad(a.x, a.z, 200, 6)!,
      p = q.road.p,
      k = Math.min(q.k, p.length - 6),
      ux = p[k + 3] - p[k],
      uz = p[k + 5] - p[k + 2],
      l = Math.hypot(ux, uz) || 1;
    return { x: p[k] - (uz / l) * 2, z: p[k + 2] + (ux / l) * 2, px: p[k] - (uz / l) * 4.5, pz: p[k + 2] + (ux / l) * 4.5, yaw: Math.atan2(ux, uz) };
  };
  let car: { remove(): void } | null = null;
  const go = (at: At, hour: number) => {
    g.sky.set(hour);
    g.player.teleport(at.x, at.z, at.yaw, at.y);
  };
  const street = (x: number, z: number, hour: number) => () => {
    const r = w.nearestRoad(x, z, 60);
    go(r ? { x: r.road.p[r.k], z: r.road.p[r.k + 2] } : { x, z }, hour);
  };
  const kabul: [title: string, text: string, run: () => void][] = [
    ['1. Jada-e Maiwand, 10 in the morning', 'Traffic with horns, the crowd of the bazaar.', street(4300, 1142, 10)],
    ['2. Mandawi, 11 in the morning', 'Voices under a roof, handcarts, the traffic far off.', street(4141, 852, 11)],
    ['3. The bird market, 11 in the morning', 'Caged birds on one side, pigeons on the other.', street(4390, 992, 11)],
    ['4. The smiths of Murad Khani, 11 in the morning', 'Hammers ringing on anvils in workshops close by.', street(4640, 612, 11)],
    ['5. Kote Sangi, 8 in the morning', 'Cars standing in a jam, horns near and far.', street(-1270, 1252, 8)],
    ['6. A lane in Chindawol, half past 4', 'Children somewhere, pigeon keepers whistling, mynas and doves.', street(3890, 1632, 16.5)],
    ['7. Koh-e Asmai, 4 in the afternoon', 'The whole city below as one hum, wind, a kite bird now and then.', () => go({ x: 2730, z: 709 }, 16)],
    ['8. Jada-e Maiwand, 7 in the evening', 'The power is off: small generators at the shops, shutters coming down.', street(4300, 1142, 19)],
    ['9. Jada-e Maiwand, 2 at night', 'The city hums low, road repairs far off, a few dogs.', street(4300, 1142, 2)],
  ];
  const list: [title: string, text: string, run: () => void][] = [
    ['1. The bazaar, 10 in the morning', 'Voices, steps, a hammer, oil at the stall, cars going by.', () => go(anchor('bolani_stall'), 10)],
    ['2. The river, 7 in the morning', 'Running water, sparrows, shutters going up in the town.', () => go(river(), 7)],
    [
      '3. The great niche, 6 in the evening',
      'Wind in the holes, choughs and swifts, and your steps ring.',
      () => go({ x: w.j.cliff.big.x, z: w.j.cliff.big.z + 30, yaw: Math.PI }, 18),
    ],
    ['4. A village lane, half past 5', 'Roosters near and far, crows, a dog now and then. No town.', () => go(anchor('home'), 5.5)],
    ['5. The tea house, 1 in the afternoon', 'Guests, glasses, the samovar. The street is dull.', () => go(room('teahouse', 'tea_seat_player'), 13)],
    ['6. The bakery, 6 in the morning', 'The fire of the oven, a hard small room.', () => go(room('bakery', 'bakery_oven'), 6)],
    [
      '7. A home, 7 in the evening',
      'Quiet. Open the door: the street comes in.',
      () => {
        const h = halls().find((q) => q.leaf && q.w * q.d > 30);
        go(h ? { x: h.x, z: h.z, y: h.y + 0.05, yaw: Math.atan2(h.door[0] - h.x, h.door[2] - h.z) } : anchor('home'), 19);
      },
    ],
    ['8. The potato field, noon', 'Wind over the fields, a lark, sheep far off.', () => go(anchor('potato_field'), 12)],
    [
      '9. The Corolla, 11 in the morning',
      'Press F and drive: engine, gears, tyres, wind, the horn on H.',
      () => {
        const r = road();
        car?.remove();
        go({ x: r.px, z: r.pz, yaw: r.yaw }, 11);
        car = g.vehicles.spawn('corolla', { x: r.x, z: r.z, yaw: r.yaw });
      },
    ],
    [
      '0. Band-e Amir, 10 in the morning',
      'Water over the edge, small waves at the bank.',
      () => {
        const a = (window as unknown as { __amir?: { trip: { go(on: boolean): unknown } } }).__amir;
        if (a) {
          g.sky.set(10);
          void a.trip.go(true);
        } else g.ui.toast(['Band-e Amir', 'بند امیر'], ['The lakes are not in this version yet.', 'بندها هنوز در این نسخه نیست.']);
      },
    ],
  ];
  addEventListener('keydown', (e) => {
    const n = /^Digit(\d)$/.exec(e.code);
    if (!n || e.repeat || !g.started || g.paused || g.ui.blocking) return;
    if (g.player.vehicle)
      return g.ui.toast(['Get out first', 'اول پایین شو'], ['Press F, then choose the next place.', '{F} را بزن، باز جای دیگر را انتخاب کن.']);
    const line = (here.id === 'kabul' ? kabul : list)[(+n[1] + 9) % 10];
    if (!line) return;
    const [title, text, run] = line;
    run();
    g.ui.toast([title, ''], [text, '']);
  });
  const hi = () => g.ui.toast(['Listening round', ''], ['Keys 1 to 9, then 0. Use headphones.', '']);
  if (g.started) hi();
  else g.on('game:start', hi);
}
