import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
reset();ms=imp(W+"/raw/e86a62f4.glb");O={o.name:o for o in ms}
S=7.3/7.083;lo,hi=bb(ms);xf(ms,Matrix.Scale(S,4)@Matrix.Translation((.012,-(lo.y+hi.y)/2,-lo.z)));cy=(lo.y+hi.y)/2
for o in ms: weld(o,1e-4);smooth(o,30)
hull=O["Object_8"];hull.data.materials[0].name="hull";pt=mat("paint",(.04,.17,.30),.5);bp=mat("bed_paint",(.42,.10,.05),.6);orn=mat("ornament",(1,1,1),.55)
O["Object_10"].data.materials[0].name="tarp";setm(O["Object_6"],bp)
yb=(-2.33-cy)*S;pr=lambda c:c.y<yb and c.z>.93*S
print("cab faces",face_mat(hull,lambda c,n,p:pr(c) and not(abs(c.x)<.5 and c.z<1.0),pt))
# lamps from the glass sheet: two round front lamps -> headlight, rest glass
g=O["Object_4"];g.data.materials[0].name="glass";hl=mat("headlight",(.7,.72,.70),.15,.3)
face_mat(g,lambda c,n,p:c.z<1.45*S,hl)
tl=mat("taillight",(.45,.012,.01),.3);yr=max(v.co.y for v in hull.data.vertices)
L=[box("t",(s*1.0,yr+.01,.95),(.30,.04,.11),tl,.012,1) for s in(1,-1)]
# painted ornament boards on the bed sides, tail and a crown over the cab
bl,bh=bb(O["Object_6"]);print("bed",bl,bh)
def board(y0,y1,z0,z1,x,rep,ax="x"):
    V=[(x,y0,z0),(x,y1,z0),(x,y1,z1),(x,y0,z1)] if ax=="x" else [(y0,x,z0),(y1,x,z0),(y1,x,z1),(y0,x,z1)]
    return new("board",V,[(0,1,2,3)],orn,[(0,0),(rep,0),(rep,1),(0,1)])
B=[]
zs=(1.53,1.98)
for s in(1,-1): B.append(board(bl.y+.05,bh.y-.05,zs[0],zs[1],s*(max(abs(bl.x),bh.x)+.012),1.5))
B.append(board(-1.15,1.15,zs[0],zs[1],bh.y+.03,.75,"y"))
cl=[v.co for v in hull.data.vertices if v.co.y<yb-.9 and v.co.z>2.0*S];zt=max(c.z for c in cl if abs(c.x)<.9);yf=min(c.y for c in cl if c.z>zt-.12);print("cab top",zt,yf,"yb",yb)
n=24;Vv=[];U=[]
for i in range(n+1):
    t=-1+2*i/n;h=.16+.24*(1-abs(t)**2.2)+.03*math.cos(i*math.pi);x=t*1.12;Vv+=[(x,yf+.10+.10*abs(t)**2,zt-.03),(x,yf+.02+.10*abs(t)**2,zt-.03+h)];U+=[(i/n*.75,.0),(i/n*.75,1)]
B.append(new("crown",Vv,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)],orn,U))
# wheels
P=split(O["Object_5"]);Wh={};ax=[]
for q in P:
    lo,hi=bb(q);c=(lo+hi)/2;d=hi-lo
    if d.x>.6: ax.append(q);continue
    r=[(abs(c.y-(y-cy)*S),nm,(y-cy)*S) for y,nm in((-2.865,"f"),(.445,"m"),(1.815,"r"))];r.sort()
    if r[0][0]<.6*S and abs(c.x)>.5: Wh.setdefault("wheel_"+r[0][1]+("l" if c.x>0 else "r"),[]).append((q,r[0][2]))
    else: ax.append(q)
V=[]
for k,l in Wh.items():
    w=join([q for q,_ in l],k);lo,hi=bb(w);w.data.materials[0].name="wheel";origin(w,(((lo.x+hi.x)/2),l[0][1],(lo.z+hi.z)/2));V.append(w)
b=join([hull,O["Object_4"],O["Object_6"],O["Object_10"]]+L+B+ax,"body")
export(OUT+"/truck.glb",[b]+V)
