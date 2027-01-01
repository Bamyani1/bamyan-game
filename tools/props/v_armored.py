"""Armoured money truck of the Dark Army, from the CC BY model "MD '84 Armored" by Daniel Zhabotinsky (docs/credits/v3_vehicles.json), $PROPS_W/raw/26e809cc.glb.
Number plates and engine go. Ours: push bar, raised shutter over the windscreen, bolted plates, gun ports, hatch, lamp, shelves in the back. All on one baked sheet.
The rear doors are parts of their own (move_doorl, move_doorr; vehicles/moves.ts, channels 1 and 2).
PEEK=1: no baking. Then: finish.mjs build/armored.glb armored.glb '{"max":2048,"nmax":1024,"tex":{"*":{"col":"armored_col.png","arm":"armored_arm.png","nor":"armored_nor.png","white":1}},"skip":["glass"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np
from mathutils.bvhtree import BVHTree
PEEK=os.environ.get("PEEK");reset()
S=.01;M0=Matrix(((0,S,0,0),(-S,0,0,-.0343),(0,0,S,2.5788),(0,0,0,1)))
P={}
for o in imp(W+"/raw/26e809cc.glb"):
    o.data.transform(M0);n=o.name.split("_F700V")[0].split("_GEN")[0].split("_UCB")[0].split("_Number")[0];P.setdefault(n.split(".")[0],[]).append(o)
    for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
    o.data.uv_layers[0].name="src"
for k in ("Numberplate_Front","Numberplate_rear","Engine","wheelFR","wheelRR"):
    for o in P.pop(k): bpy.data.objects.remove(o)
# ---- what each face is made of: the name decides how the game draws it (vehicles/model.ts)
SRC={m.name.split(".")[0]:m for m in bpy.data.materials if m.users}
def image(m,key):
    b=m.node_tree.nodes["Principled BSDF"];l=b.inputs[key].links
    while l:
        n=l[0].from_node
        if n.type=="TEX_IMAGE": return n.image
        l=[q for i in n.inputs for q in i.links]
def pixels(i): a=np.empty(i.size[0]*i.size[1]*4,"f");i.pixels.foreach_get(a);return a.reshape(i.size[1],i.size[0],4)
TRIM=pixels(image(SRC["F700V_bottom"],"Base Color"))
def variant(src,name):
    k=src.name.split(".")[0]+"|"+name
    for m in bpy.data.materials:
        if m.get("k")==k: return m
    m=src.copy();m.name=name;m["k"]=k;m["kind"]=name;return m
def kinds(o,fn):
    """a material for each face by fn(middle, colour of the sheet there)"""
    uv=o.data.uv_layers[0].data;src=o.data.materials[0];H,W_=TRIM.shape[:2];ms=[];F=[]
    for p in o.data.polygons:
        u=sum((uv[l].uv for l in p.loop_indices),Vector((0,0)))/len(p.loop_indices);c=TRIM[int((u.y%1)*H)%H,int((u.x%1)*W_)%W_,:3];lamp=.67<u.x%1<1 and .33<u.y%1<.67
        n=fn(p.center,c if lamp else None);F.append(n)
    for n in sorted(set(F)): ms.append((n,variant(src,n)))
    o.data.materials.clear();ix={n:i for i,(n,m) in enumerate(ms)}
    for n,m in ms: o.data.materials.append(m)
    for p,n in zip(o.data.polygons,F): p.material_index=ix[n]
red=lambda c:c is not None and c[0]>.18 and c[1]<.35*c[0]
amber=lambda c:c is not None and c[0]>.18 and .3*c[0]<c[1]<.8*c[0] and c[2]<.5*c[1]
for k,L in P.items():
    for o in L:
        m=o.data.materials[0].name.split(".")[0]
        if m=="F700V_body": kinds(o,lambda c,q:"paint")
        elif m=="UCB_GLASS_CLEAN": setm(o,mat("glass",(.030,.036,.038),.05,0,.52))
        elif m=="GENERIC_LIGHT_GLASS": kinds(o,(lambda c,q:"headlight") if k=="headlights_Glass" else (lambda c,q:"reverse") if k=="Reverse_lights_Glass" else (lambda c,q:"taillight"))
        elif m=="GEN4DR_INTERIOR": kinds(o,lambda c,q:"interior")
        elif m=="F700V_bottom": kinds(o,(lambda c,q:"taillight" if red(q) else "indicator" if amber(q) and abs(c.x)>.7 and c.z<2 else "chassis") if k=="Taillights" else (lambda c,q:"indicator" if amber(q) and c.z<1.5 and c.y<-2.2 else "chassis"))
        else: kinds(o,lambda c,q:"rim" if m=="F700V_RIM" else "wheel")
# ---- ours
paint=mat("paint_",(1,1,1),.52,.1);paint["kind"]="paint";st=mat("steel",(.10,.098,.092),.55,.6);bk=mat("black",(.018,.018,.018),.7);rb=mat("rubber_",(.014,.014,.014),.85);dk=mat("plate",(.050,.049,.045),.6,.45);wd=mat("floorplate",(.085,.082,.075),.62,.35);lens=mat("lamp",(.62,.64,.64),.12,.2);lens["kind"]="chassis"
for m in (st,bk,rb,dk,wd): m["kind"]="chassis"
ADD=[];add=lambda o,a=35:(smooth(o,a),ADD.append(o),o)[2]
B=P["BODY"][0];T=BVHTree.FromPolygons([tuple(v.co) for v in B.data.vertices],[tuple(f.vertices) for f in B.data.polygons])
side=lambda y,z,s:(lambda h:abs(h.x) if h else 1.1)(T.ray_cast(Vector((s*3,y,z)),Vector((-s,0,0)))[0])
def bolt(p,d,r=.011): a=Vector(p);d=Vector(d);add(cyl("bolt",a-d*.004,a+d*.010,r,st,6))
def port(p,d):
    """a round gun port with its lid on a hinge"""
    a=Vector(p);d=Vector(d);add(cyl("port",a-d*.01,a+d*.022,.075,dk,20));add(cyl("lid",a+d*.022,a+d*.036,.050,st,18));up=Vector((0,0,1));add(cyl("pin",a+d*.030+up*.052-d.cross(up)*.03,a+d*.030+up*.052+d.cross(up)*.03,.008,st,8))
for s in (1,-1):
    for y0,y1,z0,z1,g in ((.70,1.68,1.27,2.38,1.19),(1.72,2.70,1.27,2.38,2.21),(-.44,.62,1.02,1.66,.34)):
        x=max(side(y,z,s) for y in (y0,(y0+y1)/2,y1) for z in (z0,(z0+z1)/2,z1));xb=side(y0,z0,s);xt=side(y0,z1,s);lean=math.atan2(xb-xt,z1-z0)
        o=box("arm",(0,(y0+y1)/2,0),(.014,y1-y0,z1-z0),paint,.005,1);xf([o],Matrix.Translation((s*((xb+xt)/2+.010),0,(z0+z1)/2))@Matrix.Rotation(-s*lean,4,"Y"));add(o,30)
        for y in np.linspace(y0+.05,y1-.05,4):
            for z in (z0+.05,z1-.05): bolt((s*(xb+(xt-xb)*(z-z0)/(z1-z0)+.017),y,z),(s,0,0))
        if z1>2: port((s*(xb+(xt-xb)*.5+.017),g,(z0+z1)/2),(s,0,0))
# push bar before the grille and the lamps
Y=-3.30
for s in (1,-1):
    add(tube("bar",[(s*.50,-3.10,.55),(s*.50,Y,.60),(s*.50,Y,1.48),(s*.47,Y+.05,1.58)],.032,bk,10));add(box("foot",(s*.50,-3.16,.60),(.07,.24,.16),dk,.008,1))
    add(tube("loop",[(s*.50,Y,.84),(s*.96,Y+.02,.84),(s*1.10,Y+.07,.92),(s*1.10,Y+.07,1.20),(s*.96,Y+.02,1.28),(s*.50,Y,1.28)],.024,bk,8))
for z in (.66,.95,1.24,1.48): add(cyl("rung",(-.50,Y,z),(.50,Y,z),.022,bk,10))
add(box("ram",(0,Y-.035,.66),(1.06,.04,.17),dk,.012,1))
# shutter over the windscreen, folded up, with a slit to look through
a0=math.radians(14)
def shut(c,s): o=box("shut",c,s,paint,.006,1);xf([o],Matrix.Translation((0,-1.53,2.505))@Matrix.Rotation(a0,4,"X"));add(o,30)
for z0,z1 in ((0,.16),(.23,.40)): shut((0,-(z0+z1)/2,0),(1.86,z1-z0,.014))
for x in (-.92,-.47,0,.47,.92): shut((x,-.195,.002),(.05,.10,.018))
for s in (1,-1):
    add(cyl("hinge",(s*.45,-1.53,2.512),(s*.85,-1.53,2.512),.014,st,8));add(tube("stay",[(s*.95,-1.60,2.30),(s*.93,-1.88,2.43)],.010,st,6))
# roof: hatch, vents, lamp on a post, rails, aerial
top=lambda x,y:T.ray_cast(Vector((x,y,4)),Vector((0,0,-1)))[0].z
add(lathe("hatch",[(0,.065),(.24,.060),(.285,.035),(.29,.0),(.33,-.01)],dk,28,"Z",(-.30,.15,top(-.3,.15))));add(tube("grab",[(-.42,.15,top(0,.1)+.055),(-.42,.15,top(0,.1)+.10),(-.18,.15,top(0,.1)+.10),(-.18,.15,top(0,.1)+.055)],.010,st,6))
for y in (1.15,2.15): add(box("vent",(0,y,top(0,y)+.035),(.52,.34,.09),dk,.012,2));add(box("ventl",(0,y,top(0,y)+.088),(.60,.42,.014),paint,.004,1))
for s in (1,-1):
    add(tube("rail",[(s*.92,-.9,top(.8,-.9)-.01),(s*.92,-.9,top(.8,0)+.075),(s*.92,2.6,top(.8,2)+.075),(s*.92,2.6,top(.8,2.5)-.01)],.014,st,6))
    for y in (.0,.9,1.8): add(cyl("leg",(s*.92,y,top(.8,y)-.01),(s*.92,y,top(.8,y)+.07),.010,st,6))
x,y=.52,-1.02;z=top(x,y);add(cyl("post",(x,y,z-.01),(x,y,z+.10),.018,st,8));add(lathe("spot",[(0,.10),(.05,.095),(.085,.05),(.092,0),(.086,-.006)],bk,20,"Y",(x,y-.03,z+.17)));add(cyl("spotl",(x,y-.036,z+.17),(x,y-.030,z+.17),.084,lens,20))
z=top(-.9,2.45);add(tube("aerial",[(-.98,2.45,z-.02),(-.98,2.44,z+.22),(-.97,2.34,z+.36),(-.95,2.05,z+.40),(-.93,1.2,z+.30),(-.92,.35,z+.09)],.006,bk,5));add(cyl("aerialf",(-.98,2.45,z-.02),(-.98,2.45,z+.06),.020,rb,8))
# the strong room: floor, wall behind the seats, two shelves with a lip on each side
fz=.985;add(box("floor",(0,1.17,fz),(2.10,3.30,.02),wd));add(box("bulk",(0,-.46,1.73),(2.06,.03,1.50),dk));add(box("bulkd",(0,-.438,1.62),(.62,.02,1.16),st,.01,1));add(cyl("wheel",(0,-.425,1.62),(0,-.39,1.62),.085,bk,16))
for y in np.linspace(-.2,2.6,8): add(box("rib",(0,y,fz+.012),(1.9,.02,.006),st))
for s in (1,-1):
    for z in (1.42,1.90):
        add(box("shelf",(s*.86,.80,z),(.36,2.2,.018),dk));add(box("lip",(s*.69,.80,z+.03),(.014,2.2,.06),st))
    for y in (-.28,.80,1.88): add(box("leg2",(s*.69,y,1.50),(.03,.03,1.02),st))
# rear doors: each with its glass, lining, bars, bolt and port
DOOR={}
for s,n in ((1,"left"),(-1,"right")):
    k=len(ADD);port((s*.355,2.884,1.66),(0,1,0))
    for z in (1.22,2.27): add(cyl("bolt2",(s*.06,2.905,z),(s*.62,2.905,z),.016,st,8));[add(box("eye",(s*x,2.895,z),(.05,.03,.06),dk,.006,1)) for x in (.14,.50)]
    for x in (.25,.355,.46): add(cyl("grid",(s*x,2.875,1.87),(s*x,2.875,2.18),.007,st,6))
    if s>0: add(cyl("lever",(.07,2.915,1.30),(.07,2.915,1.62),.014,st,8));add(box("lock",(.07,2.905,1.46),(.10,.045,.16),dk,.008,1))
    DOOR[n]=ADD[k:]+P.pop("reardoor_"+n)+P.pop("reardoor_inner_"+n)+P.pop("reardoor_%s_glass"%n);del ADD[k:]
# ---- joined: body, the two doors, wheel in his hands, two road wheels
def uvs(o):
    if not o.data.uv_layers: o.data.uv_layers.new(name="src")
def glue(l,n):
    for o in l: uvs(o)
    o=join(l,n);o.data.uv_layers[0].name="src"
    for q in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(q)
    return o
sw=glue(P.pop("Steering_wheel"),"steering_wheel");wf=glue(P.pop("wheelFL"),"wheel_fl");wr=glue(P.pop("wheelRL"),"wheel_rl")
dl,dr=(glue(DOOR[n],"move_door"+n[0]) for n in ("left","right"));dv=[v.co.copy() for v in P["Door_left"][0].data.vertices]
body=glue([o for l in P.values() for o in l]+ADD,"body");ALL=[body,dl,dr,sw,wf,wr]
for o in ALL: print("PART",o.name,ntri(o),[round(x,3) for v in bb(o) for x in v])
print("DOOR",sorted({(round(-v.y,2),round(v.z,2)) for v in dv}))
def solid(o): return [i for i,m in enumerate(o.data.materials) if m.name!="glass"]
# one sheet
for o in ALL: o.data.uv_layers.new(name="UVMap");o.data.uv_layers["UVMap"].active=True;o.data.uv_layers["src"].active_render=True
def centre(o,c): origin(o,c)
lo,hi=bb(sw);hub=(lo+hi)/2;xf([sw],Matrix.Translation(hub)@Matrix.Scale(1.3,4)@Matrix.Translation(-hub))  # a lorry has a big one
if not PEEK:
    sel(ALL);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0015);bpy.ops.object.mode_set(mode="OBJECT")
    R=2048;cycles(32);sc=bpy.context.scene;w=bpy.data.worlds.new("w");sc.world=w;w.light_settings.distance=.35
    bpy.ops.mesh.primitive_plane_add(size=14,location=(0,0,0));gp=bpy.context.object
    MS={m for o in ALL for m in o.data.materials}
    for m in MS:
        nt=m.node_tree
        for n in list(nt.nodes):
            if n.type=="TEX_IMAGE" and not n.inputs[0].is_linked: u=nt.nodes.new("ShaderNodeUVMap");u.uv_map="src";nt.links.new(u.outputs[0],n.inputs[0])
            if n.type=="NORMAL_MAP": n.uv_map="src"
        for n in list(nt.nodes):
            if n.type=="UVMAP": n.uv_map="src"
    for o in ALL: o.data.uv_layers["UVMap"].active=True
    def run(typ,pick=None,img=None):
        img=bpy.data.images.new("b",R,R,float_buffer=True,is_data=True);undo=[];img.generated_color=(0,0,0,0) if typ!="NORMAL" else (.5,.5,1,1)
        for m in MS:
            nt=m.node_tree;t=nt.nodes.new("ShaderNodeTexImage");t.image=img;nt.nodes.active=t
            if pick:
                b=nt.nodes["Principled BSDF"];e=nt.nodes.new("ShaderNodeEmission");out=[n for n in nt.nodes if n.type=="OUTPUT_MATERIAL"][0];i=b.inputs[pick];v=i.default_value
                if i.is_linked: nt.links.new(i.links[0].from_socket,e.inputs[0])
                else: e.inputs[0].default_value=tuple(v) if pick=="Base Color" else (v,v,v,1)
                nt.links.new(e.outputs[0],out.inputs[0]);undo.append((nt,b,out))
        sc.cycles.samples=32 if typ=="AO" else 4
        for k,o in enumerate(ALL):
            hide_=[q for q in ALL if q is not o and (o in (wf,wr) or typ!="AO")]
            for q in hide_: q.hide_render=True
            sel([o]);bpy.ops.object.bake(type=typ,margin=5,use_clear=k==0)
            for q in hide_: q.hide_render=False
        a=np.empty(R*R*4,"f");img.pixels.foreach_get(a)
        for nt,b,out in undo: nt.links.new(b.outputs[0],out.inputs[0])
        return a.reshape(R,R,4)
    ao=run("AO")[...,0];bpy.data.objects.remove(gp)
    col,rough,metal=run("EMIT","Base Color")[...,:3],run("EMIT","Roughness")[...,0],run("EMIT","Metallic")[...,0];nor=run("NORMAL")[...,:3]
    # which dots are paint: they become white, the game gives the colour
    for m in MS:
        b=m.node_tree.nodes["Principled BSDF"];i=b.inputs["Metallic"]
        for l in list(i.links): m.node_tree.links.remove(l)
        i.default_value=1. if m.get("kind")=="paint" else 0.
    isp=run("EMIT","Metallic")[...,0]>.5
    # the dashboard is nearly black in the source: in the shade of the shutter nothing of it would be seen
    for m in MS: m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value=1. if m.get("kind")=="interior" else 0.
    isi=run("EMIT","Metallic")[...,0]>.5;col[isi]=np.clip(col[isi]*2.1+.022,0,.5);ao=np.where(isi,ao*.5+.5,ao)
    col[isp]=1;rough=np.where(isp,.5,np.clip(rough,.25,1));metal=np.where(isp,.1,np.clip(metal,0,.85));shade=1-np.clip(1-ao,0,1)*.45;col=col*shade[...,None]
    def save(x,n,srgb=False):
        x=np.clip(x,0,1)
        if srgb: x=np.where(x<=.0031308,x*12.92,1.055*np.power(np.maximum(x,1e-6),1/2.4)-.055)
        save_png(f"{OUT}/{n}.png",x[::-1])
    save(col,"armored_col",True);save(np.stack([ao,rough,metal],-1),"armored_arm");save(nor,"armored_nor")
# the pictures of the source go, names stay
for o in ALL:
    K={}
    for i,m in enumerate(o.data.materials):
        n=m.get("kind",m.name);c={"paint":(.4,.4,.38),"chassis":(.05,.05,.05)}.get(n,(.1,.1,.1));o.data.materials[i]=m if n=="glass" else mat("out_"+n,c,.5)
    o.data.uv_layers.remove(o.data.uv_layers["src"])
for m in list(bpy.data.materials):
    if not m.users or not (m.name=="glass" or m.name.startswith("out_")): bpy.data.materials.remove(m)
for m in bpy.data.materials: m.name=m.name.replace("out_","")
g=lambda v:[float(v[0]),float(v[2]),-float(v[1])]
for o,s,ch in ((dl,1,1),(dr,-1,2)): o["use"]=g((s*.712,2.875,0))+[0.,1.,0.]+[-s*math.radians(125)]+[0.,0.,0.]+[float(ch)]
origin(sw,hub);V=[body,dl,dr,sw]
for k,l in ((wf,"f"),(wr,"r")):
    lo,hi=bb(k);c=(lo+hi)/2;origin(k,c);o=k.copy();o.name="wheel_"+l+"r";bpy.context.scene.collection.objects.link(o);o.rotation_mode="XYZ";o.location=(-c.x,c.y,c.z);o.rotation_euler=(0,0,math.pi);V+=[k,o]
export(OUT+"/armored.glb",V)
