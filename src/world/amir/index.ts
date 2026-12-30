/** Band-e Amir, the second place of the game: which of the two places is shown, and the things only the lakes have (docs/BAND_E_AMIR.md). Ground, roads and houses there come from the loader of the valleys. */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { lightMeshes } from '../valley/light';
import { atLakes, partOf } from './data';
import { farHills } from './far';
import { calm, depths, ice, lakes, shoreLook } from './water';
import { Edge } from './edge';
import { falls, flats, mist, walls, type Flow } from './dam';
import { Trip } from './trip';
import { signs } from './signs';
import { REDCITY } from './stops';
import { NEARBY, type Ride } from './rides';
import { destinations } from './board';
import { Boats } from './boats';
import { camp } from './camp';
import { shrine, SHRINE } from './shrine';
import { rock, type Rock } from './rock';
import { cascade, isCascade } from './cascade';
import { lakeSound } from './sound';
import { Wash } from './wash';
export function create(g: Game): System {
  const w = g.world,
    J = w.amir,
    root = new THREE.Group();
  root.name = 'amir';
  root.visible = false;
  const own: THREE.Texture[] = [];
  let loading: Promise<void> | null = null,
    marked = false,
    flows: Flow[] | null = null,
    stone: Rock | null = null,
    trip: Trip | null = null,
    swans: Boats | null = null,
    edge: Edge | null = null,
    tents = false,
    old: ReturnType<typeof shrine> | null = null,
    west = false;
  /** places in the valleys whose sign has yet to be set up */ let signless: Ride[] = NEARBY;
  const add = (o: THREE.Object3D, still = true) => {
    root.add(o);
    g.engine.adopt(o);
    if (still) g.engine.still(o);
    return o;
  };
  /** Road signs on the side of the town. */
  const put = (where: 'town' | 'west' | Ride | THREE.Object3D) => {
    const o = where instanceof THREE.Object3D ? where : signs(g, where);
    g.scene.add(o);
    g.engine.adopt(o);
    g.engine.still(o);
  };
  /** Hills, water and walls. Only the first trip has to wait for them. */
  const load = () =>
    (loading ??= (async () => {
      const [far, deep, look, rocks] = await Promise.all([farHills(g), depths(J!), shoreLook(), rock()]);
      stone = rocks;
      w.lakeDepth = deep.at;
      own.push(...far.own, deep.tex, look.h, look.c, rocks.c, rocks.n);
      w.lakeSound ??= lakeSound(J!.lakes);
      const V = (window as unknown as { __valley?: { ground: Set<number>; houses: Set<number> } }).__valley!;
      for (const m of far.meshes) add(m);
      add(lightMeshes(g, partOf(w.light!, true), far.mat, V.ground, V.houses)).name = 'light';
      const water = lakes(g, J!, deep.tex, look);
      add(water);
      const W = walls(g, J!, rocks);
      add(W.mesh);
      flows = W.flows;
      edge = new Edge(g, J!, water);
      swans = new Boats(g, J!, deep.at);
      add(swans.root, false);
      add((w.wash = new Wash(g)).root, false);
    })().catch((e) => {
      loading = null;
      throw e;
    }));
  /** The graphics chip forgets the lakes while nobody is there. The next arrival hands them over again behind the black screen. */
  const rest = () => {
    for (const t of own) t.dispose();
    root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  };
  /** Shows one of the two places and hides the other. They lie on one plane, but the 75 km between them are not real there. */
  const show = (lake: boolean) => {
    if (!lake && w.atLakes) rest();
    w.atLakes = lake;
    g.sky.moonless.value = lake ? 1 : 0;
    root.visible = lake;
    if (lake) winter(1);
    g.terrain.group.visible = !lake;
    for (const o of g.scene.children) if (o.name === 'light') o.visible = !lake;
    /* far trees of the town have no reach of their own */ g.scene.getObjectByName('trees')?.traverse((o) => {
      if (/^far_/.test(o.name) && !o.frustumCulled) o.visible = !lake;
    });
  };
  /** The lakes freeze in deep winter: slowly while the player looks on, at once on arrival. */
  const winter = (k = 0.05) => {
    ice.value += (THREE.MathUtils.smoothstep(g.sky.look.cold, 0.72, 0.95) - ice.value) * k;
  };
  return {
    name: 'amir',
    init() {
      if (!J || !w.light) return;
      g.scene.add(root);
      trip = new Trip(g, load, show);
      w.travel = (b) => trip!.go(atLakes(b.z), b);
      put('town');
      if (REDCITY) put(destinations(g));
      (window as unknown as { __amir?: unknown }).__amir = {
        trip,
        load,
        show,
        root,
        ice,
        get mirror() {
          return root.getObjectByName('lakes')?.userData.mirror;
        },
        get swans() {
          return swans;
        },
        get edge() {
          return edge;
        },
      };
    },
    update(dt) {
      if (!J || !trip) return;
      trip.update(dt);
      const p = typeof g.player?.position?.x === 'number' ? g.player.position : g.camera.position,
        lake = atLakes(p.z);
      // whoever moved the player (a mission from the map, the way home after a fall): the right place is shown
      if (lake !== w.atLakes && !trip.busy) {
        if (lake)
          void load().then(() => {
            if (atLakes(p.z)) show(true);
          });
        else show(false);
      }
      if (!w.atLakes) {
        const q = trip.gates.find((a) => a.id === 'west')!;
        if (!west && w.known(q.x, q.z) && w.known(q.x + 16, q.z)) {
          west = true;
          put('west');
        }
        signless = signless.filter((r) => {
          const a = trip!.gates.find((e) => e.id === r.id)!;
          if (![-15, 15].every((d) => w.known(a.x + d, a.z + d) && w.known(a.x + d, a.z - d))) return true;
          put(r);
          return false;
        });
        return void swans?.away();
      }
      winter();
      {
        const S = THREE.MathUtils.smoothstep,
          t = g.sky.time;
        calm.value = Math.max(1 - S(t, 8, 10.5), S(t, 16.4, 18.4), 0.4) * (1 - S(g.sky.wind, 0.3, 0.6));
      }
      edge?.update(dt);
      w.wash?.update();
      w.frozen = !!edge?.solid;
      swans?.update(dt);
      if (!tents && w.known(152, 18618) && w.known(447, 18587) && w.known(55, 18558)) {
        tents = true;
        add(camp(g, J, { x: 300, z: 18700 }));
      }
      if (!old && w.known(SHRINE.x, SHRINE.z) && w.known(812, 18750) && w.known(890, 18730)) {
        old = shrine(g, J.lakes.find((l) => l.n.endsWith('Haibat'))!.y);
        add(old.me);
      }
      old?.update();
      if (!marked && w.known(5880, 20040) && w.known(5930, 20080)) {
        marked = true;
        add(signs(g));
      }
      if (
        flows &&
        flows.every((f) => {
          const r = f.rims[Math.min(f.rims.length - 1, Math.round((f.at * 2) / 0.5))];
          return !w.known(r.x, r.z) && Math.hypot(r.x - p.x, r.z - p.z) > 900 ? true : w.known(r.x, r.z);
        }) &&
        flows.some((f) => w.known(f.rims[0].x, f.rims[0].z))
      )
        pour(p);
    },
  };
  /** Falls and flats of a dam whose ground has just been loaded. */
  function pour(p: { x: number; z: number }) {
    const now = flows!.filter((f) => w.known(f.rims[0].x, f.rims[0].z) && w.known(f.rims[f.rims.length - 1].x, f.rims[f.rims.length - 1].z));
    if (!now.length) return;
    void p;
    flows = flows!.filter((f) => !now.includes(f));
    if (!flows.length) flows = null;
    for (const f of now) if (isCascade(f)) add(cascade(g, f, stone!));
    const F = falls(g, now);
    add(F.mesh);
    add(mist(now));
    add(flats(g, now));
    for (const f of F.spots) w.lakeSound!.falls.push([f.x, f.y, f.z, f.w]);
  }
}
