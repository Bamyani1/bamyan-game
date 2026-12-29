/** The five lakes: white travertine shows through at the shore, then turquoise, then a deep blue. In deep winter they freeze. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { G, groups } from '../../core/physics';
import { STARS, starry } from '../stars';
import type { AmirJson } from './data';
import { get } from '../../core/get';
import { MIRRORED, Mirror, RIPPLE } from './mirror';
const NOISE = `float gh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y); }`;
export const ice = { value: 0 };
/** 1: hardly a breath of wind, the lake is a mirror (early, in the evening and at night). */ export const calm = { value: 0 };
/** depth.png as bytes: the square root of the depth, one dot every 4 m. */
export async function depths(J: AmirJson) {
  const r = await get(`${import.meta.env.BASE_URL}data/amir/depth.png`);
  if (!r.ok) throw new Error('depth.png ' + r.status);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(b.width, b.height),
    x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(b, 0, 0);
  const d = x.getImageData(0, 0, b.width, b.height).data,
    W = b.width,
    H = b.height,
    a = new Uint8Array(W * H);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4];
  const D = J.depth,
    at = (px: number, pz: number) => {
      const u = ((px - D.x) / D.w) * W - 0.5,
        v = ((pz - D.z) / D.h) * H - 0.5;
      if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) return 0;
      const i = u | 0,
        k = v | 0,
        f = u - i,
        g = v - k,
        o = k * W + i,
        q = ((a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + W] * (1 - f) + a[o + W + 1] * f) * g) / 255;
      return q * q * D.max;
    };
  const t = new THREE.DataTexture(a, W, H, THREE.RedFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return { tex: t, at };
}
/** Heights and colours of the shores every 12 m, for what the water mirrors. */
export async function shoreLook() {
  const base = `${import.meta.env.BASE_URL}data/amir/`,
    L = new THREE.TextureLoader(),
    [h, c] = await Promise.all(['mirror_h.png', 'mirror.webp'].map((f) => L.loadAsync(base + f)));
  for (const t of [h, c]) {
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = t.magFilter = THREE.LinearFilter;
  }
  c.colorSpace = THREE.SRGBColorSpace;
  return { h, c };
}
export function lakes(g: Game, J: AmirJson, tex: THREE.Texture, look: { h: THREE.Texture; c: THREE.Texture }) {
  const m = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -3,
  });
  m.name = 'lake';
  m.userData.snow = m.userData.plant = true;
  /* lies in the open: the short way for the light */ const D = J.depth;
  const shared = {
      tDeep: { value: tex },
      tHigh: { value: look.h },
      tLook: { value: look.c },
      uCalm: calm,
      uBox: { value: new THREE.Vector4(D.x, D.z, 1 / D.w, 1 / D.h) },
      uMost: { value: D.max },
    },
    lie = 'uniform sampler2D tDeep,tHigh,tLook; uniform vec4 uBox; uniform float uMost,uCalm,gTime; uniform vec2 gWind; ' + NOISE,
    mirror = new Mirror(g, lie, shared, ice);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, starry, mirror.out, { uIce: ice });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec3 vW; ${lie} uniform float uIce; ${STARS} ${RIPPLE} ${MIRRORED}
      vec3 gWn=vec3(0.,1.,0.);
      float cracks(vec2 p){ vec2 c=floor(p),f=fract(p); float a=9.,b=9.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=vec2(float(i),float(j)); float d=length(o+vec2(gh(c+o),gh(c+o+31.))*.9-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      float wd=length(cameraPosition-vW), lfar=smoothstep(25.,220.,wd), q=texture2D(tDeep,(vW.xz-uBox.xy)*uBox.zw).r, deep=q*q*uMost;
      /* what is seen of the ground goes with the way through the water, longer at a flat angle */
      vec3 look=normalize(cameraPosition-vW); float way=deep*(1.+.9/(.35+max(look.y,.05)));
      vec3 clear=exp(-way*vec3(.70,.150,.135)); /* red goes first: that makes the turquoise */
      vec3 bed=vec3(.62,.63,.54)*(.86+.28*gn(vW.xz*.35)); { float st=gn(vW.xz*1.7)*.6+gn(vW.xz*4.1+3.)*.4; bed*=mix(1.,.55+.75*smoothstep(.3,.62,st),.8*(1.-lfar)); float weed=smoothstep(.50,.62,gn(vW.xz*.16+11.)*.65+st*.35)*smoothstep(.35,.9,deep); bed=mix(bed,vec3(.060,.070,.032)*(.6+.8*st),weed*.85); } /* stones and dark weed on the bottom */ vec3 body=mix(vec3(.010,.135,.180),vec3(.0030,.040,.096),smoothstep(1.4,6.5,deep));
      vec3 wat=bed*clear*.8+body*(1.-clear); float gust=gusts(vW.xz);
      wat*=.9+.2*gust; float edge=smoothstep(.0,.28,deep); diffuseColor.rgb=wat; diffuseColor.a=edge*mix(.42,1.,smoothstep(.1,2.2,deep));
      float lap=smoothstep(.1,.02,abs(deep-.07-.045*sin(gTime*.8+gn(vW.xz*.4)*9.)))*(1.-lfar)*.35*smoothstep(.012,.035,deep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),lap); diffuseColor.a=max(diffuseColor.a,lap*.8);
      float ic=0.; if(uIce>.001){ float n=gn(vW.xz*.021)*.6+gn(vW.xz*.09+4.)*.4; ic=smoothstep(0.,.12,uIce*1.25-n*.55*(1.-uIce)-.12); float ck=cracks(vW.xz*.045+.6*vec2(gn(vW.xz*.12),gn(vW.xz*.12+9.))), c2=cracks(vW.xz*.31); float line=(1.-smoothstep(.0,.016,ck))+.35*(1.-smoothstep(0.,.02,c2))*(1.-lfar);
        vec3 icy=mix(vec3(.10,.24,.31),vec3(.36,.47,.52),smoothstep(.25,.75,gn(vW.xz*.05+20.)))*(.92+.16*gn(vW.xz*2.3)); icy=mix(icy,vec3(.74,.79,.83),clamp(line,0.,1.)*.45); float drift=smoothstep(.5,.72,gn(vW.xz*vec2(.012,.03)+3.)*.7+gn(vW.xz*.22)*.3); icy=mix(icy,vec3(.62,.66,.72),drift); ic*=smoothstep(.0,.05,deep); diffuseColor.rgb=mix(diffuseColor.rgb,icy,ic); diffuseColor.a=mix(diffuseColor.a,1.,ic); gSnowK.w=ic*(.36+.64*drift); /* the wind sweeps most of the ice clean */ } else gSnowK.w=0.;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.05,.16,lfar)+.07*gust,.42,ic);')
      /* at a flat angle the waves show their near sides, which mirror the dark high sky and not the bright horizon */
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90*=mix(.62,1.,ic);')
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `
      #if defined( RE_IndirectSpecular ) && NUM_DIR_LIGHTS > 0
      { /* what stands round the lake: the sky map knows only the sky */
        vec4 hit=mirrored()*(1.-ic)*smoothstep(1900.,1100.,wd); radiance=radiance*(1.-hit.w)+hit.rgb; float hide=.8*hit.w*smoothstep(.30,.03,look.y); reflectedLight.directDiffuse*=1.-hide; reflectedLight.indirectDiffuse*=1.-hide; diffuseColor.a=max(diffuseColor.a,hide*edge); /* blue under red rock would turn purple: at a flat angle the mirror hides the depth */
        if(stary.x>.003){ radiance+=starlight(flip(look,gWn,lfar),.0011,gTime)*1.2*smoothstep(.6,5.,deep)*(1.-hit.w)*(1.-ic); reflectedLight.directSpecular*=1.-stary.z*stary.x; /* the stars in the lake; no moon, no glitter of one */ } }
      #endif
      #include <lights_fragment_end>`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `gWn=ripple(vW.xz,lfar,gust,deep,ic); gWn=mix(lean(gWn,look),gWn,max(ic,1.-smoothstep(0.,.6,deep))); normal=normalize((viewMatrix*vec4(gWn,0.)).xyz);`,
      );
  };
  const root = new THREE.Group();
  root.name = 'lakes';
  root.userData.mirror = mirror;
  for (const L of J.lakes) {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < L.p.length; i += 2) pts.push(new THREE.Vector2(L.p[i], L.p[i + 1]));
    const f = THREE.ShapeUtils.triangulateShape(pts, []),
      X = L.p[0],
      Z = L.p[1],
      p = new Float32Array(pts.length * 3),
      n = new Float32Array(pts.length * 3),
      ix: number[] = [];
    pts.forEach((q, i) => {
      p[i * 3] = q.x - X;
      p[i * 3 + 2] = q.y - Z;
      n[i * 3 + 1] = 1;
    });
    for (const [a, b, c] of f) {
      const A = pts[a],
        B = pts[b],
        C = pts[c];
      if ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0) ix.push(a, c, b);
      else ix.push(a, b, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    geo.setIndex(ix);
    geo.computeBoundingSphere();
    const me = new THREE.Mesh(geo, m);
    me.position.set(X, L.y, Z);
    me.name = 'lake';
    me.receiveShadow = true;
    me.renderOrder = 5;
    root.add(me);
    mirror.add(me);
  }
  return root;
}
/** Nobody walks or drives into the deep: an unseen wall where the water is a metre deep. Gives the pieces that open for a swimmer: all but those near a dam. */
export function shores(g: Game, J: AmirJson, tag: string) {
  const opens: ReturnType<Game['physics']['stream']>[] = [],
    near = (x: number, z: number, r: number) =>
      J.dams.some((D) => {
        for (let i = 0; i < D.p.length; i += 2) if (Math.hypot(D.p[i] - x, D.p[i + 1] - z) < r) return true;
        return false;
      });
  for (const L of J.lakes) {
    const s = L.shore,
      n = s.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = s[i * 2],
        az = s[i * 2 + 1],
        j = (i + 1) % n,
        dx = s[j * 2] - ax,
        dz = s[j * 2 + 1] - az,
        l = Math.hypot(dx, dz),
        m = Math.ceil(l / 24),
        yaw = Math.atan2(-dz, dx);
      if (l < 0.05) continue;
      for (let k = 0; k < m; k++) {
        const x = ax + (dx * (k + 0.5)) / m,
          z = az + (dz * (k + 0.5)) / m;
        const piece = g.physics.stream(
          x,
          z,
          l / m / 2,
          () =>
            g.physics
              .boxDesc(x, L.y + 1.5, z, l / m / 2 + 0.2, 4, 0.25, yaw)
              .setCollisionGroups(groups(G.PROP, 0xffff)) /* holds people and cars, but not the view: from a boat it looks right through */,
          tag,
        );
        if (!near(x, z, 12 + l / m / 2)) opens.push(piece);
      }
    }
  }
  return opens;
}
