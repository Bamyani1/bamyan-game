import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.b=b[28+n:]
        s.nodes=s.j['nodes']; s.par={c:i for i,x in enumerate(s.nodes) for c in x.get('children',[])}; s.w={}
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; c=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); sz=np.dtype(t).itemsize*c
        if st and st!=sz: r=np.stack([np.frombuffer(s.b,t,c,o+k*st) for k in range(a['count'])])
        else: r=np.frombuffer(s.b,t,a['count']*c,o).reshape(-1,c)
        if a.get('normalized'): r=r/np.iinfo(t).max
        return r
    def world(s,i):
        if i in s.w: return s.w[i]
        n=s.nodes[i]
        if 'matrix' in n: m=np.array(n['matrix']).reshape(4,4).T
        else:
            x,y,z,w=n.get('rotation',[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
            m=np.eye(4); m[:3,:3]=R*np.array(n.get('scale',[1,1,1])); m[:3,3]=n.get('translation',[0,0,0])
        r=s.world(s.par[i])@m if i in s.par else m; s.w[i]=r; return r
    def meshes(s):
        for i,n in enumerate(s.nodes):
            if 'mesh' not in n: continue
            for p in s.j['meshes'][n['mesh']]['primitives']:
                at=p['attributes']; P=s.acc(at['POSITION']).astype(float); d={'name':s.j['materials'][p['material']]['name'],'mat':p['material'],'P0':P,'F':s.acc(p['indices']).reshape(-1,3).astype(int),'UV':s.acc(at['TEXCOORD_0']).astype(float),'N':s.acc(at['NORMAL']).astype(float) if 'NORMAL' in at else None}
                if 'skin' in n:
                    sk=s.j['skins'][n['skin']]; J=s.acc(at['JOINTS_0']).astype(int); W=s.acc(at['WEIGHTS_0']).astype(float); W/=W.sum(1,keepdims=True); ib=s.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
                    M=np.stack([s.world(q)@ib[k] for k,q in enumerate(sk['joints'])]); T=np.einsum('vk,vkij->vij',W,M[J]); d['P']=np.einsum('vij,vj->vi',T,np.c_[P,np.ones(len(P))])[:,:3]; d['J']=J; d['W']=W; d['jn']=[s.nodes[q]['name'] for q in sk['joints']]
                else: d['P']=np.c_[P,np.ones(len(P))]@s.world(i).T[:,:3]
                yield d
    def bones(s): return {n.get('name'):s.world(i)[:3,3] for i,n in enumerate(s.nodes)}
