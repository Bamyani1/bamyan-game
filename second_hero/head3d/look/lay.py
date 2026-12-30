import sys; sys.path[:0]=['/tmp/w/h3','/tmp/w/h3/head']; import numpy as np, cv2, mass
d=np.load('/tmp/w/eye/top.npz'); p=d['p']; V=np.load('/tmp/w/h3/view_side.npz'); im=cv2.imread('/tmp/w/views/clean_side.png'); q=mass.cam(p,V)
print(im.shape,q.min((0,1)),q.max((0,1))); im=cv2.resize(im,None,fx=1,fy=1)
for k in range(0,176,2):
    if np.median(p[k,:,0])<0: continue
    cv2.polylines(im,[np.round(q[k]*8).astype(int)],False,(0,255,255) if not d['along'][k] else (0,0,255),1,cv2.LINE_AA,3)
h,w=im.shape[:2]; cv2.imwrite('/tmp/w/eye/lay.jpg',im[int(.06*h):int(.68*h),int(.24*w):int(.86*w)])
