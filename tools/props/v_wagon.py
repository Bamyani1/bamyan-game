"""Toyota Corolla estate of 1995 from the CC BY model by kmbawuazo (docs/credits/v3_vehicles.json), $PROPS_W/raw/6e29dc0e.glb. The body is kept; its show wheels, the black film over the tailgate and the doubled faces go, seats, dash, floor, rack and lamps are made here. The wheels come from the estate that was in the game before (cur/wagon.glb, tools/props/unpack.mjs).
Then: finish.mjs build/wagon.glb wagon.glb '{"max":2048,"tex":{"tyre_":{"col":"tyre_dust.png","nor":"tyre_nor.png","arm":"tyre_arm.png","color":[0.055,0.055,0.053,1]},"disc":{"col":"rim_col.png","arm":"rim_arm.png"},"*":{"col":"wagon_col.png","arm":"wagon_arm.png"}},"skip":["glass","lens"]}'  (tyre_dust.png: tyre_tex.py)"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils.bvhtree import BVHTree
PEEK=os.environ.get("PEEK");S=.0508;LIFT=.045;R=.305
reset();src=imp(W+"/raw/6e29dc0e.glb")
pt=mat("paint",(.78,.77,.73),.30);gl=mat("glass",(.03,.04,.04),.06,0,.42);rb=mat("rubber",(.018,.018,.018),.7);pl=mat("plastic",(.035,.035,.035),.6);vd=mat("void",(.012,.012,.012),.95)
hl=mat("headlight",(.62,.64,.65),.14,.4);ln=mat("lens",(.55,.58,.58),.05,0,.22);tl=mat("taillight",(.34,.007,.006),.2);ind=mat("indicator",(.8,.25,.02),.22);ch=mat("chrome",(.62,.62,.61),.25,1);inr=mat("interior",(.15,.135,.12),.9);steel=mat("steel",(.16,.15,.14),.55,.6)
seen={};body=[];st=[]
KIND={"BLANCO":pt,"NEGRO":rb,"auto_4":gl,"auto_19":gl,"GIADORES":ind,"auto_22":tl,"auto_3":rb,"auto_20":ln,"auto_13":hl,"auto":pl,"auto_7":pl,"BackColor":pl}
RANK=["auto_20","auto_13","auto_4","auto_22","auto_3","auto_19","NEGRO","BLANCO","auto","auto_7","BackColor"]
src.sort(key=lambda o:RANK.index(o.data.materials[0].name) if o.data.materials[0].name in RANK else 0)
for o in src:
    n,k=o.name,o.data.materials[0].name;lo,hi=bb(o);key=(ntri(o),*(round(v,1) for v in (*lo,*hi)))
    if n.startswith(("LLANTA","Mesh092","Mesh093","VINILO","CAMARA","Mesh57","Mesh60","Mesh75","Mesh88__auto_3")) or key in seen: bpy.data.objects.remove(o);continue
    seen[key]=1;m=pt if "DarkGreen" in k else KIND.get(k,pl)
    if n.startswith("Mesh55"): bpy.data.objects.remove(o);continue
    if n.startswith(("Mesh89","Mesh90")): m=pl
    if n.startswith(("Mesh59","Mesh83")): m=pl
    if n.startswith("Mesh63"): m=ch
    if n.startswith(("Mesh60","Mesh75","Mesh56")): m=inr
    if n.startswith("Mesh66"): m=vd
    if n.startswith("Mesh70"): m=ch
    setm(o,m);o["src"]=n;(st if n.startswith("Mesh61") else body).append(o)
# the tailgate has the colour of the car below its window
for o in body:
    if o["src"].startswith("Mesh91"): face_mat(o,lambda c,n,p:c.z<18.7,pt)
A=body+st;BZ=.60;AR=.334;y0=(-41.47+44.89)/2;hub=6.83
xf(A,Matrix.Translation((-.11*S,-y0*S,R-hub*S+LIFT))@Matrix.Scale(S,4));Y=lambda y:(y-y0)*S;Z=lambda z:(z-hub)*S+R+LIFT
def cut(o,co,no):
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,dist=1e-4);bm.to_mesh(o.data);bm.free()
rev=mat("reverse",(.6,.6,.58),.2)
for o in body:
    n=o["src"]
    # tail lamps: amber above, clear below on the inner side, the rest red
    if n.startswith(("Mesh86","Mesh87")):
        cut(o,(0,0,.822),(0,0,1));cut(o,(0,0,.795),(0,0,1))
        for x in (.672,-.672): cut(o,(x,0,0),(1,0,0))
        face_mat(o,lambda c,n,p:c.z>.822,ind);face_mat(o,lambda c,n,p:c.z<.795 and abs(c.x)<.672,rev)
    # the frame of the back window has the colour of the car too
    if n.startswith("Mesh91"):
        for x in (1,-1): cut(o,(x*.572,0,.96),(x,0,.243))
        cut(o,(0,0,1.342),(0,0,1));face_mat(o,lambda c,n,p:c.z>1.342 or abs(c.x)+.243*(c.z-.96)>.572,pt)
    # the rear bumper of the country cars is bare black plastic
    if n.startswith("ASIENTOS"):
        cut(o,(0,1.475,0),(0,1,0));cut(o,(0,0,BZ),(0,0,1));face_mat(o,lambda c,n,p:c.y>1.475 and c.z<BZ,pl)
# seams between the panels become part of the picture: as thin strips they broke up into dashes
SEAM=[]
def line(P,Q):
    n=max(1,int((Q-P).length/.004))
    for i in range(n+1): SEAM.append(P.lerp(Q,i/n))
def rim_of(o):
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=3e-4)
    for e in bm.edges:
        p,q=e.verts[0].co,e.verts[1].co
        if e.is_boundary and not (min(p.y,q.y)>-.86 and min(p.z,q.z)>.84 and max(p.z,q.z)<.945 and abs(p.z-q.z)<.4*abs(p.y-q.y)): line(e.verts[0].co.copy(),e.verts[1].co.copy())
    bm.free()
for o in body:
    n=o["src"]
    if n.startswith("RAYAS"):
        def rib(c,n_,p): return abs(c.x)>.70 and abs(c.y)<1.02 and c.z>.34 and not (.535<c.z-LIFT-.013+.055<.625 and p.area/max(1e-6,max((o.data.vertices[a].co-o.data.vertices[b].co).length for a,b in p.edge_keys))>.008)
        for p in o.data.polygons:
            if rib(p.center,p.normal,p):
                for a,b in p.edge_keys: line(o.data.vertices[a].co.copy(),o.data.vertices[b].co.copy())
        print("DBG ribs",face_mat(o,rib,pt))
    if n.startswith(("Mesh86","Mesh87")): rim_of(o)
    if n.startswith("ASIENTOS"):
        # fuel flap: the groove goes, the panel is closed again
        bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4)
        for sd in (1,-1):
            F=[f for f in bm.faces if all(v.co.x*sd>.6 and 1.17<v.co.y<1.47 and .655+LIFT-.057<v.co.z<.87 for v in f.verts)]
            if len(F)<20: continue
            V_={v for f in F for v in f.verts};bmesh.ops.delete(bm,geom=F,context="FACES");E_=[e for e in bm.edges if e.is_valid and e.is_boundary and e.verts[0] in V_ and e.verts[1] in V_]
            k=len(bmesh.ops.triangle_fill(bm,edges=E_,use_beauty=True)["geom"]);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context="VERTS")
            print("DBG flap",sd,len(F),len(E_),k)
            tr=BVHTree.FromBMesh(bm);w_,h_,c_=.095,.071,.024;Q=[]
            for i in range(40):
                a=i/40*2*math.pi;ca,sa=math.cos(a),math.sin(a);y_=1.33+math.copysign(w_-c_,ca)+c_*ca;z_=.768+math.copysign(h_-c_,sa)+c_*sa
                Q.append(tr.ray_cast(Vector((sd*2,y_,z_)),Vector((-sd,0,0)))[0])
            for i in range(40): line(Q[i-1],Q[i])
        bm.to_mesh(o.data);bm.free()
        rim_of(o)
for o in body: weld(o,3e-4,o.data.materials[0] is not gl)
heavy=[o for o in body if o["src"].startswith(("Mesh66","Mesh68","Mesh56"))];budget(heavy,3600,.5)
for o in body: smooth(o,32)
lo,hi=bb(body);print("body",[round(v,3) for v in lo],[round(v,3) for v in hi],sum(ntri(o) for o in body))
for o in body: print("P",o["src"][:26],o.data.materials[0].name,ntri(o))
if st:
    s0=join(st,"steering_wheel");l,h=bb(s0);print("wheel",l,h);bpy.data.objects.remove(s0)
dg=bpy.context.evaluated_depsgraph_get();TR=[BVHTree.FromObject(o,dg) for o in body if o["src"].startswith("ASIENTOS")]
def skin(y,z,s):
    h=[t.ray_cast(Vector((s*2,y,z)),Vector((-s,0,0)))[0] for t in TR];return max((abs(q.x) for q in h if q),default=.8)
def split_mat(o):
    sel([o]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.separate(type="MATERIAL");bpy.ops.object.mode_set(mode="OBJECT")
    for q in bpy.context.selected_objects:
        m=q.data.materials[q.data.polygons[0].material_index];q.data.materials.clear();q.data.materials.append(m)
        for f in q.data.polygons: f.material_index=0
    return list(bpy.context.selected_objects)
# inside
sx=.36;sz=.50;I=seat((sx,-.02,sz),.5,inr,.56,.5)+seat((-sx,-.02,sz),.5,inr,.56,.5)+seat((0,.86,sz+.02),1.22,inr,.5,.46)
dy=-.90;I+=[box("dash",(0,dy,.83),(1.34,.40,.17),inr,.06,3),box("dash2",(0,dy+.06,.68),(1.28,.24,.22),inr,.04,2),box("hood",(sx,dy+.12,.925),(.36,.18,.07),inr,.03,2),box("floor",(0,.12,.33),(1.36,2.9,.03),vd),box("load",(0,1.62,.62),(1.18,.92,.03),inr),box("tun",(0,.1,.42),(.2,1.3,.14),inr,.03,2),box("mir",(0,Y(-3.6),1.285),(.2,.03,.06),pl,.012,2)]
# black door handles, strip over the number plate, exhaust, black liners in the wheel arches
for s_ in (1,-1):
    for y,z in ((-.015,.793),(.870,.813)):
        x=skin(y,z,s_);I+=[box("hand",(s_*(x+.006),y,z),(.03,.140,.030),pl,.011,2)]
    for y in (Y(-24.51),Y(23.22)):
        A_=[math.radians(a) for a in range(-14,195,13)];q=[(s_*x,y+AR*math.cos(a),R+.01+AR*math.sin(a)) for x in (.50,.785) for a in A_];k=len(A_)
        I+=[new("arch",q+[(s_*.50,y,R)],[((i,i+1,k+i+1,k+i) if s_<0 else (i+1,i,k+i,k+i+1)) for i in range(k-1)]+[((i+1,i,2*k) if s_<0 else (i,i+1,2*k)) for i in range(k-1)],vd)]
I+=[box("strip",(0,2.112,.888),(.60,.045,.042),pl,.012,2),cyl("pipe",(-.49,1.80,.29),(-.49,2.12,.275),.021,steel,12)]
# seen through the back window: luggage, blankets; paper flowers on the glass
I+=[box("case",(-.28,1.52,.76),(.52,.34,.24),mat("case",(.10,.035,.02),.6),.03,2),box("bale",(.27,1.58,.77),(.50,.40,.26),mat("cloth",(.20,.03,.05),.95),.10,3),box("bale2",(.10,1.30,.98),(.56,.26,.18),mat("cloth2",(.07,.12,.20),.95),.07,3),box("carton",(-.33,1.30,.74),(.36,.30,.30),mat("carton",(.34,.23,.13),.9),.008,1)]
def flower(x,z,r,c):
    y=2.098-(z-.96)*1.35;N=Vector((0,.80,.60)).normalized();U=Vector((1,0,0));T=N.cross(U);C=Vector((x,y,z))+N*.012;V_=[C+N*.001]+[C+(U*math.cos(a)+T*math.sin(a))*r*(.72+.28*math.cos(6*a)) for a in [i*math.pi/18 for i in range(36)]]
    q=[C+N*.002]+[C+N*.002+(U*math.cos(a)+T*math.sin(a))*r*.26 for a in [i*math.pi/5 for i in range(10)]]
    return [new("fl",V_,[(0,1+i,1+(i+1)%36) for i in range(36)],mat("petal%d"%c,((.55,.03,.07),(.62,.16,.25),(.6,.55,.5))[c],.7)),new("fc",q,[(0,1+i,1+(i+1)%10) for i in range(10)],mat("heart",(.65,.42,.04),.7))]
for x,z,q,c in ((-.42,1.035,.050,0),(.42,1.035,.050,0),(-.35,1.012,.030,1),(.35,1.012,.030,1),(0,1.275,.036,2),(-.33,1.262,.034,0),(.33,1.262,.034,0)): I+=flower(x,z,q,c)
# low roof rack of the country cars
RZ=Z(27.75)+.030;Q=[(.50,-.28),(.50,1.42),(-.50,1.42),(-.50,-.28)]
I+=[tube("rail",[(x,y,RZ+h) for x,y in Q],.0085,steel,6,True) for h in (0,.085)]+[tube("bar",[(-.50,y,RZ),(.50,y,RZ)],.008,steel,5) for y in (0,.35,.7,1.05)]+[tube("leg",[(x,y,RZ-.10),(x,y,RZ+.085)],.008,steel,5) for x in (.5,-.5) for y in (-.28,.3,.88,1.42)]
b=join(body+I,"body");uvatlas(b)
wh=steering((sx,-.55,.90),.185,math.radians(-65),rb)
old=[o for o in imp(W+"/cur/wagon.glb")];w0=[o for o in old if o.name.startswith("wheel_fl")][0]
for o in old:
    if o is not w0: bpy.data.objects.remove(o)
lo,hi=bb(w0);xf([w0],Matrix.Scale(R/.292,4)@Matrix.Translation(-(lo+hi)/2));w0.location=(0,0,0)
rim=mat("disc",(.30,.295,.28),.46,.45);ty=mat("tyre_",(.05,.05,.05),.9)
P=split_mat(w0);T_=[o for o in P if "tyre" in o.data.materials[0].name];D_=[o for o in P if o not in T_]
for o in T_: setm(o,ty)
for o in D_: setm(o,vd if "void" in o.data.materials[0].name else rim)
D=join(D_,"disc");smooth(D,40);uvatlas(D)
if not PEEK:
    b.hide_render=True;wh.hide_render=True;bake_wear(D,"rim",512,.0,ao_dist=.16,amount=.0);b.hide_render=False;wh.hide_render=False
w0=join([D]+T_,"wheel_fl");V=[]
for n in ("fl","fr","rl","rr"):
    o=w0 if n=="fl" else w0.copy();o.name="wheel_"+n
    if n!="fl": bpy.context.scene.collection.objects.link(o)
    o.location=(.695 if n[1]=="l" else -.695,Y(-24.51) if n[0]=="f" else Y(23.22),R-.013);V.append(o)  # 13 mm low: the tyre is pressed flat where it stands
    o.rotation_euler=(0,0,0 if n[1]=="l" else math.pi)
for o in V: o.hide_render=True
if not PEEK: bake_wear(b,"wagon",2048,.65,seams=SEAM)
for o in V: o.hide_render=False
export(OUT+"/wagon.glb",[b,wh]+V)
