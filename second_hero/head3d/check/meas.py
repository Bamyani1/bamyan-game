"""Colours of the same places in photo and render, sRGB."""
import sys, cv2, numpy as np; sys.path[:0]=['/tmp/w/h3']; from trace3 import SEE
f=sys.argv[1]; r=cv2.imread(f); k=r.shape[0]/724; ph=cv2.imread('/tmp/w/h3/pics/f3.png'); s=1.85
t=cv2.warpAffine(cv2.GaussianBlur(r,(0,0),1.6),np.float32([[s/k,0,150*s],[0,s/k,50*s]]),ph.shape[1::-1],flags=cv2.INTER_AREA)
P=dict(iris_low=(0,4.0,1.1),iris_in=(-1.9,2.3,.7),iris_out=(3.6,2.2,.7),iris_top=(0,-3.2,.5),pupil=(-.5,.5,.9),white_out=(7.6,1.8,.8),white_in=(-7.4,1.0,.8),white_far=(9.6,2.2,.6),bay=(-11.2,4.2,.8),lid=(0,-5.4,.5),lid_out=(6,-4.8,.6),fold_up=(0,-9.5,.7),under=(0,9.5,.7),under_in=(-7,8.6,.7),under_out=(7.5,8.,.7),bag=(0,13,1.),side=(15,2,1.))
for n,(x,y,rad) in P.items():
    o=[]
    for e in 'RL':
        c=np.array(SEE[e]['pupil'])+np.array([x*(1 if e=='L' else -1),y])*5.72; m=np.zeros(ph.shape[:2],np.uint8); cv2.circle(m,tuple((c*16).astype(int).tolist()),int(rad*5.72*16),1,-1,cv2.LINE_8,4); a=ph[m>0].mean(0)[::-1]; b=t[m>0].mean(0)[::-1]; o.append(f"{a.round().astype(int)} {b.round().astype(int)}")
    print(n.ljust(10),' R '+o[0].ljust(30),' L '+o[1])
cv2.imwrite('/tmp/w/eye/t.png',t)
