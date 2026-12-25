"""Helpers of guns.py. A piece of mesh is a dict: p points, n directions, uv, t triangles, and per triangle src (number of its picture set) and own (number of the part it belongs to). Axes as in the game: +z muzzle, +y up, +x left."""
import json,struct,io,subprocess,os,math,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import map_coordinates,binary_dilation,distance_transform_edt,gaussian_filter
from scipy.spatial import cKDTree
from scipy.fft import rfft2,irfft2
from PIL import Image,ImageDraw
HERE=os.path.dirname(os.path.abspath(__file__))
def read(path):
    """meshes of a glb in world space, its json and its pictures"""
    b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:];out=[]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];d=np.dtype({5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);w=d.itemsize*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        st=v.get('byteStride') or w;r=np.frombuffer(B,'u1',st*(a['count']-1)+w,v.get('byteOffset',0)+a.get('byteOffset',0));return np.lib.stride_tricks.as_strided(r,(a['count'],w),(st,1)).copy().view(d).reshape(a['count'],-1)
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T
        M=np.eye(4);x,y,z,w=n.get('rotation',[0,0,0,1]);M[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])*np.array(n.get('scale',[1,1,1]));M[:3,3]=n.get('translation',[0,0,0]);return M
    def walk(i,P):
        n=j['nodes'][i];M=P@mat(n)
        for q in j['meshes'][n['mesh']]['primitives'] if 'mesh' in n else []:
            A=q['attributes'];N=acc(A['NORMAL'])@np.linalg.inv(M[:3,:3]);t=acc(q['indices']).reshape(-1,3).astype(int)
            if np.linalg.det(M[:3,:3])<0: t=t[:,::-1]
            out.append(dict(name=n.get('name',''),mat=q.get('material',0),p=acc(A['POSITION'])@M[:3,:3].T+M[:3,3],n=unit(N),uv=acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(N),2)),t=t))
        for c in n.get('children',[]): walk(c,M)
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4))
    def picture(i):
        v=j['bufferViews'][j['images'][i]['bufferView']];o=v.get('byteOffset',0);return np.asarray(Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB'),'f')/255
    return out,j,picture
def unit(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def pieces(key,t):
    """number of the loose piece of each triangle; key: one row per point, equal rows are one point"""
    _,k=np.unique(key,axis=0,return_inverse=True);e=k.ravel()[t];m=e.max()+1
    _,l=connected_components(coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,2]])),shape=(m,m)),False);return np.unique(l[e[:,0]],return_inverse=True)[1].ravel()
def loose(m,eps=2e-5): return pieces(np.round(m['p']/eps).astype(np.int64),m['t'])
def keep(m,f):
    """the part of a mesh whose triangles f names"""
    t=m['t'][f];u,i=np.unique(t,return_inverse=True);r={k:m[k][u] for k in('p','n','uv','at') if k in m};r['t']=i.reshape(-1,3)
    for k in('src','own'):
        if k in m: r[k]=m[k][f]
    return r
def join(L):
    o=np.cumsum([0]+[len(m['p']) for m in L]);r={k:np.concatenate([m[k] for m in L]) for k in('p','n','uv')};r['t']=np.concatenate([m['t']+a for m,a in zip(L,o)])
    for k in('src','own'):
        if all(k in m for m in L): r[k]=np.concatenate([m[k] for m in L])
    return r
def slim(jobs,work):
    """jobs: (name, mesh, triangles wanted, weight of directions, weight of picture places, flags)"""
    blob=[];size=0;J=[]
    def put(a):
        nonlocal size;b=a.tobytes();o=size;blob.append(b);size+=len(b);return [o,a.size]
    for name,m,want,wn,wu,flags in jobs: J.append(dict(name=name,t=put(m['t'].astype('u4')),p=put(m['p'].astype('f4')),a=put(np.c_[m['n'],m['uv']].astype('f4')),want=int(want),wn=wn,wu=wu,flags=flags))
    open(work+'/slim.bin','wb').write(b''.join(blob));json.dump(dict(bin=work+'/slim.bin',out=work+'/slim.out',jobs=J),open(work+'/slim.json','w'));glb('slim',work+'/slim.json')
    J=json.load(open(work+'/slim.json'))['jobs'];r=np.fromfile(work+'/slim.out','u4');o=0;out=[]
    for (name,m,*_),j in zip(jobs,J):
        t=r[o:o+j['got']].reshape(-1,3).astype(int);o+=j['got'];k={x:m[x] for x in('p','n','uv')}
        for x in('src','own'):  # both belong to the points here: no point is shared between parts or picture sets
            v=np.zeros(len(m['p']),int);v[m['t'].ravel()]=np.repeat(m[x],3);k[x]=v[t[:,0]]
        out.append(keep({**k,'t':t},np.arange(len(t))))
    return out
def glb(what,job): subprocess.run(['node',HERE+'/guns_pack.mjs',what,job],check=True)
# shapes made here
def lathe(prof,n,at=(0,0,0),turn=.5):
    """prof: (radius, z) from the back to the front; closed where the radius is 0"""
    P=[];T=[];k=len(prof);a=(np.arange(n)+turn)/n*2*math.pi
    for r,z in prof: P+=[(0,0,z)]*n if r==0 else [(r*math.cos(x),r*math.sin(x),z) for x in a]
    for i in range(k-1):
        for q in range(n):
            a0,b0,a1,b1=i*n+q,i*n+(q+1)%n,(i+1)*n+q,(i+1)*n+(q+1)%n
            if prof[i][0]: T.append((a0,b0,b1) if prof[i+1][0] else (a0,b0,a1))
            if prof[i+1][0]: T.append((a0,b1,a1))
    return np.array(P,float)+at,np.array(T)
def box(c,s,inside=False):
    P=np.array([(x,y,z) for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)])*s+c;Q=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];T=np.array([x for a,b,c_,d in Q for x in((a,b,c_),(a,c_,d))]);return P,T[:,::-1] if inside else T
def turned(p,axis,a,about=(0,0,0)):
    c,s=math.cos(a),math.sin(a);R={'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[axis];return (np.asarray(p)-about)@np.array(R).T+about
def prisms(p,t):
    """round plates that were laid out of boxes turned into each other flicker: each becomes one prism"""
    l=loose(dict(p=p,t=t));P=[];T=[];n=0;swapped=0
    for i in range(l.max()+1):
        f=t[l==i];q=np.round(p[f].reshape(-1,3)/2e-5).astype(np.int64);_,a=np.unique(q,axis=0,return_index=True);C=p[f].reshape(-1,3)[a];k=len(f)//12;pts=p[f].reshape(-1,3);tri=np.arange(len(pts)).reshape(-1,3)
        if k>2 and len(f)==12*k and len(C)==4*k:
            X=p[f];N=unit(np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]));c=C.mean(0)
            for d in N:
                h=(C-c)@d;up=h>0
                if np.ptp(h[up])<1e-4 and np.ptp(h[~up])<1e-4 and up.sum()==2*k:
                    u=unit(np.cross(d,(1,0,0) if abs(d[0])<.8 else (0,1,0)));v=np.cross(d,u);order=lambda R:R[np.argsort(np.arctan2((R-c)@v,(R-c)@u))];m=2*k;pts=np.r_[order(C[~up]),order(C[up])];e=np.arange(m);g=(e+1)%m;tri=np.r_[np.c_[e,g,g+m],np.c_[e,g+m,e+m],[(m,m+j,m+j+1) for j in range(1,m-1)],[(0,j+1,j) for j in range(1,m-1)]];swapped+=1;break
        P.append(pts);T.append(tri+n);n+=len(pts)
    print('round plates made whole:',swapped);return np.concatenate(P),np.concatenate(T)
SHAPES={}
def dress(P,T,angle=32,flat=48,fix=False,alone=False):
    """directions and places on the picture for bare points and triangles; pieces of one shape share their place unless alone"""
    import bpy,bmesh
    m=dict(p=np.asarray(P,float),t=np.asarray(T));l=loose(m);first=[];copy=[]
    for i in range(l.max()+1):
        t=m['t'][l==i];u,x=np.unique(t,return_inverse=True);q=m['p'][u];q=q-q.mean(0);k=(np.round(q/2e-4).astype(int).tobytes(),x.tobytes(),angle,i if alone else -1);copy.append((k,m['p'][u].mean(0)))
        if k not in SHAPES: SHAPES[k]=None;first.append((k,q,x.reshape(-1,3)))
    at={k:i for i,k in enumerate(SHAPES)}
    for key,p,t in first:
        me=bpy.data.meshes.new('x');me.from_pydata(p.tolist(),[],t.tolist());o=bpy.data.objects.new('x',me);bpy.context.scene.collection.objects.link(o);b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-5)
        if fix: bmesh.ops.recalc_face_normals(b,faces=b.faces)
        b.to_mesh(me);b.free();bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle));me.uv_layers.new(name='UVMap')
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(flat),island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT');me.calc_loop_triangles()
        L=np.array([x.loops for x in me.loop_triangles]).reshape(-1);V=np.array([me.loops[i].vertex_index for i in L]);W=np.array([me.vertices[i].co for i in V]);N=np.array([me.corner_normals[i].vector for i in L]);U=np.array([me.uv_layers[0].data[i].uv for i in L]);U[:,1]=1-U[:,1]
        SHAPES[key]=weld(dict(p=W,n=N,uv=U+[2.5*at[key],0],t=np.arange(len(L)).reshape(-1,3)));bpy.data.objects.remove(o)
    return join([{**SHAPES[k],'p':SHAPES[k]['p']+c} for k,c in copy])
def weld(m):
    """one point for corners that agree in everything"""
    k=np.c_[np.round(m['p']/1e-6),np.round(m['n']*500),np.round(m['uv']*2e4)].astype(np.int64);_,i,v=np.unique(k,axis=0,return_index=True,return_inverse=True);return {**m,**{x:m[x][i] for x in('p','n','uv')},'t':v.ravel()[m['t']]}
def even(m,angle):
    """new directions: each corner takes the mean of the faces round it that turn less than angle away, big faces count more"""
    _,k=np.unique(np.round(m['p']/2e-5).astype(np.int64),axis=0,return_inverse=True);e=k.ravel()[m['t']];P=m['p'][m['t']];A=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);F=unit(A);A=np.linalg.norm(A,axis=1);W=np.stack([np.arccos(np.clip((unit(P[:,(i+1)%3]-P[:,i])*unit(P[:,(i+2)%3]-P[:,i])).sum(1),-1,1)) for i in range(3)],1)*A[:,None]
    o=np.argsort(e.ravel());v=e.ravel()[o];N=np.zeros((e.size,3));lim=math.cos(math.radians(angle))
    for a in np.split(o,np.nonzero(np.diff(v))[0]+1): f=F[a//3];N[a]=((f@f.T>lim)*W.ravel()[a][None])@f
    return weld({**m,'p':m['p'][m['t']].reshape(-1,3),'uv':m['uv'][m['t']].reshape(-1,2),'n':np.where(np.linalg.norm(N,axis=1,keepdims=True)>1e-12,unit(N),m['n'][m['t']].reshape(-1,3)),'t':np.arange(e.size).reshape(-1,3)})
# pictures
def corners(uv,size): return np.c_[uv[:,0]*size,uv[:,1]*size]
def raster(m,size):
    """for each dot of a size x size sheet: number of its triangle (-1: none) and its shares of the first two corners"""
    who=np.full((size,size),-1,'i4');bar=np.zeros((size,size,2),'f4');q=corners(m['at'],size)
    for i,t in enumerate(m['t']):
        a,b,c=q[t];x0,y0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)-.6).astype(int),0);x1,y1=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)+.6).astype(int),size);d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if x0>=x1 or y0>=y1 or abs(d)<1e-9: continue
        X=np.arange(x0,x1)[None]+.5;Y=np.arange(y0,y1)[:,None]+.5;u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;h=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6);who[y0:y1,x0:x1][h]=i;bar[y0:y1,x0:x1][h]=np.stack([u[h],v[h]],1)
    return who,bar
def spread(a,have):
    """empty dots take the value of the nearest filled one"""
    i=distance_transform_edt(~have,return_distances=False,return_indices=True);return a[i[0],i[1]]
def fit(A,g,grid=1024,start=.72):
    """lays the groups g of flat triangles A on the unit square, all at one scale, biggest first, each at the lowest free place, turned a quarter if that fits better; four scales are tried side by side"""
    import multiprocessing as mp
    e,h=A[:,1]-A[:,0],A[:,2]-A[:,0];scale=grid*math.sqrt(start/(abs(e[:,0]*h[:,1]-e[:,1]*h[:,0]).sum()/2))
    with mp.get_context('fork').Pool(4) as p:
        while True:
            R=p.map(lay,[(A,g,grid,scale*.97**k) for k in range(4)],1);best=next((r for r in R if r is not None),None)
            if best is not None: return best
            scale*=.97**4
def lay(job):
    A,g,grid,scale=job;o=np.argsort(g,kind='stable');parts=np.split(o,np.nonzero(np.diff(g[o]))[0]+1);low=np.array([A[f].reshape(-1,2).min(0) for f in parts]);span=np.array([A[f].reshape(-1,2).max(0) for f in parts])-low
    def mask(q,w,h):
        i=Image.new('L',(w,h));d=ImageDraw.Draw(i)
        for t in q: d.polygon([tuple(x) for x in t+1.5],fill=1,outline=1)
        return np.asarray(i)>0
    full=np.zeros((grid,grid),'f4');full[[0,-1]]=full[:,[0,-1]]=1;F=None;out=A.copy();rows={}
    for n,i in enumerate(np.argsort(-span.max(1)*(span.min(1)+.002))):
        q=(A[parts[i]]-low[i])*scale;best=None
        for turn in(0,1):
            r=q[...,::-1]*[-1,1]+[span[i][1]*scale,0] if turn else q;w,h=np.ceil(r.reshape(-1,2).max(0)).astype(int)+4
            if max(w,h)>=grid: continue
            M=mask(r,w,h);at=None
            if max(w,h)>14:
                if F is None: F=rfft2(full)
                free=irfft2(F*np.conj(rfft2(M.astype('f4'),(grid,grid))),(grid,grid))[:grid-h,:grid-w]<.5;free[0]=free[:,0]=False;k=np.argmax(free)
                if free.flat[k]: at=divmod(int(k),free.shape[1])
            else:  # a small one as a plain box: no smaller box found room further down, so neither will this one
                y=max([1]+[v for (a,b),v in rows.items() if a<=w and b<=h])
                while y<grid-h and at is None:
                    c=np.pad(full[y:y+h+63],((1,0),(1,0))).cumsum(0).cumsum(1);free=(c[h:,w:]-c[:-h,w:]-c[h:,:-w]+c[:-h,:-w]<.5)[:grid-h-y,:grid-w];free[:,0]=False;k=np.argmax(free)
                    if free.flat[k]: a,b=divmod(int(k),free.shape[1]);at=(y+a,b)
                    y+=len(free)
                rows[w,h]=at[0] if at else grid
            if at and (best is None or at[0]+h<best[0]): best=(at[0]+h,at[1],at[0],M,r)
        if best is None: print('scale',round(scale),'filled',round(float(full.mean()),3),'too big at',n,'of',len(parts),flush=True);return None
        _,x,y,M,r=best;full[y-1:y+M.shape[0]+1,x-1:x+M.shape[1]+1][binary_dilation(np.pad(M,1),np.ones((3,3)))]=1;out[parts[i]]=(r+1.5+[x,y])/grid;F=None
    print('scale',round(scale),'filled',round(float(full.mean()),3),'fits',flush=True);return out
RND=np.random.default_rng(7).random((64,64,64)).astype('f4')
def noise(p,f,octaves=3,rough=.5):
    """soft noise 0..1 in space; f: waves per metre, one number or three"""
    s=np.zeros(len(p),'f4');a=1.;w=0
    for o in range(octaves):
        q=p*np.asarray(f)*2**o+17.3*o;i=np.floor(q);q=q-i;q=i+q*q*(3-2*q);s+=a*map_coordinates(RND,(q%64).T,order=1,mode='grid-wrap');w+=a;a*=rough
    return s/w
def smooth(a,b,x): x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
