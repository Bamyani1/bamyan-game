/** City Park at the river, with the airliner restaurant and its rides: puts it into the city and keeps it turning. Sources and guesses: plan.ts. The whole park hangs in one group that is turned into its own axes. */
import * as THREE from 'three';
import type { Game, LoopHandle, System } from '../../../../core/types';
import { Faces } from '../../../steel/bars';
import { steel } from '../../../steel/draw';
import type { Lod } from '../khishti/mesh';
import { skin } from '../zarnegar/skin';
import { CAR, car, CAR_PAINT, FLOOR_Y } from './cars';
import { lampList, MOVERS, pace, place, room, still, type Mover } from './draw';
import { gloss, Kit, lamps, lit } from './kit';
import { facing, ground, HALL, LAMPS, ORIGIN, own, PLANE, SWING, TURN, WHEEL, world, CAROUSEL } from './plan';
import { PLACES } from './places';
import { People } from './people';
import { solidPlane } from './plane';
import { bases, FLOOR, turning, wheelBars, wheelLamps } from './rides';
import type { Asked, Made } from './shape.worker';
import { HOURS, park } from './state';
import { FLOOR as HALL_Y, PARTS, PORTALS, solidYard } from './yard';
/** metres at which a part changes to its middle and its plain shape, and is no longer drawn; of the airliner, the wheel and the tower the plain shape stays */
const REACH = [48, 210, 1000],
  FAR = 3200,
  /** and when the finer shapes are made */ MAKE = 420,
  MID: [number, number, number] = [210, 16, 15];
interface Piece {
  part: number;
  now: number;
  m: (THREE.Mesh[] | undefined)[];
}
export function create(g: Game): System {
  const root = new THREE.Group(),
    hub = new THREE.Group(),
    pieces: Piece[] = PARTS.map((_, part) => ({ part, now: -1, m: [] })),
    movers: { M: Mover; m: THREE.InstancedMesh; geo: THREE.BufferGeometry[]; now: number }[] = [],
    matrix = new THREE.Matrix4(),
    eye = new THREE.Vector3(),
    asked = new Set<string>(),
    people = new People(g);
  let inside: THREE.Mesh,
    shiny: THREE.Material,
    within: THREE.Material,
    wall: THREE.Material,
    spokes: ReturnType<typeof steel>,
    worker: Worker | null = null,
    left = 0,
    clock = Math.random() * 300,
    run = 0;
  const bulbs: { p: THREE.Points; id?: string }[] = [],
    CARS: Mover = { id: 'cars', shape: car, n: CAR.n, paint: CAR_PAINT, at: [(HALL.s0 + HALL.s1) / 2, HALL_Y, (HALL.o0 + HALL.o1) / 2, 11], far: 260 };
  root.name = 'citypark';
  root.position.set(ORIGIN[0], 0, ORIGIN[1]);
  root.rotation.y = TURN;
  const put = (q: Piece, lod: number, geo: [THREE.BufferGeometry, THREE.BufferGeometry]) => {
    q.m[lod] = geo.map((e, i) => {
      e.computeBoundingSphere();
      const m = new THREE.Mesh(e, i ? wall : shiny);
      m.name = `citypark ${q.part} ${lod}${i ? ' walls' : ''}`;
      m.visible = false;
      m.castShadow = lod < 2;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      root.add(m);
      m.updateMatrixWorld(true);
      return m;
    });
  };
  const ask = (part: number, lod: Lod) => {
    const key = `${part} ${lod}`;
    if (asked.has(key)) return;
    asked.add(key);
    left++;
    if (!worker) {
      worker = new Worker(new URL('./shape.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = (e) => console.error('[landmark citypark] shapes', e.message);
      worker.onmessage = (e: MessageEvent<Made>) => {
        const d = e.data,
          geo = [d.gloss, d.skin].map((l, i) => {
            const q = new THREE.BufferGeometry();
            for (const { name, a, n, norm } of l) q.setAttribute(name, new THREE.BufferAttribute(a, n, norm));
            q.setIndex(new THREE.BufferAttribute(d.index[i], 1));
            return q;
          });
        put(pieces[d.part], d.lod, geo as [THREE.BufferGeometry, THREE.BufferGeometry]);
        pieces[d.part].now = -1;
        if (!--left) {
          worker?.terminate();
          worker = null;
        }
      };
    }
    worker.postMessage({ part, lod } satisfies Asked);
  };
  /** what one hears of it, near by: id, sound, place in the park's axes, loudness, rate, reach */
  const SOUNDS: [string, number, number, number, number, number, number][] = [
      ['winch', WHEEL.s, FLOOR.wheel + 2, WHEEL.o + 3.4, 0.16, 0.7, 5],
      ['dambura', CAROUSEL.s, FLOOR.carousel + 3, CAROUSEL.o, 0.34, 1, 5],
      ['roll_asphalt', 291, FLOOR_Y + 0.3, 42, 0.3, 0.9, 5],
      ['crowd_kids', CAROUSEL.s + 8, FLOOR.carousel + 1, CAROUSEL.o - 4, 0.3, 1, 7],
      ['guests', PLANE.s + 14, 15.5, 6, 0.3, 1, 7],
    ],
    playing: (LoopHandle | null)[] = SOUNDS.map(() => null);
  let bumped = 0;
  const sounds = () => {
    SOUNDS.forEach(([name, s, y, o, vol, rate, ref], i) => {
      const on = park.open && Math.hypot(s - eye.x, o - eye.z) < (playing[i] ? 75 : 62);
      if (on === !!playing[i]) return;
      if (on) playing[i] = g.audio.loop(name, { pos: new THREE.Vector3(world(s, o)[0], y, world(s, o)[1]), vol, rate, ref });
      else {
        playing[i]?.stop(1);
        playing[i] = null;
      }
    });
  };
  park.cars.bump = (v, s, o, mine) => {
    if (g.time - bumped < (mine ? 0.09 : 0.22)) return;
    bumped = g.time;
    const [x, z] = world(s, o);
    g.audio.play('boat_bump', { pos: new THREE.Vector3(x, FLOOR_Y + 0.3, z), vol: Math.min(1, v * 0.3) * (mine ? 1 : 0.6), rate: 0.85 + Math.random() * 0.25 });
    if (mine) g.player.camera.shake?.(Math.min(0.16, v * 0.045), 0.22);
  };
  const solid = () => {
    const k = new Kit(2);
    k.at(ORIGIN[0], 0, ORIGIN[1], TURN, () => {
      solidYard(k);
      solidPlane(k);
      bases(k);
    });
    const { p, i } = k.raw();
    g.physics.world.createCollider(g.physics.meshDesc(p, i));
  };
  /** the nearest point of a part, from the eye */
  const away = (s0: number, s1: number, o0: number, o1: number, top: number) => Math.hypot(Math.max(s0 - eye.x, 0, eye.x - s1), Math.max(o0 - eye.z, 0, eye.z - o1), Math.max(0, eye.y - 15 - top));
  return {
    name: 'citypark',
    async init() {
      wall = await skin();
      shiny = gloss();
      within = gloss(true);
      for (const m of [wall, shiny, within]) if (!m.userData.adopted) g.engine.adoptMaterial(m);
      g.scene.add(root);
      root.updateMatrixWorld(true);
      for (const q of pieces) {
        const d = still(PARTS[q.part], 2);
        put(q, 2, [d.gloss, d.skin]);
        await new Promise((r) => setTimeout(r));
      }
      for (const M of [...MOVERS, CARS]) {
        const geo = ([0, 1, 2] as Lod[]).map((lod) => {
            const k = new Kit(lod);
            M.shape(k);
            return k.geometry();
          }),
          m = new THREE.InstancedMesh(geo[2], shiny, M.n);
        m.name = `citypark ${M.id}`;
        m.castShadow = m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        M.paint?.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(M.at[0], M.at[1], M.at[2]), M.at[3]);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        root.add(m);
        movers.push({ M, m, geo, now: 2 });
      }
      inside = new THREE.Mesh(room(), within);
      inside.name = 'citypark cabin';
      inside.visible = false;
      /* nor light thrown up from the sunny ground (core/engine.ts, BOUNCE) */ inside.receiveShadow = false;
      inside.matrixAutoUpdate = false;
      root.add(inside);
      spokes = steel(g, [0, 0], [{ id: 'citypark wheel', bars: wheelBars(), faces: new Faces(), far: 1e9 }], []);
      hub.position.set(WHEEL.s, FLOOR.wheel + WHEEL.hub, WHEEL.o);
      hub.add(spokes.root);
      root.add(hub);
      for (const [l, id] of [[lampList()], [wheelLamps(), 'wheel'], [turning.carousel(), 'carousel'], [turning.swing(), 'swing'], [turning.car(), 'gondola']] as const) {
        const p = lamps(l);
        g.engine.adoptMaterial(p.material as THREE.Material);
        p.matrixAutoUpdate = false;
        (id === 'wheel' ? hub : root).add(p);
        bulbs.push({ p, id });
      }
      solid();
      g.world.live.add(-900101, {
        lamps: Float32Array.from([
          ...LAMPS.map(([s, o]) => [s, ground(s, o) + 3.7, o]),
          ...PORTALS.map(({ at }) => [at[0], ground(...at) + 4.4, at[1]]),
          ...[HALL.s0 + 5, HALL.s1 - 5].map((s) => [s, HALL_Y + HALL.high - 0.4, (HALL.o0 + HALL.o1) / 2]),
          [WHEEL.s + 2.4, FLOOR.wheel + 4, WHEEL.o],
          [SWING.s, FLOOR.swing + 4.4, SWING.o - 5],
          [CAROUSEL.s + 3, FLOOR.carousel + 3, CAROUSEL.o],
          [PLANE.s + 6, PLANE.y - 1, 5],
        ].flatMap(([s, y, o]) => [world(s, o)[0], y, world(s, o)[1]])),
      });
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - 2830) > 180 || Math.abs(z - 1420) > 130) return null;
        const [s, o] = own(x, z);
        if (s > HALL.s0 && s < HALL.s1 && o > HALL.o0 && o < HALL.o1) return HALL_Y;
        const [a, b, c, d] = WHEEL.pad;
        if (s > a && s < b && o > c && o < d) return FLOOR.wheel;
        if (Math.hypot(s - SWING.s, o - SWING.o) < 8.1) return FLOOR.swing;
        return s > PLANE.s + 3.5 && s < PLANE.s + 31.6 && Math.abs(o - PLANE.o + (s - PLANE.s) * PLANE.turn) < PLANE.wide && y > PLANE.y ? PLANE.y + PLANE.floor : null;
      });
      for (const [id, s, o, a, y] of PLACES) g.world.setAnchor(id, ...world(s, o), facing(a), y ?? ground(s, o));
      people.init();
      park.there = true;
    },
    update(dt) {
      if (!park.there) return;
      const h = g.sky.time,
        c = eye.copy(g.camera.position);
      [c.x, c.z] = own(c.x, c.z);
      const d = away(0, 304, -6, 50, 12);
      root.visible = d < FAR;
      park.open = h >= HOURS[0] && h < HOURS[1] && !g.world.blackout;
      lit.value = g.world.blackout ? 0 : g.engine.uniforms.gNight.value * (park.open ? 1 : 0.1);
      if (!root.visible) return;
      if (d < MAKE) for (const q of pieces) for (const l of [1, 0] as Lod[]) ask(q.part, l);
      for (const q of pieces) {
        const [a, b] = PARTS[q.part],
          e = away(Math.max(a, 0), Math.min(b, 304), -6, 50, q.part ? 20 : 4),
          slack = (i: number) => REACH[i] * (q.now > i ? 0.94 : 1);
        let l = e < slack(0) ? 0 : e < slack(1) ? 1 : 2;
        while (l < 2 && !q.m[l]) l++;
        const far = l === 2 && e > REACH[2];
        if (q.now !== l) q.m.forEach((f, i) => f?.forEach((m) => (m.visible = i === l)));
        q.now = l;
        if (l === 2) {
          q.m[2]![0].visible = !far || q.part === 1;
          q.m[2]![1].visible = !far;
        }
      }
      /* first as it stood when the people were placed, then on */
      for (const q of movers) {
        const [s, y, o, r] = q.M.at,
          e = Math.hypot(eye.x - s, eye.y - y, eye.z - o) - r,
          l = e < 30 ? 0 : e < 110 ? 1 : 2;
        q.m.visible = e < q.M.far;
        if (!q.m.visible) continue;
        if (l !== q.now) q.m.geometry = q.geo[(q.now = l)];
        q.m.castShadow = e < 130;
        if (q.M === CARS) park.cars.list.forEach((c, i) => q.m.setMatrixAt(i, matrix.makeRotationY(c.a).setPosition(c.s, FLOOR_Y, c.o)));
        else for (let i = 0; i < q.M.n; i++) q.m.setMatrixAt(i, place(q.M.id, i, park.turns, park.speed, matrix));
        q.m.instanceMatrix.needsUpdate = true;
      }
      const night = lit.value > 0.01;
      hub.rotation.x = park.turns.wheel;
      spokes();
      for (const { p, id } of bulbs) {
        p.visible = night && (!id || id === 'wheel' || d < 900);
        if (p.visible && id && id !== 'wheel') {
          place(id, 0, park.turns, park.speed, p.matrix);
          p.matrixWorldNeedsUpdate = true;
        }
      }
      inside.visible = Math.hypot(eye.x - PLANE.s - 8, eye.y - PLANE.y, eye.z - PLANE.o) < 34;
      if (d > 900) return;
      const T = park.turns;
      run += ((park.open ? 1 : 0) - run) * Math.min(1, dt * 0.5);
      clock += dt * run;
      const speed = (park.speed = pace(clock, 62, 88));
      T.wheel += (dt * run * 2 * Math.PI) / WHEEL.secs;
      T.swing += dt * 0.95 * speed;
      T.cups += dt * 0.62 * pace(clock + 31, 60, 84);
      T.carousel += dt * 0.55 * pace(clock + 50, 90, 112);
      if (park.open || T.tower % 70 > 26) T.tower += dt;
      if (d < 160) park.cars.step(dt);
      people.update(dt, d);
      sounds();
      park.moved?.(dt);
    },
  };
}
