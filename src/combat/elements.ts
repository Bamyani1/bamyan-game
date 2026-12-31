import * as THREE from 'three';
import { G, SOLID } from '../core/physics';
import type { Game, V3, Vehicle } from '../core/types';
import type { Fighter } from './types';
/**
 * Light, shade and wind, the same for the player, his friends and every enemy, wherever they are:
 * how well somebody can be seen (`lit`), whom the low sun blinds (`glare`), how far one sees through dust and fog (`far`), and what the wind does to steps and to a scent.
 * Whatever shines tells the world (`world.shines`): street lamps, fires, searchlights. A mission changes a number here instead of making a rule of its own.
 */
type P2 = { x: number; z: number };
const { min, max, hypot, sqrt, PI } = Math,
  V = () => new THREE.Vector3(),
  soft = (x: number, a: number, b: number) => {
    const k = max(0, min(1, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  },
  mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The sun is down below this. */ export const LOW = 0.06;
/** Light on somebody by day: in the shade, and under a grey sky; by night: without a moon, and what a high moon adds. */ export const SHADE = 0.78,
  GREY = 0.85,
  NIGHT = 0.2,
  MOON = 0.04;
const EVERY = 0.3,
  /** seconds a shot shows who has fired, and until that is gone */ FLASH = 0.5,
  FADES = 1.5,
  BEAM = 35,
  WALLS = SOLID | G.VEHICLE | G.PROP,
  a = V(),
  b = V(),
  c = V(),
  d = V();
/** Whoever has eyes: a fighter, or a soldier of a patrol. */
export type Body = Pick<Fighter, 'position' | 'eyes' | 'chest' | 'own'>;
interface Known {
  t: number;
  lit: number;
  sun: boolean;
}
/** Light inside a cone, 0..1: full in its middle half, gone a little outside its edge. */
export function shone(p: P2, lens: P2, yaw: number, half: number, far: number) {
  const x = p.x - lens.x,
    z = p.z - lens.z,
    l = hypot(x, z),
    w = Math.atan2(x, z) - yaw,
    off = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) / half;
  return l > far ? 0 : max(0, min(1, (1.25 - off) / 0.75)) * min(1, (1 - l / far) * 3);
}
export class Elements {
  /** What a mission says of the light where no lamp shines, 0..1, for everybody; null: as the sky is. */ ambient: (() => number | null) | null = null;
  /** The wind of a mission with gusts of its own, 0 still .. 1 storm; null: as the weather is. */ gust: (() => number) | null = null;
  /** Shade that the physics does not know: cloth roofs. true: no sun at this point. */ readonly roofs = new Set<(p: V3) => boolean>();
  private known = new WeakMap<Body, Known>();
  private shots = new WeakMap<Fighter, number>();
  private cloth: number[] = [];
  private clothT = -9;
  constructor(private g: Game) {}
  clear() {
    this.ambient = this.gust = null;
    this.known = new WeakMap();
  }

  // ---- light ----
  /** 0..1: how well he can be seen where he is. `own`: the light he carries himself. Asked anew three times a second. */
  lit(f: Fighter, own = 0) {
    const shot = this.g.time - (this.shots.get(f) ?? -99),
      flash = shot < 0 || shot > FLASH + FADES ? 0 : 1 - soft(shot, FLASH, FLASH + FADES);
    return max(this.look(f).lit, own, flash);
  }
  /** The flash of his gun has shown him. */
  shot(f: Fighter) {
    this.shots.set(f, this.g.time);
  }
  private look(f: Body) {
    const now = this.g.time;
    let k = this.known.get(f);
    if (k && now >= k.t - 1 && now < k.t) return k;
    if (!k) this.known.set(f, (k = { t: 0, lit: 1, sun: false }));
    k.t = now + EVERY * (0.8 + 0.4 * Math.random());
    f.chest(a);
    k.sun = this.direct > 0.05 && this.sunny(a) && this.sunny(f.eyes(b));
    k.lit = this.at(f.position, a, k.sun, f.own);
    return k;
  }
  /** Rain, dust, snow or a closed cloud before the sun, 0..1. */
  private get grey() {
    const n = this.g.sky.air.now;
    return max(soft(n.cover, 0.7, 0.95), min(1, max(n.storm, n.sand, n.snow, n.fog)));
  }
  /** How much of the light comes straight from the sun, 0..1. */
  private get direct() {
    return soft(this.g.sky.sunDir.y, LOW - 0.02, 0.15) * (1 - this.grey);
  }
  private sky(sun: boolean) {
    const s = this.g.sky,
      day = soft(s.sunDir.y, -0.1, 0.05),
      moon = (s.mat.uniforms.moon.value as V3).y;
    return mix(NIGHT + MOON * soft(moon, 0, 0.5) * (1 - this.grey), mix(GREY, sun ? 1 : SHADE, this.direct), day);
  }
  /** Feet and chest of somebody: the sky or what the mission says, then every lamp that reaches him. */
  private at(p: V3, chest: V3, sun: boolean, own?: Fighter['own']) {
    const g = this.g,
      set = this.ambient?.() ?? null;
    let k = set ?? (this.roomy(p) ? 1 : this.sky(sun));
    const reach = (l: number, from: V3) => {
      if (l <= k + 0.02) return;
      const far = d.subVectors(chest, from).length();
      if (far < 0.6 || !g.physics.raycast(from, d.divideScalar(far), far - 0.3, SOLID)) k = min(1, l);
    };
    for (const f of g.world.shines) reach(f(p, c), c);
    if (g.sky.night > 0.05 || this.grey > 0.5)
      for (const v of g.vehicles.list as (Vehicle & { lights?: boolean })[]) {
        if (!v.lights) continue;
        if (own && v.body === own) {
          k = max(k, 0.85);
          continue;
        }
        const s = Math.sin(v.yaw),
          q = Math.cos(v.yaw),
          l = shone(p, v.position, v.yaw, 0.45, BEAM);
        if (l > 0) reach(l, c.set(v.position.x + s * 3.4, v.position.y + 0.9, v.position.z + q * 3.4));
      }
    return k;
  }
  /** Under the ground, or by night in a room of the town with its lamp on: there the sky says nothing. */
  private roomy(p: V3) {
    const w = this.g.world;
    if (p.y < w.heightAt(p.x, p.z) - 1.2) return true;
    if (w.blackout || this.g.sky.power < 0.5) return false;
    for (const h of w.halls ?? []) {
      const x = p.x - h.x,
        z = p.z - h.z;
      if (Math.abs(x * h.ax + z * h.az) < h.w / 2 && Math.abs(z * h.ax - x * h.az) < h.d / 2 && Math.abs(p.y - h.y) < 1.5) return true;
    }
    return false;
  }
  /** Does the sun reach this point? */
  sunny(p: V3) {
    if (this.g.sky.sunDir.y < LOW) return false;
    for (const f of this.roofs) if (f(p)) return false;
    return this.open(p);
  }
  /** The same without the roofs of a mission: hills, houses, walls, carts and cars, and roughly the awnings of the town. */
  open(p: V3, awnings = true) {
    const g = this.g,
      s = g.sky.sunDir;
    if (awnings) {
      if (Math.abs(g.time - this.clothT) > 1.5) this.hang();
      for (let l = this.cloth, i = 0; i < l.length; i += 4) {
        const t = (l[i + 1] - p.y) / s.y;
        if (t > 0.25 && hypot(p.x + s.x * t - l[i], p.z + s.z * t - l[i + 2]) < l[i + 3]) return false;
      }
    }
    return !g.physics.raycast(p, s, 170, WALLS);
  }
  /** x, y, z, radius of the town's loose cloth near the player. */
  private hang() {
    const P = this.g.camera.position,
      l = this.cloth;
    this.clothT = this.g.time;
    l.length = 0;
    for (const q of this.g.world.cloth.values())
      for (let i = 0; i < q.length; i += 4)
        if (q[i + 3] > 1.2 && hypot(q[i] - P.x, q[i + 2] - P.z) < 150) l.push(q[i], q[i + 1], q[i + 2], min(2.5, sqrt(q[i + 3] / PI) * 1.12));
  }
  /** 0..1: how much a low sun in his eyes takes from him while he looks at that place. In the shade he sees well. */
  glare(f: Body, to: P2) {
    const s = this.g.sky.sunDir;
    if (s.y < LOW || s.y > 0.45 || this.grey > 0.6) return 0;
    const p = f.position,
      x = to.x - p.x,
      z = to.z - p.z,
      l = hypot(x, z) * hypot(s.x, s.z);
    if (l < 1.5) return 0;
    const k = soft((x * s.x + z * s.z) / l, 0.9, 0.98) * (1 - soft(s.y, 0.25, 0.45)) * (1 - this.grey);
    return k > 0.02 && this.look(f).sun ? k : 0;
  }
  /** Metres one sees through what is in the air. */
  get far() {
    const f = this.g.engine.scene.fog as THREE.FogExp2 | null;
    return f?.density ? 2.2 / f.density : 1e9;
  }

  // ---- wind ----
  private get blows() {
    return this.gust ? this.gust() : this.g.sky.wind;
  }
  /** 0..1: how much of a step the wind can swallow; a calm or fair day leaves everything as it is. */
  get wind() {
    return soft(this.blows, 0.3, 0.9);
  }
  /** Where it blows to, length 1. */
  get way(): THREE.Vector2 {
    return this.dir.copy(this.g.engine.uniforms.gWind.value as THREE.Vector2).normalize();
  }
  private dir = new THREE.Vector2();
  /** -1 against the wind .. 1 with it. */
  private along(from: P2, to: P2) {
    const x = to.x - from.x,
      z = to.z - from.z,
      l = hypot(x, z),
      w = this.way;
    return l < 0.1 ? 0 : (x * w.x + z * w.y) / l;
  }
  /** × the metres at which somebody at `to` hears a step or a stone at `from`: half in a strong wind, more of it down the wind, less against it. */
  hush(from: P2, to: P2) {
    const w = this.wind;
    return w ? 1 - w * (0.5 - 0.25 * this.along(from, to)) : 1;
  }
  /** × the metres at which a nose at `to` finds somebody at `from`. */
  scent(from: P2, to: P2) {
    return 1 + 0.35 * soft(this.blows, 0.05, 0.35) * this.along(from, to);
  }
}
const running = new WeakMap<Game, Elements>();
export const elements = (g: Game): Elements => {
  let e = running.get(g);
  if (!e) running.set(g, (e = new Elements(g)));
  return e;
};
