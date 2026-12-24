import * as THREE from 'three';
import type { GLTFLoaderPlugin, GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** Loads a picture and unpacks it beside the game. An <img> would be unpacked in the game's own time when it goes to the graphics chip, about 75 ms for 2048 x 2048. flip: first row at the bottom, as TextureLoader has it. */
export async function picture(url: string, flip = true) {
  const r = await fetch(url); if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(`${url} ${r.status}`);
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true; return t;
}
/** Pictures inside a model file, unpacked straight from its bytes. GLTFLoader makes an address for each one and loads that, and every address is a question to the browser that the game stands still for: 1.6 s of the loading time. */
export function inside(parser: GLTFParser): GLTFLoaderPlugin {
  const old = parser.loadImageSource.bind(parser), open = new Map<number, Promise<THREE.Texture>>();
  parser.loadImageSource = (i, loader) => {
    const d = (parser.json as { images: { bufferView?: number; mimeType?: string }[] }).images[i]; if (d.bufferView === undefined || d.mimeType === 'image/ktx2') return old(i, loader);
    const had = open.get(i); if (had) return had.then((t) => t.clone());
    const p = (parser.getDependency('bufferView', d.bufferView) as Promise<ArrayBuffer>).then((b) => createImageBitmap(new Blob([b], { type: d.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((b) => { const t = new THREE.Texture(b); t.needsUpdate = true; return t; }); open.set(i, p); return p;
  };
  return { name: 'inside' };
}
