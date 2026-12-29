import * as THREE from 'three';
import type { WheelInfo } from './model';
/** The dust of the valley on every vehicle: a film that lies on top, what the wheels throw up behind them and along the sills, the cloud that hangs behind the tail, runs of old rain, dried splashes, and the two arcs of the wipers. One picture for all (tools/props/dirt.py): red film, green runs, blue splashes. How much: `Car.dust`. */
export const DIRT = {
  picture: { value: null as THREE.Texture | null },
  vertex: 'attribute vec4 aW; flat varying vec4 vW; varying vec3 vO;',
  pass: 'vW=aW; vO=normal;',
  pars: /* glsl */ `
uniform sampler2D uDirt; flat varying vec4 vW; /* z of the front and the hind wheels, their radius, and the foot of the windscreen: height in half centimetres * 8 + z + 4 */ varying vec3 vO; float gHaze=0.;
/* nearly everywhere one side counts and the picture is read once; two are laid over each other only on slants of about 45 degrees. From 45 m on the picture goes over into its middle value. */
vec3 grime(vec3 p, vec3 n, float l){ const vec3 MID=vec3(.528,.344,.193); float far=smoothstep(45.,65.,vViewPosition.z); if(far>=1.) return MID;
  vec3 w=n*n; w*=w; w/=w.x+w.y+w.z+1e-5; w=max(w-.16,0.); w/=w.x+w.y+w.z; vec3 g=vec3(0.);
  if(w.x>0.) g+=textureLod(uDirt,p.zy,l).rgb*w.x; if(w.y>0.) g+=textureLod(uDirt,p.xz,l).rgb*w.y; if(w.z>0.) g+=textureLod(uDirt,p.xy+.37,l).rgb*w.z; return mix(g,MID,far); }
/* behind a wheel: thick round the arch, thinner the farther back and up */
float thrown(vec2 q, float r){ float d=length(q); return max(smoothstep(1.75,1.05,d/r)*.8,smoothstep(-.2,.7,q.x/r)*exp(-max(q.x/r-1.,0.)*.55)*smoothstep(1.7,.2,q.y/r-.28*q.x/r)); }
float arc(vec3 p, vec3 c, float R){ p-=c; float d=length(p); return smoothstep(R,R-.02,d)*smoothstep(.13,.16,d)*step(.09,p.y+.32*abs(p.x)); }`,
  /** gives vDust, 0 to 1: how much of the paint it hides. A washed car has none, and nothing is worked out for it. Only one wheel is asked, the one whose spray counts at this place; none on glass, which lies above it. */
  set: (glass: boolean) => /* glsl */ `
vec3 on3=normalize(vO+1e-5), gx=dFdx(vL), gy=dFdy(vL); float spat=0., lod=.25*log2(dot(gx,gx)*dot(gy,gy)+1e-24)+9.31; /* how coarse the picture may be: 1024 dots on 1.6 m, and a dot of the screen between its long and its short side */ vDust=0.;
if(dst>.025&&(kd==5.||!gl_FrontFacing${glass ? '&&uSeat<.5' : ''})){ vDust=dst*(.16+.3*upk)*nz; gHaze=dst; } /* seats, and the inside of panels and windows: a breath of dust */
else if(dst>.025){ vec3 gr=grime(vL*.62,on3,lod); float run=gr.g, flank=1.-smoothstep(.35,.8,abs(on3.y)); bool on=vW.z>.05&&vW.z<2.; float y=on?vL.y*min(.33/vW.z,1.1):vL.y;
  float film=(.2+.42*upk)*mix(gr.r*1.25,.6,.25)*(.45+1.1*nz);
  float edge=.3+.55*dst, low=smoothstep(edge+.3,edge-.35,y+(run-.4)*.5+(nz-.5)*.7);
  float hind=smoothstep(-.35,-.8,on3.z)*(.55+.6*gr.r), spray=0.;
  ${glass ? '' : 'if(on&&abs(on3.x)>.25&&flank>0.) spray=thrown(vec2((vL.z<vW.y+1.75*vW.z?vW.y:vW.x)-vL.z,vL.y-vW.z),vW.z)*smoothstep(.25,.6,abs(on3.x));'}
  float thick=max(max(low*.85,spray),hind)*(.45+.75*gr.r+.35*run);
  spat=smoothstep(.72-.5*dst,.9-.45*dst,gr.b*(.3+max(low,spray)));
  vDust=dst*(film+1.1*thick)*mix(1.,.55+.9*run,flank*.8); vDust=1.-exp(-2.1*vDust); vDust=max(vDust,spat*.8*smoothstep(.05,.3,dst));
  gHaze=clamp(dst*1.5,0.,1.)*(.6+.4*gr.r);
  if(kd==7.) vDust*=.5; else if(kd>1.5&&kd<6.5) vDust*=.45; if(max(vC.r,max(vC.g,vC.b))<.06&&!(vM.z>.5&&vM.z<1.5)) vDust*=.55; /* rubber sheds it */
  vDust=min(vDust,.9); }`,
  /** the windscreen, where the wipers went */
  wiped: /* glsl */ `
if(dst>.025&&vW.w>1.&&on3.z>.15&&vL.z>0.&&vViewPosition.z<60.){ float y0=floor(vW.w/8.); vec3 c=vec3(0.,y0*.005,vW.w-y0*8.-4.); float R=1.62*vW.z, w=max(arc(vL,c+vec3(R*.72,0.,0.),R),arc(vL,c-vec3(R*.38,0.,0.),R)); vDust*=1.-.85*w; }`,
};
/** For the shader, once for each form: where the wheels are and where the windscreen begins. */
export function mark(geo: THREE.BufferGeometry[], glass: THREE.BufferGeometry | undefined, wheels: WheelInfo[]) {
  const F = wheels.filter((w) => w.front),
    H = wheels.filter((w) => !w.front),
    mid = (l: WheelInfo[]) => l.reduce((s, w) => s + w.pos.z, 0) / (l.length || 1);
  let y = 9,
    z = 0;
  if (glass) {
    const P = glass.attributes.position,
      N = glass.attributes.normal;
    for (let i = 0; i < P.count; i++)
      if (Math.abs(N.getZ(i)) > 0.3 && Math.abs(N.getX(i)) < 0.5 && P.getZ(i) > 0 && Math.abs(P.getX(i)) < 0.5 && P.getY(i) > 0.75 && P.getY(i) < y) ((y = P.getY(i)), (z = P.getZ(i)));
  }
  const a = new THREE.InstancedBufferAttribute(new Float32Array([mid(F), mid(H), (F[0] ?? H[0])?.r ?? 0, y < 9 ? Math.round(y * 200) * 8 + z + 4 : 0]), 4, false, 1e6);
  for (const g of geo) g.setAttribute('aW', a);
}
