import * as THREE from 'three';
/** Loads a picture and unpacks it beside the game. An <img> would be unpacked in the game's own time when it goes to the graphics chip, about 75 ms for 2048 x 2048. flip: first row at the bottom, as TextureLoader has it. */
export async function picture(url: string, flip = true) {
  const r = await fetch(url); if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw new Error(`${url} ${r.status}`);
  const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.needsUpdate = true; return t;
}
