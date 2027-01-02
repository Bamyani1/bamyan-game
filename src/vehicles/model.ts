import { even } from './panes';
import { Loads } from './loads';
import * as THREE from 'three';
import { DIRT, mark } from './dirt';
import { PAINT } from './paint';
import { KINDS, SURFACE } from './surface';
import type { Game, VehicleKind } from '../core/types';
import { Ids } from '../core/bare';
import { picture } from '../core/picture';
import { atOnce, inSteps, inTurns, pause, type Steps } from '../core/steps';
import { blank, level } from '../core/plain';
import { stands } from '../core/later';
import { ajar, cutDoors, DOORS, hinge, REAR, TURN_NORMAL, TURN_PLACE } from './doors';
import { LINK, link } from './links';
import { Move, MOVES, pose } from './moves';
import { plates } from './plates';
import type { Sway } from './cabin';
import { Riders } from './riders';
import { SPECS, VARY, type Look, type Spec } from './specs';
import { here } from '../city';
/** Each vehicle is drawn with a few merged meshes. Paint, dust, damage and lamps are per-instance attributes, so all vehicles of a kind share materials. */
export interface WheelInfo {
  pos: THREE.Vector3;
  r: number;
  steer: boolean;
  left: boolean;
  front: boolean;
  group: number;
}
interface Part {
  geo: THREE.BufferGeometry[];
  /** grid size of each simplified version */ cells: number[];
  mat: THREE.Material;
  glass: boolean;
  /** corners before the doors were cut out: the distant versions have only these */ own?: number;
}
/** Distant versions: everything opaque in one untextured mesh. [0] LOD1 with the wheels apart, [1] LOD2 with wheels, [2] LOD1 with wheels, for parked rows. */
interface Far {
  body: THREE.BufferGeometry[];
  wheels: { group: number; geo: THREE.BufferGeometry }[];
}
export interface Model {
  spec: Spec;
  box: THREE.Box3;
  hw: number;
  hl: number;
  body: Part[];
  wheels: WheelInfo[];
  wheelParts: { group: number; part: Part }[];
  fork: { parts: Part[]; pos: THREE.Vector3; axis: THREE.Vector3 } | null;
  wheel: Wheel | null;
  /** arms and springs that go along with the wheels */ links: { part: Part; use: number[] }[];
  /** wing, flaps and lamps that move or shine by themselves */ moves: { part: Part; use: number[] }[];
  heads: THREE.Vector3[];
  tails: THREE.Vector3[];
  tris: number;
  far: Far;
}
/** 1 while the player looks out of a closed car: dust, mud and snow of its outside then stay off the dashboard, and clouds of dust out of the cab */ export const SEAT = { value: 0 };
const HOOK = (glass: boolean) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.uniforms.uSeat = SEAT;
  s.uniforms.uDirt = DIRT.picture;
  s.vertexShader = s.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute vec4 aC; attribute vec4 aM; attribute vec4 iA; attribute vec4 iB; varying vec4 vC; varying vec4 vM; flat varying vec4 vA; flat varying vec4 vB; varying vec3 vL; ' + DIRT.vertex,
    )
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + TURN_NORMAL)
    .replace('#include <begin_vertex>', '#include <begin_vertex>' + TURN_PLACE + '\nvC=aC; vM=aM; vM.z=dk; vA=iA; vB=iB; vL=position;' + DIRT.pass);
  let f = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
    uniform float uSeat;
    varying vec4 vC; varying vec4 vM; flat varying vec4 vA; flat varying vec4 vB; varying vec3 vL; float vDust; float lampOn(float n){ return mod(floor(floor(vB.y+.5)/n),2.); } /* 1 head lamps, 2 and 4 the two sides of the indicators, 8 reverse */
    float vh(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }${DIRT.pars}${glass ? '' : SURFACE.pars}`,
    )
    .replace(
      '#include <map_fragment>',
      `
    float pk=floor(vA.a/8.+.0005), fa=max(vA.a-8.*pk,0.), mudk=floor(pk/16.)/15., lay=1.-mod(pk,16.)/15.; /* +8 per step of snow brushed off, +128 per step of mud */ float kept=step(3.5,fa)*step(fa,5.5); vec3 bc=vM.z>.5&&vM.z<1.5?((fa>5.5?vL.y<.655||(vL.y>.955&&vL.z>1.33*vL.y-3.25):fa>1.5&&kept<.5&&abs(vL.z)>.86&&vL.y<.93)?vec3(.72,.7,.64):vA.rgb):vC.rgb; float dst=max(0.,fa-2.*floor(fa*.5+.005)); /* a hair more: 4 comes in as 3.9999 on some points, and a spotless car would be all dust there */ /* taxi: +2, white wings; +6, a yellow band and tailgate on white; well-kept car: +4, no rust, glossy */
    #ifdef USE_MAP
      vec4 tx=texture2D(map,vMapUv); tx.rgb=mix(tx.rgb,vec3(1.),kept*step(.1,abs(vM.w-1.25))); /* 1.25: a line between panels */ bc*=mix(vec3(1.),tx.rgb,vC.a); diffuseColor.a*=mix(1.,tx.a,vC.a);
      if(vM.w>1.5&&vM.z>.5&&vM.z<1.5) bc*=mix(vec3(1.),vC.rgb,vC.a*(1.-.85*kept)); /* distant versions: paint shading baked into the corners */
    #endif
    float kd=floor(vM.z+.5); if(kd==8.&&vM.w<.9) kd=9.+floor(4.5-4.*vM.w); /* 10 to 13 */
    float fine=smoothstep(2.6,.9,fwidth(vL.x+vL.y)*800.); /* ribs of the lamp glass, 8 mm, gone before they flicker */ if(kd==2.&&kept>.5); else if(kd==2.&&vC.a<.5){ float fl=.5+.5*fine*sin(vL.x*800.), cl=.5+.5*sin(vL.y*95.); bc=mix(vec3(.3,.32,.34),vec3(.95,.97,.97),.25+.6*fl*(.55+.45*cl)); } /* fluted lens over a bowl */
    else if(kd==2.) bc*=.86+.2*fine*sin(vL.x*800.);
    else if(kd==3.){ vec2 q=abs(fract(vL.xy*130.)-.5); bc*=mix(1.,.55+.8*smoothstep(.48,.1,max(q.x,q.y)),fine); }
    else if(kd==4.||kd==6.) bc*=.92+.2*fine*sin(vL.y*800.);
    float nz=vn(vL*3.1)*.6+vn(vL*11.)*.4; vec3 upv=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float upk=clamp(dot(normalize(vNormal),upv),0.,1.);
    ${DIRT.set(glass)}${glass ? DIRT.wiped : ''}
    float vMud=0., vSnow=0.; if(mudk>.01){ float sp=vn(vL*vec3(7.,5.,7.)+3.)*.55+vn(vL*vec3(23.,17.,23.))*.45; float fly=smoothstep(.66,.74,vn(vL*vec3(44.,34.,44.))+.22*(mudk-vL.y)); vMud=max(smoothstep(.0,.22,mudk*.95-smoothstep(.15,1.05,vL.y)*1.15+(sp-.5)*.8-.2*upk),fly*step(vL.y,.35+mudk*.95)*step(.12,mudk)*.85*(1.-smoothstep(.25,.7,upk)*step(.05,.62-vn(vL*vec3(9.,9.,9.)+5.))))*(kd==5.||kd==7.?.15:1.)*(kd>1.5&&kd<6.5?.6:1.); }
    if(uGSnow.x*lay>.02&&kd!=5.&&gl_FrontFacing) vSnow=clamp((uGSnow.x*lay*1.7-.5*nz-1.5*(1.-smoothstep(.3,.8,upk)))*3.5,0.,1.)*step(.06,max(vC.r,max(vC.g,vC.b))+vC.a);
    ${glass ? '' : 'if(uSeat>.5&&kd!=1.){ float cab=step(abs(vL.x),.85)*smoothstep(2.1,1.6,length(vViewPosition)); vDust*=1.-(kept>.5?.9:.4)*cab; vMud*=1.-cab; vSnow*=1.-cab; }'}`,
    );
  if (glass)
    f = f.replace(
      '#include <color_fragment>',
      `
    diffuseColor.a*=vM.w*(1.-vB.w); diffuseColor.rgb=mix(bc,vec3(.42,.335,.235),vDust*.85); if(vM.z<.5&&vM.w<.2){ diffuseColor.rgb*=.1; diffuseColor.a*=.3; } else if(vM.z<.5){ float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.5); diffuseColor.a=max(diffuseColor.a,(.2+.62*fr)*(1.-vB.w)); if(vM.w>.9) diffuseColor.a=(gl_FrontFacing?.996:.6)*(1.-vB.w); /* black film: even the sun on the seats stays inside, and he still sees out */ } diffuseColor.a=max(diffuseColor.a,vDust*(gl_FrontFacing?.72:.3)*(1.-vB.w)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.06,.037),vMud*.8); diffuseColor.a=max(diffuseColor.a,vMud*.8*(1.-vB.w)); float sg=clamp(uGSnow.x*smoothstep(.72,1.,lay)*(.35+1.6*smoothstep(.1,.45,upk))*1.6-.8*nz,0.,1.)*(1.-vB.w); vSnow=sg; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sg); diffuseColor.a=max(diffuseColor.a,sg*.96);
    float ck=smoothstep(.3,.8,vB.x); if(ck>0.){ vec3 cp=vL-vec3(.25*sign(vL.x),1.1,vL.z>0.?vL.z:vL.z); float an=atan(cp.y,cp.x+vL.z*.6)*6.; float rr=length(vec2(cp.x+vL.z*.35,cp.y))*9.; float w=vn(vL*14.); float c1=abs(fract(an+w*1.3)-.5), c2=abs(fract(rr+w*2.)-.5); float ln=max(smoothstep(.05,.0,c1),smoothstep(.06,.0,c2)*step(.45,vn(vL*5.))); ln*=ck; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),ln); diffuseColor.a=max(diffuseColor.a,ln*.75*(1.-vB.w)); }`,
    );
  else
    f = f.replace(
      '#include <color_fragment>',
      `
    if(vM.z>.5&&vM.z<1.5){ if(vB.x>.05){ float sc=smoothstep(.86-.42*vB.x,.95-.3*vB.x,vn(vL*vec3(2.6,4.,2.1)+vec3(vn(vL*5.),vn(vL*6.+3.),vn(vL*5.5+7.))*1.6)*.55+vn(vL*13.)*.28+vn(vL*37.)*.17); bc=mix(bc,vec3(.09,.075,.06),sc*smoothstep(.05,.7,vB.x)); } /* all this only where it is dented */ bc*=1.-.32*vB.x*nz; ${PAINT.coat}
      float near=smoothstep(32.,24.,vViewPosition.z); if(kept<.5&&near>0.){ /* finer than a dot from farther away */ float hl=vn(vL*vec3(2.,9.,1.7)+3.); if(hl>.62) bc=mix(bc,vec3(.5,.49,.46),smoothstep(.62,.74,hl*vn(vec3(vL.x*7.,vL.y*260.+vL.z*22.,vL.z*3.)+7.))*.26*near); /* hairline scratches; the fine noise only where the coarse one lets it through */
      float cp=vn(vL*31.+5.); if(cp>.54){ float hitk=max(smoothstep(.5,.24,vL.y),smoothstep(1.75,2.1,vL.z)*smoothstep(.9,.6,vL.y)); bc=mix(bc,vec3(.13,.085,.055),smoothstep(.70,.76,cp*vn(vL*150.)+.16*hitk)*.8*near); } /* stone chips: a few millimetres, on the nose and along the sills */ } }
    ${SURFACE.colour}
    if(!gl_FrontFacing&&kd!=7.&&kd!=11.){ bc=vL.y>.38?(kept>.5?vec3(.034,.032,.031):vec3(.30,.27,.23))*(.8+.3*nz):vec3(.03); vDust*=.2; } /* the back of a panel seen from inside: lining */
    if(kept>.5&&kd!=7.&&kd!=11.&&kd!=9.&&(kd!=1.||!gl_FrontFacing)){ float cd=length(vViewPosition), lit=gl_FrontFacing?upk:clamp(-dot(normalize(vNormal),upv),0.,1.); bc+=vec3(.040,.038,.036)*(.75+.5*nz)*(1.-.85*lit)*(kd==5.||!gl_FrontFacing?smoothstep(2.4,1.3,cd):smoothstep(1.5,1.,cd))*smoothstep(.13,.03,max(bc.r,bc.g)); } /* light thrown back from floor and seats, for who sits inside: a black roof is never without shape */
    float cav=1.; /* dust lies in the shade of seams and hollows too */
    #ifdef USE_ROUGHNESSMAP
      cav=mix(1.,texture2D(roughnessMap,vRoughnessMapUv).r,vC.a);
    #endif
    bc=mix(bc,vec3(dot(bc,vec3(.3,.59,.11)))*.8,min(1.,vDust*1.5)); bc=mix(bc,mix(vec3(.45,.36,.25),vec3(.33,.245,.16),spat)*(.8+.3*nz)*mix(1.,cav,.5),vDust); bc=mix(bc,vec3(.1,.066,.04)*(.6+.8*nz),vMud); bc=mix(bc,vec3(.83,.86,.91),vSnow); bc=mix(bc,mix(vec3(.018),vec3(.13,.06,.03),smoothstep(.5,.75,nz)),vB.w); diffuseColor.rgb=bc;`,
    );
  f = f
    .replace(
      '#include <roughnessmap_fragment>',
      `float roughnessFactor=vM.x;
    #ifdef USE_ROUGHNESSMAP
      roughnessFactor*=mix(1.,texture2D(roughnessMap,vRoughnessMapUv).g,vC.a);
    #endif
    gRaw=roughnessFactor;
    #ifdef USE_ROUGHNESSMAP
    gAO=mix(1.,mix(texture2D(roughnessMap,vRoughnessMapUv).r,1.,.25*kept),vC.a);
    #endif
    if(kept>.5&&kd==5.){ roughnessFactor=mix(.8,.52,step(.1,max(vC.r,vC.g))); gAO=mix(mix(.85,.55,smoothstep(1.3,2.4,length(vViewPosition))),gAO,.3*vC.a); } /* leather and cloth: the picture is too coarse for what is seen from a hand's breadth */
    if(kept>.5&&vM.z>.5&&vM.z<1.5) roughnessFactor=.5; /* the coat under the varnish (paint.ts) */
    roughnessFactor=mix(mix(mix(mix(roughnessFactor,1.,vDust),.62,vMud),.95,vSnow),.95,vB.w); roughnessFactor=clamp(roughnessFactor,.05,1.);`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `float metalnessFactor=vM.y;
    #ifdef USE_METALNESSMAP
      metalnessFactor*=mix(1.,texture2D(metalnessMap,vMetalnessMapUv).b,vC.a);
    #endif
    if(kept>.5&&vM.z>.5&&vM.z<1.5) metalnessFactor=.12; else if(kd==9.) metalnessFactor=0.;
    metalnessFactor*=1.-max(max(vDust,vB.w),max(vMud,vSnow));`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      'if(kd==12.) totalEmissiveRadiance+=vec3(1.,.9,.72)*lampOn(1.)*2.5; if(vM.z>1.5){ if(vM.z<2.5) totalEmissiveRadiance+=vec3(1.,.9,.72)*lampOn(1.)*7.; else if(vM.z<3.5) totalEmissiveRadiance+=vec3(1.,.03,.015)*vB.z*4.5; else if(vM.z<4.5) totalEmissiveRadiance+=vec3(1.,.36,.03)*lampOn(vL.x>0.?2.:4.)*5.; else if(vM.z>5.5&&vM.z<6.5) totalEmissiveRadiance+=vec3(1.,.97,.9)*lampOn(8.)*3.5; }',
    );
  if (!glass)
    f = f.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n    if(!gl_FrontFacing) normal=nonPerturbedNormal; /* no picture relief on the lining side */' + SURFACE.normal,
    );
  f = f
    .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + (glass ? '#define GLASS\n' : '') + PAINT.pars)
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + PAINT.set.replace('LEAST', glass ? '-1.' : '.5'))
    .replace('#include <opaque_fragment>', PAINT.over + '\n#include <opaque_fragment>');
  s.fragmentShader = f;
};
const HB = HOOK(false),
  HG = HOOK(true);
const bodyHook = function (s: THREE.WebGLProgramParametersWithUniforms) {
    /* body */ HB(s);
  },
  glassHook = function (s: THREE.WebGLProgramParametersWithUniforms) {
    /* glass */ HG(s);
  };
/** Turn of the steering wheel for each radian of the front wheels. */
export const TURNS = 5;
/** The steering wheel: `axis` points at the driver, `up` to the top of the rim, `r` is the radius of the rim. */
export interface Wheel {
  part: Part;
  pos: THREE.Vector3;
  axis: THREE.Vector3;
  up: THREE.Vector3;
  r: number;
  /** gauges in the model: for each panel its place, how far it looks up and to his left */ panels?: number[];
}
export class Models {
  riders!: Riders;
  map = new Map<string, Model>();
  /** files that really loaded */ ok = new Set<string>();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  loads = new Loads();
  driver!: THREE.BufferGeometry;
  plain!: THREE.MeshStandardMaterial;
  /** picture sheet shared by all: rugs, painted boards, sacks */ private kit: THREE.Texture | null = null;
  /** the title stands: from here on models are built in small steps */ private up = false;
  constructor(private g: Game) {
    void stands.then(() => (this.up = true));
  }
  get view() {
    return this.g.engine.view;
  }
  /** All bodies but those that come `after` the title. */
  async init(after: Look[] = []) {
    this.riders = new Riders(this.g);
    const roof = this.loads.init(this.g);
    void this.riders.init();
    this.plain = this.material(null, null, null, false, false);
    this.driver = figure();
    this.kit = await picture(import.meta.env.BASE_URL + 'assets/vehicles/kit.webp', false).then(
      (q) => {
        q.colorSpace = THREE.SRGBColorSpace;
        q.anisotropy = 4;
        return q;
      },
      () => null,
    );
    DIRT.picture.value = await picture(import.meta.env.BASE_URL + 'assets/vehicles/dirt.webp', false).then(
      (q) => {
        q.wrapS = q.wrapT = THREE.RepeatWrapping;
        q.anisotropy = 4;
        return q;
      },
      () => blank(),
    );
    const files = Object.entries(SPECS).flatMap(([l, s]) => (s.late || after.includes(l as Look) ? [] : [s.file]));
    await Promise.all([...new Set(files)].map((f) => this.load(f)));
    await roof;
  }
  private busy = new Map<string, Promise<void>>();
  /** one after the other: what is built shares a few notes */ private line: Promise<unknown> = Promise.resolve();
  /** files somebody waits for */ private asked = new Set<string>();
  /** Fetches and builds one file. While somebody plays, in many small steps; `soon`: nobody waits for it yet, so the steps are smaller still. */
  load(f: string, soon = false) {
    if (this.map.has(f)) return Promise.resolve();
    if (!soon) this.asked.add(f);
    let p = this.busy.get(f);
    if (!p) this.busy.set(f, (p = this.fetch(f).finally(() => (this.busy.delete(f), this.asked.delete(f)))));
    return p;
  }
  private async fetch(f: string) {
    const spec = Object.values(SPECS).find((s) => s.file === f)!;
    const m = await this.g.assets.model(`vehicles/${f}.glb`),
      make = (o: THREE.Object3D) => (this.g.started || this.up ? inSteps(this.build(o, spec), () => (this.asked.has(f) ? 0.45 : 0.25)) : inTurns(this.build(o, spec)));
    const mine = this.line.then(async () => {
      try {
        this.map.set(f, await make(m ? m.scene : standIn(spec)));
        if (m) this.ok.add(f);
      } catch (e) {
        console.error('vehicle model', f, e);
        this.map.set(f, await make(standIn(spec)));
      }
    });
    this.line = mine.catch(() => {});
    await mine;
  }
  /** Another body for the same type now and then. It may not be there yet: see `worn`. */
  vary(k: VehicleKind, r = Math.random()): Look {
    let t = r;
    for (const [l, w] of VARY[k] ?? []) {
      if ((t -= w) < 0) return here.farmless && l === 'tractor' ? k : l;
    }
    return k;
  }
  /** This body where its file is there, else the plain one of its type. */
  worn(l: Look, k: VehicleKind): Look {
    return this.has(l) ? l : k;
  }
  has(k: Look) {
    return this.ok.has(SPECS[k].file);
  }
  get(k: Look) {
    return this.map.get(SPECS[k].file)!;
  }
  /** One drawing program for all bodies and one for all glass, whichever pictures a part has and whether it is one car or a row (see core/plain.ts): a part without a picture gets one of a single dot, and a single car is a row of one. */
  private material(map: THREE.Texture | null, rm: THREE.Texture | null, nm: THREE.Texture | null, glass: boolean, blendMap: boolean) {
    const k = [map?.uuid, rm?.uuid, nm?.uuid, glass, blendMap, this.single, this.fine].join();
    let m = this.mats.get(k);
    if (m) return m;
    const dots = glass ? {} : { map: map ?? blank(), roughnessMap: rm ?? blank(), metalnessMap: rm ?? blank(), normalMap: nm ?? level() };
    m = new THREE.MeshStandardMaterial({
      ...dots,
      roughness: 1,
      metalness: 1,
      transparent: glass || blendMap,
      depthWrite: !glass,
      side: this.single ? THREE.FrontSide : THREE.DoubleSide,
    });
    m.name = glass ? 'veh_glass' : 'veh_body';
    m.onBeforeCompile = glass ? glassHook : bodyHook;
    const ck = glass ? 'vg' : 'vb';
    m.customProgramCacheKey = () => ck;
    m.shadowSide = glass || blendMap || this.single ? THREE.FrontSide : this.fine ? THREE.DoubleSide /* open shells: seen from one side only, the sun shone through the nose */ : THREE.BackSide;
    this.g.engine.adoptMaterial(m);
    this.mats.set(k, m);
    return m;
  }
  /** Bakes meshes into merged geometries, one per texture set. */
  /** The big trucks have a closed cab: seen from the seat its panels stay open. */
  private single = false;
  private fine = false;
  /** The Corolla: some triangles of the seal above its windscreen face the wrong way. */
  private low = false;
  private *merge(meshes: { m: THREE.Mesh; mat: THREE.Matrix4 }[], lods: number[]): Steps<Part[]> {
    const sets = new Map<
      string,
      {
        map: THREE.Texture | null;
        rm: THREE.Texture | null;
        nm: THREE.Texture | null;
        glass: boolean;
        blend: boolean;
        list: { m: THREE.Mesh; mat: THREE.Matrix4 }[];
      }
    >();
    for (const e of meshes) {
      const mt = e.m.material as THREE.MeshStandardMaterial;
      if (mt.name === 'kit' && this.kit) mt.map = this.kit;
      const glass = mt.transparent && !mt.map,
        blend = mt.transparent && !!mt.map;
      if (glass && this.low) even(e.m.geometry);
      const k = glass ? 'glass' : mt.map ? `${mt.map.uuid}${blend}` : 'none';
      let s = sets.get(k);
      if (!s) sets.set(k, (s = { map: mt.map, rm: mt.roughnessMap, nm: mt.normalMap, glass, blend, list: [] }));
      s.list.push(e);
    }
    const none = sets.get('none'),
      host = [...sets.entries()].filter(([k, s]) => k !== 'none' && !s.glass && !s.blend).sort((a, b) => b[1].list.length - a[1].list.length)[0];
    if (none && host) {
      host[1].list.push(...none.list);
      sets.delete('none');
    }
    const out: Part[] = [];
    const p = new THREE.Vector3(),
      nMat = new THREE.Matrix3();
    for (const s of sets.values()) {
      let nv = 0,
        ni = 0;
      for (const { m } of s.list) {
        nv += m.geometry.attributes.position.count;
        ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
      }
      const P = new Float32Array(nv * 3),
        N = new Float32Array(nv * 3),
        U = new Float32Array(nv * 2),
        C = new Float32Array(nv * 4),
        M = new Float32Array(nv * 4),
        I = new Uint32Array(ni);
      let v = 0,
        q = 0;
      for (const { m, mat } of s.list) {
        const g = m.geometry,
          mt = m.material as THREE.MeshStandardMaterial,
          a = g.attributes;
        nMat.getNormalMatrix(mat);
        const flip = mat.determinant() < 0;
        const nm = mt.name;
        const kind =
          nm === 'paint' || nm === 'paintline'
            ? 1
            : nm === 'headlight' || nm === 'lens'
              ? 2
              : nm === 'taillight'
                ? 3
                : nm === 'indicator'
                  ? 4
                  : /^(interior|lining|seat)/.test(nm)
                    ? 5
                    : nm === 'reverse'
                      ? 6
                      : nm === 'kit'
                        ? 7
                        : (KINDS[nm] ?? 0);
        const more = kind > 9 ? kind - 9 : 0; /* one digit is all there is for the kind (doors.ts): 10 and up go as 8, told apart by the fourth number */
        const rough = mt.roughness,
          metal = mt.metalness,
          c = mt.color,
          use = mt.map ? 1 : 0;
        for (let i = 0; i < a.position.count; i++) {
          if (pause(i)) yield;
          const o = v + i;
          p.fromBufferAttribute(a.position, i).applyMatrix4(mat);
          p.toArray(P, o * 3);
          if (a.normal)
            p.fromBufferAttribute(a.normal, i)
              .applyMatrix3(nMat)
              .normalize()
              .toArray(N, o * 3);
          if (a.uv) {
            U[o * 2] = a.uv.getX(i);
            U[o * 2 + 1] = a.uv.getY(i);
          }
          put(C, o * 4, c.r, c.g, c.b, use);
          put(M, o * 4, rough, metal, more ? 8 : kind, s.glass ? mt.opacity : nm === 'paintline' ? 1.25 : 1 - more / 4);
        }
        const n = g.index ? g.index.count : a.position.count;
        for (let i = 0; i < n; i += 3) {
          if (pause(i / 3)) yield;
          const t = (j: number) => v + (g.index ? g.index.getX(i + j) : i + j);
          I[q++] = t(0);
          I[q++] = t(flip ? 2 : 1);
          I[q++] = t(flip ? 1 : 2);
          if (this.low && nm === 'rubber') {
            const [x, y, z] = [I[q - 3] * 3, I[q - 2] * 3, I[q - 1] * 3];
            if (Math.min(P[x + 1], P[y + 1], P[z + 1]) > 1.1 && (P[y + 2] - P[x + 2]) * (P[z] - P[x]) - (P[y] - P[x]) * (P[z + 2] - P[x + 2]) < 0) {
              const k = I[q - 1];
              I[q - 1] = I[q - 2];
              I[q - 2] = k;
              for (const e of [x, y, z])
                if (N[e + 1] < 0) {
                  N[e] *= -1;
                  N[e + 1] *= -1;
                  N[e + 2] *= -1;
                }
            }
          }
        }
        v += a.position.count;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setAttribute('aC', new THREE.BufferAttribute(C, 4));
      g.setAttribute('aM', new THREE.BufferAttribute(M, 4));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const geo = [g];
      for (const c of lods) geo.push(yield* clustered(g, c));
      out.push({ cells: lods, geo, mat: this.material(s.map, s.rm, s.nm, s.glass, s.blend), glass: s.glass });
    }
    return out;
  }
  /** Texture pixels, small, for baking into vertices. */
  private pixels(t: THREE.Texture | null) {
    if (!t?.image || t === blank()) return null;
    let d = this.px.get(t.uuid);
    if (d) return d;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(t.image as CanvasImageSource, 0, 0, 256, 256);
    d = x.getImageData(0, 0, 256, 256).data;
    this.px.set(t.uuid, d);
    return d;
  }
  private px = new Map<string, Uint8ClampedArray>();
  /** Joins parts into one geometry per LOD. Texture colour, roughness and metalness go into the vertices. */
  private *bake(src: { part: Part; mat?: THREE.Matrix4; from: number }[], lods: number[]): Steps<THREE.BufferGeometry[]> {
    let n = 0;
    for (const e of src) n += e.part.geo[0].attributes.position.count;
    const P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      C = new Float32Array(n * 4),
      M = new Float32Array(n * 4),
      idx = lods.map((l, z) => new Uint32Array(src.reduce((k, { part, from }) => k + (l < from && z < 2 ? 0 : part.geo[Math.min(l, part.geo.length - 1)].index!.count), 0))),
      full = lods.map(() => 0);
    const v3 = new THREE.Vector3(),
      nm = new THREE.Matrix3(),
      col = new THREE.Color(),
      uv = new THREE.Vector2();
    let o = 0;
    for (const { part, mat, from } of src) {
      const a = part.geo[0].attributes,
        m = part.mat as THREE.MeshStandardMaterial,
        k = a.position.count,
        tx = this.pixels(m.map),
        rt = this.pixels(m.roughnessMap),
        clear = new Uint8Array(k);
      if (mat) nm.getNormalMatrix(mat);
      if (m.map) m.map.updateMatrix();
      const at = (i: number) => {
        uv.set(a.uv.getX(i), a.uv.getY(i));
        if (m.map) uv.applyMatrix3(m.map.matrix);
        const w = (t: number) => Math.min(255, Math.floor((t - Math.floor(t)) * 256));
        return (w(uv.y) * 256 + w(uv.x)) * 4;
      };
      for (let i = 0; i < k; i++) {
        if (pause(i)) yield;
        const j = o + i;
        v3.fromBufferAttribute(a.position, i);
        if (mat) v3.applyMatrix4(mat);
        v3.toArray(P, j * 3);
        v3.fromBufferAttribute(a.normal, i);
        if (mat) v3.applyMatrix3(nm).normalize();
        v3.toArray(N, j * 3);
        const use = a.aC.getW(i) > 0.5 && !!tx,
          kind = a.aM.getZ(i),
          paint = kind > 0.5 && kind < 1.5;
        let R = a.aC.getX(i),
          G = a.aC.getY(i),
          B = a.aC.getZ(i),
          ro = a.aM.getX(i),
          me = kind === KINDS.tyre ? 0 : a.aM.getY(i);
        if (use) {
          const q = at(i);
          col.setRGB(tx[q] / 255, tx[q + 1] / 255, tx[q + 2] / 255, THREE.SRGBColorSpace);
          if (paint) {
            R = col.r;
            G = col.g;
            B = col.b;
          } else {
            R *= col.r;
            G *= col.g;
            B *= col.b;
          }
          if (m.transparent && tx[q + 3] < 128) clear[i] = 1;
          if (rt) {
            const s = paint ? 1 : 0.2 + (0.8 * rt[q]) / 255; /* the shade in corners, which the near version takes from the picture */
            R *= s;
            G *= s;
            B *= s;
            ro *= rt[q + 1] / 255;
            me *= rt[q + 2] / 255;
          }
        }
        put(C, j * 4, R, G, B, use ? 1 : 0);
        put(M, j * 4, ro, me, kind, 2);
      }
      for (const [z, l] of lods.entries()) {
        if (l < from && z < 2) continue;
        const ix = part.geo[Math.min(l, part.geo.length - 1)].index!;
        for (let i = 0; i < ix.count; i += 3) {
          if (pause(i / 3)) yield;
          const x = ix.getX(i),
            y = ix.getX(i + 1),
            w = ix.getX(i + 2);
          if (clear[x] + clear[y] + clear[w] > 1) continue;
          idx[z][full[z]++] = o + x;
          idx[z][full[z]++] = o + y;
          idx[z][full[z]++] = o + w;
        }
      }
      o += k;
    }
    // Simplified versions: all corners in one grid cell move to its outermost corner, so no seams open between panels.
    const R = [1, 2, 3].map(() => 1e-3);
    for (let i = 0; i < n; i++) {
      R[0] = Math.max(R[0], Math.abs(P[i * 3]));
      R[1] = Math.max(R[1], P[i * 3 + 1] / 2);
      R[2] = Math.max(R[2], Math.abs(P[i * 3 + 2]));
    }
    const out = (j: number) => Math.max(Math.abs(P[j * 3]) / R[0], Math.abs(P[j * 3 + 1] - R[1]) / R[1], Math.abs(P[j * 3 + 2]) / R[2]);
    /* lining that would come to lie in the skin itself, and show through it as grey patches */ const under = [0, 1, 2].map(() => new Uint8Array(n));
    const weld = function* (l: number): Steps<Float32Array> {
      if (l < 1) return P;
      const Q = P.slice(),
        best = new Ids(n),
        key = new Float64Array(n);
      let v = 0;
      for (const [e, { part, mat }] of src.entries()) {
        const a = part.geo[0].attributes.position,
          /* what moves has no grid of its own */ cells = part.cells.length ? part.cells : src[0].part.cells,
          c = cells[Math.min(l, cells.length) - 1],
          thin = yield* slim(part.geo[0]);
        for (let i = 0; i < a.count; i++) {
          if (pause(i)) yield;
          const j = v + i,
            k = (key[j] = thin[i] ? -1 - j : (mat ? e + 1 : 0) * 2 ** 36 + square(a.getX(i), a.getY(i), a.getZ(i), c)),
            b = best.get(k);
          if (b < 0 || out(j) > out(b)) best.set(k, j);
        }
        v += a.count;
      }
      for (let j = 0; j < n; j++) {
        if (pause(j)) yield;
        const b = best.get(key[j]);
        if (M[j * 4 + 2] === 5 && M[b * 4 + 2] !== 5) under[l][j] = 1;
        for (let q = 0; q < 3; q++) Q[j * 3 + q] = P[b * 3 + q];
      }
      return Q;
    };
    const at = {
        normal: new THREE.BufferAttribute(N, 3),
        uv: new THREE.BufferAttribute(new Float32Array(n * 2), 2),
        aC: new THREE.BufferAttribute(C, 4),
        aM: new THREE.BufferAttribute(M, 4),
      },
      pos = new Map<number, THREE.BufferAttribute>(),
      all: THREE.BufferGeometry[] = [];
    for (const l of lods) if (!pos.has(l)) pos.set(l, new THREE.BufferAttribute(yield* weld(l), 3));
    for (const [z, ix] of idx.entries()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', pos.get(lods[z])!);
      for (const [k, v] of Object.entries(at)) g.setAttribute(k, v);
      const U = under[lods[z]];
      let k = 0;
      for (let i = 0; i < full[z]; i += 3) {
        if (pause(i / 3)) yield;
        if (U[ix[i]] && U[ix[i + 1]] && U[ix[i + 2]]) continue;
        for (let q = 0; q < 3; q++) ix[k++] = ix[i + q];
      }
      g.setIndex(new THREE.BufferAttribute(n < 65535 ? Uint16Array.from(ix.subarray(0, k)) : ix.slice(0, k), 1));
      yield;
      g.computeBoundingSphere();
      g.computeBoundingBox();
      all.push(g);
    }
    return all;
  }
  private *far(body: Part[], fork: Part[], wheels: WheelInfo[], wheelParts: Model['wheelParts'], links: Model['links'], moves: Model['moves']): Steps<Far> {
    // body parts first and in order: dents are copied over by offset
    const src: { part: Part; mat?: THREE.Matrix4; from: number }[] = [...body, ...fork].filter((p) => !p.glass).map((part) => ({ part, from: 0 }));
    for (const w of wheels)
      for (const e of wheelParts)
        if (e.group === w.group && !e.part.glass)
          src.push({ part: e.part, mat: new THREE.Matrix4().compose(w.pos, w.left ? new THREE.Quaternion() : _flip, _one), from: 2 });
    for (const { part, use } of links) for (let i = 0; i < use.length / LINK; i++) src.push({ part, mat: link(use, i, [], new THREE.Matrix4()), from: 0 });
    for (const { part } of moves) if (!part.glass) src.push({ part, from: 0 });
    const groups = [...new Set(wheelParts.map((e) => e.group))];
    const far: Far = { body: yield* this.bake(src, [1, 2, 1]), wheels: [] };
    for (const group of groups) {
      const own = wheelParts.filter((e) => e.group === group).map((e) => ({ part: e.part, from: 0 }));
      far.wheels.push({ group, geo: (yield* this.bake(own, [1]))[0] });
    }
    return far;
  }
  private *build(src: THREE.Object3D, spec: Spec): Steps<Model> {
    if (/^(truck|jingle|tanker)$/.test(spec.file) && !src.getObjectByName('steering_wheel')) {
      src.add(cab(spec));
    }
    src.updateMatrixWorld(true);
    const inv = src.matrixWorld.clone().invert();
    const rel = (o: THREE.Object3D) => inv.clone().multiply(o.matrixWorld);
    const meshes = (o: THREE.Object3D, base: THREE.Matrix4, skip?: (o: THREE.Object3D) => boolean) => {
      const r: { m: THREE.Mesh; mat: THREE.Matrix4 }[] = [];
      const walk = (x: THREE.Object3D) => {
        if (skip?.(x)) return;
        if ((x as THREE.Mesh).isMesh) r.push({ m: x as THREE.Mesh, mat: base.clone().multiply(rel(x)) });
        x.children.forEach(walk);
      };
      walk(o);
      return r;
    };
    this.single = /^(truck|jingle|tanker)/.test(spec.file);
    this.fine = /^(bugatti|urus|utopia|patrol|wagon|hiace|hatch|canter|armored|cruiser)$/.test(spec.file);
    this.low = spec.file === 'corolla';
    const special = (o: THREE.Object3D) => /^(wheel_|fork|steering_wheel|link_|move_)/.test(o.name);
    const I = new THREE.Matrix4();
    const L = spec.cells ?? [0.055, 0.13];
    const body = yield* this.merge(meshes(src, I, special), L);
    const wn: THREE.Object3D[] = [];
    src.traverse((o) => {
      if (/^wheel_/.test(o.name) && !/^wheel_/.test(o.parent?.name ?? '')) wn.push(o);
    });
    const wheels: WheelInfo[] = [],
      wheelParts: Model['wheelParts'] = [],
      known: { w: number; r: number; tri: number }[] = [];
    const pos = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      sc = new THREE.Vector3();
    wn.sort((a, b) => a.name.localeCompare(b.name));
    for (const o of wn) {
      rel(o).decompose(pos, q, sc);
      const list = meshes(o, new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z));
      const bb = new THREE.Box3(),
        v = new THREE.Vector3();
      let tri = 0;
      for (const { m, mat } of list) {
        const a = m.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) bb.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(mat));
        tri += (m.geometry.index?.count ?? a.count) / 3;
      }
      const r = (bb.max.y - bb.min.y) / 2,
        w = bb.max.x - bb.min.x;
      const front = /_f/.test(o.name),
        left = pos.x >= -0.05;
      let gi = known.findIndex((k) => Math.abs(k.w - w) < 0.03 * k.w && Math.abs(k.r - r) < 0.02 && Math.abs(k.tri - tri) < 0.1 * tri);
      if (gi < 0) {
        gi = known.push({ w, r, tri }) - 1;
        const flip = new THREE.Matrix4().makeRotationY(left ? 0 : Math.PI);
        for (const part of yield* this.merge(
          list.map((e) => ({ m: e.m, mat: flip.clone().multiply(e.mat) })),
          [0.03, 0.09],
        ))
          wheelParts.push({ group: gi, part });
      }
      wheels.push({ pos: pos.clone(), r: Math.min(r, pos.y + 0.03), steer: front, left, front, group: gi });
    }
    let fork: Model['fork'] = null;
    const fo = src.getObjectByName('fork');
    if (fo) {
      rel(fo).decompose(pos, q, sc);
      fork = {
        pos: pos.clone(),
        axis: new THREE.Vector3(0, 1, 0).applyQuaternion(q),
        parts: yield* this.merge(
          meshes(fo, I, (o) => /^wheel_/.test(o.name)),
          L,
        ),
      };
    }
    let wheel: Model['wheel'] = null;
    const so = src.getObjectByName('steering_wheel');
    if (so) {
      rel(so).decompose(pos, q, sc);
      const ps = yield* this.merge(meshes(so, new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z)), []);
      if (ps[0]) {
        const use = so.userData.use as number[] | undefined;
        wheel = { part: ps[0], pos: pos.clone(), ...tilt(ps[0].geo[0]), panels: Array.isArray(use) ? use : undefined };
      }
    }
    const links: Model['links'] = [];
    const named: THREE.Object3D[] = [];
    src.traverse((o) => void (Array.isArray(o.userData.use) && named.push(o)));
    for (const o of named)
      if (/^link_/.test(o.name)) for (const part of yield* this.merge(meshes(o, I), [])) links.push({ part, use: o.userData.use as number[] });
    const moves: Model['moves'] = [];
    for (const o of named)
      if (/^move_/.test(o.name)) for (const part of yield* this.merge(meshes(o, I), [])) moves.push({ part, use: o.userData.use as number[] });
    const box = new THREE.Box3();
    for (const p of body) box.union(p.geo[0].boundingBox!);
    const lamps = (k: number) => {
      const s = [new THREE.Vector3(), new THREE.Vector3()],
        n = [0, 0],
        all: THREE.Vector3[] = [];
      for (const p of [...body, ...(fork?.parts ?? [])]) {
        const a = p.geo[0].attributes;
        for (let i = 0; i < a.position.count; i++)
          if (Math.abs(a.aM.getZ(i) - k) < 0.1) {
            const z = a.position.getZ(i);
            if ((k === 2) !== z > 0) continue;
            const j = a.position.getX(i) > 0 ? 0 : 1;
            s[j].x += a.position.getX(i);
            s[j].y += a.position.getY(i);
            s[j].z += z;
            n[j]++;
            all.push(new THREE.Vector3().fromBufferAttribute(a.position as THREE.BufferAttribute, i));
          }
      }
      const r = s.filter((_, i) => n[i]).map((v, i) => v.divideScalar(n.filter((x) => x)[i]));
      if (r.length === 2 && Math.abs(r[0].x - r[1].x) < 0.25) return [r[0].add(r[1]).multiplyScalar(0.5)];
      /* two lamps on one side: the glow stands on one of them, not between them */ for (const v of r) v.copy(all.reduce((a, b) => (b.distanceToSquared(v) < a.distanceToSquared(v) ? b : a)));
      return r;
    };
    yield;
    let heads = lamps(2),
      tails = lamps(3);
    yield;
    const hx = (box.max.x - box.min.x) / 2;
    if (!heads.length) heads = spec.bike ? [new THREE.Vector3(0, 0.85, box.max.z)] : [1, -1].map((s) => new THREE.Vector3(s * hx * 0.75, 0.65, box.max.z));
    if (!tails.length) tails = spec.bike ? [new THREE.Vector3(0, 0.7, box.min.z)] : [1, -1].map((s) => new THREE.Vector3(s * hx * 0.75, 0.7, box.min.z));
    heads.forEach((h) => (h.z += 0.08));
    tails.forEach((h) => (h.z -= 0.08));
    let tris = 0;
    for (const p of body) tris += p.geo[0].index!.count / 3;
    const far = yield* this.far(body, fork?.parts ?? [], wheels, wheelParts, links, moves),
      hw = spec.open ? spec.size[0] / 2 : Math.min(hx, spec.size[0] / 2 + 0.05),
      doors = [DOORS[spec.file], REAR[spec.file]].filter((d) => d);
    if (doors.length)
      for (const p of body) {
        const { geo, mark } = yield* cutDoors(p.geo[0], doors, hw, this.single);
        if (!mark) continue;
        yield;
        hinge(geo, mark, doors, hw);
        p.own = p.geo[0].attributes.position.count;
        p.geo[0] = geo;
        for (const l of p.geo) for (const k of Object.keys(geo.attributes)) l.setAttribute(k, geo.attributes[k]);
      }
    mark([...body.flatMap((p) => p.geo), ...far.body], body.find((p) => p.glass)?.geo[0], wheels);
    return { far, spec, box, hw, hl: (box.max.z - box.min.z) / 2, body, wheels, wheelParts, fork, wheel, links, moves, heads, tails, tris };
  }
}
/** Four numbers into a list. `set([...])` makes and throws away a list each time, half a million times for all vehicles. */
const put = (l: Float32Array, i: number, x: number, y: number, z: number, w: number) => {
  l[i] = x;
  l[i + 1] = y;
  l[i + 2] = z;
  l[i + 3] = w;
};
/** Which way a steering wheel faces, from the points of its rim: the column behind it does not count. */
function tilt(g: THREE.BufferGeometry) {
  const P = g.attributes.position,
    R = g.boundingBox!.max.x;
  let yy = 0,
    yz = 0,
    zz = 0;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      d = Math.hypot(x, y, z) / R;
    if (d < 0.86 || d > 1.1) continue;
    yy += y * y;
    yz += y * z;
    zz += z * z;
  }
  let a = 0.5 * Math.atan2(2 * yz, yy - zz);
  if (Math.cos(a) < 0) a += Math.PI;
  const up = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
  return { up, axis: new THREE.Vector3(0, up.z, -up.y), r: R * 0.95 };
}
/** The big trucks came without anything in front of the driver: a wheel on its column, a dashboard and a shelf under the windscreen. */
function cab(s: Spec) {
  const g = new THREE.Group(),
    dark = new THREE.MeshStandardMaterial({ color: 0x191715, roughness: 0.8, metalness: 0 }),
    lid = new THREE.MeshStandardMaterial({ color: 0x3a332b, roughness: 0.9, metalness: 0 });
  dark.name = lid.name = 'interior';
  const [x, y, z] = s.seat,
    half = s.size[0] * 0.4;
  const add = (o: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => o.add(new THREE.Mesh(geo, m));
  add(g, new THREE.BoxGeometry(half * 2, 0.36, 0.2).translate(0, y + 0.2, z + 0.6), dark);
  add(g, new THREE.BoxGeometry(half * 2, 0.03, 0.3).translate(0, y + 0.39, z + 0.63), lid);
  add(g, new THREE.BoxGeometry(0.42, 0.14, 0.03).translate(-x, y + 0.24, z + 0.49), lid);
  const w = new THREE.Group();
  w.name = 'steering_wheel';
  w.position.set(x, y + 0.4, z + 0.36);
  const t = new THREE.Matrix4().makeRotationX(0.95);
  /* flat, as in a lorry */ add(w, new THREE.TorusGeometry(0.23, 0.014, 8, 28).applyMatrix4(t), dark);
  for (const a of [0.5, Math.PI - 0.5, -Math.PI / 2]) add(w, new THREE.BoxGeometry(0.22, 0.022, 0.012).translate(0.11, 0, 0).rotateZ(a).applyMatrix4(t), dark);
  add(w, new THREE.CylinderGeometry(0.045, 0.05, 0.05, 12).rotateX(Math.PI / 2).applyMatrix4(t), dark);
  g.add(w);
  return g;
}
/** Number of the grid cube of size c that holds a corner, 12 bits for each way. A number is found again many times faster than a text. */
const square = (x: number, y: number, z: number, c: number) => ((Math.round(x / c) + 2048) * 4096 + Math.round(y / c) + 2048) * 4096 + Math.round(z / c) + 2048;
/** Vertex clustering for distant versions. */
const _slim = new WeakMap<THREE.BufferGeometry, Uint8Array>();
/** Corners of long thin tubes, as on a roof rack: they keep their place in the far versions, where a grid would swallow them. */
function* slim(g: THREE.BufferGeometry): Steps<Uint8Array> {
  let r = _slim.get(g);
  if (r) return r;
  _slim.set(g, (r = new Uint8Array(g.attributes.position.count)));
  const a = g.attributes.position,
    ix = g.index!;
  for (let i = 0; i < ix.count; i += 3) {
    if (pause(i / 3)) yield;
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (a.getY(t[0]) <= 1.2) continue;
    const l = t.map((j, q) => Math.hypot(a.getX(j) - a.getX(t[(q + 1) % 3]), a.getY(j) - a.getY(t[(q + 1) % 3]), a.getZ(j) - a.getZ(t[(q + 1) % 3])));
    if (Math.min(...l) < 0.014 && Math.max(...l) > 0.2 && t.every((j) => a.getY(j) > 1.2 && g.attributes.aM.getZ(j) === 0)) for (const j of t) r[j] = 1;
  }
  return r;
}
export const cluster = (g: THREE.BufferGeometry, c: number) => atOnce(clustered(g, c));
function* clustered(g: THREE.BufferGeometry, c: number): Steps<THREE.BufferGeometry> {
  const p = g.attributes.position as THREE.BufferAttribute,
    n = g.attributes.normal as THREE.BufferAttribute,
    m = g.attributes.aM as THREE.BufferAttribute,
    col = g.attributes.aC as THREE.BufferAttribute,
    N = p.count;
  const rep = new Uint32Array(N),
    cs = new Float64Array(N),
    map = new Ids(N),
    side = (v: number) => Math.round(v * 1.2) + 1;
  const thin = yield* slim(g);
  yield;
  for (let i = 0; i < N; i++) {
    if (pause(i)) yield;
    cs[i] = square(p.getX(i), p.getY(i), p.getZ(i), c);
    if (thin[i]) {
      cs[i] = -1 - i;
      rep[i] = i;
      continue;
    }
    const k = cs[i] * 4096 + (((side(n.getX(i)) * 3 + side(n.getY(i))) * 3 + side(n.getZ(i))) * 8 + m.getZ(i)) * 16 + ((col.getX(i) * 9) | 0),
      r = map.get(k);
    if (r < 0) map.set(k, i);
    rep[i] = r < 0 ? i : r;
  }
  const ix = g.index!,
    o = new Uint32Array(ix.count);
  let n3 = 0;
  for (let i = 0; i < ix.count; i += 3) {
    if (pause(i / 3)) yield;
    const a = rep[ix.getX(i)],
      b = rep[ix.getX(i + 1)],
      d = rep[ix.getX(i + 2)];
    if (cs[a] === cs[b] || cs[b] === cs[d] || cs[a] === cs[d]) continue;
    o[n3++] = a;
    o[n3++] = b;
    o[n3++] = d;
  }
  const r = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) r.setAttribute(k, g.attributes[k]);
  r.setIndex(new THREE.BufferAttribute(N < 65535 ? Uint16Array.from(o.subarray(0, n3)) : o.slice(0, n3), 1));
  r.boundingSphere = g.boundingSphere;
  r.boundingBox = g.boundingBox;
  return r;
}
function solid(name: string, geo: THREE.BufferGeometry, color: number, rough = 0.7, op = 1) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, transparent: op < 1, opacity: op }));
  (m.material as THREE.Material).name = name;
  return m;
}
function standIn(s: Spec) {
  const [w, h, l, r, t, zf, zr] = s.size,
    g = new THREE.Group(),
    b = new THREE.Group();
  b.name = 'body';
  g.add(b);
  const add = (n: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number, o = 1) => {
    const m = solid(n, new THREE.BoxGeometry(sx, sy, sz), c, 0.5, o);
    m.position.set(x, y, z);
    b.add(m);
  };
  const c0 = s.clear,
    zc = (s.cabin[0] + s.cabin[1]) / 2,
    zl = s.cabin[1] - s.cabin[0];
  add('paint', 0, (c0 + s.belt) / 2, 0, w, s.belt - c0, l, 0xffffff);
  if (!s.bike) {
    add('glass', 0, (s.belt + h) / 2, zc, w * 0.86, h - s.belt - 0.06, zl * 0.92, 0x0a0c0c, 0.6);
    add('paint', 0, h - 0.03, zc, w * 0.84, 0.06, zl * 0.8, 0xffffff);
  }
  for (const x of s.bike ? [0] : [1, -1]) {
    add('headlight', x * w * 0.37, s.belt * 0.8, l / 2, 0.25, 0.14, 0.04, 0xcccccc);
    add('taillight', x * w * 0.38, s.belt * 0.8, -l / 2, 0.2, 0.14, 0.04, 0x660000);
  }
  const wh = (n: string, x: number, z: number) => {
    const m = solid('tyre', new THREE.CylinderGeometry(r, r, 0.2, 20).rotateZ(Math.PI / 2), 0x0a0a0a);
    m.name = n;
    m.position.set(x, r, z);
    g.add(m);
  };
  if (s.bike) {
    wh('wheel_f', 0, zf);
    wh('wheel_r', 0, zr);
  } else {
    wh('wheel_fl', t, zf);
    wh('wheel_fr', -t, zf);
    wh('wheel_rl', t, zr);
    wh('wheel_rr', -t, zr);
  }
  return g;
}
/** A seated driver for AI vehicles: loose clothes, waistcoat, wool hat. Origin at the seat, facing +z. */
function figure() {
  const P: number[] = [],
    N: number[] = [],
    C: number[] = [],
    M: number[] = [],
    I: number[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4, c: number) => {
    g.applyMatrix4(m);
    const k = new THREE.Color(c),
      b = P.length / 3,
      a = g.attributes;
    for (let i = 0; i < a.position.count; i++) {
      P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      C.push(k.r, k.g, k.b, 0);
      M.push(0.9, 0, 0, 1);
    }
    for (let i = 0; i < g.index!.count; i++) I.push(b + g.index!.getX(i));
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number, r2: number, c: number) => {
    const d = b.clone().sub(a),
      l = d.length();
    const m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()),
      v(1, 1, 1),
    );
    add(new THREE.CylinderGeometry(r2, r, l, 9, 2), m, c);
    add(new THREE.SphereGeometry(r2 * 1.02, 9, 6), new THREE.Matrix4().makeTranslation(b.x, b.y, b.z), c);
  };
  const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number) =>
    add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)), c);
  const cl = 0x8f8674,
    vest = 0x2c2a27,
    skin = 0x8a5a3c,
    hat = 0x6b5a45;
  ball(0, 0.08, 0, 0.19, 0.13, 0.17, cl);
  ball(0, 0.3, -0.03, 0.175, 0.27, 0.125, vest);
  ball(0, 0.47, -0.02, 0.2, 0.09, 0.1, vest);
  limb(v(0, 0.5, -0.01), v(0, 0.62, 0.01), 0.055, 0.05, skin);
  ball(0, 0.69, 0.025, 0.08, 0.115, 0.095, skin);
  ball(0, 0.635, 0.06, 0.055, 0.05, 0.055, 0x1c1512);
  ball(0, 0.775, 0.01, 0.105, 0.045, 0.115, hat);
  ball(0, 0.75, 0.01, 0.115, 0.028, 0.125, 0x5a4a38);
  for (const s of [1, -1]) {
    limb(v(s * 0.1, 0.08, 0.02), v(s * 0.15, 0.06, 0.4), 0.095, 0.075, cl);
    limb(v(s * 0.15, 0.06, 0.4), v(s * 0.14, -0.32, 0.36), 0.075, 0.055, cl);
    ball(s * 0.14, -0.36, 0.42, 0.045, 0.04, 0.11, 0x1a1512);
    limb(v(s * 0.2, 0.46, -0.02), v(s * 0.26, 0.24, 0.12), 0.06, 0.05, cl);
    limb(v(s * 0.26, 0.24, 0.12), v(s * 0.2, 0.3, 0.4), 0.05, 0.038, cl);
    ball(s * 0.19, 0.31, 0.43, 0.035, 0.035, 0.045, skin);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 4));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _v = new THREE.Vector3(),
  _one = new THREE.Vector3(1, 1, 1),
  _x = new THREE.Vector3(1, 0, 0),
  _y = new THREE.Vector3(0, 1, 0);
/** A row of one, standing where its parent stands: drawn by the same program as the rows of parked cars and the wheels. */
const PLACE = new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Matrix4().elements), 16);
const one = (g: THREE.BufferGeometry, m: THREE.Material) => {
  const o = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(g, m, 1);
  o.instanceMatrix = PLACE;
  o.boundingSphere = g.boundingSphere;
  return o;
};
/** Most wheels of one form on a vehicle. Each has its own copy of paint, dust and damage. */
/** metres up to which a car throws its fine shape into the sharp shadow map */ const CLOSE = 10;
const WHEELS = 12;
/** The drawable side of one vehicle. Returned to a pool by the manager when the vehicle goes. */
export class Visual {
  root = new THREE.Group();
  a = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  b = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  private a4 = new THREE.InstancedBufferAttribute(new Float32Array(4 * WHEELS), 4);
  private b4 = new THREE.InstancedBufferAttribute(new Float32Array(4 * WHEELS), 4);
  private parts: { mesh: THREE.InstancedMesh; part: Part; lods: THREE.BufferGeometry[] }[] = [];
  private wm: { mesh: THREE.InstancedMesh; part: Part; group: number; lods: THREE.BufferGeometry[]; idx: number[] }[] = [];
  private fork: THREE.Group | null = null;
  private sw: THREE.Mesh | null = null;
  private arms: { mesh: THREE.InstancedMesh; use: number[] }[] = [];
  private flaps: { mesh: THREE.InstancedMesh; use: number[] }[] = [];
  /** how far each moving part is turned and lifted, 0 to 1 (moves.ts) */ turn = new Float32Array(MOVES);
  lift = new Float32Array(MOVES);
  /** the lamps with a switch of their own */ private own = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  driver: THREE.InstancedMesh;
  lod = -1;
  /** so near that the sharp shadow map takes his fine shape; further off a jam of ten cars would cost it half a million triangles */ private close = false;
  cargo = new THREE.Object3D();
  seat = new THREE.Object3D();
  private dent = false;
  private far: THREE.InstancedMesh;
  private farLods: THREE.BufferGeometry[];
  private farWheels: THREE.InstancedMesh[] = [];
  private main: THREE.Mesh;
  private sh = -1;
  spinA: number[];
  drop: number[];
  constructor(
    public model: Model,
    ms: Models,
  ) {
    const inst = (g: THREE.BufferGeometry, a = this.a, b = this.b) => {
      const r = new THREE.BufferGeometry();
      for (const k of Object.keys(g.attributes)) r.setAttribute(k, g.attributes[k]);
      r.setIndex(g.index);
      r.setAttribute('iA', a);
      r.setAttribute('iB', b);
      r.boundingSphere = g.boundingSphere;
      r.boundingBox = g.boundingBox;
      return r;
    };
    const mk = (p: Part, to: THREE.Object3D) => {
      const lods = p.geo.map((g) => inst(g));
      const m = one(lods[0], p.mat);
      m.castShadow = !p.glass;
      m.receiveShadow = true;
      m.renderOrder = p.glass ? 2 : 0;
      to.add(m);
      this.parts.push({ mesh: m, part: p, lods });
      return m;
    };
    for (const p of model.body) mk(p, this.root);
    if (model.fork) {
      this.fork = new THREE.Group();
      this.root.add(this.fork);
      for (const p of model.fork.parts) mk(p, this.fork);
    }
    const sph = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), model.hl + 0.4);
    for (const { group, part } of model.wheelParts) {
      const idx = model.wheels.map((w, i) => (w.group === group ? i : -1)).filter((i) => i >= 0);
      const lods = part.geo.map((g) => {
        const r = new THREE.BufferGeometry();
        for (const k of Object.keys(g.attributes)) r.setAttribute(k, g.attributes[k]);
        r.setIndex(g.index);
        r.setAttribute('iA', this.a4);
        r.setAttribute('iB', this.b4);
        r.boundingSphere = g.boundingSphere;
        return r;
      });
      const m = new THREE.InstancedMesh(lods[0], part.mat, idx.length);
      m.boundingSphere = sph;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.wm.push({ mesh: m, part, group, lods, idx });
    }
    for (const { part, use } of model.links) {
      const m = new THREE.InstancedMesh(inst(part.geo[0], this.a4, this.b4), part.mat, use.length / LINK);
      m.boundingSphere = sph;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.arms.push({ mesh: m, use });
    }
    for (const { part, use } of model.moves) {
      const m = one(inst(part.geo[0], this.a, use[10] === Move.Lamps ? this.own : this.b), part.mat);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.flaps.push({ mesh: m, use });
    }
    this.farLods = model.far.body.slice(0, 2).map((g) => inst(g));
    this.far = one(this.farLods[0], ms.plain);
    this.far.receiveShadow = true;
    this.far.visible = false;
    this.root.add(this.far);
    for (const { group, geo } of model.far.wheels) {
      const w = this.wm.find((e) => e.group === group)!;
      const g = new THREE.BufferGeometry();
      for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
      g.setIndex(geo.index);
      g.setAttribute('iA', this.a4);
      g.setAttribute('iB', this.b4);
      const m = new THREE.InstancedMesh(g, ms.plain, w.idx.length);
      m.instanceMatrix = w.mesh.instanceMatrix;
      m.boundingSphere = sph;
      m.receiveShadow = true;
      m.visible = false;
      this.root.add(m);
      this.farWheels.push(m);
    }
    /* near him the fine shape is seen; it throws the sharp shadows only when very close, the plain one all others, a tenth of the triangles */ const fine = (pass: number) => pass < 0 || (pass < 1 && this.close);
    for (const p of [...this.parts, ...this.wm, ...this.arms, ...this.flaps]) ms.view.only(p.mesh, fine);
    for (const m of [this.far, ...this.farWheels]) ms.view.only(m, (pass) => this.lod > 0 || pass > 0 || (pass === 0 && !this.close));
    this.main = this.parts.filter((p) => !p.part.glass).sort((x, y) => y.lods[0].index!.count - x.lods[0].index!.count)[0].mesh;
    if (model.wheel) {
      const p = model.wheel.part;
      this.sw = one(inst(p.geo[0]), p.mat);
      this.sw.position.copy(model.wheel.pos);
      this.sw.visible = false;
      this.root.add(this.sw);
    }
    this.driver = one(
      inst(ms.driver, new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1, 0.1]), 4), new THREE.InstancedBufferAttribute(new Float32Array(4), 4)),
      ms.plain,
    );
    this.driver.castShadow = true;
    this.driver.position.set(...model.spec.seat);
    this.driver.visible = false;
    this.root.add(this.driver);
    this.cargo.name = 'cargo';
    this.cargo.position.set(...model.spec.cargo);
    this.seat.name = 'seat';
    this.seat.position.set(...model.spec.seat);
    this.root.add(this.cargo, this.seat);
    this.spinA = model.wheels.map(() => 0);
    this.drop = model.wheels.map(() => 0);
  }
  rider(g: THREE.BufferGeometry) {
    this.driver.geometry = g;
    this.driver.boundingSphere = g.boundingSphere;
  }
  lean(s: Sway) {
    const D = this.driver;
    D.matrixAutoUpdate = false;
    s.lean(D.matrix, this.model.spec.seat);
    D.matrixWorldNeedsUpdate = true;
  }
  taxi = false;
  private roof: THREE.Mesh | null = null;
  /** Ties a load on the roof (loads.ts), or takes it off. */
  carry(m: THREE.Mesh | null) {
    if (this.roof) this.root.remove(this.roof);
    this.roof = m;
    if (m) this.root.add(m);
  }
  private extra: THREE.Mesh | null = null;
  private plate: THREE.Mesh | null = null;
  top = new THREE.Vector3();
  /** Number plates, a roof sign for taxis, a light bar for the police. */
  dress(kind: VehicleKind) {
    this.taxi = kind === 'taxi';
    this.carry(null);
    if (this.plate) this.root.remove(this.plate);
    this.plate = plates(this.model.spec.file, this.taxi || this.model.spec.file === 'hiace'); /* those that carry people for money: yellow */
    if (this.plate) {
      this.plate.visible = this.lod <= 0;
      this.root.add(this.plate);
    }
    if (this.extra) {
      this.root.remove(this.extra);
      this.extra = null;
    }
    if (kind !== 'taxi' && kind !== 'police') return;
    const e = (this.extra = kind === 'taxi' ? new THREE.Mesh(SIGN.g, SIGN.mat()) : new THREE.Mesh(BAR.g, BAR.m));
    this.top.copy(signTop(this.model, kind));
    e.position.copy(this.top);
    e.castShadow = true;
    this.root.add(e);
  }
  paint(c: number) {
    const k = new THREE.Color(c);
    this.a.setXYZ(0, k.r, k.g, k.b);
    for (let i = 0; i < WHEELS; i++) this.a4.setXYZ(i, k.r, k.g, k.b);
    this.a.needsUpdate = this.a4.needsUpdate = true;
  }
  /** the front doors, left and right, and those behind them: 0 shut, 1 wide open */ open = [0, 0, 0, 0];
  /** mud: 0 to 1. bare: how much of the snow that lies everywhere is off this vehicle. */
  state(dust: number, damage: number, head: number, tail: number, burnt: number, mud = 0, bare = 0) {
    dust = Math.max(0.02, dust);
    head += ajar(this.open);
    if (this.taxi) dust += this.model.spec.file === 'wagon' ? 6 : 2;
    else if (this.model.spec.file === 'surf' || this.model.spec.kept) dust += 4;
    dust += 8 * Math.round(bare * 15) + 128 * Math.round(mud * 15);
    const a = this.a.array,
      b = this.b.array;
    if (
      Math.abs(a[3] - dust) > 0.01 ||
      a[3] !== this.a4.array[3] ||
      Math.abs(b[0] - damage) > 0.005 ||
      b[1] !== head ||
      (this.flaps.length && this.own.array[1] !== (this.turn[Move.Lamps] > 0.5 ? 1 : 0)) ||
      Math.abs(b[2] - tail) > 0.01 ||
      Math.abs(b[3] - burnt) > 0.01
    ) {
      a[3] = dust;
      b[0] = damage;
      b[1] = head;
      b[2] = tail;
      b[3] = burnt;
      for (let i = 0; i < WHEELS; i++) {
        this.a4.array.set(a, i * 4);
        this.b4.array.set(b, i * 4);
      }
      if (this.flaps.length) {
        this.own.array.set([damage, this.turn[Move.Lamps] > 0.5 ? 1 : 0, 0, burnt]);
        this.own.needsUpdate = true;
      }
      this.a.needsUpdate = this.b.needsUpdate = this.a4.needsUpdate = this.b4.needsUpdate = true;
    }
  }
  /** Near: textured parts. From LOD1 on: one baked mesh, glass and wheels; from LOD2 on the wheels are in the baked mesh too. Shadows: all of it up to 24 m, the body alone up to 70 m. */
  setLod(l: number, d: number) {
    const sh = d < 24 ? 2 : d < 70 ? 1 : 0;
    this.close = d < CLOSE;
    if (this.sw) this.sw.visible = d < 14;
    if (l === this.lod && sh === this.sh) return;
    this.lod = l;
    this.sh = sh;
    const near = l === 0;
    for (const p of this.parts) {
      if (p.part.glass) {
        p.mesh.geometry = p.lods[Math.min(l, p.lods.length - 1)];
        continue;
      }
      p.mesh.visible = near;
      p.mesh.castShadow = sh === 2 || (sh === 1 && p.mesh === this.main);
    }
    for (const w of [...this.wm, ...this.arms, ...this.flaps]) {
      w.mesh.visible = near;
      w.mesh.castShadow = sh === 2;
    }
    for (const m of this.farWheels) {
      m.visible = l === 1 || (near && sh === 2);
      m.castShadow = sh === 2;
    }
    this.far.visible = !near || sh > 0;
    this.far.castShadow = sh > 0;
    {
      this.far.geometry = this.farLods[l > 1 ? 1 : 0];
      this.far.boundingSphere = this.far.geometry.boundingSphere;
    }
    this.driver.castShadow = sh === 2;
    if (this.roof) this.roof.castShadow = sh > 0;
    if (this.plate) this.plate.visible = near;
    if (this.extra) {
      this.extra.visible = l < 2;
      this.extra.castShadow = sh === 2;
    }
  }
  /** drop: suspension offset from rest per wheel, positive = wheel lower. */
  wheels(steer: number, /** the wheel in his hands, which has to be turned */ helm = steer) {
    const m = this.model;
    const f = m.fork;
    if (f && this.fork) {
      _q2.setFromAxisAngle(f.axis, steer);
      this.fork.quaternion.copy(_q2);
      this.fork.position.copy(f.pos).sub(_v.copy(f.pos).applyQuaternion(_q2));
    }
    for (const w of this.wm) {
      w.idx.forEach((i, j) => {
        const h = m.wheels[i];
        _v.copy(h.pos);
        _q.identity();
        if (h.steer) {
          if (f) {
            _v.sub(f.pos).applyQuaternion(_q2).add(f.pos);
            _q.copy(_q2);
          } else _q.setFromAxisAngle(_y, steer);
        }
        _v.y -= this.drop[i];
        _q.multiply(_qa.setFromAxisAngle(_x, this.spinA[i]));
        if (!h.left) _q.multiply(_flip);
        w.mesh.setMatrixAt(j, _m.compose(_v, _q, _one));
      });
      w.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { mesh, use } of this.arms)
      if (mesh.visible) {
        for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, link(use, i, this.drop, _m));
        mesh.instanceMatrix.needsUpdate = true;
      }
    for (const { mesh, use } of this.flaps) if (mesh.visible) pose(mesh, use, this.turn[use[10]], this.lift[use[10]]);
    if (this.sw?.visible && m.wheel) this.sw.quaternion.setFromAxisAngle(m.wheel.axis, helm * TURNS);
  }
  /** Pushes body vertices near p (root space) along dir. */
  bash(p: THREE.Vector3, dir: THREE.Vector3, depth: number, rad: number) {
    for (const e of this.parts) {
      if (e.mesh.parent !== this.root) continue;
      if (!this.dent) {
        const o = e.part.geo[0];
        const np = (o.attributes.position as THREE.BufferAttribute).clone(),
          nn = (o.attributes.normal as THREE.BufferAttribute).clone();
        for (const l of e.lods) {
          l.setAttribute('position', np);
          l.setAttribute('normal', nn);
        }
      }
      const P = e.lods[0].attributes.position as THREE.BufferAttribute,
        N = e.lods[0].attributes.normal as THREE.BufferAttribute,
        O = e.part.geo[0].attributes.position as THREE.BufferAttribute;
      const r2 = rad * rad;
      let hit = false;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i),
          y = P.getY(i),
          z = P.getZ(i),
          dx = x - p.x,
          dy = (y - p.y) * 0.8,
          dz = z - p.z,
          d = dx * dx + dy * dy + dz * dz;
        if (d > r2) continue;
        hit = true;
        const n = Math.sin(x * 9.1 + z * 4.7) * Math.sin(y * 11.3 + x * 3.1),
          fold = Math.sin((dir.z ? z : x) * 21 + y * 6 + n * 2.5),
          k = (1 - d / r2) ** 1.2 * depth * (0.72 + 0.4 * n + 0.22 * fold);
        let nx = x + dir.x * k,
          ny = y + dir.y * k * 0.5 + k * (0.26 * fold - 0.06),
          nz = z + dir.z * k;
        const ox = nx - O.getX(i),
          oy = ny - O.getY(i),
          oz = nz - O.getZ(i),
          l = Math.hypot(ox, oy, oz);
        if (l > 0.45) {
          const t = 0.45 / l;
          nx = O.getX(i) + ox * t;
          ny = O.getY(i) + oy * t;
          nz = O.getZ(i) + oz * t;
        }
        P.setXYZ(i, nx, ny, nz);
        const w = k * 2.6;
        const ax = N.getX(i) + n * w - dir.x * w * 0.4,
          ay = N.getY(i) + (0.5 * Math.sin(z * 13 + y * 7) - 0.8 * fold) * w,
          az = N.getZ(i) + Math.sin(x * 12 + y * 5) * w - dir.z * w * 0.4,
          q = 1 / (Math.hypot(ax, ay, az) || 1);
        N.setXYZ(i, ax * q, ay * q, az * q);
      }
      if (hit) {
        P.needsUpdate = true;
        N.needsUpdate = true;
      }
    }
    const first = !this.dent;
    this.dent = true;
    if (first) {
      const f = this.farLods[0].attributes,
        np = f.position.clone(),
        nn = f.normal.clone();
      for (const g of this.farLods) {
        g.setAttribute('position', np);
        g.setAttribute('normal', nn);
      }
    }
    const F = this.farLods[0].attributes;
    let o = 0;
    for (const e of this.parts) {
      if (e.part.glass || e.mesh.parent !== this.root) continue;
      const q = e.lods[0].attributes;
      const n = e.part.own ?? q.position.count;
      (F.position.array as Float32Array).set((q.position.array as Float32Array).subarray(0, n * 3), o * 3);
      (F.normal.array as Float32Array).set((q.normal.array as Float32Array).subarray(0, n * 3), o * 3);
      o += n;
    }
    F.position.needsUpdate = F.normal.needsUpdate = true;
  }
  reset() {
    this.sh = -1;
    this.open.fill(0);
    if (this.dent) {
      this.farLods.forEach((g, i) => {
        const f = this.model.far.body[i].attributes;
        g.setAttribute('position', f.position);
        g.setAttribute('normal', f.normal);
      });
      for (const e of this.parts)
        for (let i = 0; i < e.lods.length; i++) {
          e.lods[i].setAttribute('position', e.part.geo[0].attributes.position);
          e.lods[i].setAttribute('normal', e.part.geo[0].attributes.normal);
        }
      this.dent = false;
    }
    this.driver.visible = false;
    this.spinA.fill(0);
    this.drop.fill(0);
    this.turn.fill(0);
    this.lift.fill(0);
    this.lod = -1;
    for (const c of [...this.cargo.children]) this.cargo.remove(c);
  }
}
/** Where a roof sign or light bar sits. */
export function signTop(m: Model, kind: VehicleKind) {
  const z = m.spec.seat[2] - 0.12;
  let y = 0;
  const a = m.body.find((p) => !p.glass)!.geo[0].attributes.position;
  for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < 0.45 && Math.abs(a.getZ(i) - z) < 0.3) y = Math.max(y, a.getY(i));
  return new THREE.Vector3(0, y + (kind === 'taxi' ? 0.07 : 0.05), z);
}
const signBox = new THREE.BoxGeometry(0.46, 0.14, 0.17);
signBox.clearGroups();
for (let i = 0; i < 16; i++) signBox.attributes.uv.setXY(i, 0.02, 0.05); // plain sides, lettering front and back
export const SIGN = {
  g: signBox,
  m: null as THREE.Material | null,
  mat() {
    if (this.m) return this.m;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const x = c.getContext('2d')!;
    x.fillStyle = '#d9b43a';
    x.fillRect(0, 0, 256, 80);
    x.fillStyle = '#1a1814';
    x.font = 'bold 44px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('TAXI تکسی', 128, 42);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return (this.m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
  },
};
const BAR = { g: new THREE.BoxGeometry(1.0, 0.1, 0.22), m: new THREE.MeshStandardMaterial({ color: 0x0c2a8a, roughness: 0.2 }) };
const _qa = new THREE.Quaternion(),
  _flip = new THREE.Quaternion().setFromAxisAngle(_y, Math.PI);
