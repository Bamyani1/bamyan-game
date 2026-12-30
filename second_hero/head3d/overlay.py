"""The 3D head drawn as an outline over the portrait, through the portrait's own camera: overlay.py <fit folder> <out.jpg>"""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, mass
H=skin.Head(f'{sys.argv[1]}/body.npz',f'{sys.argv[1]}/face3.npz',256); q=mass.cam(H.p); im=cv2.imread(str(mass.Z['pic'])); h,w=im.shape[:2]
who,_,_,_=skin.raster(q[H.tri],np.zeros((len(H.tri),3)),w,h); M=(who>=0).astype(np.uint8); c,_=cv2.findContours(M,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(im,c,-1,(0,0,255),4)
for k in 'LR':
    for ring in (2,4): 
        for i in H.lid[k][:,ring]: cv2.circle(im,tuple(q[i].astype(int)),4,(0,255,0) if ring==2 else (255,160,0),-1)
for i in H.mouth[:,7]: cv2.circle(im,tuple(q[i].astype(int)),4,(255,0,255),-1)
for i in H.mouth[:,2]: cv2.circle(im,tuple(q[i].astype(int)),3,(0,255,255),-1)
cv2.imwrite(sys.argv[2],cv2.resize(im[60:1500,250:1690],(1100,1100),interpolation=cv2.INTER_AREA))
