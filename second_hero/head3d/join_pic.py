"""The portrait with the braid, its neck and shoulder taken from the one with the knot: the same face, the new hair, clean skin under the braid."""
import cv2, numpy as np
a,b=(cv2.imread(f'/tmp/w/v2/p{h}.png').astype(np.float32) for h in ('H1','H2')); Y,X=np.mgrid[0:1024,0:1024].astype(np.float32); s=lambda x:(lambda y:y*y*(3-2*y))(np.clip(x,0,1)); m=s((X-636-np.clip(640-Y,0,99)*.6)/10)*s((Y-598)/10); m=cv2.GaussianBlur(m,(0,0),2)[...,None]
up=lambda i:cv2.resize(np.clip(i,0,255).astype(np.uint8),(1894,1894),interpolation=cv2.INTER_LANCZOS4); cv2.imwrite('/tmp/w/h3/pics/f3.png',up(b*(1-m)+a*m)); cv2.imwrite('/tmp/w/h3/pics/f3_braid.png',up(b))
