"""Light truck of the valleys: cab, seats, dash and chassis from the CC BY model "Fuso Canter" by raedalmaharmah6 (docs/credits/v3_vehicles.json), $PROPS_W/raw/2b58376d.glb; its box, badges and rims go, it sits on the left at the wheel now. The painted steel bed with its hoops and chains is ours, after the trucks on the road between Kabul and Bamyan.
PEEK=1: no baking. Then: finish.mjs build/canter.glb canter.glb '{"max":2048,"tex":{"tyre_":{"col":"tyre_dust.png","nor":"tyre_nor.png","arm":"tyre_arm.png","color":[0.055,0.055,0.053,1]},"disc":{"col":"rimc_col.png","arm":"rimc_arm.png"},"*":{"col":"canter_col.png","arm":"canter_arm.png"}},"skip":["glass","headlight","reverse"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from body import *
PEEK=os.environ.get("PEEK");reset()
M=dict(paint=mat("paint",(.78,.77,.75),.48),black=mat("plastic",(.030,.030,.031),.6),void=mat("void",(.012,.012,.012),.95),rubber=mat("rubber",(.014,.014,.014),.7),glass=mat("glass",(.03,.04,.04),.05,0,.34),steel=mat("steel",(.13,.12,.11),.6,.5),under=mat("chassis",(.030,.029,.028),.8),
 lamp=mat("headlight",(.70,.72,.73),.14,.3),tail=mat("taillight",(.34,.007,.006),.2),ind=mat("indicator",(.72,.20,.015),.22),back=mat("reverse",(.6,.6,.58),.2),chrome=mat("chrome",(.60,.60,.59),.26,1),low=mat("lower",(.52,.52,.50),.4,.1),inner=mat("interior",(.13,.12,.105),.9),seat=mat("seat",(.11,.045,.04),.9),floor=mat("bedfloor",(.10,.075,.05),.9),
 teal=mat("deco_teal",(.02,.33,.30),.5),white=mat("deco_white",(.62,.60,.54),.5),red=mat("deco_red",(.48,.02,.03),.5),gold=mat("deco_gold",(.66,.36,.03),.5),green=mat("deco_green",(.02,.22,.07),.5))
YF,YR,R=-2.26,1.74,.42
# ---- the free model, part by part
n=0;K={}
for o in imp(W+"/raw/2b58376d.glb"):
    weld(o,1e-4)
    for p in split(o): K[n]=(p,o.name[7:9] if p is o else p.name[7:9]);n+=1
G=dict(paint=[395,406,407],low=[440],black=[*range(384,395),*range(408,423),284,285,286,287,288,289,290,291,136,137,138,139,140,141,142,112,133,134,96,98,99,100,101,102,103,104],rubber=[312,313,308,309,310,311],inner=[88,89,90,91,92,93,94,95,105,106,107],seat=[78,79,80,81],under=[84,85,86,87,2,*range(282,284),135,*range(318,323),*range(329,335),360,359,361,362,363,364,365,366,367,368,369,370,372,381,382,383,314,315,316,317],void=[82],ind=[302,303,306,307])
def bare(o):
    """the normals that came with the file go, faces count by themselves"""
    a=o.data.attributes.get("custom_normal")
    if a: o.data.attributes.remove(a)
keep={i:m for m,l in G.items() for i in l};C=[]
Mx=Matrix(((0,-1,0,-1.147),(-1,0,0,0),(0,0,1,0),(0,0,0,1)))
for i,(p,_) in K.items():
    if i not in keep: bpy.data.objects.remove(p);continue
    p.data.transform(Mx);bare(p);setm(p,M[keep[i]]);C.append(p)
for i,t in ((395,5600),(312,420),(313,120),(308,120),(309,120),(310,240),(311,240),(88,420),(89,90),(90,160),(91,90),(92,160),(79,420),(78,300),(137,700),(440,560),(384,560),(284,160),(287,160),(81,160),(80,120)):
    p=K[i][0]
    if ntri(p)>t: deci(p,t,False)
for i in keep:
    p=K[i][0]
    if keep[i] in ("under","black","inner","ind") and ntri(p)>110: deci(p,110,False)
for p in C: smooth(p,38)
CAB=BVHTree.FromPolygons([tuple(v.co) for v in K[395][0].data.vertices],[tuple(f.vertices) for f in K[395][0].data.polygons])
I=[];add=lambda *o:(I.extend(o),o[0])[1]
def grid(name,f,us,vs,m,flip=False):
    V=[f(u,v) for v in vs for u in us];k=len(us);F=[(j*k+i,j*k+i+1,(j+1)*k+i+1,(j+1)*k+i) for j in range(len(vs)-1) for i in range(k-1)];return new(name,V,[f[::-1] for f in F] if flip else F,m)
ws=lambda x,z:(x*(1-.075*(z-1.5)/.75),-3.375+.425*(z-1.52)/.75+.022*(abs(x)/.9)**3,z);add(grid("wind",ws,np.linspace(-.93,.93,9),np.linspace(1.50,2.27,4),M["glass"]))
sd=lambda z:1.012 if z<1.4 else 1.012-.112*((z-1.4)/.86)
for s in (1,-1):
    P=[(-3.30,1.36),(-2.70,1.36),(-2.56,1.60),(-1.98,1.60),(-1.98,2.20),(-2.86,2.20)];o=new("side",[(s*(sd(z)-.045),y,z) for y,z in P],[tuple(range(6)) if s>0 else tuple(range(6))[::-1]],M["glass"]);add(o)
add(new("rear",[(x,-1.735,z) for x,z in ((-.44,1.93),(.44,1.93),(.44,2.21),(-.44,2.21))],[(3,2,1,0)],M["glass"]))
# grille bars and round emblem in the middle, name left out
add(lathe("emb",[(0,-.012),(.040,-.008),(.050,.004)],M["chrome"],20,"Y",(0,-3.475,1.075)),box("plb",(0,-3.470,.505),(.56,.012,.13),M["black"],.004,1))
bpy.context.view_layer.update();DG=bpy.context.evaluated_depsgraph_get()
def before(x,z): return min(h[1].y for h in (bpy.context.scene.ray_cast(DG,Vector((x+a*.085,-6,z+b*.085)),Vector((0,1,0))) for a in (-1,0,1) for b in (-1,0,1)) if h[0])
LY={x:max(-3.46,before(x,.76)) for x in (.60,.80,-.60,-.80)}
for x,y in LY.items(): add(lathe("lens",[(0,-.026),(.035,-.023),(.062,-.015),(.082,-.002)],M["lamp"],22,"Y",(x,y,.76)),lathe("lring",[(.080,-.004),(.092,-.010),(.098,.030)],M["chrome"],24,"Y",(x,y,.76)))
# ---- bed: painted planks on a steel frame
HW,Y0,Y1,FZ,TOPZ=1.085,-1.60,3.42,.985,2.10
def planks(z0,z1,k):
    """profile of pressed steel: plank, groove, plank"""
    h=(z1-z0)/k;return [(z0+i*h,z0+(i+1)*h) for i in range(k)]
def face(name,rect_,layers,P,place,flip=False):
    """a wall of planks with a painted pattern: layers from the bottom up [(material, outline)], P the planks, place(u,z,depth) puts a point"""
    L=[];rest=rect_
    for m,g in layers[::-1]: L.append((m,g.intersection(rest)));rest=rest.difference(g)
    L.append(("paint",rest))
    for m,g in L:
        V=[];F=[]
        for a,b in P:
            for z0,z1,d0,d1 in ((a,a+.010,.008,0),(a+.010,b-.010,0,0),(b-.010,b,0,.008)):
                q=g.intersection(rect(-9,z0,9,z1))
                for e in getattr(q,"geoms",[q]):
                    if e.geom_type!="Polygon" or e.area<1e-6: continue
                    pts,T=tri(e);k=len(V);V+=[place(u,z,d0+(d1-d0)*(z-z0)/(z1-z0)) for u,z in pts]
                    for t in T:
                        A,B_,C_=(pts[i] for i in t);ccw=(B_[0]-A[0])*(C_[1]-A[1])-(B_[1]-A[1])*(C_[0]-A[0])>0;F.append(tuple(k+int(i) for i in (t if ccw!=flip else t[::-1])))
        if F: o=new(name,V,F,M[m]);weld(o,1e-5);smooth(o,25);add(o)
def star(x,y,r,k=8,q=.45): return Polygon([(x+math.cos(i*math.pi/k)*(r if i%2==0 else r*q),y+math.sin(i*math.pi/k)*(r if i%2==0 else r*q)) for i in range(2*k)])
def hills(u0,u1,z0,h,n,s=0):
    p=[(u0,z0)];w=(u1-u0)/n
    for i in range(n): p+=[(u0+(i+.5)*w,z0+h*(1 if (i+s)%2 else .72)),(u0+(i+1)*w,z0+.10*h)]
    return Polygon(p+[(u1,z0),(u0,z0)]).buffer(0)
U0,U1=Y0,Y1;wall=rect(U0,1.13,U1,TOPZ);BAYS=np.linspace(U0,U1,6)
lay=[]
for a,b in zip(BAYS,BAYS[1:]):
    c=(a+b)/2;d=Polygon([(a+.10,1.615),(c,1.99),(b-.10,1.615),(c,1.24)]);lay+=[("white",d.buffer(.030,join_style="mitre")),("teal",d),("white",star(c,1.615,.190,8,.6)),("red",star(c,1.615,.150,8,.55)),("gold",Point(c,1.615).buffer(.045,quad_segs=4))]
    for p,q in (((a+.06,1.17),(1,1)),((b-.06,1.17),(-1,1)),((a+.06,2.06),(1,-1)),((b-.06,2.06),(-1,-1))): lay.append(("green",Polygon([p,(p[0]+q[0]*.26,p[1]),(p[0],p[1]+q[1]*.24)])))
P=planks(1.13,TOPZ,7);sidew=lambda s:(lambda u,z,d:(s*(HW-d),u,z))
for s in (1,-1): face("wall",wall,lay,P,sidew(s),s<0)
# beam with a row of diamonds, skirt below
lay=[]
for k in range(25): c=U0+.10+k*.2008;lay+=[(("gold","white","red")[k%3],Polygon([(c-.070,1.055),(c,1.095),(c+.070,1.055),(c,1.015)]))]
for s in (1,-1):
    face("beam",rect(U0,.985,U1,1.125),lay,[(.985,1.125)],lambda u,z,d,s=s:(s*(HW+.030-d*.5),u,z),s<0)
    for a,b in ((U0,1.10),(2.32,U1)): face("skirt",rect(a,.70,b,.975),[("teal",rect(a+.05,.80,b-.05,.875))],planks(.70,.975,3),sidew(s),s<0)
    add(box("bt",(s*(HW+.012),(U0+U1)/2,1.128),(.040,U1-U0,.012),M["steel"]),box("bb",(s*(HW+.012),(U0+U1)/2,.980),(.040,U1-U0,.012),M["steel"]))
    for y in BAYS: add(box("post",(s*(HW+.012),y+(.02 if y==U0 else -.02 if y==U1 else 0),1.62),(.050,.045,.99),M["paint"],.006,1))
    for y in BAYS[1:-1]:
      if not 1.10<y<2.32: add(box("post2",(s*(HW+.006),y,.835),(.030,.035,.27),M["steel"]))
    # fringe of chains
    ys=np.arange(U0+.04,U1,.105);ys=[y for y in ys if not 1.08<y<2.30]
    for a in ys: add(tube("chain",[(s*HW,a,.70),(s*(HW+.004),a+.035,.655),(s*(HW+.004),a+.07,.655),(s*HW,a+.105,.70)],.0065,M["steel"],3))
# front wall with its crown over the cab
front=lambda u,z,d:(u,Y0-.03+d,z)
face("front",rect(-HW,1.13,HW,2.42),[("teal",hills(-1.0,1.0,2.12,.24,5)),("white",hills(-.92,.92,2.12,.15,5,1)),("gold",star(0,2.345,.055,6)),("red",star(-.55,2.345,.045,6)),("red",star(.55,2.345,.045,6))],planks(1.13,2.42,9),front)
face("tailg",rect(-HW,.985,HW,TOPZ),[l for k in (-1,1) for l in (("white",Polygon([(k*.54-.44,1.56),(k*.54,1.95),(k*.54+.44,1.56),(k*.54,1.17)])),("teal",Polygon([(k*.54-.39,1.56),(k*.54,1.905),(k*.54+.39,1.56),(k*.54,1.215)])),("red",star(k*.54,1.56,.17,8,.55)),("gold",Point(k*.54,1.56).buffer(.045,quad_segs=4)))],planks(.985,TOPZ,8),lambda u,z,d:(u,Y1-d,z),True)
for x in (-HW+.02,-.02,.02,HW-.02): add(box("tp",(x,Y1+.012,1.54),(.035,.035,1.12),M["steel"],.004,1))
for z in (1.25,1.80): add(cyl("bolt",(-.16,Y1+.035,z),(.16,Y1+.035,z),.012,M["steel"],6))
# floor, inside of the walls, hoops and rails
add(box("fl",(0,(Y0+Y1)/2,1.02),(2*HW-.04,U1-U0-.02,.03),M["floor"]))
for s in (1,-1): add(grid("in",lambda u,v,s=s:(s*(HW-.020),u,v),(Y0,Y1),(1.03,TOPZ),M["inner"],s>0))
add(grid("in",lambda u,v:(u,Y0+.0,v),(-HW,HW),(1.03,2.42),M["inner"],True),grid("in",lambda u,v:(u,Y1-.02,v),(-HW,HW),(1.03,TOPZ),M["inner"]))
for y in np.linspace(Y0+.02,Y1-.02,6): add(tube("hoop",[(HW,y,TOPZ-.02),(HW,y,2.46),(HW-.05,y,2.60),(HW-.20,y,2.66),(-HW+.20,y,2.66),(-HW+.05,y,2.60),(-HW,y,2.46),(-HW,y,TOPZ-.02)],.017,M["steel"],6))
for s in (1,-1):
    for x,z in ((HW,TOPZ+.005),(HW,2.38),(HW-.20,2.665)): add(cyl("rail",(s*x,Y0,z),(s*x,Y1,z),.015,M["steel"],6))
add(cyl("rail",(0,Y0,2.665),(0,Y1,2.665),.015,M["steel"],6))
# tail: bumper beam, lamps, flaps; spare wheel under the bed
add(box("rb",(0,3.36,.62),(1.95,.07,.12),M["steel"],.008,1),box("plr",(0,3.402,.80),(.56,.014,.14),M["black"],.004,1))
for s in (1,-1):
    add(box("rbs",(s*.55,3.30,.78),(.06,.06,.30),M["steel"]),box("lb",(s*.80,3.385,.80),(.40,.05,.13),M["black"],.008,1),box("l1",(s*.90,3.412,.80),(.15,.012,.10),M["tail"],.006,1),box("l2",(s*.76,3.412,.80),(.10,.012,.10),M["ind"],.006,1),box("l3",(s*.665,3.412,.80),(.07,.012,.10),M["back"],.006,1),box("fr",(s*.84,2.30,.47),(.50,.014,.52),M["rubber"],.004,1),box("fd",(s*.84,2.312,.52),(.20,.006,.20),M["white"]))
    add(box("ra",(s*.36,1.3,.80),(.09,4.4,.10),M["under"]))
for y in np.linspace(Y0+.3,Y1-.2,7): add(box("cb",(0,y,.915),(2*HW-.06,.07,.10),M["under"]))
add(cyl("ax",(-.70,YR,.42),(.70,YR,.42),.065,M["under"],10),lathe("diff",[(0,-.17),(.10,-.15),(.17,-.05),(.17,.05),(.10,.15),(0,.17)],M["under"],16,"X",(0,YR,.42)),cyl("ax2",(-.72,YF,.40),(.72,YF,.40),.05,M["under"],8),cyl("exh",(-.62,-.9,.40),(-.62,.2,.40),.075,M["under"],10),cyl("exh2",(-.62,.2,.40),(-.80,2.45,.42),.03,M["under"],8))
for o in I: smooth(o,38) if not o.name.startswith(("wall","front","tailg","skirt","beam")) else None
AL=C+I;CT={}
for o in AL: CT[o.name.split(".")[0]]=CT.get(o.name.split(".")[0],0)+ntri(o)
print("DBG",sum(CT.values()),sorted(CT.items(),key=lambda q:-q[1])[:24])
for o in AL:
    for l in list(o.data.uv_layers): o.data.uv_layers.remove(l)
b=join(AL,"body");outward(b);uvatlas(b,.0012)
# ---- wheels: single in front, twins behind
RI=[o for o in imp(W+"/raw/2b58376d.glb") if o.name.startswith("Object_10")][0];weld(RI,1e-4);Q=split(RI);Q=sorted(Q,key=lambda o:-ntri(o))
def rim_(k,side,t):
    a=[o for o in Q if abs(ntri(o)-k)<5][0].copy();a.data=a.data.copy();bpy.context.collection.objects.link(a);a.data.transform(Mx);bare(a);lo,hi=bb([a])
    if hi.x+lo.x<0: a.data.transform(Matrix.Diagonal((-1,1,1,1)));a.data.flip_normals();lo,hi=bb([a])
    xf([a],Matrix.Translation(-(lo+hi)/2));deci(a,t,False);outward(a);setm(a,mat("disc",(.42,.40,.36),.5,.3));return a
rf_,rr_=rim_(10630,1,1300),rim_(14190,1,1700)
for o in bpy.data.objects[:]:
    if o.name.startswith("Object_") and o not in (rf_,rr_,b): bpy.data.objects.remove(o)
def tyre(x):
    T,D=tyre_of(R,1.12)
    for o in D: bpy.data.objects.remove(o)
    xf(T,Matrix.Translation((x,0,0)));return T
xf([rf_,rr_],Matrix.Diagonal((1,1.10,1.10,1)));TF,TB=.875,.845
A_=[rf_]+tyre(0);B_=[rr_]+tyre(.108)+tyre(-.108)
for r_ in (rf_,rr_): smooth(r_,35);uvatlas(r_)
st=steering((.45,-2.75,1.53),.225,math.radians(-36),M["rubber"])
if not PEEK: hide([b,st],True);J=join([rf_,rr_],"disc") if 0 else None
VV=[]
def four(parts,TR,y,l):
    k=join(parts,"wheel_"+l+"l");o=k.copy();o.name="wheel_"+l+"r";bpy.context.scene.collection.objects.link(o)
    for q,s in ((k,1),(o,-1)): q.rotation_mode="XYZ";q.location=(s*TR,y,R-.012);q.rotation_euler=(0,0,0 if s>0 else math.pi);VV.append(q)
if not PEEK:
    # both rims on one picture
    D=bpy.data.objects.new("d2",rr_.data.copy());bpy.context.scene.collection.objects.link(D);E=rf_
    sel([rf_,rr_]);bpy.context.view_layer.objects.active=rf_;bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.uv.select_all(action="SELECT");bpy.ops.uv.pack_islands(margin=.004);bpy.ops.object.mode_set(mode="OBJECT");bpy.data.objects.remove(D)
    xf([rr_],Matrix.Translation((5,0,0)));kk=[o for o in A_+B_ if o not in (rf_,rr_)];hide(kk,True);c1,c2=rf_.copy(),rr_.copy()
    for c in (c1,c2): c.data=c.data.copy();bpy.context.scene.collection.objects.link(c)
    hide([rf_,rr_],True);J=join([c1,c2],"disc");bake_wear(J,"rimc",512,.0,ao_dist=.16,amount=.0);bpy.data.objects.remove(J);hide([b,st,rf_,rr_]+kk,False);xf([rr_],Matrix.Translation((-5,0,0)))
four(A_,TF,YF,"f");four(B_,TB,YR,"r");print("body",ntri(b),bb([b]))
if not PEEK: hide(VV,True);bake_wear(b,"canter",2048,.95);hide(VV,False)
export(OUT+"/canter.glb",[b,st]+VV)
