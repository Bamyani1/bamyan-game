import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { inside, picture } from './picture';
import { get } from './get';
import { small } from './blob';
/** Paths are relative to public/assets. Everything is cached; a missing file resolves to null and is reported once. */
export class Assets {
  private gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(inside);
  private models = new Map<string, Promise<GLTF | null>>();
  private texs = new Map<string, Promise<THREE.Texture | null>>();
  missing: string[] = [];
  anisotropy = 8;
  /** called with each model that has loaded */ ready?: (root: THREE.Object3D) => void;
  base = `${import.meta.env.BASE_URL}assets/`;
  model(path: string) {
    let p = this.models.get(path);
    if (!p) {
      p = get(this.base + path)
        .then(async (r) => {
          if (!r.ok) throw new Error(`${path} ${r.status}`);
          return this.gltf.parseAsync(await r.arrayBuffer(), THREE.LoaderUtils.extractUrlBase(this.base + path));
        })
        .then((g) => {
          g.scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = m.receiveShadow = true;
              for (const k of [m.material].flat() as THREE.MeshStandardMaterial[]) if (k.map) k.map.anisotropy = this.anisotropy;
            }
          });
          if (!path.startsWith('props/')) /* most of their pictures go into one sheet, never to the chip themselves */ this.ready?.(g.scene);
          return g;
        })
        .catch(() => {
          this.missing.push(path);
          console.warn('missing model', path);
          return null;
        });
      this.models.set(path, p);
    }
    return p;
  }
  /** Independent copy that shares geometry and materials; works for skinned meshes. */
  async instance(path: string) {
    const g = await this.model(path);
    return g ? (skClone(g.scene) as THREE.Group) : null;
  }
  /** flip: first row at the bottom, as three.js has it. */
  texture(path: string, srgb = false, repeat = true, flip = true) {
    const k = path + srgb + repeat + flip;
    let p = this.texs.get(k);
    if (!p) {
      p = picture(this.base + path, flip)
        .then((t) => {
          if (srgb) t.colorSpace = THREE.SRGBColorSpace;
          if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = this.anisotropy;
          return t;
        })
        .catch(() => {
          this.missing.push(path);
          console.warn('missing texture', path);
          return null;
        });
      this.texs.set(k, p);
    }
    return p;
  }
  /** PBR set textures/<name>_{col,nor,arm}.{ext}. Extension comes from the manifest. */
  async pbr(name: string, opts: THREE.MeshStandardMaterialParameters & { tile?: number; /** as the ground shows it, 1024 dots a side */ low?: boolean } = {}) {
    const ext = await this.ext(name);
    const { tile, low, ...o } = opts,
      at = (k: string) => (low ? small(name, k, ext, 1024) : `textures/${name}_${k}.${ext}`);
    const [c, n, a] = await Promise.all([
      this.texture(at('col'), true),
      this.texture(at('nor')),
      this.texture(at('arm')),
    ]);
    const use = (t: THREE.Texture | null) => {
      if (!t || !tile) return t;
      const s = t.source,
        v = s.version,
        k = t.clone();
      s.version = v;
      /* it is the same picture: it does not go to the graphics chip again, where it may have been let go (spare.ts) */ k.repeat.set(1 / tile, 1 / tile);
      return k;
    };
    return new THREE.MeshStandardMaterial({ map: use(c), normalMap: use(n), roughnessMap: use(a), aoMap: null, roughness: a ? 1 : 0.95, metalness: 0, ...o });
  }
  private man?: Promise<Record<string, string>>;
  /** textures/<name>_* extension. */
  async ext(name: string) {
    this.man ??= get(this.base + 'manifest_props.json')
      .then((r) => r.text())
      .then((t) => {
        const m: Record<string, string> = {};
        for (const [, n, e] of t.matchAll(/textures\/([\w-]+)_col\.(\w+)/g)) m[n] = e;
        return m;
      })
      .catch(() => ({}));
    return (await this.man)[name] ?? 'webp';
  }
}
