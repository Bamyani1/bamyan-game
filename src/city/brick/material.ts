/** One material for everything built of brick in a city: pictures of pictures.ts, weather from height above ground and below the top, and which distances it is seen from. */
import * as THREE from 'three';
import { once } from '../../core/spare';
import { noise } from '../../core/noise';
import { LAYERS, S, SIZE, type Pictures } from './pictures';
import { sport, SPORT_LINES } from './sport';
export interface Range {
  lo: { value: number };
  hi: { value: number };
}
export interface Shared {
  col: THREE.DataArrayTexture;
  nor: THREE.DataArrayTexture;
  mean: { value: THREE.Vector3[] };
}
/** dark, iron, glass, white, red and grey sheet roofs, cream paint, bare rock, plain cement, orange and bright blue paint, clipped hedge, pink plaster, faded red sheet roof, pinkish tan plaster, new sheet iron, varnished wood, ochre plaster, teal paint, bronze, still water, dark broken rock, whitewash and cement plaster after many winters, sky-blue sheet domes, mint paint, ribbed pale concrete, white plaster and hotel windows (these five are lit at night); green, blue and mirror curtain walls, lamps, bright green sheet roof, gold, pale sandstone, grey-blue paint, tan stone panels, olive grey render; windows of offices and of homes, mown lawn, grey stone blocks, pale floor slabs, honey brown stone slabs, salmon paint; of a sports ground: buff render, dark red and faded red paint, red, pale and grey plastic seats, pale roof sheets, poured concrete, artificial turf, track, court, wire mesh: colour in linear light, roughness */
const PLAIN = [
  [0.012, 0.011, 0.01, 0.95],
  [0.56, 0.5, 0.38, 0.45],
  [0.03, 0.035, 0.04, 0.12],
  [0.6, 0.58, 0.53, 0.8],
  [0.36, 0.055, 0.045, 0.5],
  [0.36, 0.4, 0.43, 0.5],
  [0.6, 0.5, 0.33, 0.85],
  [0.35, 0.275, 0.185, 0.97],
  [0.31, 0.29, 0.25, 0.92],
  [0.55, 0.13, 0.04, 0.6],
  [0.05, 0.2, 0.42, 0.7],
  [0.034, 0.066, 0.02, 0.95],
  [0.54, 0.35, 0.265, 0.9],
  [0.42, 0.27, 0.25, 0.55],
  [0.45, 0.345, 0.262, 0.9],
  [0.29, 0.35, 0.39, 0.4],
  [0.3, 0.13, 0.055, 0.55],
  [0.55, 0.33, 0.085, 0.85],
  [0.05, 0.25, 0.18, 0.5],
  [0.085, 0.07, 0.04, 0.38],
  [0.05, 0.16, 0.17, 0.08],
  [0.15, 0.123, 0.094, 0.97],
  [0.5, 0.47, 0.41, 0.9],
  [0.27, 0.25, 0.215, 0.95],
  [0.045, 0.26, 0.56, 0.5],
  [0.36, 0.56, 0.55, 0.75],
  [0.5, 0.46, 0.38, 0.9],
  [0.62, 0.59, 0.53, 0.9],
  [0.035, 0.045, 0.05, 0.14],
  [0.05, 0.13, 0.095, 0.1],
  [0.06, 0.1, 0.15, 0.1],
  [0.07, 0.085, 0.11, 0.07],
  [0.72, 0.7, 0.64, 0.5],
  [0.07, 0.3, 0.11, 0.5],
  [0.72, 0.46, 0.12, 0.3],
  [0.53, 0.44, 0.32, 0.9],
  [0.27, 0.34, 0.42, 0.9],
  [0.47, 0.33, 0.245, 0.75],
  [0.235, 0.222, 0.17, 0.92],
  [0.69, 0.68, 0.65, 0.45],
  [0.05, 0.055, 0.062, 0.45],
  [0.012, 0.05, 0.056, 0.1],
  [0.045, 0.06, 0.068, 0.12],
  [0.045, 0.055, 0.06, 0.15],
  [0.15, 0.155, 0.036, 0.95],
  [0.27, 0.3, 0.335, 0.7],
  [0.47, 0.455, 0.42, 0.65],
  [0.48, 0.3, 0.165, 0.8],
  [0.5, 0.15, 0.095, 0.85],
  [0.47, 0.385, 0.275, 0.93],
  [0.135, 0.04, 0.036, 0.75],
  [0.33, 0.185, 0.15, 0.88],
  [0.34, 0.045, 0.042, 0.5],
  [0.47, 0.53, 0.58, 0.45],
  [0.3, 0.315, 0.34, 0.5],
  [0.42, 0.49, 0.54, 0.4],
  [0.35, 0.32, 0.27, 0.95],
  [0.034, 0.056, 0.021, 0.95],
  [0.18, 0.115, 0.095, 0.95],
  [0.03, 0.11, 0.07, 0.7],
  [0.1, 0.16, 0.12, 0.6],
];
/** in less than 0.62 of the light it is pale limestone */ const ROCK = LAYERS + 7,
  HEDGE = LAYERS + 11,
  /** the skins of a sports ground (sport.ts) are the last twelve */ SPORT = LAYERS + PLAIN.length - 12,
  /** the bricks of layer 1 in other tints: less yellow, rosy, greyish, red; they have no colour of their own */ BROWN = LAYERS + PLAIN.length,
  GLASS = LAYERS + 2,
  /** the four before those: three stones cut to size, joints and wear by rule, then salmon paint */ CUT = SPORT - 4,
  /** windows three panes wide, some lit at night, more where people live */ OFFICE = CUT - 3,
  RED = LAYERS + 4,
  BLUSH = LAYERS + 13,
  OCHRE = LAYERS + 17,
  CRAG = LAYERS + 21,
  /** the five that are lit at night, the last one is windows: one room for each whole number along them */ AZURE = CRAG + 3,
  /** and ten after them: three curtain walls, lamps, a green roof, gold, painted and clad walls, white panels, slate, teal glass */ NEW = AZURE + 5;

export function shared(p: Pictures): Shared {
  const tex = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, S, S, LAYERS);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return once(t);
  };
  return {
    col: tex(p.col, true),
    nor: tex(p.nor, false),
    mean: { value: Array.from({ length: LAYERS }, (_, i) => new THREE.Vector3(...p.mean.slice(i * 3, i * 3 + 3))) },
  };
}
/** Blocks of 1.15 m, or slabs of 0.9 by 0.6 m in bond, no two alike; dust and dark damp in patches. */
const STONES = /* glsl */ `vec2 z=bId==${CUT}?vec2(1.15):vec2(.9,.6), c=vBu/z; if(bId!=${CUT}) c.x+=.5*mod(floor(c.y),2.); vec2 f=fract(c), e=min(f,1.-f)*z, w=max(fwidth(vBu),vec2(1e-4)), l=(1.-smoothstep(vec2(.006),vec2(.006)+w*1.2,e))*clamp(vec2(.02)/w,0.,1.);
  float a=bns(bp.xz*.31), b=bns(bp.xz*1.7+9.), h=bns(bp.xz*vec2(9.,7.)); bc*=.78+.3*bns(floor(c)*5.37+.4)+.16*(b-.5)+.12*(h-.5); bc=mix(bc,vec3(.25,.21,.155),smoothstep(.45,.8,a*.5+b*.5)*.5); bc*=1.-.25*smoothstep(.6,.85,bns(bp.xz*.9+31.)); bc*=1.-.55*max(l.x,l.y);`;
/** Curtain walls: a panel for each whole number, a band at every floor; the mirror in metres. Seams of the green roof, joints of cladding. */
const CLAD = /* glsl */ `int ne=bId-${NEW}; if(ne==11) ne=1; float n1=bns(bp.xz*.23+bp.y*.19+vK.z*9.), n2=bns(vec2(dot(bp.xz,vec2(.7,.71))*1.9,bp.y*.21+vK.z*5.));
  if(ne<3){ vec2 q=ne==2?vBu/vec2(1.5,1.6):vBu, f=fract(q), c=floor(q), w=fwidth(q)+1e-4, e=min(f,1.-f), l=(1.-smoothstep(vec2(.02,.012),vec2(.02,.012)+w*1.3,e))*clamp(vec2(.05)/w,0.,1.); bc*=.72+.5*bns(c*vec2(7.1,3.7)+.4)+.25*n1; if(ne<2) bc*=1.-.35*step(f.y,.26)*(1.-clamp(w.y*1.5,0.,1.)); bc=mix(bc,ne==0?vec3(.12,.16,.13):vec3(.11,.12,.13),max(l.x,l.y)); }
  else if(ne==3){ if(vK.z*255.>6.5) bc=vec3(.66,.36,.05); else if(vK.z*255.>5.5) bc=vec3(.03,.13,.08); }
  else if(ne==4){ float g=abs(fract(vBu.x/.45)-.5), w=fwidth(vBu.x)/.45; bc*=(.84+.34*n1)*(1.-.38*smoothstep(.4-w,.46+w,g)*clamp(.12/max(w,.01),0.,1.)); bc=mix(bc,vec3(.2,.3,.16),.25*n2); }
  else if(ne==6||ne==8||ne==9){ vec2 z=ne==6?vec2(.9,.45):vec2(1.2,.9), c=vBu/z; c.x+=ne==6?.5*mod(floor(c.y),2.):0.; vec2 f=fract(c), e=min(f,1.-f)*z, w=max(fwidth(vBu),vec2(1e-4)), l=(1.-smoothstep(vec2(.005),vec2(.005)+w*1.2,e))*clamp(vec2(.02)/w,0.,1.); bc*=.82+.2*bns(floor(c)*5.37+.4)+.14*n1; bc*=1.-.4*max(l.x,l.y); bc*=1.-.18*smoothstep(.55,.9,n2); }
  else if(ne==7) bc*=(.84+.28*n1)*(1.-.16*smoothstep(.55,.9,n2));`;
/** Lamps and strings of lights on the mirror in the colour of Mesh.seed, rooms behind the curtain walls. */
const GLOW = /* glsl */ `if((bId>=${NEW}&&bId<${NEW}+4||bId==${NEW}+11)&&gNight>.01){ int hu=int(vK.z*255.+.5); vec3 hc=hu==0?vec3(1.,.72,.4):hu==1?vec3(.85,.93,1.):hu==2?vec3(.1,.28,1.):hu==3?vec3(1.,.08,.05):hu==4?vec3(.55,.12,1.):hu==5||hu==7?vec3(1.,.5,.08):vec3(.1,1.,.3);
  if(bId==${NEW}+3) totalEmissiveRadiance+=hc*gNight*1.5;
  else if(bId==${NEW}+2){ vec2 z=vec2(.5,.28), p=(fract(vBu/z)-.5)*z; float w=max(fwidth(vBu.x),fwidth(vBu.y)), d=smoothstep(.045+w,.02,length(p))*clamp(.09/w,0.,1.)+.1*clamp(w/.1,0.,1.); totalEmissiveRadiance+=hc*gNight*(d*1.7+.03); }
  else { vec2 c=floor(vBu); float o=bns(vec2(floor(c.x/3.),c.y)*vec2(5.31,9.17)+2.7), q=bns(c*3.1); totalEmissiveRadiance+=mix(vec3(1.,.72,.42),vec3(.8,.92,1.),step(.62,q))*gNight*step(.57,o)*(.35+.4*q)*smoothstep(.02,.08,min(fract(vBu.x),1.-fract(vBu.x)))*.55; } }`;
/** Seams down the sheets, ribs in the concrete, sliding doors with curtains in the windows. */
const LIT = /* glsl */ `int li=bId-${AZURE}; float l1=bns(bp.xz*.31+bp.y*.27+vK.z*9.), l2=bns(vec2(dot(bp.xz,vec2(.7,.71))*2.1,bp.y*.17+vK.z*5.)), lw=fwidth(vBu.x);
  if(li==0){ float g=abs(fract(vBu.x/.5)-.5), w=lw/.5; bc*=(.82+.36*l1)*(1.-.4*smoothstep(.43-w,.47+w,g)*clamp(.1/max(w,.01),0.,1.)); bc=mix(bc,vec3(dot(bc,vec3(.3,.5,.2)))*1.15,.22*l2); }
  else if(li==2){ float g=abs(fract(vBu.x/.36)-.5), w=lw/.36; bc*=(.9+.2*l1)*(1.-.3*smoothstep(.36-w,.42+w,g)*clamp(.12/max(w,.01),0.,1.))*(1.-.16*smoothstep(.55,.9,l2)); }
  else if(li==4){ vec2 f=fract(vBu), c=floor(vBu); float id=bns(c*vec2(7.13,3.71)+.37), w=lw+1e-4, e=min(min(abs(f.x-.5),f.x),1.-f.x), sh=step(f.x,.16+.3*id)+step(.94-.25*fract(id*7.),f.x); bc=mix(bc,vec3(.3,.27,.22)*(.8+.4*bns(vec2(vBu.x*31.,c.y))),clamp(sh,0.,1.)*.75); bc=mix(bc,vec3(.34,.33,.3),clamp((.018+w-e)/w,0.,1.)*clamp(.05/w,0.,1.)); }
  else bc*=(.88+.22*l1)*(1.-.12*smoothstep(.5,.9,l2));`;
/** vBu.x: number of the window and the way across it, vBu.y: up. */
const WINDOW = /* glsl */ `float one=fract(floor(vBu.x)*.754877+vK.z*13.37), two=fract(one*7.31+.17); vec2 q=vec2(fract(vBu.x)*3.,vBu.y), w=fwidth(q); if(w.x>1.5) w.x=.2; float f=max(smoothstep(.45-w.x,.455+w.x,abs(fract(q.x)-.5)), max(smoothstep(.016+w.y,.012,abs(q.y-.7)),smoothstep(.965-w.y,.97+w.y,max(q.y,1.-q.y))));
  float cloth=step(.62,two)*step(abs(q.x-1.5),.5+two)*step(1.-two*.9,q.y); bc=mix(bc,vec3(.3,.27,.22)*(.8+.3*sin(q.x*40.)),cloth*.75); bc=mix(bc,vec3(.4,.39,.37),f); bn.z=mix(.12,.6,f); bLit=step(one,bId==${OFFICE}?.3:.66)*(1.-f*.9)*(1.-.45*cloth)*(.55+.45*q.y)*mix(vec3(1.,.72,.42),vec3(.86,.93,1.),step(.45,two))*(.6+.6*two);`;
const PAINT = /* glsl */ `float cd=length(vViewPosition); { float zn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(cd<zLo*(.88+.12*zn)||cd>=zHi*(.88+.12*zn)) discard; }
  bId=int(vK.x*255.+.5); int hue=bId-${BROWN}; if(hue>=0) bId=1; vec3 bp=vBp, bc; bn=vec4(.5,.5,.9,1.); bGx=dFdx(vBu); bGy=dFdy(vBu);
  if(bId<${LAYERS}){ float sz=bSize[bId]*(hue>0?.74:1.); vec2 u=vec2(vBu.x,-vBu.y)/sz; vec2 gx=bGx/sz,gy=bGy/sz; gx.y=-gx.y; gy.y=-gy.y; float blur=smoothstep(.12,.45,max(length(gx),length(gy)));
    if(bId<2||(bId>3&&bId<7)||(bId>8&&bId<12)||bId==13||bId==15){ /* a second cut of the same bricks takes over in patches, so nothing repeats */ float q=smoothstep(.47,.53,bns(vBu*vec2(.23,.31)+vK.z*37.)); vec4 a=textureGrad(tBc,vec3(u,bId),gx,gy),na=textureGrad(tBn,vec3(u,bId),gx,gy); vec2 u2=u+vec2(.37,.35); vec4 b=textureGrad(tBc,vec3(u2,bId),gx,gy),nb=textureGrad(tBn,vec3(u2,bId),gx,gy); bc=mix(a.rgb,b.rgb,q); bn=mix(na,nb,q); }
    else { bc=textureGrad(tBc,vec3(u,bId),gx,gy).rgb; bn=textureGrad(tBn,vec3(u,bId),gx,gy); } bc=mix(bc,bMean[bId],hue>0?max(blur,.3):blur);
    if(hue>=0) bc=mix(bc,vec3(dot(bc,vec3(.3,.6,.1))),hue>0?.7:.42)*(hue==0?vec3(.98,.88,.82):hue==1?vec3(1.46,1.27,1.13):hue==2?vec3(1.24,1.24,1.14):vec3(1.62,.86,.62));
    float along=dot(bp.xz,vec2(.7,.71)), m1=bns(vec2(along*.19,bp.y*.23)+bp.xz*.05), m2=bns(vec2(along*.9,bp.y*1.1)+vK.z*17.), m3=bns(bp.xz*.33+bp.y*.27);
    if(bId<2||bId==8||bId==6||bId==9||bId==13){ bc*=.84+.32*m1; if(bId!=9&&bId!=13) bc=mix(bc,bc*vec3(1.06,.95,.84),smoothstep(.5,.8,m3)*.6); else bc*=mix(vec3(.86,.88,.92),vec3(1.1,1.08,1.04),smoothstep(.3,.7,m2*.55+m3*.45)); /* newer courses beside old ones */ bc*=.93+.14*bns(vec2(along*.05,bp.y*3.3));
      float run=smoothstep(.5,.85,bns(vec2(along*3.1,bp.y*.13+vK.z*9.))*.6+bns(vec2(along*.8,3.))*.45)*smoothstep(4.5,.1,vW.y); bc*=1.-.3*run; float damp=smoothstep(1.5,-.4,vW.x-m2*1.1); bc=mix(bc,bc*vec3(.72,.68,.63),damp*.75); }
    else if(bId==11){ /* mud washed off in patches and runs, courses of another year, so that it is not one tone from far */ float q=bns(vec2(along*.11,bp.y*.16)+vK.z*3.), r=bns(vec2(along*.42,bp.y*.5)), t=bns(vec2(along*1.3,bp.y*.09+vK.z*5.)), c=bns(vec2(along*.06,bp.y*1.5));
      bc=mix(bc,vec3(dot(bc,vec3(.3,.6,.1))),.22)*(.54+.4*q+.36*r); bc=mix(bc,bc*vec3(1.1,1.,.87),smoothstep(.45,.75,m3)*.7); bc*=.93+.14*c; bc*=1.-.38*smoothstep(.55,.85,t)*smoothstep(7.,.3,vW.y); bc=mix(bc,bc*vec3(.76,.71,.65),smoothstep(2.2,-.4,vW.x-m2*1.6)*.8); }
    else if(bId==5){ float far=bns(bp.xz*.07); bc*=mix(vec3(1.12,.98,.92),vec3(.74,.96,.72),smoothstep(.35,.65,m3*.45+far*.55)); bc*=.8+.4*m2; }
    else if(bId==12||bId==14){ bc*=.88+.16*m3+.08*m2; float run=smoothstep(.55,.9,bns(vec2(along*2.7,bp.y*.11+vK.z*9.)))*smoothstep(1.6,.05,vW.y); bc*=1.-.24*run; }
    else if(bId==15){ /* trodden stone: dust in patches, dark wet stains, earth in the hollows */ float a=bns(bp.xz*.21), b=bns(bp.xz*.83+7.), c=bns(bp.xz*3.7); bc*=.48+.38*a+.26*b+.12*c; bc=mix(bc,vec3(.2,.16,.112)*(.7+.6*c),smoothstep(.42,.72,b*.6+c*.4)*.65); bc*=1.-.42*smoothstep(.58,.8,bns(bp.xz*1.3+31.)); }
    else if(bId<9){ bc*=.82+.36*m3; bc*=.9+.2*m2; } else bc*=.9+.2*m2; }
  else { bc=bPlain[bId-${LAYERS}].rgb; if(bId==${GLASS}){ vec2 g=abs(fract(vBu*vec2(4.,6.))-.5); float f=max(g.x,g.y), w=fwidth(vBu.x)*4.; bc=mix(bc,vec3(.09,.045,.022),smoothstep(.4-w,.42+w,f)); bn.z=mix(.12,.7,step(.41,f)); } if(bId>${CRAG}&&bId<${CRAG}+3){ /* dust thrown up by rain at the foot, runs of rust and soot from the roof, patches where the coat has gone */ float al=dot(bp.xz,vec2(.7,.71)), p1=bns(vec2(al*.55,bp.y*.7)+vK.z*31.), p2=bns(vec2(al*2.3,bp.y*2.9)+vK.z*11.); bc*=.8+.34*p1; bc=mix(bc,vec3(.25,.19,.125),smoothstep(1.3,.0,vW.x-p2*.9)*.72); bc*=1.-.42*smoothstep(.48,.8,bns(vec2(al*3.4,bp.y*.14+vK.z*7.)))*smoothstep(2.6,.1,vW.y); bc=mix(bc,vec3(.29,.225,.15)*(.75+.5*p2),smoothstep(.6,.68,p1*.6+p2*.4)*.85); }
    if(bId==${CRAG}){ /* beds that lie aslant, each broken across at its own places, rusty and pale stains */ float al=dot(bp.xz,vec2(.86,.51)), ac=dot(bp.xz,vec2(-.51,.86)), hi=(bp.y+al*.34+ac*.12+bns(bp.xz*.37+bp.y*.2)*.8)*1.35, near=smoothstep(130.,20.,cd), row=floor(hi), r=fract(sin(row*78.23)*43758.5), j=al*(.35+.5*r)+ac*.45+r*9.+bns(vec2(hi*1.7,al*.6))*.5, one=fract(sin(floor(j)*12.99+row*37.7)*43758.5), e=min(fract(hi),1.-fract(hi))/1.35, f=min(fract(j),1.-fract(j))*1.6, w=.012+fwidth(hi); bc*=.62+.5*one+.36*bns(vec2(hi*7.,al*.7+ac*.5))*near-.1; bc*=1.+near*(.5*bns(vBu*5.1)+.5*bns(vBu*vec2(13.,17.))-.5); bc*=1.-near*(.62*r*smoothstep(w+.07*r,.0,e)+.3*smoothstep(w+.05,.0,f)*step(.5,one))*(.4+.9*bns(bp.xz*1.9+bp.y*2.3)); bc=mix(bc,bc*vec3(1.45,1.02,.7),smoothstep(.55,.8,bns(bp.xz*.19+bp.y*.23))*.55); }
    if(bId==${CRAG}&&vK.w<.5){ /* weathered stone of the slope round it, warm and calmer */ bc=mix(bc,vec3(.118,.094,.069),.4)*vec3(3.,2.85,2.6); }
    if((bId==${CRAG}||bId==${ROCK})&&cd<40.){ /* somebody climbs on it: the grain of the earth's photo, finer and drawn out along the beds */ float f=smoothstep(40.,12.,cd); vec2 s=vec2(.85,.95), u=vec2(vBu.x,-vBu.y+vBu.x*.3)*s, gx=vec2(bGx.x,-bGx.y+bGx.x*.3)*s, gy=vec2(bGy.x,-bGy.y+bGy.x*.3)*s; bc*=mix(vec3(1.),clamp(textureGrad(tBc,vec3(u,4),gx,gy).rgb/bMean[4],.35,1.9),f*.85); bn.xy=mix(vec2(.5),textureGrad(tBn,vec3(u,4),gx,gy).xy,f); }
    if(bId==${ROCK}||bId==${CRAG}) bc*=(bId==${ROCK}&&vK.y<.62?vec3(1.5,1.63,1.9):vec3(1.))*(.7+.6*bns(vBu*.9+vK.z))*(.8+.4*bns(vBu*vec2(3.1,4.3)))*(.9+.2*bns(vBu*11.)); else if(bId==${HEDGE}) bc*=.45+1.5*bns(vBu*vec2(7.,8.)+vK.z*9.)*(.35+bns(vBu*21.)); else if(bId==${OCHRE}){ /* limewash: sun-bleached patches, runs of soot from the bricks above, dust at its foot, flakes gone to the grey plaster */ float al=dot(bp.xz,vec2(.7,.71)), p1=bns(vec2(al*.37,bp.y*.6)), p2=bns(vec2(al*1.9,bp.y*2.3)+5.), p3=bns(vec2(al*7.,bp.y*8.)); bc*=.78+.26*p1+.12*p2; bc=mix(bc,vec3(dot(bc,vec3(.35,.55,.1)))*vec3(1.12,1.,.78),smoothstep(.45,.8,p2*.5+p1*.5)*.4); bc*=1.-.38*smoothstep(.45,.85,bns(vec2(al*2.9,bp.y*.21))*.75+bns(vec2(al*9.,bp.y*.4))*.25)*smoothstep(1.2,.0,vW.y); bc=mix(bc,vec3(.33,.27,.19),smoothstep(1.55,.9,vW.x+p2*.35)*.5); bc=mix(bc,vec3(.37,.31,.23)*(.75+.5*p3),smoothstep(.7,.712,p2*.4+p3*.3+p1*.3)*.85); }
    else if(bId==${OFFICE}||bId==${OFFICE + 1}){ ${WINDOW} } else if(bId>=${SPORT}){ ${sport(SPORT)} } else if(bId>=${CUT}&&bId<${CUT}+3){ ${STONES} } else if(bId>=${NEW}&&bId<${NEW}+12){ ${CLAD} } else if(bId>=${AZURE}&&bId<${AZURE}+5){ ${LIT} } else if(bId==${CUT - 1}) bc*=.55+.5*bns(vBu*vec2(43.,37.))+.25*bns(vBu*9.)+.2*bns(bp.xz*.4); else if(bId>=${RED}){ bc*=.8+.4*bns(vBu*vec2(1.7,.35)+vK.z); if(bId<${RED + 2}||bId==${BLUSH}){ /* seams of the sheets */ float g=abs(fract(vBu.x/.62)-.5), w=fwidth(vBu.x)/.62; bc*=1.-.45*smoothstep(.44-w,.47+w,g)*clamp(.12/max(w,.01),0.,1.); } } }
  { /* the wear of a city (core/wear.ts): none in dark openings and on water, little on rock and on the skins that bring their own */ gWearK=vec4(-1.,vW.y<8.5?vW.y:-1.,bId==${LAYERS}||bId==${CRAG - 1}||bId==${NEW}+3?0.:bId==${ROCK}||bId==${OCHRE}||(bId>=${CRAG}&&bId<${CRAG}+3)||(bId>=${AZURE}&&bId<${AZURE}+4)?.3:bId==15?.45:1.,bId==${GLASS}||bId==${OFFICE}||bId==${OFFICE + 1}||(bId>=${AZURE}+4&&bId<${NEW}+3)?1.:0.); }
  diffuseColor.rgb=bc;`;
export function brickMaterial(s: Shared, r: Range): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.name = 'brick';
  m.userData.snow = true;
  m.onBeforeCompile = (c) => {
    c.uniforms.gNight ??= { value: 0 };
    Object.assign(c.uniforms, {
      zLo: r.lo,
      zHi: r.hi,
      tBc: { value: s.col },
      tBn: { value: s.nor },
      bMean: s.mean,
      bSize: { value: SIZE },
      bPlain: { value: PLAIN.map((p) => new THREE.Vector4(...p)) },
    });
    const put = (k: 'vertexShader' | 'fragmentShader', a: string, b: string) => {
      if (!c[k].includes(a)) console.error('brick shader: missing', a);
      c[k] = c[k].replace(a, () => b);
    };
    put(
      'vertexShader',
      '#include <common>',
      '#include <common>\nattribute vec4 k; attribute vec2 w, bu; varying vec4 vK; varying vec2 vW,vBu; varying vec3 vBp;',
    );
    put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n vK=k; vW=w; vBu=bu; vBp=(modelMatrix*vec4(position,1.)).xyz;');
    put(
      'fragmentShader',
      '#include <common>',
      `#include <common>\nvarying vec4 vK; varying vec2 vW,vBu; varying vec3 vBp; uniform float zLo,zHi,gNight,bSize[${LAYERS}]; uniform mediump sampler2DArray tBc,tBn; uniform vec3 bMean[${LAYERS}]; uniform vec4 bPlain[${PLAIN.length}]; int bId; vec3 bLit=vec3(0.); vec4 bn; vec2 bGx,bGy;\n${noise('bns')}\n${SPORT_LINES}`,
    );
    put('fragmentShader', '#include <map_fragment>', PAINT);
    put(
      'fragmentShader',
      '#include <roughnessmap_fragment>',
      `float roughnessFactor=bId<${LAYERS}||bId==${GLASS}||bId==${OFFICE}||bId==${OFFICE + 1}?clamp(bn.z,.08,1.):bPlain[bId-${LAYERS}].a;`,
    );
    /* curtain walls throw the sky back */ put('fragmentShader', '#include <metalnessmap_fragment>', `float metalnessFactor=bId>=${NEW}&&bId<${NEW}+3?.62:bId==${NEW}+11?.5:bId==${NEW}+5?.8:0.; if(bId>=${NEW}&&bId<${NEW}+3) diffuseColor.rgb=diffuseColor.rgb*1.5+vec3(.05);`);
    put(
      'fragmentShader',
      '#include <normal_fragment_maps>',
      /* glsl */ `#include <normal_fragment_maps>\n if((bId<${LAYERS}||(bId==${CRAG}||bId==${ROCK})&&cd<40.)&&cd<90.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition),q1p=cross(q1,normal),q0p=cross(normal,q0),T=q1p*bGx.x+q0p*bGy.x,B=q1p*bGx.y+q0p*bGy.y; float dt=max(dot(T,T),dot(B,B)),sc=dt==0.?0.:inversesqrt(dt); vec2 nn=(bn.xy*2.-1.)*vec2(1.,-1.)*smoothstep(90.,45.,cd); normal=normalize(T*(nn.x*sc)+B*(nn.y*sc)+normal*sqrt(max(.1,1.-dot(nn,nn)))); }`,
    );
    /* lamps at the foot of the walls, and rooms with the light on */ put(
      'fragmentShader',
      '#include <emissivemap_fragment>',
      `totalEmissiveRadiance+=bLit*gNight*.5; if(bId>=${AZURE}&&bId<${AZURE}+5&&gNight>.01){ if(bId==${AZURE}+4){ vec2 c=floor(vBu); float on=step(.56,bns(c*vec2(5.31,9.17)+2.7)); totalEmissiveRadiance+=vec3(1.,.66,.34)*gNight*on*(.25+.75*smoothstep(.0,.03,bc.r-.05))*.5; } else totalEmissiveRadiance+=bc*vec3(1.,.87,.68)*gNight*(.05+.2*exp(-max(vW.x,0.)*.16)); } ${GLOW}
 if(bId==${CRAG}&&vK.w<.5) totalEmissiveRadiance+=bc*vec3(.6,.75,1.)*gNight*.03*vK.y; /* light of the sky on the face, or nobody finds the next hold */`,
    );
    put(
      'fragmentShader',
      '#include <aomap_fragment>',
      `{ float ao=vK.y*(bId<${LAYERS}?bn.w:1.); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=.55+.45*ao; }`,
    );
  };
  m.customProgramCacheKey = () => 'brick';
  return m;
}
