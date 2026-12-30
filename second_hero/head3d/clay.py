"""The bare shape round the nose without any picture on it: clay.py <out.jpg> <fit folder> ..."""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin; from scipy.spatial.transform import Rotation as Ro
row=[]
for f in sys.argv[2:]:
    H=skin.Head(f'{f}/body.npz',f'{f}/face3.npz',256); col=[]
    for yaw in (0,45,90):
        p=(H.p-[0,-.10,1.585])@Ro.from_euler('z',-yaw,degrees=True).as_matrix().T; S=600; k=S/.075; q=np.c_[p[:,0]*k+S/2,-p[:,2]*k+S/2]; t=H.tri; who,a,b,z=skin.raster(q[t],p[t][:,:,1],S,S)
        n=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); vn=np.zeros_like(p); [np.add.at(vn,t[:,i],n) for i in range(3)]; vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
        w=np.maximum(who,0); m=vn[t[w,0]]*a[...,None]+vn[t[w,1]]*b[...,None]+vn[t[w,2]]*(1-a-b)[...,None]; m/=np.linalg.norm(m,axis=2,keepdims=True)+1e-9; s=np.sign(-m[S//5,S//2,1]) if yaw==0 else s; l=np.array([.35,-.7,.6]); l/=np.linalg.norm(l); c=(.25+.75*np.clip(s*(m@l),0,1))*(who>=0)
        im=np.dstack([c*255]*3).astype(np.uint8)
        fl=(s*vn); col.append(im)
    row.append(np.hstack(col))
cv2.imwrite(sys.argv[1],np.vstack(row))
