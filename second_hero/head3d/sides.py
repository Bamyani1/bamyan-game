"""Both temples, portrait and 3D head: sides.py <out.jpg>"""
import sys, numpy as np, cv2
a=cv2.imread('/tmp/w/h3/o/plait_f.jpg'); p=cv2.imread('/tmp/w/h3/pics/f3.png'); k=3200/724/1.85
P=cv2.warpAffine(p,np.float32([[k,0,-150*3200/724],[0,k,-50*3200/724]]),(3200,3200)); c=lambda im,x,y:im[y:y+1300,x:x+650]
cv2.imwrite(sys.argv[1],cv2.resize(np.hstack([c(P,450,1000),c(a,450,1000),c(P,2150,1000),c(a,2150,1000)]),None,fx=.7,fy=.7,interpolation=cv2.INTER_AREA))
