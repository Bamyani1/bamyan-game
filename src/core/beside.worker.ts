/** See beside.ts. */
import { World } from '../world/world';
import { findPlots } from '../world/plots';
import { covered, layRoads, pack, roadStrips } from '../world/strips';
import { relief } from '../ui/relief';
import type { Asked } from './beside';
import { get } from './get';
import { isBoth, small, type Packed } from './blob';
const w = new World();
/** Slope of a height map as a normal in rgb. bumps: a holds how much a spot stands out from its four neighbours. */
function slopes(h: Float32Array, n: number, cell: number, bumps: boolean) {
  const nr = new Uint8Array(n * n * 4),
    e = 2 * cell;
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const o = k * n + i,
        l = h[i ? o - 1 : o],
        r = h[i < n - 1 ? o + 1 : o],
        u = h[k ? o - n : o],
        d = h[k < n - 1 ? o + n : o];
      let x = (l - r) / e,
        z = (u - d) / e;
      const q = 1 / Math.sqrt(x * x + 1 + z * z);
      x *= q;
      z *= q;
      nr[o * 4] = x * 127.5 + 127.5;
      nr[o * 4 + 1] = q * 255;
      nr[o * 4 + 2] = z * 127.5 + 127.5;
      nr[o * 4 + 3] = bumps ? Math.max(0, Math.min(255, 128 + (h[o] * 4 - l - r - u - d) * 24)) : 255;
    }
  return nr;
}
let give!: (l: Record<string, Packed>) => void;
/** Pictures that the page needs as well come from there. */ const had = new Promise<Record<string, Packed>>((f) => (give = f));
/** The pictures of the ground as two blocks of layers. rgb of the first is colour, a roughness; rgb of the second is the normal, a the shade in its hollows. */
async function layers(base: string, list: Asked['layers'][0]['list'], S: number) {
  const n = list.length,
    cd = new Uint8Array(S * S * 4 * n),
    nd = new Uint8Array(S * S * 4 * (n + 1)) /* the last layer is for notes, see terrain.ts */,
    avg: number[][] = [];
  const img = async (u: string) => {
    try {
      const h = isBoth(u) ? (await had)[base + u] : undefined;
      let b = h && new Blob([h.bytes], { type: h.type });
      if (!b) {
        const r = await get(base + u);
        if (!r.ok || !r.headers.get('content-type')?.startsWith('image')) throw 0;
        b = await r.blob();
      }
      return await createImageBitmap(b, { colorSpaceConversion: 'none', resizeWidth: S, resizeHeight: S, resizeQuality: 'high' });
    } catch {
      console.warn('ground texture missing', u);
      return null;
    }
  };
  const cx = new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true })!,
    read = (b: ImageBitmap | null) => {
      if (!b) return null;
      cx.clearRect(0, 0, S, S);
      cx.drawImage(b, 0, 0);
      b.close();
      return cx.getImageData(0, 0, S, S).data;
    };
  const all = list.map(([name, , e]) => Promise.all(['col', 'nor', 'arm'].map((k) => img(small(name, k, e, 1024)))));
  for (let l = 0; l < n; l++) {
    const [c, m, a] = (await all[l]).map(read),
      fb = list[l][1];
    const o = l * S * S * 4;
    let r = 0,
      g = 0,
      b = 0;
    const f = [(fb >> 16) & 255, (fb >> 8) & 255, fb & 255];
    for (let i = 0; i < S * S * 4; i += 4) {
      const nz = c ? 0 : (Math.random() - 0.5) * 26;
      cd[o + i] = c ? c[i] : f[0] + nz;
      cd[o + i + 1] = c ? c[i + 1] : f[1] + nz;
      cd[o + i + 2] = c ? c[i + 2] : f[2] + nz;
      cd[o + i + 3] = a ? a[i + 1] : 235;
      nd[o + i] = m ? m[i] : 128;
      nd[o + i + 1] = m ? m[i + 1] : 128;
      nd[o + i + 2] = m ? m[i + 2] : 255;
      nd[o + i + 3] = a ? a[i] : 255;
      if (!(i & 255)) {
        r += cd[o + i];
        g += cd[o + i + 1];
        b += cd[o + i + 2];
      }
    }
    const k = 255 * ((S * S * 4) / 256);
    avg.push([(r / k) ** 2.2, (g / k) ** 2.2, (b / k) ** 2.2]);
  }
  return { cd, nd, avg };
}
const jobs: { [K in keyof Asked]: (q: Asked[K][0]) => Asked[K][1] | Promise<Asked[K][1]> } = {
  map: (q) => {
    Object.assign(w, q);
    return null;
  },
  near: () => slopes(w.h, w.res, w.cell, true),
  far: ({ res, half }) => slopes(w.far, res, (2 * half) / (res - 1), false),
  plots: (q) => findPlots(w, q),
  roads: ({ roads, bridges }) => {
    const all = layRoads(w, roads, bridges);
    return { strips: [...roadStrips(all)].filter(([, s]) => s.ix.length).map(([k, s]) => pack(s, k.endsWith('1') ? 'asphalt' : 'dirt')), under: covered(all) };
  },
  relief: ({ splatA }) => {
    w.splatA = splatA;
    return relief(w);
  },
  had: (q) => {
    give(q);
    return null;
  },
  layers: (q) => layers(q.base, q.list, q.S),
};
const buffers = (v: unknown): ArrayBufferLike[] => (ArrayBuffer.isView(v) ? [v.buffer] : v && typeof v === 'object' ? Object.values(v).flatMap(buffers) : []);
self.onmessage = async (e: MessageEvent<{ id: number; job: keyof Asked; q: never }>) => {
  const { id, job, q } = e.data;
  try {
    const r = await jobs[job](q);
    (self as unknown as Worker).postMessage({ id, r }, [...new Set(buffers(r))] as ArrayBuffer[]);
  } catch (x) {
    (self as unknown as Worker).postMessage({ id, err: String((x as Error)?.message ?? x) });
  }
};
