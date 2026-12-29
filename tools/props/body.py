"""What the scripts of modelled traffic cars share: plans, skins, seams, wheels, putting together. Used by v_hatch.py."""
from skin import *
from mathutils.bvhtree import BVHTree
SIDE,TOP,FRONT=[1,2],[0,1],[0,2]
flat=lambda n,k,s=1,lim=.5:s*n[k]>lim*np.linalg.norm(n)
sm=lambda t:(lambda c:c*c*(3-2*c))(min(1,max(0,t)))
def plan(W,yf,bow,rf,yr,br,rr,n):
    """the car at one height, from the middle of the nose round the left side to the middle of the tail"""
    def end(y,b,r,s,k,c):
        cx=W-r;sl=math.atan(b*2.4/W*(cx/W)**1.4);x1=cx+r*math.sin(sl);y1=y+s*b*(x1/W)**2.4;cy=y1+s*r*math.cos(sl)
        return [(x,y+s*b*(x/W)**2.4) for x in np.linspace(0,x1,k)]+[(cx+r*math.sin(a),cy-s*r*math.cos(a)) for a in np.linspace(sl,math.pi/2,c)[1:]]
    A=end(yf,bow,rf,1,n[0],n[1]);B=end(yr,br,rr,-1,n[4],n[3]);return np.array(A+[(W,y) for y in np.linspace(A[-1][1],B[-1][1],n[2]+2)[1:-1]]+B[::-1])
def grid_normals(G,out):
    du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);l=np.linalg.norm(N,axis=2);N/=np.maximum(l,1e-12)[...,None]
    for i,j in zip(*np.where(l<1e-10)): N[i,j]=out(G[i,j])
    s=np.sign(sum((N[i,j]*out(G[i,j])).sum() for i in range(2,len(G)-2,3) for j in range(2,G.shape[1]-2,3)));return N*s
def skin_of(*grids):
    S=Skin()
    for c,(G,N) in enumerate(grids):
        for i in range(G.shape[0]-1):
            for j in range(G.shape[1]-1):
                q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];ids=[S.v(G[a]+np.array([0,0,c*3e-5]),N[a]) for a in q]
                for f in ((0,1,2),(0,2,3)) if (i+j)%2 else ((0,1,3),(1,2,3)):
                    g=[ids[k] for k in f]
                    if len(set(g))<3: continue
                    P=[S.V[k] for k in g];n=np.cross(P[1]-P[0],P[2]-P[0])
                    if np.linalg.norm(n)<1e-10: continue
                    if np.dot(n,N[i,j]+N[i+1,j+1])<0: g=g[::-1]
                    S.F.append(g);S.T.append("paint");S.C.append(c)
    return S
class Body:
    """rays against the whole skin, seams for the picture, halves and whole pieces"""
    def __init__(s,S): s.T=BVHTree.FromPolygons([tuple(v) for v in S.V],[tuple(f) for f in S.F]);s.seams=[];s.half=[];s.whole=[]
    def add(s,*o): s.half.extend(o);return o[0]
    def both(s,*o): s.whole.extend(o);return o[0]
    def sx(s,y,z,e=.8): h=s.T.ray_cast(Vector((3,y,z)),Vector((-1,0,0)))[0];return h.x if h else e
    def fy(s,x,z,k=1): h=s.T.ray_cast(Vector((max(abs(x),1e-4),-4*k,z)),Vector((0,k,0)))[0];return h.y if h else -1.7*k
    def tz(s,x,y): h=s.T.ray_cast(Vector((max(abs(x),1e-4),y,4)),Vector((0,0,-1)))[0];return h.z if h else 1.
    def seam(s,q,ax,k=1):
        q=np.array(q,float)
        for a,b in zip(q,q[1:]):
            for t in np.linspace(0,1,max(2,int(np.linalg.norm(b-a)/.004))):
                u,v=a+(b-a)*t
                h=s.T.ray_cast(*((Vector((3,u,v)),Vector((-1,0,0))) if ax==SIDE else (Vector((u,v,4)),Vector((0,0,-1))) if ax==TOP else (Vector((u,-4*k,v)),Vector((0,k,0)))))[0]
                if h: s.seams.append(h)
    def close(s,name="body"):
        for o in s.half+s.whole: smooth(o,40)
        AL=PARTS+s.half;AL+=[twin(o) for o in AL]+s.whole;CT={}
        for o in AL:
            a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");v=o.get("l") or [c for q in finish(o) for c in q];a.data.foreach_set("vector",np.array(v,"f"));k=o.name.split(".")[0].replace("_m","");CT[k]=CT.get(k,0)+ntri(o)
        print("DBG parts",len(AL),sum(CT.values()),sorted(CT.items(),key=lambda q:-q[1])[:26]);b=join(AL,name);outward(b);normals(b);uvatlas(b);s.seams+=[Vector((-p.x,p.y,p.z)) for p in s.seams];return b
def hide(l,v):
    for o in l: o.hide_render=v
def tyre_of(R,width=1.):
    """the tyre of the estate at another radius, and its rim"""
    w0=imp(W+"/cur/wagon.glb");k=[o for o in w0 if o.name.startswith("wheel_fl")][0]
    for o in w0:
        if o is not k: bpy.data.objects.remove(o)
    lo,hi=bb(k);xf([k],Matrix.Diagonal((width,R/.292,R/.292,1))@Matrix.Translation(-(lo+hi)/2));k.location=(0,0,0);T,D=[],[];sel([k]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.separate(type="MATERIAL");bpy.ops.object.mode_set(mode="OBJECT")
    for q in list(bpy.context.selected_objects):
        m=q.data.materials[q.data.polygons[0].material_index].name;q.data.materials.clear();q.data.materials.append(mat("tyre_",(.05,.05,.05),.9) if "tyre" in m else mat("void") if "void" in m else mat("disc",(.34,.335,.32),.44,.5));(T if "tyre" in m else D).append(q)
        for f in q.data.polygons: f.material_index=0
    return T,D
def wheels(parts,TR,YF,YR,z):
    k=join(parts,"wheel_fl");V=[]
    for n in ("fl","fr","rl","rr"):
        o=k if n=="fl" else k.copy();o.name="wheel_"+n
        if n!="fl": bpy.context.scene.collection.objects.link(o)
        o.location=(TR if n[1]=="l" else -TR,YF if n[0]=="f" else YR,z);o.rotation_euler=(0,0,0 if n[1]=="l" else math.pi);V.append(o)
    return V
