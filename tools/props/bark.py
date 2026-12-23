"""bark.py WORK : tints photo bark for the three tree species"""
import sys,numpy as np
from PIL import Image
W=sys.argv[1]
for o,s,sat,mul,gam in(("poplar_bark","sakura_bark",.35,(1.55,1.52,1.38),.85),("willow_bark","bark_willow",.5,(1.75,1.7,1.6),.85),("apricot_bark","sakura_bark",.8,(.85,.76,.72),1)):
    a=np.asarray(Image.open(f"{W}/dl/{s}/Diffuse.jpg").convert("RGB").resize((512,512),3)).astype("f4")/255
    if o=="willow_bark": pass
    g=a.mean(-1,keepdims=True);a=np.clip((g+(a-g)*sat)**gam*np.array(mul),0,1);Image.fromarray((a*255).astype("u1")).save(f"{W}/build/{o}_col.png")
    Image.open(f"{W}/dl/{s}/nor_gl.jpg").convert("RGB").resize((512,512),3).save(f"{W}/build/{o}_nor.png")

# white poplar bark: 1.8 m long strip, pale cream with dark horizontal scars and eye marks
r=np.random.default_rng(3);a=np.asarray(Image.open(f"{W}/dl/sakura_bark/Diffuse.jpg").convert("RGB").resize((512,512),3)).astype("f4")/255;a=np.concatenate([a,a[::1,::-1]],0);g=a.mean(-1);g=(g-g.mean())/g.std()
from scipy.ndimage import gaussian_filter as gf
n=gf(r.normal(size=(1024,512)),(40,14),mode="wrap");n/=n.std();v=.70+.035*g+.035*n;y,x=np.mgrid[0:1024,0:512];m=np.zeros((1024,512))
for i in range(46):
    cx,cy=r.uniform(0,512),r.uniform(0,1024);big=i<9;w,h=(r.uniform(20,42),r.uniform(12,26)) if big else (r.uniform(8,40),r.uniform(1.5,4));dx=(x-cx+256)%512-256;dy=(y-cy+512)%1024-512;q=(dx/w)**2+((dy+ .25*abs(dx) if big else dy)/h)**2;m=np.maximum(m,np.clip(1.6-q*1.3,0,1)*r.uniform(.55,1))
m=np.clip(m*(1+.5*g*.5),0,1)*.85;c=v[...,None]*np.array([1.0,.965,.87]);c=c*(1-m[...,None])+np.array([.17,.145,.12])*m[...,None]
Image.fromarray((np.clip(c,0,1)*255).astype("u1")).save(f"{W}/build/poplar_bark_col.png")
h=gf(-m*2+.25*g,1);gy,gx=np.gradient(h);nn=np.dstack([-gx*2,gy*2,np.ones_like(gx)]);nn/=np.linalg.norm(nn,axis=-1,keepdims=True);Image.fromarray(((nn*.5+.5)*255).astype("u1")).save(f"{W}/build/poplar_bark_nor.png")
