"""Laila's skin from her pictures: painther.py <in: folder with body.npz, face3.npz> <out> [views as name=file:yaw ...]; writes face_col, face_nor, face_rough. Built on skin.py of the tools; the joining is hers."""
import bpy, linesher, lines, sys, time, pickle, numpy as np, cv2, skin, facing, head as hd
from skin import soft, smooth, _far, _over
I,O=sys.argv[1:3]; SIZE=2048; T0=time.time(); TASK,SEG,NOR=('/tmp/w/models/'+n for n in ('face_landmarker.task','selfie_multiclass_256x256.tflite','normal-model-vitl16_384.onnx'))
say=lambda *a:print(*a,f'{time.time()-T0:.0f} s',flush=True)
V={'f3':dict(file='/tmp/w/h3/pics/f3.png',lines='f3',smooth=6,tile=720)}
for a in sys.argv[3:]: n,f=a.split('='); f,y=f.split(':'); V[n]=dict(file=f,yaw=float(y),smooth=6,tile=720)
if len(V)>1:   # the cameras of the views are known from depth.py
    import back_ray as BR; KNOWN=dict(left=BR.cb,right34=BR.ca); First=skin.Camera
    class Known:
        def __init__(s,q,size): s.q,s.size,s.mid,s.c,s.eye=q,size,np.array([512.,512]),BR.c0,BR.eye(q)
        def __call__(s,x): from scipy.spatial.transform import Rotation as Rt; y=(x-s.c)@Rt.from_rotvec(s.q[:3]).as_matrix().T+s.q[3:6]; return np.c_[y[:,:2]/y[:,2:]*np.exp(s.q[6])+512,y[:,2]]
import os
H=skin.Head(f'{I}/body.npz',f'{I}/face3.npz',SIZE); from rounder import rounder; H.p=rounder(H); H.n=skin.normals(H.p,H.tri); z_=np.load(f'{I}/face3.npz'); H.mark=(H.p[z_['mark_face']]*z_['mark_weight'][...,None]).sum(1); H.mark_n=(H.n[z_['mark_face']]*z_['mark_weight'][...,None]).sum(1); stale_=H.mark_n.copy(); who_,a_,b_,_=skin.raster(np.concatenate([H.uv[:,[0,1,2]],H.uv[:,[0,2,3]]])*SIZE,np.zeros((len(H.tri),3)),SIZE,SIZE); H.P=skin.spread(H.tri,H.p,who_,a_,b_); N_=skin.spread(H.tri,H.n,who_,a_,b_); H.N=N_/(np.linalg.norm(N_,axis=2,keepdims=True)+1e-9); read=facing.Reader(NOR); C=f'{O}/laid.pkl'
if os.environ.get('JOIN') and os.path.exists(C): laid=pickle.load(open(C,'rb'))
else:
    laid={}
    for n,v in V.items():
        if n!='f3':
            skin.Camera=lambda *a,_n=n,**k:Known(KNOWN[_n],np.float64(np.exp(KNOWN[_n][6])/KNOWN[_n][5])); lid_=np.array([i for q in skin.LIDS for i in q]); H.mark_n=stale_.copy(); H.mark_n[lid_]=-np.array([np.sin(np.radians(v['yaw'])),-np.cos(np.radians(v['yaw'])),0])
            if n=='left': u_=lambda i:tuple(float(q) for q in H.p[i]); mids_=[10,151,9,8,168,6,197,195,5,4,1,2,164,0,17,18,200,199,175,152]; ln_=np.load('side_line.npy'); at_=Known(BR.cb,1)(H.mark[mids_])[:,:2]; v['points']=[(263,(299,441),1.),(291,(257,619),1.),(358,(249,540),1.),(u_(12012),(540,422),1.),(u_(12072),(505,577),1.),(u_(12018),(583,484),1.)]+[(i,tuple(ln_[np.argmin(np.linalg.norm(ln_-q,axis=1))]),.6) for i,q in zip(mids_,at_)]; v['smooth']=.5
        laid[n]=skin.lay(H,v,TASK,SEG,read); skin.Camera=First; H.mark_n=stale_
    laid={n:{k:r[k] for k in ('colour','cos','skin','hair','size','facing')} for n,r in laid.items()}; pickle.dump(laid,open(C,'wb'))
say('laid')
P,m,on,N=H.P,H.mark,H.on,H.N; x,z=np.abs(P[...,0]),P[...,2]
def hairline():
    """Where her hair begins, read from the front picture: degrees to the side, degrees up (as LINE in head.py)."""
    r=laid['f3']; d=P-hd.MID; a=np.degrees(np.arctan2(d[...,0],-d[...,1])); e=np.degrees(np.arctan2(d[...,2],np.hypot(d[...,0],d[...,1]))); ok=on&(r['cos']>.1); out=[]
    for t in range(0,75,5):
        k=ok&(np.abs(np.abs(a)-t)<2.5)&(e>5); b=np.arange(5,80,1.); h=np.array([r['hair'][k&(np.abs(e-q)<1.5)].mean() if (k&(np.abs(e-q)<1.5)).sum()>20 else np.nan for q in b]); j=np.where(h>.5)[0]
        if len(j): out.append((t,b[j[0]]))
    return np.array(out,float)
L=hairline(); print('hairline',L.tolist()); 
L=np.array([q for q in L if q[0]<=40]); L=np.r_[L,[[46,10.5],[51,4.5],[56,-3],[62,-13],[69,-17],[75,-13],[80,-6],[86,-3],[92,-5],[97,-16],[102,-28],[108,-40],[114,-46],[120,-50],[126,-53],[140,-55],[180,-56]]]; np.save(f'{O}/hairline.npy',L); hd.LINE=L


def noise_(P,f,seed):
    """Soft uneven spots, -1..1, f in turns a metre."""
    r=np.random.default_rng(seed); out=0
    for _ in range(7): k=r.normal(size=3); k*=2*np.pi*f/np.linalg.norm(k)*r.uniform(.6,1.4); out=out+np.sin(P@k+r.uniform(0,6.3))
    return (out/2.6).astype(np.float32)
px=SIZE/2048; tone=np.array([.3,.55,.15]); kind=H.tkind[np.maximum(H.who,0)]; face=(kind<2)&on
near=lambda sets,r:soft(1.35-np.min([_far(P,on,q) for q in sets],0)/r)
edge=[H.p[H.lid[k][:,lines.EDGE]] for k in 'LR']; crease=[H.p[H.lid[k][:,6]] for k in 'LR']
brow=near([m[s] for s in skin.BROWS],.0085); eye=np.maximum(near(edge,.0065),near(crease,.004)); lip=near([H.p[H.mouth[:,lines.BORDER]]],.0045)
hole=soft(1.35-np.minimum(_far(P,on,m[[98,97,2]]),_far(P,on,m[[327,326,2]]))/.0065)*(z<m[2][2]+.006)
special=np.clip(brow+eye+lip+hole,0,1); over=_over(P)
SAY=dict(f3=1.0,left34=.5,right34=.5,left=.35,right=.35); SIDE=dict(left34=1,right34=-1,left=1,right=-1)
layers,weights,seen,goal=[],[],{},None
for n,r in laid.items():
    ok=face&(r['cos']>.05); c=skin.unlit(H,r,ok); plain=ok&(r['skin']>.8)&(r['cos']>.5)&(special<.05)&(kind==0); mid=np.median(c[plain],0); goal=mid if goal is None else goal; c=c*(goal/mid)
    if n=='f3': photo=c
    dark=soft((.55-c@tone/(goal@tone))/.25); w=np.clip(r['cos'],0,1)**2*SAY[n]*soft((r['skin']-.3)/.5)*(1-dark*(1-special))*soft((-over-1.5)/4)
    if n!='f3': w=w*soft((P[...,0]*SIDE[n]-(.030 if '34' in n else .050))/.02); v_=smooth(np.dstack([(w>.03)*1.]*3).astype(np.float32),on,15*px)[0][...,0]; w=w*soft((v_-.50)/.45)
    w=np.where(w<.02,0,w).astype(np.float32); layers.append(c); weights.append(w); seen[n]=w
    layers.append(c[:,::-1]); weights.append(w[:,::-1]*.05)   # the other half, only where nothing else is seen
J=f'{O}/joined.npy'
if os.environ.get('JOIN')=='2': c=np.load(J)
else: c=skin.bands(layers,weights,[s*px for s in (3,8,20,50)]); c=np.maximum(skin.fill(c,face&(np.sum(weights,0)>.02)),1e-3); np.save(J,c); 
y=np.log(c); say('joined')
bare=face&(sum(weights[::2])>.25)&(over<-4)&(z>1.545); a,b=(smooth(y,face,s*px)[0] for s in (7,26)); e,there=smooth(y,bare,90*px); e=np.where((there>.03)[...,None],e,skin.fill(e,there>.03))
even=e.mean(2,keepdims=True)-np.median(e[bare],0).mean(); broad=e-.55*even; hue=broad-broad.mean(2,keepdims=True); med=np.median(hue[bare],0); broad=broad-.35*(hue-med)
known=np.maximum.reduce([soft((l['cos']-(.45 if n=='f3' else .35))/.22)*(seen[n]>.02) for n,l in laid.items()]); known=smooth(np.dstack([known]*3).astype(np.float32),on,14*px)[0][...,0]*face; known=np.maximum(known,keep0:=np.clip(np.maximum.reduce([brow,eye,hole,lip]),0,1))[...,None]
mid_=np.median(broad[bare&(known[...,0]>.9)],0); broad=known*broad+(1-known)*mid_; b=None
low=np.maximum(soft((1.548-z)/.030)*soft((P[...,1]+.066)/.022),soft((1.530-z)/.02))[...,None]
ear=soft(cv2.GaussianBlur(skin.thin(H),(0,0),3*px)/.25); kv_=np.maximum.reduce([soft((l['cos']-.30)/.25)*(seen[n]>.02) for n,l in laid.items() if n!='f3']+[np.zeros(P.shape[:2])]); kv_=smooth(np.dstack([kv_]*3).astype(np.float32),on,10*px)[0][...,0]; side=np.maximum(soft((x-.060)/.010)*(1-.8*kv_),soft((over+5)/4))
keep=np.clip(np.maximum.reduce([brow,eye,hole,lip]),0,1)[...,None]
b=smooth(y,face,26*px)[0]; k_=known; d,t,b=(y-a)*k_,(a-b)*k_,(b-e)*k_; s_=side[...,None]*(1-keep)
live=broad+float(os.environ.get('BLOOM','.45'))*skin.bloom(P,m)*(1-keep)+(1-low)*(1-s_)*(np.clip(b,-.20,.16)+np.clip(t,-.22,.16)+np.clip(d,-.45,.25))
own=broad+(1-s_)*(b+t+d); y=live*(1-keep)+own*keep
hue=y-y.mean(2,keepdims=True); off=hue-np.median(hue[bare],0); y=y-(off-.20*np.tanh(off/.20))*(1-lip[...,None])
y=y*(1-low)+low*(np.log(goal)-.06+.4*np.clip(t,-.1,.1))
y=y+.026*(1-keep)*(1-low)*(1-.6*s_)*(noise_(P,150,1)+noise_(P,330,2))[...,None]*np.array([.35,1.,1.05]); y=y-.95*skin.freckles(H,m,130,5)[...,None]*np.array([.16,.32,.38])*(1-keep)
c=np.exp(y); fold=.5*skin.folds(H)
dim=.72*cv2.GaussianBlur(skin.cavity(H),(0,0),2.5*px)[...,None]; dim=dim*(1-.6*kv_[...,None]*soft((x-.06)/.006)[...,None]); c=c*(1-dim)+np.array([.060,.020,.015])*dim
c=c*np.array(eval(os.environ.get('TONE','[.476,.478,.508]')))*float(os.environ.get('LIGHT','1.12'))   # as dark as Arman's in the light of the game, she a little lighter
s1_=(P[...,1]*.42+z*.91)*1.; streak_=(np.sin(s1_*5200+3*np.sin(P[...,1]*260+s1_*300))+np.sin(s1_*8300+2+4*np.sin(P[...,1]*190))+.8*np.sin(s1_*2900+5+3*np.sin(P[...,1]*140)))/2.8
line_=skin.scalp(H,over)*face*(1-special)*(1-ear); sb_=soft((x-.050)/.022)[...]; shade=((1-sb_)*soft((over+3-2.5*skin._grain(P))/11)**1.15+sb_*soft((over+7*soft((-.012-P[...,1])/.02)+7.5-.6*skin._grain(P)+5*streak_)/9)**1.1)*(z>1.60)*(1-ear*soft((4-over)/3)); nape_=(P[...,1]>.012)&(z>1.54); shade=np.where(nape_,soft((over+5-.5*skin._grain(P))/9)**1.4,shade); dark=np.maximum(.93*shade,.55*(1-sb_)*cv2.GaussianBlur(line_.astype(np.float32),(0,0),1.5*px)*soft((over+7)/9))*face; T_=np.array(eval(os.environ.get('TONE','[.476,.478,.508]')))*float(os.environ.get('LIGHT','1.12')); zone=soft((over+13)/7)*soft((laid['f3']['cos']-.15)/.17)*(z>1.60)*(1-ear)*face*(1-special); dark=dark*(1-zone)+soft((over-25+22.5*soft((x-.036)/.026)+2.5*streak_*soft((x-.040)/.022))/7)*face*zone
c=c*(1-zone[...,None])+photo*T_*zone[...,None]; 
if os.path.exists('/tmp/w/h3/edge.npy'):   # hair painted on the skin runs out from the real edge of the hair at the temples
    sys.path.insert(0,'/tmp/w/h3/head'); import hair2; hair2.LINE=L; import hair3; end_=np.load('/tmp/w/h3/edge.npy'); d_=P-hd.MID; d_=d_/np.maximum(np.linalg.norm(d_,axis=-1,keepdims=True),1e-9); f_=np.arctan2(d_@hair3.U,d_@hair3.R)%(2*np.pi); g_=np.degrees(np.interp(f_,np.linspace(0,2*np.pi,len(end_)+1),np.r_[end_,end_[0]])-np.arccos(np.clip(d_@hair2.KNOT,-1,1)))
    a_=np.abs(np.degrees(np.arctan2(d_[...,0],-d_[...,1]))); wide_=3.2+2.6*soft((a_-50)/12); under_=soft((g_+wide_+.42*wide_*streak_-.4*skin._grain(P))/(wide_*1.05))**1.15*soft((a_-34)/12)*soft((90-a_)/7)*(z>1.60)*face*(1-ear)*(1-special); dark=np.maximum(dark,.97*under_); print('painted to the edge',round(float(under_.max()),2),int((under_>.5).sum()))
TL_=np.array([[40,19],[44,15.5],[46,9],[47.5,1],[49,-7],[51,-14],[53.5,-17.5],[56,-18],[60,-15.5],[65,-13.5],[70,-12.5],[78,-12.5]]); q_=P-hd.MID; aT=np.abs(np.degrees(np.arctan2(q_[...,0],-q_[...,1]))); eT=np.degrees(np.arctan2(q_[...,2],np.hypot(q_[...,0],q_[...,1]))); far_=np.minimum(eT-np.interp(aT,TL_[:,0],TL_[:,1]),np.maximum((aT-np.interp(eT,[-18,-14,-7,1,9,15.5,19],[53.5,51,49,47.5,46,44,40]))*.95,(eT+9)*0-9)+2.2)
dark=np.maximum(dark,.93*soft((far_-.6+1.6*streak_-1.1*skin._grain(P)+1.2*np.sin(eT*.9+1.1*np.sin(eT*.37)))/8.5)**1.25*soft((aT-34-2*streak_)/13)*soft((80-aT)/5)*(z>1.60)*face*(1-ear)*(1-special))   # the temple down to the ear, as in the side view (templeline.py)
ear_=soft((x-np.where((P[...,1]<-.013)&(P[...,1]>-.031)&(z<1.645),.0595,.0672))/.005)*soft((P[...,1]+.037)/.006)*soft((.015-P[...,1])/.008)*soft((z-1.560)/.008)*soft((1.676-z)/.005)*soft((P[...,1]+.026)/.010)*soft((1.655-z)/.010); dark=dark*(1-ear_); eb_=smooth(np.log(np.maximum(c,1e-4)).astype(np.float32),on&(ear_>.02),13*px)[0]; ew_=.8*ear_[...,None]*(kind==0)[...,None]; c=np.exp(np.log(np.maximum(c,1e-4))*(1-ew_)+eb_*ew_);    # no hair colour under the ears (earpiece.py has the ears themselves)
c=c*(1-dark[...,None])+np.array([.0095,.0084,.0080])*dark[...,None]
sys.path.insert(0,'/tmp/w/h3/head'); import mass as MS; rim_=np.array(lines.RIM); tw_=lines.twins(H.raw,H.quads); rims_=[H.p[rim_],H.p[tw_[rim_]]]; dense_=lambda q:np.concatenate([q+(np.roll(q,-1,0)-q)*t for t in np.arange(0,1,.1)]); far_=np.min([_far(P,on,dense_(q)) for q in rims_],0); cav_=skin.cavity(H)
q_=MS.cam(P.reshape(-1,3)).reshape(SIZE,SIZE,2).astype(np.float32); q0_=q_; q_=q_+cv2.remap(MS.Z['move'],q_[...,0]+4,q_[...,1]+4,cv2.INTER_LINEAR); from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree as KD
rs_=[MS.cam(r) for r in rims_]; goal_=[np.array([988.,1084]),np.array([887.5,1085])]; to_=[g+(s-(s.max(0)+s.min(0))/2)*np.array([26.,15.])/np.ptp(s,0)-s for s,g in zip(rs_,goal_)]   # the rims belong on the edge of the dark holes of the portrait
all_=np.concatenate(rims_); d_=KD(all_).query(H.p)[0]; ring_=np.where((d_>.0115)&(d_<.017)&(H.p[:,1]<-.08)&(H.p[:,2]<m[2][2]+.022))[0]; rq_=MS.cam(H.p[ring_]); rm_=np.array([MS.Z['move'][int(b)+4,int(a)+4] for a,b in rq_]); keep_=np.unique(np.round(rq_/3),axis=0,return_index=True)[1]
near_=on&(far_<.0135); warp_=RBFInterpolator(np.concatenate([*rs_,rq_[keep_]]),np.concatenate([*to_,rm_[keep_]]),kernel='thin_plate_spline',smoothing=2.,neighbors=50); q_[near_]=q0_[near_]+warp_(q0_[near_].astype(float)); print('nose: rim moves px',np.round(to_[0].mean(0),1),np.round(to_[1].mean(0),1),'around',rm_.mean(0).round(1)); im_=MS.lin(cv2.imread(str(MS.Z['pic']))[:,:,::-1].astype(np.float32)/255).astype(np.float32); u8_=(MS.srgb(im_)*255).clip(0,255).astype(np.uint8); hole_=np.zeros(im_.shape[:2],np.uint8); [cv2.ellipse(hole_,(int(g[0]),int(g[1])+2),(24,18),0,0,360,255,-1) for g in goal_]; pass   # the holes of the photo lie on the holes of the shape
direct=cv2.remap(im_,q_[...,0],q_[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(1e-3,1)
under=(soft((.0125-far_)/.005)*face*soft((N@np.array([0,-1.,0])+.25)/.3)*soft((m[2][2]+.016-z)/.004)*soft((z-m[2][2]+.007)/.003)).astype(np.float32); under=cv2.GaussianBlur(under,(0,0),2)[...,None]; c=c*(1-under)+direct*T_*1.04*under
rimd_=(.12*soft((.0034-far_)/.0034)*face*(z<m[2][2]+.012))[...,None]; c=c*(1-rimd_*np.array([.78,1.,1.]))
seam_=np.min([_far(P,on,dense_(H.p[H.mouth[:,2]]))],0); line2_=(.60*np.exp(-(seam_/.00075)**2)+.22*np.exp(-(seam_/.0022)**2))*on*(np.abs(P[...,0])<.0235); c=c*(1-line2_[...,None]*np.array([.86,1.,1.]))
for k_ in 'LR':   # the lids straight from the photo: shape and photo lie on each other here
    L_=H.lid[k_]; h_=lines.halves((H.p[L_[:,2]]-H.ball[k_][0])[:,[0,2]]*1000); curve_=lambda i:np.concatenate([H.p[i][:-1]+(H.p[i][1:]-H.p[i][:-1])*t for t in np.arange(0,1,.125)]); du_,dl_=(_far(P,on,curve_(L_[np.array(h),2])) for h in h_); dm_=np.minimum(du_,dl_); at_=on&(kind==0)&(dm_<.0072)
    r_=q0_[at_].copy(); r_[:,1]+=-2.6*soft((.0030-du_[at_])/.0026)*(du_[at_]<=dl_[at_])+1.4*soft((.0022-dl_[at_])/.0018)*(dl_[at_]<du_[at_]); v_=cv2.remap(im_,r_[None,:,0].astype(np.float32),r_[None,:,1].astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)[0].clip(1e-3,1); g_=soft((.0070-dm_[at_])/.0032)[:,None]; c[at_]=c[at_]*(1-g_)+v_*T_*1.04*g_
gr_=[np.concatenate([H.p[f(a)]+(H.p[f(b)]-H.p[f(a)])*np.arange(0,1,.1)[:,None] for a,b in zip((7052,7053,11669,7057,7119,7121),(7053,11669,7057,7119,7121,7120))]) for f in (lambda i:i,lambda i:tw_[i])]; fd2_=np.min([_far(P,on,g) for g in gr_],0)   # the fold behind the wings of the nose
deep_=(cv2.GaussianBlur(soft((cav_-.08)/.30).astype(np.float32),(0,0),1.5)*(far_>.006)*soft((fd2_-.004)/.003))[...,None]; c=c*(1-deep_)+np.array([.034,.012,.009])*deep_
in_=np.array(lines.nostril(H.quads)[0]); in_=np.setdiff1d(np.r_[in_,tw_[in_]],np.r_[rim_,tw_[rim_]]); cave_=np.isin(H.tri,in_).any(1)[np.maximum(H.who,0)]&on; cave_=np.clip(2*cv2.GaussianBlur(cave_.astype(np.float32),(0,0),1.3)-1,0,1)[...,None]
bs_=np.exp(broad)*T_; sill_=(face*soft((.0060-far_)/.0035)*soft((m[2][2]+.0005-z)/.0025))[...,None]*(1-.75*under); c=c*(1-sill_)+bs_*(1-.42*np.exp(-(far_/.0011)**2)[...,None]*np.array([.8,1.,1.]))*sill_   # the skin below the nostrils is plain, the shadow runs out softly
bk_=np.min([_far(P,on,np.concatenate([H.p[f(a)]+(H.p[f(b)]-H.p[f(a)])*np.arange(0,1,.1)[:,None] for a,b in ((7088,7055),(7055,7095),(7095,7054),(7054,7076),(7076,7069))])) for f in (lambda i:i,lambda i:tw_[i])],0); in2_=soft((bk_-.0001)/.0010)[...,None]; c=c*(1-cave_)+(bs_*np.array([.38,.30,.28])*(1-in2_)+np.array([.030,.011,.008])*in2_)*cave_
c=np.where((kind==2)[...,None],np.array([.215,.090,.068]),c); c=np.where((kind==3)[...,None],np.array([.105,.038,.033]),c); c=skin.fill(c,on)
sm_=H.p[H.mouth[:,2]]; sm_=sm_[np.argsort(sm_[:,0])]; up_=(skin._lips(H)*on*soft((z-np.interp(P[...,0],sm_[:,0],sm_[:,2])+.0004)/.0014))[...,None]; c=c*(1+up_*(np.array([.86,.94,1.22])-1))   # the upper lip was too orange
uf_=f'{O}/under_fix.npy'; c=c*(cv2.resize(np.load(uf_),(SIZE,SIZE),interpolation=cv2.INTER_LINEAR)[...,None] if os.path.exists(uf_) else 1); k_=(np.clip((cv2.resize(np.load(uf_),(SIZE,SIZE))-1)/.7,0,1)*.40)[...,None] if os.path.exists(uf_) else 0; c=c*(1-k_)+(c@np.array([.3,.59,.11]))[...,None]*np.array([1.28,.95,.78])*k_; fx_=f'{O}/tone_fix.npy'; c=c*(cv2.resize(np.load(fx_),(SIZE,SIZE),interpolation=cv2.INTER_LINEAR) if os.path.exists(fx_) else 1)
import neck; c=neck.even(P,on,c)
fd_=np.min([_far(P,on,(g-np.array([0,.0009,0]))[:40]) for g in gr_],0); sd_=soft((np.abs(N[...,0])-.35)/.4)*face; dk_=(.30*np.exp(-(fd_/.0012)**2)+.26*np.exp(-(fd_/.0036)**2)*soft((m[4][1]+.0215-P[...,1])/.002))*sd_*soft((z-m[2][2]+.004)/.005); c=c*(1-dk_[...,None]*np.array([.80,1.,1.03]))   # as dark as in the side view
R=dict(colour=c,brow=brow,eye=eye,lip=skin._lips(H)*on,beard=0*brow,hair=dark,face=face,goal=goal,fold=fold,bare=face*(1-dark)*(1-.6*lip),above=soft((z-m[2][2]-.004)/.014),seen=seen)
grain=skin.pores('/mnt/project-files/sangar/part1/jan_design/pieces/head/eyes_close_2.jpg',(1943,1090,2430,1400),H)*float(os.environ.get('PORE','1.1'))   # only the grain of skin, from the clean cheek of that picture
made=skin.carved(H,laid,R); normal,rough=skin.relief(H,R,grain,made); kn=known**1.5*(kind<2)[...,None]+(kind>=2)[...,None]; kn=kn*(1-.85*soft((.010-far_)/.004))[...,None]*(1-.9*ear_[...,None]); rough=np.maximum(rough,.555); normal=np.array([.5,.5,1.])*(1-kn)+normal*kn; say('relief')
col=skin.srgb(c*np.exp(.03*grain*R['bare'])[...,None]); w=lambda n,q:cv2.imwrite(f'{O}/{n}.jpg',(np.clip(q,0,1)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,94])
import earpiece; col,normal,rgh_=earpiece.lay(col,normal.copy(),np.dstack([skin.thin(H),rough,rough]),H); w('face_col',col[:,:,::-1]); w('face_nor',normal[:,:,::-1]); w('face_rough',rgh_); say('written')
