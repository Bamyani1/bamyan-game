/** The scanned rock that all walls at the lakes are made of (tools/geo/amir_rock.py): its depth shapes the meshes, its colour and fine relief are read by their shaders. It repeats sideways and is mirrored upwards. */
import * as THREE from 'three';
import { get } from '../../core/get';
import { LAKE_ROCK } from './ground';
/** Metres one picture is wide and high in the scan. */
export const SPAN = 32.75,
  RISE = 6.61;
const W = 512,
  H = 104;
export interface Rock {
  /** colour */ c: THREE.Texture;
  /** slope sideways and upwards, shade of the hollows */ n: THREE.Texture;
  /** metres the rock stands out, -2.4 to 2.5, at so many pictures sideways and upwards */ at: (u: number, v: number) => number;
}
export async function rock(): Promise<Rock> {
  const base = `${import.meta.env.BASE_URL}data/amir/rock_`,
    L = new THREE.TextureLoader(),
    [c, n, h] = await Promise.all([
      L.loadAsync(base + 'c.webp'),
      L.loadAsync(base + 'n.webp'),
      get(base + 'h.png').then(async (r) => {
        if (!r.ok) throw new Error('rock_h.png ' + r.status);
        const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
          x = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })!;
        x.drawImage(b, 0, 0);
        const d = x.getImageData(0, 0, W, H).data;
        return Float32Array.from({ length: W * H }, (_, i) => (d[i * 4] / 255) * 6 - 3);
      }),
    ]);
  for (const t of [c, n]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.MirroredRepeatWrapping;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }
  LAKE_ROCK.tRock.value = n;
  c.colorSpace = THREE.SRGBColorSpace;
  return {
    c,
    n,
    at(u, v) {
      const x = (u - Math.floor(u)) * W,
        y = Math.min(H - 1.001, Math.abs((((v % 2) + 2) % 2) - 1) * (H - 1)),
        i = Math.floor(x) % W,
        k = Math.floor(y),
        f = x - Math.floor(x),
        g = y - k,
        j = (i + 1) % W;
      return (h[k * W + i] * (1 - f) + h[k * W + j] * f) * (1 - g) + (h[k * W + W + i] * (1 - f) + h[k * W + W + j] * f) * g;
    },
  };
}
/** Shader text: p is the place in pictures. tint: the colour beside its mean, xy: slope, z: shade. */
export const ROCK = /* glsl */ `uniform sampler2D tRc,tRn; vec3 rockTint(vec2 p){ return clamp(texture2D(tRc,p).rgb/vec3(.100,.091,.064),.12,3.2); } vec3 rockSlope(vec2 p){ vec3 r=texture2D(tRn,p).xyz; return vec3((r.xy-.5)*5.,r.z); }`;
