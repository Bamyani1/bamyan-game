"""Small corrections of the shape that the fit doesn't see: smaller nostrils, closed lips, a softer fold over the eyes. touch.py <in folder> <out folder>"""
import bpy, sys, os, shutil; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3']
import linesher, lines, numpy as np, skin; sys.path[:0]=['/tmp/w/h3/head']; import mass; from scipy.spatial import cKDTree
I,O=sys.argv[1:3]; W,T=(float(v) for v in (sys.argv[3:5] or (.33,.23))); os.makedirs(O,exist_ok=True); soft=lambda x:(lambda y:y*y*(3-2*y))(np.clip(x,0,1))
H=skin.Head(f'{I}/body.npz',f'{I}/face3.npz',256); p=H.p.copy(); tw=lines.twins(H.raw,H.quads); inside,step=lines.nostril(H.quads); inside=np.array(inside)
for rim,cave in ((np.array(lines.RIM),inside),(tw[np.array(lines.RIM)],tw[inside])):
    c=p[rim].mean(0); s=np.sign(c[0]); u,_,v=np.linalg.svd(p[rim]-c); n=v[2]; wide=np.array([1.,0,0]); wide-=n*(wide@n); wide/=np.linalg.norm(wide); deep=np.cross(n,wide); deep*=np.sign(deep[2]); goal=np.array([988.,1087]) if s>0 else np.array([887.5,1088])   # where the portrait has it
    at=lambda k:mass.cam((c+wide*k[0]+deep*k[1])[None])[0]; k=np.zeros(2)
    for _ in range(8): J=np.array([(at(k+d)-at(k))/1e-3 for d in np.eye(2)*1e-3]).T; k=k+np.linalg.solve(J,goal-at(k))
    k=k*.5; k[1]=np.clip(k[1],-.0022,.0022); c2=c+wide*k[0]+deep*k[1]; left=(goal-at(k))/5717*.35; c2=c2+np.array([left[0],0,-left[1]]); print('nostril moves mm',(k*1000).round(1),'and',(left*1000).round(1))
    def small(x): d=x-c; a,b,h=d@wide,d@deep,d@n; return c2+np.outer(a*W,wide)+np.outer(b*T,deep)+np.outer(h,n)
    new=small(p[rim]); move=new-p[rim]; out=np.setdiff1d(np.where(np.linalg.norm(p-c,axis=1)<.02)[0],np.r_[rim,cave]); d,k=cKDTree(p[rim]).query(p[out],4); w=1/(d+3e-4); m=(move[k]*w[...,None]).sum(1)/w.sum(1,keepdims=True)
    cv=np.setdiff1d(cave,rim); q=small(p[cv]); p[out]+=m*(1-soft(d[:,0]/.0110))[:,None]; p[cv]=q; p[rim]=new; print('nostril mm',np.round(np.ptp(new,axis=0)*1000,1),len(cave))
E=np.unique(np.sort(np.concatenate([H.quads[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0); deg=np.bincount(E.ravel(),minlength=len(p))[:,None]; has=(deg[:,0]>2); deg=deg.clip(1)
z,x=p[:,2],np.abs(p[:,0]); tip=p[5054]; bridge=soft((z-tip[2]-.004)/.010)*soft((tip[2]+.052-z)/.010)*soft((.021-x)/.008)*(p[:,1]<-.075)*has; before=p.copy()
for _ in range(9):
    m=np.zeros_like(p); np.add.at(m,E[:,0],p[E[:,1]]); np.add.at(m,E[:,1],p[E[:,0]]); p+=(m/deg-p)*bridge[:,None]*.5
p[:,1]-=bridge*soft((.010-x)/.008)*np.clip(p[:,1]-before[:,1],0,.004)*.8; print('bridge moved mm',(np.linalg.norm(p-before,axis=1).max()*1000).round(2))
rims=np.r_[np.array(lines.RIM),tw[np.array(lines.RIM)]]; caves=np.r_[inside,tw[inside]]; d=cKDTree(p[rims]).query(p)[0]; calm=soft((.013-d)/.006)*(z<tip[2]+.004)*(p[:,1]<-.08)*has*(np.linalg.norm(p-tip,axis=1)>.007); calm[np.r_[rims,caves]]=0; before=p.copy()
for _ in range(7):
    m=np.zeros_like(p); np.add.at(m,E[:,0],p[E[:,1]]); np.add.at(m,E[:,1],p[E[:,0]]); p+=(m/deg-p)*calm[:,None]*.45
print('under the nose moved mm',(np.linalg.norm(p-before,axis=1).max()*1000).round(2))
M=H.mouth; u,l=lines.halves(p[M[:,2]][:,[0,2]])
for r,k in ((0,1.),(1,1.),(2,1.),(3,.35)):
    x=np.linspace(-.021,.021,60); f=lambda h:np.interp(x,*(lambda q:(q[np.argsort(q[:,0]),0],q[np.argsort(q[:,0]),2]))(p[M[h,min(r,2)]]))
    if r<3: gap=np.maximum(f(u)-f(l),0)
    mid=(f(u)+f(l))/2 if r<3 else mid
    for h,s in ((u,-1),(l,1)):
        i=M[h,r]; g=np.interp(p[i,0],x,gap); e=soft((.0215-np.abs(p[i,0]))/.003)
        if r<3: p[i,2]+=e*(np.interp(p[i,0],x,mid)+s*.00012-p[i,2])
        else: g3=np.interp(p[i,0],x,mid); p[i,2]=p[i,2]*(1-.62*e)+(g3+s*.00016)*.62*e; j=M[h,4]; p[j,2]+=.22*soft((.0215-np.abs(p[j,0]))/.003)*(np.interp(p[j,0],x,mid)-p[j,2])
# the lids lie where the photo has them, read again at ten times the size (pixels of f3.png, from the outer corner to the inner one)
from photolids import SEE
from rounder import rounder
def lids(p,k,turns=9):
    c,r=H.ball[k]; f=c+[0,-r,0]; J=np.array([(mass.cam((f+d)[None])[0]-mass.cam((f-d)[None])[0])/2e-3 for d in (np.array([1e-3,0,0]),np.array([0,0,1e-3]))]).T; back=np.linalg.inv(J); L=H.lid[k]; halves=lines.halves((p[L[:,2]]-c)[:,[0,2]]*1000); rows=[]; first=p.copy()
    for top,h in zip((True,False),halves):
        h=np.array(h); v=L[h,2]; h=h if abs(p[v[0],0])>abs(p[v[-1],0]) else h[::-1]; v=L[h,2]; t=lines.share((p[v]-c)[:,[0,2]]*1000); line=np.array(SEE[k]['up' if top else 'low'],float); e=lines.along(line,t); fo=lines.along(np.array(SEE[k]['fold'],float),.04+.92*t); m=(lambda x:x*x*(3-2*x))(np.clip(np.minimum(t,1-t)/.16,0,1)); rows.append((top,h,t,e,fo,m))
    mm=lambda q:((q-mass.cam(f[None])[0])@back.T)*1000; off={n:np.zeros((len(x[1]),2)) for n,x in enumerate(rows)}; offf=np.zeros((len(rows[0][1]),2))
    for turn in range(turns):
        put={}
        for n,(top,h,t,e,fo,m) in enumerate(rows):
            E=mm(e)+off[n]; F=mm(fo)+(offf if top else 0); d=np.gradient(E,axis=0); nn=np.stack([-d[:,1],d[:,0]],1); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; nn*=np.sign(nn[:,1:2].mean() or 1)*(1 if top else -1); m1=m[:,None]
            if top: g=F-E; nn=nn*.4+g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)*.6; R=[(E+nn*.7,-1.2),(E+nn*.05,.25),(E,1.1),(E+g*.5,1.6),(F,1.45),(F+nn*(.35+.25*m1)-[0,.25],2.5),(F+nn*(1.2+.9*m1),3.4)]
            else: R=[(E+nn*.7,-1.2),(E-nn*.22,.15),(E,1.0),(E+nn,1.6),(E+nn*(1.2+1.2*m1),2.2),(E+nn*(1.6+2.4*m1),2.7),(E+nn*(2.2+3.5*m1),3.)]
            for ring,(at,gap) in enumerate(R):
                g=np.full(len(t),float(gap)); cc=1-m
                if ring>=2: g=g*(1-cc)+np.maximum(g,np.where(t<.5,2.2+.35*(ring-2),1.4+.3*(ring-2)))*cc
                y=-np.sqrt(np.maximum((r*1000+g)**2-(at**2).sum(1),1)); q=c+np.c_[at[:,0],y,at[:,1]]/1000
                for a,x in zip(L[h,ring],q): put.setdefault(int(a),[]).append((x,(1,1,1,1,.85,.45,.15)[ring]))
        q=p.copy()
        for a,l in put.items(): x=np.mean([b for b,_ in l],0); q[a]=first[a]+(x-first[a])*l[0][1]
        s=rounder(H,q); left=[]
        for n,(top,h,t,e,fo,m) in enumerate(rows):
            er=e-mass.cam(s[L[h,2]]); left.append(np.linalg.norm(er,axis=1).mean()); off[n]+=.8*(er@back.T)*1000
            if top: offf+=.6*((fo-mass.cam(s[L[h,4]]))@back.T)*1000
    print(k,'lid off the photo, mm',np.round(np.array(left)/np.abs(J[0,0])*1000,3)); return q
for k in 'LR': p=lids(p,k)
# the nostrils slide over the skin of the nose to the two dark holes of the photo
from mathutils import Vector; from mathutils.bvhtree import BVHTree
def slide(p,rim,cave,goal,half,turns=6):
    outside=~np.isin(H.tri,cave).any(1); surf=np.vstack([p,p[rim].mean(0)]); cap=[[int(a),int(b),len(p)] for a,b in zip(rim,np.roll(rim,-1))]; tree=BVHTree.FromPolygons(surf.tolist(),H.tri[outside].tolist()+cap); eye=mass.Z['eye']; first=p.copy(); d0,near=cKDTree(p[rim]).query(p,3); fall=(1-soft((d0[:,0]-.002)/.0095))[:,None]; other=np.setdiff1d(np.where((d0[:,0]<.0115)&has&(np.linalg.norm(p-tip,axis=1)>.0035))[0],np.r_[rim,cave]); c=p[rim].mean(0); R=np.eye(3)
    s0=mass.cam(p[rim]); m0=s0.mean(0); a0=np.arctan2((s0-m0)[:,1]/7,(s0-m0)[:,0]/15); order=np.argsort(a0); a1=a0.copy(); a1[order]=np.linspace(-np.pi,np.pi,len(rim),endpoint=False)+a0[order[0]]+np.pi; aim=goal+np.c_[np.cos(a1),np.sin(a1)]*half; off=np.zeros_like(aim); wd=1/(d0+4e-4); wd/=wd.sum(1,keepdims=True)
    f=np.array([0,-.08,1.62]); J=np.array([(mass.cam((c+d)[None])[0]-mass.cam((c-d)[None])[0])/2e-3 for d in (np.array([1e-3,0,0]),np.array([0,0,1e-3]))]).T; back=np.linalg.inv(J)
    for turn in range(turns):
        new=[]
        for a,x0 in zip(aim+off,first[rim]):
            x=x0+np.r_[0,0,0]; e=back@(a-mass.cam(x0[None])[0]); x=x0+np.array([e[0],0,e[1]])
            for _ in range(3): dr=Vector(x-eye).normalized(); hit=tree.ray_cast(Vector(eye),dr)[0]; y=np.array(hit) if hit is not None else x; e=back@(a-mass.cam(y[None])[0]); x=y+np.array([e[0],0,e[1]])
            new.append(y)
        new=np.array(new); q=first.copy(); mv=new-first[rim]; m=(mv[near[other]]*wd[other][...,None]).sum(1)*fall[other]; w=first[other]+m; q[other]=[np.array(tree.find_nearest(Vector(x))[0]) for x in w]; q[rim]=new
        nc=new.mean(0); q[cave]=nc+[0,.0016,0]+(first[cave]-c)*[.55,.8,.62]; s=rounder(H,q); er=aim-mass.cam(s[rim]); off+=.7*er
    print('nostril off the photo, mm',np.round(np.linalg.norm(er,axis=1).mean()/5.7,2),'moved mm',np.round(np.linalg.norm(mv,axis=1).mean()*1000,1)); return q
for rim,cave,g in ((np.array(lines.RIM),np.setdiff1d(inside,lines.RIM),(988,1084.5)),(tw[np.array(lines.RIM)],np.setdiff1d(tw[inside],tw[np.array(lines.RIM)]),(887.5,1085.5))): p=slide(p,rim,cave,np.array(g,float),np.array([12.5,7.]))
# profile: her chin stood 13 mm behind the lips and the root of the nose hardly dipped; means of young Iranian women (PMC6181845, PMC4598381): nasofrontal 137-141, convexity 164-166 degrees, chin 1 mm behind the brow
eye=H.ball['L'][0][2]; h,x,front=p[:,2]-eye,np.abs(p[:,0]),soft((-.055-p[:,1])/.03); bell=lambda c,lo,up:np.exp(-(((h-c)/np.where(h<c,lo,up))**2)/2)
p[:,1]-=front*(.0042*bell(-.0975,.013,.0075)*np.exp(-(x/.019)**2/2)-.0030*bell(.0045,.0085,.0060)*np.exp(-(x/.0062)**2/2)+.0009*bell(.019,.007,.009)*np.exp(-(x/.016)**2/2)-.0008*bell(-.0605,.004,.005)*np.exp(-(x/.016)**2/2)-.0010*bell(-.0835,.0045,.004)*np.exp(-(x/.014)**2/2))
z=dict(np.load(f'{I}/body.npz')); q=z['points']; z['points']=np.c_[p[:,0],p[:,2],-p[:,1]].astype(q.dtype); print('moved at most mm',(np.abs(z['points']-q).max()*1000).round(2)); np.savez(f'{O}/body.npz',**z); shutil.copy(f'{I}/face3.npz',O)
