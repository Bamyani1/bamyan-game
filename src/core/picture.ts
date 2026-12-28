import * as THREE from 'three';
import { get } from './get';
import { blob } from './blob';
import type { GLTFLoaderPlugin, GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** Loads a picture and unpacks it beside the game. An <img> would be unpacked in the game's own time when it goes to the graphics chip, about 75 ms for 2048 x 2048. flip: first row at the bottom, as TextureLoader has it. */
export async function picture(url: string, flip = true) {
  const t = new THREE.Texture(
    await createImageBitmap(await blob(url), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
  );
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}
let helper: Worker | null = null,
  asked = 0;
const open = new Map<number, [(b: ImageBitmap) => void, (e: Error) => void]>();
/** Bytes of a picture, unpacked in a helper: already making a Blob of them is a question to the browser that the game waits for, 0.7 s of the loading time. The bytes are gone afterwards. */
function unpack(bytes: ArrayBuffer, type = '') {
  if (!helper) {
    helper = new Worker(new URL('./unpack.worker.ts', import.meta.url), { type: 'module' });
    helper.onmessage = (e: MessageEvent<{ id: number; pic?: ImageBitmap; err?: string }>) => {
      const { id, pic, err } = e.data,
        c = open.get(id);
      open.delete(id);
      if (pic) c?.[0](pic);
      else c?.[1](new Error(err));
    };
    helper.onerror = (e) => {
      for (const c of open.values()) c[1](new Error('helper: ' + e.message));
      open.clear();
      helper = null;
    };
  }
  return new Promise<ImageBitmap>((ok, no) => {
    const id = ++asked;
    open.set(id, [ok, no]);
    helper!.postMessage({ id, bytes, type }, [bytes]);
  });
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
