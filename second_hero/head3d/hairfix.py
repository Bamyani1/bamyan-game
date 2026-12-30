"""Where the hair, or the skin under its first strands, is lighter or darker than in the portrait: a soft correction for both pictures. hairfix.py <fit folder>"""
import bpy, sys, os; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import numpy as np, cv2, skin, mass; soft=skin.soft; S=724; W=sys.argv[1]; N=512; TEX='/tmp/w/pageh/l/tex'
l=lambda f,box=None:mass.lin(cv2.resize(cv2.imread(f)[:,:,::-1] if box is None else cv2.imread(f)[box[1]:box[3],box[0]:box[2],::-1],(S,S),interpolation=cv2.INTER_AREA).astype(np.float32)/255).clip(1.2e-3,1)@np.array([.3,.55,.15],np.float32)
p,a=l('/tmp/w/v2/pH2.png',(150,50,874,774)),l('/tmp/w/h3/o/plait_f.jpg'); z=np.load('/tmp/w/h3/mass_at.npz'); P,NN=z['P'],z['N']; al=cv2.imread(f'{TEX}/mass_col.png',-1)[::4,::4,3]/255.
to=lambda X:(mass.cam(X.reshape(-1,3)).reshape(*X.shape[:2],2)/1.85-[150,50]).astype(np.float32); look=lambda X,n:(lambda d:((d/np.linalg.norm(d,axis=-1,keepdims=True))*n).sum(-1))(mass.Z['eye']-X)
q,c=to(P),look(P,NN); M=np.zeros((S,S),np.float32); k=(c>.02)&(al>.45); i=np.round(q[k]).astype(int); i=i[((i>=0)&(i<S)).all(1)]; M[i[:,1],i[:,0]]=1; M=cv2.morphologyEx(M,cv2.MORPH_CLOSE,np.ones((5,5)))
def ratio(mask,s):
    b=lambda x:cv2.GaussianBlur(x.astype(np.float32),(0,0),s); w=b(mask); return b((np.log(p)-np.log(a))*mask)/np.maximum(w,.02),w
hair=(p<.16)&(a<.30); mh=((M>0)&hair).astype(np.float32); ms=((M==0)&(p<.20)&(a<.30)&(np.indices((S,S))[0]<330)).astype(np.float32); at=lambda x,q:cv2.remap(x,q[...,0],q[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
r,w=ratio(mh,8); k=soft((at(w,q)-.15)/.4)*soft((c-.06)/.22); g=lambda x,s:cv2.GaussianBlur(np.concatenate([x[:,-200:],x,x[:,:200]],1).astype(np.float32),(0,0),s)[:,200:-200]; v=at(r,q).clip(-1.1,1.1); far=g(v*k,26)/np.maximum(g(k,26),2e-3)*soft(g(k,26)/.10); fix=g(v*k+far*(1-k)*.8,3); f='/tmp/w/h3/hair_fix.npy'; old=np.load(f) if os.path.exists(f) else 1; new=(np.exp(.85*fix)*old).clip(.3,3.2); np.save(f,new.astype(np.float32))
H=skin.Head(f'{W}/body.npz',f'{W}/face3.npz',N); q=to(H.P); r2,w2=ratio(ms,5); k2=soft((at(w2,q)-.10)/.4)*soft((look(H.P,H.N)-.15)/.2)*H.on; fix2=cv2.GaussianBlur((at(r2,q).clip(-1.1,1.1)*k2).astype(np.float32),(0,0),2); f=f'{W}/under_fix.npy'; old=np.load(f) if os.path.exists(f) else 1; np.save(f,(np.exp(.85*fix2)*old).clip(.4,3).astype(np.float32))
e=lambda m,r:(np.exp(np.percentile(r[m>0],[10,50,90])).round(2)); print('hair, photo/3D 10/50/90 %',e(mh,r),'under the first strands',e(ms,r2))
m=lambda f,b=None:(lambda x:np.percentile(x[(x<.10)],[25,50,80]).round(4))(l(f,b)); print('side photo',m('/tmp/w/views/clean_side.png'),'3D side',m('/tmp/w/h3/o/plait_s.jpg'),'3D back',m('/tmp/w/h3/o/plait_r.jpg'))
