import { MirroredRepeatWrapping, RepeatWrapping, Texture } from 'three';
/** The scanned rock of the dams: slope sideways and upwards, shade of the hollows. The ground of the lakes has it in the place of the gullies (tG). */
export const relief = new Texture();
relief.wrapS = RepeatWrapping;
relief.wrapT = MirroredRepeatWrapping;
relief.anisotropy = 8;
/** What only the ground of Band-e Amir has: debris below the cliffs, walls of cream lime, pools of milky water. Part of the ground shader in terrain.ts, which names the values it uses: al is the colour, dd the tilt. */
export const LAKE_GROUND = /* glsl */ `
float dc=max(gCrust,lk*open_*(1.-rock)*smoothstep(500.,560.,vWp.y+n2*30.)); if(dc>.01){ /* debris below the cliffs: marl with tongues of rust and pale chutes, all painted into the picture from above by amir_shape.py; close by low cushions of thorn */
  vec3 deb=mac*mix(1.,.25+.75*lum/.27,1.-smoothstep(150.,500.,dist))*(.92+.16*n1); if(dist<400.) deb*=mix(1.,.80,smoothstep(.56,.78,ns(vWp.xz*2.3)*.6+n3*.4)*(1.-smoothstep(80.,400.,dist))); al=mix(al,deb,dc*.95); }
{ /* the walls: scanned rock in two sizes, cream and tan lime round the lakes, red sandstone and marl high up; dark stains run down */ float ck=lk*smoothstep(.40,.66,slope), red=smoothstep(520.,575.,vWp.y+n2*30.), hk=lk*rock*(1.-ck)*(1.-f1); if(hk>.01) al=mix(al,mix(vec3(.140,.112,.074),vec3(.180,.132,.084),n2)*mix(vec3(1.),vec3(1.25,.92,.78),red)*(.75+.25*lum/.27)*(.84+.32*n1),hk*.92); /* and stony slopes that are no cliff */
  if(ck>.01){ float al_=abs(tn.x)>abs(tn.z)?vWp.z:vWp.x, bd=ns(vec2(vWp.y*mix(.16,.085,red)+n2*1.5,31.)), cr=1.-smoothstep(.03,.2,abs(ns(vec2(al_*.034+n2,vWp.y*.012+25.))-.5));
    vec3 wl=mix(mix(mix(vec3(.54,.435,.30),vec3(.66,.565,.42),n2),vec3(.42,.36,.27),smoothstep(.45,.75,n1)),mix(vec3(.37,.225,.145),vec3(.48,.320,.215),n2),red); wl=mix(wl,mix(vec3(.38,.27,.17),vec3(.31,.175,.112),red),smoothstep(.45,.72,bd)*mix(.55,1.,red));
    vec2 ra=abs(tn.x)>abs(tn.z)?vec2(0.,1.):vec2(1.,0.), sz=mix(.42,.19,red)/vec2(32.75,6.61), rq=vec2(al_+n2*6.+vWp.y*(1.6+n1*.4),vWp.y+n2*4.)*sz /* leaning, so that nobody sees where the picture is mirrored */, rx=vec2(dot(wx.xz,ra)+wx.y*1.8,wx.y)*sz, ry=vec2(dot(wy.xz,ra)+wy.y*1.8,wy.y)*sz; float rnr=1.-smoothstep(60.,420.,dist); vec3 k1=textureGrad(tG,rq,rx,ry).xyz, k0=rnr>0.?textureGrad(tG,rq*4.3+.37,rx*4.3,ry*4.3).xyz:vec3(.5); vec2 ks=(k1.xy-.5)*4.6+(k0.xy-.5)*3.*rnr;
    wl*=(.28+1.0*k1.z)*mix(1.,.4+.85*k0.z,.75*rnr)*(1.-.30*cr)*1.05; dd-=vec3(ra.x*ks.x,ra.y*ks.x,ks.y)*ck*(1.-smoothstep(2500.,5000.,dist)); al=mix(al,wl,ck*.94); } }
{ /* reeds, sedge and dry grass in place of one even green */ float mw=lk*f1*smoothstep(1.02,1.25,al.g/max(al.r,1e-3)); if(mw>.01){ float a1=n2*.35+n1*.35+ns(vWp.xz*.47)*.3; vec3 gr=mix(vec3(.040,.052,.017),vec3(.105,.112,.034),smoothstep(.32,.62,a1)); gr=mix(gr,vec3(.175,.135,.070),smoothstep(.50,.72,n1*.6+(1.-n2)*.4)*.7); gr=mix(gr,vec3(.30,.245,.160),smoothstep(.60,.72,a1)*.8); al=mix(al,gr*(.7+.6*n3),mw*.85); } }
if(gFilm>.01){ /* pools of milky turquoise with white rims of lime */ float pw=smoothstep(.58,.86,gFilm+(n3-.5)*.2); vec3 fl=mix(mix(vec3(.37,.30,.18),vec3(.62,.555,.43),smoothstep(.12,.42,gFilm)),mix(mix(vec3(.25,.26,.185),vec3(.31,.34,.26),smoothstep(6.,90.,dist)),vec3(.19,.265,.215),smoothstep(.8,1.,gFilm)),pw); fl*=.90+.20*ns(vWp.xz*.6); al=mix(al,fl,min(1.,gFilm*1.6)*.9); }
`;
