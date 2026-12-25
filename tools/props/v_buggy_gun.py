"""Weapon mount for the roll cage of the buggy: M2 machine gun from 63062e60.glb and Mk 19 grenade launcher from 9965461e.glb (docs/credits/v3_vehicles.json); post, yoke, ammunition box, belt and sight are made here.
Then: finish.mjs build/buggy_gun.glb buggy_gun.glb '{"tex":{"gun":{"col":"gun_col.png","arm":"gun_arm.png","white":1}},"max":2048}'
Points are in game space: x left, y up, z forward. Origin: on the axis it turns about, at the height of the roof rails."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np
reset()
P=lambda x,y,z:(x,-z,y)
TY=.40                                                      # height of the axis it nods about
MX,GX=-.155,.145                                            # the two guns, right and left of the column
st=mat("steel",(.055,.055,.052),.5,.75);ol=mat("olive",(.105,.115,.07),.62,.15);bk=mat("black",(.018,.018,.018),.75);br=mat("brass",(.55,.36,.12),.32,.9);cu=mat("copper",(.36,.15,.07),.38,.9);gl=mat("lens",(.02,.03,.05),.06,.2)
S={k:[] for k in("base","head","cradle","barrel")}
def add(k,o,a=40): smooth(o,a);S[k].append(o);return o
def bx(k,c,s,m,bev=.005,rot=(0,0,0)): return add(k,box("b",P(*c),(s[0],s[2],s[1]),m,bev,2,rot))
def cy(k,a,b,r,m,n=20,r2=None): return add(k,cyl("c",P(*a),P(*b),r,m,n,r2))
def tb(k,pts,r,m,n=8): return add(k,tube("t",[P(*p) for p in pts],r,m,n),60)
# ---- on the cage: two cross bars, plate, slewing ring, cable down the hoop
for z in (.12,-.12):
    cy("base",(-.50,-.015,z),(.50,-.015,z),.019,st,12)
    for s in (1,-1): bx("base",(.50*s,-.02,z),(.05,.062,.07),st,.008)
bx("base",(0,.012,0),(.40,.014,.34),st);cy("base",(0,.018,0),(0,.05,0),.155,st,32);cy("base",(0,.05,0),(0,.062,0),.165,bk,32)
for i in range(10): a=i*math.pi/5;cy("base",(.14*math.sin(a),.05,.14*math.cos(a)),(.14*math.sin(a),.070,.14*math.cos(a)),.009,st,6)
bx("base",(-.19,.055,-.10),(.10,.085,.13),ol,.01);cy("base",(-.19,.055,-.165),(-.19,.055,-.215),.018,bk,12)
tb("base",[(-.19,.055,-.215),(-.27,.03,-.25),(-.40,.02,-.255),(-.505,-.03,-.27),(-.545,-.20,-.275),(-.585,-.42,-.30),(-.612,-.56,-.31)],.009,bk)
for y,x,z in ((-.12,-.532,-.275),(-.36,-.576,-.295)): bx("base",(x,y,z),(.03,.012,.04),bk,.002)
# ---- turns: turntable, column with its motors
cy("head",(0,.064,0),(0,.092,0),.150,ol,32);bx("head",(-.02,.21,-.01),(.105,.26,.17),ol,.014);bx("head",(-.02,.105,-.01),(.20,.03,.24),ol,.008)
for s in (1,-1): add("head",new("g",[P(-.02+s*.052,.115,-.09),P(-.02+s*.052,.115,.07),P(-.02+s*.052,.27,.06),P(-.02+s*.052,.27,-.08),P(-.02+s*.092,.115,-.01)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],ol))
bx("head",(-.02,TY,0),(.075,.15,.13),ol,.02);cy("head",(-.075,TY,0),(.035,TY,0),.062,st,24);cy("head",(-.02,.20,-.09),(-.02,.20,-.20),.042,bk,18);cy("head",(-.02,.20,-.20),(-.02,.20,-.212),.046,st,18)
for i in range(4): cy("head",(-.02,.20,-.115-.022*i),(-.02,.20,-.121-.022*i),.046,bk,18)
tb("head",[(.02,.10,-.09),(.03,.18,-.16),(.02,.32,-.13),(.0,TY-.05,-.06)],.007,bk)
# ---- nods: everything below is built round the axis, y = 0 there
cy("cradle",(-.205,0,0),(.24,0,0),.024,st,18)
def cart(k,c,d,L,r,cop):
    """a cartridge, base at c, along d"""
    a=Vector(c);d=Vector(d).normalized();p=lambda t:tuple(a+d*t)
    cy(k,p(0),p(L*.70),r,br,9);cy(k,p(L*.70),p(L*.76),r,br,9,r*.62);cy(k,p(L*.76),p(L),r*.6,cop,9,r*.12)
def load(f,keep):
    l=imp(W+"/raw/"+f)
    for o in list(l):
        if not keep(o): l.remove(o);bpy.data.objects.remove(o)
    return l
m2=load("63062e60.glb",lambda o:True)
im=m2[0].data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Base Color"].links[0].from_node.image;h,w_=im.size[1],im.size[0];px=np.empty(w_*h*4,"f");im.pixels.foreach_get(px);px=px.reshape(h,w_,4);q=lambda y0,y1,x0,x1:px[h-int(y1*h/1024):h-int(y0*h/1024),int(x0*w_/1024):int(x1*w_/1024)]
q(12,112,632,738)[...,:3]=np.median(q(114,118,632,738)[...,:3],axis=(0,1));im.pixels.foreach_set(px.ravel());im.update()   # the painted figure on the receiver is not for this game
xf(m2,Matrix.Translation(Vector((MX,-.13,-.244))))
for o in m2: (S["barrel"] if o.name.startswith(("Barrel_","Barrelhandle","Muzzle")) else S["cradle"]).append(o)
g=load("9965461e.glb",lambda o:not o.name.startswith("MK19 Base"))
mk=[o for o in g if o.name.startswith("MK19_0")][0];tip=[v.co for v in mk.data.vertices if v.co.y<-11];BZ=sum(p.z for p in tip)/len(tip);K=1.095/23.43
xf(g,Matrix.Translation(Vector((GX,0,0)))@Matrix.Scale(K,4)@Matrix.Translation(Vector((-sum(p.x for p in tip)/len(tip),0,-BZ))));S["cradle"]+=g
mz2=min((o.matrix_world@v.co).y for o in S["barrel"] for v in o.data.vertices);mz1=min(v.co.y for v in mk.data.vertices)
# trays and straps
bx("cradle",(MX,-.095,.0),(.070,.016,.40),ol);bx("cradle",(GX,-.115,-.02),(.10,.016,.36),ol)
for z in (.10,-.13):
    for s in (1,-1): bx("cradle",(MX+s*.050,-.045,z),(.008,.11,.035),ol,.002);
    bx("cradle",(-.02,-.10,z),(.24,.014,.035),ol,.003)
# box with the belt of the machine gun
bx("cradle",(-.352,-.105,-.01),(.155,.20,.33),ol,.012);bx("cradle",(-.352,.002,-.01),(.162,.014,.337),ol,.005);bx("cradle",(-.255,-.10,-.01),(.05,.02,.20),st,.003)
for z in (-.10,.08): bx("cradle",(-.431,-.10,z),(.006,.17,.02),st,.001)
bx("cradle",(-.435,-.02,-.01),(.012,.05,.045),st,.003)
N=9
for i in range(N):
    t=i/(N-1);a=math.pi*(1-t);cart("cradle",(-.272+.052*math.cos(a)+.006,.010+.050*math.sin(a)+.012*t,-.075),(0,0,1),.135,.0095,cu)
    if i<N-1: a2=math.pi*(1-(i+.5)/(N-1));bx("cradle",(-.266+.052*math.cos(a2),.010+.050*math.sin(a2)+.012*t,-.035),(.012,.010,.030),st,.002)
# sight: a camera between the guns, the picture goes to the driver
bx("cradle",(-.02,.125,.02),(.10,.085,.17),ol,.012);bx("cradle",(-.02,.172,.035),(.108,.008,.19),st,.002);bx("cradle",(-.02,.065,.0),(.05,.05,.07),st,.004)
cy("cradle",(-.045,.128,.10),(-.045,.128,.118),.026,bk,20);cy("cradle",(-.045,.128,.112),(-.045,.128,.119),.021,gl,20);cy("cradle",(.012,.128,.10),(.012,.128,.114),.015,bk,16);cy("cradle",(.012,.128,.108),(.012,.128,.115),.011,gl,16)
tb("cradle",[(-.02,.12,-.065),(-.02,.10,-.11),(-.02,.03,-.09),(-.02,.0,-.06)],.006,bk)
# ---- one sheet for all: remember the part of each face, unwrap together, bake, take apart again
KEY=list(S);objs=[]
for k in KEY:
    o=join(S[k],k);at=o.data.attributes.new("part","INT","FACE");at.data.foreach_set("value",[KEY.index(k)]*len(o.data.polygons));objs.append(o)
for o,k in zip(objs,KEY):
    if k in("cradle","barrel"): o.data.transform(Matrix.Translation((0,0,TY)))
for o in objs:
    if o.data.uv_layers: o.data.uv_layers[0].name="src"
    else: o.data.uv_layers.new(name="src")
a=join(objs,"all")
for l in list(a.data.uv_layers)[1:]: a.data.uv_layers.remove(l)
a.data.uv_layers[0].name="src";a.data.uv_layers.new(name="UVMap");a.data.uv_layers["UVMap"].active=True;a.data.uv_layers["UVMap"].active_render=True
for m in a.data.materials:
    nt=m.node_tree
    for n in list(nt.nodes):
        if n.type=="TEX_IMAGE": u=nt.nodes.new("ShaderNodeUVMap");u.uv_map="src";[nt.links.remove(l) for l in list(n.inputs[0].links)];nt.links.new(u.outputs[0],n.inputs[0])
sel([a]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0012);bpy.ops.object.mode_set(mode="OBJECT")
R=2048;cycles(24);s=bpy.context.scene;w=bpy.data.worlds.new("w");s.world=w;w.light_settings.distance=.25
def run(typ,pick=None):
    img=bpy.data.images.new("b",R,R,float_buffer=True,is_data=True);undo=[]
    for m in a.data.materials:
        nt=m.node_tree;t=nt.nodes.new("ShaderNodeTexImage");t.image=img;nt.nodes.active=t
        if pick:
            b=nt.nodes["Principled BSDF"];e=nt.nodes.new("ShaderNodeEmission");out=[n for n in nt.nodes if n.type=="OUTPUT_MATERIAL"][0]
            i=b.inputs[pick];v=i.default_value
            if i.is_linked: nt.links.new(i.links[0].from_socket,e.inputs[0])
            else: e.inputs[0].default_value=tuple(v) if pick=="Base Color" else (v,v,v,1)
            nt.links.new(e.outputs[0],out.inputs[0]);undo.append((nt,b,out))
    s.cycles.samples=24 if typ=="AO" else 4;sel([a]);bpy.ops.object.bake(type=typ,margin=5,use_clear=True);r=np.empty(R*R*4,"f");img.pixels.foreach_get(r)
    for nt,b,out in undo: nt.links.new(b.outputs[0],out.inputs[0])
    return r.reshape(R,R,4)
col=run("EMIT","Base Color")[...,:3];rough=run("EMIT","Roughness")[...,0];metal=run("EMIT","Metallic")[...,0];ao=run("AO")[...,0]
for m in a.data.materials:                                  # which way a point faces, for the dust
    nt=m.node_tree;b=nt.nodes["Principled BSDF"];q=nt.nodes.new("ShaderNodeNewGeometry");x=nt.nodes.new("ShaderNodeSeparateXYZ");z=nt.nodes.new("ShaderNodeTexNoise");z.inputs["Scale"].default_value=14;z.inputs["Detail"].default_value=7;c=nt.nodes.new("ShaderNodeMath");c.operation="MULTIPLY_ADD";c.inputs[1].default_value=.55;c.inputs[2].default_value=.12;d=nt.nodes.new("ShaderNodeMath");d.operation="MULTIPLY";d.use_clamp=True
    nt.links.new(q.outputs["Position"],z.inputs["Vector"]);nt.links.new(q.outputs["Normal"],x.inputs[0]);nt.links.new(x.outputs[2],c.inputs[0]);nt.links.new(c.outputs[0],d.inputs[0]);nt.links.new(z.outputs[0],d.inputs[1])
    [nt.links.remove(l) for l in list(b.inputs["Metallic"].links)];nt.links.new(d.outputs[0],b.inputs["Metallic"])
dust=np.clip(run("EMIT","Metallic")[...,0]*1.05,0,.45)[...,None]
col=col*(1-dust)+np.array((.36,.28,.19))*dust;col=col*(1-np.clip(1-ao,0,1)[...,None]*.55);rough=np.clip(rough*(1-dust[...,0])+.95*dust[...,0],.05,1);metal=metal*(1-dust[...,0])
def save(x,n,srgb):
    x=np.clip(x,0,1)
    if srgb: x=np.where(x<=.0031308,x*12.92,1.055*np.power(np.maximum(x,1e-6),1/2.4)-.055)
    save_png(f"{OUT}/{n}.png",x[::-1])
save(col,"gun_col",True);save(np.stack([ao,rough,metal],-1),"gun_arm",False)
one=mat("gun",(1,1,1),1,1);setm(a,one);a.data.uv_layers.remove(a.data.uv_layers["src"])
part=np.empty(len(a.data.polygons),"i");a.data.attributes["part"].data.foreach_get("value",part);res=[]
for i,k in enumerate(KEY):
    o=a.copy();o.data=a.data.copy();bpy.context.scene.collection.objects.link(o);bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[f for f in bm.faces if part[f.index]!=i],context="FACES");bm.to_mesh(o.data);bm.free();o.name=o.data.name=k;o.data.attributes.remove(o.data.attributes["part"]);res.append(o)
bpy.data.objects.remove(a);base,head,cradle,barrel=res
for o in (cradle,barrel): o.data.transform(Matrix.Translation((0,0,-TY)))
def hang(o,p,at): o.parent=p;o.location=P(*at)
hang(cradle,head,(0,TY,0));hang(barrel,cradle,(0,0,0));E=[]
for n,x in (("tip_m2",(MX,.0,-mz2)),("tip_mk19",(GX,0,-mz1)),("out_m2",(MX,-.085,-.03))):
    e=bpy.data.objects.new(n,None);bpy.context.scene.collection.objects.link(e);hang(e,cradle,x);E.append(e)
al=res+E;sel(al);bpy.ops.export_scene.gltf(filepath=OUT+"/buggy_gun.glb",use_selection=True,export_format="GLB",export_yup=True,export_apply=True,export_animations=False,export_materials="EXPORT",export_normals=True)
for o in res: print("PART",o.name,ntri(o),[round(x,2) for v in bb(o) for x in v])
for e in E: print("PART",e.name,[round(x,3) for x in e.location])
