"""Photo and 3D front at the same crop: pair.py <3D front jpg> <out.jpg> [w=width of a crop in photo px]"""
import sys, cv2, numpy as np
f,out=sys.argv[1:3]; w=int(sys.argv[3]) if len(sys.argv)>3 else 84
ph=cv2.imread('/tmp/w/v2/pH2.png'); r=cv2.imread(f); k=r.shape[0]/724; h=int(w*.62); W=1000; H=int(W*h/w); rows=[]
for cx,cy in ((418.5,455),(598,455)):   # her right eye, her left eye, px of pH2
    x,y=cx-w/2,cy-h*.52
    M=lambda s,ox,oy:np.float32([[W/w/s,0,-(x-ox)*W/w],[0,W/w/s,-(y-oy)*W/w]])
    a=cv2.warpAffine(ph,M(1,0,0),(W,H),flags=cv2.INTER_CUBIC); q=cv2.GaussianBlur(r,(0,0),max(.01,float(sys.argv[4])*k)) if len(sys.argv)>4 else r; b=cv2.warpAffine(q,M(k,150,50),(W,H),flags=cv2.INTER_CUBIC)
    rows.append(np.hstack([a,np.full((H,8,3),255,np.uint8),b]))
cv2.imwrite(out,np.vstack([rows[0],np.full((8,2*W+8,3),255,np.uint8),rows[1]]),[cv2.IMWRITE_JPEG_QUALITY,92])
