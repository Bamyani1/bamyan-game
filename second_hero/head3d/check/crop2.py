import cv2, numpy as np, sys
# crop2.py out x y w h (px of pH2) [front]: photo above 3D
out=sys.argv[1]; x,y,w,h=map(float,sys.argv[2:6]); f=sys.argv[6] if len(sys.argv)>6 else '/tmp/w/h3/o/plait_f.jpg'; W=1800; H=int(W*h/w); r=cv2.imread(f); k=r.shape[0]/724; r=cv2.GaussianBlur(r,(0,0),.5*k)
M=lambda s,ox,oy:np.float32([[W/w/s,0,-(x-ox)*W/w],[0,W/w/s,-(y-oy)*W/w]])
cv2.imwrite(out,np.vstack([cv2.warpAffine(cv2.imread('/tmp/w/v2/pH2.png'),M(1,0,0),(W,H),flags=cv2.INTER_CUBIC),cv2.warpAffine(r,M(k,150,50),(W,H),flags=cv2.INTER_AREA)]))
