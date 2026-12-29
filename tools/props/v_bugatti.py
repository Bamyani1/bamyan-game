"""Bugatti Chiron from the CC0 model by Seatla Morake (docs/credits/v3_vehicles.json), $PROPS_W/raw/chiron.blend. The model has no inside; floor, dash, seats and steering wheel are made here.
Then: finish.mjs build/bugatti.glb bugatti.glb '{"tex":{"*":{"col":"bugatti_col.png","arm":"bugatti_arm.png"}},"skip":["glass","lampglass","rim","tread","disc","alloy","steer"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bpy.ops.wm.open_mainfile(filepath=W+"/raw/chiron.blend",use_scripts=False)
M=dict(
 paint=mat("paint",(.05,.22,.52),.16,.2),carbon=mat("carbon",(.012,.012,.014),.2,.25),silver=mat("silver",(.72,.73,.74),.2,1),black=mat("black",(.012,.012,.013),.45),mesh=mat("mesh",(.05,.05,.052),.4,.6),
 grille=mat("grille",(.03,.03,.03),.35,.5),void=mat("void",(.008,.008,.008),.95),glass=mat("glass",(.02,.025,.028),.04,0,.5),lampglass=mat("lampglass",(.5,.55,.58),.04,0,.12),lamp=mat("headlight",(.85,.87,.9),.12),tail=mat("taillight",(.42,.012,.01),.18),
 mirror=mat("mirror",(.8,.82,.85),.04,1),engine=mat("enginecover",(.42,.43,.45),.32,.85),pipe=mat("pipe",(.16,.16,.17),.3,1),red=mat("badge",(.5,.01,.02),.25),caliper=mat("caliper",(.012,.012,.014),.35),
 rim=mat("rim",(.022,.022,.024),.28,.6),alloy=mat("alloy",(.75,.75,.76),.25,1),tyre=mat("tyre",(.03,.03,.031),.8),tread=mat("tread",(.016,.016,.016),.85),disc=mat("disc",(.33,.32,.31),.38,.9),inner=mat("interior",(.022,.021,.021),.8),leather=mat("seat_leather",(.33,.135,.055),.55),ind=mat("indicator",(.8,.8,.8),.2))
def kind(n):
    if n.split(".")[0]=="Carbon fiber": return M["carbon"] # everything behind the arch of the door, as most of them leave the works
    for k,v in (("Bugatti emblem red","red"),("Emblem front","red"),("second body color","paint"),("strip","silver"),("Window Glass","glass"),("Headlights glass","lampglass"),("window part","black"),("back bottom","carbon"),("engine top","carbon"),("fiber wing","carbon"),("fiber back","carbon"),("Carbon","carbon"),("1st Body","paint"),("2nd Body","black"),
      ("Day time","lamp"),("Headligts","lamp"),("Material.002","tail"),("Material.007","silver"),("Material.008","silver"),("Material.001","black"),("mirror glass","mirror"),("Engine","engine"),("Exhausts","pipe"),("calippers","silver"),("UnderBody","void"),("Mesh","mesh")):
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
    remap(o,(lambda n,m=BACK[o["src"]]:M[m]) if o["src"] in BACK else (lambda n:M["paint"]) if o["src"]=="Plane.003" else kind);o.data.transform(Matrix.Translation((0,0,LIFT)));weld(o,1e-4)
    print(o["src"],ntri(o))
wire=[o for o in body if o.data.materials[0]==M["mesh"]];fixed=[o for o in body if o["src"] in("Plane.066","Plane.021","Plane.035")]
print("wire",sum(map(ntri,wire)),"glass",sum(map(ntri,fixed)))
budget(fixed,5200,.5);whole=[o for o in body if o["src"] in("Plane.003","Plane.015")]   # thin lines in another colour, thinning bends them
budget([o for o in body if o not in wire+fixed+whole],72000,.55)
for o in body: smooth(o,38)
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
    y,b=.06,.255+z;L=[box("s",(x,y-.02,b),(.46,.54,.12),le,.045,3,(.10,0,0)),box("b",(x,y+.31,b+.30),(.44,.11,.60),le,.045,3,(-.32,0,0)),box("hr",(x,y+.42,b+.655),(.25,.08,.16),le,.035,3,(-.25,0,0))]
    for s in (1,-1): L+=[box("w",(x+s*.215,y-.02,b+.045),(.075,.50,.12),fb,.03,2,(.10,0,0)),box("w2",(x+s*.205,y+.27,b+.30),(.075,.13,.48),fb,.03,2,(-.32,0,0))]
    return L
I=bucket(.37)+bucket(-.37)
I+=[box("floor",(0,-.25,.15+z),(1.5,1.55,.02),M["void"]),box("tunnel",(0,-.2,.30+z),(.19,1.25,.26),fb,.04,3),box("spine",(0,-.52,.50+z),(.13,.62,.09),fb,.03,2,(.35,0,0)),box("dash",(0,-1.0,.655+z),(1.46,.46,.13),fb,.05,3),box("dash2",(0,-.83,.60+z),(1.40,.16,.16),le,.05,3),
 box("cluster",(.37,-.80,.705+z),(.34,.15,.075),fb,.03,2),box("fire",(0,-1.22,.42+z),(1.5,.03,.56),fb),box("back",(0,.52,.62+z),(1.36,.05,.95),fb,.02,2,(-.16,0,0))]
for s in (1,-1): I+=[box("card",(s*.80,-.24,.50+z),(.035,1.12,.42),fb,.015,2),box("arm",(s*.765,-.16,.52+z),(.07,.55,.055),le,.02,2)]
# what else would show the back of the shell: the upper part of the doors, the sides of the foot room, the shelf under the windscreen
for s in (1,-1): I+=[box("upper",(s*.838,-.24,.795),(.02,1.12,.20),fb,.006,2,(0,s*.36,0)),box("kick",(s*.69,-1.03,.45),(.02,.38,.60),fb)]
I.append(box("shelf",(0,-1.09,.745),(1.84,.42,.11),fb,.03,3))
I.append(tube("cbar",[(0,-.72,.68+z),(0,-.45,.56+z),(0,-.05,.46+z),(0,.30,.50+z),(0,.43,.72+z),(0,.40,.98+z)],.012,sv,8,res=6))
# indicators, clear glass that blinks amber: the outer frame of the day lamps and a short bar under the tail lamp
for o in body:
    if o["src"]=="Plane.039": print("indicator faces",face_mat(o,lambda c,n,p:abs(c.x)>.79 and o.data.materials[p.material_index]==M["lamp"],M["ind"]))
for s in (1,-1): I.append(box("ir",(s*.66,2.092,.628+z),(.15,.02,.012),M["ind"],rot=(0,0,-s*.2)))
for o in I: smooth(o,40)
b=join(body+I,"body");print("body",ntri(b),bb(b));uvatlas(b)
sm=mat("steer",(.012,.012,.013),.5);bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=10,major_radius=.17,minor_radius=.0125);rim_=bpy.context.object;setm(rim_,sm)
st=join([rim_,cyl("h",(0,0,-.03),(0,0,.012),.042,sm,24)]+[box("s",(math.cos(t)*.1,math.sin(t)*.1,-.004),(.14,w,.012),sm,.004,2,(0,0,t)) for t,w in((-.12,.026),(math.pi+.12,.026),(math.pi/2,.034))],"steering_wheel");smooth(st);st.rotation_euler=(math.radians(-68),0,0);st.location=(.37,-.52,.665+z)
if not os.environ.get("NOBAKE"): bake_wear(b,"bugatti",1024,.35,amount=.5)
export(OUT+"/bugatti.glb",[b,st]+V)
