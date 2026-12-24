/** Band-e Amir, the second place of the game: which of the two places is shown, and the things only the lakes have (docs/BAND_E_AMIR.md). Ground, roads and houses there come from the loader of the valleys. */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { lightMeshes } from '../valley/light';
import { atLakes, partOf } from './data'; import { farHills } from './far'; import { depths, ice, lakes, shores } from './water'; import { falls, flats, mist, walls, type Flow } from './dam'; import { Trip } from './trip'; import { signs } from './signs'; import { Boats } from './boats'; import { camp } from './camp';
export function create(g: Game): System {
  const w = g.world, J = w.amir, root = new THREE.Group(); root.name = 'amir'; root.visible = false;
  let loading: Promise<void> | null = null, marked = false, flows: Flow[] | null = null, trip: Trip | null = null, swans: Boats | null = null, tents = false, water: { set(o: { vol?: number; pos?: THREE.Vector3 }): void; stop(f?: number): void } | null = null; const heard: { x: number; y: number; z: number }[] = [], ear = new THREE.Vector3();
  const add = (o: THREE.Object3D, still = true) => { root.add(o); g.engine.adopt(o); if (still) g.engine.still(o); return o; };
  /** Hills, water and walls. Only the first trip has to wait for them. */
  const load = () => (loading ??= (async () => {
    const [far, deep, rock] = await Promise.all([farHills(g), depths(J!), g.assets.pbr('cliff_rock').catch(() => null)]); w.lakeDepth = deep.at;
    const V = (window as unknown as { __valley?: { ground: Set<number>; houses: Set<number> } }).__valley!; add(far.mesh); add(lightMeshes(g, partOf(w.light!, true), far.mat, V.ground, V.houses)).name = 'light'; add(lakes(g, J!, deep.tex)); const W = walls(g, J!, rock?.map ?? null); add(W.mesh); flows = W.flows; shores(g, J!); swans = new Boats(g, J!, deep.at); add(swans.root, false);
  })().catch((e) => { loading = null; throw e; }));
  /** Shows one of the two places and hides the other. They lie on one plane, but the 75 km between them are not real there. */
  const show = (lake: boolean) => {
    w.atLakes = lake; root.visible = lake; if (lake) winter(1); g.terrain.group.visible = !lake; for (const o of g.scene.children) if (o.name === 'light') o.visible = !lake;
    /* far trees of the town have no reach of their own */ g.scene.getObjectByName('trees')?.traverse((o) => { if (/^far_/.test(o.name) && !o.frustumCulled) o.visible = !lake; });
  };
  /** The lakes freeze in deep winter: slowly while the player looks on, at once on arrival. */
  const winter = (k = 0.05) => { ice.value += (THREE.MathUtils.smoothstep(g.sky.look.cold, 0.72, 0.95) - ice.value) * k; };
  return {
    name: 'amir',
    init() { if (!J || !w.light) return; g.scene.add(root); trip = new Trip(g, load, show); const near = signs(g, true); g.scene.add(near); g.engine.adopt(near); g.engine.still(near); (window as unknown as { __amir?: unknown }).__amir = { trip, load, show, root, ice, get swans() { return swans; } }; },
    update(dt) {
      if (!J || !trip) return; trip.update(dt); const p = typeof g.player?.position?.x === 'number' ? g.player.position : g.camera.position, lake = atLakes(p.z);
      // whoever moved the player (a mission from the map, the way home after a fall): the right place is shown
      if (lake !== w.atLakes && !trip.busy) { if (lake) void load().then(() => { if (atLakes(p.z)) show(true); }); else show(false); } if (!w.atLakes) { if (water) { water.stop(1); water = null; } return; }
      winter(); swans?.update(dt); if (!tents && w.known(152, 18618) && w.known(447, 18587) && w.known(55, 18558)) { tents = true; add(camp(g, J, { x: 300, z: 18700 })); } if (!marked && w.known(5880, 20040) && w.known(5930, 20080)) { marked = true; add(signs(g)); } if (flows && flows.every((f) => { const r = f.rims[Math.min(f.rims.length - 1, Math.round((f.at * 2) / 0.5))]; return !w.known(r.x, r.z) && Math.hypot(r.x - p.x, r.z - p.z) > 900 ? true : w.known(r.x, r.z); }) && flows.some((f) => w.known(f.rims[0].x, f.rims[0].z))) pour(p);
      if (heard.length) { let b = heard[0], d = 1e9; for (const h of heard) { const q = Math.hypot(h.x - p.x, h.z - p.z); if (q < d) { d = q; b = h; } } const vol = Math.max(0, 1 - d / 160) ** 1.5 * (1 - ice.value); if (vol > 0.01) { ear.set(b.x, b.y + 2, b.z); if (water) water.set({ vol, pos: ear }); else water = g.audio.loop('river', { pos: ear, vol, ref: 14 }); } else if (water) { water.stop(1); water = null; } }
    },
  };
  /** Falls and flats of a dam whose ground has just been loaded. */
  function pour(p: { x: number; z: number }) {
    const now = flows!.filter((f) => w.known(f.rims[0].x, f.rims[0].z) && w.known(f.rims[f.rims.length - 1].x, f.rims[f.rims.length - 1].z)); if (!now.length) return; void p; flows = flows!.filter((f) => !now.includes(f)); if (!flows.length) flows = null; const F = falls(g, now); add(F.mesh); add(mist(now)); add(flats(g, now)); heard.push(...F.spots);
  }
}
