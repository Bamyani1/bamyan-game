"""Where the 3D head has another tone than the portrait: a soft correction for the painting. tonefix.py <fit folder>"""
import bpy, sys, os; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, mass
W=sys.argv[1]; N=512; H=skin.Head(f'{W}/body.npz',f'{W}/face3.npz',N); soft=skin.soft; S=800; a=cv2.imread('/tmp/w/h3/o/plait_f.jpg')[:,:,::-1]; p=cv2.imread('/tmp/w/h3/pics/f3.png')[:,:,::-1]
P=cv2.warpAffine(p,np.float32([[S/724/1.85,0,-150*S/724],[0,S/724/1.85,-50*S/724]]),(S,S),flags=cv2.INTER_AREA); A=cv2.resize(a,(S,S),interpolation=cv2.INTER_AREA)
l=lambda c:mass.lin(c.astype(np.float32)/255).clip(2e-3,1); P,A=l(P),l(A); lum=lambda c:c@np.array([.3,.55,.15],np.float32); ok=((lum(P)>.13)&(lum(A)>.13)&(P[...,0]>P[...,2]*1.7)&(A[...,0]>A[...,2]*1.7)).astype(np.float32); ok=cv2.erode(ok,np.ones((7,7)))
b=lambda x:cv2.GaussianBlur(x,(0,0),9); w=b(ok); r=np.dstack([b((np.log(P[...,k])-np.log(A[...,k]))*ok)/np.maximum(w,.02) for k in range(3)])
q=(mass.cam(H.P.reshape(-1,3)).reshape(N,N,2)/1.85-[150,50])*S/724; q=q.astype(np.float32); at=lambda x:cv2.remap(x,q[...,0],q[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
look=mass.Z['eye']-H.P; look/=np.linalg.norm(look,axis=2,keepdims=True); k=soft((at(w)-.2)/.4)*soft(((look*H.N).sum(2)-.30)/.3)*H.on; r=at(r); m=np.median(r[k>.8],0); g=r.mean(2,keepdims=True); mg=m.mean()
q3=np.clip(r-g-(m-mg),-.09,.09)+(g-mg)*.6; far=lambda x:cv2.GaussianBlur((x*k[...,None]).astype(np.float32),(0,0),34)/np.maximum(cv2.GaussianBlur(k.astype(np.float32),(0,0),34),2e-3)[...,None]*soft(cv2.GaussianBlur(k.astype(np.float32),(0,0),34)/.12)[...,None]
fix=(m-mg)+mg*.6+q3*k[...,None]+far(q3)*(1-k[...,None])*.8; fix=np.clip(fix,-.35,.35); fix=cv2.GaussianBlur(fix.astype(np.float32),(0,0),4); f=f'{W}/tone_fix.npy'; old=np.load(f) if os.path.exists(f) else 1; np.save(f,(np.exp(fix)*old).astype(np.float32)); print('tone corrected, median',np.exp(m).round(3),'spread',np.exp(fix[k>.8]).std(0).round(3))
