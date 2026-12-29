/** One ski run with all that stands on it: the last gate, sticks along its side, and the gates of a race. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { Gates } from '../../ski/gates';
import { passes, way, type Pass, type Way } from '../../ski/mind';
import { gate, type Gate } from '../race/arch';

/** metres before its foot where the last gate stands: from there it is flat */ const HOME = 38,
  /** metres from one pair of sticks to the next */ APART = 44;
export interface About {
  /** under this name his times are kept, and those of the races */ id: string;
  name: string;
  /** in two words, and in one line */ kind: string;
  note: string;
}
export const HILLS: About[] = [
  { id: 'ski', name: 'The long run', kind: 'the lift', note: '900 metres, wide and even. The rope lift pulls you up again.' },
  { id: 'ski_north', name: 'The north run', kind: 'a jump', note: 'Gentle turns, then an edge near the end that throws you into the air.' },
  { id: 'ski_south', name: 'The south run', kind: 'steep', note: 'The steepest one, with tight bends down a gully. Brake before them.' },
];

export class Hill {
  readonly way: Way;
  /** metres from the top to the last gate */ readonly last: number;
  readonly passes: Pass[];
  private goal: Gate | null = null;
  private sticks: THREE.InstancedMesh | null = null;
  private gates: Gates | null = null;
  constructor(
    private g: Game,
    readonly about: About,
    run: { w: number; p: number[] },
    /** a lift stands on its left side */ private lift: boolean,
  ) {
    const line: { x: number; z: number }[] = [];
    for (let i = 0; i < run.p.length; i += 3) line.push({ x: run.p[i], z: run.p[i + 2] });
    this.way = way(line, run.w);
    this.last = this.way.len - HOME;
    this.passes = passes(70, this.last - 40);
  }
  finish() {
    if (this.goal) return;
    this.goal = gate(this.g, this.way.at(this.last, 0), 6.5, 4.6);
    this.g.engine.adopt(this.goal.root);
  }
  /** The last gate and the sticks. */
  show() {
    this.finish();
    this.sticks ??= this.mark();
  }
  race(on: boolean) {
    this.gates?.remove();
    this.gates = on ? new Gates(this.g, this.way, this.passes) : null;
  }
  update(dt: number, bodies: Parameters<Gates['update']>[1]) {
    this.goal?.wave(this.g.time);
    this.gates?.update(dt, bodies);
  }
  /** Sticks with red heads, so that the way is seen from above. */
  private mark() {
    const n = Math.floor(this.last / APART),
      geo = new THREE.CylinderGeometry(0.022, 0.028, 1.9, 7, 4).translate(0, 0.75, 0),
      y = geo.attributes.position,
      c = new Float32Array(y.count * 3),
      red = new THREE.Color(0xb2301f),
      wood = new THREE.Color(0x8a6a45);
    for (let i = 0; i < y.count; i++) (y.getY(i) > 1.2 ? red : wood).toArray(c, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), n),
      o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const p = this.way.at(i * APART + 3, (this.way.half + 1) * (this.lift || i % 2 ? -1 : 1));
      o.position.set(p.x, this.g.world.heightAt(p.x, p.z), p.z);
      o.rotation.set(Math.sin(i * 5.1) * 0.07, i, Math.sin(i * 3.7) * 0.07);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    m.computeBoundingSphere();
    this.g.scene.add(m);
    this.g.engine.adopt(m);
    return m;
  }
  /** `all` false: the last gate stays. */
  hide(all = true) {
    this.race(false);
    if (this.sticks) {
      this.sticks.removeFromParent();
      this.sticks.geometry.dispose();
      (this.sticks.material as THREE.Material).dispose();
      this.sticks.dispose();
      this.sticks = null;
    }
    if (!all) return;
    this.goal?.remove();
    this.goal = null;
  }
}
