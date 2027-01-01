import * as THREE from 'three';
import { get } from './get';
import { packed } from './blob';
import { unpack } from './unpack';
import type { GLTFLoaderPlugin, GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** Loads a picture and unpacks it beside the game. An <img> would be unpacked in the game's own time when it goes to the graphics chip, about 75 ms for 2048 x 2048. flip: first row at the bottom, as TextureLoader has it. */
export async function picture(url: string, flip = true) {
  const { bytes, type } = await packed(url),
    t = new THREE.Texture(await unpack(bytes, type, flip ? 'flipY' : 'none'));
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}
/** The build takes a picture that several models hold out of them, see tools/pack/plugin.mjs. */ const SHARED = 'shared/',
  loose = new Map<string, Promise<ArrayBuffer>>();
async function among(url: string) {
  let p = loose.get(url);
  if (!p) {
    loose.set(url, (p = get(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url} ${r.status}`))))));
    setTimeout(() => loose.delete(url), 120000);
  }
  return (await p).slice(0);
}
/** Pictures inside a model file, unpacked straight from its bytes. GLTFLoader makes an address for each one and loads that, and every address is a question to the browser that the game stands still for: 1.6 s of the loading time. */
export function inside(parser: GLTFParser): GLTFLoaderPlugin {
  const old = parser.loadImageSource.bind(parser),
    ready = new Map<number, Promise<THREE.Texture>>();
  parser.loadImageSource = (i, loader) => {
    const d = (parser.json as { images: { bufferView?: number; mimeType?: string; uri?: string }[] }).images[i],
      far = d.uri?.startsWith(SHARED) ? d.uri : null;
    if ((d.bufferView === undefined && !far) || d.mimeType === 'image/ktx2') return old(i, loader);
    const had = ready.get(i);
    if (had) return had.then((t) => t.clone());
    const p = (far ? among(import.meta.env.BASE_URL + 'assets/' + far) : (parser.getDependency('bufferView', d.bufferView!) as Promise<ArrayBuffer>))
      .then((b) => unpack(b, d.mimeType))
      .then((b) => {
        const t = new THREE.Texture(b);
        t.needsUpdate = true;
        return t;
      });
    ready.set(i, p);
    return p;
  };
  return { name: 'inside' };
}
