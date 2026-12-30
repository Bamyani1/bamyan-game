"""Mean colours on the same places of portrait and 3D head (linear): tone.py"""
import cv2, numpy as np
a=cv2.imread('/tmp/w/h3/o/pair.png')[:,:,::-1]/255.; l=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
for n,(x,y,w,h) in dict(forehead=(400,330,90,50),cheekL=(270,600,60,50),cheekR=(580,600,60,50),jawL=(290,720,50,40),chin=(410,830,70,40),nose=(420,600,50,40),lip=(420,770,50,14)).items():
    p,q=(l(a[y:y+h,o+x:o+x+w]).mean((0,1)) for o in (0,900)); print(n.ljust(9),'photo',p.round(3),'3D',q.round(3),'3D/photo',(q/p).round(2))
