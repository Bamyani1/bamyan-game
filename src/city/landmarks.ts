/** The hand-built sights of a city of tiles, one folder each under city/<id>/landmarks/. */
import * as THREE from 'three'; import type { Game, System } from '../core/types'; import { here, type CityId } from './index';
const SIGHTS: Partial<Record<CityId, (() => Promise<{ create(g: Game): System }>)[]>> = { mazar: [() => import('./mazar/landmarks/shrine/index')], herat: [() => import('./herat/landmarks/citadel/index')] };
export function create(g: Game): System {
  const l: System[] = []; return { name: 'landmarks', async init() { for (const f of await Promise.all((SIGHTS[here.id] ?? []).map((q) => q()))) l.push(f.create(g)); await Promise.all(l.map((s) => s.init?.())); }, async warm() { const o: THREE.Object3D[] = []; for (const s of l) o.push(...((await s.warm?.()) ?? [])); return o; }, warmed() { for (const s of l) s.warmed?.(); }, update(dt) { for (const s of l) s.update?.(dt); } };
}
