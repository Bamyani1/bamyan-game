import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
reset();ms=imp(W+"/raw/ca196284.glb")
xf(ms,Matrix.Rotation(math.pi/2,4,"Z")) # front -X -> -Y
S=4.95/205.08;xf(ms,Matrix.Scale(S,4));lo,hi=bb(ms);xf(ms,Matrix.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
pt=mat("paint",(.62,.60,.55),.33);gl=mat("glass",(.03,.04,.04),.06,0,.5);pl=mat("plastic",(.03,.03,.03),.6);ch=mat("chrome",(.55,.55,.54),.32,.9);vd=mat("void",(.018,.017,.016),.92);tr=mat("trim",(.16,.16,.155),.55,.0);fb=mat("interior",(.15,.135,.12),.9)
bed=mat("paint",(.62,.60,.55),.33)
body=[];wh={}
for o in ms:
    n=o.name
    if n.startswith("wheel_"):
        wh.setdefault(n[:8],[]).append(o);continue
    m0=o.data.materials[0].name
    M={"body":pt,"doorshut":pt,"body_secondary":tr,"body_secondary_0":pl,"plastic":pl,"chrome":ch,"chrome_0":ch,"krm_lgtbdy_chrome":ch,"glass":gl,"void":vd,"void_0":vd}.get(m0.split(".")[0])
    if "interior" in n: M=fb
    if M: setm(o,M)
    else:
        nm={"headlights":"headlight","headlights_glass":"lampglass","Material_539":"grille","Material_2255":"under","bottom":"under2"}[m0.split(".")[0]]
        if n.startswith("backlights"): nm="taillight" if "glass" not in n else "tailglass"
        k=bpy.data.materials.get(nm)
        if not k: k=o.data.materials[0].copy();k.name=nm
        setm(o,k)
    print(n,m0,o.data.materials[0].name,ntri(o)); body.append(o)
st=[]
for o in list(body):
    weld(o,2e-4)
    if o.name.startswith("interior"):
        body.remove(o)
        for q in split(o):
            lo,hi=bb(q);c=(lo+hi)/2;d=hi-lo
            (st if .28<c.x<.52 and .95<c.z<1.28 and max(d)<.36 and c.y<0 else body).append(q)
for o in body+st: smooth(o,34)
print("steering parts",len(st));sw=join(st,"steering_wheel");lo,hi=bb(sw);origin(sw,(lo+hi)/2);setm(sw,pl.copy());sw.data.materials[0].name="steer"
V=[]
for k,os_ in wh.items():
    c=bb(os_);c=(c[0]+c[1])/2
    for o in os_: weld(o,1e-4);smooth(o,40)
    w=join(os_,"wheel_"+("f" if c.y<0 else "r")+("l" if c.x>0 else "r"));origin(w,c);V.append(w)
flat=[o for o in body if o.data.materials[0].name in("paint","glass","plastic","chrome","void","trim","interior")];tex=[o for o in body if o not in flat]
lo,hi=bb([o for o in flat if o.data.materials[0].name=="glass"]);print("glass",lo,hi);lo,hi=bb([o for o in flat if o.data.materials[0].name=="interior"]);print("int",lo,hi)
b=join(flat,"flat");uvatlas(b)
bpy.context.view_layer.update();bake_wear(b,"hilux",1024,.95)
b=join([b]+tex,"body")
export(OUT+"/hilux.glb",[b,sw]+V)
