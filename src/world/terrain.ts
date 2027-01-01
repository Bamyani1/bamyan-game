import * as THREE from 'three';
import type { Game } from '../core/types';
import { once } from '../core/spare';
import { divide, type Parts } from '../core/parts';
import { inCore, middleOf, TILE, tileAt, tileKey } from './valley/format';
import { pave } from './strips';
import { crests } from './range';
import { breath, inTurns } from '../core/steps';
import { picture } from '../core/picture';
import { both, small } from '../core/blob';
import type { Asked, Beside } from '../core/beside';
import { plots } from './plots';
import { NS, corners, noise } from '../core/noise';
import { here } from '../city';
import { level } from '../core/plain';
import { NORTH, ROW } from './amir/data';
import { LAKE_GROUND } from './amir/ground';
/** Ground layers: [texture set, tile metres, fallback colour]. */
const LAYERS: [string, number, number][] = [
  ['dry_dirt', 3.2, 0xa98a64],
  ['gravel', 2.6, 0x9c8a72],
  ['cliff_rock', 9, 0xb58e62],
  ['green_grass', 2.4, 0x5d7a35],
  ['dry_grass', 2.8, 0x9b8a52],
  ['ploughed_field', 3.4, 0x75563a],
  ['crop_field', 3, 0x54702f],
  ['river_pebbles', 2.4, 0x8a8478],
  ['dirt_road', 4.2, 0x9d8262],
];
/** Gullies that run down the slopes, worked out on the graphics card. Own method: patchy noise is smeared along the fall of the ground, which draws it out into runnels; each finer layer follows the ground as the coarser runnels have already bent it, so side gullies turn into the main ones. xy = bend of the ground, z = height (0 in the runnel), a = trees. */
export interface GullyJob {
  normals: THREE.Texture;
  /** how thick the trees stand */ wood?: THREE.Texture;
  /** side in metres */ size: number;
  /** widest spacing in metres */ cell: number;
  layers: number;
  blur: number;
  /** 0: runnels as on Bamyan's earth; 1: broken rock. Heights of 30 m make a city's hills so even that the runnels combed them into parallel stripes: here they are short, wander, are missing in places and lie between knobs of rock */ wild?: number;
  /** place on the map of its corner, so that neighbours go on in one pattern */ at?: [number, number];
  out: THREE.WebGLRenderTarget;
}
export class Gullies {
  private u = {
    tN: { value: null as THREE.Texture | null },
    tW: { value: null as THREE.Texture | null },
    tH: { value: null as THREE.Texture | null },
    gap: { value: 1 },
    amp: { value: 0 },
    layer: { value: 0 },
    SZ: { value: 1 },
    D: { value: 1 },
    blur: { value: 0 },
    deep: { value: 1 },
    wild: { value: 0 },
    at: { value: new THREE.Vector2() },
  };
  private none = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat);
  private sc = new THREE.Scene();
  private cam = new THREE.Camera();
  private q: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private carve: THREE.ShaderMaterial;
  private pack: THREE.ShaderMaterial;
  private a: THREE.WebGLRenderTarget | null = null;
  private b: THREE.WebGLRenderTarget | null = null;
  private job: GullyJob | null = null;
  private n = 0;
  constructor(private r: THREE.WebGLRenderer) {
    const head =
      'varying vec2 v; uniform sampler2D tN,tW,tH; uniform float gap,amp,layer,SZ,D,blur,deep,wild; uniform vec2 at; vec2 bend(vec2 q){ vec2 e=vec2(D/SZ,0.); return vec2(texture2D(tH,q+e.xy).r-texture2D(tH,q-e.xy).r,texture2D(tH,q+e.yx).r-texture2D(tH,q-e.yx).r)/(2.*D); }';
    const pass = (body: string) =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: this.u,
        vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: head + body,
      });
    this.carve = pass(/* glsl */ `
    float spot(vec2 c){ uvec2 q=uvec2(ivec2(c)+32768); uint n=q.x*1664525u+q.y*22695477u+uint(layer)*977u; n^=n>>15; n*=2246822519u; n^=n>>13; return float(n&65535u)/65535.; }
    float patches(vec2 m){ vec2 c=floor(m), f=smoothstep(0.,1.,m-c); return mix(mix(spot(c),spot(c+vec2(1.,0.)),f.x),mix(spot(c+vec2(0.,1.)),spot(c+vec2(1.,1.)),f.x),f.y); }
    vec2 fall(vec2 m){ vec2 q=m/SZ; vec2 n=textureLod(tN,q,blur+1.).xz*2.-1.; n-=bend(q)*1.6; if(wild>0.){ float a=(patches((m+at)/(gap*1.7)+7.3)-.5)*4.2*wild; n=vec2(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a)); } return n; }
    void main(){ vec2 P=v*SZ; float sum=0., wt=0.; for(int way=-1;way<=1;way+=2){ vec2 m=P; for(int k=0;k<9;k++){ if(k>0||way>0){ float w=1.-float(k)/9.5; sum+=patches((m+at)/(gap*.5))*w; wt+=w; } vec2 d=fall(m); float l=length(d); if(l<.004) break; m+=float(way)*d/l*gap*mix(.42,.2,wild); } }
      float t=(sum/wt-.5)*2.6; float h=1.-exp(-3.2*abs(t+.12)); /* sharp runnels between rounded backs */ if(wild>0.){ vec2 m=(P+at)/gap; m+=(vec2(patches(m*.6+3.1),patches(m*.6+11.7))-.5)*1.9; float k=1.-abs(patches(m*1.3)*2.-1.), some=smoothstep(.35,.7,patches((P+at)/61.+layer*5.)); h=mix(.62,mix(h,1.08-k*k*1.05,.62),mix(.25,1.,some)); } h=mix(.62,h,smoothstep(.012,.09,length(textureLod(tN,v,blur).xz*2.-1.))); gl_FragColor=vec4(texture2D(tH,v).r+(h-.62)*amp,0.,0.,1.); }`);
    this.pack = pass(
      'void main(){ vec2 s=bend(v); float h=texture2D(tH,v).r/deep; gl_FragColor=vec4(clamp(-s*.34+.5,0.,1.),clamp(h*.42+.6,0.,1.),texture2D(tW,v).r); }',
    );
    this.none.needsUpdate = true;
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.carve);
    this.q.frustumCulled = false;
    this.sc.add(this.q);
  }
  /** a picture is in the making, one layer in each frame */ get busy() {
    return !!this.job;
  }
  private target(px: number, last: boolean) {
    return new THREE.WebGLRenderTarget(px, px, {
      depthBuffer: false,
      format: last ? THREE.RGBAFormat : THREE.RedFormat,
      type: last ? THREE.UnsignedByteType : THREE.HalfFloatType,
      generateMipmaps: last,
      minFilter: last ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  }
  /** An empty picture for a job. */
  picture(px = 2048) {
    const t = this.target(px, true);
    t.texture.anisotropy = 4;
    return t;
  }
  start(j: GullyJob) {
    const px = j.out.width,
      u = this.u;
    if (this.a?.width !== px) {
      this.a?.dispose();
      this.b?.dispose();
      this.a = this.target(px, false);
      this.b = this.target(px, false);
    }
    this.job = j;
    this.n = 0;
    u.tN.value = j.normals;
    u.tW.value = j.wood ?? this.none;
    u.SZ.value = j.size;
    u.D.value = j.size / px;
    u.blur.value = j.blur;
    u.wild.value = j.wild ?? 0;
    u.deep.value = j.cell * 0.22;
    u.at.value.set(...(j.at ?? [0, 0]));
  }
  /** One layer for each call; true when the picture is done. */
  step() {
    const j = this.job;
    if (!j) return true;
    const r = this.r,
      u = this.u,
      was = r.getRenderTarget(),
      i = this.n++,
      px = j.out.width;
    if (!i) {
      const col = new THREE.Color(),
        al = r.getClearAlpha();
      r.getClearColor(col);
      r.setClearColor(0, 0);
      r.setRenderTarget(this.a);
      r.clear();
      r.setClearColor(col, al);
    }
    u.tH.value = this.a!.texture;
    if (i < j.layers) {
      u.gap.value = Math.max(j.cell / 2.1 ** i, (j.size / px) * 2.5);
      u.amp.value = (j.cell / 2.1 ** i) * 0.22;
      u.layer.value = i + 1;
      this.q.material = this.carve;
      r.setRenderTarget(this.b);
      [this.a, this.b] = [this.b, this.a];
    } else {
      this.q.material = this.pack;
      r.setRenderTarget(j.out);
      this.job = null;
    }
    r.render(this.sc, this.cam);
    r.setRenderTarget(was);
    if (!this.job && px > 1024) {
      /* the big work pictures are needed once; three makes them again if it must */ this.a!.dispose();
      this.b!.dispose();
    }
    return !this.job;
  }
  run(j: GullyJob) {
    this.start(j);
    while (!this.step());
    return j.out.texture;
  }
}
/** Bumps of the far mountains smaller than this angle, seen from the town, are left to their picture. */ const BUMP = 0.0024;
/** The two halves of range.avif, the range behind the cliff and the Koh-e Baba: west and north edge, width and depth in metres (tools/geo/range_detail.py). */
const RANGE = ['-16384.,-17920.,32768.,14848.', '-22528.,5632.,49152.,17920.'];
/** How far fine ground reaches. */ const FINE = { low: 0.55, medium: 0.75, high: 1, ultra: 1 };
const S = 1024,
  CH = 256,
  SEG = [128, 64, 32, 16];
/** Pictures of one square of ground: normals, cover, plots, gullies, crops and plot edges, colour from above. */
export type GroundMaps = Record<'tN' | 'tA' | 'tP' | 'tG' | 'tE' | 'tM', THREE.Texture>;
export class Terrain {
  group = new THREE.Group();
  mat!: THREE.MeshStandardMaterial;
  private shared!: Record<string, THREE.IUniform>;
  private geos = new Map<string, THREE.BufferGeometry>();
  private chunks: { m: THREE.Mesh; i: number; k: number; lod: number; steep: boolean }[] = [];
  /** four far chunks drawn as one */ private blocks: { m: THREE.Mesh; i: number; k: number; lod: number; of: number[] }[] = [];
  private t = 0;
  /** squares of ground outside the town, see world/valley */ /** the material of the mountains */ far!: THREE.Material;
  private tiles = new Set<number>();
  gullies: Gullies;
  private slopes: Promise<Asked['near'][1]>;
  private around: Promise<Asked['far'][1]>;
  private fields: Promise<Asked['plots'][1]>;
  /** laid by the helper; ground.ts makes meshes of them */ roads: Promise<Asked['roads'][1]>;
  private pictures: Promise<Asked['layers'][1]>;
  /** Asks for the long sums at once, before the town takes the green away where people walk. maps knows the map, pics unpacks pictures meanwhile. */
  constructor(
    private g: Game,
    maps: Beside,
    pics: Beside,
  ) {
    this.gullies = new Gullies(g.engine.renderer);
    for (const [i, k] of g.world.valley?.tiles ?? []) this.tiles.add(tileKey(i, k));
    {
      const w = g.world;
      pave(w.splatA.data, w.splatA.width, (2 * w.half) / (w.splatA.width - 1), -w.half, -w.half, w.j.roads);
    }
    const { h, far, res, half, cell, splatA, splatB, trees, j } = g.world;
    void maps.ask('map', { h, far, res, half, cell, splatA, splatB, trees });
    this.slopes = maps.ask('near', null);
    this.fields = maps.ask('plots', j.channels ?? []);
    this.roads = maps.ask('roads', { roads: j.roads, bridges: j.bridges });
    this.around = maps.ask('far', { res: j.far.res, half: j.far.half });
    this.pictures = Promise.all(LAYERS.map(async ([name, , fb]): Promise<[string, number, string]> => [name, fb, await g.assets.ext(name)])).then((list) => {
      const base = new URL(g.assets.base, location.href).href;
      void both(list.flatMap(([n, , e]) => ['col', 'nor', 'arm'].map((k) => base + small(n, k, e, S)))).then((l) => pics.ask('had', l));
      return pics.ask('layers', { base, list, S });
    });
  }
  private open(i: number, k: number) {
    return inCore(i, k) || this.tiles.has(tileKey(i, k));
  }
  /** A city of tiles alone: no ground of its own here, only what all tiles share, and the mountains around. */
  private async bare() {
    const { col, nor, avg } = await this.arrays();
    this.shared = { tCol: { value: col }, tNor: { value: nor }, uAvg: { value: avg }, uTile: { value: LAYERS.map((l) => 1 / l[1]) } };
    plots.half = -1;
    this.group.add(await this.farMesh());
    this.g.scene.add(this.group);
    this.fence();
  }
  async init() {
    if (!this.g.world.core) return this.bare();
    const w = this.g.world,
      n = w.res,
      [nr, pl, { col, nor, avg }, mk] = await Promise.all([
        this.slopes,
        this.fields,
        this.arrays(),
        picture(import.meta.env.BASE_URL + 'data/macro.jpg', false),
      ]);
    mk.colorSpace = THREE.SRGBColorSpace;
    /* the menu is up while the ground is built: `breath()` lets the page draw and answer between the pieces */ await breath();
    const { tx, water, ...rest } = pl;
    for (const l of water) {
      const p: number[] = [];
      for (let i = 0; i < l.length; i += 2) p.push(l[i], w.heightAt(l[i], l[i + 1]), l[i + 1]);
      w.flows.push({ p, w: 0.26, jui: false, flat: true });
    }
    Object.assign(plots, rest, { n, half: w.half });
    const tP = new THREE.DataTexture(tx, n, n);
    tP.needsUpdate = true;
    const nt = new THREE.DataTexture(nr, n, n);
    nt.minFilter = THREE.LinearMipmapLinearFilter;
    nt.magFilter = THREE.LinearFilter;
    nt.generateMipmaps = true;
    nt.anisotropy = 4;
    nt.needsUpdate = true;
    const dt = (im: ImageData, near: boolean) => {
      const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), im.width, im.height);
      t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter;
      t.minFilter = near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = !near;
      t.needsUpdate = true;
      return t;
    };
    this.shared = { tCol: { value: col }, tNor: { value: nor }, uAvg: { value: avg }, uTile: { value: LAYERS.map((l) => 1 / l[1]) } };
    await breath();
    const wood = new THREE.DataTexture(plots.trees, 1024, 1024, THREE.RedFormat);
    wood.minFilter = wood.magFilter = THREE.LinearFilter;
    wood.needsUpdate = true;
    const m = (this.mat = this.ground(
      {
        tN: nt,
        tA: dt(w.splatA, false),
        tP,
        tG: this.gullies.run({ normals: nt, wood, size: 2 * w.half, cell: 34, layers: 3, blur: 2, out: this.gullies.picture() }),
        tE: dt(w.splatB, false),
        tM: mk,
      },
      [-w.half, -w.half, 2 * w.half, n],
      false,
    ));
    const c = (2 * w.half) / CH;
    for (let k = 0; k < c; k++)
      for (let i = 0; i < c; i++) {
        await breath();
        const me = new THREE.Mesh(this.geo(i, k, 3), m);
        me.receiveShadow = true;
        me.name = 'terrain';
        me.onBeforeShadow = () => {
          const u = me.geometry.userData;
          if (u.coarse) me.geometry.setDrawRange(u.full, u.coarse);
        };
        me.onAfterShadow = () => me.geometry.setDrawRange(0, me.geometry.userData.full);
        const steep = this.steep(i, k);
        me.castShadow = steep;
        this.g.engine.view.divide(me, undefined, false);
        this.chunks.push({ m: me, i, k, lod: 3, steep });
        this.group.add(me);
      }
    for (let k = 0; k < c; k += 2)
      for (let i = 0; i < c; i += 2) {
        await breath();
        const me = new THREE.Mesh(this.geo(i, k, 3, 2), m);
        me.receiveShadow = true;
        me.name = 'terrain';
        me.visible = false;
        this.g.engine.view.divide(me, undefined, false);
        this.blocks.push({ m: me, i, k, lod: 3, of: [k * c + i, k * c + i + 1, (k + 1) * c + i, (k + 1) * c + i + 1] });
        this.group.add(me);
      }
    this.group.add(await this.farMesh());
    this.g.scene.add(this.group);
    await breath();
    this.lod(true);
    await breath();
    this.g.physics.heightfield(w.h, n, 2 * w.half);
    await breath();
    this.fence();
  }
  /** the unseen walls below: a plane flies through them */ readonly ends = new Set<number>();
  /** The end of the world: an unseen wall 14 m inside every edge where no ground adjoins. */
  private fence() {
    const all = this.g.world.core ? [...Array(16).keys()].map((q) => [q & 3, q >> 2]) : [];
    for (const [i, k] of this.g.world.valley?.tiles ?? []) all.push([i, k]);
    const e = TILE / 2 - 14,
      l = TILE / 2 + 14;
    for (const [i, k] of all)
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (!this.open(i + a, k + b)) this.ends.add(this.g.physics.staticBox(middleOf(i) + a * e, 500, middleOf(k) + b * e, a ? 1 : l, 1500, a ? l : 1).handle);
  }
  /** Material of one square of ground. at: west and north edge, side in metres, samples per side. tiled: a square of the valleys, which may lie at the lakes; all of them run the same shader, the town a shorter one. */
  ground(maps: GroundMaps, at: [number, number, number, number], tiled = true) {
    const u = {
        ...this.shared,
        ...Object.fromEntries(Object.entries(maps).map(([k, t]) => [k, { value: t }])),
        uAt: { value: new THREE.Vector4(...at) },
        uTiled: { value: tiled ? 1 : 0 },
        /* 1 as soon as all ground near the camera has its full detail: coarser ground stands above the roads here and there */ uFine: { value: 0 },
      },
      m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    if (tiled) m.defines = { ...m.defines, LAKES: '' };
    m.userData.snow = m.userData.tracks = true;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
        #define L ${LAYERS.length}
        vec3 vWp; /* place in the world */ uniform sampler2D tN,tA,tP,tG,tM,tE; uniform vec4 uAt; uniform float uTiled,uFine; uniform mediump sampler2DArray tCol,tNor; uniform vec3 uAvg[L]; uniform float uTile[L]; uniform vec4 gSeason; uniform vec2 gCrop; uniform float gTime; vec3 gN; float gR, gAO, gRk=0., gJu=0., gFilm=0., gCrust=0., gWet=0.; /* lakes: water a finger deep over lime, and how much a slope is loose debris */
        /* rock on a slope, one projection: gradients come from outside, so blending leaves no seam; close by the same rock again, 2 m wide */
        void layR(vec2 p, vec2 gx, vec2 gy, float far, float nd, float w, inout vec4 c, inout vec4 n, inout float tw){ if(w<.02) return; float t=uTile[2]; vec2 q=p*t; gx*=t; gy*=t; vec3 qb=vec3(q.yx*.137+.3,2.); vec4 a=mix(textureGrad(tCol,vec3(q,2.),gx,gy),textureGrad(tCol,qb,gx.yx*.137,gy.yx*.137),.28+.5*far), m=mix(textureGrad(tNor,vec3(q,2.),gx,gy),textureGrad(tNor,vec3(q*.137+.3,2.),gx*.137,gy*.137),.2+.5*far);
          if(nd>.01){ vec3 qd=vec3(q*4.3+.17,2.); a.rgb*=mix(1.,clamp(dot(textureGrad(tCol,qd,gx*4.3,gy*4.3).rgb,vec3(1.))/dot(uAvg[2],vec3(1.)),.4,1.8),nd*.85); m.xy+=(textureGrad(tNor,qd,gx*4.3,gy*4.3).xy-.5)*nd*.9; } float ww=w*(.35+dot(a.rgb,vec3(.33))*1.4); c+=a*ww; n+=m*ww; tw+=ww; }
        float hs(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float ns(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); vec4 v=texelFetch(tNor,ivec3((ivec2(i)&${NS - 1})+ivec2(512,0),L),0); vec2 m=mix(v.xz,v.yw,f.x); return mix(m.x,m.y,f.y); } /* soft noise, see noise.ts */
        /* small stones: xy = lean of their side, z = 1 on a stone, w = shade */
        vec4 pebble(vec2 p, float dens){ vec2 c=floor(p), f=fract(p)-.5; float h=hs(c+3.7); if(h>dens) return vec4(0.); float a=hs(c)*6.28, r=.13+.3*hs(c+9.1)*hs(c+5.); vec2 o=(vec2(hs(c+1.3),hs(c+2.9))-.5)*(.9-2.*r); vec2 q=f-o; q=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a)); q.y*=1.45; float d=length(q)/r+.22*sin(atan(q.y,q.x)*3.+h*60.); float in_=1.-smoothstep(.82,1.,d); return vec4((f-o)/r*in_,in_,.75+.5*hs(c+7.7)); }
        /* cracks of dry mud: distance to the nearest border between two cells */
        float crack(vec2 p){ vec2 c=floor(p),f=fract(p); float a=9.,b=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=vec2(float(i),float(j)); float d=length(o+vec2(hs(c+o),hs(c+o+31.))*.9-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }
        void lay(int i, vec2 p, float far, float w, inout vec4 c, inout vec4 n, inout float tw){ if(w<.04) return; float t=uTile[i]; vec2 q=p*t; vec4 b=texture(tCol,vec3(q.yx*.137+.3,i)), a=vec4(uAvg[i],b.a), mb=vec4(.5,.5,1.,.8), ma; if(far>.35) mb=mix(mb,texture(tNor,vec3(q*.137+.3,i)),smoothstep(.35,.6,far)); ma=vec4(.5,.5,1.,mb.a); /* beyond 150 m the fine pattern is smaller than a pixel: its average will do */ if(far<.99){ float z=smoothstep(.85,.99,far); a=mix(texture(tCol,vec3(q,i)),a,z); ma=mix(texture(tNor,vec3(q,i)),ma,z); } vec4 k=mix(a,b,.28+.5*far); vec4 m=mix(ma,mb,.2+.5*far);
          float ww=w*(.35+dot(k.rgb,vec3(.33))*1.4); c+=vec4(k.rgb,k.a)*ww; n+=m*ww; tw+=ww; }`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          /* glsl */ `vWp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz; { /* under a road nothing of this is seen. The road lies 6 to 11 cm higher, so a flat look passes under its edge: there the ground is drawn */ bool own=uTiled>.5; ivec2 c=ivec2(floor(vWp.xz))+2048; vec3 e=cameraPosition-vWp; float d=length(e); if(uFine>.5&&(own||c==(c&4095))&&d<50.&&(.06+.05*smoothstep(25.,80.,d))*length(e.xz)<.8*e.y){ int b, k; if(own){ c=ivec2(floor(vWp.xz-uAt.xy)); b=~int(texelFetch(tE,c>>1,0).a*255.+.5); k=(c.x&1)+2*(c.y&1); } else { b=int(texelFetch(tNor,ivec3(c.x>>3,c.y>>2,L),0)[c.y&3]*255.+.5); k=c.x&7; } if(((b>>k)&1)==1){ gl_FragColor=vec4(.1,.09,.08,1.); return; } } }`,
        )
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
        vec2 uvw=(vWp.xz-uAt.xy)/uAt.z; vec2 uvt=(uvw*(uAt.w-1.)+.5)/uAt.w; float dist=length(cameraPosition-vWp); float far=smoothstep(12.,160.,dist);
        vec4 nh=texture2D(tN,uvt); vec3 tn=normalize(nh.xyz*2.-1.); gSnowK.xyz=tn; vec4 A=texture2D(tA,uvt); vec2 ue=uvt, eg=vec2(0.), gx=dFdx(uvt), gy=dFdy(uvt); float lod=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))*uAt.w*uAt.w)); float el=0., edge=0.; vec4 PL=vec4(0.);
        // Straight plot edges: step away from the nearest edge, then read the crop there. Below .29 fld comes out as 0.
        if(A.r>.29){ ue+=(vec2(ns(vWp.xz*.9),ns(vWp.xz*.9+40.))-.5)*.5/uAt.z; vec2 tx=vec2(1.5/uAt.z,0.); float eR=textureLod(tE,ue+tx.xy,lod).g, eL=textureLod(tE,ue-tx.xy,lod).g, eU=textureLod(tE,ue+tx.yx,lod).g, eD=textureLod(tE,ue-tx.yx,lod).g; eg=vec2(eR-eL,eU-eD); el=length(eg); edge=(eR+eL+eU+eD)*1.5;
          PL=textureLod(tP,ue+(el>.004?eg/el:vec2(0.))*2.2/uAt.z*(1.-smoothstep(2.5,4.5,edge)),0.); }
        int kd=int(PL.r*255./16.+.5); bool lawn=kd==11; if(lawn){ kd=3; /* the clean look of a worn city (core/wear.ts): the lawn is whole, also where yard.ts thinned it */ A.r=mix(A.r,min(1.,A.r*2.45),uGTidy); } float pr=PL.b, pa=PL.g*3.14159265; vec2 rd=vec2(cos(pa),sin(pa)), rn=vec2(-rd.y,rd.x); vec3 dd=vec3(0.); /* dd: extra tilt of the ground */ float jw=1.; /* how wide the water of a channel is */ float soilc=1.; /* shade of clods and hollows in bare soil */
        float jd=el*2.6+smoothstep(1.35,1.8,edge)*3.; /* metres to the middle of the bank: opposite samples cancel out exactly there */ float n1=ns(vWp.xz*.11), n2=ns(vWp.xz*.028+9.), n3=ns(vWp.xz*1.7); float slope=1.-tn.y; 
        #ifdef LAKES /* Band-e Amir */
        float lk=step(${NORTH}.,vWp.z);
        #else
        const float lk=0.;
        #endif
        float rock=smoothstep(.13+.09*lk,.3+.01*lk,slope+(n1-.5)*.1); float fld=smoothstep(.35,.62,A.r+(n3-.5)*.12)*(1.-rock); float road=smoothstep(.3,.75,A.g+(n3-.5)*.4); float wet=gWet=A.b; float urb=texture2D(tE,uvt).b; vec4 gu=lk>.5?vec4(.5,.5,.6,0.):texture2D(tG,mix(uvt,uvw,uTiled)); /* at the lakes tG is the scanned rock */ float wood=gu.a;
        float peb=smoothstep(.06,.4,wet+(n1-.5)*.45*step(.01,wet)+(n3-.5)*.1)*(1.-lk*.85); gFilm=lk*smoothstep(.22,.7,wet+(n3-.5)*.3+(n1-.5)*.15); rock*=1.-peb; fld*=1.-peb*.8; float base=(1.-rock)*(1.-fld)*(1.-road)*(1.-peb); float grv=smoothstep(.42,.72,n2*.6+n1*.4+slope*1.6)*(1.-urb*.7); vec4 c=vec4(0.),nn=vec4(0.); float tw=0.;
        lay(0,vWp.xz,far,base*(1.-grv),c,nn,tw); lay(1,vWp.xz,far,base*grv,c,nn,tw); lay(8,vWp.xz,far,road*(1.-rock),c,nn,tw); lay(7,vWp.xz,far,peb*(1.-rock)*(1.-road),c,nn,tw);
        vec3 wx=dFdx(vWp), wy=dFdy(vWp);
        if(rock>.02){ float sd=smoothstep(.2,.36,slope), sx=smoothstep(.38,.62,abs(tn.x)/(abs(tn.x)+abs(tn.z)+1e-4)), nd=1.-smoothstep(14.,45.,dist), gr=(1.-smoothstep(.17,.27,slope))*smoothstep(.3,.62,n1*.5+n3*.5)*.75; /* grit lies where it is not too steep */ lay(1,vWp.xz,far,rock*gr,c,nn,tw); float rk=rock*(1.-gr);
          layR(vWp.xz,wx.xz,wy.xz,far,nd,rk*(1.-sd),c,nn,tw); layR(vWp.zy,wx.zy,wy.zy,far,nd,rk*sd*sx,c,nn,tw); layR(vWp.xy,wx.xy,wy.xy,far,nd,rk*sd*(1.-sx),c,nn,tw); }
        float till=gSeason.z*(1.-.35*gSeason.y); float bw=.42+.3*smoothstep(.3,.7,n1); float bank=1.-smoothstep(bw*.8,bw*2.2,edge/(1.+dist*.0012)+n3*.5); bank=max(bank,(1.-lk)*(1.-smoothstep(.25,.7,jd/(1.+dist*.003)+(n3-.5)*.25))); /* every plot has its bank: jd is 0 on the middle of it */ float f1=fld*(1.-road)*(1.-peb); float rc=dot(vWp.xz,rn), rl=dot(vWp.xz,rd), fw=abs(dot(wx.xz,rn))+abs(dot(wy.xz,rn));
        bool ridged=kd==1||kd==4||kd==7||kd==9; float sp=kd==1?.75:kd==4?.54+.2*pr:kd==7?.9:kd==9?.8:.28; float vis=0., wob=0., ph=0., ridge=0.;
        if(f1>.02){ vis=1.-smoothstep(.12,.34,fw/sp); if(vis>0.||kd==8||kd==7){ wob=(ns(vWp.xz*.45)-.5)*.16+(ns(vWp.xz*.07+pr*31.)-.5)*.5; ph=(rc+wob)*6.2831853/sp; vis*=mix(.4,1.,smoothstep(.25,.6,ns(vWp.xz*vec2(.11,.09)+pr*57.))); } /* no plough runs quite true, and rain has flattened some of it */ ridge=.5+.5*cos(ph)*vis;
          float g=kd==3||kd==6?1.:kd==5?max(bank,.8):bank; float pl=(kd==4?1.:kd==1||kd==7||kd==9?.55:0.)*(1.-g); float dg=(kd==2||kd==8?.9:0.)*(1.-g); float bd=(kd==10?1.:kd==5?.35:0.)*(1.-g); float cr=max(0.,1.-g-pl-dg-bd); vec2 rp=vec2(rc,rl); lay(3,vWp.xz,far,f1*g,c,nn,tw); lay(0,rp,far,f1*(pl+bd),c,nn,tw); lay(4,vWp.xz,far,f1*dg,c,nn,tw); lay(6,rp,far,f1*cr*.65,c,nn,tw);
          if(ridged) dd.xy-=rn*sin(ph)*(kd==4?.62:.5)*vis*f1*(1.-bank)*(1.-smoothstep(60.,140.,dist));
          { /* turned earth is never smooth: big clods, crumbs between them, hollows that hold the damp */ float rough=(kd==4?1.:kd==10?.6:kd==1||kd==7?.5*max(1.-gCrop.x,.35):0.)*(1.-bank); if(rough>.01&&dist<170.){ float nd=1.-smoothstep(14.,42.,dist); if(nd>.01){ vec4 c1=pebble(vWp.xz*4.3,.9*rough), c2=pebble(vWp.zx*9.7+4.,.85*rough); float up=max(c1.z,c2.z*.8); dd.xy+=(c1.xy*c1.z*1.+c2.xy*c2.z*(1.-c1.z)*.65)*nd; soilc*=mix(1.,mix(.6,.78+.5*max(c1.w*c1.z,c2.w*c2.z),up),nd*rough); }
            if(rough>.0&&dist<170.){ float h1=ns(vWp.xz*1.35+pr*17.), h2=ns(vec2(rc*.9,rl*.16)+pr*9.); soilc*=mix(1.,(.74+.52*h1)*(.84+.32*h2),rough*(1.-smoothstep(70.,170.,dist))); } } }
          if(kd==10){ vec2 bq=vec2(rc/2.6,rl/7.); vec2 bf=abs(fract(bq)-.5); float ln=max(smoothstep(.40,.48,bf.x)*(1.-smoothstep(.2,.7,fw/2.6)),smoothstep(.455,.49,bf.y)*(1.-smoothstep(.2,.7,fw/3.))); ridge=ln; float bs=smoothstep(.34,.41,bf.x)*(1.-smoothstep(.45,.5,bf.x)); dd.xy-=rn*sign(fract(bq.x)-.5)*bs*.5*(1.-smoothstep(.2,.7,fw/2.6))*(1.-bank);  }
          { /* a small channel along the borders that carry water, see plots.ts */ vec2 q=uvt*uAt.w-.5; ivec2 i=ivec2(floor(q)); q-=vec2(i); float near=texelFetch(tP,i,0).a, run=0.; if(near<.99){ /* metres to its line; a bank that only crosses it stays dry, and the water runs out in a point */ float m=6.*mix(mix(near,texelFetch(tP,i+ivec2(1,0),0).a,q.x),mix(texelFetch(tP,i+ivec2(0,1),0).a,texelFetch(tP,i+1,0).a,q.x),q.y); run=1.-smoothstep(2.6,4.1,m+(n3-.5)*.5); } jw=sqrt(run); gJu=smoothstep(0.,.25,run)*(1.-smoothstep(150.,320.,dist))*f1*(1.-lk); }
          float ju=gJu; jd=jd*1.35/(1.+dist*.0035)+(n3-.5)*.05; float bh=exp(-edge*edge/(bw*bw*.45))*(1.-ju); if(ju>.01) dd.xy-=eg/max(el,1e-4)*smoothstep(.13,.24,jd)*(1.-smoothstep(.4,.65,jd))*.7*ju*(1.-smoothstep(40.,120.,dist)); if(el>.002) dd.xy+=eg/el*smoothstep(.04,.35,el)*edge/(bw*bw*.45)*2.*bh*.26*f1*(1.-smoothstep(120.,260.,dist)); }
        c/=max(tw,1e-4); nn/=max(tw,1e-4); vec3 al=c.rgb; vec4 mac_=texture2D(tM,mix(uvw,uvt,uTiled)); vec3 mac=mac_.rgb;
        #ifdef SNOW
        gSnowK.w+=(1.-mac_.a)*.5*smoothstep(.1,.5,uGSnow.x); /* trodden snow of the ski runs outlasts the sun */
        #endif
        float lum=dot(al,vec3(.33));
        vec3 bare=mac*(lum/ .27)*1.0; al=mix(al,mix(al*(mac/dot(mac,vec3(.333))) ,bare,.6),(1.-f1)*(1.-peb*.7)*(1.-road*.45));
        if(f1>.02){ float r2=fract(pr*13.7), r3=fract(pr*31.3); vec3 soil=vec3(.2,.145,.095)*(.85+.4*r2); vec3 cc;
          if(kd==1){ vec3 gr=mix(vec3(.022,.062,.010),vec3(.042,.090,.013),r2); cc=mix(soil*.75,gr,mix(smoothstep(.15,.6,ridge+(n3-.5)*.5)*.9,1.,.92*smoothstep(26.,48.,dist))); /* where the single plants end the ground takes over their green */ cc=mix(cc,vec3(.5,.49,.45),(.07*smoothstep(.45,.75,n2)+.02)*step(.5,r3)*smoothstep(20.,60.,dist)*(1.-smoothstep(120.,300.,dist))); }
          else if(kd==2){ cc=mix(vec3(.36,.235,.075),vec3(.25,.205,.06),smoothstep(.55,1.,r2)*.8); cc*=.86+.28*ns(vec2(rc*.8,rl*.12)); }
          else if(kd==3) cc=mix(vec3(.028,.082,.012),vec3(.052,.112,.016),r2);
          else if(kd==4){ cc=mix(vec3(.21,.15,.105),vec3(.28,.215,.155),r2); cc*=.72+.45*ridge; }
          else if(kd==5) cc=mix(vec3(.04,.075,.018),vec3(.09,.095,.035),smoothstep(.45,.8,n1));
          else if(kd==6){ cc=mix(vec3(.026,.07,.013),vec3(.04,.088,.016),r3); cc=mix(cc,vec3(.09,.08,.12),(.05+.12*smoothstep(.4,.7,ns(vWp.xz*.6)))*(1.-smoothstep(50.,160.,dist))*step(.6,r2)); }
          else if(kd==7){ float bw1=(n3-.5)*.9+(ns(vWp.xz*.31+pr*19.)-.5)*2.6; /* beds sown by hand: no ruler */ float bl=hs(vec2(floor((rc+bw1*.5)/3.6),floor((rl+bw1*1.6+7.*hs(vec2(floor((rc+bw1*.5)/3.6),pr*90.)))/9.)+pr*40.)); vec3 v1=bl<.3?vec3(.066,.112,.031):bl<.55?vec3(.080,.112,.045):bl<.66?vec3(.088,.094,.042):vec3(.052,.098,.034); v1=mix(v1,vec3(.055,.085,.028),smoothstep(.25,.9,fw/3.6)); cc=mix(soil,v1,max(smoothstep(.25,.7,ridge+(n3-.5)*.4)*.9,.8*smoothstep(26.,48.,dist))); }
          else if(kd==8){ cc=mix(vec3(.40,.295,.145),vec3(.31,.225,.12),r2); float sw=smoothstep(.62,.9,.5+.5*cos((rc+wob*3.)*6.2831853/4.6)+(n3-.5)*.35); cc=mix(cc,vec3(.56,.43,.2),sw*.75*step(.3,r3)*(1.-smoothstep(.2,.6,fw/4.6))); cc*=.9+.2*ridge; }
          else if(kd==9) cc=mix(vec3(.08,.13,.035),vec3(.42,.27,.02),.35*smoothstep(12.,60.,dist));
          else { cc=mix(vec3(.36,.29,.21),vec3(.30,.235,.17),r2); cc*=1.-.3*ridge-.1*smoothstep(.45,.7,n1); }
          { float cv=texelFetch(tE,ivec2(clamp(ue+(el>.004?eg/el:vec2(0.))*2.2/uAt.z*(1.-smoothstep(2.5,4.5,edge)),0.,.9999)*uAt.w),0).r*255.; cc*=1.+.25*clamp((cv-40.*floor(cv/40.+.5))/12.,-1.,1.); } /* tone of this plot in the July picture */ { /* after the harvest: stubble, turned soil, flat brown clover; in spring the young green */ float gone=1.-smoothstep(.15,.75,gCrop.x); /* spring: most bare plots are just ploughed or watered, dark and brown; the cut wheat fields too */ vec3 wetE=mix(vec3(.1,.064,.04),vec3(.18,.128,.083),smoothstep(.62,.9,pr))*(.7+.55*ridge); vec3 dead=kd==2||kd==8?mix(vec3(.36,.285,.165),wetE,kd==8?till:0.):kd==3||kd==6?vec3(.2,.165,.085):kd==5?vec3(.24,.19,.095):mix(soil*(.85+.3*ridge),wetE,till*.95); if(kd==4||kd==10) cc=mix(cc,mix(wetE,vec3(.06,.14,.022),.7*step(.52,fract(pr*9.1))*(.55+.45*ridge)),till*.95); /* half of them show the first rows of shoots */ cc=mix(cc,dead,gone); { /* autumn: most bare plots are freshly turned and dark, some lie dry and pale */ float turn=(kd==4||kd==10?1.:kd==1||kd==7?.6*gone:0.)*gSeason.x*(1.-gSeason.y); cc=mix(cc,mix(vec3(.098,.069,.047),vec3(.138,.099,.067),r2)*(.72+.5*ridge),turn*mix(.9,.25,step(.72,fract(pr*5.3)))); } cc*=soilc; if(kd==2||kd==3||kd==6) cc=mix(cc,mix(vec3(.05,.17,.012),vec3(.082,.175,.022),step(.55,fract(pr*7.3)))*(.85+.3*r3),till*mix(.97,.72,step(.8,fract(pr*3.7)))); } cc*=mix(vec3(1.),vec3(.70,.62,.72),lk); /* wet sedge is darker than clover */ cc*=.8+.4*pr; cc*=.82+.36*ns(vWp.xz*.35);
          if(!lawn&&(kd==1||kd==2||kd==3||kd==6)){ /* a crop is never one even colour: water is let in strip by strip between low bunds, corners it does not reach stay thin and yellow, wind and rain have pressed some of it down */ float st=rc/7.+.35*(ns(vWp.xz*.05+pr*13.)-.5), si=floor(st), sf=abs(fract(st)-.5), sv=1.-smoothstep(.25,.9,fw/7.), on=(kd==1?.2:1.)*(1.-lk)*(1.-gSeason.y)*mix(.25,1.,smoothstep(.15,.75,gCrop.x)); if(on>0.){ float thin=ns(vWp.xz*.052+pr*41.)*.6+ns(vWp.xz*.17+pr*7.)*.4; cc*=mix(1.,.87+.26*hs(vec2(si,floor(pr*255.))),sv*on); cc*=1.-.22*smoothstep(.44,.49,sf+(n3-.5)*.03)*smoothstep(.35,.6,ns(vWp.xz*.13+pr*23.))*sv*on*(1.-smoothstep(.08,.3,fw/7.)); cc=mix(cc,cc*(kd==2?vec3(1.22,1.16,1.):vec3(1.75,1.2,1.05)),smoothstep(.5,.7,thin)*.85*on); cc*=1.-.28*(1.-smoothstep(.3,.55,thin))*on; } } if(lawn){ /* a lawn in a town: thin and yellow where the hose does not reach, worn to the earth in patches and along the paving (yard.ts marks that edge in the weight of the field) */ float th=ns(vWp.xz*.045+3.)*.6+ns(vWp.xz*.16+11.)*.4, wv=1.-smoothstep(.55,.8,A.r+(n3-.5)*.24+(ns(vWp.xz*.55+17.)-.5)*.2), lb=max(wv,.9*smoothstep(.6,.69,ns(vWp.xz*.06+23.)*.6+ns(vWp.xz*.33+5.)*.25+n3*.15)); float lw=1.-uGTidy; cc=mix(cc,cc*vec3(1.6,1.2,1.),.55*lw*smoothstep(.56,.74,th)); cc*=1.-.25*lw*(1.-smoothstep(.3,.5,th)); cc=mix(cc,vec3(.27,.21,.14)*(.8+.4*n3),.88*lb*lw); } float en=edge/(1.+dist*.0012), foot=1.-smoothstep(.22,.5,en+(n3-.5)*.25), path=1.-smoothstep(.28,.75,en+(n3-.5)*.3); if(foot>0.) foot*=smoothstep(.35,.62,ns(vWp.xz*.013+pr*.2)); if(path>0.) path*=smoothstep(.35,.55,ns(vWp.xz*.021+4.)); foot*=1.-.75*smoothstep(50.,220.,dist);  vec3 bc=mix(vec3(.05,.085,.02),vec3(.17,.15,.07),smoothstep(.4,.8,n1*.6+n3*.4)); bc=mix(bc,vec3(.30,.235,.155),max(foot,path)); /* the crown of the bank is trodden earth */ bc=mix(bc,vec3(.285,.22,.14)*(.75+.5*n1),(1.-smoothstep(.08,.34,jd+(n3-.5)*.1))*.8*(1.-gJu)*(1.-lk)); cc=mix(cc,mix(bc,vec3(.045,.085,.018)*(.8+.5*n3),gJu*(1.-smoothstep(.45,.9,jd))),max(max(bank,gJu*(1.-smoothstep(.5,.9,jd)))*.88,foot*(1.-gJu)));
          cc*=(.8+.4*n1)*mix(.8,1.,smoothstep(20.,60.,dist)); cc*=mix(1.,.66,smoothstep(1.15,1.7,cc.g/max(cc.r,1e-3))); /* leaves hold their own shade: a green field is much darker than earth */ al=mix(al,cc*(.45+lum*2.),f1*mix(mix(.62,.9,kd==1||kd==4||kd==7||kd>=9?max(max(till,gSeason.x),kd==4||kd==10?.6:0.):kd==8||kd==2?till:0.),.94,max(far,kd==1||kd==7?smoothstep(26.,48.,dist)*smoothstep(.3,.8,gCrop.x):0.))); }
        { float dorm=max(gSeason.x*.8,gSeason.y); al=mix(al,mix(vec3(max(al.r,al.g*1.14),al.g,min(al.b,al.g*.68)),al.g*vec3(1.3,.95,.6),gSeason.y),dorm*smoothstep(mix(1.,.84,gSeason.y),mix(1.1,.97,gSeason.y),al.g/max(al.r,1e-3))); } /* what was green in the July picture is straw now */
        /* open ground: stones, dry mud, wheel tracks, layers of rock and gullies */
        float litter=smoothstep(.3,.75,wood+(n3-.5)*.3)*(1.-road)*(1.-peb)*mix(.45+.3*n1,1.,max(gSeason.x,gSeason.y)); if(litter>.01){ vec3 lc=mix(vec3(.27,.21,.125),vec3(.38,.295,.15),n3); float nd=1.-smoothstep(10.,26.,dist); lc*=mix(vec3(1.),vec3(2.3,1.72,.4),gSeason.x*(1.-.7*gSeason.y)); if(nd>.01){ vec4 l1=pebble(vWp.xz*7.3,.75), l2=pebble(vWp.zx*9.1+3.,.7); float lz=max(l1.z,l2.z)*nd; lc=mix(lc*mix(1.,.72,nd),mix(vec3(.42,.31,.1),vec3(.3,.19,.08),hs(floor(vWp.xz*7.3)+.5))*(.6+.4*max(l1.w,l2.w)),lz*.8); dd.xy+=(l1.xy*l1.z+l2.xy*l2.z)*.3*nd*litter; } al=mix(al,lc*(.55+lum*1.6),litter*.72); } /* fallen leaves in the groves */
        float open_=(1.-f1)*(1.-road)*(1.-peb*.6)*(1.-smoothstep(.9,1.,wet)); float soft=1.-smoothstep(.1,.2,slope);
        if(open_>.05){ float nd=1.-smoothstep(14.,30.,dist); if(nd>.01){ float dn_=(.10+.34*smoothstep(.45,.75,n2*.5+ns(vWp.xz*.19+3.)*.5))*(1.-urb*.6); vec4 p1=pebble(vWp.xz*3.1,dn_*.7), pb=p1; if(p1.z<=.1) pb=pebble(vWp.zx*8.7+5.,dn_*1.3); float pz=pb.z*nd*open_; al=mix(al,vec3(.37,.325,.265)*pb.w*(.7+lum*1.2),pz*.82); dd.xy+=pb.xy*pz*.5; gRk=pz;
            float mud=smoothstep(.66,.78,ns(vWp.xz*.05+21.)+(n3-.5)*.1)*soft*(1.-pz); if(mud>.02){ float k=crack(vWp.xz*7.5+.5*vec2(n3,ns(vWp.zx*1.9))); float ln=1.-smoothstep(.02,.075,k); al*=mix(1.,.7,ln*mud*nd); al=mix(al,al*vec3(1.12,1.1,1.06),mud*(1.-ln)*.6); } }
          if(dist<400.&&soft>0.){ float ty=smoothstep(.02,.3,urb+.25*smoothstep(.55,.7,n2)); if(ty>0.){ float tg=abs(fract(ns(vWp.xz*.011+2.)*7.)-.5); float tw_=max(1.-smoothstep(.0,.012,abs(tg-.16)),1.-smoothstep(.0,.012,abs(tg-.205)))*soft*ty; al=mix(al,al*vec3(1.2,1.19,1.16),tw_*.45*open_*(1.-smoothstep(120.,400.,dist))); } }
          float hill=smoothstep(.006,.05,slope)*open_*(1.-urb*.8); if(hill>.01){ float loose=lk*(1.-rock); vec2 gd=(gu.xy-.5)*3.1*(1.-.5*lk)*(1.-.72*loose-.35*lk*rock); gd*=mix(.55,1.,smoothstep(40.,300.,dist))/(1.+1.5*dot(gd,gd)); /* no black spots where the ground itself is smooth */ dd.xy-=gd*hill*1.25; al*=mix(1.,.62+.65*gu.z,hill*smoothstep(.01,.12,slope)*(1.-.6*lk)); dd.xy-=gd*hill*.35*smoothstep(.02,.15,slope); /* beyond the town the beds dip and are broken: no colour runs at one height through every hill */ float out_=smoothstep(2048.,3600.,max(abs(vWp.x),abs(vWp.z)))*(1.-lk); float y=vWp.y+(n2-.5)*9.+(n1-.5)*4.+gu.z*3.+(out_>0.?out_*(ns(vWp.xz*.0009+7.)-.5)*130.:0.); float b1=ns(vec2(y*.085,2.)), b2=ns(vec2(y*.37,7.)); vec3 bt=b1<.45?mix(vec3(1.14,.93,.83),vec3(1.12,1.,.84),smoothstep(.2,.45,b1)):mix(vec3(1.12,1.,.84),vec3(1.02,1.05,1.05),smoothstep(.45,.75,b1)); al*=mix(vec3(1.),mix(vec3(1.),bt,1.5)*(.8+.4*b2),hill*.9*(1.-.92*loose)*(out_>0.?mix(1.,.35+.95*smoothstep(.3,.7,ns(vWp.xz*.0017+30.)),out_):1.)); gCrust=loose*smoothstep(.03,.075,slope)*open_;
            float ter=sin((vWp.y+(n1-.5)*2.2+(n3-.5)*.12)*7.)*(1.-smoothstep(30.,90.,dist))*smoothstep(.02,.06,slope)*(1.-rock); if(ter!=0.) dd.xy+=normalize(tn.xz+1e-4)*ter*.15*hill*smoothstep(.42,.68,ns(vWp.xz*.06+13.)); } }
        if(gSeason.z>.05&&open_>.05){ /* spring: a breath of green on open ground, flowers in drifts */ float gf=gSeason.z*open_*(1.-urb*.8)*(1.-rock)${here.farmless ? '*.1' : ''}, dr=.5+.5*sin(vWp.x*.07+2.*sin(vWp.z*.05))*sin(vWp.z*.083+1.7*sin(vWp.x*.041)), ky=.5+.5*sin(vWp.x*.031+1.3*sin(vWp.z*.023)); al=mix(al,vec3(.105,.165,.04)*(.45+lum*1.6),gf*(.25+.45*smoothstep(.35,.75,n1*.6+dr*.4))); float fz=gf*smoothstep(.55,.9,dr+(n3-.5)*.3); if(fz>.01){ vec2 fq=vWp.xz*7.; float fh=hs(floor(fq)+.5); vec2 fo=fract(fq)-.5-(vec2(fract(fh*31.),fract(fh*57.))-.5)*.6; ky+=(fract(fh*17.)-.5)*.3; al=mix(al,ky<.42?vec3(.58,.035,.02):ky<.68?vec3(.74,.50,.05):ky<.86?vec3(.34,.2,.58):vec3(.8,.78,.72),fz*mix(.16,step(.55,fh)*(1.-smoothstep(.12,.2,length(fo))),1.-smoothstep(9.,24.,dist))); } }
        al*=mix(vec3(1.),vec3(.68,.63,.61),(1.-f1)*(1.-peb*.8)*(1.-road*.6)*(1.-urb*.3)); // the satellite colour already holds sunlight
        al=mix(al,mix(vec3(dot(al,vec3(.4,.4,.2))),al,.68)*vec3(.985,1.035,.9),(1.-f1)*(1.-peb*.8)); // texture and satellite both carry the brown: take the double part out
        #ifdef LAKES
        ${LAKE_GROUND}
        #endif
        al=mix(al,mix(vec3(.105,.098,.088),vec3(.2,.17,.13),.35*n1),smoothstep(.25,.7,1.-A.a)*smoothstep(260.,400.,dist)*.9); // tar from afar, as the road pieces fade
        if(dist>8.&&f1<1.){ float mid=ns(vWp.xz*.33)*.55+ns(vWp.xz*.071+5.)*.45; al*=mix(1.,.7+.6*mid,(1.-f1)*(1.-road)*smoothstep(8.,60.,dist)); } al*=mix(1.,.72+nh.a*.56,.8); al*=mix(1.,.5,smoothstep(.55,.95,wet+(n3-.5)*.15)*(1.-lk)); 
        #ifdef USE_FOG
        { float low=(1.-smoothstep(.08,.35,gSunDir.y))*smoothstep(-.12,.02,gSunDir.y); al*=1.+low*mix(.35,.8,f1); /* and light shines through standing leaves */ float lf=low*f1*smoothstep(1.15,1.6,al.g/max(al.r,1e-3)); al*=1.+vec3(1.25,1.,.35)*lf; } /* a low sun lights upright plants, not flat ground: rough earth still catches some, so the two stay close */
        #endif
        gJu*=1.-smoothstep(.13*jw,.21*jw+.001,jd); al=mix(al,vec3(.028,.034,.024),gJu*.92); diffuseColor.rgb*=al; gR=mix(mix(c.a,.35,smoothstep(.85,1.,wet)*.7),.1,gJu); gAO=nn.a;
        vec3 dn=nn.xyz*2.-1.; dn.xy*=mix(.95,.5,far)*(1.-.92*gJu)*(1.-.85*gFilm); dd*=(1.-gJu)*(1.-.9*gFilm); if(gFilm>.02&&dist<120.) dd.xy+=(vec2(ns(vWp.xz*5.+gTime*vec2(-1.1,.4)),ns(vWp.xz*5.+vec2(9.,gTime*.9)))-.5)*.16*gFilm*(1.-dist/120.); vec3 T=normalize(vec3(1.,0.,0.)-tn*tn.x); vec3 Bt=cross(T,tn); gN=normalize(tn*max(dn.z,.2)+T*dn.x-Bt*dn.y+vec3(dd.x,dd.z,dd.y));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = mix(clamp(max(gR,mix(.86,.2,smoothstep(.8,1.,gWet))),.2,1.),.12,max(gJu,gFilm*.85)); /* dry grass and soil never mirror the sun */',
        )
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n float wt=max(max(gJu,gFilm),smoothstep(.85,1.,gWet)); material.specularColor*=mix(.3,1.,wt); material.specularF90=mix(.15,1.,wt);',
        )
        .replace(
          '#include <aomap_fragment>',
          `reflectedLight.indirectDiffuse *= mix(1.,gAO,.8);
        #ifdef USE_FOG
        { /* a slope that hardly faces a low sun: the shadow map, drawn from coarser ground, cuts it into bright islands. Let the sun fade out there instead; level ground keeps all of it. */ float low=(1.-smoothstep(.12,.32,gSunDir.y))*smoothstep(-.06,.0,gSunDir.y); reflectedLight.directDiffuse*=mix(1.,smoothstep(-.03,max(.05,gSunDir.y*.92),dot(tn,gSunDir)),low); }
        #endif`,
        );
    };
    m.userData.maps = u;
    this.g.engine.adoptMaterial(m);
    return m;
  }
  private async arrays() {
    const [{ cd, nd, avg }, { under }] = await Promise.all([this.pictures, this.roads]),
      n = LAYERS.length;
    /* a last layer of the second picture holds notes, because a shader can use no more than 16 pictures: at the left the ground under roads, beside it the noise */
    {
      const at = S * S * 4 * n,
        put = (b: Uint8Array, x: number, w: number) => {
          for (let y = 0; y * w * 4 < b.length; y++) nd.set(b.subarray(y * w * 4, (y + 1) * w * 4), at + (y * S + x) * 4);
        };
      put(under, 0, 512);
      put(corners(), 512, NS);
    }
    const t = (d: Uint8Array, srgb: boolean) => {
      const x = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, S, S, srgb ? n : n + 1);
      x.wrapS = x.wrapT = THREE.RepeatWrapping;
      x.minFilter = THREE.LinearMipmapLinearFilter;
      x.magFilter = THREE.LinearFilter;
      x.generateMipmaps = true;
      x.anisotropy = 8;
      if (srgb) x.colorSpace = THREE.SRGBColorSpace;
      x.needsUpdate = true;
      return once(x);
    };
    return { col: t(cd, true), nor: t(nd, false), avg: avg.map((c) => new THREE.Vector3(...c)) };
  }
  private geo(ci: number, ck: number, lod: number, n = 1) {
    const key = `${ci},${ck},${lod},${n}`;
    let g = this.geos.get(key);
    if (g) return g;
    const w = this.g.world,
      s = SEG[lod] * n,
      st = (CH * n) / s,
      x0 = -w.half + ci * CH,
      z0 = -w.half + ck * CH,
      v = s + 3;
    const C = lod < 2 ? 33 : 0,
      p = new Float32Array((v * v + C * C) * 3),
      nm = new Float32Array(p.length);
    let lo = 1e9,
      hi = -1e9;
    for (let k = 0; k < v; k++)
      for (let i = 0; i < v; i++) {
        const a = Math.min(s, Math.max(0, i - 1)),
          b = Math.min(s, Math.max(0, k - 1)),
          sk = i === 0 || k === 0 || i === v - 1 || k === v - 1;
        const x = x0 + a * st,
          z = z0 + b * st;
        let y = w.h[Math.round((z + w.half) / 2) * w.res + Math.round((x + w.half) / 2)];
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        if (sk) y -= 3 + st * 1.2;
        else if (w.roadAt(x, z) > 0.3) {
          const r = w.nearestRoad(x, z, 8, 3);
          if (r && r.dist < r.road.w / 2 - 0.2) y -= 0.06;
        }
        /* the road surface lies at the true height, the ground under it a little lower */ const o = (k * v + i) * 3;
        p[o] = x;
        p[o + 1] = y;
        p[o + 2] = z;
        nm[o + 1] = 1;
      }
    const full = (v - 1) * (v - 1) * 6,
      ix = new (v * v + C * C > 65535 ? Uint32Array : Uint16Array)(full + (C ? (C - 1) * (C - 1) * 6 : 0));
    let q = 0;
    /* in squares, each with its box, so that only squares in view are drawn */ const T = 8,
      N = v - 1,
      W = Math.ceil(N / T),
      F = W * W,
      P: Parts = { start: new Uint32Array(F), count: new Uint32Array(F), box: new Float32Array(F * 6), key: new Uint16Array(F), group: new Uint8Array(F) };
    for (let t = 0; t < F; t++) {
      const k0 = ((((t / W) | 0) * N) / W) | 0,
        k1 = (((((t / W) | 0) + 1) * N) / W) | 0,
        i0 = (((t % W) * N) / W) | 0,
        i1 = ((((t % W) + 1) * N) / W) | 0;
      P.start[t] = q;
      let y0 = 1e9,
        y1 = -1e9;
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const y = p[(k * v + i) * 3 + 1];
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      P.box.set([p[i0 * 3], y0, p[k0 * v * 3 + 2], p[i1 * 3], y1, p[k1 * v * 3 + 2]], t * 6);
      for (let k = k0; k < k1; k++)
        for (let i = i0; i < i1; i++) {
          const a = k * v + i,
            b = a + 1,
            c = a + v,
            d = c + 1;
          ix[q++] = a;
          ix[q++] = c;
          ix[q++] = b;
          ix[q++] = b;
          ix[q++] = c;
          ix[q++] = d;
        }
      P.count[t] = q - P.start[t];
    }
    // Near chunks carry a coarse copy (8 m grid, a little lower) that only the shadow pass draws.
    for (let k = 0; k < C; k++)
      for (let i = 0; i < C; i++) {
        const x = x0 + i * 8,
          z = z0 + k * 8,
          X = Math.round((x + w.half) / 2),
          Z = Math.round((z + w.half) / 2);
        const y = w.h[Z * w.res + X] - 0.3;
        const o = (v * v + k * C + i) * 3;
        p[o] = x;
        p[o + 1] = y;
        p[o + 2] = z;
        nm[o + 1] = 1;
        if (i < C - 1 && k < C - 1) {
          const a = v * v + k * C + i,
            b = a + 1,
            c = a + C,
            d = c + 1;
          ix[q++] = a;
          ix[q++] = c;
          ix[q++] = b;
          ix[q++] = b;
          ix[q++] = c;
          ix[q++] = d;
        }
      }
    g = new THREE.BufferGeometry();
    g.userData = { full, coarse: ix.length - full, parts: P };
    g.setDrawRange(0, full);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nm, 3));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, lo - 20, z0), new THREE.Vector3(x0 + CH * n, hi, z0 + CH * n));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    this.geos.set(key, g);
    return g;
  }
  private lod(all: boolean) {
    if (!this.mat) return; // a city of tiles alone has no ground of its own
    const c = this.g.camera.position,
      K = FINE[this.g.engine.level];
    let budget = all ? 1e9 : 2;
    const want = this.chunks
      .map((q) => {
        const x = -this.g.world.half + (q.i + 0.5) * CH,
          z = -this.g.world.half + (q.k + 0.5) * CH;
        const d = Math.max(
          0,
          Math.hypot(Math.max(0, Math.abs(c.x - x) - CH / 2), Math.max(0, Math.abs(c.z - z) - CH / 2), Math.max(0, c.y - this.g.world.heightAt(c.x, c.z) - 60)),
        );
        return { q, d, l: d < 180 * K ? 0 : d < 520 * K ? 1 : d < 1200 * K ? 2 : 3 };
      })
      .sort((a, b) => a.d - b.d);
    for (const { q, l } of want)
      if (l !== q.lod) {
        const have = this.geos.has(`${q.i},${q.k},${l},1`);
        if (!have && budget-- <= 0) break;
        q.m.geometry = this.geo(q.i, q.k, l);
        q.lod = l;
        q.m.castShadow = q.steep && l < 2;
      }
    const L = new Map(want.map((e) => [e.q, e.l]));
    for (const b of this.blocks) {
      const q = b.of.map((o) => this.chunks[o]),
        l = Math.min(...q.map((e) => L.get(e)!));
      if (l >= 2 && b.lod !== l && (this.geos.has(`${b.i},${b.k},${l},2`) || budget-- > 0)) {
        b.m.geometry = this.geo(b.i, b.k, l, 2);
        b.lod = l;
      }
      if (b.m.visible !== l >= 2 && (l >= 2 ? b.lod === l : q.every((e) => e.lod === L.get(e)))) {
        b.m.visible = l >= 2;
        for (const e of q) e.m.visible = l < 2;
      }
    }
    (this.mat.userData.maps as { uFine: { value: number } }).uFine.value = +want.every(({ q, l }) => l > 0 || (q.lod === 0 && q.m.visible));
  }
  /** where the camera was when the detail was last chosen: after a cut it is chosen at once */ private seen = new THREE.Vector3();
  update(dt: number) {
    this.t += dt;
    const c = this.g.camera.position,
      w = this.g.world;
    this.g.engine.uniforms.gAir.value = w.core && !w.atLakes ? 0.5 : 0;
    if (this.t > 0.12 || this.seen.distanceToSquared(c) > 100) {
      this.t = 0;
      this.seen.copy(c);
      this.lod(false);
      if (this.back) this.back.visible = c.y - w.heightAt(c.x, c.z) > 45;
    }
  }
  /** Only chunks with real relief cast shadows: flat fields and streets never shade anything. */
  private steep(i: number, k: number) {
    const w = this.g.world,
      x0 = i * CH - w.half,
      z0 = k * CH - w.half;
    let lo = 1e9,
      hi = -1e9,
      s = 0;
    for (let a = 4; a < CH; a += 8)
      for (let b = 4; b < CH; b += 8) {
        const h = w.heightAt(x0 + a, z0 + b);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
        s = Math.max(s, w.slopeAt(x0 + a, z0 + b));
      }
    return hi - lo > 5 && s > 0.4;
  }
  /** Material of far hills: normals, colour from above (both over the same square), half its side and its middle; band: how much of the red and yellow layers of Bamyan the rock shows. */
  farLook(nt: THREE.Texture, ct: THREE.Texture, half: number, at = [0, 0], band = 1, marks: THREE.Texture = level()) {
    const fg = { value: this.gullies.run({ normals: nt, size: 2 * half, cell: 300, layers: 4, blur: 0, out: this.gullies.picture() }) };
    /* once: every quality level compiles its own shader */ const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.userData.snow = m.userData.noProbe = true;
    m.userData.wear = false;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        tFN: { value: nt },
        tFC: { value: ct },
        tFG: fg,
        tFD: { value: marks },
        uFar: { value: new THREE.Vector4(at[0] - half, at[1] - half, 2 * half, band) },
      });
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvec3 vWp; uniform sampler2D tFN,tFC,tFG,tFD; uniform vec4 uFar; ${noise('n3')} float fpx=0.; /* cell: metres of the widest step; steps too small for a pixel of fpx metres are left out */
          float fb(vec2 p,float cell){float a=.5,s=0.;for(int i=0;i<5;i++){float w=1.-smoothstep(.25,.6,fpx/cell);if(w<=0.){s+=a-.015625;break;}s+=a*mix(.5,n3(p),w);p=p*2.07+3.;a*=.5;cell/=2.07;}return s;} uniform vec4 gSeason;`,
        )
        .replace(
          '#include <map_fragment>',
          `vWp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz; if(uFar.w>.9) fpx=length(vViewPosition)*length(dFdy(normalize(vViewPosition))); vec2 fu=(vWp.xz-uFar.xy)/uFar.z; vec3 fcm=texture2D(tFC,fu).rgb; vec3 mk=vec3(.5,0.,0.); if(uFar.w>.9){ vec4 bx=vWp.z<0.?vec4(${RANGE[0]}):vec4(${RANGE[1]}); vec2 q=(vWp.xz-bx.xy)/bx.zw, e=min(q,1.-q); mk.b=smoothstep(0.,.05,min(e.x,e.y)); if(mk.b>0.){ vec2 k=vec2(1.5,.75)/bx.zw; mk.rg=textureGrad(tFD,vec2(q.x,q.y*.5+(vWp.z<0.?0.:.5)),dFdx(vWp.xz)*k,dFdy(vWp.xz)*k).rg; } } float soft=.6*smoothstep(16.,40.,fpx); /* lines as thin as a pixel would flash while the view turns */ /* the level ends at 2.5: on the rim of a ridge a pixel spans kilometres, there the widest level gave light dots */ vec2 fdx=dFdx(fu), fdy=dFdy(fu); float lv=.5*log2(max(dot(fdx,fdx),dot(fdy,fdy))+1e-12)+11.; vec4 tn=textureLod(tFN,fu,clamp(lv+3.*soft,3.*soft,2.5)); vec3 fn=normalize(tn.xyz*2.-1.); float a0=fb(vWp.xz*.012,83.), b0=fb(vWp.xz*.045+vWp.y*.03,22.); vec3 fcx=fcm*vec3(.68,.63,.61)*(.72+.56*a0)*(.8+.4*b0); vec2 gr=vec2(0.); float gk=1.-smoothstep(16.,30.,fpx); if(gk>0.) gr=gk*vec2(fb(vWp.xz*.011+vec2(.4,0.),91.)-a0,fb(vWp.xz*.011+vec2(0.,.4),91.)-a0); fn=normalize(fn+vec3(-gr.x,0.,-gr.y)*1.6*(1.-fn.y+.15)); vec4 gu=vec4(.5,.5,.5,0.); float gl=1.-smoothstep(26.,60.,fpx); if(gl>0.) gu=mix(gu,texture2D(tFG,fu),gl); float hill=smoothstep(.0015,.03,1.-fn.y); fn=normalize(fn-vec3(gu.x-.5,0.,gu.y-.5)*4.2*(1.-soft)*hill); fcx*=mix(1.,.62+.76*gu.z,hill); { float y=vWp.y+(a0-.5)*70.+gu.z*16.; float b1=n3(vec2(y*.013,2.)), b2=n3(vec2(y*.06,7.)); vec3 bt=b1<.45?mix(vec3(1.15,.92,.82),vec3(1.13,1.,.82),smoothstep(.2,.45,b1)):mix(vec3(1.13,1.,.82),vec3(1.,1.05,1.07),smoothstep(.45,.75,b1)); fcx*=mix(vec3(1.),bt*(.86+.28*b2),hill*.85*uFar.w); }
          float grn=1.; if(uFar.w>.5&&uFar.w<.9){ /* the plain round a city: as light as the city's own ground (the picture is half as light), its real contrasts drawn out of the haze, plots where it is green, roofs where it is grey. Without this it lay there like a sea */
            float px=length(vViewPosition)*length(dFdy(normalize(vViewPosition))), lo=1.-smoothstep(250.,800.,vWp.y), fl=1.-smoothstep(.004,.03,1.-tn.y); vec3 wd=textureLod(tFC,fu,5.).rgb; fcx*=mix(1.,2.*clamp(dot(fcm,vec3(1.))/max(dot(wd,vec3(1.)),.02),.5,1.7),lo);
            grn=smoothstep(.93,1.05,fcm.g/max(fcm.r,.01)); float gry=smoothstep(.55,.65,fcm.b/max(fcm.r,.01))*(1.-grn)*fl*lo, an=.3+1.1*n3(floor((vWp.xz+(a0-.5)*260.)/900.)*1.61+.23); /* one way to lie for each block of plots; turning it bit by bit drew them out into long bands */ vec2 q=vWp.xz+(vec2(a0,b0)-.5)*9.; q=vec2(q.x*cos(an)+q.y*sin(an),q.y*cos(an)-q.x*sin(an));
            float w1=(1.-smoothstep(25.,90.,px))*fl*lo, h1=n3(floor(q/vec2(110.,64.))*1.73+.41), w2=1.-smoothstep(9.,30.,px), h2=n3(floor(q/vec2(19.,15.))*1.37+.23); fcx=mix(fcx,fcx*mix(vec3(.95,.86,.7),vec3(.62,1.02,.4),smoothstep(.3,.5,h1)),grn*mix(.7,1.,w1)*lo*gSeason.z); fcx*=1.+(h1-.5)*mix(.14,.75,grn)*w1*(1.-gry); { /* open ground: warm like the city's own, mottled */ float dry=(1.-grn)*(1.-gry)*lo; fcx*=mix(vec3(1.),vec3(1.,.93,.81)*(.8+.22*n3(vWp.xz*.0043+9.)+.22*mix(.5,n3(vWp.xz*.031),w1)),dry); }
            { /* lanes between the blocks */ vec2 e=abs(fract(q/vec2(110.,64.))-.5); h2*=1.-.35*step(.465,max(e.x,e.y*1.03)); } fcx*=mix(vec3(1.),vec3(1.1,1.08,1.1)*mix(1.,.5+1.05*h2,w2),gry); grn=mix(1.,.12+.5*grn,lo); }
          if(uFar.w>.9){ /* the ranges round Bamyan: dark crags between light scree, with the rock seen from above drawn out of its haze */ float up=smoothstep(330.,900.,vWp.y+(a0-.5)*200.), ct=1., sd=1.; { /* crags too small for the measured heights: light and shade of the satellite picture */ sd=mix(1.,pow(max(mk.r*1.992,.05),2.),mk.b); ct=clamp(mix(1.,sd,.6),.5,1.7); } float st=2.-2.*tn.y;
            float rk=up*smoothstep(.05,.17,st+(.62-gu.z)*.22+(b0-.5)*.07+(1.-ct)*.12+max(0.,abs(sd-1.)-.12)*.35); fcx*=mix(1.,pow(ct,1.4)*.86,up*hill); fcx*=mix(1.,sd,hill*smoothstep(150.,500.,vWp.y)); fcx*=mix(vec3(1.),vec3(.88,.81,.72),up); fcx=mix(fcx,mix(vec3(.14,.1,.072),vec3(.235,.178,.13),b0*.6+gu.z*.4)*(.4+.7*ct)*(.6+.6*gu.z)*sd,rk*.8); rk*=1.-soft; fn=normalize(vec3(fn.x*(1.+rk*.9),fn.y,fn.z*(1.+rk*.9))); }
          float cap=uFar.w<.5?texture2D(tFN,fu).a:0., deb=0.; if(uFar.w<.5){ /* the lakes: a red-brown wall under the rim of nearly every ridge, debris below it */ cap=smoothstep(.3,.62,cap+(a0-.5)*.5); vec2 dn2=textureLod(tFN,fu,0.).xz*2.-1.; dn2/=length(dn2)+1e-3; float cr=n3(vWp.xz*.034+a0*2.)*.65+n3(vWp.xz*.011+9.)*.35 /* upright clefts */, tg=0.; for(int q=0;q<5;q++) tg+=n3((vWp.xz-dn2*float(q)*60.)*.0085+3.); tg=tg/5.+.3*(b0-.5);
            vec3 wall_=mix(vec3(.19,.115,.075),vec3(.30,.205,.145),cr)*(.72+.42*cr+.14*n3(vec2(vWp.y*.05+a0*5.+b0*2.,3.))); deb=hill*smoothstep(.02,.07,1.-fn.y)*(1.-cap); vec3 loose=mix(vec3(.185,.178,.135),vec3(.165,.108,.072),smoothstep(.53,.66,tg)*.75)*(.8+.4*b0); fcx=mix(fcx,loose,deb*.88); fcx=mix(fcx,wall_,cap*.85); fn=normalize(vec3(fn.x*(1.+2.6*cap),fn.y,fn.z*(1.+2.6*cap))+vec3(-dn2.y,0.,dn2.x)*(cr-.5)*2.4*cap); } vec3 raw=fcm; float sn=mix(smoothstep(.42,.6,min(raw.r,raw.b)),smoothstep(.34,.52,mk.g+(b0-.5)*.16),mk.b); /* the snow that lay in the middle of June 2020 */ fcx=mix(fcx,mix(vec3(max(fcx.r,fcx.g*1.14),fcx.g,min(fcx.b,fcx.g*.68)),vec3(max(fcx.r,fcx.g*1.26),fcx.g*.96,min(fcx.b,fcx.g*.7)),gSeason.y),max(gSeason.x*.8,gSeason.y)); fcx=mix(fcx,dot(fcx,vec3(.4,.4,.2))*vec3(.86,1.17,.5),gSeason.z*.6*grn*smoothstep(.6,.88,fn.y)*(1.-cap)*(1.-smoothstep(350.,900.,vWp.y))*(.5+.5*a0)); fcx=mix(vec3(dot(fcx,vec3(.4,.4,.2))),fcx,.7)*vec3(.985,1.035,.94); diffuseColor.rgb*=mix(fcx,vec3(.86,.9,.96),sn); gSnowK=vec4(normalize(fn+vec3(0.,.25,0.)),1.); /* far slopes hold snow on ledges too small to see */`,
        )
        /* rough rock far away mirrors nothing: the light from all sides stands in for a second look at the sky */ .replace(
          '#include <lights_fragment_maps>',
          THREE.ShaderChunk.lights_fragment_maps.replace('getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )', 'iblIrradiance * RECIPROCAL_PI'),
        )
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.3; material.specularF90=.1;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fn,0.)).xyz);')
        .replace('#include <aomap_fragment>', 'if(uFar.w>.9) reflectedLight.indirectDiffuse*=vec3(1.02,.86,.7); /* shade in the ranges is lit by the bare slopes across from it, not by the blue sky alone */');
    };
    return m;
  }
  private back: THREE.Mesh | null = null;
  private async farMesh() {
    const w = this.g.world,
      F = w.j.far,
      n = F.res,
      fc = (2 * F.half) / (n - 1),
      town = w.core,
      H = town ? w.half : 2048; /* the lines are the same in every city */
    const fh = (x: number, z: number) => {
      const a = Math.min(n - 1.001, Math.max(0, (x + F.half) / fc)),
        b = Math.min(n - 1.001, Math.max(0, (z + F.half) / fc)),
        i = a | 0,
        k = b | 0,
        u = a - i,
        v = b - k,
        o = k * n + i;
      return (w.far[o] * (1 - u) + w.far[o + 1] * u) * (1 - v) + (w.far[o + n] * (1 - u) + w.far[o + n + 1] * u) * v;
    };
    /* fine lines near the valley, wide ones far out. The edges of the valley tiles lie on these lines, and tools/geo/valley.py bends the ground there to fit them */ const half: number[] =
      [];
    for (const [a, b, n] of [
      [0, H, H / 128],
      [H, 7168, 55],
      [7168, 16384, 54],
      [16384, F.half, 154],
    ])
      for (let i = 0; i < n; i++) half.push(a + ((b - a) * i) / n);
    half.push(F.half);
    const at = [
        ...half
          .slice(1)
          .reverse()
          .map((x) => -x),
        ...half,
      ],
      N = at.length - 1,
      v = N + 1;
    const p = new Float32Array(v * v * 3);
    for (let k = 0; k < v; k++) {
      if (!(k & 15)) await breath();
      for (let i = 0; i < v; i++) {
        const x = at[i],
          z = at[k],
          cx = Math.max(-H, Math.min(H, x)),
          cz = Math.max(-H, Math.min(H, z)),
          d = Math.hypot(x - cx, z - cz);
        const y = town ? fh(x, z) + (w.heightAt(cx, cz) - fh(cx, cz)) * Math.exp(-d / 420) : fh(x, z);
        p.set([x, town && d === 0 ? w.heightAt(x, z) : y, z], (k * v + i) * 3);
      }
    }
    const ix: number[] = [],
      back: number[] = [],
      fine: number[] = [];
    /* the tiles of Band-e Amir lie south of the town in the same numbers, but are never shown with it: the mountains go on there */ const tiled = (x: number, z: number) =>
      (!town || tileAt(z) < ROW) && this.tiles.has(tileKey(tileAt(x), tileAt(z)));
    const line = town ? await inTurns(crests(w.far, n, F.half)) : null,
      lined = (i: number, k: number) => {
        const g = (v: number) => Math.round((v + F.half) / fc);
        for (let b = g(at[k]); b <= g(at[k + 1]); b++) for (let a = g(at[i]); a <= g(at[i + 1]); a++) if (line![b * n + a]) return true;
        return false;
      };
    /** Metres by which the ground leaves this piece when it is drawn in n x n parts. */ const miss = (i: number, k: number, n: number) => {
      const X = (a: number) => at[i] + ((at[i + 1] - at[i]) * a) / 8,
        Z = (b: number) => at[k] + ((at[k + 1] - at[k]) * b) / 8,
        s = 8 / n;
      let top = 0;
      for (let b = 0; b <= 8; b += 2)
        for (let a = 0; a <= 8; a += 2) {
          const i0 = Math.min(8 - s, a - (a % s)),
            k0 = Math.min(8 - s, b - (b % s)),
            u = (a - i0) / s,
            v = (b - k0) / s,
            h = (p: number, q: number) => fh(X(i0 + p * s), Z(k0 + q * s));
          top = Math.max(top, Math.abs(fh(X(a), Z(b)) - (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) - (h(0, 1) * (1 - u) + h(1, 1) * u) * v));
        }
      return top;
    };
    /* the crests that can be seen are drawn as finely as they were measured, 40 m: wide triangles wore their crags down to soft lumps */ const need = (i: number, k: number) => {
      if (!town) return 1;
      const x = (at[i] + at[i + 1]) / 2,
        z = (at[k] + at[k + 1]) / 2,
        d = Math.hypot(x, z);
      if (d < 4200 || d > 30000 || p[(k * v + i) * 3 + 1] < 420) return 1;
      /* the tiles were bent to fit the straight edge of the piece beside them */ const X = at[i + 1] - at[i],
        Z = at[k + 1] - at[k];
      if (tiled(x, z) || tiled(x - X, z) || tiled(x + X, z) || tiled(x, z - Z) || tiled(x, z + Z)) return 1;
      if (!lined(i, k)) return 1;
      const off = [1, 2].map((n) => miss(i, k, n) / d);
      return off[0] < BUMP ? 1 : off[1] < BUMP || d > 17000 ? 2 : 4;
    };
    const parts = new Uint8Array(N * N),
      split = (i: number, k: number) => (i < 0 || k < 0 || i >= N || k >= N ? 1 : (parts[k * N + i] ||= need(i, k)));
    /** One piece in n x n parts. Its edge has all the points of the finer piece beside it, so no gap opens there. */ const cut = (i: number, k: number, n: number, to: number[]) => {
      const X = (a: number, m: number) => (a === m ? at[i + 1] : at[i] + ((at[i + 1] - at[i]) * a) / m),
        Z = (b: number, m: number) => (b === m ? at[k + 1] : at[k] + ((at[k + 1] - at[k]) * b) / m),
        o = v * v + fine.length / 3,
        put = (a: number, b: number, m: number) => {
          const x = X(a, m),
            z = Z(b, m),
            corner = a % m === 0 && b % m === 0;
          fine.push(x, corner ? p[((k + b / m) * v + i + a / m) * 3 + 1] : fh(x, z), z);
        };
      if (n === 4) {
        for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) put(a, b, n);
        for (let b = 0; b < n; b++)
          for (let a = 0; a < n; a++) {
            const q = o + b * (n + 1) + a,
              r = q + n + 1;
            to.push(q, r, q + 1, q + 1, r, r + 1);
          }
        return;
      }
      /* a fan round the middle */ put(1, 1, 2);
      const [w_, s_, e_, n_] = [split(i - 1, k), split(i, k + 1), split(i + 1, k), split(i, k - 1)].map((m) => Math.max(n, m));
      for (let t = 0; t < w_; t++) put(0, t, w_);
      for (let t = 0; t < s_; t++) put(t, s_, s_);
      for (let t = e_; t > 0; t--) put(e_, t, e_);
      for (let t = n_; t > 0; t--) put(t, 0, n_);
      const m = w_ + s_ + e_ + n_;
      for (let t = 0; t < m; t++) to.push(o, o + 1 + t, o + 1 + ((t + 1) % m));
    };
    for (let k = 0; k < N; k++) {
      if (!(k & 7)) await breath();
      for (let i = 0; i < N; i++) {
        const x = at[i],
          z = at[k];
        const inX = town && x >= -H && x < H,
          inZ = town && z >= -H && z < H;
        if (inX && inZ) continue;
        if (tiled((x + at[i + 1]) / 2, (z + at[k + 1]) / 2)) continue;
        /* the first ring is stitched below */ if ((inX && (z === H || at[k + 1] === -H)) || (inZ && (x === H || at[i + 1] === -H))) continue;
        /* the other side of the mountains, never seen from the play area: only for whoever flies */ const a = k * v + i,
          to = w.farHidden((x + at[i + 1]) / 2, (z + at[k + 1]) / 2, (at[i + 1] - x) / 2, (at[k + 1] - z) / 2) ? back : ix;
        const n = split(i, k);
        if (n > 1 || split(i - 1, k) > 1 || split(i + 1, k) > 1 || split(i, k - 1) > 1 || split(i, k + 1) > 1) cut(i, k, n, to);
        else to.push(a, a + v, a + 1, a + 1, a + v, a + v + 1);
      }
    }
    await breath();
    /* stitched ring: every 4 m the far ground starts exactly at the edge of the near ground, with a 6 m skirt below for the coarse near pieces */
    const E = H + 1024 / 11,
      e1 = at.findIndex((x) => Math.abs(x - E) < 0.01),
      e0 = at.findIndex((x) => Math.abs(x + E) < 0.01),
      ring: number[] = [],
      S = 4,
      M = (2 * H) / S;
    const outY = (row: boolean, e: number, t: number) => {
      let i = e0;
      while (i < v - 2 && at[i + 1] <= t) i++;
      const u = (t - at[i]) / (at[i + 1] - at[i]),
        y = (j: number) => p[(row ? e * v + j : j * v + e) * 3 + 1];
      return y(i) * (1 - u) + y(i + 1) * u;
    };
    if (town)
      for (const row of [true, false])
        for (const sg of [-1, 1]) {
          const o = v * v + (fine.length + ring.length) / 3;
          for (let j = 0; j <= M; j++) {
            const t = -H + j * S,
              y = row ? w.heightAt(t, sg * H) : w.heightAt(sg * H, t);
            for (const [r, h] of [
              [sg * E, outY(row, sg > 0 ? e1 : e0, t)],
              [sg * H, y],
              [sg * H, y - 6],
            ])
              ring.push(row ? t : r, h, row ? r : t);
          }
          const flip = row === sg > 0;
          for (let j = 0; j < M; j++)
            if (!this.open(...((c) => (row ? [c, sg > 0 ? 4 : -1] : [sg > 0 ? 4 : -1, c]) as [number, number])(tileAt(-H + (j + 0.5) * S))))
              for (const q of [0, 1]) {
                const a = o + j * 3 + q,
                  b = a + 1,
                  c = a + 3,
                  d = a + 4;
                if (flip) ix.push(a, c, b, b, c, d);
                else ix.push(a, b, c, c, b, d);
              }
        }
    await breath();
    const pp = new Float32Array(p.length + fine.length + ring.length);
    pp.set(p);
    pp.set(fine, p.length);
    pp.set(ring, p.length + fine.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    g.setIndex(ix.concat(back));
    await breath();
    g.computeVertexNormals();
    await breath();
    const g2 = new THREE.BufferGeometry();
    g2.attributes = g.attributes;
    const squares = (g: THREE.BufferGeometry, ix: number[]) => {
      /* squares of 5 km, so that mountains behind the camera are not drawn */ const key = new Uint16Array(ix.length / 3),
        at = (t: number, d: number) =>
          Math.min(15, Math.max(0, Math.floor(((pp[ix[t * 3] * 3 + d] + pp[ix[t * 3 + 1] * 3 + d] + pp[ix[t * 3 + 2] * 3 + d]) / 3 + F.half) / (F.half / 8))));
      for (let t = 0; t < key.length; t++) key[t] = at(t, 2) * 16 + at(t, 0);
      const r = divide(pp, ix, [ix.length], key, 256);
      g.setIndex(new THREE.BufferAttribute(r.i, 1));
      g.userData.parts = r.parts;
    };
    await breath();
    squares(g, ix);
    await breath();
    squares(g2, back);
    const [nd, marks, ct] = await Promise.all([
      this.around,
      town ? picture(import.meta.env.BASE_URL + 'data/range.avif', false).catch(() => undefined) : undefined,
      picture(import.meta.env.BASE_URL + 'data/' + here.data + 'far_color.jpg', false).catch((e: unknown) => {
        if (town) throw e;
        /* a city whose colours from above are not made yet: plain earth */ const t: THREE.Texture = new THREE.DataTexture(
          new Uint8Array([150, 132, 108, 255]),
          1,
          1,
        );
        t.needsUpdate = true;
        return t;
      }),
    ]);
    ct.colorSpace = THREE.SRGBColorSpace;
    ct.anisotropy = 8;
    if (marks) marks.anisotropy = 2;
    const nt = new THREE.DataTexture(nd, n, n);
    nt.minFilter = THREE.LinearMipmapLinearFilter;
    nt.magFilter = THREE.LinearFilter;
    nt.generateMipmaps = true;
    nt.needsUpdate = true;
    const m = this.farLook(nt, ct, F.half, [0, 0], town ? 1 : 0.6 /* the red and yellow bands are Bamyan's */, marks);
    this.far = m;
    const me = new THREE.Mesh(g, m);
    me.name = 'far';
    me.frustumCulled = false;
    this.g.engine.view.divide(me);
    const b = (this.back = new THREE.Mesh(g2, m));
    b.name = 'farBack';
    b.renderOrder = 3;
    b.frustumCulled = false;
    b.visible = false;
    this.group.add(b);
    this.g.engine.view.divide(b);
    return me;
  }
}
