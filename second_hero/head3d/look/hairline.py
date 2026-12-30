import sys; sys.path[:0]=['/tmp/w/h3','/tmp/w/h3/head']; import numpy as np, cv2, mass
from scipy.spatial import cKDTree
V=np.load('/tmp/w/h3/view_side.npz'); d=np.load('/tmp/w/eye/top.npz'); a,e=np.meshgrid(np.radians(np.arange(20,175,.5)),np.radians(np.arange(-50,60,.5)),indexing='ij')
# head surface by the skull of the shell: p minus its height
import scipy.interpolate as I
import numpy as np
A,E,h,p=d['a'],d['e'],d['h'],d['p']; M=np.array(eval(open('/tmp/w/eye/mid.txt').read()))
r=np.linalg.norm(p-M,axis=-1)-h; k=A>.1
f=I.NearestNDInterpolator(np.c_[A[k],E[k]],r[k]); g=I.LinearNDInterpolator(np.c_[A[k],E[k]],r[k]); R=g(a,e); R=np.where(np.isnan(R),f(a,e),R)
P=M+np.stack([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)],-1)*R[...,None]; q=mass.cam(P,V); see=P[...,0]>.02; t=cKDTree(q[see]); aa,ee=np.degrees(a[see]),np.degrees(e[see])
pts=np.array(eval(sys.argv[1]),float)+[246,61]; r_,i=t.query(pts); print([[round(float(aa[j]),1),round(float(ee[j]),1)] for j in i],r_.round(1))
