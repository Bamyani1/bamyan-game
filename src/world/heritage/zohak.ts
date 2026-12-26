/** Shahr-e Zuhak, the red fortress 15 km east of the town. A far model from a few kilometres on; near it the detailed one, in pieces. What stands where: zohak.plan.ts, the shapes: zohak.shape.ts (worker). */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { G, groups, RAPIER } from '../../core/physics';
import { tileAt } from '../valley/format';
import { smooth, type Frame, type MeshData } from './lib';
import { rockMaterial, type RockShared, type TexSet } from './rock';
import { AREA, heights, MID } from './zohak.plan';
import type { ZohakFar, ZohakIn, ZohakNear } from './zohak.shape';
/** Metres at which each thing is made and dropped again, and where the models take over from each other. */
const SEE = 6500,
  NEAR = 1700,
  DROP = 2600,
  FINE = 70,
  MIDDLE = 620;
interface Deps {
  sh: RockShared;
  big: Frame;
  small: Frame;
  rock: TexSet;
  brick: TexSet;
  geometry: (m: MeshData) => THREE.BufferGeometry;
  run: <T>(job: { t: 'zohak' } & ZohakIn) => Promise<T>;
}
/* The middle model casts the shadows for the fine one too, drawn in by a hand (rock by a metre) so that it never darkens what it stands for. */
/** Shown from `lo` to `hi` metres from the camera. */
interface Range {
  lo: { value: number };
  hi: { value: number };
}
interface Piece {
  d: MeshData;
  m: THREE.Mesh | null;
  fine: boolean;
}
interface Solid {
  pos: Float32Array;
  idx: Uint32Array;
  x: number;
  z: number;
  r: number;
  fix: boolean;
  c: RAPIER.Collider | null;
}
const HEAD = /* glsl */ `uniform float zLo,zHi; float zN(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }
      /* river stones of the footings: x how high the stone stands out of the mud, y its tone, zw which way its face leans */ vec4 cob(vec2 p){ vec2 i=floor(p), f=fract(p), o=vec2(0.); float a=9., t=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=vec2(h3(vec3(i+g,1.)),h3(vec3(i+g,2.))); vec2 e=(f-g-r*.6-.2)*vec2(1.+r.y*.35,1.25+r.x*.4); float d=dot(e,e); if(d<a){ a=d; o=e; t=h3(vec3(i+g,5.)); } } return vec4(smoothstep(.42,.2,a),t,o); }
      /* bricks set back in the wall: bands of teeth and stepped lozenges between them, as on the towers of the Kalu side. u: metres round, v: metres over the footing */
      float pit(vec2 p, float s){ float r=0.; for(int i=0;i<2;i++){ float y=i==0?3.:5.25; r=max(r,step(abs(p.y-y),.1)*step(.46,fract(p.x/.26))); r=max(r,step(abs(p.y-y-.24),.045)); }
        vec2 q=vec2((fract(p.x/1.56)-.5)*1.56,p.y-4.24), c=floor(abs(q)/vec2(.13,.115)); float m=c.x+c.y, in1=step(fract(abs(q.x)/.13),.72)*step(fract(abs(q.y)/.115),.74); r=max(r,(step(abs(m-6.),.1)+step(m,2.1)*step(.5,s)+step(abs(m-3.),.1)*step(s,.5))*in1);
        vec2 h=vec2((fract(p.x/.78+.25)-.5)*.78,p.y-(s>.5?6.15:2.45)); r=max(r,step(max(abs(h.x)-.07,abs(h.y)-.16),0.)); return min(r,1.); }`;
const PAINT = /* glsl */ `{ float st=vK.z*4., brick=smoothstep(1.4,1.6,st), way=1.-min(1.,abs(st-1.)), det=1.-smoothstep(40.,170.,dist), g=mix(lum,1.,.25+.35*far), hole=0.; vec3 soil=vec3(.3,.22,.163)*(.8+.4*mid)*mix(g,1.,.6)*mix(1.,.62+.45*v3(P*23.)+.33*v3(P*61.),det); if(way>.9&&abs(vUh.x)<4.&&vK.w>.6){ /* the path has no edge: trodden earth thins out into the ground */ float e=smoothstep(1.2,3.1,abs(vUh.x)+(v3(P*.9)-.5)*1.3); if(v3(P*vec3(21.,1.,21.))*.6+v3(P*vec3(53.,1.,53.)+9.)*.4<e*1.05-.05) discard; }
        if(way>.02&&abs(vUh.x)>=4.&&vUh.y<.98){ /* so does the loose earth at its edge */ float n=mix(smoothstep(.22,.78,v3(P*vec3(21.,1.,21.))*.6+v3(P*vec3(53.,1.,53.)+9.)*.4),zN(),smoothstep(25.,80.,dist)); if(n>vUh.y*1.5-.25+(v3(P*vec3(.45,.1,.45)+3.)-.5)*.9+2.*smoothstep(.75,.5,vGn.y)) discard; /* not where it is steep: there is air behind a wall of rock */ }
        /* rock: plum red beds, ochre ones towards the top */ float Yr=P.y+(f3(vec3(P.xz*.035,2.))-.5)*16., r1=l1(Yr*.33+2.), r2=l1(Yr*1.15), r3=v3(vec3(P.xz*.06,Yr*4.)); vec3 rk=mix(vec3(.145,.085,.07),vec3(.245,.153,.121),r1*.55+big*.45); rk=mix(rk,vec3(.33,.222,.142),smoothstep(-55.,20.,Yr)*smoothstep(.45,.8,r1*.6+r2*.4)*.75); rk*=(.88+.16*r2+.08*r3)*(.78+.44*mid)*g; { /* flutes and lumps too small for the shape */ vec3 fp=P*vec3(.13,.05,.13); vec3 fc=tri(rCol,fp,w)/rAvg; float rw=1.-min(1.,st); rk*=mix(1.,min(dot(fc,vec3(.333)),1.5),.6)*(.62+.72*v3(vec3(P.x*.5,P.y*.035,P.z*.5))); vec3 tr=normalize(vec3(-vGn.z,1e-4,vGn.x))*.32, q=P*vec3(.42,.03,.42), q3=P*vec3(1.15,.09,1.15)+7.; float up=smoothstep(.95,.6,vGn.y)*rw; float d1=v3(q+tr)-v3(q-tr), d2=v3(q3+tr)-v3(q3-tr); float gu=smoothstep(.25,.6,v3(q)); rk*=mix(1.,.55+.55*gu,up); occ*=mix(1.,.6+.4*gu,up); gN=normalize(gN+trin(rNor,fp,w,1.7)*rw-tr*(d1*3.6+d2*2.4*(1.-far*.6))*up); } rk=mix(rk,soil,smoothstep(.62,.88,vGn.y+(mid-.5)*.35)*.85);
        /* mud brick, washed down by rain, dusty on top */ vec3 bk=mix(vec3(.235,.142,.113),vec3(.33,.215,.17),big*.5+mid*.35+(vK.w-.5)*.5); bk*=(.86+.28*v3(vec3(P.x*1.9,P.y*.22,P.z*1.9)))*mix(g,1.,.12); bk=mix(bk,vec3(.39,.262,.195)*(.85+.3*mid),smoothstep(.35,.85,vGn.y)*.7); bk*=1.-.16*det*(1.-smoothstep(.0,.16,abs(fract(vUh.y/.115)-.5)*-1.+.5))*(1.-far);
        float worn=smoothstep(.62,.74,f3(P*.9+4.)); if(st>2.6&&vUh.y>0.&&abs(vGn.y)<.45){ hole=pit(vUh,fract(vK.w*7.3))*(1.-worn)*(1.-smoothstep(80.,230.,dist)); float up=pit(vUh+vec2(.0,.035),fract(vK.w*7.3)); bk*=1.-hole*(.38+.27*up); }
        /* footings and the banks that carry the path: river stones in mud */ float low=vUh.y+(mid-.5)*.9, base=brick*smoothstep(.12,-.12,low)*smoothstep(.75,.5,vGn.y), bank=way*smoothstep(.76,.62,vGn.y)*step(abs(vUh.x),4.); if(max(base,bank)>.01){ float a=abs(vGn.x)>abs(vGn.z)?P.z:P.x; vec4 c=cob(vec2(base>.5?vUh.x:a,P.y)*vec2(3.7,4.6)+(f3(P*.8)-.5)*1.4); float sk=max(base,bank)*det*c.x; vec3 sc=mix(vec3(.25,.165,.125)*(.75+.4*mid),mix(vec3(.2,.135,.115),vec3(.4,.31,.25),c.y*c.y)*(.75+.5*v3(P*9.)),mix(.55,c.x,det))*mix(g,1.,.5); vec3 tg=normalize(vec3(-vGn.z,1e-4,vGn.x)); gN=normalize(gN+(tg*c.z*(base>.5?1.:sign(tg.x+tg.z))+vec3(0.,1.,0.)*c.w)*1.5*sk); bk=mix(bk,sc,base); soil=mix(soil,sc,bank); occ*=mix(1.,mix(.62,1.,c.x),det*max(base,bank)); }
        vec3 c=mix(mix(rk,soil,way),bk,brick); occ*=1.-.5*hole; gSh*=1.-.5*hole; diffuseColor.rgb=c; gOcc=occ; gR=clamp(ar.g,.8,1.); }`;

export class Zohak {
  group = new THREE.Group();
  stats = { far: 0, near: 0, maxStep: 0, solids: 0 };
  /** the path to the plateau and the way on to the citadel: x, y, z, yaw every 1.5 m; empty until somebody was near */ lines: Float32Array[] = [];
  private mats: THREE.MeshStandardMaterial[];
  private ranges: Range[] = [];
  private shade: THREE.MeshDepthMaterial;
  private far: THREE.Mesh | null = null;
  private keep = 0;
  private all = 0;
  private ground: ZohakFar['ground'] | null = null;
  private busy = false;
  private wait = 0;
  private tries = 0;
  private pieces: Piece[] = [];
  private solids: Solid[] = [];
  private live = new Set<Solid>();
  private shown = 0;
  private fine = 0;
  private t = 1;
  private walk = false;
  private want = false;
  private none = false;
  constructor(
    private g: Game,
    private d: Deps,
  ) {
    this.mats = [0, 1, 2].map((i) => this.material(i));
    this.shade = new THREE.MeshDepthMaterial();
    this.shade.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 k;')
        .replace('#include <begin_vertex>', 'vec3 transformed=position-normal*(k.z<.4?1.3:.27);');
    };
    this.shade.customProgramCacheKey = () => 'heritage-zohak-shade';
    this.group.name = 'zohak';
    g.scene.add(this.group);
    if (g.q.has('qa')) (window as unknown as { __zohak: Zohak }).__zohak = this;
  }
  /** The mud shader of the other ruins with its own colours. One program, three ranges. */
  private material(i: number) {
    const { d } = this,
      r: Range = { lo: { value: 0 }, hi: { value: 1e9 } },
      m = rockMaterial(d.sh, null, d.big, d.small, 'mud', d.rock, d.brick),
      make = m.onBeforeCompile;
    this.ranges[i] = r;
    m.name = 'heritage-zohak';
    m.onBeforeCompile = (s, gl) => {
      make.call(m, s, gl);
      s.uniforms.zLo = r.lo;
      s.uniforms.zHi = r.hi;
      const put = (a: string, b: string) => {
        if (!s.fragmentShader.includes(a)) console.error('zohak shader: missing', a);
        s.fragmentShader = s.fragmentShader.replace(a, () => b);
      };
      put('vec3 tri(sampler2D t', HEAD + '\n      vec3 tri(sampler2D t');
      put(
        'vec3 P=vWp;',
        'vec3 P=vWp; { /* one model gives way to the next in patches a few metres wide, not in dots; for a short way both are there, so no hole opens */ float zd=length(cameraPosition-P), zn=.88+.12*smoothstep(.15,.85,v3(P*.35)*.7+v3(P*1.9)*.3); if(zd<zLo*(zn-.05)||zd>=zHi*zn) discard; }',
      );
      put('tq=P*.45;', 'tq=P*.72;');
      put('mw=smoothstep(.54,.7,f3(P*.33+20.))*.85;', 'mw=smoothstep(1.4,1.6,vK.z*4.);');
      put('gLamp=vK.z;', 'gLamp=0.;');
      put('vec3(1.12,1.,.84),.42);', 'vec3(1.12,1.,.84),.42); ' + PAINT);
    };
    m.customProgramCacheKey = () => 'heritage-zohak';
    this.g.engine.adoptMaterial(m);
    return m;
  }
  /** Something small with the same shader, for the loading screen. */
  warm(): THREE.Object3D[] {
    const g = new THREE.PlaneGeometry(0.01, 0.01);
    g.setAttribute('k', new THREE.BufferAttribute(new Uint8Array(16).fill(255), 4, true));
    const m = new THREE.Mesh(g, this.mats[0]);
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = this.shade;
    return [m];
  }
  private mesh(d: MeshData, i: number, name: string) {
    const m = new THREE.Mesh(this.d.geometry(d), this.mats[i]);
    m.name = name;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.group.add(m);
    return m;
  }
  /** Still being made, though it stands close to here: a jump waits for it in the dark. */
  coming(x: number, z: number) {
    return !this.none && this.wait <= 0 && Math.hypot(x - MID.x, z - MID.z) < NEAR && (this.shown < 1 || this.fine < 1);
  }
  private ask() {
    const { g } = this,
      i = tileAt(MID.x),
      k = tileAt(MID.z);
    this.busy = true;
    if (!g.world.valley?.tiles.some((t) => t[0] === i && t[1] === k)) {
      this.none = true;
      return; /* the map has no ground there */
    }
    this.d.run<ZohakFar>({ t: 'zohak', part: 'far', url: new URL(`${import.meta.env.BASE_URL}data/valley/${i}_${k}.bin`, location.href).href }).then(
      (r) => {
        this.busy = false;
        this.tries = 0;
        this.ground = r.ground;
        this.keep = r.keep;
        this.all = r.mesh.idx.length;
        this.far = this.mesh(r.mesh, 2, 'zohakFar');
        this.t = 1;
      },
      (e) => {
        this.wait = Math.min(120, 4 * 2 ** this.tries++);
        this.busy = false;
        console.warn('Shahr-e Zuhak', e);
      },
    );
  }
  private detail() {
    this.want = this.busy = true;
    this.d.run<ZohakNear>({ t: 'zohak', part: 'near', ground: this.ground! }).then(
      (r) => {
        this.busy = false;
        if (!this.want) return;
        const add = (l: MeshData[], fine: boolean) => {
          for (const d of l) this.pieces.push({ d, m: null, fine });
        };
        add(r.mid, false);
        add(r.near, true);
        this.solids = [...r.solid.map((s) => ({ ...s, fix: false, c: null })), ...r.way.map((s) => ({ ...s, fix: true, c: null }))];
        if (!this.walk) {
          this.walk = true;
          this.floors(r);
        }
      },
      (e) => {
        this.wait = 30;
        this.busy = this.want = false;
        console.error('Shahr-e Zuhak', e);
      },
    );
  }
  private drop() {
    this.want = false;
    for (const p of this.pieces)
      if (p.m) {
        p.m.removeFromParent();
        p.m.geometry.dispose();
      }
    for (const s of this.live) this.g.physics.world.removeCollider(s.c!, false);
    this.pieces = [];
    this.solids = [];
    this.live.clear();
    this.shown = this.fine = 0;
  }
  /** What feet stand on: the beds of the paths, and the edge of the plateau where the heights of the map are too low. Stays for good. */
  private floors(r: ZohakNear) {
    this.lines = r.lines;
    const w = this.g.world,
      [L] = r.lines,
      tris = new Map<number, number[]>(),
      key = (a: number, b: number) => a * 4096 + b + 1000;
    r.way.forEach((s, q) => {
      const p = s.pos;
      for (let i = 0; i < s.idx.length; i += 3) {
        const [a, b, c] = [s.idx[i] * 3, s.idx[i + 1] * 3, s.idx[i + 2] * 3];
        for (let u = Math.floor(Math.min(p[a], p[b], p[c]) / 3); u <= Math.max(p[a], p[b], p[c]) / 3; u++)
          for (let v = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / 3); v <= Math.max(p[a + 2], p[b + 2], p[c + 2]) / 3; v++) {
            const k = key(u, v),
              l = tris.get(k);
            if (l) l.push(q, i);
            else tris.set(k, [q, i]);
          }
      }
    });
    const full = heights(r.full),
      lift = heights({ ...r.full, h: r.lift }),
      x1 = AREA.x0 + (AREA.n - 1) * 2,
      z1 = AREA.z0 + (AREA.m - 1) * 2;
    const surf = (x: number, z: number, y: number) => {
      if (x < AREA.x0 || x > x1 || z < AREA.z0 || z > z1) return null;
      let h: number | null = lift(x, z) > 0.05 ? full(x, z) : null;
      if (h !== null && h > y + 1) h = null;
      const l = tris.get(key(Math.floor(x / 3), Math.floor(z / 3)));
      if (l)
        for (let j = 0; j < l.length; j += 2) {
          const s = r.way[l[j]],
            p = s.pos,
            a = s.idx[l[j + 1]] * 3,
            b = s.idx[l[j + 1] + 1] * 3,
            c = s.idx[l[j + 1] + 2] * 3,
            ax = p[b] - p[a],
            az = p[b + 2] - p[a + 2],
            bx = p[c] - p[a],
            bz = p[c + 2] - p[a + 2],
            q = ax * bz - bx * az;
          if (Math.abs(q) < 1e-6) continue;
          const px = x - p[a],
            pz = z - p[a + 2],
            u = (px * bz - bx * pz) / q,
            v = (ax * pz - px * az) / q;
          if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
          const o = p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[c + 1] - p[a + 1]) * v;
          if (o <= y + 1 && (h === null || o > h)) h = o;
        }
      return h;
    };
    w.floors.push(surf);
    for (const l of r.lines) for (let i = 0; i < l.length; i += 12) w.clear.push([l[i], l[i + 2], 3]);
    const at = (n: string, x: number, y: number, z: number, yaw: number) => w.setAnchor(n, x, z, yaw, (surf(x, z, y + 0.5) ?? y) + 0.03);
    at('zohak_start', L[0], L[1], L[2], L[3]);
    at('zohak_gate', ...r.gate);
    at('zohak_top', ...r.top);
    /* where the old path passes the patterned tower of the lower works, and its last bend before the round rooms */ const face = (
      n: string,
      X: number,
      Z: number,
      d: number,
    ) => {
      let b = 0,
        e = 1e9;
      for (let i = 0; i < L.length; i += 4) {
        const q = Math.abs(Math.hypot(L[i] - X, L[i + 2] - Z) - d);
        if (q < e) {
          e = q;
          b = i;
        }
      }
      at(n, L[b], L[b + 1], L[b + 2], Math.atan2(X - L[b], Z - L[b + 2]));
    };
    face('zohak_tower', 14119, -409, 13);
    {
      /* nine metres before the tunnel */ const [X, , Z] = r.gate;
      let b = 0,
        e = 1e9;
      for (let i = 0; i < L.length; i += 4) {
        const q = Math.hypot(L[i] - X, L[i + 2] - Z);
        if (q < e) {
          e = q;
          b = i;
        }
      }
      b = Math.max(0, b - 24);
      at('zohak_door', L[b], L[b + 1], L[b + 2], Math.atan2(X - L[b], Z - L[b + 2]));
    }
    face('zohak_rooms', 13996, -445, 45);
    const B = r.blocks,
      P = this.g.physics;
    for (let i = 0; i < B.length; i += 4) {
      const [x, y, z, s] = B.subarray(i, i + 4);
      P.stream(x, z, s, () => P.boxDesc(x, y, z, s * 0.8, s * 0.65, s * 0.75));
    }
  }
  /** One collider for each frame, the nearest first: hundreds of small ones at once would stop the picture. What somebody already stands on or beside (a jump on the map, a loaded game) comes without waiting. */
  private solid(x: number, z: number) {
    const t0 = performance.now(),
      make = (s: Solid) => {
        s.c = this.g.physics.world.createCollider(
          RAPIER.ColliderDesc.trimesh(s.pos, s.idx, s.fix ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined)
            .setFriction(0.9)
            .setCollisionGroups(groups(G.STATIC, 0xffff)),
        );
        this.live.add(s);
      };
    let best: Solid | null = null,
      bd = 62;
    const now: Solid[] = [];
    for (const s of this.solids) {
      const d = Math.hypot(s.x - x, s.z - z) - s.r;
      if (s.c) {
        if (d > 85) {
          this.g.physics.world.removeCollider(s.c, false);
          s.c = null;
          this.live.delete(s);
          return;
        }
      } else if (d < 1) now.push(s);
      else if (d - (s.fix ? 15 : 0) < bd) {
        bd = d - (s.fix ? 15 : 0);
        best = s;
      }
    }
    if (now.length) {
      now.sort((a, b) => +b.fix - +a.fix);
      for (const s of now) {
        make(s);
        if (performance.now() - t0 > 2) break;
      }
    } else if (best) make(best);
    this.stats.solids = this.live.size;
  }
  update(dt: number) {
    const t0 = performance.now(),
      { g } = this,
      c = g.camera.position,
      d = Math.hypot(c.x - MID.x, c.z - MID.z);
    this.wait -= dt;
    this.t += dt;
    if (d > SEE + 500 && !this.far) return;
    if (!this.busy && this.wait <= 0) {
      if (!this.far && d < SEE) this.ask();
      else if (this.far && !this.want && d < NEAR) this.detail();
    }
    if (this.want && !this.busy && d > DROP) this.drop();
    if (!this.far) return;
    this.group.visible = d < SEE + 500;
    // one piece for each frame goes to the graphics card; it is drawn once out of sight of the range, so nothing waits later
    let ready = true,
      sharp = true;
    for (const p of this.pieces)
      if (!p.m) {
        if (!p.fine) ready = false;
        sharp = false;
        p.m = this.mesh(p.d, p.fine ? 0 : 1, 'zohak');
        if (!p.fine) {
          p.m.castShadow = true;
          p.m.customDepthMaterial = this.shade;
        }
        p.m.frustumCulled = false;
        const m = p.m;
        m.onAfterRender = () => {
          m.frustumCulled = true;
          m.onAfterRender = () => {};
        };
        break;
      }
    const some = this.pieces.length > 0;
    this.shown = some && ready ? Math.min(1, this.shown + dt) : 0;
    this.fine = some && sharp ? Math.min(1, this.fine + dt) : 0;
    const M = MIDDLE * smooth(0, 1, this.shown),
      F = FINE * smooth(0, 1, this.fine),
      [a, b, f] = this.ranges;
    a.hi.value = b.lo.value = F;
    b.hi.value = f.lo.value = M;
    if (this.t > 0.15 || M < MIDDLE || F < FINE) {
      this.t = 0;
      const far = this.far,
        own = g.world.known(MID.x, MID.z);
      far.geometry.setDrawRange(0, own ? this.keep : this.all);
      let out = M < 1;
      for (const p of this.pieces)
        if (p.m) {
          const q = p.d.box,
            near = Math.hypot(Math.max(0, q[0] - c.x, c.x - q[3]), Math.max(0, q[1] - c.y, c.y - q[4]), Math.max(0, q[2] - c.z, c.z - q[5])),
            end = Math.hypot(Math.max(c.x - q[0], q[3] - c.x), Math.max(c.z - q[2], q[5] - c.z));
          p.m.visible = near < (p.fine ? F : M) || !p.m.frustumCulled;
          if (!p.fine && end > M * 0.88) out = true;
        }
      far.visible = out;
      far.castShadow = M < 1;
    }
    const p = g.player?.position,
      x = typeof p?.x === 'number' ? p.x : c.x,
      z = typeof p?.z === 'number' ? p.z : c.z;
    if (this.solids.length && Math.hypot(x - MID.x, z - MID.z) < 700) this.solid(x, z);
    const ms = performance.now() - t0;
    if (ms > this.stats.maxStep) this.stats.maxStep = ms;
  }
}
