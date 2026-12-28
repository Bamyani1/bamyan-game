import * as THREE from 'three';
import type { Engine } from '../core/engine';

/** joints of a body, texels in a row of the picture, bodies in it */
const J = 100,
  W = J * 4,
  MEN = 128;
/** One skeleton of one person and the meshes that hang on it. */
interface Body {
  root: () => THREE.Object3D;
  sk: THREE.Skeleton;
  ms: THREE.SkinnedMesh[];
  /** works out the matrices; false when nothing has moved */ pose: () => boolean;
  /** its row, or -1 */ at: number;
  seen: boolean;
  /** it or a thing in its hands may be seen */ near: boolean;
  /** one of its meshes is switched on */ on: boolean;
  /** pictures since somebody saw it */ idle: number;
  /** no row was free: it keeps a picture of its own */ alone: boolean;
}

// People have no bind matrix of their own (it is 1), so one free number in it says where the bones of this person begin. All others have 0 there.
{
  const C = THREE.ShaderChunk as Record<string, string>,
    cut = (k: string, a: string, b: string) => {
      if (!C[k].includes(a)) console.error('bones patch missed', k, a);
      C[k] = C[k].replace(a, b);
    };
  cut('skinning_pars_vertex', 'int j = int( i ) * 4;', 'int j = ( int( i ) + int( bindMatrix[ 0 ][ 3 ] + 0.5 ) ) * 4;');
  cut(
    'skinning_vertex',
    'vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );',
    'vec4 skinVertex = vec4( ( bindMatrix * vec4( transformed, 1.0 ) ).xyz, 1.0 );',
  );
  cut(
    'skinnormal_vertex',
    'skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;',
    'mat4 bindOnly = bindMatrix; bindOnly[ 0 ][ 3 ] = 0.0; skinMatrix = bindMatrixInverse * skinMatrix * bindOnly;',
  );
}

/** The bones of everybody who is drawn on his own, in one shared picture. It goes to the graphics chip once, before anything is drawn.
 *  With a picture for each person the bazaar sent 30 to 50 of them, each in the middle of a shadow map, which the chip had to put away and fetch back every time. */
class Frames {
  private data = new Float32Array(W * 4 * MEN);
  private tex = new THREE.DataTexture(this.data, W, MEN, THREE.RGBAFormat, THREE.FloatType);
  private rows: (Body | null)[] = new Array<Body | null>(MEN).fill(null);
  private all = new Set<Body>();
  private of = new WeakMap<THREE.Skeleton, Body>();
  private e: Engine | null = null;
  private sent = false;
  private last = -1;
  /** tests: how often somebody was drawn whom step() had not seen coming, each time one more upload */ late = 0;
  constructor() {
    this.tex.needsUpdate = true;
    this.tex.onUpdate = () => {
      this.sent = true;
      this.last = -1;
    };
  }
  open(e: Engine) {
    if (this.e) return;
    this.e = e;
    e.placed.push(() => this.step());
    e.drawn.push(() => this.back());
  }
  /** From now on this skeleton has its place in the shared picture. */
  join(root: () => THREE.Object3D, sk: THREE.Skeleton, pose: () => boolean) {
    if (sk.bones.length > J) {
      sk.update = () => {
        if (pose() && sk.boneTexture) sk.boneTexture.needsUpdate = true;
      };
      return;
    }
    const b: Body = { root, sk, ms: [], pose, at: -1, seen: false, near: false, on: false, idle: 0, alone: false };
    this.of.set(sk, b);
    this.all.add(b);
    sk.boneTexture = this.tex;
    sk.update = () => {
      this.all.add(b);
      if (this.need(b) && !b.alone) {
        this.late++;
        this.send();
      }
    };
    sk.dispose = () => {
      this.all.delete(b);
      this.leave(b);
      if (b.alone) sk.boneTexture?.dispose();
    };
  }
  /** Hangs a mesh on a skeleton. */
  bind(m: THREE.SkinnedMesh, sk: THREE.Skeleton) {
    m.bindMode = THREE.DetachedBindMode;
    m.bind(sk, ONE);
    const b = this.of.get(sk);
    if (!b) return;
    b.ms.push(m);
    m.bindMatrix.elements[3] = Math.max(0, b.at) * J;
  }
  /** Taken off for good. */
  strip(m: THREE.SkinnedMesh) {
    m.removeFromParent();
    const l = this.of.get(m.skeleton)?.ms,
      i = l?.indexOf(m) ?? -1;
    if (i >= 0) l!.splice(i, 1);
  }
  private leave(b: Body) {
    if (b.at >= 0) this.rows[b.at] = null;
    b.at = -1;
  }
  /** Its bones as they are now, in its row. True when something has changed there. */
  private need(b: Body) {
    const moved = b.pose();
    if (b.alone) {
      if (moved) b.sk.boneTexture!.needsUpdate = true;
      return moved;
    }
    if (b.at >= 0 && !moved) return false;
    if (b.at < 0) {
      let at = this.rows.indexOf(null);
      if (at < 0) {
        const old = this.rows.find((q) => q && !q.seen);
        if (old) {
          at = old.at;
          this.leave(old);
        }
      }
      if (at < 0) {
        b.alone = true;
        b.sk.boneTexture = null;
        b.sk.computeBoneTexture();
      } else {
        b.at = at;
        this.rows[at] = b;
      }
      for (const m of b.ms) m.bindMatrix.elements[3] = Math.max(0, at) * J;
      if (b.alone) return true;
    }
    this.data.set(b.sk.boneMatrices!, b.at * W * 4);
    this.last = Math.max(this.last, b.at);
    return true;
  }
  /** Only the rows up to the last one that changed. */
  private send() {
    if (this.sent) (this.tex.image as { height: number }).height = this.last + 1;
    this.tex.needsUpdate = true;
  }
  private shown(o: THREE.Object3D | null) {
    while (o) {
      if (!o.visible) return false;
      if (o === this.e!.scene) return true;
      o = o.parent;
    }
    return false;
  }
  /** Can the graphics chip draw it already? */
  drawn(m: THREE.Mesh) {
    return !this.e || this.e.gate.has(m);
  }
  private away: THREE.Object3D[] = [];
  /** Everybody is there again for the rest of the game. */ private back() {
    for (const o of this.away) o.visible = true;
    this.away.length = 0;
  }
  /** Once in each picture, when everybody stands where they will be drawn. Who can be seen neither in the picture nor by a shadow map is hidden while it is drawn: three.js asks every single part of a visible person, once for each of them. */
  private step() {
    this.back();
    const v = this.e!.view,
      near: Body[] = [],
      on = (m: THREE.SkinnedMesh) => m.visible && !!m.parent?.visible;
    let any = false;
    for (const b of this.all) {
      b.seen = b.near = false;
      b.on = b.ms.some(on);
      const o = b.root();
      if (o.visible && this.shown(o)) near.push(b);
    }
    for (let pass = -1; pass < 3; pass++) {
      v.look(pass);
      for (const b of near) {
        if (b.seen || (b.near && !b.on)) continue;
        const e = b.root().matrixWorld.elements,
          x = e[12],
          y = e[13] + 0.9 * e[5],
          z = e[14];
        b.near ||= v.ball(x, y, z, 4);
        if (b.near && b.on && (pass < 0 || b.ms.some((m) => m.castShadow && on(m)))) b.seen = v.ball(x, y, z, 1.7);
      }
    }
    for (const b of this.all)
      if (b.seen) b.idle = 0;
      else if (b.at >= 0 && ++b.idle > 30) this.leave(b);
    for (const b of near) if (b.seen && this.need(b) && !b.alone) any = true;
    for (const b of near)
      if (!b.near && !v.all && b.ms.every((m) => !on(m) || (m as { gateOk?: unknown }).gateOk === m.material)) {
        const o = b.root();
        if (o.visible) {
          o.visible = false;
          this.away.push(o);
        }
      }
    if (any) {
      this.send();
      this.e!.renderer.initTexture(this.tex);
    }
  }
}
const ONE = new THREE.Matrix4();
export const frames = new Frames();
