"""tyre_tex.py OUTDIR: tyre tread/sidewall maps. u around (repeat 12x), v across profile inner->outer"""
import numpy as np,sys
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
o=sys.argv[1];H,W=512,256;v,u=np.mgrid[0:H,0:W];v=v/H;u=u/W;h=np.zeros((H,W))
tr=(v>.30)&(v<.70);t=(v-.30)/.40;h[tr]=1
for c in(.22,.42,.58,.78): h[tr&(abs(t-c)<.022)]=0
zig=(u*4+np.where(t<.5,t,1-t)*1.6)%1;h[tr&(zig<.13)&((t<.2)|(t>.8)|((t>.44)&(t<.56)))]=0;h[tr&(((u*4+t*3)%1)<.08)]=0.15
h[(~tr)]=.55
for c in(.12,.17,.83,.88): h[abs(v-c)<.004]=.75
h[(~tr)&((abs(v-.25)<.03)|(abs(v-.75)<.03))&(((u*8)%1)<.35)]=.85
h=gf(h,.9,mode=("nearest","wrap"));gy,gx=np.gradient(h*3.2);gx=(np.roll(h,-1,1)-np.roll(h,1,1))*1.6
# image row 0 = v=1 in UV space (flip below)
n=np.dstack([-gx,-gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
rng=np.random.default_rng(1);nz=gf(rng.random((H,W)),6,mode="wrap");nz=(nz-nz.min())/np.ptp(nz)
d=np.clip(.15+.5*nz+.25*(1-h),0,1)[...,None];c=(1-d)*np.array([34,33,32])+d*np.array([70,62,52])
Image.fromarray(np.flipud(c).clip(0,255).astype("u1")).save(o+"/tyre_col.png");Image.fromarray((np.flipud(n)*127.5+127.5).astype("u1")).save(o+"/tyre_nor.png")
arm=np.dstack([.55+.45*h,.82+.13*nz,0*h]);Image.fromarray((np.flipud(arm)*255).clip(0,255).astype("u1")).save(o+"/tyre_arm.png")

# the same picture bright, for a dark rubber as colour of the material: so the game knows that it is rubber
l=(c.clip(0,255)/255)**2.2;l=np.clip(l/l.mean()*.55,0,1);l=l*.35+l.mean(-1,keepdims=True)*.65
Image.fromarray((np.flipud(l**(1/2.2))*255).astype("u1")).save(o+"/tyre_dust.png")
