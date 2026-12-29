"""Lamborghini Urus made ready for rough ground, from the CC BY model by Kai Xiang (docs/credits/v3_vehicles.json), $PROPS_W/raw/urus.glb. Its body is kept; wheels, winch, roof rack with its load and the whole inside are made here.
Then: finish.mjs build/urus.glb urus.glb '{"tex":{"*":{"col":"urus_col.png","arm":"urus_arm.png"}},"skip":["glass","lampglass","rim","tread","tyre","disc","bolt","steer"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cockpit as CP,numpy as np
reset();src=imp(W+"/raw/urus.glb")
for m in bpy.data.materials: m.name="src_"+m.name
LIFT,R,TW,RIM,TR=.10,.407,.30,.297,.868   # body higher than the real one, tyre radius and width, rim, half the track
M=dict(paint=mat("paint",(.030,.022,.105),.16,.25),black=mat("gloss",(.012,.012,.014),.22),matt=mat("matt",(.017,.017,.018),.7),void=mat("void",(.008,.008,.008),.95),grey=mat("diffuser",(.03,.03,.032),.45),
 glass=mat("glass",(.02,.026,.03),.04,0,.42),lampglass=mat("lampglass",(.5,.55,.58),.04,0,.12),smoke=mat("glass_tail",(.05,.012,.012),.05,0,.35),lamp=mat("headlight",(.86,.88,.9),.12),tail=mat("taillight",(.42,.012,.01),.18),ind=mat("indicator",(.38,.13,.02),.15),back=mat("reverse",(.8,.8,.8),.2),
 mirror=mat("mirror",(.8,.82,.85),.04,1),bowl=mat("lampbowl",(.03,.03,.033),.25,.4),pipe=mat("pipe",(.45,.45,.46),.25,1),steel=mat("steel",(.6,.6,.61),.3,1),gold=mat("badge",(.62,.42,.12),.3,.9),red=mat("hook_red",(.55,.015,.012),.4),
 rim=mat("rim",(.05,.05,.053),.42,.45),grille=mat("grille",(.03,.03,.03),.55),tyre=mat("tyre",(.017,.017,.017),.9,R),board=mat("board",(.085,.072,.062),.8),spade=mat("spade",(.008,.05,.028),.5),bolt=mat("bolt",(.68,.68,.69),.3,1),tread=mat("tread",(.018,.018,.018),.88),disc=mat("disc",(.33,.32,.31),.38,.9),rack=mat("rack",(.018,.018,.019),.55,.2),winch=mat("winch",(.07,.07,.074),.38,.6),case=mat("case",(.03,.032,.035),.5),can=mat("can",(.075,.09,.115),.6),sack=mat("sack",(.022,.022,.024),.72),
 inner=mat("interior",(.022,.021,.021),.8),leather=mat("seat_leather",(.06,.045,.04),.5),stitch=mat("seat_accent",(.05,.035,.14),.5))
S=3.003/192.95;xf(src,Matrix.Translation((0,0,LIFT))@Matrix.Rotation(math.pi,4,"Z")@Matrix.Scale(S,4)@Matrix.Translation((0,32.575,-4.5)))
# ---- every loose piece of the model gets its material by the colour of its picture and its place
def tint(o):
    """the plain colour of each face in the picture of the model"""
    import numpy as np
    n=o.data.materials[0].node_tree;s=n.nodes["Principled BSDF"].inputs["Base Color"]
    while s.links[0].from_node.type!="TEX_IMAGE": s=[i for i in s.links[0].from_node.inputs if i.links][0]
    im=s.links[0].from_node.image;w,h=im.size;a=np.empty(w*h*4,"f");im.pixels.foreach_get(a);a=a.reshape(h,w,4);uv=np.empty(len(o.data.loops)*2,"f");o.data.uv_layers[0].data.foreach_get("uv",uv);uv=uv.reshape(-1,2)
    def f(p):
        u=uv[p.loop_start:p.loop_start+p.loop_total].mean(0);return a[int((u[1]%1)*h)%h,int((u[0]%1)*w)%w]
    return [f(p) for p in o.data.polygons]
def lies(o):
    """corners of the panels as they came: middle of each face, its corners, their normals"""
    from mathutils.kdtree import KDTree
    me=o.data;k=KDTree(len(me.polygons));N=[Vector(n.vector) for n in me.corner_normals]
    for p in me.polygons: k.insert(p.center,p.index)
    k.balance();F=[[(me.vertices[me.loops[l].vertex_index].co.copy(),N[l]) for l in p.loop_indices] for p in me.polygons];return k,F
def lay(o,k,F):
    """gives the panels back the shine they came with, which welding takes away"""
    me=o.data;out=[Vector((0,0,0))]*len(me.loops)
    for p in me.polygons:
        f=F[k.find(p.center)[1]]
        for l in p.loop_indices: v=me.vertices[me.loops[l].vertex_index].co;out[l]=min(f,key=lambda q:(q[0]-v).length_squared)[1]
    me.normals_split_custom_set(out)
body=[];hubs=[]
for o in src:
    k=o.name.split("_")[0]
    if k.startswith("wheel"):
        lo,hi=bb(o);hubs.append(((lo+hi)/2).y);bpy.data.objects.remove(o);continue
    c=tint(o);use=[];was=lies(o) if k=='yellow' else None
    for q in c:
        r,g,b=q[:3]
        if k=="yellow": m="paint" if r>.9 and g>.6 else "gold"
        elif k=="silver": m="grey"
        elif k=="matt": m="matt"
        elif k=="glass": m="tail" if r>.4 else "glass" if r>.05 else "lampglass"
        elif k=="lights": m="bowl" if r<.2 else "ind" if g>.3 and b<.3 else "tail" if g<.3 else "back" if r<.83 else "lamp"
        else: m="mirror" if r>.9 and b>.9 else "black"
        use.append(m)
    names=sorted(set(use));o.data.materials.clear()
    for n in names: o.data.materials.append(M[n])
    for p,u in zip(o.data.polygons,use): p.material_index=names.index(u)
    weld(o,1e-4)
    for i,p in enumerate(split(o)):
        lo,hi=bb(p);d=hi-lo;ce=(lo+hi)/2;z=ce.z-LIFT
        if k=="silver" and lo.y>2.36 and z>1.08: bpy.data.objects.remove(p);continue   # the writing on the tail
        if k=="glass" and names and lo.y>1.9 and z>1: setm(p,M["smoke"])
        if k=="silver" and ce.y<1.2: setm(p,M["paint"])
        if k=="silver" and d.x<.13 and abs(ce.x)>.6 and ce.y>1.9 and z<.42: setm(p,M["pipe"])
        if k=="gloss":
            arch=abs(ce.x)>.85 and z<1.07 and -2.05<lo.y and hi.y<2.0
            if arch or(abs(ce.x)>.9 and z<.5 and abs(ce.y)<1.3) or(lo.z-LIFT<.23 and d.x>1.5) or(lo.y>1.9 and d.x>1.5): setm(p,M["paint"])   # arches, sills, lip and rear corners are painted
            if abs(ce.x)>.95 and 1.1<z<1.3 and d.y<.3: face_mat(p,lambda c,n,q:c.z-LIFT>1.235 and n.y<.6 and p.data.materials[q.material_index]!=M["mirror"],M["paint"])
            if d.x<.8 and abs(ce.x)<.05 and 2.0>-lo.y>1 and .43<z<.55 and d.x<.75: bpy.data.objects.remove(p);continue
            if abs(ce.x)<.05 and .7<d.x<.75 and .43<z<.55 and ce.y<0: bpy.data.objects.remove(p);continue   # the number plate makes room for the winch
        p["k"]=k;body.append(p)
        if was and ntri(p)>400 and max(d)<.27: deci(p,ntri(p)//4);smooth(p,40)   # door handles, antenna
        elif was: lay(p,*was)
        p["laid"]=bool(was)
# the model closes the cabin at the height of the windows: that lid goes, and the shelf under the windscreen ends before the wheel
def lid(o):
    bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update()
    if ntri(o)==116: bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.normal.z)>.9 and -.95<f.calc_center_median().y<1.42 and 1.15<f.calc_center_median().z<1.4],context="FACES")
    else:
        for v in bm.verts:
            if 1.1<v.co.z<1.275 and -.75<v.co.y<-.45 and abs(v.co.x)<.9: v.co.y-=.27;v.co.z+=.012
    bm.to_mesh(o.data);bm.free()
for o in body:
    if o["k"]=="matt" and ntri(o) in(116,900): lid(o)
# a dark lip behind the edge of every painted panel, or the light inside shines through the gaps between them
def edge(o,deep=.014,under=.009):
    bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update();V=[];F=[]
    for e in bm.edges:
        if len(e.link_faces)!=1: continue
        f=e.link_faces[0];a,b=e.verts;out=(e.verts[1].co-e.verts[0].co).cross(f.normal).normalized()
        if out.dot((a.co+b.co)/2-f.calc_center_median())<0: out=-out
        q=[v.co-v.normal*.002 for v in(a,b)]+[v.co-v.normal*deep+out*under for v in(b,a)];n=(q[1]-q[0]).cross(q[2]-q[0]);i=len(V);V+=q;F.append([i,i+1,i+2,i+3] if n.dot(f.normal)>0 else [i+3,i+2,i+1,i])
    bm.free();return new("lip",V,F,M["tread"])
lips=[edge(o) for o in body if o["laid"] and max(bb(o)[1]-bb(o)[0])>.6 and bb(o)[1].z>.75+LIFT and ntri(o)>450]
print("lips",sum(map(ntri,lips)))
def dull(o):
    """the sides of a panel that face into the gap, dark, or they mirror the sky as thin white lines"""
    bm=bmesh.new();bm.from_mesh(o.data);bm.normal_update();S=set();seen=set()
    for e in bm.edges:
        if len(e.link_faces)!=1 or e.link_faces[0].index in seen: continue
        a=e.link_faces[0];T=[a];R_={a};rim=0;turn=False
        while T:
            f=T.pop()
            for d in f.edges:
                if len(d.link_faces)==1: rim+=d.calc_length()
                for g in d.link_faces:
                    if g.normal.dot(f.normal)<.6: turn=True
                    elif g not in R_ and g.normal.dot(f.normal)>.85: R_.add(g);T.append(g)
        seen|={f.index for f in R_}
        if turn and sum(f.calc_area() for f in R_)<.05*rim: S|={f.index for f in R_}
    bm.free();face_mat(o,lambda c,n,q:q.index in S,M["tread"]);return len(S)
print("dull",sum(dull(o) for o in body if o["laid"]))
for o in body:
    if o["k"]=="matt" and 60<ntri(o)<200: setm(o,M["tread"])   # what lies under the gaps
    lo,hi=bb(o)
    if hi.y<-1.95 and .55<lo.z and hi.z<.76 and hi.x-lo.x<.5 and ntri(o)>400: setm(o,M["black"]);print("slat",ntri(o))
    elif lo.y<-2.1 and ntri(o)<200: print("net",ntri(o),face_mat(o,lambda c,n,q:c.y<-1.9 and n.y<-.6 and o.data.materials[q.material_index]==M["tread"],M["grille"]))   # a fine net behind the openings
hub=(min(hubs),max(hubs));print("hubs",hub)
heavy=[o for o in body if o["k"]=="matt" and 1.9<bb(o)[0].y and bb(o)[1].x<.6 and ntri(o)>800]
for o in heavy: deci(o,int(ntri(o)*.45))
budget([o for o in body if o["k"] in("lights","silver")],9000,.5)
budget([o for o in body if o["k"]=="gloss"],15500,.55)
for o in body:
    if not o["laid"]: smooth(o,34)
print("body",sum(map(ntri,body)))
# ---- wheels: black, eight round holes, a ring of small bolts, chunky tyres
def tyre(n=64):
    w=TW;p=[(RIM-.006,-.44*w),(RIM+.010,-.468*w),(RIM+.032,-.492*w),(RIM+.055,-.5*w),(R-.030,-.488*w),(R-.012,-.45*w),(R-.009,-.36*w),(R-.0085,0)]
    t=lathe("t",p+[(r,-x) for r,x in p[-2::-1]],M["tyre"],n,"X",(0,0,0),50)
    V=[];F=[]
    def at(a,r,x): return (x,r*math.sin(a),r*math.cos(a))
    def block(pts,r0,r1):
        """a rubber block: corners (angle, x), a little narrower on top"""
        b=len(V);k=len(pts);ca=sum(q[0] for q in pts)/k;cx=sum(q[1] for q in pts)/k
        for a,x in pts: V.append(at(a,r0,x))
        for a,x in pts: V.append(at(ca+(a-ca)*.88,r1,cx+(x-cx)*.9))
        F.append([b+k+i for i in range(k)])
        for i in range(k): F.append([b+i,b+(i+1)%k,b+k+(i+1)%k,b+k+i])
    N=46;s=2*math.pi/N   # small blocks in three rows, short ones on the shoulder: made for road and track
    for i in range(N):
        a=i*s
        for x,ph in((-.21*w,0),(0,.5),(.21*w,0)):
            q=[(-.42,-.7),(-.12,-.45),(-.05,-1),(.42,-.7),(.42,.7),(.12,.45),(.05,1),(-.42,.7)]
            block([(a+(ph+u)*s,x+v*.085*w) for u,v in q],R-.011,R)
        for e in(1,-1):
            o_=(.25 if e>0 else .75);c=[(a+(o_+u)*s,e*v*w) for u,v in((-.40,.345),(-.34,.462),(.38,.462),(.32,.345))]
            block(c if e<0 else c[::-1],R-.014,R-.002)
            b=len(V);A=[a+(o_+u)*s for u in((-.30,.30) if i%2 else (-.38,.10))]   # the block runs a little down the side
            for q in A: V.extend([at(q,R-.008,e*.470*w),at(q,R-.024,e*.494*w),at(q,R-.036,e*.496*w)])
            for j in(0,1): F.append([b+j,b+j+1,b+j+4,b+j+3])
    g=new("lug",V,F,M["tread"]);bm=bmesh.new();bm.from_mesh(g.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(g.data);bm.free();smooth(g,20)
    return [t,g]
def plate(r,hole,ro,n,depth,m):
    """a round plate with round holes, in the plane across X"""
    cu=bpy.data.curves.new("p","CURVE");cu.dimensions="2D";cu.fill_mode="BOTH";cu.extrude=depth/2;cu.bevel_depth=.004;cu.bevel_resolution=1
    for cx,cy,q,k in[(0,0,r,44)]+[(ro*math.cos(2*math.pi*i/n),ro*math.sin(2*math.pi*i/n),hole,16) for i in range(n)]:
        sp=cu.splines.new("POLY");sp.points.add(k-1);sp.use_cyclic_u=True
        for i,pt in enumerate(sp.points): t=2*math.pi*i/k;pt.co=(cx+q*math.cos(t),cy+q*math.sin(t),0,1)
    o=bpy.data.objects.new("p",cu);bpy.context.scene.collection.objects.link(o);sel([o]);bpy.ops.object.convert(target="MESH");o=bpy.context.object;setm(o,m)
    xf([o],Matrix.Rotation(math.pi/2,4,"Y"));return o
def rim(back=True):
    w=TW;f=.5*w-.050;L=[lathe("b",[(RIM+.004,.44*w),(RIM+.006,.470*w),(RIM-.004,.482*w),(RIM-.026,.478*w),(RIM-.030,.455*w),(RIM-.030,f-.004),(RIM-.034,.30*w),(RIM-.034,-.30*w),(RIM-.004,-.40*w),(RIM,-.455*w),(RIM-.034,-.46*w)],M["rim"],64,"X",(0,0,0),35),
     plate(RIM-.031,.051,.182,8,.014,M["rim"]),lathe("h",[(.118,f+.006),(.108,f+.012),(.098,f+.010),(.090,f+.002),(.052,f+.002),(.050,f+.016),(.046,f+.020),(0,f+.022)],M["rim"],40,"X",(0,0,0),35)]
    xf([L[1]],Matrix.Translation((f,0,0)))
    for i in range(16):
        t=2*math.pi*(i+.5)/16;c=(RIM-.015);L.append(lathe("bo",[(.0058,.480*w),(.0052,.480*w+.003),(.003,.480*w+.005),(0,.480*w+.0055)],M["bolt"],10,"X",(0,c*math.sin(t),c*math.cos(t))))
    for i in range(5):
        t=2*math.pi*i/5;L.append(cyl("nu",(f-.004,.071*math.sin(t),.071*math.cos(t)),(f+.0035,.071*math.sin(t),.071*math.cos(t)),.0115,M["tread"],14))
    L.append(cyl("cap",(f+.016,0,0),(f+.0235,0,0),.036,M["tread"],24))
    if back: L+=[cyl("d",(.0,0,0),(.022,0,0),.205,M["disc"],40),cyl("d2",(-.05,0,0),(f-.02,0,0),.085,M["matt"],20)]
    for o in L[3:]: smooth(o,40)
    return L
one=join(tyre()+rim(),"wheel_fl");print("wheel",ntri(one));V=[one]
for n,s,y in(("fr",-1,hub[0]),("rl",1,hub[1]),("rr",-1,hub[1])):
    o=one.copy();o.data=one.data.copy();bpy.context.scene.collection.objects.link(o);o.name="wheel_"+n;o.data.name=o.name
    if s<0: xf([o],Matrix.Rotation(math.pi,4,"Z"))
    o.location=(s*TR,y,R);V.append(o)
one.location=(TR,hub[0],R)
z=LIFT;I=[box("cal",(s*(TR+.012),y+e*.13,R+.09),(.085,.13,.20),M["paint"],.02,3,(e*.62,0,0)) for s in(1,-1) for y,e in((hub[0],1),(hub[1],-1))]
# ---- winch in the front bumper: plate, drum with rope, housing, hook
Y=-2.455
I+=[box("wp",(0,Y+.02,.478+z),(.98,.05,.112),M["matt"],.008,2),box("wh",(0,Y-.035,.485+z),(.50,.085,.105),M["winch"],.018,3),cyl("dr",(-.115,Y-.062,.485+z),(.115,Y-.062,.485+z),.038,M["steel"],18),
 cyl("e1",(-.255,Y-.045,.485+z),(-.118,Y-.045,.485+z),.060,M["winch"],20),cyl("e2",(.118,Y-.045,.485+z),(.255,Y-.045,.485+z),.060,M["winch"],20),box("fl",(0,Y-.095,.452+z),(.15,.014,.05),M["steel"],.005,2)]
for i in range(9): I.append(cyl("ro",(-.10+i*.025-.012,Y-.062,.485+z),(-.10+i*.025+.012,Y-.062,.485+z),.0455,M["matt"],14))
I+=[tube("hk",[(0,Y-.10,.455+z),(0,Y-.115,.42+z),(.022,Y-.118,.385+z),(.012,Y-.118,.355+z),(-.018,Y-.118,.355+z),(-.026,Y-.118,.378+z)],.0095,M["steel"],8,res=4),box("rd",(.325,Y-.02,.485+z),(.022,.05,.085),M["red"],.006,2)]
for s in(1,-1):
    I+=[box("sq",(s*.43,Y-.008,.482+z),(.13,.02,.075),M["black"],.006,2),cyl("sb",(s*.43,Y-.022,.482+z),(s*.43,Y-.008,.482+z),.014,M["steel"],12)]
    for x in(.17,): I.append(cyl("st",(s*x,Y+.03,.318+z),(s*x,Y+.03,.43+z),.0125,M["steel"],12))
# ---- roof rack: two long rails, slats across, feet, a lip in front
top=1.655+z;ry0,ry1,rw=-.50,1.28,.655;zr=top+.062;K=M["rack"]
for s in(1,-1):
    I.append(box("rl",(s*rw,(ry0+ry1)/2,zr),(.045,ry1-ry0,.052),K,.012,2))
    for y in(-.16,.42,1.0): I+=[box("ft",(s*(rw-.075),y,top-.005),(.05,.09,.085),K,.010,2),box("fb",(s*(rw-.05),y,top+.035),(.09,.06,.018),K,.004,1)]
I+=[box("rf",(0,ry0,zr),(2*rw+.045,.05,.052),K,.012,2),box("rb",(0,ry1,zr),(2*rw+.045,.045,.052),K,.012,2),box("lip",(0,ry0-.03,zr-.032),(2*rw-.06,.012,.075),K,.004,1,(-.45,0,0))]
n=11
for i in range(n): I.append(box("sl",(0,ry0+(ry1-ry0)*(i+1)/(n+1),zr+.012),(2*rw-.02,.082,.018),K,.004,1))
zt=zr+.022
# the spare wheel lies in front, boxes and two cans behind it, the rolled awning along his left side
sp=join(tyre()+rim(False),"spare");xf([sp],Matrix.Translation((-.10,ry0+R+.02,zt+TW/2+.004))@Matrix.Rotation(math.radians(-1.5),4,"X")@Matrix.Rotation(-math.pi/2,4,"Y"));I.append(sp)
I+=[box("sb1",(-.10,ry0+R+.02,zt+TW+.004),(.62,.035,.006),M["sack"],.002,1),box("sb2",(-.10,ry0+R+.02,zt+TW+.004),(.035,.62,.006),M["sack"],.002,1)]
def case(x,y,w,d,h,m):
    L=[box("c",(x,y,zt+h*.41),(w,d,h*.82),m,.018,2),box("cl",(x,y,zt+h*.90),(w+.024,d+.024,h*.2),m,.016,2)]
    for i in(-1,0,1): L.append(box("cr",(x+i*w*.3,y,zt+h*.38),(.026,d+.018,h*.62),m,.005,1))
    for i in(-1,1): L+=[box("ct",(x+i*w*.22,y-d/2-.014,zt+h*.80),(.05,.014,.07),M["matt"],.004,1),box("hd",(x+i*(w/2+.014),y,zt+h*.62),(.02,.13,.03),M["matt"],.006,2)]
    return L
I+=case(-.30,.60,.52,.30,.24,M["case"])+case(-.30,.93,.52,.30,.24,M["case"])
for y in(.60,.93):
    for x in(-.42,-.18): I.append(box("latch",(x,y-.162,zt+.20),(.045,.014,.075),M["steel"],.004,2))
# the big box behind, with straps moulded over it
I+=[box("bx",(.30,1.02,zt+.20),(.44,.40,.40),M["case"],.05,4),box("bx2",(.30,1.02,zt+.345),(.455,.415,.012),M["matt"],.004,1)]+[box("bs",(.30+i*.13,1.02,zt+.20),(.05,.42,.42),M["case"],.045,4) for i in(-1,1)]
I+=[box("bag",(.30,.62,zt+.075),(.40,.30,.15),M["sack"],.055,4),tube("strap",[(.11,.62,zt+.02),(.13,.62,zt+.152),(.30,.62,zt+.158),(.47,.62,zt+.152),(.49,.62,zt+.02)],.011,M["matt"],6)]
# two sand boards standing along his right side
for k,x in enumerate((-.735,-.775)):
    B=[box("sbd",(x,.02,zt+.135),(.022,1.02,.31),M["board"],.010,2)]
    for r_ in range(4):
        zz=zt+.035+r_*.066
        for y in [-.40+i*.035 for i in range(25)]: B.append(cyl("stud",(x-.009,y,zz),(x-.022,y,zz),.0068,M["board"],6))
        if r_<3: B.append(box("bar",(x-.012,.02,zz+.033),(.022,.80,.026),M["board"],.008,2))
    for y in(-.30,-.10,.14,.34):
        for e in(0,1): B.append(box("hole",(x-.0085,y,zt+(.004 if e else .266)),(.010,.085,.026),M["void"],.006,1))
    I+=B if k else B[:1]
    if not k: [bpy.data.objects.remove(q) for q in B[1:]]
for y in(-.42,.46): I+=[cyl("pin",(-.68,y,zt+.135),(-.812,y,zt+.135),.012,M["steel"],10),lathe("knob",[(.030,0),(.032,.008),(.024,.020),(0,.022)],M["matt"],14,"X",(-.822,y,zt+.135)),box("arm_",(-.70,y,zt+.05),(.03,.035,.24),K,.005,1)]
# a spade behind them
sy=.70;I+=[tube("shaft",[(-.735,sy,zt+.05),(-.735,sy+.62,zt+.05)],.0145,M["spade"],12),tube("grip",[(-.735,sy+.62,zt+.05),(-.735,sy+.66,zt+.085),(-.735,sy+.72,zt+.085),(-.735,sy+.72,zt+.015),(-.735,sy+.66,zt+.015),(-.735,sy+.62,zt+.05)],.0105,M["matt"],8)]
g=[[(-.745-.03*(1-((j-2)/2)**2)+.02*(i/5),sy+.03-.27*i/5,zt+.05+(j-2)*.052*(1 if i<4 else .93 if i<5 else .70)) for j in range(5)] for i in range(6)]
V_=[p for q in g for p in q];F_=[[i*5+j,i*5+j+1,i*5+j+6,i*5+j+5] for i in range(5) for j in range(4)];n_=len(V_);V_+=[(x+.004,y,zz) for x,y,zz in V_];F_+=[[n_+a for a in reversed(f)] for f in F_];F_=[f[::-1] for f in F_]
I.append(new("blade",V_,F_,M["spade"]))
for y in(.80,1.12): I.append(box("clip",(-.725,y,zt+.045),(.045,.03,.06),M["matt"],.008,2))
aw=[(.765,-.02+i*.1475,zt-.005+.004*math.sin(i*2.1)) for i in range(11)]
I+=[tube("aw",aw,.072,M["sack"],24,res=2),box("aws",(.765,.72,zt+.078),(.055,1.45,.012),M["matt"],.004,1),box("awt",(.838,.10,zt+.01),(.012,.10,.05),M["red"],.003,1)]
for y in(.25,.72,1.2): I+=[box("ab",(.70,y,zr+.004),(.10,.045,.012),K,.003,1),lathe("as",[(.077,-.014),(.0775,.014)],M["matt"],18,"Y",(.765,y,zt-.003))]
# ---- inside
fb,le,ac=M["inner"],M["leather"],M["stitch"]
def bucket(x):
    y,b=-.02,.725+z-.085;L=[box("s",(x,y,b),(.52,.54,.15),le,.05,3,(.08,0,0)),box("b",(x,y+.33,b+.35),(.48,.13,.68),le,.05,3,(-.25,0,0)),box("hr",(x,y+.44,b+.76),(.26,.09,.18),le,.035,3,(-.2,0,0)),box("sp",(x,y,b+.076),(.24,.40,.012),ac,.004,1,(.08,0,0)),box("bp",(x,y+.255,b+.36),(.24,.012,.42),ac,.004,1,(-.25,0,0)),box("ba",(x,y,b-.14),(.44,.44,.16),fb,.02,1)]
    for s in(1,-1): L+=[box("w",(x+s*.235,y,b+.05),(.08,.50,.12),fb,.03,2,(.08,0,0)),box("w2",(x+s*.22,y+.27,b+.295),(.075,.14,.43),fb,.03,2,(-.25,0,0))]
    return L
I+=bucket(.38)+bucket(-.38)
I+=[box("bench",(0,.86,.60+z),(1.42,.52,.18),le,.05,3,(.08,0,0)),box("bbk",(0,1.18,.92+z),(1.42,.14,.62),le,.05,3,(-.32,0,0)),box("floor",(0,-.0,.30+z),(1.62,2.7,.03),M["void"]),box("tun",(0,-.05,.45+z),(.24,1.65,.32),fb,.05,3),box("arm",(0,.12,.66+z),(.22,.42,.12),le,.03,3),box("sh",(0,-.42,.63+z),(.20,.34,.05),M["black"],.02,2,(.22,0,0)),
 box("fire",(0,-1.12,.68+z),(1.6,.03,.84),fb),box("shelf",(0,1.62,1.10+z),(1.30,.72,.03),fb,.01,1),box("rback",(0,1.40,.70+z),(1.42,.03,.80),fb)]
M["thread"]=mat("seat_thread",(.33,.24,.72),.6);sv=M["steel"];W=CP.frame((.38,-.42,1.015+z),26);c_,p_=CP.aim((.38,-.06,1.43),W,.182,.70,-.738);F=CP.frame(c_,p_);PAN=[(c_,p_,0)];arc=np.append(np.insert(np.linspace(-.75,.75,31),0,-.824),.824);hu=lambda x:.016*math.exp(-((x-.38)/.215)**4)
I+=[CP.band("dash",arc,lambda x:[(-1.22+.08*(x/.8)**2,1.195),(-1.06,1.222+hu(x)*.6),(-.90,1.222+hu(x)),(-.815,1.206+hu(x)),(-.785,1.172+hu(x)*.8)],fb),CP.band("dashl",arc,lambda x:[(-.786,1.173+hu(x)*.8),(-.778,1.166+hu(x)*.7),(-.779,1.160+hu(x)*.7),(-.786,1.155)],M["black"]),
 CP.band("dashm",arc,lambda x:[(-.785,1.158),(-.772,1.125),(-.772,1.050),(-.790,1.005)],le),CP.band("dashu",arc,lambda x:[(-.789,1.007),(-.85,.955),(-.90,.88),(-.98,.80)],fb),*[tube("thr",[(x,-.7715,h) for x in arc],.0012,M["thread"],6) for h in (1.112,1.062)]]
I+=CP.put([CP.shell("hood",CP.poly([(-.172,.066),(.172,.066),(.158,-.066),(-.158,-.066)],.016),.010,-.12,.020,fb,.16),CP.pad("hback",CP.poly([(-.163,.057),(.163,.057),(.149,-.057),(-.149,-.057)],.010),-.030,-.0015,M["void"],.001)],F)
I+=[CP.side("stack",[(-.92,1.150),(-.772,1.150),(-.748,1.040),(-.655,.876),(-.585,.815),(-.36,.800),(-.10,.795),(-.06,.70),(-.92,.70)],.300,fb,.012)]
for c_,p_ in (((0,-.752,1.098),12),((0,-.690,.955),30)): S=CP.frame(c_,p_);PAN.append((S@Vector((0,0,.0016)),p_,0));I+=CP.put([CP.shell("scf",CP.slot(.292,.122,.010),.0035,-.02,.0025,sv),CP.pad("scr",CP.slot(.286,.116,.008),-.02,0,M["black"],.001)],S)
S=CP.frame((0,-.455,.807),83);I+=CP.put([CP.pad("tam",CP.poly([(-.092,.075),(.092,.075),(.080,-.085),(-.080,-.085)],.014),-.02,.004,sv,.003),CP.pad("tami",CP.poly([(-.084,.067),(.084,.067),(.073,-.077),(-.073,-.077)],.011),-.01,.0055,M["black"],.001),CP.pad("flap",CP.poly([(-.017,.036),(.017,.036),(.020,-.020),(-.020,-.020)],.004),.0,.017,M["red"],.003)]
 +[CP.pad("tl",CP.poly([(t*.030,.040),(t*.064,.044),(t*.058,-.022),(t*.032,-.022)],.005),.0,.024,sv,.004) for t in (1,-1)]+[box("tb",(-.036+i*.024,-.052,.006),(.019,.018,.006),M["steel"],.002,2) for i in range(4)],S)
hexa=lambda w,h:CP.poly([(-w/2,0),(-w/2+h*.55,h/2),(w/2-h*.55,h/2),(w/2,0),(w/2-h*.55,-h/2),(-w/2+h*.55,-h/2)],.004)
for t in (1,-1): I+=CP.put(CP.vent(hexa(.150,.062),sv,M["void"],3),CP.frame((t*.690,-.768,1.088),6))+CP.put(CP.vent(hexa(.128,.030),sv,M["void"],1),CP.frame((t*.075,-.783,1.186),22))+CP.door(t,t*.826,-.52,.66+z,sv,sv,M["black"],.085)
I+=CP.stalks(W,fb,sv)+[box(n,(s*x,y,.62+z),(w,l,.90),fb) for s in (1,-1) for n,x,y,w,l in (("well",.744,-1.04,.02,.48),("jamb",.825,-.958,.16,.02))]
I+=[box("kick",(s*.729,-.94,.66+z),(.05,.30,.80),fb,.01,1) for s in(1,-1)]
for s in(1,-1):
    for y,l in((-.36,1.05),(.72,.80)): I+=[box("card",(s*.845,y,.825+z),(.035,l,.67),fb,.015,2),box("ar",(s*.81,y+.04,.83+z),(.07,l*.55,.06),le,.02,2),box("pull",(s*.815,y-.25,.90+z),(.03,.12,.03),M["steel"],.008,2)]
for o in I:
    if o.name.split(".")[0] not in("spare",): smooth(o,40)
print("made",sum(map(ntri,I)))
# the light of the tail lamps: a line that forks at the corner. The model has its lamps deep behind black glass, where nobody sees them shine
from mathutils.bvhtree import BVHTree
gv,gf=[],[]
for o in body:
    for p in o.data.polygons:
        if o.data.materials[p.material_index]==M["smoke"]: gf.append(tuple(range(len(gv),len(gv)+len(p.vertices))));gv+=[o.matrix_world@o.data.vertices[i].co for i in p.vertices]
T=BVHTree.FromPolygons(gv,gf)
def on(x,h):
    q,n,_,_=T.ray_cast(Vector((x,3,h+LIFT)),Vector((0,-1,0)))
    return q+Vector((0,.002,0)) if q else None
for s in (1,-1):
    for pts in ([(.40,1.103),(.52,1.103),(.64,1.100),(.70,1.100)],[(.70,1.100),(.76,1.115),(.81,1.123),(.845,1.128)],[(.70,1.100),(.75,1.082),(.80,1.062),(.835,1.045)]):
        q=[on(s*(pts[i][0]+(pts[i+1][0]-pts[i][0])*t),pts[i][1]+(pts[i+1][1]-pts[i][1])*t) for i in range(3) for t in (0,.25,.5,.75)]+[on(s*pts[3][0],pts[3][1])]
        q=[v for v in q if v];print("tail line",len(q));I.append(tube("led",[tuple(v) for v in q],.0055,M["tail"],8));smooth(I[-1],60)
b=join(body+lips+I,"body");print("body",ntri(b),bb(b));uvatlas(b)
st=CP.wheel(CP.urus_wheel(M),W,PAN)
if not os.environ.get("NOBAKE"): bake_wear(b,"urus",1024,.35,amount=.5,ao_dist=.35,fine=3)
export(OUT+"/urus.glb",[b,st]+V)
