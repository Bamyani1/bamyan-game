import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { Hands } from '../../../life/hands';
import { once } from '../../../life/things';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { scarfOf } from '../01_night/door_things';
import { Drape } from './scarf';
/** The way home: the red scarf round his neck, and two trails in the wet grass. */
const { sin, cos, min, max } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
/** Out of his jacket, over his head, round his neck: he wears it from now on. */
export async function tie(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    H = new Hands(),
    d = new Drape(m, scarfOf().material as THREE.Material),
    l = V(0, 0, 0),
    r = V(0, 0, 0);
  let t = 0,
    worn = false,
    asked = false;
  P.setControl(false);
  const layer = P.lay((rig, dt) => {
      const out = ease(t / 0.8),
        up = ease((t - 1) / 0.7),
        down = worn ? ease((t - 2.5) / 0.6) : 0;
      H.upright = true;
      H.bend(0.08);
      if (down < 1)
        for (const i of [0, 1]) {
          const s = i ? -1 : 1,
            p = V(0.07 * s, 1.12, 0.2)
              .lerp(V(0.24 * s, 1.18, 0.42), out)
              .lerp(V(0.1 * s, 1.39, 0.22), up)
              .lerp(V(0.07 * s, 1.24, 0.24), down);
          H.body(i, p, {
            f: V(-0.3 * s - 0.2 * up * s, 0.4 + 0.3 * up, 0.8 - 0.6 * up),
            n: V(-0.6 * s, 0.5 - 0.4 * up, -0.4),
            grip: 0.7,
            quick: 10,
            w: 1 - ease((t - 3) / 0.4),
          });
        }
      H.apply(rig, dt);
      rig.lookPitch = -0.3 * (1 - up);
    }, null),
    follow = () => {
      const rig = P.rig;
      if (!rig) return;
      d.o.visible = t > 0.25 && !worn;
      if (d.o.visible) d.hang(rig.root.localToWorld(rig.palm(0, l)), rig.root.localToWorld(rig.palm(1, r)), t, 0.25 + 0.75 * ease(t / 0.7));
    },
    off = () => {
      layer.off();
      g.engine.before = g.engine.before.filter((f) => f !== follow);
      d.o.visible = false;
    };
  g.engine.before.push(follow);
  m.after(off);
  g.audio.play('cloth', { pos: P.position, vol: 0.7 });
  await m.until((dt) => {
    /* his hands stay at his neck until the cloth is there */ if (t < 2.4 || worn) t += dt;
    if (!asked && t > 1.55) {
      asked = true;
      void P.wear({ ...P.worn, scarf: 'wine' })
        .catch(() => {})
        .then(() => {
          if (!m.over) g.audio.play('cloth', { pos: P.position, vol: 0.9 });
          worn = true;
        });
    }
    return t > 3.4;
  });
  off();
  P.setControl(true);
}
const wet = once(
  () =>
    new THREE.MeshBasicMaterial({
      color: 0x1a2210,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
);
const MOST = 400,
  ROW = [-1, -0.45, 0.45, 1];
/** Trodden grass behind somebody who walks. */
export class Tread {
  private o: THREE.Mesh;
  private n = 0;
  private last = V(1e9, 0, 0);
  constructor(
    private m: Run,
    private who: () => { x: number; z: number },
    private wide: number,
  ) {
    const g = new THREE.BufferGeometry(),
      I: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 12), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MOST * 16), 4));
    for (let i = 1; i < MOST; i++)
      for (let j = 0; j < 3; j++) {
        const k = i * 4 + j;
        I.push(k - 4, k, k - 3, k - 3, k, k + 1);
      }
    g.setIndex(I);
    g.setDrawRange(0, 0);
    this.o = new THREE.Mesh(g, wet());
    this.o.frustumCulled = false;
    this.o.renderOrder = 2;
    m.g.scene.add(this.o);
    m.each(() => this.update(), true);
    m.after(() => {
      this.o.removeFromParent();
      g.dispose();
    });
  }
  private update() {
    const p = this.who(),
      d = Math.hypot(p.x - this.last.x, p.z - this.last.z);
    if (d < 0.28 || this.n >= MOST) return;
    const g = this.o.geometry,
      P = g.getAttribute('position') as THREE.BufferAttribute,
      C = g.getAttribute('color') as THREE.BufferAttribute,
      far = d > 5,
      sx = far ? 1 : -(p.z - this.last.z) / d,
      sz = far ? 0 : (p.x - this.last.x) / d,
      i = this.n++;
    ROW.forEach((r, j) => {
      const w = (r * this.wide * (0.9 + 0.2 * sin(i * 2.7 + j))) / 2,
        x = p.x + sx * w,
        z = p.z + sz * w;
      P.setXYZ(i * 4 + j, x, this.m.g.world.floorAt(x, z) + 0.03, z);
      C.setXYZW(i * 4 + j, 1, 1, 1, far || Math.abs(r) === 1 ? 0 : 0.34 + 0.08 * sin(i * 1.9));
    });
    this.last.set(p.x, 0, p.z);
    P.needsUpdate = C.needsUpdate = true;
    g.setDrawRange(0, max(0, i) * 18);
  }
}
