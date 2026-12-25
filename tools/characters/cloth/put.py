"""takes what the simulation made back into the body: points, normals, a normal map with the folds. Writes <name>_new.json and pictures."""
import os; WORK=os.environ['WORK']
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import *; from PIL import Image; from scipy.ndimage import gaussian_filter as G
name,size=sys.argv[1],int(sys.argv[2]); W=WORK+'/sew/'; o=load(W+f'{name}.json'); key=[k for k in o if k.endswith('_body')][0]; b=o[key]; Z=np.load(W+f'{name}_prep.npz'); P=b['p'].copy(); S=b['S']; T=b['ix']; uv=b['uv']; n=len(P)
def vn(v,f,m=None):
    N=np.zeros((m or len(v),3)); c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(N,f[:,k],c) for k in range(3)]; return N/np.maximum(1e-12,np.linalg.norm(N,axis=1,keepdims=True))
def raster(tri,val,out,mask):  # tri: m,3,2 in pixels; val: m,3,k
    H,Wd=mask.shape
    for t,x in zip(tri,val):
        lo=np.floor(t.min(0)-.5).astype(int); hi=np.ceil(t.max(0)+.5).astype(int); lo=np.maximum(lo,0); hi=np.minimum(hi,[Wd-1,H-1])
        if (hi<lo).any(): continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); px=X+.5; py=Y+.5; d=(t[1,0]-t[0,0])*(t[2,1]-t[0,1])-(t[2,0]-t[0,0])*(t[1,1]-t[0,1])
        if abs(d)<1e-9: continue
        u=((px-t[0,0])*(t[2,1]-t[0,1])-(t[2,0]-t[0,0])*(py-t[0,1]))/d; v=((t[1,0]-t[0,0])*(py-t[0,1])-(px-t[0,0])*(t[1,1]-t[0,1]))/d; e=.02; m=(u>=-e)&(v>=-e)&(u+v<=1+e)
        if not m.any(): continue
        w=np.stack([1-u-v,u,v],-1)[m]; out[Y[m],X[m]]=w@x; mask[Y[m],X[m]]=True
ND=np.zeros((size,size,4),np.float32); md=np.zeros((size,size),bool); sims={}
for part in ('shirt','trouser'):
    s=np.load(W+f'{name}_{part}_sim.npz'); v,f=s['v'],s['f']; R=s['rest']; kk=np.clip((R[:,1]-1.375)/.05,0,1)*np.clip((.15-np.hypot(R[:,0],R[:,2]))/.04,0,1) if part=='shirt' else .75*np.clip((.165-R[:,1])/.045,0,1); 
    if part=='shirt':
        for sd in 'LR': a=o['J'][f'Bip01_{sd}_UpperArm']; ce=a+np.array([-.035*np.sign(a[0]),-.115,.045]); ce2=ce-[0,0,.09]; rr=np.minimum(np.linalg.norm(R-ce,axis=1),np.linalg.norm(R-ce2,axis=1)); kk=np.maximum(kk,.95*np.clip((.135-rr)/.07,0,1))
    kk=(kk*kk*(3-2*kk))[:,None]; v=v*(1-kk)+R*kk; back=Z[part+'_back']; use=back>=0; d=v[back[use]]-P[use]
    
    from scipy.spatial import cKDTree; q0=P[use]; tr=cKDTree(q0); sk=np.clip((.93-q0[:,1])/.08,0,1) if part=='shirt' else np.zeros(len(q0)); sg=.009+.021*sk; dd,ii=tr.query(q0,k=90); ww=np.exp(-.5*(dd/sg[:,None])**2); d=(d[ii]*ww[...,None]).sum(1)/ww.sum(1)[:,None]; P[use]=q0+d*(1-.35*sk)[:,None]; dn=vn(v,f); luv=s['uv'].reshape(-1,3,2)*size; ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); fd=np.maximum(ss(.80,.90,R[:,1]),ss(.555,.70,R[:,1])*(.3+.7*ss(.175,.13,abs(R[:,0])))) if part=='shirt' else np.ones(len(R)); raster(luv,np.c_[dn,fd][f],ND,md); sims[part]=(v,f)
# low mesh: smooth normals over the seams of the texture, for the cloth only
u,inv=np.unique(np.round(b['p'],4),axis=0,return_inverse=True); inv=inv.ravel(); cl=b['bd'][:,3].round().astype(int); on=np.isin(cl,(0,3)); N=np.zeros((n,3))
for c in (0,3):
    f=T[(cl[T]==c).all(1)]; vv=np.zeros((len(u),3)); vv[inv[f.ravel()]]=P[f.ravel()]; N0=vn(vv,inv[f],len(u)); q=cl==c; N[q]=N0[inv[q]]
f=T[on[T].all(1)]; p0,p1,p2=(P[f[:,k]] for k in range(3)); a0,a1,a2=(uv[f[:,k]] for k in range(3)); e1,e2=p1-p0,p2-p0; d1,d2=a1-a0,a2-a0; D=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; D=np.where(abs(D)<1e-14,1e-14,D)
# gradients of u and v on the triangle
g=np.cross(e1,e2); A=(g*g).sum(1,keepdims=True); A=np.maximum(A,1e-18); w1=np.cross(e2,g)/A; w2=np.cross(g,e1)/A; gu=d1[:,:1]*w1+d2[:,:1]*w2; gv=d1[:,1:]*w1+d2[:,1:]*w2
F=np.zeros((size,size,9),np.float32); mf=np.zeros((size,size),bool); val=np.concatenate([np.repeat(gu[:,None],3,1),np.repeat(gv[:,None],3,1),N[f]],2); raster(uv[f]*size,val,F,mf)
m=md&mf; nl=F[m][:,6:9]; nl/=np.maximum(1e-9,np.linalg.norm(nl,axis=1,keepdims=True)); t=F[m][:,:3]; t=t-(t*nl).sum(1,keepdims=True)*nl; bb=F[m][:,3:6]; bb=bb-(bb*nl).sum(1,keepdims=True)*nl; sc=1/np.sqrt(np.maximum((t*t).sum(1),(bb*bb).sum(1)))[:,None]; M=np.stack([t*sc,-bb*sc,nl],-1); fade=np.ones((size,size),np.float32); fade[m]=ND[m][:,3]; r=np.linalg.solve(M+np.eye(3)*1e-6,ND[m][:,:3,None])[...,0]; z=np.maximum(r[:,2],.25); sl=np.zeros((size,size,2),np.float32); sl[m]=np.clip(r[:,:2]/z[:,None],-1.4,1.4)*ND[m][:,3:]
print('covered',m.mean().round(3),'slope',np.abs(sl[m]).mean(0))
o0=np.asarray(Image.open(sys.argv[3]).convert('RGB').resize((size,size))).astype(np.float32)/127.5-1; s0=o0[...,:2]/np.maximum(o0[...,2:],.3); hp=s0-np.dstack([G(s0[...,k],size/2048*float(sys.argv[4])) for k in (0,1)])
from scipy.ndimage import distance_transform_edt as E
near=E(~m,return_distances=False,return_indices=True); dist=E(~m); fill=sl[near[0],near[1]]; sl=np.where((dist<6)[...,None],fill,sl); k=(dist<6)[...,None]; out=np.where(k,sl+hp*.8,s0); nn=np.dstack([out,np.ones((size,size))]); nn/=np.linalg.norm(nn,axis=2,keepdims=True); Image.fromarray(np.clip((nn+1)*127.5+.5,0,255).astype(np.uint8)).save(W+f'{name}_body_n.png'); np.save(W+f'{name}_mask.npy',k[...,0]); np.save(W+f'{name}_fade.npy',fade); np.save(W+f'{name}_slope.npy',sl.astype(np.float16)); np.save(W+f'{name}_dist.npy',dist.astype(np.float16))
# back to the pose of the file
I=np.linalg.inv(S); pos=np.einsum('vij,vj->vi',I[:,:3,:3],P)+I[:,:3,3]; nb=np.einsum('vji,vj->vi',S[:,:3,:3],N); nb/=np.maximum(1e-9,np.linalg.norm(nb,axis=1,keepdims=True)); print('range',pos.min(0),pos.max(0),'moved',np.linalg.norm(P-b['p'],axis=1)[on].mean())
np.savez(W+f'{name}_move.npz',old=b['pos'],new=pos,nor=nb,uv=uv,T=T,on=on); json.dump(dict(on=np.where(on)[0].tolist(),pos=pos[on].round(6).ravel().tolist(),nor=nb[on].round(4).ravel().tolist()),open(W+f'{name}_new.json','w')); np.savez(W+f'{name}_posed.npz',P=P,T=T,uv=uv,on=on,**{k+'_v':v[0] for k,v in sims.items()},**{k+'_f':v[1] for k,v in sims.items()})
