import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { rank } from '../../../../actors/people';
import { reach } from '../../../../actors/grasp';
import { raise, type Raise } from '../../../kit';
import type { CameraShot } from '../../../../core/types';
import { item } from '../../../life/things';
import type { Run, Step } from '../../../run';
import { SLUNG } from '../../hold';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { rifle } from '../../props';
import { purpose } from '../../pieces/aim';
import { K, MATE } from '../../words';
import { show } from '../01_night/night';
import { face } from '../01_night/shots';
import { begin, dusk, night } from './common';
import { ACT, AIM, SPOILT } from './scene_words';
import { Busy, sees } from './busy';
import { furnish, PLAN, STAND, stands, tea as full, Torch, type Room } from './tea_room';
import { receipt } from './things';
import { said } from './voices';
import { faces } from './stand';
import { FOLLOW } from './way_words';
import { PURPOSE } from './words';
type V3 = ReturnType<typeof V>;
const /** m/s: he strolls, and faster than this he runs */ STROLL = 1.5,
  RUN = 3.1,
  /** the soldiers wait out here until it is their turn, x from the middle of the door */ OUT = [
    [-0.7, 7.5],
    [-1.9, 7.2],
    [1.1, 7.4],
  ] as const;
interface Scene {
  room: Room;
  kaka: Busy;
  mate: Busy;
  guest: Busy;
  torch: Torch;
  /** the two who wait outside */ two: Person[];
  mine: Raise;
  /** who has the glasses of the engineer */ lens: 'mate' | 'fist' | 'hero';
  /** what he may do now: the soldier has not come yet, is on his way, is here, has gone */ now: 'talk' | 'sign' | 'here' | 'after';
}
/** Everybody at his place. He has lost here before: then it begins with the boots, and the plan stands already. */
async function stage(m: Run, boots: boolean): Promise<Scene> {
  const g = m.g,
    P = g.player as unknown as Hero,
    n = begin(m, false),
    room = await furnish(m),
    put = ([x, z]: readonly [number, number], look: readonly [number, number]) => ({ ...xyz(room.at(x, z)), yaw: room.yaw(look[0] - x, look[1] - z) }),
    plan = [-1.7, -3.35] as const,
    indoors = (p: Person) => {
      p.floor = room.root.position.y;
      p.through = 1e9;
      return p;
    };
  n.busy = true;
  /* nobody has to go there yet: the road has the sign */ purpose(m, PURPOSE);
  m.put(put(STAND.hero, plan));
  P.camera.pitch = -0.2;
  P.camera.yaw = room.yaw(1, 0.14);
  P.peaceful = true;
  P.limit = STROLL;
  const kaka = indoors(m.person('kaka', 'elder_man', K, put(STAND.kaka, plan)) as unknown as Person),
    mate = indoors(n.friend('mate', put(STAND.mate, plan))),
    men = OUT.map(([x, z], i) => {
      const { model, look } = rank('soldier', i),
        p = indoors(m.person('guest' + i, model, 'Guard', put([room.middle + x, z], [room.middle, 0]), { look }) as unknown as Person),
        gun = rifle(true);
      p.root.add(gun);
      g.engine.adopt(gun);
      p.held = { o: gun, k: 'Spine2', off: SLUNG };
      p.root.visible = false;
      return p;
    }),
    s: Scene = {
      room,
      kaka: new Busy(m, kaka),
      mate: new Busy(m, mate),
      guest: new Busy(m, men[0]),
      torch: new Torch(m),
      two: men.slice(1),
      mine: raise(g.player, item('tea'), true),
      lens: 'mate',
      now: boots ? 'sign' : 'talk',
    };
  m.after(() => s.mine.end());
  m.after(() => {
    P.limit = 1e9;
    P.peaceful = false;
  });
  s.torch.o.visible = false;
  s.mate.before(1, -0.08, 1.12, 0.3, 0.55);
  s.mate.before(0, 0.07, 1.1, 0.3, 0.5);
  s.mate.keep(1, room.lens);
  room.lens.rotation.set(-0.5, room.yaw(...SHOWN) - room.root.rotation.y, 0);
  /* he holds them by their arms: the round glasses look out of his hand */ sticks(room, 0.11);
  room.lamps.forEach((o, i) => o.position.copy(boots ? PLAN.lamps[i] : PLAN.shelf[i]));
  room.pot.position.copy(boots ? PLAN.post : PLAN.pot);
  lights(m, n, s);
  await stands(m, room);
  return s;
}
/** Where the glasses in Sohrab's hand look: between him and Arman, and there the picture is taken from. */
const SHOWN = [-1, -0.9] as const;
const sticks = ({ lens }: Room, z: number) => lens.children.forEach((o) => (o.position.z += z));
const xyz = (p: { x: number; y: number; z: number }) => ({ x: p.x, y: p.y, z: p.z });
/** The candle behind the glasses, the torch, and the voice of the radio. */
function lights(m: Run, n: Night, s: Scene) {
  const g = m.g,
    { room, torch } = s,
    lit = g.heritage?.lantern?.(true) ?? null,
    song = g.audio.loop('radio_small', { pos: room.at(PLAN.radio.x, PLAN.radio.z, 1), vol: 0.3 });
  m.after(() => song.stop());
  m.after(() => lit && g.heritage?.lantern(false));
  m.each(() => {
    if (room.gone) return;
    if (!lit?.pos) return;
    /* there is one lamp that throws light: the candle has it, and the torch while it burns */ const k = torch.power;
    if (k > 0.1) lit.pos.copy(torch.at).addScaledVector(V().subVectors(torch.o.position, torch.at).normalize(), 0.55);
    else lit.pos.copy(room.at(PLAN.candle.x, PLAN.candle.z, 1.2));
    /* in the pictures one wants to see their faces */ const seen = g.player.camera.mode === 'cinematic' ? 0.4 : 0.22;
    lit.k = k > 0.1 ? 0.55 * k : seen;
  }, true);
  n.more.push((l) => {
    if (room.gone) return;
    const eye = g.camera.position;
    l.lamp(room.at(PLAN.candle.x, PLAN.candle.z, PLAN.candle.y + 0.18), 0.17, [1, 0.62, 0.24], 0.8);
    /* the light stands in the glasses: three lamps on the way */ for (const o of room.lamps)
      if (Math.abs(o.position.y - PLAN.lamps[0].y) < 0.03) l.lamp(room.root.localToWorld(o.position.clone()), 0.12, [1, 0.7, 0.3], 0.95);
    torch.draw(l, eye);
  });
}
const looks = (a: Person, b: Person | Hero | null) => (a.look = b && b.position);
/** Until the boots: the radio talks for everybody to hear, and they talk under it. Whoever speaks is in the picture. */
async function talk(m: Run, s: Scene) {
  const { room, kaka, mate } = s,
    { beat, during } = said(m),
    g = m.g,
    P = g.player as unknown as Hero,
    lies = (o: V3) => () => room.root.localToWorld(o.clone()),
    { see, two, to } = pictures(m, s),
    paper = receipt();
  let t = 0,
    /** nobody looks any more: what still has to stand there stands there at once */ over = false,
    lays: Promise<unknown> = Promise.resolve();
  g.scene.add(paper);
  g.engine.adopt(paper);
  m.after(() => paper.removeFromParent());
  m.each((dt) => {
    t += dt;
    paper.rotation.set(-0.15, kaka.who.yaw, 0.12 * Math.sin(t * 9), 'YXZ');
  });
  paper.visible = false;
  const plan = async () => {
    await m.wait(0.3);
    looks(kaka.who, null);
    for (const i of [0, 1, 2]) {
      if (over) break;
      await kaka.move(0, room.lamps[i], PLAN.lamps[i], 0.5);
      g.audio.play('glass_down', { pos: room.root.localToWorld(PLAN.lamps[i].clone()) });
    }
    if (!over) await kaka.move(1, room.pot, PLAN.post, 0.6, 0.1, 0.14);
    room.lamps.forEach((o, i) => o.position.copy(PLAN.lamps[i]));
    room.pot.position.copy(PLAN.post);
  };
  await m.scene(
    [
      {
        secs: 1.6,
        cam: () => m.shot(room.at(-1.8, -3.2), room.yaw(-1, 0.3), { az: 0, d: 3.5, h: 1.75, look: 1.2, fov: 40, push: 0.35 }),
        /* he holds his head */ do: () => {
          for (const i of [0, 1] as const) kaka.to(i, kaka.body(i ? -0.13 : 0.13, 1.6, 0.13), 0.25);
          looks(mate.who, kaka.who);
        },
      },
      beat('1.1', { cam: see(kaka.who, 1.35) }),
      beat('1.2', {
        cam: see(mate.who),
        do: () => {
          for (const i of [0, 1] as const) kaka.to(i, null);
          sees(m, mate.who, room.at(PLAN.radio.x, PLAN.radio.z, 1.1));
          looks(kaka.who, mate.who);
        },
      }),
      beat('1.3', { cam: see(kaka.who), do: () => (looks(mate.who, kaka.who), during('1.3', [0.53, to(two(mate.who, kaka.who))])) }),
      beat('1.4', { cam: see(mate.who), do: () => looks(mate.who, P) }),
      /* nobody at the door? */ { secs: 0.9, cam: see(kaka.who, 1.4), do: () => sees(m, kaka.who, room.at(room.middle, -0.4, 1.4)) },
      beat('1.5', {
        cam: see(kaka.who, 1.1),
        do: () => {
          looks(kaka.who, P);
          looks(mate.who, kaka.who);
          during('1.5', [0.4, to(see(P, 1.35))], [0.85, to(see(mate.who, 1.1))]);
        },
      }),
      beat('1.6', { cam: see(P, 1.35), do: () => looks(mate.who, P) }),
      beat('1.7', {
        cam: see(kaka.who, 1.35),
        do: () =>
          during('1.7', [
            0.38,
            () => {
              paper.visible = true;
              kaka.to(0, () => kaka.body(0.24 + 0.05 * Math.sin(t * 9), 1.42, 0.34)(), 0.6);
              kaka.keep(0, paper);
            },
          ]),
      }),
      beat('1.8', {
        cam: see(mate.who),
        do: () => {
          kaka.keep(0, null);
          kaka.to(0, null);
          paper.visible = false;
          looks(mate.who, kaka.who);
          looks(kaka.who, mate.who);
        },
      }),
      beat('1.9', {
        cam: see(P, 1.35),
        do: () => {
          looks(kaka.who, P);
          (lays = plan()).catch(() => {});
          during('1.9', [0.5, to(above(m, room))]);
        },
      }),
      beat('1.10', {
        cam: above(m, room),
        do: () => {
          looks(mate.who, null);
          during(
            '1.10',
            ...[0, 1, 2].map((i): [number, () => void] => [0.1 + 0.13 * i, () => mate.points(0, lies(PLAN.lamps[i]))]),
            [0.52, () => mate.points(0, lies(PLAN.post))],
            [
              0.72,
              () => {
                /* a roof, somewhere up there */ mate.points(0, () => V(P.position.x, P.position.y + 3.2, P.position.z));
                looks(mate.who, P);
                to(see(mate.who, 1.5))();
              },
            ],
          );
        },
      }),
      beat('1.11', {
        cam: see(P),
        do: () => {
          mate.to(0, null);
          looks(mate.who, P);
          looks(kaka.who, null);
        },
      }),
      beat('1.12', { cam: see(mate.who) }),
      beat('1.13', {
        cam: () => m.shot(room.at(room.middle, -0.4), room.yaw(0, -1), { az: 0.25, d: 3.1, h: 0.9, look: 0.3, fov: 42, push: 0.5 }),
        do: () => {
          boots(m, s);
          during('1.13', [0.5, to(lens(m, s))]);
        },
      }),
    ],
    { stand: 0, cut: true },
  );
  over = true;
  view(m, room, true);
  await m.guard(lays);
}
/** The faces at the counter. */
function pictures(m: Run, { kaka, mate }: Scene) {
  const P = m.g.player as unknown as Hero;
  const { see, two } = faces(m, [kaka.who, mate.who, P]);
  return { see, two, to: (shot: () => CameraShot) => () => void P.camera.cinematic([shot()], { hold: true }) };
}
/** Down on the counter: three glasses with light in them, and the teapot. */
const above = (m: Run, room: Room) => () => m.shot(room.at(-1.72, -3.06), room.yaw(-1, 0), { az: 0, d: 0.95, h: 1.68, look: 0.95, fov: 42, push: 0.1 }),
  /** What must not be found: his brother's eyeglasses in Sohrab's hand. */ lens =
    (m: Run, { room, mate }: Scene) =>
    () =>
      m.shot(() => room.lens.getWorldPosition(V()), room.yaw(...SHOWN), { az: 0.3, d: 0.6, h: 0.1, look: -0.1, fov: 34, push: 0.08 });
/** Steps before the house, and the light of a torch under the door. */
function boots(m: Run, s: Scene) {
  const { room, kaka, mate } = s,
    near = V();
  s.now = 'sign';
  let t = 0,
    foot = 0;
  for (const p of [kaka.who, mate.who]) sees(m, p, room.at(room.middle, 0.6, 1));
  /* he turns with the thing in one hand, the other one hangs */ mate.to(0, null);
  m.each((dt) => {
    if (s.now !== 'sign') return;
    t += dt;
    if ((foot -= dt) <= 0) {
      foot = 0.52;
      m.g.audio.play('foe_step', { pos: near.copy(room.at(room.middle - 0.6, Math.max(0.7, 6.5 - t * 1.1), 0.1)), vol: 1.5 });
    }
    room.under = Math.min(1, t * 1.4) * (0.85 + 0.15 * Math.sin(t * 9));
    room.side = Math.sin(t * 1.7) * 0.9;
  });
}
/** From the hall over his shoulder: the counter and everybody at it. From the other side the camera stands among towels and pots. */
function view(m: Run, room: Room, cut = false) {
  const q = room.in(m.g.player.position),
    a = 1.5;
  if (cut) m.g.player.camera.yaw = room.yaw(Math.sin(a), Math.cos(a));
  else show(m, room.at(q.x + Math.sin(a) * 6, q.z + Math.cos(a) * 6));
}
/** Sohrab goes back to his place at the counter. */
function home({ room, mate }: Scene) {
  const p = room.at(...STAND.mate);
  mate.who.faceTo(null);
  void mate.who.walkTo(p.x, p.z, { stop: 0.1 }).then(() => mate.who.faceTo(room.at(-1.7, -3.35)));
}
/** A few seconds to make a tea table of the plan. */
async function sign(m: Run, s: Scene, again: boolean) {
  const g = m.g,
    { room, kaka, mate } = s,
    P = g.player as unknown as Hero,
    hand = () => room.lens.getWorldPosition(V());
  if (again) {
    boots(m, s);
    said(m).say('1.13');
    view(m, room);
  }
  let t = 0;
  m.each((dt) => void (t += dt));
  m.goal(...AIM.hide, { way: false });
  /* he brings them over to Arman, who stays where he is, and goes back to his own place before the soldier is there */ const far = V()
    .subVectors(mate.who.position, P.position)
    .setY(0);
  if (far.length() > 1.05) {
    const p = far.setLength(0.85).add(P.position);
    void mate.who.walkTo(p.x, p.z, { stop: 0.1 }).then(() => s.lens === 'mate' && s.now === 'sign' && mate.who.faceTo(P.position));
  }
  g.interact.add({
    id: 'hide',
    pos: hand,
    r: 2.7,
    label: ACT.hide,
    priority: 7,
    enabled: () => s.lens === 'mate' && s.now === 'sign' && (t > 1 || flat(mate.who.position, P.position) < 1.1),
    run: () =>
      void reach(P, {
        how: 'take',
        side: 'left',
        at: hand,
        touch: () => {
          if (s.lens !== 'mate' || s.now !== 'sign') return;
          s.lens = 'hero';
          mate.keep(1, null);
          mate.to(0, null);
          mate.to(1, null);
          home(s);
          room.lens.visible = false;
          m.did();
          g.audio.play('cloth', { pos: P.position });
        },
      }),
  });
  m.after(() => g.interact.remove('hide'), true);
  await m.wait(0.35);
  const pour = (async () => {
    for (const i of [2, 1, 0]) {
      const o = room.lamps[i].position;
      await kaka.move(1, room.pot, V(o.x + 0.02, PLAN.post.y + 0.14, o.z + 0.15), 0.25, 0.02, 0.14);
      room.pot.rotation.x = 0.5;
      g.audio.play('pour', { pos: room.root.localToWorld(o.clone()), vol: 0.9 });
      await m.wait(0.3);
      full(room.lamps[i], true);
      room.pot.rotation.x = 0;
    }
    await kaka.move(1, room.pot, PLAN.post, 0.3, 0.05, 0.14);
  })();
  pour.catch(() => {});
  await m.until(() => t > 5 && (!g.ui.talking || t > 9));
}
/** He comes in, drinks one of the three lamps, looks at everybody, and longest at Arman. He says nothing. */
async function visit(m: Run, s: Scene) {
  const g = m.g,
    { room, guest, torch, mate, kaka } = s,
    P = g.player as unknown as Hero,
    n = guest.who,
    eyes = (p: { position: { x: number; y: number; z: number } }) => V(p.position.x, p.position.y + 1.5, p.position.z),
    all = [n, ...s.two];
  all.forEach((p) => (p.root.visible = true));
  const enter = (p: Person, x: number, z: number) => {
    const q = room.at(room.middle + x, z);
    p.position.copy(q);
    p.yaw = room.yaw(0, -1);
  };
  enter(n, -0.75, 1.1);
  enter(s.two[0], -1.35, 2.6);
  enter(s.two[1], 0.1, 2.5);
  m.data.guest = n;
  s.now = 'here';
  if (s.lens === 'mate') {
    s.lens = 'fist';
    sticks(room, -0.11);
    /* the fist at his side, and the arms of the glasses still look out of it */ mate.to(0, null);
    mate.to(1, mate.body(-0.27, 0.86, 0.1), 1);
    home(s);
  }
  watch(m, s);
  g.audio.play('door_wood_open', { pos: room.at(room.middle - 0.7, -0.4, 1.1), vol: 1.2 });
  torch.o.visible = torch.on = true;
  guest.keep(0, torch.o);
  guest.to(0, guest.body(0.2, 1.2, 0.36), 0.8);
  torch.set(room.at(room.middle, -2, 0.1));
  let t = 0;
  await m.until((dt) => {
    room.under = Math.max(0, 1 - t * 4);
    return (room.door = Math.min(1, (t += dt) / 0.7)) >= 1;
  });
  /* between the two of them; if Arman stands there, on his other side */ const spot = [
      STAND.guest,
      [-2.35, -3.45] as [number, number],
      [-2.35, -3.98] as [number, number],
      [-2.35, -2.75] as [number, number],
      [-3.1, -3.6] as [number, number],
    ]
      .map(([x, z]) => ({ x, z, d: Math.min(flat(room.at(x, z), P.position), flat(room.at(x, z), mate.who.position)) }))
      .sort((a, b) => Math.min(b.d, 0.68) - Math.min(a.d, 0.68) || 0)[0],
    to = room.at(spot.x, spot.z),
    by = room.at(room.middle + 1.2, -2.7);
  torch.aim.copy(room.at(-1.7, -3.4, 1));
  for (const p of [mate.who, kaka.who]) p.look = null;
  const comes = n.walkTo(by.x, by.z, { stop: 0.5 });
  comes.catch(() => {});
  /* three of them in the door */ await peek(m, 1.7, () =>
    m.shot(room.at(room.middle - 0.4, 0.4), room.yaw(0.15, -1), { az: 0, d: 4, h: 1.5, look: 1.25, fov: 40, push: 0.3 }),
  );
  view(m, room, true);
  m.goal(...AIM.still, { way: false });
  await m.guard(comes);
  await m.guard(n.walkTo(to.x, to.z, { stop: 0.12 }));
  n.faceTo(room.at(PLAN.lamps[1].x, spot.x < -3 ? spot.z : PLAN.lamps[1].z));
  await m.wait(0.5);
  const cup = room.lamps[1];
  guest.to(1, () => room.root.localToWorld(cup.position.clone().setY(cup.position.y + 0.03)), 0.6);
  await m.wait(0.55);
  guest.keep(1, cup);
  guest.straight();
  guest.drinks = true;
  sees(m, n, room.at(cup.position.x, cup.position.z, 1.35));
  const mouth = guest.body(-0.05, 1.41, 0.2);
  guest.to(1, guest.body(-0.12, 1.25, 0.32), 0.6);
  await m.wait(0.5);
  guest.to(1, mouth, 0.6);
  torch.aim.copy(room.at(PLAN.radio.x, PLAN.radio.z, 1.05));
  await m.wait(0.55);
  /* so near one sees that he likes it */ void peek(m, 1.9, () => face(m, n, { d: 0.95, fov: 36, crowd: [kaka.who, mate.who, P] })).catch(() => {});
  g.audio.play('sip', { pos: n.position, vol: 1.2 });
  full(cup, false);
  await m.wait(0.9);
  guest.to(1, guest.body(-0.12, 1.2, 0.32), 0.6);
  n.faceTo(null);
  n.look = kaka.who.position;
  torch.aim.copy(eyes(kaka.who));
  await m.wait(1);
  n.faceTo(mate.who.position);
  n.look = mate.who.position;
  torch.aim.copy(s.lens === 'fist' ? room.lens.getWorldPosition(V()) : eyes(mate.who));
  await m.wait(s.lens === 'fist' ? 0.7 : 1);
  if (s.lens === 'fist') {
    torch.aim.copy(eyes(mate.who));
    await m.wait(0.7);
  }
  n.faceTo(P.position);
  let on = 0;
  await m.until((dt) => {
    n.look = P.position;
    torch.aim.copy(eyes(P));
    return (on += dt) > 2.5;
  });
  torch.on = false;
  g.audio.play('lamp_switch', { pos: n.position });
  await m.wait(0.7);
  n.look = null;
  n.faceTo(room.at(PLAN.wrong.x, PLAN.wrong.z));
  await m.wait(0.35);
  guest.keep(1, null);
  guest.drinks = false;
  await guest.move(1, cup, PLAN.wrong, 0.45, 0.02, 0.03);
  g.audio.play('glass_down', { pos: n.position, vol: 1.2 });
  await m.wait(0.3);
  guest.to(0, null);
  torch.o.visible = false;
  n.faceTo(null);
  await m.guard(n.walkTo(by.x, by.z, { stop: 0.5 }));
  const off = room.at(room.middle - 0.75, 1.4);
  /* the door falls shut right behind him: nobody waits longer than they hold their breath */ let gone = false;
  void n.walkTo(off.x, off.z, { stop: 0.25 }).then(() => (gone = true));
  await m.until(() => gone || room.in(n.position).z > 1);
  t = 1;
  await m.until((dt) => (room.door = Math.max(0, (t -= dt / 0.6))) <= 0);
  g.audio.play('door_wood_open', { pos: room.at(room.middle - 0.7, -0.4, 1.1), vol: 0.7, rate: 0.8 });
  m.data.guest = null;
  s.now = 'after';
  m.did();
  P.limit = STROLL;
  P.peaceful = true;
  for (const p of all) p.remove();
  for (let i = 0; i < 3; i++) m.people.delete('guest' + i);
}
/** One look at what matters, and back to the game. */
async function peek(m: Run, secs: number, shot: () => CameraShot) {
  const { player: P, ui } = m.g,
    end = () => {
      ui.letterbox(false);
      ui.hud(true);
      P.setControl(true);
      P.camera.release({ cut: true });
    };
  ui.letterbox(true);
  ui.hud(false);
  P.setControl(false);
  void P.camera.cinematic([shot()], { hold: true });
  try {
    await m.wait(secs);
  } finally {
    end();
  }
}
/** A blow, a run, or the way out past him: he shouts, the two others stand in the door, and it is lost. */
function watch(m: Run, s: Scene) {
  const g = m.g,
    { room, guest } = s,
    P = g.player as unknown as Hero,
    was = P.position.clone();
  let fast = 0,
    end = 0,
    swung = false;
  m.on('player:swing', () => (swung ||= s.now === 'here'));
  m.on('npc:hit', () => (swung ||= s.now === 'here'));
  P.peaceful = false;
  m.each((dt) => {
    if (s.now !== 'here') return;
    P.limit = g.input.down('ShiftLeft') ? 1e9 : STROLL;
    const v = flat(P.position, was) / Math.max(dt, 1e-3),
      q = room.in(P.position);
    was.copy(P.position);
    fast = v > RUN ? fast + dt : 0;
    if (!end && (swung || fast > 0.25 || (q.z > -1.15 && Math.abs(q.x - room.middle) < 2))) {
      end = 1e-3;
      m.tip = SPOILT.tip;
      g.audio.play('call', { pos: guest.who.position, vol: 1.2 });
      guest.who.faceTo(P.position);
      s.torch.aim.copy(P.position).setY(P.position.y + 1.4);
      s.two.forEach((p, i) => {
        const to = room.at(room.middle - 1 + i * 0.75, -0.5);
        void p.walkTo(to.x, to.z, { run: true, stop: 0.2 });
      });
    }
    if (end && end < 9 && (end += dt) > 1.1) {
      end = 99;
      m.fail(SPOILT.why, SPOILT.tip);
    }
  });
}
/** The plan stands again, Sohrab has his brother's glasses back, and he goes ahead. */
async function after(m: Run, s: Scene) {
  const { room, kaka, mate } = s,
    { beat } = said(m),
    { see, two } = pictures(m, s),
    g = m.g,
    P = g.player as unknown as Hero,
    cup = room.lamps[1],
    go = room.at(room.middle - 0.5, -1.1),
    out = room.at(room.middle - 0.6, 1.9);
  let t = 0,
    goes: Promise<unknown> = Promise.resolve();
  looks(mate.who, P);
  looks(kaka.who, null);
  await m.wait(0.3);
  await m.scene(
    [
      beat('1.14', { cam: see(mate.who) }),
      beat('1.15', {
        cam: see(kaka.who, 1.35),
        do: () => {
          const v = V();
          sees(m, kaka.who, room.at(room.middle, -0.4, 1.4));
          kaka.to(1, () => room.root.localToWorld(v.copy(cup.position).setZ(cup.position.z + 0.05)), 0.15);
          m.until((dt) => {
            t += dt;
            cup.position.lerpVectors(PLAN.wrong, PLAN.lamps[1], Math.max(0, Math.min(1, (t - 0.6) / 0.9)));
            return t > 1.5;
          })
            .then(() => kaka.to(1, null))
            .catch(() => {});
        },
      }),
    ],
    { stand: 0, cut: true },
  );
  looks(kaka.who, P);
  if (s.lens === 'hero') {
    mate.before(1, -0.1, 1.08, 0.38, 0.3);
    await m.use(
      ...AIM.give,
      () => mate.who.position.clone().setY(mate.who.position.y + 1.1),
      ACT.give,
      2.2,
      () => mate.who.position,
      {
        hand: 'press',
        on: () => room.lens.getWorldPosition(V()),
      },
    );
    room.lens.visible = true;
  }
  mate.to(0, null);
  mate.before(1, -0.1, 1.08, 0.3, 0.6);
  mate.keep(1, room.lens);
  await m.wait(0.2);
  await m.scene(
    [
      /* he puts them away */ { secs: 1.4, cam: see(mate.who, 1.45) },
      beat('1.16', {
        cam: see(P),
        do: () => {
          mate.keep(1, null);
          mate.to(1, null);
          room.lens.visible = false;
        },
      }),
      beat('1.17', {
        cam: two(mate.who, kaka.who, 2.3),
        do: () => {
          looks(mate.who, kaka.who);
          night(m).trucks();
          night(m).guards();
        },
      }),
    ],
    { stand: 0, cut: true },
  );
  /* from here on he has only to go after him */ m.goal(...FOLLOW);
  m.mark('goal', () => mate.who.position, 'objective', [MATE.name]);
  show(m, go);
  looks(mate.who, null);
  mate.who.faceTo(null);
  goes = mate.who.walkTo(go.x, go.z, { stop: 0.3 });
  await Promise.race([m.guard(goes), m.wait(7)]);
  t = 0;
  g.audio.play('door_wood_open', { pos: go, vol: 0.9 });
  await m.until((dt) => (room.door = Math.min(1, (t += dt) / 0.7)) >= 1);
  void mate.who.walkTo(out.x, out.z, { stop: 0.3 });
  await m.wait(1.6);
}
export const tea: Step = {
  id: 'tea',
  back: async (m) => {
    m.data.tea = await stage(m, m.tries > 0);
    m.g.audio.music('quiet');
  },
  enter: async (m) => {
    const s = m.data.tea as Scene,
      P = m.g.player as unknown as Hero;
    let sips = 0;
    m.g.interact.add({
      id: 'sip',
      pos: () => s.room.at(...STAND.hero, 1),
      r: 1.3,
      label: ACT.drink,
      priority: 1,
      /* first the thing in Sohrab's hand; and before the soldier he stands still */ enabled: () => !sips && s.now === 'sign' && s.lens !== 'mate',
      run: () => {
        sips = 1.6;
        s.mine.up(1.3);
        m.g.audio.play('sip', { pos: P.position });
      },
    });
    m.each((dt) => (sips = Math.max(0, sips - dt)));
    m.after(() => m.g.interact.remove('sip'), true);
    const again = s.now !== 'talk';
    if (again) await m.wait(0.7);
    else await talk(m, s);
    await sign(m, s, again);
    await visit(m, s);
    await after(m, s);
    s.mine.end();
    P.limit = 1e9;
    P.peaceful = false;
    m.each(() => {
      if (!s.room.gone && flat(P.position, s.room.root.position) > 60) {
        s.room.end();
        m.people.get('kaka')?.remove();
        m.people.delete('kaka');
      }
    }, true);
    /* he goes out by himself: nobody puts him on the street */ m.data.street = true;
    night(m).busy = false;
    dusk(m);
  },
};
