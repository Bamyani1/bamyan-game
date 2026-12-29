/** The paint and glass of a car: a coat of colour with fine metal flakes, and clear varnish over it that mirrors the sky, the ranges round the valley and the ground. All vehicles share one drawing program, so this is a part of it and knows a well-kept car by `kept` (model.ts). The others get less of it, without flakes and only close by. */
export const PAINT = {
  pars: /* glsl */ `
float gFine=0., gRaw=1., gCoat=0., gAO=1.; /* 0 to 1, how clean the varnish is */ vec3 gGloss=vec3(0.);
#ifdef USE_ENVMAP
vec4 mirrored(vec3 n, vec3 v, vec3 at, float fine){
  float ndv=saturate(dot(n,v)), fr=.055+.945*pow(1.-ndv,5.);
  vec3 r=transformDirectionByInverseViewMatrix(reflect(-v,n),viewMatrix);
  vec3 c=textureLod(envMap,envMapRotation*r,roughnessToMip(.06)).rgb*envMapIntensity;
  float az=atan(r.x,r.z), hill=.1+.05*sin(az*3.+.7)+.03*sin(az*7.+2.1)+.014*sin(az*19.)+.007*sin(az*43.+1.);
  if(r.y>0.){ vec3 rock=c*mix(vec3(.5,.42,.36),vec3(.72,.72,.74),smoothstep(0.,hill,r.y)); c=mix(c,rock,smoothstep(hill+.008,hill-.008,r.y)); }
  else { float up=max(vL.y,.03), far=min(up/max(-r.y,.01),400.); vec2 g=at.xz+r.xz*far; float d=length(r.xz)*far;
    float pat=fine>.5?vn(vec3(g*.35,1.))*.6+vn(vec3(g*1.7,4.))*.4:.5; c*=mix(.62+.76*pat,1.,smoothstep(8.,40.,far))*mix(.16,1.,smoothstep(.05,1.3,d)); } /* its own shadow close by, then the ground that runs past */
  return vec4(c,fr);
}
#endif
void RE_Direct_Car(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight o){
  RE_Direct_Physical(l,p,n,v,cn,m,o);
  if(gCoat>0.){ vec3 vN=normalize(vNormal)*(gl_FrontFacing?1.:-1.), h=normalize(l.direction+v); float nh=saturate(dot(vN,h)), on=step(0.,dot(vN,l.direction));
    gGloss+=l.color*on*gCoat*(pow(nh,2400.)*5.+pow(nh,140.)*(vM.z<.5?.012:.06));
    if(gFine>.5&&vM.z>.5&&vM.z<1.5){ float px=max(length(dFdx(vL)),length(dFdy(vL)))*620.; if(px<1.4){ vec3 c=floor(vL*620.); vec3 f=fract(sin(vec3(dot(c,vec3(12.99,78.23,37.72)),dot(c,vec3(39.35,11.14,83.16)),dot(c,vec3(73.16,52.24,9.15))))*43758.55)-.5; gGloss+=l.color*(m.diffuseColor+.06)*on*gCoat*pow(saturate(dot(normalize(vN+f*.75),h)),26.)*.028*smoothstep(1.4,.4,px); } }
  }
}
#undef RE_Direct
#define RE_Direct RE_Direct_Car`,
  /** how much of the varnish or glass is clean; before the light is worked out */
  set: /* glsl */ `
gFine=kept; if(gl_FrontFacing&&vM.z<6.5&&vM.z>LEAST&&(vM.z<4.5||vM.z>5.5)||kept>.5&&vM.z>7.5&&vM.z<8.5&&vM.w>.9){ gCoat=1.-max(max(vDust,vB.w),max(vMud,vSnow)); if(kept<.5) gCoat*=(vM.z>.5&&vM.z<1.5?.8*smoothstep(.62,.25,gRaw):.7)*smoothstep(55.,35.,vViewPosition.z); /* an ordinary car: how rough its paint is says how much varnish is left */ }`,
  /** colour of the coat below: darker and deeper where the panel turns away */
  coat: /* glsl */ `
if(kept>.5&&vM.z>.5&&vM.z<1.5){ float nv=abs(dot(normalize(vNormal),normalize(vViewPosition))); bc=max(mix(vec3(dot(bc,vec3(.3,.59,.11))),bc,1.4),0.)*mix(.34,.92,smoothstep(0.,.92,nv)); }`,
  /** last: the mirror image over everything */
  over: /* glsl */ `
if(gAO<1.){ reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO; outgoingLight=reflectedLight.directDiffuse*mix(.5,1.,gAO)+reflectedLight.indirectDiffuse+reflectedLight.directSpecular+reflectedLight.indirectSpecular+totalEmissiveRadiance; }
#ifdef USE_ENVMAP
if(gCoat>0.){ vec4 mi=mirrored(normalize(vNormal),normalize(vViewPosition),cameraPosition+(vec4(geometryPosition,0.)*viewMatrix).xyz,kept); mi.rgb*=mix(vec3(.085,.064,.046),vec3(1.),gF*(.55+.45*gF))*gSkyK; mi.w*=gCoat*smoothstep(.0,.55,gAO);
  #ifdef GLASS
  float a1=1.-(1.-diffuseColor.a)*(1.-mi.w); outgoingLight=(outgoingLight*diffuseColor.a*(1.-mi.w)+mi.rgb*mi.w+gGloss)/max(a1,.01); diffuseColor.a=a1;
  #else
  outgoingLight=outgoingLight*(1.-mi.w)+mi.rgb*mi.w+gGloss;
  #endif
}
#endif`,
};
