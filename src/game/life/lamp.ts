/** A bulb on a pole over a stall, in cities that are lit at night. The light itself is one of the real lights of world/valley/night.ts, which looks for the nearest `stalls`. */
import * as THREE from "three";
import type { Game } from "../../core/types";
import { mats, mesh, once, rod, std } from "./things";
const BULB = {
  on: once(() =>
    std(0xfff2dc, 1, { emissive: 0xffc68a, emissiveIntensity: 3 }),
  ),
  off: once(() => std(0xe8e4da, 0.4)),
};
/** Keys of Live that no tile has. */
let next = 1e6;
export class StallLamp {
  private key = next++;
  private glass: THREE.Mesh;
  private lit = false;
  constructor(
    private w: Game["world"],
    root: THREE.Group,
    [x, y, z]: readonly [number, number, number],
    side: number,
    off: number,
  ) {
    const M = mats(),
      px = x + side * 1.25,
      pz = z + 0.55,
      arm = new THREE.Vector3(x - px, 0, z - pz);
    mesh(rod(0.02, y + 0.42, 8), M.wood, px, (y + 0.42) / 2, pz, root);
    mesh(
      rod(0.012, arm.length(), 6),
      M.iron,
      (x + px) / 2,
      y + 0.38,
      (z + pz) / 2,
      root,
    ).quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      arm.normalize(),
    );
    mesh(rod(0.004, 0.3, 5), M.dark, x, y + 0.23, z, root);
    mesh(rod(0.016, 0.05, 10), M.dark, x, y + 0.065, z, root);
    this.glass = mesh(
      new THREE.SphereGeometry(0.038, 14, 10),
      BULB.off(),
      x,
      y,
      z,
      root,
    );
    for (const o of root.children.slice(-5)) o.castShadow = false;
    const p = this.glass.getWorldPosition(new THREE.Vector3());
    w.live.add(this.key, {
      stalls: new Float32Array([p.x, p.y - 0.06, p.z, off]),
    });
  }
  light(on: boolean) {
    if (on === this.lit) return;
    this.lit = on;
    this.glass.material = on ? BULB.on() : BULB.off();
  }
  remove() {
    this.w.live.drop(this.key);
  }
}
