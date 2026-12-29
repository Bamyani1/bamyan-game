"""Car bodies cut out of one skin: windows, lamps, vents and seams are flat outlines cut out of a grid of points, used by v_utopia.py and v_patrol.py. Needs shapely and mapbox_earcut."""
from lib import *
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import Polygon,LineString,Point,box as rect
from shapely.ops import unary_union
from shapely import affinity
def pchip(x,X,Y):
    h=np.diff(X);d=np.diff(Y)/h;m=np.zeros(len(X));m[0],m[-1]=d[0],d[-1]
    for i in range(1,len(X)-1): m[i]=0 if d[i-1]*d[i]<=0 else (h[i-1]+h[i])/(h[i-1]/d[i-1]+h[i]/d[i])
    i=np.clip(np.searchsorted(X,x)-1,0,len(h)-1);t=(x-X[i])/h[i];return Y[i]*(1+2*t)*(1-t)**2+h[i]*m[i]*t*(1-t)**2+Y[i+1]*t*t*(3-2*t)+h[i]*m[i+1]*t*t*(t-1)
class Skin:
    def __init__(s): s.V=[];s.N=[];s.K={};s.F=[];s.T=[];s.C=[]
    def v(s,p,n):
        k=tuple(np.round(np.asarray(p)*2e5).astype(int));i=s.K.get(k)
        if i is None: i=s.K[k]=len(s.V);s.V.append(np.asarray(p,float));s.N.append(np.asarray(n,float))
        return i
    def cut(s,poly,ax,tag,ok=lambda c,n,f:True,only=None):
        """What lies inside the outline, seen along one axis (ax: the two others), gets the tag."""
        out=[];T=[];C=[];pb=poly.bounds
        from shapely.prepared import prep;pp=prep(poly)
        for f,t,c in zip(s.F,s.T,s.C):
            P=np.array([s.V[i] for i in f]);q=P[:,ax];lo,hi=q.min(0),q.max(0)
            if (only and t not in only) or lo[0]>pb[2] or hi[0]<pb[0] or lo[1]>pb[3] or hi[1]<pb[1] or not ok(P.mean(0),sum(s.N[i] for i in f),c): out.append(f);T.append(t);C.append(c);continue
            tr=Polygon(q)
            if tr.area<1e-10 or not pp.intersects(tr): out.append(f);T.append(t);C.append(c);continue
            if pp.contains(tr): out.append(f);T.append(tag);C.append(c);continue
            A=np.array([[q[0][0],q[1][0],q[2][0]],[q[0][1],q[1][1],q[2][1]],[1,1,1]]);inv=np.linalg.inv(A);Nn=np.array([s.N[i] for i in f]);want=np.cross(P[1]-P[0],P[2]-P[0])
            for g,tt in ((tr.intersection(poly),tag),(tr.difference(poly),t)):
                for e in getattr(g,"geoms",[g]):
                    if e.geom_type!="Polygon" or e.area<1e-10: continue
                    ix=[]
                    for a,b,d in tri(e)[1]:
                        ids=[]
                        for w in (a,b,d): l=inv@np.array([*tri_pts[w],1]);nn=l@Nn;ids.append(s.v(l@P,nn/np.linalg.norm(nn)))
                        if len(set(ids))<3: continue
                        if np.dot(np.cross(s.V[ids[1]]-s.V[ids[0]],s.V[ids[2]]-s.V[ids[0]]),want)<0: ids=ids[::-1]
                        ix.append(ids)
                    out+=ix;T+=[tt]*len(ix);C+=[c]*len(ix)
        s.F,s.T,s.C=out,T,C
    def take(s,*tags):
        """faces of these tags: [corners], [normals], faces"""
        ix={};V=[];N=[];F=[]
        for f,t in zip(s.F,s.T):
            if t not in tags: continue
            g=[]
            for i in f:
                if i not in ix: ix[i]=len(V);V.append(s.V[i]);N.append(s.N[i])
                g.append(ix[i])
            F.append(g)
        return np.array(V).reshape(-1,3),np.array(N).reshape(-1,3),F
tri_pts=None
def tri(e):
    global tri_pts
    R=[np.array(r.coords)[:-1] for r in (e.exterior,*e.interiors)];tri_pts=np.vstack(R);I=earcut.triangulate_float64(tri_pts,np.cumsum([len(r) for r in R]).astype(np.uint32));return tri_pts,np.array(I).reshape(-1,3)
def rnd(p,r,closed=True): q=Polygon(p);return q.buffer(-r,quad_segs=6).buffer(2*r,quad_segs=6).buffer(-r,quad_segs=6)
def spl(p,n=8,closed=True):
    p=np.array(p,float);k=len(p);out=[]
    for i in range(k if closed else k-1):
        a,b,c,d=(p[(i+j)%k] if closed else p[min(max(i+j,0),k-1)] for j in(-1,0,1,2))
        for t in np.linspace(0,1,n,endpoint=False): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed: out.append(p[-1])
    return out
def loft(name,R,m,closed=False,caps=False):
    """rows of points, each as long as the others"""
    k=len(R[0]);V=[tuple(p) for r in R for p in r];F=[]
    for i in range(len(R)-1):
        for j in range(k if closed else k-1): F.append((i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j))
    if caps: F+=[tuple(range(k))[::-1],tuple(range((len(R)-1)*k,len(R)*k))]
    o=new(name,V,F,m);weld(o,1e-5,True);smooth(o,40);return o
def slab(name,poly,yf,d,m):
    """A flat outline (out, up) laid on a surface yf(x), d thick to the front."""
    out=[]
    for e in getattr(poly,"geoms",[poly]):
        e=e.simplify(.0008).segmentize(.05);P,I=tri(e);V=[(x,yf(x),z) for x,z in P]+[(x,yf(x)-d,z) for x,z in P];n=len(P);F=[tuple(t) for t in I]
        F=[f if (lambda a,b:a[0]*b[1]-a[1]*b[0])(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]])<0 else f[::-1] for f in F];s=0
        for r in (e.exterior,*e.interiors):
            c=len(r.coords)-1;F+=[(s+i,s+(i+1)%c,n+s+(i+1)%c,n+s+i) for i in range(c)];s+=c
        o=new(name,V,F,m);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();smooth(o,40);out.append(o)
    return out
def finish(o):
    n=o.get("n");me=o.data
    if n is None:
        q=[tuple(c.vector) for c in me.corner_normals]
    else: v=np.array(n).reshape(-1,3);q=[tuple(v[l.vertex_index]) for l in me.loops]
    return q
def twin(o):
    me=o.data.copy();p=bpy.data.objects.new(o.name+"_m",me);bpy.context.scene.collection.objects.link(p);q=np.array(finish(o))
    me.transform(Matrix.Diagonal((-1,1,1,1)));me.flip_normals();at=[]
    for f in me.polygons: at+=list(f.loop_indices)
    # flipping turns the order of the corners round: the first stays
    w=np.empty_like(q)
    for f in o.data.polygons:
        i=list(f.loop_indices);w[i]=q[[i[0]]+i[:0:-1]]
    w[:,0]*=-1;p["l"]=w.ravel().tolist();return p
def outward(o):
    """Pieces that are only seen from behind are turned round: the game draws a back as lining."""
    from mathutils.bvhtree import BVHTree
    me=o.data;clear=[i for i,m in enumerate(me.materials) if any(w in m.name for w in ("glass","lens","film"))];co=[v.co for v in me.vertices];solid=[tuple(p.vertices) for p in me.polygons if p.material_index not in clear];T=BVHTree.FromPolygons(co,solid);g=np.random.default_rng(3);D=g.normal(size=(64,3));D/=np.linalg.norm(D,axis=1)[:,None];D=[Vector(d) for d in D];turn=[]
    up=list(range(len(me.vertices)))
    def root(i):
        while up[i]!=i: up[i]=up[up[i]];i=up[i]
        return i
    for p in me.polygons:
        r=root(p.vertices[0])
        for v in p.vertices[1:]: up[root(v)]=r
    vote={};far=lambda c,d:(lambda q:16 if q is None else .2*q)(T.ray_cast(c,d,3)[3])
    for p in me.polygons:
        if p.material_index in clear or p.area<1e-8: continue
        n=p.normal;c=p.center;a=0
        for k in range(8): d=D[(p.index*5+k)%64];d=d if d.dot(n)>0 else -d;a+=far(c+n*.0015,d)-far(c-n*.0015,-d)
        r=root(p.vertices[0]);vote[r]=vote.get(r,0)+a*p.area
    edge={};vol={}
    for p in me.polygons:
        q=p.vertices;r=root(q[0]);vol[r]=vol.get(r,0)+p.center.dot(p.normal)*p.area
        for a,b in zip(q,list(q[1:])+[q[0]]): e=edge.setdefault(r,{});k=(min(a,b),max(a,b));e[k]=e.get(k,0)+1
    for r,e in edge.items():
        if all(v==2 for v in e.values()): vote[r]=vol[r]      # a closed body has its volume to go by
    keep=me.attributes.get("keep")
    turn=[p.index for p in me.polygons if vote.get(root(p.vertices[0]),0)<0 and not(keep and keep.data[p.index].value)]
    bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table();y=bm.loops.layers.float_vector.get("nn")
    for i in turn:
        f=bm.faces[i];f.normal_flip()
        if y:
            for l in f.loops: l[y]=-l[y]
    bm.to_mesh(me);bm.free();print(o.name,"turned",len(turn),"of",len(me.polygons))
def normals(o):
    a=o.data.attributes["nn"];q=np.empty(len(o.data.loops)*3,"f");a.data.foreach_get("vector",q);o.data.attributes.remove(a);o.data.normals_split_custom_set(q.reshape(-1,3).tolist())
# lines between the panels: a strip of paint WIDE to each side with a fine dark line on its own piece of the picture. A real gap would be thinner than a pixel and break up into dots.
WIDE=.008;LINES=[];PARTS=[]
def line(S,q,ax,ok):
    LINES.append((np.array(q),ax));S.cut(LineString(q).buffer(WIDE,cap_style="flat",join_style="mitre"),ax,f"line{len(LINES)-1}",ok,only=("paint",))
def fromskin(name,V,N,F,m):
    if not len(F): return None
    o=new(name,[tuple(p) for p in V],F,m);o["n"]=[float(q) for q in np.asarray(N).ravel()];PARTS.append(o);return o
def shift(V,N,d): return V-N*d
def push(S,tag,d,m,wall=None):
    """These faces lie d deeper, with a wall around them."""
    V,N,F=S.take(tag);L=shift(V,N,d);fromskin(tag,L,N,F,m);E={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): E[(a,b)]=1
    B=[(a,b) for a,b in E if (b,a) not in E and max(abs(V[a][0]),abs(V[b][0]))>1e-4];Q=[];W=[]
    for a,b in B: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+3,k+2,k+1])
    if W: o=new(tag+"_w",[tuple(p) for p in Q],W,wall or m);PARTS.append(o)
def seams(S,m):
    for i,(q,ax) in enumerate(LINES):
        V,N_,F=S.take(f"line{i}");P=V[:,ax];a,d=q[:-1],np.diff(q,axis=0);d=np.where(np.abs(d).sum(1)[:,None]<1e-9,1e-9,d);w=P[:,None]-a;t=np.clip((w*d).sum(2)/(d*d).sum(1),0,1);g=w-t[...,None]*d;h=np.hypot(g[...,0],g[...,1]);k=h.argmin(1);j=np.arange(len(P))
        o=fromskin("line",V,N_,F,m);o.data.attributes.new("ln","FLOAT","POINT").data.foreach_set("value",(np.sign(d[k,0]*w[j,k,1]-d[k,1]*w[j,k,0])*h[j,k]/WIDE).astype("f"))
def sheet(b,RES):
    """Lays the body out on its picture; the last columns hold the panel line: across it, 1 pixel is half a millimetre."""
    uvatlas(b);L0=RES-26;me=b.data;u=np.empty(len(me.loops)*2,"f");me.uv_layers[0].uv.foreach_get("vector",u);u=u.reshape(-1,2);u[:,0]*=(L0-26)/RES
    z=np.empty(len(me.vertices),"f");me.attributes["ln"].data.foreach_get("value",z);v=np.empty(len(me.loops),"i");me.loops.foreach_get("vertex_index",v)
    for q in me.polygons:
        if me.materials[q.material_index].name=="paintline":
            for i in q.loop_indices: u[i]=((L0+np.clip(z[v[i]],-1,1)*15)/RES,.5)
    me.uv_layers[0].uv.foreach_set("vector",u.ravel())
def drawline(name,RES,w=1):
    """Draws the panel line into the baked pictures."""
    L0=RES-26;x=np.abs(np.arange(RES)+.5-L0);k=np.clip((x/w-3.2)/2.4,0,1);g=(.02+.98*k)*(1-.12*np.clip(1-(x-3)/9,0,1))
    for n,c in (("col",np.stack([g]*3,1)),("arm",np.stack([.35+.65*k,.8-.62*k,.25*k],1))):
        im=bpy.data.images.load(f"{OUT}/{name}_{n}.png");a=np.empty(RES*RES*4,"f");im.pixels.foreach_get(a);a=a.reshape(RES,RES,4);a[:,L0-24:,:3]=c[L0-24:];im.pixels.foreach_set(a.ravel());im.save()
