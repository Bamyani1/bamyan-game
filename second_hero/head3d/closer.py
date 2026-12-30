"""Large pieces of the portrait beside the 3D head at the same scale: closer.py <out prefix> [size of the 3D picture against the photo]"""
import sys, cv2, numpy as np
f=float(sys.argv[2]) if len(sys.argv)>2 else 1.; a=cv2.imread('/tmp/w/h3/o/plait_f.jpg'); p=cv2.imread('/tmp/w/h3/pics/f3.png'); s=1.85; x0,y0,w=150,50,724
P=cv2.resize(p[int(y0*s):int((y0+w)*s),int(x0*s):int((x0+w)*s)],(3200,3200),interpolation=cv2.INTER_AREA); a=cv2.warpAffine(a,np.float32([[f,0,1600-1600*f],[0,f,1600-1600*f]]),(3200,3200))
c=lambda y0,y1,x0,x1:np.hstack([P[y0:y1,x0:x1],a[y0:y1,x0:x1]])
cv2.imwrite(sys.argv[1]+'_eyes.jpg',cv2.resize(c(1400,2050,850,2250),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA)); cv2.imwrite(sys.argv[1]+'_mouth.jpg',cv2.resize(c(1900,3000,900,2200),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
