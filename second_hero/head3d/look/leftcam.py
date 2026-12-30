"""Camera of the new front-left photo: marks of the face and three places of the ear. Writes view_left.npz"""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, back_ray as B; from rounder import rounder; from scipy.optimize import least_squares; from scipy.spatial.transform import Rotation as Rot
H=skin.Head('fit8/body.npz','fit8/face3.npz',64); r0=rounder(H); z=np.load('fit8/face3.npz'); M=(r0[z['mark_face']]*z['mark_weight'][...,None]).sum(1); N=(skin.normals(r0,H.tri)[z['mark_face']]*z['mark_weight'][...,None]).sum(1)
im=cv2.imread('/tmp/w/views/new_left34.png')[:,:,::-1].copy(); m=skin.marks('/tmp/w/models/face_landmarker.task',im)[:468]; print(im.shape)
eyes=np.isin(np.arange(468),[i for q in skin.LIDS for i in q]); vis=None
def begin(yaw,far,size,at): base=np.array([[1.,0,0],[0,0,-1.],[0,1.,0]])@Rot.from_euler('z',yaw).as_matrix(); return np.r_[Rot.from_matrix(base).as_rotvec(),(np.array(at)-512)/size,far,np.log(size*far)]
q=begin(-np.radians(40),1.24,2700,m.mean(0)); q0=q.copy()
for it in range(4):
    R=Rot.from_rotvec(q[:3]).as_matrix(); k=np.clip((-(N@R.T)[:,2]-.25)/.3,0,1)*~eyes
    f=lambda v:np.r_[((B.cam(v,M)-m)*k[:,None]).ravel()/2.7,(v[5]-1.24)*60]; q=least_squares(f,q,loss='soft_l1',f_scale=1.5,x_scale=[.02,.02,.02,.01,.01,.1,.05]).x; e=np.linalg.norm(B.cam(q,M)-m,axis=1); print(it,'off px',(e*k).sum()/k.sum(),'size',np.exp(q[6])/q[5],'far',q[5])
R=Rot.from_rotvec(q[:3]).as_matrix(); print('fwd',R[2].round(3)); np.savez('view_left.npz',q=q,mid=np.array([512.,512]),c=B.c0,size=np.exp(q[6])/q[5],eye=B.eye(q),pic='/tmp/w/views/new_left34.png')
o=im.copy(); [cv2.circle(o,tuple(a.astype(int).tolist()),2,(0,255,0),-1) for a in B.cam(q,M)[k>0]]; [cv2.circle(o,tuple(a.astype(int).tolist()),1,(255,0,0),-1) for a in m]; cv2.imwrite('/tmp/w/eye/left.jpg',o[:,:,::-1])
