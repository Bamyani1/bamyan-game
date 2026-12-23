import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
from v_van import rim_from_hiace,make_wheel
reset();ms=imp(W+"/raw/6699e40b.glb");body=[]
pt=mat("paint",(.72,.71,.67),.33);gl=mat("glass",(.035,.045,.045),.06,0,.5);rb=mat("rubber",(.018,.018,.018),.7);ch=mat("chrome",(.75,.75,.74),.2,1)
hl=mat("headlight",(.55,.57,.58),.12,.5);tl=mat("taillight",(.45,.012,.01),.2);ind=mat("indicator",(.8,.28,.03),.25);fb=mat("interior",(.15,.135,.12),.9);pl=mat("plate",(.75,.74,.68),.5);vd=mat("void",(.012,.012,.012),.95)
for o in ms:
    n=o.name
    if n.startswith("LLANTA") or n.startswith("TOYOTA") or "ESCAPE" in n: bpy.data.objects.remove(o);continue
    m=pt
    if "VIDRIOS" in n: m=gl
    elif "FAROLES" in n: m=hl
    elif "STOPS" in n or "LUZ_RETRO__" in n: m=tl
    elif "PLACA" in n: m=pl
    elif "ESPEJOS" in n or "ESCAPE" in n: m=ch
    elif "MASCARA" in n: m=rb
    elif "LUCES_RETRO" in n: m=ind
    elif "NEGRO" in n or "LIMPIA" in n or "CHAPAS" in n: m=rb
    elif "PISO" in n: m=vd
    elif "DORES" in n: m=tl
    o["src"]=n;setm(o,m);body.append(o)
S=4.2/2.96;xf(body,Matrix.Scale(S,4));lo,hi=bb(body);print(lo,hi)
cy=(lo.y+hi.y)/2;R=.292;fy,ry=-.96*S-cy,.71*S-cy;lift=.085
xf(body,Matrix.Translation((.01*S,-cy,lift)))
G=[o for o in body if o.data.materials[0].name=="glass"]
for o in body: weld(o,1e-3 if o in G else 2e-4,o in G)
budget([o for o in body if o not in G],24500,.55)
for o in body: smooth(o,34)
for o in G:
    m=o.modifiers.new("w","DECIMATE");m.decimate_type="DISSOLVE";m.angle_limit=math.radians(4);sel([o]);bpy.ops.object.modifier_apply(modifier="w")
    for p in o.data.polygons: p.use_smooth=False
lo,hi=bb(body);print("body",lo,hi)
# interior (the source has none): seats, dash, steering wheel, parcel shelf
z=.42
I=seat((.36,-.12,z+.06),.5,fb,.58,.5)+seat((-.36,-.12,z+.06),.5,fb,.58,.5)+seat((0,.80,z+.08),1.2,fb,.52,.46)
I+=[box("dash",(0,-.93,.80),(1.3,.34,.16),fb,.06,3),box("dash2",(0,-.86,.68),(1.26,.22,.2),fb,.04,2),box("bin",(.36,-.80,.865),(.36,.2,.07),fb,.03,2),box("shelf",(0,1.28,.80),(1.2,.4,.02),fb),box("floor",(0,.1,.30),(1.45,2.7,.03),vd),box("tun",(0,-.3,.4),(.2,1.0,.14),fb,.04)]
b=join(body+I,"body");uvatlas(b)
st=steering((.36,-.68,.86),.185,math.radians(-65),rb)
rim=rim_from_hiace();t=.71;V=[make_wheel(n,rim,(s*t,y,R),R,.178,.172,s) for n,s,y in(("wheel_fl",1,fy),("wheel_rl",1,ry),("wheel_fr",-1,fy),("wheel_rr",-1,ry))];bpy.data.objects.remove(rim)
bake_wear(b,"corolla",1024,.65)
export(OUT+"/corolla.glb",[b,st]+V)
