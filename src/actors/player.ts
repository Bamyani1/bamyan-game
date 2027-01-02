import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { headless } from '../vehicles/cabin';
import { next } from '../core/next';
import { PACE, link } from '../combat/view/link';
import type { Game, PlayerApi, System, Vehicle } from '../core/types';
import { Camera, wrap, type Subject } from './camera';
import { Knees, type Leaf } from './moves';
import { FIRST, colours, outfit, sameWear, wearHers, type Wear } from './outfits';
import { HURT, PACK, heroFile, wears } from './jan';
import { JanDay } from './jan_day';
import { CAST, type Who } from './cast';
import { apparel, type Person } from './person';
import { coats, Rig, character, dyed, SETTLE, type CharDef, type Limp } from './rig';
import { carAt, chin, settle, shared, shoved, standOff, strikeTime, velOf, type FighterNpc } from './shared';
import { Steps, ease as spring, steps, turn } from './steps';
import { Sets } from './sets';
import { Lead } from './lead';
import { Leap } from './leap';
import { Treads } from './treads';
import { Way } from './way';
import { Board, type Cabin, openDoor } from './board';
import type { Closer } from '../fight/close';
import { Boxer, next as blowOf, type Blow } from '../fight/boxer';
import { wool } from './winter';
import { Mind } from './mind';
import { Skid, slides } from './skid';
import { Swim, swims } from './swim';
import { Ski } from '../ski';
import { clamp, spring as calm } from './view_math';
import { surface } from './ground';
import { Deeds } from './deeds';
import { Lease } from './keeper';
import { Limits, type Leave } from './limits';
import { Aside, Room } from './room';
import { GRAV, HH, Over, R } from './over';
import { Reach } from './reach';
import { paving } from '../world/paving';
import { ruffle } from './look/ruffle';
import { here } from '../city';
import { leadOf } from '../game/lead';
import { aj } from '../ajian/aj';

const WALK = 1.5,
  JOG = 3.6,
  SPRINT = 6.4,
  /** radians off the way he runs at which his feet push him when he turns nearly round */ BEND = 1.75,
  CROUCH = 1.25;
interface Attack {
  clip: string;
  /** seconds since the key */ t: number;
  /** when it lands */ hit: number;
  end: number;
  dmg: number;
  heavy: boolean;
  reach: number;
  done: boolean;
  /** 1 left fist, -1 right */ side: number;
  /** where the wrist goes, once it has landed */ spot: THREE.Vector3 | null;
  /** the whoosh was heard */ swung?: boolean;
  target: FighterNpc | null;
  /** how far from the other man he stands when it lands, and what lands */ off: number;
  limb: 'L_Hand' | 'R_Hand' | 'L_Foot' | 'R_Foot';
  /** a kick with the gun in his hands */ boot?: boolean;
  /** a blow of the recorded boxer */ own?: Blow;
  /** nobody is there: so far he goes with it, a place in the world */ to?: { x: number; z: number };
}
/** a dodge: seconds, and speed at its start in m/s */ const DODGE = 0.34,
  HOP = 6.6;
const _s = { v: 0 },
  _v = new THREE.Vector3(),
  _e = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _slip = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  DOWN = new THREE.Vector3(0, -1, 0);
const approach = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
const ease = (x: number) => x * x * (3 - 2 * x),
  _o = [0, 0, 0];

const _hang = new THREE.Euler(),
  _back = new THREE.Vector3();
export class Hero implements PlayerApi {
  root = new THREE.Group();
  position = new THREE.Vector3();
  velocity = new THREE.Vector3();
  yaw = 0;
  health = 100;
  /** wounds close by themselves; a mission can turn it off */ mends = true;
  maxHealth = 100;
  stamina = 100;
  state: PlayerApi['state'] = 'foot';
  vehicle: Vehicle | null = null;
  camera: Camera;
  rig: Rig | null = null;
  body!: RAPIER.RigidBody;
  col!: RAPIER.Collider;
  kcc!: RAPIER.KinematicCharacterController;
  p = new THREE.Vector3();
  private pp = new THREE.Vector3();
  s = 0;
  real = 0;
  vy = 0;
  private kx = 0;
  private kz = 0;
  mx = 0;
  mz = 0;
  private strafe = false;
  wish = { x: 0, z: 0, m: 0 };
  gait = JOG;
  /** m/s of the version that is on */ private get jog() {
    return next.on ? PACE.run : JOG;
  }
  private get dash() {
    return next.on ? PACE.sprint : SPRINT;
  }
  private stood = 9;
  private sprinting = false;
  private walking = false;
  crouching = false;
  /** a story has him on his hands and knees: he doesn't sit down on his heels, and he doesn't hide */ fours = false;
  /** down on one hip out of a sprint: skid.ts */ readonly skid = new Skid();
  /** in the water of the lakes: swim.ts */ readonly swim = new Swim(this);
  /** down a slope of snow: ski/index.ts */ readonly ski: Ski;
  private low = 0;
  private yawV = 0;
  /** how far he leans into a long bend, radians */ private bank = 0;
  ground = true;
  private held = 0;
  private tired = false;
  rest = 0;
  wade = false;
  tick = 0;
  slope = 0;
  private lost = 0;
  private atk: Attack | null = null;
  private combo = 0;
  private comboT = 0;
  private buf: 'light' | 'heavy' | null = null;
  private bufT = 0;
  private lock: FighterNpc | null = null;
  private guardT = 0;
  private guarding = false;
  dodge = 0;
  private dx = 0;
  private dz = 0;
  stun = 0;
  down = 0;
  safe = 0;
  private hurtT = 9;
  private hits = 0;
  knees = new Knees();
  busy = false;
  private was = false;
  /** the car or bike he sits in */ private seated: Vehicle | null = null;
  private hidden = false;
  private subj: Subject;
  private times = { punch_l: 0.25, punch_r: 0.27, kick: 0.4 } as Record<string, number>;
  private mind: Mind | null = null;
  private hold = 0;
  private stance = false;
  /** guard, blows and feet of a recorded boxer: fight/boxer.ts */ private box: Boxer | null = null;
  private rows = 0;
  private lastBlow = '';
  /** walls, jumps and landings: over.ts */ readonly over = new Over(this);
  /** loads, doors, cars and saddles: reach.ts */ readonly reach = new Reach(this);
  /** Takes a load in his arms, or lets it go (null). */
  carry(o: THREE.Object3D | null) {
    this.reach.carry(o);
  }
  /** Starts to get in by the door on this side (1 left), or out of it to a place in the world. */
  climb(on: Vehicle, side: 1 | -1, to: THREE.Vector3 | null = null, turn = 0) {
    return this.reach.climb(on, side, to, turn);
  }
  /** Down on one knee beside something, both hands free, and up again. */
  kneel(on: boolean) {
    return this.reach.kneel(on);
  }
  /** which action has his body: deeds.ts */ readonly deeds = new Deeds(this);
  /** what lies in his arms */ get load() {
    return this.reach.load;
  }
  get kneeling() {
    return this.reach.kneeling;
  }
  /** whom he last took hold of from behind */ took: Person | null = null;
  /** Takes somebody from behind without a sound: true once he lies there. */
  takeDown(q: Person) {
    return this.reach.takeDown(q);
  }
  /** From where he is now into the seat, or out of it, in this many seconds. */
  glide(on: Vehicle, dur: number, low: boolean) {
    this.reach.glide(on, dur, low);
  }
  constructor(readonly g: Game) {
    this.camera = new Camera(g);
    this.ski = new Ski(this);
    this.root.name = 'player';
    if (next.can)
      g.on('next:change', () => {
        this.reach.bow = this.reach.bowT = 0;
        if (this.rig && !this.reach.knee) this.rig.kneel = 0;
        if (this.rig) this.rig.hunker = 0;
        this.limit = 1e9;
        this.crouching = this.walking = this.tired = false;
        this.stamina = 100;
      });
    g.scene.add(this.root);
    const h = g.world.anchor('home', 60, -232);
    this.position.set(h.x, g.world.floorAt(h.x, h.z), h.z);
    this.p.copy(this.position);
    this.pp.copy(this.position);
    this.subj = { pos: this.position, yaw: 0, speed: 0, crouch: 0, aim: 0, vehicle: false, bike: false, top: 0, len: 0, head: new THREE.Vector3(), eyeYaw: 0 };
    const w = g.physics.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.p.x, this.p.y + HH + R, this.p.z));
    this.col = w.createCollider(
      RAPIER.ColliderDesc.capsule(HH, R)
        .setFriction(0)
        .setCollisionGroups(groups(G.PLAYER, SOLID | G.PROP | G.NPC | G.SENSOR)),
      this.body,
    );
    g.physics.owners.set(this.col.handle, this);
    const k = (this.kcc = w.createCharacterController(0.02));
    k.enableSnapToGround(0.34);
    k.setMaxSlopeClimbAngle(0.87);
    k.setMinSlopeSlideAngle(0.92);
    k.setApplyImpulsesToDynamicBodies(false); /* else he pushes with his whole weight 60 times a second, enough to shove a lorry */
    k.setSlideEnabled(true);
    shared.receive = (n, f, heavy) => this.receive(n, f, heavy);
    g.engine.canvas.addEventListener('mousedown', () => {
      if (g.started && !g.paused && g.ui.blocking !== true && !g.q.get('cam')) g.input.lock();
    });
  }
  async init() {
    /* where Arezu is the main character she stands there from the start, and his files are not fetched */ const her = leadOf(here.id) === 'roya',
      [{ def, lib }, st] = await Promise.all([character(this.g, her ? CAST.roya.is.m : 'hero'), steps(this.g)]);
    const r = (this.rig = new Rig(def, lib, this.root));
    if (this.g.q.get('scarf') === 'up') wears([...r.full, ...r.low], { up: true }); /* over his nose, to look at it */
    if (st) {
      r.steps = new Leap(st);
      r.foresee = this.foresee;
    }
    this.watch(r);
    if (her) this.dressed(r, (this.who = 'roya'));
    // own materials, so that the hero can be hidden from the camera while still casting a shadow
    const own = new Map<THREE.Material, THREE.Material>();
    if (!her) r.setMaterial((m) => {
      let c = own.get(m);
      if (!c) {
        c = dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5, glove: /_body/.test(m.name) });
        own.set(m, c);
      }
      return c;
    });
    this.g.engine.adopt(this.root);
    for (const k of Object.keys(this.times)) this.times[k] = strikeTime(r, k);
    this.box = new Boxer(r);
    void slides(r.lib);
    void swims(r);
    r.onStep = (left) => {
      const v = this.led?.v ?? this.real;
      this.camera.own.foot(left);
      this.g.emit('footstep', {
        pos: this.position.clone(),
        surface: this.wade ? 'water' : surface(this.g, this.p),
        run: this.real > 2.4,
        player: true,
        gait: this.low > 0.5 ? 'crouch' : v > 5 ? 'sprint' : v > 2.4 ? 'run' : 'walk',
        v,
      });
    };
    const h = this.g.world.anchors.get('home');
    if (h) this.teleport(h.x, h.z, h.yaw, h.y);
    else this.teleport(this.p.x, this.p.z, this.yaw);
  }
  /** What he wears now. */ worn: Wear = { ...FIRST };
  private dressing = 0;
  /** Other clothes: a new body on the same root. Its files and shaders are ready before it is swapped in, so nothing flickers. The last call wins. */
  async wear(w: Wear) {
    if (this.who !== 'jan') {
      this.worn = { ...w };
      if (this.who === 'roya') wearHers(w);
      return;
    }
    if (sameWear(w, this.worn)) {
      this.dressing++;
      return;
    }
    if (
      await this.swap(
        () => outfit(this.g, w),
        (r) => r.setMaterial(colours(w)),
      )
    )
      this.worn = { ...w };
  }
  /** Whom one plays: Jan Mohsen in the clothes of his wardrobe, or one of his friends as they stand in cast.ts. */ who: 'jan' | Who = 'jan';
  async become(who: 'jan' | Who) {
    if (who === this.who) return;
    const l = who === 'jan' ? null : CAST[who].is,
      w = this.worn;
    const ok = await this.swap(
      async () => (l ? (await character(this.g, l.m)).def : outfit(this.g, w)),
      (r) => {
        if (who !== 'jan') return this.dressed(r, who);
        this.root.scale.setScalar(1);
        r.setMaterial(colours(w));
      },
    );
    if (ok) this.who = who;
  }
  /** One of his friends as the hero: the size, the way of walking and the colours. */
  private dressed(r: Rig, who: Who) {
    const l = CAST[who].is;
    this.root.scale.setScalar(who === 'roya' ? l.build![1] : 1);
    if (who === 'roya') wearHers(this.worn);
    else Object.assign(r, l.way);
    apparel(r, 'hero:' + who, l);
    r.setMaterial((m) => dyed(m, 'hero:' + who, m.userData.dye ?? {})); /* his alone: the camera hides him by them */
  }
  private slip = new THREE.Vector3();
  /** Only the rim of him rests on an edge, there is nothing under his middle: he slides off to the open side, unless he walks back. */
  /** Nothing under him there, a step down at least. */
  private beneath(x: number, z: number) {
    return !this.g.physics.raycast(_w.set(this.p.x + x, this.p.y + 0.4, this.p.z + z), DOWN, 0.75, SOLID | G.PROP | G.VEHICLE);
  }
  /** seconds in which the edge he has just left doesn't hold him any more */ private brink = 0;
  /** He goes over an edge, and doesn't only stand at it. */
  private leaves() {
    const v = Math.hypot(this.mx, this.mz);
    return this.roams && v > 0.8 && !this.over.leaps && !this.treads.on && this.beneath(0, 0) && this.beneath((this.mx / v) * 0.2, (this.mz / v) * 0.2);
  }
  private slips(dt: number) {
    const o = _slip.set(0, 0, 0);
    if (this.state === 'foot' && !this.guide && !this.busy && !this.posing && !this.over.vault && !this.over.hang && !this.skid.on && this.beneath(0, 0))
      for (let i = 0; i < 8; i++) {
        const x = Math.sin(i * 0.7854),
          z = Math.cos(i * 0.7854);
        if (this.beneath(x * 0.26, z * 0.26)) o.set(o.x + x, 0, o.z + z);
      }
    const back = o.normalize().x * this.wish.x + o.z * this.wish.z;
    o.multiplyScalar(back * this.wish.m > -0.1 ? 1.6 : 0);
    this.slip.lerp(o, 1 - Math.exp(-9 * dt));
  }
  /** What the last look at his pose lets him do now. */
  private get leave(): Leave {
    const now = this.deeds.now,
      own = !this.swim.on && !this.ski.on && (!now || now === 'strike' || now === 'dodge' || now === 'kneel'),
      foot = !this.swim.on && !this.ski.on && this.state !== 'dead' && !this.riding && !this.aboard && !this.roped && !this.mount,
      crawls = !!this.rig && this.rig.four > 0.05,
      bends = now === 'lift' || now === 'setdown' || crawls,
      falls = (now === 'fall' || now === 'slide' || this.state === 'dead' || !!this.rig?.playing('getup')) && !this.limp && !this.aboard && !this.roped,
      over = !!this.over.hang || !!this.over.vault;
    return {
      how: falls ? 'falls' : bends ? 'bends' : over ? 'climbs' : !own || this.posing ? 'led' : this.reach.load ? 'holds' : this.reach.bow > 0 ? 'low' : 'up',
      lean: crawls ? 2.6 : own && foot && !this.posing ? 1.02 : 1.7,
      room: foot && !this.boarding && !this.board && !this.reach.slide?.up && !this.limp ? this.room : null,
      arms: (own || falls) && foot && !this.posing && !this.arms?.now && !this.reach.load && this.reach.grip < 0.03 && !over,
      stands: !now && !crawls && foot && this.ground && !this.posing && !this.crouching && this.real < 0.1 && !this.hop && !this.over.hang,
      back: this.pack,
      state: this.deeds.state,
    };
  }
  /** metres that what he wears on his back stands out behind his chest: it keeps out of walls too */ get pack() {
    return this.who === 'jan' && this.day?.on ? PACK : 0;
  }
  /** snow on him, his scarf and his backpack through the day */ private get day() {
    return (this.who === 'jan' && heroFile(this.g.q) === 'jan') || this.who === 'roya' ? (this.days ??= new JanDay()) : null;
  }
  private days: JanDay | null = null;
  /** the walls round him */ readonly room = new Room(
    () => this.g.physics,
    () => this.position,
    () => this.body,
  );
  /** Hands, feet and back that nobody steers go back by themselves. */
  private watch(r: Rig) {
    r.lease = new Lease(r, () => this.deeds.state);
    r.limits = new Limits(r, () => this.leave);
  }
  private async swap(load: () => Promise<CharDef>, dress: (r: Rig) => void) {
    const old = this.rig,
      me = ++this.dressing;
    if (!old) return false;
    const g = this.g,
      def = await load();
    if (me !== this.dressing) return false;
    const r = new Rig(def, old.lib, new THREE.Group());
    dress(r);
    g.engine.adopt(r.root);
    r.root.position.copy(this.root.position);
    g.scene.add(r.root);
    r.root.visible = false;
    try {
      await g.engine.renderer.compileAsync(r.root, g.camera, g.scene);
    } catch {
      /* built on first sight then */
    }
    r.root.removeFromParent();
    if (me !== this.dressing) return false;
    const now = this.rig!;
    for (const m of [...now.full, ...now.low]) for (const x of [m.material].flat()) x.colorWrite = x.depthWrite = true;
    this.hidden = false;
    r.onStep = now.onStep;
    r.speed = now.speed;
    r.phase = now.phase;
    r.steps = now.steps;
    r.foresee = now.foresee;
    this.watch(r);
    const mine = [...r.root.children],
      gone = this.root.children.filter((o) => (o as THREE.SkinnedMesh).isSkinnedMesh);
    for (const o of gone) {
      o.removeFromParent();
      (o as THREE.SkinnedMesh).skeleton.dispose();
    }
    for (const o of mine) this.root.add(o);
    (r as { root: THREE.Object3D }).root = this.root;
    this.rig = r;
    this.cold = false;
    /* wool for the new body too */ r.update(0);
    return true;
  }
  /** In a vehicle, also while a scene has taken the controls away. */
  get riding() {
    return !!this.vehicle && this.state !== 'dead';
  }

  // ---- contract ----
  teleport(x: number, z: number, yaw?: number, y?: number) {
    this.limp?.end();
    this.limp = null;
    this.skid.end(this.rig, null);
    this.swim.reset();
    this.ski.off();
    this.reach.rests = false;
    this.aboard?.off?.();
    if (this.board && this.board.t > 0) this.reach.unboard();
    this.guide = null;
    /* nobody leads him on to where he was going */ this.over.walked.length = 0;
    this.over.shut = null;
    this.over.vain.again = false;
    const w = this.g.world;
    const yy = y ?? w.floorAt(x, z);
    this.p.set(x, yy + 0.03, z);
    this.pp.copy(this.p);
    this.position.copy(this.p);
    this.vy = 0;
    this.s = this.real = this.kx = this.kz = this.mx = this.mz = 0;
    this.over.air = 0;
    this.ground = true;
    this.over.fallV = 0;
    this.over.vault = null;
    if (this.over.hang && this.rig) this.over.hang.free(this.rig);
    this.over.hang = null;
    if (yaw !== undefined) this.yaw = yaw;
    this.go.at = -9;
    this.fresh = 0.3;
    if (this.riseT > 0) this.rig?.stop(undefined, 0.1);
    this.riseT = 0;
    /* a turn he had begun is forgotten */ this.velocity.set(0, 0, 0);
    this.body.setTranslation({ x, y: this.p.y + this.hh + R, z }, true);
    this.root.position.copy(this.p);
    this.root.rotation.set(0, this.yaw, 0);
    if (!this.was) this.camera.reset(yaw); // leaving a car glides, everything else cuts
  }
  /** Glides the body to a spot without touching the camera; for the start of an activity. */
  place(x: number, y: number, z: number, yaw: number, /** the body follows over a moment */ soft = false) {
    if (soft) this.trail.add(_v.copy(this.p).sub(_w.set(x, y + 0.02, z)));
    this.p.set(x, y + 0.02, z);
    this.pp.copy(this.p);
    this.yaw = yaw;
    this.go.at = -9;
    this.s = this.mx = this.mz = this.kx = this.kz = 0;
    this.vy = -1;
    this.ground = true;
    this.body.setTranslation({ x, y: this.p.y + this.hh + R, z }, true);
  }
  trail = new THREE.Vector3();
  /** how fast that goes: he comes out of a car with the speed he has */ trailing = new THREE.Vector3();
  /** No punches while a ball or a tool is in play. */
  peaceful = false;
  /** He carries a rifle: no fists. While he aims he walks slowly and faces where the view looks. The rifle itself is in game/sangar. */ gun: {
    aim: boolean;
  } | null = null;
  /** On an animal's back, or with something in the hands that wants care: slower turns, no jumps, its own pace. */ mount: {
    walk: number;
    run: number;
    /** rad/s */ turn?: number;
    /** tied to a place with a rope this long */ rope?: { x: number; z: number; r: number };
  } | null = null;
  /** The pose of daily life in free play; `lent` while something short, like stroking the wolf, poses him instead. */ daily: Hero['pose'] = null;
  lent = false;
  /** Sits in something small that carries him, a pedal boat: where his feet are and which way he looks. Whoever set it moves it, and is told by `off` when he is put somewhere else, by a mission for example. */ aboard: {
    p: THREE.Vector3;
    yaw: number;
    off?: () => void;
    /** on a horse the view stands this much farther back, and widens with the pace */ far?: number;
    /** he has taken his backpack off */ bare?: boolean;
    speed?: number;
  } | null = null;
  setControl(on: boolean) {
    if (this.state === 'dead') return;
    if (on) {
      if (this.state === 'scripted') this.state = this.vehicle ? 'vehicle' : 'foot';
    } else {
      this.endAttack();
      this.state = 'scripted';
    }
    this.locked = !on;
  }
  private locked = false;
  /** `before`: he stands with his back to the seat, else he is where it is. */
  play(clip: string | null, o: { loop?: boolean; upper?: boolean; speed?: number; before?: boolean } = {}) {
    if (!this.rig) return Promise.resolve();
    if (!clip) {
      const r = this.rig,
        up = this.sitting,
        there = this.sinkT <= 0;
      this.sitting = null;
      this.sinkT = 0;
      if (up && !this.riding && this.state !== 'dead') {
        if (there && (up === 'sit_ground' || this.behind)) this.getUp(r, up === 'sit_ground');
        else {
          r.stop(undefined, 0.5);
          this.stun = Math.max(this.stun, 0.4);
        }
      } else r.stop();
      this.behind = false;
      this.busy = false;
      this.stance = false;
      return Promise.resolve();
    }
    this.endAttack();
    if (!o.upper) {
      this.skid.on = false;
      this.reach.rests = false;
    }
    this.busy = !o.upper;
    this.riseT = 0;
    if (!o.upper) {
      const was = this.sitting;
      this.sitting = clip === 'sit_ground' || clip === 'sit_chair' ? clip : null;
      this.sinkT = 0;
      if (this.sitting && was !== clip) {
        this.token = {};
        this.rig.sits = '';
        this.behind = !!o.before;
        const down = this.rig.lib.clips.get(clip === 'sit_ground' ? 'to_ground' : 'to_chair');
        /* somebody has just put him there: he sits already */ if (this.fresh > 0) return this.rig.play(clip, { ...o, fade: 0.01, z: this.behind ? this.back : 0 });
        if (down && (clip === 'sit_ground' || this.behind)) {
          const from = this.low > 0.5 && !this.behind ? 0.6 : 0;
          this.sinkT = (down.dur - from) / 1.25 - 0.45;
          return this.rig.play(down.name, { from, speed: 1.25, fade: from ? 0.4 : 0.25, hold: true });
        }
        return this.rig.play(clip, { ...o, fade: 0.55 });
      }
    }
    const mine = (this.token = {});
    return this.rig.play(clip, { ...o, fade: 0.25 }).then(() => {
      if (this.token === mine && !(o.loop ?? this.rig!.lib.get(clip).loop)) this.busy = false;
    });
  }
  private token = {};
  /** what he sits on now, and the time until he goes on from the squat between standing and sitting */ sitting: 'sit_ground' | 'sit_chair' | null = null;
  private sinkT = 0;
  /** metres that he comes down for his trousers to touch the ground */ private seat = 0;
  /** his seat is behind the place where he stands */ private behind = false;
  private get back() {
    return -0.4 * this.rig!.tall;
  }
  /** put somewhere else a moment ago, seconds left */ private fresh = 0;
  /** From the ground over one hand and his feet, and he stands a little ahead of where he sat; from a seat straight up. */
  private getUp(r: Rig, ground: boolean) {
    const s = 0.2 * r.tall,
      d = s * r.bs,
      x = this.p.x + Math.sin(this.yaw) * d,
      z = this.p.z + Math.cos(this.yaw) * d,
      y = this.g.world.floorAt(x, z, this.p.y + 0.4);
    const hit = (h: number) =>
      this.g.physics.raycast(_v.set(this.p.x, this.p.y + h, this.p.z), _w.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), d + R + 0.05, SOLID | G.PROP | G.VEHICLE | G.NPC);
    let ahead = 0;
    if (ground && this.ground && Math.abs(y - this.p.y) < 0.15 && !hit(0.35) && !hit(1.2)) {
      this.place(x, y, z, this.yaw);
      r.leaves(s);
      ahead = -s;
    }
    void r.play(ground ? 'from_ground' : 'from_chair', { from: ground ? 0.3 : 0.1, speed: ground ? 1.5 : 1.25, fade: 0.3, hold: true, z: ahead });
    this.riseT = ground ? 1.5 : 1.05;
    this.stun = Math.max(this.stun, this.riseT - 0.2);
  }
  /** seconds until he stands after sitting on the ground */ riseT = 0;
  /** Somebody else has his body: he does not sit any more, whatever clip that one plays. */
  unseat() {
    this.sitting = null;
    this.sinkT = this.riseT = 0;
    this.reach.rests = false;
    for (const k of [...SETTLE, 'sit_ground', 'sit_chair']) this.rig?.let(k, 0.25);
  }
  damage(n: number, from?: THREE.Vector3) {
    if (this.state === 'dead' || n <= 0 || this.g.q.has('god')) return;
    this.health = Math.max(0, this.health - n);
    this.hurtT = 0;
    this.g.emit('player:damage', { n, from });
    this.camera.shake(Math.min(0.9, 0.25 + n * 0.02), 0.3);
    if (this.health <= 0) {
      this.die(from);
      return;
    }
    const car = from && this.state === 'foot' ? carAt(this.g, from) : null;
    if (car) {
      const l = velOf(car),
        x = l.x,
        z = l.z;
      _w.set(this.p.x - x, 0, this.p.z - z);
      this.knock(_w, 0.1);
      this.kx = x * 0.75;
      this.kz = z * 0.75;
      this.vy = Math.min(4, Math.hypot(x, z) * 0.25);
      this.ground = false;
      return;
    }
    if (this.state === 'foot' && n >= 5 && !this.busy) {
      this.endAttack();
      this.stun = this.gun ? 0.12 : 0.32;
      if (!this.gun) this.rig?.play('hit', { upper: true, to: 0.3, speed: 1.1, soft: 0.1, fade: 0.09, fadeOut: 0.22 });
      this.stance = false;
      if (from) this.push(from, this.gun ? 0.7 : 2.2);
    }
  }
  heal(n: number) {
    if (this.state !== 'dead') this.health = Math.min(this.maxHealth, this.health + n);
  }
  respawn(x: number, z: number, yaw = 0) {
    if (this.state === 'dead') HURT.value = 0;
    this.rig?.stop(undefined, 0.01);
    this.health = this.maxHealth;
    this.stamina = 100;
    this.state = 'foot';
    this.locked = false;
    this.vehicle = null;
    this.busy = false;
    this.stun = this.down = 0;
    this.crouching = false;
    this.atk = null;
    this.stance = false;
    this.fallYaw = null;
    this.thud = 0;
    this.sitting = null;
    this.sinkT = this.riseT = 0;
    this.reach.lift = null;
    this.reach.letGo = null;
    this.rig?.jolt.still();
    this.knees.still();
    this.camera.release();
    this.guide = null;
    this.reach.unslide();
    this.teleport(x, z, yaw);
  }

  // ---- into a car and out of it ----
  /** Somebody leads his feet for a moment, to the door of a car: where to, which way to look there, and what the hand on that side (0 left, 1 right) takes hold of. */
  guide: { x: number; z: number; yaw: number; /** the door his hand opens */ hand: Cabin | null; side: number } | null = null;
  /** seconds the player has been pulling the other way */ resist = 0;
  /** Into a car or out of it by its door: board.ts */ board: Board | null = null;
  /** The car has him: he can do nothing else. */ get boarding() {
    const B = this.board;
    return !!B && B.t < B.dur;
  }
  /** He swings himself into a saddle or out of it. */ get mounting() {
    const S = this.reach.slide?.up;
    return !!S && S.t < S.dur * 0.88;
  }

  // ---- damage and combat ----
  private push(from: THREE.Vector3, v: number) {
    const dx = this.p.x - from.x,
      dz = this.p.z - from.z,
      l = Math.hypot(dx, dz) || 1;
    this.shove((dx / l) * v, (dz / l) * v);
  }
  private die(from?: THREE.Vector3) {
    const was = this.riding ? 'vehicle' : 'foot';
    this.state = 'dead';
    this.endAttack();
    this.s = 0;
    if (was !== 'vehicle') {
      this.drop(from ?? _w.set(this.p.x + Math.sin(this.yaw), 0, this.p.z + Math.cos(this.yaw)), 0.42);
      if (from) this.push(from, 3);
    }
    this.g.emit('player:dead', {});
  }
  private receive(n: number, from: THREE.Vector3, heavy: boolean): 'hit' | 'block' | 'parry' | 'miss' {
    if (this.state !== 'foot' || this.down > 0 || this.safe > 0 || this.over.vault) return 'miss';
    if (this.dodge > 0) return 'miss';
    const a = Math.abs(wrap(Math.atan2(from.x - this.p.x, from.z - this.p.z) - this.yaw));
    if (this.guarding && a < 1.3) {
      const parry = this.g.time - this.guardT < 0.24;
      this.push(from, parry ? 0.5 : heavy ? 2.4 : 1.3);
      this.sway(from, parry ? 0.25 : heavy ? 0.8 : 0.5, 'head');
      this.g.emit('player:block', { pos: this.position.clone(), parry });
      if (parry) {
        this.camera.shake(0.3, 0.15);
        return 'parry';
      }
      this.stamina = Math.max(0, this.stamina - n * 1.2);
      this.health = Math.max(1, this.health - n * 0.12);
      this.hurtT = 0;
      this.camera.shake(0.22, 0.15);
      return 'block';
    }
    this.hits++;
    this.damage(n, from);
    if (this.rig) this.rig.freeze = heavy ? 0.08 : 0.05;
    if ((this.state as string) === 'dead') return 'hit';
    if (heavy && Hero.close?.took(this, from)) this.hits = 0; /* thrown against the wall behind him instead of onto his back */
    else if ((heavy && this.hits > 1) || this.hits >= 5) this.knock(from, 3.2);
    else this.sway(from, heavy ? 1 : 0.85, heavy ? 'body' : 'head', this.hits % 2 ? 1 : -1);
    return 'hit';
  }
  /** The body gives way to a blow that comes from there. */
  private sway(from: THREE.Vector3, power: number, kind: 'head' | 'body', turn = 0) {
    const dx = this.p.x - from.x,
      dz = this.p.z - from.z,
      l = Math.hypot(dx, dz) || 1,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    this.rig?.jolt.hit((dx * c - dz * s) / l, (dx * s + dz * c) / l, power, kind, turn);
  }
  /** Off the motorbike and onto the ground. */
  tumble(n: number, from: THREE.Vector3) {
    if (this.riding !== this.was) this.change();
    /* out of the saddle first, or that stops the fall */ this.damage(Math.min(45, n));
    if (this.state === 'foot') this.knock(from, 3);
  }
  /** Thrown off the feet. */
  /** Off his feet, without a wound. */
  knock(from: THREE.Vector3, v: number) {
    this.endAttack();
    this.hits = 0;
    this.push(from, v);
    this.drop(from, 0.42);
    const c = this.rig?.lib.get('knockdown');
    this.down = ((c?.dur ?? 1.4) - 0.42) / 1.15 + 0.5;
    this.busy = true;
  }
  /** Falls on his back, away from there: turned to it while he falls, not in one jump. `at` is where the clip begins, further on for a harder blow. */
  private drop(from: THREE.Vector3, at: number) {
    this.stance = false;
    this.skid.end(this.rig, null);
    if ((this.limp = Hero.falls?.(this, from, this.state === 'dead') ?? null)) return;
    this.sway(from, 1.2, 'head');
    this.fallYaw = Math.atan2(from.x - this.p.x, from.z - this.p.z);
    this.thud = (0.86 - at) / 1.15;
    this.rig?.stop(true, 0.15);
    this.stance = false;
    this.rig?.play('knockdown', { hold: true, fade: 0.12, soft: 0.2, from: at, speed: 1.15 });
  }
  /** Falls by his own weight: combat/bodies.ts. */ limp: Limp | null = null;
  private get falls() {
    return !!this.limp || this.state === 'dead';
  }
  static falls: ((h: Hero, from: THREE.Vector3, dead: boolean) => Limp | null) | null = null;
  /** The body lies here now; `up`: he stands again. */
  lies(p: THREE.Vector3, yaw: number, up = false) {
    this.place(p.x, p.y, p.z, yaw);
    this.position.copy(this.p);
    this.velocity.set(0, 0, 0);
    if (up) {
      this.limp = null;
      this.busy = false;
      this.down = 0;
      this.stun = 0.15;
      this.safe = 1;
    }
  }
  private fallYaw: number | null = null;
  private thud = 0;
  endAttack() {
    if (this.atk) {
      this.atk = null;
      if (this.rig) this.rig.jolt.coil = 0;
      this.rig?.stop(false, 0.15);
      this.rig?.stop(true, 0.15);
      this.stance = false;
    }
    this.buf = null;
  }
  /** Fists and feet against men with guns, a wall behind a man, a kick with the gun in his hands: fight/close.ts. */ static close: Closer | null = null;
  get striking() {
    return !!this.atk;
  }
  /** his fists are up */ get guardUp() {
    return this.stance || this.guarding;
  }
  get booting() {
    return !!this.atk?.boot;
  }
  /** Pushed: metres a second that die away, and so long he can do nothing. */ shove(x: number, z: number, stun = 0) {
    this.kx += x;
    this.kz += z;
    this.stun = Math.max(this.stun, stun);
    /* his feet answer */ const v = Math.hypot(this.kx, this.kz);
    if (this.rig && v > 0.8 && this.state === 'foot') aj.react?.(this, this.rig, 'shove', _w.set(this.kx, 0, this.kz), v);
  }
  /** how far she has turned a shoulder for somebody who comes her way, -1 to 1: he passes on her left above 0 */ private yields = 0;
  private passes(r: Rig, k: number) {
    let to = 0;
    const was = this.yields,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    if (this.real > 0.4 && this.real < 2.6 && this.ready && this.ground && !this.gun && !this.lock && !this.strafe && !r.whole)
      for (const q of this.foes()) {
        const x = q.position.x - this.p.x,
          z = q.position.z - this.p.z,
          f = x * s + z * c,
          l = x * c - z * s;
        if (f < -0.3 || f > 1.5 || Math.abs(l) > 0.85 || q.down || Math.abs(q.position.y - this.p.y) > 1.2 || Math.cos(q.yaw - this.yaw) > -0.3) continue;
        const a = Math.min(1, (0.85 - Math.abs(l)) / 0.3, (1.5 - f) / 0.6);
        if (a > Math.abs(to)) to = a * (Math.sign(Math.abs(l) > 0.06 ? l : was) || 1);
      }
    this.yields = aj.pass ? was + (to - was) * k : 0;
    if (Math.abs(this.yields) < 0.01 && !to) this.yields = 0;
    if (was || this.yields) aj.pass?.(r, this.yields < 0 ? -1 : 1, Math.abs(this.yields));
  }
  private foes() {
    const l = this.g.npcs?.list;
    return (Array.isArray(l) ? l : []) as FighterNpc[];
  }
  private pick(hostileOnly: boolean, max: number) {
    let b: FighterNpc | null = null,
      bs = 1e9;
    const want = this.wish.m > 0.2 ? Math.atan2(this.wish.x, this.wish.z) : this.yaw;
    for (const n of this.foes()) {
      const hot = n.hostile || !!Hero.close?.foe(n);
      if (n.floored || n.kept || (hostileOnly && !hot)) continue;
      const dx = n.position.x - this.p.x,
        dz = n.position.z - this.p.z,
        d = Math.hypot(dx, dz);
      if (d > max || Math.abs(n.position.y - this.p.y) > 1.6) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - want));
      if (!hot && a > 0.9) continue;
      const sc = d + a * 1.3;
      if (sc < bs) {
        bs = sc;
        b = n;
      }
    }
    return b;
  }
  /** A child, or somebody on holy ground, stands where the blow would go: he doesn't raise his hand, and they run. */
  private holdsBack() {
    let c = false;
    for (const n of this.foes()) {
      const dx = n.position.x - this.p.x,
        dz = n.position.z - this.p.z;
      if (!n.kept || Math.hypot(dx, dz) > 1.7 || Math.abs(n.position.y - this.p.y) > 1.6 || Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) > 1) continue;
      c = true;
      n.hit(0, this.position);
    }
    return c;
  }
  /** `boot`: a kick at this man with the gun in his hands. */
  private attack(heavy: boolean, boot: FighterNpc | null = null) {
    const r = this.rig;
    if (!r || this.reach.load) return;
    const B = boot ? Hero.close?.boot(r, boot) : null,
      third = this.combo === 2 && !heavy && !B,
      kick = !!B || (heavy && this.combo % 2 === 0);
    const own = B || !this.box?.can ? null : blowOf(kick ? 'kick' : heavy ? 'hard' : 'row', this.combo, this.rows),
      clip = B ? B.clip : own ? own.clip : kick ? 'kick' : heavy || third ? 'punch_r' : this.combo % 2 ? 'punch_r' : 'punch_l';
    const big = heavy || third;
    const hit = B?.hit ?? own?.hit ?? this.times[clip] ?? 0.2,
      off = B?.off ?? own?.off ?? standOff(clip);
    const target = boot ?? this.pick(true, 4.5) ?? this.pick(false, 1.7);
    if (!target && this.holdsBack()) return;
    const gap = target ? Math.hypot(target.position.x - this.p.x, target.position.z - this.p.z) - off : 0;
    // the blow lands when he is there: a long way makes it later, never the arm shorter. The clip begins just late enough for that; the first tenth of a second of the punches is only the guard.
    const least = own ? (kick ? 0.28 : heavy || third ? 0.2 : this.combo ? 0.15 : 0.13) : kick ? 0.24 : heavy ? 0.2 : third ? 0.16 : 0.13,
      time = Math.max(least, Math.min(0.36, gap / (own ? 5 : 7))),
      rate = Math.max(kick ? 1.1 : own ? 0.8 : 0.62, Math.min(own ? 1.3 : 1.1, hit / time)),
      from = Math.max(0, hit - time * rate);
    this.atk = {
      clip,
      t: 0,
      hit: time,
      end: time + (kick ? 0.3 : 0.22),
      dmg: B ? B.damage : heavy ? 26 : third ? 20 : 13,
      heavy: big,
      reach: off + 0.34,
      off,
      limb: B?.limb ?? own?.limb ?? (kick ? 'L_Foot' : clip === 'punch_l' ? 'L_Hand' : 'R_Hand'),
      boot: !!B,
      done: false,
      side: own ? own.side : clip === 'punch_l' ? 1 : clip === 'punch_r' ? -1 : 0,
      spot: null,
      target,
      own: own ?? undefined,
    };
    if (own) {
      const far = kick ? 0.3 : 0.12;
      if (!target) this.atk.to = { x: this.p.x + Math.sin(this.yaw) * far, z: this.p.z + Math.cos(this.yaw) * far };
      this.lastBlow = own.clip;
      this.box!.strike(own, from, rate, this.s > 3.2 && !kick && !target, Math.min(0.15, time));
      if (gap > 0.06) this.box!.lunge(this.yaw, time);
    } else r.play(clip, { speed: rate, from, fade: 0.06, fadeOut: 0.2, upper: this.s > 3.2 && !kick });
    if (!B) {
      this.combo = (this.combo + 1) % 3;
      this.comboT = 0.85;
      if (!this.combo || heavy) this.rows++;
    }
    this.crouching = false;
  }
  private stepAttack(dt: number) {
    const a = this.atk,
      r = this.rig;
    if (!a || !r) return;
    if (r.freeze > 0) return;
    a.t += dt;
    const t = a.target,
      left = a.hit - a.t;
    r.jolt.quick = 26;
    /* the recorded boxer turns his shoulders himself */ r.jolt.coil = a.own ? 0 : a.side * (a.done ? 0 : left > a.hit * 0.5 ? (a.heavy ? 0.42 : 0.24) : -0.14);
    if (a.own && !a.done) {
      this.goIn(a, left, dt);
      this.box!.pace(a.own, left, dt);
    }
    else if (t && !t.floored && !a.done) {
      const dx = t.position.x - this.p.x,
        dz = t.position.z - this.p.z,
        d = Math.hypot(dx, dz) || 1,
        y = Math.atan2(dx, dz);
      this.yaw += wrap(y - this.yaw) * (1 - Math.exp(-20 * dt));
      const v = Math.max(-1.5, Math.min(8, (d - a.off) / Math.max(0.03, left)));
      this.mx = (dx / d) * v;
      this.mz = (dz / d) * v;
    } else if (!t && !a.done) {
      this.mx = Math.sin(this.yaw) * 1.2;
      this.mz = Math.cos(this.yaw) * 1.2;
    } else if (a.own) {
      const e = Math.exp(-16 * dt);
      this.mx *= e;
      this.mz *= e;
    } else this.mx = this.mz = 0;
    if (!a.swung && left < 0.17) {
      a.swung = true;
      this.g.emit('player:swing', { pos: this.position.clone().setY(this.position.y + 1.3) });
    }
    if (!a.done && left <= 1e-4) {
      a.done = true;
      r.tempo(a.clip, a.own ? 1.15 : 1.35);
      let h: FighterNpc | null = null,
        bd = a.reach;
      for (const n of this.foes()) {
        if (n.floored || n.kept) continue; /* a blow never picks a child, nor anybody on holy ground */
        const dx = n.position.x - this.p.x,
          dz = n.position.z - this.p.z,
          d = Math.hypot(dx, dz);
        if (d < bd && Math.abs(n.position.y - this.p.y) < 1.3 && Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) < 1) {
          bd = d;
          h = n;
        }
      }
      const pos = r.bone(a.limb, new THREE.Vector3());
      if (h) {
        if (a.side && h.rig) a.spot = this.aim(h, new THREE.Vector3());
        const by = a.side ? (a.side as 1 | -1) : 'kick';
        if (!Hero.close?.blow(h, { damage: a.dmg, heavy: a.heavy, by, at: pos, boot: !!a.boot })) h.struck(a.dmg, this.position, a.heavy, !h.hostile, by);
        const f = a.heavy ? 0.09 : 0.05;
        r.freeze = f;
        if (h.rig) h.rig.freeze = f;
        this.camera.shake(a.heavy ? 0.55 : 0.3, a.heavy ? 0.28 : 0.18);
      }
      this.g.emit('player:punch', { pos, hit: !!h });
    }
    if (a.t >= a.hit + 0.08 && this.buf) {
      const b = this.buf;
      this.buf = null;
      this.attack(b === 'heavy');
    } else if (a.t >= a.end) {
      this.atk = null;
      r.jolt.coil = 0;
    }
  }
  /** To where the blow lands, in one soft movement: he sets off, and stands when the fist arrives. */
  private goIn(a: Attack, left: number, dt: number) {
    const t = a.target && !a.target.floored ? a.target : null;
    let x = 0,
      z = 0;
    if (t) {
      const dx = t.position.x - this.p.x,
        dz = t.position.z - this.p.z,
        d = Math.hypot(dx, dz) || 1,
        /* one step back at most, if he is too near for it */ far = Math.max(-0.15, this.short(a, d));
      this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-16 * dt));
      x = (dx / d) * far;
      z = (dz / d) * far;
    } else if (a.to) {
      x = a.to.x - this.p.x;
      z = a.to.z - this.p.z;
    }
    const T = Math.max(0.05, left),
      push = 140 * dt,
      ax = ((6 * x) / T - 4 * this.mx) / T,
      az = ((6 * z) / T - 4 * this.mz) / T,
      k = Math.min(dt, push / (Math.hypot(ax, az) + 1e-6));
    this.mx += ax * k;
    this.mz += az * k;
  }
  private short(a: Attack, d: number) {
    return a.own?.side && a.target?.rig ? this.box!.short(a.own, d - a.off, this.aim(a.target, _v)) : d - a.off;
  }
  private aim(n: FighterNpc, out: THREE.Vector3) {
    const dx = n.position.x - this.p.x,
      dz = n.position.z - this.p.z,
      l = Math.hypot(dx, dz) || 1;
    return chin(n.rig!, dx / l, dz / l, out);
  }
  /** The fist goes to the face it is meant for, not to where the clip happens to end. */
  private fist(r: Rig) {
    const a = this.atk;
    r.handW[0] = r.handW[1] = 0;
    if (!a?.side || !a.target?.rig || (a.done && !a.spot)) return;
    const i = a.side > 0 ? 0 : 1,
      w = a.done ? 1 - (a.t - a.hit) / (a.own ? 0.22 : 0.13) : 1 - (a.hit - a.t) / (a.own ? 0.14 : 0.07);
    if (w <= 0) return;
    const o = r.handT[i];
    if (a.spot) o.copy(a.spot);
    else this.aim(a.target, o);
    if (a.own) {
      const p = a.target.position,
        far = a.done ? 0 : Math.max(-0.15, this.short(a, Math.hypot(p.x - this.p.x, p.z - this.p.z)));
      return this.box!.meet(a.own, o, w, far * Math.min(1, (a.hit - a.t) / 0.05));
    }
    const k = o.distanceTo(r.bone(i ? 'R_Hand' : 'L_Hand', _w));
    this.root.worldToLocal(o);
    r.handW[i] = ease(Math.min(1, w)) * Math.max(0, Math.min(1, 2 - k / 0.4));
  }

  // ---- a dodge is one long step: the near foot goes ahead, the other one follows ----
  hop: { foot: [THREE.Vector3, THREE.Vector3]; lead: number; down: boolean; y: number } | null = null;
  private hopOut = 0;
  private hopFrom() {
    const r = this.rig;
    if (!r) return;
    const foot = [r.bone('L_Foot', new THREE.Vector3()), r.bone('R_Foot', new THREE.Vector3())] as [THREE.Vector3, THREE.Vector3];
    const ahead = (i: number) => foot[i].x * this.dx + foot[i].z * this.dz;
    this.hop = { foot, lead: ahead(0) > ahead(1) ? 0 : 1, down: false, y: this.root.position.y };
    this.hopOut = 0;
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    r.jolt.hit(this.dx * c - this.dz * s, this.dx * s + this.dz * c, 0.9, 'lean');
  }
  private hopStep(r: Rig, dt: number) {
    const h = this.hop;
    if (!h) return;
    const u = this.dodge > 0 ? 1 - this.dodge / DODGE : 1;
    if (u >= 1) this.hopOut += dt / 0.12;
    if (this.hopOut >= 1 || this.busy || this.riding || !this.ground) {
      r.footW[0] = r.footW[1] = r.sink = 0;
      this.hop = null;
      return;
    }
    const far = (HOP * DODGE) / 2;
    for (let i = 0; i < 2; i++) {
      const lead = i === h.lead,
        e = ease(Math.max(0, Math.min(1, lead ? u / 0.62 : (u - 0.22) / 0.72))),
        f = h.foot[i];
      _w.set(f.x + this.dx * far * e, f.y + this.root.position.y - h.y + Math.sin(Math.PI * e) * (lead ? 0.09 : 0.13), f.z + this.dz * far * e);
      this.root.worldToLocal(r.footT[i].copy(_w));
      r.footW[i] = Math.min(1, u * 9) * (1 - this.hopOut);
      if (lead && e >= 1 && !h.down) {
        h.down = true;
        r.onStep?.(i === 0);
      }
    }
    r.sink = 0.13 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.08)) * (1 - this.hopOut);
  }

  // ---- the way he goes eases to the one that is asked for, as people do: a start and a stop take a step, a turn two ----
  /** speed and push of the feet, speed of the turn, and what they ease to */ private go = {
    x: 0,
    z: 0,
    ax: 0,
    az: 0,
    w: 0,
    tx: 0,
    tz: 0,
    yaw: 0,
    half: 0.15,
    round: 0.13,
    at: -9,
  };
  private stuck = 0;
  /** Both hands are free for a gun, and his feet stand on something. */ get ready() {
    return (
      this.state === 'foot' &&
      !this.riding &&
      !this.boarding &&
      !this.busy &&
      !this.reach.load &&
      !this.reach.lift &&
      !this.reach.letGo &&
      !this.reach.grab &&
      !this.over.hang &&
      !this.reach.slide &&
      !this.kneeling &&
      !this.roped &&
      !this.swim.on &&
      !this.ski.on &&
      this.down <= 0
    );
  }
  get staggered() {
    return this.stun > 0 || this.down > 0 || !!this.limp;
  }
  get grounded() {
    return this.ground;
  }
  /** Which way the chest looks while the feet go anywhere, for somebody who aims; null: he looks where he goes. */ aimYaw: number | null = null;
  /** he goes no faster than this, m/s */ limit = 1e9;
  /** He sets off out of a stand into another direction: he moves at once, but his body comes round in two steps, not like a door. */ private pivot = false;
  /** and how far round, radians */ private pivotBy = 0;
  /** the side to which he bends round when he turns nearly back while he runs */ private bend = 0;
  private walk(dt: number, tx: number, tz: number, yaw: number, half: number, round: number, braking = false) {
    const o = this.go,
      goes = this.tick === o.at + 1;
    if (this.led && (!goes || !braking || !this.keeps(tx, tz))) this.unlead();
    if (!goes) {
      o.x = this.mx;
      o.z = this.mz;
      o.ax = o.az = 0;
      o.w = this.yawV;
    }
    o.at = this.tick;
    const far = Math.abs(wrap(yaw - this.yaw));
    if (!braking || far < 0.15 || Math.hypot(tx, tz) < 0.1) this.pivot = false;
    else if (this.s < 1 && far > 1) {
      if (!this.pivot) this.pivotBy = far;
      this.pivot = true;
    }
    if (this.pivot) {
      round = Math.max(round, 0.18);
      /* nobody runs off backwards: his feet need the time of the turn, or they slide */ half = Math.max(
        half + 0.03,
        0.125 + 0.1 * Math.min(1, (this.pivotBy - 1) / 1.5),
      );
    }
    /* nearly round while he runs: he plants a foot and leans into a tight bend, so that some of his speed is left */ const go = Math.hypot(tx, tz);
    if (braking && go > 2 && this.s > 2) {
      const way = Math.atan2(o.x, o.z),
        off = wrap(Math.atan2(tx, tz) - way);
      if (Math.abs(off) > BEND) {
        this.bend ||= Math.sign(Math.abs(off) > 2.9 && Math.abs(wrap(yaw - this.yaw)) > 0.3 ? wrap(yaw - this.yaw) : off);
        tx = Math.sin(way + this.bend * BEND) * go;
        tz = Math.cos(way + this.bend * BEND) * go;
        yaw = way + this.bend * BEND;
      } else this.bend = 0;
    } else this.bend = 0;
    const new_ = Math.hypot(tx - o.tx, tz - o.tz) > 0.6 || Math.abs(wrap(yaw - o.yaw)) > 0.4;
    if (new_) this.rig?.steps?.hurry();
    Object.assign(o, { tx, tz, yaw, half, round });
    if (new_ && braking && !this.led) this.brakes(tx, tz);
    if (this.led) return this.follow(dt);
    spring(o.x, o.ax, tx, half, dt, _o);
    o.x = _o[1];
    o.ax = _o[2];
    spring(o.z, o.az, tz, half, dt, _o);
    o.z = _o[1];
    o.az = _o[2];
    turn(this.yaw, o.w, yaw, round, dt, _o);
    this.yaw = _o[0];
    o.w = _o[1];
    this.mx = o.x;
    this.mz = o.z;
    this.s = Math.hypot(o.x, o.z);
  }
  /** A recording leads his feet and his place: he brakes until he stands, or plants a foot and runs back. Where he was going when it began. */
  private led: { x: number; z: number; /** how fast he came: the steps he brakes with sound like it */ v: number } | null = null;
  private readonly ways = new Way(() => this.g.physics);
  private readonly treads = new Treads(() => this.g.physics);
  private hope = { x: 0, z: 0, yaw: 0 };
  /** The recording that leads him while he is calm, with room to run out. Null: the keys lead, as when he aims and fights. */
  private get calm() {
    const T = this.rig?.steps;
    return T instanceof Lead && T.can && this.ground && this.aimYaw === null && !this.strafe && !this.gun && !this.lock && !(next.on && link.gun.eyes) ? T : null;
  }
  /** He goes as a real man went: `v` m/s to `yaw`. False: nothing recorded fits here. */
  private roam(dt: number, v: number, yaw: number) {
    const T = this.calm,
      h = this.hope;
    if (!T) return false;
    const S = (T.size = this.rig!.bs * this.rig!.root.scale.y * this.rig!.tall);
    const o = this.go,
      goes = o.at === this.tick - 1;
    if (!T.leading || !goes) {
      if (this.led) this.unlead();
      h.yaw = goes ? o.yaw : this.yaw;
      T.take(this.p.x / S, this.p.z / S, this.yaw, this.mx / S, this.mz / S);
    }
    if (v > 0) h.yaw = yaw;
    /* nobody runs through a room at full speed, unless he has to */ if (this.ways.room) v = Math.min(v, this.sprinting ? this.jog : 2.4);
    const stairs = this.treads.pace(this.p, v);
    if (stairs) v = stairs[0];
    const k = (v * (1 - this.stuck)) / S;
    h.x = Math.sin(yaw) * k;
    h.z = Math.cos(yaw) * k;
    this.ways.along(this.p, h, this.sprinting);
    if (Math.hypot(h.x, h.z) > 0.1) h.yaw = Math.atan2(h.x, h.z);
    const up = Math.min(0.8, Math.abs(this.slope));
    T.lay = Math.min(this.ways.left(this.p, this.mx, this.mz, h), (1 - (this.slope > 0 ? 0.35 : 0.15) * up) / Math.hypot(1, up), stairs ? stairs[1] : 1);
    T.yaw = this.yaw;
    T.drive(dt, h.x, h.z, h.yaw);
    this.yaw = T.yaw;
    this.mx = T.vx * S;
    this.mz = T.vz * S;
    this.s = Math.hypot(this.mx, this.mz);
    /* the keys may take over at any moment, and go on from here */ Object.assign(o, { at: this.tick, x: this.mx, z: this.mz, ax: 0, az: 0, w: T.vw, yaw: h.yaw, tx: h.x * S, tz: h.z * S });
    this.roams = true;
    return true;
  }
  private roams = false;
  private keeps(tx: number, tz: number) {
    const L = this.led!,
      v = Math.hypot(tx, tz);
    return (
      !!this.rig?.steps?.leads &&
      this.ground &&
      this.stuck < 0.3 &&
      (Math.hypot(L.x, L.z) > 0.1 ? v > 0.1 && (L.x * tx + L.z * tz) / (v * Math.hypot(L.x, L.z)) > 0.9 : v < 0.1)
    );
  }
  unlead() {
    this.led = null;
    this.rig?.steps?.free();
  }
  /** The keys are let go in a run, or pressed for the way back: if a recording fits and the ground ahead is free and level, it leads. */
  private brakes(tx: number, tz: number) {
    const T = this.rig?.steps,
      o = this.go,
      v = Math.hypot(o.x, o.z),
      to = Math.hypot(tx, tz);
    if (!T || !this.ground || v < 2.5 || this.stuck > 0.1 || (to > 0.1 && (o.x * tx + o.z * tz) / (v * to) > -0.5)) return;
    const S = this.rig!.bs * this.rig!.root.scale.y,
      far = Steps.way(v) * 1.25 + 0.4,
      P = this.g.physics,
      d = _v.set(o.x / v, 0, o.z / v),
      x = this.p.x + d.x * far,
      z = this.p.z + d.z * far;
    for (const y of [0.45, 1.1]) if (P.raycast(_w.set(this.p.x, this.p.y + y, this.p.z), d, far, SOLID | G.PROP | G.VEHICLE | G.NPC)) return;
    const f = P.raycast(_w.set(x, this.p.y + 0.6, z), DOWN, 1.2, SOLID);
    if (!f || Math.abs(f.point.y - this.p.y) > 0.12 * far) return;
    if (T.brake(o.x / S, o.z / S, to > 0.1 ? Math.atan2(tx, tz) : null)) this.led = { x: tx, z: tz, v };
  }
  private follow(dt: number) {
    const o = this.go,
      S = this.rig!.bs * this.rig!.root.scale.y,
      more = this.rig!.steps!.lead(dt, _o),
      [x, z, yaw, w] = _o;
    if (Math.hypot(this.led!.x, this.led!.z) > 0.1) {
      this.yaw = yaw + wrap(this.yaw - yaw) * Math.exp(-dt / 0.06);
      o.w = w;
    } else {
      turn(this.yaw, o.w, o.yaw, o.round, dt, _o);
      this.yaw = _o[0];
      o.w = _o[1];
    }
    o.ax = more ? (x * S - o.x) / dt : 0;
    o.az = more ? (z * S - o.z) / dt : 0;
    o.x = this.mx = x * S;
    o.z = this.mz = z * S;
    if (!more) {
      if (Math.hypot(this.led!.x, this.led!.z) < 0.1) o.x = o.z = this.mx = this.mz = 0;
      this.led = null;
    }
    this.s = Math.hypot(o.x, o.z);
  }
  /** how long a stop takes, set when the keys are let go: from a walk 0.3 m, from a jog 0.9 m, from a sprint 2 m, so that the braking steps of the recordings fit */ private halt = 0;
  /** m/s in the direction he goes, seen from where he looks: in his eyes and over the sights nobody steps sideways or backwards as fast as ahead. */
  private pace(ts: number, f: number, l: number) {
    const k = link.gun.ads,
      S = PACE.sights,
      low = this.crouching,
      at = (a: number, b: number) => Math.min(ts, a + (b - a) * k),
      ahead = low ? at(PACE.crouch, PACE.lowSights) : at(ts, S[0]),
      side = low ? ahead : at(PACE.hip[0], S[1]),
      back = low ? ahead : at(PACE.hip[1], S[2]);
    return 1 / Math.hypot(f / (f > 0 ? ahead : back) || 0, l / side || 0) || ts;
  }
  /** He looks where the view looks and steps any way. */ private get faces() {
    return next.on && link.gun.eyes && this.camera.own.k > 0.3;
  }
  private foresee = (A: Float32Array) => {
    const o = this.go,
      p = this.position,
      own = this.tick === o.at,
      k = 1 - this.stuck;
    Steps.times.forEach((t, i) => {
      if (own) {
        spring(o.x * k, o.ax * k, o.tx * k, o.half, t, _o);
        A[i * 3] = p.x + _o[0];
        spring(o.z * k, o.az * k, o.tz * k, o.half, t, _o);
        A[i * 3 + 1] = p.z + _o[0];
        turn(this.yaw, o.w, o.yaw, o.round, t, _o);
        A[i * 3 + 2] = _o[0];
      } else {
        const far = Math.min(t, 0.35);
        A[i * 3] = p.x + this.mx * far;
        A[i * 3 + 1] = p.z + this.mz * far;
        A[i * 3 + 2] = this.yaw;
      }
    });
  };

  // ---- fixed step motion ----
  fixed(dt: number) {
    this.pp.copy(this.p);
    if (this.riding) return;
    if (this.aboard || this.limp) {
      this.ground = true;
      this.vy = 0;
      this.s = this.real = this.over.air = this.over.fallV = 0;
      this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z });
      return;
    }
    if (this.roped) {
      this.vy = -1;
      this.s = this.real = this.over.air = 0;
      this.ground = true;
      this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z });
      return;
    }
    this.tick++;
    if (this.over.fixed(dt) || this.swim.fixed(dt) || this.ski.fixed(dt)) return;
    const w = this.g.world;
    if (this.tick % 6 === 0) {
      this.wade = !(w.frozen && w.atLakes) && w.wetAt(this.p.x, this.p.z) > 0.98 && this.p.y < w.heightAt(this.p.x, this.p.z) + 0.3;
      const e = 0.7,
        sx = Math.sin(this.yaw) * e,
        sz = Math.cos(this.yaw) * e;
      const hy = w.heightAt(this.p.x, this.p.z);
      this.slope =
        Math.abs(this.p.y - hy) < 0.4
          ? (w.heightAt(this.p.x + sx, this.p.z + sz) - w.heightAt(this.p.x - sx, this.p.z - sz)) / (2 * e)
          : -(this.gn.x * sx + this.gn.z * sz) / (e * this.gn.y);
      if (this.sprinting && this.ground && this.slope < -0.45 && this.rig) aj.trip?.(this, this.rig, 'slope', this.real);
    }
    const up = this.reach.lift;
    const free = this.state === 'foot' && !this.boarding && !this.mounting && !this.busy && this.stun <= 0 && this.down <= 0 && !up;
    const m = free ? this.wish.m : 0;
    let ts = m * this.gait;
    ts *= this.slope > 0 ? 1 - Math.min(0.45, this.slope * 0.6) : 1 + Math.min(0.08, -this.slope * 0.15) - Math.min(0.35, Math.max(0, -this.slope - 0.3)) /* nobody runs down a steep slope at full speed */;
    if (this.wade) ts = Math.min(ts, this.swim.pace);
    ts = Math.min(ts, this.limit);
    const own = !!this.rig?.steps && !this.mount;
    const want = Math.atan2(this.wish.x, this.wish.z),
      y0 = this.yaw;
    this.roams = false;
    if (this.dodge > 0) {
      this.dodge -= dt;
      const v = HOP * Math.max(0, this.dodge / DODGE);
      this.mx = this.dx * v;
      this.mz = this.dz * v;
      this.s = v * 0.5;
    } else if (this.skid.on) {
      const K = this.skid;
      if (!K.step(dt, this.slope, this.real) || this.over.air > 0.25) this.reach.getOn();
      this.mx = K.x * K.v;
      this.mz = K.z * K.v;
      this.s = K.v;
      this.yaw += wrap(Math.atan2(K.x, K.z) - this.yaw) * (1 - Math.exp(-16 * dt));
    } else if (this.atk) this.s = approach(this.s, 0, 12 * dt);
    else if (up) {
      /* one step up to the thing he lifts, facing it */ const x = up.place.x - this.p.x,
        z = up.place.z - this.p.z,
        d = Math.hypot(x, z) || 1,
        off = d - up.far,
        v = up.reaching && Math.abs(off) > 0.08 ? Math.max(-0.6, Math.min(1.4, off * 5)) : 0;
      if (up.reaching && d > 0.2) this.yaw += wrap(Math.atan2(x, z) - this.yaw) * (1 - Math.exp(-13 * dt));
      this.s = approach(this.s, Math.abs(v), (v ? 8 : 12) * dt);
      const k = (Math.sign(off) * this.s) / d;
      this.mx = up.reaching ? x * k : 0;
      this.mz = up.reaching ? z * k : 0;
    } else if (free && this.guide && Math.hypot(this.guide.x - this.p.x, this.guide.z - this.p.z) < 0.4) {
      /* the last step: off softly, and to a stand where he wants to be */ const k = 1 - Math.exp(-12 * dt),
        x = this.guide.x - this.p.x,
        z = this.guide.z - this.p.z,
        to = Math.min(1, 1.25 / (4.5 * Math.hypot(x, z) + 1e-6)) * 4.5,
        ax = x * to - this.mx,
        az = z * to - this.mz,
        g = Math.min(1, (7 * dt) / (Math.hypot(ax, az) + 1e-6));
      this.mx += ax * g;
      this.mz += az * g;
      this.s = Math.hypot(this.mx, this.mz);
      this.yaw += wrap(this.guide.yaw - this.yaw) * k;
    } else if (own && next.on && (this.faces || this.aimYaw !== null)) {
      const to = this.aimYaw ?? this.camera.yaw,
        s = Math.sin(to),
        c = Math.cos(to),
        v =
          m <= 0.05
            ? 0
            : this.sprinting
              ? Math.min(ts, Math.max(this.jog, this.s + 1.2))
              : this.pace(Math.min(ts, this.jog), this.wish.x * s + this.wish.z * c, this.wish.x * c - this.wish.z * s);
      this.walk(dt, this.wish.x * v, this.wish.z * v, to, !this.ground ? 0.45 : v ? (this.sprinting ? 0.22 : 0.12) : 0.09, 0.05);
    } else if (own && (this.strafe || this.aimYaw !== null)) {
      // the chest stays on the opponent while the feet go anywhere
      const l = this.lock,
        to = this.aimYaw ?? (l ? Math.atan2(l.position.x - this.p.x, l.position.z - this.p.z) : this.camera.yaw),
        f = this.wish.x * Math.sin(to) + this.wish.z * Math.cos(to),
        v =
          this.aimYaw !== null
            ? Math.min(
                ts,
                f > 0 ? 1.7 + 1.1 * ease(f) : 1.7 - 0.1 * ease(-f),
              ) /* nobody steps sideways or backwards as fast as ahead: 2.8, 1.7 and 1.6 m/s, as far as the recorded steps go */
            : ts * 0.62;
      this.walk(dt, this.wish.x * v, this.wish.z * v, to, 0.11, 0.06);
    } else if (own && free && this.roam(dt, m > 0.05 ? ts : 0, want)) {
      this.halt = 0;
    } else if (own) {
      const on = m > 0.05,
        air = !this.ground,
        top = ts > this.jog ? Math.min(ts, Math.max(this.jog, this.s + 1.6)) : ts /* a sprint is built on a run: nobody is at full speed in half a second */,
        v = on ? (air ? Math.max(top * 0.9, this.s) : top) : 0;
      this.walk(
        dt,
        on ? this.wish.x * v : air ? this.mx : 0,
        on ? this.wish.z * v : air ? this.mz : 0,
        on ? want : this.go.at === this.tick - 1 ? this.go.yaw : this.yaw,
        air
          ? 0.5
          : !on
            ? (this.halt = this.halt || 0.11 + 0.016 * this.s)
            : ((this.halt = 0),
              top > this.jog ? 0.2 : (next.on ? 0.085 : 0.1) + 0.04 * Math.min(1, Math.max(0, (ts - 1.5) / 1.5))) /* a walk answers at once */,
        air ? 0.4 : 0.11 + 0.05 * Math.min(1, this.s / SPRINT),
        !air && !(next.on && link.gun.eyes),
      );
    } else if (this.strafe) {
      // facing the opponent while the feet go anywhere
      const k = 11 * dt,
        wx = this.wish.x * ts * 0.62,
        wz = this.wish.z * ts * 0.62;
      this.mx = approach(this.mx, wx, k);
      this.mz = approach(this.mz, wz, k);
      this.s = Math.hypot(this.mx, this.mz);
      if (this.lock) this.yaw += wrap(Math.atan2(this.lock.position.x - this.p.x, this.lock.position.z - this.p.z) - this.yaw) * (1 - Math.exp(-12 * dt));
      else this.yaw += wrap(this.camera.yaw - this.yaw) * (1 - Math.exp(-(this.gun ? 20 : 10) * dt));
    } else {
      if (m > 0.05) {
        const df = wrap(want - this.yaw),
          fast = this.s / SPRINT;
        if (Math.abs(df) > 2.1 && this.s > 2.6) {
          ts = 0.4;
          this.s = approach(this.s, 0.4, 19 * dt);
        }
        const rate = (this.ground ? 11.5 - 6 * fast : 2.2) * (1 + Math.max(0, 0.6 - this.s) * 0.9);
        const st = df * (1 - Math.exp(-rate * dt)),
          cap = (this.mount ? (this.mount.turn ?? 1.9) : this.ground ? 11 - 5.4 * fast : 3) * dt;
        this.yaw += Math.max(-cap, Math.min(cap, st));
        ts *= Math.max(0.25, Math.cos(Math.min(1.4, Math.abs(df))));
      }
      const up = this.s < 1.2 ? 13 : this.s < JOG ? 9.5 : 4.6;
      if (this.ground) this.s = approach(this.s, ts, (ts > this.s ? up : m > 0.05 ? 8 : 12.5) * dt);
      else this.s = approach(this.s, Math.max(ts * 0.9, this.s * (m > 0.05 ? 1 : 0.7)), 3 * dt);
      this.mx = Math.sin(this.yaw) * this.s;
      this.mz = Math.cos(this.yaw) * this.s;
    }
    const T = this.rig?.steps;
    if (!this.roams && T instanceof Leap) {
      if (this.ground && T.flies) T.stop();
      T.release();
    }
    if (this.fallYaw !== null) {
      if (this.down > 0 || this.state === 'dead') this.yaw += wrap(this.fallYaw - this.yaw) * (1 - Math.exp(-13 * dt));
      else this.fallYaw = null;
    }
    this.yawV += (wrap(this.yaw - y0) / dt - this.yawV) * 0.18;
    const kd = Math.exp(-(this.ground ? 6.5 : 1.5) * dt);
    this.kx *= kd;
    this.kz *= kd;
    this.over.leap(dt);
    this.vy = this.ground && this.vy <= 0 ? -2.2 : this.vy - GRAV * dt;
    if (this.vy > 0) this.kcc.disableSnapToGround();
    else this.kcc.enableSnapToGround(this.ground ? 0.34 : 0.06);
    const px = this.p.x,
      pz = this.p.z,
      py = this.p.y,
      by = this.by;
    by.length = 0;
    for (const n of this.foes()) {
      const dx = px - n.position.x,
        dz = pz - n.position.z,
        d2 = dx * dx + dz * dz;
      if (!n.down && !n.yields && d2 < 0.34 && d2 > 1e-5 && Math.abs(n.position.y - py) < 1.4) by.push(n);
    }
    for (const n of by) {
      const dx = px - n.position.x,
        dz = pz - n.position.z,
        d = Math.hypot(dx, dz),
        ux = dx / d,
        uz = dz / d,
        o = (0.583 - d) / dt;
      /* a shoulder at a sprint */ if (this.rig && this.real > 4.6 && -(this.mx * ux + this.mz * uz) > 1.5) aj.trip?.(this, this.rig, 'bump', this.real);
      // a body in the way: he goes round it on the side where he already is; between two he squeezes through
      if (!n.hostile && !this.atk) {
        const c = -(this.mx * ux + this.mz * uz);
        if (c > 0) {
          const w = Math.min(1, (0.583 - d) / (by.length > 1 ? 0.17 : 0.08)),
            t = this.mz * ux - this.mx * uz,
            turn = (Math.abs(t) > 0.04 * c ? Math.sign(t) : this.round) * c * w * 0.6;
          if (Math.abs(t) > 0.04 * c) this.round = Math.sign(t);
          this.mx += ux * c * w - uz * turn;
          this.mz += uz * c * w + ux * turn;
        }
      }
      const k = n.hostile ? 0.5 : 0.35;
      this.mx += ux * o * k * 0.35;
      this.mz += uz * o * k * 0.35;
      shared.nudge?.(n, -ux * o * dt * 0.4, -uz * o * dt * 0.4);
    }
    /* round a post */ const go = Math.hypot(this.mx, this.mz);
    let past = 0;
    if (go > 0.6 && this.ground && !this.atk && !this.strafe)
      past = this.room.past(this.p, this.mx / go, this.mz / go, this.skirt, this.real < go * 0.4 || Math.abs(this.skirt) > 1);
    this.skirt += (past - this.skirt) * (1 - Math.exp(-(past ? 14 : 7) * dt));
    if (Math.abs(this.skirt) > 0.02) {
      const x = this.mx,
        k = 0.65 * this.skirt;
      this.mx -= this.mz * k;
      this.mz += x * k;
      if (Math.abs(k) > 0.7) {
        const l = go / Math.hypot(this.mx, this.mz);
        this.mx *= l;
        this.mz *= l;
      }
    }
    const tie = this.mount?.rope;
    if (tie) {
      const dx = px - tie.x,
        dz = pz - tie.z,
        d = Math.hypot(dx, dz),
        out = (this.mx * dx + this.mz * dz) / (d || 1);
      if (d > tie.r && out > 0) {
        this.mx -= (dx / d) * out;
        this.mz -= (dz / d) * out;
      }
    }
    if (w.end) {
      const o = _v.set(this.mx + this.kx, 0, this.mz + this.kz);
      if (w.end.hold(this.g, px, pz, o, 5)) {
        this.mx = o.x - this.kx;
        this.mz = o.z - this.kz;
      }
    }
    // on the ground, move along the slope: pushing straight down into a hill eats the forward speed
    let fall = this.vy,
      firm = false;
    this.gn.set(0, 1, 0);
    if (this.ground && this.vy <= 0) {
      const t = this.g.physics.raycast(_w.set(this.p.x, this.p.y + 0.4, this.p.z), DOWN, 0.75, SOLID);
      if (t && t.normal.y > 0.66) {
        firm = t.normal.y > 0.8;
        this.gn.copy(t.normal);
        const run = Math.hypot(this.mx, this.mz);
        /* the slower he is the less his weight presses, or he slides down the slope while he stops */ if (run > 0.1 || t.dist < 0.48)
          fall = -(this.gn.x * this.mx + this.gn.z * this.mz) / this.gn.y - 0.6 * Math.min(1, run / 0.6 + 0.02);
      }
      if (!t && this.leaves()) {
        /* he runs off an edge: he falls from rest, and is not pulled down round it */ this.ground = false;
        this.vy = fall = this.over.fallV = 0;
        this.over.air = 0.1;
        this.brink = 0.15;
        this.slip.set(0, 0, 0);
        this.kcc.disableSnapToGround();
      } else if (!t) this.slips(dt);
      else this.slip.set(0, 0, 0);
    }
    {
      /* the ground ends here: the edge of the map stops him like a wall. A ray right on a seam of the ground misses it, so the edge has to be there a little farther on too */
      const l = Math.hypot(this.mx, this.mz),
        none = (d: number) => !this.g.physics.raycast(_w.set(this.p.x + (this.mx / l) * d, this.p.y + 1.5, this.p.z + (this.mz / l) * d), DOWN, 600);
      if (l > 0.1 && this.ground && none(0.8) && none(0.87) && none(0.93))
        this.mx = this.mz = this.kx = this.kz = 0;
    }
    const v = _v.set((this.mx + this.kx) * dt, fall * dt, (this.mz + this.kz) * dt);
    if (this.ground) v.addScaledVector(this.slip, dt);
    if (this.owe > 0.001) {
      /* a stair took him ahead of his pace: the next steps are shorter by that much */ const far = Math.hypot(v.x, v.z),
        pay = Math.min(this.owe * (1 - Math.exp(-13 * dt)), far * 0.8);
      if (far > 0.004) {
        v.x *= 1 - pay / far;
        v.z *= 1 - pay / far;
        this.owe -= pay;
      } else this.owe = 0;
    }
    this.treads.step(this.p, this.mx, this.mz, this.roams && this.ground, this.mx || this.mz ? -(this.gn.x * this.mx + this.gn.z * this.mz) / Math.hypot(this.mx, this.mz) / this.gn.y : 0, dt);
    const tight = this.room.free(this.p, this.hh, R, _w);
    if (tight) {
      this.p.add(tight.clampLength(0, 1.2 * dt));
      this.body.setTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z }, false);
      this.g.physics.world.propagateModifiedBodyPositionsToColliders();
    }
    const car = this.col.isEnabled() ? shoved(this.g, this.p, R, dt, this.cars) : null,
      pass = car ? this.past : undefined;
    if (car) {
      v.x += car.x;
      v.z += car.z;
    }
    /* on stairs he is carried along over the edges, at one speed; else he stops short at each of them */ const ride = this.treads.on && this.ground && Math.hypot(v.x, v.z) > 1e-5 ? this.treads.rides(this.p, v.x, v.z, this.hh, R, this.col) : null;
    let o = ride === null ? (this.kcc.computeColliderMovement(this.col, v, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, SOLID | G.PROP | G.VEHICLE | G.FACE), pass), this.kcc.computedMovement()) : { x: v.x, y: ride, z: v.z };
    if (ride === null && this.ground && o.x * v.x + o.z * v.z < (v.x * v.x + v.z * v.z) * 0.6) {
      /* the solver loses a step now and then on flat floors: once more without the push down (found by the train thread) */ v.y = 0;
      this.kcc.computeColliderMovement(this.col, v, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, SOLID | G.PROP | G.VEHICLE | G.FACE), pass);
      o = this.kcc.computedMovement();
    }
    const wh = Math.hypot(v.x, v.z);
    /* who stands still stays: his own weight would slide him along the ground, down the gentlest slope */ if (firm && wh < 1e-4 && Math.abs(this.gn.x * o.x + this.gn.y * o.y + this.gn.z * o.z) < 0.004)
      o.x = o.y = o.z = 0;
    if (this.ground && wh > 0.004) {
      /* a corner or a post stops him or pushes him aside at once: the picture shows it as a sway */ const x = o.x - v.x,
        z = o.z - v.z,
        l = this.lead,
        s = this.side;
      if (Math.hypot(x - s.x, z - s.z) > 0.006 && Math.hypot(l.x, l.z) < 0.06) {
        l.x += x - s.x;
        l.z += z - s.z;
        this.pp.x += x - s.x;
        this.pp.z += z - s.z;
      }
      s.x += (x - s.x) * 0.15;
      s.z += (z - s.z) * 0.15;
    }
    this.p.x += o.x;
    this.p.y += o.y;
    this.p.z += o.z;
    if (this.ground && wh > 0.004 && this.tick !== this.stepped && o.x * v.x + o.z * v.z < wh * wh * 0.6) this.stepUp(v.x / wh, v.z / wh, wh);
    // held up by an edge without "ground" under the feet: no fall speed builds up, and after a moment it counts as standing
    const down = -o.y / dt,
      block = fall < -0.5 && down < -fall * 0.3;
    if (block && this.vy < -3) {
      this.held += dt;
      this.vy = -3.1;
    } else this.held = 0;
    this.brink -= dt;
    const hit = !(this.brink > 0 && this.beneath(0, 0)) && (ride !== null || this.kcc.computedGrounded() || this.held > 0.15 || (this.ground && block));
    if (this.vy > 0 && o.y < this.vy * dt * 0.4) this.vy = 0;
    if (!this.ground) this.over.fallV = Math.max(this.over.fallV, Math.min(-this.vy, down));
    if (hit && this.vy <= 0) {
      if (!this.ground && this.over.air > 0.1) this.over.land(this.over.fallV * this.swim.soft);
      this.ground = true;
      this.over.air = 0;
      this.over.fallV = 0;
    } else {
      this.over.air += dt;
      if (this.over.air > 0.1) {
        if (this.ground) this.vy = Math.max(this.vy, -2.2);
        this.ground = false;
      }
    }
    if (!this.ground) this.over.soar(dt);
    // very deep fall outside any floor: put the hero back on the terrain
    const hy = w.heightAt(this.p.x, this.p.z);
    if (this.p.y < hy - 1.2 && !this.ground) {
      this.lost += dt;
      if (this.lost > 1.2) {
        this.lost = 0;
        this.p.y = hy + 0.05;
        this.pp.copy(this.p);
        this.vy = 0;
      }
    } else this.lost = 0;
    const moved = Math.hypot(this.p.x - px, this.p.z - pz) / dt;
    this.real += (moved - this.real) * 0.35;
    {
      const slow = this.ground && !this.atk && this.s > moved + 1.2;
      this.stuck += ((slow ? 1 - (moved + 0.2) / this.s : 0) - this.stuck) * 0.12;
      if (slow && !this.strafe) {
        const v = Math.max(moved + 0.6, this.s - 22 * dt),
          k = v / this.s;
        this.s = v;
        if (own) {
          const o = this.go;
          o.x *= k;
          o.z *= k;
        }
      }
    }
    this.velocity.set((this.p.x - px) / dt, (this.p.y - py) / dt, (this.p.z - pz) / dt);
    this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z });
  }
  /** pieces of the cars that shove him now */ private cars = new Set<number>();
  private past = (c: { handle: number }) => !this.cars.has(c.handle);
  /** people he touches now, and the side on which he goes round somebody right in front of him */ private by: FighterNpc[] = [];
  private round = 1;
  private skirt = 0;
  private gn = new THREE.Vector3(0, 1, 0);
  private hh = HH;
  private stepped = 0;
  private rise = 0;
  private owe = 0;
  private lead = new THREE.Vector3();
  /** what walls and corners take him off his way in one step, lately */ private side = { x: 0, z: 0 };
  private footAt = [new THREE.Vector3(), new THREE.Vector3()];
  /** He stands at an edge and the ground under this foot is far below, or there is none: `inn` brings it to where something carries it, beside the other foot. `at`: where the clip has it. */
  private bringIn(i: number, at: THREE.Vector3, inn: { x: number; z: number }) {
    const P = this.root.position,
      put = this.put[i],
      on = (x: number, z: number) => {
        const h = this.g.physics.raycast(_e.set(x, at.y, z), DOWN, 0.97, SOLID);
        return !!h && h.normal.y > 0.5;
      };
    /* once put it stays on its spot: the sway of the clip does not move it */ if (put.on && Math.hypot(at.x - put.ax, at.z - put.az) < 0.12 && on(put.x, put.z)) {
      inn.x = put.x - at.x;
      inn.z = put.z - at.z;
      return;
    }
    put.on = false;
    inn.x = inn.z = 0;
    if (on(at.x, at.z)) return;
    this.findSpot(i, at, inn, on);
    if (!inn.x && !inn.z) return;
    put.on = true;
    put.x = at.x + inn.x;
    put.z = at.z + inn.z;
    put.ax = at.x;
    put.az = at.z;
  }
  private put = [0, 1].map(() => ({ on: false, x: 0, z: 0, ax: 0, az: 0 }));
  private findSpot(i: number, at: THREE.Vector3, inn: { x: number; z: number }, on: (x: number, z: number) => boolean) {
    const P = this.root.position,
      l = Math.hypot(P.x - at.x, P.z - at.z) || 1,
      dx = (P.x - at.x) / l,
      dz = (P.z - at.z) / l;
    for (let d = 0.05; d < l + 0.3; d += 0.05) {
      if (!on(at.x + dx * d, at.z + dz * d)) continue;
      /* not just on the rim */ if (on(at.x + dx * (d + 0.05), at.z + dz * (d + 0.05))) d += 0.05;
      inn.x = dx * d;
      inn.z = dz * d;
      const o = this.footAt[1 - i],
        x = at.x + inn.x,
        z = at.z + inn.z;
      if (Math.hypot(o.x - x, o.z - z) > 0.16) return;
      /* not onto the other foot: round it, on its own side and near to where it wants to be */ const side = i ? 1 : -1,
        sn = Math.sin(this.yaw),
        c = Math.cos(this.yaw);
      let best = 1e9;
      for (let k = 0; k < 8; k++) {
        const ax = 0.18 * Math.cos(k * 0.785),
          az = 0.18 * Math.sin(k * 0.785),
          X = o.x + ax,
          Z = o.z + az,
          far = Math.hypot(X - at.x, Z - at.z) + 2 * Math.max(0, side * (ax * c - az * sn));
        if (far >= best || !on(X, Z)) continue;
        best = far;
        inn.x = X - at.x;
        inn.z = Z - at.z;
      }
      return;
    }
  }
  private cap = new RAPIER.Capsule(HH, R - 0.01);
  /** Kerbs and stairs up to 0.32 m: lift, move forward, settle on the tread. */
  private stepUp(dx: number, dz: number, len: number) {
    const P = this.g.physics,
      up = 0.34,
      f = R + 0.07;
    const t = P.raycast(_w.set(this.p.x + dx * f, this.p.y + up + 0.02, this.p.z + dz * f), DOWN, up + 0.02, SOLID);
    if (!t || t.normal.y < 0.75 || t.dist < 0.01) return;
    const h = t.point.y - this.p.y;
    if (h < 0.03) return;
    const top = h + 0.06; /* no higher than the step asks for: a door frame may be close above his head */
    /* a step of about 10 cm meets the round foot of the capsule so low that a short move does not lift him: then a little further */ for (const go of [
      Math.max(len, 0.035),
      0.08,
    ]) {
      const x = this.p.x + dx * go,
        z = this.p.z + dz * go;
      const gr = groups(0xffff, SOLID);
      this.cap.halfHeight = this.hh;
      const c = P.world.castShape(
        { x, y: this.p.y + top + 0.03 + this.hh + R, z },
        { x: 0, y: 0, z: 0, w: 1 },
        { x: 0, y: -1, z: 0 },
        this.cap,
        0,
        top + 0.03,
        true,
        undefined,
        gr,
      );
      if (!c) continue;
      if (c.time_of_impact <= 0.001) return;
      const y = this.p.y + top + 0.03 - c.time_of_impact + 0.015,
        d = y - this.p.y;
      if (d < 0.02 && go < 0.08) continue;
      if (d < 0.005) return;
      this.p.set(x, y, z);
      this.rise += d;
      this.stepped = this.tick;
      {
        /* the picture goes on at his pace: neither a dip nor a leap ahead */ const more = Math.max(0, go - len);
        this.owe += more;
        this.lead.x += dx * more;
        this.lead.z += dz * more;
        this.pp.x += dx * more;
        this.pp.z += dz * more;
        this.pp.y += d;
      }
      return;
    }
  }

  // ---- per frame ----
  private cold = false;
  /** Dust and wounds come with a blow and stay for some minutes after he has mended. */
  private marked(dt: number) {
    const now = Math.min(1, Math.max(0, (92 - this.health) / 62));
    HURT.value = now > HURT.value ? Math.min(now, HURT.value + 4 * dt) : Math.max(now, HURT.value - dt / 150);
  }
  /** the name under which he speaks: his mouth moves with those lines */ voice = 'Jan Mohsen';
  update(dt: number) {
    {
      const c = this.g.sky.look.cold > 0.45;
      if (c !== this.cold && this.rig) {
        this.cold = c;
        const r = this.rig,
          on = () => {
            if (this.cold !== c || this.rig !== r) return;
            r.warm(c ? wool(1) : null);
            this.g.engine.adopt(this.root);
          };
        if (c) void coats(r.def).then(on);
        else on();
      }
    }
    const g = this.g,
      inp = g.input,
      cam = this.camera;
    if (this.riding !== this.was) this.change();
    this.hurtT += dt;
    if (this.mends && this.hurtT > 6 && this.state !== 'dead' && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + 3.2 * dt);
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    if (this.hurtT > 3) this.hits = 0;
    this.marked(dt);
    this.day?.step(dt, this);
    this.stun = Math.max(0, this.stun - dt);
    this.safe = Math.max(0, this.safe - dt);
    if (this.riding || this.limp?.step(dt)) return;
    const free =
        this.state === 'foot' &&
        !this.locked &&
        !this.boarding &&
        !this.reach.grab &&
        !this.kneeling &&
        (cam.mode === 'follow' || cam.mode === 'photo') &&
        g.ui.blocking !== true &&
        g.started,
      photo = cam.mode === 'photo';
    if (this.thud > 0 && !(this.rig && this.rig.freeze > 0) && (this.thud -= dt) <= 0) {
      settle(this.rig);
      this.g.emit('body:fall', { pos: this.position.clone() });
      this.camera.shake(0.35, 0.2);
    }
    this.fresh -= dt;
    if (this.sinkT > 0 && (this.sinkT -= dt) <= 0 && this.sitting) void this.rig?.play(this.sitting, { loop: true, fade: 0.5, z: this.behind ? this.back : 0 });
    if (this.riseT > 0 && (this.riseT -= dt) <= 0 && !this.sitting) this.rig?.stop(false, 0.36);
    if (this.down > 0) {
      const o = this.down;
      this.down -= dt;
      if (this.down <= 0) {
        this.safe = 1;
        const c = this.rig?.lib.get('getup');
        const me = (this.token = {});
        this.stun = (c?.dur ?? 1.5) / 1.3;
        void this.rig?.play('getup', { speed: 1.3, fade: 0.2 }).then(() => {
          if (this.token === me) this.busy = false;
        });
      }
      void o;
    }
    const mx = free ? inp.move.x : 0,
      my = free ? inp.move.y : 0,
      m = Math.min(1, Math.hypot(mx, my));
    const cy = cam.yaw,
      s = Math.sin(cy),
      c = Math.cos(cy);
    if (m > 0.05) {
      this.wish.x = (s * my - c * mx) / m;
      this.wish.z = (c * my + s * mx) / m;
    }
    this.wish.m = m;
    const go = this.guide;
    if (go) {
      const dx = go.x - this.p.x,
        dz = go.z - this.p.z,
        d = Math.hypot(dx, dz);
      this.resist = m > 0.5 && d > 0.05 && (this.wish.x * dx + this.wish.z * dz) / d < -0.4 ? this.resist + dt : 0;
      if (d > 0.05) {
        this.wish.x = dx / d;
        this.wish.z = dz / d;
      }
      this.wish.m = d > 0.05 ? 1 : 0;
      if (this.crouching && this.over.headroom()) this.crouching = false;
    } else this.resist = 0;
    // gait and stamina
    if (free) {
      if (inp.pressed('AltLeft') || inp.pressed('AltRight')) this.walking = !this.walking;
      if (inp.pressed('KeyC') && !this.reach.load && !this.swim.on && !this.ski.on) {
        if (this.skid.on) this.reach.getOn(true);
        else if (this.sprinting && this.over.canSkid()) this.over.slideOff();
        else this.crouching = !this.crouching || !this.over.headroom();
      }
    }
    const run =
      free &&
      !photo &&
      inp.down('ShiftLeft') &&
      m > 0.4 &&
      !this.tired &&
      !this.reach.load &&
      !this.wade &&
      !this.swim.on &&
      !this.ski.on &&
      !this.skid.on &&
      (next.on ? !link.gun.still : !this.gun?.aim) &&
      !(this.faces && !(my > 0 && Math.abs(mx) <= my * 1.01));
    if (run && this.crouching && this.over.headroom()) this.crouching = false;
    const sprint = run && this.s > 2 && !(this.strafe && !(next.on && this.gun));
    this.sprinting = sprint;
    if (sprint) {
      this.stamina -= 9 * dt;
      this.rest = 0;
      if (this.stamina <= 0) {
        this.stamina = 0;
        this.tired = true;
      }
    } else {
      this.rest += dt;
      if (this.rest > 0.7) this.stamina = Math.min(100, this.stamina + 17 * dt);
      if (this.stamina > 25) this.tired = false;
    }
    this.gait = photo
      ? 1.1
      : this.crouching
        ? next.on
          ? PACE.crouch
          : CROUCH
        : this.reach.load
          ? 1.45
          : run
            ? this.dash
            : this.walking || (inp.usingPad && m < 0.55)
              ? WALK / (inp.usingPad ? Math.max(0.35, m) : 1)
              : this.tired
                ? this.jog * 0.9
                : this.jog;
    if (this.gun?.aim && !next.on) this.gait = this.crouching ? 1.7 : 2.8;
    if (go) this.gait = Math.min(JOG, 0.8 + 2.1 * Math.hypot(go.x - this.p.x, go.z - this.p.z)); /* the last steps at a walk */
    if (this.mount) {
      this.crouching = false;
      this.gait = run ? this.mount.run : this.mount.walk;
    }
    this.reach.sitDown(dt, free, m);
    this.setHeight(this.crouching);
    if (this.swim.on) this.swim.keys(dt, free && !photo);
    else if (this.ski.on) this.ski.keys(dt, free && !photo);
    else this.over.jump(dt, free, photo);
    // fighting
    this.arms?.keys?.(free && !photo && !this.swim.on && !this.ski.on);
    this.fight(dt, free && !photo && !this.swim.on && !this.ski.on);
    this.stepAttack(dt);
    const al = g.physics.alpha;
    this.position.lerpVectors(this.pp, this.p, al);
    this.rise *= Math.exp(-13 * dt);
    this.position.y -= this.rise;
    if (this.treads.w > 0 && this.ground) this.position.y += (this.treads.line(this.position.x, this.position.z) + 0.02 - this.position.y) * this.treads.by;
    this.lead.multiplyScalar(Math.exp(-13 * dt));
    this.position.x -= this.lead.x;
    this.position.z -= this.lead.z;
    if (this.aboard) {
      this.p.copy(this.aboard.p);
      this.pp.copy(this.p);
      this.position.copy(this.p);
      /* he turns to where he aims, also on the bed of a truck */ this.yaw =
        this.aimYaw === null ? this.aboard.yaw : this.yaw + wrap(this.aimYaw - this.yaw) * (1 - Math.exp(-12 * dt));
      this.go.at = -9;
    }
  }
  /** 0..1: crouched behind a low wall he comes up to shoot over it (combat/cover.ts). */ peek = 0;
  /** radians he leans out to the right, from the same */ lean = 0;
  private setHeight(low: boolean) {
    const h = low ? 0.3 : HH;
    if (h === this.hh) return;
    this.hh = h;
    this.col.setHalfHeight(h);
    this.body.setTranslation({ x: this.p.x, y: this.p.y + h + R, z: this.p.z }, false);
    /* now, not with the next step of the physics: else he sinks into the ground, and it throws him aside */ this.g.physics.world.propagateModifiedBodyPositionsToColliders();
  }
  private fight(dt: number, on: boolean) {
    if (this.gun) {
      this.lock = this.buf = null;
      this.hold = 0;
      this.stance = this.guarding = false;
      this.strafe = this.gun.aim && on && !this.reach.load;
      if (
        on &&
        this.g.input.pressed('KeyQ') &&
        this.stun <= 0 &&
        this.down <= 0 &&
        this.ground &&
        !this.over.vault &&
        this.dodge <= 0 &&
        this.wish.m > 0.3 &&
        !this.skid.on &&
        !this.g.input.mouse.right &&
        this.stamina > 8
      ) {
        this.dodge = DODGE;
        this.dx = this.wish.x;
        this.dz = this.wish.z;
        this.hopFrom();
        this.stamina -= 8;
        this.rest = 0;
      }
      /* an enemy right before him: F is a kick, with the gun in his hands */ if (
        on &&
        Hero.close &&
        this.g.input.pressed('KeyF') &&
        !this.atk &&
        !this.skid.on &&
        this.stun <= 0 &&
        this.down <= 0 &&
        this.ground &&
        !this.over.vault &&
        !this.busy &&
        !this.reach.load &&
        this.dodge <= 0
      ) {
        const t = this.pick(true, 2.2),
          a = t ? Math.atan2(t.position.x - this.p.x, t.position.z - this.p.z) : 0;
        if (t && (Math.abs(wrap(a - this.yaw)) < 1.3 || Math.abs(wrap(a - this.camera.yaw)) < 1)) {
          this.g.input.take('KeyF');
          this.attack(true, t);
        }
      }
      return;
    }
    const inp = this.g.input,
      m = inp.mouse,
      armed = inp.locked || inp.usingPad || this.g.q.has('qa');
    this.bufT -= dt;
    if (this.bufT < 0) this.buf = null;
    const can =
      on && armed && !this.over.vault && this.stun <= 0 && this.down <= 0 && !this.busy && this.ground && this.dodge <= 0 && !this.reach.load && !this.skid.on;
    this.lock = this.pick(true, this.lock ? 7 : 5.5);
    if (m.left) this.hold += dt;
    else this.hold = 0;
    /* nobody to fight: Q looks round the corner she stands at */ const looks = !!aj.corner?.(this, dt, can && !this.atk && !this.peaceful);
    const q = on && inp.down('KeyQ') && !this.reach.load && !this.peaceful && !looks;
    if (this.peaceful) {
      this.hold = 0;
      this.lock = null;
    }
    let want: 'light' | 'heavy' | null = this.peaceful ? null : m.leftHit ? 'light' : m.rightHit ? 'heavy' : this.hold > 0.32 && this.hold < 5 ? 'heavy' : null;
    if (want === 'heavy' && !m.rightHit) this.hold = 9;
    if (!on || !armed) want = null;
    if (want) {
      if (can && !this.atk) this.attack(want === 'heavy');
      else {
        this.buf = want;
        this.bufT = 0.35;
      }
    } else if (can && this.buf && !this.atk) {
      const b = this.buf;
      this.buf = null;
      this.attack(b === 'heavy');
    }
    if (
      on &&
      !this.peaceful &&
      inp.pressed('KeyQ') &&
      !looks &&
      !this.reach.load &&
      !this.skid.on &&
      this.stun <= 0 &&
      this.down <= 0 &&
      this.ground &&
      !this.over.vault
    ) {
      this.guardT = this.g.time;
      if (this.wish.m > 0.3 && this.dodge <= 0 && this.stamina > 8) {
        this.endAttack();
        this.dodge = DODGE;
        this.dx = this.wish.x;
        this.dz = this.wish.z;
        this.hopFrom();
        this.stamina -= 8;
        this.rest = 0;
      }
    }
    const g0 = this.guarding;
    this.guarding = q && !this.atk && this.stun <= 0 && this.down <= 0 && !this.over.vault;
    if (this.guarding && !g0) {
      this.rig?.play('block', { upper: true, soft: 0.13, fade: 0.09 });
      this.stance = false;
    } else if (!this.guarding && g0) this.rig?.stop(true, 0.18);
    const near = !!this.lock && this.lock.position.distanceTo(this.p) < 5 && !(this.gait > this.jog);
    this.strafe = (this.guarding || (near && !!this.lock)) && !this.reach.load && !this.crouching;
    /* he takes a step while the last blow still comes back: his legs are his own again */ const last = this.lastBlow;
    if (last && !this.atk && this.rig) {
      if (!this.rig.playing(last)) this.lastBlow = '';
      else if (this.s > 0.5) this.rig.let(last, 0.2);
    }
    /* his fists come back up out of a blow he took, they don't drop first */ const st = near && !this.guarding && !this.atk && !this.lastBlow && !this.busy && this.stun <= (this.gun ? 0 : 0.2) && this.ground && !this.crouching;
    if (st && !this.stance) {
      this.box?.guard();
      this.stance = true;
    } else if (!st && this.stance) {
      if (!this.guarding) this.rig?.stop(true, 0.25);
      this.stance = false;
    }
  }
  private change() {
    this.was = this.riding;
    this.seated = this.was ? this.vehicle : null;
    this.skid.on = false;
    this.ski.off();
    this.limp?.end();
    this.limp = null;
    const r = this.rig;
    if (this.over.hang && r) this.over.hang.free(r);
    this.over.hang = null;
    this.reach.letGo = null;
    if (this.was) {
      this.guide = null;
      this.endAttack();
      r?.stop(undefined, this.reach.slide || this.board ? 0.25 : 0.05);
      this.col.setEnabled(false);
      this.over.vault = null;
      this.busy = false;
      this.stun = this.down = 0;
      this.crouching = false;
      this.guarding = false;
      this.stance = false;
      if (this.reach.load) this.carry(null);
      const k = this.vehicle!.kind;
      if (!this.board) {
        r?.play((this.vehicle as unknown as { cabin?(): unknown }).cabin?.() || (k !== 'motorbike' && k !== 'zarang') ? 'drive' : 'ride', {
          fade: this.reach.slide ? this.reach.slide.dur * 0.7 : 0.02,
          loop: true,
        });
      }
      this.s = this.real = 0;
      this.reach.soles = null;
      this.reach.seat = this.vehicle!.root.getObjectByName('seat') ?? null;
    } else {
      this.col.setEnabled(true);
      if (!this.board) r?.stop(undefined, this.reach.slide ? this.reach.slide.dur * 0.8 : 0.2);
      if (r) {
        r.handW[0] = r.handW[1] = r.footW[0] = r.footW[1] = 0;
        if (!this.reach.slide?.up) r.palms[0].w = r.palms[1].w = 0;
        r.bend = r.elbows = r.twist = r.thrown = r.rights = this.reach.reach = r.palms[0].miss = r.palms[1].miss = 0;
      }
      if (this.state === 'dead') {
        this.teleportSoft(_w.copy(this.position).add(_d.set(Math.cos(this.yaw) * 1.7, 0.3, -Math.sin(this.yaw) * 1.7)), this.yaw);
        r?.play('knockdown', { hold: true });
      }
    }
  }
  /** A road is drawn this much above the ground that carries him; `n`: the way it faces. */
  private paved(p: { x: number; y: number; z: number }, n?: THREE.Vector3) {
    const h = this.g.world.heightAt(p.x, p.z);
    return p.y < h + 0.1 ? paving.over(p.x, p.z, h, n) : 0;
  }
  private lap = false;
  private teleportSoft(w: THREE.Vector3, yaw: number) {
    const y = this.g.physics.groundY(w.x, w.y + 1, w.z, 4) ?? this.g.world.floorAt(w.x, w.z, w.y);
    const cy = this.camera.yaw;
    this.teleport(w.x, w.z, yaw, y);
    this.camera.reset();
    this.camera.yaw = cy;
  }

  late(dt: number) {
    const r = this.rig,
      g = this.g;
    const v = this.riding ? this.vehicle : null,
      sb = this.subj;
    /* also straight from one car into another */ if (this.riding !== this.was || v !== this.seated) this.change();
    if (v) {
      this.position.copy(v.position);
      this.p.copy(v.position);
      this.pp.copy(v.position);
      this.yaw = v.yaw;
      this.velocity.copy(velOf(v));
      this.reach.sit(v, dt);
    } else {
      if (this.root.parent !== g.scene) g.scene.add(this.root);
      this.root.position.copy(this.position);
      this.root.position.y -= 0.02;
      this.root.position.y += this.paved(this.position);
      if (this.rig) this.rig.laps += ((this.sitting && this.sinkT <= 0 ? 1 : 0) - this.rig.laps) * (1 - Math.exp(-5 * dt));
      this.seat += ((this.sitting === 'sit_ground' ? 0.035 : 0) - this.seat) * (1 - Math.exp(-4 * dt));
      this.root.position.y += this.swim.lift - this.seat;
      if (this.trail.lengthSq() + this.trailing.lengthSq() > 1e-6) {
        for (const k of ['x', 'y', 'z'] as const) {
          _s.v = this.trailing[k];
          this.trail[k] = calm(this.trail[k], _s, 0, 0.22, dt);
          this.trailing[k] = _s.v;
        }
        this.root.position.add(this.trail);
      }
      this.root.rotation.set(this.swim.lean, this.yaw, 0, 'YXZ');
      this.ski.place(this.root);
      if (this.roped) {
        this.p.copy(this.roped.p);
        this.pp.copy(this.p);
        this.position.copy(this.p);
        this.yaw = this.roped.yaw;
        this.root.position.copy(this.p);
        this.root.quaternion.setFromEuler(_hang.set(-this.roped.lean, this.yaw, 0, 'YXZ'));
      }
    }
    if (this.board && r && dt > 0) this.reach.aboardStep(this.board, dt, r);
    else if (this.reach.slide) this.reach.blend(this.reach.slide, dt);
    this.reach.saw(dt);
    if (dt > 0) {
      this.deeds.step(dt);
      this.reach.keep(this.deeds.now === 'fall', this.state === 'foot' && this.ground && this.down <= 0 && this.stun <= 0 && !this.limp && !this.busy, dt);
    }
    this.ski.look(dt);
    if (next.on) this.tell(dt);
    if (r && dt > 0) this.animate(dt, r);
    if (r && this.reach.arms && !this.reach.lift && !this.reach.close) r.hold(this.reach.load!, this.reach.across ? 0 : 0.02, this.reach.across ? 0.02 : 0.06);
    sb.yaw = v ? v.yaw : this.yaw;
    sb.speed = v ? v.speed : this.real;
    sb.crouch = this.low + 1.15 * ease(this.skid.low);
    sb.up = this.swim.above;
    sb.aim += ((this.strafe && this.lock ? 1 : 0) - sb.aim) * (1 - Math.exp(-4 * dt));
    sb.vehicle = !!v;
    sb.bike = v?.kind === 'motorbike' || v?.kind === 'zarang';
    {
      const b = (v as unknown as { model?: { box: THREE.Box3 } } | null)?.model?.box;
      sb.top = b ? b.max.y : 0;
      sb.len = b ? b.max.z - b.min.z : 0;
    }
    sb.pos = v ? v.position : this.position;
    /* where he lies, not where he was hit */ if (next.on && !v && r && this.falls) sb.pos = r.bone('Pelvis', _back).setY(this.position.y);
    sb.far = this.aboard?.far ?? 0;
    if (this.aboard?.speed) sb.speed = this.aboard.speed;
    if (this.ski.on) sb.far = this.ski.far;
    sb.slides = this.ski.on;
    if (this.roped) {
      /* his middle is out from the wall */ const [out, up, far, yaw = this.yaw] = this.roped.eye ?? [0.7, -0.6, 1.9];
      sb.pos = _back.set(-Math.sin(yaw) * out, up, -Math.cos(yaw) * out).add(this.position);
      sb.far = far;
    }
    if (r) {
      r.bone('Head', sb.head);
      ruffle(dt, sb.head, g.time);
    }
    sb.eyeYaw = this.camera.yaw;
    if (dt > 0 || this.camera.mode === 'cinematic') this.camera.update(dt, sb);
    const lap = ((!!v && !sb.bike && this.camera.view === 2) || this.camera.seat) && this.camera.mode === 'follow';
    if (r && lap !== this.lap) headless(r, (this.lap = lap));
    /* at the wheel he sees his own arms */ const hide = (this.camera.first && !lap) || this.camera.tight;
    if (r && hide !== this.hidden) {
      this.hidden = hide;
      for (const m of [...r.full, ...r.low])
        for (const x of [m.material].flat()) {
          x.colorWrite = !hide;
          x.depthWrite = !hide;
        }
    }
  }
  /** What the view has to know of him, before he is posed. */
  private tell(dt: number) {
    const o = this.camera.me,
      v = this.over.vault,
      down = this.ground && !v && !this.ski.flies;
    this.stood = down ? this.stood + dt : 0;
    /* the last bit of a fall, still in the picture, is no step down */ const on = down && this.stood > 0.04;
    o.pos.copy(this.position);
    o.v.copy(this.velocity);
    o.speed = this.real;
    o.sprint = this.sprinting && this.real > this.jog - 0.6;
    o.low = this.low;
    o.slide = this.skid.low;
    o.lies += ((this.falls ? 1 : 0) - o.lies) * (1 - Math.exp(-3.5 * dt));
    /* eyes: on one knee, or down over his feet, a hand higher */ o.bow = Math.max(this.rig?.kneel ?? 0, 0.55 * (this.rig?.hunker ?? 0));
    o.ground = on;
    o.air = on ? 0 : this.over.air;
    o.climb = v ? clamp(v.t) : -1;
    o.aboard = !!this.aboard;
    o.gone = this.state === 'dead' || this.down > 0 || !!this.limp || !!this.reach.grab || !!this.roped;
    const t = on ? null : this.g.physics.raycast(_v.set(o.pos.x, o.pos.y + 0.4, o.pos.z), DOWN, 8, SOLID);
    o.floor = t ? Math.min(o.pos.y, t.point.y) : on ? o.pos.y : o.pos.y - 8;
  }
  /** On a rope or a wall: something else moves him. `lean` is how far he lies back from his feet. */ roped: {
    p: THREE.Vector3;
    yaw: number;
    lean: number;
    /** what the view turns round: metres out from the rock, metres up, how far off it stays, and the way to the rock if he doesn't look at it */ eye?: [number, number, number, number?];
  } | null = null;
  /** Activities steer the hands and back just before the pose is built, and place what is held just after. */
  private hook: ((r: Rig, dt: number) => void) | null = null;
  get pose() {
    return this.hook;
  }
  set pose(f: ((r: Rig, dt: number) => void) | null) {
    /* somebody new has all of him: what was laid over the old one is over */ if (f && f !== this.hook) for (const l of [...this.lays]) l.off();
    this.hook = f;
  }
  posed: ((r: Rig) => void) | null = null;
  private lays: Lay[] = [];
  /** Poses him for a moment on top of `pose`, a reach for a thing for example. It is taken off alone, whatever has begun or ended below it meanwhile. */
  lay(pose: Lay['pose'], posed: Lay['posed'] = null) {
    const L: Lay = {
      pose,
      posed,
      on: true,
      off: () => {
        L.on = false;
        this.lays = this.lays.filter((l) => l !== L);
      },
    };
    this.lays.push(L);
    return L;
  }
  /** A mission is over: nothing of it poses him any more. */
  ownAgain() {
    for (const l of [...this.lays]) l.off();
    if (!this.lent) this.pose = this.posed = null;
  }
  /** Something other than daily life poses him. */ get posing() {
    return this.lays.length > 0 || (!!this.hook && this.hook !== this.daily);
  }
  /** The guns in his hands, after anything else that poses him: combat/shooter.ts. */ arms: {
    /** what is in his hands */ now?: unknown;
    keys?(on: boolean): void;
    pose(r: Rig, dt: number): void;
    posed(r: Rig, dt?: number): void;
  } | null = null;
  /** What else hangs on him; it goes with him when he falls and the mission is over. */ readonly hung = new Set<(r: Rig) => void>();
  private animate(dt: number, r: Rig) {
    const g = this.g,
      e = (k: number) => 1 - Math.exp(-k * dt);
    r.lease?.begin(dt);
    this.room.feel(this.state !== 'dead' ? !this.riding && !this.mount && !this.aboard && !this.roped : true);
    /* a fall and a climb switch the recorded steps off, and after it he walks with them again: they carry his hips up to 18 cm away from where he is */ r.stepping =
      !this.limp && !this.over.hang;
    const down = this.crouching && !(this.peek > 0.4 && this.over.headroom());
    this.low += ((down ? 1 : 0) - this.low) * e(this.peek > 0.4 ? 14 : 9);
    r.crouch = r.steps?.duck(down && !this.riding && !this.mount) && !this.mount ? 0 : this.low;
    if (this.reach.lift) r.carry = this.reach.lift.held;
    else r.carry += ((this.reach.arms ? 1 : 0) - r.carry) * e(9);
    this.knees.step(dt);
    r.squat = this.riding || this.busy || this.skid.on ? 0 : this.knees.x;
    {
      this.reach.stoop(dt, r, down);
      const act =
        (this.busy && !(this.sitting && this.sinkT <= 0)) ||
        this.riseT > 0 ||
        !!this.over.vault ||
        !!this.over.hang ||
        !this.ground ||
        !!this.reach.lift ||
        !!this.reach.letGo ||
        this.boarding ||
        !!this.reach.grab ||
        this.kneeling ||
        !!this.reach.slide ||
        this.stun > 0 ||
        this.down > 0 ||
        this.dodge > 0 ||
        this.skid.on ||
        this.swim.on ||
        this.ski.on ||
        !!this.atk;
      r.busy += ((act ? 1 : 0) - r.busy) * e(act ? 14 : 5);
    }
    r.heading = (this.riding && !this.boarding && !this.reach.slide?.up) || this.mount || this.roped || this.ski.on ? null : this.yaw;
    this.skid.show(dt, r);
    this.swim.show(dt, r);
    r.tilt += (this.lean - r.tilt) * e(30);
    r.loose = !this.ground || this.busy || this.skid.on || this.swim.on || this.ski.on || this.dodge > 0 || !!this.over.hang || !!this.reach.slide;
    if (this.riding) {
      r.stance = 0;
      r.speed = 0;
      r.ikOn = 0;
      r.legYaw = 0;
      r.crouch = 0;
      if (!this.reach.sways) r.roll *= 1 - e(8);
      r.pitch *= 1 - e(8);
    } else if (this.ski.on) {
      /* ski/stance.ts */ r.stance = r.speed = r.ikOn = r.legYaw = r.fight = this.bank = 0;
      this.fist(r);
    } else {
      r.stance = !this.arms?.now || !this.ground || this.reach.load || r.bears.w > 0 ? 0 : this.gun?.aim && this.strafe ? 1 : 0.5;
      const v = this.over.vault || this.hop || this.stun > 0 || this.down > 0 ? 0 : this.ground ? this.real : this.real * 0.25;
      r.speed += (v - r.speed) * e(18);
      let ly = 0,
        back = false;
      if (this.strafe && this.s > 0.3 && !this.atk) {
        ly = wrap(Math.atan2(this.mx, this.mz) - this.yaw);
        if (Math.abs(ly) > 1.75) {
          back = true;
          ly = wrap(ly + Math.PI);
        }
      }
      const T = r.steps && !this.mount ? r.crouch : 1;
      /* with recorded steps the feet know the way themselves */ r.back = back;
      r.legYaw += (Math.max(-1.25, Math.min(1.25, ly * T)) - r.legYaw) * e(10);
      const f = Math.min(1, this.real / SPRINT);
      /* a quick turn is made with a foot and not with the body: only in a long bend he leans, from the feet, 2 degrees in a run and 4 in a sprint; it comes slowly and is gone as soon as he runs straight */
      const even = r.steps instanceof Sets && r.steps.straight && !this.mount;
      if (even) {
        const most = 0.04 + 0.025 * Math.min(1, Math.max(0, this.real - 4) / 2),
          to = this.roams ? 0 : -most * Math.tanh((this.real * this.yawV) / 3);
        this.bank += (to - this.bank) * e(to * this.bank >= 0 && Math.abs(to) > Math.abs(this.bank) ? 3 : 16);
      }
      r.roll += ((even ? this.bank : Math.max(-0.24, Math.min(0.24, -this.yawV * f * 0.085)) * T) - r.roll) * e(even ? 12 : 7);
      const acc = this.wish.m * this.gait - this.s;
      r.pitch +=
        ((this.skid.on || (this.down > 0 && this.ground && !this.limp)
          ? -Math.atan(this.slope) /* he lies along the ground */
          : this.strafe || this.atk
            ? 0
            : (r.carry > 0.5 ? -0.05 : 0) /* against the weight in his arms */ +
              (this.roams ? 0 : even ? 1 : T) * Math.max(-0.09, Math.min(0.1, acc * 0.022)) +
              Math.max(-0.03, Math.min(0.09, this.slope * 0.13)) * Math.min(1, this.real)) -
          r.pitch) *
        e(6);
      const seatish =
        this.busy ||
        this.skid.on ||
        this.swim.on ||
        r.playing('fall') ||
        r.playing('jump_start') ||
        !!this.over.hang ||
        !!this.reach.slide ||
        this.boarding ||
        !!this.reach.grab ||
        r.kneel + r.hunker > 0.05;
      const ik = this.ground && !seatish && !this.roped ? 1 - 0.35 * f : 0;
      r.ikOn += (ik - r.ikOn) * e(12);
      if (r.ikOn > 0.02 || r.kneel + r.hunker > 0.05) {
        const s = Math.sin(this.yaw),
          c = Math.cos(this.yaw),
          T = r.steps;
        r.planned = T instanceof Leap && T.leading && this.treads.tread(r, T, this.root.position, this.yaw, dt);
        for (let i = 0; i < 2 && !r.planned; i++) {
          r.bone(i ? 'R_Foot' : 'L_Foot', _v);
          const was = this.footAt[i],
            fx = dt > 0 ? (_v.x - was.x) / dt : 0,
            fz = dt > 0 ? (_v.z - was.z) / dt : 0,
            fv = Math.hypot(fx, fz);
          was.copy(_v);
          _v.y = this.root.position.y + 0.65;
          const inn = r.footIn[i],
            off = r.footOff[i];
          _v.x -= off.x * r.ikOn;
          _v.z -= off.z * r.ikOn;
          if (this.real < 0.4) this.bringIn(i, _v, inn);
          else {
            inn.x = inn.z = 0;
            this.put[i].on = false;
          }
          _v.x += inn.x;
          _v.z += inn.z;
          const h = g.physics.raycast(_v, DOWN, 1.25, SOLID);
          if (h && h.normal.y > 0.5) {
            let y = h.point.y + this.paved(h.point, h.normal);
            r.footN[i].set(h.normal.x * c - h.normal.z * s, h.normal.y, h.normal.x * s + h.normal.z * c);
            if (fv > 0.8 && fv < 12) {
              /* a foot on its way sees the stair it is about to reach */ const k = Math.min(0.09, 0.3 / fv);
              _v.x += fx * k;
              _v.z += fz * k;
              const a = g.physics.raycast(_v, DOWN, 1.25, SOLID);
              const up = (-(h.normal.x * fx + h.normal.z * fz) * k) / h.normal.y; /* the hillside itself is no stair */
              if (a && a.normal.y > 0.5 && a.point.y > y + up + 0.03) y = a.point.y - up;
            }
            const at = y - this.root.position.y;
            /* over an edge there is no ground for this foot: it stays beside the other one */ r.footY[i] =
              at < -0.32 && this.real < 0.4 ? 0 : Math.max(-0.4, Math.min(0.4, at));
          } else {
            r.footY[i] = 0;
            r.footN[i].set(0, 1, 0);
          }
        }
      }
      const h = this.guide?.hand;
      if (h) {
        this.reach.gripOn = h;
        this.reach.gripI = this.guide!.side;
      }
      this.reach.grip += ((h ? 1 : 0) - this.reach.grip) * e(next.on ? 10 : 16);
      if (this.reach.grip > 0.03 && this.reach.gripOn && !this.board) openDoor(this.reach.gripOn, this.reach.gripI ? -1 : 1, r, this.root, this.reach.grip);
      else {
        if (this.reach.gripOn) {
          if (!this.board) r.palms[this.reach.gripI].w = r.palms[this.reach.gripI].dir = 0;
          this.reach.gripOn = null;
        }
        this.fist(r);
      }
      r.fight += (((this.strafe && !this.gun) || this.atk || (this.stun > 0 && !!this.lock) ? 1 : 0) - r.fight) * e(9);
      const fists = !this.gun && !this.riding && this.state === 'foot';
      this.box?.step(
        fists && (this.strafe || !!this.atk || !!this.lastBlow || (this.stun > 0 && !!this.lock)),
        this.ground && !this.busy && this.down <= 0 && !this.hop && (!!this.atk || !!this.lastBlow || this.real < 0.45) && r.crouch < 0.1,
        dt,
      );
      this.hopStep(r, dt);
      this.over.reachDown(dt, r);
    }
    // what he notices and feels: eyes and head, face, breath, hands that are free (actors/mind.ts)
    {
      const cam = this.camera,
        m = (this.mind ??= new Mind(g)),
        s = m.self,
        it = !this.riding && g.interact.current && g.interact.current.id !== 'life-busy' ? g.interact.current.pos : null;
      s.yaw = this.yaw;
      s.speed = this.real;
      s.stamina = this.stamina;
      s.tired = this.tired;
      s.health = this.health / this.maxHealth;
      s.hurtT = this.hurtT;
      s.off = this.busy || this.state === 'dead';
      s.riding = this.riding;
      s.cine = cam.mode === 'cinematic';
      s.lock = this.lock && !this.riding ? this.lock.position : null;
      s.use = it ? (typeof it === 'function' ? it() : it) : null;
      s.fight = this.stance || this.guarding || !!this.atk || this.stun > 0;
      s.aim = !!this.gun?.aim;
      s.free =
        this.ready && this.ground && !this.reach.letGo && !this.posing && this.reach.grip < 0.03 && this.dodge <= 0 && !this.mount && cam.mode !== 'photo';
      s.strain = this.atk || this.over.vault || this.over.hang || this.reach.lift ? 1 : 0;
      s.reach = this.riding ? (s.drives < -0.6 ? 1.35 : 0.8) : 1.15 - Math.min(0.65, this.real * 0.1);
      s.drives = this.riding ? (this.vehicle?.speed ?? 0) : 0;
      s.turns = this.riding ? ((this.vehicle as unknown as { yawRate?: number } | null)?.yawRate ?? 0) : 0;
      s.way = this.wish.m > 0.2 ? Math.atan2(this.wish.x, this.wish.z) : this.yaw;
      s.low = this.crouching && this.ground && this.state === 'foot' && !this.kneeling && !this.fours;
      s.voice = this.voice;
      m.step(dt, r, this.position, cam);
    }
    const cam = this.camera;
    if (this.kneeling) {
      r.kneel = Math.max(0, Math.min(1, r.kneel + (this.reach.knee && this.state === 'foot' ? dt : -dt) / 0.8));
      if (this.reach.kneeDone && r.kneel === (this.reach.knee ? 1 : 0)) {
        this.reach.kneeDone();
        this.reach.kneeDone = null;
      }
    }
    if (this.reach.grab) this.reach.grabStep(dt, r);
    if (cam.mode === 'photo' && !r.playing('photo')) {
      r.play('photo', { upper: true });
    } else if (cam.mode !== 'photo' && r.playing('photo') && !this.busy) r.stop(true, 0.2);
    this.hook?.(r, dt);
    for (const l of this.lays) if (l.on) l.pose(r, dt);
    if (next.on && !this.riding) this.camera.sight(dt);
    this.arms?.pose(r, dt);
    this.mind?.hands(r);
    if (this.over.hang && !this.riding && !this.over.hang.pose(r, this.root, this.over.hang.t, dt)) this.over.hang = null;
    this.reach.bear(r, dt);
    const up = this.reach.lift;
    /* he begins when he stands on his feet */ if (up) up.before(r, this.root, up.t > 0 || (this.ground && this.riseT <= 0 && this.dodge <= 0) ? dt : 0);
    else if (this.reach.letGo && (this.state !== 'foot' || this.reach.load || !this.reach.letGo.before(r, this.root, dt, this.wish.m > 0.2))) {
      this.reach.letGo = null;
      this.reach.free(r);
    }
    if (!this.riding) {
      const at =
        !up && !this.reach.letGo && !this.reach.load && !this.over.hang && !this.busy && this.ground && !this.atk
          ? ((g.world as unknown as { leaves?: { near(x: number, z: number): Leaf | null } }).leaves?.near(this.p.x, this.p.z) ?? null)
          : null;
      this.reach.atDoor.pose(r, this.root, at && Math.abs(at.hy - 1 - this.p.y) < 1 ? at : null, this.velocity.x, this.velocity.z, dt);
    }
    const B = this.board;
    if (B) {
      const v = this.reach.boardOn as unknown as { kind: string; model?: { wheel?: unknown } };
      B.pose(this.root, r, (!!v.model?.wheel || v.kind === 'zarang') && (!B.out || B.t < B.dur * 0.5));
      if (B.done) this.reach.unboard();
    }
    this.ski.pose(r, dt);
    if (aj.pass || this.yields) this.passes(r, 1 - Math.exp(-6 * dt));
    r.update(dt);
    this.reach.felt(r, dt);
    this.ski.posed(r, dt);
    this.posed?.(r);
    for (const l of this.lays) if (l.on) l.posed?.(r);
    this.arms?.posed(r, dt);
    for (const f of this.hung) f(r);
    if (up) {
      up.after(r, this.root, this.reach.across ? 0 : 0.02, this.reach.across ? 0.02 : 0.06);
      if (up.done) {
        this.reach.lift = null;
        this.reach.free(r, !this.reach.close);
      }
    }
  }
}

/** Something short that poses him on top of the rest. */
export interface Lay {
  pose: (r: Rig, dt: number) => void;
  posed: ((r: Rig) => void) | null;
  on: boolean;
  off(): void;
}
export function create(g: Game): System {
  const h = new Hero(g);
  g.player = h;
  return { name: 'player', init: () => h.init(), fixed: (dt) => h.fixed(dt), update: (dt) => h.update(dt), late: (dt) => h.late(dt) };
}
