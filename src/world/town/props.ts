/** Scanned prop models close by: one batched draw for all of them. The generated version is hidden while the model shows. */
import * as THREE from 'three';
import { TOWN } from '../live';
import { COOL, closing } from './lamps';
import type { Game } from '../../core/types';
import { once } from '../../core/spare';
import { ownLists } from '../../core/lists';
import { K } from './mb';
import { P } from './rooms/kinds';
import { piles } from './rooms/piles';
import { readShops } from './rooms/plan';
const S = 512,
  MAX = 384,
  SHOW = 24.5,
  HIDE = 27,
  CLOSE = 7,
  STRIDE = 20;
export interface Item {
  kind: number;
  m: THREE.Matrix4;
  x: number;
  z: number;
  col: THREE.Vector4;
  geo: THREE.BufferGeometry;
  start: number;
  n: number;
  saved: Uint16Array | Uint32Array | null;
  on: boolean;
  d: number;
}
/** Model file per kind; the second entry is a lighter copy (mesh range of the market stall) for a few metres away. */
const FILES: [number, string][] = [
  [K.TEASET, 'tea_set'],
  [K.TEAPOT, 'teapot'],
  [K.BREAD, 'bread_stack'],
  [K.POTATO, 'crate_potatoes'],
  [K.TOMATO, 'crate_tomatoes'],
  [K.ONION, 'crate_onions'],
  [K.CRATE, 'crate_wood'],
  [K.GAS, 'gas_bottle'],
  [K.BUCKET, 'bucket'],
  [K.TYRES, 'tyre_stack'],
  [K.RUG, 'carpet_flat'],
  [K.RUGHUNG, 'carpet_hung'],
  [K.RUGROLL, 'carpet_rolled'],
  [K.CART, 'hand_cart'],
  [K.KETTLE, 'kettle'],
  [K.SAMOVAR, 'samovar'],
  [K.THERMOS, 'thermos'],
  [K.POT, 'cooking_pot'],
  [K.DAMBURA, 'dambura'],
  [K.JUG, 'water_jug'],
];
const LIGHT: [number, number, number][] = [
    [K.POTATO, 3, 6],
    [K.TOMATO, 6, 10],
    [K.ONION, 10, 13],
  ],
  NOCAST = new Set<number>([K.TEASET, K.TEAPOT, K.RUG, K.BREAD, K.KETTLE, K.SAMOVAR, K.THERMOS, K.POT, K.DAMBURA, K.JUG]),
  TINT = /gas_paint|enamel/;
/** Heaps of single pieces: shown only this close. */
const PILE = 14,
  isPile = (k: number) => k >= P.POTATO;
interface Tex {
  key: string;
  img: CanvasImageSource;
  grey: boolean;
}
export function readItems(a: Float32Array, geo: THREE.BufferGeometry): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < a.length; i += STRIDE) {
    const m = new THREE.Matrix4().set(
      a[i + 4],
      a[i + 7],
      a[i + 10],
      a[i + 1],
      a[i + 5],
      a[i + 8],
      a[i + 11],
      a[i + 2],
      a[i + 6],
      a[i + 9],
      a[i + 12],
      a[i + 3],
      0,
      0,
      0,
      1,
    );
    const c = new THREE.Color().setRGB(a[i + 13] / 255, a[i + 14] / 255, a[i + 15] / 255, THREE.SRGBColorSpace);
    out.push({
      kind: a[i],
      m,
      x: a[i + 1],
      z: a[i + 3],
      col: new THREE.Vector4(c.r, c.g, c.b, a[i + 16] / 256 /* glow after the point, seed of the shop before it */),
      geo,
      start: a[i + 18],
      n: a[i + 19],
      saved: null,
      on: false,
      d: 0,
    });
  }
  return out;
}
export class Props {
  mesh: THREE.BatchedMesh | null = null;
  private near: number[] = [];
  private far: number[] = [];
  private shown: Item[] = [];
  private ids: number[] = [];
  private sig = '';
  private warm = 0;
  async load(g: Game, root: THREE.Object3D) {
    {
      const shops = readShops(g.world.anchors);
      (g.world as unknown as { shops: unknown }).shops = shops;
      g.world.live.add(TOWN, { shops });
    }
    const col: Tex[] = [],
      nor: Tex[] = [],
      parts: { kind: number; lite: boolean; g: THREE.BufferGeometry }[] = [];
    const id = (l: Tex[], t: THREE.Texture | null, mat: string, grey: boolean) => {
      if (!t?.image) return 255;
      const key = !t.name || /^Image/.test(t.name) ? mat : t.name;
      let k = l.findIndex((q) => q.key === key);
      if (k < 0) k = l.push({ key, img: t.image as CanvasImageSource, grey }) - 1;
      return k;
    };
    const take = (kind: number, scene: THREE.Object3D, a: number, b: number, lite: boolean) => {
      scene.updateMatrixWorld(true);
      const ms: THREE.Mesh[] = [];
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) ms.push(o as THREE.Mesh);
      });
      const use = ms.slice(a, b);
      let nv = 0,
        ni = 0;
      for (const m of use) {
        nv += m.geometry.attributes.position.count;
        ni += m.geometry.index!.count;
      }
      const P = new Float32Array(nv * 3),
        N = new Float32Array(nv * 3),
        U = new Float32Array(nv * 2),
        T = new Uint8Array(nv * 4),
        M = new Uint8Array(nv * 4),
        I = new Uint32Array(ni),
        v = new THREE.Vector3(),
        nm = new THREE.Matrix3(),
        c = new THREE.Color();
      let o = 0,
        q = 0;
      const box = new THREE.Box3().setFromObject(use[0]),
        mid = lite ? new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2) : new THREE.Vector3();
      for (const m of use) {
        const q0 = m.geometry,
          A = q0.attributes,
          mt = m.material as THREE.MeshStandardMaterial,
          glass = mt.transparent,
          tint = TINT.test(mt.name);
        nm.getNormalMatrix(m.matrixWorld);
        const cl = id(col, mt.map, mt.name, tint),
          nl = id(nor, mt.normalMap, mt.name, false),
          sg = glass ? -1 : 1,
          ro = mt.roughnessMap ? 0.75 : Math.max(0.2, mt.roughness);
        for (let i = 0; i < A.position.count; i++) {
          const k = o + i;
          v.fromBufferAttribute(A.position as THREE.BufferAttribute, i)
            .applyMatrix4(m.matrixWorld)
            .sub(mid)
            .toArray(P, k * 3);
          v.fromBufferAttribute(A.normal as THREE.BufferAttribute, i)
            .applyMatrix3(nm)
            .normalize()
            .multiplyScalar(sg)
            .toArray(N, k * 3);
          if (A.uv) {
            U[k * 2] = A.uv.getX(i);
            U[k * 2 + 1] = A.uv.getY(i);
          }
          c.copy(tint ? _w : mt.color);
          if (glass) c.setRGB(0.5, 0.56, 0.54);
          if (A.color) {
            c.r *= A.color.getX(i);
            c.g *= A.color.getY(i);
            c.b *= A.color.getZ(i);
          }
          T.set([Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, tint ? 255 : 0], k * 4);
          M.set([cl, nl, ro * 255, Math.min(0.5, mt.metalness) * 255], k * 4);
        }
        // glass: only the far wall is drawn, so the tea inside stays visible without blending
        const X = q0.index!;
        for (let i = 0; i < X.count; i += 3) {
          I[q++] = o + X.getX(i);
          I[q++] = o + X.getX(i + (glass ? 2 : 1));
          I[q++] = o + X.getX(i + (glass ? 1 : 2));
        }
        o += A.position.count;
      }
      const b0 = new THREE.BufferGeometry();
      b0.setAttribute('position', new THREE.BufferAttribute(P, 3));
      b0.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      b0.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      b0.setAttribute('aT', new THREE.BufferAttribute(T, 4, true));
      b0.setAttribute('aM', new THREE.BufferAttribute(M, 4));
      b0.setIndex(new THREE.BufferAttribute(I, 1));
      parts.push({ kind, lite, g: b0 });
    };
    const piles0 = piles();
    for (const t of piles0.tex) col.push({ key: t.key, img: t.img, grey: false });
    const got = await Promise.all([...FILES.map((f) => f[1]), 'market_stall_goods'].map((n) => g.assets.model(`props/${n}.glb`).catch(() => null)));
    FILES.forEach(([k], i) => {
      if (got[i]?.scene) take(k, got[i]!.scene, 0, 99, false);
    });
    const st = got[FILES.length];
    if (st?.scene) for (const [k, a, b] of LIGHT) take(k, st.scene, a, b, true);
    for (const p of piles0.geo) {
      const n = p.p.length / 3,
        b = new THREE.BufferGeometry(),
        M = new Uint8Array(n * 4),
        l = col.findIndex((t) => t.key === p.key);
      for (let i = 0; i < n; i++) M.set([l, 255, p.rough * 255, 0], i * 4);
      b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.p), 3));
      b.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.n), 3));
      b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.uv), 2));
      b.setAttribute('aT', new THREE.BufferAttribute(new Uint8Array(p.t), 4, true));
      b.setAttribute('aM', new THREE.BufferAttribute(M, 4));
      b.setIndex(new THREE.BufferAttribute(new Uint32Array(p.ix), 1));
      parts.push({ kind: p.kind, lite: p.lite, g: b });
    }
    if (!parts.length) return;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const x = cv.getContext('2d', { willReadFrequently: true })!;
    const pack = async (l: Tex[], srgb: boolean) => {
      const d = new Uint8Array(S * S * 4 * Math.max(1, l.length));
      for (const [i, t] of l.entries()) {
        x.drawImage(t.img, 0, 0, S, S);
        const p = x.getImageData(0, 0, S, S).data;
        if (t.grey) for (let k = 0; k < p.length; k += 4) p[k] = p[k + 1] = p[k + 2] = Math.min(255, Math.max(p[k], p[k + 1], p[k + 2]) * 1.25);
        d.set(p, i * S * S * 4);
        await new Promise((r) => setTimeout(r));
      }
      const q = new THREE.DataArrayTexture(d, S, S, Math.max(1, l.length));
      q.wrapS = q.wrapT = THREE.RepeatWrapping;
      q.minFilter = THREE.LinearMipmapLinearFilter;
      q.magFilter = THREE.LinearFilter;
      q.generateMipmaps = true;
      q.anisotropy = 8;
      if (srgb) q.colorSpace = THREE.SRGBColorSpace;
      q.needsUpdate = true;
      return once(q);
    };
    const mat = propMaterial(await pack(col, true), await pack(nor, false));
    g.engine.adoptMaterial(mat);
    let nv = 0,
      ni = 0;
    for (const p of parts) {
      nv += p.g.attributes.position.count;
      ni += p.g.index!.count;
    }
    const m = new THREE.BatchedMesh(MAX, nv, ni, mat);
    m.name = 'townprops';
    m.sortObjects = false;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    ownLists(m);
    for (const p of parts) {
      const k = m.addGeometry(p.g);
      (p.lite ? this.far : this.near)[p.kind] = k;
    }
    for (let i = 0; i < MAX; i++) {
      m.addInstance(0);
      m.setColorAt(i, new THREE.Vector4(1, 1, 1, 0) as never);
      m.setVisibleAt(i, false);
    }
    // shadows: light crates, and nothing for flat rugs or small tableware
    const P = THREE.BatchedMesh.prototype as unknown as { onBeforeShadow: (...a: unknown[]) => void },
      M = m as unknown as { onBeforeShadow: (...a: unknown[]) => void; onAfterShadow: () => void };
    M.onBeforeShadow = (...a) => {
      this.shown.forEach((it, i) => {
        if (NOCAST.has(it.kind) || isPile(it.kind)) m.setVisibleAt(i, false);
        else if (this.far[it.kind] !== undefined) m.setGeometryIdAt(i, this.far[it.kind]);
      });
      P.onBeforeShadow.apply(m, a);
    };
    M.onAfterShadow = () => {
      this.shown.forEach((it, i) => {
        if (NOCAST.has(it.kind) || isPile(it.kind)) m.setVisibleAt(i, true);
        else if (this.far[it.kind] !== undefined) m.setGeometryIdAt(i, this.ids[i]);
      });
    };
    m.visible = false;
    root.add(m);
    this.mesh = m;
    this.warm = 3;
  }
  private swap(it: Item, on: boolean) {
    it.on = on;
    if (!it.n) return;
    const ix = it.geo.index!,
      a = ix.array as Uint16Array | Uint32Array;
    if (on) {
      it.saved = a.slice(it.start, it.start + it.n);
      a.fill(0, it.start, it.start + it.n);
    } else if (it.saved) {
      a.set(it.saved, it.start);
      it.saved = null;
    }
    ix.addUpdateRange(it.start, it.n);
    ix.needsUpdate = true;
  }
  /** Gives the place back to the drawn version, which goes away with its stall. */
  off(it: Item) {
    this.swap(it, false);
  }
  /** items: everything in the cells around the camera. */
  update(items: Item[], x: number, y: number, z: number) {
    const m = this.mesh;
    if (!m) return;
    const l: Item[] = [];
    for (const it of items) {
      it.d = Math.hypot(it.x - x, it.m.elements[13] - y, it.z - z);
      if (this.near[it.kind] !== undefined && it.d < (isPile(it.kind) ? PILE : it.on ? HIDE : SHOW)) l.push(it);
    }
    if (l.length > MAX) {
      l.sort((a, b) => a.d - b.d);
      l.length = MAX;
    }
    const keep = new Set(l);
    for (const it of items) if (it.on !== keep.has(it)) this.swap(it, !it.on);
    const ids = l.map((it) => (it.d > (isPile(it.kind) ? 4.5 : CLOSE) ? this.far[it.kind] : undefined) ?? this.near[it.kind]),
      sig = l.map((it, i) => `${ids[i]},${it.x.toFixed(2)},${it.z.toFixed(2)},${it.m.elements[13].toFixed(2)}`).join('|');
    if (sig !== this.sig) {
      this.sig = sig;
      this.shown = l;
      this.ids = ids;
      for (let i = 0; i < MAX; i++) {
        const it = l[i];
        m.setVisibleAt(i, !!it);
        if (!it) continue;
        m.setGeometryIdAt(i, ids[i]);
        m.setMatrixAt(i, it.m);
        m.setColorAt(i, it.col as never);
      }
    }
    // drawn once under the ground after loading so the shader is ready before the first prop comes near
    if (this.warm > 0) {
      this.warm--;
      if (!l.length) {
        m.setGeometryIdAt(0, 0);
        m.setMatrixAt(0, _m.makeTranslation(x, y - 40, z));
        m.setVisibleAt(0, true);
        m.perObjectFrustumCulled = false;
        this.sig = '-';
      }
    } else m.perObjectFrustumCulled = true;
    m.visible = l.length > 0 || this.sig === '-';
  }
}
const _w = new THREE.Color(1, 1, 1),
  _m = new THREE.Matrix4();
/** vB is flat: its glow is what stands after the point. Mixed between the corners it falls just under the whole number here and there, and single dots shine like lamps. */
function propMaterial(col: THREE.Texture, nor: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.name = 'townprops';
  m.userData.snow = true;
  m.customProgramCacheKey = () => 'townprops';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { pCol: { value: col }, pNor: { value: nor } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aT,aM; varying vec2 vU; varying vec4 vT; flat varying vec4 vM,vB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv; vT=aT; vM=aM; vB=getBatchingColor(getIndirectIndex(gl_DrawID));');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vU; varying vec4 vT; flat varying vec4 vM,vB; uniform mediump sampler2DArray pCol,pNor; uniform float gNight,gDay,gShop;',
      )
      .replace(
        '#include <map_fragment>',
        'vec3 pc=texture(pCol,vec3(vU,min(vM.x,99.))).rgb; if(vM.x>254.) pc=vec3(1.); diffuseColor.rgb*=pc*vT.rgb*vT.rgb*mix(vec3(1.),vB.rgb,vT.a);',
      )
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.z/255.;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.w/255.;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `{ vec3 mn=texture(pNor,vec3(vU,min(vM.y,99.))).xyz*2.-1.; if(vM.y<254.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vU),s1=dFdy(vU); vec3 a=cross(q1,normal),b=cross(normal,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float dt=max(dot(T,T),dot(B,B)),sc=dt==0.?0.:inversesqrt(dt); normal=normalize(T*(mn.x*sc)-B*(mn.y*sc)+normal*max(mn.z,.3)); } }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `{ float nt=smoothstep(.05,.7,gNight),sd=floor(vB.a),g=fract(vB.a); vec3 warm=vec3(1.,.72,.44); if(mod(sd,2.)>.5){ nt*=smoothstep(0.,.03,${closing('sd')}-gShop); warm=2.1*(fract(sd*.618)<${COOL}?vec3(.86,.93,1.):warm); } totalEmissiveRadiance+=diffuseColor.rgb*g*(warm*nt*1.15+vec3(.8,.75,.66)*gDay*1.5*step(.58,g)); }`,
      );
  };
  return m;
}
