import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { headless } from '../vehicles/cabin';
import { next } from '../core/next';
import { PACE, link } from '../combat/view/link';
import type { Game, PlayerApi, Surface, System, Vehicle } from '../core/types';
import { MADE } from '../combat/stuff';
import { Camera, wrap, type Subject } from './camera';
import { Climb, Knees, Lift, Push, Release, type Edge, type Leaf } from './moves';
import { ShutIn } from './shut';
import { FIRST, colours, outfit, sameWear, type Wear } from './outfits';
import { CAST, type Who } from './cast';
import { apparel, type Person } from './person';
import { coats, Rig, character, dyed, type CharDef, type Limp } from './rig';
import { carAt, chin, settle, shared, standOff, strikeTime, velOf, type FighterNpc } from './shared';
import { Steps, ease as spring, steps, turn } from './steps';
import { Board, type Cabin, openDoor } from './board';
import { Hold } from './hold';
import type { Closer } from '../fight/close';
import { wool } from './winter';
import { Mind } from './mind';
import { Skid, slides } from './skid';
import { clamp } from './view_math';

const R = 0.28,
  HH = 0.58,
  GRAV = 13.5,
  WALK = 1.5,
  JOG = 3.6,
  SPRINT = 6.4,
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
}
/** the highest edge he can pull himself up to */ const REACH = 2.05;
/** a dodge: seconds, and speed at its start in m/s */ const DODGE = 0.34,
  HOP = 6.6;
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  DOWN = new THREE.Vector3(0, -1, 0);
const approach = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
const ease = (x: number) => x * x * (3 - 2 * x),
  _o = [0, 0, 0];

/** What a two-wheeler tells its rider, vehicle space. */
interface Bike {
  look?: string;
  cabin?(): unknown;
  /** how far beside it he stands */ wide?: number;
  foot?: number;
  steer?: number;
  handAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  footAt?(i: number, out: THREE.Vector3): THREE.Vector3 | null;
  barTurn?(d: THREE.Vector3): THREE.Vector3;
}
const _box = new THREE.Box3(),
  _hang = new THREE.Euler(),
  _back = new THREE.Vector3();
export class Hero implements PlayerApi {
  root = new THREE.Group();
  position = new THREE.Vector3();
  velocity = new THREE.Vector3();
  yaw = 0;
  health = 100;
  maxHealth = 100;
  stamina = 100;
  state: PlayerApi['state'] = 'foot';
  vehicle: Vehicle | null = null;
  camera: Camera;
  rig: Rig | null = null;
  private body!: RAPIER.RigidBody;
  private col!: RAPIER.Collider;
  private kcc!: RAPIER.KinematicCharacterController;
  private p = new THREE.Vector3();
  private pp = new THREE.Vector3();
  private s = 0;
  private real = 0;
  private vy = 0;
  private kx = 0;
  private kz = 0;
  private mx = 0;
  private mz = 0;
  private strafe = false;
  private wish = { x: 0, z: 0, m: 0 };
  private gait = JOG;
  /** m/s of the version that is on */ private get jog() {
    return next.on ? PACE.run : JOG;
  }
  private get dash() {
    return next.on ? PACE.sprint : SPRINT;
  }
  /** 0..1 down on one knee, because he crouches and stands still */ private bow = 0;
  private bowT = 0;
  private stood = 9;
  private sprinting = false;
  private walking = false;
  crouching = false;
  /** down on one hip out of a sprint: skid.ts */ readonly skid = new Skid();
  private sitT = 0;
  private rests = false;
  private low = 0;
  private yawV = 0;
  private ground = true;
  private air = 0;
  private fallV = 0;
  private held = 0;
  private jumpBuf = 0;
  private jumpT = -1;
  private tired = false;
  private rest = 0;
  private wade = false;
  private tick = 0;
  private slope = 0;
  private lost = 0;
  private atk: Attack | null = null;
  private combo = 0;
  private comboT = 0;
  private buf: 'light' | 'heavy' | null = null;
  private bufT = 0;
  private lock: FighterNpc | null = null;
  private guardT = 0;
  private guarding = false;
  private dodge = 0;
  private dx = 0;
  private dz = 0;
  private stun = 0;
  private down = 0;
  private safe = 0;
  private hurtT = 9;
  private hits = 0;
  private vault: Climb | null = null;
  private hang: Climb | null = null;
  private knees = new Knees();
  private lift: Lift | null = null;
  private letGo: Release | null = null;
  private girth = 0.2;
  private load: THREE.Object3D | null = null;
  private busy = false;
  private was = false;
  private hidden = false;
  private subj: Subject;
  private times = { punch_l: 0.25, punch_r: 0.27, kick: 0.4 } as Record<string, number>;
  private mind: Mind | null = null;
  private hold = 0;
  private stance = false;
  constructor(private g: Game) {
    this.camera = new Camera(g);
    this.root.name = 'player';
    if (next.can)
      g.on('next:change', () => {
        this.bow = this.bowT = 0;
        if (this.rig && !this.knee) this.rig.kneel = 0;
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
    k.setApplyImpulsesToDynamicBodies(true);
    k.setCharacterMass(75);
    k.setSlideEnabled(true);
    shared.receive = (n, f, heavy) => this.receive(n, f, heavy);
    g.engine.canvas.addEventListener('mousedown', () => {
      if (g.started && !g.paused && g.ui.blocking !== true && !g.q.get('cam')) g.input.lock();
    });
  }
  async init() {
    const [{ def, lib }, st] = await Promise.all([character(this.g, 'hero'), steps(this.g)]);
    const r = (this.rig = new Rig(def, lib, this.root));
    if (st) {
      r.steps = new Steps(st);
      r.foresee = this.foresee;
    }
    // own materials, so that the hero can be hidden from the camera while still casting a shadow
    const own = new Map<THREE.Material, THREE.Material>();
    r.setMaterial((m) => {
      let c = own.get(m);
      if (!c) {
        c = dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 });
        own.set(m, c);
      }
      return c;
    });
    this.g.engine.adopt(this.root);
    for (const k of Object.keys(this.times)) this.times[k] = strikeTime(r, k);
    void slides(r.lib);
    r.onStep = (left) => {
      this.camera.own.foot(left);
      this.g.emit('footstep', {
        pos: this.position.clone(),
        surface: this.wade ? 'water' : this.surface(),
        run: this.real > 2.4,
        player: true,
        ...(next.on && { gait: this.low > 0.5 ? 'crouch' : this.real > 5 ? 'sprint' : this.real > 2.4 ? 'run' : 'walk' }),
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
        if (!l) return r.setMaterial(colours(w));
        Object.assign(r, l.way);
        apparel(r, 'hero:' + who, l);
        r.setMaterial((m) => dyed(m, 'hero:' + who, m.userData.dye ?? {})); /* his alone: the camera hides him by them */
      },
    );
    if (ok) this.who = who;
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
  private get riding() {
    return !!this.vehicle && this.state !== 'dead';
  }
  private surface(): Surface {
    const w = this.g.world,
      { x, y, z } = this.p,
      high = y - w.heightAt(x, z);
    if (next.on) {
      const c = this.g.physics.raycast(this.p.clone().setY(y + 0.3), DOWN, 0.7)?.collider,
        m = c && MADE.get(c.handle);
      if (m === 'earth') return 'bags';
      if (m === 'wood') return 'wood';
      if (m) return 'rock';
      /* nobody wrote it down and it is as high as a house */ if (c && high > 1.9) return 'roof';
    }
    return high > 0.6 ? 'rock' : w.surfaceAt(x, z);
  }

  // ---- contract ----
  teleport(x: number, z: number, yaw?: number, y?: number) {
    this.limp?.end();
    this.limp = null;
    this.skid.end(this.rig, null);
    this.rests = false;
    this.aboard?.off?.();
    if (this.board && this.board.t > 0) this.unboard();
    this.guide = null;
    /* nobody leads him on to where he was going */ this.walked.length = 0;
    this.shut = null;
    this.vain.again = false;
    const w = this.g.world;
    const yy = y ?? w.floorAt(x, z);
    this.p.set(x, yy + 0.03, z);
    this.pp.copy(this.p);
    this.position.copy(this.p);
    this.vy = 0;
    this.s = this.real = this.kx = this.kz = this.mx = this.mz = 0;
    this.air = 0;
    this.ground = true;
    this.fallV = 0;
    this.vault = null;
    if (this.hang && this.rig) this.hang.free(this.rig);
    this.hang = null;
    if (yaw !== undefined) this.yaw = yaw;
    this.go.at = -9;
    /* a turn he had begun is forgotten */ this.velocity.set(0, 0, 0);
    this.body.setTranslation({ x, y: this.p.y + HH + R, z }, true);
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
  private trail = new THREE.Vector3();
  private feel = 0;
  private felt = false;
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
  play(clip: string | null, o: { loop?: boolean; upper?: boolean; speed?: number } = {}) {
    if (!this.rig) return Promise.resolve();
    if (!clip) {
      const r = this.rig,
        up = this.sitting;
      this.sitting = null;
      this.sinkT = 0;
      if (up && !this.riding && this.state !== 'dead') {
        /* up through a squat, or straight up from a seat */ if (up === 'sit_ground') {
          void r.play('squat', { fade: 0.36, hold: true });
          this.riseT = 0.46;
        } else r.stop(undefined, 0.5);
        this.stun = Math.max(this.stun, up === 'sit_ground' ? 0.85 : 0.4);
      } else r.stop();
      this.busy = false;
      this.stance = false;
      return Promise.resolve();
    }
    this.endAttack();
    if (!o.upper) {
      this.skid.on = false;
      this.rests = false;
    }
    this.busy = !o.upper;
    this.riseT = 0;
    if (!o.upper) {
      const was = this.sitting;
      this.sitting = clip === 'sit_ground' || clip === 'sit_chair' ? clip : null;
      this.sinkT = 0;
      if (this.sitting && was !== clip) {
        this.token = {};
        if (clip === 'sit_ground') {
          this.sinkT = 0.44;
          return this.rig.play('squat', { fade: 0.46, hold: true });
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
  /** what he sits on now, and the time until he goes on from the squat between standing and sitting */ private sitting: 'sit_ground' | 'sit_chair' | null =
    null;
  private sinkT = 0;
  private riseT = 0;
  damage(n: number, from?: THREE.Vector3) {
    if (this.state === 'dead' || n <= 0 || this.g.q.has('god')) return;
    this.health = Math.max(0, this.health - n);
    this.hurtT = 0;
    this.g.emit('player:damage', { n });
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
      if (!this.gun) this.rig?.play('hit', { upper: true, to: 0.3, speed: 1.1, fade: 0.09, fadeOut: 0.22 });
      this.stance = false;
      if (from) this.push(from, this.gun ? 0.7 : 2.2);
    }
  }
  heal(n: number) {
    if (this.state !== 'dead') this.health = Math.min(this.maxHealth, this.health + n);
  }
  /** A long load lies across both forearms. */ private across = false;
  carry(o: THREE.Object3D | null) {
    if (this.load && !o) {
      if (this.load.parent === this.root) this.g.scene.attach(this.load);
      if (this.state === 'foot' && !this.lift && !this.riding) this.letGo = new Release(this.load, this.girth);
    }
    this.load = o;
    this.lift = null;
    if (o) {
      this.letGo = null;
      let near = false;
      if (o.parent && this.state === 'foot' && !this.riding) {
        o.getWorldPosition(_w).sub(this.p);
        near = Math.hypot(_w.x, _w.z) < 2 && _w.y > -0.5 && _w.y < 1.5;
      }
      o.updateWorldMatrix(true, false);
      const lies = o.matrixWorld.clone();
      o.removeFromParent();
      o.position.set(0, 1.05, 0.4);
      o.rotation.set(0, 0, 0);
      o.updateMatrixWorld(true);
      _box.setFromObject(o).getSize(_v);
      this.across = _v.z > _v.x * 1.3;
      this.girth = Math.max(0.1, Math.min(0.32, (this.across ? _v.z : _v.x) / 2));
      if (near) {
        const size = _v.clone();
        lies.decompose(o.position, o.quaternion, _d);
        this.lift = new Lift(o, size, this.across ? Math.PI / 2 : 0);
      } else if (this.across) o.rotation.y = Math.PI / 2;
      this.root.add(o);
      this.endAttack();
      this.crouching = false;
    }
  }
  respawn(x: number, z: number, yaw = 0) {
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
    this.lift = null;
    this.letGo = null;
    this.rig?.jolt.still();
    this.knees.still();
    this.camera.release();
    this.guide = this.slide = null;
    this.teleport(x, z, yaw);
  }

  // ---- into a car and out of it ----
  /** Somebody leads his feet for a moment, to the door of a car: where to, which way to look there, and what the hand on that side (0 left, 1 right) takes hold of. */
  guide: { x: number; z: number; yaw: number; /** the door his hand opens */ hand: Cabin | null; side: number } | null = null;
  /** seconds the player has been pulling the other way */ resist = 0;
  /** Into a car or out of it by its door: board.ts */ board: Board | null = null;
  private boardOn: Vehicle | null = null;
  /** The car has him: he can do nothing else. */ get boarding() {
    const B = this.board;
    return !!B && B.t < B.dur;
  }
  /** Starts to get in by the door on this side (1 left), or out of it to a place in the world. Called just before he changes; false: this one has no cabin. */
  climb(on: Vehicle, side: 1 | -1, to: THREE.Vector3 | null = null, turn = 0) {
    const c = (on as unknown as { cabin?(): Cabin | null }).cabin?.(),
      r = this.rig;
    if (!c || !r) return false;
    on.root.updateWorldMatrix(true, false);
    this.unboard();
    this.slide = null;
    this.board = new Board(c, !!to, r, this.root, side, to ? on.root.worldToLocal(_v.copy(to)) : _v.set(0, 0, 0), turn);
    this.board.held = to ? 0 : this.grip;
    this.grip = 0;
    this.boardOn = on;
    return true;
  }
  private unboard() {
    const r = this.rig;
    if (!this.board) return;
    const left = !this.board.done;
    this.board = this.boardOn = null;
    if (!r) return;
    r.still = false;
    if (!left) return;
    r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = 0;
    r.bend = r.elbows = 0;
    if (this.riding) void r.play('drive', { fade: 0.1, loop: true });
  }
  /** One picture further on the way: the car carries him, and his last step is his own. */
  private aboardStep(B: Board, dt: number, r: Rig) {
    if (this.state === 'dead' || this.down > 0 || (!B.out && !this.riding) || (B.out && this.riding)) return this.unboard();
    if (B.step(dt, r)) {
      B.place(this.root, r);
      r.still = true;
      if (!B.out || B.t < B.dur * 0.5) this.wheel(this.boardOn!, r, 0);
    } else if (r.still) {
      r.still = false;
      if (B.out) {
        this.trail.copy(this.seenP).sub(this.root.position);
        this.root.position.copy(this.seenP);
      }
    }
  }
  /** Down on one knee beside something, both hands free, and up again. Resolves when he is there. */ private knee = false;
  private kneeDone: (() => void) | null = null;
  kneel(on: boolean) {
    this.kneeDone?.();
    this.kneeDone = null;
    this.knee = on;
    if (on) {
      this.endAttack();
      this.crouching = false;
    }
    const w = this.rig?.kneel ?? 0;
    return (on ? w >= 1 : w <= 0) ? Promise.resolve() : new Promise<void>((r) => (this.kneeDone = r));
  }
  get kneeling() {
    return this.knee || (!this.bow && (this.rig?.kneel ?? 0) > 0);
  }
  /** Takes somebody from behind without a sound and lets him down on his back: hold.ts. True once he lies there; false at once when it can't be done from here. */ private grab: {
    h: Hold;
    q: Person;
    done: (ok: boolean) => void;
    told: boolean;
  } | null = null;
  takeDown(q: Person): Promise<boolean> {
    const r = this.rig,
      g = this.g,
      P = q.position,
      a = q.yaw,
      w = g.world;
    if (!r || !q.rig || this.grab || this.board || this.aboard || this.state !== 'foot' || this.busy || !this.ground || q.floored || this.p.distanceTo(P) > 2.2)
      return Promise.resolve(false);
    // he goes down backwards and needs the room for it
    const bx = -Math.sin(a),
      bz = -Math.cos(a),
      low = _v.set(P.x, P.y + 0.6, P.z);
    if (g.physics.raycast(low, _w.set(bx, 0, bz), 1.9, SOLID) || Math.abs(w.floorAt(P.x + bx * 1.5, P.z + bz * 1.5, P.y + 0.5) - P.y) > 0.35)
      return Promise.resolve(false);
    this.endAttack();
    this.crouching = false;
    this.s = this.mx = this.mz = 0;
    this.busy = true;
    const h = new Hold({ root: this.root, rig: r }, { root: q.root, rig: q.rig }, (x, z) => w.floorAt(x, z, P.y + 0.5));
    q.seize(h);
    this.aboard = { p: this.p.clone(), yaw: this.yaw, off: () => this.letDown() };
    return new Promise((done) => (this.grab = { h, q, done, told: false }));
  }
  private letDown() {
    const G = this.grab;
    if (!G) return;
    this.grab = null;
    this.aboard = null;
    this.busy = false;
    G.h.end();
    if (!G.told) {
      G.done(G.q.down);
      G.q.unhand();
    }
  }
  private grabStep(dt: number, r: Rig) {
    const G = this.grab!,
      o = this.aboard;
    if (this.state !== 'foot' || !o || this.rig !== r) return this.letDown();
    this.safe = Math.max(this.safe, 0.3);
    r.loose = false;
    G.h.man(dt);
    o.p.copy(this.root.position);
    o.p.y += 0.02;
    o.yaw = this.root.rotation.y;
    if (!G.told && G.q.down) {
      G.told = true;
      G.done(true);
    }
    if (G.h.done) this.letDown();
  }
  /** His hands on the wheel: vehicles/cabin.ts */ private wheel(v: Vehicle, r: Rig, dt: number) {
    const q = v as unknown as { model?: { wheel?: unknown }; hold(r: Rig, root: THREE.Object3D, dt: number): void };
    if (!q.model?.wheel) return false;
    this.root.updateMatrixWorld();
    q.hold(r, this.root, dt);
    return true;
  }
  private slide: {
    t: number;
    dur: number;
    p: THREE.Vector3;
    q: THREE.Quaternion;
    on: Vehicle;
    out: boolean;
    low: boolean;
    /** where feet and hands were, in the vehicle's space */ was: THREE.Vector3[] | null;
  } | null = null;
  private seenP = new THREE.Vector3();
  private seenQ = new THREE.Quaternion();
  private grip = 0;
  private gripOn: Cabin | null = null;
  private gripI = 0;
  /** From where he is now into the seat, or out of it, in this many seconds. Called just before he changes. */
  glide(on: Vehicle, dur: number, low: boolean) {
    const r = this.rig,
      was = !low && r ? (['L_Foot', 'R_Foot', 'L_Hand', 'R_Hand'] as const).map((k) => on.root.worldToLocal(r.bone(k, new THREE.Vector3()))) : null;
    this.slide = {
      t: 0,
      dur,
      on,
      low,
      was,
      out: this.vehicle === on,
      p: on.root.worldToLocal(this.seenP.clone()),
      q: on.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.seenQ),
    };
  }
  /** Under a roof the head goes down before the body goes in, and comes up after it is out. */
  private blend(s: NonNullable<Hero['slide']>, dt: number) {
    s.t += dt / s.dur;
    if (s.t >= 1) {
      this.slide = null;
      if (s.was && s.out && this.rig) {
        const r = this.rig;
        r.footW[0] = r.footW[1] = r.palms[0].w = r.palms[1].w = 0;
      }
      return;
    }
    const t = s.t,
      over = ease(s.low ? (s.out ? Math.min(1, t / 0.8) : Math.max(0, (t - 0.15) / 0.85)) : t),
      up = ease(s.low ? (s.out ? Math.max(0, (t - 0.3) / 0.7) : Math.min(1, t / 0.7)) : t);
    const o = this.root;
    s.on.root.localToWorld(_v.copy(s.p));
    s.on.root.getWorldQuaternion(_q).multiply(s.q);
    o.position.set(_v.x + (o.position.x - _v.x) * over, _v.y + (o.position.y - _v.y) * up, _v.z + (o.position.z - _v.z) * over);
    o.quaternion.copy(_q.slerp(o.quaternion, over));
    o.updateMatrixWorld();
    if (s.was && this.rig) this.astraddle(s, this.rig);
    else if (!s.out && this.rig)
      for (const w of [this.rig.handW, this.rig.footW]) {
        w[0] *= over;
        w[1] *= over;
      }
  }

  /** On or off a two-wheeler: one foot stays on the ground beside it, the other leg swings over the back of the saddle, the hands stay with the bars. */
  private astraddle(s: NonNullable<Hero['slide']>, r: Rig) {
    const B = s.on as unknown as Bike,
      t = Math.min(1, s.t),
      c = s.was!,
      side = s.out ? (this.root.position.x === 0 ? 1 : Math.sign(s.on.root.worldToLocal(_w.copy(this.position)).x) || 1) : Math.sign(s.p.x) || 1;
    const near = side > 0 ? 0 : 1;
    for (let i = 0; i < 2; i++) {
      const u =
          i === near
            ? ease(Math.max(0, Math.min(1, s.out ? t / 0.35 : (t - 0.6) / 0.4)))
            : ease(Math.max(0, Math.min(1, s.out ? (t - 0.12) / 0.8 : (t - 0.08) / 0.72))),
        a = _v.copy(c[i]),
        b = _d;
      if (s.out) {
        b.set(side * (B.wide ?? 0.62) + (i ? -0.1 : 0.1), 0.1, c[i].z * 0.3 - 0.2);
        s.on.root.localToWorld(b);
        b.y = this.position.y + 0.1;
        s.on.root.worldToLocal(b);
      } else if (!B.footAt?.(i, b)) continue;
      if (!s.out && i === near)
        a.y += (0.1 - a.y) * ease(Math.min(1, t / 0.16)); /* he may have been in the middle of a step: this foot comes down and carries him */
      const o = r.footT[i],
        arch = Math.sin(Math.PI * u);
      o.lerpVectors(a, b, u);
      if (i !== near) {
        r.bend = Math.max(r.bend, 0.62 * arch);
        /* chest down over the tank while the leg goes round */ o.y += Math.max(0, 1.02 - (a.y + b.y) / 2) * arch;
        o.z -= (B.look === 'cargo' ? 0.05 : 0.62) * arch; /* a box stands behind that saddle: the knee goes over it */
      } else o.y += 0.07 * arch;
      s.on.root.localToWorld(o);
      this.root.worldToLocal(o);
      r.footW[i] = s.out ? 1 - ease(Math.max(0, (t - 0.8) / 0.2)) : 1;
      const p = r.palms[i],
        g = ease(Math.min(1, t / 0.45));
      if (s.out) {
        if (B.handAt?.(i, _d)) {
          s.on.root.localToWorld(_d);
          this.root.worldToLocal(p.p.copy(_d));
          p.w = i === near ? 1 - ease(Math.min(1, t / 0.75)) : 1 - g;
        } else p.w = 0;
      } else p.w *= g;
    }
  }

  // ---- damage and combat ----
  private push(from: THREE.Vector3, v: number) {
    const dx = this.p.x - from.x,
      dz = this.p.z - from.z,
      l = Math.hypot(dx, dz) || 1;
    this.kx += (dx / l) * v;
    this.kz += (dz / l) * v;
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
    if (this.state !== 'foot' || this.down > 0 || this.safe > 0 || this.vault) return 'miss';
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
    this.rig?.play('knockdown', { hold: true, fade: 0.12, from: at, speed: 1.15 });
  }
  /** Falls by his own weight: combat/bodies.ts. */ limp: Limp | null = null;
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
  private endAttack() {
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
  get booting() {
    return !!this.atk?.boot;
  }
  /** Pushed: metres a second that die away, and so long he can do nothing. */ shove(x: number, z: number, stun = 0) {
    this.kx += x;
    this.kz += z;
    this.stun = Math.max(this.stun, stun);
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
      if (n.floored || (hostileOnly && !hot)) continue;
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
  /** `boot`: a kick at this man with the gun in his hands. */
  private attack(heavy: boolean, boot: FighterNpc | null = null) {
    const r = this.rig;
    if (!r || this.load) return;
    const B = boot ? Hero.close?.boot(r, boot) : null,
      third = this.combo === 2 && !heavy && !B,
      kick = !!B || (heavy && this.combo % 2 === 0);
    const clip = B ? B.clip : kick ? 'kick' : heavy || third ? 'punch_r' : this.combo % 2 ? 'punch_r' : 'punch_l';
    const big = heavy || third;
    const hit = B?.hit ?? this.times[clip] ?? 0.2,
      off = B?.off ?? standOff(clip);
    const target = boot ?? this.pick(true, 4.5) ?? this.pick(false, 1.7),
      gap = target ? Math.hypot(target.position.x - this.p.x, target.position.z - this.p.z) - off : 0;
    // the blow lands when he is there: a long way makes it later, never the arm shorter. The clip begins just late enough for that; the first tenth of a second of the punches is only the guard.
    const least = kick ? 0.24 : heavy ? 0.2 : third ? 0.16 : 0.13,
      time = Math.max(least, Math.min(0.36, gap / 7)),
      rate = Math.max(kick ? 1.1 : 0.62, Math.min(1.1, hit / time)),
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
      limb: B?.limb ?? (kick ? 'L_Foot' : clip === 'punch_l' ? 'L_Hand' : 'R_Hand'),
      boot: !!B,
      done: false,
      side: clip === 'punch_l' ? 1 : clip === 'punch_r' ? -1 : 0,
      spot: null,
      target,
    };
    r.play(clip, { speed: rate, from, fade: 0.06, fadeOut: 0.2, upper: this.s > 3.2 && !kick });
    if (!B) {
      this.combo = (this.combo + 1) % 3;
      this.comboT = 0.85;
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
    r.jolt.coil = a.side * (a.done ? 0 : left > a.hit * 0.5 ? (a.heavy ? 0.42 : 0.24) : -0.14);
    if (t && !t.floored && !a.done) {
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
    } else this.mx = this.mz = 0;
    if (!a.swung && left < 0.17) {
      a.swung = true;
      this.g.emit('player:swing', { pos: this.position.clone().setY(this.position.y + 1.3) });
    }
    if (!a.done && left <= 0) {
      a.done = true;
      r.tempo(a.clip, 1.35);
      let h: FighterNpc | null = null,
        bd = a.reach;
      for (const n of this.foes()) {
        if (n.floored) continue;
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
      w = a.done ? 1 - (a.t - a.hit) / 0.13 : 1 - (a.hit - a.t) / 0.07;
    if (w <= 0) return;
    const o = r.handT[i];
    if (a.spot) o.copy(a.spot);
    else this.aim(a.target, o);
    const k = o.distanceTo(r.bone(i ? 'R_Hand' : 'L_Hand', _w));
    this.root.worldToLocal(o);
    r.handW[i] = ease(Math.min(1, w)) * Math.max(0, Math.min(1, 2 - k / 0.4));
  }

  // ---- a dodge is one long step: the near foot goes ahead, the other one follows ----
  private hop: { foot: [THREE.Vector3, THREE.Vector3]; lead: number; down: boolean; y: number } | null = null;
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
      !this.load &&
      !this.lift &&
      !this.grab &&
      !this.hang &&
      !this.slide &&
      !this.kneeling &&
      !this.roped &&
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
  private walk(dt: number, tx: number, tz: number, yaw: number, half: number, round: number) {
    const o = this.go;
    if (this.tick !== o.at + 1) {
      o.x = this.mx;
      o.z = this.mz;
      o.ax = o.az = 0;
      o.w = this.yawV;
    }
    o.at = this.tick;
    if (Math.hypot(tx - o.tx, tz - o.tz) > 0.6 || Math.abs(wrap(yaw - o.yaw)) > 0.4) this.rig?.steps?.hurry();
    Object.assign(o, { tx, tz, yaw, half, round });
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
      this.s = this.real = this.air = this.fallV = 0;
      this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z });
      return;
    }
    if (this.roped) {
      this.vy = -1;
      this.s = this.real = this.air = 0;
      this.ground = true;
      this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + this.hh + R, z: this.p.z });
      return;
    }
    this.tick++;
    this.track();
    if (this.vault) {
      this.stepVault(dt);
      return;
    }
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
    }
    const up = this.lift;
    const free = this.state === 'foot' && !this.boarding && !this.busy && this.stun <= 0 && this.down <= 0 && !up;
    const m = free ? this.wish.m : 0;
    let ts = m * this.gait;
    ts *= this.slope > 0 ? 1 - Math.min(0.45, this.slope * 0.6) : 1 + Math.min(0.08, -this.slope * 0.15);
    if (this.wade) ts = Math.min(ts, 1.7);
    ts = Math.min(ts, this.limit);
    const own = !!this.rig?.steps && !this.mount;
    const want = Math.atan2(this.wish.x, this.wish.z),
      y0 = this.yaw;
    if (this.dodge > 0) {
      this.dodge -= dt;
      const v = HOP * Math.max(0, this.dodge / DODGE);
      this.mx = this.dx * v;
      this.mz = this.dz * v;
      this.s = v * 0.5;
    } else if (this.skid.on) {
      const K = this.skid;
      if (!K.step(dt, this.slope, this.real) || this.air > 0.25) this.getOn();
      this.mx = K.x * K.v;
      this.mz = K.z * K.v;
      this.s = K.v;
      this.yaw += wrap(Math.atan2(K.x, K.z) - this.yaw) * (1 - Math.exp(-16 * dt));
    } else if (this.atk) this.s = approach(this.s, 0, 12 * dt);
    else if (up) {
      /* one step up to the thing he lifts, facing it */ const x = up.place.x - this.p.x,
        z = up.place.z - this.p.z,
        d = Math.hypot(x, z) || 1,
        v = up.reaching ? Math.max(-0.8, Math.min(2.4, (d - 0.5) * 7)) : 0;
      if (up.reaching && d > 0.2) this.yaw += wrap(Math.atan2(x, z) - this.yaw) * (1 - Math.exp(-13 * dt));
      this.s = approach(this.s, Math.abs(v), 16 * dt);
      const k = (Math.sign(v) * this.s) / d;
      this.mx = up.reaching ? x * k : 0;
      this.mz = up.reaching ? z * k : 0;
    } else if (free && this.guide && Math.hypot(this.guide.x - this.p.x, this.guide.z - this.p.z) < 0.4) {
      const k = 1 - Math.exp(-12 * dt);
      this.mx += ((this.guide.x - this.p.x) * 4.5 - this.mx) * k;
      this.mz += ((this.guide.z - this.p.z) * 4.5 - this.mz) * k;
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
    if (this.fallYaw !== null) {
      if (this.down > 0 || this.state === 'dead') this.yaw += wrap(this.fallYaw - this.yaw) * (1 - Math.exp(-13 * dt));
      else this.fallYaw = null;
    }
    this.yawV += (wrap(this.yaw - y0) / dt - this.yawV) * 0.18;
    const kd = Math.exp(-(this.ground ? 6.5 : 1.5) * dt);
    this.kx *= kd;
    this.kz *= kd;
    if (this.jumpT >= 0) {
      this.jumpT -= dt;
      if (this.jumpT < 0) {
        this.vy = next.on ? Math.sqrt(2 * GRAV * PACE.jump) + GRAV * 0.5 * dt : 4.75;
        this.ground = false;
        this.air = 0.12;
        this.fallV = 0;
      }
    }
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
    let fall = this.vy;
    this.gn.set(0, 1, 0);
    if (this.ground && this.vy <= 0) {
      const t = this.g.physics.raycast(_w.set(this.p.x, this.p.y + 0.4, this.p.z), DOWN, 0.75, SOLID);
      if (t && t.normal.y > 0.66) {
        this.gn.copy(t.normal);
        const run = Math.hypot(this.mx, this.mz);
        if (run > 0.1) fall = -(this.gn.x * this.mx + this.gn.z * this.mz) / this.gn.y - 0.6;
      }
    }
    {
      /* the ground ends here: the edge of the map stops him like a wall */ const l = Math.hypot(this.mx, this.mz);
      if (l > 0.1 && this.ground && !this.g.physics.raycast(_w.set(this.p.x + (this.mx / l) * 0.8, this.p.y + 1.5, this.p.z + (this.mz / l) * 0.8), DOWN, 600))
        this.mx = this.mz = this.kx = this.kz = 0;
    }
    const v = _v.set((this.mx + this.kx) * dt, fall * dt, (this.mz + this.kz) * dt);
    if (this.owe > 0.001) {
      /* a stair took him ahead of his pace: the next steps are shorter by that much */ const far = Math.hypot(v.x, v.z),
        pay = Math.min(this.owe * (1 - Math.exp(-13 * dt)), far * 0.8);
      if (far > 0.004) {
        v.x *= 1 - pay / far;
        v.z *= 1 - pay / far;
        this.owe -= pay;
      } else this.owe = 0;
    }
    this.kcc.computeColliderMovement(this.col, v, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, SOLID | G.PROP | G.VEHICLE));
    let o = this.kcc.computedMovement();
    if (this.ground && o.x * v.x + o.z * v.z < (v.x * v.x + v.z * v.z) * 0.6) {
      /* the solver loses a step now and then on flat floors: once more without the push down (found by the train thread) */ v.y = 0;
      this.kcc.computeColliderMovement(this.col, v, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, groups(G.PLAYER, SOLID | G.PROP | G.VEHICLE));
      o = this.kcc.computedMovement();
    }
    this.p.x += o.x;
    this.p.y += o.y;
    this.p.z += o.z;
    const wh = Math.hypot(v.x, v.z);
    if (this.ground && wh > 0.004 && this.tick !== this.stepped && o.x * v.x + o.z * v.z < wh * wh * 0.6) this.stepUp(v.x / wh, v.z / wh, wh);
    // held up by an edge without "ground" under the feet: no fall speed builds up, and after a moment it counts as standing
    const down = -o.y / dt,
      block = fall < -0.5 && down < -fall * 0.3;
    if (block && this.vy < -3) {
      this.held += dt;
      this.vy = -3.1;
    } else this.held = 0;
    const hit = this.kcc.computedGrounded() || this.held > 0.15 || (this.ground && block);
    if (this.vy > 0 && o.y < this.vy * dt * 0.4) this.vy = 0;
    if (!this.ground) this.fallV = Math.max(this.fallV, Math.min(-this.vy, down));
    if (hit && this.vy <= 0) {
      if (!this.ground && this.air > 0.1) this.land(this.fallV);
      this.ground = true;
      this.air = 0;
      this.fallV = 0;
    } else {
      this.air += dt;
      if (this.air > 0.1) {
        if (this.ground) this.vy = Math.max(this.vy, -2.2);
        this.ground = false;
      }
    }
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
  /** people he touches now, and the side on which he goes round somebody right in front of him */ private by: FighterNpc[] = [];
  private round = 1;
  private gn = new THREE.Vector3(0, 1, 0);
  private hh = HH;
  private stepped = 0;
  private rise = 0;
  private owe = 0;
  private lead = new THREE.Vector3();
  private footAt = [new THREE.Vector3(), new THREE.Vector3()];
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
  /** Hands, feet or a knee on something, for whoever makes it heard. */
  private touch(kind: 'vault' | 'climb' | 'land' | 'kneel' | 'slide', hard: number) {
    if (next.on) this.g.emit('body:move', { kind, pos: this.position.clone(), surface: this.wade ? 'water' : this.surface(), hard: clamp(hard) });
  }
  private land(v: number) {
    this.g.emit('player:land', { speed: v });
    this.camera.own.land(v);
    this.touch('land', (v - 1.5) / 7);
    const r = this.rig;
    this.knees.land(v);
    if (v > 9.4) this.damage((v - 9.4) * 11);
    if (this.state === 'dead') return;
    if (v > 10.5) {
      this.stun = 0;
      this.down = 0;
      this.knock(_w.copy(this.p).add(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw))), 0.5);
      this.camera.shake(0.8, 0.4);
      return;
    }
    if (v > 6.6) {
      this.stun = 0.38;
      this.s *= 0.3;
      r?.play('land', { fade: 0.05, speed: 1.15 });
      this.camera.shake(0.4, 0.25);
    } else if (this.s < 1) r?.play('land', { fade: 0.06, speed: 1.6, from: 0.05, fadeOut: 0.3 });
    else r?.stop(false, 0.16);
  }
  /** Something in front of him that he can get over or onto. */
  /** What he can climb or step over from p, looking that way, at the speed s. */
  private wall(p: THREE.Vector3, yaw: number, s: number): Edge | null {
    const P = this.g.physics;
    const d = _d.set(Math.sin(yaw), 0, Math.cos(yaw));
    const range = R + 0.45 + s * 0.17;
    let h = null;
    for (const y of [0.42, 0.8]) {
      h = P.raycast(_v.set(p.x, p.y + y, p.z), d, range);
      if (h && Math.abs(h.normal.y) < 0.5 && -(h.normal.x * d.x + h.normal.z * d.z) > 0.55) break;
      h = null;
    }
    if (!h) return null;
    // the top: looked for from just above a low wall first, so that a roof does not hide it; then as high as his hands reach
    const hx = h.point.x,
      hz = h.point.z;
    const down = (k: number, y = 1.7) => P.raycast(_v.set(hx + d.x * k, p.y + y, hz + d.z * k), DOWN, y + 2.8);
    let from = 1.7,
      t = down(0.16);
    if (!t || t.dist < 0.02 || from - t.dist > 1.15) {
      from = REACH + 0.25;
      t = down(0.16, from);
      if (!t || t.dist < 0.2 || t.normal.y < 0.75) return null;
    }
    const ht = from - t.dist,
      top = p.y + ht;
    if (ht < 0.36 || ht > REACH || (from === 1.7 && t.dist < 0.02)) return null;
    if (P.raycast(_v.set(p.x, top + 0.45, p.z), d, h.dist + 1.1)) return null;
    if (P.raycast(_v.set(p.x, p.y + 1, p.z), _w.set(0, 1, 0), Math.max(1.25, ht + 0.7))) return null;
    let thick = 0.16;
    while (thick < 1) {
      const q = down(thick + 0.1, from);
      if (!q || p.y + from - q.dist < top - 0.2) break;
      thick += 0.1;
    }
    const beyond = Math.max(1, thick + 0.5),
      f = down(beyond, from),
      fy = f ? p.y + from - f.dist : -1e9;
    const over = ht <= 1.15 ? !!f && fy < top - 0.3 && fy > p.y - 1.6 : thick < 0.45;
    const b = !over
      ? new THREE.Vector3(hx + d.x * 0.42, top, hz + d.z * 0.42)
      : ht <= 1.15
        ? new THREE.Vector3(hx + d.x * beyond, fy, hz + d.z * beyond)
        : new THREE.Vector3(hx + d.x * (thick + 0.36), Math.max(fy, top - 0.75), hz + d.z * (thick + 0.36));
    if (
      this.g.physics.world.intersectionWithShape(
        { x: b.x, y: b.y + HH + R + 0.1, z: b.z },
        { x: 0, y: 0, z: 0, w: 1 },
        new RAPIER.Capsule(HH * 0.9, R * 0.85),
        undefined,
        groups(0xffff, SOLID),
      )
    )
      return null;
    return { from: p.clone(), to: b, dir: d.clone(), edge: new THREE.Vector3(hx, top, hz), top, thick, over, speed: s };
  }
  private tryVault() {
    const yaw = this.wish.m > 0.2 ? Math.atan2(this.wish.x, this.wish.z) : this.yaw,
      e = this.wall(this.p, yaw, this.s);
    if (!e) return false;
    if (this.hang && this.rig) this.hang.free(this.rig);
    this.endAttack();
    this.vault = this.hang = new Climb(e);
    this.touch(this.vault.high ? 'climb' : 'vault', this.vault.high ? 0.7 : 0.25 + 0.1 * this.s);
    this.after = this.vault.high ? 0 : e.over ? Math.max(this.s > 1 ? 2 : 0, this.s * 0.9) : Math.min(this.s, 1.5);
    this.yaw = yaw;
    return true;
  }
  /** Four jumps at the same place, one soon after the other: perhaps he is shut in, in a yard without a gate or a gap between houses. Then he goes back to where he walked before. */
  private vain = {
    n: 0,
    t: 0,
    p: new THREE.Vector3(),
    /** what the searches from here said: shut in, or a way out. One search alone sees a narrow passage or misses it, as its grid happens to lie. */ shut: 0,
    open: 0,
    again: false,
  };
  private shut: ShutIn | null = null;
  private walked: THREE.Vector3[] = [];
  /** the hand on a door */ private atDoor = new Push();
  private inVain() {
    const o = this.vain,
      t = this.g.time;
    if (t - o.t > 6 || o.p.distanceTo(this.p) > 5) {
      o.n = o.shut = 0;
      o.p.copy(this.p);
    }
    o.t = t;
    if (++o.n < 4 || this.shut || o.again || !this.walked.length) return;
    o.n = o.open = 0;
    this.search();
  }
  private search() {
    this.shut = new ShutIn(this.g.physics, this.p, (p, yaw) => this.wall(p, yaw, 0)?.to ?? null);
  }
  private track() {
    const W = this.walked,
      l = W[W.length - 1];
    if (this.ground && this.tick % 15 === 0 && (!l || l.distanceTo(this.p) > 1.5)) {
      W.push(this.p.clone());
      if (W.length > 60) W.shift();
    }
    if (this.vain.again && this.ground && !this.vault) {
      this.vain.again = false;
      this.search();
    }
    const S = this.shut;
    if (!S) return;
    const r = S.step(25);
    if (r === null) return;
    this.shut = null;
    if (!S.has(this.p, 2)) return;
    const o = this.vain;
    if (r) o.shut++;
    else o.open++;
    if (o.shut < 2) {
      /* two of up to five searches must agree */ o.again = o.open < 4;
      return;
    }
    if (!r) return;
    o.shut = 0;
    let b: THREE.Vector3 | null = null;
    for (let i = W.length - 1; i >= 0 && !b; i--) if (!S.has(W[i], 2)) b = W[i];
    if (!b) return;
    const to = b.clone(),
      ui = this.g.ui;
    void ui.fade(1, 0.3).then(() => {
      if (this.state === 'foot' && S.has(this.p, 2)) this.teleport(to.x, to.z, this.yaw, to.y);
      return ui.fade(0, 0.4);
    });
  }
  /** how fast he goes on after a wall, m/s */ private after = 0;
  private stepVault(dt: number) {
    const v = this.vault!;
    v.t += dt / v.dur;
    v.at(Math.min(1, v.t), this.p);
    this.real = this.after;
    this.body.setNextKinematicTranslation({ x: this.p.x, y: this.p.y + HH + R, z: this.p.z });
    if (v.t < 1) return;
    this.s = this.after;
    this.vy = -1;
    this.air = 0;
    this.vault = null;
    const f = this.g.physics.raycast(_w.set(this.p.x, this.p.y + 0.3, this.p.z), DOWN, 0.6, SOLID);
    this.ground = !!f;
    if (f) {
      this.g.emit('player:land', { speed: 2.5 });
      this.knees.land(v.e.over ? 2.6 : 1.2);
      this.camera.own.land(v.e.over ? 2.6 : 1.2);
      this.touch('land', v.e.over ? 0.2 : 0.05);
    }
  }

  // ---- per frame ----
  private cold = false;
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
    if (this.hurtT > 6 && this.state !== 'dead' && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + 3.2 * dt);
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    if (this.hurtT > 3) this.hits = 0;
    this.stun = Math.max(0, this.stun - dt);
    this.safe = Math.max(0, this.safe - dt);
    if (this.riding || this.limp?.step(dt)) return;
    const free =
        this.state === 'foot' &&
        !this.locked &&
        !this.boarding &&
        !this.grab &&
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
    if (this.riseT > 0 && this.rig) {
      /* one hand pushes him up from the ground */ const o = this.rig.palms[1],
        w = Math.sin(Math.PI * Math.min(1, (0.5 - this.riseT) / 0.5));
      o.p.set(-0.3, 0.05, -0.08);
      o.f.set(-0.5, -0.1, 0.85).normalize();
      o.n.set(0, -1, 0);
      o.dir = 1;
      o.grip = 0.05;
      o.w = w;
      this.rig.bend = Math.max(this.rig.bend, 0.3 * w);
    }
    if (this.sinkT > 0 && (this.sinkT -= dt) <= 0 && this.sitting) void this.rig?.play('sit_ground', { loop: true, fade: 0.55 });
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
      if (this.crouching && this.headroom()) this.crouching = false;
    } else this.resist = 0;
    // gait and stamina
    if (free) {
      if (inp.pressed('AltLeft') || inp.pressed('AltRight')) this.walking = !this.walking;
      if (inp.pressed('KeyC') && !this.load) {
        if (this.skid.on) this.getOn(true);
        else if (this.sprinting && this.canSkid()) this.slideOff();
        else this.crouching = !this.crouching || !this.headroom();
      }
    }
    const run =
      free &&
      !photo &&
      inp.down('ShiftLeft') &&
      m > 0.4 &&
      !this.tired &&
      !this.load &&
      !this.wade &&
      !this.skid.on &&
      (next.on ? !link.gun.still : !this.gun?.aim) &&
      !(this.faces && !(my > 0 && Math.abs(mx) <= my * 1.01));
    if (run && this.crouching && this.headroom()) this.crouching = false;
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
        : this.load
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
    this.sitDown(dt, free, m);
    this.setHeight(this.crouching);
    // jump and vault
    this.jumpBuf -= dt;
    if (free && !photo && inp.pressed('Space')) this.jumpBuf = 0.14;
    if (this.mount) this.jumpBuf = 0;
    if (this.jumpBuf > 0 && !this.vault && !this.busy && this.stun <= 0 && this.jumpT < 0 && this.dodge <= 0 && this.ground && !this.load) {
      this.jumpBuf = 0;
      this.inVain();
      if (!this.tryVault() && !(this.crouching && !this.headroom())) {
        this.skid.end(this.rig, null);
        this.crouching = false;
        this.endAttack();
        this.jumpT = this.s > 2 || next.on ? 0.05 : 0.11;
        this.knees.gather(this.s > 2 ? 1.1 : 2);
        const js = this.rig?.lib.get('jump_start');
        this.rig?.play('jump_start', { fade: 0.11, from: js ? js.dur * (this.s > 2 ? 0.55 : 0.4) : 0, hold: true, speed: 1.1 });
        this.stamina = Math.max(0, this.stamina - 5);
        this.rest = 0;
      }
    }
    if (this.air > 0.32 && !this.vault && !this.busy && !this.rig?.playing('fall')) this.rig?.play('fall', { fade: 0.25, fadeOut: 0.12 });
    if (this.ground && this.jumpT < 0 && this.air === 0 && (this.rig?.playing('fall') || this.rig?.playing('jump_start'))) this.rig?.stop(false, 0.14);
    // fighting
    this.arms?.keys?.(free && !photo);
    this.fight(dt, free && !photo);
    this.stepAttack(dt);
    const al = g.physics.alpha;
    this.position.lerpVectors(this.pp, this.p, al);
    this.rise *= Math.exp(-13 * dt);
    this.position.y -= this.rise;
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
  private headroom() {
    return !this.g.physics.raycast(_v.set(this.p.x, this.p.y + 0.6, this.p.z), _w.set(0, 1, 0), 1.2);
  }
  /** 0..1: crouched behind a low wall he comes up to shoot over it (combat/cover.ts). */ peek = 0;
  /** radians he leans out to the right, from the same */ lean = 0;
  private canSkid() {
    const c = this.rig?.lib.clips.has('slide_in');
    return !!c && this.s > 4.3 && this.ground && !this.vault && !this.wade && !this.mount && !this.busy && this.dodge <= 0 && this.slope < 0.35 && this.stamina > 12;
  }
  private slideOff() {
    this.endAttack();
    this.stamina -= 10;
    this.rest = 0;
    this.crouching = true;
    this.skid.go(this.rig!, this.mx / this.s, this.mz / this.s, this.s);
    this.touch('slide', 0.7);
    if (!next.on) this.g.audio.play('scuff', { pos: this.position, vol: 0.9 });
  }
  /** Out of the slide: on at a run when he is asked to, else he stays low. */
  private getOn(up = this.g.input.down('ShiftLeft') && this.wish.m > 0.4) {
    up &&= this.headroom();
    this.crouching = !up;
    this.skid.end(this.rig, up);
  }
  /** C held while he stands still: he sits down on the ground, and gets up for whatever comes next. */
  private sitDown(dt: number, free: boolean, m: number) {
    const I = this.g.input;
    if (this.rests) {
      if (this.state !== 'foot' || this.sitting !== 'sit_ground') this.rests = false;
      else if (this.stun <= 0 && (Math.hypot(I.move.x, I.move.y) > 0.3 || I.pressed('KeyC') || I.pressed('Space') || I.mouse.rightHit || I.mouse.leftHit)) {
        this.rests = this.crouching = false;
        void this.play(null);
      }
      return;
    }
    const still = free && this.crouching && I.down('KeyC') && m < 0.05 && this.real < 0.3 && this.ground && !this.busy && !this.load && !I.mouse.right && I.use !== 'hands';
    this.sitT = still ? this.sitT + dt : 0;
    if (this.sitT < 0.55) return;
    this.sitT = 0;
    void this.play('sit_ground', { loop: true });
    this.rests = true;
  }
  private setHeight(low: boolean) {
    const h = low ? 0.3 : HH;
    if (h === this.hh) return;
    this.hh = h;
    this.col.setHalfHeight(h);
    this.body.setTranslation({ x: this.p.x, y: this.p.y + h + R, z: this.p.z }, false);
  }
  private fight(dt: number, on: boolean) {
    if (this.gun) {
      this.lock = this.buf = null;
      this.hold = 0;
      this.stance = this.guarding = false;
      this.strafe = this.gun.aim && on && !this.load;
      if (
        on &&
        this.g.input.pressed('KeyQ') &&
        this.stun <= 0 &&
        this.down <= 0 &&
        this.ground &&
        !this.vault &&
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
        !this.vault &&
        !this.busy &&
        !this.load &&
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
    const can = on && armed && !this.vault && this.stun <= 0 && this.down <= 0 && !this.busy && this.ground && this.dodge <= 0 && !this.load && !this.skid.on;
    this.lock = this.pick(true, this.lock ? 7 : 5.5);
    if (m.left) this.hold += dt;
    else this.hold = 0;
    const q = on && inp.down('KeyQ') && !this.load && !this.peaceful;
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
    if (on && !this.peaceful && inp.pressed('KeyQ') && !this.load && !this.skid.on && this.stun <= 0 && this.down <= 0 && this.ground && !this.vault) {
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
    this.guarding = q && !this.atk && this.stun <= 0 && this.down <= 0 && !this.vault;
    if (this.guarding && !g0) {
      this.rig?.play('block', { upper: true, fade: 0.09 });
      this.stance = false;
    } else if (!this.guarding && g0) this.rig?.stop(true, 0.18);
    const near = !!this.lock && this.lock.position.distanceTo(this.p) < 5 && !(this.gait > this.jog);
    this.strafe = (this.guarding || (near && !!this.lock)) && !this.load && !this.crouching;
    const st = near && !this.guarding && !this.atk && !this.busy && this.stun <= 0 && this.ground && !this.crouching;
    if (st && !this.stance) {
      this.rig?.play('punch_l', { upper: true, from: 0, to: 0.02, speed: 0.01, hold: true, fade: 0.25 });
      this.stance = true;
    } else if (!st && this.stance) {
      if (!this.guarding) this.rig?.stop(true, 0.25);
      this.stance = false;
    }
  }
  private change() {
    this.was = this.riding;
    this.skid.on = false;
    this.limp?.end();
    this.limp = null;
    const r = this.rig;
    this.hang = null;
    this.letGo = null;
    if (this.was) {
      this.guide = null;
      this.endAttack();
      r?.stop(undefined, this.slide || this.board ? 0.25 : 0.05);
      this.col.setEnabled(false);
      this.vault = null;
      this.busy = false;
      this.stun = this.down = 0;
      this.crouching = false;
      this.guarding = false;
      this.stance = false;
      if (this.load) this.carry(null);
      const k = this.vehicle!.kind;
      if (!this.board) {
        r?.play((this.vehicle as unknown as { cabin?(): unknown }).cabin?.() || (k !== 'motorbike' && k !== 'zarang') ? 'drive' : 'ride', {
          fade: this.slide ? this.slide.dur * 0.7 : 0.02,
          loop: true,
        });
        const c = (this.vehicle as unknown as { cabin?(): Cabin | null }).cabin?.();
        if (r && c) {
          /* his feet on the floor */ const F = [new THREE.Vector3(), new THREE.Vector3()];
          Board.sitting(r, c, _v, F);
          r.local('Pelvis', _d);
          F.forEach((f, i) => {
            r.footT[i].copy(f).sub(_v).add(_d);
            r.footW[i] = 1;
          });
        }
      }
      this.s = this.real = 0;
      this.seat = this.vehicle!.root.getObjectByName('seat') ?? null;
    } else {
      this.col.setEnabled(true);
      if (!this.board) r?.stop(undefined, this.slide ? this.slide.dur * 0.8 : 0.2);
      if (r) {
        r.handW[0] = r.handW[1] = r.footW[0] = r.footW[1] = 0;
        if (!this.slide?.was) r.palms[0].w = r.palms[1].w = 0;
        r.bend = r.elbows = r.twist = this.reach = r.palms[0].miss = r.palms[1].miss = 0;
      }
      if (this.state === 'dead') {
        this.teleportSoft(_w.copy(this.position).add(_d.set(Math.cos(this.yaw) * 1.7, 0.3, -Math.sin(this.yaw) * 1.7)), this.yaw);
        r?.play('knockdown', { hold: true });
      }
    }
  }
  private seat: THREE.Object3D | null = null;
  /** Puts the hips on the seat and the hands on the wheel. */
  private sit(v: Vehicle, dt: number) {
    const r = this.rig,
      o = this.seat ?? v.root;
    o.getWorldPosition(this.root.position);
    v.root.getWorldQuaternion(this.root.quaternion);
    if (!r) return;
    const hip = r.local('Pelvis', _v);
    const low = v.kind === 'motorbike' || v.kind === 'zarang' || v.kind === 'truck' ? 0 : Math.max(0, r.local('Head', _d).y - hip.y - 0.5);
    /* tall people slide down so the head clears the roof */ const y = (hip.y > 0.05 ? hip.y : 0.5) + low,
      B = v as unknown as Bike;
    if (v.kind === 'motorbike') {
      /* a foot on the ground: the hips slide off to that side */ const f = B.foot ?? 0;
      this.root.position.add(_d.set(0.05 * f, -0.035 * f, 0).applyQuaternion(this.root.quaternion));
    }
    this.root.position.sub(_w.set(hip.x, y - 0.1 + (this.seat ? 0 : -0.55), hip.z).applyQuaternion(this.root.quaternion));
    this.root.updateMatrixWorld();
    const w = (v as unknown as { model?: { wheel?: { pos: THREE.Vector3; axis: THREE.Vector3 } | null } }).model?.wheel,
      bike = v.kind === 'motorbike' || v.kind === 'zarang';
    if (w && !bike)
      (v as unknown as { hold(r: Rig, root: THREE.Object3D, dt: number): void }).hold(r, this.root, dt); /* hands on the wheel: vehicles/cabin.ts */
    else {
      r.handW[0] = r.handW[1] = 0;
      if (bike) this.astride(v, B, r, dt);
    }
  }
  /** Hands round the grips, feet on the pedals or pegs. */
  private reach = 0;
  private lap = false;
  private astride(v: Vehicle, B: Bike, r: Rig, dt: number) {
    const push = B.look === 'bicycle';
    const far = Math.max(r.palms[0].miss, r.palms[1].miss);
    this.reach = Math.max(0, Math.min(0.35, this.reach + (far > 0.02 ? Math.min(2.5, far * 25) : -0.3) * dt));
    /* full lock: he leans after the grip */ r.elbows = push ? 0.75 : 0.9;
    r.twist = (B.steer ?? 0) * (push ? 0.7 : 0.4);
    r.bend = (push ? 0.3 : 0.12) + this.reach;
    for (let i = 0; i < 2; i++) {
      const o = r.palms[i],
        x = i ? -1 : 1;
      if (B.handAt?.(i, _d)) {
        v.root.localToWorld(_d);
        this.root.worldToLocal(o.p.copy(_d));
        if (push) {
          o.f.set(x * 0.3, -0.5, 0.8);
          o.n.set(-x * 0.55, -0.8, -0.3);
        } else {
          o.f.set(x * 0.12, -0.3, 0.94);
          o.n.set(0, -0.95, -0.3);
        }
        B.barTurn?.(o.f);
        B.barTurn?.(o.n);
        o.f.normalize();
        o.w = o.dir = o.grip = 1;
      } else o.w = 0;
      if (B.footAt?.(i, _d)) {
        v.root.localToWorld(_d);
        this.root.worldToLocal(r.footT[i].copy(_d));
        r.footW[i] = 1;
      } else if (!B.cabin?.()) r.footW[i] = 0;
    }
  }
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
    if (this.riding !== this.was) this.change();
    if (v) {
      this.position.copy(v.position);
      this.p.copy(v.position);
      this.pp.copy(v.position);
      this.yaw = v.yaw;
      this.velocity.copy(velOf(v));
      this.sit(v, dt);
    } else {
      if (this.root.parent !== g.scene) g.scene.add(this.root);
      this.root.position.copy(this.position);
      this.root.position.y -= 0.02;
      if (this.trail.lengthSq() > 1e-6) {
        this.root.position.add(this.trail);
        this.trail.multiplyScalar(Math.exp(-7 * dt));
      }
      this.root.rotation.set(0, this.yaw, 0);
      if (this.roped) {
        this.p.copy(this.roped.p);
        this.pp.copy(this.p);
        this.position.copy(this.p);
        this.yaw = this.roped.yaw;
        this.root.position.copy(this.p);
        this.root.quaternion.setFromEuler(_hang.set(-this.roped.lean, this.yaw, 0, 'YXZ'));
      }
    }
    if (this.board && r && dt > 0) this.aboardStep(this.board, dt, r);
    else if (this.slide) this.blend(this.slide, dt);
    this.seenP.copy(this.root.position);
    this.seenQ.copy(this.root.quaternion);
    if (next.on) this.tell(dt);
    if (r && dt > 0) this.animate(dt, r);
    if (r && this.load && !this.lift) r.hold(this.load, this.across ? 0 : 0.02, this.across ? 0.02 : 0.06);
    sb.yaw = v ? v.yaw : this.yaw;
    sb.speed = v ? v.speed : this.real;
    sb.crouch = this.low + 1.15 * ease(this.skid.low);
    sb.aim += ((this.strafe && this.lock ? 1 : 0) - sb.aim) * (1 - Math.exp(-4 * dt));
    sb.vehicle = !!v;
    sb.bike = v?.kind === 'motorbike' || v?.kind === 'zarang';
    {
      const b = (v as unknown as { model?: { box: THREE.Box3 } } | null)?.model?.box;
      sb.top = b ? b.max.y : 0;
      sb.len = b ? b.max.z - b.min.z : 0;
    }
    sb.pos = v ? v.position : this.position;
    sb.far = this.aboard?.far ?? 0;
    if (this.aboard?.speed) sb.speed = this.aboard.speed;
    if (this.roped) {
      /* his middle is out from the wall */ sb.pos = _back.set(-Math.sin(this.yaw) * 0.7, -0.6, -Math.cos(this.yaw) * 0.7).add(this.position);
      sb.far = 1.9;
    }
    if (r) {
      r.bone('Head', sb.head);
    }
    sb.eyeYaw = this.camera.yaw;
    if (dt > 0 || this.camera.mode === 'cinematic') this.camera.update(dt, sb);
    const lap = !!v && !sb.bike && this.camera.view === 2 && this.camera.mode === 'follow';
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
      v = this.vault,
      down = this.ground && !v;
    this.stood = down ? this.stood + dt : 0;
    /* the last bit of a fall, still in the picture, is no step down */ const on = down && this.stood > 0.04;
    o.pos.copy(this.position);
    o.v.copy(this.velocity);
    o.speed = this.real;
    o.sprint = this.sprinting && this.real > this.jog - 0.6;
    o.low = this.low;
    o.slide = this.skid.low;
    o.bow = this.rig?.kneel ?? 0;
    o.ground = on;
    o.air = on ? 0 : this.air;
    o.climb = v ? clamp(v.t) : -1;
    o.gone = this.state === 'dead' || this.down > 0 || !!this.limp || !!this.grab || !!this.roped;
    const t = on ? null : this.g.physics.raycast(_v.set(o.pos.x, o.pos.y + 0.4, o.pos.z), DOWN, 8, SOLID);
    o.floor = t ? Math.min(o.pos.y, t.point.y) : on ? o.pos.y : o.pos.y - 8;
  }
  /** Crouched and still he goes down on one knee behind his wall, as the soldiers do; to aim or to go on he comes up. */
  private stoop(dt: number, r: Rig, down: boolean) {
    const on = next.on && down && this.ground && !this.vault && this.real < 0.3 && this.wish.m < 0.05 && this.stun <= 0 && this.ready && !this.mount,
      was = this.bowT;
    if (!on && !was) return;
    this.bowT = clamp(was + (on ? dt / 0.42 : -dt / (this.wish.m > 0.05 ? 0.2 : 0.3)));
    this.bow = ease(this.bowT);
    r.kneel = this.bow;
    if (on && was < 0.75 && this.bowT >= 0.75) this.touch('kneel', 0.3);
  }
  /** On a rope or a wall: something else moves him. `lean` is how far he lies back from his feet. */ roped: {
    p: THREE.Vector3;
    yaw: number;
    lean: number;
  } | null = null;
  /** Activities steer the hands and back just before the pose is built, and place what is held just after. */
  pose: ((r: Rig, dt: number) => void) | null = null;
  posed: ((r: Rig) => void) | null = null;
  /** The guns in his hands, after anything else that poses him: combat/shooter.ts. */ arms: { /** what is in his hands */ now?: unknown; keys?(on: boolean): void; pose(r: Rig, dt: number): void; posed(r: Rig): void } | null =
    null;
  private animate(dt: number, r: Rig) {
    const g = this.g,
      e = (k: number) => 1 - Math.exp(-k * dt);
    const down = this.crouching && !(this.peek > 0.4 && this.headroom());
    this.low += ((down ? 1 : 0) - this.low) * e(this.peek > 0.4 ? 14 : 9);
    r.crouch = r.steps?.duck(down && !this.riding && !this.mount) && !this.mount ? 0 : this.low;
    if (this.lift) r.carry = this.lift.held;
    else r.carry += ((this.load ? 1 : 0) - r.carry) * e(9);
    this.knees.step(dt);
    r.squat = this.riding || this.busy || this.skid.on ? 0 : this.knees.x + (r.crouch < this.low ? 0.13 * this.low : 0);
    {
      this.stoop(dt, r, down);
      const act =
        (this.busy && !(this.sitting && this.sinkT <= 0)) ||
        this.riseT > 0 ||
        !!this.vault ||
        !!this.hang ||
        !this.ground ||
        !!this.lift ||
        !!this.letGo ||
        this.boarding ||
        !!this.grab ||
        this.kneeling ||
        !!this.slide ||
        this.stun > 0 ||
        this.down > 0 ||
        this.dodge > 0 ||
        this.skid.on ||
        !!this.atk;
      r.busy += ((act ? 1 : 0) - r.busy) * e(act ? 14 : 5);
    }
    r.heading = (this.riding && !this.boarding) || this.mount || this.roped ? null : this.yaw;
    this.skid.show(dt, r);
    r.tilt += (this.lean - r.tilt) * e(30);
    r.loose = !this.ground || this.busy || this.skid.on || this.dodge > 0 || !!this.hang || !!this.slide;
    if (this.riding) {
      r.stance = 0;
      r.speed = 0;
      r.ikOn = 0;
      r.legYaw = 0;
      r.crouch = 0;
      r.roll *= 1 - e(8);
      r.pitch *= 1 - e(8);
    } else {
      r.stance = !this.arms?.now || !this.ground || this.load ? 0 : this.gun?.aim && this.strafe ? 1 : 0.5;
      const v = this.vault || this.hop || this.stun > 0 || this.down > 0 ? 0 : this.ground ? this.real : this.real * 0.25;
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
      r.roll += (Math.max(-0.24, Math.min(0.24, -this.yawV * f * 0.085)) * T - r.roll) * e(7);
      const acc = this.wish.m * this.gait - this.s;
      r.pitch +=
        ((this.skid.on
          ? -Math.atan(this.slope) /* he lies along the ground */
          : this.strafe || this.atk
          ? 0
          : (r.carry > 0.5 ? -0.05 : 0) /* against the weight in his arms */ +
            T * Math.max(-0.09, Math.min(0.1, acc * 0.022)) +
            Math.max(-0.03, Math.min(0.09, this.slope * 0.13)) * Math.min(1, this.real)) -
          r.pitch) *
        e(6);
      const seatish =
        this.busy || this.skid.on || r.playing('fall') || r.playing('jump_start') || !!this.hang || !!this.slide || this.boarding || !!this.grab || r.kneel > 0.05;
      const ik = this.ground && !seatish && !this.roped ? 1 - 0.35 * f : 0;
      r.ikOn += (ik - r.ikOn) * e(12);
      if (r.ikOn > 0.02) {
        const s = Math.sin(this.yaw),
          c = Math.cos(this.yaw);
        for (let i = 0; i < 2; i++) {
          r.bone(i ? 'R_Foot' : 'L_Foot', _v);
          const was = this.footAt[i],
            fx = dt > 0 ? (_v.x - was.x) / dt : 0,
            fz = dt > 0 ? (_v.z - was.z) / dt : 0,
            fv = Math.hypot(fx, fz);
          was.copy(_v);
          _v.y = this.root.position.y + 0.65;
          const h = g.physics.raycast(_v, DOWN, 1.25, SOLID);
          if (h && h.normal.y > 0.5) {
            let y = h.point.y;
            r.footN[i].set(h.normal.x * c - h.normal.z * s, h.normal.y, h.normal.x * s + h.normal.z * c);
            if (fv > 0.8 && fv < 12) {
              /* a foot on its way sees the stair it is about to reach */ const k = Math.min(0.09, 0.3 / fv);
              _v.x += fx * k;
              _v.z += fz * k;
              const a = g.physics.raycast(_v, DOWN, 1.25, SOLID);
              if (a && a.normal.y > 0.5 && a.point.y > y + 0.03) y = a.point.y;
            }
            r.footY[i] = Math.max(-0.4, Math.min(0.4, y - this.root.position.y));
          } else {
            r.footY[i] = 0;
            r.footN[i].set(0, 1, 0);
          }
        }
      }
      const h = this.guide?.hand;
      if (h) {
        this.gripOn = h;
        this.gripI = this.guide!.side;
      }
      this.grip += ((h ? 1 : 0) - this.grip) * e(16);
      if (this.grip > 0.03 && this.gripOn && !this.board) openDoor(this.gripOn, this.gripI ? -1 : 1, r, this.root, this.grip);
      else {
        if (this.gripOn) {
          if (!this.board) r.palms[this.gripI].w = r.palms[this.gripI].dir = 0;
          this.gripOn = null;
        }
        this.fist(r);
      }
      r.fight += (((this.strafe && !this.gun) || this.atk || (this.stun > 0 && !!this.lock) ? 1 : 0) - r.fight) * e(9);
      this.hopStep(r, dt);
      // coming down from a jump, both feet reach for the ground before it is there
      let near = 0;
      if (!this.ground && this.vy < 0 && this.s < 2 && !this.hang && !this.busy) {
        const h = g.physics.raycast(_v.copy(this.root.position).setY(this.root.position.y + 0.3), DOWN, 1.1, SOLID);
        if (h) near = 1 - Math.min(1, Math.max(0, (h.dist - 0.35) / 0.6));
      }
      this.feel += (near - this.feel) * e(near > this.feel ? 14 : 9);
      if (this.feel > 0.01 && !this.hop && !this.hang) {
        this.felt = true;
        for (let i = 0; i < 2; i++) {
          r.footT[i].set(i ? -0.1 : 0.1, r.lib.ankle * r.bs + 0.02, i ? -0.03 : 0.07);
          r.footW[i] = this.feel;
        }
      } else if (this.felt) {
        this.felt = false;
        if (!this.hop && !this.hang) r.footW[0] = r.footW[1] = 0;
      }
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
        this.ready &&
        this.ground &&
        !this.letGo &&
        (!this.pose || this.pose === this.daily) &&
        this.grip < 0.03 &&
        this.dodge <= 0 &&
        !this.mount &&
        cam.mode !== 'photo';
      s.strain = this.atk || this.vault || this.hang || this.lift ? 1 : 0;
      s.reach = this.riding ? 0.8 : 1.15 - Math.min(0.5, this.real * 0.08);
      s.voice = this.voice;
      m.step(dt, r, this.position, cam);
    }
    const cam = this.camera;
    if (this.kneeling) {
      r.kneel = Math.max(0, Math.min(1, r.kneel + (this.knee && this.state === 'foot' ? dt : -dt) / 0.8));
      if (this.kneeDone && r.kneel === (this.knee ? 1 : 0)) {
        this.kneeDone();
        this.kneeDone = null;
      }
    }
    if (this.grab) this.grabStep(dt, r);
    if (cam.mode === 'photo' && !r.playing('photo')) {
      r.play('photo', { upper: true });
    } else if (cam.mode !== 'photo' && r.playing('photo') && !this.busy) r.stop(true, 0.2);
    this.pose?.(r, dt);
    if (next.on && !this.riding) this.camera.sight(dt);
    this.arms?.pose(r, dt);
    this.mind?.hands(r);
    if (this.hang && !this.riding && !this.hang.pose(r, this.root, this.hang.t, dt)) this.hang = null;
    const up = this.lift;
    if (up) up.before(r, this.root, dt);
    else if (this.letGo && (this.state !== 'foot' || this.load || !this.letGo.before(r, this.root, dt))) {
      this.letGo = null;
      r.palms[0].w = r.palms[1].w = 0;
    }
    if (!this.riding) {
      const at =
        !up && !this.letGo && !this.load && !this.hang && !this.busy && this.ground && !this.atk
          ? ((g.world as unknown as { leaves?: { near(x: number, z: number): Leaf | null } }).leaves?.near(this.p.x, this.p.z) ?? null)
          : null;
      this.atDoor.pose(r, this.root, at && Math.abs(at.hy - 1 - this.p.y) < 1 ? at : null, this.velocity.x, this.velocity.z, dt);
    }
    const B = this.board;
    if (B) {
      const v = this.boardOn as unknown as { model?: { wheel?: unknown } };
      B.pose(this.root, r, !!v.model?.wheel && (!B.out || B.t < B.dur * 0.5));
      if (B.done) this.unboard();
    }
    r.update(dt);
    this.posed?.(r);
    this.arms?.posed(r);
    if (up) {
      up.after(r, this.root, this.across ? 0 : 0.02, this.across ? 0.02 : 0.06);
      if (up.done) {
        this.lift = null;
        r.palms[0].w = r.palms[1].w = 0;
      }
    }
  }
}

export function create(g: Game): System {
  const h = new Hero(g);
  g.player = h;
  return { name: 'player', init: () => h.init(), fixed: (dt) => h.fixed(dt), update: (dt) => h.update(dt), late: (dt) => h.late(dt) };
}
