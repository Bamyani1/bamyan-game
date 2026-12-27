import * as THREE from 'three';
import { ownLists } from '../core/lists';
import type { Engine } from '../core/engine';

/** joints of a body, texels in a row of bones, people, and room for the points and triangle corners of one body */
const J = 80,
  W = J * 4,
  MEN = 160,
  V = 2400,
  I = 9000;
/** One person further away: `on` in the picture, `cast` in the shadow maps, `stale` when the bones have moved. */
export interface Far {
  on: boolean;
  cast: boolean;
  stale: boolean;
  leave(): void;
}
interface Man extends Far {
  at: number;
  root: THREE.Object3D;
  bones: (out: Float32Array, at: number) => void;
  /** bits: picture, nearest shadow map, the other shadow maps */ seen: number;
}

/** Bones from one shared picture, a row for each person. */
const VERT = /* glsl */ `attribute vec4 aJ, aW; uniform highp sampler2D tBones;
mat4 gBone(float j, int y) { int x = int(j) * 4; return mat4(texelFetch(tBones, ivec2(x, y), 0), texelFetch(tBones, ivec2(x + 1, y), 0), texelFetch(tBones, ivec2(x + 2, y), 0), texelFetch(tBones, ivec2(x + 3, y), 0)); }`;
/** The light of the night sky and of walls close by, as in dress(): without it people turned dark a few steps away. */
const NIGHT = /* glsl */ `#ifdef USE_CSM
outgoingLight += reflectedLight.indirectDiffuse * 2.6 * (1.0 - gF);
#endif
{ float dk = pow(1.0 - gDay, 6.0), e = 1.0 - saturate(dot(normal, normalize(vViewPosition))), up = 0.4 + 0.6 * saturate(dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
outgoingLight += dk * vec3(0.62, 0.78, 1.0) * (diffuseColor.rgb * 0.085 * up + 0.06 * gEdge * e * e * e * up); }
#include <opaque_fragment>`;
function skin<M extends THREE.Material>(m: M, bones: THREE.Texture) {
  m.onBeforeCompile = (s) => {
    s.uniforms.tBones = { value: bones };
    const after = (k: string, code: string) => {
      s.vertexShader = s.vertexShader.replace(`#include <${k}>`, `#include <${k}>\n${code}`);
    };
    after('batching_pars_vertex', VERT);
    after(
      'batching_vertex',
      'int gY = int(getIndirectIndex(gl_DrawID)); mat4 gSk = gBone(aJ.x, gY) * aW.x + gBone(aJ.y, gY) * aW.y + gBone(aJ.z, gY) * aW.z + gBone(aJ.w, gY) * aW.w;',
    );
    after('beginnormal_vertex', 'objectNormal = mat3(gSk) * objectNormal;');
    after('begin_vertex', 'transformed = (gSk * vec4(transformed, 1.0)).xyz;');
    after('color_vertex', 'vColor.rgb *= vColor.rgb;'); // stored as square roots
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gDay, gEdge;').replace('#include <opaque_fragment>', NIGHT);
  };
  m.customProgramCacheKey = () => 'throng';
  return m;
}
/** The points of one body in the small form the shared buffers have. */
export function pack(P: number[], N: number[], C: number[], Jo: number[], We: number[], idx: number[]) {
  const n = P.length / 3;
  if (n > V || idx.length > I || Jo.some((j) => j >= J)) return null;
  const g = new THREE.BufferGeometry(),
    no = new Int8Array(n * 4),
    co = new Uint8Array(n * 4).fill(255),
    jo = Uint8Array.from(Jo),
    we = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    let sum = 0,
      top = 0;
    for (let k = 0; k < 4; k++) {
      const w = (we[i * 4 + k] = Math.round(We[i * 4 + k] * 255));
      sum += w;
      if (w > we[i * 4 + top]) top = k;
    }
    we[i * 4 + top] += 255 - sum;
    for (let k = 0; k < 3; k++) {
      no[i * 4 + k] = Math.round(N[i * 3 + k] * 127);
      co[i * 4 + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, C[i * 3 + k]))) * 255);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(no, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(co, 4, true));
  g.setAttribute('aJ', new THREE.BufferAttribute(jo, 4));
  g.setAttribute('aW', new THREE.BufferAttribute(we, 4, true));
  g.setIndex(idx);
  return g;
}

/** Everybody a few steps away and further, drawn in one call. Alone, each took a draw call and an upload of bones in the picture and again in every shadow map. */
export class Throng extends THREE.BatchedMesh {
  private men: (Man | null)[] = new Array(MEN).fill(null);
  private ids: string[] = new Array(MEN).fill('');
  /** free places, the longest free first */ private free: number[] = [];
  private bones = new Float32Array(W * 4 * MEN);
  private tex: THREE.DataTexture;
  private sent = false;
  constructor(private e: Engine) {
    super(MEN, MEN * V, MEN * I, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
    this.tex = new THREE.DataTexture(this.bones, W, MEN, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.tex.onUpdate = () => {
      this.sent = true;
    };
    this.name = 'throng';
    const m = this.material as THREE.MeshStandardMaterial;
    m.name = 'crowd';
    skin(m, this.tex);
    this.customDepthMaterial = skin(new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }), this.tex);
    const none = pack([0, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0])!;
    for (let i = 0; i < MEN; i++) {
      this.addGeometry(none, V, I);
      this.addInstance(i);
      this.setVisibleAt(i, false);
      this.free.push(i);
    }
    this.perObjectFrustumCulled = this.sortObjects = this.frustumCulled = false;
    this.castShadow = this.receiveShadow = true;
    this.matrixAutoUpdate = false;
    this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.raycast = () => {};
    ownLists(this);
    e.placed.push(() => this.step());
  }
  /** Takes a person in; null when there is no place left. `id` names file and colours: who comes back in the same clothes needs no new upload. */
  join(id: string, geo: THREE.BufferGeometry, root: THREE.Object3D, bones: Man['bones']): Far | null {
    if (!this.free.length) return null;
    let k = this.free.findIndex((i) => this.ids[i] === id);
    if (k < 0) k = 0;
    const at = this.free.splice(k, 1)[0];
    if (this.ids[at] !== id) {
      this.ids[at] = id;
      this.setGeometryAt(at, geo);
    }
    const m: Man = {
      at,
      root,
      bones,
      on: false,
      cast: false,
      stale: true,
      seen: 0,
      leave: () => {
        if (this.men[at] !== m) return;
        this.men[at] = null;
        this.setVisibleAt(at, false);
        this.free.push(at);
      },
    };
    this.men[at] = m;
    return m;
  }
  private shown(o: THREE.Object3D | null) {
    while (o) {
      if (!o.visible) return false;
      if (o === this.e.scene) return true;
      o = o.parent;
    }
    return false;
  }
  /** Once in each picture, when everybody stands where they will be drawn. */
  private step() {
    const v = this.e.view;
    let last = -1;
    for (const m of this.men) if (m) m.seen = (m.on || m.cast) && this.shown(m.root) ? 8 : 0;
    for (const near of [false, true]) {
      v.look(near ? 0 : -1);
      for (const m of this.men)
        if (m && m.seen && (near ? m.cast : m.on)) {
          const e = m.root.matrixWorld.elements,
            ball = v.ball(e[12], e[13] + 0.9 * e[5], e[14], 1.7);
          if (near) m.seen |= ball ? 6 : 4;
          else if (ball) m.seen |= 1;
        }
    }
    for (const m of this.men)
      if (m && m.seen & 7) {
        this.setMatrixAt(m.at, m.root.matrixWorld);
        if (m.stale) {
          m.stale = false;
          m.bones(this.bones, m.at * W * 4);
          last = Math.max(last, m.at);
        }
      }
    if (last >= 0) {
      if (this.sent) (this.tex.image as { height: number }).height = last + 1;
      /* only the rows up to the last one that changed */ this.tex.needsUpdate = true;
      this.e.renderer.initTexture(this.tex); /* now, not in the middle of a shadow map */
    }
  }
  private choose(bit: number) {
    for (const m of this.men) if (m) this.setVisibleAt(m.at, (m.seen & bit) !== 0);
  }
  override onBeforeRender(...a: Parameters<THREE.BatchedMesh['onBeforeRender']>) {
    this.choose(1);
    super.onBeforeRender(...a);
  }
  override onBeforeShadow(...a: Parameters<THREE.BatchedMesh['onBeforeShadow']>) {
    this.choose(a[3] === this.e.csm.lights[0].shadow.camera ? 2 : 4);
    super.onBeforeShadow(...a);
  }
}
let one: Throng | null = null;
export const throng = () => one;
export function openThrong(e: Engine) {
  if (!one) {
    one = new Throng(e);
    e.scene.add(one);
  }
  return one;
}
