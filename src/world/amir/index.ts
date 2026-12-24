/** Band-e Amir, the second place of the game: which of the two places is shown, and the things only the lakes have (docs/BAND_E_AMIR.md). Ground, roads and houses there come from the loader of the valleys. */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { lightMeshes } from '../valley/light';
import { atLakes, partOf } from './data'; import { farHills } from './far'; import { depths, ice, lakes, shoreLook } from './water'; import { Edge } from './edge'; import { falls, flats, mist, walls, type Flow } from './dam'; import { roams, Trip } from './trip'; import { signs } from './signs'; import { Boats } from './boats'; import { camp } from './camp'; import { lakeSound } from './sound';
export function create(g: Game): System {
  const w = g.world, J = w.amir, root = new THREE.Group(); root.name = 'amir'; root.visible = false;
  const own: THREE.Texture[] = []; let loading: Promise<void> | null = null, marked = false, flows: Flow[] | null = null, trip: Trip | null = null, swans: Boats | null = null, edge: Edge | null = null, tents = false;
  const add = (o: THREE.Object3D, still = true) => { root.add(o); g.engine.adopt(o); if (still) g.engine.still(o); return o; };
  /** Hills, water and walls. Only the first trip has to wait for them. */
  const load = () => (loading ??= (async () => {
    const [far, deep, look, rock] = await Promise.all([farHills(g), depths(J!), shoreLook(), g.assets.pbr('cliff_rock').catch(() => null)]); w.lakeDepth = deep.at; own.push(...far.own, deep.tex, look.h, look.c); w.lakeSound ??= lakeSound(J!.lakes);
    const V = (window as unknown as { __valley?: { ground: Set<number>; houses: Set<number> } }).__valley!; add(far.mesh); add(lightMeshes(g, partOf(w.light!, true), far.mat, V.ground, V.houses)).name = 'light'; const water = lakes(g, J!, deep.tex, look); add(water); const W = walls(g, J!, rock?.map ?? null); add(W.mesh); flows = W.flows; edge = new Edge(g, J!, water); swans = new Boats(g, J!, deep.at); add(swans.root, false);
  })().catch((e) => { loading = null; throw e; }));
  /** The graphics chip forgets the lakes while nobody is there. The next arrival hands them over again behind the black screen. */
  const rest = () => { for (const t of own) t.dispose(); root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); };
  /** Shows one of the two places and hides the other. They lie on one plane, but the 75 km between them are not real there. */
  const show = (lake: boolean) => {
    if (!lake && w.atLakes) rest(); w.atLakes = lake; root.visible = lake; if (lake) winter(1); g.terrain.group.visible = !lake; for (const o of g.scene.children) if (o.name === 'light') o.visible = !lake;
    /* far trees of the town have no reach of their own */ g.scene.getObjectByName('trees')?.traverse((o) => { if (/^far_/.test(o.name) && !o.frustumCulled) o.visible = !lake; });
  };
  /** The lakes freeze in deep winter: slowly while the player looks on, at once on arrival. */
  const winter = (k = 0.05) => { ice.value += (THREE.MathUtils.smoothstep(g.sky.look.cold, 0.72, 0.95) - ice.value) * k; };
  /** The unseen wall at the shore keeps people out of the deep. Whoever gets past it all the same, out of a car that stands against it or off a cliff, is brought to the nearest bank. */
  let wet = 0, saving = false; const ashore = (x: number, z: number, top: number) => { for (let r = 3; r < 240; r += 3) for (let i = 0, n = Math.min(40, 8 + r); i < n; i++) { const a = (i / n) * 6.2832, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, y = w.known(X, Z) ? w.heightAt(X, Z) : -1e9; if (y > top - 0.05 && y < top + 2 && w.lakeDepth!(X, Z) < 0.03 && w.slopeAt(X, Z) < 0.45) return { x: X, z: Z, yaw: a }; } return null; };
  const rescue = async (dt: number) => {
    const P = g.player, p = P.position, floor = w.heightAt(p.x, p.z), d = w.lakeDepth?.(p.x, p.z) ?? 0; if (saving || d < 1.5 || p.y > floor + d - 1.3 || ice.value > 0.3 || !(P.state === 'foot' || P.state === 'vehicle')) return void (wet = 0); if ((wet += dt) < 0.8) return; const to = ashore(p.x, p.z, floor + d); if (!to) return;
    saving = true; wet = 0; const all = !P.vehicle; await g.ui.fade(1, 0.35); if (roams(g) && P.health > 0) { if (P.vehicle) g.vehicles.exit(); P.teleport(to.x, to.z, to.yaw); P.camera.yaw = to.yaw; g.ui.toast('Out of the lake', all ? 'Cold, and deeper than it looks.' : 'The vehicle stays in the water. The workshop can fetch one that is yours.'); await g.ui.fade(0, 0.5); } saving = false;
  };
  return {
    name: 'amir',
    init() { if (!J || !w.light) return; g.scene.add(root); trip = new Trip(g, load, show); w.travel = (b) => trip!.go(atLakes(b.z), b); const near = signs(g, true); g.scene.add(near); g.engine.adopt(near); g.engine.still(near); (window as unknown as { __amir?: unknown }).__amir = { trip, load, show, root, ice, get swans() { return swans; }, get edge() { return edge; } }; },
    update(dt) {
      if (!J || !trip) return; trip.update(); const p = typeof g.player?.position?.x === 'number' ? g.player.position : g.camera.position, lake = atLakes(p.z);
      // whoever moved the player (a mission from the map, the way home after a fall): the right place is shown
      if (lake !== w.atLakes && !trip.busy) { if (lake) void load().then(() => { if (atLakes(p.z)) show(true); }); else show(false); } if (!w.atLakes) return;
      winter(); edge?.update(dt); w.frozen = !!edge?.solid; swans?.update(dt); if (!trip.busy) void rescue(dt); if (!tents && w.known(152, 18618) && w.known(447, 18587) && w.known(55, 18558)) { tents = true; add(camp(g, J, { x: 300, z: 18700 })); } if (!marked && w.known(5880, 20040) && w.known(5930, 20080)) { marked = true; add(signs(g)); } if (flows && flows.every((f) => { const r = f.rims[Math.min(f.rims.length - 1, Math.round((f.at * 2) / 0.5))]; return !w.known(r.x, r.z) && Math.hypot(r.x - p.x, r.z - p.z) > 900 ? true : w.known(r.x, r.z); }) && flows.some((f) => w.known(f.rims[0].x, f.rims[0].z))) pour(p);
    },
  };
  /** Falls and flats of a dam whose ground has just been loaded. */
  function pour(p: { x: number; z: number }) {
    const now = flows!.filter((f) => w.known(f.rims[0].x, f.rims[0].z) && w.known(f.rims[f.rims.length - 1].x, f.rims[f.rims.length - 1].z)); if (!now.length) return; void p; flows = flows!.filter((f) => !now.includes(f)); if (!flows.length) flows = null; const F = falls(g, now); add(F.mesh); add(mist(now)); add(flats(g, now)); for (const f of F.spots) w.lakeSound!.falls.push([f.x, f.y, f.z, f.w]);
  }
}
