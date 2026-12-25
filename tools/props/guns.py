"""Guns for the story "Sangar": public/assets/guns/guns.glb out of downloaded models (docs/credits/sangar_guns.json).
python guns.py <folder with id/m.glb> <work folder> [shape,lows,pack,bake,paint,write]   Needs bpy, numpy, scipy, PIL and node. Axes: +z muzzle, +y up, +x left; metres."""
import sys,os,re,json,math,pickle,bpy,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from guns_lib import *
RAW,WORK=sys.argv[1:3];STEPS=(sys.argv[3] if len(sys.argv)>3 else 'shape,lows,pack,bake,paint,write').split(',');OUT=os.path.abspath(HERE+'/../../public/assets/guns');os.makedirs(WORK,exist_ok=True)
FWD=np.eye(3);SIDE=np.array([[0,0,-1.],[0,1,0],[1,0,0]])  # models that lie along z or along x
# source: file, how it lies, metres per unit, place of the right palm (metres, before it becomes the origin)
SRC={'auto':('5c5c30e6',FWD,.87/880.4,(.1175,.537,-.352)),'rifle':('f6a2160d',FWD,1.13/15.04,(0,.022,-.3)),'pistol':('fc8763e7',SIDE,.001,(0,-.035,-.19)),'machine':('79bc67a7',FWD,1.19/11.22,(-.027,.075,-.288)),
 'long':('d4a94122',FWD,1.22/3.737,(-.0393,.987,.137)),'shotgun':('04741a40',SIDE,1.12/1.667,(0,.017,-.245)),'heavy':('070de1ca',FWD,1.6/14.53,(0,.596,.0275)),'grenade':('886637c9',FWD,.117/6.6,(0,.012,0))}
# parts: (name, objects, loose pieces or None for all). The first rule that fits wins; what is left is the body. '-' is thrown away
RULES={'auto':[('-','Remen|Smotka|Puly|Magazin1',None),('mag','Magazin2',None),('bolt','AKM32',None),('safety','AKM2[23]',None),('trigger','AKM13',None)],
 'rifle':[('-','Object_[238]$',None),('mag','Object_4',[0]),('bolt','Object_6',None),('bolt','Object_7',[8,11]),('trigger','Object_7',lambda q:(q[...,2]>-.241)&(q[...,2]<-.218)&(q[...,1]>-.016)&(q[...,1]<.02)&(abs(q[...,0])<.008))],
 'pistol':[('-','bullet|skore_low.001',None),('mag','skore_low',None),('slide','^a_|^x_',None),('hammer','^s_',None),('trigger','trigger',None)],
 'machine':[('mag','box',None),('mag','body',lambda q:(q[...,0]<-.085)&(q[...,1]<.145)&(q[...,2]>-.126)&(q[...,2]<-.03)),('body','body',lambda q:q[...,2]>.03),('cover','body',lambda q:(q[...,0]>-.006)&(q[...,0]<.0145)&(q[...,1]>.192)&(q[...,2]>-.118)&(q[...,2]<-.039)),('belt','bullet|iron',None),('bolt','Trigger_AK_s',None),('trigger','Trigger_AK',[1]),('bipod','leg',None),('cover','body',[1,2,5,6,7,8,10,12,13,15,16,28,31,36,41,46,47,52,54,55,60,63,64,65,68])],
 'long':[('-','001',None),('mag','Obj_0',[18]),('bolt','Obj_0',[0]),('safety','Obj_0',[1,5]),('trigger','Obj_0',[38])],
 'shotgun':[('barrels','barrel|forearm|chambers',None),('trigger','trigger',None),('lever','release',None)],
 'heavy':[('-','Object_4',[*range(9),23,24,*range(31,35),41,50,51,*range(61,69)]),('-','Object_7',[0,1,23,24,72,73]),('cradle','Object_8',None),('cradle','Object_4',[9,14,15,52,58,59,60]),('cradle','Object_6',[55]),('cradle','Object_7',[2,*range(7,18),71]),('cradle','Object_3',[0]),('trigger','Object_4',[21])],
 'grenade':[('-','001',None),('lever','007',[0]),('pin','007',[2,4])]}
WANT={'auto':12500,'rifle':12500,'pistol':3950,'machine':13300,'long':12850,'shotgun':5000,'heavy':8600,'grenade':980};LOW={'auto':1500,'rifle':1520,'pistol':870,'machine':1480,'long':1530,'shotgun':1230,'heavy':1625,'grenade':270}
SETS=[];NAME='guns';MADE={k:-i for i,k in enumerate(['steel','brass','copper','paint','dark','glass','rubber','','polymer','tan','cloth','alloy','red'],2)}  # below 0; -9 is FAR: colour made here, without a source picture
FAR=-9  # the plain meshes for the distance: they take their colours from the near ones
def parts(gun):
    f,A,s,palm=SRC[gun];objs,j,_=read(f'{RAW}/{f}/m.glb');L=[]
    for o in objs:
        o['p']=o['p']@A.T*s;o['n']=o['n']@A.T;l=loose(o);done=np.zeros(len(o['t']),bool)
        img=j['materials'][o['mat']];tex=lambda d:None if not d else j['textures'][d['index']].get('source',j['textures'][d['index']].get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
        q=img.get('pbrMetallicRoughness',{});sg=img.get('extensions',{}).get('KHR_materials_pbrSpecularGlossiness',{});key=(f,tex(q.get('baseColorTexture') or sg.get('diffuseTexture')),tex(q.get('metallicRoughnessTexture')),tex(img.get('normalTexture')),tone(gun,o['name']))
        if gun=='heavy': o['src']=np.full(len(o['t']),MADE['steel'])
        else:
            if key not in SETS: SETS.append(key)
            o['src']=np.full(len(o['t']),SETS.index(key))
        for part,name,which in [*RULES[gun],('body','',None)]:
            if not re.search(name,o['name']): continue
            h=~done&(np.ones(len(done),bool) if which is None else which(o['p'][o['t']]).all(1) if callable(which) else np.isin(l,which))
            if h.any() and part!='-': L.append((part,keep(o,h)))
            done|=h
    if gun=='long': L=[(k,even(m,32)) for k,m in L]
    if gun=='heavy':  # bare grey shapes: grips of dark rubber
        G=[]
        for k in dict.fromkeys(k for k,_ in L):
            P=join([m for q,m in L if q==k]);X=P['p'][P['t']]-palm;c=X.mean(1)-[0,.0985,0];n=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]);P=keep(P,~((c[:,2]>.045)&(c[:,2]<.702)&(np.hypot(c[:,0],c[:,1])<.028)&((n*c)[:,:2].sum(1)<-.3*np.linalg.norm(n,axis=1)*np.hypot(c[:,0],c[:,1]))));d=dress(*prisms(P['p'],P['t']));c=d['p'][d['t']].mean(1);d['src']=np.where((abs(abs(c[:,0])-.0385)<.018)&(c[:,2]<-.6)&(abs(c[:,1]-.688)<.044),MADE['rubber'],MADE['steel']);G.append((k,d))
        L=G
    return {k:join([m for q,m in L if q==k]) for k in dict.fromkeys(q for q,_ in L)},np.array(palm)
def tone(gun,name):
    """what the parts of a model that are no metal are made of"""
    if gun=='machine': return 'all paint' if 'box' in name else 'all brass' if 'bullet' in name else 'machine' if name.startswith('wood') or name.startswith('han') else 'all steel'
    return {'grenade':'green','pistol':'bakelite'}.get(gun,'bakelite' if 'AKM08' in name or 'AKM09' in name else gun)
def made(P,T,kind,**k): m=dress(P,T,**k);m['src']=np.full(len(m['t']),MADE[kind]);return m
def cartridge(case,length,base,neck,n,tip=True,rim=1.02):
    """a round along z, its base at 0"""
    r=base/2;s=neck/2;c=[(0,0),(r*rim,0),(r*rim,.0014),(r*.86,.0019),(r*.86,.0026),(r,.0034),(r*.93,case*.74),(s*1.06,case*.83),(s*1.05,case)];L=[made(*lathe(c+([(s*.6,case),(0,case*.9)] if not tip else []),n),'brass')]
    if tip: L.append(made(*lathe([(s,case),(s*.97,case+(length-case)*.35),(s*.62,case+(length-case)*.75),(s*.2,length),(0,length)],n),'copper'))
    return join(L)
def extras(gun,G,palm):
    """what the models lack: closed dark wells and chambers, the scope, belts"""
    def load(part,at,up,*a,**k): m=cartridge(*a,**k);G['+'+part]={**m,'p':turned(m['p'],'x',-up)+at,'n':turned(m['n'],'x',-up)}
    if gun in TOP: load('mag',*TOP[gun][:2],*TOP[gun][2:],8)
    if gun in WELL:
        w,(y0,a0,b0),(y1,a1,b1)=WELL[gun];P=np.array([(x,y,z) for x in(-w,w) for y,a,b in((y0,a0,b0),(y1,a1,b1)) for z in(a,b)])+palm;T=box((0,0,0),(1,1,1),True)[1];G['+body']=made(P,T[(np.isin(T,(0,1,4,5))).sum(1)<3],'dark')
    if gun in BORE:
        part,L=BORE[gun];q=[G['+'+part]] if '+'+part in G else []
        for x,y,z,r,way in L: a=np.arange(12)/12*2*math.pi;T=np.array([(0,i+1,(i+1)%12+1) for i in range(12)]);q.append(made(np.r_[[(0,0,0)],np.c_[np.cos(a)*r,np.sin(a)*r,a*0]]+[x,y,z]+palm,T if way>0 else T[:,::-1],'dark'))
        G['+'+part]=join(q)
    if gun=='grenade':  # a ring of few sides in place of one of 1500 triangles
        r=G['pin'];l=loose(r);k=np.argmax(np.bincount(l));q=r['p'][r['t'][l==k]].reshape(-1,3);c=(q.min(0)+q.max(0))/2;A=np.linalg.svd(q-c,full_matrices=False)[2];R=np.linalg.norm(q-c,axis=1);R=(R.min()+R.max())/2;T=[];P=[]
        for i in range(20):
            a=i/20*2*math.pi;d=math.cos(a)*A[0]+math.sin(a)*A[1]
            for j in range(5): b=j/5*2*math.pi;P.append(c+d*(R+.0009*math.cos(b))+A[2]*.0009*math.sin(b));e=(i+1)%20;f=(j+1)%5;T+=[(i*5+j,e*5+j,e*5+f),(i*5+j,e*5+f,i*5+f)]
        T=np.array(T);T=T if np.linalg.det(A)<0 else T[:,::-1];G['pin']=keep(r,l!=k);G['+pin']=made(P,T,'steel',angle=80)
    if gun=='long':
        o,_,_=read(f'{RAW}/fe40c5c2/m.glb');L=[]
        for q in o:
            if not q['name'].startswith('Cube.030'): continue
            p=q['p']@SIDE.T*(1.22/412.1);l=loose(dict(p=p,t=q['t']))
            for i in range(l.max()+1):
                m=keep({**q,'p':p},l==i);low=m['p'].min(0)+SCOPE-palm
                if low[0]>.01 and low[1]<.074 and not(.026<low[1]<.03 and low[2]>.09) or .1138<low[2]<.12: continue  # its long clamp belongs to another receiver
                L.append(made(m['p']+SCOPE,m['t'],'glass' if '021' in q['name'] else 'rubber' if '017' in q['name'] and i==0 else 'steel',fix='021' not in q['name']))
        L+=[made(*box(np.array(c)+palm,z),'steel') for c,z in(((.0245,.0575,.062),(.008,.026,.098)),((.027,.041,.103),(.009,.012,.02)),((.031,.052,.03),(.006,.009,.034)))];G['scope']=join(L)
    if gun=='heavy':  # a barrel inside the cooling rings, the belt and its box
        G['body']=join([G['body'],made(*lathe([(0,.04),(.0195,.04),(.0195,.705),(0,.705)],10,palm+[0,.0985,0]),'steel',angle=50)]);z=-.19;R=[]
        for i in range(11):
            a=min(i,3)*.0;b=max(0,i-2)*.21;x=.052+(.034*min(i,2) if i<3 else .068+sum(.034*math.cos((k+1)*.21) for k in range(i-2)));y=.744-sum(.034*math.sin((k+1)*.21) for k in range(max(0,i-2)));c=cartridge(.108,.147,.0217,.0132,6);p=c['p']-[0,0,.07];R.append({**c,'p':turned(p,'z',-b)+[x,y,z],'n':turned(c['n'],'z',-b)})
            R.append(made(*[turned(box((0,0,0),(.036,.0275,.03))[0],'z',-b)+[x,y,z-.02],box((0,0,0),(1,1,1))[1]],'steel'))
        G['belt']=join(R);b=[box((.345,.43,-.2),(.2,.23,.25)),box((.345,.549,-.2),(.206,.012,.256)),box((.345,.40,-.2),(.207,.02,.257)),box((.452,.45,-.2),(.012,.03,.12))];G['mag']=join([made(p,t,'paint') for p,t in b])
# dark lining of the magazine well: half width, then height, back and front end at the bottom and at the top; dark ends inside the barrels: place, radius, way they face (seen from the palm)
WELL={'auto':(.0118,(.0525,-.03,.19),(.0805,-.03,.19)),'rifle':(.0158,(.012,.095,.2),(.043,.095,.2)),'long':(.0118,(.05,.015,.212),(.07,.015,.212)),'pistol':(.0108,(-.052,-.038,.016),(.068,-.02,.034))}
BORE={'auto':('body',[(0,.0803,.56,.006,1)]),'rifle':('body',[(0,.062,.8,.0052,1)]),'long':('body',[(.0008,.0837,.864,.0055,1)]),'machine':('body',[(.0019,.0966,.786,.0065,1)]),'pistol':('body',[(0,.1079,.166,.0054,1)]),'heavy':('body',[(.001,.0985,.912,.0135,1)]),'shotgun':('barrels',[(x,.0565,z,.0112,w) for x in(-.0155,.0155) for z,w in((.745,1),(.137,-1))])}
SCOPE=np.array([-.0393,1.0,.40]);TOP={'auto':((.1175,.603,-.247),.05,.0387,.056,.0113,.0079),'rifle':((0,.0385,-.184),.03,.0563,.0782,.0117,.0079),'long':((-.0393,1.0505,.27),.03,.0537,.077,.0124,.0079),'pistol':((0,.055,-.203),.12,.018,.025,.0099,.0094)}
def small(gun):
    if gun=='shell': P,T=lathe([(0,0),(.0058,0),(.0055,.029),(.0043,.033),(.0043,.0387),(0,.036)],7);return {'body':made(P-[0,0,.019],T,'brass')}
    if gun=='round': m=cartridge(.0387,.056,.0113,.0079,10);return {'body':{**m,'p':m['p']-[0,0,.028]}}
    L=[]
    for i in range(5): m=cartridge(.0563,.0782,.0117,.0079,7,rim=1.16);a=(i-2)*.035;L.append({**m,'p':turned(m['p'],'x',a)+[0,(i-2)*.0128,(.0012 if i%2 else 0)-.039-abs(i-2)*.0004],'n':turned(m['n'],'x',a)})
    L+=[made(*box((0,0,-.041),(.0155,.066,.001)),'steel')]+[made(*box((x,0,-.0375),(.0009,.066,.0072)),'steel') for x in(-.0075,.0075)]+[made(*box((x,0,-.0345),(.0022,.066,.0009)),'steel') for x in(-.0066,.0066)];return {'body':join(L)}
def eyes(M,side):
    """side 1: only the triangles that an eye can reach (each moving part alone, the body without them). Side -1: a back for walls that can be seen from behind, dark inside a well, the same as in front for thin sheets"""
    from mathutils.bvhtree import BVHTree;from mathutils import Vector
    P=M['p'][M['t']];N=unit(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]));g=np.arange(40)+.5;ph=np.arccos(1-g/40);th=math.pi*(1+5**.5)*g;D=np.c_[np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)];W=np.array([(1/3,1/3,1/3),(.7,.15,.15),(.15,.7,.15),(.15,.15,.7),(.96,.02,.02),(.02,.96,.02),(.02,.02,.96),(.49,.49,.02),(.02,.49,.49),(.49,.02,.49)][:10 if side==1 else 4]);S=np.zeros(len(P))
    for k in np.unique(M['own']):
        I=np.nonzero(M['own']==k)[0];T=BVHTree.FromPolygons(P[I].reshape(-1,3).tolist(),np.arange(len(I)*3).reshape(-1,3).tolist());hit=T.ray_cast
        for i in I:
            n=N[i]
            if not n.any(): continue
            a=unit(np.cross(n,(1,0,0) if abs(n[0])<.8 else (0,1,0)));R=D@np.array([a,np.cross(n,a),n])
            Q=[Vector(r) for r in (R*side).tolist()]
            for p in W@P[i]+n*side*2e-4:
                p=Vector(p);S[i]=max(S[i],sum(hit(p,r)[0] is None for r in Q)/40)
                if S[i]>.02 and side==1: break
    if side==1: return keep(M,S>0)
    sheet=keep(M,S>.45);well=keep(M,(S>.06)&(S<=.45))
    for q in(sheet,well): q['t']=q['t'][:,::-1];q['n']=-q['n']
    well['src'][:]=MADE['dark'];well['uv'][:]=0;return join([M,sheet,well])
def shape():
    guns={};late={}
    for gun in [*SRC,'shell','round','clip']:
        if gun in SRC: G,palm=parts(gun);extras(gun,G,palm)
        else: G=small(gun);palm=np.zeros(3)
        names=[k for k in G if k[0]!='+']  # '+': goes to that part later, whole
        for k in G: G[k]={**G[k],'p':G[k]['p']-palm,'own':np.full(len(G[k]['t']),names.index(k.strip('+')))}
        M=join([G[k] for k in names]);late[gun]=[G[k] for k in G if k[0]=='+'];print(gun,names);guns[gun]=(names,eyes(M,1) if gun in SRC else M)
    # the heavy one is made of plain boxes and rings: only its bolts and small fittings can spare something
    names,H=guns['heavy'];l=loose(H);X=H['p'][H['t']];bits=np.zeros(len(l),bool);gone=bits.copy();discs=[]
    for i in range(l.max()+1):
        f=l==i;q=X[f].reshape(-1,3);a,b=q.min(0),q.max(0);e=b-a;c=(a+b)/2;k=e.argmin();r,h=e.max()/2,e[k];flat=np.sort(e)
        if f.sum()>40 and r<.01 and flat[2]-flat[1]<.02*r and h<r:  # a screw head
            P,T=lathe([(0,-h/2),(r,-h/2),(r,h/2),(0,h/2)],10);d=made(np.roll(P,k-2,1)+c,T,'steel');d['own']=np.full(len(d['t']),H['own'][f][0]);discs.append(d);gone|=f
        elif e.max()<.05 and math.hypot(c[0],c[1]-.0985)>.028 and not(abs(c[2]+.409)<.03 and c[1]>.13 or abs(c[2]-.722)<.03 and c[1]>.15): bits|=f  # the sights stay whole
    rest=join([keep(H,~bits&~gone),*discs]);guns['heavy']=(names,keep(H,bits));WANT['heavy']-=len(rest['t'])
    want=[k for k in guns if k in WANT and len(guns[k][1]['t'])>WANT[k]];R=slim([(k,guns[k][1],WANT[k],.12,.25,['Regularize'] if k!='heavy' else ['Permissive']) for k in want],WORK)
    for k,m in zip(want,R): guns[k]=(guns[k][0],m)
    guns['heavy']=(names,join([rest,guns['heavy'][1]]))
    for k in SRC: guns[k]=(guns[k][0],join([eyes(guns[k][1],-1),*late[k]]))
    for k,(n,m) in guns.items(): print(k,len(m['t']),{a:int((m['own']==i).sum()) for i,a in enumerate(n)},m['p'].min(0).round(3),m['p'].max(0).round(3))
    pickle.dump((guns,SETS),open(WORK+'/shape.pkl','wb'))
# round things that thinning would tear: x, y, back and front end, radius, sides (seen from the palm)
PLAIN={'heavy':[(0,.0985,.045,.702,.025,10),(0,.054,.1,.655,.011,6)],'long':[(.0008,.0837,.845,.934,.0073,6)],'machine':[(.0019,.0966,.755,.8746,.0092,6)]}
def lows():
    """one plain mesh of each gun for the distance: the outside alone, thinned across all seams, with places of its own on the sheet"""
    guns,sets=pickle.load(open(WORK+'/shape.pkl','rb'));guns={k:v for k,v in guns.items() if not k.endswith('_low')};J=[]
    for gun,(names,m) in guns.items():
        if gun not in LOW: continue
        l=loose(m);big=np.array([np.ptp(m['p'][m['t'][l==i]].reshape(-1,3),axis=0).max()>{'grenade':0,'heavy':0,'long':.018,'machine':.018}.get(gun,.012) for i in range(l.max()+1)]);q=keep(m,(m['src']!=MADE['dark'])&big[l]);q=eyes({**q,'own':q['own']*0},1);add=[]
        for x,y,a,b,r,sides in PLAIN.get(gun,[]):
            P=q['p'][q['t']];q=keep(q,~((np.hypot(P[...,0]-x,P[...,1]-y)<r*1.5)&(P[...,2]>a-.012)&(P[...,2]<b+.012)).all(1));add.append(lathe([(0,a),(r,a),(r,b),(0,b)],sides,(x,y,0)))
        if gun=='heavy':
            l=loose(q);brass=np.isin(q['src'],(MADE['brass'],MADE['copper']))
            for i in np.unique(l[q['src']==MADE['brass']]): p=q['p'][q['t'][l==i]].reshape(-1,3);a,b=p.min(0),p.max(0);r=(b-a)[:2].min()/2;add.append(lathe([(0,a[2]),(r,a[2]),(r,a[2]+.09),(0,a[2]+.147)],4,(*(a+b)[:2]/2,0)))
            add+=[box((x,y,-.585),(.026,.012,.11)) for x in(-.032,.032) for y in(.044,.141)]+[box((0,.16,.722),(.011,.09,.022)),box((0,.2,-.409),(.018,.09,.003))]
            q=keep(q,~brass);l=loose(q);X=q['p'][q['t']];A=np.bincount(l,np.linalg.norm(np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]),axis=1));N=np.bincount(l);room=LOW[gun]-sum(len(T) for _,T in add);use=[]  # boxes: the biggest stay as they are, thinning would only tear them
            for i in np.argsort(-A/N**.6):
                if N[i]<=room: use.append(i);room-=N[i]
            q=keep(q,np.isin(l,use))
        if add: q=join([{k:q[k] for k in('p','n','uv','t','src','own')},*[dict(p=P,n=P*0,uv=P[:,:2]*0,t=T,src=T[:,0]*0,own=T[:,0]*0) for P,T in add]])
        X=q['p'][q['t']];_,first=np.unique(np.sort(np.unique(np.round(X.reshape(-1,3)/2e-5).astype(np.int64),axis=0,return_inverse=True)[1].reshape(-1,3),axis=1),axis=0,return_index=True)
        q=keep(q,np.sort(first));_,i,v=np.unique(np.round(q['p']/2e-5).astype(np.int64),axis=0,return_index=True,return_inverse=True);J.append((gun,dict(p=q['p'][i],n=q['n'][i],uv=q['uv'][i]*0,t=v.ravel()[q['t']],src=np.zeros(len(q['t']),int),own=np.zeros(len(q['t']),int)),LOW[gun],0,0,['Prune','Permissive']))
    for (gun,*_),m in zip(J,slim(J,WORK)):
        d=dress(m['p'],m['t'],angle=40,flat=80,alone=True);d.update(src=np.full(len(d['t']),FAR),own=np.zeros(len(d['t']),int));d=eyes(d,-1);guns[gun+'_low']=(['body'],d);print(gun+'_low',len(d['t']),d['p'].min(0).round(3),d['p'].max(0).round(3))
    pickle.dump((guns,sets),open(WORK+'/shape.pkl','wb'))
DENSE={'auto':1.4,'rifle':1.3,'long':1.2,'pistol':1.4,'heavy':.62,'grenade':.9,'shell':.8}
def groups(m):
    """the flat pieces of a mesh on its source picture; those that lie on top of each other there (left and right side) stay together. Gives the group of each triangle, -1 for dark"""
    G=np.full(len(m['t']),-1);n=0
    for s in np.unique(m['src']):
        if s==MADE['dark']: continue
        f=np.nonzero(m['src']==s)[0];l=pieces(np.round(m['uv']*2e4).astype(np.int64),m['t'][f]);k=l.max()+1;up=[*range(k)];own=np.full((1024,1024),-1);size=np.bincount(l,minlength=k)
        def top(i):
            while up[i]!=i: i=up[i]
            return i
        if s>=0:
            U=m['uv'][m['t'][f]]%1.000001*1023;dots=[None]*k
            for i in range(k):
                q=U[l==i];lo=np.floor(q.reshape(-1,2).min(0)).astype(int);pic=Image.new('L',tuple(np.ceil(q.reshape(-1,2).max(0)).astype(int)-lo+1));d=ImageDraw.Draw(pic)
                for x in q-lo: d.polygon([tuple(v) for v in x],fill=1,outline=1)
                y,x=np.nonzero(np.asarray(pic));dots[i]=np.minimum(np.c_[x,y]+lo,1023)
            for i in np.argsort([-len(d) for d in dots]):
                d=dots[i];h=own[d[:,1],d[:,0]];q=h[h>=0]
                if len(q)>.5*len(d): up[i]=top(np.bincount(q).argmax())
                own[d[:,1],d[:,0]]=np.where(h<0,i,h)
        G[f]=np.unique([top(i) for i in l],return_inverse=True)[1]+n;n=G.max()+1
    return G
def pack():
    guns,sets=pickle.load(open(WORK+'/shape.pkl','rb'));P=[];keepers=[];size=lambda s:np.array([1024,512] if s>=0 and sets[s][0]=='79bc67a7' else [1024,1024]);cell=0
    for gun,(names,m) in guns.items():
        G=groups(m);C=np.zeros((len(m['t']),3,2))
        for g in range(G.max()+1):
            f=G==g;q=m['uv'][m['t'][f]]*size(m['src'][f][0]);X=m['p'][m['t'][f]];a3=np.linalg.norm(np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]),axis=1).sum();e,h=q[:,1]-q[:,0],q[:,2]-q[:,0];a2=abs(e[:,0]*h[:,1]-e[:,1]*h[:,0]).sum()
            C[f]=(q-q.reshape(-1,2).mean(0))*min(math.sqrt(a3/max(a2,1e-12)),.01)*(DENSE.get(gun,1.) if gun[-4:]!='_low' else .3)*(.6 if gun=='heavy' and names[m['own'][f][0]]=='mag' else 1)+[cell%60*4,cell//60*4];cell+=1
        keepers.append(G);P.append(C)
    P.append(np.array([[(0,0),(.03,0),(.03,.03)],[(0,0),(.03,.03),(0,.03)]])*.4+[cell%60*4,cell//60*4]);keepers.append(np.zeros(2,int));A=np.concatenate(P);K=np.concatenate(keepers)>=0;n=len(A)
    print('triangles',n,'groups',cell);g=np.concatenate([k+c for k,c in zip(keepers,np.cumsum([0]+[k.max()+1 for k in keepers]))]);g=np.where(K,g,-1);A[K]=fit(A[K],g[K]);A[~K]=A[-2:].reshape(-1,2).mean(0);o_=0
    for gun,(names,m) in guns.items():
        k=len(m['t']);at=A[o_:o_+k];o_+=k;m['at']=np.zeros((k*3,2));q=dict(p=m['p'][m['t']].reshape(-1,3),n=m['n'][m['t']].reshape(-1,3),uv=m['uv'][m['t']].reshape(-1,2),at=at.reshape(-1,2));key=np.c_[np.round(q['p']/1e-6),np.round(q['n']*500),np.round(q['uv']*2e4),np.round(q['at']*65535),np.repeat(m['own'],3),np.repeat(m['src'],3)].astype(np.int64)
        _,i,v=np.unique(key,axis=0,return_index=True,return_inverse=True);m.update({x:q[x][i] for x in q});m['t']=v.reshape(-1,3);X=m['p'][m['t']];a=np.linalg.norm(np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]),axis=1).sum();e=m['at'][m['t']];b=abs(np.cross(np.c_[e[:,1]-e[:,0],np.zeros(k)],np.c_[e[:,2]-e[:,0],np.zeros(k)])[:,2]).sum();print(gun,'points',len(i),'dots per metre at 2048:',round(2048*math.sqrt(b/a)))
    pickle.dump((guns,sets),open(WORK+'/pack.pkl','wb'))
FULL=4096
CLEAN={'5c5c30e6':[(630,662,722,681),(172,583,184,646),(903,505,973,521),(903,525,973,536)],'fc8763e7':[(423,0,544,27),(394,574,472,616),(344,718,552,773),(322,870,384,896)],'886637c9':[(598,556,652,724),(448,813,602,864),(310,632,430,668),(444,52,470,102),(86,42,116,250)]}
STARS=[(95,130),(281,133)]
def cleaned(f,a,c=None):
    """a source picture without its writing: places filled in from their rims (c: number of the colour picture, where a file has several sets); the stars on the grips give way to the pattern beside them"""
    a=a.copy();k=a.shape[0]/1024
    if f=='fc8763e7':
        y,x=np.mgrid[-34:35,-34:35];w=smooth(34,29,np.hypot(x,y))[...,None]
        for cx,cy in STARS:
            ring=(np.hypot(x,y)>28)&(np.hypot(x,y)<34);here=a[cy-34:cy+35,cx-34:cx+35];_,dx,dy=min((float(((a[cy+dy-34:cy+dy+35,cx+dx-34:cx+dx+35]-here)[ring]**2).sum()),dx,dy) for dx in range(-9,10) for dy in range(56,72));here[:]=here*(1-w)+a[cy+dy-34:cy+dy+35,cx+dx-34:cx+dx+35]*w
    for x0,y0,x1,y1 in CLEAN.get((f,c),CLEAN.get(f,[])):
        x0,y0,x1,y1=[int(v*k) for v in(x0,y0,x1,y1)];h,w=y1-y0,x1-x0;b=lambda r:np.median(r,axis=0);y=((np.arange(h)+.5)/h)[:,None,None];x=((np.arange(w)+.5)/w)[None,:,None]
        top=a[max(y0-2,0):max(y0,1),x0:x1].mean(0)[None];low=a[y1:y1+2,x0:x1].mean(0)[None];le=a[y0:y1,max(x0-2,0):x0].mean(1)[:,None];ri=a[y0:y1,x1:x1+2].mean(1)[:,None]
        a[y0:y1,x0:x1]=((top*(1-y)+low*y)*np.minimum(x,1-x)+(le*(1-x)+ri*x)*np.minimum(y,1-y))/(np.minimum(x,1-x)+np.minimum(y,1-y))
    return a
def slopes(P,U):
    """the direction in space in which each of the two picture axes grows, per triangle"""
    e=np.stack([P[:,1]-P[:,0],P[:,2]-P[:,0]],1);d=np.stack([U[:,1]-U[:,0],U[:,2]-U[:,0]],1);G=np.einsum('nij,nkj->nik',e,e);det=G[:,0,0]*G[:,1,1]-G[:,0,1]**2+1e-24;I=np.stack([np.stack([G[:,1,1],-G[:,0,1]],1),np.stack([-G[:,0,1],G[:,0,0]],1)],1)/det[:,None,None]
    return np.einsum('nki,nkl,nlj->nij',e,I,d)
def rims(m,step=4e-4,turn=26):
    """points along the sharp edges of a mesh: place, mean direction, 1 for an outer and -1 for an inner edge"""
    f=np.nonzero(m['src']!=MADE['dark'])[0];_,k=np.unique(np.round(m['p']/2e-5).astype(np.int64),axis=0,return_inverse=True);t=m['t'][f];e=k.ravel()[t];P=m['p'][t];N=unit(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]));C=P.mean(1);open_={};A=[]
    for i in range(3):
        for j,(a,b) in enumerate(zip(e[:,i],e[:,(i+1)%3])): open_.setdefault((min(a,b),max(a,b)),[]).append((j,i))
    for l in open_.values():
        if len(l)<2: continue
        (a,i),(b,_)=l[0],l[1];c=N[a]@N[b]
        if c>math.cos(math.radians(turn)) or c<-.98: continue
        p,q=P[a,i],P[a,(i+1)%3];s=N[a]@(C[b]-p);n=max(1,int(np.linalg.norm(q-p)/step));w=((np.arange(n)+.5)/n)[:,None];A.append(np.c_[p+(q-p)*w,np.tile(unit(N[a]+N[b]),(n,1)),np.full(n,-1. if s>0 else 1.)])
    return np.concatenate(A) if A else np.zeros((0,7))
def shade(guns,size,rays):
    """how open each place is to the sky (Cycles, on the processor); where several shapes share a place, the one most open counts"""
    L=[];s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=rays;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=3;mt=bpy.data.materials.new('a');mt.use_nodes=True;n=mt.node_tree;n.nodes.clear();ao=n.nodes.new('ShaderNodeAmbientOcclusion');ao.samples=4;ao.inputs['Distance'].default_value=.05;em=n.nodes.new('ShaderNodeEmission');out=n.nodes.new('ShaderNodeOutputMaterial');im=n.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.new('ao',size,size,float_buffer=True);n.nodes.active=im;n.links.new(ao.outputs['Color'],em.inputs[0]);n.links.new(em.outputs[0],out.inputs[0]);bpy.ops.object.select_all(action='DESELECT')
    for i,(names,m) in enumerate(guns.values()):
        P=m['p'][m['t']];N=unit(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]));seen=set();lay=np.full(len(P),9);turn={};T=np.arange(P.size//3).reshape(-1,3).tolist()
        for a,(c,k) in enumerate(zip(map(tuple,np.round(P.mean(1)/2e-6).astype(int)),map(tuple,np.round(m['at'][m['t']].mean(1)*2e4).astype(int)))):
            if c not in seen and m['src'][a]!=MADE['dark']: lay[a]=turn[k]=turn.get(k,-1)+1
            seen.add(c)
        for lift in(0,3e-4):  # the gun itself throws the shade; a copy lifted off it takes it, so that faces in one plane do not blacken each other
            me=bpy.data.meshes.new('b');me.from_pydata(((P+N[:,None]*lift).reshape(-1,3)+[i*3,0,0]).tolist(),[],T);o=bpy.data.objects.new('b',me);s.collection.objects.link(o)
        u=me.uv_layers.new(name='UVMap');L.append((u,m['at'][m['t']].reshape(-1,2)*[1,-1]+[0,1],np.repeat(lay,3)));me.materials.append(mt);o.visible_shadow=False;o.select_set(True);bpy.context.view_layer.objects.active=o
    s.render.bake.margin=0;s.render.bake.use_clear=True;best=np.zeros((size,size),'f4');r=np.empty(size*size*4,'f4')
    for k in range(4):
        for u,U,lay in L: u.data.foreach_set('uv',np.where(lay[:,None]==k,U,-5).ravel().astype('f4'));u.id_data.update()
        bpy.ops.object.bake(type='EMIT');im.image.pixels.foreach_get(r);best=np.maximum(best,r.reshape(size,size,4)[::-1,:,0])
    return best
def bake():
    """everything the paint needs to know about each dot of the sheet: place, directions, colours of the source, edges, openness"""
    guns,sets=pickle.load(open(WORK+'/pack.pkl','rb'));near={k:v for k,v in guns.items() if not k.endswith('_low')};M=join([{**m,'own':m['own']*0+i} for i,(_,m) in enumerate(near.values())]);M['at']=np.concatenate([m['at'] for _,m in near.values()])
    P=M['p'][M['t']];key=np.unique(np.c_[np.round(P.mean(1)/1e-6),M['own']].astype(np.int64),axis=0,return_index=True)[1];first=np.zeros(len(P),bool);first[key]=True;draw=first&(M['src']!=MADE['dark']);who,bar=raster({**M,'t':M['t'][draw]},FULL);ids=np.nonzero(draw)[0];y,x=np.nonzero(who>=0);T=ids[who[y,x]];b=bar[y,x].astype('f8');b=np.c_[b,1-b.sum(1)];mix=lambda v:np.einsum('nk,nkj->nj',b,v[M['t'][T]]).astype('f4');print('dots',len(T),round(len(T)/FULL**2,3),flush=True)
    p=mix(M['p']);n=unit(mix(M['n']));uv=mix(M['uv']);src=M['src'][T];gun=M['own'][T];Gs=slopes(P,M['uv'][M['t']]);Ga=slopes(P,M['at'][M['t']]);flat=lambda g:unit(g-(g*n).sum(1,keepdims=True)*n)
    col=np.full((len(T),3),.5,'f4');mr=np.full((len(T),2),np.nan,'f4');N=n.copy()
    for s in range(len(sets)):
        f=np.nonzero(src==s)[0]
        if not len(f): continue
        file,c,r,nn,_=sets[s];pic=read(f'{RAW}/{file}/m.glb')[2];look=lambda i:(lambda a:np.stack([map_coordinates(a[...,k],[uv[f,1]*a.shape[0]-.5,uv[f,0]*a.shape[1]-.5],order=1,mode='grid-wrap') for k in range(3)],1))(cleaned(file,pic(i),c))
        if c is not None: col[f]=look(c)
        if r is not None: mr[f]=look(r)[:,1:]
        if nn is not None: q=look(nn)*2-1;N[f]=unit(flat(Gs[T,:,0])[f]*q[:,:1]-flat(Gs[T,:,1])[f]*q[:,1:2]+n[f]*np.maximum(q[:,2:],.05))
    out=np.full(len(T),1,'f4');inn=out.copy();en=np.zeros((len(T),3),'f4')
    for i,(_,m) in enumerate(near.values()):
        R=rims(m);f=np.nonzero(gun==i)[0]
        for sign,to in((1,out),(-1,inn)):
            r=R[R[:,6]==sign]
            if not len(r) or not len(f): continue
            d,k=cKDTree(r[:,:3]).query(p[f],distance_upper_bound=.006,workers=3);h=np.isfinite(d);to[f[h]]=d[h]
            if sign==1: en[f[h]]=r[k[h],3:6]
    w=np.clip(1-out/.0009,0,1)[:,None]**1.5*((en*n).sum(1,keepdims=True)>.3);N=unit(N+w*(en-n)*.9)
    ao=map_coordinates(gaussian_filter(spread(shade(near,2048,16),who[::2,::2]>=0),.6),[(y+.5)/2-.5,(x+.5)/2-.5],order=1)
    np.savez(WORK+'/bake.npz',uv=uv,y=y.astype('i2'),x=x.astype('i2'),p=p,n=n.astype('f4'),N=N.astype('f4'),src=src.astype('i1'),gun=gun.astype('i1'),part=np.concatenate([m['own'] for _,m in near.values()])[T].astype('i1'),col=col,mr=mr,out=out,inn=inn,ao=ao.astype('f4'),tu=flat(Ga[T,:,0]).astype('f4'),tv=flat(Ga[T,:,1]).astype('f4'),cell=(1/np.linalg.norm(Ga[T,:,0],axis=1)/FULL).astype('f4'))
C=lambda *v:np.array(v,'f4')
WOOD={'auto':C(.365,.245,.165),'rifle':C(.32,.222,.152),'long':C(.355,.243,.165),'shotgun':C(.33,.225,.155),'machine':C(.32,.218,.15)}
def scars(size,n,seed,long):
    """a sheet of thin random scratches, 0..1"""
    r=np.random.default_rng(seed);i=Image.new('L',(size,size));d=ImageDraw.Draw(i)
    for k in range(n):
        x,y=r.random(2)*size;a=r.random()*6.283 if r.random()<.6 else r.normal(0,.25)+(r.random()<.5)*1.571;l=long*r.random()**2+8;b=r.normal(0,.25);q=[(x,y)]
        for _ in range(6): x+=math.cos(a)*l/6;y+=math.sin(a)*l/6;a+=b/6;q.append((x,y))
        d.line(q,fill=int(60+195*r.random()**2),width=1 if r.random()<.85 else 2)
    return np.asarray(i,'f4')/255
def paint():
    guns,sets=pickle.load(open(WORK+'/pack.pkl','rb'));D={k:v for k,v in np.load(WORK+'/bake.npz').items()};y,x,p,src,col,ao,out,inn=[D[k] for k in('y','x','p','src','col','ao','out','inn')];n=len(y);names=[k for k in guns if not k.endswith('_low')];gun=np.array(names)[D['gun']];L=col@C(.3,.59,.11);sat=(col.max(1)-col.min(1))/(col.max(1)+.02);red=col[:,0]-col[:,2];ns=lambda f,o=3,r=.55,at=0.:noise(p+at,f,o,r)
    kind=np.full(n,0,'i1');K={k:i for i,k in enumerate(['steel','wood','bakelite','rubber','brass','copper','paint','glass','leather','polymer','tan','cloth','alloy','red'])}  # what each dot is made of
    for k,v in MADE.items():
        if k in K: kind[src==v]=K[k]
    t=np.zeros(n,'f4')
    for s,(f,c,r,nn,tone) in enumerate(sets):
        h=src==s
        if not h.any(): continue
        metal=D['mr'][h,1];l=L[h];g=red[h];k=np.zeros(h.sum(),'i1')
        if tone.startswith('all '): k[:]=K[tone[4:]]
        elif tone in('machine','long'): k[:]=np.where(g>.065,K['wood'],0)
        elif tone=='green': k[:]=np.where((metal<.5)&(col[h][:,1]>col[h][:,2]*1.5),K['paint'],0)
        elif tone=='bakelite': k[:]=np.where((metal<.5)&((f!='fc8763e7')|(c==0)&(D['uv'][h]<(.38,.33)).all(1)),K['bakelite'],0)  # on the pistol only the two grips
        else: k[:]=np.where(metal<.5,K['wood'],0)
        kind[h]=k
        for q in np.unique(k): e=k==q;a,b,c_=np.percentile(l[e],[4,50,96]);z=l[e]-b;v=t[h];v[e]=np.where(z>0,z/max(c_-b,.03),z/max(b-a,.03));t[h]=v
    t=np.clip(t,-1.5,1.5);is_=lambda k:kind==K[k];big=ns(38);mid=ns(170,3,.6,3.);fine=ns(900,2,.6,7.);grime=np.clip(1-ao,0,1);edge=np.clip(1-out/.0019,0,1)
    s1=scars(FULL,2600,3,260)[y,x];s2=scars(FULL,9000,5,90)[y,x];up=np.clip(D['n'][:,1],0,1)
    base=np.zeros((n,3),'f4');rough=np.full(n,.5,'f4');metal=np.zeros(n,'f4');H=np.zeros(n,'f4');mixin=lambda a,b,w:a+(b-a)*w[:,None]
    # steel: blued once, bare along the edges and where hands and slings rub, brown where it was left wet
    f=is_('steel');wear=np.clip(smooth(.30,.62,edge*(.35+.9*mid)+.0)*.9+smooth(.35,1.1,t)*.75+s1*.7*smooth(.35,.6,big)+s2*.3,0,1);rust=smooth(.60,.78,big*.6+mid*.4+grime*.12)*(1-wear);c=mixin(np.where((gun=='heavy')[:,None],C(.35,.35,.335),C(.30,.30,.302))*(1+.22*(big-.5)+.16*(mid-.5)+.10*np.clip(t,-1.5,.4))[:,None],C(.57,.55,.52),wear*(.55+.45*fine));c=mixin(c,C(.31,.225,.16),rust*.6)
    base[f]=c[f];rough[f]=(.45+.05*(gun=='heavy')+.16*(big-.5)+.2*(mid-.5)+.1*(fine-.5)-.09*wear+.2*rust+.06*s2)[f];metal[f]=(1-.55*rust)[f];H[f]=(-s1*.5-s2*.35+(fine-.5)*.25)[f]*1.5e-5
    # wood: long grain, dents, dark from hands, pale on the edges
    f=np.nonzero(is_('wood'))[0];q=p[f];band=noise(q+[0,0,0],(210,210,5),4,.55);pore=noise(q,(1500,1500,45),2,.6);w=noise(q,(420,420,11),3,.6);tint=np.stack([WOOD.get(g,WOOD['auto']) for g in names])[D['gun'][f]];v=1+.55*(band-.5)+.42*(w-.5)+.16*np.clip(t[f],-1.2,1.2);v-=.5*smooth(.58,.74,pore)*(.5+band);e=smooth(.25,.75,edge[f]*(.4+.8*mid[f]));c=tint*v[:,None];dirt=smooth(.42,.8,noise(q+5.,(70,70,12),3,.6));c=c*(1-.34*dirt[:,None]);c=mixin(c,C(.50,.37,.25),np.clip(e*.55+s1[f]*.38+s2[f]*.2,0,1))
    base[f]=c;rough[f]=.60+.14*(band-.5)+.16*(mid[f]-.5)+.12*pore-.10*dirt+.08*e;H[f]=-3.2e-5*smooth(.55,.75,pore)-s1[f]*3e-5-s2[f]*1.6e-5+(w-.5)*3e-5
    def plain(k,c0,worn,r0,m0,amt=.4,h=1e-5):
        f=is_(k)
        if not f.any(): return
        e=np.clip(smooth(.3,.8,edge*(.4+.8*mid))*amt+s1*.5*amt+s2*.3*amt+np.clip(t,0,1.2)*.25*amt,0,1);v=mixin(c0*(1+.35*(big-.5)+.25*(mid-.5)+.12*np.clip(t,-1.5,1))[:,None],worn,e);base[f]=v[f];rough[f]=(r0+.2*(big-.5)+.2*(mid-.5)+.08*s2)[f];metal[f]=m0 if k!='paint' else (.9*smooth(.55,.8,e))[f];H[f]=((-s1-.5*s2)*h+(fine-.5)*h)[f]
    plain('bakelite',C(.25,.135,.105),C(.38,.24,.18),.46,0);plain('rubber',C(.075,.073,.07),C(.16,.15,.14),.78,0);plain('brass',C(.52,.405,.225),C(.68,.565,.37),.45,1);plain('copper',C(.46,.295,.205),C(.6,.42,.31),.46,1);plain('paint',C(.235,.255,.165),C(.40,.39,.36),.62,0,1.3,2e-5);plain('glass',C(.03,.05,.06),C(.05,.07,.08),.1,0,.1,0);plain('leather',C(.27,.18,.11),C(.4,.29,.2),.7,0)
    plain('polymer',C(.205,.204,.201),C(.32,.315,.30),.62,0,.5);plain('tan',C(.50,.415,.305),C(.62,.545,.44),.62,0,.55);plain('cloth',C(.36,.335,.235),C(.48,.45,.35),.88,0,.7);plain('alloy',C(.255,.257,.26),C(.52,.51,.485),.47,.6,.8);plain('red',C(.50,.085,.07),C(.62,.24,.2),.5,0)
    f=(src>=0)&np.array([s[3] is None for s in sets]+[False]*12)[src];H[f]+=np.clip(t[f],-1,1)*1.2e-5
    # dust of the road lies in the corners, thin on what looks up; soot and oil under it
    soot=smooth(.25,.85,grime);base*=(1-.45*soot)[:,None];inner=np.clip(1-inn/.0022,0,1);glass=is_('glass');dust=np.clip(smooth(.30,.85,inner*.7+grime*.55+.35*(mid-.5))*.42+up*smooth(.5,.75,big)*.10+.05*mid,0,.6)*~glass;base=mixin(base,C(.43,.36,.275),dust);rough=rough+(.88-rough)*np.clip(dust*1.5,0,1);metal*=1-np.clip(dust*1.15,0,1);rough=np.clip(rough,.06,.97)
    # small heights become directions
    S=FULL;have=np.zeros((S,S),bool);have[y,x]=True;Z=np.zeros((S,S),'f4');Z[y,x]=H;gx=np.zeros(n,'f4');gy=gx.copy()
    for a,(dy,dx) in((gx,(0,1)),(gy,(1,0))):
        y1,x1,y0,x0=np.minimum(y+dy,S-1),np.minimum(x+dx,S-1),np.maximum(y-dy,0),np.maximum(x-dx,0);h1=np.where(have[y1,x1],Z[y1,x1],H);h0=np.where(have[y0,x0],Z[y0,x0],H);a[:]=(h1-h0)/2/D['cell']
    N=D['N'];nz=(N*D['n']).sum(1);nx=(N*D['tu']).sum(1)-gx*nz;ny=-(N*D['tv']).sum(1)+gy*nz;V=unit(np.stack([nx,ny,np.maximum(nz,.08)],1)).astype('f4');ORM=np.stack([.25+.75*ao,rough,metal],1)
    np.save(WORK+'/dots.npy',np.concatenate([base,V,ORM],1));print({k:int(is_(k).sum()) for k in K});sheets(guns,D,base,N,ORM,V,have)
def sheets(guns,D,base,N,ORM,V,have):
    """the three pictures: near dots, then the plain far meshes that copy the nearest near dot, then every gap filled from its rim"""
    S=FULL;y,x=D['y'],D['x'];A=np.zeros((S,S,9),'f4');A[y,x]=np.concatenate([base,V*.5+.5,ORM],1);names=[k for k in guns if not k.endswith('_low')]
    for i,g in enumerate(names):
        if g+'_low' not in guns: continue
        m=guns[g+'_low'][1];who,bar=raster(m,S//2);b0,a0=np.nonzero(who>=0);t=who[b0,a0];b=bar[b0,a0].astype('f8');b=np.c_[b,1-b.sum(1)];mix=lambda v:np.einsum('nk,nkj->nj',b,v[m['t'][t]]);p=mix(m['p']);n=unit(mix(m['n']));f=np.nonzero(D['gun']==i)[0];f=f[::3];w=.006;k=cKDTree(np.c_[D['p'][f],D['n'][f]*w]).query(np.c_[p,n*w],k=4,workers=3)[1];Ga=slopes(m['p'][m['t']],m['at'][m['t']])[t];flat=lambda g:unit(g-(g*n).sum(1,keepdims=True)*n);v=unit(N[f][k].mean(1));v=np.stack([(v*flat(Ga[...,0])).sum(1),-(v*flat(Ga[...,1])).sum(1),np.maximum((v*n).sum(1),.3)],1);r=np.c_[base[f][k].mean(1),unit(v)*.5+.5,ORM[f][k].mean(1)]
        for dy in(0,1):
            for dx in(0,1): A[b0*2+dy,a0*2+dx]=r;have[b0*2+dy,a0*2+dx]=True
    u=np.concatenate([m['at'][m['t'][m['src']==MADE['dark']]].reshape(-1,2) for _,m in guns.values()]);cy,cx=(u.mean(0)[::-1]*S).astype(int);A[cy-9:cy+10,cx-9:cx+10]=[.02,.02,.02,.5,.5,1,.3,.95,0];have[cy-9:cy+10,cx-9:cx+10]=True
    A=spread(A,have);half=lambda a:a.reshape(S//2,2,S//2,2,-1).mean((1,3));a=half(A);v=unit(a[...,3:6]*2-1);save=lambda n,q,k:Image.fromarray((np.clip(q,0,1)*255+.5).astype('u1')).save(f'{WORK}/{n}.webp',quality=k,method=6)
    lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);w=np.maximum(lin(A[...,:3]).reshape(S//2,2,S,3).mean(1),0);w=np.where(w<=.0031308,w*12.92,1.055*np.maximum(w,1e-9)**(1/2.4)-.055);w+=.5*(w-gaussian_filter(w,(.8,1.4,0)));save('guns_col',w,86)  # twice as wide as high: colour is what looks soft first
    save('guns_nor',v*.5+.5,90);save('guns_orm',a[...,6:],84);print({k:round(os.path.getsize(f'{WORK}/{k}.webp')/1e6,2) for k in('guns_col','guns_nor','guns_orm')})
# empties of each gun, metres from the palm
SPOTS={'auto':dict(muzzle=(0,.0803,.584),fore=(0,.059,.29),butt=(0,.046,-.282),eject=(-.016,.097,.165),sight=(0,.129,.186),front=(0,.1298,.552),magwell=(0,.054,.135),charge=(-.03,.086,.1826),sling_a=(.0198,.0813,.3634),sling_b=(0,.002,-.222)),
 'rifle':dict(muzzle=(0,.062,.812),fore=(0,.016,.3),butt=(0,-.075,-.298),eject=(-.01,.075,.17),sight=(0,.0895,.374),front=(0,.0863,.794),magwell=(0,-.003,.155),charge=(-.045,.022,.047),sling_a=(0,.004,.542),sling_b=(0,-.13,-.217)),
 'pistol':dict(muzzle=(0,.1079,.1805),fore=(.018,-.004,.012),eject=(-.01,.116,.062),sight=(0,.1215,-.018),front=(0,.1215,.173),magwell=(0,-.056,-.01),charge=(-.014,.097,-.004)),
 'machine':dict(muzzle=(.0019,.0966,.8746),fore=(.002,.049,.285),butt=(.002,.06,-.315),eject=(.023,.082,.115),sight=(.0016,.158,.106),front=(.0016,.161,.743),magwell=(-.012,.041,.21),charge=(-.045,.073,.149),sling_a=(0,.07,.332),sling_b=(.002,.115,-.3)),
 'long':dict(muzzle=(.0008,.0837,.934),fore=(0,.049,.34),butt=(0,.013,-.283),eject=(-.012,.098,.2),sight=(0,.122,.244),front=(.0007,.124,.831),magwell=(0,.04,.175),charge=(-.0224,.076,.24),sling_a=(0,.078,.545),sling_b=(-.014,.036,-.155),scope_eye=(.0035,.0905,-.125)),
 'shotgun':dict(muzzle=(0,.0565,.764),muzzle_l=(.0155,.0565,.764),muzzle_r=(-.0155,.0565,.764),fore=(0,.02,.32),butt=(0,-.06,-.355),eject=(0,.0565,.126),sight=(0,.075,.15),front=(0,.076,.755),magwell=(0,.0565,.126),charge=(0,.068,.07),sling_a=(0,.043,.6),sling_b=(0,-.1,-.26)),
 'heavy':dict(muzzle=(.001,.0985,.935),grip_l=(.04,.092,-.647),grip_r=(-.04,.092,-.647),eject=(0,.045,-.2),sight=(0,.203,-.409),front=(0,.205,.722),magwell=(.05,.15,-.21),charge=(0,.028,-.42))}
# where the moving parts turn or rest
PIVOT={'auto':dict(mag=(0,.053,.162),bolt=(-.004,.086,.15),trigger=(0,.049,.046),safety=(-.015,.071,.02)),'rifle':dict(mag=(0,-.003,.155),bolt=(0,.0585,.047),trigger=(0,-.005,.072)),'pistol':dict(mag=(0,-.056,-.01),slide=(0,.1,0),hammer=(0,.078,-.038),trigger=(0,.068,.067)),
 'machine':dict(mag=(-.012,.041,.21),belt=(-.03,.1,.21),bolt=(-.045,.073,.149),trigger=(0,.036,.055),cover=(.002,.12,.26),bipod=(.002,.045,.51)),'long':dict(mag=(0,.042,.215),bolt=(-.004,.085,.19),trigger=(0,.036,.037),safety=(-.016,.064,.046),scope=(.0035,.0905,0)),
 'shotgun':dict(barrels=(0,.027,.203),lever=(0,.065,.122),trigger=(0,.006,.09)),'heavy':dict(trigger=(0,.094,-.6),belt=(.034,.15,-.21),mag=(.345,-.045,-.23)),'grenade':dict(lever=(-.003,.054,0),pin=(0,.038,0))}
def write():
    guns,_=pickle.load(open(WORK+'/pack.pkl','rb'));blob=[];size=0;meshes=[];nodes=[];tops=[]
    def put(a):
        nonlocal size;b=a.tobytes();b+=bytes(-len(b)%4);o=size;blob.append(b);size+=len(b);return [o,a.size]
    def mesh(m,at,name):
        n=np.clip(np.round(np.c_[unit(m['n']),np.zeros(len(m['n']))]*127),-127,127).astype('i1');meshes.append(dict(name=name,primitives=[dict(t=put(m['t'].astype('<u4')),p=put((m['p']-at).astype('<f4')),n=put(n),u=put(np.clip(np.round(m['at']*65535),0,65535).astype('<u2')))]));return len(meshes)-1
    def node(d): nodes.append(d);return len(nodes)-1
    for gun,(names,m) in guns.items():
        if gun.endswith('_low'): tops.append(node(dict(name=gun,mesh=mesh(cut(m,None),np.zeros(3),gun))));continue
        kids=[];spots=SPOTS.get(gun,{})
        for i,k in enumerate(names): at=np.array(PIVOT.get(gun,{}).get(k,(0,0,0)),float);kids.append(node(dict(name=k,mesh=mesh(cut(m,i),at,f'{gun}_{k}'),translation=at.tolist())))
        kids+=[node(dict(name=k,translation=list(map(float,v)))) for k,v in spots.items()];tops.append(node(dict(name=gun,children=kids)))
    open(WORK+'/guns.bin','wb').write(b''.join(blob));tex=lambda i:dict(index=i);g=dict(asset=dict(version='2.0',generator=f'tools/props/{NAME}.py'),scene=0,scenes=[dict(nodes=tops)],nodes=nodes,meshes=meshes,extensionsUsed=['EXT_meshopt_compression','EXT_texture_webp'],extensionsRequired=['EXT_meshopt_compression','EXT_texture_webp'],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],textures=[dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)],materials=[dict(name='guns',pbrMetallicRoughness=dict(baseColorTexture=tex(0),metallicRoughnessTexture=tex(2)),normalTexture=tex(1),occlusionTexture=tex(2))])
    json.dump(dict(bin=WORK+'/guns.bin',out=f'{OUT}/{NAME}.glb',images=[[k,f'{WORK}/{k}.webp'] for k in('guns_col','guns_nor','guns_orm')],gltf=g),open(WORK+'/write.json','w'));os.makedirs(OUT,exist_ok=True);glb('write',WORK+'/write.json')
def cut(m,i):
    """one part, with places on the sheet; points that agree in everything are one"""
    q=keep(m,m['own']==i) if i is not None else m;k=np.c_[np.round(q['p']/1e-6),np.round(q['n']*127),np.round(q['at']*65535)].astype(np.int64);_,a,v=np.unique(k,axis=0,return_index=True,return_inverse=True);return dict(p=q['p'][a],n=q['n'][a],at=q['at'][a],t=v.ravel()[q['t']])
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for s in STEPS: globals()[s]()
