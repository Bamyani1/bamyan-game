/** A city of tiles at night (City.night): a light for every house and lamp of the whole city, seen from afar in one draw call, and eight real lights, as in Bamyan's bazaar, that hang at the lamps and open shops nearest to the player. Nothing here throws a shadow. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { here } from '../../city';
import { takenIn } from '../town/material';
import { BED, BULB, closes, cool, evening, goodsNo, groupOf, GROUPS, lampShine, LED, packed, packs, shopSeed, TUBE } from '../town/lamps';
import { hoursOf } from '../town/hours';
import type { ShopAt } from '../town/rooms/plan';
import { middleOf, tileAt, tileKey, type ValleyJson } from './format';
import { HEAD, lampLine } from './lampline';
import { lightHeight, type Light } from './light';
import type { Village } from './village';
/** share of the houses with a light in the evening: a guess, photos of Kabul's hills show one at nearly every house */ const LIT = 0.8,
  /** lights that burn all night, over a door or a yard */ ALL = 0.12,
  /** tiles the shader can tell apart */ MOST = 128,
  /** added to the kind: a lamp over a door, to be seen from near too */ DOOR = 4;
const rnd = (a: number, b: number) => {
  const s = Math.sin(a * 91.7 + b * 47.3) * 43758.5453;
  return s - Math.floor(s);
};
/** Lights of houses stand before a wall, on a slope the one that looks downhill. a: strength, hour of going out, kind, tile (255: a house). */
function farLights(L: Light, J: ValleyJson) {
  const T = [...L.tiles.values()],
    no = new Map(T.map((t, n) => [tileKey(t.i, t.k), n])),
    p: number[] = [],
    a: number[] = [];
  let h = 0;
  for (const t of T) {
    const H = t.houses,
      X = middleOf(t.i),
      Z = middleOf(t.k);
    for (let e = 0; e < H.length; e += 7, h++) {
      if (rnd(h, 1) > LIT) continue;
      const x = X + H[e] / 16,
        z = Z + H[e + 1] / 16,
        half = [H[e + 2] / 16, H[e + 3] / 16],
        th = (H[e + 4] / 1e4) * Math.PI * 2,
        y = t.base + H[e + 5] / 16,
        up = H[e + 6] / 16,
        at = (dx: number, dz: number) => lightHeight(L, x + dx, z + dz) ?? y,
        gx = at(-16, 0) - at(16, 0),
        gz = at(0, -16) - at(0, 16),
        steep = Math.hypot(gx, gz) > 2.5,
        n = up > 7.4 ? 3 : 1;
      for (let q = 0; q < n; q++) {
        /* the wall: 0 and 2 along its length, 1 and 3 across */ let w = Math.floor(rnd(h, 2 + q) * 4);
        const way = (w: number) => th + (w * Math.PI) / 2;
        if (steep && !q) for (let i = 0, best = -1e9; i < 4; i++) {
          const d = Math.cos(way(i)) * gx + Math.sin(way(i)) * gz;
          if (d > best) (best = d), (w = i);
        }
        const r = half[w & 1] + 0.7,
          s = (rnd(h, 6 + q) - 0.5) * half[1 - (w & 1)],
          c = Math.cos(way(w)),
          d = Math.sin(way(w)),
          roof = rnd(h, 9 + q) < 0.25,
          b = roof ? up + 0.4 : up > 7.4 ? 2 + rnd(h, 12 + q) * (up - 3) : Math.max(1.8, up * 0.6);
        p.push(x + c * r - d * s, y + b, z + d * r + c * s);
        const k = rnd(h, 15 + q);
        const door = !q && !roof && up <= 7.4 && rnd(h, 27) < 0.6;
        a.push(110 + 145 * rnd(h, 18 + q), (roof && rnd(h, 21) < ALL * 4) || (door && rnd(h, 21) < ALL) ? 255 : 250 * rnd(h, 24 + q), (k < 0.5 ? 0 : k < 0.9 ? 1 : 2) + (door ? DOOR : 0), 255);
      }
    }
  }
  for (const r of J.roads)
    for (const s of lampLine(r)) {
      const y = lightHeight(L, s.x, s.z),
        n = no.get(tileKey(tileAt(s.x), tileAt(s.z)));
      if (y === null || n === undefined) continue;
      p.push(s.x, y + HEAD, s.z);
      a.push(235, 255, 3, n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aL', new THREE.BufferAttribute(new Uint8Array(a), 4));
  return { g, tiles: T };
}
function farMaterial(own: { value: number[] }) {
  const m = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.customProgramCacheKey = () => 'citynight';
  m.onBeforeCompile = (s) => {
    s.uniforms.uOwn = own;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aL; varying vec3 vN; uniform float gNight,gHour,gTime,uOwn[${MOST}];`)
      .replace(
        'gl_PointSize = size;',
        /* glsl */ `float dd=-mvPosition.z, w=aL.x/255., door=step(3.5,aL.z), kind=aL.z-4.*door, lamp=step(2.5,kind); gl_PointSize=clamp(1500./dd,1.7,6.)*(.7+w*.5);
        float on=aL.y>254.5?1.:smoothstep(0.,.05,${BED[0]}.+${BED[1]}*aL.y/250.-gHour); if(aL.w<254.5) on*=1.-uOwn[int(aL.w+.5)];
        /* near by the windows and lamps themselves are to be seen; far away the air takes some, and makes them tremble; beyond 2.6 km they stand so close together, seen from a plane, that they would add up to a white band */ on*=w*smoothstep(.1,.8,gNight)*(lamp>.5?1.:mix(smoothstep(160.,420.,dd),1.,door))*clamp(1400./dd,.3,1.)*min(1.,pow(2600./dd,2.7))*(1.-.22*smoothstep(900.,2500.,dd)*(.5+.5*sin(gTime*(2.5+3.*fract(aL.y*.37))+aL.x+aL.y)));
        vN=(kind<.5?vec3(.86,.95,1.1):kind<1.5?vec3(1.15,.74,.4):kind<2.5?vec3(.75,1.05,.85):vec3(1.05,1.05,1.05))*on*2.2; if(on<.004) gl_Position=vec4(2.,2.,2.,1.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vN;')
      .replace('#include <color_fragment>', 'diffuseColor=vec4(vN,smoothstep(1.,.2,length(gl_PointCoord-.5)*2.));');
  };
  return m;
}
const square = (x: number, z: number) => Math.floor(x / 64) * 4096 + Math.floor(z / 64);
/** What can have one of the real lights: where it hangs and its colour. */
interface Lamp {
  x: number;
  y: number;
  z: number;
  c: number;
  /** over the door of a house: the only light in its lane, so it reaches further */ door?: boolean;
}
/** lights 0 to 3 are for shops, 4 to 7 for the street: strength, reach, fall-off */ const KINDS = [
  [22, 13, 1.7],
  [62, 30, 1.6],
] as const;
export class CityNight {
  private far: THREE.Points;
  private own = { value: new Array<number>(MOST).fill(0) };
  private order: { i: number; k: number }[];
  private lights: THREE.PointLight[] = [];
  private has: (Lamp | null)[] = new Array<Lamp | null>(8).fill(null);
  private picks: Lamp[][] = [[], []];
  /** open shops near the player, for whoever asks how well somebody is seen */ private near = new Float32Array(0);
  private shops = new Map<number, { u: ShopAt; off: number; l: Lamp }[]>();
  /** sellers' tables: their bulbs, by list */ private tables = new Map<Float32Array, Lamp[]>();
  /** groups of sellers whose goods are packed up */ private gone = new Array<boolean>(GROUPS).fill(false);
  /** lamps over the doors of houses, by squares of 64 m */ private doors = new Map<number, { l: Lamp; off: number }[]>();
  private hour = -1;
  private t = 1;
  private look = new THREE.Vector3();
  constructor(
    private g: Game,
    L: Light,
    J: ValleyJson,
    private v: Village,
  ) {
    const { g: q, tiles } = farLights(L, J);
    this.order = tiles;
    const P = q.attributes.position.array,
      A = q.attributes.aL.array;
    for (let n = 0; n < A.length / 4; n++)
      if (A[n * 4 + 2] >= DOOR) {
        const key = square(P[n * 3], P[n * 3 + 2]),
          off = A[n * 4 + 1] > 254 ? 99 : BED[0] + (BED[1] * A[n * 4 + 1]) / 250 + 1;
        if (!this.doors.has(key)) this.doors.set(key, []);
        this.doors.get(key)!.push({ l: { x: P[n * 3], y: P[n * 3 + 1], z: P[n * 3 + 2], c: A[n * 4 + 2] === DOOR ? TUBE : BULB, door: true }, off });
      }
    if (tiles.length > MOST) console.error('night: more tiles than the far lights can tell apart');
    this.far = new THREE.Points(q, farMaterial(this.own));
    this.far.name = 'citynight';
    this.far.renderOrder = 3;
    this.far.frustumCulled = this.far.matrixAutoUpdate = false;
    g.scene.add(this.far);
    g.engine.adopt(this.far);
    for (let i = 0; i < 8; i++) {
      const [, reach, decay] = KINDS[i >> 2],
        l = new THREE.PointLight(BULB, 0, reach, decay);
      l.position.set(0, -500, 0);
      this.lights.push(l);
      g.scene.add(l);
    }
    g.world.live.on('shops', (l, key, on) => {
      if (!on) return void this.shops.delete(key);
      this.shops.set(
        key,
        l.flatMap((u) => {
          if (u.roofed) return [];
          const s = shopSeed(hoursOf(u)[1], u.s);
          return [{ u, off: closes(s), l: { x: u.x + u.ax * u.w * 0.5 - u.az * 1.1, y: u.fy + 2.45, z: u.z + u.az * u.w * 0.5 + u.ax * 1.1, c: cool(s) ? TUBE : BULB } }];
        }),
      );
    });
    g.world.shines.add((p, from) => {
      const n = g.world.blackout ? 0 : g.engine.uniforms.gNight.value;
      return n > 0.05 ? n * lampShine(this.near, p, from, 9) : 0;
    });
  }
  update(dt: number) {
    const g = this.g,
      w = g.world,
      n = w.blackout ? 0 : g.engine.uniforms.gNight.value,
      on = n > 0.05;
    this.far.visible = on;
    if ((this.tp -= dt) < 0) this.pack();
    /* dusty air over a city throws some of its light back; less of it on the hills above */ g.sky.urban = w.blackout ? 0 : (here.night ?? 0) * (0.45 + 0.55 * g.sky.town);
    if (on && (this.t += dt) > 0.25) {
      this.t = 0;
      this.order.forEach((o, i) => (this.own.value[i] = this.v.litAt(o.i, o.k) ? 1 : 0));
      this.pick();
    }
    this.lights.forEach((l, i) => {
      const full = KINDS[i >> 2][0],
        L = this.picks[i >> 2],
        a = this.has[i];
      /* a light goes out where it is, then moves on and comes up at the next lamp */ if (a && !L.includes(a)) this.has[i] = null;
      if (!this.has[i] && l.intensity <= 0 && on) {
        const q = L.find((q) => !this.has.includes(q));
        if (q) {
          this.has[i] = q;
          l.position.set(q.x, q.y, q.z);
          l.color.setHex(q.c);
          l.distance = q.door ? 28 : KINDS[i >> 2][1];
        }
      }
      const want = this.has[i] && on ? full * n * (this.has[i]!.door ? 2 : 1) : 0;
      l.intensity = want ? l.intensity + (want - l.intensity) * Math.min(1, dt * 3) : Math.max(0, l.intensity - full * dt * 1.6);
    });
  }
  private tp = 0;
  /** In the evening the goods go from the tables, in the morning they are back; never where the player would see it happen. */
  private pack() {
    this.tp = 0.7;
    const g = this.g,
      h = evening(g.sky.time),
      c = g.camera.position,
      jump = Math.abs(h - this.hour) > 0.2;
    this.hour = h;
    const lists = new Set(g.world.live.all('tables'));
    for (const a of this.tables.keys()) if (!lists.has(a)) this.tables.delete(a);
    for (const a of lists)
      if (!this.tables.has(a)) {
        const L: Lamp[] = [];
        for (let q = 0; q < a.length; q += 4) L.push({ x: a[q], y: a[q + 1] + 1.75, z: a[q + 2], c: BULB });
        this.tables.set(a, L);
      }
    g.camera.getWorldDirection(this.look);
    for (let n = 0; n < GROUPS; n++) {
      const gone = h >= packs(n) + 0.15 && h < 30.6;
      if (gone === this.gone[n]) continue;
      if (!jump) {
        let seen = false;
        for (const L of this.tables.values())
          for (const q of L) {
            const x = q.x - c.x,
              z = q.z - c.z,
              d = Math.hypot(x, z);
            if (d < 70 && groupOf(q.x, q.z) === n && (d < 4 || x * this.look.x + z * this.look.z > 0.4 * d)) seen = true;
          }
        if (seen) continue;
      }
      this.gone[n] = gone;
      (takenIn.image.data as Float32Array)[(1024 + goodsNo(n)) * 4] = gone ? 1 : 0;
      takenIn.needsUpdate = true;
    }
  }
  private street = new Map<Float32Array, Lamp[]>();
  private stalls = new WeakMap<Float32Array, Lamp>();
  /** The nearest four of each kind; street lamps ahead come first, so that one sees where one goes. */
  private pick() {
    const g = this.g,
      c = g.camera.position,
      f = typeof g.player?.position?.x === 'number' ? g.player.position : c,
      h = evening(g.sky.time),
      near: number[] = [],
      four = (list: Iterable<Lamp>, x: number, z: number, ax: number, az: number, max: number) => {
        const best: [number, Lamp][] = [],
          ll = ax * ax + az * az || 1;
        for (const q of list) {
          const dx = q.x - x,
            dz = q.z - z,
            t = Math.max(0, Math.min(1, (dx * ax + dz * az) / ll)),
            d = ((dx - ax * t) ** 2 + (dz - az * t) ** 2) * (this.has.includes(q) ? 0.75 : 1);
          if (d < max * max && (best.length < 4 || d < best[3][0])) {
            best.push([d, q]);
            best.sort((a, b) => a[0] - b[0]);
            best.length = Math.min(4, best.length);
          }
        }
        return best.map((b) => b[1]);
      };
    const open: Lamp[] = [];
    for (const L of this.shops.values())
      for (const s of L)
        if (h < s.off && Math.abs(s.l.x - f.x) < 45 && Math.abs(s.l.z - f.z) < 45) {
          open.push(s.l);
          near.push(s.l.x, s.l.y, s.l.z);
        }
    for (const L of this.tables.values())
      for (const q of L)
        if (h < packed(q.x, q.z) && Math.abs(q.x - f.x) < 45 && Math.abs(q.z - f.z) < 45) {
          open.push(q);
          near.push(q.x, q.y, q.z);
        }
    /* where one can buy something comes before any shop */ const first: Lamp[] = [];
    for (const a of g.world.live.all('stalls'))
      if (h < evening(a[3]) && Math.abs(a[0] - f.x) < 45 && Math.abs(a[2] - f.z) < 45) {
        let q = this.stalls.get(a);
        if (!q) this.stalls.set(a, (q = { x: a[0], y: a[1], z: a[2], c: BULB }));
        first.push(q);
        near.push(a[0], a[1], a[2]);
      }
    const few = open.length + first.length < 4;
    /* in streets of homes the lamps over the doors */ for (let i = -1; i < 2 && few; i++)
      for (let k = -1; k < 2; k++)
        for (const d of this.doors.get(square(f.x + i * 64, f.z + k * 64)) ?? [])
          if (h < d.off && Math.abs(d.l.x - f.x) < 45 && Math.abs(d.l.z - f.z) < 45) {
            open.push(d.l);
            near.push(d.l.x, d.l.y, d.l.z);
          }
    this.near = new Float32Array(near);
    g.camera.getWorldDirection(this.look);
    const { x, z } = this.look,
      lists = new Set([...this.v.street(), ...(g.sky.time < 23 && g.sky.time > 5 ? g.world.live.all('lamps') : [])]),
      lamps: Lamp[] = [];
    for (const a of this.street.keys()) if (!lists.has(a)) this.street.delete(a);
    for (const a of lists) {
      let L = this.street.get(a);
      if (!L) {
        L = [];
        for (let q = 0; q < a.length; q += 3) L.push({ x: a[q], y: a[q + 1], z: a[q + 2], c: LED });
        this.street.set(a, L);
      }
      for (const q of L) if (Math.abs(q.x - f.x) < 110 && Math.abs(q.z - f.z) < 110) lamps.push(q);
    }
    this.picks = [[...four(first, f.x, f.z, 0, 0, 45).slice(0, 2), ...four(open, f.x, f.z, 0, 0, 45)].slice(0, 4), four(lamps, f.x - x * 6, f.z - z * 6, x * 38, z * 38, 95)];
  }
  /** For tests. */
  get state() {
    return { far: this.far.geometry.attributes.position.count, at: this.has.map((q, i) => q && [Math.round(q.x), Math.round(q.z), +this.lights[i].intensity.toFixed(1)]) };
  }
}
