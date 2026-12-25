"""what hangs (shirt, trousers) and the body under it, posed as he stands"""
import os; WORK=os.environ['WORK']
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import *
name=sys.argv[1]; o=load(WORK+f'/sew/{name}.json'); b=o[[k for k in o if k.endswith('_body')][0]]; J=o['J']; N=o['names']; P,T,bd=b['p'],b['ix'],b['bd']; cls=bd[:,3].round().astype(int)
seg={}
for s in 'LR':
    B=lambda n: J[f'Bip01_{s}_{n}']
    seg[f'{s}_UpperArm']=(B('UpperArm'),B('Forearm'),.050,.042); seg[f'{s}_Forearm']=(B('Forearm'),B('Hand'),.042,.030); seg[f'{s}_Thigh']=(B('Thigh'),B('Calf'),.088,.060); seg[f'{s}_Calf']=(B('Calf'),B('Foot')+[0,-.02,0],.057,.040)
def group(n):
    for s in 'LR':
        if f'_{s}_' in n:
            for k in ('UpperArm','Forearm','Thigh','Calf'):
                if k in n: return f'{s}_{k}'
            if 'Hand' in n or 'Finger' in n: return f'{s}_Forearm'
            if 'Foot' in n or 'Toe' in n: return f'{s}_Calf'
    return 'trunk'
gr=[group(n) for n in N]; keys=sorted(set(gr)); gi=np.array([keys.index(g) for g in gr]); w=np.zeros((len(P),len(keys))); 
for c in range(4): np.add.at(w,(np.arange(len(P)),gi[b['si'][:,c]]),b['sw'][:,c])
def weld(sel):
    f=T[sel]; u,inv=np.unique(np.round(P[f.ravel()],4),axis=0,return_inverse=True); inv=inv.ravel(); f2=inv.reshape(-1,3); src=np.zeros(len(u),int); src[inv]=f.ravel(); back=np.full(len(P),-1); back[f.ravel()]=inv
    ok=(f2[:,0]!=f2[:,1])&(f2[:,1]!=f2[:,2])&(f2[:,0]!=f2[:,2]); return u,f2[ok],src,back,np.where(sel)[0][ok]
def normals(v,f):
    n=np.zeros_like(v); c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(n,f[:,k],c) for k in range(3)]; return n/np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
def inside(v,n,W,cl):
    out=np.zeros_like(v); 
    for i,k in enumerate(keys):
        if k=='trunk': q=v-n*(.012 if cl else .016)
        else:
            a,e,r0,r1=seg[k]; d=e-a; L=np.linalg.norm(d); d/=L; t=np.clip((v-a)@d,-.05,L+.03); ax=a+t[:,None]*d; r=v-ax; l=np.linalg.norm(r,axis=1); R=r0+(r1-r0)*np.clip(t/L,0,1); q=ax+r/np.maximum(l,1e-6)[:,None]*np.minimum(R,l-.004)[:,None]
        out+=W[:,i:i+1]*q
    return out
R={}
for nm,c in (('shirt',0),('trouser',3)):
    sel=(cls[T]==c).all(1); v,f,src,back,tid=weld(sel); n=normals(v,f); W=w[src]; e=f[:,[0,1,1,2,2,0]].reshape(-1,2); print(nm,len(v),len(f),'edge',np.median(np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)).round(4),'y',v[:,1].min().round(2),v[:,1].max().round(2))
    es=np.sort(e,axis=1); ue,cnt=np.unique(es,axis=0,return_counts=True); print(' open edges',(cnt==1).sum(),'odd',(cnt>2).sum(),'wound out',np.mean(np.einsum('ij,ij->i',n,v-[0,1,0])>0).round(2))
    pin=np.zeros(len(v)); 
    for s in 'LR':
        for k,y0,y1 in ((f'{s}_Forearm',.88,.97),(f'{s}_Calf',.90,.98)):
            a,e1,_,_=seg[k]; d=e1-a; L=np.linalg.norm(d); t=(v-a)@d/L/L; pin=np.maximum(pin,np.clip((t-y0)/(y1-y0),0,1)*(W[:,keys.index(k)]>.4))
    if c==0: pin=np.maximum(pin,np.clip((v[:,1]-1.44)/.03,0,1)*(np.hypot(v[:,0],v[:,2])<.11))
    else: pin=np.maximum(pin,np.clip((v[:,1]-.80)/.05,0,1))
    R.update({nm+'_v':v,nm+'_f':f,nm+'_src':src,nm+'_back':back,nm+'_pin':pin,nm+'_in':inside(v,n,W,c==0),nm+'_t':tid,nm+'_uv':b['uv'][T[tid]]})
hand=(cls==1); np.savez(WORK+f'/sew/{name}_prep.npz',**R)
