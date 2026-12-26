/** The caves of Kakrak and their watchtower (shapes: kakrak.shape.ts, in the worker). They come and go with the valley tile they stand in, about a kilometre away. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { RAPIER } from '../../core/physics';
import { tileAt } from '../valley/format';
import type { MeshData } from './lib';
import { AREA, NICHE, TOWER, type KakrakIn, type KakrakOut } from './kakrak.shape';
/** Up to here the detailed model is shown; beyond it a step of the coarse one is smaller than a dot on the screen. */
const FINE = 300;
interface Deps {
  /** of the cliff, and of the tower */ mats: [THREE.Material, THREE.Material];
  geometry: (m: MeshData) => THREE.BufferGeometry;
  run: <T>(job: { t: 'kakrak' } & KakrakIn) => Promise<T>;
}
export class Kakrak {
  private near: THREE.Mesh[] = [];
  private mid: THREE.Mesh[] = [];
  private here = false;
  private t = 0;
  constructor(
    private g: Game,
    private d: Deps,
  ) {
    for (let z = 1680; z <= 1770; z += 10) g.world.clear.push([AREA.x0 + 30, z, 11]);
    g.world.clear.push([TOWER.x, TOWER.z, 8]); /* no plants in the cells */
    const I = tileAt(AREA.x0 + 40),
      K = tileAt(NICHE.z),
      mine = (i: number, k: number) => i === I && k === K;
    g.on('valley:enter', ({ i, k }) => {
      if (mine(i, k)) this.enter();
    });
    g.on('valley:leave', ({ i, k }) => {
      if (mine(i, k)) this.leave();
    });
  }
  private enter() {
    if (this.here) return;
    this.here = true;
    const { n, m, x0, z0 } = AREA,
      w = this.g.world,
      h = new Float32Array(n * m);
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) h[k * n + i] = w.heightAt(x0 + i * 2, z0 + k * 2);
    this.d.run<KakrakOut>({ t: 'kakrak', h }).then(
      (r) => {
        if (!this.here || this.near.length) return;
        this.near = r.near.map((q, i) => this.mesh(q, i));
        this.mid = r.mid.map((q, i) => this.mesh(q, i));
        /* drawn once from afar, so that nothing waits for the graphics card later */ for (const o of [...this.near, ...this.mid]) {
          o.frustumCulled = false;
          o.onAfterRender = () => {
            o.frustumCulled = true;
            o.onAfterRender = () => {};
          };
        }
        this.t = -0.2;
        const P = this.g.physics;
        for (const s of r.solid) P.stream(s.x, s.z, s.r, () => RAPIER.ColliderDesc.trimesh(s.pos, s.idx), 'kakrak');
        const [x, y, z, nx, nz] = r.front;
        w.setAnchor('kakrak', x + nx * 9, z + nz * 9, Math.atan2(-nx, -nz), Math.min(y, w.heightAt(x + nx * 9, z + nz * 9)) + 0.03);
      },
      (e) => {
        this.here = false;
        console.error('Kakrak', e);
      },
    );
  }
  private leave() {
    this.here = false;
    for (const o of [...this.near, ...this.mid]) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    this.near = [];
    this.mid = [];
    this.g.physics.unstream('kakrak');
  }
  /** Something small with the shader of the cliff, for the loading screen. */
  warm(): THREE.Object3D[] {
    const g = new THREE.PlaneGeometry(0.01, 0.01);
    g.setAttribute('k', new THREE.BufferAttribute(new Uint8Array(16).fill(255), 4, true));
    const m = new THREE.Mesh(g, this.d.mats[0]);
    m.castShadow = m.receiveShadow = true;
    return [m];
  }
  private mesh(d: MeshData, i: number) {
    const o = new THREE.Mesh(this.d.geometry(d), this.d.mats[i]);
    o.name = 'kakrak';
    o.castShadow = o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    this.g.scene.add(o);
    return o;
  }
  update(dt: number) {
    if (!this.near.length || (this.t += dt) < 0.2) return;
    this.t = 0;
    const c = this.g.camera.position,
      fine = Math.hypot(c.x - AREA.x0 - 40, c.z - NICHE.z) < FINE;
    for (const o of this.near) o.visible = fine;
    for (const o of this.mid) o.visible = !fine;
  }
}
