import * as THREE from 'three';
import type { Game, NpcModel, System } from './types';
const FOLK: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c', 'boy', 'looter_a', 'looter_b'];
const nap = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms));
/** Builds shaders and hands textures to the graphics chip while the loading screen is up. Otherwise each new thing stops the picture when it first comes into view. */
export async function warm(g: Game, sys: System[], step: (k: number) => void) {
  const R = g.engine.renderer, props = (R as unknown as { properties: { get(o: object): Record<string, any> } }).properties, extra = new THREE.Group(), p = g.camera.position;
  // one of everybody and of everything that drives: they are not in the scene yet
  const folk = FOLK.flatMap((model, i) => [0, 1].map((look) => { try { return g.npcs.spawn({ model, look, x: p.x + i, z: p.z + 30, id: `warm_${model}_${look}` } as never); } catch { return null; } }));
  for (const s of sys) for (const o of (await s.warm?.()) ?? []) extra.add(o);
  for (let t = 0; t < 40 && folk.some((n) => n && !(n as unknown as { rig: unknown }).rig); t++) await nap(50);
  try {
    g.engine.adopt(g.scene); g.engine.adopt(extra); const was = R.getRenderTarget(); R.setRenderTarget(g.engine.target); /* shaders differ between picture and screen */
    const jobs: Promise<unknown>[] = [R.compileAsync(g.scene, g.camera), R.compileAsync(extra, g.camera, g.scene)];
    // things with a shadow shader of their own
    const fog = g.scene.fog, cast: THREE.Mesh[] = []; g.scene.fog = null; for (const root of [g.scene, extra]) root.traverse((o) => { if (o.castShadow && o.customDepthMaterial) cast.push(o as THREE.Mesh); }); for (const o of cast) { const keep = o.material, m = [keep].flat()[0], d = o.customDepthMaterial!; d.side = m.shadowSide ?? (m.side === THREE.DoubleSide ? THREE.DoubleSide : m.side === THREE.FrontSide ? THREE.BackSide : THREE.FrontSide); const kids = o.children; o.children = []; o.material = d; R.compile(o, g.camera, g.scene); o.material = keep; o.children = kids; } g.scene.fog = fog; R.setRenderTarget(was); step(0.2); await Promise.race([Promise.all(jobs), nap(15000)]); step(0.5);
    const tex = new Set<THREE.Texture>(); for (const root of [g.scene, extra]) root.traverse((o) => { for (const m of [(o as THREE.Mesh).material].flat()) if (m) { for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture) tex.add(v as THREE.Texture); for (const u of Object.values(props.get(m).uniforms ?? {}) as THREE.IUniform[]) if (u?.value?.isTexture) tex.add(u.value); } });
    const todo = [...tex].filter((q) => !(q as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !(q as THREE.DepthTexture).isDepthTexture && q.version > 0 && !props.get(q).__webglTexture);
    // pictures are unpacked beside each other, a few ahead of the one being handed over
    const open = todo.map(() => null as Promise<unknown> | null), look = (i: number) => (open[i] ??= Promise.resolve((todo[i].image as HTMLImageElement | null)?.decode?.()).catch(() => null)); let t = performance.now();
    for (let i = 0; i < todo.length; i++) { for (let k = i; k < Math.min(todo.length, i + 12); k++) void look(k); await look(i); try { R.initTexture(todo[i]); } catch (e) { console.warn('texture', todo[i].name, e); } if (performance.now() - t > 30) { step(0.5 + (0.5 * i) / todo.length); await nap(); t = performance.now(); } }
  } catch (e) { console.warn('warm-up', e); }
  for (const n of folk) n?.remove(); for (const s of sys) s.warmed?.();
}
