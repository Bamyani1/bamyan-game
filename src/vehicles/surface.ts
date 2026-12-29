/** What the parts of a well-kept car are made of, worked out from the place on the part instead of read from a picture, so it stays sharp with the nose at the glass: woven carbon, tyres, drilled brake discs, leather. Fades out before it would flicker. */
export const KINDS: Record<string, number> = { carbon: 8, tyre: 9, disc: 10, grille: 11, reflector: 12, gloss: 13 };
export const SURFACE = {
  pars: /* glsl */ `
float gH=0.; /* height of the relief, m */
vec3 gLN(){ return normalize(cross(dFdx(vL),dFdy(vL))); }
float gPx(){ return max(length(dFdx(vL)),length(dFdy(vL))); } /* size of a dot on the part, m */
vec3 relief(vec3 n, float h){ vec3 p=-vViewPosition, sx=dFdx(p), sy=dFdy(p), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }`,
  colour: /* glsl */ `
if(kept>.5&&kd>4.5&&kd!=6.&&kd!=7.){ float px=gPx();
  if(kd==8.){ vec3 an=abs(gLN()); vec2 q=(an.x>an.y&&an.x>an.z?vL.zy:an.y>an.z?vL.xz:vL.xy)*460.; vec2 c=floor(q), f=fract(q); float over=step(mod(c.x+c.y,4.),1.5), see=smoothstep(.6,.22,px*460.);
    float across=over>.5?f.x:f.y; bc=mix(vec3(.0125),mix(vec3(.008),vec3(.019),over)*(.7+.5*sin(across*3.1416)),see); gH=see*.0012*(over>.5?q.x:-q.y)/46.; }
  else if(kd==9.){ float r=length(vL.yz), a=atan(vL.y,vL.z), side=step(.55,abs(gLN().x)), R=vM.y>.2?vM.y:.36, t=(r/R-(R>.43?.74:.862)); /* the second number holds the outer radius: rubber is no metal */
    if(side>.5){ float see=smoothstep(.005,.0015,px), ring=smoothstep(.0045,.001,abs(abs(t)-.048)), u=a*13.369, on=step(.35,vh(vec3(floor(u),floor(a*.6366+2.),3.)))*step(abs(fract(a*.6366)-.5),.27);
      float mark=on*smoothstep(.36,.3,abs(fract(u)-.5))*smoothstep(.02,.017,abs(t)); bc=vec3(.017)*(1.+see*(.5*mark-.35*ring)); } /* two grooves and raised marks between them */
    else { float u=vL.x*22., k=a*34.+abs(vL.x)*34.; float cutx=smoothstep(.05,.09,abs(fract(k)-.5)), see=smoothstep(.006,.002,px); bc=vec3(.02)*mix(1.,.3+.7*cutx,see); gH=.0009*cutx*see; } }
  else if(kd==10.){ float r=length(vL.yz), a=atan(vL.y,vL.z), see=smoothstep(.004,.0012,px); float n=floor(r/.0135), o=fract(a*4.774648+n*.37)-.5; float d=length(vec2(o*r/4.774648,(fract(r/.0135)-.5)*.0135)); float hole=smoothstep(.0031,.0024,d)*see*step(.09,r); bc=mix(bc*(.82+.18*sin(r*2600.)*smoothstep(.0014,.0005,px)),vec3(.004),hole); gH=-.0008*hole; }
  else if(kd==11.){ float h=abs(gLN().x)>.75?vL.z:vL.x; vec2 q=vec2(h+vL.y*.62,h-vL.y*.62)*95.; vec2 w=abs(fract(q)-.5); float see=smoothstep(.011,.004,px), wire=smoothstep(.36,.42,max(w.x,w.y)); bc=mix(vec3(.012),mix(vec3(.0015),vec3(.03),wire),see); gH=.0005*wire*see; }
  else if(kd==12.){ float see=smoothstep(.004,.001,px), rib=sin(vL.x*900.); bc*=mix(.82,.7+.3*rib,see)*(.75+.25*smoothstep(-.6,.6,gLN().y)); gH=.0004*rib*see; } /* the bright bowl behind a ribbed glass */
  else if(kd==5.){ float see=smoothstep(.0016,.0004,px); gH=see*.00035*vn(vL*420.); bc*=mix(1.,.86+.28*vn(vL*420.),see); }
}`,
  normal: /* glsl */ `
if(gH!=0.) normal=relief(normal,gH);`,
};
