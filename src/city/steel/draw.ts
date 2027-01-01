/** Draws lattice masts. A bar is one strip that turns to the eye and is lit like a pipe. Wider than a dot it is solid; thinner it keeps one dot of width and lets the sky through as much as the real bar would: so a mast stands calm and thin against the sky from across the city and never flickers. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Bars, Faces, Lamp } from './bars';
/** Metres from which the plain faces (dishes, plinths) are less than a dot. */
const FACES = 1800;
const HEAD = /* glsl */ `#include <common>
attribute vec4 iA, iB; uniform float uPx; varying vec3 vBar; varying vec4 vPipe; varying vec3 vFace;`;
/** thin: which of the two kinds is drawn here; light: seen from the sun, for the shadow. */
const place = (thin: boolean, light: boolean) => /* glsl */ `
 vec3 bD=iB.xyz-iA.xyz, bP=iA.xyz+bD*position.y, bW=(modelMatrix*vec4(bP,1.)).xyz, bM=(modelMatrix*vec4(iA.xyz+bD*.5,1.)).xyz;
 vec3 bE=${light ? 'vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])' : 'cameraPosition-bW'}; bE=bE*mat3(modelMatrix); vec3 bS=normalize(cross(bD,bE)+vec3(1e-5,0.,1e-5)); vec3 bN=normalize(cross(bS,bD)); bN*=sign(dot(bN,bE));
 float bH=iA.w, bw=bH, bPx=length(cameraPosition-bW)*uPx, bMid=length(cameraPosition-bM)*uPx; vPipe=vec4(1.);
 ${
   light
     ? 'bw=max(bH,.03);'
     : thin
       ? `float core=max(bH,bPx*.5); bw=core+bPx*.7; vPipe=vec4(position.x*bw/bPx,core/bPx,min(1.,bH/core*(1.+1.1*smoothstep(500.,2600.,bPx/uPx))),0.); if(bH>=bMid*.62) bw=0.;`
       : 'if(bH<bMid*.62) bw=0.;'
 }
 float bc=iB.w; vBar=vec3(floor(bc/4096.),mod(floor(bc/64.),64.),mod(bc,64.))/63.; vBar*=vBar;
 vPipe.w=position.x; vFace=normalize((modelViewMatrix*vec4(bN,0.)).xyz);
 vec3 transformed=bw>0.?bP+bS*position.x*bw:vec3(0.,-9e3,0.);`;
function material(thin: boolean, px: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, transparent: thin, depthWrite: !thin, side: THREE.DoubleSide });
  m.name = thin ? 'steel, thin' : 'steel';
  m.onBeforeCompile = (s) => {
    s.uniforms.uPx = px;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', () => HEAD + ' varying vec3 vSide;')
      .replace('#include <begin_vertex>', () => place(thin, false) + ' vSide=normalize((modelViewMatrix*vec4(bS,0.)).xyz);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBar,vFace,vSide; varying vec4 vPipe;')
      .replace('#include <color_fragment>', `diffuseColor.rgb=vBar*vec3(1.06,1.,.84);${thin ? ' diffuseColor.a=vPipe.z*smoothstep(vPipe.y+.7,vPipe.y-.5,abs(vPipe.x));' : ''}`)
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n { float q=clamp(vPipe.w,-1.,1.)*.92; normal=normalize(normalize(vSide)*q+normalize(vFace)*sqrt(1.-q*q)); }',
      );
  };
  m.customProgramCacheKey = () => (thin ? 'steel-thin' : 'steel');
  return m;
}
function shade(px: { value: number }) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPx = px;
    s.vertexShader = s.vertexShader.replace('#include <common>', () => HEAD).replace('#include <begin_vertex>', () => place(false, true));
  };
  m.customProgramCacheKey = () => 'steel-shade';
  return m;
}
/** Red lights on the masts and warm ones at the doors: seen from everywhere, never smaller than two dots. */
function lights(l: Lamp[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((q) => q.at), 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(l.flatMap((q, i) => [q.red ? 1 : 0, q.blink, q.size, (i * 0.618) % 1]), 4));
  const m = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  m.customProgramCacheKey = () => 'mastlights';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aL; varying vec4 vL; uniform float gNight,gTime;')
      .replace(
        'gl_PointSize = size;',
        'float dd=-mvPosition.z; gl_PointSize=clamp(900./dd,3.6,22.)*aL.z; float on=aL.y>0.?smoothstep(.0,.12,sin((gTime/aL.y+aL.w)*6.2832)):1.; vL=vec4(mix(vec3(1.,.66,.34),vec3(1.,.035,.02),aL.x),on*smoothstep(.15,.7,gNight)*clamp(2600./dd,.6,1.));',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vL;')
      .replace(
        '#include <color_fragment>',
        'float rr=length(gl_PointCoord-.5)*2.; diffuseColor.rgb=mix(vL.rgb,vec3(1.,.8,.7),smoothstep(.35,.0,rr)*.5)*5.; diffuseColor.a*=vL.a*pow(max(0.,1.-rr),1.6);',
      );
  };
  const p = new THREE.Points(g, m);
  p.renderOrder = 3;
  return p;
}
export interface Group {
  id: string;
  bars: Bars;
  faces: Faces;
  /** metres to its middle from which it is not drawn */ far?: number;
}
/** Everything of steel in one city: groups are left out when they are out of view. mid: the middle, in the city's metres. */
export function steel(g: Game, mid: [number, number], groups: Group[], lamps: Lamp[]) {
  const root = new THREE.Group(),
    px = { value: 0.001 },
    solid = material(false, px),
    thin = material(true, px),
    dark = shade(px),
    paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    plain: THREE.Mesh[] = [],
    near: { o: THREE.Mesh; far: number }[] = [];
  root.name = 'steel';
  root.position.set(mid[0], 0, mid[1]);
  for (const m of [solid, thin, paint]) g.engine.adoptMaterial(m);
  for (const q of groups) {
    const d = new Float32Array(q.bars.d),
      box = new THREE.Box3(),
      v = new THREE.Vector3();
    for (let i = 0; i < d.length; i += 4) {
      d[i] -= mid[0];
      d[i + 2] -= mid[1];
      box.expandByPoint(v.fromArray(d, i));
    }
    const e = new THREE.InstancedBufferGeometry(),
      I = new THREE.InstancedInterleavedBuffer(d, 8);
    e.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    e.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    e.setIndex([0, 1, 2, 0, 2, 3]);
    e.setAttribute('iA', new THREE.InterleavedBufferAttribute(I, 4, 0));
    e.setAttribute('iB', new THREE.InterleavedBufferAttribute(I, 4, 4));
    e.instanceCount = d.length / 8;
    e.boundingBox = box;
    e.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    for (const m of [solid, thin]) {
      const o = new THREE.Mesh(e, m);
      o.name = `${q.id} ${m.name}`;
      o.matrixAutoUpdate = false;
      if (m === solid) {
        o.castShadow = o.receiveShadow = true;
        o.customDepthMaterial = dark;
      } else o.renderOrder = 2;
      if (q.far) near.push({ o, far: q.far });
      root.add(o);
    }
    if (!q.faces.i.length) continue;
    const f = new THREE.BufferGeometry(),
      p = q.faces.p.map((c, i) => (i % 3 === 0 ? c - mid[0] : i % 3 === 2 ? c - mid[1] : c));
    f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    f.setAttribute('normal', new THREE.Float32BufferAttribute(q.faces.n, 3));
    f.setAttribute('color', new THREE.Float32BufferAttribute(q.faces.c, 3));
    f.setIndex(q.faces.i);
    f.computeBoundingSphere();
    const o = new THREE.Mesh(f, paint);
    o.name = `${q.id} plain`;
    o.matrixAutoUpdate = false;
    o.castShadow = o.receiveShadow = true;
    plain.push(o);
    root.add(o);
  }
  const night = lights(lamps.map((l) => ({ ...l, at: [l.at[0] - mid[0], l.at[1], l.at[2] - mid[1]] })));
  g.engine.adoptMaterial(night.material as THREE.Material);
  night.matrixAutoUpdate = false;
  if (lamps.length) root.add(night);
  root.updateMatrixWorld(true);
  g.scene.add(root);
  const turn = () => {
    const c = g.camera;
    px.value = (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, g.engine.renderer.domElement.height);
    night.visible = !g.world.blackout && g.engine.uniforms.gNight.value > 0.05;
    const off = (o: THREE.Mesh) => Math.hypot(c.position.x - mid[0] - o.geometry.boundingSphere!.center.x, c.position.z - mid[1] - o.geometry.boundingSphere!.center.z);
    for (const o of plain) o.visible = off(o) < FACES;
    for (const { o, far } of near) o.visible = off(o) < far;
  };
  return Object.assign(turn, { root });
}
