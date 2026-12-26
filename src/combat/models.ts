import * as THREE from 'three';
import type { Game } from '../core/types';
import { fine } from './fine';
import type { GunId } from './types';
/** A gun as an object: its moving parts and the places on it, in metres from the middle of the right palm; barrel +z, up +y. */
export interface Model {
  o: THREE.Group;
  low: THREE.Object3D | null;
  parts: Map<string, Part>;
  at(name: string): THREE.Vector3 | null;
}
export interface Part {
  o: THREE.Object3D;
  home: THREE.Vector3;
}
const FILES = ['guns/guns.glb', 'guns/guns2.glb'];
/** Names in the first file; in the second each gun is called by its id. */
const NODE: Partial<Record<GunId, string>> = { ak: 'auto', enfield: 'rifle', makarov: 'pistol', pkm: 'machine', svd: 'long', double: 'shotgun', dshk: 'heavy' };
/** Until a gun has its own form, the one that is held the same way. */
const LIKE: Partial<Record<GunId, GunId>> = {
  m4: 'ak',
  m16: 'ak',
  scar: 'ak',
  mp5: 'ak',
  m249: 'pkm',
  m24: 'svd',
  m82: 'svd',
  pump: 'double',
  m1911: 'makarov',
};
const name = (o: THREE.Object3D) => (o.userData.name as string) ?? o.name;
const seen = new WeakSet<THREE.Material>();
const find = async (g: Pick<Game, 'assets'>, node: string) => {
  for (const f of FILES) {
    const m = await g.assets.model(f);
    m?.scene.traverse((q) => {
      const x = (q as THREE.Mesh).material as THREE.Material | undefined;
      if (x && !seen.has(x)) {
        seen.add(x);
        fine(x);
      }
    });
    const o = m?.scene.children.find((q) => name(q) === node);
    if (o) return { o, low: m!.scene.children.find((q) => name(q) === `${node}_low`) ?? null };
  }
  return null;
};
export async function gunModel(g: Pick<Game, 'assets'>, id: GunId): Promise<Model> {
  const f = (await find(g, NODE[id] ?? id)) ?? (await find(g, NODE[LIKE[id]!] ?? LIKE[id]!));
  if (!f) throw new Error(`no gun ${id}`);
  const o = new THREE.Group(),
    body = f.o.clone(true),
    parts = new Map<string, Part>(),
    marks = new Map<string, THREE.Vector3>();
  o.name = `gun_${id}`;
  o.add(body);
  body.position.set(0, 0, 0);
  for (const c of body.children) {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = c.receiveShadow = true;
      parts.set(name(c), { o: c, home: c.position.clone() });
    } else marks.set(name(c), c.position.clone());
  }
  const low = f.low?.clone(true) ?? null;
  if (low) {
    low.position.set(0, 0, 0);
    low.visible = false;
    low.traverse((q) => {
      q.castShadow = q.receiveShadow = true;
    });
    o.add(low);
  }
  return { o, low, parts, at: (n) => marks.get(n) ?? null };
}
/** The plain one for some steps away. */
export const plain = (m: Model, on: boolean) => {
  if (!m.low || m.low.visible === on) return;
  m.low.visible = on;
  m.o.children[0].visible = !on;
};
