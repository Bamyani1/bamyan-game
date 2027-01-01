import type { Person } from '../actors/person';
import type { Pair } from '../core/read';
import * as THREE from 'three';
import type { Hero } from '../actors/player';
import type { Game, LoopHandle, Npc, System, Vehicle, VehicleKind, VehicleSpawn, VehiclesApi } from '../core/types';
import { next } from '../core/next';
import { chosen, later } from '../core/later';
import { breath, inSteps } from '../core/steps';
import { G, SOLID, groups, RAPIER } from '../core/physics';
import { Brain } from './ai';
import { POWER } from './beam';
import { Points, ROOF, type Special } from './special';
import { Car, type Ctx } from './car';
import { DOORS, OPEN } from './doors';
import { Dash } from './gauges';
import { Tank } from './fuel';
import { Fx } from './fx';
import { Models, SEAT, Visual } from './model';
import { Roads } from './roads';
import { KEEP } from './parked';
import { DRIVERS, Police, Traffic } from './traffic';
import { placeNear } from './near';
import { AFTER, BASE, SPECS, clamp, type Look } from './specs';
const LOOKS: Partial<Record<Look, string>> = {
  wagon: 'Corolla estate',
  hiace: 'shared taxi',
  hatch: 'small car',
  jeep: 'jeep',
  surf: 'Hilux Surf',
  minibus: 'minibus',
  jingle: 'painted truck',
  canter: 'light truck',
  tanker: 'water tanker',
  armored: 'armoured truck',
  cruiser: 'armoured car',
  tractor: 'tractor',
  bicycle: 'bicycle',
  roller: 'road roller',
  buggy: 'buggy',
  bugatti: 'Bugatti',
  urus: 'Lamborghini Urus',
  patrol: 'Nissan Patrol',
  utopia: 'Utopia',
};
const DARI: Record<string, string> = {
  wagon: 'کرولا استیشن',
  jeep: 'جیپ',
  surf: 'سرف',
  minibus: 'مینی‌بس',
  jingle: 'لاری نقاشی‌دار',
  tanker: 'تانکر آب',
  tractor: 'تراکتور',
  bicycle: 'بایسکل',
  roller: 'رولر',
  buggy: 'موتر صحرایی',
  taxi: 'تکسی',
};
const nameFa = (c: Car) => (c.kind === 'taxi' ? DARI.taxi : (DARI[c.look] ?? NAMES_FA[c.kind]));
const name = (c: Car) => (c.kind === 'taxi' ? NAMES.taxi : (LOOKS[c.look] ?? NAMES[c.kind]));
const NAMES: Record<VehicleKind, string> = {
  corolla: 'Corolla',
  taxi: 'taxi',
  hilux: 'pickup',
  police: 'patrol pickup',
  van: 'van',
  truck: 'truck',
  motorbike: 'motorbike',
  zarang: 'zarang',
};
const NAMES_FA: Record<VehicleKind, string> = {
  corolla: 'کرولا',
  taxi: 'تکسی',
  hilux: 'پیکپ',
  police: 'پیکپ پولیس',
  van: 'ون',
  truck: 'لاری',
  motorbike: 'موترسایکل',
  zarang: 'زرنج',
};
const GRUMBLES: [string, string][] = [
  ['Hey! Where are you going with my car?', 'او بچه! موترم را کجا می‌بری؟'],
  ['Brother, I earn my bread with it! Bring it back!', 'برادر، نان مه از همین است! پس بیارش!'],
  ['Have you no shame? Stop!', 'شرم نداری؟ ایستاد شو!'],
  ['Be careful with it! Not one scratch!', 'احتیاطش کن! یک خط هم سرش نیفتد!'],
];
export function create(g: Game): System {
  let dash!: Dash, tank!: Tank;
  const list: Car[] = [];
  const v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  const camP = new THREE.Vector3();
  let ready = false,
    begun = () => {};
  /** the part stands: before that no body may be asked for */ const stood = new Promise<void>((f) => (begun = f));
  /** how many colours of a car called by its word have been shown */ const tints = new Map<Look, number>();
  const me = () => {
    const p = g.player?.position as THREE.Vector3 | undefined;
    if (x.player) return x.player.position;
    return typeof p?.x === 'number' && Number.isFinite(p.x) ? p : g.camera.position;
  };
  const x: Ctx = {
    g,
    roads: null as unknown as Roads,
    models: new Models(g),
    fx: null as unknown as Fx,
    list,
    player: null,
    me,
    pool: new Map(),
    makeBrain: (c, ai) => new Brain(c, ai, x),
    nearMission: (px, pz, r) => !!traffic && traffic.missionSpot(px, pz, r),
    removed: (c) => {
      if (x.player === c) leave(null);
    },
    blast,
    dropOff: (c) => traffic.drop(c),
  };
  let traffic: Traffic, police: Police;
  let exitWait = false,
    lock = 0,
    bridgeT = 0,
    jam = 0,
    /** neither door has room: until when he waits for it, and when he was told */ tight = 0,
    told = -9,
    /** black for a moment, he gets out at an end of the car */ dark = false;
  const decks = new Set<object>(),
    hitAt = new WeakMap<object, number>();
  function blast(c: Car) {
    burst(c.position, c);
    c.body.applyImpulse({ x: rnd(1) * c.spec.mass, y: 3.2 * c.spec.mass, z: rnd(1) * c.spec.mass }, true);
    c.body.applyTorqueImpulse({ x: rnd(0.7) * c.spec.mass, y: 0, z: rnd(0.7) * c.spec.mass }, true);
  }
  function burst(p: THREE.Vector3, c?: Car) {
    for (let i = 0; i < 26; i++)
      x.fx.puff(i % 3 ? 'fire' : 'smoke', p.x + rnd(1), p.y + 0.8, p.z + rnd(1), rnd(6), 1 + Math.random() * 5, rnd(6), 1.2 + Math.random(), 1);
    for (let i = 0; i < 18; i++) x.fx.puff('dust', p.x, p.y + 0.3, p.z, rnd(9), 0.6, rnd(9), 1.4, 1, 1, p.y);
    for (let i = 0; i < 24; i++) x.fx.puff('spark', p.x, p.y + 1, p.z, rnd(9), 3 + Math.random() * 7, rnd(9), 0.06);
    g.audio.play('explosion', { pos: p, vol: 1 });
    for (const o of [...list])
      if (o !== c) {
        const d = o.position.distanceTo(p);
        if (d < 7) {
          o.damage((7 - d) * 7);
          if (!o.kin) {
            v.subVectors(o.position, p)
              .normalize()
              .multiplyScalar((7 - d) * 0.6 * o.spec.mass);
            o.body.applyImpulse(v, true);
          }
        }
      }
    for (const n of g.npcs.list) {
      const d = n.position.distanceTo(p);
      if (d < 6) n.hit((6 - d) * 14, p);
    }
    const pd = me().distanceTo(p);
    if (c && x.player === c) {
      api.exit();
      g.player.damage(45, p);
    } else if (pd < 7) g.player.damage((7 - pd) * 9, p);
    if (pd < 60) g.player.camera.shake(clamp(1 - pd / 60, 0, 1) * 0.6, 0.6);
  }
  const boxDist = (c: Car, p: THREE.Vector3, out?: THREE.Vector3) => {
    w.copy(p).sub(c.position);
    const q = w.dot(c.fwd),
      l = w.dot(c.left);
    const cz = clamp(q, -c.model.hl, c.model.hl),
      cx = clamp(l, -c.model.hw, c.model.hw);
    if (out) out.copy(c.position).addScaledVector(c.fwd, cz).addScaledVector(c.left, cx);
    return Math.hypot(q - cz, l - cx, Math.abs(w.y) > 2.5 ? w.y : 0);
  };
  const free = (p: THREE.Vector3, r: number) => {
    let b = r,
      f: Car | null = null;
    for (const c of list) {
      if (c.dead || c.burn >= 0 || c === x.player || Math.abs(c.position.x - p.x) > r + 5 || Math.abs(c.position.z - p.z) > r + 5) continue;
      if (c.driver === 'ai' && (c.story || c.police || Math.abs(c.speed) > 3)) continue;
      const d = boxDist(c, p);
      if (d < b) {
        b = d;
        f = c;
      }
    }
    return f;
  };
  /** The gauges are painted and on the chip before he sits in the car. */
  async function dials(l: Look) {
    const t = await inSteps(dash.ahead(l, SPECS[l]), () => 0.2);
    if (t) g.engine.gate.early(new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ map: t })));
  }
  function leave(at: THREE.Vector3 | null, turn = 0) {
    const c = x.player;
    if (!c) return;
    x.player = null;
    c.driver = null;
    if (hooked) g.ui.teach(null);
    hooked = false;
    c.special?.left();
    c.ctl = { gas: 0, brake: 1, steer: 0, hand: false };
    c.touched = g.time;
    exitWait = false;
    lock = g.time + 0.35;
    g.player.vehicle = null;
    if (g.player.state === 'vehicle') g.player.state = 'foot';
    if (at) g.player.teleport(at.x, at.z, c.yaw + turn, at.y);
    g.emit('vehicle:exit', { v: c });
  }
  const capsule = () => new RAPIER.Capsule(0.45, 0.32);
  /** A free standing place at this point of the car's own space, or nothing. */
  function stand(c: Car, l: number, z: number) {
    const W = g.physics.world,
      flat = _f.set(c.fwd.x, 0, c.fwd.z).normalize(),
      left = _l.crossVectors(up, flat),
      from = new THREE.Vector3(c.position.x, c.position.y + 1.1, c.position.z),
      p = c.position.clone().addScaledVector(left, l).addScaledVector(flat, z);
    const gy = g.physics.groundY(p.x, c.position.y + 1.6, p.z, 5);
    if (gy === null || Math.abs(gy - c.position.y) > 1.3) return null;
    p.y = gy;
    const dir = p
        .clone()
        .setY(gy + 1)
        .sub(from),
      len = dir.length();
    if (g.physics.raycast(from, dir.normalize(), len + 0.25, SOLID, next.on ? c.body : undefined)) return null;
    if (
      W.intersectionWithShape(
        { x: p.x, y: gy + 0.95, z: p.z },
        { x: 0, y: 0, z: 0, w: 1 },
        capsule(),
        undefined,
        groups(0xffff, G.STATIC | G.VEHICLE | G.PROP),
        undefined,
        c.body,
      )
    )
      return null;
    return p;
  }
  /** A standing place next to the car: driver's door first, then the other side, behind, in front. */
  function spot(c: Car) {
    const s = c.spec.seat,
      M = c.model,
      sd = s[0] >= -0.05 ? 1 : -1,
      o = M.hw + 0.55;
    const tries: [number, number][] = [
      [sd * o, s[2]],
      [-sd * o, s[2]],
      [sd * o, s[2] - 1.2],
      [-sd * o, s[2] - 1.2],
      [0, -M.hl - 0.7],
      [0, M.hl + 0.7],
      [sd * (o + 0.8), 0],
      [-sd * (o + 0.8), 0],
    ];
    for (const [l, z] of tries) {
      const p = stand(c, l, z);
      if (p) return p;
    }
    return null;
  }
  /** The same, or its roof. */
  const door = (c: Car) => spot(c) ?? c.position.clone().add(new THREE.Vector3(0, c.model.box.max.y + 0.1, 0));
  /** The player's own way into a vehicle or out of it: to the door, open it, sit down, shut it. Missions put him in and out at once. */
  let way: {
    c: Car;
    out: boolean;
    side: number;
    t: number;
    step: 'walk' | 'door' | 'shut';
    /** pressed again while he still climbed out: back in at once */ again?: boolean;
    /** the end of the car he goes round, 1 the front, and the seconds he may take */ end?: number;
    most?: number;
  } | null = null;
  const hero = () => g.player as unknown as Hero;
  /** one swings a leg over it: motorbikes and the zarang that carries goods */ const saddle = (c: Car) => !!c.spec.bike || c.look === 'cargo';
  /** beside the seat, and clear of the door that swings open */ const beside = (c: Car): [number, number] => {
    const D = DOORS[c.spec.file];
    return [
      OPEN[c.spec.file]?.stand ?? (c.look === 'cargo' ? 0.2 : c.model.hw) + (saddle(c) ? 0.42 : 0.5),
      D ? Math.min(D.z[0] - 0.12, c.spec.seat[2] - 0.2) : (OPEN[c.spec.file]?.gap ?? c.spec.seat[2]),
    ];
  };
  const noRoom = () => {
    lock = g.time + 0.3;
    g.ui.toast(['No room at the doors'], undefined, false, true);
  };
  const ROUND = 0.5;
  /** The door he can get to, the nearer one first, round the end of the car where there is room, and how far that is. */
  function reachable(c: Car, side: number) {
    const [bx, bz] = beside(c),
      l0 = w.dot(c.left),
      z0 = w.dot(c.fwd),
      far = c.model.hl + ROUND;
    /* no higher than a step */ const open = (l: number, z: number) => {
      const p = stand(c, l, z);
      return !!p && Math.abs(p.y - c.position.y) < 0.45;
    };
    for (const s of [side, -side]) {
      if (!stand(c, s * bx, bz)) continue;
      const l = l0 * s;
      if (l > c.model.hw) return { side: s, end: 0, far: Math.hypot(l - bx, z0 - bz) };
      const ends = Math.abs(z0) > c.model.hl ? [Math.sign(z0)] : [1, -1],
        ok = ends
          .filter((e) => open(s * bx, e * far) && (l > 0 || (open(0, e * far) && (l > -c.model.hw || open(-s * bx, e * far)))))
          .map((e) => ({ side: s, end: e, far: Math.abs(z0 - e * far) + Math.abs(l - bx) + Math.abs(bz - e * far) }))
          .sort((a, b) => a.far - b.far);
      if (ok.length) return ok[0];
    }
    return null;
  }
  const drop = () => {
    if (!way) return;
    if (!made || made.c !== way.c || made.done) way.c.door[way.side > 0 ? 0 : 1] = 0;
    way = null;
    hero().guide = null;
  };
  function getIn(c: Car) {
    const H = hero(),
      p = me();
    w.subVectors(p, c.position);
    const l = w.dot(c.left),
      sd = c.spec.seat[0] >= -0.05 ? 1 : -1,
      side = Math.abs(l) > c.model.hw * 0.6 ? Math.sign(l) : sd,
      [bx, bz] = beside(c),
      odd = Math.abs(c.speed) > 0.7 || c.up.y < 0.6; /* on its side */
    const go = next.on && !odd ? reachable(c, side) : null;
    if (next.on && !odd && !go) return noRoom();
    if (!go && (odd || !stand(c, side * bx, bz))) {
      H.glide(c, 0.45, !saddle(c));
      api.enter(c);
      return;
    }
    if (c.brain) c.brain.stopped = 2.5;
    /* whoever drives sees him come */ if (c.driver === 'ai' && !c.story && !c.spec.bike && DOORS[c.spec.file] && !made) oust(c);
    lock = g.time + 0.3;
    way = { c, out: false, side: go?.side ?? side, t: 0, step: 'walk', end: go?.end, most: go ? 1.6 + go.far / 1.5 : undefined };
  }
  function getOut(c: Car) {
    if (dark) return;
    const [bx, bz] = beside(c),
      sd = c.spec.seat[0] >= -0.05 ? 1 : -1,
      side = stand(c, sd * bx, bz) ? sd : stand(c, -sd * bx, bz) ? -sd : 0;
    if (!side) {
      const whole = next.on && !c.dead && c.burn < 0 && c.fuel > 0 && c.up.y >= 0.6;
      /* told once, he gets out at an end of the car */ if (whole && (g.time > told + 5 || !spot(c))) {
        /* whoever drives past is gone in a moment */ if (g.time < (tight ||= g.time + 1.2)) return;
        exitWait = false;
        tight = 0;
        told = g.time;
        return noRoom();
      }
      told = -9;
      if (whole && !g.ui.black) {
        dark = true;
        void g.ui.fade(1, 0.18).then(() => {
          dark = false;
          exitWait = false;
          if (x.player === c && spot(c)) api.exit();
          /* until he no longer sits */ setTimeout(() => void g.ui.fade(0, 0.3), 200);
        });
        return;
      }
      drop();
      H0(c);
      api.exit();
      return;
    }
    way = { c, out: true, side, t: 0, step: 'door' };
  }
  const H0 = (c: Car) => hero().glide(c, saddle(c) ? 0.68 : 0.4, !saddle(c));
  function steps(dt: number) {
    const q = way!,
      c = q.c,
      H = hero(),
      i = q.side > 0 ? 0 : 1,
      D = DOORS[c.spec.file];
    q.t += dt;
    if ((c.dead && !q.out) /* he can always leave a wreck */ || !list.includes(c)) return drop();
    if (q.step === 'shut') {
      if (H.board) return;
      if (q.t > (q.out ? 0.5 : 0.4)) {
        drop();
        const n = q.again && H.state === 'foot' && !x.player && !full() ? free(me(), 1.9) : null;
        if (n) tryEnter(n);
      }
      return;
    }
    if (q.out) {
      if (x.player !== c) return drop();
      const [bx, bz] = beside(c),
        p = stand(c, q.side * bx, bz),
        turn = q.side * 0.8;
      if (p && H.climb(c, q.side > 0 ? 1 : -1, p, turn)) leave(p, turn);
      else {
        if (D) c.door[i] = 1;
        H0(c);
        leave(p ?? door(c));
      }
      if (!DOORS[c.spec.file]) g.audio.play('door', { pos: c.position });
      q.step = 'shut';
      q.t = 0;
      return;
    }
    if (x.player || H.state !== 'foot' || full() || H.resist > 0.15 || Math.abs(c.speed) > 2.5 || boxDist(c, H.position) > 4.5 /* a scene took him elsewhere */)
      return drop();
    const wait = made && made.c === c && !made.done;
    if (wait) {
      q.t = 0;
      if (c.brain) c.brain.stopped = 1;
      if (c.cabin()!.open(q.side) > 0.6) c.door[i] = 1; /* it stays open for him */
    }
    const [bx, b0] = beside(c),
      bz = b0 - (wait ? 0.95 : 0),
      flat = _f.set(c.fwd.x, 0, c.fwd.z).normalize(),
      left = _l.crossVectors(up, flat);
    w.subVectors(H.position, c.position);
    const l = w.dot(left) * q.side,
      z = w.dot(flat);
    let tl = bx,
      tz = bz;
    if (q.most) {
      /* along the car, across its end, then to the door */ const e = (c.model.hl + ROUND) * q.end!;
      if (q.end && l < bx - 0.25) {
        tz = e;
        if (Math.abs(z) < c.model.hl + 0.3) tl = l > 0 ? bx : -bx;
      }
    } else if (l < bx - 0.3 && Math.abs(z) > c.model.hl - 0.1) tz = Math.sign(z) * (c.model.hl + 0.3); /* round the corner of the car first */
    const gd = (H.guide ??= { x: 0, z: 0, yaw: 0, hand: null, side: i });
    gd.x = c.position.x + left.x * tl * q.side + flat.x * tz;
    gd.z = c.position.z + left.z * tl * q.side + flat.z * tz;
    gd.side = i;
    gd.yaw = saddle(c) ? c.yaw : c.yaw - (q.side * Math.PI) / 2;
    const near = Math.hypot(H.position.x - gd.x, H.position.z - gd.z);
    if (wait) return;
    if (q.step === 'walk') {
      if ((near < 0.16 && tz === bz) || (q.most ? q.t > q.most - 0.6 && near < 0.5 && tz === bz : q.t > 2.2 && near < 1)) {
        q.step = 'door';
      } else if (q.most) {
        /* something stands in his way */ if (q.t > q.most) {
          drop();
          noRoom();
        }
        return;
      } else if (q.t > 2.8) {
        /* a long way round, or something stands in it */ if (boxDist(c, H.position) > 1.9) return drop();
        q.step = 'door';
      }
      /* his hand comes up in the last step */ if (q.most && D && near < 0.5 && tz === bz) gd.hand = c.cabin();
      if (q.step === 'walk') return;
    }
    H.guide = null;
    if (!H.climb(c, q.side > 0 ? 1 : -1)) {
      if (D) c.door[i] = 1;
      H.glide(c, saddle(c) ? 0.86 : 0.55, !saddle(c));
    }
    api.enter(c);
    if (H.board) lock = g.time + H.board.dur;
    else if (saddle(c)) lock = g.time + 1.1;
    q.step = 'shut';
    q.t = 0;
  }
  /** A hard crash: hurts, and throws him off a motorbike. */
  let blow: { n: number; from: THREE.Vector3 } | null = null;
  const hurt = () => {
    const b = blow,
      c = x.player;
    blow = null;
    if (!b || !c || g.player.state !== 'vehicle') return;
    if (c.spec.bike) {
      leave(door(c));
      g.player.tumble(b.n, b.from);
    } else g.player.damage(Math.min(35, b.n));
  };
  /** Car radio: key N, for anything with a dashboard. */
  let radio = false;
  const radioOff = () => {
    if (radio) g.audio.radio('off');
    radio = false;
  };
  /** the horn while H is held */ let toot: LoopHandle | null = null,
    tootT = 0;
  const api: VehiclesApi = {
    get fx() {
      return x.fx;
    },
    list,
    spawn: (kind: VehicleKind, o: VehicleSpawn) => {
      if (o.id) api.get(o.id)?.remove();
      const c = new Car(x, kind, o);
      c.touched = g.time;
      return c;
    },
    get: (id) => list.find((c) => c.id === id),
    nearest: (p, r) => {
      let b = r,
        f: Car | null = null;
      for (const c of list) {
        const d = boxDist(c, p);
        if (!c.dead && d < b) {
          b = d;
          f = c;
        }
      }
      return f;
    },
    enter(q: Vehicle) {
      const c = q as Car;
      if (x.player === c || c.dead) return;
      if (g.player.camera.mode === 'photo') g.player.camera.photo(false);
      /* nobody drives through the camera */ if (x.player) leave(null);
      if (c.driver === 'ai') {
        const sd = c.spec.seat[0] >= -0.05 ? 1 : -1,
          at = (way && stand(c, sd * (c.model.hw + 1.3), c.spec.seat[2] - 1.1)) || door(c);
        c.brain?.stop();
        c.brain = null;
        c.setKin(false, c.speed);
        c.driver = null;
        if (!c.story) complain(at);
        if (!c.story) g.emit('crime', { kind: 'theft', heat: 0.6 });
      }
      c.traffic = c.parked = false;
      c.touched = g.time;
      c.driver = 'player';
      c.ctl = { gas: 0, brake: 0, steer: 0, hand: false };
      x.player = c;
      c.wake();
      g.player.vehicle = c;
      if (g.player.state !== 'scripted') g.player.state = 'vehicle';
      lock = g.time + 0.35;
      exitWait = false;
      if (!way || !DOORS[c.spec.file]) g.audio.play('door', { pos: c.position });
      g.emit('vehicle:enter', { v: c });
    },
    stand: (c, l, f) => stand(c as Car, l, f),
    exit() {
      const c = x.player;
      if (!c) return;
      const p = door(c);
      leave(p);
      g.audio.play('door', { pos: c.position });
    },
    setTraffic(d) {
      if (traffic) {
        traffic.density = clamp(d, 0, 1.2);
        if (d <= 0) for (const c of [...list]) if (c.traffic && !c.seen) c.remove();
      } else pendingDensity = d;
    },
    get wanted() {
      return police?.level ?? 0;
    },
    set wanted(n: number) {
      if (police) {
        police.heat = 0;
        police.add(n);
        if (!n) police.clear();
      }
    },
    addHeat: (n) => police?.add(n),
    clearHeat: () => police?.clear(),
    get heatEnabled() {
      return police?.enabled ?? true;
    },
    set heatEnabled(on: boolean) {
      if (police) {
        police.enabled = on;
        if (!on) police.clear();
      }
    },
    parkedAt: (px, pz, pad) => {
      const s = traffic?.shown ? traffic.rows.at(px, pz, pad) : null;
      return s && { x: s.x, z: s.z, yaw: s.yaw, kind: s.kind };
    },
    keepClear(px, pz, r) {
      KEEP.push([px, pz, r]);
      traffic?.rows.free(px, pz, r);
    },
    need(looks = AFTER) {
      if (!ready) return stood.then(() => g.vehicles.need(looks));
      const l = looks.map((k) => SPECS[k as Look].file).filter((f) => !x.models.map.has(f));
      return l.length ? Promise.all(l.map((f) => x.models.load(f))) : null;
    },
    has: (looks = AFTER) => ready && looks.every((k) => x.models.map.has(SPECS[k as Look].file)),
    soon: (look) => x.models.load(SPECS[look as Look].file, true).then(() => void dials(look as Look)),
    async bring(look) {
      const l = look as Look,
        S = SPECS[l],
        n = tints.get(l) ?? 0,
        hex = S.colors[n % S.colors.length],
        mine = x.player?.look === l ? x.player : null;
      if (mine) mine.vis.paint(hex);
      else {
        await x.models.load(S.file);
        void dials(l);
        const q = placeNear(x, l, me(), x.player && x.player.speed > 4 ? x.player.yaw + Math.PI : g.player.camera.yaw, list.find((c) => c.look === l)?.body);
        if (!q) return 'none';
        for (const c of [...list]) if (c.look === l) c.remove();
        (api.spawn(BASE[l], { ...q, id: l, look: l, color: hex }) as Car).dust = 0.34;
      }
      tints.set(l, n + 1);
      return mine ? 'in' : 'here';
    },
    burst(p, q) {
      if (q) {
        const c = q as Car;
        if (c.dead) return;
        c.story = false;
        c.die(true);
      } else burst(p);
    },
    route: (a, b) =>
      x.roads
        ? (x.roads.route(a.x, a.z, b.x, b.z, a.y, b.y) as [number, number][])
        : [
            [a.x, a.z],
            [b.x, b.z],
          ],
  };
  let pendingDensity = 1;
  g.vehicles = api;
  Object.defineProperty(api, 'ctx', { value: x }); /* for the tests */
  const grumble = () => {
      const t = GRUMBLES[(Math.random() * GRUMBLES.length) | 0];
      void g.ui.say('Driver', t[0], t[1], 2.6);
    },
    off = (n: Npc) =>
      setTimeout(() => {
        if (n.down) return;
        n.faceTo(null);
        n.flee(me());
      }, 5000);
  function complain(p: THREE.Vector3) {
    try {
      const n = g.npcs.spawn({ model: DRIVERS[(Math.random() * DRIVERS.length) | 0], x: p.x, z: p.z, y: p.y });
      n.faceTo(me());
      grumble();
      off(n);
    } catch (e) {
      console.warn('driver', e);
    }
  }
  /** Whoever sits in it gets out by himself; the player waits beside the car till the door is free. */
  let made: { c: Car; all: Npc[]; seats: number[]; t: number; out: boolean; done: boolean } | null = null;
  function oust(c: Car) {
    const l = c.spec.seat[0] > 0,
      seats = [0];
    for (const [bit, k] of [
      [1, 1],
      [2, l ? 2 : 3],
      [4, l ? 3 : 2],
      [8, l ? 4 : 5],
      [16, l ? 5 : 4],
    ])
      if (c.pass & bit && c.way(k) !== null) seats.push(k);
    made = {
      c,
      seats,
      t: 0,
      out: false,
      done: false,
      all: seats.map((_, i) =>
        g.npcs.spawn({ model: DRIVERS[(c.who + i) % DRIVERS.length], x: c.position.x, z: c.position.z, y: c.position.y, story: true, id: 'ousted' + i }),
      ),
    };
  }
  function ousting(dt: number) {
    const m = made!,
      { c, all } = m,
      gone = () => {
        all.forEach((n) => n.remove());
        made = null;
      };
    m.t += dt;
    if (m.done) {
      if (c.dead || all.every((n) => n.position.distanceTo(me()) > 80)) gone();
      return;
    }
    if (m.out) {
      if (m.t > 12) gone();
      /* he was hurt or is held: nobody waits for ever */ return;
    }
    if (m.t > 4 || c.driver !== 'ai') return gone();
    if (Math.abs(c.speed) > 1) return;
    const s = c.spec.seat[0] >= -0.05 ? 1 : -1;
    if (all.some((n, i) => !n.seated && (void n.getIn(c, m.seats[i], { now: true }), !n.seated))) return; /* real figures take the place of the plain ones */
    m.out = true;
    c.brain?.stop();
    c.brain = null;
    c.setKin(false, 0);
    c.driver = null;
    c.pass = 0;
    c.traffic = false;
    c.touched = g.time;
    c.ctl = { gas: 0, brake: 1, steer: 0, hand: true };
    g.emit('crime', { kind: 'theft', heat: 0.6 });
    all.forEach(
      (n, i) =>
        void n.getOut().then(() => {
          if (!i) m.done = true;
          if (n.down || made !== m) return;
          const p = n.position,
            k = Math.sign((p.x - c.position.x) * c.left.x + (p.z - c.position.z) * c.left.z) || s;
          void n.walkTo(p.x + c.left.x * k * 1.6 + c.fwd.x * 1.1, p.z + c.left.z * k * 1.6 + c.fwd.z * 1.1).then(() => {
            n.faceTo(me());
            if (!i) grumble();
            off(n);
          });
        }),
    );
  }
  // ---- people in the way
  /** A child, or somebody on holy ground, who can't get out of the way: the car stops before him, whoever drives. */
  function halt(c: Car, n: Npc) {
    w.subVectors(n.position, c.position);
    const V = Math.abs(c.speed),
      gap = w.dot(c.fwd) * Math.sign(c.speed) - c.model.hl - 0.7,
      most = Math.sqrt(24 * Math.max(0, gap));
    if (V <= most || gap < -c.model.hl || Math.abs(w.dot(c.left)) > c.model.hw + 0.4 || Math.abs(w.y) > 2.2 || !n.penned?.(c)) return;
    const l = c.body.linvel(),
      k = most / V;
    c.body.setLinvel({ x: l.x * k, y: l.y, z: l.z * k }, true);
  }
  function people() {
    for (const c of list) {
      const V = Math.abs(c.speed);
      if (V < 0.3) continue;
      const isMe = c === x.player;
      if (!isMe && c.camD > 150) continue;
      for (const n of g.npcs.list) {
        if (n.down || n.seated || n.aboard) continue;
        if (n.kept) {
          halt(c, n);
          continue;
        }
        if (V < 2.4) continue;
        const p = n.position;
        if (Math.abs(p.x - c.position.x) > 6 || Math.abs(p.z - c.position.z) > 6) continue;
        if (boxDist(c, p) > 0.32 || (hitAt.get(n) ?? -9) > g.time - 1.2) continue;
        w.subVectors(p, c.position);
        if (w.dot(c.fwd) * c.speed < 0) continue;
        if (!isMe && (c.brain as { meek?: boolean } | null)?.meek) {
          const k = 4 * (Math.sign(w.dot(c.left)) || 1);
          (n as unknown as Person).shove(c.left.x * k, c.left.z * k);
          continue;
        }
        hitAt.set(n, g.time);
        n.hit(V * 6.5, c.position);
        if (isMe) {
          g.emit('crime', { kind: 'hit', heat: clamp(V / 14, 0.4, 1) });
          g.player.camera.shake(0.12, 0.2);
        }
        c.body.applyImpulse({ x: -c.vel.x * 0.07 * c.spec.mass, y: 0, z: -c.vel.z * 0.07 * c.spec.mass }, true);
      }
      if (!isMe && !x.player && g.player.state === 'foot' && boxDist(c, me()) < 0.3 && V > 3 && (hitAt.get(api) ?? -9) < g.time - 1.2) {
        w.subVectors(me(), c.position);
        if (w.dot(c.fwd) * c.speed > 0) {
          hitAt.set(api, g.time);
          g.player.damage(V * 3.2, c.position);
        }
      }
    }
  }
  const points = new Points(),
    met = new Set<string>();
  let hookT = 0,
    fresh = false,
    hooked = false,
    shown = 0;
  /** The keys of the four cars of the typed words: Q and L (special.ts). */
  function skill(c: Car, Z: Special) {
    const I = g.input,
      W = Z.winch,
      k = c.spec.skills!;
    if (!met.has(c.look) && c.driver === 'player') {
      met.add(c.look);
      g.ui.toast([cap(name(c))], Z.keys, false, true);
    }
    if (k.lamps && I.pressed('KeyL')) {
      Z.lamps = !Z.lamps;
      g.audio.play('ui_click', { vol: 0.4 });
    }
    if (I.pressed('KeyQ')) {
      const m = Z.press();
      if (m) {
        g.audio.play('ui_click', { vol: 0.5 });
        g.ui.toast(m[0], m[1], false, true);
      } else if (W) {
        hookT = g.time;
        fresh = !W.on;
        if (fresh) {
          if (W.toggle() === 'on') g.ui.teach(['Hold {Q}: wind in   {Q} short: let go']);
          else g.ui.toast(['Nothing to hook on to'], ['Point the front at a rock, a tree or a car, up to 30 metres away.'], false, true);
        }
      }
    }
    if (W?.on) {
      W.reel = I.down('KeyQ') && g.time - hookT > 0.25;
      if (!fresh && I.released('KeyQ') && g.time - hookT < 0.25) W.free();
      if (!W.on) g.ui.teach(null);
    } else if (W && hooked) g.ui.teach(null);
    hooked = !!W?.on;
  }
  function score(dt: number, c: Car | null) {
    const p = points.update(dt, c && c.spec.drift ? c : null, g.time);
    if (p) {
      g.ui.score(Math.round(p.n / 10) * 10, p.over ? (p.lost ? 'lost' : 'done') : p.times > 1 ? `x${p.times}` : '');
      shown = p.over ? 1.6 : 9;
    } else if (shown > 0 && (shown -= dt) <= 0) g.ui.score(null);
  }
  function drive() {
    const c = x.player;
    g.input.driving = !!c;
    g.input.slides = !!c?.spec.drift;
    if (!c) return;
    const I = g.input,
      C = c.ctl,
      B = hero().board;
    if (g.player.state === 'scripted' || g.ui.blocking === true || (B && B.t < B.dur * 0.85) /* first both legs in */ || hero().mounting) {
      C.gas = 0;
      C.steer = 0;
      C.brake = 0.6;
      C.hand = false;
      return;
    }
    const gas = I.trigger.gas,
      br = I.trigger.brake,
      v = c.speed;
    /* a stick: nothing in its dead middle, then fine at first, and full lock well before the rim, so that a thumb pushed up and sideways still turns hard */ C.steer =
      I.usingPad
        ? -Math.sign(I.move.x) * clamp((Math.abs(I.move.x) - 0.16) / 0.7, 0, 1) ** 1.5
        : -clamp(I.move.x * (Math.abs(I.move.y) > 0.1 && Math.abs(I.move.x) > 0.1 ? 1.4142 : 1), -1, 1);
    C.hand = I.down('Space');
    C.drift = !!c.spec.drift && I.down('ShiftLeft');
    const g1 = gas > 0.05 ? Math.min(1, gas * (I.usingPad ? 1 : 1.42)) : 0,
      b1 = br > 0.05 ? Math.min(1, br * (I.usingPad ? 1 : 1.42)) : 0;
    if (v > 0.8) {
      C.gas = b1 ? 0 : g1;
      C.brake = b1;
    } else if (v < -0.8) {
      C.gas = g1 ? 0 : -b1;
      C.brake = g1;
    } else {
      C.gas = g1 - b1;
      C.brake = 0;
    }
    const Z = c.special;
    if (Z) {
      Z.both =
        !!c.spec.skills!.start &&
        ((I.down('KeyW') && I.down('KeyS')) || (I.trigger.gas > 0.5 && I.trigger.brake > 0.5)) &&
        Math.abs(v) < (Z.both ? 3 : 1.5) &&
        !exitWait;
      if (Z.both) {
        /* with the wheel turned the burning tyres swing it round */ const turn = c.spec.skills!.start === 'burn' && Math.abs(C.steer) > 0.45;
        C.gas = turn ? 1 : 0;
        C.brake = turn ? 0 : 1;
        C.drift ||= turn;
      }
    }
    if (exitWait) {
      C.gas = 0;
      C.brake = 1;
    }
  }
  /** If no module built a deck on a bridge, lay a plain one so that nobody drops into the river. */
  function deckCheck() {
    const p = me();
    for (const { b } of x.roads.bridges) {
      if (decks.has(b) || Math.hypot(p.x - b.x, p.z - b.z) > 95) continue;
      decks.add(b);
      const y = x.roads.deck(b.x, b.z) ?? b.y;
      const h = g.physics.groundY(b.x, y + 2.5, b.z, 12);
      if ((h !== null && h > y - 0.8) || g.world.floorAt(b.x, b.z, y + 0.5) > y - 0.8) continue;
      const s = Math.sin(b.yaw),
        c = Math.cos(b.yaw),
        P: number[] = [],
        I: number[] = [],
        n = 24,
        L = b.len / 2 + 5;
      for (let i = 0; i <= n; i++) {
        const l = -L + (2 * L * i) / n,
          cx = b.x + s * l,
          cz = b.z + c * l,
          e = clamp((L - Math.abs(l)) / 5, 0, 1);
        const yy = Math.max(g.world.heightAt(cx, cz) * (1 - e) + (x.roads.deck(cx, cz, 6) ?? y) * e, g.world.heightAt(cx, cz) + 0.02);
        for (const k of [1, -1]) P.push(cx + (c * b.w * k) / 2, yy, cz - (s * b.w * k) / 2, cx + (c * b.w * k) / 2, yy - 0.7, cz - (s * b.w * k) / 2);
        if (i < n) {
          const o = i * 4;
          I.push(o, o + 4, o + 2, o + 2, o + 4, o + 6, o + 1, o + 5, o, o, o + 5, o + 4, o + 2, o + 6, o + 3, o + 3, o + 6, o + 7);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      geo.setIndex(I);
      const flat = geo.toNonIndexed();
      flat.computeVertexNormals();
      const m = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: 0x8d8477, roughness: 0.95, side: THREE.DoubleSide }));
      m.receiveShadow = m.castShadow = true;
      m.name = 'fallback_deck';
      g.scene.add(m);
      g.physics.trimesh(geo, new THREE.Matrix4());
    }
  }
  /** Fetches a body after the title and gets it ready for the first car and the first row that needs it. */
  async function arrive(l: Look) {
    await x.models.load(SPECS[l].file, true);
    const m = x.models.get(l);
    if (!x.models.has(l)) return;
    if (!x.pool.has(m)) x.pool.set(m, [new Visual(m, x.models)]);
    for (const q of x.pool.get(m)!) g.engine.gate.early(q.root);
    traffic.rows.prepare(l);
  }
  /** The bodies that may come after the title: none in a page that begins by itself, and never one of his own vehicles, which stand where he left them. */
  function after() {
    if (!chosen(g.q)) return [];
    const own = (g.missions as unknown as { life?: { wheels?: { rides?: { look: string }[] } } }).life?.wheels?.rides;
    return AFTER.filter((l) => !Array.isArray(own) || !own.some((r) => r.look === l));
  }
  return {
    name: 'vehicles',
    async init() {
      const rest = after();
      await x.models.init(rest);
      await g.world.stands;
      /* the menu is up meanwhile, and others waited for the same moment: the page gets a turn between the pieces */ await breath();
      x.roads = new Roads(g);
      await breath();
      x.fx = new Fx(g);
      await breath();
      traffic = new Traffic(x);
      await breath();
      police = new Police(x, traffic);
      traffic.density = pendingDensity;
      if (g.q.has('notraffic')) traffic.density = 0;
      g.physics.onContact((h1, h2, f) => {
        const a = g.physics.owners.get(h1),
          b = g.physics.owners.get(h2);
        const ca = a instanceof Car ? a : null,
          cb = b instanceof Car ? b : null;
        if (!ca && !cb) return;
        let p: THREE.Vector3 | null = null;
        const W = g.physics.world,
          k1 = W.getCollider(h1),
          k2 = W.getCollider(h2);
        if (k1 && k2)
          W.contactPair(k1, k2, (mf) => {
            if (!p && mf.numSolverContacts() > 0) {
              const q = mf.solverContactPoint(0);
              if (q) p = v.set(q.x, q.y, q.z).clone();
            }
          });
        for (const [c, o] of [
          [ca, b],
          [cb, a],
        ] as const)
          if (c) {
            const dv = f / 60 / c.spec.mass - 0.2;
            if (dv > 0.12) c.contact(dv, o, p);
          }
      });
      g.on('crime', (e) => police.add(e.heat));
      g.on('vehicle:hit', (e) => {
        const p = x.player;
        if (!p || e.a !== p || e.power < 2.5) return;
        const o = e.b as Car;
        if (o.story && !o.police) return;
        if (o.traffic || o.police) police.add(o.police ? 0.5 : clamp(e.power / 16, 0.12, 0.5));
      });
      g.on('player:dead', () => {
        police.clear();
        if (x.player) leave(null);
      });
      g.on('vehicle:crash', (e) => {
        if (e.v === x.player) {
          g.player.camera.shake(clamp(e.power * 0.03, 0.04, 0.45), 0.35);
          if (g.player.state === 'vehicle' && e.power > (x.player!.spec.bike ? 7 : 11))
            blow = { n: x.player!.spec.bike ? (e.power - 5) * 3 : (e.power - 9) * 2, from: e.pos.clone() };
        }
      });
      let tgt: Car | null = null;
      const at = new THREE.Vector3();
      g.interact.add({
        id: 'vehicle',
        r: 1.9,
        priority: 0,
        get label(): Pair {
          return tgt
            ? tgt.locked
              ? [`${cap(name(tgt))} (locked)`, `${nameFa(tgt)} (قفل)`]
              : tgt.driver === 'ai'
                ? [`Take the ${name(tgt)}`, `${nameFa(tgt)} را بگیر`]
                : [`Get ${tgt.spec.bike || tgt.look === 'tractor' ? 'on' : 'in'} the ${name(tgt)}`, `به ${nameFa(tgt)} بالا شو`]
            : ['', ''];
        },
        pos: () => {
          const p = me();
          if (tgt) {
            boxDist(tgt, p, at);
            at.y = p.y;
          }
          return at;
        },
        enabled: () => {
          tgt = !x.player && !way && !full() && g.time > lock ? free(me(), 1.9) : null;
          if (
            tgt?.driver === 'ai' &&
            (g.ui as unknown as { marks?: Map<string, unknown> }).marks?.has('story-bike') &&
            (g.vehicles.get('bike')?.position.distanceTo(me()) ?? 99) < 12
          )
            tgt = null;
          /* his own motorbike is the goal: no offer of the car that waits beside it */ return (
            !!tgt &&
            !tgt.quiet &&
            !(tgt.locked && (g.player.crouching /* he hides behind it */ || (g.player as unknown as { gun?: object | null }).gun || g.audio.mood === 'chase'))
          );
        },
        run: () => {
          if (tgt) tryEnter(tgt);
        },
      });
      await breath();
      dash = new Dash((m) => g.engine.adoptMaterial(m));
      await breath();
      tank = x.tank = new Tank(x);
      ready = true;
      begun();
      for (const l of rest) void later(() => arrive(l));
    },
    /** one of each kind, kept for the first car that needs it */
    warm() {
      const out: THREE.Object3D[] = [];
      for (const m of x.models.map.values()) {
        if (!x.pool.get(m)?.length) x.pool.set(m, [new Visual(m, x.models)]);
        out.push(x.pool.get(m)![0].root);
      }
      out.push(dash.early());
      return out;
    },
    warmed() {
      for (const l of x.pool.values()) for (const v of l) v.root.removeFromParent();
      dash.put();
    },
    fixed(dt) {
      if (!ready) return;
      drive();
      for (const c of list) c.capture();
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        if (!c) continue;
        c.settleContacts();
        c.brain?.update(dt);
        c.fixed(dt);
      }
      people();
    },
    update(dt) {
      if (!ready) return;
      if (made) ousting(dt);
      if (way) steps(dt);
      if (blow) hurt();
      if (x.player && g.player.vehicle === null) leave(null);
      /* the player module put him elsewhere */ const I = g.input,
        c = x.player,
        B = hero().board,
        blocked = g.ui.blocking === true;
      if (c && !blocked && g.player.state !== 'scripted') {
        if (I.pressed('KeyH') && c.mute) c.horn();
        else if (I.pressed('KeyH') && !c.dead && !toot) {
          toot = g.audio.loop('horn', { pos: c.position, vol: 0.8 });
          tootT = g.time + 0.28;
        }
        if (toot) c.horn();
        /* silent now, but people hear it */ if (I.pressed('KeyN') && !c.spec.bike && c.look !== 'tractor') {
          radio = true;
          g.audio.radio('next');
          g.audio.play('ui_click', { vol: 0.4 });
        }
        if (radio && I.pressed('KeyZ')) g.audio.radio('song');
        if (c.special) skill(c, c.special);
        if (I.pressed('KeyR') && (c.flipped || (Math.abs(c.speed) < 2 && !(c.special && I.usingPad)))) /* there LB is the key Q as well */ c.free();
        if (
          (I.pressed('KeyF') || (I.pressed('KeyE') && !g.interact.current && !c.box)) /* there it is the next gear */ &&
          (g.time > lock || (B && !B.out && B.t > 1)) /* pressed while he still sits down: right after it */
        )
          if (!dark && (!exitWait || !tight)) {
            exitWait = !exitWait;
            tight = 0;
          }
        if (exitWait && g.time > lock && Math.abs(c.speed) < 2.2 && !way) getOut(c);
      } else if (!c && !blocked && I.pressed('KeyF') && g.time > lock && !way && g.player.state === 'foot' && !(g.player as unknown as { ski?: { on: boolean } }).ski?.on) {
        const n = free(me(), 1.9);
        if (n && !full()) tryEnter(n);
      } else if (!c && !blocked && I.pressed('KeyF') && way?.out && way.step === 'shut' && way.t > 0.2) way.again = true;
      if (c && !blocked && Math.abs(c.ctl.gas) > 0.4 && Math.abs(c.speed) < 0.7 && g.time - (g.world.end?.held ?? -9) > 1) {
        if ((jam += dt) > 3.5) {
          jam = -25;
          g.ui.toast(['Stuck?', 'بند ماندی؟'], ['Press R to get back on the road', '{R} را بزن تا پس سر سرک شوی']);
        }
      } else if (jam > 0) jam = 0;
      else if (jam < 0) jam = Math.min(0, jam + dt);
      score(dt, c);
      if (radio && (!c || c.dead)) radioOff();
      if (toot) {
        if (!c || c.dead || (!I.down('KeyH') && g.time > tootT)) {
          toot.stop(0.1);
          toot = null;
        } else toot.set({ pos: c.position });
      }
      if (g.started) {
        traffic.update(dt);
        police.update(dt);
      }
      if (traffic.shown) traffic.rows.draw();
      if ((bridgeT -= dt) < 0) {
        bridgeT = 0.7;
        deckCheck();
      }
      g.camera.getWorldPosition(camP);
      const night = g.engine.uniforms.gNight.value;
      x.fx.begin();
      for (let i = list.length - 1; i >= 0; i--) list[i]?.frame(dt, g.physics.alpha, camP, night);
      const s = x.fx.spot,
        p = x.player;
      const roof = !!p?.special?.lamps && !p.dead;
      if (p && !p.mute && (p.lights || roof)) {
        const h = p.model.heads;
        v.copy(h[0]);
        if (h[1]) v.add(h[1]).multiplyScalar(0.5);
        if (roof) v.set(0, ROOF[1], ROOF[2]);
        v.applyMatrix4(p.root.matrixWorld);
        s.position.copy(v);
        s.target.position.copy(v).addScaledVector(p.fwd, 14).addScaledVector(p.up, -0.1);
        s.target.updateMatrixWorld();
        s.intensity = POWER * (roof ? 2.6 : 1) * clamp((night - 0.1) * 3, 0, 1);
      } else s.intensity = 0;
      x.fx.end(dt);
      tank.update(dt);
      SEAT.value = p && g.player.camera.first && !p.spec.bike && !p.spec.open ? 1 : 0;
      dash.update(dt, p, night, !!p && (g.player.camera.first || p.camD < 1.5)); /* from outside it is a black box in the windscreen */
    },
  };
  /** Something in his arms, or still on the ground after a fall: no getting in. */
  function full() {
    const p = g.player as unknown as { load?: unknown; busy?: boolean };
    return !!p.load || !!p.busy;
  }
  function tryEnter(c: Car) {
    if (c.locked) {
      g.ui.toast(['Locked', 'قفل است']);
      lock = g.time + 0.3;
      return;
    }
    getIn(c);
  }
}
const _f = new THREE.Vector3(),
  _l = new THREE.Vector3();
const rnd = (s: number) => (Math.random() * 2 - 1) * s;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
