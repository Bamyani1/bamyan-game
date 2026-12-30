import bpy,sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher,numpy as np,mass,skin,cv2
from rounder import rounder
H=skin.Head(sys.argv[1]+'/body.npz',sys.argv[1]+'/face3.npz',64); p=rounder(H); q=H.quads; c=p[q].mean(1); A=[]
for view in ('side','front'):
  for sg in (-1,1):
    im=np.full((900,700,3),255,np.uint8); f=np.where((c[:,0]*sg>.045)&(c[:,2]>1.55)&(c[:,2]<1.70)&(c[:,1]>-.05)&(c[:,1]<.07))[0]; f=f[np.argsort(c[f,0]*sg if view=='side' else -c[f,1])]
    for i in f:
        w=p[q[i]]; P=np.c_[(w[:,1]+.05)*6000 if view=='side' else (w[:,0]*sg-.05)*10000,(1.70-w[:,2])*6000]; n=np.cross(w[1]-w[0],w[3]-w[0]); n/=np.linalg.norm(n)+1e-12
        v=int(80+150*abs(n[0] if view=='side' else n[1])); cv2.fillPoly(im,[P.astype(int)],(v,v,v)); cv2.polylines(im,[P.astype(int)],True,(0,0,200),1)
    A.append(im)
cv2.imwrite(sys.argv[2],np.hstack(A))
