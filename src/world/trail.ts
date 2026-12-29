/** Fresh tyre marks of fast cars: off the highway, up the dirt road and on to the hidden race track. The only sign of it before he has found it. */
import * as THREE from 'three';
import type { Game, System } from '../core/types';
import type { Track } from './racetrack';
/** seen from so far, m */ const NEAR = 260,
  /** half the distance between the wheels of a car, half the width of a tyre, m */ WHEEL = 0.8,
  TYRE = 0.15,
  /** the cars that came: metres right of the middle, how far they swing about it, and how fresh the marks are */ CARS: [lane: number, swing: number, fresh: number][] = [
    [0.25, 0.35, 1],
    [-0.35, 0.5, 0.75],
    [0.05, 0.8, 0.55],
  ],
  SOIL = new THREE.Color(0x4a3826),
  RUBBER = new THREE.Color(0x0b0b0c),
  DUST = new THREE.Color(0xa58d69);
/** Blocks of a sporty tyre, two grooves along it. */
function tread() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#7d7d7d';
  x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#fff';
  x.lineWidth = 3.4;
  for (let y = -32; y < 96; y += 8) {
    x.beginPath();
    x.moveTo(3, y + 14);
    x.lineTo(32, y);
    x.lineTo(61, y + 14);
    x.stroke();
  }
  x.fillStyle = '#222';
  for (const u of [20, 41]) x.fillRect(u, 0, 3, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const wave = (s: number, k: number) => Math.sin(s * 0.045 + k * 2.1) * 0.6 + Math.sin(s * 0.113 + k * 4.7) * 0.4,
  patch = (s: number, k: number) => 0.62 + 0.38 * Math.sin(s * 0.31 + k) * Math.sin(s * 0.073 + k * 3);
class Trail implements System {
  name = 'trail';
  private mesh: THREE.Mesh | null = null;
  private wait = 0;
  constructor(
    private g: Game,
    private t: Track,
  ) {}
  private build() {
    const W = this.g.world,
      w = this.t.way,
      n = w.length / 2,
      p: number[] = [],
      c: number[] = [],
      uv: number[] = [],
      ix: number[] = [],
      q = new THREE.Color(),
      /* an old road is a strip that bridges the bumps below it (strips.ts): as high as the highest of them near by */ crown = (x: number, z: number, yaw: number) => {
        let y = -1e9;
        for (const u of [-3, 0, 3])
          for (const v of [-1.5, 0, 1.5]) y = Math.max(y, W.heightAt(x + Math.sin(yaw) * u + Math.cos(yaw) * v, z + Math.cos(yaw) * u - Math.sin(yaw) * v));
        return y + 0.03;
      };
    CARS.forEach(([lane, swing, fresh], k) => {
      for (const side of [-WHEEL, WHEEL])
        for (let i = 0; i < n; i++) {
          const a = Math.max(0, i - 1) * 2,
            b = Math.min(n - 1, i + 1) * 2,
            yaw = Math.atan2(w[b] - w[a], w[b + 1] - w[a + 1]),
            off = lane + side + swing * wave(i * 2, k),
            x = w[i * 2],
            z = w[i * 2 + 1],
            tar = W.surfaceAt(x, z) === 'asphalt',
            on = tar && this.t.has(x, z),
            ends = Math.min(1, i / 8, (n - 1 - i) / 24);
          q.copy(on ? DUST : tar ? RUBBER : SOIL);
          for (const e of [-TYRE, TYRE]) {
            const X = x - Math.cos(yaw) * (off + e),
              Z = z + Math.sin(yaw) * (off + e);
            p.push(X, (tar && !on ? crown(X, Z, yaw) : W.heightAt(X, Z)) + 0.025, Z);
            c.push(q.r, q.g, q.b, ends * fresh * patch(i * 2 + side, k) * (on ? 0.3 : 0.75));
            uv.push(e < 0 ? 0 : 1, (i * 2) / 0.45);
          }
          const o = p.length / 3;
          if (i) ix.push(o - 4, o - 3, o - 2, o - 2, o - 3, o - 1);
        }
    });
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    s.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    s.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    s.setIndex(ix);
    const m = (this.mesh = new THREE.Mesh(
      s,
      new THREE.MeshStandardMaterial({
        alphaMap: tread(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      }),
    ));
    m.receiveShadow = true;
    m.renderOrder = 3;
    m.name = 'trail';
    this.g.scene.add(m);
    this.g.engine.adopt(m);
  }
  private drop() {
    const m = this.mesh!,
      a = m.material as THREE.MeshStandardMaterial;
    m.removeFromParent();
    m.geometry.dispose();
    a.alphaMap!.dispose();
    a.dispose();
    this.mesh = null;
  }
  update(dt: number) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.5;
    const { x, z } = this.g.camera.position,
      w = this.t.way,
      W = this.g.world;
    let d = Infinity;
    for (let i = 0; i < w.length; i += 40) d = Math.min(d, Math.hypot(w[i] - x, w[i + 1] - z));
    if (this.mesh && d > NEAR * 2) this.drop();
    else if (!this.mesh && d < NEAR && [0, w.length / 2, w.length - 2].every((i) => W.known(w[i & ~1], w[(i & ~1) + 1]))) this.build();
  }
}
export const create = (g: Game): System => (g.world.tracks[0]?.way.length ? new Trail(g, g.world.tracks[0]) : { name: 'trail' });
