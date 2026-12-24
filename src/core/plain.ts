import * as THREE from 'three';

/** The graphics chip builds a recipe for each pair of drawing program and form of the points. Chrome on a Mac keeps 64 to 96 of them; a picture that needs more makes nearly all of them anew, every time (see tools/qa/recipes.mjs). So things that differ only in having a picture or not are drawn alike: those without get a picture of one dot. */
const dot = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
let white: THREE.DataTexture | null = null, flat: THREE.DataTexture | null = null;
/** For colour, roughness and metal. */ export const blank = () => (white ??= dot(255, 255, 255));
/** For the relief. */ export const level = () => (flat ??= dot(128, 128, 255));
