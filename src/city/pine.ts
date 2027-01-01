/** The dark pines of Kabul's parks, courts, avenues and planted hills (Pinus eldarica): a bare stem, then boughs that end in sprays of needles. Built by rule; the needles are a scanned twig (tools/props/pine_tex.py). All pines of the city are one wood: hand-built places add theirs to it, and so do the trees of kind PINE. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { get } from '../core/get';
const dice = (n: number) => () => {
  n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
  return n / 0x7fffffff;
};
/** One tree, 10 m high. fine: near the eye; else fewer and larger sprays. */
function shape(seed: number, fine: boolean) {
  const r = dice(seed * 977 + 5),
    p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    col: number[] = [],
    ix: number[] = [];
  const quad = (c: number[][], uv: number[], nn: number[][], shade: number[]) => {
    const o = p.length / 3;
    c.forEach((q, i) => {
      p.push(...q);
      n.push(...nn[i]);
      t.push(uv[i * 2], uv[i * 2 + 1]);
      col.push(shade[i], shade[i], shade[i]);
    });
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const [u, v, w, d] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  /** two ways across a line */ const across = (a: number[], b: number[]) => {
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    u.set(d.z, 0, -d.x);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    v.crossVectors(d, u);
  };
  const limb = (a: number[], b: number[], ra: number, rb: number, seg: number) => {
    across(a, b);
    const nn = (g: number) => w.set(0, 0, 0).addScaledVector(u, Math.cos(g)).addScaledVector(v, -Math.sin(g)).toArray(),
      at = (c: number[], q: number, g: number) => nn(g).map((e, k) => c[k] + e * q);
    for (let i = 0; i < seg; i++) {
      const [g, h] = [(i / seg) * 6.2832, ((i + 1) / seg) * 6.2832],
        [x0, x1] = [0.76 + (0.23 * i) / seg, 0.76 + (0.23 * (i + 1)) / seg];
      quad([at(a, ra, g), at(a, ra, h), at(b, rb, h), at(b, rb, g)], [x0, 0, x1, 0, x1, 1, x0, 1], [nn(g), nn(h), nn(h), nn(g)], [0.8, 0.8, 0.8, 0.8]);
    }
  };
  const lean = (r() - 0.5) * 0.9,
    stem = (y: number) => [Math.sin(y * 0.35 + seed) * 0.16 + (lean * y) / 10, y, Math.cos(y * 0.3 + seed) * 0.12],
    FOOT = 1.9 + r() * 0.6;
  /** how far the crown reaches at a height: broad low down, a blunt top */ const reach = (h: number) => {
    const q = Math.max(0, (h - FOOT) / (10 - FOOT));
    return 2.9 * Math.min(1, 0.62 + q * 2.2) * Math.pow(Math.max(0, 1 - q), 0.72) + 0.12;
  };
  for (let i = 0; i < (fine ? 5 : 2); i++) {
    const m = fine ? 5 : 2;
    limb(stem((i / m) * 9.3), stem(((i + 1) / m) * 9.3), 0.2 * (1 - (i / m) * 0.88), 0.2 * (1 - ((i + 1) / m) * 0.88), fine ? 6 : 4);
  }
  /** A spray from a on, along q, l long: two pictures through the same line. */
  const spray = (a: number[], q: number[], l: number, wide: number) => {
    const m = Math.hypot(...q),
      b = a.map((e, k) => e + (q[k] / m) * l),
      up = r() < 0.5 ? 0 : 0.5,
      g0 = r() * 3.14;
    across(a, b);
    const light = (c: number[]) => {
        const s = stem(c[1]),
          x = c[0] - s[0],
          z = c[2] - s[2],
          e = Math.min(1, Math.hypot(x, z) / (reach(c[1]) + 0.35));
        w.set(x, 0.5 + (c[1] - 5) * 0.16, z).normalize();
        return [w.toArray(), 0.5 + 0.55 * e * e + 0.12 * Math.max(0, (c[1] - 6) / 4)] as const;
      },
      cards = [0, 1.57];
    for (const g of cards) {
      const s = w.set(0, 0, 0).addScaledVector(u, Math.cos(g0 + g)).addScaledVector(v, Math.sin(g0 + g)).toArray(),
        c = [a.map((e, k) => e - s[k] * wide), b.map((e, k) => e - s[k] * wide), b.map((e, k) => e + s[k] * wide), a.map((e, k) => e + s[k] * wide)],
        L = c.map(light);
      quad(c, [0, up + 0.02, 0.68, up + 0.02, 0.68, up + 0.48, 0, up + 0.48], L.map((e) => e[0]), L.map((e) => e[1])); // prettier-ignore
    }
  };
  const boughs = fine ? 40 : 28;
  for (let i = 0; i < boughs; i++) {
    const f = i / (boughs - 1),
      h = FOOT + (9.1 - FOOT) * Math.pow(f, 0.92) + (r() - 0.5) * 0.3,
      a = i * 2.4 + r() * 0.8,
      far = reach(h + 0.4) * (0.66 + 0.42 * r()),
      s = stem(h),
      /* low boughs lie flat, the upper ones climb */ rise = 0.12 + 0.75 * f + r() * 0.18,
      on = (e: number) => [s[0] + Math.cos(a) * far * e, h + far * rise * e * (0.45 + 0.55 * e), s[2] + Math.sin(a) * far * e],
      out = [Math.cos(a), rise * 1.2, Math.sin(a)];
    if (fine) {
      limb(s, on(0.55), 0.05, 0.032, 3);
      limb(on(0.55), on(0.95), 0.032, 0.014, 3);
    }
    const L = 0.62 + 0.28 * far;
    spray(on(0.62), out, L * 1.15, L * (fine ? 0.4 : 0.55));
    const k = fine ? 2 + Math.round(far * 1.7) : 1 + Math.round(far * 0.6);
    for (let j = 0; j < k; j++) {
      const e = 0.25 + (0.62 * (j + r() * 0.7)) / k,
        side = (j & 1 ? 1 : -1) * (0.75 + r() * 0.5),
        b = a + side;
      spray(on(e), [Math.cos(b), rise + (r() - 0.35) * 0.9, Math.sin(b)], (fine ? 0.95 : 1.3) * L * (0.8 + r() * 0.4), L * (fine ? 0.36 : 0.55));
    }
  }
  for (let i = 0; i < 3; i++) spray(stem(8.7), [Math.cos(i * 2.1) * 0.35, 1, Math.sin(i * 2.1) * 0.35], 1.15 + 0.2 * r(), 0.4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  return g;
}
const leaf = 'vMapUv.x<.7';
/** how much of a dot the needles cover grows with the distance, or thin needles would vanish */ const COVER = 'diffuseColor.a*=1.+.13*clamp(log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.)-.8,0.,4.);';
/** sharper than usual; the shoots sit before the dark inside of their spray */ const PAINT = 'vec4 pM=texture2D(map,vMapUv,-.8); if(vMapUv.x<.7) pM.rgb*=mix(.5,1.08,smoothstep(.08,.6,vMapUv.x+.35*abs(fract(vMapUv.y*2.)-.5)))*vec3(.86,.94,.72); diffuseColor*=pM;';
const map = new THREE.Texture();
map.colorSpace = THREE.SRGBColorSpace;
map.anisotropy = 4;
map.wrapT = THREE.RepeatWrapping;
let come: Promise<void> | undefined;
/** The picture of needles and bark; pines show when it is there. */
export const needles = () =>
  (come ??= (async () => {
    map.image = await createImageBitmap(await (await get(`${import.meta.env.BASE_URL}assets/nature/pine.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    map.flipY = false;
    map.needsUpdate = true;
  })());
const DITHER = 'float pD(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
/** metres in which the built tree hands over to its picture */ const SWAP = [82, 92] as const;
export function pineMaterial(fade = false) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, name: 'pine' });
  m.userData.leaves = true;
  m.onBeforeCompile = (s) => {
    /* both sides are lit like the crown's outside; a picture seen along its edge is left out */ s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${DITHER}`)
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35; material.specularF90=.12;')
      .replace(
        '#include <alphatest_fragment>',
        `${COVER} if(${leaf}&&(diffuseColor.a<alphaTest||abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))<.12)) discard; diffuseColor.a=1.;
${fade ? `if(pD(gl_FragCoord.xy)<smoothstep(${SWAP[0]}.,${SWAP[1]}.,length(vViewPosition))) discard;` : ''}`,
      );
  };
  m.customProgramCacheKey = () => `pine${fade}`;
  return m;
}
export const pineShape = shape;
const KINDS = 3,
  VIEWS = 6,
  /** half the width and the whole height that a picture of a tree shows, for a tree of 10 m */ R = 3.9,
  TOP = 10.8;
/** Every kind of pine painted from six sides into one picture: what is drawn from SWAP on. */
export function portraits(r: THREE.WebGLRenderer) {
  const w = 192,
    h = Math.round((w * TOP) / (2 * R)),
    to = new THREE.WebGLRenderTarget(w * VIEWS, h * KINDS, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
    mat = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.36 }),
    cam = new THREE.OrthographicCamera(-R, R, TOP, 0, 0.1, 60),
    was = { to: r.getRenderTarget(), c: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), auto: r.autoClear, shadow: r.shadowMap.autoUpdate };
  mat.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', PAINT).replace('#include <alphatest_fragment>', `${COVER} if(${leaf}&&diffuseColor.a<alphaTest) discard; diffuseColor.a=1.;`));
  r.autoClear = r.shadowMap.autoUpdate = false;
  r.setRenderTarget(to);
  r.setClearColor(0x1c2415, 0);
  r.clear();
  for (let k = 0; k < KINDS; k++) {
    const s = new THREE.Scene(),
      t = new THREE.Mesh(shape(k + 1, true), mat);
    s.add(t);
    for (let v = 0; v < VIEWS; v++) {
      const a = (v / VIEWS) * Math.PI * 2;
      cam.position.set(Math.sin(a) * 30, 0, Math.cos(a) * 30);
      cam.lookAt(0, 0, 0);
      to.viewport.set(v * w, k * h, w, h);
      to.scissor.set(v * w, k * h, w, h);
      to.scissorTest = true;
      r.setRenderTarget(to);
      r.render(s, cam);
    }
    t.geometry.dispose();
  }
  to.scissorTest = false;
  to.viewport.set(0, 0, to.width, to.height);
  r.setRenderTarget(was.to);
  r.setClearColor(was.c, was.a);
  r.autoClear = was.auto;
  r.shadowMap.autoUpdate = was.shadow;
  mat.dispose();
  return to.texture;
}
/** Where a far pine stands (aAt: x, y, z, height over 10 m) and how (aTurn: turn, kind, shade). It faces the eye, in the shadow maps the light. */
const CARD = /* glsl */ `attribute vec4 aAt; attribute vec3 aTurn; uniform vec3 uEye; varying vec3 vPic; flat varying vec4 vTree;`,
  CARD_AT = /* glsl */ `vec3 pE=uEye-aAt.xyz, pV=projectionMatrix[2][3]==0.?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):pE; float pL=length(pE); pV=normalize(vec3(pV.x,0.,pV.z)+vec3(1e-5,0.,0.));
  float pA=floor(fract((atan(pV.x,pV.z)-aTurn.x)/6.2831853+.5/${VIEWS}.)*${VIEWS}.); vPic=vec3((pA+position.x*.5+.5)/${VIEWS}.,(aTurn.y+position.y)/${KINDS}.,position.x); vTree=vec4(pV.xz,aTurn.z,pL);
  vec3 transformed=aAt.xyz+(vec3(pV.z,0.,-pV.x)*position.x*${R}+vec3(0.,position.y*${TOP},0.))*aAt.w; if(projectionMatrix[2][3]==0.) transformed-=pV*2.5*aAt.w; if(pL<${SWAP[0]}.) transformed=aAt.xyz;`,
  CARD_PIC = /* glsl */ `vec4 pT=texture2D(tPine,vPic.xy); pT.a*=1.+.3*clamp(log2(max(length(dFdx(vPic.xy)),length(dFdy(vPic.xy)))*1152.),0.,4.); if(pT.a<.5) discard;`;
export function cards(tex: THREE.Texture, eye: THREE.Vector3, light: THREE.IUniform) {
  const own = { tPine: { value: tex }, uEye: { value: eye }, uPineSun: light },
    patch = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CARD}`).replace('#include <begin_vertex>', CARD_AT).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define SHADOW_SHIFT (uPineSun*5.)\nuniform vec3 uPineSun; uniform sampler2D tPine; varying vec3 vPic; flat varying vec4 vTree;\n${DITHER}`);
    },
    m = new THREE.MeshStandardMaterial({ name: 'pine_far', roughness: 0.9 }),
    depth = new THREE.MeshDepthMaterial();
  m.userData.leaves = true;
  m.onBeforeCompile = (s) => {
    patch(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `${CARD_PIC} if(pD(gl_FragCoord.xy)>=smoothstep(${SWAP[0]}.,${SWAP[1]}.,vTree.w)) discard; diffuseColor.rgb*=pT.rgb/max(pT.a>1.?1.:pT.a,.5)*vTree.z;`)
      /* the crown is round: as the built tree, which has the same way of lighting */ .replace(
        '#include <normal_fragment_begin>',
        `float pU=vPic.z*${R}, pH=fract(vPic.y*${KINDS}.)*${TOP}, pQ=sqrt(max(0.,9.-pU*pU)); vec3 pN=normalize(vec3(vTree.y*pU+vTree.x*pQ,.5+(pH-5.)*.16,-vTree.x*pU+vTree.y*pQ));
vec3 normal=normalize((viewMatrix*vec4(pN,0.)).xyz); vec3 nonPerturbedNormal=normal; float faceDirection=1.;`,
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35; material.specularF90=.12;');
  };
  depth.onBeforeCompile = (s) => {
    patch(s);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', CARD_PIC);
  };
  m.customProgramCacheKey = () => 'pine_far';
  depth.customProgramCacheKey = () => 'pine_far_depth';
  return { m, depth };
}
type Tree = [x: number, y: number, z: number, height: number];
const woods = new WeakMap<Game, ReturnType<typeof wood>>();
function wood(g: Game) {
  const NEAR = 32,
    STEP = 5,
    CAP = [90, 700],
    group = new THREE.Group(),
    mat = pineMaterial(true),
    all: Tree[] = [],
    cells = new Map<number, number[]>(),
    CELL = 64,
    cell = (a: number, b: number) => (a + 1024) * 2048 + b + 1024,
    o = new THREE.Object3D(),
    c3 = new THREE.Color(),
    eye = new THREE.Vector3(),
    last = new THREE.Vector3(1e9, 0, 0),
    shade = (i: number) => 0.84 + 0.32 * ((i * 0.618) % 1),
    turn = (i: number) => i * 2.1;
  g.engine.adoptMaterial(mat);
  group.name = 'pines';
  const sets = Array.from({ length: KINDS }, (_, k) =>
    CAP.map((n, f) => {
      const m = new THREE.InstancedMesh(shape(k + 1, !f), mat, n);
      m.setColorAt(0, c3.setRGB(1, 1, 1));
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      m.visible = false;
      m.name = 'pines';
      group.add(m);
      return m;
    }),
  );
  let far: THREE.Mesh | null = null;
  const plant = () => {
    const n = all.length,
      at = new Float32Array(n * 4),
      how = new Float32Array(n * 3),
      q = far!.geometry as THREE.InstancedBufferGeometry;
    all.forEach(([x, y, z, h], i) => {
      at.set([x, y, z, h / 10], i * 4);
      how.set([turn(i), i % KINDS, shade(i)], i * 3);
    });
    q.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    q.setAttribute('aTurn', new THREE.InstancedBufferAttribute(how, 3));
    q.instanceCount = n;
    far!.visible = n > 0;
  };
  /* the picture is painted once the needles are there */ const ready = needles().then(() => {
    const q = new THREE.InstancedBufferGeometry(),
      { m, depth } = cards(portraits(g.engine.renderer), eye, g.engine.uniforms.gLightDir);
    q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    q.setIndex([0, 1, 2, 0, 2, 3]);
    far = new THREE.Mesh(q, m);
    far.customDepthMaterial = depth;
    far.castShadow = far.receiveShadow = true;
    far.frustumCulled = false;
    far.name = 'pines_far';
    g.engine.adoptMaterial(m);
    plant();
    group.add(far);
  });
  g.scene.add(group);
  return {
    ready,
    add(l: Tree[]) {
      for (const t of l) {
        const k = cell(Math.floor(t[0] / CELL), Math.floor(t[2] / CELL));
        (cells.get(k) ?? cells.set(k, []).get(k)!).push(all.length);
        all.push(t);
      }
      last.set(1e9, 0, 0);
      if (far) plant();
    },
    update() {
      const c = g.camera.position;
      eye.copy(c);
      if (last.distanceTo(c) < STEP) return;
      last.copy(c);
      const to = SWAP[1] + STEP + 3,
        a = Math.floor(c.x / CELL),
        b = Math.floor(c.z / CELL),
        near: [number, number][] = [];
      for (let e = -2; e <= 2; e++)
        for (let f = -2; f <= 2; f++)
          for (const i of cells.get(cell(a + e, b + f)) ?? []) {
            const [x, y, z, h] = all[i],
              d = Math.hypot(x - c.x, y + h / 2 - c.y, z - c.z);
            if (d < to) near.push([d, i]);
          }
      near.sort((p, q) => p[0] - q[0]);
      const n = sets.map(() => [0, 0]);
      for (const [d, i] of near) {
        const k = i % KINDS,
          f = d < NEAR && n[k][0] < CAP[0] ? 0 : 1,
          [x, y, z, h] = all[i],
          m = sets[k][f];
        if (n[k][f] >= CAP[f]) continue;
        o.position.set(x, y, z);
        o.rotation.y = turn(i);
        o.scale.setScalar(h / 10);
        o.updateMatrix();
        m.setMatrixAt(n[k][f], o.matrix);
        m.setColorAt(n[k][f]++, c3.setScalar(shade(i)));
      }
      sets.forEach((s, k) =>
        s.forEach((m, f) => {
          m.count = n[k][f];
          m.visible = m.count > 0;
          m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
          if (m.count) m.computeBoundingSphere();
        }),
      );
    },
  };
}
/** Pines at x, y, z, height in metres, added to the wood of the city. solid: false if their trunks are known already. */
export function pines(g: Game, at: Tree[], solid = true) {
  let w = woods.get(g);
  if (!w) woods.set(g, (w = wood(g)));
  w.add(at);
  if (solid) for (const [x, y, z] of at) g.physics.stream(x, z, 0.4, () => g.physics.boxDesc(x, y + 1.5, z, 0.2, 1.8, 0.2));
  return { group: new THREE.Group(), update: w.update, ready: w.ready };
}
