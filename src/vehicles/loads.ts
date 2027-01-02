import * as THREE from 'three';
import type { Game } from '../core/types';

/** What is tied on the roof: bundles, bedding, sacks and rugs (vehicles/loads.glb), shapes named after the file of the car they fit. */
export class Loads {
  all: { file: string; g: THREE.BufferGeometry; mat?: THREE.Material }[] = [];
  mat: THREE.Material | null = null;
  async init(g: Game) {
    const m = await g.assets.model('vehicles/loads.glb');
    m?.scene.traverse((o) => {
      const e = o as THREE.Mesh;
      if (!e.isMesh) return;
      this.all.push({ file: e.name.replace(/\d+$/, ''), g: e.geometry });
      this.mat = e.material as THREE.Material;
    });
  }
  /** A load for this car, or -1: r from 0 to 1 decides, `full` is the share that carries one. */
  pick(file: string, r: number, full = 0.6) {
    const n = this.all.filter((l) => l.file === file).length;
    if (!n || r >= full) return -1;
    return this.all.findIndex((l) => l.file === file) + Math.floor((r / full) * n);
  }
  /** One with its own material, never picked by chance: gives its number. */
  add(file: string, g: THREE.BufferGeometry, mat: THREE.Material) {
    return this.all.push({ file, g, mat }) - 1;
  }
  mesh(i: number) {
    const mat = this.all[i]?.mat ?? this.mat;
    if (!this.all[i] || !mat) return null;
    const m = new THREE.Mesh(this.all[i].g, mat);
    m.receiveShadow = true;
    return m;
  }
}
