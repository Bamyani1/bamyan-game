"""Bugatti Chiron from the CC0 model by Seatla Morake (docs/credits/v3_vehicles.json), $PROPS_W/raw/chiron.blend. The model has no inside; floor, dash, seats and steering wheel are made here.
Then: finish.mjs build/bugatti.glb bugatti.glb '{"tex":{"*":{"col":"bugatti_col.png","arm":"bugatti_arm.png"}},"skip":["glass","lampglass","rim","tread","tyre","disc","alloy","steer"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cockpit as CP,numpy as np
bpy.ops.wm.open_mainfile(filepath=W+"/raw/chiron.blend",use_scripts=False)
M=dict(
 paint=mat("paint",(.05,.22,.52),.16,.2),carbon=mat("carbon",(.012,.012,.014),.2,.25),silver=mat("silver",(.72,.73,.74),.2,1),black=mat("black",(.012,.012,.013),.45),mesh=mat("mesh",(.05,.05,.052),.4,.6),
 gloss=mat("gloss",(.006,.006,.007),.3),grille=mat("grille",(.03,.03,.03),.55),void=mat("void",(.008,.008,.008),.95),glass=mat("glass",(.02,.025,.028),.04,0,.5),lampglass=mat("lampglass",(.5,.55,.58),.04,0,.12),lamp=mat("headlight",(.8,.82,.85),.2),lens=mat("lens",(.09,.1,.115),.06),tail=mat("taillight",(.42,.012,.01),.18),
 mirror=mat("mirror",(.8,.82,.85),.04,1),engine=mat("enginecover",(.42,.43,.45),.32,.85),pipe=mat("pipe",(.16,.16,.17),.3,1),red=mat("badge",(.5,.01,.02),.25),caliper=mat("caliper",(.012,.012,.014),.35),
 rim=mat("rim",(.022,.022,.024),.28,.6),alloy=mat("alloy",(.75,.75,.76),.25,1),tyre=mat("tyre",(.03,.03,.031),.92),tread=mat("tread",(.016,.016,.016),.85),disc=mat("disc",(.33,.32,.31),.38,.9),inner=mat("interior",(.022,.021,.021),.8),leather=mat("seat_leather",(.33,.135,.055),.55),ind=mat("indicator",(.8,.8,.8),.2))
def kind(n):
    if n.split(".")[0]=="Carbon fiber": return M["gloss"] # everything behind the arch of the door, as most of them leave the works
    for k,v in (("mblem red","red"),("Emblem front","silver"),("second body color","paint"),("strip","silver"),("Window Glass","glass"),("Headlights glass","lampglass"),("window part","gloss"),("back bottom","carbon"),("fiber top","gloss"),("engine top","gloss"),("fiber wing","gloss"),("fiber back","gloss"),("Carbon","carbon"),("1st Body","paint"),("2nd Body","black"),
      ("Day time","lamp"),("Headligts","lens"),("Material.002","tail"),("Material.007","silver"),("Material.008","silver"),("Material.001","black"),("mirror glass","mirror"),("Engine","engine"),("Exhausts","pipe"),("calippers","silver"),("UnderBody","void"),("Mesh","mesh")):
        if k in n: return M[v]
    return M["black"]
# plates, the finest meshes behind the coarse ones, and the writing stay out
DROP={"Plane.002","Plane.007","Plane.042","Plane.022","Plane.001"}
SHEET={"Plane.023":(0,-1,0),"Plane.029":(0,-1,0),"Plane.041":(0,1,0),"Plane.006":(1,0,0)}  # nets of wire: here plain sheets, on which the game draws a fine net
BACK={**{k:"grille" for k in SHEET},"Plane.005":"silver"}
FLAT={*SHEET,"Plane.037","Plane.039"}
src=[o for o in bpy.data.objects if o.type=="MESH" and o.name not in DROP];dep=[]
for o in src:
    o.hide_set(False);o.hide_viewport=False
    for m in o.modifiers:
        if m.type=="SUBSURF": m.levels=0 if o.name in FLAT or "mycar" in o.name else 1
    if o.name in SHEET:
        for m in [m for m in o.modifiers if m.type=="WIREFRAME"]: o.modifiers.remove(m)
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();out=[]
for o in src:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world)
    if o.matrix_world.determinant()<0: me.flip_normals()
    if o.name in SHEET:
        a=Vector(SHEET[o.name]);me.update()
        if sum((p.normal.dot(a) if a.x==0 else p.normal.x*p.center.x)*p.area for p in me.polygons)<0: me.flip_normals()
    q=bpy.data.objects.new("s_"+o.name,me);q["src"]=o.name;out.append(q)
for o in [o for o in bpy.data.objects if o not in out]: bpy.data.objects.remove(o)
for q in out: bpy.context.scene.collection.objects.link(q)
def remap(o,f):
    use=[f(s.name if s else "") for s in o.data.materials] or [M["black"]];ix=[p.material_index for p in o.data.polygons];o.data.materials.clear();uni=[]
    for m in use:
        if m not in uni: uni.append(m)
    for m in uni: o.data.materials.append(m)
    for p,i in zip(o.data.polygons,ix): p.material_index=uni.index(use[min(i,len(use)-1)])
LIFT=.05;SH=.105;xf(out,Matrix.Translation((0,SH,0)))
wheels=[o for o in out if "mycar-wheel." in o["src"]];cal=[o for o in out if "wheelbrake" in o["src"]];body=[o for o in out if o not in wheels+cal]
for o in body:
    remap(o,(lambda n,m=BACK[o["src"]]:M[m]) if o["src"] in BACK else (lambda n:M["paint"]) if o["src"] in("Plane.003","Plane.004") else kind);o.data.transform(Matrix.Translation((0,0,LIFT)));weld(o,1e-4)
    print(o["src"],ntri(o))
    if o["src"]=="Circle.017": lo,hi=bb(o);c=(lo+hi)/2;r=(hi-lo)/2;face_mat(o,lambda q,n,p:True,M["silver"]);face_mat(o,lambda q,n,p:((q.x-c.x)/r.x)**2+((q.z-c.z)/r.z)**2<.74,M["red"])
wire=[o for o in body if o.data.materials[0]==M["mesh"]];fixed=[o for o in body if o["src"] in("Plane.066","Plane.021","Plane.035")]
print("wire",sum(map(ntri,wire)),"glass",sum(map(ntri,fixed)))
budget(fixed,5200,.5);WHOLE={"Circle.017"}|{"Plane.%03d"%k for k in(3,4,5,10,12,13,15,16,18,33,34,39,45,48)};whole=[o for o in body if o["src"] in WHOLE]   # the outer skin as it is: thinned, its mirror image ripples
budget([o for o in body if o not in wire+fixed+whole],60000,.55)
for o in body: smooth(o,38)
# the bright strip under the lower openings, along the foremost edge of the blade
for o in [o for o in body if o["src"]=="Plane.008"]:
    for s in (1,-1):
        E=[]
        for k in range(25):
            x=s*(.315+k*.0262);H=[o.ray_cast((x,-3,.24+z*.004),(0,1,0)) for z in range(32)];H=[h[1] for h in H if h[0]]
            if H: y=min(h.y for h in H);q=max((h for h in H if h.y<y+.004),key=lambda h:h.z);E.append(q.copy())
        for _ in range(3): E=[E[0]]+[(a+b*2+c)/4 for a,b,c in zip(E,E[1:],E[2:])]+[E[-1]]
        print("strip",len(E),E[0],E[-1]);t=tube("strip",E,.007,M["silver"],8,res=2);t["src"]="strip";body.append(t)
# ---- wheels: the rim of the model, a plain low tyre
def tyre(R,w,rr,m,n=72):
    p=[(rr-.012,-.40*w),(rr+.006,-.47*w),(rr+.03,-.5*w),(R-.022,-.488*w),(R-.004,-.43*w),(R,-.36*w)]
    for c in (-.2,0,.2): p+=[(R,(c-.028)*w),(R-.007,(c-.02)*w),(R-.007,(c+.02)*w),(R,(c+.028)*w)]
    p+=[(r,-x) for r,x in p[5::-1]];o=lathe("t",p,m,n,"X",(0,0,0),45);return o
def wm(n): return M["alloy"] if "Steel" in n or "Logo" in n else M["disc"] if "Disk" in n else M["rim"]
V=[]
for o in wheels:
    lo,hi=bb(o);c=(lo+hi)/2;R=(hi.z-lo.z)/2;s=1 if c.x>0 else -1;f=c.y<0
    names=[m.name for m in o.data.materials];bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.delete(bm,geom=[x for x in bm.faces if names[x.material_index].startswith(("Tyre","Side","Logo"))],context="FACES");bm.to_mesh(o.data);bm.free()
    c=Vector((s*.872,c.y,c.z));xf([o],Matrix.Translation(-c));remap(o,wm);weld(o,2e-4)
    parts=split(o);tiny=[p for p in parts if max(bb(p)[1]-bb(p)[0])<.012]
    for p in tiny: parts.remove(p);bpy.data.objects.remove(p)
    r=join(parts,"r");print("rim",ntri(r));deci(r,8200);smooth(r,40)
    t=tyre(R,.29,R-.073,M["tyre"]);w=join([r,t],"wheel_"+("f" if f else "r")+("l" if s>0 else "r"));w.location=c;V.append(w);print(w.name,ntri(w),tuple(c),R)
hub={o.name:o.location.copy() for o in V}
# ---- callipers stand on the body; the front ones sit on top of the disc, on the steering axis, so that a turned wheel does not cut them
for o in cal:
    lo,hi=bb(o);c=(lo+hi)/2;h=min(hub.values(),key=lambda q:(q-c).length);f=c.y<0
    remap(o,lambda n:M["silver"] if "Logo" in n else M["paint"]);weld(o,3e-4);deci(o,1500);smooth(o,40)
    if f:
        a=math.pi/2*(-1 if c.y>h.y else 1);xf([o],Matrix.Translation(h)@Matrix.Rotation(-a,4,"X")@Matrix.Scale(.82,4)@Matrix.Translation(-h))
        d=bb(o);print("front calliper",d)
    body.append(o)
# ---- inside
z=LIFT;fb,le,sv=M["inner"],M["leather"],M["silver"]
def bucket(x):
    y,b=.06,.355+z;L=[box("s",(x,y-.02,b),(.46,.54,.12),le,.045,3,(.10,0,0)),box("b",(x,y+.31,b+.30),(.44,.11,.60),le,.045,3,(-.32,0,0)),box("hr",(x,y+.42,b+.655),(.25,.08,.16),le,.035,3,(-.25,0,0))]
    for s in (1,-1): L+=[box("w",(x+s*.215,y-.02,b+.045),(.075,.50,.12),fb,.03,2,(.10,0,0)),box("w2",(x+s*.205,y+.27,b+.30),(.075,.13,.48),fb,.03,2,(-.32,0,0))]
    return L
I=bucket(.37)+bucket(-.37)
M["thread"]=mat("seat_thread",(.62,.30,.13),.6);W=CP.frame((.37,-.52,.715+z),22);EYE=(.37,-.04,.995);c_,p_=CP.aim(EYE,W,.172,.62,-.745);F=CP.frame(c_,p_);PAN=[(c_,p_,0)];arc=np.linspace(-.72,.72,25);bow=lambda x:(x/.72)**2
I+=[box("floor",(0,-.25,.15+z),(1.5,1.55,.02),M["void"]),box("tunnel",(0,-.2,.30+z),(.19,1.25,.26),fb,.04,3),box("fire",(0,-1.22,.42+z),(1.5,.03,.56),fb),box("back",(0,.52,.62+z),(1.36,.05,.95),fb,.02,2,(-.16,0,0)),
 CP.band("dash",arc,lambda x:[(-1.24+.10*bow(x),.770),(-1.05+.06*bow(x),.787),(-.90,.784),(-.825,.770),(-.802,.750)],fb),CP.band("dashl",arc,lambda x:[(-.803,.751),(-.797,.746),(-.795,.740),(-.800,.735)],sv),
 CP.band("dashm",arc,lambda x:[(-.800,.737),(-.775,.718),(-.766,.690),(-.776,.645),(-.815,.590)],le),CP.band("dashu",arc,lambda x:[(-.812,.594),(-.88,.55),(-.99,.50)],fb),tube("thr",[(x,-.7785,.7235) for x in arc],.0011,M["thread"],6)]
I+=CP.put([CP.shell("hood",CP.slot(.340,.134,.058),.011,-.10,.028,fb,.20),CP.shell("hoodl",CP.slot(.316,.110,.047),.0025,-.02,.010,sv),CP.pad("hback",CP.slot(.316,.110,.047),-.020,-.0015,M["void"],.001),CP.ring("hring",.0545,.0045,-.004,.0075,sv,48)]+[CP.at(CP.shell("hscr",CP.slot(.088,.074,.018),.0022,-.004,.003,M["black"]),t*.103,0) for t in (1,-1)],F)
S=CP.frame((0,-.732,.652),38);I+=CP.put([CP.pad("blade",CP.slot(.058,.226,.027),-.045,0,sv,.005),CP.pad("bladei",CP.slot(.046,.214,.022),-.01,.0012,M["black"],.0008)]+[q for y in (.076,.0255,-.025,-.0755) for q in CP.knob(0,y,.0185,.017,sv,M["void"])],S)
PAN+=[(S@Vector((0,y,.0142)),38,0) for y in (.076,.0255,-.025,-.0755)]
con=[(-.70,.560,.060),(-.60,.540,.066),(-.45,.528,.078),(-.20,.520,.088),(.10,.520,.090),(.36,.535,.092)]
I+=[CP.loft("console",[[(t*w,y,h-q) for t,w,q in ((-1,w,.18),(-1,w,.018),(-1,w-.018,0),(1,w-.018,0),(1,w,.018),(1,w,.18))] for y,h,w in con],fb),*[tube("rail",[(t*(w-.010),y,h+.001) for y,h,w in con],.0035,sv,8) for t in (1,-1)]]
I+=CP.put([CP.pad("gate",CP.slot(.052,.120,.024),-.01,.003,sv,.002),CP.pad("lever",CP.slot(.030,.060,.013),-.01,.034,le,.008,.003),CP.pad("levt",CP.slot(.022,.040,.010),.030,.0375,sv,.002)],CP.frame((0,-.44,.528),84))+CP.put([CP.pad("tray",CP.slot(.100,.200,.030),-.01,.002,le,.002)],CP.frame((0,-.06,.520),90))
for t in (1,-1): I+=CP.put(CP.vent(CP.slot(.150,.036,.016),sv,M["void"]),CP.frame((t*.575,-.764,.690),4))+CP.door(t,t*.782,-.66,.44,sv,sv,M["black"])
I+=CP.stalks(W,fb,sv)
for s in (1,-1): I+=[box("card",(s*.80,-.24,.50+z),(.035,1.12,.42),fb,.015,2),box("arm",(s*.765,-.16,.52+z),(.07,.55,.055),le,.02,2)]
# what else would show the back of the shell: the upper part of the doors, the sides of the foot room, the shelf under the windscreen
for s in (1,-1): I+=[box("upper",(s*.838,-.24,.765),(.02,1.12,.14),fb,.006,2,(0,s*.36,0)),box("kick",(s*.69,-1.03,.45),(.02,.38,.60),fb)]
I.append(box("shelf",(0,-1.09,.745),(1.84,.42,.11),fb,.03,3))
I.append(tube("cbar",[(0,.06,.468+z),(0,.20,.475+z),(0,.34,.53+z),(0,.43,.72+z),(0,.40,.98+z)],.012,sv,8,res=6))
# a round lens in each square tube of the headlamps; the model has only a flat plate there
def patches(o,name):
    ns=[m.name for m in o.data.materials];bm=bmesh.new();bm.from_mesh(o.data);todo={f for f in bm.faces if ns[f.material_index]==name};C=[]
    while todo:
        st=[todo.pop()];g=set(st)
        while st:
            for e in st.pop().edges:
                for q in e.link_faces:
                    if q in todo: todo.remove(q);g.add(q);st.append(q)
        P=[v.co for f in g for v in f.verts];C.append((Vector(map(min,zip(*P))),Vector(map(max,zip(*P)))))
    bm.free();return C
for o in list(body):
    if o["src"]!="Plane.039": continue
    for lo,hi in patches(o,"lens"):
        c=(lo+hi)/2;print("lens",[round(a,3) for a in (*lo,*hi)])
        if hi.x-lo.x<.03 or hi.z-lo.z<.02: continue
        q=lathe("lens",[(.0165,0),(.0155,.0035),(.012,.007),(.0065,.0095),(.0005,.0105)],M["lens"],20,"Y",(0,0,0),60);r=lathe("ring",[(.0165,-.004),(.0165,.002),(.0185,.002),(.0185,-.004)],M["silver"],20,"Y",(0,0,0),40)
        for e in (q,r): e.data.transform(Matrix.Translation((c.x,lo.y-.002,c.z))@Matrix.Rotation(math.pi,4,"Z"));body.append(e);e["src"]="lens"
# indicators, clear glass that blinks amber: the outer frame of the day lamps and a short bar under the tail lamp
for o in body:
    if o["src"]=="Plane.039": print("indicator faces",face_mat(o,lambda c,n,p:abs(c.x)>.79 and o.data.materials[p.material_index]==M["lamp"],M["ind"]))
for s in (1,-1): I.append(box("ir",(s*.66,2.092,.628+z),(.15,.02,.012),M["ind"],rot=(0,0,-s*.2)))
for o in I: smooth(o,40)
# the wing over the tail comes up on two legs, and its rear edge rises when he brakes hard
wing=[o for o in body if o["src"]=="Plane.032"];legs=[]
for s in (1,-1): legs.append(box("leg",(s*.40,1.985,.80),(.022,.13,.20),M["silver"],.008,2,(.12,0,0)))
for o in legs: smooth(o,40)
def again(o,dz,m,flip):
    q=o.copy();q.data=o.data.copy();bpy.context.scene.collection.objects.link(q);q.data.transform(Matrix.Translation((0,0,dz)));q["src"]="again";setm(q,m)
    if flip:
        lo,hi=bb(q);c=(lo+hi)/2;q.data.transform(Matrix.Translation(c)@Matrix.Diagonal((.985,.955,1,1))@Matrix.Translation(-c));q.data.flip_normals()
    return q
I+=[again(o,-.045,M["void"],False) for o in wing]   # the floor of the hollow it rises from
wing+=[again(o,-.012,M["gloss"],True) for o in wing];I+=wing[len(wing)//2:]
moving(wing,1);moving(legs,2);I+=legs
b=join(body+I,"body");print("body",ntri(b),bb(b));uvatlas(b)
st=CP.wheel(CP.bugatti_wheel(M),W,PAN)
if not os.environ.get("NOBAKE"): bake_wear(b,"bugatti",1024,.35,amount=.5,ao_dist=.35,fine=3)
mv=apart(b,{"wing":(1,(0,1.93,.86),(1,0,0),42,(0,.03,.165),0),"legs":(2,(0,1.93,.86),(1,0,0),0,(0,.03,.165),0)})
export(OUT+"/bugatti.glb",[b,st]+mv+V)
