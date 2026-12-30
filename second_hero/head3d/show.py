"""Quick look at a head without hair. show.py <folder> <out.jpg> [texture.jpg]"""
import linesher, sys, numpy as np, cv2, skin
from scipy.spatial.transform import Rotation as Ro
I,out=sys.argv[1:3]; tex=skin.linear(cv2.imread(sys.argv[3])[:,:,::-1].astype(np.float32)/255) if len(sys.argv)>3 else None
h=skin.Head(f'{I}/body.npz',f'{I}/face3.npz',64); 
a=np.r_[np.linspace(0,.55,20),np.linspace(.6,np.pi/1.6,14)]; b=np.linspace(0,2*np.pi,48,endpoint=False); u=np.array([[np.sin(i)*np.cos(j),-np.cos(i),np.sin(i)*np.sin(j)] for i in a for j in b])
i,j=(k.ravel() for k in np.meshgrid(np.arange(len(a)-1),np.arange(48),indexing='ij')); q=np.c_[i*48+j,(i+1)*48+j,(i+1)*48+(j+1)%48,i*48+(j+1)%48]; t=np.r_[q[:,[0,1,2]],q[:,[0,2,3]]]
bp=np.r_[tuple(c+u*(r-.0002) for c,r in h.ball.values())]; bt=np.r_[t,t+len(u)]; g=np.r_[tuple(np.repeat(a,48)*r for _,r in h.ball.values())][:,None]
bc=np.where(g<.0021,.006,np.where(g<.0055,[.10,.045,.018],np.where(g<.0061,[.02,.012,.008],[.5,.46,.44])))
p,tri=np.r_[h.p,bp],np.r_[h.tri,bt+len(h.p)]; n=np.r_[h.n,skin.normals(bp,bt)]; W=640; V=[]
for yaw in (0,35,88,-35):
    R=np.array([[1.,0,0],[0,0,-1],[0,1,0]])@Ro.from_euler('z',-yaw,degrees=True).as_matrix(); c=np.array([0,.0,1.60]); y=(p-c)@R.T+[0,0,1.6]; f=W*1.6/.30; s=np.c_[y[:,:2]/y[:,2:]*f+W/2,y[:,2]]
    who,wa,wb,_=skin.raster(s[tri][:,:,:2],s[tri][:,:,2],W,W); on=who>=0; N=skin.spread(tri,n,who,wa,wb)[on]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    N=N@R.T; L=np.clip(N@(np.array([-.45,-.6,-.75])/1.06),0,1)*.75+np.clip(N@(np.array([.7,-.2,-.6])/.94),0,1)*.22+.16
    col=np.full((len(tri),3),0.) ; A,B=wa[on][:,None],wb[on][:,None]
    if tex is None: base=np.where((who[on]<len(h.tri))[:,None],np.array([[.42,.30,.24]]),skin.spread(tri,np.r_[np.zeros_like(h.p),bc],who,wa,wb)[on])
    else:
        uv=np.r_[h.uv[:,[0,1,2]],h.uv[:,[0,2,3]],np.zeros((len(bt),3,2))][who[on]]; uv=((uv[:,0]*A+uv[:,1]*B+uv[:,2]*(1-A-B))*len(tex)-.5).astype(np.float32); pick=cv2.remap(tex,uv[:,0].reshape(-1,1),uv[:,1].reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) if len(uv)<32000 else np.concatenate([cv2.remap(tex,uv[k:k+30000,0].reshape(-1,1),uv[k:k+30000,1].reshape(-1,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for k in range(0,len(uv),30000)]); base=np.where((who[on]<len(h.tri))[:,None],pick.reshape(-1,3)*2.0,skin.spread(tri,np.r_[np.zeros_like(h.p),bc],who,wa,wb)[on])
    im=np.full((W,W,3),.55); im[on]=base*L[:,None]*1.25; V.append((skin.srgb(im)*255).astype(np.uint8)[:,:,::-1])
cv2.imwrite(out,np.hstack(V))
