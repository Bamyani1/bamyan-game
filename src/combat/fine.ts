import * as THREE from 'three';
/** Grain and fine scratches for the metal and wood of a gun close to the eye: the pictures of the gun are far too coarse there. Made here, because a seamless speck of noise is smaller than any picture of it. */
const N = 256,
  WIDE = 0.013;
let tex: THREE.DataTexture | null = null;
function grain() {
  if (tex) return tex;
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    field = () => Float32Array.from({ length: N * N }, rnd),
    at = (x: number, y: number) => ((y + N) % N) * N + ((x + N) % N);
  const soft = (f: Float32Array, n: number) => {
    for (; n--;) {
      const o = f.slice();
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) f[at(x, y)] = (o[at(x, y)] * 2 + o[at(x + 1, y)] + o[at(x - 1, y)] + o[at(x, y + 1)] + o[at(x, y - 1)]) / 6;
    }
    let m = 0,
      v = 0;
    for (const q of f) m += q;
    m /= f.length;
    for (const q of f) v += (q - m) ** 2;
    v = Math.sqrt(v / f.length);
    return f.map((q) => (q - m) / v);
  };
  const high = soft(field(), 2),
    tone = soft(field(), 9),
    rough = soft(field(), 4),
    line = new Float32Array(N * N),
    d = new Uint8Array(N * N * 4),
    byte = (x: number) => Math.max(0, Math.min(255, Math.round(127.5 + 44 * x)));
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.283,
      l = 12 + rnd() ** 3 * 150,
      k = 0.25 + rnd() * 0.75,
      bend = (rnd() - 0.5) * 0.004;
    let x = rnd() * N,
      y = rnd() * N;
    for (let t = 0; t < l; t++) {
      const w = k * Math.sin((Math.PI * t) / l),
        q = at(Math.floor(x), Math.floor(y));
      line[q] = Math.max(line[q], w);
      x += Math.cos(a + bend * t);
      y += Math.sin(a + bend * t);
    }
  }
  for (let i = 0; i < N * N; i++) {
    d[i * 4] = byte(tone[i] * 0.8 + high[i] * 0.6);
    d[i * 4 + 1] = byte(rough[i]);
    d[i * 4 + 2] = byte(high[i] - line[i] * 2.4);
    d[i * 4 + 3] = line[i] * 255;
  }
  tex = new THREE.DataTexture(d, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
/** Boxes, in the space of the part, inside which nothing is drawn: two corners each. */
export interface Cut {
  uCut: { value: THREE.Vector3[] };
  uCuts: { value: number };
}
export function fine(m: THREE.Material): Cut {
  const u: Cut = { uCut: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uCuts: { value: 0 } };
  m.userData.adopted = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { tFine: { value: grain() } });
    const put = (o: 'vertexShader' | 'fragmentShader', a: string, b: string) => {
      if (!s[o].includes(a)) console.warn('gun shader: no', a);
      s[o] = s[o].replace(a, `${a}\n${b}`);
    };
    put('vertexShader', '#include <common>', 'centroid varying vec3 vFp; varying vec3 vFn;');
    put('vertexShader', '#include <begin_vertex>', 'vFp = position; vFn = normal;');
    put(
      'fragmentShader',
      '#include <common>',
      'centroid varying vec3 vFp; varying vec3 vFn; uniform sampler2D tFine; uniform vec3 uCut[8]; uniform float uCuts;',
    );
    put(
      'fragmentShader',
      '#include <map_fragment>',
      `
      for (int i = 0; i < 4; i++) if (float(i) < uCuts && all(greaterThan(vFp, uCut[i * 2])) && all(lessThan(vFp, uCut[i * 2 + 1]))) discard;
      float fk = 1.0 - smoothstep(0.35, 1.2, vViewPosition.z); vec3 fa = abs(vFn), fx = dFdx(vFp), fy = dFdy(vFp); vec2 fq, fX, fY;
      if (fa.x > fa.y && fa.x > fa.z) { fq = vFp.zy; fX = fx.zy; fY = fy.zy; } else if (fa.y > fa.z) { fq = vFp.xz; fX = fx.xz; fY = fy.xz; } else { fq = vFp.xy; fX = fx.xy; fY = fy.xy; }
      fq *= ${(1 / WIDE).toFixed(2)}; fX *= ${(1 / WIDE).toFixed(2)}; fY *= ${(1 / WIDE).toFixed(2)};
      vec4 fd = vec4(0.5, 0.5, 0.5, 0.0), fb = fd; vec2 fh = vec2(0.0);
      if (fk > 0.0) { fd = textureGrad(tFine, fq, fX, fY); fb = textureGrad(tFine, fq * 0.13 + 0.37, fX * 0.13, fY * 0.13); fh = vec2(textureGrad(tFine, fq + fX, fX, fY).b, textureGrad(tFine, fq + fY, fX, fY).b) - fd.b; }
      diffuseColor.rgb *= 1.0 + fk * ((fd.r - 0.5) * 0.34 + (fb.r - 0.5) * 0.36); diffuseColor.rgb += fk * fd.a * 0.035;`,
    );
    put(
      'fragmentShader',
      '#include <roughnessmap_fragment>',
      'roughnessFactor = clamp(roughnessFactor + fk * ((fd.g - 0.5) * 0.3 + (fb.g - 0.5) * 0.35 - fd.a * 0.15), 0.12, 1.0);',
    );
    put(
      'fragmentShader',
      '#include <normal_fragment_maps>',
      '{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), ra = cross(py, normal), rb = cross(normal, px); float fe = dot(px, ra); normal = normalize(abs(fe) * normal - sign(fe) * fk * 1.1e-5 * (fh.x * ra + fh.y * rb)); }',
    );
  };
  m.customProgramCacheKey = () => 'gun';
  m.needsUpdate = true;
  return u;
}
