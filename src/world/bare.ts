/** Trees without leaves. Every bunch of leaves of a summer tree hangs on a twig that is not in its mesh; here that twig is grown from the nearest bough, so the bare tree has the shape of the green one. Far trees get pictures of it, laid out like the summer pictures. */
import * as THREE from 'three';
import { forge } from '../core/forge';
const TONE = 'mix(vec3(.10, .08, .06), vec3(.23, .19, .145), ';
/** Ribbons that turn to the camera. Far away they would be thinner than a pixel and flicker: they are kept one pixel wide and fewer are drawn, so the crown stays as thin as it is. */
const RIBBON = (px: string, least = '.55') => /* glsl */ `
  float keep = 1., wd = aT.w; { float p1 = ${least} * ${px}; keep = clamp(aS.y / p1, .05, 1.); /* by the foot of the twig, the same along all of it */ wd = max(wd, p1); }
  vTone = aQ; vec3 sideW = normalize(cross(axW, eyeW) + 1e-5); vRib = aS.x; posW += sideW * aS.x * wd * (1. - smoothstep(keep * .85, keep, aQ)); if (aQ > keep) posW = vec3(0., -9000., 0.);`;
/** The twigs of one tree, grown beside the game (see twigs.ts). */
export async function twigs(tree: THREE.BufferGeometry, fruit: boolean): Promise<THREE.BufferGeometry> {
  const p = tree.attributes.position,
    u = tree.attributes.uv,
    n = p.count,
    P = new Float32Array(n * 3),
    U = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    P[i * 3] = p.getX(i);
    P[i * 3 + 1] = p.getY(i);
    P[i * 3 + 2] = p.getZ(i);
    U[i * 2] = u.getX(i);
    U[i * 2 + 1] = u.getY(i);
  }
  const t = await forge('twigs', { P, U, ix: Uint32Array.from(tree.index!.array), fruit }),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(t.ax, 4));
  g.setAttribute('aS', new THREE.BufferAttribute(t.sd, 2));
  g.setAttribute('aQ', new THREE.BufferAttribute(t.id, 1));
  g.setIndex(new THREE.BufferAttribute(t.tri, 1));
  g.userData.thin = t.thin;
  return g;
}
/** The same twigs, for the trees further away: fewer of them. */
export function thinner(g: THREE.BufferGeometry) {
  const o = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, a);
  o.setIndex(g.index);
  o.setDrawRange(0, g.userData.thin);
  return o;
}
/** wind: GLSL with uTime, uWind and sway(); season: GLSL with bareOf(). fade as for the leaves. */
export function twigMaterial(shared: Record<string, THREE.IUniform>, fade: THREE.Vector4, wind: string, season: string, ign: string) {
  const m = new THREE.MeshStandardMaterial({ name: 'tree_twigs', side: THREE.DoubleSide, roughness: 0.9, metalness: 0, envMapIntensity: 0.9 });
  m.userData.leaves = m.userData.snow = true;
  m.customProgramCacheKey = () => 'treeTwigs';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uFade: { value: fade } });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${wind}\n${season}\nuniform vec3 uEye; attribute vec4 aT; attribute vec2 aS; attribute float aQ; varying float vTone, vRib, vDist; varying vec3 vSide; float hR;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
      mat4 iW = modelMatrix * instanceMatrix; vec3 root = iW[3].xyz, posW = (iW * vec4(position, 1.)).xyz, axW = normalize(mat3(iW) * aT.xyz), eyeW = cameraPosition - posW; vDist = distance(uEye.xz, root.xz); float dE = length(eyeW); eyeW /= dE;
      { vec2 w = sway(root, position.y); w += sin(uTime * 3.1 + position.x * 5. + position.y * 4. + root.x) * .006 * min(1., length(position.xz)); posW.xz += w; }
      ${RIBBON('dE * 2. / (projectionMatrix[1][1] * 900.)')} vSide = sideW; { bool fruit = false; hR = fract(sin(dot(floor(root.xz * 4.), vec2(12.9898, 78.233))) * 43758.5453); if (bareOf(hR, fruit) < .02) posW.y = -9000.; }
      vec3 transformed = (inverse(iW) * vec4(posW, 1.)).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${ign}\nvarying float vTone, vRib, vDist; varying vec3 vSide; uniform vec4 uFade; uniform vec3 uLight; uniform vec2 gCrop;`)
      .replace(
        '#include <map_fragment>',
        `{ float n = ign(gl_FragCoord.xy); if (n >= smoothstep(uFade.x, uFade.y, vDist) || n < smoothstep(uFade.z, uFade.w, vDist)) discard; } diffuseColor.rgb *= ${TONE}fract(vTone * 17.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .87), smoothstep(.65, 1., gCrop.y) * (.34 + .4 * fract(vTone * 31.))); /* hoar frost */ gSnowK.w = .72;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize((viewMatrix * vec4(normalize(vSide) * vRib * .5 + uLight * .7 + vec3(0., .3, 0.), 0.)).xyz + normalize(vViewPosition) * .3); /* a round twig always has a side in the sun */ vec3 nonPerturbedNormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float faceDirection = 1.;',
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .3; material.specularF90 = .1;');
  };
  return m;
}
/** A triangle with everything a twig and a trunk have, to make shaders with. */
export function speck(normal = false) {
  const g = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['uv', 2], ['color', 4], ['aT', 4], ['aS', 2], ['aQ', 1], ...(normal ? [['normal', 3] as const] : [])] as const)
    g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  g.setIndex([0, 1, 2]);
  return g;
}
export interface Sitter {
  bark: THREE.BufferGeometry;
  twig: THREE.BufferGeometry;
}
/** One picture book of bare trees, laid out as the summer one (see manifest.json): 12 sides, three heights of the camera. draw() makes some pictures more. */
export class BareAtlas {
  rt: THREE.WebGLRenderTarget;
  private jobs: { t: number; ie: number; ia: number }[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera();
  private begun = false;
  private shown = -1;
  constructor(
    private r: THREE.WebGLRenderer,
    private table: { columns: number; picture: [number, number]; trees: { radius: number; height: number; block: [number, number] }[] },
    size: [number, number],
    private map: THREE.Texture,
    private who: { s: Sitter; m: THREE.Matrix4 }[][],
    private EL: number[],
    private AZ: number,
    /** size against the summer pictures */ scale: number,
  ) {
    this.rt = new THREE.WebGLRenderTarget(size[0] * scale, size[1] * scale, {
      format: THREE.RGFormat,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    this.scene.matrixWorldAutoUpdate = true;
    table.trees.forEach((_, t) => {
      for (let ie = 0; ie < EL.length; ie++) for (let ia = 0; ia < AZ; ia++) this.jobs.push({ t, ie, ia });
    });
  }
  /** Makes the shaders with one tiny picture. */
  static warm(r: THREE.WebGLRenderer) {
    const map = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    map.needsUpdate = true;
    const a = new BareAtlas(
      r,
      { columns: 1, picture: [1, 1], trees: [{ radius: 1, height: 1, block: [0, 0] }] },
      [8, 8],
      map,
      [[{ s: { bark: speck(true), twig: speck() }, m: new THREE.Matrix4() }]],
      [0],
      1,
      1,
    );
    a.keep = true;
    a.draw(1);
    a.rt.dispose();
    BareAtlas.first = a;
  }
  /** its materials stay, or the shaders would go with them */ private static first: BareAtlas | null = null;
  private keep = false;
  get done() {
    return this.jobs.length === 0;
  }
  private barkM = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { map: { value: null } },
    vertexShader:
      'attribute vec4 color; varying vec2 v; varying vec3 c; void main(){ v=uv; c=color.rgb*1.25; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'varying vec2 v; varying vec3 c; uniform sampler2D map; void main(){ if(v.x>=.25) discard; gl_FragColor=vec4(vec3(dot(texture2D(map,v).rgb*c,vec3(.3,.6,.1))),1.); }',
  });
  private twigM = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { px: { value: 0.05 }, eye: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 aT; attribute vec2 aS; attribute float aQ; varying float vTone,vRib; uniform float px; uniform vec3 eye; void main(){ vec3 posW=(modelMatrix*vec4(position,1.)).xyz, axW=normalize(mat3(modelMatrix)*aT.xyz), eyeW=eye; ${RIBBON('px', '.3')} gl_Position=projectionMatrix*viewMatrix*vec4(posW,1.); }`,
    fragmentShader: `varying float vTone,vRib; void main(){ gl_FragColor=vec4(vec3(dot(${TONE}fract(vTone*17.)),vec3(.3,.6,.1))),1.); }`,
  });
  /** Every picture is painted four times as large here with smooth edges, then copied into the book: brightness and cover. */
  private desk: THREE.WebGLRenderTarget | null = null;
  private copyM = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { map: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy*2.,0.,1.); }',
    fragmentShader:
      'varying vec2 v; uniform sampler2D map; uniform vec2 px; void main(){ vec4 s=vec4(0.); for(int i=0;i<4;i++) s+=texture2D(map,v+px*vec2(i%2==0?-.5:.5,i<2?-.5:.5)); gl_FragColor=vec4(s.r*.25,s.a*.25,0.,1.); }',
  });
  private page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.copyM);
  private pages = new THREE.Scene();
  /** At most n pictures and about `work` triangles; always one at least. */
  draw(n: number, work = 1e12) {
    if (this.done) return;
    const r = this.r,
      old = r.getRenderTarget(),
      ac = r.autoClear,
      sa = r.shadowMap.autoUpdate,
      col = r.getClearColor(new THREE.Color()),
      al = r.getClearAlpha(),
      rt = this.rt,
      W = rt.width,
      H = rt.height;
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;
    this.barkM.uniforms.map.value = this.map;
    const mips = rt.texture.generateMipmaps;
    rt.texture.generateMipmaps = false;
    if (!this.begun) {
      this.begun = true;
      rt.viewport.set(0, 0, W, H);
      rt.scissorTest = false;
      r.setRenderTarget(rt);
      r.setClearColor(0, 0);
      r.clear();
    }
    for (; n > 0 && work > 0 && this.jobs.length; n--) {
      const { t, ie, ia } = this.jobs.shift()!;
      for (const w of this.who[t]) work -= (w.s.bark.index!.count + w.s.twig.index!.count) / 3;
      const T = this.table.trees[t],
        [pw, ph] = this.table.picture,
        id = ie * this.AZ + ia,
        x = (T.block[0] + (id % this.table.columns) * pw) * W,
        y = (T.block[1] + Math.floor(id / this.table.columns) * ph) * H,
        a = (ia * 2 * Math.PI) / this.AZ,
        e = this.EL[ie],
        hx = T.radius,
        hy = 0.5 * T.height * Math.cos(e) + T.radius * Math.sin(e),
        f = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
      if (this.shown !== t) {
        this.shown = t;
        this.scene.clear();
        for (const w of this.who[t])
          for (const [g, m] of [
            [w.s.bark, this.barkM],
            [w.s.twig, this.twigM],
          ] as const) {
            const o = new THREE.Mesh(g, m);
            o.frustumCulled = false;
            o.matrixAutoUpdate = false;
            o.matrix.copy(w.m);
            this.scene.add(o);
          }
      }
      const c = this.cam;
      c.left = -hx;
      c.right = hx;
      c.top = -hy;
      c.bottom = hy;
      /* pictures stand on their head in the book */ c.near = 0.1;
      c.far = 200;
      c.position.set(0, T.height / 2, 0).addScaledVector(f, 80);
      c.up.set(0, 1, 0);
      c.lookAt(0, T.height / 2, 0);
      c.updateProjectionMatrix();
      this.twigM.uniforms.eye.value.copy(f);
      this.twigM.uniforms.px.value = (2 * hx) / (pw * W);
      const w = Math.round(pw * W) - 2,
        h = Math.round(ph * H) - 2;
      this.desk ??= new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4 });
      r.setRenderTarget(this.desk);
      r.setClearColor(0, 0);
      r.clear();
      r.render(this.scene, c);
      this.page.frustumCulled = false;
      this.pages.add(this.page);
      this.copyM.uniforms.map.value = this.desk.texture;
      this.copyM.uniforms.px.value.set(0.5 / w, 0.5 / h);
      rt.viewport.set(Math.round(x) + 1, Math.round(y) + 1, w, h);
      if (!this.jobs.length) rt.texture.generateMipmaps = mips;
      r.setRenderTarget(rt);
      r.render(this.pages, c);
    }
    if (!this.done) rt.texture.generateMipmaps = mips;
    else {
      this.scene.clear();
      if (!this.keep) {
        this.barkM.dispose();
        this.twigM.dispose();
        this.copyM.dispose();
      }
      this.desk?.dispose();
      this.desk = null;
    }
    r.autoClear = ac;
    r.shadowMap.autoUpdate = sa;
    r.setClearColor(col, al);
    r.setRenderTarget(old);
  }
}
