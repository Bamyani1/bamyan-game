"""What people tie on the roof: loads for the racks of the estate (wagon0..) and the HiAce (hiace0..), and what the light truck carries (canter0..), in the car's own space, all on one picture.
Modelled finely, then baked onto light shapes. Our own bundles, bedding and cartons; tyre, sack, jerrycan, rug and gas bottle are the game's props, unpacked to $PROPS_W/pr by unpack.mjs.
Then: finish.mjs build/loads.glb loads.glb '{"max":2048,"q":80,"tex":{"load":{"col":"loads_col.png","nor":"loads_nor.png","arm":"loads_arm.png","white":true}}}'"""
import sys,os,math,random;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import noise,geometry
import numpy as np
reset();random.seed(4);PR=W+"/pr/";HI={};B=os.environ.get("RES","2048")
def cloth(name,c,c2=None,stripe=0,axis=0,fade=.35):
    """woven cloth: faded in patches; stripe: bands per metre in the second colour"""
    m=mat(name,c,.9)
    if m.get("done"): return m
    m["done"]=1;nt=m.node_tree;N=nt.nodes;L=nt.links;b=N["Principled BSDF"];g=N.new("ShaderNodeNewGeometry");n=N.new("ShaderNodeTexNoise");n.inputs["Scale"].default_value=3.;n.inputs["Detail"].default_value=6;L.new(g.outputs["Position"],n.inputs["Vector"])
    r=N.new("ShaderNodeMapRange");r.inputs[1].default_value=.35;r.inputs[2].default_value=.7;L.new(n.outputs["Fac"],r.inputs[0])
    mx=N.new("ShaderNodeMixRGB");mx.inputs[1].default_value=(*c,1);mx.inputs[2].default_value=(*[v+(.42-v)*fade for v in c],1);L.new(r.outputs[0],mx.inputs[0]);out=mx
    if c2:
        s=N.new("ShaderNodeSeparateXYZ");L.new(g.outputs["Position"],s.inputs[0]);w=N.new("ShaderNodeMath");w.operation="MULTIPLY";w.inputs[1].default_value=stripe;L.new(s.outputs[axis],w.inputs[0]);f=N.new("ShaderNodeMath");f.operation="FRACT";L.new(w.outputs[0],f.inputs[0]);t=N.new("ShaderNodeMath");t.operation="GREATER_THAN";t.inputs[1].default_value=.62;L.new(f.outputs[0],t.inputs[0])
        k=N.new("ShaderNodeMixRGB");k.inputs[2].default_value=(*c2,1);L.new(t.outputs[0],k.inputs[0]);L.new(out.outputs[0],k.inputs[1]);out=k
    L.new(out.outputs[0],b.inputs["Base Color"]);return m
ROPE=mat("rope",(.60,.53,.38),.9);BLUEROPE=mat("rope2",(.05,.16,.36),.8)
def rope(o,y=None,x=None,m=ROPE,r=.011):
    """a rope tight over o in the plane y or x"""
    k=1 if y is not None else 0;v=np.array([p.co[:] for p in o.data.vertices]);q=v[np.abs(v[:,k]-(y if k else x))<.03]
    if len(q)<8: return []
    a=0 if k else 1;P=q[:,[a,2]];H=P[geometry.convex_hull_2d([Vector(p) for p in P])];C=H.mean(0);H=C+(H-C)*(1+.008/np.linalg.norm(H-C,axis=1,keepdims=True))
    return [tube("rope",[((h[0],y,h[1]) if k else (x,h[0],h[1])) for h in H],r,m,6,True)]
def bundle(boxes,m,ys=(),xs=(),vox=.014,seed=0,soft=8,fold=.011,pinch=.022,ropes=ROPE,crease=.015):
    """a tarpaulin or sheet pulled over boxes ((x,y,z),(w,l,h)) and roped at ys and xs: folds run to the ropes"""
    o=join([box("b",c,s,m,min(s)*.12,2,rot=(0,0,random.uniform(-.06,.06))) for c,s in boxes],"bundle")
    for t,k in (("REMESH",dict(mode="VOXEL",voxel_size=vox)),("SMOOTH",dict(factor=.5,iterations=soft))):
        q=o.modifiers.new(t,t)
        for a,b in k.items(): setattr(q,a,b)
    sel([o]);bpy.context.view_layer.update()
    for q in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=q.name)
    me=o.data;me.materials.clear();me.materials.append(m);N=[v.normal.copy() for v in me.vertices];S=Vector((seed*7.3,seed*3.1,0))
    for v,n in zip(me.vertices,N):
        p=v.co;near=max([math.exp(-((p.y-y)/.055)**2) for y in ys]+[math.exp(-((p.x-x)/.055)**2) for x in xs]+[0]);wide=max([math.exp(-((p.y-y)/.22)**2) for y in ys]+[0])
        ac=p.x*1.3 if abs(n.z)>.6 else p.z*1.3+p.x*.4
        f=1-2*abs(noise.noise(Vector((ac*13,p.y*2.4,0))+S));g=noise.noise(p*4+S);h=1-2*abs(noise.noise(Vector((p.x*6,p.y*9,p.z*8))+S))
        c=0
        for q,w in ((5.5,1),(12,.7),(25,.4)): u=p*q+S+Vector((g,g*2,-g));c+=w*max(0,1-7*abs(noise.noise(u)))**1.5*max(0,.35+noise.noise(u*.31+S)*1.8)  # sharp creases, here and there
        d=crease*c+g*.020+fold*(f*(.35+.9*wide)+h*.55)-pinch*near;v.co=p+n*d;v.co.z=max(v.co.z,.002)
    smooth(o,180);r=[]
    for y in ys: r+=rope(o,y=y,m=ropes)
    for x in xs: r+=rope(o,x=x,m=ropes)
    return [o]+r
KEEP={}
def prop(n,at,rot=(0,0,0),s=1,tint=None):
    if n not in KEEP: KEEP[n]=[(o.data,bpy.data.objects.remove(o))[0] for o in imp(PR+n+".glb")]
    a=[bpy.data.objects.new(n,d.copy()) for d in KEEP[n]]
    for o in a: bpy.context.collection.objects.link(o)
    lo,hi=bb(a);c=(lo+hi)/2
    from mathutils import Euler
    xf(a,Matrix.Translation(Vector(at))@Euler(rot).to_matrix().to_4x4()@Matrix.Scale(s,4)@Matrix.Translation(-c));lo,hi=bb(a);xf(a,Matrix.Translation((0,0,at[2]-lo.z)))
    if tint:
        for o in a:
            for i,m in enumerate(o.data.materials): o.data.materials[i]=mat("tint_"+n+str(tint),tint,.55)
    return a
def carton(c,s,rz=0): return [box("carton",c,s,mat("carton",(.36,.25,.145),.9),.006,1,rot=(0,0,rz)),box("tape",(c[0],c[1],c[2]+.001),(s[0]*.16,s[1]+.003,s[2]+.002),mat("tape",(.42,.31,.17),.4),.004,1,rot=(0,0,rz))]
def case(c,s,col,rz=0): return [box("case",c,s,mat("case%s"%col[0],col,.55),.03,3,rot=(0,0,rz))]+[box("band",(c[0]+dx*s[0],c[1],c[2]),(.03,s[1]+.006,s[2]+.006),mat("strap",(.03,.028,.025),.7),.012,2,rot=(0,0,rz)) for dx in (-.28,.28)]
BLUE=cloth("tarpblue",(.015,.125,.27),fade=.2);GREEN=cloth("tarpgreen",(.045,.095,.055));GREY=cloth("tarpgrey",(.20,.19,.165));ORANGE=cloth("tarporange",(.45,.13,.03))
RED=cloth("bedred",(.36,.025,.035),(.50,.33,.09),9);PINK=cloth("bedpink",(.50,.12,.19),(.14,.22,.10),7,1);WINE=cloth("bedwine",(.17,.018,.05),fade=.15);TURQ=cloth("bedturq",(.03,.25,.26),(.55,.50,.40),11);CREAM=cloth("sheet",(.50,.44,.34));YEL=(.62,.36,.02)
# ---- estate: 1.0 x 1.7 m
HI["wagon0"]=bundle([((0,.52,.15),(.80,1.30,.28)),((-.10,.62,.33),(.50,.72,.22))],BLUE,(.12,.55,.98),(-.12,),seed=1)
HI["wagon1"]=prop("sack",(-.22,.22,0),(1.5708,0,1.5))+prop("sack",(.20,.30,0),(1.5708,0,1.7))+prop("sack",(-.02,.27,.36),(1.5708,0,1.55))+prop("carpet_rolled",(0,1.12,0),(0,0,.06))+prop("jerrycan",(.33,.82,0),(0,0,.3),.9,YEL)+prop("jerrycan",(-.30,.85,0),(0,0,-.2),.9,YEL)
HI["wagon2"]=bundle([((0,.50,.07),(.86,1.25,.12))],RED,(),(),seed=2,fold=.006)+bundle([((0,.52,.20),(.82,1.18,.13))],PINK,seed=3,fold=.007)+bundle([((.02,.45,.33),(.72,.95,.13))],TURQ,(.18,.72),seed=4,fold=.007,pinch=.03)+case((0,1.27,.13),(.66,.24,.25),(.055,.03,.022),.05)
HI["wagon3"]=prop("tyre",(-.05,.30,0),(1.5708,0,0),1.02)+carton((.18,.92,.16),(.44,.36,.32),.08)+carton((-.26,.90,.13),(.36,.40,.26),-.1)+bundle([((0,1.22,.13),(.80,.26,.24))],CREAM,(),(-.18,.18),seed=5,soft=8)+carton((.05,.92,.41),(.46,.34,.17),-.2)
# ---- HiAce: 1.4 x 3.2 m
def shift(L,d):
    for o in L: xf([o],Matrix.Translation(d))
    return L
HI["hiace0"]=shift(bundle([((0,1.45,.20),(1.20,2.75,.38)),((.08,1.7,.48),(.95,1.9,.34)),((-.1,.75,.42),(.8,.7,.2))],GREY,(.45,1.0,1.55,2.1,2.6),(-.25,.28),vox=.018,seed=6,fold=.016,ropes=BLUEROPE),(0,-1.15,0))
HI["hiace1"]=shift(bundle([((0,.70,.16),(1.15,1.05,.30)),((.1,.75,.36),(.8,.8,.2))],GREEN,(.40,.95),(0,),seed=7,fold=.014)+bundle([((-.30,1.62,.20),(.58,.62,.38))],PINK,(1.62,),(-.30,),seed=8,ropes=BLUEROPE,soft=16)+bundle([((.32,1.60,.17),(.58,.60,.33))],WINE,(1.60,),(.32,),seed=9,soft=16)+prop("sack",(-.35,2.25,0),(1.5708,0,1.5))+prop("sack",(.12,2.28,0),(1.5708,0,1.65))+prop("sack",(-.10,2.26,.36),(1.5708,0,1.6))+prop("jerrycan",(.52,2.12,0),(0,0,1.4),1,YEL)+prop("jerrycan",(.52,2.36,0),(0,0,1.7),1,YEL)+prop("carpet_rolled",(0,2.80,0),(0,0,-.05)),(0,-1.2,0))
HI["hiace2"]=shift(prop("tyre",(-.32,.42,0),(1.5708,0,0),1.05)+prop("tyre",(-.30,.44,.17),(1.5708,0,0),1.05)+case((.32,.35,.14),(.58,.40,.26),(.02,.035,.075),.1)+case((.34,.37,.38),(.52,.36,.20),(.14,.02,.02),-.15)+bundle([((0,1.55,.22),(1.15,1.35,.40)),((-.1,1.5,.46),(.8,.9,.2))],ORANGE,(1.1,1.55,2.0),(-.2,.25),seed=10,fold=.014)+bundle([((0,2.62,.08),(1.10,.62,.14))],TURQ,seed=11,fold=.007)+bundle([((0,2.62,.23),(1.04,.58,.15))],RED,(),(-.25,.25),seed=12,fold=.007,ropes=BLUEROPE),(0,-1.15,0))
# ---- light truck: potatoes to the top, or a tarpaulin over the hoops
HI["canter0"]=[];random.seed(9)
for i in range(3):
    for j in range(5): HI["canter0"]+=prop("sack",(-.70+i*.70+random.uniform(-.04,.04),-1.12+j*.98,.60+random.uniform(-.05,.05)),(1.5708,random.uniform(-.15,.15),(3.1416 if (i+j)%2 else 0)+random.uniform(-.15,.15)),1.36)
for i,j in ((0,1),(1,2),(0,3),(1,0),(1,4)): HI["canter0"]+=prop("sack",(-.38+i*.72,-1.0+j*.95,.98),(1.5708,0,random.uniform(-.4,.4)+j*1.5708),1.3)
HI["canter0"]+=bundle([((0,.91,.31),(2.08,4.9,.60))],cloth("canvas",(.27,.235,.16),fade=.25),vox=.06,seed=15,soft=4)
for o in HI["canter0"][:-1]:  # nothing of a sack beyond the planks
    I=o.matrix_world.inverted()
    for v in o.data.vertices: p=o.matrix_world@v.co;p.x=max(-.985,min(.985,p.x));p.y=max(-1.50,min(3.27,p.y));v.co=I@p
HI["canter1"]=bundle([((0,.91,.33),(2.24,5.10,.66))],cloth("canvas",(.27,.235,.16),fade=.25),(-1.0,0,.9,1.8,2.8),vox=.038,seed=14,soft=14,fold=.020,pinch=.03)
# ---- light shapes, one picture
TRI=dict(wagon=1500,hiace=2500,canter0=5400,canter1=1500);BASE=dict(wagon=1.445,hiace=2.050,canter0=1.035,canter1=2.020);LOW=[];HIGH=[];OFF={}
for i,(k,L) in enumerate(HI.items()):
    base=Vector((0,0,BASE.get(k) or BASE[k[:-1]]));cp=[]
    for o in L:
        if o.name.startswith("rope"): continue
        c=o.copy();c.data=o.data.copy();bpy.context.collection.objects.link(c);cp.append(c)
    T=sum(area(c) for c in cp);n=TRI.get(k) or TRI[k[:-1]]
    for c in cp:
        c.data.materials.clear()
        for l in list(c.data.uv_layers): c.data.uv_layers.remove(l)
        weld(c,1e-4);t=max(40,int(n*area(c)/T))
        if ntri(c)>t: deci(c,t,False)
    w=join(cp,k);OFF[k]=(Vector((i*9.,0,0)),base);xf([w],Matrix.Translation(OFF[k][0]));xf(L,Matrix.Translation(OFF[k][0]));LOW.append(w);HIGH+=L
A=join(LOW,"all");setm(A,mat("load",(1,1,1),.9));smooth(A,60);uvatlas(A,.0015);R=int(B)
nt=A.data.materials[0].node_tree;im=nt.nodes.new("ShaderNodeTexImage");nt.nodes.active=im;cycles(24);S=bpy.context.scene;w=S.world or bpy.data.worlds.new("w");S.world=w;w.light_settings.distance=.35;K=S.render.bake
def run(t,**k):
    g=bpy.data.images.new(t,R,R,float_buffer=True,is_data=True);im.image=g;sel([A]);[o.select_set(True) for o in HIGH];bpy.context.view_layer.objects.active=A
    bpy.ops.object.bake(type=t,use_selected_to_active=True,cage_extrusion=.03,max_ray_distance=.07,margin=5,use_clear=True,**k);a=np.empty(R*R*4,"f");g.pixels.foreach_get(a);return a.reshape(R,R,4)[...,:3]
S.cycles.samples=1;col=run("DIFFUSE",pass_filter={"COLOR"});nor=run("NORMAL");S.cycles.samples=16;ao=run("AO")[...,:1]
S.cycles.samples=1;g=run("NORMAL",normal_space="OBJECT")[...,2:3]*2-1
t=nor*2-1;st=np.clip(np.hypot(t[...,0],t[...,1]),0,1)[...,None];lit=np.clip(t[...,1:2]*.55+t[...,0:1]*.25,-.4,.4)  # creases drawn into the colour too: most loads are seen from their shaded side
col=col*(1.08-.55*st)*(1+lit);t[...,:2]*=1.5;t[...,2]=np.sqrt(np.clip(1-(t[...,:2]**2).sum(-1),.04,1));nor=t/np.linalg.norm(t,axis=-1,keepdims=True)*.5+.5
rng=np.random.default_rng(1);d=np.clip(.20+.30*np.clip(g,0,1)+(1-ao)*.25,0,.6);col=(col*(1-d)+np.array((.42,.33,.23))*d)*(.45+.55*ao)*(1+rng.normal(0,.035,(R,R,1)))
def save(a,n,srgb):
    a=np.clip(a,0,1);a=np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055) if srgb else a
    q=bpy.data.images.new(n,R,R,is_data=True);p=np.ones((R,R,4),"f");p[...,:3]=a;q.pixels.foreach_set(p.ravel());q.filepath_raw=f"{OUT}/{n}.png";q.file_format="PNG";q.save()
save(col,"loads_col",True);save(nor,"loads_nor",False);save(np.concatenate([ao,np.full_like(ao,.9),np.zeros_like(ao)],-1),"loads_arm",False)
me=A.data;cx=[p.center.x for p in me.polygons];P=[]
for k,(o,b) in OFF.items():
    c=A.copy();c.data=A.data.copy();bpy.context.collection.objects.link(c);m=bmesh.new();m.from_mesh(c.data);bmesh.ops.delete(m,geom=[f for f in m.faces if abs(f.calc_center_median().x-o.x)>4],context="FACES");m.to_mesh(c.data);m.free();xf([c],Matrix.Translation(b-o));c.name=k;c.data.name=k;P.append(c)
export(OUT+"/loads.glb",P)
